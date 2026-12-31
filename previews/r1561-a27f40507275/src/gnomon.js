// The Gnomon (2026-12-28; the boss catalogue's W7, approved by Tim: "finish the bosses and make all those echoes and all their stuff
// available once they're defeated"; reworked the same day as Full Boss II, a spectacle above the Stalker: enormous, it slides slowly
// across the corridor, its twelve hour stones each strike with their own hour, breaking them tilts it off-centre and enrages it, and
// a master's hand comes down to right it): a colossal sundial. A leaning black obelisk-blade stands in a ring of dial-marks with twelve hour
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
// Where: the world-beast pool from POOL version 4 (world-beasts.ts POOL_JOIN; a journey's sections on version 3 claim exactly as before),
// ring `minDepth` out, Aperture tier GNOMON_APERTURE: everywhere, and most on and near the Dune Sea and the ash lands (its home ground:
// GNOMON_POOL.biomes and .regions). It goes home to the Dune Sea and sinks into the sand.
//
// This module is data: its numbers (GNOMON), moves (GNOMON_ATTACKS, spread into monster-pack.ts ATTACK_MODULES for their names, text
// and tags), world-beast row (GNOMON_PROFILE), pool joining (GNOMON_POOL), and its Echo, Hour Stone (HOUR_STONE, HOUR_STONE_ECHO). Its
// material, Gnomon Glass, is boss-skins.ts BOSS_MATERIALS's (the first kill and every kill after). The runtime is gnomon-moves.ts, the
// game hooks gnomon-hooks.ts, the shared pose gnomon-rig.ts, the art gnomon-render.ts and close-view-beast-gnomon.ts.
import { BEAST_TELL_KINDS } from "./beast-tells.js?v=r1561-a27f40507275";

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

// ---------------------------------------------------------------- its home ground (world-beasts.ts POOL_JOIN, POOL version 4: it roams wherever a world beast can be met, and is met most on and near this ground (its `home` and `elsewhere` weights are there))
// A section of the Dune Sea (biomeFor's `biomes`) or of the ash lands (landscape.ts regions version `regionVersion` of `regions`).
// `version` names its pool roll's stream.
export const GNOMON_POOL = Object.freeze({ version: 1, biomes: Object.freeze(["desert"]), regions: Object.freeze(["ashfields", "emberlands", "volcanic"]), regionVersion: 5 });

// ---------------------------------------------------------------- the numbers (version 2: Full Boss II, 2026-12-28)
// Tim (2026-12-28): "enormous, it sticks out of the camera frame; it moves slowly across the corridor between tiles, and its massive
// moves push her around or reconfigure the corridor; destructibles tilt it off-centre and a master's hand rights it; twelve hour
// stones, every three broken changes its moves and its tilt; they pulse red and go disorganised, and with all twelve broken it is near
// death; each stone fires its own hour's attack; it enrages when off-kilter."
export const GNOMON = Object.freeze({
  version: 2,
  radius: 1.8, // its body radius for blows (tiles): the dial's plinth round its foot
  sight: 15, // how far it sees (tiles)
  height: 17, // the obelisk's length (tiles): taller than the screen
  lean: .18, // its lean at rest (radians from upright), toward a hashed azimuth; its tilt (TIERS) adds to it
  // the captive sun: its orbit radius (tiles), its height over the dial (tiles), radians a second it circles (a turn in about 40 s), how
  // far a melee swing reaches it (tiles from her centre to its point on the ground); its stagger pool (a share of its health, filled by
  // blows on the sun: melee in reach, and `ranged` of every blow she lands on the Gnomon from more than `rangedFrom` tiles); a full
  // pool flinches it and stalls the clock `stall` s (no orbit, no Umbra built or lost)
  sun: Object.freeze({ orbit: 6.5, alt: 3.4, rate: .16, reach: 2.1, pool: .035, ranged: .5, rangedFrom: 3.6, stall: 2, bob: .3 }),
  // the shadow: a quad from the foot away from the sun, `half0` either side at the foot, `half1` at its tip, `length` long
  shadow: Object.freeze({ half0: 1.05, half1: .6, length: 10.5 }),
  // the dial: its 12 hour stones on a ring `ring` tiles round the foot (kept `inset` inside the section); a stone breaks after `cracks`
  // melee swings within `reach` of it
  dial: Object.freeze({ stones: 12, ring: 8, inset: 1.2, cracks: 3, reach: 1.5, size: 32 }),
  taken: Object.freeze({ light: 2, shadow: 1 }), // the damage it takes: from the light twice, from its shadow as it is
  first: 1.3, // s before its first move once roused
  gap: 1.25, // s it waits between one move and the next
  // Two Suns (at `at` of its health): the second sun circles the other way at `rate2`, half a turn round from the first
  two: Object.freeze({ at: .5, rate2: -.2, stagger: 1 }),
  // Noon: the sun leaps overhead and the shadow shrinks to a disc at its foot (`radius`), which bursts as the wind-up ends
  noon: Object.freeze({ radius: 3.4, alt: 15 }),
  // Midnight: the sun hides behind the obelisk; for `dark` s every point within `radius` of the foot is shadow but a keyhole of light
  // (`hole` tiles across) thrown `from`..`to` tiles from her (hashed side); with Two Suns it drifts round her at `drift` radians a second
  midnight: Object.freeze({ dark: 3, radius: 10, hole: 1.05, from: 2.2, to: 3.6, drift: .55, hide: .7 }),
  // Sundial Strike: the obelisk tips and slams down along its shadow's line (fixed as it begins: the shadow marks where it lands),
  // `half` either side, `length` long; chosen only when she stands within `near` of that line; it lies there `lie` s. The slam's
  // shockwave pushes her `push` tiles away from the line within `wave` of it (a massive move: Tim, "push her around").
  strike: Object.freeze({ half: 1.1, back: .6 /* it strikes this far behind its foot too */, length: 15, near: 1.8, lie: .7, push: 1.6, wave: 3.2 }),
  // Hour Stones: `stagger` s between one stone's strike and the next; each stone strikes with its hour (HOURS)
  stones: Object.freeze({ stagger: .38, speed: 8.5, range: 15, radius: .35 }),
  // the slow walk across the corridor (Tim: "it moves slowly across the corridor between tiles"): between moves it slides `speed` tiles
  // a second toward a spot `near`..`far` tiles from her (hashed side, a new one every `every` s), its foot kept `margin` tiles inside the
  // section's edge; a spot whose tile is shut is skipped. The dial, its stones and its shadow go with it.
  walk: Object.freeze({ speed: .45, every: 6, near: 3.5, far: 6, margin: 8.5, arrive: .25 }),
  // Toll (from the first tier): the tilted blade rocks back on its plinth and slams its foot down: a ring of force runs out from the
  // foot from `r0` to `r1` tiles over `run` s; the ring's band (`band` tiles) strikes her once and pushes her `push` tiles outward.
  // Roll through the ring or stand outside it.
  toll: Object.freeze({ r0: 1.4, r1: 7.5, run: .9, band: .9, push: 1.4 }),
  // the master's hand (Tim: "a master's hand rights it"): off-kilter `after` s, it may come: a vast hand reaches down out of the sky to
  // the low side of the blade, `side` tiles from its foot toward the lean, and lands (`radius`, a big blow, pushing her `push` tiles);
  // then it rights the blade over `right` s, keeping `keep` of its tilt, and the rage ends until another three stones break.
  hand: Object.freeze({ after: 9, side: 2.6, radius: 2.5, push: 2.2, right: 1.3, keep: .35, alt: 13 }),
  // off-kilter (a tier's tilt not yet righted): it rages, its wind-ups `windup` as long and its waits `gap` as long, pulsing red
  rage: Object.freeze({ windup: .82, gap: .65, pulse: 2.6 }),
  // Full Boss II's toughness (2026-12-28, "above the Stalker"): a world-beast Gnomon's health is its row's (GNOMON_PROFILE, so the Questing
  // Beast's dominance over every row, questing-beast.ts tuneQuestingBeast, is untouched) times `toughness`, once, on its first frame
  // (e.gnoTough; its hunt's share of health is kept). Measured: an average build needs longer than for the Stalker in the same duel.
  toughness: 1.9,
  // with all twelve stones broken it is near death: its health falls to `near` of its most at once (never killed by it)
  near: .1,
  text: Object.freeze({
    two: "A second sun tears free of the Gnomon's blade and circles the other way. Two shadows sweep the dial: Two Suns!",
    stall: "The sun flinches from your blow: the clock stops!",
    stone: "An hour stone cracks apart and goes dark.",
    tier: "Three hour stones are gone: the Gnomon lurches off-centre, and its dial burns red. It is enraged!",
    wild: "Its hour stones pulse red and strike out of turn!",
    last: "The last hour stone breaks. The Gnomon reels, its blade groaning: it is near death!",
    hand: "A vast hand reaches down out of the sky for the Gnomon's blade!",
    righted: "The hand sets the Gnomon upright again. Its rage cools.",
    bite: "The shadow closes on you: move!",
    noon: "The sun leaps overhead: Noon!",
    midnight: "The sun hides behind the blade. Midnight! Find the light.",
    toll: "The Gnomon rocks on its plinth: the Toll!",
  }),
});

// ---------------------------------------------------------------- the tiers: every three stones broken (Tim: "every 3 broken changes its moves and tilt")
// `at` stones broken; `tilt` radians added to its lean, toward the broken stones (they held it up); `hours` stones striking in one Hour
// Stones volley; `wild`: the stones go disorganised (they pulse red and strike out of turn, hashed, not by the hour); `weights` how
// often each move is chosen among those ready. The Toll joins once it tilts; the hand comes only while it rages (GNOMON.hand).
export const GNOMON_TIERS = Object.freeze([
  Object.freeze({ at: 0, tilt: 0, hours: 1, wild: false, weights: Object.freeze({ gnoNoon: 3, gnoMidnight: 2, gnoStrike: 4, gnoStones: 5 }) }),
  Object.freeze({ at: 3, tilt: .16, hours: 2, wild: false, weights: Object.freeze({ gnoNoon: 3, gnoMidnight: 2, gnoStrike: 4, gnoStones: 5, gnoToll: 3, gnoHand: 6 }) }),
  Object.freeze({ at: 6, tilt: .28, hours: 2, wild: true, weights: Object.freeze({ gnoNoon: 2, gnoMidnight: 3, gnoStrike: 4, gnoStones: 5, gnoToll: 4, gnoHand: 6 }) }),
  Object.freeze({ at: 9, tilt: .4, hours: 3, wild: true, weights: Object.freeze({ gnoNoon: 2, gnoMidnight: 3, gnoStrike: 4, gnoStones: 5, gnoToll: 5, gnoHand: 6 }) }),
  Object.freeze({ at: 12, tilt: .52, hours: 0, wild: true, weights: Object.freeze({ gnoNoon: 3, gnoMidnight: 2, gnoStrike: 5, gnoToll: 5, gnoHand: 6 }) }),
]);
export const gnomonTierOf = (broken) => { let t = 0; for (let i = 0; i < GNOMON_TIERS.length; i++) if (broken >= GNOMON_TIERS[i].at) t = i; return t; };

// ---------------------------------------------------------------- the hours: each stone strikes with its own (Tim: "lightning laser, fire, lava, ice, wind, swords, grenades, summon clockwork beings / a clockwork guardian")
// The stone at twelve o'clock (north) is index 0. `kind` the strike (HOUR_KINDS), `glyph` its colour (both views), `move` the ATTACK
// row its blow is named and weighed by. In its own turn the stone the shadow points at strikes: the shadow is the clock's hand.
export const HOUR_KINDS = Object.freeze({
  guardian: Object.freeze({ name: "the Clockwork Guardian", move: "gnoGuard", glyph: "#e8b45a" }),
  lightning: Object.freeze({ name: "the Lightning Hour", move: "gnoLaser", glyph: "#bfe8ff" }),
  fire: Object.freeze({ name: "the Fire Hour", move: "gnoFire", glyph: "#ff8a3a" }),
  lava: Object.freeze({ name: "the Molten Hour", move: "gnoLava", glyph: "#ff4a1e" }),
  ice: Object.freeze({ name: "the Frost Hour", move: "gnoIce", glyph: "#9fd8ff" }),
  wind: Object.freeze({ name: "the Wind Hour", move: "gnoWind", glyph: "#c8f0c0" }),
  swords: Object.freeze({ name: "the Hour of Swords", move: "gnoSwords", glyph: "#e8ecf4" }),
  grenades: Object.freeze({ name: "the Hour of Fuses", move: "gnoGrenade", glyph: "#ffc04a" }),
  clockwork: Object.freeze({ name: "the Clockwork Hour", move: "gnoCog", glyph: "#d8a060" }),
});
export const HOURS = Object.freeze(["guardian", "lightning", "fire", "lava", "ice", "wind", "swords", "grenades", "clockwork", "lightning", "swords", "lava"]);
// Each kind's numbers (tiles, seconds). Every strike is marked before it lands: the laser's line, the fire's path, the lava's pools, the
// frost's ring, the wind's band, the swords' flight, the grenades' landing rings; the clockwork walk to her and wind up before they jab.
export const HOUR_STRIKES = Object.freeze({
  lightning: Object.freeze({ warn: .65, live: .3, half: .5, length: 15 }),
  fire: Object.freeze({ patches: 4, step: 1.25, warn: .62 /* .55 before the world-beast tell floor (beast-tells.ts, 2026-12-31) */, stride: .12, burn: 1.4, radius: .75, tick: .5 }),
  lava: Object.freeze({ pools: 2, spread: 1.4, warn: .85, burn: 4.5, radius: 1.05, tick: .5 }),
  ice: Object.freeze({ warn: .9, radius: 1.5, slow: .5, slowFor: 1.5 }),
  wind: Object.freeze({ warn: .62 /* .6 before the tell floor */, live: .6, half: 1.4, length: 13, push: 7 }),
  swords: Object.freeze({ blades: 5, spread: .5, speed: 9, range: 15, radius: .4 }),
  grenades: Object.freeze({ count: 3, spread: 1.7, flight: .8, fuse: .55, radius: 1.25 }),
  clockwork: Object.freeze({ count: 2, speed: 1.7, reach: 1, windup: .62 /* .55 before the tell floor */, gap: 1.3, life: 9, cracks: 2, size: .45 }),
  guardian: Object.freeze({ count: 1, speed: 1.4, reach: 1.7, windup: .95, gap: 1.6, life: 15, cracks: 6, size: .9, radius: 1.5 }),
});

// ---------------------------------------------------------------- Umbra (the Hour Hand, its passive)
// Stacks build `shade` a second in its shadow (`overlap` where two shadows cross, `midnight` in Midnight's dark), fall `clear` a second
// in the light; at `max` the shadow bites: a ring closes on the spot she stands for `tell` s, then snaps within `radius` (Eclipse Bite,
// GNOMON_ATTACKS.gnoBite's damage), and the stacks are spent.
export const UMBRA = Object.freeze({ max: 5, shade: 1, overlap: 2, midnight: 1.6, clear: .5, tell: .7, radius: 1.1 });

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` x its damage (the shared world-beast calibration, BEAST_THREAT): the Eclipse Bite, the Sundial Strike and the master's hand
// are its big hits (two or three take a strong build; none above the knife-edge's 1.6), Noon and the Toll heavy ones, every hour's
// strike chip. Midnight strikes nothing itself: its dark builds Umbra fast. Wind-ups are the base ones (the world-boss pacing stretches
// them: monster-pack.ts packWindupScale; its rage shortens them, GNOMON.rage). `passive` rows are no chosen move: the clock fires the
// Bite, the stones their hours. Its own frame runs every move (gnomon-moves.ts).
const hourRow = (id, name, damage, text, tags = ["ranged"]) => ({ id, name, range: [0, 99], cooldown: 0, windup: 0, active: .1, recover: 0, damage, passive: true, hour: true, tags, text });
export const GNOMON_ATTACKS = Object.freeze({
  gnoBite: { id: "gnoBite", name: "Eclipse Bite", range: [0, 99], cooldown: 0, windup: UMBRA.tell, active: .1, recover: 0, damage: 1.5, big: true, passive: true, tags: ["ground", "clock"], text: "Stand in its shadow and Umbra builds on you; at five stacks a dark ring closes on the spot where you stand and bites. Roll out of the ring, or keep to the light." },
  gnoNoon: { id: "gnoNoon", name: "Noon", range: [0, 6], cooldown: 7, windup: 1.1, active: .3, recover: .7, damage: 1.2, tags: ["ground"], text: "Its sun leaps overhead and the shadow shrinks to a dark disc round its foot, which bursts. Get out of the disc." },
  gnoMidnight: { id: "gnoMidnight", name: "Midnight", range: [0, 13], cooldown: 15, windup: 1.4, active: 3, recover: .7, damage: 0, tags: ["ground", "clock"], text: "Its sun hides behind the blade and the whole dial goes dark but a small keyhole of light. Get into the light, or Umbra builds fast." },
  gnoStrike: { id: "gnoStrike", name: "Sundial Strike", range: [0, 16], cooldown: 6, windup: .85, active: .2, recover: .9, damage: 1.6, big: true, tags: ["ground", "melee"], text: "The obelisk tips and slams down along its own shadow: the shadow shows exactly where it will land, and the shock throws you back. Step off the line." },
  gnoStones: { id: "gnoStones", name: "Hour Stones", range: [0, 18], cooldown: 5.5, windup: .8, active: 1.6, recover: .6, damage: .45, tags: ["ranged"], text: "The hour stone its shadow points at flares and strikes with its own hour: lightning, fire, lava, frost, wind, swords, fuses or clockwork. Break a stone and its hour is gone." },
  gnoToll: { id: "gnoToll", name: "Toll", range: [0, 9], cooldown: 8, windup: 1.05, active: 1, recover: .7, damage: 1.15, tags: ["ground"], text: "Off-centre, it rocks back on its plinth and slams down: a ring of force runs out over the dial and throws you. Roll through the ring." },
  gnoHand: { id: "gnoHand", name: "The Master's Hand", range: [0, 99], cooldown: 12, windup: 1.6, active: .3, recover: 1.3, damage: 1.5, big: true, tags: ["ground"], text: "Enraged and off-centre too long, a vast hand reaches down out of the sky beside its blade and lands, then sets it upright. Get out from under the hand's shadow." },
  gnoLaser: hourRow("gnoLaser", "Lightning Hour", .55, "A line of white light from the stone to you, then the lightning down it. Step off the line."),
  gnoFire: hourRow("gnoFire", "Fire Hour", .3, "Fire runs from the stone toward you in leaping patches that burn a moment. Step aside.", ["ground"]),
  gnoLava: hourRow("gnoLava", "Molten Hour", .28, "Molten rock wells up in pools where you stand and burns for seconds. Keep out of the pools.", ["ground"]),
  gnoIce: hourRow("gnoIce", "Frost Hour", .55, "A ring of frost closes on you and bursts into ice that slows you. Roll out of the ring.", ["ground"]),
  gnoWind: hourRow("gnoWind", "Wind Hour", .3, "A band of wind from the stone throws you back. Stand out of its band."),
  gnoSwords: hourRow("gnoSwords", "Hour of Swords", .35, "A fan of blades flies from the stone. Walls stop them; roll through the gap."),
  gnoGrenade: hourRow("gnoGrenade", "Hour of Fuses", .5, "Brass fuses are lobbed round you and burst where they land. Step out of their rings."),
  gnoCog: hourRow("gnoCog", "Clockwork Hour", .35, "Two small clockwork walkers climb out of the stone and come for you. Two swings each break them.", ["melee"]),
  gnoGuard: hourRow("gnoGuard", "The Clockwork Guardian", .6, "A clockwork guardian unfolds from the twelfth stone and stamps at you. Six swings break it.", ["melee", "ground"]),
});
export const GNOMON_MOVES = Object.freeze(Object.keys(GNOMON_ATTACKS));
export const GNOMON_CHOSEN = Object.freeze(GNOMON_MOVES.filter((id) => !GNOMON_ATTACKS[id].passive)); // the moves it picks (the Bite is the clock's, the hours the stones')
// How often each is chosen among those ready at its first tier (each tier's own: GNOMON_TIERS[].weights).
export const GNOMON_WEIGHTS = GNOMON_TIERS[0].weights;
// Bounded pools on it (made once, e.gnoFx): ground marks, bolts (swords and grenades), zones (fire and lava), beams (lightning and wind),
// clockwork (at most 4 walkers and 1 guardian), bursts. Its twelve hour stones are a fixed list (e.gnoCracks; broken a mask, e.gnoBroken).
export const GNOMON_CAPS = Object.freeze({ marks: BEAST_TELL_KINDS.gnomon.cap /* its tells (beast-tells.ts; 10 before) */, bolts: 10, zones: 10, beams: 3, bots: 5, bursts: 14, stones: 12, suns: 2, actors: 1 });

// ---------------------------------------------------------------- its Echo: Hour Stone (2 notches)
// Given by its first fall (echoes.ts echoDrop: certain from a world beast's first kill), or on load for a Gnomon slain before
// (grantSlainEchoes). Reworked (Tim, 2026-12-28): a twelve-second clock. Through each `cycle` s her damage climbs `perSecond` a second,
// to `max` at the twelfth, then drops to nothing and climbs again (game.ts Game.update's all-damage share for the frame, combat.ts
// wayfarerDamage). The clock runs on play time (a pause stops it); a new area starts it again.
export const HOUR_STONE_ECHO_ID = GNOMON_ID;
export const HOUR_STONE = Object.freeze({ cycle: 12, perSecond: .02, max: .24, color: "#f2c46a" });
export const hourStoneBonus = (t) => { const k = ((Number(t) || 0) % HOUR_STONE.cycle + HOUR_STONE.cycle) % HOUR_STONE.cycle; return Math.min(HOUR_STONE.max, HOUR_STONE.perSecond * k); };
export const HOUR_STONE_TEXT = `A ${HOUR_STONE.cycle}-second clock turns under you: all your damage climbs ${Math.round(HOUR_STONE.perSecond * 100)}% a second, to ${Math.round(HOUR_STONE.max * 100)}% at the twelfth, then falls to nothing and climbs again.`;
export const HOUR_STONE_ECHO = Object.freeze({ name: "Hour Stone", cost: 2, trigger: "passive", module: "hourStone", passive: true, creature: GNOMON_NAME, certain: true, text: HOUR_STONE_TEXT });
