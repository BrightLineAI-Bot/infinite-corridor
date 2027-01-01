// The Wandering Belfry (2026-12-27; the boss catalogue's W1, approved by Tim: "Let's go ahead and do em", "Okay, keep going with the
// bosses"): a cathedral bell-tower that walks the land on four legs of stacked masonry, ringing for a congregation that never comes. A
// square nave with two tiers of open windows and a door-mouth at its front; a belfry cage on top with one great bronze bell on a yoke;
// a spire. An original design: no borrowed names, art or levels.
//
// The twist: part breaks (part-break.ts, its first user), Monster Hunter style (Tim, 2026-12-27: "shorter staggers... it carries on
// functioning more or less normally"). Each leg has its own health pool (`share` of its health, BELFRY_PARTS), but only ONE leg is
// exposed at a time (its cracks glow: the leg under strain; BELFRY.expose): only that leg takes part damage, so area blows cannot
// break all four at once. After it breaks, or after `expose.every` s, the strain moves to another leg. A break makes it flinch
// briefly (BELFRY.breaks.stagger); most of that leg's stones fall away and it walks on a rickety timber-and-iron frame, a stilt,
// which cannot Nave Stamp and takes `breaks.taken` of the blows struck at it. The bell's yoke is a small high target (struck from
// its fallen masonry or in a jump, or by a share of every ranged blow); broken, Tolling is silenced for the rest of the fight. At
// half health it kneels: the Kneeling Tower, a three-legged crawl; the bell tears loose and it swings it on its chain (Bell Flail),
// and Masonry Fall comes twice as often. Broken legs never make it kneel (Tim: "by the end you are basically fighting something on
// stilts, which can still walk and attack").
//
// Where: the world-beast pool, ring `minDepth` out, Aperture tier BELFRY_APERTURE; picked as often as any other free beast, `castle`
// times as often within `castleNear` sections of an Overland Castle, and ONLY on ground never entered before (world-beasts.ts
// POOL_FRESH: a journey's explored sections roll exactly as they always did). It retreats home to the old keeps (an Overland Castle).
//
// This module is data: its numbers (BELFRY), moves (BELFRY_ATTACKS, spread into monster-pack.ts ATTACK_MODULES for their names, text and
// tags), parts (BELFRY_PARTS, part-break.js?v=r1572-323090576d2c's table), world-beast row (BELFRY_PROFILE), pool joining (BELFRY_POOL), first-kill spoils
// (BELFRY_SPOILS) and its Echo, Vesper (VESPER, VESPER_ECHO). The runtime is belfry-moves.ts, the game hooks belfry-hooks.ts, the shared
// pose belfry-rig.ts, the art belfry-render.ts and close-view-beast-belfry.ts.
import { BEAST_TELL_KINDS } from "./beast-tells.js?v=r1572-323090576d2c";

export const BELFRY_KIND = "belfry";
export const BELFRY_ID = "belfry"; // its world-beast id (WORLD_BEASTS key) and its Echo's id
export const BELFRY_NAME = "The Wandering Belfry";
export const isBelfry = (e) => e?.kind === BELFRY_KIND;

// ---------------------------------------------------------------- its world-beast row (world-beasts.ts WORLD_BEASTS.belfry)
// `chance` 0: it adds nothing to a section's claim total. Its vitals are a world boss's (beastProfileVitals, the regional ramp and Beast
// Torment as for every world beast); its blows the shared beast calibration times each move's `damage` (BELFRY_ATTACKS).
export const BELFRY_PROFILE = Object.freeze({
  kind: BELFRY_KIND, name: BELFRY_NAME, chance: 0, minDepth: 6, cooldownSlain: 28, cooldownEscaped: 30,
  hitsToKill: 74, hpPerLevel: 33, damageShare: .24, speed: .8, attackGap: .3, staggerResistance: 1, rewardMarks: 220, rewardPerLevel: 22,
  home: "keeps", retreatMoves: "through",
  flee: "The Wandering Belfry turns, slow as a church door, and walks away toward the old keeps, its bell still swinging.",
  homeLine: "Among the old keeps the Wandering Belfry folds its legs under it and settles, and in a moment it is only a ruined tower, ivy at its windows, its bell hanging still.",
  arrive: "A bell is ringing where there is no tower. Then the tower comes over the rise on four legs of stacked stone, its windows lit, its great bell swinging. The Wandering Belfry is here.",
  slain: "The Wandering Belfry kneels for the last time. Its windows go dark one tier at a time, and the great bell gives one cracked note and is still.",
  gone: "The Wandering Belfry has rung for you long enough. It walks on, tolling, toward a congregation somewhere else.",
});
export const BELFRY_APERTURE = 6; // its Aperture tier (world-beasts.ts BEAST_APERTURE): the catalogue's tier 6

// ---------------------------------------------------------------- how it joins the pool (world-beasts.ts POOL_FRESH)
// A fresh-ground member, as the Unfolder: only on a first entry, at its own hashed roll (`version` names the roll's stream), its weight's
// share of the free beasts' weights. `castle`: its weight within `castleNear` sections (Chebyshev) of an Overland Castle (landscape.ts
// castleSection: keep country).
export const BELFRY_POOL = Object.freeze({ version: 1, weight: 1, castle: 3, castleNear: 2 });

// ---------------------------------------------------------------- the numbers
export const BELFRY = Object.freeze({
  version: 1,
  radius: 2.2, // its body radius for blows (tiles): the nave over its four legs, about 5 x 5 tiles of footprint
  // walking: tiles a second, radians a second it turns, the distance it closes to, how far it sees, the inset from the section's edge
  walk: Object.freeze({ speed: 1.35, turn: 1.4, standoff: 3.3, sight: 13, inset: 2.4, size: 32 }),
  // its gait (presentation, read by belfry-rig.ts): s a full four-beat cycle, tiles a step, tiles a foot lifts, the body's sway
  gait: Object.freeze({ period: 2.2, stride: 1, lift: .55, sway: .07 }),
  first: 1.2, // s before its first move once roused
  gap: 1.15, // s it walks between one move and the next
  // the parts: a leg's break flinch (s it stands shaken, no move: Monster Hunter short), the limp on its stilts (speed per broken leg,
  // the veer toward the broken side in radians: slight, it walks on), `high` (tiles of a fallen stone's top she must stand within to
  // strike the yoke from it), `taken` (a blow struck at a broken leg's stilt hurts this much: the extra comes off its health)
  breaks: Object.freeze({ stagger: .9, limp: .94, veer: .12, high: .6, taken: 1.25 }),
  // the exposed leg (only it takes part damage): the strain moves to another unbroken leg (hashed) after `every` s, or `after` s past a
  // break (once the flinch is over); `pulse` the glow's beat (Hz, presentation)
  expose: Object.freeze({ every: 15, after: .9, pulse: 1.6 }),
  // the Kneeling Tower (at `at` of its health; never from broken legs): its kneel's drop (tiles), its crawl's speed, Masonry Fall's
  // cooldown share (twice as often), the transition's stagger (s)
  kneel: Object.freeze({ at: .5, drop: 1.1, speed: .7, masonry: .5, stagger: 1 }),
  // Tolling: `rings` rings `every` s apart rolling out to `radius` over `life` s each; a ring strikes within `band` of its edge, never
  // ground higher than the bell's (`above` of a level: adventure-creatures.ts ADV.toll's rule) nor her on a fallen stone
  toll: Object.freeze({ rings: 3, every: .45, radius: 6, life: .9, band: .5, above: .25 }),
  // Masonry Fall: `min` + a hashed 0..`more` stones (never more than the pool's 6), one on her and the rest ahead of her `spacing` tiles
  // apart (`side` tiles of hashed sideways scatter); each falls after `warn` + `step` × its place, strikes within `radius`, then stays
  // `stay` s as a cover block (it stops Choir Window bolts; standing on one she is above the toll and can reach the yoke)
  masonry: Object.freeze({ min: 4, more: 2, spacing: 1.6, side: .7, warn: .55, step: .12, radius: .8, stay: 8, block: .55 }),
  // Nave Stamp: the leg on her side lifts (its shadow tracked over her for `track` of the wind-up, then committed) and drops: `radius`
  stamp: Object.freeze({ track: .62, radius: 1.45, lift: 2.4 }),
  // Choir Windows: `bolts` pale bolts down marked lanes fanned over `fan` radians toward her, `speed` tiles a second, `range` tiles,
  // each striking within `radius`; walls and fallen stones stop them
  choir: Object.freeze({ bolts: 5, fan: .9, speed: 10, range: 9.5, radius: .35 }),
  // Door-Mouth Inhale: its door opens and pulls her (`pull` tiles a second, within `reach` tiles); within `catch` of the door she is
  // taken into the Bell Chamber for `seconds` s, a toll every `every` s; each attack or dodge pressed takes `mash` s off (down to `floor`
  // s left); let go, she is thrown `throw` tiles out
  inhale: Object.freeze({ pull: 2.8, reach: 6.5, catch: .95, seconds: 2, every: .5, mash: .32, floor: .2, throw: 1.8 }),
  // Bell Flail (the Kneeling Tower): the loose bell swung once round on its chain, `radius` tiles out; standing within `duck` tiles of
  // its centre (adjacent to it) the bell passes over her at its lowest; it sweeps a full turn over the move's active time
  flail: Object.freeze({ radius: 4.5, duck: 2.85, pad: .35 }),
  text: Object.freeze({
    kneel: "The Wandering Belfry buckles to its knees, and its great bell tears loose on its chain. The Kneeling Tower!",
    leg: "A leg of the Belfry crumbles away beneath it! It lurches, and walks on, on a frame of old timber.",
    expose: "Cracks glow on another of its legs: that one bears the strain now.",
    yoke: "The bell's yoke cracks and the bell hangs crooked and dumb: it will toll no more.",
    caught: "The door-mouth swallows you: the Bell Chamber!",
    freed: "You tumble out of the Bell Chamber.",
    toll: "The Belfry's bell swings back: rings are coming.",
  }),
});

// ---------------------------------------------------------------- its parts (part-break.js?v=r1572-323090576d2c's table)
// Four legs, each about 12% of its health (front-left, front-right, back-left, back-right: `at` is [forward, right] from its centre),
// struck from beside them, and only the exposed one at a time (BELFRY.expose; part-break.ts partStruck's `open` mask); the yoke, a small high target, struck only from above or by `ranged` of every blow from out of reach.
export const BELFRY_PARTS = Object.freeze({
  id: "belfry", version: 1, meleeReach: 1.8, partReach: .85,
  parts: Object.freeze([
    Object.freeze({ id: "legFL", tag: "leg", side: -1, share: .12, at: Object.freeze([1.55, -1.55]), radius: .9, reach: "ground" }),
    Object.freeze({ id: "legFR", tag: "leg", side: 1, share: .12, at: Object.freeze([1.55, 1.55]), radius: .9, reach: "ground" }),
    Object.freeze({ id: "legBL", tag: "leg", side: -1, share: .12, at: Object.freeze([-1.55, -1.55]), radius: .9, reach: "ground" }),
    Object.freeze({ id: "legBR", tag: "leg", side: 1, share: .12, at: Object.freeze([-1.55, 1.55]), radius: .9, reach: "ground" }),
    Object.freeze({ id: "yoke", tag: "yoke", side: 0, share: .06, at: Object.freeze([0, 0]), radius: .6, reach: "high", ranged: .35 }),
  ]),
});
export const BELFRY_YOKE = 4; // the yoke's index in BELFRY_PARTS
export const BELFRY_LEG_MASK = 15;

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` × its damage (the shared world-beast calibration): the Nave Stamp and the Bell Flail are its big hits (two or three take a
// strong build), Tolling a heavy one, each stone, bolt and chamber toll chip. Its own frame runs every move (belfry-moves.ts).
export const BELFRY_ATTACKS = Object.freeze({
  belToll: { id: "belToll", name: "Tolling", range: [0, 6], cooldown: 6.5, windup: .9, active: 1.4, recover: .8, damage: 1, tags: ["ground", "height"], text: "Its bell swings back and strikes: three rings roll out along the ground, one after another. Jump each one, or stand higher than the bell (on its fallen stones)." },
  belMasonry: { id: "belMasonry", name: "Masonry Fall", range: [3, 9], cooldown: 8, windup: .8, active: 1.4, recover: .7, damage: .6, tags: ["ground", "ranged"], text: "It shakes, and dressed stones drop on the marked spots: one on you, the rest where you are going. They stay a while as cover." },
  belStamp: { id: "belStamp", name: "Nave Stamp", range: [0, 3.5], cooldown: 5, windup: 1, active: .25, recover: .8, damage: 1.55, big: true, tags: ["ground", "melee"], text: "A leg lifts over you; its shadow grows on the ground, and it drops. Roll out of the shadow. A broken leg, left on its stilt, cannot stamp." },
  belChoir: { id: "belChoir", name: "Choir Windows", range: [2, 8], cooldown: 6, windup: .75, active: 1, recover: .7, damage: .45, tags: ["ranged"], text: "Its window tiers flare and five pale bolts fly down the marked lanes. Walls and its fallen stones stop them." },
  belInhale: { id: "belInhale", name: "Door-Mouth Inhale", range: [1.5, 6], cooldown: 11, windup: .85, active: 1.4, recover: .8, damage: .35, tags: ["control", "grab"], text: "Its front door opens and draws you in. Caught, you are rung inside the Bell Chamber." },
  belFlail: { id: "belFlail", name: "Bell Flail", range: [0, 5.2], cooldown: 7, windup: 1.1, active: 1, recover: .9, damage: 1.5, big: true, phase: 2, tags: ["ground", "sweep"], text: "Kneeling, it swings its loose bell once round on its chain. Roll through it, or duck under it by standing right beside the tower." },
});
export const BELFRY_MOVES = Object.freeze(Object.keys(BELFRY_ATTACKS));
// How often each is chosen among those ready (a weighted, hashed pick: no Math.random).
export const BELFRY_WEIGHTS = Object.freeze({ belToll: 3, belMasonry: 3, belStamp: 4, belChoir: 3, belInhale: 2, belFlail: 4 });
// Bounded pools on it (made once, e.belFx): toll rings, masonry blocks (at most 6, the catalogue's fixed pool), bolts (5), marks, bursts.
export const BELFRY_CAPS = Object.freeze({ rings: 3, stones: 6, bolts: 5, marks: BEAST_TELL_KINDS.belfry.cap /* its tells (beast-tells.ts; 8 before) */, bursts: 10, actors: 1 });

// ---------------------------------------------------------------- its first kill (on top of the world-beast bounty, Sigil and Echo)
// A Belfry Stone (save.materials.belfryStone) for each leg broken in the fight that felled it: the first kill only (the pool's first
// spoils, game.ts takeFirstSpoils, which is saved).
export const BELFRY_SPOILS = Object.freeze({ material: "belfryStone", perLeg: 1, word: "belfry stone",
  text: (n) => `${n} Belfry Stone${n === 1 ? "" : "s"}: dressed stone from its broken legs, still ringing faintly when struck.` });

// ---------------------------------------------------------------- its Echo: Vesper (2 notches)
// Given by its first fall (echoes.ts echoDrop: certain from a world beast's first kill), or on load for a Belfry slain before. Every
// `every`th dodge rings a small bell ring at her feet: `share` of her weapon's hit (game.ts artPower) on every foe within `radius`, and a
// `stagger` s stagger (game.ts dodgeBurst: not on bosses).
export const VESPER_ECHO_ID = BELFRY_ID;
export const VESPER = Object.freeze({ every: 4, share: .4, radius: 1.7, stagger: .5 });
export const VESPER_TEXT = `Every ${VESPER.every}th dodge rings a bell at your feet: ${Math.round(VESPER.share * 100)}% of your weapon's hit on foes round you, and a stagger.`;
export const VESPER_ECHO = Object.freeze({ name: "Vesper", cost: 2, trigger: "dodge", module: "vesperRing", creature: BELFRY_NAME, certain: true, text: VESPER_TEXT });
