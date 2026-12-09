// The King Cobra (Tim, 2026-12-05): a roaming world beast (world-beasts.ts WORLD_BEASTS.kingCobra, listed last) built as the Machine
// Queen is. A very long grey snake with black spots and a broad hood, it slithers along the ground in S-curves and rears up, hood flared,
// for many of its moves. This module holds its numbers (COBRA), its moves (COBRA_ATTACKS, spread into monster-pack.ts ATTACK_MODULES),
// their START / RUN entries, its pools and their physics, its body (the trail its long body follows), the venom it leaves in the
// Wayfarer, the hypnosis, the husks and its Echo's numbers. Game-side pieces (the venom's ticks, the hypnotised walk, hiding a swallowed
// Wayfarer, the Echo's husks) live in king-cobra-hooks.ts.
//
// Its nine moves (numbered as Tim listed them; every one telegraphed):
//   1 cobraSwallow  Swallow: it rears, the lane before it marked, and lunges. Caught, the Wayfarer is swallowed whole: hidden, unable to
//                   act, hurt every few beats while the Cobra heals; then expelled from the tail end and knocked down.
//   2 cobraCoil     Coil: a ring marked round the Wayfarer (followed until it locks); caught, its body wraps round her and squeezes.
//   3 cobraFeast    It lunges at an ordinary creature near it, bites it and swallows it: the creature is gone (it pays the Wayfarer
//                   nothing) and the Cobra heals a little. A bounded scan; never a boss, world beast, ally, mount or quest creature.
//   4 cobraSpit     Venom Spit: a glob along a marked lane; where it lands it leaves a small puddle of venom for a few seconds.
//   5 cobraBite     Venom Bite: a short lunging bite that leaves heavy venom (COBRA.venom): ticks of a share of maximum health.
//   6 cobraHypno    Hypnosis: it rises, hood flared, its gaze marked as a cone. Caught in it, the Wayfarer cannot attack and walks to
//                   it on her own; mashing attack or dodge shortens the spell, but she walks until it ends.
//   7 (shed)        Shed Skin: when struck, now and then (COBRA.shed, a chance with a cooldown) it sheds its skin instead of taking the
//                   blow, leaves the husk and slides away. A husk lingers: walking onto it slows the Wayfarer at once, then freezes her.
//   8 cobraFlurry   Rapid Strike: it rears back with the hood up, then bites up to six times in a fast flurry, each bite marked.
//   9 cobraRecoil   Retreating Bite: struck, it may dart back away from the Wayfarer, biting as it goes: fang marks hang in the air.
//
// Bounded for the phone (COBRA.caps): every pool is allocated once on the beast (e.cobraFx); nothing is allocated per frame. Every choice
// is hashed from stable ids (its id, its move count, its hit count): no Math.random. A reload resumes no move (resetCobraRuntime): a
// swallowed or coiled Wayfarer is let go on its next frame (the grab's guard), the hypnosis is not saved; the venom is (save.kingCobra).
//
// The pose contract the art reads (never timing):
//   e.cobraPose: null | "rear" | "lunge" | "swallow" | "coilWind" | "coil" | "feastWind" | "feast" | "spitWind" | "spit" | "biteWind" |
//     "bite" | "hypnoWind" | "hypno" | "flurryWind" | "flurry" | "recoil" | "shed" | "expel" | "recover";
//   e.cobraRear (0 on the ground .. 1 reared up), e.cobraHood (0 folded .. 1 flared), e.cobraBulge (0 none, 1 the Wayfarer, 2 a creature),
//   e.cobraGulp (0 .. 1: the bulge's place from head to tail), e.cobraCoilAt ({ x, y } or null: what it coils round), e.cobraInside
//   (true while the Wayfarer is inside), e.cobraHeading { x, y }, e.cobraFx (the pools and the body's trail).
import { hashSeed } from "./random.js?v=r1212-c8cec44ef378";
import { THRALL_NEVER } from "./machine-thralls.js?v=r1212-c8cec44ef378";

const TAU = Math.PI * 2;
export const COBRA_KIND = "kingCobra";
// Its vitals against the Wayfarer: the profile shape of a world beast's row (world-beasts.ts beastProfileVitals). At the Machine Queen's
// level: a little less health (hitsToKill 70, against her 76: it heals, swallowing), blows at the dragons' share (.24).
export const COBRA_PROFILE = { name: "The King Cobra", hitsToKill: 70, hpPerLevel: 32, damageShare: .24, speed: 1.15, attackGap: .2, staggerResistance: .96 };
export const COBRA = {
  version: 1,
  turn: 4.2, /* radians a second its head turns toward the Wayfarer between moves */
  caps: { globs: 3, puddles: 4, fangs: 6, husks: 4, bursts: 10 },
  // Its long body: `points` points `spacing` tiles apart trail behind its head along the way it went (so the body follows the head's own
  // path); the head weaves `weave` tiles side to side every `wave` tiles travelled (the S-curve). `radius`: its girth (tiles), thickest at
  // `thick` of the way down; the hood spreads to `hood` × the neck's width at its widest (a narrow spade: Tim, 2026-12-05), opening and
  // folding at `hoodEase` (about 0.35 s to spread) while the column rises and lowers at `ease`.
  // Smaller (Tim, 2026-12-05: "a little bit too big, bring him down a little"): spacing .3 → .25 (9 → 7.5 tiles long), weave .28 → .26,
  // wave 2.4 → 2.7 (under three curves along it, a long lazy S), with MONSTER_PACK.kingCobra's scale 1.45 → 1.2 (girth, head and hood 17% smaller in both views); the reaches with it.
  body: { points: 30, spacing: .25, weave: .26, wave: 2.7, radius: .26, thick: .3, hood: 2.4, rearHeight: 1.9, ease: 5, hoodEase: 8 },
  // 1. Swallow: a lane `reach` long and `width` wide marked through the windup; the lunge takes `lunge` s. Caught, the Wayfarer is inside
  // `inside` s: a bite of `1 / ticks` of the move's damage every `inside / ticks` s, the Cobra healing `heal` of its maximum health each
  // time; the bulge runs head to tail; then she is expelled past the tail end (`expel` tiles beyond it) and knocked down `knock` s. The
  // hold's own clock is `inside + guard` s (the backstop). A whiff costs it `whiff` s more recovery.
  // Mashed out (Tim, 2026-12-05: "mash out, not dodge out"): once swallowed, a dodge no longer slips it; each attack or dodge press takes
  // `mash` s off the time left inside, down to `floor` s (as the hypnosis). Fewer bites land the sooner she is out.
  swallow: { reach: 3.9, width: .9, lunge: .28, inside: 3.2, ticks: 4, heal: .012, expel: .9, knock: .9, guard: .6, whiff: .7, mash: .25, floor: .5 },
  // 2. Coil: a ring of `r` round the Wayfarer, followed until `lockAt` s before it closes. Caught, `squeezes` squeezes `every` s apart,
  // each `share` of the move's damage; then it lets go and she is pushed `push` tiles off. The hold lasts `hold` s (the first squeeze at
  // `first`, the last at `first + 3 × every`); each attack or dodge press takes `mash` s off what is left, down to `floor` s.
  coil: { r: 1.2, lockAt: .25, follow: 3.5, squeezes: 4, every: .55, share: .3, push: 1.6, first: .35, hold: 2.35, mash: .2, floor: .45 },
  // 3. The feast: an ordinary creature within `reach` tiles (looking at no more than `scan` creatures, nearest first), no bigger than
  // `maxShare` of the Cobra's own health; a lunge of `lunge` s. A creature caught is swallowed (no reward: it pays the Wayfarer nothing)
  // and the Cobra heals `heal` of its maximum health; the bulge runs down its body for `digest` s. A Wayfarer in the lane is bitten.
  feast: { reach: 6.5, scan: 24, maxShare: .25, lunge: .3, width: .8, heal: .03, digest: 2.2, gap: 14, first: 6 },
  // 4. Venom Spit: a glob along a lane at `speed`, at most `range` tiles; where it stops it leaves a puddle of `puddle.r` for `puddle.life`
  // s (a burn every `puddle.tick` s, `puddle.share` of the move's damage; jumpable).
  spit: { speed: 9, range: 9, r: .4, width: .8, puddle: { r: .9, life: 4.5, tick: .6, share: .18 } },
  // 5. Venom Bite: a lane `reach` long, `width` wide; the bite lands the move's damage and the venom (COBRA.venom).
  bite: { reach: 2.3, width: .8, lunge: .2 },
  // 6. Hypnosis: the gaze reaches `range` tiles in a cone of `arc` degrees (marked the whole windup). Caught (no dodge, no ward), the
  // Wayfarer walks toward it at `walk` of her pace for `seconds` s, standing still once within `stop` tiles of its body; every attack or
  // dodge pressed takes `mash` s off what is left, down to `floor` s. It ends early if the Cobra dies or she falls. Never two at once:
  // `gap` s at least between spells.
  hypno: { range: 7.5, arc: 70, seconds: 3.4, walk: .6, stop: 1.25, mash: .3, floor: .4, gap: 16 },
  // 7. Shed Skin: struck, `chance` % (hashed per hit) to shed instead (the blow's damage given back), at most once every `cooldown` s;
  // it slides `slide` tiles away in `time` s. The husk lies `life` s; on it the Wayfarer is slowed to `slow` at once, and after `freezeAfter`
  // s on it frozen for `freeze` s (the husk is spent then). At most COBRA.caps.husks husks (the oldest gives way).
  shed: { chance: 30, cooldown: 12, slide: 3.4, time: .35, husk: { life: 10, r: .85, slow: .45, slowFor: .4, freezeAfter: .8, freeze: 1.4 } },
  // 8. Rapid Strike: `bites` bites `every` s apart after the windup, each `reach` before its head, `r` round, `share` of the move's damage;
  // each bite's spot is marked from the bite before (the first through the windup); the head turns at most `track` radians a bite.
  flurry: { bites: 6, every: .17, reach: 1.7, r: .75, share: .3, lurch: .14, track: .35, firstWarn: .5 },
  // 9. Retreating Bite: struck while between moves, `chance` % (hashed) at most once every `gap` s: it darts `dist` tiles back in `time`
  // s; fang marks hang where it bit (two parallel streaks `len` long), live after `arm` s, for `life` s, a single bite of `share`.
  recoil: { chance: 45, gap: 6, dist: 3, time: .32, len: 1.3, apart: .32, r: .3, arm: .12, life: 1.1, share: .6 },
  text: {
    swallow: "Its jaws close over you and you are swallowed whole!",
    expel: "The Cobra heaves, and you are spat out of its tail end into the dirt.",
    coil: "Its body loops round you and squeezes!",
    hypno: "Its hood spreads and its eyes hold yours. You cannot look away; your feet carry you to it.",
    hypnoEnd: "You blink, and your feet are your own again.",
    shed: "Its skin splits and it slides out of it, leaving the husk behind.",
    freeze: "The dry husk crackles round your legs and locks them fast!",
    venom: "Venom burns in the bite!",
    venomGone: "The venom has run its course.",
    feast: "The Cobra snatches up a creature and swallows it whole.",
  },
};
// The venom (Tim, 2026-12-05: "5% of max health per tick, 8 ticks over 8 seconds ... it CAN kill"). A bite doses `ticks` ticks, one every
// `every` s, each `perTick` of her maximum health (paid in whole points, the rest carried): 8 × 5% = 40% in all over 8 s. A bite while the
// venom runs refills it to `ticks` (it never stacks past one dose). `floor`: the health a tick leaves her at least; 0, so the venom can kill
// (it was 1 until Tim's change). Potions do not cure it; only time does, or a fall (game.ts: it ends with her death).
export const COBRA_VENOM = { ticks: 8, every: 1, perTick: .05, floor: 0,
  icon: { fang: "#f4f1e8", venom: "#7dd34a", rim: "#1f3a10", track: "rgba(14,30,8,.55)", size: .3, lift: 1.95 } };
// Its Echo, the Shed Husk (echoes.ts ECHOES.kingCobra): when the Wayfarer is hurt, `chance` % (hashed per hurt) that she takes nothing and a
// husk falls off her instead, at most once every `cooldown` s. The husk lies `life` s, `r` round; a foe touching it gains a freeze touch
// (the Great Sweep's freeze meter, great-sweep.ts SWEEP_FREEZE: an ordinary foe freezes at one, bosses and world beasts need several),
// one touch per foe every `retouch` s. At most `max` husks (the oldest gives way).
export const COBRA_ECHO = { chance: 35, cooldown: 6 /* Tim, 2026-12-05: was 9 */, life: 8, r: .8, retouch: 1.5, max: 4 };
// The moves (spread into monster-pack.ts ATTACK_MODULES). Times are seconds; `damage` multiplies its damage. The big hits (the Swallow,
// the Coil, the full Rapid Strike, the Venom Bite) take a third of a strong build's health or more; the rest chip.
export const COBRA_ATTACKS = {
  cobraSwallow: { id: "cobraSwallow", name: "Swallow", range: [1, 4.1], cooldown: 11, windup: .85, active: 4.6, recover: .8, damage: 1.68, tags: ["grab", "melee"], text: "It rears, hood flared, a lane marked before it, and lunges with its jaws wide. Dodge through it. Caught, you are swallowed whole and spat out of its tail end." },
  cobraCoil: { id: "cobraCoil", name: "Coil", range: [0, 2.9], cooldown: 10, windup: .8, active: 3, recover: .7, damage: 1.3, tags: ["grab", "melee"], text: "Its body sweeps round in a ring marked about you. Get out of the ring before it closes, or it squeezes you." },
  cobraFeast: { id: "cobraFeast", name: "Feast", range: [0, 30], cooldown: 14, windup: .6, active: .6, recover: .6, damage: .7, tags: ["melee"], text: "It turns on a creature near it, lunges and swallows it whole, and is the stronger for it. Do not stand between them." },
  cobraSpit: { id: "cobraSpit", name: "Venom Spit", range: [2.5, 9], cooldown: 6, windup: .6, active: .5, recover: .5, damage: .5, tags: ["ranged", "ground"], text: "It rears and spits a glob of venom along the marked lane; a puddle of venom lies where it lands." },
  cobraBite: { id: "cobraBite", name: "Venom Bite", range: [0, 2.5], cooldown: 7, windup: .55, active: .3, recover: .55, damage: 1, tags: ["melee"], text: "It draws its head back and bites along the marked lane. The venom burns on for eight seconds after." },
  cobraHypno: { id: "cobraHypno", name: "Hypnosis", range: [2, 7.5], cooldown: 16, windup: 1.1, active: .4, recover: .7, damage: 0, tags: ["gaze"], text: "It rises, hood spreading, its gaze marked before it. Meet it and you walk to it, unable to strike. Roll out of the cone." },
  cobraFlurry: { id: "cobraFlurry", name: "Rapid Strike", range: [0, 2.7], cooldown: 9, windup: .75, active: 1.3, recover: .8, damage: 1, tags: ["melee"], text: "It rears back with its hood up, then strikes six times as fast as you can see, each bite marked. Back away, or roll out to its side." },
  cobraRecoil: { id: "cobraRecoil", name: "Retreating Bite", range: [0, 2.9], cooldown: 6, windup: .12, active: .45, recover: .45, damage: 1, tags: ["melee", "evade"], text: "Struck, it darts back away from you, biting as it goes: its fang marks hang in the air a moment. Do not chase into them." },
};
export const COBRA_MOVES = Object.keys(COBRA_ATTACKS);
// The moves the shared brain picks from (the Retreating Bite is its answer to being struck, never picked).
export const COBRA_PICKED = COBRA_MOVES.filter((id) => id !== "cobraRecoil");

// ---------------------------------------------------------------- the shared helpers monster-pack.ts hands over
let K = null;
export function installCobraKit(kit) { K = kit; }
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const wrapAngle = (a) => ((a % TAU) + TAU * 1.5) % TAU - Math.PI;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
export const isCobra = (e) => e?.kind === COBRA_KIND;
export function cobraHeading(e) { const h = e.cobraHeading; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.cobraHeading = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.cobraHeading; }
function face(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = cobraHeading(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
function turnToward(e, x, y, rate, dt) { const h = cobraHeading(e), cur = Math.atan2(h.y, h.x), diff = wrapAngle(Math.atan2(y - e.y, x - e.x) - cur), a = cur + Math.max(-rate * dt, Math.min(rate * dt, diff)); face(e, Math.cos(a), Math.sin(a)); }
const dmg = (e, id, share = 1) => Math.max(1, Math.ceil(K.damageOf(e, id) * share));
const solid = (w, x, y) => !!w.tileOpen && !w.tileOpen(x + .5, y + .5);
const open = (w, x, y) => !w.open || w.open(x, y);
const A_ = (id) => COBRA_ATTACKS[id];
function hit(e, w, n, id, opts = null) { return !!w.hurt(e, n, opts ? { ...opts, source: id } : { source: id }); }
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l)), dx = px - (ax + vx * t), dy = py - (ay + vy * t); return hyp(dx, dy); }
function laneDist(px, py, x, y, ux, uy, len) { const along = (px - x) * ux + (py - y) * uy; if (along < -.3 || along > len + .3) return Infinity; return Math.abs((px - x) * -uy + (py - y) * ux); }
function lurch(e, w, ux, uy, dist) { const n = Math.max(1, Math.ceil(dist / .25)); for (let i = 0; i < n; i++) if (!w.move(e, ux * dist / n, uy * dist / n)) return false; return true; }

// ---------------------------------------------------------------- the pools and the body (one allocation, on first sight)
function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
export function cobraPools(e) {
  if (e.cobraFx && e.cobraFx.v === COBRA.version) return e.cobraFx;
  const C = COBRA.caps, B = COBRA.body;
  const fx = {
    v: COBRA.version, hits: 0, shedAt: -1e9, recoilAt: -1e9, hypnoAt: -1e9, feastAt: -1e9, lastHp: NaN, clock: 0, travel: 0, digest: 0,
    // its body: a ring of points (x, y) the head has passed, newest at `head`; `n` of them laid so far
    trail: new Float32Array(B.points * 2), head: 0, n: 0,
    // a venom glob in flight along its lane
    globs: pool(C.globs, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, left: 0, r: 0, dmg: 0, puddle: 0 })),
    // a venom puddle where a glob came down
    puddles: pool(C.puddles, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, life: 0, dmg: 0, tick: 0 })),
    // a fang mark hanging in the air: its two ends, age, life, blow, spent
    fangs: pool(C.fangs, () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, t: 0, life: 0, r: 0, dmg: 0, spent: false })),
    // a shed husk: where, which way it lies, age, life, and how long the Wayfarer has stood on it
    husks: pool(C.husks, () => ({ on: false, x: 0, y: 0, ax: 1, ay: 0, t: 0, life: 0, r: 0, stood: 0 })),
    // drawn only: 0 an impact, 1 a venom splash, 2 a bite, 3 shed scales, 4 a gulp
    bursts: pool(C.bursts, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, total: 0, kind: 0 })),
  };
  e.cobraFx = fx; layTrail(e, fx); return fx;
}
function take(list) { for (let i = 0; i < list.length; i++) if (!list[i].on) return list[i]; return null; }
function oldest(list) { let q = list[0]; for (const z of list) if (z.t / (z.life || 1) > q.t / (q.life || 1)) q = z; return q; }
export function cobraLive(e, kind) {
  const F = e?.cobraFx; if (!F) return 0; const L = F[kind]; if (!L || !Array.isArray(L)) return 0;
  let n = 0; for (let i = 0; i < L.length; i++) if (L[i].on) n++; return n;
}
export function clearCobraPools(e) { const F = e.cobraFx; if (!F) return; for (const k of ["globs", "puddles", "fangs", "husks", "bursts"]) for (const q of F[k]) q.on = false; }
// The body laid out behind the head in its S-curves, as if it had just slithered there (first sight, a jump, and a reload).
function layTrail(e, F) { const h = cobraHeading(e), B = COBRA.body, T = F.trail;
  for (let i = 0; i < B.points; i++) { const j = (B.points - i) % B.points, w = Math.sin(-i * B.spacing / B.wave * TAU) * B.weave * Math.min(1, i / 3); T[j * 2] = e.x - h.x * B.spacing * i - h.y * w; T[j * 2 + 1] = e.y - h.y * B.spacing * i + h.x * w; }
  F.head = 0; F.n = B.points; F.travel = 0; }
// The i-th point of its body from the head (0) toward the tail (points - 1), into `out`.
export function cobraBodyPoint(e, i, out) {
  const F = cobraPools(e), N = COBRA.body.points, k = Math.max(0, Math.min(N - 1, i | 0)), j = ((F.head - k) % N + N) % N;
  if (k === 0) { out.x = e.x; out.y = e.y; return out; }
  out.x = F.trail[j * 2]; out.y = F.trail[j * 2 + 1]; return out;
}
// A point a share `u` (0 head .. 1 tail) down its body, between the trail's points.
export function cobraBodyAt(e, u, out) {
  const N = COBRA.body.points - 1, f = Math.max(0, Math.min(1, u)) * N, i = Math.floor(f), k = f - i, a = cobraBodyPoint(e, i, P1), ax = a.x, ay = a.y, b = cobraBodyPoint(e, Math.min(N, i + 1), P1);
  out.x = ax + (b.x - ax) * k; out.y = ay + (b.y - ay) * k; return out;
}
const P1 = { x: 0, y: 0 }, P2 = { x: 0, y: 0 };
// The head moved: when it has gone `spacing` past the last point, a new point (with the S-curve's weave across its way) goes down.
function stepTrail(e, F) {
  const B = COBRA.body, N = B.points, T = F.trail, j = F.head, lx = T[j * 2], ly = T[j * 2 + 1], dx = e.x - lx, dy = e.y - ly, d = hyp(dx, dy);
  if (d > B.spacing * 6) { layTrail(e, F); return; } // a jump (a slide, a reload, the arena's reset): laid out again
  if (d < B.spacing) return;
  F.travel += d; const ux = dx / d, uy = dy / d, w = Math.sin(F.travel / B.wave * TAU) * B.weave * (e.cobraRear > .5 ? .3 : 1);
  const h = (j + 1) % N; T[h * 2] = e.x - uy * w; T[h * 2 + 1] = e.y + ux * w; F.head = h;
}
// The pose contract's resting values.
export const cobraPoseDefaults = () => ({ cobraPose: null, cobraRear: 0, cobraHood: 0, cobraRearTo: 0, cobraHoodTo: 0, cobraBulge: 0, cobraGulp: 0, cobraCoilAt: null, cobraInside: false, cobraGrabLeft: 0, cobraGrabTotal: 0, cobraMash: 0 });
// A reload: no move or hazard resumes mid-way (its pools cleared, its body laid out again); its heading is kept. Whatever it held is let
// go on its next frame (cobraFrame: the grab's guard).
export function resetCobraRuntime(e) { Object.assign(e, cobraPoseDefaults()); clearCobraPools(e); if (e.cobraFx) { layTrail(e, e.cobraFx); e.cobraFx.lastHp = NaN; e.cobraFx.digest = 0; } e.untargetable = false; delete e.cobraPreyId; return e; }
function burst(e, x, y, r, kind, total = .45) { const q = take(cobraPools(e).bursts); if (!q) return; q.on = true; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; q.kind = kind; }
function globAt(e, x, y, ux, uy, len, n) { const S = COBRA.spit, q = take(cobraPools(e).globs); if (!q) return false; q.on = true; q.x = x; q.y = y; q.vx = ux * S.speed; q.vy = uy * S.speed; q.left = len / S.speed; q.r = S.r; q.dmg = n; q.puddle = Math.max(1, Math.ceil(n * S.puddle.share)); return true; }
function puddleAt(e, x, y, n) { const P = COBRA.spit.puddle, F = cobraPools(e); const q = take(F.puddles) || oldest(F.puddles); q.on = true; q.x = x; q.y = y; q.r = P.r; q.t = 0; q.life = P.life; q.dmg = n; q.tick = 0; }
function fangAt(e, x0, y0, x1, y1, n) { const R = COBRA.recoil, q = take(cobraPools(e).fangs); if (!q) return false; q.on = true; q.x0 = x0; q.y0 = y0; q.x1 = x1; q.y1 = y1; q.t = 0; q.life = R.life + R.arm; q.r = R.r; q.dmg = n; q.spent = false; return true; }
export function huskAt(e, x, y, ax, ay) { const H = COBRA.shed.husk, F = cobraPools(e); const q = take(F.husks) || oldest(F.husks); q.on = true; q.x = x; q.y = y; const m = hyp(ax, ay) || 1; q.ax = ax / m; q.ay = ay / m; q.t = 0; q.life = H.life; q.r = H.r; q.stood = 0; return q; }

// ---------------------------------------------------------------- every frame: the pools
function tickPools(e, w) {
  const F = cobraPools(e), dt = w.dt, p = w.player;
  for (const q of F.globs) { if (!q.on) continue; q.left -= dt; q.x += q.vx * dt; q.y += q.vy * dt;
    if (hyp(p.x - q.x, p.y - q.y) <= q.r + .25) { q.on = false; hit(e, w, q.dmg, "cobraSpit"); burst(e, q.x, q.y, .7, 1, .4); puddleAt(e, q.x, q.y, q.puddle); continue; }
    if (q.left <= 0 || solid(w, q.x, q.y)) { q.on = false; burst(e, q.x, q.y, .7, 1, .4); if (!solid(w, q.x, q.y)) puddleAt(e, q.x, q.y, q.puddle); } }
  for (const q of F.puddles) { if (!q.on) continue; q.t += dt; q.tick -= dt; if (q.t >= q.life) { q.on = false; continue; }
    if (q.tick <= 0 && hyp(p.x - q.x, p.y - q.y) <= q.r) { q.tick = COBRA.spit.puddle.tick; hit(e, w, q.dmg, "cobraSpitPuddle", { jumpable: true }); } }
  for (const q of F.fangs) { if (!q.on) continue; q.t += dt; if (q.t >= q.life) { q.on = false; continue; }
    if (!q.spent && q.t >= COBRA.recoil.arm && segDist(p.x, p.y, q.x0, q.y0, q.x1, q.y1) <= q.r + .22 && hit(e, w, q.dmg, "cobraRecoil")) q.spent = true; }
  const H = COBRA.shed.husk; let onHusk = null;
  for (const q of F.husks) { if (!q.on) continue; q.t += dt; if (q.t >= q.life) { q.on = false; continue; }
    if (hyp(p.x - q.x, p.y - q.y) <= q.r && p.hp > 0) { onHusk = q; q.stood += dt; } else q.stood = 0; }
  if (onHusk) { // the shed husk: slowed at once, frozen if she stays on it
    w.slow?.(H.slow, H.slowFor);
    if (onHusk.stood >= H.freezeAfter) { onHusk.on = false; burst(e, onHusk.x, onHusk.y, onHusk.r, 3, .5); if (w.cobraFreeze) w.cobraFreeze(H.freeze); else w.stun?.(H.freeze); w.say?.(COBRA.text.freeze); } }
  for (const q of F.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
}
// Whether (x, y) lies on a live husk of its (the art's and the tests').
export function onCobraHusk(e, x, y) { const F = e?.cobraFx; if (!F) return false; for (const q of F.husks) if (q.on && hyp(x - q.x, y - q.y) <= q.r) return true; return false; }

// ---------------------------------------------------------------- every frame (before the shared brain)
// Its pools, its body, its rear and hood, the grab's guard and the shed. True when its frame is spent.
export function cobraFrame(e, s, w) {
  if (!(w.dt > 0)) return false;
  const F = cobraPools(e), holding = !!(s && (s.attack === "cobraSwallow" || s.attack === "cobraCoil") && s.data?.caught && !s.data.done);
  if (w.held?.(e) && (!holding || e.dead || !(w.player.hp > 0))) { letGo(e, s, w, true); } // never held without its grab
  if (e.dead) { if (e.cobraInside || e.cobraCoilAt) letGo(e, s, w, true); clearCobraPools(e); e.cobraRear = 0; e.cobraHood = 0; e.untargetable = false; return true; }
  if (!holding && (e.cobraInside || e.cobraCoilAt)) { e.cobraInside = false; e.cobraCoilAt = null; if (e.cobraBulge === 1) e.cobraBulge = 0; }
  if (!e.cobraHeading) face(e, w.player.x - e.x, w.player.y - e.y);
  F.clock += w.dt;
  stepTrail(e, F); tickPools(e, w);
  const k = Math.min(1, w.dt * COBRA.body.ease); e.cobraRear += ((Number(e.cobraRearTo) || 0) - (Number(e.cobraRear) || 0)) * k; e.cobraHood += ((Number(e.cobraHoodTo) || 0) - (Number(e.cobraHood) || 0)) * Math.min(1, w.dt * COBRA.body.hoodEase);
  if (F.digest > 0) { F.digest = Math.max(0, F.digest - w.dt); if (e.cobraBulge === 2) { e.cobraGulp = 1 - F.digest / COBRA.feast.digest; if (F.digest <= 0) { e.cobraBulge = 0; e.cobraGulp = 0; } } }
  shedCheck(e, s, w, F);
  return false;
}
// Its hold ends: a swallowed Wayfarer is expelled from the tail end (knocked down unless the Cobra is dead), a coiled one let go.
function letGo(e, s, w, quiet = false) {
  const inside = !!e.cobraInside; w.release?.(e); if (s?.data) s.data.done = true;
  if (inside && w.player.hp > 0) { const at = cobraBodyAt(e, 1, P2), b = cobraBodyAt(e, .94, P1), dx = at.x - b.x, dy = at.y - b.y, m = hyp(dx, dy) || 1, x = at.x + dx / m * COBRA.swallow.expel, y = at.y + dy / m * COBRA.swallow.expel;
    if (open(w, x, y)) w.carry?.(x, y); else w.carry?.(at.x, at.y); burst(e, at.x, at.y, .8, 4, .5); if (!quiet && !e.dead) { w.stun?.(COBRA.swallow.knock); w.say?.(COBRA.text.expel); } }
  e.cobraInside = false; e.cobraCoilAt = null; e.cobraGrabLeft = 0; e.cobraMash = 0; if (e.cobraBulge === 1) { e.cobraBulge = 0; e.cobraGulp = 0; }
}
// The shed: health lost since its last frame, from any blow, given back now and then (a chance per hit, hashed; a cooldown).
function shedCheck(e, s, w, F) {
  const hp = Number(e.hp) || 0, last = F.lastHp; F.lastHp = hp; if (!(last > hp) || e.dead || !(hp > 0)) return;
  F.hits++; const S = COBRA.shed, now = F.clock;
  if (now - F.shedAt >= S.cooldown && !s?.data?.caught && hashSeed(`${e.id}:cobra-shed:${F.hits}`) % 100 < S.chance) {
    F.shedAt = now; e.hp = Math.min(Number(e.maxHp) || last, last); F.lastHp = e.hp; // the blow lands on the skin it leaves
    const p = w.player, dx = e.x - p.x, dy = e.y - p.y, m = hyp(dx, dy) || 1, h = cobraHeading(e); huskAt(e, e.x, e.y, h.x, h.y); burst(e, e.x, e.y, 1, 3, .55);
    if (s?.attack && s.attack !== "cobraRecoil") K?.endAttack?.(e, s);
    e.cobraPose = "shed"; e.cobraShedLeft = S.time; e.cobraShedDir = { x: dx / m, y: dy / m }; w.say?.(COBRA.text.shed); return; }
  F.pressed = (F.pressed || 0) + 1; // the Retreating Bite reads it (cobraTick)
}

// ---------------------------------------------------------------- the moves
function aimPoint(from, t, reach, out) { const dx = t.x - from.x, dy = t.y - from.y, m = hyp(dx, dy); if (m <= reach) { out.x = t.x; out.y = t.y; } else { out.x = from.x + dx / m * reach; out.y = from.y + dy / m * reach; } return out; }
const rear = (e, r, h) => { e.cobraRearTo = r; e.cobraHoodTo = h; };
// The rapid strike's and the coil's random-free variety: hashed per move.
export function cobraFlurryBites(e, seq) { return COBRA.flurry.bites - (hashSeed(`${e?.id}:cobra-flurry:${seq}`) % 3 === 0 ? 1 : 0); }
export function cobraShedRoll(e, n) { return hashSeed(`${e?.id}:cobra-shed:${n}`) % 100 < COBRA.shed.chance; }
export function cobraRecoilRoll(e, n) { return hashSeed(`${e?.id}:cobra-recoil:${n}`) % 100 < COBRA.recoil.chance; }
// Who it may eat: an ordinary creature (the Machine Queen's exclusion list, machine-thralls.ts THRALL_NEVER, and more: no elite, no
// person, no other Cobra), no bigger than COBRA.feast.maxShare of its own health. Pure.
const FEAST_NEVER = ["elite", "eliteId", "questTarget", "bountyTarget", "named", "worldBoss", "domainBoss", "kitAddOf", "summonedBy", "thrallReinforce"];
export function cobraPreyEligible(e, q, uniqueKinds = null) {
  if (!q || q === e || q.dead || q.kind === COBRA_KIND || q.kind === "npc" || q.npc || q.person || q.cobraEaten) return false;
  for (const k of THRALL_NEVER) if (q[k]) return false;
  for (const k of FEAST_NEVER) if (q[k]) return false;
  if (uniqueKinds && uniqueKinds.has(q.kind)) return false;
  const hp = Number(q.maxHp) || 0; return hp > 0 && hp <= (Number(e?.maxHp) || 0) * COBRA.feast.maxShare;
}
// The nearest creature it may eat within reach: at most COBRA.feast.scan creatures looked at. Pure.
export function cobraFindPrey(e, enemies, uniqueKinds = null) {
  const C = COBRA.feast; let best = null, bd = C.reach, n = 0;
  for (const q of enemies || []) { if (q === e) continue; if (++n > C.scan) break; if (!cobraPreyEligible(e, q, uniqueKinds)) continue; const d = hyp(q.x - e.x, q.y - e.y); if (d <= bd) { bd = d; best = q; } }
  return best;
}
export const COBRA_START = {
  cobraSwallow(e, s, w) { const S = COBRA.swallow, d = s.data; s.windupTotal = s.t; d.caught = false; d.done = false; d.lunge = 0; d.inside = 0; d.n = 0; s.tele = { type: "lane", aim: d.aim, length: K.rayLength(w, e, d.aim, S.reach + K.bodyRadius(e)), width: S.width * 2 }; e.cobraPose = "rear"; rear(e, .85, 1); face(e, d.aim.x, d.aim.y); },
  cobraCoil(e, s) { const C = COBRA.coil, d = s.data; s.windupTotal = s.t; d.caught = false; d.done = false; d.n = 0; d.next = 0; d.mark = { x: d.target.x, y: d.target.y }; s.tele = { type: "circle", x: d.mark.x, y: d.mark.y, radius: C.r }; e.cobraPose = "coilWind"; rear(e, .25, .4); face(e, d.aim.x, d.aim.y); },
  cobraFeast(e, s, w) { const d = s.data, q = (w.enemies || []).find((z) => z.id === e.cobraPreyId) || null; cobraPools(e).feastAt = cobraPools(e).clock; d.prey = q?.id || null; d.lunge = 0; d.got = false; d.hit = false;
    if (q) { const dx = q.x - e.x, dy = q.y - e.y, m = hyp(dx, dy) || 1; d.aim = { x: dx / m, y: dy / m }; d.len = Math.min(COBRA.feast.reach, m); }
    s.windupTotal = s.t; s.tele = { type: "lane", aim: d.aim, length: (d.len || 2) + K.bodyRadius(e), width: COBRA.feast.width * 2 }; e.cobraPose = "feastWind"; rear(e, .6, .7); face(e, d.aim.x, d.aim.y); delete e.cobraPreyId; },
  cobraSpit(e, s, w) { const d = s.data, len = K.rayLength(w, e, d.aim, COBRA.spit.range); d.len = len; s.windupTotal = s.t; s.tele = { type: "lane", aim: d.aim, length: len, width: COBRA.spit.width * 2 }; e.cobraPose = "spitWind"; rear(e, .9, 1); face(e, d.aim.x, d.aim.y); },
  cobraBite(e, s, w) { const d = s.data; s.windupTotal = s.t; d.hit = false; s.tele = { type: "lane", aim: d.aim, length: K.rayLength(w, e, d.aim, COBRA.bite.reach + K.bodyRadius(e)), width: COBRA.bite.width * 2 }; e.cobraPose = "biteWind"; rear(e, .45, .6); face(e, d.aim.x, d.aim.y); },
  cobraHypno(e, s) { const d = s.data; s.windupTotal = s.t; s.tele = { type: "arc", aim: d.aim, radius: COBRA.hypno.range, arc: COBRA.hypno.arc }; e.cobraPose = "hypnoWind"; rear(e, 1, 1); face(e, d.aim.x, d.aim.y); },
  cobraFlurry(e, s) { const Fl = COBRA.flurry, d = s.data; s.windupTotal = s.t; d.n = 0; d.next = 0; d.bites = cobraFlurryBites(e, s.seq); d.spot = { x: e.x + d.aim.x * (K.bodyRadius(e) + Fl.reach), y: e.y + d.aim.y * (K.bodyRadius(e) + Fl.reach) }; s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: Fl.r }; e.cobraPose = "flurryWind"; rear(e, .9, 1); face(e, d.aim.x, d.aim.y); },
  cobraRecoil(e, s, w) { const d = s.data, p = w.player, dx = e.x - p.x, dy = e.y - p.y, m = hyp(dx, dy) || 1; d.back = { x: dx / m, y: dy / m }; d.from = { x: e.x, y: e.y }; d.bit = false; s.windupTotal = s.t;
    s.tele = { type: "lane", aim: { x: -d.back.x, y: -d.back.y }, length: K.bodyRadius(e) + COBRA.recoil.len, width: COBRA.recoil.apart * 2 + .4 }; e.cobraPose = "recoil"; rear(e, .35, .8); face(e, -d.back.x, -d.back.y); },
};
// The grab's hold (the Swallow's, the Coil's): `e.cobraGrabLeft` s left of `e.cobraGrabTotal`; the presses the game counts while she is
// held (king-cobra-hooks.ts cobraGrabInput, into `e.cobraMash`) each take `T.mash` s off, down to `T.floor` (as tickHypno). Runtime only.
function grabStart(e, seconds) { e.cobraGrabLeft = seconds; e.cobraGrabTotal = seconds; e.cobraMash = 0; }
export function grabTick(e, dt, T) {
  const n = Math.max(0, Math.floor(Number(e.cobraMash) || 0)); e.cobraMash = 0; let left = Number(e.cobraGrabLeft) || 0;
  if (n > 0) left = Math.max(Math.min(left, T.floor), left - n * T.mash);
  e.cobraGrabLeft = left = Math.max(0, left - Math.max(0, Number(dt) || 0)); return left;
}
export const COBRA_RUN = {
  cobraSwallow(e, s, w) {
    const S = COBRA.swallow, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.cobraPose = "lunge"; rear(e, .2, .8); d.lunge = 0; K.toPhase(s, "active", A_("cobraSwallow").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) { e.cobraPose = null; rear(e, 0, 0); } return; }
    if (!d.caught) { // the lunge: along its lane, jaws wide
      d.lunge += w.dt; if (d.lunge <= S.lunge) lurch(e, w, d.aim.x, d.aim.y, (S.reach / S.lunge) * w.dt);
      const hx = e.x + d.aim.x * (K.bodyRadius(e) + .3), hy = e.y + d.aim.y * (K.bodyRadius(e) + .3);
      if (hyp(p.x - hx, p.y - hy) <= S.width && p.hp > 0 && w.spinoHold?.(e, S.inside + S.guard)) { d.caught = true; d.inside = 0; d.n = 0; grabStart(e, S.inside); e.cobraPose = "swallow"; e.cobraInside = true; e.cobraBulge = 1; e.cobraGulp = 0; rear(e, 0, .2); burst(e, hx, hy, .7, 4, .4); w.say?.(COBRA.text.swallow); w.cobraSwallowed?.(); w.shake?.(.15, .2); return; }
      if (d.lunge > S.lunge + .08) { e.cobraPose = "recover"; rear(e, 0, 0); K.toPhase(s, "recover", A_("cobraSwallow").recover + S.whiff); }
      return; }
    if (d.done) { if (s.phase === "active") K.toPhase(s, "recover", A_("cobraSwallow").recover); return; }
    if (!(p.hp > 0)) { letGo(e, s, w, true); K.toPhase(s, "recover", A_("cobraSwallow").recover); return; }
    // inside: the bulge runs down its body; a bite every beat, and it heals
    const left = grabTick(e, w.dt, S); d.inside += w.dt; const u = Math.min(1, 1 - left / S.inside); e.cobraGulp = u; // the bulge by the hold's share gone; the bites by the time really spent inside const at = cobraBodyAt(e, .12 + .84 * u, P2); w.carry?.(at.x, at.y);
    const beat = S.inside / S.ticks; if (d.n < S.ticks && d.inside >= beat * (d.n + .5)) { d.n++; hit(e, w, dmg(e, "cobraSwallow", 1 / S.ticks), "cobraSwallow", { piercing: true, grab: true }); e.hp = Math.min(Number(e.maxHp) || e.hp, (Number(e.hp) || 0) + (Number(e.maxHp) || 0) * S.heal); cobraPools(e).lastHp = e.hp; }
    if (!(left > 0) || s.t <= 0) { e.cobraPose = "expel"; letGo(e, s, w); K.toPhase(s, "recover", A_("cobraSwallow").recover); }
  },
  cobraCoil(e, s, w) {
    const C = COBRA.coil, d = s.data, p = w.player;
    if (s.phase === "windup") { // the ring follows the Wayfarer until it locks
      if (s.t > C.lockAt) { const k = Math.min(1, w.dt * C.follow); d.mark.x += (p.x - d.mark.x) * k; d.mark.y += (p.y - d.mark.y) * k; } if (s.tele) { s.tele.x = d.mark.x; s.tele.y = d.mark.y; s.tele.locked = s.t <= C.lockAt; }
      if (s.t <= 0) { s.tele = null; e.cobraPose = "coil";
        if (hyp(p.x - d.mark.x, p.y - d.mark.y) <= C.r + .1 && p.hp > 0 && w.spinoHold?.(e, C.squeezes * C.every + C.first + .5)) { d.caught = true; d.next = C.first; grabStart(e, C.hold); e.cobraCoilAt = { x: p.x, y: p.y }; w.say?.(COBRA.text.coil); w.shake?.(.12, .2); }
        else { e.cobraPose = "recover"; rear(e, 0, 0); K.toPhase(s, "recover", A_("cobraCoil").recover); return; }
        K.toPhase(s, "active", A_("cobraCoil").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) { e.cobraPose = null; rear(e, 0, 0); } return; }
    if (d.done) { K.toPhase(s, "recover", A_("cobraCoil").recover); return; }
    if (!(p.hp > 0)) { letGo(e, s, w, true); K.toPhase(s, "recover", A_("cobraCoil").recover); return; }
    w.carry?.(e.cobraCoilAt.x, e.cobraCoilAt.y); d.next -= w.dt; const left = grabTick(e, w.dt, C);
    if (d.n < C.squeezes && d.next <= 0) { d.n++; d.next = C.every; hit(e, w, dmg(e, "cobraCoil", C.share), "cobraCoil", { piercing: true, grab: true }); burst(e, p.x, p.y, 1, 0, .3); w.shake?.(.1, .12); }
    if (!(left > 0) || s.t <= 0) { const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; letGo(e, s, w, true); w.throwPlayer?.(e, { x: dx / m, y: dy / m }, C.push); e.cobraPose = "recover"; K.toPhase(s, "recover", A_("cobraCoil").recover); }
  },
  cobraFeast(e, s, w) {
    const Fe = COBRA.feast, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.cobraPose = "feast"; rear(e, .15, .5); K.toPhase(s, "active", A_("cobraFeast").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) { e.cobraPose = null; rear(e, 0, 0); } return; }
    d.lunge += w.dt; if (d.lunge <= Fe.lunge) lurch(e, w, d.aim.x, d.aim.y, ((d.len || 2) / Fe.lunge) * w.dt);
    if (!d.hit && hyp(p.x - e.x, p.y - e.y) <= K.bodyRadius(e) + Fe.width * .6) { d.hit = true; hit(e, w, dmg(e, "cobraFeast"), "cobraFeast"); }
    const q = !d.got && d.prey ? (w.enemies || []).find((z) => z.id === d.prey) : null;
    if (q && !q.dead && hyp(q.x - e.x, q.y - e.y) <= K.bodyRadius(e) + (Number(q.bodyRadius) || .38) + .45 && cobraPreyEligible(e, q)) {
      d.got = true; q.cobraEaten = true; q.noRewards = true; q.rewarded = true; const n = Math.max(1, Math.ceil(Number(q.hp) || 1) + 1);
      if (w.hurtCreature) w.hurtCreature(e, q, n); else { q.hp = 0; q.dead = true; }
      e.hp = Math.min(Number(e.maxHp) || e.hp, (Number(e.hp) || 0) + (Number(e.maxHp) || 0) * Fe.heal); cobraPools(e).lastHp = e.hp; cobraPools(e).digest = Fe.digest; e.cobraBulge = 2; e.cobraGulp = 0;
      burst(e, q.x, q.y, .8, 4, .45); w.say?.(COBRA.text.feast); w.cobraAte?.(q); e.cobraFed = (Number(e.cobraFed) || 0) + 1; }
    if (d.lunge >= Fe.lunge + .1 || d.got || s.t <= 0) { e.cobraPose = "recover"; K.toPhase(s, "recover", A_("cobraFeast").recover); }
  },
  cobraSpit(e, s, w) {
    const d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { const r = K.bodyRadius(e) + .3; globAt(e, e.x + d.aim.x * r, e.y + d.aim.y * r, d.aim.x, d.aim.y, Math.max(.5, d.len - r), dmg(e, "cobraSpit")); burst(e, e.x + d.aim.x * r, e.y + d.aim.y * r, .4, 1, .3); e.cobraPose = "spit"; s.tele = null; K.toPhase(s, "active", A_("cobraSpit").active); } return; }
    if (s.phase === "active" && s.t <= 0) K.toPhase(s, "recover", A_("cobraSpit").recover);
    if (s.phase === "recover" && s.t <= 0) { e.cobraPose = null; rear(e, 0, 0); }
  },
  cobraBite(e, s, w) {
    const B = COBRA.bite, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.cobraPose = "bite"; rear(e, .15, .6); d.left = B.lunge; K.toPhase(s, "active", A_("cobraBite").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) { e.cobraPose = null; rear(e, 0, 0); } return; }
    if (d.left > 0) { d.left -= w.dt; lurch(e, w, d.aim.x, d.aim.y, B.reach * .45 / B.lunge * w.dt); }
    if (!d.hit && laneDist(p.x, p.y, e.x, e.y, d.aim.x, d.aim.y, K.bodyRadius(e) + B.reach * .6) <= B.width) { d.hit = true;
      if (hit(e, w, dmg(e, "cobraBite"), "cobraBite")) { burst(e, p.x, p.y, .5, 2, .35); if (w.cobraVenom?.(e)) w.say?.(COBRA.text.venom); } }
    if (s.t <= 0) K.toPhase(s, "recover", A_("cobraBite").recover);
  },
  cobraHypno(e, s, w) {
    const H = COBRA.hypno, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.tele) s.tele.locked = s.t <= .25; if (s.t <= 0) { s.tele = null; e.cobraPose = "hypno";
        const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy), a = Math.abs(wrapAngle(Math.atan2(dy, dx) - Math.atan2(d.aim.y, d.aim.x)));
        if (m <= H.range && a <= H.arc * Math.PI / 360 && (!w.los || w.los(e, p))) { if (w.cobraHypno?.(e, H.seconds)) w.say?.(COBRA.text.hypno); }
        cobraPools(e).hypnoAt = cobraPools(e).clock; K.toPhase(s, "active", A_("cobraHypno").active); } return; }
    if (s.phase === "active" && s.t <= 0) K.toPhase(s, "recover", A_("cobraHypno").recover);
    if (s.phase === "recover" && s.t <= 0) { e.cobraPose = null; rear(e, 0, 0); }
  },
  cobraFlurry(e, s, w) {
    const Fl = COBRA.flurry, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { d.next = 0; K.toPhase(s, "active", A_("cobraFlurry").active + .4); } return; }
    if (s.phase === "recover") { if (s.t <= 0) { e.cobraPose = null; rear(e, 0, 0); } return; }
    d.next -= w.dt;
    if (d.n < d.bites && d.next <= 0) {
      // the bite lands where it was marked; then the head turns a little toward the Wayfarer and the next bite's spot is marked
      if (hyp(p.x - d.spot.x, p.y - d.spot.y) <= Fl.r + .15) hit(e, w, dmg(e, "cobraFlurry", Fl.share), "cobraFlurry");
      burst(e, d.spot.x, d.spot.y, Fl.r, 2, .25); e.cobraPose = "flurry"; rear(e, .55, 1); d.n++; e.cobraSwing = (Number(e.cobraSwing) || 0) + 1;
      const cur = Math.atan2(d.aim.y, d.aim.x), want = Math.atan2(p.y - e.y, p.x - e.x), a = cur + Math.max(-Fl.track, Math.min(Fl.track, wrapAngle(want - cur)));
      d.aim.x = Math.cos(a); d.aim.y = Math.sin(a); face(e, d.aim.x, d.aim.y); lurch(e, w, d.aim.x, d.aim.y, Fl.lurch);
      d.spot.x = e.x + d.aim.x * (K.bodyRadius(e) + Fl.reach); d.spot.y = e.y + d.aim.y * (K.bodyRadius(e) + Fl.reach);
      s.tele = d.n < d.bites ? { type: "circle", x: d.spot.x, y: d.spot.y, radius: Fl.r } : null; d.next = Fl.every; }
    if (d.n >= d.bites && d.next <= 0 || s.t <= 0) { s.tele = null; e.cobraPose = "recover"; K.toPhase(s, "recover", A_("cobraFlurry").recover); }
  },
  cobraRecoil(e, s, w) {
    const R = COBRA.recoil, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; d.left = R.time; K.toPhase(s, "active", A_("cobraRecoil").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) { e.cobraPose = null; rear(e, 0, 0); } return; }
    if (!d.bit) { // the bite as it goes: two fang marks across where its head was
      d.bit = true; const r = K.bodyRadius(e) + .5, cx = d.from.x - d.back.x * r, cy = d.from.y - d.back.y * r, px = -d.back.y, py = d.back.x, h = R.len / 2, n = dmg(e, "cobraRecoil", R.share);
      for (const side of [-1, 1]) fangAt(e, cx + px * h + d.back.x * side * R.apart, cy + py * h + d.back.y * side * R.apart, cx - px * h + d.back.x * side * R.apart, cy - py * h + d.back.y * side * R.apart, n);
      burst(e, cx, cy, .6, 2, .3); }
    if (d.left > 0) { d.left -= w.dt; lurch(e, w, d.back.x, d.back.y, R.dist / R.time * w.dt); }
    if (s.t <= 0) K.toPhase(s, "recover", A_("cobraRecoil").recover);
  },
};

// ---------------------------------------------------------------- readiness
export function cobraCan(e, s, w, id) {
  const A = COBRA_ATTACKS[id]; if (!A) return true;
  const C = COBRA.caps, live = (k) => cobraLive(e, k), F = cobraPools(e);
  if (id === "cobraRecoil") return false; // only its answer to a blow (cobraTick)
  if (id === "cobraSpit") return live("globs") < C.globs;
  if (id === "cobraSwallow" || id === "cobraCoil") return !(w.player?.hp <= 0) && !(w.cobraHypnotised?.());
  if (id === "cobraHypno") return F.clock - F.hypnoAt >= COBRA.hypno.gap && !(w.cobraHypnotised?.());
  if (id === "cobraFeast") { if (F.clock < COBRA.feast.first || F.clock - F.feastAt < COBRA.feast.gap) return false; const q = cobraFindPrey(e, w.enemies, w.cobraUnique || null); if (!q) return false; e.cobraPreyId = q.id; return true; }
  return true;
}

// ---------------------------------------------------------------- every fighting frame, before the shared brain
// Its head turns toward the Wayfarer between moves; a shed slides it away; struck between moves it may dart back with the Retreating Bite.
export function cobraTick(e, s, w, p, d) {
  const F = cobraPools(e);
  if (e.cobraShedLeft > 0) { const S = COBRA.shed, dir = e.cobraShedDir || cobraHeading(e); e.cobraShedLeft = Math.max(0, e.cobraShedLeft - w.dt); lurch(e, w, dir.x, dir.y, S.slide / S.time * w.dt); if (e.cobraShedLeft <= 0) { e.cobraPose = null; delete e.cobraShedDir; } F.pressed = 0; return true; }
  const pressed = F.pressed || 0; F.pressed = 0;
  if (s.attack || s.broken > 0 || e.hitStun > 0) return false;
  turnToward(e, p.x, p.y, COBRA.turn, w.dt);
  if (pressed > 0 && d <= K.bodyRadius(e) + COBRA_ATTACKS.cobraRecoil.range[1] && F.clock - F.recoilAt >= COBRA.recoil.gap && cobraRecoilRoll(e, F.hits)) {
    F.recoilAt = F.clock; s.state = "attack"; s.last = "cobraRecoil"; K.beginAttack(e, s, "cobraRecoil", w); return true; }
  return false;
}

// ---------------------------------------------------------------- the venom (the Wayfarer's status)
const num = (v, lo = 0, hi = Infinity) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
const freshVenom = () => ({ left: 0, t: 0, owed: 0 });
// save.kingCobra: { v, venom: { left (ticks to come), t (seconds to the next) }, eaten (creatures it has swallowed while you watched),
// swallowed (times it swallowed you) } (additive at schema 14, normalised in freshSave and migrateSave; unknown fields kept).
export function ensureCobraState(save) {
  if (!save || typeof save !== "object") return { v: 1, venom: freshVenom(), eaten: 0, swallowed: 0 };
  const o = save.kingCobra && typeof save.kingCobra === "object" && !Array.isArray(save.kingCobra) ? save.kingCobra : {};
  const c = o.venom && typeof o.venom === "object" && !Array.isArray(o.venom) ? o.venom : {};
  const venom = { ...c, left: Math.floor(num(c.left, 0, COBRA_VENOM.ticks)), t: num(c.t, 0, COBRA_VENOM.every), owed: num(c.owed, 0, 1) }; if (!(venom.left > 0)) { venom.left = 0; venom.t = 0; venom.owed = 0; }
  save.kingCobra = { ...o, v: 1, venom, eaten: Math.floor(num(o.eaten, 0, 1e9)), swallowed: Math.floor(num(o.swallowed, 0, 1e9)) };
  return save.kingCobra;
}
const venomRecord = (save) => { const r = save?.kingCobra?.venom; return r && Number.isFinite(r.left) && Number.isFinite(r.t) && Number.isFinite(r.owed) ? r : ensureCobraState(save).venom; };
export const venomTicksLeft = (save) => Math.max(0, Math.floor(Number(save?.kingCobra?.venom?.left) || 0));
// A bite's dose: the venom refilled to a full dose. True when it newly began.
export function doseCobraVenom(save) { const r = venomRecord(save), was = r.left > 0; r.left = COBRA_VENOM.ticks; if (!was) { r.t = COBRA_VENOM.every; r.owed = 0; } return !was; }
export function clearCobraVenom(save) { ensureCobraState(save).venom = freshVenom(); }
// One tick's share of health: `perTick` of maximum health (a fraction; the ticks pay it in whole points, carrying the rest in `owed`, so a
// whole dose is `perTick * ticks` of her health rounded, however small her health: 8% of 60 is 5).
export const venomTick = (maxHp) => Math.max(0, (Number(maxHp) || 0) * COBRA_VENOM.perTick);
// One frame of venom against health `hp`: returns the health to take now (0 most frames; with a `floor` above 0, never so much that `hp`
// falls below it).
// `out.gone` true the frame it runs out.
const VOUT = { damage: 0, gone: false };
export function tickCobraVenom(save, dt, maxHp, hp) {
  VOUT.damage = 0; VOUT.gone = false; const r = venomRecord(save); if (!(r.left > 0) || !(dt > 0)) return VOUT;
  r.t -= dt;
  while (r.t <= 0 && r.left > 0) { r.left--; r.t += COBRA_VENOM.every; r.owed += venomTick(maxHp); const n = r.left > 0 ? Math.floor(r.owed + 1e-9) : Math.round(r.owed); VOUT.damage += n; r.owed -= n; }
  if (VOUT.damage > 0 && COBRA_VENOM.floor > 0) VOUT.damage = Math.max(0, Math.min(VOUT.damage, (Number(hp) || 0) - COBRA_VENOM.floor));
  if (!(r.left > 0)) { r.left = 0; r.t = 0; r.owed = 0; VOUT.gone = true; }
  return VOUT;
}
// The whole dose's health against a Wayfarer of maximum health `maxHp` (the report's and the tests' number).
export const venomDoseTotal = (maxHp) => Math.round(venomTick(maxHp) * COBRA_VENOM.ticks);
// The HUD icon: a fang dripping venom, a ring emptying with the ticks left. (x, y): the feet in pixels.
export function drawVenomIcon(ctx, x, y, s, save, now = 0, quiet = false) {
  const left = venomTicksLeft(save); if (!(left > 0)) return false;
  const I = COBRA_VENOM.icon, r = s * I.size, cx = x, cy = y - s * I.lift, k = Math.min(1, left / COBRA_VENOM.ticks), pulse = quiet ? 1 : .93 + .07 * Math.sin(now / 140);
  ctx.save();
  ctx.lineWidth = Math.max(2, r * .28); ctx.strokeStyle = I.track; ctx.beginPath(); ctx.arc(cx, cy, r * 1.3, 0, TAU); ctx.stroke();
  ctx.strokeStyle = I.venom; ctx.beginPath(); ctx.arc(cx, cy, r * 1.3, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
  ctx.fillStyle = I.fang; ctx.strokeStyle = I.rim; ctx.lineWidth = Math.max(1, r * .12);
  ctx.beginPath(); ctx.moveTo(cx - r * .55 * pulse, cy - r * .8); ctx.quadraticCurveTo(cx - r * .1, cy - r * .3, cx + r * .1, cy + r * .55); ctx.quadraticCurveTo(cx + r * .2, cy - r * .2, cx + r * .55, cy - r * .8); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = I.venom; ctx.beginPath(); ctx.ellipse(cx + r * .12, cy + r * .82, r * .16, r * .22, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.max(8, Math.round(r * .9))}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(left), cx + r * 1.05, cy + r * .95);
  ctx.restore();
  return true;
}

// ---------------------------------------------------------------- the hypnosis (the Wayfarer's walk; runtime only, never saved)
// game.cobraHypno: { by (the Cobra's id), left (seconds), total }. Pure helpers: the game's hook (king-cobra-hooks.ts) drives them.
export function startHypno(state, by, seconds) { const s = state && typeof state === "object" ? state : {}; s.by = by; s.left = Math.max(COBRA.hypno.floor, Number(seconds) || 0); s.total = s.left; return s; }
// One frame: `presses` attack or dodge presses this frame. Returns the seconds left (0 when it has ended).
export function tickHypno(state, dt, presses = 0) {
  if (!state || !(state.left > 0)) return 0;
  const H = COBRA.hypno; if (presses > 0) state.left = Math.max(Math.min(state.left, H.floor), state.left - presses * H.mash);
  state.left = Math.max(0, state.left - Math.max(0, Number(dt) || 0)); return state.left;
}
// Where the hypnotised Wayfarer walks this frame: toward the Cobra at `walk` of her pace, standing once within `stop` of its body. `out`.
export function hypnoStep(px, py, cx, cy, out) { const dx = cx - px, dy = cy - py, m = hyp(dx, dy); if (m <= COBRA.hypno.stop || !(m > 1e-9)) { out.x = 0; out.y = 0; return out; } out.x = dx / m * COBRA.hypno.walk; out.y = dy / m * COBRA.hypno.walk; return out; }

// ---------------------------------------------------------------- its Echo: the Shed Husk (echoes.ts ECHOES.kingCobra)
// The roll for the n-th hurt: whether a husk falls off her instead. Pure.
export function cobraEchoRoll(seed, n) { return hashSeed(`${seed}:cobra-echo:${n}`) % 100 < COBRA_ECHO.chance; }
// The game's husks (game.cobraHusks): allocated once, capped at COBRA_ECHO.max.
export function echoHusks(game) {
  const L = game.cobraHusks; if (Array.isArray(L) && L.length === COBRA_ECHO.max) return L;
  return (game.cobraHusks = pool(COBRA_ECHO.max, () => ({ on: false, x: 0, y: 0, t: 0, life: 0, r: 0 })));
}
export function echoHuskAt(game, x, y) { const L = echoHusks(game), q = take(L) || oldest(L); q.on = true; q.x = x; q.y = y; q.t = 0; q.life = COBRA_ECHO.life; q.r = COBRA_ECHO.r; return q; }
export { frac as cobraFrac, aimPoint as cobraAimPoint };
