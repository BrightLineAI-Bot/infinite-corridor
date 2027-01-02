// The Rendhorn (Tim, 2026-12-31: "a new version of the questing beast ... he looks just like that version that we have in the cut
// scene"): the hulking horned brute the Questing Beast's capture scene painted (capture-scene-art-3.ts questParts), made a creature of its
// own. A world beast (world-beast id `rendhorn`), at the Questing Beast's tier: its health and its blows are the Questing Beast's own, read
// from questing-beast.ts (tuneQuestingBeast, through the world-beast row's `health` and `damage` rules: game.ts setBeastHealth), never
// copied numbers. It is no helper: it never fights beside the Questing Beast and never holds a section the Questing Beast holds, nor the
// other way round (world-beasts.ts worldBeastFor, questing-beast.ts questingBeastFor). The display name is REND_NAME alone: rename it there.
//
// Its look (an original design; no borrowed character, name or sword):
// - a hulking upright brute, bigger than the Stalker and smaller than the Questing Beast, carried low and forward on great shoulders;
// - great curving horns sweeping out and forward from a low skull, ember eyes;
// - hulking shoulders and forearms and a bare, muscled chest; dark fur everywhere else, shaggy over the shoulders, the haunches and hocks;
// - goat legs: satyr-style digitigrade, a backward hock and cloven hooves;
// - leathery bat wings like the Questing Beast's;
// - in one hand a colossal crude greatsword: a slab-like cleaver of black iron, taller than the beast, chipped along its edge, its grip
//   wrapped in hide. Its free hand is the one that rends.
//
// Its fight: all of the Questing Beast's moves done with its fists (a raking backhand, a four-punch flurry, a pounce onto a double-fisted
// hammer, a spinning spiral of blood-fire flung from its fists, a ground wave from both fists, a charge spitting blood-fire behind it), and
// its own: wide sword cuts, a flying ground-slash that leaves a burning lava wake, an overhead slam that erupts into a lava wake, and the
// Rend (its signature: it cuts the air, reaches through the rent, a hand out of a rent at her feet holds her fast, and it rips its arm out
// wreathed in blood-flame and rushes in for one huge burning punch). Every blow is marked first (beast-tells.ts); infinite dodge and potions
// stay the answers: tracking marks that lock, ground it denies for a while, a hold that takes a hard mash.
//
// This module is data: its world-beast row (REND_PROFILE), its spawn (REND_SPAWN), its numbers (REND), its moves (REND_ATTACKS, spread into
// monster-pack.ts ATTACK_MODULES), its art's sizes and colours (REND_VIEW, REND_ART) and its words. The runtime is rendhorn-moves.ts, the
// game's hooks rendhorn-hooks.ts, the Standard View art rendhorn-render.ts (Close View shows the same drawing on its card, as the
// Watcher's Swordsman does) and its capture scene capture-scene-rendhorn.ts.
import { BEAST_TELL_KINDS } from "./beast-tells.js?v=r1576-4ffd8866bdf4";
import { QUESTING_BEAST, QB_SEA } from "./questing-tables.js?v=r1576-4ffd8866bdf4";
import { hashSeed } from "./random.js?v=r1576-4ffd8866bdf4"; // the storm form's rolls (REND_STORM) (questing-tables.ts is a leaf module: questing-beast.ts imports world-beasts.ts, which imports this one)

export const REND_ID = "rendhorn"; // its world-beast id (WORLD_BEASTS key) and its pack kind: stable forever (saves hold it)
export const REND_KIND = REND_ID;
export const REND_NAME = "The Rendhorn"; // its one display name (Tim may rename it: every line below reads it)
export const isRendhorn = (e) => e?.kind === REND_KIND;
const mid = () => REND_NAME.replace(/^The /, "the "); // the name inside a sentence

// ---------------------------------------------------------------- its world-beast row (world-beasts.ts WORLD_BEASTS.rendhorn)
// The Questing Beast's numbers, read from its table (QUESTING_BEAST) when asked, never copied (getters: questing-beast.ts and this module
// import each other through world-beasts.ts, so nothing is read while the modules load). `health` and `damage` name the Questing Beast's
// own rules (game.ts setBeastHealth / setBeastDamage: tuneQuestingBeast), so its vitals are exactly the Questing Beast's at any build;
// the regional ramp and Beast Torment then apply to both alike (game.ts regionalScale). `chance` 0: it is never a pool member (its own
// roll: REND_SPAWN). It goes home to the ash lands on its wings, over everything.
export const REND_PROFILE = Object.freeze({
  kind: REND_KIND, get name() { return REND_NAME; }, chance: 0, health: "questingBeast", damage: "questingBeast",
  get minDepth() { return QUESTING_BEAST.minDepth; }, get cooldownSlain() { return QUESTING_BEAST.cooldownSlain; }, get cooldownEscaped() { return QUESTING_BEAST.cooldownEscaped; },
  get hitsToKill() { return QUESTING_BEAST.hitsToKill; }, get hpPerLevel() { return QUESTING_BEAST.hpPerLevel; }, get damageShare() { return QUESTING_BEAST.damageShare; },
  get speed() { return QUESTING_BEAST.speed; }, get attackGap() { return QUESTING_BEAST.attackGap; }, get staggerResistance() { return QUESTING_BEAST.staggerResistance; },
  get rewardMarks() { return QUESTING_BEAST.rewardMarks; }, get rewardPerLevel() { return QUESTING_BEAST.rewardPerLevel; },
  home: "firelands", retreatMoves: "through",
  get flee() { return `${REND_NAME} spreads its wings, drags its great blade out of the earth and beats away toward the ash lands.`; },
  get homeLine() { return `Out over the ash lands ${mid()} folds its wings and drops into the glow of a lava field. It is home.`; },
  get arrive() { return `Something is cutting the air here: a sound like cloth torn slowly, and a smell of hot iron. ${REND_NAME} is here, its great blade dragging behind it.`; },
  get slain() { return `${REND_NAME} drives its blade into the ground to stay standing, and cannot. It falls across it, and the rents it made close one by one.`; },
  get gone() { return `${REND_NAME} has torn enough out of this place. It cuts itself a door in the air and steps through.`; },
});

// ---------------------------------------------------------------- its spawn (world-beasts.ts worldBeastFor: its own roll, after the pool's)
// The Questing Beast's own rules, read from its tables: its chance (QUESTING_BEAST.chance × encounterChance), its depth, its sea rule
// (QB_SEA), its Aperture tier (world-beasts.ts BEAST_APERTURE.rendhorn: the Questing Beast's), the shared buffer between meetings, its
// cooldowns after a hunt ends and its wander (BEAST_WANDER, the Questing Beast's QB_WANDER after). Rolled separately (its own hash stream,
// `version` naming it) only on a section no pool beast claimed and the Questing Beast does not hold, so every pool claim any journey makes is
// the one it made before. A section it holds is never claimed by the Questing Beast (questing-beast.ts), so the two never share ground.
export const REND_SPAWN = Object.freeze({
  version: 1,
  get chance() { return QUESTING_BEAST.chance; }, get minDepth() { return QUESTING_BEAST.minDepth; },
  get seaNone() { return QB_SEA.none; }, get seaWatery() { return QB_SEA.watery; }, get wateryChance() { return QB_SEA.wateryChance; },
  resolution: 1000,
});
export const rendhornRollKey = (seed, cycle, rx, ry) => `${seed}:rendhorn:v${REND_SPAWN.version}:${cycle}:${rx}:${ry}`;

// ---------------------------------------------------------------- the numbers (every one here, for tuning after a phone try)
// Tiles, seconds and shares of the move's damage (its `damage` × its blow, the Questing Beast's). Wind-ups are the moves' (REND_ATTACKS),
// stretched by the world-beast pacing (monster-pack.ts packWindupScale).
export const REND = Object.freeze({
  version: 1,
  radius: .8, // its body radius for blows (tiles)
  // its prowl: tiles a second, radians a second it turns, the distance it closes to, how far it sees, the inset from the section's edge, a stride
  walk: Object.freeze({ speed: 2.3, turn: 4.2, standoff: 1.7, sight: 14, inset: 1.5, stride: 1.2 }),
  first: 1, // s before its first move once roused
  gap: .5, // s between one move and the next (the Questing Beast barely pauses)
  // 1. Backhand Rake (the Questing Beast's Rend): its free fist sweeps an arc `arc` radians wide, `reach` tiles out.
  rake: Object.freeze({ reach: 2.4, arc: 2.6, track: .7 }),
  // 2. Fist Flurry (its Claw Flurry): `punches` lunging punches `every` s apart, each `lunge` tiles forward into an arc `arc` wide, `reach`
  //    out; then it hops `hop` tiles back over `hopTime` s.
  flurry: Object.freeze({ punches: 4, every: .3, lunge: .45, reach: 2.2, arc: 2.3, hop: 2.4, hopTime: .35 }),
  // 3. Hammer Pounce (its Pounce): it springs onto the marked circle (at most `reach` tiles away; it follows her for `track` of the wind-up)
  //    over `air` s, `height` tiles high, and lands both fists within `r`.
  pounce: Object.freeze({ reach: 8, air: .55, height: 1.7, r: 1.5, track: .75 }),
  // 4. Blood Spiral (its Spiral Burst): it whirls, flinging two arms of blood-fire orbs from its fists, one pair every `every` s for `time`
  //    s, the arms turning `turn` radians a pair; each orb flies at `speed` for `life` s and strikes within `r`.
  spiral: Object.freeze({ time: 1.5, every: .12, turn: .5, speed: 4.6, life: 2.2, r: .38, spin: 9 }),
  // 5. Ground Wave (its Ground Wave): both fists into the ground; a wave runs out to `r` tiles over `time` s, its edge `band` deep. Jump it.
  wave: Object.freeze({ r: 7, time: 1.25, band: .55 }),
  // 6. Burning Charge (its Barrage Charge): it charges `dist` tiles at `speed` down the marked lane (`hit` either side), spitting a pair of
  //    blood-fire orbs sideways every `every` s; the lane follows her for `track` of the wind-up.
  barrage: Object.freeze({ dist: 9, speed: 11, hit: 1, every: .14, track: .65, orbSpeed: 3.4 }),
  // 7. Great Cleave: the greatsword cuts an arc `arc` wide, `reach` out (no closer than `inner`), forehand then backhand, the second cut's
  //    own mark laid as the first lands, `between` s after it.
  cleave: Object.freeze({ reach: 3.7, inner: .3, arc: 3.4, between: .62, sweep: .2, track: .7 }),
  // 8. Wake of Embers (the flying ground-slash): it lifts on its wings and flies `dist` tiles along the marked lane at `speed`, the blade
  //    dragged through the ground beside it (`hit` either side of its line), laying a burning lava wake: a patch every `every` tiles, each
  //    `r` round, burning `life` s (a burn of `burnShare` every `burnTick` s to one who stands in it; jumpable).
  flight: Object.freeze({ dist: 12, speed: 12, hit: 1.05, track: .7, rise: .9, every: .8, r: .72, life: 6, burnShare: .1, burnTick: .5 }),
  // 9. Sundering Slam (the overhead chop): the blade comes down on the marked spot `at` tiles ahead (within `r`); the ground erupts along a
  //    fissure `fissure` tiles on (`vents` vents, `half` either side), each vent a lava pool `pool` round that burns `life` s.
  overhead: Object.freeze({ at: 2.6 /* where the blade's point comes down (rendhorn-render.ts, the chop) */, r: 1.5, track: .8, fissure: 4.5, vents: 5, half: .75, eruptShare: .45, pool: .8, life: 7, burnShare: .12, burnTick: .5 }),
  // 10. The Rend (its signature). The wind-up: it cuts the air in front of it with the greatsword (the rent opens) and thrusts its free arm
  //     into it; under her a second rent opens, marked, following her for `track` of the wind-up, then holding. At its end a hand comes out
  //     of that rent: inside `r` she is caught (a dodge's guard slips it), the clutch a blow of `clutch` share, and held fast `hold` s. Each
  //     attack or dodge pressed takes `mash` s off what is left, never below `floor` (a hard mash: the others take .2 s a press). At `rip`
  //     s into the hold it rips its arm out of the rent, its fist wreathed in blood-flame; `charge` s later it rushes her (the lane marked
  //     from the rip, locked as it launches) at `speed` for at most `dist` tiles; within `hit` of her it punches: the blow (`punch` share)
  //     and an explosion out to `boom` (`boomShare`). Held, she cannot dodge it; freed, she can. It chooses the Rend only with her within
  //     `range` tiles (the move's range), where the rush can reach her.
  rend: Object.freeze({ r: 1.25, track: .72, clutch: .1, hold: 2.4, mash: .1, floor: .35, rip: .55, charge: .62 /* the rush's marks lead it by the tell floor */, speed: 15, dist: 9, hit: 1.1, punch: 1, boom: 1.9, boomShare: .35, knock: 2.2 }),
  // Its pools (bounded, made once on the creature: e.rhFx): its tells, the lava wake and pools, the blood-fire orbs, the bursts, one rent.
  caps: Object.freeze({ marks: BEAST_TELL_KINDS.rendhorn.cap, lava: 18, orbs: 24, bursts: 8 }),
  get text() { return REND_TEXT; },
});
const REND_TEXT = Object.freeze({
  get rend() { return `${REND_NAME} cuts the air open and thrusts its arm into the wound!`; },
  caught: "A hand comes up out of the ground and holds you fast!",
  get rip() { return `It tears its arm out of the rent, its fist burning with blood-flame!`; },
  freed: "You wrench free of the hand!",
  get flight() { return `${REND_NAME} lifts on its wings, its blade dragging fire through the ground.`; },
});

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` × its blow (the Questing Beast's). The Questing Beast's moves keep their own shares (monster-pack.ts qbRend 1, qbFlurry .8,
// qbPounce 1.15, qbSpiral .55, qbWave 1, qbBarrage 1.2); its sword's big hits are the Questing Beast's heaviest (its Barrage Charge), so
// two or three take a strong build; the wakes and pools chip; the Rend (its clutch and its punch) is the heaviest it has, very strong,
// never a kill on its own from full health (at the endgame's Torment the Questing Beast's own 1.2 takes about 72%: the Rend's 1.43 about 86%).
// `minWindup`: the shortest a move's paced wind-up may be (release 1565 held every Rendhorn wind-up to .62 s after its pacing; Tim,
// 2027-01-01: no monster's attacks change speed, so the Rendhorn keeps exactly the timing it shipped with; rendhorn-moves.ts windup).
export const REND_ATTACKS = Object.freeze({
  rhRake: { id: "rhRake", name: "Backhand Rake", range: [0, 2.5], cooldown: 1.6, windup: .4, minWindup: .62, recover: .25, damage: 1, tags: ["melee"], text: "A fast backhand sweep of its free fist across the marked arc. Roll through it or step back out of reach." },
  rhFlurry: { id: "rhFlurry", name: "Fist Flurry", range: [0, 3], cooldown: 3.4, windup: .4, minWindup: .62, recover: .2, damage: .8, tags: ["melee", "combo"], text: "Four lunging punches, each into its own marked arc, then a hop back out of reach. Keep rolling away, or behind it." },
  rhPounce: { id: "rhPounce", name: "Hammer Pounce", range: [2.5, 8], cooldown: 3.8, windup: .45, minWindup: .62, recover: .3, damage: 1.15, tags: ["leap"], text: "It springs into the air and comes down on the marked circle with both fists. Roll out of the circle." },
  rhSpiral: { id: "rhSpiral", name: "Blood Spiral", range: [0, 9], cooldown: 6.5, windup: .5, minWindup: .62, active: 1.5, recover: .3, damage: .55, tags: ["ranged", "orbs", "fire"], text: "It whirls, flinging two arms of blood-fire from its fists in a widening spiral. Find the gap between the arms." },
  rhWave: { id: "rhWave", name: "Ground Wave", range: [0, 7], cooldown: 5, windup: .55, minWindup: .62, recover: .3, damage: 1, jumpable: true, tags: ["ground"], text: "Both fists slam the ground: a wave rolls out across the marked ground. Jump it." },
  rhBarrage: { id: "rhBarrage", name: "Burning Charge", range: [2.5, 10], cooldown: 4.8, windup: .5, minWindup: .62, active: 1, recover: .35, damage: 1.2, tags: ["charge", "orbs", "fire"], text: "It charges down the marked lane, spitting blood-fire to either side. Get off the lane and clear of the fire." },
  rhCleave: { id: "rhCleave", name: "Great Cleave", range: [0, 3.8], cooldown: 3.6, windup: .7, minWindup: .62, recover: .45, damage: 1.15, big: true, tags: ["melee", "sword"], text: "It hauls the greatsword back and cuts a wide arc, then cuts back the other way. Each arc is marked before it lands: roll through, or get behind it." },
  rhFlight: { id: "rhFlight", name: "Wake of Embers", range: [2, 12], cooldown: 9, windup: .8, minWindup: .62, recover: .6, damage: 1.2, big: true, tags: ["charge", "fire", "sword"], text: "It lifts on its wings and flies down the marked lane, its blade tearing a burning wake through the ground that lingers. Get off the lane, then off the wake." },
  rhOverhead: { id: "rhOverhead", name: "Sundering Slam", range: [0, 4.2], cooldown: 6, windup: .85, minWindup: .62, recover: .7, damage: 1.2, big: true, tags: ["melee", "ground", "fire", "sword"], text: "It raises the greatsword overhead and brings it down on the marked spot; the ground erupts along the marked fissure and burns for a while. Roll out of both." },
  rhRend: { id: "rhRend", name: "The Rend", range: [0, 7], cooldown: 14, windup: 1, minWindup: .62, recover: .8, damage: 1.3, big: true, tags: ["grab", "fire"], text: "It cuts the air open and thrusts its arm through: a hand comes up out of a rent under you. Caught, mash hard to break free before it tears its arm out and rushes you with a burning fist. Dodge as the hand comes." },
});
export const REND_MOVES = Object.freeze(Object.keys(REND_ATTACKS));
// How often each is chosen among those ready (a weighted, hashed pick: no Math.random). Its sword most.
export const REND_WEIGHTS = Object.freeze({ rhRake: 3, rhFlurry: 3, rhPounce: 2, rhSpiral: 2, rhWave: 2, rhBarrage: 2, rhCleave: 4, rhFlight: 2, rhOverhead: 3, rhRend: 3 });

// ---------------------------------------------------------------- the storm form (Tim, 2027-01-02: "rebuild it to the Unreal design")
// The design is the Unreal session's "the Rendhorn's storm form" (docs/unreal-empowered-rendhorn.md on its branch), built as written: the
// same creature (kind `rendhorn`, the same world-beast row, vitals, bounty, codex kill, lore and Shatterstar), in the Questing Beast's
// scales (rendhorn-render.ts REND_INK_STORM), three of its sword moves bringing down red and black lightning instead. A different fight,
// not a harder one: every storm row copies the warning, recovery, cooldown, range, weight and damage of the move it replaces.
// Its flag: `e.rhStorm` on the creature, `storm: true` on its hunt (save.worldBeasts.rendhorn.active; additive at schema 14, normalised to
// a boolean by world-beasts.ts ensureWorldBeasts; absent means the normal form). How it appears (REND_STORM.arrives / fromQuesting /
// fromRendhorn; rendhorn-hooks.ts): 20% of meetings are already the storm form (its own hash after rendhornClaim: claims and pool picks do
// not move); the Questing Beast's 30% shift becomes the storm form 1 in 3; a normal Rendhorn's 30% shift becomes the storm form 1 in 3
// (else the Questing Beast); a storm Rendhorn's shift always becomes the Questing Beast. The Shatterstar's Rendhorn is always the normal one.
export const REND_STORM_ATTACKS = Object.freeze({
  rhSkyfall: { id: "rhSkyfall", name: "Skyfall", storm: true, range: [0, 4.2], cooldown: 6, windup: .85, minWindup: .62, recover: .7, damage: 1.2, big: true, tags: ["melee", "ground", "lightning", "sword"], text: "It raises the greatsword straight to the sky and drives it into the ground: red and black lightning comes down on the marked circle. Sometimes one great bolt; sometimes three, each marked as the one before lands. Roll out of each." },
  rhStormSlash: { id: "rhStormSlash", name: "Storm Slash", storm: true, range: [0, 3.8], cooldown: 3.6, windup: .7, minWindup: .62, recover: .45, damage: 1.15, big: true, tags: ["melee", "sword", "lightning"], text: "The Great Cleave's cut, then the blade rips upward and the lightning goes on without it: four rows of bolts open out in a fan toward you, each marked. One roll through clears it." },
  rhBlackRain: { id: "rhBlackRain", name: "Black Rain", storm: true, range: [2, 12], cooldown: 9, windup: .8, minWindup: .62, recover: .6, damage: 1.2, big: true, tags: ["ranged", "lightning", "zone"], text: "It lifts on its wings, holds the blade to the sky and hangs there while the lightning falls in volleys: one on you and six round you, each marked. Walk out between the circles; the last volleys fall as it lands." },
});
// Its kit: the normal ten, the three replaced in their places (rhOverhead -> rhSkyfall, rhCleave -> rhStormSlash, rhFlight -> rhBlackRain),
// each at the weight of the move it replaces.
export const REND_STORM_REPLACES = Object.freeze({ rhOverhead: "rhSkyfall", rhCleave: "rhStormSlash", rhFlight: "rhBlackRain" });
export const REND_STORM_MOVES = Object.freeze(REND_MOVES.map((id) => REND_STORM_REPLACES[id] || id));
export const REND_STORM_WEIGHTS = Object.freeze(Object.fromEntries(REND_MOVES.map((id) => [REND_STORM_REPLACES[id] || id, REND_WEIGHTS[id]])));
// The design's numbers, exactly (its section 2). Every bolt strikes within its mark's `r` plus the usual PAD (.3, rendhorn-moves.ts);
// `share` is a share of the move's damage (.45 and .12 are the Sundering Slam's own eruption and burning-ground shares).
// - skyfall: one bolt (`single`: a great mark on her, no farther than `reach` from him, following her for `track` of the warning, then
//   holding) or, on a hashed pick under `triple.chance`, three (`triple`: the first lands as the warning ends; the second and third are
//   each marked as the one before lands and land `every` s later; each mark follows her for its first `track`, at most `triple.reach` from
//   him). `erupt`: s from the last strike to its recovery, as the Slam's eruption. No lava, no fissure.
// - slash: the Great Cleave's first cut unchanged; as its sweep ends, `rows` rows of marks open in a fan aimed at her (row k `rows[k]`
//   tiles out, `bolts[k]` bolts `angle[k]` degrees apart); the first row lands when the second cut did (REND.cleave.between later), each
//   further row `rowEvery` s after the one before. One slash hits once at most.
// - rain: he lifts `rise` tiles, the blade to the sky, and hangs `active` s, then recovers. `volleys` volleys, the first as the warning
//   ends, then `every` s apart; each is one mark on her and `around` round it `spacing` tiles out (turned by a hash), shown `lead` s ahead,
//   never following. The first bolt of a rain to hit does `first`, later ones `share`. No lava.
// - arrives, fromQuesting, fromRendhorn: how it appears (section 4; rendhorn-hooks.ts).
export const REND_STORM = Object.freeze({
  version: 1,
  skyfall: Object.freeze({ reach: 2.8, erupt: .45, // s before its recovery, as the Slam's eruption
    single: Object.freeze({ r: 1.5, track: .55, share: 1 }),
    triple: Object.freeze({ chance: .4, r: 1, every: .9, track: .5, reach: 3.4, share: .45 }) }),
  slash: Object.freeze({ rows: Object.freeze([1.7, 3.3, 4.9, 6.5]), bolts: Object.freeze([3, 3, 4, 4]), angle: Object.freeze([50, 42, 42, 36]) /* degrees between bolts of a row */, r: .85, rowEvery: .16, share: 1 }),
  rain: Object.freeze({ volleys: 4, every: .8, lead: .85, around: 6, spacing: 2.6, r: .8, first: .45, share: .12, active: 1.2, rise: .9 }),
  arrives: .2, fromQuesting: 1 / 3, fromRendhorn: 1 / 3,
});
// What the design leaves to the build (not its rules): the hash resolution, the bounded pools and the look's timings and limits.
// caps: `strikes` bolts marked and falling (the tell pool's own cap: BEAST_TELL_KINDS.rendhorn.cap), `bolts` drawn (lit, then a scorch),
// `groups` the moves whose hits are counted together (a slash's one hit, a rain's first share). look: `lit` s a bolt is lit (reduced
// motion: `quietLit`, a still line), its scorch `scorch` s; at most `maxLit` lit at once; `lights` washes at once and `sparks` a scorch
// (phone, then PC: at most lights × 1 and bolts × sparks: 20 × 3 = 60 on a phone, 20 × 15 = 300 on a PC); side branches on a PC only.
export const REND_STORM_FX = Object.freeze({
  resolution: 1000,
  caps: Object.freeze({ get strikes() { return BEAST_TELL_KINDS.rendhorn.cap; }, bolts: 20, groups: 4 }),
  look: Object.freeze({ lit: .12, quietLit: .45, scorch: 1.4, maxLit: 7, lights: Object.freeze({ phone: 1, pc: 4 }), sparks: Object.freeze({ phone: 3, pc: 15 }), branches: Object.freeze({ phone: false, pc: true }) }),
  get text() { return STORM_TEXT; },
});
const STORM_TEXT = Object.freeze({
  title: "THE STORM BREAKS",
  get banner() { return `${REND_NAME} takes its storm form!`; },
  get fromRend() { return `${REND_NAME}'s red hide splits along its glowing cracks and falls away: dark scales underneath, and red and black lightning crawling on its blade.`; },
  get fromQuest() { return `The Questing Beast's hide splits along every seam, and something heavier stands up out of it: ${mid()} in its storm form, at full strength.`; },
  get rain() { return `${REND_NAME} hangs on its wings, its blade to the sky: black rain is coming.`; },
});
export const isRendStorm = (e) => isRendhorn(e) && !!e.rhStorm && !e.rendAlly;
// The design's hash keys (section 4): a meeting `<seed>:rend-storm:v1:<cycle>:<rx>:<ry>`; a shift beastShiftRollKey(...) + ":storm".
export const rendStormMeetKey = (seed, cycle, rx, ry) => `${seed}:rend-storm:v${REND_STORM.version}:${cycle}:${rx}:${ry}`;
export const rendStormRoll = (key) => (hashSeed(key) % REND_STORM_FX.resolution) / REND_STORM_FX.resolution;
export const rendStormMeets = (seed, cycle, rx, ry) => rendStormRoll(rendStormMeetKey(seed, cycle, rx, ry)) < REND_STORM.arrives;
// A new hunt of it on (rx, ry) (world-beasts.ts worldBeastFor, after rendhornClaim claimed it): the storm form on its own roll (written
// only when it is).
export function rendhornHunt(seed, cycle, rx, ry) { const h = { rx, ry, tries: 0 }; if (rendStormMeets(seed, cycle, rx, ry)) h.storm = true; return h; }

// ---------------------------------------------------------------- dormant: potential moves for a tempered or arch-tempered Rendhorn
// Dormant: potential moves for a tempered or arch-tempered Rendhorn (Tim 2027-01-02), not used by any form yet. The four lightning moves
// built before the storm form was designed (Red Bolt, Bolt Volley, Red Storm, Thunder Cleave): their rows, numbers, tells and code are
// kept (rendhorn-moves.ts START/RUN rhBolt, rhVolley, rhStorm, rhThunder), but no kit holds them (REND_MOVES, REND_STORM_MOVES), so nothing
// chooses them; only a direct call (startRendhornMove) plays one. Shares in line with its fists and sword: the bolt as the rake, the volley
// as the flurry, the storm's bolts as the spiral's orbs (chip), the Thunder Cleave's cut as the Great Cleave, each wave a little under it.
export const REND_TEMPERED_MOVES = Object.freeze({
  rhBolt: { id: "rhBolt", name: "Red Bolt", dormant: true, range: [1.5, 11], cooldown: 3.4, windup: .55, minWindup: .62, recover: .35, damage: 1, tags: ["ranged", "lightning"], text: "It throws its free fist at the sky: a bolt of red and black lightning comes down on the marked circle under you. The mark follows you, then holds: roll out of it." },
  rhVolley: { id: "rhVolley", name: "Bolt Volley", dormant: true, range: [0, 10], cooldown: 5.5, windup: .65, minWindup: .62, recover: .4, damage: .9, tags: ["ranged", "lightning"], text: "Several bolts at once: one on you and a ring of them round you, each marked. Find the gap between the circles." },
  rhStorm: { id: "rhStorm", name: "Red Storm", dormant: true, range: [0, 12], cooldown: 11, windup: .8, minWindup: .62, active: 2.6, recover: .5, damage: .55, tags: ["ranged", "lightning", "zone"], text: "It calls the storm down over the marked ground: bolt after bolt falls, each on its own marked circle, some of them on you. Keep moving through the gaps, or get out from under it." },
  rhThunder: { id: "rhThunder", name: "Thunder Cleave", dormant: true, range: [0, 8.5], cooldown: 7, windup: .75, minWindup: .62, recover: .55, damage: 1.15, big: true, tags: ["melee", "sword", "lightning"], text: "It cuts a wide arc with the greatsword and the cut goes on without it: waves of bolts strike out beyond the blade, each wider and farther than the last, every one marked. Roll through the cut and between the waves, or get behind it." },
});
// Their numbers (dormant, as REND_TEMPERED_MOVES).
// Red Bolt: one bolt on the circle `r` under her (it follows her for `track` of the wind-up, then holds).
// Bolt Volley: `n` bolts at once, each `r` round: one on her, the rest round her between `ring[0]` and `ring[1]` tiles out (hashed angles);
// it follows her for `track` of the wind-up. One blow at most.
// Red Storm: over the marked ground (`area` tiles round where she stood), `bolts` bolts one every `every` s, each marked `lead` s before it
// falls within `r`; every `aim`th falls where she is as it is marked. Each is its own blow (chip).
// Thunder Cleave: the cut (the Great Cleave's arc: `reach`, `inner`, `arc`), then `waves` bands of bolts out from it: wave k from
// reach + gap + k × (depth + gap), `depth` deep, `widen` radians wider each side than the one before, `between` s after the one before,
// each a blow of `waveShare`; every band is marked from the start, its lead its own.
export const REND_TEMPERED = Object.freeze({
  version: 1,
  bolt: Object.freeze({ r: 1.05, track: .7 }),
  volley: Object.freeze({ n: 6, r: .85, ring: Object.freeze([1.75, 2.6]), track: .6 }),
  storm: Object.freeze({ area: 4.2, bolts: 12, every: .16, lead: .62, r: .9, aim: 3 }),
  thunder: Object.freeze({ reach: 3.7, inner: .3, arc: 3.0, waves: 3, gap: .35, depth: 1.3, widen: .22, between: .3, waveShare: .8, track: .7, bolts: 3 }),
});
// Every Rendhorn row, whichever form or kit (monster-pack.ts ATTACK_MODULES spreads REND_ATTACKS, REND_STORM_ATTACKS and REND_TEMPERED_MOVES).
export const rendAttack = (id) => REND_ATTACKS[id] || REND_STORM_ATTACKS[id] || REND_TEMPERED_MOVES[id];

// ---------------------------------------------------------------- its art's sizes and colours (rendhorn-render.ts)
// `height` tiles to the top of its shoulders standing (the Stalker stands about 1.3 at its back, the Questing Beast about 2.4 with its
// head up); drawn at `lift` of a tile per tile up, as every walking beast; `sword` the blade's length (taller than the beast), `wing` the
// span of one wing spread.
export const REND_VIEW = Object.freeze({ height: 2.05, lift: .8, sword: 2.7, blade: .36, wing: 1.9, scale: 1 });
// An original palette (the capture scene's ramp): near-black fur warmed with oxblood, a bare chest of dark slate-red skin, bone horns and
// hooves, iron for the blade, ember eyes; blood-flame crimson for the Rend; the lava's orange.
export const REND_ART = Object.freeze({
  ink: "#070506",
  fur: Object.freeze(["#43302c", "#2a1b1b", "#170e11", "#0a0608"]), // lit to deep
  skin: Object.freeze(["#7c5048", "#58342f", "#3b2124", "#211214"]), // the bare chest and forearms
  furLit: "#74402e", skinLit: "#a8705c", wingLit0: "#8e3a2a", // the lava's warm light on the edges that face it
  rim: "#ff6a3a", rimSoft: "rgba(255,106,58,.55)",
  horn: Object.freeze(["#efe4cc", "#c9b896", "#8f7b5c", "#4e3f2c"]), hoof: "#2a2220",
  wing: Object.freeze(["#6e2c24", "#4a1b1a", "#260d0f"]), wingLit: "rgba(255,90,60,.35)",
  iron: Object.freeze(["#8a8e96", "#55585f", "#33353a", "#16171a"]), edge: "#c7cbd2", grip: "#5b3a22",
  eye: "#ffb347", eyeCore: "#fff1c4",
  blood: "#d8142c", bloodCore: "#ffd0c0", bloodGlow: "rgba(216,20,44,.45)",
  lava: "#ff6a1e", lavaCore: "#ffd27a", lavaCrust: "#3a1408", rent: "#ff2a4a", rentCore: "#ffe4ea", rentVoid: "#12020a",
});

// ---------------------------------------------------------------- its words (bestiary-lore.ts reads them; the narrative bible's voice)
export const REND_LORE = Object.freeze({
  met: "A brute that walks on goat's legs under a pair of torn wings, horns swept out like a held breath, a blade of black iron dragging behind it that is taller than it is. Where it has been, the air is cut, and the cuts take a long time to close.",
  deeper: "It does not chase. It opens the air in front of it and reaches through, and what it reaches for is already in its hand. Hunters who lived say the hand was cold, and the fist that came after it was not.",
  deepest: "The Questing Beast and the Rendhorn are two pages of one book, and the Corridor has kept them both. Neither page says whether it took up violence or was taken by it; only that it has never set it down.", // the last line (Tim 2027-01-01, chosen)
  // the storm form, once she has met it (bestiary-lore.ts LORE_NOTES; save.codex.rendStorm)
  storm: "Some hunters have seen it stand up in the other beast's skin, dark as a storm over ash, the cracks in it lit red. Then it does not reach for you; it calls down on you, and the sky answers in red and black.",
});
export const REND_EPITHET = "The Hand Through the Wound";

// ---------------------------------------------------------------- the shift between the two beasts (Tim, 2026-12-31) (rendhorn-hooks.ts)
// "If you get the questing beast to 50% health, [it] will transform into the Red Horn. And vice versa ... at most twice per fight" (Tim,
// 2026-12-31): brought to `at` of its health, a hunt's Questing Beast or Rendhorn may become the other at the other's own full health.
// Each form-instance asks once, when it first falls to `at` (its hunt remembers it asked: `shiftAsked`), with its own hashed roll under
// `chance` (beastShiftRollKey: the journey's seed, the form it shifts from, that form's hunt cycle, the section and the fight's shift
// count so far; no Math.random). The count rides from hunt to hunt (`shifts`); `perFight` caps it: two shifts, so a fight may run Questing
// Beast -> Rendhorn -> Questing Beast and end in the form it began in, each new form at full health; after the second, nothing asks. A
// blow that takes it from above `at` straight to nothing fells it: no shift (a dead beast never asks). Only the hunt's own beast on its
// own open-world section shifts (never a domain's, a rite's, a lair's, a passer's, a retreat's or a copy), and only while the other form
// is free (no hunt of its own anywhere: a form the fight already left has none).
// The shift: the old form cracks (`crack` of `time`), bursts (to `burst`) and the new one rises in its place (to 1), untargetable all the
// while; as it stands the ground round it heaves: a ring `ring.r` tiles out (marked from the start: beast-tells.ts BEAST_TELL_KINDS
// .rendhorn.shift) throws her `ring.knock` tiles and lands a blow of `ring.share` of its own (a dodge or a jump slips it); `after` s
// later it acts. The old form's hunt ends as if it were beaten (its cycle, its slain cooldown, `shiftedAway` + 1; no bounty, no kill
// counted), the new one's hunt begins on the same ground, engaged now, its window its own; the one kill, its one bounty and its scene
// are the form that finally falls.
export const BEAST_SHIFT = Object.freeze({
  version: 1,
  at: .5, chance: .3, perFight: 2, resolution: 1000,
  // Tim, 2027-01-01: "in one hit it has to be more than fifty percent": a blow that carries it below `at` and by itself took MORE than
  // this share of its max health (100% to 48%, not 90% to 40%) asks no roll; that form-instance never shifts (rendhorn-hooks.ts).
  skipBlow: .5,
  time: 1.4, crack: .42, burst: .58, after: .35,
  ring: Object.freeze({ r: 3.4, share: .3, knock: 2.6 }),
  forms: Object.freeze({ questingBeast: REND_KIND, [REND_KIND]: "questingBeast" }),
  names: Object.freeze({ questingBeast: "The Questing Beast", get [REND_KIND]() { return REND_NAME; } }),
  get text() { return SHIFT_TEXT; },
});
const SHIFT_TEXT = Object.freeze({
  title: "THE BEAST CHANGES",
  banner: (from, to) => `${BEAST_SHIFT.names[from]} becomes ${BEAST_SHIFT.names[to].replace(/^The /, "the ")}!`,
  get toRend() { return `The Questing Beast's hide splits along every seam, and something heavier stands up out of it: ${mid()}, at full strength.`; },
  get toQuest() { return `${REND_NAME}'s hide cracks like cooling iron and falls away in burning plates: the Questing Beast tears free of it, at full strength.`; },
});
// `shift`: the shifts this fight has had before this roll; the first roll's key is unchanged, the later ones' carry `:s<n>`.
export const beastShiftRollKey = (seed, from, cycle, rx, ry, shift = 0) => `${seed}:beast-shift:v${BEAST_SHIFT.version}:${from}:${cycle}:${rx}:${ry}${shift > 0 ? `:s${shift}` : ""}`;
// The forms a fight has taken, in order, the one it began as first (a hunt's `forms`, written at each shift, additive at schema 14). A
// hunt saved before `forms` was kept is read back from its count and its form: the two forms alternate, so the count and the last form
// give the whole sequence. Bounded: never more than BEAST_SHIFT.perFight + 1 forms.
// The storm form (REND_STORM) adds the one shift between the same kind: a normal Rendhorn becoming the storm Rendhorn. So a kept `forms`
// is consistent when each step is to the other kind, or is a Rendhorn after a Rendhorn whose later hunt was the storm form (its own
// `storm`, or the hunt's `formsStorm`, written at each shift) and whose earlier one was not (the storm form only ever becomes the
// Questing Beast). A fight of Questing Beast -> Rendhorn -> storm Rendhorn reads back as itself, never as Rendhorn, Questing Beast,
// Rendhorn (which would earn the Shatterstar by mistake).
const stormAt = (a, n, i) => { const k = a?.formsStorm, kept = Array.isArray(k) && k.length === n + 1 && k[i] === true; return i === n ? a?.storm === true || kept : kept; };
export function beastShiftForms(a, form) {
  const n = Math.min(BEAST_SHIFT.perFight, Math.max(0, Math.floor(Number(a?.shifts) || 0))), kept = Array.isArray(a?.forms) ? a.forms : null;
  const step = (i) => BEAST_SHIFT.forms[kept[i - 1]] === kept[i] || (kept[i - 1] === REND_KIND && kept[i] === REND_KIND && stormAt(a, n, i) && !stormAt(a, n, i - 1));
  if (kept && kept.length === n + 1 && kept[n] === form && kept.every((f, i) => (f === REND_KIND || f === "questingBeast") && (i === 0 || step(i)))) return kept.slice(); // kept whole and consistent
  const out = [form]; for (let k = 0; k < n; k++) out.unshift(BEAST_SHIFT.forms[out[0]]); return out;
}
// Which of a fight's forms (`forms`, as beastShiftForms reads them) were the storm Rendhorn, in their order (a hunt's `formsStorm`, written
// at each shift, additive at schema 14): kept when whole and consistent (true only on a Rendhorn, the last one its hunt's own `storm`),
// else read back as none but this hunt's own.
export function beastShiftStorms(a, forms) {
  const kept = a?.formsStorm, n = forms.length, last = n > 0 && forms[n - 1] === REND_KIND && a?.storm === true;
  if (Array.isArray(kept) && kept.length === n && kept.every((v, i) => typeof v === "boolean" && (!v || forms[i] === REND_KIND)) && (n === 0 || kept[n - 1] === last)) return kept.slice();
  const out = new Array(n).fill(false); if (last) out[n - 1] = true; return out;
}
