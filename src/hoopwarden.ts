// The Hoopwarden (Tim, 2026-12-26: "the bosses look good, let's go ahead and do them"; design catalogue M3): a mid-boss of the open
// sand, the canyons and the Calcine's glass. A great spoked wheel of bronze and bone, three tiles across, with one eye at its hub and
// blades along its rim that slide out. It rolls, ricochets and spins on its edge like a dropped coin. Halved, it breaks into two
// half-wheels that roll at her from both sides.
//
// Its moves (every one marked on the ground a beat before it lands; the marks are its own pool, drawn by hoop-render.ts):
//   hoopRoll    Roll: it rolls a marked lane (the rebound off the wall marked too) and rebounds once. A Roll that ends against two
//               walls (a corner) stalls it, open to attack (HOOP.roll.stall s, blows × stallMult). An Aegis parry knocks it flat.
//   hoopSpin    Coin Spin: it spins on its edge in place, blades out, cutting a marked ring round it `ticks` times.
//   hoopWobble  Wobble Fall: it wobbles, tips over and falls flat where its shadow shows; then it lies flat, its hub up, every blow × 2.
//   hoopSpokes  Spoke Shot: it flings two spokes along marked lanes like javelins; they come back to it (dodge both ways).
//   Split Rim   at half health (HOOP.split.at) it breaks in two: each half-wheel keeps half of what is left and only Roll and Wobble Fall,
//               and the two take opposite sides of her, a pincer.
// The twist: corner it. Open ground never stalls it.
//
// Bounded for the phone: every pool lives on the creature, allocated once (HOOP_CAPS: two spokes, six marks, six bursts); nothing is
// allocated per frame. Every choice is hashed from stable ids (its id, its move count): no Math.random. At most two actors (the
// wheel, then its two halves). A reload resumes no move (resetHoopRuntime): it is upright and rolling, its spokes home, its marks
// gone; a split already made stays made and a half comes back as it was saved (game.ts restores it, hoopRestore).
//
// Pure: imports random.ts and croc-burrow.ts (the ground classes and the lesser beasts' list) only, so the pack, the game, both views
// and the tests may import it. game.ts calls the hooks at the end (hoopWorld, hoopFell, hoopSlain, hoopLandHit, hoopRestore).
//
// The pose contract the art reads (never timing): e.hoopState ("roll" | "stall" | "flat" | "rise" | "split"), e.hoopHeading { x, y },
// e.hoopRoll (tiles rolled: the spokes' turn), e.hoopSpin (radians: the coin spin), e.hoopTip (0 upright .. 1 flat), e.hoopTipAt
// { x, y } (where it falls), e.hoopBlades (0 .. 1 out), e.hoopWobble (0 .. 1: the wobble's sway), e.hoopHalf (0 whole, 1 or 2 a half),
// e.hoopSpokesOut (spokes away from the wheel), e.hoopFx (the pools; its clock).
import { hashSeed } from "./random.ts";
import { crocGround, LESSER_BEASTS } from "./croc-burrow.ts";

const TAU = Math.PI * 2;
export const HOOP_KIND = "hoopwarden";
export const isHoop = (e) => e?.kind === HOOP_KIND;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const frac = (key) => (hashSeed(key) % 1000) / 1000;

// ---------------------------------------------------------------- the numbers (every one here; the moves' own in HOOP_ATTACKS)
export const HOOP = Object.freeze({
  version: 1,
  // its power (tuneHoop): base vitals `vitals` that the region's ordinary threat then takes, as every creature in its ground (game.ts
  // regionalScale: regional health and damage, ORDINARY_THREAT), the way the crossings' Augerjaw is tuned (crossing-variety.ts
  // CROSSING_VARIETY.kin: hp 420 / damage 17): a strong build at its ring tears through it, a matched one has a fight (tests/hoopwarden.test.ts).
  profile: Object.freeze({ name: "The Hoopwarden", speed: 1, attackGap: .55, staggerResistance: .9 }),
  // Near the Refuge its health is `early.hp` × more, fading to × 1 by ring `early.until` (the ordinary threat grows faster than a build
  // there), so an early Wayfarer still has a fight of it.
  vitals: Object.freeze({ hp: 260, damage: 45 }), early: Object.freeze({ hp: 2.6, until: 150 }),
  // its body: `radius` the drawn wheel (tiles, half its three across), `hit` the body radius blows and contact use, `probe` how far
  // ahead a wall stops it; a half-wheel's own
  body: Object.freeze({ radius: 1.5, hit: 1.05, probe: .95, halfRadius: 1.35, halfHit: .8, halfProbe: .8 }),
  sight: 8.5, // it notices her within this many tiles (or when struck)
  // between moves it rolls round her: `speed` tiles a second, turning `turn` radians a second, keeping `near`..`far` tiles off; a half
  // takes `side` tiles to one side of her (the pincer)
  roam: Object.freeze({ speed: 2.3, turn: 2.6, near: 2.4, far: 5.2, side: 4, idle: .45 }),
  // Roll: `speed` tiles a second along the lane, `width` its half width, `hit` beyond its body; `rebounds` off walls; a second wall
  // within `cornerReach` tiles of the first on the other axis is a corner. Stalled `stall` s (blows × `stallMult`). The lane is
  // marked to `max` tiles (and the rebound `bounce` tiles past it); `step` tiles a substep.
  roll: Object.freeze({ speed: 8.5, width: .9, hit: .35, rebounds: 1, cornerReach: 2.6, stall: 1.5, stallMult: 1.5, max: 10, bounce: 4, step: .25 }),
  // Coin Spin: a ring `radius` round it, `ticks` cuts `every` s apart from the move's start (its active phase)
  spin: Object.freeze({ radius: 2.3, ticks: 4, every: .375, rate: 22 }),
  // Wobble Fall: it falls toward her; its shadow (`reach` tiles ahead, `r` round) is where it lands; `drop` s to fall; flat `flat` s
  // (the move's active), blows × `windowMult`; it rights itself over `rise` s (its recover). It moves `reach` tiles as it falls.
  wobble: Object.freeze({ reach: 1.3, r: 1.6, drop: .18, flat: 2, windowMult: 2, rise: .5 }),
  // Spoke Shot: `count` spokes, the first straight at her, the next `spread` × 2 radians to a side (hashed), out `out` s at `speed` tiles a second, then home to the wheel in `back` s; each
  // hits once going and once coming back within `r` tiles
  spokes: Object.freeze({ count: 2, spread: .34, speed: 9, out: .75, back: .75, r: .5 }),
  // an Aegis parry of a Roll knocks it flat (as a Wobble Fall's flat, blows × wobble.windowMult) for `flat` s
  parry: Object.freeze({ flat: 2 }),
  // Split Rim: below `at` of its health, once; the two halves pause `pause` s, the second `stagger` s more before its first move
  split: Object.freeze({ at: .5, pause: .7, stagger: .6, apart: 1.1 }),
  // a half-wheel: its moves, a little quicker between them
  half: Object.freeze({ moves: Object.freeze(["hoopRoll", "hoopWobble"]), speed: 1.15, gap: .45 }),
  // what it pays on its fall (game.ts defeatEnemy): × a creature's experience and this many more drops, once (save.hoops)
  rewards: Object.freeze({ xp: 6, drops: 2 }),
  text: Object.freeze({
    split: "The Hoopwarden's rim cracks across its hub: two half-wheels roll apart!",
    stall: "Wedged in the corner, the Hoopwarden grinds to a stop!",
    parried: "The Aegis turns the wheel: the Hoopwarden crashes over flat!",
    flat: "The Hoopwarden lies flat, its hub eye open to the sky.",
  }),
});
export const HOOP_ATTACKS = {
  hoopRoll: { id: "hoopRoll", name: "Roll", range: [3, 10], cooldown: 5.5, windup: .6, active: 1.4, recover: .6, damage: 1.15, tags: ["melee", "charge"], text: "It leans and rolls the marked lane, rebounding once off a wall. Step out of the lane. Drive it into a corner and it stalls." },
  hoopSpin: { id: "hoopSpin", name: "Coin Spin", range: [0, 3], cooldown: 6, windup: .8, active: 1.5, recover: .6, damage: .4, tags: ["melee"], text: "It spins on its edge like a dropped coin, blades out, cutting the marked ring round it. Get out of the ring." },
  hoopWobble: { id: "hoopWobble", name: "Wobble Fall", range: [0, 3.4], cooldown: 9, windup: 1, active: 2, recover: .5, damage: 1.4, tags: ["melee", "slam"], text: "It wobbles and tips over where its shadow falls. Get out from under it; then it lies flat, its hub open to blows." },
  hoopSpokes: { id: "hoopSpokes", name: "Spoke Shot", range: [2, 8], cooldown: 7, windup: .7, active: 1.5, recover: .5, damage: .5, tags: ["ranged"], text: "It flings two spokes along the marked lanes, and they come back to it. Dodge them going and coming." },
};
export const HOOP_MOVES = ["hoopRoll", "hoopSpin", "hoopWobble", "hoopSpokes"];

// Where it turns up (hoopSpawns): new ground of the Dune Sea and the Oasis Ergs, the canyon country (the Pillar Lands and the Painted
// Hills) and the Calcine (`biomes`), at `perThousand` of those sections, `machinePerThousand` on machine ground (the Augerjaw's rule,
// iron-croc.ts ironMachineGround, which game.ts hands in), from `minDepth` sections out. Laid last of the lesser beasts and never
// beside one, nor beside the Foundry Bailiffs or a lemur troupe, so no section another would claim changes hands. Open ground
// only (soft or rock), on a stretch of at least `room` tiles joined, its spot's 5 × 5 open and level, `fromEdge` tiles in and
// `clearOf` tiles from every object and creature.
export const HOOP_SPAWN = Object.freeze({ version: 1, key: "hoopwarden", perThousand: 200, machinePerThousand: 260, minDepth: 5,
  biomes: Object.freeze(["desert", "oasis", "pillars", "strata", "homeworld"]), fromEdge: 5, clearOf: 2.5, room: 120, pad: 2 });

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const HOOP_CAPS = Object.freeze({ spokes: 2, marks: 6, bursts: 6 });
export const HOOP_FX_VERSION = 1;
function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
export function hoopPools(e) {
  if (e.hoopFx && e.hoopFx.v === HOOP_FX_VERSION && Array.isArray(e.hoopFx.spokes) && e.hoopFx.spokes.length === HOOP_CAPS.spokes) return e.hoopFx;
  e.hoopFx = {
    v: HOOP_FX_VERSION, clock: 0, fight: 0,
    // a thrown spoke: out along (ax, ay), then home; `hitOut`/`hitBack` whether it struck her each way
    spokes: pool(HOOP_CAPS.spokes, () => ({ on: false, x: 0, y: 0, ax: 1, ay: 0, t: 0, back: false, hitOut: false, hitBack: false, dmg: 0, seq: 0 })),
    // a mark on the ground: "lane" (from x, y along ax, ay `len` tiles, `w` either side), "ring" (`r` round x, y), "shadow" (where it
    // falls); `warn` s until it lands (0: landing now), `t` its age, `life` how long it is drawn
    marks: pool(HOOP_CAPS.marks, () => ({ on: false, kind: "", x: 0, y: 0, ax: 1, ay: 0, len: 0, w: 0, r: 0, warn: 0, total: 0, t: 0, life: 0, seq: 0 })),
    // drawn only: 0 dust, 1 sparks, 2 the crack of the split
    bursts: pool(HOOP_CAPS.bursts, () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, life: 0 })),
  };
  return e.hoopFx;
}
export function hoopLive(e, k) { let n = 0; for (const q of e.hoopFx?.[k] || []) if (q.on) n++; return n; }
const oldest = (list) => { let q = list[0]; for (const c of list) { if (!c.on) return c; if (c.t > q.t) q = c; } return q; };
function mark(e, kind, x, y, o) { const q = oldest(hoopPools(e).marks); Object.assign(q, { on: true, kind, x, y, ax: o.ax ?? 1, ay: o.ay ?? 0, len: o.len || 0, w: o.w || 0, r: o.r || 0, warn: o.warn || 0, total: o.warn || 0, t: 0, life: o.life ?? (o.warn || 0) + .25, seq: o.seq || 0 }); return q; }
function burst(e, kind, x, y, r, life) { const q = oldest(hoopPools(e).bursts); q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.life = life; return q; }
function clearMarks(e, kind = null) { for (const q of hoopPools(e).marks) if (q.on && (!kind || q.kind === kind)) q.on = false; }

// ---------------------------------------------------------------- the pose contract's defaults; a reload's reset
export function hoopPoseDefaults() { return { hoopState: "roll", hoopRoll: 0, hoopSpin: 0, hoopTip: 0, hoopBlades: 0, hoopWobble: 0, hoopSpokesOut: 0, hoopHalf: 0, hoopT: 0 }; }
export function hoopHeading(e) { const h = e.hoopHeading; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.hoopHeading = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.hoopHeading; }
function face(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = hoopHeading(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
function turnToward(e, x, y, rate, dt) { const h = hoopHeading(e), cur = Math.atan2(h.y, h.x), want = Math.atan2(y, x); let d = ((want - cur) % TAU + TAU * 1.5) % TAU - Math.PI; d = Math.max(-rate * dt, Math.min(rate * dt, d)); face(e, Math.cos(cur + d), Math.sin(cur + d)); }
// A reload (monster-pack.ts resetPackRuntime): no move resumes. It is upright and rolling, its blades in, its spokes home and its marks
// gone. What it is stays: whole or which half, the split already made, its heading and how far it has rolled.
export function resetHoopRuntime(e) {
  if (!isHoop(e)) return e;
  const keep = { hoopHalf: e.hoopHalf === 1 || e.hoopHalf === 2 ? e.hoopHalf : 0, hoopRoll: Number.isFinite(e.hoopRoll) ? e.hoopRoll % 1e6 : 0 };
  Object.assign(e, hoopPoseDefaults(), keep); e.hoopTipAt = null; e.untargetable = false;
  if (e.hoopFx) { for (const k of Object.keys(HOOP_CAPS)) for (const q of e.hoopFx[k] || []) q.on = false; e.hoopFx.fight = 0; }
  return e;
}

// ---------------------------------------------------------------- its power
// `v`: its base { hp, damage } (HOOP.vitals); `ring`: its ground's ring (HOOP.early); game.ts's regional scaling takes it from there.
export const hoopEarly = (ring) => 1 + (HOOP.early.hp - 1) * Math.max(0, 1 - Math.max(0, Number(ring) || 0) / HOOP.early.until);
export function tuneHoop(c, v = HOOP.vitals, ring = HOOP.early.until) {
  const P = HOOP.profile, hp = Math.max(1, Math.round((Number(v?.hp) || 1) * hoopEarly(ring))), damage = Math.max(1, Math.round(Number(v?.damage) || 1));
  Object.assign(c, { hoopwarden: true, boss: false, hp, maxHp: hp, damage, baseDamage: damage, staggerResistance: P.staggerResistance, attackGap: P.attackGap, attackCooldownScale: 1, telegraphScale: 1,
    speedMultiplier: (Number(c.speedMultiplier) || 1) * P.speed, packName: P.name, aggro: false, bodyRadius: HOOP.body.hit, packAttacks: [...HOOP_MOVES] });
  if (!c.hoopState) Object.assign(c, hoopPoseDefaults());
  return c;
}
export const hoopDmg = (e, id, share = 1) => Math.max(1, Math.ceil((Number(e.damage) || 1) * (HOOP_ATTACKS[id]?.damage ?? 1) * share * (Number(e.strikeScale) || 1)));
const radiusOf = (e) => e.hoopHalf ? HOOP.body.halfHit : HOOP.body.hit;
const probeOf = (e) => e.hoopHalf ? HOOP.body.halfProbe : HOOP.body.probe;
const movesOf = (e) => { const own = e.hoopHalf ? HOOP.half.moves : HOOP_MOVES, list = Array.isArray(e.packAttacks) ? e.packAttacks.filter((id) => own.includes(id)) : null; return list && list.length ? list : own; }; // its list (e.packAttacks), never a move it does not have

// ---------------------------------------------------------------- the lane it would roll (pure; the world's `open`)
// How far it can roll from (x, y) along (ux, uy) before a wall stops it (within `max`), and which axis stops it there.
function rayFrom(w, x, y, ux, uy, max, probe, step) {
  const open = w.open || (() => true); let d = 0;
  while (d < max) { const n = d + step; if (!open(x + ux * (n + probe), y + uy * (n + probe))) break; d = n; }
  const hx = x + ux * d, hy = y + uy * d, wall = d < max;
  const bx = wall && Math.abs(ux) > .05 && !open(hx + Math.sign(ux) * (probe + step), hy), by = wall && Math.abs(uy) > .05 && !open(hx, hy + Math.sign(uy) * (probe + step));
  return { d, x: hx, y: hy, wall, bx: bx || (wall && !bx && !by && Math.abs(ux) >= Math.abs(uy)), by: by || (wall && !bx && !by && Math.abs(uy) > Math.abs(ux)), corner: bx && by };
}
function reflect(ux, uy, bx, by) { return { x: bx ? -ux : ux, y: by ? -uy : uy }; }

// ---------------------------------------------------------------- its moves
const A = (id) => HOOP_ATTACKS[id];
function hurt(e, w, n, id, opts = null) { return !!w.hurt?.(e, n, opts ? { ...opts, source: id } : { source: id }); }
function begin(e, s, w, id) {
  const p = w.player, M = A(id);
  s.attack = id; s.phase = "windup"; s.t = M.windup; s.seq = (Number(s.seq) || 0) + 1; s.state = "attack"; s.last = id; s.hitOnce = false; s.tele = null;
  s.cd = s.cd || {}; s.cd[id] = M.cooldown * (e.hoopHalf && id === "hoopRoll" ? .75 : 1);
  const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; s.data = { aim: { x: dx / m, y: dy / m }, target: { x: p.x, y: p.y } };
  START[id](e, s, w); w.moveSeen?.(e, id);
}
function toPhase(s, phase, t) { s.phase = phase; s.t = t; }
function endMove(e, s, gap) { s.attack = null; s.phase = null; s.state = "move"; s.data = null; s.tele = null; s.t = 0; s.gap = gap; e.hoopBlades = 0; e.hoopWobble = 0; if (e.hoopState === "spin") e.hoopState = "roll"; clearMarks(e, "lane"); clearMarks(e, "ring"); clearMarks(e, "shadow"); }
const START = {
  hoopRoll(e, s, w) {
    const R = HOOP.roll, d = s.data, a = d.aim; face(e, a.x, a.y);
    const one = rayFrom(w, e.x, e.y, a.x, a.y, R.max, probeOf(e), R.step); d.lane = one;
    mark(e, "lane", e.x, e.y, { ax: a.x, ay: a.y, len: one.d + radiusOf(e), w: R.width, warn: A("hoopRoll").windup, life: A("hoopRoll").windup + A("hoopRoll").active, seq: s.seq });
    if (one.wall && !one.corner) { const b = reflect(a.x, a.y, one.bx, one.by), two = rayFrom(w, one.x, one.y, b.x, b.y, R.bounce, probeOf(e), R.step); mark(e, "lane", one.x, one.y, { ax: b.x, ay: b.y, len: two.d + radiusOf(e), w: R.width, warn: A("hoopRoll").windup + one.d / R.speed, life: A("hoopRoll").windup + A("hoopRoll").active, seq: s.seq }); }
    d.ux = a.x; d.uy = a.y; d.run = 0; d.rebounds = R.rebounds; d.wall = null; d.stop = false;
  },
  hoopSpin(e, s, w) { const S = HOOP.spin; mark(e, "ring", e.x, e.y, { r: S.radius, warn: A("hoopSpin").windup, life: A("hoopSpin").windup + A("hoopSpin").active, seq: s.seq }); s.data.n = 0; e.hoopState = "spin"; },
  hoopWobble(e, s, w) { const W = HOOP.wobble, a = s.data.aim, x = e.x + a.x * W.reach, y = e.y + a.y * W.reach; face(e, a.x, a.y); s.data.at = { x, y }; e.hoopTipAt = { x: a.x, y: a.y }; mark(e, "shadow", x, y, { r: W.r, ax: a.x, ay: a.y, warn: A("hoopWobble").windup, life: A("hoopWobble").windup + W.drop + .2, seq: s.seq }); s.data.fell = false; },
  hoopSpokes(e, s, w) {
    const P = HOOP.spokes, a = s.data.aim, base = Math.atan2(a.y, a.x); s.data.aims = [];
    const side = hashSeed(`${e.id}:hoop-spokes:${s.seq}`) % 2 ? 1 : -1; for (let i = 0; i < P.count; i++) { const ang = base + Math.ceil(i / 2) * (i % 2 ? side : -side) * P.spread * 2, ux = Math.cos(ang), uy = Math.sin(ang); s.data.aims.push({ x: ux, y: uy });
      mark(e, "lane", e.x, e.y, { ax: ux, ay: uy, len: P.speed * P.out, w: P.r * .8, warn: A("hoopSpokes").windup, life: A("hoopSpokes").windup + .2, seq: s.seq }); }
    face(e, a.x, a.y);
  },
};
const RUN = {
  hoopRoll(e, s, w) {
    const R = HOOP.roll, d = s.data, p = w.player, M = A("hoopRoll");
    if (s.phase === "windup") { e.hoopWobble = Math.min(1, 1 - s.t / M.windup) * .5; if (s.t <= 0) { e.hoopWobble = 0; toPhase(s, "active", M.active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) endMove(e, s, gapOf(e)); return; }
    // active: roll the lane in substeps, rebounding off a wall once; a corner stalls it
    let left = R.speed * w.dt;
    while (left > 1e-6 && !d.stop) {
      const step = Math.min(R.step, left); left -= step;
      const open = w.open || (() => true), ahead = open(e.x + d.ux * (probeOf(e) + step), e.y + d.uy * (probeOf(e) + step));
      if (ahead && w.move(e, d.ux * step, d.uy * step)) { d.run += step; e.hoopRoll = (Number(e.hoopRoll) || 0) + step; }
      else { wallHit(e, s, w, d); if (e.hoopState === "stall") return; }
      if (!s.hitOnce && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= radiusOf(e) + R.hit) { s.hitOnce = true; if (hurt(e, w, hoopDmg(e, "hoopRoll"), "hoopRoll", { jumpable: false })) { burst(e, 1, p.x, p.y, .6, .3); w.shake?.(.1, .15); if (w.hoopParried?.()) { knockFlat(e, s, w, HOOP.parry.flat); w.say?.(HOOP.text.parried); return; } } }
      if (d.run >= R.max + R.bounce) d.stop = true;
    }
    if (e.hoopState === "stall") return;
    if (d.stop || s.t <= 0) { clearMarks(e, "lane"); toPhase(s, "recover", M.recover); }
  },
  hoopSpin(e, s, w) {
    const S = HOOP.spin, d = s.data, p = w.player, M = A("hoopSpin");
    if (s.phase === "windup") { e.hoopBlades = Math.min(1, 1 - s.t / M.windup); e.hoopSpin = (Number(e.hoopSpin) || 0) + w.dt * S.rate * e.hoopBlades * .4; if (s.t <= 0) { e.hoopBlades = 1; toPhase(s, "active", M.active); } return; }
    if (s.phase === "recover") { e.hoopBlades = Math.max(0, s.t / M.recover); e.hoopSpin = (Number(e.hoopSpin) || 0) + w.dt * S.rate * e.hoopBlades * .5; if (s.t <= 0) { e.hoopState = "roll"; endMove(e, s, gapOf(e)); } return; }
    e.hoopSpin = (Number(e.hoopSpin) || 0) + w.dt * S.rate; const at = M.active - s.t;
    while (d.n < S.ticks && at >= d.n * S.every) { d.n++; if (p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= S.radius + .25) hurt(e, w, hoopDmg(e, "hoopSpin"), "hoopSpin", { jumpable: false }); burst(e, 1, e.x, e.y, S.radius * .9, .25); }
    if (s.t <= 0) { clearMarks(e, "ring"); toPhase(s, "recover", M.recover); }
  },
  hoopWobble(e, s, w) {
    const W = HOOP.wobble, d = s.data, p = w.player, M = A("hoopWobble");
    if (s.phase === "windup") { e.hoopWobble = Math.min(1, 1 - s.t / M.windup); if (s.t <= 0) { e.hoopWobble = 0; d.k = 0; toPhase(s, "active", M.active); e.hoopState = "fall"; } return; }
    if (s.phase === "active") {
      if (!d.fell) { d.k += w.dt; e.hoopTip = Math.min(1, d.k / W.drop);
        if (d.k >= W.drop) { d.fell = true; e.hoopTip = 1; e.hoopState = "flat"; slide(e, w, d.at.x - e.x, d.at.y - e.y);
          if (p.hp > 0 && hyp(p.x - d.at.x, p.y - d.at.y) <= W.r + .2) hurt(e, w, hoopDmg(e, "hoopWobble"), "hoopWobble", { jumpable: false });
          burst(e, 0, d.at.x, d.at.y, W.r, .5); w.shake?.(.14, .22); clearMarks(e, "shadow"); }
        return; }
      if (s.t <= 0) { e.hoopState = "rise"; toPhase(s, "recover", W.rise); }
      return; }
    e.hoopTip = Math.max(0, s.t / W.rise); if (s.t <= 0) { e.hoopTip = 0; e.hoopState = "roll"; e.hoopTipAt = null; endMove(e, s, gapOf(e)); }
  },
  hoopSpokes(e, s, w) {
    const P = HOOP.spokes, d = s.data, M = A("hoopSpokes");
    if (s.phase === "windup") { if (s.t <= 0) { const F = hoopPools(e); let i = 0; for (const a of d.aims) { const q = F.spokes[i++]; if (!q) break; Object.assign(q, { on: true, x: e.x, y: e.y, ax: a.x, ay: a.y, t: 0, back: false, hitOut: false, hitBack: false, dmg: hoopDmg(e, "hoopSpokes"), seq: s.seq }); } clearMarks(e, "lane"); toPhase(s, "active", M.active); } return; }
    if (s.phase === "active") { if (s.t <= 0 || !hoopLive(e, "spokes")) toPhase(s, "recover", M.recover); return; }
    if (s.t <= 0) endMove(e, s, gapOf(e));
  },
};
const gapOf = (e) => (Number(e.attackGap) || HOOP.profile.attackGap) * (e.hoopHalf ? HOOP.half.gap / HOOP.profile.attackGap : 1);
// a short slide (the fall onto its shadow): in steps, stopping at a wall
function slide(e, w, dx, dy) { const m = hyp(dx, dy), n = Math.max(1, Math.ceil(m / .25)); for (let i = 0; i < n; i++) if (!w.move(e, dx / n, dy / n)) break; }
// it meets a wall mid-Roll: a corner stalls it; with a rebound left it turns off the wall; with none it stops (a second wall near the
// first, on the other axis, is a corner too)
function wallHit(e, s, w, d) {
  const R = HOOP.roll, open = w.open || (() => true), pr = probeOf(e) + R.step;
  let bx = Math.abs(d.ux) > .05 && !open(e.x + Math.sign(d.ux) * pr, e.y), by = Math.abs(d.uy) > .05 && !open(e.x, e.y + Math.sign(d.uy) * pr);
  if (!bx && !by) { if (Math.abs(d.ux) >= Math.abs(d.uy)) bx = true; else by = true; }
  const corner = (bx && by) || (d.wall && hyp(e.x - d.wall.x, e.y - d.wall.y) <= R.cornerReach && ((d.wall.bx && by && !bx) || (d.wall.by && bx && !by)));
  burst(e, 1, e.x + d.ux * radiusOf(e), e.y + d.uy * radiusOf(e), .6, .3); w.shake?.(.08, .12);
  if (corner) { stall(e, s, w); return; }
  if (d.rebounds > 0) { const r = reflect(d.ux, d.uy, bx, by); d.ux = r.x; d.uy = r.y; d.rebounds--; d.wall = { x: e.x, y: e.y, bx, by }; face(e, d.ux, d.uy); return; }
  d.stop = true;
}
function stall(e, s, w) { e.hoopState = "stall"; e.hoopT = HOOP.roll.stall; clearMarks(e, "lane"); s.attack = null; s.phase = null; s.state = "move"; s.data = null; s.t = 0; s.gap = 0; w.say?.(HOOP.text.stall); }
function knockFlat(e, s, w, seconds) { e.hoopState = "flat"; e.hoopTip = 1; e.hoopT = seconds; e.hoopTipAt = { ...hoopHeading(e) }; clearMarks(e); s.attack = null; s.phase = null; s.state = "move"; s.data = null; s.t = 0; s.gap = 0; burst(e, 0, e.x, e.y, 1.4, .5); }

// ---------------------------------------------------------------- the spokes in flight
function tickSpokes(e, w, F) {
  const P = HOOP.spokes, p = w.player, dt = w.dt; let out = 0;
  for (const q of F.spokes) {
    if (!q.on) continue; q.t += dt;
    if (!q.back) { q.x += q.ax * P.speed * dt; q.y += q.ay * P.speed * dt; if (q.t >= P.out || (w.open && !w.open(q.x, q.y))) { q.back = true; q.t = 0; } }
    else { const left = Math.max(1e-3, P.back - q.t), dx = e.x - q.x, dy = e.y - q.y, m = hyp(dx, dy); if (m <= .2 || q.t >= P.back || e.dead) { q.on = false; continue; } const v = Math.min(m, Math.max(P.speed * .6, m / left) * dt); q.x += dx / m * v; q.y += dy / m * v; q.ax = -dx / m; q.ay = -dy / m; }
    if (p.hp > 0 && hyp(p.x - q.x, p.y - q.y) <= P.r) { if (!q.back && !q.hitOut) { q.hitOut = true; hurt(e, w, q.dmg, "hoopSpokes", { jumpable: false }); } else if (q.back && !q.hitBack) { q.hitBack = true; hurt(e, w, q.dmg, "hoopSpokes", { jumpable: false }); } }
    if (q.on) out++;
  }
  e.hoopSpokesOut = out;
}
function tickPools(e, w, F) {
  const dt = w.dt;
  for (const q of F.marks) if (q.on) { q.t += dt; if (q.warn > 0) q.warn = Math.max(0, q.warn - dt); if (q.t >= q.life) q.on = false; }
  for (const q of F.bursts) if (q.on) { q.t += dt; if (q.t >= q.life) q.on = false; }
  tickSpokes(e, w, F);
}

// ---------------------------------------------------------------- Split Rim
// The wheel breaks in two: it becomes the first half, keeping half of what health it has left, and the second half (the game's, through
// w.spawnHoopHalf; none when the field is full, and then the first keeps all of it) takes the rest, on its other side. Each takes a side
// of her. The first carries the wheel's reward; the second pays only if it falls last (hoopFell).
function splitRim(e, s, w) {
  const S = HOOP.split, rem = Math.max(2, Math.round(Number(e.hp) || 2)), h = hoopHeading(e), px = -h.y, py = h.x;
  const at = { x: e.x - px * S.apart, y: e.y - py * S.apart }, two = w.spawnHoopHalf?.(e, at.x, at.y) || null;
  e.hoopSplit = true; e.hoopOf ||= e.id; e.hoopHalf = 1; e.bodyRadius = HOOP.body.halfHit; e.packAttacks = [...HOOP.half.moves];
  const mine = two ? Math.ceil(rem / 2) : rem; e.hp = e.maxHp = mine;
  if (two) { Object.assign(two, hoopPoseDefaults(), { hoopwarden: true, hoopHalf: 2, hoopOf: e.hoopOf, hoopSplit: true, hp: rem - mine, maxHp: rem - mine, damage: e.damage, baseDamage: e.baseDamage ?? e.damage, threatRing: e.threatRing, xpMultiplier: e.xpMultiplier,
    staggerResistance: e.staggerResistance, attackGap: e.attackGap, speedMultiplier: e.speedMultiplier, packName: e.packName, bodyRadius: HOOP.body.halfHit, packAttacks: [...HOOP.half.moves], noRewards: true, aggro: true, boss: false });
    two.hoopHeading = { x: -h.x, y: -h.y }; two.facingX = -(e.facingX || 1); const t2 = two.pack || (two.pack = {}); t2.gap = S.pause + S.stagger; t2.cd = {}; t2.seq = 0; }
  clearMarks(e); for (const q of hoopPools(e).spokes) q.on = false; e.hoopSpokesOut = 0;
  s.attack = null; s.phase = null; s.state = "move"; s.data = null; s.t = 0; s.gap = S.pause; e.hoopState = "split"; e.hoopT = S.pause; e.hoopTip = 0; e.hoopBlades = 0; e.hoopWobble = 0;
  burst(e, 2, e.x, e.y, 1.6, .7); w.shake?.(.16, .3); w.say?.(HOOP.text.split);
  return two;
}
const partnerOf = (e, w) => { if (!e.hoopHalf) return null; for (const q of w.enemies || []) if (q !== e && isHoop(q) && q.hoopOf === e.hoopOf && !q.dead && q.hp > 0) return q; return null; };

// ---------------------------------------------------------------- its frame (monster-pack.ts updatePackMonster hands it every frame)
// Everything is its own: it returns true, so the pack's own brain never moves it.
export function hoopFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const F = hoopPools(e), p = w.player; F.clock += dt; if (!e.hoopState) Object.assign(e, hoopPoseDefaults());
  tickPools(e, w, F);
  if (e.dead) { if (s.attack) endMove(e, s, 0); for (const q of F.spokes) q.on = false; clearMarks(e); e.hoopSpokesOut = 0; return true; }
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // a wheel is never staggered: its own windows are its stagger
  s.cd = s.cd || {}; for (const id in s.cd) if (s.cd[id] > 0) s.cd[id] = Math.max(0, s.cd[id] - dt);
  s.gap = Math.max(0, (Number(s.gap) || 0) - dt);
  if (!e.hoopHalf && !e.hoopSplit && e.hp > 0 && e.maxHp > 0 && e.hp <= e.maxHp * HOOP.split.at) { splitRim(e, s, w); return true; }
  const dx = p.x - e.x, dy = p.y - e.y, d = hyp(dx, dy);
  if (e.farBelow) { e.aggro = false; if (s.attack) endMove(e, s, .6); }
  else if (!e.aggro && p.hp > 0 && d <= HOOP.sight) e.aggro = true;
  // its own windows: stalled in a corner, flat (a parried Roll), the split's beat
  if (e.hoopState === "stall" || (e.hoopState === "flat" && !s.attack) || e.hoopState === "split" || (e.hoopState === "rise" && !s.attack)) {
    e.hoopT = (Number(e.hoopT) || 0) - dt;
    if (e.hoopState === "flat") e.hoopTip = 1;
    if (e.hoopState === "rise") e.hoopTip = Math.max(0, e.hoopT / HOOP.wobble.rise);
    if (e.hoopT <= 0) { if (e.hoopState === "flat") { e.hoopState = "rise"; e.hoopT = HOOP.wobble.rise; } else { e.hoopState = "roll"; e.hoopTip = 0; e.hoopTipAt = null; s.gap = Math.max(s.gap, .35); } }
    return true; }
  if (s.attack) { s.t -= dt; F.fight += dt; RUN[s.attack]?.(e, s, w); return true; }
  if (!e.aggro) { const a = ((hashSeed(e.id) % 628) / 100 + F.clock * .25) % TAU; const vx = Math.cos(a) * HOOP.roam.idle * dt, vy = Math.sin(a * .7) * HOOP.roam.idle * dt; if (w.move(e, vx, vy)) { e.hoopRoll += hyp(vx, vy); face(e, vx, vy); } return true; }
  F.fight += dt;
  // between moves: round her at its distance (a half takes its side of her: the pincer)
  const R = HOOP.roam, speed = R.speed * (Number(e.speedMultiplier) || 1) * (e.hoopHalf ? HOOP.half.speed : 1) * dt;
  let tx = p.x, ty = p.y;
  if (e.hoopHalf) { const o = partnerOf(e, w), mx = o ? (e.x + o.x) / 2 : e.x, my = o ? (e.y + o.y) / 2 : e.y, bx = p.x - mx, by = p.y - my, bm = hyp(bx, by) || 1, side = e.hoopHalf === 1 ? 1 : -1;
    tx = p.x - by / bm * R.side * side; ty = p.y + bx / bm * R.side * side; }
  else if (d < R.near) { tx = e.x - dx; ty = e.y - dy; }
  else if (d <= R.far) { const side = hashSeed(`${e.id}:hoop-orbit`) % 2 ? 1 : -1; tx = e.x - dy / (d || 1) * side * 2; ty = e.y + dx / (d || 1) * side * 2; }
  const mx = tx - e.x, my = ty - e.y, mm = hyp(mx, my);
  if (mm > .2) { turnToward(e, mx, my, R.turn, dt); const h = hoopHeading(e); if (w.move(e, h.x * speed, h.y * speed)) e.hoopRoll = (Number(e.hoopRoll) || 0) + speed; else face(e, -h.y, h.x); }
  if (s.gap > 0 || p.hp <= 0) return true;
  const ready = movesOf(e).filter((id) => !(s.cd[id] > 0) && d >= A(id).range[0] && d <= A(id).range[1] && (id !== "hoopSpokes" || !hoopLive(e, "spokes")));
  if (!ready.length) return true;
  const pool2 = ready.length > 1 ? ready.filter((id) => id !== s.last) : ready, id = pool2[hashSeed(`${e.id}:hoop-pick:${s.seq || 0}`) % pool2.length];
  begin(e, s, w, id);
  return true;
}
// its damage windows (game.ts landHit through hoopLandHit): flat, every blow × wobble.windowMult (its hub eye up); stalled × roll.stallMult
export function hoopWindowMult(e) { return !isHoop(e) || e.dead ? 1 : e.hoopState === "flat" ? HOOP.wobble.windowMult : e.hoopState === "stall" ? HOOP.roll.stallMult : 1; }
export const hoopWindowExtra = (e, actual) => { const k = hoopWindowMult(e); return k > 1 && actual > 0 ? Math.round(actual * (k - 1)) : 0; };

// ---------------------------------------------------------------- the spawner (lightweight, pinned per section)
const NEIGH = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);
// The Hoopwarden a section first seen at version `V` holds (none or one), deterministic per seed and section. `machine`: machine ground
// (iron-croc.ts ironMachineGround; game.ts hands it). Never in a town, far domain, great building, keep, Pentagon, underwater or the
// sky, nor beside another lesser beast, the Foundry Bailiffs or a lemur troupe.
export function hoopSpawns(map, seed, rx, ry, V = 0, machine = false) {
  const T = HOOP_SPAWN;
  if (V !== T.version || !map || Math.abs(rx) + Math.abs(ry) < T.minDepth) return [];
  if (map.settlement || map.hamlet || map.farDomain || map.canopy || map.greatBuilding || map.building || map.keep || map.pentagon || map.underwater || map.skyland || map.seedRealm) return [];
  if (!machine && !T.biomes.includes(map.landscape?.biome)) return [];
  if ((map.enemySpawns || []).some((q) => LESSER_BEASTS.includes(q.kind) || q.bruiser || q.lemurTroupe || q.kind === HOOP_KIND)) return [];
  const key = `${seed}:${T.key}:v${T.version}:${rx}:${ry}`; if (hashSeed(key) % 1000 >= (machine ? T.machinePerThousand : T.perThousand)) return [];
  const width = 32, tiles = map.tiles || [], busy = [...(map.objects || []), ...(map.enemySpawns || [])];
  const ok = (x, y) => { const t = tiles[y * width + x]; if (!t || t.structure || t.buildingId || t.canopy || t.environment || t.hazard || t.stair || t.door) return false; const g = crocGround(t); return g === "soft" || g === "rock"; };
  const region = new Int16Array(width * width).fill(-1), sizes = [], stack = [];
  for (let i = 0; i < width * width; i++) { if (region[i] >= 0 || !ok(i % width, (i / width) | 0)) continue; const id = sizes.length; let n = 0; region[i] = id; stack.push(i);
    while (stack.length) { const j = stack.pop(), x = j % width, y = (j / width) | 0; n++;
      for (const [ex, ey] of NEIGH) { const nx = x + ex, ny = y + ey, k = ny * width + nx; if (nx < 0 || ny < 0 || nx >= width || ny >= width || region[k] >= 0 || !ok(nx, ny)) continue; const a = tiles[j], b = tiles[k]; if ((Number(a?.elev) || 0) !== (Number(b?.elev) || 0)) continue; region[k] = id; stack.push(k); } }
    sizes.push(n); }
  const spots = [];
  for (const t of tiles) { if (!t || !(sizes[region[t.y * width + t.x]] >= T.room)) continue; if (t.x < T.fromEdge || t.y < T.fromEdge || t.x > width - 1 - T.fromEdge || t.y > width - 1 - T.fromEdge) continue;
    let fine = true; for (let qy = -T.pad; qy <= T.pad && fine; qy++) for (let qx = -T.pad; qx <= T.pad && fine; qx++) { const q = tiles[(t.y + qy) * width + t.x + qx]; fine = !!q && ok(t.x + qx, t.y + qy) && (Number(q.elev) || 0) === (Number(t.elev) || 0); }
    if (fine && busy.every((o) => hyp(o.x - t.x, o.y - t.y) >= T.clearOf)) spots.push(t); }
  if (!spots.length) return [];
  spots.sort((a, b) => hashSeed(`${key}:${a.x}:${a.y}`) - hashSeed(`${key}:${b.x}:${b.y}`) || a.y - b.y || a.x - b.x);
  const t = spots[0]; return [{ id: `${key}:0`, kind: HOOP_KIND, x: t.x, y: t.y, hoopwarden: true, boss: false }];
}

// ---------------------------------------------------------------- the save record
// save.hoops (additive at schema 14, normalised in freshSave and migrateSave; unknown fields kept): { v: 1, slain: [spawn ids] } — the
// fallen, so none is laid again however its ground is reloaded (it pays once). At most `keep`, the newest last.
export const HOOP_SAVE = Object.freeze({ keep: 400 });
export function ensureHoopState(save) {
  if (!save || typeof save !== "object") return null;
  const raw = save.hoops && typeof save.hoops === "object" && !Array.isArray(save.hoops) ? save.hoops : {};
  const slain = Array.isArray(raw.slain) ? [...new Set(raw.slain.filter((q) => typeof q === "string" && q && q.length <= 240))].slice(-HOOP_SAVE.keep) : [];
  save.hoops = { ...raw, v: 1, slain };
  return save.hoops;
}
export function noteHoopSlain(save, id) { const S = ensureHoopState(save); if (!S || typeof id !== "string" || !id || S.slain.includes(id)) return false; S.slain.push(id); if (S.slain.length > HOOP_SAVE.keep) S.slain.splice(0, S.slain.length - HOOP_SAVE.keep); return true; }
export const hoopSlainBefore = (save, id) => Array.isArray(save?.hoops?.slain) && save.hoops.slain.includes(id);

// ---------------------------------------------------------------- the game's hooks (game.ts calls only these, each one line)
// The pack world's entries (game.ts packWorld spreads them in): the second half's birth (`make(kind, x, y)`: a combatant, made as the
// game makes one; at most `cap` creatures in the field) and whether a blow just landed was parried by the Aegis.
export function hoopWorld(game, make, cap = 32) {
  const k = game._hoopWorld || (game._hoopWorld = {
    spawnHoopHalf(owner, x, y) {
      const list = game.enemies || []; if (list.length >= cap || list.some((q) => isHoop(q) && q.hoopHalf === 2 && q.hoopOf === (owner.hoopOf || owner.id))) return null;
      const c = make(HOOP_KIND, x, y); if (!c) return null; c.id = `${owner.hoopOf || owner.id}:half`; list.push(c); return c;
    },
    hoopParried() { return typeof game.parryWard === "function" && game.parryWard(); },
  });
  return k;
}
// A foe falls (game.ts defeatEnemy, before any reward): a half whose partner still stands pays nothing, and hands its reward to the partner.
export function hoopFell(game, e) {
  if (!isHoop(e) || !e.hoopHalf || e.rewarded) return;
  for (const q of game.enemies || []) if (q !== e && isHoop(q) && q.hoopOf === e.hoopOf && !q.dead && q.hp > 0) { if (!e.noRewards) { q.noRewards = false; e.noRewards = true; } return; }
}
// The Hoopwarden falls for good (game.ts defeatEnemy, the paying one): its spokes and marks go and it is noted (save.hoops), so its
// ground never lays it again.
export function hoopSlain(game, e) {
  if (!isHoop(e)) return false;
  const F = e.hoopFx; if (F) for (const k of Object.keys(HOOP_CAPS)) for (const q of F[k] || []) q.on = false; e.hoopSpokesOut = 0;
  const id = typeof e.hoopOf === "string" ? e.hoopOf : typeof e.id === "string" ? e.id : null;
  return id ? noteHoopSlain(game.save, id) : false;
}
// A blow lands on it (game.ts landHit, after its damage): in its window the blow takes its extra.
export function hoopLandHit(game, e, actual) {
  if (!isHoop(e) || e.dead) return 0; const extra = hoopWindowExtra(e, actual); if (extra > 0) e.hp = Math.max(0, e.hp - extra);
  e.aggro = true; if (e.hp <= 0 && !e.dead) { e.dead = true; game.defeatEnemy?.(e); }
  return extra;
}
// Exact resume (game.ts loadArea, the area's snapshot): a second half saved standing comes back as it was, while its wheel's spawn is
// in the field (alive or fallen); one at most a wheel.
export function hoopRestore(game, saved, prepare) {
  for (const q of saved || []) {
    if (!isHoop(q) || q.hoopHalf !== 2 || q.dead || !(q.hp > 0) || typeof q.hoopOf !== "string") continue;
    if ((game.enemies || []).some((e) => e.id === q.id) || !(game.enemies || []).some((e) => e.id === q.hoopOf)) continue;
    const r = { ...q, ai: { ...(q.ai || {}) } }; prepare?.(r); game.enemies.push(r);
  }
}
