// Thunderbelly, the bombardier whale (Tim, 2026-12-18): "a big whale that is a blimp... it flies around and does damage... mainly a
// bomber... the bay opens to release rockets... large rockets, small rockets, big salvos, small salvos, single rockets, homing rockets...
// two repeating guns on its end... a huge bomb that just falls from the sky and makes a mushroom cloud". A long ribbed airship hull that
// is also a whale: stitched, sun-bleached gores radiating from its nose over its back, slate hide and a grooved cream belly below, a
// heavy-lidded wary eyes, an airship's cross of tail fins behind a big fan; no mouth (Tim: the bay is the nearest thing to one, how it eats stays a mystery). Clean, slick
// fittings: a gondola keel and bomb bay faired into its belly, rocket racks, ducted fans on its flippers, two gun sponsons on its flanks
// for its strafing runs. Bombastic and a little scary, a little whimsical, in the spirit of old adventure-novel
// airships. An original design: no borrowed names, art or livery.
//
// Power (Tim): "about the same strength as the three Foundry Bailiffs combined", an attainable ascension-class creature, NOT a world boss
// in strength, but about as rare as one: it joins the world-beast pool (world-beasts.ts WORLD_BEASTS.skyWhale, `chance` 0 like the
// Machine Queen's, so every section's total is unchanged; its claim, roaming, retreat, pursuit across sections and kept wounds are the
// pool's own, on any overworld section, explored or not; never in dungeons, towns or interiors). Its health and blows are shares of the
// Stalker's (game.ts stalkerBaseVitals), as each Bailiff's are. Its health is the Stalker's, as the three Bailiffs' bodies together
// hold (Tim, 2026-12-19: "make them the health of the stalker"; 2.2 Stalkers before), well under the Questing Beast's, and it makes
// up in reach (high, only shots and spells touch it). Measured in the headless duel (tests/sky-whale.test.ts power): it deals about
// three quarters of the trio's damage a second; a melee-only build fells it in about 1.1 to 1.8 times the trio's time, a ranged one sooner.
//
// Airborne: cruising it is out of reach of melee (game.ts bodyReach, pickMeleeTarget: `skyHigh`); shots, thrown tools and spells reach
// it. It comes within reach when it swoops low (its Belly Sweep and the low pass after it) and when a gasbag panel bursts and it sags
// low, listing, for several seconds (each `panels.at` share of its health lost). Every blow it deals is telegraphed and dodgeable.
//
// This module is data and pure helpers (it imports random.ts only): the numbers (SKY_WHALE), its moves (SKY_WHALE_ATTACKS, spread into
// monster-pack.ts ATTACK_MODULES for their names, text and tags), its world-beast row (SKY_WHALE_PROFILE), its power (SKY_WHALE_POWER),
// the pairings with the octopus (SKY_SEA_PAIRING, one table for both, rolled once a hunt; wired in sky-whale-hooks.ts) and its salvage. The runtime is
// sky-whale-moves.ts, the game hooks sky-whale-hooks.ts, the shared pose sky-whale-rig.ts, the art sky-whale-render.ts and
// close-view-beast-sky-whale.ts.
import { hashSeed } from "./random.js?v=r1575-9a6e37b212ca";
import { BEAST_TELL_KINDS } from "./beast-tells.js?v=r1575-9a6e37b212ca"; // its tell pool's size (beast tells stage 2)

export const SKY_WHALE_KIND = "skyWhale";
export const SKY_WHALE_ID = "skyWhale"; // its world-beast id (WORLD_BEASTS key)
export const isSkyWhale = (e) => e?.kind === SKY_WHALE_KIND;
export const SKY_WHALE_NAME = "Thunderbelly";

// ---------------------------------------------------------------- the power (Tim: "about the three robot bruisers combined")
// `hpShare` and `damageShare` of the Stalker's base vitals (its blow is the Stalker's; each move's multiple is in SKY_WHALE_ATTACKS) (game.ts stalkerBaseVitals, before its regional ramp; the ramp and Beast
// Torment then apply as for every world beast, game.ts regionalScale). Every blow is also capped at `caps[id]` of a PAR build's toughness
// at her stat points (stages.ts beastThreatReference; the Swat Relay's rule): better armour takes less, never more than the cap after her
// guard. Rival hits (another beast's) take at most `rival.maxShare` of its health a blow and never below `rival.floor` of it.
export const SKY_WHALE_POWER = Object.freeze({
  hpShare: 1, damageShare: 1, // health: the Stalker's (Tim, 2026-12-19; 2.2 before)
  caps: Object.freeze({ whaleGuns: .09, whaleSalvo: .2, whaleBarrage: .17, whaleHeavy: .34, whaleHoming: .22, whaleBombRun: .26, whaleGreatBomb: .38, whaleSwoop: .3, whaleFlukeSlam: .28 }),
  // The caps climb with Beast Torment's tier past ring 100 (as every beast's blows do), but no single blow ever takes more than `ceiling`
  // of a par build's toughness: at the far rings its Great Bomb lands as hard as the Stalker's heaviest, never past it.
  ceiling: .92,
  rival: Object.freeze({ maxShare: .05, floor: .1 }),
  // Low or sagging, its belly and torn gasbag are exposed: every blow it takes is `exposed` times as heavy (game.ts damage paths read it
  // through hit-cast-passives.ts vulnScale, e.whaleTaken). The melee build's windows are short; they count for more.
  exposed: 1.8,
});

// ---------------------------------------------------------------- its world-beast row (world-beasts.ts WORLD_BEASTS.skyWhale)
// `chance` 0: it adds nothing to a section's claim total (encounter pacing's bound untouched) and is picked as often as any other free
// beast where it is eligible (the pool). `health` / `damage` name game.js?v=r1575-9a6e37b212ca's rules (setBeastHealth): the Stalker's shares above, so the
// row's hitsToKill / hpPerLevel / damageShare are only the pool's bookkeeping. It flies home over everything to the open sea.
export const SKY_WHALE_PROFILE = Object.freeze({
  kind: SKY_WHALE_KIND, name: SKY_WHALE_NAME, chance: 0, minDepth: 6, cooldownSlain: 28, cooldownEscaped: 30,
  hitsToKill: 60, hpPerLevel: 28, damageShare: .2, speed: 1, attackGap: .3, staggerResistance: 1, rewardMarks: 150, rewardPerLevel: 14,
  health: "skyWhale", damage: "skyWhale",
  home: "water", retreatMoves: "through",
  flee: "Thunderbelly vents a long sigh from its blowhole, turns its great head away and climbs toward the sea, its fans thrumming.",
  homeLine: "Thunderbelly sinks into the cloud bank over the open sea, and the last you see of it is the slow turn of its tail fan.",
  arrive: "A shadow the size of a house slides over the ground, and something overhead creaks like rigging. A whale is swimming through the sky, its belly hung with fittings. Thunderbelly is here.",
  slain: "Thunderbelly's last panel tears; it groans, lists, and comes down slowly, like a ship settling into the sea.",
  gone: "Thunderbelly has bombed you enough, and rises into the clouds. In time it will cruise somewhere else.",
});
export const SKY_WHALE_APERTURE = 5; // its Aperture tier (world-beasts.ts BEAST_APERTURE): the Lightning Giant's

// ---------------------------------------------------------------- the numbers
export const SKY_WHALE = Object.freeze({
  version: 1,
  radius: 1.25, // its body radius for hits (tiles): the hull is long; shots meet it about its shadow
  length: 6.45, // nose to fluke tip (tiles), the art's measure
  gunMount: Object.freeze({ back: .55, side: 1.0 }), // the gun sponsons (ground offsets from its centre: behind, either side; the art's WHALE_MARKS.gun)
  // altitude (tiles up): cruising, low (a swoop's pass and the linger after it), sagging; above `reach` it is out of melee's reach
  alt: Object.freeze({ cruise: 3.2, low: 1, sag: .55, reach: 1.7, rate: 2.2, dive: 6 }),
  // flight: tiles a second (cruising, low), turn (radians a second; the bank follows the turn), its standoff ring round its target,
  // the ring it circles at home before it notices her, how far it sees, and the bank's most (radians)
  fly: Object.freeze({ speed: 2.3, low: 1.5, slow: .55, turn: .95, standoff: 5.4, home: 5, sight: 11, bank: .5, inset: 1.6, size: 32 }),
  first: 1.6, // s before its first move once roused
  gap: .55, // s between moves (its row's attackGap is the pool's)
  // its gasbag panels: one bursts at each share of its health lost; it sags low, listing (`sink` s down, `hold` s low, `climb` s up),
  // within reach of every blow; low (sagging, or lingering after a swoop) it uses only its `lowMoves`
  panels: Object.freeze({ at: Object.freeze([.75, .5, .25]), sink: .9, hold: 3.8, climb: 1.3 }),
  // the bay (the art's doors): open over `open` s, shut over `shut` s
  bay: Object.freeze({ open: .55, shut: .5 }),
  lowMoves: Object.freeze(["whaleGuns", "whaleFlukeSlam", "whaleSalvo", "whaleHoming"]),
  // Strafing Run (Tim, 2026-12-18: "like a helicopter strafing you in a film, the ground erupting at your feet, faster than you run").
  // Through the wind-up (the tell, its attack's windup) a lane `width` either side is marked on the ground along a line through her,
  // from `before` tiles on the whale's side of her to `after` beyond; then the two flank guns rake it: the line of impacts races along
  // it at `speed` tiles a second (six times her walk: outrunning it fails, stepping or rolling off the lane sideways clears it), a
  // round `every` s from both guns side by side, each landing `flight` s after it leaves, `spread` apart across the lane, `r` round, scattered
  // `kick` along it; each kicks up dirt where it lands. Each round is a blow under the per-blow cap (SKY_WHALE_POWER.caps.guns).
  guns: Object.freeze({ before: 5.5, after: 4.5, speed: 14.5, every: .032, flight: .1, r: .42, spread: .38, kick: .14, width: .72,
    // the crossing pass (Tim, 2026-12-19): after the first, `passes` in all; each further lane marked through where she is then, turned
    // `turn` radians (to a hashed side), after a `retell` s tell
    passes: 2, turn: 1.15, retell: .62 }),
  // The steam valve on its crown (Tim, 2026-12-19): it puffs now and then (the art's own rhythm, WHALE_VENT in sky-whale-render.ts); a
  // charge opens it to `charge` (the Belly Sweep: a tall geyser), the Bomb Run to `run`, the Hushfall's wind-up to `hush`; it closes at
  // `fade` a second.
  vent: Object.freeze({ charge: 1, run: .55, hush: .7, fade: 1.4 }),
  // Rocket Salvo: `count` small rockets from the bay, each on its own ring marked from the launch, landing `stagger` s apart after
  // `flight` s; the first on her, the rest round her between `near` and `far` tiles.
  salvo: Object.freeze({ count: 6, flight: 1.05, stagger: .12, r: .95, near: 1.5, far: 2.7 }),
  // Grand Salvo: a carpet of `count` small rockets marching along a line through her (across the whale's heading), `step` apart.
  barrage: Object.freeze({ count: 12, flight: 1.1, stagger: .085, r: .85, step: .78, side: .55 }),
  // Heavy Rocket: one large rocket on a ring marked on her, a small cloud where it lands.
  heavy: Object.freeze({ flight: 1.5, r: 2.05, cloud: 2.6 }),
  // Homing Rockets: `count` rockets lock on with `chirps` chirps over the wind-up, launch `stagger` apart, then fly at `speed` turning at
  // most `turn` radians a second (a sidestep at the last beat beats them), `arm` s before they may burst, within `prox` of her, `r`
  // round; each lives `life` s and bursts where it is when it runs out.
  homing: Object.freeze({ count: 3, chirps: 3, stagger: .22, speed: 6.2, turn: 1.45, life: 3.4, arm: .35, prox: .55, r: .95 }),
  // Bomb Run: it lines up on her and flies over her dropping `count` bombs `spacing` apart on rings marked ahead, each falling `fall` s.
  bombRun: Object.freeze({ count: 5, spacing: 1.35, fall: .8, r: 1.15, speed: 4.2 }),
  // The Great Bomb (the Hushfall): a long, unmistakable tell (the wind-up): the bay yawns wide, the bomb is lowered on its cradle, a
  // huge ring is marked where she stood and an inner ring fills it; the whale slows over it; then the bomb falls `fall` s (a drogue
  // flutters), bursts `r` round and raises a mushroom cloud that rolls up and lingers `cloud` s (harmless smoke).
  greatBomb: Object.freeze({ fall: 1.35, r: 4.4, cloud: 6, first: 14, cradle: .9 }),
  // Belly Sweep: it dips its nose and swoops low along a marked lane (`width` either side), `speed` tiles a second, `over` tiles past
  // her; then it lingers low `linger` s (circling slowly, guns only: within reach of melee) and climbs.
  // Every `every` moves high it swoops (Tim's design: the melee build's window comes round on a rhythm, about a third of the fight).
  swoop: Object.freeze({ width: 1.25, speed: 8.5, over: 3, linger: 4.8, climb: 1.3, every: 3, ring: 2.3 }),
  // Tail Slam (only while it is low): its cross of tail fins comes down on a marked ring behind it.
  slam: Object.freeze({ back: 2.4, r: 1.7 }),
  // the mushroom clouds (presentation): at most `clouds` at once
  cloud: Object.freeze({ rise: 1.4 }),
  text: Object.freeze({
    panel: "A gasbag panel tears with a bang! Thunderbelly lists and sags low.",
    climb: "Thunderbelly rights itself and climbs again.",
    bomb: "The bay yawns wide and something enormous is lowered on its cradle. Get out from under it!",
    swoop: "Thunderbelly dips its nose and dives.",
    hatch: "Thunderbelly's bay doors swing open.",
    called: "A shadow slides over the ground: something answered the call.",
  }),
});

// ---------------------------------------------------------------- the moves (spread into monster-pack.ts ATTACK_MODULES)
// `damage` × its damage (then capped, SKY_WHALE_POWER.caps). `big` marks the heavy hits. `low`: started only while it cruises (not
// while it sags or lingers low). The whale's own frame runs every move (sky-whale-moves.ts), never the shared pack brain.
export const SKY_WHALE_ATTACKS = Object.freeze({
  whaleGuns: { id: "whaleGuns", name: "Strafing Run", range: [0, 12], cooldown: 3.6, windup: .8, active: 2.4, recover: .4, damage: 0.48, tags: ["ranged"], text: "Its flank guns swing round and a lane is marked on the ground through you; then a line of bullets races down it faster than you can run. Step or roll off the lane sideways: it turns and crosses back over you once more." },
  whaleSalvo: { id: "whaleSalvo", name: "Rocket Salvo", range: [0, 12], cooldown: 6, windup: 1, active: 1.8, recover: .45, damage: 0.96, tags: ["ranged", "ground"], text: "The bay doors open and a salvo of small rockets climbs out; each one's ring is marked before it falls. Get out of the rings." },
  whaleBarrage: { id: "whaleBarrage", name: "Grand Salvo", range: [0, 12], cooldown: 13, windup: 1.3, active: 2.4, recover: .6, damage: 0.9, tags: ["ranged", "ground"], text: "A long carpet of rockets marches across the ground in a marked line. Step out of the line." },
  whaleHeavy: { id: "whaleHeavy", name: "Heavy Rocket", range: [0, 12], cooldown: 8, windup: 1.1, active: 1.7, recover: .5, damage: 2.85, big: true, tags: ["ranged", "ground"], text: "One great rocket drops from the bay onto a wide marked ring, and a small cloud rolls up where it lands. Get out of the ring." },
  whaleHoming: { id: "whaleHoming", name: "Homing Rockets", range: [0, 12], cooldown: 9, windup: 1.1, active: 1.2, recover: .5, damage: 1.2, tags: ["ranged"], text: "It chirps as it locks on; then rockets leave the bay and turn after you. They turn slowly: sidestep at the last moment, or roll." },
  whaleBombRun: { id: "whaleBombRun", name: "Bomb Run", range: [0, 12], cooldown: 10, windup: 1.2, active: 2.6, recover: .5, damage: 1.65, tags: ["ground"], text: "It lines up and flies over you, dropping a stick of bombs on rings marked along its path. Step off its line." },
  whaleGreatBomb: { id: "whaleGreatBomb", name: "The Hushfall", range: [0, 12], cooldown: 40, windup: 3.6, active: 2.2, recover: 1, damage: 5.4, big: true, tags: ["ground"], text: "The bay yawns wide and a huge bomb is lowered on its cradle; an enormous ring is marked round you and fills. Run: it falls, and the blast raises a towering cloud." },
  whaleFlukeSlam: { id: "whaleFlukeSlam", name: "Tail Slam", range: [0, 6], cooldown: 3.2, windup: .8, active: .3, recover: .5, damage: 2.1, low: true, tags: ["melee"], text: "Low, it swings its tail fins up and brings them down on the marked ring behind it. Step out of the ring; strike its flank instead." },
  whaleSwoop: { id: "whaleSwoop", name: "Belly Sweep", range: [0, 10], cooldown: 6, windup: 1.1, active: 1.1, recover: 3.4, damage: 2.4, tags: ["melee", "charge"], text: "It dips its nose and swoops low along the marked lane. Step out of the lane; then it lingers low, in reach of your blade." },
});
export const SKY_WHALE_MOVES = Object.freeze(Object.keys(SKY_WHALE_ATTACKS));
// How often each is chosen among those ready (a weighted, hashed pick: no Math.random).
export const SKY_WHALE_WEIGHTS = Object.freeze({ whaleGuns: 4, whaleSalvo: 3, whaleBarrage: 2, whaleHeavy: 2, whaleHoming: 2, whaleBombRun: 2, whaleGreatBomb: 3, whaleSwoop: 1, whaleFlukeSlam: 2 });
// Bounded pools on the whale (made once, e.whaleFx): marks on the ground, rounds, rockets (small, large, homing), bombs (the run's and
// the great one), bursts and clouds. The Close View draws up to `cvRockets` rockets and `cvBombs` bombs as bones of its own body.
export const SKY_WHALE_CAPS = Object.freeze({ marks: BEAST_TELL_KINDS.skyWhale.cap /* its tells (beast-tells.ts; 28) */, rounds: 24, rockets: 14, bombs: 6, bursts: 16, clouds: 3, cvRockets: 10, cvBombs: 5 });

// ---------------------------------------------------------------- the octopus pairings (Tim, 2026-12-18; wired 2026-12-19)
// Two separate creatures, each mostly met alone; once in a while they come together, in one of three ways:
//   released: on a whale's hunt, it opens its bay and the Aeromantle slithers out and drops into the fight as its ally;
//   calledIn: on an octopus's hunt, its Signal Flare calls the whale, which flies in overhead and joins as its ally;
//   rivals:   on either's hunt, the other comes and the two fight each other, over the sea or the land.
// One table for both (great-octopus.ts OCTO_PAIRING, read here as SKY_SEA_PAIRING): rolled once a hunt from the seed, the side and the
// hunt's spawn id (skySeaPairing). The wiring is sky-whale-hooks.ts skySeaTick; its numbers are SKY_SEA below.
export { OCTO_PAIRING as SKY_SEA_PAIRING, octoPairingFor as skySeaPairing } from "./great-octopus.js?v=r1575-9a6e37b212ca";
// The pairings' numbers: the hatch opens `releaseAfter` s into the fight; a rival arrives `rivalAfter` s in, `rivalFar` tiles off; a
// rival octopus lashes the whale every `every` s while it is in reach (its rival kit), drifting toward it at `approach` tiles a second to
// `keep` tiles off; once she hurts one of them, that one turns on her (`provoked`: more than `slack` health lost that no rival dealt).
export const SKY_SEA = Object.freeze({ releaseAfter: 6, rivalAfter: 3, rivalFar: 7, every: 2.4, approach: 1.6, keep: 4.5, slack: .5, lashShow: .35, // lashShow: s the lash's beam holds before its fade
  text: Object.freeze({ rivalOcto: "Something huge and red drifts in on the wind, arms trailing, and turns on Thunderbelly!", rivalWhale: "A shadow slides over the ground: Thunderbelly has come for the great octopus!",
    released: "The bay yawns open and something red and boneless pours out of it!", unanswered: "The flare burns out. Nothing answers this time.", lash: "The Aeromantle's laser lashes across Thunderbelly's gasbag!", turn: "It turns on you!" }) });

// ---------------------------------------------------------------- the salvage (its fall, on top of the world-beast bounty)
// A Bailiff-class reward: the world-beast marks (its row's rewardMarks, smaller than a world boss's), its first-kill Sigil (the pool's
// rule) and the salvage of its bay: `finds` item drops and some cinder iron and lumen dust, once per kill (a hunt pays once).
export const SKY_WHALE_SALVAGE = Object.freeze({ finds: 2, cinderIron: 6, lumenDust: 3, source: "sky-whale" });

// ---------------------------------------------------------------- its Echo: Payload Bay (Tim, 2026-12-18: "the whale's Echo... something
// that lets you build hybrid builds"; approved: "go with... Payload Bay")
// Given by its first fall (the world-beast rule: echoes.ts echoDrop, certain from a world beast, owned once), or on load for a whale slain
// before (grantSlainEchoes reads save.worldBeasts.skyWhale.slain). Its id is the whale's own (one Echo a beast). Two halves, one bay:
//   SPELL INTO WEAPON: casting a spell LOADS the bay: her next `loads` weapon or tool hits (a melee swing, a weapon art, a brawler blow,
//     a tool's shot or blow; never a spell's hit, an Echo's copy, a proc or a reflect) each launch a homing mini-rocket at the foe struck.
//     A rocket strikes for `share` of her spell's own hit (game.ts spellPower for the equipped spell, its Focus scaling, glyph and armour
//     spell bonuses: so it grows with her casting stat), straight to health (never a hit: nothing chains, nothing reloads). A new cast
//     refills the bay to `loads` (it never stacks past it). Unspent loads keep `keepMs`.
//   WEAPON INTO SPELL: every `every` weapon or tool hits trim `trim` s off each of her spell cooldowns, at most `trimCap` s in any second.
// Pools: at most `pool` rockets in flight (a fixed slot list on the game, made once); a reload drops the bay, the count and the rockets.
export const PAYLOAD_ECHO_ID = SKY_WHALE_ID;
export const PAYLOAD_BAY = Object.freeze({ loads: 3, keepMs: 8000, share: .3, pool: 6, speed: 9, turn: 7, reach: 7, prox: .45, life: 1.6, every: 4, trim: .3, trimCap: .6, gapMs: 40, color: "#64e3d2" });
export const PAYLOAD_BAY_TEXT = `Casting a spell loads your bay: your next ${PAYLOAD_BAY.loads} weapon or tool hits each launch a homing mini-rocket at the foe they strike, for ${Math.round(PAYLOAD_BAY.share * 100)}% of your spell's hit (it grows with your casting stat). Every ${PAYLOAD_BAY.every} weapon or tool hits take ${PAYLOAD_BAY.trim} s off your spell cooldowns (at most ${PAYLOAD_BAY.trimCap} s a second).`;
export const PAYLOAD_ECHO = Object.freeze({ name: "Payload Bay", cost: 2, trigger: "hit", module: "payloadBay", creature: SKY_WHALE_NAME, certain: true, text: PAYLOAD_BAY_TEXT });
