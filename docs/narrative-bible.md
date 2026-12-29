# The Unread: narrative design for Infinite Corridor

Draft 2, 2026-10-19. Draft 1 was requested by Tim: a narrative woven through the reciters, the regions, the dungeons and short scenes. It should be subtle and never explained (in the manner of Dark Souls), with collectable fragments that let a player know a region is mastered. Draft 2 adds Tim's direction from the same day:

- The Corridor is coextensive with all reality.
- The human stories are only the residue of our local corner of it.
- Farther out, what you meet is less and less human: not as a hard rule, but as a drift.
- The Glimpses are first-person: the world seen through someone's, or something's, eyes.
- Region names never name their book.
- Regions hold different numbers of fragments.

Tim's aim for all of it: **the game should help him reach an unconventional thought.**

Step 1 (the regions, voices without repeats, and the Tome's fragment counts) is built as release 191. Everything after it is a proposal until Tim approves it. It keeps his standing decisions:

- The lore stays ambiguous. The dungeons are real places beneath the corridor, and also possibly elsewhere: an infinity of infinities.
- The relay fragments and the Listener's lines are drafts Tim may rewrite.

---

## 1. What the Corridor is (never stated in the game)

This section is for us. The game only ever implies it, through fragments, Glimpses and things people half-say.

**The Corridor is coextensive with all reality.** It is the interstice that touches everything that is, was, or could be. What the Wayfarer walks through is only what a human mind is able to perceive of it: ground, walls, weather, people. The real Corridor is much larger, and much stranger.

**Near Ember Refuge, the Corridor is human.** This is our local point in it, so it is thick with the residue of human lives: the stories that persisted after the people were gone, such as War and Peace, Siddhartha and the old legends. The reciters are individuals, people caught in the Corridor, whose own lives are slowly washing out into whatever is truly remembered. A reciter speaking Tolstoy may once have been someone else entirely. They do not remember, and they never quite remember you.

**Farther out, the Corridor forgets that it was ever human.** The residue thins. Cosmic dream-stories (Lovecraft's Dreamlands) come first, and then things that were never human at all:
- patterns that compute themselves;
- gas and light;
- crystal minds, floating spheres and amorphous lives;
- burning plains out of the oldest hells;
- darkness with only a hairline of light on its edge.

This is a drift, not a border. A human Glimpse can surface at the edge of the map, and something incomprehensible can open beside the Refuge.

**The Silver Key** (the gate at the Corridor's core) is how the Corridor reaches other realities, other histories and other beings. The Glimpses are its doors: for a few seconds you are inside someone, or something, else. The game never says whether those others are strangers or other versions of the Wayfarer.

**The Wayfarer is unread.** No one ever told their story, so the Corridor cannot hold them on any page. They wander, and death sends them back to the last place that remembered them: the Wayglass.
- **The Aperture**, the perception stat, is the Wayfarer slowly learning to see more of the Corridor than a human mind can.
- **The dungeons** are the margins: beneath the text and outside it.
- **The Listener and the Far Array** are what answered when the Corridor called out for a reader.
- **The Missing Crossing** is a page that was torn out.
- **Divine Viscera** is the blood of slain beasts, crystallised in the crown of a great tree that stands between worlds; **Immersion** is what happens to the Wayfarer who consumes it (section 12).

Tone: quiet, grave, sometimes beautiful, sometimes horrifying, sometimes simply incomprehensible. Never jokey.

### The river and its eddies — owner direction (2026-11-07)

The Corridor is immense enough that things persist after their immediate purpose passes. They collect, decay and seep into obscurity; stories may endure beyond those who first lived or told them, and the people met may carry echoes of lives and memories that no longer quite belong to them. Do not turn this into a universal explanation of every person or a reveal that settles the Corridor.

The owner's image is a river: a fresh, fast current alongside eddies where foam, scum, insects, shelter and discarded things gather. The Corridor holds all of these at once: beauty, terror, disgust, fulfillment and absurdity. What has been used or passed is not simply erased; it may accumulate elsewhere, as forgotten things collect in an ocean. This is a design image for reality's interstices, not an instruction to literalize every location as a river or add waste everywhere.

Close View should carry the same depth already expressed by the wider world. Its grit comes through worn surfaces, restrained light, grounded bodies, physical-feeling movement and responsive, readable danger. Keep moments of beauty and wonder; decay need not make every place visually identical, uniformly filthy or difficult to read. Weight must coexist with control, skillful dodging and distinct useful tools. The combat references are complementary strengths, not a request to copy each game's systems wholesale. Lore remains sparse, grave and implied; absurdity is not a license for a jokey tone. No new dialogue, story density, generation or mechanic is introduced by this direction record.

### The Wayfarer's protective appearance (Tim, 2026-11-07)

The normal Wayfarer is a protected traveller: a face covering and a suit, not someone casually exposed to the Corridor. The suit may be flexible, fabric and flowing; this is a fantasy world in which technology is indistinguishable from magic. Keep the existing muted green/gray, leather and bronze visual identity, with adult rather than cutesy proportions. Protection need not look like a rigid contemporary spacesuit. What it protects against, and how it works, stay unspoken; this appearance adds no oxygen, pressure or toxicity mechanic. The normal protective suit is distinct from the explicitly activated robot or empowered forms. The current asset direction and source provenance are tracked in [the Wayfarer asset manifest](wayfarer-rogue-asset-manifest.md).

### The Wayfarer as the thing the Corridor fears (Tim, 2026-11-15)

An undercurrent, not the main theme. The Corridor is full of unimaginable horrors, but the Wayfarer is one too: a single figure who walks
through, cannot stay dead (every death ends back at the Refuge and the walk goes on), and in time breaks world beasts, Listeners and the
gods at the foundations of its peoples' myths. By the late game the most frightening thing in the corridor may be the one reading it.

How to use it, lightly:
- **Most things still fight.** The great majority of creatures attack as they always have. Rats are never afraid; neither are beasts,
  guardians or anything proud. Fear is the exception that makes the theme felt, never the rule.
- **A few cower.** Now and then a lesser creature, or one that has watched its kin fall, hesitates, backs off or flees, more often as the
  Wayfarer grows stronger. Never a whole pack, never bosses, and never in a way that empties a fight.
- **Some voices hush.** Occasional reciters, travellers and townsfolk speak of the Wayfarer in low or wary tones: a figure who keeps coming
  back, who walked out of places no one walks out of. Mixed with gratitude and indifference; most people treat the Wayfarer as anyone else.
- **Glimpses may turn it around.** A rare Glimpse can show the Corridor's own dwellers dreading a figure that keeps returning, told so the
  player recognises themselves only at the end.

Never make the Wayfarer the centre of the world's story, and never preach it. It should be something the player notices for themselves.

*Built (unreleased; src/lore.ts `WAYFARER_DREAD`, `HUSHED_LINES`).* Wayfarer dread version 1, pinned like the regions: a section first seen from
then on carries `wayfarerDreadVersion` on its Atlas entry, a crossing first entered on its history; ground explored before keeps none,
and there nothing below happens.
- *Hushed voices:* fourteen original lines (two more for wardens), spoken instead of the usual words by about one traveller meeting in
  twenty (reciters 0.04, a hamlet's folk 0.06), each speaker at most once, hashed from the seed and the speaker; no line repeats until all
  are heard (`save.lore.hushed`). Named people keep their own words. For example: "Don't say its name. It hasn't got one. That's the
  trouble." "They buried it at the ford. By morning the Wayglass was lit again." "Hush. It might be near. Forgive me. You've a kind face,
  what I can see of it."
- *The Glimpse:* **The Shutter** (catalogue 27), offered on entering a crossing once the Wayfarer has died three times, at 0.1 a
  crossing, seen once.
- *Cowering:* eleven lesser kinds (crawlers, wisps, mites, moths, rooks, a crab, the ashlings, the shardlings, the Ashen Hound) may
  hesitate or flee for a moment on first noticing the Wayfarer: 3 to 8 in a hundred at full strength, scaled from 0.3 at level 1 to 1.25
  from level 50; one at a time, then none for 25 seconds; struck, it fights. Never rats, bosses, elites, world beasts or guardians.

*Ruling (Tim, 2026-12-08, with the Watcher's arc, section 9).* The Wayfarer is the main character, not the centre of the Corridor's
story. The arc ends with the Wayfarer made something small in something vast. The fear stays an undercurrent: on ground first seen
after the Watcher falls it runs higher (section 9), but it is never explained and never preached.

### What the Corridor is made of (Tim, 2026-10-29)

Tim's words, lightly edited for reading: "The dungeon water is not water... it's the classic trope of: this is what your mind can perceive them as. The dungeon water is just a very different state of... the composition of the corridor in those places, that we perceive as water... it's more fluid and less concrete than the surrounding sections of the corridor. Some sections of the corridor are more concrete than others. The shovel is just a mental tool... a manifestation of the idea of burrowing and tunneling... into the density of the corridor. All these creatures and all these things are just manifestations in the Wayfarer's viewport. He's jacked in in some way... it doesn't necessarily even matter if he's experiencing it like us, through a game, or if his consciousness is inhabiting the Wayfarer, because that's essentially the same thing: you are dictating motion through consciousness and interacting with literally ones and zeros, or electrical signals, that have been configured in a way to indicate water and land and monsters."

What this settles, for us:
- **The Corridor has density, not matter.** Ground, wall, water and void are degrees of how concrete the Corridor is in a place. Water (above all the dungeons' dark water) is where it runs thin and fluid; walls and rock are where it is dense. Lethal water is not drowning: it is the Wayfarer's form failing to hold in a place too fluid to hold it.
- **Tools are ideas given a handle.** The shovel is the idea of burrowing, made usable. The skiff, the robot frame and the Wayglass are the same kind of thing: a mind's way of acting on the Corridor's density.
- **Everything met is a rendering.** Creatures, people and places are how the Wayfarer's viewport resolves what is there. The Viewport board in Ember Refuge is named for this.
- **The Wayfarer is jacked in, and it does not matter how.** Whether a consciousness inhabits the Wayfarer, or someone plays them through a screen, is the same act: intent moving through signals that are configured to read as water, land and monsters. The player is not outside the fiction; the fiction is about the player.
- **How the game says it:** never directly. It is implied in fragments, Glimpses and half-said lines, in the same way as the rest of section 1. Possible seams: a reciter who calls water "the thin places"; a Glimpse through something for which a wall is a liquid; the shovel's flavour text ("the idea of a way through"); Aperture bands that describe ground as "denser" or "thinner".

### The Pentagons, the keeps and the Tesseracts (Tim, 2026-11-04)

Tim's words, lightly edited for reading: "The large Pentagons are just structures... they may be of the Corridor, outcroppings of the Corridor, the Corridor just presenting itself in that way. Or they may be built by a civilization that lived in the Corridor, a people of the Corridor, like the Stalker. Or they may be something imposed on the Corridor, an incursion from another existence or reality... but all realities are in the Corridor, so it's maybe like tectonic plates crashing together, like the giant steps that formed when lava cooled in the ocean. Outcroppings of a meeting of two forces: the discernible manifestation of that primordial conflict. And things have grown up to live in it, like the creatures around the thermal vents at the bottom of the ocean, with chemosynthesis, that have found ways to thrive there. That is what some of the creatures in the keeps are. The Pentagons are unbelievable structures, almost like the Borg cube: the Pentagons are assimilating the Corridor, but maybe the Corridor is assimilating something through the Pentagons. We can't be sure. It might be assimilating you as you go deeper and deeper. The Tesseracts may be a splitting of yourself, since they have negative aspects: you're giving part of yourself, you're being digested by the Corridor too, when you interact with it in these ways. You are less you, and you are fading, like the memories, to become more Corridor."

What this settles, for us:
- **Three readings of every megastructure, none confirmed.** A Pentagon (and the great keeps and castles) may be (a) the Corridor itself outcropping, density folding into geometry; (b) the work of a people of the Corridor, kin to the Stalker; or (c) an incursion from another reality. Because every reality is already in the Corridor, (c) is really a seam: two pages pressed together until they buckle, like basalt columns where lava met the sea. The game never chooses between them; different fragments lean different ways.
- **Life at the seam.** Some creatures of the keeps and Pentagons are not invaders or guardians but vent-life: things that learned to live on the heat of that collision, as creatures live on the chemistry of the deep vents. They belong there and nowhere else.
- **Assimilation runs both ways.** The Pentagon takes the Corridor into its shape; the Corridor may be taking something in through the Pentagon. The deeper the Wayfarer goes (Pentagon floors, the Deep, the Depths to come), the less certain it is which side is digesting which, and whether the Wayfarer is the thing being taken in.
- **The Tesseracts cost a piece of you.** A Tesseract glyph's bad aspects are not a balance tax: they are the part of the Wayfarer given over. Setting one is being read a little more by the Corridor and remembering a little less of yourself. This ties to section 1: the Wayfarer is unread, and every Tesseract is the Corridor starting to read them, at a price.
- **How the game says it:** never directly. Seams for it: Pentagon chamber inscriptions that contradict each other (one a builder's dedication, one a geologist's note on "the fold", one in no hand at all); vent-life creature entries in the Codex that describe them feeding on "the warmth where two pages meet"; Tesseract flavour lines in the second person that grow quieter and less specific the more are set ("You set it. Something you knew is not there now. You do not miss it."); a Glimpse from inside a Pentagon wall, for which the Wayfarer is the intrusion.

### The Pentagons' roofs (Tim, 2026-11-04)

Tim: "The roof is just another path. There could be gargoyles and angels and demons up there... just on top of the roof, for fun. Some bird creatures up there too... you won't see them, and they won't aggro to you, unless you're on the roof." Then: "a big stone lumbering creature" with a laser in its chest.

- **What lives up there** (`src/roof-dwellers.ts`): Eave Gargoyles, Ridge Demons, flocks of Slate Rooks, now and then a Cinder Seraph (the pack's existing angel), and one or two Battlement Colossi per Pentagon. They are seen only from the roof; from the ground the roof is empty.
- **How the Codex speaks of them:** sparsely, and never says what they are. A carving that is "not always carving"; a demon that walks the ridges "as if it has always walked them. Perhaps it has"; birds that "look cut from" the parapet; a lamp where a heart would be, and whatever it looks at long enough "is not there afterwards". Each entry ends the same way: seen only by those who stand on the roof. Whether they are the Pentagon's guardians, its vent-life, or the Corridor looking back is left open, as everything about the Pentagons is.

### Why the game exists (Tim, 2026-11-04)

"The whole goal of this experiment, of this game, is to help me have a non-traditional thought. I'm putting all of my thoughts into this game so that through exploration and interactions and discovery I can arrive at a non-traditional thought." And on the Pentagon lore: "It shouldn't be overdone... it's not going to lead to a full story... these are just interesting thoughts and experiments."

What this settles, for us: lore is offered as material to think with, not as a plot to solve. Keep it sparse, uncertain and unforced: a line here, a contradiction there, never a reveal, never an explanation, never a quest that "answers" it. Several readings should stay open at once. When in doubt, cut.

*Ruling (Tim, 2026-12-08).* The Watcher's arc (section 9) gives the game a point and an ending without breaking this. It is a spine
that runs alongside an open game, not a plot the game moves you through. Its ending answers nothing. The Watcher is never named for
what it is, and it never speaks. Felled, it closes its lid and the view goes on. Touched, it leaves the Wayfarer small in something
vast. Either way the readings below stay open. Section 1 stays "never stated in the game".

### The Watcher (Tim, 2026-10-22 and 2026-12-08)

The sigil that dominates the Corridor is the Watcher's: an eyelid, shut; below it an eye, open; a stroke through both that runs on
past the edge of the stone; and under them, the tools for reaching it. Even when the eye is closed, it sees. "The listener is there,
listening, but the symbol that dominates the corridor is the watcher" (src/watcher.ts).

For us:
- **The Wayfarer came for something lost.** A dreamer goes after a key in the same way (the Randolph Carter stories, already the
  voice of the Far Sleep; section 2). What it was is never said.
- **The Corridor is a membrane, not a place.** Tim: "it just exists, it's not here or there... something you can perceive and
  interact with... like being thrown into the ocean: the perceptions are imposed upon you." This is "density, not matter" and
  "everything met is a rendering" (below), felt from the inside. The farther out, the less a human mind has to render with.
- **The far realms are trials of the mind.** Every entity, reality and change of form and substance is a test of how much can be
  perceived and still held together. The Aperture is that test, counted.
- **The Watcher is the all-in-one: the gate and the key at once.** It is the attention that holds every page by watching it. It is
  also the one who watches. Tim's note on the sigil says "the watcher, the wanderer" in one breath. Three readings, none confirmed:
  (a) the Corridor's own attention; (b) someone who walked out first and read so long they became the reading; (c) the one at the
  screen.
- **Why it can be fought.** The Wayfarer is unread, the one thing on no page. When the unread walks into the eye that sees
  everything, one of them gives way. The fight is the eye trying to read the Wayfarer onto a page, as every Torn Page breaks off
  just before it describes its reader.
- **How the game says it:** never directly. It speaks only through the sigil, the shrines that fold you, the Lidwardens who keep the
  way shut, and one Glimpse at the very end, through your own eyes. The Watcher never speaks.

### A second way to the secret (a later step; Tim, 2026-12-08)

Section 1's truths are not the prize of the Watcher's arc, and the arc must not spend them. The arc leads to the Watcher. A separate
way, hidden and optional, leads toward the Silver Key: the gate at the Corridor's core.

The proposal is a door in the Far Sleep (36 sections out and beyond) that only the Uncut Key opens, once all six of its wards are cut
(section 9). Behind it would lie a short run of Glimpses, not a quest:
- the reciters washing out into what is remembered;
- the human residue thinning to Edge-Light;
- a room that holds every Wayglass.

It would carry no Journal entry, no compass and no reward beyond what is seen. This is not designed yet. Build it only after the arc,
and only when Tim asks.

---

## 2. Regions ("Readings") and their books

The overworld is divided into regions, called Readings in the code. Each is dominated by one remembered book:
- its people speak in that book's voice;
- its reciters recite it;
- its dungeons hold its margins;
- its Glimpses lean toward its images.

**Names.** Region names are places, never the book's title.

**Discovery.** Nothing reveals a region or a book before you hear it. No region list and no count of what remains appear anywhere. You learn you have crossed into a new region when a traveller there speaks a different book ("You are in the Ferry Reaches"). Only then does the Atlas and the Tome name it.

**Layout.** Distance bands around Ember Refuge are crossed with compass quarters (north is up the Atlas):

| Band (sections from the start) | North | East | South | West |
|---|---|---|---|---|
| 0 to 6 | **The Smoke Meadows** (*War and Peace*, all around the Refuge) | | | |
| 7 to 18 | **The Ferry Reaches** (*Siddhartha*) | **The Clear Country** (Emerson, *Nature* and *Self-Reliance*) | **The Fevered Stairs** (*Crime and Punishment*) | **The Whetstone Hills** (Musashi, *Dokkōdō*) |
| 19 to 35 | **The Long Table** (*The Brothers Karamazov*) | **The Autumn Galleries** (Rilke) | **The Low Rooms** (*Notes from Underground*, *The Idiot*) | **The Ash Orchards** (*War and Peace*, years later) |
| 36 and beyond | **The Far Sleep** (Lovecraft's Randolph Carter stories), deepening toward the Far Array (40 to 62 sections out). Its landscapes and dungeons should become Dreamlands: see section 7. | | | |

**Gilgamesh** (Tim, 2026-10-19: this is the legend he meant). Its subject is the oldest surviving story of grief, a journey to the edge of the world, and the plant of life lost to a snake. It is a natural voice for the Corridor's human residue, from public-domain translations (R. Campbell Thompson, 1928, or Jastrow and Clay, 1920).

**The Elder Wanderers** (release 197) are rare road creatures that speak no language, only cellular automaton rules. Hearing all 88 essentially different rules completes their recitation. They are the first voice from far outside human residue, and they walk everywhere.

**The Infinite Trio** (Tim, 2026-12-29; src/infinite-trio.ts, texts in src/trio-texts.ts) are small floating crystals, cut like the Psychic Crystal but no longer than a forearm, that drift over the overworld the way the Elder Wanderers walk it: along a section's road, or a stroll over its open ground, stopping when the Wayfarer comes near. Each keeps one of three texts and has its colour, a little off true: amber for Kurd Lasswitz's *The Universal Library* (1904; our own English translation from the German, eleven passages), green for Abbott's *Flatland* (1884; ten), violet for Pascal's two infinities (Pensées 72, 205, 206, 347 and 348, Trotter 1910; twelve). Spoken to, a crystal says the next passage of its text, one a meeting, always in order. They never explain themselves: a library of every book that cannot be searched, a square shown one direction more, a reed between two abysses: the Corridor's own shape, said in other people's words. They drift only on ground first seen from their release (the section's Atlas record carries `trioVersion`); whether a section holds one is the seed and the section alone. A finished text writes the Journal; all thirty-three passages write the last line ("the air keeps their colours, amber, green and violet, one behind another, like pages held up to a lamp"), mark the Tome's section "The Infinite Trio" Mastered, and call the game's `infiniteTrioComplete` hook exactly once (`save.infiniteTrio.granted`), which grants the trio's reward passive (built separately).

**Omnividence** (Tim, 2026-12-29; scenes.ts `SCENE_DEFINITIONS["trio-behold"]`, painted in the pixel engine: pixel-scenes.ts `omniFlatland`, `omniBehold`, `omniCliff`) is the one passage a crystal does not say but shows. Flatland's eighth, uncut (the Square's "Behold, I am become as a God" and the Sphere's scorn), plays as a pixel story scene of fifty-three seconds the first time the green crystal reaches it, with the exchange that follows it in the book, less one sentence (the Sphere's "I do not know. But, if a pick-pocket or a cut-throat..." is left out, so the question about omnividence is answered straight by "This omnividence, as you call it..."): a flat sheet of lit figures seen from straight above, a circle that grows and shrinks, the view tilting as the Square rises into a cube with a pale sphere beside it, the view pulled back over the Corridor's rings while lines tear across the sky; three brief flashes cutting between the ascent and the Wayfarer; then the Wayfarer at the lip of a cliff at a cave's mouth, in silhouette, her lantern the one warm point, her cloak moving in a wind out of the void, and the dark beyond the edge answering her. No one is named on screen. Who speaks is in how the words look and where they sit: hers (the Square's, carried over) warm and low on the rock near her; the dark's cold violet, wide-tracked, high in the void, coming letter by letter and rising out of the black. It ends on the book's question, "Then how does it make you more divine?", and on her standing there. The words stay in the Tome in the book's form; the scene replays from the Tome and the Chronicle.

---

## 3. Fragments: what the Corridor remembers

The Reciter's Tome opens with **What the Corridor Remembers**. Each region walked is listed with its fragments found, for example "The Ferry Reaches · 11 of 18 fragments". When every fragment is found, the region is marked **Mastered** (gold in the Tome, and later on the Atlas), and a closing Glimpse plays. This is purely for the player's own satisfaction; it is not a gate.

**Sizes differ by region**, about 20 on average: from 13 in the Whetstone Hills (Musashi wrote little) to 33 in the Far Sleep. A thin region is quickly gathered; a deep one is not.

| Source | Share | How |
|---|---|---|
| **Voices** | about 40% | Key passages spoken by people met in the region. Hearing a new one counts. |
| **Recitations** | 2 to 4 | Passages from the region's first reciter, from its opening line to its last. |
| **Glimpses** | about 20% | First-person scenes found in the region (section 5). |
| **Margins** | about 20% | Inscriptions, objects or Glimpses inside the region's crossings. |
| **The last fragment** | 1 | Appears when the rest are found. It plays the region's closing Glimpse. |

Every fragment has a stable id, so it is recorded once.

---

## 4. People: no repeats, and lives met at different pages

**What changes about how people talk:**
- The jokey pools are retired from normal rotation: the witty, odd and song pools, and the quote-riffs ("Call me Ishmael… Call me tired"). A few dry, human lines may stay, used rarely.
- Each Reading has its own voice pool, drawn from its book: the people in the Ferry Reaches speak *Siddhartha*.
- **No line repeats.** The game remembers every line you have heard, using a compact record in the save. People always offer an unheard line first. A line comes round again only after its whole pool is exhausted, and the Tome shows how far through a voice you are.
- Travellers get a name and a sense of when in their life you met them ("a young officer, not yet wounded").

**Recurring characters** are original to the game and thread through every Reading. You meet each of them several times, at different points in their life, out of order:

1. **Ilse, the Lamplighter.** As a child she lights lamps along a road; each one goes out as she passes, and she doesn't mind. As a woman she carries the last lamp that stays lit, and asks you to hold it while she sleeps (it is gone when she wakes). As an old woman she does not know you, and asks how the story ends. Five meetings; the last one is in the Far Sleep.
2. **Abel Corwin, the Surveyor.** He measures the Corridor with a chain and keeps finding it longer than yesterday. His field notes turn up in dungeons, and the measurements grow wrong in an orderly way. At the end he is found as a statue at the edge of the Far Sleep, measuring himself.
3. **The Bell-founder's Daughter.** She casts bells to call the lost home. She is the centre of the first multi-dungeon story (section 6).
4. **The Second Wayfarer.** Someone dressed as you, always a section ahead. Seen at a distance; their footprints sometimes appear in dungeons. Never met until very late, if ever. *Built (unreleased; src/second-wayfarer.ts; section 6, item 9): never met alive. She is Wenna Callow, a lamp-oil seller from Larrow Ford, and it is only ever told through what she leaves. The ending (Tim, 2026-11-19): at the last stop you find her body, still and laid out, the folded suit and the gifts beside her, and a note in blood in a hand that does not know what letters are: "NO ONE IS AHEAD OF YOU NOW". Who wrote it is never said, and it is not the Elder Wanderers or anyone else already named.*

These meetings are rare and placed by seed, so the Corridor feels like wandering through lives rather than reading a script.

---

## 5. Glimpses: through other eyes

A Glimpse is a short scene, 8 to 20 seconds, seen **in first person**: through the eyes of someone or something the Corridor touches. It is drawn in a completely different style from the pixel world. Each one is a slow, moving image:
- painterly light and layered depth;
- fine particles;
- a slowly drifting viewpoint.

You see what they see: sometimes their hands, sometimes their body at the edge of vision, sometimes nothing you could call a body. All Glimpses aim at the same level of quality.

### Kinds of eyes

The way an entity sees is part of the scene:

- **One eye or two.** The ordinary view, with a soft vignette, blinks and focus pulls.
- **Compound eyes.** The image is a hex mosaic. Each facet is slightly off in position, colour and time.
- **Many eyes.** Several lenses at different angles are stitched into one panorama, with seams that do not quite line up.
- **No eyes.** Heat, sound or pressure, drawn as fields and ripples.
- **Something else.** The picture is not an image at all: computation, colour, glyphs.

### Kinds of body

What we see of ourselves:
- human hands, young or old, gloved, scarred or tender;
- claws, chitin legs, fins or tendrils;
- crystal facets;
- a glow with no edge;
- nothing at all.

### Kinds of moment

- At rest: sitting, lying, waiting.
- Intimate: a hand held, a head on a shoulder, a face we never quite see.
- In motion: walking, riding a wagon, poling a ferry, swimming, falling, flying, piloting something.

### Triggers

- **Touching** stones, trees, water's edges, ruins and thresholds.
- **Entering** a crossing or a deep level for the first time.
- **Chance:** rare and unannounced.
- **Completing** a margin, a thread or a region.

### Rarity

You almost never see the same Glimpse twice. A Glimpse is offered only while unseen, and once every Glimpse a region holds has been seen, one may return at most twice more. Glimpses are drawn from a pool weighted by distance from the Refuge: human near home, less human farther out. Every region keeps a small share from the other end.

### Catalogue (first draft; more come in every pass)

*Human residue (most common near the Refuge)*

1. **The Wagon at Dusk.** You sit on a wagon bench, and your worn hands hold the reins. The road unrolls through birches; a lantern swings at the edge of sight. Someone beside you breathes in their sleep.
2. **The Letter.** By candlelight your hand writes; the ink is still wet. Another hand rests on yours for a moment and is gone. Wind takes the page out of the window.
3. **The Sky.** You lie on your back in a field. An immense slow sky, and silence; the clouds drift into the grid of the Atlas.
4. **The Ferry Pole.** You push a pole into the river. Your reflection in the water is someone else, older, and is smiling.
5. **Rain at the Window.** Someone's head rests on your shoulder. Rain runs down the glass. You never turn to see their face.
6. **The Stairwell.** You climb yellow stairs with your hand on the rail and hear your own breath. A door at the top is ajar.
7. **Old Hands.** You are knitting by a stove, with spotted hands. The yarn runs out of the frame and becomes a road.

*Creatures*

8. **The Lantern, Faceted.** Compound eyes: a lantern swells in a hundred hex facets, each a moment late. Wings beat at the edges.
9. **The Climber.** Six eyes, stitched: a canyon wall in a curved panorama. Chitin legs reach into view and find holds.
10. **Under the Ice.** You are a fish looking up through ice. Shapes walk above, and one kneels and puts a hand flat on the ice.
11. **The Night Field.** An owl's view: a wide, slow turn of the head, the world silver, and a small warm shape in the grass.
12. **The Scent Road.** A hound's view, low to the ground. Scents hang in the air as coloured threads, and one thread is yours.

*Elsewhere*

13. **The Cockpit.** Gloved hands with four fingers rest on unfamiliar controls. Stars streak by, and ahead is a planet that is a Wayglass.
14. **The Train.** You sit by a window. Outside, every region passes in order, then regions that do not exist.
15. **The Room in the Atom** (if the Yoga Vasistha is added). You sit in a small room. A mote of dust drifts close and opens: inside it is this room, and you, sitting.

*Not human (more common far out)*

16. **The Rule.** Your vision is a cellular automaton (Rule 30, then Rule 110) unfolding line by line. One cell blinks out of step: that cell is you.
17. **Glyph Rain.** Columns of characters (ones and zeros, then alphabets that never existed) briefly resolve into a face, then fall apart.
18. **The Gas Giant.** You are the size of a storm, drifting through bands of colour. Lightning far below is someone's whole history.
19. **The Crystal Choir.** The world reaches you refracted through your own facets. Other crystals tilt toward you and ring.
20. **The Spheres.** You are one of many spheres in an amber void. The others drift, touch and chime. You cannot tell which of them is you.
21. **Edge-Light.** Almost total darkness, with a hairline of light on the edge of something moving very slowly. Breathing that is not yours.
22. **The Burning Plain.** You walk barefoot over embers, and your hands are ash. Figures stand in the fire, calm. Nobody screams.
23. **The Glob.** Your vision is diffuse, with no edges, only pressure and colour. You divide, and you see from both halves.
24. **The Swirl.** A vortex of colour fields with no subject, no up and no down. It goes on a moment too long.
25. **The Eye Within.** Something with eyes at every scale: the view falls endlessly into its own eye.
26. **Inside the Wall** (built; `insideTheWall`, placed: it surfaces only in a Pentagon, sometimes, the first time marks in a wall are read). No eyes, only pressure and warmth. You are the wall: two beds of stone that were never meant to touch, pressed together at a buckled seam that is faintly warm, where small pale things cling and feed. Something warm and heavy comes along the outside of you, one step at a time. The pale things scatter. The seam leans toward it, and the stone begins, very slowly, to bend round it. The intrusion is the Wayfarer.
27. **The Shutter** (built; `theShutter`, placed: offered only on entering a crossing where the Wayfarer's dread is live, after the Wayfarer has died a few times; section 1). You stand at a shutter at night and look down a road. Far off a Wayglass brightens, and a figure stands up out of its light and comes this way. Your hand, grey and too long in the finger, draws the shutter to a slit, and the view trembles. The figure passes close: a covered face, a muted green cloak, a glint of bronze at the clasp. Then only the road, and the lit glass.
28. **The Road Back**, 29. **The Tideline**, 30. **The Lamp Put Out** (built; `watchedRoad`, `watchedShore`, `watchedLamp`, placed
    "watched": offered in order on entering a crossing on ground first seen after the Watcher's ending; section 9, "After either
    ending"). Wordless, through the eyes of the Corridor's own, each watching a figure come back from out where the eye was. From a
    doorway at dusk, the figure small on the far road, walking in, and far beyond it on the horizon a thin pale line like an eye shut.
    At dawn on a beach, from behind someone standing at the tideline: farther along it the figure stands with its back to the sea and
    the same line on the sea's edge. At night across a lane: the figure passes under a lit window, and the lamp in it goes out.

### How they are drawn: free, in the browser

Glimpses are generated by code in the game itself. There are no paid tools, no downloaded art, no servers and no per-play cost, so they work offline like everything else.

- **2D painterly layers** (Canvas 2D), for the human and creature scenes:
  - gradient skies and light shafts;
  - fog volumes and bloom;
  - detailed curve-drawn hands, figures and landscapes in parallax depth;
  - particles: rain, embers, snow and motes.
- **3D** (WebGL shaders, ray-marched), for the scenes no flat drawing can do:
  - the crystal choir and the spheres;
  - the gas giant, the swirl and the eye within;
  - true depth and lighting for the cockpit and the train.

  Shaders are a strength here: abstract, cosmic scenes are exactly what they render best.
- **Lens passes** turn any scene into a compound-eye mosaic, a stitched multi-eye panorama, heat vision or glyph vision. One scene can therefore be seen through many kinds of eyes.

The aim is the quality and mood of a hand-painted 2D game such as Astral Ascent. Procedural art will not look identical to hand-painted art, so the first Glimpse release builds three scenes at full quality, one from each end of the range:
- The Wagon at Dusk (human);
- The Lantern, Faceted (creature, compound eye);
- The Rule or Edge-Light (not human).

Tim judges those in a preview before more are made.

**Fallback.** With reduced motion turned on, or on low quality, Glimpses play as two or three slow-fading stills. Screen-space work is capped so mid-range phones keep their frame rate.


### Reusable capability marker: native scene renders and video (2026-10-21)

**Owner direction for future Codex and Anthropic/Claude work:** remember that we can stage and render scenes using the game's actual character models, effects and renderer. Use this capability when making visions, views, Glimpses or videos: characters can participate in a staged game-world encounter or be composed into a scene that fills the screen. This is an authoring tool available to us, not a request to build a new scene runtime now. Preserve the first-person, mood and art direction above when choosing how it serves a particular Glimpse; a combat preview is not automatically finished Glimpse art.

**Verified now: external development rendering/capture.** Native Canvas 2D drawing has produced character tableaux, scripted production-combat scenes, full-canvas compositions, PNG stills/contact sheets and H.264 MP4 video. These are source-rendered images, not AI-generated approximations of the models. A staged tableau may directly place characters and effects at chosen positions/times. A scripted combat preview instead advances selected production callbacks against a scratch arena, then draws their resulting state. Neither is a human playtest.

**Playback boundary.** The game already has a full-screen Canvas Glimpse overlay: `src/glimpse-render.ts` exports `drawGlimpse(ctx, id, t, w, h, state)` (normalized time 0–1) and `startGlimpse(canvas, id, options)`; `src/main.ts`'s `playGlimpse` pauses/resumes play, handles dismissal and records eligible sightings. The catalogue is `src/glimpses.ts`, with scene drawing in `src/glimpse-scenes.ts`, `src/glimpse-horror.ts` and `src/glimpse-legend.ts`. What is **not implemented by this marker** is a bridge that plays these native character/combat tableaux through that overlay, a reusable cinematic camera or actor choreography system, player-input handoff for such scenes, or an MP4 playback/export feature in the game. `src/renderer.ts`'s existing player-centred `cameraTransform` is not a cutscene director. Full-screen composition in an external capture does not prove any of those integrations exist. Future integration needs its own scoped implementation and review; keep offline operation and production journey isolation intact.

#### Durable entry points and a future-use recipe

The production functions below are repository sources. The local preview harnesses described afterward are **not checked-in reusable tools** and may be absent in another clone. Do not promise a runnable repository capture command without checking. This recipe remains useful without those harnesses; a future author must construct a local harness or explicitly approve a maintained development example, not add capture dependencies to the shipped game.

1. **Choose the kind of scene.** For a tableau, use `drawPackMonster` and `drawPackEffects` from `src/monster-render.ts` with explicit actor/effect state, scale and time. For a world scene, use `render(ctx, game, width, height, now)` from `src/renderer.ts`. For an existing authored Glimpse, use `drawGlimpse` with a valid catalogue id and a retained, scene-local `state` object (for example, `{ quality: "balanced" }`). Keep the same frame order when reproducing grain/stateful drawing; a seed alone does not guarantee identical pixels across different frame sequences or Canvas/font implementations.
2. **Prepare a development-only capture environment.** The inspected local harnesses run as ES modules with direct `.ts` imports on Node **24.19.0**, `@napi-rs/canvas` **0.1.100**, and FFmpeg **7.1.5** with `libx264`. They resolve Canvas using `createRequire(import.meta.url)('@napi-rs/canvas')`; the dependency is provided by the current development environment, not `package.json`. Check resolution and tool versions first. A Node version supporting this project's direct TypeScript imports and a compatible Canvas implementation are required; the exact recorded versions are evidence, not new production requirements. World rendering uses `globalThis.OffscreenCanvas = class { constructor(w, h) { return createCanvas(w, h); } }` for its scratch canvases. Browser lifecycle APIs are still needed if using `startGlimpse` rather than offline frame drawing. Do not change package/config/build files or install tools without the applicable authorization.
3. **Isolate state.** Create `save = freshSave()` from `src/types.ts`, then set `save.seed` explicitly before `new Game(save, 0)` from `src/game.ts`: `freshSave` ignores a seed argument. Use a synthetic map with `width`, `height`, `entry`, `tiles`, `objects` and `enemySpawns`, explicit player position/facing, and scratch arrays for enemies/projectiles/effects/packEffects. Clear unrelated storm/sea hazards. Use `createCombatant` from `src/combat.ts` and `freshPackState` from `src/monster-pack.ts` for combat actors. Fix ids, map, actor stats, attack schedule, seed and simulated clock. Existing ocean footage used `NATIVE-OCEAN-PREVIEW`; dungeon footage used `VOID-NATIVE-DEMO`. These fixed inputs support repeatable simulations, not proof that every path through the whole game is deterministic. Never load, import, persist, overwrite or clear a production save. Scripted damage and terrain changes belong only to the disposable in-memory scene.
4. **Advance only what the scene claims to show.** The demonstrated adapter loop runs four steps of `dt = 1/60` per captured frame at 15 fps: scripted `moveAxis`, `game.packWorld(dt, now)`, `updatePackMonster(actor, world)` and `tickPackEffects(effects, world)`. Assign chosen attacks at recorded times, keep actor/effect counts bounded, and then call the renderer. This is explicitly **not `Game.update`**, actual player input, natural encounter generation or a complete game simulation. Labels must name attacks that actually started; assert the expected effects/phases and final state rather than inferring them from a caption. Pure tableaux do not need this simulation loop.
5. **Capture and inspect.** Write selected Canvas buffers as PNGs; combine key frames into a contact sheet. The verified video path pipes sequential PNG buffers into FFmpeg using `-f image2pipe -framerate 15 -i pipe:0 -an -c:v libx264 -pix_fmt yuv420p -crf 22 -movflags +faststart`. Respect stream backpressure and require a successful encoder exit. Use explicit output paths under a local evidence directory; FFmpeg's `-y` overwrites an existing output, so use a fresh filename/directory when preserving prior evidence. The ocean demonstration is 960×600, 420 frames/28 seconds; resolution/duration are authoring choices, not a mobile performance budget. Inspect composition, readability and timing in both the stills and video. No sound was captured.
6. **Record provenance and accessibility limits.** Save a JSON receipt with source commit, dirty-tree status, script/source hashes before and after, seed/ids, exact timing, dimensions, capture frames, assertions and limitations. Hash the actual transitive source inputs for a new reusable capture: the existing ocean receipt hashes only `game.ts`, `world-beasts.ts`, `monster-pack.ts`, `monster-render.ts` and `renderer.ts`, not every imported dependency. A commit alone does not identify dirty working-source footage. Reject source changes during a run and rerun after relevant edits. For reduced-motion previews, set the scratch game's `presentation.reduceMotion`; direct model drawing also needs actor `reduceMotion`, and direct `drawPackEffects` needs its reduced-motion options. The existing tableau checks pixel stability for boat/water decoration and that drawing does not mutate effect state. This does not certify accessibility of a whole new scene. Existing Glimpse playback holds sampled frames when `reduceMotion` is true; low quality lowers pixel scale/skips grain but does not itself select that still-frame branch. Any new integration must preserve suitable reduced-motion alternatives and separately check on-device performance, pause/resume, dismissal and save isolation.

#### Local evidence index (inspect availability before reuse)

All paths here are relative to the repository root and were inspected on 2026-10-21. `.local-validation/` is untracked; these artifacts and their dependencies are **not guaranteed in a fresh clone**. No `.mjs` example is added by this documentation marker.

- **Tableau:** `.local-validation/beast-ocean-native-preview.mjs`. When present and dependencies resolve, run from the repository root with `node .local-validation/beast-ocean-native-preview.mjs`. It writes `beast-ocean-native-preview.png` (1440×940) and `beast-ocean-native-preview.json` in that directory. Shows dry Walker, Walker/skiff, floating Crystal and water attack stages using native draw functions, with reduced-motion/non-mutation assertions. Its receipt does not include source hashes; add provenance for future reuse.
- **Scripted ocean scene:** `.local-validation/beast-ocean-gameplay-preview.mjs`; run, when available, with `node .local-validation/beast-ocean-gameplay-preview.mjs`. Outputs the same-stem `.mp4` and `.json`, `beast-ocean-gameplay-contact-sheet.png`, and four PNGs: `beast-ocean-water-volley`, `beast-ocean-sea-rifts`, `beast-ocean-active-nova`, `beast-ocean-after-nova`. The receipt records `fullGameUpdate: false`, `scriptedPlayer: true`, `humanPlaytest: false`, working-source hashes and `sourceChangedDuringRun: false`. Assertions include four water projectiles, unchanged ocean tiles, no scratch scar records and no remaining effects. These verify the scripted scenario only.
- **Frozen historical dungeon scene:** `.local-validation/release251-gameplay-preview.mjs` and same-stem `.mp4`/`.json`, plus `release251-gameplay-contact-sheet.png`. It asserts exact commit `a91cc8c54c088fc7430798c23b7e908722b6d1a1`, tree `dfdac0533c3e379bc049d2c257070f91e8c33d4d`, and no tracked diff. It will intentionally fail on later/dirty trees, including documentation changes. Do not weaken that guard or relabel old footage as current. Use an isolated matching historical checkout for historical reproduction, or author a new capture with new provenance for current work.

**Scope of this marker:** documentation only. It neither ships local debug tools nor certifies pending combat balance, final artwork, mobile performance or a new in-game cinematic feature.

---

## 6. Threads: stories across several dungeons

A thread runs like a hunt, but carries narrative. Each one is tracked in the Journal under **Active quests**.

1. **The Seven Bells** (the Smoke Meadows and the middle band). The Bell-founder's Daughter cast seven bells to call home the people the war took. They were scattered into seven crossings; each holds a cracked bell. Ringing a bell plays a short Glimpse of one lost person on a road, walking home. When the seventh rings, the final Glimpse plays: seven figures arrive at a door at dusk. The Daughter opens it, and none of them have faces. She lets them in anyway.
2. **The Surveyor's Chain** (across the middle and far bands). Abel Corwin's lost chain-links lie in dungeons; each comes with a page of his notes. With all twelve links, the last dungeon's map turns out to be the overworld. The thread ends at his statue.
3. **The Torn Pages** (one per region). Each region's deepest crossing holds a page torn from the Reciter's Tome. The pages belong to a book with no title. When all are found, the Tome gains a last book: blank, except that it slowly fills with the Wayfarer's own Journal. The Corridor has begun to read you. This is the closest the game ever comes to explaining itself.

4. **Ten more threads** (release 627, written in one sitting at Tim's request: "do your narrative passes... 10 sets... condense them into today"). Each is five or six pieces lying in crossings of its stretch of the map (src/threads.ts `THREAD_BANDS`, which overlap), read in order, never stranded; the last piece writes the ending in the Journal and the Reciter's Tome keeps the thread as a book.
   - *The Lamplighter's Round* (near): an old woman keeps a low road lit for twenty years for someone who came by the high road.
   - *Letters Not Sent* (near): a wife's letters into the Corridor; the last is addressed to "the one who keeps finding these".
   - *The Choir of Stones* (middle): six singing stones whose chord is a lullaby that outlived everyone who sang it.
   - *The Clockmaker's Hours* (middle): watches stopped at the hours of a lost child's life; the last still runs, set to yours.
   - *The Ferryman's Fares* (middle; the River That Remembers): fares never taken, because everyone has crossed before.
   - *The Moth Saint* (far): a shrine-keeper's face wearing into light on the cloths of a moth's relics.
   - *The Drowned Library* (far; the thin places): the water reads; the librarian is "shelved".
   - *Seeds for an Orchard* (far; the Second Campaign): seed papers for an orchard on a battlefield.
   - *The Second Surveyor* (deep; Abel Corwin's daughter): compasses that point down, out, nowhere, then at the Wayfarer.
   - *What the Sleeper Dreams* (deep; the Far Sleep): shells that carry the breathing of the thing that dreams the Corridor.
5. **Later threads** (one at a time, from the daily narrative pass; src/threads.ts `wave` 2 to 5). In crossings entered before the story budget they are rolled only where the first ten placed nothing (`THREAD_RULES.later` and on), so no crossing ever changes the thread it offered. In crossings entered from the budget on, they share its slots (item 6). Each lists the stretches it shares (`shared`); the bands named below are where it began.
   - *The Well-Digger's Rope* (far; 2026-11-02; shares far and deep): a man digging a village well finds the ground getting easier, then water that is not wet, then a stone that never stops sinking; he goes down after it, and his children are still holding the rope. Section 1's "density, not matter", told without saying it.
   - *The Tollkeeper's Keys* (middle; 2026-11-03, wave 3; shares middle and deep, for the glass key's "edge of the world"): a tollkeeper keeps the keys to every door his people passed through, long after the doors are gone, because what is still kept, still is; the last key, glass, opens a keyhole in the air at the edge of the world, and he gave it to a traveller with no door of their own. Section 1's "the Corridor keeps what is read", from the other side.
   - *The Weaver's Cloth* (far, outer half; release 712, wave 3 layer 1; shares far and deep): a Refuge weaver works a row for everyone who comes in from the Corridor; the blanket grows longer than the Refuge and runs on into the Corridor, its unwoven rows already there; the Wayfarer's row is the colour of the road, with the needle left in it.
   - *The Mirror That Remembers* (far, outer half; release 712, wave 3 layer 1; shares far and deep): shards that show the last person who looked; put together they show only whoever is still coming, and someone has kept a chair.
   - *The Beekeeper's Jars* (near; 2026-11-04, wave 4; shares near): an old beekeeper's bees fly out into the Corridor and come home with honey from the fields she remembers, each jar as heavy as its flower is remembered; when she forgets a name the jar grows light, and the last jar, from a flower no one she asks can name, is full and weighs nothing, so somewhere someone is still keeping that field. Section 1's "made of what is remembered" and "density, not matter", in a jar of honey.
   - *The Toolmaker's Handles* (middle; 2026-11-05, wave 5; shares near and middle, the farm country where the iron did not come): in a year the iron did not come, a village toolmaker goes on making handles, and the handles go on working: a spade with no blade digs, a hammer with no head hoops a barrel sound, a scythe mows for ten years after its blade wore away; the last is an unshaped stave left for the traveller, already worn to their grip. Section 1's "tools are ideas given a handle", told as a bad year at a forge.
   - *The Washing at Sallowby* (middle, home south-east; 2026-11-21, story version 6, the first thread written for the budget rather than a wave; shares middle and far): Nell Ashby takes in washing below the stepping-stones at Sallowby, where the water runs thin enough to take out any stain, and whatever the stain kept goes with it (a shirt comes back white, and its owner asks "what barn"). What comes out turns in the eddy under the alders, and at dusk something comes down to drink from it, which she never looks at. She takes in no more grief after a widow begs her to wash a husband back in; her own apron, the only thing in Sallowby that still remembers all of it, goes off the line in the night. The bundles that go off her bank fetch up downstream in the crossings, still damp. The last is a cloak, green going grey, bronze at the clasp, left on her post with a farthing: washed twice, nothing came out, because nothing was ever on it; the thing at the eddy came up and looked at it, and went back down, and did not drink. Section 1's "density, not matter" (thin water) and "made of what is remembered", the river and its eddies (2026-11-07), and the Wayfarer unread and quietly feared, none of it stated. Once its first bundle is read the compass can follow it to the crossing that holds the next (item 6); its end leaves 40 marks on the post, no ability (section 8: every route-d ability already has its carrier).
   - *The Turves of Scarrow Moss* (far, home north-west; 2026-11-26, story version 8; shares far only): Hester Mayne cuts peat on Scarrow Moss, under the cloud (the Cloudfells' peat hags), and keeps back the turves with something showing in them: a hazel leaf still green, a butter-dish lid, a child's shoe laced with plaited grass. The moss keeps whatever falls in it, and the deeper banks burn warmer and longer, filling a room with other people's kitchens and a summer nobody living saw; the village sleeps warm on it, and the moss goes down every winter and does not come back. The fifth bank will not dry, as if the moss wanted it back, so she carries those off along the drove road to dry places where nobody will make a fire (which is why they lie in the crossings). Under the bottom bank, in the grey clay, are a child's bare footprints and a dog's beside them: somebody walked out there before there was any moss, and the moss began over them. She cuts no more. Section 1's "made of what is remembered" (spent as warmth), "density, not matter" (banks that will not dry) and the river's eddies (2026-11-07), none of it said; it deliberately does not end on the Wayfarer, as so many threads already do. Followed by the compass like the Washing (banner OFF THE MOSS); its end leaves 40 marks, the price of a winter's peat, no ability.
   - *The Midwife's Ribbons* (the deep reaches, home south-west; 2026-11-28, story version 9; shares `reaches` only, 71 sections walked out to the edge of the far realms): Margery Tull, midwife at Ebb Common for thirty years, ties a red flannel ribbon on every gate where a child came safe. Then she is sent for from past the last farm, and farther, by people she never saw, and at last by mothers she could not have named, and she goes, because a midwife goes. Every child she holds is a child to her, ten fingers and crying; every mother takes back something else (a wren, a hare, something warm and low in the grass that takes it from her with something that is not hands), and none of them is wrong. Out there are no gates, so the ribbons are tied on stones and thorns. The last birth is very large and very old and very quiet, and she writes it down in the words of her first: "a boy, at the turn of the night, both well. Let them say what he is." Section 1's "everything met is a rendering" (the same newborn resolved differently by every pair of eyes) and the drift from human to less human with distance, none of it said; the first thread written for the stretch between 70 and 1000 out, where the pool was thinnest. It does not end on the Wayfarer. Followed by the compass from its first ribbon (banner SENT FOR); a traveller's rumour names it, but only from 50 sections walked out, so no one at the Refuge sends a new Wayfarer 72 sections off. Its end leaves 60 marks (`THREAD_GIFTS.ribbons`), no ability.
   - *The Bounds of Coldmere* (the deep reaches, home south-east; 2026-12-03, story version 11; shares `reaches` only; relic: a knee-high boundary stone cut with a C and a number, a peeled willow wand laid across it): the parish of Coldmere beats its bounds every Rogationtide, and bumps the youngest on each stone, gently, head to the stone, with a penny after, "so he will mind where we end". Then fewer walk them, and every spring the stones stand farther out, though nobody moves them (the fourth half a mile past the Hilliers' gate with its hawthorn still beside it, in flower; the seventh four days out, past Brede and the Brede bounds). Wat Carey, the last boy bumped, goes to the town at Michaelmas and keeps his penny. Lettice Orme, the clerk, walks them alone all summer to the ninth, where the ground gives underfoot like a bed someone has just got up from, and the tenth, which she finds only when she stops looking for it ("It does not stand in anything now. It stands."). She cuts the eleventh herself with a knife, where she sat down, and bumps her own head on it and pays herself the penny. The ending: "It is the largest parish there ever was. It has one soul in it, and she knows exactly where it ends." Section 1's "made of what is remembered" and "density, not matter" (a place held by fewer runs thinner and wider), none of it said; "mind" is the custom's own word, and nothing in it says remember. It does not end on the Wayfarer. The second thread written for the deep reaches, and the first home in the long stretch between the Ribbons' 110 and the far realms. A traveller's rumour names it from 100 sections walked out; the compass follows it from its first stone (banner BEATING THE BOUNDS); its end leaves 70 marks (`THREAD_GIFTS.bounds`), no ability.
   - *The Grafts of Orley Bottom* (the deep reaches, home north-east; 2026-12-06, story version 13; shares `reaches` only; relic: a finger-long apple scion set in a stock, bound in bast, sealed with wax, a strip of lead wired to it scratched ORLEY RUSSET): the last tree of the Orley Russet at Orley Bottom is hollow to the fork, and every Orley Russet there ever was is that one tree, grafted on and on. Gideon Lusk, grafter, carries its scions out and puts them "on whatever will take it": a hawthorn in a lane; a rowan growing out of a wall where no rowan should have found soil, whose fruit comes small and red through and russet on the tongue all the same ("Rub off the rowan's own shoots every spring, or the stock takes back what it lent"); a tree past the last farm with bark like wet slate and leaves that turn after you, whose fruit is clear as water to the core and tastes of the Russet and of something he has no word for; and a stock that is not wood at all, grey, a little warm, which stood quite still in its field while he cut and bound it, and blossomed pink at the edge along the scion. The old tree comes down in the March gales; it does not matter now ("At a good union you cannot say where the one ends and the other begins... I am no longer sure which side of the cut was doing the taking"). The last piece is a young Russet, waist-high, standing alone with his label on its leader, and low on its trunk a second union that is not his work: a scion of no wood you know, dark and jointed, bound in his bast and sealed with his wax, taken, with no label. The ending: "It took." Section 1's "made of what is read and remembered" (a thing kept by being carried on into whatever will hold it) and "density, not matter" (a stock that is not wood still takes), none of it said; neither "remember" nor "forget" is written. It does not end on the Wayfarer. The third thread written for the deep reaches and the reaches' third home, beyond the Bounds' 200. A traveller's rumour names it from 150 sections walked out; the compass follows it from its first graft (banner WHATEVER WILL TAKE IT); its end leaves 80 marks (`THREAD_GIFTS.grafts`), no ability.
6. **The story budget** (Tim, 2026-11-05: "I don't want the game to feel overly filled with these stories, but I don't want it to be sparse either... Find a way to merge these stories into the whole Corridor without making it too many stories"). From story version 1 (src/threads.ts `STORY_BUDGET`), a crossing holds a thread piece with one fixed chance, 0.13, at every distance from 3 sections out to 1000 and on, without end: the first ten's roll as before, then one shared roll where it placed nothing, whose chance is what the budget leaves (`sharedRate`), choosing evenly among the later threads listed there (`sharedThreads`). 0.13 is the near-and-middle stretch (7 to 18 out) as it stood before wave 5, the most any stretch held while Tim played; wave 5 had taken it to 0.151. A crossing is pinned to its story version the first time its history is pinned (`storyVersion`, game.ts `pinDungeonLayout`): one generated, visited or pinned before the budget keeps version 0 and the waves' rolls, exactly as it was.
   - **Adding a thread from now on:** never a new wave. Give it `shared: { <next version>: [bands] }` (no `wave`), bump `STORY_BUDGET.version`, and add it here. It splits the slots of crossings not yet entered and adds none; crossings already pinned keep their pool. Never edit an existing `shared` key; a thread may list several bands whose tone fits.
   - **What is out past 1000:** the slots are there at the budget, but the stories that fill them are finite. Past 70 sections out the pool is the Second Surveyor and the Sleeper (first ten) and the Well-Digger, Tollkeeper, Weaver and Mirror (shared): 36 pieces. A player who reads them all on the way out finds no thread pieces at 1000. (Story version 9, 2026-11-28, adds the Midwife's Ribbons to the stretch from 71 walked to the far realms, whose pool this was.) (Story version 10, 2026-11-30, adds Biscuits for a Wake to the far realms' pool.) (Story version 11, 2026-12-03, adds the Bounds of Coldmere to the deep reaches' pool.) (Story version 12, 2026-12-04, adds the Swallows of Withy Fen to the far realms' pool.) (Story version 14, 2026-12-09, adds the Hiders of Pinfold Lane to the far realms' pool.) The next threads should be written for the deep and the far realms (a far-realm band beside `deep`, from `FAR_REALMS.start`), so that something is still unread there. Written as story version 2: item 7.
   - **Story version 2** (Tim, 2026-11-05: "trim the shared story rate to about 12%"; "Yes, you should write them for out past 1000"). Crossings first entered from then on hold a piece at 0.12 (`STORY_BUDGET.byVersion`; version 1 keeps 0.13, version 0 the waves). Three far threads join the shared roll past `FAR_REALMS.start` (band `beyond`, measured straight-line, as the far realms are). Out there each takes twice the share of each deep-band shared thread (`weight` 2, read only from version 2), so about 0.03 of every 0.05 shared slots go to them: the stories met past 1000 are mostly the ones written for it, in place of the generic draws, at no extra density.
   - **Story version 3** (Tim, 2026-11-06: "I'm sure we can have more stories... there's tons of room to find stories... the world is huge and I intended it to be massive"; the far stories should be the main stories past 1000, since they only exist there). The budget stays 0.12 (`byVersion[3]`). Two more far threads join the beyond slots (`shared: { 3: ["beyond"] }`), the three before them gain a version 3 key, and from version 3 every far thread takes weight 3 (`weight: { 2: 2, 3: 3 }`; a crossing reads the latest entry at or before its version). Past 1000 the shared slots (0.05 of every crossing) split 15 to 4 between the five far threads and the four deep-band shared threads: each far thread about 0.0079 a crossing, the far five together about 0.039 (0.79 of the shared slots, up from 0.60 at version 2), the first ten's deep pair keeping its 0.07. Crossings pinned at version 0, 1 or 2 keep exactly what they offered.
   - **Story version 4** (Tim, 2026-11-06). At version 3 the first ten's deep pair, the Second Surveyor and the Sleeper, still held their own 0.07 a crossing past 1000, about four times any one far thread; once a veteran had read those twelve pieces, the 0.07 showed nothing and the density actually met out there fell to about 0.05. From version 4 (`STORY_BUDGET.firstTenGivesWay`), past `FAR_REALMS.start` (straight line, as band `beyond` measures) the first ten's roll takes no slot: the shared roll is made at the whole budget (`sharedRate` is 0.12 there), among the same pool at the same weights (the five far threads at 3, the Well-Digger, Tollkeeper, Weaver and Mirror at 1). No thread needed a version 4 key: a pool holds every thread listed at or before the crossing's version. Measured at 1500 out (300,000 crossings): density 0.120 at both versions; at version 3 the far five take about 0.039 (each about 0.008) and the deep pair 0.070; at version 4 the far five take about 0.095 (each about 0.019), the four deep-band shared threads about 0.006 each, and no first-ten piece lies there. A version 3 crossing whose slot was shared keeps the same thread at version 4. Inside 1000 straight-line version 4 rolls exactly as version 3, so the Surveyor and the Sleeper are still found, and finished, on the way out. Crossings pinned at version 0 to 3 keep exactly what they offered.
   - **Story version 5** (2026-11-19). No thread changes and the budget stays 0.12. Version 5 only marks the crossings first entered from then on: they are the only ones that may hold the Second Wayfarer's footprints (item 9), and only where the budget placed no thread piece. Every thread roll reads its version through "at or after" or "the latest entry at or before", so version 5 rolls exactly as version 4 (tested over 96,000 crossings).
   - **Story version 6** (2026-11-21). The budget stays 0.12 (`byVersion[6]`). *The Washing at Sallowby* joins the shared roll of the middle and far bands (`shared: { 6: ["middle", "far"] }`, home south-east, 12 to 30 straight-line), the first thread added by this rule. Every crossing pinned at version 0 to 5 rolls exactly as it would with the thread never written (tested over 900,000 rolls, every older story and region version); at version 6 a crossing holds a piece exactly where version 5 would, outside those two bands the same piece, and inside them only the shared slots are re-split (a first-ten crossing keeps its thread). Measured over 360,000 crossings: density 0.120 at both versions in 7 to 18, 19 to 35 and 36 to 70 out; the Washing takes about 0.011 of every crossing from 7 to 35 and 0.006 from 36 to 70, about 0.028 at home against 0.007 away; a world holds 14 to 31 crossings with it out to 70 walked (20 seeds), against the six it needs.
     - *Followed by the compass* (src/thread-trails.ts; `THREAD_TRAILS` in threads.ts, which only the Washing lists). Reading the first bundle takes the thread up: the compass follows it (`{ kind: "quest", id: "thread:washing" }`), the banner says DOWNSTREAM, and the Journal's Leads list it with "Point compass here". The compass points at the nearest crossing not yet entered that holds the next bundle when first entered, found from hashes in a window of 40 sections round the last bundle's crossing (then round the middle of its home), kept in the save (`save.lore.trails`) and searched again only when a bundle is read or that crossing is entered without one; with none found it points at the home's nearest edge. Before it is begun, a traveller's rumour can name it and its home ("Washing turns up in the crossings south-east of the Refuge, 12 to 30 sections out..."), in Classic and Exploration alike. A chain of all six pointed crossings completed on 37 of 40 sampled journeys; the rest finish by the home's edge and ordinary wandering.
     - *Its end* writes the Journal (`thread:washing:end`) and the Reciter's Tome as every thread does, and leaves `THREAD_GIFTS.washing`, 40 marks, once (`save.lore.threadGifts`).
   - **Story version 7** (2026-11-25, every offered goal can be completed). No thread changes, no new writing, and the budget stays 0.12 (`byVersion[7]`); every roll reads exactly as version 6. It marks the crossings first entered from then on, the only ones where a begun thread's next piece may be certain (`THREAD_CERTAIN`): once a thread that pays something on the journey (an ability, a passive or a gift) is begun, at most five eligible crossings in a row (its band or a band it shares, first entered after it was begun) go without its next piece, and the sixth holds it in place of whatever it would have held, so a crossing still holds at most one piece. Counted with the journey's own frame, many worlds held fewer crossings with a rewarded thread than its six pieces (one Lamplighter crossing in the whole world on one seed); now every begun paying thread can be read to its end. Crossings pinned at version 0 to 6 never take part.
   - **Story version 8** (2026-11-26, the daily narrative pass). The budget stays 0.12 (`byVersion[8]`). *The Turves of Scarrow Moss* joins the shared roll of the far band only (`shared: { 8: ["far"] }`, 19 to 70 walked; home north-west, 22 to 48 straight-line, kept to 48 so every section of the home, even on the diagonal, lies inside the band). It is kept out of the deep band on purpose, so nothing past 70 out, or past 1000, changes. Every crossing pinned at version 0 to 7 rolls exactly as it would with the thread never written (tested over 650,000 rolls, every older story and region version); at version 8 a crossing holds a piece exactly where version 7 would, outside the far band the same piece, and inside it only the shared slots are re-split (a first-ten crossing keeps its thread). Density 0.120 at both versions in every stretch measured. It pays a gift, so story version 7's certainty (`THREAD_CERTAIN`) covers it once begun. It is listed in `THREAD_TRAILS` (the compass follows it from its first turf, as the Washing) and has a traveller's rumour until then ("Somebody's been leaving cut peat in the crossings north-west of the Refuge..."). Walked from rumour to gift on 24 worlds in both modes: 117 of 120 turves lay in the crossing the compass pointed at, and the other 3 were found by wandering the home; never past 70 walked.
   - **Story version 9** (2026-11-28, the daily narrative pass). The budget stays 0.12 (`byVersion[9]`). *The Midwife's Ribbons* joins the shared roll of a new band, `reaches` (`THREAD_BANDS.reaches`, 71 sections walked to `FAR_REALMS.start - 1`: never inside the far band, and never in the far realms, since 1000 straight-line is at least 1000 walked), with `shared: { 9: ["reaches"] }`; home south-west, 72 to 110 straight-line, so every section of the home lies past 70 walked. Every crossing pinned at version 0 to 8 rolls exactly as it would with the thread never written (tested over 640,000 rolls, every older story and region version); at version 9 a crossing holds a piece exactly where version 8 would, outside the deep reaches the same piece, and inside them only the shared slots are re-split (a first-ten crossing keeps its Second Surveyor or Sleeper). Density 0.120 at both versions in every stretch measured (3 to 6 out through 990 to 1010). Measured share: about 0.030 a crossing at home, 0.008 elsewhere in the reaches. It pays a gift, so story version 7's certainty (`THREAD_CERTAIN`) covers it once begun. Walked from rumour to gift on 16 worlds in both modes: all 80 later ribbons lay in the crossing the compass pointed at, each within 23 sections of the last, 72 to 167 walked. Its rumour carries `from: 50` (leads.ts): told only by someone standing 50 or more sections walked out.
   - **Story version 10** (2026-11-30, the daily narrative pass). The budget stays 0.12 (`byVersion[10]`). *Biscuits for a Wake* (item 7) joins the shared roll of the far realms (`shared: { 10: ["beyond"] }`, past 1000 straight-line) at the far threads' weight (`weight: { 10: 3 }`), and is the first far thread with a home: east, 1000 to 1100 straight-line (lore.ts `ARCANA_REGIONS.sets.biscuits`), so the Journal can say where, a traveller can name it and the compass can follow it. It still lies anywhere past 1000, at about the share of any far thread. Every crossing pinned at version 0 to 9 rolls exactly as it would with the thread never written (tested over 630,000 rolls, every older story and region version); at version 10 a crossing holds a piece exactly where version 9 would, inside 1000 straight-line the same piece, and past it only the shared slots are re-split. Density 0.120 at both versions in every stretch measured, 3 to 6 out through 1450 to 1500. It pays a gift, so story version 7's certainty (`THREAD_CERTAIN`) covers it once begun. Listed in `THREAD_TRAILS` (banner SITTING UP); its rumour carries `from: 500`, told only by someone standing 500 or more sections walked out.
   - **Story version 11** (2026-12-03, the daily narrative pass). The budget stays 0.12 (`byVersion[11]`). *The Bounds of Coldmere* (item 5) joins the shared roll of the deep reaches (`shared: { 11: ["reaches"] }`, 71 sections walked to `FAR_REALMS.start - 1`) at the ordinary weight, 1; home south-east, 140 to 200 straight-line (lore.ts `ARCANA_REGIONS.sets.bounds`), so every section of the home, even on the diagonal (283 walked), lies in the band, and no other set's home overlaps it. Why there: past 110 out and short of 1000 no set had a home at all, the south-east had none past the Washing's 30, and the reaches' pool held one thread written for it (the Ribbons) beside the deep band's generic draws. Every crossing pinned at version 0 to 10 rolls exactly as it would with the thread never written (tested over 690,000 rolls, every older story and region version, and through `threadHeld` on a journey's own version 10 crossings); at version 11 a crossing holds a piece exactly where version 10 would, outside the deep reaches the same piece, and inside them only the shared slots are re-split (a first-ten crossing keeps its Second Surveyor or Sleeper). Density 0.120 at both versions in every stretch measured, 3 to 6 out through 1450 to 1500. It pays a gift, so story version 7's certainty (`THREAD_CERTAIN`) covers it once begun. Listed in `THREAD_TRAILS` (banner BEATING THE BOUNDS); its rumour carries `from: 100`, told only by someone standing 100 or more sections walked out (tests/thread-bounds.test.ts). (Verified 2026-12-04, and the source note made exact: every roll holds as written, and the unchanged ground also includes the corners walked 1000 or more yet inside 1000 straight-line, band `deep`. The one thing the rolls do not cover is story version 7's certainty: its band test, `threadEligible`, reads a thread's own band at any version from 7, so once the Bounds are begun a crossing in the reaches pinned at version 7 to 10 but never yet dressed may hold the certain next stone, as the Ribbons' may since version 9; no crossing already dressed changes.)
   - **Story version 12** (2026-12-04, the daily narrative pass). The budget stays 0.12 (`byVersion[12]`). *The Swallows of Withy Fen* (item 7) joins the shared roll of the far realms (`shared: { 12: ["beyond"] }`, past 1000 straight-line) at the far threads' weight (`weight: { 12: 3 }`), and is the second far thread with a home, south, 1000 to 1100 straight-line (lore.ts `ARCANA_REGIONS.sets.swallows`), a quarter turn from the Biscuits' east, which it touches only along the south-east diagonal (both sectors include their edge, as every pair of neighbouring homes does). Why this: the bible asks for the next threads to be written for the far realms, the deep reaches had just had two (versions 9 and 11) and the far realms one with a home (version 10), and past 1000 a veteran meets only the Biscuits by lead. Every crossing pinned at version 0 to 11 rolls exactly as it would with the thread never written (tested over 750,000 rolls, every older story and region version, and through `threadHeld` on a journey's own version 10 and 11 crossings); at version 12 a crossing holds a piece exactly where version 11 would, inside 1000 straight-line the same piece, and past it only the shared slots are re-split. Density 0.120 at both versions in every stretch measured, 3 to 6 out through 1450 to 1500. Measured: about 0.064 a crossing at home, about 0.014 elsewhere past 1000, the same as each homeless far thread. It pays a gift, so story version 7's certainty covers it once begun (and, as for every homed thread, a far crossing pinned at 7 to 11 but never yet dressed may hold its certain next ring). Listed in `THREAD_TRAILS` (banner WHERE THEY WINTER); its rumour carries `from: 500`, as the Biscuits' does (tests/thread-swallows.test.ts).
   - **Story version 13** (2026-12-06, the daily narrative pass). The budget stays 0.12 (`byVersion[13]`). *The Grafts of Orley Bottom* (item 5) joins the shared roll of the deep reaches (`shared: { 13: ["reaches"] }`, 71 sections walked to `FAR_REALMS.start - 1`) at the ordinary weight, 1, beside the Ribbons and the Bounds; home north-east, 220 to 300 straight-line (lore.ts `ARCANA_REGIONS.sets.grafts`), so every section of the home, even on the diagonal (425 walked), lies in the band, and no other set's home overlaps it. Why there: the reaches are the widest stretch of the map and held two homes (south-west to 110, south-east to 200), the north-east had none past the Surveyor's 45, and the far realms had just had a thread (version 12). Every crossing pinned at version 0 to 12 rolls exactly as it would with the thread never written (tested over 819,000 rolls, every older story and region version, and through `threadHeld` on a journey's own version 11 and 12 crossings); at version 13 a crossing holds a piece exactly where version 12 would, outside the deep reaches the same piece, and inside them only the shared slots are re-split. Density 0.120 at both versions in every stretch measured, 3 to 6 out through 1450 to 1500. Measured: about 0.029 a crossing at home, about 0.0075 elsewhere in the reaches. It pays a gift, so story version 7's certainty covers it once begun (and, as for every homed thread, a crossing of the reaches pinned at 7 to 12 but never yet dressed may hold its certain next graft). Listed in `THREAD_TRAILS` (banner WHATEVER WILL TAKE IT); its rumour carries `from: 150` (tests/thread-grafts.test.ts).
   - **Story version 14** (2026-12-09, the daily narrative pass). The budget stays 0.12 (`byVersion[14]`). *The Hiders of Pinfold Lane* (item 7) joins the shared roll of the far realms (`shared: { 14: ["beyond"] }`, past 1000 straight-line) at the far threads' weight (`weight: { 14: 3 }`), and is the third far thread with a home, west, 1000 to 1100 straight-line (lore.ts `ARCANA_REGIONS.sets.hiders`), a quarter turn from the Swallows' south, which it touches only along the south-west diagonal; it does not touch the Biscuits' east. Why this: the versions alternate between the reaches and the far realms (12 far, 13 the reaches), and the far realms' homes were east and south only. Every crossing pinned at version 0 to 13 rolls exactly as it would with the thread never written (tested over every older story and region version, and through `threadHeld` on a journey's own version 12 and 13 crossings); at version 14 a crossing holds a piece exactly where version 13 would, inside 1000 straight-line the same piece, and past it only the shared slots are re-split. Density 0.120 at both versions in every stretch measured, 3 to 6 out through 1450 to 1500. Measured: about 0.061 a crossing at home, about 0.013 elsewhere past 1000, the same as each homeless far thread. It pays a passive, so story version 7's certainty covers it once begun. Kept light (Tim, 2026-12-09): four pieces, and no `THREAD_TRAILS` entry and no rumour, so no compass, banner or lead; it is met by wandering (tests/thread-hiders.test.ts).
   - The Seven Bells, the Surveyor's Chain, the Torn Pages and the margins keep their own rolls (bells and chain 0.14 a crossing at any distance until all are found; pages 0.06 to 0.12 by depth until each Reading's is found; margins 0.2 everywhere). They are not part of the budget. From region version 1 the bells and the chain lie mostly in their homes (item 8).
7. **The far threads** (story version 2, 2026-11-05, story version 3, 2026-11-06, story version 10, 2026-11-30, and story version 12, 2026-12-04; band `beyond`, shares only `beyond`). Written for the far realms of far-realms.ts. They lie in any crossing past 1000 straight-line, not only in the realm each is written for, as the Wayfarer meets things blown far from where they began. From story version 4 they share the whole of the budget there with the deep-band shared threads (the first ten give way past 1000; item 6), at weight 3 each, about 0.019 a crossing apiece.
   - *The Tall Child's Slates* (the Giants' Reach and the Tall Country): door-sized slates on which a girl of the Tall Country teaches herself to read from a human primer no bigger than her thumbnail (*Hanna Brisk, her book*), blown a thousand sections out; CUP, HOUSE, DOOR, BREAD; the ground under her letters goes hard, and the last slate is her own name, at the height a child kneels. Section 1's "made of what is read", as firm ground.
   - *The Spore Prints* (the great mushrooms): an old schoolmistress takes spore prints from the great caps, which grow on what has been let go of; each print is the last shape of a forgotten thing (a staircase, a cart wheel, a dog, a table laid for four), and a cap sinks into the ground once its print is taken; she knows none of them and only sees each once, on its way out, until the last print is her own school at Pell's Ford.
   - *The Ink-Clerk's Blotters* (the Ink Wastes): a clerk with a shaking hand copies deeds in the warm black ink of the Wastes, which dries only when the page is read aloud and runs home into the ground when it is not; when his voice goes, the black things of the Wastes come to his door and learn to listen in his place. Section 1's "the Corridor keeps what is read", and a seam in what the far creatures are.
   - *The Enumerator's Count* (story version 3; the Crystal Civilisation; relic: a census sheet under a violet crystal chip): Tobias Rell, enumerator for Wendmere, took its count every ten years for fifty years, four hundred and twelve down to nine; told the count must still be taken, he walks out until there is someone to count and takes a census of the crystal streets. The crystals have no names, households or work but keeping still; they push back the pencil and answer with things someone once thought clearly enough to set (a river he never saw; his own kitchen at Wendmere with the kettle on, shown inside a Crystal Strider's geode). A young crystal begins to think in his ruled columns, and the last sheet, cut in a hand finer than his, counts him: household 212, occupation counting. Section 1's "density, not matter": what is thought clearly enough sets hard, and what is set that clearly does not wear away.
   - *The Tinker's Tags* (story version 3; the Storm Halls; relic: a stamped copper repair tag on a wire loop): a tinker of Saltry, ANYTHING MENDED on the board for thirty-one years, shuts the shop when nobody brings him anything and walks out until he hears something broken. In the Storm Halls he mends a Stormling's coil and a Spark Hauler's knee, learns that nobody made them (they were needed long enough), hears the cloudless thunder stop whenever a coil falls quiet and every head turns to it, and goes over a Coil Warden with the lamp though nothing is wrong with it. There is no tag numbered 6; tag 7 is burnt into the copper by the robots themselves, mended by "Anything Mended", at his bench with the stool still warm. Section 1's "tools are ideas given a handle", one step on: machines that are ideas needed long enough to stand up, and mending as attention.
   - *Biscuits for a Wake* (story version 10, 2026-11-30, the daily narrative pass; the Hollow Kin's country, where the people do not blink; relic: a funeral biscuit wrapped in white paper and sealed with black wax; the first far thread with a home, east, 1000 to 1100 straight-line): six wake papers for Jos Pellow, slater, of Harrow End, written in a careful hand that copied every letter from somewhere and sealed with a thumb that leaves no lines. He whistled on roofs; he fell from the chapel roof at forty and went up ladders anyway; he married Bett Coyle late. The papers arrive smaller as his widow, at home, lets him go slowly and kindly (a blue cup with a chip in the lip, a dog called Fly, the smell of slate after rain), and the people out there sit up with each piece, because "we do not shut our eyes at a wake". Then Bett comes too, all at once, "the way they come when there is nobody left at home to let them go slowly", and they bake for two. The last paper, with a slate nail in the wax: nobody at Harrow End says either name now; there is nobody at Harrow End; they say the names in the mornings, before the hearths are lit, and have nearly learned his whistling, which was never a tune. Section 1's "made of what is read and remembered" and the river's eddies (2026-11-07: what has passed collects elsewhere), and a seam in what the Hollow Kin are and why they live like people, none of it said. It does not end on the Wayfarer. A traveller 500 or more sections out may name it ("Funeral biscuits in the crossings east of the Refuge, 1000 to 1100 sections out... Nobody can say whose funeral."); the compass follows it from its first paper (banner SITTING UP); its end leaves 100 marks (`THREAD_GIFTS.biscuits`), no ability.
   - *The Swallows of Withy Fen* (story version 12, 2026-12-04, the daily narrative pass; written for where the swallows go; relic: an aluminium bird ring, 4471, INFORM WITHY FEN, with a leaf of a ringing book folded round it; the second far thread with a home, south, 1000 to 1100 straight-line): Edie Mossop rings the swallows of Hale's barn at Withy Fen for fifty years, and one hen above all, 4471, on the third beam. The Hales go to the town, the fen is drained, the cows are sold and there are hardly flies enough for a wren, and still 4471 comes back fat in April, from wherever she winters. The barn comes down in March for its stone; in April 4471 builds on the third beam all the same, eleven feet up on nothing, and Edie rings the young from a ladder set against nothing, and it holds her too ("I have told nobody"). At twelve summers, which nobody would believe, 4471 comes with nineteen birds; Edie, too old for the ladder, sits in the grass under where the barn was, and they come down beside her: "They know the barn by me, I think, and I know it by them, and between us it stays up." The last ring lies a thousand sections out, under the whitewashed beam itself, standing eleven feet up on nothing with swallows going in and out of its nests: 4471, worn nearly smooth, and the book's last leaf ("I have the feeling they mean to take the beam. Let them."). The ending: the key to the barn still hangs on its nail by her door, in case anybody wants it. Section 1's "made of what is read and remembered" (a place is kept up by those who still come back to it) and "density, not matter" (a beam on nothing holds a ladder), none of it said; neither "remember" nor "forget" is written. It does not end on the Wayfarer. A traveller 500 or more sections out may name it ("Rings off swallows' legs in the crossings south of the Refuge, 1000 to 1100 sections out... Nobody can say what they find to eat."); the compass follows it from its first ring (banner WHERE THEY WINTER); its end leaves 100 marks (`THREAD_GIFTS.swallows`), no ability.
   - *The Hiders of Pinfold Lane* (story version 14, 2026-12-09, the daily narrative pass; relic: a stub of white chalk worn to a thumb's length, by a chalk ring and an arrow; the third far thread with a home, west, 1000 to 1100 straight-line; kept light at Tim's direction, exploration and randomness first: four marks, a short ending, no compass trail, no rumour, no lead): one dry summer Kit Arnott of Pinfold Lane, Hatherby, was it. She counted a hundred at the pump and opened her eyes on an empty lane: they had all been called in, and nobody told her. Seventy years on she goes out to finish the game, ringing each hiding place in chalk: FOUND ROSE AND MAY CORDER in a coal-hole under a step with no house above it, so long hidden she can see the brick through May's pinafore, who thought it rude to come out before she had finished; one very wide ring, FOUND and no name, for all those out here nobody ever came for, the last of them something very big under a hill, holding its breath, which lets it go when she lays her hand on the turf; and last, at a lone village pump with its arrow pointing at itself, FOUND DANNY RUDGE, behind her the whole time in the one place nobody looks: "You took your time, Kit. Your turn." The ending: now it is her turn, and she knew a good place. "It would only be fair to look." Section 1's "made of what is read and remembered" (those nobody came for are still where they hid) and "density, not matter" (hidden long enough, you thin to the wall behind you), none of it said; neither "remember" nor "forget" is written. It does not end on the Wayfarer, though the last line hands the game to the player. It is met only by wandering the far realms (likelier in its home); once begun, story version 7's certainty brings each next mark within a few far crossings. Its end opens an Arcana passive, **Found You** (item 8), and leaves no marks.

8. **Homes: the arcana by region** (2026-11-11; Tim: "if you want to do the bell quest, go to the south-west quadrant, roughly 25 to 50 tiles out"; the Journal should show "5 of 6 bells found" and where the rest likely are; "don't make it so restrictive the map feels less free"). Each set told across crossings has a home in src/lore.ts `ARCANA_REGIONS`: a compass sector around the Refuge (90 degrees centred on its heading; a diagonal is a quadrant, a cardinal point is exactly the Reading quarter) and a stretch of distance, measured straight-line from the Refuge (Tim, 2026-11-11: rings around 0,0, the sectors of a ring holding different sets; the story bands, the Readings and the Torn Pages keep sections walked). Live from 2026-11-11. Nothing is fenced: a set is likelier at home and still turns up elsewhere.
   - **Before the regions** (region version 0, every crossing entered so far): bells 0.14 a crossing anywhere from 3 sections out (any direction); the Surveyor's links 0.14 anywhere from 8 straight-line; a thread by its distance band only, no direction (item 6); the Torn Pages already regional, each Reading's page in that Reading; margins 0.2 everywhere, of the crossing's Reading; Ilse 0.045 on wild overworld sections from 3 out.
   - **Region version 1** (pinned the first time a crossing's history is pinned, `regionVersion`, game.ts pinDungeonLayout; a crossing generated, visited or pinned before keeps version 0 and exactly what it offered). The bells and the chain keep their seeded roll, made against a home rate of 0.2 (every crossing at home that held one still does) and a stray rate of 0.02 elsewhere. A thread keeps its band and the story budget: exactly the same crossings hold a piece at the same density; the pick of which thread weighs one at home 8 times (`homeWeight`), so a thread is about 2.4 to 6 times likelier at home than elsewhere in its band (measured over 400,000 crossings out to 150, homes straight-line). The far threads of story versions 2 and 3 have no home (the far realms are their region; Biscuits for a Wake, story version 10, is the first with one); the Torn Pages, margins and Ilse are unchanged.
   - **The homes:** the Seven Bells south-west, 25 to 50 out; the Surveyor's Chain north-east, 18 to 45 (the line his statue stands on); the Lamplighter's Round south, 3 to 18; Letters Not Sent west, 3 to 12; the Ferryman's Fares north, 7 to 18 (the Ferry Reaches); the Choir of Stones east, 19 to 35 (the Autumn Galleries); the Clockmaker's Hours north, 19 to 35 (the Long Table); Seeds for an Orchard west, 19 to 35 (the Ash Orchards); the Moth Saint east, 36 to 70; the Drowned Library south, 36 to 70; the Second Surveyor north, 36 to 150; What the Sleeper Dreams west, 36 to 150; the Beekeeper's Jars east, 3 to 18 (the Clear Country's fields); the Toolmaker's Handles west, 7 to 24 (the Whetstone Hills); the Tollkeeper's Keys south, 19 to 40 (the Low Rooms); the Well-Digger's Rope north, 36 to 80; the Weaver's Cloth west, 36 to 80; the Mirror That Remembers east, 36 to 80; the Washing at Sallowby south-east, 12 to 30 (2026-11-21, a new set's home, so no home moved); the Turves of Scarrow Moss north-west, 22 to 48 (2026-11-26, a new set's home, the first in the north-west); the Midwife's Ribbons south-west, 72 to 110 (2026-11-28, a new set's home, beyond the Seven Bells' quarter); Biscuits for a Wake east, 1000 to 1100 (2026-11-30, a new set's home, the first in the far realms); the Bounds of Coldmere south-east, 140 to 200 (2026-12-03, a new set's home, the first between the Ribbons' 110 and the far realms); the Swallows of Withy Fen south, 1000 to 1100 (2026-12-04, a new set's home, the second in the far realms); the Grafts of Orley Bottom north-east, 220 to 300 (2026-12-06, a new set's home, the reaches' third, the first north-east past the Surveyor's 45); the Hiders of Pinfold Lane west, 1000 to 1100 (2026-12-09, a new set's home, the third in the far realms).
   - **The Journal's Arcana** names each set's count with its unit ("5 of 7 bells rung") and, once the regions are live, "the rest most likely lie south-west of the Refuge, 25 to 50 sections out", and "you are in that region now" when you are. The Torn Pages name each missing Reading already heard, with its region, and count the rest.
   - **Adding a set from now on:** give it a home here. Never edit a home once the regions are live; a changed home is a new region version.
   - **Completion rewards** (2026-11-11). Tim: use what already exists, "don't invent lots of new passives"; the Seven Bells give a bell toll and the Lamplighter's Round a bigger light radius. Of tying the other sets to things now given freely (slot C, spells, awakening, capstones): "leave them as free for now, we can come back to this later." So nothing is locked anywhere. src/lore.ts `ARCANA_UNLOCKS` holds the two passives, earned on every journey (one from before included) by finishing their set; the Arcana card says what completing it opens. (2026-12-09: Tim asked that the Hiders of Pinfold Lane's end open a new passive, found no other way; it is the third, below.)
     - *The Seven Bells*: **Bell Toll**: a heavy blow tolls, and every foe near it reels.
     - *The Lamplighter's Round*: **Lamplighter's Light**: any light you see by reaches farther (the labyrinths' sight; a lantern may read it).
     - *The Cairn Keeper* (the first quest, a story starter only): Maud Fennick keeps the cairn at Ember Refuge's west edge, where Abel Corwin drove his first peg. Speak with her and the first crossing you enter holds the chain's first link; her next words say which way the rest went. She unlocks nothing.
     - `ARCANA_REWARDS` (threads.ts) stays as a general hook, empty.
     - *The Washing at Sallowby* (2026-11-21): no ability (every route-d ability of docs/progression-design.md section 3 already has its carrier), so its end leaves 40 marks on the post (threads.ts `THREAD_GIFTS`), once.
     - *The Turves of Scarrow Moss* (2026-11-26): no ability, for the same reason; its end leaves 40 marks (`THREAD_GIFTS.turves`), the Washing's gift, once.
     - *The Midwife's Ribbons* (2026-11-28): no ability, for the same reason; its end leaves 60 marks (`THREAD_GIFTS.ribbons`), once: a little more than the nearer threads' 40, as it lies 71 or more sections out.
     - *Biscuits for a Wake* (2026-11-30): no ability, for the same reason; its end leaves 100 marks (`THREAD_GIFTS.biscuits`), once, "for coming": more than the Ribbons' 60, as it lies a thousand sections out.
     - *The Bounds of Coldmere* (2026-12-03): no ability, for the same reason; its end leaves 70 marks (`THREAD_GIFTS.bounds`), once, the bounds pennies in a jar under the last stone: a little more than the Ribbons' 60, as its home lies 140 or more sections out.
     - *The Swallows of Withy Fen* (2026-12-04): no ability, for the same reason; its end leaves 100 marks (`THREAD_GIFTS.swallows`), once, in the tin she kept the rings in: the Biscuits' gift, as it too lies a thousand sections out.
     - *The Grafts of Orley Bottom* (2026-12-06): no ability, for the same reason; its end leaves 80 marks (`THREAD_GIFTS.grafts`), once, wrapped in bast at the foot of the last tree: a little more than the Bounds' 70, as its home lies 220 or more sections out.
     - *The Hiders of Pinfold Lane* (2026-12-09): **Found You**: the first blow you land on each foe deals 40% more (`ARCANA_PASSIVES["found-you"].bonus`, 0.4), once a foe, melee, a tool shot or a spell alike; not a blow sent back. Opened only by finishing the thread, in either mode, once; the Journal and the notice say "Kit Arnott's chalk is yours. Your turn to look." No marks.

9. **The Second Wayfarer** (2026-11-19; section 4, recurring character 4: "someone dressed as you, always a section ahead... their footprints sometimes appear in dungeons. Never met until very late, if ever"). A trail across one crossing and six sections of the overworld, followed with the compass. Its numbers are in src/second-wayfarer.ts `SECOND_WAYFARER`.
   - *The footprints:* these lie in crossings first entered at story version 5 or later (item 6), 12 or more sections walked out, where no thread piece lies, at 0.04 by seed, until the trail is begun. They have the same tread as your boots and go in ahead of you. Where they end, a section is scratched on the wall, and under it: "Tell them I am not who they think." Reading them begins the quest. The compass follows it, as accepting a quest does, and it is listed under Active quests and in the compass menu.
   - *Six sightings:* each is 3 to 6 sections farther on, near straight out from the Refuge. It is worked out once from the seed and kept in the save, so it never moves. Coming into the section, you see someone dressed as you far off at its edge: walking away; bowed to by a traveller who looks at you as if counting twice; with a pack heavier than yours; eating, mask pushed up, gone when you look; given something by a child; and at the last only smoke. Where they stood they left something, with a note naming the next section. These are a banked fire with half a honey cake ("for the one in the mask who carried her husband out. That was not me"), a child's blue ribbon "for the hound", a page of a lamp-oil ledger that turns into a list of thanks ("None of it mine"), a water skin ("They think I'm you. It's the suit... It is a strange thing, to be thanked for a life. I have started keeping it for you"), a worn glove (bread she was told she had "paid for already, in the deep crossings"; and, since 2026-11-19, bare footprints round her fire some mornings, "set down too far apart", that she took for yours until she saw you wear boots), and at the last her (below). The fifth sighting, since 2026-11-19, ends with her looking back past you, at the way you came. A section with no open ground (open sea) passes its sighting on arrival: the footprints go down to the water, and someone in your suit is rowing away.
   - *The last stop* (Tim, 2026-11-19; replaces release 1024's "she went home barefoot"). She is lying in the grass, very still, laid out by someone who did not quite know how: her fingers are laced the wrong way, like a thing copied from a picture. Beside her is the folded suit with the mask on it and the bundle of gifts (a drawing, a one-eared wooden horse, a pressed flower, a button, a lock of grey hair), and under it her own last note, written before: she was going home to Larrow Ford to sell lamp oil under her own name, signed Wenna Callow. On a stone at her head is other writing, in blood: large, square, pressed hard, built from short separate strokes, shaking and uneven and almost beautiful, as if whoever made it had copied the shapes without knowing they were letters or what a finger was for. It says NO ONE IS AHEAD OF YOU NOW. Bare footprints, too far apart, go back the way you came. Keep it restrained: no wound, nothing described beyond stillness. Never say what wrote it; it is not the Elder Wanderers, the Listener or any named thing, and its hand is not fractal. If the last sighting is passed at sea, she lies in a drifting boat with the same words on its side. The object is named "Someone lying still", then "Wenna Callow" once read.
   - *The ending* (Journal, banner, Arcana and Tome): she bought the suit second-hand, everyone she met thanked her for what you had done, nobody looked past the mask, and she carried their thanks a section ahead of you and set it down. She meant to go home under her own name; something walked the last sections behind her, nearer than you were. The closing line is the note's: "NO ONE IS AHEAD OF YOU NOW" (Tim, 2026-11-19; release 1024 closed on "Nobody is ahead of you now", and a Journal entry already written with it is kept as it was). Section 1 is shown and never stated: the Wayfarer is unread, so the Corridor's gratitude goes to whoever is nearest in the same clothes, and so, it seems, does whatever follows the Wayfarer. The gratitude half and the dread half of the undercurrent meet here, and neither is named.

The existing deep-dungeon story packages (the scorched echoes and memorials) get Glimpses instead of ticker lines. The summit stones' and grotto ruins' lore text, which is written but never shown, becomes touch-to-read.

---

## 7. What gets built, in order

Each step is one release, built and previewed for Tim before publishing.

1. **Regions and voices** (release 191):
   - regions with place names;
   - regional voice pools;
   - no repeated lines;
   - the joke lines retired;
   - "What the Corridor Remembers" with per-region fragment counts;
   - readable lore on stones and ruins.
2. **The Glimpse engine** and three first-person Glimpses for Tim to judge (release 193): the Wagon at Dusk, the Lantern, Faceted (compound eyes) and the Rule. They are drawn in Canvas 2D; WebGL is added when the sphere, crystal and gas Glimpses need it.
3. **More Glimpses**, with touch, entry and chance triggers. Glimpse fragments start counting, and no Glimpse is seen more than a few times.
4. **The Far Sleep made strange.** Dreamlands landscapes and dungeons for the far regions (landscapes built in release 305; dream dungeons, Sleeper's Hall, in release 351):
   - a new landscape generation version, used only for sections not yet explored;
   - existing journeys never regenerate.
5. **Gilgamesh** (Tim confirmed this is the legend he meant, so the Yoga Vasistha is set aside). The Glimpse "The Plant at the Bottom" is built (release 219). Still to do: the recited voice, taken from R. Campbell Thompson (1928) or Jastrow and Clay (1920) once a public-domain source text is reachable.
6. **Ilse, the Seven Bells, margins in crossings** (Ilse built in release 415; the Seven Bells in release 431; margins in release 455), then ongoing: new Glimpses every pass, the Surveyor and the Torn Pages. The Surveyor's Chain, part one (the twelve links and Corwin's notes), was built in release 505; part two (the last map, the chain on the Atlas, and his statue at the edge of the Far Sleep) in release 551. The Torn Pages were built in release 595 (src/torn-pages.ts). The Second Wayfarer (section 4, character 4; section 6, item 9) is built, unreleased: footprints in a new crossing, then six sightings on the overworld, followed by the compass. The Wayfarer as the thing the Corridor fears (section 1; Tim, 2026-11-15) is built, unreleased: hushed voices, the Glimpse The Shutter and a few cowering lesser creatures, on new ground only (src/lore.ts `WAYFARER_DREAD`). The Washing at Sallowby (section 6, item 5; story version 6) is built, unreleased: the first thread added to the shared budget since it began, and the first thread the compass can follow. The Turves of Scarrow Moss (section 6, item 5; story version 8) is built, unreleased: the second, in the far band, home north-west. The Midwife's Ribbons (section 6, item 5; story version 9) is built as release 1098: the third, and the first written for the deep reaches between the far band and the far realms, home south-west. Biscuits for a Wake (section 6, item 7; story version 10) is built, unreleased: the fourth thread added to the shared budget, the first far-realm thread since story version 3, written for the Hollow Kin's country (the one far realm without a thread), and the first far thread with a home (east, 1000 to 1100), so it is the first story past 1000 that the Journal, a rumour and the compass can lead to. The Bounds of Coldmere (section 6, item 5; story version 11) is built, unreleased: the fifth thread added to the shared budget, the second written for the deep reaches, home south-east 140 to 200 out (the first home between the Ribbons' 110 and the far realms), reachable through the Journal, a traveller's rumour (from 100 sections walked) and the compass. The Swallows of Withy Fen (section 6, item 7; story version 12) is built, unreleased: the sixth thread added to the shared budget, the second far thread with a home (south, 1000 to 1100), reachable through the Journal, a traveller's rumour (from 500 sections walked) and the compass. The Grafts of Orley Bottom (section 6, item 5; story version 13) is built, unreleased: the seventh thread added to the shared budget, the third written for the deep reaches, home north-east 220 to 300 out, reachable through the Journal, a traveller's rumour (from 150 sections walked) and the compass. The Hiders of Pinfold Lane (section 6, item 7; story version 14) is built, unreleased: the eighth thread added to the shared budget, the third far thread with a home (west, 1000 to 1100), kept light (four marks, found only by wandering, no compass, rumour or lead); its end opens the passive Found You, the first passive since release 886 earned only from a quest. The Watcher's arc (section 9) has begun: its step 1, scenes for the six beats the game already had and the Watcher tab in the Journal, is built, unreleased; it weaves the Seven Bells, the Surveyor's Chain, the Torn Pages and the Second Wayfarer into the spine without changing a crossing.

**Save:** one additive block, `save.lore`, holding:
- the heard lines (compact ids);
- fragments per region;
- witnessed Glimpses with their counts;
- thread progress.

It is normalised in `freshSave` and `migrateSave` at schema 14.

**Sources:** every quoted passage comes from public-domain editions (Maude, Garnett, Martin, Project Gutenberg and, if added, Mitra). Everything else, including Ilse, the Surveyor, the Bells and the Glimpses, is original writing for the game.

---

## 8. Content stages, and abilities found through quests

Tim's naming convention for this bible and the field guide (2026-10-29, renumbered 2026-11-19). It is not the in-game creature stages S1/S2 that the Listener opens.

- **Stage 1**: the base game, with the first creatures, monsters and world beasts.
- **Stage 2**: everything up to release 573 (2026-10-29, PR #270): the passives and secondary passives, the Transit Lattice and its field passives and tool forms, the extra weapons and brawler gear, and the newer bosses.
- **Stage 3**: everything after Stage 2 up to the start of the Pentagon work, releases 575-726 (2026-10-29 to 2026-11-03, PRs #271-#374). It includes the great trees and the glider, skyways and the Skylands' modes, the Deep, the Stalker, Great Keeps, ruined arcologies, great buildings, compounds, labyrinths and Great Castles, the Briar Stag, Ashen Moth and both dragons, the far realms and world-beast domains past 1000, and new regions (firelands, moonlands, pillar lands, fog moors, jungle and others).
- **Stage 4**: everything from the start of the Pentagon work to now, from release 727 (2026-11-04, PR #375, the first Pentagon) on. It includes the Pentagon and the Stillworks, adventure Pentagons, Upwells, seed realms and the Askew, travel seeds, Abyssal Seeds and seed hunts, the Deep's lairs, the new far regions (Terrace Springs, the Reckoning Fields, Rimeglaciers, the Lunar Wastes, the Marrowworks, the Magma Rivers), the Gaunt, adventure creatures, haunts, the dinosaurs and the Earth Apatosaurus, Tesseract glyphs, the Quandrix Staff, Fourfold Daggers, Carbine and Aether Orrery, weapon arts and awakened moves, Imbue Weapon and Essence Walk, the on-hit and charge passives (Tempo, Shatterpoint, Rapid Reload, Power Aegis, the five Constellation extras), the new Echoes, mounts and the Triceratops hatchling, refinement, and Close View.

The earlier wording "Stage 3 = vertical traversal" is superseded: each vertical-traversal feature belongs to Stage 3 or Stage 4 by when it was built. The release boundaries and how they were found are in the field guide (Content stages). The Stage 4 inventory is `docs/stage-4-inventory.md`.

Quests as the way abilities are earned (Tim, 2026-11-19; a future direction, not a design). Tim wants to go back over Stage 4's passives, spells, skills, tools and abilities and tie them to quests and places in the world, so that different playthroughs come out with different kits depending on which quests a player goes on. The inspiration is a new Dungeons & Dragons game that spreads very many wild abilities through its world. Tim's detail, the same day:

- Quests and quest lines are not only for Stage 4 abilities: this is how the whole game's progression will work.
- Unlock routes are a mix:
  - (a) plain levelling up, some of it shown in advance as "these are the level-ups";
  - (b) Arcanum or Constellation unlocks that open a quest ("go here", "find these items"), and finishing the quest grants the passive or skill;
  - (c) exploration milestones: complete X deep dungeons, fell X Listeners, restore X hollow relays, and the like;
  - (d) threads: picking up a thread item starts a quest. It may say that something waits at the end, or it may not say what you get at all.
- Visibility varies. Some routes are directed and obvious. Some stay unknown until you find the thread or finish the quest, and some you won't know you are getting. Overall they should be about as discoverable as the threads are today; some abilities are simply found at random.
- A compendium can later show how each quest or ability is obtained, once the player knows it.
- Constraint: players must still be able to build builds and feel progress. They should not wander the Corridor forever without moving toward anything. Tim has already lined some things up with deserts and regions.
- Exploration first (Tim, 2026-11-19): the aim is so much content that there is a huge amount to explore and dig into. A quest can start in one region and send the player farther out for its next item, with conditions such as "a desert at least 50 sections from the Ember Refuge"; some send you to the open sea; some things can be found only in the skyways. Some passives or abilities may be bought with Divine Viscera, the endgame currency.
- Next step: design a viable, structured acquisition architecture. The lead does this after the inventory. Until Tim approves that design, no acquisition is changed.

Precedents already in the game: Bell Toll (finish the Seven Bells) and Lamplighter's Light (finish the Lamplighter's Round), from release 886 (`lore.ts` `ARCANA_PASSIVES`), are passives earned from quests, and Found You (finish the Hiders of Pinfold Lane; 2026-12-09, unreleased).

For this bible, the direction means quests become the main way a Wayfarer's kit grows. Threads, regional quests and places will carry abilities, so the story's map and the build's map come to be the same map. Writing for those quests follows the rules above: subtle, never explained, and kept to the story budget (section 6, item 6), so a new quest takes a thread slot rather than adding density.

---

## 9. The Watcher's arc (Tim, 2026-12-08)

Tim: "I want there to be a point." He also wants this: "There's going to be a narrative structure that doesn't move you through the
game; the game is the game... but there's going to be something that is a cohesive structure throughout it." What follows is a spine
across the whole game that ends at the Watcher, past 1000.

The game stays open. Most beats are things a player already does, and they gather quietly in the Journal under **The Watcher**, the
heading the shrines already write to. Only the ending is a quest. This is a proposal until each step is built; the numbers are first
drafts and belong in one data table, `WATCHER_ARC`.

### The movements

1. **The Lid** (the near lands). The sigil is seen long before it is understood: shrines, tombs, inlays and daises, and shrines that
   fold you somewhere else (releases 289, 301, 1197).
2. **What Answered** (the relays, the Far Array). The Listener is the herald. Each kill opens a stage (`stageOf`). The Bells and the
   Chain belong here.
3. **Being Read** (the far and deep bands). The Torn Pages, Tesseracts, the Pentagons' "Eye That Does Not Close", Wenna Callow and
   the dread.
4. **The Open Eye** (past 1000). The far threads, then the final quest.
5. **Coda.** The fight, either ending, and waking at Ember Refuge.

### The Uncut Key: what ties the witnesses together

A key with no wards cut: blank, tarnished and heavier than its size. Its bow is the sigil's eye. Each witness journey, finished,
cuts one ward. Nobody cuts it; a ward is simply there afterwards, in a shape from that journey. The Journal counts it ("the Uncut Key:
3 of 6 wards"). Never say what it opens.

**Where the blank comes from:**
- found on the dead: it lies with the first witness piece the player finishes; or
- given: past 1000, a hushed traveller hands it over to a player who has none ("A key nobody cut. Take it. It's no use to me.").

So no one is shut out for lacking witnesses.

**What it does:**
- Each ward cut reveals one hidden way in as a rumour (`save.leads.rumours`): rows marked ✦ in the threshold table below.
- Holding the key, with any number of wards, is part of the gate.
- Six wards also open the second way to the secret (section 1; a later step).

| Witness | Its ward | Beats that show it moving the story | When they fire (existing triggers) |
|---|---|---|---|
| The Seven Bells | **the Door**, cut like a door seen from a road | The fourth bell's Glimpse ends with the walker passing a Watcher's shrine without looking at it. *Seven at the Door* (scene): the Daughter's door has a keyhole shaped like the sigil's eye. | Ringing the fourth bell; ringing the seventh (`bells.ts`) |
| The Surveyor's Chain | **the Measure**, the twelfth link straightened | Link 6's note: a line "measured to an eye, which measured back". *The Last Map* (scene): under the chain, the Atlas shows one bearing past 1000, then it is gone. | Reading link 6; reaching the statue (`surveyor.ts`) |
| The Torn Pages | **the Page**, a ward like a torn edge | From the fourth page on, a shut eyelid is drawn in the margin. *The Last Book* (scene): the Tome writes your Journal, and the last line is the lid. | Each page read; the last page (`torn-pages.ts`) |
| The Second Wayfarer | **the Suit**, a ward like a folded collar | Her third sighting stands at a Watcher's shrine. *The Folded Suit* (scene): hands fold it; the ward is in hers. | The third sighting; the sixth (`second-wayfarer.ts`) |
| Five threads finished | **the Thread**, five turns of wire | From the third thread ended, the Tome's new book carries the sigil as a watermark. The fifth plays a Glimpse, *Five Things on a Ring*: someone else's hands threading relics onto a key ring. | A thread's end (`thread:<id>:end`); the fifth end |
| A Pentagon's end | **the Fold**, a ward bent back on itself | Reading *The Eye That Does Not Close* mural adds one Journal line. Opening the Pentagon's reliquary plays *Inside the Lid* (a Glimpse from inside a wall, as the eye sees). | The mural read (`pentagon-halls.ts` `unclosingEye`); the reliquary opened (`feats.reliquary`) |

### The gate: the quest begins

The quest begins when all three hold:
- reach 1000 sections out, straight line;
- fell three Listeners (`farArray.listeners >= 3`);
- hold the Uncut Key.

A hushed traveller past 1000 then says the eye is "kept, out there", and the scene *Kept, Out There* plays: a fire on a far ridge,
and another answering it. Then the compass takes up the quest.

### The Lidwardens and their keeps

The Lidwardens are a people past 1000 who keep the eye shut and the Wayfarer out: the dread made into an order. They speak little,
and only in hushed lines. Their front doors do not open to fighting; wardens come while the gate stands. They hold real places built
from the existing architecture:
- **Watch-keeps.** Great Keeps (`keeps.ts`). Signal fires burn on the crown at night.
- **Lidwarden castles.** Great Castles (`castles.ts`) across four sections. The keep's door is sealed until the Keep Key, held by a
  Key Warden; there is the climb up the keep's face to the lever, and the roof exit (`great-buildings.ts` `TOWER_SEAL`).
- **Lidwarden hamlets.** Hamlets beside the castles, whose wardens bar the road, and whose folk hush.

**How they are chosen, and pinned.** When the quest begins, the save keeps one site per threshold:
1. Take a point on a seeded bearing between 1000 out and the eye.
2. Take the nearest castle corner on the castle grid (`CASTLES.every`) whose four sections are all unexplored, or for a watch-keep
   the nearest unexplored section.
3. That site is forced, as a waymark guide's host is forced (`waymark-guides.ts`), and marked Lidwarden when first seen (atlas
   `lidVersion`).

No explored section changes, and every site is stored once in `save.watcher.sites`, never re-rolled.

### The four thresholds: three ways into each

Any one way passes a threshold. None of them is the front door.

| Threshold | Way 1 | Way 2 | Way 3 |
|---|---|---|---|
| **The Lid**: which way? | A key on a skeleton in a bone crypt, beside its tomb; the note gives a bearing ✦ (Bells) | Dig under a Watcher's shrine with the shovel into a tunnel whose wall is cut with the bearing ✦ (Chain) | Climb a watch-keep's crown at night and read the fires |
| **The Eye**: the Lidwarden castle | The sewer: a flooded run under the gate quarter's wing that comes up in the keep's court ✦ (Pages) | The unlatched window: the climb up the keep's face to the lever, or the roof by glider ✦ (Pentagon) | A deserter's Keep Key, on a dead Lidwarden in a crossing nearby ✦ (Second Wayfarer) |
| **The Slash**: the way folds | A pair of Watcher's daises | A shrine refolded six times (`watcher-folds`) ✦ (threads) | The shelter's Folded Seam |
| **The Tools**: the last membrane | Dig down into the density | Pole the skiff across thin water that would kill the Wayfarer on foot | The Unseen Crossing door (Aperture annex) |

The ways without ✦ are found by exploring alone. ✦ marks the ways a ward reveals as a rumour. The Slash folds go only to sections
already saved; nothing is regenerated.

### The eye and the fight

The eye lies 1400 to 1700 out, on a seeded bearing, on unexplored ground (the `farDomainTarget` pattern). That bearing is the Queen's Lens's (`crown-finale.ts` `lensBearing`, hash key `watcher:eye:v1:bearing`): the Lens, taken in the Crown, already turns to it, so the arc must use the same key. The Lens is a fourth way through the Lid threshold, never a required one and never a ward. The arena is the sigil
mosaic (`placeWatcherDungeon`), unfinished at its edges, or going on. Four phases, one for each part of the sigil, each reusing what
exists:
1. **Lid:** darkness, with sound and pressure fields.
2. **Eye:** projectiles that hit it freeze and come back (the Listener's mirror, at most 10).
3. **Slash:** the arena refolds between its quarters.
4. **Tools:** it uses the Wayfarer's own kit, as the mirror's reflections do.

The Listener's caps bound actors and projectiles. The choice of "close the last line" darkens the Lid phase; "leave it open"
lengthens the Eye phase.

**As built (step 7, 2026-12-15; src/watcher-fight.ts `WATCHER_FIGHT`).** Choices where the design left gaps:
- *Reaching it.* Nothing is laid on the eye's section. Once the Tools are passed, walking into it (from any side, by land or water)
  brings the Wayfarer into the arena instead, as the Slash's fold turns them back; after the felling the section is the ground the
  save always had. So no generation changes anywhere.
- *The arena* is a round floor over the dark with the sigil laid big in its middle (the mosaic, as in the Watcher's arenas), its
  outer stones fraying away into nothing, more the farther out. A way back at the entry leaves at any time. Leaving, or dying,
  starts the fight afresh next time; a save made in place resumes it exactly.
- *The Watcher* does not walk. It hangs over the pupil as an eye, shut while the lid is down, and in every phase it blinks on anyone
  who stands at its lid too long (a ring, then a heavy blow).
- *The phases.* Lid: the Gloomvast's Dark, a ring of sound each beat to show where it is, pressure fields laid round the Wayfarer that
  burst, and now and then the lid falling over the middle of the floor. Eye: the Listener's mirror as it is (at most 10 shots held
  and thrown back), a gaze that follows, locks and cuts along its line, and rings of tears. Slash: the quarter the Wayfarer stands
  in is marked and then folded through the pupil to the opposite one, with whoever is still in it, and a slash is laid across the
  floor through where they stood. Tools: reflections of the Wayfarer with its kit (the mirror's reflections, at most four, counted
  down so they resume exactly), while the gaze and the slash go on, slower. Each change of phase holds it shut and untouchable a
  moment. "Close the last line" makes the Lid's dark closer; "leave it open" moves the Slash from half health down to 40%.
- *Tuning* is the Listener's way: health a number of the Wayfarer's own blows; a heavy blow about a third of their health (three
  fell them), a lesser move under a tenth. A minute of the weapon alone fells it at every stage of the game; a whole kit, sooner.
- *Its boons* are six, three offered (`WATCHER_ARC.boons`). The Watcher pays its boon, not the Listener's Echo. An offer left unchosen
  is kept: the next eye's offer waits behind it, and the Journal shows them one at a time (2026-12-16).
- *Step 9's hook:* `watcherLastBreath` answers "lid" (the only ending built); step 9 gives it the four conditions.

### The two endings

**The Lid Comes Down.** Fell the Watcher. It gives:
- one Watcher boon, chosen from three, at about three Listener boons' worth each (`WATCHER_ARC.boons`, for example +9 melee, +9 spell
  and tool damage, +36 health, +9% damage resistance, +15% speed);
- one more stage (the Watched stage, a `STAGES` step);
- the world beasts catch up once;
- the Threat Sigil's top step rises from 10 to 15 (`WATCHER_ARC.threatMax`).

**Through the Gate** (hidden). If, when the Watcher falls, all four are held, its last breath asks for Touch, not the killing blow:
- the Torn Pages whole;
- the last line left open;
- Wenna's suit folded and carried (offered at her body; where she passed at sea, ashore nearest her boat);
- every line of the Far Sleep's key-holding dreamer heard.

Touched, the Wayfarer becomes one point among many, the sigil one tile in a mosaic of thousands. It gives everything the Lid gives,
and the **Watcher's Mantle**: a form with its own body, the suit with the face covering gone and the open eye where the face was (it
joins the wardrobe). While the form lasts:
- it senses hidden doors and foes through walls (`sight` tiles);
- it freezes projectiles that hit it and returns them (at most `freeze`);
- it folds a short way (`fold` tiles, every `foldEvery` s).

First drafts: `WATCHER_ARC.mantle = { duration: 20, cooldown: 120, sight: 6, freeze: 10, fold: 4, foldEvery: 6 }`.

Striking instead of touching gives the Lid; nothing is lost, and the eye opens again farther out. None of the four is ever listed;
each leaves one odd line when met.

**As built (step 9, 2026-12-15; src/watcher-hidden.ts `WATCHER_HIDDEN`, src/watcher-fight.ts `watcherLastBreath`,
`watcherBreathHold`).** Choices where the design left gaps:
- *The four, read from what is kept.* The Torn Pages whole: every Reading's page found. The last line left open: the Listener's
  ending choice, "leave it open". The dreamer: every line of the Far Sleep's reciter "A dreamer holding a tarnished key" (the
  Randolph Carter stories, 1915 lines) heard, from whoever spoke it. Wenna's suit: at her body (the trail's last trace, once read),
  Act offers *Fold her suit and carry it*: the green-grey suit refolded properly and taken, the mask left with her
  (`save.lore.second.suit`). Where her last sighting passed at sea there is no body; there (Tim, 2026-12-16) her suit comes ashore on
  the nearest land to where her boat was seen, a sodden bundle of green-grey cloth caught above the tide line, without the mask (that
  stayed with her, out on the water), and the same *Fold her suit and carry it* is offered at it (`WATCHER_HIDDEN.shore`; one object
  on that one section, gone once folded).
- *The odd lines.* One each, written once in the Journal under the heading of the thing it belongs to (the Torn Pages, the Far Gate,
  the Second Wayfarer, the Far Sleep), never under The Watcher; none names the eye, the lid or a gate, and the spider is told none.
  The game looks every two seconds of play, so a condition met long ago leaves its line on the next look.
- *Touch, not the killing blow.* With all four held, the blow that would fell the Watcher does not: it holds on its last breath at one
  point of health, everything it had laid cleared, its reflections and shots gone, the lid up, doing nothing at all ("It does not
  close... it is not asking to be struck."), and *Touch the eye* lies at the pupil. A blow already in the air is held again for a
  moment (`breath.grace`); after that, a blow fells it and it is the Lid. Touched, it is *Through the Gate*: everything the Lid gives
  (the boon from three, the Watched stage, the beasts catching up, the Threat Sigil to 15, waking at the Refuge, *Through Your Own
  Eyes*), its own line under The Watcher and its own scene (a floor of small stones going on past seeing; somewhere in it one tile
  with the eye, no brighter than the rest). Both endings count as an eye ended (`felled`); `ascended` is set once touched, `gates`
  counts the touches, `ending` is the last. The Mantle comes with step 10. A save made on its last breath resumes it exactly.

**As built (step 10, the Mantle, 2026-12-15; src/watcher-mantle.ts `WATCHER_MANTLE`, `WATCHER_ARC.mantle` as drafted above).** Choices
where the design left gaps:
- *Given.* Through the Gate gives it (never the Lid), once: the form, and its body as a story skin in the Wardrobe's Armour row, *The
  Watcher's Mantle* (cosmetics.ts `mantle:armour`), worn as a look at any time without its powers.
- *Its body.* The suit with the face covering gone and the open eye where the face was: in Close View, Callow's cut and faceted plate
  recoloured (no new triangles): the kit in the Wayfarer's own plate and bronze, the plate over the face gone to the dark behind it,
  and the slit across it lit pale, one long open eye; in Standard View the Wayfarer's green-grey, the face dark, the eye pale. While the
  form lasts this is the body drawn, whatever else is worn.
- *Taken up* from the Wardrobe (*Take up the Mantle*), not inside the suit or the robot; it lasts `duration` seconds and then rests
  `cooldown`. **A gap kept:** it has no quick button in play (a question for Tim).
- *Sight:* foes within `sight` tiles, hidden ones too, and hidden ways (a hidden shortcut, a secret door) are each marked with a small
  open eye over the dark, at most sixteen at once. *Freeze:* hostile shots that come within a tile stop in the air round the Wayfarer,
  at most `freeze`; after a moment they go back one by one at the nearest foe, at most nine tiles off, at four fifths of their damage,
  and are held while there is no one; when the form ends any still held fall away. *Fold:* a dodge folds the Wayfarer up to `fold`
  tiles along it, stopping short of anything that cannot be stood on (never through a wall), once every `foldEvery` seconds.
- Counted down by the frame's dt and kept in `save.watcher.mantle`, so a save made with it on resumes exactly.

### After either ending

The Wayfarer wakes at the Wayglass of Ember Refuge, as after a death, with the world, the explored ground and the whole kit kept.
Ground first seen afterwards carries `watcherVersion` 2:
- shrines stand opened;
- a new pool of hushed lines plays ("They kept it shut for a reason.");
- the dread scale rises (`WAYFARER_DREAD`);
- a new set of Glimpses: dwellers watching a figure come back from the eye.

Ground seen before keeps exactly what it had. The eye opens again farther out, at 2500 and then 4000 (`WATCHER_ARC.reopen`), each
time on unexplored ground with new Lidwarden sites, one stage higher. A deep-reaches lead-in, one hushed line about "the ones who
keep it", plays before 1000.

**As built (step 8, 2026-12-15; src/watcher-after.ts `WATCHER_AFTER`).** Choices where the design left gaps:
- *Which ground.* A section first seen once the Watcher has fallen (or, from step 9, once the Wayfarer has gone through the gate)
  carries atlas `watcherVersion` 2 and `wayfarerDreadVersion` 2; a crossing first entered then carries the dread's 2 on its history.
  Everything seen before keeps the pins it had. Nothing new is laid anywhere; the changes are in how what is already there stands
  and behaves.
- *Opened shrines.* Every Watcher's tomb above ground (a shrine's or a shelter's) on such ground stands open when first seen: the
  same tomb in the same place, its lid pushed back and the halo gone, as a touched tomb looks. It still folds the Wayfarer, every
  touch, with its own word ("The lid is already back, and the eye under it is open."). The first one seen writes one line under The
  Watcher: the shrines stand open, the stone inside clean and dry, "as if nothing had ever lain in it". A crypt's tomb, below ground,
  is left as it was.
- *The after-hushed lines.* People there hush about twice as often (`WAYFARER_DREAD.watched.speech`, still under one in twenty), from a
  pool of their own, twelve lines (lore.ts `HUSHED_AFTER_LINES`, "They kept it shut for a reason."; the wardens two of theirs), none
  naming the Wayfarer, the eye or the lid; none repeats until all are heard (`save.lore.hushedAfter`).
- *Dread up.* Lesser creatures there cower half as readily again (`WAYFARER_DREAD.watched.cower`, 1.5); the cap of one at a time and
  the cooldown are unchanged.
- *The returning Glimpses.* Three (section 5, catalogue 28 to 30), offered in order on entering a crossing on such ground at 0.2,
  hashed per crossing and Glimpse, each seen once. No deaths are needed. The Shutter stays as it was.
- The eye's own section, the arena and the Refuge are unchanged; step 10 builds the reopening.

**As built (step 10, the reopening, 2026-12-15; src/watcher-reopen.ts `WATCHER_REOPEN`, `WATCHER_ARC.reopen`).** Choices where the
design left gaps:
- *When.* Settled once, as the Wayfarer wakes at the Refuge after an ending (or on the next section loaded, for a journey that ended
  before this step), never re-rolled: the eye on the Lens's bearing again (the Lens still turns to it), 2500 and up to 300 more sections
  out, walked outward until the ground is unexplored; after the second ending, the same at 4000; after the third, it stays shut.
- *No thresholds again.* They were passed once and the Lidwardens failed. The reopened eye is entered as the first was, by walking into
  its section, into an arena laid from its own id with the eye's count; the first eye's section is ordinary ground.
- *The new Lidwarden sites.* Two, short of the eye on the same bearing (180 to 260 and 40 to 90 sections back), each the nearest
  unexplored ground that may hold one. Each holds a tended shrine, forced as the first lid site's is (pinned `lidSite: "tended"`; its
  first sight writes one line: the ash colder now, the footprints not brushed out; no Dig), and beside it a watch-keep stands up where
  one fits (the first section within three of the site, never on it, first seen while that eye is open; pinned `lidSite: "keep"`): the
  fire on its crown, night over it, a fire-keeper at its door. From its crown the fires run out to the reopened eye. In some lands a keep
  fits rarely, and then there may be none.
- *One stage higher.* Each ending adds the Watched stage, as before, and the Watcher at a reopened eye has three tenths more health and
  three twentieths more weight in its blows for each reopening (`stage`).
- The compass and the Leads lead to it ("It is open again, farther out."); each reopening writes one line under The Watcher.

### Key scenes (scenes.ts; each plays once and replays from the Journal)

| Beat | Scene |
|---|---|
| The first shrine fold | *The Eye That Does Not Close* |
| The first Listener felled | *What Answered* |
| The witness beats | *Seven at the Door*, *The Last Map*, *The Last Book*, *The Folded Suit*, *Five Things on a Ring*, *Inside the Lid* |
| The gate | *Kept, Out There* |
| Each threshold | *The Lid*, *The Eye*, *The Slash*, *The Tools*: the way you took, seen briefly |
| The arena | *The Watcher Seen* |
| The endings | *The Lid Comes Down*; *Through the Gate* (built, step 9) |
| Waking | *Through Your Own Eyes*: the Refuge in first person; someone flinches |

### Save (additive, schema 14; one `ensureWatcher` in freshSave and migrateSave, unknown fields kept)

- `save.watcher = { v, key, wards: [witness ids], begun, target: {rx, ry}, sites: { lid, eye, slash, tools }, ways: { lid, eye,
  slash, tools }, felled, ascended, boons: [], at: [rings], mantle: { ready } }` (as built, step 10: `mantle { ready, left, rest, frozen,
  throwIn, foldIn, seq }`, and `reopened [{ at, target, sites, keeps }]`)
- `save.lore.second.suit` (true): the suit carried.
- Atlas `lidVersion` (Lidwarden sites); atlas `watcherVersion` 2 (ground after an ending).
- Scenes use the existing `save.scenes`; rumours use `save.leads.rumours`.

### Build order (each a small release)

1. Scenes for the existing beats, and the Watcher heading in the Journal. *Built (unreleased, 2026-12-13, the daily narrative pass;
   src/watcher-arc.ts `WATCHER_ARC`, scenes.ts `watcher-*`, pixel-scenes.ts; tests/watcher-arc.test.ts).* Six beats the game already
   has each write one Journal line under **The Watcher** and play their scene once, the first time they happen: the first fold by a
   Watcher's tomb (*The Eye That Does Not Close*), the first Listener felled (*What Answered*), the seventh bell (*Seven at the Door*:
   the Daughter's keyhole cut like an open eye), Corwin's statue (*The Last Map*: one bearing past a thousand, then blank paper), the
   last Torn Page (*The Last Book*: the last line is a lid, drawn shut) and the Second Wayfarer's end (*The Folded Suit*: folded wrong,
   by hands that had only seen it done; the collar turned in like the cut of a key, the Suit's ward to come). A scene whose moment
   comes while another is pending waits and follows it (`save.scenes.waiting`, additive, at most 12). The Journal gains a Watcher tab
   once anything is written under it: its lines in order, its scenes to replay, and, on a journey that passed a beat before this
   step, that beat's scene to watch once (its line is written then). Nothing is generated, placed or rolled, so no version is needed;
   every crossing's bell, page, link, footprints and thread piece is unchanged (tested over 20,000 crossings each). The spider's
   `known_lore` tells a beat's line once written and its scene's words once seen, never a beat not met. The witness beats inside the
   pieces (the fourth bell's shrine, link 6's note, the margin's eyelid, the third sighting's shrine, the watermark), the Five Things
   on a Ring and Inside the Lid Glimpses, and the key itself are step 2.
2. The Uncut Key: the blank, the six wards with their beats, and ward rumours (`watcher.key`, `wards`). *Built in part (unreleased,
   2026-12-14, the daily narrative pass; src/watcher-arc.ts `WATCHER_ARC.key`, `.wards`, `.witnesses`, `uncutKey`; scenes.ts
   `watcher-ring`, `watcher-fold`; tests/watcher-key.test.ts).* The blank lies with the first witness piece the player takes: under
   a cracked bell, beside a surveyor's link, folded into a torn page, where the Second Wayfarer stood, under a thread's relic, or in
   a Pentagon reliquary's lining, each with its own line under **The Watcher** ("...its bow is an open eye"). A ward is simply there
   afterwards, one as each witness journey ends: the Door (the seventh bell), the Measure (Corwin's statue), the Page (the last Torn
   Page), the Suit (the Second Wayfarer's end), the Thread (the fifth thread ended) and the Fold (a Pentagon's first reliquary
   opened). Two more beats with scenes: *Five Things on a Ring* (the fifth thread, through someone else's hands) and *Inside the
   Lid* (the Pentagon's reliquary, seen from inside the wall); reading the mural *The Eye That Does Not Close* writes one line
   (worn smooth where hands touched the eye, never the lid). The Watcher tab counts the wards ("The Uncut Key: 3 of 6 wards") and
   never says what it opens. A journey from before takes the key with its next witness piece, or from the Watcher tab ("Something
   in your pack"), with every ward its ended journeys earned. Save: `save.watcher = { v: 1, key: null | { from }, wards: [] }`
   (`ensureWatcher`, additive, unknown fields kept). Nothing is generated, placed or rolled, so no version is needed (bells, pages,
   links, footprints, margins and thread pieces tested unchanged over 20,000 crossings). The spider is told the key, its count and
   the wards there only once it is held. Also fixed: a save that loads with no scene pending and one waiting plays it
   (`ensureSceneState`). **Still to build in step 2:** the ward rumours (they reveal threshold ways, so they come with steps 4 to 6
   and must not point at ways not yet built); the beats inside the pieces (the fourth bell's Glimpse passing a shrine, link 6's
   note, the margin's eyelid from the fourth page, the third sighting's shrine, which places something and needs a story version,
   and the Tome's watermark from the third thread ended). The hushed traveller's blank past 1000 comes with the gate (step 3).
   *Step 2's beats inside the pieces, built (unreleased, 2026-12-15; src/watcher-arc.ts `WATCHER_PIECES`; tests/watcher-pieces.test.ts).*
   Each writes one line under **The Watcher** the first time it holds (with the next witness piece taken, never on load): the
   fourth bell rung, whichever it is, ends its Glimpse at a bend in the road where the walker passes a shrine with an eye cut in
   its lid and does not look at it (bells.ts `BELL_SHRINE`); with the sixth link, a second slip in Corwin's hand, "Measured out
   past the last cairn, to an eye. It measured back." (surveyor.ts `SURVEYOR_SIXTH`; his note itself unchanged); from the fourth
   torn page found, an eye drawn shut in the margin (torn-pages.ts `PAGE_EYELID`; shown in the Tome from the fourth page listed);
   from the third thread ended, its book in the Tome carries the sigil as a faint watermark (`watcherWatermarked`, in the order
   the ends were written); and the third sighting stands at a Watcher's Shrine: story version 2 of the trail's sightings
   (second-wayfarer.ts `SECOND_WAYFARER.shrine`), a shrine forced in that section when it is first seen while that sighting waits,
   pinned (atlas `secondShrine` 1), what she left at its foot, "their back to it"; a section seen before keeps what it had, and
   where the shrine has no dry ground at its foot she is seen where she always was (its line is then not written).
3. The gate, *Kept, Out There*, the target and the Lidwarden sites (`begun`, `target`, `sites`, `lidVersion`). Test across many
   seeds that sites lie only on unexplored ground. *Built (unreleased, 2026-12-15, the daily narrative pass; src/watcher-gate.ts
   `WATCHER_GATE`; scenes.ts `watcher-kept`, pixel-scenes.ts `keptFires`; tests/watcher-gate.test.ts).* Past 1000 sections a
   Wayfarer with no key is handed the blank by the first traveller or reciter spoken to (key `from: "given"`; "A key nobody cut.
   Take it. It's no use to me."). With the key and three Listeners felled, the next one says it is "kept, out there" and *Kept, Out
   There* plays: a moor at night, a fire on a far ridge, and farther off a smaller one answering it. The target and the four sites
   are chosen then, once, on unexplored ground (below), and the compass and the Leads follow the quest (`quest watcher`) to the lid
   site. From 800 sections, once, a key-holder hears of "the ones who keep it" (the lead-in). **A change from the design above:**
   the lid site is not a watch-keep but a Watcher's Shrine the Lidwardens tend, forced as a waymark guide's shrine host is: a
   Great Keep fits on far ground only rarely (2 of 60 sections tried at 1000 out, among the Painted Hills, the Lunar Wastes and the
   rest), while the guided shrine stands anywhere. Its first sight pins the section (atlas `lidVersion` 1, `lidSite` "lid") and
   writes one line ("In the shrine's bowl someone has kept a fire. The ash is still warm..."). It is also where Way 2 of the Lid
   (dig under a Watcher's shrine) can be found. Watch-keeps come with step 4 as a structure of their own that fits far ground.
   **Sites:** the lid lies 20 to 40 sections beyond the Wayfarer, on their own bearing give or take a little; the target on the
   Lens's bearing at 1400 to 1700 (walked out past seen ground); the eye site a castle corner (`castleFits`: a castle could stand
   there, all four sections unexplored) 220 to 300 short of the target; the slash 120 to 180 short; the tools 40 to 80 short. Each
   is the nearest ground to its seeded point that is unexplored and may hold it (no town, hamlet, Pentagon, open sea, far domain's
   heart or Calcine), else the nearest unexplored. **Rule for later steps:** only the lid holds anything yet, and only it is
   pinned. The eye, slash and tools sites are stored but empty; the step that builds one lays it only where its ground is still
   unexplored, and if the player has seen it meanwhile, moves it once to the nearest unexplored ground and pins it there. Save:
   `save.watcher.begun`, `.target { rx, ry }`, `.sites { lid, slash, tools: { rx, ry }, eye: { X, Y } }`; `begun` without a
   whole key, target and four sites is dropped alone. Generation changes only in the lid site's section (660 sections hash
   identically to before). The spider is told the gate's line once written and its scene once seen, never where a site or the eye
   lies. Also fixed (1292 review): save-supplied witness, ward and beat ids are looked up only as own keys.
4. The Lid threshold and the watch-keeps. *Built (unreleased, 2026-12-15, the daily narrative pass; src/watcher-lid.ts
   `WATCHER_LID`; scenes.ts `watcher-lid-*`, pixel-scenes.ts `lidCrypt`, `lidTunnel`, `lidKeep`, `lidLens`, `lidLine`;
   tests/watcher-lid.test.ts).* Once the quest has begun, any of four ways passes the Lid; each shows the bearing out to the eye
   (an eight-point word, from where it is read toward the target), writes `ways.lid`, one line under **The Watcher**, the beat
   `lid` and that way's scene (*The Lid*: the way taken, then a line of fires out across the dark to where nothing burns), and the
   compass and Leads turn to the eye site. **Way 1, the crypt** (✦ Door): a bone crypt (an ordinary crossing with sarcophagi)
   first entered while the Lid stands holds a fire-keeper's remains beside a tomb (the first crossing first generated within six
   sections of the lid site then is laid as a bone crypt, `watcher.crypt` and history `lidCrypt`, so the rumour can be followed), a key on a cord and a slip of bone scratched
   with the bearing ("keep it shut"); pinned on the crossing's history (`lidKey` 1, 2 once searched; `lidKeyAt`), laid last, so
   nothing else in the crossing moves, and only where the entry reaches it. **Way 2, the tunnel** (✦ Measure): the lid site's
   shrine gains *Dig under the shrine* (one shovel use, crafted as any dig; `watcher.dug`), down into *Under the Shrine*, a
   passage laid from its id alone (`lidtunnel:<seed>:<rx>:<ry>`): one level, every tile joined to the way back up, no creatures,
   nothing else laid in it; its far wall is cut with the eye and the bearing, measured true. Once dug, *Go down* needs no shovel.
   **Way 3, the watch-keep**: a change from the design above: not a Great Keep (it fits far ground too rarely) but a compact
   tower built on the Upwell's shell and checked climb (tall-towers.ts), seven levels, quiet (no creatures, no cache), with the
   Long Rope down. It stands in the first section within three of the lid site, first seen while the Lid stands, where it fits
   (about one far section in three; a journey's first few sections round the lid site nearly always hold one), pinned
   `lidSite: "keep"`. Night lies over it whatever the sky round about (its section's mood is kept night), and a fire burns on
   its crown in both views (an iron brazier and lit tongues in Close View; a brazier, flicker and sparks in the standard view).
   From the crown the fires read as a line. A fire-keeper stands at its door and speaks only in hushed lines, each in turn: the
   first Lidwardens met. **Way 4, the Lens**: the Queen's Lens held up under open sky while the Lid stands. **Ward rumours:**
   the Door tells the crypt and the Measure the tunnel, as rumours told by the key (`save.leads.rumours`, kind `watcherWay`, no
   pin), recorded when the quest begins, when such a ward is cut, and on a begun journey's next section; spent when the Lid is
   passed. A second way after the Lid only shows the bearing again. Save: `watcher.ways { lid }`, `watcher.dug`,
   `watcher.sites.keep { rx, ry }` (additive, unknown fields kept; a way not in the table reads as none). Generation changes only
   in the keep's section and in bone crypts first generated while the Lid stands (the crossing as generated is unchanged; the
   remains are laid over it); old lid sites keep every tile (their shrine gains only its Dig). The spider is told the Lid's lines
   once written and the scene's words once seen, never a way not taken, never a site's place.
5. The Eye threshold: the Lidwarden castle, sewer, window and deserter's key. *Built (unreleased, 2026-12-15, the daily narrative
   pass; src/watcher-eye.ts `WATCHER_EYE`; scenes.ts `watcher-eye-*`, pixel-scenes.ts `eyeSewer`, `eyeWindow`, `eyeKey`, `eyeKept`;
   tests/watcher-eye.test.ts).* **The castle:** a Great Castle forced on the eye site's corner, its four sections pinned
   `lidSite: "eye"`. The site is laid once (`sites.eye.v`): kept where all four sections are unexplored and a castle fits there
   with a crown on its keep (the keep's quarter landscaped), else moved once to the nearest such corner (`from`), never again. Its
   gates open as any castle's; the keep's door is barred from within and does not open to anyone who fought their way to it (the
   Key Warden in the wing between holds no key here). While the Eye stands, wardens keep the courts and the halls: the
   Lamplighter's body (adventure-creatures.ts), named Lidwardens, three to a court; once it is passed the courts stand empty. A fire
   burns on the keep's crown in both views. **The ways:** any one passes, each only once the Lid is passed (a way met earlier passes
   nothing and can be met again). *The sewer* (✦ Page): a grate beside the gate quarter's causeway, down into a drain flooded to
   the knee under the gate's wing (`lidsewer:<seed>:<X>:<Y>`, laid from its id alone, one level, both ends joined), running toward
   the keep. **A change from the design above:** it comes up not in the keep's court but through a grate in the keep's own ground
   floor, so it is a whole way in by itself. *The window* (✦ Fold): the climb up the keep's face from its court to the lever on
   its crown, forced on this castle, the shutter nobody latched; the air over the keep is left open, so the glider or the drone
   can set down on its crown too. *The key* (✦ Suit): a warden dead in a crossing near the walls, face to the wall, a heavy key in
   her closed hand and a strip of cloth tied to it, "I looked": the first ordinary crossing first entered within five sections
   of the castle while the Eye stands (pinned `eyeKey` on its history, laid over it after everything else). Her key opens the
   keep's door; walking in passes. Passing writes `ways.eye`, a line for the way, the beat `castle` and *The Eye*: the way taken,
   then what they keep inside, a window bricked up from within and a chair turned away from it, the seat worn smooth. The keep's
   crown holds the bricked window itself (one more line when read). **The hamlet:** in the first section within two of the
   castle first seen while the Eye stands where a hamlet fits (settlements.ts applyHamlet), pinned `lidSite: "hamlet"`, with a
   Wayglass: its wardens bar the road in words only, its folk hush, each in turn, and after the Eye they speak differently.
   **Ward rumours:** the Page, the Fold and the Suit tell the three ways once the Lid is passed (`watcherWay`), spent with the Eye.
   The compass leads to the eye site until the Eye is passed, then rests until step 6. Save: `watcher.ways.eye`,
   `sites.eye.v`/`from`, `sites.hamlet`, `watcher.deserter`, `watcher.deserterKey` (additive, unknown fields kept). Generation
   changes only on the castle's four sections, the hamlet's, and the deserter's crossing (laid over); every other castle is placed
   byte for byte as before. The spider is told the Eye's lines once written and its scene's words once seen, never a way not
   taken, never a site's place.
6. The Slash and the Tools. *Built (unreleased, 2026-12-15, the daily narrative pass; src/watcher-slash.ts `WATCHER_SLASH`,
   src/watcher-tools.ts `WATCHER_TOOLS`; scenes.ts `watcher-slash-*`, `watcher-tools-*`; pixel-scenes.ts `slashDais`, `slashRefold`,
   `slashSeam`, `slashCrease`, `toolsDig`, `toolsSkiff`, `toolsAnnex`, `toolsNear`; tests/watcher-slash-tools.test.ts).* The two
   sites are settled once, as the eye's is: kept where unexplored and allowed, else moved once to the nearest such section and
   pinned (`sites.slash.v`, `sites.tools.v`, `from` when moved); the tools site also where its mere's ground lies. After the Eye the
   compass and the Leads go to the slash site, after the Slash to the tools site, after the Tools to the eye itself (the target).
   **The Slash** (the way folds): the slash site is folded shut until the Slash is passed. Walking into its section, the Wayfarer
   is back at the edge they started from, facing the way they came, their own tracks ahead (nothing loads). **A choice where the
   design left a gap:** the threshold is not a place to reach but a fold to be carried by. Past the Eye, any of three folds sets the
   Wayfarer down on the slash site instead of where it would go, and nothing is laid there: it is the section the save already
   holds, generated as any new ground. *The daises:* any attuned pair of Watcher's daises, crossed, steps the Wayfarer off onto the
   slash site's open ground. *The refolded shrine* (✦ Thread): a Watcher's tomb above ground folding the Wayfarer for the sixth
   time (its first use counted; `WATCHER_SLASH.refold.times`) lets its pocket crossing out on the slash site. *The Folded Seam:* a
   shelter's hidden seam does the same. Passing writes `ways.slash`, one line, the beat `slash` and *The Slash* (the fold, then a
   crease across the land behind, like a page where it was folded). The Thread's rumour is told by the key once the Eye is passed,
   spent with the Slash. **The Tools** (the last membrane): at the tools site a mere of thin water lies, pale and very still, an islet
   in it with a standing stone cut with the sigil's tools. It is laid on the section's first sight, last of everything there (world
   coherence included), only where it keeps every land exit joined as before and its shore is walked to, and pinned (atlas
   `lidSite: "tools"`). Thin water holds up nothing that swims: the Tidemantle and the robot's wading fail in it, and a step in
   drowns ("Taken by the thin water"); a skiff floats on it. Once the Slash is passed: *dig* the thin ground on its shore with the
   shovel (one use), a hand's depth down not earth but leaf pressed on leaf, like a shut book; *pole the skiff* to the islet and
   touch the stone; or enter the *Unseen Crossing* of any crossing within four sections (the Aperture annex). Passing writes
   `ways.tools`, one line, the beat `tools` and *The Tools* (the way, then on the far side nothing kept: no fire, no warden, no wall).
   No ward tells a Tools way. Save: `watcher.ways.slash`, `.tools`, `sites.slash.v`/`from`, `sites.tools.v`/`from`,
   `session.activeDisplacement.slash` (additive). Generation changes only in the tools site's section (first seen with its mere);
   every other section, crossing and journey is byte for byte as before (swept). The spider is told the lines once written and the
   scenes' words once seen, never a way not taken, never a site's place.
7. The fight, the Lid ending, the Watcher boon and waking at the Refuge (`felled`, `boons`, `at`). Prove mid-fight exact resume.
   *Built (release 1298, 2026-12-15, the daily narrative pass; src/watcher-fight.ts `WATCHER_FIGHT`, src/watcher-fight-render.ts;
   scenes.ts `watcher-seen`, `watcher-lid-down`, `watcher-own-eyes`; pixel-scenes.ts `watcherSeen`, `lidDown`, `ownEyes`;
   tests/watcher-fight.test.ts).* Past the Tools, walking into the eye's section brings the Wayfarer into the eye's arena
   (`watcher-eye:<seed>:<rx>:<ry>:<n>`, laid from its id alone; above, "As built"), and the first time *The Watcher Seen* plays
   and writes its line. The four-phase fight is above. Felled: the Lid Comes Down. `felled` counts it, `at` keeps the ring it fell
   at, three Watcher boons are offered and one is taken in the Journal's Watcher tab (`offer`, `boons`; added to the Far Gate's
   totals), the Watched stage adds a stage (stages.ts `STAGES.watched`), the world beasts catch up once, and the Threat Sigil's top
   step is 15 from then (stages.ts `THREAT_SIGIL.watched`, `threatMax`). The next frame the Wayfarer wakes at Ember Refuge's
   Wayglass as after a death, with health whole and everything kept, and *Through Your Own Eyes* follows *The Lid Comes Down*:
   the Refuge in the first person, and someone across the fire flinches. The compass rests; the eye's section is ordinary ground
   from then on. Save: `watcher.seen`, `.felled`, `.at`, `.offer`, `.boons`, `.woke`, `.ending` (additive, each normalised only
   when present, unknown fields kept); the fight itself lives on the actor (`watcherFight`) and its reflections, saved with the
   arena, so a save made mid-fight resumes exactly (its phase, health, timers, fields, held shots, gaze, slash, fold and
   reflections). Nothing is generated anywhere else: every section, the eye's own included, is byte for byte as before (swept).
   The spider is told the lines once written and the scenes' words once seen.
8. `watcherVersion` 2 ground. Prove older ground regenerates byte-identically over tens of thousands of sections.
   *Built (release 1299, 2026-12-15, the daily narrative pass; src/watcher-after.ts `WATCHER_AFTER`; lore.ts `WAYFARER_DREAD.watched`,
   `HUSHED_AFTER_LINES`; glimpses.ts `watchedRoad`, `watchedShore`, `watchedLamp`; pixel-scenes.ts `glimpseWatched*`;
   tests/watcher-after.test.ts).* Above, "As built (step 8)". Save: `save.lore.hushedAfter` (additive, a bitset like `hushed`, normalised
   only when present) and one Journal line; the pins are Atlas and crossing-history fields. Proved against the commit before it over
   12,000 sections in four journeys (near the Refuge, out to 1500): every section first seen with no ending, and every section first
   seen before an ending and walked again after it, regenerates byte for byte (tiles, objects, foes and its Atlas entry); a section
   first seen after an ending differs only in its tombs' state and name and its two pins. The spider is told the shrine line once
   written.
9. The hidden conditions and Through the Gate (`lore.second.suit`, `ascended`). *Built (unreleased, 2026-12-15; src/watcher-hidden.ts
   `WATCHER_HIDDEN`; watcher-fight.ts `watcherLastBreath`, `watcherBreathHold`, `watcherTouchObject`; scenes.ts `watcher-gate`,
   pixel-scenes.ts `gateMosaic`; tests/watcher-gate-ending.test.ts).* Above, "As built (step 9)". Save: `lore.second.suit`, and
   `watcher.ascended`, `.gates`, `.ending` (additive, each normalised only when present, unknown fields kept); the last breath lives on
   the fight (`breath`), the Touch on the arena's objects. Nothing is generated, placed or rolled anywhere. The spider is told the
   gate's line once written and its scene's words once seen, never a condition.
10. The Watcher's Mantle (`mantle`), and the eye reopening at 2500 and 4000. *Built (unreleased, 2026-12-15; src/watcher-mantle.ts
   `WATCHER_MANTLE`, src/watcher-reopen.ts `WATCHER_REOPEN`; `WATCHER_ARC.mantle`, `.reopen`; cosmetics.ts `mantle:armour`,
   close-view-player-forms.ts `CLOSE_VIEW_MANTLE_KIT`; tests/watcher-mantle.test.ts).* Above, "As built (step 10, the Mantle)" and "As
   built (step 10, the reopening)". Save: `watcher.mantle { ready, left, rest, frozen, throwIn, foldIn, seq }` and `watcher.reopened [{ at,
   target, sites, keeps }]` (additive, each normalised only when present, unknown fields kept). Generation changes only in a reopened
   eye's site and keep sections, first seen with them; every other section, and every section seen before, generates byte for byte as
   it did (swept against step 9). The spider is told the reopening's lines once written.
11. Later, and only when asked: the second way to the secret (section 1).

**Checklist (each line one small release; the next agent takes the first unticked one).**
- [x] 1. Scenes for the existing beats; the Watcher tab (release 1291).
- [x] 2. The Uncut Key, its six wards, *Five Things on a Ring*, *Inside the Lid*, the mural line (release 1292).
- [x] 3. The gate: the blank given past 1000, *Kept, Out There*, the target, the four sites, the Lidwardens' shrine at the lid
  site, the lead-in line, the compass and Leads (release 1293).
- [x] 3b. Step 2's beats inside the pieces: the fourth bell's Glimpse passing a shrine, link 6's note (a new Journal line, not an
  edit), the margin's eyelid from the fourth page, the Tome's watermark from the third thread ended; and the third sighting's
  shrine (a placement: a new second-wayfarer story version, new sightings only) (release 1295).
- [x] 4. The Lid threshold (`ways.lid`, scene *The Lid*): Way 1, a key on a skeleton in a bone crypt with a bearing note; Way 2,
  the shovel under the lid site's shrine into a tunnel cut with the bearing; Way 3, a watch-keep (a new compact tower that fits far
  ground, placed beside the lid site on unexplored ground) climbed at night to read the fires, signal fires drawn in both views; the
  Lens as a fourth way. Ward rumours for the Door and the Measure (`save.leads.rumours`). Passing it turns the compass to the eye
  site. First Lidwarden hushed lines (the fire-keeper at the watch-keep) (release 1294).
- [x] 5. The Eye threshold (`ways.eye`, scene *The Eye*): the Lidwarden castle forced on `sites.eye` (re-pinned once if seen), its
  front door closed to fighting, wardens while the gate stands, a Lidwarden hamlet; the sewer, the window or roof, the deserter's
  Keep Key. Ward rumours for the Page, the Fold and the Suit (release 1296).
- [x] 6. The Slash and the Tools (`ways.slash`, `ways.tools`, scenes *The Slash*, *The Tools*): the daises, the refolded shrine,
  the Folded Seam; dig, the skiff over thin water, the Unseen Crossing door; ward rumour for the Thread. The compass then leads to
  the target (release 1297).
- [x] 7. The eye's arena, *The Watcher Seen*, the four-phase fight, *The Lid Comes Down*, the Watcher boon, the Watched stage, the
  Threat Sigil to 15, waking at the Refuge, *Through Your Own Eyes* (`felled`, `boons`, `at`); mid-fight exact resume (release 1298).
- [x] 8. `watcherVersion` 2 ground after an ending (opened shrines, the after-hushed lines, dread up, the returning Glimpses)
  (release 1299).
- [x] 9. The hidden conditions and *Through the Gate* (`lore.second.suit`, `ascended`) (unreleased).
- [x] 10. The Watcher's Mantle (`mantle`); the eye reopening at 2500 and 4000 with new sites (unreleased).
- [ ] 11. Only when Tim asks: the second way to the secret.

---

## 10. The Calcine: the Machine Queen's homeworld (approved design, 2026-12-10)

*Approved by Tim as design; nothing is built.* The full design is in `docs/machine-homeworld-story.md`, and the region's ground is
in `docs/machine-homeworld-design.md`. Tim asked for a traditional quest chain here, his explicit exception to exploration-first.

The chain runs in four parts:
- six outer quests, given from the Saggars;
- the capital, Sinter, crossed by stealth;
- the White Mitre's generals;
- the Queen in the Crown, above the clouds.

The Queen suffers no one to live outside her city. The Saggars are a hidden backwater inside Sinter's bounds, near the Mitre. There,
refugees she passed over and failed models meant for refiring (the Unfinished) live on in hiding, in stacks of discarded saggars.
The first person met is Wick, an Unfinished runner, and reaching the Saggars is a quiet sneak-in.

The Queen keeps things by remaking them: everything fired in Sinter holds its shape for good and is no longer itself. That is
section 1's "made of what is read and remembered" and "density, not matter", turned hard and white, and never said. The human heart
is Dorcas Pyne, a potter come after her son Amos. The Wayfarer comes away with the Queen's Lens, a copy of the sigil's eye. It is an
optional extra way through the Lid threshold (section 9), never required and never a ward, so the Uncut Key keeps six.

Beaten in the Crown, she gathers again far off and keeps roaming the world exactly as before; only her throne is empty. The chain is
not a thread and takes no story-budget slots.

**Built so far (phase 2, slice 1):** the chain's beginning (wandering into the Calcine, or her fall far out) and Quest 1, the Tithe
Road: the white cart and its crane, Wick in a cage, the slag sluice, the clinker yard's two lamps, and Dorcas Pyne's hearth in the
Saggars (`src/calcine.ts`, `src/calcine-run.ts`). Dorcas names Amos but asks nothing yet; the other five outer quests, the rumour, the
scenes and Sinter beyond the backwater come later.

**Built so far (phase 2, slice 2):** Quest 2, the Slip Pits, offered by Dorcas or Wick once the Tithe Road is done: a clay quarry
on the reach, terraces down to meres of white slip that hold nothing up, and the Levigator, a dredging engine whose four sluices
are its weak points (`src/calcine-slip.ts`). Its fall greys the slip and records the culvert (a way into Sinter, opening nothing
yet); afterwards Dorcas speaks of Amos in the old quarter. No new premise: the Corridor's thinness is shown only as ground that will
not hold a foot.

**Built so far (phase 2, slice 3):** Quest 3, the Pattern Store: a walled store of plaster moulds on the reach and its Mould-Keeper,
who presses wet-clay copies of the Wayfarer that come apart at a touch (`src/calcine-store.ts`). The warden's mould goes back to
Dorcas, who fires the Likeness at her hearth (recorded only). The seam is one empty mould in a traveller's shape that nothing has
ever set in; it is shown, never explained.

**Built so far (phase 2, slice 4):** the outer quests may now be taken in any order, several open at once (Tim, 2026-12-11), and the
Machine Queen's chain is the game's only traditional quest line (`docs/machine-homeworld-story.md` section 7). Quest 4, the Signal
Pylons (`src/calcine-pylons.ts`): three lamp-pylons in a yard on the reach, climbed rung by rung to crowns whose lenses still face the
city; the Linesman comes up onto the tall crown behind the Wayfarer, and with every lens turned the dark shows a cable from that crown
to Sinter's wall (the roofs, recorded). The Likeness is now worn as a porcelain mask and mantle once Dorcas fires it. Nothing is
stated: the city's light simply leaves the reach.

**Built so far (phase 2, slice 5):** the last two outer quests. The Seconds (`src/calcine-seconds.ts`): a vault of flawed ware on the
reach where the parts of Wick's people that did fire true are kept as seconds; the Finisher completes its half-made thralls mid-fight,
and Wick takes back a child's hand, half a face and a runner's lamp without saying whose they were (the Unfinished become allies,
recorded). The Tollhouse (`src/calcine-tollhouse.ts`): a gatehouse astride the Kiln Road, its Tollwarden and its portcullises, signal
fires on both towers, and a gate pass (the gate, recorded). With every outer quest done Dorcas wipes the clay off her hands a finger
at a time and sends the Wayfarer toward Amos, in the old quarter where the houses are. Nothing is explained: what the vault keeps is
only named by what it looks like.

**Built so far (phase 3a):** Sinter opens to whichever way the Wayfarer holds: the Kiln Pass, the culvert grey with spent slip, or
the line down from the tall pylon onto a silver roof (`src/sinter.ts`, `src/sinter-run.ts`). White streets, silver roofs, red down
the middle of every highway; lamplighters walk their beats round the blocks and never look up. Being seen only rings the bells. The
Blank Row's faceless figures in muted green do not move; one has, since you last looked. If no bell ever rang for you, Wick says
so. Nothing is explained, and the Kept Streets wait for the next slice.

**Built so far (phase 3b):** the story goals inside, one at a time (`src/sinter-heart.ts`, `src/sinter-heart-run.ts`). A child
smeared with glaze under a market stall sends the Wayfarer along the wall in the Kept Streets. The Gallery of Kept Faces is a white
wall of masks: a carter, a girl with a gap in her teeth, an old man frowning at something out of sight. One is blank, and warm under
the hand. The Assayer weighs everything brought in and cannot write down a thing that weighs nothing; it leaves a red clay seal on its
ledger. The Kiln Door knows the seal. Over the heat lanes the bridge goes up to the White Mitre's foot, where the wall goes up past
seeing. Kestrels of white porcelain keep the roofs. The Likeness cracks at the first blow and closes again after a while. Dorcas,
told about the blank face, says only that there is still something to have back. Nothing is explained: the firing book is only kept
in the Mitre, and the Mitre has no stair on the outside.

**Built so far (phase 4a):** the White Mitre and its generals (`src/mitre.ts`, `src/mitre-generals.ts`, `src/mitre-run.ts`). The seal
goes into a hollow the shape of a seal, and a red join opens in the white wall. Inside it is warm, like a kiln banked overnight. The
Glazier fires the court's kilns and asks the Wayfarer to hold still: it only crazes if you move. In the Hall of Likenesses every
figure on every plinth is looking at the same place; five of them step down with one face and one voice ("We were one man. We keep
better as five."), and one figure in a muted green cloak has no face and a blank label. Out of the window, on a bridge hung between
spires, the Ligature keeps a loose leaf of the firing book pinned by the wind: "Fired today: four. Kept: four. The stool is too low
for me now." Dorcas knows the hand by its fours. At the top of the stair a round door is warm to the touch and someone above it is
humming. Nothing is explained: who stood on the blank plinth, and whose stool it was, are left where they lie.

**Built so far (phase 4b):** the Crown and the aftermath (`src/crown-finale.ts`, `src/crown-finale-run.ts`). Above the cloud a round
white floor has a red rose inlaid in it, and a lens cut like an open eye looks at whoever comes up. The Queen speaks once, in an old
woman's voice: "Sit down, love. You're letting the heat out." When she kneels, her plates drift out over the parapet all one way, and
the Journal says only that she gathered again somewhere and has no throne to come back to. Behind the dark Lens an old man feeds a fire
that went out long ago; he is kind to the stranger and does not know them. The firing book has a line ruled for today, and the
Wayfarer writes in it: "Fired today: none." At the Saggars a wheel stands under a cloth; Wick says she took the good cushion. Up in the
Crown, Dorcas sits beside him with her shoulder against his: "He doesn't know me. That's all right. I know him." Nobody is fetched
home. In Sinter the masks are off the wall and the thralls walk out of the gates each a different way, and somebody has hung a glazed
cup on the new Wayglass in the Glaze Market. Nothing is explained: what the Lens was for, and where she gathered, are left unsaid.

## 11. The Gate Revenants keep herds (Tim, 2026-12-25)

"The Gate Revenants are like dino wranglers. They herd the dinosaurs, or wrangle them. The dinosaurs are their food source, or something important to their economy or civilization." In the Bonewild (dino-wilds.ts), the crossings that are open countries of dinosaurs, Revenants walk with the herds and turn them. This is met in the game (the Bonewild's arrival line, a Journal note); it is not section 1 material. Keep it at what is seen: they are not hunting anyone there until disturbed, the herds go where they are turned, and what the herds are for is never stated (food, labour, or something of theirs we have no word for). It sits with the Bestiary's line that the Revenant "is closing what you opened": it keeps things, as well as closing them. A Revenant's culture or civilization is suggested, never shown.

## 12. Immersion and the Divine Viscera (Tim, 2026-12-27)

Built as `src/immersion.ts` (the Shrine of Immersion). Two layers: what the game says (the shrine, its levels and their lines), and
what it never says (the Rite's blood). Keep them apart.

### What the game says: the Shrine of Immersion

A basin of dark stone, its water never still, stands beside the Wayglass of the Ember Refuge and of every Listener town. Offering
Divine Viscera there deepens the Wayfarer's **Immersion**, one depth at a time. Tim's words, lightly edited: "By consuming Divine
Viscera your Immersion increases: you get to experience the Corridor at greater depths... the boundaries between where you are and
the Corridor become blurred... you become more of a mixture of Corridor and reality... the edges between your existence and the
Corridor grow more fluid."

What this settles, for us:
- **Immersion is a mixing, not a journey.** The Wayfarer does not go anywhere. The edges between their existence and the Corridor grow
  more fluid, and so the Corridor near home is met as it is far out: denser with danger, richer in what it gives. In play, each depth
  meets foes as the Corridor a fixed span of sections farther out, with the rewards of that ground.
- **It is chosen, and it can be set down.** A depth once opened stays open; the Wayfarer may surface (Immersion off) or return to any
  depth reached, at the shrine, for nothing. Only going deeper costs viscera. Nothing in the fiction says surfacing is safe or that
  the mixing ever fully undoes; leave that open.
- **It ties to section 1.** "What the Corridor is made of": the Corridor has density, and water is where it runs thin and fluid. The
  shrine is water for that reason. The Aperture is learning to see more of the Corridor; Immersion is letting more of it in. The
  Tesseracts (section 1, the Pentagons) are the Corridor reading the Wayfarer at a price; Immersion is the same drift, taken on
  purpose. The Wayfarer is unread: each depth is a little more of them written in the Corridor's hand.
- **The levels** (`IMMERSION.levels`; the shrine shows the name and the line). Second person, short, quiet, never jokey:

| Depth | Name | Line |
| --- | --- | --- |
| 0 | Surface | You stand apart from the Corridor, as you always have. |
| I | The Seep | The Corridor is damp at the edges of you. |
| II | Thinning | The ground answers a moment before your step. |
| III | Undertow | Something pulls at you from beneath the page. |
| IV | Confluence | Your thoughts and the Corridor's weather run in one bed. |
| V | The Wash | What you remember and what is here blur at their edges. |
| VI | Unbanked | There is no shore left to tell you where you end. |
| VII | Saturation | The Corridor holds as much of you as you do. |
| VIII | Coterminous | Your edges and the Corridor's are the same edges. |
| IX | Dissolving | You are a current in it now, and it is a current in you. |
| X | Unshored | Nothing marks where the Wayfarer stops and the Corridor begins. |

The shrine's own words: "A basin of dark stone, its water never still. Offer Divine Viscera here and the edges between your existence
and the Corridor grow more fluid: you meet it at greater depths, where it is more dangerous and gives more."

### Never stated in the game: what the Viscera is

This is section 1 material: for us only. No in-game text says it. In-game lines about the Rite, the bloom and the shrine may only
allude (blood, warmth, a heart, something soaked in), never explain.

Tim, 2026-12-27, lightly edited: "The Rite of Ascendancy is clearly using the blood. It's using the blood of any number of beasts to
raise a great tree, to feed it, to water a great tree, whose seeds must be purified through fire, like a redwood. Once you pour all
the blood, once all the blood has soaked in, once you pour all the blood from all those enemies, it crystallises into Divine
Viscera. There's a bloom of Divine Viscera at the top of the tree, and a portal to another dimension."

What this settles, for us (it extends `src/ascendancy.ts`, never contradicts it):
- **The Rite is a watering.** The waves that come in during the Rite of Ascendancy are not only a trial. Every creature the Wayfarer
  fells inside the ring of fire is poured into the ground there. The strange tree burning down is the seed's purification: like a
  redwood's cones, which open only in fire, it cannot rise until it has burned. The ashes the Wayfarer touches are a seed that is
  ready; the tree that climbs out of the earth is what the blood raised.
- **Divine Viscera is that blood, crystallised.** When all of it has soaked in, it gathers in the crown and sets: the bloom on the
  Reliquary's bowl, beating slowly. The crown also holds the tree's door to the sky (the skyway), a way to another tree top and to
  the Skylands. The tree stands between worlds; its fruit is the beasts' blood made into something that belongs to neither.
- **That is why consuming it immerses.** What the Wayfarer offers at the Shrine of Immersion is crystallised beast blood that raised
  a tree between worlds. Taking it in, they take in something already half Corridor, and their own edges loosen to match. The game
  never says this; the shrine says only that the edges grow more fluid. The other sources of Divine Viscera (a canyon crater's
  fallen wreck, a seed realm's heart, a turtle's shell vault, the Skylands' clears) are left unexplained; whether they are the same
  blood by other roads is open.
- **Seams the game may use, allusively:** the Rite's tree roots "still faintly warm"; the bloom described as a heart; the Empty
  Reliquary's "veins gone dark"; the shrine's water that is never still. Never a line that says "blood", "the beasts you killed",
  or what the tree is.

