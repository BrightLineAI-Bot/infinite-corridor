// The Blood Bus's hooks into the game (blood-bus.ts holds its rules and numbers). game.ts calls only these, one line each; this
// module never imports game.ts.
//   bloodBusArrive(game, fresh)   loadArea, an overworld section: the roll on ground entered for the first time (`fresh`).
//   bloodBusTick(game, dt, now, tuned) each frame (updateFrame, overworld only): the bus drives; its one body (its stations cab to
//                                 tail, the inchworm's stretch and arch climbing, wings over a chasm) and
//                                 its run-over; the blood rain, the water's red and the wake; the empowered foes, their shields,
//                                 heals, eruptions and death bursts (bleed), and blood gems.
//   bloodBusDealt(source)         packHurt: a blood-empowered foe's blows are ×BLOOD_EMPOWER.dealt.
//   bloodBusView(game)            for the renderers and tests: this frame's drawn bus and effects (read only).
// Runtime only, on game._bloodBus (rebuilt from the save after a load: the bus's place, heading, plan and pause are the save's, so
// a reload or exact resume puts it where it was). Everything is preallocated: nothing is allocated per frame.
import { BLOOD_BUS, BLOOD_EMPOWER, SECTION, ensureBloodBus, bloodBusRoll, bloodBusStep, bloodBusEnd, bloodBusFar, sectionOf, underCab, bloodGemDrops,
  bloodWaterTile, bloodChasmTile, bloodObstacleTile, bloodTileAt, bloodBusSideName } from "./blood-bus.js?v=r1576-4ffd8866bdf4";
import { applyBleed, BLEED } from "./bleed.js?v=r1576-4ffd8866bdf4";
import { hypot2 } from "./close-view-mesh.js?v=r1576-4ffd8866bdf4";

const TR = BLOOD_BUS.body.trail, NST = BLOOD_BUS.body.stations;
function runtime(game) {
  let R = game._bloodBus;
  if (!R) R = game._bloodBus = { dbl: false,
    on: false, here: false, id: "", rx: NaN, ry: NaN, ox: 0, oy: 0, moving: false, wait: 0, climb: 0, wings: 0, flap: 0, horn: 99, lights: 1, haze: 0, yaw: 0, terrain: 0,
    trail: new Float64Array(TR * 2), nTrail: 0, headTrail: 0, ground: 0,
    // the body's stations, cab (0) to tail: local x, y, level (its ground's height in levels, the wings' lift in), yaw; `base` the
    // ground's height eased; `arch` the inchworm's arch over it (tiles); `len` how far apart its ends are, `span` its body's length
    st: new Float64Array(NST * 4), base: new Float64Array(NST), arch: new Float64Array(NST), len: 0, span: 0, inch: 0, pace: 1,
    head: new Float64Array(2), path: new Float32Array(32 * 2), nPath: 0,
    erupt: Array.from({ length: BLOOD_EMPOWER.erupt.max }, () => ({ on: false, x: 0, y: 0, t: 0, warn: 0, burst: 0, src: null, damage: 0 })),
    bursts: Array.from({ length: BLOOD_EMPOWER.burst.max }, () => ({ on: false, x: 0, y: 0, t: 0, burst: 0, src: null, damage: 0 })),
    wake: new Float64Array(BLOOD_BUS.wake.points * 3), nWake: 0, wakeAt: 0, warned: "", said: "", keyId: "", keyRx: NaN, keyRy: NaN, killNote: false, empowered: 0, stainSec: "",
  };
  if (!R.dbl) { R.dbl = true; for (const k of DOUBLES) { const v = R[k]; R[k] = .5; R[k] = v; } } // these fields hold doubles from the start (no boxed number a frame)
  return R;
}
const DOUBLES = Object.freeze(["ox", "oy", "wait", "climb", "wings", "flap", "horn", "lights", "haze", "yaw", "ground", "wakeAt", "len", "span", "inch", "pace"]);
export const bloodBusView = (game) => game?._bloodBus || null;
const special = (e) => { for (const k of BLOOD_EMPOWER.never) if (e[k]) return true; return false; };
const elig = (e, tuned) => !!e && !e.dead && !special(e) && !(tuned && tuned(e)) && e.hp > 0 && e.maxHp > 0 && e.kind !== "npc" && !e.boss && !e.worldBeast && !e.questingBeast && !e.stalker && !e.ambient && !e.passiveBehavior && !e.illusion
  && !e.summonedBy && !e.astralCompanionOf && !e.astralAllyOf && !e.passingBeast && !e.retreating && !e.fleeTo && !e.friendly && !e.playerAlly && !e.ally && !e.untargetable && !e.mount && !e.townsfolk && !(e.skirmishId && !e.skirmishProvoked);
export const bloodBusDealt = (e) => e && e.bloodEmpowered && !e.dead ? BLOOD_EMPOWER.dealt : 1;

// ------------------------------------------------------------------------------------------------ arrival
export function bloodBusArrive(game, fresh) {
  if (game?.area !== "overworld" || !game.save) return null;
  ensureBloodBus(game.save);
  const bus = bloodBusRoll(game.save, game.map, game.rx, game.ry, fresh);
  if (bus) { const R = runtime(game); R.nTrail = 0; R.keyId = ""; }
  return bus;
}

// ------------------------------------------------------------------------------------------------ each frame
// (whole-number arguments only: a double passed to a call that is not inlined is boxed)
const tileI = (map, tx, ty) => { const W = map?.width || SECTION; return map?.tiles && tx >= 0 && ty >= 0 && tx < W && ty < (map.height || SECTION) ? map.tiles[ty * W + tx] || null : null; };
const levelOf = (t, R) => { if (!t) return R.ground; if (bloodChasmTile(t)) return R.ground; const l = Number(t.elev) || 0; return l + (bloodObstacleTile(t) && !t.slope ? BLOOD_BUS.climb.obstacle : 0); };
// The point `d` tiles behind the head along the trail (global tiles), into out[0..1]; the trail's direction there into out[2].
const PT = new Float64Array(3);
function along(R) { // the distance behind is PT[0] on the way in
  const T = R.trail; let rem = PT[0], i = R.headTrail, x = T[i * 2], y = T[i * 2 + 1];
  for (let k = 1; k < R.nTrail; k++) { const j = (i - 1 + TR) % TR, nx = T[j * 2], ny = T[j * 2 + 1], seg = hypot2(nx - x, ny - y);
    if (seg >= rem && seg > 1e-9) { const q = rem / seg; PT[0] = x + (nx - x) * q; PT[1] = y + (ny - y) * q; PT[2] = Math.atan2(y - ny, x - nx); return PT; }
    rem -= seg; x = nx; y = ny; i = j; }
  const yaw = R.yaw; PT[0] = x - Math.cos(yaw) * rem; PT[1] = y - Math.sin(yaw) * rem; PT[2] = yaw; return PT;
}
function layTrail(R, bus) {
  const c = Math.cos(bus.yaw), s = Math.sin(bus.yaw), st = BLOOD_BUS.body.step;
  for (let k = 0; k < TR; k++) { const i = TR - 1 - k; R.trail[i * 2] = bus.gx - c * st * k; R.trail[i * 2 + 1] = bus.gy - s * st * k; }
  R.headTrail = TR - 1; R.nTrail = TR; R.yaw = bus.yaw;
}
function pushTrail(R, gx, gy) {
  const T = R.trail, i = R.headTrail, d = hypot2(gx - T[i * 2], gy - T[i * 2 + 1]);
  if (d >= BLOOD_BUS.body.step) { const j = (i + 1) % TR; T[j * 2] = gx; T[j * 2 + 1] = gy; R.headTrail = j; R.nTrail = Math.min(TR, R.nTrail + 1); }
  else { T[i * 2] = gx; T[i * 2 + 1] = gy; } // the head point rides with the bus until a step is made
}

export function bloodBusTick(game, dt, now, tuned = null) { // tuned: game.ts wayfarerTuned (a foe tuned to her is never empowered)
  const save = game?.save; if (!save || !(dt > 0)) return;
  const R = runtime(game), B = save.bloodBus && save.bloodBus.v === 1 ? save.bloodBus : ensureBloodBus(save);
  if (R.killNote && game.player?.hp > 0 && !game.fallen) { R.killNote = false; game.message = `${BLOOD_BUS.text.dead} ${game.message || ""}`.trim(); } // said again over the recovery's own line
  if (game.area !== "overworld") { R.on = false; R.here = false; clearEmpowered(game, R); return; }
  const rx = game.rx, ry = game.ry, ox = rx * SECTION, oy = ry * SECTION, map = game.map; R.rx = rx; R.ry = ry; R.ox = ox; R.oy = oy;
  if (B.bus && bloodBusFar(save, rx, ry)) bloodBusEnd(save);
  const bus = B.bus, ps = save.playSeconds || 0;
  tickEffects(game, R, dt, now);
  tickStain(game, R, B, dt, ps, bus);
  if (!bus) { R.on = false; R.here = false; R.moving = false; clearEmpowered(game, R); R.haze = Math.max(0, R.haze - dt / BLOOD_BUS.haze.linger); return; }
  if (R.id !== bus.id || R.nTrail === 0) { R.id = bus.id; layTrail(R, bus); R.climb = 0; R.wings = 0; R.ground = 0; R.horn = 99; R.base.fill(0); }
  const inMine = sectionOf(bus.gx) === rx && sectionOf(bus.gy) === ry;
  // the terrain under and just ahead of the cab, in this section's map (other sections: plain ground)
  let terrain = 0, chasmAhead = false;
  if (inMine) {
    const hx = bus.gx - ox, hy = bus.gy - oy, t = tileI(map, Math.floor(hx), Math.floor(hy)), c = Math.cos(R.yaw), s = Math.sin(R.yaw), A = BLOOD_BUS.wings.ahead, ta = tileI(map, Math.floor(hx + c * A), Math.floor(hy + s * A));
    if (bloodChasmTile(t)) terrain = 2; else if (bloodWaterTile(t)) terrain = 1; else if (t) R.ground = levelOf(t, R);
    chasmAhead = bloodChasmTile(ta) || bloodChasmTile(tileI(map, Math.floor(hx + c * A * .5), Math.floor(hy + s * A * .5)));
  }
  const speed = R.wings > .5 ? BLOOD_BUS.speed.fly : R.climb > .3 ? BLOOD_BUS.speed.climb * R.pace : 0;
  const ST = bloodBusStep(save, dt, map, rx, ry, speed);
  if (!B.bus) { R.on = false; R.here = false; R.moving = false; clearEmpowered(game, R); if (ST.gone && inMine) game.message = BLOOD_BUS.text.gone; return; }
  R.moving = ST.moving; R.wait = bus.wait; R.yaw = bus.yaw; R.terrain = terrain;
  pushTrail(R, bus.gx, bus.gy);
  // the body: one body along the trail, its stations cab to tail; climbing it inches (BLOOD_BUS.inch), flying it lifts on wings
  const Bd = BLOOD_BUS.body, I = BLOOD_BUS.inch, L0 = Bd.length, k = R.climb, S = L0 * (1 + I.stretch * k), Dmin = S - (S - S * I.minSpan) * k;
  if (k > .02) { R.inch += dt / I.period; if (R.inch >= 1) R.inch -= 1; } else R.inch = 0;
  const ph = R.inch, ext = ph < I.extend, e = ext ? ph / I.extend : (ph - I.extend) / (1 - I.extend), sm = e * e * (3 - 2 * e);
  const D = ext ? Dmin + (S - Dmin) * sm : S + (Dmin - S) * sm; // reaching out, then drawing in
  R.len = D; R.span = S; R.pace = 1 + ((ext ? I.fast : I.slow) - 1) * k;
  const h = .6366 * Math.sqrt(Math.max(0, D * (S - D))); // a sine arch over D whose length is S: about (2/pi) sqrt(D (S - D))
  let lo = Infinity, hi = -Infinity, obstacle = false, overChasm = terrain === 2;
  for (let i = 0; i < NST; i++) {
    const u = i / (NST - 1); PT[0] = D * u; const p = along(R), lx = p[0] - ox, ly = p[1] - oy, o = i * 4;
    R.st[o] = lx; R.st[o + 1] = ly; R.st[o + 3] = p[2]; R.arch[i] = h * Math.sin(Math.PI * u);
    let lv = R.base[i];
    if (inMine) { const t = tileI(map, Math.floor(lx), Math.floor(ly)); if (bloodChasmTile(t)) { overChasm = true; lv = R.ground; } else { lv = levelOf(t, R); if (bloodObstacleTile(t) && !t.slope) obstacle = true; } }
    else lv = 0;
    lo = Math.min(lo, lv); hi = Math.max(hi, lv); R.base[i] += (lv - R.base[i]) * Math.min(1, 6 * dt); R.st[o + 2] = R.base[i];
  }
  R.climb += (((hi - lo >= BLOOD_BUS.climb.rise || obstacle) ? 1 : 0) - R.climb) * Math.min(1, BLOOD_BUS.climb.ease * dt);
  R.wings += ((overChasm || chasmAhead ? 1 : 0) - R.wings) * Math.min(1, BLOOD_BUS.wings.ease * dt);
  if (R.wings > .01) { R.flap += dt * BLOOD_BUS.wings.flap * Math.PI * 2; if (R.flap > 1e4) R.flap -= 2e3 * Math.PI; const lift = BLOOD_BUS.wings.lift * R.wings; for (let i = 0; i < NST; i++) R.st[i * 4 + 2] = Math.max(R.base[i], R.ground) + lift; }
  R.head[0] = bus.gx - ox; R.head[1] = bus.gy - oy;
  R.on = R.head[0] > -16 && R.head[0] < SECTION + 16 && R.head[1] > -16 && R.head[1] < SECTION + 16;
  R.horn = Math.min(99, R.horn + dt);
  // the path ahead (its telegraph): the plan's points from the head, cut at about 12 tiles
  planPath(R, bus);
  // the wake on water
  if (terrain === 1 && R.moving && ps - R.wakeAt >= BLOOD_BUS.wake.every) { R.wakeAt = ps; const W = R.wake, n = BLOOD_BUS.wake.points; W.copyWithin(3, 0, (n - 1) * 3); W[0] = bus.gx; W[1] = bus.gy; W[2] = ps; R.nWake = Math.min(n, R.nWake + 1); }
  // its arrival: the horn and the word, once a section
  const lx = R.head[0], ly = R.head[1], near = lx > -BLOOD_BUS.back - 2 && lx < SECTION + BLOOD_BUS.back + 2 && ly > -BLOOD_BUS.back - 2 && ly < SECTION + BLOOD_BUS.back + 2;
  const fresh = R.keyId !== bus.id || R.keyRx !== rx || R.keyRy !== ry; if (fresh) { R.keyId = bus.id; R.keyRx = rx; R.keyRy = ry; R.warned = ""; R.said = ""; } // once a bus and section (no string built a frame)
  if (near && !inMine && !R.warned) { R.warned = "y"; R.horn = 0; game.message = BLOOD_BUS.text.coming(edgeName(lx, ly)); game.rumbleCue?.("danger"); }
  if (inMine && !R.said) { R.said = "y"; R.horn = 0; if (!R.warned) { R.warned = "y"; game.message = BLOOD_BUS.text.coming(bloodBusSideName(bus)); } else game.message = BLOOD_BUS.text.here; }
  if (wanderPausing(bus) && R.horn > 2.4 && bus.wait > 1.2) R.horn = 0; // a horn before each turn
  R.here = inMine;
  R.haze = inMine ? Math.min(1, R.haze + dt / BLOOD_BUS.haze.in) : Math.max(0, R.haze - dt / BLOOD_BUS.haze.linger);
  if (inMine) empower(game, R, dt, now, tuned); else clearEmpowered(game, R);
  runOver(game, R, bus, now);
}
const wanderPausing = (bus) => bus.wait > 0;
const edgeName = (lx, ly) => lx < 0 ? "west" : lx >= SECTION ? "east" : ly < 0 ? "north" : "south";
function planPath(R, bus) {
  const P = bus.plan, sx = sectionOf(bus.gx) * SECTION - R.ox, sy = sectionOf(bus.gy) * SECTION - R.oy, out = R.path, cap = out.length / 2;
  let x = R.head[0], y = R.head[1], left = 12, n = 0; out[n * 2] = x; out[n * 2 + 1] = y; n++;
  for (let i = bus.wp; i * 3 < P.length && left > 0 && n < cap; i++) {
    const tx = sx + P[i * 3], ty = sy + P[i * 3 + 1], d = hypot2(tx - x, ty - y), k = d > left ? left / d : 1;
    x += (tx - x) * k; y += (ty - y) * k; left -= d * k; out[n * 2] = x; out[n * 2 + 1] = y; n++;
  }
  R.nPath = n;
}

// ------------------------------------------------------------------------------------------------ the run-over
function runOver(game, R, bus, now) {
  const p = game.player; if (!p || !(p.hp > 0) || !R.here || !R.moving || R.wings > .5 || game.fallen) return;
  // A dodge through its bumper is a dodge, but not under the ground (Tim, 2026-12-30: "you die even if you're underground"): Mire Walk's
  // own short guard (beast-passive-run.ts tickDive; read here so this module imports no runtime) never saves her from the cab.
  if (now < (p.invulnerableUntil || 0) && !game.beastPass?.dive) return;
  const fx = R.ox + p.x + .5, fy = R.oy + p.y + .75, K = BLOOD_BUS.kill;
  if (!underCab(fx, fy, bus.gx, bus.gy, bus.yaw, { front: K.front + K.foot, back: K.back, half: K.half })) return;
  const pl = Number(game.elevationHere?.(p.x, p.y)) || 0; if (Math.abs(pl - R.st[2]) > 1.6) return; // far above or below it (a cliff top it passes under)
  p.hp = 0; game._fatalBlow = true; /* a fatal blow: game.ts sets health back to 0 after the plating, the robot and the ward have settled (they hand nothing back) */ game.message = BLOOD_BUS.text.dead; game.bloodBusKill = (game.bloodBusKill || 0) + 1; R.killNote = true;
}

// ------------------------------------------------------------------------------------------------ the empowered foes
function empower(game, R, dt, now, tuned) {
  const E = BLOOD_EMPOWER, p = game.player, px = p.x + .5, py = p.y + .75; let n = 0, i = 0;
  for (const e of game.enemies || []) {
    i++;
    if (e.bloodEmpowered && e.dead && !e._bloodBurst) deathBurst(game, R, e);
    if (!elig(e, tuned)) { if (e.bloodEmpowered && !e.dead) { e.bloodEmpowered = 0; e.bloodShield = 0; } continue; }
    if (!e.bloodEmpowered) { e.bloodEmpowered = 1; e.bloodShield = Math.round(e.maxHp * E.shield); e.bloodShieldMax = e.bloodShield; e.bloodHealIn = E.heal.every; e.bloodEruptIn = E.erupt.first + (i % 5) * E.erupt.stagger; e._bloodHp = e.hp; }
    n++;
    // the shield soaks what its health lost since the last frame (any blow, any source); a killing blow goes through
    if (e.bloodShield > 0 && e.hp < e._bloodHp) { const back = Math.min(e.bloodShield, e._bloodHp - e.hp); e.hp += back; e.bloodShield -= back; }
    if ((e.bloodHealIn -= dt) <= 0) { e.bloodHealIn += E.heal.every; if (e.hp < e.maxHp) e.hp = Math.min(e.maxHp, e.hp + Math.max(1, Math.round(e.maxHp * E.heal.share))); }
    e._bloodHp = e.hp;
    if (e.aggro && (e.bloodEruptIn -= dt) <= 0) {
      e.bloodEruptIn = E.erupt.every;
      if (hypot2(e.x + .5 - px, e.y + .75 - py) <= E.erupt.range && p.hp > 0) { let s = null; for (const q of R.erupt) if (!q.on) { s = q; break; } if (s) { s.on = true; s.x = px; s.y = py; s.t = 0; s.warn = E.erupt.warn; s.burst = 0; s.src = e; s.damage = Math.max(1, (Number(e.damage) || 1) * E.erupt.share); } }
    }
  }
  R.empowered = n;
}
function clearEmpowered(game, R) {
  R.empowered = 0;
  for (const e of game.enemies || []) if (e.bloodEmpowered) { if (e.dead && !e._bloodBurst) deathBurst(game, R, e); e.bloodEmpowered = 0; e.bloodShield = 0; }
}
function deathBurst(game, R, e) {
  e._bloodBurst = true;
  let s = R.bursts[0]; for (const q of R.bursts) if (!q.on) { s = q; break; } s.on = true; s.x = e.x + .5; s.y = e.y + .75; s.t = 0; s.burst = 0; s.src = e; s.damage = Math.max(1, (Number(e.damage) || 1) * BLOOD_EMPOWER.burst.share);
  if (e.rewarded && !e.noRewards && !e.summonedBy && bloodGemDrops(game.save, e.id)) { game.message = BLOOD_BUS.text.gem(game.save.materials.bloodGem); }
}
// The eruptions' and bursts' clocks: marked, then they burst (once) and fade.
function tickEffects(game, R, dt, now) {
  const E = BLOOD_EMPOWER, p = game.player, px = p ? p.x + .5 : 0, py = p ? p.y + .75 : 0;
  for (const s of R.erupt) if (s.on) {
    s.t += dt;
    if (s.t >= s.warn && !s.burst) { s.burst = 1; if (p && p.hp > 0 && hypot2(px - s.x, py - s.y) <= E.erupt.radius) game.packHurt?.(s.src, s.damage, { source: "bloodEruption" }, now); }
    if (s.t >= s.warn + .6) { s.on = false; s.src = null; }
  }
  for (const s of R.bursts) if (s.on) {
    s.t += dt;
    if (s.t >= E.burst.fuse && !s.burst) { s.burst = 1; if (p && p.hp > 0 && hypot2(px - s.x, py - s.y) <= E.burst.radius && game.packHurt?.(s.src, s.damage, { source: "bloodBurst" }, now)) { if (applyBleed(game.save)) game.message = BLEED.text.start; } }
    if (s.t >= E.burst.fuse + .7) { s.on = false; s.src = null; }
  }
}

// ------------------------------------------------------------------------------------------------ the water's red and the rain
// One stain at a time (save.bloodBus.stain): the section the Wayfarer last saw it in. `ax` the heading's axis, `sgn` its sense,
// `front` how far from the side it came in the red has spread (tiles), `left` when the bus left (play seconds; -1 while there).
function tickStain(game, R, B, dt, ps, bus) {
  const W = BLOOD_BUS.water, rx = game.rx, ry = game.ry;
  let S = B.stain;
  const busHere = !!bus && sectionOf(bus.gx) === rx && sectionOf(bus.gy) === ry;
  if (busHere && (!S || S.rx !== rx || S.ry !== ry || S.left >= 0 && S.id !== bus.id)) S = B.stain = { rx, ry, ax: bus.hx ? 0 : 1, sgn: (bus.hx || bus.hy) < 0 ? -1 : 1, front: 0, left: -1, id: bus.id };
  if (!S || S.rx !== rx || S.ry !== ry) return;
  if (busHere) { const prog = progressOf(S, bus.gx - R.ox, bus.gy - R.oy); S.front = Math.min(Math.max(S.front, Math.min(prog, S.front + W.lag * dt)), SECTION + W.soft); S.left = -1; }
  else { if (S.left < 0) S.left = ps; S.front = Math.min(SECTION + W.soft, S.front + W.after * dt); if (ps - S.left > W.linger + W.fade) B.stain = null; }
}
export const progressOf = (S, lx, ly) => S.ax === 0 ? (S.sgn > 0 ? lx : SECTION - lx) : (S.sgn > 0 ? ly : SECTION - ly);
// The red over a water tile at (tx, ty) of the section the stain is in: 0..1 (times BLOOD_BUS.water.alpha when drawn).
export function bloodWaterShare(save, tx, ty, ps) {
  const S = save?.bloodBus?.stain; if (!S) return 0;
  const W = BLOOD_BUS.water, d = progressOf(S, tx + .5, ty + .5), k = Math.max(0, Math.min(1, (S.front - d) / W.soft + .5));
  const fade = S.left < 0 ? 1 : Math.max(0, Math.min(1, 1 - (ps - S.left - W.linger) / W.fade));
  return k * fade;
}
