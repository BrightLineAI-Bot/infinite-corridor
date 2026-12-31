// The Lodestar Keel (2026-12-28; the boss catalogue's W6, approved by Tim: "finish the bosses and make all those echoes and all their
// stuff available once they're defeated"; reworked the same day into a full beast, above the Stalker, from Tim's wave-2 notes): a walking
// citadel. An island turned upside down, its rock tapering to a point under it, carried three levels over the ground on six spindly robot
// strider legs that grip a bronze girdle round its waist. On its flat top stands the citadel where the avatars live, pale towers and
// glass domes lit cyan; inside the rock below, behind rows of small amber windows, the underclass keeps the life support running, its pipes
// and vents breathing out of the strata. A lode-iron eye at the very tip; root cables trail from the underworks. Hangar doors in its
// girdle let out jetpack flyers; salvo bays on its rim fire rockets and lances of light; and on the citadel's deck a gaudy fairground
// launcher fires prize rockets painted BIG MONEY, BIG PRIZES. An original design: no borrowed names, art or levels.
//
// The twist: it tilts the ground. Every `tilt.every` s the whole section leans toward a telegraphed direction (grass and dust stream one
// way through its wind-up) and for `tilt.active` s everything slides that way: the Wayfarer (the world pull, `brink` kept, so it never
// carries her onto lethal ground; airborne, dodging, underground or aboard she does not slide) and its boulders, which roll downhill.
// Its eye pulls metal (Lodestone Pull at range, Lodestone Clamp up close: iron weapons and the Robot suit twice as hard, wood or bare
// hands half). Standing, it is hard to hurt (`taken.aloft`: blows reach only its underworks and legs); its Keel Drop is the melee window:
// it drops its whole weight point-first, and for `drop.ground` s its eye is in reach and takes `taken.grounded` of every blow. Caught
// under the Drop, she takes its full blow and is inside it (the Undercroft: a red-lit chamber where its keepers' blades cut at her, extra
// damage on top, until she dodges out). At
// `capsize.at` of its health it rolls over in its girdle (Capsize): the slope pulses back and forth every `capsize.pulse` s, the root
// mass, now on top, rains seeds that sprout into thorns, its Bounding Slam takes one more hop and its doors let out one more flyer.
//
// Where: the world-beast pool from POOL version 4 (world-beasts.ts POOL_JOIN), ring `minDepth` out, Aperture tier KEEL_APERTURE:
// everywhere, and most on and near its home ground (KEEL_POOL: the Scattered Isles, the skyway sections and great-tree country). It retreats
// out over the isles and open water. Its health is a share of the Stalker's (KEEL_POWER, game.ts setBeastHealth): a full beast, above it.
// A mount (a keel-skiff, later, through the Boss Forge) is not built here.
//
// This module is data: its numbers (KEEL), moves (KEEL_ATTACKS, spread into monster-pack.ts ATTACK_MODULES for their names, text and
// tags), world-beast row (KEEL_PROFILE), pool joining (KEEL_POOL), its flyers' pack row (KEEL_FLYER_PACK), its material (boss-skins.ts
// BOSS_MATERIALS.lodeIron) and its Echo, Lodestone (LODESTONE, LODESTONE_ECHO). The runtime is lodestar-keel-moves.ts, the game hooks
// lodestar-keel-hooks.ts, the art lodestar-keel-render.ts and close-view-beast-keel.ts.
import { BEAST_TELL_KINDS } from "./beast-tells.js?v=r1562-dd3863d6616c";

export const KEEL_KIND = "lodestarKeel";
export const KEEL_ID = "lodestarKeel"; // its world-beast id (WORLD_BEASTS key) and its Echo's id
export const KEEL_NAME = "The Lodestar Keel";
export const isKeel = (e) => e?.kind === KEEL_KIND;
// Its jetpack flyers: their own small creature (monster-pack.ts MONSTER_PACK.keelFlyer), made by its Hangar Doors and its prize rockets.
export const KEEL_FLYER_KIND = "keelFlyer";
export const isKeelFlyer = (e) => e?.kind === KEEL_FLYER_KIND;

// ---------------------------------------------------------------- its world-beast row (world-beasts.ts WORLD_BEASTS.lodestarKeel)
// `chance` 0: it adds nothing to a section's claim total. Its health is `KEEL_POWER.hpShare` of the Stalker's base health (`health`, the rule
// game.ts registers); then the regional ramp and Beast Torment as for every world beast (below ring 100 tuned to the Wayfarer alone). Its
// blows are the shared beast calibration (`damageShare`) times each move's `damage` (KEEL_ATTACKS), unchanged by the rework. It walks home
// over everything, out over the isles and open water (BEAST_HOMES.water).
export const KEEL_PROFILE = Object.freeze({
  kind: KEEL_KIND, name: KEEL_NAME, chance: 0, minDepth: 10, cooldownSlain: 28, cooldownEscaped: 30, health: KEEL_ID,
  hitsToKill: 60, hpPerLevel: 26, damageShare: .24, speed: 1, attackGap: .3, staggerResistance: 1, rewardMarks: 230, rewardPerLevel: 23,
  home: "water", retreatMoves: "through",
  flee: "The Lodestar Keel's legs fold and spring. It strides away in long, ground-shaking steps, its citadel's lights receding over the trees toward the open water.",
  homeLine: "Over the isles the Lodestar Keel wades out into the sea on its long legs until only the lights of its towers show, a lit city on stilts, and then not that.",
  arrive: "The ground here leans, and shakes in a slow rhythm. Grass lies flat one way and loose stones creep downhill on level ground, and over the trees something walks on six thin metal legs: a whole island hanging point-down beneath a city of pale towers, one iron eye at its tip. The Lodestar Keel is here.",
  slain: "The Lodestar Keel's eye goes dull. Its legs buckle one after another, and the whole citadel settles onto its own point, the towers' lights going out floor by floor, and the ground beneath you is level again.",
  gone: "The Lodestar Keel has weighed you enough. Its legs straighten, the ground beneath you rights itself, and it strides away over the trees.",
});
export const KEEL_APERTURE = 8; // its Aperture tier (world-beasts.ts BEAST_APERTURE): the catalogue's tier 8
// Its power (the rework: "a FULL beast, above the Stalker"; then Tim, 2026-12-28: "full on bosses... close to the turtle in strength"):
// its health a share of the Stalker's base health (game.ts registers the rule), so it stands longer than the Stalker at every stage and
// about as long as the Mountain Turtle (tests/lodestar-keel.test.ts duels all three). Its blows are the world-beast calibration, as before (its biggest stay knife-edge).
export const KEEL_POWER = Object.freeze({ hpShare: 3.7 });

// ---------------------------------------------------------------- its home ground (world-beasts.ts POOL_JOIN, POOL version 4: it roams wherever a world beast can be met, and is met most on and near this ground (its `home` and `elsewhere` weights are there))
// `version` names its pool roll's stream. Its ground: a section whose biome is one of `biomes` (landscape.ts biomeFor: the Scattered Isles), whose
// region (sectionRegion at `regionVersion`) is one of `regions` (the isles, and the great-tree country of trees.ts TREES_V14.regions:
// the jungle, the deep woods, the amberwood), or that holds a sky stair to the skyways (`sky`: skylands.ts skylandSection at that place).
export const KEEL_POOL = Object.freeze({ version: 1, biomes: Object.freeze(["isles"]), regions: Object.freeze(["isles", "jungle", "forest", "amber"]), regionVersion: 11, sky: 2 });

// ---------------------------------------------------------------- the numbers
export const KEEL = Object.freeze({
  version: 2, // 2: the walking citadel (legs, bays, flyers, the Bounding Slam, the Clamp, the Undercroft)
  radius: 1.5, // its body radius for blows (tiles): the underworks under it (what a blow reaches while it stands)
  hover: 3, // how high its legs hold it (tiles: the three levels), the keel's tip
  // walking: tiles a second (`fast` closing on a Keel Drop), the offset it keeps from its quarry (it stands nearly over her), how far it
  // sees, the inset from the section's edge it keeps, and the section's size when the world does not say. (`fly`: its old name, kept.)
  fly: Object.freeze({ speed: 1.5, fast: 4, standoff: 1.4, sight: 13, inset: 2, size: 32 }),
  // its legs (presentation, both views; the pose contract's e.keelWalk is the distance walked): how many, the feet's ring round it (tiles),
  // the stride (tiles a step), the share of a cycle a foot is down, a step's lift, and how far the feet splay as it drops low
  legs: Object.freeze({ n: 6, reach: 4.2, stride: 2.2, stance: .62, lift: .8, splay: .45 }),
  // the share of every blow it takes: standing (its underworks and legs), grounded by its Keel Drop (its eye in reach)
  taken: Object.freeze({ aloft: .6, grounded: 2 }),
  first: 1.6, // s before its first move once roused
  gap: 1.1, // s it waits between one move's end and the next
  // Tilt: every `every` s (its own clock, beside the moves) the ground leans: `windup` s of warning (grass and dust stream the way it
  // will lean), then `active` s of sliding at `speed` tiles a second. Its heading: from her toward its root mass (so the slope carries her
  // toward its roots), turned by one of `turns` (radians, a hashed pick). Its first lean `firstAt` s into the fight.
  tilt: Object.freeze({ every: 9, windup: 1.2, active: 3, speed: 1.2, firstAt: 4, turns: Object.freeze([0, .7, -.7, 1.4, -1.4]) }),
  // Lodestone Pull: its eye drags her toward it at `speed` tiles a second (times her gear: `metal` for an iron weapon or the Robot suit,
  // `wood` for a wooden one or bare hands, else 1; lodestar-keel-hooks.ts keelGear), never nearer than `stop` tiles; within `near` tiles of
  // its root mass she takes its chip, a tick every `tick` s
  pull: Object.freeze({ speed: 1.5, stop: 1, reach: 10, near: 2, tick: .5, metal: 2, wood: .5 }),
  // Lodestone Clamp (the close variant): its eye flares and hauls her in hard (`speed` tiles a second, times her gear) for `hold` s, from
  // as far as `reach`; then the field snaps out in a burst `burst` tiles round its eye. Dodge out of the ring before it bursts.
  clamp: Object.freeze({ speed: 3.2, hold: .7, reach: 4.5, burst: 2.4, pad: .1 }),
  // Root Lash: `lanes` root cables whip down lanes from under it, the middle one aimed at her (tracked for `track` of the wind-up), the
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
  // The Undercroft: caught under the Drop she is inside it. The landing takes `landShare` of the Drop's blow (all of it: Tim, 2026-12-28,
  // "full hit, and then the blades do extra damage if you stay in"); then she is held there
  // (drawn as a red-lit chamber over the view) and its keepers' blades cut at her, the first `first` s in and every `tick` s after
  // (keelSlash), until she dodges out (thrown `out` tiles past its rim) or `max` s pass or it rises.
  inside: Object.freeze({ landShare: 1, first: .35, tick: .42, max: 2.6, out: .9, fade: .25 }),
  // Bounding Slam (the Briar Stag's repeated leap, its own way): `hops` jump-slams one after another (`capsized` once Capsize has come),
  // each a crouch (`first` s before the first, `crouch` s between), `air` s aloft `height` tiles up, landing where she is (tracked for
  // `track` of the flight, at most `reach` tiles a hop); landing it strikes `radius` round its tip, and sends out a ring (spikes and an
  // energy wave by turns) running `speed` tiles a second to `max` tiles, `half` thick: jump it (`ringShare` of the blow)
  hop: Object.freeze({ hops: 3, capsized: 4, first: .9, crouch: .45, air: .75, height: 2.2, track: .7, reach: 5.5, radius: 2, pad: .1, ringShare: .5, ring: Object.freeze({ speed: 6.5, max: 7, half: .45 }) }),
  // Salvo Bays (rockets): its rim's bays open (`open` s, part of the wind-up) and fire `rockets` rockets, `stagger` s apart, each to a marked
  // spot (`onHer`: every so many on her, the others within `ring` tiles of her), landing `flight` s after it leaves; `radius` each
  rockets: Object.freeze({ rockets: 6, ring: 2.8, onHer: 3, stagger: .17, flight: .9, radius: .85, pad: .1 }),
  // Lance Bays (lasers): `beams` beams from its girdle, the middle one at her (tracked for `track` of the wind-up), the others `spread`
  // radians either side, each `length` long, `half` wide; they fire `fire` s, `volleys` times, `between` s of fresh warning between
  laser: Object.freeze({ beams: 3, spread: .42, length: 9, half: .32, pad: .08, track: .6, fire: .4, volleys: 2, between: .62 /* .55 before the world-beast tell floor (beast-tells.ts, 2026-12-31) */ }),
  // Hangar Doors: its girdle's doors swing open (`open` of the wind-up) and let out `flyers` jetpack flyers (`capsized` after Capsize),
  // never more than KEEL_CAPS.flyers alive. Not picked while that many are out.
  doors: Object.freeze({ flyers: 2, capsized: 3 }),
  // A flyer: `hpShare` of the Keel's health, alive `life` s (then its jetpack sputters and it drops away), hovering `hover` tiles up at
  // `speed` tiles a second, circling her `orbit` tiles out. It fires every `every[0]` to `every[1]` s (hashed), a laser or a rocket by
  // turns: the laser's line marked `laserWarn` s, then burning `laserFire` s, `laserLen` long and `laserHalf` wide; the rocket to a spot
  // marked `rocketWarn` s ahead, `rocketRadius` round. Its blows are the Keel's damage × its moves' (keelFlyLaser, keelFlyRocket).
  flyer: Object.freeze({ hpShare: .02, life: 15, hover: 1.1, speed: 3, orbit: 3.4, every: Object.freeze([2.2, 3.2]), first: 1.4,
    laserWarn: .65, laserFire: .3, laserLen: 6, laserHalf: .22, rocketWarn: .75, rocketRadius: .75, pad: .08, launch: .8 }),
  // Big Prizes: the fairground launcher on its deck fires `rockets` prize rockets in high arcs to spots marked round her (`ring`), landing
  // `flight` s (+ `stagger` × i) later; each bursts `radius` round in streamers and lets out a flyer (while fewer than the cap are out)
  prize: Object.freeze({ rockets: 3, ring: 2.6, flight: 1.25, stagger: .3, radius: 1, pad: .1 }),
  // Capsize (at `at` of its health): it rolls over in its girdle over `roll` s (no move while it rolls); then the slope pulses, alternating
  // every `pulse` s at `speed` tiles a second, and a seed falls every `seedEvery` s (marked `seedWarn` s before it lands, at a hashed spot
  // within `seedRing` tiles of her, every `onHer`th on her), sprouting a thorn `thornHalf` tiles each side of its centre for `thornLife` s;
  // standing in thorns she takes the thorns' chip once every `thornTick` s
  capsize: Object.freeze({ at: .4, roll: 1.8, pulse: 1.5, speed: .6, seedEvery: 1.1, seedWarn: .8, seedRing: 3.5, onHer: 3, thornHalf: .5, thornLife: 5, thornTick: .6 }),
  text: Object.freeze({
    tilt: "The ground leans! Everything is sliding.",
    pulled: "Its iron eye drags at your gear!",
    clamp: "Its eye flares white and clamps onto you! Get out before the field snaps!",
    drop: "The Keel Drop! Its eye is in reach: strike it now!",
    inside: "You are inside the Lodestar Keel! Blades in the red dark!",
    out: "You tear free of the Undercroft!",
    hop: "Its legs coil. The whole citadel leaps!",
    rockets: "Its salvo bays open!",
    laser: "Its lance bays glow!",
    doors: "Hangar doors swing open: flyers launch!",
    prize: "BIG MONEY! BIG PRIZES! Its fairground launcher fires!",
    capsize: "The Lodestar Keel rolls over in its girdle, roots to the sky. Capsize! The ground heaves back and forth.",
    compass: "Your compass is pulled. Something heavy walks nearby.",
  }),
});

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` × its damage (the shared world-beast calibration, BEAST_THREAT): the Keel Drop is its biggest hit and the boulders big ones
// (two or three take a strong build), the Root Lash, the Bounding Slam's landing and the Clamp heavy ones; the salvoes, prize rockets, rings
// and flyers' shots middling and light; the Pull, the Undercroft's blades and the thorns chip. Wind-ups are the base ones (the game's
// world-boss pacing stretches them: monster-pack.ts packWindupScale). Its own frame runs every move (lodestar-keel-moves.ts). `field`:
// a clock of its own, never picked (the Tilt, the thorns, the Undercroft). `flyer`: its flyers' (never the Keel's own list).
export const KEEL_ATTACKS = Object.freeze({
  keelTilt: { id: "keelTilt", name: "Tilt", range: [0, 32], cooldown: 9, windup: 1.2, active: 3, recover: 0, damage: .3, field: true, tags: ["ground", "pull"], text: "The whole ground leans toward it; grass and dust stream the way it will slide. For three seconds everything slides that way: jump, dodge or walk against it, and mind where the slope carries you." },
  keelPull: { id: "keelPull", name: "Lodestone Pull", range: [2, 8], cooldown: 7, windup: .8, active: 1.3, recover: .6, damage: .4, tags: ["ranged", "pull"], text: "Its iron eye glows and drags at everything metal: an iron weapon or the Robot suit is pulled twice as hard, wood or bare hands half as hard. Near its roots it grinds you. Walk or dodge out of the pull." },
  keelClamp: { id: "keelClamp", name: "Lodestone Clamp", range: [0, 4.5], cooldown: 8, windup: .6, active: .7, recover: .6, damage: 1, tags: ["ground", "pull", "sweep"], text: "Up close its eye flares white and clamps onto your gear, hauling you in under it; then the field snaps out in a ring. Dodge away the moment it flares, or roll through the ring as it bursts." },
  keelLash: { id: "keelLash", name: "Root Lash", range: [0, 5], cooldown: 5, windup: .7, active: .35, recover: .7, damage: 1.1, tags: ["ground", "sweep"], text: "Three of the root cables trailing from its underworks rear back and whip down marked lanes. Step between the lanes, or roll." },
  keelShed: { id: "keelShed", name: "Boulder Shed", range: [0, 9], cooldown: 11, windup: .9, active: 3.6, recover: .5, damage: 1.4, big: true, tags: ["ground", "charge"], text: "It sheds three boulders from its underside onto marked spots; each one rolls downhill with the slope until it hits a wall. Step off the marks, then jump or dodge the rolling stones." },
  keelDrop: { id: "keelDrop", name: "Keel Drop", range: [0, 12], cooldown: 20, windup: 1.4, active: 4, recover: .8, damage: 1.7, big: true, tags: ["ground"], text: "Its shadow grows round you, its legs splay and the whole citadel drops point-first. Get out from under the shadow: caught, you are inside it. Then, while it is grounded, its eye is in reach and takes double." },
  keelSlash: { id: "keelSlash", name: "The Undercroft", range: [0, 3], cooldown: .42, windup: .35, active: 2.6, recover: 0, damage: .22, field: true, tags: ["melee"], text: "Caught under its Keel Drop you are inside it: a red-lit chamber where its keepers cut at you with long blades." },
  keelHop: { id: "keelHop", name: "Bounding Slam", range: [0, 14], cooldown: 12, windup: .9, active: 3, recover: .8, damage: 1.2, tags: ["ground", "leap"], text: "Its legs coil and the whole citadel leaps after you, three times (four once it has capsized), each landing marked by its shadow. Get out from under it; then jump or dodge the ring of spikes or energy each landing sends out." },
  keelRockets: { id: "keelRockets", name: "Salvo Bays", range: [0, 12], cooldown: 9, windup: .9, active: 2, recover: .6, damage: .8, tags: ["ranged", "blast"], text: "The bays round its rim slide open and fire six rockets one after another, each at a marked spot round you. Keep moving off the marks." },
  keelLaser: { id: "keelLaser", name: "Lance Bays", range: [2, 9], cooldown: 9, windup: .9, active: 1.6, recover: .6, damage: .9, tags: ["ranged", "beam"], text: "Lenses in its girdle glow and three lances of light burn down marked lines, twice. Stand between the lines, or roll across them as they fire." },
  keelDoors: { id: "keelDoors", name: "Hangar Doors", range: [0, 14], cooldown: 14, windup: 1, active: .8, recover: .6, damage: .3, tags: ["summon"], text: "Doors in its girdle swing open and jetpack flyers launch, two at a time (three once it has capsized). They shoot lasers and rockets, do not last long, and fall to a few blows." },
  keelPrize: { id: "keelPrize", name: "Big Prizes", range: [0, 12], cooldown: 15, windup: 1, active: 2.2, recover: .6, damage: .5, tags: ["ranged", "blast", "summon"], text: "BIG MONEY, BIG PRIZES: the fairground launcher on its deck fires three gaudy prize rockets in high arcs. Each bursts in streamers where it lands and lets out a flyer. Step off the marks." },
  keelThorn: { id: "keelThorn", name: "Seedfall", range: [0, 32], cooldown: 1.1, windup: .8, active: 5, recover: 0, damage: .3, field: true, tags: ["ground", "hazard"], text: "Capsized, its roots rain seeds that sprout into thorns where they land. Step off the marked spots, and out of the thorns." },
  keelFlyLaser: { id: "keelFlyLaser", name: "Flyer's Laser", range: [0, 7], cooldown: 2.6, windup: .65, active: .3, recover: .3, damage: .3, flyer: true, tags: ["ranged", "beam"], text: "A jetpack flyer marks a line at you and burns it with its laser. Step off the line." },
  keelFlyRocket: { id: "keelFlyRocket", name: "Flyer's Rocket", range: [0, 8], cooldown: 2.6, windup: .75, active: .4, recover: .3, damage: .35, flyer: true, tags: ["ranged", "blast"], text: "A jetpack flyer fires a small rocket at a marked spot. Step off it." },
});
export const KEEL_MOVES = Object.freeze(Object.keys(KEEL_ATTACKS).filter((id) => !KEEL_ATTACKS[id].flyer));
export const KEEL_FLYER_MOVES = Object.freeze(Object.keys(KEEL_ATTACKS).filter((id) => KEEL_ATTACKS[id].flyer));
export const KEEL_PICKED = Object.freeze(KEEL_MOVES.filter((id) => !KEEL_ATTACKS[id].field && id !== "keelDrop")); // chosen by weight; the Drop has its own clock
// How often each is chosen among those ready (a weighted, hashed pick: no Math.random).
export const KEEL_WEIGHTS = Object.freeze({ keelPull: 2, keelClamp: 3, keelLash: 3, keelShed: 2, keelHop: 3, keelRockets: 3, keelLaser: 3, keelDoors: 2, keelPrize: 2 });
// Bounded pools on it (made once, e.keelFx): ground marks (lanes, spots, shadows, rings, seed spots), boulders (at most 3), thorns (at
// most 12), bursts, rings (the Bounding Slam's), rockets in flight (its salvoes', its prize rockets' and its flyers'), beams (its lances
// and its flyers' lasers); at most `flyers` flyers alive, so at most `actors` creatures in all.
export const KEEL_CAPS = Object.freeze({ marks: BEAST_TELL_KINDS.lodestarKeel.cap /* its tells (beast-tells.ts; 16 before) */, boulders: 3, thorns: 12, bursts: 12, rings: 4, rockets: 10, beams: 6, flyers: 4, actors: 5 });

// ---------------------------------------------------------------- its flyers' pack row (monster-pack.ts MONSTER_PACK.keelFlyer)
// Never an ordinary creature (prototypeOnly, unique, never in packs or hunts); made only by the Keel (game.ts packWorld spawnMinion),
// noRewards. Its frame is the Keel's (lodestar-keel-moves.ts keelFlyerFrame): it never uses the shared brain.
export const KEEL_FLYER_PACK = Object.freeze({
  id: KEEL_FLYER_KIND, prototypeOnly: true, noEcho: true, minion: true, unique: true, name: "Keel Flyer", epithet: "Launched by the Lodestar Keel",
  stats: [30, 6, 0], form: { scale: .6 }, sizeClass: "small", movement: "fly", brain: "artillery",
  attacks: KEEL_FLYER_MOVES, bossAttacks: [],
  palette: ["#e9eef2", "#2f3a46", "#58e6ff", "#ff7a3c"], render: KEEL_FLYER_KIND, tags: ["machine", "construct", "minion", "flier"],
  lore: "One of the citadel's flyers: a small figure in a pale hard suit and a mirrored visor, riding a roaring two-nozzle jetpack, a laser in one hand and a rocket tube on its shoulder. Whether a person is inside the suit, nobody who has broken one open will say. Its fuel does not last long.",
});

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
// from it yet; a later cosmetics pass (or the Boss Forge's mount) adds its recipe.
export const KEEL_MATERIAL = Object.freeze({ key: "lodeIron", name: "Lode Iron", word: "lode iron", every: 1, first: 1, pending: true,
  text: "A Lode Iron: a fist-sized nugget from its eye's setting, dark and heavy. Loose filings creep across your palm toward it." });
