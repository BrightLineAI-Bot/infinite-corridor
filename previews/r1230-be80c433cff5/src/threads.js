// Threads (release 627; docs/narrative-bible.md section 6, "stories across several dungeons"; Tim: "keep weaving multi-crossing
// quests like the Seven Bells and the Surveyor's Chain through the world; Tim loves them"). Ten more threads, written in one
// sitting (Tim, 2026-10-31: "do your narrative passes... 10 sets... condense them into today"). Each thread is a handful of
// pieces scattered through ordinary crossings of its own band of the map; any crossing of that band that holds the thread offers
// the next piece not yet found, so no piece is ever stranded in one crossing (the rule the Torn Pages keep). A crossing where a
// piece was found keeps it, read. When the last piece of a thread is found, its ending is written in the Journal and the Reciter's
// Tome keeps the thread as a book. A crossing holds at most one thread piece (`chance`, by seed; `minDepth` from the Refuge).
// All writing is original to the game. Pure rules: no DOM. Save: save.lore.threads = { threadId: [dungeonId, ...] } (additive,
// normalised by ensureThreadState).
import { hashSeed } from "./random.js?v=r1230-be80c433cff5";
import { IDENTITY_FRAME, saveFrame } from "./journey-start.js?v=r1230-be80c433cff5";
import { READING_BANDS, READINGS, READING_ORDER, ARCANA_REGIONS, ARCANA_UNLOCKS, inArcanaHome, regionVersionOf, regionFrame, arcanaHint, readingRegionHint, readingKnown, arcanaHas, ensureArcanaState } from "./lore.js?v=r1230-be80c433cff5";
import { BELLS, bellsRung } from "./bells.js?v=r1230-be80c433cff5";
import { SURVEYOR, surveyorFound, surveyorReach } from "./surveyor.js?v=r1230-be80c433cff5";
import { TORN_PAGES, pagesFound } from "./torn-pages.js?v=r1230-be80c433cff5";
import { FAR_REALMS, farDistance } from "./far-realms.js?v=r1230-be80c433cff5";
import { REWARD_CARRIERS, threadReward } from "./quests.js?v=r1230-be80c433cff5"; // progression Phase 7: what finishing a thread (or the Second Wayfarer's trail) gives

export const THREAD_RULES = { chance: .07, minDepth: 3, later: .025, third: .025, fourth: .04, fifth: .025 }; // third (release 707): the wave 3 roll, made only where the first two rolls found nothing; fourth (2026-11-04): the wave 4 roll, made only where the first three found nothing (a little likelier: the near band is small and its crossings are mostly spoken for); fifth (2026-11-05): the wave 5 roll, made only where the first four found nothing
// later: threads written after release 627 (`wave` 2 and on) are rolled separately, only in crossings that hold none of the first
// ten, so no crossing changes the thread it already offered.
// band: which stretch of the map holds the thread, as a distance from the Refuge (THREAD_BANDS; they overlap, so a crossing may
// hold one of two bands' threads and even the nearest band has crossings enough). relic: how the piece is drawn (renderer.ts
// drawThreadRelic). Pieces are found in order.
// The story budget (Tim, 2026-11-05: "I don't really want to increase story density, but my goal is to get out to 1000 and then
// beyond, so we should have story density going out that far... The density it has now is pretty good... I don't want to increase
// it. Find a way to merge these stories into the whole Corridor without making it too many stories"). From story version 1, a
// crossing holds a thread piece with chance `perCrossing` at every distance from `minDepth` out, with no end: the first ten's roll
// as before, then, where it placed nothing, one shared roll whose chance is the budget left over (sharedRate), choosing evenly
// among every later thread listed for that stretch (`shared`). The waves' own rolls (later, third, fourth, fifth) belong to
// version 0, the crossings first entered before the budget, which keep exactly what they offered. Version 1's budget (`byVersion[1]`, 0.13) is the density
// of the near-and-middle stretch (7 to 18 sections out) as it stood before wave 5: the most a stretch held while Tim played.
// shared: { storyVersion: [bands] }: the stretches a later thread shares slots in, from that story version on. A crossing pinned
// to a version (its dungeon history's `storyVersion`, set once by game.ts pinDungeonLayout) picks among the threads listed at or
// before it, so a new thread written from now on adds a new version key (and bumps STORY_BUDGET.version) and never a wave: it
// splits the slots of crossings not yet entered, and adds none. Never edit an existing key.
// Story version 2 (Tim, 2026-11-05: "trim the shared story rate to about 12%"; "Yes, you should write them for out past 1000"): the
// budget of crossings first entered from then on is 0.12 (`byVersion`; version 1 keeps 0.13, version 0 the waves), and the far
// threads (band `beyond`) join the shared roll out past FAR_REALMS.start. There they take a larger share than the threads that
// share the whole deep band (`weight`, from version 2 only), so the stories written for the far realms are the ones met there,
// in place of the generic draws, not on top of them. Never edit a `byVersion` entry; a new version adds one.
// Story version 3 (Tim, 2026-11-06: "I'm sure we can have more stories... there's tons of room to find stories... the world is huge
// and I intended it to be massive"; the far stories should be the main ones out past 1000, since they only exist there): two more
// far threads (the Enumerator's Count, the Tinker's Tags) join the beyond slots at the same budget, and every far thread takes a
// weight of 3 there from version 3 (`weight: { version: w }`, the latest at or before the crossing's version), so the five take
// about 0.79 of the shared slots past FAR_REALMS.start. Crossings pinned at version 0, 1 or 2 roll exactly as before.
// Story version 4 (Tim, 2026-11-06: past 1000 the Second Surveyor and the Sleeper held their own 0.07, about four times any far
// thread, and once a veteran had read them those slots showed nothing): from version `firstTenGivesWay` on, past FAR_REALMS.start
// (straight line, band `beyond`) the first ten's roll takes no slot, and its share joins the shared roll, so the whole 0.12 is
// shared there among the far threads and the deep-band shared threads at their weights. Inside 1000 version 4 rolls exactly as
// version 3, so the first ten can still be read on the way out. Crossings pinned at version 0 to 3 roll exactly as before.
// Story version 5 (2026-11-19): no thread changes and the budget stays 0.12; it marks the crossings first entered from then on, the
// only ones that may hold the Second Wayfarer's footprints (second-wayfarer.ts SECOND_WAYFARER.storyVersion), where no thread
// piece lies. Every roll here reads a version through `>=` or "the latest entry at or before", so version 5 rolls exactly as 4.
// Story version 6 (2026-11-21, the daily narrative pass): the Washing at Sallowby joins the shared roll of the middle and far bands
// (`shared: { 6: ["middle", "far"] }`), splitting the slots of crossings first entered from then on and adding none; the budget
// stays 0.12. Crossings pinned at version 0 to 5 roll exactly as before; at version 6 every crossing holds a piece exactly where
// version 5 would, and only the shared slots of those two bands are re-split.
// Story version 7 (every offered goal can be completed): the budget stays 0.12 and every roll reads exactly as version 6. It marks
// the crossings first entered from then on, the only ones where a begun thread's next piece may be certain (THREAD_CERTAIN below):
// a thread that pays something needs all its pieces, and on some seeds the whole world held too few crossings with them.
// Story version 8 (2026-11-26, the daily narrative pass): the Turves of Scarrow Moss joins the shared roll of the far band only
// (`shared: { 8: ["far"] }`, 19 to 70 walked; never the deep band, so nothing past 70 or 1000 changes), splitting the slots of
// crossings first entered from then on and adding none; the budget stays 0.12. Crossings pinned at version 0 to 7 roll exactly as
// before; at version 8 a crossing holds a piece exactly where version 7 would, and only the far band's shared slots are re-split.
// Story version 9 (2026-11-28, the daily narrative pass): the Midwife's Ribbons joins the shared roll of a new band, `reaches`
// (71 walked to FAR_REALMS.start - 1: past the far band and short of the far realms, the stretch whose pool was thinnest),
// splitting the slots of crossings first entered from then on and adding none; the budget stays 0.12. Crossings pinned at version
// 0 to 8 roll exactly as before; at version 9 a crossing holds a piece exactly where version 8 would, and only the shared slots of
// that stretch are re-split. Nothing inside 71 walked or past 1000 straight-line changes.
// Story version 10 (2026-11-30, the daily narrative pass): Biscuits for a Wake joins the shared roll of the far realms (band
// `beyond`, past FAR_REALMS.start straight-line) at the far threads' weight, 3, and is the first far thread with a home (lore.ts
// ARCANA_REGIONS.sets.biscuits, east, 1000 to 1100 straight-line), so the Journal, a traveller's rumour and the compass can lead to
// it. It splits the slots of crossings first entered from then on and adds none; the budget stays 0.12. Crossings pinned at version
// 0 to 9 roll exactly as before; at version 10 a crossing holds a piece exactly where version 9 would, and only the far realms'
// shared slots are re-split. Nothing inside 1000 straight-line changes.
// Story version 11 (2026-12-03, the daily narrative pass): the Bounds of Coldmere joins the shared roll of the deep reaches (band
// `reaches`, 71 walked to FAR_REALMS.start - 1), home south-east, 140 to 200 straight-line (lore.ts ARCANA_REGIONS.sets.bounds),
// splitting the slots of crossings first entered from then on and adding none; the budget stays 0.12. Crossings pinned at version
// 0 to 10 roll exactly as before (threadIn, every region version); at version 11 a crossing holds a piece exactly where version 10
// would, and only the reaches' shared slots are re-split. Nothing outside the reaches changes: not inside 71 walked, not past 1000
// straight-line, and not the corners walked 1000 or more yet inside 1000 straight-line (band `deep`, never `reaches`). (Note
// verified 2026-12-04: the rolls hold as written; the one thing they do not cover is story version 7's certainty, whose band test
// (threadEligible) reads a thread's own band at any version from 7, so once the Bounds are begun a crossing in the reaches pinned
// at version 7 to 10 but never yet dressed may hold its certain next stone, as the Ribbons' may since version 9. No crossing
// already dressed changes: its `threadLot` is kept.)
// Story version 12 (2026-12-04, the daily narrative pass): the Swallows of Withy Fen joins the shared roll of the far realms (band
// `beyond`, past FAR_REALMS.start straight-line) at the far threads' weight, 3, home south, 1000 to 1100 straight-line (lore.ts
// ARCANA_REGIONS.sets.swallows): the second far thread with a home, a quarter turn from the Biscuits' east. It splits the slots of
// crossings first entered from then on and adds none; the budget stays 0.12. Crossings pinned at version 0 to 11 roll exactly as
// before; at version 12 a crossing holds a piece exactly where version 11 would, and only the far realms' shared slots are
// re-split. Nothing inside 1000 straight-line changes. As with every homed thread, once it is begun a far crossing pinned at
// version 7 to 11 but never yet dressed may hold its certain next ring (threadEligible, above).
// Story version 13 (2026-12-06, the daily narrative pass): the Grafts of Orley Bottom joins the shared roll of the deep reaches
// (band `reaches`, 71 walked to FAR_REALMS.start - 1) beside the Ribbons and the Bounds, home north-east, 220 to 300 straight-line
// (lore.ts ARCANA_REGIONS.sets.grafts), splitting the slots of crossings first entered from then on and adding none; the budget
// stays 0.12. Crossings pinned at version 0 to 12 roll exactly as before (threadIn, every region version); at version 13 a
// crossing holds a piece exactly where version 12 would, and only the reaches' shared slots are re-split. Nothing outside the
// reaches changes: not inside 71 walked, not past 1000 straight-line, not the corners walked 1000 or more yet inside 1000
// straight-line. As with every homed thread, once it is begun a crossing in the reaches pinned at version 7 to 12 but never yet
// dressed may hold its certain next graft (threadEligible, above).
// Story version 14 (2026-12-09, the daily narrative pass): the Hiders of Pinfold Lane joins the shared roll of the far realms (band
// `beyond`, past FAR_REALMS.start straight-line) at the far threads' weight, 3, home west, 1000 to 1100 straight-line (lore.ts
// ARCANA_REGIONS.sets.hiders): the third far thread with a home, a quarter turn from the Swallows' south. It splits the slots of
// crossings first entered from then on and adds none; the budget stays 0.12. Crossings pinned at version 0 to 13 roll exactly as
// before; at version 14 a crossing holds a piece exactly where version 13 would, and only the far realms' shared slots are
// re-split. Nothing inside 1000 straight-line changes. Its end opens an Arcana passive, Found You (lore.ts ARCANA_UNLOCKS), the
// only way it is had. Kept light (Tim, 2026-12-09): four pieces, no compass trail, no rumour, found by wandering. As with every
// paying thread, once it is begun a far crossing pinned at version 7 to 13 but never yet dressed may hold its certain next mark
// (threadEligible, above).
export const STORY_BUDGET = { version: 14, perCrossing: .12, byVersion: { 1: .13, 2: .12, 3: .12, 4: .12, 5: .12, 6: .12, 7: .12, 8: .12, 9: .12, 10: .12, 11: .12, 12: .12, 13: .12, 14: .12 }, firstTenGivesWay: 4 };
// The budget of a crossing pinned to story version `version`: the latest entry at or before it (0 below version 1).
export const budgetFor = (version) => { let p = 0; for (const [v, b] of Object.entries(STORY_BUDGET.byVersion)) if (Number(v) <= version) p = b; return p; };
// beyond (story version 2): the far realms, measured straight-line from the Refuge as the realms are (far-realms.ts farDistance),
// from FAR_REALMS.start out. Every other band is measured in sections walked (|rx| + |ry|).
export const THREAD_BANDS ={ near: [3, READING_BANDS.middle], middle: [READING_BANDS.campaign + 1, READING_BANDS.far], far: [READING_BANDS.middle + 1, 70], deep: [READING_BANDS.far + 1, Infinity], beyond: [FAR_REALMS.start, Infinity], reaches: [71, FAR_REALMS.start - 1] }; // reaches (story version 9): walked, so never inside the far band (to 70) and never in the far realms (a straight line of 1000 is at least 1000 walked)
const STRAIGHT_BANDS = new Set(["beyond"]);
export const THREADS = {
  lamplighter: { title: "The Lamplighter's Round", band: "near", relic: "lamp", colour: "#ffcf7a",
    pieces: [
      "An iron lamp on a hook where no wall is. The wick is trimmed. A card tied to the handle says: \"Round begins here. Light them in order. Someone is coming home late.\"",
      "A second lamp. Its glass is clean, though nothing here is clean. The card says: \"Second of the round. Don't hurry. Nobody who hurries has ever been the one who was waited for.\"",
      "A third lamp, the oil fresh. The card: \"He said he would come by the low road. I keep the low road lit. It is a long road and I am not young.\"",
      "A fourth lamp, its hook bent by a hand that leaned on it. The card: \"Twenty years. The lamps do not mind. Lamps are the patientest things that were ever made.\"",
      "A fifth lamp, and the card is blank on one side. On the other, in another hand: \"I came by the high road. Nobody told me there was a low one.\"",
      "The last lamp. When it takes the flame, every lamp behind you on the round answers it, far off, one after another, like a word passed down a line of people standing in the dark.",
    ],
    ending: "The round is lit end to end. Somewhere at the start of it, an old woman who is only a shape now sets down her taper and sits. She is not waiting any more. She is watching someone come down a road that is finally bright enough to see. The Corridor does not say whether it is him. It lets you walk the round once more, in the light, before the lamps go out one at a time behind you." },
  letters: { title: "Letters Not Sent", band: "near", relic: "letter", colour: "#e8dcc0",
    pieces: [
      "A letter, folded small, never sealed. \"Dear one. The well is dry again and the boy has your way of standing with his hands behind him. I will not write about the war because you are in it and I am not.\"",
      "A second letter, the same hand. \"I have started sending these into the Corridor. The postman said there is no road to where you are. I said there is a road to everywhere if you are patient with it.\"",
      "A third. \"The boy asked what you look like. I could not remember your left hand. I remember your right one perfectly. I am frightened of how much of you I am keeping by only one hand.\"",
      "A fourth, the ink thin. \"If you are reading this you are not you. Forgive me. Whoever you are, eat something. Sit down. You walk like someone who has been walking a long time.\"",
      "A fifth, unfinished. \"The boy is grown. He writes to you now too. Neither of us knows where the letters go. We agreed it is better than knowing where they don't.\"",
      "The last letter has no name on it at all, and it is addressed, in a careful hand, to \"the one who keeps finding these.\"",
    ],
    ending: "\"To the one who keeps finding these. We know you are not him. We have known for a while; the Corridor is not a postman. But someone has been carrying our letters from place to place, and that is more than a road ever did for us. So these are yours now. When you are tired, read one. It will say: sit down. Eat something. Someone, somewhere, hoped you would come home.\"" },
  choir: { title: "The Choir of Stones", band: "middle", relic: "stone", colour: "#b8c4d8",
    pieces: [
      "A grey stone, chest-high, with a hole bored through it. When the air moves it hums one low note, and goes on humming after the air is still.",
      "A second singing stone, a third above the first. The two notes find each other across the crossings, faintly, the way two people hum the same song in different rooms.",
      "A third stone, a fifth above. Moss grows only on the side that faces the others, as if it, too, is listening.",
      "A fourth stone. Someone has scratched a name into it and then scratched the name out. The note it sings is a little flat, as if it is the one thing here that remembers what the name was.",
      "A fifth stone, high and thin-voiced. Standing beside it you can hear all five at once, and for a moment the chord almost resolves.",
      "The sixth stone, the root of the chord, was buried. You clear the soil from its mouth and it begins.",
    ],
    ending: "All six stones sing together and the chord resolves. It is a lullaby, very old, in a language that no one alive has spoken; it was sung, once, in a hill village to a child who was afraid of the dark, and the child grew up and grew old and died, and the song outlived them all by being cut into stone. The Corridor keeps it. Some nights, if you are quiet in a crossing, you will hear it again, and something in you that was afraid of the dark will lie down." },
  clockmaker: { title: "The Clockmaker's Hours", band: "middle", relic: "clock", colour: "#d8b87a",
    pieces: [
      "A stopped pocket-watch on a chain, its hands at one o'clock. Engraved inside the lid: \"For the hour you were born.\"",
      "A second watch, stopped at three. Inside the lid: \"For the hour you first walked to the end of the lane alone.\"",
      "A third, stopped at six. \"For the hour you left home. I wound this one for a month after, out of habit, and then I stopped.\"",
      "A fourth, stopped at nine. \"For the hour the letter came. I do not want to say more. A clock should only keep time, not what happened in it.\"",
      "A fifth, stopped at eleven. \"For the hour I understood I had been making these for you all along, and not for the customers.\"",
      "The last watch is still running. Its lid says only: \"For an hour I have not seen yet.\"",
    ],
    ending: "Six watches stopped at six hours of somebody's life, and one still ticking. The clockmaker made them, one by one, for a child who went into the Corridor and was not read again. The last watch, the running one, is set to no hour of the child's life at all. It is set to yours. It is not counting down. It is only keeping you company, the way a clock in an empty house keeps the house company." },
  ferry: { title: "The Ferryman's Fares", band: "middle", relic: "coin", colour: "#c9a24a",
    pieces: [
      "A worn coin set on a flat stone, as if left for someone. Stamped on it, very small: a boat, and a hand holding an oar.",
      "A second coin, the same stamp. Under it, a scrap: \"He would not take my fare. He said I had crossed before. I have never crossed anything.\"",
      "A third coin. \"He keeps a list, he says. He showed me the river. I asked again. He showed me again. I have been sitting here a long while, thinking about it.\"",
      "A fourth coin, scratched smooth from being turned in a pocket. \"I think the river is the list. I think everyone who ever crossed it is still in it, somewhere, a little.\"",
      "A fifth coin, and beside it a child's drawing of a man in a boat, waving.",
      "The sixth fare is not a coin. It is a button, the kind that comes off a coat in a hurry. Someone paid with what they had.",
    ],
    ending: "Six fares, never taken. The ferryman of the river that remembers does not charge anyone who has crossed before, and it turns out that everyone has; the river is old and every life touches it once. You were never asked to pay. You only carried the fares the others left, so that someone, at last, would notice they had tried." },
  moth: { title: "The Moth Saint", band: "far", relic: "moth", colour: "#d6cfe8",
    pieces: [
      "A dead moth the size of a hand, wings folded, laid on a square of cloth as carefully as a relic. The dust of its wings has made a faint picture on the cloth: a face.",
      "A second moth on a second cloth. The face in the dust is the same face, a little older.",
      "A third. The face is turned away now, toward something bright out of the picture.",
      "A fourth. The face is half gone, worn into light, as if it has been looking at the bright thing for a very long time.",
      "A fifth cloth, and no moth. The dust on it is only a shape of wings, open, and in the middle, nothing.",
      "The last moth is alive. It rises from the cloth, circles you once, and goes up toward a light you cannot see.",
    ],
    ending: "In the far reaches someone made a saint of a moth: not for anything it did, but for wanting the light so much it was willing to be undone by it. The faces on the cloths are the one who kept the shrine, wearing away year by year into the same wanting. The Corridor does not say whether this is holy or terrible. Out here, at the edge of what it remembers of being human, it has begun to forget the difference." },
  library: { title: "The Drowned Library", band: "far", relic: "book", colour: "#7fb3c8",
    pieces: [
      "A book swollen with water, its pages fused. On the one page you can part: a catalogue number, and a single line, \"The thin places came up through the floor in the night.\"",
      "A second drowned book. \"We moved the histories upstairs. Then the poetry. The water does not seem to want the histories. It goes for the poems first.\"",
      "A third. \"The librarian will not leave. She says a book is a place the Corridor is a little thicker, and that we are standing on the last of the thick places.\"",
      "A fourth. \"Today the water read to us. I do not know how else to say it. It rose to the shelf of ballads and the room was full of voices that were not ours.\"",
      "A fifth, nearly dry. \"She has gone into the water to fetch the ballads back. She is a strong swimmer. She has been gone since morning.\"",
      "The last book is perfectly dry, and blank, and someone has written on the flyleaf: \"Shelved.\"",
    ],
    ending: "The library is under the thin places now, where the Corridor runs fluid and holds no shape for long. The librarian did not drown. She is shelved: one more voice among the ballads the water reads aloud on nights when no one is there to hear it. If the dungeon water ever seems to be saying something, it is. It is reading. It has always been reading." },
  orchard: { title: "Seeds for an Orchard", band: "far", relic: "seed", colour: "#9cc46a",
    pieces: [
      "A paper twist of seeds tucked into a crack. Pencilled on it: \"Apple. Bitter. Plant where the trenches were.\"",
      "A second twist. \"Pear. For the field where the guns stood. Pears are slow. That is the point.\"",
      "A third. \"Plum. For the road the soldiers came home by, though fewer came home than went.\"",
      "A fourth, damp, already sprouting a white thread of root. \"Cherry. Plant it anywhere a child will find it.\"",
      "A fifth. \"Walnut. Plant it for someone who isn't born yet. You will not eat from it. Plant it anyway.\"",
      "The last twist is empty except for a note: \"I have planted the last of them. Carry the papers instead. Someone should remember there was a war before there was an orchard.\"",
    ],
    ending: "An orchard stands somewhere in the second campaign's country, on ground that was a battlefield, and the children who eat its bitter apples do not know why they are bitter. That is what peace is: forgetting on purpose, so that there can be apples. You carry the seed papers. Someone should remember. It might as well be the one the Corridor cannot hold on any page." },
  cartographer: { title: "The Second Surveyor", band: "deep", relic: "compass", colour: "#9fd4c0",
    pieces: [
      "A brass compass whose needle points not north but down, into the ground. Scratched on the case: \"M. C., after A. C.\"",
      "A second compass, pointing sideways, out of the world. A note folded under it: \"Father's chain measured the Corridor across. I mean to measure it down.\"",
      "A third. The needle spins slowly and does not stop. \"There is no bottom. There is only further. I have stopped writing depths and started writing what it feels like.\"",
      "A fourth. \"It feels like being read by something that does not know how to read yet. It goes over the same line again and again.\"",
      "A fifth compass, its glass cracked from the inside. \"I think it is learning. I think we are the alphabet.\"",
      "The last compass points at you.",
    ],
    ending: "Abel Corwin's daughter took her father's work further than he dared: not across the Corridor but down, into where it stops being made of anything human. Her compasses are the record. Each one points at what was most real where she stood: the ground, then out of the world, then nowhere, then at the Wayfarer. She is not lost. She is where her last needle points, which is the same place yours does." },
  sleeper: { title: "What the Sleeper Dreams", band: "deep", relic: "shell", colour: "#e0b8d8",
    pieces: [
      "A spiral shell, pale pink, too large for any sea you know. Held to the ear, it does not sound like the sea. It sounds like breathing, very slow.",
      "A second shell. In this one the breathing catches, the way a sleeper's does at the edge of a dream.",
      "A third. Words now, too slow to follow: one syllable every few heartbeats, in no language.",
      "A fourth shell. The syllables have become a name. It is not your name. You recognise it anyway, the way you recognise your own face in a stranger's child.",
      "A fifth. The breathing has quickened. Whatever sleeps is close to waking, and it is dreaming about a road.",
      "The last shell is silent, and warm, as if a moment ago someone was holding it to their ear from the other side.",
    ],
    ending: "Something very large sleeps under the Far Sleep, and it dreams, and the Corridor is one of the things it dreams. The shells are where its breathing comes up. Lately it has been dreaming about a road, and someone walking it who no one ever read. It has not woken. If it does, the Corridor may end, or it may only be remembered properly, at last, by the one who dreamed it." },
  // The daily narrative pass (2026-11-02; docs/narrative-bible.md section 1, "What the Corridor is made of": the Corridor has
  // density, not matter; its water is where it runs thin).
  wellDigger: { title: "The Well-Digger's Rope", band: "far", relic: "rope", colour: "#c8a878", wave: 2, shared: { 1: ["far", "deep"] },
    pieces: [
      "A coil of rope, knotted every arm's length, the end frayed where it was cut. A tag on the first knot: \"Fourth day. The village has no water. I am digging until I find some. Knot one is how deep I was when I started counting.\"",
      "More of the same rope, and the knots further apart. The tag: \"The ground gets easier the deeper I go. The spade goes in like it is going into bread. My wife says that is not how ground works. My wife has never dug this deep.\"",
      "A length of rope gone dark and soft, as if it had been wet a long time. The tag: \"Found water. It is not wet. It closes round your hand like water and lets go like water and your hand comes out dry. The children drank it. They say it tastes of nothing, and that the nothing is very good.\"",
      "The rope here is tied round a stone, as a weight. The tag: \"I let the stone down to see how deep the water goes. The rope ran out. I tied on more. The rope ran out. The stone has not touched anything. It has not stopped going down.\"",
      "No rope this time, only the tag, pinned to the ground with a nail: \"The water is rising. Not like a flood: it is the ground that is going, getting thinner, the way the dark gets thinner before morning. The village is standing in it to the ankles and nobody is wet.\"",
      "The end of the rope, knotted round a wooden cup, the cup full to the brim and dry. The last tag, in a child's hand: \"Papa went down to see where the stone went. He said hold the rope. We are holding it. It still pulls sometimes.\"",
    ],
    ending: "The rope runs down from the cup into nothing you can see, and when you put your hand to it, it pulls: once, slow, the way a man in deep water pulls to say he is still there. Somewhere a village is standing in thin ground holding a rope. The Corridor does not say what is at the other end. It only lets you feel that something is, and that it is still digging." },
  // The narrative pass of release 707 (docs/narrative-bible.md section 1: the Corridor keeps what is read and loses what is not;
  // doors in it open onto where things were read last). Wave 3: rolled apart from waves 1 and 2, so no crossing changes.
  tollKeys: { title: "The Tollkeeper's Keys", band: "middle", relic: "key", colour: "#d8c070", wave: 3, shared: { 1: ["middle", "deep"] },
    pieces: [
      "An iron key as long as your forearm, on a ring with a paper tag: \"Gate of the North Road. Toll one copper. If the gate is gone, the key still knows where it stood.\"",
      "A brass key, smaller, its teeth worn smooth. The tag: \"The mill door. The mill burned in my grandfather's time, but people still knock, so I keep the key. Sometimes the knocking stops when I turn it in the air.\"",
      "A small key of bone. The tag, in a careful hand: \"Our house. I locked it when we left for the Refuge. I told the children we would come back. There is no house now and no road to it, but I lock it again every night, so it is kept.\"",
      "A key no longer than a finger, warm to hold. The tag: \"I do not know what this opens. I found it in my pocket after a dream about a door with light under it. Every key I have ever carried has been to somewhere I was. This one is to somewhere I have not been yet.\"",
      "A key of glass, so clear you see it only by the tag tied to it: \"I tried it in the air at the edge of the world and the air had a keyhole. I did not turn it. I am the tollkeeper; I have never once been the one who goes through.\"",
      "The last ring holds no key at all, only the tag: \"I gave the glass key to a traveller who did not know where they came from. If you are reading this, it was you. Turn it when you are ready. The toll is paid.\"",
    ],
    ending: "The tollkeeper kept every door his people ever passed through, long after the doors were gone, because a door that someone still holds the key to is not quite lost. The Corridor works like that: what is still kept, still is. He gave the last key away to someone with no door of their own. You feel for it in your pocket and do not find it, and then you do, warm, as if you had been carrying it the whole time." },
  // The narrative pass of release 712: two more wave 3 threads in a later layer (`layer: 1`). The bands overlap, so a wave 3 crossing
  // picks only among the earliest layer that has a thread in band there: the Tollkeeper's crossings (middle, 7 to 35) keep it, and these
  // two share the far band's wave 3 crossings that held nothing, from 36 to 70 out (the far band's outer half). Kept out of the deep
  // band on purpose: the deep's thread density is the first ten's own rate (threads-627 checks it). That is story version 0; under the
// story budget (STORY_BUDGET) both share the far and deep slots.
  weaver: { title: "The Weaver's Cloth", band: "far", relic: "spool", colour: "#c8a0b8", wave: 3, layer: 1, shared: { 1: ["far", "deep"] },
    pieces: [
      "A spool of grey thread, wound tight, with a scrap of cloth pinned to it. The note: \"For the Refuge, a blanket big enough for everyone. I have the warp up. I will weave a row for every person who comes through the door.\"",
      "A spool of red thread, half used. The note: \"A boy came in today with his shoes in his hand, so the shoes would not wear out. I wove his row in red. It is the brightest row so far. He asked to see it every morning.\"",
      "A spool of something that is not thread at all: a long braid of someone's hair, very fine. The note: \"An old woman with no name she could remember. She gave me this to weave her row with. It is the softest row. Nobody minds that it is hair.\"",
      "An empty spool, chewed at one end. The note: \"No one came this week. I wove a row anyway, of nothing, the loom going through the motions. When I held it up to the lamp the empty row had a shape in it. I think it is someone on their way.\"",
      "A spool of thread that glows faintly, the colour of the light in a crossing. The note: \"The blanket is longer than the room. Longer than the Refuge. I unroll it and it goes on into the Corridor and I cannot find the end. The rows I have not woven yet are already there, waiting.\"",
      "The last spool holds only a tag: \"I found your row. I did not weave it. It was there when I reached it, the colour of the road, with a gap in it the shape of a door. I have left the needle in it. Finish it when you come.\"",
    ],
    ending: "Somewhere in the Refuge a blanket goes on being woven, a row for everyone who has ever come in from the Corridor, and it is longer than the place that holds it. The weaver never reached its end, because the end is still coming in at the door. Your row is in it, the colour of the road, with the needle left where you can find it.",
  },
  mirror: { title: "The Mirror That Remembers", band: "far", relic: "mirror", colour: "#b8d0e0", wave: 3, layer: 1, shared: { 1: ["far", "deep"] },
    pieces: [
      "A shard of mirror wrapped in cloth, with a label: \"Do not look into this unless you are ready to be remembered. It does not show you. It shows the last person who looked, and it is very polite about it.\"",
      "A second shard, larger, its back scratched with a name too worn to read. The label: \"Today it showed a woman I have never met, combing her hair. She looked up and nodded to me as if we had agreed something. I nodded back. I hope I have kept my side of it.\"",
      "A shard in a wooden frame, the frame burnt at one corner. The label: \"It showed me my mother at my age. She did not know me. Mirrors here keep what they saw, the way the Corridor keeps what is read, and it is very lonely to be kept and not known.\"",
      "A shard that is only dark, as if it reflected a room with no lamp. The label: \"Nobody had looked into this one for so long that it forgot how to show anything. I sat with it all night and talked. By morning it showed a candle. I think it was mine.\"",
      "A shard that shows, if you are not careful, the back of a traveller's head, walking away into the deep dark of a crossing. The label: \"Do not call out. They do not know they are being kept. When they turn round, they will be somewhere else.\"",
      "The last shard fits the others like the last piece of a plate. The label: \"Put them together and it shows whoever is still coming. I have put them together. It shows you. You are tired and you are nearly here. I have kept a chair.\"",
    ],
    ending: "The mirror is whole now, and it shows no one who has gone, only someone still on the way: you, tired, nearly there. Whoever made it understood the deep crossings better than anyone: here nothing seen is ever quite lost, and to be remembered is not the same as to be found. Somewhere at the end of a corridor there is a chair kept for you.",
  },
  // The daily narrative pass of 2026-11-04 (docs/narrative-bible.md section 1: the Corridor is made of what is remembered, and it has
  // density, not matter; here a jar weighs as much as its flower is remembered). Wave 4, the near band (which no later thread held
  // before): rolled only where none of the first three rolls placed a thread, so no crossing changes what it offered.
  beekeeper: { title: "The Beekeeper's Jars", band: "near", relic: "jar", colour: "#e8b84a", wave: 4, shared: { 1: ["near"] },
    pieces: [
      "A small jar of honey sealed with wax, heavier than a jar that size should be. The label, in a round hand: \"Clover, from the field behind the school. My bees found it out here. I did not know that field was still anywhere.\"",
      "A second jar, the honey dark. The label: \"Lilac, from the bush by my mother's door. She has been gone forty years. The bees go out into the Corridor and come home with her doorstep on their feet.\"",
      "A third jar, the honey pale and thin, and it weighs almost nothing. The label: \"Heather, from a hill I saw once from the back of a cart. The bees had to fly a long way for something I hardly looked at.\"",
      "A jar with a crack mended in string. The label: \"I could not remember the name of the yellow flower by the river, and in the morning the jar was lighter. I sat and said all I knew of it, the smell, the dust it left on my fingers. By evening it was heavy again.\"",
      "A fifth jar, nearly empty, a bee asleep on the lid. The label: \"I forget more than I used to. So I give the jars away, to travellers, to the children at the Refuge. Eat it slowly, I tell them, and think of a field. The bees can find any field that somebody is thinking of.\"",
      "The last jar is full to the brim and as light as an empty one, the honey almost clear. The label, in a shakier hand: \"I do not know what flower this is. Nobody I ask knows. The bees came home with it all the same, so somewhere someone still remembers it. I hope they know they are keeping a field.\"",
    ],
    ending: "The beekeeper is old now and cannot name half her flowers, but her bees still go out into the Corridor every morning and come home heavy, and they only ever come home from somewhere that someone remembers. The jars she gave away are a little heavier each time somebody opens one and thinks of a field. You taste the last one. It tastes of a place you cannot name, and for a moment you are sure you have stood in it.",
  },
  // The daily narrative pass of 2026-11-05 (docs/narrative-bible.md section 1, "What the Corridor is made of": tools are ideas given a
  // handle). Wave 5, the middle band (which held only the Tollkeeper among the later threads): rolled only where none of the first four
  // rolls placed a thread, so no crossing changes what it offered.
  toolmaker: { title: "The Toolmaker's Handles", band: "middle", relic: "handle", colour: "#c89a62", wave: 5, shared: { 1: ["near", "middle"] },
    pieces: [
      "A spade handle of pale ash, worn smooth where a palm went, with no blade on it. The tag, in a square hand: \"For Orrin at the bottom farm. The iron did not come this year. I sent him the handle anyway, so he would have something to hold. He says he will make do.\"",
      "A hammer handle, hickory, shaped to a small hand, and no head. The tag: \"For the cooper's girl. She brought it back this morning to show me the barrel she hooped with it. I have knocked on the barrel. It is sound. I have stopped asking how.\"",
      "A knife handle of bone, bound in waxed cord, the tang hole empty. The tag: \"My father used to say the iron is the part that argues with the world, and the handle is the part that agrees with it. The ground out here does not seem to want arguing with. It only wants to be asked.\"",
      "A scythe snath, the long crooked handle a scythe hangs on, worn grey and thin as a walking stick. The tag: \"Old Marit's. She mowed the far meadow with it sixty years. The blade wore away to nothing in the last ten and she never noticed, and the hay went on falling.\"",
      "A short round handle with nothing at either end, no hole and no shoulder, only a groove where fingers close. The tag: \"A man came to the forge who did not know what he needed. I made him this. He held it a while, and his face went quiet, and he walked off toward the hills, and the hills let him through.\"",
      "The last is hardly a handle yet: a stave of ash with the bark still on one side, a single cut where the grip will be. The tag, in a hand gone shaky: \"For the traveller who keeps finding these. I have not shaped it. Your hand will. Whatever you are carrying it for, hold it as if you meant it. That is all a tool ever was.\"",
    ],
    ending: "In a year the iron did not come, the toolmaker of the middle country went on making handles, and the handles went on working: a spade with no blade that dug, a hammer with no head that hooped a barrel sound, a scythe that mowed for ten years after its blade was gone. You close your hand on the last stave. It is already worn to your grip, as if you had carried it for years, and for a moment you know exactly what it is for. Then you do not, and it is still in your hand.",
  },
  // Story version 6 (2026-11-21, the daily narrative pass; docs/narrative-bible.md section 1, "the river and its eddies" and "density,
  // not matter"; section 6 item 5). A washerwoman of Sallowby whose thin water takes out any stain, and with it whatever the stain
  // kept. Never a wave: it shares the middle and far bands' slots from story version 6 (crossings first entered from then on; the
  // far band too, so that enough crossings hold it to read it through), and its home (lore.ts ARCANA_REGIONS) is south-east, 12 to 30 out. Listed before the far threads; no older pool holds it, so none
  // changes order. Once begun, the compass may follow it to the crossing that holds the next bundle (thread-trails.ts); its end
  // leaves a little money on the post (THREAD_GIFTS), no ability.
  washing: { title: "The Washing at Sallowby", band: "middle", relic: "bundle", colour: "#d9d2c2", shared: { 6: ["middle", "far"] },
    pieces: [
      "A bundle of washing in a clean sheet, tied with tape, lying where nothing has ever been washed. It is still damp. The slip pinned to it is in a round, careful hand: \"Sallowby, below the stepping-stones. One smock, the miller's girl's, grass on both knees. The water at the steps runs thin this year and takes out anything. Came out white. One farthing. N. Ashby.\"",
      "A second bundle, the same tape, the same knot. The slip: \"One shirt, Tam Rudd's, blood at the cuff from the night the barn went up. Came out white. When he came for it he thanked me, and asked what barn. I said I must have heard it wrong.\"",
      "A third bundle, the sheet wet through. \"What comes out goes down to the eddy under the alders and turns there, every colour Sallowby ever spilled on itself, slow as a spoon in a pot. I can pick out the miller's girl's grass. At dusk something comes down to the eddy and drinks. I hear it lap. I have not looked, and I do not mean to.\"",
      "A fourth bundle: a man's coat of good wool, folded with more care than the rest. \"Ada Fenn brought me her husband's coat to wash the smell of him out, because she could not sleep for it. It came out clean. In the morning she was at my door, asking me to put him back. She cannot find his face. There is no washing a thing back in. I take in no more grief.\"",
      "A fifth bundle, tied in a hurry. Inside, unwashed, an apron stiff with forty years: jam, lamp-black, a grandchild's fever, a mother's last medicine. \"Mine. I hung it on the line to look at, and in the morning it was gone, peg and all, the line still swinging. The thing at the eddy has stopped drinking. At dusk it stands in the shallows now, and faces the line.\"",
      "The last bundle is only a sheet folded square, the tape tied over nothing. \"Left on the post in the night, a farthing on top: one cloak, green going grey, bronze at the clasp. I washed it twice and nothing came out. There was nothing on it to come out. While I worked, the thing at the eddy came up and stood at my shoulder, looking at it. Then it went back down, and did not drink.\"",
    ],
    ending: "At Sallowby, below the stepping-stones, the water ran thin enough to take out any stain, and Nell Ashby took in washing there. What came out went down to the eddy under the alders, and whatever the stain had kept went with it: a barn on fire, a fall in the lane, a husband's face. She took in no more grief after that, and never washed her own apron, and whatever came down at dusk to drink from the eddy she never looked at. The bundles that went off her bank in the night fetched up a long way downstream, in places she never walked, still damp. On a post by a ford a cloak hangs folded, a farthing on it. Nothing in the eddy is the colour of it." },
  // The daily narrative pass (2026-11-26, story version 8; docs/narrative-bible.md section 6 item 5): the Turves of Scarrow Moss.
  // A far-band thread in the shared roll, home north-west: a peat-cutter on a moss under the cloud (the Cloudfells' peat hags)
  // finds that the moss keeps whatever falls in it, and that her village sleeps warm on burning what it kept. Section 1's "made of
  // what is remembered" and "density, not matter" (the deep banks never dry), and the river's eddies (2026-11-07), none of it said.
  turves: { title: "The Turves of Scarrow Moss", band: "far", relic: "turf", colour: "#6b5640", shared: { 8: ["far"] },
    pieces: [
      "A slab of black peat cut square by a narrow spade, dry as a biscuit, set on a stone out of the damp. Pressed into one face is a hazel leaf, still green. Under it, a strip of birch bark scratched with a nail: \"Scarrow Moss, the top bank. Kept back from the stack because of the leaf. The rest went to the fires. H. Mayne.\"",
      "A second turf, darker, from lower in the bank, and in it the lid of a wooden butter-dish, whole. The bark: \"Second bank. Old Pell burned one of these at Candlemas and his house smelled all night of new hay, and of a dairy he never kept. He slept like a boy, he says. Now everybody wants second-bank turves.\"",
      "A third turf, heavy, with a child's shoe set in it, laced with plaited grass. \"Third bank. The deeper I cut, the warmer they burn and the longer. A handful lasts the night, and the room fills with other people's kitchens: bacon, wet wool, a name called up a stair. Nobody asks whose. I keep back the ones with something showing.\"",
      "A fourth turf, with nothing in it you can see. \"The moss is lower than it was. Where we cut, it does not grow again; it took longer than anyone can count to lay down what we burn in a winter. My mother said the moss keeps whatever falls in it. She never said what for. I have stopped selling from the fourth bank.\"",
      "A fifth turf, black and heavy as a stone, wet at the heart though the bark with it is a year old. \"Fifth bank. These will not dry. I set them on the stack and by morning they are wetter, as if the moss were still in them and wanted them back. I carry them off the moss now, out along the drove road, and leave them in dry places where nobody will make a fire.\"",
      "The last is not peat but grey clay, from under the bottom bank, and set in it are footprints: a child's bare feet, and a dog's beside them, sharp-edged, as if made this morning. The bark: \"Under all of it. Somebody walked out here before there was any moss, and the moss began over them and kept it. I have cut no more. Let the rest lie.\"",
    ],
    ending: "On Scarrow Moss, under the cloud, the peat lay in banks, each laid down over the one before, and whatever fell in it was kept: a leaf, a lid, a child's shoe, a summer nobody living had seen. The village burned it, and slept warm in rooms that smelled of other lives, and the moss went down a little every winter and did not come back. Hester Mayne cut down through it to the clay and found where it began: a child and a dog, walking out together. She cut no more. Out along the drove road the turves she would not burn still lie in dry places, a long way from any fire." },
  // The daily narrative pass (2026-11-28, story version 9; docs/narrative-bible.md section 6 item 5): the Midwife's Ribbons. A
  // thread of the deep reaches (band `reaches`, 71 walked to the far realms), home south-west: a village midwife is sent for from
  // farther and farther out, and every child she holds is a child to her, while each mother takes back something else (a wren, a
  // hare, something warm in the grass), and none of them is wrong. Section 1's "everything met is a rendering", and the drift
  // from human to less human with distance, none of it said. It does not end on the Wayfarer.
  ribbons: { title: "The Midwife's Ribbons", band: "reaches", relic: "ribbon", colour: "#b8443c", shared: { 9: ["reaches"] },
    pieces: [
      "A strip of red flannel tied in a bow round a stone, the way a midwife marks a house where a child came safe. A card is tucked under the knot, in a firm hand: \"Ebb Common. A boy, at the turn of the night, both well. I tie one on the gate so the street knows. M. Tull, midwife.\"",
      "A second ribbon, tied round a gatepost with no fence on either side of it. The card: \"Sent for past the last farm, by a man I had never seen. A girl, small and loud. I gave her to her mother, and her mother laughed and said, but she's a wren, look at her. I looked. She was a girl. Mothers say things.\"",
      "A third ribbon, round a turf stone. \"Farther. A woman in a house of turf, labouring alone. What came had ten fingers and ten toes, and I said so. She turned it to the light and said, a hare, a little hare, as if I had lied to spare her. She was not sorry. She held it the way a hare is held. Thirty years at this, and I could not tell you what I saw.\"",
      "A fourth ribbon, tied round a thorn. \"No house. There was the mother, and I could not have said what she was, only where: low in the grass, warm, breathing like a bellows. I did what I know. It came, and in my arms it was a child, and I wrapped it, and she took it from me with something that was not hands. I think she saw me the way I saw it. I think she took me for something kind.\"",
      "A fifth ribbon, faded nearly white. \"I cannot find the road back to Ebb Common, and I have stopped minding. Every one I deliver out here is a child while I hold it and something else the moment I give it back. I do not think it is them that change. I keep tying the ribbons. Somebody should know a child came safe.\"",
      "The last is not a ribbon, only the card, pinned to the ground with a hairpin. \"Sent for again, and I went. It was very large, and very old, and very quiet, and I do not know how long it laboured; there was no night out there to count by. When it came I held it, and it was a boy, at the turn of the night, both well. I have tied my last ribbon on him. Let them say what he is.\"",
    ],
    ending: "Margery Tull was the midwife at Ebb Common for thirty years, and tied a red ribbon on every gate where a child came safe. Then she was sent for from farther out, by people she did not know, and then by mothers she could not have named, and she went, because a midwife goes. Every one she held was a child, ten fingers, crying, and every mother took back something else, a wren, a hare, a warmth in the grass, and none of them was wrong. Out where she went there are no gates, so the ribbons are tied on stones and thorns, faded nearly white. Something very large and very old wears one, somewhere, and is well." },
  // The daily narrative pass (2026-11-30, story version 10; docs/narrative-bible.md section 6 item 7): Biscuits for a Wake. A far
  // thread (band `beyond`), written for the Hollow Kin's country (far-realms.ts FAR_REALM_INFO monsterFolk: the people who do not
  // blink), and the first far thread with a home (east, 1000 to 1100 straight-line). Funeral biscuits wrapped in white paper and
  // sealed in black, the old way, for a slater of Harrow End whom nobody at home names any more: what his widow lets go of, slowly,
  // comes out to people who sit up with it, and then she comes too, all at once. Section 1's "made of what is read and
  // remembered" and the river's eddies (2026-11-07: what has passed collects elsewhere), and a seam in what the Hollow Kin are;
  // none of it said. It does not end on the Wayfarer.
  biscuits: { title: "Biscuits for a Wake", band: "beyond", relic: "biscuit", colour: "#e6dfcc", shared: { 10: ["beyond"] }, weight: { 10: 3 },
    pieces: [
      "A biscuit wrapped in white paper and sealed with black wax, the old way, for a funeral. On the paper, in a careful hand that seems to have copied every letter from somewhere: \"In memory of Jos Pellow, slater, of Harrow End. He whistled on roofs. Eat, and say his name.\" The biscuit is fresh. The thumb that pressed the wax left no lines in it.",
      "Another, sealed the same. \"Jos Pellow fell from the chapel roof in his fortieth year and walked with a stick after, and still went up ladders when nobody was looking. This came to us in the night. We do not know who told it. We have set a place for him at the table.\"",
      "A third. \"Jos Pellow married Bett Coyle late, in a wet April. She said his whistling was the only tune he knew and he did not know it. They had no children. He slated her mother's roof twice and would not be paid.\" Under it, smaller, the same name written over and over, Bett, Bett, Bett, like a hand trying the shape of a word it has taken to.",
      "The paper is mostly empty. \"Less of him comes now, and what comes is smaller: a blue cup with a chip in the lip, a dog called Fly, the smell of slate after rain. Someone there is letting him go, slowly, and kindly. We keep what she lets go of. We sit up with it. We do not shut our eyes at a wake.\"",
      "A fifth, sealed twice over. \"Bett Coyle has come to us this morning, all of her at once, the way they come when there is nobody left at home to let them go slowly. We have put her beside him. She knew the tune. She whistled it for us, and it was not a tune. We have baked for two.\"",
      "No biscuit, only the paper, folded small, with a slate nail pressed into the wax. \"The wake for Jos Pellow and Bett Coyle is over. Nobody at Harrow End says either name now. There is nobody at Harrow End. We say them, in the mornings, before the hearths are lit. We have the whistling almost. Take this, for coming. That is the custom, we were told.\"",
    ],
    ending: "In the country where the people do not blink, they keep wakes for the dead of other places, the ones nobody at home names any more. Jos Pellow, slater, of Harrow End, came to them a little at a time while his widow grew old and let him go, and they sat up with every piece: the roof, the stick, the chipped blue cup, the dog called Fly. Then Bett Coyle came, all at once, and they baked for two. They say both names in the mornings now, before the hearths are lit. They have nearly got his whistling, which was never a tune." },
  // The daily narrative pass (2026-12-03, story version 11; docs/narrative-bible.md section 6 item 5): the Bounds of Coldmere. A
  // thread of the deep reaches (band `reaches`, 71 walked to the edge of the far realms), home south-east, 140 to 200 straight-line:
  // the first home in the long stretch between the Ribbons' 110 and the far realms, and the first south-east past the Washing's 30.
  // A parish that beats its bounds every spring, bumping the youngest on each stone so that someone will mind where it ends; as
  // fewer walk them the stones stand farther out, though nobody moves them, until its last clerk walks them alone and sets the last
  // herself. Section 1's "made of what is remembered" and "density, not matter" (a place held by fewer runs thinner and wider),
  // none of it said. It does not end on the Wayfarer.
  bounds: { title: "The Bounds of Coldmere", band: "reaches", relic: "boundstone", colour: "#b5ae98", shared: { 11: ["reaches"] },
    pieces: [
      "A boundary stone, knee-high, cut with a C and a 1, a peeled willow wand laid across its top. Under the wand, a leaf torn from a book: \"Bounds of Coldmere, walked at Rogationtide. Stone the first, by the ford. Thirty-four of us, and the band. Bumped: Wat Carey, aged seven, gently, head to the stone, and given a penny, so he will mind where we end. L. Orme, clerk.\" There is no ford here.",
      "A second stone, cut with a C and a 4, the wand across it. \"Stone the fourth, at the hawthorn on Cold Lane. Eleven of us. The stone was not at the hawthorn. It was half a mile on, past the Hilliers' gate, and the hawthorn was with it, in flower. Nobody moved it; you could not move that hawthorn with a team. We beat it where it stood. No boys this year. Wat Carey bumped himself, and we gave him the penny anyway.\"",
      "A third, cut with a C and a 7. \"Stone the seventh. Two of us, Wat and me. It took us four days to come to it, past Brede and the Brede bounds and on over country neither of us had a name for. Coldmere runs a long way now. Wat is going to the town at Michaelmas. He set his hand on the stone a while and said nothing, and I gave him the penny, and he kept it.\"",
      "A fourth, cut with a C and a 9. \"Stone the ninth. One of us. I have been walking since the hay. The ground out here gives a little underfoot, like a bed someone has just got up from, and the light comes from no side in particular. The stone stood up in it as square as it ever stood by the mill. Inside our bounds this year: a great deal of wind; a hare-coloured thing that watched me eat and did not want any; me.\"",
      "A fifth, cut with a C and a 10. \"Stone the tenth. I did not find it for a long while. I walked out past where it ought to be and on, and came back, and walked out again, and at last I saw that I was walking round it, the way you walk round a word you cannot think of. When I stopped looking it was there at my knee. It does not stand in anything now. It stands.\"",
      "The last stone was cut by no mason. The C and the 11 are scratched with a knife, deep and patient, and the wand is laid across. Under it: \"Stone the eleventh and last, set by me, where I sat down. This is where Coldmere ends. Bumped: Lettice Orme, clerk, aged seventy-six, gently, head to the stone, and she did not cry, and was given a penny, so she will mind where we end.\"",
    ],
    ending: "Coldmere walked its bounds every spring and bumped the youngest on each stone, gently, with a penny after, so that someone would mind where the parish ended. Then there were fewer to walk them and fewer to bump, and every spring the stones stood a little farther out, though nobody moved them, until it took two people four days to reach the seventh and one woman all summer to reach the ninth. Lettice Orme, clerk, walked them last, and set the eleventh herself where she sat down. Coldmere ends there now. It is the largest parish there ever was. It has one soul in it, and she knows exactly where it ends." },
  // The daily narrative pass (2026-12-04, story version 12; docs/narrative-bible.md section 6 item 7): the Swallows of Withy Fen.
  // A far thread (band `beyond`, past 1000 straight-line) at the far threads' weight, home south, 1000 to 1100 straight-line: the
  // second far thread with a home, so the Journal, a rumour and the compass can lead to it. A ringer rings the swallows of one barn
  // for fifty years; when the barn comes down the swallows go on building on its third beam, in the air where it was, and at the
  // last they take the beam with them to where they winter. Section 1's "made of what is read and remembered" (a place kept up by
  // the ones who still come back to it) and "density, not matter", none of it said. It does not end on the Wayfarer.
  swallows: { title: "The Swallows of Withy Fen", band: "beyond", relic: "swallowring", colour: "#c4ccd4", shared: { 12: ["beyond"] }, weight: { 12: 3 },
    pieces: [
      "A bird ring, aluminium, no bigger than a fingernail, stamped 4471 and INFORM WITHY FEN. Folded round it, a leaf from a ringing book, ruled in pencil: \"Hale's barn, Withy Fen. 4471, swallow, adult hen, ringed on the nest on the third beam. Five eggs. A warm evening, the cows in. E. Mossop.\" The ring is warm, as if it came off a leg a moment ago.",
      "A second ring, 5102, the same stamp. The leaf: \"5102, young of 4471, ringed in the nest. 4471 back on the third beam, her fourth summer, the old nest mended with new mud. The Hales have gone to the town and the barn is let to nobody. I have the key, for the swallows. E.M.\"",
      "A third ring, 5960. \"4471, her seventh summer. Old, for a swallow; few see a third. The fen is drained and the cows are sold and there are hardly flies enough for a wren, and still she comes back fat in April. Wherever she goes for the winter, there must be a great deal to eat. I should like to see it. E.M.\"",
      "A fourth ring, 6218, its leaf folded and unfolded until it has gone soft as cloth. \"The barn came down in March, for its stone. 4471 came back in April to where the third beam was, eleven feet up, and built on it. I watched her do it. Five eggs. I rang the young from the ladder, set against nothing, and it held me too. I have told nobody. E.M.\"",
      "A fifth ring, 6630. \"4471 again, her twelfth summer, which nobody would believe, with her young and theirs, nineteen birds, all on the beam. I am too old for the ladder now. I sit in the grass under where the barn was, and they come down beside me and look at me sideways, the way they do. They know the barn by me, I think, and I know it by them, and between us it stays up. E.M.\"",
      "Overhead, an oak beam, whitewashed, stands eleven feet up on nothing, with a row of mud nests along it and swallows going in and out. Under it in the grass lies a ring worn so thin the number barely shows: 4471. Round it, the book's last leaf: \"They are going early this year, every one of them at once, and I have the feeling they mean to take the beam. Let them. I have the key still, if anybody wants the barn. E. Mossop, ringer.\"",
    ],
    ending: "Edie Mossop rang the swallows of Hale's barn at Withy Fen for fifty years and wrote every one in her book. The Hales went to the town, the fen was drained, and the barn came down for its stone, and the swallows came back to the third beam all the same, eleven feet up on nothing, and she rang their young from a ladder set against it. When she was too old for the ladder they came down to her. Then one autumn they went early, all at once, and took the beam. The key to the barn still hangs on its nail by her door, in case anybody wants it." },
  // The daily narrative pass (2026-12-06, story version 13; docs/narrative-bible.md section 6 item 5): the Grafts of Orley Bottom.
  // A thread of the deep reaches (band `reaches`), home north-east, 220 to 300 straight-line: the reaches' third home, beyond the
  // Bounds' 200 and a quarter turn from them. A grafter carries the last scions of an old apple out into country nobody farms and
  // sets them on whatever will take them, until something out there sets its own wood on his. Section 1's "made of what is read
  // and remembered" (a thing kept by being carried on into what will hold it) and "density, not matter" (a stock that is not wood
  // still takes), none of it said. It does not end on the Wayfarer.
  grafts: { title: "The Grafts of Orley Bottom", band: "reaches", relic: "graft", colour: "#a8b878", shared: { 13: ["reaches"] },
    pieces: [
      "A stick of apple wood no longer than a finger, set in a cleft hawthorn stock, bound in bast and sealed with wax. A strip of lead is wired to it, scratched ORLEY RUSSET. Round the stock, a note: \"The last tree at Orley Bottom is hollow to the fork. Every Orley Russet there ever was is that one tree, grafted on and on. I will put it on whatever will take it. G. Lusk, grafter.\"",
      "A second scion, on a rowan growing out of a wall where no rowan should have found soil. The same lead label. \"Took. It fruited the second year, small and red through like a rowan berry, and russet on the tongue all the same. Rub off the rowan's own shoots every spring, or the stock takes back what it lent. G.L.\"",
      "A third scion, bound to a stock with bark like wet slate and leaves that turn after you as you pass. \"I do not know what this is, and nobody past the last farm would tell me. It took better than the hawthorn. The fruit is clear as water to the core and tastes of the Russet and of something I have no word for. I ate two. G.L.\"",
      "A fourth label, still wired to its scion, and the scion still bound to its stock, though the stock is not wood: grey, a little warm, and it stood quite still in its field the whole time he worked. \"It let me. It made no sound when I cut it, nor when I bound it. In spring there was blossom all along the scion, pink at the edge, the Russet's own. I did not stay for the fruit. G.L.\"",
      "A fifth scion, and a letter in a shakier hand. \"The old tree at Orley Bottom came down in the March gales. It does not matter now; the Russet is out here, on a dozen stocks that never heard of Orley. At a good union you cannot say where the one ends and the other begins. That is how you know it took. I am no longer sure which side of the cut was doing the taking. G.L.\"",
      "A young apple tree, waist-high, standing alone, a lead label on its leader: ORLEY RUSSET, in his hand. Low on the trunk is a second union that is not his work: a scion of no wood you know, dark and jointed, bound in his bast and sealed with his wax, and it has taken. It has no label. Whoever set it did not think it needed a name, or had none to give.",
    ],
    ending: "Gideon Lusk grafted the last Orley Russet onto whatever would take it: a hawthorn in a lane, a rowan in a wall, a tree nobody past the last farm would name, and things that were not trees and stood still for him. The tree at Orley Bottom came down in the March gales, and the Russet went on out there, on stocks that had never heard of it, tasting of each. At the last of them something has done as much for him, with his bast and his wax, and set its own wood on his apple. At a good union nobody can say where the one ends and the other begins. It took." },
  // The daily narrative pass (2026-12-09, story version 14; docs/narrative-bible.md section 6 item 7): the Hiders of Pinfold Lane.
  // A far thread (band `beyond`, past 1000 straight-line) at the far threads' weight, home west, 1000 to 1100 straight-line: the
  // third far thread with a home. Kept light (Tim, 2026-12-09: exploration and randomness first): four marks and a short ending,
  // found only by wandering the far realms, with no compass trail, no rumour and no Leads entry. A woman who was "it" one summer
  // goes out seventy years on to finish the game, and finds the hiders still hiding where the places they hid in are long gone.
  // Section 1's "made of what is read and remembered" and "density, not matter" (hidden long enough, you thin to the wall you hide
  // against), none of it said. Its end opens an Arcana passive, Found You (lore.ts ARCANA_UNLOCKS), and leaves no gift.
  hiders: { title: "The Hiders of Pinfold Lane", band: "beyond", relic: "chalk", colour: "#e6e2d6", shared: { 14: ["beyond"] }, weight: { 14: 3 },
    pieces: [
      "A stub of white chalk worn to a thumb's length, and on the stone an arrow and a child's capitals: COMING READY OR NOT. Under them, in an old hand: \"Pinfold Lane, Hatherby, the dry summer. I was it. I counted a hundred at the pump, and when I opened my eyes the lane was empty. They had all been called in. Nobody told me. I mean to finish it. K. Arnott.\"",
      "A chalk ring round a coal-hole under a step with no house above it: FOUND ROSE AND MAY CORDER. \"Both together, as they did everything. The row came down years since. They had hidden so long I could see the brick through May's pinafore. Rose said they had heard me counting all this while, and thought it rude to come out before I had finished. K.A.\"",
      "A ring so wide the chalk is worn almost to nothing to draw it: FOUND, and no name. \"More hide out here than ever played on Pinfold Lane, and nobody ever came for them. I said it to every one. The last was very big, lying very still under a hill, holding its breath. I put my hand flat on the turf and said it. The hill let its breath go. K.A.\"",
      "A village pump, iron, its handle up, standing alone in the grass, a chalk arrow at its foot pointing at itself. Beside it, shaking: \"FOUND DANNY RUDGE, last of us, at the pump, where nobody looks, because it is where the counting is done. He had been behind me the whole time. You took your time, Kit, he said. Then he said: your turn.\" The chalk lies on the step.",
    ],
    ending: "Kit Arnott was it one dry summer on Pinfold Lane, and opened her eyes on an empty lane. Seventy years on she went out to finish the game, found them all still hiding, and said it to every one. Danny Rudge was behind her at the pump all along. Now it is her turn, and she knew a good place. It would only be fair to look.",
  },
  // The far threads (story version 2, 2026-11-05; Tim: "Yes, you should write them for out past 1000"). Written for the far realms
  // (far-realms.ts): the Giants' Reach and the Tall Country, the great mushrooms, the Ink Wastes. Never a wave: they share the
  // budget's slots past FAR_REALMS.start (band `beyond`, straight-line), at `weight` 2 against the deep band's shared threads (3
  // from story version 3, with two more far threads beside them), so out there the stories met are mostly these. docs/narrative-bible.md section 1: what is read is firmer ground; things let go of
  // are seen once on their way out; ink holds only while it is read.
  tallSlates: { title: "The Tall Child's Slates", band: "beyond", relic: "slate", colour: "#8a9aa6", shared: { 2: ["beyond"], 3: ["beyond"] }, weight: { 2: 2, 3: 3 },
    pieces: [
      "A slate the size of a door, leaning on the wall. Chalked across it, each as tall as you, the first three letters of an alphabet you know, copied over and over, the strokes going wrong and starting again.",
      "A second great slate. In one corner a small book has been drawn with enormous care, far larger than itself: a primer, open at a picture of a cup. Under it, copied huge: CUP. Under that, pressed too hard, a cup the size of a cart.",
      "A third slate, cracked across from being leaned on. The letters are steadier now. A mistake has been rubbed out with the side of a hand as broad as a table, and the smudge has dried in the shape of the palm, with a pale line where it was cut once and healed.",
      "A fourth slate, and on the floor before it the chalk: a stick as long as your arm, worn to a stub at one end. The slate says HOUSE, and DOOR, and BREAD. The ground under it is harder than the ground around. Your boots ring on it, as on a step.",
      "A fifth slate. The primer is drawn again, shut, and beside it, small and careful, the name from inside its cover: Hanna Brisk, her book. The tall child has copied the name out huge, then crossed it out, then written it once more, small, as if she understood it was not hers to make large.",
      "The last slate is clean but for one word, low down, at the height where a tall child kneels to write. It is not a word from the primer. It is a name, in letters taller than you, and the floor beneath it is as hard as the floor of a house.",
    ],
    ending: "Out where the doors are twice the height of a man, a girl of the Tall Country found a primer no bigger than her thumbnail, blown a thousand sections from wherever Hanna Brisk lost it, and taught herself to read from it, a letter a slate. Nobody out there had ever written anything down. Now one thing is: her own name, at the height a child kneels, on ground that has gone hard under it. And somewhere far behind you a small book is a little less lost, because someone a long way off has read every page of it, slowly, more times than its owner ever did." },
  sporePrints: { title: "The Spore Prints", band: "beyond", relic: "print", colour: "#b0906e", shared: { 2: ["beyond"], 3: ["beyond"] }, weight: { 2: 2, 3: 3 },
    pieces: [
      "A square of stiff paper with a spore print on it in brown dust: not the fan of gills a mushroom leaves, but the plain shape of a staircase, seven steps and a landing. Pencilled in the corner: \"North stand, the tallest cap. Print 1. A staircase. Whose?\"",
      "A second print, rust-coloured: a cart wheel with one spoke missing. The pencil: \"Print 2. They grow on what has fallen, like mushrooms anywhere. Out here nothing falls, exactly. Things are only let go of.\"",
      "A third print, pale violet, very fine: a dog lying with its head on its paws. \"Print 3. I took it down to the hamlet by the stream. Nobody knew the dog. An old man said he had one like it once, and then said no, he had not.\"",
      "A fourth print, the dust smudged where it was carried: a table laid for four, one chair pushed back. \"Print 4. The cap it came from went soft in the night and sank into the ground, as they all do once a print is taken. I think I am the last to see a thing, and then it can rest.\"",
      "A fifth print: a pair of shoes by a door. The pencil has pressed hard. \"Print 5. Nearly two hundred now, and I know none of them. That is right. I am not here to know them. I am here so that each one is seen once, on its way out.\"",
      "The last print is a long, low building with a bell on the roof and a yard in front, and the pencil shakes. \"I know this one. The school at Pell's Ford. I taught in it forty years. I had not thought it was let go of already. I will keep this print.\"",
    ],
    ending: "Among the great mushrooms an old schoolmistress went from cap to cap with a ledger, taking spore prints, because out there the caps grow on what has been let go of and a print is the last shape a thing takes. She knew none of them and did not need to; she only saw each one once, so that nothing went out unseen. The last was her own school. She kept that print, and now you have it: the school at Pell's Ford, bell and yard and the step worn hollow at the door, seen one more time." },
  inkBlotters: { title: "The Ink-Clerk's Blotters", band: "beyond", relic: "blotter", colour: "#5a6478", shared: { 2: ["beyond"], 3: ["beyond"] }, weight: { 2: 2, 3: 3 },
    pieces: [
      "A sheet of blotting paper pressed flat under a stone. It keeps one line, backwards, as blotters do; held to the light it reads: \"Received of the black ground, one well of ink, for copying. It is warm. It is the first ink in years that my hand does not shake out of.\"",
      "A second blotter. \"Copied today: the deed to a farm, two fields and a pond. The ink would not dry until I read the page back aloud. Then it dried all at once, the whole page, like a held breath let go.\"",
      "A third. \"I left a page unread overnight. By morning the ink had run off it, down the desk leg and under the door and across the yard toward the black ground, and the paper was white. The farm is not in the deed now. I do not know if it is anywhere.\"",
      "A fourth, the backwards hand unsteady again. \"I read every page twice now. My voice is going. The black things that walk out there come to the door at night and stand there, listening, dark as the ground. They have not once come in.\"",
      "A fifth. Hardly any words, only a long blot where the pen rested. Then: \"I cannot read aloud any more. I read to them with my finger, along the lines, and they lean close. It holds. It holds if anyone reads it, I think. It need not be me.\"",
      "The last blotter keeps no words at all: only the print of an old hand laid flat, fingers spread, as if to keep something from running off a page.",
    ],
    ending: "At the edge of the Ink Wastes a clerk copied deeds and letters in the warm black ink of that country, because it was the only ink his hand did not shake out of; and it held only while someone read what it said. When his voice went, the black things of the Wastes learned to listen in his place. They are still at his door. They are not only what they seem to be when they come at you across the soft ground. They are the last readers of a few hundred pages that would otherwise run home into the dark, and they lean in close to every line." },
  // Story version 3 (2026-11-06; Tim: "there's tons of room to find stories... the world is huge and I intended it to be massive").
  // Two more far threads, for the two far civilisations (far-realms.ts FAR_CIVS): the Crystal Civilisation and the Storm Halls.
  // They share only the beyond slots, from version 3, at weight 3 like the three before them. docs/narrative-bible.md section 1:
  // what is thought clearly enough sets hard; things are made by being needed long enough.
  enumerator: { title: "The Enumerator's Count", band: "beyond", relic: "census", colour: "#b6a4e6", shared: { 3: ["beyond"] }, weight: { 3: 3 },
    pieces: [
      "A census sheet held down by a violet chip of crystal. Ruled columns, a careful hand: Name, Household, Occupation. One row filled in. \"Household 1. One crystal, the height of a man, floating. Name: would not give one. When I asked, the air went quiet and I thought, very clearly, of a river I have never seen.\"",
      "A second sheet, the rows full. \"Households 2 to 30. Crystals, floating, keeping the street. Occupation, as near as I can tell: keeping still. They push me back when I come close with the pencil. When I put the pencil behind my ear, they let me near.\"",
      "A third sheet, the margin written over. \"I should set down why I am here. I am the enumerator for Wendmere. I took its count every ten years for fifty years: four hundred and twelve, then three hundred, then nine. The parish wrote that the count must still be taken. There was no one left to count, so I walked out until there was.\"",
      "A fourth sheet, creased small as if carried in a fist. \"The crab that wears the stone on its back followed me all day. At dusk it set the stone down and opened it. Inside, small and clear as a drop of water, was my own kitchen at Wendmere, the kettle on. I had not thought of it in years. Someone had, once, clearly enough for it to set.\"",
      "A fifth sheet. \"Household 211. A young one that has begun to think in my hand. I watched the columns come up inside it like frost on a pane: Name, Household, Occupation. It does not know what to put in them. Nor did I, the first time.\"",
      "The last sheet is not in his hand. The columns are cut into it, very fine, as if by something patient that had watched a pencil a long time. \"Household 212. One man. Name: Tobias Rell, of Wendmere. Occupation: counting.\" Where he would have signed there is a small clear stone, still warm.",
    ],
    ending: "Out among the crystal streets an old enumerator took a census of a people with no names, no households and no work but keeping still, because the count must be taken and there was no one left at home to take. They answered him the only way they could, with things somebody once thought clearly enough to set: a river, a kitchen with the kettle on. In the end they counted him. He is household two hundred and twelve, written in a hand finer than his own, and a thing written that clearly out there does not wear away." },
  tinkerTags: { title: "The Tinker's Tags", band: "beyond", relic: "tag", colour: "#d08a4e", shared: { 3: ["beyond"] }, weight: { 3: 3 },
    pieces: [
      "A copper tag on a loop of wire, stamped with a number, a card tied to it. \"No. 1. In for mending: one coil, off the shoulder of a young one of the stone country. Fault: burnt through. Owner: none given. I asked whose it was. It looked at me a long while and held out its arm.\"",
      "A second tag, the card spotted with grease. \"No. 2. A hauler's knee. Fault: worn. I asked the tall one who keeps the street who made them. It did not understand the question. As near as I can tell, nobody did. They were needed for long enough, and here they are.\"",
      "A third tag. \"No. 3. The thunder goes on all day with no cloud in the sky. It comes off the coils. When one of them falls quiet, every head in the street turns toward it at once, the way a kitchen does when the clock on the wall stops.\"",
      "A fourth tag, its card written small to fit. \"No. 4. How I came. Thirty-one years at the shop in Saltry, ANYTHING MENDED on the board. Then nothing came in. People stopped bringing things, or stopped being anywhere to bring them from. I shut up the shop and walked out until I heard something broken.\"",
      "A fifth tag. \"No. 5. A warden came to the bench tonight with nothing wrong with it. It sat where they sit to be mended, and waited. I went over it with the lamp all the same, every joint, and told it it was sound. It hummed, very low, and went home.\"",
      "The last tag is not in his hand: the number is burnt into the copper, neat as a hot point makes it. \"No. 7. In for mending: one hauler's knee. Mended by: Anything Mended.\" Under it, his bench, his lamp set on it, and the stool still warm. There is no tag numbered 6.",
    ],
    ending: "A tinker who had mended anything for thirty-one years, until nobody brought him anything, walked out until he heard something broken and found the Storm Halls, where the machines are people and nobody ever made them. He mended their coils and their knees, and sat with the ones who came to the bench with nothing wrong, because being gone over with a lamp is a kind of mending too. Nobody out there says where he went. They kept the bench. They mend each other at it now, under the name of his shop, and when the thunder stops all at once, it is because every head has turned toward the stool." },
};
// What a thread's ending leaves beside its words, when it carries no ability (2026-11-21): a little of a currency the game
// already has, once, on every journey (one finished before included), recorded in save.lore.threadGifts ({ threadId: true };
// additive, normalised by thread-trails.ts ensureThreadTrails). `marks` is save.currency.
export const THREAD_GIFTS = Object.freeze({
  washing: Object.freeze({ marks: 40, label: "40 marks, left on the post by the steps" }),
  turves: Object.freeze({ marks: 40, label: "40 marks, the price of a winter's peat, left under the last turf" }), // story version 8: the Washing's gift, no ability
  ribbons: Object.freeze({ marks: 60, label: "60 marks, her fees, folded in the last card" }), // story version 9: no ability; a little more than the near threads' gift, as it lies 71 or more sections out
  biscuits: Object.freeze({ marks: 100, label: "100 marks, folded in the last paper, for coming" }), // story version 10: no ability; more than the deep reaches' 60, as it lies a thousand sections out
  bounds: Object.freeze({ marks: 70, label: "70 marks, the bounds pennies, in a jar under the last stone" }), // story version 11: no ability; a little more than the Ribbons' 60, as its home lies 140 or more sections out
  swallows: Object.freeze({ marks: 100, label: "100 marks, in the tin she kept the rings in" }), // story version 12: no ability; the Biscuits' gift, as it too lies a thousand sections out
  grafts: Object.freeze({ marks: 80, label: "80 marks, wrapped in bast at the foot of the last tree" }), // story version 13: no ability; a little more than the Bounds' 70, as its home lies 220 or more sections out
});
export const THREAD_ORDER = Object.keys(THREADS);
const FIRST_THREADS = THREAD_ORDER.filter((id) => !THREADS[id].wave && !THREADS[id].shared); // the first ten (release 627): what a crossing offered then, it still offers
const ORDINARY = /^dungeon:.*:g\d+:(-?\d+):(-?\d+):[^:]+$/;
export const inBand = (band, rx, ry) => { const d = STRAIGHT_BANDS.has(band) ? farDistance(rx, ry) : Math.abs(rx) + Math.abs(ry), [lo, hi] = THREAD_BANDS[band]; return d >= lo && d <= hi; };
const roll = (key) => (hashSeed(key) % 10000) / 10000;
// Story version 4: whether the first ten's roll gives its slot to the shared roll here (past FAR_REALMS.start, straight line).
const firstTenGivesWay = (rx, ry, version) => version >= STORY_BUDGET.firstTenGivesWay && inBand("beyond", rx, ry);
// Which thread this crossing holds, or null: one roll for whether it holds any, one for which of its band's threads. `version` is
// the crossing's story version (storyVersionOf); 0, the default, is the rule every crossing entered before the budget keeps.
// `region` is its region version (lore.ts ARCANA_REGIONS, regionVersionOf; read only from story version 1): from 1 the rolls for
// whether it holds a piece are unchanged, and the pick of which thread weighs a thread at home here `homeWeight` times (homeWeight).
export function threadIn(seed, dungeonId, version = 0, region = 0) {
  const m = ORDINARY.exec(String(dungeonId || "")); if (!m) return null;
  const rx = Number(m[1]), ry = Number(m[2]); if (Math.abs(rx) + Math.abs(ry) < THREAD_RULES.minDepth) return null;
  const r = version >= 1 ? region : 0;
  if (firstTenGivesWay(rx, ry, version)) return sharedThreadIn(seed, dungeonId, rx, ry, version, r);
  if (roll(`${seed}:threads:v1:${dungeonId}`) >= THREAD_RULES.chance) return version >= 1 ? sharedThreadIn(seed, dungeonId, rx, ry, version, r) : laterThreadIn(seed, dungeonId, rx, ry);
  const here = FIRST_THREADS.filter((id) => inBand(THREADS[id].band, rx, ry)); if (!here.length) return version >= 1 ? sharedThreadIn(seed, dungeonId, rx, ry, version, r) : null;
  const h = hashSeed(`${seed}:threads:which:v1:${dungeonId}`);
  return r >= 1 ? weightedPick(here, h, (id) => homeWeight(id, rx, ry, regionFrame(seed, r))) : here[h % here.length];
}
// Region version 1: a thread whose home (lore.ts ARCANA_REGIONS.sets) holds this section weighs `homeWeight`; any other, 1.
// Region version 2 (a start-1 journey's crossings) asks with the journey's frame (`frame`, lore.ts regionFrame).
export const homeWeight = (id, rx, ry, frame = IDENTITY_FRAME) => inArcanaHome(id, rx, ry, frame) ? ARCANA_REGIONS.homeWeight : 1;
function weightedPick(list, h, weigh) { let k = h % list.reduce((n, id) => n + weigh(id), 0); for (const id of list) { k -= weigh(id); if (k < 0) return id; } return null; }
// The story budget (STORY_BUDGET): the later threads sharing slots in a section at story version `version`, in THREAD_ORDER.
export const sharedThreads = (version, rx, ry) => THREAD_ORDER.filter((id) => Object.entries(THREADS[id].shared || {}).some(([v, bands]) => Number(v) <= version && bands.some((b) => inBand(b, rx, ry))));
// The chance of the shared roll, made only where the first ten's roll placed nothing: what the budget of `version` leaves there
// (the whole budget where the first ten give way: story version 4, past FAR_REALMS.start).
export function sharedRate(rx, ry, version = STORY_BUDGET.version) {
  const base = !firstTenGivesWay(rx, ry, version) && FIRST_THREADS.some((id) => inBand(THREADS[id].band, rx, ry)) ? THREAD_RULES.chance : 0;
  return Math.max(0, (budgetFor(version) - base) / (1 - base));
}
// The share a thread takes of the shared slots where it is listed at story version `version` (from version 2; `weight`, default 1).
// `weight` is { storyVersion: w }: the latest entry at or before `version` (a plain number holds from version 2). Never edit an
// existing entry; a new version adds one.
export function threadWeight(id, version = STORY_BUDGET.version) {
  const w = THREADS[id]?.weight; let n = 1;
  if (w && typeof w === "object") { for (const [v, x] of Object.entries(w)) if (Number(v) <= version) n = Number(x); } else if (version >= 2) n = Number(w);
  return Math.max(1, Math.floor(n) || 1);
}
function sharedThreadIn(seed, dungeonId, rx, ry, version, region = 0) {
  if (roll(`${seed}:threads:shared:v1:${dungeonId}`) >= sharedRate(rx, ry, version)) return null;
  const here = sharedThreads(version, rx, ry); if (!here.length) return null;
  const h = hashSeed(`${seed}:threads:shared:which:v1:${dungeonId}`);
  if (region >= 1) return weightedPick(here, h, (id) => threadWeight(id, version) * homeWeight(id, rx, ry, regionFrame(seed, region))); // region version 1: home threads weigh more
  if (version < 2) return here[h % here.length]; // version 1: an even share, exactly as release 773 chose
  let k = h % here.reduce((n, id) => n + threadWeight(id, version), 0);
  for (const id of here) { k -= threadWeight(id, version); if (k < 0) return id; }
  return null;
}
// A crossing's story version: what its dungeon history was pinned to when it was first generated (0, the waves, when missing).
export const storyVersionOf = (save, dungeonId) => { const v = Number(save?.consequences?.dungeons?.[dungeonId]?.storyVersion); return Number.isInteger(v) && v > 0 ? v : 0; };
// What pinDungeonLayout records the first time a crossing's history is pinned: 0 for one generated, visited or pinned before the
// budget (its thread was already offered), else the current budget version. Never changes once set.
export const storyVersionFor = (seenBefore) => seenBefore ? 0 : STORY_BUDGET.version;
// A thread written after the first ten, in a crossing that holds none of them (THREAD_RULES.later, by seed).
function laterThreadIn(seed, dungeonId, rx, ry) {
  if ((hashSeed(`${seed}:threads:later:v1:${dungeonId}`) % 10000) / 10000 >= THREAD_RULES.later) return thirdThreadIn(seed, dungeonId, rx, ry);
  const here = THREAD_ORDER.filter((id) => THREADS[id].wave === 2 && inBand(THREADS[id].band, rx, ry)); if (!here.length) return thirdThreadIn(seed, dungeonId, rx, ry);
  return here[hashSeed(`${seed}:threads:later:which:v1:${dungeonId}`) % here.length];
}
// Release 707: wave 3 threads, rolled only where neither earlier roll placed a thread (THREAD_RULES.third), so none moves.
// Never add another wave 2 thread to a band: crossings that hold a wave 3 thread because no wave 2 thread was in band would move.
// A later thread is always a new wave with its own roll.
function thirdThreadIn(seed, dungeonId, rx, ry) {
  if ((hashSeed(`${seed}:threads:third:v1:${dungeonId}`) % 10000) / 10000 >= THREAD_RULES.third) return fourthThreadIn(seed, dungeonId, rx, ry);
  const all = THREAD_ORDER.filter((id) => THREADS[id].wave === 3 && inBand(THREADS[id].band, rx, ry)); if (!all.length) return fourthThreadIn(seed, dungeonId, rx, ry);
  const first = Math.min(...all.map((id) => THREADS[id].layer || 0)), here = all.filter((id) => (THREADS[id].layer || 0) === first); // release 712: an earlier layer keeps its crossings
  return here[hashSeed(`${seed}:threads:third:which:v1:${dungeonId}`) % here.length];
}
// 2026-11-04: wave 4 threads, rolled only where none of the first three rolls placed a thread (THREAD_RULES.fourth), so none moves.
// As with wave 3: never add another wave 4 thread to a band its crossings already cover; the next thread is a new wave (or a layer).
function fourthThreadIn(seed, dungeonId, rx, ry) {
  if ((hashSeed(`${seed}:threads:fourth:v1:${dungeonId}`) % 10000) / 10000 >= THREAD_RULES.fourth) return fifthThreadIn(seed, dungeonId, rx, ry);
  const here = THREAD_ORDER.filter((id) => THREADS[id].wave === 4 && inBand(THREADS[id].band, rx, ry)); if (!here.length) return fifthThreadIn(seed, dungeonId, rx, ry);
  return here[hashSeed(`${seed}:threads:fourth:which:v1:${dungeonId}`) % here.length];
}
// 2026-11-05: wave 5 threads, rolled only where none of the first four rolls placed a thread (THREAD_RULES.fifth), so none moves.
// The same rule again: the next thread is a new wave (or a layer), never a second wave 5 thread in a band its crossings already cover.
// Superseded for new threads by the story budget (STORY_BUDGET): wave 5 is the last wave; the waves' rolls are story version 0 only.
function fifthThreadIn(seed, dungeonId, rx, ry) {
  if ((hashSeed(`${seed}:threads:fifth:v1:${dungeonId}`) % 10000) / 10000 >= THREAD_RULES.fifth) return null;
  const here = THREAD_ORDER.filter((id) => THREADS[id].wave === 5 && inBand(THREADS[id].band, rx, ry)); if (!here.length) return null;
  return here[hashSeed(`${seed}:threads:fifth:which:v1:${dungeonId}`) % here.length];
}
export function ensureThreadState(save) {
  const lore = (save.lore ||= {});
  ensureArcanaState(save); // the arcana unlocks (2026-11-11; lore.ts ARCANA_UNLOCKS)
  if (lore.arcanaClaimed !== undefined) lore.arcanaClaimed = Object.fromEntries(Object.entries(lore.arcanaClaimed && typeof lore.arcanaClaimed === "object" && !Array.isArray(lore.arcanaClaimed) ? lore.arcanaClaimed : {}).filter(([, v]) => v === true)); // arcana rewards claimed (2026-11-11); unknown set ids kept
  if (lore.threads !== undefined) { const out = {}; const raw = lore.threads && typeof lore.threads === "object" ? lore.threads : {};
    for (const id of THREAD_ORDER) if (Array.isArray(raw[id])) out[id] = raw[id].filter((d) => typeof d === "string").slice(0, THREADS[id].pieces.length);
    lore.threads = out; }
  return save;
}
export const threadFound = (save, id) => { const t = save?.lore?.threads?.[id]; return Array.isArray(t) ? t : []; };
export const threadsDone = (save) => THREAD_ORDER.filter((id) => threadFound(save, id).length >= THREADS[id].pieces.length);
export const threadsStarted = (save) => THREAD_ORDER.filter((id) => threadFound(save, id).length > 0);
// Every offered goal can be completed (story version 7). A thread that pays something on this journey (threadPays: an ability,
// a passive or a gift) needs all its pieces, yet a piece lies only where a crossing's roll puts its thread, and on some seeds the
// whole world held fewer crossings with a rewarded thread than it has pieces (one seed held a single Lamplighter crossing in all).
// So once such a thread is begun, at most `dry` eligible crossings in a row (ordinary crossings of its band or a band it shares,
// pinned at `storyVersion` or later, first entered after the thread was begun) go without its next piece: the one after them holds
// it for certain, in place of whatever it would have held, so a crossing still holds at most one piece. The count is per thread
// (save.lore.threadDry = { threadId: n }; additive, normalised by ensureThreadTrails) and starts again whenever a crossing holds
// its piece or a piece of it is read. The choice is made once, the first time the crossing is dressed (thread-trails.ts
// settleCrossingThread), and kept in its history (`threadLot`: the thread made certain there, or "" for its own roll), so a
// crossing never changes what it offered; crossings pinned before version 7 never read it.
export const THREAD_CERTAIN = Object.freeze({ storyVersion: 7, dry: 5 });
// Whether finishing thread `id` gives anything on this journey: an ability (quests.ts threadReward), a passive (lore.ts
// ARCANA_UNLOCKS) or a gift (THREAD_GIFTS).
export const threadPays = (save, id) => !!THREADS[id] && (!!THREAD_GIFTS[id] || Object.values(ARCANA_UNLOCKS).some((u) => u.from === id) || !!threadReward(save, id)); // the cheap answers first
// Whether a crossing at (rx, ry), pinned at story version `version`, lies in thread `id`'s band or a band it shares there.
export const threadEligible = (id, rx, ry, version) => { const T = THREADS[id]; if (!T || Math.abs(rx) + Math.abs(ry) < THREAD_RULES.minDepth) return false;
  return inBand(T.band, rx, ry) || Object.entries(T.shared || {}).some(([v, bands]) => Number(v) <= version && bands.some((b) => inBand(b, rx, ry))); };
const whole0 = (v) => Math.max(0, Math.floor(Number(v)) || 0);
export const threadDry = (save, id) => whole0(save?.lore?.threadDry?.[id]);
export function setThreadDry(save, id, n) { const lore = (save.lore ||= {}), d = lore.threadDry; lore.threadDry = { ...(d && typeof d === "object" && !Array.isArray(d) ? d : {}), [id]: whole0(n) }; }
// Whether the next eligible crossing first entered is certain to hold thread `id`'s next piece.
export const threadDue = (save, id) => threadDry(save, id) >= THREAD_CERTAIN.dry;
// The threads awaiting a piece in a crossing at (rx, ry) pinned at `version`: begun, not finished, paying, and eligible there.
export function threadsAwaiting(save, rx, ry, version) {
  if (version < THREAD_CERTAIN.storyVersion) return [];
  return THREAD_ORDER.filter((id) => { const n = threadFound(save, id).length; return n > 0 && n < THREADS[id].pieces.length && threadEligible(id, rx, ry, version) && threadPays(save, id); });
}
// The thread made certain in such a crossing, whose own roll holds `natural`, or null: none when its roll already holds a thread
// awaiting a piece; else the one awaiting longest of those due (the earliest in THREAD_ORDER on a tie). Pure.
export function certainThread(save, rx, ry, version, natural) {
  const waiting = threadsAwaiting(save, rx, ry, version); if (!waiting.length || waiting.includes(natural)) return null;
  let best = null; for (const id of waiting) if (threadDue(save, id) && (!best || threadDry(save, id) > threadDry(save, best))) best = id;
  return best;
}
// The thread crossing `dungeonId` holds: the one made certain there (`threadLot`, story version 7 on), else its own roll.
export function threadHeld(save, dungeonId) {
  const version = storyVersionOf(save, dungeonId), lot = save?.consequences?.dungeons?.[dungeonId]?.threadLot;
  if (version >= THREAD_CERTAIN.storyVersion && typeof lot === "string" && THREADS[lot]) return lot;
  return threadIn(save?.seed, dungeonId, version, regionVersionOf(save, dungeonId));
}
// Decides, once, what a crossing pinned at version 7 or later holds, and counts it for every thread awaiting a piece there.
// `quiet`: a crossing that takes no part (the Second Wayfarer's footprints lie there, where no piece may): its own roll, uncounted.
// Returns the thread it holds, or null.
export function settleThreadLot(save, dungeonId, quiet = false) {
  const m = ORDINARY.exec(String(dungeonId || "")), h = save?.consequences?.dungeons?.[dungeonId], version = storyVersionOf(save, dungeonId);
  if (!m || !h || version < THREAD_CERTAIN.storyVersion || h.threadLot !== undefined) return threadHeld(save, dungeonId);
  const rx = Number(m[1]), ry = Number(m[2]), natural = threadIn(save?.seed, dungeonId, version, regionVersionOf(save, dungeonId));
  const pick = quiet ? null : certainThread(save, rx, ry, version, natural), held = pick || natural;
  h.threadLot = pick || "";
  if (!quiet) for (const id of threadsAwaiting(save, rx, ry, version)) setThreadDry(save, id, id === held ? 0 : threadDry(save, id) + 1);
  return held;
}
// The floor a piece may lie on in `map` (open floor away from the entry), or null when the map takes no piece at all. The rule
// every crossing first generated before THREAD_FLOOR keeps (floor version 0).
export function threadRelicFloor(map) {
  if (!map?.tiles?.length || map.multiLevel || map.arena || map.underwater || map.objects?.some((o) => o.kind === "threadRelic")) return null;
  const w = map.width || 24, entry = map.entry || { x: 4, y: 5 }, taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`));
  const open = map.tiles.filter((t) => !t.blocked && !t.environment && !t.structure && !t.chasm && t.x > 1 && t.y > 1 && t.x < w - 2 && Math.hypot(t.x - entry.x, t.y - entry.y) >= 6 && !taken.has(`${t.x},${t.y}`) && !/water|lava|pit|chasm|canyon|void|Gate/i.test(String(t.kind)));
  return open.length ? open : null;
}
// Floor version 1 (2026-12-04; Tim: "If you're pointing at something you always get to where you're going — you don't get a dead
// end"). Version 0's floor read a tile's name, so a Sunless Chasm (underlands.ts: its whole floor is `chasmLedge`) never held a
// piece, and it picked among all open floor, so a piece could lie where no step from the entry reaches (across a drop, behind a
// sealed gate). From version 1 (pinned once, on the crossing's history as `threadFloor`, the first time an ordinary crossing is
// generated: game.ts generatePinnedDungeon) a piece lies only on floor the Wayfarer walks to from the entry with the real step
// rules (surveyor.ts surveyorReach: never across lethal ground, a pit or a drop too high to climb, short of a sealed gate), by
// what the tile is rather than its name: away from the entry if it can be (`far`), plain floor before themed ground, else
// `near`. A crossing pinned before keeps version 0 exactly. `threadPieceSpot` is the one answer both placement (addThreadRelic,
// thread-trails.ts settleCrossingThread) and the compass (thread-trails.ts, through game.js?v=r1230-be80c433cff5's floor probe) read, so they never disagree.
export const THREAD_FLOOR = Object.freeze({ version: 1, far: 6, near: 2 });
const FLOOR_SHUN = /water|lava|pit|void|Gate|Stair/i; // not in water, on a stair or a gate (surveyorReach already shuns lethal kinds and pits)
export const threadFloorOf = (save, dungeonId) => { const v = Number(save?.consequences?.dungeons?.[dungeonId]?.threadFloor); return Number.isInteger(v) && v > 0 ? v : 0; };
// The tile the crossing's piece lies on in `map`, or null when the map holds none (pure; seeded per crossing).
export function threadPieceSpot(map, save, dungeonId) {
  if (threadFloorOf(save, dungeonId) < 1) { const open = threadRelicFloor(map); return open ? open[hashSeed(`${save?.seed}:threads-at:v1:${dungeonId}`) % open.length] : null; }
  if (!map?.tiles?.length || map.multiLevel || map.arena || map.underwater || map.objects?.some((o) => o.kind === "threadRelic")) return null;
  const w = map.width || 24, h = Math.floor(map.tiles.length / w), entry = map.entry || { x: 4, y: 5 }, F = THREAD_FLOOR;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), reach = surveyorReach(map);
  const fit = map.tiles.filter((t) => reach.has(t.y * w + t.x) && !t.structure && !t.chasm && t.x > 1 && t.y > 1 && t.x < w - 2 && t.y < h - 2 && !taken.has(`${t.x},${t.y}`) && !FLOOR_SHUN.test(String(t.kind)));
  const far = (t) => Math.hypot(t.x - entry.x, t.y - entry.y) >= F.far, near = (t) => Math.hypot(t.x - entry.x, t.y - entry.y) >= F.near;
  const pool = [(t) => far(t) && !t.environment, far, (t) => near(t) && !t.environment, near].map((f) => fit.filter(f)).find((l) => l.length);
  return pool ? pool[hashSeed(`${save?.seed}:threads-at:f1:${dungeonId}`) % pool.length] : null;
}
// Lays the crossing's piece on its floor (threadPieceSpot): the piece found here (read), or the next one not yet found
// (waiting); nothing when the thread is complete and none was found here. The thread is the crossing's own (threadHeld: its
// roll, or from story version 7 the begun thread made certain there, THREAD_CERTAIN).
export function addThreadRelic(map, save, dungeonId) {
  const at = threadPieceSpot(map, save, dungeonId); if (!at) return null;
  const id = threadHeld(save, dungeonId); if (!id) return null;
  const T = THREADS[id], found = threadFound(save, id), here = found.indexOf(dungeonId), index = here >= 0 ? here : found.length; if (index >= T.pieces.length) return null;
  const read = here >= 0;
  const o = { id: `thread-${id}`, kind: "threadRelic", thread: id, index, relic: T.relic, colour: T.colour, name: `${T.title}${read ? ", read" : ""}`, x: at.x, y: at.y, dungeonId, state: read ? "read" : "waiting", actions: ["read"] };
  (map.objects ||= []).push(o); return o;
}
// After the rest of the floor is laid (game.ts loadArea: a cistern's pool, the terrain-hazard pass), a piece the Wayfarer can no
// longer walk to moves to a spot it can: floor version 1 only (a crossing pinned before keeps its piece where it lay). Returns the
// piece if it moved, else null.
export function resettleThreadRelic(map, save, dungeonId) {
  if (threadFloorOf(save, dungeonId) < 1) return null;
  const o = map?.objects?.find((q) => q.kind === "threadRelic"); if (!o || !map.tiles?.length) return null;
  const w = map.width || 24; if (surveyorReach(map).has(Math.round(o.y) * w + Math.round(o.x))) return null;
  map.objects = map.objects.filter((q) => q !== o); const t = threadPieceSpot(map, save, dungeonId); map.objects.push(o);
  if (!t) return null; o.x = t.x; o.y = t.y; return o;
}
// Reading it. Returns { ok, first, done, title, text, ending, message }.
export function readThreadRelic(save, o) {
  const T = THREADS[o?.thread]; if (!T) return { ok: false, message: "There is nothing here to read." };
  save.lore ||= {}; if (save.lore.threads === undefined) save.lore.threads = {}; ensureThreadState(save);
  const list = (save.lore.threads[o.thread] ||= []); let at = list.indexOf(o.dungeonId), first = false;
  if (at < 0) { at = list.length; if (at >= T.pieces.length) return { ok: false, message: "The thread is complete." }; list.push(o.dungeonId || ""); first = true; if (threadDry(save, o.thread)) setThreadDry(save, o.thread, 0); }
  o.state = "read"; o.index = at; o.name = `${T.title}, read`;
  const text = T.pieces[at], done = first && list.length >= T.pieces.length, n = list.length;
  return { ok: true, first, done, title: T.title, text, ending: T.ending, message: `${T.title}. ${text}${first ? (done ? ` ${T.ending}` : ` (${n} of ${T.pieces.length}.)`) : ""}` };
}

// The Arcana (2026-11-11; Tim: the Journal should show "5 of 6 bells found" and a hint of where the rest likely are). Every set
// told across crossings, in the Journal's order: its count, its unit and where the rest most likely lie. With the regions live
// (lore.ts ARCANA_REGIONS.live) a set with a home names it; otherwise the hint says where the set has always been placed. The
// Torn Pages name the region of each Reading whose page is missing (a Reading not yet heard is not named). A thread with no home
// (or with the regions not live) gives no hint here: the Journal words its band (main.ts ARCANA_BANDS). Pure: no DOM.
export const ARCANA_SETS = {
  bells: { title: "The Seven Bells", unit: "bells rung", total: () => BELLS.count, found: (s) => bellsRung(s).length, where: `ordinary crossings anywhere from ${BELLS.minDepth} sections out` },
  surveyor: { title: "The Surveyor's Chain", unit: "links", total: () => SURVEYOR.links, found: (s) => surveyorFound(s), where: `crossings ${SURVEYOR.minRing} or more sections from the Refuge` },
  pages: { title: TORN_PAGES.title, unit: "pages", total: () => READING_ORDER.length, found: (s) => pagesFound(s).length, where: "the crossings of each Reading" },
};
export function arcanaWhere(save, id, live = ARCANA_REGIONS.live) {
  if (id === "pages") { const found = new Set(pagesFound(save)), left = READING_ORDER.filter((r) => !found.has(r)); if (!left.length) return null;
    const known = left.filter((r) => readingKnown(save, r)), unheard = left.length - known.length;
    return [...known.map((r) => `${READINGS[r].name} (${readingRegionHint(r, saveFrame(save))})`), ...(unheard ? [`${unheard} in Readings not yet heard`] : [])].join("; "); }
  if (live && ARCANA_REGIONS.sets[id]) return arcanaHint(id, saveFrame(save));
  return THREADS[id] ? null : ARCANA_SETS[id]?.where || null;
}
export function arcanaProgress(save, live = ARCANA_REGIONS.live) {
  const row = (id, title, unit, found, total) => ({ id, title, unit, band: THREADS[id]?.band || null, found: Math.min(found, total), total, complete: found >= total, where: found >= total ? null : arcanaWhere(save, id, live), home: live ? ARCANA_REGIONS.sets[id] || null : null });
  return [...THREAD_ORDER.map((id) => row(id, THREADS[id].title, "pieces", threadFound(save, id).length, THREADS[id].pieces.length)),
    ...Object.entries(ARCANA_SETS).map(([id, S]) => row(id, S.title, S.unit, S.found(save), S.total()))];
}
// Completion rewards (2026-11-11): the general hook. `ARCANA_REWARDS[setId]` names anything more finishing a set grants
// ({ kind, id, label }; empty: the unlocks Tim chose are lore.ts ARCANA_UNLOCKS, settled by settleArcanaUnlocks below). settleArcanaRewards hands every complete set with a reward not yet claimed to
// `grant(setId, reward)` once, and records it in save.lore.arcanaClaimed ({ setId: true }; additive, normalised by
// ensureThreadState), so a set finished before its reward existed is paid the first time the hook runs after.
// Progression Phase 7 (quests.ts THREAD_REWARDS, SEEDED_REWARDS; docs/progression-design.md route d): each carrier's entry is a
// function of the save, since two rewards are seeded per journey: it gives { kind: "ability", id, label, ... } or null (a
// candidate thread that carries nothing on this journey, never claimed). `extraDone` names carriers finished outside the
// Arcana list (the Second Wayfarer's trail, "second"; game.ts passes it).
export const ARCANA_REWARDS = Object.fromEntries(REWARD_CARRIERS.map((id) => [id, (save) => threadReward(save, id)]));
export const arcanaComplete = (save) => arcanaProgress(save, false).filter((r) => r.complete).map((r) => r.id);
export function settleArcanaRewards(save, grant = () => {}, extraDone = []) {
  const out = [];
  for (const id of [...arcanaComplete(save), ...extraDone]) { const R = ARCANA_REWARDS[id], reward = typeof R === "function" ? R(save) : R; if (!reward || save.lore?.arcanaClaimed?.[id]) continue;
    ((save.lore ||= {}).arcanaClaimed ||= {})[id] = true; grant(id, reward); out.push(id); }
  return out;
}

// Whether the set `from` is complete.
export const arcanaDone = (save, from) => !!arcanaProgress(save, false).find((r) => r.id === from)?.complete;
// Earns every passive whose set is complete and not yet earned, once each: save.arcana.unlocked[id] (created on first use;
// additive). `grant(id, unlock)` announces it. A set finished before is paid the first time this runs. Returns the ids earned.
export function settleArcanaUnlocks(save, grant = () => {}) {
  const out = [];
  for (const [id, u] of Object.entries(ARCANA_UNLOCKS)) { if (arcanaHas(save, id) || !arcanaDone(save, u.from)) continue;
    const a = (save.arcana && typeof save.arcana === "object" ? save.arcana : (save.arcana = {})); (a.unlocked ||= {})[id] = true; grant(id, u); out.push(id); }
  return out;
}
// The passive a set earns, or null (for the Arcana cards: "Completing it opens ...").
export const arcanaUnlockFrom = (from) => Object.entries(ARCANA_UNLOCKS).find(([, u]) => u.from === from)?.[0] || null;
// Threads the compass can follow once begun (thread-trails.ts): `radius` sections searched round the last piece's crossing for
// the one holding the next (Chebyshev rings, once per piece); `notice` the banner on taking it up; `unit` and `lead` the Journal's words.
export const THREAD_TRAILS = Object.freeze({
  washing: Object.freeze({ radius: 40, notice: "DOWNSTREAM", unit: "bundles", lead: "Nell Ashby's washing, carried downstream" }),
  turves: Object.freeze({ radius: 40, notice: "OFF THE MOSS", unit: "turves", lead: "Hester Mayne's turves, carried off the moss" }), // story version 8
  ribbons: Object.freeze({ radius: 40, notice: "SENT FOR", unit: "ribbons", lead: "Margery Tull's ribbons, tied where a child came safe" }), // story version 9
  biscuits: Object.freeze({ radius: 40, notice: "SITTING UP", unit: "papers", lead: "The wake papers for Jos Pellow, sealed in black" }), // story version 10
  bounds: Object.freeze({ radius: 40, notice: "BEATING THE BOUNDS", unit: "stones", lead: "The bounds of Coldmere, walked by its last clerk" }), // story version 11
  swallows: Object.freeze({ radius: 40, notice: "WHERE THEY WINTER", unit: "rings", lead: "Edie Mossop's rings, carried out by her swallows" }), // story version 12
  grafts: Object.freeze({ radius: 40, notice: "WHATEVER WILL TAKE IT", unit: "grafts", lead: "Gideon Lusk's grafts, the last Orley Russet" }), // story version 13
});
const plainObject = (v) => !!v && typeof v === "object" && !Array.isArray(v);
// Normalises save.lore.trails (thread-trails.ts), save.lore.threadDry (THREAD_CERTAIN) and save.lore.threadGifts when present, in place (types.ts freshSave and
// migrateSave). Each is created on first use; unknown ids are kept as they were.
export function ensureThreadTrails(save) {
  if (!save || typeof save !== "object" || !plainObject(save.lore)) return save;
  const lore = save.lore;
  if (lore.trails !== undefined) {
    const out = {};
    for (const [id, t] of Object.entries(plainObject(lore.trails) ? lore.trails : {})) {
      if (!THREAD_TRAILS[id]) { out[id] = t; continue; } // unknown to this build: kept as it was
      if (!plainObject(t)) continue;
      const n = Math.max(0, Math.floor(Number(t.n)) || 0);
      if (t.none === true) out[id] = { ...t, n, none: true };
      else if (Number.isInteger(t.rx) && Number.isInteger(t.ry) && typeof t.dungeon === "string" && ORDINARY.test(t.dungeon)) { const { none: _n, floor, ...rest } = t; out[id] = { ...rest, n, ...(Number.isInteger(floor) && floor > 0 ? { floor } : {}) }; } // `floor`: the floor version the crossing was probed at (THREAD_FLOOR)
    }
    lore.trails = out;
  }
  if (lore.threadDry !== undefined) lore.threadDry = Object.fromEntries(Object.entries(plainObject(lore.threadDry) ? lore.threadDry : {}).map(([id, n]) => [id, Math.max(0, Math.floor(Number(n)) || 0)])); // story version 7 (THREAD_CERTAIN); unknown ids kept
  if (lore.threadGifts !== undefined) lore.threadGifts = Object.fromEntries(Object.entries(plainObject(lore.threadGifts) ? lore.threadGifts : {}).filter(([, v]) => v === true));
  return save;
}
// Pays every finished thread's gift (THREAD_GIFTS) not yet paid, once each: `grant(id, gift)` announces it. Returns the ids paid.
export function settleThreadGifts(save, grant = () => {}) {
  const out = [];
  for (const [id, g] of Object.entries(THREAD_GIFTS)) { if (!THREADS[id] || threadFound(save, id).length < THREADS[id].pieces.length || save?.lore?.threadGifts?.[id] === true) continue;
    const lore = (save.lore ||= {}); lore.threadGifts = { ...(lore.threadGifts && typeof lore.threadGifts === "object" && !Array.isArray(lore.threadGifts) ? lore.threadGifts : {}), [id]: true };
    if (g.marks) save.currency = (Number(save.currency) || 0) + g.marks; grant(id, g); out.push(id); }
  return out;
}
