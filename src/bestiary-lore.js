// The Bestiary's lore and research (Tim, 2026-12-18: "I'm not seeing all the creatures that I fought... there needs to be some lore
// behind these creatures... maybe not give all of it away until we've got to the 1000"; then, "similar to Monster Hunter... the more
// you fight a monster, the more familiar you are with it"; then, the world beasts in a category of their own, each with its own
// story and no shared nature: "the corridor is vast... just like the ocean, you find all kinds of things in it", every one of them
// existing there and pursuing its own aims, as the Wayfarer does).
//
// - BESTIARY_LORE: every creature kind the game can put in front of the Wayfarer, { met, deeper?, deepest?, tim? }. `met` shows on
//   first sight; `deeper` at research rank RESEARCH.lore.deeper; `deepest`, the big reveals, at RESEARCH.lore.deepest and only once
//   the Wayfarer has stood beyond the thousandth crossing (RESEARCH.deep.reach, FAR_REALMS.start: the far realms' own threshold).
//   `tim` marks lore condensed from Tim's own words (the narrative bible, the design docs, code comments quoting him); the rest is
//   written to the bible's tone. Locked tiers show a quiet one-line hint, never the text.
// - Research ranks (RESEARCH.ranks): kills per rank, fewer for the great ones. A rank shows more of a creature's moves (only moves
//   seen, unless the save holds no seen-move record for that kind, when the rank reveals them), then their detail, then its nature
//   and its Echo.
// - The save: `save.codex.kills` (kills per kind) and `save.codex.moves` (move ids seen per kind), additive at schema 14, written
//   only when there is something to keep, normalised and backfilled by story.ts ensureCodexResearch. Nothing here runs per frame:
//   Game marks creatures seen on a half-second cadence (noteCodexSeen), a kill once (noteCodexKill), a move as it starts.
import { MONSTER_PACK, ATTACK_MODULES, MOVEMENT_MODES, BRAINS, AEROMANTLE_KIND } from "./monster-pack.js?v=r1576-4ffd8866bdf4";
import { SEA_CREATURES } from "./sea-creatures.js?v=r1576-4ffd8866bdf4";
import { FAR_REALMS } from "./far-realms.js?v=r1576-4ffd8866bdf4";
import { bestiaryFamily, bestiaryKills } from "./atlas-view.js?v=r1576-4ffd8866bdf4";
import { ELDER_LORE } from "./elderthorn.js?v=r1576-4ffd8866bdf4"; // the Elderthorn (2027-01-01): its three tiers live with its data
import { REND_LORE } from "./rendhorn.js?v=r1576-4ffd8866bdf4"; // the Rendhorn (2026-12-31): its three tiers live with its data

export const RESEARCH = Object.freeze({
  // kills for ranks 1..4 (rank 0: seen). `great`: the Calamities, the elites, a unique creature, a sea boss.
  ranks: Object.freeze({ ordinary: Object.freeze([1, 3, 8, 15]), great: Object.freeze([1, 2, 4, 6]) }),
  max: 4,
  lore: Object.freeze({ deeper: 2, deepest: 3 }), // the rank each lore tier needs (deepest also needs `deep`)
  moves: Object.freeze({ text: 2, detail: 3 }), // a seen move's text (how to avoid it), then its tell, weight and kind
  notes: 4, // its nature and its Echo
  reveal: Object.freeze([0, 1 / 3, 2 / 3, 1, 1]), // the share of moves a rank shows when the save holds no seen-move record
  deep: Object.freeze({ reach: FAR_REALMS.start }), // straight-line sections from the Refuge (save.explored)
  seen: Object.freeze({ reach: 12, every: .5 }), // a creature this near is met; checked every `every` s
  cap: Object.freeze({ kills: 1e6, moves: 32 }),
  weight: Object.freeze([[.6, "light"], [1.1, "steady"], [1.6, "heavy"], [Infinity, "crushing"]]), // a move's damage share, in words
  hints: Object.freeze({
    deeper: (rank) => `More is learned of it at research rank ${rank}.`,
    deepest: "More is told of it beyond the thousandth crossing.",
    both: (rank) => `More is learned of it at research rank ${rank}, and beyond the thousandth crossing.`,
    unseen: "???",
    echo: (rank) => `Its Echo is learned at research rank ${rank}.`,
  }),
});

// Names for the kinds that are neither Monster Pack nor sea creatures (the corridor's first creatures, the elites, the Stalker, the
// Foundry's base kinds), for the rank-up banner.
export const BESTIARY_NAMES = Object.freeze({
  ashling: "Ashling", glassMite: "Glass Mite", sparkWarden: "Spark Warden", ashenHound: "Ashen Hound", veilMoth: "Veil Moth", rootBrute: "Root Brute",
  coilStalker: "Coil Stalker", cinderWisp: "Cinder Wisp", voidSentinel: "Void Sentinel", hollowMarshal: "Hollow Marshal", riftColossus: "Rift Colossus",
  mossGrazer: "Moss Grazer", lanternDoe: "Lantern Doe", hushling: "Hushling", gateRevenant: "Gate Revenant",
  vesperwing: "Vesperwing", gravitantBell: "Gravitant Bell", mireApostle: "Mire Apostle", knifeChoir: "Choir of Knives",
  stalker: "The Stalker", latticeHunter: "Lattice Hunter", riftGrazer: "Rift Grazer", archiveBehemoth: "Archive Behemoth",
});

// Lore. Quiet, concrete, implied: section 1 of the bible is shown, never stated. No entry repeats another's premise.
const L = (met, deeper = null, deepest = null, tim = false) => Object.freeze({ met, ...(deeper ? { deeper } : {}), ...(deepest ? { deepest } : {}), ...(tim ? { tim: true } : {}) });
export const BESTIARY_LORE = Object.freeze({
  // ---- the corridor's first creatures
  ashling: L("Ashlings gather where furnaces once burned and lick the soot from the stones. Travellers who camp by an old kiln wake to find the ash around them full of small prints.", "Left alone, an ashling builds nothing and keeps nothing. It only comes back to the same cold hearth, night after night, as if waiting for it to be lit."),
  glassMite: L("Glass mites feed on the light the Glass Reach holds too long, and grow brittle and bright on it.", "Crush one, and for a moment its shards still show whatever it last looked at."),
  sparkWarden: L("Spark Wardens walk the old power lines as if still on a round. No one living remembers who set them walking.", "Their bolts follow the shape of wiring that is no longer in the walls."),
  ashenHound: L("Ashen hounds follow heat: a fire, a forge, a track still warm. They are the first thing most travellers learn to fear outside the Refuge.", "A hound that loses its pack will lie down by a dead fire and wait there until something finds it."),
  veilMoth: L("Veil Moths drift where the air hangs like cloth, and strike from farther off than anything with such wings should reach.", "Pinned in a collector's case, a veil moth's wings show a different pattern every morning."),
  rootBrute: L("Where roots have grown through buried machinery, sometimes the two stand up together.", "Cut one open and you find gears turned by root, and roots that have learned to turn like gears."),
  coilStalker: L("A coiled hunter that keeps to the middle distance and waits for a traveller to tire. Hollow Ward folk tell their children to walk in the middle of the road, where it cannot keep beside them."),
  cinderWisp: L("An ember that did not go out when its fire did. It keeps its distance, as though afraid of being put out.", "Wisps gather round any hearth left burning overnight, and are gone by morning."),
  voidSentinel: L("A rare floating hunter whose curling arms are never still. Lamps burn lower in a room one has passed through.", "It frames its bolt the way a hand shades the eyes. Some say it is not watching the room at all, but something behind it."),
  hollowMarshal: L("A guardian of a crossing that no longer leads anywhere. It keeps its post all the same, and asks nothing before it strikes.", "Its armour bears the mark of a relay that was never restored.", "Every crossing a Marshal keeps was once on a map. The pages those maps were on are the ones that were torn out.", true),
  riftColossus: L("Something too large for any one room, gathered into a body because a body was the only shape the room could hold.", "Where it fell the floor is level, and stays level, however the room around it settles.", "Those who have met one far out say it is smaller there, as if it needed less of a body to be seen.", true),
  mossGrazer: L("A quiet grazer of the ashwood groves. It harms no one, and the groves it feeds in grow back thicker.", "Travellers leave a handful of moss on a stone for one, the way you might leave milk out for a cat."),
  lanternDoe: L("A shy deer with a soft light under its throat that follows the patient a little way, and then is gone.", "Lost travellers swear a lantern doe walked them to a Wayglass. None of them can say what it looked like by day."),
  hushling: L("A violet stillness seen only from the corner of the eye. Look straight at it and it is not there.", "Hushlings gather where something was nearly said, and then was not."),
  gateRevenant: L("It comes when a dungeon has stood open too long, through the gate you came in by, and it does not stop. Only shelter breaks its hunt.", "Dungeon-dwellers bar their doors when they hear it, though it has never been known to want them.", "It is not hunting you. It is closing what you opened.", true),
  // ---- the elites
  vesperwing: L("A winged hunter of the hour when the light goes grey. Its shape is never quite the same twice.", "Its aspects are said to be chosen by the ground it is met on, the way weather is."),
  gravitantBell: L("A bell that rings without a sound. Loose stones roll toward it before anyone hears it.", "Old founders say every bell has a note it is afraid to sound. This one sounds nothing else."),
  mireApostle: L("Fen folk call it a saint because the reeds grow back greener where it has passed, and the poison it leaves behind seems not to count. It carries Clearroot in its drowned shell.", "Nobody remembers who first called it Apostle, or of what."),
  knifeChoir: L("A segmented thing whose knives circle it like singers round a cantor. Each knife is a small life of its own, and none outlives the choir.", "Struck together, its knives ring in a key no instrument uses."),
  // ---- the water
  lanceeel: L("Fishers know the lanceeel by its pale wake, and step off the line before they think about it."),
  ringcoil: L("A serpent that circles a boat as patiently as a spoon stirring a cup."),
  sinewake: L("Long and weaving, it will follow a skiff for a mile before it makes up its mind."),
  breachfin: L("It falls where its shadow falls. Sailors watch the water for a dark patch that is not a cloud's."),
  mireLeech: L("Small, quick and everywhere in the fens. Waders bind their legs in cloth and still come home bitten."),
  bogLurker: L("It waits in the mire so long that reeds grow up through it. Bubbles are its only warning."),
  grottoEel: L("It hunts the drowned passages, where the water is cold and the light comes from nowhere in particular."),
  angler: L("Its lure is the only light in many grottoes, and divers who follow lights do not always come up."),
  abyssalBeast: L("A heavy shape that keeps the deep grottoes. Its hide is scarred by things larger than it."),
  elderWyrm: L("Every grotto has a cache, and every cache has its wyrm. Nobody knows which came first.", "Divers who have seen two swear it was the same wyrm, though the grottoes lay a hundred sections apart."),
  greywhale: L("It drifts and sings and harms no one until it is struck. Fishers will not sail where one is feeding.", "Its song comes up through the hull of a skiff. Some sailors say it is counting."),
  tyrantMosasaur: L("A sea-lizard as long as a boat that hunts by its shadow. The coast towns keep a bell on the jetty for when the shadow comes in close.", "It lies exposed after a lunge, and knows it; it does not lunge at what it is unsure of."),
  undertowLeviathan: L("A long thing of the open ocean. Its pull is felt before it is seen: the sea seems to lean."),
  reefKraken: L("Reefs rise where it sleeps. When it wakes its limbs come up through rings in the water, like the reef reaching."),
  abyssalKraken: L("It marks what it wants and takes it down. The deepest charts leave its waters blank."),
  stormkraken: L("Its ink spreads like weather. Crews caught in it have come home days late, swearing it was an hour."),
  tentacle: L("One limb of a kraken, risen through the water. Cut it, and somewhere below the kraken feels it."),
  // ---- the Stalker and the Foundry's records
  stalker: L("A silver creature of the Corridor that hunts one traveller at a time, across any distance. It never enters a town, a shelter or a dungeon: it waits at the door.", "It is a six-legged cat, an ape on bat's wings, a puddle of silver, and it does not seem to mind which.", "Some think its kind once built things out in the far reaches: walls that fold into five sides. If so, it no longer remembers, or no longer cares.", true),
  latticeHunter: L("A plated hunter of the Foundry apertures. Viewport keeps a separate record of every one, as though no two were the same creature.", null, null, true),
  riftGrazer: L("A grazer of the apertures, harmless, admitted to the Foundry's records for reasons Viewport does not give.", null, null, true),
  archiveBehemoth: L("The largest of the unclassified lifeforms, met where an aperture opens widest. Its record runs longer than any other in Viewport's books.", null, null, true),
  // ---- the Monster Pack's dungeon creatures
  lumenWraith: L("Nobody has yet found the lantern it is the light of. It drifts through stone as if the stone were mist.", "Miners say it is drawn to a lit face, and burns a line across it to see what is behind."),
  sunderjaw: L("A delver whose mound crosses a room faster than a walk. Floors it has passed beneath ring hollow for years.", "It feeds on nothing anyone has found; it only opens the ground and closes it again."),
  graveLantern: L("An iron lantern on a ghost chain. It cannot abide anything that keeps still, which is why the dead are buried where it does not go.", null, null, true),
  riftLynx: L("A cat that lives in the moment between one step and the next. Hunters who say they have seen one asleep are not believed."),
  siegeBeetle: L("Siege beetles nest on old battlefields, and the oldest carry guns no army has made in living memory.", "Its shell keeps the mortar warm, as a hen keeps an egg."),
  veilSpinner: L("Its webs cross doorways in a pattern that changes with every door. Weavers in the Refuge copy them, and their cloth sells well."),
  strataEel: L("For the Strata Eel the walls are the water and the rooms are the air it comes up into.", "Masons who find a seam of smooth stone through a wall do not build on it."),
  thunderhorn: L("A beast that only knows forward. Fences in its country are built in zigzags because of it."),
  mirrorShade: L("Two of the three are reflections. Nobody has found the mirror it stepped out of.", "It copies faces it has seen, badly, as if from a description."),
  cinderSeraph: L("It rises before it falls, the way a prayer does. Dungeon folk will not light a fire under a high ceiling.", "It is seen on the Pentagons' roofs among the gargoyles, and up there it does not fall at all.", null, true),
  weepingSaint: L("A veiled figure that never moves while it is watched. Nobody has seen its face; perhaps the veil is the face.", "In the old crossings there are shrines where a veiled saint stands with its hands over its eyes. They are carved. Probably."),
  amalgam: L("Many who became one, dragging themselves forward together. Whether they chose it is not known.", "Listen close and it is not one breath but many, out of time with each other."),
  pallidCrawler: L("Where there is one, there is a brood in the next room. They were never counted; nobody wanted to go back for the count.", null, null, true),
  hangedChoir: L("Shrouded shapes swaying on chains, humming a hymn nobody remembers the words to.", "The hum stops just before they drop. Some travellers hum back, and swear it buys them a moment."),
  gnawingMaw: L("A mouth that lives inside the masonry. Rooms where one lives lean toward the wall, and builders call it settling.", "Nothing it swallows is found again, though the wall it lives in is never thicker than a hand."),
  // ---- the Calamities: world beasts and the great hunters
  listener: L("What answered when the relays called. Nobody called it by name; it came because the line was open.", "Each Listener felled opens the Corridor a stage further, as though something had been waiting on the other side of it.", "It wears your shapes because you are the only reader it has ever heard. The sigil on every stone is not its sigil; the Listener only listens.", true),
  questingBeast: L("The beast of the old romances, always hunted and never caught, now hunting back. A furnace burns in its chest, and it never stops.", "Knights spent their lives following it. Whatever it was following, it has found you.", "Beyond the thousandth crossing a domain stands open for it, as if it had a home after all and was only ever going there.", true),
  morphingBlob: L("A mound of living ooze that grows to fill whatever ground it claims. It does not hunt so much as arrive.", "Its bloblets always go home. Cut apart from it, the pieces still know where it is.", "Far out there are pockets crowded with its small kin, in every colour, as though it had passed that way once and split.", true),
  bloblet: L("A piece of the Morphing Blob that wandered off. It will always try to go home, and if it gets there it is part of it again.", null, null, true),
  tremorWorm: L("A worm as wide as a cart that swims beneath the ground and comes up to feed. Where it has passed, the land is soft for a season.", "Farmers in worm country plant only after the first frost, when the ground is too hard for it.", "The tentacles it leaves standing are not its own. They are what it ate, still trying.", true),
  wormTentacle: L("A limb the Tremor Worm leaves standing in the ground. It does not move; it only burns until it is cut down.", null, null, true),
  mountainTurtle: L("A walking mausoleum. Nobody knows whose tomb it carries, only that it walks as if it were carrying someone, slowly, and always onward.", "Nobody has opened the doors in its shell. Those who have stood close say the light inside moves, slowly, like someone reading by a candle.", "Whoever was laid to rest in it was laid to rest a very long way from here, and the turtle is still walking them home.", true),
  nanobotKnight: L("It keeps the forms of a knight's duel exactly, as if it learned them by watching one. Nobody knows where the knight it learned from went.", "Plain steel passes through it like smoke. Fire, sparks, spells and a blade that strikes twice find it.", "Some swear the swarm once had a knight inside it, and did not notice when he was gone.", true),
  psychicCrystal: L("A piece broken off something much larger. It wanders, untroubled, until it is touched, and it is never far from where it was found.", "Its haze reddens before it means harm and goes violet just before it takes hold.", "Beyond the thousandth crossing there is a whole civilisation of its kind, with streets, and smaller minds that keep them.", true),
  voidWalker: L("A figure no bigger than a Wayfarer, walking a road of its own with galaxies opening behind it. Where its greatest star falls, the floor stays wounded for good.", "It goes home through dungeon doors. Whatever is on the other side of those doors for it, it is not the dungeon.", "Now and then it rides the Astral Worm. Whether they are allies, or one of them is only the other's shape, is not known.", true),
  lightningGiant: L("It walks inside its own weather. Where it comes from it is one of many, and it does not seem to know it has left.", "When it calls the sky down onto itself it runs hot, and the bolts fall wherever they please.", "Far out lie the Storm Halls, where young giants learn to swing their clubs and old ones keep the streets.", true),
  briarStag: L("Where it runs, the forest follows. It is said to have come out of the oldest wood, and that the wood did not grow back.", "The trees it calls up burn. Foresters who find a ring of young charred trunks leave by another road.", "Far out its smaller kin keep groves together, gentler of crown, as if the great one had gone out from them once and never gone back.", true),
  crimsonTyrant: L("A dragon as long as a street and red as a forge, that wants every place it stands on. Given time it turns the ground to lava, a stretch at a time, until there is nothing else.", "The country it scorches stays warm for years. Settlers say the stone there never takes frost.", "At the last it bursts like a falling sun. What falls is not always all of it.", true),
  wildStego: L("A stegosaurus as big as a house, blue and fierce-eyed, whose beak has turned to teeth. It is always hungry: it eats the trees as it goes, and would rather eat you.", "It swims with only its plates above the water, and it climbs. Old herders say the only safe place from it is somewhere it has already eaten.", "When it meets the Spinosaurus the two of them fight until the ground gives way. Nobody knows which of them started it, or how long ago.", true),
  triceratops: L("Herds of three-horned beasts graze the newer ground: friendly, wary or wild by nature, never by colour. Some will carry a rider who earns it.", "A herd keeps its young in the middle and its oldest on the side the wind comes from.", null, true),
  spinoRex: L("They call it the Hunter of Hunters. It hunts the hunters first, the Wild Stegosaurus and the Briar Stag, then anything else it sees, and then you.", "It is wild in the oldest sense. Nobody has seen it rest, or eat what it kills, or go anywhere it could call home. It only finds the next hunter.", "Halve it and its skin falls away, and it fights on as white bone. Whatever keeps it moving was never the flesh.", true),
  earthApato: L("A walking garden. The trees its light grows are shaped like itself.", "Its neck is longer than it looks, and longer still when it wants.", "Where it has grazed, woods of small copies of it stand and wait. Some think the wood is the creature, and the beast is only its seed.", true),
  apatoClone: L("It lives only as long as the Earth Apatosaurus needs it, and then it is a tree again.", null, null, true),
  doomChaser: L("It keeps to the Stillworks and does not leave. What it chases there, nobody has seen.", "Its blows sow a frenzy in you; strike back hard enough and you throw it off.", "In the Stillworks nothing moves but it. Some think it is the reason; some think it is the last thing there still keeping time.", true),
  ashenMoth: L("It hatches from a chrysalis hung in the great trees and lives in the ash lands after. Its wing-eyes never go out.", "Up in the branches it only harries. On the ground it fights with everything it has.", "Lamps carried into the ash lands burn grey, as if the Moth had taken the colour of every light it ever followed.", true),
  mothChrysalis: L("It hangs in the great trees, warm. Break it and what is inside comes out early, and angry.", null, null, true),
  astralWorm: L("An elongated blackness that makes and unmakes its own limbs: a worm, a pool, a griffin, a thing of many legs. Its ink remembers every shape it has taken.", "It shares the far dark with the Void Walker, and sometimes carries him.", "Far out lie the Ink Wastes, where its shapes have settled and stayed, as if it had left them there to keep.", true),
  astralMirage: L("An outline the Astral Worm leaves behind it, hungry, there and gone.", null, null, true),
  ankylo: L("The oldest thing that walks: a low armoured dinosaur with long white eyebrows that droop like an old man's. It never fights as bones; when it dies it turns to stone where it fell.", "While its statue stands, nothing near it will fight. Travellers rest beside them.", "Some of the standing stones of the inner lands have a tail club, if you look.", true),
  machineQueen: L("She Who Remakes. Where she walks, creatures are plated over and turn on you as her thralls; she means it as a kindness.", "Her city is Sinter, in the Calcine, where everything fired keeps its shape for good and is no longer itself.", "Beaten in her Crown she gathers again somewhere far off and keeps on roaming. Only the throne stays empty.", true),
  kingCobra: L("It has no lair that anyone has found. With its hood spread, its eyes can walk you to it.", "Struck, it may simply leave its skin behind, lying in the grass like a second snake.", "It swallows Wayfarers whole, and some come out again. None of them will say what it was like.", true),
  sunTitan: L("It has no face to read, and it hunts the young first.", "The marks of its fangs hang burning in the air after the bite has gone.", "It can put out its own light, and what comes out of that dark with it is worse: a pride of lionesses made of night.", true),
  gnashmane: L("It runs the Questing Beast's trail ahead of it, one of its outriders, and where the Stalker hunts it is often near. It is always hungry.", "It leads with its jaws. Its bites and its claws open wounds that bleed as long as you keep moving, and its bites fester: the rot spreads from them for a while after.", "It answers its kin: fight Lumenlynx, Gnashmane or the great reptile of their kin, and another of them may come running to the noise. It is a carrion eater by nature, and its bite carries the rot of what it eats."),
  sunLioness: L("One of the Sun Titan's pride, out of its dark. She does not stay long.", null, null, true),
  mimicEye: L("For a while it can be other beasts. Nobody has seen its own colour.", "It learns the blows you land on it and hands them back. Fight it long enough and it fights like you.", "Nobody has seen its own colour. Perhaps it has none, and only ever borrowed.", true),
  pachy: L("A dome-headed dinosaur that lies as still as an odd-looking rock until you come close. It is always hungry, and it eats meat.", "Hurt it and it plates itself over as a machine of itself; hurt it more and it fights on as fossil bone. Nobody knows which of the three it was first.", null, true),
  gloomvast: L("Below the Pentagon's last room, where the haunts go down. It is larger than the room it fills, and not wholly in it.", "When it closes its hands the light goes out, and cold blue lights come up in the dark, each of them a little of it.", "Nobody who has come back from it describes the same room.", true),
  // ---- canyon craters, the far realms' kin
  earthGolem: L("Packed crater earth that learned to stand. It is found only in the canyons' craters, where something once fell hard enough to wake the ground.", null, null, true),
  crystalCrab: L("It lives only in the canyons' craters. The geodes it leaves behind are hollow, and warm.", null, null, true),
  groveStag: L("Far out in the Corridor its kind keep groves together, gentler of crown than the great Briar Stag.", null, null, true),
  groveMoth: L("It flits about the stag groves of the far reaches, and the stags do not mind it.", null, null, true),
  mossBlob: L("One of the many small blobs that crowd a pocket of the far reaches: moss-coloured, slow, found where the ground is damp.", null, null, true),
  emberBlob: L("One of the many small blobs of the far reaches, the colour of embers and warm to stand near.", null, null, true),
  frostBlob: L("One of the far reaches' small blobs, the colour of meltwater. It leaves a skin of ice wherever it rests.", null, null, true),
  duskBlob: L("A small blob the colour of night, hardest to see at the hour it is named for.", null, null, true),
  saltBlob: L("A small blob the colour of brine. Stone it crosses dries white.", null, null, true),
  gloomwisp: L("It drifts through old keeps. Left alone it splits; together, the wisps pour into something worse.", "Haunted keeps are not haunted by the dead. They are haunted by these, and the wisps do not know the difference either.", null, true),
  gloomgorge: L("What gloomwisps become when enough of them find each other. Its howl turns the world about.", null, null, true),
  gloomShade: L("A cold blue light in the Gloomvast's dark: one of many, and it hardly notices a blow.", null, null, true),
  shardling: L("It floats in the streets of the Crystal Civilisation, with half the mind of the great Crystal, pushing strangers along.", null, null, true),
  prismWarden: L("It keeps the streets of the Crystal Civilisation, and does not like strangers in them.", null, null, true),
  crystalStrider: L("It belongs to the Crystal Civilisation; its little cousins live in the canyons and do not know it.", null, null, true),
  stormling: L("A young one of the Storm Halls. It swings its club as it has been shown.", null, null, true),
  coilWarden: L("It keeps the streets of the Storm Halls, as its makers kept them before it.", null, null, true),
  sparkHauler: L("A worker of the Storm Halls. It does not like to be interrupted.", null, null, true),
  hourAcolyte: L("It worships the Gnomon in the Hourward, and never looks at the hour.", null, null, true),
  sandglassCrawler: L("Its sand runs one way only. In the Hourward that is a prayer.", null, null, true),
  escapementVotary: L("Wound once, long ago, by a hand the Hourward still sings about. It is running down.", null, null, true),
  inkPool: L("In the Ink Wastes the Astral Worm's shapes have settled and stayed. This one keeps its resting pool.", null, null, true),
  inkGriffin: L("The Astral Worm's griffin shape, small and settled into it for good, as if the Worm had stopped needing it.", null, null, true),
  inkWing: L("The Astral Worm's flying shape, kept small and left behind in the Wastes.", null, null, true),
  inkStrider: L("The Astral Worm's trampling shape, left running in the Wastes long after the Worm moved on.", null, null, true),
  inkMaw: L("The Astral Worm's biting shape in small. It is still hungry for something the Worm stopped wanting.", null, null, true),
  // ---- the Pentagons' roofs
  roofGargoyle: L("From the ground it is carving. Up there it is not always carving.", "Masons who work the roofs say there are more gargoyles every year, and nobody carves them.", null, true),
  ridgeDemon: L("It walks the ridges of the Pentagons' roofs as if it has always walked them. Perhaps it has.", null, null, true),
  slateRook: L("They rise all at once from the parapet, and they do not settle for long.", null, null, true),
  roofColossus: L("Fitted blocks stacked into a body, with a lamp where a heart would be. Whatever the lamp looks at long enough is not there afterwards.", "It walks the battlements slowly, as if it knew there was no hurry.", "Stones along its walk are cut square, every one, though nobody has seen a mason up there.", true),
  // ---- the great trees' canopy (canopy-life.ts)
  boughProwler: L("It crosses the canopy in jumps from bough to bough, and it does not fall.", "The Bowerkin say it has never once touched the ground, and that its mother did not either.", null, false),
  nestGlider: L("It keeps the great nests and drops from tier to tier of the crown without a beat of its wings.", "The Bowerkin leave its eggs alone. In return, they say, it leaves theirs.", null, false),
  podSpitter: L("A seed-head rooted where a limb ends in a view. It turns toward whatever climbs out onto the bough.", "Its husks are full of seed that never grows. Nothing it spits takes root, up here or below.", null, false),
  // ---- the Skylands' host (sky-angels.ts; Tim, 2026-12-26: "majestic and terrifying at the same time"; strange, original beings)
  sixfoldHerald: L("A cage of folded blades round one bright lens, hanging from nothing. When the blades open you see the light; when they close, the light sees you.", "Those who come down the Sky Stairs say it chimes as it comes, blade on blade, one note over and over, and not one of them can hum it afterwards.", "Count its blades as it opens and you never get the same number twice. It is not one lantern. It is several, folded into the same place.", true),
  fourfacedWarden: L("It never stops turning. Wherever you stand, one of its four masks is already looking at you.", "The moon, the keyhole and the shell have eyes. The bell has only its crack, and climbers do not agree on what comes out of it.", "Its hands touch nothing and still leave prints in the cloud, straight to wherever it was sent. It is still on the first errand it was given.", true),
  vigilWheel: L("A square, a triangle and an oval of gold, turning at their own speeds, every rim studded with lenses. It does not hunt. It takes measure.", "Its hoops never line up. Climbers who have watched one long enough say that when they do, something somewhere is finished.", "Its arms are not reaching for you. They are measuring the distance between you and the edge of the island.", true),
  lotusVotary: L("Eight jointed arms round a spindle with no face, each holding a tool: shears, a thread-shot, an ember knot, a snaring loop. They take their turn.", "Climbers who have watched one say its arms are not keeping a rhythm. They are keeping a count, and none of them has been there when it ended.", "The threads it pulls run off the edge of the island and down into the cloud. Nobody has followed one to its end, and it has never stopped pulling.", true),
  cloudbearer: L("A tower of ivory bells on six stilt legs, clappers swinging under it. When it walks on an island, the island leans.", "The smallest bell, at the very top, has never been heard to ring. It carries it from island to island all the same, carefully, as if it might yet.", "The islands were not always in the sky. Some of the old ones say they were rung up into it, one toll at a time, and that it has not finished.", true),
  // ---- adventure ground
  hollowMiner: L("It does not know the mine is worked out. It only knows you are in the way.", "It still answers to the shift bell, though nobody rings it.", null, true),
  veinWraith: L("It tore itself out of the rock when the miners came, and has not gone back.", null, null, true),
  lastForeman: L("The mine's last overseer, grown huge on the drills it ordered sunk. Its lamps still sweep the dark for idle hands.", "The tally board at the shaft head has a column for every man. The last line on it always reads the same: all present.", null, true),
  deckSentry: L("A ball of armour on a humming field that keeps one red eye on every deck of the drifting ship.", null, null, true),
  hullWarden: L("A security frame that still walks its rounds aboard the ship. It asks for a pass nobody has carried for generations.", null, null, true),
  riveter: L("A six-legged repair crawler that once kept the hull whole. Now it lobs hot rivets at anything that moves.", null, null, true),
  helmSovereign: L("The ship's mind, given a body to defend the helm. It has held the same course longer than anyone aboard has lived.", "The course is laid for a harbour no chart names.", null, true),
  galleryLurker: L("It keeps the old tombs' galleries, patient as the stone it hangs from.", null, null, true),
  censerWarden: L("A hooded keeper of the tombs' upper galleries, swinging a censer whose smoke settles on whoever walks below.", null, null, true),
  vinehookLeaper: L("It crosses the jungle ruins by their heights and comes down only to strike.", null, null, true),
  thornspitterBloom: L("A fleshy bloom on the old terraces that turns to follow you, as a flower follows the sun.", null, null, true),
  sinkmaw: L("A mouth under a skin of sand. Desert guides step around every dimple in the dunes, and still lose people.", null, null, true),
  cinderKite: L("It loops over the waste all day on the rising heat, and nobody has seen it land.", null, null, true),
  lamplighter: L("It lights the same lamps every night in the old cities, on a beat nobody gave it.", "None of the lamps it lights has any oil in it."),
  knellkeeper: L("It tolls the hours over the high squares, though nobody below is counting."),
  spindriftMedusa: L("A glass bell of violet membrane that rises and sinks with the floating plates, as if it were one of them."),
  prismStilt: L("It steps from plate to plate without crossing the space between, and where it looks the light burns."),
  rimeSentinel: L("Its relief never came. It still holds its spear, and it still keeps the wall walk."),
  lakeGlider: L("It skates the frozen lakes in long silent glides, and it does not stop for anyone."),
  hookhanger: L("It rides the crane rails of a foundry long after the cranes stopped."),
  slagwright: L("A foundry hand with a ladle as long as a man, still pouring for an order nobody remembers placing."),
  gauntDuelist: L("The Gaunt fence as if they were taught by one master, and they never say who.", "They hop and circle and wait; they are cleverer than they look, and they look clever.", null, true),
  gauntCutthroat: L("One of the Gaunt, with two knives and no face. It is in and out again before the blood shows.", null, null, true),
  gauntLongarm: L("One of the Gaunt. It wants you one blade's length away, and it has never been closer to anyone.", null, null, true),
  // ---- the land's later beasts
  landCrab: L("It gave up the sea, and the sea has not been asked. Captain Mushroom rides on the garden on its back.", "Its feet always hurt. Crab country is criss-crossed with small cut tracks.", null, true),
  mushroomGuy: L("One of Captain Mushroom's crew, sprung from a burst of earth. It does not stay long.", null, null, true),
  mireCroc: L("The Loamwake: a crocodile for which the ground is water. It swims through loam and moss and comes up only where the ground turns to stone or ice.", "It lies as still as a log. The logs in its country are counted every morning.", null, true),
  ironCroc: L("The Augerjaw: a crocodile of plate and piston with a drill for a snout. When its core light pulses as it lies still, it is not dead.", "It is found most often near machine country, as if it had been built to keep up with the Loamwake.", null, true),
  hoopwarden: L("The Hoopwarden: wheels within wheels of bronze and bone, every rim set with small eyes that turn as the rings turn, round one burning eye at its hub that never does. It rolls, ricochets and spins on its edge like a dropped coin; corner it and it stalls.", "Tracks of a wheel without a cart run across the dunes and the canyon floors, and stop at the walls.", null, true),
  hitchcrown: L("The Hitchcrown: six tines of old bone round a wet red eye, trailing red ribbons like reins. It rides the creatures of a room, and what it rides runs faster, hits harder and will not flinch. Strike it in its leap and it falls.", "Survivors of the low mires tell of a beast that came at them wearing a crown, and of the crown jumping to the next beast when the first one fell.", null, true),
  hingePair: L("The Hinge Pair: two porcelain masks, each the half of one head, calm and blank until a face comes over them: a smile, a sneer, a scream, something demonic. A beam of light is strung between them, and when they close rim to rim they are one head with a face on each side. They share one life: strike one alone and it only rings; strike both within a breath and the glaze cracks on both.", "The readers of the halls say a story needs two faces to be told, and that the masks will not stop telling theirs until both are broken.", null, true),
  wallwright: L("The Wallwright: a mason-beetle the size of a cart, a hod of dressed stone on its back and a lamp for an eye. Keep masons say it was a journeyman who would not stop building, and that the walls it lays will not hold anyone in for good: it always leaves a way.", "Strong arms and a heavy blade go through its courses; kiting from a distance only gives it time to box you in. When its hod runs dry it tears its own walls down for a boulder, and the boulder bursts on stone.", null, true),
  wallmite: L("The Wallwright's workers: worker beetles that bite, soldier ants with muskets, swarms that fly over stone. Its barracks box lets them out a few at a time, and each crumbles after about a minute. Break the box and no more come.", null, null, true),
  wallworks: L("The Wallwright's stonework: dressed blocks, mortar still wet between the courses. Each block breaks with a good blow; a pillbox only when it is broken whole.", null, null, true),
  kitefather: L("The Kitefather: a spider with a lighthouse on its back, flying four razor kites on glowing lines from its lamp. It cuts, binds and reels you with their lines and spits silk to stick you fast; its face shows only when it bites. Cut all four lines and it comes down hard, legs thrashing at its sides.", "Coast folk say it moored the first ship that ever reached the cliffs, and has been waiting for the wind to bring another.", null, true),
  lemur: L("You never know what a troupe will do: join a fight, start one, or run. They have no sense of what belongs to whom.", "Sometimes, up in the great trees, they just sit with you.", null, true),
  bruiserScreen: L("One of the Foundry Bailiffs, three heavy robots who come for a Wayfarer together. Its screen shows bands of colour, a signal waiting for a programme.", "Nobody knows what writ the Bailiffs serve, only that they have one.", null, true),
  bruiserSkull: L("One of the Foundry Bailiffs, its faceplate a grinning chrome skull. It is the one that laughs, if a machine can.", null, null, true),
  bruiserCone: L("One of the Foundry Bailiffs, the one with no face to read.", null, null, true),
  bruiserTurret: L("A squat sentry the Foundry Bailiffs set down to pin you while they close in.", null, null, true),
  belfry: L("Shepherds say it was the tower of a church whose village walked away, and that it went looking for them. It still rings the hours, wrong.", "Strike its legs and the stone gives course by course; a tower on three legs kneels, and then it swings its bell.", null, true),
  stormwheel: L("Shepherds on the high pastures say a storm with a calm in its middle is following someone. They do not say who, and they bring the flocks in early.", "Stay in the calm: outside it the rain soaks you and the lightning finds you. From under the heart your blows only graze it; strike from the edge of the calm, or break its hailstones.", null, true),
  gnomon: L("Caravan masters say it keeps the hour of a day that ended long ago, and that it is still waiting for the evening. They cross its shadow at a run.", "Its blade is stone, but the shadow is the hand of the clock: stand in the light and strike, strike the sun to stop the clock, and break its hour stones, three at a time, to throw it off-centre. Something above sets it upright again.", null, true),
  errata: L("Scribes in the keeps say every book left unfinished drops a page, and the pages go looking for a reader. One of them was gilt, and it found the others first.", "Strike the paper and it only scatters; the gilt page is the one that bleeds.", null, true),
  lodestarKeel: L("Island fishers say it was a mountain that grew tired of standing, turned over, and had a city built on its roots. The ones who built it live on top; the ones who keep it breathing live inside. Their compasses have pointed at it ever since.", "Standing, it is all rock, pipe and leg; brought down, its iron eye is soft as any eye. Caught under it, dodge: there are people inside, and they have blades.", null, true),
  keelFlyer: L("A flyer from the walking citadel, on a roaring jetpack. Its fuel does not last long.", null, null, true),
  sidelong: L("Fen-cutters will not work facing the water; they say whatever stands behind you in the reeds is only there while you are not looking.", "Turn and catch it at the edge of your sight: held there it cannot hurt you, and your blows land three times over. Hold it too long and it shrieks and is behind you again. Slip its Grasp, or wait out its Stoop, and its body lies open to you from any side.", null, true),
  lumenLynx: L("Frost-herders say the Questing Beast never runs alone: a white shape runs ahead of it, too fast to see, and the grass is lit with violet where it has passed. They call it Lumenlynx, the white star that runs before the hunt, and they say it hunts beside the Stalker when the two trails cross.", "It never stands still. Watch its freckles: when they light, quills are coming, and they all come to the one place you stood. The afterimage is not the beast; the beast is crouched behind it, open to a blow.", "When it drills into the ground, listen; when it does not come back up, look at the sky.", true),
  kaiju: L("Charcoal burners on the coast say it was the ash lands' first smith: it walked into its own forge to stay warm and came out with the iron still in its shoulders. Its kin are two great beasts, Lumenlynx and Gnashmane, and where one of the three is fought the others are seldom far.", "It is slow to turn and slow to walk: circle it and it must turn after you. Only its shoulder charge and its body slam come quickly. Its furrows and scorches burn for a few seconds; jump them or go round.", null, true),
  elderthorn: L(ELDER_LORE.met, ELDER_LORE.deeper, ELDER_LORE.deepest, true), // the Elderthorn (Tim, 2027-01-01)
  rendhorn: L(REND_LORE.met, REND_LORE.deeper, REND_LORE.deepest, true), // the Rendhorn (Tim, 2026-12-31: the Questing Beast's capture-scene brute, "a different form" of it)
  unfolder: L("Surveyors say the ground where it has been is the only true square in the world. They say it fondly, and from a long way off.", "Shut, it is only stone. Open, it is mostly light, and the light is where it bleeds.", null, true),
  skyWhale: L("Sailors swear a whale once swallowed a balloon and liked the view so much it never came down. Thunderbelly does not say.", "When its gasbag tears it groans like a ship's timbers, and every gull for miles goes quiet.", null, true),
  [AEROMANTLE_KIND]: L("The Aeromantle: an eight-armed thing as big as a house that will not keep to the sea. It crawls up the beach, it swims, and when it likes it fills its mantle and floats off like a fairground balloon.", "Sailors swear its pale parts were never made: they grew, the way a pearl grows round grit. Nobody can say what the grit was.", "It thinks with every arm. Fell it and a little of that comes away with you.", true),
  // ---- the Calcine (narrative bible section 10)
  titheWagon: L("The White Cart pushes itself along the fired ruts toward Sinter, carrying its tithe in cages.", null, null, true),
  levigator: L("Set in the Calcine's clay quarry to keep the white slip stirred. The slip it keeps holds nothing up.", null, null, true),
  mouldKeeper: L("Warden of the Pattern Store, where Sinter keeps the moulds it remakes things from. It presses copies of strangers out of wet clay.", "One mould in its store is in a traveller's shape, and nothing has ever set in it.", null, true),
  clayCopy: L("Pressed from wet clay in a traveller's shape. It comes apart at a touch.", null, null, true),
  linesman: L("It keeps the signal pylons' lenses turned toward the city. It still climbs.", null, null, true),
  finisher: L("Glazer of the Vault of Seconds, finishing what the kilns left half made.", "The seconds it keeps are the parts of Wick's people that fired true.", null, true),
  halfThrall: L("It is waiting for its glaze. Until it has it, it breaks like a pot.", null, null, true),
  tollwarden: L("It keeps the Kiln Pass, and the toll it asks is not money.", null, null, true),
  assayer: L("It weighs everything brought into Sinter and writes the weight in its ledger. It cannot write down a thing that weighs nothing.", null, null, true),
  sinterKestrel: L("A small bird of white porcelain that keeps Sinter's roofs the way the lamps keep its streets. Its head turns.", null, null, true),
  glazier: L("Firer of the White Mitre. It asks you to hold still: it only crazes if you move.", null, null, true),
  concord: L("They were one man once, they say, and keep better as five.", null, null, true),
  ligature: L("It keeps the span strung between two spires of the Mitre. A loose leaf of a firing book is caught in its cables.", null, null, true),
  ligatureAnchor: L("A porcelain bollard that holds the Ligature up. It does not fight. It only holds.", null, null, true),
  breaker: L("One of the Queen's champions in the Crown, built like a lineman who lifts and assembled from a reactor jewel's own plates.", null, null, true),
  hookwing: L("A porcelain flier of the Crown. It dives, carries off what it catches, and forgets what it carries.", null, null, true),
  distributor: L("A reactor jewel set in the Crown's floor. Now and then it rises, chiming, and builds a Breaker out of itself.", null, null, true),
  wallGate: L("A tall porcelain gate in the Crown's wall. It opens in its turn, and her minions step out changing as they come.", null, null, true),
});

// ---- who and what
const NO_KIND = Object.freeze({});
// Is `kind` a creature the Bestiary keeps (a Monster Pack kind, a sea creature, or one named above)?
export const codexKind = (kind) => typeof kind === "string" && (Object.hasOwn(MONSTER_PACK, kind) || Object.hasOwn(SEA_CREATURES, kind) || Object.hasOwn(BESTIARY_NAMES, kind));
export function researchName(kind) { return MONSTER_PACK[kind]?.name || SEA_CREATURES[kind]?.name || BESTIARY_NAMES[kind] || String(kind); }
// The great ones need fewer kills: the Calamities, the elites, a unique creature, a sea boss.
export function researchGreat(kind) {
  const pack = MONSTER_PACK[kind] || null, fam = bestiaryFamily(kind, pack);
  return fam === "world" || fam === "elite" || !!pack?.unique || !!SEA_CREATURES[kind]?.boss;
}
// The kills that count for research: what the save keeps (atlas-view.ts bestiaryKills reads both the codex and the older counters);
// a kind slain before kills were kept (its Echo held, its record defeated) counts as one.
export function researchKills(save, kind, slain = false) { const k = bestiaryKills(save, kind) || 0; return k > 0 ? k : slain ? 1 : 0; }
export function researchRank(kills, great = false) { const T = RESEARCH.ranks[great ? "great" : "ordinary"]; let r = 0; for (const n of T) if (kills >= n) r++; return r; }
// "Rank 2 · 4 more for rank 3", or the last rank.
export function researchNext(kills, great = false) { const T = RESEARCH.ranks[great ? "great" : "ordinary"], r = researchRank(kills, great); return r >= RESEARCH.max ? null : { rank: r + 1, need: T[r] - kills }; }
// The farthest the Wayfarer has stood from the Refuge, in straight-line sections (save.explored's "rx,ry" keys), or the farthest
// before a Cleaving Rite cut, if that was more.
export function bestiaryReach(save) {
  let far = 0; const ex = save?.explored;
  if (ex && typeof ex === "object") for (const key in ex) { const c = key.indexOf(","); if (c < 0) continue; const d = Math.hypot(Number(key.slice(0, c)) || 0, Number(key.slice(c + 1)) || 0); if (d > far) far = d; }
  // The Cleaving Rite (cleaving-rite.ts, Tim 2027-01-02: "no cuts to the Bestiary"): a cut never takes lore back. The reach before
  // each cut is kept (save.cleavingRite.bestiaryReach) and read here, and only here: the beasts' scaling still falls with a cut.
  const mark = Number(save?.cleavingRite?.bestiaryReach); if (Number.isFinite(mark) && mark > far) far = mark;
  return far;
}
export const bestiaryDeep = (save) => bestiaryReach(save) >= RESEARCH.deep.reach;
// The lore tiers to show: [{ tier, text }] unlocked, [{ tier, hint }] locked (one line, never the text). `extra` adds in-world lines
// kept elsewhere to a tier (the Pentagons' vent-life, the roofs' codex line): { met: [], deeper: [] }.
// Pages kept shut past rank and reach (Tim 2027-01-01): the Rendhorn's deepest line opens only once a Questing Beast or Rendhorn that has
// changed at least once (rendhorn-hooks.ts, the shift) has been felled (save.codex.shiftFelled); until then it is a mystery.
export const LORE_GATES = Object.freeze({
  rendhorn: Object.freeze({ deepest: (save) => !!save?.codex?.shiftFelled, hint: "The last page is reserved for hunters who know the beast's true nature." }),
});
// Notes a page gains once she has met something (Tim 2027-01-01): the Rendhorn's storm form's line joins its first tier once she has
// fought it (save.codex.rendStorm, rendhorn-hooks.ts).
export const LORE_NOTES = Object.freeze({
  rendhorn: Object.freeze({ met: Object.freeze({ when: (save) => !!save?.codex?.rendStorm, get text() { return REND_LORE.storm; } }) }),
});
// `extra.gated`: the save, so a kind's LORE_GATES can shut a tier (menu-journal.ts passes it).
export function bestiaryLoreTiers(kind, rank, deep, extra = NO_KIND) {
  const q = BESTIARY_LORE[kind] || null, out = [], more = (t) => (Array.isArray(extra?.[t]) ? extra[t].filter(Boolean) : []);
  const join = (t, base) => [base, ...more(t)].filter(Boolean).join(" ");
  const N = LORE_NOTES[kind]?.met, note = N && extra && "gated" in extra && N.when(extra.gated) ? N.text : null;
  const met = [join("met", q?.met), note].filter(Boolean).join(" "); if (met) out.push({ tier: "met", text: met });
  const deeper = join("deeper", q?.deeper);
  if (deeper) out.push(rank >= RESEARCH.lore.deeper ? { tier: "deeper", text: deeper } : { tier: "deeper", hint: RESEARCH.hints.deeper(RESEARCH.lore.deeper) });
  if (q?.deepest) {
    const rankOk = rank >= RESEARCH.lore.deepest;
    const G = LORE_GATES[kind], shut = !!(G && extra && "gated" in extra && !G.deepest(extra.gated));
    if (shut && rankOk && deep) out.push({ tier: "deepest", hint: G.hint });
    else out.push(rankOk && deep ? { tier: "deepest", text: q.deepest } : { tier: "deepest", hint: rankOk ? RESEARCH.hints.deepest : deep ? RESEARCH.hints.deeper(RESEARCH.lore.deepest) : RESEARCH.hints.both(RESEARCH.lore.deepest) });
  }
  return out;
}
// The one plain line at the top of a page: a Monster Pack kind's first sentence (the rest is its move list, below); any other
// kind's whole short description.
export function bestiaryPlainLine(text, pack = false) {
  const s = String(text || "").trim(); if (!pack) return s;
  const m = s.match(/^.*?[.!?](?=\s|$)/); return m ? m[0] : s;
}
// A Monster Pack kind's moves for its page: [{ id, name, text?, detail? }] shown, or { unseen: true } in their place.
export function bestiaryMoves(save, kind, rank) {
  const def = MONSTER_PACK[kind]; if (!def) return [];
  const ids = [...new Set([...(def.attacks || []), ...(def.bossAttacks || [])])].filter((a) => ATTACK_MODULES[a]?.name);
  const seenList = save?.codex?.moves?.[kind], seen = Array.isArray(seenList) ? new Set(seenList) : null;
  const byRank = Math.ceil(ids.length * (RESEARCH.reveal[Math.max(0, Math.min(RESEARCH.max, rank))] || 0));
  return ids.map((id, i) => {
    if (seen ? !seen.has(id) : i >= byRank) return { id, unseen: true };
    const a = ATTACK_MODULES[id], m = { id, name: a.name };
    if (rank >= RESEARCH.moves.text && a.text) m.text = a.text;
    if (rank >= RESEARCH.moves.detail) {
      const w = RESEARCH.weight.find(([lim]) => (Number(a.damage) || 0) <= lim)?.[1] || "steady", bits = [];
      if (Number(a.windup) > 0) bits.push(`tell ${Number(a.windup).toFixed(1)} s`);
      bits.push(Number(a.damage) > 0 ? `${w} blow` : "no blow of its own");
      const tags = (a.tags || []).filter((t) => t !== "melee"); if (tags.length) bits.push(tags.join(", "));
      m.detail = bits.join(" · ");
    }
    return m;
  });
}
// Its nature, at the last rank: what it is made of and how it moves and thinks (the pack's own words for it).
export function bestiaryNature(kind) {
  const d = MONSTER_PACK[kind]; if (!d) return null;
  const tags = (d.tags || []).filter((t) => !["elder", "minion", "brood", "roof", "angel"].includes(t)); // ("angel": the Skylands' host's internal mark)
  return [tags.length ? `Nature: ${tags.join(", ")}.` : "", MOVEMENT_MODES[d.movement]?.name ? `Movement: ${MOVEMENT_MODES[d.movement].name.toLowerCase()}.` : "", BRAINS[d.brain]?.name ? `Temperament: ${BRAINS[d.brain].name.toLowerCase()}.` : "", d.sizeClass ? `Size: ${d.sizeClass}.` : ""].filter(Boolean).join(" ");
}

// ---- recording (Game). Each writes only what is new; nothing allocates once a kind is known.
function codexOf(save) { const c = save.codex ||= { creatures: {}, places: {}, features: {} }; c.creatures ||= {}; return c; }
// Creatures within `reach` tiles of `p` are met (a half-second cadence, from Game's update).
export function noteCodexSeen(save, enemies, p, reach = RESEARCH.seen.reach) {
  if (!save || !p || !Array.isArray(enemies)) return 0;
  let n = 0;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e || e.dead || e.illusion || e.foundryId || save.codex?.creatures?.[e.kind]) continue;
    if (!(Math.abs(e.x - p.x) <= reach && Math.abs(e.y - p.y) <= reach) || Math.hypot(e.x - p.x, e.y - p.y) > reach || !codexKind(e.kind)) continue;
    codexOf(save).creatures[e.kind] = true; n++;
  }
  return n;
}
// A move started near the Wayfarer: seen.
export function noteCodexMove(save, kind, id) {
  if (!save || !MONSTER_PACK[kind] || !ATTACK_MODULES[id]) return false;
  const c = codexOf(save), list = (c.moves ||= {})[kind] ||= [];
  if (list.includes(id) || list.length >= RESEARCH.cap.moves) return false;
  list.push(id); return true;
}
// A kill: met, counted (from what the save already holds, so an older counter is never double-counted), and the new research rank
// when it rose ({ rank, name }) or null.
export function noteCodexKill(save, e) {
  const kind = e?.kind;
  if (!save || !e || e.illusion || e.foundryId || e.stalkerOf || e.astralCompanionOf || !codexKind(kind)) return null;
  const c = codexOf(save), great = researchGreat(kind), before = researchKills(save, kind), was = researchRank(before, great);
  c.creatures[kind] = true;
  (c.kills ||= {})[kind] = Math.min(RESEARCH.cap.kills, before + 1);
  const rank = researchRank(before + 1, great);
  return rank > was ? { rank, name: researchName(kind) } : null;
}
