// The Strider Rig (Tim, 2026-11-30). A small three-legged spider mech the Wayfarer rides: her upper body stays hers, and from the
// waist down she walks on three spindly legs. It is an item on the quick slots (A to D set to Item, chosen in Pack → Supplies,
// spell-slots.ts BUTTON_ITEMS) like the Infector Mite, but it is never spent: a press mounts it, the next press steps off.
//
// While riding:
// - Gatling: every attack (any accepted weapon press, swing, punch or shot: a new attack record, action-motion.ts
//   stampAttackVisual) fires a short burst from the hip gun along that attack's aim: `gatling.count` small bullets, `gatling.gap`
//   s apart, no more than one burst every `gatling.rate` s. Each bullet is a real shot with a real hitbox (`gatling.radius` past
//   the foe's body), flying `gatling.speed` tiles a second for `gatling.range` tiles; it stops on the first foe or a wall.
// - Rockets: while a foe is within `rockets.near` tiles the salvo clock runs; every `rockets.every` s it fires `rockets.count`
//   rockets at the nearest foes (the nearest again when fewer). Each flies `rockets.flight` s to the point the foe stood on when
//   it fired and bursts there for every foe within `rockets.radius` of that point. The telegraph is that circle and nothing
//   else (pink only where the blow lands).
// - Damage scales with the equipped weapon's stat (game.ts striderPower: `power.base` + the weapon's (or, with the tool out, the
//   tool's) stat bonus, x the melee glyphs' damage and armour attack damage); each bullet is `gatling.share` of it, each rocket
//   `rockets.share`. Tuned so the rig adds about 5% to a build's damage (tests/strider-rig.test.ts measures it).
// - Mobility: `climb` (1) height tier is stepped up without a jump (landscape.ts canStep, entity.stepUp), for every move,
//   dodges included, so a dodge along a slope of one tier a tile carries her up it; two tiers still stop her. Walking is
//   `speed` x as fast.
// - Burst dodge: every `dodge.burstEvery`th dodge while riding is `dodge.burstDistance` x as long (the same 260 ms at that
//   speed, through the same collision mover and lethal-ground rules as any dodge: no extra protection) with `dodge.burstIframes`
//   ms of i-frames, and a jet flame from the hips with a short smoke trail. The count is in the save (save.striderRig.dodges)
//   and clears when she steps off.
// - The robot and the power suit ride it too (the suit or the pod sits on the legs). It works in dungeons and in shallow water;
//   deep water (swimming, or the robot wading out of its depth), a boat, a beast mount or a sunken map puts her off it, and it
//   cannot be mounted there.
//
// Finding it (STRIDER_FIND): one wrecked rig per world in the open world, laid after generation as the very last object of its
// section (game.ts loadArea, after the plague-sower's cairn), on a section chosen from the seed by a versioned hash and recorded
// the first time: the first candidate not yet explored, so ground a journey has seen never changes. Taking it gives one rig and
// the recipe; Sela's forge then builds a spare from cinder iron (STRIDER_RECIPE), up to `cap` kept.
//
// Bounds: fixed pools per Game (gatling.pool bullets, rockets.pool rockets, dodge.puffs smoke puffs, one flame), made once and
// reused; target picks fill a fixed array; nothing is allocated per frame. Everything runs on the update's dt, so pause and
// background stop it exactly.
//
// Save (additive at schema 14, normalised by ensureStriderRig in freshSave and migrateSave): save.striderRig =
//   { v: 1, unlocked: bool (the recipe), riding: bool, dodges: 0..burstEvery-1, find: null | { v, i, rx, ry, state, x?, y? } },
// and save.consumables.striderRig (rigs kept). Exact resume: riding and the dodge count are durable; the salvo clock, the burst's
// cooldown and a burst dodge under way are playerRuntime.striderRig; shots in flight are runtime only (dropped on reload, as the
// Ki Blast's shot is).
import { hashSeed } from "./random.ts";

export const STRIDER_RIG = Object.freeze({
  v: 1, item: "striderRig", name: "Strider Rig",
  text: "A little three-legged walker you ride from the waist down. Press its slot to climb on or off. While you ride, a hip gatling fires a short burst with every attack and a rack of small rockets salvos at foes near you; it steps up one height without a jump, and every fifth dodge is a jet-boosted burst.",
  cap: 2, // rigs kept (the find gives one; Sela builds a spare)
  speed: 1.05, // walking pace while riding
  climb: 1, // height tiers stepped up without a jump
  // The rig's damage follows the build: it reads the Wayfarer's own damage rate (every point her blows, shots, spells and damage
  // over time take off foes, the rig's own excluded), averaged over `window` s. A burst is `gatling.share` of that rate for the
  // time since the last burst (at most `gatling.cover` s), a rocket `rockets.share` of it for the salvo's `every` s, split among
  // the shots. Before her damage has a rate (none dealt yet while riding) a shot is the floor: `floor` x (base + the equipped weapon's stat bonus, x melee glyph damage x armour
  // attack damage), game.ts striderPower, which scales with that stat.
  power: Object.freeze({ base: 8, window: 4, floor: .05 }),
  gatling: Object.freeze({ rate: .4, count: 3, gap: .05, share: .034, cover: 1, spread: .07, speed: 15, range: 6, radius: .16, pool: 12 }),
  rockets: Object.freeze({ every: 6, near: 7, count: 3, share: .022, radius: .8, flight: .7, arc: .9, pool: 6 }),
  dodge: Object.freeze({ burstEvery: 5, burstDistance: 1.7, burstIframes: 480, flame: .42, puffs: 8, puffEvery: .035, puffLife: .45 }),
  view: Object.freeze({ lift: .3, reach: .56, knee: .36, cowl: Object.freeze([.27, .14]), closeLift: .5, closeScale: 1 }),
  colors: Object.freeze({ leg: "#454c55", legHi: "#a3abb4", joint: "#c9a24a", hub: "#4b525a", cowl: "#5d6670", cowlHi: "#aab3bc", gun: "#23272c", bullet: "#ffe08a", rocket: "#d8dee5", trail: "#ffb05a", tele: "rgba(255,96,170,", flame: "#ffb347", flameHot: "#fff1b8", smoke: "rgba(150,150,150," }),
  say: Object.freeze({
    on: "You climb onto the Strider Rig.",
    off: "You step down from the Strider Rig.",
    none: "You have no Strider Rig.",
    deep: "Too deep for the rig's legs: you cannot ride it in deep water.",
    slipped: "The water is too deep for the rig: you slip off it.",
    boat: "The rig cannot ride aboard a boat.",
    mount: "Not while riding a beast.",
    sunk: "The rig cannot walk down here.",
    burst: "Burst dodge!",
  }),
});
export const STRIDER_FIND = Object.freeze({
  v: 1, key: "strider-rig-find:v1", // a new placement rule takes a new key, never a change to this one
  ring: Object.freeze({ min: 12, max: 24 }), // sections from Ember Refuge (|rx| + |ry|)
  tries: 64, scent: 2, away: 5, edge: 2,
  name: "A wrecked Strider Rig", opened: "A rig's bare chassis",
  drawn: 1.5,
});
export const STRIDER_RECIPE = Object.freeze({ cinderIron: 16, makes: 1 }); // Sela's forge, once a rig was found

const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const num = (v, lo, hi, d = 0) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : d; };
const whole = (v) => Math.max(0, Math.min(STRIDER_RIG.cap, Math.floor(Number(v) || 0)));
export const rigsKept = (save) => whole(save?.consumables?.[STRIDER_RIG.item]);

// ---------------------------------------------------------------- the save
function normalFind(f) {
  if (!plain(f) || !Number.isInteger(f.rx) || !Number.isInteger(f.ry) || !["waiting", "opened"].includes(f.state)) return null;
  const out = { ...f, v: STRIDER_FIND.v, i: Math.max(0, Math.floor(Number(f.i) || 0)) };
  if (!(Number.isFinite(out.x) && Number.isFinite(out.y))) { delete out.x; delete out.y; }
  return out;
}
export function ensureStriderRig(save) {
  if (!save || typeof save !== "object") return null;
  const raw = plain(save.striderRig) ? save.striderRig : {};
  save.striderRig = { ...raw, v: 1, unlocked: raw.unlocked === true, riding: raw.riding === true, dodges: Math.floor(num(raw.dodges, 0, STRIDER_RIG.dodge.burstEvery - 1)), find: normalFind(raw.find) };
  if (plain(save.consumables) && STRIDER_RIG.item in save.consumables) save.consumables[STRIDER_RIG.item] = rigsKept(save);
  if (save.striderRig.riding && !rigsKept(save)) save.striderRig.riding = false;
  return save.striderRig;
}
const record = (save) => (plain(save?.striderRig) && save.striderRig.v === 1 ? save.striderRig : ensureStriderRig(save));
export const striderRiding = (save) => save?.striderRig?.riding === true;
export const striderRecipeOpen = (save) => record(save)?.unlocked === true;

// ---------------------------------------------------------------- the forge (Sela's)
export function forgeStriderRig(save) {
  const R = STRIDER_RECIPE, m = (save.materials ||= {}), iron = Math.max(0, Number(m.cinderIron) || 0), have = rigsKept(save);
  if (!striderRecipeOpen(save)) return { ok: false, message: "Find a wrecked Strider Rig first: its chassis teaches Sela the build." };
  if (have + R.makes > STRIDER_RIG.cap) return { ok: false, message: `You keep as many rigs as you can (${STRIDER_RIG.cap}).` };
  if (iron < R.cinderIron) return { ok: false, message: `A Strider Rig takes ${R.cinderIron} cinder iron (you have ${iron}).` };
  m.cinderIron = iron - R.cinderIron; (save.consumables ||= {})[STRIDER_RIG.item] = have + R.makes;
  return { ok: true, message: `Sela rivets a Strider Rig together (${have + R.makes} kept).` };
}

// ---------------------------------------------------------------- the find
export function striderFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${STRIDER_FIND.key}:${i}`), R = STRIDER_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}
export function chooseStriderFind(save, from = 0) {
  const F = record(save); if (!F) return null;
  if (F.find && from <= F.find.i) return F.find;
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + STRIDER_FIND.tries; i++) { const c = striderFindCandidate(save.seed, i); if (!explored[`${c.rx},${c.ry}`]) return (F.find = { v: STRIDER_FIND.v, i, rx: c.rx, ry: c.ry, state: "waiting" }); }
  return F.find = null;
}
const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openSpot(map, seed, rx, ry) {
  const w = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, h = Math.floor(map.tiles.length / w), entry = map.entry || { x: w / 2, y: h / 2 }, E = STRIDER_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), open = [];
  for (const t of map.tiles) if (t && !t.blocked && !t.environment && !t.structure && !t.chasm && !t.elev && t.x >= E && t.y >= E && t.x < w - E && t.y < h - E && Math.hypot(t.x - entry.x, t.y - entry.y) >= STRIDER_FIND.away && !taken.has(`${t.x},${t.y}`) && !HAZARD.test(String(t.kind))) open.push(t);
  return open.length ? open[hashSeed(`${seed}:${STRIDER_FIND.key}-at:${rx},${ry}`) % open.length] : null;
}
export const striderWreckObject = (find) => ({ id: `strider-wreck:${find.rx},${find.ry}`, kind: "striderWreck", name: find.state === "opened" ? STRIDER_FIND.opened : STRIDER_FIND.name, x: find.x, y: find.y, state: find.state === "opened" ? "opened" : "closed", actions: find.state === "opened" ? [] : ["open"], actionLabels: { open: "Salvage the Strider Rig" } });
// The open world's wreck (game.ts loadArea, the very last object laid in a section). `firstSeen`: no atlas record of this section
// before this load. A waiting site that is a town, or has no open ground, passes to the next candidate.
export function layStriderFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const f = chooseStriderFind(save); if (!f || f.rx !== rx || f.ry !== ry) return null;
  if (!Number.isFinite(f.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { chooseStriderFind(save, f.i + 1); return null; }
    f.x = at.x; f.y = at.y;
  }
  if (map.objects?.some((o) => o.kind === "striderWreck")) return null;
  const o = striderWreckObject(f); (map.objects ||= []).push(o); return o;
}
export function striderScent(save, rx, ry) {
  const f = save?.striderRig?.find; if (!f || f.state !== "waiting") return null;
  const dx = f.rx - rx, dy = f.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > STRIDER_FIND.scent) return null;
  const way = `${dy < 0 ? "north" : dy > 0 ? "south" : ""}${dx > 0 ? "east" : dx < 0 ? "west" : ""}`;
  return `Hot oil and gun-smoke on the wind, and a faint ticking of servos: something mechanical lies to the ${way}, no more than ${STRIDER_FIND.scent} sections off.`;
}
export function openStriderWreck(save, o) {
  const F = record(save), f = F?.find;
  if (o?.kind !== "striderWreck" || !f) return { ok: false, first: false, message: "Nothing here to salvage." };
  Object.assign(o, { state: "opened", actions: [], name: STRIDER_FIND.opened });
  if (f.state === "opened") return { ok: true, first: false, message: "Only the bare chassis is left." };
  f.state = "opened"; F.unlocked = true;
  const c = (save.consumables ||= {}), have = rigsKept(save); c[STRIDER_RIG.item] = Math.min(STRIDER_RIG.cap, have + 1);
  return { ok: true, first: true, message: `A wrecked Strider Rig: its legs still work. You take it (set it on a slot set to Item; press to climb on or off). Sela can build a spare from ${STRIDER_RECIPE.cinderIron} cinder iron.` };
}

// ---------------------------------------------------------------- riding
// Why the rig cannot be ridden here now (null: it can). game supplies swimming, aboard, mountRide and map.
export function striderBlocked(game) {
  if (game.swimming === true) return "deep";
  if (game.save?.boat?.aboard) return "boat";
  if (typeof game.mountRide === "function" && game.mountRide()) return "mount";
  if (game.map?.underwater) return "sunk";
  return null;
}
function stepOff(game, why = null) {
  const R = record(game.save); if (!R) return;
  R.riding = false; R.dodges = 0;
  const K = game.strider; if (K) { K.salvo = 0; K.queue = 0; K.burst = false; K.cool = 0; }
  if (game.player) { game.player.stepUp = 0; game.player.burstDodge = false; }
  if (why) game.message = why;
}
// One press of a slot set to Item with the rig chosen (game.ts useConsumable). { ok, message }.
export function toggleStrider(game) {
  const save = game.save, R = record(save);
  if (R.riding) { stepOff(game); return { ok: true, message: STRIDER_RIG.say.off }; }
  if (!(rigsKept(save) > 0)) return { ok: false, message: STRIDER_RIG.say.none };
  const why = striderBlocked(game); if (why) return { ok: false, message: STRIDER_RIG.say[why] };
  R.riding = true; R.dodges = 0; const K = pool(game); K.salvo = 0; K.queue = 0; K.seen = game.player?.attackVisual || null; K.dps = 0; K.own = 0; K.stamp = (K.stamp + 1) % 1e9; K.since = STRIDER_RIG.gatling.cover;
  return { ok: true, message: STRIDER_RIG.say.on };
}
export function dismountStrider(game, why = null) { if (striderRiding(game.save)) stepOff(game, why); }
// A dodge was accepted (game.ts, after combat.ts dodge). Returns true when it is a burst dodge.
export function striderDodge(game, now) {
  const R = record(game.save), p = game.player; if (!p) return false;
  p.burstDodge = false; if (!R?.riding) return false;
  const D = STRIDER_RIG.dodge; R.dodges = (Math.floor(num(R.dodges, 0, D.burstEvery - 1)) + 1) % D.burstEvery;
  if (R.dodges !== 0) return false;
  p.burstDodge = true; p.invulnerableUntil = Math.max(Number(p.invulnerableUntil) || 0, now + D.burstIframes);
  const K = pool(game), F = K.flame; F.on = true; F.life = D.flame; F.dx = Number(p.dodgeX) || 0; F.dy = Number(p.dodgeY) || 1; K.puffAt = 0;
  return true;
}
// The dodge's speed scale this frame (1 off the rig or on an ordinary dodge).
export const striderDodgeScale = (p) => (p?.burstDodge === true ? STRIDER_RIG.dodge.burstDistance : 1);

// ---------------------------------------------------------------- the pools (runtime)
const freshShot = () => ({ on: false, x: 0, y: 0, dx: 1, dy: 0, left: 0, power: 0 });
const freshRocket = () => ({ on: false, sx: 0, sy: 0, tx: 0, ty: 0, t: 0, power: 0, burst: 0 });
export function createStriderPool() {
  const G = STRIDER_RIG.gatling, Rk = STRIDER_RIG.rockets, D = STRIDER_RIG.dodge;
  return { shots: Array.from({ length: G.pool }, freshShot), rockets: Array.from({ length: Rk.pool }, freshRocket), puffs: Array.from({ length: D.puffs }, () => ({ on: false, x: 0, y: 0, life: 0 })),
    flame: { on: false, life: 0, dx: 0, dy: 1 }, pick: new Array(Rk.count).fill(null), seen: null, dps: 0, own: 0, stamp: 1, since: 0, salvo: 0, queue: 0, gapLeft: 0, cool: 0, aimX: 1, aimY: 0, power: 0, puffAt: 0, map: null, burst: false, phase: 0, px: 0, py: 0, moving: false };
}
const pool = (game) => (game.strider ||= createStriderPool());
const foeOk = (game, e) => (typeof game.miteFoeOk === "function" ? game.miteFoeOk(e) : !!e && !e.dead && e.hp > 0);
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const blocked = (game, x, y) => { const M = game.map, w = M?.width || 32, t = M?.tiles?.[Math.floor(y + .6) * w + Math.floor(x + .5)]; return !t || t.blocked === true; };
const statPower = (game) => Math.max(0, Number(typeof game.striderPower === "function" ? game.striderPower() : STRIDER_RIG.power.base) || 0);
// One bullet's blow for a burst covering `cover` s, and one rocket's.
export const striderBulletPower = (game, K, cover) => { const G = STRIDER_RIG.gatling; return K.dps > 1 ? K.dps * G.share * Math.min(G.cover, Math.max(0, cover)) / G.count : statPower(game) * STRIDER_RIG.power.floor; };
export const striderRocketPower = (game, K) => { const R = STRIDER_RIG.rockets; return K.dps > 1 ? K.dps * R.share * R.every / R.count : statPower(game) * STRIDER_RIG.power.floor; };
// Each foe's last-seen health for the damage rate, kept here (a WeakMap: nothing is written onto foes, so nothing reaches area
// snapshots or saves; a foe gone from the game is collected with its record).
const RATE_SEEN = new WeakMap();
// The Wayfarer's damage rate while riding: what foes lost since last frame, less the rig's own blows (K.own), averaged.
function trackRate(game, K, t) {
  let lost = 0; const st = K.stamp;
  for (const e of game.enemies || []) { if (!e || typeof e !== "object") continue; const hp = Math.max(0, Number(e.hp) || 0);
    let r = RATE_SEEN.get(e); if (!r) RATE_SEEN.set(e, r = { hp, stamp: st }); // one small record per foe, made once and reused; never on the foe itself
    else if (r.stamp === st) { const d = r.hp - hp; if (d > 0) lost += d; } else r.stamp = st;
    r.hp = hp; }
  lost = Math.max(0, lost - K.own); K.own = 0;
  if (t > 0) K.dps += (lost - K.dps * t) / STRIDER_RIG.power.window;
}
export const striderNoteOwn = (game, amount) => { const K = game?.strider; if (K && amount > 0) K.own += amount; };
function fireBullet(game, K, k) {
  const G = STRIDER_RIG.gatling, p = game.player; let s = null;
  for (const q of K.shots) if (!q.on) { s = q; break; }
  if (!s) { s = K.shots[0]; for (const q of K.shots) if (q.left < s.left) s = q; } // the oldest gives way
  const a = Math.atan2(K.aimY, K.aimX) + (k - (G.count - 1) / 2) * G.spread;
  s.on = true; s.dx = Math.cos(a); s.dy = Math.sin(a); s.x = p.x + s.dx * .3; s.y = p.y - .05 + s.dy * .3; s.left = G.range; s.power = K.power;
}
function fireSalvo(game, K) {
  const Rk = STRIDER_RIG.rockets, p = game.player, pick = K.pick; let n = 0;
  for (let k = 0; k < pick.length; k++) pick[k] = null;
  for (let k = 0; k < Rk.count; k++) { // the nearest foes not yet picked
    let best = null, bd = Infinity;
    for (const e of game.enemies || []) { if (!foeOk(game, e)) continue; const d = Math.hypot(e.x - p.x, e.y - p.y); if (d > Rk.near || d >= bd) continue; let dup = false; for (let j = 0; j < n; j++) if (pick[j] === e) dup = true; if (!dup) { bd = d; best = e; } }
    if (!best) break; pick[n++] = best;
  }
  if (!n) return 0;
  const P = striderRocketPower(game, K);
  for (let k = 0; k < Rk.count; k++) {
    const e = pick[k % n]; let r = null; for (const q of K.rockets) if (!q.on && !(q.burst > 0)) { r = q; break; } if (!r) break;
    r.on = true; r.burst = 0; r.sx = p.x; r.sy = p.y - .1; r.tx = e.x; r.ty = e.y; r.t = 0; r.power = P;
  }
  return Math.min(Rk.count, K.rockets.length);
}
const foeNear = (game, p) => { const near = STRIDER_RIG.rockets.near; for (const e of game.enemies || []) if (foeOk(game, e) && Math.hypot(e.x - p.x, e.y - p.y) <= near) return true; return false; };
// Every frame (game.ts update, after tickMites). Blows land through game.striderBlow(e, amount, now).
export function tickStrider(game, dt, now = 0) {
  const R = game.save?.striderRig, K = game.strider; if (!K && !R?.riding) return;
  const S = pool(game), p = game.player, t = num(dt, 0, .25), G = STRIDER_RIG.gatling, Rk = STRIDER_RIG.rockets, D = STRIDER_RIG.dodge;
  if (S.map !== game.map) { S.map = game.map; S.stamp = (S.stamp + 1) % 1e9; for (const q of S.shots) q.on = false; for (const q of S.rockets) { q.on = false; q.burst = 0; } for (const q of S.puffs) q.on = false; S.queue = 0; }
  const riding = R?.riding === true;
  if (riding) { const why = striderBlocked(game); if (why) stepOff(game, why === "deep" ? STRIDER_RIG.say.slipped : STRIDER_RIG.say[why]); }
  const on = R?.riding === true && p && p.hp > 0;
  if (on) trackRate(game, S, t); else { S.dps = 0; S.own = 0; }
  if (p) p.stepUp = on ? STRIDER_RIG.climb : 0;
  // the gatling: a new attack record starts a burst
  const v = p?.attackVisual || null;
  if (v !== S.seen) { S.seen = v; if (on && v && v.profile !== "mirage" && S.cool <= 0) {
    const aim = v.aim || (typeof game.artAim === "function" ? game.artAim(null) : null) || game.save.lastAim || { x: 1, y: 0 }, l = Math.hypot(aim.x, aim.y) || 1;
    S.aimX = aim.x / l; S.aimY = aim.y / l; S.power = striderBulletPower(game, S, S.since); S.since = 0; S.queue = G.count; S.gapLeft = 0; S.cool = G.rate; } }
  S.cool = Math.max(0, S.cool - t); S.since = Math.min(G.cover, S.since + t);
  if (S.queue > 0) { S.gapLeft -= t; while (S.queue > 0 && S.gapLeft <= 0) { fireBullet(game, S, G.count - S.queue); S.queue--; S.gapLeft += G.gap; } }
  // the rockets' clock runs while a foe is near
  if (on && foeNear(game, p)) { S.salvo += t; if (S.salvo >= Rk.every) { if (fireSalvo(game, S)) S.salvo -= Rk.every; else S.salvo = Rk.every; } }
  // bullets
  for (const s of S.shots) {
    if (!s.on) continue;
    const step = Math.min(s.left, G.speed * t), n = Math.max(1, Math.ceil(step / .2)), d = step / n;
    for (let i = 0; i < n && s.on; i++) {
      s.x += s.dx * d; s.y += s.dy * d; s.left -= d;
      if (blocked(game, s.x, s.y)) { s.on = false; break; }
      for (const e of game.enemies || []) { if (!foeOk(game, e)) continue; if (Math.hypot(e.x - s.x, e.y - s.y) <= bodyR(e) + G.radius) { s.on = false; if (typeof game.striderBlow === "function") game.striderBlow(e, s.power, now); break; } }
    }
    if (s.left <= 1e-6) s.on = false;
  }
  // rockets: fly to the marked point, burst on everything within the radius there (the telegraph's circle exactly)
  for (const r of S.rockets) {
    if (r.burst > 0) { r.burst = Math.max(0, r.burst - t); continue; }
    if (!r.on) continue;
    r.t += t / Rk.flight;
    if (r.t >= 1) { r.on = false; r.burst = .3; for (const e of game.enemies || []) if (foeOk(game, e) && striderInBlast(r, e)) game.striderBlow?.(e, r.power, now); }
  }
  // the burst dodge's jet and smoke
  const F = S.flame; if (F.on && (F.life -= t) <= 0) { F.on = false; if (p) p.burstDodge = p.burstDodge && now < (p.dodgeUntil || 0); }
  if (p && p.burstDodge && !(now < (p.dodgeUntil || 0))) p.burstDodge = false;
  const still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  for (const q of S.puffs) if (q.on && (q.life -= t) <= 0) q.on = false;
  if (F.on && !still && p) { S.puffAt -= t; if (S.puffAt <= 0) { S.puffAt = D.puffEvery; let q = null; for (const c of S.puffs) if (!c.on) { q = c; break; } if (q) { q.on = true; q.life = D.puffLife; q.x = p.x - F.dx * .35; q.y = p.y + .1 - F.dy * .35; } } }
  if (p) { S.moving = t > 0 ? Math.hypot(p.x - S.px, p.y - S.py) > 1e-4 : S.moving; S.px = p.x; S.py = p.y; if (Number.isFinite(p.walkPhase)) S.phase = p.walkPhase; } // the legs walk while she moves
}
// The rule a rocket's blast and its telegraph share: a foe whose middle is within `rockets.radius` of the landing point.
export const striderInBlast = (r, e) => Math.hypot(e.x - r.tx, e.y - r.ty) <= STRIDER_RIG.rockets.radius;
export function clearStrider(game) { const K = game?.strider; if (!K) return; for (const q of K.shots) q.on = false; for (const q of K.rockets) { q.on = false; q.burst = 0; } for (const q of K.puffs) q.on = false; K.flame.on = false; K.queue = 0; K.salvo = 0; K.cool = 0; if (game.player) game.player.burstDodge = false; }
// Exact resume: the clocks (shots in flight are dropped).
export function savedStrider(game) {
  const K = game?.strider, p = game?.player, now = Number(game?.lastUpdateNow) || 0; if (!K && !p?.burstDodge) return null;
  return { v: 1, salvo: K ? K.salvo : 0, cool: K ? K.cool : 0, dps: K ? K.dps : 0, since: K ? K.since : 0, burst: !!p?.burstDodge && now < (p.dodgeUntil || 0), flame: K?.flame?.on ? K.flame.life : 0, fdx: K?.flame?.dx || 0, fdy: K?.flame?.dy || 0 };
}
export function restoreStrider(game, r) {
  const K = pool(game); clearStrider(game); K.map = game.map; K.seen = game.player?.attackVisual || null;
  if (!plain(r) || r.v !== 1) return false;
  K.salvo = num(r.salvo, 0, STRIDER_RIG.rockets.every); K.cool = num(r.cool, 0, STRIDER_RIG.gatling.rate); K.dps = num(r.dps, 0, 1e12); K.since = num(r.since, 0, STRIDER_RIG.gatling.cover);
  if (game.player) game.player.burstDodge = r.burst === true && striderRiding(game.save);
  const fl = num(r.flame, 0, STRIDER_RIG.dodge.flame); if (fl > 0) { K.flame.on = true; K.flame.life = fl; K.flame.dx = num(r.fdx, -1, 1); K.flame.dy = num(r.fdy, -1, 1); }
  return true;
}

// ---------------------------------------------------------------- presentation
// Close View: the rig under the rider (close-view.ts), and the burst's jet as a lifted model.
export function striderJetPresentation(game) {
  const K = game?.strider, F = K?.flame, p = game?.player; if (!F?.on || !p) return null;
  const k = Math.max(0, Math.min(1, F.life / STRIDER_RIG.dodge.flame)), still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  return { kind: "striderJet", x: p.x + .5 - F.dx * .3, y: p.y + .75 - F.dy * .3, supportX: p.x + .5, supportY: p.y + .75, lift: STRIDER_RIG.view.closeLift * .9, yaw: Math.atan2(-F.dy, -F.dx), scale: still ? 1 : .7 + .5 * k, pose: "idle", alpha: still ? k : Math.min(1, k * 1.6) };
}
const PT = { x: 0, y: 0 };
// Standard View: the three legs, behind the rider. (cx, foot) is where her feet would stand, in pixels; `s` a tile in pixels;
// `ph` the walk phase (0..2), `moving` whether she walks; `still` for reduced motion.
export function drawStriderLegsStd(ctx, cx, foot, s, ph, moving, still, facing) {
  const V = STRIDER_RIG.view, C = STRIDER_RIG.colors, hubY = foot - s * V.lift - s * .02, side = facing === "left" ? -1 : 1;
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.fillStyle = "#0000003a"; ctx.beginPath(); ctx.ellipse(cx, foot + s * .04, s * .42, s * .1, 0, 0, 7); ctx.fill();
  for (let k = 0; k < 3; k++) { // a front pair and one behind, each lifting in turn
    const a = k === 2 ? 0 : k === 0 ? -1 : 1, depth = k === 2 ? -.06 : .03, lift = still || !moving ? 0 : Math.max(0, Math.sin((ph * Math.PI) + k * 2.09)) * s * .09;
    const fx = cx + (k === 2 ? -side * s * .12 : a * s * V.reach), fy = foot + depth * s - lift, kx = cx + (k === 2 ? -side * s * .24 : a * s * V.reach * .62), ky = hubY - s * V.knee - lift * .5;
    ctx.strokeStyle = C.leg; ctx.lineWidth = Math.max(2, s * .065); ctx.beginPath(); ctx.moveTo(cx, hubY); ctx.lineTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke();
    ctx.strokeStyle = C.legHi; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.moveTo(cx, hubY - s * .01); ctx.lineTo(kx, ky - s * .01); ctx.stroke();
    ctx.fillStyle = C.joint; ctx.beginPath(); ctx.arc(kx, ky, Math.max(1.5, s * .035), 0, 7); ctx.fill();
    ctx.fillStyle = C.hub; ctx.beginPath(); ctx.arc(fx, fy, Math.max(1.5, s * .03), 0, 7); ctx.fill();
  }
  ctx.restore();
}
// The hip cowl over her legs, and the hip gun (after the body). `cowl`: false for the robot, whose pod already covers them.
export function drawStriderCowlStd(ctx, cx, foot, s, facing, attacking, cowl = true) {
  const V = STRIDER_RIG.view, C = STRIDER_RIG.colors, cy = foot - s * V.lift - s * .06, side = facing === "left" ? -1 : 1;
  ctx.save();
  if (cowl) { ctx.fillStyle = C.cowl; ctx.strokeStyle = C.hub; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.ellipse(cx, cy, s * V.cowl[0], s * V.cowl[1], 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = C.cowlHi; ctx.beginPath(); ctx.ellipse(cx - s * .05, cy - s * .05, s * .14, s * .035, 0, 0, 7); ctx.fill(); }
  ctx.fillStyle = C.gun; const gx = cx + side * s * .2, gy = cy + s * .02; ctx.fillRect(side > 0 ? gx : gx - s * .2, gy - s * .03, s * .2, s * .06);
  ctx.fillStyle = C.rocket; ctx.fillRect(cx - side * s * .3 - s * .05, cy - s * .12, s * .1, s * .1); // the rocket rack
  if (attacking) { ctx.fillStyle = C.bullet; ctx.beginPath(); ctx.arc(gx + side * s * .21, gy, s * .04, 0, 7); ctx.fill(); }
  ctx.restore();
}
// Both views' effects (combat-visuals.ts; Close View lays them on its floor and stands the jet up): the telegraphs, rockets,
// bullets, the jet and its smoke.
export function drawStrider(ctx, game, toScreen, s, t, capture = null) {
  const K = game.strider; if (!K) return;
  const C = STRIDER_RIG.colors, Rk = STRIDER_RIG.rockets, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  ctx.save(); try {
    for (const r of K.rockets) { // the honest telegraph: the circle the blast will strike, nothing more
      if (!r.on) continue; PT.x = r.tx + .5; PT.y = r.ty + .45; const [x, y] = toScreen(PT), R = Rk.radius * s;
      ctx.globalAlpha = 1; ctx.fillStyle = `${C.tele}${.14 + .16 * r.t})`; ctx.strokeStyle = `${C.tele}.85)`; ctx.lineWidth = Math.max(1.5, s * .04);
      ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); ctx.stroke();
    }
    for (const r of K.rockets) {
      if (r.burst > 0) { PT.x = r.tx + .5; PT.y = r.ty + .45; const [x, y] = toScreen(PT), k = r.burst / .3; ctx.globalAlpha = k; ctx.fillStyle = C.flame; ctx.beginPath(); ctx.arc(x, y, Rk.radius * s * (still ? 1 : 1.1 - .3 * k), 0, 7); ctx.fill(); continue; }
      if (!r.on) continue; const u = r.t, h = Math.sin(Math.PI * u) * Rk.arc;
      PT.x = r.sx + (r.tx - r.sx) * u + .5; PT.y = r.sy + (r.ty - r.sy) * u + .45 - (capture ? 0 : h); const [x, y] = toScreen(PT);
      ctx.globalAlpha = 1; ctx.fillStyle = C.trail; ctx.beginPath(); ctx.arc(x, y, s * .07, 0, 7); ctx.fill(); ctx.fillStyle = C.rocket; ctx.beginPath(); ctx.arc(x, y, s * .045, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.strokeStyle = C.bullet; ctx.lineWidth = Math.max(1.5, s * .045); ctx.lineCap = "round"; ctx.beginPath();
    for (const q of K.shots) { if (!q.on) continue; PT.x = q.x + .5; PT.y = q.y + .45; const [x, y] = toScreen(PT); ctx.moveTo(x, y); ctx.lineTo(x - q.dx * s * .22, y - q.dy * s * .22); }
    ctx.stroke();
    for (const q of K.puffs) { if (!q.on) continue; PT.x = q.x + .5; PT.y = q.y + .5; const [x, y] = toScreen(PT), k = q.life / STRIDER_RIG.dodge.puffLife; ctx.fillStyle = `${C.smoke}${.45 * k})`; ctx.beginPath(); ctx.arc(x, y, s * (.16 - .08 * k), 0, 7); ctx.fill(); }
    const F = K.flame, p = game.player;
    if (F.on && p) {
      const captured = capture?.captureActor?.({ source: F, x: p.x + .5, y: p.y + .82, lift: 0, height: .8, draw: () => {}, sample: () => striderJetPresentation(game) });
      if (!captured) { PT.x = p.x + .5; PT.y = p.y + .82 - STRIDER_RIG.view.lift; const [x, y] = toScreen(PT), k = Math.max(0, F.life / STRIDER_RIG.dodge.flame), L = s * (still ? .5 : .35 + .35 * k + .06 * Math.sin(t * 60));
        const bx = -F.dx, by = -F.dy, nx = -by, ny = bx; ctx.globalAlpha = still ? k : Math.min(1, k * 1.6);
        ctx.fillStyle = C.flame; ctx.beginPath(); ctx.moveTo(x + nx * s * .1, y + ny * s * .1); ctx.lineTo(x + bx * L, y + by * L); ctx.lineTo(x - nx * s * .1, y - ny * s * .1); ctx.closePath(); ctx.fill();
        ctx.fillStyle = C.flameHot; ctx.beginPath(); ctx.moveTo(x + nx * s * .05, y + ny * s * .05); ctx.lineTo(x + bx * L * .55, y + by * L * .55); ctx.lineTo(x - nx * s * .05, y - ny * s * .05); ctx.closePath(); ctx.fill(); }
    }
  } finally { ctx.restore(); }
}
// The wreck in the world: a tipped-over rig, three folded legs, a wisp of smoke while it waits.
export function drawStriderWreck(ctx, o, s, now = 0) {
  const C = STRIDER_RIG.colors, cx = (o.x + .5) * s, cy = (o.y + .62) * s, open = o.state === "opened";
  ctx.save(); ctx.translate(cx, cy); ctx.scale(STRIDER_FIND.drawn, STRIDER_FIND.drawn); ctx.translate(-cx, -cy);
  ctx.fillStyle = "#00000040"; ctx.beginPath(); ctx.ellipse(cx, cy + s * .14, s * .4, s * .1, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = C.leg; ctx.lineWidth = Math.max(2, s * .05); ctx.lineCap = "round"; ctx.beginPath();
  ctx.moveTo(cx, cy); ctx.lineTo(cx - s * .25, cy - s * .2); ctx.lineTo(cx - s * .4, cy + s * .12);
  ctx.moveTo(cx, cy); ctx.lineTo(cx + s * .22, cy - s * .16); ctx.lineTo(cx + s * .38, cy + s * .12);
  ctx.moveTo(cx, cy); ctx.lineTo(cx + s * .05, cy + s * .16); ctx.stroke();
  if (!open) { ctx.fillStyle = C.cowl; ctx.beginPath(); ctx.ellipse(cx, cy - s * .02, s * .22, s * .12, -.3, 0, 7); ctx.fill(); ctx.fillStyle = C.gun; ctx.fillRect(cx + s * .1, cy - s * .06, s * .18, s * .05);
    const k = (now / 900 + o.x) % 1; ctx.fillStyle = `rgba(150,150,150,${.4 * (1 - k)})`; ctx.beginPath(); ctx.arc(cx - s * .05, cy - s * (.2 + k * .35), s * (.06 + k * .08), 0, 7); ctx.fill(); }
  ctx.restore();
}
