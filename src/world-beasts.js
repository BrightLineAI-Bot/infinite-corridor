import { mealLure } from "./meals.js?v=r1576-4ffd8866bdf4";
import { ensureDragonLava } from "./crimson-dragon.js?v=r1576-4ffd8866bdf4";
import { ensureFarQuests, farDistance, FAR_REALMS } from "./far-realms.js?v=r1576-4ffd8866bdf4";
import { ASTRAL_PROFILE } from "./astral-worm.js?v=r1576-4ffd8866bdf4";
import { PACHY_PROFILE, PACHY_KIND } from "./pachy.js?v=r1576-4ffd8866bdf4";
import { ANKYLO_PROFILE, ANKYLO_KIND } from "./ankylo.js?v=r1576-4ffd8866bdf4";
import { QUEEN_PROFILE, QUEEN_KIND } from "./machine-queen.js?v=r1576-4ffd8866bdf4";
import { COBRA_PROFILE, COBRA_KIND } from "./king-cobra.js?v=r1576-4ffd8866bdf4";
import { SUN_PROFILE, SUN_KIND } from "./sun-titan.js?v=r1576-4ffd8866bdf4";
import { MIMIC_PROFILE, MIMIC_KIND } from "./mimic-eye.js?v=r1576-4ffd8866bdf4";
import { SKY_WHALE_PROFILE, SKY_WHALE_APERTURE } from "./sky-whale.js?v=r1576-4ffd8866bdf4"; // Thunderbelly (Tim, 2026-12-18)
import { OCTO_KIND, OCTO_NAME, octoGroundHere } from "./great-octopus.js?v=r1576-4ffd8866bdf4"; // the Aeromantle (Tim, 2026-12-18)
import { UNFOLDER_PROFILE, UNFOLDER_APERTURE, UNFOLDER_POOL } from "./unfolder.js?v=r1576-4ffd8866bdf4"; // the Unfolder (Tim, 2026-12-26)
import { BELFRY_PROFILE, BELFRY_APERTURE, BELFRY_POOL } from "./belfry.js?v=r1576-4ffd8866bdf4"; // the Wandering Belfry (2026-12-27; the catalogue's W1)
import { GNOMON_PROFILE, GNOMON_APERTURE, GNOMON_POOL } from "./gnomon.js?v=r1576-4ffd8866bdf4"; // the Gnomon (2026-12-28; the catalogue's W7)
import { KEEL_PROFILE, KEEL_APERTURE, KEEL_POOL } from "./lodestar-keel.js?v=r1576-4ffd8866bdf4"; // the Lodestar Keel (2026-12-28; the catalogue's W6)
import { skylandSection } from "./skylands.js?v=r1576-4ffd8866bdf4";
import { ERRATA_PROFILE, ERRATA_APERTURE, ERRATA_POOL } from "./errata.js?v=r1576-4ffd8866bdf4"; // the Errata (2026-12-28; the catalogue's W3)
import { hamletSection } from "./settlements.js?v=r1576-4ffd8866bdf4";
import { pentagonCentre, pentagonAt } from "./pentagon.js?v=r1576-4ffd8866bdf4";
import { STORMWHEEL_PROFILE, STORMWHEEL_APERTURE, STORMWHEEL_POOL } from "./stormwheel.js?v=r1576-4ffd8866bdf4"; // the Stormwheel (2026-12-28; the catalogue's W2)
import { SIDELONG_PROFILE, SIDELONG_APERTURE, SIDELONG_POOL } from "./sidelong.js?v=r1576-4ffd8866bdf4"; // the Sidelong (2026-12-28; the catalogue's W5)
import { GNASH_KIND, GNASH_PROFILE, GNASH_POOL } from "./gnashmane.js?v=r1576-4ffd8866bdf4"; // Gnashmane (Tim, 2026-12-29; POOL version 5)
import { LYNX_PROFILE, LYNX_APERTURE, LYNX_POOL } from "./lumen-lynx.js?v=r1576-4ffd8866bdf4"; // Lumenlynx (2026-12-29)
import { KAIJU_PROFILE, KAIJU_APERTURE, KAIJU_POOL } from "./kaiju.js?v=r1576-4ffd8866bdf4"; // the Joka (2026-12-29; world-beast id `kaiju`)
import { ELDER_ID, ELDER_PROFILE, ELDER_APERTURE, ELDER_POOL } from "./elderthorn.js?v=r1576-4ffd8866bdf4"; // the Elderthorn (2027-01-01; POOL version 6)
import { REND_ID, REND_PROFILE, REND_SPAWN, rendhornRollKey, rendhornHunt } from "./rendhorn.js?v=r1576-4ffd8866bdf4"; // the Rendhorn (Tim, 2026-12-31; never a pool member: its own roll)
// World beasts (release 235; Tim, 2026-10-19: "more monsters similar to the Questing Beast … strong … varied moves and
// attacks … hyper-aggressive … crazy amounts of health … roaming world bosses … you still get three tries" (four since release 307: "4 tries... is fair"). Each one
// works the way the Questing Beast does (src/questing-beast.ts, which is left as it was): now and then it claims a wild
// section; it stays until it is killed or it has killed the Wayfarer `tries` times; then it is gone, and after a
// cooldown counted in sections entered a new hunt can begin somewhere else. (2026-11-18, Tim: the 15-minute engagement window,
// BEAST_ENGAGEMENT below, is now the only limit: deaths no longer end a hunt, and the per-beast `tries` are gone.) Its health and blows are tuned to the
// Wayfarer's power. The creature itself (body, attacks, brain) is a Monster Pack entry; this module holds only the hunt.
import { hashSeed, byHash } from "./random.js?v=r1576-4ffd8866bdf4";
import { firstEntry } from "./cleaving-rite.js?v=r1576-4ffd8866bdf4"; // the Cleaving Rite: a cut section is not new ground
import { LETHAL_KINDS, canStep, sectionRegion, castleSection, biomeFor } from "./landscape.js?v=r1576-4ffd8866bdf4";
import { sectionExits, apertureTier } from "./world.js?v=r1576-4ffd8866bdf4";
import { stageOneBeastReference, reductionGuard, statPointTotal, beastThreatReference, BEAST_THREAT } from "./stages.js?v=r1576-4ffd8866bdf4";

// One row per beast. `kind` is its MONSTER_PACK id. Balance lives here.
export const WORLD_BEASTS = {
  morphingBlob: {
    kind: "morphingBlob", name: "The Morphing Blob", chance: .03, minDepth: 5, cooldownSlain: 20, cooldownEscaped: 26,
    hitsToKill: 70, hpPerLevel: 30, damageShare: .22, speed: 1, attackGap: .18, staggerResistance: .95, rewardMarks: 170, rewardPerLevel: 17,
    home: "mire", retreatMoves: "walk",
    flee: "The Morphing Blob has had enough of you. It pulls itself together and flows away toward the Blight Mire.",
    homeLine: "The Morphing Blob slides into the toxic pools of the mire and is gone.",
    arrive: "Something wet and enormous has settled over this ground. The Morphing Blob is here.",
    slain: "The Morphing Blob shudders, sags and runs away into the soil.",
    gone: "The Morphing Blob has fed enough on you, and seeps away. In time it will settle somewhere else.",
  },
  tremorWorm: {
    kind: "tremorWorm", name: "The Tremor Worm", chance: .03, minDepth: 5, cooldownSlain: 20, cooldownEscaped: 26,
    hitsToKill: 62, hpPerLevel: 28, damageShare: .22, speed: 1, attackGap: .2, staggerResistance: .95, rewardMarks: 175, rewardPerLevel: 17,
    home: "dunes", retreatMoves: "burrow",
    flee: "The Tremor Worm dives and swims away under the ground, toward the Dune Sea.",
    homeLine: "The Tremor Worm's wake reaches the dunes and sinks into the sand.",
    arrive: "The ground here trembles under your feet. The Tremor Worm is hunting.",
    slain: "The Tremor Worm thrashes, sinks, and the ground stops shaking.",
    gone: "The Tremor Worm has had its fill of you, and sinks away. In time it will surface somewhere else.",
  },
  mountainTurtle: {
    kind: "mountainTurtle", name: "The Mountain Turtle", chance: .025, minDepth: 6, cooldownSlain: 22, cooldownEscaped: 28,
    hitsToKill: 78, hpPerLevel: 34, damageShare: .24, speed: 1, attackGap: .35, staggerResistance: 1, rewardMarks: 190, rewardPerLevel: 19,
    home: "canyon", retreatMoves: "through",
    flee: "The Mountain Turtle turns its great head away and walks off toward the canyons, through whatever stands in its way.",
    homeLine: "The Mountain Turtle steps over the canyon's edge and climbs down out of sight.",
    arrive: "The ground shakes with slow, enormous footsteps. The Mountain Turtle walks here.",
    slain: "The Mountain Turtle sinks to its knees, and its shell settles like a tomb.",
    gone: "The Mountain Turtle has trampled you enough, and walks on. In time it will settle somewhere else.",
  },
  nanobotKnight: {
    kind: "nanobotKnight", name: "The Nanobot Knight", chance: .025, minDepth: 6, cooldownSlain: 22, cooldownEscaped: 28,
    hitsToKill: 60, hpPerLevel: 28, damageShare: .22, speed: 1.1, attackGap: .22, staggerResistance: .95, rewardMarks: 190, rewardPerLevel: 19,
    home: "glass", retreatMoves: "through",
    flee: "The Nanobot Knight comes apart into a red-black swarm and streams away toward the glass.",
    homeLine: "The swarm settles into the glass and soaks into it like water into sand.",
    arrive: "Something black and red stands very still here, and the air hums. The Nanobot Knight is waiting.",
    slain: "The Nanobot Knight's armour falls empty, and the swarm inside it goes dark.",
    gone: "The Nanobot Knight has learned you, and drifts apart. In time it will gather somewhere else.",
  },
  // Release 257 (Tim 2026-10-21): a giant lightning robot. It retreats on foot to a chasm, where a storm cloud gathers
  // under it and carries it up into the sky.
  lightningGiant: {
    kind: "lightningGiant", name: "The Lightning Giant", chance: .025, minDepth: 6, cooldownSlain: 22, cooldownEscaped: 28,
    hitsToKill: 72, hpPerLevel: 32, damageShare: .24, speed: .65, attackGap: .3, staggerResistance: 1, rewardMarks: 190, rewardPerLevel: 19,
    home: "canyon", retreatMoves: "walk",
    flee: "The Lightning Giant lowers its club and strides away toward the chasms, sparks trailing from its coils.",
    homeLine: "At the chasm's edge a storm cloud gathers under the Lightning Giant, and it rides the cloud up into the sky.",
    arrive: "The air smells of a storm, and the ground shakes with heavy, measured steps. The Lightning Giant walks here.",
    slain: "The Lightning Giant's coils spit and go dark, and it falls like a felled tower.",
    gone: "The Lightning Giant has had enough of you, and strides off into the weather. In time it will walk somewhere else.",
  },
  psychicCrystal: {
    kind: "psychicCrystal", name: "The Psychic Crystal", chance: .025, minDepth: 5, cooldownSlain: 20, cooldownEscaped: 26,
    hitsToKill: 58, hpPerLevel: 26, damageShare: .2, speed: 1, attackGap: .3, staggerResistance: .9, rewardMarks: 180, rewardPerLevel: 18,
    home: "water", retreatMoves: "through",
    dungeonChance: .35, dungeonMinLevel: 1, // Follow-on: level is a strength floor, not eligibility; water and depth still required
    flee: "The Psychic Crystal's haze goes still and grey. It drifts away toward open water.",
    fleeDungeon: "The Psychic Crystal's haze goes still and grey. It drifts toward the water.",
    homeLine: "The Psychic Crystal sinks into the water without a ripple, and is gone.",
    arrive: "The air here is thin and bright, and your thoughts feel watched. The Psychic Crystal is here.",
    arriveDungeon: "A pale light drifts through the halls. The Psychic Crystal roams this place.",
    slain: "The Psychic Crystal cracks from end to end, and its light goes out.",
    gone: "The Psychic Crystal has had enough of your mind. It drifts away; in time it will settle somewhere else.",
  },
  // Initial balance proposal; owner requirements and open design decisions are in docs/void-walker-design.md.
  voidWalker: {
    kind: "voidWalker", name: "The Void Walker", chance: .025, minDepth: 5, cooldownSlain: 20, cooldownEscaped: 26,
    hitsToKill: 60, hpPerLevel: 28, damageShare: .2, speed: 1.1, attackGap: 1.1, /* release 407 (Tim: "the Void Walker should attack less frequently... it covers up the entire screen with attacks... a little bit more pacing"): was .3 */ staggerResistance: .9, rewardMarks: 180, rewardPerLevel: 18,
    home: "dungeon", retreatMoves: "walk", dungeonChance: 0, dungeonMinLevel: 1, // release 429 (Tim: "I shouldn't be meeting him in the dungeons, because he makes kind of a big mess... floating... through blocks"): no new dungeon hunts (was .3); one already under way finishes where it is
    flee: "The Void Walker folds its rends shut and leaves toward a dungeon entrance.",
    fleeDungeon: "The Void Walker closes its constellation and heads for the nearest reachable dungeon door.",
    homeLine: "The Void Walker passes through the dungeon door and is gone.",
    arrive: "A figure your own size stands beneath a tear of violet stars. The Void Walker is here.",
    arriveDungeon: "Violet starlight moves through the halls. The Void Walker roams this place.",
    slain: "The Void Walker's silhouette unravels into a scattering of stars.",
    gone: "The Void Walker closes its hunt. In time, another rend will open.",
  },
  astralWorm: ASTRAL_PROFILE,
  // Listed last: each beast's claim is rolled in this order, so the Stag takes only sections no older beast claimed.
  // Release 705 (Tim, 2026-11-03: "a few more world bosses... similar attack and aggressiveness and strength... varied amount of
  // attacks... pretty chaotic"): a stag of bark and bramble. It retreats to the deep woods and is lost among the trees.
  briarStag: {
    kind: "briarStag", name: "The Briar Stag", chance: .025, minDepth: 6, cooldownSlain: 22, cooldownEscaped: 28,
    hitsToKill: 66, hpPerLevel: 30, damageShare: .22, speed: 1.15, attackGap: .2, staggerResistance: .95, rewardMarks: 185, rewardPerLevel: 18,
    home: "forest", retreatMoves: "walk",
    flee: "The Briar Stag tosses its burning crown and bounds away toward the deep woods.",
    homeLine: "The Briar Stag steps in among the trees, and the brambles close behind it.",
    arrive: "The undergrowth here has been torn up in long furrows, and something is crashing through the trees. The Briar Stag is here.",
    slain: "The Briar Stag goes down on its knees; its crown withers, and its blossoms fall like snow.",
    gone: "The Briar Stag has run you down enough, and bounds away. In time it will rut somewhere else.",
  },
  // Release 706 (the same ask): a moth of ash and ember. It flies home over everything to the ash lands and settles into the ash.
  ashenMoth: {
    kind: "ashenMoth", name: "The Ashen Moth", chance: .025, minDepth: 6, cooldownSlain: 22, cooldownEscaped: 28,
    hitsToKill: 60, hpPerLevel: 28, damageShare: .21, speed: 1.1, attackGap: .22, staggerResistance: .9, rewardMarks: 185, rewardPerLevel: 18,
    home: "firelands", retreatMoves: "through",
    flee: "The Ashen Moth rises on a hot wind and drifts away toward the ash lands.",
    homeLine: "The Ashen Moth settles on the smoking ash and folds its wings, and you cannot tell it from the ground.",
    arrive: "Grey ash is falling here like snow, and the air smells of smoke. Two embers watch you from above. The Ashen Moth is here.",
    slain: "The Ashen Moth falls, and burns, and is only ash on the wind.",
    gone: "The Ashen Moth has burned you enough, and drifts away on the smoke. In time it will settle somewhere else.",
  },
  // Release 709 (Tim, 2026-11-03): a red dragon. It claims the ground it holds (crimson-dragon.ts) and flies home over everything.
  crimsonTyrant: {
    kind: "crimsonTyrant", name: "The Crimson Tyrant", chance: .02, minDepth: 6, cooldownSlain: 26, cooldownEscaped: 32,
    hitsToKill: 80, hpPerLevel: 36, damageShare: .24, speed: 1, attackGap: .25, staggerResistance: 1, rewardMarks: 240, rewardPerLevel: 24,
    home: "firelands", retreatMoves: "through",
    flee: "The Crimson Tyrant spreads its wings and climbs into the smoke, bound for the ash lands.",
    homeLine: "The Crimson Tyrant settles into the smoking ground of the ash lands like a coal into a fire.",
    arrive: "The air here shimmers with heat and the ground is scorched black in great sweeps. Something vast and red lies coiled at the heart of it. The Crimson Tyrant is here.",
    slain: "The Crimson Tyrant crashes down, and the fire goes out of it all at once, like a forge left in the rain.",
    gone: "The Crimson Tyrant has what it wanted of you, and takes to the sky. In time it will claim somewhere else.",
    claimed: "The Crimson Tyrant has made this ground its own. It will not fight you for it again.",
  },
  // Release 710 (Tim, 2026-11-03: "The second dragon... a sweeping laser beam... eruptions everywhere... waves of dark energy... all of his
  // attacks can be black... His name is doom chaser"): a black dragon of dark fire. It flies home over everything to the canyons' dark.
  doomChaser: {
    kind: "doomChaser", name: "The Doom Chaser", chance: .01, minDepth: 6, cooldownSlain: 26, cooldownEscaped: 32,
    hitsToKill: 80, hpPerLevel: 36, damageShare: .24, speed: 1.1, attackGap: .22, staggerResistance: 1, rewardMarks: 240, rewardPerLevel: 24,
    home: "canyon", retreatMoves: "through",
    flee: "The Doom Chaser beats its black wings once and is gone into the sky, bound for the deep canyons.",
    homeLine: "The Doom Chaser folds itself down into the canyon's dark, and the dark closes over it.",
    arrive: "The light here is wrong: thin and violet, and the ground is cracked and smoking black. Something vast moves in the dark above. The Doom Chaser is here.",
    slain: "The Doom Chaser falls out of the dark, and the violet fire in its cracks gutters and goes out.",
    gone: "The Doom Chaser has hunted you enough, and rises into the dark. In time it will chase something else.",
  },
  // The Wild Stegosaurus (Tim, 2026-11-12, for his kid: "threatening for sure"; about as hard as the Tyrant Mosasaur). Listed last, so
  // it claims only sections no older beast claimed and every older beast's roll is as it was. It roams the land and the sea (beastGround),
  // and walks home to the deep woods. It is also met in the big rooms of keeps, arcologies and adventure Pentagons (wild-stego.ts).
  wildStego: {
    kind: "wildStego", name: "The Wild Stegosaurus", chance: .025, minDepth: 6, cooldownSlain: 22, cooldownEscaped: 28,
    hitsToKill: 58, hpPerLevel: 27, damageShare: .21, speed: 1.1, attackGap: .24, staggerResistance: .95, rewardMarks: 185, rewardPerLevel: 18,
    home: "forest", retreatMoves: "walk",
    flee: "The Wild Stegosaurus snorts, swings its tail, and lumbers off toward the deep woods, eating as it goes.",
    homeLine: "The Wild Stegosaurus pushes in among the trees, still chewing, and the woods close round its plates.",
    arrive: "Trees here have been stripped bare and the ground is torn up by heavy feet. Something big and blue is eating. The Wild Stegosaurus is here, and it is hungry.",
    slain: "The Wild Stegosaurus sways, sinks to its knees, and lies down for good, its plates fading to grey.",
    gone: "The Wild Stegosaurus has had its fill of you, and wanders off to eat something else. In time it will be hungry somewhere else.",
  },
  // The Spinosaurus (Tim, 2026-11-12: "The Hunter of Hunters"; about as hard as the Wild Stegosaurus). Listed last, so it claims only
  // sections no older beast claimed and every older beast's roll is as it was. It roams the land only (never the sea), rarely, and walks
  // home to the deep woods; it is never seen passing. It is also met in big rooms and as the interloper in a stego or stag fight
  // (spino-rex.ts). Its numbers: monster-pack.ts SPINO.
  spinoRex: {
    kind: "spinoRex", name: "The Spinosaurus", chance: .015, minDepth: 6, cooldownSlain: 26, cooldownEscaped: 30,
    hitsToKill: 58, hpPerLevel: 27, damageShare: .21, speed: 1.1, attackGap: .26, staggerResistance: .95, rewardMarks: 200, rewardPerLevel: 20,
    home: "forest", retreatMoves: "walk",
    flee: "The Spinosaurus snaps its jaws once more, turns, and stalks off toward the deep woods to hunt something else.",
    homeLine: "The Spinosaurus wades in among the trees, its sail the last of it you see.",
    arrive: "Something has torn through here: great three-toed tracks, the ground ploughed up in furrows, and the smell of blood. The Spinosaurus is hunting, and it has found you.",
    slain: "The Spinosaurus crashes down, and lies still, its sail sinking last of all.",
    gone: "The Spinosaurus has hunted you enough, and goes looking for other prey. In time it will hunt somewhere else.",
  },
  // The Earth Apatosaurus (Tim, 2026-11-18; at the Spinosaurus's and the Wild Stegosaurus's level). Listed last, so it claims only
  // sections no older beast claimed and every older beast's roll is as it was. It roams the land only (never the sea), rarely, walks
  // home to the deep woods and is never seen passing. It is also met in big rooms (earth-apato.ts APATO_ROOMS). Its numbers: APATO.
  earthApato: {
    kind: "earthApato", name: "The Earth Apatosaurus", chance: .009, /* rarer than the Spinosaurus: the combined roll stays under encounter-pacing's bound */ minDepth: 6, cooldownSlain: 26, cooldownEscaped: 30,
    hitsToKill: 60, hpPerLevel: 28, damageShare: .21, speed: 1, attackGap: .28, staggerResistance: .97, rewardMarks: 205, rewardPerLevel: 20,
    home: "forest", retreatMoves: "walk",
    flee: "The Earth Apatosaurus lifts its long neck, turns, and plods off toward the deep woods, saplings springing up in its tracks.",
    homeLine: "The Earth Apatosaurus wades in among the trees until only its neck shows above them, and then not even that.",
    arrive: "The ground here is new-turned, and young trees stand where none grew yesterday, all leaning the same way. Far above them a head on a long neck turns to look at you. The Earth Apatosaurus is here.",
    slain: "The Earth Apatosaurus sways, its neck sinking slow as a falling tree, and lies down for good. The sprout on its head closes.",
    gone: "The Earth Apatosaurus has had enough of you, and walks on to plant somewhere else.",
  },
  // The Pachydomus (Tim, 2026-11-28: "it can share the other world beasts' roaming abilities; it was too narrow"; pachy.ts, the
  // Pachycephalosaurus). Listed last, so it claims only sections no older beast claimed and every older beast's roll is as it was. It
  // roams the land only (never the sea), walks home to the deep woods and is never seen passing; it is still met in big rooms
  // (PACHY_ROOMS) and as the odd rock (PACHY_AMBUSH). Its vitals are PACHY_PROFILE's (at the Spinosaurus's level). Its chance is the room
  // left under encounter-pacing's combined bound (the fifteen older rows sum to .334 against .3357): far rarer than the Apatosaurus.
  pachy: {
    kind: PACHY_KIND, name: PACHY_PROFILE.name, chance: .009 /* the Earth Apatosaurus's rarity; inner ring ×DINO_ROAMING.inner */, minDepth: 6, cooldownSlain: 26, cooldownEscaped: 30,
    hitsToKill: PACHY_PROFILE.hitsToKill, hpPerLevel: PACHY_PROFILE.hpPerLevel, damageShare: PACHY_PROFILE.damageShare, speed: PACHY_PROFILE.speed, attackGap: PACHY_PROFILE.attackGap, staggerResistance: PACHY_PROFILE.staggerResistance, rewardMarks: 200, rewardPerLevel: 20,
    home: "forest", retreatMoves: "walk",
    flee: "The Pachydomus knocks its dome on the ground once, hoots, and trots off toward the deep woods to find something easier to eat.",
    homeLine: "The Pachydomus slips in among the trees and lies down, and from here it is one more odd grey rock.",
    arrive: "The rocks here are cracked open and the ground is pocked with deep round dents, as if something had been hammering it with its head. Something knocks, and knocks again. The Pachydomus is here, and it is hungry.",
    slain: "The Pachydomus staggers, its dome drops, and it lies down for good, as still as the rock it liked to be.",
    gone: "The Pachydomus has knocked you about enough, and wanders off after other meat. In time it will lie in wait somewhere else.",
  },
  // The Ancient Ankylosaurus (Tim, 2026-12-02; ankylo.ts). Listed last, so it claims only sections no older beast claimed and every older
  // beast's roll is as it was. It roams the land only (never the sea), walks home to the canyons (old stone among old stone) and is never
  // seen passing. Its vitals are ANKYLO_PROFILE's (at the Earth Apatosaurus's level); its row chance is the Apatosaurus's .009 (inner ring
  // ×DINO_ROAMING.inner). It never fights as bones: it dies into a stone statue that calms its section (ankylo-calm.ts).
  ankylo: {
    kind: ANKYLO_KIND, name: ANKYLO_PROFILE.name, chance: .009, minDepth: 6, cooldownSlain: 26, cooldownEscaped: 30,
    hitsToKill: ANKYLO_PROFILE.hitsToKill, hpPerLevel: ANKYLO_PROFILE.hpPerLevel, damageShare: ANKYLO_PROFILE.damageShare, speed: ANKYLO_PROFILE.speed, attackGap: ANKYLO_PROFILE.attackGap, staggerResistance: ANKYLO_PROFILE.staggerResistance, rewardMarks: 205, rewardPerLevel: 20,
    home: "canyon", retreatMoves: "walk", health: ANKYLO_PROFILE.health,
    flee: "The Ancient Ankylosaurus lowers its heavy brows, swings its club once, and plods off toward the canyons, the ground grumbling under it.",
    homeLine: "The Ancient Ankylosaurus walks down into the canyon and settles among the old stone, and from up here you cannot tell it from the rock.",
    arrive: "The ground here is ploughed into long winding ridges and strewn with broken boulders, and deep round craters pock it where rocks have fallen from the sky. Something low and broad and very old lifts its head, its long white brows stirring. The Ancient Ankylosaurus is here.",
    slain: "The Ancient Ankylosaurus sinks down on its folded legs and is still; its flesh dries and falls away, and its bones turn to stone where it lies.",
    gone: "The Ancient Ankylosaurus has had enough of you, and plods away. In time it will settle somewhere else, as old things do.",
  },
  // The Machine Queen (Tim, 2026-12-04; machine-queen.ts, her thralls machine-thralls.ts). Her row `chance` is 0: she adds nothing to the
  // per-section total (encounter-pacing's .27 bound is untouched). Since the pool (POOL below, 2026-12-05) she is an ordinary member,
  // picked as often as any other free beast eligible there. She walks home to the glass and is never seen passing.
  machineQueen: {
    kind: QUEEN_KIND, name: QUEEN_PROFILE.name, chance: 0, minDepth: 6, cooldownSlain: 28, cooldownEscaped: 30,
    hitsToKill: QUEEN_PROFILE.hitsToKill, hpPerLevel: QUEEN_PROFILE.hpPerLevel, damageShare: QUEEN_PROFILE.damageShare, speed: QUEEN_PROFILE.speed, attackGap: QUEEN_PROFILE.attackGap, staggerResistance: QUEEN_PROFILE.staggerResistance, rewardMarks: 230, rewardPerLevel: 23,
    home: "glass", retreatMoves: "walk",
    flee: "The Machine Queen straightens, tall and still, and turns her eyeless face away from you; she walks toward the glass without hurrying, and the thralls stand where they are.",
    homeLine: "The Machine Queen walks out onto the glass and stands among its white shards, and from here she could be one more of them.",
    arrive: "The creatures here move wrongly: white plates close over their hides and red light runs in their seams. Above them stands something tall and pale, its crest of white spines catching the light. The Machine Queen is here.",
    slain: "The Machine Queen folds slowly to her knees, her crest bowed; the red in her seams gutters and goes dark, and she is still, white as bone.",
    gone: "The Machine Queen has remade enough here. She walks away without looking back; somewhere else, the creatures will begin to change.",
  },
  // The King Cobra (Tim, 2026-12-05; king-cobra.ts). Its row `chance` is 0, as the Machine Queen's: it adds nothing to the per-section
  // total; it is an ordinary member of the pool (POOL below), picked as often as any other. It walks home to the Dune Sea and is never
  // seen passing.
  kingCobra: {
    kind: COBRA_KIND, name: COBRA_PROFILE.name, chance: 0, minDepth: 6, cooldownSlain: 28, cooldownEscaped: 30,
    hitsToKill: COBRA_PROFILE.hitsToKill, hpPerLevel: COBRA_PROFILE.hpPerLevel, damageShare: COBRA_PROFILE.damageShare, speed: COBRA_PROFILE.speed, attackGap: COBRA_PROFILE.attackGap, staggerResistance: COBRA_PROFILE.staggerResistance, rewardMarks: 225, rewardPerLevel: 22,
    home: "dunes", retreatMoves: "walk",
    flee: "The King Cobra folds its hood and lowers its head, and its long grey body pours away through the grass toward the dunes, on and on.",
    homeLine: "The King Cobra slides down into the sand of the Dune Sea; the last of its tail goes under, and the sand is smooth again.",
    arrive: "Long furrows wind through the ground here in S-curves, and a grey husk of shed skin, spotted black, lies stretched across the path, longer than a cart. Something lifts out of the grass ahead and spreads a broad hood. The King Cobra is here.",
    slain: "The King Cobra's hood folds; its head comes down slowly, and the long grey body lies still in its last curve.",
    gone: "The King Cobra has fed well enough here. It pours away through the grass and is gone; somewhere else, something will be swallowed whole.",
  },
  // The Sun Titan (Tim, 2026-12-06; sun-titan.ts). Its row `chance` is 0, as the King Cobra's: it adds nothing to the per-section total;
  // it is an ordinary member of the pool (POOL below), picked as often as any other. It walks home to the firelands and is never seen
  // passing.
  sunTitan: {
    kind: SUN_KIND, name: SUN_PROFILE.name, chance: 0, minDepth: 6, cooldownSlain: 28, cooldownEscaped: 30,
    hitsToKill: SUN_PROFILE.hitsToKill, hpPerLevel: SUN_PROFILE.hpPerLevel, damageShare: SUN_PROFILE.damageShare, speed: SUN_PROFILE.speed, attackGap: SUN_PROFILE.attackGap, staggerResistance: SUN_PROFILE.staggerResistance, rewardMarks: 230, rewardPerLevel: 23,
    home: "firelands", retreatMoves: "walk",
    flee: "The Sun Titan's light dims to an ember's. It turns its blazing head away and pads off toward the firelands, unhurried, its burning tail swaying.",
    homeLine: "The Sun Titan walks into the heat-shimmer of the firelands, and its light is lost among the fires.",
    arrive: "The grass here is scorched in long sweeps, and the ground is pocked with glassy craters. Ahead, something stands up out of the haze that is too bright to look at, and it has the body of a lion. The Sun Titan is here.",
    slain: "The Sun Titan sinks down onto its forepaws. Its flares draw in, the corona thins, and the light where its head was dims to a coal and goes out.",
    gone: "The Sun Titan has hunted enough here. Its light moves off over the hills like a second sunset, and is gone.",
  },
  // The Mimic Eye (Tim, 2026-12-06; mimic-eye.ts). Its row `chance` is 0, as the King Cobra's: it adds nothing to the per-section total;
  // it is an ordinary member of the pool (POOL below), picked as often as any other. It walks home to the deep woods and is never seen
  // passing.
  mimicEye: {
    kind: MIMIC_KIND, name: MIMIC_PROFILE.name, chance: 0, minDepth: 6, cooldownSlain: 28, cooldownEscaped: 30,
    hitsToKill: MIMIC_PROFILE.hitsToKill, hpPerLevel: MIMIC_PROFILE.hpPerLevel, damageShare: MIMIC_PROFILE.damageShare, speed: MIMIC_PROFILE.speed, attackGap: MIMIC_PROFILE.attackGap, staggerResistance: MIMIC_PROFILE.staggerResistance, rewardMarks: 225, rewardPerLevel: 22,
    home: "forest", retreatMoves: "walk",
    flee: "The Mimic Eye drops to all fours, one eye still on you and the other on the trees; its skin goes the colour of the leaves, and it creeps away toward the deep woods.",
    homeLine: "The Mimic Eye steps in among the trees of the deep woods, and its skin takes their bark and shadow until nothing there is not a tree.",
    arrive: "Nothing here stays one colour: the grass ripples green to rust and back, and a stone you looked at a moment ago has an eye in it, turning. Something stands up off the ground on two legs, a curled tail behind it, both eyes swivelling. The Mimic Eye is here.",
    slain: "The Mimic Eye sinks down and its tail uncurls; the colours drain out of its skin, and the last thing to stop moving is one eye, then the other.",
    gone: "The Mimic Eye has learned what it wanted here. Its skin goes the colour of the ground and it is simply gone; somewhere else, something will meet itself.",
  },
  // Thunderbelly, the bombardier whale (Tim, 2026-12-18; sky-whale.ts). Its row `chance` is 0, as the Mimic Eye's: it adds nothing to the
  // per-section total; it is an ordinary member of the pool, picked as often as any other where it is eligible, on any overworld section
  // (explored or not), over land or sea (it flies: MARINE_BEASTS). Its health and blows are the Stalker's shares (its `health` and
  // `damage` rules, game.ts): about the three Foundry Bailiffs together, not a world boss's. It flies home over everything to the sea and
  // is never seen passing.
  skyWhale: SKY_WHALE_PROFILE,
  // The Aeromantle, a great octopus (Tim, 2026-12-18; great-octopus.ts). Its row `chance` is 0, as the King Cobra's: it adds nothing to the
  // per-section total and is picked as often as any other free beast, so it is as rare as a regular world beast. It claims coastal and sea
  // ground, and inland only on its rare hashed roll (worldBeastFor: OCTO_GROUND). Its power is NOT a world boss's: game.ts tunes it to the
  // Foundry Bailiffs' class (great-octopus.ts tuneOctopus) after this row's tuning; the row's vitals are only the pool's bookkeeping, and
  // its bounty (`rewardMarks`) is a Bailiff-class one. It goes home to open water over anything (it flies) and is never seen passing.
  greatOctopus: {
    kind: OCTO_KIND, name: OCTO_NAME, chance: 0, minDepth: 12, cooldownSlain: 24, cooldownEscaped: 28,
    hitsToKill: 60, hpPerLevel: 28, damageShare: .2, speed: 1, attackGap: .5, staggerResistance: .9, rewardMarks: 110, rewardPerLevel: 11,
    home: "water", retreatMoves: "through", lesser: true,
    flee: "The great octopus fills its mantle, lifts off the ground with its arms trailing, and drifts away on the wind toward open water.",
    homeLine: "The great octopus lets the air out of its mantle over the water and drops in with a slap like a sail coming down, and is gone.",
    arrive: "Something vast is hanging in the air here like a balloon come loose from a fair, its arms trailing over the ground: a crimson octopus as big as a house, lamps glowing along its arms. It has seen you. The Aeromantle is here.",
    slain: "The great octopus sags, its lamps going out one by one down each arm, and its mantle empties with a long sigh.",
    gone: "The great octopus has had its fill of you. Its mantle swells and it rises, arms trailing, and drifts away over the water.",
  },
  // The Unfolder (Tim, 2026-12-26; unfolder.ts). Its row `chance` is 0: it adds nothing to the per-section total. It joins the pool as a
  // fresh-ground member (POOL_FRESH below); since POOL version 3 (2026-12-27) an ordinary roaming member, met on explored ground too
  // (before it, only a section entered for the first time could be its). Its vitals are a world boss's; it floats home over everything to the Lumen Wilds; never seen passing.
  unfolder: UNFOLDER_PROFILE,
  // The Wandering Belfry (2026-12-27; belfry.ts): as the Unfolder, chance 0 and a fresh-ground member of the pool (POOL_FRESH below), and
  // since POOL version 3 an ordinary roaming member as the Unfolder is. Listed last. It walks home to the old keeps (an Overland Castle); never passing.
  belfry: BELFRY_PROFILE,
  // The world bosses of POOL version 4 (2026-12-28; POOL_JOIN below): each chance 0 (adding nothing to a section's claim total), a
  // joined member roaming everywhere a world beast can appear and met most on and near its home ground; never passing. Listed last.
  // The Gnomon (gnomon.ts): at home on the Dune Sea and the ash lands; it slides home to the Dune Sea and sinks into the sand.
  gnomon: GNOMON_PROFILE,
  // The Lodestar Keel (lodestar-keel.ts): at home on the Scattered Isles, the skyway sections and great-tree country; it rises home
  // into the sky over the isles and open water.
  lodestarKeel: KEEL_PROFILE,
  // The Errata (errata.ts): at home in keep country, hamlets' outskirts and the Pentagons. It never retreats on foot: it scatters and is gone.
  errata: ERRATA_PROFILE,
  // The Stormwheel (stormwheel.ts): at home on the Snowpeak Range, the Shattered Coast and the open plains; it flies home over everything to the mountains.
  stormwheel: STORMWHEEL_PROFILE,
  // The Sidelong (sidelong.ts): at home on the Stalker's ground (the Blight Mire, the Sunken Fen) and the deep woods; it fades home to the Blight Mire.
  sidelong: SIDELONG_PROFILE,
  // The new kin of POOL version 5 (Tim, 2026-12-29; NEW_BEAST_KIN below): each chance 0, a joined member (POOL_JOIN) from version 5 only.
  // Gnashmane (gnashmane.ts): a red lion-bodied cat with a long bony snout; at home on the savanna, the Painted Hills and the Oasis
  // Ergs; it walks home to a canyon and is never seen passing. One of the Questing Beast's outriders; it hunts beside the Stalker.
  gnashmane: {
    kind: GNASH_KIND, name: GNASH_PROFILE.name, chance: 0, minDepth: 6, cooldownSlain: 26, cooldownEscaped: 30,
    hitsToKill: GNASH_PROFILE.hitsToKill, hpPerLevel: GNASH_PROFILE.hpPerLevel, damageShare: GNASH_PROFILE.damageShare, speed: GNASH_PROFILE.speed, attackGap: GNASH_PROFILE.attackGap, staggerResistance: GNASH_PROFILE.staggerResistance, rewardMarks: 215, rewardPerLevel: 21,
    home: "canyon", retreatMoves: "walk",
    flee: "Gnashmane snaps its long jaws at you one last time, turns, and lopes off toward the canyons, its mane flattening as it goes.",
    homeLine: "Gnashmane slides down into the canyon on its belly like a crocodile into a river, and is gone among the rocks.",
    arrive: "The grass here is flattened in long side-to-side furrows, and there are bones about, cracked open and licked clean. Something red raises a heavy mane out of the grass and opens a long pale snout full of crossing teeth. Gnashmane is here, and it is hungry.",
    slain: "Gnashmane sinks down, its jaws working at nothing; its quills settle flat, one by one, and it lies still.",
    gone: "Gnashmane has eaten its fill of you. It lopes away along the Questing Beast's old trail; somewhere else, something will be torn open.",
  },
  // Lumenlynx (lumen-lynx.ts; Tim, 2026-12-29): a joined member of POOL version 5, at home in the lunar, frost and crystal lands and
  // the alien biome; the Questing Beast's outrider. It streaks home over the ground to the high peaks.
  lumenLynx: LYNX_PROFILE,
  // The Joka (kaiju.ts; Tim, 2026-12-29): a joined member of POOL version 5 (POOL_JOIN below), chance 0, never passing. At home on
  // the ash lands and the coasts; it walks home to the ash lands through everything.
  kaiju: KAIJU_PROFILE,
  // The Rendhorn (rendhorn.ts; Tim, 2026-12-31): the Questing Beast's capture-scene brute as a creature of its own, at the Questing Beast's
  // tier (its health and blows the Questing Beast's own: the row's `health` and `damage` rules). Never a pool member (poolEligible), never
  // passing, never pursuing (as the Questing Beast holds its section): its own roll by the Questing Beast's rules (rendhornClaim below).
  // It flies home to the ash lands over everything. Listed last, so every older
  // beast keeps its place in WORLD_BEAST_IDS (sweeps that index it, the golden digests among them, read as before).
  [REND_ID]: REND_PROFILE,
  // The Elderthorn (elderthorn.ts; Tim, 2027-01-01): a towering walking tree, a joined member of POOL version 6 (POOL_JOIN below), chance 0,
  // never passing, no lair. Met only in and beside wooded country (the Deepwood, the jungles, the Amberwood, the Karst Jungle, the Petrified
  // Wood); it walks home to the deep woods. Listed last (after the Rendhorn), so every older beast keeps its place in WORLD_BEAST_IDS.
  [ELDER_ID]: ELDER_PROFILE,
};
export const WORLD_BEAST_IDS = Object.keys(WORLD_BEASTS);
// The dinosaurs' roaming (Tim, 2026-11-28: "make the dinosaurs incredibly rare in the inner ring, and then in the far out they can be
// more common, they can share the regular world beast cadence"). For the `kinds`, a section's claim chance is its row's `chance` times
// `inner` inside the far realms' line (far-realms.ts farDistance from Ember Refuge below FAR_REALMS.start, the line BEAST_HOMELANDS
// uses), and `far` at or beyond it: the regular world-beast cadence (.025, the Briar Stag's). Far out the combined per-section chance
// stays under encounter-pacing's bound (.27 after ENCOUNTER.chanceScale, raised from .235 with Tim's approval, 2026-11-28: the twelve
// other rows sum to .285, so four at .025 make .2695). Their roll is drawn at `resolution` steps (the others' at 1000), so the inner chances stay exact.
// Every other beast's roll is unchanged, and the dinosaurs are listed last, so none of them takes a section from an older beast.
// The Ancient Ankylosaurus (Tim, 2026-12-02) joins them; the five share the same far-out budget: `far` .02 (was .025 for four), so the
// far ring's combined chance stays exactly .2695 (the twelve other rows .285 + five × .02 = .385, × .7) and the cap is not raised.
export const DINO_ROAMING = { inner: .1, far: .02, kinds: ["wildStego", "spinoRex", "earthApato", "pachy", "ankylo"], resolution: 1e6 };
export const isDinoRoamer = (id) => DINO_ROAMING.kinds.includes(id);
// The world-beast pool (Tim, 2026-12-05: "All the world bosses will just go into a pool. Once you reach the necessary tiers, you have a
// rare chance of getting any world boss... It's fun to see what you get"). It replaces the Machine Queen's vacancy (2026-12-04), which
// the King Cobra shared. A section a beast could claim (the buffer between meetings full, no beast or Questing Beast there) rolls ONCE:
// - the TOTAL: the chance some beast claims it is what the rows' own rolls gave together, 1 − Π(1 − p) over the beasts ELIGIBLE here,
//   each p its row's claim chance (beastClaimChance: the dinosaurs' ring rule) × encounterChance. A beast busy elsewhere (holding a
//   section, retreating) or cooling down counts at `busyShare` of its p from Aperture tier `busyFrom` (0 below it): before, its own roll
//   was lost while it was busy, and from that tier the Queen's vacancy took back half of those sections (its share .5); so the totals
//   stay what they were, ring by ring and tier by tier (the report's table);
// - the PICK: one beast among the eligible ones that are FREE, by `weight` (1 each: none is systematically rarer; the dinosaurs keep
//   Tim's ring rule, `dinoInner` of a share inside the far realms' line, 2026-11-28). A beast with chance 0 (the Machine Queen, the
//   King Cobra) adds nothing to the total and is picked as often as any other.
// ELIGIBLE (gates, never frequencies): its row's minDepth; its Aperture tier (BEAST_APERTURE); its homeland (BEAST_HOMELANDS: the Doom
// Chaser only beyond his line); ground it could stand on and retreat from in this section (placementRegions: the sea for the marine beasts).
// Hashed (the seed, the section, `n` the sum of every beast's cycle, so a new hunt rolls afresh): no Math.random. Claims are stored
// (save.worldBeasts[id].active), never derived from the section, so a beast already holding a section, retreating or cooling keeps it;
// lairs, statues and everything else saved are untouched. A new beast joins by its row alone: the pool is WORLD_BEAST_IDS.
// `busyFrom`: the Aperture tier from which busy beasts count at `busyShare` (the Machine Queen's tier, where the vacancy began: below it
// nothing took a busy beast's sections back, so a busy beast counts nothing there and every tier's total stays as it was).
// Version 2, the rotation (Tim, 2026-12-26: "bosses that you haven't fought in a while get a higher, boosted chance"): the PICK's weight of
// each free eligible beast is its weight above times its `rotation` boost, 1 + min(maxBoost − 1, sections / perSections), `sections`
// the new sections the Wayfarer has entered since its last hunt ended (a kill, an escape, a catch or a devouring: beastRotationMet),
// and `unmetBoost` for a beast whose hunt has never ended. The TOTAL is unchanged (which sections some beast claims), so the
// rotation moves only which beast it is. The rolls are version 1's (poolRoll below), and a save pinned to version 1 (beastRotation.v
// below 2; none since this release: freshSave and migrateSave pin 2) has no boost, so it claims exactly as before; claims already made are stored and
// never rolled again, and nothing generated for a section changes.
// Version 3, the roam (Tim, 2026-12-27: "all these bosses should be like the other bosses that just roam the world... you should see
// these world beasts in tiles you've walked before"): the fresh-ground members (POOL_FRESH below, the Unfolder and the Wandering
// Belfry) become ordinary roaming members, eligible on every section, explored or not, from their rings. They still join by replacement
// (their own hashed roll, poolFreshRoll, the share of the whole pick their weight is), so every section they do not take goes to the very
// beast version 2 gave it (exactly so where the dinosaurs' mean boost is as it was, as on a journey that has met no beast); their weight is `roam.weight` (the other world beasts' 1), times `roam.home` on their home ground (a mild
// boost, never a lock: the Lumen Wilds for the Unfolder, keep country for the Belfry), times their rotation boost; and they count in the
// dinosaurs' mean boost as any other non-dinosaur does. `upgrade`: a save at this version or above (none below 2 in play: version 1 is
// pinned only by tests) moves up to this version as it is normalised (ensureBeastRotation), so a journey already on its way roams
// with them from its next roll; claims already made, retreats, hunts and the met and slain records are stored and never rolled again.
// Version 4, the world bosses (Tim, 2026-12-28: each "roams everywhere a world beast can appear... and has a much higher incidence on
// and near its home ground"): five JOINED members (POOL_JOIN below: the Gnomon, the Lodestar Keel, the Errata, the Stormwheel and the
// Sidelong) take a section by replacement, as the late and roaming members do: each its own hashed roll (poolJoinRoll), its weight's
// share of the whole pick, on every section it is eligible for (its ring, its Aperture tier), and only from its row's `from`. Below it
// a joined member is no candidate at all, so version 3 (pinned only by tests) claims exactly as release 1492 did (a golden digest,
// tests/world-bosses-pool.test.ts); on version 4 every section none of them takes goes to the very beast version 3 gave it (they never
// count in the dinosaurs' mean boost). A save on version 2 or 3 moves up as it is normalised (`upgrade`); claims already made,
// retreats, cooldowns, hunts and the met and slain records are kept.
export const POOL = { version: 6 /* version 6 (2027-01-01): the Elderthorn joins as a POOL_JOIN member from 6; version 5 (2026-12-29): the new kin (NEW_BEAST_KIN) from 5 */, rolls: 1 /* the rolls' hash namespace, version 1's in every version */, busyShare: .5, busyFrom: 8, resolution: 1e6, weight: { dinoInner: DINO_ROAMING.inner },
  rotation: { from: 2, perSections: 400, maxBoost: 3, unmetBoost: 3 }, upgrade: { from: 2 },
  roam: { from: 3, weight: 1, home: { unfolder: 1.5, belfry: 1.5 } } };
// save.beastRotation: { v, sections, lastMet: { [beast id]: sections at its last hunt's end } } (additive at schema 14; unknown fields kept).
// An older save starts its count at its explored sections, and a beast it has already fought (slain or escaped) counts as met then;
// one never fought starts at `unmetBoost`.
export function ensureBeastRotation(save) {
  const whole = (v) => Math.max(0, Math.floor(Number(v) || 0)), had = save.beastRotation;
  if (had && typeof had === "object" && !Array.isArray(had)) { // normalised in place (called on every section load: no new record)
    had.v = Math.max(1, whole(had.v)); if (had.v >= POOL.upgrade.from && had.v < POOL.version) had.v = POOL.version; had.sections = whole(had.sections); // POOL version 3: a journey on version 2 roams with the Unfolder and the Belfry; version 4: with the world bosses too
    if (!had.lastMet || typeof had.lastMet !== "object" || Array.isArray(had.lastMet)) had.lastMet = {};
    for (const k of Object.keys(had.lastMet)) { const v = Number(had.lastMet[k]); if (Number.isFinite(v)) had.lastMet[k] = Math.min(had.sections, whole(v)); else delete had.lastMet[k]; }
    return had;
  }
  const sections = Object.keys(save.explored && typeof save.explored === "object" ? save.explored : {}).length, lastMet = {};
  for (const id of WORLD_BEAST_IDS) { const q = save.worldBeasts?.[id]; if (whole(q?.slain) + whole(q?.escaped) > 0) lastMet[id] = sections; }
  return (save.beastRotation = { v: POOL.version, sections, lastMet });
}
export const poolVersion = (save) => Math.max(1, Math.floor(Number(save?.beastRotation?.v) || 1));
// A new section entered (game.ts, the first visit of an overworld section).
export function beastRotationSection(save) { const r = ensureBeastRotation(save); r.sections += 1; return r.sections; }
// A hunt ended: the beast was met.
export function beastRotationMet(save, id) { const r = ensureBeastRotation(save); r.lastMet[id] = r.sections; return r; }
// Its rotation boost (1 below the rotation's version). Pure.
export function rotationBoost(save, id, version = poolVersion(save)) {
  const T = POOL.rotation; if (version < T.from) return 1;
  const r = save?.beastRotation, at = r?.lastMet?.[id]; if (!Number.isFinite(at)) return T.unmetBoost;
  return 1 + Math.min(T.maxBoost - 1, Math.max(0, (Number(r.sections) || 0) - at) / T.perSections);
}
// Whether beast `id` may be met at section (rx, ry) at all (its gates, not whether it is free). Pure.
export function poolEligible(save, id, rx, ry) {
  const B = WORLD_BEASTS[id]; return !!B && id !== REND_ID /* the Rendhorn: its own roll (rendhornClaim), never the pool's */ && Math.abs(rx) + Math.abs(ry) >= B.minDepth && beastUnlocked(save, id) && beastRoamsAt(id, rx, ry);
}
// Its pick weight there. Pure.
export function poolWeight(id, rx, ry) { return isDinoRoamer(id) && farDistance(Number(rx) || 0, Number(ry) || 0) < FAR_REALMS.start ? POOL.weight.dinoInner : 1; }
// The pool's cycle: every hunt that ends (a kill, an escape, a wander) moves it, so a section rolls afresh after one.
export function poolCycle(save) { let n = 0; for (const id of WORLD_BEAST_IDS) if (id !== REND_ID /* its hunts are its own roll's: the pool's hashes never move with them */) n += Math.max(0, Math.floor(Number(save.worldBeasts?.[id]?.cycle) || 0)); return n; }
// The rolls keep version 1's hashes (POOL.rolls) in every version: the rotation changes only the pick's weights (rotationBoost), never whether a
// section is claimed, and where every boost is equal (a fresh journey) the very beast version 1 would pick.
export function poolRoll(save, rx, ry) { return (hashSeed(`${save.seed}:world-beast:pool:v${POOL.rolls}:${poolCycle(save)}:${rx}:${ry}`) % POOL.resolution) / POOL.resolution; }
export function poolPickRoll(save, rx, ry) { return (hashSeed(`${save.seed}:world-beast:pool-pick:v${POOL.rolls}:${poolCycle(save)}:${rx}:${ry}`) % POOL.resolution) / POOL.resolution; }
// A free beast's pick weight: its weight there times its rotation boost (version 2).
export const poolPickWeight = (save, id, rx, ry, v = poolVersion(save)) => poolWeight(id, rx, ry) * rotationBoost(save, id, v);
// The total chance from `ids` (eligible beasts), `free(id)` true for the free ones. Pure.
export function poolTotal(save, ids, free, rx, ry) {
  const busy = apertureTier(save?.perception?.aperture || 0) >= POOL.busyFrom ? POOL.busyShare : 0;
  let none = 1; for (const id of ids) none *= 1 - Math.min(1, beastClaimChance(id, rx, ry) * encounterChance(save)) * (free(id) ? 1 : busy);
  return 1 - none;
}
// Which beast (if any) claims section (rx, ry) from the pool. `free(id)`: not holding, retreating or cooling. `ground(id)`: it has
// ground here (placementRegions), asked only when the roll is low enough to need it. Pure but for `ground`'s own work.
export function poolClaim(save, rx, ry, free, ground = () => true, v = poolVersion(save), fresh = false) {
  const ids = WORLD_BEAST_IDS.filter((id) => poolEligible(save, id, rx, ry) && (!POOL_JOIN[id] || v >= POOL_JOIN[id].from)), r = poolRoll(save, rx, ry); // POOL version 4: a joined member is no candidate before its row's `from`
  if (!ids.length || r >= poolTotal(save, ids, free, rx, ry)) return null; // most sections stop here, with no ground work done
  const here = ids.filter(ground); if (!here.length || r >= poolTotal(save, here, free, rx, ry)) return null;
  const roam = v >= POOL.roam.from; // POOL version 3: the fresh-ground members roam every section, and count in the dinosaurs' mean
  const open = here.filter(free), base = open.filter((id) => !POOL_LATE.includes(id) && !POOL_FRESH_IDS.includes(id) && !POOL_JOIN[id]);
  // the dinosaurs take no boost of their own (Tim, 2026-12-27: "the boost should leave the dinosaurs out"): each is weighted at the others'
  // mean boost in this pick, so their share of meetings is exactly version 1's, never raised by being rarely met and never lowered
  let others = 0, count = 0; for (const id of open) if (!isDinoRoamer(id) && !POOL_JOIN[id] && (roam || !POOL_FRESH_IDS.includes(id))) { others += rotationBoost(save, id, v); count++; } const dinoBoost = count ? others / count : 1;
  const weight = (id) => isDinoRoamer(id) && v >= POOL.rotation.from ? poolWeight(id, rx, ry) * dinoBoost : poolPickWeight(save, id, rx, ry, v);
  let sum = 0; for (const id of base) sum += weight(id);
  let pick = null; if (sum > 0) { let k = poolPickRoll(save, rx, ry) * sum; for (const id of base) { k -= weight(id); if (k < 0) { pick = id; break; } } pick ||= base[base.length - 1]; }
  // a late member takes the section from the pick, at its own hashed roll, its weight's share of the whole (so it is picked as often as any
  // other free beast, and every section it does not take goes to the very beast it went to before it joined)
  for (const id of POOL_LATE) { if (!open.includes(id)) continue; const w = weight(id); sum += w; if (poolLateRoll(save, id, rx, ry) * sum < w) pick = id; }
  if (fresh || roam) for (const id of POOL_FRESH_IDS) { if (!open.includes(id)) continue; const w = (roam ? poolRoamWeight(save, id, rx, ry) : poolFreshWeight(save, id, rx, ry)) * rotationBoost(save, id, v); /* boosted as any beast is (POOL version 2), so its share holds */ sum += w; if (poolFreshRoll(save, id, rx, ry) * sum < w) pick = id; } // POOL_FRESH: ground never entered only before version 3; every section from it
  for (const id of POOL_JOIN_IDS) { if (!open.includes(id)) continue; /* `open` holds a joined member only from its `from` */ const w = poolJoinWeight(save, id, rx, ry) * rotationBoost(save, id, v); sum += w; if (poolJoinRoll(save, id, rx, ry) * sum < w) pick = id; } // POOL version 4: the world bosses, everywhere, most at home
  return pick;
}
// Joined members (POOL version 4, 2026-12-28), in joining order. `from`: the POOL version it joins at. `home` and `elsewhere`: its pick
// weight on and off its home ground (poolJoinHome), in the other world beasts' unit (each weighs 1, times its rotation boost): the
// share of the sections some beast claims that it takes is its weight over the sum of the free beasts' there. `ground`: its home
// ground, its own module's row (where it lives; `version` also names its roll's stream). Homes (Tim, 2026-12-28): the Gnomon the Dune
// Sea and the ash lands; the Lodestar Keel the isles, the skyways and great-tree country; the Errata keep country, hamlets' outskirts
// and the Pentagons; the Stormwheel the peaks, the coast and the open plains; the Sidelong the fens, the mire and the deep woods.
// `reach`: a section within that many sections of its ground counts as home too ("on and near"): one for the compact grounds (the Dune
// Sea and the ash lands, the fens and the deep woods); none for the Keel's and the Stormwheel's, already wide scatters of patches (isles,
// sky stairs and tree country; peaks, coast and plains), where a margin would make half the world home, nor for the Errata's, whose
// row reaches out from a keep itself. The expected meetings per 1000 sections are tests/world-bosses-pool.test.js?v=r1576-4ffd8866bdf4's.
export const POOL_JOIN = Object.freeze({
  gnomon: Object.freeze({ from: 4, home: 4, elsewhere: .5, reach: 1, ground: GNOMON_POOL }),
  lodestarKeel: Object.freeze({ from: 4, home: 4, elsewhere: .5, reach: 0, ground: KEEL_POOL }),
  errata: Object.freeze({ from: 4, home: 4, elsewhere: .5, reach: 0, ground: ERRATA_POOL }),
  stormwheel: Object.freeze({ from: 4, home: 4, elsewhere: .5, reach: 0, ground: STORMWHEEL_POOL }),
  sidelong: Object.freeze({ from: 4, home: 4, elsewhere: .5, reach: 1, ground: SIDELONG_POOL }),
  // POOL version 5 (2026-12-29): the new kin, as the world bosses join (their own hashed roll, by replacement), only from version 5, so
  // version 4 claims exactly as release 1520 did. Gnashmane: a full world beast, heavier at home (the savanna, the Painted Hills, the
  // Oasis Ergs, and the sections beside them) than elsewhere.
  gnashmane: Object.freeze({ from: 5, home: 3, elsewhere: .6, reach: 1, ground: GNASH_POOL }),
  lumenLynx: Object.freeze({ from: 5, home: 4, elsewhere: .5, reach: 0, ground: LYNX_POOL }), // Lumenlynx (2026-12-29): the lunar, frost and crystal lands and the alien biome
  kaiju: Object.freeze({ from: 5, home: 4, elsewhere: .5, reach: 1, ground: KAIJU_POOL }), // the Joka (POOL version 5): the ash lands and the coasts, and a section round them
  // POOL version 6 (2027-01-01): the Elderthorn, only from version 6 (so version 5 claims exactly as release 1573 did: a golden digest,
  // tests/elderthorn.test.ts). Tim (2027-01-02: "like the other world beasts, it can roam the world"): rare anywhere (`elsewhere` .5, the
  // world bosses' "rare elsewhere"), eight times as likely in and a section beside wooded country (`home` 4), as the Sidelong by its fens.
  [ELDER_ID]: Object.freeze({ from: 6, home: 4, elsewhere: .5, reach: 1, ground: ELDER_POOL }),
});
// The new kin (Tim, 2026-12-29): three world beasts that answer one another's fights (each its own module's join: gnashmane.ts GNASH_JOIN
// for Gnashmane). The shared marker on a joiner is `kinJoinOf` (its prey's id). The two cats (Lumenlynx and Gnashmane) are
// also the Questing Beast's outriders and hunt alongside the Stalker; the third joins its kin only.
export const NEW_BEAST_KIN = Object.freeze(["lumenLynx", "gnashmane", "kaiju"]);
// The two cats, the Questing Beast's outriders (Lumenlynx's join, lumen-lynx-join.ts, reads it; Gnashmane's keeps its own rule).
export const NEW_BEAST_OUTRIDERS = Object.freeze(["lumenLynx", "gnashmane"]);
// A kin joiner she fells (Tim, 2026-12-29: "a joiner that she kills now gives a reward"): the same credit as its own hunt's fall, once a
// body. The kill is counted as any (bestiary-lore.ts noteCodexKill: research, Beastmaster, the Forge's kill gates); game.ts kinJoinerReward
// adds its Echo (once, as a first fall's) and its boss material (boss-skins.ts bossMaterialDrop `joiner`); this pays `bounty` of its
// world-beast bounty (half: the fight was another beast's hunt) and keeps the ledger. Its own hunt is untouched (no cycle, no cooldown,
// no slain count): it was never on it. The ledger (save.worldBeasts[id].kinPaid, the last `ledger` joiner ids, and `kinSlain`, a count;
// additive, written only once one falls, normalised in ensureWorldBeasts) and the body's own `kinPaid` mean a body is never paid twice,
// whatever reload or rejoin follows.
export const KIN_REWARD = Object.freeze({ bounty: .5, ledger: 8 });
export function kinJoinerSpoils(save, e) {
  const id = e?.kind; if (!save || !e?.kinJoinOf || !NEW_BEAST_KIN.includes(id) || !WORLD_BEASTS[id] || e.summonedBy || e.illusion || e.caught || e.kinPaid) return null;
  ensureWorldBeasts(save, false); const q = save.worldBeasts[id], key = String(e.id || ""); if (!q || !key) return null;
  if (Array.isArray(q.kinPaid) && q.kinPaid.includes(key)) { e.kinPaid = true; return null; }
  e.kinPaid = true; const paid = Array.isArray(q.kinPaid) ? q.kinPaid : (q.kinPaid = []); paid.push(key); while (paid.length > KIN_REWARD.ledger) paid.shift();
  q.kinSlain = Math.max(0, Math.floor(Number(q.kinSlain) || 0)) + 1;
  const B = WORLD_BEASTS[id], marks = Math.max(0, Math.round((B.rewardMarks + B.rewardPerLevel * (Number(save.level) || 1)) * KIN_REWARD.bounty));
  save.currency = (Number(save.currency) || 0) + marks;
  return { id, name: B.name, marks };
}
export const POOL_JOIN_IDS = Object.freeze(Object.keys(POOL_JOIN));
export function poolJoinRoll(save, id, rx, ry) { return (hashSeed(`${save.seed}:world-beast:pool-join:v${POOL_JOIN[id].ground.version}:${id}:${poolCycle(save)}:${rx}:${ry}`) % POOL.resolution) / POOL.resolution; }
// Its weight at section (rx, ry): `home` on or near its home ground, else `elsewhere`. Pure.
export const poolJoinWeight = (save, id, rx, ry) => { const J = POOL_JOIN[id]; return J ? (poolJoinHome(save, id, rx, ry) ? J.home : J.elsewhere) : 0; };
// Whether section (rx, ry) is joined member `id`'s home: its ground there or within its `reach`. Pure.
export function poolJoinHome(save, id, rx, ry) { const J = POOL_JOIN[id]; if (!J) return false; const x = Number(rx) || 0, y = Number(ry) || 0, R = J.reach || 0;
  for (let d = 0; d <= R; d++) for (let dy = -d; dy <= d; dy++) for (let dx = -d; dx <= d; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === d && poolJoinGround(save, id, x + dx, y + dy)) return true; // its own section first, then each ring out
  return false; }
// Whether section (rx, ry) is joined member `id`'s own ground (its row, `ground`): a section of one of its `biomes` (landscape.ts biomeFor),
// or of one of its `regions` (sectionRegion at `regionVersion`), but for a `bare` row (the Stormwheel's open plains) its regions only where
// no biome lies; `sky` (the Lodestar Keel): a section holding a sky stair to the skyways (skylands.ts skylandSection at that place);
// `near` (the Errata): within `keep` sections of an Overland Castle (landscape.ts castleSection) or `hamlet` sections of a hamlet
// (settlements.ts hamletSection: its outskirts); `pentagon`: inside a Pentagon's footprint (pentagon.ts, by its roll alone). Pure.
export function poolJoinGround(save, id, rx, ry) { const P = POOL_JOIN[id]?.ground, x = Number(rx) || 0, y = Number(ry) || 0; if (!P) return false;
  const b = biomeFor(save.seed, x, y); if (P.biomes.includes(b)) return true;
  if (P.regions.length && !(P.bare && b) && P.regions.includes(sectionRegion(save.seed, x, y, P.regionVersion).type)) return true;
  return (!!P.sky && skylandSection(save.seed, x, y, P.sky)) || (!!P.near && nearGround(save.seed, x, y, P.near)) || (!!P.pentagon && pentagonGround(save.seed, x, y)); }
function nearGround(seed, x, y, N) { const R = Math.max(N.keep || 0, N.hamlet || 0);
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const d = Math.max(Math.abs(dx), Math.abs(dy)); if (d <= (N.keep || 0) && castleSection(seed, x + dx, y + dy)) return true; if (d <= (N.hamlet || 0) && hamletSection(seed, x + dx, y + dy)) return true; }
  return false; }
function pentagonGround(seed, x, y) { const c = pentagonCentre(x, y); return !!c && pentagonAt(seed, c.cx, c.cy, () => true); }
// Late members of the pool (2026-12-18): beasts that join the pick by replacement, so no section any older beast would claim changes hands
// unless the late one takes it. Thunderbelly (sky-whale.ts) and the Aeromantle (great-octopus.ts), in that order. Their roll is their own (hashed: no Math.random).
export const POOL_LATE = Object.freeze(["skyWhale", "greatOctopus"]);
// Fresh-ground members (2026-12-26): beasts that join the pick by replacement, as the late ones do, but (before POOL version 3, which
// makes them ordinary roaming members: POOL.roam) ONLY on a section entered for the first time (worldBeastFor: save.explored has no record of it), so a section any journey has entered is claimed exactly as it was. Their
// roll is their own, keyed by their row's version (unfolder.ts UNFOLDER_POOL.version, never POOL.version: a pool change elsewhere leaves
// it alone); their weight is their row's (UNFOLDER_POOL.weight, `lumen` in their favoured region). The Unfolder (unfolder.ts).
// The Wandering Belfry (belfry.ts BELFRY_POOL) joins second, its own roll (its row's version); its favoured ground is keep country (within
// `castleNear` sections of an Overland Castle, landscape.ts castleSection), where it weighs `castle`.
export const POOL_FRESH = Object.freeze({ unfolder: UNFOLDER_POOL, belfry: BELFRY_POOL });
export const POOL_FRESH_IDS = Object.freeze(Object.keys(POOL_FRESH));
export function poolFreshRoll(save, id, rx, ry) { return (hashSeed(`${save.seed}:world-beast:pool-fresh:v${POOL_FRESH[id].version}:${id}:${poolCycle(save)}:${rx}:${ry}`) % POOL.resolution) / POOL.resolution; }
// Whether section (rx, ry) is fresh-ground member `id`'s home ground: keep country (within `castleNear` sections of an Overland Castle) for
// the Belfry, its row's `region` for the Unfolder. Pure.
export function poolFreshHome(save, id, rx, ry) { const P = POOL_FRESH[id], x = Number(rx) || 0, y = Number(ry) || 0;
  if (P.castleNear) { for (let dx = -P.castleNear; dx <= P.castleNear; dx++) for (let dy = -P.castleNear; dy <= P.castleNear; dy++) if (castleSection(save.seed, x + dx, y + dy)) return true; return false; } // keep country (the Belfry)
  return !!P.region && sectionRegion(save.seed, x, y, P.regionVersion).type === P.region; }
// Its weight before version 3 (its row's `castle` or `lumen` at home, else its row's `weight`). Pure.
export function poolFreshWeight(save, id, rx, ry) { const P = POOL_FRESH[id]; return poolFreshHome(save, id, rx, ry) ? (P.castleNear ? P.castle : P.lumen) : P.weight; }
// Version 3's weight of a former fresh-ground member: `roam.weight`, times `roam.home` on its home ground (poolFreshHome). Pure.
export function poolRoamWeight(save, id, rx, ry) { const R = POOL.roam; return R.weight * (poolFreshHome(save, id, rx, ry) ? R.home[id] ?? 1 : 1); }
export function poolLateRoll(save, id, rx, ry) { return (hashSeed(`${save.seed}:world-beast:pool-late:v${POOL.rolls}:${id}:${poolCycle(save)}:${rx}:${ry}`) % POOL.resolution) / POOL.resolution; }
// The chance beast `id` claims section (rx, ry) when free (before encounterChance).
export function beastClaimChance(id, rx, ry) {
  const B = WORLD_BEASTS[id]; if (!B) return 0; if (!isDinoRoamer(id)) return B.chance;
  return farDistance(Number(rx) || 0, Number(ry) || 0) >= FAR_REALMS.start ? DINO_ROAMING.far : B.chance * DINO_ROAMING.inner;
}
// Its roll for that section in that cycle, in [0, 1): claimed when below beastClaimChance × encounterChance.
export function beastClaimRoll(save, id, cycle, rx, ry) {
  const h = hashSeed(`${save.seed}:world-beast:${id}:v1:${cycle}:${rx}:${ry}`), n = isDinoRoamer(id) ? DINO_ROAMING.resolution : 1000;
  return (h % n) / n;
}
// Beasts that keep to a homeland (release 760; Tim, 2026-11-05: "The Doom Chaser should still just remain in the Stillworks. That's
// just his place"), refined the same day: "the Doom Chaser can appear only in the Pentagon [Stillworks] - but if you go out past one
// thousand he can appear as a normal world boss, and then if you kill him past a thousand you'll get the quest for his home territory
// ... Also, you can just stumble onto his territory, and it'll function like the other monsters". `home` is where he always is (the
// Stillworks' finale is measured from his WORLD_BEASTS row, pentagon-arena.ts); `beyond` is the straight-line distance from Ember
// Refuge (far-realms.ts farDistance; the far realms' own `start`) past which he is an ordinary world beast: he claims sections, passes
// through, comes home to his far domain (all far domains lie beyond it) and a kill there opens its quest (openFarQuest). Inside it no
// section is claimed for him, he never passes through, he does not follow the Wayfarer in across the line, and a retreat begun beyond it
// heads for ground beyond it. A hunt already under way inside it (from before release 760) runs its course; nothing earned is touched.
export const BEAST_HOMELANDS = { doomChaser: { home: "stillworks", beyond: FAR_REALMS.start } };
export const beastRoams = (id) => !BEAST_HOMELANDS[id]; // roams everywhere (no homeland)
// Whether beast `id` may be met on the land at section (rx, ry).
export const beastRoamsAt = (id, rx, ry) => { const H = BEAST_HOMELANDS[id]; return !H || farDistance(Number(rx) || 0, Number(ry) || 0) >= H.beyond; };
// Release 714 (Tim, 2026-11-03: "if you're fighting the stag, and the stalker comes in, or if you're fighting the stalker, and the
// stag comes in, then [they] should get distracted... play together for a little bit... because their buddies"): when both are
// within `range` of each other they forget the Wayfarer for `time` s and circle each other, butting and leaping (blows still land on
// them); then they remember, and it can happen again after `gap` s.
export const BEAST_PLAY = { range: 9, time: 8, gap: 45, radius: 2.2, spin: 1.7, speed: 6,
  start: "The Briar Stag and the Stalker see each other, and forget you: they circle, butting and leaping, like old friends at play.",
  end: "The game ends. The Briar Stag and the Stalker remember you." };
// Release 708 (Tim, 2026-11-03: "the moth... his chrysalis can appear on the great trees... hanging from a branch and if you attack it
// enough it will drop and then... it can start harassing you in the tree. But if you go down to the ground, you can just have the
// normal fight with it"): on a great tree's branch, now and then, while the Moth is free and the Wayfarer's Aperture has opened it,
// hangs its chrysalis. Fell it (`hits` of the Wayfarer's blows) and the Moth hatches: its hunt begins in that section. While the
// Wayfarer stays up in the tree it only harries them (`harass`); on the ground it fights as it always does.
export const CHRYSALIS = { version: 1, chance: .45, hits: 10, harass: ["mothSpiral", "mothSwarm", "mothDust", "mothGust", "mothThreads", "mothThreadBlast"],
  found: "Something hangs from a branch of the great tree: a chrysalis of grey ash, warm, its seams glowing. Something inside is waiting.",
  hatch: "The chrysalis tears loose and falls, and splits in a burst of ash: the Ashen Moth unfolds its wings." };
export function mothChrysalisFor(save, map, rx, ry) {
  ensureWorldBeasts(save, false); const q = save.worldBeasts.ashenMoth, cn = map?.canopy;
  if (!cn?.top || map.settlement || q.active || q.cooldown > 0 || !beastUnlocked(save, "ashenMoth")) return null;
  if ((hashSeed(`${save.seed}:moth-chrysalis:v1:${q.cycle}:${rx}:${ry}`) % 1000) / 1000 >= CHRYSALIS.chance) return null;
  const branches = (map.tiles || []).filter((t) => t.kind === "canopyBranch" && t.elev > 0 && !t.slope).sort(byHash((a) => `chrysalis:${a.x},${a.y}`));
  const at = branches[0]; if (!at) return null;
  return { id: `moth-chrysalis:${q.cycle}:${rx},${ry}`, kind: "mothChrysalis", x: at.x, y: at.y, boss: false, mothChrysalis: true, traits: [] };
}
// One exact shared marine classification for encounter placement, movement, attack variants and scars.
// Lake, river, swamp, dungeon water and shallows retain their existing behavior.
export const isMarineTile = (tile) => tile?.kind === "ocean" || tile?.kind === "deepOcean";
const astralSpawnWater = tile => ['ocean','deepOcean','lakeWater','river','dungeonWater','shallows','swampWater','mireWater','toxicWater'].includes(tile?.kind) && !tile.structure && !tile.buildingId && !tile.environment && !tile.pit;
export const marineTileOpen = (tile) => isMarineTile(tile) && !tile.structure && !tile.buildingId && !tile.environment && !tile.pit;

// Release 239 (Tim, 2026-10-20): a beast that has neither killed the Wayfarer nor died within its engagement window
// (BEAST_ENGAGEMENT; until 2026-11-18 its `patience`, seconds of fighting in its section) gives up and retreats home: invulnerable, finding its way across the land (see RETREAT_GROUND),
// section after section, until it reaches its home ground and goes into it. The Wayfarer can follow and watch;
// stop following and it is gone. Homes: a section that has one (`section`), and in it the ground it goes into (`tile`,
// or `object`). Later beasts name theirs here too: the Void Walker a dungeon, the Psychic Crystal water, the Mountain
// Turtle a canyon, the Nanobot Knight glass.
export const BEAST_HOMES = {
  wayglass: { name: "the nearest reachable Wayglass" },
  mire: { name: "the Blight Mire", section: (q) => q.biome === "blight" || q.biome === "swamp", tile: (t) => ["toxicWater", "swampWater", "toxicBog", "toxicMire", "mireWater"].includes(t.kind) },
  dunes: { name: "the Dune Sea", section: (q) => q.biome === "desert", tile: (t) => t.landscape === "desert" },
  water: { name: "open water", section: (q) => ["sea", "coast", "lake", "isles"].includes(q.biome), tile: (t) => ["ocean", "deepOcean", "lakeWater", "shallows", "dungeonWater"].includes(t.kind) },
  canyon: { name: "a canyon", section: (q) => q.canyon, tile: (t) => t.kind === "canyon" },
  glass: { name: "the glass", section: (q) => q.dominant === "glass", tile: (t) => t.kind === "glass" },
  dungeon: { name: "a dungeon", section: (q) => q.dungeon, object: (o) => o.kind === "dungeon" },
  firelands: { name: "the ash lands", section: (q) => q.firelands, tile: (t) => ["ash", "ember", "ashSlope", "basalt", "basaltFissure"].includes(t.kind) }, // release 706: a section of an ashfields, emberlands or volcanic region (game.ts retreatProbe)
  forest: { name: "the deep woods", section: (q) => q.forest, object: (o) => o.kind === "tree" && o.forest === true }, // release 705: a forest region's section (game.ts retreatProbe); it goes in among its trees
  keeps: { name: "the old keeps", section: (q) => q.biome === "castle", tile: (t) => ["castleCourt", "castleStair", "battlement"].includes(t.kind) }, // the Wandering Belfry (2026-12-27): an Overland Castle's section (game.ts retreatProbe: biomeFor); it stands among its walls as a ruin
  peaks: { name: "the high peaks", section: (q) => q.biome === "mountains", tile: (t) => t.landscape === "mountains" || ["snowField", "lakeIce", "alpineMeadow"].includes(t.kind) }, // the Stormwheel (2026-12-28): a Snowpeak Range section (game.ts retreatProbe: biomeFor); it settles into the summits' cloud
  lumen: { name: "the Lumen Wilds", section: (q) => q.lumen, tile: (t) => t.landscape === "alien" || ["alienMoss", "alienPlatform", "alienPool", "crystalSpire"].includes(t.kind) }, // the Unfolder (2026-12-26): a Lumen Wilds section (game.ts retreatProbe); it folds itself away over its ground
};
export const BEAST_FOREST = { regions: 5, fire: ["ashfields", "emberlands", "volcanic"] }; // fire (release 706): the regions that are the Ashen Moth's ash lands; // release 705: the Briar Stag's deep woods are sections of a forest region (landscape.ts regions from version 5, the forests' own)
// How a retreating beast crosses the land (Tim: "it should still respect the geometry of the world"): `walk` goes around
// walls, jumps chasms and needs a bridge over water; `burrow` passes under walls but not under water; `through` (the
// Mountain Turtle, too big to care) goes over everything. Its body is its own business: only the tile it walks matters.
export const RETREAT_GROUND = {
  water: new Set(["ocean", "deepOcean", "lakeWater", "swampWater", "toxicWater", "river", "dungeonWater", "water", "alienPool"]),
  chasm: new Set(["canyon", "abyss", "lava"]),
};
export function retreatPassable(t, mode) {
  if (!t) return false;
  if (mode === "through") return true;
  const water = RETREAT_GROUND.water.has(t.kind);
  if (mode === "burrow") return !water;
  return RETREAT_GROUND.chasm.has(t.kind) || (!t.blocked && !water);
}
// A path across the section (8-way, no cutting corners) from `from` to `to`, as waypoints; chasm tiles are marked `leap`.
// Null when there is no way: then it goes straight, by its own laws.
export function retreatPath(map, from, to, mode, width = 32) {
  const tiles = map?.tiles || [], height = Math.floor(tiles.length / width) || 32, cell = (x, y) => ({ x: Math.max(0, Math.min(width - 1, Math.round(x))), y: Math.max(0, Math.min(height - 1, Math.round(y))) });
  const a = cell(from.x, from.y), b = cell(to.x, to.y), key = (x, y) => y * width + x, goal = key(b.x, b.y);
  const ok = (x, y) => x >= 0 && y >= 0 && x < width && y < height && (key(x, y) === goal || retreatPassable(tiles[key(x, y)], mode));
  const prev = new Int32Array(width * height).fill(-1), queue = [key(a.x, a.y)]; prev[queue[0]] = queue[0];
  for (let i = 0; i < queue.length && prev[goal] < 0; i++) {
    const k = queue[i], x = k % width, y = Math.floor(k / width);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx, ny = y + dy; if (!ok(nx, ny) || prev[key(nx, ny)] >= 0) continue;
      if (dx && dy && (!ok(x + dx, y) || !ok(x, y + dy))) continue;
      prev[key(nx, ny)] = k; queue.push(key(nx, ny));
    }
  }
  if (prev[goal] < 0) return null;
  const cells = []; for (let k = goal; ; k = prev[k]) { cells.push(k); if (prev[k] === k) break; }
  cells.reverse();
  const out = [];
  for (let i = 1; i < cells.length; i++) { // keep the turns (and every chasm tile), drop the straight runs
    const k = cells[i], x = k % width, y = Math.floor(k / width), leap = RETREAT_GROUND.chasm.has(tiles[k]?.kind) && mode === "walk";
    const n = cells[i + 1], p = cells[i - 1], straight = n !== undefined && (n % width) - x === x - (p % width) && Math.floor(n / width) - y === y - Math.floor(p / width);
    if (!straight || leap) out.push({ x, y, ...(leap ? { leap: true } : {}) });
  }
  out.push({ x: to.x, y: to.y });
  return out;
}
// Encounter pacing (release 261; Tim, 2026-10-21: "these world bosses should be more rare... if you meet a world boss, it
// shouldn't be another world boss for... 8 tiles"). Every spawn chance (world beasts and the Questing Beast) is scaled by
// `chanceScale`, and after meeting one, no new one is claimed until the buffer is full again.
// Release 263 (Tim: "8 consecutively different tiles. They don't have to be completely new... If you go back into one of
// the tiles, the counter won't increase, but it won't decrease either"): a section counts when it is not among the last
// `newSections` different sections entered (`recent`), whether or not it was ever visited before.
// save.beastGap = { fresh, recent } (additive; a save without it starts ready).
// Release 349 (Tim, 2026-10-23: "make... the world bosses just slightly more... frequent, so I can see a few more of them"):
// the gap between meetings goes from 8 new sections to 6, and every beast's section chance from half its base to 70%.
export const ENCOUNTER = { newSections: 6, chanceScale: .7 };
export function ensureBeastGap(save) {
  const g = save.beastGap && typeof save.beastGap === "object" ? save.beastGap : {}, n = Number(g.fresh);
  const recent = (Array.isArray(g.recent) ? g.recent : []).filter((k, i, a) => typeof k === "string" && a.indexOf(k) === i).slice(-ENCOUNTER.newSections);
  save.beastGap = { ...g, fresh: Number.isFinite(n) ? Math.max(0, Math.min(ENCOUNTER.newSections, Math.floor(n))) : ENCOUNTER.newSections, recent };
  if (save.beastGap.passed !== true) delete save.beastGap.passed; // sightings (2026-11-11): a passer seen since the last meeting (additive)
  return save.beastGap;
}
// Called once per overworld section load (`key` is "rx,ry"), before any beast is placed.
export function noteSectionVisit(save, key) {
  const g = ensureBeastGap(save); key = String(key);
  if (g.recent.includes(key)) return g.fresh;
  g.recent.push(key); if (g.recent.length > ENCOUNTER.newSections) g.recent.shift();
  g.fresh = Math.min(ENCOUNTER.newSections, g.fresh + 1); return g.fresh;
}
// Release 447: a Bloodmoss meal (meals.ts) shortens the buffer and raises every section chance while it lasts.
export const encounterReady = (save) => ensureBeastGap(save).fresh >= Math.ceil(ENCOUNTER.newSections * mealLure(save).gap);
export const encounterChance = (save) => ENCOUNTER.chanceScale * mealLure(save).chance;
export function encounterMet(save) { const g = ensureBeastGap(save); g.fresh = 0; delete g.passed; } // sightings (2026-11-11): a meeting lets a passer be seen again
export const RETREAT = { search: 8, fallback: 6, speed: 2.1, inset: 1.5, fade: 1.4, lose: 3, legSeconds: 30, homeLinger: 120, wormLinger: 240 }; // release 653: legSeconds 14 → 30 (a section takes about 13 s to cross); wormLinger: an unfollowed Worm retreat ends
// Release 605 (Tim, 2026-10-31: "when the world bosses are in retreat [you] should be able to follow them across multiple tiles.
// Right now, you can only see them in one tile... They should be going to a place where they can retreat"): a retreat is no
// longer lost the moment the Wayfarer loads another section. Out of sight, the beast keeps walking home, one section every
// `legSeconds` of play (save.playSeconds), and waits in its home section `homeLinger` s before going in. It escapes only when
// the Wayfarer is more than `lose` sections from it (or goes into a dungeon). game.ts pins it on the Atlas and leaves tracks.
// Pursuit (release 259; Tim, 2026-10-21: "they should pursue you out of the tile that you meet them... The blob can just
// take one", then "three tiles max... it'll chase you 2 tiles, and then it'll stop there and then it'll chase you 1 more...
// If you don't wanna fight it within three tiles, you're obviously running away"). A fighting world beast follows the
// Wayfarer across a section edge, coming in `inset` tiles inside the gate behind them, `sections` times in all for this
// encounter (per-beast overrides below), however the crossings are spread out; then it stays where it is. Its engagement
// window (BEAST_ENGAGEMENT) keeps running the whole time. The Void Walker and the Astral Worm keep their own section rules and do not pursue.
export const PURSUIT = { sections: 3, inset: 3.5, limits: { morphingBlob: 1 }, exclude: ["voidWalker", "astralWorm", REND_ID /* the Rendhorn holds its section, as the Questing Beast does (2026-12-31) */] };
// The Morphing Blob's retreat (release 259; Tim: "if the blob is at its original size, it will just leave... only if it's
// larger will it shrink and leave a residue"): a Blob grown past its original size by more than `grown` goes home at its
// original size, and the extra mass it leaves stays put, lingers `linger` s and fades out over its last `fade` s. It is
// never saved, so leaving the section clears it. A Blob still at its original size leaves whole.
export const BLOB_SPLIT = { grown: .05, linger: 14, fade: 5 };
const SIDES = { east: [1, 0], west: [-1, 0], south: [0, 1], north: [0, -1] }, OPPOSITE = { east: "west", west: "east", north: "south", south: "north" };

// The engagement window (Tim, 2026-11-18: "they make really good fights, but they leave too soon... each world boss can persist for
// maybe 15 minutes once you engage it; if you keep coming back to the same tile to fight it, it persists for 15 minutes and then it
// retreats"; then: the window is the only limit, so the four tries are gone). It replaces the per-fight `patience` clock (180 s of
// fighting, 240 s for the Crimson Tyrant and the Doom Chaser, restarted at every death of the Wayfarer), the four tries (four deaths
// ended a hunt) and the release-345 Options switch that turned tries off (no tries, and two more minutes below half health). A hunt is
// engaged the first time its beast is roused against the Wayfarer (its `aggro`: a blow dealt or taken rouses it too); from then it
// stays `seconds` of play (save.playSeconds: paused time is not counted), however often the Wayfarer dies, leaves or comes back, and
// then it retreats home as before. The start is kept on the hunt (`engagedAt`, additive at schema 14), so a reload or a death neither
// restarts nor loses it, and it is never refreshed: a new window comes only with a new hunt. The hunt's `tries` still counts the
// Wayfarer's deaths (other code reads a nonzero count as a hunt under way), but ends nothing.
export const BEAST_ENGAGEMENT = { seconds: 900 };
// Seconds of the window left (Infinity before the hunt is engaged).
export function beastEngagementLeft(save, id) {
  const q = save?.worldBeasts?.[id]?.active; if (!q || !Number.isFinite(q.engagedAt)) return Infinity;
  return BEAST_ENGAGEMENT.seconds - ((Number(save.playSeconds) || 0) - q.engagedAt);
}
// What the hunt's message says of its time: the minutes left of an engaged window, or the whole window still to come.
export function worldBeastHoldNote(save, id) {
  const L = beastEngagementLeft(save, id), m = Math.max(1, Math.ceil((Number.isFinite(L) ? Math.max(0, L) : BEAST_ENGAGEMENT.seconds) / 60));
  return Number.isFinite(L) ? `It will hold this ground about ${m} more minute${m === 1 ? "" : "s"}.` : `Once you engage it, it will hold this ground for ${m} minutes.`;
}
export const beastEngaged = (q) => Number.isFinite(q?.engagedAt);
// Unstuck hunts (Tim, 2026-12-26: "make sure all the bosses are in the rotation"). A death counted on a hunt (`tries`) or wounds kept
// on it (`wounds`, `hpShare` below 1) without its window begun left the hunt held for good: the window runs only from `engagedAt`, the
// unmet-hunt wander (BEAST_WANDER) skips a fought hunt, and an unseen hunt ends (worldBeastsLost, questingBeastLost) only once engaged.
// A Wayfarer's save had five such hunts (the Lightning Giant, the Morphing Blob, the Ashen Moth, the Psychic Crystal in a crossing, the
// Questing Beast) hundreds of sections behind them. Now a counted death begins the window (worldBeastPlayerFell, questing-beast.ts
// questingBeastPlayerFell), and a hunt found fought but not engaged (an older save, a domain arrival that dropped it) begins it when
// the save is normalised (ensureWorldBeasts, ensureQuestingBeast): `engagedAt` is play time then, so it goes as an engaged hunt does,
// home unseen (an escape: nothing paid, its cooldownEscaped) once the window runs out, or in sight if its ground is loaded. A retreat,
// and an Astral pairing (the Worm's own rules, astral-encounters.ts), keep theirs. Pure.
export function foughtUnengaged(a) {
  if (!a || typeof a !== "object" || beastEngaged(a) || a.retreat || a.astralRetreat || a.astralJoined || a.astralPairOf) return false;
  const share = (v) => Number(v) > 0 && Number(v) < 1;
  return Number(a.tries) > 0 || share(a.wounds) || share(a.hpShare);
}
// Kept wounds (Tim, 2026-11-30, after release 1120: "Coming back after fighting it for ~5 minutes and its health has reset is
// brutal"). A beast's wounds live on its hunt as the share of health it has left: `wounds` (release 353) and `hpShare` (release 423,
// the one a beast made again reads: game.ts createEnemyFromSpawn). Until now only a death wrote `hpShare`, so a beast made again
// without its section's snapshot (each section of a retreat, its home ground where it turns at bay, its domain) came back whole
// unless the Wayfarer had died. keepBeastWounds writes both from the live beast every frame (game.ts tickWorldBeasts), and clears
// both once it is whole. `share` is its hp / maxHp.
export const BEAST_WOUNDS = { floor: .01, places: 1e4 };
export function keepBeastWounds(q, share) {
  if (!q) return q; const f = Number(share);
  if (f > 0 && f < 1) { q.wounds = Math.round(f * BEAST_WOUNDS.places) / BEAST_WOUNDS.places; q.hpShare = Math.max(BEAST_WOUNDS.floor, q.wounds); }
  else { delete q.wounds; delete q.hpShare; }
  return q;
}
// A death inside an ordinary crossing wakes the Wayfarer at its entrance and lays its rooms out again (game.ts installDungeonDeath),
// keeping only the records of foes whose fight outlives a death: a Gate predator's tombstone, a world beast's or the Questing
// Beast's hunt, and (2026-12-20, Tim: "every time I die he comes back with full health") the Poison Crypt's Mire Heart, the
// Morphing Blob at half strength. Each keeps its wounds as a world beast does across a death (only its own death resets it; no
// heal, no retreat for the Heart, which has no hunt window), and a slain one stays slain. From 2026-12-20 (Tim: "the big room,
// dinosaurs... and those deep player beasts... keep their health through"), so do the beasts of the great buildings' big rooms
// (the Wild Stegosaurus, the Earth Apatosaurus, the Spinosaurus and the Pachycephalosaurus: stegoRoom, apatoRoom, spinoRoom,
// pachyRoom) and the lair beast of a floor of the Deep (deepLair; a death there wakes the Wayfarer at the same floor's entrance
// through this same path, since a Deep floor's id is not a deep-v crossing's). The Spinosaurus that comes into a fight as an
// interloper is not one of them: it is a one-off arrival that never comes again.
export const DUNGEON_DEATH_KEEPS = Object.freeze(["gatePredator", "worldBeast", "questingBeast", "mireHeart", "stegoRoom", "apatoRoom", "spinoRoom", "pachyRoom", "deepLair"]);
export const keptThroughDungeonDeath = (e) => !!e && DUNGEON_DEATH_KEEPS.some((k) => !!e[k]);
// The Crimson Tyrant's claim (game.ts resolveDeath: a fall on ground it has claimed DRAGON.colonize.casts times ends its hunt, Tim
// 2026-11-18) ends the hunt inside its engagement window; until that window would have closed (`until`, save.playSeconds), its next
// hunt starts as hurt as this one ended (`woundsCarry` { share, until } on its record, additive at schema 14; moved onto the hunt by
// takeCarriedWounds when it is made again, and dropped once it has run out). A hunt that ended with its window (a retreat home) or
// with its death carries nothing.
export function carryBeastWounds(save, id, share) {
  const q = save?.worldBeasts?.[id], f = Number(share); if (!q) return null;
  if (!(f > 0 && f < 1)) { delete q.woundsCarry; return null; }
  const now = Number(save.playSeconds) || 0, at = Number.isFinite(q.active?.engagedAt) ? q.active.engagedAt : now;
  q.woundsCarry = { share: Math.max(BEAST_WOUNDS.floor, Math.round(f * BEAST_WOUNDS.places) / BEAST_WOUNDS.places), until: at + BEAST_ENGAGEMENT.seconds };
  return q.woundsCarry;
}
// The wounds a hunt starts with: its own (hpShare), else a carried claim's still inside its window (then made the hunt's own).
export function takeCarriedWounds(save, id) {
  const q = save?.worldBeasts?.[id], a = q?.active; if (!a) return null;
  const own = Number(a.hpShare); if (own > 0 && own < 1) { if (q.woundsCarry) delete q.woundsCarry; return own; }
  const c = q.woundsCarry; if (!c) return null; delete q.woundsCarry;
  if (!((Number(save.playSeconds) || 0) < c.until)) return null;
  keepBeastWounds(a, c.share); return a.hpShare ?? null;
}
// Called each frame for a beast in the loaded area while it is roused, or once its hunt is engaged: engages the hunt (the first
// time), and is true when its window has run out and it should retreat. `dt` is unused since the window is measured on
// save.playSeconds (kept for the callers). `e` is the live beast (null: a caller that is fighting it).
export function worldBeastPatience(save, id, dt, e = null) {
  const q = save.worldBeasts?.[id]?.active; if (!q || q.retreat) return false;
  // A Walker that joined an Astral fight stays until it is killed, unless it chose to leave (astral-worm-mount.ts ASTRAL_FIGHTER).
  if (q.astralLeave) return true;
  if (q.astralJoined) return false;
  if (!beastEngaged(q)) { if (e && !e.aggro) return false; q.engagedAt = Number(save.playSeconds) || 0; }
  return beastEngagementLeft(save, id) <= 0;
}
// Chooses its home: the nearest section (by steps across sections) that has its home ground, searched out to
// RETREAT.search; `probe(rx, ry)` describes a section ({ biome, dominant, canyon, dungeon }). With none in reach it flees
// RETREAT.fallback sections straight away and fades into the distance there.
// A beast with a homeland line (BEAST_HOMELANDS) that begins its retreat beyond it looks for home only beyond it, and falls back away
// from it: from the hashed side, the first side (in SIDES order) whose fallback lies beyond. Every other beast is as it was.
function homeLine(id, rx, ry) { return BEAST_HOMELANDS[id] && beastRoamsAt(id, rx, ry) ? (c) => beastRoamsAt(id, c.rx, c.ry) : null; }
function awayFrom(save, id, rx, ry, pick) {
  const sides = Object.values(SIDES), keep = homeLine(id, rx, ry); if (!keep) return sides[pick];
  for (let k = 0; k < 4; k++) { const a = sides[(pick + k) % 4]; if (keep({ rx: rx + a[0] * RETREAT.fallback, ry: ry + a[1] * RETREAT.fallback })) return a; }
  return sides[pick];
}
export function beginRetreat(save, id, rx, ry, probe) {
  ensureWorldBeasts(save, false); const B = WORLD_BEASTS[id], q = save.worldBeasts[id], H = BEAST_HOMES[B.home], keepsOut = homeLine(id, rx, ry) || (() => true);
  let home = null;
  for (let d = 0; d <= RETREAT.search && !home; d++) {
    const ring = [];
    for (let dx = -d; dx <= d; dx++) for (const dy of new Set([d - Math.abs(dx), -(d - Math.abs(dx))])) ring.push({ rx: rx + dx, ry: ry + dy });
    ring.sort(byHash((a) => `${save.seed}:beast-home:${id}:${a.rx},${a.ry}`));
    home = ring.find((c) => !(c.rx === 0 && c.ry === 0) && keepsOut(c) && H.section(probe(c.rx, c.ry))) || null;
  }
  const away = awayFrom(save, id, rx, ry, hashSeed(`${save.seed}:beast-away:${id}:${q.cycle}`) % 4);
  q.active.retreat = { home: home ? { ...home, found: true } : { rx: rx + away[0] * RETREAT.fallback, ry: ry + away[1] * RETREAT.fallback, found: false }, side: null, legs: 0, movedAt: Number(save.playSeconds) || 0 };
  return { message: home ? B.flee : B.flee.replace(/toward [^.]*\./, "into the distance."), home: q.active.retreat.home };
}
// The way out of a section toward its home: the side it leaves by, or null when this is the home section.
export function retreatSide(r, rx, ry, id = null) {
  if (r.home.dungeon) return null; // already in its home dungeon: water for the Crystal, entry for the Walker
  const dx = r.home.rx - rx, dy = r.home.ry - ry;
  if (!dx && !dy) return null;
  const across = dx > 0 ? "east" : "west", down = dy > 0 ? "south" : "north", side = Math.abs(dx) >= Math.abs(dy) ? across : down;
  // BEAST_HOMELANDS: beyond its line, a beast with one takes the other way round rather than step in across it
  const keep = id && dx && dy && homeLine(id, rx, ry), step = (k) => ({ rx: rx + SIDES[k][0], ry: ry + SIDES[k][1] });
  return keep && !keep(step(side)) ? (side === across ? down : across) : side;
}
// Actual exits and physical inter-level passages, never room doors or teleport portals. A level landing is not an
// exterior entrance. Legacy single-level maps may expose only `entry`; generated maps expose exit objects.
export function walkerRetreatDoors(map, area = "dungeon") {
  const kinds = area === "dungeon" ? ["exit", "deepTransition"] : ["dungeon"], represented = (map?.objects || []).filter(o => kinds.includes(o.kind));
  const doors = represented.length ? represented.filter(o => !["closed", "locked", "sealed", "dormant", "hidden"].includes(o.state)) :
    area === "dungeon" && !map?.multiLevel && map?.entry ? [map.entry] : [];
  return doors.filter(o => Number.isFinite(o.x) && Number.isFinite(o.y)).map(o => ({ x: o.x, y: o.y }))
    .sort((a, b) => a.y - b.y || a.x - b.x).filter((o, i, all) => !i || o.x !== all[i - 1].x || o.y !== all[i - 1].y);
}
// Where a retreating beast is heading in the loaded section: the gate it leaves by, or the home ground it goes into.
export function retreatTarget(r, id, map, rx, ry, exits, from) {
  const side = retreatSide(r, rx, ry, id);
  if (side) return { x: side === "east" ? 31.4 : side === "west" ? -.4 : exits[side], y: side === "south" ? 31.4 : side === "north" ? -.4 : exits[side], side };
  if (id === "voidWalker") {
    const doors = walkerRetreatDoors(map, r.home.dungeon ? "dungeon" : "overworld");
    return { ...(doors[0] || { x: from.x, y: from.y }), side: null, home: true, nearestDoor: true };
  }
  const H = BEAST_HOMES[WORLD_BEASTS[id]?.home] || null, spots = !r.home.found || !H ? [] : H.object ? (map.objects || []).filter(H.object) : (map.tiles || []).filter(H.tile);
  const best = spots.sort((a, b) => Math.hypot(a.x - from.x, a.y - from.y) - Math.hypot(b.x - from.x, b.y - from.y))[0];
  return { x: best ? best.x : (Number(map?.width) || 32) / 2 - .5, y: best ? best.y : Math.floor((map?.tiles?.length || 1024) / (Number(map?.width) || 32)) / 2 - .5, side: null, home: true, ...(r.home.found && H && !best ? { noGround: true } : {}) }; // release 609: a claimed home with none of its ground
}
// Release 609 (Codex play-test, issue 3): the home it chose turned out to hold none of its ground (the section's landscape is laid
// over the bare region the choice looked at). It looks again from here, never at a section already tried, up to `replans` times;
// after that it heads off into the distance (home not found), and says so.
export const RETREAT_REPLAN = { replans: 3 };
export function replanRetreat(save, id, rx, ry, probe) {
  const q = save.worldBeasts?.[id]?.active, r = q?.retreat, B = WORLD_BEASTS[id], H = BEAST_HOMES[B?.home]; if (!r || !H) return { message: "" }; const keepsOut = homeLine(id, rx, ry) || (() => true);
  r.tried = [...new Set([...(r.tried || []), `${rx},${ry}`])]; r.replans = (r.replans || 0) + 1;
  let home = null;
  if (r.replans <= RETREAT_REPLAN.replans) for (let d = 1; d <= RETREAT.search && !home; d++) {
    const ring = []; for (let dx = -d; dx <= d; dx++) for (const dy of new Set([d - Math.abs(dx), -(d - Math.abs(dx))])) ring.push({ rx: rx + dx, ry: ry + dy });
    ring.sort(byHash((a) => `${save.seed}:beast-home:${id}:${a.rx},${a.ry}`));
    home = ring.find((c) => !(c.rx === 0 && c.ry === 0) && !r.tried.includes(`${c.rx},${c.ry}`) && keepsOut(c) && H.section(probe(c.rx, c.ry))) || null;
  }
  const away = awayFrom(save, id, rx, ry, hashSeed(`${save.seed}:beast-away:${id}:${q.cycle}:${r.replans}`) % 4);
  r.home = home ? { ...home, found: true } : { rx: rx + away[0] * RETREAT.fallback, ry: ry + away[1] * RETREAT.fallback, found: false };
  return { message: home ? `${B.name} finds no ${H.name} here, and turns to look further.` : `${B.name} finds no ${H.name} here, and heads off into the distance.`, home: r.home };
}
// The beast crossed out of a section: it is now in the next one, coming in from the opposite side.
export function retreatCrossed(save, id, side, entry = null, actor = null) {
  const q = save.worldBeasts[id].active, [dx, dy] = SIDES[side];
  q.rx += dx; q.ry += dy; q.retreat.side = OPPOSITE[side]; q.retreat.legs++; q.retreat.movedAt = Number(save.playSeconds) || 0;
  if (id === "voidWalker" && validRetreatEntry(entry, q.retreat.side)) q.retreat.entry = { x: entry.x, y: entry.y };
  else delete q.retreat.entry;
  if (id === "voidWalker" && validRetreatVitals(actor)) q.retreat.vitals = { hp: actor.hp, maxHp: actor.maxHp, damage: actor.damage };
  return { rx: q.rx, ry: q.ry };
}
// It is home, or got away because the Wayfarer did not follow: the hunt ends as an escape (no try is lost).
export function retreatEnded(save, id) {
  const B = WORLD_BEASTS[id], q = save.worldBeasts[id]; q.escaped++; q.cycle++; q.active = null; q.cooldown = B.cooldownEscaped; beastRotationMet(save, id);
  return B.homeLine;
}
// Called on every area load: older beasts escape when unfollowed. An unfinished Walker retreat stays
// in its saved source area/leg until actually reaching its door; unloaded areas are not simulated.
export function worldBeastsLost(save, area, rx, ry, dungeonId = null) {
  ensureWorldBeasts(save, false); const lost = [];
  for (const id of WORLD_BEAST_IDS) { const a = save.worldBeasts[id].active;
    // 2026-11-18: an engaged hunt whose window (BEAST_ENGAGEMENT) ran out while the Wayfarer was elsewhere has gone home unseen: an
    // escape, as an unfollowed retreat. Loading its own section or dungeon finds it there instead, and it retreats in sight.
    if (a && !a.retreat && !a.astralRetreat && !a.astralJoined && beastEngaged(a) && beastEngagementLeft(save, id) <= 0
      && !(typeof a.dungeon === "string" ? area === "dungeon" && dungeonId === a.dungeon : area === "overworld" && a.rx === rx && a.ry === ry)) { retreatEnded(save, id); lost.push(id); continue; }
    if (!a?.retreat || id === "voidWalker") continue;
    if (id === "astralWorm") { // release 653: an unfollowed Worm retreat ends once it has been out of sight `wormLinger` s of play (it used to freeze where it was and block every later Worm hunt)
      if (a.dungeon || area !== "overworld" || !Number.isInteger(a.rx) || !Number.isInteger(a.ry)) continue; // a Worm retreating through a dungeon keeps its own route
      const now = Number(save.playSeconds) || 0, here = a.rx === rx && a.ry === ry;
      // when it was last in sight (on the hunt, never inside its retreat record, which the Worm's own route owns)
      if (here) { a.retreatSeenAt = now; continue; } if (!Number.isFinite(a.retreatSeenAt)) a.retreatSeenAt = now;
      if (now - a.retreatSeenAt >= RETREAT.wormLinger) { retreatEnded(save, id); lost.push(id); }
      continue; }
    if (!a.dungeon && area === "overworld") { advanceRetreat(save, id, rx, ry); if (!save.worldBeasts[id].active) { lost.push(id); continue; } } // release 605
    const b = save.worldBeasts[id].active, far = Math.max(Math.abs(b.rx - rx), Math.abs(b.ry - ry));
    if (b.dungeon ? area !== "dungeon" || dungeonId !== b.dungeon : area !== "overworld" || far > RETREAT.lose) { retreatEnded(save, id); lost.push(id); } }
  return lost;
}
// Release 605: an unseen retreat catches up with the time that passed: one section per RETREAT.legSeconds toward home, then
// RETREAT.homeLinger s waiting there before it goes in (retreatEnded). It never walks into the section the Wayfarer is in:
// it waits at the edge, so arriving there shows it.
export function advanceRetreat(save, id, rx, ry) {
  const q = save.worldBeasts?.[id]?.active, r = q?.retreat; if (!r || q.dungeon) return null;
  const now = Number(save.playSeconds) || 0; if (!Number.isFinite(r.movedAt)) r.movedAt = now;
  let moved = 0;
  for (let i = 0; i < 64; i++) {
    const side = retreatSide(r, q.rx, q.ry, id);
    if (!side) { if (now - r.movedAt >= RETREAT.homeLinger && (q.rx !== rx || q.ry !== ry)) { retreatEnded(save, id); return { gone: true, moved }; } break; }
    if (now - r.movedAt < RETREAT.legSeconds) break;
    if (q.rx === rx && q.ry === ry) break; // release 653: nor out of the section the Wayfarer is just entering: arriving there shows it
    const [dx, dy] = SIDES[side]; if (q.rx + dx === rx && q.ry + dy === ry) break; // it does not step into the Wayfarer's section unseen
    const at = r.movedAt; retreatCrossed(save, id, side); r.movedAt = at + RETREAT.legSeconds; moved++;
  }
  return { gone: false, moved };
}
// Release 605: the retreats under way (for the Atlas and for tracks): [{ id, rx, ry, home }].
export function retreatsUnderWay(save) {
  return WORLD_BEAST_IDS.filter((id) => id !== "voidWalker").map((id) => ({ id, q: save.worldBeasts?.[id]?.active })).filter(({ q }) => q?.retreat && !q.dungeon && Number.isInteger(q.rx)).map(({ id, q }) => ({ id, rx: q.rx, ry: q.ry, home: q.retreat.home }));
}
// Release 259 pursuit. `canPursue` says whether beast `id` may follow the Wayfarer out of (rx, ry) by (dx, dy) now.
export function canPursue(save, id, rx, ry, dx, dy) {
  const q = save.worldBeasts?.[id]?.active, tx = rx + dx, ty = ry + dy;
  if (!q || q.retreat || q.cornered || q.dungeon || q.astralJoined || PURSUIT.exclude.includes(id) || q.rx !== rx || q.ry !== ry) return false; // 653: a beast at bay at home stays there
  if ((q.chase || 0) >= (PURSUIT.limits[id] ?? PURSUIT.sections)) return false;
  if (beastRoamsAt(id, rx, ry) && !beastRoamsAt(id, tx, ty)) return false; // BEAST_HOMELANDS: he does not follow the Wayfarer in across his line
  if (WORLD_BEAST_IDS.some((k) => k !== id && save.worldBeasts[k]?.active && !save.worldBeasts[k].active.dungeon && save.worldBeasts[k].active.rx === tx && save.worldBeasts[k].active.ry === ty)) return false; // one beast to a section
  const qb = save.questingBeast?.active; return !(qb && qb.rx === tx && qb.ry === ty);
}
// It followed: it now holds the next section, and has one fewer crossing left in this encounter.
export function pursued(save, id, dx, dy) { const q = save.worldBeasts[id].active; q.rx += dx; q.ry += dy; q.chase = (q.chase || 0) + 1; return q; }
// Where it comes in: `inset` tiles inside the gate the Wayfarer entered by, on the nearest ground it can hold.
export function pursuitSpawn(save, id, map, rx, ry, dx, dy) {
  const q = save.worldBeasts[id], ex = sectionExits(save.seed, rx, ry), I = PURSUIT.inset;
  const want = dx > 0 ? { x: I, y: ex.west } : dx < 0 ? { x: 31 - I, y: ex.east } : dy > 0 ? { x: ex.north, y: I } : { x: ex.south, y: 31 - I };
  const at = (map?.tiles || []).filter((t) => beastGround(id, t) && t.x > 1 && t.y > 1 && t.x < 30 && t.y < 30).sort((a, b) => Math.hypot(a.x - want.x, a.y - want.y) - Math.hypot(b.x - want.x, b.y - want.y))[0];
  return at ? { id: `world-beast:${id}:${q.cycle}`, kind: WORLD_BEASTS[id].kind, x: at.x, y: at.y, boss: true, worldBeast: id, traits: [] } : null;
}
// Placement geometry (release 261; Tim: "there should always be a path of retreat for the creature, that's a rule... the
// large creatures shouldn't be trapped on small islands"). Flood the section over the ground the beast can stand on or
// cross in its retreat (retreatPassable for its retreatMoves). A region is sound when it reaches a section edge (a way
// out) and holds at least PLACEMENT.minRegion tiles (PLACEMENT.big for the large beasts). Returns { ok: Uint8Array(1024) }.
export const PLACEMENT = { minRegion: 40, big: 120, bigBeasts: ["mountainTurtle", "morphingBlob", "tremorWorm", "lightningGiant", "astralWorm", "briarStag", "ashenMoth", "crimsonTyrant", "doomChaser", "wildStego", "spinoRex", "earthApato", "pachy", "ankylo", "machineQueen", "kingCobra", "sunTitan", "mimicEye", "skyWhale", "greatOctopus", "unfolder", "belfry", "gnomon", "lodestarKeel", "errata", "stormwheel", "gnashmane", "kaiju", ELDER_ID] };
export function placementRegions(map, here) {
  const tiles = map?.tiles || [], B = WORLD_BEASTS[here], mode = B?.retreatMoves || "walk", need = PLACEMENT.bigBeasts.includes(here) ? PLACEMENT.big : PLACEMENT.minRegion;
  const pass = (t) => !!t && (beastGround(here, t) || retreatPassable(t, mode)), label = new Int32Array(1024).fill(-1), ok = new Uint8Array(1024);
  for (let i = 0; i < 1024; i++) {
    if (label[i] >= 0 || !pass(tiles[i])) continue;
    const queue = [i], comp = []; label[i] = i; let edge = false;
    for (let n = 0; n < queue.length; n++) { const k = queue[n], x = k % 32, y = Math.floor(k / 32); comp.push(k); if (x === 0 || y === 0 || x === 31 || y === 31) edge = true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, j = ny * 32 + nx; if (nx < 0 || ny < 0 || nx > 31 || ny > 31 || label[j] >= 0 || !pass(tiles[j])) continue; label[j] = i; queue.push(j); } }
    if (edge && comp.length >= need) for (const k of comp) ok[k] = 1;
  }
  return { ok };
}
// Ground a beast can be placed on: open land, or open sea for the marine beasts.
const MARINE_BEASTS = new Set(["voidWalker", "psychicCrystal", "astralWorm", "lightningGiant", "mountainTurtle", "wildStego", "skyWhale", "greatOctopus"]); // Thunderbelly flies over the sea too // release 261: the Turtle walks the sea on ice (the Wild Stegosaurus swims it)
function beastGround(here, t) {
  const marine = MARINE_BEASTS.has(here);
  return marine && marineTileOpen(t) || here === "astralWorm" && astralSpawnWater(t) || !t.blocked && !t.structure && !t.environment && !LETHAL_KINDS.has(t.kind);
}
// POOL: whether beast `id` has ground in this section a fresh claim could stand on (worldBeastFor's own test below), and the key of the
// beasts that answer alike (the same ground, retreat and size), so one section asks placementRegions a handful of times at most.
const groundKey = (id) => id === "greatOctopus" ? "octopus" : `${MARINE_BEASTS.has(id) ? 1 : 0}${id === "astralWorm" ? 1 : 0}:${WORLD_BEASTS[id]?.retreatMoves || "walk"}:${PLACEMENT.bigBeasts.includes(id) ? 1 : 0}`;
function hasGround(map, id) {
  const ok = placementRegions(map, id).ok;
  for (const t of map.tiles) if (t.x > 7 && t.y > 7 && t.x < 24 && t.y < 24 && ok[t.y * 32 + t.x] && beastGround(id, t)) return true;
  return false;
}
export const isWorldBeastKind = (kind) => WORLD_BEAST_IDS.some((id) => WORLD_BEASTS[id].kind === kind);

// save.worldBeasts: { id: { cycle, cooldown, active: { rx, ry, tries } | null, slain, escaped } } (additive; unknown ids kept).
export function ensureWorldBeasts(save, normalizeScarHistory = true) {
  const all = save.worldBeasts && typeof save.worldBeasts === "object" ? { ...save.worldBeasts } : {};
  for (const id of WORLD_BEAST_IDS) {
    const q = all[id] && typeof all[id] === "object" ? all[id] : {};
    const a = q.active && ((Number.isInteger(q.active.rx) && Number.isInteger(q.active.ry)) || typeof q.active.dungeon === "string") ? { ...q.active, rx: q.active.rx, ry: q.active.ry, tries: Math.max(0, Math.floor(Number(q.active.tries) || 0)), patience: Math.max(0, Number(q.active.patience) || 0), retreat: cleanRetreat(q.active.retreat) } : null;
    if (a && !a.retreat) delete a.retreat;
    if (a && !a.patience) delete a.patience; // both are added only once there is something to keep (`patience`: the retired per-fight clock, kept as it was)
    if (a && q.active.engagedAt != null && Number.isFinite(Number(q.active.engagedAt))) a.engagedAt = Number(q.active.engagedAt); else if (a) delete a.engagedAt; // 2026-11-18: when its engagement window began (BEAST_ENGAGEMENT), in save.playSeconds
    if (a && !(Number(a.wounds) > 0 && Number(a.wounds) < 1)) delete a.wounds; else if (a) a.wounds = Number(a.wounds); // release 353: the share of health a hurt beast has left
    if (a) { const chase = Math.max(0, Math.floor(Number(q.active.chase) || 0)); if (chase) a.chase = chase; else delete a.chase; } // release 259: sections it has followed this encounter
    if (a && "storm" in a) { if (a.storm === true) a.storm = true; else delete a.storm; } // the Rendhorn's storm form (rendhorn.ts REND_STORM, 2027-01-02): a boolean, absent when normal
    if (a && foughtUnengaged(a)) a.engagedAt = Math.max(0, Number(save.playSeconds) || 0); // unstuck (2026-12-26): a hunt fought before its window began starts it now
    all[id] = { ...q, cycle: Math.max(0, Math.floor(Number(q.cycle) || 0)), cooldown: Math.max(0, Math.floor(Number(q.cooldown) || 0)), active: a, slain: Math.max(0, Math.floor(Number(q.slain) || 0)), escaped: Math.max(0, Math.floor(Number(q.escaped) || 0)), ...(q.spoils === true ? { spoils: true } : {}) }; // spoils (release 263): its first-kill Sigil and Echo were given
    if (all[id].spoils !== true) delete all[id].spoils; // release 736 (review S7): the entry keeps fields from a newer release
    { const r = all[id]; if (r.kinPaid !== undefined) { const k = Array.isArray(r.kinPaid) ? r.kinPaid.filter((v) => typeof v === "string" && v.length > 0 && v.length <= 160).slice(-KIN_REWARD.ledger) : []; if (k.length) r.kinPaid = k; else delete r.kinPaid; }
      if (r.kinSlain !== undefined) { const n = Math.max(0, Math.floor(Number(r.kinSlain) || 0)); if (n) r.kinSlain = n; else delete r.kinSlain; } } // the kin joiners she felled (kinJoinerSpoils): written only once one is
    { const c = q.woundsCarry, f = Number(c?.share), u = Number(c?.until); if (c !== undefined) { if (f > 0 && f < 1 && Number.isFinite(u)) all[id].woundsCarry = { share: f, until: u }; else delete all[id].woundsCarry; } } // kept wounds (2026-11-30): a claim's carried wounds
  }
  save.worldBeasts = all; ensureBeastGap(save); ensureBeastRotation(save); // the rotation (POOL version 2)
  // Only save creation/migration normalizes all permanent history; gameplay stays independent of other areas.
  ensureVoidScars(save, normalizeScarHistory ? undefined : null);
  ensureDragonLava(save); // release 709: the Crimson Tyrant's lava
  ensureFarQuests(save); // release 716: the quests to the far civilisations
  return save;
}

function validRetreatVitals(vitals) {
  return vitals && [vitals.hp, vitals.maxHp, vitals.damage].every(Number.isFinite) && vitals.hp > 0 && vitals.maxHp >= vitals.hp && vitals.damage >= 0;
}
function validRetreatEntry(entry, side) {
  return entry && [entry.x, entry.y].every(Number.isFinite) && entry.x >= 0 && entry.x <= 31 && entry.y >= 0 && entry.y <= 31 &&
    (side === "west" && entry.x === 0 || side === "east" && entry.x === 31 || side === "north" && entry.y === 0 || side === "south" && entry.y === 31);
}
function cleanRetreat(r) {
  if (!r || typeof r !== "object" || !r.home) return null;
  if (typeof r.home.dungeon === "string") return { home: { dungeon: r.home.dungeon, found: !!r.home.found }, side: null, legs: 0 }; // release 249: a retreat inside a dungeon
  if (!Number.isInteger(r.home.rx) || !Number.isInteger(r.home.ry)) return null;
  return { home: { rx: r.home.rx, ry: r.home.ry, found: !!r.home.found }, side: Object.hasOwn(OPPOSITE, r.side) ? r.side : null, legs: Math.max(0, Math.floor(Number(r.legs) || 0)), ...(validRetreatEntry(r.entry, r.side) ? { entry: { x: r.entry.x, y: r.entry.y } } : {}), ...(validRetreatVitals(r.vitals) ? { vitals: { hp: r.vitals.hp, maxHp: r.vitals.maxHp, damage: r.vitals.damage } } : {}),
    // Release 609: the out-of-sight clock (605) and the homes already tried (609) survive every load; 605 dropped `movedAt` here, so
    // an unseen retreat never moved (the pre-publish review of 605 found it).
    ...(Number.isFinite(r.movedAt) ? { movedAt: Number(r.movedAt) } : {}), ...(Array.isArray(r.tried) ? { tried: r.tried.filter((k) => typeof k === "string" && /^-?\d+,-?\d+$/.test(k)).slice(-16) } : {}), ...(Number(r.replans) > 0 ? { replans: Math.floor(Number(r.replans)) } : {}) };
}
// A retreating beast's spawn: it comes in by the gate on its entry side (or stands mid-section, where it fled from).
function fleeSpawn(save, here, rx, ry) {
  const q = save.worldBeasts[here];
  if(here==="astralWorm"&&q.active.astralRetreat?.actor)return {...JSON.parse(JSON.stringify(q.active.astralRetreat.actor)),dead:false,retreating:true,untargetable:true};
  const r = q.active.retreat, side = r.side, ex = sectionExits(save.seed, rx, ry), at = here === "voidWalker" && validRetreatEntry(r.entry, side) ? r.entry : side === "east" ? { x: 31 - RETREAT.inset, y: ex.east } : side === "west" ? { x: RETREAT.inset, y: ex.west } : side === "south" ? { x: ex.south, y: 31 - RETREAT.inset } : side === "north" ? { x: ex.north, y: RETREAT.inset } : { x: 15.5, y: 15.5 };
  return { id: `world-beast:${here}:${q.cycle}${here === "voidWalker" && !r.legs ? "" : `:flee:${r.legs}`}`, kind: WORLD_BEASTS[here].kind, x: at.x, y: at.y, boss: true, worldBeast: here, retreating: true, ...(here === "voidWalker" && validRetreatVitals(r.vitals) ? { retreatVitals: { ...r.vitals } } : {}), traits: [] };
}
// Called once per overworld section load. Returns the spawn of the beast holding this section, or null. One beast holds
// a section at a time, and never one the Questing Beast holds.
// Release 273 (Tim, 2026-10-21: "you won't see all of these world monsters... until... that'll be tied to your aperture...
// at aperture 3... aperture 4, you can see the blob... 5, you can see the robot... 6, you can see the astral worm... a phased
// rollout... the void walker... at any level starting at aperture 3... and the crystal... at aperture 8, you can see the
// questing beast"). The Aperture tier (items.ts APERTURE_BANDS; tier 3 is the Resonant band) a new meeting needs. A beast
// already met (active, retreating or tracked) is never withdrawn by this.
export const BEAST_APERTURE = { mountainTurtle: 3, voidWalker: 3, psychicCrystal: 3, morphingBlob: 4, lightningGiant: 5, astralWorm: 6, briarStag: 6, ashenMoth: 7, crimsonTyrant: 8, doomChaser: 8, nanobotKnight: 7, tremorWorm: 7, questingBeast: 8, wildStego: 5, spinoRex: 6, earthApato: 14 /* Tim, 2026-11-25: Infinite IV (was 6); one already claiming a section keeps it */, pachy: 6 /* the Pachydomus, as the Spinosaurus */, ankylo: 6 /* the Ancient Ankylosaurus, as the Pachydomus */, machineQueen: 8 /* the Machine Queen, as the Crimson Tyrant */, kingCobra: 8 /* the King Cobra, as the Machine Queen */, sunTitan: 8 /* the Sun Titan, as the King Cobra */, mimicEye: 8 /* the Mimic Eye, as the King Cobra */, skyWhale: SKY_WHALE_APERTURE /* Thunderbelly, as the Lightning Giant */, greatOctopus: 3 /* the Aeromantle: the Foundry Bailiffs' class, at the Stalker's tier (stalker.ts STALKER.unlockTier) */, unfolder: UNFOLDER_APERTURE /* the Unfolder: the Machine Queen's */, belfry: BELFRY_APERTURE /* the Wandering Belfry: the Astral Worm's tier */, gnomon: GNOMON_APERTURE /* the Gnomon (2026-12-28): the catalogue's tier 8 */, lodestarKeel: KEEL_APERTURE /* the Lodestar Keel (2026-12-28): the catalogue's tier 8 */, errata: ERRATA_APERTURE /* the Errata (2026-12-28): the catalogue's tier 8 */, stormwheel: STORMWHEEL_APERTURE /* the Stormwheel (2026-12-28): the catalogue's tier 7 */, sidelong: SIDELONG_APERTURE /* the Sidelong (2026-12-28): the catalogue's tier 7 */, gnashmane: 6 /* Gnashmane (2026-12-29): the Spinosaurus's tier */, kaiju: KAIJU_APERTURE /* the Joka (2026-12-29): the Sidelong's tier */, lumenLynx: LYNX_APERTURE /* Lumenlynx (2026-12-29): the Briar Stag's tier */, [ELDER_ID]: ELDER_APERTURE /* the Elderthorn (2027-01-01): the Joka's tier */, [REND_ID]: 8 /* the Rendhorn (2026-12-31): the Questing Beast's tier (BEAST_APERTURE.questingBeast; rendhorn.ts REND_SPAWN) */ };
export const beastUnlocked = (save, id) => apertureTier(save?.perception?.aperture || 0) >= (BEAST_APERTURE[id] ?? 0);
// Release 567 (Tim: "I have never... seen the tremor worm yet"): a beast held its section until it was killed or had beaten
// the Wayfarer, so one that claimed a section the Wayfarer only passed through waited there for good, and never met them
// again. A beast never fought (no tries, wounds, chase or retreat) now lets its section go once the Wayfarer has entered
// `after` sections elsewhere, and can claim another (a new cycle, so a new roll).
// Unstuck (2026-12-26): an unmet claim inside a dungeon (the Psychic Crystal's, release 249) counts the overworld sections entered the
// same way, and lets its dungeon go after `after` of them; loading that dungeon starts the count again. The Questing Beast has its
// own row (questing-beast.ts QB_WANDER).
export const BEAST_WANDER = { after: 16 };
function wanderUnmet(save, rx, ry) {
  for (const id of WORLD_BEAST_IDS) {
    const q = save.worldBeasts[id], a = q?.active;
    if (!a || a.retreat || a.cornered || a.tries || beastEngaged(a) /* 2026-11-18: an engaged hunt was fought */ || a.wounds || a.chase || (!a.dungeon && !Number.isInteger(a.rx)) || astralReservedCompanion(save, id)) continue;
    if (a.dungeon ? typeof a.dungeon !== "string" || a.astralPairOf || a.astralRetreat : a.rx === rx && a.ry === ry) { if (!a.dungeon) delete a.away; continue; } // unstuck (2026-12-26): an unmet claim in a dungeon counts the sections entered too (its own dungeon, loaded, clears the count: worldBeastForDungeon)
    a.away = (Number(a.away) || 0) + 1;
    if (a.away >= BEAST_WANDER.after) { q.active = null; q.cycle = (q.cycle || 0) + 1; }
  }
}
export function worldBeastFor(save, map, rx, ry) {
  ensureWorldBeasts(save, false);
  if (!map) return null;
  wanderUnmet(save, rx, ry); // release 567: counted on every section entered, towns too
  if (map.farDomain) { const own = save.worldBeasts?.[map.farDomain]?.active; if (!(own && !own.retreat && !own.dungeon && own.rx === rx && own.ry === ry)) return null; } // release 723: a domain is its own beast's ground (724: and its own beast, once it has come, is there when you come back)
  if (map.settlement || map.tiles?.length !== 1024) { const id = WORLD_BEAST_IDS.find((k) => { const a = save.worldBeasts[k].active; return a?.retreat && !a.dungeon && a.rx === rx && a.ry === ry; }); return id ? fleeSpawn(save, id, rx, ry) : null; } // release 241: fleeing, it passes through a settlement too
  const qb = save.questingBeast?.active, held = qb && qb.rx === rx && qb.ry === ry;
  let here = WORLD_BEAST_IDS.find((id) => { const a = save.worldBeasts[id].active; return a && !a.dungeon && !astralReservedCompanion(save,id) && a.rx === rx && a.ry === ry; }), claimed = false;
  const passed = save.beastGap?.passed === true; // sightings (2026-11-11): kept if a claim here finds no ground
  const freeNow = new Set(); // POOL: the beasts free as this section is entered (not holding, retreating or cooling down)
  for (const id of WORLD_BEAST_IDS) { // cooldowns run down as sections are entered
    const q = save.worldBeasts[id];
    if (q.active) continue;
    if (q.cooldown > 0) { q.cooldown--; continue; }
    freeNow.add(id);
  }
  if (!here && !held && encounterReady(save)) { // release 261: the buffer between meetings (273: and the Aperture, a pool gate)
    const regions = new Map(), ground = (id) => { const k = groundKey(id); if (!regions.has(k)) regions.set(k, (id !== "greatOctopus" || octoGroundHere(map, save.seed, save.worldBeasts[id].cycle || 0, rx, ry)) && hasGround(map, id)); return regions.get(k); }; // the Aeromantle: coastal or sea ground, inland only on its rare roll (great-octopus.ts OCTO_GROUND)
    const id = poolClaim(save, rx, ry, (k) => freeNow.has(k), ground, undefined, firstEntry(save, rx, ry)); // POOL_FRESH: a first entry (game.ts records it after this); a section cut by the Cleaving Rite was entered (cleaving-rite.ts firstEntry), so it is claimed as it was
    if (id) { save.worldBeasts[id].active = { rx, ry, tries: 0 }; here = id; encounterMet(save); claimed = true; }
    else if (freeNow.has(REND_ID) && rendhornClaim(save, map, rx, ry)) { save.worldBeasts[REND_ID].active = rendhornHunt(save.seed, Math.max(0, Math.floor(Number(save.worldBeasts[REND_ID].cycle) || 0)), rx, ry); /* its storm form on its own roll (rendhorn.ts REND_STORM.arrives) */ here = REND_ID; encounterMet(save); claimed = true; } // the Rendhorn: only where no pool beast claimed (every pool claim is as it was)
  }
  if (!here) return null;
  const q = save.worldBeasts[here];
  if (q.active.retreat) return fleeSpawn(save, here, rx, ry);
  const open = map.tiles.filter((t) => beastGround(here, t) && t.x > 7 && t.y > 7 && t.x < 24 && t.y < 24); // release 257: the Giant may be met at sea
  // Release 261: only ground it could retreat from (placementRegions); a beast already met keeps whatever ground it had.
  const regions = placementRegions(map, here), sound = open.filter((t) => regions.ok[t.y * 32 + t.x]), pool = sound.length || q.active.tries || beastEngaged(q.active) ? (sound.length ? sound : open) : [];
  const at = pool.sort(byHash((a) => `wb:${here}:${q.cycle}:${a.x},${a.y}`))[0];
  if (!at) { if (!q.active.tries && !beastEngaged(q.active)) { q.active = null; if (claimed) { const g = ensureBeastGap(save); g.fresh = ENCOUNTER.newSections; if (passed) g.passed = true; } } return null; } // no valid terrain for this beast: it does not hold the section (and was never met)
  return { id: `world-beast:${here}:${q.cycle}`, kind: WORLD_BEASTS[here].kind, x: at.x, y: at.y, boss: true, worldBeast: here, traits: [] };
}
// The Rendhorn's claim (Tim, 2026-12-31; rendhorn.ts REND_SPAWN): the Questing Beast's own rules (questing-beast.ts questingBeastFor), on its own
// hashed roll (its cycle, the section): its depth, its Aperture tier (the Questing Beast's), the sea rule (none at `seaNone` ocean or more;
// over `seaWatery`, its chance × `wateryChance`), its chance × encounterChance. Asked only of a wild section of the open world with no beast
// of its own, the buffer between meetings full, the Questing Beast not holding it, the Rendhorn free (not holding, retreating or cooling)
// and no pool beast claiming it. Pure but for the tile count.
export function rendhornClaim(save, map, rx, ry) {
  const S = REND_SPAWN, B = WORLD_BEASTS[REND_ID]; if (!B || !map?.tiles || map.farDomain || Math.abs(rx) + Math.abs(ry) < S.minDepth || !beastUnlocked(save, REND_ID)) return false;
  const qb = save.questingBeast?.active; if (qb && qb.rx === rx && qb.ry === ry) return false; // never on the Questing Beast's ground
  let sea = 0; for (const t of map.tiles) if (isMarineTile(t)) sea++; sea /= map.tiles.length || 1; if (sea >= S.seaNone) return false;
  const cycle = Math.max(0, Math.floor(Number(save.worldBeasts?.[REND_ID]?.cycle) || 0));
  return (hashSeed(rendhornRollKey(save.seed, cycle, rx, ry)) % S.resolution) / S.resolution < S.chance * encounterChance(save) * (sea > S.seaWatery ? S.wateryChance : 1);
}
// Passing beasts (release 569; Tim, 2026-10-29: "it would be great to be able to just be wandering through the world and see
// a world beast retreating... just moving along to where it wants to go. And it's not engaging you, and you can't kill
// it"). Now and then (`chance` of the sections entered with no beast of their own) a world beast the Wayfarer's Aperture
// has unlocked crosses the section from one edge to the opposite one, bound for its home ground: untargetable, harmless,
// never saved with the section, gone at the far edge. Which beast, which way and whether one passes are fixed by the seed,
// the section and how many sections have been explored. The Atlas is not told; it is just something seen.
// Sightings (Tim, 2026-11-11: "the world bosses seem to be in constant retreat now... almost every other time I see a world boss
// it's in retreat"): measured over 7,200 wandered sections, 41% of world-beast sightings were passers (266 against 343 fights), at
// Aperture tier 3 more passers than fights, because a passer was rolled on every section with no beast of its own, with no regard to
// the buffer between meetings or to the beasts themselves. Now a passer is something seen between hunts, never crowding them out
// (the same walk: 81% of sightings are fights, 14% passers, against 55% and 41% before; the chance goes from .045 to .02):
// - `ready`: only while the encounter buffer is full (encounterReady), so never in the sections after a meeting;
// - `once`: at most one between two meetings (save.beastGap.passed, set by passingSeen, cleared by encounterMet);
// - only a beast that is free: not holding, hunting or retreating anywhere, and not cooling down after its last hunt (it cannot be
//   seen in two places, nor walk by just after it died).
// Which beast, which way and whether one passes are still fixed by the seed, the section and the explored count.
export const PASSING = { chance: .02, minDepth: 6, speed: 1.7, ready: true, once: true, not: ["wildStego", "spinoRex", "earthApato", "pachy", "ankylo", "machineQueen", "kingCobra", "sunTitan", "mimicEye", "skyWhale", "greatOctopus", "unfolder", "belfry", "gnomon", "lodestarKeel", "errata", "stormwheel", "sidelong", "lumenLynx", "gnashmane", "kaiju", REND_ID, ELDER_ID] }; // `not`: beasts never seen passing (the Wild Stegosaurus: so every passer an existing journey would see is the one it saw)
export function passingBeastFor(save, map, rx, ry, explored = 0) {
  if (!map || map.settlement || map.tiles?.length !== 1024 || Math.abs(rx) + Math.abs(ry) < PASSING.minDepth) return null;
  if (PASSING.ready && !encounterReady(save) || PASSING.once && ensureBeastGap(save).passed) return null; // sightings (2026-11-11)
  const h = hashSeed(`${save.seed}:passing-beast:v1:${rx}:${ry}:${explored}`); if ((h % 1000) / 1000 >= PASSING.chance) return null;
  const free = (id) => { const q = save.worldBeasts?.[id]; return !q?.active && !(Number(q?.cooldown) > 0); }; // sightings (2026-11-11)
  const ids = WORLD_BEAST_IDS.filter((id) => id !== "astralWorm" && id !== "voidWalker" && !PASSING.not.includes(id) && beastUnlocked(save, id) && free(id));
  if (!ids.length) return null;
  const id = ids[(h >>> 10) % ids.length]; if (!beastRoamsAt(id, rx, ry)) return null; // BEAST_HOMELANDS: inside his `beyond`, where the Doom Chaser would have passed nothing does (every other section's passer is as it was)
  const B = WORLD_BEASTS[id], ex = sectionExits(save.seed, rx, ry), across = (h >>> 4) & 1;
  const [from, to] = across ? [{ x: .6, y: ex.west, side: "west" }, { x: 30.4, y: ex.east, side: "east" }] : [{ x: ex.north, y: .6, side: "north" }, { x: ex.south, y: 30.4, side: "south" }];
  const [a, b] = (h >>> 6) & 1 ? [to, from] : [from, to], mode = B.retreatMoves === "walk" ? "walk" : "through";
  const path = retreatPath(map, a, b, mode) || [{ x: b.x, y: b.y }];
  return { id: `passing-beast:${id}:${rx}:${ry}:${explored}`, kind: B.kind, x: a.x, y: a.y, passingBeast: id, fleeTo: { x: b.x, y: b.y, side: b.side }, fleePath: path, fleeSpeed: PASSING.speed, traits: [] };
}
// Sightings (2026-11-11): a passer was shown (game.ts loadArea): no other passes until the next meeting (encounterMet).
export function passingSeen(save) { if (PASSING.once) ensureBeastGap(save).passed = true; }

// Provisional follow-on balance: level is a strength floor, never a spawn gate.
export const BEAST_BASELINE = { level: 8, starterHit: 16, starterHp: 102, starterGuard: .025, damageFloor: 60, questingDominance: 1.15 };
export { BEAST_GUARD_HOLD } from "./stages.js?v=r1576-4ffd8866bdf4"; // balance pack: the held guard follows the live reduction above the old cap (stages.ts)
export function beastTuningReference(save, stats = {}) { return stageOneBeastReference(save, liveBeastReference(save, stats)); }
// The Wayfarer as they stand, before any Stage 1 hold (release 331: also what a Listener kill catches the beasts up to).
export function liveBeastReference(save, stats = {}) {
  const actualLevel = Math.max(1, Number(save.level) || 1), level = Math.max(BEAST_BASELINE.level, actualLevel);
  const weapon = save.equipment?.[save.activeWeaponSlot], levelBonus = Math.floor((level - 1) * .6) - Math.floor((actualLevel - 1) * .6);
  return ({ level, perHit: Math.max(BEAST_BASELINE.starterHit, (Number(weapon?.power) || 6) + (Number(stats.weaponBonus ?? stats.meleeBonus) || 0) + levelBonus),
    maxHp: Math.max(BEAST_BASELINE.starterHp, (Number(save.maxHp) || 60) + (level - actualLevel) * 6),
    guard: Math.max(BEAST_BASELINE.starterGuard, reductionGuard(stats.damageReduction)), points: statPointTotal(save) }); // release 275: Stage 1 beasts are held from tier 13 until three Listeners; Beast Torment: `points` (stages.ts statPointTotal)
}
// Beast Torment (stages.ts BEAST_THREAT): the average build at the Wayfarer's held stat-point total. Only `points` is read from the
// Wayfarer (held by the Stage 1 hold as the rest were), never their health, guard, weapon or level.
export function beastThreatFor(save, stats = {}) { return beastThreatReference(beastTuningReference(save, stats).points); }
// Release 307 (Tim: "everybody's health is too much... cut their health in half... decrease their overall damage output
// by ten percent"): every world beast's vitals (and so the Questing Beast's and the Mire Heart's, derived from them) scale here.
export const BEAST_BALANCE = { hp: .5, damage: .9 };
// The Mire Heart's vitals (Tim, 2026-12-20: "he's supposed to be fifty percent, but his health is ridiculous"): until 2 its region
// was taken as an ordinary foe's (game.ts regionalScale: ×7.21 health and ×3.52 blows at ring 82) on top of half the Blob's own
// vitals. Since 2 it takes the Blob's ramp and Torment as a world beast does; a Heart saved before is retuned on load, keeping its wounds.
export const MIRE_HEART_VITALS = 2;
export function beastProfileVitals(profile, save, stats = {}) {
  const r = beastThreatFor(save, stats); // Beast Torment: health from the reference's blow and level, damage from its toughness
  return { hp: Math.round(BEAST_BALANCE.hp * BEAST_THREAT.endurance * Math.max(Number(profile.nativeHpFloor) || 0, Math.round(r.strike * profile.hitsToKill + profile.hpPerLevel * r.level))), // beast endurance
    damage: Math.max(1, Math.round(BEAST_BALANCE.damage * BEAST_THREAT.lethality * BEAST_THREAT.force * profile.damageShare * r.toughness)) }; // beast trim: force
}
// The release-307 vitals, read from the Wayfarer's own blow, health and guard (kept for reference and comparison only; nothing tunes
// from it now).
export function legacyBeastProfileVitals(profile, save, stats = {}) {
  const r = beastTuningReference(save, stats);
  return { hp: Math.round(BEAST_BALANCE.hp * Math.max(Number(profile.nativeHpFloor)||0, Math.round(r.perHit * profile.hitsToKill + profile.hpPerLevel * r.level))),
    damage: Math.round(BEAST_BALANCE.damage * Math.max(Number(profile.nativeDamageFloor)||0, Math.ceil(BEAST_BASELINE.damageFloor / (1 - r.guard)), Math.round(r.maxHp * profile.damageShare / (1 - r.guard)))) };
}

// Tunes a created combatant to the Wayfarer, as the Questing Beast is tuned.
// A row whose `health` names another beast's health takes that beast's (Tim, 2026-12-02: the Ancient Ankylosaurus has the Stalker's health,
// less than the other dinosaurs). The game hands the rule over once (setBeastHealth: game.ts, which holds the Stalker's), so this module
// never imports it; the regional ramp (beastHealthTier) then applies as for every world beast, as it does to the Stalker's.
const BEAST_HEALTH = {}, BEAST_DAMAGE = {};
export function setBeastHealth(name, fn) { BEAST_HEALTH[name] = fn; }
// A row whose `damage` names a rule takes its blow from it (Thunderbelly: a share of the Stalker's, as each Foundry Bailiff's).
export function setBeastDamage(name, fn) { BEAST_DAMAGE[name] = fn; }
export function tuneWorldBeast(c, save, id, stats = {}) {
  const B = WORLD_BEASTS[id]; if (!B) return c;
  const v = beastProfileVitals(B, save, stats), as = B.health && BEAST_HEALTH[B.health], hp = as ? Math.max(1, Math.round(as(save, stats))) : Math.max(Math.round((Number(c.maxHp) || 0) * BEAST_BALANCE.hp), v.hp), dm = B.damage && BEAST_DAMAGE[B.damage], damage = dm ? Math.max(1, Math.round(dm(save, stats))) : v.damage; // release 307: the pack's own health floor scales too; Beast Torment: its blows are the reference's alone
  Object.assign(c, { worldBeast: id, boss: true, hp, maxHp: hp, damage, beastTuningVersion: BEAST_THREAT.version, staggerResistance: B.staggerResistance, speedMultiplier: B.speed, attackGap: B.attackGap, evasive: true });
  return c;
}
// The beast falls: pay its bounty and start its cooldown.
export function worldBeastSlain(save, id) {
  ensureWorldBeasts(save, false); const B = WORLD_BEASTS[id], q = save.worldBeasts[id], marks = B.rewardMarks + B.rewardPerLevel * (Number(save.level) || 1);
  save.currency = (Number(save.currency) || 0) + marks;
  q.slain++; q.cycle++; q.active = null; q.cooldown = B.cooldownSlain; beastRotationMet(save, id);
  return { marks, message: `${B.slain} +${marks} marks.` };
}
// Release 748 (Tim, 2026-11-04): caught in a pen. Its hunt ends as a fall does (a new cycle, the slain cooldown), but nothing is
// paid and nothing is recorded as a kill: "the only reward is being able to ride it" (beast-mounts.ts keeps the count).
export function worldBeastCaught(save, id) {
  ensureWorldBeasts(save, false); const B = WORLD_BEASTS[id], q = save.worldBeasts[id]; if (!B || !q) return null;
  q.cycle++; q.active = null; q.cooldown = B.cooldownSlain; beastRotationMet(save, id);
  return { cooldown: q.cooldown };
}
// The dino duel (dino-duel.ts, Tim 2026-11-14): devoured by the other beast. Its hunt ends as a fall does (a new cycle, the slain
// cooldown), so it is not out there any more, but nothing is paid and it is no kill of the Wayfarer's: `eaten` counts it (additive).
export function worldBeastEaten(save, id) {
  ensureWorldBeasts(save, false); const B = WORLD_BEASTS[id], q = save.worldBeasts[id]; if (!B || !q?.active) return null;
  q.cycle++; q.active = null; q.cooldown = B.cooldownSlain; beastRotationMet(save, id); q.eaten = (Math.max(0, Math.floor(Number(q.eaten) || 0))) + 1;
  return { cooldown: q.cooldown, eaten: q.eaten };
}
// The Wayfarer fell in a beast's section while it lived. Returns a message, or null. Since 2026-11-18 (BEAST_ENGAGEMENT) a death
// ends no hunt: it is counted on the hunt (`tries`) and the beast holds its ground for the rest of its window.
export function worldBeastPlayerFell(save, rx, ry, aliveIds, dungeonId = null) {
  ensureWorldBeasts(save, false);
  const notes = [];
  for (const id of WORLD_BEAST_IDS) {
    const B = WORLD_BEASTS[id], q = save.worldBeasts[id];
    if (!aliveIds.includes(id) || !q.active || q.active.retreat || (q.active.dungeon ? q.active.dungeon !== dungeonId : q.active.rx !== rx || q.active.ry !== ry)) continue; // a retreating beast is not counted
    q.active.tries++; if (!beastEngaged(q.active)) q.active.engagedAt = Number(save.playSeconds) || 0; // unstuck (2026-12-26): a counted death begins the window
    notes.push(`${B.name} still holds ${q.active.dungeon ? "that place" : `${rx},${ry}`}. ${worldBeastHoldNote(save, id)}`);
  }
  return notes.length ? notes.join(" ") : null;
}
// Release 249: a beast that haunts dungeons (the Psychic Crystal, `dungeonChance`) may claim a dungeon with water in it on
// entry, and is there whenever that dungeon is loaded until the hunt ends. Returns its spawn, or null.
export function worldBeastForDungeon(save, map, dungeonId) {
  ensureWorldBeasts(save, false);
  if (!map?.tiles || !dungeonId) return null;
  const ids = WORLD_BEAST_IDS.filter((k) => WORLD_BEASTS[k].dungeonChance != null), water = map.tiles.filter((t) => t.kind === "dungeonWater");
  let here = ids.find((k) => !astralReservedCompanion(save,k) && save.worldBeasts[k].active?.dungeon === dungeonId);
  if (here) delete save.worldBeasts[here].active.away; // unstuck (2026-12-26): back in its dungeon, the wander count (wanderUnmet) starts again
  const coords = /^dungeon:.*:g\d+:(-?\d+):(-?\d+):[^:]+$/.exec(dungeonId), depth = coords ? Math.abs(Number(coords[1])) + Math.abs(Number(coords[2])) : -1; // ordinary dungeons only (not the story dungeon, arenas, hunts or runs)
  if (!here && depth >= 0) for (const k of ids) {
    const q = save.worldBeasts[k], B = WORLD_BEASTS[k];
    if (q.active || q.cooldown > 0 || depth < B.minDepth || !beastUnlocked(save, k) || (Number(save.level) || 1) < (B.dungeonMinLevel || 1) || (k === "psychicCrystal" && !water.length) || !encounterReady(save)) continue; // release 261: the buffer applies in dungeons too
    if ((hashSeed(`${save.seed}:world-beast-dungeon:${k}:v1:${q.cycle}:${dungeonId}`) % 1000) / 1000 >= WORLD_BEASTS[k].dungeonChance * mealLure(save).chance) continue;
    q.active = { dungeon: dungeonId, tries: 0 }; here = k; encounterMet(save); break;
  }
  if (!here) return null;
  const q = save.worldBeasts[here], entry = map.entry || { x: 4, y: 5 }, width = Number(map.width) || 32;
  if (here === "voidWalker" || here === "astralWorm") {
    const level = map.levelId || "root";
    q.active.dungeonLevel ??= level; // one physical Walker, not a fresh-health copy on every dungeon floor
    if (q.active.dungeonLevel !== level) return null; // an unfinished retreat remains on its source floor for revisit
  }
  if(here==="astralWorm"&&q.active.astralRetreat?.actor)return {...JSON.parse(JSON.stringify(q.active.astralRetreat.actor)),dead:false,retreating:true,untargetable:true};
  const near = (t) => water.some((w) => Math.abs(w.x - t.x) + Math.abs(w.y - t.y) <= 4);
  const reachable = here === "voidWalker" ? walkerReachableTiles(map, entry) : null;
  const spots = map.tiles.filter((t) => (!reachable || reachable.has(t.y * width + t.x)) && ((!t.blocked && !LETHAL_KINDS.has(t.kind) && t.kind !== "dungeonWater") || here === "astralWorm" && astralSpawnWater(t)) && t.x > 1 && t.y > 1 && t.x < width - 2 && Math.hypot(t.x - entry.x, t.y - entry.y) >= 7);
  const pool = here === "psychicCrystal" && spots.filter(near).length ? spots.filter(near) : spots, at = pool.sort(byHash((a) => `wbd:${here}:${q.cycle}:${a.x},${a.y}`))[0];
  if (!at) { if (!q.active.tries && !q.active.retreat) q.active = null; return null; }
  return { id: `world-beast:${here}:${q.cycle}${q.active.retreat && here !== "voidWalker" ? ":flee" : ""}`, kind: WORLD_BEASTS[here].kind, x: at.x, y: at.y, boss: true, worldBeast: here, retreating: !!q.active.retreat, inDungeon: true, traits: [] };
}
// A load-time, finite floor graph used only to keep ground Walker spawns and teleport landings in the
// entrance component. This does not grant phasing, generate terrain, or change any player position.
export function walkerReachableTiles(map, origin = map?.entry) {
  const width = Number(map?.width) || 32, height = Math.floor((map?.tiles?.length || 0) / width), seen = new Set();
  if (!Number.isInteger(width) || width < 1 || !origin || !Number.isFinite(origin.x) || !Number.isFinite(origin.y) || width * height > 65536) return seen;
  const sx = Math.round(origin.x), sy = Math.round(origin.y), body = { isPlayer: false, flying: false, phases: false };
  const open = (x, y) => { const t = map.tiles[y * width + x]; return x >= 0 && y >= 0 && x < width && y < height && t && !t.blocked && !LETHAL_KINDS.has(t.kind) && !["river", "dungeonWater", "abyss", "lava", "canyon"].includes(t.kind) && !["districtWall", "shackWall"].includes(t.structure); };
  if (!open(sx, sy)) return seen;
  const queue = [{ x: sx, y: sy }]; seen.add(sy * width + sx);
  for (let i = 0; i < queue.length; i++) {
    const p = queue[i];
    for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
      const x = p.x + dx, y = p.y + dy, k = y * width + x;
      if (seen.has(k) || !open(x, y) || !canStep(body, map, width, p.x, p.y, x, y) || !canStep(body, map, width, x, y, p.x, p.y)) continue;
      seen.add(k); queue.push({ x, y });
    }
  }
  return seen;
}
// A retreat inside a dungeon: the Crystal seeks water; the Walker seeks a reachable dungeon doorway.
export function beginDungeonRetreat(save, id, map) {
  ensureWorldBeasts(save, false); const B = WORLD_BEASTS[id], q = save.worldBeasts[id];
  q.active.retreat = { home: { dungeon: q.active.dungeon, found: id === "voidWalker" ? walkerRetreatDoors(map).length > 0 : (map?.tiles || []).some((t) => t.kind === "dungeonWater") }, side: null, legs: 0 };
  return { message: B.fleeDungeon || B.flee, home: q.active.retreat.home };
}
// Sections held by a beast, for the Atlas's danger marks.
export function worldBeastsHeld(save) { return WORLD_BEAST_IDS.map((id) => ({ id, name: WORLD_BEASTS[id].name, ...save.worldBeasts?.[id]?.active })).filter((q) => Number.isInteger(q.rx)); }

// Void Walker terrain, additive at save schema 14. The base/pinned generator is never edited. A scar belongs to
// the exact areaStateId (including a level suffix), not to a beast's temporary hunt or a shared dungeon family.
// Every in-bounds tile in the disk is consumed, including gates, building walls and outer edge tiles. Quest/object
// state is separate: destroying their physical terrain never completes, opens, discovers or deletes those objects.
// History has no area-count or scar-count eviction limit. Collision cells are bounded by actual map geometry.
// Exact continuous visual circles retain their cast-center projection lift. Duplicate and contained circles are
// removed, never approximated/evicted; distinct noncontained boundaries can still grow indefinitely. Runtime casts/replays normalize only this area.
// Saving the whole journey is ultimately subject to the storage backend's capacity/error handling.
export const VOID_SCARS = Object.freeze({ schema: 1, maxRadius: 32, maxRegionCells: 4096, maxDimension: 256, maxMapCells: 65536, maxElevation: 5 });
const VOID_NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const voidRecord = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
const voidAreaKey = (key) => typeof key === 'string' && /^(dungeon|overworld):/.test(key) && key.length <= 1024;
const voidDimensions = (width, height) => Number.isInteger(width) && Number.isInteger(height) && width >= 3 && height >= 3 && width <= VOID_SCARS.maxDimension && height <= VOID_SCARS.maxDimension && width * height <= VOID_SCARS.maxMapCells;
const voidElevation = (value) => Number.isFinite(value) && value >= 0 && value <= VOID_SCARS.maxElevation;
const voidHeight = (tile) => voidElevation(tile?.elev) ? tile.elev : 0;
function voidCell(value, width, height) {
  if (typeof value !== 'string' || value.length > 15 || !/^\d+,\d+$/.test(value)) return null;
  const [x, y] = value.split(',').map(Number);
  return Number.isSafeInteger(x) && Number.isSafeInteger(y) && x < width && y < height ? `${x},${y}` : null;
}
const voidCircleOrder = (a, b) => a.x - b.x || a.y - b.y || a.radius - b.radius || (a.visualLift || 0) - (b.visualLift || 0);
const voidCircle = (value, width, height) => voidRecord(value) && Number.isFinite(value.x) && Number.isFinite(value.y) && Number.isFinite(value.radius) && value.radius > 0 && value.x > -value.radius && value.y > -value.radius && value.x < width + value.radius && value.y < height + value.radius && value.radius <= VOID_SCARS.maxRadius && (value.visualLift === undefined || Number.isFinite(value.visualLift) && Math.abs(value.visualLift) <= VOID_SCARS.maxElevation);
function voidCircles(circles, width, height) {
  const unique = new Map();
  // Enumerate actual entries, not a malformed sparse array's potentially enormous declared length.
  for (const key of Object.keys(circles)) { const c = circles[key]; if (voidCircle(c, width, height)) unique.set(`${c.x},${c.y},${c.radius},${c.visualLift || 0}`, { ...c }); }
  return [...unique.values()].sort(voidCircleOrder);
}
const voidCircleContains = (a, b) => (a.visualLift || 0) === (b.visualLift || 0) && Math.hypot(a.x - b.x, a.y - b.y) + b.radius <= a.radius;
const voidCellOrder = (a, b) => { const [ax, ay] = a.split(',').map(Number), [bx, by] = b.split(',').map(Number); return ay - by || ax - bx; };
// This is an input-shape guard, not a history quota: no generated record can contain more cells than the largest
// supported map. Oversized malformed/imported arrays stay intact and inert, never truncated to lose old history.
const voidCellArray = (value) => Array.isArray(value) && value.length <= VOID_SCARS.maxMapCells;
function voidNormalizeArea(row) {
  if (!voidRecord(row) || !voidDimensions(row.width, row.height) || !voidCellArray(row.cells)) return row;
  const cells = [...new Set(row.cells.map((p) => voidCell(p, row.width, row.height)).filter(Boolean))].sort(voidCellOrder), next = { ...row, cells };
  if (voidRecord(row.elevations)) {
    const elevations = {};
    for (const p of cells) if (Object.hasOwn(row.elevations, p) && voidElevation(row.elevations[p])) elevations[p] = row.elevations[p];
    next.elevations = elevations;
  }
  if (Array.isArray(row.circles)) next.circles = voidCircles(row.circles, row.width, row.height);
  if (voidCellArray(row.legacyCells)) {
    const recorded = new Set(cells);
    next.legacyCells = [...new Set(row.legacyCells.map((p) => voidCell(p, row.width, row.height)).filter((p) => recorded.has(p)))].sort(voidCellOrder);
  }
  if (voidCellArray(row.slopes)) {
    const recorded = new Set(cells);
    next.slopes = [...new Set(row.slopes.map((p) => voidCell(p, row.width, row.height)).filter((p) => recorded.has(p)))].sort(voidCellOrder);
  }
  return next;
}
// Called without an area key by freshSave/migrateSave; optional current-area normalization keeps a cast/replay
// independent of the number of other scarred sections. Unknown root/area fields and future schema records survive.
export function ensureVoidScars(save, areaKey) {
  const source = voidRecord(save.voidScars) ? save.voidScars : {}, areas = voidRecord(source.areas) ? source.areas : {};
  if (source.schema !== undefined && source.schema !== VOID_SCARS.schema) return save;
  const keys = areaKey === undefined ? Object.keys(areas) : Object.hasOwn(areas, areaKey) ? [areaKey] : [];
  for (const key of keys) Object.defineProperty(areas, key, { value: voidNormalizeArea(areas[key]), enumerable: true, writable: true, configurable: true });
  save.voidScars = { ...source, schema: VOID_SCARS.schema, areas };
  return save;
}
function voidGeometry(map, areaKey) {
  // Overworld generators intentionally omit width/height; their established section contract is 32 by 32.
  const width = map?.width ?? (areaKey.startsWith('overworld:') && map?.tiles?.length === 1024 ? 32 : 0), height = map?.height ?? (Array.isArray(map?.tiles) ? map.tiles.length / width : 0);
  if (!voidDimensions(width, height) || !Array.isArray(map.tiles) || map.tiles.length !== width * height) return null;
  for (let i = 0; i < map.tiles.length; i++) if (!voidRecord(map.tiles[i])) return null;
  return { width, height };
}
const voidSafe = (tile) => !!tile && !tile.blocked && tile.kind !== 'void' && tile.kind !== 'sealedGate' && !LETHAL_KINDS.has(tile.kind) && !tile.pit && !(/Wall$/.test(tile.structure || '') && tile.wallSides?.length);
function voidNeighbours(i, width, height, visit) {
  const x = i % width, y = Math.floor(i / width);
  for (const [dx, dy] of VOID_NEIGHBOURS) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < width && ny < height) visit(ny * width + nx); }
}
// Preserve every existing safe floor's height. Consumed walls/pits copy the nearest safe floor's elevation through
// a deterministic, map-bounded multi-source search (row-major tie break). With no safe floor, use level zero.
// The shared scar-edge traversal rule handles steep new joins without changing any non-scar cliff or lethal tile.
function voidFloorHeights(map, width, height) {
  const elevations = new Float64Array(map.tiles.length), seen = new Uint8Array(map.tiles.length), queue = [];
  for (let i = 0; i < map.tiles.length; i++) if (voidSafe(map.tiles[i])) { elevations[i] = voidHeight(map.tiles[i]); seen[i] = 1; queue.push(i); }
  for (let q = 0; q < queue.length; q++) voidNeighbours(queue[q], width, height, (n) => { if (!seen[n]) { seen[n] = 1; elevations[n] = elevations[queue[q]]; queue.push(n); } });
  return elevations;
}
const voidResult = (ok, reason = null, cells = [], visualChanged = false) => ({ ok, reason, changed: cells.length, visualChanged, cells, protected: [], rejected: [] });
function voidTile(areaKey, width, i, elevation = 0, slope = false) {
  const x = i % width, y = Math.floor(i / width);
  // Do not spread the old wall: environment, pit, structure, gate and collision metadata must not survive.
  return { x, y, kind: 'voidScar', blocked: false, elev: elevation, slope, voidScar: true, detail: hashSeed(`void-scar:v1:${areaKey}:${x},${y}`) % 4 };
}
function voidInstall(map, areaKey, width, indices, row) {
  // Runtime metadata is detached from saved records; rendering never mutates persistent geometry.
  map._voidScarCircles = (row.circles || []).map((c) => ({ ...c }));
  map._voidScarLegacyCells = [...(row.legacyCells || (row.circles?.length ? [] : row.cells))];
  const changed = [], slopes = new Set(row.slopes || []);
  for (const i of indices) {
    const key = `${i % width},${Math.floor(i / width)}`, elevation = row.elevations?.[key] ?? row.elevation;
    const next = voidTile(areaKey, width, i, elevation, slopes.has(key)), old = map.tiles[i];
    if (old && Object.keys(old).length === Object.keys(next).length && Object.keys(next).every((k) => old[k] === next[k])) continue;
    map.tiles[i] = next; changed.push(key);
  }
  return changed;
}
function voidStoredArea(save, areaKey, dimensions) {
  if (save.voidScars?.schema !== VOID_SCARS.schema || !voidRecord(save.voidScars?.areas)) return { error: 'unsupported-schema' };
  const row = Object.hasOwn(save.voidScars.areas, areaKey) ? save.voidScars.areas[areaKey] : undefined;
  if (row === undefined) return { row: null };
  if (!voidRecord(row) || !voidCellArray(row.cells) || row.elevations !== undefined && !voidRecord(row.elevations) || row.slopes !== undefined && !voidCellArray(row.slopes) || row.circles !== undefined && !Array.isArray(row.circles) || row.legacyCells !== undefined && !voidCellArray(row.legacyCells)) return { error: 'invalid-record' };
  if (row.width !== dimensions.width || row.height !== dimensions.height || row.elevation !== 0) return { error: 'geometry-mismatch' };
  return { row };
}
// `center` is the exact world-space rendered center (Game supplies effect.x + .5, effect.y + .62).
// Optional center.visualLift pins the cast projection; legacy/direct-helper circles default to zero lift.
// Convert every in-bounds tile square intersected by the disk, excluding tangent-only contact. Collision is tile
// based; only the visual white/red union is continuous. Outside-disk portions of intersected tiles render ordinary
// safe floor, not false remaining walls. Floor repaint and pit neutralization are durable too. The compatibility
// `actors` argument is never read or mutated: terrain is separate from actor/object/reward/inventory/discovery state. Existing scars, including their heights, are immutable history.
// `spill` records the part of a blast cast in an adjacent section: its center may then lie outside this map,
// as long as the disk still overlaps it. Circles store that out-of-section center unchanged.
export function consumeVoidTerrain(save, map, areaKey, center, radius, actors = [], { spill = false } = {}) {
  if (!voidAreaKey(areaKey)) return voidResult(false, 'unsupported-area');
  const dimensions = voidGeometry(map, areaKey); if (!dimensions) return voidResult(false, 'unsupported-area');
  if (!Number.isFinite(center?.x) || !Number.isFinite(center?.y) || !Number.isFinite(radius) || radius <= 0 || radius > VOID_SCARS.maxRadius || (spill ? center.x <= -radius || center.y <= -radius || center.x >= dimensions.width + radius || center.y >= dimensions.height + radius : center.x < 0 || center.y < 0 || center.x >= dimensions.width || center.y >= dimensions.height) || center.visualLift !== undefined && (!Number.isFinite(center.visualLift) || Math.abs(center.visualLift) > VOID_SCARS.maxElevation) || !Array.isArray(actors)) return voidResult(false, 'invalid-region');
  ensureVoidScars(save, areaKey);
  const stored = voidStoredArea(save, areaKey, dimensions); if (stored.error) return voidResult(false, stored.error);
  const { width, height } = dimensions, candidates = [];
  for (let y = Math.max(0, Math.floor(center.y - radius)); y <= Math.min(height - 1, Math.floor(center.y + radius)); y++) for (let x = Math.max(0, Math.floor(center.x - radius)); x <= Math.min(width - 1, Math.floor(center.x + radius)); x++) {
    const dx = Math.max(x - center.x, 0, center.x - x - 1), dy = Math.max(y - center.y, 0, center.y - y - 1);
    if (Math.hypot(dx, dy) >= radius || isMarineTile(map.tiles[y * width + x])) continue;
    candidates.push(y * width + x);
    if (candidates.length > VOID_SCARS.maxRegionCells) return voidResult(false, 'region-capacity');
  }
  // A marine-only blast still deals damage and plays its transient effects; it has no permanent terrain footprint.
  if (!candidates.length) return voidResult(true);
  const all = new Set(stored.row?.cells || []), elevations = { ...stored.row?.elevations }, slopes = new Set(stored.row?.slopes || []), heights = voidFloorHeights(map, width, height);
  for (const i of candidates) {
    const key = `${i % width},${Math.floor(i / width)}`; if (all.has(key)) continue;
    all.add(key);
    if (heights[i] !== 0) elevations[key] = heights[i];
    if (voidSafe(map.tiles[i]) && map.tiles[i].slope) slopes.add(key);
  }
  const visualLift = center.visualLift ?? 0;
  const circle = { x: center.x, y: center.y, radius, ...(visualLift ? { visualLift } : {}) }, priorCircles = stored.row?.circles || [], visualChanged = !priorCircles.some((c) => voidCircleContains(c, circle));
  const circles = visualChanged ? [...priorCircles.filter((c) => !voidCircleContains(circle, c)), circle].sort(voidCircleOrder) : priorCircles;
  const legacyCells = stored.row?.legacyCells || (priorCircles.length ? [] : stored.row?.cells || []);
  const row = { ...stored.row, width, height, elevation: 0, cells: [...all].sort(voidCellOrder), circles };
  if (legacyCells.length || stored.row?.legacyCells !== undefined) row.legacyCells = [...legacyCells];
  if (Object.keys(elevations).length || stored.row?.elevations !== undefined) row.elevations = elevations;
  if (slopes.size || stored.row?.slopes !== undefined) row.slopes = [...slopes].sort(voidCellOrder);
  if (all.size) save.voidScars.areas[areaKey] = row;
  return voidResult(true, null, voidInstall(map, areaKey, width, candidates, row), visualChanged);
}
// Replay after saved object/deep-progress restoration and before position repair, in both dungeon and overworld.
// Original gates, buildings and later occupants cannot restore consumed collision or veto its permanent scar.
export function applyVoidScars(save, map, areaKey) {
  if (!voidAreaKey(areaKey)) return voidResult(false, 'unsupported-area');
  const dimensions = voidGeometry(map, areaKey); if (!dimensions) return voidResult(false, 'unsupported-area');
  ensureVoidScars(save, areaKey);
  const stored = voidStoredArea(save, areaKey, dimensions); if (stored.error) return voidResult(false, stored.error);
  if (!stored.row) { map._voidScarCircles = []; map._voidScarLegacyCells = []; return voidResult(true); }
  const { width, height } = dimensions, candidates = [];
  for (const key of stored.row.cells) {
    const clean = voidCell(key, width, height); if (!clean) return voidResult(false, 'invalid-record');
    const [x, y] = clean.split(',').map(Number); if (!isMarineTile(map.tiles[y * width + x])) candidates.push(y * width + x);
  }
  return voidResult(true, null, voidInstall(map, areaKey, width, candidates, stored.row));
}

// A narrow exception: an explicitly reserved Walker is emitted by the Astral companion path only.
function astralReservedCompanion(save,id) {
  const a=save.worldBeasts?.[id]?.active,w=save.worldBeasts?.astralWorm;
  return id==='voidWalker' && a?.astralPairOf && w?.active && a.astralPairOf===`world-beast:astralWorm:${w.cycle}`;
}
