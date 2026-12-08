// The Mimic Eye (Tim, 2026-12-06): a roaming world beast (world-beasts.ts WORLD_BEASTS.mimicEye), a great chameleon: a curled tail,
// two turret eyes that always move on their own, a casque crest and banded skin whose colours drift. It prowls on all fours and stands
// up into a fighting stance (upright, arms ready, its tail a third limb) for its close moves. Built as the King Cobra is: this module
// holds its numbers (MIMIC), its moves (MIMIC_ATTACKS, spread into monster-pack.ts ATTACK_MODULES), their START / RUN entries, its
// pools, its forms (MIMIC_FORMS), the moves it copies from the Wayfarer, its upheaval, the save record and its Echo's numbers. The
// game-side pieces (learning a blow, the grab's mash, the Echo's second tool) live in mimic-eye-hooks.ts; the art in
// mimic-eye-render.ts (Standard View) and close-view-beast-mimic.ts (Close View).
//
// Its moves (numbered as Tim listed them; every one telegraphed):
//   1 mimicCloak      Camouflage: it fades to a shimmer you can still just see, slips round to your flank, and strikes from cover; the
//                     strike's lane is marked as it shows itself again.
//   2 mimicShift      Shapeshift: a shimmer, and it takes the form of another beast (MIMIC_FORMS) for a while, fighting with two or
//                     three of that beast's own moves (their own code, drawn by their own art), then shimmers back.
//   3 mimicCopy*      Copy: when the Wayfarer's blade, tool or spell lands on it, it learns that kind of blow (at most MIMIC.copy.max
//                     at once, each for MIMIC.copy.life s) and can turn a version of it on her: mimicCopyStrike (a swing),
//                     mimicCopyShot (a fan of bolts along marked lanes), mimicCopyBlast (a marked burst). Glyph motes circle its
//                     casque while it holds them.
//   4 mimicTongue     Tongue Lash: a long sticky tongue along a marked lane; caught, the Wayfarer is pulled toward it.
//   5 mimicLasers     Eye Lasers: each eye fires a long beam; the two sweep fast round the arena in different directions and can
//                     cross. Each beam's whole sweep is marked through the windup (where it starts, which way it turns, how far).
//   6 mimicCombo      Kung Fu: it stands and chops, punches and kicks, each blow's spot marked from the one before.
//     mimicTailWhip   a spinning tail whip round it (its ring marked).
//     mimicGrab       a grab with the tongue or tail along a marked lane: caught, the Wayfarer is pulled in for a punch combo,
//                     mashed out only (attack or dodge presses shorten it; no prompt: Tim's standing rule).
//   7 mimicUpheaval   Upheaval: the ground shakes; floor tiles and pieces of nearby structures lift and smash together where she
//                     stood (each impact marked), the ground they tore from stays broken a while (it slows), and nearby creatures
//                     are funnelled toward her. Drawn and played only: the map and the save are never touched.
//   (forms)           mimicPounce, mimicSwipe, mimicApeLeap: the Stalker's cat pounce and swipe and its ape's leap (STALKER.forms),
//                     its other forms use their beasts' own moves (stagGore, spinoBite, ramCharge, ...).
//
// Bounded for the phone (MIMIC.caps): every pool is allocated once on the beast (e.mimicFx, not enumerable: never saved); nothing is
// allocated per frame. Every choice is hashed from stable ids (its id, its move count, its shift count): no Math.random. A reload
// resumes no move (resetMimicRuntime): its form, its copies, its upheaval and whatever it held are let go.
//
// The pose contract the art reads (never timing):
//   e.mimicPose: null | "cloakWind" | "cloak" | "reveal" | "strike" | "shiftWind" | "tongueWind" | "tongue" | "laserWind" | "laser" |
//     "comboWind" | "chop" | "punch" | "kick" | "spinWind" | "spin" | "grabWind" | "grab" | "hold" | "upheavalWind" | "upheaval" |
//     "copyWind" | "copy" | "recover";
//   e.mimicStand (0 on all fours .. 1 upright), e.mimicCloak (0 seen .. 1 a shimmer), e.mimicForm (null or a MIMIC_FORMS id),
//   e.mimicShimmer (1 at a change of form, easing to 0), e.mimicHeading { x, y }, e.mimicTongue (0 in .. 1 at full reach) with
//   e.mimicTongueAim { x, y }, e.mimicTail ("tongue" | "tail": what a grab used), e.mimicReach (tiles: how far a grab's
//   lash, or she, is from its middle), e.mimicFx (its pools: beams, debris, scars,
//   copies, bolts, blasts, marks, bursts), e.mimicStalk (the Stalker form's act, the Stalker's art reads it).
import { hashSeed } from "./random.js?v=r1206-1292b1c016c4";
import { THRALL_NEVER } from "./machine-thralls.js?v=r1206-1292b1c016c4";
import { STALKER } from "./stalker.js?v=r1206-1292b1c016c4";
import { MIMIC_ART, MIMIC_BODY, laySkeleton, headPt } from "./mimic-eye-body.js?v=r1206-1292b1c016c4";
import { sunFrame, sunPools, clearSunPools, sunPoseDefaults } from "./sun-titan.js?v=r1206-1292b1c016c4"; // the Sun Titan form runs the Titan's own moves on its own pools

const TAU = Math.PI * 2;
export const MIMIC_KIND = "mimicEye";
// Its vitals against the Wayfarer (world-beasts.ts beastProfileVitals' shape): the King Cobra's level, a touch less health (it hides
// and changes), blows a touch lighter (it has more of them).
export const MIMIC_PROFILE = { name: "The Mimic Eye", hitsToKill: 68, hpPerLevel: 31, damageShare: .23, speed: 1.2, attackGap: .2, staggerResistance: .95 };
export const MIMIC = {
  version: 1,
  turn: 4.5, /* radians a second it turns toward the Wayfarer between moves */
  caps: { beams: 2, debris: 8, scars: 6, copies: 3, bolts: 6, blasts: 2, marks: 3, bursts: 10, funnel: 6 },
  // its stance and skin: `stand` eases the stance (0 on all fours, 1 upright) at this rate, `cloak` the camouflage; `shimmer` the
  // change of form's shimmer fades at this rate
  body: { stand: 5, cloak: 3.2, shimmer: 1.6 },
  // 1. Camouflage: it fades through the windup (to `alpha` of itself: a shimmer, never gone), then slips `flank` tiles round the
  // Wayfarer to her side (`arc` degrees round from where it was, the side hashed) in `move` s. It shows itself over `reveal` s with
  // the strike's lane marked (`reach` before it, `width` wide), then lunges in `lunge` s: one blow of the move's damage.
  cloak: { alpha: .1, flank: 2.6, arc: 110, move: 1.5, reveal: .55, reach: 2.8, width: .85, lunge: .22 },
  // 2. Shapeshift: after `first` s of fighting, at most once every `gap` s, it takes a form (MIMIC_FORMS, hashed per shift) for `life`
  // s (hashed between the two), then changes back once no move is under way. It never holds a form past `life[1] + guard` s.
  shift: { first: 8, gap: 24, life: [10, 14], guard: 4 },
  // 3. Copy: a blow of the Wayfarer's that lands teaches it that kind (melee, a tool's shot, a spell), at most `max` kinds held, each
  // for `life` s (a fresh blow of a kind it holds renews it). What it turns on her:
  copy: { max: 3, life: 18,
    strike: { reach: 1.9, arc: 110, lunge: .6, share: 1 },
    shot: { bolts: 3, spread: 16, speed: 9, range: 9, r: .32, width: .55, share: .45, back: .5 },
    blast: { r: 1.5, lockAt: .3, follow: 4, delay: .6, share: 1 },
    colors: { melee: "#ffd27a", shot: "#8fe8ff", spell: "#d79bff" } },
  // 4. Tongue Lash: `reach` tiles along a marked lane `width` wide; out in `out` s, held `hold` s, back in `back` s. Caught: the move's
  // damage, and she is pulled `pull` tiles toward it.
  tongue: { reach: 6.5, width: .55, out: .22, hold: .1, back: .28, pull: 1.6 },
  // 5. Eye Lasers: `beams` beams (one an eye), each `length` tiles (walls stop it), `width` wide. Each starts `spread` degrees to its own
  // side of the Wayfarer and turns through a sweep hashed between `sweep` degrees (never past `maxSweep`), the two turning opposite
  // ways (so they cross), over `time` s; each with its own wobble of pace (`wobble`, never turning it back). A beam bites once every
  // `tick` s while she stands in it, `share` of the move's damage a bite.
  // `length` (tiles): about a screen across (Tim, 2026-12-07: each beam reaches the far side of what you see); walls still stop it
  laser: { beams: 2, length: 16, width: .3, spread: 40, sweep: [150, 230], maxSweep: 240, time: 2.6, wobble: .35, tick: .3, share: .3, look: -.35 },
  // 6. Kung Fu: up to `strikes` blows `every` s apart, each `reach` before it, `r` round, `share` of the move's damage; each blow's spot is
  // marked from the blow before (the first through the windup); it turns at most `track` radians a blow and steps `lurch` in.
  combo: { strikes: 4, every: .34, reach: 1.5, r: .8, share: .38, lurch: .2, track: .35, blows: ["chop", "punch", "kick", "punch"] },
  tail: { r: 2.3 },
  // the grab: a lane `reach` long, `width` wide, the tongue or tail out in `lunge` s. Caught, she is reeled in from where she was
  // caught to `close` tiles before it (in 1 / `reel` s, as the tongue or tail draws back) and punched `punches` times `every` s apart
  // (the first at `first`), each `share` of the move's damage; then thrown `throw` tiles. The
  // hold lasts `hold` s; each attack or dodge press takes `mash` s off what is left, down to `floor` s (king-cobra.ts grabTick's rule).
  grab: { reach: 4.6, width: .7, lunge: .25, reel: 4, close: .9, hold: 2.6, punches: 4, every: .5, first: .35, share: .3, throw: 1.8, mash: .22, floor: .5, guard: .6 },
  // 7. Upheaval: `waves` waves `every` s apart. Each marks where she stands (`r` round), then `pieces` pieces (floor tiles, or bits of a
  // structure where a wall stands) rise from a ring `ring` tiles out, `lift` high in `rise` s, and fly together onto the mark in `fly`
  // s: `share` of the move's damage where they meet. Each piece leaves broken ground (`scar`: `life` s, `r` round; on it she is slowed
  // to `slow`). While it lasts, ordinary creatures within `funnel.radius` (looking at no more than `funnel.scan`, moving no more than
  // MIMIC.caps.funnel) are drawn toward her at `funnel.pull` tiles a second.
  upheaval: { waves: 3, every: 1.3, r: 1.25, pieces: 4, ring: [3.2, 5.2], lift: 1.4, rise: .45, fly: .5, share: .55, shake: .14,
    scar: { life: 9, r: .8, slow: .6, slowFor: .3 }, funnel: { radius: 9, scan: 24, pull: 1.6 } },
  // the Stalker form's moves read the Stalker's own numbers (stalker.ts STALKER.forms); `spring`: the cat springs back after a swipe
  stalker: { pounceWidth: .8, swipeArc: 120 },
  text: {
    cloak: "Its colours run into the ground and it is gone, or nearly: something shimmers where the air bends.",
    reveal: "The air splits and the Mimic Eye is there, already striking!",
    shift: "Its skin crawls and swells and it is something else.",
    revert: "The borrowed shape sloughs off it like a skin; the Mimic Eye blinks both its eyes at you.",
    learn: { melee: "Its eyes follow your blade, one, then the other. It has learned the swing.", shot: "One eye tracks your shot back to your hand. It has learned the tool.", spell: "Both eyes drink the light of your spell. It has learned the casting." },
    grab: "It snatches you in and its fists go to work!",
    tongue: "The tongue hits and sticks, and reels you in!",
    upheaval: "It stamps, and the ground answers: the floor tears loose and rises!",
  },
};
// Its forms (Tim, 2026-12-06): one row a beast it may become. `kind`: the creature whose art draws it (MONSTER_PACK kind); `moves`:
// what it fights with in that form (ATTACK_MODULES ids, two or three of that beast's own); `size`: of that beast's own scale (a
// copy a little smaller than the real thing); `extra`: pose fields its art needs set (the Triceratops's hostile coat). A row whose
// `kind` the pack does not hold (a beast not merged yet), or whose moves are not all known, is never chosen (mimicFormsReady).
// The Sun Titan's row (Tim, 2026-12-07): its Bite, Flame Lash and Pounce, run by sun-titan.js?v=r1206-1292b1c016c4's own code on the Mimic Eye's own
// e.sunFx pools (sunFrame ticks them while it holds the form; cleared when it leaves it, dies or reloads), drawn by the Titan's art.
export const MIMIC_FORMS = {
  // the Stalker is no pack creature (stalker.ts): `own`, its moves are the Mimic Eye's copies of the Stalker's (MIMIC_ATTACKS mimicPounce,
  // ...) and its art is the Stalker's own (stalker-render.ts drawStalker)
  stalker: { kind: "stalker", own: true, moves: ["mimicPounce", "mimicSwipe", "mimicApeLeap"], size: 1.15 },
  briarStag: { kind: "briarStag", moves: ["stagGore", "stagCharge", "stagStomp"], size: .85 },
  spinoRex: { kind: "spinoRex", moves: ["spinoBite", "spinoClaw", "spinoTailSwipe"], size: .8 },
  // the hostile Triceratops (Tim: "the bad Triceratops"): a herd Triceratops of disposition "bad" (monster-pack.ts TRICERATOPS_HERDS,
  // trike-duel.ts trikeDuels), whose moves against the Wayfarer are the pack's ramCharge, heavySweep and shockwave
  triceratops: { kind: "triceratops", moves: ["ramCharge", "heavySweep", "shockwave"], size: .9, extra: { triceratopsDisposition: "bad" } },
  // `base`: the scale its art is laid at (sun-titan-render.ts SUN_SHAPE.base, a world beast's: its drawing divides by it), so `size`
  // is of the Titan as it roams
  sunTitan: { kind: "sunTitan", moves: ["sunBite", "sunLash", "sunPounce"], size: .8, base: 1.89 },
};
export const MIMIC_FORM_IDS = Object.keys(MIMIC_FORMS);
// Its Echo, Mimicry (echoes.ts ECHOES.mimicEye): when the Wayfarer uses her tool, `chance` % (hashed per use) that the tool of her other
// preset fires too, at most once every `cooldown` s: its own shot (its path, pace and reach) at `share` of its own damage. A tool whose
// shot is a rig of its own (Hammerfall, the Great Sweep, mines, portals, rockets, clouds) fires a mimic bolt of its damage instead
// (`bolt`). No other preset tool (none held for it, or the same one): nothing fires.
export const MIMIC_ECHO = { chance: 30, cooldown: 4, share: .6, bolt: { speed: 11, life: .9 }, paths: ["straight", "boomerang"] };
// The moves (spread into monster-pack.ts ATTACK_MODULES). Times are seconds; `damage` multiplies its damage. The big hits (the strike from
// cover, the grab's full combo, the full Kung Fu, the tail whip, a copied strike or blast) take a third of a strong build's health or
// more; the tongue, the lasers' bites, the copied bolts and each upheaval wave chip.
const SK = STALKER.forms;
export const MIMIC_ATTACKS = {
  mimicCloak: { id: "mimicCloak", name: "Camouflage", range: [2, 9], cooldown: 14, windup: .75, active: 2.8, recover: .6, damage: 1.25, tags: ["melee", "evade"], text: "Its colours run into the ground until only a shimmer is left; it slips round to your side and strikes from cover. Its lane is marked as it shows itself: roll out of it." },
  mimicShift: { id: "mimicShift", name: "Shapeshift", range: [0, 14], cooldown: 24, windup: 1, active: .3, recover: .4, damage: 0, tags: ["buff"], text: "Its skin crawls and it becomes another beast for a while, fighting with that beast's own moves, then shimmers back." },
  mimicCopyStrike: { id: "mimicCopyStrike", name: "Copied Blade", range: [0, 2.6], cooldown: 5, windup: .55, active: .35, recover: .5, damage: 1, tags: ["melee", "copy"], text: "Struck by your blade, it learns the swing: it rears and cuts across the marked arc as you did." },
  mimicCopyShot: { id: "mimicCopyShot", name: "Copied Tool", range: [2, 10], cooldown: 6, windup: .6, active: 1.2, recover: .5, damage: 1, tags: ["ranged", "copy"], text: "Struck by your tool, it learns the shot: three bolts fly down the marked lanes." },
  mimicCopyBlast: { id: "mimicCopyBlast", name: "Copied Spell", range: [1.5, 9], cooldown: 8, windup: .7, active: .9, recover: .5, damage: 1, tags: ["ranged", "copy"], text: "Struck by your spell, it learns the casting: a ring follows you and bursts once it locks." },
  mimicTongue: { id: "mimicTongue", name: "Tongue Lash", range: [1.5, 6.5], cooldown: 6, windup: .55, active: .7, recover: .45, damage: .7, tags: ["melee"], text: "Its tongue shoots out along the marked lane and sticks: it reels you in." },
  mimicLasers: { id: "mimicLasers", name: "Eye Lasers", range: [2, 14], cooldown: 15, windup: 1.1, active: 2.8, recover: .8, damage: 1, tags: ["ranged", "beam"], text: "Each eye fires a long beam and the two sweep round in opposite ways, crossing. Both sweeps are marked: find the gap, or roll through a beam." },
  mimicCombo: { id: "mimicCombo", name: "Kung Fu", range: [0, 2.6], cooldown: 7, windup: .6, active: 1.6, recover: .7, damage: 1, tags: ["melee", "combo"], text: "It stands and chops, punches and kicks, each blow's spot marked. Back away, or roll out to its side." },
  mimicTailWhip: { id: "mimicTailWhip", name: "Tail Whip", range: [0, 2.6], cooldown: 6.5, windup: .65, active: .45, recover: .6, damage: 1, tags: ["melee"], text: "It stands and spins, its tail whipping round the marked ring. Get out of the ring." },
  mimicGrab: { id: "mimicGrab", name: "Snatch and Pummel", range: [.8, 4.6], cooldown: 12, windup: .75, active: 3.6, recover: .7, damage: 1.25, tags: ["grab", "melee"], text: "Its tongue or tail snaps out along the marked lane; caught, you are pulled in and pummelled. Struggle to cut it short." },
  mimicUpheaval: { id: "mimicUpheaval", name: "Upheaval", range: [0, 12], cooldown: 24, windup: 1.1, active: 4.4, recover: .8, damage: 1, tags: ["ground"], text: "It stamps and the ground tears loose: floor and stone rise round you and smash together on the marked spot, three times. Keep moving." },
  // the Stalker form (STALKER.forms: its own warnings, reaches and blows)
  mimicPounce: { id: "mimicPounce", name: "Borrowed Pounce", range: [1.5, SK.cat.range + 1], cooldown: 4, windup: SK.cat.pounce.warn, active: SK.cat.pounce.time + .3, recover: .45, damage: SK.cat.pounce.damage, tags: ["melee", "leap", "form"], text: "As the Stalker's cat it crouches and pounces down the marked lane." },
  mimicSwipe: { id: "mimicSwipe", name: "Borrowed Swipe", range: [0, SK.cat.swipe.reach + .7], cooldown: 3.2, windup: SK.cat.swipe.warn, active: SK.cat.spring.time + .1, recover: .4, damage: SK.cat.swipe.damage, tags: ["melee", "form"], text: "As the Stalker's cat it swipes across the marked arc and springs back." },
  mimicApeLeap: { id: "mimicApeLeap", name: "Borrowed Leap", range: [2, 8], cooldown: 6, windup: SK.ape.leap.warn, active: SK.ape.leap.time + .1, recover: .5, damage: SK.ape.leap.damage, tags: ["ground", "leap", "form"], text: "As the Stalker's winged ape it leaps high and comes down on the marked spot." },
};
export const MIMIC_MOVES = Object.keys(MIMIC_ATTACKS);
export const MIMIC_STALKER_MOVES = MIMIC_FORMS.stalker.moves;
// The moves its own shape picks from (the Stalker form's only in that form).
export const MIMIC_PICKED = MIMIC_MOVES.filter((id) => !MIMIC_STALKER_MOVES.includes(id));
export const MIMIC_COPY_MOVES = { melee: "mimicCopyStrike", shot: "mimicCopyShot", spell: "mimicCopyBlast" };
export const MIMIC_COPY_KINDS = Object.keys(MIMIC_COPY_MOVES);

// ---------------------------------------------------------------- the shared helpers monster-pack.ts hands over
let K = null;
export function installMimicKit(kit) { K = kit; }
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const wrapAngle = (a) => ((a % TAU) + TAU * 1.5) % TAU - Math.PI;
const unitHash = (key) => (hashSeed(key) % 10000) / 10000;
export const isMimic = (e) => e?.kind === MIMIC_KIND;
// Where eye `i` is (0 its left, 1 its right): over the ground (x, y, in tiles) and how high (z, tiles), from the same layout both
// views draw (mimic-eye-body.ts MIMIC_BODY.eye, laid for its stance; the head raised as it fires, MIMIC.laser.look). Each beam starts
// here; Close View finds the same spot on its eye bone. Writes `out` and returns it.
const EYE_PT = { x: 0, y: 0 }, SPOT = { x: 0, y: 0, z: 0 };
export function mimicEyeSpot(e, i, out = { x: 0, y: 0, z: 0 }) {
  const h = mimicHeading(e), pose = e.mimicPose, st = Math.max(0, Math.min(1, Number(e.mimicStand) || 0)), k = (Number(e.scale) || 1.3) * MIMIC_ART.unit, side = i === 0 ? -1 : 1;
  laySkeleton(st, 0, 0, pose === "laser" || pose === "laserWind" ? MIMIC.laser.look : 0); headPt(MIMIC_BODY.eye.at[0], MIMIC_BODY.eye.at[1], EYE_PT);
  const fwd = EYE_PT.x * k, lat = side * MIMIC_BODY.eye.out * MIMIC_BODY.head * k;
  out.x = e.x + h.x * fwd - h.y * lat; out.y = e.y + h.y * fwd + h.x * lat; out.z = -EYE_PT.y * k; return out;
}
// Where a grab's tongue or tail is (both views; presentation only, never saved): `dist` how far she is from its middle in tiles and
// `ax`/`ay` which way (world): e.mimicReach, the grab's own (its lash's end as it shoots out, then where it caught her, then as it reels
// her in: the hold's carry, below), else as far as e.mimicTongue has flown; for a tail grab, `k` how far the tail is out (0 coiled at
// its side .. 1 on her) and `hold` how far its tip has wrapped her (0 .. 1), drawing back when she is let go at
// MIMIC_BODY.tail.grab.retract a second. `mem` is the view's own memory; `snap` (reduced motion) skips the easing.
export function mimicGrabReach(e, mem, dt, snap, out) {
  const G = MIMIC.grab, R = MIMIC_BODY.tail.grab, grab = !e.dead && (e.mimicPose === "grab" || !!e.mimicHolding), tail = grab && e.mimicTail === "tail", held = !!e.mimicHolding && !e.dead;
  const tk = Math.max(0, Math.min(1, Number(e.mimicTongue) || 0)), shot = !held && e.mimicPose === "grab" ? tk : 0, step = Math.max(0, Number(dt) || 0), near = bodyR(e) + G.close;
  const want = tail ? (held ? 1 : shot) : 0;
  if (!(mem.gk >= 0) || snap || want >= mem.gk) mem.gk = want; else mem.gk = Math.max(want, mem.gk - R.retract * step);
  const hw = tail && held ? 1 : 0; if (!(mem.gh >= 0) || snap) mem.gh = hw; else mem.gh = hw > mem.gh ? Math.min(hw, mem.gh + R.wrap * step) : Math.max(hw, mem.gh - R.retract * step);
  const at = Number(e.mimicReach) > 0 ? Number(e.mimicReach) : 0; // the grab's own reach (gameplay), else as far as the lash has flown
  if (held) { mem.gd = at || near; const h = mimicHeading(e); mem.gx = h.x; mem.gy = h.y; }
  else if (shot > 0) { mem.gd = at || Math.max(near * .5, G.reach * shot); const a = e.mimicTongueAim || mimicHeading(e), al = hyp(Number(a.x) || 0, Number(a.y) || 0) || 1; mem.gx = (Number(a.x) || 0) / al; mem.gy = (Number(a.y) || 0) / al; }
  out.k = mem.gk; out.hold = mem.gh; out.dist = Number(mem.gd) || near; out.ax = Number(mem.gx) || 0; out.ay = Number(mem.gy) || 0; return out;
}
export function mimicHeading(e) { const h = e.mimicHeading; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.mimicHeading = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.mimicHeading; }
function face(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = mimicHeading(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
function turnToward(e, x, y, rate, dt) { const h = mimicHeading(e), cur = Math.atan2(h.y, h.x), diff = wrapAngle(Math.atan2(y - e.y, x - e.x) - cur), a = cur + Math.max(-rate * dt, Math.min(rate * dt, diff)); face(e, Math.cos(a), Math.sin(a)); }
const dmg = (e, id, share = 1) => Math.max(1, Math.ceil(K.damageOf(e, id) * share));
const solid = (w, x, y) => !!w.tileOpen && !w.tileOpen(x + .5, y + .5);
const A_ = (id) => MIMIC_ATTACKS[id];
const bodyR = (e) => (K?.bodyRadius ? K.bodyRadius(e) : Math.max(.28, Number(e?.bodyRadius) || .38));
function hit(e, w, n, id, opts = null) { return !!w.hurt(e, n, opts ? { ...opts, source: id } : { source: id }); }
export function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l)), dx = px - (ax + vx * t), dy = py - (ay + vy * t); return hyp(dx, dy); }
function laneDist(px, py, x, y, ux, uy, len) { const along = (px - x) * ux + (py - y) * uy; if (along < -.3 || along > len + .3) return Infinity; return Math.abs((px - x) * -uy + (py - y) * ux); }
function lurch(e, w, ux, uy, dist) { const n = Math.max(1, Math.ceil(Math.abs(dist) / .25)); for (let i = 0; i < n; i++) if (!w.move(e, ux * dist / n, uy * dist / n)) return false; return true; }
function inArc(e, px, py, aim, r, arc) { const dx = px - e.x, dy = py - e.y, d = hyp(dx, dy); if (d > r) return false; if (d < .25) return true; return Math.acos(Math.max(-1, Math.min(1, (dx * aim.x + dy * aim.y) / d))) <= arc * Math.PI / 360; }

// ---------------------------------------------------------------- the pools (one allocation, on first sight; never saved)
function pool(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
function poolsValid(F) { const C = MIMIC.caps; return !!F && F.v === MIMIC.version && Array.isArray(F.beams) && F.beams.length === C.beams && Array.isArray(F.debris) && F.debris.length === C.debris && Array.isArray(F.copies) && F.copies.length === C.copies; }
export function mimicPools(e) {
  if (poolsValid(e.mimicFx)) return e.mimicFx;
  const C = MIMIC.caps;
  const fx = {
    v: MIMIC.version, clock: 0, lastHp: NaN, hits: 0, shifts: 0, shiftAt: -1e9, formLeft: 0, formFor: 0, learned: 0, funnelled: 0,
    // the eye beams: where each starts and which way it turns, how far; its angle now, its reach (walls) and its next bite
    beams: pool(C.beams, () => ({ on: false, a0: 0, dir: 1, sweep: 0, a: 0, len: 0, next: 0, rate: 1, x: 0, y: 0, z: 0 })),
    // the upheaval's pieces: where each tore from, where it flies, its age; `wave` the mark it flies to; `stone` a structure's piece
    debris: pool(C.debris, () => ({ on: false, x0: 0, y0: 0, x: 0, y: 0, lift: 0, t: 0, mark: -1, stone: false, spin: 0 })),
    // the broken ground a piece left
    scars: pool(C.scars, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, life: 0, ang: 0 })),
    // the moves it learned from the Wayfarer: which kind, until when (its clock), a shot's path, whether magic
    copies: pool(C.copies, () => ({ on: false, kind: "", until: 0, path: "straight", magic: false, at: 0 })),
    // a copied tool's bolts in flight; a copied spell's burst; the upheaval's impact marks
    bolts: pool(C.bolts, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, left: 0, r: 0, dmg: 0, back: false, turn: 0, magic: false })),
    blasts: pool(C.blasts, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, arm: 0, dmg: 0, kind: "" })),
    marks: pool(C.marks, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, total: 0, dmg: 0 })),
    // drawn only: 0 an impact, 1 a learn flash, 2 a hit spark, 3 a shimmer, 4 a smash of debris
    bursts: pool(C.bursts, () => ({ on: false, x: 0, y: 0, r: 0, t: 0, total: 0, kind: 0 })),
  };
  Object.defineProperty(e, "mimicFx", { value: fx, enumerable: false, writable: true, configurable: true });
  return fx;
}
function take(list) { for (let i = 0; i < list.length; i++) if (!list[i].on) return list[i]; return null; }
function oldest(list, key = "t") { let q = list[0]; for (const z of list) if ((z[key] || 0) > (q[key] || 0)) q = z; return q; }
export function mimicLive(e, kind) { const F = e?.mimicFx; if (!F) return 0; const L = F[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (let i = 0; i < L.length; i++) if (L[i].on) n++; return n; }
const POOL_KEYS = ["beams", "debris", "scars", "bolts", "blasts", "marks", "bursts"];
export function clearMimicPools(e, copiesToo = true) { const F = e.mimicFx; if (!F) return; for (const k of POOL_KEYS) for (const q of F[k]) q.on = false; if (copiesToo) for (const q of F.copies) q.on = false; }
function burst(e, x, y, r, kind, total = .45) { const q = take(mimicPools(e).bursts); if (!q) return; q.on = true; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; q.kind = kind; }

// The pose contract's resting values.
export const mimicPoseDefaults = () => ({ mimicPose: null, mimicStand: 0, mimicStandTo: 0, mimicCloak: 0, mimicCloakTo: 0, mimicForm: null, mimicShimmer: 0, mimicTongue: 0, mimicReach: 0, mimicTongueAim: null, mimicTail: null, mimicGrabLeft: 0, mimicGrabTotal: 0, mimicMash: 0, mimicHolding: false, mimicStalk: null, mimicStalkLift: 0, mimicBlow: 0 });
// The pose fields its forms' moves write (their beasts' own pose contracts); cleared when a form ends or a move ends in one.
const FORM_POSE = { spinoPose: null, spinoAir: 0, spinoDig: 0, spinoGrab: null, stagPose: null, stagAir: 0, duelPose: null, ...sunPoseDefaults() };
// A reload: no move, form, copy, hazard or hold resumes (its pools cleared; its own moves back); its heading is kept.
export function resetMimicRuntime(e) {
  Object.assign(e, mimicPoseDefaults(), FORM_POSE); clearMimicPools(e); clearSunPools(e); if (e.mimicFx) { e.mimicFx.lastHp = NaN; e.mimicFx.formLeft = 0; }
  e.packAttacks = [...MIMIC_PICKED]; e.untargetable = false; return e;
}

// ---------------------------------------------------------------- the eyes (both views read the same aim)
// Each turret eye turns on its own all the time (Tim: "the two turret eyes move independently at all times"): a look of its own made of
// two slow waves at rates and phases of its own, hashed from its id. Through the lasers each eye holds its beam (the windup: where its
// beam will start). Returns the world angle (radians) and the pitch (-1 down .. 1 up) into `out`.
export const MIMIC_EYES = { rates: [[.9, 2.3], [1.3, 1.7]], swing: [.9, .45], pitch: [.5, .35], outward: .55 };
export function mimicEyeAim(e, i, tSec, out) {
  const h = mimicHeading(e), base = Math.atan2(h.y, h.x), F = e.mimicFx, b = F && F.beams[i], pose = e.mimicPose;
  if (b && (b.on || pose === "laserWind")) { out.a = b.on ? b.a : b.a0; out.pitch = -.15; return out; }
  const E = MIMIC_EYES, side = i === 0 ? -1 : 1, ph = (hashSeed(`${e.id}:eye:${i}`) % 628) / 100, [r1, r2] = E.rates[i];
  out.a = base + side * E.outward + E.swing[0] * Math.sin(tSec * r1 + ph) + E.swing[1] * Math.sin(tSec * r2 + ph * 1.7);
  out.pitch = E.pitch[0] * Math.sin(tSec * r2 * .7 + ph * 2.3) + E.pitch[1] * Math.sin(tSec * r1 * 1.3 + ph);
  return out;
}

// ---------------------------------------------------------------- its forms
// The forms it may take: rows whose beast the pack holds (mimicFormsReady). `pack`: MONSTER_PACK (passed in, so this module never imports it).
export function mimicFormsReady(pack, attacks) { return MIMIC_FORM_IDS.filter((id) => { const R = MIMIC_FORMS[id]; return (R.own === true || !!pack?.[R.kind]) && R.moves.length >= 2 && R.moves.length <= 3 && R.moves.every((m) => !!attacks?.[m]); }); }
// The form of its n-th shift: hashed, never the same twice running when another is ready.
export function mimicFormPick(e, n, ready, last = null) { if (!ready.length) return null; const pool2 = ready.length > 1 && last ? ready.filter((id) => id !== last) : ready; return pool2[hashSeed(`${e?.id}:mimic-form:${n}`) % pool2.length]; }
export function mimicFormLife(e, n) { const [a, b] = MIMIC.shift.life; return a + (b - a) * unitHash(`${e?.id}:mimic-form-life:${n}`); }
function enterForm(e, w, id) {
  const F = mimicPools(e), R = MIMIC_FORMS[id]; e.mimicForm = id; e.mimicShimmer = 1; F.formLeft = mimicFormLife(e, F.shifts); F.formFor = 0; F.shifts++; F.shiftAt = F.clock; F.lastForm = id;
  Object.assign(e, FORM_POSE); e.packAttacks = [...R.moves]; e.mimicStand = 0; e.mimicStandTo = 0; e.mimicCloak = 0; e.mimicCloakTo = 0;
  if (e.pack) for (const m of R.moves) e.pack.cd[m] = Math.min(e.pack.cd[m] || 0, .6); // a borrowed move comes ready soon after the change
  burst(e, e.x, e.y, 1.4, 3, .7); w.say?.(MIMIC.text.shift); w.mimicShifted?.(id);
}
export function leaveForm(e, w, quiet = false) {
  if (!e.mimicForm) return; const F = mimicPools(e); e.mimicForm = null; e.mimicShimmer = 1; F.formLeft = 0; F.formFor = 0; F.shiftAt = F.clock;
  Object.assign(e, FORM_POSE); clearSunPools(e); e.mimicStalk = null; e.mimicStalkLift = 0; e.packAttacks = [...MIMIC_PICKED];
  burst(e, e.x, e.y, 1.2, 3, .6); if (!quiet) w?.say?.(MIMIC.text.revert);
}

// ---------------------------------------------------------------- learning the Wayfarer's blows
// What kind of blow `src` is (game.ts landHit's source: "melee", a shot, an effect): "melee", "shot" or "spell", or null.
export function mimicBlowKind(src, isMelee = (q) => q === "melee") {
  if (src == null) return null; if (isMelee(src)) return "melee"; if (typeof src !== "object") return null;
  if (src.aegisReflected || src.mimicEcho) return null; // a reflected blow is its own; the Echo's own bolt never teaches
  if (src.glyphHost === "tool" || (Number.isFinite(src.dx) && Number.isFinite(src.speed) && !src.spell)) return "shot";
  if (src.melee === true || src.brawler === true || src.glyphHost === "melee") return "melee";
  return "spell";
}
// It learns kind `kind` (renewing it if held; the oldest gives way at the cap). Returns the copy, or null.
export function mimicLearn(e, kind, src = null, w = null) {
  if (!isMimic(e) || e.dead || !MIMIC_COPY_MOVES[kind]) return null;
  const F = mimicPools(e), C = MIMIC.copy; let q = F.copies.find((z) => z.on && z.kind === kind), fresh = false;
  if (!q) { q = take(F.copies); if (!q) { q = F.copies[0]; for (const z of F.copies) if (z.until < q.until) q = z; } fresh = true; }
  q.on = true; q.kind = kind; q.until = F.clock + C.life; q.at = F.clock; q.path = src && typeof src === "object" && src.path === "boomerang" ? "boomerang" : "straight"; q.magic = !!(src && typeof src === "object" && src.damageType === "magic") || kind === "spell";
  if (fresh) { F.learned++; burst(e, e.x, e.y, 1, 1, .6); w?.say?.(MIMIC.text.learn[kind]); }
  return q;
}
export const mimicHolds = (e, kind) => { const F = e?.mimicFx; if (!F) return null; for (const q of F.copies) if (q.on && q.kind === kind && q.until > F.clock) return q; return null; };
function tickCopies(F) { for (const q of F.copies) if (q.on && q.until <= F.clock) q.on = false; }

// ---------------------------------------------------------------- every frame: the pools
function beamReach(w, x, y, a, max) { const cx = Math.cos(a), cy = Math.sin(a); for (let t = .5; t <= max; t += .5) if (solid(w, x + cx * t, y + cy * t)) return Math.max(.5, t - .5); return max; }
function tickPools(e, w) {
  const F = mimicPools(e), dt = w.dt, p = w.player, U = MIMIC.upheaval;
  for (const q of F.bolts) { if (!q.on) continue; q.left -= dt; q.turn -= dt; if (q.back && q.turn <= 0) { q.back = false; q.vx = -q.vx; q.vy = -q.vy; q.left = Math.max(q.left, -q.turn + .4); }
    q.x += q.vx * dt; q.y += q.vy * dt;
    if (hyp(p.x - q.x, p.y - q.y) <= q.r + .25) { q.on = false; hit(e, w, q.dmg, "mimicCopyShot"); burst(e, q.x, q.y, .5, 2, .3); continue; }
    if (q.left <= 0 || solid(w, q.x, q.y)) { q.on = false; burst(e, q.x, q.y, .4, 2, .25); } }
  for (const q of F.blasts) { if (!q.on) continue; q.t += dt; if (q.t >= q.arm) { q.on = false; if (hyp(p.x - q.x, p.y - q.y) <= q.r) hit(e, w, q.dmg, "mimicCopyBlast"); burst(e, q.x, q.y, q.r, 1, .5); } }
  for (let i = 0; i < F.marks.length; i++) { const q = F.marks[i]; if (!q.on) continue; q.t += dt; if (q.t < q.total) continue;
    q.on = false; if (hyp(p.x - q.x, p.y - q.y) <= q.r) hit(e, w, q.dmg, "mimicUpheaval"); burst(e, q.x, q.y, q.r, 4, .55); w.shake?.(U.shake, .2);
    for (const d of F.debris) if (d.on && d.mark === i) d.on = false; }
  for (const d of F.debris) { if (!d.on) continue; d.t += dt; const m = F.marks[d.mark]; if (!m) { d.on = false; continue; }
    if (d.t <= U.rise) { d.lift = U.lift * (d.t / U.rise); d.x = d.x0; d.y = d.y0; }
    else { const k = Math.min(1, (d.t - U.rise) / U.fly); d.x = d.x0 + (m.x - d.x0) * k; d.y = d.y0 + (m.y - d.y0) * k; d.lift = U.lift * (1 - k * k) + .2 * Math.sin(Math.PI * k); } }
  const S = U.scar; let onScar = false;
  for (const q of F.scars) { if (!q.on) continue; q.t += dt; if (q.t >= q.life) { q.on = false; continue; } if (!onScar && hyp(p.x - q.x, p.y - q.y) <= q.r) onScar = true; }
  if (onScar && p.hp > 0) w.slow?.(S.slow, S.slowFor);
  for (const q of F.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
}
// The upheaval's broken ground at (x, y) (the art's and the tests').
export function onMimicScar(e, x, y) { const F = e?.mimicFx; if (!F) return false; for (const q of F.scars) if (q.on && hyp(x - q.x, y - q.y) <= q.r) return true; return false; }

// ---------------------------------------------------------------- every frame (before the shared brain)
// Its pools, stance, skin, form clock, copies and the grab's guard. True when its frame is spent.
export function mimicFrame(e, s, w) {
  if (!(w.dt > 0)) return false;
  const F = mimicPools(e), holding = !!(s && s.attack === "mimicGrab" && s.data?.caught && !s.data.done);
  if (w.held?.(e) && (!holding || e.dead || !(w.player.hp > 0))) letGo(e, s, w); // never held without its grab
  if (e.dead) { if (e.mimicHolding) letGo(e, s, w); clearMimicPools(e); clearSunPools(e); if (e.mimicForm) leaveForm(e, w, true); e.mimicCloak = 0; e.mimicCloakTo = 0; e.untargetable = false; for (const b of F.beams) b.on = false; return true; }
  if (!holding && e.mimicHolding) e.mimicHolding = false;
  if (!e.mimicHeading) face(e, w.player.x - e.x, w.player.y - e.y);
  F.clock += w.dt;
  const B = MIMIC.body; e.mimicStand += ((Number(e.mimicStandTo) || 0) - (Number(e.mimicStand) || 0)) * Math.min(1, w.dt * B.stand);
  e.mimicCloak += ((Number(e.mimicCloakTo) || 0) - (Number(e.mimicCloak) || 0)) * Math.min(1, w.dt * B.cloak);
  e.mimicShimmer = Math.max(0, (Number(e.mimicShimmer) || 0) - w.dt * B.shimmer);
  tickPools(e, w); tickCopies(F);
  if (e.mimicForm === "sunTitan") sunFormFrame(e, s, w); // the Sun Titan's fangs, fire and crescents, on its own e.sunFx
  if (e.mimicForm === "spinoRex" && s?.attack) { const q = e.spinoHeading; if (q && Number.isFinite(q.x) && Number.isFinite(q.y) && (q.x || q.y)) face(e, q.x, q.y); } // a borrowed Spinosaurus move turns it
  if (e.mimicForm) { F.formLeft -= w.dt; F.formFor += w.dt; if ((F.formLeft <= 0 && !s?.attack) || F.formFor > MIMIC.shift.life[1] + MIMIC.shift.guard) { if (s?.attack) K?.endAttack?.(e, s); leaveForm(e, w); } }
  learnCheck(e, w, F);
  return false;
}
// As the Sun Titan: its quarry is always the Wayfarer (the Pounce's mark follows it), its pools tick (sun-titan.ts sunFrame), and a
// borrowed move turns it (sun-titan.ts face writes e.sunHeading).
function sunFormFrame(e, s, w) {
  const G = sunPools(e); G.focusLeft = 0; G.prey = false; G.tx = w.player.x; G.ty = w.player.y; sunFrame(e, s, w);
  if (s?.attack) { const q = e.sunHeading; if (q && Number.isFinite(q.x) && Number.isFinite(q.y) && (q.x || q.y)) face(e, q.x, q.y); }
}
// A blow landed on it with no source the game named (a headless world, or damage from elsewhere): the learning reads the world's
// own sign of the Wayfarer's blows (a shot of hers beside it, a spell of hers on it, her swing). The game names the source itself
// (mimic-eye-hooks.ts mimicLandHit), and marks it learned this frame so this does not count it twice.
function learnCheck(e, w, F) {
  const hp = Number(e.hp) || 0, last = F.lastHp; F.lastHp = hp; if (!(last > hp) || e.dead) return;
  F.hits++; if (e._mimicTaught) { e._mimicTaught = false; return; }
  const kind = mimicWorldBlow(e, w); if (kind) mimicLearn(e, kind, null, w);
}
export function mimicWorldBlow(e, w) {
  const r = bodyR(e) + 1.2, x = e.x + .5, y = e.y + .45; let n = 0;
  for (const q of w.playerShots || []) { if (++n > 64) break; if (!q || q.hostile) continue; if (hyp((q.x ?? 0) - x, (q.y ?? 0) - y) <= r) return "shot"; }
  n = 0; for (const f of w.playerBlasts || []) { if (++n > 32) break; if (hyp((f.x ?? 0) - x, (f.y ?? 0) - y) <= (f.radius || 1) + r) return "spell"; }
  if (w.playerSwinging) return "melee";
  return null;
}
// Its hold ends: the Wayfarer is let go (thrown unless it is dead or she has fallen).
function letGo(e, s, w, thrown = false) {
  w.release?.(e); if (s?.data) s.data.done = true;
  if (thrown && e.mimicHolding && w.player.hp > 0 && !e.dead) { const h = mimicHeading(e); w.throwPlayer?.(e, { x: h.x, y: h.y }, MIMIC.grab.throw); }
  e.mimicHolding = false; e.mimicGrabLeft = 0; e.mimicMash = 0; e.mimicTongue = 0; e.mimicReach = 0;
}

// ---------------------------------------------------------------- the moves
const stand = (e, to) => { e.mimicStandTo = to; };
// The grab's hold, as the King Cobra's (king-cobra.ts grabTick): `e.mimicGrabLeft` s left; the presses the game counts while she is
// held (mimic-eye-hooks.ts mimicGrabInput, into `e.mimicMash`) each take `T.mash` s off, down to `T.floor`. Runtime only.
export function mimicGrabTick(e, dt, T = MIMIC.grab) {
  const n = Math.max(0, Math.floor(Number(e.mimicMash) || 0)); e.mimicMash = 0; let left = Number(e.mimicGrabLeft) || 0;
  if (n > 0) left = Math.max(Math.min(left, T.floor), left - n * T.mash);
  e.mimicGrabLeft = left = Math.max(0, left - Math.max(0, Number(dt) || 0)); return left;
}
// The beams' sweeps for a firing: beam i starts `spread` to its side of the aim and turns the other way, through a hashed sweep. Pure.
export function mimicBeamPlan(e, seq, aimAngle, out = null) {
  const L = MIMIC.laser, o = out || [{}, {}], flip = hashSeed(`${e?.id}:mimic-laser:${seq}`) % 2 ? 1 : -1;
  for (let i = 0; i < L.beams; i++) { const side = i === 0 ? -1 : 1, q = o[i] || (o[i] = {}), u = unitHash(`${e?.id}:mimic-laser:${seq}:${i}`);
    q.a0 = aimAngle + side * flip * L.spread * Math.PI / 180; q.dir = -side * flip; q.sweep = Math.min(L.maxSweep, L.sweep[0] + (L.sweep[1] - L.sweep[0]) * u) * Math.PI / 180;
    q.rate = 1 + (unitHash(`${e?.id}:mimic-laser-rate:${seq}:${i}`) - .5) * 2; }
  return o;
}
// A beam's progress (0 .. 1) through its sweep at share `u` of the firing: a wobble of pace that never turns it back.
export function mimicBeamProgress(u, rate = 1) { const k = Math.max(0, Math.min(1, u)), W = MIMIC.laser.wobble * Math.max(-1, Math.min(1, rate)); return k - W * Math.sin(TAU * k) / TAU; }
const PLAN = [{}, {}];
export const MIMIC_START = {
  mimicCloak(e, s) { const d = s.data; s.windupTotal = s.t; d.stage = "fade"; s.tele = { type: "shimmer" }; e.mimicPose = "cloakWind"; e.mimicCloakTo = 1; stand(e, 0); face(e, d.aim.x, d.aim.y); },
  mimicShift(e, s) { s.windupTotal = s.t; s.tele = { type: "brace" }; e.mimicPose = "shiftWind"; e.mimicShimmer = .6; stand(e, .3); },
  mimicCopyStrike(e, s) { const C = MIMIC.copy.strike, d = s.data; s.windupTotal = s.t; d.hit = false; s.tele = { type: "arc", aim: d.aim, radius: bodyR(e) + C.reach + C.lunge, arc: C.arc }; e.mimicPose = "copyWind"; stand(e, 1); face(e, d.aim.x, d.aim.y); },
  mimicCopyShot(e, s, w) { const C = MIMIC.copy.shot, d = s.data, a = Math.atan2(d.aim.y, d.aim.x), dirs = []; s.windupTotal = s.t;
    for (let i = 0; i < C.bolts; i++) { const b = a + (i - (C.bolts - 1) / 2) * C.spread * Math.PI / 180; dirs.push({ x: Math.cos(b), y: Math.sin(b) }); }
    d.dirs = dirs; s.tele = { type: "tendrils", dirs, width: C.width, length: K.rayLength(w, e, d.aim, C.range) }; e.mimicPose = "copyWind"; stand(e, .6); face(e, d.aim.x, d.aim.y); },
  mimicCopyBlast(e, s) { const d = s.data; s.windupTotal = s.t; d.mark = { x: d.target.x, y: d.target.y }; s.tele = { type: "circle", x: d.mark.x, y: d.mark.y, radius: MIMIC.copy.blast.r }; e.mimicPose = "copyWind"; stand(e, .6); },
  mimicTongue(e, s, w) { const T = MIMIC.tongue, d = s.data; s.windupTotal = s.t; d.hit = false; d.len = K.rayLength(w, e, d.aim, T.reach); d.t = 0; s.tele = { type: "lane", aim: d.aim, length: d.len, width: T.width * 2 }; e.mimicPose = "tongueWind"; e.mimicTongueAim = { x: d.aim.x, y: d.aim.y }; e.mimicTongue = 0; stand(e, .15); face(e, d.aim.x, d.aim.y); },
  mimicLasers(e, s) { const d = s.data, F = mimicPools(e), plan = mimicBeamPlan(e, s.seq, Math.atan2(d.aim.y, d.aim.x), PLAN); s.windupTotal = s.t;
    for (let i = 0; i < F.beams.length; i++) { const b = F.beams[i], q = plan[i]; b.on = false; b.a0 = q.a0; b.dir = q.dir; b.sweep = q.sweep; b.a = q.a0; b.rate = q.rate; b.next = 0; b.len = MIMIC.laser.length; }
    s.tele = { type: "mimicBeams", beams: F.beams, length: MIMIC.laser.length }; e.mimicPose = "laserWind"; stand(e, .7); face(e, d.aim.x, d.aim.y); },
  mimicCombo(e, s) { const C = MIMIC.combo, d = s.data; s.windupTotal = s.t; d.n = 0; d.next = 0; d.spot = { x: e.x + d.aim.x * (bodyR(e) + C.reach), y: e.y + d.aim.y * (bodyR(e) + C.reach) }; s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: C.r }; e.mimicPose = "comboWind"; stand(e, 1); face(e, d.aim.x, d.aim.y); },
  mimicTailWhip(e, s) { const d = s.data; s.windupTotal = s.t; d.hit = false; s.tele = { type: "circle", x: e.x, y: e.y, radius: bodyR(e) + MIMIC.tail.r }; e.mimicPose = "spinWind"; stand(e, 1); },
  mimicGrab(e, s, w) { const G = MIMIC.grab, d = s.data; s.windupTotal = s.t; d.caught = false; d.done = false; d.n = 0; d.next = 0; d.lunge = 0; d.len = K.rayLength(w, e, d.aim, G.reach);
    e.mimicTail = hashSeed(`${e.id}:mimic-grab:${s.seq}`) % 2 ? "tail" : "tongue"; s.tele = { type: "lane", aim: d.aim, length: d.len, width: G.width * 2 }; e.mimicPose = "grabWind"; e.mimicTongueAim = { x: d.aim.x, y: d.aim.y }; stand(e, 1); face(e, d.aim.x, d.aim.y); },
  mimicUpheaval(e, s) { const d = s.data; s.windupTotal = s.t; d.wave = 0; d.next = 0; s.tele = { type: "ring", radius: MIMIC.upheaval.funnel.radius * .5 }; e.mimicPose = "upheavalWind"; stand(e, 1); },
  mimicPounce(e, s, w) { const P = SK.cat.pounce, d = s.data, len = Math.min(hyp(d.target.x - e.x, d.target.y - e.y) + .6, SK.cat.range + 1); d.len = K.rayLength(w, e, d.aim, len); d.hit = false; d.left = 0; s.windupTotal = s.t;
    s.tele = { type: "lane", aim: d.aim, length: d.len + P.reach, width: MIMIC.stalker.pounceWidth * 2 }; e.mimicStalk = { form: "cat", kind: "pounceWarn", t: s.t, total: s.t }; face(e, d.aim.x, d.aim.y); },
  mimicSwipe(e, s) { const d = s.data; s.windupTotal = s.t; d.hit = false; s.tele = { type: "arc", aim: d.aim, radius: bodyR(e) + SK.cat.swipe.reach, arc: MIMIC.stalker.swipeArc }; e.mimicStalk = { form: "cat", kind: "swipeWarn", t: s.t, total: s.t }; face(e, d.aim.x, d.aim.y); },
  mimicApeLeap(e, s) { const d = s.data; s.windupTotal = s.t; d.from = { x: e.x, y: e.y }; d.to = { x: d.target.x, y: d.target.y }; d.hit = false; d.t = 0; s.tele = { type: "circle", x: d.to.x, y: d.to.y, radius: SK.ape.leap.radius }; e.mimicStalk = { form: "ape", kind: "leapWarn", t: s.t, total: s.t }; face(e, d.aim.x, d.aim.y); },
};
const recoverTo = (e, s, id, extra = 0) => { e.mimicPose = "recover"; K.toPhase(s, "recover", A_(id).recover + extra); };
const settle = (e, s) => { if (s.t <= 0) { e.mimicPose = null; stand(e, 0); } };
export const MIMIC_RUN = {
  mimicCloak(e, s, w) {
    const Cl = MIMIC.cloak, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.mimicPose = "cloak"; d.stage = "move"; d.left = Cl.move;
        const side = hashSeed(`${e.id}:mimic-cloak:${s.seq}`) % 2 ? 1 : -1, fx = e.x - p.x, fy = e.y - p.y, a = Math.atan2(fy, fx) + side * Cl.arc * Math.PI / 180;
        d.spot = { x: p.x + Math.cos(a) * Cl.flank, y: p.y + Math.sin(a) * Cl.flank }; w.say?.(MIMIC.text.cloak); K.toPhase(s, "active", A_("mimicCloak").active); } return; }
    if (s.phase === "recover") { settle(e, s); return; }
    if (d.stage === "move") { d.left -= w.dt; const dx = d.spot.x - e.x, dy = d.spot.y - e.y, m = hyp(dx, dy);
      if (m > .1) { const step = Math.min(m, Math.max(m / Math.max(.05, d.left + w.dt), 2) * w.dt); if (!lurch(e, w, dx / m, dy / m, step)) d.left = Math.min(d.left, 0); face(e, dx / m, dy / m); }
      if (d.left <= 0 || m <= .1) { d.stage = "reveal"; d.left = Cl.reveal; e.mimicCloakTo = 0; e.mimicPose = "reveal"; const ax = p.x - e.x, ay = p.y - e.y, am = hyp(ax, ay) || 1; d.aim = { x: ax / am, y: ay / am }; face(e, d.aim.x, d.aim.y);
        s.tele = { type: "lane", aim: d.aim, length: K.rayLength(w, e, d.aim, Cl.reach + bodyR(e)), width: Cl.width * 2 }; w.say?.(MIMIC.text.reveal); }
      return; }
    if (d.stage === "reveal") { d.left -= w.dt; if (d.left <= 0) { s.tele = null; d.stage = "strike"; d.left = Cl.lunge; d.hit = false; e.mimicPose = "strike"; e.mimicCloak = Math.min(e.mimicCloak, .3); } return; }
    if (d.stage === "strike") { d.left -= w.dt; lurch(e, w, d.aim.x, d.aim.y, Cl.reach * .6 / Cl.lunge * w.dt);
      if (!d.hit && laneDist(p.x, p.y, e.x, e.y, d.aim.x, d.aim.y, bodyR(e) + Cl.reach * .5) <= Cl.width) { d.hit = true; if (hit(e, w, dmg(e, "mimicCloak"), "mimicCloak")) burst(e, p.x, p.y, .6, 2, .3); }
      if (d.left <= 0) { e.mimicCloakTo = 0; recoverTo(e, s, "mimicCloak"); } return; }
    if (s.t <= 0) { e.mimicCloakTo = 0; recoverTo(e, s, "mimicCloak"); }
  },
  mimicShift(e, s, w) {
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; const F = mimicPools(e), ready = mimicFormsReady(w.mimicPack || K?.pack, K?.attacks), id = mimicFormPick(e, F.shifts, ready, F.lastForm);
        if (id) enterForm(e, w, id); K.endAttack(e, s); } return; }
    if (s.phase !== "windup") K.endAttack(e, s);
  },
  mimicCopyStrike(e, s, w) {
    const C = MIMIC.copy.strike, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.mimicPose = "copy"; lurch(e, w, d.aim.x, d.aim.y, C.lunge);
        if (inArc(e, p.x, p.y, d.aim, bodyR(e) + C.reach + .3, C.arc) && hit(e, w, dmg(e, "mimicCopyStrike", C.share), "mimicCopyStrike")) burst(e, p.x, p.y, .6, 2, .3);
        burst(e, e.x + d.aim.x * (bodyR(e) + C.reach * .6), e.y + d.aim.y * (bodyR(e) + C.reach * .6), C.reach, 2, .25); K.toPhase(s, "active", A_("mimicCopyStrike").active); } return; }
    if (s.phase === "active") { if (s.t <= 0) recoverTo(e, s, "mimicCopyStrike"); return; }
    settle(e, s);
  },
  mimicCopyShot(e, s, w) {
    const C = MIMIC.copy.shot, d = s.data;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.mimicPose = "copy"; const F = mimicPools(e), held = mimicHolds(e, "shot"), r = bodyR(e) + .3, n = dmg(e, "mimicCopyShot", C.share);
        for (const u of d.dirs) { const q = take(F.bolts); if (!q) break; q.on = true; q.x = e.x + u.x * r; q.y = e.y + u.y * r; q.vx = u.x * C.speed; q.vy = u.y * C.speed; q.r = C.r; q.dmg = n; q.magic = !!held?.magic;
          q.back = held?.path === "boomerang"; q.turn = (C.range / C.speed) * C.back; q.left = C.range / C.speed; }
        K.toPhase(s, "active", A_("mimicCopyShot").active); } return; }
    if (s.phase === "active") { if (s.t <= 0) recoverTo(e, s, "mimicCopyShot"); return; }
    settle(e, s);
  },
  mimicCopyBlast(e, s, w) {
    const C = MIMIC.copy.blast, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t > C.lockAt) { const k = Math.min(1, w.dt * C.follow); d.mark.x += (p.x - d.mark.x) * k; d.mark.y += (p.y - d.mark.y) * k; } if (s.tele) { s.tele.x = d.mark.x; s.tele.y = d.mark.y; s.tele.locked = s.t <= C.lockAt; }
      if (s.t <= 0) { e.mimicPose = "copy"; const q = take(mimicPools(e).blasts); if (q) { q.on = true; q.x = d.mark.x; q.y = d.mark.y; q.r = C.r; q.t = 0; q.arm = C.delay; q.dmg = dmg(e, "mimicCopyBlast", C.share); q.kind = "spell"; }
        s.tele = { type: "circle", x: d.mark.x, y: d.mark.y, radius: C.r, locked: true }; d.left = C.delay; K.toPhase(s, "active", Math.max(A_("mimicCopyBlast").active, C.delay)); } return; }
    if (s.phase === "active") { d.left -= w.dt; if (d.left <= 0) s.tele = null; if (s.t <= 0) { s.tele = null; recoverTo(e, s, "mimicCopyBlast"); } return; }
    settle(e, s);
  },
  mimicTongue(e, s, w) {
    const T = MIMIC.tongue, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.mimicPose = "tongue"; d.t = 0; K.toPhase(s, "active", A_("mimicTongue").active); } return; }
    if (s.phase === "recover") { e.mimicTongue = 0; settle(e, s); return; }
    d.t += w.dt; const out = d.t <= T.out ? d.t / T.out : d.t <= T.out + T.hold ? 1 : Math.max(0, 1 - (d.t - T.out - T.hold) / T.back); e.mimicTongue = out;
    const reach = bodyR(e) * .5 + d.len * out;
    if (!d.hit && out > 0 && laneDist(p.x, p.y, e.x, e.y, d.aim.x, d.aim.y, reach) <= T.width) { d.hit = true;
      if (hit(e, w, dmg(e, "mimicTongue"), "mimicTongue")) { burst(e, p.x, p.y, .45, 2, .3); w.pull?.(e, T.pull, reach + 2); w.say?.(MIMIC.text.tongue); } }
    if (d.t >= T.out + T.hold + T.back || s.t <= 0) { e.mimicTongue = 0; recoverTo(e, s, "mimicTongue"); }
  },
  mimicLasers(e, s, w) {
    const L = MIMIC.laser, d = s.data, p = w.player, F = mimicPools(e);
    if (s.phase === "windup") { if (s.t <= 0) { e.mimicPose = "laser"; d.t = 0; F.beams.forEach((b, i) => { b.on = true; b.a = b.a0; b.next = 0; mimicEyeSpot(e, i, SPOT); b.x = SPOT.x; b.y = SPOT.y; b.z = SPOT.z; b.len = beamReach(w, b.x, b.y, b.a, L.length); }); K.toPhase(s, "active", Math.max(A_("mimicLasers").active, L.time)); } return; }
    if (s.phase === "recover") { settle(e, s); return; }
    d.t += w.dt; const u = d.t / L.time;
    for (let i = 0; i < F.beams.length; i++) { const b = F.beams[i]; if (!b.on) continue;
      b.a = b.a0 + b.dir * b.sweep * mimicBeamProgress(u, b.rate); mimicEyeSpot(e, i, SPOT); b.x = SPOT.x; b.y = SPOT.y; b.z = SPOT.z; // from its own eye
      b.len = beamReach(w, b.x, b.y, b.a, L.length); b.next -= w.dt;
      if (b.next <= 0 && segDist(p.x, p.y, b.x, b.y, b.x + Math.cos(b.a) * b.len, b.y + Math.sin(b.a) * b.len) <= L.width + .25 && hit(e, w, dmg(e, "mimicLasers", L.share), "mimicLasers", { beam: true })) { b.next = L.tick; burst(e, p.x, p.y, .4, 2, .2); } }
    if (u >= 1 || s.t <= 0) { for (const b of F.beams) b.on = false; s.tele = null; recoverTo(e, s, "mimicLasers"); }
  },
  mimicCombo(e, s, w) {
    const C = MIMIC.combo, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { d.next = 0; K.toPhase(s, "active", A_("mimicCombo").active + .4); } return; }
    if (s.phase === "recover") { settle(e, s); return; }
    d.next -= w.dt;
    if (d.n < C.strikes && d.next <= 0) {
      if (hyp(p.x - d.spot.x, p.y - d.spot.y) <= C.r + .15) hit(e, w, dmg(e, "mimicCombo", C.share), "mimicCombo");
      burst(e, d.spot.x, d.spot.y, C.r, 2, .22); e.mimicPose = C.blows[d.n % C.blows.length]; e.mimicBlow = (Number(e.mimicBlow) || 0) + 1; d.n++;
      const cur = Math.atan2(d.aim.y, d.aim.x), want = Math.atan2(p.y - e.y, p.x - e.x), a = cur + Math.max(-C.track, Math.min(C.track, wrapAngle(want - cur)));
      d.aim.x = Math.cos(a); d.aim.y = Math.sin(a); face(e, d.aim.x, d.aim.y); lurch(e, w, d.aim.x, d.aim.y, C.lurch);
      d.spot.x = e.x + d.aim.x * (bodyR(e) + C.reach); d.spot.y = e.y + d.aim.y * (bodyR(e) + C.reach);
      s.tele = d.n < C.strikes ? { type: "circle", x: d.spot.x, y: d.spot.y, radius: C.r } : null; d.next = C.every; }
    if ((d.n >= C.strikes && d.next <= 0) || s.t <= 0) { s.tele = null; recoverTo(e, s, "mimicCombo"); }
  },
  mimicTailWhip(e, s, w) {
    const d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.tele) { s.tele.x = e.x; s.tele.y = e.y; } if (s.t <= 0) { s.tele = null; e.mimicPose = "spin"; e.mimicBlow = (Number(e.mimicBlow) || 0) + 1;
        if (hyp(p.x - e.x, p.y - e.y) <= bodyR(e) + MIMIC.tail.r + .2 && hit(e, w, dmg(e, "mimicTailWhip"), "mimicTailWhip")) burst(e, p.x, p.y, .6, 2, .3);
        burst(e, e.x, e.y, bodyR(e) + MIMIC.tail.r, 0, .35); K.toPhase(s, "active", A_("mimicTailWhip").active); } return; }
    if (s.phase === "active") { if (s.t <= 0) recoverTo(e, s, "mimicTailWhip"); return; }
    settle(e, s);
  },
  mimicGrab(e, s, w) {
    const G = MIMIC.grab, d = s.data, p = w.player;
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.mimicPose = "grab"; d.lunge = 0; K.toPhase(s, "active", A_("mimicGrab").active); } return; }
    if (s.phase === "recover") { e.mimicTongue = 0; settle(e, s); return; }
    if (!d.caught) { // the tongue or tail snaps out along the lane
      d.lunge += w.dt; const out = Math.min(1, d.lunge / G.lunge), reach = bodyR(e) * .5 + d.len * out; e.mimicTongue = out; e.mimicReach = reach;
      if (laneDist(p.x, p.y, e.x, e.y, d.aim.x, d.aim.y, reach) <= G.width && p.hp > 0 && w.spinoHold?.(e, G.hold + G.guard)) {
        d.caught = true; d.from = hyp(p.x - e.x, p.y - e.y); d.tk0 = e.mimicTongue; e.mimicReach = d.from; d.next = G.first; mimicGrabStart(e, G.hold); e.mimicHolding = true; e.mimicPose = "hold"; w.say?.(MIMIC.text.grab); w.shake?.(.1, .15); return; }
      if (d.lunge > G.lunge + .12) { e.mimicTongue = 0; e.mimicReach = 0; recoverTo(e, s, "mimicGrab", .4); }
      return; }
    if (d.done) { K.toPhase(s, "recover", A_("mimicGrab").recover); return; }
    if (!(p.hp > 0)) { letGo(e, s, w); K.toPhase(s, "recover", A_("mimicGrab").recover); return; }
    const h = mimicHeading(e), r = bodyR(e) + G.close, from = Math.max(r, Number(d.from) || r); e.mimicTongue = Math.max(0, e.mimicTongue - w.dt * G.reel); const rr = r + (from - r) * Math.min(1, e.mimicTongue / Math.max(.05, Number(d.tk0) || 1)); e.mimicReach = rr; w.carry?.(e.x + h.x * rr, e.y + h.y * rr); // reeled in as the tongue or tail draws back
    const left = mimicGrabTick(e, w.dt, G); d.next -= w.dt;
    if (d.n < G.punches && d.next <= 0) { d.n++; d.next = G.every; e.mimicPose = d.n % 2 ? "punch" : "chop"; e.mimicBlow = (Number(e.mimicBlow) || 0) + 1; hit(e, w, dmg(e, "mimicGrab", G.share), "mimicGrab", { piercing: true, grab: true }); burst(e, p.x, p.y, .5, 2, .25); w.shake?.(.08, .1); }
    if (!(left > 0) || s.t <= 0) { e.mimicPose = "kick"; letGo(e, s, w, true); recoverTo(e, s, "mimicGrab"); }
  },
  mimicUpheaval(e, s, w) {
    const U = MIMIC.upheaval, d = s.data, p = w.player, F = mimicPools(e);
    if (s.phase === "windup") { if (s.t <= 0) { s.tele = null; e.mimicPose = "upheaval"; d.wave = 0; d.next = 0; w.say?.(MIMIC.text.upheaval); K.toPhase(s, "active", A_("mimicUpheaval").active); } return; }
    if (s.phase === "recover") { settle(e, s); return; }
    d.next -= w.dt;
    if (d.wave < U.waves && d.next <= 0) { quakeWave(e, s, w, F, d.wave); d.wave++; d.next = U.every; e.mimicBlow = (Number(e.mimicBlow) || 0) + 1; }
    funnel(e, w, F);
    let live = null; for (const q of F.marks) if (q.on && (!live || q.t / q.total > live.t / live.total)) live = q;
    s.tele = live ? { type: "circle", x: live.x, y: live.y, radius: live.r, left: live.total - live.t, total: live.total } : null;
    if ((d.wave >= U.waves && !live) || s.t <= 0) { s.tele = null; recoverTo(e, s, "mimicUpheaval"); }
  },
  mimicPounce(e, s, w) {
    const P = SK.cat.pounce, d = s.data, p = w.player;
    if (s.phase === "windup") { if (e.mimicStalk) e.mimicStalk.t = s.t; if (s.t <= 0) { s.tele = null; d.left = P.time; e.mimicStalk = { form: "cat", kind: "pounce", t: P.time, total: P.time }; K.toPhase(s, "active", A_("mimicPounce").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) e.mimicStalk = null; return; }
    if (d.left > 0) { d.left -= w.dt; lurch(e, w, d.aim.x, d.aim.y, d.len / P.time * w.dt); if (e.mimicStalk) e.mimicStalk.t = d.left; }
    if (!d.hit && hyp(p.x - (e.x + d.aim.x * bodyR(e)), p.y - (e.y + d.aim.y * bodyR(e))) <= P.reach) { d.hit = true; hit(e, w, dmg(e, "mimicPounce"), "mimicPounce"); }
    if (d.left <= 0 || s.t <= 0) { e.mimicStalk = { form: "cat", kind: "prowl", t: 0, total: 1 }; K.toPhase(s, "recover", A_("mimicPounce").recover); }
  },
  mimicSwipe(e, s, w) {
    const Sw = SK.cat.swipe, Sp = SK.cat.spring, d = s.data, p = w.player;
    if (s.phase === "windup") { if (e.mimicStalk) e.mimicStalk.t = s.t; if (s.t <= 0) { s.tele = null;
        if (inArc(e, p.x, p.y, d.aim, bodyR(e) + Sw.reach + .2, MIMIC.stalker.swipeArc)) hit(e, w, dmg(e, "mimicSwipe"), "mimicSwipe");
        d.left = Sp.time; e.mimicStalk = { form: "cat", kind: "hop", t: Sp.time, total: Sp.time }; K.toPhase(s, "active", A_("mimicSwipe").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) e.mimicStalk = null; return; }
    if (d.left > 0) { d.left -= w.dt; lurch(e, w, -d.aim.x, -d.aim.y, Sp.distance / Sp.time * w.dt); }
    if (d.left <= 0 || s.t <= 0) { e.mimicStalk = { form: "cat", kind: "prowl", t: 0, total: 1 }; K.toPhase(s, "recover", A_("mimicSwipe").recover); }
  },
  mimicApeLeap(e, s, w) {
    const L = SK.ape.leap, d = s.data, p = w.player;
    if (s.phase === "windup") { if (e.mimicStalk) e.mimicStalk.t = s.t; if (s.t <= 0) { s.tele = { type: "circle", x: d.to.x, y: d.to.y, radius: L.radius, locked: true }; d.t = 0; d.from = { x: e.x, y: e.y }; e.mimicStalk = { form: "ape", kind: "leap", t: L.time, total: L.time }; K.toPhase(s, "active", A_("mimicApeLeap").active); } return; }
    if (s.phase === "recover") { if (s.t <= 0) e.mimicStalk = null; return; }
    if (d.t < L.time) { d.t = Math.min(L.time, d.t + w.dt); const k = d.t / L.time, tx = d.from.x + (d.to.x - d.from.x) * k, ty = d.from.y + (d.to.y - d.from.y) * k;
      const mx = tx - e.x, my = ty - e.y, m = hyp(mx, my); if (m > 1e-6) lurch(e, w, mx / m, my / m, m); e.mimicStalkLift = Math.sin(Math.PI * k) * L.lift; if (e.mimicStalk) e.mimicStalk.t = L.time - d.t;
      if (d.t >= L.time) { e.mimicStalkLift = 0; s.tele = null; if (!d.hit) { d.hit = true; if (hyp(p.x - d.to.x, p.y - d.to.y) <= L.radius + .2) hit(e, w, dmg(e, "mimicApeLeap"), "mimicApeLeap", { jumpable: true }); } burst(e, d.to.x, d.to.y, L.radius, 0, .45); w.shake?.(.1, .15);
        e.mimicStalk = { form: "ape", kind: "prowl", t: 0, total: 1 }; K.toPhase(s, "recover", A_("mimicApeLeap").recover); } return; }
    if (s.t <= 0) K.toPhase(s, "recover", A_("mimicApeLeap").recover);
  },
};
export function mimicGrabStart(e, seconds) { e.mimicGrabLeft = seconds; e.mimicGrabTotal = seconds; e.mimicMash = 0; }
// One upheaval wave: a mark where she stands, and pieces from a ring round it (a structure's stone where a wall stands; never a piece
// from outside the map). The map is never touched: the pieces and the broken ground are its own pools.
function quakeWave(e, s, w, F, n) {
  const U = MIMIC.upheaval, p = w.player, mi = F.marks.findIndex((q) => !q.on); if (mi < 0) return false;
  const m = F.marks[mi]; m.on = true; m.x = p.x; m.y = p.y; m.r = U.r; m.t = 0; m.total = U.rise + U.fly; m.dmg = dmg(e, "mimicUpheaval", U.share);
  const a0 = unitHash(`${e.id}:mimic-quake:${s.seq}:${n}`) * TAU;
  for (let i = 0; i < U.pieces; i++) { const d = take(F.debris); if (!d) break; const a = a0 + i / U.pieces * TAU, rr = U.ring[0] + (U.ring[1] - U.ring[0]) * unitHash(`${e.id}:mimic-quake-r:${s.seq}:${n}:${i}`);
    d.on = true; d.x0 = d.x = p.x + Math.cos(a) * rr; d.y0 = d.y = p.y + Math.sin(a) * rr; d.lift = 0; d.t = 0; d.mark = mi; d.stone = solid(w, d.x0, d.y0); d.spin = a;
    const q = take(F.scars) || oldest(F.scars); q.on = true; q.x = d.x0; q.y = d.y0; q.r = U.scar.r; q.t = 0; q.life = U.scar.life; q.ang = a; }
  burst(e, e.x, e.y, 2.2, 0, .5); w.shake?.(U.shake, .35); return true;
}
// The upheaval draws nearby ordinary creatures toward her: a bounded scan, a bounded number moved, never a boss, a beast, an ally, a
// mount, a quest creature or a friendly Triceratops.
const FUNNEL_NEVER = ["boss", "worldBeast", "questingBeast", "stalker", "playerAlly", "mount", "mountView", "astralAllyOf", "astralCompanionOf", "questTarget", "bountyTarget", "passiveBehavior", "ambient", "npc", "person", "untargetable", "hidden", "illusion"];
export function mimicFunnelEligible(e, q) {
  if (!q || q === e || q.dead || q.kind === MIMIC_KIND) return false;
  for (const k of THRALL_NEVER) if (q[k]) return false;
  for (const k of FUNNEL_NEVER) if (q[k]) return false;
  if (q.kind === "triceratops" && q.triceratopsDisposition !== "bad" && q.triceratopsBetrayed !== true) return false;
  return true;
}
function funnel(e, w, F) {
  const U = MIMIC.upheaval.funnel, p = w.player; let looked = 0, moved = 0;
  for (const q of w.enemies || []) { if (q === e) continue; if (++looked > U.scan || moved >= MIMIC.caps.funnel) break; if (!mimicFunnelEligible(e, q)) continue;
    const dx = p.x - q.x, dy = p.y - q.y, m = hyp(dx, dy); if (m > U.radius || m < 1.2) continue;
    if (w.move(q, dx / m * U.pull * w.dt, dy / m * U.pull * w.dt)) { moved++; if (!q.mimicFunnelled) { q.mimicFunnelled = true; F.funnelled++; } } }
  return moved;
}

// ---------------------------------------------------------------- readiness
export function mimicCan(e, s, w, id) {
  const A = MIMIC_ATTACKS[id]; if (!A) return true; const F = mimicPools(e);
  if (MIMIC_STALKER_MOVES.includes(id)) return e.mimicForm === "stalker";
  if (e.mimicForm) return false; // in a form it fights with that beast's moves only
  if (id === "mimicCopyStrike") return !!mimicHolds(e, "melee");
  if (id === "mimicCopyShot") return !!mimicHolds(e, "shot") && mimicLive(e, "bolts") === 0;
  if (id === "mimicCopyBlast") return !!mimicHolds(e, "spell") && mimicLive(e, "blasts") === 0;
  if (id === "mimicShift") return F.clock >= MIMIC.shift.first && F.clock - F.shiftAt >= MIMIC.shift.gap && mimicFormsReady(w.mimicPack || K?.pack, K?.attacks).length > 0;
  if (id === "mimicUpheaval") return mimicLive(e, "marks") === 0 && mimicLive(e, "debris") === 0;
  if (id === "mimicGrab") return !(w.player?.hp <= 0);
  return true;
}

// ---------------------------------------------------------------- every fighting frame, before the shared brain
// Its head turns toward the Wayfarer between moves; the form's pose fields are cleared between its borrowed moves.
export function mimicTick(e, s, w, p) {
  if (s.attack || s.broken > 0 || e.hitStun > 0) return false;
  turnToward(e, p.x, p.y, MIMIC.turn, w.dt);
  if (e.mimicForm === "spinoRex") { const h = mimicHeading(e), q = e.spinoHeading; if (q && typeof q === "object") { q.x = h.x; q.y = h.y; } else e.spinoHeading = { x: h.x, y: h.y }; } // the Spinosaurus's moves read its own heading
  if (e.mimicForm === "sunTitan") { const h = mimicHeading(e), q = e.sunHeading; if (q && typeof q === "object") { q.x = h.x; q.y = h.y; } else e.sunHeading = { x: h.x, y: h.y }; } // and the Sun Titan's
  if (e.mimicForm === "stalker" && !e.mimicStalk) e.mimicStalk = { form: "cat", kind: "prowl", t: 0, total: 1 };
  return false;
}
// monster-pack.ts endAttack: a move's pose ends with it (a hold is let go on its next frame: mimicFrame's guard).
export function mimicEndAttack(e, s) {
  e.mimicPose = null; e.mimicTongue = 0; e.mimicReach = 0; if (!e.mimicForm) e.mimicStandTo = 0; if (e.mimicCloakTo > 0) e.mimicCloakTo = 0; s.windupTotal = 0;
  if (e.mimicFx) for (const b of e.mimicFx.beams) b.on = false;
  if (e.mimicForm) { Object.assign(e, FORM_POSE); e.mimicStalkLift = 0; if (e.mimicForm === "stalker") e.mimicStalk = { form: e.mimicStalk?.form === "ape" ? "ape" : "cat", kind: "prowl", t: 0, total: 1 }; }
}

// ---------------------------------------------------------------- the save record
const num = (v, lo = 0, hi = Infinity) => { const n = Number(v); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : lo; };
// save.mimicEye: { v, copied (blows it learned from you), shifted (forms it took), mimicry (times its Echo fired your other tool) }
// (additive at schema 14, normalised in freshSave and migrateSave; unknown fields kept).
export function ensureMimicEyeState(save) {
  if (!save || typeof save !== "object") return { v: 1, copied: 0, shifted: 0, mimicry: 0 };
  const o = save.mimicEye && typeof save.mimicEye === "object" && !Array.isArray(save.mimicEye) ? save.mimicEye : {};
  save.mimicEye = { ...o, v: 1, copied: Math.floor(num(o.copied, 0, 1e9)), shifted: Math.floor(num(o.shifted, 0, 1e9)), mimicry: Math.floor(num(o.mimicry, 0, 1e9)) };
  return save.mimicEye;
}

// ---------------------------------------------------------------- its Echo: Mimicry (echoes.ts ECHOES.mimicEye)
// The roll for the n-th tool use: whether the other preset's tool fires too. Pure.
export function mimicEchoRoll(seed, n) { return hashSeed(`${seed}:mimic-echo:${n}`) % 100 < MIMIC_ECHO.chance; }
// The other preset's tool: the piece held for it (build-presets.ts save.presetGear), never the one in hand. Null when none (an empty or
// missing preset, a shared slot, the same piece). Pure.
export function otherPresetTool(save) {
  const ms = save?.magicSkills, cur = Number(ms?.preset) === 1 ? 1 : 0, held = Array.isArray(save?.presetGear) ? save.presetGear[1 - cur] : null, q = held && typeof held === "object" ? held.secondary : null;
  if (!q || typeof q !== "object" || q.slot !== "secondary") return null;
  const now = save.equipment?.secondary; if (now && (now === q || (q.tag && now.tag === q.tag) || (q.uid && now.uid === q.uid))) return null;
  return q;
}
