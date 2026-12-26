// The Ancient Ankylosaurus (Tim, 2026-12-02): a roaming world beast, the fifth of the dinosaurs (world-beasts.ts WORLD_BEASTS.ankylo,
// DINO_ROAMING), at the Spinosaurus's and the Earth Apatosaurus's level. A low, broad, armoured four-legged dinosaur, very old: long
// white eyebrows droop over its eyes. Its weapon is its tail and its club, and the earth itself: it slams a wave of earth and rock along
// a winding path, slings rocks with its tail (a quick fan of small ones, or big ones that burst into shards), calls rocks down out of
// the sky, makes a great boulder and rolls it, rides it or bats it about with its tail (a boulder that may split on a wall, or burn and
// leave lava behind it), leaps and slams its tail three times running, and spins on its tail like a top across the ground, flinging
// rocks. It never fights as bones: when it dies it turns to stone where it fell (ankylo-calm.ts, the fossil statue).
//
// This module holds its numbers (ANKYLO), its moves (ANKYLO_ATTACKS, spread into monster-pack.ts ATTACK_MODULES), its START / RUN
// entries, its pools and their physics. monster-pack.ts hands it the shared helpers once (installAnkyloKit) and calls ankyloFrame (every
// frame: its pools), ankyloTick (every fighting frame, before the shared brain: it turns to face its quarry) and ankyloCan (readiness).
//
// Bounded for the phone (ANKYLO.caps): one boulder, at most 5 boulder shards, 16 small rocks, 12 lobbed or falling rocks, 16 lava pools,
// one earth wave and 10 bursts (drawn only) live at once, each in a pool on the beast allocated once (e.ankyloFx); nothing is allocated
// per frame. Every choice is hashed from stable ids (the beast's id, its move count): no Math.random.
//
// The pose contract the art reads (never timing):
//   e.ankyloPose: null | "clubWind" | "club" | "slamRaise" | "slam" | "slingWind" | "sling" | "skyCall" | "skyRoar" | "boulderCharge" |
//     "boulderPush" | "ride" | "batSet" | "bat" | "crouch" | "leap" | "leapSlam" | "spinUp" | "spin" | "dizzy";
//   e.ankyloAir (tiles off the ground); e.ankyloSpin (radians, the whirlwind's turn); e.ankyloRide (true while it stands on its boulder);
//   e.ankyloHeading { x, y }; e.ankyloFx (the pools: rocks, lobs, blasts, shards, lava, wave, boulder).
import { hashSeed } from "./random.js?v=r1451-6fc1bd550525";

const TAU = Math.PI * 2;
export const ANKYLO_KIND = "ankylo";
// Its vitals against the Wayfarer: the same profile shape as a world beast's row (world-beasts.ts beastProfileVitals). Its blows are at the
// dinosaurs' level (damageShare); its health is the Stalker's (`health: "stalker"`, Tim 2026-12-02: less than the other dinosaurs): a full
// build's Gate Revenant health × beast endurance × STALKER.vitals.hpShare, then the regional ramp, as the Stalker's (game.ts stalkerBaseHp).
// hitsToKill and hpPerLevel are kept for the profile's shape (and the sky echoes' share) but do not set its health.
export const ANKYLO_PROFILE = { name: "The Ancient Ankylosaurus", health: "stalker", hitsToKill: 62, hpPerLevel: 28, damageShare: .21, speed: .95, attackGap: .3, staggerResistance: .97 };
export const ANKYLO = {
  version: 1,
  turn: 2.2, /* radians a second its body turns toward the Wayfarer, between moves */
  caps: { rocks: 16, lobs: 12, blasts: 10, shards: 5, lava: 16 },
  // Tail Club (the chip): it swings its club round in an arc of `arc` degrees, `reach` tiles past its body.
  club: { reach: 2.2, arc: 220 },
  // Rockwave (the tail slam wave): it raises its tail (the path drawn on the ground, following the Wayfarer until `lockAt` s before the
  // slam, turning at most `turn` rad/s) and slams it down; a wave of earth and rock runs out along a winding path (`amp` tiles either
  // side, one full wind every `wind` tiles) at `speed` tiles/s for at most `length` tiles, stopping at the first wall. Its hitbox lingers:
  // everything from the front back `linger` tiles heaves, in `radius`; it strikes the Wayfarer once.
  wave: { length: 12, speed: 7, amp: 1.25, wind: 4.4, radius: .9, linger: 2.2, lockAt: .3, turn: 2.2, start: 1.1, samples: 6 },
  // Sling Volley: a quick series of `count` small rocks slung `every` s apart across a fan of `spread` degrees, each flying straight at
  // `speed` tiles/s for `life` s, `radius` round it; a rock hits once and breaks on a wall.
  volley: { count: 8, every: .09, spread: 80, speed: 10, life: 1, radius: .38, reach: 8 },
  // Sling Bombs: `count` great rocks lobbed `stagger` s apart, each landing on its marked spot after `flight` s (the first on the
  // Wayfarer, the rest `ring` tiles round them) and bursting in `radius`; each burst throws `shards` small rocks out round it.
  bombs: { count: 3, stagger: .28, flight: 1.05, radius: 1.3, ring: [1.6, 3.4], shards: 5, shardSpeed: 6.5, shardLife: .7, shardShare: .35 },
  // Old Sky (the meteors): it roars at the sky and `count` rocks fall, one every `every` s, each `warn` s after its spot is marked, bursting
  // in `radius`. The first `onYou` fall where the Wayfarer stands when they are called; the rest `spread` tiles round them.
  meteors: { count: 9, every: .24, warn: 1.05, radius: 1.15, onYou: 3, spread: [1.8, 6.5], height: 9 },
  // The Boulder (its signature): it charges up for the windup, a boulder of `radius` tiles growing beside it, then uses it one of three
  // ways (hashed per move, by `modes` weight): ROLL (sent at the Wayfarer at `speed`), RIDE (it climbs on top and rides it about for `ride.time`
  // s, steering toward the Wayfarer at `ride.turn` rad/s), or BAT (it walks round beside it and bats it at the Wayfarer with its tail `bat.bats`
  // times from new angles, `bat.every` s apart, at `bat.speed`, the boulder slowing by `bat.drag` a second between). The boulder rolls and
  // bounces off walls and solid ground for at most `life` s and `bounces` bounces. A boulder strikes the Wayfarer at most once every `rehit` s.
  // SPLIT: at `split.chance` of boulders, a wall breaks it on its `split.at`-th bounce into `split.count` smaller boulders that bounce on
  // for `split.life` s. EMPOWERED (glowing): at `hot.chance` (`hot.hurt` below half its health), it leaves lava behind every `hot.every` s
  // that burns `hot.life` s (a burn every `hot.tick` s inside it, `hot.share`).
  boulder: { radius: .85, grow: .9, speed: 7.5, life: 6.5, bounces: 7, rehit: .9, push: 1.4, spawn: .35,
    modes: { roll: 40, ride: 30, bat: 30 },
    ride: { time: 4.2, speed: 5.6, turn: 1.4, height: 1.55 },
    bat: { bats: 3, every: 1.25, speed: 9.5, drag: .55, angle: .45, set: .55 },
    split: { chance: .4, at: 1, count: 4, radius: .45, speed: 6.5, life: 3.2, share: .5 },
    hot: { chance: .3, hurt: .6, every: .16, life: 3.4, radius: .7, tick: .5, share: .22 } },
  // Triple Tail Slam: it leaps (at most `max` tiles, `height` high, `time` s in the air), spins and slams its tail down on the marked
  // circle (`radius`, followed until `lockAt` s before it lands), and its momentum carries it into the next leap, `count` in all, `gap` s
  // between them.
  leaps: { count: 3, time: .62, height: 2.2, max: 6.5, radius: 1.6, lockAt: .16, follow: 4, gap: .14 },
  // Tail Whirlwind: it spins on its tail like a top for `time` s, drifting at `speed` tiles/s toward the Wayfarer (wobbling `wobble`), its
  // body striking `radius` past itself (once every `rehit` s), and every `every` s it flings a rock `dist` tiles out along its spin that
  // lands after `flight` s and, by turns (hashed), bursts, leaves lava, or bounces on as a small boulder.
  whirl: { time: 3.6, speed: 3, wobble: .6, radius: .6, rehit: .8, every: .42, dist: [2.5, 5.5], flight: .7, burst: 1.1, lavaShare: .22, kinds: ["burst", "lava", "bounce"] },
  // A small boulder thrown from the whirl: it bounces for `life` s.
  pebble: { radius: .42, speed: 5.5, life: 2.4 },
  // It attacks everything (Tim, 2026-12-02: "he attacks everything, he's vicious"). THE DINO DUEL (dino-duel.ts, its pairs listed last): a duel
  // foe of `kinds` within `sight` draws it; with you within `close` it turns on you only at `youChance` % (`refocus` s between choices,
  // `refocusYou` after choosing you). It keeps `gap` tiles past both bodies; a blow takes at least `share` of the foe's health (the duel's
  // own escalation and hold apply). Its choreography against each foe: `moves`. THE HUNT: any other creature (an ordinary one, another beast)
  // nearer than the Wayfarer and within `hunt.range` tiles is struck with its own moves (`hunt.moves`), each blow at least `hunt.share` of
  // the creature's health. It looks over at most `scan` creatures a choice (bounded), every `refocus` s. The Wayfarer stays its main
  // quarry: a creature is chosen only while it is nearer than her.
  duel: { kinds: ["wildStego", "spinoRex", "earthApato", "pachy"], sight: 16, refocus: 5, refocusYou: 2, close: 6, youChance: 22, share: .035, gap: .5, speed: .9, wait: true,
    moves: {
      wildStego: ["ankyloTailClub", "ankyloLeaps", "ankyloTailWave", "ankyloSlingBombs"],
      spinoRex: ["ankyloTailClub", "ankyloBoulder", "ankyloLeaps", "ankyloWhirl"],
      earthApato: ["ankyloSlingVolley", "ankyloMeteors", "ankyloTailWave", "ankyloTailClub"],
      pachy: ["ankyloTailClub", "ankyloWhirl", "ankyloBoulder", "ankyloSlingVolley"],
    } },
  hunt: { range: 7, scan: 48, refocus: 3, share: .5, moves: ["ankyloTailClub", "ankyloLeaps", "ankyloTailWave", "ankyloSlingVolley"] },
  text: {
    boulder: "It plants its feet and the ground heaves: a great boulder rises out of the earth beside it!",
    ride: "It climbs on top of its boulder and rides it at you!",
    bat: "It swings round beside its boulder: it means to bat it at you with its tail!",
    hot: "The boulder glows like a coal: it leaves fire where it rolls!",
    split: "The boulder bursts on the wall into a hail of smaller ones!",
    sky: "It lifts its old head and roars at the sky, and the sky answers with stone.",
  },
};
// The moves (spread into monster-pack.ts ATTACK_MODULES). Times are seconds; `damage` multiplies the creature's damage. The big hits
// (Rockwave, the Boulder, the Triple Tail Slam) take a third of a strong build's health or more; the rest chip.
export const ANKYLO_ATTACKS = {
  ankyloTailClub: { id: "ankyloTailClub", name: "Tail Club", range: [0, 2.3], cooldown: 3.5, windup: .62, active: .3, recover: .6, damage: .6, tags: ["melee"], text: "It swings its great club round behind it in a wide arc. Step out of the arc or roll through it." },
  ankyloTailWave: { id: "ankyloTailWave", name: "Rockwave", range: [2, 13], cooldown: 7, windup: .95, active: 2.2, recover: .7, damage: 1.35, tags: ["ground"], text: "It raises its tail, its path drawn winding over the ground toward you, and slams it down: a wave of earth and rock runs out along the path, the ground behind it still heaving. Get off the path, or jump the wave." },
  ankyloSlingVolley: { id: "ankyloSlingVolley", name: "Sling Volley", range: [3, 12], cooldown: 6, windup: .7, active: .9, recover: .6, damage: .35, tags: ["ranged"], text: "It whips its tail round like a sling: a quick fan of small rocks, one after another. Dodge through the fan." },
  ankyloSlingBombs: { id: "ankyloSlingBombs", name: "Sling Bombs", range: [3, 13], cooldown: 9, windup: .8, active: 1.3, recover: .7, damage: 1, tags: ["ranged", "ground"], text: "It slings great rocks high: each lands on its marked spot and bursts, throwing smaller rocks out round it." },
  ankyloMeteors: { id: "ankyloMeteors", name: "Old Sky", range: [0, 16], cooldown: 12, windup: 1.1, active: 2.5, recover: .8, damage: 1, tags: ["ranged", "ground"], text: "It roars at the sky and rocks fall all over like meteors, each on a marked spot. Keep moving between the marks." },
  ankyloBoulder: { id: "ankyloBoulder", name: "The Boulder", range: [2, 14], cooldown: 14, windup: 1.4, active: 5.4, recover: 1, damage: 1.55, tags: ["charge"], text: "It charges up and raises a great boulder, then rolls it at you, rides it, or bats it at you with its tail; it bounces off walls. Some burst on a wall into smaller boulders; a glowing one leaves lava where it rolls." },
  ankyloLeaps: { id: "ankyloLeaps", name: "Triple Tail Slam", range: [2.5, 10], cooldown: 10, windup: .75, active: 2.6, recover: 1, damage: 1.25, tags: ["ground", "leap"], text: "It leaps, spins and slams its tail down on the marked circle, and its momentum carries it into a second leap, then a third. Out of each circle as it lands." },
  ankyloWhirl: { id: "ankyloWhirl", name: "Tail Whirlwind", range: [0, 9], cooldown: 13, windup: .8, active: 3.7, recover: 1.1, damage: .7, tags: ["melee", "ranged"], text: "It spins on its tail like a top and comes at you across the ground, flinging rocks that burst, burn or bounce. Keep clear of the spin." },
};

// ---------------------------------------------------------------- the shared helpers monster-pack.ts hands over
let K = null;
export function installAnkyloKit(kit) { K = kit; }
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const wrapAngle = (a) => ((a % TAU) + TAU * 1.5) % TAU - Math.PI;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
export const isAnkylo = (e) => e?.kind === ANKYLO_KIND;
export function ankyloHeading(e) { const h = e.ankyloHeading; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.ankyloHeading = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.ankyloHeading; }
function face(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = ankyloHeading(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
function turnToward(e, x, y, rate, dt) { const h = ankyloHeading(e), cur = Math.atan2(h.y, h.x), diff = wrapAngle(Math.atan2(y - e.y, x - e.x) - cur), a = cur + Math.max(-rate * dt, Math.min(rate * dt, diff)); face(e, Math.cos(a), Math.sin(a)); }
const dmg = (e, id, share = 1) => Math.max(1, Math.ceil(K.damageOf(e, id) * share));
const solid = (w, x, y) => !!w.tileOpen && !w.tileOpen(x + .5, y + .5);
const open = (w, x, y) => !w.open || w.open(x, y);
const A_ = (id) => ANKYLO_ATTACKS[id];
function hit(e, w, n, id, jumpable = false) { return !!w.hurt(e, n, { jumpable, source: id }); }
// The creature it is fighting this frame (its duel foe or its prey: e.pack.ankyloFoe), looked up once a frame by ankyloFrame (a module
// scratch, read by the pools and the moves of the same beast in the same frame), or null.
let FOE = null;
function lookUp(w, id) { if (!id) return null; for (const q of w.enemies || []) if (q.id === id && !q.dead && q.hp > 0) return q; return null; }
// What a move aims at: the creature it fights, else the Wayfarer.
const quarry = (w) => FOE || w.player;
const isRival = (e, q) => !!q && ANKYLO.duel.kinds.includes(q.kind) && !!K.duelPair?.(e, q);
// A blow at (x, y) in `r` on the creature it fights (a duel foe measured to the near side of its bulk; any other: most of its health).
function hitFoe(e, w, x, y, r, n, id) {
  const q = FOE; if (!q || q.dead) return false;
  if (isRival(e, q)) { const at = K.duelReachPoint(e, q); if (hyp(at.x - x, at.y - y) > r + K.bodyRadius(q) * .3) return false; K.woundRival(w, e, q, Math.max(n, Math.ceil((Number(q.maxHp) || 1) * ANKYLO.duel.share))); K.cue?.(w, e, "hit", id, q, { victim: q.kind }); return true; }
  if (hyp(q.x - x, q.y - y) > r + K.bodyRadius(q) * .5) return false;
  w.hurtCreature?.(e, q, Math.max(n, Math.ceil((Number(q.maxHp) || 1) * (bigFoe(q) ? ANKYLO.duel.share : ANKYLO.hunt.share)))); return true; // a beast or an elite: a duel's share, not most of it
}

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
// Every element of a pool has one shape from birth (numbers start as numbers, never undefined), so the loops stay monomorphic.
export function ankyloPools(e) {
  if (e.ankyloFx && e.ankyloFx.v === ANKYLO.version) return e.ankyloFx;
  const C = ANKYLO.caps;
  const fx = {
    v: ANKYLO.version, seq: 0,
    rocks: pool(C.rocks, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, left: 0, r: 0, dmg: 0, src: 0 })),
    // kind: 0 a sling bomb, 1 a meteor, 2 a whirl rock that bursts, 3 one that leaves lava, 4 one that bounces on
    lobs: pool(C.lobs, () => ({ on: false, fx: 0, fy: 0, tx: 0, ty: 0, t: 0, total: 0, delay: 0, dmg: 0, r: 0, kind: 0 })),
    blasts: pool(C.blasts, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, total: 0, hot: false })),
    shards: pool(C.shards, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, r: 0, left: 0, gap: 0, dmg: 0, spin: 0 })),
    lava: pool(C.lava, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, life: 0, dmg: 0, tick: 0 })),
    // mode: 0 roll, 1 ride, 2 bat; grow 0..1 while it rises
    boulder: { on: false, x: 0, y: 0, vx: 0, vy: 0, r: 0, grow: 0, left: 0, bounces: 0, gap: 0, dmg: 0, mode: 0, hot: false, split: false, drop: 0, spin: 0, live: false },
    // the earth wave along its winding path: origin, direction, the front's distance, its length, the dimensions of its wind
    wave: { on: false, ox: 0, oy: 0, dx: 1, dy: 0, d: 0, len: 0, speed: 0, amp: 0, wind: 1, r: 0, hit: false, foeHit: false, dmg: 0, fade: 0, t: 0 },
  };
  e.ankyloFx = fx; return fx;
}
function take(list) { for (let i = 0; i < list.length; i++) if (!list[i].on) return list[i]; return null; }
export function ankyloLive(e, kind) {
  const F = e?.ankyloFx; if (!F) return 0; const L = F[kind]; if (!L) return 0;
  if (!Array.isArray(L)) return L.on ? 1 : 0;
  let n = 0; for (let i = 0; i < L.length; i++) if (L[i].on) n++; return n;
}
export function clearAnkyloPools(e) { const F = e.ankyloFx; if (!F) return; for (const k of ["rocks", "lobs", "blasts", "shards", "lava"]) for (const q of F[k]) q.on = false; F.boulder.on = false; F.boulder.live = false; F.wave.on = false; }
// The pose contract's resting values.
export const ankyloPoseDefaults = () => ({ ankyloPose: null, ankyloAir: 0, ankyloSpin: 0, ankyloRide: false });
// A reload: no move or hazard resumes mid-way (its pools are cleared, it stands on the ground); its heading is kept.
export function resetAnkyloRuntime(e) { Object.assign(e, ankyloPoseDefaults()); clearAnkyloPools(e); e.aloft = false; return e; }

// The earth wave's path: its centre `d` tiles out (out.x, out.y), winding `amp` either side of the line every `wind` tiles. Pure.
export function ankyloWavePoint(W, d, out) {
  const s = W.amp * Math.sin(TAU * d / W.wind);
  out.x = W.ox + W.dx * d - W.dy * s; out.y = W.oy + W.dy * d + W.dx * s; return out;
}
const WP = { x: 0, y: 0 };
// How far the wave can run from (ox, oy) along (dx, dy) before its path meets a wall (at most `max`), stepping `step` tiles.
function waveReach(w, W, max) { for (let d = .5; d <= max; d += .25) { ankyloWavePoint(W, d, WP); if (solid(w, WP.x, WP.y)) return Math.max(0, d - .25); } return max; }

// One body rolling on the ground (a boulder or a shard) for dt: moved along its velocity, bouncing off solid ground (its velocity
// reflected on the axis it met). Returns 1 when it bounced, else 0. The arena edge is solid (tileOpen is false outside the map).
export function ankyloRoll(w, b, dt) {
  let bounced = 0; const steps = Math.max(1, Math.ceil(hyp(b.vx, b.vy) * dt / .3)), sx = b.vx * dt / steps, sy = b.vy * dt / steps;
  for (let i = 0; i < steps; i++) {
    const nx = b.x + sx, lead = sx > 0 ? b.r : -b.r;
    if (sx && solid(w, nx + lead, b.y)) { b.vx = -b.vx; bounced = 1; } else b.x = nx;
    const ny = b.y + sy, leadY = sy > 0 ? b.r : -b.r;
    if (sy && solid(w, b.x, ny + leadY)) { b.vy = -b.vy; bounced = 1; } else b.y = ny;
    if (bounced) break;
  }
  b.spin += hyp(b.vx, b.vy) * dt / Math.max(.2, b.r);
  return bounced;
}
function blast(e, x, y, r, hot = false) { const q = take(ankyloPools(e).blasts); if (!q) return; q.on = true; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = .45; q.hot = hot; }
function lavaAt(e, x, y, n) { const H = ANKYLO.boulder.hot, q = take(ankyloPools(e).lava); if (!q) return; q.on = true; q.x = x; q.y = y; q.r = H.radius; q.t = 0; q.life = H.life; q.dmg = n; q.tick = 0; }
function shardAt(e, x, y, vx, vy, r, life, n) { const q = take(ankyloPools(e).shards); if (!q) return false; q.on = true; q.x = x; q.y = y; q.vx = vx; q.vy = vy; q.r = r; q.left = life; q.gap = 0; q.dmg = n; q.spin = 0; return true; }
function rockAt(e, x, y, vx, vy, life, r, n, src) { const q = take(ankyloPools(e).rocks); if (!q) return false; q.on = true; q.x = x; q.y = y; q.vx = vx; q.vy = vy; q.left = life; q.r = r; q.dmg = n; q.src = src; return true; }
function lobAt(e, fx, fy, tx, ty, total, delay, n, r, kind) { const q = take(ankyloPools(e).lobs); if (!q) return false; q.on = true; q.fx = fx; q.fy = fy; q.tx = tx; q.ty = ty; q.t = 0; q.total = total; q.delay = delay; q.dmg = n; q.r = r; q.kind = kind; return true; }
const ROCK_SRC = ["ankyloSlingVolley", "ankyloSlingBombs"];

// ---------------------------------------------------------------- every frame: the pools
function tickPools(e, w) {
  const F = ankyloPools(e), dt = w.dt, p = w.player;
  for (const q of F.rocks) { if (!q.on) continue; q.left -= dt; const ox = q.x, oy = q.y; q.x += q.vx * dt; q.y += q.vy * dt;
    if (q.left <= 0 || solid(w, q.x, q.y)) { q.on = false; continue; }
    if (segDist(p.x, p.y, ox, oy, q.x, q.y) <= q.r + .25) { q.on = false; hit(e, w, q.dmg, ROCK_SRC[q.src] || "ankyloSlingVolley"); } else if (FOE && hitFoe(e, w, q.x, q.y, q.r + .25, q.dmg, ROCK_SRC[q.src] || "ankyloSlingVolley")) q.on = false; }
  const Bm = ANKYLO.bombs;
  for (const q of F.lobs) { if (!q.on) continue; if (q.delay > 0) { q.delay -= dt; continue; } q.t += dt; if (q.t < q.total) continue;
    q.on = false; const x = q.tx, y = q.ty, d = hyp(p.x - x, p.y - y);
    if (q.kind <= 2) hitFoe(e, w, x, y, q.r + .15, q.dmg, q.kind === 0 ? "ankyloSlingBombs" : q.kind === 1 ? "ankyloMeteors" : "ankyloWhirl");
    if (q.kind === 0) { if (d <= q.r + .15) hit(e, w, q.dmg, "ankyloSlingBombs"); blast(e, x, y, q.r); // a sling bomb bursts and throws shards out round it
      const n = Math.max(1, Math.ceil(q.dmg * Bm.shardShare)), a0 = frac(`${e.id}:ankylo-burst:${F.seq++}`) * TAU;
      for (let i = 0; i < Bm.shards; i++) { const a = a0 + i / Bm.shards * TAU; rockAt(e, x, y, Math.cos(a) * Bm.shardSpeed, Math.sin(a) * Bm.shardSpeed, Bm.shardLife, ANKYLO.volley.radius, n, 1); } }
    else if (q.kind === 1 || q.kind === 2) { if (d <= q.r + .15) hit(e, w, q.dmg, q.kind === 1 ? "ankyloMeteors" : "ankyloWhirl"); blast(e, x, y, q.r); }
    else if (q.kind === 3) { blast(e, x, y, .6, true); lavaAt(e, x, y, q.dmg); }
    else { const P = ANKYLO.pebble, a = frac(`${e.id}:ankylo-pebble:${F.seq++}`) * TAU; shardAt(e, x, y, Math.cos(a) * P.speed, Math.sin(a) * P.speed, P.radius, P.life, q.dmg); } }
  for (const q of F.blasts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  for (const q of F.shards) { if (!q.on) continue; q.left -= dt; q.gap -= dt; if (q.left <= 0) { q.on = false; blast(e, q.x, q.y, q.r); continue; }
    ankyloRoll(w, q, dt); if (q.gap <= 0 && (hyp(p.x - q.x, p.y - q.y) <= q.r + .3 && hit(e, w, q.dmg, "ankyloBoulder") || hitFoe(e, w, q.x, q.y, q.r + .3, q.dmg, "ankyloBoulder"))) q.gap = ANKYLO.boulder.rehit; }
  const H = ANKYLO.boulder.hot;
  for (const q of F.lava) { if (!q.on) continue; q.t += dt; q.tick -= dt; if (q.t >= q.life) { q.on = false; continue; }
    if (q.tick <= 0 && hyp(p.x - q.x, p.y - q.y) <= q.r * (1 - .3 * q.t / q.life) + .15) { q.tick = H.tick; hit(e, w, q.dmg, "ankyloLava", true); }
    else if (q.tick <= 0 && FOE && hitFoe(e, w, q.x, q.y, q.r * (1 - .3 * q.t / q.life) + .15, q.dmg, "ankyloLava")) q.tick = H.tick; }
  waveTick(e, w, F.wave, dt);
  boulderTick(e, w, F, dt);
}
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l)), dx = px - (ax + vx * t), dy = py - (ay + vy * t); return hyp(dx, dy); }
function waveTick(e, w, W, dt) {
  if (!W.on) return; W.t += dt;
  if (W.d < W.len) W.d = Math.min(W.len, W.d + W.speed * dt); else { W.fade += dt; if (W.fade >= ANKYLO.wave.linger / W.speed + .35) { W.on = false; return; } }
  const p = w.player, n = ANKYLO.wave.samples, back = Math.min(W.d, ANKYLO.wave.linger);
  for (let i = 0; i <= n && !(W.hit && (W.foeHit || !FOE)); i++) { ankyloWavePoint(W, W.d - back * i / n, WP);
    if (!W.hit && hyp(p.x - WP.x, p.y - WP.y) <= W.r) { W.hit = true; hit(e, w, W.dmg, "ankyloTailWave", true); }
    if (!W.foeHit && FOE && hitFoe(e, w, WP.x, WP.y, W.r, W.dmg, "ankyloTailWave")) W.foeHit = true; }
}
// The boulder: it rises beside the beast (not yet harmful), then rolls; a ridden one carries the beast. Its wall bounces may split it.
function boulderTick(e, w, F, dt) {
  const b = F.boulder; if (!b.on) return; const B = ANKYLO.boulder, p = w.player;
  if (!b.live) return; // still rising (the attack's windup grows it)
  b.left -= dt; b.gap -= dt;
  if (b.mode === 2) { const k = Math.max(0, 1 - B.bat.drag * dt); b.vx *= k; b.vy *= k; } // batted about, it slows between bats
  if (b.mode === 1 && e.ankyloRide) { const R = B.ride, Q = quarry(w), cur = Math.atan2(b.vy, b.vx), want = Math.atan2(Q.y - b.y, Q.x - b.x), a = cur + Math.max(-R.turn * dt, Math.min(R.turn * dt, wrapAngle(want - cur))); b.vx = Math.cos(a) * R.speed; b.vy = Math.sin(a) * R.speed; }
  const bounced = ankyloRoll(w, b, dt);
  if (bounced) { b.bounces++; blast(e, b.x + Math.sign(b.vx) * b.r * .5, b.y + Math.sign(b.vy) * b.r * .5, .7, b.hot); K?.cue?.(w, e, "land", "ankyloBoulder", b);
    if (b.split && b.bounces >= B.split.at && !e.ankyloRide) { splitBoulder(e, w, F); return; } }
  if (b.hot) { b.drop -= dt; if (b.drop <= 0) { b.drop = B.hot.every; lavaAt(e, b.x, b.y, Math.max(1, Math.ceil(b.dmg * B.hot.share))); } }
  if (b.gap <= 0 && hyp(p.x - b.x, p.y - b.y) <= b.r + .35 && hit(e, w, b.dmg, "ankyloBoulder")) { b.gap = B.rehit; w.push?.(b, B.push, b.r + 1.4); }
  else if (b.gap <= 0 && FOE && hitFoe(e, w, b.x, b.y, b.r + .35, b.dmg, "ankyloBoulder")) b.gap = B.rehit;
  if (b.left <= 0 || b.bounces > B.bounces) { b.on = false; b.live = false; blast(e, b.x, b.y, b.r); if (e.ankyloRide) dismount(e, w); }
}
function splitBoulder(e, w, F) {
  const b = F.boulder, S = ANKYLO.boulder.split, a0 = Math.atan2(b.vy, b.vx), n = Math.max(1, Math.ceil(b.dmg * S.share));
  for (let i = 0; i < S.count; i++) { const a = a0 + (i - (S.count - 1) / 2) * .55; shardAt(e, b.x, b.y, Math.cos(a) * S.speed, Math.sin(a) * S.speed, S.radius, S.life, n); }
  b.on = false; b.live = false; blast(e, b.x, b.y, b.r * 1.2, b.hot); w.say?.(ANKYLO.text.split);
}
function dismount(e, w) { e.ankyloRide = false; e.ankyloAir = 0; e.aloft = false; if (!open(w, e.x, e.y)) { const to = landing(e, w, e); e.x = to.x; e.y = to.y; } }

// ---------------------------------------------------------------- every frame (before the shared brain)
// Its pools. True when its frame is spent (dead: its hazards are gone with it).
export function ankyloFrame(e, s, w) {
  FOE = null; if (!(w.dt > 0)) return false;
  if (e.dead) { clearAnkyloPools(e); e.ankyloAir = 0; e.ankyloRide = false; return true; }
  if (!e.ankyloHeading) face(e, w.player.x - e.x, w.player.y - e.y);
  FOE = s?.ankyloFoe ? lookUp(w, s.ankyloFoe) : null; if (s && s.ankyloFoe && !FOE) s.ankyloFoe = null;
  tickPools(e, w);
  const b = ankyloPools(e).boulder; if (b.on && !b.live && s?.attack !== "ankyloBoulder") b.on = false; // a boulder still rising when its move was cut short sinks back
  if (e.ankyloRide && s?.attack !== "ankyloBoulder") dismount(e, w);
  if (e.ankyloRide) { const b = ankyloPools(e).boulder; if (b.on) { e.x = b.x; e.y = b.y; e.ankyloAir = ANKYLO.boulder.ride.height; face(e, b.vx, b.vy); } else dismount(e, w); }
  return false;
}

// ---------------------------------------------------------------- the moves
function aimPoint(e, t, reach, out) { const max = K.bodyRadius(e) + reach, dx = t.x - e.x, dy = t.y - e.y, m = hyp(dx, dy); if (m <= max) { out.x = t.x; out.y = t.y; } else { out.x = e.x + dx / m * max; out.y = e.y + dy / m * max; } return out; }
function landing(e, w, to) { if (open(w, to.x, to.y)) return { x: to.x, y: to.y }; for (let r = .5; r <= 2.5; r += .5) for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, x = to.x + Math.cos(a) * r, y = to.y + Math.sin(a) * r; if (open(w, x, y)) return { x, y }; } return { x: e.x, y: e.y }; }
const P0 = { x: 0, y: 0 };
// The boulder's way of use for this beast's move `seq` (hashed by ANKYLO.boulder.modes weight): "roll", "ride" or "bat".
export function ankyloBoulderMode(e, seq) {
  const M = ANKYLO.boulder.modes, total = M.roll + M.ride + M.bat, r = hashSeed(`${e?.id}:ankylo-boulder:${seq}`) % total;
  return r < M.roll ? "roll" : r < M.roll + M.ride ? "ride" : "bat";
}
// Whether this boulder will split on a wall, and whether it burns (hashed; a hurt beast's burns more often).
export function ankyloBoulderSplits(e, seq) { return frac(`${e?.id}:ankylo-split:${seq}`) < ANKYLO.boulder.split.chance; }
export function ankyloBoulderHot(e, seq) { const H = ANKYLO.boulder.hot, hurt = (Number(e?.hp) || 0) < (Number(e?.maxHp) || 1) * .5; return frac(`${e?.id}:ankylo-hot:${seq}`) < (hurt ? H.hurt : H.chance); }
const MODE = { roll: 0, ride: 1, bat: 2 };
export const ANKYLO_START = {
  ankyloTailClub(e, s) { const C = ANKYLO.club; s.windupTotal = s.t; s.tele = { type: "arc", aim: s.data.aim, radius: K.bodyRadius(e) + C.reach, arc: C.arc }; e.ankyloPose = "clubWind"; face(e, s.data.aim.x, s.data.aim.y); },
  ankyloTailWave(e, s) { const d = s.data; s.windupTotal = s.t; d.dir = { x: d.aim.x, y: d.aim.y }; s.tele = { type: "brace" }; e.ankyloPose = "slamRaise"; face(e, -d.aim.x, -d.aim.y); }, // it turns its tail to you
  ankyloSlingVolley(e, s) { const V = ANKYLO.volley; s.windupTotal = s.t; s.data.n = 0; s.data.next = 0; s.tele = { type: "arc", aim: s.data.aim, radius: K.bodyRadius(e) + V.reach, arc: V.spread }; e.ankyloPose = "slingWind"; face(e, s.data.aim.x, s.data.aim.y); },
  ankyloSlingBombs(e, s, w) { s.windupTotal = s.t; s.tele = { type: "brace" }; s.data.marks = bombMarks(e, s, w); e.ankyloPose = "slingWind"; face(e, s.data.aim.x, s.data.aim.y); },
  ankyloMeteors(e, s) { s.windupTotal = s.t; s.data.n = 0; s.data.next = 0; s.tele = { type: "brace" }; e.ankyloPose = "skyCall"; },
  ankyloBoulder(e, s, w) {
    const B = ANKYLO.boulder, d = s.data, F = ankyloPools(e), b = F.boulder, r0 = K.bodyRadius(e) + B.radius + B.spawn;
    s.windupTotal = s.t; d.mode = ankyloBoulderMode(e, s.seq); d.bats = 0; d.next = 0;
    let bx = e.x + d.aim.x * r0, by = e.y + d.aim.y * r0; if (solid(w, bx, by)) { bx = e.x; by = e.y; }
    b.on = true; b.live = false; b.x = bx; b.y = by; b.vx = 0; b.vy = 0; b.r = B.radius; b.grow = 0; b.left = B.life; b.bounces = 0; b.gap = 0; b.dmg = dmg(e, "ankyloBoulder");
    b.mode = MODE[d.mode]; b.split = ankyloBoulderSplits(e, s.seq); b.hot = ankyloBoulderHot(e, s.seq); b.drop = 0; b.spin = 0;
    s.tele = d.mode === "ride" ? { type: "ring", radius: K.bodyRadius(e) + 1 } : { type: "lane", aim: d.aim, length: K.rayLength(w, e, d.aim, 12), width: B.radius * 2 };
    e.ankyloPose = "boulderCharge"; face(e, d.aim.x, d.aim.y); w.say?.(ANKYLO.text.boulder);
  },
  ankyloLeaps(e, s) { const L = ANKYLO.leaps, d = s.data; s.windupTotal = s.t; d.n = 0; d.left = 0; d.pause = 0; d.mark = aimPoint(e, d.target, L.max, { x: 0, y: 0 }); s.tele = { type: "circle", x: d.mark.x, y: d.mark.y, radius: L.radius }; e.ankyloPose = "crouch"; face(e, d.aim.x, d.aim.y); },
  ankyloWhirl(e, s) { s.windupTotal = s.t; s.data.next = 0; s.data.n = 0; s.data.gap = 0; s.tele = { type: "ring", radius: K.bodyRadius(e) + ANKYLO.whirl.radius }; e.ankyloPose = "spinUp"; },
};
function bombMarks(e, s, w) {
  const Bm = ANKYLO.bombs, t = s.data.target, out = [{ x: t.x, y: t.y }];
  for (let i = 1; i < Bm.count; i++) { const k = `${e.id}:ankylo-bomb:${s.seq}:${i}`, a = frac(k) * TAU, r = Bm.ring[0] + (Bm.ring[1] - Bm.ring[0]) * frac(`${k}:r`), x = t.x + Math.cos(a) * r, y = t.y + Math.sin(a) * r; if (open(w, x, y)) out.push({ x, y }); }
  return out;
}
// The meteor spot for this move's `i`-th rock (hashed round the Wayfarer, out of the walls), into `out`.
function meteorMark(e, s, w, i, out) {
  const M = ANKYLO.meteors, p = quarry(w); if (i < M.onYou) { out.x = p.x; out.y = p.y; return out; }
  for (let k = 0; k < 6; k++) { const key = `${e.id}:ankylo-meteor:${s.seq}:${i}:${k}`, a = frac(key) * TAU, r = M.spread[0] + (M.spread[1] - M.spread[0]) * frac(`${key}:r`), x = p.x + Math.cos(a) * r, y = p.y + Math.sin(a) * r; if (open(w, x, y)) { out.x = x; out.y = y; return out; } }
  out.x = p.x; out.y = p.y; return out;
}
export const ANKYLO_RUN = {
  ankyloTailClub(e, s, w) {
    const C = ANKYLO.club, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { e.ankyloPose = "club"; s.tele = null; const p = w.player, dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy), a = Math.abs(wrapAngle(Math.atan2(dy, dx) - Math.atan2(d.aim.y, d.aim.x)));
        if (m <= K.bodyRadius(e) + C.reach + .2 && a <= C.arc * Math.PI / 360) hit(e, w, dmg(e, "ankyloTailClub"), "ankyloTailClub");
        if (FOE) { const ax = e.x + d.aim.x * (K.bodyRadius(e) + C.reach * .5), ay = e.y + d.aim.y * (K.bodyRadius(e) + C.reach * .5); hitFoe(e, w, ax, ay, C.reach * .75, dmg(e, "ankyloTailClub"), "ankyloTailClub"); } K.toPhase(s, "active", A_("ankyloTailClub").active); } return; }
    if (s.phase === "active" && s.t <= 0) K.toPhase(s, "recover", A_("ankyloTailClub").recover);
    if (s.phase === "recover" && s.t <= 0) e.ankyloPose = null;
  },
  ankyloTailWave(e, s, w) {
    const V = ANKYLO.wave, d = s.data, W = ankyloPools(e).wave;
    if (s.phase === "windup") {
      if (s.t > V.lockAt) { const p = quarry(w), cur = Math.atan2(d.dir.y, d.dir.x), want = Math.atan2(p.y - e.y, p.x - e.x), a = cur + Math.max(-V.turn * w.dt, Math.min(V.turn * w.dt, wrapAngle(want - cur))); d.dir.x = Math.cos(a); d.dir.y = Math.sin(a); }
      d.locked = s.t <= V.lockAt; face(e, -d.dir.x, -d.dir.y);
      // the path it will take, held on the pose data for the art (the same function the wave runs on)
      d.ox = e.x + d.dir.x * V.start; d.oy = e.y + d.dir.y * V.start; d.amp = V.amp; d.wind = V.wind; d.dx = d.dir.x; d.dy = d.dir.y; d.len = waveReach(w, d, V.length);
      if (s.t <= 0) { e.ankyloPose = "slam"; s.tele = null; W.on = true; W.ox = d.ox; W.oy = d.oy; W.dx = d.dx; W.dy = d.dy; W.amp = V.amp; W.wind = V.wind; W.d = 0; W.len = d.len; W.speed = V.speed; W.r = V.radius; W.hit = false; W.foeHit = false; W.dmg = dmg(e, "ankyloTailWave"); W.fade = 0; W.t = 0;
        w.shake?.(.25, .3); K.cue?.(w, e, "land", "ankyloTailWave", e); K.toPhase(s, "active", A_("ankyloTailWave").active); }
      return; }
    if (s.phase === "active" && (s.t <= 0 || !W.on)) K.toPhase(s, "recover", A_("ankyloTailWave").recover);
    if (s.phase === "recover" && s.t <= 0) e.ankyloPose = null;
  },
  ankyloSlingVolley(e, s, w) {
    const V = ANKYLO.volley, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; K.toPhase(s, "active", A_("ankyloSlingVolley").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) e.ankyloPose = null; return; }
    d.next -= w.dt; e.ankyloPose = "sling";
    if (d.n < V.count && d.next <= 0) { const base = Math.atan2(d.aim.y, d.aim.x), half = V.spread * Math.PI / 360, sweep = d.n / Math.max(1, V.count - 1), a = base - half + 2 * half * (d.n % 2 ? 1 - sweep : sweep), r = K.bodyRadius(e) * .8;
      rockAt(e, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, Math.cos(a) * V.speed, Math.sin(a) * V.speed, V.life, V.radius, dmg(e, "ankyloSlingVolley"), 0); d.n++; d.next = V.every; }
    if (d.n >= V.count && d.next <= 0 || s.t <= 0) { K.toPhase(s, "recover", A_("ankyloSlingVolley").recover); }
  },
  ankyloSlingBombs(e, s, w) {
    const Bm = ANKYLO.bombs, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { const n = dmg(e, "ankyloSlingBombs"); let i = 0; for (const m of d.marks) { if (!lobAt(e, e.x, e.y, m.x, m.y, Bm.flight, i * Bm.stagger, n, Bm.radius, 0)) break; i++; }
        e.ankyloPose = "sling"; s.tele = null; K.toPhase(s, "active", A_("ankyloSlingBombs").active); } return; }
    if (s.phase === "active" && s.t <= 0) K.toPhase(s, "recover", A_("ankyloSlingBombs").recover);
    if (s.phase === "recover" && s.t <= 0) e.ankyloPose = null;
  },
  ankyloMeteors(e, s, w) {
    const M = ANKYLO.meteors, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.ankyloPose = "skyRoar"; w.say?.(ANKYLO.text.sky); w.shake?.(.15, .4); K.toPhase(s, "active", A_("ankyloMeteors").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) e.ankyloPose = null; return; }
    d.next -= w.dt;
    if (d.n < M.count && d.next <= 0) { meteorMark(e, s, w, d.n, P0); lobAt(e, P0.x, P0.y, P0.x, P0.y, M.warn, 0, dmg(e, "ankyloMeteors"), M.radius, 1); d.n++; d.next = M.every; }
    if (d.n >= M.count && d.next <= 0 || s.t <= 0) K.toPhase(s, "recover", A_("ankyloMeteors").recover);
  },
  ankyloBoulder(e, s, w) {
    const B = ANKYLO.boulder, d = s.data, F = ankyloPools(e), b = F.boulder, p = quarry(w);
    if (s.phase === "windup") { b.grow = Math.min(1, 1 - Math.max(0, s.t) / (s.windupTotal || 1)); b.r = B.radius * (.35 + .65 * b.grow);
      if (d.mode !== "ride") { const dx = p.x - b.x, dy = p.y - b.y, m = hyp(dx, dy) || 1; d.aim.x = dx / m; d.aim.y = dy / m; if (s.tele) { s.tele.aim = d.aim; s.tele.length = K.rayLength(w, b, d.aim, 12); } }
      if (s.t <= 0) { b.r = B.radius; b.grow = 1; b.live = true; s.tele = null; K.cue?.(w, e, "fling", "ankyloBoulder", b);
        if (b.hot) w.say?.(ANKYLO.text.hot);
        if (d.mode === "roll") { b.vx = d.aim.x * B.speed; b.vy = d.aim.y * B.speed; e.ankyloPose = "boulderPush"; }
        else if (d.mode === "ride") { const m = hyp(p.x - b.x, p.y - b.y) || 1; b.vx = (p.x - b.x) / m * B.ride.speed; b.vy = (p.y - b.y) / m * B.ride.speed; e.ankyloRide = true; e.aloft = true; e.ankyloPose = "ride"; e.x = b.x; e.y = b.y; e.ankyloAir = B.ride.height; w.say?.(ANKYLO.text.ride); }
        else { d.bats = 0; d.next = B.bat.every * B.bat.set; e.ankyloPose = "batSet"; w.say?.(ANKYLO.text.bat); }
        K.toPhase(s, "active", d.mode === "ride" ? B.ride.time : d.mode === "bat" ? B.bat.bats * B.bat.every + .3 : .6); }
      return; }
    if (s.phase === "recover") { if (s.t <= 0) e.ankyloPose = null; return; }
    if (d.mode === "bat") { // walk round beside the boulder (the side away from the Wayfarer), then bat it at the Wayfarer from there
      d.next -= w.dt;
      if (!b.on) { K.toPhase(s, "recover", A_("ankyloBoulder").recover); return; }
      const dx = p.x - b.x, dy = p.y - b.y, m = hyp(dx, dy) || 1, tilt = (frac(`${e.id}:ankylo-bat:${s.seq}:${d.bats}`) - .5) * 2 * B.bat.angle, ca = Math.cos(tilt), sa = Math.sin(tilt);
      const ux = (dx / m) * ca - (dy / m) * sa, uy = (dx / m) * sa + (dy / m) * ca, side = K.bodyRadius(e) + b.r + .2, gx = b.x - ux * side, gy = b.y - uy * side;
      if (d.next > 0 && d.next <= B.bat.every * B.bat.set) { const mx = gx - e.x, my = gy - e.y, mm = hyp(mx, my); if (mm > .05) { const step = Math.min(mm, 4.2 * w.dt); w.move(e, mx / mm * step, my / mm * step); } face(e, -ux, -uy); e.ankyloPose = "batSet"; }
      if (d.next <= 0 && d.bats < B.bat.bats) { b.vx = ux * B.bat.speed; b.vy = uy * B.bat.speed; b.gap = 0; d.bats++; d.next = B.bat.every; e.ankyloPose = "bat"; K.cue?.(w, e, "swing", "ankyloBoulder", e); }
      if (d.bats >= B.bat.bats && d.next <= B.bat.every * .5 || s.t <= 0) K.toPhase(s, "recover", A_("ankyloBoulder").recover);
      return; }
    if (d.mode === "ride") { if (!e.ankyloRide || s.t <= 0 || !b.on) { if (e.ankyloRide) { dismount(e, w); b.left = Math.min(b.left, 1.2); } e.ankyloPose = "crouch"; K.toPhase(s, "recover", A_("ankyloBoulder").recover); } return; }
    if (s.t <= 0) K.toPhase(s, "recover", A_("ankyloBoulder").recover);
  },
  ankyloLeaps(e, s, w) {
    const L = ANKYLO.leaps, d = s.data, p = w.player;
    if (s.phase === "windup") { leapTrack(e, s, w, s.t <= L.lockAt); face(e, d.mark.x - e.x, d.mark.y - e.y); if (s.t <= 0) { begin(e, s, w); K.toPhase(s, "active", A_("ankyloLeaps").active + 1); } return; }
    if (s.phase === "recover") { e.ankyloAir = 0; e.aloft = false; if (s.t <= 0) e.ankyloPose = null; return; }
    if (d.left > 0) { d.left -= w.dt; const k = Math.min(1, 1 - Math.max(0, d.left) / L.time); leapTrack(e, s, w, d.left <= L.lockAt);
      if (d.left > L.lockAt) { d.to.x = d.mark.x; d.to.y = d.mark.y; }
      e.x = d.from.x + (d.to.x - d.from.x) * k; e.y = d.from.y + (d.to.y - d.from.y) * k; e.ankyloAir = Math.sin(Math.PI * k) * L.height; e.ankyloSpin = k * TAU * (d.n % 2 ? -1 : 1);
      e.ankyloPose = k > .7 ? "leapSlam" : "leap";
      if (d.left <= 0) { const to = landing(e, w, d.to); e.x = to.x; e.y = to.y; e.ankyloAir = 0; e.aloft = false; e.ankyloSpin = 0; e.ankyloPose = "slam";
        if (hyp(p.x - e.x, p.y - e.y) <= L.radius + .15) hit(e, w, dmg(e, "ankyloLeaps"), "ankyloLeaps"); hitFoe(e, w, e.x, e.y, L.radius + .15, dmg(e, "ankyloLeaps"), "ankyloLeaps"); blast(e, e.x, e.y, L.radius); w.shake?.(.2, .25); K.cue?.(w, e, "land", "ankyloLeaps", e);
        d.n++; d.pause = L.gap; if (d.n >= L.count) { s.tele = null; K.toPhase(s, "recover", A_("ankyloLeaps").recover); } }
      return; }
    if (d.pause > 0) { d.pause -= w.dt; if (d.pause <= 0) { d.mark = aimPoint(e, quarry(w), L.max, d.mark); begin(e, s, w); } return; }
    if (s.t <= 0) { s.tele = null; K.toPhase(s, "recover", A_("ankyloLeaps").recover); }
  },
  ankyloWhirl(e, s, w) {
    const R = ANKYLO.whirl, d = s.data, p = w.player, Q = quarry(w);
    if (s.phase === "windup") { e.ankyloSpin = (e.ankyloSpin || 0) + w.dt * 8 * (1 - Math.max(0, s.t) / (s.windupTotal || 1)); if (s.t <= 0) { e.ankyloPose = "spin"; d.left = R.time; K.toPhase(s, "active", A_("ankyloWhirl").active); } return; }
    if (s.phase === "recover") { e.ankyloSpin = 0; if (s.t <= 0) e.ankyloPose = null; return; }
    d.left -= w.dt; d.next -= w.dt; d.gap -= w.dt; e.ankyloSpin = (e.ankyloSpin + w.dt * 14) % TAU;
    const dx = Q.x - e.x, dy = Q.y - e.y, m = hyp(dx, dy) || 1, wob = Math.sin(d.left * 3.1) * R.wobble, step = R.speed * w.dt;
    if (m > K.bodyRadius(e) * .6) w.move(e, (dx / m - dy / m * wob) * step, (dy / m + dx / m * wob) * step);
    if (d.gap <= 0 && (hyp(p.x - e.x, p.y - e.y) <= K.bodyRadius(e) + R.radius && hit(e, w, dmg(e, "ankyloWhirl"), "ankyloWhirl") || hitFoe(e, w, e.x, e.y, K.bodyRadius(e) + R.radius, dmg(e, "ankyloWhirl"), "ankyloWhirl"))) d.gap = R.rehit;
    if (d.next <= 0) { d.next = R.every; const a = e.ankyloSpin, r = R.dist[0] + (R.dist[1] - R.dist[0]) * frac(`${e.id}:ankylo-whirl:${s.seq}:${d.n}`), tx = e.x + Math.cos(a) * r, ty = e.y + Math.sin(a) * r;
      const kind = R.kinds[hashSeed(`${e.id}:ankylo-whirl-kind:${s.seq}:${d.n}`) % R.kinds.length], code = kind === "lava" ? 3 : kind === "bounce" ? 4 : 2;
      if (!solid(w, tx, ty)) lobAt(e, e.x, e.y, tx, ty, R.flight, 0, dmg(e, "ankyloWhirl", code === 3 ? R.lavaShare : .7), code === 2 ? R.burst : ANKYLO.pebble.radius, code); d.n++; }
    if (d.left <= 0 || s.t <= 0) { e.ankyloPose = "dizzy"; K.toPhase(s, "recover", A_("ankyloWhirl").recover); }
  },
};
// The Triple Tail Slam's mark: it follows the Wayfarer (at most `max` from where the leap began) until `lock`; its circle drawn on it.
function leapTrack(e, s, w, lock) {
  const L = ANKYLO.leaps, d = s.data, p = quarry(w);
  if (!lock) { const k = Math.min(1, w.dt * L.follow); P0.x = d.mark.x + (p.x - d.mark.x) * k; P0.y = d.mark.y + (p.y - d.mark.y) * k; aimPoint(d.from || e, P0, L.max, d.mark); }
  if (s.tele) { s.tele.x = d.mark.x; s.tele.y = d.mark.y; s.tele.locked = lock; }
}
// The next leap of the Triple Tail Slam: from where it stands to its mark (out of the walls).
function begin(e, s, w) { const L = ANKYLO.leaps, d = s.data, to = landing(e, w, d.mark); d.from = { x: e.x, y: e.y }; d.to = { x: to.x, y: to.y }; d.left = L.time; e.aloft = true; e.ankyloPose = "leap"; if (!s.tele) s.tele = { type: "circle", x: d.mark.x, y: d.mark.y, radius: L.radius }; K.cue?.(w, e, "leap", "ankyloLeaps", e); }

// ---------------------------------------------------------------- readiness
export function ankyloCan(e, s, w, id) {
  const A = ANKYLO_ATTACKS[id]; if (!A) return true;
  if (e.ankyloRide) return false;
  const C = ANKYLO.caps, live = (k) => ankyloLive(e, k);
  if (id === "ankyloBoulder") return live("boulder") === 0 && live("shards") === 0;
  if (id === "ankyloSlingVolley") return live("rocks") + ANKYLO.volley.count <= C.rocks;
  if (id === "ankyloSlingBombs") return live("lobs") + ANKYLO.bombs.count <= C.lobs && live("rocks") + ANKYLO.bombs.shards * ANKYLO.bombs.count <= C.rocks;
  if (id === "ankyloMeteors") return live("lobs") + ANKYLO.meteors.count <= C.lobs;
  if (id === "ankyloTailWave") return live("wave") === 0;
  if (id === "ankyloWhirl") return live("lobs") + Math.ceil(ANKYLO.whirl.time / ANKYLO.whirl.every) <= C.lobs + 4;
  return true;
}

// ---------------------------------------------------------------- every fighting frame, before the shared brain
// It turns its body toward the Wayfarer between moves (it is slow to turn: a broad, low beast). Never spends the frame.
export function ankyloTick(e, s, w, p, d) {
  if (s.attack || s.broken > 0 || e.hitStun > 0) return false;
  const foe = focusOf(e, s, w, d), at = foe || p;
  turnToward(e, at.x, at.y, ANKYLO.turn, w.dt);
  return foe ? focusStep(e, s, w, foe) : false;
}
// Who it fights (bounded: at most ANKYLO.hunt.scan creatures looked over a choice): a duel foe in sight (but you, now and then, when you are
// close), else the nearest other creature nearer than you within the hunt's range, else you (null). Hashed choices, no Math.random.
const rivalOk = (q, e) => !!q && q !== e && !q.dead && q.hp > 0 && ANKYLO.duel.kinds.includes(q.kind) && !!K.duelPair?.(e, q) && !q.retreating && !q.passingBeast && !q.fleeTo && !q.untargetable && !q.hidden && !q.illusion && !q.dinoFled && !q.pachyDisguised && !q.mount && !q.mountView;
// Any other living creature it can see, ordinary or a beast (never a person, an ambient creature, a passing or retreating beast, a summon
// or companion of the Wayfarer's, nor one hidden or untouchable).
const preyOk = (q, e) => !!q && q !== e && !q.dead && q.hp > 0 && !ANKYLO.duel.kinds.includes(q.kind) && q.kind !== ANKYLO_KIND && q.kind !== "npc" && !q.ambient && !q.passiveBehavior && !q.passingBeast && !q.retreating && !q.fleeTo
  && !q.untargetable && !q.hidden && !q.illusion && !q.astralCompanionOf && !q.astralAllyOf && !q.playerAlly && !q.mount && !q.mountView && !q.pachyDisguised && !(q.kind === "triceratops" && q.triceratopsDisposition !== "bad") && q.dinoHerder == null; // never a Bonewild herder (dino-wilds.ts: it keeps the herd)
const bigFoe = (q) => !!(q.boss || q.worldBeast || q.questingBeast || q.stalker || q.gatePredator || q.eliteId || q.elite);
export function ankyloRivalNear(e, w) { let best = null, bd = ANKYLO.duel.sight, n = 0; for (const q of w.enemies || []) { if (++n > ANKYLO.hunt.scan) break; if (!rivalOk(q, e)) continue; const dd = hyp(q.x - e.x, q.y - e.y); if (dd < bd) { bd = dd; best = q; } } return best; }
function preyNear(e, w, d) { let best = null, bd = Math.min(ANKYLO.hunt.range + K.bodyRadius(e), d), n = 0; for (const q of w.enemies || []) { if (++n > ANKYLO.hunt.scan) break; if (!preyOk(q, e)) continue; const dd = hyp(q.x - e.x, q.y - e.y); if (dd < bd) { bd = dd; best = q; } } return best; }
function focusOf(e, s, w, d) {
  const R = ANKYLO.duel, H = ANKYLO.hunt;
  s.ankyloRefocus = (Number(s.ankyloRefocus) || 0) - w.dt;
  if (s.ankyloRefocus <= 0) {
    s.ankyloFocusN = (s.ankyloFocusN || 0) + 1; const rival = ankyloRivalNear(e, w), roll = hashSeed(`${e.id}:ankylo-focus:${s.ankyloFocusN}`) % 100;
    if (rival) { const you = !K.duelWinner?.(e) && d <= R.close + K.bodyRadius(e) && roll < R.youChance; s.ankyloFoe = you ? null : rival.id; s.ankyloRival = !you; s.ankyloRefocus = you ? R.refocusYou : R.refocus; }
    else { const q = preyNear(e, w, d); s.ankyloFoe = q ? q.id : null; s.ankyloRival = false; s.ankyloRefocus = q ? H.refocus : R.refocusYou; }
  }
  const q = lookUp(w, s.ankyloFoe); if (q && (s.ankyloRival ? rivalOk(q, e) : preyOk(q, e) && hyp(q.x - e.x, q.y - e.y) < d + 1)) { FOE = q; return q; }
  s.ankyloFoe = null; s.ankyloRival = false; FOE = null; return null;
}
function focusStep(e, s, w, foe) {
  const R = ANKYLO.duel, rival = !!s.ankyloRival, fd = hyp(foe.x - e.x, foe.y - e.y), reach = rival ? K.duelReach : 0;
  if (s.gap <= 0 && !(rival && R.wait && K.blowComing?.(foe, e))) {
    const list = rival ? R.moves[foe.kind] || R.moves.spinoRex : ANKYLO.hunt.moves;
    let pick = null, n = 0;
    for (const id of list) { const A = ANKYLO_ATTACKS[id]; if ((s.cd[id] || 0) > 0 || fd < A.range[0] || fd > A.range[1] + K.bodyRadius(e) + reach + (rival ? 0 : K.bodyRadius(foe))) continue; if (!ankyloCan(e, s, w, id)) continue; n++; if (hashSeed(`${e.id}:ankylo-pick:${s.seq}:${id}`) % n === 0) pick = id; }
    if (pick) { s.state = "attack"; s.last = pick; K.beginAttack(e, s, pick, w, foe); return true; }
  }
  const want = K.bodyRadius(e) + K.bodyRadius(foe) + (rival ? R.gap + K.duelGap : .4), step = .82 * R.speed * (e.speedMultiplier || 1) * w.dt, dx = foe.x - e.x, dy = foe.y - e.y, m = fd || 1;
  if (fd > want) w.move(e, dx / m * step, dy / m * step); else if (rival && fd < want - K.duelSlack) w.move(e, -dx / m * step, -dy / m * step);
  return true;
}
