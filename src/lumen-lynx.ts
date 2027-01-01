// Lumenlynx (Tim, 2026-12-29: "a white kind of feline... a mix between a cat and a lizard... a purple crest of fur along its back and
// a purple tail... the top of its head goes back into a flat frill... aggressive... darts around"): a world beast at the Stalker's tier
// and above, below the Questing Beast. A lean white cat-lizard, long in the leg and low in the shoulder, with pearl scale along its flanks,
// a wedge of a dragon's head whose skull sweeps back into a flat frill that fades from white to violet, a soft mane of violet fur-quills
// down its spine (tufts, not spikes), violet star-freckles across its shoulders where its light gathers, and a long tail banded violet
// toward a fan of fur-tipped quills. Tim's toy was the starting point; the design is our own: the cat's legs and paws, the frill's flat
// fan, the freckles that fire its quills, the tail's fan and the name are original, and no toy's sculpt, colour pattern or name is used.
//
// It runs with the Questing Beast as one of its outriders, follows that beast's trail across the Corridor, and hunts beside the Stalker
// (lumen-lynx-join.ts: it can come into a Questing Beast or Stalker fight, and into a fight with any of its new kin, NEW_BEAST_KIN).
//
// Its moves (lumen-lynx-moves.ts runs them, every number here):
// - Claw Rake and Pounce, its basics; it darts between them (a quick side-step dash, never standing still for long).
// - Starquill Volley: the freckles light and it looses quills of light that fly out on visible trails in every direction, curve, and
//   converge on one marked ring where she stood (it follows her for the first part of their flight, then holds: dodge out of it).
// - Violet Afterimage: it crouches (or darts aside) while a violet afterimage of itself charges down a marked lane, rakes twice on marked
//   arcs and fades. Below half health two images come, one either side.
// - Twin Gaze: two thin beams from its eyes start wide and scissor in on her (each strikes once). Lumen Breath: one great beam from its
//   mouth along a wide marked lane (its big hit).
// - Comet Drill: Tim, 2026-12-29: spinning a whole body looks bad, so it never turns its body over: it tucks into a dedicated drill form,
//   a violet whirl at the front with a white streak behind, and drives down a marked lane.
// - Underdrive: it drills into the ground, runs under it (a violet ripple) and erupts under her on a marked ring, rakes, dives, and comes
//   up again in violet streaks. Sometimes its last eruption carries it up into the sky, out of view, and it comes down as Starfall: a
//   marked landing and a bounded shower of violet meteors round it, each marked before it falls.
//
// This module is data: LYNX_PROFILE (its world-beast row), LYNX_POOL (its home ground), LYNX (numbers), LYNX_ATTACKS (spread into
// monster-pack.ts ATTACK_MODULES), LYNX_WEIGHTS, LYNX_CAPS (bounded pools), LYNX_VIEW (its art's sizes) and its Echo, Starquill
// (STARQUILL, STARQUILL_ECHO). The runtime is lumen-lynx-moves.ts, the hooks lumen-lynx-hooks.ts, the Standard View art
// lumen-lynx-render.ts and the Close View body close-view-beast-lynx.ts. No Math.random anywhere: every choice is hashed.
import { BEAST_TELL_KINDS } from "./beast-tells.ts"; // its tell pool's size (beast tells stage 2)

export const LYNX_KIND = "lumenLynx";
export const LYNX_ID = "lumenLynx"; // its world-beast id (WORLD_BEASTS key), its pack kind and its Echo's id
export const LYNX_NAME = "Lumenlynx";
export const isLynx = (e) => e?.kind === LYNX_KIND;

// ---------------------------------------------------------------- its world-beast row (world-beasts.ts WORLD_BEASTS.lumenLynx)
// `chance` 0: it adds nothing to a section's claim total (encounter pacing's bound untouched); it joins the pool by replacement
// (world-beasts.ts POOL_JOIN, from POOL version 5). Its vitals are a world beast's (beastProfileVitals: the Wayfarer-only tuning below
// ring 100 phased into the region's by 150, and Beast Torment). Between the Stalker and the Mountain Turtle (78 / 34 / .24), below the
// Questing Beast (.27 a blow and its pace).
export const LYNX_PROFILE = Object.freeze({
  kind: LYNX_KIND, name: LYNX_NAME, chance: 0, minDepth: 7, cooldownSlain: 24, cooldownEscaped: 28,
  hitsToKill: 66, hpPerLevel: 30, damageShare: .21, speed: 1.15, attackGap: .22, staggerResistance: .95, rewardMarks: 195, rewardPerLevel: 19,
  home: "peaks", retreatMoves: "walk", // it streaks home to the high peaks' snowfields (world-beasts.ts BEAST_HOMES.peaks, the Stormwheel's)
  flee: "Lumenlynx flattens its frill, wheels and streaks away over the ground, a white streak with violet at its heels, back along the Questing Beast's trail.",
  homeLine: "Far up on the snowfields of the high peaks a white shape stops, looks back once with violet eyes, and lies down where the starlight falls. Lumenlynx is home.",
  arrive: "Violet light flickers along the ground in a broken line, like stars caught in the grass, and something white is circling you too fast to follow. Lumenlynx is here: the Questing Beast's outrider has found you.",
  slain: "Lumenlynx goes down in a spray of violet light; its frill folds, its mane goes dark tuft by tuft, and the stars in its fur go out last.",
  gone: "Lumenlynx has run you ragged, and streaks off after the Questing Beast's trail. In time it will circle somewhere else.",
});
export const LYNX_APERTURE = 6; // its Aperture tier (world-beasts.ts BEAST_APERTURE): the Briar Stag's and the Astral Worm's

// ---------------------------------------------------------------- its home ground (world-beasts.ts POOL_JOIN: met everywhere, most here)
// The cold and starlit lands: the lunar wastes, the frost country and the crystal fields (landscape.ts regions at `regionVersion`), and
// the alien biome. `version` names its pool roll's stream.
export const LYNX_POOL = Object.freeze({ version: 1, biomes: Object.freeze(["alien"]), regions: Object.freeze(["lunar", "frost", "crystal"]), regionVersion: 11 });

// ---------------------------------------------------------------- the numbers (every one here, for tuning after a phone try)
export const LYNX = Object.freeze({
  version: 1,
  radius: .8, // its body radius for blows (tiles)
  wake: 13, // how near she comes before it wakes (tiles)
  first: 1, // s before its first move once woken
  gap: .55, // s between one move and the next (it darts in the gap)
  // Its movement: it prowls at `prowl` tiles a second toward `near`..`far` tiles from her when no move is ready in range; in the gap
  // between moves it darts: a dash of `dash` tiles at `dashSpeed` tiles a second to a hashed side, every `dartEvery` s at most.
  move: Object.freeze({ prowl: 4.2, near: 2.2, far: 5, dash: 3.2, dashSpeed: 13, dartEvery: 1.1, inset: 1 }),
  // Claw Rake: an arc `reach` tiles out, half-angle `half` radians, toward her (tracked for the first `track` of the wind-up).
  rake: Object.freeze({ reach: 2.3, half: 1.05, track: .6, lunge: .9 }),
  // Pounce: a leap onto a ring `radius` round her (tracked for the first `track`), at most `reach` tiles; `lift` tiles high.
  pounce: Object.freeze({ radius: 1.25, track: .55, reach: 8, lift: 1.4 }),
  // Starquill Volley: `count` quills fly out from its back fanned over `fan` radians round its rear, out `out` tiles and `up` high, then
  // curve in to one ring of `radius` tiles; each takes `flight` s plus `stagger` s per quill. The ring follows her at `steer` tiles a second
  // for the first `track` of the flight, then holds. At most `hits` quills strike her.
  quills: Object.freeze({ count: 7, fan: 4.4, out: 3.4, up: 2.2, flight: .95, stagger: .06, radius: .95, steer: 3.2, track: .55, hits: 2 }),
  // Violet Afterimage: each image charges down a lane `length` long, `half` tiles either side, at `speed` tiles a second (the lane tracks
  // her for the first `track` of the wind-up), then rakes `swipes` times on arcs `reach` out, `half` radians either side, `warn` s each,
  // and fades over `fade` s. Each lane runs `overrun` tiles past her (at most `length`); at most `hits` of the images' blows strike her a cast. Below `twoAt` of its health two images come, from `spread` tiles
  // either side of it, crossing on her. The body darts `aside` tiles
  // out of the lane when `asideChance` of its hashed roll says so, else crouches where it is.
  after: Object.freeze({ length: 9, half: .7, speed: 15, track: .6, swipes: 2, reach: 1.9, arc: 1, warn: .62 /* each rake's tell: the world-beast floor (beast-tells.ts; was .42) */, fade: .35, twoAt: .5, spread: 1.8, overrun: 1.6, hits: 3, aside: 2.4, asideChance: .5 }),
  // Twin Gaze: two beams from its eyes `length` long, `half` tiles thick, start `spread` radians either side of her and close at `sweep`
  // radians a second toward her (crossing on her), each striking once.
  gaze: Object.freeze({ length: 11, half: .32, spread: .7, sweep: 1.15, track: .7 }),
  // Lumen Breath: one beam from its mouth `length` long, `half` tiles either side, tracked for the first `track` of the wind-up; it
  // scorches the lane for `scorch` s (look only).
  breath: Object.freeze({ length: 12, half: .95, track: .6, scorch: 1.2 }),
  // Comet Drill: a lane `length` long at most, `half` either side, tracked for the first `track` of the wind-up; it drives down it at
  // `speed` tiles a second and stops at anything solid. The drill form grows in over `form` s.
  drill: Object.freeze({ length: 11, half: .95, track: .5, speed: 16, form: .3 }),
  // Underdrive: it digs in over the wind-up; under the ground it runs `under` s (a violet ripple toward her), then a ring `radius` round
  // her marks the eruption `warn` s ahead (tracked for the first `track`); erupted, it rakes once (`rake` s marked) and dives `dive` s;
  // `times` eruptions in all. On the last one its hashed roll (`sky`, or `skyLow` below `lowAt` of its health) carries it up into the
  // sky: it rises `rise` s, is gone `air` s, then a landing ring `land` tiles round her is marked `fall` s ahead (tracked for the first
  // `track`); landed, `meteors` violet meteors fall round it, `near`..`spread` tiles out, each marked `meteorWarn` s, `meteorStagger` s
  // apart, `meteorRadius` round; at most `meteorHits` strike her.
  burrow: Object.freeze({ under: .55, radius: 1.35, warn: .8, track: .55, rake: .62 /* the erupting rake's tell: the floor (was .45) */, dive: .35, times: 2, emerge: .25,
    sky: .4, skyLow: .7, lowAt: .5, rise: .45, air: .9, land: 2.2, fall: 1.25, landTrack: .5,
    meteors: 7, near: 1.6, spread: 4.8, meteorWarn: .75, meteorStagger: .14, meteorRadius: .95, meteorHits: 2 }),
  // The arrival roar when it comes into another fight (lumen-lynx-join.ts): it starts nothing for `arrive` s.
  arrive: 1.3,
  text: Object.freeze({
    quills: "Violet light gathers in Lumenlynx's freckles. Quills of light fly out on every side and turn back toward you!",
    after: "Lumenlynx crouches, and a violet afterimage of it tears loose and charges!",
    two: "Two afterimages tear loose from Lumenlynx, one on either side!",
    breath: "Light swells in Lumenlynx's throat. Get out of its line!",
    drill: "Lumenlynx tucks into a whirling violet drill!",
    dig: "Lumenlynx drills into the ground. Something is moving under you!",
    sky: "Lumenlynx bursts up out of the ground and into the sky, out of sight...",
    fall: "Starfall! It is coming down on you, and the stars with it!",
  }),
});

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` x its damage (the shared world-beast calibration, BEAST_THREAT): Lumen Breath, the Starfall landing and the Comet Drill are its
// big hits (two or three take a strong build); the rest chip. Wind-ups are the base ones (the world-boss pacing stretches them:
// monster-pack.ts packWindupScale). `passive` rows are a move's second blow (their own damage), never chosen alone.
export const LYNX_ATTACKS = Object.freeze({
  lnxRake: { id: "lnxRake", name: "Claw Rake", range: [0, 2.8], cooldown: 1.4, windup: .5, active: .15, recover: .45, damage: .6, tags: ["melee"], text: "A quick swipe of its white claws across a marked arc in front of it." },
  lnxPounce: { id: "lnxPounce", name: "Pounce", range: [2.4, 8], cooldown: 4, windup: .6, active: .35, recover: .5, damage: 1, tags: ["melee", "leap"], text: "It springs onto a marked ring where you stand." },
  lnxQuills: { id: "lnxQuills", name: "Starquill Volley", range: [3, 12], cooldown: 7, windup: 1, active: 1.5, recover: .5, damage: .6, tags: ["ranged", "converge"], text: "The stars in its fur light up and it looses quills of light that fly out on every side, curve, and come together on a marked ring where you stood. Leave the ring before they meet." },
  lnxAfter: { id: "lnxAfter", name: "Violet Afterimage", range: [2, 11], cooldown: 9, windup: .8, active: 2.2, recover: .4, damage: .9, tags: ["melee", "charge"], text: "It crouches while a violet afterimage of itself charges down a marked lane and rakes twice before it fades. Below half health, two come." },
  lnxAfterRake: { id: "lnxAfterRake", name: "Afterimage Rake", range: [0, 99], cooldown: 0, windup: 0, active: 0, recover: 0, damage: .55, passive: true, tags: ["melee"], text: "The afterimage's rakes, each on a marked arc." },
  lnxGaze: { id: "lnxGaze", name: "Twin Gaze", range: [3, 11], cooldown: 8, windup: .9, active: 1, recover: .5, damage: .55, tags: ["beam"], text: "Two thin beams from its eyes open wide on either side of you and scissor shut on you. Dash through one, or out past their ends." },
  lnxBreath: { id: "lnxBreath", name: "Lumen Breath", range: [3, 12], cooldown: 11, windup: 1.3, active: .6, recover: .8, damage: 1.5, big: true, tags: ["beam"], text: "Light swells in its throat and it breathes one great beam down a wide marked lane. Step out of the lane." },
  lnxDrill: { id: "lnxDrill", name: "Comet Drill", range: [3, 11], cooldown: 7, windup: .8, active: .8, recover: .6, damage: 1.3, big: true, tags: ["melee", "charge"], text: "It tucks into a whirling violet drill with a white streak behind it and drives down a marked lane." },
  lnxBurrow: { id: "lnxBurrow", name: "Underdrive", range: [2, 12], cooldown: 18, windup: .7, active: 6, recover: .5, damage: .9, tags: ["ground", "burrow"], text: "It drills into the ground and erupts under you on a marked ring, rakes, dives and comes up again. Sometimes it bursts up into the sky." },
  lnxBurrowRake: { id: "lnxBurrowRake", name: "Erupting Rake", range: [0, 99], cooldown: 0, windup: 0, active: 0, recover: 0, damage: .55, passive: true, tags: ["melee"], text: "Its rake as it comes up out of the ground." },
  lnxStarfall: { id: "lnxStarfall", name: "Starfall", range: [0, 99], cooldown: 0, windup: 0, active: 0, recover: 0, damage: 1.4, big: true, passive: true, tags: ["ground", "leap"], text: "Out of the sky it comes down on a marked ring, and violet meteors fall round it, each on its own marked spot." },
  lnxMeteor: { id: "lnxMeteor", name: "Star Meteor", range: [0, 99], cooldown: 0, windup: 0, active: 0, recover: 0, damage: .45, passive: true, tags: ["ground"], text: "A violet meteor of Starfall's shower." },
});
export const LYNX_MOVES = Object.freeze(Object.keys(LYNX_ATTACKS));
export const LYNX_CHOSEN = Object.freeze(LYNX_MOVES.filter((id) => !LYNX_ATTACKS[id].passive)); // the moves it picks
// How often each is chosen among those ready (a weighted, hashed pick: no Math.random).
export const LYNX_WEIGHTS = Object.freeze({ lnxRake: 5, lnxPounce: 4, lnxQuills: 3, lnxAfter: 3, lnxGaze: 3, lnxBreath: 2, lnxDrill: 3, lnxBurrow: 2 });
// Bounded pools on it (made once, e.lnxFx): ground marks (lanes, rings, arcs), quills, meteors, bursts, the streak behind a dash or the
// drill, two afterimages; one actor.
export const LYNX_CAPS = Object.freeze({ marks: BEAST_TELL_KINDS.lumenLynx.cap /* its tells (beast-tells.ts; 18: a move's and Starfall's meteors) */, quills: 8, meteors: 8, bursts: 10, streak: 10, images: 2 });

// ---------------------------------------------------------------- its art's sizes (lumen-lynx-render.ts; tiles)
// Its body `length` tiles nose to rump and `height` at the shoulder; the tail `tail` long; the frill `frill` across; drawn at `lift` of
// a tile per tile up. The drill form `drill` long, `drillR` across at its base. Danger colours are its own violet-pink.
export const LYNX_VIEW = Object.freeze({ scale: .85, mouth: 1.05, length: 2.4, height: 1.15, tail: 1.9, frill: .62, lift: .8, drill: 1.7, drillR: .55, quillTrail: 8, streakAlpha: .7 });

// ---------------------------------------------------------------- its Echo: Starquill (2 notches)
// Given by its first fall (echoes.ts echoDrop: certain from a world beast's first kill; or one she fells when it came into another fight, game.ts kinJoinerReward),
// or on load for a Lumenlynx slain before (grantSlainEchoes). Every `every`th dodge
// looses quills of light from her that converge on the nearest foe within `reach` tiles: `share` of her weapon's hit on every foe within
// `radius` of where they meet, and a stagger of `stagger` s (game.dodgeBurst). The quills are drawn for `show` s.
export const STARQUILL_ECHO_ID = LYNX_ID;
export const STARQUILL = Object.freeze({ every: 3, reach: 8, share: .5, radius: 1.2, stagger: .4, show: .45, quills: 5 });
export const STARQUILL_TEXT = `Every ${STARQUILL.every}rd dodge looses quills of light that converge on the nearest foe: ${Math.round(STARQUILL.share * 100)}% of your weapon's hit where they meet, and a stagger.`;
export const STARQUILL_ECHO = Object.freeze({ name: "Starquill", cost: 2, trigger: "dodge", module: "starquill", creature: LYNX_NAME, certain: true, text: STARQUILL_TEXT });
