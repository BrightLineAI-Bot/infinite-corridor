// The Machine Queen (Tim, 2026-12-04): a roaming world beast (world-beasts.ts WORLD_BEASTS.machineQueen, listed last). Tall, slender and
// serene, porcelain-white armour plates over exposed crimson sinew, a ribbed and segmented spine, long arms ending in long clawed hands, a
// segmented tail with a blade at its tip, and over an elongated, eyeless face a tall ceremonial crest of porcelain plates and spines. She
// walks like a queen and fights like something feral: low, lunging, savage. Ordinary creatures in her section become machine thralls
// (machine-thralls.ts); this module holds her own numbers (QUEEN), her moves (QUEEN_ATTACKS, spread into monster-pack.ts ATTACK_MODULES),
// their START / RUN entries, her pools and their physics, and the armour corrosion her acid leaves on the Wayfarer.
//
// Her eight moves (numbered as Tim listed them; every one telegraphed):
//   1 queenClaw    Claw Streaks: three raking swipes that tear glowing red-white streaks in the air; by turns a streak hangs where it was
//                  torn (a stationary hazard for a few seconds) or flies off at the Wayfarer (a travelling shot).
//   2 queenGrab    Command Grab: a fast lunge with the hand open; dodge it (i-frames beat it). A catch lifts the Wayfarer, bites her head
//                  and throws her. It always lets go: at its end, at the Queen's death, the Wayfarer's death, a reload, or the hold's clock.
//   3 queenTail    Blade Tail: a stab along a lane, or a sweep round behind her (hashed per move).
//   4 queenAcid    Acid Volley: globs lobbed onto marked spots that leave pools; standing in a pool corrodes the Wayfarer's armour.
//   5 queenBlink   Shatter Step: her body cracks apart into porcelain shards and red mist and gathers again elsewhere: up out of the ground
//                  under the Wayfarer, down out of the sky onto her, or from a new side with a lunging strike; chained one to three times.
//                  Pressed hard she uses it to escape (she reassembles out of reach); it also repositions her.
//   6 queenFists   Twin-Fist Fall: she leaps and drives both fists into the ground; a shockwave ring runs out (jump it).
//   7 queenFrenzy  The Frenzy: three savage slams with one arm, then three with the other, lurching forward with each.
//   8 queenChase   Stalking Lunge: she runs you down fast, then lunges along a marked lane (a fair window to step aside).
//
// The armour corrosion (QUEEN.corrosion): its stacks live in the save (save.machineQueen.corrosion, additive at schema 14); while the
// Wayfarer stands in a pool they rise, up to a cap; out of the pools they hold a moment, then ebb. Each stack strips a share of her armour's
// damage reduction and adds a share to the damage she takes (game.ts damageTakenScale). The HUD shows it (drawCorrosionIcon).
//
// Bounded for the phone (QUEEN.caps): every pool is allocated once on the beast (e.queenFx); nothing is allocated per frame. Every choice is
// hashed from stable ids (her id, her move count): no Math.random.
//
// The pose contract the art reads (never timing):
//   e.queenPose: null | "clawWind" | "claw" | "grabWind" | "grabLunge" | "grabHold" | "grabBite" | "grabThrow" | "tailWind" | "tailStab" |
//     "tailSweep" | "spitWind" | "spit" | "vanish" | "emerge" | "fistCrouch" | "fistLeap" | "fistSlam" | "frenzyWind" | "frenzySlam" |
//     "stalk" | "lungeWind" | "lunge" | "recover";
//   e.queenArm ("L" | "R": the arm of the current swipe or slam), e.queenSwing (the swipe or slam count, for alternation),
//   e.queenAir (tiles off the ground), e.queenHide (0 whole .. 1 gone: the Shatter Step), e.queenHeading { x, y }, e.queenFx (the pools).
import { hashSeed } from "./random.js?v=r1425-031a1705729c";

const TAU = Math.PI * 2;
export const QUEEN_KIND = "machineQueen";
// Her vitals against the Wayfarer: the profile shape of a world beast's row (world-beasts.ts beastProfileVitals). At the dragons' and the
// Questing Beast's level: health between the Questing Beast's and the Crimson Tyrant's (hitsToKill 76), blows at the dragons' share (.24).
export const QUEEN_PROFILE = { name: "The Machine Queen", hitsToKill: 76, hpPerLevel: 34, damageShare: .24, speed: 1.2, attackGap: .2, staggerResistance: .97 };
export const QUEEN = {
  version: 1,
  turn: 5, /* radians a second her body turns toward the Wayfarer between moves */
  caps: { streaks: 8, shards: 10, globs: 10, pools: 8, rings: 2, bursts: 12 },
  // 1. Claw Streaks: `swipes` swipes `every` s apart, arm by arm, each `reach` past her body in an arc of `arc` degrees, lurching `lurch`
  // tiles forward. Each tears a streak `len` long across the swipe: a hanging one (`hang`: life, rehit, share) stays where it was torn, a
  // flying one (`fly`) leaves at `speed` toward the Wayfarer. Which is which: hashed per swipe at `flyChance` %.
  claw: { swipes: 3, every: .36, reach: 2.3, arc: 150, lurch: .5, len: 2, flyChance: 45,
    hang: { life: 2.8, r: .34, rehit: .7, share: .45 }, fly: { speed: 8.5, life: 1.4, r: .38, share: .5 } },
  // 2. Command Grab: a lane `reach` long and `width` wide drawn through the windup; she lunges along it in `lunge` s. Caught: she lifts the
  // Wayfarer `lift` s, bites at `bite` s (the move's damage), throws `throw` tiles at `release` s. The hold's own clock (`hold`) is the
  // backstop: the Wayfarer is let go then whatever else happens. A whiff costs her `whiff` s more recovery.
  grab: { reach: 4.4, width: .95, lunge: .3, lift: .4, bite: .7, release: 1.05, hold: 1.4, throw: 3.4, carry: 1.05, whiff: .6 },
  // 3. Blade Tail: STAB along a lane `stab.reach` long (`stab.width`), or SWEEP an arc of `sweep.arc` degrees `sweep.reach` round her.
  tail: { stab: { reach: 4.6, width: .8, share: 1 }, sweep: { reach: 3.1, arc: 240, share: .8 }, modes: { stab: 50, sweep: 50 } },
  // 4. Acid Volley: `count` globs, `stagger` s apart, each in flight `flight` s to its marked spot (the first `onYou` on the Wayfarer, the
  // rest `ring` tiles round her), striking in `r` and leaving a pool of `pool.r` that lasts `pool.life` s (a burn every `pool.tick` s).
  acid: { count: 4, stagger: .2, flight: .95, r: .6, onYou: 2, ring: [1.3, 3.3], pool: { r: 1.15, life: 6.5, tick: .6, share: .1 } },
  // The armour corrosion: in a pool the Wayfarer gains `gain` stacks a second, up to `max`; out of every pool they hold `hold` s, then
  // ebb one stack every `ebb` s. Each stack strips `armor` of her gear's damage reduction and adds `taken` to the damage she takes.
  corrosion: { gain: 1.5, max: 6, hold: 1.2, ebb: 1.4, armor: .08, taken: .03,
    icon: { plate: "#f1ece6", acid: "#b8ff3a", rim: "#5a0d14", track: "rgba(40,6,10,.55)", glow: "#ff3b4e", size: .3, lift: 1.95 } },
  // 5. Shatter Step: she breaks apart over `vanish` s and gathers again after `gone` s; each strike's mark is shown `warn` s (followed until
  // `lockAt` s before it lands). `chain`: how many strikes a move makes (hashed from the list). The ways she comes back (by `modes` weight):
  // BELOW (up out of the ground under the Wayfarer, `below.r`), SKY (down out of the sky, `sky.r`, from `sky.height`), FLANK (from a new
  // side `flank.dist` tiles off, the side at least `flank.turn` radians round from where she stood, lunging `flank.length` along a lane
  // `flank.width` wide). ESCAPE (pressed: `escape.hurt` of her health lost within `escape.window` s, or the Wayfarer within `escape.close`
  // tiles for `escape.closeFor` s): she gathers `escape.dist` tiles away, never on the Wayfarer, at most once every `escape.gap` s.
  blink: { vanish: .32, gone: .25, warn: .7, lockAt: .22, chain: [1, 2, 2, 3], modes: { below: 36, sky: 30, flank: 34 },
    below: { r: 1.45, share: 1 }, sky: { r: 1.65, height: 7, share: 1.1 }, flank: { dist: 3.6, turn: 1.4, length: 5, width: .95, time: .26, share: .9 },
    escape: { hurt: .08, window: 3, close: 1.6, closeFor: 2.2, dist: [6.5, 9], gap: 9 } },
  // 6. Twin-Fist Fall: a crouch, a leap of `time` s `height` high to the marked circle (at most `max` tiles; followed until `lockAt` s
  // before she lands), both fists down: `r` round her, then a shockwave ring out at `ring.speed` to `ring.max`, `ring.width` deep (jumpable).
  fists: { time: .62, height: 2.6, max: 5.5, r: 1.7, lockAt: .18, follow: 4, ring: { speed: 6, max: 6.5, width: .55, share: .55 } },
  // 7. The Frenzy: `slams` slams `every` s apart, `perArm` with one arm then the rest with the other, each lurching `lurch` forward and
  // landing `reach` tiles before her in `r`. Each slam's spot is marked from the moment the slam before it lands.
  frenzy: { slams: 6, perArm: 3, every: .4, reach: 1.45, r: 1.05, lurch: .65, firstWarn: .55 },
  // 8. Stalking Lunge: she runs at the Wayfarer at `run` × her pace for at most `stalk` s (until within `near` tiles), plants herself for
  // `warn` s with the lane marked, then lunges `reach` tiles in `time` s along it (`width` wide).
  chase: { stalk: 1.6, run: 2.2, near: 3.4, warn: .55, reach: 5.2, time: .28, width: .95 },
  text: {
    grab: "Her hand closes round you and lifts you off the ground!",
    escape: "She cracks apart into porcelain shards and red mist, and gathers herself again out of your reach.",
    blink: "Her body shatters into falling plates and red mist. Where will she come back?",
    corrode: "The acid eats into your armour!",
    cleaned: "Your armour stops hissing.",
  },
};
// The moves (spread into monster-pack.ts ATTACK_MODULES). Times are seconds; `damage` multiplies her damage. The big hits (the grab's bite,
// the Shatter Step's strikes, the Twin-Fist Fall, the tail's stab) take a third of a strong build's health or more; the rest chip.
export const QUEEN_ATTACKS = {
  queenClaw: { id: "queenClaw", name: "Claw Streaks", range: [0, 3], cooldown: 4, windup: .55, active: 1.2, recover: .55, damage: .55, tags: ["melee"], text: "Three raking swipes, arm by arm, each tearing a glowing streak in the air. Some streaks hang where they were torn; others fly at you. Roll through the swipes, then keep clear of the streaks." },
  queenGrab: { id: "queenGrab", name: "Command Grab", range: [1, 4.6], cooldown: 9, windup: .75, active: 1.5, recover: .7, damage: 1.65, tags: ["grab", "melee"], text: "She draws back her open hand, a lane marked before her, and lunges. Dodge through it. Caught, you are lifted, bitten and thrown." },
  queenTail: { id: "queenTail", name: "Blade Tail", range: [0, 4.8], cooldown: 5.5, windup: .65, active: .35, recover: .6, damage: 1, tags: ["melee"], text: "Her bladed tail rises over her shoulder: it stabs along the marked lane, or she spins and it sweeps round through the wide marked arc." },
  queenAcid: { id: "queenAcid", name: "Acid Volley", range: [2.5, 11], cooldown: 9, windup: .75, active: 1.2, recover: .6, damage: .5, tags: ["ranged", "ground"], text: "She rears and spits globs of acid onto marked spots. Each leaves a pool that eats into your armour while you stand in it." },
  queenBlink: { id: "queenBlink", name: "Shatter Step", range: [2, 14], cooldown: 10, windup: .5, active: 3.4, recover: .65, damage: 1.25, tags: ["teleport", "ground"], text: "Her body breaks apart into porcelain shards and red mist. She gathers again up out of the ground under you, down out of the sky, or from a new side with a lunge; she may do it again, and again. Watch the marks." },
  queenFists: { id: "queenFists", name: "Twin-Fist Fall", range: [1.5, 7], cooldown: 10, windup: .7, active: 1.4, recover: .9, damage: 1.5, tags: ["leap", "ground"], text: "She crouches and leaps, and drives both fists into the marked circle; a shockwave ring runs out from it. Leave the circle, then jump the ring." },
  queenFrenzy: { id: "queenFrenzy", name: "The Frenzy", range: [0, 3.6], cooldown: 12, windup: .7, active: 2.8, recover: 1, damage: .7, tags: ["melee"], text: "She drops low and erupts: three savage slams with one arm, then three with the other, lurching forward with each. Back away from the marks, or roll out to her side." },
  queenChase: { id: "queenChase", name: "Stalking Lunge", range: [4, 13], cooldown: 7, windup: .3, active: 2.4, recover: .6, damage: 1, tags: ["charge"], text: "She runs you down, impossibly fast, then plants herself and lunges along the marked lane. Step off the lane when she stops." },
};
export const QUEEN_MOVES = Object.keys(QUEEN_ATTACKS);

// ---------------------------------------------------------------- the shared helpers monster-pack.ts hands over
let K = null;
export function installQueenKit(kit) { K = kit; }
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const wrapAngle = (a) => ((a % TAU) + TAU * 1.5) % TAU - Math.PI;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
export const isQueen = (e) => e?.kind === QUEEN_KIND;
export function queenHeading(e) { const h = e.queenHeading; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.queenHeading = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.queenHeading; }
function face(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = queenHeading(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
function turnToward(e, x, y, rate, dt) { const h = queenHeading(e), cur = Math.atan2(h.y, h.x), diff = wrapAngle(Math.atan2(y - e.y, x - e.x) - cur), a = cur + Math.max(-rate * dt, Math.min(rate * dt, diff)); face(e, Math.cos(a), Math.sin(a)); }
const dmg = (e, id, share = 1) => Math.max(1, Math.ceil(K.damageOf(e, id) * share));
const solid = (w, x, y) => !!w.tileOpen && !w.tileOpen(x + .5, y + .5);
const open = (w, x, y) => !w.open || w.open(x, y);
const A_ = (id) => QUEEN_ATTACKS[id];
function hit(e, w, n, id, opts = null) { return !!w.hurt(e, n, opts ? { ...opts, source: id } : { source: id }); }
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l)), dx = px - (ax + vx * t), dy = py - (ay + vy * t); return hyp(dx, dy); }
// Distance of the Wayfarer from a lane from (x, y) along (ux, uy), `len` long; Infinity behind its start or past its end.
function laneDist(px, py, x, y, ux, uy, len) { const along = (px - x) * ux + (py - y) * uy; if (along < -.3 || along > len + .3) return Infinity; return Math.abs((px - x) * -uy + (py - y) * ux); }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
export function queenPools(e) {
  if (e.queenFx && e.queenFx.v === QUEEN.version) return e.queenFx;
  const C = QUEEN.caps;
  const fx = {
    v: QUEEN.version, seq: 0,
    // a streak hanging in the air where a claw tore it: its two ends, its age, its life, its blow and its rehit clock
    streaks: pool(C.streaks, () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, t: 0, life: 0, r: 0, dmg: 0, gap: 0 })),
    // a streak flying: its centre, velocity, half-length along its flight, life left, radius and blow
    shards: pool(C.shards, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, half: 0, left: 0, r: 0, dmg: 0, life: 0 })),
    // an acid glob in flight to its marked spot
    globs: pool(C.globs, () => ({ on: false, fx: 0, fy: 0, tx: 0, ty: 0, t: 0, total: 0, delay: 0, dmg: 0, r: 0 })),
    // an acid pool: where, how big, its age and life, its burn and burn clock
    pools: pool(C.pools, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, life: 0, dmg: 0, tick: 0 })),
    // a shockwave ring running out
    rings: pool(C.rings, () => ({ on: false, x: 0, y: 0, r: 0, max: 0, speed: 0, width: 0, dmg: 0, hit: false })),
    // drawn only: 0 an impact, 1 she breaks apart, 2 she gathers again, 3 an acid splash, 4 a bite
    bursts: pool(C.bursts, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, total: 0, kind: 0 })),
  };
  e.queenFx = fx; return fx;
}
function take(list) { for (let i = 0; i < list.length; i++) if (!list[i].on) return list[i]; return null; }
export function queenLive(e, kind) {
  const F = e?.queenFx; if (!F) return 0; const L = F[kind]; if (!L || !Array.isArray(L)) return 0;
  let n = 0; for (let i = 0; i < L.length; i++) if (L[i].on) n++; return n;
}
export function clearQueenPools(e) { const F = e.queenFx; if (!F) return; for (const k of ["streaks", "shards", "globs", "pools", "rings", "bursts"]) for (const q of F[k]) q.on = false; }
// The pose contract's resting values.
export const queenPoseDefaults = () => ({ queenPose: null, queenArm: "R", queenSwing: 0, queenAir: 0, queenHide: 0 });
// A reload: no move or hazard resumes mid-way (its pools are cleared, she stands whole on the ground); her heading is kept. Whatever she
// held is let go on her next frame (queenFrame: the grab's guard).
export function resetQueenRuntime(e) { Object.assign(e, queenPoseDefaults()); clearQueenPools(e); e.aloft = false; e.untargetable = false; delete e.queenPress; return e; }
function burst(e, x, y, r, kind, total = .45) { const q = take(queenPools(e).bursts); if (!q) return; q.on = true; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; q.kind = kind; }
function streakAt(e, x0, y0, x1, y1, n) { const H = QUEEN.claw.hang, q = take(queenPools(e).streaks); if (!q) return false; q.on = true; q.x0 = x0; q.y0 = y0; q.x1 = x1; q.y1 = y1; q.t = 0; q.life = H.life; q.r = H.r; q.dmg = n; q.gap = 0; return true; }
function shardAt(e, x, y, vx, vy, half, n) { const Fl = QUEEN.claw.fly, q = take(queenPools(e).shards); if (!q) return false; q.on = true; q.x = x; q.y = y; q.vx = vx; q.vy = vy; q.half = half; q.left = Fl.life; q.life = Fl.life; q.r = Fl.r; q.dmg = n; return true; }
function globAt(e, fx, fy, tx, ty, total, delay, n) { const q = take(queenPools(e).globs); if (!q) return false; q.on = true; q.fx = fx; q.fy = fy; q.tx = tx; q.ty = ty; q.t = 0; q.total = total; q.delay = delay; q.dmg = n; q.r = QUEEN.acid.r; return true; }
function poolAt(e, x, y, n) { const P = QUEEN.acid.pool, F = queenPools(e); let q = take(F.pools); if (!q) { q = F.pools[0]; for (const z of F.pools) if (z.t / z.life > q.t / q.life) q = z; } q.on = true; q.x = x; q.y = y; q.r = P.r; q.t = 0; q.life = P.life; q.dmg = n; q.tick = 0; } // full: the oldest gives way
function ringAt(e, x, y, n) { const R = QUEEN.fists.ring, q = take(queenPools(e).rings); if (!q) return; q.on = true; q.x = x; q.y = y; q.r = .4; q.max = R.max; q.speed = R.speed; q.width = R.width; q.dmg = n; q.hit = false; }
// Whether (x, y) lies in a live acid pool of hers (the corrosion's test; also the art's).
export function inQueenPool(e, x, y) { const F = e?.queenFx; if (!F) return false; for (const q of F.pools) if (q.on && hyp(x - q.x, y - q.y) <= q.r * poolShrink(q)) return true; return false; }
export const poolShrink = (q) => 1 - .25 * Math.max(0, (q.t / (q.life || 1) - .7) / .3); // the last 30% of its life it shrinks a quarter

// ---------------------------------------------------------------- every frame: the pools
function tickPools(e, w) {
  const F = queenPools(e), dt = w.dt, p = w.player;
  for (const q of F.streaks) { if (!q.on) continue; q.t += dt; q.gap -= dt; if (q.t >= q.life) { q.on = false; continue; }
    if (q.gap <= 0 && segDist(p.x, p.y, q.x0, q.y0, q.x1, q.y1) <= q.r + .22 && hit(e, w, q.dmg, "queenClaw")) q.gap = QUEEN.claw.hang.rehit; }
  for (const q of F.shards) { if (!q.on) continue; q.left -= dt; const ox = q.x, oy = q.y; q.x += q.vx * dt; q.y += q.vy * dt;
    if (q.left <= 0 || solid(w, q.x, q.y)) { q.on = false; burst(e, q.x, q.y, .5, 0, .3); continue; }
    const m = hyp(q.vx, q.vy) || 1, ux = -q.vy / m * q.half, uy = q.vx / m * q.half; // the streak lies across its flight
    if (segDist(p.x, p.y, ox - ux, oy - uy, q.x + ux, q.y + uy) <= q.r + .2) { q.on = false; hit(e, w, q.dmg, "queenClaw"); burst(e, q.x, q.y, .5, 0, .3); } }
  for (const q of F.globs) { if (!q.on) continue; if (q.delay > 0) { q.delay -= dt; continue; } q.t += dt; if (q.t < q.total) continue;
    q.on = false; if (hyp(p.x - q.tx, p.y - q.ty) <= q.r + .15) hit(e, w, q.dmg, "queenAcid"); burst(e, q.tx, q.ty, QUEEN.acid.pool.r, 3, .5);
    if (!solid(w, q.tx, q.ty)) poolAt(e, q.tx, q.ty, Math.max(1, Math.ceil(q.dmg * QUEEN.acid.pool.share / QUEEN_ATTACKS.queenAcid.damage))); }
  for (const q of F.pools) { if (!q.on) continue; q.t += dt; q.tick -= dt; if (q.t >= q.life) { q.on = false; continue; }
    if (q.tick <= 0 && hyp(p.x - q.x, p.y - q.y) <= q.r * poolShrink(q)) { q.tick = QUEEN.acid.pool.tick; hit(e, w, q.dmg, "queenAcidPool", { jumpable: true }); } }
  for (const q of F.rings) { if (!q.on) continue; q.r += q.speed * dt; if (q.r >= q.max) { q.on = false; continue; }
    const d = hyp(p.x - q.x, p.y - q.y); if (!q.hit && Math.abs(d - q.r) <= q.width) { q.hit = true; hit(e, w, q.dmg, "queenFists", { jumpable: true }); } }
  for (const q of F.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  // the corrosion: the game's hook adds stacks while the Wayfarer stands in a pool (headless worlds without the hook skip it)
  if (w.queenCorrode) w.queenCorrode(inQueenPool(e, p.x, p.y), dt);
}

// ---------------------------------------------------------------- every frame (before the shared brain)
// Her pools, her vanish, and the grab's guard. True when her frame is spent (dead: her hazards are gone with her, and she lets go).
export function queenFrame(e, s, w) {
  if (!(w.dt > 0)) return false;
  const holding = !!(s && s.attack === "queenGrab" && s.data?.caught && !s.data.thrown);
  if (w.held?.(e) && (!holding || e.dead || !(w.player.hp > 0))) { w.release?.(e); if (s?.data) s.data.thrown = true; } // never held without her grab
  if (e.dead) { clearQueenPools(e); e.queenAir = 0; e.queenHide = 0; e.untargetable = false; return true; }
  if (!e.queenHeading) face(e, w.player.x - e.x, w.player.y - e.y);
  tickPools(e, w);
  if (s?.attack !== "queenBlink" && e.queenHide > 0) { e.queenHide = Math.max(0, e.queenHide - w.dt / QUEEN.blink.vanish); if (e.queenHide <= 0) e.untargetable = false; } // a Shatter Step cut short: she gathers where she is
  if (s?.attack !== "queenFists" && e.queenAir > 0 && s?.attack !== "queenBlink") { e.queenAir = 0; e.aloft = false; }
  return false;
}

// ---------------------------------------------------------------- the moves
function aimPoint(from, t, reach, out) { const dx = t.x - from.x, dy = t.y - from.y, m = hyp(dx, dy); if (m <= reach) { out.x = t.x; out.y = t.y; } else { out.x = from.x + dx / m * reach; out.y = from.y + dy / m * reach; } return out; }
function landing(e, w, to) { if (open(w, to.x, to.y)) return { x: to.x, y: to.y }; for (let r = .5; r <= 2.5; r += .5) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, x = to.x + Math.cos(a) * r, y = to.y + Math.sin(a) * r; if (open(w, x, y)) return { x, y }; } return { x: e.x, y: e.y }; }
// A lurch: a short step along (ux, uy), stopped by walls.
function lurch(e, w, ux, uy, dist) { const n = Math.max(1, Math.ceil(dist / .25)); for (let i = 0; i < n; i++) if (!w.move(e, ux * dist / n, uy * dist / n)) break; }
// The ways she comes back from a Shatter Step, by weight; and how many strikes a move makes. Hashed per move and strike: pure.
export function queenBlinkMode(e, seq, i) { const M = QUEEN.blink.modes, total = M.below + M.sky + M.flank, r = hashSeed(`${e?.id}:queen-blink:${seq}:${i}`) % total; return r < M.below ? "below" : r < M.below + M.sky ? "sky" : "flank"; }
export function queenBlinkChain(e, seq) { const C = QUEEN.blink.chain; return C[hashSeed(`${e?.id}:queen-chain:${seq}`) % C.length]; }
export function queenTailMode(e, seq) { const M = QUEEN.tail.modes; return hashSeed(`${e?.id}:queen-tail:${seq}`) % (M.stab + M.sweep) < M.stab ? "stab" : "sweep"; }
export function queenStreakFlies(e, seq, i) { return hashSeed(`${e?.id}:queen-streak:${seq}:${i}`) % 100 < QUEEN.claw.flyChance; }
// The side a FLANK strike comes from: an angle round the Wayfarer at least `turn` from the side the Queen stood on (hashed which way). Pure.
export function queenFlankAngle(e, seq, i, from, p) { const F = QUEEN.blink.flank, base = Math.atan2(from.y - p.y, from.x - p.x), k = frac(`${e?.id}:queen-flank:${seq}:${i}`), sign = k < .5 ? 1 : -1; return base + sign * (F.turn + (Math.PI - F.turn) * (k < .5 ? k * 2 : (k - .5) * 2)); }
const P0 = { x: 0, y: 0 };

export const QUEEN_START = {
  queenClaw(e, s) { const C = QUEEN.claw; s.windupTotal = s.t; s.data.n = 0; s.data.next = 0; s.tele = { type: "arc", aim: s.data.aim, radius: K.bodyRadius(e) + C.reach, arc: C.arc }; e.queenPose = "clawWind"; e.queenArm = (e.queenSwing || 0) % 2 ? "L" : "R"; face(e, s.data.aim.x, s.data.aim.y); },
  queenGrab(e, s, w) { const G = QUEEN.grab, d = s.data; s.windupTotal = s.t; d.caught = false; d.thrown = false; d.held = 0; d.lunge = 0; s.tele = { type: "lane", aim: d.aim, length: K.rayLength(w, e, d.aim, G.reach + K.bodyRadius(e)), width: G.width * 2 }; e.queenPose = "grabWind"; face(e, d.aim.x, d.aim.y); },
  queenTail(e, s, w) { const T = QUEEN.tail, d = s.data; s.windupTotal = s.t; d.mode = queenTailMode(e, s.seq);
    s.tele = d.mode === "stab" ? { type: "lane", aim: d.aim, length: K.rayLength(w, e, d.aim, T.stab.reach + K.bodyRadius(e)), width: T.stab.width * 2 } : { type: "arc", aim: d.aim, radius: K.bodyRadius(e) + T.sweep.reach, arc: T.sweep.arc }; // the sweep: she spins, the blade whipping round through the arc toward the Wayfarer
    e.queenPose = "tailWind"; face(e, d.mode === "stab" ? -d.aim.x : d.aim.x, d.mode === "stab" ? -d.aim.y : d.aim.y); }, // the stab: she turns her back and brings the blade over her shoulder
  queenAcid(e, s, w) { s.windupTotal = s.t; s.tele = { type: "brace" }; s.data.marks = acidMarks(e, s, w); e.queenPose = "spitWind"; face(e, s.data.aim.x, s.data.aim.y); },
  queenBlink(e, s, w) { const d = s.data; s.windupTotal = s.t; d.escape = !!e.queenEscapeNext; delete e.queenEscapeNext; d.n = 0; d.chain = d.escape ? 1 : queenBlinkChain(e, s.seq); d.step = "out"; d.left = 0; d.mark = { x: 0, y: 0 }; d.from = { x: e.x, y: e.y }; d.mode = null; s.tele = { type: "brace" }; e.queenPose = "vanish"; if (!d.escape) w.say?.(QUEEN.text.blink); },
  queenFists(e, s) { const F = QUEEN.fists, d = s.data; s.windupTotal = s.t; d.left = 0; d.landed = false; d.mark = aimPoint(e, d.target, F.max, { x: 0, y: 0 }); d.from = { x: e.x, y: e.y }; s.tele = { type: "circle", x: d.mark.x, y: d.mark.y, radius: F.r }; e.queenPose = "fistCrouch"; face(e, d.aim.x, d.aim.y); },
  queenFrenzy(e, s) { const Fz = QUEEN.frenzy, d = s.data; s.windupTotal = s.t; d.n = 0; d.next = 0; d.spot = { x: e.x + d.aim.x * (K.bodyRadius(e) + Fz.reach), y: e.y + d.aim.y * (K.bodyRadius(e) + Fz.reach) }; s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: Fz.r }; e.queenPose = "frenzyWind"; e.queenArm = "R"; face(e, d.aim.x, d.aim.y); },
  queenChase(e, s) { const d = s.data; s.windupTotal = s.t; d.step = "run"; d.left = QUEEN.chase.stalk; d.lane = null; s.tele = null; e.queenPose = "stalk"; face(e, d.aim.x, d.aim.y); },
};
function acidMarks(e, s, w) {
  const Ac = QUEEN.acid, t = s.data.target, out = [];
  for (let i = 0; i < Ac.count; i++) {
    if (i < Ac.onYou) { out.push({ x: t.x + (i ? (frac(`${e.id}:queen-acid-near:${s.seq}`) - .5) * 1.4 : 0), y: t.y + (i ? (frac(`${e.id}:queen-acid-near2:${s.seq}`) - .5) * 1.4 : 0) }); continue; }
    const k = `${e.id}:queen-acid:${s.seq}:${i}`, a = frac(k) * TAU, r = Ac.ring[0] + (Ac.ring[1] - Ac.ring[0]) * frac(`${k}:r`), x = t.x + Math.cos(a) * r, y = t.y + Math.sin(a) * r; if (open(w, x, y)) out.push({ x, y }); }
  return out;
}
// A Shatter Step's next mark: where the strike lands (BELOW and SKY: on the Wayfarer, followed until it locks; FLANK: the side she comes
// from, the lane running from there through the Wayfarer).
function blinkMark(e, s, w, i) {
  const B = QUEEN.blink, d = s.data, p = w.player; d.mode = d.escape ? "escape" : queenBlinkMode(e, s.seq, i);
  if (d.mode === "escape") { const E = B.escape, a0 = Math.atan2(e.y - p.y, e.x - p.x);
    for (let k = 0; k < 10; k++) { const key = `${e.id}:queen-escape:${s.seq}:${k}`, a = a0 + (frac(key) - .5) * Math.PI * (1 + k / 5), r = E.dist[0] + (E.dist[1] - E.dist[0]) * frac(`${key}:r`), x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r;
      if (open(w, x, y)) { d.mark.x = x; d.mark.y = y; s.tele = null; return; } }
    d.mark.x = e.x; d.mark.y = e.y; s.tele = null; return; }
  if (d.mode === "flank") { const F = B.flank, a = queenFlankAngle(e, s.seq, i, d.from, p); let x = p.x + Math.cos(a) * F.dist, y = p.y + Math.sin(a) * F.dist;
    if (!open(w, x, y)) { const l = landing(e, w, { x, y }); x = l.x; y = l.y; }
    d.mark.x = x; d.mark.y = y; const ux = p.x - x, uy = p.y - y, m = hyp(ux, uy) || 1; d.dir = { x: ux / m, y: uy / m };
    s.tele = { type: "lane", aim: d.dir, length: F.length, width: F.width * 2, x, y }; return; }
  d.mark.x = p.x; d.mark.y = p.y; s.tele = { type: "circle", x: p.x, y: p.y, radius: d.mode === "sky" ? B.sky.r : B.below.r };
}
export const QUEEN_RUN = {
  queenClaw(e, s, w) {
    const C = QUEEN.claw, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; d.next = 0; K.toPhase(s, "active", A_("queenClaw").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) e.queenPose = null; return; }
    d.next -= w.dt;
    if (d.n < C.swipes && d.next <= 0) {
      const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; d.aim.x = dx / m; d.aim.y = dy / m; face(e, d.aim.x, d.aim.y);
      e.queenSwing = (e.queenSwing || 0) + 1; e.queenArm = e.queenSwing % 2 ? "R" : "L"; e.queenPose = "claw"; lurch(e, w, d.aim.x, d.aim.y, C.lurch);
      const reach = K.bodyRadius(e) + C.reach, a = Math.abs(wrapAngle(Math.atan2(p.y - e.y, p.x - e.x) - Math.atan2(d.aim.y, d.aim.x)));
      if (hyp(p.x - e.x, p.y - e.y) <= reach + .2 && a <= C.arc * Math.PI / 360) hit(e, w, dmg(e, "queenClaw"), "queenClaw");
      // the streak: torn across the swipe, a little before her
      const side = e.queenArm === "R" ? 1 : -1, cx = e.x + d.aim.x * (K.bodyRadius(e) + C.reach * .6), cy = e.y + d.aim.y * (K.bodyRadius(e) + C.reach * .6), tx = -d.aim.y * side, ty = d.aim.x * side, h = C.len / 2, tilt = .35;
      const ax = cx + (tx + d.aim.x * tilt) * h, ay = cy + (ty + d.aim.y * tilt) * h, bx = cx - (tx + d.aim.x * tilt) * h, by = cy - (ty + d.aim.y * tilt) * h;
      if (queenStreakFlies(e, s.seq, d.n)) shardAt(e, cx, cy, d.aim.x * C.fly.speed, d.aim.y * C.fly.speed, h, dmg(e, "queenClaw", C.fly.share));
      else streakAt(e, ax, ay, bx, by, dmg(e, "queenClaw", C.hang.share));
      d.n++; d.next = C.every; }
    if (d.n >= C.swipes && d.next <= C.every * .4 || s.t <= 0) K.toPhase(s, "recover", A_("queenClaw").recover);
  },
  queenGrab(e, s, w) {
    const G = QUEEN.grab, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.queenPose = "grabLunge"; d.lunge = 0; K.toPhase(s, "active", A_("queenGrab").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) e.queenPose = null; return; }
    if (!d.caught) { // the lunge: along its lane, the open hand before her
      d.lunge += w.dt; const step = (G.reach / G.lunge) * w.dt; if (d.lunge <= G.lunge) lurch(e, w, d.aim.x, d.aim.y, step);
      const hx = e.x + d.aim.x * (K.bodyRadius(e) + .45), hy = e.y + d.aim.y * (K.bodyRadius(e) + .45);
      if (hyp(p.x - hx, p.y - hy) <= G.width && p.hp > 0 && w.spinoHold?.(e, G.hold)) { d.caught = true; d.held = 0; e.queenPose = "grabHold"; w.say?.(QUEEN.text.grab); return; }
      if (d.lunge > G.lunge + .08) { e.queenPose = "recover"; K.toPhase(s, "recover", A_("queenGrab").recover + G.whiff); }
      return; }
    // caught: lift, bite, throw; it always ends in a release
    d.held += w.dt;
    if (!d.thrown && !(p.hp > 0)) { w.release?.(e); d.thrown = true; K.toPhase(s, "recover", A_("queenGrab").recover); return; }
    const k = Math.min(1, d.held / G.lift), hx = e.x + d.aim.x * (K.bodyRadius(e) + G.carry * (1 - .35 * k)), hy = e.y + d.aim.y * (K.bodyRadius(e) + G.carry * (1 - .35 * k));
    if (!d.thrown) w.carry?.(hx, hy);
    if (!d.bit && d.held >= G.bite) { d.bit = true; e.queenPose = "grabBite"; hit(e, w, dmg(e, "queenGrab"), "queenGrab", { piercing: true, grab: true }); burst(e, hx, hy, .6, 4, .35); w.shake?.(.2, .2); }
    else if (!d.bit) e.queenPose = "grabHold";
    if (!d.thrown && (d.held >= G.release || s.t <= 0)) { d.thrown = true; e.queenPose = "grabThrow"; w.release?.(e); const a = { x: d.aim.x, y: d.aim.y }; w.throwPlayer?.(e, a, G.throw); K.toPhase(s, "recover", A_("queenGrab").recover); }
  },
  queenTail(e, s, w) {
    const T = QUEEN.tail, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null;
        if (d.mode === "stab") { e.queenPose = "tailStab"; if (laneDist(p.x, p.y, e.x, e.y, d.aim.x, d.aim.y, K.bodyRadius(e) + T.stab.reach) <= T.stab.width) hit(e, w, dmg(e, "queenTail", T.stab.share), "queenTail"); }
        else { e.queenPose = "tailSweep"; const mid = Math.atan2(d.aim.y, d.aim.x), a = Math.abs(wrapAngle(Math.atan2(p.y - e.y, p.x - e.x) - mid)); if (hyp(p.x - e.x, p.y - e.y) <= K.bodyRadius(e) + T.sweep.reach + .2 && a <= T.sweep.arc * Math.PI / 360) hit(e, w, dmg(e, "queenTail", T.sweep.share), "queenTail"); }
        K.toPhase(s, "active", A_("queenTail").active); } return; }
    if (s.phase === "active" && s.t <= 0) K.toPhase(s, "recover", A_("queenTail").recover);
    if (s.phase === "recover" && s.t <= 0) e.queenPose = null;
  },
  queenAcid(e, s, w) {
    const Ac = QUEEN.acid, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { const n = dmg(e, "queenAcid"); let i = 0; for (const m of d.marks) { if (!globAt(e, e.x, e.y, m.x, m.y, Ac.flight, i * Ac.stagger, n)) break; i++; } e.queenPose = "spit"; s.tele = null; K.toPhase(s, "active", A_("queenAcid").active); } return; }
    if (s.phase === "active" && s.t <= 0) K.toPhase(s, "recover", A_("queenAcid").recover);
    if (s.phase === "recover" && s.t <= 0) e.queenPose = null;
  },
  queenBlink(e, s, w) {
    const B = QUEEN.blink, d = s.data, p = w.player;
    if (s.phase === "windup") { e.queenHide = Math.min(1, 1 - Math.max(0, s.t) / (s.windupTotal || 1)); if (e.queenHide > .5) e.untargetable = true;
      if (s.t <= 0) { e.queenHide = 1; e.untargetable = true; burst(e, e.x, e.y, 1.2, 1, .6); d.step = "gone"; d.left = B.gone; K.toPhase(s, "active", A_("queenBlink").active + B.warn * 2); } return; }
    if (s.phase === "recover") { e.queenAir = 0; e.aloft = false; if (e.queenHide > 0) e.queenHide = Math.max(0, e.queenHide - w.dt / B.vanish); if (e.queenHide <= 0) e.untargetable = false; if (s.t <= 0) e.queenPose = null; return; }
    d.left -= w.dt;
    if (d.step === "gone") { if (d.left > 0) return; blinkMark(e, s, w, d.n); d.step = d.mode === "escape" ? "gather" : "warn"; d.left = d.mode === "escape" ? B.vanish : B.warn; if (d.mode === "flank" || d.mode === "escape") { e.x = d.mark.x; e.y = d.mark.y; face(e, p.x - e.x, p.y - e.y); } return; }
    if (d.step === "warn") { // the mark follows the Wayfarer until it locks; she gathers in the air (SKY), under the ground (BELOW), or at the side
      if (d.mode !== "flank" && d.left > B.lockAt) { const k = Math.min(1, w.dt * 6); d.mark.x += (p.x - d.mark.x) * k; d.mark.y += (p.y - d.mark.y) * k; if (s.tele) { s.tele.x = d.mark.x; s.tele.y = d.mark.y; } }
      if (s.tele) s.tele.locked = d.left <= B.lockAt;
      if (d.mode === "sky") { e.x = d.mark.x; e.y = d.mark.y; e.queenAir = B.sky.height * Math.max(0, d.left / B.warn); e.queenHide = Math.max(0, d.left / B.warn - .2); e.queenPose = "emerge"; }
      else if (d.mode === "below") { e.x = d.mark.x; e.y = d.mark.y; e.queenHide = 1; e.queenPose = "emerge"; }
      else { e.queenHide = Math.max(0, d.left / B.warn); e.queenPose = "lungeWind"; face(e, d.dir.x, d.dir.y); }
      if (d.left > 0) return;
      const n = dmg(e, "queenBlink", d.mode === "sky" ? B.sky.share : d.mode === "below" ? B.below.share : B.flank.share); s.tele = null; e.untargetable = false; e.queenHide = 0;
      if (d.mode === "flank") { d.step = "lunge"; d.left = B.flank.time; d.hit = false; e.queenPose = "lunge"; return; }
      const r = d.mode === "sky" ? B.sky.r : B.below.r, at = landing(e, w, d.mark); e.x = at.x; e.y = at.y; e.queenAir = 0;
      if (hyp(p.x - d.mark.x, p.y - d.mark.y) <= r + .15) hit(e, w, n, "queenBlink"); burst(e, d.mark.x, d.mark.y, r, 2, .55); w.shake?.(.22, .25);
      e.queenPose = "fistSlam"; d.after(); return; }
    if (d.step === "lunge") { const F = B.flank; lurch(e, w, d.dir.x, d.dir.y, F.length / F.time * w.dt);
      if (!d.hit && hyp(p.x - e.x, p.y - e.y) <= K.bodyRadius(e) + F.width) { d.hit = true; hit(e, w, dmg(e, "queenBlink", F.share), "queenBlink"); }
      if (d.left <= 0) { e.queenPose = "claw"; d.after(); } return; }
    if (d.step === "gather") { e.queenHide = Math.max(0, d.left / B.vanish); if (e.queenHide < .5) e.untargetable = false; e.queenPose = "emerge"; if (d.left <= 0) { e.queenHide = 0; e.untargetable = false; burst(e, e.x, e.y, 1.1, 2, .5); w.say?.(QUEEN.text.escape); K.toPhase(s, "recover", A_("queenBlink").recover); } return; }
    if (d.step === "pause") { if (d.left > 0) return; e.queenHide = 1; e.untargetable = true; burst(e, e.x, e.y, 1.2, 1, .5); d.from.x = e.x; d.from.y = e.y; d.step = "gone"; d.left = B.gone; return; }
  },
  queenFists(e, s, w) {
    const F = QUEEN.fists, d = s.data, p = w.player;
    if (s.phase === "windup") { track(d, p, s, w, F, s.t <= F.lockAt, e); if (s.t <= 0) { const to = landing(e, w, d.mark); d.from = { x: e.x, y: e.y }; d.to = to; d.left = F.time; e.aloft = true; e.queenPose = "fistLeap"; K.toPhase(s, "active", A_("queenFists").active + F.time); } return; }
    if (s.phase === "recover") { e.queenAir = 0; e.aloft = false; if (s.t <= 0) e.queenPose = null; return; }
    if (!d.landed) { d.left -= w.dt; const k = Math.min(1, 1 - Math.max(0, d.left) / F.time); if (d.left > F.lockAt) { track(d, p, s, w, F, false, d.from); d.to = landing(e, w, d.mark); }
      e.x = d.from.x + (d.to.x - d.from.x) * k; e.y = d.from.y + (d.to.y - d.from.y) * k; e.queenAir = Math.sin(Math.PI * k) * F.height; face(e, d.to.x - d.from.x, d.to.y - d.from.y); e.queenPose = k > .6 ? "fistSlam" : "fistLeap";
      if (d.left <= 0) { d.landed = true; e.x = d.to.x; e.y = d.to.y; e.queenAir = 0; e.aloft = false; e.queenPose = "fistSlam"; s.tele = null;
        if (hyp(p.x - e.x, p.y - e.y) <= F.r + .15) hit(e, w, dmg(e, "queenFists"), "queenFists"); ringAt(e, e.x, e.y, dmg(e, "queenFists", F.ring.share)); burst(e, e.x, e.y, F.r, 0, .5); w.shake?.(.3, .3); }
      return; }
    if (s.t <= 0 || queenLive(e, "rings") === 0) K.toPhase(s, "recover", A_("queenFists").recover);
  },
  queenFrenzy(e, s, w) {
    const Fz = QUEEN.frenzy, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { d.next = 0; K.toPhase(s, "active", A_("queenFrenzy").active + 1); } return; }
    if (s.phase === "recover") { if (s.t <= 0) e.queenPose = null; return; }
    d.next -= w.dt;
    if (d.n < Fz.slams && d.next <= 0) {
      // the slam lands where it was marked; then she lurches on and the next slam's spot is marked ahead of her, toward the Wayfarer
      const r = Fz.r; if (hyp(p.x - d.spot.x, p.y - d.spot.y) <= r + .15) hit(e, w, dmg(e, "queenFrenzy"), "queenFrenzy");
      burst(e, d.spot.x, d.spot.y, r, 0, .35); w.shake?.(.12, .12);
      e.queenSwing = (e.queenSwing || 0) + 1; e.queenArm = d.n < Fz.perArm ? "R" : "L"; e.queenPose = "frenzySlam"; d.n++;
      const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; d.aim.x = dx / m; d.aim.y = dy / m; face(e, d.aim.x, d.aim.y); lurch(e, w, d.aim.x, d.aim.y, Fz.lurch);
      d.spot.x = e.x + d.aim.x * (K.bodyRadius(e) + Fz.reach); d.spot.y = e.y + d.aim.y * (K.bodyRadius(e) + Fz.reach);
      s.tele = d.n < Fz.slams ? { type: "circle", x: d.spot.x, y: d.spot.y, radius: r } : null;
      d.next = Fz.every * (d.n === Fz.perArm ? 1.5 : 1); } // a breath as she changes arms
    if (d.n >= Fz.slams && d.next <= Fz.every * .5 || s.t <= 0) { s.tele = null; K.toPhase(s, "recover", A_("queenFrenzy").recover); }
  },
  queenChase(e, s, w) {
    const C = QUEEN.chase, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) K.toPhase(s, "active", A_("queenChase").active); return; }
    if (s.phase === "recover") { if (s.t <= 0) e.queenPose = null; return; }
    d.left -= w.dt;
    if (d.step === "run") { const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1, step = C.run * (Number(e.speedMultiplier) || 1) * 2.2 * w.dt;
      face(e, dx / m, dy / m); e.queenPose = "stalk"; if (m > C.near) { if (!w.move(e, dx / m * step, dy / m * step)) w.detour?.(e, step); }
      if (m <= C.near || d.left <= 0) { d.step = "warn"; d.left = C.warn; d.lane = { x: dx / m, y: dy / m }; s.tele = { type: "lane", aim: d.lane, length: K.rayLength(w, e, d.lane, C.reach + K.bodyRadius(e)), width: C.width * 2 }; e.queenPose = "lungeWind"; }
      return; }
    if (d.step === "warn") { if (d.left <= 0) { d.step = "lunge"; d.left = C.time; d.hit = false; s.tele = null; e.queenPose = "lunge"; } return; }
    if (d.step === "lunge") { lurch(e, w, d.lane.x, d.lane.y, C.reach / C.time * w.dt);
      if (!d.hit && hyp(p.x - e.x, p.y - e.y) <= K.bodyRadius(e) + C.width) { d.hit = true; hit(e, w, dmg(e, "queenChase"), "queenChase"); }
      if (d.left <= 0) { e.queenPose = "recover"; K.toPhase(s, "recover", A_("queenChase").recover); } }
  },
};
// The Twin-Fist Fall's mark: it follows the Wayfarer (at most `max` from where she leapt) until it locks.
function track(d, p, s, w, F, lock, from) { if (!lock) { const k = Math.min(1, w.dt * F.follow); P0.x = d.mark.x + (p.x - d.mark.x) * k; P0.y = d.mark.y + (p.y - d.mark.y) * k; aimPoint(from, P0, F.max, d.mark); } if (s.tele) { s.tele.x = d.mark.x; s.tele.y = d.mark.y; s.tele.locked = lock; } }
// After each Shatter Step strike: on to the next, or done. Set on the move's data when it starts (a closure made once a move, not a frame).
function blinkAfter(e, s) { return () => { const B = QUEEN.blink, d = s.data; d.n++; if (d.n >= d.chain) { K.toPhase(s, "recover", A_("queenBlink").recover); return; } d.step = "pause"; d.left = .35; }; }
const START_BLINK = QUEEN_START.queenBlink;
QUEEN_START.queenBlink = (e, s, w) => { START_BLINK(e, s, w); s.data.after = blinkAfter(e, s); };

// ---------------------------------------------------------------- readiness
export function queenCan(e, s, w, id) {
  const A = QUEEN_ATTACKS[id]; if (!A) return true;
  const C = QUEEN.caps, live = (k) => queenLive(e, k);
  if (id === "queenClaw") return live("streaks") + QUEEN.claw.swipes <= C.streaks && live("shards") + QUEEN.claw.swipes <= C.shards;
  if (id === "queenAcid") return live("globs") + QUEEN.acid.count <= C.globs;
  if (id === "queenFists") return live("rings") < C.rings;
  if (id === "queenGrab") return !(w.player?.hp <= 0);
  return true;
}

// ---------------------------------------------------------------- every fighting frame, before the shared brain
// She turns toward the Wayfarer between moves (quickly: she is light on her feet), and when pressed she escapes with a Shatter Step.
// `e.queenPress`: { hp (her health a moment ago), lost (health lost in the window, ebbing), close (seconds the Wayfarer has been close) }.
export function queenTick(e, s, w, p, d) {
  const E = QUEEN.blink.escape, P = e.queenPress ||= { hp: e.hp, lost: 0, close: 0, at: -1e9 };
  const lost = Math.max(0, (Number(P.hp) || 0) - (Number(e.hp) || 0)); P.hp = e.hp; P.lost = Math.max(0, P.lost * Math.max(0, 1 - w.dt / E.window) + lost);
  P.close = d <= K.bodyRadius(e) + E.close ? P.close + w.dt : 0;
  if (s.attack || s.broken > 0 || e.hitStun > 0) return false;
  turnToward(e, p.x, p.y, QUEEN.turn, w.dt);
  const now = (Number(w.now) || 0) / 1000, pressed = P.lost >= E.hurt * (Number(e.maxHp) || 1) || P.close >= E.closeFor;
  if (pressed && now - P.at >= E.gap && !e.queenHide) { P.at = now; P.lost = 0; P.close = 0; s.state = "attack"; s.last = "queenBlink"; e.queenEscapeNext = true; K.beginAttack(e, s, "queenBlink", w); return true; }
  return false;
}

// ---------------------------------------------------------------- the armour corrosion (the Wayfarer's status)
const freshCorrosion = () => ({ stacks: 0, quiet: 0 });
const num = (v, lo = 0, hi = Infinity) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
// save.machineQueen: { v, corrosion: { stacks, quiet }, thralls (conversions seen), reinforcements (spawned) } (additive at schema 14,
// normalised in freshSave and migrateSave; unknown fields kept).
export function ensureQueenState(save) {
  if (!save || typeof save !== "object") return { v: 1, corrosion: freshCorrosion(), thralls: 0, reinforcements: 0 };
  const o = save.machineQueen && typeof save.machineQueen === "object" && !Array.isArray(save.machineQueen) ? save.machineQueen : {};
  const c = o.corrosion && typeof o.corrosion === "object" ? o.corrosion : {};
  const corrosion = { ...c, stacks: num(c.stacks, 0, QUEEN.corrosion.max), quiet: num(c.quiet, 0, 1e6) }; if (!(corrosion.stacks > 0)) { corrosion.stacks = 0; corrosion.quiet = 0; }
  save.machineQueen = { ...o, v: 1, corrosion, thralls: Math.floor(num(o.thralls, 0, 1e9)), reinforcements: Math.floor(num(o.reinforcements, 0, 1e9)) };
  return save.machineQueen;
}
export const corrosionStacks = (save) => Math.max(0, Number(save?.machineQueen?.corrosion?.stacks) || 0);
// One frame of the corrosion: `inPool` while the Wayfarer stands in a pool. Returns 1 the frame it begins, -1 the frame it is gone, else 0.
export function tickCorrosion(save, inPool, dt) {
  if (!(dt > 0)) return 0; const C = QUEEN.corrosion, r = ensureQueenState(save).corrosion, was = r.stacks > 0;
  if (inPool) { r.stacks = Math.min(C.max, r.stacks + C.gain * dt); r.quiet = 0; return was ? 0 : 1; }
  if (!was) return 0;
  r.quiet += dt; if (r.quiet > C.hold) r.stacks = Math.max(0, r.stacks - dt / C.ebb);
  if (!(r.stacks > 0)) { r.stacks = 0; r.quiet = 0; return -1; }
  return 0;
}
export function clearCorrosion(save) { ensureQueenState(save).corrosion = freshCorrosion(); }
// The two shares game.ts damageTakenScale multiplies in: the share of her armour's damage reduction stripped, and the extra damage taken.
// Whole stacks only (a stack counts once it is full), so a brush through a pool's edge costs little.
export function corrosionArmorCut(save) { const n = Math.floor(corrosionStacks(save) + 1e-9); return n > 0 ? Math.min(1, n * QUEEN.corrosion.armor) : 0; }
export function corrosionTaken(save) { const n = Math.floor(corrosionStacks(save) + 1e-9); return n > 0 ? n * QUEEN.corrosion.taken : 0; }
// The HUD icon: a cracked porcelain plate with acid eating through it, a ring filling with the stacks. (x, y): the feet in pixels.
export function drawCorrosionIcon(ctx, x, y, s, save, now = 0, quiet = false) {
  const st = corrosionStacks(save); if (!(st > 0)) return false;
  const C = QUEEN.corrosion, I = C.icon, r = s * I.size, cx = x, cy = y - s * I.lift, k = Math.min(1, st / C.max), pulse = quiet ? 1 : .92 + .08 * Math.sin(now / 160);
  ctx.save();
  ctx.lineWidth = Math.max(2, r * .28); ctx.strokeStyle = I.track; ctx.beginPath(); ctx.arc(cx, cy, r * 1.3, 0, TAU); ctx.stroke();
  ctx.strokeStyle = I.glow; ctx.beginPath(); ctx.arc(cx, cy, r * 1.3, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
  // the plate: a shield shape in porcelain, a red rim
  ctx.fillStyle = I.plate; ctx.strokeStyle = I.rim; ctx.lineWidth = Math.max(1, r * .14);
  ctx.beginPath(); ctx.moveTo(cx, cy - r * pulse); ctx.lineTo(cx + r * .8, cy - r * .55); ctx.lineTo(cx + r * .62, cy + r * .45); ctx.lineTo(cx, cy + r * .95); ctx.lineTo(cx - r * .62, cy + r * .45); ctx.lineTo(cx - r * .8, cy - r * .55); ctx.closePath(); ctx.fill(); ctx.stroke();
  // the acid eating through it: green-yellow drips, more with each stack
  ctx.fillStyle = I.acid; const n = Math.min(C.max, Math.ceil(st));
  for (let i = 0; i < n; i++) { const a = -.6 + i * .24, px = cx + Math.sin(a * 2.1) * r * .45, py = cy - r * .3 + (i % 3) * r * .3; ctx.beginPath(); ctx.arc(px, py, r * .13, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = I.rim; ctx.lineWidth = Math.max(1, r * .1); ctx.beginPath(); ctx.moveTo(cx - r * .1, cy - r * .8); ctx.lineTo(cx + r * .12, cy - r * .2); ctx.lineTo(cx - r * .08, cy + r * .3); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.max(8, Math.round(r * .9))}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(Math.floor(st + 1e-9) || 1), cx + r * 1.05, cy + r * .95);
  ctx.restore();
  return true;
}

// ---------------------------------------------------------------- her Echo: the Queen's Etching (echoes.ts ECHOES.machineQueen)
// Each hit the Wayfarer lands etches a corroding mark into the foe: it takes `taken` more damage per mark, up to `max` marks, for
// `seconds` after the last hit; bosses and world beasts take `bigShare` of it. The marks live on the foe (e.queenEtch: { n, until } in
// the game clock's ms): nothing is allocated per hit beyond the first on a foe; nothing is saved (a reload clears it, as the hit window).
export const QUEEN_ECHO = { taken: .04, max: 3, seconds: 3, bigShare: .5 };
// `stretch` (relic-armor.ts relicStatusDuration: the Timemaster's Garb, 1 without it): the window x stretch, set again each hit (never compounding).
export function queenEtch(e, now, stretch = 1) {
  if (!e || e.dead || !Number.isFinite(now)) return 0; const E = QUEEN_ECHO, m = e.queenEtch && typeof e.queenEtch === "object" ? e.queenEtch : (e.queenEtch = { n: 0, until: 0 });
  m.n = m.until > now ? Math.min(E.max, m.n + 1) : 1; m.until = now + E.seconds * 1000 * stretch; return m.n;
}
// Also the Crown's Unfired Queen (crown-finale.ts CROWN.unfired): `e.queenUnfired`, more than 1, multiplies every blow on her. Exactly as
// before on every other creature (the field is set nowhere else).
export function queenEtchScale(e, now) {
  const u = Number(e?.queenUnfired) > 1 ? Number(e.queenUnfired) : 1;
  const m = e?.queenEtch; if (!m || !(m.until > now) || !(m.n > 0)) return u;
  return u * (1 + Math.min(QUEEN_ECHO.max, m.n) * QUEEN_ECHO.taken * (e.boss || e.worldBeast || e.questingBeast ? QUEEN_ECHO.bigShare : 1));
}
