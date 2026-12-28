// The Gnomon (2026-12-28; the boss catalogue's W7, approved by Tim: "finish the bosses and make all those echoes and all their stuff
// available once they're defeated"): a colossal sundial. A leaning black obelisk-blade stands in a ring of dial-marks with twelve hour
// stones round it, and a small captive sun circles it. The light is not its power; its shadow is: a long dark blade on the ground,
// thrown away from the sun and sweeping round as the sun circles, like the hand of a clock. An original design: no borrowed names,
// art or levels.
//
// The twist: the clock. Standing in its shadow builds Umbra (UMBRA: a stack a second); at five the shadow bites (Eclipse Bite, a ring
// closing on the spot she stands, then snapping: roll out of it) and the stacks are spent; in the light they fade, one every two
// seconds. Its blows land harder on her the longer she lingers in the dark; hers land harder on it from the light (GNOMON.taken: twice
// while she stands in light). Strike the sun (in reach of it, or with any blow from range) and it flinches: the clock stalls a moment.
// Break an hour stone (melee swings beside it) and it fires no more. At half health a second sun rises and circles the other way: Two
// Suns, two shadows crossing (their overlap builds two stacks a second), and Midnight's keyhole of light drifts.
//
// Where: the world-beast pool, ring `minDepth` out, Aperture tier GNOMON_APERTURE; only on the Dune Sea and the ash lands (its ground:
// GNOMON_POOL.biomes and .regions), and only from POOL version 4 (world-beasts.ts POOL.join: a journey's sections on version 3 claim
// exactly as before). It goes home to the Dune Sea and sinks into the sand.
//
// This module is data: its numbers (GNOMON), moves (GNOMON_ATTACKS, spread into monster-pack.ts ATTACK_MODULES for their names, text
// and tags), world-beast row (GNOMON_PROFILE), pool joining (GNOMON_POOL), and its Echo, Hour Stone (HOUR_STONE, HOUR_STONE_ECHO). Its
// material, Gnomon Glass, is boss-skins.ts BOSS_MATERIALS's (the first kill and every kill after). The runtime is gnomon-moves.ts, the
// game hooks gnomon-hooks.ts, the shared pose gnomon-rig.ts, the art gnomon-render.ts and close-view-beast-gnomon.ts.

export const GNOMON_KIND = "gnomon";
export const GNOMON_ID = "gnomon"; // its world-beast id (WORLD_BEASTS key), its pack kind and its Echo's id
export const GNOMON_NAME = "The Gnomon";
export const isGnomon = (e) => e?.kind === GNOMON_KIND;

// ---------------------------------------------------------------- its world-beast row (world-beasts.ts WORLD_BEASTS.gnomon)
// `chance` 0: it adds nothing to a section's claim total (encounter pacing's bound untouched). Its vitals are a world boss's
// (beastProfileVitals, the regional ramp and Beast Torment as for every world beast; `hitsToKill` counts its blows taken from the light,
// GNOMON.taken.light, so the fight is about the Belfry's); its blows the shared beast calibration times each move's `damage`.
export const GNOMON_PROFILE = Object.freeze({
  kind: GNOMON_KIND, name: GNOMON_NAME, chance: 0, minDepth: 8, cooldownSlain: 28, cooldownEscaped: 30,
  hitsToKill: 140, hpPerLevel: 62, damageShare: .24, speed: 1, attackGap: .3, staggerResistance: 1, rewardMarks: 225, rewardPerLevel: 22,
  home: "dunes", retreatMoves: "through",
  flee: "The Gnomon's sun dims and slows. The obelisk tilts, and its whole dial slides away over the ground toward the Dune Sea, its shadow dragging after it.",
  homeLine: "Out on the Dune Sea the light goes long and red, and the Gnomon sinks into the sand blade first, its hour stones after it one by one, until only the shadow is left, and then the dusk takes that too.",
  arrive: "There is a shadow on the ground here that does not move with the sun. It moves with another one: a small fierce sun circling a black blade of stone taller than a tower, set in a ring of hour stones. The Gnomon is here.",
  slain: "The Gnomon's sun gutters and drops into the sand. The obelisk leans the last of the way and lies down along its own shadow, and the hour stones go dark, one, two, twelve.",
  gone: "The Gnomon has counted you enough. Its sun swings low, and the dial slides away over the ground; somewhere else, a shadow will turn the wrong way.",
});
export const GNOMON_APERTURE = 8; // its Aperture tier (world-beasts.ts BEAST_APERTURE): the catalogue's tier 8

// ---------------------------------------------------------------- how it joins the pool (world-beasts.ts POOL.join, version 4)
// A joined member: on its ground only (a section of the Dune Sea, biomeFor's `biomes`, or of the ash lands, landscape.ts regions
// version `regionVersion` of `regions`), by replacement at its own hashed roll (`version` names the roll's stream), its weight `weight`
// (times its rotation boost) among the free beasts' weights there, so every section it does not take goes to the very beast version 3
// gave it. Never before POOL version 4.
export const GNOMON_POOL = Object.freeze({ version: 1, weight: 1.5, biomes: Object.freeze(["desert"]), regions: Object.freeze(["ashfields", "emberlands", "volcanic"]), regionVersion: 5 });

// ---------------------------------------------------------------- the numbers
export const GNOMON = Object.freeze({
  version: 1,
  radius: 1.3, // its body radius for blows (tiles): the obelisk's foot
  sight: 13, // how far it sees (tiles)
  height: 10, // the obelisk's length (tiles)
  lean: .32, // its lean at rest (radians from upright), toward a hashed azimuth
  // the captive sun: its orbit radius (tiles), its height over the dial (tiles), radians a second it circles (a turn in about 40 s), how
  // far a melee swing reaches it (tiles from her centre to its point on the ground); its stagger pool (a share of its health, filled by
  // blows on the sun: melee in reach, and `ranged` of every blow she lands on the Gnomon from more than `rangedFrom` tiles); a full
  // pool flinches it and stalls the clock `stall` s (no orbit, no Umbra built or lost)
  sun: Object.freeze({ orbit: 6, alt: 2.4, rate: .16, reach: 1.9, pool: .035, ranged: .5, rangedFrom: 3.2, stall: 2, bob: .25 }),
  // the shadow: a quad from the foot away from the sun, `half0` either side at the foot, `half1` at its tip, `length` long
  shadow: Object.freeze({ half0: .85, half1: .5, length: 9 }),
  // the dial: its 12 hour stones on a ring `ring` tiles round the foot (kept `inset` inside the section); a stone breaks after `cracks`
  // melee swings within `reach` of it
  dial: Object.freeze({ stones: 12, ring: 7.5, inset: 1.2, cracks: 2, reach: 1.35, size: 32 }),
  taken: Object.freeze({ light: 2, shadow: 1 }), // the damage it takes: from the light twice, from its shadow as it is
  first: 1.3, // s before its first move once roused
  gap: 1.3, // s it waits between one move and the next
  // Two Suns (at `at` of its health): the second sun circles the other way at `rate2`, half a turn round from the first
  two: Object.freeze({ at: .5, rate2: -.2, stagger: 1 }),
  // Noon: the sun leaps overhead and the shadow shrinks to a disc at its foot (`radius`), which bursts as the wind-up ends
  noon: Object.freeze({ radius: 3, alt: 11 }),
  // Midnight: the sun hides behind the obelisk; for `dark` s every point within `radius` of the foot is shadow but a keyhole of light
  // (`hole` tiles across) thrown `from`..`to` tiles from her (hashed side); with Two Suns it drifts round her at `drift` radians a second
  midnight: Object.freeze({ dark: 3, radius: 9.5, hole: 1, from: 2.2, to: 3.6, drift: .55, hide: .7 }),
  // Sundial Strike: the obelisk tips and slams down along its shadow's line (fixed as it begins: the shadow marks where it lands),
  // `half` either side, `length` long; chosen only when she stands within `near` of that line; it lies there `lie` s
  strike: Object.freeze({ half: .95, length: 9.6, near: 1.6, lie: .6 }),
  // Hour Stones: `fire` of its unbroken stones nearest her loose a sand-glass bolt each, `stagger` s apart, `speed` tiles a second,
  // `range` tiles; a bolt strikes within `radius`; walls stop them
  stones: Object.freeze({ fire: 3, stagger: .16, speed: 8.5, range: 15, radius: .35 }),
  text: Object.freeze({
    two: "A second sun tears free of the Gnomon's blade and circles the other way. Two shadows sweep the dial: Two Suns!",
    stall: "The sun flinches from your blow: the clock stops!",
    stone: "An hour stone cracks apart and goes dark.",
    bite: "The shadow closes on you: move!",
    noon: "The sun leaps overhead: Noon!",
    midnight: "The sun hides behind the blade. Midnight! Find the light.",
  }),
});

// ---------------------------------------------------------------- Umbra (the Hour Hand, its passive)
// Stacks build `shade` a second in its shadow (`overlap` where two shadows cross, `midnight` in Midnight's dark), fall `clear` a second
// in the light; at `max` the shadow bites: a ring closes on the spot she stands for `tell` s, then snaps within `radius` (Eclipse Bite,
// GNOMON_ATTACKS.gnoBite's damage), and the stacks are spent.
export const UMBRA = Object.freeze({ max: 5, shade: 1, overlap: 2, midnight: 1.6, clear: .5, tell: .7, radius: 1.1 });

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` x its damage (the shared world-beast calibration, BEAST_THREAT): the Eclipse Bite and the Sundial Strike are its big hits
// (two or three take a strong build), Noon a heavy one, each sand-glass bolt chip. Midnight strikes nothing itself: its dark builds
// Umbra fast. Wind-ups are the base ones (the world-boss pacing stretches them: monster-pack.ts packWindupScale). The Bite is no chosen
// move (`passive`): the clock fires it. Its own frame runs every move (gnomon-moves.ts).
export const GNOMON_ATTACKS = Object.freeze({
  gnoBite: { id: "gnoBite", name: "Eclipse Bite", range: [0, 99], cooldown: 0, windup: UMBRA.tell, active: .1, recover: 0, damage: 1.5, big: true, passive: true, tags: ["ground", "clock"], text: "Stand in its shadow and Umbra builds on you; at five stacks a dark ring closes on the spot where you stand and bites. Roll out of the ring, or keep to the light." },
  gnoNoon: { id: "gnoNoon", name: "Noon", range: [0, 5], cooldown: 7, windup: 1.1, active: .3, recover: .7, damage: 1.2, tags: ["ground"], text: "Its sun leaps overhead and the shadow shrinks to a dark disc round its foot, which bursts. Get out of the disc." },
  gnoMidnight: { id: "gnoMidnight", name: "Midnight", range: [0, 12], cooldown: 15, windup: 1.4, active: 3, recover: .7, damage: 0, tags: ["ground", "clock"], text: "Its sun hides behind the blade and the whole dial goes dark but a small keyhole of light. Get into the light, or Umbra builds fast." },
  gnoStrike: { id: "gnoStrike", name: "Sundial Strike", range: [0, 10], cooldown: 6, windup: .8, active: .2, recover: .9, damage: 1.6, big: true, tags: ["ground", "melee"], text: "The obelisk tips and slams down along its own shadow: the shadow shows exactly where it will land. Step off the line." },
  gnoStones: { id: "gnoStones", name: "Hour Stones", range: [0, 16], cooldown: 6.5, windup: .7, active: .9, recover: .6, damage: .45, tags: ["ranged"], text: "Three of its hour stones flare and loose bolts of sand-glass at you. Walls stop them; a broken stone fires no more." },
});
export const GNOMON_MOVES = Object.freeze(Object.keys(GNOMON_ATTACKS));
export const GNOMON_CHOSEN = Object.freeze(GNOMON_MOVES.filter((id) => !GNOMON_ATTACKS[id].passive)); // the moves it picks (the Bite is the clock's)
// How often each is chosen among those ready (a weighted, hashed pick: no Math.random).
export const GNOMON_WEIGHTS = Object.freeze({ gnoNoon: 3, gnoMidnight: 2, gnoStrike: 4, gnoStones: 3 });
// Bounded pools on it (made once, e.gnoFx): ground marks (the bite's ring, Noon's disc, the strike's line, the keyhole), bolts (at most
// 6), bursts. Its twelve hour stones are a fixed list (e.gnoStones: a crack count each; broken stones a mask, e.gnoBroken).
export const GNOMON_CAPS = Object.freeze({ marks: 6, bolts: 6, bursts: 10, stones: 12, suns: 2, actors: 1 });

// ---------------------------------------------------------------- its Echo: Hour Stone (2 notches)
// Given by its first fall (echoes.ts echoDrop: certain from a world beast's first kill), or on load for a Gnomon slain before
// (grantSlainEchoes). Every `every` s a stone rises under the Wayfarer and glows for `last` s; while she stands within `near` tiles of
// it all her damage is `bonus` more (game.ts Game.update's all-damage share for the frame, combat.ts wayfarerDamage). The clock runs on
// play time (a pause stops it); a new area drops the stone.
export const HOUR_STONE_ECHO_ID = GNOMON_ID;
export const HOUR_STONE = Object.freeze({ every: 12, last: 3, near: 1.5, bonus: .15, color: "#f2c46a" });
export const HOUR_STONE_TEXT = `Every ${HOUR_STONE.every} s an hour stone rises under you and glows for ${HOUR_STONE.last} s: standing near it, all your damage is ${Math.round(HOUR_STONE.bonus * 100)}% higher.`;
export const HOUR_STONE_ECHO = Object.freeze({ name: "Hour Stone", cost: 2, trigger: "passive", module: "hourStone", passive: true, creature: GNOMON_NAME, certain: true, text: HOUR_STONE_TEXT });
