// The Lodestar Keel (2026-12-28; the boss catalogue's W6, approved by Tim: "finish the bosses and make all those echoes and all their
// stuff available once they're defeated"): an inverted mountain that hangs three levels over the ground, a hull of layered rock with its
// island's turf on top and its root mass hanging under it like a beard, a single lode-iron eye at the keel's tip, and four rock fins
// round its waist that pivot to steer it. An original design: no borrowed names, art or levels.
//
// The twist: it tilts the ground. Every `tilt.every` s the whole section leans toward a telegraphed direction (grass and dust stream one
// way through its wind-up) and for `tilt.active` s everything slides that way: the Wayfarer (the world pull, `brink` kept, so it never
// carries her onto lethal ground; airborne, dodging, underground or aboard she does not slide) and its boulders, which roll downhill.
// Its eye pulls metal (Lodestone Pull: iron weapons and the Robot suit twice as hard, wood or bare hands half). Hanging, it is hard to
// hurt (`taken.aloft`: blows reach only its roots and hull); its Keel Drop is the melee window: it slams down, and for `drop.ground` s
// its eye is in reach and takes `taken.grounded` of every blow. At `capsize.at` of its health it rolls right side up (Capsize): the slope
// no longer leans in one long tilt but pulses back and forth every `capsize.pulse` s, and the root mass, now on top, rains seeds that
// sprout into thorns.
//
// Where: the world-beast pool from POOL version 5 (world-beasts.ts POOL_JOIN, after the Gnomon at 4), ring `minDepth` out, Aperture tier
// KEEL_APERTURE, on its own ground only (KEEL_POOL: the Scattered Isles, the skyway sections and great-tree country). It retreats up
// into the sky over open water and the isles.
//
// This module is data: its numbers (KEEL), moves (KEEL_ATTACKS, spread into monster-pack.ts ATTACK_MODULES for their names, text and
// tags), world-beast row (KEEL_PROFILE), pool joining (KEEL_POOL), its material (boss-skins.ts BOSS_MATERIALS.lodeIron) and its Echo,
// Lodestone (LODESTONE, LODESTONE_ECHO). The runtime is lodestar-keel-moves.ts, the game hooks lodestar-keel-hooks.ts, the art
// lodestar-keel-render.ts and close-view-beast-keel.ts.

export const KEEL_KIND = "lodestarKeel";
export const KEEL_ID = "lodestarKeel"; // its world-beast id (WORLD_BEASTS key) and its Echo's id
export const KEEL_NAME = "The Lodestar Keel";
export const isKeel = (e) => e?.kind === KEEL_KIND;

// ---------------------------------------------------------------- its world-beast row (world-beasts.ts WORLD_BEASTS.lodestarKeel)
// `chance` 0: it adds nothing to a section's claim total. Its vitals are a world boss's (beastProfileVitals, the regional ramp and Beast
// Torment as for every world beast; below ring 100 tuned to the Wayfarer alone); its blows the shared beast calibration times each
// move's `damage` (KEEL_ATTACKS). It floats home over everything, up into the sky over the isles and open water (BEAST_HOMES.water).
export const KEEL_PROFILE = Object.freeze({
  kind: KEEL_KIND, name: KEEL_NAME, chance: 0, minDepth: 10, cooldownSlain: 28, cooldownEscaped: 30,
  hitsToKill: 60, hpPerLevel: 26, damageShare: .24, speed: 1, attackGap: .3, staggerResistance: 1, rewardMarks: 230, rewardPerLevel: 23,
  home: "water", retreatMoves: "through",
  flee: "The Lodestar Keel's fins turn edge-on to the wind. It lifts, slow as a cloud, its roots trailing, and climbs away past the skyways toward the open sky.",
  homeLine: "Over the isles the Lodestar Keel rises past the last skyway disc and into the cloud, until only its iron eye shows, a star in daylight, and then not that.",
  arrive: "The ground here leans. Grass lies flat one way and loose stones creep downhill on level ground, and overhead something blots out the sky: a mountain hanging point-down, roots trailing from it like a beard, one iron eye at its tip. The Lodestar Keel is here.",
  slain: "The Lodestar Keel's eye goes dull. Its fins hang slack, and it settles, slowly, the whole mountain coming to rest on its own roots, a hill now, and the ground beneath you is level again.",
  gone: "The Lodestar Keel has weighed you enough. Its fins turn, the ground beneath you rights itself, and it drifts away into the sky.",
});
export const KEEL_APERTURE = 8; // its Aperture tier (world-beasts.ts BEAST_APERTURE): the catalogue's tier 8

// ---------------------------------------------------------------- how it joins the pool (world-beasts.ts POOL_JOIN, POOL version 5)
// A joined member (the Gnomon's rule, from POOL version `from`): it takes a section by replacement, at its own hashed roll (`version` names the roll's stream), its weight's share of
// the whole pick, only on its own ground: a section whose biome is one of `biomes` (landscape.ts biomeFor: the Scattered Isles), whose
// region (sectionRegion at `regionVersion`) is one of `regions` (the isles, and the great-tree country of trees.ts TREES_V14.regions:
// the jungle, the deep woods, the amberwood), or that holds a sky stair to the skyways (`sky`: skylands.ts skylandSection at that place).
export const KEEL_POOL = Object.freeze({ version: 1, from: 5, weight: 1, biomes: Object.freeze(["isles"]), regions: Object.freeze(["isles", "jungle", "forest", "amber"]), regionVersion: 11, sky: 2 });

// ---------------------------------------------------------------- the numbers
export const KEEL = Object.freeze({
  version: 1,
  radius: 1.5, // its body radius for blows (tiles): the root mass under it (what a blow reaches while it hangs)
  hover: 3, // how high it hangs (tiles: the three levels), the keel's tip
  // flight: tiles a second, the offset it keeps from its quarry (it hangs nearly over her), how far it sees, the inset from the
  // section's edge it keeps, and the section's size when the world does not say
  fly: Object.freeze({ speed: 1.5, fast: 4, standoff: 1.4, sight: 13, inset: 2, size: 32 }),
  // the share of every blow it takes: hanging (its roots and hull), grounded by its Keel Drop (its eye in reach)
  taken: Object.freeze({ aloft: .6, grounded: 2 }),
  first: 1.6, // s before its first move once roused
  gap: 1.2, // s it waits between one move's end and the next
  // Tilt: every `every` s (its own clock, beside the moves) the ground leans: `windup` s of warning (grass and dust stream the way it
  // will lean), then `active` s of sliding at `speed` tiles a second. Its heading: from her toward its root mass (so the slope carries her
  // toward its roots), turned by one of `turns` (radians, a hashed pick). Its first lean `firstAt` s into the fight.
  tilt: Object.freeze({ every: 9, windup: 1.2, active: 3, speed: 1.2, firstAt: 4, turns: Object.freeze([0, .7, -.7, 1.4, -1.4]) }),
  // Lodestone Pull: its eye drags her toward it at `speed` tiles a second (times her gear: `metal` for an iron weapon or the Robot suit,
  // `wood` for a wooden one or bare hands, else 1; lodestar-keel-hooks.ts keelGear), never nearer than `stop` tiles; within `near` tiles of
  // its root mass she takes its chip, a tick every `tick` s
  pull: Object.freeze({ speed: 1.5, stop: 1, reach: 10, near: 2, tick: .5, metal: 2, wood: .5 }),
  // Root Lash: `lanes` root chains whip down lanes from under it, the middle one aimed at her (tracked for `track` of the wind-up), the
  // others `spread` radians either side; each `length` long and `half` wide
  lash: Object.freeze({ lanes: 3, spread: .55, length: 6.5, half: .5, pad: .1, track: .55 }),
  // Boulder Shed: `boulders` boulders marked round her (`ring` tiles out, one on her), each landing `fall` s after the wind-up ends,
  // `stagger` s apart; each strikes what is under it (`radius`), then rolls downhill with the current tilt (the last one's heading if
  // none leans now; toward her before any) at `speed` tiles a second for at most `life` s, stopping at walls and the section's edge
  shed: Object.freeze({ boulders: 3, ring: 2.2, fall: .35, stagger: .25, radius: .7, speed: 3.2, life: 3.4, crumble: .5, pad: .15 }),
  // Keel Drop: its shadow grows over her through the wind-up (tracked for `track` of it); it slams down (`radius` tiles round its tip),
  // stays grounded `ground` s (the melee window), then rises over `rise` s. Its own clock: the first `firstAt` s into the fight, then
  // every `every[0]` to `every[1]` s (hashed) after the last one ended.
  drop: Object.freeze({ track: .6, radius: 2.6, ground: 4, rise: .8, firstAt: 9, every: Object.freeze([18, 22]), pad: .15 }),
  // Capsize (at `at` of its health): it rolls right side up over `roll` s (no move while it rolls); then the slope pulses, alternating
  // every `pulse` s at `speed` tiles a second, and a seed falls every `seedEvery` s (marked `seedWarn` s before it lands, at a hashed spot
  // within `seedRing` tiles of her, every `onHer`th on her), sprouting a thorn `thornHalf` tiles each side of its centre for `thornLife` s;
  // standing in thorns she takes the thorns' chip once every `thornTick` s
  capsize: Object.freeze({ at: .4, roll: 1.8, pulse: 1.5, speed: .6, seedEvery: 1.1, seedWarn: .8, seedRing: 3.5, onHer: 3, thornHalf: .5, thornLife: 5, thornTick: .6 }),
  text: Object.freeze({
    tilt: "The ground leans! Everything is sliding.",
    pulled: "Its iron eye drags at your gear!",
    drop: "The Keel Drop! Its eye is in reach: strike it now!",
    capsize: "The Lodestar Keel rolls over, roots to the sky. Capsize! The ground heaves back and forth.",
    compass: "Your compass is pulled. Something heavy hangs in the sky nearby.",
  }),
});

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` × its damage (the shared world-beast calibration, BEAST_THREAT): the Keel Drop is its biggest hit and the boulders big ones
// (two or three take a strong build), the Root Lash a heavy one; the Pull and the thorns chip. Wind-ups are the base ones (the game's
// world-boss pacing stretches them: monster-pack.ts packWindupScale). Its own frame runs every move (lodestar-keel-moves.ts). `field`:
// a clock of its own, never picked (the Tilt and the thorns).
export const KEEL_ATTACKS = Object.freeze({
  keelTilt: { id: "keelTilt", name: "Tilt", range: [0, 32], cooldown: 9, windup: 1.2, active: 3, recover: 0, damage: .3, field: true, tags: ["ground", "pull"], text: "The whole ground leans toward it; grass and dust stream the way it will slide. For three seconds everything slides that way: jump, dodge or walk against it, and mind where the slope carries you." },
  keelPull: { id: "keelPull", name: "Lodestone Pull", range: [2, 8], cooldown: 7, windup: .8, active: 1.3, recover: .6, damage: .4, tags: ["ranged", "pull"], text: "Its iron eye glows and drags at everything metal: an iron weapon or the Robot suit is pulled twice as hard, wood or bare hands half as hard. Near its roots it grinds you. Walk or dodge out of the pull." },
  keelLash: { id: "keelLash", name: "Root Lash", range: [0, 5], cooldown: 5, windup: .7, active: .35, recover: .7, damage: 1.1, tags: ["ground", "sweep"], text: "Three of its root chains rear back and whip down marked lanes from under it. Step between the lanes, or roll." },
  keelShed: { id: "keelShed", name: "Boulder Shed", range: [0, 9], cooldown: 11, windup: .9, active: 3.6, recover: .5, damage: 1.4, big: true, tags: ["ground", "charge"], text: "It sheds three boulders onto marked spots; each one rolls downhill with the slope until it hits a wall. Step off the marks, then jump or dodge the rolling stones." },
  keelDrop: { id: "keelDrop", name: "Keel Drop", range: [0, 12], cooldown: 20, windup: 1.4, active: 4, recover: .8, damage: 1.7, big: true, tags: ["ground"], text: "Its shadow grows round you and the whole mountain slams down point-first. Get out from under the shadow; then, while it is grounded, its eye is in reach and takes double." },
  keelThorn: { id: "keelThorn", name: "Seedfall", range: [0, 32], cooldown: 1.1, windup: .8, active: 5, recover: 0, damage: .3, field: true, tags: ["ground", "hazard"], text: "Capsized, its roots rain seeds that sprout into thorns where they land. Step off the marked spots, and out of the thorns." },
});
export const KEEL_MOVES = Object.freeze(Object.keys(KEEL_ATTACKS));
export const KEEL_PICKED = Object.freeze(KEEL_MOVES.filter((id) => !KEEL_ATTACKS[id].field && id !== "keelDrop")); // chosen by weight; the Drop has its own clock
// How often each is chosen among those ready (a weighted, hashed pick: no Math.random).
export const KEEL_WEIGHTS = Object.freeze({ keelPull: 3, keelLash: 4, keelShed: 3 });
// Bounded pools on it (made once, e.keelFx): ground marks (lanes, boulder spots, the drop's shadow, seed spots), boulders (at most 3),
// thorns (at most 12), bursts.
export const KEEL_CAPS = Object.freeze({ marks: 12, boulders: 3, thorns: 12, bursts: 10, actors: 1 });

// ---------------------------------------------------------------- its gear: what Lodestone Pull counts as metal (lodestar-keel-hooks.ts keelGear)
// By the weapon in hand (items.ts weaponKey): `metal` weapons pull at KEEL.pull.metal, `wood` ones (and bare hands, `none`) at
// KEEL.pull.wood, any other (stone, cloth, light) at 1; the Robot suit worn (save.mech active, not the drone) is metal whatever is in hand.
export const KEEL_GEAR = Object.freeze({
  metal: Object.freeze(["iron-fists", "fourfold-daggers", "salvage-blade", "cinder-pike", "trephining-blade", "verge-cleaver", "sky-hammer", "sentinel-rig", "architects-compass"]),
  wood: Object.freeze(["quandrix-staff", "rampart-staff", "greatbow", "drivers-whip", "benders-gourd"]),
});

// ---------------------------------------------------------------- its Echo: Lodestone (2 notches)
// Given by its first fall (echoes.ts echoDrop: certain from a world beast's first kill), or on load for a Keel slain before
// (grantSlainEchoes reads save.worldBeasts.lodestarKeel.slain). Every `every`th hit that lands (game.ts landHit) pulls the other foes
// within `radius` tiles of the one struck `step` tiles toward it (over ground they can stand on; at most `foes` of them, the nearest
// first; never a world beast, a boss or a creature that cannot be moved). Its count is runtime only (game._lodestone).
export const LODESTONE_ECHO_ID = KEEL_ID;
export const LODESTONE = Object.freeze({ every: 5, step: 1, radius: 3, foes: 6, flash: .5, color: "#9fd4ff" });
export const LODESTONE_TEXT = `Every ${LODESTONE.every}th hit you land pulls the foes within ${LODESTONE.radius} tiles of the one you struck ${LODESTONE.step} tile toward it, bunching them up.`;
export const LODESTONE_ECHO = Object.freeze({ name: "Lodestone", cost: 2, trigger: "hit", module: "lodestonePull", creature: KEEL_NAME, certain: true, text: LODESTONE_TEXT });

// ---------------------------------------------------------------- its material (boss-skins.ts BOSS_MATERIALS.lodeIron)
// One Lode Iron on the first kill and one on every kill after (bossMaterialDrop, game.ts defeatEnemy). `pending`: no cosmetic is made
// from it yet; a later cosmetics pass adds its recipe.
export const KEEL_MATERIAL = Object.freeze({ key: "lodeIron", name: "Lode Iron", word: "lode iron", every: 1, first: 1, pending: true,
  text: "A Lode Iron: a fist-sized nugget from its eye's setting, dark and heavy. Loose filings creep across your palm toward it." });
