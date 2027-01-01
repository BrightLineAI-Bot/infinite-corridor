// The Stormwheel (2026-12-28; the boss catalogue's W2, approved by Tim: "finish the bosses and make all those echoes and all their stuff
// available once they're defeated"): a drifting storm cell whose body is the weather. A slowly turning ring of black cloud round a calm
// eye, and in the eye, floating two levels up, the Hailheart: a faceted core of blue ice with six hailstones orbiting it. An original
// design: no borrowed names, art or levels.
//
// The twist: the arena moves. Everything outside the eye is the storm: Downpour Soaks her and slows her, and a Ground Strike seeks her
// every few seconds (a crackle mark, then the bolt: heavy on a Soaked target). The eye drifts at a walk, so she must keep inside a
// moving safe circle while she strikes a heart that floats over her head: from under it her blows only graze it (STORMWHEEL.taken), so
// ranged blows and spells do best in the first phase, and the heart is always Soaked (the Cloudfront's lightning takes its Soaked
// bonus on it). Melee swings beside it break its hailstones (each one broken weakens Hail Volley and stuns the heart a moment). At 40%
// The Eye Closes: the eye shrinks and drifts faster, the heart sinks to the ground where every blow lands full, and the funnels come in
// pairs.
//
// The 2026-12-28 rework (Tim's wave-2 feedback): the storm is a system (STORM_FRONT below: its weather wanders round the claim, stings
// her in the sections round it (2% a tick, more often as she nears; it can kill), never in the eye, a town or under a roof, and its wind pushes her; its thunder is heard three
// sections off; its cloud stands on the Atlas), and it is a lightning-heavy fighter: Thunderhead, Hailcage, Kindling Strike, Debris
// Gale and, once The Eye Closes, Firewhirl join its moves; its fires burn. The Hailheart is grand in both views (stormwheel-render.ts,
// close-view-beast-stormwheel.ts). Its biggest blows (the Funnel Drop, a Soaked Ground Strike) are as they were.
//
// Where: the world-beast pool from POOL version 4 (world-beasts.ts POOL_JOIN: a journey's sections on an earlier version claim exactly
// as before), ring `minDepth` out, Aperture tier STORMWHEEL_APERTURE: everywhere, and most on and near its home ground (the Snowpeak
// Range, the Shattered Coast and the open plains: STORMWHEEL_POOL). It flies home over everything to the mountains.
//
// This module is data: its numbers (STORMWHEEL), moves (STORMWHEEL_ATTACKS, spread into monster-pack.ts ATTACK_MODULES for their names,
// text and tags), world-beast row (STORMWHEEL_PROFILE), pool joining (STORMWHEEL_POOL) and its Echo, Eyewall (EYEWALL, EYEWALL_ECHO).
// Its material, the Hailheart Shard, is boss-skins.ts BOSS_MATERIALS's (the first kill and every kill after). The runtime is
// stormwheel-moves.ts, the game hooks stormwheel-hooks.ts, the shared pose stormwheel-rig.ts, the art stormwheel-render.ts and
// close-view-beast-stormwheel.ts.
import { BEAST_TELL_KINDS } from "./beast-tells.js?v=r1568-2119c2e3d5fd";

export const STORMWHEEL_KIND = "stormwheel";
export const STORMWHEEL_ID = "stormwheel"; // its world-beast id (WORLD_BEASTS key), its pack kind and its Echo's id
export const STORMWHEEL_NAME = "The Stormwheel";
export const isStormwheel = (e) => e?.kind === STORMWHEEL_KIND;

// ---------------------------------------------------------------- its world-beast row (world-beasts.ts WORLD_BEASTS.stormwheel)
// `chance` 0: it adds nothing to a section's claim total (encounter pacing's bound untouched). Its vitals are a world boss's
// (beastProfileVitals, the regional ramp and Beast Torment as for every world beast; `hitsToKill` counts its blows as they land, the
// graze of the first phase and the full blows of the second together); its blows the shared beast calibration times each move's `damage`.
export const STORMWHEEL_PROFILE = Object.freeze({
  kind: STORMWHEEL_KIND, name: STORMWHEEL_NAME, chance: 0, minDepth: 8, cooldownSlain: 28, cooldownEscaped: 30,
  hitsToKill: 66, hpPerLevel: 30, damageShare: .24, speed: 1, attackGap: .3, staggerResistance: 1, rewardMarks: 225, rewardPerLevel: 22,
  home: "peaks", retreatMoves: "through",
  flee: "The Stormwheel's ring loosens and climbs. The rain thins to a drizzle, and the whole storm drifts away toward the mountains, grumbling.",
  homeLine: "Over the high peaks the Stormwheel settles into the snow-cloud on the summits, its ring turning slower and slower, until it is only weather, and the Hailheart a glint of ice somewhere inside it.",
  arrive: "The sky goes dark in a ring. Rain sheets down all round you, but straight overhead there is a circle of clear sky, and in it something hangs and turns: a heart of blue ice, hailstones circling it. The Stormwheel is here.",
  slain: "The Hailheart cracks across and falls, ringing, into the grass. The ring of cloud above it comes apart into ordinary rain, and the rain into nothing, and the sun comes out.",
  gone: "The Stormwheel has rained on you long enough. Its ring climbs and drifts away over the land; somewhere else, a calm will open in the middle of a storm.",
});
export const STORMWHEEL_APERTURE = 7; // its Aperture tier (world-beasts.ts BEAST_APERTURE): the catalogue's tier 7

// ---------------------------------------------------------------- its home ground (world-beasts.ts POOL_JOIN, POOL version 4: it roams wherever a world beast can be met, and is met most on and near this ground (its `home` and `elsewhere` weights are there))
// `version` names its pool roll's stream. Its ground: a section of one of its `biomes` (landscape.ts biomeFor: the Snowpeak Range, the
// Shattered Coast), or the open plains: a section of no biome (`bare`: the regions count only where biomeFor names none) in one of its
// `regions` (sectionRegion at `regionVersion`: the old wild mix and the savanna).
export const STORMWHEEL_POOL = Object.freeze({ version: 1, biomes: Object.freeze(["mountains", "coast"]), regions: Object.freeze(["wild", "savanna"]), regionVersion: 11, bare: true });

// ---------------------------------------------------------------- the numbers
export const STORMWHEEL = Object.freeze({
  version: 1,
  radius: 1, // the Hailheart's body radius for blows (tiles)
  sight: 13, // how far it sees (tiles)
  ring: 7, // the cloud ring's radius (tiles: about 14 across); presentation, and the reach of its Wind Shear
  hover: 2, // the heart's height over the eye (tiles, the two levels) before The Eye Closes
  // the eye: its calm radius (tiles), how fast it drifts (tiles a second) toward a wander point (`wander` tiles off at most, a hashed
  // heading, picked again every `repick` s or once within `reach`; she must follow it); when she is more than `leash` tiles off it comes
  // back toward her instead; its inset from the section's edge, the section's size when unknown
  eye: Object.freeze({ radius: 4, speed: 1.25, wander: 5, leash: 9, repick: 3.6, reach: .4, inset: 2.4, size: 32 }),
  // the damage the heart takes: from within `under` tiles of it, while it floats (the first phase), blows only graze it (`graze`);
  // from further off, or once it has sunk, `full`
  taken: Object.freeze({ graze: .55, full: 1, under: 3.4, sunk: 1.15 }),
  // Downpour (outside the eye): Soaked for `soak` s after she leaves the rain, slowed to `slow` of her speed
  rain: Object.freeze({ soak: 3, slow: .85 }),
  // Ground Strike (outside the eye, roused): every `every` s a crackle mark under her (`radius`), its bolt `arm` s later (stretched by
  // the world-boss pacing); at most `cap` marks live
  strike: Object.freeze({ every: 2.2, arm: .9, radius: .9, cap: 4 }),
  // Hail Volley: its unbroken hailstones (at most six) thrown at marked tiles, the first on her and the rest round her (`min` to `spread` tiles, clear of the one on her;
  // hashed), each falling `step` s after the last; each strikes within `radius` and leaves slick ice (`ice`: radius, life s, slow)
  hail: Object.freeze({ min: 1.6, spread: 2.4, step: .1, radius: .7, ice: Object.freeze({ radius: .9, life: 3, slow: .7 }) }),
  // its hailstones: six on an orbit `orbit` tiles round the heart; a melee swing within `reach` of one cracks it, `cracks` break it;
  // a break stuns the heart `stun` s (no move starts, a wind-up stands still)
  stones: Object.freeze({ count: 6, orbit: 1.5, spin: 1.6, reach: 1.7, cracks: 2, stun: .5 }),
  // Wind Shear: the eye lurches `lurch` tiles in a telegraphed direction over the move's active time, and pulls her with it at `pull`
  // tiles a second (within the ring's reach): walk with it to keep in the eye
  shear: Object.freeze({ lurch: 5, pull: 1.4, wide: .9 /* its arrow tell's half-width (a pull: drawn as pale waves) */ }),
  // Funnel Drop: a marked circle (`radius`) tracked on her for `track` of the wind-up; it strikes and throws her `throw` tiles out from
  // its centre; with The Eye Closes a second one lands `pairDelay` s later where she is when the first lands
  funnel: Object.freeze({ radius: 2, track: .6, throw: 1.4, pairDelay: .65 }),
  // Thunderhead (2026-12-28 rework, Tim: "lightning clouds that come down, chase her and harass her with bolts"): `count` small storm
  // clouds (`closed` once The Eye Closes) peel off the ring at hashed points and sink to `z` over `sink` s; each drifts after her at
  // `speed` tiles a second (slower than she runs) for `life` s, and every `every` s (each its own offset) marks the ground under itself
  // (`radius`) and a bolt strikes it `arm` s later. Then it climbs back into the ring over `rise` s.
  cloud: Object.freeze({ count: 2, closed: 3, speed: 2.2, life: 8, every: 1.7, arm: .8, radius: .85, z: 2.4, sink: .8, rise: .8 }),
  // Hailcage (Tim: "localised hail that freezes her in place briefly"): a marked circle (`radius`) tracked on her for `track` of the
  // wind-up, then a column of hail: a hit freezes her `freeze` s (never again within `guard` s), and leaves ice
  cage: Object.freeze({ radius: 1.25, track: .55, freeze: .6, guard: 6, ice: Object.freeze({ radius: 1.3, life: 3, slow: .7 }) }),
  // Kindling Strike (Tim: "lightning that starts fires on the ground"): `bolts` bolts marked in a line that walks onto her, `spacing`
  // tiles apart, the line tracked on her for `track` of the wind-up; they strike `step` s apart, far end first, each within `radius`;
  // each leaves a fire (`fire`: radius, life s) that sets her alight (`burn` s of the Burn chip, swBurn) while she stands in it
  kindle: Object.freeze({ bolts: 4, spacing: 1.25, track: .5, step: .28, radius: .85, fire: Object.freeze({ radius: .8, life: 5.5, burn: 1.5 }) }),
  // Debris Gale (Tim: "flying debris"): the wind hurls debris down `lanes` marked lanes (`closed` once The Eye Closes), `gap` tiles
  // apart across her, one through her, from `length` / 2 tiles off on a hashed heading; each piece flies at `speed` tiles a second,
  // `stagger` s after the last, and strikes within `width` of its lane's line, knocking her `knock` tiles along it
  debris: Object.freeze({ lanes: 3, closed: 4, gap: 1.7, length: 18, speed: 11, stagger: .14, width: .6, knock: .8 }),
  // Firewhirl (Tim: "wind feeding a fire tornado"; once The Eye Closes): a whirlwind rises on the fire nearest her (or `spawn` tiles off
  // her on a hashed heading when none burns), and stalks her at `speed` tiles a second for `life` s; it drinks every fire it crosses and
  // grows (`grow` tiles of radius each, to `max`), lays a fire behind it every `trail` s, and its touch (within its radius + .2) burns
  // and throws her `throw` tiles, at most once every `rehit` s
  whirl: Object.freeze({ radius: .85, max: 1.45, grow: .2, spawn: 3.5, speed: 1.35, life: 7, trail: 1.4, rehit: 1, throw: 1.1 }),
  first: 1.4, // s before its first move once roused
  gap: 1.35, // s it waits between one move and the next
  // The Eye Closes (at `at` of its health): the eye shrinks to `radius`, drifts `speed` times faster, the heart sinks to the ground over
  // `sink` s; the change staggers it `stagger` s
  closes: Object.freeze({ at: .4, radius: 2.5, speed: 1.6, sink: 1.2, stagger: 1 }),
  text: Object.freeze({
    closes: "The Stormwheel's ring draws in tight and the Hailheart sinks out of the sky. The Eye Closes!",
    soaked: "The rain soaks you through: lightning will find you easily.",
    stone: "A hailstone shatters, and the Hailheart reels!",
    shear: "The grass flattens in a long arrow: the eye is about to lurch!",
    funnel: "A funnel of cloud reaches down for you!",
    cloud: "Thunderheads break from the ring and sink toward you, crackling.",
    cage: "The air above you goes white with hail!",
    frozen: "The hail packs round your legs: you are frozen in place!",
    kindle: "Lightning walks across the grass toward you, and the grass catches.",
    debris: "The wind picks up everything loose on the ground and hurls it!",
    whirl: "The wind finds the fire, and a whirl of flame stands up out of it!",
  }),
});

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` x its damage (the shared world-beast calibration, BEAST_THREAT): the Funnel Drop and a Ground Strike on a Soaked target are its
// big hits (two or three take a strong build); a dry Ground Strike a heavy one (`dry`); each hailstone chip. Wind Shear strikes nothing
// itself: it moves the safe ground. The Ground Strike is no chosen move (`passive`): the storm fires it. Wind-ups are the base ones (the
// world-boss pacing stretches them: monster-pack.ts packWindupScale). Its own frame runs every move (stormwheel-moves.ts).
export const STORMWHEEL_ATTACKS = Object.freeze({
  swStrike: { id: "swStrike", name: "Ground Strike", range: [0, 99], cooldown: 0, windup: STORMWHEEL.strike.arm, active: .1, recover: 0, damage: 1.4, dry: .9, big: true, passive: true, tags: ["ground", "storm", "lightning"], text: "Outside the eye the storm hunts you: a crackle of light marks the ground under you, and a bolt strikes it. Step off the mark. It strikes far harder when you are Soaked." },
  swHail: { id: "swHail", name: "Hail Volley", range: [0, 7], cooldown: 5.5, windup: .7, active: .8, recover: .6, damage: .5, tags: ["ranged", "ice"], text: "The Hailheart flings its hailstones at marked spots round you; where they land the ground ices over for a moment. Each broken hailstone is one fewer." },
  swShear: { id: "swShear", name: "Wind Shear", range: [0, 99], cooldown: 9, windup: 1, active: 1.2, recover: .6, damage: 0, tags: ["control", "wind"], text: "The grass flattens in an arrow and the whole eye lurches that way, dragging you with it. Walk with the wind to stay in the calm." },
  swFunnel: { id: "swFunnel", name: "Funnel Drop", range: [0, 9], cooldown: 6.5, windup: 1.1, active: .3, recover: .7, damage: 1.6, big: true, tags: ["ground"], text: "A funnel of cloud reaches down onto a marked circle and strikes, throwing you aside. Get out of the circle." },
  // the 2026-12-28 rework (Tim's wave-2 feedback): a lightning-heavy storm. Each chips or hits mid-weight; the knife-edge stays the
  // Funnel Drop's and the Soaked Ground Strike's.
  swCloud: { id: "swCloud", name: "Thunderhead", range: [0, 99], cooldown: 12, windup: .9, active: .4, recover: .5, damage: .45, tags: ["lightning", "storm"], text: "Small thunderheads break from the ring, sink low and drift after you, each striking the ground under itself every few seconds. Keep moving: they are slower than you." },
  swCage: { id: "swCage", name: "Hailcage", range: [0, 9], cooldown: 7, windup: 1, active: .3, recover: .6, damage: .4, tags: ["ice", "control"], text: "A white circle of hail gathers over you and falls in one column. Caught in it, you are frozen in place for a moment." },
  swKindle: { id: "swKindle", name: "Kindling Strike", range: [0, 10], cooldown: 6, windup: .8, active: 1.3, recover: .5, damage: .65, tags: ["lightning", "fire"], text: "A line of bolts walks across the ground onto you, and the grass burns where each one lands. Step off the line; don't stand in the fire." },
  swDebris: { id: "swDebris", name: "Debris Gale", range: [0, 10], cooldown: 7.5, windup: 1, active: 1.6, recover: .5, damage: .5, tags: ["ranged", "wind"], text: "The wind lifts stones and broken branches and hurls them down marked lanes. Stand between the lanes." },
  swWhirl: { id: "swWhirl", name: "Firewhirl", range: [0, 12], cooldown: 10, windup: 1.1, active: .3, recover: .6, damage: .75, closed: true, tags: ["fire", "wind"], text: "Once the eye closes, the wind feeds a fire into a whirl of flame that stalks you, drinking every fire it crosses and growing. Outpace it." },
  // its fires' chip (the storm's, as the Ground Strike: never a chosen move): the Burn's damage a second while she is alight
  swBurn: { id: "swBurn", name: "Storm Fire", range: [0, 99], cooldown: 0, windup: .9, active: .1, recover: 0, damage: .06, passive: true, tags: ["fire"], text: "Grass set alight by its lightning burns you while you stand in it." },
});
export const STORMWHEEL_MOVES = Object.freeze(Object.keys(STORMWHEEL_ATTACKS));
export const STORMWHEEL_CHOSEN = Object.freeze(STORMWHEEL_MOVES.filter((id) => !STORMWHEEL_ATTACKS[id].passive)); // the moves it picks (the strike is the storm's)
// How often each is chosen among those ready (a weighted, hashed pick: no Math.random).
export const STORMWHEEL_WEIGHTS = Object.freeze({ swHail: 3, swShear: 2, swFunnel: 4, swCloud: 3, swCage: 3, swKindle: 4, swDebris: 3, swWhirl: 3 });
// Bounded pools on it (made once, e.swFx): ground marks (crackle marks, hail targets, the funnel circles, the shear's arrow, the cage,
// the kindling line, the debris lanes, the whirl's rising), strikes (bolts and funnels landing: at most 4 Ground Strikes live,
// STORMWHEEL.strike.cap; the thunderheads' and the kindling's bolts besides), hail in flight (6), bursts, thunderheads (3), fires (8),
// debris in flight (4) and firewhirls (2).
export const STORMWHEEL_CAPS = Object.freeze({ marks: BEAST_TELL_KINDS.stormwheel.cap /* its tells (beast-tells.ts; 18) */, hail: 6, bursts: 14, strikes: 10, actors: 1, rain: 96, puffs: 24, clouds: 3, fires: 8, debris: 4, whirls: 2 });

// ---------------------------------------------------------------- the storm as a system (2026-12-28 rework; stormwheel-hooks.ts runs it)
// Tim: "The Atlas shows a storm cloud over the claimed section and a few around it. The storm wanders, and the player hears it a few
// sections off. In nearby sections there is real storm weather: rain, wind and hail. It deals slight damage over time, rising as she
// nears the boss. Inside the calm eye there is no such damage, unless the boss attacks."
// The claim never moves (world-beasts.ts save.worldBeasts.stormwheel.active { rx, ry }: the beast is met there, as every world beast
// is, so a stored claim stays valid and the pool's rolls are untouched). What wanders is its weather: the storm's centre walks a hashed
// path within `wander` sections of the claim (each axis), one step every `step` s of play (save.playSeconds, so a reload finds it where
// it was), gliding between steps; the sections within `cover` of the centre (Chebyshev, rounded) are under the storm. Its weather's
// band is the section's distance from the claim (0 the claim itself, outside the eye; 1 next door; 2 two off): each `every` s she is
// stung by hail for `sting` of her maximum health (it can kill her), and its wind pushes her; a town or a roof shelters her. Its thunder is heard within `heard` sections of the claim (a line on entering, and
// flashes on the horizon toward it). Version-pinned by `version`; drawing only reads it.
export const STORM_FRONT = Object.freeze({
  version: 1, step: 40, wander: 1, cover: 2, heard: 3,
  // Tim (2026-12-28, follow-up): "the weather could be like 2% of your health, and it can kill you if you just stay out in the weather.
  // If you go into a shack you'll stop taking damage, and in town you won't." Each band stings `sting` of her maximum health every
  // `every` s (nearer the claim, more often); no floor: out in it long enough, it kills. Sheltered (a town, a building or shack
  // interior: game.stalkerBarred), in the calm eye, or with the storm on a retreat, nothing.
  // The wind (Tim: "it should actually push you, like the Great White or the rogue waves... you can dodge through it"): a steady
  // drift `drift` tiles a second down the wind, and gusts of `gust` tiles a second lasting `gustFor` s, about every `gustEvery` s
  // (hashed); through the shared ground mover with the brink guard (game.moveGrounded: never off a lethal edge); a dodge moves through it.
  bands: Object.freeze([
    Object.freeze({ sting: .02, every: 1.2, drift: .35, gust: 1.7, rain: 1, hail: 1, wind: 1, dark: .24 }), // the claim itself, outside the eye
    Object.freeze({ sting: .02, every: 1.6, drift: .25, gust: 1.3, rain: .8, hail: .6, wind: .8, dark: .18 }), // next door
    Object.freeze({ sting: .02, every: 2.2, drift: .15, gust: .9, rain: .55, hail: .3, wind: .6, dark: .12 }), // two off
  ]),
  gustFor: .8, gustEvery: 3.6,
  pings: 6, // hail strikes drawn round her (a pool)
  flash: Object.freeze({ near: 2.6, far: 5.5 }), // s between lightning flashes heard / seen: in the storm, and from off it
  cues: 4, // thunder cues waiting for main.ts (game.stormCues; battle-sfx.ts stormCue), the newest kept
  text: Object.freeze({
    heard: Object.freeze(["", "Thunder rolls close by and the wind smells of rain: the Stormwheel is turning in the next section, to the {dir}.",
      "Rain on the wind, and thunder: a great storm is turning two sections to the {dir}.", "Far off to the {dir}, thunder grumbles. A storm is out there."]),
    sting: "Hail batters you: out here the storm will kill you. Get under its calm eye, find a roof, or get out of its reach.",
    shelter: "Rain drums on the roof over you. Here the hail can't reach you.",
  }),
  dirs: Object.freeze(["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"]),
});

// ---------------------------------------------------------------- its Echo: Eyewall (2 notches)
// Given by its first fall (echoes.ts echoDrop: certain from a world beast's first kill), or on load for a Stormwheel slain before
// (grantSlainEchoes). After a dodge, for `seconds` s a small calm ring (`radius` tiles, drawn) stands round her: every ranged blow,
// shot or beam that reaches her while it lasts takes `cut` off its damage (game.ts packHurt and the ordinary creatures' shots, through
// stormwheel-hooks.ts stormwheelWard). Runtime only: counted down by play time (a pause stops it), dropped by a new area.
export const EYEWALL_ECHO_ID = STORMWHEEL_ID;
export const EYEWALL = Object.freeze({ seconds: 2, cut: .5, radius: 1.3, color: "#bfe3ff" });
export const EYEWALL_TEXT = `After a dodge, a small calm ring stands round you for ${EYEWALL.seconds} s: shots, beams and other ranged blows that reach you through it do ${Math.round(EYEWALL.cut * 100)}% less damage.`;
export const EYEWALL_ECHO = Object.freeze({ name: "Eyewall", cost: 2, trigger: "dodge", module: "eyewall", creature: STORMWHEEL_NAME, certain: true, text: EYEWALL_TEXT });
