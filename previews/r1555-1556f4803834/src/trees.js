// The tree package (release 645, landscape version 13). Tim, 2026-11-01: "make a tree package, so we can have different
// branches and different configurations... deterministically... not all trees are the same... like every dungeon is kind of
// different... multiple trees... canopy level... branches don't really have any leaves... not all branches need to be blocks...
// platforms you could land on if you were to fall from above."
//
// Version 12's single great tree (landscape.ts, buildCanopyTree) is kept for the sections pinned to it. From version 13 a
// jungle section that grows a great tree grows one of the FORMS below, every part of it hashed from the seed and section:
// - a spire: one tall tree, climbed branch by branch round its trunk to the crown and its door (as in version 12), but turned
//   and mirrored any of eight ways, wound round three or four sides, with its own reach on every side and its own bark and leaves;
// - a grove: a lesser tree climbed to its crown, then a canopy walk of leaf platforms hopped one level at a time across the
//   gaps between them to a second, greater tree, whose branches carry the climb on above to its crown and its door.
// Every tree also wears:
// - perches (`pads`): single leaf platforms in the gaps between its branches, level with the branch below and two or three
//   levels under the branch above, so a fall off the higher branch lands on one (it hurts) and the climb goes on from there;
// - leaves on its branches (the tips always), and decorative boughs drawn off its trunk, which nothing walks on.
// Bounded: at most two trees, a few thousand tile checks, once per section; nothing spawns up there.
import { landDeckKind, mendLandDecks } from "./landform-decks.js?v=r1555-1556f4803834"; // landscape 46: land decks share the layer (their own mend)
import { hashSeed, byHash } from "./random.js?v=r1555-1556f4803834";
import { layCanopyLife, mendCanopyLife } from "./canopy-life.js?v=r1555-1556f4803834"; // TREES_V28: life up in the canopy

export const TREE_VERSION = 13;
// Release 672 (landscape version 14; Tim, 2026-11-01: "I haven't seen any tall trees"): a survey found the version 13 search
// tried only `tries` hashed spots, most of them on the plaza or an exit line, so only about one jungle section in seven that
// passed `chance` grew a tree. From version 14 every spot is tried in a hashed order (a spire's plan is a few dozen tile checks,
// and at most `layouts` laid plans are tested for walling ground off), and great trees also grow in forests and amberwood,
// each region with its own chance. Version 13 sections keep the old search and region.
export const TREES_V14 = {
  version: 14, layouts: 60,
  regions: { jungle: { chance: .6, ground: ["jungleFloor", "jungleMire", "buttressRoot"] }, forest: { chance: .3, ground: ["forestFloor"] }, amber: { chance: .4, ground: ["amberLitter"] } },
  minTiles: 120, // a section needs this much of one region's ground to try
  compact: { trunk: [2, 3], sides: [3], reach: [2, 5] }, // where no spire fits: a smaller tree, climbed round three sides
};
// Great-tree platforming review (Tim, 2026-11-05: "the brown portions that look like platforms should be what you can walk on...
// I got through the trunk to the tops of the platforms and then there was nothing"; "make them taller... vary heights"). From
// landscape version 18 a tree keeps version 14's search and chance (wonders.ts predicts it unchanged) but is laid so that what
// is drawn is what is walked: perches never hang right behind (north of) a higher branch, where the branch's drawn face would
// hide them; the hop gap between twin tips is open ground, cleared of trees; the forest's own trees are cleared from the strip
// the trunk is drawn up (its columns, `drawnLevel` tiles a level above the trunk), so nothing stands in front of it; a tree
// takes only the turns whose twin branches do not hide one another (`turns`) and its corner knots are slope tiles (drawn half a
// level lower, so a knot no longer sits over the branch root behind it); and the climbs reach longer (`specs`), so trees stand
// taller and their heights vary more (a spire 37 to 61 levels, a compact tree 22 to 34). Version 14 to 17 sections keep their
// trees exactly.
export const TREES_V18 = {
  version: 18,
  specs: { spire: { trunk: 3, sides: [4], reach: [4, 7] }, compact: { trunk: [2, 3], sides: [3], reach: [3, 5] }, lesser: { trunk: [2, 3], sides: [3], reach: [3, 4] }, greater: { trunk: 3, sides: [3, 4], reach: [4, 5] } },
  drawnLevel: .68, // tiles a canopy level is drawn tall (landscape.ts LIFT_PER_LEVEL × CANOPY_LIFT; a test keeps them equal)
  columnPad: 1, // the cleared strip reaches this many tiles past the trunk's sides, and this many rows above its drawn top
  // The turns a tree may take, by its number of sides. Drawn from above, a platform three levels higher and two rows nearer the
  // camera sits exactly over the one behind it, so a twin branch that returns south of the branch it left hides that branch's
  // last tile but one; one such side is unavoidable in any turn. The crown hides a slope tile right behind (north of) it the same
  // way, and the trunk drawn on above the crown hides whatever climbs north of it up there, so the last side never comes from
  // the north. Turns 0 and 1 (three sides: the hidden tile on the first side, at most four levels up; the climb ends from the
  // east or west) and 6 and 7 (four sides: the hidden tile on the second side; the climb ends from the east or west).
  turns: { 3: [0, 1], 4: [6, 7] },
};
// Tall spires again (Tim, 2026-11-05: "For trees, let's keep it as it was before. I like having tall spires"). Version 18
// raised a spire's shortest side to four tiles (`specs`), so few spots took a spire and compact trees grew in their place (39
// spires, 121 compact and 1 grove in 150 trees, where versions 14 to 17 grew 62, 90 and 8), and a grove gave up its spot when
// its first walk ran under the greater tree's branches or walled ground off. From landscape version 19 every version 18 rule
// holds (readable turns, open and cleared hop gaps, perches in the open, the trunk's strip cleared, slope knots, nothing where the
// Far Sleep dreams), and a section tries, in order: a grove (`forms`, `tries`, `greaterTries`; a greater tree whose walk lies
// under its branches or walls ground off is passed over for the next spot), a tall spire (every side at least `specs.tall`
// reach), a spire (the earlier three-tile reach, but the second side of a four-sided tree keeps four: `least`), then a compact
// tree; each spot in every readable turn (`allTurns`, the hashed turn first). Measured over 850 trees on three seeds: 348
// spires, 472 compact, 30 groves (versions 14 to 17: 418, 390, 42; version 18 about 1 spire in 4 and almost no groves), every
// one climbed to its crown. Version 18 and older sections keep their trees exactly.
export const TREES_V19 = {
  version: 19, allTurns: true,
  forms: [["grove", 1]], // every section tries a grove first (most spots cannot take one), then a spire, then a compact tree
  specs: { tall: { trunk: 3, sides: [4], reach: [4, 7] }, spire: { trunk: 3, sides: [4], reach: [3, 7], least: { 4: [3, 4, 3, 3] } }, compact: { trunk: [2, 3], sides: [3], reach: [3, 5] }, lesser: { trunk: [2, 3], sides: [3], reach: [3, 4] }, greater: { trunk: 3, sides: [3, 4], reach: [3, 5], least: { 4: [3, 4, 3, 3] } } },
  // `least`, by number of sides: the second side of a four-sided tree keeps four tiles (at three, the corner knot before it is
  // drawn over as well as the one tile its twin nearer the camera always covers; the other sides may be three)
  tries: { spire: 80, grove: 480 }, greaterTries: 240, // spots tried for a grove's first tree, and for its second (version 18: 240 and 120)
};
// The last spires back (Tim, 2026-11-05: "sure, we can have those two hidden climb tiles... if it doesn't break the tree — it
// doesn't make the user feel like they're going to die, or unsure how to traverse it concretely — then we can put them in").
// Version 19's `least` kept the second side of a four-sided tree at four tiles, because at three the corner knot before it is
// drawn over by the branch that returns two rows nearer the camera (and the next step south of it), and that cost about one
// spire in six. From landscape version 20 every side may be three tiles again (no `least`), and the knot is drawn: a walkable
// tile that later wood hides whole is painted again over the far wood, with the steps beside it painted back over it, when that
// shows it without hiding anything else (`canopyRepaint`, every tree, rendering only). And a tree is laid only when, so drawn,
// every climb tile shows but the one twin-covered tile a tree always has (`readable`); otherwise the spot is passed over.
export const TREES_V20 = {
  ...TREES_V19, version: 20,
  specs: { tall: TREES_V19.specs.tall, spire: { trunk: 3, sides: [4], reach: [3, 7] }, compact: TREES_V19.specs.compact, lesser: TREES_V19.specs.lesser, greater: { trunk: 3, sides: [3, 4], reach: [3, 5] } },
  readable: { perTree: 1 }, // walkable tiles a laid tree may leave hidden, per tree (the tile its twin tip sits exactly over)
};
// The canopy grove (Tim, 2026-11-05: "a grove where there's multiple great trees and they make like a canopy area up above the
// floor, where the floor is kind of invisible. But you can walk around and jump between great trees; it's like a platform up
// there... If they fall off they'll die, or their glider will get deployed... Maybe there's only one tree to access the whole
// larger area above there. It doesn't have to be offered in every grove, but it should be a possibility"). Tree generator
// version 21, on ground first seen at landscape version 22 (`since`); landscape 21 and older keep their trees exactly.
// - The two-tile hop fixed. A grove's canopy walk took a hop on any straight run, so its gap could fall on a buttress root
//   (tree ground, but blocked: no hop crosses it) and the greater tree could not be reached at all (GROVE3 447,17 at landscape
//   21); and two walk platforms could face each other across two open tiles, a hop a sky jump makes from the tile's middle but
//   not from its far edge (2.64 tiles against 3: −.36), which the shortest route took (CANOPY631 290,15). From version 21 a walk
//   hops only over open ground (`walkGapOpen`, as the climbs have since version 18), and no tree is laid where two of its
//   platforms face each other across `longGap` open tiles a hop would try (`longGapAt`); the spot is passed over.
// - The canopy grove (form "canopy"): a hashed `share` of the tree sections try it before the grove. One access tree is climbed
//   round its trunk (a lesser tree's climb); from its crown, bridges of branch wood (`bridge`) run out level, at crown height, to
//   the crowns of `crowns` more great trees, whose trunks nothing climbs: each bridge leaves a crown already laid for the nearest
//   spot a new crown fits, hops a one-tile gap of open ground on its straight runs (a level hop, so it lands either way), and some
//   ramp a level up or down on a slope tile (`ramp`). The last crown laid carries the door and the Crown Rest. Every bridge tile is
//   a sky platform at fall height: off its side is the fall the rules give (death, or the glider's freefall once it is found on
//   the access crown). Laid only where the climb, every bridge and every crown read as drawn (`readableTree`), nothing walls the
//   ground off, and no two-tile gap tempts a hop. Bounded: at most 1 + crowns[1] trees and `layouts` reachability checks a section.
export const TREES_V21 = {
  ...TREES_V20, version: 21, since: 22, // since: the landscape version this generator starts at
  walkGapOpen: true, longGap: 2, // gap tiles a sky jump makes only from the launching tile's middle (JUMP.sky: 2.64 tiles; a test keeps it so)
  canopy: {
    share: .12, // of the tree sections (hashed per section) that try a canopy grove first; the rest begin with the grove as before
    access: { trunk: [2, 3], sides: [3], reach: [3, 4] }, // the one tree climbed to the canopy (a grove's lesser tree)
    minTop: 18, // the access crown at least this high (the ground has faded to sky by then: renderer.ts SKY)
    crowns: [2, 4], // great trees whose crowns the bridges join, besides the access tree; fewer than crowns[0] fit: no canopy grove
    trunk: [2, 3], // a crown tree's trunk square
    bridge: { min: 2, max: 9, gapEvery: 3, ramp: .35, rampMin: 5 }, // tiles; a gap at most every gapEvery platforms; ramp: the share of bridges of rampMin tiles or more that ramp a level
    tries: 160, crownTries: 120, layouts: 24, // access spots; spots tried for each crown; reachability checks a section
  },
};
// The broad tree (Tim, 2026-12-23, on the crown of the tree his Rite of Ascendancy raised: "there's no expansive platform...
// the branches are very stick-like, hard to navigate, hard to climb... nothing about climbing this tree is stable"; a tall tree's
// top should be walkable, its limbs like broad walkable boughs). Tree generator version 22, on ground first seen at landscape
// version 38 (`since`), and on a Rite of Ascendancy's tree raised from now on (ascendancy.ts ASCENDANCY.treeVersion). Every
// section that grows a great tree tries, before the forms of version 21 (after a canopy grove where its share falls), a broad
// tree: a trunk `trunk` tiles square (its crown a deck of trunk × trunk tiles where a spire's is 3 × 3), climbed round three or
// four sides on limbs `width` tiles wide, rising a level a tile, both limbs of a side joined at their tips by a bough walked
// one level up across the gap (no hop anywhere: the whole climb is walked, once a jump has put the Wayfarer on the first limb);
// a knot at each corner turns onto the next side, and the last limb ends one step under the crown. Where none fits, the
// forms of version 21 follow exactly as before, so trees grow where they did. Bounded: `layouts` reachability checks a section
// of its own, every spot tried in every readable turn (TREES_V18.turns) as version 19's spires are.
export const TREES_V22 = {
  version: 22, since: 38,
  broad: { trunk: 4, width: 2, sides: [3, 4], reach: [3, 8] },
  minTop: 28, // a broad tree shorter than this is passed over (Tim, 2026-11-05: great trees keep plenty of tall spires)
  layouts: 30,
  readable: { perTree: 4 }, // walkable tiles a broad tree may leave hidden in the ordinary view (a two-wide limb's twin covers its outer column at one tip)
};
// The canopy layer (Tim, 2026-12-23: "so they feel like actual habitats, things we can walk on and walk around. The top can be bigger
// than the base; it probably should be... they're essentially separate levels: a platform and ground that we draw up there"). Tree
// generator version 23, on ground first seen at landscape version 39 (`since`), and on a Rite of Ascendancy's tree raised or woken
// from now on (ascendancy.ts). A tree (every form but the canopy grove) carries, besides its tiles, a layer of walkable platform
// cells at their own heights over the ground (`map.canopyDecks`: decks of { id, level, cells }, each cell a tile index; the tile and
// its ground below are untouched, and ground creatures walk on under it). The game stands on them as it stands on a roof deck
// (roof-decks.ts roofDeckIndex reads them: falls, jumps, exact resume, the edge), walking on from the crown at its own level.
// - the crown deck (`deck`): an irregular round of cells about the trunk, `radius` tiles from its middle, uneven by `lobes`, at the
//   crown's level, a share of it (`terrace`, one hashed side) a level lower, with a few `holes`;
// - walkways (`walks`): `count` paths `len` cells long winding out from the deck's edge, a level down (or up) every `every` cells,
//   each ending in a little landing (`landing` square);
// - never over a blocked tile, a structure, the trunk, or a limb within `headroom` levels of the crown (the climb keeps its air);
//   never within `margin` of the section's edge; every cell reached from the crown by steps of a level at most; at most `max` cells.
export const TREES_V23 = {
  version: 23, since: 39,
  deck: { radius: [4.6, 7.2], lobes: 7, terrace: .45, holes: [1, 3], headroom: 4 },
  walks: { count: [2, 3], len: [4, 8], every: 3, landing: 2 },
  margin: 2, max: 260,
};
// Branch paths with structure (Tim, 2026-12-23: "the branches can have interesting paths... let's see how far we can push it"; the paths
// of the great trees he pointed to as a feel: limbs walked down as well as up, forks, loops, ways that cross over and under one
// another, landings to rest on and a view at the end). Tree generator version 24, on ground first seen at landscape version 40
// (`since`), and on a Rite of Ascendancy's tree raised or woken from now on (ascendancy.ts). The crown deck is version 23's, cell for
// cell; in place of its walkways the layer grows a network of limbs (`layCanopyNetwork`):
// - `limbs`: `count` primary limbs (one more on a crown `tall` levels or higher), spread round the deck, each `len` cells out from its
//   edge, bending as it goes (`wobble`), walked a level down every `every` cells (a `rise` share climb instead, to a high lookout);
//   a heading the section's edge or the wood blocks is turned a little either way (`turns`, in parts of the share between limbs);
// - `fork`: a `chance` share of them fork `at` cells out, the fork `len` cells on at right angles, with a rest landing (`landing`
//   square) at the fork;
// - `vista`: a square landing at every limb's tip, the view from the end of the branch;
// - `loop`: up to `max` cross limbs joining neighbouring limbs far out (`len` cells), so the network has rings and more than one way;
// - `rejoin`: up to `max` limbs walked down from the network to the tree's own climb (or a grove's other tree), `drop` levels under
//   the crown, joining the wood at its level: a way back down, and the climb walked under the limb where it crosses over;
// - every cell `clear` levels over any wood or hill under it, and beside wood only within a level (walked on) or `clear` from it
//   (plainly a drop, never a step that looks walkable and is not); a limb touches no other limb but where it is meant to join;
// - `margin` and `max` as version 23. Bounded: a few breadth-first passes over the 32 × 32 section, once per section.
export const TREES_V24 = {
  version: 24, since: 40,
  limbs: { count: [3, 4], tall: 40, more: 1, len: [6, 11], min: 4, every: [2, 3], rise: .25, wobble: .55, turns: [0, .5, -.5, 1, -1] },
  fork: { chance: .75, at: [2, 4], len: [3, 6], every: [2, 4], flat: .35, landing: 2 },
  vista: 3,
  loop: { max: 2, len: [2, 12] },
  rejoin: { max: 2, drop: [2, 16], tries: 40, len: 24 },
  clear: 3,
  margin: 2, max: 340,
};
// Bigger, layered canopies (Tim, 2026-12-23: "the canopies can have longer, larger floors or different features... depending on how
// large they are"; round 2 of six). Tree generator version 25, on ground first seen at landscape version 41, and on a Rite tree raised
// or woken from now on. A tree's size (`size`: its crown's height over `base`, and its trunk's girth over `girth`) scales its crown deck
// (`scale` per point, at most `maxScale`), its limbs' length (`len`) and their number (one more from `more`); the network is version
// 24's (layCanopyNetwork) on the larger deck, up to `max` cells. Then the biggest trees (`tiers.from`: one upper tier at the first size,
// two at the second) grow upper floors (`layCanopyTiers`): each a lobed round `gap` levels over the one below, `radius` of the deck's
// size, its middle moved `offset` of it to one side, so part of it stands over the floor below (two cells on one tile, at levels `gap`
// apart: the ways over and under one another) and part over open air; never over the trunk (a light well over the crown); kept to
// `min` cells or more, at most `per` on one tile (`stack`), and reached by a stair: a limb `stair.min` cells or more from the floor
// below, a level a cell at most, routed breadth first over open air (or `clear` over the floor under it). Every cell keeps version 24's
// rules (`clear` over or beside wood; beside the layer of any tier within a level or `clear` from it; same tier within a level).
export const TREES_V25 = {
  version: 25, since: 41,
  size: { base: 30, girth: 3, height: 1, perGirth: 6 }, // a tree's size: (top - base) * height + (trunk - girth) * perGirth
  scale: { per: .012, maxScale: 1.45 }, // the deck's radius: 1 + per × size (never under 1)
  len: { per: .015, max: 1.5 }, more: 14, // limbs: their length × (1 + per × size), and one more limb at this size
  max: 400, // cells of the network's tier
  tiers: { from: [7, 14], gap: 3, offset: .55, min: 14, per: 2, max: [90, 60], stair: { min: 5, tries: 80, len: 22 },
    // a floor of `pads` rounds (`count`, each `radius` tiles, their middles `spread` of the deck's mean radius from the floor's middle),
    // never more than `share` of the crown deck under it (Tim's sheet review: "a huge flat green blanket"), with `openings` holes in it
    pads: { count: [3, 5], radius: [1.5, 2.6], spread: [.25, .8] }, share: .35, openings: [1, 3] },
};
// Connected canopies (Tim, 2026-12-23: "we're supposed to have trees with multiple canopies... multiple trees connected"; round 3 of
// six). Tree generator version 26, on ground first seen at landscape version 42, and on a Rite tree raised or woken from now on. A
// `share` of the great-tree sections (hashed) grow a grove: besides the climbed tree, `trees` companion trees stand in the same section
// (a grove lives within one section: its trees, decks and bridges are laid with the section and need nothing from a neighbour), their
// trunks `trunk` square on open ground a tile clear of any wood, their centres `dist` from the climbed trunk's, their crowns `top`
// levels from the climbed crown (never level with it: the climbed crown alone is "the crown" to the door, the rest and the warp). No
// trunk of theirs is climbed; each wears a crown deck of its own (`deck`: a lobed round about the trunk at its crown's level), and the
// canopies join into one walkable canopy:
// - a crown a level from the climbed crown's, near enough, meets it in a shared deck (`shared`: a saddle of cells `width` wide along the
//   line between the two trunks, each at the level of the nearer crown, so the two decks run into one another a level apart at most);
// - otherwise, and once more where it fits, a bridge: a limb bough routed breadth first over open air from a deck already joined to the
//   companion's deck, `len` cells, laid a level a cell at most; a `sag` share sag `depth` levels under the straight line in the middle
//   (a long bough bowed under its own weight), an `arch` share rise over it (a natural arch between crowns), the rest run even; `extra`
//   more bridges where they fit (crown to crown, or a second way to the climbed tree), so a grove has rings;
// - each companion grows `limbs` short limbs of its own out from its deck, with a vista at the tip.
// A companion its decks cannot join is taken up again, trunk and all. Every cell keeps version 24's and 25's rules; `max` cells on the
// network's tier for a grove. Bounded: `tries` spots and `layouts` reachability checks a section, once per section.
export const TREES_V26 = {
  version: 26, since: 42,
  grove: { share: .4, trees: [1, 3], trunk: [2, 3], dist: [8, 15], margin: 4, ring: 1, apart: 7, minTop: 16, gap: 2,
    top: [-4, -3, -2, -1, -1, 1, 1, 2], // a companion's crown, levels from the climbed crown (hashed from this list)
    tries: 40, layouts: 16,
    deck: { radius: [2.8, 4.4], lobes: 6, min: 10 },
    shared: { width: 3 },
    bridge: { len: [2, 16], sag: .45, arch: .2, depth: [1, 3], extra: 2 },
    limbs: { count: [1, 2], len: [3, 6], every: [2, 3] } },
  max: 560, // cells of the network's tier for a grove (TREES_V25: 400 for one tree)
};
// Features up top (Tim, 2026-12-23: "the canopies can have... different features and stuff up there, depending on how large they are";
// round 4 of six). Tree generator version 27, on ground first seen at landscape version 43, and on a Rite tree raised or woken from
// now on. After the layer, its tiers and its grove are laid, `count` features (by the tree's size, `size` thresholds; one more for each
// joined companion, at most `max`) are set on the canopy, one of a kind, chosen by `weights` (hashed), each on a cell its kind fits:
// - `cache` (a chest: the game's own loot, once), `nest` (gathered once: `nest.marks` and `nest.draught`), `pool` (a rain pool: drink
//   for `pool.heal` of your health, as often as you like), `shrine` (a small grove shrine: rest to full and a lore glimpse once), on a
//   deck cell (the crown deck, a companion's crown, a shared deck or an upper floor) with its four neighbours at its level, `spacing`
//   from any other feature, never beside the climbed trunk (where the climb arrives);
// - `lookout` (charts `lookout.radius` sections round the section on the Atlas, once), on a vista or the highest deck;
// - `vine` (a vine down from a vista to the ground below: Act to climb down it, no fall), on a vista's rim cell whose ground below has a
//   tile reached from the plaza within `vine.reach` tiles (kept on the object, `to`).
// Objects carry `deckLevel` and `deckTier` (reached only from within a level of that height: game.ts reachOf) and `canopyFeature`.
// Bounded: one pass over the layer's cells a feature, once per section.
export const TREES_V27 = {
  version: 27, since: 43,
  grove: { share: .62, tries: 60, layouts: 24, margin: 3 }, // over TREES_V26.grove: groves on about half the great-tree sites (Tim: "make groves more common too")
  features: { size: [0, 4, 8, 14], count: [1, 2, 3, 4], perCompanion: 1, max: 5, spacing: 3,
    weights: [["cache", 3], ["nest", 3], ["pool", 2], ["shrine", 2], ["lookout", 2], ["vine", 3]],
    nest: { marks: 25, draught: 1 }, pool: { heal: .35 }, lookout: { radius: 2 }, vine: { reach: 6 } },
};
// Version 28 (landscape 44; Tim, 2026-12-23: "we basically had like trees, tree people, or some creatures up there? That's fine... a
// flourishing environment"): after the features, life up there (canopy-life.ts layCanopyLife: CANOPY_LIFE's creatures by the
// tree's size, on the spots they suit, and on a bigger crown or a grove a small settlement of the Bowerkin). The layer, its cells,
// paths and features are exactly version 27's; only map.canopyLife and the folk's objects are added.
export const TREES_V28 = { version: 28, since: 44 };
// Version 29 (landscape 45; Tim, 2026-12-24: "the tree canopies with the towns can feel safe"): a tree or grove that holds a
// settlement of the Bowerkin lays no hostile canopy creatures (canopy-life.ts layCanopyLife `safe`); a tree without one keeps them,
// laid exactly as version 28 lays them. Nothing else changes.
export const TREES_V29 = { version: 29, since: 45 };
// After every generation step (game.ts loadArea): a cell over a tile something later laid there (a castle's wall, a building) is
// struck off, with any cell no longer reached from the crown a level at a time; the decks are joined again. The same each load.
export function mendCanopyLayer(map) { const r = mendSplitLayer(map); mendCanopyFeatures(map); mendCanopyLife(map); return r; } // TREES_V27: the features go with their cells (TREES_V28: and the folk and creatures)
// Land decks (landform-decks.ts, landscape 46: decks with a `kind` of their own on the same layer) are mended by their own rule
// (mendLandDecks) and the tree's decks by the tree's (from its crown); a layer with no land deck takes the tree's path alone, as before.
function mendSplitLayer(map) {
  const D = map?.canopyDecks; if (!Array.isArray(D) || !D.some(landDeckKind)) return mendCanopyLayerCells(map);
  const land = D.filter(landDeckKind), tree = D.filter((d) => !landDeckKind(d)), kept = mendLandDecks(map, land);
  if (tree.length) map.canopyDecks = tree; else delete map.canopyDecks;
  const r = tree.length ? mendCanopyLayerCells(map) : false, all = [...(map.canopyDecks || []), ...kept];
  if (all.length) map.canopyDecks = all; else delete map.canopyDecks;
  return r || kept.length !== land.length;
}
function mendCanopyLayerCells(map) {
  const D = map?.canopyDecks, c = map?.canopy; if (Array.isArray(D) && !c) { delete map.canopyDecks; delete map.canopyPaths; return true; } // the tree itself struck off since (a castle's quarter laid over it): its layer goes with it (review of 1390)
  if (!Array.isArray(D) || !D.length || !c) return false; if (D.some((d) => d.tier)) return mendCanopyTiers(map); const top = Number(c.top) || 0, x0 = c.x0, y0 = c.y0, N = c.size;
  const level = new Map(); for (const d of D) for (const i of d.cells || []) { const t = map.tiles[i]; if (t && !t.blocked && t.kind !== "canopyTrunk" && !t.structure && !t.buildingId) level.set(i, d.level); }
  smoothCanopyLevels(level, x0 + N / 2, y0 + N / 2); // never two levels apart side by side
  const N4 = [[1, 0], [0, 1], [-1, 0], [0, -1]], trunk = (x, y) => x >= x0 && y >= y0 && x < x0 + N && y < y0 + N, seen = new Set(), q = [];
  for (const [i, lv] of level) { const x = i % 32, y = Math.floor(i / 32); if (lv >= top - 1 && N4.some(([dx, dy]) => trunk(x + dx, y + dy))) { seen.add(i); q.push(i); } }
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % 32, y = Math.floor(i / 32); for (const [dx, dy] of N4) { const j = idx(x + dx, y + dy); if (x + dx >= 0 && x + dx < 32 && level.has(j) && !seen.has(j) && Math.abs(level.get(j) - level.get(i)) <= 1) { seen.add(j); q.push(j); } } }
  const before = D.reduce((n, d) => n + (d.cells?.length || 0), 0); if (seen.size === before) return false;
  const rx = Number(String(D[0].id).split("-")[2]) || 0, ry = Number(String(D[0].id).split("-")[3]) || 0;
  if (seen.size < 12) { delete map.canopyDecks; delete map.canopyPaths; return true; }
  map.canopyDecks = groupCanopyDecks([...seen].sort((a, b) => a - b), level, rx, ry);
  if (Array.isArray(map.canopyPaths)) map.canopyPaths = keepCanopyPaths(map.canopyPaths, seen); // TREES_V24: the network's drawing keeps to the cells left
  return true;
}
// mendCanopyLayer for a layer with upper tiers (TREES_V25): the same, tier by tier, and reached from the crown a level at a time across
// tiers (a stair's foot on the tier below). Cells are keyed tier × 1024 + tile.
function mendCanopyTiers(map) {
  const D = map.canopyDecks, c = map.canopy, top = Number(c.top) || 0, x0 = c.x0, y0 = c.y0, N = c.size, n = D.reduce((k, d) => Math.max(k, d.tier || 0), 0) + 1;
  const tiers = Array.from({ length: n }, () => new Map()); for (const d of D) for (const i of d.cells || []) { const t = map.tiles[i]; if (t && !t.blocked && t.kind !== "canopyTrunk" && !t.structure && !t.buildingId) tiers[d.tier || 0].set(i, d.level); }
  for (const L of tiers) smoothCanopyLevels(L, x0 + N / 2, y0 + N / 2);
  const N4 = [[1, 0], [0, 1], [-1, 0], [0, -1]], trunk = (x, y) => x >= x0 && y >= y0 && x < x0 + N && y < y0 + N, seen = new Set(), q = [];
  for (const [i, lv] of tiers[0]) { const x = i % 32, y = Math.floor(i / 32); if (lv >= top - 1 && N4.some(([dx, dy]) => trunk(x + dx, y + dy))) { seen.add(i); q.push(i); } }
  for (let k = 0; k < q.length; k++) { const key = q[k], t = Math.floor(key / 1024), i = key % 1024, x = i % 32, y = Math.floor(i / 32), lv = tiers[t].get(i);
    for (const [dx, dy] of N4) { if (x + dx < 0 || x + dx > 31) continue; const j = idx(x + dx, y + dy); for (let u = 0; u < n; u++) { const kj = u * 1024 + j; if (tiers[u].has(j) && !seen.has(kj) && Math.abs(tiers[u].get(j) - lv) <= 1) { seen.add(kj); q.push(kj); } } } }
  const before = D.reduce((k, d) => k + (d.cells?.length || 0), 0); if (seen.size === before) return false;
  const rx = Number(String(D[0].id).split("-")[2]) || 0, ry = Number(String(D[0].id).split("-")[3]) || 0, decks = [];
  for (let t = 0; t < n; t++) { const cells = [...tiers[t].keys()].filter((i) => seen.has(t * 1024 + i)).sort((a, b) => a - b); if (!cells.length) continue; const g = groupCanopyDecks(cells, tiers[t], rx, ry); decks.push(...(t ? g.map((d, k) => ({ ...d, id: `canopy-deck-${rx}-${ry}-t${t}-${k}`, tier: t })) : g)); }
  if (decks.reduce((k, d) => k + d.cells.length, 0) < 12) { delete map.canopyDecks; delete map.canopyPaths; return true; }
  map.canopyDecks = decks;
  if (Array.isArray(map.canopyPaths)) { const out = []; for (let t = 0; t < n; t++) { const kept = new Set([...tiers[t].keys()].filter((i) => seen.has(t * 1024 + i))); out.push(...keepCanopyPaths(map.canopyPaths.filter((p) => (p.tier || 0) === t).map((p) => p.kind === "stair" && !seen.has((t - 1) * 1024 + p.cells[p.cells.length - 1]) ? { ...p, cells: p.cells.slice(0, -1) } : p), new Set([...kept, ...map.canopyPaths.filter((p) => p.kind === "stair" && p.tier === t).map((p) => p.cells[p.cells.length - 1]).filter((i) => seen.has((t - 1) * 1024 + i))]))); } map.canopyPaths = out; } // a stair's foot is the tier below's
  return true;
}
// No two layer cells side by side two levels or more apart (review of 1387: a walkway that wound back beside the deck or a lower
// walkway left a step the canopy rule refuses, and the refused step was a fall from the deck's height). While such a pair is left,
// the cell of it farther from the trunk's middle is struck off (a walkway's, never the crown deck's own before its edge); the
// reachability pass after drops what that cuts away. Pure on `level` (tile index -> level); at most one pass a struck cell.
export function smoothCanopyLevels(level, cx, cy) {
  const N4 = [[1, 0], [0, 1], [-1, 0], [0, -1]], far = (i) => Math.hypot(i % 32 + .5 - cx, Math.floor(i / 32) + .5 - cy);
  for (let guard = 0; guard < 400; guard++) { let worst = null;
    for (const [i, lv] of level) { const x = i % 32, y = Math.floor(i / 32); for (const [dx, dy] of N4) { if (x + dx < 0 || x + dx > 31) continue; const j = idx(x + dx, y + dy); if (!level.has(j) || Math.abs(level.get(j) - lv) < 2) continue;
      const out = far(i) > far(j) || (far(i) === far(j) && i > j) ? i : j; if (worst == null || far(out) > far(worst) || (far(out) === far(worst) && out > worst)) worst = out; } }
    if (worst == null) return level; level.delete(worst); }
  return level;
}
function groupCanopyDecks(cells, level, rx, ry) {
  const N4 = [[1, 0], [0, 1], [-1, 0], [0, -1]], decks = [], owner = new Map(), cellSet = new Set(cells);
  for (const i of cells) { if (owner.has(i)) continue; const lv = level.get(i), d = { id: `canopy-deck-${rx}-${ry}-${decks.length}`, level: lv, cells: [] }, st = [i]; owner.set(i, d);
    while (st.length) { const c = st.pop(); d.cells.push(c); const x = c % 32, y = Math.floor(c / 32); for (const [dx, dy] of N4) { if (x + dx < 0 || x + dx > 31) continue; const j = idx(x + dx, y + dy); if (cellSet.has(j) && !owner.has(j) && level.get(j) === lv) { owner.set(j, d); st.push(j); } } }
    d.cells.sort((a, b) => a - b); decks.push(d); }
  return decks;
}
// The crown deck of TREES_V23 (and, unchanged, of TREES_V24): its cells' levels after the holes, with the helpers the walkways use.
function canopyCrownDeck(map, seed, rx, ry, tree, scale = 1) { // scale: TREES_V25's deck for a taller, broader tree (1: version 23's, exactly)
  const L = TREES_V23, h = (k) => hashSeed(`${seed}:canopy-layer:v23:${rx}:${ry}:${k}`), top = tree.top, N = tree.N ?? tree.size, x0 = tree.tx ?? tree.x0, y0 = tree.ty ?? tree.y0, cx = x0 + N / 2, cy = y0 + N / 2;
  const at = (x, y) => map.tiles[idx(x, y)], trunk = (x, y) => x >= x0 && y >= y0 && x < x0 + N && y < y0 + N;
  const ok = (x, y) => { if (x < L.margin || y < L.margin || x > 31 - L.margin || y > 31 - L.margin || trunk(x, y)) return false; const t = at(x, y); return !!t && !t.blocked && t.kind !== "canopyTrunk" && !t.structure && !t.buildingId && !t.environment && !(t.canopy && (t.elev || 0) > top - L.deck.headroom) && !((t.elev || 0) > top - L.deck.headroom); };
  const lobe = Array.from({ length: L.deck.lobes }, (_, k) => (L.deck.radius[0] + (L.deck.radius[1] - L.deck.radius[0]) * ((h(`lobe${k}`) % 1000) / 1000)) * scale);
  const R = (a) => { const u = ((a / (Math.PI * 2)) % 1 + 1) % 1 * L.deck.lobes, k = Math.floor(u), f = u - k, s = f * f * (3 - 2 * f); return lobe[k] + (lobe[(k + 1) % L.deck.lobes] - lobe[k]) * s; };
  const level = new Map(); // tile index -> level
  const tAng = (h("terrace") % 1000) / 1000 * Math.PI * 2, tWide = .9 + ((h("terraceW") % 1000) / 1000) * .8, terrace = (h("terraceOn") % 1000) / 1000 < L.deck.terrace;
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const dx = x + .5 - cx, dy = y + .5 - cy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx); if (d > R(a) || !ok(x, y)) continue;
    const off = Math.abs(((a - tAng + Math.PI * 3) % (Math.PI * 2)) - Math.PI); level.set(idx(x, y), terrace && off < tWide / 2 && d > N / 2 + 1.6 ? top - 1 : top); }
  // holes, then walkways
  const nh = L.deck.holes[0] + h("holes") % (L.deck.holes[1] - L.deck.holes[0] + 1), keys = [...level.keys()].sort((a, b) => (h(`hole:${a}`) % 997) - (h(`hole:${b}`) % 997));
  let holes = 0; for (const i of keys) { if (holes >= nh) break; const x = i % 32, y = Math.floor(i / 32), d = Math.hypot(x + .5 - cx, y + .5 - cy); if (d < N / 2 + 1.5 || d > R(Math.atan2(y + .5 - cy, x + .5 - cx)) - 1) continue; level.delete(i); holes++; }
  return { L, h, top, N, x0, y0, cx, cy, trunk, ok, level };
}
export function layCanopyLayer(map, seed, rx, ry, tree) {
  const { L, h, top, N, cx, cy, trunk, ok, level } = canopyCrownDeck(map, seed, rx, ry, tree);
  const N4 = [[1, 0], [0, 1], [-1, 0], [0, -1]], nw = L.walks.count[0] + h("walks") % (L.walks.count[1] - L.walks.count[0] + 1);
  for (let k = 0; k < nw && level.size < L.max; k++) {
    const a0 = (h(`walk${k}`) % 1000) / 1000 * Math.PI * 2 + k * Math.PI * 2 / nw, len = L.walks.len[0] + h(`walkLen${k}`) % (L.walks.len[1] - L.walks.len[0] + 1), sign = h(`walkSign${k}`) % 3 === 0 ? 1 : -1;
    // from the deck's farthest cell toward a0
    let best = null, bd = -1; for (const [i] of level) { const x = i % 32, y = Math.floor(i / 32), dx = x + .5 - cx, dy = y + .5 - cy, along = dx * Math.cos(a0) + dy * Math.sin(a0) - Math.abs(-dx * Math.sin(a0) + dy * Math.cos(a0)) * 1.5; if (along > bd) { bd = along; best = i; } }
    if (best == null) break; let x = best % 32, y = Math.floor(best / 32), lv = level.get(best), dir = Math.round(a0 / (Math.PI / 2)) & 3; const path = [];
    for (let s2 = 0; s2 < len; s2++) { const turn = h(`turn${k}:${s2}`) % 5; if (s2 > 0 && turn === 0) dir = (dir + 1) & 3; else if (s2 > 0 && turn === 1) dir = (dir + 3) & 3;
      const [dx, dy] = N4[dir], nx = x + dx, ny = y + dy; if (!ok(nx, ny) || level.has(idx(nx, ny))) break; if (s2 > 0 && s2 % L.walks.every === 0) lv += sign; x = nx; y = ny; path.push([x, y, lv]); }
    if (path.length < L.walks.len[0]) continue;
    for (const [px, py, pl] of path) level.set(idx(px, py), pl);
    const [ex, ey, el] = path[path.length - 1]; for (let j = 0; j < L.walks.landing; j++) for (let i = 0; i < L.walks.landing; i++) { const lx = ex + i - (ex > cx ? 0 : L.walks.landing - 1), ly = ey + j - (ey > cy ? 0 : L.walks.landing - 1); if (ok(lx, ly) && !level.has(idx(lx, ly)) && level.size < L.max) level.set(idx(lx, ly), el); }
  }
  smoothCanopyLevels(level, cx, cy); // never two levels apart side by side (review of 1387)
  // keep what the crown reaches by steps of a level at most (the crown is at `top`; the trunk's edge cells next to it)
  const seen = new Set(), q = [];
  for (const [i, lv] of level) { const x = i % 32, y = Math.floor(i / 32); if (lv >= top - 1 && N4.some(([dx, dy]) => trunk(x + dx, y + dy))) { seen.add(i); q.push(i); } }
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % 32, y = Math.floor(i / 32); for (const [dx, dy] of N4) { const j = idx(x + dx, y + dy); if (level.has(j) && !seen.has(j) && Math.abs(level.get(j) - level.get(i)) <= 1) { seen.add(j); q.push(j); } } }
  const cells = [...seen].sort((a, b) => a - b).slice(0, L.max); if (cells.length < 12) { delete map.canopyDecks; return null; }
  // decks: the cells of one level joined edge to edge
  const decks = groupCanopyDecks(cells, level, rx, ry);
  map.canopyDecks = decks;
  return { cells: cells.length, decks: decks.length, top };
}
// TREES_V24's layer: version 23's crown deck, then the limb network over it. Writes map.canopyDecks (as version 23) and
// map.canopyPaths (drawing only: each limb, fork, loop and rejoin as its cells in walking order, and each landing and vista).
export function layCanopyNetwork(map, seed, rx, ry, tree, trees = [tree], opts = null) { // opts (TREES_V25): { scale, len } for a taller, broader tree
  const V = TREES_V24, { top, N, cx, cy, trunk, level } = canopyCrownDeck(map, seed, rx, ry, tree, opts?.scale ?? 1), lenOf = (n) => opts?.len ? Math.round(n * opts.len) : n, MAX = opts?.max ?? V.max;
  const h = (k) => hashSeed(`${seed}:canopy-net:v24:${rx}:${ry}:${k}`), frac = (k) => (h(k) % 1000) / 1000, at = (x, y) => map.tiles[idx(x, y)];
  const W4 = [[1, 0], [0, 1], [-1, 0], [0, -1]], xy = (i) => [i % 32, Math.floor(i / 32)], far = (i) => Math.hypot(i % 32 + .5 - cx, Math.floor(i / 32) + .5 - cy);
  const inside = (x, y) => x >= V.margin && y >= V.margin && x <= 31 - V.margin && y <= 31 - V.margin;
  const wood = (t) => !!t && !t.blocked && (!!t.canopy || (t.elev || 0) > 0);
  const ground = (x, y) => { if (!inside(x, y) || trunk(x, y)) return false; const t = at(x, y); return !!t && !t.blocked && t.kind !== "canopyTrunk" && !t.structure && !t.buildingId && !t.environment; };
  // wood (or a hill) under the cell `clear` down, and beside it within a level or `clear` away
  const woodOk = (x, y, lv) => { const t = at(x, y); if ((t.canopy || (t.elev || 0) > 0) && (t.elev || 0) > Math.min(lv - V.clear, top - TREES_V23.deck.headroom)) return false; // and never in the climb's air under the crown (version 23's headroom)
    for (const [dx, dy] of W4) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X > 31 || Y > 31 || level.has(idx(X, Y))) continue; const u = at(X, Y); if (!wood(u)) continue; const d = Math.abs((u.elev || 0) - lv); if (d >= 2 && d < V.clear) return false; }
    return true; };
  const fits = (x, y, lv) => { if (!ground(x, y) || !woodOk(x, y, lv)) return false; for (const [dx, dy] of W4) { const j = idx(x + dx, y + dy); if (x + dx >= 0 && x + dx < 32 && level.has(j) && Math.abs(level.get(j) - lv) > 1) return false; } return true; };
  for (const i of [...level.keys()]) { const [x, y] = xy(i); if (!woodOk(x, y, level.get(i))) level.delete(i); } // the deck kept off wood it would sit too close to
  const reached = () => { const seen = new Set(), q = []; for (const [i, lv] of level) { const [x, y] = xy(i); if (lv >= top - 1 && W4.some(([dx, dy]) => trunk(x + dx, y + dy))) { seen.add(i); q.push(i); } }
    for (let k = 0; k < q.length; k++) { const i = q[k], [x, y] = xy(i); for (const [dx, dy] of W4) { const j = idx(x + dx, y + dy); if (x + dx >= 0 && x + dx < 32 && level.has(j) && !seen.has(j) && Math.abs(level.get(j) - level.get(i)) <= 1) { seen.add(j); q.push(j); } } }
    return seen; };
  smoothCanopyLevels(level, cx, cy); { const seen = reached(); for (const i of [...level.keys()]) if (!seen.has(i)) level.delete(i); } // the deck as it will be walked, before any limb leaves it
  const owner = new Map(); for (const i of level.keys()) owner.set(i, "deck");
  const paths = [], put = (j, lv, id) => { level.set(j, lv); owner.set(j, id); }, undo = (cells) => { for (const j of cells) { level.delete(j); owner.delete(j); } };
  // may a new cell at (x, y) touch the layer? only its predecessor `prev`, and the owners in `allow` (near its start, or the end it joins)
  const touchOk = (x, y, prev, allow) => W4.every(([dx, dy]) => { const X = x + dx, Y = y + dy; if (X < 0 || X > 31 || Y < 0 || Y > 31) return true; const j = idx(X, Y); return !level.has(j) || j === prev || allow.has(owner.get(j)); });
  // a limb out from cell `from`: bending about its heading, a level `sign` every `every` cells; kept only at `min` cells or more
  const grow = (from, heading, len, sign, every, id, allow, min) => {
    let [x, y] = xy(from), lv = level.get(from), a = heading, prev = from; const cells = [];
    for (let s = 0; s < len && level.size < MAX; s++) {
      a += (frac(`${id}:wob:${s}`) - .5) * V.limbs.wobble; const nl = s > 0 && s % every === 0 ? lv + sign : lv, near = s < 2 ? allow : new Set();
      const ds = W4.map(([dx, dy]) => [dx, dy, dx * Math.cos(a) + dy * Math.sin(a)]).sort((p, q) => q[2] - p[2] || p[0] - q[0] || p[1] - q[1]); let step = null;
      for (const [dx, dy, dot] of ds) { if (dot < -.1) break; const X = x + dx, Y = y + dy, j = idx(X, Y); if (X < 0 || X > 31 || level.has(j) || !fits(X, Y, nl) || !touchOk(X, Y, prev, near)) continue; step = [X, Y, j]; break; }
      if (!step) break; [x, y] = step; lv = nl; put(step[2], lv, id); cells.push(step[2]); prev = step[2];
    }
    if (cells.length < min) { undo(cells); return null; }
    return cells;
  };
  // a square landing of side `n` beside cell `i` (owner `id`), at its level: the first placement that fits whole
  const landing = (i, n, id, toward = null) => { const [x, y] = xy(i), lv = level.get(i), opts = [];
    for (let oy = -n + 1; oy <= 0; oy++) for (let ox = -n + 1; ox <= 0; ox++) opts.push([ox, oy]);
    if (toward) opts.sort((p, q) => -(((p[0] + (n - 1) / 2) * toward[0] + (p[1] + (n - 1) / 2) * toward[1]) - ((q[0] + (n - 1) / 2) * toward[0] + (q[1] + (n - 1) / 2) * toward[1])) || p[0] - q[0] || p[1] - q[1]);
    for (const [ox, oy] of opts) { const add = []; let okAll = true;
      for (let j = 0; j < n && okAll; j++) for (let k = 0; k < n && okAll; k++) { const X = x + ox + k, Y = y + oy + j, c = idx(X, Y); if (c === i || (level.has(c) && owner.get(c) === id && level.get(c) === lv)) continue; if (X < 0 || X > 31 || level.has(c) || !fits(X, Y, lv) || !touchOk(X, Y, i, new Set([id]))) { okAll = false; break; } put(c, lv, id); add.push(c); }
      if (okAll && add.length) return add; undo(add); }
    return null; };
  // breadth first over open ground from the cells `src` (they may touch the owners in `from`), never touching the layer otherwise;
  // `goal(i)` ends it (it may touch the owners in `to`). The path's cells in order, its source cell and the cell it ends beside.
  const route = (src, from, to, goal, maxLen, any = false) => { // any: the path may pass beside the layer (the levels are checked when it is laid)
    const prev = new Int16Array(1024).fill(-2), dist = new Int16Array(1024), srcOf = new Int16Array(1024), q = [];
    const touches = (X, Y, set) => W4.some(([ex, ey]) => { const k = idx(X + ex, Y + ey); return X + ex >= 0 && X + ex <= 31 && Y + ey >= 0 && Y + ey <= 31 && level.has(k) && set.has(owner.get(k)); });
    const open = (X, Y, j, first) => X >= 0 && X <= 31 && Y >= 0 && Y <= 31 && !level.has(j) && ground(X, Y) && (any || W4.every(([ex, ey]) => { const k = idx(X + ex, Y + ey); return X + ex < 0 || X + ex > 31 || Y + ey < 0 || Y + ey > 31 || !level.has(k) || to.has(owner.get(k)) || (first && from.has(owner.get(k))); }));
    for (const s of src) { const [x, y] = xy(s); for (const [dx, dy] of W4) { const X = x + dx, Y = y + dy, j = idx(X, Y); if (X < 0 || X > 31 || Y < 0 || Y > 31 || prev[j] !== -2 || !open(X, Y, j, true)) continue; prev[j] = -1; dist[j] = 1; srcOf[j] = s; q.push(j); } }
    for (let k = 0; k < q.length; k++) { const i = q[k], [x, y] = xy(i), g = goal(i);
      if (g != null) { const cells = []; for (let c = i; c >= 0; c = prev[c]) cells.unshift(c); return { cells, src: srcOf[cells[0]], end: g }; }
      if (dist[i] >= maxLen || touches(x, y, to)) continue; // beside the far end but not where it may join: no further
      for (const [dx, dy] of W4) { const X = x + dx, Y = y + dy, j = idx(X, Y); if (X < 0 || X > 31 || Y < 0 || Y > 31 || prev[j] !== -2 || !open(X, Y, j, false)) continue; prev[j] = i; dist[j] = dist[i] + 1; srcOf[j] = srcOf[i]; q.push(j); } }
    return null; };
  // lay a routed path from level a (beside its source) to level b (beside its end, or at it when `land`): evenly, a level a cell at most
  const layRoute = (r, a, b, id, land) => { const m = r.cells.length, span = land ? m : m + 1; if (Math.abs(b - a) > (land ? m : m + 1)) return null; const laid = [];
    for (let k = 0; k < m; k++) { const lv = a + Math.round((b - a) * (k + 1) / span), [X, Y] = xy(r.cells[k]); if (!fits(X, Y, lv)) { undo(laid); return null; } put(r.cells[k], lv, id); laid.push(r.cells[k]); }
    return laid; };
  // TREES_V26: the grove's other crowns (`comps`: { tx, ty, N, top }, their trunks already laid as wood), each a crown deck of its own,
  // joined to the canopy by a shared deck or a bridge (and `extra` bridges more), with short limbs of its own. Cells not reached from
  // the climbed crown in the end are dropped with the rest of the layer's; what was laid is counted when the layer is kept.
  function layGroveCrowns(comps) {
    const G = TREES_V26.grove, gh = (k) => hashSeed(`${seed}:canopy-grove:v26:${rx}:${ry}:${k}`), gf = (k) => (gh(k) % 1000) / 1000, ids = comps.map((_, k) => `grove${k}`), joined = new Set(["deck"]);
    const info = { ids, shared: [], bridges: [], limbs: 0 }, near4 = (i, set) => { const [x, y] = xy(i); for (const [dx, dy] of W4) { const X = x + dx, Y = y + dy, j = idx(X, Y); if (X >= 0 && X <= 31 && Y >= 0 && Y <= 31 && set.has(owner.get(j))) return j; } return null; };
    const groupOf = (id) => new Set([id, `${id}:shared`]);
    // the cells reached from the climbed crown's deck a level at a time (is a companion joined yet?)
    const linkedTo = (id) => { const seen = new Set(), q = []; for (const [i, o] of owner) if (o === "deck") { seen.add(i); q.push(i); }
      for (let a = 0; a < q.length; a++) { const i = q[a], [x, y] = xy(i); if (owner.get(i) === id) return true; for (const [dx, dy] of W4) { const X = x + dx, Y = y + dy, j = idx(X, Y); if (X >= 0 && X <= 31 && Y >= 0 && Y <= 31 && level.has(j) && !seen.has(j) && Math.abs(level.get(j) - level.get(i)) <= 1) { seen.add(j); q.push(j); } } }
      return false; };
    // a routed bridge laid `shape` (even, sag or arch: `depth` levels off the straight line in its middle), a level a cell at most, from
    // level a beside its source to level b beside its end
    const layShaped = (r, a, b, id, shape, depth) => { const m = r.cells.length, span = m + 1, base = (k) => a + (b - a) * (k + 1) / span, bow = (k) => Math.sin(Math.PI * (k + 1) / span);
      const p = []; let prev = a; for (let k = 0; k < m; k++) { const want = shape === "sag" ? base(k) - depth * bow(k) : shape === "arch" ? base(k) + depth * bow(k) : base(k), v = Math.max(prev - 1, Math.min(prev + 1, Math.round(want))); p.push(v); prev = v; }
      let next = b; for (let k = m - 1; k >= 0; k--) { p[k] = Math.max(next - 1, Math.min(next + 1, p[k])); next = p[k]; }
      if (Math.abs(p[0] - a) > 1 || p.some((v, k) => k && Math.abs(v - p[k - 1]) > 1)) return null;
      if (shape !== "even" && p.every((v, k) => Math.abs(v - Math.round(base(k))) < 1)) return null; // too short to bow: an even bough
      const laid = []; for (let k = 0; k < m; k++) { const [X, Y] = xy(r.cells[k]); if (!fits(X, Y, p[k])) { undo(laid); return null; } put(r.cells[k], p[k], id); laid.push(r.cells[k]); }
      return laid; };
    // a bridge's route as a stair of cells along the straight line between its ends (swept, a long diagonal bough rather than an L), where
    // every cell is open ground beside no other cell of the layer but its two ends' owners; else the route as found
    const stairs = (cells, from, to) => { const m = cells.length; if (m < 3) return cells; const [ax, ay] = xy(cells[0]), [bx, by] = xy(cells[m - 1]), nx = Math.abs(bx - ax), ny = Math.abs(by - ay); if (nx + ny !== m - 1) return cells;
      const out = [cells[0]]; let x = ax, y = ay, sx = 0, sy = 0; for (let k = 1; k < m - 1; k++) { if ((sx + 1) * ny <= (sy + 1) * nx && sx < nx || sy >= ny) { x += Math.sign(bx - ax); sx++; } else { y += Math.sign(by - ay); sy++; } out.push(idx(x, y)); } out.push(cells[m - 1]);
      const okCell = (i, k) => { const [X, Y] = xy(i); return !level.has(i) && ground(X, Y) && W4.every(([dx, dy]) => { const U = X + dx, V2 = Y + dy, j = idx(U, V2); if (U < 0 || U > 31 || V2 < 0 || V2 > 31 || !level.has(j)) return true; const o = owner.get(j); return (k === 0 && from.has(o)) || (k === m - 1 && to.has(o)); }); };
      return out.every(okCell) ? out : cells; };
    const bridge = (from, to, key, away = []) => { if (level.size + G.bridge.len[1] > MAX) return false;
      const src = [...owner].filter(([i, o]) => from.has(o) && away.every((e) => Math.abs(i % 32 - e % 32) + Math.abs(Math.floor(i / 32) - Math.floor(e / 32)) >= G.apart)).map(([i]) => i); if (!src.length) return false;
      const r0 = route(src, from, to, (i) => near4(i, to), G.bridge.len[1]); if (!r0 || r0.cells.length < G.bridge.len[0]) return false; const r = { ...r0, cells: stairs(r0.cells, from, to) };
      const a = level.get(r.src), b = level.get(r.end), id = `bridge${info.bridges.length}`, u = gf(`${key}:shape`), shape = u < G.bridge.sag ? "sag" : u < G.bridge.sag + G.bridge.arch ? "arch" : "even", depth = pickV(gh(`${key}:depth`), G.bridge.depth);
      for (const sh of shape === "even" ? ["even"] : [shape, "even"]) { const laid = layShaped(r, a, b, id, sh, depth); if (!laid) continue; paths.push({ kind: "bridge", id, shape: sh, cells: [r.src, ...laid, r.end] }); info.bridges.push({ id, shape: sh, from: owner.get(r.src), to: owner.get(r.end), src: r.src, end: r.end }); return true; }
      return false; };
    comps.forEach((c, k) => { const id = ids[k], ccx = c.tx + c.N / 2, ccy = c.ty + c.N / 2, inTrunk = (x, y) => x >= c.tx && y >= c.ty && x < c.tx + c.N && y < c.ty + c.N;
      const lobe = Array.from({ length: G.deck.lobes }, (_, q) => G.deck.radius[0] + (G.deck.radius[1] - G.deck.radius[0]) * gf(`${id}:lobe${q}`)), R = (a) => { const u = ((a / (Math.PI * 2)) % 1 + 1) % 1 * G.deck.lobes, q = Math.floor(u), f = u - q, s = f * f * (3 - 2 * f); return lobe[q] + (lobe[(q + 1) % G.deck.lobes] - lobe[q]) * s; };
      // the climbed crown's deck gives way where the two crowns meet more than a level apart: off this crown's lobes and `gap` cells more
      // (a level a cell for a bridge to walk), and what that cuts off it is dropped
      const dl = Math.abs(c.top - top); if (dl >= 2) { const gap = Math.max(G.gap, dl - 1); for (const [i, o] of [...owner]) { if (o !== "deck") continue; const [x, y] = xy(i); if (Math.hypot(x + .5 - ccx, y + .5 - ccy) <= R(Math.atan2(y + .5 - ccy, x + .5 - ccx)) + gap + .5) { level.delete(i); owner.delete(i); } }
        const kept = reached(); for (const [i, o] of [...owner]) if (o === "deck" && !kept.has(i)) { level.delete(i); owner.delete(i); } }
      // its crown deck: out from the ring round its trunk a cell at a time, within its lobes, at its crown's level
      const q = [], seen = new Set(), cells = []; for (let y = c.ty - 1; y <= c.ty + c.N; y++) for (let x = c.tx - 1; x <= c.tx + c.N; x++) if (!inTrunk(x, y) && x >= 0 && y >= 0 && x <= 31 && y <= 31) { seen.add(idx(x, y)); q.push(idx(x, y)); }
      for (let a = 0; a < q.length && level.size < MAX; a++) { const i = q[a], [x, y] = xy(i); if (Math.hypot(x + .5 - ccx, y + .5 - ccy) > R(Math.atan2(y + .5 - ccy, x + .5 - ccx)) || level.has(i) || !fits(x, y, c.top)) continue;
        put(i, c.top, id); cells.push(i); for (const [dx, dy] of W4) { const X = x + dx, Y = y + dy, j = idx(X, Y); if (X < 0 || X > 31 || Y < 0 || Y > 31 || seen.has(j)) continue; seen.add(j); q.push(j); } }
      if (cells.length < G.deck.min) { undo(cells); return; }
      // a crown a level from the climbed one: a saddle of deck toward it, each cell at the nearer crown's level (a shared deck)
      if (Math.abs(c.top - top) <= 1) { const sh = [], L = Math.hypot(cx - ccx, cy - ccy), ux = (cx - ccx) / L, uy = (cy - ccy) / L;
        for (let s = 0; s <= L * 2 && level.size < MAX; s++) for (let w = -(G.shared.width - 1) / 2; w <= (G.shared.width - 1) / 2; w++) { const px = ccx + ux * s / 2 - uy * w, py = ccy + uy * s / 2 + ux * w, x = Math.floor(px), y = Math.floor(py), i = idx(x, y); if (x < 0 || y < 0 || x > 31 || y > 31 || level.has(i)) continue;
          const lv = Math.hypot(px - ccx, py - ccy) < Math.hypot(px - cx, py - cy) ? c.top : top; if (fits(x, y, lv)) { put(i, lv, `${id}:shared`); sh.push(i); } }
        if (linkedTo(id)) { const meet = cells.filter((i) => near4(i, new Set(["deck"])) != null); info.shared.push({ id, cells: [...sh, ...meet] }); } else undo(sh); } // the saddle and the cells where the two decks meet
      if (linkedTo(id)) joined.add(id);
      else if (bridge(new Set([...joined].flatMap((o) => o === "deck" ? ["deck"] : [...groupOf(o)])), groupOf(id), `b${k}`)) joined.add(id);
      if (!joined.has(id)) return;
      // its own limbs, out from its deck away from the climbed crown, each with a vista at the tip
      const nl = pickV(gh(`${id}:limbs`), G.limbs.count), away = Math.atan2(ccy - cy, ccx - cx);
      for (let j = 0; j < nl; j++) { const lid = `${id}limb${j}`, a0 = away + (nl > 1 ? (j - (nl - 1) / 2) * 1.3 : 0) + (gf(`${lid}:a`) - .5) * .6; let best = null, bd = -Infinity;
        for (const [i, o] of owner) { if (o !== id) continue; const [x, y] = xy(i), dx = x + .5 - ccx, dy = y + .5 - ccy, along = dx * Math.cos(a0) + dy * Math.sin(a0) - Math.abs(-dx * Math.sin(a0) + dy * Math.cos(a0)) * 1.5; if (along > bd || (along === bd && i < best)) { bd = along; best = i; } }
        if (best == null) continue; const cl = grow(best, a0, pickV(gh(`${lid}:len`), G.limbs.len), -1, pickV(gh(`${lid}:every`), G.limbs.every), lid, new Set([id]), 3); if (!cl) continue;
        const tip = cl[cl.length - 1], [tx, ty] = xy(tip), [px, py] = xy(cl[cl.length - 2] ?? best), vista = landing(tip, V.vista - 1, lid, [tx - px, ty - py]);
        paths.push({ kind: "limb", id: lid, cells: [best, ...cl] }); if (vista) paths.push({ kind: "vista", id: lid, cells: [tip, ...vista] }); info.limbs++; } });
    // more bridges where they fit: crown to crown first, then a second way between a companion and the climbed crown, away from the first
    const pairs = []; for (let k = 0; k + 1 < ids.length; k++) pairs.push([ids[k], ids[k + 1]]); for (const id of ids) pairs.push(["deck", id]);
    let extra = 0; for (const [A, B] of pairs) { if (extra >= G.bridge.extra || !joined.has(A) || !joined.has(B)) continue; const ends = info.bridges.filter((b) => (b.from === A || groupOf(A).has(b.from)) && groupOf(B).has(b.to) || (b.from === B || groupOf(B).has(b.from)) && (b.to === A || groupOf(A).has(b.to))).flatMap((b) => [b.src, b.end]);
      if (bridge(A === "deck" ? new Set(["deck"]) : groupOf(A), groupOf(B), `x${A}:${B}`, ends)) extra++; }
    for (const s of info.shared) paths.push({ kind: "shared", id: `${s.id}:shared`, cells: s.cells });
    for (const id of ids) { const cells = [...owner].filter(([, o]) => o === id).map(([i]) => i).sort((a, b) => a - b); if (cells.length) paths.push({ kind: "crown", id, cells }); }
    return info;
  }
  const grove = opts?.grove?.length ? layGroveCrowns(opts.grove) : null; // TREES_V26: the grove's other crowns, joined to this one
  // the primary limbs, spread round the deck, each from the deck's farthest cell toward its heading, with a vista at its tip
  const nl = pickV(h("limbs"), V.limbs.count) + (top >= V.limbs.tall ? V.limbs.more : 0) + (opts?.more || 0), base = frac("spin") * Math.PI * 2, limbs = [];
  for (let k = 0; k < nl; k++) {
    const id = `limb${k}`, sign = frac(`rise${k}`) < V.limbs.rise ? 1 : -1; let cells = null, best = null, a0 = 0;
    for (const turnBy of V.limbs.turns) { // the heading, else a little either side of it (the section's edge, or wood, in the way)
      a0 = base + k * Math.PI * 2 / nl + (frac(`limb${k}`) - .5) * Math.PI / nl + turnBy * Math.PI / nl; best = null; let bd = -Infinity;
      for (const [i, o] of owner) { if (o !== "deck") continue; const [x, y] = xy(i), dx = x + .5 - cx, dy = y + .5 - cy, along = dx * Math.cos(a0) + dy * Math.sin(a0) - Math.abs(-dx * Math.sin(a0) + dy * Math.cos(a0)) * 1.5; if (along > bd || (along === bd && i < best)) { bd = along; best = i; } }
      if (best == null) break; cells = grow(best, a0, lenOf(pickV(h(`len${k}`), V.limbs.len)), sign, pickV(h(`every${k}`), V.limbs.every), id, new Set(["deck"]), V.limbs.min); if (cells) break; }
    if (!cells) continue;
    const tip = cells[cells.length - 1], [tx, ty] = xy(tip), [px, py] = xy(cells[cells.length - 2] ?? best), dir = [tx - px, ty - py];
    const vista = landing(tip, V.vista, id, dir) || landing(tip, V.vista - 1, id, dir);
    limbs.push({ id, a0, cells, sign }); paths.push({ kind: "limb", id, cells: [best, ...cells] }); if (vista) paths.push({ kind: "vista", id, cells: [tip, ...vista] });
  }
  // forks, each with a rest landing where it leaves its limb
  for (const L of limbs) { if (frac(`fork:${L.id}`) >= V.fork.chance) continue; const j = pickV(h(`forkAt:${L.id}`), V.fork.at); if (j >= L.cells.length - 1) continue;
    const node = L.cells[j], [nx, ny] = xy(node), [qx, qy] = xy(L.cells[j - 1] ?? node), side = h(`forkSide:${L.id}`) % 2 ? 1 : -1, dx = nx - qx, dy = ny - qy, fa = Math.atan2(dy, dx) + side * Math.PI / 2;
    const id = `fork:${L.id}`, flat = frac(`forkFlat:${L.id}`) < V.fork.flat, cells = grow(node, fa, pickV(h(`forkLen:${L.id}`), V.fork.len), flat ? 0 : -1, pickV(h(`forkEvery:${L.id}`), V.fork.every), id, new Set([L.id]), 3); if (!cells) continue;
    const rest = landing(node, V.fork.landing, L.id, [-Math.cos(fa), -Math.sin(fa)]); paths.push({ kind: "fork", id, cells: [node, ...cells] }); if (rest) paths.push({ kind: "landing", id, cells: [node, ...rest] });
    const tip = cells[cells.length - 1], vista = landing(tip, V.vista - 1, id, [Math.cos(fa), Math.sin(fa)]); if (vista) paths.push({ kind: "vista", id, cells: [tip, ...vista] });
    L.fork = id; }
  const group = (L) => new Set([L.id, ...(L.fork ? [L.fork] : [])]), groupCells = (G) => [...owner].filter(([, o]) => G.has(o)).map(([i]) => i);
  // loops: neighbouring limbs joined far out
  let loops = 0; const deckR = Math.max(0, ...[...owner].filter(([, o]) => o === "deck").map(([i]) => far(i)));
  for (let k = 0; k < limbs.length && loops < V.loop.max && limbs.length > 2; k++) {
    const A = limbs[(k + pickV(h("loopFrom"), [0, limbs.length - 1])) % limbs.length], B = limbs[(limbs.indexOf(A) + 1) % limbs.length], GA = group(A), GB = group(B);
    const src = groupCells(GA).filter((i) => far(i) > deckR + 1.5), r = route(src, GA, GB, (i) => { const [x, y] = xy(i); for (const [dx, dy] of W4) { const j = idx(x + dx, y + dy); if (x + dx >= 0 && x + dx < 32 && GB.has(owner.get(j)) && far(j) > deckR + 1.5) return j; } return null; }, V.loop.len[1]);
    if (!r || r.cells.length < V.loop.len[0]) continue; const id = `loop${loops}`, laid = layRoute(r, level.get(r.src), level.get(r.end), id, false); if (!laid) continue;
    paths.push({ kind: "loop", id, cells: [r.src, ...laid, r.end] }); loops++; }
  // rejoins: down from the network to a tree's own wood, `drop` levels under the crown (the other trees of a grove first)
  const own = new Set(); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) own.add(idx((tree.tx ?? tree.x0) + i, (tree.ty ?? tree.y0) + j));
  const targets = []; for (let i = 0; i < 1024; i++) { const t = map.tiles[i]; if (!t?.canopy || t.blocked || own.has(i)) continue; const e = t.elev || 0; if (e < top - V.rejoin.drop[1] || e > top - V.rejoin.drop[0]) continue; const [x, y] = xy(i); if (!W4.some(([dx, dy]) => ground(x + dx, y + dy) && !level.has(idx(x + dx, y + dy)) && !map.tiles[idx(x + dx, y + dy)].canopy)) continue; targets.push(i); } // wood with open ground beside it to come in over
  const centres = trees.filter((tr) => tr !== tree && tr && Number.isFinite(tr.tx ?? tr.x0)).map((tr) => [(tr.tx ?? tr.x0) + (tr.N ?? tr.size) / 2, (tr.ty ?? tr.y0) + (tr.N ?? tr.size) / 2]);
  const other = (i) => centres.some(([ox, oy]) => Math.hypot(i % 32 + .5 - ox, Math.floor(i / 32) + .5 - oy) < far(i));
  targets.sort((a, b) => (other(b) ? 1 : 0) - (other(a) ? 1 : 0) || (h(`rejoin:${a}`) % 997) - (h(`rejoin:${b}`) % 997) || a - b);
  let rejoins = 0; const used = new Set();
  for (let t = 0; t < Math.min(targets.length, V.rejoin.tries) && rejoins < V.rejoin.max; t++) {
    const T = targets[t], E = map.tiles[T].elev || 0, [tx, ty] = xy(T);
    const src = [...owner].filter(([i, o]) => !used.has(o) && level.get(i) > E && level.get(i) - E <= Math.abs(i % 32 - tx) + Math.abs(Math.floor(i / 32) - ty) - 1).map(([i]) => i); if (!src.length) continue; // a level a cell at most
    const r = route(src, new Set(), new Set(), (i) => (Math.abs(i % 32 - tx) + Math.abs(Math.floor(i / 32) - ty) === 1 ? T : null), V.rejoin.len, true);
    if (!r) continue; const a = level.get(r.src), id = `rejoin${rejoins}`, laid = layRoute(r, a, E, id, true); if (!laid) continue;
    paths.push({ kind: "rejoin", id, cells: [r.src, ...laid], to: T }); used.add(owner.get(r.src)); rejoins++; }
  smoothCanopyLevels(level, cx, cy); // never two levels apart side by side (a net: the network keeps it already)
  const seen = reached();
  const sorted = [...seen].sort((a, b) => a - b), cells = grove ? sorted : sorted.slice(0, MAX); if (cells.length < 12) { delete map.canopyDecks; delete map.canopyPaths; return null; } // a grove (TREES_V26) keeps every cell it reaches (its parts are bounded as laid; cutting by tile order would cut its ways)
  const kept = new Set(cells); map.canopyDecks = groupCanopyDecks(cells, level, rx, ry);
  map.canopyPaths = keepCanopyPaths(paths, kept);
  const over = cells.filter((i) => { const t = map.tiles[i]; return t.canopy && t.kind !== "canopyTrunk"; }).length;
  const count = (k) => map.canopyPaths.filter((p) => p.kind === k).length;
  const out = { cells: cells.length, decks: map.canopyDecks.length, top, limbs: count("limb"), forks: count("fork"), vistas: count("vista"), loops: count("loop"), rejoins: count("rejoin"), over };
  if (grove) { const crowns = grove.ids.filter((id) => map.canopyPaths.some((p) => p.kind === "crown" && p.id === id)); out.grove = { crowns: crowns.length, joined: crowns, shared: count("shared"), bridges: count("bridge"), sag: map.canopyPaths.filter((p) => p.kind === "bridge" && p.shape === "sag" && !p.cont).length, arch: map.canopyPaths.filter((p) => p.kind === "bridge" && p.shape === "arch" && !p.cont).length }; }
  return out;
}
// TREES_V25's upper tiers over a layer already laid (map.canopyDecks of tier 0, map.canopyPaths): appends the tiers' decks (`tier` t,
// ids `canopy-deck-rx-ry-t<t>-n`) and their stairs (canopyPaths of kind "stair", `tier` t). Returns the tiers laid (0 when none fit).
export function layCanopyTiers(map, seed, rx, ry, tree, count, scale = 1) {
  const V = TREES_V25, T = V.tiers, C24 = TREES_V24, h = (k) => hashSeed(`${seed}:canopy-tiers:v25:${rx}:${ry}:${k}`), frac = (k) => (h(k) % 1000) / 1000, at = (x, y) => map.tiles[idx(x, y)];
  const top = tree.top, N = tree.N ?? tree.size, x0 = tree.tx ?? tree.x0, y0 = tree.ty ?? tree.y0, cx = x0 + N / 2, cy = y0 + N / 2, W4 = [[1, 0], [0, 1], [-1, 0], [0, -1]], xy = (i) => [i % 32, Math.floor(i / 32)];
  const trunk = (x, y) => x >= x0 && y >= y0 && x < x0 + N && y < y0 + N, inside = (x, y) => x >= C24.margin && y >= C24.margin && x <= 31 - C24.margin && y <= 31 - C24.margin;
  const tiers = [new Map()]; for (const d of map.canopyDecks || []) for (const i of d.cells) tiers[0].set(i, d.level);
  if (tiers[0].size < 12) return 0; const deckR = (TREES_V23.deck.radius[0] + TREES_V23.deck.radius[1]) / 2 * scale; // the crown deck's mean radius
  const wood = (t) => !!t && !t.blocked && (!!t.canopy || (t.elev || 0) > 0);
  const ground = (x, y) => { if (!inside(x, y) || trunk(x, y)) return false; const t = at(x, y); return !!t && !t.blocked && t.kind !== "canopyTrunk" && !t.structure && !t.buildingId && !t.environment; };
  const others = (i, tier) => { const out = []; for (let k = 0; k < tiers.length; k++) if (k !== tier && tiers[k].has(i)) out.push(tiers[k].get(i)); return out; };
  const fits = (x, y, lv, tier) => { if (!ground(x, y)) return false; const i = idx(x, y), t = at(x, y);
    if ((t.canopy || (t.elev || 0) > 0) && (t.elev || 0) > Math.min(lv - C24.clear, top - TREES_V23.deck.headroom)) return false; const o = others(i, tier); // and the climb's air under the crown, as version 24 if (o.length >= T.per || o.some((l) => Math.abs(l - lv) < C24.clear)) return false; // over wood and other tiers: `clear` at least
    for (const [dx, dy] of W4) { const X = x + dx, Y = y + dy; if (X < 0 || Y < 0 || X > 31 || Y > 31) continue; const j = idx(X, Y);
      for (let k = 0; k < tiers.length; k++) { if (!tiers[k].has(j)) continue; const d = Math.abs(tiers[k].get(j) - lv); if (k === tier ? d > 1 : d >= 2 && d < C24.clear) return false; }
      const u = at(X, Y); if (wood(u) && !tiers.some((m) => m.has(j) && Math.abs(m.get(j) - lv) <= 1)) { const d = Math.abs((u.elev || 0) - lv); if (d >= 2 && d < C24.clear) return false; } }
    return true; };
  const paths = [], decks = []; let laid = 0;
  for (let t = 1; t <= count; t++) {
    const L = top + T.gap * t, level = new Map(); tiers.push(level); const a0 = frac(`off${t}`) * Math.PI * 2, ox = cx + Math.cos(a0) * deckR * T.offset, oy = cy + Math.sin(a0) * deckR * T.offset, P = T.pads;
    const pads = Array.from({ length: P.count[0] + h(`pads${t}`) % (P.count[1] - P.count[0] + 1) }, (_, k) => { const a = frac(`padA${t}:${k}`) * Math.PI * 2, d = deckR * (P.spread[0] + (P.spread[1] - P.spread[0]) * frac(`padD${t}:${k}`)); return [ox + Math.cos(a) * d, oy + Math.sin(a) * d, P.radius[0] + (P.radius[1] - P.radius[0]) * frac(`padR${t}:${k}`)]; });
    const near = (i) => Math.min(...pads.map(([px, py, pr]) => Math.hypot(i % 32 + .5 - px, Math.floor(i / 32) + .5 - py) / pr)); // under 1: in a pad
    const cand = []; for (let i = 0; i < 1024; i++) if (near(i) <= 1) cand.push(i);
    cand.sort((a, b) => near(a) - near(b) || a - b); // from the pads' middles out
    const crown = [...tiers[0].values()].filter((l) => l >= top - 1).length, cap = Math.floor(crown * T.share); let over = 0;
    for (const i of cand) { if (level.size >= T.max[t - 1]) break; const [x, y] = xy(i); const onDeck = tiers.slice(0, t).some((m) => m.has(i)); if (onDeck && over >= cap) continue; if (fits(x, y, L, t)) { level.set(i, L); if (onDeck) over++; } }
    // openings: a few cells inside it struck, so light and sightlines come through
    const inner = [...level.keys()].filter((i) => { const [x, y] = xy(i); return W4.every(([dx, dy]) => level.has(idx(x + dx, y + dy))); }).sort((a, b) => (h(`open${t}:${a}`) % 997) - (h(`open${t}:${b}`) % 997) || a - b);
    const no = T.openings[0] + h(`opens${t}`) % (T.openings[1] - T.openings[0] + 1); for (const i of inner.slice(0, no)) level.delete(i);
    // keep its largest piece
    const seen = new Set(); let best = []; for (const i of level.keys()) { if (seen.has(i)) continue; const part = [i]; seen.add(i); for (let k = 0; k < part.length; k++) { const [x, y] = xy(part[k]); for (const [dx, dy] of W4) { const j = idx(x + dx, y + dy); if (x + dx >= 0 && x + dx < 32 && level.has(j) && !seen.has(j)) { seen.add(j); part.push(j); } } } if (part.length > best.length) best = part; }
    for (const i of [...level.keys()]) if (!best.includes(i)) level.delete(i);
    if (level.size < T.min) { tiers.pop(); break; }
    // the stair: breadth first from the floor's edge over open ground, `stair.min` cells or more, to a cell of the tier below; laid a level a cell at most
    const below = tiers[t - 1], prev = new Int16Array(1024).fill(-2), dist = new Int16Array(1024), q = [], goals = [], air = (j) => !tiers.some((m) => m.has(j)); // the stair hangs over open air (no tier under or over it)
    for (const i of level.keys()) { const [x, y] = xy(i); for (const [dx, dy] of W4) { const X = x + dx, Y = y + dy, j = idx(X, Y); if (X < 0 || X > 31 || Y < 0 || Y > 31 || prev[j] !== -2 || !air(j) || !ground(X, Y)) continue; prev[j] = -1 - i; dist[j] = 1; q.push(j); } }
    for (let k = 0; k < q.length && goals.length < T.stair.tries; k++) { const i = q[k], [x, y] = xy(i);
      if (dist[i] >= T.stair.min) { const end = W4.map(([dx, dy]) => idx(x + dx, y + dy)).find((j, n) => x + W4[n][0] >= 0 && x + W4[n][0] < 32 && below.has(j) && !level.has(j)); if (end != null) goals.push([i, end]); }
      if (dist[i] >= T.stair.len) continue; for (const [dx, dy] of W4) { const X = x + dx, Y = y + dy, j = idx(X, Y); if (X < 0 || X > 31 || Y < 0 || Y > 31 || prev[j] !== -2 || !air(j) || !ground(X, Y)) continue; prev[j] = i; dist[j] = dist[i] + 1; q.push(j); } }
    goals.sort((a, b) => (h(`stair${t}:${a[0]}`) % 997) - (h(`stair${t}:${b[0]}`) % 997) || a[0] - b[0]);
    let stair = null;
    // each goal tried with the stair's levels even along it, held high then down at its foot, or down first then level (`profiles`)
    const profiles = [(k, m, Lb) => L + Math.round((Lb - L) * (k + 1) / (m + 1)), (k, m, Lb) => Lb + Math.min(L - Lb, Math.max(0, m - k) * Math.sign(L - Lb)) * Math.sign(L - Lb) * Math.sign(L - Lb), (k, m, Lb) => L + Math.max(-Math.abs(L - Lb), -(k + 1)) * Math.sign(L - Lb)];
    for (const [g, end] of goals) { if (stair) break; const cells = []; let c = g; for (; c >= 0; c = prev[c]) cells.unshift(c); const src = -1 - c, m = cells.length, Lb = below.get(end); if (Math.abs(L - Lb) > m + 1) continue;
      for (const lvOf of profiles) { const put = []; let ok = true; for (let k = 0; k < m; k++) { const lv = lvOf(k, m, Lb), [x, y] = xy(cells[k]); if (!fits(x, y, lv, t)) { ok = false; break; } level.set(cells[k], lv); put.push(cells[k]); }
        if (ok && Math.abs(level.get(cells[m - 1]) - Lb) <= 1) { stair = { src, cells, end }; break; } for (const i of put) level.delete(i); } }
    if (!stair) { tiers.pop(); break; }
    paths.push({ kind: "stair", id: `stair${t}`, tier: t, cells: [stair.src, ...stair.cells, stair.end] }, { kind: "floor", id: `floor${t}`, tier: t, cells: [...level.keys()].filter((i) => level.get(i) === L).sort((a, b) => a - b) });
    const D = groupCanopyDecks([...level.keys()].sort((a, b) => a - b), level, rx, ry).map((d, n) => ({ ...d, id: `canopy-deck-${rx}-${ry}-t${t}-${n}`, tier: t })); decks.push(...D); laid = t;
  }
  if (!laid) return 0;
  map.canopyDecks = [...map.canopyDecks, ...decks]; map.canopyPaths = [...(map.canopyPaths || []), ...paths];
  return laid;
}
// TREES_V27: the canopy's features (TREES_V27.features), appended to map.objects; `reach` the tiles reached from the plaza (a vine's
// foot). Returns the objects laid. Pure on the layer as laid; the same each load.
export const CANOPY_FEATURE_KINDS = Object.freeze({ cache: "chest", nest: "canopyNest", pool: "canopyPool", shrine: "canopyShrine", lookout: "canopyLookout", vine: "canopyVine" });
const CANOPY_FEATURE_TEXT = { cache: { name: "A cache in the canopy", actions: ["open"], state: "closed" }, nest: { name: "A great nest", actions: ["gather"], state: "ready" }, pool: { name: "A rain pool", actions: ["drink"], state: "ready" },
  shrine: { name: "A grove shrine", actions: ["rest"], state: "ready" }, lookout: { name: "A lookout", actions: ["look"], state: "ready" }, vine: { name: "A hanging vine", actions: ["descend"], state: "ready" } };
export function layCanopyFeatures(map, seed, rx, ry, tree, reach, companions = 0) {
  const F = TREES_V27.features, h = (k) => hashSeed(`${seed}:canopy-features:v27:${rx}:${ry}:${k}`), W4 = [[1, 0], [0, 1], [-1, 0], [0, -1]], xy = (i) => [i % 32, Math.floor(i / 32)];
  const D = map.canopyDecks || [], P = map.canopyPaths || [], cell = new Map(), byTile = new Map(); // tier × 1024 + tile -> level; tile -> tiers there
  for (const d of D) for (const i of d.cells) { const t = d.tier || 0; cell.set(t * 1024 + i, d.level); if (!byTile.has(i)) byTile.set(i, []); byTile.get(i).push(t); }
  if (!cell.size) return [];
  const limbish = new Set(), vista = new Set(), rim = new Set();
  for (const p of P) { if (p.kind === "vista") { for (const i of p.cells) vista.add((p.tier || 0) * 1024 + i); continue; } if (p.kind === "landing" || p.kind === "crown" || p.kind === "shared" || p.kind === "floor") continue; const C = p.cells, a = p.cont ? 0 : 1, b = p.kind === "loop" || p.kind === "bridge" || p.kind === "stair" ? C.length - 2 : C.length - 1; for (let k = a; k <= b; k++) limbish.add((p.tier || 0) * 1024 + C[k]); }
  const trunkBeside = (x, y) => W4.some(([dx, dy]) => map.tiles[(y + dy) * 32 + x + dx]?.kind === "canopyTrunk");
  const same = (k) => { const t = Math.floor(k / 1024), i = k % 1024, [x, y] = xy(i), L = cell.get(k); return W4.every(([dx, dy]) => x + dx >= 0 && x + dx < 32 && cell.get(t * 1024 + (y + dy) * 32 + x + dx) === L); };
  for (const k of vista) { const t = Math.floor(k / 1024), [x, y] = xy(k % 1024); if (W4.some(([dx, dy]) => x + dx < 0 || x + dx > 31 || !cell.has(t * 1024 + (y + dy) * 32 + x + dx))) rim.add(k); }
  const decks = [...cell.keys()].filter((k) => !limbish.has(k) && !vista.has(k) && same(k) && (byTile.get(k % 1024) || []).length === 1 && !trunkBeside(...xy(k % 1024))).sort((a, b) => a - b);
  const z = canopyTreeSize(tree); let n = 0; for (let k = 0; k < F.size.length; k++) if (z >= F.size[k]) n = F.count[k]; n = Math.min(F.max, n + F.perCompanion * companions);
  const order = F.weights.map(([kind, w]) => [kind, -Math.log(((h(`kind:${kind}`) % 9973) + 1) / 9974) / w]).sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).map(([kind]) => kind);
  const laid = [], taken = [], far = (k) => { const [x, y] = xy(k % 1024); return taken.every(([X, Y]) => Math.hypot(x - X, y - Y) >= F.spacing); }, pickOf = (list, key) => { const ok = list.filter(far); return ok.length ? ok[h(key) % ok.length] : null; };
  const ground = (x, y) => { let best = null, bd = Infinity; for (let Y = Math.max(0, y - F.vine.reach); Y <= Math.min(31, y + F.vine.reach); Y++) for (let X = Math.max(0, x - F.vine.reach); X <= Math.min(31, x + F.vine.reach); X++) { const t = map.tiles[Y * 32 + X], d = Math.hypot(X - x, Y - y);
    if (!t || t.blocked || t.canopy || t.structure || t.buildingId || (t.elev || 0) > 0 || !reach?.[Y * 32 + X] || byTile.has(Y * 32 + X) || d > F.vine.reach || d >= bd) continue; best = { x: X, y: Y }; bd = d; } return best; };
  for (const kind of order) { if (laid.length >= n) break; let k = null, to = null;
    if (kind === "vine") { for (const c of [...rim].sort((a, b) => (h(`vine:${a}`) % 997) - (h(`vine:${b}`) % 997) || a - b)) { if (!far(c)) continue; const g = ground(...xy(c % 1024)); if (g) { k = c; to = g; break; } } }
    else if (kind === "lookout") { const v = [...vista].filter((c) => !rim.has(c)).sort((a, b) => a - b); k = pickOf(v.length ? v : [...vista].sort((a, b) => a - b), "lookout") ?? pickOf(decks.filter((c) => cell.get(c) === Math.max(...decks.map((q) => cell.get(q)))), "lookout:deck"); }
    else k = pickOf(decks, kind);
    if (k == null) continue; const [x, y] = xy(k % 1024), T = CANOPY_FEATURE_TEXT[kind];
    const o = { id: `canopy-${kind}-${rx}-${ry}`, kind: CANOPY_FEATURE_KINDS[kind], name: T.name, x, y, state: T.state, actions: [...T.actions], canopyFeature: kind, deckLevel: cell.get(k), deckTier: Math.floor(k / 1024), ...(kind === "cache" ? { rewardSource: "chest" } : {}), ...(to ? { to } : {}) };
    laid.push(o); taken.push([x, y]); }
  map.objects = [...(map.objects || []), ...laid];
  return laid;
}
// After a mend (mendCanopyLayer): a feature whose cell is no longer on the layer at its level goes with it.
export function mendCanopyFeatures(map) { if (!Array.isArray(map?.objects) || !map.objects.some((o) => o.canopyFeature || o.canopyFolk)) return false; const at = new Set(); for (const d of map.canopyDecks || []) for (const i of d.cells) at.add(`${d.tier || 0}:${i}:${d.level}`);
  const before = map.objects.length; map.objects = map.objects.filter((o) => !(o.canopyFeature || o.canopyFolk) || at.has(`${o.deckTier || 0}:${(o.folkHome || o).y * 32 + (o.folkHome || o).x}:${o.deckLevel}`)); return map.objects.length !== before; } // TREES_V28: the Bowerkin too (their home cell)
// TREES_V25: the size of a tree, as the tables read it
export const canopyTreeSize = (tree) => { const S = TREES_V25.size; return Math.max(0, ((tree.top || 0) - S.base) * S.height + ((tree.N ?? tree.size ?? 0) - S.girth) * S.perGirth); };
const pickV = (n, [lo, hi]) => lo + n % (hi - lo + 1);
// The network's paths kept to the cells in `kept`: a path broken where cells were struck goes on as its runs (`cont`: the run's first
// cell is the path's own, not the cell it leaves from); a run of a lone cell is dropped (a landing's or vista's cells need no order).
function keepCanopyPaths(paths, kept) { const out = [];
  for (const p of paths) { if (p.kind === "vista" || p.kind === "landing" || p.kind === "crown" || p.kind === "shared") { /* crown, shared: TREES_V26's grove decks (cells in no order) */ const cells = p.cells.filter((i) => kept.has(i)); if (cells.length >= 2) out.push({ ...p, cells }); continue; }
    let run = [], first = true; const flush = () => { if (run.length >= 2) out.push({ ...p, cells: run, ...(first ? {} : { cont: true }) }); };
    for (let k = 0; k < p.cells.length; k++) { const i = p.cells[k]; if (kept.has(i)) { run.push(i); continue; } flush(); run = []; first = false; }
    flush(); }
  return out; }
// Version 21: a pair of a tree's platforms in a straight line across exactly `longGap` open tiles, the far one at a height a sky
// hop from the near one would land on (the solver's rule: no blocked tile, nothing more than a level above the hop on the way, a
// canopy tile no lower than a level under it to land on). Returns the first such [from, to] or null. Pure.
export function longGapAt(tiles, w, laid) {
  const h = Math.floor(tiles.length / w), G = TREES_V21.longGap;
  for (const i of laid) {
    const a = tiles[i]; if (!a || a.blocked || !a.canopy) continue; const ax = i % w, ay = Math.floor(i / w), L = a.elev || 0;
    for (const [dx, dy] of N4) for (let k = 1; k <= G + 1; k++) {
      const x = ax + dx * k, y = ay + dy * k; if (x < 0 || y < 0 || x >= w || y >= h) break; const g = tiles[y * w + x];
      if (!g || g.blocked || (g.elev || 0) > L + 1) break;
      if (g.canopy && (g.elev || 0) >= L - 1) { if (k === G + 1) return [[ax, ay], [x, y]]; break; }
    }
  }
  return null;
}
// What the renderer draws where (landscape-render.ts, renderer.ts), as rectangles in tile units, so the generator and the
// renderer agree on which platforms show. A canopy tile's top face sits `drawnLevel` tiles a level higher (half a level lower for
// a slope); under it, the trunk's face runs down to its foot, a branch's underside .26 deep, a leaf's .14. The ground pass paints
// row by row, so a tile further south (nearer the camera) is painted over the ones behind it.
export const CANOPY_DRAWN = {
  under: { canopyLeaf: .14, other: .26 }, samples: 8, // the top face is sampled samples × samples
  hidden: .95, // a top face covered this much is hidden
  keep: .25, // a repaint may not leave another platform less than this much of its face (a one-level stair shows .32)
};
const drawnLift = (t) => Math.max(0, (t.elev || 0) - (t.slope ? .5 : 0)) * TREES_V18.drawnLevel;
const drawnRects = (t, x, y) => { const h = drawnLift(t), top = [x, y - h, x + 1, y - h + 1]; return [top, h <= 0 ? null : t.kind === "canopyTrunk" ? [x, y - h + 1, x + 1, y + 1] : [x, y - h + 1, x + 1, y - h + 1 + (CANOPY_DRAWN.under[t.kind] ?? CANOPY_DRAWN.under.other)]]; };
const meets = (a, b) => !!b && a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
// Release 758's list (moved here from landscape-render.ts, unchanged): the platforms whose drawn top or underside lies within a
// trunk face drawn after them, painted again over it.
export function canopyBehindTrunk(tiles, w, box) {
  const out = [], h = Math.floor(tiles.length / w);
  for (let x = Math.max(0, box.x); x < Math.min(w, box.x + box.n); x++) {
    const trunks = []; for (let y = Math.max(0, box.y); y < Math.min(h, box.y + box.n); y++) { const u = tiles[y * w + x]; if (u?.kind === "canopyTrunk" && u.canopy) trunks.push({ y, top: y - drawnLift(u) + 1, bottom: y + 1 }); } // the face: below the crown's own top face, which stays in front of what is behind it
    if (!trunks.length) continue;
    for (let y = Math.max(0, box.y); y < Math.min(h, box.y + box.n); y++) {
      const t = tiles[y * w + x]; if (!t?.canopy || t.kind === "canopyTrunk" || t.blocked) continue;
      const top = y - drawnLift(t), bottom = top + 1.26; // its top face and underside
      if (trunks.some((u) => u.y > y && bottom > u.top && top < u.bottom)) out.push(t);
    }
  }
  return out.sort((a, b) => a.y - b.y || a.x - b.x);
}
// Release 758's other list (moved here from landscape-render.ts, unchanged): the platforms a tree's rising trunk (drawn on above
// the crown with the actors, renderer.ts drawCanopyDressing) would cover, canopy tiles north of the trunk in its columns whose
// drawn top lies above the crown's, painted again right after the dressing.
export function canopyAboveCrown(tiles, w, tr) {
  const out = [], h = Math.floor(tiles.length / w), topY = tr.y0 - tr.top * TREES_V18.drawnLevel;
  for (let x = Math.max(0, tr.x0); x < Math.min(w, tr.x0 + tr.size); x++) for (let y = 0; y < Math.min(h, tr.y0); y++) {
    const t = tiles[y * w + x]; if (!t?.canopy || t.kind === "canopyTrunk" || t.blocked) continue;
    if (y - drawnLift(t) < topY) out.push(t);
  }
  return out.sort((a, b) => a.y - b.y || a.x - b.x);
}
// The tree's repaint, in order: release 758's platforms behind the trunk (shaded), then each walkable tile that wood painted
// after it still hides whole (`hidden`), painted again (shaded, "behind") with the steps beside it that it overlaps painted back
// over it (unshaded), kept only when that shows the tile and leaves every other platform at least `keep` of its face (or what
// it had). `hiddenAfter` lists the walkable tiles that stay hidden once `last` (the above-crown list, painted after the dressing)
// is painted too; the plan does not depend on `last`. Pure; about a hundred tiles, worked out once a map.
export function canopyRepaint(tiles, w, box, last = []) {
  const D = CANOPY_DRAWN, h = Math.floor(tiles.length / w), wood = [], pos = new Map();
  for (let y = Math.max(0, box.y); y < Math.min(h, box.y + box.n); y++) for (let x = Math.max(0, box.x); x < Math.min(w, box.x + box.n); x++) { const t = tiles[y * w + x]; if (t?.canopy) { wood.push(t); pos.set(t, [x, y]); } }
  const rects = new Map(wood.map((t) => [t, drawnRects(t, ...pos.get(t))])), order = new Map(wood.map((t) => [t, pos.get(t)[1] * w + pos.get(t)[0]])), plan = [];
  let next = 1e6; for (const t of canopyBehindTrunk(tiles, w, box)) { order.set(t, next++); plan.push({ t, shade: true }); }
  const walk = wood.filter((t) => t.kind !== "canopyTrunk" && !t.blocked), S = D.samples;
  const cover = (t) => { const top = rects.get(t)[0], over = []; for (const u of wood) { if (u === t || order.get(u) <= order.get(t)) continue; for (const r of rects.get(u)) if (meets(top, r)) over.push(r); } if (!over.length) return 0; let n = 0; for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) { const px = top[0] + (i + .5) / S, py = top[1] + (j + .5) / S; if (over.some((r) => px >= r[0] && px < r[2] && py >= r[1] && py < r[3])) n++; } return n / (S * S); };
  const was = new Map(walk.map((t) => [t, cover(t)]));
  for (const t of walk.filter((q) => was.get(q) >= D.hidden).sort((a, b) => pos.get(a)[1] - pos.get(b)[1] || pos.get(a)[0] - pos.get(b)[0])) {
    if (cover(t) < D.hidden) continue; // shown by an earlier repaint
    const [x, y] = pos.get(t), top = rects.get(t)[0], old = order.get(t), back = [];
    for (const [dx, dy] of N4) { const n = tiles[(y + dy) * w + x + dx]; if (x + dx < 0 || x + dx >= w || !n?.canopy || n.kind === "canopyTrunk" || !order.has(n) || Math.abs((n.elev || 0) - (t.elev || 0)) > 1 || order.get(n) <= old || !rects.get(n).some((r) => meets(top, r))) continue; back.push(n); }
    const prior = new Map(back.map((n) => [n, order.get(n)])); order.set(t, next); back.sort((a, b) => order.get(a) - order.get(b)).forEach((n, i) => order.set(n, next + 1 + i));
    const near = walk.filter((q) => q !== t && [t, ...back].some((u) => rects.get(u).some((r) => meets(rects.get(q)[0], r)))); // the faces this repaint can cover
    if (cover(t) < D.hidden && near.every((q) => 1 - cover(q) >= Math.min(D.keep, 1 - was.get(q)))) { next += 1 + back.length; plan.push({ t, shade: true }, ...back.map((n) => ({ t: n, shade: false }))); for (const q of near) was.set(q, cover(q)); }
    else { order.set(t, old); for (const [n, o] of prior) order.set(n, o); }
  }
  for (const t of last) if (order.has(t)) order.set(t, next++);
  return { plan, hiddenAfter: walk.filter((t) => cover(t) >= D.hidden) };
}
export const TREES = {
  chance: .55, // of the jungle sections the great trees are seen in at all
  forms: [["spire", 4], ["grove", 6]], // weights (a grove needs room for two trees, so it is tried more often than it grows)
  tries: { spire: 80, grove: 240 }, // spots tried for a spire, or for a grove's first tree
  greaterTries: 120, // spots tried for a grove's second tree
  starfield: .5, // the door's destination: a Starfield crossing, else a cloud hold
  spire: { trunk: 3, sides: [4], reach: [3, 7] },
  lesser: { trunk: [2, 3], sides: [3], reach: [3, 4] }, // a grove's first tree
  greater: { trunk: 3, sides: [3, 4], reach: [3, 5] }, // a grove's second tree, with the door
  walk: { min: 3, max: 22, gapEvery: 2 }, // the canopy walk: its length, and at most a gap every this many platforms
  pads: { max: 4, fall: [2, 3] }, // perches per tree, and how far under the branch above they hang
  leaves: { branch: .3 }, // the share of plain branch tiles that carry leaves (tips always do)
  boughs: { count: [5, 9], len: [1.6, 3.6] }, // decorative boughs per tree and their reach in tiles
  looks: [ // bark (light, dark) and leaves, and a tint laid over the tree's tiles
    { name: "greenheart", bark: ["#6b4a2c", "#3e2916"], leaf: ["#2c6326", "#3f8a35", "#1f4a1a", "#4f9a3f"], tint: null },
    { name: "redwood", bark: ["#8a4a30", "#4a2116"], leaf: ["#2f5e2a", "#477d34", "#25481f", "#5d9446"], tint: "#a8483022" },
    { name: "silverbark", bark: ["#b8b3a4", "#6f6a5e"], leaf: ["#2d6a5a", "#3f8a78", "#1f4a40", "#5aa890"], tint: "#e8e4d822" },
    { name: "emberleaf", bark: ["#4a3426", "#24170e"], leaf: ["#8a3a1c", "#b5562a", "#5e2414", "#d27a3a"], tint: "#20100822" },
  ],
};

// Shared with summit routing: the historical door roll, without building a tree.
export const canopyGateDestination = (seed, rx, ry) => (hashSeed(`${seed}:canopy-door:v1:${ry * 7919 + rx}`) % 1000) / 1000 < TREES.starfield ? "starfield" : "cloud";

const idx = (x, y) => y * 32 + x;
// hashSeed (random.ts) carried on from a prefix's state: fnvFrom(fnvFrom(2166136261, a), b) >>> 0 === hashSeed(a + b). The tree
// hashes share one long prefix, worked out once a section (the same hashes, sooner).
const fnvFrom = (state, text) => { let h = state; for (const c of String(text)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h; };
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const pick = (n, [lo, hi]) => lo + n % (hi - lo + 1);
const weighted = (n, list) => { const total = list.reduce((a, [, w]) => a + w, 0); let r = n % total; for (const [k, w] of list) { if (r < w) return k; r -= w; } return list[0][0]; };

// The four sides of a trunk `N` square at the origin, in climbing order: the outward direction, the side's first and last
// column (from the previous corner round to the next), and the corner knot that leads to the next side.
const SIDES = (N) => [
  { d: [1, 0], a: [N, 0], b: [N, N - 1], knot: [N, N] },
  { d: [0, 1], a: [N - 1, N], b: [0, N], knot: [-1, N] },
  { d: [-1, 0], a: [-1, N - 1], b: [-1, 0], knot: [-1, -1] },
  { d: [0, -1], a: [0, -1], b: [N - 1, -1], knot: null }];
// One of eight turns and mirrorings of the trunk square onto the section (the square maps onto itself).
const turn = (op, N, tx, ty) => (lx, ly) => { let x = lx, y = ly; if (op & 4) [x, y] = [y, x]; if (op & 1) x = N - 1 - x; if (op & 2) y = N - 1 - y; return [tx + x, ty + y]; };
const turnDir = (op) => ([dx, dy]) => { let x = dx, y = dy; if (op & 4) [x, y] = [y, x]; if (op & 1) x = -x; if (op & 2) y = -y; return [x, y]; };

// Plan one tree's climb: where its branches go and how long each side's are, or null when the ground will not take it. Version
// 19 passes `alts` (the readable turns, tried from the hashed one on) and `ok` (the first plan it accepts is returned); before,
// one turn and any plan. The hashes do not depend on the turn, so they are taken once.
function planTree(h, key, spec, ground, tx, ty, gapOk = null, turns = null, alts = 1, ok = (p) => !!p) {
  const N = Array.isArray(spec.trunk) ? pick(h(`${key}:n`), spec.trunk) : spec.trunk;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (!ground(tx + i, ty + j)) return null; // every turn maps the trunk square onto itself
  const count = spec.sides[h(`${key}:sides`) % spec.sides.length], h0 = h(`${key}:op`), wants = [], look = h(`${key}:look`) % TREES.looks.length;
  const least = (k) => spec.least?.[count]?.[k] ?? spec.reach[0]; // version 19: `least`, a side's own shortest reach (before, the spec's)
  for (let alt = 0; alt < alts; alt++) {
    const op = turns ? turns[count][(h0 + alt) % turns[count].length] : h0 % 8, W = turn(op, N, tx, ty), D = turnDir(op); // version 18: only the readable turns (TREES_V18.turns)
    const sides = []; let fit = true;
    for (let k = 0; k < count && fit; k++) {
      const sd = SIDES(N)[k], d = D(sd.d), a = W(...sd.a), b = W(...sd.b), knot = k < count - 1 ? W(...sd.knot) : null, want = wants[k] ??= pick(h(`${key}:r${k}`), [least(k), spec.reach[1]]); let L = 0;
      for (let r = 0; r < want; r++) { if (![a, b].every(([x, y]) => ground(x + d[0] * r, y + d[1] * r))) break; L = r + 1; }
      if (L < least(k) || (knot && !ground(...knot))) { fit = false; break; }
      // Version 18: the gap hopped between the twin tips is open ground (a blocked root or a pool there would stop the hop).
      const gap = []; for (let g = 1; g < N - 1; g++) gap.push([a[0] + d[0] * (L - 1) + (b[0] - a[0]) * g / (N - 1), a[1] + d[1] * (L - 1) + (b[1] - a[1]) * g / (N - 1)]);
      if (gapOk && !gap.every(([x, y]) => gapOk(x, y))) { fit = false; break; }
      sides.push({ d, a, b, knot, L, gap });
    }
    if (!fit) continue;
    const plan = { N, op, tx, ty, sides, step: W(SIDES(N)[0].a[0], -1), look, tiles: [] }; // step: the ground beside the first branch, where the climb starts
    if (ok(plan)) return plan;
  }
  return null;
}

// The tiles of a planned climb from `start` (the first tile flat, then rising one level a tile; a hop between the twin tips).
function climbTiles(plan, start) {
  const out = [], hops = []; let lv = start - 1;
  for (const sd of plan.sides) {
    const at = ([x, y], r) => [x + sd.d[0] * r, y + sd.d[1] * r];
    for (let r = 0; r < sd.L; r++) { lv++; out.push({ p: at(sd.a, r), elev: lv, slope: lv !== start, tip: r === sd.L - 1 }); }
    lv++; hops.push([at(sd.a, sd.L - 1), at(sd.b, sd.L - 1)]);
    for (let r = sd.L - 1; r >= 0; r--) { out.push({ p: at(sd.b, r), elev: lv, slope: true, tip: r === sd.L - 1 }); if (r) lv++; }
    if (sd.knot) { lv++; out.push({ p: sd.knot, elev: lv, slope: false, knot: true }); }
  }
  return { tiles: out, hops, top: lv + 1 };
}

// Version 22: plan a broad tree (TREES_V22.broad) at (tx, ty): each side's two limbs, `width` tiles wide from either end of the
// side, and the bough joining their tips over the middle column; or null when the ground will not take it.
function planBroad(h, key, spec, ground, tx, ty, turns, alts, ok) {
  const N = spec.trunk, Wd = spec.width; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (!ground(tx + i, ty + j)) return null;
  const count = spec.sides[h(`${key}:sides`) % spec.sides.length], h0 = h(`${key}:op`), wants = [], look = h(`${key}:look`) % TREES.looks.length;
  for (let alt = 0; alt < alts; alt++) {
    const op = turns[count][(h0 + alt) % turns[count].length], W = turn(op, N, tx, ty), D = turnDir(op), sides = []; let fit = true;
    for (let k = 0; k < count && fit; k++) {
      const sd = SIDES(N)[k], e = [Math.sign(sd.b[0] - sd.a[0]), Math.sign(sd.b[1] - sd.a[1])], col = (c) => [sd.a[0] + e[0] * c, sd.a[1] + e[1] * c]; // the side's columns 0..N-1, from its first corner
      const cols = { a: Array.from({ length: Wd }, (_, c) => col(c)), b: Array.from({ length: Wd }, (_, c) => col(N - Wd + c)) }; // side by side: no gap column between them, so nothing under the tree is a pit
      const d = D(sd.d), at = ([lx, ly], r) => { const [x, y] = W(lx, ly); return [x + d[0] * r, y + d[1] * r]; }, want = wants[k] ??= pick(h(`${key}:r${k}`), spec.reach); let L = 0;
      for (let r = 0; r < want; r++) { if (![...cols.a, ...cols.b].every((p) => ground(...at(p, r)))) break; L = r + 1; }
      const knot = k < count - 1 ? W(...sd.knot) : null;
      if (L < spec.reach[0] || (knot && !ground(...knot))) { fit = false; break; }
      sides.push({ d, L, knot, a: cols.a.map((p) => at(p, 0)), b: cols.b.map((p) => at(p, 0)), gap: [] });
    }
    if (!fit) continue;
    const plan = { N, op, tx, ty, sides, step: W(SIDES(N)[0].a[0], -1), look, tiles: [], broad: true };
    if (ok(plan)) return plan;
  }
  return null;
}
// The tiles of a broad climb from level `start`: out along the first limb (its tiles side by side at one level), up across the
// bough at its tip, back along its twin, over the knot; the first row flat, the rest slopes.
function broadTiles(plan, start) {
  const out = []; let lv = start - 1;
  for (const sd of plan.sides) {
    const at = ([x, y], r) => [x + sd.d[0] * r, y + sd.d[1] * r];
    for (let r = 0; r < sd.L; r++) { lv++; for (const p of sd.a) out.push({ p: at(p, r), elev: lv, slope: lv !== start, tip: r === sd.L - 1 }); }
    for (let r = sd.L - 1; r >= 0; r--) { lv++; for (const p of sd.b) out.push({ p: at(p, r), elev: lv, slope: true, tip: r === sd.L - 1 }); }
    if (sd.knot) { lv++; out.push({ p: sd.knot, elev: lv, slope: true, knot: true }); }
  }
  return { tiles: out, hops: [], top: lv + 1 };
}

// Version 20: a laid tree's wood, drawn as the renderer draws it (the repaint, then the above-crown list), hides at most
// `readable.perTree` walkable tiles a tree, each one its twin tip sits exactly over. The box is the one map.canopy will record.
function readableTree(map, laid, trees, broad = false) {
  const door = trees[trees.length - 1], last = canopyAboveCrown(map.tiles, 32, { x0: door.tx, y0: door.ty, size: door.N, top: door.top }), xs = [...laid].map((i) => i % 32), ys = [...laid].map((i) => Math.floor(i / 32)), bx = Math.min(...xs) - 1, by = Math.min(...ys) - 1, n = Math.max(Math.max(...xs) - bx, Math.max(...ys) - by) + 2;
  const hidden = canopyRepaint(map.tiles, 32, { x: bx, y: by, n }, last).hiddenAfter; // each the tile its twin tip sits exactly over (two rows nearer the camera, three levels up)
  if (broad) return hidden.length <= TREES_V22.readable.perTree * trees.length; // version 22: a broad tree's few hidden tiles are its limbs' outer columns, the tile beside each shown
  return hidden.length <= TREES_V20.readable.perTree * trees.length && hidden.every((t) => { const s = map.tiles[idx(t.x, t.y + 2)]; return t.y + 2 < 32 && !!s?.canopy && s.elev === t.elev + 3; });
}

// The shortest walk over free ground from any of `from` to a tile beside `to`, or null.
function walkPath(from, to, free) {
  const prev = new Map(), q = []; for (const p of from) if (free(...p)) { prev.set(idx(...p), null); q.push(p); }
  for (let i = 0; i < q.length; i++) {
    const [x, y] = q[i]; if (Math.abs(x - to[0]) + Math.abs(y - to[1]) === 1) { const path = []; let k = idx(x, y); while (k != null) { path.unshift([k % 32, Math.floor(k / 32)]); k = prev.get(k); } return path; }
    for (const [dx, dy] of N4) { const n = [x + dx, y + dy], k = idx(...n); if (!prev.has(k) && free(...n)) { prev.set(k, idx(x, y)); q.push(n); } }
  }
  return null;
}

// Grow this section's great tree(s). `ground` says whether a tile can take wood, `reachable` recomputes what can be walked
// to from the plaza, `trapped` lists the tiles that can be dropped into but not climbed out of. Returns the tree record for map.canopy, or null (the tiles are left as they were).
export function growTrees(map, seed, rx, ry, { ground, reachable, trapped, version = 13, region = "jungle", force = false, broad = false, layer = false, net = false, tiered = false, grove = false, features = false, life = false, safe = false }) { // grove: the Rite's tree from ASCENDANCY.treeVersion 26 (TREES_V26) // net: the Rite's tree from ASCENDANCY.treeVersion 24 (TREES_V24's limb network); tiered: from 25 (TREES_V25)
  const T = TREES, h0 = fnvFrom(2166136261, `${seed}:trees:v13:${rx}:${ry}:`), h = (k) => fnvFrom(h0, k) >>> 0, at = (x, y) => map.tiles[idx(x, y)], v14 = version >= TREES_V14.version, v18 = version >= TREES_V18.version, v19 = version >= TREES_V19.version, v20 = version >= TREES_V20.version, v21 = version >= TREES_V21.since, v22 = broad || version >= TREES_V22.since, v23 = layer || net || tiered || grove || features || version >= TREES_V23.since, v24 = net || tiered || grove || features || version >= TREES_V24.since, v25 = tiered || grove || features || version >= TREES_V25.since, v26 = grove || features || version >= TREES_V26.since, v27 = features || life || version >= TREES_V27.since, v28 = life || version >= TREES_V28.since, v29 = v28 && (safe || version >= TREES_V29.since); // broad: the Rite of Ascendancy's tree from ASCENDANCY.treeVersion 22 (its own ground rules, version 14's search)
  const S = v20 ? TREES_V20.specs : v19 ? TREES_V19.specs : v18 ? TREES_V18.specs : { spire: T.spire, compact: TREES_V14.compact, lesser: T.lesser, greater: T.greater }, gapOk = v18 ? (x, y) => ground(x, y) && !at(x, y).blocked : null, turns = v18 ? TREES_V18.turns : null; // version 18: longer climbs, open hop gaps (a buttress root is tree ground, but blocked as a gap), readable turns
  if (!force && !v14 && (hashSeed(`${seed}:canopy-grow:v1:${ry * 7919 + rx}`) % 1000) / 1000 >= T.chance) return null;
  if (!force && v14 && (hashSeed(`${seed}:canopy-grow:v2:${region}:${ry * 7919 + rx}`) % 1000) / 1000 >= (TREES_V14.regions[region]?.chance || 0)) return null; // force: the Rite of Ascendancy's tree (ascendancy.ts) always grows where it fits
  // Version 14: every spot, in a hashed order (the same each time); version 13: `tries` hashed spots.
  const spots = v14 ? Array.from({ length: 26 * 26 }, (_, i) => [2 + i % 26, 2 + Math.floor(i / 26)]).sort(byHash((p) => `${seed}:tree-spot:v14:${rx}:${ry}:${p}`)) : null;
  let layouts = 0;
  const maxLayouts = TREES_V14.layouts, tries = v19 ? TREES_V19.tries : T.tries, greaterTries = v19 ? TREES_V19.greaterTries : T.greaterTries; // version 19: more grove spots
  const alts = v19 && TREES_V19.allTurns ? Math.max(...Object.values(turns).map((l) => l.length)) : 1; // version 19: a spot is tried in every readable turn, the hashed one first
  const plan = (key, spec, gr, x, y, gap, ok) => planTree(h, key, spec, gr, x, y, gap, turns, alts, ok);
  const before = reachable(map), stuck = new Set(trapped(map).map((t) => idx(t.x, t.y))); // wood never walls ground off, nor makes a pit you can drop into and not climb out of
  const cutsOff = (laid) => { const r = reachable(map); for (let i = 0; i < 1024; i++) if (before[i] && !r[i] && !laid.has(i)) return true; return trapped(map).some((t) => !stuck.has(idx(t.x, t.y))); };
  const first = weighted(h("form"), v19 ? TREES_V19.forms : T.forms), spire = v19 ? ["tall", "spire"] : ["spire"], forms = [...(first === "grove" ? ["grove", ...spire] : spire), ...(v14 ? ["compact"] : [])]; // version 19: a spire first where every side takes its tall reach, then anywhere one fits
  const CG = TREES_V21.canopy; if (v21 && (h("canopy-form") % 1000) / 1000 < CG.share) forms.unshift("canopy"); // version 21: a share of the sections try a canopy grove first
  if (v22) forms.splice(forms[0] === "canopy" ? 1 : 0, 0, "broad"); // version 22: a broad tree before every other form but a canopy grove
  let canopyChecks = 0, broadChecks = 0;
  for (const pass of forms) for (let t = 0; t < (pass === "canopy" ? CG.tries : v14 && pass !== "grove" ? spots.length : tries[pass]); t++) {
    if (v14 && layouts >= maxLayouts) break;
    if (pass === "canopy" && canopyChecks >= CG.layouts) break;
    if (pass === "broad" && broadChecks >= TREES_V22.layouts) break;
    const form = pass === "tall" ? "spire" : pass, shape = form === "compact" ? "spire" : form, spec = pass === "tall" ? S.tall : form === "compact" ? S.compact : S.spire;
    const [tx, ty] = v14 && form !== "grove" && form !== "canopy" ? spots[t] : [2 + h(`${form}:x${t}`) % 26, 2 + h(`${form}:y${t}`) % 26];
    if (!ground(tx, ty)) continue; // every trunk square covers its spot, so no plan fits here (a quick skip: the same trees)
    const saved = new Map(), laid = new Set(), keep = (x, y) => { if (!saved.has(idx(x, y))) saved.set(idx(x, y), { ...at(x, y) }); };
    const put = (x, y, props) => { keep(x, y); Object.assign(at(x, y), { blocked: false, canopy: true, skyPlatform: true, ...props }); laid.add(idx(x, y)); };
    const undo = () => { for (const [i, t0] of saved) { const tile = map.tiles[i]; for (const k of Object.keys(tile)) delete tile[k]; Object.assign(tile, t0); } };
    const free = (x, y) => ground(x, y) && !laid.has(idx(x, y));
    const layTree = (plan, start, key) => {
      const c = climbTiles(plan, start);
      for (const q of c.tiles) put(...q.p, { kind: "canopyBranch", elev: q.elev, slope: q.slope || (v18 && !!q.knot), look: plan.look, ...(q.tip ? { leaves: 2 } : h(`${key}:leaf:${q.p}`) % 1000 < T.leaves.branch * 1000 ? { leaves: 1 } : {}) }); // version 18: a knot is a slope tile too (drawn half a level lower, so it no longer sits over the branch root behind it; the steps onto and off it are the same)
      for (let j = 0; j < plan.N; j++) for (let i = 0; i < plan.N; i++) { const [x, y] = turn(plan.op, plan.N, plan.tx, plan.ty)(i, j); put(x, y, { kind: "canopyTrunk", elev: c.top, slope: false, look: plan.look }); }
      plan.top = c.top; plan.hops = c.hops; plan.climb = c.tiles; return c;
    };
    const fits = (plan) => plan && plan.sides.every((sd) => [sd.a, sd.b].every(([x, y]) => { for (let r = 0; r < sd.L; r++) if (!free(x + sd.d[0] * r, y + sd.d[1] * r)) return false; return true; }) && (!sd.knot || free(...sd.knot)));
    const trees = [], walk = [], hops = []; let laidB = false; // laidB: version 19 laid the grove's walk and greater tree, and tested them for walling ground off, while choosing it
    // Version 21: the canopy grove's crowns and bridges, out from the access tree `a` (laid, and first in `trees`). For each crown
    // in turn, the first of `crownTries` hashed spots whose square stands on free ground a tile off any wood and that a bridge
    // reaches from a crown already laid (the shortest), kept only when the wood so far, so drawn, hides nothing but the twin-tip
    // tiles (`readableTree`, with the new crown as the door), no two platforms face each other across a two-tile gap, the climb's
    // foot is reached and no ground is walled off; otherwise it is taken up again and the next spot tried.
    const layCanopy = (a, t) => {
      const B = CG.bridge, crowns = [a], want = pick(h(`canopy:crowns:${t}`), CG.crowns);
      const trunkOf = (tr) => { const s = new Set(); for (let j = 0; j < tr.N; j++) for (let i = 0; i < tr.N; i++) s.add(idx(...turn(tr.op, tr.N, tr.tx, tr.ty)(i, j))); return s; };
      for (let c = 0; c < want; c++) {
        // Every crown's reach: a bridge walks open ground, never beside other wood than its own crown's trunk, at most B.max tiles.
        const fields = crowns.map((cr) => {
          const own = trunkOf(cr), open = (x, y) => x >= 1 && y >= 1 && x <= 30 && y <= 30 && free(x, y) && !N4.some(([dx, dy]) => laid.has(idx(x + dx, y + dy)) && !own.has(idx(x + dx, y + dy)));
          const d = new Int16Array(1024), prev = new Int16Array(1024).fill(-1), q = [];
          for (const i of own) for (const [dx, dy] of N4) { const x = i % 32 + dx, y = Math.floor(i / 32) + dy; if (open(x, y) && !d[idx(x, y)]) { d[idx(x, y)] = 1; q.push(idx(x, y)); } }
          for (let k = 0; k < q.length; k++) { const i = q[k], x = i % 32, y = Math.floor(i / 32); if (d[i] >= B.max) continue; for (const [dx, dy] of N4) { const j = idx(x + dx, y + dy); if (open(x + dx, y + dy) && !d[j]) { d[j] = d[i] + 1; prev[j] = i; q.push(j); } } }
          return { cr, d, prev };
        });
        let done = false;
        for (let k = 0; k < CG.crownTries && !done && canopyChecks < CG.layouts; k++) {
          const N = pick(h(`crown:n:${t}:${c}:${k}`), CG.trunk), gx = 2 + h(`crown:x${t}:${c}:${k}`) % 26, gy = 2 + h(`crown:y${t}:${c}:${k}`) % 26, sq = new Set();
          let fit = true; for (let j = -1; j <= N && fit; j++) for (let i = -1; i <= N && fit; i++) { const x = gx + i, y = gy + j, inner = i >= 0 && j >= 0 && i < N && j < N; if (inner) { if (!free(x, y)) fit = false; else sq.add(idx(x, y)); } else if (laid.has(idx(x, y))) fit = false; }
          if (!fit) continue;
          let best = null; for (const f of fields) for (const i of sq) for (const [dx, dy] of N4) { const x = i % 32 + dx, y = Math.floor(i / 32) + dy, j = idx(x, y); if (x < 0 || y < 0 || x >= 32 || y >= 32 || sq.has(j) || !f.d[j]) continue; if (!best || f.d[j] < best.n) best = { f, end: j, n: f.d[j] }; }
          if (!best || best.n < B.min) continue;
          const path = []; for (let j = best.end; j >= 0; j = best.f.prev[j]) path.unshift([j % 32, Math.floor(j / 32)]);
          if (path.some(([x, y]) => sq.has(idx(x, y)))) continue;
          // The bridge: level with the crown it leaves; a level hop over one tile of open ground on a straight run, at most every
          // gapEvery platforms and never at either end; on a long bridge, perhaps one slope tile a level up or down.
          const deck = []; let since = 0;
          for (let i = 0; i < path.length; i++) { const [x, y] = path[i], p0 = path[i - 1], p1 = path[i + 1], straight = p0 && p1 && p1[0] - x === x - p0[0] && p1[1] - y === y - p0[1]; if (straight && since >= B.gapEvery && i >= 2 && i < path.length - 2 && gapOk(x, y)) { deck.push(null); since = 0; continue; } deck.push([x, y]); since++; }
          const ramps = []; if (path.length >= B.rampMin && (h(`bridge:ramp:${t}:${c}:${k}`) % 1000) / 1000 < B.ramp) for (let i = 2; i < deck.length - 2; i++) if (deck[i - 1] && deck[i] && deck[i + 1]) ramps.push(i);
          const r = ramps.length ? ramps[h(`bridge:at:${t}:${c}:${k}`) % ramps.length] : -1, up = h(`bridge:up:${t}:${c}:${k}`) % 2 === 0, base = best.f.cr.top;
          const levelAt = (i) => r < 0 || i < r ? base : up ? base + 1 : i === r ? base : base - 1, look = h(`crown:look:${t}:${c}:${k}`) % TREES.looks.length;
          const mark = saved.size, walkMark = walk.length, hopMark = hops.length, top = levelAt(deck.length - 1);
          for (let i = 0; i < deck.length; i++) { if (!deck[i]) { hops.push([deck[i - 1], deck[i + 1]]); continue; } const [x, y] = deck[i]; put(x, y, { kind: "canopyBranch", elev: levelAt(i), slope: i === r, look, walk: true, bridge: true, ...(h(`bridge:leaf:${x},${y}`) % 1000 < T.leaves.branch * 1000 ? { leaves: 1 } : {}) }); walk.push([x, y]); }
          for (const i of sq) put(i % 32, Math.floor(i / 32), { kind: "canopyTrunk", elev: top, slope: false, look });
          const crown = { N, op: 0, tx: gx, ty: gy, sides: [], climb: [], hops: [], top, look, crown: true }; canopyChecks++;
          if (!longGapAt(map.tiles, 32, laid) && reachable(map)[idx(...a.step)] && !cutsOff(laid) && readableTree(map, laid, [...trees, crown])) { crowns.push(crown); trees.push(crown); done = true; }
          else { for (const i of [...saved.keys()].slice(mark)) { const tile = map.tiles[i]; for (const k2 of Object.keys(tile)) delete tile[k2]; Object.assign(tile, saved.get(i)); saved.delete(i); laid.delete(i); } walk.length = walkMark; hops.length = hopMark; }
        }
        if (!done) break;
      }
      return crowns.length - 1 >= CG.crowns[0];
    };
    if (shape === "broad") { // version 22 (TREES_V22)
      const p = planBroad(h, `broad:${t}`, TREES_V22.broad, ground, tx, ty, TREES_V18.turns, 2, (q) => q && free(...q.step)); if (!p) continue;
      const c = broadTiles(p, 1); if (c.top < TREES_V22.minTop) continue;
      for (const q of c.tiles) put(...q.p, { kind: "canopyBranch", elev: q.elev, slope: q.slope, look: p.look, ...(q.tip ? { leaves: 2 } : h(`broad:${t}:leaf:${q.p}`) % 1000 < T.leaves.branch * 1000 ? { leaves: 1 } : {}) });
      for (let j = 0; j < p.N; j++) for (let i = 0; i < p.N; i++) { const [x, y] = turn(p.op, p.N, p.tx, p.ty)(i, j); put(x, y, { kind: "canopyTrunk", elev: c.top, slope: false, look: p.look }); }
      p.top = c.top; p.hops = []; p.climb = c.tiles; trees.push(p);
      broadChecks++; if (!reachable(map)[idx(...p.step)] || cutsOff(laid)) { undo(); continue; } laidB = true; // its own reachability budget (TREES_V22.layouts)
    } else if (shape === "spire") {
      const p = plan(`${form}:${t}`, spec, ground, tx, ty, gapOk, (q) => q && free(...q.step)); if (!p) continue;
      layTree(p, 1, `${form}:${t}`); trees.push(p);
    } else if (shape === "canopy") { // version 21: the canopy grove (TREES_V21.canopy)
      const a = plan(`access:${t}`, CG.access, ground, tx, ty, gapOk, (q) => q && free(...q.step)); if (!a) continue;
      layTree(a, 1, `access:${t}`); if (a.top < CG.minTop) { undo(); continue; }
      trees.push(a); if (!layCanopy(a, t)) { undo(); continue; }
      laidB = true; // every crown was tested for walling ground off as it was laid
    } else {
      const a = plan(`lesser:${t}`, S.lesser, ground, tx, ty, gapOk, (q) => q && free(...q.step)); if (!a) continue;
      layTree(a, 1, `lesser:${t}`);
      // The greater tree: the first of a few dozen hashed spots its climb fits at, with a canopy walk to it from the lesser crown.
      const edge = []; for (let j = -1; j <= a.N; j++) for (let i = -1; i <= a.N; i++) if ((i < 0 || j < 0 || i >= a.N || j >= a.N) && !((i < 0 || i >= a.N) && (j < 0 || j >= a.N))) edge.push(turn(a.op, a.N, a.tx, a.ty)(i, j));
      const trunkA = new Set(); for (let j = 0; j < a.N; j++) for (let i = 0; i < a.N; i++) trunkA.add(idx(...turn(a.op, a.N, a.tx, a.ty)(i, j)));
      let b = null, path = null;
      // The canopy walk: leaf platforms level with the lesser crown, a gap (hopped one level up) every few platforms; then the greater tree.
      const layWalk = (q, w) => {
        walk.length = 0; hops.length = 0; let e = a.top, since = 0;
        for (let i = 0; i < w.length; i++) {
          const [x, y] = w[i], p0 = w[i - 1], p1 = w[i + 1], straight = p0 && p1 && p1[0] - x === x - p0[0] && p1[1] - y === y - p0[1];
          if (straight && since >= T.walk.gapEvery && i >= 2 && i < w.length - 2 && (!(v21 && TREES_V21.walkGapOpen) || gapOk(x, y))) { hops.push([p0, p1]); e++; since = 0; continue; } // version 21: only over open ground (a buttress root under the gap stopped the hop)
          put(x, y, { kind: "canopyLeaf", elev: e, slope: false, look: a.look, walk: true }); walk.push([x, y]); since++;
        }
        layTree(q, e + 1, `greater:${t}`);
      };
      // Version 18: no platform of the walk may lie where a higher branch of the greater tree, further south, is drawn over it
      // (a tile k rows nearer the camera and d levels higher covers the one behind it when k - d × drawnLevel is within its face).
      const underBranch = () => v18 && walk.some(([x, y]) => { const w = at(x, y); for (let k = 1; k <= 14 && y + k < 32; k++) { const p = at(x, y + k); if (!p?.canopy || !laid.has(idx(x, y + k))) continue; const off = k - ((p.elev - (p.slope ? .5 : 0)) - w.elev) * TREES_V18.drawnLevel; if (off > -1.26 && off < 1) return true; } return false; });
      // A bound on every walk, so spots no walk can reach are not planned (the same trees, found sooner): its length over the ground
      // open before a greater tree is planned (planning one only closes more), from the lesser crown to beside the spot's trunk.
      const reach0 = new Int16Array(1024), q0 = [], open0 = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 32 && free(x, y) && !N4.some(([dx, dy]) => laid.has(idx(x + dx, y + dy)) && !trunkA.has(idx(x + dx, y + dy)));
      for (const p of edge) if (open0(...p) && !reach0[idx(...p)]) { reach0[idx(...p)] = 1; q0.push(p); }
      for (let i = 0; i < q0.length; i++) { const [x, y] = q0[i], d = reach0[idx(x, y)]; if (d >= T.walk.max) continue; for (const [dx, dy] of N4) if (open0(x + dx, y + dy) && !reach0[idx(x + dx, y + dy)]) { reach0[idx(x + dx, y + dy)] = d + 1; q0.push([x + dx, y + dy]); } }
      const near = (x, y) => { for (let j = Math.max(0, y - 2); j <= Math.min(31, y + 4); j++) for (let i = Math.max(0, x - 2); i <= Math.min(31, x + 4); i++) if (reach0[idx(i, j)]) return true; return false; }; // a trunk at most 3 square from (x, y), its first branch beside it, the walk's end beside that
      for (let k = 0; k < greaterTries && !path && q0.length; k++) {
        const gx = 2 + h(`greater:x${t}:${k}`) % 26, gy = 2 + h(`greater:y${t}:${k}`) % 26; if (!free(gx, gy) || !near(gx, gy)) continue;
        const q = plan(`greater:${t}:${k}`, S.greater, free, gx, gy, v18 ? (x, y) => free(x, y) && !at(x, y).blocked : null, fits); if (!fits(q)) continue;
        const planned = new Set(), c = climbTiles(q, 1); for (const r of c.tiles) planned.add(idx(...r.p)); for (const [p, q2] of c.hops) planned.add(idx((p[0] + q2[0]) / 2, (p[1] + q2[1]) / 2)); for (let j = 0; j < q.N; j++) for (let i = 0; i < q.N; i++) planned.add(idx(...turn(q.op, q.N, q.tx, q.ty)(i, j)));
        const open = (x, y) => free(x, y) && !planned.has(idx(x, y)) && !N4.some(([dx, dy]) => laid.has(idx(x + dx, y + dy)) && !trunkA.has(idx(x + dx, y + dy)));
        const w = walkPath(edge.filter(([x, y]) => open(x, y)), q.sides[0].a, open);
        if (w && w.length >= T.walk.min && w.length <= T.walk.max) {
          if (!v19) { b = q; path = w; continue; }
          const mark = saved.size; layWalk(q, w); // version 19: a greater tree whose walk lies under its branches, or whose wood walls ground off, is passed over for the next spot, not the whole grove
          if (!underBranch() && layouts < maxLayouts && (layouts++, reachable(map)[idx(...a.step)] && !cutsOff(laid))) { b = q; path = w; laidB = true; } else for (const i of [...saved.keys()].slice(mark)) { const tile = map.tiles[i]; for (const k2 of Object.keys(tile)) delete tile[k2]; Object.assign(tile, saved.get(i)); saved.delete(i); laid.delete(i); }
        }
      }
      if (!path) { undo(); continue; }
      if (!laidB) layWalk(b, path);
      trees.push(a, b);
      if (!v19 && underBranch()) { undo(); continue; }
    }
    const foot = trees[0].step;
    if (!laidB) { layouts++; if (!reachable(map)[idx(...foot)] || cutsOff(laid)) { undo(); continue; } } // the wood cuts the foot, or any ground, off: try elsewhere
    // Perches in the gaps: level with the branch below, two or three under the branch above, never on a hop.
    const hopGap = new Set(); for (const p of [...trees.flatMap((q) => q.hops), ...hops]) hopGap.add(idx((p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2));
    let pads = 0;
    for (const tr of trees) {
      const trunk = new Set(); for (let j = 0; j < tr.N; j++) for (let i = 0; i < tr.N; i++) trunk.add(idx(...turn(tr.op, tr.N, tr.tx, tr.ty)(i, j)));
      const cand = [];
      for (const q of tr.climb) for (const [dx, dy] of N4) {
        const x = q.p[0] + dx, y = q.p[1] + dy; if (!free(x, y) || hopGap.has(idx(x, y))) continue;
        const ns = N4.map(([ex, ey]) => [x + ex, y + ey]).filter(([nx, ny]) => laid.has(idx(nx, ny)) && !trunk.has(idx(nx, ny))).map(([nx, ny]) => at(nx, ny));
        if (ns.length < 2 || ns.some((n) => n.kind === "canopyTrunk" || n.pad)) continue;
        const lo = Math.min(...ns.map((n) => n.elev)), hi = Math.max(...ns.map((n) => n.elev));
        if (lo >= 2 && hi - lo >= T.pads.fall[0] && hi - lo <= T.pads.fall[1] && ns.every((n) => n.elev === lo || n.elev - lo >= T.pads.fall[0])) cand.push([x, y, lo]);
      }
      const seen = new Set(), order = cand.filter(([x, y]) => !seen.has(idx(x, y)) && seen.add(idx(x, y))).sort((p, q) => (h(`pad:${p[0]}:${p[1]}`) % 997) - (h(`pad:${q[0]}:${q[1]}`) % 997));
      let n = 0;
      for (const [x, y, lo] of order) {
        if (n >= T.pads.max) break; if (N4.some(([dx, dy]) => at(x + dx, y + dy)?.pad)) continue;
        if (v18 && [1, 2].some((k) => y + k < 32 && laid.has(idx(x, y + k)) && (at(x, y + k).elev || 0) > lo)) continue; // version 18: never behind a higher branch one or two rows nearer the camera, whose drawn face would hide it
        if (v18 && [1, 2, 3, 4, 5, 6].some((k) => { if (y - k < 0 || !laid.has(idx(x, y - k))) return false; const q = at(x, y - k), off = k - (lo - (q.elev - (q.slope ? .5 : 0))) * TREES_V18.drawnLevel; return off > -1.26 && off < 1; })) continue; // nor where its own drawn face would hide a branch behind it
        const was = { ...at(x, y) }, fresh = !saved.has(idx(x, y)); put(x, y, { kind: "canopyLeaf", elev: lo, slope: false, look: tr.look, pad: true, leaves: 1 });
        if (!reachable(map)[idx(...foot)] || cutsOff(laid)) { const tile = at(x, y); for (const k of Object.keys(tile)) delete tile[k]; Object.assign(tile, was); laid.delete(idx(x, y)); if (fresh) saved.delete(idx(x, y)); continue; } // a perch never walls the foot off
        n++;
      }
      pads += n;
      const nb = pick(h(`boughs:${tr.tx}:${tr.ty}`), T.boughs.count); tr.boughs = [];
      for (let k = 0; k < nb; k++) { const r = h(`bough:${tr.tx}:${tr.ty}:${k}`); tr.boughs.push({ at: .12 + .8 * ((r % 1000) / 1000), side: (r >>> 10) % 2 ? 1 : -1, len: T.boughs.len[0] + (T.boughs.len[1] - T.boughs.len[0]) * (((r >>> 11) % 100) / 100), lift: ((r >>> 18) % 5) / 10, leaves: 2 + (r >>> 21) % 3 }); }
    }
    if (v21 && longGapAt(map.tiles, 32, laid)) { undo(); continue; } // version 21: no two platforms face each other across a two-tile gap
    if ((v20 || form === "broad") && !readableTree(map, laid, trees, form === "broad")) { undo(); continue; } // version 20: so drawn (canopyRepaint), every climb tile shows but the one twin-covered tile a tree has
    // Version 26: a grove (TREES_V26.grove): companion trees round the climbed one, their trunks laid here on open ground a tile clear of
    // every wood (each kept only when the climb's foot is reached, no ground is walled off, no two-tile gap tempts a hop and, so drawn,
    // no climb tile more is hidden); their crowns are laid with the canopy layer below, and a trunk whose crown cannot be joined is
    // taken up again there.
    const comps = [];
    const GP = v27 ? { ...TREES_V26.grove, ...TREES_V27.grove } : TREES_V26.grove; // version 27: groves about half the sites (Tim, 2026-12-23: "make groves more common too")
    if (v26 && form !== "canopy" && (h("grove:on") % 1000) / 1000 < GP.share) {
      const G = GP, door = trees[trees.length - 1], dcx = door.tx + door.N / 2, dcy = door.ty + door.N / 2, want = pick(h("grove:n"), G.trees);
      const hidden = () => { const last = canopyAboveCrown(map.tiles, 32, { x0: door.tx, y0: door.ty, size: door.N, top: door.top }), xs = [...laid].map((i) => i % 32), ys = [...laid].map((i) => Math.floor(i / 32)), bx = Math.min(...xs) - 1, by = Math.min(...ys) - 1, n = Math.max(Math.max(...xs) - bx, Math.max(...ys) - by) + 2; return canopyRepaint(map.tiles, 32, { x: bx, y: by, n }, last).hiddenAfter.length; };
      const base = hidden(); let checks = 0;
      for (let k = 0; k < want && checks < G.layouts; k++) { let done = false;
        for (let s = 0; s < G.tries && !done && checks < G.layouts; s++) {
          const key = `grove:${k}:${s}`, N = pick(h(`${key}:n`), G.trunk), a = (h(`${key}:a`) % 1000) / 1000 * Math.PI * 2, d = G.dist[0] + (G.dist[1] - G.dist[0]) * ((h(`${key}:d`) % 1000) / 1000);
          const gx = Math.round(dcx + Math.cos(a) * d - N / 2), gy = Math.round(dcy + Math.sin(a) * d - N / 2), topC = door.top + G.top[h(`${key}:top`) % G.top.length];
          if (gx < G.margin || gy < G.margin || gx + N > 32 - G.margin || gy + N > 32 - G.margin || topC < G.minTop) continue;
          if (comps.some((c) => Math.hypot(c.tx + c.N / 2 - gx - N / 2, c.ty + c.N / 2 - gy - N / 2) < G.apart)) continue;
          let fit = true; for (let j = -G.ring; j < N + G.ring && fit; j++) for (let i = -G.ring; i < N + G.ring && fit; i++) { const x = gx + i, y = gy + j, inner = i >= 0 && j >= 0 && i < N && j < N; if (inner ? !free(x, y) || at(x, y).blocked : laid.has(idx(x, y))) fit = false; }
          if (!fit) continue;
          const look = h(`${key}:look`) % TREES.looks.length, mark = saved.size; checks++;
          for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) put(gx + i, gy + j, { kind: "canopyTrunk", elev: topC, slope: false, look });
          if (reachable(map)[idx(...foot)] && !cutsOff(laid) && !longGapAt(map.tiles, 32, laid) && hidden() <= base) { const r = h(`boughs:${gx}:${gy}`), nb = pick(r, T.boughs.count), boughs = [];
            for (let q = 0; q < nb; q++) { const b = h(`bough:${gx}:${gy}:${q}`); boughs.push({ at: .12 + .8 * ((b % 1000) / 1000), side: (b >>> 10) % 2 ? 1 : -1, len: T.boughs.len[0] + (T.boughs.len[1] - T.boughs.len[0]) * (((b >>> 11) % 100) / 100), lift: ((b >>> 18) % 5) / 10, leaves: 2 + (b >>> 21) % 3 }); }
            comps.push({ N, op: 0, tx: gx, ty: gy, top: topC, look, boughs, keys: [...saved.keys()].slice(mark) }); done = true; }
          else for (const i of [...saved.keys()].slice(mark)) { const tile = map.tiles[i]; for (const k2 of Object.keys(tile)) delete tile[k2]; Object.assign(tile, saved.get(i)); saved.delete(i); laid.delete(i); } } } }
    const cleared = new Set(laid), strip = new Set();
    if (v18) { // version 18: the wood's trees also leave the hop gaps and the strip the trunk is drawn up, so nothing stands in front of it
      for (const tr of trees) {
        for (const sd of tr.sides) for (const [x, y] of sd.gap || []) cleared.add(idx(x, y));
        const P = TREES_V18.columnPad, rows = Math.ceil(tr.top * TREES_V18.drawnLevel) + P;
        for (let y = Math.max(0, tr.ty - rows); y < tr.ty + tr.N; y++) for (let x = Math.max(0, tr.tx - P); x <= Math.min(31, tr.tx + tr.N - 1 + P); x++) strip.add(idx(x, y));
      }
    }
    map.objects = (map.objects || []).filter((o) => { const i = idx(Math.round(o.x), Math.round(o.y)); return !((o.jungle || (v14 && o.forest)) && cleared.has(i)) && !(o.kind === "tree" && strip.has(i)); }); // 672: a forest's own trees too; version 18: any tree in the trunk's strip
    map.enemySpawns = (map.enemySpawns || []).filter((q) => !laid.has(idx(Math.round(q.x), Math.round(q.y))));
    const door = trees[trees.length - 1], gate = turn(door.op, door.N, door.tx, door.ty)(Math.floor(door.N / 2), Math.floor(door.N / 2));
    const dest = canopyGateDestination(seed, rx, ry);
    map.objects.push({ id: `canopy-gate-${rx}-${ry}`, kind: "canopyGate", name: dest === "starfield" ? "A door in the great tree, full of stars" : "A door in the great tree, full of cloud", x: gate[0], y: gate[1], dest, actions: ["enter"], state: "open" });
    const xs = [...laid].map((i) => i % 32), ys = [...laid].map((i) => Math.floor(i / 32)), bx = Math.min(...xs) - 1, by = Math.min(...ys) - 1, n = Math.max(Math.max(...xs) - bx, Math.max(...ys) - by) + 2;
    const rec = (tr, low) => ({ x0: tr.tx, y0: tr.ty, size: tr.N, top: tr.top, look: tr.look, boughs: tr.boughs, ...(low ? { low: true } : {}) });
    const access = form === "canopy" ? trees[0] : door; // a canopy grove's door crown has no branches of its own: the record keeps the climb's
    map.canopy = { version: form === "broad" ? TREES_V22.version : v21 ? TREES_V21.version : v20 ? TREES_V20.version : v19 ? TREES_V19.version : v18 ? TREES_V18.version : v14 ? TREES_V14.version : TREE_VERSION, ...(v14 ? { region } : {}), form, x0: door.tx, y0: door.ty, size: door.N, height: door.top, top: door.top, branches: access.sides.length * 2, reach: access.sides.map((q) => q.L), dest, pads, walk: walk.length, ...(form === "canopy" ? { crowns: trees.length - 1, hops: hops.length } : {}), trees: trees.map((tr, i) => rec(tr, i < trees.length - 1)), box: { x: bx, y: by, n } };
    if (v23 && form !== "canopy") { // version 23: the canopy layer (TREES_V23); 24: its limb network (TREES_V24); 25: sized to the tree, with upper tiers (TREES_V25)
      const z = v25 ? canopyTreeSize(door) : 0, S = TREES_V25, opts = v25 ? { scale: Math.min(S.scale.maxScale, 1 + S.scale.per * z), len: Math.min(S.len.max, 1 + S.len.per * z), more: z >= S.more ? 1 : 0, max: S.max } : null;
      if (comps.length) Object.assign(opts, { max: TREES_V26.max, grove: comps.map((c) => ({ tx: c.tx, ty: c.ty, N: c.N, top: c.top })) }); // version 26: the grove's crowns, joined in one canopy
      const deck = v24 ? layCanopyNetwork(map, seed, rx, ry, door, trees, opts) : layCanopyLayer(map, seed, rx, ry, door);
      if (comps.length) { const kept = comps.filter((c, k) => deck?.grove?.joined.includes(`grove${k}`)); // a trunk whose crown was not joined is taken up again
        for (const c of comps) if (!kept.includes(c)) for (const i of c.keys) { const tile = map.tiles[i]; for (const k2 of Object.keys(tile)) delete tile[k2]; Object.assign(tile, saved.get(i)); }
        if (kept.length) map.canopy.trees = [...map.canopy.trees.slice(0, -1), ...kept.map((c) => ({ x0: c.tx, y0: c.ty, size: c.N, top: c.top, look: c.look, boughs: c.boughs, grove: true })), map.canopy.trees[map.canopy.trees.length - 1]];
        if (deck?.grove) { if (kept.length) deck.grove.trees = kept.length; else delete deck.grove; } }
      if (deck && v25) { const want = S.tiers.from.filter((f) => z >= f).length; deck.tiers = want ? layCanopyTiers(map, seed, rx, ry, door, want, opts.scale) : 0; deck.size = +z.toFixed(2); deck.cells = map.canopyDecks.reduce((n, d) => n + d.cells.length, 0); deck.decks = map.canopyDecks.length; }
      if (deck && v27) { const laid = layCanopyFeatures(map, seed, rx, ry, door, reachable(map), deck.grove?.trees || 0); deck.features = laid.map((o) => o.canopyFeature); } // version 27: features up top (TREES_V27)
      if (deck && v28) { const lived = layCanopyLife(map, seed, rx, ry, { size: canopyTreeSize(door), companions: deck.grove?.trees || 0, tiers: deck.tiers || 0, grove: !!deck.grove, safe: v29 }); deck.life = { foes: lived.foes.map((q) => q.kind), folk: lived.folk.length }; } // version 28: life up there (canopy-life.ts)
      if (deck) map.canopy = { ...map.canopy, version: v29 ? TREES_V29.version : v28 ? TREES_V28.version : v27 ? TREES_V27.version : v26 ? TREES_V26.version : v25 ? TREES_V25.version : v24 ? TREES_V24.version : TREES_V23.version, deck }; }
    return map.canopy;
  }
  return null;
}

// TREE_STANDARD (Tim, 2026-12-29: "it's still pretty much impossible to climb a great tree in standard view"): the climb as a route,
// for the standard view's way up (game.ts treeSteer, renderer.ts drawClimbCue). Read off the tiles as laid, never written: nothing
// generated changes. `entries`: the tree's wood (a `canopy` tile, not blocked, not the trunk) one level or less over open ground beside
// it, where the climb is begun; `route`: tile indices from the entry the climb starts at to the highest wood the walk reaches (each a
// step of one level at most from the one before: a breadth-first walk over the wood); `at`: each tile's place on the route, or -1.
// Worked out once per laid map (a WeakMap on its tile array) and kept; a few hundred tiles at most.
const CLIMB_ROUTES = new WeakMap();
const climbWood = (t) => !!t && t.canopy === true && !t.blocked && t.kind !== "canopyTrunk";
export function treeClimbRoute(map) {
  const T = map?.tiles; if (!Array.isArray(T) || !T.length || !map.canopy) return null; const known = CLIMB_ROUTES.get(T); if (known) return known;
  const w = Math.max(1, Number(map.width) || 32), h = Math.floor(T.length / w), N = [1, 0, -1, 0, 0, 1, 0, -1], prev = new Int32Array(T.length).fill(-2), q = [], entries = [];
  const ground = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return null; const u = T[y * w + x]; return u && !u.blocked && !u.canopy ? u : null; };
  for (let i = 0; i < T.length; i++) { const t = T[i]; if (!climbWood(t)) continue; const x = i % w, y = (i / w) | 0, e = Number(t.elev) || 0;
    for (let k = 0; k < 8; k += 2) { const u = ground(x + N[k], y + N[k + 1]); if (u && e - (Number(u.elev) || 0) <= 1 && e > (Number(u.elev) || 0)) { entries.push(i); prev[i] = -1; q.push(i); break; } } }
  let best = -1; for (let k = 0; k < q.length; k++) { const i = q[k], x = i % w, y = (i / w) | 0, e = Number(T[i].elev) || 0; if (best < 0 || e > (Number(T[best].elev) || 0)) best = i;
    for (let n = 0; n < 8; n += 2) { const X = x + N[n], Y = y + N[n + 1]; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (prev[j] !== -2 || !climbWood(T[j]) || Math.abs((Number(T[j].elev) || 0) - e) > 1) continue; prev[j] = i; q.push(j); } }
  const path = []; for (let i = best; i >= 0; i = prev[i]) path.push(i); path.reverse();
  const at = new Int16Array(T.length).fill(-1); path.forEach((i, k) => { at[i] = k; });
  const R = Object.freeze({ entries: Object.freeze(entries), route: Int32Array.from(path), at }); CLIMB_ROUTES.set(T, R); return R;
}
