// The Sun Titan (Tim, 2026-12-06): a roaming world beast (world-beasts.ts WORLD_BEASTS.sunTitan, listed last) built as the King Cobra is.
// A proud golden lion with red accents whose head is a blinding solar orb (corona, penumbra, a sunburst of flares for a mane: no readable
// face), its tail ending in a burning tuft. This module holds its numbers (SUN), its moves (SUN_ATTACKS, spread into monster-pack.ts
// ATTACK_MODULES), their START / RUN entries, its brain (sunTick: the prowl, its prey, the circling hop), its pools and their physics, the
// darkness it makes, its summons (the Astral Worm, the pride), the void it leaves in the Wayfarer once it has come out of its dark
// (cripple.ts stacks on save.sunTitan), and its Echo's numbers (the Nova Lion). Game-side pieces live in sun-titan-hooks.ts.
//
// Its nine moves (numbered as Tim listed them; every one telegraphed):
//   1 sunBite     Bite: a short lunge along a marked lane; fang-mark slashes hang in the air at the bite, hurting on their own.
//   2 sunFang     Fang Launch: it bites the air and the glowing bite-mark flies along a marked lane at the Wayfarer (twice).
//   3 sunOrbs     Solar Orbs: the orb of its head flares and looses a fan of slow, slightly homing balls of solar fire.
//   4 sunLash     Flame Lash: its burning tail whips round a marked arc; a hit burns heavily, and an arc of fire lingers where it swept.
//   5 sunBreath   Flamethrower: it pours flame along a marked cone, turning and stalking after its quarry; the cone burns heavily and
//                 the ground it passes over burns for a few seconds.
//   6 sunComet    Comet Dash: it becomes a comet and lunges back and forth across the ground, each lane marked and aimed to cut its
//                 quarry off; passing through it hurts.
//   7 sunPounce   Pounce: it leaps at a marked circle; landing, crescent shockwaves stand up and run outward from it.
//   8 sunDark     Inky Blackness: it blots out a marked zone in deep darkness and vanishes into it; from the dark it may call the Astral
//                 Worm or a pride of lionesses; it comes out of the dark (where it will rise is marked) void-touched for a while: its
//                 hits then add void (Cripple stacks) on top of the fire.
//   9 sunErupt    Solar Eruption: it drives its head into the ground; eruptions burst up one after another, each where its quarry stands
//                 when its warning glow begins.
// Quirks: its prey (a Triceratops out beside the Wayfarer, baby or young, draws most of its moves until it is driven off; she is still
// struck when she is in the way, and ridden, the Triceratops is her); it hates being circled or flanked and bounds away (sunTick: hop).
//
// Bounded for the phone (SUN.caps): every pool is allocated once on the beast (e.sunFx); its summons are capped (one Worm, three lionesses)
// and live a limited time. Nothing is allocated per frame. Every choice is hashed from stable ids: no Math.random. A reload resumes no
// move, darkness or hop (resetSunRuntime) and its summons are not saved; its void-touched clock and the Wayfarer's void are.
//
// The pose contract the art reads (never timing):
//   e.sunPose: null | "crouch" | "biteWind" | "bite" | "fangWind" | "fang" | "orbsWind" | "orbs" | "lashWind" | "lash" | "breathWind" |
//     "breath" | "cometWind" | "comet" | "pounceWind" | "pounce" | "land" | "darkWind" | "vanish" | "emerge" | "eruptWind" | "plunge" |
//     "hop" | "recover";
//   e.sunGlow (0 dim .. 1 blazing: the orb), e.sunAir (tiles above the ground), e.sunTail (0 .. 1: the lash's sweep), e.sunComet (0 .. 1:
//   its comet form), e.sunHidden (true while it is in its dark), e.sunVoid / e.sunVoidMax (seconds of void-touched left / at the start),
//   e.sunMove (0 .. 1: how fast it moves, the gait), e.sunHeading { x, y }, e.sunTwist (a hop's mid-air turn, -1 .. 1), e.sunFx (pools).
import { hashSeed } from "./random.js?v=r1414-dc7515617379";
import { CRIPPLE, applyCripple, tickCripple, crippleStacks, normalizeCripple, clearCripple } from "./cripple.js?v=r1414-dc7515617379";

const TAU = Math.PI * 2;
export const SUN_KIND = "sunTitan";
export const SUN_LIONESS = "sunLioness";
// Its vitals against the Wayfarer (world-beasts.ts beastProfileVitals' shape): the King Cobra's level, a little more health (it does not
// heal), blows at the dragons' share.
export const SUN_PROFILE = { name: "The Sun Titan", hitsToKill: 72, hpPerLevel: 32, damageShare: .24, speed: 1.25, attackGap: .2, staggerResistance: .95 };
export const SUN = {
  version: 1,
  caps: { fangs: 6, shots: 3, orbs: 8, flames: 14, waves: 6, erupts: 6, bursts: 12 },
  // Its look's live values: the orb's glow at rest and charging (eased at `ease`/s), the void-touched shading.
  glow: { rest: .5, charge: 1, dim: .15, ease: 6 },
  // The prowl: it keeps `near` .. `far` tiles from its quarry, circling slowly between (`strafe` of its pace), a stalking rhythm (`pulse`
  // rad/s, `dip` of its pace); its pace `speed` tiles/s (× the creature's speed multiplier); its head turns `turn` rad/s.
  prowl: { near: 2.4, far: 5.2, strafe: .45, speed: 2.6, back: .5, pulse: 1.7, dip: .35, turn: 2.6 },
  // Its prey (Tim, 2026-12-06: "if the Wayfarer has a Triceratops out ... the lion strongly prioritises it until it's dead ... a young or
  // adolescent Triceratops draws extra attention"): every `focus` s it picks its quarry again (hashed): the Triceratops with `share[form]`.
  // The Triceratops takes its blows against `health` × the Wayfarer's maximum health; at none he is driven off to rest (sun-titan-hooks.ts).
  prey: { focus: 4, share: { baby: .85, young: .8 }, health: .6 },
  // The hop (Tim: "it hates being circled ... it hops or bounds to reposition ... distinctly odd and feline"): idle between moves, the angle
  // its quarry has swept round it (decaying at `decay`/s) passing `circle` rad, or its quarry within `near` tiles and more than `flank` rad
  // off its nose for `flankFor` s, it crouches `crouch` s (tail lashing), springs `dist` tiles in `time` s, `height` high, twisting in the
  // air, and lands and stares `stare` s. Either across to the far side of its quarry (`across` rad round it) or straight back away
  // (`reset`; hashed, `acrossShare` of the time across). At most once every `gap` s. Not counted through its `travel` moves.
  hop: { travel: ["sunComet", "sunPounce", "sunDark", "sunBreath"], circle: 3.2, decay: .25, near: 4.5, flank: 1.45, flankFor: 1.8, crouch: .24, time: .46, dist: 4.2, height: 1.5, stare: .32, across: 2.3, acrossShare: .65, gap: 5 },
  // 1. Bite: a lane `reach` long, `width` wide; the lunge `lunge` s. Then `slashes` fang marks across the bite, each `len` long, live
  // after `arm` s for `life` s, `r` wide, a cut of `share` of the move's damage.
  bite: { reach: 2.1, width: .85, lunge: .2, slashes: 3, len: 1.2, arm: .14, life: .55, r: .28, share: .4, spread: .55 },
  // 2. Fang Launch: `count` bite marks along a lane (re-aimed between), `gap` s apart, at `speed` tiles/s for at most `range`; `r` round.
  fang: { count: 2, gap: .42, speed: 8.5, range: 11, r: .45, width: .9, len: .9 },
  // 3. Solar Orbs: `count` orbs `every` s apart in a fan `spread` degrees wide, at `speed` for at most `range`, homing `home` rad/s; `r` round.
  orbs: { count: 5, every: .2, spread: 44, speed: 6, range: 11, r: .38, home: .9 },
  // 4. Flame Lash: an arc `arc` degrees, `reach` tiles round it (centred on its aim), swept in `sweep` s; `flames` fires laid along it, each
  // `r` round for `life` s, a burn of `tickShare` of the move's damage every `tick` s to one who stands in it (jumpable).
  lash: { arc: 230, reach: 3.3, sweep: .36, flames: 7, r: .6, life: 2.8, tick: .5, tickShare: .1 },
  // 5. Flamethrower: a cone `length` long, `arc` degrees, for `pour` s; a scorch of `share` of the move's damage every `tick` s; it turns
  // `turn` rad/s after its quarry and walks `walk` tiles/s; an ember patch (as the lash's fires) every `every` s, `at` of the way out.
  breath: { length: 4.4, arc: 36, pour: 2.4, tick: .3, share: .18, turn: 1.05, walk: .8, every: .35, at: .62 },
  // The heavy burn (both fire moves): ignited for `seconds` s at `share` of the hit a second (the game's burn status, game.ts ignite).
  burn: { seconds: 6, share: .12 },
  // 6. Comet Dash: `lunges` lunges; each lane `len` long and `width` wide, marked `warn` s, crossed in `time` s, aimed at where its quarry
  // will be `lead` s on (cutting it off), `pause` s between.
  comet: { lunges: 4, len: 7.5, width: .95, warn: .5, time: .34, lead: .45, pause: .14 },
  // 7. Pounce: a circle `r` round the landing spot (at most `reach` away, following its quarry until `lockAt` s before the leap), the leap
  // `time` s, `height` tiles high. Landing: `waves` crescent shockwaves, `spread` degrees apart round its line, rising `rise` s then running
  // at `speed` for `range` tiles, `wr` wide, each `waveShare` of the move's damage.
  pounce: { r: 1.6, reach: 6.8, lockAt: .25, follow: 4, time: .55, height: 2.2, waves: 3, spread: 38, rise: .3, speed: 7, range: 7, wr: .55, waveShare: .45 },
  // 8. Inky Blackness: a zone `r` round a spot `ahead` of it toward its quarry, spreading in `grow` s, lasting `life` s, fading `fade` s.
  // It stays hidden `hide` s; the summon comes `call` s in. Where it rises is marked `mark` s before (a circle `rise` round, a flare of
  // `riseShare` of the move's damage). Void-touched for `voidFor` s after. One dark at a time.
  dark: { r: 5.4, ahead: 2, grow: .6, life: 13, fade: 1.2, hide: 2.6, call: .9, mark: .7, rise: 1.6, riseShare: 1, voidFor: 16, opacity: .94 },
  // Void-touched: each of its hits that lands adds `stacks` Cripple stacks to the Wayfarer (cripple.ts, its tick and duration), each
  // stack `perStack` of her maximum health a tick. A fall clears it.
  void: { stacks: 2, perStack: .0025 },
  // The summons from the dark (one call per dark): the Astral Worm (astral-worm.ts, its own moves and damage) at `hpShare` of the Titan's
  // health for `life` s, at most one; or a pride of `count` lionesses (`max` at once) at `hpShare` / `damageShare` of its numbers, `life` s.
  // `wormShare`: the chance (hashed) a call is the Worm when none is out. `maxActors`: no summon when the area already holds this many.
  summon: { wormShare: .5, maxActors: 26,
    worm: { hpShare: .22, damage: 1, life: 24, max: 1 },
    pride: { count: 3, max: 3, hpShare: .045, damageShare: .32, life: 26, ring: 2.2 } },
  // 9. Solar Eruption: the head down `plunge` s (the windup), then `count` eruptions `every` s apart, each marked `warn` s at its quarry's
  // spot then bursting `r` round.
  erupt: { count: 5, every: .5, warn: .72, r: 1.35, live: .3 },
  text: {
    dark: "Darkness pours out of the Sun Titan and swallows the ground. Its light goes out.",
    emerge: "A sun rises out of the dark: the Titan comes back, smoking with void.",
    worm: "Something unfolds in the dark: the Astral Worm, answering the Titan's call.",
    pride: "Golden eyes open in the dark: lionesses, shadowed with void, come padding out.",
    void: "Void clings to the burn. Your strength drains out of you.",
    preyDown: "Your Triceratops staggers away from the lion, hurt, and goes to rest.",
    hop: "It bounds away from you, sideways, like a cat.",
  },
};
// Its Echo, the Nova Lion (echoes.ts ECHOES.sunTitan; Tim, 2026-12-06: a persistent flamethrower): while she moves, `chance` % (hashed, one
// roll every `roll` s of moving) that a flamethrower pours from her for `seconds` s, at most once every `cooldown` s. It aims at the
// nearest foe within `range` (else where she faces), turning to follow it `turn` rad/s; a cone `length` long, `arc` degrees; a scorch every
// `tick` s of `share` × the Echo damage (echoes.ts echoDamage) to each foe in it, and it sets them burning (`burn` s at `burnShare` of a
// scorch a second). At most `maxFoes` foes a scorch.
export const SUN_ECHO = { chance: 30, roll: 1, cooldown: 8, seconds: 1.6, range: 5, length: 3.6, arc: 46, turn: 6, tick: .2, share: .55, burn: 3, burnShare: .6, maxFoes: 6 };
// The moves (spread into monster-pack.ts ATTACK_MODULES). Times are seconds; `damage` multiplies its damage. The big hits (the Bite, the
// Flame Lash, the Pounce's landing, a Comet pass, an eruption) take a third of a strong build or more; the rest chip.
export const SUN_ATTACKS = {
  sunBite: { id: "sunBite", name: "Bite", range: [0, 2.6], cooldown: 5, windup: .55, active: .7, recover: .55, damage: 1.15, tags: ["melee"], text: "It drops its blazing head and lunges along the marked lane; fang marks hang burning in the air where it bit. Roll aside, and do not walk into the marks." },
  sunFang: { id: "sunFang", name: "Fang Launch", range: [2.5, 10], cooldown: 7, windup: .6, active: 1.1, recover: .5, damage: .6, tags: ["ranged"], text: "It snaps at the air and its glowing bite mark flies at you along the marked lane, twice. Step out of the lane." },
  sunOrbs: { id: "sunOrbs", name: "Solar Orbs", range: [2, 10], cooldown: 9, windup: .85, active: 1.2, recover: .6, damage: .45, tags: ["ranged", "fire"], text: "Its head flares white and looses a fan of slow suns that drift after you. Weave between them." },
  sunLash: { id: "sunLash", name: "Flame Lash", range: [0, 3.4], cooldown: 8, windup: .7, active: .5, recover: .6, damage: 1.2, tags: ["melee", "fire"], text: "It coils its burning tail and whips it round the marked arc, leaving a trail of fire. A hit burns hard; jump the fire or go round it." },
  sunBreath: { id: "sunBreath", name: "Flamethrower", range: [0, 4.6], cooldown: 12, windup: .8, active: 2.5, recover: .7, damage: .9, tags: ["ranged", "fire"], text: "It opens its light and pours flame along the marked cone, turning after you as it walks; the ground it passes burns. Get behind it." },
  sunComet: { id: "sunComet", name: "Comet Dash", range: [2, 11], cooldown: 13, windup: .75, active: 4, recover: .8, damage: 1, tags: ["charge"], text: "It becomes a comet and lunges back and forth across the ground, each lane marked, each aimed to cut you off. Roll through or wait it out." },
  sunPounce: { id: "sunPounce", name: "Pounce", range: [2.5, 7.2], cooldown: 9, windup: .75, active: 1.5, recover: .7, damage: 1.4, tags: ["leap"], text: "It crouches and leaps onto the marked circle; crescents of light stand up and run out from where it lands. Roll through them." },
  sunDark: { id: "sunDark", name: "Inky Blackness", range: [0, 12], cooldown: 26, windup: 1, active: 4.4, recover: .6, damage: .9, tags: ["summon"], text: "It blots out the ground in darkness and is gone into it. It may call help out of the dark. Where it will rise is marked: it comes out smoking with void, and its hits drain you." },
  sunErupt: { id: "sunErupt", name: "Solar Eruption", range: [0, 11], cooldown: 14, windup: .8, active: 3.4, recover: .8, damage: 1.35, tags: ["ground", "fire"], text: "It drives its head into the ground; the ground erupts under you again and again, each burst marked a moment before. Keep moving." },
};
export const SUN_MOVES = Object.keys(SUN_ATTACKS);

// ---------------------------------------------------------------- the shared helpers monster-pack.ts hands over
let K = null;
export function installSunKit(kit) { K = kit; }
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const wrapAngle = (a) => ((a % TAU) + TAU * 1.5) % TAU - Math.PI;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
export const isSunTitan = (e) => e?.kind === SUN_KIND;
export function sunHeading(e) { const h = e.sunHeading; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.sunHeading = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.sunHeading; }
function face(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = sunHeading(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
function turnToward(e, x, y, rate, dt) { const h = sunHeading(e), cur = Math.atan2(h.y, h.x), diff = wrapAngle(Math.atan2(y - e.y, x - e.x) - cur), a = cur + Math.max(-rate * dt, Math.min(rate * dt, diff)); face(e, Math.cos(a), Math.sin(a)); }
const dmg = (e, id, share = 1) => Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (SUN_ATTACKS[id]?.damage ?? 1)) * share));
const solid = (w, x, y) => !!w.tileOpen && !w.tileOpen(x + .5, y + .5);
const open = (w, x, y) => !w.open || w.open(x, y);
const A_ = (id) => SUN_ATTACKS[id];
const bodyR = (e) => (K ? K.bodyRadius(e) : Math.max(.28, Number(e?.bodyRadius) || .38));
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l)), dx = px - (ax + vx * t), dy = py - (ay + vy * t); return hyp(dx, dy); }
function laneDist(px, py, x, y, ux, uy, len) { const along = (px - x) * ux + (py - y) * uy; if (along < -.3 || along > len + .3) return Infinity; return Math.abs((px - x) * -uy + (py - y) * ux); }
function inCone(px, py, x, y, ux, uy, len, arcDeg) { const dx = px - x, dy = py - y, m = hyp(dx, dy); if (m > len || m < 1e-6) return m < .4; const c = (dx * ux + dy * uy) / m; return c >= Math.cos(arcDeg * Math.PI / 360); }
function lurch(e, w, ux, uy, dist) { const n = Math.max(1, Math.ceil(dist / .25)); for (let i = 0; i < n; i++) if (!w.move(e, ux * dist / n, uy * dist / n)) return false; return true; }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
export function sunPools(e) {
  if (e.sunFx && e.sunFx.v === SUN.version) return e.sunFx;
  const C = SUN.caps;
  const fx = {
    v: SUN.version, clock: 0, orbit: 0, flank: 0, lastAng: NaN, hopAt: -1e9, focusN: 0, focusLeft: 0, prey: false, tx: 0, ty: 0, calls: 0, darks: 0,
    // fang marks hanging in the air (the Bite's slashes): their two ends, age, life, cut, spent
    fangs: pool(C.fangs, () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, t: 0, life: 0, r: 0, dmg: 0, spent: false, preySpent: false })),
    // a launched bite mark (the Fang Launch) in flight
    shots: pool(C.shots, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, left: 0, r: 0, dmg: 0 })),
    // a solar orb in flight (homing a little)
    orbs: pool(C.orbs, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, left: 0, r: 0, dmg: 0, t: 0 })),
    // a fire on the ground (the lash's trail, the flamethrower's embers): a burn every tick to one who stands in it
    flames: pool(C.flames, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, life: 0, dmg: 0, tick: 0, preyTick: 0, kind: 0 })),
    // a crescent shockwave (the Pounce's landing): rising, then running out along (dx, dy)
    waves: pool(C.waves, () => ({ on: false, x: 0, y: 0, dx: 1, dy: 0, rise: 0, left: 0, r: 0, dmg: 0, hit: false, preyHit: false, t: 0 })),
    // an eruption (the Solar Eruption): waiting `wait`, then marked at its quarry `warn` s, then bursting
    erupts: pool(C.erupts, () => ({ on: false, x: 0, y: 0, r: 0, wait: 0, warn: 0, t: 0, live: 0, dmg: 0, armed: false, hit: false })),
    // the darkness (one at a time): where, how big, its age and life
    dark: { on: false, x: 0, y: 0, r: 0, t: 0, life: 0, grow: 0 },
    // drawn only: 0 a flare, 1 a bite, 2 a fire burst, 3 a landing, 4 the dark's rise, 5 an eruption
    bursts: pool(C.bursts, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, total: 0, kind: 0 })),
  };
  e.sunFx = fx; return fx;
}
function take(list) { for (let i = 0; i < list.length; i++) if (!list[i].on) return list[i]; return null; }
function oldest(list) { let q = list[0]; for (const z of list) if (z.t / (z.life || 1) > q.t / (q.life || 1)) q = z; return q; }
export function sunLive(e, kind) {
  const F = e?.sunFx; if (!F) return 0; if (kind === "dark") return F.dark.on ? 1 : 0; const L = F[kind]; if (!L || !Array.isArray(L)) return 0;
  let n = 0; for (let i = 0; i < L.length; i++) if (L[i].on) n++; return n;
}
const POOLS = ["fangs", "shots", "orbs", "flames", "waves", "erupts", "bursts"];
export function clearSunPools(e) { const F = e.sunFx; if (!F) return; for (const k of POOLS) for (const q of F[k]) q.on = false; F.dark.on = false; }
// The pose contract's resting values.
export const sunPoseDefaults = () => ({ sunPose: null, sunGlow: SUN.glow.rest, sunGlowTo: SUN.glow.rest, sunAir: 0, sunTail: 0, sunComet: 0, sunHidden: false, sunMove: 0, sunTwist: 0, sunHop: null });
// A reload: no move, hazard, darkness or hop resumes (its pools cleared); its heading and its void-touched clock are kept.
export function resetSunRuntime(e) { const v = Number(e.sunVoid) || 0, vm = Number(e.sunVoidMax) || 0; Object.assign(e, sunPoseDefaults()); e.sunVoid = Math.max(0, v); e.sunVoidMax = Math.max(e.sunVoid, vm); clearSunPools(e); if (e.sunFx) { e.sunFx.orbit = 0; e.sunFx.flank = 0; e.sunFx.lastAng = NaN; } e.untargetable = false; e.hidden = false; return e; }
function burst(e, x, y, r, kind, total = .45) { const q = take(sunPools(e).bursts); if (!q) return; q.on = true; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; q.kind = kind; }
function fangAt(e, x0, y0, x1, y1, n) { const B = SUN.bite, q = take(sunPools(e).fangs); if (!q) return false; q.on = true; q.x0 = x0; q.y0 = y0; q.x1 = x1; q.y1 = y1; q.t = 0; q.life = B.life + B.arm; q.r = B.r; q.dmg = n; q.spent = false; q.preySpent = false; return true; }
function shotAt(e, x, y, ux, uy, len, n) { const S = SUN.fang, q = take(sunPools(e).shots); if (!q) return false; q.on = true; q.x = x; q.y = y; q.vx = ux * S.speed; q.vy = uy * S.speed; q.left = len / S.speed; q.r = S.r; q.dmg = n; return true; }
function orbAt(e, x, y, ux, uy, n) { const O = SUN.orbs, q = take(sunPools(e).orbs); if (!q) return false; q.on = true; q.x = x; q.y = y; q.vx = ux * O.speed; q.vy = uy * O.speed; q.left = O.range / O.speed; q.r = O.r; q.dmg = n; q.t = 0; return true; }
function flameAt(e, x, y, r, life, n, kind) { const F = sunPools(e), q = take(F.flames) || oldest(F.flames); q.on = true; q.x = x; q.y = y; q.r = r; q.t = 0; q.life = life; q.dmg = n; q.tick = 0; q.preyTick = 0; q.kind = kind; return q; }
function waveAt(e, x, y, dx, dy, n) { const P = SUN.pounce, q = take(sunPools(e).waves); if (!q) return false; q.on = true; q.x = x; q.y = y; q.dx = dx; q.dy = dy; q.rise = P.rise; q.left = P.range / P.speed; q.r = P.wr; q.dmg = n; q.hit = false; q.preyHit = false; q.t = 0; return true; }
function eruptAt(e, wait, n) { const R = SUN.erupt, q = take(sunPools(e).erupts); if (!q) return false; q.on = true; q.wait = wait; q.warn = R.warn; q.t = 0; q.live = R.live; q.r = R.r; q.dmg = n; q.armed = false; q.hit = false; q.x = e.x; q.y = e.y; return true; }

// ---------------------------------------------------------------- its quarry: the Wayfarer, or her Triceratops
// w.sunPrey(): the Triceratops out beside her ({ x, y, form }) or null (sun-titan-hooks.ts; ridden, he is her mount and not prey).
// The quarry is picked again every SUN.prey.focus s (hashed). Writes F.tx, F.ty, F.prey. Pure but for the hook.
const PREY = { id: "sunPrey", x: 0, y: 0 };
export function sunFocusRoll(e, n, form) { const share = SUN.prey.share[form] ?? SUN.prey.share.baby; return frac(`${e?.id}:sun-focus:${n}`) < share; }
function quarry(e, w, F) {
  const p = w.player, prey = w.sunPrey?.() || null;
  F.focusLeft -= w.dt; if (F.focusLeft <= 0 || (F.prey && !prey)) { F.focusN++; F.focusLeft = SUN.prey.focus; F.prey = !!prey && sunFocusRoll(e, F.focusN, prey.form); }
  if (F.prey && prey) { F.tx = prey.x; F.ty = prey.y; } else { F.prey = false; F.tx = p.x; F.ty = p.y; }
  return F;
}
// Its blow at (x, y) within r: the Wayfarer (through her dodge and ward, the game's hurt), and the Triceratops when he is there (w.sunHitPrey).
// The burn and, void-touched, the void ride on a blow that lands on her. True when it landed on either.
function strike(e, w, x, y, r, n, id, opts = null) {
  const p = w.player; let hit = false;
  if (hyp(p.x - x, p.y - y) <= r + .25 && p.hp > 0) hit = landOn(e, w, n, id, opts);
  const q = w.sunPrey?.(); if (q && hyp(q.x - x, q.y - y) <= r + .3) { w.sunHitPrey?.(e, n, id); hit = true; }
  return hit;
}
function landOn(e, w, n, id, opts = null) {
  if (!w.hurt(e, n, opts ? { ...opts, source: id } : { source: id })) return false;
  if (opts?.burn || A_(id)?.tags?.includes("fire")) w.ignite?.(SUN.burn.seconds, Math.max(1, Math.ceil(n * SUN.burn.share)));
  if ((Number(e.sunVoid) || 0) > 0) w.sunVoid?.(SUN.void.stacks);
  return true;
}
const preyHit = (e, w, x, y, r, n, id) => { const q = w.sunPrey?.(); if (q && hyp(q.x - x, q.y - y) <= r + .3) { w.sunHitPrey?.(e, n, id); return true; } return false; };

// ---------------------------------------------------------------- every frame: the pools
function tickPools(e, w) {
  const F = sunPools(e), dt = w.dt, p = w.player, B = SUN.bite;
  for (const q of F.fangs) { if (!q.on) continue; q.t += dt; if (q.t >= q.life) { q.on = false; continue; } if (q.t < B.arm) continue;
    if (!q.spent && segDist(p.x, p.y, q.x0, q.y0, q.x1, q.y1) <= q.r + .22 && p.hp > 0 && landOn(e, w, q.dmg, "sunBite")) q.spent = true;
    if (!q.preySpent) { const pr = w.sunPrey?.(); if (pr && segDist(pr.x, pr.y, q.x0, q.y0, q.x1, q.y1) <= q.r + .3) { q.preySpent = true; w.sunHitPrey?.(e, q.dmg, "sunBite"); } } }
  for (const q of F.shots) { if (!q.on) continue; q.left -= dt; q.x += q.vx * dt; q.y += q.vy * dt;
    if (strike(e, w, q.x, q.y, q.r, q.dmg, "sunFang")) { q.on = false; burst(e, q.x, q.y, .6, 1, .3); continue; }
    if (q.left <= 0 || solid(w, q.x, q.y)) { q.on = false; burst(e, q.x, q.y, .5, 1, .3); } }
  const O = SUN.orbs;
  for (const q of F.orbs) { if (!q.on) continue; q.t += dt; q.left -= dt;
    const tx = F.tx - q.x, ty = F.ty - q.y, cur = Math.atan2(q.vy, q.vx), a = cur + Math.max(-O.home * dt, Math.min(O.home * dt, wrapAngle(Math.atan2(ty, tx) - cur)));
    q.vx = Math.cos(a) * O.speed; q.vy = Math.sin(a) * O.speed; q.x += q.vx * dt; q.y += q.vy * dt;
    if (strike(e, w, q.x, q.y, q.r, q.dmg, "sunOrbs")) { q.on = false; burst(e, q.x, q.y, .8, 2, .35); continue; }
    if (q.left <= 0 || solid(w, q.x, q.y)) { q.on = false; burst(e, q.x, q.y, .7, 2, .35); } }
  const L = SUN.lash;
  for (const q of F.flames) { if (!q.on) continue; q.t += dt; q.tick -= dt; q.preyTick -= dt; if (q.t >= q.life) { q.on = false; continue; }
    if (q.tick <= 0 && hyp(p.x - q.x, p.y - q.y) <= q.r && p.hp > 0) { q.tick = L.tick; if (w.hurt(e, q.dmg, { source: "sunFlames", jumpable: true })) w.ignite?.(SUN.burn.seconds * .5, Math.max(1, Math.ceil(q.dmg * SUN.burn.share * 2))); }
    if (q.preyTick <= 0) { const pr = w.sunPrey?.(); if (pr && hyp(pr.x - q.x, pr.y - q.y) <= q.r) { q.preyTick = L.tick; w.sunHitPrey?.(e, q.dmg, "sunFlames"); } } }
  for (const q of F.waves) { if (!q.on) continue; q.t += dt; if (q.rise > 0) { q.rise -= dt; continue; } q.left -= dt; const st = SUN.pounce.speed * dt; q.x += q.dx * st; q.y += q.dy * st;
    if (!q.hit && hyp(p.x - q.x, p.y - q.y) <= q.r + .25 && p.hp > 0 && landOn(e, w, q.dmg, "sunPounce")) q.hit = true;
    if (!q.preyHit && preyHit(e, w, q.x, q.y, q.r, q.dmg, "sunPounce")) q.preyHit = true;
    if (q.left <= 0 || solid(w, q.x, q.y)) q.on = false; }
  for (const q of F.erupts) { if (!q.on) continue;
    if (q.wait > 0) { q.wait -= dt; if (q.wait > 0) continue; q.x = F.tx; q.y = F.ty; q.armed = true; } // its warning glow begins where its quarry stands now
    q.t += dt; if (q.t < q.warn) continue;
    if (!q.hit) { q.hit = true; strike(e, w, q.x, q.y, q.r, q.dmg, "sunErupt"); burst(e, q.x, q.y, q.r * 1.2, 5, .55); w.shake?.(.12, .15); }
    if (q.t >= q.warn + q.live) q.on = false; }
  const D = F.dark; if (D.on) { D.t += dt; D.grow = Math.min(1, D.t / SUN.dark.grow); if (D.t >= D.life) D.on = false; }
  for (const q of F.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
}
// Whether (x, y) lies inside its darkness (the art's and the tests'; the Wayfarer can stand in it, unseen).
export function inSunDark(e, x, y) { const D = e?.sunFx?.dark; return !!(D && D.on && hyp(x - D.x, y - D.y) <= D.r * Math.max(.05, D.grow)); }
// The darkness's strength now (0 .. 1): spreading, then fading at its end.
export function sunDarkLevel(D) { if (!D?.on) return 0; const fade = SUN.dark.fade, end = D.life - D.t; return Math.max(0, Math.min(1, D.grow)) * Math.max(0, Math.min(1, end / fade)); }

// ---------------------------------------------------------------- its summons
// The creatures it called (bounded: the area's list is at most 32): `kind` filters (astralWorm or sunLioness).
export function sunSummons(e, enemies, kind = null) { let n = 0; for (const q of enemies || []) if (q.sunSummonOf === e.id && !q.dead && (!kind || q.kind === kind)) n++; return n; }
function endSummon(q) { q.hp = 0; q.dead = true; q.noRewards = true; q.rewarded = true; }
// Ages its summons; they go when their time is up, or when it dies or leaves.
function tickSummons(e, w, gone = false) {
  for (const q of w.enemies || []) { if (q.sunSummonOf !== e.id || q.dead) continue; q.sunLife = (Number(q.sunLife) || 0) - w.dt; if (gone || q.sunLife <= 0) endSummon(q); }
}
// The call from the dark: the Astral Worm (none out; hashed) or a pride of lionesses (to their cap). Returns what came, or "".
export function sunCallRoll(e, n) { return frac(`${e?.id}:sun-call:${n}`) < SUN.summon.wormShare; }
function callFromDark(e, w, F) {
  const S = SUN.summon, D = F.dark; if (!w.spawnMinion || (w.enemies?.length || 0) >= S.maxActors) return "";
  F.calls++; const worm = sunSummons(e, w.enemies, "astralWorm") < S.worm.max && sunCallRoll(e, F.calls);
  if (worm) {
    const a = frac(`${e.id}:sun-worm-at:${F.calls}`) * TAU, x = D.x + Math.cos(a) * D.r * .45, y = D.y + Math.sin(a) * D.r * .45;
    const c = w.spawnMinion(e, "astralWorm", open(w, x, y) ? x : D.x, open(w, x, y) ? y : D.y, F.calls); if (!c) return "";
    const hp = Math.max(1, Math.round((Number(e.maxHp) || 1) * S.worm.hpShare));
    Object.assign(c, { sunSummonOf: e.id, sunLife: S.worm.life, hp, maxHp: hp, damage: Math.max(1, Math.round((Number(e.damage) || 1) * S.worm.damage)), astralSeed: hashSeed(`${e.id}:sun-worm:${F.calls}`), noRewards: true, aggro: true });
    delete c.astral; burst(e, c.x, c.y, 1.4, 4, .6); w.say?.(SUN.text.worm); return "worm";
  }
  const P = S.pride, room = Math.min(P.count, P.max - sunSummons(e, w.enemies, SUN_LIONESS)); if (room <= 0) return "";
  let made = 0; for (let i = 0; i < room; i++) { if ((w.enemies?.length || 0) >= S.maxActors) break;
    const a = frac(`${e.id}:sun-pride:${F.calls}:${i}`) * TAU, x = D.x + Math.cos(a) * P.ring, y = D.y + Math.sin(a) * P.ring;
    const c = w.spawnMinion(e, SUN_LIONESS, open(w, x, y) ? x : D.x, open(w, x, y) ? y : D.y, i); if (!c) continue;
    const hp = Math.max(1, Math.round((Number(e.maxHp) || 1) * P.hpShare));
    Object.assign(c, { sunSummonOf: e.id, sunLife: P.life + i * .5, hp, maxHp: hp, damage: Math.max(1, Math.round((Number(e.damage) || 1) * P.damageShare)), noRewards: true, aggro: true, facingX: Math.cos(a) < 0 ? 1 : -1 });
    made++; }
  if (made) { w.say?.(SUN.text.pride); return "pride"; } return "";
}

// ---------------------------------------------------------------- every frame (before the shared brain)
// Its pools, its glow, its void-touched clock, its summons' time. True when its frame is spent.
export function sunFrame(e, s, w) {
  if (!(w.dt > 0)) return false;
  const F = sunPools(e);
  if (e.dead || e.fleeTo || e.retreating) { tickSummons(e, w, true); if (e.dead) { clearSunPools(e); e.sunHidden = false; e.untargetable = false; e.sunAir = 0; return true; } }
  F.clock += w.dt;
  if (!e.sunHeading) face(e, w.player.x - e.x, w.player.y - e.y);
  if (!(F.focusLeft > 0) && !Number.isFinite(F.tx)) { F.tx = w.player.x; F.ty = w.player.y; }
  tickPools(e, w); tickSummons(e, w);
  e.sunGlow = (Number(e.sunGlow) || 0) + ((Number(e.sunGlowTo) || SUN.glow.rest) - (Number(e.sunGlow) || 0)) * Math.min(1, w.dt * SUN.glow.ease);
  if (e.sunVoid > 0) e.sunVoid = Math.max(0, e.sunVoid - w.dt);
  if (e.sunComet > 0 && !(s?.attack === "sunComet")) e.sunComet = Math.max(0, e.sunComet - w.dt * 4);
  return false;
}

// ---------------------------------------------------------------- the moves
const glow = (e, to) => { e.sunGlowTo = to; };
const pose = (e, name, g = null) => { e.sunPose = name; if (g != null) glow(e, g); };
const settle = (e) => { e.sunPose = null; glow(e, SUN.glow.rest); e.sunTail = 0; e.sunAir = 0; };
function aimAt(e, x, y, out) { const dx = x - e.x, dy = y - e.y, m = hyp(dx, dy) || 1; out.x = dx / m; out.y = dy / m; return out; }
export const SUN_START = {
  sunBite(e, s, w) { const d = s.data; s.windupTotal = s.t; d.hit = false; d.left = 0; s.tele = { type: "lane", aim: d.aim, length: K.rayLength(w, e, d.aim, SUN.bite.reach + bodyR(e)), width: SUN.bite.width * 2 }; pose(e, "biteWind", .7); face(e, d.aim.x, d.aim.y); },
  sunFang(e, s, w) { const d = s.data; s.windupTotal = s.t; d.n = 0; d.next = 0; d.len = K.rayLength(w, e, d.aim, SUN.fang.range); s.tele = { type: "lane", aim: d.aim, length: d.len, width: SUN.fang.width * 2 }; pose(e, "fangWind", .75); face(e, d.aim.x, d.aim.y); },
  sunOrbs(e, s) { const d = s.data; s.windupTotal = s.t; d.n = 0; d.next = 0; s.tele = { type: "arc", aim: d.aim, radius: SUN.orbs.range * .6, arc: SUN.orbs.spread + 12 }; pose(e, "orbsWind", SUN.glow.charge); face(e, d.aim.x, d.aim.y); },
  sunLash(e, s) { const d = s.data; s.windupTotal = s.t; d.hit = false; d.laid = 0; d.sweep = 0; s.tele = { type: "arc", aim: d.aim, radius: SUN.lash.reach + bodyR(e), arc: SUN.lash.arc }; pose(e, "lashWind", .7); e.sunTail = 0; face(e, d.aim.x, d.aim.y); },
  sunBreath(e, s) { const d = s.data; s.windupTotal = s.t; d.tick = 0; d.ember = 0; d.pour = 0; s.tele = { type: "cone", aim: { x: d.aim.x, y: d.aim.y }, length: SUN.breath.length + bodyR(e), arc: SUN.breath.arc }; pose(e, "breathWind", SUN.glow.charge); face(e, d.aim.x, d.aim.y); },
  sunComet(e, s, w) { const d = s.data; s.windupTotal = s.t; d.n = 0; d.stage = "warn"; d.t = 0; d.hit = false; d.preyHit = false; d.lane = { x: d.aim.x, y: d.aim.y }; d.from = { x: e.x, y: e.y }; d.len = K.rayLength(w, e, d.lane, SUN.comet.len);
    s.tele = { type: "lane", aim: d.lane, length: d.len, width: SUN.comet.width * 2 }; pose(e, "cometWind", SUN.glow.charge); face(e, d.aim.x, d.aim.y); },
  sunPounce(e, s, w) { const P = SUN.pounce, d = s.data; s.windupTotal = s.t; d.mark = { x: d.target.x, y: d.target.y }; clampReach(e, d.mark, P.reach); d.from = { x: e.x, y: e.y }; d.t = 0; d.landed = false;
    s.tele = { type: "circle", x: d.mark.x, y: d.mark.y, radius: P.r }; pose(e, "pounceWind", .8); face(e, d.aim.x, d.aim.y); },
  sunDark(e, s, w) { const D = SUN.dark, d = s.data; s.windupTotal = s.t; d.stage = "spread"; d.t = 0; d.called = false; d.rose = false;
    d.zone = { x: e.x + d.aim.x * D.ahead, y: e.y + d.aim.y * D.ahead }; if (!open(w, d.zone.x, d.zone.y)) { d.zone.x = e.x; d.zone.y = e.y; }
    s.tele = { type: "circle", x: d.zone.x, y: d.zone.y, radius: D.r }; pose(e, "darkWind", SUN.glow.dim); face(e, d.aim.x, d.aim.y); },
  sunErupt(e, s) { const d = s.data; s.windupTotal = s.t; d.laid = false; s.tele = { type: "circle", x: d.target.x, y: d.target.y, radius: SUN.erupt.r }; pose(e, "eruptWind", SUN.glow.charge); face(e, d.aim.x, d.aim.y); },
};
function clampReach(e, p, reach) { const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy); if (m > reach) { p.x = e.x + dx / m * reach; p.y = e.y + dy / m * reach; } return p; }
const AIM = { x: 0, y: 0 };
export const SUN_RUN = {
  sunBite(e, s, w) {
    const B = SUN.bite, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; pose(e, "bite", 1); d.left = B.lunge; K.toPhase(s, "active", A_("sunBite").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    if (d.left > 0) { d.left -= w.dt; lurch(e, w, d.aim.x, d.aim.y, B.reach * .5 / B.lunge * w.dt); }
    if (!d.hit && d.left <= 0) { d.hit = true; const r = bodyR(e) + B.reach * .55, cx = e.x + d.aim.x * r, cy = e.y + d.aim.y * r, n = dmg(e, "sunBite");
      const p = w.player; if (laneDist(p.x, p.y, e.x, e.y, d.aim.x, d.aim.y, bodyR(e) + B.reach * .7) <= B.width && p.hp > 0) landOn(e, w, n, "sunBite"); preyHit(e, w, cx, cy, B.width, n, "sunBite");
      // the fang marks: `slashes` streaks across the bite, fanned
      const px = -d.aim.y, py = d.aim.x, h = B.len / 2, c = dmg(e, "sunBite", B.share);
      for (let i = 0; i < B.slashes; i++) { const k = i - (B.slashes - 1) / 2, ox = cx + d.aim.x * k * B.spread * .5, oy = cy + d.aim.y * k * B.spread * .5, tw = k * .35, ax = px + d.aim.x * tw, ay = py + d.aim.y * tw, m = hyp(ax, ay) || 1;
        fangAt(e, ox + ax / m * h, oy + ay / m * h, ox - ax / m * h, oy - ay / m * h, c); }
      burst(e, cx, cy, .8, 1, .3); }
    if (s.t <= 0) K.toPhase(s, "recover", A_("sunBite").recover);
  },
  sunFang(e, s, w) {
    const S = SUN.fang, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { d.next = 0; K.toPhase(s, "active", A_("sunFang").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    d.next -= w.dt;
    if (d.n < S.count && d.next <= 0) { const r = bodyR(e) + .3; pose(e, "fang", 1);
      shotAt(e, e.x + d.aim.x * r, e.y + d.aim.y * r, d.aim.x, d.aim.y, Math.max(.6, d.len - r), dmg(e, "sunFang")); burst(e, e.x + d.aim.x * r, e.y + d.aim.y * r, .5, 1, .25);
      d.n++; d.next = S.gap; const F = sunPools(e); aimAt(e, F.tx, F.ty, AIM); d.aim.x = AIM.x; d.aim.y = AIM.y; face(e, AIM.x, AIM.y); d.len = K.rayLength(w, e, d.aim, S.range);
      s.tele = d.n < S.count ? { type: "lane", aim: d.aim, length: d.len, width: S.width * 2 } : null; if (d.n < S.count) pose(e, "fangWind", .8); }
    if ((d.n >= S.count && d.next <= 0) || s.t <= 0) { s.tele = null; K.toPhase(s, "recover", A_("sunFang").recover); }
  },
  sunOrbs(e, s, w) {
    const O = SUN.orbs, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; pose(e, "orbs", SUN.glow.charge); d.next = 0; K.toPhase(s, "active", A_("sunOrbs").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    d.next -= w.dt;
    if (d.n < O.count && d.next <= 0) { const k = O.count > 1 ? d.n / (O.count - 1) - .5 : 0, a = Math.atan2(d.aim.y, d.aim.x) + k * O.spread * Math.PI / 180, r = bodyR(e) + .35, ux = Math.cos(a), uy = Math.sin(a);
      orbAt(e, e.x + d.aim.x * r, e.y + d.aim.y * r - .3, ux, uy, dmg(e, "sunOrbs")); d.n++; d.next = O.every; }
    if ((d.n >= O.count && d.next <= 0) || s.t <= 0) K.toPhase(s, "recover", A_("sunOrbs").recover);
  },
  sunLash(e, s, w) {
    const L = SUN.lash, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; pose(e, "lash", .8); d.sweep = 0; K.toPhase(s, "active", A_("sunLash").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    d.sweep = Math.min(1, d.sweep + w.dt / L.sweep); e.sunTail = d.sweep;
    // the sweep runs from one end of the arc to the other; fires are laid behind it; the blow lands as the tail passes
    const base = Math.atan2(d.aim.y, d.aim.x), half = L.arc * Math.PI / 360, reach = L.reach + bodyR(e), p = w.player, n = dmg(e, "sunLash");
    const want = Math.floor(d.sweep * L.flames + 1e-9);
    while (d.laid < want && d.laid < L.flames) { const k = (d.laid + .5) / L.flames, a = base - half + 2 * half * k; flameAt(e, e.x + Math.cos(a) * reach * .78, e.y + Math.sin(a) * reach * .78, L.r, L.life, dmg(e, "sunLash", L.tickShare), 0); d.laid++; }
    if (!d.hit) { const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy), off = wrapAngle(Math.atan2(dy, dx) - base), swept = -half + 2 * half * d.sweep;
      if (m <= reach + .2 && Math.abs(off) <= half && off <= swept && p.hp > 0) { d.hit = true; if (landOn(e, w, n, "sunLash", { burn: true })) burst(e, p.x, p.y, .8, 2, .35); } }
    if (!d.preyHit) { const q = w.sunPrey?.(); if (q) { const dx = q.x - e.x, dy = q.y - e.y, off = wrapAngle(Math.atan2(dy, dx) - base); if (hyp(dx, dy) <= reach + .3 && Math.abs(off) <= half && off <= -half + 2 * half * d.sweep) { d.preyHit = true; w.sunHitPrey?.(e, n, "sunLash"); } } }
    if (d.sweep >= 1 && s.t <= A_("sunLash").active - L.sweep - .05 || s.t <= 0) K.toPhase(s, "recover", A_("sunLash").recover);
  },
  sunBreath(e, s, w) {
    const Br = SUN.breath, d = s.data, F = sunPools(e);
    if (s.phase === "windup") { if (s.t <= 0) { pose(e, "breath", SUN.glow.charge); d.tick = 0; d.ember = Br.every * .5; d.pour = 0; K.toPhase(s, "active", A_("sunBreath").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    d.pour += w.dt;
    // it turns after its quarry and stalks on, pouring flame along its heading
    const cur = Math.atan2(d.aim.y, d.aim.x), want = Math.atan2(F.ty - e.y, F.tx - e.x), a = cur + Math.max(-Br.turn * w.dt, Math.min(Br.turn * w.dt, wrapAngle(want - cur)));
    d.aim.x = Math.cos(a); d.aim.y = Math.sin(a); face(e, d.aim.x, d.aim.y); w.move(e, d.aim.x * Br.walk * w.dt, d.aim.y * Br.walk * w.dt); e.sunMove = .35;
    const mx = e.x + d.aim.x * bodyR(e) * .8, my = e.y + d.aim.y * bodyR(e) * .8; if (s.tele) { s.tele.aim.x = d.aim.x; s.tele.aim.y = d.aim.y; }
    d.tick -= w.dt;
    if (d.tick <= 0) { d.tick = Br.tick; const n = dmg(e, "sunBreath", Br.share), p = w.player;
      if (p.hp > 0 && inCone(p.x, p.y, mx, my, d.aim.x, d.aim.y, Br.length, Br.arc)) landOn(e, w, n, "sunBreath", { burn: true });
      const q = w.sunPrey?.(); if (q && inCone(q.x, q.y, mx, my, d.aim.x, d.aim.y, Br.length, Br.arc)) w.sunHitPrey?.(e, n, "sunBreath"); }
    d.ember -= w.dt;
    if (d.ember <= 0) { d.ember = Br.every; const r = Br.length * Br.at, x = mx + d.aim.x * r, y = my + d.aim.y * r; if (!solid(w, x, y)) flameAt(e, x, y, SUN.lash.r * .9, SUN.lash.life * 1.25, dmg(e, "sunBreath", SUN.lash.tickShare), 1); }
    if (d.pour >= Br.pour || s.t <= 0) { s.tele = null; e.sunMove = 0; K.toPhase(s, "recover", A_("sunBreath").recover); }
  },
  sunComet(e, s, w) {
    const C = SUN.comet, d = s.data, F = sunPools(e);
    if (s.phase === "windup") { if (s.t <= 0) { d.stage = "go"; d.t = 0; pose(e, "comet", 1); e.sunComet = 1; s.tele = { type: "lane", aim: d.lane, length: d.len, width: C.width * 2 }; K.toPhase(s, "active", A_("sunComet").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    e.sunComet = 1; d.t += w.dt;
    if (d.stage === "warn") { if (d.t >= C.warn) { d.stage = "go"; d.t = 0; d.hit = false; d.preyHit = false; d.from.x = e.x; d.from.y = e.y; pose(e, "comet", 1); } return; }
    if (d.stage === "pause") { if (d.t >= C.pause) nextLunge(e, s, w, d, F); return; }
    // the dash along its lane: anything it passes through is struck once
    const step = d.len / C.time * w.dt, moved = lurch(e, w, d.lane.x, d.lane.y, step), p = w.player;
    if (!d.hit && p.hp > 0 && segDist(p.x, p.y, d.from.x, d.from.y, e.x, e.y) <= bodyR(e) + C.width * .5) { d.hit = true; if (landOn(e, w, dmg(e, "sunComet"), "sunComet", { burn: true })) burst(e, p.x, p.y, .9, 2, .35); }
    if (!d.preyHit) { const q = w.sunPrey?.(); if (q && segDist(q.x, q.y, d.from.x, d.from.y, e.x, e.y) <= bodyR(e) + C.width * .5 + .1) { d.preyHit = true; w.sunHitPrey?.(e, dmg(e, "sunComet"), "sunComet"); } }
    if (!moved || d.t >= C.time) { d.n++; burst(e, e.x, e.y, 1, 3, .35); if (d.n >= C.lunges || s.t <= 0) { s.tele = null; e.sunComet = 0; pose(e, "recover", .6); K.toPhase(s, "recover", A_("sunComet").recover); return; } d.stage = "pause"; d.t = 0; s.tele = null; }
  },
  sunPounce(e, s, w) {
    const P = SUN.pounce, d = s.data, F = sunPools(e);
    if (s.phase === "windup") { // the circle follows its quarry until it locks
      if (s.t > P.lockAt) { const k = Math.min(1, w.dt * P.follow); d.mark.x += (F.tx - d.mark.x) * k; d.mark.y += (F.ty - d.mark.y) * k; clampReach(e, d.mark, P.reach); }
      if (s.tele) { s.tele.x = d.mark.x; s.tele.y = d.mark.y; s.tele.locked = s.t <= P.lockAt; }
      if (s.t <= 0) { d.from.x = e.x; d.from.y = e.y; d.t = 0; pose(e, "pounce", 1); aimAt(e, d.mark.x, d.mark.y, AIM); face(e, AIM.x, AIM.y); K.toPhase(s, "active", A_("sunPounce").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    if (!d.landed) {
      d.t += w.dt; const k = Math.min(1, d.t / P.time), tx = d.from.x + (d.mark.x - d.from.x) * k, ty = d.from.y + (d.mark.y - d.from.y) * k;
      w.move(e, tx - e.x, ty - e.y); e.sunAir = Math.sin(Math.PI * k) * P.height;
      if (k >= 1) { d.landed = true; e.sunAir = 0; s.tele = null; pose(e, "land", .9); burst(e, e.x, e.y, P.r * 1.2, 3, .5); w.shake?.(.2, .2);
        strike(e, w, e.x, e.y, P.r, dmg(e, "sunPounce"), "sunPounce");
        const h = sunHeading(e), base = Math.atan2(h.y, h.x), n = dmg(e, "sunPounce", P.waveShare);
        for (let i = 0; i < P.waves; i++) { const a = base + (i - (P.waves - 1) / 2) * P.spread * Math.PI / 180; waveAt(e, e.x + Math.cos(a) * P.r * .7, e.y + Math.sin(a) * P.r * .7, Math.cos(a), Math.sin(a), n); }
        K.toPhase(s, "recover", A_("sunPounce").recover + P.rise); }
      return; }
    if (s.t <= 0) K.toPhase(s, "recover", A_("sunPounce").recover);
  },
  sunDark(e, s, w) {
    const D = SUN.dark, d = s.data, F = sunPools(e), Z = F.dark;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; Z.on = true; Z.x = d.zone.x; Z.y = d.zone.y; Z.r = D.r; Z.t = 0; Z.life = D.life; Z.grow = 0; F.darks++; w.sunDarkMade?.(); w.say?.(SUN.text.dark); pose(e, "vanish", 0); d.t = 0; d.stage = "spread"; K.toPhase(s, "active", A_("sunDark").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    d.t += w.dt;
    if (d.stage === "spread") { // it walks into its dark and is gone
      aimAt(e, Z.x, Z.y, AIM); if (hyp(Z.x - e.x, Z.y - e.y) > .3) w.move(e, AIM.x * 3 * w.dt, AIM.y * 3 * w.dt);
      if (d.t >= D.grow) { d.stage = "hidden"; d.t = 0; e.sunHidden = true; e.untargetable = true; e.hidden = true; } return; }
    if (d.stage === "hidden") { e.sunHidden = true; e.untargetable = true; e.hidden = true;
      if (!d.called && d.t >= D.call) { d.called = true; d.came = callFromDark(e, w, F); }
      if (d.t >= D.hide - D.mark && !d.rise) { // where it will rise: the edge of the dark nearest its quarry, marked
        const dx = F.tx - Z.x, dy = F.ty - Z.y, m = hyp(dx, dy) || 1, r = Math.min(Z.r * .8, Math.max(0, m - 1.2)); d.rise = { x: Z.x + dx / m * r, y: Z.y + dy / m * r }; if (!open(w, d.rise.x, d.rise.y)) { d.rise.x = Z.x; d.rise.y = Z.y; }
        s.tele = { type: "circle", x: d.rise.x, y: d.rise.y, radius: D.rise }; }
      if (d.t >= D.hide) { // it rises: a sun out of the dark, void-touched
        const at = d.rise || Z; w.move(e, at.x - e.x, at.y - e.y); if (hyp(at.x - e.x, at.y - e.y) > .5) { e.x = at.x; e.y = at.y; }
        e.sunHidden = false; e.untargetable = false; e.hidden = false; s.tele = null; d.stage = "risen"; d.t = 0; pose(e, "emerge", 1);
        e.sunVoid = D.voidFor; e.sunVoidMax = D.voidFor; burst(e, e.x, e.y, D.rise * 1.3, 4, .7); w.say?.(SUN.text.emerge); w.shake?.(.15, .2);
        strike(e, w, e.x, e.y, D.rise, dmg(e, "sunDark", D.riseShare), "sunDark"); aimAt(e, F.tx, F.ty, AIM); face(e, AIM.x, AIM.y); }
      return; }
    if (d.t >= .4 || s.t <= 0) K.toPhase(s, "recover", A_("sunDark").recover);
  },
  sunErupt(e, s, w) {
    const R = SUN.erupt, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; pose(e, "plunge", 1); w.shake?.(.1, .2);
        if (!d.laid) { d.laid = true; const n = dmg(e, "sunErupt"); for (let i = 0; i < R.count; i++) eruptAt(e, i * R.every + 1e-4, n); }
        K.toPhase(s, "active", A_("sunErupt").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) settle(e); return; }
    if (s.t <= 0 || (sunLive(e, "erupts") === 0)) { pose(e, "recover", .7); K.toPhase(s, "recover", A_("sunErupt").recover); }
  },
};
function nextLunge(e, s, w, d, F) {
  const C = SUN.comet, v = w.playerVelocity || { x: 0, y: 0 }, lead = F.prey ? 0 : C.lead, tx = F.tx + (Number(v.x) || 0) * lead, ty = F.ty + (Number(v.y) || 0) * lead;
  aimAt(e, tx, ty, AIM); d.lane.x = AIM.x; d.lane.y = AIM.y; face(e, AIM.x, AIM.y);
  // the lane runs through where its quarry will be and on past it, back across the ground
  d.len = K.rayLength(w, e, d.lane, Math.max(C.len * .6, Math.min(C.len, hyp(tx - e.x, ty - e.y) + C.len * .45)));
  s.tele = { type: "lane", aim: d.lane, length: d.len, width: C.width * 2 }; d.stage = "warn"; d.t = 0; pose(e, "cometWind", 1);
}

// ---------------------------------------------------------------- readiness
export function sunCan(e, s, w, id) {
  const A = SUN_ATTACKS[id]; if (!A) return true;
  const F = sunPools(e), C = SUN.caps, live = (k) => sunLive(e, k);
  if (e.sunHidden) return false;
  if (id === "sunFang") return live("shots") < C.shots;
  if (id === "sunOrbs") return live("orbs") <= C.orbs - SUN.orbs.count;
  if (id === "sunErupt") return live("erupts") === 0;
  if (id === "sunPounce") return live("waves") <= C.waves - SUN.pounce.waves;
  if (id === "sunDark") return !F.dark.on && F.clock > 8;
  return true;
}

// ---------------------------------------------------------------- its brain (every fighting frame, before the shared one)
// The quarry, the prowl, the circling hop and the pick of its next move. True when its frame is spent.
export function sunTick(e, s, w, p, d) {
  const F = sunPools(e); quarry(e, w, F);
  e.hidden = !!e.sunHidden; if (e.sunHidden) e.untargetable = true;
  if (e.sunHop) { hopStep(e, w, F); return true; }
  const dt = w.dt, tx = F.tx, ty = F.ty, dx = tx - e.x, dy = ty - e.y, dist = hyp(dx, dy), P = SUN.prowl, H = SUN.hop;
  // circled or flanked: how far its quarry has swept round it, and how long it has stood off its nose close in (counted through its
  // standing moves too; never while it is itself flying across the ground, which would sweep the angle for it)
  if (s.attack && SUN.hop.travel.includes(s.attack)) F.lastAng = NaN;
  else { const ang = Math.atan2(dy, dx); if (Number.isFinite(F.lastAng)) F.orbit = F.orbit * Math.exp(-H.decay * dt) + wrapAngle(ang - F.lastAng); F.lastAng = ang;
    const hd = sunHeading(e), off = Math.abs(wrapAngle(ang - Math.atan2(hd.y, hd.x))); F.flank = dist <= H.near && off >= H.flank ? F.flank + dt : Math.max(0, F.flank - dt * 2); }
  if (s.attack || s.broken > 0 || e.hitStun > 0) return false;
  if (K?.bossPoise?.(e, s, w)) return true;
  turnToward(e, tx, ty, P.turn, dt);
  if ((Math.abs(F.orbit) >= H.circle || F.flank >= H.flankFor) && F.clock - F.hopAt >= H.gap && beginHop(e, w, F)) return true;
  // the prowl: in to its band, out of it, and round it between, with a stalking rhythm
  const pace = P.speed * (Number(e.speedMultiplier) || 1) * (1 - P.dip * (.5 + .5 * Math.sin(F.clock * P.pulse))), ux = dist > 1e-6 ? dx / dist : 0, uy = dist > 1e-6 ? dy / dist : 0;
  let vx = 0, vy = 0; const orbit = s.orbitDir || 1;
  if (dist > P.far) { vx = ux; vy = uy; } else if (dist < P.near) { vx = -ux * P.back; vy = -uy * P.back; } else { vx = -uy * orbit * P.strafe + ux * .15; vy = ux * orbit * P.strafe + uy * .15; }
  const m = hyp(vx, vy); if (m > 1e-6) { const moved = w.move(e, vx / m * pace * Math.min(1, m) * dt, vy / m * pace * Math.min(1, m) * dt); if (!moved) w.detour?.(e, pace * dt); }
  e.sunMove = Math.min(1, m * pace / P.speed);
  if (s.gap > 0) return true;
  // the pick: a ready move (its range measured to its quarry), never the last one twice when another is ready; hashed
  const ready = K.availableAttacks(e).filter((id) => K.attackReady(e, s, w, id, dist)); if (!ready.length) return true;
  const fresh = ready.filter((id) => id !== s.last), choice = fresh.length ? fresh : ready, id = choice[hashSeed(`${e.id}:pick:${s.seq}`) % choice.length];
  s.last = id; s.state = "attack"; F.orbit = 0; F.flank = 0;
  if (F.prey) { PREY.x = tx; PREY.y = ty; K.beginAttack(e, s, id, w, PREY); } else K.beginAttack(e, s, id, w);
  return true;
}
// The hop: across its quarry or straight back (hashed), on open ground; false when nowhere to land.
export function sunHopKind(e, n) { return frac(`${e?.id}:sun-hop:${n}`) < SUN.hop.acrossShare ? "across" : "reset"; }
function beginHop(e, w, F) {
  const H = SUN.hop, n = (F.hops = (F.hops || 0) + 1), kind = sunHopKind(e, n), dx = e.x - F.tx, dy = e.y - F.ty, m = hyp(dx, dy) || 1, dir = F.orbit >= 0 ? 1 : -1;
  const tries = kind === "across" ? [H.across * dir, -H.across * dir, 0] : [0, H.across * .5 * dir, -H.across * .5 * dir];
  for (const turn of tries) {
    let lx, ly; const c = Math.cos(turn), sn = Math.sin(turn), rx = (dx * c - dy * sn) / m, ry = (dx * sn + dy * c) / m;
    if (kind === "across" && turn !== 0) { const r = Math.min(m + .5, H.dist); lx = F.tx + rx * r; ly = F.ty + ry * r; } else { lx = e.x + rx * H.dist; ly = e.y + ry * H.dist; }
    if (hyp(lx - e.x, ly - e.y) < 1 || !open(w, lx, ly)) continue;
    e.sunHop = { t: 0, crouch: H.crouch, fx: e.x, fy: e.y, tx: lx, ty: ly, kind, spin: dir }; F.hopAt = F.clock; F.orbit = 0; F.flank = 0; pose(e, "crouch", .7); return true; }
  F.hopAt = F.clock - SUN.hop.gap * .5; return false;
}
function hopStep(e, w, F) {
  const H = SUN.hop, h = e.sunHop; h.t += w.dt;
  if (h.t < h.crouch) { aimAt(e, h.tx, h.ty, AIM); face(e, AIM.x, AIM.y); return; }
  const k = Math.min(1, (h.t - h.crouch) / H.time);
  if (k < 1) { pose(e, "hop"); const x = h.fx + (h.tx - h.fx) * k, y = h.fy + (h.ty - h.fy) * k; w.move(e, x - e.x, y - e.y); e.sunAir = Math.sin(Math.PI * k) * H.height; e.sunTwist = Math.sin(Math.PI * k) * h.spin;
    if (k > .55) turnToward(e, F.tx, F.ty, 9, w.dt); return; }
  e.sunAir = 0; e.sunTwist = 0; turnToward(e, F.tx, F.ty, 12, w.dt);
  if (h.t >= h.crouch + H.time + H.stare) { e.sunHop = null; settle(e); } else if (e.sunPose !== "land") pose(e, "land");
}

// ---------------------------------------------------------------- the void (the Wayfarer's status; cripple.ts stacks on save.sunTitan)
const num = (v, lo = 0, hi = Infinity) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
// save.sunTitan: { v, cripple (cripple.ts record: the void's stacks on the Wayfarer, or absent), darks (darks it made while you watched),
// preyDown (times it drove your Triceratops off), flames (Nova Lion pours) } (additive at schema 14, normalised in freshSave and
// migrateSave; unknown fields kept).
export function ensureSunTitanState(save) {
  if (!save || typeof save !== "object") return { v: 1, darks: 0, preyDown: 0, flames: 0 };
  const o = save.sunTitan && typeof save.sunTitan === "object" && !Array.isArray(save.sunTitan) ? save.sunTitan : {};
  const next = { ...o, v: 1, darks: Math.floor(num(o.darks, 0, 1e9)), preyDown: Math.floor(num(o.preyDown, 0, 1e9)), flames: Math.floor(num(o.flames, 0, 1e9)) };
  const c = o.cripple && typeof o.cripple === "object" && !Array.isArray(o.cripple) ? normalizeCripple({ ...o.cripple }, 1, 1) /* the Wayfarer's own: never stretched */ : null; if (c) next.cripple = c; else delete next.cripple;
  save.sunTitan = next; return save.sunTitan;
}
export const sunVoidStacks = (save) => crippleStacks(save?.sunTitan);
// A void-touched blow's stacks: `n` more (to cripple.js?v=r1414-dc7515617379's cap), each SUN.void.perStack of her maximum health a tick. Returns the stacks.
export function doseSunVoid(save, n, maxHp) { const st = save?.sunTitan && typeof save.sunTitan === "object" ? save.sunTitan : ensureSunTitanState(save); return applyCripple(st, n, Math.max(0, (Number(maxHp) || 0) * SUN.void.perStack), "boss"); }
// One frame of the void: the whole health it takes now (fractions carried by cripple.ts). It can kill.
export function tickSunVoid(save, dt) { const st = save?.sunTitan; if (!st?.cripple) return 0; return tickCripple(st, dt, 1); }
export function clearSunVoid(save) { if (save?.sunTitan) clearCripple(save.sunTitan); }
// The void's damage a second at `n` stacks against maximum health `maxHp` (the report's number).
export const sunVoidDps = (n, maxHp) => Math.min(n, CRIPPLE.stacks.boss) * maxHp * SUN.void.perStack * CRIPPLE.share.boss / CRIPPLE.tick;

// ---------------------------------------------------------------- its Echo: the Nova Lion (echoes.ts ECHOES.sunTitan)
// The roll for the n-th second of moving: whether a flamethrower pours from her. Pure.
export function sunEchoRoll(seed, n) { return hashSeed(`${seed}:sun-echo:${n}`) % 100 < SUN_ECHO.chance; }
export { frac as sunFrac, inCone as sunInCone, wrapAngle as sunWrap };
