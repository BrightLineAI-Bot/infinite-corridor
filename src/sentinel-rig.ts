// The Sentinel Rig, Technomancer's Broil and Technomancer's Edge (Tim, 2026-11-30). A primary weapon: a harness on the Wayfarer's
// back with mechanical arms that reach out from her left and right sides; a third arm, a cannon, rides up over her head. This
// module holds the numbers, the find, the runtime pools (the cannon's pulses, Broil's hold and eruptions, the awakened slashes)
// and the drawings; game.ts, weapon-arts.ts and awakened-arts.ts call it.
//
// ARMS: one to begin with; each Echo glyph socketed in the rig adds one, at most `arms.max` (game.ts rigArms counts them as the
// Iron Fists count theirs for afterimages: glyphs.ts hostLoadout(save, "melee").count("echo")). Echo glyphs in the rig add arms
// INSTEAD of the Echo's delayed copy of each blow (as the fists' Echo glyphs add afterimages instead), so they never pay twice.
//
// THE CYCLE (SENTINEL_RIG.cycle): every accepted press is the next step of a cycle as long as the arms: 1 arm, a left chop each
// press; 2 arms, left chop then right chop; 3 arms, left chop, right chop, cannon blast. A press more than `window` s after the
// last starts the cycle again at the left chop.
//
// A CHOP (SENTINEL_RIG.chops): an arm sweeps an annular sector round the Wayfarer from `hilt` out to the weapon's reach
// (profile.range x the reach bonuses), between `from` and `to` degrees from the aim (positive clockwise on screen, so her right;
// negative her left). The left chop starts outside a 90-degree forward cone on her left (-115) and comes down toward the front, a
// little past centre (+15); the right chop mirrors it. The two together span 230 degrees (the Verge Cleaver's arc is 180) and reach
// 2.05 tiles (the Cleaver's 1.75). Walls shield as they do a swing. Each chop lands `share` of a hit through the weapon's own
// pipeline (game.ts primaryAttack: meleeHitFoe, the melee glyphs, Imbue, on-hit effects).
//
// THE CANNON (SENTINEL_RIG.cannon): the third arm fires an energy pulse along the aim, `speed` tiles a second for `range` tiles; it
// bursts on the first foe (or wall), striking that foe for `share` of a hit and every other foe within `burst` for `splash` of
// that, through game.artBlow (the melee glyphs). A fixed pool of `pool` pulses (a further one replaces the oldest).
//
// TECHNOMANCER'S BROIL (BROIL; a Transit Lattice art, weapon-arts.ts WEAPON_ARTS.arts.broil): armed by three presses like every
// weapon art, the charge kept until spent. Armed, holding Attack past the art's grace spends it: the arms stab into the ground and
// she stands still while Attack is held. Every `tick` s, `eruptions` eruptions burst beneath the up to `eruptions` nearest foes
// within `reach` of her (with fewer foes the eruptions go round them again, so all of them stack under a single foe), each
// `eruptShare` of the art's power (game.artPower, the weapon's normal hit). The hold ends when Attack is let go, at `maxHold` s,
// or, while Essence Walk runs, past `maxHold` while it burns `essence.staminaPerSec` stamina a second (until stamina runs out,
// Essence Walk ends or the hard bound `essence.maxHold`): the held Cyclone Heel's rule (brawler-spells.ts CYCLONE_HOLD.essence),
// mirrored. It ends in a final burst round her: every foe within `final.radius` takes `final.share` of the art's power. Honest
// telegraphs (release 1123): an eruption is drawn only under the foe it strikes, as it strikes; the final burst is drawn as the
// circle it strikes. A dodge, a knockdown, death or a new area ends the hold without the burst.
//
// TECHNOMANCER'S EDGE (EDGE; the awakened move, weapon-arts.ts AWAKENED_ARTS.moves["technomancers-edge"]): every chop of an
// awakened rig leaves a crystalline blue slash hanging in the air along the chop for `life` s. Each foe that touches it is struck
// for `share` of a hit, then not again by that slash for `tick` s (a per-foe tick, not every frame), through game.artBlow. At most
// `pool` slashes live; a new one replaces the oldest. A fixed pool; each slash keeps a fixed list of the foes it last struck.
//
// FINDING IT (SENTINEL_FIND): first had as a rare world find, never forged; once found it joins the enemy drops (items.ts FOUND_LOOT). One fallen sentinel's harness per world in
// the open world, laid after generation as the very last object of its section (game.ts loadArea, after the Strider Rig's wreck),
// on a section chosen from the seed by a versioned hash and recorded the first time: the first candidate not yet explored, so
// ground a journey has seen never changes. It is not gated by any Infinite tier and no tier gives it: every journey at every tier
// has it waiting somewhere until it is taken.
//
// Save (additive at schema 14; ensureSentinelRig, called by types.ts freshSave and migrateSave): save.sentinelRig =
//   { v: 1, unlocked: bool (found: it drops as loot from then on, items.ts FOUND_LOOT), find: null | { v, i, rx, ry, state: "waiting" | "opened", x?, y? } }.
//   The rig is an ordinary item. Unknown fields kept.
// Exact resume: Broil's hold is saved at playerRuntime.sentinelBroil (savedBroil / restoreBroil) on elapsed time and ticks, and
// resumes on the same ticks (with Attack no longer held after a reload it ends at once in its final burst, as the held Cyclone
// Heel does). The pulses and slashes in the air are runtime only (dropped on reload, as a flying shot's flash is).
//
// Bounds: fixed pools made once per Game (game.sentinel) and reused: `cannon.pool` pulses, `EDGE.pool` slashes (each with
// `EDGE.hits` foe slots), `BROIL.eruptions` picks, `BROIL.flashes` eruption flashes, `cannon.flashes` burst flashes. Nothing is
// allocated per frame apart from Close View's capture closures; everything runs on the update's dt (pause and background stop it).
import { hashSeed } from "./random.ts";
import { circleTouchesSector } from "./melee-swing.ts";

export const SENTINEL_RIG = Object.freeze({
  name: "Sentinel Rig", key: "primary-sentinel-rig", property: "rig",
  text: "A harness worn on the back, its mechanical arms reaching out from either side. Each Echo glyph socketed in it wakes another arm (at most three; the third is a cannon over your head).",
  // items.ts PRIMARY_PROFILES["primary-sentinel-rig"]: `range` the chops' reach (tiles), `damage` the base of a hit; `arc` is one
  // chop's width as the copies of a swing that read the profile see it (the Shadow Clone's).
  profile: Object.freeze({ shape: "rig", range: 2.05, arc: 130, damage: 8 }),
  // Scaling: Might and Finesse together (items.ts WEAPON_SCALING 'might+stamina', a SCALING_BLENDS row; Might Mastery at BLEND_MASTERY's share).
  // `share`: every chop and cannon blast lands this much more with 1, 2 or 3 arms (the arms take the place of the Echo's delayed copy,
  // which adds about half a blow to every other weapon; balance pass 2026-11-30).
  arms: Object.freeze({ base: 1, perEcho: 1, max: 3, share: Object.freeze([1, 1.18, 1.3]) }),
  cycle: Object.freeze([Object.freeze(["left"]), Object.freeze(["left", "right"]), Object.freeze(["left", "right", "cannon"])]),
  window: 1.2, // seconds: a press later than this after the last starts the cycle again
  hilt: .35, // the chop's inner radius (tiles)
  chops: Object.freeze({
    left: Object.freeze({ side: "left", from: -115, to: 15, share: .95 }),
    right: Object.freeze({ side: "right", from: 115, to: -15, share: .95 }),
  }),
  stun: Object.freeze({ ordinary: .18, boss: .08 }), recoil: .16,
  cannon: Object.freeze({ share: 1.35, speed: 13, range: 7, radius: .3, burst: .95, splash: .5, stun: .25, knock: .25, pool: 4, flashes: 4, flash: .32 }),
  item: Object.freeze({ tier: "epic", above: 2 }), // the found rig: tier, and its power `above` the Wayfarer's level
  // The look. `chopMs` the drawn sweep of a chop (presentation only; the hit lands at the press), `settleMs` its return to rest,
  // `pulseMs` the cannon's recoil. Standard View: shoulders `shoulder` tiles either side, `back` tiles up; a chop's tip reaches
  // `reach` x the hit reach; at rest the arms hover beside her (`rest`: angle from the aim, radius, height).
  view: Object.freeze({ chop: Object.freeze({ cock: 18, cockAt: .2, strikeEnd: .55, over: 12, lag: 24, whip: 12 }), // a chop's motion: cocked `cock` degrees outward over the first `cockAt` of it (anticipation), swept past the end by `over` (follow-through) by `strikeEnd`, settled back; the forearm trails the upper arm by up to `lag` degrees through the sweep and whips `whip` past it as the upper arm stops (overlapping action)
    restStd: Object.freeze({ x: .62, up: .78, sway: .04 }), chopMs: 260, settleMs: 200, pulseMs: 220, shoulder: .2, back: .58, reach: .86, lift: .55, rest: Object.freeze({ angle: 100, radius: .62, height: .95 }), stab: Object.freeze({ angle: 55, radius: .95 }), sway: .05 }),
  colors: Object.freeze({ harness: "#3b4049", plate: "#6d7682", plateHi: "#b9c3cf", joint: "#c9a24a", core: "#7fe7ff", blade: "#dfe8f2", cannon: "#4b525a", pulse: "#7fe7ff", pulseCore: "#f2fdff", slash: "#5aa6ff", slashCore: "#d8f2ff", erupt: "#7fe7ff", eruptCore: "#f2fdff", crack: "#2a6a8a", ring: "#9fdcff" }),
});
export const BROIL = Object.freeze({
  name: "Technomancer's Broil",
  share: 1, // the art's own weight on its power (game.artPower: a normal hit of the rig)
  maxHold: 4, // seconds held at most (without Essence Walk)
  tick: .3, // seconds between eruption ticks
  eruptions: 3, // eruptions a tick, beneath at most this many foes (fewer foes: they stack)
  reach: 3.2, // foes this near her (plus their body) are found
  eruptShare: .24, // each eruption's share of the art's power
  stun: .1,
  final: Object.freeze({ share: 1.6, radius: 2.4, stun: .4, knock: .3 }),
  essence: Object.freeze({ staminaPerSec: 40, maxHold: 10 }), // as brawler-spells.ts CYCLONE_HOLD.essence
  flashes: 6, flash: .32, finalFlash: .4, poseMs: 520,
});
export const EDGE = Object.freeze({
  name: "Technomancer's Edge",
  pool: 5, // slashes live at once; a new one replaces the oldest
  life: .9, fade: .3, // seconds a slash hangs; the last `fade` it fades
  tick: .35, // a foe is struck at most once every `tick` s by one slash
  share: .2, // a strike's share of a hit
  radius: 1.3, // the slash hangs along the chop's arc this far from where she stood
  width: .24, // half its thickness (tiles)
  hits: 8, // foes one slash remembers (a further foe waits for a free slot)
  stun: .06,
});
// One find per world (the Strider Rig's pattern, strider-rig.ts STRIDER_FIND, on its own key).
export const SENTINEL_FIND = Object.freeze({
  v: 1, key: "sentinel-rig-find:v1", // a new placement rule takes a new key, never a change to this one
  ring: Object.freeze({ min: 14, max: 26 }), // sections from Ember Refuge (|rx| + |ry|)
  tries: 64, scent: 2, away: 5, edge: 2,
  name: "A fallen sentinel's harness", opened: "An empty harness frame",
  drawn: 1.5,
});

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const DEG = Math.PI / 180;
export const isSentinelRig = (item) => !!item && (item.id === SENTINEL_RIG.key || item.name === SENTINEL_RIG.name);
// Arms for `echoes` Echo glyphs in the rig.
export const rigArmShare = (arms) => SENTINEL_RIG.arms.share[Math.max(1, Math.min(SENTINEL_RIG.arms.share.length, Math.floor(Number(arms) || 1))) - 1];
export const rigArmsFor = (echoes) => { const A = SENTINEL_RIG.arms; return Math.max(A.base, Math.min(A.max, A.base + A.perEcho * Math.max(0, Math.floor(Number(echoes) || 0)))); };
// The cycle's step after a press at `now` (ms) with `arms` arms, given the last { i, at, arms }: { i, kind }.
export function nextRigStep(prev, now, arms) {
  const n = Math.max(SENTINEL_RIG.arms.base, Math.min(SENTINEL_RIG.arms.max, Math.floor(Number(arms) || 1))), steps = SENTINEL_RIG.cycle[n - 1], at = Number(prev?.at), i = Math.trunc(Number(prev?.i));
  const next = Number.isFinite(at) && Number.isInteger(i) && i >= 0 && prev?.arms === n && now - at <= SENTINEL_RIG.window * 1000 ? (i + 1) % steps.length : 0;
  return { i: next, kind: steps[next], arms: n, at: now };
}
export const rigChop = (kind) => SENTINEL_RIG.chops[kind === "right" ? "right" : "left"];
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
// The foes a chop strikes: those whose body touches the sector from (x, y) along (dx, dy), `reach` tiles, with open ground between.
// `ok(e)` filters (game.ts whipLashFoe: no person, not far above or below); `open(x, y)` false is a wall. Allocates the result only.
export function rigChopHits(enemies, x, y, dx, dy, reach, chop, ok = null, open = null) {
  const out = [], aim = Math.atan2(dy, dx), a0 = aim + chop.from * DEG, a1 = aim + chop.to * DEG, r0 = SENTINEL_RIG.hilt;
  for (const e of enemies || []) {
    if (!e || e.dead || (ok && !ok(e))) continue;
    const ex = e.x + .5, ey = e.y + .45, pad = Math.max(0, bodyR(e) - .38) + .12, d = Math.hypot(ex - x, ey - y);
    if (!(d <= r0 + pad) && !circleTouchesSector(ex, ey, pad + .26, x, y, r0, reach, a0, a1)) continue;
    if (open) { const k = Math.ceil(d * 4); let clear = true; for (let j = 1; j < k; j++) if (!open(x + (ex - x) * j / k, y + (ey - y) * j / k)) { clear = false; break; } if (!clear) continue; }
    out.push(e);
  }
  return out;
}

// ---------------------------------------------------------------- the save and the item
function normalFind(f) {
  if (!plain(f) || !Number.isInteger(f.rx) || !Number.isInteger(f.ry) || !["waiting", "opened"].includes(f.state)) return null;
  const out = { ...f, v: SENTINEL_FIND.v, i: Math.max(0, Math.floor(Number(f.i) || 0)) };
  if (!(Number.isFinite(out.x) && Number.isFinite(out.y))) { delete out.x; delete out.y; }
  return out;
}
export function ensureSentinelRig(save) {
  if (!save || typeof save !== "object") return null;
  const raw = plain(save.sentinelRig) ? save.sentinelRig : {};
  save.sentinelRig = { ...raw, v: 1, unlocked: raw.unlocked === true || raw.find?.state === "opened", find: normalFind(raw.find) };
  return save.sentinelRig;
}
const record = (save) => (plain(save?.sentinelRig) && save.sentinelRig.v === 1 ? save.sentinelRig : ensureSentinelRig(save));
export function sentinelItem(save) {
  const T = SENTINEL_RIG.item, level = Math.max(1, Math.floor(Number(save?.level) || 1)), power = level + T.above;
  return { id: SENTINEL_RIG.key, name: SENTINEL_RIG.name, slot: "primary", power, basePower: power, upgradeRank: 0, property: SENTINEL_RIG.property, tier: T.tier, affixes: [] };
}

// ---------------------------------------------------------------- the find
export function sentinelFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${SENTINEL_FIND.key}:${i}`), R = SENTINEL_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}
export function chooseSentinelFind(save, from = 0) {
  const F = record(save); if (!F) return null;
  if (F.find && from <= F.find.i) return F.find;
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + SENTINEL_FIND.tries; i++) { const c = sentinelFindCandidate(save.seed, i); if (!explored[`${c.rx},${c.ry}`]) return (F.find = { v: SENTINEL_FIND.v, i, rx: c.rx, ry: c.ry, state: "waiting" }); }
  return F.find = null;
}
const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openSpot(map, seed, rx, ry) {
  const w = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, h = Math.floor(map.tiles.length / w), entry = map.entry || { x: w / 2, y: h / 2 }, E = SENTINEL_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), open = [];
  for (const t of map.tiles) if (t && !t.blocked && !t.environment && !t.structure && !t.chasm && !t.elev && t.x >= E && t.y >= E && t.x < w - E && t.y < h - E && Math.hypot(t.x - entry.x, t.y - entry.y) >= SENTINEL_FIND.away && !taken.has(`${t.x},${t.y}`) && !HAZARD.test(String(t.kind))) open.push(t);
  return open.length ? open[hashSeed(`${seed}:${SENTINEL_FIND.key}-at:${rx},${ry}`) % open.length] : null;
}
export const sentinelHarnessObject = (find) => ({ id: `sentinel-harness:${find.rx},${find.ry}`, kind: "sentinelHarness", name: find.state === "opened" ? SENTINEL_FIND.opened : SENTINEL_FIND.name, x: find.x, y: find.y, state: find.state === "opened" ? "opened" : "closed", actions: find.state === "opened" ? [] : ["open"], actionLabels: { open: "Take the Sentinel Rig" } });
// The open world's harness (game.ts loadArea, the very last object laid in a section). `firstSeen`: no atlas record of this section
// before this load. A waiting site that is a town, or has no open ground, passes to the next candidate.
export function laySentinelFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const f = chooseSentinelFind(save); if (!f || f.rx !== rx || f.ry !== ry) return null;
  if (!Number.isFinite(f.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { chooseSentinelFind(save, f.i + 1); return null; }
    f.x = at.x; f.y = at.y;
  }
  if (map.objects?.some((o) => o.kind === "sentinelHarness")) return null;
  const o = sentinelHarnessObject(f); (map.objects ||= []).push(o); return o;
}
export function sentinelScent(save, rx, ry) {
  const f = save?.sentinelRig?.find; if (!f || f.state !== "waiting") return null;
  const dx = f.rx - rx, dy = f.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > SENTINEL_FIND.scent) return null;
  const way = `${dy < 0 ? "north" : dy > 0 ? "south" : ""}${dx > 0 ? "east" : dx < 0 ? "west" : ""}`;
  return `A low hum of servos and a cold blue glint: something mechanical stands watch to the ${way}, no more than ${SENTINEL_FIND.scent} sections off.`;
}
// Taking the rig. `store(item)` puts it in the pack (false: full, and the harness keeps it). { ok, first, item?, message }.
export function openSentinelHarness(save, o, store) {
  const F = record(save), f = F?.find;
  if (o?.kind !== "sentinelHarness" || !f) return { ok: false, first: false, message: "Nothing here to take." };
  if (f.state === "opened") { Object.assign(o, { state: "opened", actions: [], name: SENTINEL_FIND.opened }); return { ok: true, first: false, message: "Only the empty frame is left." }; }
  const item = sentinelItem(save);
  if (typeof store === "function" && store(item) === false) return { ok: false, first: false, message: "Your pack is full: make room to take the rig." };
  Object.assign(o, { state: "opened", actions: [], name: SENTINEL_FIND.opened });
  f.state = "opened"; F.unlocked = true; // from now on it can drop as loot (items.ts FOUND_LOOT)
  return { ok: true, first: true, item, message: `A fallen sentinel's harness: its arms still answer. The ${SENTINEL_RIG.name} is in your pack. Each Echo glyph you socket in it wakes another arm, up to three.` };
}

// ---------------------------------------------------------------- runtime (game.sentinel, never saved but Broil's hold)
const freshPulse = () => ({ on: false, x: 0, y: 0, dx: 1, dy: 0, left: 0, power: 0, age: 0 });
const freshFlash = () => ({ life: 0, max: 1, x: 0, y: 0, r: 0, kind: "" });
const freshSlash = () => ({ on: false, seq: 0, age: 0, x0: 0, y0: 0, x1: 0, y1: 0, cx: 0, cy: 0, a0: 0, a1: 0, power: 0, n: 0, ids: new Array(EDGE.hits).fill(null), at: new Float64Array(EDGE.hits) });
export function createSentinelPool(where = "") {
  return { where, seq: 0, chop: { side: "", at: -1e9, ax: 1, ay: 0 }, fired: -1e9, pulses: Array.from({ length: SENTINEL_RIG.cannon.pool }, freshPulse),
    flashes: Array.from({ length: SENTINEL_RIG.cannon.flashes + BROIL.flashes + 4 }, freshFlash) /* the cannon's bursts, Broil's eruptions and final burst, chop impacts */, slashes: Array.from({ length: EDGE.pool }, freshSlash),
    broil: { on: false, heldMs: 0, nextMs: 0, ticks: 0, power: 0, held: false, ax: 1, ay: 0 }, picks: new Array(BROIL.eruptions).fill(null) };
}
const whereOf = (game) => (typeof game.orreryWhere === "function" ? game.orreryWhere() : "");
export const sentinelPool = (game) => (game.sentinel ||= createSentinelPool(whereOf(game)));
function flash(K, kind, x, y, r, life) {
  let slot = K.flashes[0]; for (const f of K.flashes) { if (f.life <= 0) { slot = f; break; } if (f.life < slot.life) slot = f; }
  slot.life = life; slot.max = life; slot.kind = kind; slot.x = x; slot.y = y; slot.r = r;
}
export function clearSentinel(game) {
  const K = game?.sentinel; if (!K) return;
  for (const q of K.pulses) q.on = false; for (const f of K.flashes) f.life = 0; for (const q of K.slashes) endSlash(q);
  K.broil.on = false; K.broil.held = false; for (let i = 0; i < K.picks.length; i++) K.picks[i] = null; K.chop.side = ""; K.fired = -1e9;
}
function endSlash(q) { q.on = false; q.n = 0; for (let i = 0; i < q.ids.length; i++) q.ids[i] = null; }
export const pulsesLive = (game) => { let n = 0; for (const q of game?.sentinel?.pulses || []) if (q.on) n++; return n; };
export const slashesLive = (game) => { let n = 0; for (const q of game?.sentinel?.slashes || []) if (q.on) n++; return n; };
export const broilOn = (game) => !!game?.sentinel?.broil?.on;

// A chop's impact on a foe it struck (game.ts primaryAttack): a crisp cut of light across it along the arm's sweep (presentation).
export function noteRigHit(game, e, dx, dy) { if (!e) return; const K = sentinelPool(game); flash(K, "hit", e.x + .5, e.y + .45, Math.atan2(dy, dx), SENTINEL_RIG.cannon.flash * .7); }
// A chop's look (game.ts primaryAttack): which arm swung and along what aim (presentation; the hit has landed).
export function noteRigChop(game, side, now, dx, dy) { const K = sentinelPool(game), c = K.chop; c.side = side; c.at = now; c.ax = dx; c.ay = dy; }
// The cannon (game.ts primaryAttack, the third step with three arms): a pulse from over her head along (dx, dy). `power`: a hit.
export function fireRigPulse(game, now, dx, dy, power) {
  const K = sentinelPool(game), C = SENTINEL_RIG.cannon, p = game.player; let slot = null, old = null;
  for (const q of K.pulses) { if (!q.on) { slot = q; break; } if (!old || q.age > old.age) old = q; }
  slot ||= old; const m = Math.hypot(dx, dy) || 1;
  Object.assign(slot, { on: true, x: p.x + .5 + dx / m * .3, y: p.y + .45 + dy / m * .3, dx: dx / m, dy: dy / m, left: C.range, power: Math.max(0, Number(power) || 0) * C.share, age: 0 });
  K.fired = now; K.chop.ax = dx / m; K.chop.ay = dy / m; return slot;
}
function burstPulse(game, K, q, now, struck) {
  const C = SENTINEL_RIG.cannon; q.on = false;
  if (struck) { q.x = struck.x + .5; q.y = struck.y + .45; } // it bursts on the foe it struck
  for (const e of game.enemies || []) {
    if (!foeOk(game, e)) continue;
    if (e === struck) { game.artBlow(e, q.power, now, C.stun, q.x - q.dx, q.y - q.dy, C.knock); continue; }
    if (Math.hypot(e.x + .5 - q.x, e.y + .45 - q.y) <= C.burst + Math.max(0, bodyR(e) - .38)) game.artBlow(e, q.power * C.splash, now, C.stun, q.x, q.y, C.knock);
  }
  flash(K, "pulse", q.x, q.y, C.burst, C.flash);
}
const foeOk = (game, e) => (typeof game.whipLashFoe === "function" ? game.whipLashFoe(e) : !!e && !e.dead && e.hp > 0) && !e.hidden;
const openAt = (game, x, y) => (typeof game.artOpen === "function" ? game.artOpen(x, y) : true);
function tickPulse(game, K, q, dt, now) {
  q.age += dt; const C = SENTINEL_RIG.cannon, dist = Math.min(q.left, C.speed * dt), n = Math.max(1, Math.ceil(dist / .2)), d = dist / n;
  for (let i = 0; i < n; i++) {
    const nx = q.x + q.dx * d, ny = q.y + q.dy * d;
    if (!openAt(game, nx, ny)) { burstPulse(game, K, q, now, null); return; }
    q.x = nx; q.y = ny; q.left -= d;
    for (const e of game.enemies || []) if (foeOk(game, e) && Math.hypot(e.x + .5 - q.x, e.y + .45 - q.y) < C.radius + bodyR(e)) { burstPulse(game, K, q, now, e); return; }
  }
  if (q.left <= 1e-6) burstPulse(game, K, q, now, null);
}

// Technomancer's Edge (awakened-arts.ts / game.ts primaryAttack): a slash along chop `chop` from (x, y) on aim (dx, dy). `power`: a hit.
export function spawnEdgeSlash(game, x, y, dx, dy, chop, power) {
  const K = sentinelPool(game); let slot = null, old = null;
  for (const q of K.slashes) { if (!q.on) { slot = q; break; } if (!old || q.age > old.age) old = q; }
  slot ||= old; endSlash(slot);
  const aim = Math.atan2(dy, dx), a0 = aim + chop.from * .72 * DEG, a1 = aim + chop.to * DEG, R = EDGE.radius;
  K.seq = (K.seq + 1) % 1e9;
  Object.assign(slot, { on: true, seq: K.seq, age: 0, cx: x, cy: y, a0, a1, x0: x + Math.cos(a0) * R, y0: y + Math.sin(a0) * R, x1: x + Math.cos(a1) * R, y1: y + Math.sin(a1) * R, power: Math.max(0, Number(power) || 0) * EDGE.share });
  return slot;
}
// Whether a body at (ex, ey) of radius r touches slash q: within `width` of its arc (a band about EDGE.radius between a0 and a1).
export function slashTouches(q, ex, ey, r = .38) {
  const pad = Math.max(0, r - .38) + .1 + EDGE.width;
  return circleTouchesSector(ex, ey, pad, q.cx, q.cy, EDGE.radius - .02, EDGE.radius + .02, q.a0, q.a1);
}
function tickSlash(game, q, dt, now) {
  q.age += dt; if (!(q.age < EDGE.life)) { endSlash(q); return; }
  if (q.age >= EDGE.life - EDGE.fade) return; // fading: it no longer cuts
  const t = now;
  for (const e of game.enemies || []) {
    if (!foeOk(game, e) || !slashTouches(q, e.x + .5, e.y + .45, bodyR(e))) continue;
    let k = -1; for (let i = 0; i < q.n; i++) if (q.ids[i] === e.id) { k = i; break; }
    if (k >= 0 && t < q.at[k]) continue;
    if (k < 0) { if (q.n >= q.ids.length) continue; k = q.n++; q.ids[k] = e.id; }
    q.at[k] = t + EDGE.tick * 1000; game.artBlow(e, q.power, now, EDGE.stun, q.cx, q.cy, 0);
  }
}

// ---------------------------------------------------------------- Technomancer's Broil
// Begins the hold (weapon-arts.ts, once the armed art's hold passes its grace). `power`: the art's power. True: begun.
export function broilBegin(game, now, power, aim = null) {
  const K = sentinelPool(game), B = K.broil; if (B.on) return false;
  Object.assign(B, { on: true, heldMs: 0, nextMs: BROIL.tick * 1000, ticks: 0, power: Math.max(0, Number(power) || 0) * BROIL.share, held: true, ax: Number(aim?.x) || 1, ay: Number(aim?.y) || 0 });
  return true;
}
// The up to BROIL.eruptions nearest foes within reach into K.picks (null-filled); returns how many.
function pickFoes(game, K) {
  const p = game.player, cx = p.x + .5, cy = p.y + .45, P = K.picks, n = P.length; let k = 0;
  for (let i = 0; i < n; i++) P[i] = null;
  for (const e of game.enemies || []) {
    if (!foeOk(game, e)) continue; const d = Math.hypot(e.x + .5 - cx, e.y + .45 - cy); if (d > BROIL.reach + bodyR(e)) continue;
    if (k < n) { P[k++] = e; continue; }
    let far = 0, fd = -1; for (let i = 0; i < n; i++) { const q = P[i], qd = Math.hypot(q.x + .5 - cx, q.y + .45 - cy); if (qd > fd) { fd = qd; far = i; } }
    if (d < fd) P[far] = e;
  }
  return k;
}
// One tick: an eruption beneath each picked foe in turn, BROIL.eruptions of them (with fewer foes, they stack).
function broilTick(game, K, now) {
  const k = pickFoes(game, K), B = K.broil;
  for (let i = 0; i < BROIL.eruptions && k > 0; i++) {
    const e = K.picks[i % k]; if (!e || e.dead) continue;
    const x = e.x + .5, y = e.y + .45; game.artBlow(e, B.power * BROIL.eruptShare, now, BROIL.stun, x, y, 0);
    if (i < k) flash(K, "erupt", x, y, .35 + .12 * Math.max(0, bodyR(e) - .38) + .1 * Math.floor(BROIL.eruptions / k), BROIL.flash);
  }
  for (let i = 0; i < K.picks.length; i++) K.picks[i] = null; // no reference kept past the tick
}
function broilFinish(game, K, now, burst = true) {
  const B = K.broil, F = BROIL.final, p = game.player; if (!B.on) return;
  B.on = false; B.held = false;
  if (!burst || !(p?.hp > 0)) return;
  const cx = p.x + .5, cy = p.y + .45;
  for (const e of game.enemies || []) if (foeOk(game, e) && Math.hypot(e.x + .5 - cx, e.y + .45 - cy) <= F.radius + Math.max(0, bodyR(e) - .38)) game.artBlow(e, B.power * F.share, now, F.stun, cx, cy, F.knock);
  flash(K, "final", cx, cy, F.radius, BROIL.finalFlash);
  if (typeof game.broilEnded === "function") game.broilEnded(now, B.heldMs / 1000);
}
// Ends a hold early with no burst (a dodge, a knockdown, death, another area, the weapon put away).
export function broilCancel(game) { const K = game?.sentinel; if (K?.broil?.on) { K.broil.on = false; K.broil.held = false; } }

// ---------------------------------------------------------------- the frame
// Every frame while game.sentinel exists (game.ts update). `held`: Attack is down (Broil's hold); `essence`: Essence Walk runs.
export function tickSentinel(game, dt, now, held = false, essence = false) {
  const K = game.sentinel; if (!K) return;
  const t = num(dt, 0, .25), where = whereOf(game), p = game.player;
  if (K.where !== where) { clearSentinel(game); K.where = where; return; }
  if (!(p?.hp > 0)) { clearSentinel(game); return; }
  for (const f of K.flashes) if (f.life > 0) f.life = Math.max(0, f.life - t);
  for (const q of K.pulses) if (q.on) tickPulse(game, K, q, t, now);
  for (const q of K.slashes) if (q.on) tickSlash(game, q, t, now);
  const B = K.broil;
  if (B.on) {
    if (now < (p.stunnedUntil || 0) || now < (p.dodgeUntil || 0) || !isSentinelRig(game.save?.equipment?.primary)) { broilCancel(game); return; }
    B.held = !!held; B.heldMs = Math.min(BROIL.essence.maxHold * 1000, B.heldMs + t * 1000);
    const capMs = BROIL.maxHold * 1000, hardMs = BROIL.essence.maxHold * 1000, over = B.heldMs >= capMs - 1e-6;
    if (over && essence) p.stamina = Math.max(0, (Number(p.stamina) || 0) - BROIL.essence.staminaPerSec * t);
    while (B.ticks < 1000 && B.heldMs + 1e-6 >= B.nextMs) { B.ticks++; B.nextMs += BROIL.tick * 1000; broilTick(game, K, now); }
    if (!B.held || (over && !essence) || B.heldMs >= hardMs - 1e-6 || (over && essence && !(p.stamina > 0))) broilFinish(game, K, now, true);
  }
}
// Exact resume: Broil's hold (playerRuntime.sentinelBroil), or null.
export function savedBroil(game) { const B = game?.sentinel?.broil; return B?.on ? { v: 1, heldMs: B.heldMs, nextMs: B.nextMs, ticks: B.ticks, power: B.power, ax: B.ax, ay: B.ay } : null; }
export function restoreBroil(game, raw) {
  if (!plain(raw) || raw.v !== 1) return false;
  const hard = BROIL.essence.maxHold * 1000, heldMs = Number(raw.heldMs), nextMs = Number(raw.nextMs), ticks = Number(raw.ticks), power = Number(raw.power);
  if (!(heldMs >= 0 && heldMs <= hard) || !(nextMs >= 0 && nextMs <= hard + BROIL.tick * 1000 + 1) || !Number.isInteger(ticks) || ticks < 0 || ticks > 1000 || !(power >= 0 && power < 1e9)) return false;
  const B = sentinelPool(game).broil; Object.assign(B, { on: true, heldMs, nextMs, ticks, power, held: false, ax: num(raw.ax, -1, 1, 1), ay: num(raw.ay, -1, 1, 0) });
  return true;
}

// ---------------------------------------------------------------- presentation (both views read the same pose)
// The arms' pose at `now` (one reused record, no allocation): for each arm its angle from the aim (degrees, + her right), its reach
// (0..1 of the drawn reach), its height (tiles) and whether it stabs; the cannon's recoil (0..1) and whether it stabs; the aim.
const POSE = { arms: 1, ax: 1, ay: 0, still: false, broil: false,
  left: { a: -100, r: .6, h: .95, trail: 0, stab: false, swing: 0, rest: true }, right: { a: 100, r: .6, h: .95, trail: 0, stab: false, swing: 0, rest: true }, cannon: { recoil: 0, stab: false } };
const SIDES = Object.freeze(["left", "right"]);
const smooth = (u) => { const x = Math.max(0, Math.min(1, u)); return x * x * (3 - 2 * x); };
export function sentinelPose(game, now, arms = 1, still = false) {
  const V = SENTINEL_RIG.view, K = game?.sentinel, P = POSE, C = K?.chop, B = K?.broil;
  P.arms = Math.max(SENTINEL_RIG.arms.base, Math.min(SENTINEL_RIG.arms.max, Math.floor(Number(arms) || 1))); P.still = !!still; P.broil = !!B?.on;
  const aim = game?.player?.meleeStrike || game?.save?.lastAim, ax = Number(C?.ax ?? aim?.dx ?? aim?.x) || 0, ay = Number(C?.ay ?? aim?.dy ?? aim?.y) || 0, m = Math.hypot(ax, ay);
  P.ax = m > 1e-6 ? ax / m : 1; P.ay = m > 1e-6 ? ay / m : 0;
  const sway = still ? 0 : Math.sin(now / 520) * V.sway;
  for (const side of SIDES) {
    const A = P[side], sign = side === "left" ? -1 : 1, R = V.rest;
    A.a = sign * R.angle; A.r = R.radius + sway * sign; A.h = R.height + sway; A.trail = still ? 0 : Math.sin(now / 610 + sign) * 6; A.stab = false; A.swing = 0; A.rest = true;
    if (P.broil) { A.a = sign * V.stab.angle; A.r = V.stab.radius; A.h = 0; A.trail = 0; A.stab = true; A.rest = false; continue; }
    if (C?.side === side) {
      const e = now - C.at, chop = rigChop(side);
      if (e >= 0 && e < V.chopMs + V.settleMs) A.rest = false;
      if (e >= 0 && e < V.chopMs) {
        const M = V.chop, dir = Math.sign(chop.to - chop.from), p = e / V.chopMs, cocked = chop.from - dir * M.cock, past = chop.to + dir * M.over;
        if (still) { A.a = chop.to; A.r = 1; A.h = V.lift; A.trail = 0; A.swing = 1; } // reduced motion: the chop held at its end
        else if (p < M.cockAt) { const k = smooth(p / M.cockAt); A.a = chop.from + (cocked - chop.from) * k; A.r = .7 + .1 * k; A.h = V.lift + .3 + .1 * k; A.trail = -dir * M.lag * .5 * k; A.swing = .02; } // anticipation: drawn back and up
        else if (p < M.strikeEnd) { const t = (p - M.cockAt) / (M.strikeEnd - M.cockAt), k = 1 - (1 - t) ** 3; A.a = cocked + (past - cocked) * k; A.r = .8 + .2 * Math.sin(Math.PI * Math.min(1, .3 + t * .7)) + .2 * k; A.h = V.lift + .4 * (1 - k); A.trail = -dir * M.lag * (1 - t) + dir * M.whip * Math.sin(Math.PI * t) * t; A.swing = .1 + .8 * t; } // the sweep: fast, the forearm trailing then whipping through
        else { const t = smooth((p - M.strikeEnd) / (1 - M.strikeEnd)); A.a = past + (chop.to - past) * t; A.r = 1; A.h = V.lift; A.trail = dir * M.whip * (1 - t) * Math.cos(t * Math.PI * .5); A.swing = .9 + .1 * t; } // follow-through, settling
      }
      else if (e >= V.chopMs && e < V.chopMs + V.settleMs) { const u = still ? 1 : smooth((e - V.chopMs) / V.settleMs); A.a = chop.to + (sign * R.angle - chop.to) * u; A.r = 1 + (R.radius - 1) * u; A.h = V.lift + (R.height - V.lift) * u; A.trail = 0; }
    }
  }
  const fe = now - (K?.fired ?? -1e9);
  P.cannon.recoil = fe >= 0 && fe < V.pulseMs ? (still ? .5 : 1 - fe / V.pulseMs) : 0; P.cannon.stab = P.broil;
  return P;
}
// The arm's tip in the world for pose arm `A` from centre (x, y) on aim (ax, ay), at `reach` tiles for a full reach. Writes `out`.
export function armTip(A, x, y, ax, ay, reach, out) {
  const a = Math.atan2(ay, ax) + A.a * DEG, r = A.r * reach; out.x = x + Math.cos(a) * r; out.y = y + Math.sin(a) * r; out.h = A.h; return out;
}

// ---------------------------------------------------------------- Standard View
const PT = { x: 0, y: 0 }, TIP = { x: 0, y: 0, h: 0 };
// One arm drawn from its shoulder (sx, sy pixels) to its tip (tx, ty pixels, `h` tiles up): a segmented plated limb arching up
// between them, a brass knuckle at the elbow and a blade at the tip (stabbing: driven down into the floor).
function bands(ctx, ax, ay, bx, by, s) { const dx = bx - ax, dy = by - ay, m = Math.hypot(dx, dy) || 1, nx = -dy / m * s * .07, ny = dx / m * s * .07; for (let t = .33; t < .9; t += .33) { const x = ax + dx * t, y = ay + dy * t - s * .06; ctx.moveTo(x - nx, y - ny); ctx.lineTo(x + nx, y + ny); } }
function limb(ctx, ax, ay, bx, by, cx, cy, w, C) { // one plated segment from (ax, ay) bowed through (bx, by) to (cx, cy): dark core, slate plate, a lit edge
  ctx.strokeStyle = C.harness; ctx.lineWidth = w * 1.55; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(bx, by, cx, cy); ctx.stroke();
  ctx.strokeStyle = C.plate; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(bx, by, cx, cy); ctx.stroke();
  ctx.strokeStyle = C.plateHi; ctx.lineWidth = Math.max(1, w * .28); ctx.beginPath(); ctx.moveTo(ax - w * .2, ay - w * .25); ctx.quadraticCurveTo(bx - w * .2, by - w * .3, cx - w * .2, cy - w * .25); ctx.stroke();
}
// One arm drawn from its socket (sx, sy pixels) through its elbow (ex, ey) to its tip (tx, ty): an upper limb, a brass knuckle,
// a slimmer forearm, a brass wrist and a pale claw blade along the forearm's line (stabbing: driven down into the floor). The
// segments bow upward like a lifted tentacle; plate bands ring them.
function drawArm(ctx, sx, sy, ex, ey, tx, ty, s, C, stab, glow) {
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  limb(ctx, sx, sy, (sx + ex) / 2, Math.min(sy, ey) - s * .16, ex, ey, Math.max(2.5, s * .11), C);
  limb(ctx, ex, ey, (ex + tx) / 2, Math.min(ey, ty) - s * (stab ? .02 : .1), tx, ty, Math.max(2, s * .08), C);
  ctx.strokeStyle = C.harness; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); // plate bands across each segment
  bands(ctx, sx, sy, ex, ey, s); bands(ctx, ex, ey, tx, ty, s); ctx.stroke();
  ctx.fillStyle = C.joint; ctx.beginPath(); ctx.arc(ex, ey, Math.max(2, s * .065), 0, 7); ctx.fill(); ctx.beginPath(); ctx.arc(tx, ty, Math.max(1.5, s * .045), 0, 7); ctx.fill();
  const dx = tx - ex, dy = ty - ey, m = Math.hypot(dx, dy) || 1, ux = dx / m, uy = dy / m, L = s * (stab ? .26 : .3);
  ctx.fillStyle = C.blade; ctx.beginPath(); ctx.moveTo(tx + ux * L, ty + uy * L); ctx.lineTo(tx - uy * s * .065, ty + ux * s * .065); ctx.lineTo(tx + uy * s * .065, ty - ux * s * .065); ctx.closePath(); ctx.fill(); // the claw blade
  ctx.strokeStyle = C.plateHi; ctx.lineWidth = Math.max(1, s * .018); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + ux * L * .9, ty + uy * L * .9); ctx.stroke(); // its lit edge
  if (glow > 0) { ctx.globalAlpha = glow; ctx.fillStyle = C.core; ctx.beginPath(); ctx.arc(tx + ux * L * .4, ty + uy * L * .4, Math.max(1.5, s * .045), 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
}
// The rig on her back (renderer.ts, around the Wayfarer's sprite). `layer` "back": drawn before the body (the harness and the
// arms behind her); "front": after it (the arms that come round in front, and the cannon over her head). (cx, cy): the centre of
// her body in pixels (x + .5, y + .45 tiles); `s` a tile in pixels.
export function drawSentinelRigStd(ctx, game, cx, cy, s, facing, now, layer, arms = 1, still = false) {
  const C = SENTINEL_RIG.colors, V = SENTINEL_RIG.view, P = sentinelPose(game, now, arms, still), reach = (game?.attackProfile?.shape === "rig" ? game.attackProfile.range : SENTINEL_RIG.profile.range) * V.reach;
  const back = facing === "up", side = facing === "left" ? -1 : facing === "right" ? 1 : 0, by = cy - s * V.back;
  ctx.save(); try {
    if ((layer === "back") !== back) { // the harness plate: behind her unless her back is to the camera
      ctx.fillStyle = C.harness; ctx.fillRect(cx - s * .17 - side * s * .1, by - s * .05, s * .34, s * .4);
      ctx.fillStyle = C.plate; ctx.fillRect(cx - s * .13 - side * s * .1, by, s * .26, s * .1);
      ctx.fillStyle = C.core; ctx.globalAlpha = still ? .9 : .7 + .3 * Math.sin(now / 300); ctx.beginPath(); ctx.arc(cx - side * s * .1, by + s * .2, s * .05, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    }
    for (const which of SIDES) {
      if (which === "right" && P.arms < 2) continue;
      const A = P[which], sx = cx + (which === "left" ? -1 : 1) * s * V.shoulder * (facing === "left" || facing === "right" ? .4 : 1) - side * s * .08, sy = by + s * .06; // the socket on the harness
      let tx, ty, ex, ey, front;
      if (A.rest) { // at rest the arms hover out either side of her on screen, raised over her shoulders (Standard View's silhouette)
        const RS = V.restStd, out = (which === "left") === (facing === "down") ? 1 : -1, bob = still ? 0 : Math.sin(now / 480 + (which === "left" ? 0 : 1.7)) * RS.sway;
        tx = cx + out * RS.x * s + A.trail * .004 * s; ty = cy + (back ? -.05 : .05) * s - (RS.up + bob) * s; ex = (sx + tx) / 2 + out * s * .08; ey = Math.min(sy, ty) - s * .22; front = !back;
      } else {
        const aim = Math.atan2(P.ay, P.ax), ae = aim + A.a * DEG, at = aim + (A.a + A.trail) * DEG, R = A.r * reach;
        ex = cx + Math.cos(ae) * R * .5 * s; ey = cy + Math.sin(ae) * R * .5 * s - (A.h + .4) * s; // the elbow, raised, on the upper arm's line
        tx = cx + (Math.cos(ae) * R * .5 + Math.cos(at) * R * .5) * s; ty = cy + (Math.sin(ae) * R * .5 + Math.sin(at) * R * .5) * s - A.h * s; // the tip, on the forearm's (trailing or whipping) line
        const ground = cy + (Math.sin(ae) + Math.sin(at)) * R * .5 * s; front = back ? ground < cy - s * .05 : ground > cy - s * .05;
      }
      if ((layer === "front") !== front) continue;
      if (A.stab) { // pass 6: driven into the ground: a glowing socket of cracked earth round the claw, so the stab reads in Standard View too
        const g = still ? .8 : .6 + .3 * Math.sin(now / 90 + (which === "left" ? 0 : 2)); ctx.globalAlpha = .5 * g; ctx.fillStyle = C.core; ctx.beginPath(); ctx.ellipse(tx, ty + s * .05, s * .16, s * .07, 0, 0, 7); ctx.fill();
        ctx.globalAlpha = .9; ctx.strokeStyle = C.crack; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 1.26 + .4; ctx.moveTo(tx, ty + s * .05); ctx.lineTo(tx + Math.cos(a) * s * .26, ty + s * .05 + Math.sin(a) * s * .11); } ctx.stroke(); ctx.globalAlpha = 1; }
      drawArm(ctx, sx, sy, ex, ey, tx, ty, s, C, A.stab, A.swing > .1 && A.swing < .95 ? .9 : 0);
    }
    if (P.arms >= 3 && layer === "front") { // the cannon arm, up over her head and pointing along the aim
      const k = P.cannon.recoil, hx = cx - side * s * .08, hy = cy - s * (P.cannon.stab ? .6 : 1.12), bx = hx + P.ax * s * (.34 - .1 * k), byy = hy + P.ay * s * (.22 - .07 * k);
      ctx.strokeStyle = C.harness; ctx.lineWidth = Math.max(3, s * .12); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(cx - side * s * .08, by); ctx.quadraticCurveTo(cx - side * s * .2, hy - s * .1, hx, hy); ctx.stroke();
      ctx.strokeStyle = C.cannon; ctx.lineWidth = Math.max(3, s * .14); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(bx, byy); ctx.stroke();
      ctx.fillStyle = C.core; ctx.globalAlpha = k > 0 ? .5 + .5 * k : .55; ctx.beginPath(); ctx.arc(bx, byy, s * (.06 + .05 * k), 0, 7); ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = C.joint; ctx.beginPath(); ctx.arc(hx, hy, Math.max(2, s * .06), 0, 7); ctx.fill();
    }
  } finally { ctx.restore(); }
}
// Both views' effects (combat-visuals.ts; Close View lays them on its floor and stands the pulses and slashes up through
// `capture`): the cannon's pulses and bursts, Broil's eruptions, conduits and final burst, the awakened slashes.
export function drawSentinel(ctx, game, toScreen, s, t, capture = null) {
  const K = game.sentinel; if (!K) return;
  const C = SENTINEL_RIG.colors, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode), p = game.player;
  ctx.save(); try {
    if (K.broil.on && p) { // the arms' conduits: cracks of light from her feet to where the eruptions burst (no area is drawn: only blows are)
      PT.x = p.x + .5; PT.y = p.y + .45; const [px, py] = toScreen(PT);
      ctx.strokeStyle = C.crack; ctx.lineWidth = Math.max(2, s * .06); ctx.globalAlpha = .85; ctx.beginPath();
      for (let i = 0; i < 3; i++) { const a = i * 2.1 + (still ? 0 : t * .5); ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(a) * s * .55, py + Math.sin(a) * s * .3); }
      ctx.stroke(); ctx.globalAlpha = 1;
    }
    { const c = K.chop, e = (game.lastUpdateNow ?? 0) - c.at, V = SENTINEL_RIG.view; // a chop's swept sector, the very sector it struck, trailing the arm and fading
      if (c.side && p && e >= 0 && e < V.chopMs + V.settleMs) {
        const chop = rigChop(c.side), u = still ? 1 : smooth(e / V.chopMs), k = e < V.chopMs ? 1 : 1 - (e - V.chopMs) / V.settleMs, aim = Math.atan2(c.ay, c.ax), a0 = aim + chop.from * DEG, a1 = aim + (chop.from + (chop.to - chop.from) * u) * DEG;
        PT.x = p.x + .5; PT.y = p.y + .45; const [x, y] = toScreen(PT), R = (game.attackProfile?.shape === "rig" ? game.attackProfile.range : SENTINEL_RIG.profile.range) * s, r0 = SENTINEL_RIG.hilt * s, ccw = a1 < a0;
        ctx.globalAlpha = .13 * k; ctx.fillStyle = C.slash; ctx.beginPath(); ctx.arc(x, y, R, a0, a1, ccw); ctx.arc(x, y, r0, a1, a0, !ccw); ctx.closePath(); ctx.fill(); // a faint fill (pass 5: the full-strength fan read as garish)
        ctx.globalAlpha = .8 * k; ctx.strokeStyle = C.slashCore; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); ctx.arc(x, y, R * .92, a0, a1, ccw); ctx.stroke(); ctx.globalAlpha = 1; } }
    for (const f of K.flashes) {
      if (!(f.life > 0)) continue; PT.x = f.x; PT.y = f.y; const [x, y] = toScreen(PT), k = f.life / f.max, R = f.r * s * (still ? 1 : 1.12 - .25 * k);
      if (f.kind === "erupt") { // an eruption beneath a foe it strikes: a burst of crystal spikes and light (Close View: the spikes stand up)
        capture?.captureActor?.({ source: f, x: f.x, y: f.y, lift: 0, height: .8, draw: () => {}, sample: () => eruptPresentation(f) });
        ctx.globalAlpha = .5 * k; ctx.fillStyle = C.erupt; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
        ctx.globalAlpha = k; ctx.strokeStyle = C.eruptCore; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath();
        for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .3, h = R * (still ? 1 : .6 + .6 * (1 - k)); ctx.moveTo(x + Math.cos(a) * R * .25, y + Math.sin(a) * R * .15); ctx.lineTo(x + Math.cos(a) * R * .55, y - h * (.5 + (i % 2) * .4)); }
        ctx.stroke(); continue;
      }
      if (f.kind === "hit") { // a chop's impact: a bright cut across the foe, a thin core, two sparks flung off its ends (no fill: crisp, not garish)
        const a = f.r + Math.PI / 2 + (still ? 0 : (1 - k) * .3), L = s * (.34 + (still ? 0 : .12 * (1 - k))), ux = Math.cos(a), uy = Math.sin(a);
        ctx.lineCap = "round"; ctx.globalAlpha = .55 * k; ctx.strokeStyle = C.slash; ctx.lineWidth = Math.max(3, s * .12 * k); ctx.beginPath(); ctx.moveTo(x - ux * L, y - uy * L); ctx.lineTo(x + ux * L, y + uy * L); ctx.stroke();
        ctx.globalAlpha = k; ctx.strokeStyle = C.slashCore; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.moveTo(x - ux * L * .8, y - uy * L * .8); ctx.lineTo(x + ux * L * .8, y + uy * L * .8); ctx.stroke();
        ctx.fillStyle = C.slashCore; for (const q of [1, -1]) { const d = L * (1.05 + (still ? 0 : .35 * (1 - k))); ctx.fillRect(x + ux * d * q - s * .025, y + uy * d * q - s * .025, s * .05, s * .05); }
        continue; }
      ctx.globalAlpha = (f.kind === "final" ? .2 : .24) * k; // pass 5: a lighter fill, the ring carries the burst ctx.fillStyle = f.kind === "final" ? C.ring : C.pulse; ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill();
      ctx.globalAlpha = k; ctx.strokeStyle = C.pulseCore; ctx.lineWidth = Math.max(2, s * .08 * k); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.stroke();
    }
    ctx.globalAlpha = 1;
    for (const q of K.slashes) {
      if (!q.on) continue; const k = Math.max(0, Math.min(1, (EDGE.life - q.age) / EDGE.fade, q.age / .06));
      const captured = capture?.captureActor?.({ source: q, x: (q.x0 + q.x1) / 2, y: (q.y0 + q.y1) / 2, lift: .55, height: .4, draw: () => {}, sample: () => slashPresentation(q) });
      PT.x = q.cx; PT.y = q.cy; const [cx, cy] = toScreen(PT), R = EDGE.radius * s, lift = captured ? 0 : s * .35;
      const lo = q.a0 < q.a1 ? q.a0 : q.a1, hi = q.a0 < q.a1 ? q.a1 : q.a0; ctx.lineCap = "round"; // pass 5: a crystal blade of light, not a thick band: a soft halo, a thin bright core, faceted shards along it
      ctx.globalAlpha = (captured ? .18 : .26) * k; ctx.strokeStyle = C.slash; ctx.lineWidth = Math.max(3, s * EDGE.width * 1.2); ctx.beginPath(); ctx.arc(cx, cy - lift, R, lo, hi); ctx.stroke();
      ctx.globalAlpha = (captured ? .5 : .8) * k; ctx.lineWidth = Math.max(1.5, s * .06); ctx.beginPath(); ctx.arc(cx, cy - lift, R, lo, hi); ctx.stroke();
      ctx.fillStyle = C.slashCore; for (let i = 1; i < 5; i++) { const a = lo + (hi - lo) * i / 5, x = cx + Math.cos(a) * R, y = cy - lift + Math.sin(a) * R, h = s * (.07 + .03 * (i % 2)), w = s * .025; ctx.globalAlpha = .9 * k; ctx.beginPath(); ctx.moveTo(x, y - h); ctx.lineTo(x + w, y); ctx.lineTo(x, y + h * .6); ctx.lineTo(x - w, y); ctx.closePath(); ctx.fill(); }
      if (!captured) { ctx.globalAlpha = k; ctx.strokeStyle = C.slashCore; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.arc(cx, cy - lift, R, q.a0 < q.a1 ? q.a0 : q.a1, q.a0 < q.a1 ? q.a1 : q.a0); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
    for (const q of K.pulses) {
      if (!q.on) continue; PT.x = q.x; PT.y = q.y;
      const captured = capture?.captureActor?.({ source: q, x: q.x, y: q.y, lift: .9, height: .3, draw: () => {}, sample: () => pulsePresentation(q) });
      const [x, y] = toScreen(PT), lift = captured ? 0 : s * .7;
      if (captured) { ctx.globalAlpha = .35; ctx.fillStyle = C.pulse; ctx.beginPath(); ctx.ellipse(x, y, s * .2, s * .08, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1; continue; }
      ctx.globalAlpha = .4; ctx.fillStyle = C.pulse; ctx.beginPath(); ctx.arc(x, y - lift, s * .24, 0, 7); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = C.pulseCore; ctx.beginPath(); ctx.arc(x, y - lift, s * .11, 0, 7); ctx.fill();
      ctx.strokeStyle = C.pulse; ctx.lineWidth = Math.max(2, s * .05); ctx.beginPath(); ctx.moveTo(x, y - lift); ctx.lineTo(x - q.dx * s * .45, y - lift - q.dy * s * .45); ctx.stroke();
    }
  } finally { ctx.restore(); }
}
// Close View presentations (close-view.ts captureActor; close-view-companion-models.ts sentinelSlash, sentinelPulse).
export function slashPresentation(q) {
  if (!q?.on) return null; const k = Math.max(0, Math.min(1, (EDGE.life - q.age) / EDGE.fade, q.age / .06));
  return { kind: "sentinelSlash", x: (q.x0 + q.x1) / 2, y: (q.y0 + q.y1) / 2, lift: .55, yaw: Math.atan2(q.y1 - q.y0, q.x1 - q.x0), scale: Math.max(.3, Math.hypot(q.x1 - q.x0, q.y1 - q.y0) / 1.6), alpha: .85 * k, pose: "idle" };
}
export function eruptPresentation(f) { return f?.life > 0 && f.kind === "erupt" ? { kind: "sentinelSpike", x: f.x, y: f.y, lift: 0, yaw: f.x * 3.1, scale: .6 + .5 * Math.min(1, f.life / f.max), alpha: Math.min(1, f.life / f.max * 1.5), pose: "idle" } : null; }
export function pulsePresentation(q) { return q?.on ? { kind: "sentinelPulse", x: q.x, y: q.y, lift: .9, yaw: Math.atan2(q.dy, q.dx), alpha: 1, pose: "idle" } : null; }
// The close-view arm frame for pose arm `A` (side "left" or "right"): the model kind to draw (close-view-companion-models.ts),
// chosen from the arm's angle among the authored frames, or its stab.
export const CLOSE_ARM_FRAMES = Object.freeze([-135, -115, -90, -65, -40, -15, 5, 25]); // degrees from the aim for the left arm (mirrored for the right): the cock, the sweep and the overshoot
const ARM_KINDS = Object.freeze(["L", "R"].map((q) => Object.freeze(["", "T", "W"].map((k) => Object.freeze(CLOSE_ARM_FRAMES.map((_, i) => `sentinelArm${q}${k}${i}`)))))); // no string built per frame
export function closeArmKind(side, A) {
  if (A.stab) return side === "left" ? "sentinelArmLStab" : "sentinelArmRStab";
  if (!(A.swing > 0) && Math.abs(Math.abs(A.a) - SENTINEL_RIG.view.rest.angle) < 1) return side === "left" ? "sentinelArmLRest" : "sentinelArmRRest";
  const a = side === "left" ? A.a : -A.a, tr = side === "left" ? A.trail : -A.trail; let best = 0, bd = Infinity;
  for (let i = 0; i < CLOSE_ARM_FRAMES.length; i++) { const d = Math.abs(CLOSE_ARM_FRAMES[i] - a); if (d < bd) { bd = d; best = i; } }
  if (!(A.swing > 0) && a < -95) return side === "left" ? "sentinelArmLRest" : "sentinelArmRRest"; // settling back
  return ARM_KINDS[side === "left" ? 0 : 1][tr < -8 ? 1 : tr > 6 ? 2 : 0][best]; // the forearm trailing (T), whipping (W) or in line
}

// The harness where it fell (renderer.ts objects): a crumpled back plate, its arms folded round it, a cold blue glint while it waits.
export function drawSentinelHarness(ctx, o, s, now = 0) {
  const C = SENTINEL_RIG.colors, cx = (o.x + .5) * s, cy = (o.y + .62) * s, open = o.state === "opened", pulse = open ? 0 : .5 + .5 * Math.sin(now / 460 + o.x);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(SENTINEL_FIND.drawn, SENTINEL_FIND.drawn); ctx.translate(-cx, -cy);
  if (!open) { const g = ctx.createRadialGradient(cx, cy - s * .2, 0, cx, cy - s * .2, s * .8); g.addColorStop(0, `rgba(127,231,255,${.18 + .14 * pulse})`); g.addColorStop(1, "rgba(40,60,90,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy - s * .2, s * .8, 0, 7); ctx.fill(); }
  ctx.fillStyle = "#00000044"; ctx.beginPath(); ctx.ellipse(cx, cy + s * .14, s * .42, s * .1, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = C.plate; ctx.lineWidth = Math.max(2, s * .07); ctx.lineCap = "round"; ctx.beginPath();
  ctx.moveTo(cx - s * .1, cy - s * .05); ctx.quadraticCurveTo(cx - s * .45, cy - s * .35, cx - s * .38, cy + s * .1);
  ctx.moveTo(cx + s * .1, cy - s * .05); ctx.quadraticCurveTo(cx + s * .45, cy - s * .3, cx + s * .36, cy + s * .12); ctx.stroke();
  if (!open) { ctx.fillStyle = C.harness; ctx.fillRect(cx - s * .16, cy - s * .2, s * .32, s * .3); ctx.fillStyle = C.plate; ctx.fillRect(cx - s * .12, cy - s * .16, s * .24, s * .07);
    ctx.fillStyle = C.core; ctx.globalAlpha = .6 + .4 * pulse; ctx.beginPath(); ctx.arc(cx, cy - s * .02, s * .05, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
    ctx.strokeStyle = C.cannon; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); ctx.moveTo(cx, cy - s * .2); ctx.lineTo(cx + s * .05, cy - s * .48); ctx.stroke(); }
  else { ctx.strokeStyle = C.harness; ctx.lineWidth = Math.max(1, s * .03); ctx.strokeRect(cx - s * .14, cy - s * .18, s * .28, s * .26); }
  ctx.restore();
}
