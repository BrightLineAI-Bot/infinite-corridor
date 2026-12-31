// The Blood Bus (Tim, 2026-12-30): "a chance that it comes through the corridor while you're in a tile. And it doesn't even attack
// you, it just moves through the section that you're in... if you get run over by the blood bus, it'll be instant kill... it's
// definitely your fault because you weren't paying attention." A yellow bus with BLOOD written on its side in blood red, where a
// school bus would say SCHOOL. Its fuel is blood; the creatures drink its exhaust.
//
// WHAT IT DOES
// - Rarely (BLOOD_BUS.chance of the overworld sections entered for the first time, past `minRing`, after `cooldown` fresh sections
//   since the last one), it comes into the section the Wayfarer has just entered, from a seeded edge, on a seeded lane, and drives
//   on section to section along that heading, through `sections` sections in all, then is gone. It can be chased across the edges.
// - Some sections (`wander.chance`, seeded by the section) it wanders: two or three slow legs between seeded points, a pause with
//   its horn before each turn, then on along its heading. Everything about its route is fixed by the seed, the pass and the
//   section, so a reload or a chase sees the same bus doing the same thing.
// - It never attacks. Its cab runs the Wayfarer down: standing in its way while it moves is an instant kill (the game's own death).
//   It is slow (slower than a walk), lit, horned on arrival, and its path ahead is drawn; a step to the side is always enough.
// - It drives over everything: water (a red wake, the section's water slowly reddening from the side it came in), mountains and
//   obstacles (one stretchy body: it inches over them like an inchworm, reaching out and drawing in with an arch, centipede legs
//   rippling under it, then is a bus again; BLOOD_BUS.inch), and chasms (a bridge
//   on the way if one is near, else insect wings unfold from its roof and it hops over like a fly; the body never changes).
// - While it is in the Wayfarer's section a blood rain falls there and the creatures in it are blood-empowered (BLOOD_EMPOWER):
//   harder blows, a blood shield, a periodic heal, blood eruptions under her, and a blood burst when they die that makes her bleed
//   (bleed.ts, the one bleed). Empowered foes can drop blood gems (save.materials.bloodGem), which Sela quenches into spheres.
//
// SAVE (additive at schema 14; ensureBloodBus from freshSave and migrateSave; unknown fields kept): save.bloodBus = { v, pass,
// cooldown, seen, bus: null | { id, gx, gy, hx, hy, left, sec, wp, wait, legs, mapped, plan, gems, yaw, at }, stain: null | {...} }.
// `gx`/`gy` are world coordinates in tiles (section rx covers gx in [rx*32, rx*32+32)), of the point under the cab's front axle.
// Pure: no DOM, no game import. Numbers live in the tables below.
import { hashSeed } from "./random.js?v=r1565-012cb274a256";
import { hypot2 } from "./close-view-mesh.js?v=r1565-012cb274a256";
import { ensureBloodstorm } from "./bloodstorm.js?v=r1565-012cb274a256"; // the Bloodstorm's owned and on flags live on save.bloodBus.storm // Math.hypot boxes its arguments (phone-perf-audit)

const f = Object.freeze;
export const SECTION = 32;
export const BLOOD_BUS = f({
  version: 1, // the hash namespace of its rolls; a later change to how it is placed takes a new one
  chance: .014, // of the overworld sections entered for the first time (about one in 70 new sections, past the cooldown)
  minRing: 6, // |rx| + |ry| at least this: never at the Ember Refuge's door
  cooldown: 40, // fresh sections after a pass before another can roll
  resolution: 1e6,
  back: 9, // tiles outside the edge it starts (about 5 s before it comes in: the horn and the edge mark first)
  lane: f({ from: 6, span: 20 }), // the lane across the section it keeps, from..from+span
  sections: f({ min: 3, span: 3 }), // how many sections it drives through, the one it came into first (3..5)
  lose: 3, // sections (the larger of |drx|, |dry|) from the Wayfarer at which it is gone
  speed: f({ drive: 1.9, wander: 1.2, climb: 1.05, fly: 2.4, turn: 2.6 }), // tiles a second (a walk is 2.4); turn: radians a second
  wander: f({ chance: .4, min: 2, span: 2, pause: 1.6, margin: 6 }), // chance a section, legs min..min+span-1, the pause (s) before each turn
  body: f({ stations: 9 /* points along its one body, cab to tail */, length: 3.44, seg: .86 /* the cab's share at the front (run-over) */, width: 1.32, height: 1.5, trail: 64, step: .2 }),
  // Climbing it moves like an inchworm (Tim, 2026-12-30: "one long worm... extends and then contracts to go over mountains... a
  // continuous bus"): its body grows `stretch` longer; each `period` s the front reaches out over `extend` of it (the head drives
  // `fast` times its speed, the tail holds), then the tail catches up (the head `slow`), the ends `minSpan` of the body apart and the
  // slack thrown up in an arch between them (a sine arch whose length is the body's). Centipede legs ripple under it all the while.
  inch: f({ stretch: .5, period: 1.7, extend: .55, fast: 1.7, slow: .35, minSpan: .78 }),
  kill: f({ front: .45 /* the cab's front reach, past its axle, tiles */, back: .55, half: .62 /* half its width, plus her own */, foot: .22 }),
  climb: f({ rise: 1 /* levels difference under the body that sets it inching */, obstacle: .9 /* levels a blocked tile or rock is climbed over */, ease: 2.2 }),
  wings: f({ ahead: 1.3 /* tiles ahead a chasm unfolds them */, lift: .55 /* levels over the chasm's lip */, flap: 22 /* Hz (still under reduced motion) */, ease: 3.2 }),
  bridge: f({ reach: 4 /* lanes to each side a bridge is looked for */ }),
  haze: f({ in: 2, linger: 22 }), // seconds the rain takes to come on, and lingers after it leaves the section
  water: f({ lag: 1.3 /* tiles a second the red spreads while it is there */, after: .7 /* and on after it leaves */, soft: 6, linger: 70, fade: 60, alpha: .55 }),
  wake: f({ points: 18, every: .35, life: 9 }),
  text: f({
    coming: (side) => `A horn blares beyond the ${side} edge. Headlights. The Blood Bus is coming through: stay out of its way.`,
    here: "The Blood Bus rolls through. Blood rain falls, and the creatures here drink its exhaust.",
    dead: "The Blood Bus runs you down. You were standing in the road.",
    gone: "The Blood Bus is gone. The red rain thins.",
    gem: (n) => `A blood gem drops from the empowered foe (${n}).`,
    quenchNeed: (n, have) => `Blood quenching takes ${n} blood gems (you have ${have}).`,
    quenched: (n) => `Sela quenches ${n} blood gems in the mould: one weapon sphere and one armor sphere.`,
  }),
});
// The blood empowerment of the creatures in the bus's section while it is there (BLOOD_BUS heading). Tuned with the headless
// harness (tests/blood-bus.test.ts reports): a blow ×`dealt`, a shield of `shield` of its health that soaks blows before its health,
// `heal.share` of its health back every `heal.every` s, a blood eruption under her (marked `erupt.warn` s, `erupt.radius` tiles) every
// `erupt.every` s from each roused foe within `erupt.range`, `erupt.share` of its blow; and on its death a burst (`burst.fuse` s, then
// `burst.radius` tiles) of `burst.share` of its blow that makes her bleed. At most `erupt.max` eruptions and `burst.max` bursts live.
export const BLOOD_EMPOWER = f({
  dealt: 1.3,
  shield: .3,
  heal: f({ every: 3, share: .04 }),
  erupt: f({ every: 5.5, first: 2.2, stagger: .9, range: 8, warn: 1.1, radius: 1.15, share: .6, max: 3 }),
  burst: f({ fuse: .6, radius: 1.8, share: .8, max: 6 }),
  gem: f({ chance: .35, cap: 5 }),
  // never empowered: any foe the game tunes to the Wayfarer (game.ts wayfarerTuned: world beasts, the Questing Beast, the Stalker,
  // gate predators...), bosses, and these marks of a tuned fight or its company (a Hitchcrown and its hosts, a lair's or arena's
  // champions, elites of a hunt): the bus changes ordinary packs only, never a fight a boss's numbers were measured for
  never: f(["boss", "hitchcrown", "hitchHostOf", "eliteId", "elite", "domainBoss", "domainManifestation", "pentBoss", "farArrayBoss", "farArraySummon", "gatePredator", "fracWarden", "marginWarden",
    "mireHeart", "deepLair", "riteBeast", "hordeOf", "packGuardian", "apertureEncounter", "buildingGuardian", "keyKeeper", "objectiveId", "viewportHuntId", "huntInstanceId", "arenaId", "skyEcho", "dungeonRole", "kinJoinOf", "thrallReinforce"]),
});
// Blood gems (save.materials.bloodGem): Sela's forge quenches `gems` of them into one weapon sphere and one armor sphere.
export const BLOOD_GEM = f({ key: "bloodGem", word: "blood gem", quench: f({ gems: 2, makes: f({ weaponSphere: 1, armorSphere: 1 }) }) });

// ------------------------------------------------------------------------------------------------ tiles
const WATER = new Set(["ocean", "deepOcean", "lakeWater", "swampWater", "toxicWater", "river", "shallows", "shallowWater", "water", "dungeonWater", "reefFlat", "meltPool", "tarn", "oasisPool", "cenote"]);
const CHASM = new Set(["abyss", "canyon", "lava", "chasm", "void", "crevasse"]);
const WET = new Map(); // a kind's answer, worked out once (the kinds are a fixed vocabulary): no string or regex a frame
const wetKind = (k) => { let w = WET.get(k); if (w === undefined) { w = WATER.has(k) || /Water$|ocean$/i.test(String(k || "")); if (WET.size < 512) WET.set(k, w); } return w; };
export const bloodWaterTile = (t) => !!t && wetKind(t.kind) && !t.bridge && t.kind !== "bridge";
export const bloodChasmTile = (t) => !!t && !t.bridge && t.kind !== "bridge" && (CHASM.has(t.kind) || !!t.pit || (!!t.chasm && t.kind !== "bridge"));
export const bloodObstacleTile = (t) => !!t && !bloodWaterTile(t) && !bloodChasmTile(t) && (!!t.blocked || !!t.structure || !!t.buildingId);
const tileOf = (map, x, y) => { if (!map?.tiles) return null; const W = map.width || SECTION, tx = Math.floor(x), ty = Math.floor(y); if (tx < 0 || ty < 0 || tx >= W || ty >= (map.height || Math.floor(map.tiles.length / W))) return null; return map.tiles[ty * W + tx] || null; };
export const bloodTileAt = tileOf;

// ------------------------------------------------------------------------------------------------ save
const num = (v, lo = 0, hi = 1e12, d = lo) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
function cleanBus(b) {
  if (!plain(b) || !Number.isFinite(Number(b.gx)) || !Number.isFinite(Number(b.gy))) return null;
  const hx = Math.sign(Number(b.hx) || 0), hy = hx ? 0 : Math.sign(Number(b.hy) || 0); if (!hx && !hy) return null;
  const plan = Array.isArray(b.plan) ? b.plan.slice(0, 48).map((n) => num(n, -64, 96, 0)) : [];
  while (plan.length % 3) plan.pop();
  return { ...b, id: String(b.id || "blood-bus").slice(0, 80), gx: Number(b.gx), gy: Number(b.gy), hx, hy, left: Math.floor(num(b.left, 0, 9)), sec: typeof b.sec === "string" ? b.sec.slice(0, 40) : "",
    wp: Math.floor(num(b.wp, 0, 16)), wait: num(b.wait, 0, 10), legs: Math.floor(num(b.legs, 0, 9)), mapped: b.mapped === true, plan, gems: Math.floor(num(b.gems, 0, 99)),
    yaw: Number.isFinite(Number(b.yaw)) ? Number(b.yaw) : Math.atan2(hy, hx), at: num(b.at, 0, 1e10), srx: Number.isInteger(b.srx) ? b.srx : NaN, sry: Number.isInteger(b.sry) ? b.sry : NaN };
}
function cleanStain(s) {
  if (!plain(s) || !Number.isInteger(s.rx) || !Number.isInteger(s.ry)) return null;
  return { ...s, rx: s.rx, ry: s.ry, ax: s.ax === 1 ? 1 : 0, sgn: Number(s.sgn) < 0 ? -1 : 1, front: num(s.front, -8, 40), left: Number(s.left) >= 0 ? Number(s.left) : -1, haze: num(s.haze, 0, 1) };
}
export function ensureBloodBus(save) {
  if (!save || typeof save !== "object") return null;
  const raw = plain(save.bloodBus) ? save.bloodBus : {};
  save.bloodBus = { ...raw, v: 1, pass: Math.floor(num(raw.pass, 0, 1e9)), cooldown: Math.floor(num(raw.cooldown, 0, 1e6)), seen: Math.floor(num(raw.seen, 0, 1e9)), bus: cleanBus(raw.bus), stain: cleanStain(raw.stain) };
  ensureBloodstorm(save.bloodBus);
  if (save.materials && typeof save.materials === "object" && save.materials.bloodGem != null) save.materials.bloodGem = Math.floor(num(save.materials.bloodGem, 0, 1e9));
  return save.bloodBus;
}
const state = (save) => { const b = save?.bloodBus; return b && b.v === 1 && "bus" in b ? b : ensureBloodBus(save); };

// ------------------------------------------------------------------------------------------------ rolls
const roll = (save, tag, rx, ry, extra = "") => (hashSeed(`${save.seed}:blood-bus:v${BLOOD_BUS.version}:${tag}:${state(save).pass}:${rx}:${ry}${extra}`) % BLOOD_BUS.resolution) / BLOOD_BUS.resolution;
const SIDES = f([f({ name: "west", hx: 1, hy: 0 }), f({ name: "east", hx: -1, hy: 0 }), f({ name: "north", hx: 0, hy: 1 }), f({ name: "south", hx: 0, hy: -1 })]);
export const sectionOf = (g) => Math.floor(g / SECTION);
export const busSection = (b) => `${sectionOf(b.gx)},${sectionOf(b.gy)}`;
// A section entered for the first time: does a bus come through it? Returns the new bus (written to the save) or null. `map` is
// the loaded section (no bus in a settlement, a hamlet, a far domain or a section that is not plain 32×32 ground).
export function bloodBusRoll(save, map, rx, ry, fresh) {
  const B = state(save); if (!B || !fresh || B.bus) return null;
  if (B.cooldown > 0) { B.cooldown--; return null; }
  if (Math.abs(rx) + Math.abs(ry) < BLOOD_BUS.minRing || !map || map.settlement || map.hamlet || map.farDomain || map.tiles?.length !== SECTION * SECTION) return null;
  if (roll(save, "spawn", rx, ry) >= BLOOD_BUS.chance) return null;
  return bloodBusBegin(save, rx, ry);
}
// Starts a pass in section (rx, ry): from the seeded side and lane (or `side`/`lane` given, the Proving Ground's), `back` tiles
// outside the edge, heading in.
export function bloodBusBegin(save, rx, ry, opts = {}) {
  const B = state(save), h = hashSeed(`${save.seed}:blood-bus:v${BLOOD_BUS.version}:route:${B.pass}:${rx}:${ry}`);
  const S = opts.side != null ? SIDES.find((q) => q.name === opts.side) || SIDES[0] : SIDES[h & 3];
  const lane = opts.lane != null ? Math.max(1, Math.min(30, Number(opts.lane))) : BLOOD_BUS.lane.from + ((h >>> 4) % BLOOD_BUS.lane.span), back = opts.back != null ? Number(opts.back) : BLOOD_BUS.back;
  const ox = rx * SECTION, oy = ry * SECTION;
  const gx = S.hx > 0 ? ox - back : S.hx < 0 ? ox + SECTION + back : ox + lane + .5, gy = S.hy > 0 ? oy - back : S.hy < 0 ? oy + SECTION + back : oy + lane + .5;
  const left = opts.sections != null ? Math.floor(opts.sections) : BLOOD_BUS.sections.min + ((h >>> 12) % BLOOD_BUS.sections.span);
  B.bus = { id: `blood-bus:${B.pass}:${rx}:${ry}`, gx, gy, hx: S.hx, hy: S.hy, left: left + 1 /* the start's own neighbour is crossed first */, sec: "", wp: 0, wait: 0, legs: 99 /* no wander before it comes in */, mapped: false, plan: [], gems: 0, yaw: Math.atan2(S.hy, S.hx), at: Number(save.playSeconds) || 0, from: S.name, home: `${rx},${ry}`, ...(opts.straight ? { straight: true } : {}) };
  B.seen++; B.cooldown = BLOOD_BUS.cooldown;
  return B.bus;
}
export const bloodBusSideName = (b) => b?.from || (b?.hx > 0 ? "west" : b?.hx < 0 ? "east" : b?.hy > 0 ? "north" : "south");
// How many wander legs the bus takes in section (rx, ry) on this pass (0: straight through), and the i-th leg's point (local tiles).
export function wanderLegs(save, rx, ry) { const r = roll(save, "wander", rx, ry); if (r >= BLOOD_BUS.wander.chance) return 0; const W = BLOOD_BUS.wander; return W.min + Math.floor(roll(save, "legs", rx, ry) * W.span); }
export function wanderPoint(save, rx, ry, i, out) {
  const M = BLOOD_BUS.wander.margin, span = SECTION - 2 * M;
  out.x = M + roll(save, "wx", rx, ry, `:${i}`) * span; out.y = M + roll(save, "wy", rx, ry, `:${i}`) * span; return out;
}

// ------------------------------------------------------------------------------------------------ the route in a section
// The plan: up to 16 points (local tiles of the bus's section; a point may lie past an edge) as [x, y, pause], the last one past
// the far edge on its heading. The wander legs it has left come first, then the way out; with the section's map at hand, a chasm
// across a straight leg is skirted by the nearest lane that crosses it on ground (a bridge) within `bridge.reach`, else flown.
const WP = { x: 0, y: 0 };
export function planSection(save, bus, map = null) {
  const rx = sectionOf(bus.gx), ry = sectionOf(bus.gy), ox = rx * SECTION, oy = ry * SECTION, n = bus.straight ? 0 : wanderLegs(save, rx, ry), pts = [];
  let x = bus.gx - ox, y = bus.gy - oy;
  for (let i = bus.legs; i < n; i++) { wanderPoint(save, rx, ry, i, WP); pts.push(WP.x, WP.y, BLOOD_BUS.wander.pause); x = WP.x; y = WP.y; }
  // out on its heading, from where the last leg left it, keeping that lane
  const ex = bus.hx > 0 ? SECTION + 2 : bus.hx < 0 ? -2 : x, ey = bus.hy > 0 ? SECTION + 2 : bus.hy < 0 ? -2 : y;
  if (map) { const lane = bridgeLane(map, x, y, bus.hx, bus.hy); if (lane) { pts.push(lane[0], lane[1], 0, lane[2], lane[3], 0); x = lane[2]; y = lane[3]; } }
  pts.push(bus.hx ? ex : x, bus.hy ? ey : y, 0);
  bus.plan = pts.slice(0, 48); bus.wp = 0; bus.mapped = !!map; bus.sec = `${rx},${ry}`; bus.srx = rx; bus.sry = ry; return bus.plan;
}
// From (x, y) on heading (hx, hy): if a chasm lies ahead on this lane, the nearest lane within `bridge.reach` that crosses the same
// stretch on ground: [x0, y0, x1, y1], the points before and after it on that lane. Null when the lane is clear or no bridge is near.
export function bridgeLane(map, x, y, hx, hy) {
  const along = (k) => hx ? x + hx * k : x, side = (k) => hy ? y + hy * k : y;
  let a = -1, b = -1;
  for (let k = 0; k < SECTION + 2; k += .5) { const t = tileOf(map, along(k), side(k)); if (!t) { if (a >= 0) break; continue; } if (bloodChasmTile(t)) { if (a < 0) a = k; b = k; } else if (a >= 0) break; }
  if (a < 0) return null;
  const R = BLOOD_BUS.bridge.reach;
  for (let d = 1; d <= R; d++) for (const s of [1, -1]) {
    const o = d * s; let ok = true;
    for (let k = a - 1; k <= b + 1 && ok; k += .5) { const px = hx ? along(k) : x + o, py = hy ? side(k) : y + o, t = tileOf(map, px, py); if (!t || bloodChasmTile(t) || bloodObstacleTile(t) && !t.slope) ok = false; }
    if (ok) { const k0 = Math.max(0, a - 1.5), k1 = b + 1.5; return hx ? [along(k0), y + o, along(k1), y + o] : [x + o, side(k0), x + o, side(k1)]; }
  }
  return null;
}

// ------------------------------------------------------------------------------------------------ one step
// Moves the bus one frame (dt s) along its plan; `map`: the loaded section when it is the bus's own (else null: it drives the plan
// it has, or a plain one). Returns the same STEP record each call: { moving, crossed, gone, speed, terrain } (terrain: 0 ground,
// 1 water, 2 chasm, 3 climbing). Writes only the bus record.
const STEP = { moving: false, crossed: false, gone: false, speed: .5, terrain: 0, entered: "" };
export function bloodBusStep(save, dt, map = null, mapRx = NaN, mapRy = NaN, terrainSpeed = 0) {
  STEP.moving = false; STEP.crossed = false; STEP.gone = false; STEP.speed = 0; STEP.terrain = 0; STEP.entered = "";
  const B = state(save), bus = B?.bus; if (!bus || !(dt > 0)) return STEP;
  const srx = sectionOf(bus.gx), sry = sectionOf(bus.gy), here = map && mapRx === srx && mapRy === sry ? map : null;
  if (bus.srx !== srx || bus.sry !== sry || (here && !bus.mapped)) planSection(save, bus, here);
  if (bus.wait > 0) { bus.wait = Math.max(0, bus.wait - dt); turnToward(bus, dt); return STEP; }
  const P = bus.plan, ox = sectionOf(bus.gx) * SECTION, oy = sectionOf(bus.gy) * SECTION;
  if (bus.wp * 3 >= P.length) planSection(save, bus, here);
  const tx = ox + P[bus.wp * 3], ty = oy + P[bus.wp * 3 + 1], dx = tx - bus.gx, dy = ty - bus.gy, d = hypot2(dx, dy);
  const wander = bus.wp * 3 < P.length && P[bus.wp * 3 + 2] > 0, base = terrainSpeed > 0 ? terrainSpeed : wander ? BLOOD_BUS.speed.wander : BLOOD_BUS.speed.drive;
  const step = Math.min(d, base * dt);
  if (d > 1e-6) { bus.gx += dx / d * step; bus.gy += dy / d * step; }
  STEP.moving = step > 0; STEP.speed = base;
  turnToward(bus, dt, dx, dy);
  if (d - step <= 1e-4) { const pause = P[bus.wp * 3 + 2]; if (pause > 0) { bus.wait = pause; bus.legs++; } bus.wp++; }
  const nrx = sectionOf(bus.gx), nry = sectionOf(bus.gy);
  if (nrx !== srx || nry !== sry) { STEP.crossed = true; STEP.entered = `${nrx},${nry}`; bus.legs = 0; bus.left--; if (bus.left <= 0) { STEP.gone = true; B.bus = null; B.pass++; } else planSection(save, bus, null); }
  return STEP;
}
function turnToward(bus, dt, dx = 0, dy = 0) {
  let want = bus.yaw;
  if (dx || dy) want = Math.atan2(dy, dx); else { const P = bus.plan, ox = sectionOf(bus.gx) * SECTION, oy = sectionOf(bus.gy) * SECTION; if (bus.wp * 3 < P.length) want = Math.atan2(oy + P[bus.wp * 3 + 1] - bus.gy, ox + P[bus.wp * 3] - bus.gx); }
  const dd = Math.atan2(Math.sin(want - bus.yaw), Math.cos(want - bus.yaw)), m = BLOOD_BUS.speed.turn * dt * (dx || dy ? 3 : 1);
  bus.yaw += Math.abs(dd) <= m ? dd : Math.sign(dd) * m;
}
// The bus is gone (too far from the Wayfarer, or a Proving Ground reset): a new pass may begin later.
export function bloodBusEnd(save) { const B = state(save); if (!B?.bus) return false; B.bus = null; B.pass++; return true; }
export function bloodBusFar(save, rx, ry) { const b = state(save)?.bus; return !!b && Math.max(Math.abs(sectionOf(b.gx) - rx), Math.abs(sectionOf(b.gy) - ry)) > BLOOD_BUS.lose; }
export const bloodBusIn = (save, rx, ry) => { const b = state(save)?.bus; return !!b && sectionOf(b.gx) === rx && sectionOf(b.gy) === ry; };

// ------------------------------------------------------------------------------------------------ the run-over
// Is a point (world tiles: her feet) under the cab? The cab is its front `body.seg` tiles: from `kill.back` behind its front axle to
// `kill.front` past it, `kill.half` to each side (her own footprint included). `fx`, `fy`, `yaw`: the cab's front axle and heading.
export function underCab(px, py, fx, fy, yaw, K = BLOOD_BUS.kill) {
  const c = Math.cos(yaw), s = Math.sin(yaw), dx = px - fx, dy = py - fy, u = dx * c + dy * s, v = -dx * s + dy * c;
  return u <= K.front && u >= -K.back - BLOOD_BUS.body.seg && Math.abs(v) <= K.half; // (the cab: its first `seg` tiles)
}

// ------------------------------------------------------------------------------------------------ blood gems
// A foe that fell blood-empowered: whether it drops a gem (seeded by the pass and the foe's id), up to `gem.cap` a pass.
export function bloodGemDrops(save, foeId) {
  const b = state(save)?.bus, G = BLOOD_EMPOWER.gem; if (!b || b.gems >= G.cap) return false;
  if ((hashSeed(`${save.seed}:blood-bus:v${BLOOD_BUS.version}:gem:${b.id}:${foeId}`) % 1000) / 1000 >= G.chance) return false;
  b.gems++; const m = save.materials || (save.materials = {}); m.bloodGem = (Number(m.bloodGem) || 0) + 1; return true;
}
// Sela's forge: quench BLOOD_GEM.quench.gems blood gems into one weapon sphere and one armor sphere. Returns { ok, message }.
export function bloodQuench(save) {
  const Q = BLOOD_GEM.quench, m = save.materials || (save.materials = {}), have = Math.max(0, Number(m.bloodGem) || 0);
  if (have < Q.gems) return { ok: false, message: BLOOD_BUS.text.quenchNeed(Q.gems, have) };
  m.bloodGem = have - Q.gems; for (const [k, n] of Object.entries(Q.makes)) m[k] = (Number(m[k]) || 0) + n;
  return { ok: true, message: BLOOD_BUS.text.quenched(Q.gems) };
}

// The Atlas (Tim, 2026-12-30: show "a red haze... similar to how the Hailheart storm shows... just localized, one section"): the
// section the bus is in, at full strength, so it can be chased; and the section it reddened, fainter as its stain fades. Only
// sections she has explored. Returns up to two { rx, ry, k } in a reused list.
export const BLOOD_ATLAS = f({ faint: .45, label: "The Blood Bus" });
const MARKS = [{ rx: 0, ry: 0, k: 0, bus: true }, { rx: 0, ry: 0, k: 0, bus: false }], MARK_OUT = [];
export function bloodAtlasMarks(save) {
  MARK_OUT.length = 0; const B = save?.bloodBus, ex = save?.explored || {}; if (!B) return MARK_OUT;
  const b = B.bus; if (b) { const rx = sectionOf(b.gx), ry = sectionOf(b.gy); if (ex[`${rx},${ry}`]) { Object.assign(MARKS[0], { rx, ry, k: 1 }); MARK_OUT.push(MARKS[0]); } }
  const S = B.stain; if (S && ex[`${S.rx},${S.ry}`] && !(b && sectionOf(b.gx) === S.rx && sectionOf(b.gy) === S.ry)) {
    const W = BLOOD_BUS.water, ps = Number(save.playSeconds) || 0, fade = S.left < 0 ? 1 : Math.max(0, Math.min(1, 1 - (ps - S.left - W.linger) / W.fade));
    if (fade > .02) { Object.assign(MARKS[1], { rx: S.rx, ry: S.ry, k: fade * BLOOD_ATLAS.faint }); MARK_OUT.push(MARKS[1]); } }
  return MARK_OUT;
}
