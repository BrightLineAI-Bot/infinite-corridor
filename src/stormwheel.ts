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
// Where: the world-beast pool, ring `minDepth` out, Aperture tier STORMWHEEL_APERTURE; only on its ground (the Snowpeak Range, the
// Shattered Coast and the open plains: STORMWHEEL_POOL), and only from POOL version STORMWHEEL_POOL.from (world-beasts.ts POOL_JOIN: a
// journey's sections on an earlier version claim exactly as before). It flies home over everything to the mountains.
//
// This module is data: its numbers (STORMWHEEL), moves (STORMWHEEL_ATTACKS, spread into monster-pack.ts ATTACK_MODULES for their names,
// text and tags), world-beast row (STORMWHEEL_PROFILE), pool joining (STORMWHEEL_POOL) and its Echo, Eyewall (EYEWALL, EYEWALL_ECHO).
// Its material, the Hailheart Shard, is boss-skins.ts BOSS_MATERIALS's (the first kill and every kill after). The runtime is
// stormwheel-moves.ts, the game hooks stormwheel-hooks.ts, the shared pose stormwheel-rig.ts, the art stormwheel-render.ts and
// close-view-beast-stormwheel.ts.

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

// ---------------------------------------------------------------- how it joins the pool (world-beasts.ts POOL_JOIN)
// A joined member (the Gnomon's pattern): on its ground only, by replacement at its own hashed roll (`version` names the roll's stream),
// its weight `weight` (times its rotation boost) among the free beasts' weights there, so every section it does not take goes to the
// very beast the version before gave it. Its ground: a section of one of its `biomes` (landscape.ts biomeFor: the Snowpeak Range, the
// Shattered Coast), or the open plains: a section of no biome (`bare`: the regions count only where biomeFor names none) in one of its
// `regions` (sectionRegion at `regionVersion`: the old wild mix and the savanna). `from`: the POOL version it joins at (never before;
// the single number to renumber if the versions are reordered).
export const STORMWHEEL_POOL_VERSION = 6;
export const STORMWHEEL_POOL = Object.freeze({ version: 1, from: STORMWHEEL_POOL_VERSION, weight: 1, biomes: Object.freeze(["mountains", "coast"]), regions: Object.freeze(["wild", "savanna"]), regionVersion: 11, bare: true });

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
  shear: Object.freeze({ lurch: 5, pull: 1.4 }),
  // Funnel Drop: a marked circle (`radius`) tracked on her for `track` of the wind-up; it strikes and throws her `throw` tiles out from
  // its centre; with The Eye Closes a second one lands `pairDelay` s later where she is when the first lands
  funnel: Object.freeze({ radius: 2, track: .6, throw: 1.4, pairDelay: .65 }),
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
});
export const STORMWHEEL_MOVES = Object.freeze(Object.keys(STORMWHEEL_ATTACKS));
export const STORMWHEEL_CHOSEN = Object.freeze(STORMWHEEL_MOVES.filter((id) => !STORMWHEEL_ATTACKS[id].passive)); // the moves it picks (the strike is the storm's)
// How often each is chosen among those ready (a weighted, hashed pick: no Math.random).
export const STORMWHEEL_WEIGHTS = Object.freeze({ swHail: 4, swShear: 2, swFunnel: 4 });
// Bounded pools on it (made once, e.swFx): ground marks (crackle marks, hail targets, the funnel circles, the shear's arrow), strikes
// (bolts and funnels landing: at most 4 lightning marks live, STORMWHEEL.strike.cap), hail in flight (6), bursts.
export const STORMWHEEL_CAPS = Object.freeze({ marks: 12, hail: 6, bursts: 10, strikes: 4, actors: 1, rain: 96, puffs: 24 });

// ---------------------------------------------------------------- its Echo: Eyewall (2 notches)
// Given by its first fall (echoes.ts echoDrop: certain from a world beast's first kill), or on load for a Stormwheel slain before
// (grantSlainEchoes). After a dodge, for `seconds` s a small calm ring (`radius` tiles, drawn) stands round her: every ranged blow,
// shot or beam that reaches her while it lasts takes `cut` off its damage (game.ts packHurt and the ordinary creatures' shots, through
// stormwheel-hooks.ts stormwheelWard). Runtime only: counted down by play time (a pause stops it), dropped by a new area.
export const EYEWALL_ECHO_ID = STORMWHEEL_ID;
export const EYEWALL = Object.freeze({ seconds: 2, cut: .5, radius: 1.3, color: "#bfe3ff" });
export const EYEWALL_TEXT = `After a dodge, a small calm ring stands round you for ${EYEWALL.seconds} s: shots, beams and other ranged blows that reach you through it do ${Math.round(EYEWALL.cut * 100)}% less damage.`;
export const EYEWALL_ECHO = Object.freeze({ name: "Eyewall", cost: 2, trigger: "dodge", module: "eyewall", creature: STORMWHEEL_NAME, certain: true, text: EYEWALL_TEXT });
