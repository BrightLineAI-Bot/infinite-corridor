// Landscape Pack v1: overland geography layered onto generated sections.
//
// Biomes come from continuous world-scale noise sampled at global tile coordinates, so mountain ranges, deserts,
// coastlines and alien wilds span several sections and line up across section borders (like rivers and canyons).
// Each landscape tile may carry an elevation level (0-5). The player climbs one level per jump and may drop off any
// ledge: one level is safe, two to four hurt more and more, five or more are fatal (FALL_DAMAGE, the traversal-feel passes;
// generators still plan as if four killed, their own pinned `lethalDrop`/`fatal` numbers). Generation guarantees
// every walkable tile can be reached from the plaza by climbing at most one level at a time, so cliffs exist but nothing
// is stranded. `slope` tiles (stairs, trails, dune faces, sky bridges' ramps) are walked by anyone; ground creatures
// only change level on slopes. Mountains add sky bridges between high plateaus and, sometimes, an erupting volcano.
//
// Sections already explored keep their original terrain (Game.loadArea pins the version in the atlas); the starting
// ring, settlements, exit corridors, the central plaza, structures, rivers/canyons, objects and spawns are protected.
import { LANDFORM_DECKS, landDeck, landDeckRuns, landDeckFits, assignLandTiers, keepReachedDecks, landDeckReach, landDeckBoth, layLandDeckLife, deckOverOk } from "./landform-decks.js?v=r1553-cb112292b3d7"; // landscape 46: land decks (KARST_V46, RANGES_V46)
import { farCivAt } from "./far-realms.js?v=r1553-cb112292b3d7";
import { MACHINE_HOMEWORLD, HOMEWORLD_WALKABLE, HOMEWORLD_BLOCKED, HOMEWORLD_LETHAL, HOMEWORLD_REGION_ATLAS, FORM_KIND, homeworldDistance, homeworldZone, homeworldRecord, wallSides, homeworldHamletKept } from "./machine-homeworld.js?v=r1553-cb112292b3d7";
import { hashSeed, byHash } from "./random.js?v=r1553-cb112292b3d7";
import { roofDecksOfTile } from "./roof-decks.js?v=r1553-cb112292b3d7";
import { placeDock } from "./boats.js?v=r1553-cb112292b3d7";
import { activeFrame, frameFor, toFrame } from "./journey-start.js?v=r1553-cb112292b3d7";
import { growTrees, TREES_V14, TREES_V18, TREES_V22, TREES_V23, TREES_V24, TREES_V25, TREES_V26, TREES_V27, TREES_V28, TREES_V29 } from "./trees.js?v=r1553-cb112292b3d7";
import { growMushrooms, MUSHROOM_KINDS } from "./great-mushrooms.js?v=r1553-cb112292b3d7";
import { DOMAIN_WALKABLE, DOMAIN_BLOCKED } from "./domain-looks.js?v=r1553-cb112292b3d7";
import { trapHit, TRAP_REGION } from "./dungeon-traps.js?v=r1553-cb112292b3d7";
import { castleQuarterMay } from "./castles.js?v=r1553-cb112292b3d7";

// Version 1: release 94 landscape. Version 2 (Waterbodies, water world W1): seas spanning many sections with islands
// and a deep-ocean band, inland lakes, swamps and poison swamps. Version 3 (the Skiff, W2): docks with a Shipwright.
// Each section keeps the version it was first seen with.
export const LANDSCAPE_VERSION = 47; // 47: round 5a's follow-up and round 5b (KARST_V47: more mobility towers and catwalks between any two towers, railed or open; RANGES_V47: arches on more passes, railed or open; GREAT_CANYONS: great canyons with raised rims, bridges, arches, wall ledges and dig points; landform-decks.ts). 46: land decks (landform-decks.ts LANDFORM_DECKS; KARST_V46, RANGES_V46): in the Karst Jungle its liana sky-bridges are strung as decks over a floor still walked under them, ledges of rock on the towers' faces every three levels for the Grip (cling, a ledge, cling again), railed catwalks between the mobility towers, and a few creatures up on them; in the Great Ranges a natural arch of rock over each pass at crest level (the ridge walked end to end, the pass under it) and ledges on the sheer three-level faces. 45: a great tree or grove that holds a settlement of the Bowerkin has no hostile canopy creatures (trees.ts TREES_V29; Tim, 2026-12-24: "the tree canopies with the towns can feel safe"); nothing else changes. 44: life up in a great tree's canopy (trees.ts TREES_V28, canopy-life.ts: creatures that stand and path on its decks, limbs, bridges and tiers, and on a bigger crown or a grove a small settlement of the Bowerkin); nothing else changes. 43: features up top on a great tree's canopy, by its size (trees.ts TREES_V27: a cache, a nest, a rain pool, a grove shrine, a lookout, a vine down). 42: groves of great trees whose crowns join in one canopy (trees.ts TREES_V26: companion trees with crown decks of their own, shared decks and bridges). 41: great trees sized to their height and girth, the biggest with upper canopy tiers over and beside the crown deck (trees.ts TREES_V25). 40: the great tree's limb network (trees.ts TREES_V24: forked limbs walked down and up from the crown deck, rest landings and vistas, loops between limbs, and limbs down to the climb that it passes under). // 39: the great tree's canopy layer (trees.ts TREES_V23: a crown deck wider than the trunk and winding walkways, platform cells at their own heights over the ground, stood on as roof decks are). 38: the broad great tree (trees.ts TREES_V22: a 5-tile crown deck, limbs two tiles wide joined at their tips by a walked bough, no hop; tried before the older forms, which follow unchanged where it does not fit). 37: the Painted Hills (REGIONS_V37, STRATA, applyStrata: rounded badland hills of banded clay, each level a stratum of its own colour (oxide red, ochre, bone cream, rose, mauve) dipping slowly across the country so the bands drift from hill to hill, every step one level, the cliff faces striped with the strata beneath; pale washes between them with sage scrub and turquoise alkali pools; banded hoodoo spires on the high crowns; now and then a prospector's cache on the highest crown). 36: the Calcine's towns are rarer (machine-homeworld.ts MACHINE_HOMEWORLD.hamlets, homeworldHamletKept: refugees' hamlets, about a third as common as elsewhere); nothing else changes. 35: the Machine Homeworld (machine-homeworld.ts MACHINE_HOMEWORLD, applyHomeworld: the Machine Queen's own round country far out at a seeded bearing, the Calcine: porcelain plates seamed with red sinew veins, silver plating, sensor moss, smooth avenues along the lanes; on a lattice of eight-tile plots, domes, bishop-cleft domes, spires and stepped halls with long lit windows, many on stepped daises; biomechanical flora; the capital's footprint reserved round its centre behind the Seam Wall); 34: the Lantern Wards (REGIONS_V34, WARDS, applyWards: a still-lit city far out on a grid of eight-tile blocks: cobbled streets round every block, canals every third block along one axis crossed by stone bridges, lantern towers of four or five tiles a side climbed by a switchback of one-level steps to verdigris roofs 10 to 22 levels up, railed sky-bridges strung between them at height, squares with fountains, gardens with trees, lamps; and in a wards section the great buildings stand more often, as apartments: BUILDINGS.wards); 33: the Karst Jungle's tall towers (KARST_V33, applyKarst33: towers of four or five tiles a side climbed by a switchback of one-level steps up to a tiered summit some 13 to 25 levels up, liana bridges strung between them at height, some with rails and some without, lethal falls off the tops; REGIONS_V33: karst country of its own, uneven and patchy, from the fenland, the strange growth, the deserts and the lake country, instead of half the far fenland); 32: the Karst Jungle (REGIONS_V32, applyKarst: a rainforest over limestone: stepped karst towers draped in moss rising out of the jungle floor, some crowned with a bare pinnacle, brown rivers winding along each region's bearing crossed on liana bridges, turquoise cenotes ringed with pale rock, fern brakes that slow the step, orchid banks, strangler figs and jungle trees, now and then a cache in a tower's crown); 31: the Frozen Sea (REGIONS_V31, applyFloes: a sea frozen into plates of pack ice, open leads of black water between them crossed where they have refrozen thin, pressure ridges where the plates have crushed together, icebergs frozen in that step up to a snow crown, fields of penitente ice blades, now and then a cache in an iceberg's crown); 30: the Great Ranges (REGIONS_V30, applyRanges: long ranges of high ridges along each region's bearing, a gentle flank stepping up through foothills to crags and snow-capped summits, and a sheer face on the other side; passes cut through at intervals, scree that slows, alpine lakes and meadows in the valleys between, now and then a climbers' cache on a summit reached by a switchback trail); 29: the Cloudfells (REGIONS_V29, applyFells: rolling granite uplands standing out of a sea of low cloud: heather fells stepping up one level at a time to crag-paved tops with granite tors, and in the hollows under the cloud moss, peat hags that slow the step and wadeable tarns, now and then a shepherd's cache by a summit); 28: the Oasis Ergs (REGIONS_V28, applyOasis: long pale seif dunes along each region's bearing, a gentle windward flank and a steep slip face up to a crest, and in the corridors between them reed-fringed wadis strung with turquoise oasis pools, date palms, patches of sinking sand that slow the step, now and then a caravan's cache on a crest); 27: the Magma Rivers (REGIONS_V27, applyMagma: channels of lava running along each region's bearing between raised scoria levees, crusted over here and there into bridges, cinder cones with a lava crater and a climbable rim, fumaroles ringed with sulphur, now and then a cache on a rim); 26: the Marrowworks (REGIONS_V26, applyMarrow: a buried biomechanical engine: vertebral causeways with chevron ribs stepping down either side, gutters with lethal sumps spanned by sinew bridges, ichor pools, conduits, vents, rib-tip tusks, now and then a ribcage with a cache); 25: the Lunar Wastes (REGIONS_V25, applyLunar: regolith highlands and basalt maria, craters of three sizes with raised rims, sunken floors and central peaks, ejecta rays, boulders, rilles with natural bridges, now and then a monolith); 24: the Rimeglaciers (REGIONS_V24, applyGlacier: stepped ice sheets with icefalls, crevasse fields and snow bridges, seracs, moraine, melt pools); 23: the Reckoning Fields (REGIONS_V23, applyReckoning: self-similar figures computed from each region's site, raised plates, monoliths); 22: the canopy grove (trees.ts TREES_V21: several great trees joined at crown height by branch bridges, one climbed; walk hops only over open ground, no two-tile gaps); 772: Terrace Springs (REGIONS_V21, applyTerraces: stepped sinter terraces, spring pools, hot springs); 768: the last spires back (trees.ts TREES_V20: every side may be three tiles again; a tree is laid only where every climb tile is drawn, with canopyRepaint); 764: tall spires again (trees.ts TREES_V19: groves tried first and harder, tall spires, then the earlier spire reach, every readable turn); 758: great-tree platforming review (trees.ts TREES_V18: taller climbs, open hop gaps, perches and the forest's trees kept out of the trunk's drawn strip); 721: the great mushrooms beyond a thousand sections (great-mushrooms.ts); 717: the Storm Halls' pillar lands; 716: the far civilisations (far-realms.ts FAR_CIVS) take their own land (each from its `landSince`); // 672: great trees found where they fit, and in forests and amberwood too (trees.ts TREES_V14); 645: the tree package (trees.ts: spires and groves, perches, leaves); 631: giant canopy trees in the jungle (633: rebuilt tall, before 631 was published); 629: petrified woods, savanna, reef flats, amberwood, obsidian fields; 625: jungles, carapace wastes, salt marshes, crystal fields, sporewoods; 617: fog moors; release 569: world regions (REGIONS); 573: forest and frost regions, region names; 579: moonlands; 583: volcanic regions; 591: pillar lands; earlier versions are kept for the sections pinned to them
export const LIFT_PER_LEVEL = 0.34; // drawn height of one elevation level, in tiles
export const CANOPY_LIFT = 2; // release 637: a great tree's levels are drawn this many times taller (the climb is unchanged)
export const tileLiftScale = (t) => (t?.canopy ? CANOPY_LIFT : t?.roofLift || 1); // a great building's roof is drawn at the top of its facade (great-buildings.ts)
export const MAX_LEVEL = 5;
// Fraction of max health lost when dropping this many levels; FALL_LETHAL levels or more is fatal. The traversal-feel pass
// (Tim, 2026-12-24: "softer falls", traversal an integral part of the game): was { 2: .15, 3: .4 } and fatal from 4. Now each
// level costs more than the last (10, 25, 45, 70%), so a drop still reads as a consequence, a landing roll (FALL.roll, one level
// less) always saves a real share (15 to 25 points), and a hurt landing still never kills (game.ts leaves at least 1 health):
// only six levels or more do, so the fatal edge moves out by two levels as Tim asked.
// Traversal round 2 (Tim, 2026-12-24: "The high spots can be fatal... there's gotta be some consequences"; then "It can kill at 5
// levels or 6 levels... falls should kill you after a certain point"): one table everywhere, fatal from five. Two to four levels
// keep 10, 25 and 45%; a landing roll (one level less) turns a five-level fall into a 45% landing.
export const FALL_DAMAGE = Object.freeze({ 1: 0, 2: .1, 3: .25, 4: .45 });
export const FALL_LETHAL = 5;
export function fallDamage(drop, maxHp) {
  if (drop <= 1) return 0;
  if (drop >= FALL_LETHAL) return Infinity;
  const lower = Math.floor(drop);
  const fraction = drop - lower;
  const from = FALL_DAMAGE[lower];
  const to = FALL_DAMAGE[Math.min(FALL_LETHAL - 1, lower + 1)];
  return Math.ceil(maxHp * (from + (to - from) * fraction));
}
export const BIOMES = {
  mountains: { id: "mountains", name: "Snowpeak Range", atlas: "#d9e3ea" },
  desert: { id: "desert", name: "Dune Sea", atlas: "#d6b26e" },
  coast: { id: "coast", name: "Shattered Coast", atlas: "#3f7fa3" },
  alien: { id: "alien", name: "Lumen Wilds", atlas: "#9a6fe0" },
  castle: { id: "castle", name: "Overland Castle", atlas: "#8a7f73" },
  sea: { id: "sea", name: "Open Sea", atlas: "#1d4f7a" },
  isles: { id: "isles", name: "Scattered Isles", atlas: "#4f9fb0" },
  lake: { id: "lake", name: "Stillwater Lake", atlas: "#4a90c8" },
  swamp: { id: "swamp", name: "Sunken Fen", atlas: "#5d6b3c" },
  blight: { id: "blight", name: "Blight Mire", atlas: "#7cbf3a" },
};
// Release 573: ground laid by a region rather than by the landscape fields (biomeFor never reports these).
export const REGION_GROUNDS = { forest: { id: "forest", name: "Deepwood", atlas: "#2f5a34" }, frost: { id: "frost", name: "Frostlands", atlas: "#dce9f2" }, lunar: { id: "lunar", name: "Moonlands", atlas: "#b4b7bf" }, volcanic: { id: "volcanic", name: "Firelands", atlas: "#3a2420" }, pillars: { id: "pillars", name: "Pillar Lands", atlas: "#b9784c" }, fog: { id: "fog", name: "Fog Moors", atlas: "#7f8a86" }, jungle: { id: "jungle", name: "Jungle", atlas: "#1f6b2c" }, biomech: { id: "biomech", name: "Carapace Wastes", atlas: "#4a4f57" }, salt: { id: "salt", name: "Salt Marsh", atlas: "#e4dfd0" }, crystal: { id: "crystal", name: "Crystal Fields", atlas: "#8fd3e8" }, fungal: { id: "fungal", name: "Sporewood", atlas: "#7a4f8a" }, petrified: { id: "petrified", name: "Petrified Wood", atlas: "#8d8a82" }, savanna: { id: "savanna", name: "Savanna", atlas: "#c9a84a" }, reef: { id: "reef", name: "Reef Flats", atlas: "#e48f7a" }, amber: { id: "amber", name: "Amberwood", atlas: "#b8652a" }, obsidian: { id: "obsidian", name: "Obsidian Fields", atlas: "#1d1b22" }, terraces: { id: "terraces", name: "Terrace Springs", atlas: "#bfe0d8" }, reckoning: { id: "reckoning", name: "Reckoning Fields", atlas: "#2c3270" }, glacier: { id: "glacier", name: "Rimeglacier", atlas: "#8fc6e4" }, regolith: { id: "regolith", name: "Lunar Waste", atlas: "#9eabc2" }, marrow: { id: "marrow", name: "Marrowworks", atlas: "#446357" }, magma: { id: "magma", name: "Magma Rivers", atlas: "#8a2e14" }, oasis: { id: "oasis", name: "Oasis Ergs", atlas: "#d8c8a2" }, fells: { id: "fells", name: "Cloudfells", atlas: "#98a491" }, ranges: { id: "ranges", name: "Great Ranges", atlas: "#7b986b" }, floes: { id: "floes", name: "Frozen Sea", atlas: "#7eb0bc" }, karst: { id: "karst", name: "Karst Jungle", atlas: "#46804a" }, strata: { id: "strata", name: "Painted Hills", atlas: "#b48c80" }, wards: { id: "wards", name: "Lantern Wards", atlas: "#a05a66" }, homeworld: { id: "homeworld", name: "Calcine", atlas: HOMEWORLD_REGION_ATLAS } };
// Waterbodies (version 2) balance table. `continent` bends the ocean field so whole seas form; `island` lifts land back
// out of open water; `deep` is how far above the ocean threshold deep water starts.
export const WATERBODIES = {
  continent: { scale: 1100, weight: 1.2 },
  island: { scale: 38, threshold: .66, lift: 4 },
  deep: .07,
  lake: { scale: 40, water: .785, rim: .765 },
  swamp: { scale: 110, threshold: .65, blight: .725, pool: .74, mire: .58, poolScale: 3.3 },
  landmarkMacrocell: 5,
};
// Water every map treats as lethal without the Tidemantle (rivers and dungeon water are generator-made, not landscape).
export const DEEP_WATER = ["ocean", "deepOcean", "lakeWater", "swampWater", "toxicWater"];
// Terrace Springs (version 21): the walkable kinds (applyTerraces); `springVent` is blocked.
const TERRACE_WALKABLE = ["sinterTerrace", "sinterRim", "springPool", "springMat", "springFringe"];
// The Reckoning Fields (version 23): the walkable kinds (applyReckoning); `ruleMonolith` is blocked.
const RECKONING_WALKABLE = ["ruleSlate", "ruleCell", "ruleNode"];
// The Rimeglaciers (version 24): the walkable kinds (applyGlacier); `serac` is blocked and a crevasse is lethal `abyss` (`crevasse` set).
const GLACIER_WALKABLE = ["glacierIce", "firn", "moraine", "meltPool", "snowBridge"];
// The Lunar Wastes (version 25): the walkable kinds (applyLunar); `lunarBoulder`, `craterMount`, `lunarMonolith` and `fallenMonolith` are blocked and a
// deep rille is lethal `abyss` (`rille` set).
const LUNAR_WALKABLE = ["regolith", "mareBasalt", "craterBowl", "shadowIce", "lunarRim", "ejectaRay", "rilleFloor", "rilleBridge"];
// The Marrowworks (version 26): the walkable kinds (applyMarrow); `ribTusk`, `marrowConduit` and `marrowVent` are blocked and a sump
// is lethal `abyss` (`sump` set).
const MARROW_WALKABLE = ["marrowPlate", "marrowGutter", "ribCrest", "vertebraWay", "ichorPool", "sinewBridge"];
export const MARROW_BLOCKED = ["ribTusk", "marrowConduit", "marrowVent"];
// The Magma Rivers (version 27): the walkable kinds (applyMagma); `fumaroleVent` is blocked and a channel or crater is lethal `lava`
// (`magma` set: "river" or "crater"). No kind here may contain "lava" or "magma": the Close View reads those as melt.
const MAGMA_WALKABLE = ["cinderPlain", "pahoehoe", "ashDrift", "scoriaLevee", "crustBridge", "cinderCone", "coneRim", "sulfurCrust"];
export const MAGMA_BLOCKED = ["fumaroleVent"];
// The Oasis Ergs (version 28): the walkable kinds (applyOasis); `palmTree` is blocked. `sinkSand` is walkable but slow (water-traversal.ts
// MIRE.slow). No kind here may contain "pit", "hole", "void", "lava", "magma", "cinder" or "ember": the Close View reads those as hazards.
const OASIS_WALKABLE = ["ergSand", "slipDune", "duneRidge", "wadiClay", "reedFen", "oasisPool", "sinkSand"];
export const OASIS_BLOCKED = ["palmTree"];
// The Cloudfells (version 29): the walkable kinds (applyFells); `graniteTor` is blocked. `peatHag` is walkable but slow (water-traversal.ts
// MIRE.slow). No kind here may contain "sea" (the Close View reads it as water), "pit", "hole", "void", "lava", "magma", "cinder" or "ember".
const FELLS_WALKABLE = ["fellGrass", "fellCrag", "screeSlope", "cloudMoss", "peatHag", "tarnPool"];
export const FELLS_BLOCKED = ["graniteTor"];
// The Great Ranges (version 30): the walkable kinds (applyRanges); `crestPinnacle` is blocked. `talusSlope` is walkable but slow (water-traversal.ts
// MIRE.slow); `alpineLake` is wadeable. No kind here may contain "sea", "pit", "hole", "void", "abyss", "lava", "magma", "cinder" or "ember".
const RANGES_WALKABLE = ["alpineMeadow", "alpineLake", "foothillGrass", "rangeRock", "rangeSnow", "summitSnow", "talusSlope", "colTrail", "rangeTrail", "chuteSlope", "rockfallSlope", "crackedCrag"];
export const RANGES_BLOCKED = ["crestPinnacle"];
// The Frozen Sea (version 31): the walkable kinds (applyFloes); `leadWater` (open water between the plates) and `penitente` (an ice blade)
// are blocked, and nothing here kills. No kind here may contain "sea", "pit", "hole", "void", "abyss", "lava", "magma", "cinder" or "ember",
// and only `leadWater` may read as water to the Close View.
const FLOES_WALKABLE = ["floeIce", "sastrugiSnow", "blackIce", "nilasIce", "hummockIce", "ridgeIce", "bergIce", "bergSnow"];
export const FLOES_BLOCKED = ["leadWater", "penitente"];
// The Karst Jungle (version 32): the walkable kinds (applyKarst); `jungleRiver` and `cenoteWater` (open water, never lethal), `karstSpire` (a bare
// limestone pinnacle) and `stranglerFig` (a fig's cage of roots) are blocked. `fernMoss` is walkable but slow (water-traversal.ts MIRE.slow).
// No kind here may contain "sea", "pit", "hole", "void", "abyss", "lava", "magma", "cinder" or "ember", and only the river and the pool may read
// as water to the Close View.
// Version 33 adds `lianaSkyBridge`: a liana bridge strung between two towers at height (it floats: karstSpan), railed or not (karstRail).
const KARST_WALKABLE = ["rainLoam", "fernMoss", "orchidMoss", "karstStone", "karstMoss", "lianaBridge", "cenoteRim", "lianaSkyBridge"];
export const KARST_BLOCKED = ["jungleRiver", "cenoteWater", "karstSpire", "stranglerFig"];
// The Lantern Wards (version 34): the walkable kinds (applyWards); `canalWater` is
// open water, never lethal; `cityFountain` and `cityLamp` stand. No kind here may contain "sea", "pit", "hole", "void", "abyss", "lava", "magma",
// "cinder" or "ember", and only the canal may read as water to the Close View.
export const WARDS_WALKABLE = ["cityCobble", "cityFlags", "cityGrass", "cityBloom", "canalBridge", "cityTower", "cityTerrace", "cityRoof", "citySkyBridge"];
export const WARDS_BLOCKED = ["canalWater", "cityFountain", "cityLamp"];
// The Painted Hills (version 37): the walkable kinds (applyStrata); `strataSpire` (a banded hoodoo) is blocked, and nothing here kills. No kind
// here may contain "sea", "pit", "hole", "void", "abyss", "lava", "magma", "cinder" or "ember", and only `alkaliPool` may read as water to the Close View.
export const STRATA_BANDS = ["strataRed", "strataOchre", "strataCream", "strataRose", "strataMauve"]; // the strata, bottom to top, repeating
const STRATA_WALKABLE = ["washSand", "sageScrub", "alkaliPool", ...STRATA_BANDS, "gorgeFloor", "gorgeRim", "redrockFloor", "sandstoneRim", "duneCutFloor", "duneCutRim"]; // version 47: the great canyons' floor and caprock rim (GREAT_CANYONS)
export const STRATA_BLOCKED = ["strataSpire"];
// The Machine Homeworld (version 35): its kinds are machine-homeworld.ts HOMEWORLD_WALKABLE and HOMEWORLD_BLOCKED (applyHomeworld).
export { HOMEWORLD_WALKABLE, HOMEWORLD_BLOCKED } from "./machine-homeworld.js?v=r1553-cb112292b3d7";
// Thresholds tuned so roughly a third of sections carry a landscape feature (see tests/landscape.test.ts).
const T = { ocean: 0.70, beach: 0.675, mountain: 0.68, alien: 0.75, desert: 0.67 };
const SHALLOWS_FROM = T.ocean - .012; // sea level above which water is shallows (below it, beach)
const WALKABLE_LANDSCAPE = new Set(["craterFloor", /* Canyon craters */ "arcFloor", "arcStair", /* the ruined arcologies (keeps.ts) */ "snowRock", "snowPeak", "mountainRock", "alpineGrass", "mountainTrail", "sand", "duneCrest", "duneFace",
  "beach", "shallows", "dock", "bogGround", "mireWater", "toxicBog", "toxicMire", "alienMoss", "alienPlatform", "castleCourt", "castleStair", "battlement", "mesaTop", "skyBridge", "volcanicRim", "ashSlope", "forestFloor", "snowField", "lakeIce", "moonDust", "craterFloor", "craterRim", "basalt", "basaltFissure", "pillarGround", "skyPlatform", "fogMoor", "mistPool", "jungleFloor", "jungleMire", "ribPlate", "oilSlick", "saltCrust", "brinePool", "crystalShale", "prismPool", "sporeLoam", "sporeBed", "stoneLitter", "silicaPool", "savannaGrass", "wateringHole", "reefFlat", "tidePool", "amberLitter", "amberPool", "obsidianFloor", "quicksilverPool", "canopyBranch", "canopyCrown", "canopyLeaf", ...MUSHROOM_KINDS, "thornBasalt", "thornFloor", "thornShards", ...DOMAIN_WALKABLE, ...TERRACE_WALKABLE, ...RECKONING_WALKABLE, ...GLACIER_WALKABLE, ...LUNAR_WALKABLE, ...MARROW_WALKABLE, ...MAGMA_WALKABLE, ...OASIS_WALKABLE, ...FELLS_WALKABLE, ...RANGES_WALKABLE, ...FLOES_WALKABLE, ...KARST_WALKABLE, ...WARDS_WALKABLE, ...STRATA_WALKABLE, ...HOMEWORLD_WALKABLE]); // 721: great mushroom caps; 723: the Thornglass Caldera (far-domains.ts) // 631: canopy trees (canopyTrunk is blocked) // 629: the second palette // 617: fog moors; 625: the palette regions // release 573: forestFloor..lakeIce; 579: the moon; 583: basalt; 591: pillar lands

// ---------------------------------------------------------------- noise
// Perf pack (worldgen WG-09): a lattice value is hashSeed(`${key}:${ix}:${iy}`), and a section needs about 70k of them, each
// building and hashing a new string. hashSeed is FNV-1a, which reads its input in order, so the state after `${key}:` is
// worked out once per key (the same code-point loop hashSeed runs) and only the digits are fed per sample: the same values.
const FNV_PRIME = 16777619, latticeStates = new Map(), octaveKeys = new Map();
function latticeState(key) {
  let h = latticeStates.get(key);
  if (h === undefined) { h = 2166136261; for (const c of `${key}:`) { h ^= c.charCodeAt(0); h = Math.imul(h, FNV_PRIME); } if (latticeStates.size >= 4096) latticeStates.clear(); latticeStates.set(key, h); }
  return h;
}
function feed(h, n) { const s = `${n}`; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, FNV_PRIME); } return h; }
const latticeAt = (state, ix, iy) => ((feed(Math.imul(feed(state, ix) ^ 58 /* ":" */, FNV_PRIME), iy) >>> 0) % 10007) / 10007;
function lattice(key, ix, iy) { return latticeAt(latticeState(key), ix, iy); }
const smooth = (t) => t * t * (3 - 2 * t);
function valueNoiseAt(state, x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = smooth(x - ix), fy = smooth(y - iy);
  const a = latticeAt(state, ix, iy), b = latticeAt(state, ix + 1, iy), c = latticeAt(state, ix, iy + 1), d = latticeAt(state, ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}
export function valueNoise(key, x, y) { return valueNoiseAt(latticeState(key), x, y); }
// The lattice states of `${key}:${o}` for each octave o, kept per key.
function octaveStates(key) { let s = octaveKeys.get(key); if (!s) { s = []; if (octaveKeys.size >= 1024) octaveKeys.clear(); octaveKeys.set(key, s); } return s; }
export function fbm(key, x, y, octaves = 3) { return fbmWith(key, octaveStates(key), x, y, octaves); }
function fbmWith(key, states, x, y, octaves) {
  let sum = 0, amp = 1, norm = 0;
  for (let o = 0; o < octaves; o++) { const st = states[o] ??= latticeState(`${key}:${o}`); sum += valueNoiseAt(st, x * 2 ** o, y * 2 ** o) * amp; norm += amp; amp *= .5; }
  return sum / norm;
}
export { lattice as latticeValue }; // for the perf-pack test, which checks it against hashSeed

// ---------------------------------------------------------------- fields (global tile coordinates)
// Perf spikes: each field sample built its key string (`${seed}:land:ocean`) and looked its octave states up by it, about
// 10,000 times a section. The states are now kept per field name for the seed last asked about: the same states, the same values.
const fieldKeys = { seed: undefined, byName: new Map() };
function fieldFbm(seed, name, x, y, octaves = 3) {
  if (fieldKeys.seed !== seed) { fieldKeys.seed = seed; fieldKeys.byName.clear(); }
  let f = fieldKeys.byName.get(name); if (!f) { const key = `${seed}:land:${name}`; fieldKeys.byName.set(name, f = { key, states: octaveStates(key) }); }
  return fbmWith(f.key, f.states, x, y, octaves);
}
const field = {
  ocean: (seed, gx, gy) => fieldFbm(seed, "ocean", gx / 150, gy / 150),
  mountain: (seed, gx, gy) => fieldFbm(seed, "mountain", gx / 96, gy / 96),
  desert: (seed, gx, gy) => fieldFbm(seed, "desert", gx / 120, gy / 120),
  alien: (seed, gx, gy) => fieldFbm(seed, "alien", gx / 100, gy / 100),
  // version 2
  continent: (seed, gx, gy) => fieldFbm(seed, "continent", gx / WATERBODIES.continent.scale, gy / WATERBODIES.continent.scale, 2),
  island: (seed, gx, gy) => fieldFbm(seed, "island", gx / WATERBODIES.island.scale, gy / WATERBODIES.island.scale),
  lake: (seed, gx, gy) => fieldFbm(seed, "lake", gx / WATERBODIES.lake.scale, gy / WATERBODIES.lake.scale, 2),
  wet: (seed, gx, gy) => fieldFbm(seed, "wet", gx / WATERBODIES.swamp.scale, gy / WATERBODIES.swamp.scale),
};
// ---------------------------------------------------------------- world regions (release 569)
// Tim, 2026-10-29: "when I look at the Atlas... with random tiles... it just kind of just looks muddied. And there's no clear
// direction... we can have larger... regions... a random region size and type... I don't want all the sections to be like...
// circles or squares or any kind of... uniform shape... there can also be... sections where they're just like random tiles. So
// you never know what you're gonna get". Version 4 lays a deterministic map of regions over the world: one site per
// `cell`×`cell` block of sections, jittered inside it, each with a type (weighted, `types`) and a weight that grows or shrinks
// its share (a power diagram, so sizes vary from a handful of sections to dozens). Section coordinates are warped by noise
// (`warp`, `warpScale`) before the nearest site is found, so borders wander. A region does not paint tiles: it leans the
// landscape fields its way (`lean`), so the land inside it is that land and its edges blend over `blend` sections. "wild"
// regions leave the fields alone (the old mix). Dream regions only stand past the Far Sleep's edge (elsewhere they are wild),
// and the three plains (ash, glass, ember) also give their region one ground colour where no landscape lies. Within
// `heartland` sections of Ember Refuge (straight-line) the old mix stands, and regions take hold over the next `fadeIn`.
// Pure; cached per site cell.
export const REGIONS = { heartland: 12, fadeIn: 4, cell: 9, jitter: .8, weightSpread: 3.5, warp: 3.2, warpScale: 7, blend: 1.4,
  types: [["wild", 2.2], ["sea", 1.1], ["mountains", 1], ["desert", 1], ["alien", .8], ["swamp", .7], ["lakes", .6], ["isles", .6], ["dream", .45], ["ashfields", .7], ["glasslands", .6], ["emberlands", .6]],
  lean: { sea: { ocean: .32 }, isles: { ocean: .2 }, mountains: { mountain: .3, ocean: -.25 }, desert: { desert: .3, ocean: -.25, wet: -.3, lake: -.2 },
    alien: { alien: .3, ocean: -.2 }, swamp: { wet: .11, ocean: -.2, desert: -.3 }, lakes: { lake: .2, ocean: -.15 }, dream: { ocean: -.2, mountain: -.2 },
    ashfields: { ocean: -.25, mountain: -.25, desert: -.3, alien: -.3, wet: -.3, lake: -.2 }, glasslands: { ocean: -.25, mountain: -.25, desert: -.3, alien: -.3, wet: -.3, lake: -.2 },
    emberlands: { ocean: -.25, mountain: -.25, desert: -.3, alien: -.3, wet: -.3, lake: -.2 },
    forest: { ocean: -.15, desert: -.35, alien: -.3, wet: -.12, mountain: -.1, lake: -.05 }, lunar: { ocean: -.3, wet: -.4, lake: -.3, desert: -.25, mountain: -.15, alien: -.15 }, /* 579 */ pillars: { ocean: -.3, wet: -.4, lake: -.3, desert: -.15, mountain: -.2, alien: -.2 }, /* 591 */ fog: { ocean: -.2, desert: -.35, alien: -.3, mountain: -.15, lake: -.1 }, /* 617 */ jungle: { ocean: -.2, desert: -.4, alien: -.25, mountain: -.15, wet: .04 }, biomech: { ocean: -.3, wet: -.35, lake: -.3, desert: -.2, alien: -.2, mountain: -.2 }, salt: { ocean: -.18, desert: -.1, alien: -.3, mountain: -.25, lake: -.1 }, crystal: { ocean: -.3, wet: -.35, lake: -.25, desert: -.25, alien: -.1, mountain: -.15 }, fungal: { ocean: -.25, desert: -.4, alien: -.15, mountain: -.2, wet: -.05 }, /* 625 */ petrified: { ocean: -.25, wet: -.3, lake: -.2, desert: -.15, alien: -.25, mountain: -.15 }, savanna: { ocean: -.25, wet: -.3, desert: -.05, alien: -.3, mountain: -.25 }, reef: { ocean: -.1, desert: -.3, alien: -.2, mountain: -.3, lake: .05 }, amber: { ocean: -.2, desert: -.35, alien: -.3, mountain: -.15 }, obsidian: { ocean: -.3, wet: -.4, lake: -.3, desert: -.2, alien: -.15, mountain: -.1 }, /* 629 */ volcanic: { ocean: -.3, wet: -.45, lake: -.35, desert: -.2, alien: -.2, mountain: .05 }, /* 583 */ frost: { desert: -.4, wet: -.3, alien: -.3, ocean: -.1, lake: .05 }, terraces: { ocean: -.3, wet: -.4, lake: -.3, desert: -.3, alien: -.25, mountain: -.2 } /* version 21 */, reckoning: { ocean: -.3, wet: -.45, lake: -.35, desert: -.3, alien: -.3, mountain: -.3 } /* version 23 */, glacier: { ocean: -.3, wet: -.4, lake: -.25, desert: -.45, alien: -.3, mountain: -.06 } /* version 24: a few peaks stand through the ice */, regolith: { ocean: -.3, wet: -.45, lake: -.35, desert: -.45, alien: -.3, mountain: -.3 }, marrow: { ocean: -.3, wet: -.45, lake: -.35, desert: -.45, alien: -.4, mountain: -.3 } /* version 25: the waste lays its own relief */, magma: { ocean: -.3, wet: -.45, lake: -.35, desert: -.45, alien: -.35, mountain: -.3 } /* version 27: dry ground, its own cones */, oasis: { ocean: -.3, wet: -.45, lake: -.35, desert: -.45, alien: -.35, mountain: -.3 } /* version 28: the erg lays its own dunes and water */, fells: { ocean: -.3, wet: -.45, lake: -.35, desert: -.45, alien: -.35, mountain: -.35 } /* version 29: the fells lay their own relief, cloud and tarns */, ranges: { ocean: -.3, wet: -.45, lake: -.35, desert: -.45, alien: -.35, mountain: -.35 } /* version 30: the ranges lay their own ridges, passes and lakes */, floes: { ocean: -.3, wet: -.45, lake: -.35, desert: -.45, alien: -.35, mountain: -.35 } /* version 31: the frozen sea lays its own plates, leads and bergs */, karst: { ocean: -.3, wet: -.45, lake: -.35, desert: -.45, alien: -.35, mountain: -.35 }, wards: { ocean: -.3, wet: -.45, lake: -.35, desert: -.45, alien: -.35, mountain: -.35 }, homeworld: { ocean: -.5, wet: -.5, lake: -.45, desert: -.5, alien: -.45, mountain: -.45 } /* version 35: the Machine Homeworld lays its own ground */, strata: { ocean: -.3, wet: -.45, lake: -.35, desert: -.45, alien: -.35, mountain: -.35 } /* version 37: the Painted Hills lay their own hills, washes and pools */ /* version 32: the karst jungle lays its own towers, rivers and cenotes */ }, // release 573 (version 5)
  plains: { ashfields: "ash", glasslands: "glass", emberlands: "ember" } };
const REGION_TOTAL = REGIONS.types.reduce((n, [, w]) => n + w, 0), siteCache = new Map();
function regionSite(seed, cx, cy) {
  const key = `${seed}:${cx}:${cy}`; let q = siteCache.get(key); if (q) return q;
  const h = (k) => (hashSeed(`${seed}:region-site:v1:${cx}:${cy}:${k}`) % 10007) / 10007, C = REGIONS.cell, J = REGIONS.jitter;
  let pick = h("type") * REGION_TOTAL, type = "wild"; for (const [t, w] of REGIONS.types) { if ((pick -= w) < 0) { type = t; break; } }
  q = { x: (cx + .5 + (h("x") - .5) * J) * C, y: (cy + .5 + (h("y") - .5) * J) * C, w: (h("w") - .5) * REGIONS.weightSpread, type, id: `${cx},${cy}` };
  siteCache.set(key, q); if (siteCache.size > 4096) siteCache.delete(siteCache.keys().next().value);
  return q;
}
// The region at a point given in section units (tile / 32), with how firmly it holds there (1 inside, toward 0 at its edge).
// Release 573 (Tim: "we should have some actual forest sections... there should be some ice regions... when you generate a
// region, you can generate a name as well"): from version 5 some wild regions become forests or frostlands (`wildTo`, decided
// per region by its own hash, so every other region keeps the type it had in version 4 and borders with older ground still
// meet), and every region has a name (regionName).
export const REGIONS_V5 = { wildTo: [["forest", .3], ["frost", .2]] };
// Release 579 (the daily world-regions work; Tim: "a lunar / alien-planet surface"): from version 6 a region still wild after
// the version 5 roll may become moonlands (`REGIONS_V6.wildTo`, its own hash), so forests and frostlands stay where they were.
export const REGIONS_V6 = { wildTo: [["lunar", .3]] };
// Release 583 (Tim: "let's do the volcanic region next"): from version 7 a region still wild after the version 6 roll may become
// a volcanic one (`REGIONS_V7.wildTo`, its own hash), so moonlands, forests and frostlands stay where they were.
export const REGIONS_V7 = { wildTo: [["volcanic", .3]] };
// Release 591 (Tim, 2026-10-30: "make those platforms a part of the world... sections of the world that have those tall platforms
// ... dungeons on top of them"): from version 8 a region still wild after the version 7 roll may become pillar lands.
export const REGIONS_V8 = { wildTo: [["pillars", .3]] };
// Release 617 (the daily world-regions work; Tim's list: "fog regions"): from version 9 a region still wild after the version 8
// roll may become fog moors.
export const REGIONS_V9 = { wildTo: [["fog", .3]] };
// Release 625 (Tim, 2026-10-31: "do... 10 sets of... daily region passes... condense them into today"): by version 9 hardly any
// region is still wild (about 2%), so version 10 also draws on the bare plains (ashfields, glasslands, emberlands: about 15% of
// regions). Each such region rolls once, on its own hash, and may become one of the palette regions (PALETTE_REGIONS).
export const REGIONS_V10 = { from: ["wild", "ashfields", "glasslands", "emberlands"], to: [["jungle", .12], ["biomech", .08], ["salt", .1], ["crystal", .08], ["fungal", .1]] };
function v10RegionType(seed, id, type) {
  if (!REGIONS_V10.from.includes(type)) return type;
  let roll = (hashSeed(`${seed}:region-site:v10:${id}`) % 10007) / 10007; for (const [t, p] of REGIONS_V10.to) { if ((roll -= p) < 0) return t; }
  return type;
}
// Release 629 (the same blitz, second batch): version 11 rolls again, on its own hash, over what is still wild or bare plains.
export const REGIONS_V11 = { from: ["wild", "ashfields", "glasslands", "emberlands"], to: [["petrified", .1], ["savanna", .12], ["reef", .08], ["amber", .1], ["obsidian", .08]] };
function v11RegionType(seed, id, type) {
  if (!REGIONS_V11.from.includes(type)) return type;
  let roll = (hashSeed(`${seed}:region-site:v11:${id}`) % 10007) / 10007; for (const [t, p] of REGIONS_V11.to) { if ((roll -= p) < 0) return t; }
  return type;
}
// Terrace Springs (landscape version 21; the daily world-regions work): a region still wild or bare plains after the version 11
// roll may become terrace springs, on its own hash, so every other region keeps the type it had.
export const REGIONS_V21 = { from: ["wild", "ashfields", "glasslands", "emberlands"], to: [["terraces", .45]] };
function v21RegionType(seed, id, type) {
  if (!REGIONS_V21.from.includes(type)) return type;
  let roll = (hashSeed(`${seed}:region-site:v21:${id}`) % 10007) / 10007; for (const [t, p] of REGIONS_V21.to) { if ((roll -= p) < 0) return t; }
  return type;
}
// The Reckoning Fields (landscape version 23; the daily world-regions work; docs/narrative-bible.md section 1: "Farther out, the
// Corridor forgets that it was ever human... patterns that compute themselves"). A region still wild or bare plains after the
// version 21 roll, whose site lies at least `minRing` sections (straight line) from Ember Refuge, may become reckoning fields, on
// its own hash, so every other region keeps the type it had and the near world never shows one.
export const REGIONS_V23 = { from: ["wild", "ashfields", "glasslands", "emberlands"], to: [["reckoning", .6]], minRing: 24 };
function v23RegionType(seed, id, type) {
  if (!REGIONS_V23.from.includes(type)) return type;
  const [cx, cy] = String(id).split(",").map(Number), q = regionSite(seed, cx, cy); if (Math.hypot(q.x, q.y) < REGIONS_V23.minRing) return type;
  let roll = (hashSeed(`${seed}:region-site:v23:${id}`) % 10007) / 10007; for (const [t, p] of REGIONS_V23.to) { if ((roll -= p) < 0) return t; }
  return type;
}
// The Rimeglaciers (landscape version 24; the daily world-regions work; Tim's list: "great ice world", "great mountain ranges").
// A mountain region, or one still wild or bare plains after the version 23 roll, whose site lies at least `minRing` sections
// (straight line) from Ember Refuge, may become a rimeglacier, on its own hash, so every other region keeps the type it had and
// the near world never shows one. Mountain regions are the large pool (about 9% of regions): the range is buried in ice, and
// its highest peaks still stand through it (REGIONS.lean.glacier keeps a little of the mountain field).
export const REGIONS_V24 = { from: ["mountains", "wild", "ashfields", "glasslands", "emberlands"], to: [["glacier", .4]], minRing: 30 };
function v24RegionType(seed, id, type) {
  if (!REGIONS_V24.from.includes(type)) return type;
  const [cx, cy] = String(id).split(",").map(Number), q = regionSite(seed, cx, cy); if (Math.hypot(q.x, q.y) < REGIONS_V24.minRing) return type;
  let roll = (hashSeed(`${seed}:region-site:v24:${id}`) % 10007) / 10007; for (const [t, p] of REGIONS_V24.to) { if ((roll -= p) < 0) return t; }
  return type;
}
// The Lunar Wastes (landscape version 25; the daily world-regions work; Tim's list: "a lunar / alien-planet surface"). The
// Moonlands (release 579) are a flat grey recolour; this is the surface itself, far out. A region whose site lies at least
// `minRing` sections (straight line) from Ember Refuge, of a barren type after the version 24 roll, may become a lunar waste on
// its own hash, with the chance its type has in `chance`, so every other region keeps the type it had and the near world never
// shows one. Wild and bare-plains regions are nearly gone by now (about 1% of far sections), so the pool is the barren land
// that is left: the Moonlands themselves, deserts and those last plains.
export const REGIONS_V25 = { chance: { lunar: .45, desert: .17, wild: .6, ashfields: .6, glasslands: .6, emberlands: .6 }, to: "regolith", minRing: 40 };
function v25RegionType(seed, id, type) {
  const p = REGIONS_V25.chance[type]; if (!p) return type;
  const [cx, cy] = String(id).split(",").map(Number), q = regionSite(seed, cx, cy); if (Math.hypot(q.x, q.y) < REGIONS_V25.minRing) return type;
  return (hashSeed(`${seed}:region-site:v25:${id}`) % 10007) / 10007 < p ? REGIONS_V25.to : type;
}
// The Marrowworks (landscape version 26; the daily world-regions work; Tim's list: "a biomechanical region", made original: no
// artist's work copied). The Carapace Wastes (release 625) are a recolour of bare ground; this is the machine itself, far out: a
// buried engine of bone and plate. A region whose site lies at least `minRing` sections (straight line) from Ember Refuge, of a
// type in `chance` after the version 25 roll, may become a marrowworks on its own hash, with that type's chance, so every other
// region keeps the type it had and the near world never shows one. The pool: the Carapace Wastes themselves, the Lumen Wilds'
// strange-growth regions (the largest pool, about 8% of far sections) and the Obsidian Fields.
export const REGIONS_V26 = { chance: { biomech: .8, alien: .22, obsidian: .4 }, to: "marrow", minRing: 80 } // Tim 2026-11-13: farther out (was 36);
function v26RegionType(seed, id, type) {
  const p = REGIONS_V26.chance[type]; if (!p) return type;
  const [cx, cy] = String(id).split(",").map(Number), q = regionSite(seed, cx, cy); if (Math.hypot(q.x, q.y) < REGIONS_V26.minRing) return type;
  return (hashSeed(`${seed}:region-site:v26:${id}`) % 10007) / 10007 < p ? REGIONS_V26.to : type;
}
// The Magma Rivers (landscape version 27; the daily world-regions work; Tim's list: "a severe volcanic region"). The Firelands
// (release 583) are black basalt with fissures and a few pools; this is the fire itself, far out: lava running in channels across
// the land. A region whose site lies at least `minRing` sections (straight line) from Ember Refuge, of a type in `chance` after the
// version 26 roll, may become magma rivers on its own hash, with that type's chance, so every other region keeps the type it had
// and the near world never shows one. The pool: the Firelands themselves (the likeliest), the Emberlands and the Ashfields.
export const REGIONS_V27 = { chance: { volcanic: .8, emberlands: .6, ashfields: .5 }, to: "magma", minRing: 52 };
function v27RegionType(seed, id, type) {
  const p = REGIONS_V27.chance[type]; if (!p) return type;
  const [cx, cy] = String(id).split(",").map(Number), q = regionSite(seed, cx, cy); if (Math.hypot(q.x, q.y) < REGIONS_V27.minRing) return type;
  return (hashSeed(`${seed}:region-site:v27:${id}`) % 10007) / 10007 < p ? REGIONS_V27.to : type;
}
// The Oasis Ergs (landscape version 28; the daily world-regions work; Tim's list: "marsh deserts"). The Dune Sea is a band of low
// sand and the Salt Marsh (release 625) a recoloured flat; this is the desert with water in it, far out: long seif dunes running
// along each region's bearing, and between them wadis of damp clay and reeds strung with oasis pools and palms. A region whose site
// lies at least `minRing` sections (straight line) from Ember Refuge, of a type in `chance` after the version 27 roll, may become an
// oasis erg on its own hash, with that type's chance, so every other region keeps the type it had and the near world never shows
// one. The pool: the deserts (the largest, about 7% of far sections), the Salt Marsh and the Savanna.
export const REGIONS_V28 = { chance: { desert: .22, salt: .5, savanna: .4 }, to: "oasis", minRing: 44 };
function v28RegionType(seed, id, type) {
  const p = REGIONS_V28.chance[type]; if (!p) return type;
  const [cx, cy] = String(id).split(",").map(Number), q = regionSite(seed, cx, cy); if (Math.hypot(q.x, q.y) < REGIONS_V28.minRing) return type;
  return (hashSeed(`${seed}:region-site:v28:${id}`) % 10007) / 10007 < p ? REGIONS_V28.to : type;
}
// The Cloudfells (landscape version 29; the daily world-regions work; Tim's list: "fog regions", and "great mountain ranges"). The Fog
// Moors (release 617) are a flat grey recolour with weather; this is fog you climb out of, far out: rolling granite uplands whose hollows
// lie under a sea of low cloud, heather fells stepping up to crag-paved tops with tors on them. A region whose site lies at least
// `minRing` sections (straight line) from Ember Refuge, of a type in `chance` after the version 28 roll, may become cloudfells on its own
// hash, with that type's chance, so every other region keeps the type it had and the near world never shows them. The pool: the Fog
// Moors (rare, so most of them) and the mountain regions not already glaciated (the largest share).
export const REGIONS_V29 = { chance: { fog: .9, mountains: .3 }, to: "fells", minRing: 36 };
function v29RegionType(seed, id, type) {
  const p = REGIONS_V29.chance[type]; if (!p) return type;
  const [cx, cy] = String(id).split(",").map(Number), q = regionSite(seed, cx, cy); if (Math.hypot(q.x, q.y) < REGIONS_V29.minRing) return type;
  return (hashSeed(`${seed}:region-site:v29:${id}`) % 10007) / 10007 < p ? REGIONS_V29.to : type;
}
// The Great Ranges (landscape version 30; the daily world-regions work; Tim's list: "great mountain ranges"). The Snowpeak Range is the
// mountain field's relief, a few sections of rough heights; the Rimeglaciers and the Cloudfells took ice and low granite fells. This is the
// range itself, far out: long high ridges along the region's bearing, a sheer face on one side, passes cut through them, lakes in the
// valleys. A region whose site lies at least `minRing` sections (straight line) from Ember Refuge, of a type in `chance` after the version
// 29 roll, may become a great range on its own hash, with that type's chance, so every other region keeps the type it had and the near
// world never shows them. The pool: the mountain regions not already glaciated or fells, and some Frostlands.
export const REGIONS_V30 = { chance: { mountains: .5, frost: .25 }, to: "ranges", minRing: 40 };
function v30RegionType(seed, id, type) {
  const p = REGIONS_V30.chance[type]; if (!p) return type;
  const [cx, cy] = String(id).split(",").map(Number), q = regionSite(seed, cx, cy); if (Math.hypot(q.x, q.y) < REGIONS_V30.minRing) return type;
  return (hashSeed(`${seed}:region-site:v30:${id}`) % 10007) / 10007 < p ? REGIONS_V30.to : type;
}
// The Frozen Sea (landscape version 31; the daily world-regions work; Tim's list: "a great ice world"). The Frostlands (release 573) are
// snow over the ordinary ground with its lakes frozen; the Rimeglaciers (24) are ice sheets stepping down mountains. This is the ice world
// itself, far out and flat: a sea frozen into plates of pack ice, black open leads between them, pressure ridges, icebergs frozen in. A
// region whose site lies at least `minRing` sections (straight line) from Ember Refuge, of a type in `chance` after the version 30 roll,
// may become a frozen sea on its own hash, with that type's chance, so every other region keeps the type it had and the near world never
// shows one. The pool: the Frostlands not already a great range, and the lake country (no version since 4 has claimed either).
export const REGIONS_V31 = { chance: { frost: .5, lakes: .45 }, to: "floes", minRing: 48 };
function v31RegionType(seed, id, type) {
  const p = REGIONS_V31.chance[type]; if (!p) return type;
  const [cx, cy] = String(id).split(",").map(Number), q = regionSite(seed, cx, cy); if (Math.hypot(q.x, q.y) < REGIONS_V31.minRing) return type;
  return (hashSeed(`${seed}:region-site:v31:${id}`) % 10007) / 10007 < p ? REGIONS_V31.to : type;
}
// The Karst Jungle (landscape version 32; the daily world-regions work; Tim's list: "jungle"). The Jungle (release 625) is a flat recolour
// with dense trees and a great tree now and then; this is a deep jungle of its own, far out: a rainforest grown over limestone, stepped
// karst towers standing out of it, rivers winding through, cenotes open in the floor. A region whose site lies at least `minRing` sections
// (straight line) from Ember Refuge, of a type in `chance` after the version 31 roll, may become karst jungle on its own hash, with that
// type's chance, so every other region keeps the type it had and the near world never shows one. The pool: the fenland (the wet lowlands,
// which no version since 4 has claimed). The Jungle keeps its ground and its great trees (and the glider's climbs on them).
export const REGIONS_V32 = { chance: { swamp: .48 }, to: "karst", minRing: 44 };
function v32RegionType(seed, id, type) {
  const p = REGIONS_V32.chance[type]; if (!p) return type;
  const [cx, cy] = String(id).split(",").map(Number), q = regionSite(seed, cx, cy); if (Math.hypot(q.x, q.y) < REGIONS_V32.minRing) return type;
  return (hashSeed(`${seed}:region-site:v32:${id}`) % 10007) / 10007 < p ? REGIONS_V32.to : type;
}
// The Karst Jungle's own country (landscape version 33; Tim, 2026-12-02: "It doesn't need to take over the fenland"; "we have enough
// different regions that if we just cycle through them ... we should be able to address the issue of variation and cohesion").
// From version 33 the version 32 roll (half the far fenland) is not made. Instead a region whose site lies at least `minRing`
// sections out, of a type in `chance` after the version 31 roll (the fenland, the strange growth, the deserts and the lake country:
// four lands no later version claims), may become karst jungle on its own hash with that type's chance times how deep it lies in
// karst country: a slow noise over the region lattice (`country`: `scale` region cells, nothing below `from`, all of the chance from
// `full`). So the karst gathers where the country runs: there several neighbouring regions turn together into a wide expanse, at
// its fringe a single region (small or large, as its site's weight makes it), and across most of the far world none at all.
export const REGIONS_V33 = { chance: { swamp: .7, alien: .6, desert: .5, lakes: .6 }, to: "karst", minRing: 44, country: { scale: 3.4, from: .6, full: .7 } };
function v33RegionType(seed, id, type) {
  const p = REGIONS_V33.chance[type]; if (!p) return type;
  const [cx, cy] = String(id).split(",").map(Number), q = regionSite(seed, cx, cy); if (Math.hypot(q.x, q.y) < REGIONS_V33.minRing) return type;
  const C = REGIONS_V33.country, deep = Math.max(0, Math.min(1, (valueNoise(`${seed}:karst:country`, cx / C.scale, cy / C.scale) - C.from) / (C.full - C.from)));
  return deep > 0 && (hashSeed(`${seed}:region-site:v33:${id}`) % 10007) / 10007 < p * deep ? REGIONS_V33.to : type;
}
// The Lantern Wards (landscape version 34; the daily world-regions work; Tim's list: "living cities (towers, sky-bridges, enterable
// buildings)"). A region whose site lies at least `minRing` sections out, of a type in `chance` after the version 33 roll (the crystal
// fields, the pillar lands, the amberwood, the petrified wood, the obsidian fields, the savanna, the reef flats and the sporewood: palette
// lands no deep region has claimed), may become the wards on its own hash, with that type's chance times how deep it lies in city country:
// a slow noise over the region lattice (`country`, as the Karst Jungle's at 33, on its own key). So the cities gather into a few great
// sprawls, single wards stand at their fringe, and most of the far world has none.
export const REGIONS_V34 = { chance: { crystal: .9, pillars: .9, amber: .9, petrified: .9, obsidian: .9, savanna: .8, reef: .8, fungal: .7 }, to: "wards", minRing: 48, country: { scale: 3, from: .5, full: .64 } };
function v34RegionType(seed, id, type) {
  const p = REGIONS_V34.chance[type]; if (!p) return type;
  const [cx, cy] = String(id).split(",").map(Number), q = regionSite(seed, cx, cy); if (Math.hypot(q.x, q.y) < REGIONS_V34.minRing) return type;
  const C = REGIONS_V34.country, deep = Math.max(0, Math.min(1, (valueNoise(`${seed}:wards:country`, cx / C.scale, cy / C.scale) - C.from) / (C.full - C.from)));
  return deep > 0 && (hashSeed(`${seed}:region-site:v34:${id}`) % 10007) / 10007 < p * deep ? REGIONS_V34.to : type;
}
// The Painted Hills (landscape version 37; the daily world-regions work; Tim 2026-10-29: "beautiful collections of regions... rich and
// vibrant"). The Pillar Lands (release 591) are a red flat with hoodoos and mesas, the deserts sand: this is a badland of banded clay far
// out, rounded hills striped in colour level by level. A region whose site lies at least `minRing` sections out, of a type in `chance`
// after the version 34 roll (the Pillar Lands, the deserts, the bare plains and the savanna not already claimed), may become painted hills
// on its own hash, with that type's chance times how deep it lies in painted country: a slow noise over the region lattice (`country`, as
// the Karst Jungle's at 33, on its own key). So the hills gather into a few wide badlands, a single region stands at their fringe, and
// most of the far world has none. The Machine Homeworld (35) keeps its ground.
export const REGIONS_V37 = { chance: { pillars: .85, desert: .45, emberlands: .5, glasslands: .5, ashfields: .4, savanna: .6 }, to: "strata", minRing: 40, country: { scale: 3.2, from: .48, full: .62 } };
function v37RegionType(seed, id, type) {
  const p = REGIONS_V37.chance[type]; if (!p) return type;
  const [cx, cy] = String(id).split(",").map(Number), q = regionSite(seed, cx, cy); if (Math.hypot(q.x, q.y) < REGIONS_V37.minRing) return type;
  const C = REGIONS_V37.country, deep = Math.max(0, Math.min(1, (valueNoise(`${seed}:strata:country`, cx / C.scale, cy / C.scale) - C.from) / (C.full - C.from)));
  return deep > 0 && (hashSeed(`${seed}:region-site:v37:${id}`) % 10007) / 10007 < p * deep ? REGIONS_V37.to : type;
}
function wildRegionType(seed, id, version = 5) {
  let roll = (hashSeed(`${seed}:region-site:v5:${id}`) % 10007) / 10007;
  for (const [t, p] of REGIONS_V5.wildTo) { if ((roll -= p) < 0) return t; }
  if (version >= 6) { let r6 = (hashSeed(`${seed}:region-site:v6:${id}`) % 10007) / 10007; for (const [t, p] of REGIONS_V6.wildTo) { if ((r6 -= p) < 0) return t; } }
  if (version >= 7) { let r7 = (hashSeed(`${seed}:region-site:v7:${id}`) % 10007) / 10007; for (const [t, p] of REGIONS_V7.wildTo) { if ((r7 -= p) < 0) return t; } }
  if (version >= 8) { let r8 = (hashSeed(`${seed}:region-site:v8:${id}`) % 10007) / 10007; for (const [t, p] of REGIONS_V8.wildTo) { if ((r8 -= p) < 0) return t; } }
  if (version >= 9) { let r9 = (hashSeed(`${seed}:region-site:v9:${id}`) % 10007) / 10007; for (const [t, p] of REGIONS_V9.wildTo) { if ((r9 -= p) < 0) return t; } }
  return "wild";
}
export function regionAt(seed, sx, sy, version = 4) {
  const W = REGIONS.warp, S = REGIONS.warpScale, wx = sx + (valueNoise(`${seed}:region:warp:x`, sx / S, sy / S) - .5) * 2 * W, wy = sy + (valueNoise(`${seed}:region:warp:y`, sx / S, sy / S) - .5) * 2 * W;
  const C = REGIONS.cell, cx = Math.floor(wx / C), cy = Math.floor(wy / C); let best = null, bd = Infinity, second = Infinity;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const q = regionSite(seed, cx + i, cy + j), d = Math.hypot(wx - q.x, wy - q.y) - q.w; if (d < bd) { second = bd; bd = d; best = q; } else if (d < second) second = d; }
  let type = best.type; if (type === "dream" && farSleepDepth(sx, sy, frameFor(seed)) <= FAR_SLEEP_DEPTH + 1) type = "wild";
  if (version >= 5 && type === "wild") type = wildRegionType(seed, best.id, version);
  if (version >= 10) type = v10RegionType(seed, best.id, type); // release 625
  if (version >= 11) type = v11RegionType(seed, best.id, type); // release 629
  if (version >= 21) type = v21RegionType(seed, best.id, type); // Terrace Springs
  if (version >= 23) type = v23RegionType(seed, best.id, type); // the Reckoning Fields
  if (version >= 24) type = v24RegionType(seed, best.id, type); // the Rimeglaciers
  if (version >= 25) type = v25RegionType(seed, best.id, type); // the Lunar Wastes
  if (version >= 26) type = v26RegionType(seed, best.id, type); // the Marrowworks
  if (version >= 27) type = v27RegionType(seed, best.id, type); // the Magma Rivers
  if (version >= 28) type = v28RegionType(seed, best.id, type); // the Oasis Ergs
  if (version >= 29) type = v29RegionType(seed, best.id, type); // the Cloudfells
  if (version >= 30) type = v30RegionType(seed, best.id, type); // the Great Ranges
  if (version >= 31) type = v31RegionType(seed, best.id, type); // the Frozen Sea
  if (version >= 32 && version < 33) type = v32RegionType(seed, best.id, type); // the Karst Jungle
  if (version >= 33) type = v33RegionType(seed, best.id, type); // the Karst Jungle's own country (no version 32 roll)
  if (version >= 34) type = v34RegionType(seed, best.id, type); // the Lantern Wards
  if (version >= 37) type = v37RegionType(seed, best.id, type); // the Painted Hills
  if (version >= 15) { const civ = farCivAt(seed, sx, sy); if (civ && version >= civ.landSince) type = civ.land; } // release 716: a civilisation's country is its own land (717: from its own version)
  const ring = Math.hypot(sx, sy), fade = Math.max(0, Math.min(1, (ring - REGIONS.heartland) / REGIONS.fadeIn)); // the heartland round Ember Refuge keeps the old mix
  let hold = Math.min(1, (second - bd) / REGIONS.blend) * fade;
  let id = best.id;
  if (version >= MACHINE_HOMEWORLD.version) { const inset = MACHINE_HOMEWORLD.place.radius - homeworldDistance(seed, sx, sy); if (inset >= 0) { type = MACHINE_HOMEWORLD.id; id = MACHINE_HOMEWORLD.id; hold = Math.max(hold, Math.min(1, inset / 2)); } } // version 35: the Machine Homeworld is one land of its own (one id, one name), held firm away from its rim
  return { id, type: fade > 0 ? type : "wild", hold, gap: fade > 0 ? second - bd : Infinity };
}
// The region of a whole section (sampled at its centre).
export const sectionRegion = (seed, rx, ry, version = 4) => regionAt(seed, rx + .5, ry + .5, version);
// A region's name ("the Hollow Weald"), from its id and type: the same region always has the same name.
export const REGION_NAMES = {
  words: ["Hollow", "Long", "Quiet", "Ashen", "Pale", "Bitter", "Drowned", "Silver", "Lantern", "Broken", "Wandering", "Sleepless", "Rusted",
    "Thorn", "Grey", "Ember", "Whispering", "Low", "High", "Far", "Old", "Salt", "Glass", "Weeping", "Iron", "Kindled", "Lost", "Endless",
    "Hermit's", "Weaver's", "Cartographer's", "Saint's", "Antler", "Moth", "Bell", "Cinder", "Lonely", "Crooked", "Golden", "Hushed"],
  nouns: { wild: ["Marches", "Reaches", "Tangle", "Wilds", "Borderlands", "Shifting Lands"], sea: ["Sea", "Deep", "Gulf", "Expanse", "Water"],
    mountains: ["Peaks", "Spine", "Heights", "Teeth", "Range"], desert: ["Waste", "Dunes", "Barrens", "Sands", "Erg"], alien: ["Garden", "Bloom", "Lattice", "Strangeland", "Reef"],
    swamp: ["Fen", "Mire", "Bog", "Sump", "Marsh"], lakes: ["Meres", "Lakes", "Tarns", "Waters"], isles: ["Isles", "Archipelago", "Scatter", "Keys"],
    dream: ["Sleep", "Reverie", "Dreaming", "Slumber"], ashfields: ["Ashfields", "Cinderplain", "Greys"], glasslands: ["Glasslands", "Shards", "Mirrorfields"],
    emberlands: ["Emberlands", "Kilnlands", "Smoulder"], lunar: ["Mare", "Moonfields", "Craters", "Highlands", "Dust"], volcanic: ["Firelands", "Caldera", "Cinders", "Furnace", "Burning Lands"], fog: ["Moor", "Mists", "Fogs", "Greyfells", "Murk", "Hollows"], jungle: ["Jungle", "Canopy", "Green Deep", "Vines", "Rainwood"], biomech: ["Carapace", "Ossuary", "Engine", "Ribwork", "Husk"], salt: ["Saltings", "Brines", "Salt Pans", "Salt Marsh", "Flats"], crystal: ["Prisms", "Facets", "Geodes", "Crystal Fields", "Lattice Fields"], fungal: ["Sporewood", "Caps", "Mycelium", "Gills", "Rotwood"], petrified: ["Stonewood", "Petrified Wood", "Grey Grove", "Fossil Wood"], savanna: ["Savanna", "Grasslands", "Veldt", "Long Grass", "Plains"], reef: ["Reef", "Coral Flats", "Shoals", "Tidelands"], amber: ["Amberwood", "Autumn Wood", "Leaffall", "Russet Wood"], obsidian: ["Obsidian", "Black Glass", "Mirrors", "Quicksilver Fields"], pillars: ["Pillars", "Mesas", "Tablelands", "Hoodoos", "Stone Forest", "Tepuis"], forest: ["Wood", "Weald", "Forest", "Pines", "Greenwood"], frost: ["Frost", "Snows", "Rime", "Icefields", "Tundra"], terraces: ["Springs", "Terraces", "Basins", "Steps", "Wells", "Sinters"], reckoning: ["Reckoning", "Sieve", "Recursion", "Proof", "Tessellation", "Rulework"], glacier: ["Glacier", "Icefall", "Ice Sheet", "Icecap", "Rimefield", "Crevasses"], regolith: ["Crater Field", "Regolith Waste", "Craterlands", "Ejecta Plain", "Rilles", "Far Highlands", "Mare"], marrow: ["Marrowworks", "Engine", "Ribcage", "Spinefield", "Boneworks", "Sumps", "Vertebrae"], magma: ["Magma Rivers", "Lavaflows", "Cinder Cones", "Fumaroles", "Scoria", "Slagfields", "Burning Rivers"], oasis: ["Erg", "Oases", "Wadis", "Reedwater", "Palm Wells", "Sand Sea", "Mirage Wells"], fells: ["Fells", "Cloudfells", "Tors", "Uplands", "High Moor", "Edges", "Cloudtops"], ranges: ["Range", "Sierra", "Massif", "Divide", "Crests", "Horns", "Cordillera"], floes: ["Floes", "Pack", "Icefield", "Frozen Sea", "Leads", "Rime Sea", "Ice Shelf"], karst: ["Karst", "Tower Jungle", "Cenotes", "Green Spires", "Rainwood", "Sinkholes", "Limestone Deep"], wards: ["Wards", "Spires", "Lanterns", "Steeples", "Arcades", "Quarters", "Belfries"], strata: ["Painted Hills", "Badlands", "Bands", "Breaks", "Clays", "Motley"], homeworld: ["Calcine"] },
  // version 25: a lunar waste whose noun is "Mare" is named as a sea of the moon: "Mare" and one of these (no "the")
  maria: ["Silentium", "Cinerum", "Vigiliae", "Umbrarum", "Pallidum", "Ferri", "Lucernae", "Obliviae", "Tacitum", "Algoris", "Longinquum", "Desertorum"],
};
export function regionName(seed, region) {
  if (region.type === MACHINE_HOMEWORLD.id) return MACHINE_HOMEWORLD.name; // version 35: the Machine Homeworld has one name
  const h = hashSeed(`${seed}:region-name:v1:${region.id}`), N = REGION_NAMES, nouns = N.nouns[region.type] || N.nouns.wild;
  if (region.type === "regolith" && nouns[Math.floor(h / N.words.length) % nouns.length] === "Mare") return `Mare ${N.maria[Math.floor(h / 7) % N.maria.length]}`;
  return `the ${N.words[h % N.words.length]} ${nouns[Math.floor(h / N.words.length) % nouns.length]}`;
}
// The region under a tile, looked up once per 4×4 tiles (borders blend over ~45 tiles, so this is invisible) and kept in a
// bounded cache, so generating a section costs a few hundred lookups, not thousands.
const leanCache = new Map();
// Perf spikes: the cache was trimmed one oldest entry at a time once full, and a Map trimmed from the front walks over its
// deleted slots to find the oldest (about 10 µs per new entry at 30,000; most of a section's region lookups in a long session).
// It is now emptied when full, as the noise caches are. Only lookups change: every answer is the same.
function keepLean(key, r) { if (leanCache.size >= 30000) leanCache.clear(); leanCache.set(key, r); }
// Perf spikes (Tim's r937 probe: 68 ms section crossings): a section asks for its tiles' regions about 6,000 times, and each ask built
// and hashed a string key (one per version step) even when the answer was kept. The kept answers are now also found by number
// (one table per version, for the seed last asked about; cleared like leanCache): the same objects, so the same values.
const regionMemo = { seed: undefined, byVersion: new Map() }, REGION_MEMO_SPAN = 2 ** 21;
function regionTile(seed, gx, gy, version = 4) {
  const cx = gx >> 2, cy = gy >> 2;
  if (!(Math.abs(cy) < REGION_MEMO_SPAN && Math.abs(cx) < REGION_MEMO_SPAN)) return regionTileKept(seed, gx, gy, version);
  if (regionMemo.seed !== seed) { regionMemo.seed = seed; regionMemo.byVersion.clear(); }
  let m = regionMemo.byVersion.get(version); if (!m) regionMemo.byVersion.set(version, m = new Map());
  const k = cx * 2 * REGION_MEMO_SPAN + cy; let r = m.get(k); if (r) return r;
  r = regionTileKept(seed, gx, gy, version); if (m.size >= 30000) m.clear(); m.set(k, r); return r;
}
function regionTileKept(seed, gx, gy, version = 4) {
  if (version >= 37) { // version 37: the version 36 tile, rolled once more (outside the heartland and the Machine Homeworld) for the Painted Hills
    const key = `${seed}:37:${gx >> 2}:${gy >> 2}`; let r = leanCache.get(key); if (r) return r;
    const b = regionTile(seed, gx, gy, 36), civ = farCivAt(seed, ((gx >> 2) * 4 + 2) / 32, ((gy >> 2) * 4 + 2) / 32); // a far civilisation's country is its own land (regionAt)
    r = b.gap === Infinity || b.type === MACHINE_HOMEWORLD.id || (civ && 37 >= civ.landSince) ? b : { ...b, type: v37RegionType(seed, b.id, b.type) };
    keepLean(key, r); return r;
  }
  if (version >= 35) { // version 35: the version 34 tile, unless it lies in the Machine Homeworld (by the middle of its 4x4 block)
    const key = `${seed}:35:${gx >> 2}:${gy >> 2}`; let r = leanCache.get(key); if (r) return r;
    const b = regionTile(seed, gx, gy, 34), inset = MACHINE_HOMEWORLD.place.radius - homeworldDistance(seed, ((gx >> 2) * 4 + 2) / 32, ((gy >> 2) * 4 + 2) / 32);
    r = b.gap === Infinity || inset < 0 ? b : { ...b, type: MACHINE_HOMEWORLD.id, hold: Math.max(b.hold, Math.min(1, inset / 2)) };
    keepLean(key, r); return r;
  }
  if (version >= 34) { // version 34: the version 33 tile, rolled once more (outside the heartland) for the Lantern Wards
    const key = `${seed}:34:${gx >> 2}:${gy >> 2}`; let r = leanCache.get(key); if (r) return r;
    const b = regionTile(seed, gx, gy, 33); r = b.gap === Infinity ? b : { ...b, type: v34RegionType(seed, b.id, b.type) };
    keepLean(key, r); return r;
  }
  if (version >= 33) { // version 33: the version 31 tile, rolled once (outside the heartland) for the Karst Jungle's own country
    const key = `${seed}:33:${gx >> 2}:${gy >> 2}`; let r = leanCache.get(key); if (r) return r;
    const b = regionTile(seed, gx, gy, 31); r = b.gap === Infinity ? b : { ...b, type: v33RegionType(seed, b.id, b.type) };
    keepLean(key, r); return r;
  }
  if (version >= 32) { // version 32: the version 31 tile, rolled once more (outside the heartland) for the Karst Jungle
    const key = `${seed}:32:${gx >> 2}:${gy >> 2}`; let r = leanCache.get(key); if (r) return r;
    const b = regionTile(seed, gx, gy, 31); r = b.gap === Infinity ? b : { ...b, type: v32RegionType(seed, b.id, b.type) };
    keepLean(key, r); return r;
  }
  if (version >= 31) { // version 31: the version 30 tile, rolled once more (outside the heartland) for the Frozen Sea
    const key = `${seed}:31:${gx >> 2}:${gy >> 2}`; let r = leanCache.get(key); if (r) return r;
    const b = regionTile(seed, gx, gy, 30); r = b.gap === Infinity ? b : { ...b, type: v31RegionType(seed, b.id, b.type) };
    keepLean(key, r); return r;
  }
  if (version >= 30) { // version 30: the version 29 tile, rolled once more (outside the heartland) for the Great Ranges
    const key = `${seed}:30:${gx >> 2}:${gy >> 2}`; let r = leanCache.get(key); if (r) return r;
    const b = regionTile(seed, gx, gy, 29); r = b.gap === Infinity ? b : { ...b, type: v30RegionType(seed, b.id, b.type) };
    keepLean(key, r); return r;
  }
  if (version >= 29) { // version 29: the version 28 tile, rolled once more (outside the heartland) for the Cloudfells
    const key = `${seed}:29:${gx >> 2}:${gy >> 2}`; let r = leanCache.get(key); if (r) return r;
    const b = regionTile(seed, gx, gy, 28); r = b.gap === Infinity ? b : { ...b, type: v29RegionType(seed, b.id, b.type) };
    keepLean(key, r); return r;
  }
  if (version >= 28) { // version 28: the version 27 tile, rolled once more (outside the heartland) for the Oasis Ergs
    const key = `${seed}:28:${gx >> 2}:${gy >> 2}`; let r = leanCache.get(key); if (r) return r;
    const b = regionTile(seed, gx, gy, 27); r = b.gap === Infinity ? b : { ...b, type: v28RegionType(seed, b.id, b.type) };
    keepLean(key, r); return r;
  }
  if (version >= 27) { // version 27: the version 26 tile, rolled once more (outside the heartland) for the Magma Rivers
    const key = `${seed}:27:${gx >> 2}:${gy >> 2}`; let r = leanCache.get(key); if (r) return r;
    const b = regionTile(seed, gx, gy, 26); r = b.gap === Infinity ? b : { ...b, type: v27RegionType(seed, b.id, b.type) };
    keepLean(key, r); return r;
  }
  if (version >= 26) { // version 26: the version 25 tile, rolled once more (outside the heartland) for the Marrowworks
    const key = `${seed}:26:${gx >> 2}:${gy >> 2}`; let r = leanCache.get(key); if (r) return r;
    const b = regionTile(seed, gx, gy, 25); r = b.gap === Infinity ? b : { ...b, type: v26RegionType(seed, b.id, b.type) };
    keepLean(key, r); return r;
  }
  if (version >= 25) { // version 25: the version 24 tile, rolled once more (outside the heartland) for the Lunar Wastes
    const key = `${seed}:25:${gx >> 2}:${gy >> 2}`; let r = leanCache.get(key); if (r) return r;
    const b = regionTile(seed, gx, gy, 24); r = b.gap === Infinity ? b : { ...b, type: v25RegionType(seed, b.id, b.type) };
    keepLean(key, r); return r;
  }
  if (version >= 24) { // version 24: the version 23 tile, rolled once more (outside the heartland) for the Rimeglaciers
    const key = `${seed}:24:${gx >> 2}:${gy >> 2}`; let r = leanCache.get(key); if (r) return r;
    const b = regionTile(seed, gx, gy, 23); r = b.gap === Infinity ? b : { ...b, type: v24RegionType(seed, b.id, b.type) };
    keepLean(key, r); return r;
  }
  if (version >= 23) { // version 23: the version 21 tile, rolled once more (outside the heartland) for the Reckoning Fields
    const key = `${seed}:23:${gx >> 2}:${gy >> 2}`; let r = leanCache.get(key); if (r) return r;
    const b = regionTile(seed, gx, gy, 21); r = b.gap === Infinity ? b : { ...b, type: v23RegionType(seed, b.id, b.type) };
    keepLean(key, r); return r;
  }
  if (version >= 21) { // version 21: the version 11 tile, rolled once more (outside the heartland) for Terrace Springs
    const key = `${seed}:21:${gx >> 2}:${gy >> 2}`; let r = leanCache.get(key); if (r) return r;
    const b = regionTile(seed, gx, gy, 11); r = b.gap === Infinity ? b : { ...b, type: v21RegionType(seed, b.id, b.type) };
    keepLean(key, r); return r;
  }
  const v = version >= 11 ? 11 : version >= 10 ? 10 : version >= 9 ? 9 : version >= 8 ? 8 : version >= 7 ? 7 : version >= 6 ? 6 : version >= 5 ? 5 : 4, cx = gx >> 2, cy = gy >> 2, key = `${seed}:${v}:${cx}:${cy}`; let r = leanCache.get(key);
  if (!r) { r = regionAt(seed, (cx * 4 + 2) / 32, (cy * 4 + 2) / 32, v); keepLean(key, r); }
  return r;
}
function lean(seed, gx, gy, name, version) { if (version < 4) return 0; const r = regionTile(seed, gx, gy, version), d = REGIONS.lean[r.type]?.[name]; return d ? d * r.hold : 0; }
const fieldAt = (name, seed, gx, gy, version) => field[name](seed, gx, gy) + lean(seed, gx, gy, name, version);
// Version 2 sea level: the version 1 field bent by the continent field (seas), minus island lift. `open` is before islands.
// Version 4 adds the region's lean.
function seaLevel(seed, gx, gy, version) {
  const base = field.ocean(seed, gx, gy) + lean(seed, gx, gy, "ocean", version);
  if (version < 2) return { o: base, open: base };
  const open = base + (field.continent(seed, gx, gy) - .5) * WATERBODIES.continent.weight, isl = field.island(seed, gx, gy);
  return { o: open > T.beach && isl > WATERBODIES.island.threshold ? open - (isl - WATERBODIES.island.threshold) * WATERBODIES.island.lift : open, open };
}

// The section's dominant biome (sampled at its centre), used for the atlas and for section-wide features.
export function biomeFor(seed, rx, ry, version = LANDSCAPE_VERSION) {
  if (Math.abs(rx) + Math.abs(ry) <= 1) return null;
  const gx = rx * 32 + 16, gy = ry * 32 + 16;
  if (version >= MACHINE_HOMEWORLD.version && homeworldDistance(seed, rx + .5, ry + .5) < MACHINE_HOMEWORLD.place.radius) return null; // version 35: the Machine Homeworld is one land (no sea, range, overland castle or desert in it)
  if (version >= 2) {
    const { o, open } = seaLevel(seed, gx, gy, version);
    if (o > T.ocean + WATERBODIES.deep) return "sea";
    if (open > T.ocean && o <= T.beach) return "isles";
    if (o > T.ocean) return "coast";
  } else if (field.ocean(seed, gx, gy) > T.ocean) return "coast";
  if (fieldAt("mountain", seed, gx, gy, version) > T.mountain) return "mountains";
  if (castleSection(seed, rx, ry)) return "castle";
  if (fieldAt("alien", seed, gx, gy, version) > T.alien) return "alien";
  if (fieldAt("desert", seed, gx, gy, version) > T.desert) return "desert";
  if (version >= 2) {
    if (fieldAt("lake", seed, gx, gy, version) > WATERBODIES.lake.rim) return "lake";
    const wet = fieldAt("wet", seed, gx, gy, version);
    if (wet > WATERBODIES.swamp.blight) return "blight";
    if (wet > WATERBODIES.swamp.threshold) return "swamp";
  }
  // A section can still touch a neighbouring biome's edge (coastline, foothills); report that for the atlas.
  for (const [dx, dy] of [[-12, 0], [12, 0], [0, -12], [0, 12]]) {
    if (seaLevel(seed, gx + dx, gy + dy, version).o > T.beach) return "coast";
    if (fieldAt("mountain", seed, gx + dx, gy + dy, version) > T.mountain) return "mountains";
  }
  return null;
}

// Rare landmark: one candidate section per 7x7 macrocell, never in water or the starting ring.
export function castleSection(seed, rx, ry) {
  const mx = Math.floor(rx / 7), my = Math.floor(ry / 7), n = hashSeed(`${seed}:land:castle:${mx}:${my}`);
  const cx = mx * 7 + (n % 7), cy = my * 7 + (Math.floor(n / 7) % 7);
  if (cx !== rx || cy !== ry || Math.abs(rx) + Math.abs(ry) <= 2) return false;
  return field.ocean(seed, rx * 32 + 16, ry * 32 + 16) < T.beach - .05 && field.mountain(seed, rx * 32 + 16, ry * 32 + 16) < T.mountain;
}

// ---------------------------------------------------------------- application
const idx = (x, y) => y * 32 + x;
const DECOR = new Set(["tree", "rock"]); // ordinary vegetation a castle may clear
function protectedMask(map, { spawns = true, ruins = true, decor = true, plaza = true, exits = true, border = true, reach = 1 } = {}) {
  const mask = new Uint8Array(1024), mark = (x, y, r = 0) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const px = x + dx, py = y + dy; if (px >= 0 && py >= 0 && px < 32 && py < 32) mask[idx(px, py)] = 1; } };
  const e = map.exits || {};
  if (exits) for (let d = -1; d <= 1; d++) {
    for (let y = 0; y <= 16; y++) mark(e.north + d, y);
    for (let y = 16; y < 32; y++) mark(e.south + d, y);
    for (let x = 0; x <= 16; x++) mark(x, e.west + d);
    for (let x = 16; x < 32; x++) mark(x, e.east + d);
  }
  if (plaza) for (let y = 13; y <= 19; y++) for (let x = 13; x <= 19; x++) mark(x, y);
  for (const o of [...(map.objects || []).filter((q) => decor || !DECOR.has(q.kind)), ...(spawns ? map.enemySpawns || [] : [])]) if (Number.isFinite(o?.x) && Number.isFinite(o?.y)) mark(Math.round(o.x), Math.round(o.y), reach);
  for (const t of map.tiles) if (t.structure || t.environment || t.kind === "bridge" || t.buildingId || (ruins && Number.isInteger(t.ruin)) || (border && (t.x === 0 || t.y === 0 || t.x === 31 || t.y === 31))) mask[idx(t.x, t.y)] = 1;
  return mask;
}
function setTile(map, x, y, props) { const i = idx(x, y); map.tiles[i] = { ...map.tiles[i], ...props, landscape: props.landscape || map.tiles[i].landscape }; }

// Mutates a generated overworld section. Returns the map. `explored` sections and excluded sections are untouched.
// `openSea` (release 152, pinned per section by the atlas's seaVersion): deep water may reach the section's border so
// seas run on across sections, and a section that is mostly sea (OPEN_SEA.minWater) drops its dry plaza, exit
// causeways and walled border entirely: open water from edge to edge, with islets kept only around its landmarks.
// Near the Refuge (within `minDepth` sections, by |rx| + |ry|) seas keep their causeways, so the first journeys stay
// walkable; open ocean lies farther out.
export const OPEN_SEA = { minDepth: 8, minWater: .55, landmarkReach: 2, hamletIsle: { halfW: 9, halfH: 7 } };
// Sea features (open-sea version 2, release 156). Each is placed on clear deep water and stays put:
//   buoy   Lighthouse Buoy: a small moored platform with a Wayglass checkpoint, a rest point far from land.
//   wreck  Shipwreck: a hull run aground on a sandbar, with salvage aboard.
//   floe   Ice floes (cold seas only): islands of packed ice you can land on.
// Version 3 (release 158; Tim: not every stretch of sea needs a rest point) makes buoys rarer: one in `buoyEveryV3`.
export const SEA_FEATURES = { buoyEvery: 3, buoyEveryV3: 8, wreckEvery: 4, floes: [1, 3], floeRadius: [1.6, 3.2], coldScale: 7, cold: .66 };
export function coldSea(seed, rx, ry) { return valueNoise(`${seed}:sea:cold`, rx / SEA_FEATURES.coldScale, ry / SEA_FEATURES.coldScale) > SEA_FEATURES.cold; }
function addSeaFeatures(map, seed, rx, ry, buoy = true, version = 2) {
  const F = SEA_FEATURES, h = (k) => hashSeed(`${seed}:sea-feature:${k}:${rx}:${ry}`), deep = (x, y) => x > 2 && y > 2 && x < 29 && y < 29 && DEEP_WATER.includes(map.tiles[idx(x, y)].kind);
  const clear = (cx, cy, r) => { for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if (!deep(x, y)) return false; return true; };
  const spot = (k, r) => { const n = h(k); for (let i = 0; i < 60; i++) { const x = 4 + (n + i * 7919) % 24, y = 4 + Math.floor((n / 24 + i * 104729) % 24); if (clear(x, y, r)) return { x, y }; } return null; };
  const paint = (x, y, kind) => setTile(map, x, y, { kind, blocked: false, elev: 0, landscape: "coast", detail: map.tiles[idx(x, y)].detail });
  if (buoy && h("buoy") % (version >= 3 ? F.buoyEveryV3 : F.buoyEvery) === 0 && !map.objects.some((o) => o.kind === "checkpoint")) {
    const at = spot("buoy-at", 2);
    if (at) { for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) paint(at.x + dx, at.y + dy, "dock"); map.objects.push({ id: `sea-buoy-${rx}-${ry}`, kind: "checkpoint", name: "Lighthouse Buoy", lore: "A lamp on a moored raft, turning for whoever is still out here.", x: at.x, y: at.y, state: "quiet", actions: ["activate"], landmark: true, seaBuoy: true }); }
  }
  if (h("wreck") % F.wreckEvery === 0) {
    const at = spot("wreck-at", 3);
    if (at) {
      for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) { const d = Math.abs(dx) / 3.2 + Math.abs(dy) / 2.2; if (d <= .8) paint(at.x + dx, at.y + dy, "beach"); else if (d <= 1.25) paint(at.x + dx, at.y + dy, "shallows"); }
      const n = h("wreck-loot");
      map.objects.push({ id: `wreck-${rx}-${ry}`, kind: "shipwreck", name: "Shipwreck", lore: "A hull from beyond the Corridor, ribs bared on a sandbar.", x: at.x, y: at.y, state: "ready", actions: ["salvage"], landmark: true, salvage: { marks: 30 + n % 60, wood: 2 + Math.floor(n / 8) % 3, supply: ["restorativeDraught", "ironbarkTonic", "lumenPhial"][Math.floor(n / 64) % 3] } });
    }
  }
  if (coldSea(seed, rx, ry)) {
    const n = F.floes[0] + h("floes") % (F.floes[1] - F.floes[0] + 1);
    for (let k = 0; k < n; k++) {
      const r = F.floeRadius[0] + (h(`floe-r-${k}`) % 100) / 100 * (F.floeRadius[1] - F.floeRadius[0]), at = spot(`floe-${k}`, Math.ceil(r) + 1);
      if (!at) continue;
      for (let dy = -Math.ceil(r); dy <= Math.ceil(r); dy++) for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
        const a = Math.atan2(dy, dx), edge = r * (.75 + .25 * valueNoise(`${seed}:floe:${rx}:${ry}:${k}`, Math.cos(a) * 2 + 3, Math.sin(a) * 2 + 3));
        if (Math.hypot(dx, dy) <= edge) setTile(map, at.x + dx, at.y + dy, { kind: "snowRock", blocked: false, elev: 0, landscape: "mountains", seaIce: true, detail: map.tiles[idx(at.x + dx, at.y + dy)].detail });
      }
    }
  }
}
// True when a section would be generated as full open sea (the same test applyLandscape uses).
export function openSeaSection(seed, rx, ry, version = LANDSCAPE_VERSION) { return version >= 2 && Math.abs(rx) + Math.abs(ry) >= OPEN_SEA.minDepth && openSeaShare(seed, rx, ry, version) >= OPEN_SEA.minWater; }
// Perf pack (WG-09): 256 sea-level samples, asked again for each neighbour a castle, Pentagon or wonder check looks at, so
// the answer is kept per section (it depends on nothing else).
const seaShares = new Map();
export function openSeaShare(seed, rx, ry, version = LANDSCAPE_VERSION) {
  const key = `${seed}\u0001${rx}\u0001${ry}\u0001${version}`, known = seaShares.get(key); if (known !== undefined) return known;
  let n = 0; for (let y = 0; y < 32; y += 2) for (let x = 0; x < 32; x += 2) if (seaLevel(seed, rx * 32 + x, ry * 32 + y, version).o > T.ocean) n++;
  if (seaShares.size >= 4096) seaShares.clear();
  seaShares.set(key, n / 256); return n / 256;
}
// Waymark guides (waymark-guides.ts): openSeaSection's answer from 16 samples when they settle it by `margin` either side of
// OPEN_SEA.minWater, else from the full 256. Never reads the share cache, so its answer does not depend on what was asked before.
// About a sixteenth of the cost on most sections; additive (openSeaSection is unchanged).
export function openSeaQuick(seed, rx, ry, margin = .2, version = LANDSCAPE_VERSION) {
  if (version < 2 || Math.abs(rx) + Math.abs(ry) < OPEN_SEA.minDepth) return false;
  let n = 0; for (let y = 4; y < 32; y += 8) for (let x = 4; x < 32; x += 8) if (seaLevel(seed, rx * 32 + x, ry * 32 + y, version).o > T.ocean) n++;
  const q = n / 16; if (q < OPEN_SEA.minWater - margin) return false; if (q > OPEN_SEA.minWater + margin) return true;
  return openSeaSection(seed, rx, ry, version);
}
// The Listener's Mouth v4 (far-array.ts mouthTerritory): is the section's centre under open water? One sea-level sample (a
// 256th of openSeaSection's cost), for counting how much of a wide disc is land; never used to place anything. Additive.
export function openSeaGlance(seed, rx, ry, version = LANDSCAPE_VERSION) {
  return version >= 2 && Math.abs(rx) + Math.abs(ry) >= OPEN_SEA.minDepth && seaLevel(seed, rx * 32 + 16, ry * 32 + 16, version).o > T.ocean;
}
export function applyLandscape(map, seed, rx, ry, { explored = false, version = LANDSCAPE_VERSION, openSea = false, hamlet = false, buoy = true, coherence = 0, unsealed = null } = {}) {
  if (!map || map.landscape || explored || map.settlement || Math.abs(rx) + Math.abs(ry) <= 1 || map.tiles?.length !== 1024) return map;
  if (hamlet && !homeworldHamletKept(seed, rx, ry, version)) hamlet = false; // version 36: the Calcine's towns are rarer (no hamlet comes, so none is kept flat)
  const full = openSea && version >= 2 && Math.abs(rx) + Math.abs(ry) >= OPEN_SEA.minDepth && openSeaShare(seed, rx, ry, version) >= OPEN_SEA.minWater;
  const walls = coherence >= 1, plazaReach = walls ? (m, start) => reachableFromPlaza(m, start, true) : reachableFromPlaza; // WG-06: thin walls count, new ground only
  const mask = full ? protectedMask(map, { spawns: false, decor: false, ruins: false, plaza: false, exits: false, border: false, reach: OPEN_SEA.landmarkReach }) : protectedMask(map, { border: !openSea }), biome = biomeFor(seed, rx, ry, version), v2 = version >= 2, W = WATERBODIES;
  // A hamlet in open sea keeps an island to stand on.
  // Shelters and districts in open sea stand on their own islands, with a strand around them.
  if (full) {
    const keep = new Uint8Array(1024);
    for (const t of map.tiles) if (t.structure || t.buildingId) keep[idx(t.x, t.y)] = 1;
    for (const o of map.objects || []) if (o.bounds) for (let y = o.bounds.y; y < o.bounds.y + o.bounds.h; y++) for (let x = o.bounds.x; x < o.bounds.x + o.bounds.w; x++) if (x >= 0 && y >= 0 && x < 32 && y < 32) keep[idx(x, y)] = 1;
    for (let i = 0; i < 1024; i++) if (keep[i]) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = i % 32 + dx, y = Math.floor(i / 32) + dy; if (x >= 0 && y >= 0 && x < 32 && y < 32) mask[idx(x, y)] = 1; }
  }
  const isle = new Uint8Array(1024);
  if (full && hamlet) { const h = OPEN_SEA.hamletIsle; for (let y = 16 - h.halfH; y <= 16 + h.halfH; y++) for (let x = 16 - h.halfW; x <= 16 + h.halfW; x++) { mask[idx(x, y)] = 1; if (Math.abs(x - 16) < h.halfW && Math.abs(y - 16) < h.halfH) isle[idx(x, y)] = 1; } }
  let touched = 0;
  // Release 211: in version 3, borders are visited in every section, but only water opens them (see below). Versions 1
  // and 2 keep their exact output (tests pin them byte for byte): borders only in sea sections, only to deep water.
  const openEdges = version >= 3, lo = openSea || openEdges ? 0 : 1, hi = openSea || openEdges ? 32 : 31;
  const edgeMask = !openEdges || openSea || full ? mask : protectedMask(map, { border: false });
  for (let y = lo; y < hi; y++) for (let x = lo; x < hi; x++) {
    const i = idx(x, y), t = map.tiles[i], gx = rx * 32 + x, gy = ry * 32 + y, d = hashSeed(`${seed}:land:detail:${gx}:${gy}`) % 997;
    const prot = mask[i] === 1, o = seaLevel(seed, gx, gy, version).o, m = fieldAt("mountain", seed, gx, gy, version), a = fieldAt("alien", seed, gx, gy, version), s = fieldAt("desert", seed, gx, gy, version);
    // Borders open only to water (release 211, Tim 2026-10-19). Before, only deep sea reached a border, and only in sea
    // sections; a shallow channel or a lake reaching the edge kept the section wall there and stopped skiffs. In version
    // 3 (the current landscape, explored sections included, at Tim's request: it only removes walls where water runs on
    // across the border) sea shallows and lake water open the border in every section.
    if ((x === 0 || y === 0 || x === 31 || y === 31) && !openEdges && (prot || o <= T.ocean)) continue; // versions 1–2: deep water only
    if ((x === 0 || y === 0 || x === 31 || y === 31) && openEdges) {
      if (edgeMask[i] === 1) continue;
      if (o <= SHALLOWS_FROM) {
        const lk = v2 ? fieldAt("lake", seed, gx, gy, version) : 0;
        if (lk > W.lake.rim) { setTile(map, x, y, lk > W.lake.water ? { kind: "lakeWater", blocked: true, elev: 0, landscape: "lake", detail: d } : { kind: "shallows", blocked: false, elev: 0, landscape: "lake", detail: d }); touched++; }
        continue;
      }
      if (!openSea && o > T.ocean) continue; // deep sea at the edge of a non-sea section stays walled, as before
    }
    if (o > T.beach) {
      const deep = o > T.ocean, abyssal = v2 && o > T.ocean + W.deep;
      if (isle[i]) { setTile(map, x, y, { kind: "beach", blocked: false, elev: 0, landscape: "coast", detail: d }); touched++; continue; }
      setTile(map, x, y, deep && !prot ? { kind: abyssal ? "deepOcean" : "ocean", blocked: true, elev: 0, landscape: abyssal ? "sea" : "coast", detail: d } : { kind: deep || o > SHALLOWS_FROM ? "shallows" : "beach", blocked: false, elev: 0, landscape: "coast", detail: d });
      touched++; continue;
    }
    if (t.blocked && !t.landscape) continue; // ruins and section walls stay
    if (m > T.mountain) {
      const ridge = 1 - Math.abs(valueNoise(`${seed}:land:ridge`, gx / 9, gy / 9) * 2 - 1), height = Math.min(1, (m - T.mountain + .015) / .06) * (.6 + ridge * .4);
      const elev = prot ? 0 : Math.max(0, Math.min(MAX_LEVEL, Math.floor(height * 5.99)));
      const crag = !prot && elev >= 4 && valueNoise(`${seed}:land:crag`, gx / 2.3, gy / 2.3) > .8;
      setTile(map, x, y, { kind: crag ? "crag" : mountainKind(elev), blocked: crag, elev, landscape: "mountains", detail: d });
      touched++; continue;
    }
    if (a > T.alien) {
      const plat = !prot && valueNoise(`${seed}:land:platform`, gx / 4, gy / 4) > .7, spire = !prot && !plat && valueNoise(`${seed}:land:spire`, gx / 1.7, gy / 1.7) > .86;
      const pool = !prot && !plat && !spire && valueNoise(`${seed}:land:pool`, gx / 3.1, gy / 3.1) > .82;
      setTile(map, x, y, spire ? { kind: "crystalSpire", blocked: true, elev: 0, landscape: "alien", detail: d } : pool ? { kind: "alienPool", blocked: true, elev: 0, landscape: "alien", detail: d }
        : { kind: plat ? "alienPlatform" : "alienMoss", blocked: false, elev: plat ? 1 + (valueNoise(`${seed}:land:platform2`, gx / 2, gy / 2) > .72 ? 1 : 0) : 0, landscape: "alien", detail: d });
      touched++; continue;
    }
    if (s > T.desert) {
      const dune = Math.sin(gx * .42 + Math.sin(gy * .19) * 2.4 + valueNoise(`${seed}:land:dune`, gx / 7, gy / 7) * 3), mesa = !prot && valueNoise(`${seed}:land:mesa`, gx / 5, gy / 5) > .84;
      const elev = prot ? 0 : mesa ? 2 : dune > .35 ? 1 : 0;
      setTile(map, x, y, { kind: mesa ? "mesaTop" : elev === 1 ? (dune > .82 ? "duneCrest" : "sand") : "sand", blocked: false, elev, landscape: "desert", detail: d });
      touched++; continue;
    }
    if (!v2) continue;
    const lk = fieldAt("lake", seed, gx, gy, version);
    if (lk > W.lake.rim) {
      setTile(map, x, y, lk > W.lake.water && !prot ? { kind: "lakeWater", blocked: true, elev: 0, landscape: "lake", detail: d } : { kind: "shallows", blocked: false, elev: 0, landscape: "lake", detail: d });
      touched++; continue;
    }
    const wet = fieldAt("wet", seed, gx, gy, version);
    if (wet > W.swamp.threshold) {
      const blight = wet > W.swamp.blight, pool = valueNoise(`${seed}:land:mire`, gx / W.swamp.poolScale, gy / W.swamp.poolScale);
      const kind = pool > W.swamp.pool && !prot ? (blight ? "toxicWater" : "swampWater") : pool > W.swamp.mire ? (blight ? "toxicMire" : "mireWater") : (blight ? "toxicBog" : "bogGround");
      setTile(map, x, y, { kind, blocked: kind === "toxicWater" || kind === "swampWater", elev: 0, landscape: blight ? "blight" : "swamp", detail: d });
      touched++;
    }
  }
  // version 35: the Machine Homeworld first, before the plains colour and every older region's pass (each reads its own pinned region
  // map, which knows nothing of it; each skips ground already laid)
  if (version >= 35 && !full) touched += applyHomeworld(map, seed, rx, ry, mask, hamlet, walls, unsealed);
  if (version >= 4) { // release 569: a plains region keeps one ground colour where no landscape lies
    const plain = REGIONS.plains[sectionRegion(seed, rx, ry).type];
    if (plain) { for (const t of map.tiles) if (!t.landscape && !t.structure && !t.buildingId && (t.kind === "ash" || t.kind === "glass" || t.kind === "ember")) t.kind = plain; map.dominant = plain; }
  }
  if (version >= 5 && !full) touched += applyWoodsAndFrost(map, seed, rx, ry, mask, hamlet, version); // release 573; version 30: not where a great range lies
  if (version >= 6 && !full) touched += applyMoonlands(map, seed, rx, ry, version); // release 579; version 25: not where a lunar waste lies
  if (version >= 7 && !full) touched += applyFirelands(map, seed, rx, ry, mask, version); // release 583; version 27: not where magma rivers run
  if (version >= 8 && !full) touched += applyPillarGround(map, seed, rx, ry, mask, version); // release 591; version 34: not where the Lantern Wards lie
  if (version >= 9 && !full) touched += applyFogMoor(map, seed, rx, ry, mask, version); // release 617; version 29: not where the Cloudfells lie
  if (version >= 10 && !full) touched += applyPaletteRegions(map, seed, rx, ry, mask, hamlet, version); // release 625; 629: version-aware
  if (version >= 21 && !full) touched += applyTerraces(map, seed, rx, ry, mask, hamlet); // Terrace Springs
  if (version >= 23 && !full) touched += applyReckoning(map, seed, rx, ry, mask, hamlet); // the Reckoning Fields
  if (version >= 24 && !full) touched += applyGlacier(map, seed, rx, ry, mask, hamlet, walls); // the Rimeglaciers
  if (version >= 25 && !full) touched += applyLunar(map, seed, rx, ry, mask, hamlet, walls); // the Lunar Wastes
  if (version >= 26 && !full) touched += applyMarrow(map, seed, rx, ry, mask, hamlet, walls); // the Marrowworks
  if (version >= 27 && !full) touched += applyMagma(map, seed, rx, ry, mask, hamlet, walls); // the Magma Rivers
  if (version >= 28 && !full) touched += applyOasis(map, seed, rx, ry, mask, hamlet, walls); // the Oasis Ergs
  if (version >= 29 && !full) touched += applyFells(map, seed, rx, ry, mask, hamlet, walls); // the Cloudfells
  if (version >= 30 && !full) touched += applyRanges(map, seed, rx, ry, mask, hamlet, walls, version); // the Great Ranges (46: arches and face ledges)
  if (version >= 31 && !full) touched += applyFloes(map, seed, rx, ry, mask, hamlet, walls); // the Frozen Sea
  if (version >= 32 && !full) touched += version >= 33 ? applyKarst33(map, seed, rx, ry, mask, hamlet, walls, version) : applyKarst(map, seed, rx, ry, mask, hamlet, walls); // the Karst Jungle (33: its tall towers)
  if (version >= 34 && !full) touched += applyWards(map, seed, rx, ry, mask, hamlet, walls); // the Lantern Wards
  if (version >= 37 && !full) touched += applyStrata(map, seed, rx, ry, mask, hamlet, walls, version); // the Painted Hills (47: the great canyons)
  if (version >= GREAT_CANYONS.version && !full) touched += applyGreatCanyons(map, seed, rx, ry, mask, hamlet, walls); // the great canyons of the Pillar Lands and the dune country
  if (biome === "castle") touched += buildCastle(map, seed, rx, ry, protectedMask(map, { spawns: false, ruins: false, decor: false }));
  if (!touched) return map;
  if (biome === "mountains" && hashSeed(`${seed}:land:volcano:${rx}:${ry}`) % 3 === 0) buildVolcano(map, seed, rx, ry, mask);
  else if (map.firelands && hashSeed(`${seed}:land:fire-caldera:${rx}:${ry}`) % FIRE.calderaEvery === 0) buildVolcano(map, seed, rx, ry, mask); // release 583
  ensureClimbable(map, mask);
  if (biome === "mountains") buildSkyBridges(map, seed, rx, ry, mask);
  markSlopes(map, seed, rx, ry);
  if (full) {
    // Open sea: trees and rocks that ended up in the water go, and so do land creatures (the sea has its own).
    const wet = (q) => DEEP_WATER.includes(map.tiles[idx(Math.round(q.x), Math.round(q.y))]?.kind);
    map.objects = (map.objects || []).filter((q) => !(DECOR.has(q.kind) && wet(q)));
    map.enemySpawns = (map.enemySpawns || []).filter((q) => !wet(q));
    map.openSea = true;
    if (openSea >= 2) addSeaFeatures(map, seed, rx, ry, buoy, openSea);
  } else connectStranded(map, walls);
  if (biome === "mountains" || biome === "desert" || biome === "alien") placeSummit(map, seed, rx, ry, biome, coherence);
  for (const t of ensureReturnable(map, 32, 32, { x: 16, y: 16 }, walls)) { if (t.landscape === "mountains" && !t.volcanic && !t.slope && t.kind !== "skyBridge") t.kind = mountainKind(t.elev || 0); else if (GORGE_RIMS.has(t.kind) && (t.elev || 0) < GREAT_CANYONS.rim - 1) t.kind = t.kind !== "gorgeRim" ? t.gorgeWas || t.kind : t.elev > 0 ? STRATA_BANDS[strataBand(seed, rx * 32 + t.x, ry * 32 + t.y, t.elev)] : "gorgeFloor"; } // GREAT_CANYONS: a rim laid back is the hill's again
  addRamps(map, 32, 32, `${seed}:${rx}:${ry}`);
  if (version >= GREAT_CANYONS.version) for (const t of map.tiles) if (GORGE_RIMS.has(t.kind) && (t.elev || 0) < GREAT_CANYONS.rim - 1) t.kind = t.kind !== "gorgeRim" ? t.gorgeWas || t.kind : t.elev > 0 ? STRATA_BANDS[strataBand(seed, rx * 32 + t.x, ry * 32 + t.y, t.elev)] : "gorgeFloor"; // a canyon's rim the passes laid back is its ground's again
  if (v2) placeIslandLandmark(map, seed, rx, ry);
  if (version >= 3) placeDock(map, seed, rx, ry, reachableFromPlaza(map, undefined, walls));
  if (biome === "mountains") map.weather = "snow";
  else if (map.firelands) map.weather = "embers"; // release 583
  else if (map.fogMoor) map.weather = "fog"; // release 617
  else if (map.homeworld) map.weather = MACHINE_HOMEWORLD.weather; // version 35: silver motes in a faint red haze
  if (version >= 5) for (const t of map.tiles) if (t.landscape === "mountains" && (t.kind === "alpineGrass" || t.kind === "mountainRock") && regionTile(seed, rx * 32 + t.x, ry * 32 + t.y, 5).type === "frost") t.kind = "snowRock"; // release 573: frost mountains are snowbound
  if (map.glacier) for (const t of map.tiles) if (t.landscape === "mountains" && (t.kind === "alpineGrass" || t.kind === "mountainRock") && regionTile(seed, rx * 32 + t.x, ry * 32 + t.y, 24).type === "glacier") t.kind = "snowRock"; // version 24: the peaks through the ice are snowbound
  if (map.pillarlands) buildMesas(map, seed, rx, ry); // release 591: last, so nothing after it ramps or lowers them
  if (version >= 14 && !full && !(version >= TREES_V18.version && dreamsHere(seed, rx, ry, DREAM_VERSION, version))) { const region = treeRegion(map); if (region) growTrees(map, seed, rx, ry, { ground: canopyGround(map, region), reachable: plazaReach, trapped: (m) => trappedTiles(m, 32, 32, { x: 16, y: 16 }, walls), version, region }); } // release 672; version 18: not where the Far Sleep dreams, which paved the tree over (mendCanopy clears the older ones)
  else if (version >= 13 && !full && map.paletteRegion) growTrees(map, seed, rx, ry, { ground: canopyGround(map), reachable: plazaReach, trapped: (m) => trappedTiles(m, 32, 32, { x: 16, y: 16 }, walls) }); // release 645: the tree package
  else if (version >= 12 && !full && map.paletteRegion) buildCanopyTree(map, seed, rx, ry); // release 631: likewise last
  if (version >= 17 && !full) growMushrooms(map, seed, rx, ry, { reachable: plazaReach, version }); // release 721: the great mushrooms, after the trees
  if (map.karst) { let water = 0, stands = 0; for (const t of map.tiles) { if (t.landscape !== "karst") continue; if (t.kind === "jungleRiver" || t.kind === "cenoteWater") water++; else if (t.kind === "karstSpire" || t.kind === "stranglerFig") stands++; } if (water) map.karstWater = water; else delete map.karstWater; if (stands) map.karstStands = stands; else delete map.karstStands; } // version 32: counted after anything built over them
  if (map.floes) { let leads = 0, blades = 0; for (const t of map.tiles) { if (t.landscape !== "floes") continue; if (t.kind === "leadWater") leads++; else if (t.kind === "penitente") blades++; } if (leads) map.leads = leads; else delete map.leads; if (blades) map.penitentes = blades; else delete map.penitentes; } // version 31: counted after anything built over them
  if (map.magmaRivers) { let n = 0; for (const t of map.tiles) if (t.magma && t.kind !== "lava") delete t.magma; else if (t.magma) n++; if (n) map.lavaTiles = n; else delete map.lavaTiles; } // version 27: likewise for a channel or crater built over
  if (map.marrow) { let n = 0; for (const t of map.tiles) if (t.sump && t.kind !== "abyss") delete t.sump; else if (t.sump) n++; if (n) map.sumps = n; else delete map.sumps; } // version 26: a castle or caldera laid over a sump afterwards leaves no mark of it
  map.landscape = { version, biome: biome || dominantLandscape(map), name: (BIOMES[biome || dominantLandscape(map)] || REGION_GROUNDS[biome || dominantLandscape(map)])?.name || null, ...(openSea ? { openSea: full ? "open" : "coast" } : {}) };
  return map;
}

// One island landmark per macrocell of sea, placed after causeways so it stays an island (reached by swimming, and
// later by boat). Picks the candidate section's island tile farthest from the plaza.
const LANDMARKS = [["Tide Shrine", "Shell-crusted stones ring a basin that fills and empties with no tide."], ["Wrecked Hull", "A ship's ribs, bleached and barnacled. Whoever sailed her came from beyond the Corridor."], ["Drowned Beacon", "A lighthouse lamp, cold, still turning toward the open sea."]];
export function placeIslandLandmark(map, seed, rx, ry) {
  const M = WATERBODIES.landmarkMacrocell, mx = Math.floor(rx / M), my = Math.floor(ry / M), n = hashSeed(`${seed}:land:isle-mark:${mx}:${my}`);
  if (mx * M + (n % M) !== rx || my * M + (Math.floor(n / M) % M) !== ry) return null;
  const reach = reachableFromPlaza(map), water = (t) => t && DEEP_WATER.includes(t.kind);
  let best = null;
  for (const t of map.tiles) {
    if (t.blocked || t.x < 2 || t.y < 2 || t.x > 29 || t.y > 29 || reach[idx(t.x, t.y)] || !map.tiles.some((q) => water(q))) continue;
    if (!N4.some(([dx, dy]) => water(map.tiles[idx(t.x + dx, t.y + dy)]) || !map.tiles[idx(t.x + dx, t.y + dy)]?.blocked)) continue;
    if (map.objects.some((o) => Math.abs(o.x - t.x) + Math.abs(o.y - t.y) < 2)) continue;
    const dd = Math.hypot(t.x - 16, t.y - 16);
    if (!best || dd > best.dd) best = { t, dd };
  }
  if (!best) return null;
  const [name, lore] = LANDMARKS[n % LANDMARKS.length], o = { id: `landscape-isle-${rx}-${ry}`, kind: "ruinMarker", name, lore, x: best.t.x, y: best.t.y, state: "quiet", actions: ["inspect"], landmark: true, islandLandmark: true };
  map.objects.push(o);
  return o;
}

// ---------------------------------------------------------------- forests and frostlands (release 573, version 5)
// Tim: "we should have some actual forest sections where there's just... a bunch of trees... that you can chop down. It can
// be passed through... some taller trees... that reach beyond the frame... you can walk behind them... maybe you can see
// like a silhouette" and "there should be some ice regions". Inside a forest region the bare ground turns to forest floor and
// trees stand thick (`density`, opened into clearings by noise, at most `max`), each one a tree you can cut for wood or walk
// between; about one in `giantEvery` is a giant whose crown rises out of view (no two within `giantGap` tiles). A section
// with a hamlet keeps its ground clear. Inside a frost region the bare ground is snow, lakes are frozen over and walkable,
// low mountain slopes are snowbound and ice spires stand here and there. Trees also grow on the firm ground of a fen in a forest. Regions are read per tile, so their edges wander
// through a section.
export const WOODS = { density: .46, clearing: { scale: 5, below: .3 }, max: 140, giantEvery: 8, giantGap: 4, giantWood: 5, forms: ["canopy", "canopy", "spindle", "shrub"] };
export const FROST = { spire: { scale: 1.9, above: .86 } };
const BARE_GROUND = new Set(["ash", "glass", "ember"]);
// Firelands (release 583, version 7): bare ground in a volcanic region becomes black basalt, split by glowing fissures (noise,
// walkable, harmless) with drifts of ash, and `FIRE.pools` lava pools (lethal, as all lava) on unprotected basalt. A pool that
// would cut any walkable ground off from the plaza is not made, so everything stays reachable. One section in
// `calderaEvery` also holds a smouldering caldera (buildVolcano: lava bombs). Embers fall. Bounded per section.
export const FIRE = { pools: [3, 6], radius: [1.1, 2.3], fissure: { scale: 3.2, band: .035 }, ash: { scale: 5, above: .64 }, calderaEvery: 2 };
function lavaBlocked(map) { // walkable ground cut off from the plaza when lava counts as a wall
  const seen = new Uint8Array(1024), q = [idx(16, 16)]; seen[q[0]] = 1;
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % 32, y = Math.floor(i / 32); for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny), b = map.tiles[j]; if (nx < 0 || ny < 0 || nx > 31 || ny > 31 || seen[j] || !b || b.blocked || b.kind === "lava") continue; seen[j] = 1; q.push(j); } }
  return seen;
}
function applyFirelands(map, seed, rx, ry, mask, version = 7) {
  let touched = 0; const F = FIRE, basalt = [];
  for (const t of map.tiles) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y; if (regionTile(seed, gx, gy, 7).type !== "volcanic") continue;
    if (version >= 27 && regionTile(seed, gx, gy, 27).type === REGIONS_V27.to) continue; // version 27: the Magma Rivers lay it
    const crack = Math.abs(valueNoise(`${seed}:fire:fissure`, gx / F.fissure.scale, gy / F.fissure.scale) - .5) < F.fissure.band, ash = valueNoise(`${seed}:fire:ash`, gx / F.ash.scale, gy / F.ash.scale) > F.ash.above;
    t.kind = crack ? "basaltFissure" : ash ? "ashSlope" : "basalt"; t.landscape = "volcanic"; touched++;
    if (t.kind === "basalt" && !mask[idx(t.x, t.y)]) basalt.push(t);
  }
  if (!touched) return 0;
  map.firelands = true;
  const h = (k) => hashSeed(`${seed}:fire:v1:${rx}:${ry}:${k}`), n = F.pools[0] + h("n") % (F.pools[1] - F.pools[0] + 1);
  for (let k = 0; k < n && basalt.length; k++) {
    const c = basalt[h(`at${k}`) % basalt.length], r = F.radius[0] + (h(`r${k}`) % 1000) / 1000 * (F.radius[1] - F.radius[0]), before = lavaBlocked(map), changed = [];
    for (let y = Math.floor(c.y - r); y <= c.y + r; y++) for (let x = Math.floor(c.x - r); x <= c.x + r; x++) {
      if (x < 1 || y < 1 || x > 30 || y > 30 || Math.hypot(x - c.x, y - c.y) > r || mask[idx(x, y)]) continue;
      const t = map.tiles[idx(x, y)]; if (t.landscape !== "volcanic" || t.blocked) continue;
      changed.push([t, { kind: t.kind, environment: t.environment }]); t.kind = "lava"; t.environment = "lava";
    }
    const after = lavaBlocked(map); let cut = false;
    for (let i = 0; i < 1024 && !cut; i++) if (before[i] && !after[i] && map.tiles[i].kind !== "lava") cut = true;
    if (cut) for (const [t, was] of changed) { t.kind = was.kind; if (was.environment === undefined) delete t.environment; else t.environment = was.environment; }
  }
  return touched;
}
// Pillar lands (release 591, version 8): bare ground in a pillar region turns to red sandstone dust, with hoodoos (thin rock
// spires, impassable) standing where noise rises (`PILLARS.hoodoo`), never on protected ground. Then, last of all (buildMesas),
// up to `mesas` tablelands rise `height` levels: square tops of the skyway's pale stone (`size` tiles), each climbed by a stair
// of stone pillars, each `step` tiles square, one level lower than the last and a `gap` of open ground apart, so every jump goes up
// one level, as on the 585 skyway (the tiles are skyPlatform: a jump from one keeps its height over the gap). The first mesa
// rises under the section's dungeon (else a shrine or cache) when it has one, so it stands on top; a later one anywhere that fits.
// Mesas and stairs keep off the plaza and the exit causeways, and creatures cannot climb them; nothing spawns on them. Coming down
// is a drop of one level a step, or the whole height at once (fall damage; the height is below the fatal four).
export const PILLARS = { hoodoo: { scale: 1.6, above: .86 }, mesas: [1, 2], size: [4, 6], height: 3, step: 2, gap: 1, tries: 40, holdTries: 16, gapBetween: 2, prefer: ["dungeon", "shrine", "weaponCache", "supplyCache", "ruinMarker"] };
// Fog moors (release 617, version 9): bare ground in a fog region turns to grey heath (`fogMoor`), with shallow mist-pools you
// can wade (`mistPool`, where `FOG.pool` noise rises) and leaning standing stones (`moorStone`, impassable, scattered by `FOG.stone`
// noise, never on protected ground); the section's weather is fog (renderer: drifting banks over the screen, a few per frame).
export const FOG = { pool: { scale: 4.2, above: .74 }, stone: { scale: 1.3, above: .9 } };
function applyFogMoor(map, seed, rx, ry, mask, version = 9) {
  let touched = 0;
  for (const t of map.tiles) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y; if (regionTile(seed, gx, gy, 9).type !== "fog") continue;
    if (version >= 29 && regionTile(seed, gx, gy, 29).type === REGIONS_V29.to) continue; // version 29: the Cloudfells lay it
    const stone = !mask[idx(t.x, t.y)] && valueNoise(`${seed}:fog:stone`, gx / FOG.stone.scale, gy / FOG.stone.scale) > FOG.stone.above;
    const pool = valueNoise(`${seed}:fog:pool`, gx / FOG.pool.scale, gy / FOG.pool.scale) > FOG.pool.above;
    Object.assign(t, stone ? { kind: "moorStone", blocked: true, landscape: "fog" } : { kind: pool ? "mistPool" : "fogMoor", landscape: "fog" }); touched++;
  }
  if (touched) map.fogMoor = true;
  return touched;
}
// Terrace Springs (landscape version 21; the daily world-regions work, Tim 2026-10-29: "beautiful collections of regions... rich
// and vibrant"). Bare ground in a terraces region steps up in broad treads of pale sinter, levels 0 to `height.levels`, following one
// world-scale noise (`height`: the tread a tile stands on is how many `band`s its noise lies above `from`), so a flight of terraces
// runs on across section borders and every step is one level. Each tread's downhill lip is a bright rim (`sinterRim`, the first
// `rim` of the band) holding a turquoise pool behind it (`springPool`, up to `pool` of the band, where `poolBreak` noise allows);
// the low flats have a few pools of their own (`flatPool`). All of it is walkable: a climb is a jump of one level, and the ramps
// (addRamps) give walked ways up. A few hot springs (`vents` per section, hashed) are deep blue vents (blocked) ringed by orange and
// yellow mats (`mat`, `fringe`: walkable); a vent that would cut any ground off from the plaza is not made. In a section that rises
// to the top tread, `cache.chance` of them hold a small cache on the highest tread the plaza reaches. Hamlet sections keep the
// ground's colours but stay flat (no treads, vents or cache). Generation only: drawn into the static ground cache, no weather.
export const TERRACES = {
  height: { scale: 18, from: .335, band: .095, levels: 3 },
  rim: .18, pool: .72, poolBreak: { scale: 2.2, above: .26 }, flatPool: { scale: 3.4, above: .7 },
  vents: [1, 3], ventRadius: [.8, 1.5], mat: 1.3, fringe: 2.5,
  cache: { chance: .4, minLevel: 3, name: "A cache at the springs' head" },
};
// The healing hot springs (Tim, 2026-11-05: "Sure, yeah, whatever we can do. So healing hot springs."). Play behaviour, not
// generation (no version: every Terrace Springs section from landscape 21 on already has the pools). Standing or wading in a
// turquoise `springPool` mends `share` of maximum health a second, never past the health ceiling (blight rot still holds it
// down); the mats round a vent (`springMat`) are scalding crust, not water, and do not heal. Only out of combat: no living foe
// within `foeNear` tiles (an aroused one within `aggroNear`), and not hurt for `calm` seconds. Counted in play seconds only, each
// frame's share at most `step` seconds, so a pause, backgrounding or a long frame never grants heal for time away. One message a
// visit (a visit ends `visitGap` seconds off the pools); a wisp of steam every `wisp` seconds while it mends.
// Tim, 2026-11-06: "2% is fine and the water should be the one that heals you": `share` .02 (was .015), springPool alone.
export const HOT_SPRINGS = {
  kinds: ["springPool"], share: .02, step: .1, calm: 4, foeNear: 7, aggroNear: 14, scan: .25, visitGap: 3, wisp: .9, wispLife: 1.2,
  message: "The spring's warmth seeps into your wounds.",
};
// The health after `dt` seconds of soaking: up `share` of `maxHp` a second (dt counted to `step` at most), never above `ceiling`.
export function springMend(hp, maxHp, ceiling, dt) {
  const H = HOT_SPRINGS, t = Math.max(0, Math.min(H.step, Number(dt) || 0)), top = Math.min(Number(maxHp) || 0, Number(ceiling) || 0);
  return hp >= top ? hp : Math.min(top, hp + (Number(maxHp) || 0) * H.share * t);
}
const terraceDetail = (gx, gy) => ((Math.imul(gx, 73856093) ^ Math.imul(gy, 19349663)) >>> 0) % 997;
function applyTerraces(map, seed, rx, ry, mask, hamlet) {
  const T = TERRACES, H = T.height, mine = [], nat = new Int8Array(1024), lv = new Int8Array(1024).fill(-1); let touched = 0; // lv: each terrace tile's level (-1: not one)
  for (const t of map.tiles) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y; if (regionTile(seed, gx, gy, 21).type !== "terraces") continue;
    const u = (fbm(`${seed}:terrace:height`, gx / H.scale, gy / H.scale) - H.from) / H.band, step = Math.floor(u), level = Math.max(0, Math.min(H.levels, step)), f = u - step;
    let kind = "sinterTerrace";
    if (step >= 1 && step <= H.levels && f < T.pool) kind = f < T.rim ? "sinterRim" : valueNoise(`${seed}:terrace:pool`, gx / T.poolBreak.scale, gy / T.poolBreak.scale) > T.poolBreak.above ? "springPool" : "sinterTerrace";
    else if (step < 1 && valueNoise(`${seed}:terrace:flat`, gx / T.flatPool.scale, gy / T.flatPool.scale) > T.flatPool.above) kind = "springPool";
    Object.assign(t, { kind, landscape: "terraces", elev: 0, detail: terraceDetail(gx, gy) }); touched++;
    const i = idx(t.x, t.y); nat[i] = lv[i] = hamlet || mask[i] ? 0 : level;
    if (!mask[i]) mine.push(t);
  }
  if (!touched) return 0;
  map.terraces = true;
  // Every step is one level: a tread never stands more than one level above the ground beside it (protected ground, the exit
  // lanes and the plaza stay at level 0, so the treads come down to them as a stair of dry sinter). Raster sweeps, a few at most.
  for (let pass = 0, changed = true; changed && pass < 8; pass++) { changed = false;
    for (let k = 0; k < 2048; k++) { const i = k < 1024 ? k : 2047 - k; if (lv[i] <= 0) continue; const x = i % 32, y = (i - x) / 32; let lo = 99;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const j = idx(nx, ny), n = map.tiles[j], e = lv[j] >= 0 ? lv[j] : !n.blocked && !LETHAL_KINDS.has(n.kind) ? n.elev || 0 : 99; if (e < lo) lo = e; }
      if (lv[i] > lo + 1) { lv[i] = lo + 1; changed = true; } } }
  for (let i = 0; i < 1024; i++) if (lv[i] > 0) { const t = map.tiles[i]; t.elev = lv[i]; if (lv[i] < nat[i]) t.kind = "sinterTerrace"; }
  if (hamlet || !mine.length) return touched;
  const h = (k) => hashSeed(`${seed}:terrace:v1:${rx}:${ry}:${k}`), n = T.vents[0] + h("n") % (T.vents[1] - T.vents[0] + 1), cut = (before, after) => { for (let i = 0; i < 1024; i++) if (before[i] && !after[i] && !map.tiles[i].blocked) return true; return false; };
  const made = [];
  for (let k = 0; k < n; k++) {
    const c = mine[h(`at${k}`) % mine.length], r = T.ventRadius[0] + (h(`r${k}`) % 1000) / 1000 * (T.ventRadius[1] - T.ventRadius[0]), R = r + T.fringe, before = reachableFromPlaza(map), changed = [];
    if (c.kind === "springVent" || c.x < 3 || c.y < 3 || c.x > 28 || c.y > 28) continue;
    for (let y = Math.floor(c.y - R); y <= c.y + R; y++) for (let x = Math.floor(c.x - R); x <= c.x + R; x++) {
      if (x < 1 || y < 1 || x > 30 || y > 30) continue; const t = map.tiles[idx(x, y)], d = Math.hypot(x - c.x, y - c.y);
      if (d > R || t.landscape !== "terraces" || t.blocked) continue;
      const kind = d <= r && !mask[idx(x, y)] ? "springVent" : d <= r + T.mat ? "springMat" : t.kind === "springPool" ? null : "springFringe"; if (!kind) continue;
      changed.push([t, t.kind]); t.kind = kind; if (kind === "springVent") t.blocked = true;
    }
    if (!changed.some(([t]) => t.kind === "springVent") || cut(before, reachableFromPlaza(map))) { for (const [t, was] of changed) { t.kind = was; t.blocked = false; } continue; }
    made.push(c);
  }
  if (made.length) map.hotSprings = made.map((c) => ({ x: c.x, y: c.y }));
  if ((h("cache") % 1000) / 1000 < T.cache.chance) {
    const seen = reachableFromPlaza(map), top = mine.filter((t) => t.elev >= T.cache.minLevel && t.kind === "sinterTerrace" && !t.blocked && seen[idx(t.x, t.y)] && t.x >= 2 && t.y >= 2 && t.x <= 29 && t.y <= 29 && !map.objects.some((o) => Math.round(o.x) === t.x && Math.round(o.y) === t.y));
    if (top.length) { const at = top[h("cache-at") % top.length]; map.objects.push({ id: `terrace-cache-${rx}-${ry}`, kind: "chest", name: T.cache.name, x: at.x, y: at.y, state: "closed", actions: ["open"], rewardSource: "chest" }); }
  }
  return touched;
}
// The Reckoning Fields (landscape version 23; the daily world-regions work, Tim 2026-10-29: "beautiful collections of regions...
// rich and vibrant"; docs/narrative-bible.md section 1: far out, "patterns that compute themselves"). Bare ground in a reckoning
// region is laid as one self-similar figure, computed in closed form from the distance (in cells) to the region's own site and
// mirrored four ways about it: each region takes one `rules` row (hashed per region): a sieve (Pascal's triangle read mod 2: no
// base-2 digit pair both 1), a carpet (no base-3 digit pair both 1) or a cross (every base-3 digit pair holds a 1). A cell's index
// is read in `base` to `digits` digits (so the figure repeats every base^digits cells); the figure is on at a scale when the digit
// pairs from that scale up all pass the rule. Because the rule only drops digits as the scale grows, the scales nest: the fine
// figure (cells `fine` tiles wide) lies inside the mid (the lowest `step` digits dropped), which lies inside the coarse (2·`step`
// dropped). The coarse figure raises broad plates one level, the mid figure a second; where the fine figure is on the ground is
// a lit cell (`ruleCell`), else dark slate (`ruleSlate`); a fine cell whose lowest `node.digits` digit pairs are `node.pair` is a
// bright node (`ruleNode`). The same raster sweeps as Terrace Springs cap every tile at one level above its lowest walkable
// neighbour (protected ground stays 0), so every step is one jump and the figure runs on over section borders (the same world
// coordinates on both sides). Nothing is stepped or searched: a few digit reads a tile. A few black monoliths (`monoliths` per
// section, hashed; blocked, drawn `monolithRise` levels above their plate) stand on the plates; one that would cut any ground off
// from the plaza is not made. `cache.chance` of sections with a top plate hold a cache on one the plaza reaches. Hamlet sections
// keep the figure's colours but stay flat (no plates, monoliths or cache). Generation only: drawn into the static ground cache.
export const RECKONING = {
  rules: [
    { id: "sieve", base: 2, digits: 5, fine: 2, step: 2, node: { digits: 2, pair: [0, 0] } },
    { id: "carpet", base: 3, digits: 4, fine: 1, step: 1, node: { digits: 1, pair: [0, 0] } },
    { id: "cross", base: 3, digits: 3, fine: 2, step: 1, node: { digits: 1, pair: [1, 1] } },
  ],
  levels: 2, monoliths: [0, 2], monolithRise: 2,
  cache: { chance: .35, minLevel: 2, name: "A cache where the figure closes" },
};
const RULE_PASS = { sieve: (p, q) => !(p === 1 && q === 1), carpet: (p, q) => !(p === 1 && q === 1), cross: (p, q) => p === 1 || q === 1 };
// The figure of a reckoning region: its rule row and its origin in global tiles (the region's site). Cached per region id.
const reckoningFigures = new Map();
export function reckoningFigure(seed, id) {
  const key = `${seed}:${id}`; let f = reckoningFigures.get(key); if (f) return f;
  const [cx, cy] = String(id).split(",").map(Number), q = regionSite(seed, cx, cy), R = RECKONING.rules[hashSeed(`${seed}:reckoning:v1:${id}:rule`) % RECKONING.rules.length];
  f = { rule: R, ox: Math.floor(q.x * 32), oy: Math.floor(q.y * 32) };
  if (reckoningFigures.size >= 1024) reckoningFigures.clear(); reckoningFigures.set(key, f); return f;
}
// The figure at a global tile: the lowest digit (scale) from which every digit pair passes (0: on at the fine scale; `digits`:
// on nowhere below the period), and whether the tile is a node.
export function reckoningAt(f, gx, gy) {
  const R = f.rule, B = R.base, pass = RULE_PASS[R.id]; let a = Math.floor(Math.abs(gx - f.ox) / R.fine), b = Math.floor(Math.abs(gy - f.oy) / R.fine), from = 0, node = true;
  for (let k = 0; k < R.digits; k++, a = Math.floor(a / B), b = Math.floor(b / B)) { const p = a % B, q = b % B; if (!pass(p, q)) from = k + 1; if (k < R.node.digits && (p !== R.node.pair[0] || q !== R.node.pair[1])) node = false; }
  return { from, node: node && from === 0 };
}
function applyReckoning(map, seed, rx, ry, mask, hamlet) {
  const K = RECKONING, mine = [], lv = new Int8Array(1024).fill(-1); let touched = 0; // lv: each reckoning tile's level (-1: not one)
  for (const t of map.tiles) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y, r = regionTile(seed, gx, gy, 23); if (r.type !== "reckoning") continue;
    const f = reckoningFigure(seed, r.id), S = f.rule.step, { from, node } = reckoningAt(f, gx, gy);
    Object.assign(t, { kind: node ? "ruleNode" : from === 0 ? "ruleCell" : "ruleSlate", landscape: "reckoning", elev: 0, detail: terraceDetail(gx, gy) }); touched++;
    const i = idx(t.x, t.y); lv[i] = hamlet || mask[i] ? 0 : Math.min(K.levels, (from <= 2 * S ? 1 : 0) + (from <= S ? 1 : 0));
    if (!mask[i]) mine.push(t);
  }
  if (!touched) return 0;
  map.reckoning = true;
  for (let pass = 0, changed = true; changed && pass < 8; pass++) { changed = false; // every step is one level (as applyTerraces)
    for (let k = 0; k < 2048; k++) { const i = k < 1024 ? k : 2047 - k; if (lv[i] <= 0) continue; const x = i % 32, y = (i - x) / 32; let lo = 99;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const j = idx(nx, ny), n = map.tiles[j], e = lv[j] >= 0 ? lv[j] : !n.blocked && !LETHAL_KINDS.has(n.kind) ? n.elev || 0 : 99; if (e < lo) lo = e; }
      if (lv[i] > lo + 1) { lv[i] = lo + 1; changed = true; } } }
  for (let i = 0; i < 1024; i++) if (lv[i] > 0) map.tiles[i].elev = lv[i];
  if (hamlet || !mine.length) return touched;
  const h = (k) => hashSeed(`${seed}:reckoning:v1:${rx}:${ry}:${k}`), n = K.monoliths[0] + h("n") % (K.monoliths[1] - K.monoliths[0] + 1), made = [];
  const objAt = new Set((map.objects || []).map((o) => idx(Math.round(o.x), Math.round(o.y)))), spawnAt = new Set((map.enemySpawns || []).map((o) => idx(Math.round(o.x), Math.round(o.y))));
  for (let k = 0; k < n; k++) {
    const plates = mine.filter((t) => !t.blocked && (t.elev || 0) >= 1 && t.x >= 3 && t.y >= 3 && t.x <= 28 && t.y <= 28 && !objAt.has(idx(t.x, t.y)) && !spawnAt.has(idx(t.x, t.y)));
    if (!plates.length) break;
    const t = plates[h(`at${k}`) % plates.length], before = reachableFromPlaza(map), was = { kind: t.kind, elev: t.elev };
    Object.assign(t, { kind: "ruleMonolith", blocked: true, elev: Math.min(MAX_LEVEL, (t.elev || 0) + K.monolithRise) });
    const after = reachableFromPlaza(map); let cut = false; for (let i = 0; i < 1024 && !cut; i++) if (before[i] && !after[i] && !map.tiles[i].blocked) cut = true;
    if (cut) { Object.assign(t, was, { blocked: false }); continue; }
    made.push({ x: t.x, y: t.y });
  }
  if (made.length) map.monoliths = made;
  if ((h("cache") % 1000) / 1000 < K.cache.chance) {
    const seen = reachableFromPlaza(map), top = mine.filter((t) => t.elev >= K.cache.minLevel && !t.blocked && seen[idx(t.x, t.y)] && t.x >= 2 && t.y >= 2 && t.x <= 29 && t.y <= 29 && !objAt.has(idx(t.x, t.y)));
    if (top.length) { const at = top[h("cache-at") % top.length]; map.objects.push({ id: `reckoning-cache-${rx}-${ry}`, kind: "chest", name: K.cache.name, x: at.x, y: at.y, state: "closed", actions: ["open"], rewardSource: "chest" }); }
  }
  return touched;
}
// The Rimeglaciers (landscape version 24; the daily world-regions work, Tim 2026-10-29: "great ice world... great mountain
// ranges... rich and vibrant... without decreasing performance"). Bare ground in a glacier region is laid as an ice sheet that
// flows one way: each region hashes a flow bearing (`flowTurns` of a half turn), and every pattern is read in that frame from
// world coordinates, so a glacier runs on unbroken over section borders. One fbm field steps the sheet into `height.levels`
// icefalls (blue `glacierIce` below `firnFrom`, white `firn` above); `moraine` gravel streaks run along the flow; wadeable
// `meltPool`s lie in the low ice. Crevasse fields (where `field` noise rises) cut slots across the flow every `period` tiles:
// lethal (`abyss`, marked `crevasse`; the brink guard stops a walk into one, as at every chasm), spanned where `bridge` noise
// rises by walkable `snowBridge`s. Blocked `serac` towers (drawn `seracRise` levels above their ice, at most `seracMax`) stand
// on the raised ice. The same raster sweeps as Terrace Springs cap every tile at one level above its lowest walkable neighbour
// (protected ground stays 0), so every step of ice is one jump. Then nothing may be cut off: every tile the plaza reached both
// ways before the crevasses and seracs must still be reached both ways (the real rule: climb one, drop any, lethal ground
// excluded, thin walls counted on new ground); where one is lost, the shortest run of new hazard from reached ground to it is
// turned back (a crevasse to a snow bridge, a serac to ice), `repairs` times at most, and if that is not enough every hazard is
// undone. Nothing lies next to protected ground. `cache.chance` of sections with a top firn plate hold a cache on one the plaza
// reaches. Hamlet sections keep the ice's colours but stay flat (no icefalls, crevasses, seracs or cache). Generation only:
// drawn into the static ground cache; no weather, nothing animated.
export const GLACIER = {
  flowTurns: 8, height: { scale: 20, from: .4, band: .075, levels: 3 }, firnFrom: 2,
  moraine: { across: 2.4, along: 15, band: .03 }, melt: { scale: 3.3, above: .77 },
  crevasse: { period: 6, sharp: .92, wobble: 1.6, wobbleScale: 9, field: { scale: 8, above: .44 }, bridge: { scale: 3.2, above: .66 } },
  serac: { scale: 1.35, above: .89, minLevel: 1, rise: 2 }, seracMax: 10, repairs: 48,
  cache: { chance: .35, minLevel: 3, name: "A cache frozen in the firn" },
};
// A glacier region's flow frame: the unit vector along the flow. Cached per region id (bounded).
const glacierFlows = new Map();
export function glacierFlow(seed, id) {
  const key = `${seed}:${id}`; let f = glacierFlows.get(key); if (f) return f;
  const a = (hashSeed(`${seed}:glacier:v1:${id}:flow`) % GLACIER.flowTurns) / GLACIER.flowTurns * Math.PI; f = { ux: Math.cos(a), uy: Math.sin(a) };
  if (glacierFlows.size >= 1024) glacierFlows.clear(); glacierFlows.set(key, f); return f;
}
// The ice at a global tile, from the region's flow: its natural level (before the sweeps), kind, and whether a crevasse (and a
// bridge over it) lies there. Pure; a few noise reads.
export function glacierAt(seed, f, gx, gy) {
  const G = GLACIER, H = G.height, C = G.crevasse, u = gx * f.ux + gy * f.uy, v = -gx * f.uy + gy * f.ux;
  const level = Math.max(0, Math.min(H.levels, Math.floor((fbm(`${seed}:glacier:height`, gx / H.scale, gy / H.scale) - H.from) / H.band)));
  const moraine = Math.abs(valueNoise(`${seed}:glacier:moraine`, v / G.moraine.across, u / G.moraine.along) - .5) < G.moraine.band;
  const melt = level === 0 && valueNoise(`${seed}:glacier:melt`, gx / G.melt.scale, gy / G.melt.scale) > G.melt.above;
  const phase = (u + (valueNoise(`${seed}:glacier:wobble`, v / C.wobbleScale, u / C.wobbleScale) - .5) * 2 * C.wobble) / C.period * 2 * Math.PI;
  const crevasse = Math.sin(phase) > C.sharp && valueNoise(`${seed}:glacier:field`, gx / C.field.scale, gy / C.field.scale) > C.field.above;
  const bridge = crevasse && valueNoise(`${seed}:glacier:bridge`, v / C.bridge.scale, u / C.bridge.scale) > C.bridge.above;
  return { level, kind: melt ? "meltPool" : moraine ? "moraine" : level >= G.firnFrom ? "firn" : "glacierIce", crevasse, bridge };
}
function applyGlacier(map, seed, rx, ry, mask, hamlet, walls = false) {
  const G = GLACIER, lv = new Int8Array(1024).fill(-1), natural = [], mine = []; let touched = 0; // lv: each glacier tile's level (-1: not one)
  for (const t of map.tiles) {
    const lake = t.landscape === "lake" && (t.kind === "lakeWater" || t.kind === "shallows"); // a lake in the ice is frozen over
    if (t.structure || t.buildingId || (!lake && (t.blocked || t.landscape || !BARE_GROUND.has(t.kind)))) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y, r = regionTile(seed, gx, gy, 24); if (r.type !== "glacier") continue;
    const i = idx(t.x, t.y), a = glacierAt(seed, glacierFlow(seed, r.id), gx, gy);
    Object.assign(t, lake ? { kind: "lakeIce", blocked: false } : { kind: a.kind }, { landscape: "glacier", elev: 0, detail: terraceDetail(gx, gy) }); touched++;
    lv[i] = hamlet || mask[i] || lake ? 0 : a.level;
    if (!mask[i] && !lake) { mine.push(t); natural.push(a); }
  }
  if (!touched) return 0;
  map.glacier = true;
  for (let pass = 0, changed = true; changed && pass < 8; pass++) { changed = false; // every step is one level (as applyTerraces)
    for (let k = 0; k < 2048; k++) { const i = k < 1024 ? k : 2047 - k; if (lv[i] <= 0) continue; const x = i % 32, y = (i - x) / 32; let lo = 99;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const j = idx(nx, ny), n = map.tiles[j], e = lv[j] >= 0 ? lv[j] : !n.blocked && !LETHAL_KINDS.has(n.kind) ? n.elev || 0 : 99; if (e < lo) lo = e; }
      if (lv[i] > lo + 1) { lv[i] = lo + 1; changed = true; } } }
  for (let i = 0; i < 1024; i++) if (lv[i] >= 0) { const t = map.tiles[i]; t.elev = lv[i]; if (t.kind === "firn" && lv[i] < G.firnFrom || t.kind === "meltPool" && lv[i] > 0) t.kind = "glacierIce"; } // firn only on the high ice, melt only in the low
  if (hamlet || !mine.length) return touched;
  // The hazards: crevasses (lethal) and seracs (blocked), never on or beside protected ground, an object or a spawn.
  const start = { x: 16, y: 16 }, both = () => { const go = reachableFrom(map, 32, 32, start, walls), back = canReturnTo(map, 32, 32, start, walls); for (let i = 0; i < 1024; i++) go[i] &= back[i]; return go; };
  const busy = new Set([...(map.objects || []), ...(map.enemySpawns || [])].map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const clear = (t) => !busy.has(idx(t.x, t.y)) && t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31 && N4.every(([dx, dy]) => !mask[idx(t.x + dx, t.y + dy)] && !map.tiles[idx(t.x + dx, t.y + dy)].structure && !map.tiles[idx(t.x + dx, t.y + dy)].buildingId);
  const before = both(), hazard = new Map(); // tile index -> what it was
  const h = (k) => hashSeed(`${seed}:glacier:v1:${rx}:${ry}:${k}`);
  for (let k = 0; k < mine.length; k++) {
    const t = mine[k], a = natural[k], i = idx(t.x, t.y); if (!clear(t)) continue;
    if (a.crevasse && !a.bridge) { hazard.set(i, { kind: t.kind, elev: t.elev }); Object.assign(t, { kind: "abyss", crevasse: true, elev: 0 }); } // drawn at the foot of the ice either side: a slot
    else if (a.crevasse) t.kind = "snowBridge";
  }
  const seracs = mine.filter((t) => !hazard.has(idx(t.x, t.y)) && (t.elev || 0) >= G.serac.minLevel && t.kind !== "snowBridge" && clear(t) && valueNoise(`${seed}:glacier:serac`, (rx * 32 + t.x) / G.serac.scale, (ry * 32 + t.y) / G.serac.scale) > G.serac.above)
    .sort((p, q) => (h(`s${p.x},${p.y}`) % 9973) - (h(`s${q.x},${q.y}`) % 9973)).slice(0, G.seracMax);
  for (const t of seracs) { hazard.set(idx(t.x, t.y), { kind: t.kind, elev: t.elev }); Object.assign(t, { kind: "serac", blocked: true, elev: Math.min(MAX_LEVEL, (t.elev || 0) + G.serac.rise) }); }
  const undo = (i) => { const t = map.tiles[i], was = hazard.get(i); if (t.crevasse) { delete t.crevasse; t.kind = "snowBridge"; } else t.kind = was.kind; t.blocked = false; t.elev = was.elev; hazard.delete(i); };
  let lost = true;
  for (let n = 0; n < G.repairs && lost; n++) {
    const now = both(); let target = -1; lost = false;
    for (let i = 0; i < 1024; i++) if (before[i] && !now[i] && !hazard.has(i)) { lost = true; break; }
    if (!lost) break;
    // the shortest run of new hazard from reached ground to lost ground (breadth first, through hazard tiles only)
    const from = new Int16Array(1024).fill(-1), q = []; for (const i of hazard.keys()) { const x = i % 32, y = (i - x) / 32; if (N4.some(([dx, dy]) => now[idx(x + dx, y + dy)] && x + dx >= 0 && x + dx < 32 && y + dy >= 0 && y + dy < 32)) { from[i] = i; q.push(i); } }
    q.sort((p, r) => p - r);
    for (let k = 0; k < q.length && target < 0; k++) { const i = q[k], x = i % 32, y = (i - x) / 32;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue;
        if (before[j] && !now[j] && !hazard.has(j)) { target = i; break; }
        if (hazard.has(j) && from[j] < 0) { from[j] = i; q.push(j); } } }
    if (target < 0) break;
    for (let i = target; ; i = from[i]) { const up = from[i]; undo(i); if (up === i) break; }
  }
  if (lost) { const now = both(); for (let i = 0; i < 1024; i++) if (before[i] && !now[i] && !hazard.has(i)) { for (const j of [...hazard.keys()]) undo(j); break; } }
  const cuts = [...hazard.keys()].filter((i) => map.tiles[i].crevasse).length, towers = [...hazard.keys()].filter((i) => map.tiles[i].kind === "serac");
  if (cuts) map.crevasses = cuts;
  if (towers.length) map.seracs = towers.map((i) => ({ x: i % 32, y: i >> 5 }));
  if ((h("cache") % 1000) / 1000 < G.cache.chance) {
    const seen = both(), top = mine.filter((t) => t.elev >= G.cache.minLevel && t.kind === "firn" && !t.blocked && seen[idx(t.x, t.y)] && t.x >= 2 && t.y >= 2 && t.x <= 29 && t.y <= 29 && !busy.has(idx(t.x, t.y)));
    if (top.length) { const at = top[h("cache-at") % top.length]; map.objects.push({ id: `glacier-cache-${rx}-${ry}`, kind: "chest", name: G.cache.name, x: at.x, y: at.y, state: "closed", actions: ["open"], rewardSource: "chest" }); }
  }
  return touched;
}
// The Lunar Wastes (landscape version 25; the daily world-regions work, Tim 2026-10-29: "find ways to make the map have
// interesting features... beautiful collections of regions... rich and vibrant, as I explore it, without decreasing
// performance"; his list: "a lunar / alien-planet surface"; 2026-11-12: "craters that you could actually go down into... they
// don't have to be huge, but they can be pretty large"). Bare ground in a lunar waste is laid as an airless surface, every
// pattern read from world coordinates so it runs on unbroken over section borders. One fbm field (`height`) sets the ground:
// dark basalt maria (`mareBasalt`, level 0) where it is low, pale `regolith` (level 1) above, the highlands (level 2) above
// `high`. Craters of three sizes (`craters`, oldest and largest first; one a hashed `cell` of world tiles, with `chance`; up to
// about 14 tiles across) are laid in order, a younger crater cutting into an older one. Each is a bowl you can walk down into
// and climb out of: its floor (`craterBowl`, or `shadowIce` on a cold crater's floor, `ice` chance) lies `depth` levels below
// the ground at its centre (never below level 0), its rim (`lunarRim`, `profile.crest` in to `profile.lip` out) always `depth`
// + 1 above the floor, and between them terraces step down one level every `profile.terrace` tiles (narrower in a small crater,
// so its floor keeps `minFloor`); outside the rim the slope steps down a level a terrace until it meets the ground (it only
// raises), a pale ejecta apron out to `apron` of the radius (`ejectaRay`) and, with `peak` chance, one blocked central peak on
// the floor (`craterMount`). The largest throw ejecta rays (`rays` of them, bright `ejectaRay` ground) out to `ray.reach` radii,
// narrowing as they go. Rilles: long winding trenches where `rille.field` noise rises, laid along the half-level line of
// `rille.scale` noise, `rille.half` tiles either side of it (the line's own gradient keeps the width even); where the field
// rises past `deep` a rille is lethal (`abyss`, marked `rille`; the brink guard stops a walk into one, as at every chasm) and
// spanned where `bridge` noise rises by natural rock bridges (`rilleBridge`), else a walkable trench one level down
// (`rilleFloor`). Boulders (`lunarBoulder`, blocked) lie scattered, thicker on the ejecta (at most `boulder.max`). The same
// raster sweeps as Terrace Springs cap every tile at one level above its lowest walkable neighbour (protected ground stays 0),
// so every two walkable neighbours differ by one level at most: every terrace is one jump up and one step down, and a crater
// floor joined to its rim by open ground is always reached both ways. Then nothing may be cut off: every tile the plaza reached
// both ways before the rilles, boulders, peaks and monolith (crater floors included) must still be reached both ways (the real
// rule: climb one, drop any, lethal ground excluded, thin walls counted on new ground); where one is lost, the shortest run of
// new hazard from reached ground to it is turned back (a rille to a natural bridge, a boulder, peak or monolith to ground),
// `repairs` times at most, and if that is not enough every hazard is undone. Nothing lies next to protected ground.
// `monolith.chance` of sections hold a black monolith (`lunarMonolith`, blocked, drawn `rise` levels above its ground; with
// `inCrater` chance down on a deep crater's floor), now and then fallen (`fallen`: `fallenMonolith`, `fallenRise`) at the end
// of a gouge it ploughed (`gouge` tiles of crater floor); `cache.chance` of sections hold a cache the plaza reaches, down on a
// deep crater's floor where there is one (`deepName`), else on a high rim. Hamlet sections keep the colours but stay flat (no
// relief, hazards or cache). Generation only: drawn into the static ground cache; no weather, nothing animated.
export const LUNAR = {
  height: { scale: 26, mare: .45, high: .6 },
  craters: [
    { cell: 40, chance: .8, r: [5.3, 7.2], depth: [3, 4], peak: .7, ice: .5, rays: [5, 9] },
    { cell: 17, chance: .55, r: [3.3, 4.6], depth: [2, 2], peak: .4, ice: .25, rays: null },
    { cell: 8, chance: .4, r: [2.3, 3], depth: [1, 1], peak: 0, ice: 0, rays: null },
  ],
  profile: { terrace: 1, crest: .45, lip: .55, apron: .35, minFloor: .8 },
  ice: .7, // of a cold crater's floor tiles, this share is shadow ice
  ray: { reach: 3.3, width: .75, min: .3 },
  boulder: { chance: .012, apron: .05, max: 14 },
  rille: { scale: 16, half: .85, field: { scale: 40, above: .55 }, deep: .61, bridge: { scale: 3.5, above: .68 } },
  repairs: 48,
  monolith: { chance: .2, rise: 3, fallen: .45, fallenRise: 1, gouge: 4, inCrater: .5 },
  cache: { chance: .3, minLevel: 2, name: "A cache half-buried in the regolith", deepName: "A cache at the bottom of the crater" },
};
const LUNAR_MARGIN = 48; // tiles beyond a section from which craters are gathered: one whose rays or apron reach in (25 tiles at most), and the older craters under its centre (13 more)
const lunarBase = (seed, gx, gy) => { const H = LUNAR.height, h = fbm(`${seed}:lunar:height`, gx / H.scale, gy / H.scale); return h < H.mare ? 0 : h < H.high ? 1 : 2; };
// One crater's effect at a global tile (the tile's middle): its level and kind, unchanged where it does not reach. Inside the
// crest the bowl steps down one level every `tw` tiles (a terrace) to the floor (`rf` tiles round the centre); the crest is the
// rim; outside it the outer slope steps down one level a `profile.terrace` tiles until it meets the ground (it only raises).
function craterOn(c, px, py, at) {
  const dx = px - c.x, dy = py - c.y; if (Math.abs(dx) > c.reach || Math.abs(dy) > c.reach) return;
  const P = LUNAR.profile, d = Math.hypot(dx, dy);
  if (d < c.r - P.crest) {
    const step = Math.max(0, Math.ceil((d - c.rf) / c.tw)), floor = step === 0, ix = Math.floor(px), iy = Math.floor(py);
    at.level = Math.min(c.rim - 1, c.floor + step); at.floor = floor ? c.depth : 0; at.apron = false;
    at.kind = floor && c.ice && ((Math.imul(ix, 73856093) ^ Math.imul(iy, 19349663) ^ c.iceKey) >>> 0) % 1000 < LUNAR.ice * 1000 ? "shadowIce" : "craterBowl";
    at.peak = floor && c.peak && Math.floor(c.x) === ix && Math.floor(c.y) === iy;
  } else if (d <= c.r + P.lip) { at.level = c.rim; at.kind = "lunarRim"; at.peak = false; at.floor = 0; at.apron = false; }
  else {
    const out = c.rim - Math.ceil((d - c.r - P.lip) / P.terrace); if (out > at.level) { at.level = out; at.kind = "ejectaRay"; at.apron = true; at.peak = false; at.floor = 0; }
    if (d <= c.r * (1 + P.apron)) { at.kind = "ejectaRay"; at.apron = true; at.peak = false; at.floor = 0; }
    else if (c.rays && d <= c.r * LUNAR.ray.reach) {
      const R = LUNAR.ray, w = R.width * (1 - (d - c.r) / (c.r * (R.reach - 1))) + R.min, th = Math.atan2(dy, dx);
      for (const a of c.rays) { let q = Math.abs(th - a) % (2 * Math.PI); if (q > Math.PI) q = 2 * Math.PI - q; if (q < Math.PI / 2 && d * Math.sin(q) < w) { at.kind = "ejectaRay"; at.peak = false; at.floor = 0; break; } }
    }
  }
}
// The craters that reach a section, oldest first (largest scale first, then by cell), each with its levels from the ground at
// its centre as the older craters left it: the floor `depth` levels below that ground (never below level 0), the rim always
// `depth` + 1 above the floor (MAX_LEVEL at most), so the descent from the rim is the table's whatever the ground. Pure: the
// same crater has the same numbers from every section.
export function lunarCraters(seed, rx, ry) {
  const L = LUNAR, P = L.profile, all = [], x0 = rx * 32 - LUNAR_MARGIN, y0 = ry * 32 - LUNAR_MARGIN, x1 = rx * 32 + 32 + LUNAR_MARGIN, y1 = ry * 32 + 32 + LUNAR_MARGIN;
  L.craters.forEach((S, k) => {
    for (let cy = Math.floor(y0 / S.cell); cy <= Math.floor(y1 / S.cell); cy++) for (let cx = Math.floor(x0 / S.cell); cx <= Math.floor(x1 / S.cell); cx++) {
      const h = (n) => (hashSeed(`${seed}:lunar:crater:v1:${k}:${cx}:${cy}:${n}`) % 10007) / 10007; if (h("on") >= S.chance) continue;
      const r = S.r[0] + h("r") * (S.r[1] - S.r[0]), nr = S.rays ? S.rays[0] + Math.floor(h("n") * (S.rays[1] - S.rays[0] + 1)) : 0, spin = h("spin") * 2 * Math.PI;
      const depth = S.depth[0] + Math.min(S.depth[1] - S.depth[0], Math.floor(h("depth") * (S.depth[1] - S.depth[0] + 1))), tw = Math.min(P.terrace, (r - P.crest - P.minFloor) / depth);
      all.push({ k, x: (cx + h("x")) * S.cell, y: (cy + h("y")) * S.cell, r, depth, tw, rf: r - P.crest - depth * tw, peak: h("peak") < S.peak, ice: h("ice") < S.ice, iceKey: hashSeed(`${seed}:lunar:ice:${k}:${cx}:${cy}`),
        reach: Math.ceil(Math.max(r * (S.rays ? L.ray.reach : 1 + P.apron), r + P.lip + (depth + 1) * P.terrace)) + 1,
        rays: nr ? Array.from({ length: nr }, (_, i) => spin + (i + (h(`ray${i}`) - .5) * .7) / nr * 2 * Math.PI) : null });
    }
  });
  for (let i = 0; i < all.length; i++) { const c = all[i], at = { level: lunarBase(seed, Math.floor(c.x), Math.floor(c.y)), kind: "", peak: false, floor: 0, apron: false };
    for (let j = 0; j < i; j++) craterOn(all[j], c.x, c.y, at);
    c.base = at.level; c.floor = Math.max(0, at.level - c.depth); c.rim = Math.min(MAX_LEVEL, c.floor + c.depth + 1); }
  return all.filter((c) => c.x + c.reach >= rx * 32 - 1 && c.x - c.reach <= rx * 32 + 33 && c.y + c.reach >= ry * 32 - 1 && c.y - c.reach <= ry * 32 + 33); // a tile beyond each edge too, so neighbours read their shared edge alike
}
// The surface at a global tile: its natural level (before the sweeps), kind, and whether a rille (1: a trench, 2: lethal), a
// natural bridge over it, a central peak or a boulder lies there. Pure; a few noise reads.
export function lunarAt(seed, craters, gx, gy, boulderKey = hashSeed(`${seed}:lunar:boulder`)) {
  const L = LUNAR, R = L.rille, base = lunarBase(seed, gx, gy), at = { level: base, kind: base === 0 ? "mareBasalt" : "regolith", peak: false, apron: false, floor: 0, rille: 0, bridge: false, boulder: false };
  for (const c of craters) craterOn(c, gx + .5, gy + .5, at);
  const f = valueNoise(`${seed}:lunar:rille-field`, gx / R.field.scale, gy / R.field.scale);
  if (f > R.field.above) {
    const key = `${seed}:lunar:rille`, u = valueNoise(key, gx / R.scale, gy / R.scale) - .5, ux = valueNoise(key, (gx + 1) / R.scale, gy / R.scale) - valueNoise(key, (gx - 1) / R.scale, gy / R.scale), uy = valueNoise(key, gx / R.scale, (gy + 1) / R.scale) - valueNoise(key, gx / R.scale, (gy - 1) / R.scale);
    if (Math.abs(u) < R.half * Math.hypot(ux, uy) / 2) { at.rille = f > R.deep ? 2 : 1; at.peak = false; at.floor = 0; at.kind = "rilleFloor"; at.level = Math.max(0, at.level - 1); at.bridge = at.rille === 2 && valueNoise(`${seed}:lunar:bridge`, gx / R.bridge.scale, gy / R.bridge.scale) > R.bridge.above; }
  }
  if (!at.rille && !at.peak) at.boulder = ((Math.imul(gx, 73856093) ^ Math.imul(gy, 19349663) ^ boulderKey) >>> 0) % 10007 / 10007 < (at.apron ? L.boulder.apron : L.boulder.chance);
  return at;
}
function applyLunar(map, seed, rx, ry, mask, hamlet, walls = false) {
  const L = LUNAR, lv = new Int8Array(1024).fill(-1), deep = new Int8Array(1024), natural = [], mine = [], boulderKey = hashSeed(`${seed}:lunar:boulder`); let touched = 0, craters = null; // lv: each lunar tile's level (-1: not one); deep: the depth of the crater whose floor it is
  for (const t of map.tiles) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y; if (regionTile(seed, gx, gy, 25).type !== "regolith") continue;
    craters ||= lunarCraters(seed, rx, ry);
    const i = idx(t.x, t.y), a = lunarAt(seed, craters, gx, gy, boulderKey);
    Object.assign(t, { kind: a.kind, landscape: "regolith", elev: 0, detail: terraceDetail(gx, gy) }); touched++;
    lv[i] = hamlet || mask[i] ? 0 : a.level; deep[i] = a.floor;
    if (!mask[i]) { mine.push(t); natural.push(a); }
  }
  if (!touched) return 0;
  map.lunar = true;
  for (let pass = 0, changed = true; changed && pass < 8; pass++) { changed = false; // every step is one level (as applyTerraces)
    for (let k = 0; k < 2048; k++) { const i = k < 1024 ? k : 2047 - k; if (lv[i] <= 0) continue; const x = i % 32, y = (i - x) / 32; let lo = 99;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const j = idx(nx, ny), n = map.tiles[j], e = lv[j] >= 0 ? lv[j] : !n.blocked && !LETHAL_KINDS.has(n.kind) ? n.elev || 0 : 99; if (e < lo) lo = e; }
      if (lv[i] > lo + 1) { lv[i] = lo + 1; changed = true; } } }
  for (let i = 0; i < 1024; i++) if (lv[i] >= 0) map.tiles[i].elev = lv[i];
  if (hamlet || !mine.length) return touched;
  // The hazards: deep rilles (lethal), boulders, central peaks and a monolith (blocked), never on or beside protected ground, an
  // object or a spawn.
  const start = { x: 16, y: 16 }, both = () => { const go = reachableFrom(map, 32, 32, start, walls), back = canReturnTo(map, 32, 32, start, walls); for (let i = 0; i < 1024; i++) go[i] &= back[i]; return go; };
  const busy = new Set([...(map.objects || []), ...(map.enemySpawns || [])].map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const clear = (t) => !busy.has(idx(t.x, t.y)) && t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31 && N4.every(([dx, dy]) => !mask[idx(t.x + dx, t.y + dy)] && !map.tiles[idx(t.x + dx, t.y + dy)].structure && !map.tiles[idx(t.x + dx, t.y + dy)].buildingId);
  const before = both(), hazard = new Map(); // tile index -> what it was
  const h = (k) => hashSeed(`${seed}:lunar:v1:${rx}:${ry}:${k}`), block = (t, kind, rise = 0) => { hazard.set(idx(t.x, t.y), { kind: t.kind, elev: t.elev }); Object.assign(t, { kind, blocked: true, elev: Math.min(MAX_LEVEL, (t.elev || 0) + rise) }); };
  const stones = [];
  for (let k = 0; k < mine.length; k++) {
    const t = mine[k], a = natural[k], i = idx(t.x, t.y); if (!clear(t)) continue;
    if (a.rille === 2 && !a.bridge) { hazard.set(i, { kind: t.kind, elev: t.elev }); Object.assign(t, { kind: "abyss", rille: true, elev: 0 }); } // a deep trench: drawn at the foot of the ground either side
    else if (a.rille === 2) t.kind = "rilleBridge";
    else if (a.peak) block(t, "craterMount", 1);
    else if (a.boulder) stones.push(t);
  }
  for (const t of stones.sort((p, q) => (h(`b${p.x},${p.y}`) % 9973) - (h(`b${q.x},${q.y}`) % 9973)).slice(0, L.boulder.max)) block(t, "lunarBoulder");
  let monolith = null; const deepFloor = (t) => deep[idx(t.x, t.y)] >= 2 && (t.kind === "craterBowl" || t.kind === "shadowIce") && !t.rille;
  if ((h("monolith") % 1000) / 1000 < L.monolith.chance) {
    const open = (t) => !hazard.has(idx(t.x, t.y)) && !t.blocked && t.x >= 4 && t.y >= 4 && t.x <= 27 && t.y <= 27 && clear(t), pit = mine.filter((t) => open(t) && deepFloor(t)); // now and then down on a deep crater's floor
    const spots = pit.length && (h("monolith-pit") % 1000) / 1000 < L.monolith.inCrater ? pit : mine.filter((t) => open(t) && (t.kind === "regolith" || t.kind === "mareBasalt" || t.kind === "ejectaRay"));
    if (spots.length) {
      const t = spots[h("monolith-at") % spots.length], fallen = (h("monolith-fallen") % 1000) / 1000 < L.monolith.fallen; block(t, fallen ? "fallenMonolith" : "lunarMonolith", fallen ? L.monolith.fallenRise : L.monolith.rise); monolith = { x: t.x, y: t.y, fallen };
      if (fallen) { const [dx, dy] = N4[h("monolith-way") % 4]; for (let s = 1; s <= L.monolith.gouge; s++) { const g = map.tiles[idx(t.x + dx * s, t.y + dy * s)]; if (g?.landscape === "regolith" && !g.blocked && !g.rille && g.kind !== "rilleBridge") g.kind = "craterBowl"; } } // the furrow it ploughed (its ground only: no level changes)
    }
  }
  const undo = (i) => { const t = map.tiles[i], was = hazard.get(i); if (t.rille) { delete t.rille; t.kind = "rilleBridge"; } else t.kind = was.kind; t.blocked = false; t.elev = was.elev; hazard.delete(i); };
  let lost = true;
  for (let n = 0; n < L.repairs && lost; n++) {
    const now = both(); let target = -1; lost = false;
    for (let i = 0; i < 1024; i++) if (before[i] && !now[i] && !hazard.has(i)) { lost = true; break; }
    if (!lost) break;
    // the shortest run of new hazard from reached ground to lost ground (breadth first, through hazard tiles only)
    const from = new Int16Array(1024).fill(-1), q = []; for (const i of hazard.keys()) { const x = i % 32, y = (i - x) / 32; if (N4.some(([dx, dy]) => x + dx >= 0 && x + dx < 32 && y + dy >= 0 && y + dy < 32 && now[idx(x + dx, y + dy)])) { from[i] = i; q.push(i); } }
    q.sort((p, r) => p - r);
    for (let k = 0; k < q.length && target < 0; k++) { const i = q[k], x = i % 32, y = (i - x) / 32;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue;
        if (before[j] && !now[j] && !hazard.has(j)) { target = i; break; }
        if (hazard.has(j) && from[j] < 0) { from[j] = i; q.push(j); } } }
    if (target < 0) break;
    for (let i = target; ; i = from[i]) { const up = from[i]; undo(i); if (up === i) break; }
  }
  if (lost) { const now = both(); for (let i = 0; i < 1024; i++) if (before[i] && !now[i] && !hazard.has(i)) { for (const j of [...hazard.keys()]) undo(j); break; } }
  const cuts = [...hazard.keys()].filter((i) => map.tiles[i].rille).length, kinds = (k) => [...hazard.keys()].filter((i) => map.tiles[i].kind === k).map((i) => ({ x: i % 32, y: i >> 5 }));
  if (cuts) map.rilles = cuts;
  const peaks = kinds("craterMount"), rocks = kinds("lunarBoulder"); if (peaks.length) map.craterPeaks = peaks; if (rocks.length) map.boulders = rocks.length;
  if (monolith && map.tiles[idx(monolith.x, monolith.y)].blocked) map.monolith = monolith;
  if ((h("cache") % 1000) / 1000 < L.cache.chance) {
    const seen = both(), ok = (t) => !t.blocked && seen[idx(t.x, t.y)] && t.x >= 2 && t.y >= 2 && t.x <= 29 && t.y <= 29 && !busy.has(idx(t.x, t.y)); // first worth the descent: down on a deep crater's floor; else up on a high rim
    const pit = mine.filter((t) => ok(t) && deepFloor(t)), top = pit.length ? pit : mine.filter((t) => ok(t) && t.elev >= L.cache.minLevel && t.kind === "lunarRim");
    if (top.length) { const at = top[h("cache-at") % top.length]; map.objects.push({ id: `lunar-cache-${rx}-${ry}`, kind: "chest", name: pit.length ? L.cache.deepName : L.cache.name, x: at.x, y: at.y, state: "closed", actions: ["open"], rewardSource: "chest", ...(pit.length ? { craterFloor: true } : {}) }); }
  }
  return touched;
}
// The Marrowworks (landscape version 26; the daily world-regions work, Tim 2026-10-29: "find ways to make the map have interesting
// features... beautiful collections of regions... rich and vibrant... without decreasing performance"; his list: a
// biomechanical region, made our own: no artist's work is copied). Bare ground in a marrowworks is laid as a buried
// engine grown of bone and plate, every pattern read from world coordinates so it runs on unbroken over section borders. Each region
// has one bearing (`flowTurns`); along it run vertebral causeways (`vertebraWay`, `spine.half` tiles either side of a line that
// sways by `spine.sway` over `spine.scale`), one every `spine.period` tiles across, raised `spine.level` levels with a shoulder one
// lower either side. Ribs branch from each causeway out to `rib.reach` tiles, swept back in chevrons (`rib.bend`) and staggered
// side to side, one every `rib.period` tiles: a bone crest (`ribCrest`, `rib.crest` tiles either side of the rib's line) at the
// rib's height (`rib.height`: a world fbm, lower toward the tip by `rib.taper`) whose flanks step down a level a tile in dark plate
// (`marrowPlate`) to the gutters between ribs (`marrowGutter`, level 0); `rib.gap` noise breaks ribs into passes. The tip of a rib
// that still stands rises as a bone tusk (`ribTusk`, blocked, drawn `tusk.rise` levels up; at most `tusk.max`). Down the middle of a
// gutter, where `sump.field` rises, an open sump drops into the machine (lethal `abyss`, marked `sump`; the brink guard stops a walk
// into one, as at every chasm), crossed where `sump.bridge` noise rises by sinew bridges (`sinewBridge`); elsewhere in the gutters
// and on the plate, glowing ichor pools you can wade (`ichorPool`). Between one rib field and the next lies open plate, a
// segmented conduit along its middle (`marrowConduit`, blocked, broken where `conduit.gap` rises) and a few vents (`marrowVent`,
// blocked, `vent.chance` a plate tile, `vent.max` a section). The same raster sweeps as Terrace Springs cap every tile at one level
// above its lowest walkable neighbour (protected ground stays 0), so every step is one jump up and one step down. Then nothing may
// be cut off: every tile the plaza reached both ways before the hazards must still be reached both ways (the real rule: climb one,
// drop any, lethal ground excluded, thin walls counted on new ground); where one is lost, the shortest run of new hazard from
// reached ground to it is turned back (a sump to a sinew bridge, anything else to its ground), `repairs` times at most, and if that
// is not enough every hazard is undone. Nothing lies next to protected ground. `ribcage.chance` of sections try for a ribcage (about
// two in three find room): ground `ribcage.r` tiles round laid low before the sweeps (the engine steps down to it), a ring of tusks
// on every other tile with one eighth left open as a door, round a bone floor with a cache at its heart (`cache.heartName`); else
// `cache.chance` of sections hold one on a rib crest at `cache.minLevel` or higher (`cache.name`). Hamlet sections keep the colours
// but stay flat (no relief, hazards or cache). Generation only: drawn into the static ground cache; no weather, nothing animated.
export const MARROW = {
  flowTurns: 8,
  spine: { period: 44, scale: 34, sway: 6, half: 1.2, level: 2, shoulder: 1.6 },
  rib: { period: 8, bend: .5, crest: .7, reach: 15, taper: 3.5, height: { scale: 24, levels: [1, 3] }, gap: { scale: 4.5, above: .64 } },
  sump: { half: .95, field: { scale: 28, above: .5 }, bridge: { scale: 3.2, above: .6 } },
  ichor: { scale: 3.6, gutter: .73, plate: .81 },
  conduit: { band: .55, gap: { scale: 3.4, above: .58 } },
  vent: { chance: .012, max: 6 },
  tusk: { rise: 2, max: 14 },
  ribcage: { chance: .3, r: [2.6, 3.6], rise: 2, tries: 160, whole: .7 },
  repairs: 48,
  cache: { chance: .3, minLevel: 2, name: "A cache on the rib", heartName: "A cache in the ribcage's heart" },
};
const marrowFlows = new Map();
export function marrowFlow(seed, id) {
  const key = `${seed}:${id}`; let f = marrowFlows.get(key); if (f) return f;
  const a = (hashSeed(`${seed}:marrow:v1:${id}:flow`) % MARROW.flowTurns) / MARROW.flowTurns * Math.PI; f = { ux: Math.cos(a), uy: Math.sin(a) };
  if (marrowFlows.size >= 1024) marrowFlows.clear(); marrowFlows.set(key, f); return f;
}
// The engine at a global tile (its middle) for a region's bearing `f`: its natural level (before the sweeps), kind, and whether a
// sump (and a sinew bridge over it), a conduit or a rib tip lies there. Pure; a few noise reads.
export function marrowAt(seed, f, gx, gy) {
  const M = MARROW, S = M.spine, R = M.rib, px = gx + .5, py = gy + .5, u = px * f.ux + py * f.uy, v = -px * f.uy + py * f.ux;
  const w = v - (valueNoise(`${seed}:marrow:sway`, u / S.scale, .5) - .5) * 2 * S.sway, k = Math.round(w / S.period), dv = w - k * S.period, a = Math.abs(dv);
  const at = { level: 0, kind: "marrowPlate", sump: false, bridge: false, conduit: false, tip: false, gutter: false, rib: false };
  if (a <= S.half) { at.level = S.level; at.kind = "vertebraWay"; return at; }
  if (a <= S.half + S.shoulder) at.level = S.level - 1;
  if (a <= R.reach) {
    const rc = u + R.bend * a + (dv < 0 ? R.period / 2 : 0), n = Math.floor(rc / R.period), d = Math.abs(rc - (n + .5) * R.period); // d: tiles from the rib's line
    const open = valueNoise(`${seed}:marrow:gap`, a / R.gap.scale, n * 1.7 + (dv < 0 ? 31 : 0) + k * 13) > R.gap.above;
    const H = R.height, top = H.levels[0] + Math.min(H.levels[1] - H.levels[0], Math.floor(fbm(`${seed}:marrow:height`, gx / H.scale, gy / H.scale) * (H.levels[1] - H.levels[0] + 1))) - (a > R.reach - R.taper ? 1 : 0);
    const lvl = open ? 0 : Math.max(0, top - Math.max(0, Math.ceil(d - R.crest)));
    if (lvl > at.level) at.level = lvl;
    if (!open && d <= R.crest && top > 0) { at.kind = "ribCrest"; at.rib = true; at.tip = a > R.reach - 1.2; }
    else if (at.level === 0) { at.kind = "marrowGutter"; at.gutter = true;
      if (a > S.half + S.shoulder + 1 && d >= R.period / 2 - M.sump.half && valueNoise(`${seed}:marrow:sump`, gx / M.sump.field.scale, gy / M.sump.field.scale) > M.sump.field.above) {
        at.sump = true; at.bridge = valueNoise(`${seed}:marrow:bridge`, gx / M.sump.bridge.scale, gy / M.sump.bridge.scale) > M.sump.bridge.above; } }
  } else if (Math.abs(a - S.period / 2) < M.conduit.band && valueNoise(`${seed}:marrow:conduit`, u / M.conduit.gap.scale, k * 7.3) <= M.conduit.gap.above) at.conduit = true;
  if (!at.sump && !at.conduit && at.level === 0 && valueNoise(`${seed}:marrow:ichor`, gx / M.ichor.scale, gy / M.ichor.scale) > (at.gutter ? M.ichor.gutter : M.ichor.plate)) at.kind = "ichorPool";
  return at;
}
function applyMarrow(map, seed, rx, ry, mask, hamlet, walls = false) {
  const M = MARROW, lv = new Int8Array(1024).fill(-1), natural = [], mine = []; let touched = 0; // lv: each marrow tile's level (-1: not one)
  for (const t of map.tiles) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y, r = regionTile(seed, gx, gy, 26); if (r.type !== REGIONS_V26.to) continue;
    const i = idx(t.x, t.y), a = marrowAt(seed, marrowFlow(seed, r.id), gx, gy);
    Object.assign(t, { kind: a.kind, landscape: "marrow", elev: 0, detail: terraceDetail(gx, gy) }); touched++;
    lv[i] = hamlet || mask[i] ? 0 : a.level;
    if (!mask[i]) { mine.push(t); natural.push(a); }
  }
  if (!touched) return 0;
  map.marrow = true;
  // a ribcage: chosen before the sweeps, so its floor is laid low (level 0) and the engine round it steps down to it one level at a
  // time. Its heart and `ribcage.whole` of its ring are the marrowworks' own ground with no object or spawn on them and no protected
  // ground beside them (a tusk stands only on such a tile); whatever else lies within a tile of the ring that is its own ground is
  // laid low too (the rest is protected, at level 0 already).
  const h = (k) => hashSeed(`${seed}:marrow:v1:${rx}:${ry}:${k}`), order = (key) => (p, q) => (h(`${key}${p.x},${p.y}`) % 9973) - (h(`${key}${q.x},${q.y}`) % 9973);
  const busy = new Set([...(map.objects || []), ...(map.enemySpawns || [])].map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const R = M.ribcage, r = R.r[0] + (h("ribcage-r") % 1000) / 1000 * (R.r[1] - R.r[0]), span = Math.ceil(r) + 1; let cage = null;
  if (!hamlet && mine.length && (h("ribcage") % 1000) / 1000 < R.chance) {
    const at = new Int16Array(1024).fill(-1); mine.forEach((t, k) => { at[idx(t.x, t.y)] = k; });
    const spots = mine.filter((t) => t.x - span >= 1 && t.y - span >= 1 && t.x + span <= 30 && t.y + span <= 30).sort(order("c"));
    const fit = (x, y) => { const i = idx(x, y); return at[i] >= 0 && !busy.has(i) && !N4.some(([dx, dy]) => mask[idx(x + dx, y + dy)]); };
    for (let n = 0; n < Math.min(R.tries, spots.length) && !cage; n++) { const c = spots[n]; if (!fit(c.x, c.y)) continue; let ring = 0, good = 0;
      for (let y = c.y - span; y <= c.y + span; y++) for (let x = c.x - span; x <= c.x + span; x++) if (Math.abs(Math.hypot(x - c.x, y - c.y) - r) <= .5) { ring++; if (fit(x, y)) good++; }
      if (good >= ring * R.whole) cage = { x: c.x, y: c.y, r }; }
    if (cage) for (let y = cage.y - span; y <= cage.y + span; y++) for (let x = cage.x - span; x <= cage.x + span; x++) { const d = Math.hypot(x - cage.x, y - cage.y), i = idx(x, y); if (d > r + 1) continue;
      const k = at[i]; if (k < 0) continue; lv[i] = 0; natural[k] = { level: 0, kind: "marrowPlate", sump: false, bridge: false, conduit: false, tip: false, gutter: false, rib: false }; map.tiles[i].kind = d <= r + .5 ? "vertebraWay" : "marrowPlate"; }
  }
  for (let pass = 0, changed = true; changed && pass < 8; pass++) { changed = false; // every step is one level (as applyTerraces)
    for (let k = 0; k < 2048; k++) { const i = k < 1024 ? k : 2047 - k; if (lv[i] <= 0) continue; const x = i % 32, y = (i - x) / 32; let lo = 99;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const j = idx(nx, ny), n = map.tiles[j], e = lv[j] >= 0 ? lv[j] : !n.blocked && !LETHAL_KINDS.has(n.kind) ? n.elev || 0 : 99; if (e < lo) lo = e; }
      if (lv[i] > lo + 1) { lv[i] = lo + 1; changed = true; } } }
  for (let i = 0; i < 1024; i++) if (lv[i] >= 0) { const t = map.tiles[i]; t.elev = lv[i]; if (t.kind === "ichorPool" && lv[i] > 0) t.kind = "marrowPlate"; if (t.kind === "ribCrest" && lv[i] === 0) t.kind = "marrowGutter"; } // a pool only on the low ground, a crest only raised
  if (hamlet || !mine.length) return touched;
  // The hazards: sumps (lethal), tusks, conduits, vents and a ribcage (blocked), never on or beside protected ground, an object or a spawn.
  const start = { x: 16, y: 16 }, both = () => { const go = reachableFrom(map, 32, 32, start, walls), back = canReturnTo(map, 32, 32, start, walls); for (let i = 0; i < 1024; i++) go[i] &= back[i]; return go; };
  const clear = (t) => !busy.has(idx(t.x, t.y)) && t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31 && N4.every(([dx, dy]) => !mask[idx(t.x + dx, t.y + dy)] && !map.tiles[idx(t.x + dx, t.y + dy)].structure && !map.tiles[idx(t.x + dx, t.y + dy)].buildingId);
  const before = both(), hazard = new Map(); // tile index -> what it was
  const block = (t, kind, rise = 0) => { hazard.set(idx(t.x, t.y), { kind: t.kind, elev: t.elev }); Object.assign(t, { kind, blocked: true, elev: Math.min(MAX_LEVEL, (t.elev || 0) + rise) }); };
  const caged = (t) => cage && Math.hypot(t.x - cage.x, t.y - cage.y) <= cage.r + 1.5;
  const tips = [], plate = [];
  for (let k = 0; k < mine.length; k++) {
    const t = mine[k], a = natural[k], i = idx(t.x, t.y); if (!clear(t) || caged(t)) continue;
    if (a.sump && (t.elev || 0) === 0 && t.kind !== "ichorPool") { if (a.bridge) t.kind = "sinewBridge"; else { hazard.set(i, { kind: t.kind, elev: t.elev }); Object.assign(t, { kind: "abyss", sump: true, elev: 0 }); } }
    else if (a.conduit && (t.elev || 0) === 0) block(t, "marrowConduit");
    else if (a.tip && t.kind === "ribCrest") tips.push(t);
    else if (t.kind === "marrowPlate" && (t.elev || 0) === 0) plate.push(t);
  }
  for (const t of tips.sort(order("t")).slice(0, M.tusk.max)) block(t, "ribTusk", M.tusk.rise);
  if (cage) { const door = h("ribcage-door") % 8, ring = [];
    for (let y = cage.y - span; y <= cage.y + span; y++) for (let x = cage.x - span; x <= cage.x + span; x++) if (Math.abs(Math.hypot(x - cage.x, y - cage.y) - r) <= .5) ring.push(map.tiles[idx(x, y)]);
    ring.sort((p, q) => Math.atan2(p.y - cage.y, p.x - cage.x) - Math.atan2(q.y - cage.y, q.x - cage.x));
    ring.forEach((t, n) => { const sector = Math.floor(((Math.atan2(t.y - cage.y, t.x - cage.x) + Math.PI) / (2 * Math.PI)) * 8) % 8; if (n % 2 === 0 && sector !== door && t.landscape === "marrow" && !t.blocked && !busy.has(idx(t.x, t.y)) && !N4.some(([dx, dy]) => mask[idx(t.x + dx, t.y + dy)])) block(t, "ribTusk", R.rise); else if (t.landscape === "marrow" && !t.blocked && !t.sump) t.kind = "vertebraWay"; }); }
  const vents = plate.filter((t) => !t.blocked && t.kind === "marrowPlate" && ((h(`v${t.x},${t.y}`) % 10007) / 10007) < M.vent.chance);
  for (const t of vents.sort(order("v")).slice(0, M.vent.max)) block(t, "marrowVent");
  const undo = (i) => { const t = map.tiles[i], was = hazard.get(i); if (t.sump) { delete t.sump; t.kind = "sinewBridge"; } else t.kind = was.kind; t.blocked = false; t.elev = was.elev; hazard.delete(i); };
  let lost = true;
  for (let n = 0; n < M.repairs && lost; n++) {
    const now = both(); let target = -1; lost = false;
    for (let i = 0; i < 1024; i++) if (before[i] && !now[i] && !hazard.has(i)) { lost = true; break; }
    if (!lost) break;
    // the shortest run of new hazard from reached ground to lost ground (breadth first, through hazard tiles only)
    const from = new Int16Array(1024).fill(-1), q = []; for (const i of hazard.keys()) { const x = i % 32, y = (i - x) / 32; if (N4.some(([dx, dy]) => x + dx >= 0 && x + dx < 32 && y + dy >= 0 && y + dy < 32 && now[idx(x + dx, y + dy)])) { from[i] = i; q.push(i); } }
    q.sort((p, r) => p - r);
    for (let k = 0; k < q.length && target < 0; k++) { const i = q[k], x = i % 32, y = (i - x) / 32;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue;
        if (before[j] && !now[j] && !hazard.has(j)) { target = i; break; }
        if (hazard.has(j) && from[j] < 0) { from[j] = i; q.push(j); } } }
    if (target < 0) break;
    for (let i = target; ; i = from[i]) { const up = from[i]; undo(i); if (up === i) break; }
  }
  if (lost) { const now = both(); for (let i = 0; i < 1024; i++) if (before[i] && !now[i] && !hazard.has(i)) { for (const j of [...hazard.keys()]) undo(j); break; } }
  const kinds = (k) => [...hazard.keys()].filter((i) => map.tiles[i].kind === k).length, sumps = [...hazard.keys()].filter((i) => map.tiles[i].sump).length;
  if (sumps) map.sumps = sumps; if (kinds("ribTusk")) map.tusks = kinds("ribTusk"); if (kinds("marrowConduit")) map.conduits = kinds("marrowConduit");
  const seen = both(), ok = (t) => !t.blocked && seen[idx(t.x, t.y)] && t.x >= 2 && t.y >= 2 && t.x <= 29 && t.y <= 29 && !busy.has(idx(t.x, t.y));
  if (cage) { const heart = map.tiles[idx(cage.x, cage.y)]; map.ribcage = { x: cage.x, y: cage.y, r: Math.round(cage.r * 100) / 100 };
    if (ok(heart)) map.objects.push({ id: `marrow-cache-${rx}-${ry}`, kind: "chest", name: M.cache.heartName, x: cage.x, y: cage.y, state: "closed", actions: ["open"], rewardSource: "chest", ribcage: true }); }
  else if ((h("cache") % 1000) / 1000 < M.cache.chance) {
    const top = mine.filter((t) => ok(t) && t.kind === "ribCrest" && (t.elev || 0) >= M.cache.minLevel);
    if (top.length) { const at = top[h("cache-at") % top.length]; map.objects.push({ id: `marrow-cache-${rx}-${ry}`, kind: "chest", name: M.cache.name, x: at.x, y: at.y, state: "closed", actions: ["open"], rewardSource: "chest" }); }
  }
  return touched;
}
// The Magma Rivers (landscape version 27; the daily world-regions work, Tim 2026-10-29: "find ways to make the map have interesting
// features... beautiful collections of regions"; his list: "a severe volcanic region"). Bare ground in magma rivers is laid as a
// land where the fire still runs. Each region has a bearing (`flowTurns` of a half turn, from its id); across it, every
// `river.period` tiles (swaying with noise along the flow), a channel of lava runs (`lava`, lethal, `magma: "river"`), `river.half`
// tiles either side of its line and up to `wide.add` more where noise widens it. Raised levees of scoria (`scoriaLevee`, level 1)
// line both banks, `river.levee` tiles wide, as real lava channels build their own. Where a noise along the channel rises the melt
// has crusted over (`crustBridge`, walkable, level 0): a natural bridge. Between the channels lies black cinder ground
// (`cinderPlain`), with ropy pahoehoe sheets (`pahoehoe`) and drifts of grey ash (`ashDrift`) where their own noises rise. One
// world field: neighbouring sections in the same region agree at their shared edge.
// Each section may raise cinder cones (up to `cone.chance.length`, each with its own chance): a mound `cone.r` tiles across, one
// level higher every tile toward its crest (`cinderCone`) up to `cone.levels`, the ring round its crater a walkable rim (`coneRim`), round a
// crater of lava (`magma: "crater"`) `cone.crater` tiles across (the levels spread evenly from foot to crater); it stands only where all its ground is the region's own, clear
// of protected ground and things; a channel it stands on starts at its foot, as if the cone poured it. A few fumaroles (`fumaroleVent`, blocked) breathe on the cinder ground, at most
// `fumarole.max`, each ringed with yellow sulphur (`sulfurCrust`). Now and then (`cache.chance`) a cache stands on a rim.
// Every step is one level (as applyTerraces); then, as the Marrowworks do, lava and vents are laid and any run of them that would
// cut ground off from the plaza (both ways, by the real movement rules) turns back to crust or ground, so every exit, cache and
// rim stays joined. The plaza, the exit causeways and the border stay level 0 and crusted, and a hamlet keeps the colours but no
// heights or hazards. Balance in this table and REGIONS_V27. Generation only: the lava is drawn once into the ground cache.
export const MAGMA = {
  flowTurns: 8,
  river: { period: 21, scale: 26, sway: 5, half: .8, wide: { scale: 14, add: .9 }, levee: 1.4 },
  crust: { scale: 5.5, above: .7 },
  rope: { scale: 4.2, above: .64 }, ash: { scale: 6.5, above: .72 },
  cone: { chance: [.55, .3], r: [2.7, 3.9], crater: 1.15, levels: 3, tries: 140 },
  fumarole: { chance: .025, max: 5 },
  repairs: 48,
  cache: { chance: .35, name: "A cache on the cone's rim" },
};
const magmaFlows = new Map();
export function magmaFlow(seed, id) {
  const key = `${seed}:${id}`; let f = magmaFlows.get(key); if (f) return f;
  const a = (hashSeed(`${seed}:magma:v1:${id}:flow`) % MAGMA.flowTurns) / MAGMA.flowTurns * Math.PI; f = { ux: Math.cos(a), uy: Math.sin(a) };
  if (magmaFlows.size >= 1024) magmaFlows.clear(); magmaFlows.set(key, f); return f;
}
// The natural ground at a world tile: its kind and level, whether a channel runs there and whether its melt has crusted over.
export function magmaAt(seed, f, gx, gy) {
  const M = MAGMA, R = M.river, px = gx + .5, py = gy + .5, u = px * f.ux + py * f.uy, v = -px * f.uy + py * f.ux;
  const w = v - (valueNoise(`${seed}:magma:sway`, u / R.scale, .5) - .5) * 2 * R.sway, k = Math.round(w / R.period), a = Math.abs(w - k * R.period);
  const half = R.half + valueNoise(`${seed}:magma:wide`, u / R.wide.scale, k * 3.1) * R.wide.add, at = { level: 0, kind: "cinderPlain", river: false, crust: false };
  if (a <= half) { at.river = true; at.crust = valueNoise(`${seed}:magma:crust`, u / M.crust.scale, k * 7.3) > M.crust.above; at.kind = "crustBridge"; return at; }
  if (a <= half + R.levee) { at.level = 1; at.kind = "scoriaLevee"; return at; }
  if (valueNoise(`${seed}:magma:rope`, gx / M.rope.scale, gy / M.rope.scale) > M.rope.above) at.kind = "pahoehoe";
  else if (valueNoise(`${seed}:magma:ash`, gx / M.ash.scale, gy / M.ash.scale) > M.ash.above) at.kind = "ashDrift";
  return at;
}
function applyMagma(map, seed, rx, ry, held, hamlet, walls = false) {
  // the protected ground, less the trees and rocks: a channel runs on where they stood (they go with it, below)
  const mask = protectedMask(map, { decor: false }); for (let i = 0; i < 1024; i++) if (held[i] && !mask[i] && map.tiles[i].landscape) mask[i] = 1;
  const M = MAGMA, lv = new Int8Array(1024).fill(-1), plan = new Uint8Array(1024), mine = []; let touched = 0; // lv: each tile's level (-1: not ours); plan: 1 a channel, 2 a crater, 3 crusted
  for (const t of map.tiles) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y, r = regionTile(seed, gx, gy, 27); if (r.type !== REGIONS_V27.to) continue;
    const i = idx(t.x, t.y), a = magmaAt(seed, magmaFlow(seed, r.id), gx, gy), hold = hamlet || mask[i];
    Object.assign(t, { kind: hold && a.kind === "scoriaLevee" ? "cinderPlain" : a.kind, landscape: "magma", elev: 0, detail: terraceDetail(gx, gy) }); touched++;
    lv[i] = hold ? 0 : a.level; if (a.river) plan[i] = a.crust || hold ? 3 : 1;
    if (!mask[i]) mine.push(t);
  }
  if (!touched) return 0;
  map.magmaRivers = true; for (const t of map.tiles) { const i = idx(t.x, t.y); if (held[i] && !mask[i] && t.landscape === "magma") held[i] = 0; } // so the passes after (ensureClimbable) keep its heights too
  const h = (k) => hashSeed(`${seed}:magma:v1:${rx}:${ry}:${k}`), order = (key) => (p, q) => (h(`${key}${p.x},${p.y}`) % 9973) - (h(`${key}${q.x},${q.y}`) % 9973);
  const busy = new Set([...(map.objects || []).filter((o) => !DECOR.has(o.kind)), ...(map.enemySpawns || [])].map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const cones = [];
  if (!hamlet && mine.length) { // the cinder cones: each wholly on our own clear ground, apart from the channels and one another
    const C = M.cone, ours = new Uint8Array(1024); for (const t of mine) ours[idx(t.x, t.y)] = 1;
    const spots = mine.filter((t) => t.x >= 5 && t.y >= 5 && t.x <= 26 && t.y <= 26).sort(order("c"));
    for (let c = 0; c < C.chance.length; c++) {
      if ((h(`cone${c}`) % 1000) / 1000 >= C.chance[c]) break;
      const r = C.r[0] + (h(`cone${c}-r`) % 1000) / 1000 * (C.r[1] - C.r[0]), span = Math.ceil(r) + 1;
      const fits = (cx, cy) => { for (let y = cy - span; y <= cy + span; y++) for (let x = cx - span; x <= cx + span; x++) { if (Math.hypot(x - cx, y - cy) > r + 1) continue; if (x < 1 || y < 1 || x > 30 || y > 30) return false; const i = idx(x, y); if (!ours[i] || busy.has(i)) return false; } return !cones.some((q) => Math.hypot(q.x - cx, q.y - cy) < q.r + r + 2); };
      let at = null; for (let n = 0; n < Math.min(C.tries, spots.length) && !at; n++) if (fits(spots[n].x, spots[n].y)) at = spots[n];
      if (!at) continue; const cone = { x: at.x, y: at.y, r: Math.round(r * 100) / 100, top: 0 }; cones.push(cone);
      for (let y = at.y - span; y <= at.y + span; y++) for (let x = at.x - span; x <= at.x + span; x++) { const d = Math.hypot(x - at.x, y - at.y), i = idx(x, y); if (d > r + .5) continue;
        if (d <= C.crater) { plan[i] = 2; lv[i] = 0; map.tiles[i].kind = "cinderCone"; continue; }
        plan[i] = 0; lv[i] = Math.max(1, Math.min(C.levels, Math.ceil((r + .5 - d) * C.levels / (r + .5 - C.crater)))); map.tiles[i].kind = "cinderCone"; map.tiles[i].cone = cones.length; }
    }
  }
  for (let pass = 0, changed = true; changed && pass < 8; pass++) { changed = false; // every step is one level (as applyTerraces); a crater does not hold its rim up
    for (let k = 0; k < 2048; k++) { const i = k < 1024 ? k : 2047 - k; if (lv[i] <= 0) continue; const x = i % 32, y = (i - x) / 32; let lo = 99;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const j = idx(nx, ny), n = map.tiles[j], e = plan[j] === 2 ? 99 : lv[j] >= 0 ? lv[j] : !n.blocked && !LETHAL_KINDS.has(n.kind) ? n.elev || 0 : 99; if (e < lo) lo = e; }
      if (lv[i] > lo + 1) { lv[i] = lo + 1; changed = true; } } }
  for (let i = 0; i < 1024; i++) if (lv[i] >= 0) map.tiles[i].elev = lv[i];
  for (const t of map.tiles) if (t.cone) { const c = cones[t.cone - 1]; c.top = Math.max(c.top, t.elev || 0); }
  const crater = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 32 && plan[idx(x, y)] === 2;
  for (const t of map.tiles) if (t.cone) { if (t.elev >= 2 && [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => crater(t.x + dx, t.y + dy)))) t.kind = "coneRim"; delete t.cone; } // the ring round the crater
  if (hamlet || !mine.length) return touched;
  const start = { x: 16, y: 16 }, both = () => { const go = reachableFrom(map, 32, 32, start, walls), back = canReturnTo(map, 32, 32, start, walls); for (let i = 0; i < 1024; i++) go[i] &= back[i]; return go; };
  const built = (t) => N4.some(([dx, dy]) => map.tiles[idx(t.x + dx, t.y + dy)].structure || map.tiles[idx(t.x + dx, t.y + dy)].buildingId);
  const open = (t) => !busy.has(idx(t.x, t.y)) && t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31 && !built(t); // melt may run beside the causeways (as a Firelands pool may)
  const clear = (t) => open(t) && N4.every(([dx, dy]) => !mask[idx(t.x + dx, t.y + dy)]); // a vent keeps a tile off them
  const before = both(), hazard = new Map(); // tile index -> what it was
  for (const t of mine) { const i = idx(t.x, t.y); if (plan[i] !== 1 && plan[i] !== 2) continue; if (!open(t)) { t.kind = "crustBridge"; continue; }
    hazard.set(i, { kind: plan[i] === 2 ? "crustBridge" : t.kind, elev: 0 }); Object.assign(t, { kind: "lava", environment: "lava", magma: plan[i] === 2 ? "crater" : "river", elev: 0 }); }
  const vents = mine.filter((t) => !t.blocked && (t.kind === "cinderPlain" || t.kind === "pahoehoe") && (t.elev || 0) === 0 && clear(t) && N4.every(([dx, dy]) => map.tiles[idx(t.x + dx, t.y + dy)].kind !== "lava") && ((h(`v${t.x},${t.y}`) % 10007) / 10007) < M.fumarole.chance);
  for (const t of vents.sort(order("v")).slice(0, M.fumarole.max)) { hazard.set(idx(t.x, t.y), { kind: t.kind, elev: t.elev }); Object.assign(t, { kind: "fumaroleVent", blocked: true }); }
  const undo = (i) => { const t = map.tiles[i], was = hazard.get(i); if (t.magma) { delete t.magma; delete t.environment; } t.kind = was.kind; t.blocked = false; t.elev = was.elev; hazard.delete(i); };
  let lost = true;
  for (let n = 0; n < M.repairs && lost; n++) { // as applyMarrow: the shortest run of new hazard from reached ground to lost ground goes back
    const now = both(); let target = -1; lost = false;
    for (let i = 0; i < 1024; i++) if (before[i] && !now[i] && !hazard.has(i)) { lost = true; break; }
    if (!lost) break;
    const from = new Int16Array(1024).fill(-1), q = []; for (const i of hazard.keys()) { const x = i % 32, y = (i - x) / 32; if (N4.some(([dx, dy]) => x + dx >= 0 && x + dx < 32 && y + dy >= 0 && y + dy < 32 && now[idx(x + dx, y + dy)])) { from[i] = i; q.push(i); } }
    q.sort((p, r) => p - r);
    for (let k = 0; k < q.length && target < 0; k++) { const i = q[k], x = i % 32, y = (i - x) / 32;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue;
        if (before[j] && !now[j] && !hazard.has(j)) { target = i; break; }
        if (hazard.has(j) && from[j] < 0) { from[j] = i; q.push(j); } } }
    if (target < 0) break;
    for (let i = target; ; i = from[i]) { const up = from[i]; undo(i); if (up === i) break; }
  }
  if (lost) { const now = both(); for (let i = 0; i < 1024; i++) if (before[i] && !now[i] && !hazard.has(i)) { for (const j of [...hazard.keys()]) undo(j); break; } }
  for (const i of hazard.keys()) { const t = map.tiles[i]; if (t.kind !== "fumaroleVent") continue; // sulphur round each vent
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const n = map.tiles[idx(t.x + dx, t.y + dy)]; if (n && n.landscape === "magma" && !n.blocked && (n.kind === "cinderPlain" || n.kind === "pahoehoe" || n.kind === "ashDrift")) n.kind = "sulfurCrust"; } }
  const count = (f) => [...hazard.keys()].filter((i) => f(map.tiles[i])).length, lava = count((t) => !!t.magma), vented = count((t) => t.kind === "fumaroleVent");
  if (lava) map.lavaTiles = lava; if (vented) map.fumaroles = vented; if (cones.length) map.cinderCones = cones.map(({ x, y, r, top }) => ({ x, y, r, top }));
  const seen = both(), ok = (t) => !t.blocked && seen[idx(t.x, t.y)] && t.x >= 2 && t.y >= 2 && t.x <= 29 && t.y <= 29 && !busy.has(idx(t.x, t.y));
  const molten = (o) => DECOR.has(o.kind) && map.tiles[idx(Math.round(o.x), Math.round(o.y))]?.magma; if (map.objects?.some(molten)) map.objects = map.objects.filter((o) => !molten(o)); // no tree or rock stands in the melt
  if (cones.length && (h("cache") % 1000) / 1000 < M.cache.chance) {
    const rims = mine.filter((t) => ok(t) && t.kind === "coneRim");
    if (rims.length) { const at = rims[h("cache-at") % rims.length]; map.objects.push({ id: `magma-cache-${rx}-${ry}`, kind: "chest", name: M.cache.name, x: at.x, y: at.y, state: "closed", actions: ["open"], rewardSource: "chest" }); }
  }
  return touched;
}
// The Oasis Ergs (landscape version 28; the daily world-regions work, Tim 2026-10-29: "beautiful collections of regions... rich and
// vibrant"; his list: "marsh deserts"). Bare ground in an oasis erg is laid as a sand sea with water in it. Each region has a bearing
// (`flowTurns` of a half turn, from its id); across it, every `dune.period` tiles (swaying with noise along the bearing), a long seif
// dune runs: a crest (`duneRidge`) `dune.crest` tiles either side of its line, falling one level every `dune.windward` tiles down its
// gentle windward flank (`ergSand`) and every `dune.lee` tiles down its steep slip face (`slipDune`). Each dune's height
// (`dune.height`: 0 to `levels`) wanders along its length with noise, so it sinks into saddles where it can be walked over. Between
// one dune's foot and the next, along the middle of the interdune corridor, runs a wadi `wadi.half` tiles either side (wider where
// `wadi.wide` noise rises): damp cracked clay (`wadiClay`) and reeds (`reedFen`), and where a noise along it rises an oasis pool
// (`oasisPool`, walkable shallows, up to `pool.reach` tiles from the wadi's line) ringed with reeds. Just outside the wadi, where
// `sink` noise rises, lies sinking sand (`sinkSand`, walkable but slow: water-traversal.ts MIRE.slow). One world field: neighbouring
// sections in the same region agree at their shared edge.
// Every step is one level (as applyTerraces); then date palms (`palmTree`, blocked, at most `palm.max`) stand beside the pools, and
// any run of them that would cut ground off from the plaza (both ways, by the real movement rules) goes back to sand, so every exit,
// cache and crest stays joined. The plaza, the exit causeways and the border stay level 0 and firm (no sinking sand), and a hamlet
// keeps the colours but no heights, palms or sinking sand. Now and then (`cache.chance`) a caravan's cache lies on a high crest.
// Balance in this table and REGIONS_V28. Generation only: nothing is animated; the ground is drawn once into the ground cache.
export const OASIS = {
  flowTurns: 8,
  dune: { period: 14, scale: 30, sway: 4.5, crest: .6, windward: 1.7, lee: 1, height: { scale: 24, from: .14, span: .34, levels: 3 } },
  wadi: { half: 1.3, wide: { scale: 12, add: 1 }, reed: { scale: 3.2, above: .52 } },
  pool: { scale: 7, above: .6, reach: 3.2, grow: 9, fringe: 1.2, near: .03 },
  sink: { band: 1.4, scale: 3.4, above: .6 },
  palm: { chance: .3, max: 10, tries: 18 },
  cache: { chance: .35, minLevel: 2, name: "A caravan's cache on the crest" },
};
const oasisFlows = new Map();
export function oasisFlow(seed, id) {
  const key = `${seed}:${id}`; let f = oasisFlows.get(key); if (f) return f;
  const a = (hashSeed(`${seed}:oasis:v1:${id}:flow`) % OASIS.flowTurns) / OASIS.flowTurns * Math.PI; f = { ux: Math.cos(a), uy: Math.sin(a) };
  if (oasisFlows.size >= 1024) oasisFlows.clear(); oasisFlows.set(key, f); return f;
}
// The natural ground at a world tile (its middle) for a region's bearing `f`: its level (before the sweeps) and kind, and whether it
// lies in the wadi. Pure; a few noise reads.
export function oasisAt(seed, f, gx, gy) {
  const O = OASIS, D = O.dune, H = D.height, px = gx + .5, py = gy + .5, u = px * f.ux + py * f.uy, v = -px * f.uy + py * f.ux;
  const w = v - (valueNoise(`${seed}:oasis:sway`, u / D.scale, .5) - .5) * 2 * D.sway, k = Math.round(w / D.period), dv = w - k * D.period, a = Math.abs(dv);
  const top = Math.max(0, Math.min(H.levels, Math.round((valueNoise(`${seed}:oasis:height`, u / H.scale, k * 5.3) - H.from) / H.span * H.levels)));
  const at = { level: Math.max(0, top - Math.ceil(Math.max(0, a - D.crest) / (dv < 0 ? D.windward : D.lee))), kind: "ergSand", wadi: false };
  // the wadi: the middle of the corridor between this dune's slip face and the next dune's windward flank (at full height)
  const mid = (D.period + H.levels * (D.lee - D.windward)) / 2, e = (((dv - mid) % D.period) + D.period) % D.period, c = Math.min(e, D.period - e);
  const half = O.wadi.half + valueNoise(`${seed}:oasis:wide`, u / O.wadi.wide.scale, k * 3.1) * O.wadi.wide.add;
  const pn = valueNoise(`${seed}:oasis:pool`, u / O.pool.scale, k * 7.1), reach = Math.min(O.pool.reach, (pn - O.pool.above) * O.pool.grow);
  const near = pn > O.pool.above - O.pool.near, edge = Math.max(half, near ? Math.max(reach, 0) + O.pool.fringe : 0);
  if (c <= edge) { at.level = 0; at.wadi = true;
    at.kind = reach > 0 && c <= reach ? "oasisPool" : near && c <= Math.max(reach, 0) + O.pool.fringe ? "reedFen" : valueNoise(`${seed}:oasis:reed`, gx / O.wadi.reed.scale, gy / O.wadi.reed.scale) > O.wadi.reed.above ? "reedFen" : "wadiClay";
    return at; }
  if (at.level > 0) { at.kind = a <= D.crest ? "duneRidge" : dv > 0 ? "slipDune" : "ergSand"; return at; }
  if (c <= edge + O.sink.band && valueNoise(`${seed}:oasis:sink`, gx / O.sink.scale, gy / O.sink.scale) > O.sink.above) at.kind = "sinkSand";
  return at;
}
function applyOasis(map, seed, rx, ry, held, hamlet, walls = false) {
  // the protected ground, less the trees and rocks: a dune runs on where they stood
  const mask = protectedMask(map, { decor: false }); for (let i = 0; i < 1024; i++) if (held[i] && !mask[i] && map.tiles[i].landscape) mask[i] = 1;
  const O = OASIS, lv = new Int8Array(1024).fill(-1), mine = []; let touched = 0; // lv: each tile's level (-1: not ours)
  for (const t of map.tiles) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y, r = regionTile(seed, gx, gy, 28); if (r.type !== REGIONS_V28.to) continue;
    const i = idx(t.x, t.y), a = oasisAt(seed, oasisFlow(seed, r.id), gx, gy), hold = hamlet || mask[i];
    Object.assign(t, { kind: hold && a.kind === "sinkSand" ? (mask[i] ? "wadiClay" : "ergSand") : hold && a.level > 0 ? "ergSand" : a.kind, landscape: "oasis", elev: 0, detail: terraceDetail(gx, gy) }); touched++;
    lv[i] = hold ? 0 : a.level;
    if (!mask[i]) mine.push(t);
  }
  if (!touched) return 0;
  map.oasis = true; for (const t of map.tiles) { const i = idx(t.x, t.y); if (held[i] && !mask[i] && t.landscape === "oasis") held[i] = 0; } // so the passes after (ensureClimbable) keep its heights too
  for (let pass = 0, changed = true; changed && pass < 8; pass++) { changed = false; // every step is one level (as applyTerraces)
    for (let k = 0; k < 2048; k++) { const i = k < 1024 ? k : 2047 - k; if (lv[i] <= 0) continue; const x = i % 32, y = (i - x) / 32; let lo = 99;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const j = idx(nx, ny), n = map.tiles[j], e = lv[j] >= 0 ? lv[j] : !n.blocked && !LETHAL_KINDS.has(n.kind) ? n.elev || 0 : 99; if (e < lo) lo = e; }
      if (lv[i] > lo + 1) { lv[i] = lo + 1; changed = true; } } }
  for (let i = 0; i < 1024; i++) if (lv[i] >= 0) { const t = map.tiles[i]; t.elev = lv[i]; if (lv[i] === 0 && (t.kind === "duneRidge" || t.kind === "slipDune")) t.kind = "ergSand"; } // a crest or slip face only where the dune stands
  const pools = map.tiles.filter((t) => t.kind === "oasisPool" && t.landscape === "oasis").length; if (pools) map.oasisPools = pools;
  if (hamlet || !mine.length) return touched;
  const h = (k) => hashSeed(`${seed}:oasis:v1:${rx}:${ry}:${k}`), order = (key) => (p, q) => (h(`${key}${p.x},${p.y}`) % 9973) - (h(`${key}${q.x},${q.y}`) % 9973);
  const busy = new Set([...(map.objects || []).filter((o) => !DECOR.has(o.kind)), ...(map.enemySpawns || [])].map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const deco = new Set((map.objects || []).filter((o) => DECOR.has(o.kind)).map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const start = { x: 16, y: 16 }, both = () => { const go = reachableFrom(map, 32, 32, start, walls), back = canReturnTo(map, 32, 32, start, walls); for (let i = 0; i < 1024; i++) go[i] &= back[i]; return go; };
  const built = (t) => N4.some(([dx, dy]) => map.tiles[idx(t.x + dx, t.y + dy)].structure || map.tiles[idx(t.x + dx, t.y + dy)].buildingId);
  const clear = (t) => !busy.has(idx(t.x, t.y)) && !deco.has(idx(t.x, t.y)) && t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31 && !built(t) && N4.every(([dx, dy]) => !mask[idx(t.x + dx, t.y + dy)]);
  const pool = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 32 && map.tiles[idx(x, y)].kind === "oasisPool";
  const before = both(); let palms = 0; // a palm stands only where it cuts no ground off (both ways, by the real movement rules)
  const shore = mine.filter((t) => !t.blocked && (t.kind === "reedFen" || t.kind === "wadiClay" || t.kind === "ergSand") && (t.elev || 0) === 0 && clear(t) && [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => pool(t.x + dx, t.y + dy))) && ((h(`p${t.x},${t.y}`) % 10007) / 10007) < O.palm.chance);
  for (const t of shore.sort(order("p")).slice(0, O.palm.tries)) { if (palms >= O.palm.max) break;
    const was = t.kind; Object.assign(t, { kind: "palmTree", blocked: true }); const now = both(); let cut = false;
    for (let i = 0; i < 1024 && !cut; i++) if (before[i] && !now[i] && map.tiles[i].kind !== "palmTree") cut = true;
    if (cut) { t.kind = was; t.blocked = false; } else palms++; }
  if (palms) map.palms = palms;
  const seen = both(), ok = (t) => !t.blocked && seen[idx(t.x, t.y)] && t.x >= 2 && t.y >= 2 && t.x <= 29 && t.y <= 29 && !busy.has(idx(t.x, t.y)) && !deco.has(idx(t.x, t.y));
  if ((h("cache") % 1000) / 1000 < O.cache.chance) {
    const crests = mine.filter((t) => ok(t) && t.kind === "duneRidge" && (t.elev || 0) >= O.cache.minLevel);
    if (crests.length) { const at = crests[h("cache-at") % crests.length]; map.objects.push({ id: `oasis-cache-${rx}-${ry}`, kind: "chest", name: O.cache.name, x: at.x, y: at.y, state: "closed", actions: ["open"], rewardSource: "chest" }); }
  }
  return touched;
}
// The Cloudfells (landscape version 29; the daily world-regions work, Tim 2026-10-29: "beautiful collections of regions... rich and
// vibrant"; his list: "fog regions", "great mountain ranges"). Bare ground in the cloudfells is laid as granite uplands standing out of a
// sea of low cloud. One world field (`fellsAt`, a few noise reads a tile): a rolling height (`height`, fbm plus a ridged noise that
// draws the fells out into edges) cut into levels 0 to `height.levels`. Level 0 is under the cloud: moss veiled in white (`cloudMoss`),
// and where one noise rises a peat hag (`peatHag`, walkable but slow: water-traversal.ts MIRE.slow), where another a tarn (`tarnPool`,
// wadeable). Above the cloud: heather fell (`fellGrass`), crag-paved tops from `crag.minLevel` (`fellCrag`), and scree (`screeSlope`)
// on the edges where a noise says so. Neighbouring sections in the same region agree at their shared edge.
// Every step is one level (as applyTerraces), so a jump climbs every edge and no drop hurts; then granite tors (`graniteTor`, blocked,
// at most `tor.max`) stand on the high tops, each kept only if it cuts no ground off from the plaza (both ways, by the real movement
// rules). The plaza, the exit causeways and the border stay level 0 and firm (no peat on them), and a hamlet keeps the colours but no
// heights, tors or peat. Now and then (`cache.chance`) a shepherd's cache lies by a summit. Balance in this table and REGIONS_V29.
// Generation only: nothing is animated and there is no weather of its own; the cloud is painted once into the ground cache.
export const FELLS = {
  height: { scale: 26, octaves: 3, ridge: { scale: 17, weight: .32 }, from: .42, span: .4, levels: 4 },
  peat: { scale: 3.4, above: .6 },
  tarn: { scale: 5.2, above: .72 },
  crag: { minLevel: 3 },
  scree: { scale: 2.6, above: .56 },
  tor: { scale: 1.7, above: .66, minLevel: 3, max: 12, tries: 24 },
  cache: { chance: .4, minLevel: 3, name: "A shepherd's cache by the summit cairn" },
};
// The natural ground at a world tile (its middle): its level (before the sweeps) and kind. Pure; a few noise reads.
export function fellsAt(seed, gx, gy) {
  const F = FELLS, H = F.height, px = gx + .5, py = gy + .5;
  const ridge = 1 - Math.abs(valueNoise(`${seed}:fells:ridge`, px / H.ridge.scale, py / H.ridge.scale) * 2 - 1);
  const e = fbm(`${seed}:fells:height`, px / H.scale, py / H.scale, H.octaves) + (ridge - .5) * H.ridge.weight;
  const level = Math.max(0, Math.min(H.levels, Math.floor((e - H.from) / H.span * (H.levels + 1))));
  if (level > 0) return { level, kind: level >= F.crag.minLevel ? "fellCrag" : "fellGrass" };
  const kind = valueNoise(`${seed}:fells:tarn`, px / F.tarn.scale, py / F.tarn.scale) > F.tarn.above ? "tarnPool" : valueNoise(`${seed}:fells:peat`, px / F.peat.scale, py / F.peat.scale) > F.peat.above ? "peatHag" : "cloudMoss";
  return { level: 0, kind };
}
const FELL_KIND = (level) => level >= FELLS.crag.minLevel ? "fellCrag" : level > 0 ? "fellGrass" : "cloudMoss";
function applyFells(map, seed, rx, ry, held, hamlet, walls = false) {
  // the protected ground, less the trees and rocks: the fells run on where they stood
  const mask = protectedMask(map, { decor: false }); for (let i = 0; i < 1024; i++) if (held[i] && !mask[i] && map.tiles[i].landscape) mask[i] = 1;
  const F = FELLS, lv = new Int8Array(1024).fill(-1), mine = []; let touched = 0; // lv: each tile's level (-1: not ours)
  for (const t of map.tiles) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y; if (regionTile(seed, gx, gy, 29).type !== REGIONS_V29.to) continue;
    const i = idx(t.x, t.y), a = fellsAt(seed, gx, gy), hold = hamlet || mask[i];
    Object.assign(t, { kind: hold ? (a.kind === "peatHag" ? "cloudMoss" : a.level > 0 ? "fellGrass" : a.kind) : a.kind, landscape: "fells", elev: 0, detail: terraceDetail(gx, gy) }); touched++;
    lv[i] = hold ? 0 : a.level;
    if (!mask[i]) mine.push(t);
  }
  if (!touched) return 0;
  map.cloudfells = true; for (const t of map.tiles) { const i = idx(t.x, t.y); if (held[i] && !mask[i] && t.landscape === "fells") held[i] = 0; } // so the passes after (ensureClimbable) keep its heights too
  for (let pass = 0, changed = true; changed && pass < 8; pass++) { changed = false; // every step is one level (as applyTerraces)
    for (let k = 0; k < 2048; k++) { const i = k < 1024 ? k : 2047 - k; if (lv[i] <= 0) continue; const x = i % 32, y = (i - x) / 32; let lo = 99;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const j = idx(nx, ny), n = map.tiles[j], e = lv[j] >= 0 ? lv[j] : !n.blocked && !LETHAL_KINDS.has(n.kind) ? n.elev || 0 : 99; if (e < lo) lo = e; }
      if (lv[i] > lo + 1) { lv[i] = lo + 1; changed = true; } } }
  for (let i = 0; i < 1024; i++) if (lv[i] >= 0) { const t = map.tiles[i]; t.elev = lv[i]; if (lv[i] > 0 || (t.kind !== "peatHag" && t.kind !== "tarnPool")) t.kind = FELL_KIND(lv[i]); } // the kind follows the level the sweeps left
  if (!hamlet) for (const t of mine) { const e = t.elev || 0; if (e <= 0) continue; // scree on the edges where a noise says so
    if (N4.some(([dx, dy]) => { const n = map.tiles[idx(t.x + dx, t.y + dy)]; return t.x + dx >= 0 && t.x + dx < 32 && n && !n.blocked && (n.elev || 0) < e; }) && valueNoise(`${seed}:fells:scree`, (rx * 32 + t.x) / F.scree.scale, (ry * 32 + t.y) / F.scree.scale) > F.scree.above) t.kind = "screeSlope"; }
  const count = (k) => map.tiles.filter((t) => t.kind === k && t.landscape === "fells").length, tarns = count("tarnPool"), peat = count("peatHag"); if (tarns) map.tarns = tarns; if (peat) map.peatHags = peat;
  if (hamlet || !mine.length) return touched;
  const h = (k) => hashSeed(`${seed}:fells:v1:${rx}:${ry}:${k}`), order = (key) => (p, q) => (h(`${key}${p.x},${p.y}`) % 9973) - (h(`${key}${q.x},${q.y}`) % 9973);
  const busy = new Set([...(map.objects || []).filter((o) => !DECOR.has(o.kind)), ...(map.enemySpawns || [])].map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const deco = new Set((map.objects || []).filter((o) => DECOR.has(o.kind)).map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const start = { x: 16, y: 16 }, both = () => { const go = reachableFrom(map, 32, 32, start, walls), back = canReturnTo(map, 32, 32, start, walls); for (let i = 0; i < 1024; i++) go[i] &= back[i]; return go; };
  const built = (t) => N4.some(([dx, dy]) => map.tiles[idx(t.x + dx, t.y + dy)].structure || map.tiles[idx(t.x + dx, t.y + dy)].buildingId);
  const clear = (t) => !busy.has(idx(t.x, t.y)) && !deco.has(idx(t.x, t.y)) && t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31 && !built(t) && N4.every(([dx, dy]) => !mask[idx(t.x + dx, t.y + dy)]);
  const before = both(); let tors = 0; // a tor stands only where it cuts no ground off (both ways, by the real movement rules)
  const tops = mine.filter((t) => !t.blocked && (t.elev || 0) >= F.tor.minLevel && clear(t) && valueNoise(`${seed}:fells:tor`, (rx * 32 + t.x) / F.tor.scale, (ry * 32 + t.y) / F.tor.scale) > F.tor.above);
  for (const t of tops.sort(order("t")).slice(0, F.tor.tries)) { if (tors >= F.tor.max) break;
    const was = t.kind; Object.assign(t, { kind: "graniteTor", blocked: true }); const now = both(); let cut = false;
    for (let i = 0; i < 1024 && !cut; i++) if (before[i] && !now[i] && map.tiles[i].kind !== "graniteTor") cut = true;
    if (cut) { t.kind = was; t.blocked = false; } else tors++; }
  if (tors) map.tors = tors;
  const seen = both(), ok = (t) => !t.blocked && seen[idx(t.x, t.y)] && t.x >= 2 && t.y >= 2 && t.x <= 29 && t.y <= 29 && !busy.has(idx(t.x, t.y)) && !deco.has(idx(t.x, t.y));
  if ((h("cache") % 1000) / 1000 < F.cache.chance) {
    const summits = mine.filter((t) => ok(t) && t.kind === "fellCrag" && (t.elev || 0) >= F.cache.minLevel), top = Math.max(0, ...summits.map((t) => t.elev || 0)), best = summits.filter((t) => (t.elev || 0) === top);
    if (best.length) { const at = best[h("cache-at") % best.length]; map.objects.push({ id: `fells-cache-${rx}-${ry}`, kind: "chest", name: F.cache.name, x: at.x, y: at.y, state: "closed", actions: ["open"], rewardSource: "chest" }); }
  }
  return touched;
}
// The Painted Hills (landscape version 37; the daily world-regions work, Tim 2026-10-29: "beautiful collections of regions... rich and
// vibrant, as I explore it, of course without decreasing performance"). Bare ground in the painted hills is laid as a badland of banded
// clay. One world field (`strataAt`, a few noise reads a tile): a rolling height (`height`, fbm) cut down along a net of winding gullies
// (`gully`: where a ridged noise runs near its crease the ground falls away), cut into levels 0 to `height.levels`. Level 0 is the wash:
// pale sand (`washSand`), sage scrub where a noise rises (`sageScrub`) and, where another rises, a turquoise alkali pool (`alkaliPool`,
// wadeable). Above it every level is one stratum of clay (STRATA_BANDS: oxide red, ochre, bone cream, rose, mauve, repeating upward),
// and the strata dip: a slow world noise (`dip`) shifts which band a level shows by up to `dip.span` bands, so the colours drift from
// hill to hill while each hill reads as rings. Neighbouring sections in the same region agree at their shared edge.
// Every step is one level (as applyFells), so a jump climbs every edge and no drop hurts; then banded hoodoo spires (`strataSpire`,
// blocked, at most `spire.max`) stand on the high crowns, each kept only if it cuts no ground off from the plaza (both ways, by the real
// movement rules). The plaza, the exit causeways and the border stay level 0 and firm, and a hamlet keeps the colours but no heights or
// spires. Now and then (`cache.chance`) a prospector's cache lies on the highest crown the plaza reaches. Balance in this table and
// REGIONS_V37. Generation only: nothing is animated and there is no weather of its own; the bands are drawn once into the ground cache.
export const STRATA = {
  version: 37,
  height: { scale: 15, octaves: 3, from: .29, span: .4, levels: 4 },
  gully: { scale: 11, width: .16, depth: .3 },
  dip: { scale: 80, span: 5 },
  scrub: { scale: 2.2, above: .66 },
  pool: { scale: 4.6, above: .74 },
  spire: { scale: 1.9, above: .6, minLevel: 3, max: 10, tries: 24 },
  cache: { chance: .4, minLevel: 3, name: "A prospector's cache on the painted crown" },
};
// The band (an index into STRATA_BANDS) a level shows at a world tile. Pure.
export function strataBand(seed, gx, gy, level) {
  const D = STRATA.dip, shift = Math.min(D.span - 1, Math.floor(valueNoise(`${seed}:strata:dip`, (gx + .5) / D.scale, (gy + .5) / D.scale) * D.span));
  return (Math.max(1, level) - 1 + shift) % STRATA_BANDS.length;
}
// The natural ground at a world tile (its middle): its level (before the sweeps) and kind. Pure; a few noise reads.
export function strataAt(seed, gx, gy) {
  const S = STRATA, H = S.height, G = S.gully, px = gx + .5, py = gy + .5;
  const crease = Math.abs(valueNoise(`${seed}:strata:gully`, px / G.scale, py / G.scale) * 2 - 1), cut = crease < G.width ? (1 - crease / G.width) * G.depth : 0;
  const e = fbm(`${seed}:strata:height`, px / H.scale, py / H.scale, H.octaves) - cut;
  const level = Math.max(0, Math.min(H.levels, Math.floor((e - H.from) / H.span * (H.levels + 1))));
  if (level > 0) return { level, kind: STRATA_BANDS[strataBand(seed, gx, gy, level)] };
  const kind = valueNoise(`${seed}:strata:pool`, px / S.pool.scale, py / S.pool.scale) > S.pool.above ? "alkaliPool" : valueNoise(`${seed}:strata:scrub`, px / S.scrub.scale, py / S.scrub.scale) > S.scrub.above ? "sageScrub" : "washSand";
  return { level: 0, kind };
}
// The great canyons (landscape version 47; traversal rework, round 5b; Tim, 2026-12-24: "great canyons with rims... multiple huge
// canyon sections that span multiple tiles on the Atlas", with great bridges, rims, wall ledges and places you can dig into). On ground
// first seen at 47 the Painted Hills are cut by great canyons: one closed-form course a region (`greatCanyonAt`, world coordinates, so
// neighbouring sections agree on it): every `period` tiles across the region's bearing (`flow`), swaying along it (`sway`), a canyon
// `half` tiles from its middle line to each wall (wider and narrower along it, `widen`). Its floor is level 0, a dry wash
// (`gorgeFloor`) walked from wall to wall; its walls stand sheer `rim` levels to a raised rim of pale caprock (`gorgeRim`), `rimWidth`
// tiles wide, and from the rim's outer edge a levee falls a level a tile to the hills. A fall from the rim to the floor is FALL_LETHAL:
// the floor is a dangerous lower level you walk (why not lethal: the lanes run on across it and keep every section crossable, a wall's
// foot is where the Grip starts and the dig points lie, and a fall from a bridge is already a death; a lethal floor would make the
// whole canyon a wall). Then, as the Karst Jungle's decks (landform-decks.ts LANDFORM_DECKS.canyon, the shared deck rules):
// - great bridges at rim level from rim to rim across the floor, straight along x or y: rope-and-plank (`catwalk`, railed or open by a
//   seeded share) and natural arches of rock (`arch`, on the shorter crossings);
// - `ledge` decks on the walls' faces whose top is north, east or west of the foot, `ledge.level` over the floor: the Grip's two holds
//   from the floor to the ledge, two more to the rim;
// - dig points at a wall's foot: a patch of disturbed earth (digging.ts, the shovel; `dig.chance`), and now and then a crater's mouth
//   (canyon.ts, the robot's auger; `delve.chance`, placed by game.ts placeCrater at map.greatCanyon.delve).
// The walls are kept only where they cut no ground off (the ranges' repair: a run of wall laid back to a stair of single levels where
// the plaza would lose ground), so every section stays crossable both ways and the floor is always reached by walking. The plaza, the
// lanes, the border and every placed object keep level ground (a lane crosses the floor in a slot through the rim); a section the Far
// Sleep dreams (applyDream paves it) has no canyon, as no karst tower. Old canyon bands
// (world.ts) and rivers are other ground and are untouched. Generation only; nothing per frame.
export const GREAT_CANYONS = { version: 47, flowTurns: 2, period: 58, sway: { scale: 34, amp: 7 }, half: 3.6, widen: { scale: 22, add: 2.2 },
  rim: 5, rimWidth: 2, repairs: 40,
  bridge: { max: 3, minRun: 3, maxRun: 16, spacing: 5, archMax: 10, arch: .4, rail: .5, low: 3, skew: 2 }, ledge: { level: 3, minRun: 2, maxRun: 8, max: 12, plank: .5, every: 3 }, // every: one run in `every` is left bare (1: none)
  rimWalk: { max: 5, maxRun: 12, rail: .5 },
  butte: { chance: .8, size: 2, reach: 6, max: 1, tries: 6 }, // a caprock stack in the floor, reached by a bridge from one rim // Tim, 2026-12-24 ("I really like bridges and walkways"): plank walkways at rim level along the rim, over a lane's slot or a break in the canyon (ground not the region's), from rim to rim
  dig: { chance: .6 }, delve: { chance: .22 },
  // Tim, 2026-12-24: "spread the great canyons beyond the Painted Hills" into the Pillar Lands and the dry dune country. Each a region's
  // own course (its own bearing, greatCanyonFlow keyed by the landscape) on a hashed share of its regions (`chance`, by the region's
  // site) at least `minRing` sections out; its own floor and caprock: red sandstone in the Pillar Lands, pale dune-cut clay and crust in
  // the Oasis Ergs and the Dune Sea. The Painted Hills keep their own (applyStrata). laid by applyGreatCanyons.
  regions: { pillars: { chance: .7, minRing: 30, floor: "redrockFloor", rim: "sandstoneRim", more: { rimWalk: { max: 7, maxRun: 14 }, ledge: { max: 16, every: 1 }, butte: { chance: 1, max: 3 }, bridge: { max: 5, spacing: 4 } } },
    oasis: { chance: .6, minRing: 44, floor: "duneCutFloor", rim: "duneCutRim", more: { rimWalk: { max: 7, maxRun: 14 }, ledge: { max: 16, every: 1 }, butte: { chance: 1, max: 3 }, bridge: { max: 5, spacing: 4 } } },
    desert: { chance: .5, minRing: 30, floor: "duneCutFloor", rim: "duneCutRim", more: { rimWalk: { max: 8, maxRun: 16 }, ledge: { max: 18, every: 1, maxRun: 10 }, butte: { chance: 1, max: 4, reach: 8, tries: 10 }, bridge: { max: 6, spacing: 4, minRun: 2 } } } } }; // more: the walkways' own counts there (Tim: "I really like bridges and walkways"; the Dune Sea's breaks bridged)
export const GORGE_RIMS = new Set(["gorgeRim", "sandstoneRim", "duneCutRim"]), GORGE_FLOORS = new Set(["gorgeFloor", "redrockFloor", "duneCutFloor"]);
const canyonFlows = new Map();
export function greatCanyonFlow(seed, id, land = "strata") { const key = `${seed}:${id}:${land}`; let f = canyonFlows.get(key); if (f) return f;
  const a = (hashSeed(land === "strata" ? `${seed}:gorge:v1:${id}:flow` : `${seed}:gorge:v1:${land}:${id}:flow`) % GREAT_CANYONS.flowTurns) / GREAT_CANYONS.flowTurns * Math.PI; f = { ux: Math.cos(a), uy: Math.sin(a) };
  if (canyonFlows.size >= 1024) canyonFlows.clear(); canyonFlows.set(key, f); return f; }
// The canyon at a world tile (its middle) for a region's bearing `f`: `zone` 0 none, 1 the floor, 2 the rim, 3 the levee; `level` the
// ground the canyon asks for there (the levee's: the rim less a level a tile out), `off` how far across from the wall. Pure; three noise reads.
export function greatCanyonAt(seed, f, gx, gy) {
  const G = GREAT_CANYONS, px = gx + .5, py = gy + .5, u = px * f.ux + py * f.uy, v = -px * f.uy + py * f.ux;
  const w = v - (valueNoise(`${seed}:gorge:sway`, u / G.sway.scale, .5) - .5) * 2 * G.sway.amp, k = Math.round(w / G.period), a = Math.abs(w - k * G.period);
  const half = G.half + valueNoise(`${seed}:gorge:wide`, u / G.widen.scale, k * 3.7) * G.widen.add, off = a - half;
  if (off < 0) return { zone: 1, level: 0, off };
  if (off < G.rimWidth) return { zone: 2, level: G.rim, off };
  const levee = G.rim - Math.ceil(off - G.rimWidth + 1e-9); return levee > 0 ? { zone: 3, level: levee, off } : { zone: 0, level: 0, off };
}
function applyStrata(map, seed, rx, ry, held, hamlet, walls = false, version = 37) {
  // the protected ground, less the trees and rocks: the hills run on where they stood
  const mask = protectedMask(map, { decor: false }); for (let i = 0; i < 1024; i++) if (held[i] && !mask[i] && map.tiles[i].landscape) mask[i] = 1;
  const S = STRATA, lv = new Int8Array(1024).fill(-1), mine = [], gorge = version >= GREAT_CANYONS.version && !dreamsHere(seed, rx, ry, DREAM_VERSION, GREAT_CANYONS.version) ? new Uint8Array(1024) : null; let touched = 0, cut = 0, rid = null, flow = null; // lv: each tile's level (-1: not ours); gorge: the great canyon's zone a tile (version 47)
  for (const t of map.tiles) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y, r = regionTile(seed, gx, gy, 37); if (r.type !== REGIONS_V37.to) continue;
    const i = idx(t.x, t.y), a = strataAt(seed, gx, gy), hold = hamlet || mask[i];
    Object.assign(t, { kind: hold && a.kind === "alkaliPool" ? "washSand" : a.kind, landscape: "strata", elev: 0, detail: terraceDetail(gx, gy) }); touched++;
    lv[i] = hold ? 0 : a.level;
    if (gorge && !hamlet) { if (r.id !== rid) { rid = r.id; flow = greatCanyonFlow(seed, r.id); } const c = greatCanyonAt(seed, flow, gx, gy); // GREAT_CANYONS: the canyon's floor, rim and levee over the hills
      if (c.zone) { gorge[i] = c.zone; cut++; if (c.zone === 1) { lv[i] = 0; if (!hold) t.kind = "gorgeFloor"; } else if (!hold) lv[i] = Math.max(lv[i], c.level); } }
    if (!mask[i]) mine.push(t);
  }
  if (!touched) return 0;
  map.paintedHills = true; for (const t of map.tiles) { const i = idx(t.x, t.y); if (held[i] && !mask[i] && t.landscape === "strata") held[i] = 0; } // so the passes after (ensureClimbable) keep its heights too
  if (gorge && cut) settleGreatCanyon(map, mask, walls, lv, gorge); // GREAT_CANYONS: sheer walls where they cut nothing off, every other step one level
  else for (let pass = 0, changed = true; changed && pass < 8; pass++) { changed = false; // every step is one level (as applyFells)
    for (let k = 0; k < 2048; k++) { const i = k < 1024 ? k : 2047 - k; if (lv[i] <= 0) continue; const x = i % 32, y = (i - x) / 32; let lo = 99;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const j = idx(nx, ny), n = map.tiles[j], e = lv[j] >= 0 ? lv[j] : !n.blocked && !LETHAL_KINDS.has(n.kind) ? n.elev || 0 : 99; if (e < lo) lo = e; }
      if (lv[i] > lo + 1) { lv[i] = lo + 1; changed = true; } } }
  for (let i = 0; i < 1024; i++) if (lv[i] > 0) { const t = map.tiles[i]; t.elev = lv[i]; t.kind = gorge?.[i] === 2 && lv[i] >= GREAT_CANYONS.rim - 1 ? "gorgeRim" : STRATA_BANDS[strataBand(seed, rx * 32 + t.x, ry * 32 + t.y, lv[i])]; } // the band follows the level the sweeps left (GREAT_CANYONS: the rim's caprock)
  else if (lv[i] === 0 && gorge?.[i] === 1 && map.tiles[i].kind !== "gorgeFloor" && !mask[i] && !hamlet) map.tiles[i].kind = "gorgeFloor";
  const count = (k) => map.tiles.filter((t) => t.kind === k && t.landscape === "strata").length, pools = count("alkaliPool"); if (pools) map.alkaliPools = pools;
  if (hamlet || !mine.length) return touched;
  const h = (k) => hashSeed(`${seed}:strata:v1:${rx}:${ry}:${k}`), order = (key) => (p, q) => (h(`${key}${p.x},${p.y}`) % 9973) - (h(`${key}${q.x},${q.y}`) % 9973);
  const busy = new Set([...(map.objects || []).filter((o) => !DECOR.has(o.kind)), ...(map.enemySpawns || [])].map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const deco = new Set((map.objects || []).filter((o) => DECOR.has(o.kind)).map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const start = { x: 16, y: 16 }, both = () => { const go = reachableFrom(map, 32, 32, start, walls), back = canReturnTo(map, 32, 32, start, walls); for (let i = 0; i < 1024; i++) go[i] &= back[i]; return go; };
  const built = (t) => N4.some(([dx, dy]) => map.tiles[idx(t.x + dx, t.y + dy)].structure || map.tiles[idx(t.x + dx, t.y + dy)].buildingId);
  const clear = (t) => !busy.has(idx(t.x, t.y)) && !deco.has(idx(t.x, t.y)) && t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31 && !built(t) && N4.every(([dx, dy]) => !mask[idx(t.x + dx, t.y + dy)]);
  const before = both(); let spires = 0; // a spire stands only where it cuts no ground off (both ways, by the real movement rules)
  const tops = mine.filter((t) => !t.blocked && (t.elev || 0) >= S.spire.minLevel && clear(t) && !gorge?.[idx(t.x, t.y)] && valueNoise(`${seed}:strata:spire`, (rx * 32 + t.x) / S.spire.scale, (ry * 32 + t.y) / S.spire.scale) > S.spire.above);
  for (const t of tops.sort(order("s")).slice(0, S.spire.tries)) { if (spires >= S.spire.max) break;
    const was = t.kind; Object.assign(t, { kind: "strataSpire", blocked: true }); const now = both(); let cut = false;
    for (let i = 0; i < 1024 && !cut; i++) if (before[i] && !now[i] && map.tiles[i].kind !== "strataSpire") cut = true;
    if (cut) { t.kind = was; t.blocked = false; } else { t.band = STRATA_BANDS.indexOf(was); spires++; } }
  if (spires) map.strataSpires = spires;
  const seen = both(), ok = (t) => !t.blocked && seen[idx(t.x, t.y)] && t.x >= 2 && t.y >= 2 && t.x <= 29 && t.y <= 29 && !busy.has(idx(t.x, t.y)) && !deco.has(idx(t.x, t.y));
  if ((h("cache") % 1000) / 1000 < S.cache.chance) {
    const crowns = mine.filter((t) => ok(t) && STRATA_BANDS.includes(t.kind) && (t.elev || 0) >= S.cache.minLevel), top = Math.max(0, ...crowns.map((t) => t.elev || 0)), best = crowns.filter((t) => (t.elev || 0) === top);
    if (best.length) { const at = best[h("cache-at") % best.length]; map.objects.push({ id: `strata-cache-${rx}-${ry}`, kind: "chest", name: S.cache.name, x: at.x, y: at.y, state: "closed", actions: ["open"], rewardSource: "chest" }); }
  }
  if (gorge && cut) layGreatCanyon47(map, seed, rx, ry, mask, walls, gorge);
  return touched;
}
// GREAT_CANYONS.regions (version 47): the great canyons of the Pillar Lands, the Oasis Ergs and the Dune Sea, laid over ground those
// regions' own passes laid (applyPillarGround, applyOasis, the desert field): only the canyon's own tiles (floor, rim, levee) change, each
// to the canyon's level (the levee and rim over the ground's own where it is higher), its floor and caprock in the region's own kinds; a
// standing hoodoo, a pool or anything blocked stays as it is and is no part of it. A region's canyon is its own: its own bearing, and it
// ends at the region's edge (a tile not the region's is never raised, and no wall stands sheer over one). The same settling, decks and dig
// points as the Painted Hills' (settleGreatCanyon, layGreatCanyon47). Not where the Far Sleep dreams, nor in a hamlet. Generation only.
const canyonRegionOf = (seed, id, R) => { const [cx, cy] = String(id).split(",").map(Number), q = regionSite(seed, cx, cy); return Math.hypot(q.x, q.y) >= R.minRing && (hashSeed(`${seed}:gorge:region:v1:${id}`) % 1000) / 1000 < R.chance; };
// The bearing of region `id`'s canyon course (a region of type `type`), or null where that region has none. Pure.
export function greatCanyonCourse(seed, type, id) { if (type === REGIONS_V37.to) return greatCanyonFlow(seed, id); const R = GREAT_CANYONS.regions[type]; return R && canyonRegionOf(seed, id, R) ? greatCanyonFlow(seed, id, type) : null; }
function applyGreatCanyons(map, seed, rx, ry, held, hamlet, walls = false) {
  if (hamlet || dreamsHere(seed, rx, ry, DREAM_VERSION, GREAT_CANYONS.version)) return 0;
  const G = GREAT_CANYONS, T = map.tiles, mask = protectedMask(map, { decor: false }), lv = new Int8Array(1024).fill(-1), gorge = new Uint8Array(1024), style = new Array(1024); let cut = 0, rid = null, flow = null, ok = false;
  for (let i = 0; i < 1024; i++) if (held[i] && !mask[i] && T[i].landscape) mask[i] = 1;
  for (const t of T) { const R = G.regions[t.landscape]; if (!R || t.blocked || t.structure || t.buildingId || LETHAL_KINDS.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y, r = regionTile(seed, gx, gy, G.version); if (t.landscape !== "desert" && r.type !== t.landscape) continue; if (t.landscape === "desert" && r.type !== "desert") continue;
    const key = `${t.landscape}|${r.id}`; if (key !== rid) { rid = key; ok = canyonRegionOf(seed, r.id, R); flow = ok ? greatCanyonFlow(seed, r.id, t.landscape) : null; } if (!ok) continue;
    const c = greatCanyonAt(seed, flow, gx, gy); if (!c.zone) continue; const i = idx(t.x, t.y), e = t.elev || 0;
    gorge[i] = c.zone; style[i] = R; cut++; lv[i] = mask[i] ? e : c.zone === 1 ? 0 : Math.max(e, c.level); if (c.zone === 1 && !mask[i] && !t.slope) t.kind = R.floor; }
  if (!cut) return 0;
  for (let i = 0; i < 1024; i++) if (lv[i] >= 0 && held[i] && !mask[i]) held[i] = 0; // the passes after (ensureClimbable) keep its heights
  settleGreatCanyon(map, mask, walls, lv, gorge);
  for (let i = 0; i < 1024; i++) { if (lv[i] < 0) continue; const t = T[i], e = t.elev || 0, R = style[i]; if (gorge[i] === 1 && e === 0 && !mask[i]) t.kind = R.floor; else if (gorge[i] === 2 && e >= G.rim - 1 && !t.slope) { t.gorgeWas = t.kind === R.floor ? (t.landscape === "pillars" ? "pillarGround" : t.landscape === "oasis" ? "ergSand" : "sand") : t.kind; t.kind = R.rim; } }
  const R0 = style.find(Boolean); layGreatCanyon47(map, seed, rx, ry, mask, walls, gorge, R0?.more || null);
  return cut;
}
// GREAT_CANYONS: the levels the canyon asks for, settled. First every step one level (the smooth relief: the plaza reaches everything
// it reached); then the rim's tiles may stand `rim` levels over the floor beside them (a wall), never over the border, an object's or
// a creature's ground, or ground not the canyon's; where a wall would cut ground off from the plaza, the shortest run of it from
// reached to lost ground goes back to the smooth relief (a stair down), as the Great Ranges' faces (applyRanges). Mutates lv and tiles.
function settleGreatCanyon(map, mask, walls, lv, gorge) {
  const G = GREAT_CANYONS, T = map.tiles, lanes = protectedMask({ exits: map.exits, objects: [], tiles: [] }, { spawns: false, border: false });
  const settle = (rise) => { const out = Int8Array.from(lv);
    for (let pass = 0, changed = true; changed && pass < 14; pass++) { changed = false;
      for (let k = 0; k < 2048; k++) { const i = k < 1024 ? k : 2047 - k; if (out[i] <= 0) continue; const x = i % 32, y = (i - x) / 32; let lo = 99;
        for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const j = idx(nx, ny), n = T[j], e = out[j] >= 0 ? out[j] : !n.blocked && !LETHAL_KINDS.has(n.kind) ? n.elev || 0 : 99; if (e < lo) lo = e; }
        if (out[i] > lo + rise(i)) { out[i] = lo + rise(i); changed = true; } } }
    return out; };
  const sheer = (i) => { if (gorge[i] !== 2 || mask[i]) return 1; const x = i % 32, y = (i - x) / 32;
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) return 1; const j = idx(nx, ny); if (lv[j] < 0 || (mask[j] && !lanes[j])) return 1; }
    return G.rim; };
  const smooth = settle(() => 1), setLv = (L) => { for (let i = 0; i < 1024; i++) if (lv[i] >= 0) T[i].elev = L[i]; };
  const start = { x: 16, y: 16 }, both = () => { const go = reachableFrom(map, 32, 32, start, walls), back = canReturnTo(map, 32, 32, start, walls); for (let i = 0; i < 1024; i++) go[i] &= back[i]; return go; };
  const D = new Uint8Array(1024), lostFrom = (before) => { const now = both(); for (let i = 0; i < 1024; i++) if (before[i] && !now[i] && !D[i]) return now; return null; }; // the ground the plaza reached (a wall's own tiles are judged after)
  setLv(smooth); const before = both(), cliffs = settle(sheer); let raised = 0;
  for (let i = 0; i < 1024; i++) if (lv[i] >= 0 && cliffs[i] > smooth[i]) { D[i] = 1; raised++; T[i].elev = cliffs[i]; }
  for (let n = 0; n < G.repairs && raised; n++) { const now = lostFrom(before); if (!now) break;
    const lost = (j) => before[j] && !now[j], from = new Int16Array(1024).fill(-1), q = []; let target = -1;
    for (let i = 0; i < 1024; i++) if (D[i]) { const x = i % 32, y = (i - x) / 32; if (N4.some(([dx, dy]) => x + dx >= 0 && x + dx < 32 && y + dy >= 0 && y + dy < 32 && now[idx(x + dx, y + dy)] && !D[idx(x + dx, y + dy)])) { from[i] = i; q.push(i); } }
    for (let k = 0; k < q.length && target < 0; k++) { const i = q[k], x = i % 32, y = (i - x) / 32;
      if (lost(i) || N4.some(([dx, dy]) => x + dx >= 0 && x + dx < 32 && y + dy >= 0 && y + dy < 32 && lost(idx(x + dx, y + dy)) && !D[idx(x + dx, y + dy)])) { target = i; break; }
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (nx < 0 || ny < 0 || nx > 31 || ny > 31 || !D[j] || from[j] >= 0) continue; from[j] = i; q.push(j); } }
    if (target < 0) break;
    for (let i = target; ; i = from[i]) { T[i].elev = smooth[i]; D[i] = 0; raised--; if (from[i] === i) break; } }
  if (lostFrom(before)) { setLv(smooth); for (let i = 0; i < 1024; i++) lv[i] = lv[i] >= 0 ? smooth[i] : lv[i]; return; } // not enough: the smooth relief throughout
  for (let round = 0; round < 6; round++) { const B = landDeckBoth(map, { grip: true, walls, decks: [] }), go = reachableFrom(map, 32, 32, start, walls), back = canReturnTo(map, 32, 32, start, walls); let low = 0; const E = map.exits || {};
    for (const [ex, ey] of [[E.north, 0], [E.south, 31], [0, E.west], [31, E.east]]) { if (!Number.isInteger(ex) || !Number.isInteger(ey) || !walkable(T[idx(ex, ey)])) continue; const f = reachableFrom(map, 32, 32, { x: ex, y: ey }, walls); for (let i = 0; i < 1024; i++) go[i] |= f[i]; } // from the exits too (as cohereSection floods) // a piece of rim nobody reaches (walking, or the Grip's two holds from the levee), or walked onto with no way back (cohereSection would carve it), goes back too
    for (let i = 0; i < 1024; i++) if (D[i] && (!(B.fwd.ground[i] && B.back.ground[i]) || (go[i] && !back[i]))) { T[i].elev = smooth[i]; D[i] = 0; low++; } if (!low) break; }
  for (let i = 0; i < 1024; i++) { if (lv[i] >= 0) lv[i] = T[i].elev || 0; if (D[i]) T[i].gorgeWall = true; } // a wall kept: ensureClimbable leaves it standing (some are reached only by the Grip)
}
// GREAT_CANYONS' decks and dig points (version 47), over the settled canyon: great bridges and arches from rim to rim, wall ledges, a
// patch of disturbed earth and now and then a crater's mouth at a wall's foot. Every deck kept only where reached both ways
// (keepReachedDecks, with the Grip). Records map.greatCanyon { floor, rim, bridges, arches, ledges, dig, delve }.
function layGreatCanyon47(map, seed, rx, ry, mask, walls, gorge, more = null) {
  const G0 = GREAT_CANYONS, G = more ? { ...G0, rimWalk: { ...G0.rimWalk, ...more.rimWalk }, ledge: { ...G0.ledge, ...more.ledge }, butte: { ...G0.butte, ...more.butte }, bridge: { ...G0.bridge, ...more.bridge } } : G0, T = map.tiles, E = (i) => T[i].elev || 0, h = (k) => hashSeed(`${seed}:gorge:v1:${rx}:${ry}:${k}`), decks = [], used = new Set(), prior = Array.isArray(map.canopyDecks) ? map.canopyDecks.filter((d) => d.kind && d.kind !== "canopy") : [], base = Array.isArray(map.canopyDecks) ? map.canopyDecks.length : 0; // prior: an earlier canyon's decks in the section (the ids follow on)
  const floor = (i) => gorge[i] === 1 && E(i) === 0 && !T[i].blocked, rimAt = (i) => !!T[i] && !T[i].blocked && !T[i].slope && !LETHAL_KINDS.has(T[i].kind) && Math.abs(E(i) - G.rim) <= 1;
  const endAt = (i) => !!T[i] && !T[i].blocked && !T[i].slope && !LETHAL_KINDS.has(T[i].kind) && E(i) >= G.bridge.low && E(i) <= G.rim + 1; // a bridge's end: the rim, or a wall laid back no lower than `low`
  // buttes: a stack of caprock standing in the floor at rim level (`butte.size` square), `butte.reach` floor tiles or fewer straight out
  // from a rim, so a bridge reaches it from one rim where the other lies past the section's edge; kept only where it cuts no floor off
  // (both ways, from the plaza) and stands clear of the protected ground. Reached by its bridges only (a wall to everyone else).
  const B = G.butte, rimKind = T.find((t, i) => gorge[i] === 2 && GORGE_RIMS.has(t.kind))?.kind || "gorgeRim"; let buttes = 0; const butteCells = [], butteWas = new Map();
  if ((h("butte") % 1000) / 1000 < B.chance) { const start = { x: 16, y: 16 }, both = () => { const go = reachableFrom(map, 32, 32, start, walls), back = canReturnTo(map, 32, 32, start, walls); for (let i = 0; i < 1024; i++) go[i] &= back[i]; return go; };
    const spots = []; for (let i = 0; i < 1024; i++) { const x = i % 32, y = (i - x) / 32; if (x < 3 || y < 3 || x > 28 - B.size || y > 28 - B.size) continue; let ok = true; const cells = [];
      for (let dy = -1; dy <= B.size && ok; dy++) for (let dx = -1; dx <= B.size && ok; dx++) { const j = idx(x + dx, y + dy), inner = dx >= 0 && dy >= 0 && dx < B.size && dy < B.size; if (!floor(j) || mask[j] || (map.objects || []).some((o) => Math.round(o.x) === x + dx && Math.round(o.y) === y + dy)) ok = false; else if (inner) cells.push(j); }
      if (!ok) continue; const near = N4.some(([dx, dy]) => { for (let k = 1; k <= B.reach + 1; k++) { const X = x + dx * k + (dx > 0 ? B.size - 1 : 0), Y = y + dy * k + (dy > 0 ? B.size - 1 : 0); if (!inGrid(X, Y)) return false; const j = idx(X, Y); if (rimAt(j) && gorge[j] === 2) return k > 1; if (!floor(j)) return false; } return false; });
      if (near) spots.push({ cells, k: h(`butte${i}`) % 9973 }); }
    spots.sort((a, b) => a.k - b.k); const before = spots.length ? both() : null;
    for (const sp of spots.slice(0, B.tries)) { if (buttes >= B.max) break; if (!sp.cells.every((j) => floor(j) && N4.every(([dx, dy]) => { const X = j % 32 + dx, Y = (j - j % 32) / 32 + dy; return !inGrid(X, Y) || !butteWas.has(idx(X, Y)); }))) continue; // never on or beside another
      const was = sp.cells.map((j) => [T[j].kind, T[j].elev]); for (const j of sp.cells) Object.assign(T[j], { elev: G.rim, kind: rimKind, gorgeWall: true, gorgeWas: T[j].kind });
      const now = both(); let lost = false; for (let i = 0; i < 1024 && !lost; i++) if (before[i] && !now[i] && !sp.cells.includes(i)) lost = true;
      if (lost) { sp.cells.forEach((j, k) => { T[j].kind = was[k][0]; T[j].elev = was[k][1]; delete T[j].gorgeWall; delete T[j].gorgeWas; }); continue; } for (const j of sp.cells) { gorge[j] = 2; butteWas.set(j, was[sp.cells.indexOf(j)][0]); } butteCells.push(sp.cells); buttes++; } }
  // the crossings: a straight run of floor (and of ground `clear` under the rim) from a rim tile to a rim tile, along x or y
  const runs = [];
  for (let i = 0; i < 1024; i++) { if (!endAt(i) || gorge[i] !== 2) continue; const x = i % 32, y = (i - x) / 32;
    for (const [dx, dy] of [[1, 0], [0, 1]]) { const run = []; let X = x + dx, Y = y + dy;
      while (X >= 1 && Y >= 1 && X <= 30 && Y <= 30 && run.length <= G.bridge.maxRun && E(idx(X, Y)) < G.bridge.low && (gorge[idx(X, Y)] || !T[idx(X, Y)].blocked || deckOverOk(T[idx(X, Y)]))) { run.push(idx(X, Y)); X += dx; Y += dy; } // over the floor, and over a break in it (ground not the region's)
      if (run.length < G.bridge.minRun || run.length > G.bridge.maxRun || !inGrid(X, Y) || !endAt(idx(X, Y)) || !run.some(floor)) continue;
      const a = E(i), b = E(idx(X, Y)); if (Math.abs(a - b) > G.bridge.skew) continue; const level = Math.min(G.rim, Math.round((a + b) / 2)); // within a level of both ends
      if (run.some((q) => E(q) > level - LANDFORM_DECKS.clear)) continue;
      runs.push({ run, level, axis: dx ? "x" : "y", mid: run[run.length >> 1], k: h(`run${i}${dx}`) % 9973 }); } }
  runs.sort((a, b) => a.run.length - b.run.length || a.k - b.k); // the narrowest crossings first, then by hash
  let bridges = 0, arches = 0;
  for (const r of runs) { if (bridges >= G.bridge.max) break; const mx = r.mid % 32, my = (r.mid - mx) / 32;
    if (decks.some((d) => d.cells.some((i) => Math.hypot(i % 32 - mx, ((i - i % 32) / 32) - my) < G.bridge.spacing)) || r.run.some((i) => used.has(i))) continue;
    const arch = r.run.length <= G.bridge.archMax && (h(`arch${r.mid}`) % 1000) / 1000 < G.bridge.arch, rail = !arch && (h(`rail${r.mid}`) % 1000) / 1000 < G.bridge.rail;
    const d = landDeck(rx, ry, arch ? "arch" : "catwalk", base + decks.length, r.level, r.run, { axis: r.axis, ...(rail ? { rail: true } : {}), group: `gorge-bridge${base}-${bridges}` });
    if (!landDeckFits(map, d, prior.concat(decks))) continue; decks.push(d); for (const i of r.run) used.add(i); bridges++; if (arch) arches++; }
  // rim walkways: along the rim over ground that falls away under it (a lane's slot, a break where the region's ground ends) and is no
  // part of the floor, from rim to rim; plank catwalks, railed or open
  let walks = 0; const walkAt = new Set();
  for (let i = 0; i < 1024 && walks < G.rimWalk.max; i++) { if (!rimAt(i) || gorge[i] !== 2 || used.has(i)) continue; const x = i % 32, y = (i - x) / 32;
    for (const [dx, dy] of [[1, 0], [0, 1]]) { if (walks >= G.rimWalk.max) break; const run = []; let X = x + dx, Y = y + dy;
      while (X >= 1 && Y >= 1 && X <= 30 && Y <= 30 && run.length <= G.rimWalk.maxRun && E(idx(X, Y)) <= G.rim - LANDFORM_DECKS.clear && gorge[idx(X, Y)] !== 1 && !used.has(idx(X, Y))) { run.push(idx(X, Y)); X += dx; Y += dy; }
      if (!run.length || run.length > G.rimWalk.maxRun || !inGrid(X, Y) || !rimAt(idx(X, Y)) || gorge[idx(X, Y)] !== 2) continue;
      if (run.some((q) => N4.some(([ex, ey]) => { const qx = q % 32 + ex, qy = (q - q % 32) / 32 + ey; return inGrid(qx, qy) && walkAt.has(idx(qx, qy)); }))) continue; // never side by side with another walkway
      const rail = (h(`walk-rail${i}${dx}`) % 1000) / 1000 < G.rimWalk.rail, d = landDeck(rx, ry, "catwalk", base + decks.length, G.rim, run, { axis: dx ? "x" : "y", ...(rail ? { rail: true } : {}), group: `gorge-walk${base}-${walks}` });
      if (!landDeckFits(map, d, prior.concat(decks))) continue; decks.push(d); for (const q of run) { used.add(q); walkAt.add(q); } walks++; } }
  // wall ledges: over the floor at a wall's foot whose top is north, east or west of it, in runs along the wall
  let ledges = 0;
  for (const [dx, dy] of [[0, -1], [1, 0], [-1, 0]]) { const foot = new Uint8Array(1024), along = dx ? [0, 1] : [1, 0];
    for (let i = 0; i < 1024; i++) { if (!floor(i) || used.has(i) || mask[i]) continue; const x = i % 32, y = (i - x) / 32; if (!inGrid(x + dx, y + dy)) continue; const a = idx(x + dx, y + dy); if (gorge[a] === 2 && E(a) >= G.rim - 1 && !T[a].blocked) foot[i] = 1; }
    for (let i = 0; i < 1024 && ledges < G.ledge.max; i++) { if (!foot[i]) continue; const x = i % 32, y = (i - x) / 32, px = x - along[0], py = y - along[1]; if (inGrid(px, py) && foot[idx(px, py)]) continue;
      const run = []; for (let k = 0; k < G.ledge.maxRun; k++) { const X = x + along[0] * k, Y = y + along[1] * k; if (!inGrid(X, Y) || !foot[idx(X, Y)]) break; run.push(idx(X, Y)); }
      if (run.length < G.ledge.minRun || (G.ledge.every > 1 && (h(`ledge${i}`) % G.ledge.every) === 0)) continue; const plank = (h(`wall-walk${i}`) % 1000) / 1000 < G.ledge.plank, d = landDeck(rx, ry, plank ? "catwalk" : "ledge", base + decks.length, G.ledge.level, run, plank ? { axis: dx ? "y" : "x", group: `gorge-wall${base}-${ledges}` } : {}); if (!landDeckFits(map, d, prior.concat(decks))) continue; /* a plank walkway along the wall (open: off it toward the wall is the Grip's) or a ledge of rock */ decks.push(d); ledges++; for (const j of run) used.add(j); } }
  let kept = decks.length ? keepReachedDecks(map, assignLandTiers(decks, prior), { grip: true, walls }).filter((d) => decks.includes(d)) : [];
  if (butteCells.length) { const on = new Set(kept.filter((d) => d.level >= G.rim - 1).flatMap((d) => d.cells)); let back = 0; // a butte no kept bridge reaches goes back to the floor
    for (const cells of butteCells) { if (cells.some((j) => N4.some(([dx, dy]) => { const X = j % 32 + dx, Y = (j - j % 32) / 32 + dy; return inGrid(X, Y) && on.has(idx(X, Y)); }))) continue;
      for (const j of cells) { Object.assign(T[j], { elev: 0, kind: butteWas.get(j) }); delete T[j].gorgeWall; delete T[j].gorgeWas; gorge[j] = 1; } buttes--; back++; }
    if (back) kept = kept.length ? keepReachedDecks(map, assignLandTiers(kept.map((d) => { const q = { ...d }; delete q.tier; return q; }), prior), { grip: true, walls }) : kept; }
  if (kept.length) map.canopyDecks = [...(Array.isArray(map.canopyDecks) ? map.canopyDecks : []), ...kept];
  // the dig points: floor at a wall's foot, open, under no deck, clear of every object
  const under = new Set(kept.flatMap((d) => d.cells)), taken = new Set((map.objects || []).map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const feet = []; for (let i = 0; i < 1024; i++) { if (!floor(i) || under.has(i) || taken.has(i) || mask[i]) continue; const x = i % 32, y = (i - x) / 32; if (x < 3 || y < 3 || x > 28 || y > 28) continue;
    if (N4.some(([dx, dy]) => gorge[idx(x + dx, y + dy)] === 2 && E(idx(x + dx, y + dy)) >= G.rim - 1)) feet.push(i); }
  feet.sort((a, b) => (h(`foot${a}`) % 9973) - (h(`foot${b}`) % 9973));
  const rec = { floor: 0, rim: 0, bridges: kept.filter((d) => d.group?.startsWith("gorge-bridge") && d.kind === "catwalk").length, arches: kept.filter((d) => d.kind === "arch").length, ledges: kept.filter((d) => d.kind === "ledge" || d.group?.startsWith("gorge-wall")).length, walks: kept.filter((d) => d.group?.startsWith("gorge-walk")).length, buttes };
  for (let i = 0; i < 1024; i++) { if (floor(i)) rec.floor++; else if (GORGE_RIMS.has(T[i].kind)) rec.rim++; }
  if (feet.length && (h("dig") % 1000) / 1000 < G.dig.chance && !map.objects.some((o) => o.kind === "digSpot")) { const i = feet[0]; map.objects.push({ id: `dig-spot-${rx}-${ry}`, kind: "digSpot", name: "Disturbed earth", x: i % 32, y: (i - i % 32) / 32, state: "buried", actions: ["dig"], gorge: true }); rec.dig = { x: i % 32, y: (i - i % 32) / 32 }; }
  const far = feet.find((i) => !rec.dig || Math.hypot(i % 32 - rec.dig.x, (i - i % 32) / 32 - rec.dig.y) >= 4);
  if (far != null && (h("delve") % 1000) / 1000 < G.delve.chance) rec.delve = { x: far % 32, y: (far - far % 32) / 32 };
  if (map.greatCanyon) { for (const k of ["bridges", "arches", "ledges", "walks"]) rec[k] += map.greatCanyon[k] || 0; rec.dig ||= map.greatCanyon.dig; rec.delve ||= map.greatCanyon.delve; } // a second canyon in a section (two regions' meet): the decks of both
  map.greatCanyon = rec;
}
// The Frozen Sea (landscape version 31; the daily world-regions work, Tim 2026-10-29: "beautiful collections of regions... rich and
// vibrant, as I explore it, of course without decreasing performance"; his list: "a great ice world"). Bare ground in a frozen sea is laid
// as pack ice. One world field (`floesAt`, a few lattice and noise reads a tile): the sea is broken into plates (`plate`: one site per
// `cell`×`cell` tiles, jittered), and a tile's `seam` is half the gap between its nearest two sites, so the seams are the plates' edges.
// Where one world noise rises (`lead`) a seam is open black water (`leadWater`, blocked, never lethal) and where another rises within it
// the lead has refrozen thin enough to walk (`nilasIce`); elsewhere the plates have crushed into a pressure ridge (`hummockIce`, level 1,
// its crest `ridgeIce`, level 2). Some plates (`berg.chance`, by the plate's own lattice value) hold an iceberg frozen in, a dome stepping
// up a level every `berg.step` tiles in to a snow crown (`bergIce`, then `bergSnow` from `berg.snow`); some others (`pen.chance`) are a field of penitentes,
// blades of ice on every other tile both ways (`penitente`, blocked) standing in hard snow. The rest is floe ice (`floeIce`) with wind-cut
// snow (`sastrugiSnow`) and clear black ice (`blackIce`) where noises rise. Neighbouring sections in the same region agree at their edge.
// Every step is one level (as applyFells), so a jump climbs every edge and no drop hurts. A lead is laid only where it cuts no ground off
// from the ground it lay on (joined both ways before it, by the real movement rules, so a part the plaza reaches only once the passes after
// open a way is kept whole too): where one would, the shortest run of it refreezes into a crossing. A blade
// stands only with all eight neighbours open and level (so a way always runs round it), and the field is checked as a whole. The plaza,
// the exit causeways, the border, the rocks and every placed object keep firm ice under them; trees do not grow on the sea and go; a
// hamlet keeps the colours but no heights, leads or blades. Now and then (`cache.chance`) a cache is frozen into the highest iceberg crown
// the plaza reaches. Balance in this table and REGIONS_V31. Generation only: nothing is animated, no weather of its own; the ice is drawn
// once into the ground cache.
export const FLOES = {
  plate: { cell: 13, jitter: .85 },
  lead: { width: .8, scale: 23, above: .47 },
  nilas: { scale: 4.4, above: .76 },
  ridge: { width: 1.35, crest: .55 },
  berg: { chance: .3, radius: [4.6, 7.4], step: 1.1, levels: 4, snow: 3 },
  pen: { chance: .2, inset: 1.6, max: 90 },
  crust: { scale: 3.3, above: .6 },
  black: { scale: 7.5, above: .7 },
  cache: { chance: .45, minLevel: 3, name: "A cache frozen into the iceberg's crown" },
};
const floeStates = { seed: undefined, sx: 0, sy: 0, kind: 0 };
function floeKeys(seed) { if (floeStates.seed !== seed) Object.assign(floeStates, { seed, sx: latticeState(`${seed}:floes:sx`), sy: latticeState(`${seed}:floes:sy`), kind: latticeState(`${seed}:floes:kind`) }); return floeStates; }
// The natural ice at a world tile (its middle): its level (before the sweeps), kind, family (0 flat, 1 ridge, 2 berg) and seam. Pure.
export function floesAt(seed, gx, gy) {
  const F = FLOES, C = F.plate.cell, J = F.plate.jitter, K = floeKeys(seed), px = gx + .5, py = gy + .5, cx = Math.floor(px / C), cy = Math.floor(py / C);
  let d1 = Infinity, d2 = Infinity, bx = 0, by = 0, sx = 0, sy = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const qx = cx + i, qy = cy + j, x = (qx + .5 + (latticeAt(K.sx, qx, qy) - .5) * J) * C, y = (qy + .5 + (latticeAt(K.sy, qx, qy) - .5) * J) * C, d = Math.hypot(px - x, py - y);
    if (d < d1) { d2 = d1; d1 = d; bx = qx; by = qy; sx = x; sy = y; } else if (d < d2) d2 = d; }
  const seam = (d2 - d1) / 2, open = valueNoise(`${seed}:floes:lead`, px / F.lead.scale, py / F.lead.scale) > F.lead.above;
  if (open && seam < F.lead.width) return { level: 0, kind: valueNoise(`${seed}:floes:nilas`, px / F.nilas.scale, py / F.nilas.scale) > F.nilas.above ? "nilasIce" : "leadWater", fam: 0, seam };
  if (!open && seam < F.ridge.width) { const level = seam < F.ridge.crest ? 2 : 1; return { level, kind: level === 2 ? "ridgeIce" : "hummockIce", fam: 1, seam }; }
  const roll = latticeAt(K.kind, bx, by), B = F.berg;
  if (roll < B.chance) { const rad = B.radius[0] + roll / B.chance * (B.radius[1] - B.radius[0]), d = Math.hypot(px - sx, py - sy);
    if (d < rad) { const level = Math.min(B.levels, 1 + Math.floor((rad - d) / B.step)); return { level, kind: level >= B.snow ? "bergSnow" : "bergIce", fam: 2, seam }; } }
  else if (roll < B.chance + F.pen.chance && seam > F.pen.inset) return { level: 0, kind: (gx & 1) === 0 && (gy & 1) === 0 ? "penitente" : "sastrugiSnow", fam: 0, seam };
  const kind = valueNoise(`${seed}:floes:black`, px / F.black.scale, py / F.black.scale) > F.black.above ? "blackIce" : valueNoise(`${seed}:floes:crust`, px / F.crust.scale, py / F.crust.scale) > F.crust.above ? "sastrugiSnow" : "floeIce";
  return { level: 0, kind, fam: 0, seam };
}
const FLOE_KIND = (fam, level) => fam === 2 ? (level >= FLOES.berg.snow ? "bergSnow" : level > 0 ? "bergIce" : "floeIce") : fam === 1 ? (level >= 2 ? "ridgeIce" : level > 0 ? "hummockIce" : "floeIce") : null;
const N8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
const inGrid = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 32;
// The parts of a section's open ground that are joined both ways (each step at most one level, or a slope; no thin wall between): a part
// number for each walkable tile, -1 for the rest. Pure.
function floeParts(map, walls = false) {
  const T = map.tiles, part = new Int16Array(1024).fill(-1), q = new Int16Array(1024); let n = 0;
  for (let s0 = 0; s0 < 1024; s0++) { if (part[s0] >= 0 || !walkable(T[s0])) continue; part[s0] = n; let head = 0, tail = 0; q[tail++] = s0;
    while (head < tail) { const i = q[head++], a = T[i], x = i % 32, y = (i - x) / 32;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (!inGrid(nx, ny)) continue; const j = idx(nx, ny), b = T[j]; if (part[j] >= 0 || !walkable(b)) continue;
        if (Math.abs((b.elev || 0) - (a.elev || 0)) > 1 && !a.slope && !b.slope) continue; if (walls && sideWalled(a, b, dx, dy)) continue; part[j] = n; q[tail++] = j; } }
    n++; }
  return part;
}
function applyFloes(map, seed, rx, ry, held, hamlet, walls = false) {
  // the protected ground, less the trees and rocks: the ice runs on where they stood
  const mask = protectedMask(map, { decor: false }); for (let i = 0; i < 1024; i++) if (held[i] && !mask[i] && map.tiles[i].landscape) mask[i] = 1;
  const F = FLOES, T = map.tiles, lv = new Int8Array(1024).fill(-1), fam = new Uint8Array(1024), want = new Uint8Array(1024), mine = []; let touched = 0; // lv: each tile's level (-1: not ours); want: 1 a lead, 2 a blade
  for (const t of T) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y; if (regionTile(seed, gx, gy, 31).type !== REGIONS_V31.to) continue;
    const i = idx(t.x, t.y), a = floesAt(seed, gx, gy), hold = hamlet || mask[i], firm = a.kind === "leadWater" || a.kind === "penitente" ? (a.kind === "penitente" ? "sastrugiSnow" : "nilasIce") : a.kind;
    Object.assign(t, { kind: hold && a.fam ? "floeIce" : firm, landscape: "floes", elev: 0, detail: terraceDetail(gx, gy) }); touched++;
    lv[i] = hold ? 0 : a.level; fam[i] = hold ? 0 : a.fam; if (!hold) want[i] = a.kind === "leadWater" ? 1 : a.kind === "penitente" ? 2 : 0;
    if (!mask[i]) mine.push(t);
  }
  if (!touched) return 0;
  map.floes = true; for (const t of T) { const i = idx(t.x, t.y); if (held[i] && !mask[i] && t.landscape === "floes") held[i] = 0; } // so the passes after (ensureClimbable) keep its heights too
  map.objects = (map.objects || []).filter((o) => !(o.kind === "tree" && T[idx(Math.round(o.x), Math.round(o.y))]?.landscape === "floes")); // no tree grows on the sea
  for (let pass = 0, changed = true; changed && pass < 8; pass++) { changed = false; // every step is one level (as applyFells)
    for (let k = 0; k < 2048; k++) { const i = k < 1024 ? k : 2047 - k; if (lv[i] <= 0) continue; const x = i % 32, y = (i - x) / 32; let lo = 99;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const j = idx(nx, ny), n = T[j], e = lv[j] >= 0 ? lv[j] : !n.blocked && !LETHAL_KINDS.has(n.kind) ? n.elev || 0 : 99; if (e < lo) lo = e; }
      if (lv[i] > lo + 1) { lv[i] = lo + 1; changed = true; } } }
  for (let i = 0; i < 1024; i++) if (lv[i] >= 0) { const t = T[i]; t.elev = lv[i]; const k = FLOE_KIND(fam[i], lv[i]); if (k) t.kind = k; } // the kind follows the level the sweeps left
  if (hamlet || !mine.length) return touched;
  const busy = new Set((map.objects || []).concat(map.enemySpawns || []).map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const start = { x: 16, y: 16 }, both = () => { const go = reachableFrom(map, 32, 32, start, walls), back = canReturnTo(map, 32, 32, start, walls); for (let i = 0; i < 1024; i++) go[i] &= back[i]; return go; };
  // Ground joined both ways (a step of at most one level, no thin wall) before the leads and blades must stay joined after them, whether
  // or not the plaza reaches it yet: the passes after (cohereSection, ensureReturnable) may open the way to it.
  const before = floeParts(map, walls), splits = (now) => { const first = new Int16Array(1024).fill(-1); for (let i = 0; i < 1024; i++) { const a = before[i], b = now[i]; if (a < 0 || b < 0) continue; if (first[a] < 0) first[a] = b; else if (first[a] !== b) return a; } return -1; };
  // the leads: open water where the field says so, but never cutting ground off; where they would, the shortest run between the parts refreezes
  const leads = mine.filter((t) => want[idx(t.x, t.y)] === 1 && !t.elev && !busy.has(idx(t.x, t.y)));
  if (leads.length) { for (const t of leads) { t.kind = "leadWater"; t.blocked = true; }
    for (let round = 0, now = floeParts(map, walls), part = splits(now); part >= 0; round++, now = floeParts(map, walls), part = splits(now)) {
      // the biggest piece of the split part, then a breadth-first walk over the lead from it to the first tile of another piece; that run refreezes
      const size = new Map(); for (let i = 0; i < 1024; i++) if (before[i] === part && now[i] >= 0) size.set(now[i], (size.get(now[i]) || 0) + 1);
      let main = -1, most = -1; for (const [k, n] of size) if (n > most || (n === most && k < main)) { main = k; most = n; }
      const from = new Int16Array(1024).fill(-2), q = []; let end = -1;
      for (const t of leads) { const i = idx(t.x, t.y); if (t.kind === "leadWater" && N4.some(([dx, dy]) => inGrid(t.x + dx, t.y + dy) && now[idx(t.x + dx, t.y + dy)] === main)) { from[i] = -1; q.push(i); } }
      for (let k = 0; k < q.length && end < 0; k++) { const i = q[k], x = i % 32, y = (i - x) / 32;
        for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (!inGrid(nx, ny)) continue; const j = idx(nx, ny);
          if (before[j] === part && now[j] >= 0 && now[j] !== main) { end = i; break; }
          if (from[j] === -2 && T[j].kind === "leadWater" && T[j].landscape === "floes") { from[j] = i; q.push(j); } } }
      if (end < 0 || round >= 24) { for (const t of leads) if (t.kind === "leadWater") { t.kind = "nilasIce"; t.blocked = false; } break; } // no way found: the whole lead refreezes
      for (let i = end; i >= 0; i = from[i]) { T[i].kind = "nilasIce"; T[i].blocked = false; }
    } }
  // the penitentes: a blade only with all eight neighbours open and level, then the field checked as a whole (blade by blade if it fails)
  const open8 = (t) => t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31 && N8.every(([dx, dy]) => { const n = T[idx(t.x + dx, t.y + dy)]; return !n.blocked && !LETHAL_KINDS.has(n.kind) && !n.elev && !n.slope && !n.structure && !n.buildingId && want[idx(n.x, n.y)] !== 2; });
  const h = (k) => hashSeed(`${seed}:floes:v1:${rx}:${ry}:${k}`), order = (key) => (p, q) => (h(`${key}${p.x},${p.y}`) % 9973) - (h(`${key}${q.x},${q.y}`) % 9973);
  const blades = mine.filter((t) => want[idx(t.x, t.y)] === 2 && !busy.has(idx(t.x, t.y)) && !t.blocked && !t.elev && open8(t)).sort(order("p")).slice(0, F.pen.max);
  if (blades.length) { for (const t of blades) { t.kind = "penitente"; t.blocked = true; }
    if (splits(floeParts(map, walls)) >= 0) { for (const t of blades) { t.kind = "sastrugiSnow"; t.blocked = false; }
      for (const t of blades) { t.kind = "penitente"; t.blocked = true; if (splits(floeParts(map, walls)) >= 0) { t.kind = "sastrugiSnow"; t.blocked = false; } } } }
  const seen = both(), ok = (t) => !t.blocked && seen[idx(t.x, t.y)] && t.x >= 2 && t.y >= 2 && t.x <= 29 && t.y <= 29 && !busy.has(idx(t.x, t.y));
  if ((h("cache") % 1000) / 1000 < F.cache.chance) {
    const crowns = mine.filter((t) => ok(t) && t.kind === "bergSnow" && (t.elev || 0) >= F.cache.minLevel), top = Math.max(0, ...crowns.map((t) => t.elev || 0)), best = crowns.filter((t) => (t.elev || 0) === top);
    if (best.length) { const at = best[h("cache-at") % best.length]; map.objects.push({ id: `floes-cache-${rx}-${ry}`, kind: "chest", name: F.cache.name, x: at.x, y: at.y, state: "closed", actions: ["open"], rewardSource: "chest" }); }
  }
  return touched;
}
// The Karst Jungle (landscape version 32; the daily world-regions work, Tim 2026-10-29: "beautiful collections of regions... rich and
// vibrant, as I explore it, of course without decreasing performance"; his list: "jungle"). Bare ground in a karst jungle is laid as a
// rainforest grown over limestone. One world field (`karstAt`, a few lattice and noise reads a tile, so neighbouring sections in the same
// region agree at their shared edge):
// - rivers wind along the region's bearing (`karstFlow`, 8 turns of a half turn), one every `river.period` tiles across it, swaying
//   (`river.sway`) and widening (`river.wide`): brown jungle water (`jungleRiver`, blocked, never lethal), crossed on liana bridges
//   (`lianaBridge`) where a noise along the river rises;
// - on a jittered lattice (`tower.cell`), some sites (`tower.chance`) raise a karst tower: a knot of limestone stepping up a level every
//   `tower.step` tiles in (its edge wobbling with a shared noise) to `tower.levels`, bare stone ledges (`karstStone`) and a mossy crown
//   (`karstMoss` from `tower.crown`); a share of them (`tower.spire`) have a bare pinnacle at the very top (`karstSpire`, blocked). Towers
//   that stand close merge into a ridge of them;
// - some others (`cenote.chance`) open a cenote: a round turquoise pool (`cenoteWater`, blocked, never lethal) ringed with pale rock
//   (`cenoteRim`);
// - the floor between is leaf litter (`rainLoam`), with fern brakes (`fernMoss`, walkable but slow: water-traversal.ts MIRE.slow) and
//   flowering orchid banks (`orchidMoss`) where their noises rise, and now and then a strangler fig (`stranglerFig`, blocked).
// Every step is one level (as applyFloes), so a jump climbs every ledge and no drop hurts. The water is laid only where it cuts no ground
// off from the ground it lay on (joined both ways before it, by the real movement rules): where it would, the shortest run of it becomes a
// crossing (a liana bridge over a river, stepping stones of rim in a cenote). A pinnacle or a fig stands only with all eight neighbours open
// and within a level (so a way always runs round it), and they are checked as a whole, then one by one. The plaza, the exit causeways, the
// border and every placed object keep firm level ground (a river under an exit lane is bridged); a hamlet keeps the colours but no heights,
// water, stands, trees or cache. Jungle trees (the Jungle's own, choppable; `trees`) grow on the open floor and the crowns; the section's
// own trees and rocks standing where water, a pinnacle or a fig will be go. Now and then (`cache.chance`) a cache lies on the highest
// tower crown the plaza reaches. Balance in this table and REGIONS_V32. Generation only: nothing is animated, no weather of its own; the
// ground is drawn once into the ground cache.
export const KARST = {
  flowTurns: 8,
  river: { period: 30, scale: 22, sway: 6, half: .7, wide: { scale: 12, add: .8 }, bridge: { scale: 7, above: .72 } },
  tower: { cell: 10, jitter: .8, chance: .5, radius: [3, 5.4], wobble: { scale: 2.1, amp: 1.1 }, step: .75, levels: 5, crown: 3, spire: .7, spireMax: 6 },
  cenote: { chance: .13, radius: [1.2, 2.3], rim: 1.1 },
  fern: { scale: 3.1, above: .6 },
  orchid: { scale: 4.3, above: .74 },
  fig: { chance: .035, max: 8 },
  trees: { density: .12, max: 40, forms: ["canopy", "canopy", "canopy", "spindle", "shrub"] },
  repairs: 24,
  cache: { chance: .45, minLevel: 3, name: "A cache in the karst tower's crown" },
};
const karstFlows = new Map();
export function karstFlow(seed, id) {
  const key = `${seed}:${id}`; let f = karstFlows.get(key); if (f) return f;
  const a = (hashSeed(`${seed}:karst:v1:${id}:flow`) % KARST.flowTurns) / KARST.flowTurns * Math.PI; f = { ux: Math.cos(a), uy: Math.sin(a) };
  if (karstFlows.size >= 1024) karstFlows.clear(); karstFlows.set(key, f); return f;
}
const karstStates = { seed: undefined, sx: 0, sy: 0, kind: 0, fig: 0, tree: 0 };
function karstKeys(seed) { if (karstStates.seed !== seed) Object.assign(karstStates, { seed, sx: latticeState(`${seed}:karst:sx`), sy: latticeState(`${seed}:karst:sy`), kind: latticeState(`${seed}:karst:kind`), fig: latticeState(`${seed}:karst:fig`), tree: latticeState(`${seed}:karst:tree`) }); return karstStates; }
// The natural ground at a world tile (its middle), for a region flowing along `f`: its level (before the sweeps), kind and family (0 the
// floor, 1 a tower, 2 a river, 3 a cenote). Pure.
export function karstAt(seed, f, gx, gy) {
  const K = KARST, R = K.river, px = gx + .5, py = gy + .5, u = px * f.ux + py * f.uy, v = -px * f.uy + py * f.ux;
  const w = v - (valueNoise(`${seed}:karst:sway`, u / R.scale, .5) - .5) * 2 * R.sway, k = Math.round(w / R.period), a = Math.abs(w - k * R.period);
  if (a <= R.half + valueNoise(`${seed}:karst:wide`, u / R.wide.scale, k * 3.1) * R.wide.add) return { level: 0, kind: valueNoise(`${seed}:karst:bridge`, u / R.bridge.scale, k * 7.3) > R.bridge.above ? "lianaBridge" : "jungleRiver", fam: 2 };
  const T = K.tower, C = K.cenote, S = karstKeys(seed), cx = Math.floor(px / T.cell), cy = Math.floor(py / T.cell), wob = (valueNoise(`${seed}:karst:wobble`, px / T.wobble.scale, py / T.wobble.scale) - .5) * 2 * T.wobble.amp;
  let level = 0, spire = false, pool = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const qx = cx + i, qy = cy + j, roll = latticeAt(S.kind, qx, qy); if (roll >= T.chance + C.chance) continue;
    const sx = (qx + .5 + (latticeAt(S.sx, qx, qy) - .5) * T.jitter) * T.cell, sy = (qy + .5 + (latticeAt(S.sy, qx, qy) - .5) * T.jitter) * T.cell, d = Math.hypot(px - sx, py - sy);
    if (roll < T.chance) { const reach = T.radius[0] + roll / T.chance * (T.radius[1] - T.radius[0]) + wob - d; if (reach <= 0) continue;
      const l = Math.min(T.levels, 1 + Math.floor(reach / T.step)); if (l > level || (l === level && d < .71)) { level = l; spire = l >= T.crown && d < .71 && roll < T.chance * T.spire; } }
    else { const rad = C.radius[0] + (roll - T.chance) / C.chance * (C.radius[1] - C.radius[0]); if (d < rad) pool = 2; else if (d < rad + C.rim && !pool) pool = 1; } }
  if (level > 0) return { level, kind: spire ? "karstSpire" : level >= T.crown ? "karstMoss" : "karstStone", fam: 1 };
  if (pool) return { level: 0, kind: pool === 2 ? "cenoteWater" : "cenoteRim", fam: 3 };
  if (latticeAt(S.fig, gx, gy) < K.fig.chance) return { level: 0, kind: "stranglerFig", fam: 0 };
  const kind = valueNoise(`${seed}:karst:fern`, px / K.fern.scale, py / K.fern.scale) > K.fern.above ? "fernMoss" : valueNoise(`${seed}:karst:orchid`, px / K.orchid.scale, py / K.orchid.scale) > K.orchid.above ? "orchidMoss" : "rainLoam";
  return { level: 0, kind, fam: 0 };
}
const KARST_KIND = (fam, level) => fam === 1 ? (level >= KARST.tower.crown ? "karstMoss" : level > 0 ? "karstStone" : "rainLoam") : null;
const KARST_FIRM = { jungleRiver: "lianaBridge", cenoteWater: "cenoteRim", karstSpire: "karstMoss", stranglerFig: "rainLoam" }; // what a held tile, or a crossing, is laid as instead
const KARST_WET = (t) => t.landscape === "karst" && (t.kind === "jungleRiver" || t.kind === "cenoteWater");
function applyKarst(map, seed, rx, ry, held, hamlet, walls = false) {
  // the protected ground, less the trees and rocks: the jungle runs on where they stood
  const mask = protectedMask(map, { decor: false }); for (let i = 0; i < 1024; i++) if (held[i] && !mask[i] && map.tiles[i].landscape) mask[i] = 1;
  const K = KARST, T = map.tiles, lv = new Int8Array(1024).fill(-1), fam = new Uint8Array(1024), want = new Uint8Array(1024), mine = []; let touched = 0, fid = null, flow = null; // lv: each tile's level (-1: not ours); want: 1 water, 2 a pinnacle, 3 a fig
  for (const t of T) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y, r = regionTile(seed, gx, gy, 32); if (r.type !== REGIONS_V32.to) continue;
    if (r.id !== fid) { fid = r.id; flow = karstFlow(seed, r.id); }
    const i = idx(t.x, t.y), a = karstAt(seed, flow, gx, gy), hold = hamlet || mask[i];
    Object.assign(t, { kind: hamlet && a.fam === 2 ? "rainLoam" : hold && a.fam === 1 ? "rainLoam" : KARST_FIRM[a.kind] || a.kind, landscape: "karst", elev: 0, detail: terraceDetail(gx, gy) }); touched++;
    lv[i] = hold ? 0 : a.level; fam[i] = hold ? 0 : a.fam; if (!hold) want[i] = a.kind === "jungleRiver" || a.kind === "cenoteWater" ? 1 : a.kind === "karstSpire" ? 2 : a.kind === "stranglerFig" ? 3 : 0;
    if (!mask[i]) mine.push(t);
  }
  if (!touched) return 0;
  map.karst = true; for (const t of T) { const i = idx(t.x, t.y); if (held[i] && !mask[i] && t.landscape === "karst") held[i] = 0; } // so the passes after (ensureClimbable) keep its heights too
  map.objects = (map.objects || []).filter((o) => { if (!DECOR.has(o.kind)) return true; const i = idx(Math.round(o.x), Math.round(o.y)); return !(T[i]?.landscape === "karst" && want[i]); }); // no tree or rock where water or a stand will be
  for (let pass = 0, changed = true; changed && pass < 8; pass++) { changed = false; // every step is one level (as applyFloes)
    for (let k = 0; k < 2048; k++) { const i = k < 1024 ? k : 2047 - k; if (lv[i] <= 0) continue; const x = i % 32, y = (i - x) / 32; let lo = 99;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const j = idx(nx, ny), n = T[j], e = lv[j] >= 0 ? lv[j] : !n.blocked && !LETHAL_KINDS.has(n.kind) ? n.elev || 0 : 99; if (e < lo) lo = e; }
      if (lv[i] > lo + 1) { lv[i] = lo + 1; changed = true; } } }
  for (let i = 0; i < 1024; i++) if (lv[i] >= 0) { const t = T[i]; t.elev = lv[i]; const k = KARST_KIND(fam[i], lv[i]); if (k) t.kind = k; } // the kind follows the level the sweeps left
  if (hamlet || !mine.length) return touched;
  const busy = new Set((map.objects || []).concat(map.enemySpawns || []).map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const start = { x: 16, y: 16 }, both = () => { const go = reachableFrom(map, 32, 32, start, walls), back = canReturnTo(map, 32, 32, start, walls); for (let i = 0; i < 1024; i++) go[i] &= back[i]; return go; };
  // Ground joined both ways before the water and the stands must stay joined after them (floeParts, as the Frozen Sea's leads).
  const before = floeParts(map, walls), splits = (now) => { const first = new Int16Array(1024).fill(-1); for (let i = 0; i < 1024; i++) { const a = before[i], b = now[i]; if (a < 0 || b < 0) continue; if (first[a] < 0) first[a] = b; else if (first[a] !== b) return a; } return -1; };
  const cross = (t) => { t.kind = KARST_FIRM[t.kind]; t.blocked = false; };
  // the water: rivers and cenote pools where the field says so, never cutting ground off; where they would, the shortest run of it becomes a crossing
  const wet = mine.filter((t) => want[idx(t.x, t.y)] === 1 && !t.elev && !busy.has(idx(t.x, t.y)));
  if (wet.length) { for (const t of wet) { t.kind = fam[idx(t.x, t.y)] === 2 ? "jungleRiver" : "cenoteWater"; t.blocked = true; }
    for (let round = 0, now = floeParts(map, walls), part = splits(now); part >= 0; round++, now = floeParts(map, walls), part = splits(now)) {
      const size = new Map(); for (let i = 0; i < 1024; i++) if (before[i] === part && now[i] >= 0) size.set(now[i], (size.get(now[i]) || 0) + 1);
      let main = -1, most = -1; for (const [k, n] of size) if (n > most || (n === most && k < main)) { main = k; most = n; }
      const from = new Int16Array(1024).fill(-2), q = []; let end = -1;
      for (const t of wet) { const i = idx(t.x, t.y); if (KARST_WET(t) && N4.some(([dx, dy]) => inGrid(t.x + dx, t.y + dy) && now[idx(t.x + dx, t.y + dy)] === main)) { from[i] = -1; q.push(i); } }
      for (let k = 0; k < q.length && end < 0; k++) { const i = q[k], x = i % 32, y = (i - x) / 32;
        for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (!inGrid(nx, ny)) continue; const j = idx(nx, ny);
          if (before[j] === part && now[j] >= 0 && now[j] !== main) { end = i; break; }
          if (from[j] === -2 && KARST_WET(T[j])) { from[j] = i; q.push(j); } } }
      if (end < 0 || round >= K.repairs) { for (const t of wet) if (KARST_WET(t)) cross(t); break; } // no way found: all of it is crossed
      for (let i = end; i >= 0; i = from[i]) cross(T[i]);
    } }
  // the pinnacles and the figs: each only with all eight neighbours open and within a level, then checked as a whole (one by one if that fails)
  const h = (k) => hashSeed(`${seed}:karst:v1:${rx}:${ry}:${k}`), order = (key) => (p, q) => (h(`${key}${p.x},${p.y}`) % 9973) - (h(`${key}${q.x},${q.y}`) % 9973);
  const open8 = (t) => t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31 && N8.every(([dx, dy]) => { const n = T[idx(t.x + dx, t.y + dy)]; return !n.blocked && !LETHAL_KINDS.has(n.kind) && Math.abs((n.elev || 0) - (t.elev || 0)) <= 1 && !n.slope && !n.structure && !n.buildingId && want[idx(n.x, n.y)] < 2; });
  const stand = (w, kind, max) => { const list = mine.filter((t) => want[idx(t.x, t.y)] === w && !busy.has(idx(t.x, t.y)) && !t.blocked && !t.slope && (w !== 2 || (t.elev || 0) >= K.tower.crown) && open8(t)).sort(order(kind)).slice(0, max); if (!list.length) return;
    const firm = list.map((t) => t.kind); for (const t of list) { t.kind = kind; t.blocked = true; }
    if (splits(floeParts(map, walls)) >= 0) { list.forEach((t, k) => { t.kind = firm[k]; t.blocked = false; });
      list.forEach((t, k) => { t.kind = kind; t.blocked = true; if (splits(floeParts(map, walls)) >= 0) { t.kind = firm[k]; t.blocked = false; } }); } };
  stand(2, "karstSpire", K.tower.spireMax); stand(3, "stranglerFig", K.fig.max);
  const seen = both(), ok = (t) => !t.blocked && seen[idx(t.x, t.y)] && t.x >= 2 && t.y >= 2 && t.x <= 29 && t.y <= 29 && !busy.has(idx(t.x, t.y));
  if ((h("cache") % 1000) / 1000 < K.cache.chance) {
    const crowns = mine.filter((t) => ok(t) && t.kind === "karstMoss" && (t.elev || 0) >= K.cache.minLevel), top = Math.max(0, ...crowns.map((t) => t.elev || 0)), best = crowns.filter((t) => (t.elev || 0) === top);
    if (best.length) { const at = best[h("cache-at") % best.length]; map.objects.push({ id: `karst-cache-${rx}-${ry}`, kind: "chest", name: K.cache.name, x: at.x, y: at.y, state: "closed", actions: ["open"], rewardSource: "chest" }); busy.add(idx(at.x, at.y)); }
  }
  // jungle trees (the Jungle's own: choppable, drawn by their form) on the open floor and the crowns
  const S = karstKeys(seed), TR = K.trees, grove = [];
  for (const t of mine) { if (t.blocked || t.slope || busy.has(idx(t.x, t.y)) || t.x < 1 || t.y < 1 || t.x > 30 || t.y > 30 || !(t.kind === "rainLoam" || t.kind === "fernMoss" || t.kind === "orchidMoss" || t.kind === "karstMoss")) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y; if (latticeAt(S.tree, gx, gy) < TR.density) grove.push([t, latticeAt(S.tree, gy, gx)]); }
  grove.sort((a, b) => a[1] - b[1] || a[0].y - b[0].y || a[0].x - b[0].x);
  for (const [t, v] of grove.slice(0, TR.max)) { const form = TR.forms[Math.floor(v * 9973) % TR.forms.length]; map.objects.push({ id: `karstwood-${rx}-${ry}-${t.x}-${t.y}`, kind: "tree", x: t.x, y: t.y, state: "standing", actions: ["cut", "ignite"], environmental: true, forest: true, jungle: true, vegetationForm: form, scale: form === "canopy" ? 1.35 : form === "shrub" ? .8 : 1.15 }); }
  return touched;
}
// The Karst Jungle's tall towers (landscape version 33; Tim, 2026-12-02: "The spires and towers aren't nearly tall enough"; tall
// karst towers about four tiles across that you climb, their tops tiered "one block a bit higher than the next", a place "to jump
// around and use Aerial Step and Rift Step to manoeuvre between towers"; and "The game is about death... if you fall off the bridge,
// if you fall off the edge, you're gonna die"). Ground first seen at version 33 in the karst jungle keeps version 32's floor (the same
// rivers along the bearing crossed by liana bridges, fern brakes, orchid banks, strangler figs, jungle trees), with in place of the
// low stepped knolls:
// - on a lattice of `tower.cell` tiles (so a section holds whole cells and no tower crosses a border), some cells (`tower.chance`)
//   raise a karst tower of `tower.sizes` tiles (four or five a side), set back at least a tile from its cell's edge, so two towers in
//   neighbouring cells stand `2` to `6` tiles apart: the gaps the Wayfarer leaps with Aerial Step or Rift Step. The tower is climbed by
//   a switchback of one-level steps over every tile of it (`karstCell`: along each row from the south row northward, or along each
//   column from one side across), starting at a corner on its south face, each step one jump up (a share, `tower.landing`, are flat
//   landings, never so many that the tower stands under `tower.minTop` levels): a 4x4 tower tops out about 15 levels up, a 5x5 about
//   23 (the most is `maxLevel`; the great trees' crowns reach 30). The last `tower.mossTiers` steps are the mossy summit tiers
//   (`karstMoss`), the rest bare limestone ledges (`karstStone`). On a switchback every higher step lies north of or beside the one
//   before (a column climbed southward rises one level a tile), so the ordinary view never hides a step behind a taller one. Off any
//   ledge but the lowest it is a long way down: the game's own falls (game.ts FALL, landscape.ts fallDamage: 4 levels or more kill) apply.
//   Tim, 2026-12-03, added two more kinds (`tower.forms` mixes all three by the cell's hash): a spiral, whose steps wind round the
//   tower and round its back, hidden in the ordinary view behind its own taller core until the Wayfarer climbs there and the tiles
//   round her are drawn through (landscape-render.ts drawKarstBehind); and mobility towers (`lift`, `leap`, `chain`), "a playground"
//   whose summit no walk or ordinary running jump reaches (`karstOrdinaryReach`, which is generous: any jump of up to three tiles to
//   a level at most one up). Their chains: a two-level break (an aimed Rift Step's rise, constellation.ts RIFT_AIM.rise, or a wall
//   cling, echoes.ts WALL_CLING), a three-tile gap to a crown a level higher (Aerial Step's held air and a jump from it, or a Rift Step
//   of four tiles' reach), or both. A mobility tower stands `tower.clear` tiles from any other (so no neighbour's steps lead onto it),
//   no bridge is strung to it, and most (`cache.crown`) hold a cache on the summit (`KARST_CROWN_CACHE`; never joined by a causeway).
// - some others (`cenote.chance`) open a cenote at the cell's middle;
// - between two towers whose facing steps stand within a level of each other and at least `bridge.minLevel` up, across `bridge.gap`
//   tiles of open floor, a liana bridge may be strung at height (`lianaSkyBridge`, floating: karstSpan); `bridge.rail` of them are
//   railed (karstRail: canStep never lets anyone step off one sideways), the rest are not, and a step off one is a fall.
// A tower stands only whole, on open floor with a tile of floor round it (no water, protected ground, object or creature), and only
// where its foot joins the plaza both ways and no ground joined before is cut off by it; a bridge only where it cuts nothing off and
// leaves every tower's foot joined (a mobility tower's own tiles are left out of that split test, its crown standing apart on purpose).
// So every exit, the summit cache and every summit but a mobility tower's are reached by walking and jumping one level at a time, and
// every way down is the stair (or a fall, by choice). Creatures do not climb the towers (they are design ground: creatureSpot). A cache
// (`cache.chance`) lies on the highest summit reached. Balance in this table and REGIONS_V33. Generation only; nothing per frame.
export const KARST_V33 = {
  version: 33, maxLevel: 25,
  tower: { cell: 8, chance: .72, sizes: [[4, 4, 4], [4, 5, 2], [5, 4, 2], [5, 5, 1]], landing: .08, minTop: 12, mossTiers: 4,
    // Tim, 2026-12-03: three kinds mixed by the cell's hash. The switchbacks (rows, cols); spirals round a core that hides their back in
    // the ordinary view (renderer.ts drawKarstBehind shows the Wayfarer's steps there); and mobility towers, whose summit no walk or
    // ordinary jump reaches: `lift` breaks the stair with `lift.rise`-level steps (an aimed Rift Step's rise; a wall cling), `leap`
    // is a stair and a crown `leap.gap` tiles apart (Aerial Step and a jump, or a Rift Step of `leap.gap + 1` reach), `chain` both.
    forms: { rows: .225, cols: .225, spiral: .3, lift: .1, leap: .08, chain: .07 },
    lift: { at: [.45, .75], rise: 2, twoFrom: 20 }, leap: { gap: 3, strip: 2, depths: [4, 5] }, clear: 3 },
  cenote: { chance: .12, jitter: .3, radius: [1.2, 2.3], rim: 1.1 },
  bridge: { minLevel: 5, gap: [2, 6], max: 4, tries: 12, rail: .5 },
  pinnacle: { chance: .012, max: 6 },
  fig: { chance: .03, max: 8 },
  trees: { density: .1, max: 32, forms: ["canopy", "canopy", "canopy", "spindle", "shrub"] },
  cache: { chance: .6, name: "A cache on a karst tower's summit", crown: .8, crownName: "A cache on a karst crown no stair reaches" },
};
const karstCells = new Map();
// A lattice cell of the karst field (version 33): a tower (its world corner x, y, size w by d, its climb `path` of [dx, dy] from the
// corner, the level of each step, the summit's level `top`), a cenote (its middle x, y and radius r), or nothing. Pure.
export function karstCell(seed, cx, cy, version = 33) {
  const v47 = version >= KARST_V47.version, key = v47 ? `${seed}:${cx}:${cy}:47` : `${seed}:${cx}:${cy}`; let c = karstCells.get(key); if (c) return c; // KARST_V47: the forms' own shares (more mobility towers)
  const T = KARST_V33.tower, C = KARST_V33.cenote, h = (k) => (hashSeed(`${seed}:karst:v33:${cx}:${cy}:${k}`) % 10007) / 10007, role = h("role");
  if (role < T.chance) {
    let pick = h("size") * T.sizes.reduce((n, s) => n + s[2], 0), w = 4, d = 4; for (const [a, b, wt] of T.sizes) { if ((pick -= wt) < 0) { w = a; d = b; break; } }
    const FORMS = v47 ? KARST_V47.forms : T.forms; let f = h("form") * Object.values(FORMS).reduce((n, v) => n + v, 0), form = "rows"; for (const [k, v] of Object.entries(FORMS)) { if ((f -= v) < 0) { form = k; break; } }
    const flip = h("flip") < .5, path = [], jumps = []; // jumps: the steps (by index) that rise more than a level, or cross a gap
    const zig = (rows, W, D, x0 = 0) => { if (rows) for (let r = 0; r < D; r++) { const y = D - 1 - r, east = (r % 2 === 0) !== flip; for (let k = 0; k < W; k++) path.push([x0 + (east ? k : W - 1 - k), y]); } // from the south row northward
      else for (let q = 0; q < W; q++) { const x = x0 + (flip ? W - 1 - q : q), north = q % 2 === 0; for (let k = 0; k < D; k++) path.push([x, north ? D - 1 - k : k]); } }; // column by column from one side
    if (form === "leap" || form === "chain") { // a stair strip, a gap, a crown strip: each climbed up one column and down the next (never hidden), the crown one level over the stair's top
      const L = T.leap; d = L.depths[Math.floor(h("depth") * L.depths.length)]; w = L.strip * 2 + L.gap;
      for (const x0 of [0, L.strip + L.gap]) { if (x0) jumps.push(path.length); for (let q = 0; q < L.strip; q++) { const north = q % 2 === 0; for (let k = 0; k < d; k++) path.push([x0 + q, north ? d - 1 - k : k]); } }
      if (form === "chain") jumps.unshift(d); // the stair's second column starts a Rift Step up
    } else if (form === "spiral") { // round and round inward from the south-west (or south-east) corner: the far side of each turn lies behind the core
      let x0 = 0, y0 = 0, x1 = w - 1, y1 = d - 1; const mx = (x) => (flip ? w - 1 - x : x);
      while (x0 <= x1 && y0 <= y1) { for (let x = x0; x <= x1; x++) path.push([mx(x), y1]); for (let y = y1 - 1; y >= y0; y--) path.push([mx(x1), y]);
        if (y0 < y1) for (let x = x1 - 1; x >= x0; x--) path.push([mx(x), y0]); if (x0 < x1) for (let y = y0 + 1; y < y1; y++) path.push([mx(x0), y]); x0++; y0++; x1--; y1--; }
    } else { zig(form === "rows" || (form === "lift" && h("lrows") < .5), w, d); if (form === "lift") { const at = T.lift.at.slice(0, path.length >= T.lift.twoFrom ? 2 : 1); for (const a of at) jumps.push(Math.round(a * (path.length - 1))); } }
    const rise = (k) => (jumps.includes(k) ? (form === "leap" || (form === "chain" && k !== d) ? 1 : T.lift.rise) : 1);
    let over = path.reduce((n, _, k) => n + (k ? rise(k) : 1), 0) - KARST_V33.maxLevel; // too tall: that many flat landings, low down
    const levels = []; let lv = 1, flat = 0; const most = path.length - T.minTop, mob = form === "lift" || form === "leap" || form === "chain";
    for (let k = 0; k < path.length; k++) { if (k > 0) { if (!jumps.includes(k) && k < path.length - 1 && (over > 0 || (!mob && flat < most && h(`land${k}`) < T.landing))) { flat++; over--; } else lv += rise(k); } levels.push(lv); }
    const ox = 1 + Math.floor(h("ox") * Math.max(0, T.cell - w - 1)), oy = 1 + Math.floor(h("oy") * Math.max(0, T.cell - d - 1));
    c = { kind: "tower", x: cx * T.cell + ox, y: cy * T.cell + oy, w, d, form, mob, jumps, path, levels, top: lv };
  } else if (role < T.chance + C.chance) c = { kind: "cenote", x: (cx + .5 + (h("cx") - .5) * 2 * C.jitter) * T.cell, y: (cy + .5 + (h("cy") - .5) * 2 * C.jitter) * T.cell, r: C.radius[0] + h("r") * (C.radius[1] - C.radius[0]) };
  else c = { kind: "none" };
  if (karstCells.size >= 4096) karstCells.clear(); karstCells.set(key, c); return c;
}
// The karst floor at a world tile (version 33), for a region flowing along `f`: its kind and family (0 the floor, 2 a river, 3 a
// cenote); the towers are laid over it by applyKarst33. The rivers are version 32's (karstAt). Pure.
export function karstFloorAt(seed, f, gx, gy, cellOf = (cx, cy) => karstCell(seed, cx, cy)) {
  const K = KARST_V33, R = KARST.river, px = gx + .5, py = gy + .5, u = px * f.ux + py * f.uy, v = -px * f.uy + py * f.ux;
  const w = v - (valueNoise(`${seed}:karst:sway`, u / R.scale, .5) - .5) * 2 * R.sway, k = Math.round(w / R.period), a = Math.abs(w - k * R.period);
  if (a <= R.half + valueNoise(`${seed}:karst:wide`, u / R.wide.scale, k * 3.1) * R.wide.add) return { kind: valueNoise(`${seed}:karst:bridge`, u / R.bridge.scale, k * 7.3) > R.bridge.above ? "lianaBridge" : "jungleRiver", fam: 2 };
  const cx = Math.floor(px / K.tower.cell), cy = Math.floor(py / K.tower.cell); let pool = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const c = cellOf(cx + i, cy + j); if (c.kind !== "cenote") continue; const d = Math.hypot(px - c.x, py - c.y); if (d < c.r) pool = 2; else if (d < c.r + K.cenote.rim && !pool) pool = 1; }
  if (pool) return { kind: pool === 2 ? "cenoteWater" : "cenoteRim", fam: 3 };
  const S = karstKeys(seed);
  if (latticeAt(S.fig, gx, gy) < K.fig.chance) return { kind: "stranglerFig", fam: 0 };
  if (latticeAt(S.fig, gy, gx) < K.pinnacle.chance) return { kind: "karstSpire", fam: 0 };
  const kind = valueNoise(`${seed}:karst:fern`, px / KARST.fern.scale, py / KARST.fern.scale) > KARST.fern.above ? "fernMoss" : valueNoise(`${seed}:karst:orchid`, px / KARST.orchid.scale, py / KARST.orchid.scale) > KARST.orchid.above ? "orchidMoss" : "rainLoam";
  return { kind, fam: 0 };
}
// What walking and ordinary running jumps reach from `start` (version 33's mobility towers must stay out of it): a step by canStep (a
// jump climbs a level), or a running jump straight over one or two tiles of anything onto ground at most a level higher (game.ts
// JUMP: a running jump clears two tiles at height, not three). Over-generous on purpose (no fall is judged), so what it misses no
// walk reaches. Bounded: 1,024 tiles, twelve moves each.
export const KARST_CROWN_CACHE = "karst-crown-cache-"; // the id prefix of a cache on a mobility tower's summit
export function karstOrdinaryReach(map, start, walls = false) {
  const T = map.tiles, seen = new Uint8Array(1024), q = [idx(start.x, start.y)], ok = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind); seen[q[0]] = 1;
  for (let k = 0; k < q.length; k++) { const i = q[k], x = i % 32, y = (i - x) / 32, L = T[i].elev || 0;
    for (const [dx, dy] of N4) for (let n = 1; n <= 3; n++) { const nx = x + dx * n, ny = y + dy * n; if (!inGrid(nx, ny)) break; const j = idx(nx, ny); if (seen[j] || !ok(T[j])) continue;
      if ((T[j].elev || 0) > L + 1 || (n === 1 && walls && sideWalled(T[i], T[j], dx, dy))) continue; seen[j] = 1; q.push(j); } }
  return seen;
}
const KARST_FIRM33 = { jungleRiver: "lianaBridge", cenoteWater: "cenoteRim", karstSpire: "rainLoam", stranglerFig: "rainLoam" }; // a held tile, or a crossing
const KARST_FLOOR = new Set(["rainLoam", "fernMoss", "orchidMoss"]);
function applyKarst33(map, seed, rx, ry, held, hamlet, walls = false, version = 33) {
  const v46 = version >= KARST_V46.version, decks = [], deckTiles = new Set(), deckTower = new Map(); // KARST_V46: the land decks laid (spans, catwalks, ledges), the tiles under them, each deck's towers
  const mask = protectedMask(map, { decor: false }); for (let i = 0; i < 1024; i++) if (held[i] && !mask[i] && map.tiles[i].landscape) mask[i] = 1;
  const K = KARST_V33, T = map.tiles, ours = new Uint8Array(1024), fam = new Uint8Array(1024), want = new Uint8Array(1024), mine = []; let touched = 0, fid = null, flow = null; // want: 1 water, 2 a pinnacle, 3 a fig
  const CS = K.tower.cell, C0x = Math.floor(rx * 32 / CS) - 1, C0y = Math.floor(ry * 32 / CS) - 1, CN = 32 / CS + 2, cells = new Array(CN * CN);
  const cell = (cx, cy) => { const i = cx - C0x, j = cy - C0y; if (i < 0 || j < 0 || i >= CN || j >= CN) return karstCell(seed, cx, cy, version); return cells[j * CN + i] ||= karstCell(seed, cx, cy, version); };
  for (const t of T) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y, r = regionTile(seed, gx, gy, 33); if (r.type !== REGIONS_V33.to) continue;
    if (r.id !== fid) { fid = r.id; flow = karstFlow(seed, r.id); }
    const i = idx(t.x, t.y), a = karstFloorAt(seed, flow, gx, gy, cell), hold = hamlet || mask[i];
    Object.assign(t, { kind: hamlet && a.fam === 2 ? "rainLoam" : KARST_FIRM33[a.kind] || a.kind, landscape: "karst", elev: 0, detail: terraceDetail(gx, gy) }); touched++;
    ours[i] = 1; fam[i] = hold ? 0 : a.fam; if (!hold) want[i] = a.kind === "jungleRiver" || a.kind === "cenoteWater" ? 1 : a.kind === "karstSpire" ? 2 : a.kind === "stranglerFig" ? 3 : 0;
    if (!mask[i]) mine.push(t);
  }
  if (!touched) return 0;
  map.karst = true; for (const t of T) { const i = idx(t.x, t.y); if (held[i] && !mask[i] && t.landscape === "karst") held[i] = 0; } // so the passes after (ensureClimbable) keep its heights too
  if (hamlet || !mine.length) return touched;
  const busy = new Set((map.objects || []).filter((o) => !DECOR.has(o.kind)).concat(map.enemySpawns || []).map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const start = { x: 16, y: 16 }, both = () => { const go = reachableFrom(map, 32, 32, start, walls), back = canReturnTo(map, 32, 32, start, walls); for (let i = 0; i < 1024; i++) go[i] &= back[i]; return go; };
  const splits = (base, now) => { const first = new Int16Array(1024).fill(-1); for (let i = 0; i < 1024; i++) { const a = base[i], b = now[i]; if (a < 0 || b < 0) continue; if (first[a] < 0) first[a] = b; else if (first[a] !== b) return a; } return -1; };
  const cross = (t) => { t.kind = KARST_FIRM33[t.kind]; t.blocked = false; };
  // the water, as version 32: rivers and pools where the field says so, never cutting ground off; where they would, the shortest run of it becomes a crossing
  const before = floeParts(map, walls), wet = mine.filter((t) => want[idx(t.x, t.y)] === 1 && !busy.has(idx(t.x, t.y)));
  if (wet.length) { for (const t of wet) { t.kind = fam[idx(t.x, t.y)] === 2 ? "jungleRiver" : "cenoteWater"; t.blocked = true; }
    for (let round = 0, now = floeParts(map, walls), part = splits(before, now); part >= 0; round++, now = floeParts(map, walls), part = splits(before, now)) {
      const size = new Map(); for (let i = 0; i < 1024; i++) if (before[i] === part && now[i] >= 0) size.set(now[i], (size.get(now[i]) || 0) + 1);
      let main = -1, most = -1; for (const [k, n] of size) if (n > most || (n === most && k < main)) { main = k; most = n; }
      const from = new Int16Array(1024).fill(-2), q = []; let end = -1;
      for (const t of wet) { const i = idx(t.x, t.y); if (KARST_WET(t) && N4.some(([dx, dy]) => inGrid(t.x + dx, t.y + dy) && now[idx(t.x + dx, t.y + dy)] === main)) { from[i] = -1; q.push(i); } }
      for (let k = 0; k < q.length && end < 0; k++) { const i = q[k], x = i % 32, y = (i - x) / 32;
        for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (!inGrid(nx, ny)) continue; const j = idx(nx, ny);
          if (before[j] === part && now[j] >= 0 && now[j] !== main) { end = i; break; }
          if (from[j] === -2 && KARST_WET(T[j])) { from[j] = i; q.push(j); } } }
      if (end < 0 || round >= KARST.repairs) { for (const t of wet) if (KARST_WET(t)) cross(t); break; } // no way found: all of it is crossed
      for (let i = end; i >= 0; i = from[i]) cross(T[i]);
    } }
  // the towers: whole, on open floor with a tile of floor round each, never cutting ground off, each foot joined to the plaza both ways
  const h = (k) => hashSeed(`${seed}:karst:v33:${rx}:${ry}:${k}`), order = (key) => (p, q) => (h(`${key}${p.x},${p.y}`) % 9973) - (h(`${key}${q.x},${q.y}`) % 9973);
  const floorOk = (i) => ours[i] && !mask[i] && !busy.has(i) && !T[i].blocked && !T[i].elev && !T[i].karstTower && !T[i].karstSpan && KARST_FLOOR.has(T[i].kind);
  const apronOk = (i) => { const t = T[i]; return !t.blocked && !LETHAL_KINDS.has(t.kind) && !(t.elev || 0) && !t.slope && !t.karstTower && !t.karstSpan && !t.structure && !t.buildingId; }; // a tower's foot: level open ground (a lane or the plaza will do)
  const footOk = (i) => ours[i] && !mask[i] && !busy.has(i) && !(T[i].elev || 0) && !T[i].karstTower && !T[i].karstSpan; // a tower may stand in a river or a pool (Tim: "towers ... rising out of the jungle"), never on protected ground
  const towers = [];
  const dreaming = dreamsHere(seed, rx, ry, DREAM_VERSION, K.version); // the Far Sleep paves a dreaming section flat (applyDream): no tower there, as no great tree (TREES_V18)
  if (!dreaming) for (let cy = C0y + 1; cy < C0y + CN - 1; cy++) for (let cx = C0x + 1; cx < C0x + CN - 1; cx++) { const c = cell(cx, cy); if (c.kind !== "tower") continue;
    // its own place in the cell first, then the others in the cell (in a hashed order) where protected ground is in the way
    const cx0 = cx * CS - rx * 32, cy0 = cy * CS - ry * 32, spots = [[c.x - rx * 32, c.y - ry * 32]];
    for (let oy = 1; oy <= CS - c.d - 1; oy++) for (let ox = 1; ox <= CS - c.w - 1; ox++) if (cx0 + ox !== spots[0][0] || cy0 + oy !== spots[0][1]) spots.push([cx0 + ox, cy0 + oy]);
    const rest = spots.slice(1).sort((p, q) => (h(`spot${cx},${cy}:${p}`) % 9973) - (h(`spot${cx},${cy}:${q}`) % 9973));
    for (const [x0, y0] of [spots[0], ...rest]) { if (x0 < 1 || y0 < 1 || x0 + c.w - 1 > 30 || y0 + c.d - 1 > 30) continue;
      let ok = apronOk(idx(x0 + c.path[0][0], y0 + c.d)); for (let y = y0; y < y0 + c.d && ok; y++) for (let x = x0; x < x0 + c.w && ok; x++) if (!footOk(idx(x, y))) ok = false;
      // a mobility tower stands `tower.clear` tiles from any other (an ordinary running jump clears two): nothing but its own chain leads up
      if (ok) ok = !towers.some((o) => (o.c.mob || c.mob) && Math.max(o.x0 - (x0 + c.w), x0 - (o.x0 + o.c.w), o.y0 - (y0 + c.d), y0 - (o.y0 + o.c.d)) < K.tower.clear);
      if (ok) { towers.push({ c, x0, y0, id: towers.length + 1, tiles: c.path.map(([x, y]) => idx(x0 + x, y0 + y)), foot: idx(x0 + c.path[0][0], y0 + c.d), on: false, firm: null }); break; } } }
  const lay = (tw, on) => { if (on === tw.on) return; tw.on = on;
    if (on) { tw.firm = tw.tiles.map((i) => [T[i].kind, want[i], T[i].blocked]); tw.tiles.forEach((i, k) => { const t = T[i], L = tw.c.levels[k]; t.kind = L > tw.c.top - K.tower.mossTiers ? "karstMoss" : "karstStone"; t.elev = L; t.blocked = false; t.karstTower = tw.id; want[i] = 0; }); }
    else tw.tiles.forEach((i, k) => { const t = T[i]; t.kind = tw.firm[k][0]; want[i] = tw.firm[k][1]; t.blocked = tw.firm[k][2]; t.elev = 0; delete t.karstTower; }); };
  // (a mobility tower's own tiles are left out of the split test: its crown is meant to stand apart from the ground it rose from)
  const parts = () => { const p = floeParts(map, walls); for (const tw of towers) if (tw.on && tw.c.mob) for (const i of tw.tiles) p[i] = -1; return p; };
  if (towers.length) { const pre = floeParts(map, walls); for (const tw of towers) lay(tw, true);
    if (splits(pre, parts()) >= 0) { for (const tw of towers) lay(tw, false); for (const tw of towers) { lay(tw, true); if (splits(pre, parts()) >= 0) lay(tw, false); } }
    const seen = both(); for (const tw of towers) if (tw.on && !seen[tw.tiles[0]]) lay(tw, false);
    // a mobility tower's summit must stay out of reach of walking and ordinary running jumps (karstOrdinaryReach); one that is not goes
    if (towers.some((tw) => tw.on && tw.c.mob)) { const walk = karstOrdinaryReach(map, start, walls); for (const tw of towers) if (tw.on && tw.c.mob && walk[tw.tiles[tw.tiles.length - 1]]) lay(tw, false); } }
  const laid = towers.filter((tw) => tw.on), towerOf = new Int16Array(1024).fill(-1); laid.forEach((tw, n) => tw.tiles.forEach((i) => { towerOf[i] = n; }));
  const feet = new Set(laid.map((tw) => tw.foot));
  // the liana bridges at height: across open floor between two towers' facing steps within a level of each other, cutting nothing off
  const spans = [];
  for (const tw of laid) for (const i of tw.tiles) { const ax = i % 32, ay = (i - ax) / 32, La = T[i].elev; if (La < K.bridge.minLevel || tw.c.mob) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) { const run = []; let x = ax + dx, y = ay + dy;
      while (inGrid(x, y) && run.length <= K.bridge.gap[1] && towerOf[idx(x, y)] < 0) { run.push(idx(x, y)); x += dx; y += dy; }
      if (!inGrid(x, y) || run.length < K.bridge.gap[0] || run.length > K.bridge.gap[1]) continue; const j = idx(x, y), other = towerOf[j]; if (other < 0 || other === towerOf[i]) continue;
      const Lb = T[j].elev; if (laid[other].c.mob || Math.abs(La - Lb) > run.length + 1 || Lb < K.bridge.minLevel || run.some((q) => feet.has(q) || !floorOk(q))) continue;
      spans.push({ x: ax, y: ay, run, levels: run.map((_, k) => La + Math.round((Lb - La) * (k + 1) / (run.length + 1))), axis: dx ? "x" : "y", pair: `${Math.min(towerOf[i], other)}:${Math.max(towerOf[i], other)}` }); } }
  const paired = new Set(); let bridges = 0, rails = 0, tries = 0;
  for (const s of spans.sort(order("span"))) { if (bridges >= K.bridge.max || tries >= K.bridge.tries) break; if (paired.has(s.pair) || s.run.some((q) => !floorOk(q))) continue; tries++;
    if (v46) { // KARST_V46: the same span strung as land decks (a run of each level), the floor under it left as it is
      const rail = (h(`rail${s.x},${s.y}${s.axis}`) % 1000) / 1000 < K.bridge.rail, parts = landDeckRuns(rx, ry, "span", decks.length, s.run, s.levels, { axis: s.axis, ...(rail ? { rail: true } : {}), group: `span${bridges}` });
      if (!parts.every((d) => landDeckFits(map, d, decks))) continue;
      for (const d of parts) { decks.push(d); deckTower.set(d, s.pair.split(":").map(Number)); for (const q of d.cells) deckTiles.add(q); }
      paired.add(s.pair); bridges++; if (rail) rails++; continue; }
    const pre = floeParts(map, walls), firm = s.run.map((q) => [T[q].kind, want[q]]), rail = (h(`rail${s.x},${s.y}${s.axis}`) % 1000) / 1000 < K.bridge.rail;
    for (const [k, q] of s.run.entries()) { Object.assign(T[q], { kind: "lianaSkyBridge", elev: s.levels[k], karstSpan: true, bridgeAxis: s.axis }); if (rail) T[q].karstRail = true; want[q] = 0; }
    const seen = splits(pre, floeParts(map, walls)) < 0 ? both() : null;
    if (!seen || laid.some((tw) => !seen[tw.tiles[0]])) { s.run.forEach((q, k) => { const t = T[q]; t.kind = firm[k][0]; want[q] = firm[k][1]; t.elev = 0; delete t.karstSpan; delete t.bridgeAxis; delete t.karstRail; }); continue; }
    paired.add(s.pair); bridges++; if (rail) rails++; }
  // the pinnacles and the figs on the floor: each only with all eight neighbours open, level and clear of the towers, then checked as a whole (one by one if that fails)
  if (v46) layKarstDecks46(map, laid, towerOf, decks, deckTiles, deckTower, h, rx, ry, version);
  const near = (t) => N8.some(([dx, dy]) => { const n = T[idx(t.x + dx, t.y + dy)]; return n.karstTower || n.karstSpan || deckTiles.has(idx(n.x, n.y)); }) || feet.has(idx(t.x, t.y)) || deckTiles.has(idx(t.x, t.y)); // KARST_V46: nothing stands under a deck
  const open8 = (t) => t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31 && !near(t) && N8.every(([dx, dy]) => { const n = T[idx(t.x + dx, t.y + dy)]; return !n.blocked && !LETHAL_KINDS.has(n.kind) && !(n.elev || 0) && !n.slope && !n.structure && !n.buildingId && want[idx(n.x, n.y)] < 2; });
  const stand = (w, kind, max) => { const list = mine.filter((t) => want[idx(t.x, t.y)] === w && !busy.has(idx(t.x, t.y)) && !t.blocked && !(t.elev || 0) && KARST_FLOOR.has(t.kind) && open8(t)).sort(order(kind)).slice(0, max); if (!list.length) return;
    const pre = floeParts(map, walls), firm = list.map((t) => t.kind); for (const t of list) { t.kind = kind; t.blocked = true; }
    if (splits(pre, floeParts(map, walls)) >= 0) { list.forEach((t, k) => { t.kind = firm[k]; t.blocked = false; });
      list.forEach((t, k) => { t.kind = kind; t.blocked = true; if (splits(pre, floeParts(map, walls)) >= 0) { t.kind = firm[k]; t.blocked = false; } }); } };
  stand(2, "karstSpire", K.pinnacle.max); stand(3, "stranglerFig", K.fig.max);
  // no tree or rock where water, a stand, a tower or a bridge now is
  map.objects = (map.objects || []).filter((o) => { if (!DECOR.has(o.kind)) return true; const t = T[idx(Math.round(o.x), Math.round(o.y))]; return !(t?.landscape === "karst" && (t.blocked || (t.elev || 0) > 0 || t.karstSpan || deckTiles.has(idx(t.x, t.y)))); });
  // a cache on the highest summit reached both ways
  const seen = both();
  if ((h("cache") % 1000) / 1000 < K.cache.chance) {
    const tops = laid.map((tw) => T[tw.tiles[tw.tiles.length - 1]]).filter((t) => seen[idx(t.x, t.y)] && !busy.has(idx(t.x, t.y))), top = Math.max(0, ...tops.map((t) => t.elev || 0)), best = tops.filter((t) => (t.elev || 0) === top);
    if (best.length) { const at = best[h("cache-at") % best.length]; map.objects.push({ id: `karst-cache-${rx}-${ry}`, kind: "chest", name: K.cache.name, x: at.x, y: at.y, state: "closed", actions: ["open"], rewardSource: "chest" }); busy.add(idx(at.x, at.y)); }
  }
  // a cache on each mobility tower's summit (most of them): the reward for the chain that reaches it
  for (const tw of laid) { const at = T[tw.tiles[tw.tiles.length - 1]]; if (!tw.c.mob || busy.has(idx(at.x, at.y)) || (h(`crown${tw.id}`) % 1000) / 1000 >= K.cache.crown) continue;
    map.objects.push({ id: `${KARST_CROWN_CACHE}${rx}-${ry}-${at.x}-${at.y}`, kind: "chest", name: K.cache.crownName, x: at.x, y: at.y, state: "closed", actions: ["open"], rewardSource: "chest" }); busy.add(idx(at.x, at.y)); }
  // jungle trees (the Jungle's own) on the open floor, clear of the towers' feet and the bridges
  const S = karstKeys(seed), TR = K.trees, grove = [];
  for (const t of mine) { if (t.blocked || t.slope || (t.elev || 0) || busy.has(idx(t.x, t.y)) || t.x < 1 || t.y < 1 || t.x > 30 || t.y > 30 || !KARST_FLOOR.has(t.kind) || near(t)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y; if (latticeAt(S.tree, gx, gy) < TR.density) grove.push([t, latticeAt(S.tree, gy, gx)]); }
  grove.sort((a, b) => a[1] - b[1] || a[0].y - b[0].y || a[0].x - b[0].x);
  for (const [t, v] of grove.slice(0, TR.max)) { const form = TR.forms[Math.floor(v * 9973) % TR.forms.length]; map.objects.push({ id: `karstwood-${rx}-${ry}-${t.x}-${t.y}`, kind: "tree", x: t.x, y: t.y, state: "standing", actions: ["cut", "ignite"], environmental: true, forest: true, jungle: true, vegetationForm: form, scale: form === "canopy" ? 1.35 : form === "shrub" ? .8 : 1.15 }); }
  if (laid.length) { map.karstTowers = laid.length; const forms = {}; for (const tw of laid) forms[tw.c.form] = (forms[tw.c.form] || 0) + 1; map.karstForms = forms; } if (bridges) { map.karstBridges = bridges; if (rails) map.karstRails = rails; }
  if (v46 && decks.length) finishKarstDecks46(map, seed, rx, ry, laid, decks, deckTower, walls, version);
  return touched;
}
// The Karst Jungle's land decks (landscape version 46; traversal rework, round 5, Tim 2026-12-24: "new 3D places in the world"; falls
// lethal from five levels, two wall holds). Ground first seen at version 46 in the karst jungle keeps version 33's towers, floor, water,
// caches and trees exactly, with (landform-decks.ts LANDFORM_DECKS.karst, the shared deck rules):
// - the liana sky-bridges (KARST_V33.bridge's spans: the same towers, gaps and rails) strung as `span` decks, one a level along the
//   span, over a floor still walked under them (no tile is changed for them; nothing else stands under a deck);
// - railed `catwalk` decks across `catwalk.gap` tiles from a mobility tower's step to the facing step of the tower beside it (a level a
//   step along it at most), both `catwalk.minLevel` up or more; one that would open a mobility tower's summit to walking or an ordinary
//   running jump goes (the summit stays the chain's reward);
// - `ledge` decks on a tower's west, east and south faces (the north face is behind the tower in the ordinary view), every
//   `ledge.every` levels from `ledge.from` to `ledge.below` under the summit, each a run of `minRun` to `maxRun` cells beside tower
//   steps no more than a level under it (a wall to hold, or the stair to walk on from): the Grip's two holds climb three levels, so
//   from the floor, a ledge, the next ledge over it, the summit (cling 3, a ledge, cling 3); the Strider Rig's climb takes five;
// - a few creatures up on the decks (LANDFORM_DECKS.karst.life, canopy-life.js?v=r1553-cb112292b3d7's own: the canopy graph moves them).
// Every deck is kept only where its cells are reached from the plaza (walking, a level a jump, the Grip) and lead back to it without a
// fall of FALL_LETHAL levels (landform-decks.ts keepReachedDecks), and a mobility tower's summit stays out of reach of walking and
// running jumps over the decks. Generation only.
export const KARST_V46 = { version: 46 };
// Landscape 47 (round 5a's follow-up; Tim, 2026-12-24: "more stuff, so there can be catwalks between them. Some catwalks can be railed
// and some cannot have rails"): on ground first seen at 47 the karst's lattice cells raise mobility towers more often (`forms`, the
// shares karstCell rolls with; the same cells, roles and cenotes), and catwalks join any two towers whose facing steps are in reach
// (LANDFORM_DECKS.karst.catwalk47: not only a mobility tower's, never a pair a span already joins), a seeded share of them railed.
// Everything else is version 46's.
export const KARST_V47 = { version: 47, forms: { rows: .17, cols: .17, spiral: .24, lift: .16, leap: .14, chain: .12 } };
function layKarstDecks46(map, laid, towerOf, decks, deckTiles, deckTower, h, rx, ry, version = 46) {
  const KD = LANDFORM_DECKS.karst, T = map.tiles, v47 = version >= KARST_V47.version, CW = v47 ? { ...KD.catwalk, ...KD.catwalk47 } : KD.catwalk, LD = KD.ledge;
  const spanned = new Set(); if (v47) for (const [d, tw] of deckTower) if (d.kind === "span") spanned.add(`${Math.min(...tw)}:${Math.max(...tw)}`); // KARST_V47: a pair a span already joins
  const add = (d, towers) => { if (!landDeckFits(map, d, decks)) return false; decks.push(d); deckTower.set(d, towers); for (const q of d.cells) deckTiles.add(q); return true; };
  // catwalks between mobility towers
  let walks = 0; const paired = new Set();
  for (const [a, tw] of laid.entries()) { if (walks >= CW.max) continue;
    for (const i of tw.tiles) { const ax = i % 32, ay = (i - ax) / 32, La = T[i].elev || 0; if (La < CW.minLevel || walks >= CW.max) continue;
      for (const [dx, dy] of [[1, 0], [0, 1]]) { const run = []; let x = ax + dx, y = ay + dy;
        while (inGrid(x, y) && run.length <= CW.gap[1] && towerOf[idx(x, y)] < 0) { run.push(idx(x, y)); x += dx; y += dy; }
        if (!inGrid(x, y) || run.length < CW.gap[0] || run.length > CW.gap[1]) continue; const j = idx(x, y), b = towerOf[j], pair = `${Math.min(a, b)}:${Math.max(a, b)}`; if (b < 0 || b === a || !(v47 || tw.c.mob || laid[b].c.mob) || paired.has(pair) || spanned.has(pair)) continue;
        const Lb = T[j].elev || 0; if (Math.abs(La - Lb) > run.length + 1 || Lb < CW.minLevel || run.some((q) => deckTiles.has(q) || T[q].karstTower)) continue;
        const rail = !v47 || (h(`catwalk-rail${ax},${ay}${dx ? "x" : "y"}`) % 1000) / 1000 < CW.rail; // KARST_V47: a seeded share railed, the rest open
        const parts = landDeckRuns(rx, ry, "catwalk", decks.length, run, run.map((_, k) => La + Math.round((Lb - La) * (k + 1) / (run.length + 1))), { axis: dx ? "x" : "y", ...(rail ? { rail: true } : {}), group: `catwalk${walks}` }); // a level a step at most along it, as a span
        if (parts.every((d) => landDeckFits(map, d, decks.concat(parts.filter((q) => q !== d))))) { for (const d of parts) add(d, [a, b]); paired.add(`${Math.min(a, b)}:${Math.max(a, b)}`); walks++; } } } }
  // ledges on the towers' faces, every few levels, in a hashed order of towers
  let cells = 0; const faceOf = new Map(), order = laid.map((tw, n) => [n, h(`ledges${tw.x0},${tw.y0}`) % 9973]).sort((p, q) => p[1] - q[1] || p[0] - q[0]); // faceOf: an east or west face's ledge, its tower (KARST_V47's ledge catwalks)
  for (const [n] of order) { const tw = laid[n], x0 = tw.x0, y0 = tw.y0, w = tw.c.w, d = tw.c.d, top = tw.c.top; let own = 0;
    const faces = [{ cells: Array.from({ length: d }, (_, k) => [x0 - 1, y0 + k, x0, y0 + k]) }, { cells: Array.from({ length: d }, (_, k) => [x0 + w, y0 + k, x0 + w - 1, y0 + k]) }, { cells: Array.from({ length: w }, (_, k) => [x0 + k, y0 + d, x0 + k, y0 + d - 1]) }];
    for (let L = LD.from; L <= top - LD.below && cells < LD.max && own < LD.perTower; L += LD.every) for (const f of faces) {
      const ok = f.cells.map(([x, y, tx, ty]) => { if (!inGrid(x, y) || !inGrid(tx, ty)) return false; const i = idx(x, y); if (towerOf[i] >= 0 || deckTiles.has(i) && decks.some((q) => q.cells.includes(i) && Math.abs(q.level - L) < LANDFORM_DECKS.stack)) return false;
        if (N4.some(([ex, ey]) => inGrid(x + ex, y + ey) && towerOf[idx(x + ex, y + ey)] >= 0 && towerOf[idx(x + ex, y + ey)] !== n)) return false; // beside another tower
        return (T[idx(tx, ty)].elev || 0) >= L - 1; }); // the tower's step beside it: a wall to hold, or the stair within a level (never a drop into the tower)
      for (let a = 0; a < ok.length;) { if (!ok[a]) { a++; continue; } let b = a; while (b < ok.length && ok[b] && b - a < LD.maxRun) b++;
        let a0 = a, b0 = b; if (L > LD.from && b0 - a0 > LD.minRun) { if ((L / LD.every) % 2) b0--; else a0++; } // staggered: a ledge over another leaves a cell of it open at one end (the step down to it, a fall of `every` levels)
        if (b0 - a0 >= LD.minRun && cells + (b0 - a0) <= LD.max && own + (b0 - a0) <= LD.perTower) { const run = f.cells.slice(a0, b0).map(([x, y]) => idx(x, y)), d = landDeck(rx, ry, "ledge", decks.length, L, run); if (add(d, [n])) { cells += run.length; own += run.length; faceOf.set(d, { n, face: f === faces[0] ? "w" : f === faces[1] ? "e" : "s" }); } }
        a = b; } } }
  if (!v47) return;
  // KARST_V47: catwalks out from a tower's ledges (west, east or south face) straight across to the tower beside it: to a ledge of that
  // tower at its level, or to a step of it within a level; at the row (or column) of the ledge a hash picks, railed or open
  const LC = KD.ledgeCatwalk, ledgeAt = new Map(), perPair = new Map(), pairLevels = new Map(), walkCells = new Set(decks.filter((d) => d.kind === "catwalk").flatMap((d) => d.cells)); let joins = 0; // a pair of towers joined `perPair` times at most (a span or a step's catwalk at another height besides)
  for (const [d, f] of faceOf) for (const i of d.cells) { if (!ledgeAt.has(i)) ledgeAt.set(i, []); ledgeAt.get(i).push({ d, n: f.n }); } // a tile's ledges, one a level
  const outs = [...faceOf.entries()].sort((p, q) => (h(`ledge-walk${p[0].id}`) % 9973) - (h(`ledge-walk${q[0].id}`) % 9973));
  for (const [A, fa] of outs) { if (joins >= LC.max) break; const [dx, dy] = fa.face === "e" ? [1, 0] : fa.face === "w" ? [-1, 0] : [0, 1];
    const from = A.cells.slice().sort((p, q) => (h(`ledge-walk-at${p}`) % 9973) - (h(`ledge-walk-at${q}`) % 9973));
    for (const i0 of from) { const x0 = i0 % 32, y0 = (i0 - x0) / 32, run = []; let x = x0 + dx, y = y0 + dy, end = null;
      while (inGrid(x, y) && run.length <= LC.gap[1]) { const j = idx(x, y), Ls = ledgeAt.get(j); if (Ls) { const L = Ls.find((q) => q.d.level === A.level); end = L && L.n !== fa.n ? L.n : -1; break; } if (towerOf[j] >= 0) { end = towerOf[j] !== fa.n && Math.abs((T[j].elev || 0) - A.level) <= 1 ? towerOf[j] : -1; break; } if (deckTiles.has(j)) break; run.push(j); x += dx; y += dy; }
      if (end == null || end < 0 || run.length < LC.gap[0] || run.length > LC.gap[1]) continue; const pair = `${Math.min(fa.n, end)}:${Math.max(fa.n, end)}`; if ((perPair.get(pair) || 0) >= LC.perPair || pairLevels.get(pair)?.some((L) => Math.abs(L - A.level) < LANDFORM_DECKS.stack)) continue;
      if (run.some((q) => N4.some(([ex, ey]) => { const X = q % 32 + ex, Y = (q - q % 32) / 32 + ey; return inGrid(X, Y) && walkCells.has(idx(X, Y)); }))) continue; // never side by side with another catwalk
      const rail = (h(`ledge-walk-rail${i0}`) % 1000) / 1000 < LC.rail, d = landDeck(rx, ry, "catwalk", decks.length, A.level, run, { axis: dx ? "x" : "y", ...(rail ? { rail: true } : {}), group: `ledgewalk${joins}` });
      if (add(d, [fa.n, end])) { perPair.set(pair, (perPair.get(pair) || 0) + 1); pairLevels.set(pair, [...(pairLevels.get(pair) || []), A.level]); for (const q of run) walkCells.add(q); joins++; break; } } }
}
function finishKarstDecks46(map, seed, rx, ry, laid, decks, deckTower, walls, version = 46) {
  const v47 = version >= KARST_V47.version, cap = v47 ? LANDFORM_DECKS.cap47 : LANDFORM_DECKS.cap; let kept = assignLandTiers(decks.slice());
  kept = keepReachedDecks(map, kept, { grip: true, walls });
  // a mobility tower's summit stays out of reach of walking and running jumps (over the decks too): a deck that opens one goes with that tower's
  for (let round = 0; round < 8 && kept.length; round++) { const R = landDeckReach(map, { decks: kept, leap: true, walls }), open = laid.map((tw) => tw.c.mob && !!R.ground[tw.tiles[tw.tiles.length - 1]]);
    if (!open.some(Boolean)) break; const walksTo = v47 ? kept.filter((d) => d.kind === "catwalk" && (deckTower.get(d) || []).some((n) => open[n])) : []; // KARST_V47: the catwalks to it go first
    if (walksTo.length) { const gone = new Set(walksTo.map((d) => d.group)); kept = keepReachedDecks(map, kept.filter((d) => !(d.kind === "catwalk" && gone.has(d.group))), { grip: true, walls }); continue; }
    const next = kept.filter((d) => !(deckTower.get(d) || []).some((n) => open[n])); if (next.length === kept.length) { kept = kept.filter((d) => d.kind === "span"); continue; } kept = keepReachedDecks(map, next, { grip: true, walls }); }
  let n = 0; kept = kept.filter((d) => { if (n + d.cells.length > cap.cells) return false; n += d.cells.length; return true; }).slice(0, cap.decks);
  kept = keepReachedDecks(map, assignLandTiers(kept.map((d) => { const q = { ...d }; delete q.tier; return q; })), { grip: true, walls });
  if (!kept.length) return;
  map.canopyDecks = [...(Array.isArray(map.canopyDecks) ? map.canopyDecks : []), ...kept];
  const life = layLandDeckLife(map, seed, rx, ry, kept); if (life.length) map.canopyLife = [...(Array.isArray(map.canopyLife) ? map.canopyLife : []), ...life];
  const count = (k) => kept.filter((d) => d.kind === k).length; map.landDecks = { spans: new Set(kept.filter((d) => d.kind === "span").map((d) => d.group)).size, catwalks: count("catwalk"), ledges: count("ledge"), cells: kept.reduce((k, d) => k + d.cells.length, 0), life: life.length };
}
// The Lantern Wards (landscape version 34; the daily world-regions work, Tim 2026-10-29: "beautiful collections of regions... rich and
// vibrant, as I explore it, of course without decreasing performance"; his list: "living cities (towers, sky-bridges, enterable
// buildings)"). Every other idea on the list has a deep region of its own; the Upwells (tall-towers.ts) and the great buildings stand
// alone, one to a section at most. This is the city itself, far out: a still-lit city of lantern towers that nobody is seen to keep.
// Bare ground in the wards is laid on the world's own lattice of `cell`-tile blocks (so a section holds whole blocks, no tower crosses a
// border and neighbouring sections agree at their shared edge; `wardsCell`, `wardsFloorAt`, pure):
// - a cobbled street (`cityCobble`) runs round every block, two tiles wide where two blocks meet, so the wards read as a grid;
// - along one axis per region (`wardsAxis`), every `canal.every` blocks a canal (`canalWater`, blocked open water, never lethal) takes
//   the street's place, crossed by a stone bridge (`canalBridge`) where a cross street meets it (`canal.bridge` of them by hash);
// - a block is a tower (`roles.tower`), a square (`roles.square`: flagstones, `cityFlags`, round a fountain, `cityFountain`, blocked)
//   or a garden (`roles.garden`: lawn, `cityGrass`, with flower beds, `cityBloom`, and garden trees);
// - a tower block raises a lantern tower of `tower.sizes` tiles (four or five a side) on its flagged forecourt, set back at least a
//   tile from the block's edge, climbed by a switchback of one-level steps over every tile (rows from the south northward, or
//   columns from one side; as the Karst Jungle's, KARST_V33: no step is hidden behind a taller one south of it), from a level-1
//   step on its south face to a summit `tower.minTop` to `maxLevel` levels up. Its ledges are lit stone (`cityTower`, a face of
//   lit windows in the ordinary view), its landings little roof gardens (`cityTerrace`), its top `tower.roofTiers` steps verdigris
//   roofs (`cityRoof`). Off any ledge but the lowest it is a long way down: the game's own falls apply (4 levels or more kill).
// - between two towers whose facing steps stand within a level of each other and at least `bridge.minLevel` up, across `bridge.gap`
//   tiles of open street or forecourt, a covered sky-bridge may be strung (`citySkyBridge`, floating: `citySpan`); every one has a
//   balustrade (canStep never lets anyone step off one sideways), so a city bridge is a safe crossing at height.
// - lanterns on posts (`cityLamp`, blocked) stand at the forecourts' corners (`lamp.chance` of them) with every neighbour open.
// The water, the towers, the bridges, the fountains and the lamps are laid only where they cut no ground off (joined both ways before,
// by the real movement rules: floeParts); a canal where it would becomes a bridge on its shortest run; a tower stands only whole, on
// open level ground with its foot joined to the plaza both ways. The plaza, the exit causeways, the border and every placed object keep
// firm level ground (a canal there is bridged); a hamlet keeps the colours but no heights, water, stands, trees or cache. Creatures do not
// climb the towers (design ground: creatureSpot). A cache (`cache.chance`) lies on the highest summit reached. In a wards section the
// great buildings stand more often and are apartments (great-buildings.ts BUILDINGS.wards): the city's buildings you can go into.
// Balance in this table and REGIONS_V34. Generation only: nothing is animated (the windows and lanterns are painted into the ground
// cache), no weather of its own, nothing per frame.
export const WARDS = {
  version: 34, maxLevel: 22, cell: 8,
  roles: { tower: .58, square: .2, garden: .22 },
  tower: { sizes: [[4, 4, 4], [4, 5, 2], [5, 4, 2], [5, 5, 1]], landing: .1, minTop: 10, roofTiers: 3, forms: { rows: .5, cols: .5 } },
  canal: { every: 3, bridge: .5 },
  square: { fountain: .75 },
  garden: { bloom: { scale: 2.3, above: .62 }, trees: { density: .3, max: 18, forms: ["canopy", "spindle", "shrub", "spindle"] } },
  lamp: { chance: .5, max: 12 },
  bridge: { minLevel: 4, gap: [2, 6], max: 5, tries: 14 },
  repairs: 24,
  cache: { chance: .6, name: "A cache in a lantern tower's belfry" },
};
const wardsAxes = new Map();
// The axis a region's canals run along: "x" (east-west) or "y" (north-south), by the region's hash. Pure.
export function wardsAxis(seed, id) {
  const key = `${seed}:${id}`; let a = wardsAxes.get(key); if (a) return a;
  a = hashSeed(`${seed}:wards:v34:${id}:axis`) % 2 ? "y" : "x"; if (wardsAxes.size >= 1024) wardsAxes.clear(); wardsAxes.set(key, a); return a;
}
const wardsCells = new Map();
// A block of the wards (version 34): a tower (its world corner x, y, size w by d, form, its climb `path` of [dx, dy] from the corner and
// the level of each step, `flat` marking the landings, the summit's level `top`), a square (its fountain's world corner), or a garden. Pure.
export function wardsCell(seed, cx, cy) {
  const key = `${seed}:${cx}:${cy}`; let c = wardsCells.get(key); if (c) return c;
  const K = WARDS, T = K.tower, CS = K.cell, h = (k) => (hashSeed(`${seed}:wards:v34:${cx}:${cy}:${k}`) % 10007) / 10007, role = h("role");
  if (role < K.roles.tower) {
    let pick = h("size") * T.sizes.reduce((n, s) => n + s[2], 0), w = 4, d = 4; for (const [a, b, wt] of T.sizes) { if ((pick -= wt) < 0) { w = a; d = b; break; } }
    const form = h("form") < T.forms.rows ? "rows" : "cols", flip = h("flip") < .5, path = [];
    if (form === "rows") for (let r = 0; r < d; r++) { const y = d - 1 - r, east = (r % 2 === 0) !== flip; for (let k = 0; k < w; k++) path.push([east ? k : w - 1 - k, y]); } // from the south row northward
    else for (let q = 0; q < w; q++) { const x = flip ? w - 1 - q : q, north = q % 2 === 0; for (let k = 0; k < d; k++) path.push([x, north ? d - 1 - k : k]); } // column by column from one side
    let over = path.length - K.maxLevel; const levels = [], flat = []; let lv = 1, n = 0; const most = path.length - T.minTop;
    for (let k = 0; k < path.length; k++) { let f = false; if (k > 0) { if (k < path.length - 1 && (over > 0 || (n < most && h(`land${k}`) < T.landing))) { n++; over--; f = true; } else lv++; } levels.push(lv); flat.push(f); }
    const ox = 1 + Math.floor(h("ox") * Math.max(0, CS - w - 1)), oy = 1 + Math.floor(h("oy") * Math.max(0, CS - d - 1));
    c = { kind: "tower", x: cx * CS + ox, y: cy * CS + oy, w, d, form, path, levels, flat, top: lv };
  } else if (role < K.roles.tower + K.roles.square) c = { kind: "square", fountain: h("fountain") < K.square.fountain ? { x: cx * CS + 3, y: cy * CS + 3 } : null };
  else c = { kind: "garden" };
  if (wardsCells.size >= 4096) wardsCells.clear(); wardsCells.set(key, c); return c;
}
// The wards' floor at a world tile (version 34), for a region whose canals run along `axis`: its kind and family (0 the floor, 2 a canal,
// 3 a fountain, 4 a lamp). The towers are laid over it by applyWards. Pure.
export function wardsFloorAt(seed, axis, gx, gy, cellOf = (cx, cy) => wardsCell(seed, cx, cy)) {
  const K = WARDS, CS = K.cell, lx = ((gx % CS) + CS) % CS, ly = ((gy % CS) + CS) % CS, cx = Math.floor(gx / CS), cy = Math.floor(gy / CS);
  const edgeX = lx === 0 || lx === CS - 1, edgeY = ly === 0 || ly === CS - 1;
  // a canal runs where two rows (or columns) of blocks meet, every `canal.every` blocks; a cross street meeting it is a bridge (by hash)
  const across = axis === "x" ? ly : lx, line = axis === "x" ? cy + (ly === 0 ? 0 : 1) : cx + (lx === 0 ? 0 : 1), along = axis === "x" ? edgeX : edgeY;
  if ((across === 0 || across === CS - 1) && (((line % K.canal.every) + K.canal.every) % K.canal.every) === 0) {
    if (along) { const bx = axis === "x" ? cx + (lx === 0 ? 0 : 1) : line, by = axis === "x" ? line : cy + (ly === 0 ? 0 : 1); if ((hashSeed(`${seed}:wards:v34:bridge:${bx}:${by}`) % 1000) / 1000 < K.canal.bridge) return { kind: "canalBridge", fam: 0 }; }
    return { kind: "canalWater", fam: 2 };
  }
  if (edgeX || edgeY) return { kind: "cityCobble", fam: 0 };
  const c = cellOf(cx, cy);
  if (c.kind === "garden") return { kind: valueNoise(`${seed}:wards:bloom`, gx / K.garden.bloom.scale, gy / K.garden.bloom.scale) > K.garden.bloom.above ? "cityBloom" : "cityGrass", fam: 0 };
  if (c.kind === "square" && c.fountain && gx >= c.fountain.x && gx <= c.fountain.x + 1 && gy >= c.fountain.y && gy <= c.fountain.y + 1) return { kind: "cityFountain", fam: 3 };
  if ((lx === 1 || lx === CS - 2) && (ly === 1 || ly === CS - 2) && c.kind !== "garden" && (hashSeed(`${seed}:wards:v34:lamp:${gx}:${gy}`) % 1000) / 1000 < K.lamp.chance) return { kind: "cityLamp", fam: 4 };
  return { kind: "cityFlags", fam: 0 };
}
const WARDS_FIRM = { canalWater: "canalBridge", cityFountain: "cityFlags", cityLamp: "cityFlags" }; // a held tile, or a crossing
const WARDS_WET = (t) => t.landscape === "wards" && t.kind === "canalWater";
const WARDS_GROUND = new Set(["cityCobble", "cityFlags", "cityGrass", "cityBloom"]);
function applyWards(map, seed, rx, ry, held, hamlet, walls = false) {
  const mask = protectedMask(map, { decor: false }); for (let i = 0; i < 1024; i++) if (held[i] && !mask[i] && map.tiles[i].landscape) mask[i] = 1;
  const K = WARDS, T = map.tiles, ours = new Uint8Array(1024), want = new Uint8Array(1024), mine = []; let touched = 0, fid = null, axis = "x"; // want: 2 water, 3 a fountain, 4 a lamp
  const CS = K.cell, C0x = Math.floor(rx * 32 / CS) - 1, C0y = Math.floor(ry * 32 / CS) - 1, CN = 32 / CS + 2, cells = new Array(CN * CN);
  const cell = (cx, cy) => { const i = cx - C0x, j = cy - C0y; if (i < 0 || j < 0 || i >= CN || j >= CN) return wardsCell(seed, cx, cy); return cells[j * CN + i] ||= wardsCell(seed, cx, cy); };
  for (const t of T) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y, r = regionTile(seed, gx, gy, 34); if (r.type !== REGIONS_V34.to) continue;
    if (r.id !== fid) { fid = r.id; axis = wardsAxis(seed, r.id); }
    const i = idx(t.x, t.y), a = wardsFloorAt(seed, axis, gx, gy, cell), hold = hamlet || mask[i];
    Object.assign(t, { kind: WARDS_FIRM[a.kind] || a.kind, landscape: "wards", elev: 0, detail: terraceDetail(gx, gy) }); touched++;
    ours[i] = 1; if (!hold) want[i] = a.fam;
    if (!mask[i]) mine.push(t);
  }
  if (!touched) return 0;
  map.wards = true; for (const t of T) { const i = idx(t.x, t.y); if (held[i] && !mask[i] && t.landscape === "wards") held[i] = 0; } // so the passes after (ensureClimbable) keep its heights too
  if (hamlet || !mine.length) return touched;
  const busy = new Set((map.objects || []).filter((o) => !DECOR.has(o.kind)).concat(map.enemySpawns || []).map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const start = { x: 16, y: 16 }, both = () => { const go = reachableFrom(map, 32, 32, start, walls), back = canReturnTo(map, 32, 32, start, walls); for (let i = 0; i < 1024; i++) go[i] &= back[i]; return go; };
  const splits = (base, now) => { const first = new Int16Array(1024).fill(-1); for (let i = 0; i < 1024; i++) { const a = base[i], b = now[i]; if (a < 0 || b < 0) continue; if (first[a] < 0) first[a] = b; else if (first[a] !== b) return a; } return -1; };
  const cross = (t) => { t.kind = "canalBridge"; t.blocked = false; };
  // the canals: open water where the field says so, never cutting ground off; where they would, the shortest run of it is bridged (as the Karst Jungle's rivers)
  const before = floeParts(map, walls), wet = mine.filter((t) => want[idx(t.x, t.y)] === 2 && !busy.has(idx(t.x, t.y)));
  if (wet.length) { for (const t of wet) { t.kind = "canalWater"; t.blocked = true; }
    for (let round = 0, now = floeParts(map, walls), part = splits(before, now); part >= 0; round++, now = floeParts(map, walls), part = splits(before, now)) {
      const size = new Map(); for (let i = 0; i < 1024; i++) if (before[i] === part && now[i] >= 0) size.set(now[i], (size.get(now[i]) || 0) + 1);
      let main = -1, most = -1; for (const [k, n] of size) if (n > most || (n === most && k < main)) { main = k; most = n; }
      const from = new Int16Array(1024).fill(-2), q = []; let end = -1;
      for (const t of wet) { const i = idx(t.x, t.y); if (WARDS_WET(t) && N4.some(([dx, dy]) => inGrid(t.x + dx, t.y + dy) && now[idx(t.x + dx, t.y + dy)] === main)) { from[i] = -1; q.push(i); } }
      for (let k = 0; k < q.length && end < 0; k++) { const i = q[k], x = i % 32, y = (i - x) / 32;
        for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (!inGrid(nx, ny)) continue; const j = idx(nx, ny);
          if (before[j] === part && now[j] >= 0 && now[j] !== main) { end = i; break; }
          if (from[j] === -2 && WARDS_WET(T[j])) { from[j] = i; q.push(j); } } }
      if (end < 0 || round >= K.repairs) { for (const t of wet) if (WARDS_WET(t)) cross(t); break; } // no way found: all of it is bridged
      for (let i = end; i >= 0; i = from[i]) cross(T[i]);
    } }
  // the towers: whole, on open level ground of their own block, never cutting ground off, each foot joined to the plaza both ways
  const h = (k) => hashSeed(`${seed}:wards:v34:${rx}:${ry}:${k}`), order = (key) => (p, q) => (h(`${key}${p.x},${p.y}`) % 9973) - (h(`${key}${q.x},${q.y}`) % 9973);
  // a castle corner (castles.ts castleQuarterMay: its quarter, a tile round it, and its gate's causeway) is kept clear: a castle laid there later by the game would cut a tower in two
  const castle = castleQuarterMay(seed, rx, ry), kept = new Uint8Array(1024);
  if (castle) { for (let y = castle.y0 - 1; y <= castle.y1 + 1; y++) for (let x = castle.x0 - 1; x <= castle.x1 + 1; x++) if (inGrid(x, y)) kept[idx(x, y)] = 1;
    for (const i of castle.way) { const x = i % 32, y = (i - x) / 32; for (const [dx, dy] of [[0, 0], ...N8]) if (inGrid(x + dx, y + dy)) kept[idx(x + dx, y + dy)] = 1; } }
  const floorOk = (i) => ours[i] && !mask[i] && !kept[i] && !busy.has(i) && !T[i].elev && !T[i].cityTower && !T[i].citySpan && (!T[i].blocked && WARDS_GROUND.has(T[i].kind) || T[i].kind === "canalWater"); // a sky-bridge may cross a canal too
  const apronOk = (i) => { const t = T[i]; return !kept[i] && !t.blocked && !LETHAL_KINDS.has(t.kind) && !(t.elev || 0) && !t.slope && !t.cityTower && !t.citySpan && !t.structure && !t.buildingId; };
  const footOk = (i) => ours[i] && !mask[i] && !kept[i] && !busy.has(i) && !T[i].blocked && !(T[i].elev || 0) && T[i].kind === "cityFlags" && !T[i].cityTower;
  const towers = [], dreaming = dreamsHere(seed, rx, ry, DREAM_VERSION, K.version); // the Far Sleep paves a dreaming section flat (applyDream): no tower there
  if (!dreaming) for (let cy = C0y + 1; cy < C0y + CN - 1; cy++) for (let cx = C0x + 1; cx < C0x + CN - 1; cx++) { const c = cell(cx, cy); if (c.kind !== "tower") continue;
    // its own place in the block first, then the block's other places (in a hashed order) where protected ground or a creature is in the way
    const bx = cx * CS - rx * 32, by = cy * CS - ry * 32, spots = [[c.x - rx * 32, c.y - ry * 32]];
    for (let oy = 1; oy <= CS - c.d - 1; oy++) for (let ox = 1; ox <= CS - c.w - 1; ox++) if (bx + ox !== spots[0][0] || by + oy !== spots[0][1]) spots.push([bx + ox, by + oy]);
    const rest = spots.slice(1).sort((p, q) => (h(`spot${cx},${cy}:${p}`) % 9973) - (h(`spot${cx},${cy}:${q}`) % 9973));
    for (const [x0, y0] of [spots[0], ...rest]) { if (x0 < 1 || y0 < 1 || x0 + c.w - 1 > 30 || y0 + c.d - 1 > 30) continue;
      let ok = apronOk(idx(x0 + c.path[0][0], y0 + c.d)); for (let y = y0; y < y0 + c.d && ok; y++) for (let x = x0; x < x0 + c.w && ok; x++) if (!footOk(idx(x, y))) ok = false;
      if (ok) { towers.push({ c, x0, y0, id: towers.length + 1, tiles: c.path.map(([x, y]) => idx(x0 + x, y0 + y)), foot: idx(x0 + c.path[0][0], y0 + c.d), on: false, firm: null }); break; } } }
  const lay = (tw, on) => { if (on === tw.on) return; tw.on = on;
    if (on) { tw.firm = tw.tiles.map((i) => [T[i].kind, want[i]]); tw.tiles.forEach((i, k) => { const t = T[i], L = tw.c.levels[k]; t.kind = L > tw.c.top - K.tower.roofTiers ? "cityRoof" : tw.c.flat[k] ? "cityTerrace" : "cityTower"; t.elev = L; t.cityTower = tw.id; want[i] = 0; }); }
    else tw.tiles.forEach((i, k) => { const t = T[i]; t.kind = tw.firm[k][0]; want[i] = tw.firm[k][1]; t.elev = 0; delete t.cityTower; }); };
  if (towers.length) { const pre = floeParts(map, walls); for (const tw of towers) lay(tw, true);
    if (splits(pre, floeParts(map, walls)) >= 0) { for (const tw of towers) lay(tw, false); for (const tw of towers) { lay(tw, true); if (splits(pre, floeParts(map, walls)) >= 0) lay(tw, false); } }
    const seen = both(); for (const tw of towers) if (tw.on && !(seen[tw.tiles[0]] && seen[tw.tiles[tw.tiles.length - 1]])) lay(tw, false); }
  const laid = towers.filter((tw) => tw.on), towerOf = new Int16Array(1024).fill(-1); laid.forEach((tw, n) => tw.tiles.forEach((i) => { towerOf[i] = n; }));
  const feet = new Set(laid.map((tw) => tw.foot));
  // the sky-bridges: across open street or forecourt between two towers' facing steps within a level of each other, cutting nothing off
  const spans = [];
  for (const tw of laid) for (const i of tw.tiles) { const ax = i % 32, ay = (i - ax) / 32, La = T[i].elev; if (La < K.bridge.minLevel) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) { const run = []; let x = ax + dx, y = ay + dy;
      while (inGrid(x, y) && run.length <= K.bridge.gap[1] && towerOf[idx(x, y)] < 0) { run.push(idx(x, y)); x += dx; y += dy; }
      if (!inGrid(x, y) || run.length < K.bridge.gap[0] || run.length > K.bridge.gap[1]) continue; const j = idx(x, y), other = towerOf[j]; if (other < 0 || other === towerOf[i]) continue;
      const Lb = T[j].elev; if (Math.abs(La - Lb) > run.length + 1 || Lb < K.bridge.minLevel || run.some((q) => feet.has(q) || !floorOk(q))) continue;
      spans.push({ x: ax, y: ay, run, levels: run.map((_, k) => La + Math.round((Lb - La) * (k + 1) / (run.length + 1))), axis: dx ? "x" : "y", pair: `${Math.min(towerOf[i], other)}:${Math.max(towerOf[i], other)}` }); } }
  const paired = new Set(); let bridges = 0, tries = 0;
  for (const s of spans.sort(order("span"))) { if (bridges >= K.bridge.max || tries >= K.bridge.tries) break; if (paired.has(s.pair) || s.run.some((q) => !floorOk(q))) continue; tries++;
    const pre = floeParts(map, walls), firm = s.run.map((q) => [T[q].kind, want[q], T[q].blocked]);
    for (const [k, q] of s.run.entries()) { Object.assign(T[q], { kind: "citySkyBridge", elev: s.levels[k], citySpan: true, bridgeAxis: s.axis, blocked: false }); want[q] = 0; }
    const seen = splits(pre, floeParts(map, walls)) < 0 ? both() : null;
    if (!seen || laid.some((tw) => !seen[tw.tiles[0]])) { s.run.forEach((q, k) => { const t = T[q]; t.kind = firm[k][0]; want[q] = firm[k][1]; t.blocked = firm[k][2]; t.elev = 0; delete t.citySpan; delete t.bridgeAxis; }); continue; }
    paired.add(s.pair); bridges++; }
  // the fountains and the lamps: each only with every neighbour open and level and clear of the towers, then checked as a whole (one by one if that fails)
  const near = (t) => N8.some(([dx, dy]) => { const n = T[idx(t.x + dx, t.y + dy)]; return n.cityTower || n.citySpan; }) || feet.has(idx(t.x, t.y));
  const open8 = (t, w) => t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31 && !near(t) && N8.every(([dx, dy]) => { const n = T[idx(t.x + dx, t.y + dy)], o = want[idx(n.x, n.y)]; return (o === w && w === 3) || (!n.blocked && !LETHAL_KINDS.has(n.kind) && !(n.elev || 0) && !n.slope && !n.structure && !n.buildingId && o < 3); });
  const stand = (w, kind, max) => { const list = mine.filter((t) => want[idx(t.x, t.y)] === w && !busy.has(idx(t.x, t.y)) && !t.blocked && !(t.elev || 0) && t.kind === "cityFlags" && open8(t, w)).sort(order(kind)).slice(0, max); if (!list.length) return;
    const pre = floeParts(map, walls); for (const t of list) { t.kind = kind; t.blocked = true; }
    if (splits(pre, floeParts(map, walls)) >= 0) { for (const t of list) { t.kind = "cityFlags"; t.blocked = false; }
      for (const t of list) { t.kind = kind; t.blocked = true; if (splits(pre, floeParts(map, walls)) >= 0) { t.kind = "cityFlags"; t.blocked = false; } } } };
  stand(3, "cityFountain", 16); stand(4, "cityLamp", K.lamp.max);
  // no tree or rock where water, a stand, a tower or a bridge now is
  map.objects = (map.objects || []).filter((o) => { if (!DECOR.has(o.kind)) return true; const t = T[idx(Math.round(o.x), Math.round(o.y))]; return !(t?.landscape === "wards" && (t.blocked || (t.elev || 0) > 0 || t.citySpan)); });
  // a cache on the highest summit reached both ways
  const seen = both();
  if ((h("cache") % 1000) / 1000 < K.cache.chance) {
    const tops = laid.map((tw) => T[tw.tiles[tw.tiles.length - 1]]).filter((t) => seen[idx(t.x, t.y)] && !busy.has(idx(t.x, t.y))), top = Math.max(0, ...tops.map((t) => t.elev || 0)), best = tops.filter((t) => (t.elev || 0) === top);
    if (best.length) { const at = best[h("cache-at") % best.length]; map.objects.push({ id: `wards-cache-${rx}-${ry}`, kind: "chest", name: K.cache.name, x: at.x, y: at.y, state: "closed", actions: ["open"], rewardSource: "chest" }); busy.add(idx(at.x, at.y)); }
  }
  // garden trees on the lawns, clear of the towers and the bridges
  const TR = K.garden.trees, grove = [];
  for (const t of mine) { if (t.blocked || t.slope || (t.elev || 0) || busy.has(idx(t.x, t.y)) || t.x < 1 || t.y < 1 || t.x > 30 || t.y > 30 || t.kind !== "cityGrass" || near(t)) continue;
    const v = (hashSeed(`${seed}:wards:v34:tree:${rx * 32 + t.x}:${ry * 32 + t.y}`) % 10007) / 10007; if (v < TR.density) grove.push([t, v]); }
  grove.sort((a, b) => a[1] - b[1] || a[0].y - b[0].y || a[0].x - b[0].x);
  for (const [t, v] of grove.slice(0, TR.max)) { const form = TR.forms[Math.floor(v * 9973) % TR.forms.length]; map.objects.push({ id: `wardwood-${rx}-${ry}-${t.x}-${t.y}`, kind: "tree", x: t.x, y: t.y, state: "standing", actions: ["cut", "ignite"], environmental: true, forest: true, vegetationForm: form, scale: form === "canopy" ? 1.15 : form === "shrub" ? .75 : 1 }); }
  if (laid.length) map.cityTowers = laid.length; if (bridges) map.cityBridges = bridges;
  return touched;
}
// The Machine Homeworld (landscape version 35; Tim 2026-12-10, phase 1 of the Machine Queen's city; machine-homeworld.ts holds its
// tables and its place). Bare ground inside it is laid as porcelain plates (`porcelainPlate`), seamed by a network of red sinew veins
// (`sinewVein`), with patches of silver plating (`silverPlate`) and sensor moss (`sensorMoss`); the lanes and the plaza are smooth
// courts (`porcelainCourt`). On a lattice of `cell`-tile plots (whole plots in a section, so no form crosses a section edge) each plot
// is, by hash, a dome, a bishop-cleft dome, a spire, a stepped hall, a grove of biomechanical plants, or open floor; a 2x2 great plot
// (`great`) holds one great dome or bishop dome. A form is a blocked round footprint (its kind, FORM_KIND, `mhPart`) raised `dais`
// levels on stepped porcelain terraces one tile a step (`porcelainTerrace`, walked both ways), its anchor tile (the form's last
// tile in row order, footprint or dais) carrying the shape the views draw (`mhForm`, `mhCx`, `mhCy` its middle in tiles, `mhR`,
// `mhH`, `mhLv` its base level, `mhSeed`). Each form is laid only where it cuts no open ground off (floeParts), else left out. The
// plants are single blocked tiles with every neighbour open and level, checked the same way. An outer-ring section beside the capital
// raises the Seam Wall (`sutureWall`, blocked, `wall.levels` high) `wall.depth` tiles deep along that edge, a shut portal (`suturePortal`)
// where its lane meets it, and skyline anchors (`mhSky`) every `wall.every` tiles that the views crown with the capital's towers.
// Returns the tiles laid.
function applyHomeworld(map, seed, rx, ry, held, hamlet, walls = false, unsealed = null) {
  const mask = protectedMask(map, { decor: false }); for (let i = 0; i < 1024; i++) if (held[i] && !mask[i] && map.tiles[i].landscape) mask[i] = 1;
  const K = MACHINE_HOMEWORLD, T = map.tiles, ours = new Uint8Array(1024), mine = []; let touched = 0;
  const F = K.floor, gk = `${seed}:mh:v35`;
  for (const t of T) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y; if (regionTile(seed, gx, gy, 35).type !== K.id) continue;
    const i = idx(t.x, t.y); let kind = "porcelainPlate";
    if (mask[i]) kind = "porcelainCourt";
    else if (Math.abs(valueNoise(`${gk}:vein`, gx / F.vein.scale, gy / F.vein.scale) - .5) < F.vein.width) kind = "sinewVein";
    else if (valueNoise(`${gk}:silver`, gx / F.silver.scale, gy / F.silver.scale) > F.silver.above) kind = "silverPlate";
    else if (valueNoise(`${gk}:moss`, gx / F.moss.scale, gy / F.moss.scale) > F.moss.above) kind = "sensorMoss";
    Object.assign(t, { kind, landscape: K.id, elev: 0, detail: terraceDetail(gx, gy) }); touched++; ours[i] = 1;
    if (!mask[i]) mine.push(t);
  }
  if (!touched) return 0;
  const zone = homeworldZone(seed, rx, ry), record = homeworldRecord(seed, rx, ry);
  map.homeworld = { ...record, forms: 0, plants: 0, wall: null };
  for (const t of T) { const i = idx(t.x, t.y); if (held[i] && !mask[i] && t.landscape === K.id) held[i] = 0; } // so the passes after (ensureClimbable) keep its heights too
  const h = (k) => hashSeed(`${gk}:${rx}:${ry}:${k}`), u = (k) => (h(k) % 100003) / 100003, pick = (k, [a, b]) => a + u(k) * (b - a);
  const order = (key) => (p, q) => (h(`${key}${p.x},${p.y}`) % 9973) - (h(`${key}${q.x},${q.y}`) % 9973);
  // the Seam Wall: along every side that faces the capital (and round a corner that touches it), whatever was laid there
  const geo = wallSides(seed, rx, ry), sides = geo && unsealed ? { ...geo, north: geo.north && !unsealed.north, south: geo.south && !unsealed.south, west: geo.west && !unsealed.west, east: geo.east && !unsealed.east } : geo; // `unsealed`: sides whose capital neighbour is old ground (game.ts sectionTerrainSteps): no wall there
  if (sides && !hamlet) {
    const W = K.wall, D = W.depth, e = map.exits || {}, wall = new Uint8Array(1024), portal = new Uint8Array(1024);
    const strip = (x0, y0, x1, y1) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) wall[idx(x, y)] = 1; };
    if (sides.north) strip(0, 0, 31, D - 1); if (sides.south) strip(0, 32 - D, 31, 31); if (sides.west) strip(0, 0, D - 1, 31); if (sides.east) strip(32 - D, 0, 31, 31);
    const C = sides.corners; if (C.nw) strip(0, 0, D - 1, D - 1); if (C.ne) strip(32 - D, 0, 31, D - 1); if (C.sw) strip(0, 32 - D, D - 1, 31); if (C.se) strip(32 - D, 32 - D, 31, 31);
    // the shut portal: the lane's three tiles (its middle and one either side) through the wall's depth
    const gate = (side, lane) => { if (!Number.isFinite(lane)) return; for (let d = -1; d <= 1; d++) for (let k = 0; k < D; k++) { const p = side === "north" ? [lane + d, k] : side === "south" ? [lane + d, 31 - k] : side === "west" ? [k, lane + d] : [31 - k, lane + d]; if (inGrid(p[0], p[1])) portal[idx(p[0], p[1])] = 1; } };
    for (const s of ["north", "south", "west", "east"]) if (sides[s]) gate(s, e[s]);
    let laid = 0, sky = 0;
    for (let i = 0; i < 1024; i++) { if (!wall[i]) continue; const t = T[i]; if (t.structure || t.buildingId) continue;
      Object.assign(t, { kind: portal[i] ? "suturePortal" : "sutureWall", blocked: true, landscape: K.id, elev: W.levels, mhPart: "wall", detail: terraceDetail(rx * 32 + t.x, ry * 32 + t.y) }); laid++; held[i] = 0; /* the passes after (ensureClimbable) keep its height */ if (!ours[i]) { ours[i] = 1; touched++; } }
    // the capital's skyline behind the wall: an anchor every `every` tiles along each walled side's outer row (the views draw the towers)
    const skyAt = (x, y, side, k) => { const t = T[idx(x, y)]; if (t.kind !== "sutureWall") return; const fk = `sky:${side}:${k}`;
      t.mhSky = { side, form: W.skyline.forms[h(fk) % W.skyline.forms.length], r: +pick(`${fk}:r`, W.skyline.r).toFixed(2), h: +pick(`${fk}:h`, W.skyline.h).toFixed(2), seed: h(`${fk}:seed`) % 9973 }; sky++; };
    for (const s of ["north", "south", "west", "east"]) if (sides[s]) for (let k = 2; k < 32; k += W.every) { const p = s === "north" ? [k, 0] : s === "south" ? [k, 31] : s === "west" ? [0, k] : [31, k]; skyAt(p[0], p[1], s, k); }
    const off = (o) => wall[idx(Math.round(o.x), Math.round(o.y))] && T[idx(Math.round(o.x), Math.round(o.y))].mhPart === "wall";
    const before = (map.objects || []).length + (map.enemySpawns || []).length;
    map.objects = (map.objects || []).filter((o) => !(Number.isFinite(o?.x) && off(o))); map.enemySpawns = (map.enemySpawns || []).filter((o) => !(Number.isFinite(o?.x) && off(o)));
    map.homeworld.wall = { north: sides.north, south: sides.south, west: sides.west, east: sides.east, corners: { ...C }, tiles: laid, skyline: sky, cleared: before - map.objects.length - map.enemySpawns.length };
  }
  // the old ground's ruins and section borders, recast as smooth porcelain blocks (still blocked, at their own height); a hamlet's
  // section keeps its own (its square is laid over ruin ground)
  if (!hamlet) for (const t of T) { if (!t.blocked || t.landscape || t.structure || t.buildingId || t.environment || !(t.kind === "blocked" || BARE_GROUND.has(t.kind))) continue;
    if (regionTile(seed, rx * 32 + t.x, ry * 32 + t.y, 35).type !== K.id) continue;
    Object.assign(t, { kind: "porcelainBlock", landscape: K.id }); map.homeworld.blocks = (map.homeworld.blocks || 0) + 1; const i = idx(t.x, t.y); if (!ours[i]) { ours[i] = 1; touched++; } }
  if (hamlet || !mine.length) return touched; // a hamlet keeps its own ground
  // the forms: on the plot lattice, each whole, on open level ground of its own, never cutting ground off
  const busy = new Set((map.objects || []).filter((o) => !DECOR.has(o.kind)).concat(map.enemySpawns || []).map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const castle = castleQuarterMay(seed, rx, ry), kept = new Uint8Array(1024); // a castle corner is kept clear, as applyWards
  if (castle) { for (let y = castle.y0 - 1; y <= castle.y1 + 1; y++) for (let x = castle.x0 - 1; x <= castle.x1 + 1; x++) if (inGrid(x, y)) kept[idx(x, y)] = 1;
    for (const i of castle.way) { const x = i % 32, y = (i - x) / 32; for (const [dx, dy] of [[0, 0], ...N8]) if (inGrid(x + dx, y + dy)) kept[idx(x + dx, y + dy)] = 1; } }
  const free = (i) => ours[i] && !mask[i] && !kept[i] && !busy.has(i) && !T[i].blocked && !(T[i].elev || 0) && !T[i].slope && !T[i].mhPart;
  const CS = K.cell, plots = [], groves = [], dreaming = dreamsHere(seed, rx, ry, DREAM_VERSION, K.version);
  if (!dreaming) for (let py = 0; py < 32 / CS; py++) for (let px = 0; px < 32 / CS; px++) {
    const cx = Math.floor(rx * 32 / CS) + px, cy = Math.floor(ry * 32 / CS) + py, sx = cx >> 1, sy = cy >> 1, pk = `${gk}:plot:${cx}:${cy}`;
    const great = (hashSeed(`${gk}:great:${sx}:${sy}`) % 1000) / 1000 < K.great;
    if (great) { if ((cx & 1) || (cy & 1)) continue; plots.push({ type: (hashSeed(`${gk}:great-kind:${sx}:${sy}`) & 1) ? "bishop" : "dome", great: true, x0: px * CS, y0: py * CS, size: CS * 2, key: `${gk}:great:${sx}:${sy}` }); continue; }
    let r = (hashSeed(pk) % 10007) / 10007, type = "open"; for (const [k, w] of Object.entries(K.roles)) { if (r < w) { type = k; break; } r -= w; }
    if (type === "grove") groves.push({ x0: px * CS, y0: py * CS, size: CS }); else if (type !== "open") plots.push({ type, great: false, x0: px * CS, y0: py * CS, size: CS, key: pk });
  }
  const occupied = new Uint8Array(1024), forms = []; let tries = 0;
  for (let q = 0; q < plots.length; q++) { const p = plots[q]; if (tries >= K.repairs) break; const before = forms.length;
    const S = K.forms[p.great ? "great" : p.type], fu = (k) => (hashSeed(`${p.key}:${k}`) % 100003) / 100003, r = +(S.r[0] + fu("r") * (S.r[1] - S.r[0])).toFixed(2), H = +(S.h[0] + fu("h") * (S.h[1] - S.h[0])).toFixed(2);
    const n = fu("dais") < S.daisChance ? S.dais[0] + Math.floor(fu("steps") * (S.dais[1] - S.dais[0] + 1)) : 0, reach = r + n + K.gap;
    // its middle: the plot's middle jittered, then (where protected ground or a creature is in the way) the plot's other places in a hashed order
    const mid = p.x0 + p.size / 2, mjd = p.y0 + p.size / 2, spots = [[+(mid + (fu("jx") * 2 - 1) * K.jitter).toFixed(2), +(mjd + (fu("jy") * 2 - 1) * K.jitter).toFixed(2)]]; // to the hundredth, as the anchor records it
    const span = p.great ? 4 : 2; for (let oy = -span; oy <= span; oy++) for (let ox = -span; ox <= span; ox++) if (ox || oy) spots.push([mid + ox, mjd + oy]);
    const rest = spots.slice(1).sort((a, b) => (hashSeed(`${p.key}:spot:${a}`) % 9973) - (hashSeed(`${p.key}:spot:${b}`) % 9973));
    for (const [fx, fy] of [spots[0], ...rest]) {
      const x0 = Math.floor(fx - reach), x1 = Math.ceil(fx + reach), y0 = Math.floor(fy - reach), y1 = Math.ceil(fy + reach);
      if (x0 < 1 || y0 < 1 || x1 > 30 || y1 > 30) continue;
      const tiles = []; let ok = true;
      for (let y = y0; y <= y1 && ok; y++) for (let x = x0; x <= x1 && ok; x++) { const d = Math.hypot(x + .5 - fx, y + .5 - fy); if (d > reach) continue; const i = idx(x, y);
        if (occupied[i]) { ok = false; break; } if (d > r + n) continue; if (!free(i)) { ok = false; break; } tiles.push([i, d]); }
      if (!ok || tiles.filter(([, d]) => d <= r).length < 2) continue;
      tries++;
      const firm = tiles.map(([i]) => [T[i].kind, T[i].elev || 0]), pre = floeParts(map, walls), foot = [];
      for (const [i, d] of tiles) { const t = T[i];
        if (d <= r) { Object.assign(t, { kind: FORM_KIND[p.type], blocked: true, elev: n, mhPart: "form" }); foot.push(i); }
        else Object.assign(t, { kind: "porcelainTerrace", elev: Math.max(0, Math.min(n, Math.ceil(r + n - d))), mhPart: "dais" }); }
      if (homeworldSplits(pre, floeParts(map, walls)) >= 0) { tiles.forEach(([i], k) => { const t = T[i]; t.kind = firm[k][0]; t.elev = firm[k][1]; t.blocked = false; delete t.mhPart; }); break; }
      for (const [i, d] of tiles) if (d <= reach) occupied[i] = 1;
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (inGrid(x, y) && Math.hypot(x + .5 - fx, y + .5 - fy) <= reach) occupied[idx(x, y)] = 1;
      // the anchor: the form's last tile in row order (its dais's, or its footprint's): Standard View draws the form there, after every
      // tile it stands over or behind
      const last = Math.max(...tiles.map(([i]) => i));
      Object.assign(T[last], { mhForm: p.great ? (p.type === "bishop" ? "greatBishop" : "greatDome") : p.type, mhCx: +fx.toFixed(2), mhCy: +fy.toFixed(2), mhR: +r.toFixed(2), mhH: +H.toFixed(2), mhLv: n, mhSeed: hashSeed(`${p.key}:look`) % 9973 });
      forms.push(p.type); break; }
    // a great plot with no room for its great form holds four ordinary plots instead (their roles by their own hash, never a grove)
    if (p.great && forms.length === before) for (let k = 0; k < 4; k++) { const sx0 = p.x0 + (k & 1) * CS, sy0 = p.y0 + (k >> 1) * CS, pk = `${p.key}:part:${k}`;
      const roles = Object.entries(K.roles).filter(([w]) => w !== "grove" && w !== "open"), sum = roles.reduce((a, [, w]) => a + w, 0); let r = (hashSeed(pk) % 10007) / 10007 * sum, type = roles[0][0];
      for (const [w, v] of roles) { if (r < v) { type = w; break; } r -= v; } plots.push({ type, great: false, x0: sx0, y0: sy0, size: CS, key: pk }); }
  }
  // the plants: single tiles, every neighbour open and level, denser in the groves; laid as a whole, then one by one if that cuts anything off
  const FL = K.flora, inGrove = (t) => groves.some((g) => t.x >= g.x0 && t.x < g.x0 + g.size && t.y >= g.y0 && t.y < g.y0 + g.size);
  const open8 = (t) => t.x > 1 && t.y > 1 && t.x < 30 && t.y < 30 && N8.every(([dx, dy]) => { const q = T[idx(t.x + dx, t.y + dy)]; return !q.blocked && !LETHAL_KINDS.has(q.kind) && !(q.elev || 0) && !q.slope && !q.mhPart && !q.structure && !q.buildingId; });
  const want = [];
  if (!dreaming) for (const t of mine) { const i = idx(t.x, t.y); if (!free(i) || occupied[i]) continue; const v = (hashSeed(`${gk}:plant:${rx * 32 + t.x}:${ry * 32 + t.y}`) % 10007) / 10007; if (v < (inGrove(t) ? FL.density : FL.scatter)) want.push([t, v]); }
  want.sort((a, b) => a[1] - b[1] || a[0].y - b[0].y || a[0].x - b[0].x);
  const plants = [], taken = new Uint8Array(1024);
  for (const [t, v] of want) { if (plants.length >= FL.max) break; if (!open8(t) || N8.some(([dx, dy]) => taken[idx(t.x + dx, t.y + dy)])) continue;
    let w = (v * 9973) % 1, kind = FL.kinds[0][0]; for (const [k, p] of FL.kinds) { if (w < p) { kind = k; break; } w -= p; }
    plants.push([t, kind]); taken[idx(t.x, t.y)] = 1; }
  if (plants.length) { const pre = floeParts(map, walls), firm = plants.map(([t]) => t.kind), set = ([t, k]) => { t.kind = k; t.blocked = true; t.mhPlant = true; }, unset = ([t], j) => { t.kind = firm[j]; t.blocked = false; delete t.mhPlant; };
    plants.forEach(set);
    if (homeworldSplits(pre, floeParts(map, walls)) >= 0) { plants.forEach(unset); plants.forEach((p, j) => { set(p); if (homeworldSplits(pre, floeParts(map, walls)) >= 0) unset(p, j); }); } }
  // no tree or rock on the porcelain: its own plants grow here
  map.objects = (map.objects || []).filter((o) => { if (!DECOR.has(o.kind)) return true; const t = T[idx(Math.round(o.x), Math.round(o.y))]; return t?.landscape !== K.id; });
  map.homeworld.forms = forms.length; map.homeworld.plants = T.filter((t) => t.mhPlant).length; map.homeworld.zone = zone || "fringe";
  return touched;
}
// (applyHomeworld) The parts that a change split: a part of `base` whose tiles now lie in more than one part of `now` (its number), else -1. Pure.
function homeworldSplits(base, now) { const first = new Int16Array(1024).fill(-1); for (let i = 0; i < 1024; i++) { const a = base[i], b = now[i]; if (a < 0 || b < 0) continue; if (first[a] < 0) first[a] = b; else if (first[a] !== b) return a; } return -1; }
// The Great Ranges (landscape version 30; the daily world-regions work, Tim 2026-10-29: "beautiful collections of regions... rich and
// vibrant"; his list: "great mountain ranges"). Bare ground in a great range is laid as long high ridges running along the region's bearing
// (`rangeFlow`, 8 turns of a half turn), one every `ridge.period` tiles across it, swaying (`ridge.sway`). One world field (`rangesAt`, a
// few noise reads a tile, closed form in the bearing's frame, so neighbouring sections in the same region agree at their shared edge).
// Each ridge's crest (`ridge.crest` either side of its line) stands `ridge.top` levels high (3 to 5, rising and falling along it into
// summits and saddles); on one flank it steps down a level every `ridge.gentle` tiles, through snow (`rangeSnow` from `snow`, `summitSnow`
// from `summit`) and crag (`rangeRock` from `rock`, and on every brink) to foothills (`foothillGrass`); on the other it falls a level every
// `ridge.steep` tiles, and where a noise along the ridge rises (`cliff`) the face stays sheer: up to `cliff.max` levels at a step, a fall
// that hurts but never kills (FALL_DAMAGE; landscape-render.ts RANGE_BRINK rims every such brink). Every `col.period` tiles along a ridge (jittered) a pass is cut through it: the crest falls to `col.level` with the
// flanks widening a level a tile either side, and a worn trail (`colTrail`) runs over it from valley to valley. In the valleys between
// the ridges: alpine meadow (`alpineMeadow`) and, where a noise along the valley rises, a lake (`alpineLake`, wadeable) on its middle.
// Scree (`talusSlope`, walkable but slow: water-traversal.ts MIRE.slow) lies on the low flanks where a noise says so.
// The heights are settled twice by the Terrace-Springs sweeps: once with every step one level (the smooth relief), once letting a sheer
// face keep its drop (and every tile beside an exit causeway or the plaza, which then run on through a gorge; never beside the border, an
// object's or a creature's ground, or other ground). Every tile the plaza reached both ways on the smooth relief must still be
// reached both ways with the faces (the real rule: climb one, drop any, lethal ground excluded, thin walls counted on new ground); where
// one is lost, the shortest run of face tiles from reached ground to it is laid back on the smooth relief (`repairs` times at most), and
// if that is not enough every face is. Then pinnacles (`crestPinnacle`, blocked, at most `pinnacle.max`) stand on the high crests, each
// kept only if it cuts no ground off. Now and then (`cache.chance`) a climbers' cache lies on the highest summit the plaza reaches, with a
// switchback trail (`rangeTrail`, a stair at each step up) climbing to it. The plaza, the exit causeways and the border stay level 0 and
// firm (no lake or scree on them; a pass trail may cross them), and a hamlet keeps the colours but no heights, faces, pinnacles, scree or cache. Balance in this
// table and REGIONS_V30. Generation only: nothing is animated, no weather of its own; the ground is drawn once into the ground cache.
export const RANGES = {
  flowTurns: 8,
  ridge: { period: 17, sway: { scale: 30, amp: 4 }, crest: 2.2, gentle: 1.5, steep: .42, top: { scale: 12, base: 3, span: 4 } },
  col: { period: 34, jitter: .4, half: 1.2, level: 1, widen: 1, trail: .7 },
  cliff: { max: 3, scale: 10, above: .38, gorge: true },
  valley: { typical: 4 }, // the crest height the valley's middle line is set from
  lake: { scale: 9, above: .55, reach: 2.8, grow: 9 },
  talus: { scale: 2.7, above: .58, minLevel: 1, maxLevel: 3 },
  rock: 2, snow: 3, summit: 4, // the levels the crag, the snow and the summit snow begin at
  pinnacle: { scale: 1.5, above: .64, minLevel: 3, max: 6, tries: 16 },
  repairs: 40,
  cache: { chance: .45, minLevel: 3, tries: 6, name: "A climbers' cache under the summit cairn" },
  // Scree chutes (Tim, 2026-11-27): a run of loose scree down a flank along its fall line (`chuteSlope`, a slope, so anyone walks it).
  // Standing on one carries you down at `speed` tiles/s; walking up it is damped to `against` of your pace and never nets more than
  // `netDown` of the carry back up, so you still go down; a dodge is not carried, so a few dodges in a row climb it. Each step of a chute is
  // one level down at most, `len` tiles, ending on firm ground; at most `max` a section, each kept only if, with every chute one-way
  // down, all the plaza reached both ways still is (slideReach).
  slide: { scale: 3.6, above: .56, minLevel: 2, len: [2, 4], max: 3, tries: 14, speed: 2.2, against: .35, netDown: .4 },
  // Rockslides (Tim, 2026-11-27): a lane of loose stones (`rockfallSlope`) running `len` tiles down from a cracked crag (`crackedCrag`).
  // Walking onto the lane (or, for `periodic` of them, every `period` s) wakes it: a rumble, dust and shadows for `warn` s, then `rocks`
  // stones roll down it `gap` s apart at `speed` tiles/s; one in your path within `half` of the lane's line hits for the dungeon traps'
  // damage (at least `share` of maximum health, growing with level and with the ring: dungeon-traps.ts trapHit, TRAP_REGION; the Threat Sigil too; `base` + `perLevel` × level at
  // least); a jump or a dodge's guard clears it. Then it rests `rest` s. At most `max` a section, one rolling at a time; nothing is
  // allocated as it runs (the stones are a function of its clock), and its state is kept with a save in place (snapshotArea).
  rockslide: { chance: .6, max: 3, tries: 30, len: [3, 5], minLevel: 3, minDrop: 2, spacing: 5, periodic: .34, period: [9, 15], warn: 1.2, rocks: 4, gap: .22, speed: 5, half: .62, reach: .55, rest: 7, base: 8, perLevel: .5, share: .12 },
};
const rangeFlows = new Map();
export function rangeFlow(seed, id) {
  const key = `${seed}:${id}`; let f = rangeFlows.get(key); if (f) return f;
  const a = (hashSeed(`${seed}:ranges:v1:${id}:flow`) % RANGES.flowTurns) / RANGES.flowTurns * Math.PI; f = { ux: Math.cos(a), uy: Math.sin(a) };
  if (rangeFlows.size >= 1024) rangeFlows.clear(); rangeFlows.set(key, f); return f;
}
const RANGE_KIND = (level, face) => level >= RANGES.summit ? "summitSnow" : level >= RANGES.snow ? "rangeSnow" : level >= RANGES.rock || (face && level > 0) ? "rangeRock" : level > 0 ? "foothillGrass" : "alpineMeadow";
// The natural ground at a world tile (its middle) for a region's bearing `f`: its level (before the sweeps), kind, whether it lies on a
// sheer face (`cliff`), on a crest (`crest`) or in a pass (`col`). Pure; a few noise reads.
export function rangesAt(seed, f, gx, gy) {
  const R = RANGES, D = R.ridge, C = R.col, P = D.period, px = gx + .5, py = gy + .5, u = px * f.ux + py * f.uy, v = -px * f.uy + py * f.ux;
  const w = v - (valueNoise(`${seed}:ranges:sway`, u / D.sway.scale, .5) - .5) * 2 * D.sway.amp, k = Math.round(w / P), dv = w - k * P, a = Math.abs(dv);
  const peak = Math.min(MAX_LEVEL, D.top.base + Math.floor(valueNoise(`${seed}:ranges:top`, u / D.top.scale, k * 5.3) * D.top.span));
  let du = Infinity; const m = Math.round(u / C.period);
  for (let j = m - 1; j <= m + 1; j++) du = Math.min(du, Math.abs(u - (j + (valueNoise(`${seed}:ranges:col`, j * 1.7, k * 3.3) - .5) * 2 * C.jitter) * C.period));
  const top = Math.min(peak, C.level + Math.max(0, Math.ceil(du - C.half)) * C.widen), steep = dv > 0, fall = Math.ceil(Math.max(0, a - D.crest) / (steep ? D.steep : D.gentle));
  const level = Math.max(0, top - fall), ridge = peak - fall > 0, col = du < C.half + 1;
  const cliff = steep && !col && level > 0 && valueNoise(`${seed}:ranges:cliff`, u / R.cliff.scale, k * 2.9) > R.cliff.above;
  const at = { level, kind: RANGE_KIND(level, steep), cliff, crest: a <= D.crest, col };
  if (ridge && du < C.trail) { at.kind = "colTrail"; return at; }
  if (level > 0) return at;
  const mid = (P + R.valley.typical * (D.steep - D.gentle)) / 2, e = (((dv - mid) % P) + P) % P, c = Math.min(e, P - e);
  const reach = Math.min(R.lake.reach, (valueNoise(`${seed}:ranges:lake`, u / R.lake.scale, k * 7.1) - R.lake.above) * R.lake.grow);
  if (reach > 0 && c <= reach) at.kind = "alpineLake";
  return at;
}
function applyRanges(map, seed, rx, ry, held, hamlet, walls = false, version = 30) {
  // the protected ground, less the trees and rocks: the ridges run on where they stood
  const mask = protectedMask(map, { decor: false }); for (let i = 0; i < 1024; i++) if (held[i] && !mask[i] && map.tiles[i].landscape) mask[i] = 1;
  const R = RANGES, T = map.tiles, lv = new Int8Array(1024).fill(-1), face = new Uint8Array(1024), crest = new Uint8Array(1024), mine = []; let touched = 0; // lv: each tile's level (-1: not ours)
  for (const t of T) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y, r = regionTile(seed, gx, gy, 30); if (r.type !== REGIONS_V30.to) continue;
    const i = idx(t.x, t.y), a = rangesAt(seed, rangeFlow(seed, r.id), gx, gy), hold = hamlet || mask[i];
    Object.assign(t, { kind: hold ? (a.kind === "alpineLake" && !mask[i] ? "alpineLake" : a.kind === "colTrail" ? "colTrail" : "alpineMeadow") : a.kind, landscape: "ranges", elev: 0, detail: terraceDetail(gx, gy) }); touched++;
    lv[i] = hold ? 0 : a.level; if (!hold && a.cliff) face[i] = 1; if (a.crest) crest[i] = 1;
    if (!mask[i]) mine.push(t);
  }
  if (!touched) return 0;
  map.ranges = true; for (const t of T) { const i = idx(t.x, t.y); if (held[i] && !mask[i] && t.landscape === "ranges") held[i] = 0; } // so the passes after (ensureClimbable) keep its heights too
  const settle = (rise) => { const out = Int8Array.from(lv); // the Terrace-Springs sweeps: no tile more than `rise(i)` above its lowest walkable neighbour
    for (let pass = 0, changed = true; changed && pass < 12; pass++) { changed = false;
      for (let k = 0; k < 2048; k++) { const i = k < 1024 ? k : 2047 - k; if (out[i] <= 0) continue; const x = i % 32, y = (i - x) / 32; let lo = 99;
        for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const j = idx(nx, ny), n = T[j], e = out[j] >= 0 ? out[j] : !n.blocked && !LETHAL_KINDS.has(n.kind) ? n.elev || 0 : 99; if (e < lo) lo = e; }
        if (out[i] > lo + rise(i)) { out[i] = lo + rise(i); changed = true; } } }
    return out; };
  // a face may stand sheer over the exit causeways and the plaza (a gorge: they run on, flat and joined), never over the border, an
  // object's or a creature's ground, or ground that is not the range's
  const lanes = protectedMask({ exits: map.exits, objects: [], tiles: [] }, { spawns: false, border: false });
  const sheer = (i) => { const x = i % 32, y = (i - x) / 32; let gorge = false;
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const j = idx(nx, ny); if (lv[j] < 0 || (mask[j] && !lanes[j])) return 1; if (lanes[j]) gorge = true; }
    return face[i] || (gorge && R.cliff.gorge) ? R.cliff.max : 1; };
  const smooth = settle(() => 1), setLv = (L) => { for (let i = 0; i < 1024; i++) if (lv[i] >= 0) T[i].elev = L[i]; };
  const start = { x: 16, y: 16 }, both = () => { const go = reachableFrom(map, 32, 32, start, walls), back = canReturnTo(map, 32, 32, start, walls); for (let i = 0; i < 1024; i++) go[i] &= back[i]; return go; };
  const lostFrom = (before) => { const now = both(); for (let i = 0; i < 1024; i++) if (before[i] && !now[i]) return now; return null; };
  setLv(smooth);
  if (!hamlet && mine.length) {
    const before = both(), cliffs = settle(sheer), D = new Uint8Array(1024); let raised = 0;
    for (let i = 0; i < 1024; i++) if (lv[i] >= 0 && cliffs[i] > smooth[i]) { D[i] = 1; raised++; T[i].elev = cliffs[i]; }
    for (let n = 0; n < R.repairs && raised; n++) { // the shortest run of face tiles from reached ground to lost ground goes back to the smooth relief
      const now = lostFrom(before); if (!now) break;
      const lost = (j) => before[j] && !now[j], from = new Int16Array(1024).fill(-1), q = []; let target = -1;
      for (let i = 0; i < 1024; i++) if (D[i]) { const x = i % 32, y = (i - x) / 32; if (N4.some(([dx, dy]) => x + dx >= 0 && x + dx < 32 && y + dy >= 0 && y + dy < 32 && now[idx(x + dx, y + dy)] && !D[idx(x + dx, y + dy)])) { from[i] = i; q.push(i); } }
      for (let k = 0; k < q.length && target < 0; k++) { const i = q[k], x = i % 32, y = (i - x) / 32;
        if (lost(i) || N4.some(([dx, dy]) => x + dx >= 0 && x + dx < 32 && y + dy >= 0 && y + dy < 32 && lost(idx(x + dx, y + dy)) && !D[idx(x + dx, y + dy)])) { target = i; break; }
        for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (nx < 0 || ny < 0 || nx > 31 || ny > 31 || !D[j] || from[j] >= 0) continue; from[j] = i; q.push(j); } }
      if (target < 0) break;
      for (let i = target; ; i = from[i]) { T[i].elev = smooth[i]; D[i] = 0; raised--; if (from[i] === i) break; }
    }
    for (let pass = 0, changed = true; changed && pass < 12; pass++) { changed = false; // a face laid back beside one still standing never leaves a fatal drop
      for (let i = 0; i < 1024; i++) { if (!D[i]) continue; const x = i % 32, y = (i - x) / 32; let lo = 99;
        for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const n = T[idx(nx, ny)]; if (!n.blocked && !LETHAL_KINDS.has(n.kind)) lo = Math.min(lo, n.elev || 0); }
        if (T[i].elev > lo + R.cliff.max) { T[i].elev = Math.max(smooth[i], lo + R.cliff.max); changed = true; } } }
    if (lostFrom(before)) setLv(smooth); // not enough: every face goes back to the smooth relief
  }
  const brinkAt = (i, e) => { const x = i % 32, y = (i - x) / 32; return N4.some(([dx, dy]) => { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) return false; const n = T[idx(nx, ny)]; return !n.blocked && !LETHAL_KINDS.has(n.kind) && (n.elev || 0) <= e - 2; }); };
  for (let i = 0; i < 1024; i++) if (lv[i] >= 0) { const t = T[i], e = t.elev || 0, x = i % 32, y = (i - x) / 32, brink = brinkAt(i, e); // the kind follows the level the sweeps left
    if (t.kind === "colTrail" || (t.kind === "alpineLake" && e === 0)) continue;
    t.kind = RANGE_KIND(e, brink);
    if (!hamlet && !mask[i] && e >= R.talus.minLevel && e <= R.talus.maxLevel && !brink && valueNoise(`${seed}:ranges:talus`, (rx * 32 + x) / R.talus.scale, (ry * 32 + y) / R.talus.scale) > R.talus.above
      && N4.some(([dx, dy]) => { const nx = x + dx, ny = y + dy; return nx >= 0 && ny >= 0 && nx < 32 && ny < 32 && (T[idx(nx, ny)].elev || 0) > e; })) t.kind = "talusSlope";
  }
  const tally = () => { let lakes = 0, cols = 0, talus = 0, faces = 0; // the map's counts, once the range is laid
    for (let i = 0; i < 1024; i++) if (lv[i] >= 0) { const t = T[i]; if (t.kind === "alpineLake") lakes++; else if (t.kind === "colTrail") cols++; else if (t.kind === "talusSlope") talus++; if (!t.blocked && brinkAt(i, t.elev || 0)) faces++; }
    if (lakes) map.alpineLakes = lakes; if (cols) map.colTrails = cols; if (talus) map.talus = talus; if (faces) map.sheerFaces = faces; return touched; };
  if (hamlet || !mine.length) return tally();
  const h = (k) => hashSeed(`${seed}:ranges:v1:${rx}:${ry}:${k}`), order = (key) => (p, q) => (h(`${key}${p.x},${p.y}`) % 9973) - (h(`${key}${q.x},${q.y}`) % 9973);
  const busy = new Set([...(map.objects || []).filter((o) => !DECOR.has(o.kind)), ...(map.enemySpawns || [])].map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const deco = new Set((map.objects || []).filter((o) => DECOR.has(o.kind)).map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const built = (t) => N4.some(([dx, dy]) => T[idx(t.x + dx, t.y + dy)].structure || T[idx(t.x + dx, t.y + dy)].buildingId);
  const clear = (t) => !busy.has(idx(t.x, t.y)) && !deco.has(idx(t.x, t.y)) && t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31 && !built(t) && N4.every(([dx, dy]) => !mask[idx(t.x + dx, t.y + dy)]);
  const before = both(); let spires = 0; // a pinnacle stands only where it cuts no ground off (both ways, by the real movement rules)
  const tops = mine.filter((t) => !t.blocked && crest[idx(t.x, t.y)] && (t.elev || 0) >= R.pinnacle.minLevel && clear(t) && valueNoise(`${seed}:ranges:pinnacle`, (rx * 32 + t.x) / R.pinnacle.scale, (ry * 32 + t.y) / R.pinnacle.scale) > R.pinnacle.above);
  for (const t of tops.sort(order("p")).slice(0, R.pinnacle.tries)) { if (spires >= R.pinnacle.max) break;
    const was = t.kind; Object.assign(t, { kind: "crestPinnacle", blocked: true }); const now = both(); let cut = false;
    for (let i = 0; i < 1024 && !cut; i++) if (before[i] && !now[i] && T[i].kind !== "crestPinnacle") cut = true;
    if (cut) { t.kind = was; t.blocked = false; } else spires++; }
  if (spires) map.pinnacles = spires;
  if ((h("cache") % 1000) / 1000 < R.cache.chance) { // a climbers' cache on the highest summit the plaza reaches, and a switchback trail up to it
    const seen = both(), ok = (t) => !t.blocked && seen[idx(t.x, t.y)] && t.x >= 2 && t.y >= 2 && t.x <= 29 && t.y <= 29 && !busy.has(idx(t.x, t.y)) && !deco.has(idx(t.x, t.y));
    const summits = mine.filter((t) => ok(t) && (t.elev || 0) >= R.cache.minLevel && (t.kind === "rangeSnow" || t.kind === "summitSnow")).sort((p, q) => (q.elev - p.elev) || order("c")(p, q)).slice(0, R.cache.tries);
    for (const at of summits) {
      const path = bfsPath(map, start, (t) => t === at, walls); if (!path) continue;
      for (let k = 0; k < path.length - 1; k++) { const t = T[path[k]], next = T[path[k + 1]]; if (t.landscape !== "ranges" || t.blocked || !(t.elev > 0)) continue; t.kind = "rangeTrail"; if ((next.elev || 0) === t.elev + 1) t.slope = true; }
      map.objects.push({ id: `ranges-cache-${rx}-${ry}`, kind: "chest", name: R.cache.name, x: at.x, y: at.y, state: "closed", actions: ["open"], rewardSource: "chest" }); map.summitTrail = path.length; break;
    }
  }
  placeChutes(map, seed, rx, ry, mine, mask, walls, h, order);
  placeRockslides(map, seed, rx, ry, mine, mask, h, order);
  if (version >= RANGES_V46.version) layRangeDecks46(map, seed, rx, ry, lv, walls, version);
  return tally();
}
// The Great Ranges' land decks (landscape version 46; traversal rework, round 5, Tim 2026-12-24). Ground first seen at version 46 in a
// great range keeps version 30's ridges, passes, faces, lakes, scree, chutes, rockslides, pinnacles and cache exactly, with
// (landform-decks.ts LANDFORM_DECKS.ranges, the shared deck rules):
// - over each pass (the tiles on a ridge's crest line within a pass, rangesAt `crest` and `col`), a natural `arch` of rock along the
//   crest line (rangeRidgePoint: the ridge's own sway, closed form) at the highest of `arch.levels` whose two shoulders on the line stand
//   within a level of it, over every tile between them `clear` levels or more under it: the ridge is walked end to end over the arch
//   while the pass trail runs on under it;
// - on the sheer faces that drop `ledge.drop` levels at a step, a `ledge` over the face's foot `ledge.below` under its top, in runs along
//   the face: one hold of the Grip (or the Strider Rig's climb) up onto it, then a step onto the top; and a way along the face.
// Kept only where reached from the plaza and leading back to it without a fatal fall (keepReachedDecks). Generation only.
export const RANGES_V46 = { version: 46 };
// Landscape 47 (round 5a's follow-up): an arch is tried at more levels and on the crest line's neighbours too (LANDFORM_DECKS.ranges.arch47),
// so more passes inside a section carry one; a straight arch is railed on a seeded share. Everything else is version 46's.
export const RANGES_V47 = { version: 47 };
export function rangeRidgePoint(seed, f, u, k) { const D = RANGES.ridge, v = k * D.period + (valueNoise(`${seed}:ranges:sway`, u / D.sway.scale, .5) - .5) * 2 * D.sway.amp; return [u * f.ux - v * f.uy, u * f.uy + v * f.ux]; } // the world point on ridge k at u along it (rangesAt's frame)
function layRangeDecks46(map, seed, rx, ry, lv, walls, version = 46) {
  const h = (k) => hashSeed(`${seed}:ranges:v47:${rx}:${ry}:${k}`), v47 = version >= RANGES_V47.version, KR0 = LANDFORM_DECKS.ranges, KR = v47 ? { ...KR0, arch: { ...KR0.arch, ...KR0.arch47 } } : KR0, R = RANGES, T = map.tiles, decks = [], used = new Set(), E = (i) => T[i].elev || 0, firm = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind) && !t.structure && !t.buildingId;
  // the passes: tiles of the range on a crest line within a pass, joined in pieces
  const notch = new Uint8Array(1024); let any = false;
  for (let i = 0; i < 1024; i++) { if (lv[i] < 0 || T[i].landscape !== "ranges") continue; const x = i % 32, y = (i - x) / 32, gx = rx * 32 + x, gy = ry * 32 + y, r = regionTile(seed, gx, gy, 30); if (r.type !== REGIONS_V30.to) continue;
    const a = rangesAt(seed, rangeFlow(seed, r.id), gx, gy); if (a.crest && a.col) { notch[i] = 1; any = true; } }
  if (any) { const seen = new Uint8Array(1024);
    for (let i0 = 0; i0 < 1024 && decks.filter((d) => d.kind === "arch").length < KR.arch.max; i0++) { if (!notch[i0] || seen[i0]) continue; const piece = [i0]; seen[i0] = 1;
      for (let k = 0; k < piece.length; k++) { const i = piece[k], x = i % 32, y = (i - x) / 32; for (const [dx, dy] of N8) { const nx = x + dx, ny = y + dy; if (!inGrid(nx, ny)) continue; const j = idx(nx, ny); if (notch[j] && !seen[j]) { seen[j] = 1; piece.push(j); } } }
      const low = piece.reduce((b, i) => (E(i) < E(b) || (E(i) === E(b) && i < b) ? i : b), piece[0]), x0 = low % 32, y0 = (low - x0) / 32, gx = rx * 32 + x0 + .5, gy = ry * 32 + y0 + .5, r = regionTile(seed, rx * 32 + x0, ry * 32 + y0, 30), f = rangeFlow(seed, r.id);
      const u0 = gx * f.ux + gy * f.uy, v0 = -gx * f.uy + gy * f.ux, w0 = v0 - (valueNoise(`${seed}:ranges:sway`, u0 / R.ridge.sway.scale, .5) - .5) * 2 * R.ridge.sway.amp, kr = Math.round(w0 / R.ridge.period);
      // the crest line through the pass as a walk of edge-joined tiles
      const path = []; const push = (X, Y) => { if (!inGrid(X, Y)) return; const j = idx(X, Y), last = path[path.length - 1]; if (last === j) return;
        if (last != null) { const lx = last % 32, ly = (last - lx) / 32; if (Math.abs(lx - X) + Math.abs(ly - Y) > 1) { const m1 = idx(X, ly), m2 = idx(lx, Y); path.push(E(m1) >= E(m2) ? m1 : m2); } } path.push(j); };
      for (const off of v47 ? KR.arch.shift : [0]) { path.length = 0; // RANGES_V47: the crest line, then the lines beside it
      for (let s = -KR.arch.reach * 4; s <= KR.arch.reach * 4; s++) { const [px, py] = rangeRidgePoint(seed, f, u0 + s / 4, kr); push(Math.floor(px - off * f.uy) - rx * 32, Math.floor(py + off * f.ux) - ry * 32); }
      if (!path.length) continue; const c = path.indexOf(low) >= 0 ? path.indexOf(low) : path.reduce((b, i, k) => (E(i) < E(path[b]) ? k : b), 0); let laidHere = false;
      for (const A of KR.arch.levels) { let l = c, r2 = c; if (!(E(path[c]) <= A - LANDFORM_DECKS.clear)) continue;
        while (l - 1 >= 0 && E(path[l - 1]) <= A - LANDFORM_DECKS.clear) l--; while (r2 + 1 < path.length && E(path[r2 + 1]) <= A - LANDFORM_DECKS.clear) r2++;
        const La = path[l - 1], Lb = path[r2 + 1]; if (La == null || Lb == null || !firm(T[La]) || !firm(T[Lb]) || Math.abs(E(La) - A) > 1 || Math.abs(E(Lb) - A) > 1 || T[La].slope || T[Lb].slope) continue;
        const run = path.slice(l, r2 + 1); if (run.length < KR.arch.minRun || (KR.arch.maxRun && run.length > KR.arch.maxRun) || new Set(run).size !== run.length || run.some((i) => used.has(i))) continue;
        const straight = run.every((i) => i % 32 === run[0] % 32) ? "y" : run.every((i) => (i - i % 32) === (run[0] - run[0] % 32)) ? "x" : null, rail = v47 && straight && (h(`arch-rail${run[0]}`) % 1000) / 1000 < KR.arch.rail; // RANGES_V47: a straight arch railed on a seeded share
        const d = landDeck(rx, ry, "arch", decks.length, A, run, v47 && straight ? { axis: straight, ...(rail ? { rail: true } : {}) } : {}); if (!landDeckFits(map, d, decks)) continue; decks.push(d); for (const i of run) used.add(i); laidHere = true; break; }
      if (laidHere) break; } } }
  // ledges on the sheer faces
  let ledges = 0;
  for (const [dx, dy] of [[0, -1], [1, 0], [-1, 0]]) { // the face's top lies north of, east of or west of its foot (a top south of its foot hides the ledge in the ordinary view)
    const foot = new Uint8Array(1024);
    for (let i = 0; i < 1024; i++) { if (lv[i] < 0 || used.has(i)) continue; const x = i % 32, y = (i - x) / 32, ax = x + dx, ay = y + dy; if (!inGrid(ax, ay)) continue; const a = idx(ax, ay), t = T[i];
      if (!firm(t) || t.slope || !firm(T[a]) || T[a].slope || E(a) - E(i) !== KR.ledge.drop) continue; foot[i] = 1; }
    const along = dx ? [0, 1] : [1, 0];
    for (let i = 0; i < 1024 && ledges < KR.ledge.max; i++) { if (!foot[i]) continue; const x = i % 32, y = (i - x) / 32, px = x - along[0], py = y - along[1]; if (inGrid(px, py) && foot[idx(px, py)] && E(idx(px, py)) === E(i)) continue; // a run's first tile
      const run = []; for (let k = 0; k < KR.ledge.maxRun; k++) { const X = x + along[0] * k, Y = y + along[1] * k; if (!inGrid(X, Y)) break; const j = idx(X, Y); if (!foot[j] || E(j) !== E(i)) break; run.push(j); }
      if (run.length < KR.ledge.minRun) continue; const d = landDeck(rx, ry, "ledge", decks.length, E(i) + KR.ledge.drop - KR.ledge.below, run); if (!landDeckFits(map, d, decks)) continue; decks.push(d); ledges++; for (const j of run) used.add(j); } }
  if (!decks.length) return;
  const kept = keepReachedDecks(map, assignLandTiers(decks), { grip: true, walls }); if (!kept.length) return;
  map.canopyDecks = [...(Array.isArray(map.canopyDecks) ? map.canopyDecks : []), ...kept];
  map.landDecks = { arches: kept.filter((d) => d.kind === "arch").length, ledges: kept.filter((d) => d.kind === "ledge").length, cells: kept.reduce((k, d) => k + d.cells.length, 0) };
}
const RANGE_FIRM = new Set(["foothillGrass", "rangeRock", "rangeSnow", "summitSnow", "talusSlope"]); // ground a chute or a rockslide may be laid on
const inMap = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 32;
function rangeFree(map) { // tiles no chute or rockslide may touch: objects (the cache too), spawns, and the trails
  const taken = new Uint8Array(1024); for (const o of [...(map.objects || []), ...(map.enemySpawns || [])]) { const x = Math.round(o.x), y = Math.round(o.y); if (inMap(x, y)) taken[idx(x, y)] = 1; }
  const free = (t) => !!t && !taken[idx(t.x, t.y)] && !t.blocked && !t.slope && !t.slide && !t.rockslide && t.landscape === "ranges" && RANGE_FIRM.has(t.kind);
  free.open = (t) => walkable(t) && !taken[idx(t.x, t.y)] && !t.slide; return free; }
// The plaza's reach with every scree chute one-way down (the real chutes can be climbed with dodges, and walked off sideways; this is
// the strict rule generation keeps): from a chute tile the only step is to the tile it carries you to. `reverse`: what can reach `start`.
export function slideReach(map, start = { x: 16, y: 16 }, reverse = false, walls = false) {
  const T = map.tiles, seen = new Uint8Array(1024), s0 = idx(start.x, start.y); if (!walkable(T[s0])) return seen; const q = [s0]; seen[s0] = 1;
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % 32, y = (i - x) / 32;
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (!inMap(nx, ny) || seen[j] || !walkable(T[j])) continue;
      const [a, b] = reverse ? [T[j], T[i]] : [T[i], T[j]], ddx = reverse ? -dx : dx, ddy = reverse ? -dy : dy;
      if ((a.slide && (a.slide.dx !== ddx || a.slide.dy !== ddy)) || !step(a, b)) continue;
      if (walls && sideWalled(T[i], T[j], dx, dy)) continue; seen[j] = 1; q.push(j); } }
  return seen;
}
function slideBoth(map, walls) { const go = slideReach(map, undefined, false, walls), back = slideReach(map, undefined, true, walls); for (let i = 0; i < 1024; i++) go[i] &= back[i]; return go; }
function placeChutes(map, seed, rx, ry, mine, mask, walls, h, order) {
  const S = RANGES.slide, T = map.tiles, free = rangeFree(map), before = slideBoth(map, walls); let made = 0;
  const near = (t) => N4.some(([dx, dy]) => !inMap(t.x + dx, t.y + dy) || mask[idx(t.x + dx, t.y + dy)]);
  const tops = mine.filter((t) => free(t) && (t.elev || 0) >= S.minLevel && t.x >= 2 && t.y >= 2 && t.x <= 29 && t.y <= 29 && !near(t) && valueNoise(`${seed}:ranges:chute`, (rx * 32 + t.x) / S.scale, (ry * 32 + t.y) / S.scale) > S.above).sort(order("s")).slice(0, S.tries);
  for (const top of tops) { if (made >= S.max) break; if (!free(top)) continue;
    const run = [top]; let at = top, end = null;
    while (run.length <= S.len[1]) { // follow the fall line: the lowest neighbour, one level down at most, never up
      let next = null; for (const [dx, dy] of N4) { const n = inMap(at.x + dx, at.y + dy) && T[idx(at.x + dx, at.y + dy)]; if (!n || !walkable(n) || (n.elev || 0) > (at.elev || 0) || (at.elev || 0) - (n.elev || 0) > 1) continue; if (!next || (n.elev || 0) < (next.elev || 0)) next = n; }
      if (!next || run.includes(next)) break;
      if (run.length >= S.len[0] && (next.elev || 0) < (at.elev || 0) && (!free(next) || run.length === S.len[1] || (next.elev || 0) === 0)) { end = next; break; }
      if (!free(next) || near(next) || next.x < 1 || next.y < 1 || next.x > 30 || next.y > 30) break;
      run.push(next); at = next; }
    if (!end || (end.elev || 0) >= (top.elev || 0) || !free.open(end) || end.x < 1 || end.y < 1 || end.x > 30 || end.y > 30) continue;
    const was = run.map((t) => ({ kind: t.kind, slope: t.slope }));
    for (let k = 0; k < run.length; k++) { const t = run[k], n = run[k + 1] || end; Object.assign(t, { kind: "chuteSlope", slope: true, slide: { dx: n.x - t.x, dy: n.y - t.y } }); }
    const now = slideBoth(map, walls); let cut = false; for (let i = 0; i < 1024 && !cut; i++) if (before[i] && !now[i] && !T[i].slide) cut = true;
    if (cut) { run.forEach((t, k) => { t.kind = was[k].kind; if (!was[k].slope) delete t.slope; delete t.slide; }); continue; }
    made++; }
  if (made) map.chutes = made;
}
function placeRockslides(map, seed, rx, ry, mine, mask, h, order) {
  const K = RANGES.rockslide, T = map.tiles, free = rangeFree(map); if ((h("rockslide") % 1000) / 1000 >= K.chance) return;
  const zones = [], want = 1 + (h("rockslides") % K.max);
  const crags = mine.filter((t) => free(t) && (t.elev || 0) >= K.minLevel && t.x >= 1 && t.y >= 1 && t.x <= 30 && t.y <= 30 && (t.kind === "rangeRock" || t.kind === "rangeSnow" || t.kind === "summitSnow")).sort(order("r")).slice(0, K.tries);
  for (const src of crags) { if (zones.length >= want) break; if (zones.some((z) => Math.hypot(z.x - src.x, z.y - src.y) < K.spacing)) continue;
    for (const [dx, dy] of N4) { const lane = []; let prev = src;
      for (let k = 1; k <= K.len[1]; k++) { const x = src.x + dx * k, y = src.y + dy * k; if (x < 1 || y < 1 || x > 30 || y > 30) break; const t = T[idx(x, y)]; if (!free(t) || mask[idx(x, y)] || (t.elev || 0) > (prev.elev || 0)) break; lane.push(t); prev = t; }
      if (lane.length < K.len[0] || (src.elev || 0) - (lane[lane.length - 1].elev || 0) < K.minDrop) continue;
      const n = zones.length, periodic = (h(`rp${n}`) % 1000) / 1000 < K.periodic, period = periodic ? K.period[0] + (h(`rq${n}`) % (K.period[1] - K.period[0] + 1)) : 0, id = `ranges-rockslide-${rx}-${ry}-${n}`;
      src.kind = "crackedCrag"; src.rockslide = id; for (const t of lane) { t.kind = "rockfallSlope"; t.rockslide = id; }
      zones.push({ id, x: src.x, y: src.y, dx, dy, len: lane.length, period, phase: "armed", timer: period, hits: {} }); break; } }
  if (zones.length) map.rockslides = zones;
}
// A rockslide's stone `k` at `t` seconds into its fall: how far down its lane (tiles from the crag's middle), or -1 while not rolling.
export function rockAlong(zone, k, t) { const K = RANGES.rockslide, d = (t - k * K.gap) * K.speed; return d < 0 || d > zone.len + .5 ? -1 : d; }
export const rockslideFallTime = (zone) => (zone.len + .5) / RANGES.rockslide.speed + (RANGES.rockslide.rocks - 1) * RANGES.rockslide.gap;
export const rockslideDamage = (level, maxHp, ring = 0) => { const K = RANGES.rockslide; return trapHit(K.share, K.base + K.perLevel * Math.max(1, Number(level) || 1), level, maxHp, ring); }; // the traps' rule, by level and ring (dungeon-traps.ts TRAP_REGION)
// One frame of a section's rockslides (game.ts). `world`: { player, guarded (jumping or a dodge's guard), level, maxHp, ring and sigil
// (dungeon-traps.ts TRAP_REGION; game.ts trapRing, trapSigil), warn(zone) }. Phases: armed (counting its period when it has one) -> warning -> falling -> rest -> armed. One rolls at a time.
export function tickRockslides(map, world, dt) {
  const zones = map?.rockslides; if (!zones) return 0; const K = RANGES.rockslide, p = world.player, fx = Math.floor(p.x + .5), fy = Math.floor(p.y + .75), under = map.tiles[fy * 32 + fx]; let busy = false, hurt = 0;
  for (const z of zones) if (z.phase === "warning" || z.phase === "falling") busy = true;
  for (const z of zones) { z.timer = (Number(z.timer) || 0) - dt;
    if (z.phase === "armed") { if (!busy && ((under && under.rockslide === z.id) || (z.period > 0 && z.timer <= 0))) { z.phase = "warning"; z.timer = K.warn; z.hits = {}; busy = true; world.warn?.(z); } else if (z.period > 0 && z.timer <= 0) z.timer = z.period; else if (!(z.period > 0)) z.timer = 0; }
    else if (z.phase === "warning") { if (z.timer <= 0) { z.phase = "falling"; z.timer = rockslideFallTime(z); } }
    else if (z.phase === "falling") {
      const t = rockslideFallTime(z) - Math.max(0, z.timer), ox = p.x + .5 - (z.x + .5), oy = p.y + .75 - (z.y + .5), along = ox * z.dx + oy * z.dy, side = Math.abs(ox * -z.dy + oy * z.dx);
      if (!z.hits.player && !world.guarded && side < K.half) for (let k = 0; k < K.rocks; k++) { const d = rockAlong(z, k, t); if (d >= 0 && Math.abs(d - along) < K.reach) { z.hits.player = true; const raw = rockslideDamage(world.level, world.maxHp, world.ring || 0), dmg = world.sigil > 1 ? Math.max(1, Math.min(Math.round(raw * world.sigil), Math.floor(TRAP_REGION.hardCap * (Number(world.maxHp) || 0)))) : raw; p.hp -= dmg; hurt += dmg; break; } }
      if (z.timer <= 0) { z.phase = "rest"; z.timer = K.rest; } }
    else if (z.phase === "rest" && z.timer <= 0) { z.phase = "armed"; z.timer = z.period || 0; } }
  return hurt;
}
// The scree chutes' carry (game.ts, each grounded frame off a dodge): the step `dx, dy` the Wayfarer would take, carried down the
// chute underfoot. Written into `out` (no allocation); false when not on a chute, or when the tile it carries to is not open and lower.
const SLIDE_OUT = { dx: 0, dy: 0 };
export function slideCarry(map, px, py, dx, dy, dt, out = SLIDE_OUT) {
  const t = tileUnder(map, 32, px, py), s = t?.slide; if (!s || !map?.ranges) return false;
  const n = map.tiles[idx(t.x + s.dx, t.y + s.dy)]; if (!inMap(t.x + s.dx, t.y + s.dy) || !walkable(n) || (n.elev || 0) > (t.elev || 0)) return false;
  const S = RANGES.slide, carry = S.speed * dt, along = dx * s.dx + dy * s.dy;
  const kept = along >= 0 ? along : Math.max(along * S.against, -carry * (1 - S.netDown)); // walking up it is damped, and never outruns the carry
  out.dx = dx + (kept - along + carry) * s.dx; out.dy = dy + (kept - along + carry) * s.dy; return out;
}
// The palette regions (release 625, version 10): bare ground in such a region becomes its `ground`, with wadeable `pool`s where
// one noise rises and impassable `block`s (never on protected ground) where another peaks; a jungle also grows dense trees
// (`trees`, choppable like the forest's, capped per section). One table row per region: mobile-cheap, no per-frame cost.
export const PALETTE_REGIONS = {
  jungle: { ground: "jungleFloor", pool: { kind: "jungleMire", scale: 3.4, above: .74 }, block: { kind: "buttressRoot", scale: 1.2, above: .9 }, trees: { density: .3, max: 110, forms: ["canopy", "canopy", "canopy", "spindle", "shrub"] } },
  biomech: { ground: "ribPlate", pool: { kind: "oilSlick", scale: 3.8, above: .76 }, block: { kind: "ribSpire", scale: 1.25, above: .86 } },
  salt: { ground: "saltCrust", pool: { kind: "brinePool", scale: 3, above: .66 }, block: { kind: "saltStack", scale: 1.3, above: .91 } },
  crystal: { ground: "crystalShale", pool: { kind: "prismPool", scale: 4, above: .78 }, block: { kind: "crystalCluster", scale: 1.15, above: .87 } },
  fungal: { ground: "sporeLoam", pool: { kind: "sporeBed", scale: 3.2, above: .72 }, block: { kind: "giantCap", scale: 1.4, above: .87 } },
  // Release 629 (version 11): the second batch.
  petrified: { ground: "stoneLitter", pool: { kind: "silicaPool", scale: 3.6, above: .8 }, block: { kind: "stoneTrunk", scale: 1.1, above: .84 }, version: 11 },
  savanna: { ground: "savannaGrass", pool: { kind: "wateringHole", scale: 5, above: .8 }, block: { kind: "acacia", scale: 1.6, above: .9 }, version: 11 },
  reef: { ground: "reefFlat", pool: { kind: "tidePool", scale: 2.8, above: .68 }, block: { kind: "coralHead", scale: 1.2, above: .88 }, version: 11 },
  amber: { ground: "amberLitter", pool: { kind: "amberPool", scale: 3.6, above: .78 }, block: { kind: "amberTree", scale: 1.15, above: .85 }, version: 11 },
  obsidian: { ground: "obsidianFloor", pool: { kind: "quicksilverPool", scale: 3.8, above: .78 }, block: { kind: "obsidianShard", scale: 1.2, above: .87 }, version: 11 },
};
export const PALETTE_BLOCKERS = Object.values(PALETTE_REGIONS).map((r) => r.block.kind);
function applyPaletteRegions(map, seed, rx, ry, mask, hamlet, version = 10) {
  let touched = 0; const grove = [];
  for (const t of map.tiles) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y, type = regionTile(seed, gx, gy, Math.min(version, 11)).type, P = PALETTE_REGIONS[type]; if (!P || (P.version || 10) > version) continue; // 629: version 11 adds the second batch
    if (version >= 26 && REGIONS_V26.chance[type] && regionTile(seed, gx, gy, 26).type === REGIONS_V26.to) continue; // version 26: the Marrowworks lay it
    if (version >= 28 && REGIONS_V28.chance[type] && regionTile(seed, gx, gy, 28).type === REGIONS_V28.to) continue; // version 28: the Oasis Ergs lay it
    if (version >= 34 && REGIONS_V34.chance[type] && regionTile(seed, gx, gy, 34).type === REGIONS_V34.to) continue; // version 34: the Lantern Wards lay it
    if (version >= 37 && REGIONS_V37.chance[type] && regionTile(seed, gx, gy, 37).type === REGIONS_V37.to) continue; // version 37: the Painted Hills lay it
    const block = !mask[idx(t.x, t.y)] && valueNoise(`${seed}:${type}:block`, gx / P.block.scale, gy / P.block.scale) > P.block.above;
    const pool = valueNoise(`${seed}:${type}:pool`, gx / P.pool.scale, gy / P.pool.scale) > P.pool.above;
    Object.assign(t, block ? { kind: P.block.kind, blocked: true, landscape: type } : { kind: pool ? P.pool.kind : P.ground, landscape: type }); touched++;
    if (P.trees && !block && !pool && !mask[idx(t.x, t.y)]) grove.push(t);
  }
  if (touched) map.paletteRegion = true;
  // Release 629 (version 11): blocks never seal anything off. None stands beside a thing you can use; and while some open ground
  // the plaza cannot reach touches a block, the shortest run of blocks from reachable ground to it turns back to ground (a
  // breadth-first search over block tiles; a few rounds at most, 1024 tiles each).
  if (touched && version >= 11) {
    const near = new Set(); for (const o of map.objects || []) if (o.actions?.length) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) near.add(idx(Math.round(o.x) + dx, Math.round(o.y) + dy));
    const unblock = (t) => Object.assign(t, { kind: PALETTE_REGIONS[t.landscape].ground, blocked: false }), isBlock = (t) => t?.blocked && PALETTE_BLOCKERS.includes(t.kind);
    for (const t of map.tiles) if (isBlock(t) && near.has(idx(t.x, t.y))) unblock(t);
    for (let round = 0; round < 8; round++) {
      const seen = reachableFromPlaza(map), from = new Int16Array(1024).fill(-1), q = []; let hit = -1;
      for (let i = 0; i < 1024; i++) if (seen[i]) { from[i] = i; q.push(i); }
      for (let h = 0; h < q.length && hit < 0; h++) { const i = q[h], x = i % 32, y = Math.floor(i / 32);
        for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const j = idx(nx, ny), n = map.tiles[j]; if (from[j] >= 0) continue;
          if (!seen[i] && !n.blocked && !LETHAL_KINDS.has(n.kind)) { hit = i; break; } // a block that touches sealed-off open ground
          if (isBlock(n)) { from[j] = i; q.push(j); } } }
      if (hit < 0) break;
      for (let i = hit; !seen[i]; i = from[i]) unblock(map.tiles[i]);
    }
  }
  if (!hamlet && grove.length) { const T = PALETTE_REGIONS.jungle.trees, made = [];
    for (const t of grove) { const h = hashSeed(`${seed}:jungle:v1:${rx * 32 + t.x}:${ry * 32 + t.y}`); if ((h % 1000) / 1000 < T.density) made.push([t, h]); }
    made.sort((a, b) => (a[1] >>> 7) % 9973 - (b[1] >>> 7) % 9973);
    for (const [t, h] of made.slice(0, T.max)) { const form = T.forms[(h >>> 4) % T.forms.length]; map.objects.push({ id: `jungle-${rx}-${ry}-${t.x}-${t.y}`, kind: "tree", x: t.x, y: t.y, state: "standing", actions: ["cut", "ignite"], environmental: true, forest: true, jungle: true, vegetationForm: form, scale: form === "canopy" ? 1.35 : form === "shrub" ? .8 : 1.15 }); }
  }
  return touched;
}
function applyPillarGround(map, seed, rx, ry, mask, version = 8) {
  let touched = 0; const P = PILLARS;
  for (const t of map.tiles) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y; if (regionTile(seed, gx, gy, 8).type !== "pillars") continue;
    if (version >= 34 && regionTile(seed, gx, gy, 34).type === REGIONS_V34.to) continue; // version 34: the Lantern Wards lay it
    if (version >= 37 && regionTile(seed, gx, gy, 37).type === REGIONS_V37.to) continue; // version 37: the Painted Hills lay it
    const spire = !mask[idx(t.x, t.y)] && valueNoise(`${seed}:pillars:hoodoo`, gx / P.hoodoo.scale, gy / P.hoodoo.scale) > P.hoodoo.above;
    Object.assign(t, spire ? { kind: "hoodoo", blocked: true, landscape: "pillars" } : { kind: "pillarGround", landscape: "pillars" }); touched++;
  }
  if (touched) map.pillarlands = true;
  return touched;
}
// Release 631 (Tim, 2026-10-31: "giant trees you can climb by jumping between platforms... to a platform or dungeon"); 633 ("1-2
// tile wide tiles that you can hop between... super tall"); release 637 (Tim, 2026-11-01: "The tree is just a little too busy...
// they just look like platforms around the tree, when they could just be branches that are poking off... extending from the tree
// that you can hop onto, and then hop up to get to higher heights... something like the divine towers in Elden Ring... mostly
// traversal... constantly being scared of dying... super tall... the real goal is to get to the top"). From version 12 a share
// (`chance`) of jungle sections grow one great tree:
// - its trunk, a `trunk`-square column of `canopyTrunk`, and its top is the crown: a platform you stand on, with the door;
// - from each side of the trunk two branches stick straight out (in the side's first and last column, a gap column between), each
//   rising one level a tile as it goes (slope tiles: walked, not hopped), `reach` tiles long as the ground allows;
// - the climb: out along one branch to its tip, a hop across the gap to the tip of its twin, back up the twin to the trunk, over a
//   knot of wood at the corner to the next side, and so round the four sides; the last branch ends one hop below the crown.
// Every branch tile is a sky platform (a hop keeps its height over the gap). The first tile is level 1 and flat, so creatures
// cannot step on; nothing spawns up there; jungle trees on its ground are cleared. A fall is a fall: the leaf glider opens only from
// the crown. Bounded: one tree, a few hundred tile checks, once per section.
export const CANOPY = { chance: .55, trunk: 3, reach: [3, 7], tries: 80, starfield: .5 };
// The jungle ground a great tree may grow on (versions 12 and 13): flat jungle floor, mire or root, clear of the plaza, the exit
// lines, structures and anything standing there but the jungle's own trees.
// Release 672 (version 14): the tree region with the most of its own ground in this section, if it has `minTiles` of it.
function treeRegion(map) {
  const n = {}; for (const t of map.tiles) { const R = TREES_V14.regions[t.landscape]; if (R && R.ground.includes(t.kind)) n[t.landscape] = (n[t.landscape] || 0) + 1; }
  const best = Object.entries(n).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0];
  return best && best[1] >= TREES_V14.minTiles ? best[0] : null;
}
function canopyGround(map, region = null) {
  const at = (x, y) => map.tiles[idx(x, y)], ex = map.exits || {}, near = (c, v) => Number.isFinite(c) && Math.abs(v - c) <= 1, objAt = new Set((map.objects || []).filter((o) => !o.jungle && !(region && o.forest)).map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const exitLine = (x, y) => (near(ex.north, x) && y <= 16) || (near(ex.south, x) && y >= 16) || (near(ex.west, y) && x <= 16) || (near(ex.east, y) && x >= 16);
  return (x, y) => { const t = x >= 1 && y >= 1 && x <= 30 && y <= 30 && at(x, y); return !!t && (region ? t.landscape === region && TREES_V14.regions[region].ground.includes(t.kind) : t.landscape === "jungle") && !t.structure && !t.buildingId && !t.environment && !t.slope && !(t.elev > 0) && !exitLine(x, y) && !(x >= 12 && x <= 20 && y >= 12 && y <= 20) && !objAt.has(idx(x, y)) && (region ? true : t.kind === "jungleFloor" || t.kind === "jungleMire" || t.kind === "buttressRoot"); };
}
// Great-tree review (2026-11-05): the Far Sleep's dream pass (applyDream) flattened any great tree in its way, leaving the tree's
// record, its door and `canopy` flags on marble. Version 18 grows no tree where the section dreams; for the sections pinned
// before, a tree whose crown is no longer wood is struck from the record here (after the terrain passes, before anything reads
// map.canopy), so no Crown Rest, door or sky hop points at a tree that is not there. Tiles keep their shapes: nothing regenerates.
export function mendCanopy(map) {
  const c = map?.canopy; if (!c) return false;
  const crown = []; for (let j = 0; j < c.size; j++) for (let i = 0; i < c.size; i++) crown.push(map.tiles[idx(c.x0 + i, c.y0 + j)]);
  if (crown.every((t) => t && t.kind === "canopyTrunk" && t.elev === c.top)) return false;
  for (const t of map.tiles) if (t.canopy) for (const k of ["canopy", "skyPlatform", "leaves", "look", "pad", "walk"]) delete t[k];
  map.objects = (map.objects || []).filter((o) => o.kind !== "canopyGate");
  delete map.canopy; delete map.canopyDecks; return true;
}
// Would the rite's tree fit here? Tried on a copy, so the section is left as it is.
export function riteTreeFits(map, seed, rx, ry) {
  if (map.canopy) return false;
  const copy = { ...map, tiles: map.tiles.map((t) => ({ ...t })), objects: (map.objects || []).map((o) => ({ ...o })), enemySpawns: (map.enemySpawns || []).map((q) => ({ ...q })), canopy: null };
  return !!growRiteTree(copy, seed, rx, ry);
}
// The Rite of Ascendancy (ascendancy.ts): its tree grows in any country, on open natural ground clear of the plaza, the exit lines
// and what stands there; the same tree each load (growTrees' hashes). Returns map.canopy or null when there is no room.
export function growRiteTree(map, seed, rx, ry, keepClear = [], treeVersion = 0, objects = null) { // treeVersion 23 and on: the canopy layer too (trees.ts TREES_V23) // objects: what stood on the section when it loaded (Game.placeSapling's snapshot), so the tree a rite raises mid-visit is the one every later load grows // treeVersion: the rite's record's (ascendancy.ts ASCENDANCY.treeVersion); 22 and on try a broad tree first (trees.ts TREES_V22)
  if (map.canopy) return map.canopy;
  const at = (x, y) => map.tiles[idx(x, y)], ex = map.exits || {}, near = (c, v) => Number.isFinite(c) && Math.abs(v - c) <= 1;
  const exitLine = (x, y) => (near(ex.north, x) && y <= 16) || (near(ex.south, x) && y >= 16) || (near(ex.west, y) && x <= 16) || (near(ex.east, y) && x >= 16);
  const objAt = new Set((objects || map.objects || []).filter((o) => !o.forest && !o.jungle && !o.environmental).map((o) => idx(Math.round(o.x), Math.round(o.y))));
  const clear = new Set(keepClear.map(([x, y]) => idx(x, y)));
  const ground = (x, y) => { const t = x >= 1 && y >= 1 && x <= 30 && y <= 30 && at(x, y); return !!t && !t.blocked && !t.structure && !t.buildingId && !t.environment && !t.slope && !(t.elev > 0) && !t.canopy && !DEEP_WATER.includes(t.kind) && !exitLine(x, y) && !(x >= 12 && x <= 20 && y >= 12 && y <= 20) && !objAt.has(idx(x, y)) && !clear.has(idx(x, y)); };
  return growTrees(map, seed, rx, ry, { ground, reachable: reachableFromPlaza, trapped: (m) => trappedTiles(m, 32, 32, { x: 16, y: 16 }), version: 14, region: "rite", force: true, broad: treeVersion >= TREES_V22.version, layer: treeVersion >= TREES_V23.version, net: treeVersion >= TREES_V24.version, tiered: treeVersion >= TREES_V25.version, grove: treeVersion >= TREES_V26.version, features: treeVersion >= TREES_V27.version, life: treeVersion >= TREES_V28.version, safe: treeVersion >= TREES_V29.version });
}
function buildCanopyTree(map, seed, rx, ry) {
  const C = CANOPY, h = (k) => hashSeed(`${seed}:canopy:v3:${rx}:${ry}:${k}`), at = (x, y) => map.tiles[idx(x, y)];
  if ((hashSeed(`${seed}:canopy-grow:v1:${ry * 7919 + rx}`) % 1000) / 1000 >= C.chance) return null;
  const ground = canopyGround(map);
  const walked = reachableFromPlaza(map), N = C.trunk;
  // The four sides in climbing order, each as: outward direction, the side's first and last column (from the previous corner
  // round to the next), and the corner knot that follows it.
  const sides = (tx, ty) => [
    { d: [1, 0], a: [tx + N, ty], b: [tx + N, ty + N - 1], knot: [tx + N, ty + N] },
    { d: [0, 1], a: [tx + N - 1, ty + N], b: [tx, ty + N], knot: [tx - 1, ty + N] },
    { d: [-1, 0], a: [tx - 1, ty + N - 1], b: [tx - 1, ty], knot: [tx - 1, ty - 1] },
    { d: [0, -1], a: [tx, ty - 1], b: [tx + N - 1, ty - 1], knot: null }];
  for (let t = 0; t < C.tries; t++) {
    const tx = 2 + h(`x${t}`) % 26, ty = 2 + h(`y${t}`) % 26; let fine = true;
    for (let j = 0; j < N && fine; j++) for (let i = 0; i < N && fine; i++) fine = ground(tx + i, ty + j);
    if (!fine) continue;
    const S = sides(tx, ty), plan = [];
    for (const sd of S) { // the longest reach the ground allows for both branches of the side, at most the hashed reach
      const want = C.reach[0] + h(`r${t}:${plan.length}`) % (C.reach[1] - C.reach[0] + 1); let L = 0;
      for (let r = 0; r < want; r++) { if (![sd.a, sd.b].every(([x, y]) => ground(x + sd.d[0] * r, y + sd.d[1] * r))) break; L = r + 1; }
      if (L < C.reach[0] || (sd.knot && !ground(...sd.knot))) { fine = false; break; }
      plan.push({ ...sd, L });
    }
    if (!fine) continue;
    const foot = S[0].a, step = [foot[0], foot[1] - 1]; if (!walked[idx(step[0], step[1])] || !ground(step[0], step[1])) continue; // the climb starts from ground you can walk to: the tile beside the first branch, outside every bough
    // Lay the climb.
    const laid = [], saved = new Map(), keep = (x, y) => { if (!saved.has(idx(x, y))) saved.set(idx(x, y), { ...at(x, y) }); };
    const put = (x, y, elev, slope, kind = "canopyBranch") => { keep(x, y); Object.assign(at(x, y), { kind, elev, slope, blocked: false, canopy: true, skyPlatform: true }); laid.push([x, y]); };
    let lv = 0;
    for (const sd of plan) {
      for (let r = 0; r < sd.L; r++) { lv++; put(sd.a[0] + sd.d[0] * r, sd.a[1] + sd.d[1] * r, lv, !(lv === 1)); } // out, rising (the very first tile flat)
      lv++; // the hop across the gap at the tips
      for (let r = sd.L - 1; r >= 0; r--) { put(sd.b[0] + sd.d[0] * r, sd.b[1] + sd.d[1] * r, lv, true); if (r) lv++; } // back in, rising
      if (sd.knot) { lv++; put(sd.knot[0], sd.knot[1], lv, false); }
    }
    const top = lv + 1; // one hop up from the last branch onto the crown
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { keep(tx + i, ty + j); Object.assign(at(tx + i, ty + j), { kind: "canopyTrunk", elev: top, slope: false, blocked: false, canopy: true, skyPlatform: true }); laid.push([tx + i, ty + j]); }
    if (!reachableFromPlaza(map)[idx(step[0], step[1])]) { for (const [i, t0] of saved) { const t = map.tiles[i]; for (const k of Object.keys(t)) delete t[k]; Object.assign(t, t0); } continue; } // the boughs cut the foot off: try elsewhere
    const all = new Set(laid.map(([x, y]) => idx(x, y)));
    map.objects = (map.objects || []).filter((o) => !(o.jungle && all.has(idx(Math.round(o.x), Math.round(o.y)))));
    const dest = (hashSeed(`${seed}:canopy-door:v1:${ry * 7919 + rx}`) % 1000) / 1000 < C.starfield ? "starfield" : "cloud";
    map.objects.push({ id: `canopy-gate-${rx}-${ry}`, kind: "canopyGate", name: dest === "starfield" ? "A door in the great tree, full of stars" : "A door in the great tree, full of cloud", x: tx + 1, y: ty + 1, dest, actions: ["enter"], state: "open" });
    map.canopy = { x0: tx, y0: ty, size: N, height: top, top, branches: plan.length * 2, reach: plan.map((q) => q.L), dest, box: { x: tx - C.reach[1], y: ty - C.reach[1], n: N + 2 * C.reach[1] } };
    map.enemySpawns = (map.enemySpawns || []).filter((q) => !all.has(idx(Math.round(q.x), Math.round(q.y))));
    return map.canopy;
  }
  return null;
}
function buildMesas(map, seed, rx, ry) {
  const P = PILLARS, h = (k) => hashSeed(`${seed}:pillars:v1:${rx}:${ry}:${k}`), at = (x, y) => map.tiles[idx(x, y)], ex = map.exits || {}, near = (c, v) => Number.isFinite(c) && Math.abs(v - c) <= 1;
  const exitLine = (x, y) => (near(ex.north, x) && y <= 16) || (near(ex.south, x) && y >= 16) || (near(ex.west, y) && x <= 16) || (near(ex.east, y) && x >= 16);
  const taken = new Set(), ground = (x, y, spire = false) => { const t = x >= 1 && y >= 1 && x <= 30 && y <= 30 && at(x, y); return !!t && t.landscape === "pillars" && (t.kind === "pillarGround" ? !t.blocked : spire && t.kind === "hoodoo") && !t.structure && !t.buildingId && !t.environment && !t.slope && !(t.elev > 0) && !exitLine(x, y) && !(x >= 12 && x <= 20 && y >= 12 && y <= 20) && !taken.has(`${x},${y}`); };
  const square = (x0, y0, n) => Array.from({ length: n * n }, (_, i) => [x0 + i % n, y0 + Math.floor(i / n)]);
  const DIRS = [[1, 0], [0, 1], [-1, 0], [0, -1]], out = [], count = P.mesas[0] + h("n") % (P.mesas[1] - P.mesas[0] + 1);
  const holds = (map.objects || []).filter((o) => P.prefer.includes(o.kind)).sort((a, b) => P.prefer.indexOf(a.kind) - P.prefer.indexOf(b.kind));
  const tryHold = Math.min(holds.length, 2) * P.holdTries; // a held thing is tried at several sizes and places on the top
  for (let t = 0; t < tryHold + P.tries && out.length < count; t++) {
    const o = t < tryHold ? holds[Math.floor(t / P.holdTries)] : null; if (o && out.some((q) => q.holds === o)) continue;
    const n = P.size[0] + h(`s${t}`) % (P.size[1] - P.size[0] + 1), cx = o ? Math.round(o.x) : 3 + h(`x${t}`) % 26, cy = o ? Math.round(o.y) : 3 + h(`y${t}`) % 26;
    const x0 = o ? cx - h(`ox${t}`) % n : cx - Math.floor(n / 2), y0 = o ? cy - h(`oy${t}`) % n : cy - Math.floor(n / 2), top = square(x0, y0, n);
    if (!top.every(([x, y]) => ground(x, y, true))) continue;
    let stair = null;
    for (let k = 0; k < 4 && !stair; k++) {
      const [dx, dy] = DIRS[(h(`d${t}`) + k) % 4], steps = [], gaps = []; let edge = dx > 0 ? x0 + n - 1 : dx < 0 ? x0 : dy > 0 ? y0 + n - 1 : y0;
      const along = dx ? Math.max(y0, Math.min(y0 + n - P.step, cy - Math.floor(P.step / 2))) : Math.max(x0, Math.min(x0 + n - P.step, cx - Math.floor(P.step / 2)));
      for (let lv = P.height - 1; lv >= 1; lv--) {
        const g0 = edge + (dx || dy) * 1, s0 = g0 + (dx || dy) * P.gap; // the gap's first line, then the pillar's first line
        for (let g = 0; g < P.gap; g++) for (let i = 0; i < P.step; i++) gaps.push(dx ? [g0 + (dx || dy) * g, along + i] : [along + i, g0 + (dx || dy) * g]);
        const near0 = s0, far0 = s0 + (dx || dy) * (P.step - 1), lo = Math.min(near0, far0);
        for (let a = 0; a < P.step; a++) for (let i = 0; i < P.step; i++) steps.push(dx ? [lo + a, along + i, lv] : [along + i, lo + a, lv]);
        edge = far0;
      }
      if (gaps.every(([x, y]) => ground(x, y)) && steps.every(([x, y]) => ground(x, y, true))) stair = { steps, gaps };
    }
    if (!stair) continue;
    const raise = (x, y, elev) => { const t = at(x, y); Object.assign(t, { kind: "skyPlatform", elev, slope: false, blocked: false, skyPlatform: true, mesa: true }); }; // a hoodoo in the way is part of it
    for (const [x, y] of top) raise(x, y, P.height); for (const [x, y, lv] of stair.steps) raise(x, y, lv);
    for (const [x, y] of [...top, ...stair.steps, ...stair.gaps]) taken.add(`${x},${y}`);
    for (let y = y0 - P.gapBetween; y < y0 + n + P.gapBetween; y++) for (let x = x0 - P.gapBetween; x < x0 + n + P.gapBetween; x++) taken.add(`${x},${y}`);
    out.push({ x0, y0, size: n, height: P.height, holds: o || null, steps: stair.steps.length / (P.step * P.step) });
  }
  if (!out.length) return null;
  map.mesas = out.map((q) => ({ ...q, holds: q.holds ? q.holds.kind : null })); const raised = (q) => at(Math.round(q.x), Math.round(q.y))?.mesa;
  map.enemySpawns = (map.enemySpawns || []).filter((q) => !raised(q));
  return out;
}
// Moonlands (release 579, version 6): bare ground in a lunar region turns to grey dust, pocked with craters (`MOON.craters`
// per section, radius `radius`): a darker bowl inside a pale rim. Both are walkable, so nothing is ever cut off; read per tile,
// so the region's edge wanders. Bounded per section: no per-frame cost beyond the ground texture.
export const MOON = { craters: [2, 4], radius: [1.8, 4.6], rim: .9 };
function applyMoonlands(map, seed, rx, ry, version = 6) {
  let touched = 0;
  for (const t of map.tiles) {
    if (t.structure || t.buildingId || t.blocked || t.landscape || !BARE_GROUND.has(t.kind)) continue;
    if (regionTile(seed, rx * 32 + t.x, ry * 32 + t.y, 6).type !== "lunar") continue;
    if (version >= 25 && regionTile(seed, rx * 32 + t.x, ry * 32 + t.y, 25).type === "regolith") continue; // the Lunar Wastes lay it
    t.kind = "moonDust"; t.landscape = "lunar"; touched++;
  }
  if (!touched) return 0;
  const M = MOON, h = (k) => hashSeed(`${seed}:moon:v1:${rx}:${ry}:${k}`), n = M.craters[0] + h("n") % (M.craters[1] - M.craters[0] + 1);
  for (let k = 0; k < n; k++) {
    const r = M.radius[0] + (h(`r${k}`) % 1000) / 1000 * (M.radius[1] - M.radius[0]), cx = 4 + h(`x${k}`) % 24, cy = 4 + h(`y${k}`) % 24;
    for (let y = Math.floor(cy - r - 1); y <= cy + r + 1; y++) for (let x = Math.floor(cx - r - 1); x <= cx + r + 1; x++) {
      if (x < 0 || y < 0 || x > 31 || y > 31) continue; const t = map.tiles[idx(x, y)];
      if (t.kind !== "moonDust" && t.kind !== "craterFloor" && t.kind !== "craterRim") continue;
      const d = Math.hypot(x - cx, y - cy); if (d < r - M.rim) t.kind = "craterFloor"; else if (d <= r && t.kind === "moonDust") t.kind = "craterRim";
    }
  }
  return touched;
}
function applyWoodsAndFrost(map, seed, rx, ry, mask, hamlet, version = 5) {
  let touched = 0; const grove = [];
  for (const t of map.tiles) {
    if (t.structure || t.buildingId || t.blocked && !t.landscape) continue;
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y, type = regionTile(seed, gx, gy, 5).type;
    if (type === "forest" && !t.landscape && BARE_GROUND.has(t.kind)) { t.kind = "forestFloor"; t.landscape = "forest"; touched++; if (!mask[idx(t.x, t.y)]) grove.push(t); }
    else if (type === "forest" && t.kind === "bogGround" && !mask[idx(t.x, t.y)]) grove.push(t); // swamp woods
    else if (type === "frost") {
      if (version >= 30 && regionTile(seed, gx, gy, 30).type === REGIONS_V30.to) continue; // version 30: the Great Ranges lay it
      if (version >= 31 && regionTile(seed, gx, gy, 31).type === REGIONS_V31.to) continue; // version 31: the Frozen Sea lays it
      if (!t.landscape && BARE_GROUND.has(t.kind)) {
        const spire = !mask[idx(t.x, t.y)] && valueNoise(`${seed}:frost:spire`, gx / FROST.spire.scale, gy / FROST.spire.scale) > FROST.spire.above;
        Object.assign(t, spire ? { kind: "iceSpire", blocked: true, landscape: "frost" } : { kind: "snowField", landscape: "frost" }); touched++;
      } else if (t.landscape === "lake" && (t.kind === "lakeWater" || t.kind === "shallows")) { Object.assign(t, { kind: "lakeIce", blocked: false, landscape: "frost" }); touched++; }
    }
  }
  if (hamlet || !grove.length) return touched;
  const W = WOODS, giants = [], made = [];
  for (const t of grove) {
    const gx = rx * 32 + t.x, gy = ry * 32 + t.y, h = hashSeed(`${seed}:woods:v1:${gx}:${gy}`);
    if (valueNoise(`${seed}:woods:clearing`, gx / W.clearing.scale, gy / W.clearing.scale) < W.clearing.below || (h % 1000) / 1000 >= W.density) continue;
    made.push([t, h]);
  }
  made.sort((a, b) => (a[1] >>> 7) % 9973 - (b[1] >>> 7) % 9973);
  for (const [t, h] of made.slice(0, W.max)) {
    const giant = (h >>> 11) % W.giantEvery === 0 && !giants.some((q) => Math.hypot(q.x - t.x, q.y - t.y) < W.giantGap), form = giant ? "giant" : W.forms[(h >>> 4) % W.forms.length];
    if (giant) giants.push(t);
    map.objects.push({ id: `wood-${rx}-${ry}-${t.x}-${t.y}`, kind: "tree", x: t.x, y: t.y, state: "standing", actions: ["cut", "ignite"], environmental: true, forest: true, vegetationForm: form, ...(giant ? { wood: W.giantWood } : {}), scale: giant ? 1 : form === "canopy" ? 1.25 : form === "shrub" ? .72 : 1.05 });
  }
  return touched;
}
function dominantLandscape(map) {
  const count = {};
  for (const t of map.tiles) if (t.landscape) count[t.landscape] = (count[t.landscape] || 0) + 1;
  return Object.entries(count).sort((a, b) => b[1] - a[1])[0]?.[0] || null;
}

function mountainKind(elev) { return elev >= 4 ? "snowPeak" : elev === 3 ? "snowRock" : elev >= 1 ? "mountainRock" : "alpineGrass"; }
const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];

// What the player can reach from the plaza: climb at most one level (or along a slope), drop any height.
// `walls` (world coherence, COHERENCE version 1 and on): a shack's or a district's thin wall between two tiles stops the step,
// as it does in play (game.ts footprintOpen). Without it (sections pinned before) the helpers read as they always did.
export function reachableFromPlaza(map, start = { x: 16, y: 16 }, walls = false) {
  const seen = new Uint8Array(1024), q = [idx(start.x, start.y)];
  seen[q[0]] = 1;
  for (let h = 0; h < q.length; h++) {
    const i = q[h], a = map.tiles[i], x = i % 32, y = Math.floor(i / 32);
    for (const [dx, dy] of N4) {
      const nx = x + dx, ny = y + dy, j = idx(nx, ny), b = map.tiles[j];
      if (nx < 0 || ny < 0 || nx > 31 || ny > 31 || seen[j] || !b || b.blocked || (walls && sideWalled(a, b, dx, dy))) continue;
      const up = (b.elev || 0) - (a.elev || 0);
      if (up > 1 && !safeVoidScarTransition(a, b)) continue;
      seen[j] = 1; q.push(j);
    }
  }
  return seen;
}

// ---------------------------------------------------------------- two-way reachability (no trap pockets)
// Movement rule: climb at most one level (jump), drop any height. A tile the player can reach but never leave
// (a pit ringed by walls two or more levels high) is a trap. Operator report 2026-10-14: stuck in a hole, had to
// burn a Crossing Sigil. These helpers work on any map (overworld 32x32 or dungeon of any size).
export const LETHAL_KINDS = new Set(["abyss", "lava", "canyon", "river", "dungeonWater", ...DEEP_WATER, ...HOMEWORLD_LETHAL]); // HOMEWORLD_LETHAL: the Slip Pits' white slip (calcine-slip.ts)
const walkable = (t) => t && !t.blocked && !LETHAL_KINDS.has(t.kind);
// A consumed wall can join floors of different heights. The inert scar is a safe
// transition, not a newly lethal cliff; ordinary terrain keeps its original fall rules.
export const safeVoidScarTransition = (a, b) => !!(a?.voidScar || b?.voidScar) &&
  walkable(a) && walkable(b) && !a.pit && !b.pit &&
  ![a.kind, b.kind].some(kind => kind === "void" || kind === "sealedGate");
const step = (a, b) => safeVoidScarTransition(a, b) || (b.elev || 0) - (a.elev || 0) <= 1;
// The thin walls on a tile's sides (a shack's or a district building's, or an enclosure's), and whether one stands between a
// tile and its neighbour at (dx, dy). The same boxes as game.ts tileOpen/footprintOpen, read per tile side.
const SIDE_OF = { "1,0": ["east", "west"], "-1,0": ["west", "east"], "0,1": ["south", "north"], "0,-1": ["north", "south"] };
export const wallSidesOf = (t) => t?.encSides?.length ? t.encSides : (t?.structure === "shackWall" || t?.structure === "districtWall") ? t.wallSides || [] : [];
// A south wall also stands in the way of a step east or west along its row: the Wayfarer's footprint (game.ts footprintOpen,
// y+.5 to y+.88 of the tile it stands on) reaches into the wall's strip along the tile's south side.
// Perf spikes: most steps are between tiles with no thin walls at all, answered (false, as before) without building a side key
// or an empty list; a section load runs this some tens of thousands of times in its floods.
const mayWall = (t) => !!t && (!!t.encSides?.length || t.structure === "shackWall" || t.structure === "districtWall");
export function sideWalled(a, b, dx, dy) { if (!mayWall(a) && !mayWall(b)) return false; const s = SIDE_OF[`${dx},${dy}`]; return !!s && (wallSidesOf(a).includes(s[0]) || wallSidesOf(b).includes(s[1]) || (!!dx && (wallSidesOf(a).includes("south") || wallSidesOf(b).includes("south")))); }
function sweep(map, width, height, start, reverse, walls = false) {
  const T = map.tiles, seen = new Uint8Array(width * height), s0 = start.y * width + start.x;
  if (!walkable(T[s0])) return seen;
  const q = [s0]; seen[s0] = 1;
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % width, y = (i - x) / width;
    for (const [dx, dy] of N4) {
      const nx = x + dx, ny = y + dy, j = ny * width + nx;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height || seen[j] || !walkable(T[j])) continue;
      if (reverse ? !step(T[j], T[i]) : !step(T[i], T[j])) continue;
      if (walls && sideWalled(T[i], T[j], dx, dy)) continue;
      seen[j] = 1; q.push(j);
    }
  }
  return seen;
}
export const reachableFrom = (map, width, height, start, walls = false) => sweep(map, width, height, start, false, walls);
export const canReturnTo = (map, width, height, start, walls = false) => sweep(map, width, height, start, true, walls);
// ---------------------------------------------------------------- where a world find may stand (FIND_PLACE)
// The one-a-world finds (drivers-whip.ts, plague-mines.ts, tool-nunchaku.ts, benders-gourd.ts, moonbeam-find.ts) and the tiered
// finds (sky-hammer.ts layTierFinds) choose their tile once, when their section is first loaded, and keep it in the save. Before
// FIND_PLACE.v 2 that choice could fall in a walled pocket nobody can walk into (an audit found 24 of 316 such finds over 30 seeds).
// From v 2 (recorded on the find as `place`), a find stands only where findReach allows: ground walked to from a section edge or
// the plaza and back, by the real movement rules (a climb of one level, any drop, thin walls). A find laid before v 2 keeps its
// tile when that tile is reachable; one still waiting in a pocket is moved once, to the nearest reachable tile its own rule
// allows (settleFindSpot), its old tile kept as `from`. Either way the find is marked `place: 2` and never moved again.
export const FIND_PLACE = Object.freeze({ v: 2 });
// 1 where a tile can be walked to from a walkable section-edge tile or the plaza (map.entry, else the middle) and back to one.
export function findReach(map) {
  const T = map?.tiles || [], w = Math.max(1, Number(map?.width) || Math.round(Math.sqrt(T.length)) || 32), h = Math.floor(T.length / w);
  const starts = [], e = map?.entry, px = Math.round(Number.isFinite(e?.x) ? e.x : w / 2), py = Math.round(Number.isFinite(e?.y) ? e.y : h / 2);
  for (let i = 0; i < w * h; i++) { const x = i % w, y = (i - x) / w; if ((x === 0 || y === 0 || x === w - 1 || y === h - 1 || (x === px && y === py)) && walkable(T[i])) starts.push(i); }
  const flood = (reverse) => {
    const seen = new Uint8Array(w * h), q = starts.slice(); for (const i of q) seen[i] = 1;
    for (let k = 0; k < q.length; k++) {
      const i = q[k], x = i % w, y = (i - x) / w;
      for (const [dx, dy] of N4) {
        const nx = x + dx, ny = y + dy, j = ny * w + nx;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h || seen[j] || !walkable(T[j])) continue;
        if (reverse ? !step(T[j], T[i]) : !step(T[i], T[j])) continue;
        if (sideWalled(T[i], T[j], dx, dy)) continue;
        seen[j] = 1; q.push(j);
      }
    }
    return seen;
  };
  const go = flood(false), back = flood(true), out = new Uint8Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = go[i] && back[i] ? 1 : 0;
  return out;
}
// A find's tile, chosen once: `open` the tiles its own rule allows (in map order) and `pick` the index its hash chose among them.
// From FIND_PLACE.v 2 the hash's tile stands when it is reachable (so most finds stand where they always would have); otherwise
// the same hash picks among the reachable ones. Null when none is reachable. `reach`: findReach(map), made once by the caller.
export function reachableFindTile(map, open, pick, reach = findReach(map)) {
  if (!open.length) return null;
  const w = Math.max(1, Number(map?.width) || Math.round(Math.sqrt(map.tiles.length)) || 32), ok = (t) => !!reach[t.y * w + t.x], first = open[pick % open.length];
  if (ok(first)) return first;
  const fit = open.filter(ok); return fit.length ? fit[pick % fit.length] : null;
}
// A find laid before FIND_PLACE.v 2 (no `place`), on its section's load: a waiting one in a pocket moves, once, to the nearest
// tile of `open` (its own rule's tiles) that is reachable (ties: the lower row, then the left); its old tile is kept as `from`.
// Returns true when it moved. Always records `place`, so this runs once a find; a find already at v 2 is left exactly as it is.
export function settleFindSpot(map, f, open) {
  if (!f || f.place >= FIND_PLACE.v || !Number.isFinite(f.x) || !Number.isFinite(f.y)) return false;
  if (f.state !== "waiting") { f.place = FIND_PLACE.v; return false; }
  const T = map?.tiles || [], w = Math.max(1, Number(map?.width) || Math.round(Math.sqrt(T.length)) || 32), reach = findReach(map), at = Math.round(f.y) * w + Math.round(f.x);
  f.place = FIND_PLACE.v; if (reach[at]) return false;
  let best = null, bd = Infinity;
  for (const t of open) { if (!reach[t.y * w + t.x]) continue; const d = Math.hypot(t.x - f.x, t.y - f.y); if (d < bd || (d === bd && (t.y < best.y || (t.y === best.y && t.x < best.x)))) { best = t; bd = d; } }
  if (!best) return false;
  f.from = { x: f.x, y: f.y }; f.x = best.x; f.y = best.y; return true;
}
export function trappedTiles(map, width, height, start, walls = false) {
  const go = reachableFrom(map, width, height, start, walls), back = canReturnTo(map, width, height, start, walls), out = [];
  for (let i = 0; i < go.length; i++) if (go[i] && !back[i]) out.push(map.tiles[i]);
  return out;
}
// Raise each trap floor to one level below the lowest way out, until every reachable tile leads back to start.
export function ensureReturnable(map, width, height, start, walls = false) {
  const raised = [];
  for (let pass = 0; pass < 80; pass++) {
    const go = reachableFrom(map, width, height, start, walls), back = canReturnTo(map, width, height, start, walls);
    let changed = false;
    for (let i = 0; i < go.length; i++) {
      if (!go[i] || back[i]) continue;
      const t = map.tiles[i], x = i % width, y = (i - x) / width;
      let target = Infinity;
      for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = ny * width + nx; if (nx >= 0 && ny >= 0 && nx < width && ny < height && back[j] && walkable(map.tiles[j]) && !(walls && sideWalled(t, map.tiles[j], dx, dy))) target = Math.min(target, (map.tiles[j].elev || 0) - 1); }
      if (target !== Infinity && target > (t.elev || 0)) { t.elev = target; raised.push(t); changed = true; }
    }
    if (!changed) break;
  }
  return raised;
}
// Ramps (release 101): walkable stairs on one-level steps, so every level change has nearby routes that need no jump.
// A ramp is the lower tile beside a +1 neighbour, marked `slope` (canStep lets anyone cross it); one per short run.
export function addRamps(map, width, height, key, spacing = 3) {
  const T = map.tiles, made = [], candidates = [];
  const blockedNear = (x, y, r) => { for (let yy = Math.max(0, y - r); yy <= Math.min(height - 1, y + r); yy++) for (let xx = Math.max(0, x - r); xx <= Math.min(width - 1, x + r); xx++) if ((xx !== x || yy !== y) && T[yy * width + xx]?.slope) return true; return false; };
  const make = (t) => { t.slope = true; if (t.landscape === "mountains" && !t.volcanic) t.kind = "mountainTrail"; else if (t.kind === "chasmLedge") t.kind = "chasmStair"; made.push(t); };
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const t = T[y * width + x];
    if (!walkable(t) || t.slope || ["skyBridge", "bridge"].includes(t.kind) || t.karstTower || t.karstSpan || t.cityTower || t.citySpan) continue; // version 33: a karst tower's steps are jumps, its bridges flat (34: a lantern tower's too)
    const up = N4.some(([dx, dy]) => { const n = T[(y + dy) * width + x + dx]; return walkable(n) && !n.slope && (n.elev || 0) === (t.elev || 0) + 1; });
    if (!up) continue;
    candidates.push(t);
    if (hashSeed(`${key}:ramp:${x}:${y}`) % 3 === 0 && !blockedNear(x, y, spacing)) make(t);
  }
  // A section or dungeon with any one-level step always gets at least one ramp.
  if (!made.length && candidates.length) make(candidates[hashSeed(`${key}:ramp-fallback`) % candidates.length]);
  return made;
}
// Nearest tile (to `from`) that can still walk back to `start`; used by the Stuck? recovery.
export function nearestReturnable(map, width, height, start, from) {
  const back = canReturnTo(map, width, height, start);
  let best = null;
  for (let i = 0; i < back.length; i++) if (back[i]) { const x = i % width, y = (i - x) / width, d = Math.hypot(x - from.x, y - from.y); if (!best || d < best.d) best = { x, y, d }; }
  return best;
}

// ---------------------------------------------------------------- world coherence (version 1)
// Ground first seen from this version on (`atlas.coherenceVersion`) keeps its ways through: a river or canyon band never
// cuts an exit lane (the lane is bridged, the same on both sides of every edge, since where a lane runs is the edge's own
// hash, sectionExits), every land exit, the plaza and the doors of the great buildings join as one walkable ground (where
// nothing joins them a short path is carved, a step of at most one level at a time, so it walks both ways), no pit holds the
// Wayfarer, and no creature stands on a pad it cannot leave. Sections pinned before keep their exact ground: none of this
// runs for them (Game.loadArea reads the version from the atlas).
export const COHERENCE = {
  version: 1,
  lane: { half: 1, depth: 16 }, // an exit lane: the exit tile and `half` either side, from the edge in to the plaza
  crossing: { river: "bridge", canyon: "bridge" }, // what a band becomes where a lane (or a carved path) crosses it
  lethalDrop: 4, // a drop of this many levels or more kills (fallDamage), so no way through may need one
  cost: { step: 1, level: 3, band: 4, ruin: 5, rock: 6, wall: 6, water: 12 }, // the price of each repair, for the cheapest path
  carves: 24, // repaired paths per section at most
  creatureRegion: 12, nudge: 8, // a creature's own ground holds at least this many tiles, or it moves (up to `nudge` tiles)
  memo: 256, // Game's settled-section memo is cleared past this many keys
  doorTries: 12, // spots a great building may pass over because its door would not join the land
  altCores: 6, // grounds tried for an exit cut off from the plaza (by open sea): it joins the largest of them
  fixedKinds: ["ocean", "deepOcean", "lava", "abyss", "void", "sealedGate", "dungeonWater"], // never repaired
  rockGround: { alien: "alienMoss", desert: "sand", coast: "beach", lake: "shallows" }, // what a cleared rock becomes (mountains: by height)
  messages: { noCrossing: "No crossing here: the river or the canyon runs on over the edge, and this lane was never bridged." },
};
const designTile = (t) => !!t && !!(t.mhPart /* version 35: a Machine Homeworld form, its dais and the Seam Wall keep their shape */ || t.greatBuilding || t.courtyard || t.keep || t.keepPart || t.canopy || t.mushroom || t.causeway || t.karstTower || t.karstSpan /* version 33: a karst tower's steps and its bridges keep their heights */ || t.cityTower || t.citySpan /* version 34: a lantern tower's and its sky-bridges' too */ || t.structure === "buildingRoof" || t.landscape === "castle" || t.skyPlatform || t.kind === "skyBridge" || t.kind === "bridge" || t.kind === "logBridge" || t.volcanic);
const footing = (t) => !!t && !t.blocked && !LETHAL_KINDS.has(t.kind);
const edgeTile = (i) => { const x = i % 32, y = (i - x) / 32; return x === 0 || y === 0 || x === 31 || y === 31; };
// The Wayfarer's step from a to b (dx, dy): climb one level (a jump), walk a slope, drop less than a lethal fall; thin walls stop it.
export function playerStepOk(a, b, dx, dy) {
  if (!footing(a) || !footing(b) || sideWalled(a, b, dx, dy)) return false;
  if (safeVoidScarTransition(a, b)) return true;
  const d = (b.elev || 0) - (a.elev || 0);
  return d <= 1 && (d > -COHERENCE.lethalDrop || !!(a.slope || b.slope));
}
// A ground creature's step: the same level, or along a slope; never onto a perch.
export function creatureStepOk(a, b, dx, dy) {
  if (!footing(a) || !footing(b) || b.perch || sideWalled(a, b, dx, dy)) return false;
  const d = (b.elev || 0) - (a.elev || 0);
  return d === 0 || safeVoidScarTransition(a, b) || (!!(a.slope || b.slope) && Math.abs(d) <= 1);
}
function flood(map, starts, ok, reverse = false) {
  const seen = new Uint8Array(1024), q = [];
  for (const s of starts) if (s >= 0 && s < 1024 && !seen[s] && footing(map.tiles[s])) { seen[s] = 1; q.push(s); }
  for (let h = 0; h < q.length; h++) { const i = q[h], x = i % 32, y = (i - x) / 32;
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (nx < 0 || ny < 0 || nx > 31 || ny > 31 || seen[j]) continue;
      if (reverse ? !ok(map.tiles[j], map.tiles[i], -dx, -dy) : !ok(map.tiles[i], map.tiles[j], dx, dy)) continue; seen[j] = 1; q.push(j); } }
  return seen;
}
// The plaza's tile (or the open tile nearest it), and the section's core: every tile walked to from there and back.
export function coherenceHub(map) { let best = -1, bd = Infinity; for (let y = 12; y <= 20; y++) for (let x = 12; x <= 20; x++) { const d = Math.abs(x - 16) + Math.abs(y - 16) + (x + y * 32) / 1e5; if (footing(map.tiles[idx(x, y)]) && d < bd) { bd = d; best = idx(x, y); } } return best; }
export function coherenceCore(map, hub = coherenceHub(map)) {
  const core = new Uint8Array(1024); if (hub < 0) return core;
  const go = flood(map, [hub], playerStepOk), back = flood(map, [hub], playerStepOk, true);
  for (let i = 0; i < 1024; i++) core[i] = go[i] & back[i];
  return core;
}
// A door (or any spot) joins the core: the tile itself, or one beside it, is walked to from the plaza and back.
export function joinsCore(map, p, core = coherenceCore(map)) { const x = Math.round(p.x), y = Math.round(p.y); return [[0, 0], ...N4].some(([dx, dy]) => x + dx >= 0 && y + dy >= 0 && x + dx < 32 && y + dy < 32 && !!core[idx(x + dx, y + dy)]); }
// WG-07: the tops a summit cairn may stand on (from the plaza and back; for mountains, the trail of single steps it lays).
function summitReach(map, biome) {
  const hub = coherenceHub(map); if (hub < 0) return new Uint8Array(1024);
  if (biome !== "mountains") return coherenceCore(map, hub);
  const trail = flood(map, [hub], (a, b, dx, dy) => !!b && !b.blocked && b.x >= 1 && b.y >= 1 && b.x <= 30 && b.y <= 30 && Math.abs((b.elev || 0) - (a.elev || 0)) <= 1 && !sideWalled(a, b, dx, dy));
  return trail;
}
// The section's exit lanes, as tile indices from each edge in to the plaza.
function laneTiles(map) {
  const ex = map.exits || {}, H = COHERENCE.lane.half, D = COHERENCE.lane.depth, out = [];
  for (const [d, c] of Object.entries(ex)) { if (!Number.isFinite(c) || !["north", "south", "west", "east"].includes(d)) continue;
    for (let k = 0; k <= D; k++) for (let o = -H; o <= H; o++) { const v = c + o; if (v < 0 || v > 31) continue;
      const [x, y] = d === "north" ? [v, k] : d === "south" ? [v, 31 - k] : d === "west" ? [k, v] : [31 - k, v]; out.push(idx(x, y)); } }
  return out;
}
// WG-01: a river or canyon band never cuts a lane. Where a band's tile lies on a lane (walled or deadly), the lane bridges it.
// Where a lane runs is the edge's own (sectionExits hashes the edge), so the two sections of an edge bridge the same tiles.
export function bridgeLanes(map) {
  let made = 0;
  if (!map?.tiles || map.tiles.length !== 1024) return made;
  for (const i of laneTiles(map)) { const t = map.tiles[i], band = t?.environment;
    if (!band || !COHERENCE.crossing[band] || designTile(t) || (!t.blocked && !LETHAL_KINDS.has(t.kind))) continue;
    map.tiles[i] = { ...t, kind: COHERENCE.crossing[band], blocked: false, slope: false, bridgeOver: band, laneBridge: true }; made++; }
  return made;
}
// What it costs to make tile t walkable (Infinity: never touched). Design tiles (buildings, castles, trees, caps, bridges) are
// walked where they are open, at their own height, and never changed; the open sea and lava are never changed.
function repairCost(t, i, sea = false) {
  const C = COHERENCE.cost;
  if (!t) return Infinity;
  if (footing(t)) return C.step;
  if (designTile(t) || edgeTile(i)) return Infinity; // the section's border stays (only lanes cross it)
  if (t.environment && COHERENCE.crossing[t.environment]) return C.band;
  if (sea && (t.kind === "ocean" || t.kind === "deepOcean") && !t.pit && !t.voidScar) return C.water; // the Pentagon v6: a side entrance's causeway of shallows
  if (COHERENCE.fixedKinds.includes(t.kind) || t.pit || t.voidScar) return Infinity;
  if (DEEP_WATER.includes(t.kind)) return C.water;
  if (t.blocked && (t.ruin !== undefined || t.kind === "blocked") && !t.structure && !t.buildingId) return C.ruin;
  if (t.blocked && t.landscape && !t.structure && !t.buildingId) return C.rock;
  return Infinity;
}
// Which heights a repaired path may give a tile: natural landscape ground may be cut or built up; anything else keeps its own.
const reshapes = (t, i) => !designTile(t) && !edgeTile(i) && !t.environment && !t.structure && !t.buildingId && !!t.landscape && !t.slope && !DEEP_WATER.includes(t.kind);
// Make tile i walkable at height e (the path's own height there), keeping what it was where it can.
function repairTile(map, i, e, from) {
  const t = map.tiles[i], prev = from >= 0 ? map.tiles[from] : null;
  if (footing(t) && (t.elev || 0) === e) return;
  let next = { ...t, carved: true };
  if (!footing(t)) {
    if (t.environment && COHERENCE.crossing[t.environment]) next = { ...next, kind: COHERENCE.crossing[t.environment], blocked: false, bridgeOver: t.environment, laneBridge: true };
    else if (DEEP_WATER.includes(t.kind)) next = { ...next, kind: t.kind === "swampWater" ? "mireWater" : t.kind === "toxicWater" ? "toxicMire" : "shallows", blocked: false };
    else { const near = prev && footing(prev) && !designTile(prev) && !prev.structure && !prev.buildingId && prev.landscape === t.landscape ? prev.kind : null;
      next = { ...next, kind: COHERENCE.rockGround[t.landscape] || near || (t.landscape ? null : map.dominant) || map.dominant || "ash", blocked: false, ruin: undefined }; }
  }
  next.elev = e;
  if (next.landscape === "mountains" && !next.volcanic && !next.slope && next.kind !== "bridge") next.kind = mountainKind(e);
  map.tiles[i] = next;
}
// The cheapest repaired path from tile s to the core (Dijkstra over tile and height): every step joins two tiles at most one
// level apart with no wall between, so it walks both ways; a height changes at `level` a level. Applied in place.
function carveToCore(map, s, core, sea = false) {
  const C = COHERENCE.cost, M = MAX_LEVEL + 1, dist = new Float64Array(1024 * M).fill(Infinity), prev = new Int32Array(1024 * M).fill(-1), heap = [];
  const tall = !!map.karstTowers || !!map.cityTowers; // version 33 (34: a lantern tower too): a karst tower stands above MAX_LEVEL; a repaired path never climbs it (a height past the table would alias the next tile's)
  const push = (k, d) => { heap.push([d, k]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] < heap[c][0] || (heap[p][0] === heap[c][0] && heap[p][1] <= heap[c][1])) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
  const less = (a, b) => a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]);
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && less(heap[l], heap[m])) m = l; if (r < heap.length && less(heap[r], heap[m])) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
  const heights = (t, i) => reshapes(t, i) ? Array.from({ length: M }, (_, e) => e) : [t.elev || 0];
  const st = map.tiles[s], c0 = repairCost(st, s, sea); if (c0 === Infinity) return false;
  for (const e of footing(st) ? [st.elev || 0] : heights(st, s)) { if (tall && e >= M) continue; const k = s * M + e, d = c0 + C.level * Math.abs(e - (st.elev || 0)); if (d < dist[k]) { dist[k] = d; push(k, d); } }
  let goal = -1;
  while (heap.length) { const [d, k] = pop(); if (d > dist[k]) continue; const i = (k / M) | 0, e = k % M, a = map.tiles[i];
    if (core[i] && e === (a.elev || 0) && footing(a)) { goal = k; break; }
    const x = i % 32, y = (i - x) / 32;
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx > 31 || ny > 31) continue; const j = idx(nx, ny), b = map.tiles[j], cb = repairCost(b, j, sea); if (cb === Infinity) continue;
      const wall = sideWalled(a, b, dx, dy); if (wall && (designTile(a) || designTile(b))) continue;
      for (const f of heights(b, j)) { if (Math.abs(f - e) > 1 || (tall && f >= M)) continue;
        const nd = d + cb + C.level * Math.abs(f - (b.elev || 0)) + (wall ? C.wall : 0), nk = j * M + f; if (nd < dist[nk]) { dist[nk] = nd; prev[nk] = k; push(nk, nd); } } } }
  if (goal < 0) return false;
  const path = []; for (let k = goal; k !== -1; k = prev[k]) path.push(k); path.reverse();
  for (let n = 0; n < path.length; n++) { const i = (path[n] / M) | 0, e = path[n] % M, from = n ? (path[n - 1] / M) | 0 : -1; repairTile(map, i, e, from);
    if (from < 0) continue;
    const a = map.tiles[from], b = map.tiles[i], dx = (i % 32) - (from % 32), dy = Math.floor(i / 32) - Math.floor(from / 32), side = SIDE_OF[`${dx},${dy}`];
    if (!sideWalled(a, b, dx, dy)) continue;
    for (const [t, k, s0] of [[a, from, side[0]], [b, i, side[1]]]) { if (!wallSidesOf(t).length) continue; const gone = (w) => w === s0 || (!!dx && w === "south"), q = { ...t, wallGap: true };
      if (q.encSides?.length) q.encSides = q.encSides.filter((w) => !gone(w)); if (q.wallSides?.length) q.wallSides = q.wallSides.filter((w) => !gone(w)); map.tiles[k] = q; } }
  return true;
}
// The section's land exits (open water is a boat's crossing) as tile indices.
function landExits(map) {
  const ex = map.exits || {}, out = [];
  for (const [x, y] of [[ex.north, 0], [ex.south, 31], [0, ex.west], [31, ex.east]]) { if (!Number.isFinite(x) || !Number.isFinite(y)) continue; const t = map.tiles[idx(x, y)]; if (t && !DEEP_WATER.includes(t.kind)) out.push(idx(x, y)); }
  return out;
}
// WG-02, WG-05, WG-06, WG-07: every land exit, each given door or spot, and every pit (ground walked into but never out of)
// joins the core; as little ground changes as will do it. Returns how many paths were carved.
export function cohereSection(map, { spots = [] } = {}) {
  if (!map?.tiles || map.tiles.length !== 1024) return 0;
  const hub = coherenceHub(map); if (hub < 0) return 0;
  let carved = 0, core = coherenceCore(map, hub);
  const inner = (i) => { const x = i % 32, y = (i - x) / 32; return idx(x === 0 ? 1 : x === 31 ? 30 : x, y === 0 ? 1 : y === 31 ? 30 : y); }; // the tile an arrival also stands on
  const targets = [...landExits(map).flatMap((i) => [i, inner(i)]), ...spots.filter((p) => Number.isFinite(p?.x) && Number.isFinite(p?.y)).map((p) => idx(Math.round(p.x), Math.round(p.y))).filter((i) => i >= 0 && i < 1024)];
  const lost = [];
  for (const i of targets) { if (carved >= COHERENCE.carves) break; if (core[i]) continue; if (carveToCore(map, i, core)) { carved++; core = coherenceCore(map, hub); } else lost.push(i); }
  // Exits that cannot reach the plaza at all (it stands on an island, past open sea) join the largest ground near them, and
  // each other.
  const cut = lost.filter((i) => edgeTile(i) && footing(map.tiles[i]));
  for (const i of cut) { if (carved >= COHERENCE.carves) break; const own = coherenceCore(map, i), seen = new Uint8Array(1024), x0 = i % 32, y0 = (i - x0) / 32; let best = null, tried = 0;
    const near = []; for (let j = 0; j < 1024; j++) if (!own[j] && footing(map.tiles[j])) near.push([Math.abs(j % 32 - x0) + Math.abs(((j - (j % 32)) / 32) - y0), j]);
    near.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
    for (const [d, j] of near) { if (d > COHERENCE.lane.depth || tried >= COHERENCE.altCores) break; if (seen[j]) continue; const c = coherenceCore(map, j); let n = 0; for (let k = 0; k < 1024; k++) if (c[k]) { seen[k] = 1; n++; } tried++; if (!best || n > best.n) best = { c, n }; }
    if (best && best.n > COHERENCE.creatureRegion && carveToCore(map, i, best.c)) carved++; }
  if (cut.length > 1) { let alt = coherenceCore(map, cut[0]); for (const i of cut.slice(1)) { if (carved >= COHERENCE.carves) break; if (alt[i]) continue; if (carveToCore(map, i, alt)) { carved++; alt = coherenceCore(map, cut[0]); } } core = coherenceCore(map, hub); }
  for (let pass = 0; carved < COHERENCE.carves && pass < COHERENCE.carves; pass++) {
    const go = flood(map, [hub, ...landExits(map)], playerStepOk); let pit = -1;
    for (let i = 0; i < 1024 && pit < 0; i++) if (go[i] && !core[i]) pit = i;
    if (pit < 0 || !carveToCore(map, pit, core)) break;
    carved++; core = coherenceCore(map, hub);
  }
  return carved;
}
// The Pentagon v6 (pentagon.ts): a side entrance out on the land must join the section's own land exits (walked to and back),
// not the plaza, which inside the Pentagon's nine sections may be one of its courts. Carves the cheapest way if it does not
// (where only the sea lies between, the way is a causeway of shallows).
// Returns whether it joins.
export function joinToLand(map, p) {
  if (!map?.tiles || map.tiles.length !== 1024) return false;
  const starts = landExits(map).filter((i) => footing(map.tiles[i]) && !map.tiles[i].greatBuilding), core = () => { const c = new Uint8Array(1024); for (const s of starts) { const k = coherenceCore(map, s); for (let i = 0; i < 1024; i++) c[i] |= k[i]; } return c; };
  if (!starts.length) return false; let c = core(); if (joinsCore(map, p, c)) return true;
  const i = idx(Math.round(p.x), Math.round(p.y)); if (i < 0 || i >= 1024 || !(carveToCore(map, i, c) || carveToCore(map, i, c, true))) return false; c = core(); return joinsCore(map, p, c); // over the land if it can, else by a causeway of shallows over the sea
}
// WG-08: each tile's creature ground (where a ground creature can walk from it) and its size.
export function creatureRegions(map) {
  const label = new Int32Array(1024).fill(-1), size = [];
  for (let s = 0; s < 1024; s++) { if (label[s] >= 0 || !footing(map.tiles[s]) || map.tiles[s].perch) continue; const id = size.length, q = [s]; label[s] = id;
    for (let h = 0; h < q.length; h++) { const i = q[h], x = i % 32, y = (i - x) / 32; for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny); if (nx < 0 || ny < 0 || nx > 31 || ny > 31 || label[j] >= 0 || !creatureStepOk(map.tiles[i], map.tiles[j], dx, dy)) continue; label[j] = id; q.push(j); } }
    size.push(q.length); }
  return { label, size, at: (x, y) => { const tx = Math.round(x), ty = Math.round(y); if (tx < 0 || ty < 0 || tx > 31 || ty > 31) return 0; const i = idx(tx, ty); return label[i] >= 0 ? size[label[i]] : 0; } };
}
// Ground a creature may be put on: open, outside every building, castle court, cap and tree, and big enough to move about in.
export function creatureSpot(map, regions = creatureRegions(map)) { return (t) => !!t && footing(t) && !t.perch && !designTile(t) && !t.structure && !t.buildingId && regions.at(t.x, t.y) >= COHERENCE.creatureRegion; }
// Creatures standing where they cannot move (a raised pad, a pocket) go to the nearest good ground within `nudge` tiles that
// the Wayfarer can also reach. `skip(spawn)` leaves one where it is (sea creatures, guards, bosses, anything flagged).
export function settleSpawns(map, skip = () => false) {
  const R = creatureRegions(map), ok = creatureSpot(map, R), core = coherenceCore(map), N = COHERENCE.nudge;
  const taken = new Set((map.enemySpawns || []).map((q) => idx(Math.round(q.x), Math.round(q.y)))), held = new Set((map.objects || []).map((o) => idx(Math.round(o.x), Math.round(o.y))));
  let moved = 0;
  for (const e of map.enemySpawns || []) {
    if (!Number.isFinite(e?.x) || !Number.isFinite(e?.y) || skip(e)) continue;
    const ex = Math.round(e.x), ey = Math.round(e.y), t = map.tiles[idx(ex, ey)];
    if (!t || designTile(t) || R.at(ex, ey) >= COHERENCE.creatureRegion) continue;
    let best = null;
    for (let dy = -N; dy <= N; dy++) for (let dx = -N; dx <= N; dx++) { const x = ex + dx, y = ey + dy, d = Math.hypot(dx, dy); if (x < 2 || y < 2 || x > 29 || y > 29 || d > N) continue; const i = idx(x, y);
      if (taken.has(i) || held.has(i) || !core[i] || !ok(map.tiles[i])) continue; if (!best || d < best.d || (d === best.d && i < best.i)) best = { i, d, x, y }; }
    if (!best) continue;
    taken.delete(idx(ex, ey)); taken.add(best.i); e.x = best.x; e.y = best.y; e.settled = true; moved++;
  }
  return moved;
}

// Protected tiles sit at ground level; any walkable tile that cannot be climbed to is lowered until it can.
// Cliffs (drops of two or more levels) survive wherever another way up exists.
function ensureClimbable(map, mask) {
  for (let i = 0; i < 1024; i++) if (mask[i] && map.tiles[i].elev && map.tiles[i].landscape !== "castle") map.tiles[i].elev = 0;
  for (let pass = 0; pass < 40; pass++) {
    const seen = reachableFromPlaza(map);
    let changed = false;
    for (let i = 0; i < 1024; i++) {
      const t = map.tiles[i];
      if (seen[i] || t.blocked || !(t.elev > 0) || t.landscape === "castle" || t.karstTower || t.cityTower || t.gorgeWall) continue; // version 33: a karst mobility tower's crown stands out of a walker's reach on purpose (34: a lantern tower keeps its steps; 47: a great canyon's wall, reached by the Grip)
      let best = -1;
      for (const [dx, dy] of N4) { const j = idx(t.x + dx, t.y + dy), n = map.tiles[j]; if (n && seen[j] && !n.blocked) best = Math.max(best, (n.elev || 0) + 1); }
      if (best >= 0 && best < t.elev) { t.elev = best; changed = true; }
    }
    if (!changed) break;
  }
  for (const t of map.tiles) if (t.landscape === "mountains" && !t.blocked && !t.volcanic) t.kind = mountainKind(t.elev || 0);
}

// Volcano: a cone rising to the top level with a lava crater (fatal) and lava bombs while it erupts (Game).
function buildVolcano(map, seed, rx, ry, mask) {
  const spots = [];
  for (let y = 6; y < 26; y++) for (let x = 6; x < 26; x++) {
    let clear = true;
    for (let dy = -3; dy <= 3 && clear; dy++) for (let dx = -3; dx <= 3; dx++) { if (Math.hypot(dx, dy) > 3.4) continue; const tt = map.tiles[idx(x + dx, y + dy)]; if (mask[idx(x + dx, y + dy)] || (tt.blocked && !tt.landscape)) { clear = false; break; } }
    if (clear) spots.push([x, y]);
  }
  if (!spots.length) return;
  const [cx, cy] = spots[hashSeed(`${seed}:land:volcano-spot:${rx}:${ry}`) % spots.length];
  for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
    const d = Math.hypot(dx, dy), x = cx + dx, y = cy + dy, i = idx(x, y);
    if (d > 4.4 || x < 1 || y < 1 || x > 30 || y > 30 || mask[i] || (map.tiles[i].blocked && !map.tiles[i].landscape)) continue;
    if (d < 1.2) setTile(map, x, y, { kind: "lava", blocked: false, elev: 4, landscape: "mountains", volcanic: true, environment: "lava" });
    else setTile(map, x, y, { kind: d < 2.3 ? "volcanicRim" : "ashSlope", blocked: false, elev: Math.max(map.tiles[i].elev || 0, Math.max(0, 5 - Math.floor(d))), landscape: "mountains", volcanic: true });
  }
  map.volcano = { x: cx, y: cy, radius: 4.4, period: 5 + (hashSeed(`${seed}:land:volcano-period:${rx}:${ry}`) % 4) };
  map.objects.push({ id: `landscape-volcano-${rx}-${ry}`, kind: "ruinMarker", name: "Smouldering Caldera", lore: "The ground hums. Lava bombs fall wherever the shadow circles burn.", x: cx + 2, y: cy + 2, state: "quiet", actions: ["inspect"], landmark: true, landscapeSummit: true });
}

// Sky bridges: rope-and-plank spans between two high plateaus across lower ground (2-7 tiles, straight).
function buildSkyBridges(map, seed, rx, ry, mask) {
  const made = [], tile = (x, y) => map.tiles[idx(x, y)];
  for (let y = 2; y < 30 && made.length < 3; y++) for (let x = 2; x < 30 && made.length < 3; x++) {
    const a = tile(x, y);
    if (a.blocked || (a.elev || 0) < 2 || a.volcanic) continue;
    for (const [dx, dy] of [[1, 0], [0, 1]]) {
      let len = 1, ok = true;
      while (len <= 8) { const nx = x + dx * len, ny = y + dy * len, n = tile(nx, ny); if (!n || nx > 30 || ny > 30) { ok = false; break; } if ((n.elev || 0) >= (a.elev || 0) - 0) break; len++; }
      if (!ok || len < 3 || len > 8) continue;
      const end = tile(x + dx * len, y + dy * len);
      if (!end || end.blocked || (end.elev || 0) !== (a.elev || 0) || end.volcanic) continue;
      const span = []; for (let k = 1; k < len; k++) span.push([x + dx * k, y + dy * k]);
      if (span.some(([sx, sy]) => mask[idx(sx, sy)] || tile(sx, sy).volcanic || (tile(sx, sy).elev || 0) > (a.elev || 0) - 2 || (tile(sx, sy).blocked && !tile(sx, sy).landscape))) continue;
      if (hashSeed(`${seed}:land:bridge:${rx}:${ry}:${x}:${y}:${dx}`) % 2 !== 0) continue;
      for (const [sx, sy] of span) setTile(map, sx, sy, { kind: "skyBridge", blocked: false, elev: a.elev, landscape: "mountains", bridgeAxis: dx ? "x" : "y", bridgeOver: tile(sx, sy).elev || 0 });
      made.push({ from: [x, y], to: [x + dx * len, y + dy * len] });
    }
  }
  map.skyBridges = made;
}

// Objects and creature spawns on islands (shallows ringed by ocean, spires, pools) get a walkable causeway.
function connectStranded(map, walls = false) {
  const convertible = (tt) => tt.landscape && tt.blocked && [...DEEP_WATER, "alienPool", "crystalSpire", "crag", "starVoid", "sleeperStone"].includes(tt.kind);
  for (const o of [...map.objects.filter((q) => q.actions?.length), ...(map.enemySpawns || [])]) {
    if (String(o.id).startsWith(KARST_CROWN_CACHE)) continue; // version 33: a crown cache is reached by a mobility chain, never by a causeway
    const seen = reachableFromPlaza(map, undefined, walls), ox = Math.round(o.x), oy = Math.round(o.y);
    if (seen[idx(ox, oy)] || N4.some(([dx, dy]) => seen[idx(ox + dx, oy + dy)])) continue;
    let best = null;
    for (let i = 0; i < 1024; i++) if (seen[i]) { const d = Math.abs(i % 32 - ox) + Math.abs(Math.floor(i / 32) - oy); if (!best || d < best.d) best = { i, d }; }
    if (!best) continue;
    const tx = best.i % 32, ty = Math.floor(best.i / 32);
    for (const path of [[[ox, oy, tx, oy], [tx, oy, tx, ty]], [[ox, oy, ox, ty], [ox, ty, tx, ty]]]) {
      const cells = [];
      for (const [x0, y0, x1, y1] of path) { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 0; k <= n; k++) cells.push([x0 + Math.sign(x1 - x0) * k, y0 + Math.sign(y1 - y0) * k]); }
      if (cells.some(([x, y]) => { const tt = map.tiles[idx(x, y)]; return tt.blocked && !convertible(tt); })) continue;
      for (const [x, y] of cells) { const tt = map.tiles[idx(x, y)]; if (tt.blocked) setTile(map, x, y, { kind: tt.kind === "swampWater" ? "mireWater" : tt.kind === "toxicWater" ? "toxicMire" : DEEP_WATER.includes(tt.kind) ? "shallows" : tt.landscape === "alien" ? "alienMoss" : tt.landscape === "dream" ? "sleepMeadow" : "mountainRock", blocked: false, elev: 0 }); }
      break;
    }
  }
}

// Walkable slopes: dune faces everywhere, and a stair trail from the plaza to the summit in mountains.
function markSlopes(map, seed, rx, ry) {
  for (const t of map.tiles) {
    if (t.blocked || t.landscape !== "desert" || t.kind === "mesaTop") continue;
    const up = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const n = map.tiles[idx(t.x + dx, t.y + dy)]; return n && !n.blocked && n.kind !== "mesaTop" && (n.elev || 0) > (t.elev || 0); });
    if (up) { t.slope = true; t.kind = "duneFace"; }
  }
}

function bfsPath(map, from, isGoal, walls = false) {
  const prev = new Int16Array(1024).fill(-1), seen = new Uint8Array(1024), q = [idx(from.x, from.y)];
  seen[q[0]] = 1;
  for (let h = 0; h < q.length; h++) {
    const i = q[h], x = i % 32, y = Math.floor(i / 32), t = map.tiles[i];
    if (isGoal(t)) { const path = []; for (let c = i; c !== -1; c = prev[c]) path.push(c); return path.reverse(); }
    // prefer turning: alternate neighbour order by row so trails zigzag instead of running straight
    const order = y % 4 < 2 ? [[1, 0], [0, -1], [-1, 0], [0, 1]] : [[-1, 0], [0, -1], [1, 0], [0, 1]];
    for (const [dx, dy] of order) {
      const nx = x + dx, ny = y + dy, n = map.tiles[idx(nx, ny)];
      if (nx < 1 || ny < 1 || nx > 30 || ny > 30 || seen[idx(nx, ny)] || n.blocked || Math.abs((n.elev || 0) - (t.elev || 0)) > 1 || (walls && sideWalled(t, n, dx, dy))) continue;
      seen[idx(nx, ny)] = 1; prev[idx(nx, ny)] = i; q.push(idx(nx, ny));
    }
  }
  return null;
}

function placeSummit(map, seed, rx, ry, biome, coherence = 0) {
  let best = null;
  // World coherence 1 (WG-07): only a top that can be walked to (and back from) holds the cairn; with none, no cairn.
  const can = coherence >= 1 ? summitReach(map, biome) : null;
  for (const t of map.tiles) if (!t.blocked && t.landscape === biome && (t.elev || 0) >= 1 && (!can || can[idx(t.x, t.y)]) && (!best || t.elev > best.elev || (t.elev === best.elev && hashSeed(`${seed}:land:summit:${t.x}:${t.y}`) > hashSeed(`${seed}:land:summit:${best.x}:${best.y}`)))) best = t;
  if (!best || map.objects.some((o) => Math.abs(o.x - best.x) + Math.abs(o.y - best.y) < 2)) return;
  if (biome === "mountains") {
    const path = bfsPath(map, { x: 16, y: 16 }, (t) => t === best, coherence >= 1);
    for (const i of path || []) { const t = map.tiles[i]; if ((t.elev || 0) > 0) { t.slope = true; t.kind = "mountainTrail"; } }
  }
  const names = { mountains: ["Summit Cairn", "A stone cairn on the roof of the range. The whole section lies below."], desert: ["Mesa Watchstone", "A weathered marker on the mesa, scoured by sand."], alien: ["Floating Lens", "A slow-turning lens hovering above the glowing moss."] }[biome];
  map.objects.push({ id: `landscape-summit-${rx}-${ry}`, kind: "ruinMarker", name: names[0], lore: names[1], x: best.x, y: best.y, state: "quiet", actions: ["inspect"], landmark: true, landscapeSummit: true });
}

// A walled castle in the quadrant clear of corridors and the plaza: walls, corner towers, a gate facing the centre,
// a courtyard, stairs up to walkable battlements and a keep with a lookout landmark on its stairs.
function buildCastle(map, seed, rx, ry, mask) {
  const W = 11, H = 9, spots = [];
  for (let oy = 2; oy <= 32 - H - 2; oy++) for (let ox = 2; ox <= 32 - W - 2; ox++) spots.push([ox, oy]);
  spots.sort(byHash((a) => `${seed}:land:castle-spot:${rx}:${ry}:${a}`));
  for (const [ox, oy] of spots) {
    let clear = true;
    for (let y = oy; y < oy + H && clear; y++) for (let x = ox; x < ox + W; x++) if (mask[idx(x, y)] || (map.tiles[idx(x, y)].blocked && !Number.isInteger(map.tiles[idx(x, y)].ruin))) { clear = false; break; }
    if (!clear) continue;
    const outside = map.tiles[idx(ox + Math.floor(W / 2), oy < 16 ? oy + H : oy - 1)];
    if (!outside || outside.blocked) continue; // the gate must open onto walkable ground
    const gateX = ox + Math.floor(W / 2), gateY = oy < 16 ? oy + H - 1 : oy, kx = ox + Math.floor(W / 2) - 1, ky = oy + Math.floor(H / 2) - 1;
    for (let y = oy; y < oy + H; y++) for (let x = ox; x < ox + W; x++) {
      const edge = x === ox || y === oy || x === ox + W - 1 || y === oy + H - 1, inner = x === ox + 1 || y === oy + 1 || x === ox + W - 2 || y === oy + H - 2;
      const tower = (x <= ox + 1 || x >= ox + W - 2) && (y <= oy + 1 || y >= oy + H - 2), keep = x >= kx && x <= kx + 2 && y >= ky && y <= ky + 2;
      if (edge && x === gateX && y === gateY) setTile(map, x, y, { kind: "castleCourt", blocked: false, elev: 0, landscape: "castle", gate: true });
      else if (edge || tower) setTile(map, x, y, { kind: tower ? "castleTower" : "castleWall", blocked: true, elev: 2, landscape: "castle" });
      else if (inner) setTile(map, x, y, { kind: "battlement", blocked: false, elev: 2, landscape: "castle" });
      else if (keep) setTile(map, x, y, { kind: "castleKeep", blocked: true, elev: 3, landscape: "castle" });
      else setTile(map, x, y, { kind: "castleCourt", blocked: false, elev: 0, landscape: "castle" });
    }
    // grand stairs from the courtyard up to the battlements on both sides of the gate
    const stairY = oy < 16 ? oy + H - 3 : oy + 2, dir = oy < 16 ? -1 : 1;
    for (const sx of [gateX - 2, gateX + 2]) setTile(map, sx, stairY, { kind: "castleStair", blocked: false, elev: 1, slope: true, landscape: "castle" });
    setTile(map, gateX, gateY + dir, { kind: "castleCourt", blocked: false, elev: 0, landscape: "castle", gatehouse: true }); // passage just inside the gate
    // the lookout stands on the battlement farthest from the gate
    map.objects.push({ id: `landscape-castle-${rx}-${ry}`, kind: "ruinMarker", name: "Overland Castle Lookout", lore: "Its battlements still look out over the Corridor.", x: ox + 2, y: oy < 16 ? oy + 1 : oy + H - 2, state: "quiet", actions: ["inspect"], landmark: true, landscapeSummit: true });
    map.castle = { x: ox, y: oy, w: W, h: H, gate: { x: gateX, y: gateY } };
    map.objects = map.objects.filter((o) => !(DECOR.has(o.kind) && o.x >= ox && o.x < ox + W && o.y >= oy && o.y < oy + H));
    for (const e of map.enemySpawns || []) if (e.x >= ox && e.x < ox + W && e.y >= oy && e.y < oy + H && map.tiles[idx(e.x, e.y)].blocked) { e.x = gateX; e.y = gateY - (oy < 16 ? 3 : -3); } // into the courtyard
    return W * H;
  }
  return 0;
}

// ---------------------------------------------------------------- movement and drawing helpers
export function tileUnder(map, width, x, y) {
  const tx = Math.floor(x + .5), ty = Math.floor(y + .75);
  return map?.tiles?.[ty * width + tx] || null;
}
// Versioned interior heightfields use one support surface per tile. Coordinates here
// are world feet (tile edges at integers); legacy landscapes keep their old rules.
export const interiorTerrain = (map) => map?.interiorTerrain?.version === 1;
// Only transient player-built stone acquires support on old flat interiors. Never
// reinterpret an old generated tile's elev as a new heightfield.
export const legacyInteriorBuildLevel = (map, tile) => map?.building && !interiorTerrain(map) && tile?.build === "stone"
  ? Math.max(1, Math.min(3, Number(tile.buildLevel) || 1)) : 0; // 3: Mason's Eye (the Wallwright's Echo) stacks a third block (building.ts stoneStack)
const RAMP_DIR = { north: [0, -1], east: [1, 0], south: [0, 1], west: [-1, 0] };
export function interiorTileLevel(tile, x, y) {
  const e = Number.isFinite(tile?.elev) ? tile.elev : 0;
  const d = tile?.slope && RAMP_DIR[tile.rampDir];
  if (!d) return e;
  const u = Math.max(0, Math.min(1, d[0] ? x - tile.x : y - tile.y));
  return e - 1 + ((d[0] || d[1]) > 0 ? u : 1 - u);
}
export function interiorSurfaceLevel(map, x, y) {
  if (!map?.tiles) return 0;
  const w = map.width || 32, tx = Math.floor(x), ty = Math.floor(y);
  if (tx < 0 || ty < 0 || tx >= w || ty >= (map.height || map.tiles.length / w)) return 0;
  const tile = map.tiles[ty * w + tx];
  return interiorTerrain(map) ? interiorTileLevel(tile, x, y) : legacyInteriorBuildLevel(map, tile);
}
export const interiorSurfaceHeight = (map, x, y) => interiorSurfaceLevel(map, x, y) * LIFT_PER_LEVEL;
// Wall faces inherit the adjacent floor, including its ramp edge, so ceilings and
// trim remain closed at a descending tunnel. Callers pass the owning tile explicitly.
export function interiorGeometryHeight(map, tx, ty, x, y) {
  if (!interiorTerrain(map)) return 0;
  const w = map.width || 32, t = map.tiles[ty * w + tx];
  if (!t?.blocked) return interiorTileLevel(t, x, y) * LIFT_PER_LEVEL;
  if (map.tallTower) return 0; // tall towers: the shaft's walls stand from its floor, whatever ledge runs along them
  let best = null, distance = Infinity;
  for (const [dx, dy] of Object.values(RAMP_DIR)) {
    const nx = tx + dx, ny = ty + dy;
    if (nx < 0 || ny < 0 || nx >= w || ny >= (map.height || map.tiles.length / w)) continue;
    const q = map.tiles[ny * w + nx]; if (!q || q.blocked) continue;
    const d = Math.hypot(x - nx - .5, y - ny - .5);
    if (d < distance) { best = q; distance = d; }
  }
  return interiorTileLevel(best || t, x, y) * LIFT_PER_LEVEL;
}
export function interiorTerrainSignature(map) {
  if (!interiorTerrain(map)) return 0;
  let h = 2166136261;
  for (const t of map.tiles || []) {
    const dir = t?.slope && RAMP_DIR[t.rampDir];
    h = Math.imul(h ^ Math.round((t?.elev || 0) * 1024), 16777619);
    h = Math.imul(h ^ ((t?.blocked ? 1 : 0) | (t?.openAir ? 2 : 0) | (dir ? ((dir[0] + 1) * 3 + dir[1] + 2) << 2 : 0)), 16777619);
    const kind = t?.kind || '';
    for (let i = 0; i < kind.length; i++) h = Math.imul(h ^ kind.charCodeAt(i), 16777619);
  }
  return h >>> 0;
}
export function liftAt(map, width, x, y) {
  const built = legacyInteriorBuildLevel(map, tileUnder(map, width, x, y));
  if (built) return built * LIFT_PER_LEVEL;
  if (!map?.landscape) return 0;
  if (interiorTerrain(map)) return interiorSurfaceHeight(map, x + .5, y + .75);
  const t = tileUnder(map, width, x, y);
  return t ? ((t.elev || 0) - (t.slope ? .5 : 0)) * LIFT_PER_LEVEL * tileLiftScale(t) : 0;
}
// The great tree's crown as its own level (game.ts GREAT_CROWN; Tim, 2026-11-22). For the Wayfarer only (`entity.isPlayer`):
// - `crownBarred(entity, a, b)`: a step from tile a onto crown wood b (a `canopyTrunk` tile, the top of a great tree or of a grove's
//   lesser tree) is refused unless the last ground stood on (`entity.footLevel`, kept by the game; the step's height when unknown) is at
//   most `CROWN_GATE.below` levels under it: the tree's last step or the crown itself. However the move is made (walk, jump, dodge,
//   blow, pull, held air, a wall hold, the drone), the crown is reached only by the climb.
// - `entity.crownHold` (after a wake on a crown): a step off the crown onto anything more than `below` levels lower is refused, so
//   walking, a dodge or a blow stops at the rim; a jump (`entity.jumping`) is never held.
// - A tile still rising out of the ground (`rising`, the Rite of Ascendancy's tree) is not stepped on.
export const CROWN_GATE = Object.freeze({ below: 1 });
export function crownBarred(entity, a, b) {
  if (!entity?.isPlayer || b?.kind !== "canopyTrunk" || (a?.kind === "canopyTrunk" && (a.elev || 0) === (b.elev || 0))) return false;
  const foot = Number.isFinite(entity.footLevel) ? entity.footLevel : Math.max(a?.elev || 0, entity.airElev ?? -Infinity); // unknown (a probe, a test's solver): the step's own height
  return foot < (b.elev || 0) - CROWN_GATE.below;
}
// canopy-steady: a great tree's canopy deck within `below` of the crown is the crown's floor, not its rim (the hold let her walk off the
// crown only down its last step, so a wake at the Crown Rest stood her in an invisible wall at the edge of the deck all round it).
// `entity.crownDecks` is set by the game when decks hold her (on foot, or in the robot on a great tree; never mounted).
const crownDeckBeside = (entity, map, a, b) => { if (entity?.crownDecks !== true || !map || !b) return false; const w = Math.max(1, Number(map.width) || 32), e = a.elev || 0; for (const d of roofDecksOfTile(map, b.y * w + b.x)) if (d.canopy && Math.abs(d.level - e) <= CROWN_GATE.below + 1e-6) return true; return false; };
const crownHeld = (entity, a, b, map = null) => !!entity?.isPlayer && entity.crownHold === true && !entity.jumping && a?.kind === "canopyTrunk" && !(b?.kind === "canopyTrunk" && (b.elev || 0) === (a.elev || 0)) && (b?.blocked || (b?.elev || 0) < (a.elev || 0) - CROWN_GATE.below || LETHAL_KINDS.has(b?.kind)) && !(!b?.blocked && crownDeckBeside(entity, map, a, b));
// The levels a step onto tile `b` may rise without a jump: `entity.stepUp` (the Strider Rig, the Nimbus), except onto a kind in
// `entity.stepUpNot` (a Set, or absent): swimming on the Nimbus its step lifts her out of the water onto a bank, never from water up
// onto higher water (nimbus.ts NIMBUS_WET).
const stepUpOnto = (entity, b) => (entity?.stepUpNot && b && entity.stepUpNot.has(b.kind) ? 0 : Number(entity?.stepUp) || 0);
// Elevation rule for one movement step (see header). `entity.isPlayer` and `entity.jumping` are set by the game.
export function canStep(entity, map, width, fromX, fromY, toX, toY) {
  if (map?.building && !interiorTerrain(map) && !entity?.flying && !entity?.phases) {
    const a = legacyInteriorBuildLevel(map, tileUnder(map, width, fromX, fromY)), b = legacyInteriorBuildLevel(map, tileUnder(map, width, toX, toY));
    if (a || b) { const step = b - a; return step === 0 || !!entity?.isPlayer && (step < 0 || !!entity.jumping && step <= 1 || step <= stepUpOnto(entity, tileUnder(map, width, toX, toY))); } // stepUp: the Strider Rig (strider-rig.ts STRIDER_RIG.climb), the Nimbus (nimbus.ts NIMBUS.stepUp)
  }
  if (!map?.landscape || entity?.flying || entity?.phases) return true;
  const a = tileUnder(map, width, fromX, fromY), b = tileUnder(map, width, toX, toY);
  if (!a || !b || a === b) return true;
  if (entity?.isPlayer && ((b.rising && b.canopy) || crownBarred(entity, a, b) || crownHeld(entity, a, b, map))) return false; // GREAT_CROWN
  if ((a.karstRail && a.kind === "lianaSkyBridge" && (a.bridgeAxis === "y" ? b.x !== a.x : b.y !== a.y)) || (b.karstRail && b.kind === "lianaSkyBridge" && (b.bridgeAxis === "y" ? a.x !== b.x : a.y !== b.y))) return false; // version 33: a railed liana bridge: nobody steps off (or on) at its sides (only while it is one: a castle laid over it later keeps the flag)
  if ((a.citySpan && a.kind === "citySkyBridge" && (a.bridgeAxis === "y" ? b.x !== a.x : b.y !== a.y)) || (b.citySpan && b.kind === "citySkyBridge" && (b.bridgeAxis === "y" ? a.x !== b.x : a.y !== b.y))) return false; // version 34: a lantern tower's sky-bridge has a balustrade on both sides: nobody steps off (or on) at its sides
  if (interiorTerrain(map)) {
    // Compare the shared edge, not ramp centres; side entry across a retaining
    // face is a real step. moveAxis already subdivides motion to adjacent cells.
    const ax = fromX + .5, ay = fromY + .75, bx = toX + .5, by = toY + .75;
    const k = a.x !== b.x ? ((a.x < b.x ? b.x : a.x) - ax) / (bx - ax) : ((a.y < b.y ? b.y : a.y) - ay) / (by - ay);
    const ex = ax + (bx - ax) * k, ey = ay + (by - ay) * k;
    const before = Math.max(interiorTileLevel(a, ex, ey), entity?.airElev ?? -Infinity), after = interiorTileLevel(b, ex, ey), step = after - before;
    if (Math.abs(step) < 1e-5) return true;
    if (!entity?.isPlayer) return false;
    return step < 0 || (!!entity.jumping && step <= 1 + 1e-5) || step <= stepUpOnto(entity, b) + 1e-5; // stepUp: the Strider Rig (and the Nimbus) climbs without a jump
  }
  const ea = Math.max(a.elev || 0, entity?.airElev ?? -Infinity), eb = b.elev || 0, diff = eb - ea; // release 585: in the air over a skyway gap
  if (diff === 0 || safeVoidScarTransition(a, b)) return true;
  if ((a.slope || b.slope) && Math.abs(diff) <= 1) return true;
  if (!entity?.isPlayer) return false;
  if (diff > 0 && diff <= stepUpOnto(entity, b)) return true; // the Strider Rig (strider-rig.ts): steps up STRIDER_RIG.climb tiers without a jump; the Nimbus NIMBUS.stepUp
  if (diff === 1) return !!entity.jumping;
  return diff < 0; // dropping off a ledge: the game applies fall damage by height
}
export function isLandscapeKind(kind) { return WALKABLE_LANDSCAPE.has(kind) || [...DEEP_WATER, "arcWall", "clodPlain", "clodGreen", "clodYellow", "clodRed", "craterWall", "crag", "crystalSpire", "alienPool", "castleWall", "castleTower", "castleKeep", "lava", "iceSpire", "hoodoo", "moorStone", "canopyTrunk", "thornCrystal", "springVent", "ruleMonolith", "serac", "lunarBoulder", "craterMount", "lunarMonolith", "fallenMonolith", ...MARROW_BLOCKED, ...MAGMA_BLOCKED, ...OASIS_BLOCKED, ...FELLS_BLOCKED, ...RANGES_BLOCKED, ...FLOES_BLOCKED, ...KARST_BLOCKED, ...WARDS_BLOCKED, ...STRATA_BLOCKED, ...HOMEWORLD_BLOCKED, ...HOMEWORLD_LETHAL, ...DOMAIN_BLOCKED, ...PALETTE_BLOCKERS].includes(kind); }
export function elevationAt(map, width, x, y) { return legacyInteriorBuildLevel(map, tileUnder(map, width, x, y)) || (map?.landscape ? interiorTerrain(map) ? interiorSurfaceLevel(map, x + .5, y + .75) : (tileUnder(map, width, x, y)?.elev || 0) : 0); }

// ---------------------------------------------------------------- the Far Sleep (release 305)
// docs/narrative-bible.md section 7, step 4: "The Far Sleep made strange". Past the far band of Readings (depth > 35,
// lore.ts READING_BANDS.far) the ground stops pretending: pale sleep-meadow, white marble terraces climbing in wide steps,
// standing sleeper-stones, and places where the ground has worn so thin that the night sky shows through underneath
// (starVoid, impassable, never lethal). Applied after applyLandscape, only to sections first seen from this release on
// (the atlas pins dreamVersion, as it pins hamletVersion); explored sections keep what they were. In open sea only the
// islands turn to meadow and marble; the water is left alone so boats and the sea's own rules are unchanged.
// Release 423 (Tim: "the dreamlands have too many obstacles in them. So I can't... burst around and run from the bosses...
// It also just makes... traverse... harder"): version 2 opens the ground up: far fewer star-voids and sleeper-stones, and
// lower, wider terraces. Sections first seen before keep version 1 (pinned in the atlas).
// Release 557 (Tim: "when you go far out... everything just is mostly just the dreamlands... I like the far sleep motif...
// more varied tiles... there could be some dreamland spaces... as you get farther out, it becomes less... coherent... pockets
// of... extended... tile types... I like variation where you never know what you're gonna get"): version 3 dreams only in
// pockets (dreamPocket); every other far section keeps the ordinary land its biome gives it. The pockets follow a broad noise
// near the edge of the Far Sleep and scatter more the farther out you go (a per-section roll weighs in up to `scatterMax`,
// reached `scatterOver` sections past the edge): roughly a quarter of far sections dream. Ground is drawn as in version 2.
// Release 569: version 4 follows the world regions: a dream region dreams whole, a wild region keeps version 3's scattered
// pockets, and every other region stays its own land.
export const DREAM_VERSION = 4;
export const DREAM_POCKETS = { scale: 4, above: .62, scatterMax: .5, scatterOver: 120 };
export const FAR_SLEEP_DEPTH = 35; // lore.ts READING_BANDS.far
export const DREAM = { name: "The Far Sleep", voidScale: 5, voidAbove: .72, terraceScale: 7, terraces: [.5, .64], stoneScale: 1.6, stoneAbove: .88 };
export const DREAM_BY_VERSION = { 1: {}, 2: { voidAbove: .82, terraces: [.62, .8], stoneAbove: .955 }, 3: { voidAbove: .82, terraces: [.62, .8], stoneAbove: .955 }, 4: { voidAbove: .82, terraces: [.62, .8], stoneAbove: .955 } };
// Dream seams (release 569; Tim: "the dreaming can be like a boundary between many regions... a connective glue... it isn't as
// rigidly fixed to the... laws of that reality... like a river... not always thick layers of dreaming... interspersed between
// the sections"): past `minDepth`, a section on the border between two regions (within `width` sections of it) dreams where a
// broad noise lets it (`broken`), so the dream runs along the seams of the world in broken veins.
export const DREAM_SEAMS = { minDepth: 24, width: .6, scale: 4, broken: .42 };
export function dreamSeam(seed, rx, ry) {
  if (farSleepDepth(rx, ry, frameFor(seed)) <= DREAM_SEAMS.minDepth) return false;
  return sectionRegion(seed, rx, ry).gap < DREAM_SEAMS.width && valueNoise(`${seed}:dream:seam`, rx / DREAM_SEAMS.scale, ry / DREAM_SEAMS.scale) > DREAM_SEAMS.broken;
}
// Release 573: on ground laid out at landscape version 5 (`land`), a forest or frostland keeps its own ground: only a seam dreams there.
export function dreamsHere(seed, rx, ry, version, land = 4) { if (version < 3) return true; if (version < 4) return dreamPocket(seed, rx, ry); const t = sectionRegion(seed, rx, ry, land).type; return t === "dream" || dreamSeam(seed, rx, ry) || (t === "wild" && dreamPocket(seed, rx, ry)); }
export function dreamPocket(seed, rx, ry) {
  const depth = farSleepDepth(rx, ry, frameFor(seed)), P = DREAM_POCKETS; if (depth <= FAR_SLEEP_DEPTH) return false;
  const w = Math.min(P.scatterMax, (depth - FAR_SLEEP_DEPTH) / P.scatterOver), roll = (hashSeed(`${seed}:dream:pocket:${rx}:${ry}`) % 10007) / 10007;
  return (1 - w) * valueNoise(`${seed}:dream:pocket`, rx / P.scale, ry / P.scale) + w * roll > P.above;
}
// Progression Phase 2 (the Far Sleep's edge, version 2: journey-start.ts START_FRAME.farSleepEdge): on a journey created at start
// version 1 the edge's diamond turns with the journey's frame: the section is turned into the frame, then measured as always
// (|x| + |y|). Under a 45° turn its corners point at the diagonals; no distance changes (nearest about 25 sections straight-line,
// farthest 35). Every other journey keeps the fixed diamond (the identity frame). The dream regions' guard, the pockets and the
// seams measure the same way. `frame` defaults to the journey in play (or to the seed's, where a seed is given).
export const farSleepDepth = (rx, ry, frame = activeFrame()) => { const [x, y] = toFrame(frame, rx, ry); return Math.abs(x) + Math.abs(y); };
export function farSleepSection(rx, ry, frame = activeFrame()) { return farSleepDepth(rx, ry, frame) > FAR_SLEEP_DEPTH; }
export function applyDream(map, seed, rx, ry, version = DREAM_VERSION) {
  if (!version || !map || map.settlement || map.homeworld /* version 35: the Machine Homeworld never dreams */ || (version < 4 && !farSleepSection(rx, ry, frameFor(seed))) || map.tiles?.length !== 1024 || !dreamsHere(seed, rx, ry, version, map.landscape?.version || 4)) return map; // 569: seams may dream a little nearer (DREAM_SEAMS.minDepth)
  const mask = protectedMask(map, { border: true }), D = { ...DREAM, ...(DREAM_BY_VERSION[version] || {}) }, sea = !!map.openSea; // at sea only the islands dream
  if (sea) {
    for (const t of map.tiles) if (t.x > 0 && t.y > 0 && t.x < 31 && t.y < 31 && !t.blocked && !t.structure && !t.buildingId && !t.environment && t.kind !== "bridge" && t.kind !== "dock" && t.kind !== "shallows" && !Number.isInteger(t.ruin))
      setTile(map, t.x, t.y, { kind: t.slope ? "dreamStair" : t.elev ? "dreamMarble" : "sleepMeadow", landscape: "dream", detail: hashSeed(`${seed}:dream:detail:${rx * 32 + t.x}:${ry * 32 + t.y}`) % 997 });
    map.weather = "petals"; map.dream = version;
    return map;
  }
  for (let y = 1; y < 31; y++) for (let x = 1; x < 31; x++) {
    const i = idx(x, y), t = map.tiles[i], gx = rx * 32 + x, gy = ry * 32 + y, d = hashSeed(`${seed}:dream:detail:${gx}:${gy}`) % 997;
    if (t.structure || t.buildingId || t.environment || t.kind === "bridge" || Number.isInteger(t.ruin) || (t.blocked && !t.landscape)) continue;
    if (mask[i]) { if (!t.blocked) setTile(map, x, y, { kind: "sleepMeadow", elev: 0, slope: false, landscape: "dream", detail: d }); continue; }
    const v = valueNoise(`${seed}:dream:void`, gx / D.voidScale, gy / D.voidScale), stone = valueNoise(`${seed}:dream:stone`, gx / D.stoneScale, gy / D.stoneScale) > D.stoneAbove;
    const e = valueNoise(`${seed}:dream:terrace`, gx / D.terraceScale, gy / D.terraceScale), elev = e > D.terraces[1] ? 2 : e > D.terraces[0] ? 1 : 0;
    setTile(map, x, y, v > D.voidAbove ? { kind: "starVoid", blocked: true, elev: 0, slope: false, landscape: "dream", detail: d }
      : stone ? { kind: "sleeperStone", blocked: true, elev, slope: false, landscape: "dream", detail: d }
      : { kind: elev ? "dreamMarble" : "sleepMeadow", blocked: false, elev, slope: false, landscape: "dream", detail: d });
  }
  const sunk = (q) => map.tiles[idx(Math.round(q.x), Math.round(q.y))]?.blocked;
  map.objects = (map.objects || []).filter((q) => !(DECOR.has(q.kind) && sunk(q)) && !(q.jungle && map.tiles[idx(Math.round(q.x), Math.round(q.y))]?.landscape === "dream")); // release 625: a jungle the dream lies over keeps no trees
  ensureClimbable(map, mask);
  wakeStranded(map, mask);
  ensureReturnable(map, 32, 32, { x: 16, y: 16 });
  for (const t of map.tiles) { // marble stairs wherever a terrace meets higher ground
    if (t.landscape !== "dream" || t.blocked) continue;
    if (t.elev) t.kind = "dreamMarble"; else if (t.kind === "dreamMarble" || t.kind === "dreamStair") t.kind = "sleepMeadow";
    const up = N4.some(([dx, dy]) => { const n = map.tiles[idx(t.x + dx, t.y + dy)]; return n && !n.blocked && n.landscape === "dream" && (n.elev || 0) > (t.elev || 0); });
    if (up) { t.slope = true; t.kind = "dreamStair"; }
  }
  map.landscape = { version: map.landscape?.version || LANDSCAPE_VERSION, biome: "dream", name: DREAM.name };
  map.weather = "petals"; map.dream = version;
  return map;
}
// Anything the dream cut off (an object, a spawn, a ruin's doorway) gets the shortest way back across dream ground:
// starVoid and sleeper-stones on that path become meadow at ground level.
function wakeStranded(map, mask) {
  for (const o of [...map.objects.filter((q) => q.actions?.length), ...(map.enemySpawns || [])]) {
    const ox = Math.round(o.x), oy = Math.round(o.y); if (ox < 0 || oy < 0 || ox > 31 || oy > 31) continue;
    let seen = reachableFromPlaza(map);
    if (seen[idx(ox, oy)] || N4.some(([dx, dy]) => seen[idx(ox + dx, oy + dy)])) continue;
    const prev = new Int16Array(1024).fill(-2), q = [idx(ox, oy)]; prev[q[0]] = -1; let hit = -1;
    for (let h = 0; h < q.length && hit < 0; h++) { const i = q[h], x = i % 32, y = Math.floor(i / 32); for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, j = idx(nx, ny), t = map.tiles[j]; if (nx < 0 || ny < 0 || nx > 31 || ny > 31 || prev[j] !== -2 || (t.blocked && t.landscape !== "dream")) continue; prev[j] = i; if (seen[j]) { hit = j; break; } q.push(j); } }
    for (let c = prev[hit] ?? -1; hit >= 0 && c >= 0; c = prev[c]) { const t = map.tiles[c]; if (t.landscape === "dream" && (t.blocked || t.elev)) setTile(map, t.x, t.y, { kind: "sleepMeadow", blocked: false, elev: 0, slope: false }); }
  }
  ensureClimbable(map, mask);
}
