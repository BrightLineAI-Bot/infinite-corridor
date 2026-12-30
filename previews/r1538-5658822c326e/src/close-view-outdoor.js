// Overworld Close View: the open world as a place (Tim, 2026-11-10: "Close View for the overworld... mapping and visual
// fidelity for that, and just overall visual fidelity").
//
// Release 867 laid the ordinary renderer's top-down art flat under a grey fog ten tiles out: no sky, no horizon, every rock
// and tree a painting on the ground. This module holds the data and the pure builders for the outdoor scene; close-view.ts
// picks it for the overworld and close-view-gl.ts draws it:
// - A sky per region (OUTDOOR.skies): a gradient from the horizon to the zenith, a sun and its glow, drifting clouds
//   (balanced and full tiers; still with reduced motion), and a far ridge line on the horizon. The fog takes the horizon's
//   colour, so the ground fades into the sky rather than into a grey wall.
// - The ground beyond the ordinary renderer's texture: one texel a tile (outdoorTerrainData), the tile's atlas colour and its
//   flags (water, a blocking outcrop, its height level and its surface class), uploaded once a section. Near the Wayfarer the
//   ground is still the ordinary art; it blends into this farther out, so the view reaches the section's edge.
// - Surface detail by class (grass, sand, snow, rock, paving, glass, earth) in the shader, world-anchored, fading with
//   distance: the magnified tile art reads as a surface and never swims. Water reflects the sky with a Fresnel term and
//   catches the sun; a raised level casts a soft line at its foot and catches the light along its lip.
// - Blocking outcrops (rubble, crags, castle walls, ice spires, monoliths) and standing trees as low-polygon solids
//   (outdoorMesh), built once a section into one static buffer and drawn in one call: they stand up instead of lying flat.
//
// Every number is in OUTDOOR. Nothing here runs per frame except outdoorSignature (a pass over the section's tiles and
// objects, about a thousand reads) and the palette lookup (cached per map).
import { homeworldSolidVerts, homeworldSolids } from "./machine-homeworld-render.js?v=r1538-5658822c326e"; // version 35: the Machine Homeworld
import { ATLAS_TILE_COLORS } from "./atlas-colors.js?v=r1538-5658822c326e";
import { skyLookOf, skyLookTile } from "./skylands.js?v=r1538-5658822c326e"; // Skylands v3 (SKY_GRAND): the run's look
import { LIFT_PER_LEVEL, tileLiftScale } from "./landscape.js?v=r1538-5658822c326e";
import { hashSeed } from "./random.js?v=r1538-5658822c326e";
import { TREES } from "./trees.js?v=r1538-5658822c326e";
import { GROVE_PASSES, groveLookOf, groveLookSky, groveTreeLook, isGroveLamp } from "./grove-ascent.js?v=r1538-5658822c326e"; // the Grove Ascent's look passes (GROVE_PASSES.look): its sky, bark and leaves, canopy density, air and glow
import { LANDFORM_DECKS } from "./landform-decks.js?v=r1538-5658822c326e"; // landscape 46: the land decks (landDeckSolids)
const LANDFORM_DECKS_VIEW = { get slab() { return LANDFORM_DECKS.view.slab; }, get rail() { return LANDFORM_DECKS.view.rail; }, get post() { return LANDFORM_DECKS.view.post; }, get maxVerts() { return LANDFORM_DECKS.view.maxVerts; } }; // read at call time // a great tree's bark and leaves (its `look`), for its crown in Close View (GREAT_TREE_DRESS)

const f = Object.freeze;
export const OUTDOOR = f({
  version: 1,
  // fog per tier, in tiles of camera depth; the ground texture's own reach is the quality tier's radius
  view: f({ low: f({ near: 8, far: 18 }), balanced: f({ near: 10, far: 24 }), full: f({ near: 12, far: 30 }) }),
  // the ordinary art fades into the per-tile ground over this band, in tiles inside the texture's edge
  blend: f({ inner: 1.6, outer: .35 }),
  // ground detail: strength near, and the camera depths over which it fades out
  detail: f({ amp: .22, near: 3, far: 16 }),
  // the foot of a raised level and of an outcrop: how wide (tiles) and how dark; the lip of a level: width and light
  relief: f({ foot: .38, dark: .34, lip: .1, light: .28, levels: 7 }),
  // water: how much of the sky it reflects head on and at a glance, ripple scale and strength, the sun's glint
  water: f({ base: .12, glance: .62, ripple: 2.6, rippleAmp: .35, glint: 1.4,
    // the shore (version 2, 2026-11-11): the coast follows a smooth field over the tiles' middles, wandering this far (tiles);
    // the wet band on land and the foam on the water (tiles wide, and the foam's strength); deep water darkened by `deep`,
    // shallow water lifted by `shallow`; clouds in the reflection (balanced and full tiers only)
    wander: .5, shore: .2, foam: .6, deep: .42, shallow: .16 }),
  // the open sea (a section the atlas made sea or coast: map.openSea, map.landscape.openSea; Tim's report 2026-11-18: Close View's sea read as a flat
  // plane): a long swell of two wave trains rolling across the deep water, `swell` its slope, `wavenumber` radians a tile (about
  // seven tiles crest to crest), `speed` radians a millisecond; whitecaps on its crests (balanced and full tiers). `reach`: the sea
  // runs on past the section's edge and the ground's fog toward the horizon, its fog stretched this many times (relief tiers only)
  sea: f({ swell: .2, wavenumber: .9, speed: .0011, reach: 8 }),
  // the ordinary art near the Wayfarer: how much of its tile-scale detail stays (the rest is its own colour, smoothed), so the
  // ground reads as one surface and not a board of squares; the per-tile colour beyond is unchanged
  ground: f({ art: .6 }),
  // the carried torch outdoors in daylight (a share of the theme's), and the vignette
  torch: .22, vignette: .32,
  // weather: cloud cover added, sun strength kept
  weather: f({ rain: f({ clouds: .45, sun: .55 }), snow: f({ clouds: .35, sun: .7 }), sunbreak: f({ clouds: -.15, sun: 1.08 }), still: f({ clouds: 0, sun: 1 }) }),
  // skies by region. zenith, horizon, ridge (far hills) and haze are 0-255 RGB; sun: colour, azimuth and elevation in
  // degrees (azimuth 0 east, 90 south); ambient: the light from the sky; clouds: cover 0-1; ridge: height (radians above
  // the horizon) and roughness; grade: tint and gamma (as the themes); trees: crown, bark and the cold dusting (0-1).
  skies: f({
    waste: f({ zenith: [62, 104, 166], horizon: [226, 182, 146], haze: [206, 168, 138], ridge: [98, 82, 80], ridgeH: .055, rough: .7,
      sun: [255, 214, 170], sunAz: 210, sunEl: 34, sunK: .62, ambient: [.5, .52, .58], clouds: .35, grade: [1.02, 1, .97, 1.02],
      crown: [74, 92, 58], bark: [70, 52, 38], frost: 0 }),
    temperate: f({ zenith: [62, 118, 188], horizon: [184, 206, 222], haze: [170, 192, 206], ridge: [78, 98, 104], ridgeH: .05, rough: .6,
      sun: [255, 238, 206], sunAz: 220, sunEl: 42, sunK: .6, ambient: [.5, .56, .62], clouds: .45, grade: [1, 1, 1, 1],
      crown: [52, 104, 50], bark: [84, 60, 40], frost: 0 }),
    desert: f({ zenith: [70, 128, 196], horizon: [236, 214, 176], haze: [228, 204, 164], ridge: [190, 136, 98], ridgeH: .035, rough: .4,
      sun: [255, 236, 196], sunAz: 200, sunEl: 52, sunK: .7, ambient: [.54, .52, .5], clouds: .12, grade: [1.03, 1, .95, 1],
      crown: [96, 112, 58], bark: [110, 82, 54], frost: 0 }),
    cold: f({ zenith: [86, 128, 178], horizon: [214, 226, 238], haze: [206, 220, 232], ridge: [176, 190, 206], ridgeH: .1, rough: .95,
      sun: [255, 244, 228], sunAz: 230, sunEl: 26, sunK: .58, ambient: [.56, .6, .68], clouds: .4, grade: [.98, 1, 1.03, 1],
      crown: [44, 78, 60], bark: [72, 58, 48], frost: .5 }),
    sea: f({ zenith: [58, 112, 178], horizon: [178, 208, 226], haze: [168, 198, 216], ridge: [120, 150, 168], ridgeH: .012, rough: .3,
      sun: [255, 240, 214], sunAz: 215, sunEl: 38, sunK: .64, ambient: [.5, .58, .66], clouds: .5, grade: [.98, 1, 1.03, 1],
      crown: [60, 112, 64], bark: [96, 72, 50], frost: 0 }),
    fen: f({ zenith: [58, 112, 128], horizon: [196, 206, 150], haze: [168, 180, 132], ridge: [62, 82, 60], ridgeH: .04, rough: .5,
      sun: [236, 230, 190], sunAz: 205, sunEl: 30, sunK: .45, ambient: [.5, .54, .5], clouds: .7, grade: [1, 1.02, .96, 1.03],
      crown: [58, 82, 44], bark: [62, 54, 38], frost: 0 }),
    wild: f({ zenith: [56, 26, 150], horizon: [236, 120, 196], haze: [204, 112, 186], ridge: [48, 92, 120], ridgeH: .06, rough: .8,
      sun: [255, 206, 246], sunAz: 240, sunEl: 30, sunK: .58, ambient: [.56, .48, .66], clouds: .3, grade: [1, .98, 1.04, 1.02],
      crown: [120, 70, 150], bark: [70, 50, 80], frost: 0 }),
    moon: f({ stars: .8, zenith: [14, 16, 28], horizon: [86, 90, 110], haze: [80, 84, 100], ridge: [50, 52, 62], ridgeH: .06, rough: .9,
      sun: [226, 232, 255], sunAz: 250, sunEl: 40, sunK: .62, ambient: [.4, .42, .5], clouds: 0, grade: [.97, 1, 1.05, 1],
      crown: [90, 96, 110], bark: [60, 60, 66], frost: .2 }),
    fire: f({ zenith: [74, 34, 40], horizon: [240, 128, 70], haze: [196, 104, 66], ridge: [52, 36, 34], ridgeH: .07, rough: .9,
      sun: [255, 170, 110], sunAz: 200, sunEl: 22, sunK: .55, ambient: [.54, .44, .42], clouds: .5, grade: [1.04, .98, .94, 1.03],
      crown: [70, 60, 40], bark: [52, 38, 30], frost: 0 }),
    spring: f({ zenith: [72, 132, 196], horizon: [222, 226, 220], haze: [214, 220, 214], ridge: [190, 176, 150], ridgeH: .05, rough: .5,
      sun: [255, 240, 214], sunAz: 220, sunEl: 44, sunK: .62, ambient: [.54, .58, .62], clouds: .3, grade: [1, 1, 1, 1],
      crown: [70, 110, 62], bark: [90, 70, 50], frost: 0 }),
    rule: f({ stars: .6, zenith: [10, 12, 30], horizon: [60, 70, 140], haze: [52, 60, 120], ridge: [20, 22, 46], ridgeH: .05, rough: .2,
      sun: [190, 200, 255], sunAz: 250, sunEl: 36, sunK: .5, ambient: [.42, .44, .58], clouds: 0, grade: [.98, 1, 1.06, 1],
      crown: [60, 70, 130], bark: [30, 32, 50], frost: 0 }),
    // the Lunar Wastes (landscape 25): an airless black sky full of stars over a pale grey horizon, a hard white sun and a
    // great pale planet (`planet`: the shader's disc, close-view-gl.ts) hanging low; `moodMix`: a mood lends only this share
    // of its colour and light, and no clouds or lightning
    airless: f({ stars: 1, zenith: [3, 4, 10], horizon: [26, 28, 38], haze: [44, 46, 56], ridge: [118, 122, 132], ridgeH: .045, rough: .85,
      sun: [255, 252, 244], sunAz: 235, sunEl: 34, sunK: .8, ambient: [.36, .38, .46], clouds: 0, grade: [.98, 1, 1.04, 1],
      crown: [90, 96, 110], bark: [60, 60, 66], frost: 0, planet: 1, moodMix: .15 }),
    // the Marrowworks (landscape 26): a low bruised overcast over the buried engine, verdigris toward the horizon, a weak
    // greenish sun, and a jagged far ridge of ribs
    marrow: f({ zenith: [30, 36, 46], horizon: [112, 128, 116], haze: [90, 106, 98], ridge: [52, 58, 56], ridgeH: .075, rough: 1,
      sun: [206, 232, 210], sunAz: 225, sunEl: 28, sunK: .48, ambient: [.44, .5, .48], clouds: .62, grade: [.97, 1.02, 1, 1.03],
      crown: [72, 84, 76], bark: [52, 50, 44], frost: 0 }),
    // the Magma Rivers (landscape 27): a sky lit from below, smoke-dark overhead and glowing red-orange toward the horizon, a dim
    // copper sun through the fumes and a black far ridge of cones
    magma: f({ zenith: [40, 22, 24], horizon: [214, 92, 46], haze: [150, 66, 40], ridge: [30, 20, 20], ridgeH: .085, rough: 1,
      sun: [255, 150, 90], sunAz: 210, sunEl: 18, sunK: .5, ambient: [.58, .4, .36], clouds: .66, grade: [1.06, .97, .92, 1.04],
      crown: [60, 44, 34], bark: [44, 30, 24], frost: 0 }),
    // the Cloudfells (landscape 29): a clear high sky over a sea of cloud, the horizon and the haze nearly white (the cloud the
    // fells stand out of), a pale low sun, and a long blue-grey far line of other fells' tops
    fells: f({ zenith: [74, 120, 182], horizon: [226, 232, 236], haze: [218, 224, 228], ridge: [118, 134, 148], ridgeH: .05, rough: .55,
      sun: [255, 246, 226], sunAz: 215, sunEl: 30, sunK: .6, ambient: [.54, .58, .64], clouds: .25, grade: [.99, 1, 1.02, 1],
      crown: [58, 86, 58], bark: [74, 62, 50], frost: 0 }),
    // the Great Ranges (landscape 30): thin, deep-blue high-altitude air, a crisp white sun, and a tall jagged far line of snow-capped
    // ranges, bluer with distance
    ranges: f({ zenith: [36, 82, 168], horizon: [184, 206, 232], haze: [170, 194, 224], ridge: [128, 146, 184], ridgeH: .16, rough: 1,
      sun: [255, 252, 246], sunAz: 200, sunEl: 36, sunK: .75, ambient: [.5, .56, .66], clouds: .2, grade: [.98, 1, 1.04, 1.02],
      crown: [46, 84, 58], bark: [66, 56, 48], frost: .2 }),
    // the Frozen Sea (landscape 31): a long polar dusk, a low pale sun on the rim of the world, a faint green-violet glow in a deep blue
    // sky with the brightest stars already out, and a flat far line of pack ice and bergs
    polar: f({ stars: .35, zenith: [22, 38, 92], horizon: [176, 214, 214], haze: [184, 204, 226], ridge: [196, 210, 236], ridgeH: .03, rough: .7,
      sun: [255, 232, 214], sunAz: 190, sunEl: 8, sunK: .5, ambient: [.58, .62, .74], clouds: .15, grade: [.97, 1, 1.05, 1.03],
      crown: [44, 78, 60], bark: [72, 58, 48], frost: .7 }),
    // the Karst Jungle (landscape 32): a hot, wet green afternoon: a humid blue sky going pale and milky toward the horizon, a warm sun
    // through steam, heavy white cloud, and a tall ragged far line of karst towers fading green-grey into the haze
    rainforest: f({ zenith: [64, 128, 170], horizon: [208, 226, 206], haze: [176, 204, 178], ridge: [70, 108, 82], ridgeH: .13, rough: 1,
      sun: [255, 240, 196], sunAz: 210, sunEl: 40, sunK: .6, ambient: [.5, .6, .52], clouds: .55, grade: [.99, 1.03, .97, 1.02],
      crown: [40, 104, 44], bark: [86, 70, 48], frost: 0 }),
    // the Lantern Wards (landscape 34): a long violet dusk over a lit city, the horizon glowing amber with its lanterns, the first stars out,
    // a low rose sun, and a tall broken far line of towers
    porcelain: f({ zenith: [176, 188, 206], horizon: [246, 238, 234], haze: [238, 222, 222], ridge: [214, 204, 204], ridgeH: .11, rough: .22, // version 35: the Machine Homeworld (pale silver sky, a faint red haze low down, a pale skyline)
      sun: [255, 246, 240], sunAz: 220, sunEl: 38, sunK: .78, ambient: [.64, .6, .62], clouds: .12, grade: [1.03, .99, .99, 1.02],
      crown: [200, 64, 72], bark: [228, 222, 216], frost: 0 }),
    // the Painted Hills (landscape 37): a hot, clear high-desert afternoon, deep blue overhead and warm pale toward the horizon, a strong
    // white-gold sun, and a low rounded far line of banded hills in rust
    painted: f({ zenith: [58, 112, 196], horizon: [238, 214, 186], haze: [228, 200, 176], ridge: [176, 104, 84], ridgeH: .06, rough: .45,
      sun: [255, 244, 222], sunAz: 220, sunEl: 34, sunK: .8, ambient: [.6, .54, .52], clouds: .12, grade: [1.03, 1, .97, 1.03],
      crown: [112, 124, 90], bark: [104, 86, 66], frost: 0 }),
    lantern: f({ stars: .45, zenith: [42, 36, 92], horizon: [246, 178, 132], haze: [204, 140, 140], ridge: [76, 44, 66], ridgeH: .14, rough: 1,
      sun: [255, 196, 170], sunAz: 200, sunEl: 12, sunK: .55, ambient: [.58, .5, .6], clouds: .2, grade: [1.04, .98, 1.02, 1.03],
      crown: [56, 104, 60], bark: [86, 60, 50], frost: 0 }),
    // the Skylands v3 (skylands.ts SKY_GRAND): a deep high azure over a warm cream horizon, a sea of cloud far below (the far line is
    // its banks, pale and low), a strong golden sun
    heaven: f({ zenith: [52, 112, 204], horizon: [220, 232, 246], haze: [226, 233, 242], ridge: [246, 247, 250], ridgeH: .035, rough: .45,
      sun: [255, 240, 206], sunAz: 210, sunEl: 34, sunK: .7, ambient: [.66, .66, .68], clouds: .32, grade: [1.02, 1, .98, 1.02],
      crown: [74, 104, 62], bark: [96, 80, 60], frost: 0 }),
  }),
  // which sky a section's ground takes (its landscape biome or region ground; else its most common tile)
  skyOf: f({ skylands: "heaven", desert: "desert", mountains: "cold", frost: "cold", coast: "sea", sea: "sea", isles: "sea", lake: "temperate", swamp: "fen", blight: "fen",
    alien: "wild", castle: "temperate", forest: "temperate", jungle: "temperate", savanna: "desert", salt: "desert", pillars: "desert", lunar: "moon",
    volcanic: "fire", obsidian: "fire", amber: "fire", terraces: "spring", reckoning: "rule", glacier: "cold", regolith: "airless", marrow: "marrow", magma: "magma", oasis: "desert", strata: "painted", fells: "fells", ranges: "ranges", floes: "polar", karst: "rainforest", wards: "lantern", homeworld: "porcelain", fog: "fen", fungal: "wild", crystal: "wild", biomech: "waste",
    petrified: "waste", reef: "sea", snowField: "cold", glass: "waste", ash: "waste", ember: "waste" }),
  // Sky moods (Tim, 2026-11-11: "We can have sunset, we can have sunrise, we can have night sky, we can have clouds. We can have
  // stormy, overcast."). A mood is laid over the region's sky, not instead of it: each biome colour is scaled by `light` and
  // moved `mix` of the way to the mood's own (zenith, horizon; the haze and fog follow the horizon, the far ridge darkens with
  // it). sun: the light's colour (`sunMix` of the way from the region's), azimuth and elevation in degrees (null: the
  // region's) and strength (times the region's); at night the light is the moon (`moon` 1 draws its disc instead of the sun's).
  // ambient and grade multiply the region's; clouds is cover added; cloud: the clouds' colour, cloudDark how dark their
  // undersides are; stars 0-1; lightning: the strength of distant flashes (never with reduced motion); torch: the carried
  // light's share outdoors (OUTDOOR.torch by day). weight: how often a section takes it.
  moods: f({
    sunrise: f({ weight: 12, zenith: [72, 104, 178], horizon: [255, 176, 128], mix: .55, light: 1, sun: [255, 176, 112], sunMix: .8, sunAz: 15, sunEl: 7, sunK: .85,
      ambient: [.94, .84, .82], grade: [1.04, .99, .95, 1], clouds: 0, cloud: [255, 200, 176], cloudDark: 0, stars: .1, moon: 0, lightning: 0, torch: .3 }),
    day: f({ weight: 34, zenith: [96, 150, 220], horizon: [214, 228, 240], mix: 0, light: 1, sun: [255, 244, 224], sunMix: 0, sunAz: null, sunEl: null, sunK: 1,
      ambient: [1, 1, 1], grade: [1, 1, 1, 1], clouds: 0, cloud: [255, 255, 255], cloudDark: 0, stars: 0, moon: 0, lightning: 0, torch: .22 }),
    sunset: f({ weight: 14, zenith: [70, 52, 132], horizon: [255, 124, 76], mix: .6, light: .96, sun: [255, 138, 76], sunMix: .85, sunAz: 195, sunEl: 6, sunK: .8,
      ambient: [.96, .76, .74], grade: [1.06, .97, .92, 1], clouds: .05, cloud: [255, 150, 136], cloudDark: 0, stars: .15, moon: 0, lightning: 0, torch: .35 }),
    night: f({ weight: 16, zenith: [6, 10, 30], horizon: [30, 44, 82], mix: .78, light: .55, sun: [176, 196, 244], sunMix: 1, sunAz: 235, sunEl: 38, sunK: .36,
      ambient: [.46, .52, .72], grade: [.94, .98, 1.08, 1], clouds: -.1, cloud: [62, 72, 104], cloudDark: .4, stars: 1, moon: 1, lightning: 0, torch: 1 }),
    overcast: f({ weight: 14, zenith: [132, 140, 152], horizon: [184, 188, 192], mix: .62, light: .95, sun: [236, 236, 236], sunMix: .5, sunAz: null, sunEl: null, sunK: .35,
      ambient: [1.02, 1.02, 1.04], grade: [.98, 1, 1.02, 1], clouds: .55, cloud: [214, 218, 224], cloudDark: .25, stars: 0, moon: 0, lightning: 0, torch: .3 }),
    storm: f({ weight: 10, zenith: [34, 40, 56], horizon: [88, 96, 110], mix: .72, light: .7, sun: [200, 210, 230], sunMix: .6, sunAz: null, sunEl: null, sunK: .16,
      ambient: [.74, .78, .9], grade: [.96, .99, 1.04, 1], clouds: .75, cloud: [72, 78, 94], cloudDark: .7, stars: 0, moon: 0, lightning: 1, torch: .5 }),
  }),
  // how a section's own weather weighs the moods (missing: 1): rain is overcast or a storm, a sunbreak is never grey
  moodWeather: f({ rain: f({ storm: 3, overcast: 2, night: .5, day: 0, sunrise: 0, sunset: 0 }), snow: f({ overcast: 2.5, storm: .3 }),
    sunbreak: f({ storm: 0, overcast: 0, night: 0 }) }),
  // a mood holds over a block of `cell` x `cell` sections (it changes as the Wayfarer travels); `version` names the choice
  moodCell: 3, moodVersion: 1,
  // distant lightning (storm): a flash may fall in each `slot` ms (`chance`), as a double flicker (`flicker`: ms apart, the
  // second's share, the decay ms); the ground's ambient lifts by `lift` at its peak
  lightning: f({ slot: 2600, chance: .45, flicker: f([110, .65, 70]), lift: .25 }),
  // surface classes for the ground detail (the shader's outdoorDetail): the first pattern a tile's kind matches
  surfaces: f([
    f(["snow", /^skyCloud$/]), f(["paved", /^sky(Marble|Inlay|Path|Stair)$/]), // Skylands v3 (skylands.ts SKY_GRAND): the cloud rim soft as snow, the marble paved
    f(["paved", /^(porcelain|silver|sinew|sensor|clinker|slip(Clay|Mere)$)/]), // clinkerYard: the Saggars' yard (calcine.ts); slipClay, slipMere: the Slip Pits (calcine-slip.ts) // version 35: the Machine Homeworld's plates (before the patterns below would read them as anything else)
    f(["grass", /grass|moss|forest|jungle|meadow|savanna|fen|bog|loam|refuge|canopyLeaf|fringe|mat$|^cityBloom$/i]), // (the Lantern Wards' flower beds)
    f(["sand", /sand|dune|beach|salt|mesa|desert|pillarGround|reefFlat|ashDrift|sulfurCrust/i]),
    f(["snow", /snow|ice|frost|peak|sinter|seaIce|firn|serac/i]),
    f(["rock", /rock|crag|stone|trail|basalt|rim|slope|crater|shale|moon|hoodoo|regolith|ejecta|rille|ribCrest|marrowGutter|cinderPlain|cinderCone|scoriaLevee|pahoehoe|crustBridge/i]),
    f(["paved", /court|city|floor|stair|battlement|dock|bridge|platform|cloister|arc|rule|marrowPlate|vertebra/i]),
    f(["glass", /glass|crystal|obsidian|quicksilver|prism/i]),
  ]),
  surfaceIds: f({ earth: 0, grass: 1, sand: 2, snow: 3, rock: 4, paved: 5, glass: 6 }),
  waterKinds: /water|ocean|shallow|river|lake|sea|pool|mire|tide|brine|current|wateringHole/i,
  // outcrops: blocking tiles stood up as solids. The first rule whose pattern matches the kind; h: height in tiles, jitter:
  // up to this much more by the tile's hash, perLevel: added a height level, taper: the top's inset share, inset: the
  // footprint's inset (tiles), mat: 0 rock, 1 masonry, 2 ice and crystal, 3 glass and obsidian, 6 vitrified rubble
  outcrops: f([
    // version 35, the Machine Homeworld (machine-homeworld-render.ts homeworldSolids stands the forms and plants on these): a form's plinth, a plant's foot, the Seam Wall
    f({ test: /^(porcelainDome|bishopDome|porcelainSpire|steppedHall)$/, h: .12, jitter: 0, mat: 2, inset: 0 }),
    f({ test: /^(sinewStalk|silverFrond|sensorBloom|saggarStack|mouldRack|secondsShelf)$/, h: .04, jitter: 0, mat: 2, inset: .32 }),
    f({ test: /^(sutureWall|suturePortal)$/, h: .5, jitter: 0, mat: 2, inset: 0 }),
    f({ test: /^porcelainBlock$/, h: .95, jitter: .25, mat: 2, inset: .05, taper: .16 }), // a recast ruin or border: a smooth porcelain block
    f({ test: /^castleKeep$/, h: 3.1, jitter: .2, mat: 1, inset: 0 }),
    f({ test: /^castleTower$/, h: 2.7, jitter: .15, mat: 1, inset: .04 }),
    f({ test: /^castle|Wall$|wall$/, h: 1.9, jitter: .1, mat: 1, inset: 0 }),
    f({ test: /^crag$/, h: 1.3, jitter: .7, perLevel: .18, mat: 0, inset: .04, taper: .12 }),
    f({ test: /^karstSpire$/, h: 2.4, jitter: .7, perLevel: .1, mat: 0, inset: .16, taper: .72 }), // the Karst Jungle: a bare fluted limestone pinnacle on a crown
    f({ test: /^(stranglerFig|petrifiedCage)$/, h: 1.9, jitter: .4, mat: 5, inset: .26, taper: .25 }), // and a strangler fig's cage of roots
    f({ test: /^cityLamp$/, h: 1.7, jitter: .1, mat: 1, inset: .38, taper: .2 }), // the Lantern Wards: a lantern on its post
    f({ test: /^(groveLantern|ashLantern)$/, h: 1.3, jitter: .1, mat: 5, inset: .4, taper: .25 }), // a Grove Ascent's old lantern on its wooden post
    f({ test: /^cityFountain$/, h: .45, jitter: .05, mat: 1, inset: .04, taper: .05 }), // and a fountain's basin
    f({ test: /^strataSpire$/, h: 1.9, jitter: .6, perLevel: .1, mat: 0, inset: .18, taper: .45 }), // the Painted Hills: a banded hoodoo under its cap rock
    f({ test: /Spire$|Cluster$|Stack$/, h: 2.1, jitter: .8, mat: 2, inset: .14, taper: .7 }),
    f({ test: /^fallenMonolith$/, h: .7, jitter: .1, mat: 3, inset: .1, taper: .05 }),
    f({ test: /Monolith$/, h: 2.8, jitter: .2, mat: 3, inset: .12, taper: .08 }),
    f({ test: /^craterMount$/, h: 1.5, jitter: .4, mat: 0, inset: .06, taper: .55 }),
    f({ test: /^ribTusk$/, h: 2.3, jitter: .5, mat: 0, inset: .22, taper: .8 }), // the Marrowworks: a rib's tip standing as a bone tusk
    f({ test: /^marrowConduit$/, h: .7, jitter: .05, mat: 1, inset: .1, taper: 0 }), // and its segmented conduits
    f({ test: /Vent$/, h: .45, jitter: .15, mat: 0, inset: .12, taper: .3 }),
    f({ test: /^graniteTor$/, h: 1.5, jitter: .5, perLevel: .1, mat: 0, inset: .08, taper: .35 }), // the Cloudfells: a stack of weathered granite slabs on a top
    f({ test: /^penitente$/, h: 1.25, jitter: .45, mat: 2, inset: .3, taper: .85 }), // the Frozen Sea: a blade of ice standing in the snow
    f({ test: /^crestPinnacle$/, h: 2.2, jitter: .6, perLevel: .1, mat: 0, inset: .14, taper: .75 }), // the Great Ranges: a slate pinnacle on a crest
    f({ test: /Tree$|Trunk$|acacia|Cap$/, h: 1.6, jitter: .4, mat: 5, inset: .3, taper: .2 }),
    f({ test: /^glass$/, h: .55, jitter: .55, mat: 6, inset: .03, taper: .1 }),
    f({ test: /^towerStone$/, h: .4, jitter: 0, mat: 1, inset: .04, taper: .03 }), // tall towers (tall-towers.ts): each tile's `towerH` (the tower's drawn height) is added
    f({ test: /.*/, h: .6, jitter: .6, mat: 0, inset: .03, taper: .1 }),
  ]),
  // standing trees by form: trunk height and radius, crown kind (0 cone stack, 1 round, 2 low round), crown size and lift
  trees: f({
    spindle: f({ trunk: .45, trunkR: .07, crown: 0, r: .44, h: 1.75, lift: .3 }),
    canopy: f({ trunk: .85, trunkR: .09, crown: 1, r: .62, h: .95, lift: .8 }),
    shrub: f({ trunk: 0, trunkR: 0, crown: 2, r: .4, h: .5, lift: .02 }),
  }),
  treeShadow: f({ r: .62, alpha: .34 }),
  // a crown's own shading: its underside, its lower band and its top (times the crown colour); a round crown's side lobe
  treeShade: f({ under: .58, low: .82, top: 1.12, lobe: .42 }),
  // rough outcrops as mounds: an open edge at `rim` of the height, a shared corner at `inner` of the mean, heights varied by
  // up to `jitter` either way, the peak wandering this far (tiles) from the tile's middle
  mound: f({ rim: .5, inner: .92, jitter: .14, wander: .3 }),
  // bounds: at most this many solids in a section (the buffer never grows past it)
  maxOutcrops: 1600, maxTrees: 160,
  towerDoor: f({ width: .62, height: .95, frame: .1, proud: .012, stone: f([.55, .52, .47]), wood: f([.13, .1, .08]), trim: f([.66, .57, .42]) }), // tall towers' doors (outdoorMesh)
  // The watch-keep's fire (watcher-lid.ts; outdoorMesh): an iron brazier on four short legs in the middle of the crown, and in it a
  // fire of lit tongues (mat 9, which carries its own light), tallest in the middle; drawn only on a keep (`watchKeep`).
  keepFire: f({ bowl: .34, rim: .42, legs: .2, depth: .16, iron: f([.16, .14, .13]), ember: f([1, .42, .12]), flame: f([1, .72, .3]), core: f([1, .93, .7]), tongues: 7, height: .62 }),
  // The heightfield (version 2, Tim 2026-11-11: "it doesn't show the different heights of things... the depths of holes in
  // canyons, chasms... Everything just looks kind of flat"). Every walkable tile stands at its level's height (the ordinary
  // view's LIFT_PER_LEVEL, a great tree's levels taller), a ramp tile slopes between its neighbours, a level's edge is a
  // cliff face, and a canyon, chasm or abyss is a real hole `pitDepth` deep with walls darkening toward its floor. Water lies
  // `waterDrop` below its bank. Built once a section; the solids (outcrops, trees, props, houses) stand on it.
  //
  // Version 3 (Tim, 2026-11-11: "these 3 or 4 high stacked platforms that are only about hip height for the Wayfarer...
  // things need more vertical distance"): Close View no longer borrows the ordinary view's drawn lift (.34 a tile, a knee's
  // height to a 1.8-tile Wayfarer). One level is `level` tall: 1.2, the Wayfarer's chest, so a single step is a ledge you
  // jump onto and four stacked levels stand well over their head. A great tree's levels (one a branch tile, climbed as a
  // spiral of slopes) are `canopyLevel`: .9, a little taller than the old 2 x .34 so its decks step clearly, gentler than a
  // ground level so a branch stays a walkable slope; its 25 levels make a crown about 22 tiles up. Holes are deeper to
  // match (`pitDepth`). A great building's roof keeps the ordinary view's own lift (roofLift), since its facade is drawn to it.
  // Gameplay is untouched: one jump a level, the same steps, falls and collision; only what is drawn is taller.
  terrain: f({ level: 1.2, canopyLevel: .9, pitDepth: 4.6, waterDrop: .08, maxTiles: 16384,
    // a great tree's branches and leaf pads (Tim, 2026-11-11: "The branches should float. They should extend from the tree
    // like normal branches on a real tree"): a deck `deck` thick with an underside, and a limb under it that tapers from
    // `limbRoot` wide at the trunk to `limbTip` at the deck, rising `limbRise` from the trunk to the deck; the ground under
    // them is in the tree's shade (`shade`). The trunk stays a column.
    deck: .4, limbRoot: .44, limbTip: .2, limbRise: .7, limbReach: 7, shade: .62, // 2026-12-23 (GREAT_TREE_DRESS): a thicker deck and limb, so a branch reads as a bough, not a plank (was .3, .34, .14)
    rail: .55, railR: .04 }), // a railed liana bridge's ropes (landscape.ts KARST_V33): this high over its deck, this thick
  pitKinds: /canyon|abyss|chasm/i,
  // Props (version 2, 2026-11-11: "a full, detailed visual refinement pass on all the assets in Close View"): the world's
  // common standing things built as solids instead of the ordinary view's sprite on a card. By kind: the recipe, its
  // colours (body, dark, accent: the ordinary view's palette for the kind, so both views agree), how many of a section's
  // props at most, the most vertices one may take, and the soft shadow under each (radius in tiles, darkness).
  props: f({
    max: 120, maxVerts: 480, shadow: f({ r: .46, alpha: .3 }),
    kinds: f({
      rock: f({ recipe: "boulder", colors: f(["#666a65", "#343735", "#90948b"]) }),
      chest: f({ recipe: "chest", colors: f(["#8d6938", "#443326", "#b7a06a"]) }),
      cache: f({ recipe: "chest", colors: f(["#9a8549", "#4a4229", "#c1ae72"]) }),
      supplyCache: f({ recipe: "crate", colors: f(["#765f3c", "#2b251d", "#d7b96f"]) }),
      weaponCache: f({ recipe: "armory", colors: f(["#5d4a36", "#26201a", "#b9c2c8"]) }),
      shrine: f({ recipe: "shrine", colors: f(["#806f91", "#4d665f", "#8ed1c1"]) }),
      checkpoint: f({ recipe: "pylon", colors: f(["#b8f5f2", "#315c65", "#72d7df"]) }),
      ruinMarker: f({ recipe: "standingStone", colors: f(["#806b52", "#433a31", "#b09b79"]) }),
      dungeon: f({ recipe: "portal", colors: f(["#62576b", "#332d39", "#63817a"]) }),
      watcherTomb: f({ recipe: "tomb", colors: f(["#c9c6d8", "#5a566c", "#e8f4ff"]) }),
      // 2026-11-13 (Tim: "world caches ... chests, and the doors inside Pentagons and dungeons ... should read as solid 3D objects"):
      // the release 907 world caches by spot (a fallen wayfarer's remains, an empty throne, a barred alcove and its lever, a bundle on a
      // ledge or a climb's top), a crossing's way out and a building's doors and ladders (a stair down stays flat in the floor). `wall`:
      // stands against the wall beside it (its back to the blocked neighbour).
      worldCache: f({ recipe: "worldCache", colors: f(["#4a4038", "#211d19", "#d8cfbd"]), wall: true }),
      cacheLever: f({ recipe: "lever", colors: f(["#5a5248", "#2a2622", "#a08a52"]), wall: true }),
      exit: f({ recipe: "doorway", colors: f(["#76533b", "#382b25", "#8a8177"]), wall: true }),
      buildingStair: f({ recipe: "doorway", colors: f(["#5a4632", "#2a221c", "#7e766a"]), wall: true }),
      // Skylands v3 (skylands.ts SKY_GRAND; arenas.ts layDecor): the islands' standing things, in the run's look (`sky`: colours
      // from the look, skyPropColors: stone, stone's shade, gold, cream, pale gold, light, cloud, accent; outside a `:v3` map the Aurum look's). `maxVerts`: their own bound (within the props' 480).
      skyColumn: f({ recipe: "skyColumn", colors: f(["#efe6d2", "#cdbf9f", "#d4af37"]), sky: true, maxVerts: 300 }),
      skyStatue: f({ recipe: "skyStatue", colors: f(["#efe6d2", "#cdbf9f", "#d4af37"]), sky: true, maxVerts: 480 }),
      skyBrazier: f({ recipe: "skyBrazier", colors: f(["#efe6d2", "#cdbf9f", "#d4af37"]), sky: true, maxVerts: 220 }),
      skyArch: f({ recipe: "skyArch", colors: f(["#efe6d2", "#cdbf9f", "#d4af37"]), sky: true, maxVerts: 480 }),
      skyGreatGate: f({ recipe: "skyArch", colors: f(["#efe6d2", "#cdbf9f", "#d4af37"]), sky: true, maxVerts: 440 }),
      skyPoolRim: f({ recipe: "skyPoolRim", colors: f(["#efe6d2", "#cdbf9f", "#d4af37"]), sky: true, maxVerts: 150 }),
      skyCloudfall: f({ recipe: "skyCloudfall", colors: f(["#efe6d2", "#cdbf9f", "#d4af37"]), sky: true, maxVerts: 320 }),
      skyShaft: f({ recipe: "skyShaft", colors: f(["#efe6d2", "#cdbf9f", "#d4af37"]), sky: true, maxVerts: 260 }),
    }),
    // states that show a cache or chest opened (its lid thrown back), and that show a rock moved or broken (rubble)
    opened: /^(used|open|opened|empty|looted|taken)$/, rubble: /^(moved|broken)$/,
  }),
  // Buildings (version 2): a shelter's or a hamlet's house stands up from its own tiles: walls along each tile's wallSides
  // (as thick and as high as `wall`), a lintel over its door, and a roof over its footprint (a gable along its longer side,
  // `pitch` rise a tile from the eaves, at most `ridge` above them; flat roofs a low slab with a parade). The roof is not
  // drawn while the Wayfarer is inside, nor while the camera is over it or it stands between them (close-view.ts), so
  // the inside reads as the ordinary view shows it. Colours by the house's family or district style: wall, roof, trim
  // (the ordinary view's palette); mat: the walls' material (as the solids').
  //
  // Version 3 (Tim, 2026-11-12: "The shacks are a little bit too short... the Wayfarer is just taller than the doors...
  // maybe one point five times as tall... just the vertical dimensions"): `tall` scales the vertical numbers above at build
  // time, never the footprint, the wall thickness or the eaves' reach. wall: the walls' height (1.15 -> 1.725); roof: the
  // pitch, ridge and flat slab (so the gable keeps its shape, half again as tall); door: the lintel (.92 -> 1.58), a little
  // more than the walls so the Wayfarer (1.38 tall, close-view.ts heroInput.height) passes under it with a head to spare
  // and the lintel stays a band as deep as the wall is thick. Presentation only: tiles and collision are unchanged.
  // The roof (Tim, 2026-11-12: "the roofs don't disappear until you get inside of them") is drawn while the Wayfarer is
  // outside, beside a wall or standing in the doorway, and fades out over `fade.ms` once their feet are inside the walls (a
  // house tile that is not its door, or `fade.doorDepth` of a tile past the door's edge); it fades back in as they leave.
  // It is also left out while the camera itself is inside the house (else the view is from inside a closed box). Behind a
  // roof the Wayfarer shows as the existing silhouette (CLOSE_VIEW.atmosphere.silhouette). Reduced motion: no fade.
  buildings: f({
    wall: f({ h: 1.15, t: .14, lintel: .92 }), pitch: .42, ridge: 1.05, eave: .12, flat: .14, max: 12, perTile: 240,
    tall: f({ wall: 1.5, roof: 1.5, door: 1.72 }), fade: f({ ms: 240, doorDepth: .5, above: .3 }), // above (2026-11-13): feet this near the roof's drawn top, or higher, are over it, not under it
    looks: f({
      timber: f({ wall: "#6a5a44", roof: "#3a3128", trim: "#8f7658", mat: 7 }), masonry: f({ wall: "#6f6a5e", roof: "#34332e", trim: "#8b8170", mat: 1 }),
      ruinedGatehouse: f({ wall: "#6d6152", roof: "#302d29", trim: "#9a8168", mat: 1 }), cyberRelay: f({ wall: "#22424a", roof: "#152b31", trim: "#42b8b2", mat: 8 }),
      alienGeometric: f({ wall: "#3a3a5c", roof: "#24243b", trim: "#a78cce", mat: 2 }), biomechanical: f({ wall: "#4a3444", roof: "#30222d", trim: "#9b647f", mat: 7 }),
      city: f({ wall: "#55565c", roof: "#393a3f", trim: "#858188", mat: 1 }), arcology: f({ wall: "#24474f", roof: "#18333b", trim: "#58a0a6", mat: 8 }),
      cloister: f({ wall: "#5a4650", roof: "#3b2d35", trim: "#9a737f", mat: 1 }), fortress: f({ wall: "#4a423b", roof: "#302b27", trim: "#9b8268", mat: 1 }),
      other: f({ wall: "#56524a", roof: "#33302a", trim: "#8f7658", mat: 1 }),
    }),
    structures: /^(shack|district)(Wall|Interior|Door)$/,
  }),
  // Towering structures (Tim, 2026-11-13: "If you're in close view outside of a pentagon or a tower or like a keep... it just
  // looks incredibly tall, so tall that you can't get to the top of it... And when you're on top... the height should be
  // apparent. So maybe it can be like you're in the clouds, or the ground just looks very far away."). Presentation only:
  // tiles, levels, collision, falls and the standard view are unchanged; only how tall these structures are drawn changes.
  // - scale: each structure's drawn height is the ordinary view's facade (its block's faceH) times this (a Great Castle's
  //   keep `keep` times more again, so it stands over its ranges). Every level of its
  //   roof, parapet, balconies and stair is drawn that much taller too (the heightfield's level for those tiles), so the
  //   Wayfarer, creatures, items and shadows, which all stand on the heightfield, stay on what is drawn. The Pentagon (its
  //   rings, curtain and Heart), a Great Castle (ranges, curtain wall and keep) and a compound's central tower (its ring left
  //   as it is). The Great Keeps of the overworld (keeps.ts) are climbed level by level and keep their own heights.
  // - climbStep: where a sealed tower or keep has its designed climb of ledges (towerClimb tiles), a level of the tower and
  //   its ledges is drawn at most this tall, so each ledge still reads as one jump.
  // - face: a structure's face at least `minDrop` tall is drawn as its coursed masonry (terrain kind 6): courses `course`
  //   high, a string course every `band`, weathering streaks, darker toward the foot over `foot` tiles.
  // - merlon: battlements on a towering top's open edges and on its walls' tops: `w` wide with `gap` between (aligned to the
  //   world, so a run is unbroken across tiles), `depth` deep, `h` tall, `inset` in from the edge; at most `max` a section.
  //   An edge onto the structure's own lower ledges (a balcony, the stair, a climb) has none.
  // - drop: the air below a towering top. While the Wayfarer stands on one, everything `from` to `full` tiles under the eye
  //   fades toward the sky's haze by up to `k` (aerial perspective: the ground looks far away). It comes in as the feet rise
  //   from `onFrom` to `onFull` of the structure's top, eased over `tau` seconds (off again as they leave it). The fog's
  //   near and far move out by `fogPush` of the height there, so the land below shows, small and pale, rather than fog.
  // - rise: the same haze on what stands `from` to `full` tiles over the eye (up to `k`), in a section with a towering
  //   structure, so its top reads as far off from its foot.
  // - tint: the haze's colour, the sky's fog lifted toward white by this share. air: that fog first moved `blue` of the way to
  //   the zenith (distance is blue); the deck's crowns the sky's cloud colour times `cloudLit` plus `cloudLift`, its hollows
  //   `shade` of the air and the rest half the cloud colour.
  // - clouds: a drifting cloud deck under a towering top, at `at` of the feet's height (never within `clear` of the feet),
  //   `radius` tiles round the eye, fading out over its outer `edge` share. cover/soft: the noise threshold and its softness;
  //   scale: the noise's size (per tile); drift: tiles a second (none with reduced motion, so it holds still); alpha: its
  //   most. Balanced and full tiers only (`tiers`); the low tier keeps the haze alone.
  // a barracks box's timber face (the Wallwright, terrain kind 8; wallwright-hooks.ts marks its tiles wallKind "hive"): upright planks `planks`
  // a tile wide, their seams `seam` of a plank, a rail every `rail` of height (`railW` thick), each plank's tone varied by `tone`
  timber: f({ planks: 5, seam: .09, rail: 1.6, railW: .05, tone: .25, dark: .35 }),
  towering: f({
    version: 1,
    scale: f({ pentagon: 4.2, castle: 2.8, tower: 3.2, keep: 1.3 }),
    climbStep: 1.6,
    face: f({ minDrop: 2.4, course: .42, block: .9, band: 3.2, foot: 3 }),
    merlon: f({ w: .34, gap: .3, depth: .3, h: .5, inset: .02, max: 128 }),
    drop: f({ from: 4.5, full: 22, k: .62, onFrom: .55, onFull: .85, tau: .6, fogPush: .9 }),
    rise: f({ from: 5, full: 20, k: .3 }),
    tint: .18,
    air: f({ blue: .55, cloudLit: .95, cloudLift: .08, shade: .62 }),
    clouds: f({ at: .52, clear: 3, radius: 58, edge: .3, cover: .44, soft: .14, scale: .11, drift: .35, alpha: .85, tiers: f({ low: 0, balanced: 1, full: 1 }) }),
  }),
});

const rgb01 = (c) => [c[0] / 255, c[1] / 255, c[2] / 255];
// a tile's colour in the scene: its atlas colour, or a Grove Ascent look pass's own for its kind (GROVE_PASSES.look `tiles`: the Ashwood's ash wood)
// the Wallwright's laid stone (wallwright-hooks.ts: a tile marked `wallwright`) is drawn as dressed stone, whatever ground it stands on
const drawnKind = (t) => t?.wallwright ? (t.wallKind === "hive" ? "dock" : "battlement") : t?.kind; // a barracks box in timber
const tileHex = (map, kind) => (map?.groveAscent && groveLookOf(map)?.tiles?.[kind]) || (map?.skyGrand && skyLookTile(skyLookOf(map), kind)) || ATLAS_TILE_COLORS[kind] || ATLAS_TILE_COLORS.blocked; // Skylands v3: the run's look
const hex01 = (h) => { const n = parseInt(String(h || "#4a4a46").slice(1, 7), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const DEG = Math.PI / 180;
// a small integer hash, the same for the same inputs (generation never reads it: presentation only)
export function outdoorHash(a, b, c = 0) { let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263) + Math.imul(c | 0, 1274126177)) | 0; h = Math.imul(h ^ (h >>> 13), 1103515245); h ^= h >>> 16; return (h >>> 0) / 4294967296; }

const isWater = (t) => !!t && (OUTDOOR.waterKinds.test(String(t.kind || "")) || (t.kind === "void" && t.landscape === "skylands")); // Skylands v3: the sea of cloud far below holds the sky as water does
const WALL_EXEMPT = /water|ocean|shallow|lava|river|canyon|abyss|chasm|void|pit|sky|star|cloud/i;
// the same blocking test Close View's camera uses (close-view.ts isWall): the camera never stands inside an outcrop
export const outdoorOutcrop = (t) => !!t && t.blocked === true && !t.chasm && !t.doorway && !t.belfryHulk && !t.turtleShell && !WALL_EXEMPT.test(String(t.kind || "")); // a fallen Belfry's hulk or Turtle's shell stands on its footprint as its own body (close-view.ts admitHulks), not a mound of rubble
export const outdoorTreeObject = (o) => !!o && o.kind === "tree" && o.state === "standing" && !o.strange && !!OUTDOOR.trees[o.vegetationForm];
export function outdoorSurface(kind) { for (const [id, re] of OUTDOOR.surfaces) if (re.test(String(kind || ""))) return OUTDOOR.surfaceIds[id]; return OUTDOOR.surfaceIds.earth; }

// The section's sky: by its landscape (biome or region ground), else its most common tile kind. Cached per map.
const SKY_OF = new WeakMap();
export function outdoorSkyId(map) {
  if (map && SKY_OF.has(map)) return SKY_OF.get(map);
  let id = OUTDOOR.skyOf[map?.landscape?.biome];
  if (!id) { const n = {}; let best = "", bn = 0; for (const t of map?.tiles || []) { const k = t?.landscape || t?.kind; if (!k) continue; n[k] = (n[k] || 0) + 1; if (n[k] > bn) { bn = n[k]; best = k; } } id = OUTDOOR.skyOf[best] || "waste"; }
  if (map && typeof map === "object") SKY_OF.set(map, id); return id;
}
// The section's sky mood (OUTDOOR.moods): a weighted pick hashed from the journey's seed and the block of sections it lies in,
// weighed by the section's weather. Pure and cached per map; nothing generated or saved changes.
const MOOD_OF = new WeakMap(), MOOD_IDS = Object.keys(OUTDOOR.moods);
export function outdoorMoodId(map) {
  if (map && typeof map.skyMood === "string" && Object.hasOwn(OUTDOOR.moods, map.skyMood)) return map.skyMood; // a section that keeps its own sky (watcher-lid.ts: always night over the watch-keep)
  const known = map && typeof map === "object" ? MOOD_OF.get(map) : null; if (known && known.weather === map.weather) return known.id;
  const id = moodFor(map?.seed, map?.rx, map?.ry, map?.weather); if (map && typeof map === "object") MOOD_OF.set(map, { weather: map.weather, id }); return id;
}
export function moodFor(seed, rx, ry, weather) {
  const c = OUTDOOR.moodCell, cx = Math.floor((Number(rx) || 0) / c), cy = Math.floor((Number(ry) || 0) / c), w = OUTDOOR.moodWeather[weather] || null;
  let total = 0; for (const id of MOOD_IDS) total += OUTDOOR.moods[id].weight * (w?.[id] ?? 1);
  if (!(total > 0)) return "day";
  let r = hashSeed(`${seed ?? ""}:sky-mood:v${OUTDOOR.moodVersion}:${cx}:${cy}`) / 4294967296 * total;
  for (const id of MOOD_IDS) { r -= OUTDOOR.moods[id].weight * (w?.[id] ?? 1); if (r < 0) return id; }
  return MOOD_IDS[MOOD_IDS.length - 1];
}
// The sky's numbers for the GPU, made once per sky, weather and mood (0-1 colours, the sun's direction).
const SKY_GL = new Map(), SKY_MAP = new WeakMap();
export function outdoorSky(map) {
  const grove = groveLookSky(map); if (grove) return grove; // a Grove Ascent laid with a look pass keeps that pass's sky
  const known = map && typeof map === "object" ? SKY_MAP.get(map) : null; if (known && known.weather === map.weather) return known.sky;
  const sky = outdoorSkyMix(outdoorSkyId(map), outdoorMoodId(map), map?.weather); if (map && typeof map === "object") SKY_MAP.set(map, { weather: map.weather, sky }); return sky;
}
const lerp = (a, b, t) => a + (b - a) * t;
const tint = (c, m, M) => f([0, 1, 2].map((i) => lerp(c[i] / 255 * m.light, M[i] / 255, m.mix)));
// a region's sky under a mood (exported for tests: every pair is complete and finite)
export function outdoorSkyMix(id, moodId = "day", weatherId = "still") {
  const key = `${id}:${weatherId || "still"}:${moodId}`; let s = SKY_GL.get(key); if (s) return s;
  const k = OUTDOOR.skies[id] || OUTDOOR.skies.waste, m0 = OUTDOOR.moods[moodId] || OUTDOOR.moods.day, w0 = OUTDOOR.weather[weatherId] || OUTDOOR.weather.still;
  // an airless sky (`moodMix` below 1) takes only that share of a mood's colour, light and sun tint, and no clouds or lightning
  const a = k.moodMix ?? 1, m = a === 1 ? m0 : { ...m0, mix: m0.mix * a, light: 1 + (m0.light - 1) * a, sunMix: m0.sunMix * a, clouds: 0, lightning: 0 }, weather = a === 1 ? w0 : { ...w0, clouds: 0 };
  const az = (m.sunAz ?? k.sunAz) * DEG, el = (m.sunEl ?? k.sunEl) * DEG, sunK = k.sunK * weather.sun * m.sunK;
  const sunC = [0, 1, 2].map((i) => lerp(k.sun[i], m.sun[i], m.sunMix) / 255 * sunK);
  s = f({ id: k === OUTDOOR.skies[id] ? id : "waste", mood: m0 === OUTDOOR.moods[moodId] ? moodId : "day", zenith: tint(k.zenith, m, m.zenith), horizon: tint(k.horizon, m, m.horizon), haze: tint(k.haze, m, m.horizon),
    ridge: f([0, 1, 2].map((i) => lerp(k.ridge[i] / 255 * m.light, m.horizon[i] / 255 * .45, m.mix * .6))), ridgeH: k.ridgeH, rough: k.rough,
    sun: f([Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el)]), sunC: f(sunC), ambient: f(k.ambient.map((v, i) => v * m.ambient[i])),
    clouds: Math.max(0, Math.min(1, k.clouds + weather.clouds + m.clouds)), grade: f(k.grade.map((v, i) => v * m.grade[i])), crown: rgb01(k.crown), bark: rgb01(k.bark), frost: k.frost,
    cloud: rgb01(m.cloud), cloudDark: m.cloudDark, stars: Math.max(m.stars, k.stars || 0), moon: m.moon, planet: k.planet || 0, lightning: m.lightning, torch: m.torch });
  SKY_GL.set(key, s); return s;
}
// Distant lightning at `now` ms for a sky of `strength` (0: none): 0-1, and its azimuth (radians) in LIGHTNING.az. A pure
// function of the time (the same flashes on every device); no allocation. Callers pass 0 with reduced motion.
export const LIGHTNING = { k: 0, az: 0 };
const boltHash = (n) => { let h = Math.imul(n | 0, 0x9e3779b1) ^ 0x85ebca6b; h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return (h ^ (h >>> 15)) >>> 0; };
export function outdoorLightning(now, strength) {
  LIGHTNING.k = 0; if (!(strength > 0) || !Number.isFinite(now)) return 0; const L = OUTDOOR.lightning, slot = Math.floor(now / L.slot), h = boltHash(slot);
  if ((h & 1023) / 1024 >= L.chance) return 0; const t = now - slot * L.slot - ((h >>> 10) & 1023) / 1024 * L.slot * .6; if (t < 0) return 0;
  const gap = L.flicker[0], second = L.flicker[1], decay = L.flicker[2], k = Math.exp(-t / decay) + (t >= gap ? second * Math.exp(-(t - gap) / decay) : 0);
  if (k < .003) return 0; LIGHTNING.az = ((h >>> 20) & 1023) / 1024 * Math.PI * 2; LIGHTNING.k = Math.min(1, k) * Math.min(1, strength); return LIGHTNING.k;
}

// One texel a tile: RGB the tile's atlas colour; A its flags: bit 0 water, bit 1 an outcrop, bits 2-4 its height level
// (0-7), bits 5-7 its surface class. Pure (tests read it); the caller caches it per map and signature.
export function outdoorTerrainData(map, out = null) {
  const w = Math.max(1, Number(map?.width) || 32), tiles = map?.tiles || [], h = Math.max(1, Number(map?.height) || Math.floor(tiles.length / w));
  const data = out && out.length >= w * h * 4 ? out : new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) { const t = tiles[i], o = i * 4; const c = hex01(tileHex(map, drawnKind(t)));
    data[o] = Math.round(c[0] * 255); data[o + 1] = Math.round(c[1] * 255); data[o + 2] = Math.round(c[2] * 255);
    const lv = Math.max(0, Math.min(OUTDOOR.relief.levels, Math.round(Number(t?.elev) || 0)));
    data[o + 3] = (isWater(t) ? 1 : 0) | (outdoorOutcrop(t) ? 2 : 0) | (lv << 2) | (outdoorSurface(drawnKind(t)) << 5); }
  return { data, w, h };
}

// What the static scene depends on: which tiles block, their levels, and which trees stand. A pass over the tiles and objects.
export function outdoorSignature(map) {
  let a = 0, b = 0; const tiles = map?.tiles || [];
  for (let i = 0; i < tiles.length; i++) { const t = tiles[i]; if (t?.blocked) a = (a + Math.imul(i + 1, 2654435761)) | 0; if (t?.elev) a = (a + Math.imul(i + 7, 40503) * ((t.elev * 4 | 0) + (t.slope ? 1 : 0))) | 0; }
  const objs = map?.objects || []; for (let i = 0; i < objs.length; i++) if (outdoorTreeObject(objs[i])) b = (b + Math.imul(Math.round(objs[i].x * 16) + 1, 40503) + Math.imul(Math.round(objs[i].y * 16) + 1, 9973)) | 0;
  return tiles.length * 4294967296 + ((a ^ Math.imul(b, 0x9e3779b1)) >>> 0); // a number: nothing allocated per frame
}

// ---------------------------------------------------------------------------------------------- the solids
// Vertices: x, y, z, normal x, y, z, r, g, b, material (OUTDOOR_FLOATS each), flat-shaded triangles.
export const OUTDOOR_FLOATS = 10;
const CTR = [0, 0, 0]; // the centre of the solid being built
const centre = (x, y, z) => { CTR[0] = x; CTR[1] = y; CTR[2] = z; };
function pushTri(V, n, a, b, c, col, mat) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  // facing out of the solid: away from its centre (the solids are convex; nothing is culled by winding)
  if (nx * ((a[0] + b[0] + c[0]) / 3 - CTR[0]) + ny * ((a[1] + b[1] + c[1]) / 3 - CTR[1]) + nz * ((a[2] + b[2] + c[2]) / 3 - CTR[2]) < 0) { nx = -nx; ny = -ny; nz = -nz; }
  for (const p of [a, b, c]) { const o = n * OUTDOOR_FLOATS; V[o] = p[0]; V[o + 1] = p[1]; V[o + 2] = p[2]; V[o + 3] = nx; V[o + 4] = ny; V[o + 5] = nz; V[o + 6] = col[0]; V[o + 7] = col[1]; V[o + 8] = col[2]; V[o + 9] = mat; n++; }
  return n;
}
// a quad a b c d (counter-clockwise seen from outside)
const pushQuad = (V, n, a, b, c, d, col, mat) => pushTri(V, pushTri(V, n, a, b, c, col, mat), a, c, d, col, mat);
const outcropRule = (kind) => { for (const r of OUTDOOR.outcrops) if (r.test.test(kind)) return r; return OUTDOOR.outcrops[OUTDOOR.outcrops.length - 1]; };
export function outdoorOutcropHeight(t) { const r = outcropRule(String(t?.kind || "")); return r.h + r.jitter * outdoorHash(t?.x | 0, t?.y | 0, 7) + (r.perLevel || 0) * (Number(t?.elev) || 0) + (Number(t?.towerH) || 0); }

// The static solids of a section: outcrops and standing trees. Returns { data, verts, outcrops, trees }. Pure.
export function outdoorMesh(map, sky, relief = null) { // R: the section's relief (outdoorRelief): outcrops rise from their level, trees stand on theirs
  const w = Math.max(1, Number(map?.width) || 32), tiles = map?.tiles || [], h = Math.max(1, Number(map?.height) || Math.floor(tiles.length / w));
  const at = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? null : tiles[y * w + x];
  const heights = new Float32Array(w * h); let outcrops = 0;
  const TW = relief?.tower?.any ? relief.tower : null; // towering structures (OUTDOOR.towering): their walls stand to the structure's drawn height
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, t = tiles[i]; if (outdoorOutcrop(t) && outcrops < OUTDOOR.maxOutcrops) { heights[i] = (TW && TW.wall[i] > 0 ? TW.wall[i] : outdoorOutcropHeight(t)) + (relief ? Math.max(0, relief.top[i]) : 0); outcrops++; } }
  const trees = (map?.objects || []).filter(outdoorTreeObject).slice(0, OUTDOOR.maxTrees), Mn = OUTDOOR.towering.merlon;
  const towers = (map?.objects || []).filter((o) => o?.kind === "tallTower" && o.bounds && o.door).slice(0, 2); // tall towers: the door on the face (tall-towers.ts)
  const HW = map?.homeworld ? homeworldSolidVerts(map, relief, OUTDOOR.terrain.level) : 0; // version 35: the Machine Homeworld's forms and plants
  const keeps = towers.filter((o) => o.watchKeep && o.fire); // the watch-keep's fire on its crown (OUTDOOR.keepFire)
  for (const o of map?.objects || []) if (o?.kind === "greatBuilding" && o.lidFire?.bounds && keeps.length < 3) keeps.push({ bounds: o.lidFire.bounds, lidKeep: true }); // step 5 (watcher-eye.ts): and the Lidwardens' keep's, over its footprint
  const DR = greatTreeDressBound(map); // a great tree's crown, bark and roots (GREAT_TREE_DRESS)
  const LD = landDeckVertsBound(map); // LANDFORM_DECKS: the land decks' slabs, planks and rails
  const GLOW = groveLookOf(map) ? GROVE_PASSES.glowDecor : null; // a Grove Ascent's look pass: a lit head on each lantern post and glowcap (at most GLOW.max, 30 vertices each)
  const V = new Float32Array(((GLOW ? GLOW.max * 30 : 0) + outcrops * 72 + trees.length * 240 + (TW ? Mn.max * 30 : 0) + towers.length * 30 + keeps.length * 160 + HW + DR + LD) * OUTDOOR_FLOATS); let n = 0;
  const frost = sky?.frost || 0;
  // Rough outcrops (rock, rubble) are faceted mounds: each tile a ring of eight points round its peak, the points shared with
  // a rough neighbour at the heights both compute alike (so a run of rubble is one lumpy ridge, with no seams), the open
  // edges dropped to `rim` of the height with a short face to the ground. Masonry, ice and the rest stay upright blocks.
  const rough = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) if (heights[i] > 0) { const r = outcropRule(String(tiles[i].kind || "")); rough[i] = r.mat === 0 || r.mat === 6 ? 1 : 0; }
  const R = (x, y) => x >= 0 && y >= 0 && x < w && y < h && rough[y * w + x] === 1, Hh = (x, y) => heights[y * w + x], M = OUTDOOR.mound;
  const cornerZ = (cx, cy) => { let sum = 0, k = 0, open = false; for (const [dx, dy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) { if (R(cx + dx, cy + dy)) { sum += Hh(cx + dx, cy + dy); k++; } else open = true; }
    return (sum / Math.max(1, k)) * (open ? M.rim : M.inner) * (1 - M.jitter + 2 * M.jitter * outdoorHash(cx, cy, 21)); };
  const edgeZ = (ax, ay, bx, by, H) => R(bx, by) ? (H + Hh(bx, by)) * .5 * (1 - M.jitter + 2 * M.jitter * outdoorHash(ax + bx, ay + by, 23)) : H * M.rim * (1 - M.jitter + 2 * M.jitter * outdoorHash(ax + bx, ay + by, 29));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const H = heights[y * w + x]; if (!(H > 0)) continue; const t = tiles[y * w + x], r = outcropRule(String(t.kind || ""));
    const base = hex01(tileHex(map, t.kind)), shade = .9 + .2 * outdoorHash(x, y, 3), col = base.map((v) => Math.min(1, v * shade * (r.mat === 1 ? 1.25 : 1.15) + .03));
    const top = frost > 0 && r.mat === 0 ? col.map((v) => v + (.92 - v) * frost) : col;
    if (rough[y * w + x]) { centre(x + .5, y + .5, H * .35);
      const ring = [[x, y, cornerZ(x, y)], [x + .5, y, edgeZ(x, y, x, y - 1, H)], [x + 1, y, cornerZ(x + 1, y)], [x + 1, y + .5, edgeZ(x, y, x + 1, y, H)],
        [x + 1, y + 1, cornerZ(x + 1, y + 1)], [x + .5, y + 1, edgeZ(x, y, x, y + 1, H)], [x, y + 1, cornerZ(x, y + 1)], [x, y + .5, edgeZ(x, y, x - 1, y, H)]];
      const peak = [x + .5 + (outdoorHash(x, y, 31) - .5) * M.wander, y + .5 + (outdoorHash(x, y, 37) - .5) * M.wander, H];
      for (let i = 0; i < 8; i++) n = pushTri(V, n, ring[i], ring[(i + 1) % 8], peak, top, r.mat);
      const open = [!R(x, y - 1), !R(x + 1, y), !R(x, y + 1), !R(x - 1, y)]; // the faces down to the ground on open edges
      for (let e = 0; e < 4; e++) if (open[e]) { const a = ring[e * 2], b = ring[e * 2 + 1], c = ring[(e * 2 + 2) % 8];
        n = pushQuad(V, n, [a[0], a[1], 0], [b[0], b[1], 0], b, a, col, r.mat); n = pushQuad(V, n, [b[0], b[1], 0], [c[0], c[1], 0], c, b, col, r.mat); }
      continue; }
    const inset = r.inset || 0, k = (r.taper || 0) * .5 * (1 - 2 * inset), x0 = x + inset, x1 = x + 1 - inset, y0 = y + inset, y1 = y + 1 - inset;
    const tx0 = x0 + k, tx1 = x1 - k, ty0 = y0 + k, ty1 = y1 - k; centre(x + .5, y + .5, H * .5);
    // a side is drawn where the neighbour is lower (from the neighbour's top, or the ground), and always when tapered or inset
    const sideFrom = (nx, ny) => { if (inset > 0 || k > 0 || R(nx, ny)) return 0; const q = at(nx, ny) ? heights[ny * w + nx] : 0; return q > 0 ? q : 0; };
    let z0 = sideFrom(x, y - 1); if (z0 < H) n = pushQuad(V, n, [x1, y0, z0], [x0, y0, z0], [tx0, ty0, H], [tx1, ty0, H], col, r.mat); // north (y-)
    z0 = sideFrom(x, y + 1); if (z0 < H) n = pushQuad(V, n, [x0, y1, z0], [x1, y1, z0], [tx1, ty1, H], [tx0, ty1, H], col, r.mat); // south
    z0 = sideFrom(x - 1, y); if (z0 < H) n = pushQuad(V, n, [x0, y0, z0], [x0, y1, z0], [tx0, ty1, H], [tx0, ty0, H], col, r.mat); // west
    z0 = sideFrom(x + 1, y); if (z0 < H) n = pushQuad(V, n, [x1, y1, z0], [x1, y0, z0], [tx1, ty0, H], [tx1, ty1, H], col, r.mat); // east
    n = pushQuad(V, n, [tx0, ty0, H], [tx0, ty1, H], [tx1, ty1, H], [tx1, ty0, H], top, r.mat); }
  if (GLOW) { const LG = groveLookOf(map).glow; let lit = 0; // mat 9: lit from within (close-view-gl.ts PROP_FS), steady with reduced motion (u_time 0)
    const head = (x0, y0, x1, y1, z0, z1, col) => { centre((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const A = [x0, y0, z0], B = [x1, y0, z0], C = [x1, y1, z0], Dd = [x0, y1, z0], A1 = [x0, y0, z1], B1 = [x1, y0, z1], C1 = [x1, y1, z1], D1 = [x0, y1, z1];
      n = pushQuad(V, n, A, B, B1, A1, col, 9); n = pushQuad(V, n, B, C, C1, B1, col, 9); n = pushQuad(V, n, C, Dd, D1, C1, col, 9); n = pushQuad(V, n, Dd, A, A1, D1, col, 9); n = pushQuad(V, n, A1, B1, C1, D1, col, 9); };
    for (let i = 0; i < w * h && lit < GLOW.max; i++) { const t = tiles[i], H = heights[i]; if (!(H > 0) || !t) continue; const x = i % w, y = Math.floor(i / w);
      if (isGroveLamp(t.kind)) { const q = GLOW.lantern.w; head(x + .5 - q, y + .5 - q, x + .5 + q, y + .5 + q, H, H + GLOW.lantern.tall, LG.lantern); lit++; }
      else if (t.kind === "glowcap") { const q = GLOW.cap.r; head(x + .5 - q, y + .5 - q, x + .5 + q, y + .5 + q, H, H + .08, LG.cap); lit++; } } }
  // battlements (OUTDOOR.towering.merlon): along a towering top's open edges (a wall's top, or its roof's edge over a drop), a
  // merlon every `w + gap` along the world's own axis so a run reads unbroken across tiles; none toward the structure's own
  // lower ledges. Five faces each (never a bottom); at most `max`.
  let merlons = 0;
  if (TW) { const topOf = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return Infinity; /* the structure runs on into the next section */ const j = y * w + x; return heights[j] > 0 ? heights[j] : relief.top[j] > 0 ? relief.top[j] : 0; };
    const ours = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return false; const j = y * w + x; return TW.level[j] > 0 || TW.wall[j] > 0; };
    const P = Mn.w + Mn.gap;
    for (let pass = 0; pass < 2; pass++) for (let y = 0; y < h && merlons < Mn.max; y++) for (let x = 0; x < w && merlons < Mn.max; x++) { const i = y * w + x, t = tiles[i], wallTop = TW.wall[i] > 0 && heights[i] > 0, roof = TW.level[i] > 0 && !t?.blocked && !relief.ramp[i];
      if (pass === 0 ? !roof : !wallTop) continue; /* the roofs' edges first (where the Wayfarer stands), then the walls' tops */ const z = wallTop ? heights[i] : relief.top[i]; if (!(z > OUTDOOR.towering.face.minDrop)) continue;
      const col = hex01(tileHex(map, t.kind)).map((v) => Math.min(1, v * 1.2 + .03));
      for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { const X = x + dx, Y = y + dy, q = topOf(X, Y);
        if (q >= z - 1 || (!wallTop && ours(X, Y) && q > 0)) continue; // not an open edge, or onto its own ledge (a balcony, the stair, a climb)
        const along = dx === 0, a0 = along ? x : y; // the edge runs along x (north and south edges) or along y
        for (let c = Math.ceil(a0 / P - .5); merlons < Mn.max; c++) { const m = (c + .5) * P; if (m >= a0 + 1) break; /* a merlon belongs to the tile its middle is over */
          const e = dx > 0 || dy > 0 ? 1 - Mn.inset : Mn.inset, d = (dx > 0 || dy > 0 ? -1 : 1) * Mn.depth, u0 = m - Mn.w / 2, u1 = m + Mn.w / 2;
          const p = (u, v, zz) => along ? [u, y + v, zz] : [x + v, u, zz], v0 = e, v1 = e + d, z1 = z + Mn.h;
          centre(along ? m : x + (v0 + v1) / 2, along ? y + (v0 + v1) / 2 : m, z + Mn.h / 2);
          const A = p(u0, v0, z), B = p(u1, v0, z), C = p(u1, v1, z), D = p(u0, v1, z), A1 = p(u0, v0, z1), B1 = p(u1, v0, z1), C1 = p(u1, v1, z1), D1 = p(u0, v1, z1);
          n = pushQuad(V, n, A, B, B1, A1, col, 1); n = pushQuad(V, n, B, C, C1, B1, col, 1); n = pushQuad(V, n, C, D, D1, C1, col, 1); n = pushQuad(V, n, D, A, A1, D1, col, 1); n = pushQuad(V, n, A1, B1, C1, D1, col, 1); merlons++; } } } }
  // trees: a tapered trunk and a faceted crown, turned and sized a little by their place
  const crown = sky?.crown || [.2, .4, .2], bark = sky?.bark || [.33, .24, .16];
  for (const o of trees) { const t0 = n; treeSolid(o); if (relief) { const dz = outdoorSurfaceZ(relief, Number(o.x) + .5, Number(o.y) + .72); if (dz) for (let v = t0; v < n; v++) V[v * OUTDOOR_FLOATS + 2] += dz; } }
  function treeSolid(o) { const T = OUTDOOR.trees[o.vegetationForm], cx = Number(o.x) + .5, cy = Number(o.y) + .72, hs = outdoorHash(Math.round(o.x * 4), Math.round(o.y * 4), 11), sc = .85 + .35 * hs, rot = hs * 6.283;
    const tint = .85 + .3 * outdoorHash(Math.round(o.x * 4), Math.round(o.y * 4), 13), cc = crown.map((v, i) => Math.min(1, v * tint * (i === 1 ? 1.04 : 1))), fc = frost > 0 ? cc.map((v) => v + (.9 - v) * frost * .55) : cc;
    const ring = (r, z, sides, ph = 0) => { const out = []; for (let i = 0; i < sides; i++) { const a = rot + ph + i / sides * 6.283; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]); } return out; };
    const band = (A, B, col, mat) => { for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; n = pushQuad(V, n, A[i], A[j], B[j], B[i], col, mat); } };
    const capTop = (A, apex, col, mat) => { for (let i = 0; i < A.length; i++) n = pushTri(V, n, A[i], A[(i + 1) % A.length], apex, col, mat); };
    const capBot = (A, apex, col, mat) => { for (let i = 0; i < A.length; i++) n = pushTri(V, n, A[(i + 1) % A.length], A[i], apex, col, mat); };
    centre(cx, cy, T.trunk * sc * .5); if (T.trunk > 0) band(ring(T.trunkR * sc * 1.3, 0, 5), ring(T.trunkR * sc * .8, (T.trunk + T.lift * .5) * sc, 5), bark, 5);
    const r = T.r * sc, z = T.lift * sc, H = T.h * sc;
    // version 2 (2026-11-11): the crown is shaded within itself (OUTDOOR.treeShade: its underside and lower faces darker,
    // its top catching the light) and a round crown carries a second, smaller lobe to one side, so no two read as the same ball
    const Sh = OUTDOOR.treeShade, dk = cc.map((v) => v * Sh.under), lo = cc.map((v) => v * Sh.low), hi = fc.map((v) => Math.min(1, v * Sh.top));
    if (T.crown === 0) { // a spindle: three stacked cones, each overhanging the next, and a slim tip
      for (let k = 0; k < 3; k++) { const z0 = z + k * H * .3, r0 = r * (1 - k * .26), A = ring(r0, z0, 7, k * .4); centre(cx, cy, z0 + H * .12); capBot(A, [cx, cy, z0 + H * .04], dk, 4); capTop(A, [cx, cy, z0 + H * (k === 2 ? .5 : .42)], k === 2 ? hi : k === 1 ? cc : lo, 4); }
      { const z0 = z + H * .82, A = ring(r * .2, z0, 5, 1.1); centre(cx, cy, z0 + H * .1); capTop(A, [cx, cy, z0 + H * .3], hi, 4); }
    } else { // a round crown: rings of a faceted ellipsoid
      const rings = 4, sides = 7, layers = []; for (let k = 1; k < rings; k++) { const a = k / rings * Math.PI, wob = 1 + .12 * (outdoorHash(k, Math.round(o.x * 4), Math.round(o.y * 4)) - .5); layers.push(ring(r * Math.sin(a) * wob, z + H * .5 * (1 - Math.cos(a)), sides, k * .45)); }
      centre(cx, cy, z + H * .5); capBot(layers[0], [cx, cy, z], dk, 4); for (let k = 0; k < layers.length - 1; k++) band(layers[k], layers[k + 1], k === layers.length - 2 ? hi : k === 0 ? lo : cc, 4); capTop(layers[layers.length - 1], [cx, cy, z + H], hi, 4);
      { const la = rot + 2.1, lr = r * Sh.lobe, lx = cx + Math.cos(la) * r * .62, ly = cy + Math.sin(la) * r * .62, lz = z + H * .38; // the lobe
        const lring = (rr, zz, ph) => { const out = []; for (let i = 0; i < 5; i++) { const a = rot + ph + i / 5 * 6.283; out.push([lx + Math.cos(a) * rr, ly + Math.sin(a) * rr, zz]); } return out; };
        const A = lring(lr * .9, lz, 0), B = lring(lr * .75, lz + lr * 1.1, .6); centre(lx, ly, lz + lr * .6); capBot(A, [lx, ly, lz - lr * .45], dk, 4); band(A, B, cc, 4); capTop(B, [lx, ly, lz + lr * 1.55], hi, 4); } }
  }
  // Tall towers: the door on the tower's face, at the foot or over the ledge the floating steps reach (its sill on that ledge's
  // drawn height): a stone frame, the dark door and a lintel, a hair proud of the face (OUTDOOR.towerDoor).
  for (const o of towers) { const D = OUTDOOR.towerDoor, b = o.bounds, south = o.door.side !== "north", fy = south ? b.y + b.h + D.proud : b.y - D.proud, oy = south ? b.y + b.h : b.y - 1, dx = Number(o.door.x);
    const base = relief ? outdoorSurfaceZ(relief, dx + .5, oy + .5) : 0, x0 = dx + .5 - D.width / 2, x1 = dx + .5 + D.width / 2, cy = south ? fy - 1 : fy + 1;
    centre(dx + .5, cy, base + D.height / 2);
    const face = (a0, a1, z0, z1, y, col) => { n = pushQuad(V, n, [a0, y, z0], [a1, y, z0], [a1, y, z1], [a0, y, z1], col, 1); };
    face(x0 - D.frame, x1 + D.frame, base, base + D.height + D.frame, fy, D.stone);
    face(x0, x1, base, base + D.height, fy + (south ? D.proud : -D.proud), D.wood);
    face(x0 - D.frame * 1.6, x1 + D.frame * 1.6, base + D.height, base + D.height + D.frame * 1.3, fy + (south ? 2 * D.proud : -2 * D.proud), D.trim); }
  // the watch-keep's fire: on the crown's drawn top (the highest of its footprint's columns), a brazier and its tongues of fire
  for (const o of keeps) { const K = OUTDOOR.keepFire, b = o.bounds, cx = b.x + b.w / 2, cy = b.y + b.h / 2; let top = 0;
    for (let y = b.y; y < b.y + b.h; y++) for (let x = b.x; x < b.x + b.w; x++) if (x >= 0 && y >= 0 && x < w && y < h) top = Math.max(top, heights[y * w + x], o.lidKeep ? (Number(tiles[y * w + x]?.elev) || 0) * (TW?.level?.[y * w + x] > 0 ? TW.level[y * w + x] : outdoorLevelHeight(tiles[y * w + x])) : 0); // the Lidwardens' keep: its crown is a roof stood on (its tiles' own drawn height)
    if (!(top > 0)) continue;
    const ring = (r, z, k = 8, ph = 0) => { const out = []; for (let i = 0; i < k; i++) { const a = ph + i / k * 6.283; out.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r, z]); } return out; };
    const band = (A, B, col, mat) => { for (let i = 0; i < A.length; i++) { const j = (i + 1) % A.length; n = pushQuad(V, n, A[i], A[j], B[j], B[i], col, mat); } };
    const z0 = top + K.legs, z1 = z0 + K.depth; centre(cx, cy, z0);
    for (let i = 0; i < 4; i++) { const a = .785 + i * 1.571, lx = cx + Math.cos(a) * K.bowl * .7, ly = cy + Math.sin(a) * K.bowl * .7; n = pushQuad(V, n, [lx - .03, ly, top], [lx + .03, ly, top], [lx + .03, ly, z0], [lx - .03, ly, z0], K.iron, 8); }
    const foot = ring(K.bowl * .55, z0), lip = ring(K.rim, z1), coals = ring(K.rim * .9, z1 - .02);
    band(foot, lip, K.iron, 8); for (let i = 0; i < 8; i++) n = pushTri(V, n, coals[i], coals[(i + 1) % 8], [cx, cy, z1 - .01], K.ember, 9);
    centre(cx, cy, z1 + K.height * .5);
    for (let i = 0; i < K.tongues; i++) { const a = i / K.tongues * 6.283 + outdoorHash(b.x, b.y, 41 + i), r = K.rim * (.25 + .5 * outdoorHash(b.x, b.y, 51 + i)), tx = cx + Math.cos(a) * r, ty = cy + Math.sin(a) * r;
      const hh = K.height * (.45 + .55 * (1 - r / K.rim)) * (.8 + .4 * outdoorHash(b.x, b.y, 61 + i)), wd = .07 + .05 * outdoorHash(b.x, b.y, 71 + i), col = i % 3 === 0 ? K.core : K.flame;
      n = pushTri(V, n, [tx - wd, ty, z1], [tx + wd, ty, z1], [tx, ty, z1 + hh], col, 9); n = pushTri(V, n, [tx, ty - wd, z1], [tx, ty + wd, z1], [tx, ty, z1 + hh], col, 9); } }
  if (HW) n = homeworldSolids(V, n, map, relief, OUTDOOR.terrain.level);
  if (LD) n = landDeckSolids(V, n, map, LD);
  const d0 = n; if (DR) n = greatTreeDress(V, n, map, relief, DR);
  return { data: V.subarray(0, n * OUTDOOR_FLOATS), verts: n, outcrops, trees: trees.length, merlons, dressing: n - d0 };
}

// ---------------------------------------------------------------------------------------------- a great tree's crown
// The top of a giant tree (Tim, 2026-12-23, in Close View on the crown of the tree the Rite of Ascendancy raised: "the top of the
// tree just looks like a pillar sticking out of the ground, a long dirt spire. There are no tree motifs, no expansive platform,
// no jungle canopy"; "I understand the blocky shape is pretty much required"). Drawing only, for every great tree of every
// version: the walkable tiles, their heights and the steps between them are the generator's, untouched. Per tree:
// - bark: ridges standing proud of the trunk's four faces from the roots to just under the crown, and a few burls;
// - roots: buttresses flaring from the trunk's foot over the ground round it (low: nothing walks into them);
// - the canopy: tiers of leaf masses round the crown, the first a collar just under the deck's edge (so the trunk's top
//   disappears into leaves instead of ending as a square), each lower tier wider and sparser, leaves hanging from them, fruit;
//   a mass is left out wherever a walkable tile of the tree lies within its height or `headroom` under it, so nothing stands in
//   the climb or hangs into its air;
// - knotted boughs arcing out from the crown's corners over the drop, each ending in leaves; moss and leaf litter on the deck;
//   a nest on a free corner of the crown; beads of glowing sap on the bark under the crown;
// - leaves under the tips of the branches (`leaves` tiles), hanging below the deck, never on it.
// Quality tiers thin it (`tiers`: the lower canopy, the fruit and the hanging leaves go first). Built once a section with the
// solids (outdoorMesh); bounded by `maxVerts` a tree and `maxTrees` trees; nothing per frame.
export const GREAT_TREE_DRESS = f({
  version: 1, maxTrees: 6, maxVerts: f({ low: 4200, balanced: 7600, full: 9800 }),
  air: true, // the tree's tiles count as a towering top (OUTDOOR.towering: the haze far below, and the cloud deck on the balanced and full tiers)
  tiers: f({ low: f({ rings: 1, hang: .4, fruit: 0, tips: .5, moss: .5, ridges: .6 }), balanced: f({ rings: 2, hang: .7, fruit: .6, tips: 1, moss: 1, ridges: 1 }), full: f({ rings: 3, hang: 1, fruit: 1, tips: 1, moss: 1, ridges: 1 }) }),
  // the canopy's rings round the crown: out (tiles past the trunk's edge), drop (the mass's top under the deck), radius, height,
  // spacing along the ring, and the share of places kept
  rings: f([f({ out: .5, drop: .04, r: .6, h: 1.3, every: .62, keep: 1 }), f({ out: 1.25, drop: 1.0, r: .72, h: 1.5, every: .95, keep: .8 }), f({ out: 2.05, drop: 2.5, r: .68, h: 1.4, every: 1.15, keep: .6 })]),
  headroom: 2.0, // tiles kept clear over a walkable tile
  hang: f({ every: 2, len: f([1.2, 3.4]), w: .07 }), // leaves hanging from a mass: one in `every`, this long, this wide
  fruit: f({ every: 3, r: .09, colors: f([f([.86, .34, .2]), f([.95, .7, .22]), f([.62, .28, .62])]) }),
  ridges: f({ every: .45, w: .07, proud: .05, burls: 4, shell: .025 }), // shell: the bark laid over the trunk's faces, this proud of them
  roots: f({ per: 2, reach: f([.8, 1.4]), h: .7, w: .2 }),
  boughs: f({ count: f([2, 4]), reach: 1.6, rise: .9, r: .13 }),
  moss: f({ color: f([.22, .4, .15]), litter: f([.3, .33, .14]), r: f([.18, .4]), lift: .02 }),
  nest: f({ chance: .75, r: .3, h: .13, twig: f([.42, .31, .18]), egg: f([.78, .84, .76]) }),
  sap: f({ count: 4, color: f([1, .66, .18]) }),
  tips: f({ r: .5, h: .75, drop: .35 }),
  // the limbs (Tim, 2026-12-23: "why are there all these horizontal slats connecting the branches? Why can't the branches just extend
  // outward, and be walkways and pathways that wind and twist and go up?"): each run of limb tiles, in order, swept as one branch
  // along a curve through the tiles' middles: `seg` pieces a tile by tier, its walkable top `hw` each side of the line at the
  // game's own footing height (outdoorSurfaceZ: the tile's TREE_WALK corners), a rounded bark body `depth` deep under it, thinning
  // toward a free tip; a collar of bark where it meets the trunk. `maxVerts` a section, by tier.
  // the canopy layer (trees.ts TREES_V23): each deck cell a slab of leaf and bark `slab` thick, its top at the deck's level (the
  // footing: outdoorRoofZ), faces where it ends or steps, and leaf masses hanging under its open edges (one in `fringe` edges by tier)
  layer: f({ slab: .45, fringe: f({ low: 3, balanced: 2, full: 1 }), r: .62, h: 1.2, underFoot: 2.2, minHang: .35, rim: f({ out: f([.1, .14, .05]), drop: f([.06, .22]) }), /* rim: a deck's edge over open air rolls out `out` and down `drop` (tiles) before it tucks under (TREES_V27's round; every layer) */ /* underFoot: an upper floor's hanging leaves keep `headroom` over a floor below within this many tiles (shorter, else none under minHang) */ maxVerts: f({ low: 18000, balanced: 26000, full: 38000 }),
    // a limb of the network (trees.ts TREES_V24): its bough `hw` each side of the path and `depth` deep under a bark `lip`, round in
    // `ring` (across, down) by tier; leaf tufts under a share of its open sides, a worn way `worn` wide along its top, moss hanging
    limb: f({ hw: .5, worn: .2, depth: .66, lip: .1, taper: .55, tipNarrow: .3, root: 1.2, pad: .62, seg: f({ low: 1, balanced: 2, full: 3 }),
      body: f({ low: f([f([.62, -.85]), f([-.62, -.85])]), balanced: f([f([1, -.3]), f([.45, -.95]), f([-.45, -.95]), f([-1, -.3])]), full: f([f([1, -.18]), f([.82, -.55]), f([.36, -.9]), f([-.36, -.9]), f([-.82, -.55]), f([-1, -.18])]) }),
      tufts: f({ low: .12, balanced: .22, full: .3 }), hang: f({ every: 3, len: f([.8, 2.2]) }), knot: f({ r: .5, h: .7 }), collar: f({ r: .56, h: .62 }),
      // a vista or landing: a superellipse (`power`) `scale` times its square (so it covers the corners), woven to `inner`, a bark bowl
      // `depth` deep under a `lip`, flat leaves round its rim and a leaf mass under one rim point in `leafEvery`
      // an upper floor's supports (TREES_V25): `count` boughs by tier, `r` thick, from under the floor down `drop` below the floor under it and
      // `fall` more to the trunk
      platform: f({ power: 6, scale: 1.13, inner: .55, lip: .14, depth: .8, points: f({ low: 12, balanced: 16, full: 24 }), leafEvery: f({ low: 4, balanced: 3, full: 2 }), flatEvery: f({ low: 2, balanced: 1, full: 1 }) }) }),
    support: f({ count: f({ low: 3, balanced: 6, full: 9 }), r: .2, gap: 3, drop: 1.2, fall: 1.5 }), // gap: trees.ts TREES_V25.tiers.gap
    // an upper floor's top (shares of moss, bark and litter, the rest leaf), the flat leaves overhanging each open edge (`rag` by tier), the odd nest
    floor: f({ moss: .3, bark: .2, litter: .2, tops: f({ moss: f([.24, .38, .16]), litter: f([.36, .3, .17]) }), rag: f({ low: 1, balanced: 2, full: 3 }), nest: .04 }) }),
  // a grove (trees.ts TREES_V26), its trees, limbs and one canopy layer drawn within `maxVerts` by tier (the layer's walked tops and boughs first, whole; the trees after, the climbed one first): a companion tree dressed within `share` of a tree's own, and the deck edges' leaf masses `fringe` fewer in turn
  grove: f({ maxVerts: f({ low: 30000, balanced: 44000, full: 58000 }), share: .5, fringe: 2 }),
  // the canopy's features (trees.ts TREES_V27): their colours and sizes
  feature: f({ bark: f([.33, .22, .13]), barkHi: f([.5, .35, .2]), gold: f([.85, .68, .3]), water: f([.28, .52, .68]), stone: f([.55, .53, .47]), moss: f([.27, .42, .2]), pennant: f([.76, .34, .25]),
    cache: 1.6, nest: f({ r: .48, h: .26 }), pool: f({ r: .62 }), shrine: f({ h: .85 }), lookout: f({ h: 2.2 }), vine: f({ strands: 3, out: .55, w: .035, leaves: 7, color: f([.22, .42, .17]), leaf: f([.3, .52, .22]) }) }),
  limbs: f({ seg: f({ low: 2, balanced: 3, full: 4 }), hw: .5, depth: f([.72, .36]), maxVerts: f({ low: 9000, balanced: 13000, full: 17000 }), collar: f({ r: .6, h: .9 }) }),
  // great trees, round 6 (the polish; visual only, every tree): a deck cell's walked top as a fan round a middle raised `rise` (its
  // corners stay at the footing, so neighbours meet and the walk stays on it), mottled by a colour field over its corners (moss,
  // `patch` lighter or darker); bark ridges (`roots`: a share of cells by tier, `h` proud, `w` wide, `len` long) running out from the
  // nearest trunk; and flat leaves over the rim (`spray`: one open edge in `every` by tier, `leaves` of radius `r` lying `out` past it)
  // breaking a deck's straight edge from above. Leaf masses and hanging leaves are `sway` material (close-view-gl.ts PROP_VS: a gentle
  // sway from uniform time alone; still with reduced motion); `shade`: the dapple and the shade under a deck (close-view-gl.ts); `deep`:
  // the haze far below a great tree's top drawn toward this blue-green (`deepMix` of it).
  polish: f({ pillow: f({ low: 0, balanced: 1, full: 1 }), rise: f([-.012, .04]), patch: f([.86, 1.14]), moss: f([.2, .36, .13]),
    roots: f({ share: f({ low: 0, balanced: .08, full: .14 }), h: .045, w: .07, len: .3, tone: .3 }), // tone: the share of the deck's green in a ridge's bark
    spray: f({ every: f({ low: 0, balanced: 3, full: 2 }), leaves: 2, out: f([.04, .14]), r: f([.2, .3]), green: .75 }), // green: the share of the deck's own green in its leaves (the rest the tree's leaf)
    sway: f({ mat: 10, amp: .045, freq: .55, speed: f([1.25, 1.05]) }), shade: f({ dapple: .2, under: .34, scale: 1.6, drift: .05 }), deep: f([.26, .36, .38]), deepMix: .5 }),
});
const DRESS = { quality: "balanced" }; // the tier the dressing is built at (close-view.ts sets it from the presentation's tier)
export function outdoorTreeDressQuality(q) { const v = GREAT_TREE_DRESS.tiers[q] ? q : "balanced"; DRESS.quality = v; return v; }
const dressTrees = (map) => { const c = map?.canopy; if (!c || !(Number(c.top) > 0)) return []; const list0 = Array.isArray(c.trees) && c.trees.length ? c.trees : [c], list = list0.some((t) => t?.grove) ? [...list0.filter((t) => !t?.grove), ...list0.filter((t) => t?.grove)] : list0; return list.filter((t) => t && Number(t.size) > 0 && Number(t.top) > 0).slice(0, GREAT_TREE_DRESS.maxTrees); }; // a grove's companions (trees.ts TREES_V26) after the climbed tree, so the budget dresses it first
const isGrove = (map) => Array.isArray(map?.canopy?.trees) && map.canopy.trees.some((t) => t?.grove);
// The most vertices the section's great trees may take (0: none).
export function greatTreeDressBound(map) { const n = dressTrees(map).length, Q = DRESS.quality, all = n ? n * GREAT_TREE_DRESS.maxVerts[Q] + GREAT_TREE_DRESS.limbs.maxVerts[Q] + (Array.isArray(map.canopyDecks) && map.canopyDecks.length ? GREAT_TREE_DRESS.layer.maxVerts[Q] : 0) : 0; return isGrove(map) ? Math.min(all, GREAT_TREE_DRESS.grove.maxVerts[Q]) : all; } // a grove (TREES_V26) is budgeted as a whole
// The canopy layer's cells by tile index: their level (NaN: none). Pure; one pass over the decks.
export function canopyLayerLevels(map, tier = 0) { const w = Math.max(1, Number(map?.width) || 32), n = (map?.tiles || []).length, lv = new Float32Array(n).fill(NaN); // tier: TREES_V25's upper floors (a deck's `tier`; 0 the crown deck and its network)
  for (const d of Array.isArray(map?.canopyDecks) ? map.canopyDecks : []) if ((Number(d?.tier) || 0) === tier) for (const i of d?.cells || []) if (Number.isInteger(i) && i >= 0 && i < n && Number.isFinite(Number(d.level))) lv[i] = Number(d.level); return lv; }
// The number of tiers a section's canopy layer has (1: the crown deck's alone).
export const canopyTierCount = (map) => (Array.isArray(map?.canopyDecks) ? map.canopyDecks : []).reduce((k, d) => Math.max(k, (Number(d?.tier) || 0) + 1), 0);
// The limb cells of a canopy layer's network (trees.ts TREES_V24: map.canopyPaths of kind limb, fork, loop and rejoin, their first
// cell the one they leave from unless the run goes on after a break (`cont`), a loop's last the one it joins): tile index -> { a, b }, the directions the path leaves the cell by
// (null at an end). Only cells still in the layer (`layer`: canopyLayerLevels). Pure; one pass over the paths.
export const CANOPY_LIMB_KINDS = Object.freeze(["limb", "fork", "loop", "rejoin", "stair", "bridge"]); // stair: TREES_V25's way up to a tier; bridge: TREES_V26's bough between a grove's crowns (its first and last cells the decks it joins, as a loop's)
export function canopyLimbCells(map, layer = canopyLayerLevels(map), tier = 0) { const w = Math.max(1, Number(map?.width) || 32), out = new Map();
  for (const p of Array.isArray(map?.canopyPaths) ? map.canopyPaths : []) { if (!CANOPY_LIMB_KINDS.includes(p?.kind) || !Array.isArray(p.cells) || (Number(p.tier) || 0) !== tier) continue; const C = p.cells, last = p.kind === "loop" || p.kind === "bridge" ? C.length - 2 : C.length - 1;
    const dir = (i, j) => { if (!Number.isInteger(j)) return null; const dx = j % w - i % w, dy = Math.floor(j / w) - Math.floor(i / w); return Math.abs(dx) + Math.abs(dy) === 1 ? [dx, dy] : null; };
    for (let k = p.cont ? 0 : 1; k <= last; k++) { const i = C[k]; if (!Number.isInteger(i) || !Number.isFinite(layer[i]) || out.has(i)) continue; out.set(i, { a: dir(i, C[k - 1]), b: dir(i, C[k + 1]) }); } }
  return out; }
// The network's surface (TREES_V24), once a section (kept by map.canopyPaths): its vistas and landings as flat platforms
// (`platforms`, `platformCells`), each limb cell's run of its own path (`limbs`: cell -> its path's index), the corners of each limb
// cell's walked top in levels (`corners`, four a cell, NaN elsewhere: where a run meets a deck, a platform or wood within a level the
// corner is that level, so the ramp lands on it; else the mean of the cell and the run's cells sharing the corner, so each one-level
// step is a smooth ramp over the two cells), and the runs to sweep (`runs`: points through the cells' middles from the edge it comes in
// by to the edge it leaves by, with free ends, knots and turns). outdoorRoofZ stands the feet on the same corners. Pure.
const LIMB_SURFACES = new WeakMap();
export function canopyLimbSurface(map, tier = 0) { // tier: TREES_V25's floors, each its own surface (a run's foot on the tier below pins it there)
  const P0 = Array.isArray(map?.canopyPaths) ? map.canopyPaths : null, key = P0 || map; let all = LIMB_SURFACES.get(key); if (!all || all.decks !== map?.canopyDecks) { all = { decks: map?.canopyDecks, by: [] }; LIMB_SURFACES.set(key, all); } let out = all.by[tier]; if (out) return out;
  const P = P0 ? P0.map((p) => (Number(p?.tier) || 0) === tier ? p : null) : null; // the paths of this tier, at their own indexes
  const w = Math.max(1, Number(map?.width) || 32), tiles = map?.tiles || [], h = Math.max(1, Math.floor(tiles.length / w)), layer = canopyLayerLevels(map, tier), K4 = [[0, 0], [1, 0], [1, 1], [0, 1]], nT = canopyTierCount(map), others = [];
  for (let t = 0; t < nT; t++) if (t !== tier) others.push(canopyLayerLevels(map, t));
  const platforms = [], platformCells = new Set(), limbs = new Map(), corners = new Float32Array(w * h * 4).fill(NaN), runs = [];
  out = { decks: map?.canopyDecks, platforms, platformCells, limbs, corners, runs }; all.by[tier] = out; if (!P) return out;
  for (const p of P) { if (!p || (p.kind !== "vista" && p.kind !== "landing")) continue; const C = (p.cells || []).filter((i) => Number.isFinite(layer[i])); if (C.length < 2) continue; const L = layer[C[0]];
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const i of C) { x0 = Math.min(x0, i % w); y0 = Math.min(y0, Math.floor(i / w)); x1 = Math.max(x1, i % w + 1); y1 = Math.max(y1, Math.floor(i / w) + 1); }
    let whole = true; for (let y = y0; y < y1 && whole; y++) for (let x = x0; x < x1; x++) if (layer[y * w + x] !== L || platformCells.has(y * w + x)) { whole = false; break; }
    if (!whole) continue; platforms.push({ x0, y0, x1, y1, level: L }); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) platformCells.add(y * w + x); }
  P.forEach((p, k) => { if (!CANOPY_LIMB_KINDS.includes(p?.kind) || !Array.isArray(p.cells)) return; const C = p.cells, last = p.kind === "loop" || p.kind === "bridge" ? C.length - 2 : C.length - 1;
    for (let q = p.cont ? 0 : 1; q <= last; q++) { const i = C[q]; if (Number.isInteger(i) && Number.isFinite(layer[i]) && !platformCells.has(i) && !limbs.has(i)) limbs.set(i, k); } });
  const adj = (a, b) => Number.isInteger(a) && Number.isInteger(b) && Math.abs(a % w - b % w) + Math.abs(Math.floor(a / w) - Math.floor(b / w)) === 1;
  const nbr = new Map(); for (const i of limbs.keys()) nbr.set(i, new Set());
  P.forEach((p) => { if (!CANOPY_LIMB_KINDS.includes(p?.kind)) return; const C = p.cells || []; for (let q = 0; q + 1 < C.length; q++) { const a = C[q], b = C[q + 1]; if (!adj(a, b)) continue; if (nbr.has(a)) nbr.get(a).add(b); if (nbr.has(b)) nbr.get(b).add(a); } if (p.kind === "rejoin" && Number.isInteger(p.to) && nbr.has(C[C.length - 1]) && adj(C[C.length - 1], p.to)) nbr.get(C[C.length - 1]).add(p.to); });
  const levelOf = (j, ref = NaN) => { if (Number.isFinite(layer[j])) return layer[j]; for (const o of others) if (Number.isFinite(o[j]) && !(Math.abs(o[j] - ref) > 1)) return o[j]; return tiles[j]?.canopy && tiles[j].kind !== "canopyTrunk" ? Number(tiles[j].elev) || 0 : NaN; }; // another tier's cell within a level: a stair's foot
  // a corner is shared by the run's cells that meet there (linked as path neighbours): all of them take one value, so the walk is
  // continuous; pinned to a deck, platform or wood a group's cell walks onto there, else their levels' mean
  const shares = (i, j, cx, cy) => { const dx = j % w - i % w, dy = Math.floor(j / w) - Math.floor(i / w); return (dx === 1 && cx === 1) || (dx === -1 && cx === 0) || (dy === 1 && cy === 1) || (dy === -1 && cy === 0); };
  for (const [i] of nbr) { const x = i % w, y = Math.floor(i / w);
    K4.forEach(([cx, cy], k) => { if (corners[i * 4 + k] === corners[i * 4 + k]) return; const vx = x + cx, vy = y + cy, at = (c) => { const X = c % w, Y = Math.floor(c / w); return [vx - X, vy - Y]; };
      const group = [i]; for (let g = 0; g < group.length; g++) for (const j of nbr.get(group[g])) { if (!limbs.has(j) || group.includes(j)) continue; const [ax, ay] = at(j); if (ax >= 0 && ax <= 1 && ay >= 0 && ay <= 1) group.push(j); }
      let pin = 0, pn = 0, sum = 0; for (const c of group) { sum += layer[c]; const [ax, ay] = at(c); for (const j of nbr.get(c)) { if (limbs.has(j) || !shares(c, j, ax, ay)) continue; const Lj = levelOf(j, layer[c]); if (Number.isFinite(Lj) && Math.abs(Lj - layer[c]) <= 1) { pin += Lj; pn++; } } }
      const v = pn ? pin / pn : sum / group.length; for (const c of group) { const [ax, ay] = at(c); corners[c * 4 + K4.findIndex(([qx, qy]) => qx === ax && qy === ay)] = v; } }); }
  // the runs: each path's own cells in order, broken where it leaves them; ends free where nothing walks on
  P.forEach((p, k) => { if (!CANOPY_LIMB_KINDS.includes(p?.kind) || !Array.isArray(p.cells)) return; const C = p.cells; let run = null;
    const close = (q) => { if (!run) return; const nx = C[q], last = run.cells[run.cells.length - 1], c = [last % w + .5, Math.floor(last / w) + .5, last];
      if (adj(last, nx) && Number.isFinite(levelOf(nx, layer[last]))) { run.pts.push([(c[0] + nx % w + .5) / 2, (c[1] + Math.floor(nx / w) + .5) / 2, last]); if (!limbs.has(nx)) run.knots.push([(c[0] + nx % w + .5) / 2, (c[1] + Math.floor(nx / w) + .5) / 2, (corners[last * 4] + corners[last * 4 + 2]) / 2 * OUTDOOR.terrain.canopyLevel, GREAT_TREE_DRESS.layer.limb.collar.r, GREAT_TREE_DRESS.layer.limb.collar.h]); }
      else { const pp = run.pts[run.pts.length - 2]; if (pp) { const dx = c[0] - pp[0], dy = c[1] - pp[1], l = Math.hypot(dx, dy) || 1; run.pts.push([c[0] + dx / l * .5, c[1] + dy / l * .5, last]); } run.freeEnd = true; } // a free tip: on to the cell's far edge
      runs.push(run); run = null; };
    for (let q = 0; q < C.length; q++) { const i = C[q]; if (limbs.get(i) !== k) { close(q); continue; }
      if (!run) { run = { cells: [], pts: [], knots: [], turns: [], freeStart: false, freeEnd: false, root: false }; const pv = C[q - 1], cx = i % w + .5, cy = Math.floor(i / w) + .5;
        if (adj(pv, i) && Number.isFinite(levelOf(pv, layer[i]))) { run.pts.push([(cx + pv % w + .5) / 2, (cy + Math.floor(pv / w) + .5) / 2, i]); if (!limbs.has(pv)) { run.root = true; run.knots.push([(cx + pv % w + .5) / 2, (cy + Math.floor(pv / w) + .5) / 2, Math.max(corners[i * 4], corners[i * 4 + 3]) * OUTDOOR.terrain.canopyLevel, GREAT_TREE_DRESS.layer.limb.collar.r, GREAT_TREE_DRESS.layer.limb.collar.h]); } }
        else { const nx = C[q + 1]; run.freeStart = true; if (adj(i, nx)) run.pts.push([cx - (nx % w - i % w) * .5, cy - (Math.floor(nx / w) - Math.floor(i / w)) * .5, i]); } }
      run.cells.push(i); run.pts.push([i % w + .5, Math.floor(i / w) + .5, i]);
      const a = C[q - 1], b = C[q + 1]; if (adj(a, i) && adj(i, b) && (a % w - i % w) !== (i % w - b % w)) run.turns.push(i); }
    close(C.length); });
  // a knuckle under each fork's node
  for (const p of P) if (p?.kind === "fork" && Number.isInteger(p.cells?.[0]) && limbs.has(p.cells[0])) { const i = p.cells[0]; const r0 = runs.find((r) => r.cells.includes(i)); if (r0) r0.knots.push([i % w + .5, Math.floor(i / w) + .5, (corners[i * 4] + corners[i * 4 + 2]) / 2 * OUTDOOR.terrain.canopyLevel, GREAT_TREE_DRESS.layer.limb.knot.r, GREAT_TREE_DRESS.layer.limb.knot.h]); }
  return out;
}
// The runs of a section's great-tree limbs, each the tiles in walking order (`tiles`: [x, y] a tile) and whether it ends on wood
// already in another run (`joinStart`, `joinEnd`: so the sweeps meet). Tiles join edge to edge within a level; a run goes on up the
// climb (a level up first, then straight on, then level, then down) until it meets nothing new. Every limb tile is in one run.
// Pure; a few hundred tiles at most.
export function greatTreeLimbPaths(map) {
  const w = Math.max(1, Number(map?.width) || 32), tiles = map?.tiles || [], h = Math.max(1, Math.floor(tiles.length / w)), out = [];
  const lim = (x, y) => x >= 0 && y >= 0 && x < w && y < h && outdoorLimbSwept(tiles[y * w + x]), lv = (x, y) => Number(tiles[y * w + x].elev) || 0;
  const linked = (ax, ay, bx, by) => lim(bx, by) && Math.abs(lv(ax, ay) - lv(bx, by)) <= 1, N = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const all = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (lim(x, y)) all.push([x, y]);
  if (!all.length) return out;
  const deg = (x, y) => N.reduce((k, [dx, dy]) => k + (linked(x, y, x + dx, y + dy) ? 1 : 0), 0), seen = new Uint8Array(w * h);
  all.sort((a, b) => deg(...a) - deg(...b) || lv(...a) - lv(...b) || a[1] - b[1] || a[0] - b[0]);
  for (const s0 of all) { if (seen[s0[1] * w + s0[0]]) continue;
    const run = [s0]; seen[s0[1] * w + s0[0]] = 1; let px = 0, py = 0;
    for (;;) { const [x, y] = run[run.length - 1], e = lv(x, y); let best = null, bs = -1e9;
      for (const [dx, dy] of N) { const X = x + dx, Y = y + dy; if (!linked(x, y, X, Y) || seen[Y * w + X]) continue; const d = lv(X, Y) - e, sc = (d === 1 ? 4 : d === 0 ? 1 : 0) + (dx === px && dy === py ? 2 : 0); if (sc > bs) { bs = sc; best = [X, Y, dx, dy]; } }
      if (!best) break; run.push([best[0], best[1]]); seen[best[1] * w + best[0]] = 1; px = best[2]; py = best[3]; }
    const joinAt = (x, y, not) => { for (const [dx, dy] of N) { const X = x + dx, Y = y + dy; if (linked(x, y, X, Y) && seen[Y * w + X] && !(not && not[0] === X && not[1] === Y) && !run.some((q) => q[0] === X && q[1] === Y)) return [X, Y]; } return null; };
    const a = joinAt(...run[0], run[1]), b = joinAt(...run[run.length - 1], run[run.length - 2]);
    out.push({ tiles: [...(a ? [a] : []), ...run, ...(b ? [b] : [])], joinStart: !!a, joinEnd: !!b }); }
  return out;
}
function greatTreeDress(V, n0, map, relief, bound) {
  const D = GREAT_TREE_DRESS, Q = D.tiers[DRESS.quality], w = Math.max(1, Number(map.width) || 32), tiles = map.tiles || [], h = Math.max(1, Math.floor(tiles.length / w)), K = OUTDOOR.terrain.canopyLevel;
  const zOf = (x, y) => relief ? outdoorSurfaceZ(relief, x, y) : 0, tileAt = (x, y) => (x < 0 || y < 0 || x >= w || y >= h) ? null : tiles[y * w + x];
  const walkZ = (t, x, y) => relief ? outdoorSurfaceZ(relief, x + .5, y + .5) : (Number(t.elev) || 0) * K;
  // is the box (x0..x1, y0..y1) from z0 up to z1 clear of every walkable tile of the tree and its headroom? (skip: a tile it may sit on)
  const layers = Array.from({ length: Math.max(1, canopyTierCount(map)) }, (_, t) => canopyLayerLevels(map, t)); // TREES_V25: a level array a tier
  const clear = (x0, y0, x1, y1, z0, z1, skip = null) => { for (let y = Math.floor(y0); y <= Math.floor(y1); y++) for (let x = Math.floor(x0); x <= Math.floor(x1); x++) { const t = tileAt(x, y);
    if (x >= 0 && y >= 0 && x < w && y < h) for (const Lv of layers) if (Number.isFinite(Lv[y * w + x])) { const zl = Lv[y * w + x] * K; if (z1 > zl - D.layer.slab - .05 && z0 < zl + D.headroom) return false; } // the canopy layer's air and slab, every tier
    if (!t?.canopy || t.blocked || t === skip) continue; const zt = walkZ(t, x, y); if (z1 > zt - .25 && z0 < zt + D.headroom) return false; } return true; };
  // the highest walked top of a lower tier than `tier` within `layer.underFoot` tiles of (px, py), or -Infinity
  const belowTop = (px, py, tier) => { const U = D.layer.underFoot; let top = -Infinity; for (let y = Math.floor(py - U); y <= Math.floor(py + U); y++) for (let x = Math.floor(px - U); x <= Math.floor(px + U); x++) { if (x < 0 || y < 0 || x >= w || y >= h || Math.hypot(x + .5 - px, y + .5 - py) > U + .71) continue; for (let t = 0; t < tier; t++) { const L = layers[t][y * w + x]; if (Number.isFinite(L)) top = Math.max(top, L * K); } } return top; };
  let n = n0; const P = [0, 0, 0];
  const PO = D.polish, LEAF = PO.sway.mat; // round 6: the leaves that sway (close-view-gl.ts PROP_VS)
  const blob = (cx, cy, cz, r, hh, sides, col, top, mat, seed) => { // a faceted leaf mass: its foot at cz, `hh` tall
    if (mat === 4) mat = LEAF; const sx = mat === LEAF ? .84 + .32 * outdoorHash(seed, 5, 73) : 1, sy = mat === LEAF ? 1.16 - .32 * outdoorHash(seed, 6, 73) : 1, rot = 6.2832 * outdoorHash(seed, 7, 73); // round 6: leaf masses of varied outline (stretched and turned by the hash; the same vertices)
    const ring = (k, z, ph) => { const out = []; for (let i = 0; i < sides; i++) { const a = ph + i / sides * 6.2832, j = .82 + .3 * outdoorHash(seed, i, 71 + k), u = Math.cos(a) * r * k * j * sx, v = Math.sin(a) * r * k * j * sy; out.push([cx + u * Math.cos(rot) - v * Math.sin(rot), cy + u * Math.sin(rot) + v * Math.cos(rot), z]); } return out; };
    const A = ring(.62, cz + hh * .12, 0), B = ring(1, cz + hh * .45, .5), C = ring(.66, cz + hh * .82, .9); centre(cx, cy, cz + hh * .45);
    for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; n = pushTri(V, n, A[j], A[i], [cx, cy, cz], col.map((v) => v * .62), mat); n = pushQuad(V, n, A[i], A[j], B[j], B[i], col, mat); n = pushQuad(V, n, B[i], B[j], C[j], C[i], top, mat); n = pushTri(V, n, C[i], C[j], [cx + (outdoorHash(seed, 3, 5) - .5) * r * .3, cy, cz + hh], top, mat); } };
  const box = (x0, y0, z0, x1, y1, z1, col, mat) => { centre((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); n = hexa(V, n, [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0], [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], col, mat); };
  const bead = (x, y, z, r, hz, col, mat) => { const pts = [[x + r, y, z], [x, y + r, z], [x - r, y, z], [x, y - r, z]], up = [x, y, z + hz], dn = [x, y, z - hz]; centre(x, y, z); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; n = pushTri(V, n, pts[i], pts[j], up, col, mat); n = pushTri(V, n, pts[j], pts[i], dn, col, mat); } };
  const strand = (x, y, z0, len, wd, col) => { centre(x + 1, y + 1, z0 - len / 2); n = pushQuad(V, n, [x - wd, y, z0], [x + wd, y, z0], [x + wd * .3, y, z0 - len], [x - wd * .3, y, z0 - len], col, LEAF); n = pushQuad(V, n, [x, y - wd, z0], [x, y + wd, z0], [x, y + wd * .3, z0 - len], [x, y - wd * .3, z0 - len], col, LEAF); };
  const triC = (a, b, c, ca, cb, cc, mat) => { const o = n; n = pushTri(V, n, a, b, c, ca, mat); for (const [k, q] of [[1, cb], [2, cc]]) { const b2 = (o + k) * OUTDOOR_FLOATS; V[b2 + 6] = q[0]; V[b2 + 7] = q[1]; V[b2 + 8] = q[2]; } }; // a triangle coloured at each corner (the colour field across a deck)
  const trunkC = dressTrees(map).map((t) => [Number(t.x0) + Number(t.size) / 2, Number(t.y0) + Number(t.size) / 2]);
  const flat = (x, y, z, r, sides, col, seed) => { const pts = []; for (let i = 0; i < sides; i++) { const a = i / sides * 6.2832 + seed, j = .7 + .5 * outdoorHash(seed, i, 91); pts.push([x + Math.cos(a) * r * j, y + Math.sin(a) * r * j, z]); } centre(x, y, z - 1); for (let i = 0; i < sides; i++) n = pushTri(V, n, pts[i], pts[(i + 1) % sides], [x, y, z], col, 4); };
  const objAt = new Set((map.objects || []).map((o) => `${Math.round(Number(o.x))},${Math.round(Number(o.y))}`));
  n = greatTreeLimbs(V, n, map, relief, Math.min(D.limbs.maxVerts[DRESS.quality], bound));
  // the canopy layer: the crown deck's slabs (their tops first, never cut by the budget), then the network (TREES_V24:
  // canopyLimbSurface): its vistas and landings as grown platforms of flattened bough with leaf edges, and each limb run swept as one
  // bough along a curve through its cells, its walked top the footing's own ramp (outdoorRoofZ) with a worn way down the middle, a
  // rounded bark body tapering to its free tips, knuckles where limbs fork and collars where they leave a deck or meet wood
  const layerStart = n;
  for (let tier = 0; tier < layers.length; tier++) { const layer = layers[tier]; // the crown deck's tier, then TREES_V25's upper floors
  { const Ly = D.layer, start = layerStart, cap = Ly.maxVerts[DRESS.quality] - 200, every = Math.max(1, Ly.fringe[DRESS.quality] + (isGrove(map) ? D.grove.fringe + (groveLookOf(map)?.canopy.fringe || 0) : 0)), look = groveTreeLook(map) || TREES.looks[(Number(map.canopy?.trees?.at?.(-1)?.look ?? map.canopy?.look) || 0) % TREES.looks.length], barkD = hex01(look.bark[1]), barkL = hex01(look.bark[0]), leaf = look.leaf.map(hex01), deckC = [.24, .4, .17].map((v, k) => v * .75 + leaf[0][k] * .25);
    const LB = Ly.limb, SF = canopyLimbSurface(map, tier), own = SF.limbs, platCells = SF.platformCells, body = LB.body[DRESS.quality], wornC = barkL.map((v) => Math.min(1, v * 1.3 + .06)), limbTop = barkL.map((v, k) => Math.min(1, v * .8 + deckC[k] * .35)), weave = barkL.map((v, k) => Math.min(1, v * .95 + deckC[k] * .2));
    const levelAt = (X, Y) => X >= 0 && Y >= 0 && X < w && Y < h ? layer[Y * w + X] : NaN;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, L0 = layer[i]; if (!Number.isFinite(L0) || own.has(i) || platCells.has(i)) continue; const z = L0 * K, tint = .9 + .2 * outdoorHash(x, y, 77), FL = Ly.floor, pick = outdoorHash(x, y, 141), base = tier > 0 ? (pick < FL.moss ? FL.tops.moss : pick < FL.moss + FL.bark ? barkL.map((v) => v * .9) : pick < FL.moss + FL.bark + FL.litter ? FL.tops.litter : deckC) : deckC, top = base.map((v) => Math.min(1, v * tint));
      centre(x + .5, y + .5, z - 5); if (!PO.pillow[DRESS.quality]) { n = pushQuad(V, n, [x, y, z], [x + 1, y, z], [x + 1, y + 1, z], [x, y + 1, z], top, 4); continue; }
      const field = (X, Y) => { const k = PO.patch[0] + (PO.patch[1] - PO.patch[0]) * outdoorHash(X, Y, 243 + tier), m = outdoorHash(X, Y, 247 + tier) < .3 ? .45 : 0; return top.map((v, c) => Math.min(1, (v * (1 - m) + PO.moss[c] * m) * k)); }; // a corner's colour, shared with the cells that meet there
      const C4 = [[x, y, z], [x + 1, y, z], [x + 1, y + 1, z], [x, y + 1, z]], K4 = [field(x, y), field(x + 1, y), field(x + 1, y + 1), field(x, y + 1)], mid = [x + .5, y + .5, z + PO.rise[0] + (PO.rise[1] - PO.rise[0]) * outdoorHash(x, y, 241 + tier)];
      for (let q = 0; q < 4; q++) triC(C4[q], C4[(q + 1) % 4], mid, K4[q], K4[(q + 1) % 4], top, 4); } // the deck's walked tops (normals up), a gentle pillow a cell; an upper floor's: moss, bark, litter and leaf (Ly.floor)
    { const RT = PO.roots, share = RT.share[DRESS.quality]; if (share > 0 && trunkC.length) for (let y = 0; y < h && n - start < cap; y++) for (let x = 0; x < w && n - start < cap; x++) { const i = y * w + x, L0 = layer[i]; if (!Number.isFinite(L0) || own.has(i) || platCells.has(i) || outdoorHash(x, y, 251 + tier) >= share || objAt.has(`${x},${y}`)) continue;
      let tx = trunkC[0][0], ty = trunkC[0][1], bd = Infinity; for (const [cx, cy] of trunkC) { const d = Math.hypot(cx - x - .5, cy - y - .5); if (d < bd) { bd = d; tx = cx; ty = cy; } }
      const a = Math.atan2(y + .5 - ty, x + .5 - tx) + (outdoorHash(x, y, 253) - .5) * .9, ux = Math.cos(a), uy = Math.sin(a), vx = -uy * RT.w, vy = ux * RT.w, z = L0 * K, L = RT.len, mx = x + .5 + (outdoorHash(x, y, 255) - .5) * .2, my = y + .5 + (outdoorHash(x, y, 257) - .5) * .2;
      const A = [mx - ux * L, my - uy * L, z + .004], B = [mx + ux * L, my + uy * L, z + .004], ridge = [mx, my, z + RT.h], A1 = [A[0] + vx, A[1] + vy, A[2]], A2 = [A[0] - vx, A[1] - vy, A[2]], B1 = [B[0] + vx * .5, B[1] + vy * .5, B[2]], B2 = [B[0] - vx * .5, B[1] - vy * .5, B[2]];
      const rl = barkL.map((v, c) => v * (1 - RT.tone) + deckC[c] * RT.tone), rd = rl.map((v) => v * .78); centre(mx, my, z - 1); n = pushTri(V, n, A1, B1, ridge, rl, 5); n = pushTri(V, n, B2, A2, ridge, rd, 5); n = pushTri(V, n, A2, A1, ridge, rl, 5); n = pushTri(V, n, B1, B2, ridge, rd, 5); } } // round 6: bark ridges out from the nearest trunk
    let edges = 0;
    for (let y = 0; y < h && n - start < cap; y++) for (let x = 0; x < w && n - start < cap; x++) { const i = y * w + x, L0 = layer[i]; if (!Number.isFinite(L0) || own.has(i) || platCells.has(i)) continue; const z = L0 * K, zb = z - Ly.slab;
      centre(x + .5, y + .5, z + 5); n = pushQuad(V, n, [x, y, zb], [x + 1, y, zb], [x + 1, y + 1, zb], [x, y + 1, zb], barkD, 5); // its underside
      for (const [dx, dy, ax, ay, bx, by] of [[0, -1, 0, 0, 1, 0], [1, 0, 1, 0, 1, 1], [0, 1, 1, 1, 0, 1], [-1, 0, 0, 1, 0, 0]]) { const X = x + dx, Y = y + dy, Ln = levelAt(X, Y), j = Y * w + X;
        if (Ln === L0 || (Number.isFinite(Ln) && (own.has(j) || platCells.has(j)) && Math.abs(Ln - L0) <= 1)) continue; const lo = Number.isFinite(Ln) && Ln < L0 ? Math.max(zb, Ln * K) : zb; if (Number.isFinite(Ln) && Ln > L0) continue; // the higher side draws the step; the network meets it in its own mesh
        if (!Number.isFinite(Ln) && Ly.rim) { const Rm = Ly.rim, P = (o, dz) => [[x + ax + dx * o, y + ay + dy * o, dz], [x + bx + dx * o, y + by + dy * o, dz]], A = P(0, z), B = P(Rm.out[0], z - Rm.drop[0]), C2 = P(Rm.out[1], z - Rm.drop[1]), E = P(Rm.out[2], lo); // a rounded rim over open air (Tim's brief, round 4: less slab-like): the top rolls over a lip of moss and bark, then tucks under
          centre(x + .5, y + .5, z - .6); n = pushQuad(V, n, B[0], B[1], A[1], A[0], deckC, 4); n = pushQuad(V, n, C2[0], C2[1], B[1], B[0], barkL, 5); n = pushQuad(V, n, E[0], E[1], C2[1], C2[0], barkD.map((v) => v * 1.15), 5);
          const SP = PO.spray, ev = SP.every[DRESS.quality]; if (ev > 0 && outdoorHash(x * 4 + dx + 1, y * 4 + dy + 1, 261) < 1 / ev && n - start < cap) for (let q = 0; q < SP.leaves && n - start < cap; q++) { // round 6: flat leaves lying over the rim, breaking its straight line from above
            const u = (q + .5) / SP.leaves - .5 + (outdoorHash(x, y, 263 + q) - .5) * .3, o = SP.out[0] + (SP.out[1] - SP.out[0]) * outdoorHash(x, y, 265 + q), lx = x + .5 + dx * (.5 + o) + dy * u, ly = y + .5 + dy * (.5 + o) - dx * u, lc = leaf[(x + y + q) % 3].map((v, c) => v * (1 - SP.green) + deckC[c] * SP.green * (.9 + .2 * outdoorHash(x, y, 269 + q)));
            flat(lx, ly, z - .02 - .03 * outdoorHash(x, y, 267 + q), SP.r[0] + (SP.r[1] - SP.r[0]) * outdoorHash(x, y, 271 + q), 6, lc, x * 11 + y * 17 + q); } }
        else { centre(x + .5, y + .5, (z + lo) / 2); n = pushQuad(V, n, [x + ax, y + ay, lo], [x + bx, y + by, lo], [x + bx, y + by, z], [x + ax, y + ay, z], barkL, 5); }
        if (!Number.isFinite(Ln) && (tier > 0 || edges++ % every === 0) && n - start < cap) { const px = x + .5 + dx * .55, py = y + .5 + dy * .55, r = Ly.r * (.85 + .3 * outdoorHash(x, y, 79)), hh = Ly.h * (.8 + .4 * outdoorHash(x, y, 81));
          { let hz = hh; if (tier > 0) { const lowTop = belowTop(px, py, tier); if (Number.isFinite(lowTop)) hz = Math.min(hh, zb - .06 - lowTop - D.headroom); } // an upper floor's (TREES_V25): shortened to keep `headroom` over any floor below within `underFoot` tiles (Tim's sheet review, round 3: they hung beside her, walling the walk in under the floor)
            if (hz >= Ly.minHang && clear(px - .2, py - .2, px + .2, py + .2, zb - .06 - hz, zb - .06)) blob(px, py, zb - .06 - hz, r, hz, 5, leaf[(x + y) % 3], leaf[3], 4, x * 53 + y); }
          if (tier > 0) for (let q = 0; q < Ly.floor.rag[DRESS.quality] && n - start < cap; q++) { const u = (q + .5) / Ly.floor.rag[DRESS.quality] - .5, sx = x + .5 + dx * (.5 + .12 * outdoorHash(x, y, 150 + q)) + dy * u, sy = y + .5 + dy * (.5 + .12 * outdoorHash(x, y, 160 + q)) - dx * u; flat(sx, sy, z - .03 - .05 * outdoorHash(x, y, 170 + q), .24 + .1 * outdoorHash(x, y, 180 + q), 6, leaf[(x + y + q) % 3], x * 7 + y * 13 + q); } } } // an upper floor's ragged leaf edge
      if (tier > 0 && outdoorHash(x, y, 190) < Ly.floor.nest && n - start < cap) { const S = D.nest, nx = x + .5, ny = y + .5, nz = z, ring = (r, zz) => { const o = []; for (let a = 0; a < 8; a++) o.push([nx + Math.cos(a * .785) * r, ny + Math.sin(a * .785) * r, zz]); return o; }, A = ring(S.r, nz), B = ring(S.r * 1.12, nz + S.h);
        centre(nx, ny, nz + S.h * .4); for (let a = 0; a < 8; a++) n = pushQuad(V, n, A[a], A[(a + 1) % 8], B[(a + 1) % 8], B[a], S.twig, 5); for (let e = 0; e < 3; e++) bead(nx + (e - 1) * .1, ny + (e === 1 ? .08 : -.04), nz + .1, .065, .09, S.egg, 7); } } // the odd nest on a floor
    // vistas and landings: a rounded platform (a superellipse that covers its square) of flattened bough, woven in rings, a bowl of bark
    // under it and leaves round its edge
    const PL = LB.platform, np = PL.points[DRESS.quality];
    for (const P of SF.platforms) { const cx = (P.x0 + P.x1) / 2, cy = (P.y0 + P.y1) / 2, hx = (P.x1 - P.x0) / 2 * PL.scale, hy = (P.y1 - P.y0) / 2 * PL.scale, z = P.level * K, seed = P.x0 * 37 + P.y0 * 101;
      const rim = (k, sc, zz, j = 0) => { const a = k / np * 6.2832 + .3927, c = Math.cos(a), sn = Math.sin(a), jit = 1 + j * (outdoorHash(seed, k, 31) - .5); return [cx + hx * sc * jit * Math.sign(c) * Math.abs(c) ** (2 / PL.power), cy + hy * sc * jit * Math.sign(sn) * Math.abs(sn) ** (2 / PL.power), zz]; };
      centre(cx, cy, z - 5); for (let k = 0; k < np; k++) { const k2 = (k + 1) % np; n = pushTri(V, n, [cx, cy, z], rim(k, PL.inner, z), rim(k2, PL.inner, z), weave, 4); n = pushQuad(V, n, rim(k, PL.inner, z), rim(k, 1, z), rim(k2, 1, z), rim(k2, PL.inner, z), k % 2 ? limbTop : weave, 4); } // the walked top: flat at the footing
      centre(cx, cy, z - PL.depth * .4); for (let k = 0; k < np; k++) { const k2 = (k + 1) % np; n = pushQuad(V, n, rim(k, 1, z), rim(k2, 1, z), rim(k2, .97, z - PL.lip, .06), rim(k, .97, z - PL.lip, .06), barkL, 5); n = pushQuad(V, n, rim(k, .97, z - PL.lip, .06), rim(k2, .97, z - PL.lip, .06), rim(k2, .62, z - PL.depth * .7), rim(k, .62, z - PL.depth * .7), barkD, 5); n = pushTri(V, n, rim(k, .62, z - PL.depth * .7), rim(k2, .62, z - PL.depth * .7), [cx, cy, z - PL.depth], barkD, 5); }
      for (let k = 0; k < np && n - start < cap; k++) { const [rx, ry] = rim(k, 1.02, 0), ox = rx - cx, oy = ry - cy, ol = Math.hypot(ox, oy) || 1; if (k % PL.flatEvery[DRESS.quality] === 0) flat(rx + ox / ol * .12, ry + oy / ol * .12, z - .03, .26, 6, leaf[(k + seed) % 3], seed + k);
        if (k % PL.leafEvery[DRESS.quality] === 0 && n - start < cap) { const hh = .45 + .25 * outdoorHash(seed, k, 33); if (clear(rx - .15, ry - .15, rx + .15, ry + .15, z - PL.lip - hh, z - PL.lip - .02)) blob(rx, ry, z - PL.lip - hh - .02, .32, hh, 5, leaf[(k + 1) % 3], leaf[3], 4, seed + k * 7); } } }
    // the limb runs, swept
    const S = (i, X, Y) => { const x = i % w, y = Math.floor(i / w), c = SF.corners, k = i * 4, fx = Math.min(1, Math.max(0, X - x)), fy = Math.min(1, Math.max(0, Y - y)); return ((c[k] * (1 - fx) + c[k + 1] * fx) * (1 - fy) + (c[k + 3] * (1 - fx) + c[k + 2] * fx) * fy) * K; };
    const seg = LB.seg[DRESS.quality], TOP = [[-1, 0], [-LB.worn, 0], [LB.worn, 0], [1, 0]], RING = [...TOP, ...body], NR = RING.length; let hung = 0;
    for (const run of SF.runs) { if (n - start >= cap) break; const pts = run.pts, m = pts.length; if (m < 2) continue;
      const smp = []; // [x, y, owner cell]
      for (let q = 0; q < m - 1; q++) { const A = pts[q], B = pts[q + 1], P0 = pts[Math.max(0, q - 1)], P3 = pts[Math.min(m - 1, q + 2)], len = Math.hypot(B[0] - A[0], B[1] - A[1]), k0 = Math.max(len > .99 ? 2 : 1, Math.round(seg * len)); // a sample on every cell edge: the walk's ramp is the footing's
        for (let k = 0; k < k0; k++) { const u = k / k0, cr = (a, b, c, d) => .5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
          let x = cr(P0[0], A[0], B[0], P3[0]), y = cr(P0[1], A[1], B[1], P3[1]); const ow = u < .5 ? A[2] : B[2], ox = ow % w, oy = Math.floor(ow / w);
          const tx = Math.floor(x), ty = Math.floor(y), inA = tx === A[2] % w && ty === Math.floor(A[2] / w), inB = tx === B[2] % w && ty === Math.floor(B[2] / w); void ox; void oy;
          if (!inA && !inB) { x = A[0] + (B[0] - A[0]) * u; y = A[1] + (B[1] - A[1]) * u; } // never off the two cells
          smp.push([x, y, ow]); } }
      smp.push([pts[m - 1][0], pts[m - 1][1], pts[m - 1][2]]);
      const N = smp.length, rings = [];
      for (let q = 0; q < N; q++) { const a = smp[Math.max(0, q - 1)], b = smp[Math.min(N - 1, q + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
        const sx = -dy, sy = dx, [x, y, ow] = smp[q], zc = S(ow, x, y), t = q / Math.max(1, N - 1), tipA = run.freeStart ? Math.max(0, 1 - t * N / (seg * 1.2)) : 0, tipB = run.freeEnd ? Math.max(0, 1 - (1 - t) * N / (seg * 1.2)) : 0;
        const Dp = LB.depth * (.88 + .24 * outdoorHash(ow, q, 83)) * (1 - LB.taper * Math.max(tipA, tipB)) * (run.root && q < seg ? LB.root : 1), wd = LB.hw * (1 - LB.tipNarrow * Math.max(tipA, tipB));
        rings.push({ x, y, z: zc, pts: RING.map(([u, v], j) => [x + sx * wd * u, y + sy * wd * u, j < 4 ? S(ow, x + sx * wd * u, y + sy * wd * u) : zc - LB.lip + v * Dp]) }); } // the top on the footing's own ramp, across as well as along
      for (let q = 0; q + 1 < rings.length; q++) { const A = rings[q].pts, B = rings[q + 1].pts; centre((rings[q].x + rings[q + 1].x) / 2, (rings[q].y + rings[q + 1].y) / 2, (rings[q].z + rings[q + 1].z) / 2 - LB.depth * .6);
        for (let j = 0; j < NR; j++) { const jj = (j + 1) % NR, col = j === 1 ? wornC : j < 3 ? limbTop : j === 3 || j === NR - 1 ? barkL : barkD; n = pushQuad(V, n, A[j], A[jj], B[jj], B[j], col, j < 3 ? 4 : 5); } }
      for (const [ri, dir, free] of [[0, -1, run.freeStart], [rings.length - 1, 1, run.freeEnd]]) { const R0 = rings[ri]; if (!free) continue; const nb = rings[Math.max(0, Math.min(rings.length - 1, ri - dir))], ex = R0.x - nb.x, ey = R0.y - nb.y, el = Math.hypot(ex, ey) || 1, tip = [R0.x + ex / el * .14, R0.y + ey / el * .14, R0.z - LB.lip * .5];
        centre(R0.x - ex / el * .3, R0.y - ey / el * .3, R0.z - .3); for (let j = 0; j < NR; j++) n = pushTri(V, n, R0.pts[j], R0.pts[(j + 1) % NR], tip, j < 3 ? limbTop : barkD, 5); } // a rounded free tip
      // knuckles and collars: a burl of bark under a fork's node, a flared collar where the run leaves a deck or meets wood
      for (const [px, py, pz, r, hh] of run.knots) if (n - start < cap && clear(px - r * .5, py - r * .5, px + r * .5, py + r * .5, pz - hh, pz - .1)) blob(px, py, pz - hh - LB.lip, r, hh, 6, barkD, barkL, 5, Math.round(px * 13 + py * 7));
      // leaf tufts under its open sides, moss hanging under its body
      for (const i of run.cells) { if (n - start >= cap) break; const x = i % w, y = Math.floor(i / w), zc = S(i, x + .5, y + .5);
        for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) { if (Number.isFinite(levelAt(x + dx, y + dy)) || outdoorHash(x, y, 85 + dx * 3 + dy) >= LB.tufts[DRESS.quality] || n - start >= cap) continue; const px = x + .5 + dx * .5, py = y + .5 + dy * .5, hh = .5 + .3 * outdoorHash(x, y, 87); if ((tier === 0 || !(zc - LB.lip - hh < belowTop(px, py, tier) + D.headroom)) && clear(px - .15, py - .15, px + .15, py + .15, zc - LB.lip - hh, zc - LB.lip - .02)) blob(px, py, zc - LB.lip - hh - .02, .34, hh, 5, leaf[(x + y) % 3], leaf[3], 4, x * 61 + y); }
        if (hung++ % LB.hang.every === 0 && outdoorHash(x, y, 89) < Q.hang && n - start < cap) { const hl = LB.hang.len[0] + (LB.hang.len[1] - LB.hang.len[0]) * outdoorHash(x, y, 91), sx = x + .5 + (outdoorHash(x, y, 93) - .5) * .4, sy = y + .5 + (outdoorHash(x, y, 95) - .5) * .4, zb = zc - LB.lip - LB.depth * .8;
          if (clear(sx - .1, sy - .1, sx + .1, sy + .1, zb - hl, zb)) strand(sx, sy, zb, hl, D.hang.w, leaf[2]); } }
      // where the run turns, a pad under the bend so the cell's middle and its inner corner are walked top too
      for (const i of run.turns) { const x = i % w, y = Math.floor(i / w), cx = x + .5, cy = y + .5, ring = []; for (let k = 0; k < 8; k++) { const a = k / 8 * 6.2832, px = Math.min(x + 1, Math.max(x, cx + Math.cos(a) * LB.pad)), py = Math.min(y + 1, Math.max(y, cy + Math.sin(a) * LB.pad)); ring.push([px, py, S(i, px, py) + .003]); }
        centre(cx, cy, S(i, cx, cy) - 5); for (let k = 0; k < 8; k++) n = pushTri(V, n, [cx, cy, S(i, cx, cy) + .003], ring[k], ring[(k + 1) % 8], limbTop, 4); } }
    // an upper floor's supports (TREES_V25): boughs from under its outer cells, over open air, down past the floor below and in to the trunk
    if (tier > 0) { const c = map.canopy, tx0 = Number(c?.x0), ty0 = Number(c?.y0), TN = Number(c?.size), tz = Number(c?.top) * K, SP = Ly.support;
      const cand = []; for (let i = 0; i < w * h; i++) { if (!Number.isFinite(layer[i]) || own.has(i)) continue; const x = i % w, y = Math.floor(i / w); let free = true; for (const Lv of layers) if (Lv !== layer && (Number.isFinite(Lv[i]))) free = false; if (free) cand.push(i); }
      cand.sort((a, b) => outdoorHash(a % w, Math.floor(a / w), 131) - outdoorHash(b % w, Math.floor(b / w), 131));
      let made = 0; for (const i of cand) { if (made >= SP.count[DRESS.quality] || n - start >= cap) break; const x = i % w + .5, y = Math.floor(i / w) + .5, zf = layer[i] * K - Ly.slab - .05, zb = (layer[i] - SP.gap) * K - SP.drop;
        const px = Math.min(tx0 + TN, Math.max(tx0, x)), py = Math.min(ty0 + TN, Math.max(ty0, y)), mx = x + (px - x) * .25, my = y + (py - y) * .25; if (!clear(x - .2, y - .2, x + .2, y + .2, zb, zf - .3)) continue;
        n = limbSolid(V, n, x, y, zf, mx, my, zb, SP.r, SP.r * 1.1, barkD); n = limbSolid(V, n, mx, my, zb, px, py, Math.min(zb - SP.fall, tz - 1), SP.r * 1.1, SP.r * 1.4, barkL); made++; } } }
  }
  // TREES_V27's canopy features (trees.ts layCanopyFeatures), modelled on their deck at its height (Close View draws no card for them):
  // a chest of bark, a great nest with eggs, a rain pool in a bark rim, a small carved shrine stone, a lookout pole with its pennant, a
  // vine hung from the vista's rim to the ground. A few hundred vertices. What a feature loses when spent (a nest's eggs, a cache's
  // shut lid) is built with the props instead (canopyFeatureOverlay), so spending one rebuilds only the props.
  for (const o of map.objects || []) { if (!o?.canopyFeature || !Number.isFinite(Number(o.deckLevel))) continue; const FD = D.feature, k = o.canopyFeature, x = Number(o.x) + .5, y = Number(o.y) + .5, z = Number(o.deckLevel) * K + .01;
    if (k === "cache") { const c = FD.cache; box(x - .26 * c, y - .18 * c, z, x + .26 * c, y + .18 * c, z + .3 * c, FD.bark, 5); box(x - .05 * c, y - .21 * c, z + .14 * c, x + .05 * c, y - .17 * c, z + .3 * c, FD.gold, 7); } // its lid is the props' (canopyFeatureOverlay: shut, or thrown back once opened)
    else if (k === "nest") { const S = D.nest, ring = (r, zz) => { const out = []; for (let a = 0; a < 10; a++) out.push([x + Math.cos(a * .628) * r, y + Math.sin(a * .628) * r, zz]); return out; }, A = ring(FD.nest.r, z), B = ring(FD.nest.r * 1.15, z + FD.nest.h), I = ring(FD.nest.r * .7, z + FD.nest.h * .6);
      centre(x, y, z + FD.nest.h * .4); for (let a = 0; a < 10; a++) { const b = (a + 1) % 10; n = pushQuad(V, n, A[a], A[b], B[b], B[a], S.twig, 5); n = pushQuad(V, n, B[a], B[b], I[b], I[a], S.twig.map((v) => v * .8), 5); }
      centre(x, y, z - 1); for (let a = 0; a < 10; a++) n = pushTri(V, n, I[a], I[(a + 1) % 10], [x, y, z + .05], S.twig.map((v) => v * .45), 5); } // its hollow; the eggs are the props' (canopyFeatureOverlay: gone once gathered)
    else if (k === "pool") { const R = FD.pool.r, pts = [], rim = []; for (let a = 0; a < 12; a++) { const c = Math.cos(a * .5236), sn = Math.sin(a * .5236); pts.push([x + c * R, y + sn * R * .8, z + .05]); rim.push([x + c * (R + .12), y + sn * (R + .12) * .8, z + .12]); }
      centre(x, y, z - 1); for (let a = 0; a < 12; a++) { const b = (a + 1) % 12; n = pushTri(V, n, pts[a], pts[b], [x, y, z + .05], FD.water, 7); n = pushQuad(V, n, pts[a], pts[b], rim[b], rim[a], FD.bark, 5); } }
    else if (k === "shrine") { box(x - .22, y - .16, z, x + .22, y + .16, z + FD.shrine.h, FD.stone, 5); box(x - .27, y - .21, z + FD.shrine.h, x + .27, y + .21, z + FD.shrine.h + .08, FD.moss, 4); box(x - .08, y - .165, z + FD.shrine.h * .55, x + .08, y - .16, z + FD.shrine.h * .8, FD.gold, 7); }
    else if (k === "lookout") { n = limbSolid(V, n, x, y, z, x, y, z + FD.lookout.h, .07, .06, FD.bark); centre(x, y, z + FD.lookout.h); n = pushTri(V, n, [x, y, z + FD.lookout.h], [x + .45, y, z + FD.lookout.h - .12], [x, y, z + FD.lookout.h - .26], FD.pennant, 4); n = pushTri(V, n, [x, y, z + FD.lookout.h - .26], [x + .45, y, z + FD.lookout.h - .12], [x, y, z + FD.lookout.h], FD.pennant, 4); }
    else if (k === "vine") { const gz = relief && o.to ? zOf(Number(o.to.x) + .5, Number(o.to.y) + .5) : 0, len = Math.max(1, z - gz), tx = o.to ? Number(o.to.x) + .5 - x : 0, ty = o.to ? Number(o.to.y) + .5 - y : 1, tl = Math.hypot(tx, ty) || 1, vx = x + tx / tl * FD.vine.out, vy = y + ty / tl * FD.vine.out; // hung over the rim toward its foot
      for (let q = 0; q < FD.vine.strands; q++) { const sx = vx + (q - (FD.vine.strands - 1) / 2) * .12, l = len * (1 - q * .04); strand(sx, vy, z, l, FD.vine.w, FD.vine.color); for (let f = 1; f < FD.vine.leaves; f++) flat(sx + (f % 2 ? .08 : -.08), vy, z - l * f / FD.vine.leaves, .11, 5, FD.vine.leaf, q * 13 + f); } } }
  for (const tr of dressTrees(map)) {
    const start = n, cap = start + D.maxVerts[DRESS.quality] * (tr.grove ? (groveLookOf(map)?.canopy.share ?? D.grove.share) : 1) - 220, room = () => n < cap && n - n0 < bound - 220; // every element is under 220 vertices
    const x0 = Number(tr.x0), y0 = Number(tr.y0), N = Number(tr.size), x1 = x0 + N, y1 = y0 + N, seed = x0 * 131 + y0 * 977 + N, top = relief ? zOf(x0 + N / 2, y0 + N / 2) : Number(tr.top) * K;
    if (!(top > 1)) continue;
    const look = groveTreeLook(map) || TREES.looks[(Number(tr.look) || 0) % TREES.looks.length], barkL = hex01(look.bark[0]), barkD = hex01(look.bark[1]), leaf = look.leaf.map(hex01), leafHi = leaf[3].map((v) => Math.min(1, v * 1.08)), accent = look.accent ? hex01(look.accent) : null; // accent: a look pass's red (the Ashwood's), a crown clump in `accentEvery` and the berries
    // bark: a shell over the trunk's faces (its grain, in place of the ground's strata), ridges up each face, burls
    { const o = D.ridges.shell, zt = top - .03, bk = barkL.map((v, i) => (v + barkD[i]) / 2); centre(x0 + N / 2, y0 + N / 2, zt / 2);
      n = pushQuad(V, n, [x0, y0 - o, 0], [x1, y0 - o, 0], [x1, y0 - o, zt], [x0, y0 - o, zt], bk, 5); n = pushQuad(V, n, [x1 + o, y0, 0], [x1 + o, y1, 0], [x1 + o, y1, zt], [x1 + o, y0, zt], bk, 5);
      n = pushQuad(V, n, [x1, y1 + o, 0], [x0, y1 + o, 0], [x0, y1 + o, zt], [x1, y1 + o, zt], bk, 5); n = pushQuad(V, n, [x0 - o, y1, 0], [x0 - o, y0, 0], [x0 - o, y0, zt], [x0 - o, y1, zt], bk, 5); }
    // bark ridges, burls
    const per = (k) => [[x0 + k, y0], [x1, y0 + k], [x1 - k, y1], [x0, y1 - k]]; // a point k along each face, clockwise from the north-west corner
    for (let side = 0; side < 4 && room(); side++) { const steps = Math.max(2, Math.round(N / D.ridges.every)); for (let i = 0; i < steps && room(); i++) { if (outdoorHash(seed, side, i) > Q.ridges) continue;
      const k = (i + .5) / steps * N + (outdoorHash(seed, side, i + 40) - .5) * .12, [px, py] = per(k)[side], R = D.ridges, wd = R.w * (.7 + .6 * outdoorHash(seed, side, i + 80)), o = R.proud, zt = top - .05, col = i % 2 ? barkD : barkL;
      if (side === 0) box(px - wd, py - o, 0, px + wd, py, zt, col, 5); else if (side === 1) box(px, py - wd, 0, px + o, py + wd, zt, col, 5); else if (side === 2) box(px - wd, py, 0, px + wd, py + o, zt, col, 5); else box(px - o, py - wd, 0, px, py + wd, zt, col, 5); } }
    for (let i = 0; i < D.ridges.burls && room(); i++) { const side = (seed + i) % 4, k = (.2 + .6 * outdoorHash(seed, i, 7)) * N, [px, py] = per(k)[side], z = top * (.15 + .7 * outdoorHash(seed, i, 9)), out = [[0, -1], [1, 0], [0, 1], [-1, 0]][side];
      blob(px + out[0] * .05, py + out[1] * .05, z - .3, .3, .6, 5, barkD, barkL, 5, seed + i); }
    // roots: buttresses from the foot, two a face and one a corner (low wedges out over the ground)
    for (let side = 0; side < 4 && room(); side++) for (let i = 0; i <= D.roots.per && room(); i++) { const RT = D.roots, corner = i === D.roots.per, k = corner ? 0 : (i + .5) / RT.per * N, [px, py] = per(k)[side], out = corner ? [[-1, -1], [1, -1], [1, 1], [-1, 1]][side] : [[0, -1], [1, 0], [0, 1], [-1, 0]][side];
      const len = RT.reach[0] + (RT.reach[1] - RT.reach[0]) * outdoorHash(seed, side, i + 200), ol = Math.hypot(out[0], out[1]), ux = out[0] / ol, uy = out[1] / ol, vx = -uy, vy = ux, wd = RT.w * (.8 + .4 * outdoorHash(seed, side, i + 210)), hh = RT.h * (.7 + .6 * outdoorHash(seed, side, i + 220));
      const ex = px + ux * len, ey = py + uy * len, zb = 0; centre(px + ux * len * .4, py + uy * len * .4, hh * .3);
      const a = [px + vx * wd, py + vy * wd, zb], b = [px - vx * wd, py - vy * wd, zb], c = [ex - vx * wd * .2, ey - vy * wd * .2, zb], d = [ex + vx * wd * .2, ey + vy * wd * .2, zb], t1 = [px + vx * wd * .5, py + vy * wd * .5, hh], t2 = [px - vx * wd * .5, py - vy * wd * .5, hh], tip = [ex, ey, .04];
      n = pushQuad(V, n, a, t1, tip, d, barkD, 5); n = pushQuad(V, n, t2, b, c, tip, barkD, 5); n = pushQuad(V, n, t1, t2, tip, tip, barkL, 5); n = pushQuad(V, n, a, b, t2, t1, barkL, 5); }
    // the canopy: rings of leaf masses round the crown, kept clear of the climb
    for (let ri = 0; ri < Q.rings; ri++) { const G = D.rings[ri], out = G.out, len = 4 * (N + 2 * out), steps = Math.max(4, Math.round(len / G.every));
      for (let i = 0; i < steps && room(); i++) { const hs = outdoorHash(seed, ri, i + 300); if (hs > G.keep) continue;
        let u = (i + .5 * hs) / steps * len, px, py; const L = N + 2 * out; // walk the ring round the square, from its north-west corner
        if (u < L) { px = x0 - out + u; py = y0 - out; } else if ((u -= L) < L) { px = x1 + out; py = y0 - out + u; } else if ((u -= L) < L) { px = x1 + out - u; py = y1 + out; } else { u -= L; px = x0 - out; py = y1 + out - u; }
        const r = G.r * (.85 + .3 * outdoorHash(seed, ri, i + 310)), hh = G.h * (.8 + .4 * outdoorHash(seed, ri, i + 320)), zt = top - G.drop - .2 * outdoorHash(seed, ri, i + 330), zb = zt - hh;
        if (!clear(px - r, py - r, px + r, py + r, zb, zt)) continue;
        const tone = accent && (i + ri * 5) % look.accentEvery === look.accentEvery - 1 ? accent : leaf[(i + ri) % 3], hi = ri === 0 ? leafHi : leaf[(i + 1) % 4]; blob(px, py, zb, r, hh, ri === 0 ? 6 : 5, tone, hi, 4, seed + ri * 97 + i);
        if (outdoorHash(seed, ri, i + 340) < Q.hang && i % D.hang.every === 0 && room()) { const hl = D.hang.len[0] + (D.hang.len[1] - D.hang.len[0]) * outdoorHash(seed, ri, i + 350), sx = px + (outdoorHash(seed, ri, i + 360) - .5) * r, sy = py + (outdoorHash(seed, ri, i + 370) - .5) * r;
          if (clear(sx - .1, sy - .1, sx + .1, sy + .1, zb - hl, zb)) strand(sx, sy, zb + .1, hl, D.hang.w, leaf[2]); }
        if (outdoorHash(seed, ri, i + 380) < Q.fruit && i % D.fruit.every === 1 && room()) { const fc = accent || D.fruit.colors[(seed + i) % D.fruit.colors.length]; for (let k = 0; k < 3; k++) bead(px + (k - 1) * .12, py + (outdoorHash(seed, i, k) - .5) * .2, zb + .05 - k * .06, D.fruit.r, D.fruit.r * 1.4, fc, 7); } } }
    // knotted boughs: from the crown's corners out over the drop, each ending in leaves
    const nb = D.boughs.count[0] + Math.floor(outdoorHash(seed, 1, 400) * (D.boughs.count[1] - D.boughs.count[0] + 1));
    for (let i = 0; i < nb && room(); i++) { const c = (seed + i * 3) % 4, cx = c === 1 || c === 2 ? x1 : x0, cy = c >= 2 ? y1 : y0, ox = c === 1 || c === 2 ? 1 : -1, oy = c >= 2 ? 1 : -1, B = D.boughs, ex = cx + ox * B.reach * .72, ey = cy + oy * B.reach * .72, ez = top + B.rise * (.6 + .4 * outdoorHash(seed, i, 410));
      if (!clear(Math.min(cx, ex) - .3, Math.min(cy, ey) - .3, Math.max(cx, ex) + .3, Math.max(cy, ey) + .3, top - .4, ez + .7)) continue;
      const mx = (cx + ex) / 2, my = (cy + ey) / 2, mz = top + B.rise * .2; n = limbSolid(V, n, cx - ox * .15, cy - oy * .15, top - .35, mx, my, mz, B.r * 1.3, B.r, barkL); n = limbSolid(V, n, mx, my, mz, ex, ey, ez, B.r, B.r * .7, barkD);
      blob(ex, ey, ez - .35, .58, 1.05, 6, leaf[1], leafHi, 4, seed + 500 + i); }
    // on the deck: moss and leaf litter on each crown tile, a nest on a free corner, sap beads under the rim
    for (let j = 0; j < N && room(); j++) for (let i = 0; i < N && room(); i++) { const hs = outdoorHash(seed, i, j + 600); if (hs > Q.moss) continue; const x = x0 + i, y = y0 + j, M = D.moss, r = M.r[0] + (M.r[1] - M.r[0]) * outdoorHash(seed, i, j + 610);
      flat(x + .25 + .5 * outdoorHash(seed, i, j + 620), y + .25 + .5 * outdoorHash(seed, i, j + 630), zOf(x + .5, y + .5) + M.lift, r, 6, hs < .5 ? M.color : M.litter, seed + i * 7 + j); }
    if (outdoorHash(seed, 2, 700) < D.nest.chance && room()) { const corners = [[x0, y0], [x1 - 1, y0], [x1 - 1, y1 - 1], [x0, y1 - 1]], k = Math.floor(outdoorHash(seed, 3, 700) * 4);
      for (let q = 0; q < 4; q++) { const [tx, ty] = corners[(k + q) % 4]; if (objAt.has(`${tx},${ty}`)) continue; const nx = tx + (tx === x0 ? .32 : .68), ny = ty + (ty === y0 ? .32 : .68), nz = zOf(tx + .5, ty + .5), S = D.nest;
        const ring = (r, z) => { const o = []; for (let a = 0; a < 8; a++) o.push([nx + Math.cos(a * .785) * r, ny + Math.sin(a * .785) * r, z]); return o; }, A = ring(S.r, nz), B = ring(S.r * 1.12, nz + S.h), C = ring(S.r * .72, nz + S.h * .8);
        centre(nx, ny, nz + S.h * .4); for (let a = 0; a < 8; a++) { const b = (a + 1) % 8; n = pushQuad(V, n, A[a], A[b], B[b], B[a], S.twig, 5); n = pushQuad(V, n, B[a], B[b], C[b], C[a], S.twig.map((v) => v * .8), 5); }
        centre(nx, ny, nz - 1); for (let a = 0; a < 8; a++) n = pushTri(V, n, C[a], C[(a + 1) % 8], [nx, ny, nz + .03], S.twig.map((v) => v * .45), 5);
        for (let e = 0; e < 3; e++) bead(nx + (e - 1) * .1, ny + (e === 1 ? .08 : -.04), nz + .1, .065, .09, S.egg, 7); break; } }
    for (let i = 0; i < D.sap.count && room(); i++) { const side = (seed + i * 5) % 4, k = (.15 + .7 * outdoorHash(seed, i, 800)) * N, [px, py] = per(k)[side], out = [[0, -1], [1, 0], [0, 1], [-1, 0]][side], z = top - .6 - 2.2 * outdoorHash(seed, i, 810);
      bead(px + out[0] * .09, py + out[1] * .09, z, .07, .16, D.sap.color, 9); }
    // leaves under the branches' tips (and the leafy branch tiles), hanging below the deck
    if (Q.tips > 0) for (let y = Math.max(0, y0 - 9); y < Math.min(h, y1 + 9) && room(); y++) for (let x = Math.max(0, x0 - 9); x < Math.min(w, x1 + 9) && room(); x++) { const t = tileAt(x, y); if (!t?.canopy || t.kind === "canopyTrunk" || !t.leaves || t.blocked) continue;
      if (t.leaves < 2 && outdoorHash(x, y, 900) > Q.tips * .6) continue; const zt = walkZ(t, x, y) - D.tips.drop, T = D.tips, r = T.r * (t.leaves >= 2 ? 1 : .7), hh = T.h * (t.leaves >= 2 ? 1 : .7);
      const px = x + .5 + (outdoorHash(x, y, 910) - .5) * .4, py = y + .5 + (outdoorHash(x, y, 920) - .5) * .4; if (!clear(px - r, py - r, px + r, py + r, zt - hh, zt, t)) continue;
      blob(px, py, zt - hh, r, hh, 5, leaf[(x + y) % 3], leaf[3], 4, x * 31 + y); }
  }
  return n;
}
// The limbs swept (GREAT_TREE_DRESS.limbs): each run of greatTreeLimbPaths along a curve through its tiles' middles (a Catmull-Rom
// curve, falling back to the straight line wherever it would leave the two tiles it joins), its walkable top at outdoorSurfaceZ on
// the line and at either side, a bark body under it, a rounded tip where it ends free and a collar where it meets the trunk.
const LIMB_RING = [[-1, 0], [1, 0], [1, -.18], [.82, -.55], [.36, -.9], [-.36, -.9], [-.82, -.55], [-1, -.18]]; // across (× hw), down (× depth); the first edge is the walkable top
// The swept limbs alone, in a buffer of their own (tests; the scene builds them inside outdoorMesh). Pure.
export function outdoorLimbMesh(map, relief = null) { const cap = GREAT_TREE_DRESS.limbs.maxVerts[DRESS.quality], V = new Float32Array((cap + 400) * OUTDOOR_FLOATS), n = greatTreeLimbs(V, 0, map, relief, cap); return { data: V.subarray(0, n * OUTDOOR_FLOATS), verts: n }; }
function greatTreeLimbs(V, n, map, relief, cap) {
  const L = GREAT_TREE_DRESS.limbs, w = Math.max(1, Number(map.width) || 32), tiles = map.tiles || [], K = OUTDOOR.terrain.canopyLevel, seg = L.seg[DRESS.quality], start = n;
  const tileAt = (x, y) => { const X = Math.floor(x), Y = Math.floor(y); return X >= 0 && Y >= 0 && X < w && Y * w + X < tiles.length ? tiles[Y * w + X] : null; };
  const foot = (x, y) => relief ? outdoorSurfaceZ(relief, x, y) : (Number(tileAt(x, y)?.elev) || 0) * K;
  for (const p of greatTreeLimbPaths(map)) {
    if (n - start + (p.tiles.length * seg + 4) * 48 + 200 > cap) break;
    const C = p.tiles.map(([x, y]) => [x + .5, y + .5]), m = C.length, own = p.tiles[p.joinStart ? 1 : 0], t0 = tiles[own[1] * w + own[0]];
    const look = groveTreeLook(map) || TREES.looks[(Number(t0?.look) || 0) % TREES.looks.length], barkL = hex01(look.bark[0]), barkD = hex01(look.bark[1]), topC = barkL.map((v) => Math.min(1, v * 1.12 + .03));
    const S = [], at = (i) => C[Math.max(0, Math.min(m - 1, i))];
    for (let i = 0; i < m - 1; i++) for (let k = 0; k < seg; k++) { const u = k / seg, P0 = at(i - 1), P1 = at(i), P2 = at(i + 1), P3 = at(i + 2);
      const cr = (a, b, c, d) => .5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u * u + (-a + 3 * b - 3 * c + d) * u * u * u);
      let x = cr(P0[0], P1[0], P2[0], P3[0]), y = cr(P0[1], P1[1], P2[1], P3[1]); const tx = Math.floor(x), ty = Math.floor(y);
      if (!((tx === Math.floor(P1[0]) && ty === Math.floor(P1[1])) || (tx === Math.floor(P2[0]) && ty === Math.floor(P2[1])))) { x = P1[0] + (P2[0] - P1[0]) * u; y = P1[1] + (P2[1] - P1[1]) * u; } // never over another tile
      S.push([x, y]); }
    S.push(C[m - 1]);
    if (m === 1) { const [x, y] = C[0]; S.length = 0; S.push([x, y - .3], [x, y + .3]); } // a single tile (a perch): a short stub across it
    const rings = [], N = S.length;
    for (let i = 0; i < N; i++) { const a = S[Math.max(0, i - 1)], b = S[Math.min(N - 1, i + 1)]; let dx = b[0] - a[0], dy = b[1] - a[1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const sx = -dy, sy = dx, [x, y] = S[i], zc = foot(x, y), k = i / Math.max(1, N - 1), free = !p.joinEnd && k > .6 ? (k - .6) / .4 : 0, D = L.depth[0] + (L.depth[1] - L.depth[0]) * Math.min(1, free);
      const side = (sgn) => { const qx = x + sx * L.hw * sgn, qy = y + sy * L.hw * sgn, q = tileAt(qx, qy); return q && outdoorLimbSwept(q) && Math.abs(foot(qx, qy) - zc) < .3 ? foot(qx, qy) : zc; };
      const zl = side(-1), zr = side(1);
      rings.push({ x, y, z: zc, pts: LIMB_RING.map(([u, v], j) => j < 2 ? [x + sx * L.hw * u, y + sy * L.hw * u, j === 0 ? zl : zr] : [x + sx * L.hw * u, y + sy * L.hw * u, zc + v * D]) }); }
    for (let i = 0; i + 1 < rings.length; i++) { const A = rings[i].pts, B = rings[i + 1].pts; centre((rings[i].x + rings[i + 1].x) / 2, (rings[i].y + rings[i + 1].y) / 2, (rings[i].z + rings[i + 1].z) / 2 - .35);
      for (let j = 0; j < 8; j++) { const q = (j + 1) % 8; n = pushQuad(V, n, A[j], A[q], B[q], B[j], j === 0 ? topC : j >= 3 && j <= 5 ? barkD : barkL, 5); } }
    // the ends: a free end is closed with a rounded tip; an end against the trunk gets a collar of bark
    for (const [ri, dir] of [[0, -1], [rings.length - 1, 1]]) { const R0 = rings[ri], joined = dir < 0 ? p.joinStart : p.joinEnd; if (joined) continue;
      const nb = rings[Math.max(0, Math.min(rings.length - 1, ri - dir))], ex = R0.x - nb.x, ey = R0.y - nb.y, el = Math.hypot(ex, ey) || 1, tx0 = R0.x + ex / el * .12, ty0 = R0.y + ey / el * .12, tq = tileAt(tx0, ty0), tip = [tx0, ty0, tq && outdoorLimbSwept(tq) && Math.abs(foot(tx0, ty0) - R0.z) < .3 ? foot(tx0, ty0) : R0.z];
      centre(R0.x - ex / el * .2, R0.y - ey / el * .2, R0.z - .3); for (let j = 0; j < 8; j++) n = pushTri(V, n, R0.pts[j], R0.pts[(j + 1) % 8], tip, j === 0 ? topC : barkD, 5);
      const T = p.tiles[dir < 0 ? 0 : p.tiles.length - 1]; let trunk = null; for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = tileAt(T[0] + dx + .5, T[1] + dy + .5); if (q?.kind === "canopyTrunk") trunk = [dx, dy]; }
      if (trunk) { const cx = T[0] + .5 + trunk[0] * .5, cy = T[1] + .5 + trunk[1] * .5, zt = R0.z - .5, Cl = L.collar, sides = 6, rr = (k2, z, ph) => { const o = []; for (let q = 0; q < sides; q++) { const a = ph + q / sides * 6.2832; o.push([cx + Math.cos(a) * Cl.r * k2, cy + Math.sin(a) * Cl.r * k2 * .9, z]); } return o; };
        const A = rr(.9, zt, 0), B = rr(.6, zt - Cl.h * .6, .3); centre(cx, cy, zt - Cl.h * .4); for (let q = 0; q < sides; q++) { const q2 = (q + 1) % sides; n = pushQuad(V, n, A[q], A[q2], B[q2], B[q], barkD, 5); n = pushTri(V, n, B[q2], B[q], [cx, cy, zt - Cl.h], barkD, 5); } } }
  }
  return n;
}
// a tapering square limb of bark from (ax, ay, az) to (bx, by, bz), half widths r0 and r1 (the solids' own: outward normals)
function limbSolid(V, n, ax, ay, az, bx, by, bz, r0, r1, col) {
  const dx = bx - ax, dy = by - ay, dz = bz - az, L = Math.hypot(dx, dy, dz) || 1, fx = dx / L, fy = dy / L, fz = dz / L; let ux = -fy, uy = fx; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul;
  const vx = -fz * uy, vy = fz * ux, vz = fx * uy - fy * ux, ring = (x, y, z, r) => [[x + (ux + vx) * r, y + (uy + vy) * r, z + vz * r], [x + (-ux + vx) * r, y + (-uy + vy) * r, z + vz * r], [x + (-ux - vx) * r, y + (-uy - vy) * r, z - vz * r], [x + (ux - vx) * r, y + (uy - vy) * r, z - vz * r]];
  const A = ring(ax, ay, az, r0), B = ring(bx, by, bz, r1); centre((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2);
  for (let k = 0; k < 4; k++) { const j = (k + 1) % 4; n = pushQuad(V, n, A[k], A[j], B[j], B[k], col, 5); }
  return pushQuad(V, n, B[0], B[1], B[2], B[3], col, 5); }
// ---------------------------------------------------------------------------------------------- the heightfield
// How tall one of this tile's levels is drawn in Close View (OUTDOOR.terrain): a ground level, a great tree's, or a great
// building roof's own lift (the ordinary view's).
export function outdoorLevelHeight(t) { const T = OUTDOOR.terrain; return t?.canopy ? T.canopyLevel : t?.roofLift ? LIFT_PER_LEVEL * tileLiftScale(t) : T.level; }
// The towering structures of a section (OUTDOOR.towering), from its great buildings' records: `level` a tile's drawn level
// height where it is one of theirs (0: its own, outdoorLevelHeight), `wall` a blocked tile's drawn height where it is one of
// their walls standing from the ground (0: the outcrop's own), `top` the structure's drawn top over its tiles (for the air and
// the clouds), `any` how many tiles are theirs. Cached per map and signature; pure.
const TOWERS = new WeakMap();
const towerScale = (o) => { const S = OUTDOOR.towering.scale; return o?.pentagon ? S.pentagon : o?.castle ? S.castle : o?.compound ? S.tower : 0; };
export function outdoorTowering(map, sig = outdoorSignature(map)) {
  if (!map || typeof map !== "object") return null; const known = TOWERS.get(map); if (known && known.sig === sig) return known;
  const w = Math.max(1, Number(map.width) || 32), tiles = map.tiles || [], h = Math.max(1, Number(map.height) || Math.floor(tiles.length / w)), T = OUTDOOR.towering;
  const level = new Float32Array(w * h), wall = new Float32Array(w * h), top = new Float32Array(w * h); let any = 0, climb = false;
  for (let i = 0; i < w * h; i++) if (tiles[i]?.towerClimb) { climb = true; break; }
  const inMap = (c) => c && c.x >= 0 && c.y >= 0 && c.x < w && c.y < h;
  for (const o of map.objects || []) { const X = towerScale(o); if (!(X > 1) || o.kind !== "greatBuilding" || !Array.isArray(o.blocks)) continue;
    for (const b of o.blocks) { if (o.compound && b.part !== "t") continue; const capped = climb && b.part === "t" && !o.pentagon, Xb = o.castle && b.part === "t" ? X * T.scale.keep : X, H = (Number(b.faceH) || 1) * Xb;
      for (const c of b.cells || []) { if (!inMap(c)) continue; const i = c.y * w + c.x, t = tiles[i]; if (!t) continue;
        if (t.blocked && !((Number(t.elev) || 0) > 0)) { wall[i] = Math.max(wall[i], H); top[i] = Math.max(top[i], H); any++; }
        else if (t.roofLift) { const k = LIFT_PER_LEVEL * tileLiftScale(t) * Xb; level[i] = capped ? Math.min(k, T.climbStep) : k; top[i] = Math.max(top[i], level[i] * (Number(t.elev) || 0)); any++; } } }
    if (o.pentagon) { let roof = 0; /* the roof's parapet, balconies and stair stand outside the rings' cells: the same scale */
      for (let i = 0; i < w * h; i++) { const t = tiles[i]; if (!t?.roofLift || !(t.pentRoof || t.pentParapet || t.pentBalcony || t.pentStair > 0)) continue; level[i] = LIFT_PER_LEVEL * tileLiftScale(t) * X; roof = Math.max(roof, level[i] * (Number(t.elev) || 0)); any++; }
      for (let i = 0; i < w * h; i++) if (level[i] > 0 && (tiles[i].pentBalcony || tiles[i].pentStair > 0)) top[i] = roof; else if (level[i] > 0 && !top[i]) top[i] = roof; } }
  if (GREAT_TREE_DRESS.air && map.canopy && Number(map.canopy.top) > 0) { const crown = Math.max(Number(map.canopy.top) || 0, ...(map.canopy.trees || []).map((t) => Number(t?.top) || 0)) * OUTDOOR.terrain.canopyLevel; // a great tree's air (GREAT_TREE_DRESS.air): its crown is a towering top
    for (let i = 0; i < w * h; i++) if (tiles[i]?.canopy && !tiles[i].blocked) { top[i] = Math.max(top[i], crown); any++; } }
  if (climb) { let k = 0, t0 = 0; for (let i = 0; i < w * h; i++) if (level[i] > 0 && !tiles[i].pentagon && !tiles[i].pentRoof) { k = Math.max(k, level[i]); t0 = Math.max(t0, top[i]); }
    if (k > 0) for (let i = 0; i < w * h; i++) if (tiles[i]?.towerClimb) { level[i] = k; top[i] = t0; any++; } } // a climb's ledges share the tower's level
  const out = { sig, level, wall, top, any }; TOWERS.set(map, out); return out;
}
// The air and the cloud deck of a towering structure for a frame (OUTDOOR.towering drop, rise, tint, clouds), written into F
// (close-view-gl.ts GLF: tower, towerR, towerC, deck, deckP, deckC, deckS). R: the section's relief; (x, y) the feet and z
// their drawn ground; sky: the section's sky (outdoorSky). The drop's strength eases (TOWER_AIR, per frame and never saved);
// with reduced motion the deck holds still. Nothing allocated.
export const TOWER_AIR = { map: null, k: 0, z: 0, t: NaN };
export function outdoorTowerAir(F, map, R, x, y, z, sky, now, reduce = false, quality = "balanced") {
  const T = OUTDOOR.towering, tw = R?.tower; F.tower.fill(0); F.towerR.fill(0); F.deck.fill(0);
  if (!tw?.any || !sky) { TOWER_AIR.map = null; TOWER_AIR.k = 0; TOWER_AIR.t = now; return 0; }
  const tx = Math.floor(x), ty = Math.floor(y), i = tx >= 0 && ty >= 0 && tx < R.w && ty < R.h ? ty * R.w + tx : -1, top = i >= 0 ? tw.top[i] : 0, D = T.drop;
  const s = top > 0 ? Math.max(0, Math.min(1, (z - D.onFrom * top) / Math.max(1e-3, (D.onFull - D.onFrom) * top))) : 0, want = s * s * (3 - 2 * s);
  const dt = Number.isFinite(TOWER_AIR.t) ? Math.max(0, Math.min(.25, (now - TOWER_AIR.t) / 1000)) : 0;
  if (TOWER_AIR.map !== map) { TOWER_AIR.map = map; TOWER_AIR.k = want; } else TOWER_AIR.k += (want - TOWER_AIR.k) * (1 - Math.exp(-dt / D.tau));
  TOWER_AIR.t = now; const k = TOWER_AIR.k < 1e-3 ? 0 : TOWER_AIR.k, C = T.clouds;
  if (want > 0) TOWER_AIR.z = Math.min(z - C.clear, z * C.at); // the deck: under the feet on the top, held while the air fades out
  if (k > 0) { const push = D.fogPush * k * TOWER_AIR.z / Math.max(.05, C.at); F.fogNear += push; F.fogFar += push; F.fogP[0] = F.fogNear; F.fogP[1] = F.fogFar; } // the deck's height over at: the feet's
  F.tower[0] = D.k * k; F.tower[1] = D.from; F.tower[2] = D.full; F.towerR[0] = T.rise.k; F.towerR[1] = T.rise.from; F.towerR[2] = T.rise.full;
  const fog = sky.horizon, zen = sky.zenith || fog, cl = sky.cloud || fog, A = T.air; for (let c = 0; c < 3; c++) { const air = fog[c] + (zen[c] - fog[c]) * A.blue; F.towerC[c] = air + (1 - air) * T.tint;
    F.deckC[c] = Math.min(1, cl[c] * A.cloudLit + A.cloudLift); F.deckS[c] = air * A.shade + cl[c] * (1 - A.shade) * .5; }
  if (k > 0 && (C.tiers[quality] ?? C.tiers.balanced) > 0 && TOWER_AIR.z > 0) { F.deck[0] = TOWER_AIR.z; F.deck[1] = C.radius; F.deck[2] = C.alpha * k; F.deck[3] = reduce ? 0 : now / 1000 * C.drift * C.scale; }
  F.deckP[0] = C.cover; F.deckP[1] = C.soft; F.deckP[2] = C.scale; F.deckP[3] = C.edge;
  return k;
}
// Great trees, round 6 (GREAT_TREE_DRESS.polish): once a frame on a section with a great tree, the uniforms of its polish: the
// leaves' sway (F.sway: amplitude, time in seconds, frequency, on; off with reduced motion), the dapple and the shade under a deck
// (F.canopyFx: dapple strength, the lowest height it reaches (the lowest deck less two levels), the shade, the dapple's drift; the
// dapple is off on the low tier), and the air far below its top drawn toward the deep blue-green (F.towerC, set by outdoorTowerAir
// just before). Nothing allocated; zeros off a great tree.
export function greatTreeAir(F, map, now, reduce = false, quality = "balanced") {
  F.sway.fill(0); F.canopyFx.fill(0); const c = map?.canopy; if (!c || !(Number(c.top) > 0) || !Array.isArray(map.canopyDecks) || !map.canopyDecks.length) return false;
  const P = GREAT_TREE_DRESS.polish, K = OUTDOOR.terrain.canopyLevel, t = now / 1000; let lo = Infinity; for (const d of map.canopyDecks) { const L = Number(d?.level); if (L < lo) lo = L; }
  if (!reduce) { F.sway[0] = P.sway.amp; F.sway[1] = t % 3600; F.sway[2] = P.sway.freq; F.sway[3] = 1; }
  if (quality !== "low") { F.canopyFx[0] = P.shade.dapple; F.canopyFx[1] = (lo - 2) * K; F.canopyFx[2] = P.shade.under; F.canopyFx[3] = reduce ? 0 : (t * P.shade.drift) % 1000; }
  const GL = groveLookOf(map)?.air; if (GL && quality !== "low") { F.canopyFx[0] = GL.dapple; F.canopyFx[2] = GL.under; } // a Grove Ascent's look pass: its dapple and shade
  if (F.tower[0] > 0) for (let k = 0; k < 3; k++) F.towerC[k] += ((GL ? GL.deep[k] : P.deep[k]) - F.towerC[k]) * (GL ? GL.deepMix : P.deepMix);
  return true;
}
// CANOPY_BANDS (Tim, 2026-12-28: "the top of the canopy shouldn't be visible when you're on the ground, and most of the winding branches
// too, until you start climbing... at the top you shouldn't see the bottom, just clouds beneath you. Two separate levels"). Presentation
// only, every great tree and grove already found (nothing generated changes; collision is the game's): once a frame, after
// outdoorTowerAir, the air of a great tree's section is set by the band her height is in, through the towering air's own uniforms
// (close-view-gl.ts towerAir, which every solid, the ground and the creatures take):
// - ground (a Grove Ascent only; the open world keeps its look on the ground): what stands more than `above` over the eye fades out
//   into the air, so the climb's first stretch stands clear and the canopy far overhead is not drawn;
// - climbing: a band round her height: the branches and decks within it, what is far over her and far under her faded;
// - top (on the canopy layer, from `topFrom` levels under its lowest deck): everything more than `below` under the eye is lost in the
//   air and a cloud deck lies `clouds.under` under the lowest deck.
// Each band's numbers are blended by her height (smoothstep over `ground.to` and `top.from`) and eased in time (`tau`), so nothing pops.
// A grove's goal (its warden's crown, or the root hollow of a descent) is kept (`keep.r` round it never fades): it reads as a beacon
// through the air. Distances are Close View units over or under the eye. Nothing allocated: the frame's arrays are written in place.
export const CANOPY_BANDS = f({ version: 1, tau: .45, cap: .97,
  ground: f({ to: f([1.2, 4]), above: f([6, 14]), k: 1 }),
  climb: f({ above: f([9, 18]), below: f([12, 26]), k: 1, belowK: .85 }),
  top: f({ from: f([3, .5]), below: f([2.5, 9]), k: 1, clouds: f({ under: 3.5, radius: 46, alpha: .92, cover: .26 }) }),
  keep: f({ r: 3.2, lift: 1 }) });
const BANDS = { map: null, lo: NaN, w: new Float32Array(3), t: NaN };
const bandSmooth = (a, b, x) => { const s = Math.max(0, Math.min(1, (x - a) / ((b - a) || 1e-6))); return s * s * (3 - 2 * s); };
export function canopyBands(F, map, level, now, reduce = false, quality = "balanced") {
  F.keep.fill(0); const c = map?.canopy, decks = Array.isArray(map?.canopyDecks) ? map.canopyDecks : null;
  if (!c || !(Number(c.top) > 0) || !decks?.length || !Number.isFinite(level)) { BANDS.map = null; return 0; }
  const B = CANOPY_BANDS, K = OUTDOOR.terrain.canopyLevel, grove = !!map.groveAscent;
  if (BANDS.map !== map) { let lo = Infinity; for (const d of decks) if ((Number(d?.tier) || 0) === 0 && Number(d?.level) < lo) lo = Number(d.level); BANDS.lo = Number.isFinite(lo) ? lo : Number(c.top); }
  const top = bandSmooth(BANDS.lo - B.top.from[0], BANDS.lo - B.top.from[1], level), up = bandSmooth(B.ground.to[0], B.ground.to[1], level), ground = grove ? (1 - up) * (1 - top) : 0, climb = Math.max(0, (grove ? 1 : up) - top - ground); // the open world on its floor: neither (its own look)
  const dt = Number.isFinite(BANDS.t) ? Math.max(0, Math.min(.25, (now - BANDS.t) / 1000)) : 0, e = BANDS.map !== map || reduce ? 1 : 1 - Math.exp(-dt / B.tau), W = BANDS.w;
  if (BANDS.map !== map) { W[0] = ground; W[1] = climb; W[2] = top; } else { W[0] += (ground - W[0]) * e; W[1] += (climb - W[1]) * e; W[2] += (top - W[2]) * e; }
  BANDS.map = map; BANDS.t = now; const g0 = W[0], c0 = W[1], t0 = W[2], tw = OUTDOOR.towering;
  if (!(F.towerC[0] + F.towerC[1] + F.towerC[2] > 0)) for (let k = 0; k < 3; k++) F.towerC[k] = F.fog[k]; // no towering air set: the fog's own colour
  // above the eye: the ground band's near cut and the climb's wider one (the top has nothing over it to hide)
  const aw = g0 + c0; if (aw > 1e-3) { F.towerR[0] = (g0 * B.ground.k + c0 * B.climb.k); F.towerR[1] = (g0 * B.ground.above[0] + c0 * B.climb.above[0]) / aw; F.towerR[2] = (g0 * B.ground.above[1] + c0 * B.climb.above[1]) / aw; F.towerR[3] = B.cap; }
  else F.towerR.fill(0);
  // below the eye: the climb's wide band, the top's close one
  const bw = c0 + t0; if (bw > 1e-3) { const k = c0 * B.climb.belowK + t0 * B.top.k; if (k > F.tower[0]) { F.tower[0] = k; F.tower[1] = (c0 * B.climb.below[0] + t0 * B.top.below[0]) / bw; F.tower[2] = (c0 * B.climb.below[1] + t0 * B.top.below[1]) / bw; } F.tower[3] = B.cap; }
  // the cloud deck under the canopy, on the top band (the towering deck's numbers, denser and nearer)
  const CL = B.top.clouds, TC = tw.clouds; if (t0 > 1e-3 && (TC.tiers[quality] ?? TC.tiers.balanced) > 0) { F.deck[0] = BANDS.lo * K - CL.under; F.deck[1] = CL.radius; F.deck[2] = CL.alpha * t0; F.deck[3] = reduce ? 0 : now / 1000 * TC.drift * TC.scale; F.deckP[0] = CL.cover; F.deckP[1] = TC.soft; F.deckP[2] = TC.scale; F.deckP[3] = TC.edge; }
  // the goal kept: a grove's warden crown (an ascent) or root hollow (a descent)
  const goal = grove ? map.groveAscent.goal : null; if (goal && Number.isFinite(Number(goal.x))) { F.keep[0] = Number(goal.x) + .5; F.keep[1] = Number(goal.y) + .5; F.keep[2] = (Number(goal.level) || 0) * K + B.keep.lift; F.keep[3] = B.keep.r; }
  return t0 > g0 && t0 > c0 ? 3 : g0 > c0 ? 1 : 2;
}
// close-view-gl.ts towerAir's fade at a point P (x, y, z) seen from an eye at height eyeZ, from the frame's arrays: 0 drawn as it is,
// up to the cap (0.9 unless a band sets it) lost in the air. Its twin, for tests and probes. Pure.
export function canopyBandFade(F, eyeZ, x, y, z) {
  const ss = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / ((b - a) || 1e-6))); return t * t * (3 - 2 * t); }, d = eyeZ - z;
  let k = F.tower[0] * ss(F.tower[1], F.tower[2], d) + F.towerR[0] * ss(F.towerR[1], F.towerR[2], -d); const cap = Math.max(F.tower[3], F.towerR[3]);
  if (F.keep[3] > 0) k *= ss(F.keep[3] * .6, F.keep[3], Math.hypot(x - F.keep[0], y - F.keep[1], z - F.keep[2])); return Math.max(0, Math.min(cap > 0 ? cap : .9, k));
}
// How tall one level of the tile at index i is drawn (a towering structure's, else outdoorLevelHeight). Pure.
export function outdoorTileLevel(R, map, i) { const k = R?.tower?.level?.[i]; return k > 0 ? k : outdoorLevelHeight(map?.tiles?.[i]); }
export const outdoorPit = (t) => !!t && (t.chasm === true || OUTDOOR.pitKinds.test(String(t.kind || "")));
// A section's relief: each tile's top (in tiles of height), and each tile corner's height for the ramps. Cached per map and
// signature; pure. A pit's top is -pitDepth; water's is its bank's less waterDrop.
const RELIEFS = new WeakMap();
export function outdoorRelief(map) {
  if (!map || typeof map !== "object") return null; const sig = outdoorSignature(map), known = RELIEFS.get(map); if (known && known.sig === sig) return known;
  const w = Math.max(1, Number(map.width) || 32), tiles = map.tiles || [], h = Math.max(1, Number(map.height) || Math.floor(tiles.length / w)), T = OUTDOOR.terrain;
  const top = new Float32Array(w * h), ramp = new Uint8Array(w * h), corner = new Float32Array((w + 1) * (h + 1)), tower = outdoorTowering(map, sig), TL = tower.level;
  for (let i = 0; i < w * h; i++) { const t = tiles[i], k = TL[i] > 0 ? TL[i] : outdoorLevelHeight(t), e = Number(t?.elev) || 0;
    if (outdoorPit(t)) top[i] = -T.pitDepth; else if (t?.slope) { ramp[i] = 1; top[i] = (e - .5) * k; } else top[i] = e * k - (isWater(t) ? T.waterDrop : 0); }
  // a ramp's corners take the mean of the level tops round them, held between its foot and its head
  for (let cy = 0; cy <= h; cy++) for (let cx = 0; cx <= w; cx++) { let sum = 0, n = 0, lo = Infinity, hi = -Infinity;
    for (let j = -1; j <= 0; j++) for (let i = -1; i <= 0; i++) { const x = cx + i, y = cy + j; if (x < 0 || y < 0 || x >= w || y >= h) continue; const q = y * w + x;
      if (ramp[q]) { const t = tiles[q], k = TL[q] > 0 ? TL[q] : outdoorLevelHeight(t), e = Number(t?.elev) || 0; lo = Math.min(lo, (e - 1) * k); hi = Math.max(hi, e * k); } else if (top[q] > -T.pitDepth + 1e-6) { sum += top[q]; n++; } }
    let z = n ? sum / n : (lo + hi) / 2; if (hi > -Infinity) z = Math.max(lo, Math.min(hi, n ? z : (lo + hi) / 2)); corner[cy * (w + 1) + cx] = Number.isFinite(z) ? z : 0; }
  const own = treeWalkCorners(tiles, w, h, top, ramp);
  const R = { sig, w, h, top, ramp, corner, tower, own, limbSurf: Array.isArray(map.canopyPaths) ? canopyLimbSurface(map) : null, limbSurfs: Array.isArray(map.canopyPaths) ? Array.from({ length: Math.max(1, canopyTierCount(map)) }, (_, t) => canopyLimbSurface(map, t)) : null }; RELIEFS.set(map, R); return R;
}
// A great tree's limbs as one walkway (Tim, 2026-12-23: "nothing about climbing this tree is stable... moving around is a little
// bit wonky"). The shared ramp corners above average every level top round a corner, so a limb beside the trunk or the ground was
// drawn twisted (a branch tile 4 levels from corner to corner beside the crown), its slopes mostly flat at the lower level, and
// the step onto a knot or the crown a ledge of 1 to 2 levels (the feet popped up 1.8 in one frame). A great tree's walkway tile
// (`canopy`, not the trunk) takes corners of its own instead (`own`, four a tile: north-west, north-east, south-east, south-west):
// each the mean of the level heights (level × canopyLevel, the height the game stands it at) of its group round that corner: the
// wood tiles there joined to it edge to edge, each step within `TREE_WALK.reach` levels. Every tile of a group finds the same set, so a run of limb is one continuous ramp, a knot
// turns it without a seam and the last tile meets the crown half a level under it. The trunk and the crown stay flat; the
// ground never pulls a limb down. Drawing only: the game's levels, steps and falls are unchanged. Pure; once per relief.
export const TREE_WALK = Object.freeze({ reach: 1 });
function treeWalkCorners(tiles, w, h, top, ramp) {
  let any = false; for (let i = 0; i < w * h; i++) if (tiles[i]?.canopy && tiles[i].kind !== "canopyTrunk") { any = true; break; }
  if (!any) return null;
  const T = OUTDOOR.terrain, own = new Float32Array(w * h * 4), lv = (t) => (Number(t?.elev) || 0);
  const wood = (x, y) => { if (x < 0 || y < 0 || x >= w || y >= h) return null; const t = tiles[y * w + x]; return t?.canopy && !t.blocked ? t : null; };
  // round a corner (cx, cy) the four tiles in a ring: north-west, north-east, south-east, south-west; each joins the next when both
  // are wood within `reach` levels. A tile's corner is the mean of the level heights of its group (the tiles joined to it).
  const ring = [[-1, -1], [0, -1], [0, 0], [-1, 0]], Q = [null, null, null, null], G = [0, 0, 0, 0];
  const cornerOf = (cx, cy, k) => { for (let j = 0; j < 4; j++) Q[j] = wood(cx + ring[j][0], cy + ring[j][1]);
    for (let j = 0; j < 4; j++) G[j] = j; // groups: joined neighbours round the ring take the lower index, twice round
    for (let pass = 0; pass < 2; pass++) for (let j = 0; j < 4; j++) { const n = (j + 1) % 4; if (Q[j] && Q[n] && Math.abs(lv(Q[j]) - lv(Q[n])) <= TREE_WALK.reach) { const g = Math.min(G[j], G[n]); for (let q = 0; q < 4; q++) if (G[q] === G[j] || G[q] === G[n]) G[q] = g; } }
    let sum = 0, n = 0; for (let j = 0; j < 4; j++) if (Q[j] && G[j] === G[k]) { sum += lv(Q[j]); n++; } return sum / n * T.canopyLevel; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, t = tiles[i]; if (!t?.canopy || t.blocked || t.kind === "canopyTrunk" || !(lv(t) > 0)) continue;
    own[i * 4] = cornerOf(x, y, 2); own[i * 4 + 1] = cornerOf(x + 1, y, 3); own[i * 4 + 2] = cornerOf(x + 1, y + 1, 0); own[i * 4 + 3] = cornerOf(x, y + 1, 1); // the tile is the ring's SE, SW, NW, NE member at its NW, NE, SE, SW corner
    ramp[i] = 2; top[i] = (own[i * 4] + own[i * 4 + 1] + own[i * 4 + 2] + own[i * 4 + 3]) / 4; }
  return own;
}
// The ground's height under (x, y) for what stands there (0 over a pit: what crosses one flies or falls). Pure.
export function outdoorSurfaceZ(R, x, y) {
  if (!R) return 0; const tx = Math.floor(x), ty = Math.floor(y); if (tx < 0 || ty < 0 || tx >= R.w || ty >= R.h) return 0; const i = ty * R.w + tx;
  if (!R.ramp[i]) return R.top[i] < -1 ? 0 : Math.max(0, R.top[i]) + Math.min(0, R.top[i]);
  const fx = x - tx, fy = y - ty;
  if (R.ramp[i] === 2) { const o = R.own, k = i * 4; return (o[k] * (1 - fx) + o[k + 1] * fx) * (1 - fy) + (o[k + 3] * (1 - fx) + o[k + 2] * fx) * fy; } // a great tree's walkway (TREE_WALK)
  const W = R.w + 1, c = R.corner, a = c[ty * W + tx], b = c[ty * W + tx + 1], d = c[(ty + 1) * W + tx], e = c[(ty + 1) * W + tx + 1];
  return (a * (1 - fx) + b * fx) * (1 - fy) + (d * (1 - fx) + e * fx) * fy;
}
// The heightfield as triangles (OUTDOOR_FLOATS a vertex: position, normal, the tile's colour, kind: 0 a top, 1 a cliff
// face, 2 a pit's wall, 3 a pit's floor). Each tile's top, and a face down every edge where it stands above its neighbour
// (or the section's edge, down to the ground beyond). Pure.
// A great tree's branch or leaf pad: it floats, held by a limb from the trunk, with nothing under it. Pure.
export const outdoorFloating = (t) => !!t && (t.canopy === true && t.kind !== "canopyTrunk" || t.towerStep === true || t.karstSpan === true && t.kind === "lianaSkyBridge" || t.citySpan === true && t.kind === "citySkyBridge") && !t.blocked && (Number(t.elev) || 0) > 0; // a tall tower's steps float too (tall-towers.ts); and a liana bridge between karst towers (landscape.ts KARST_V33)
// A great tree's limb tile (GREAT_TREE_DRESS.limbs): the heightfield draws only the shade under it; the limb itself is the swept
// branch in the solids (greatTreeLimbs), its walkable top at the tile's own corner heights (TREE_WALK). Pure.
export const outdoorLimbSwept = (t) => !!t && t.canopy === true && t.kind !== "canopyTrunk" && !t.blocked && (Number(t.elev) || 0) > 0;
export function outdoorTerrainMesh(map, R = outdoorRelief(map)) {
  if (!R) return { data: new Float32Array(0), verts: 0 }; const { w, h, top, ramp, corner } = R, tiles = map.tiles || [], W = w + 1, Tr = OUTDOOR.terrain, TT = R.tower?.any ? R.tower.level : null, towerFace = TT ? OUTDOOR.towering.face.minDrop : 0;
  if (w * h > Tr.maxTiles) return { data: new Float32Array(0), verts: 0 };
  const float = new Uint8Array(w * h); let floats = 0; for (let i = 0; i < w * h; i++) if (outdoorFloating(tiles[i])) { float[i] = 1; floats++; }
  const trunks = []; if (floats) for (let i = 0; i < w * h; i++) if (tiles[i]?.kind === "canopyTrunk") trunks.push(i);
  const V = new Float32Array((w * h * 30 + floats * 66) * OUTDOOR_FLOATS); let n = 0;
  const put = (p, nx, ny, nz, c, k) => { const o = n * OUTDOOR_FLOATS; V[o] = p[0]; V[o + 1] = p[1]; V[o + 2] = p[2]; V[o + 3] = nx; V[o + 4] = ny; V[o + 5] = nz; V[o + 6] = c[0]; V[o + 7] = c[1]; V[o + 8] = c[2]; V[o + 9] = k; n++; };
  const tri = (a, b, c, col, k) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; if (nz < 0) { nx = -nx; ny = -ny; nz = -nz; } put(a, nx, ny, nz, col, k); put(b, nx, ny, nz, col, k); put(c, nx, ny, nz, col, k); };
  const own = R.own, zc = (i, x, y) => ramp[i] === 2 ? own[i * 4 + (y > Math.floor(i / w) ? (x > i % w ? 2 : 3) : (x > i % w ? 1 : 0))] : ramp[i] ? corner[y * W + x] : top[i]; // TREE_WALK: a walkway tile's own corners
  const SIDES = [[0, -1, 0, 0, 1, 0], [1, 0, 1, 0, 1, 1], [0, 1, 1, 1, 0, 1], [-1, 0, 0, 1, 0, 0]]; // neighbour, then the edge's ends (counter-clockwise from above)
  const open = map.skyGrand ? skySeaSkirt(tiles, w, h, SKY_PROPS.seaReach) : null; // Skylands v3: the cloud sea only near the islands; beyond it the sky shows through
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x, t = tiles[i]; if (outdoorOutcrop(t) || (open && !open[i])) continue; // an outcrop's own solid covers it
    const col = hex01(tileHex(map, drawnKind(t))), pit = top[i] < -OUTDOOR.terrain.pitDepth + 1e-6;
    const a = [x, y, zc(i, x, y)], b = [x + 1, y, zc(i, x + 1, y)], c = [x + 1, y + 1, zc(i, x + 1, y + 1)], d = [x, y + 1, zc(i, x, y + 1)];
    if (outdoorLimbSwept(t)) { const g = [.32, .3, .24].map((v, k) => v * Tr.shade + (col[k] * .1)); put([x, y, 0], 0, 0, 1, g, 5); put([x + 1, y, 0], 0, 0, 1, g, 5); put([x + 1, y + 1, 0], 0, 0, 1, g, 5); put([x, y, 0], 0, 0, 1, g, 5); put([x + 1, y + 1, 0], 0, 0, 1, g, 5); put([x, y + 1, 0], 0, 0, 1, g, 5); continue; } // a great tree's limb: only its shade here (the swept branch is in the solids: no slab, no strut to the trunk)
    tri(a, b, c, col, pit ? 3 : 0); tri(a, c, d, col, pit ? 3 : 0);
    const fl = float[i] === 1;
    if (fl) floatingParts(x, y, a, b, c, d, col, t);
    for (const [dx, dy, ax, ay, bx, by] of SIDES) { const X = x + dx, Y = y + dy, inside = X >= 0 && Y >= 0 && X < w && Y < h, j = Y * w + X;
      const za = zc(i, x + ax, y + ay), zb = zc(i, x + bx, y + by); let qa, qb; // the neighbour's height along the same edge
      if (!inside) { qa = qb = 0; } else if (outdoorOutcrop(tiles[j])) continue; else if (float[j]) { qa = qb = 0; } /* a branch beside: the face goes down to the ground behind it */ else { qa = zc(j, x + ax, y + ay); qb = zc(j, x + bx, y + by); }
      if (fl) { qa = Math.max(qa, za - Tr.deck); qb = Math.max(qb, zb - Tr.deck); } // a branch's edge is only its deck's thickness
      if (za <= qa + .005 && zb <= qb + .005) continue; const lowA = Math.min(qa, za), lowB = Math.min(qb, zb), k = Math.min(qa, qb) < -.5 ? 2 : map.skyGrand ? 7 : t?.wallKind === "hive" && t?.wallwright ? 8 : (towerFace && TT[i] > 0 && Math.max(za, zb) - Math.min(qa, qb) >= towerFace) || t?.wallwright ? 6 : 1, cc = inside && Math.min(qa, qb) < -.5 ? col : col; // 6: a towering structure's masonry face (OUTDOOR.towering.face)
      const P0 = [x + ax, y + ay, lowA], P1 = [x + bx, y + by, lowB], P2 = [x + bx, y + by, zb], P3 = [x + ax, y + ay, za];
      put(P0, dx, dy, 0, cc, k); put(P1, dx, dy, 0, cc, k); put(P2, dx, dy, 0, cc, k); put(P0, dx, dy, 0, cc, k); put(P2, dx, dy, 0, cc, k); put(P3, dx, dy, 0, cc, k); } }
  // a branch: its deck's underside, the shaded ground below it, and the limb that holds it, from the nearest trunk
  function floatingParts(x, y, a, b, c, d, col, t) {
    const dk = Tr.deck, bark = col.map((v) => v * .78), under = [a, b, c, d].map((p) => [p[0], p[1], p[2] - dk]);
    put(under[0], 0, 0, -1, bark, 1); put(under[2], 0, 0, -1, bark, 1); put(under[1], 0, 0, -1, bark, 1); put(under[0], 0, 0, -1, bark, 1); put(under[3], 0, 0, -1, bark, 1); put(under[2], 0, 0, -1, bark, 1);
    const g = [.32, .3, .24].map((v, k) => v * Tr.shade + (col[k] * .1)); put([x, y, 0], 0, 0, 1, g, 5); put([x + 1, y, 0], 0, 0, 1, g, 5); put([x + 1, y + 1, 0], 0, 0, 1, g, 5); put([x, y, 0], 0, 0, 1, g, 5); put([x + 1, y + 1, 0], 0, 0, 1, g, 5); put([x, y + 1, 0], 0, 0, 1, g, 5);
    if (t?.citySpan && t.kind === "citySkyBridge") { const z = (a[2] + b[2] + c[2] + d[2]) / 4 + Tr.rail, Y = t.bridgeAxis === "y"; for (const o of [.06, .94]) limb(Y ? [x + o, y, z] : [x, y + o, z], Y ? [x + o, y + 1, z] : [x + 1, y + o, z], Tr.railR * 1.6, Tr.railR * 1.6, col.map((v) => Math.min(1, v * 1.1))); return; } // a lantern tower's sky-bridge (landscape.ts WARDS): no limb; a stone balustrade along each side
    if (t?.karstSpan && t.kind === "lianaSkyBridge") { if (t.karstRail) { const z = (a[2] + b[2] + c[2] + d[2]) / 4 + Tr.rail, Y = t.bridgeAxis === "y"; for (const o of [.06, .94]) limb(Y ? [x + o, y, z] : [x, y + o, z], Y ? [x + o, y + 1, z] : [x + 1, y + o, z], Tr.railR, Tr.railR, bark); } return; } // a liana bridge hangs from the towers: no limb; a railed one has a rope along each side
    let best = -1, bd = Infinity; for (const j of trunks) { const d2 = (j % w + .5 - x - .5) ** 2 + (Math.floor(j / w) + .5 - y - .5) ** 2; if (d2 < bd) { bd = d2; best = j; } }
    if (best < 0 || Math.sqrt(bd) > Tr.limbReach) return;
    const zt = (a[2] + b[2] + c[2] + d[2]) / 4 - dk, tip = [x + .5, y + .5, zt - .02], root = [best % w + .5, Math.floor(best / w) + .5, Math.max(.2, zt - Tr.limbRise)];
    limb(root, tip, Tr.limbRoot, Tr.limbTip, bark); }
  // a tapering square limb from p to q (half widths r0 and r1), its four sides
  function limb(p, q, r0, r1, col) {
    const ax = q[0] - p[0], ay = q[1] - p[1], az = q[2] - p[2], L = Math.hypot(ax, ay, az) || 1, fx = ax / L, fy = ay / L, fz = az / L;
    let ux = -fy, uy = fx, uz = 0; const ul = Math.hypot(ux, uy) || 1; ux /= ul; uy /= ul; if (ul < 1e-6) { ux = 1; uy = 0; }
    const vx = fy * uz - fz * uy, vy = fz * ux - fx * uz, vz = fx * uy - fy * ux; // up, across the limb
    const ring = (o, r) => [[o[0] + (ux + vx) * r, o[1] + (uy + vy) * r, o[2] + (uz + vz) * r], [o[0] + (-ux + vx) * r, o[1] + (-uy + vy) * r, o[2] + (-uz + vz) * r], [o[0] + (-ux - vx) * r, o[1] + (-uy - vy) * r, o[2] + (-uz - vz) * r], [o[0] + (ux - vx) * r, o[1] + (uy - vy) * r, o[2] + (uz - vz) * r]];
    const A = ring(p, r0), B = ring(q, r1), mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2, mz = (p[2] + q[2]) / 2;
    for (let k = 0; k < 4; k++) { const k1 = (k + 1) % 4, P = [A[k], A[k1], B[k1], B[k]]; let nx = (P[0][0] + P[2][0]) / 2 - mx, ny = (P[0][1] + P[2][1]) / 2 - my, nz = (P[0][2] + P[2][2]) / 2 - mz; const d = nx * fx + ny * fy + nz * fz; nx -= d * fx; ny -= d * fy; nz -= d * fz; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      put(P[0], nx, ny, nz, col, 1); put(P[1], nx, ny, nz, col, 1); put(P[2], nx, ny, nz, col, 1); put(P[0], nx, ny, nz, col, 1); put(P[2], nx, ny, nz, col, 1); put(P[3], nx, ny, nz, col, 1); } }
  return { data: V.subarray(0, n * OUTDOOR_FLOATS), verts: n };
}

// ---------------------------------------------------------------------------------------------- the props
// A prop the solids draw instead of its card: a kind with a recipe, standing in the world (not hidden, not a strange one
// waiting to be used, not carried). Pure.
export function outdoorPropObject(o) {
  if (!o || typeof o !== "object" || !OUTDOOR.props.kinds[o.kind] || o.strange || o.carried || o.hidden === true) return false;
  if (o.kind === "cache" && o.state === "hidden") return false;
  if (o.deckLevel != null) return false; // a canopy feature (trees.ts TREES_V27) stands on its deck as a card
  if (o.kind === "buildingStair" && o.dir === "down") return false; // a stair down is drawn flat in the floor
  if (o.groveGate || o.shellGate) return false; // the door of a fallen Belfry's hulk or Turtle's shell is part of its body (close-view.ts admitHulks)
  return Number.isFinite(Number(o.x)) && Number.isFinite(Number(o.y));
}
// What the props depend on: each one's kind, place and state (a cache opened, a rock broken). A number; nothing allocated.
export function outdoorPropSignature(map, seen = null) {
  let a = 0; const objs = map?.objects || [];
  for (let i = 0; i < objs.length; i++) { const o = objs[i]; if (!outdoorPropObject(o) || (seen && !seen(Math.floor(o.x + .5), Math.floor(o.y + .5)))) continue; const st = String(o.state || ""), op = OUTDOOR.props.opened.test(st) ? 1 : OUTDOOR.props.rubble.test(st) ? 2 : 0;
    const more = o.kind === "buildingStair" ? (o.lock && !o.unlocked ? 4 : 0) + (o.barred && !o.opened ? 8 : 0) : st === "sealed" ? 16 : st === "pulled" ? 32 : 0; // a door's lock and bars, an alcove's bars, a lever pulled
    a = (a + Math.imul(Math.round(o.x * 16) + 7, 73856093) + Math.imul(Math.round(o.y * 16) + 3, 19349663) + Math.imul(op + 1 + more + o.kind.length * 4, 83492791)) | 0; }
  for (let i = 0; i < objs.length; i++) { const o = objs[i]; if (!o?.canopyFeature || !CANOPY_OVERLAY.kinds.includes(o.canopyFeature)) continue; a = (a + Math.imul(Math.round(Number(o.x) * 16) + 11, 2246822519) + Math.imul(Math.round(Number(o.y) * 16) + 5, 3266489917) + (canopyFeatureSpent(o) ? 977 : 131)) | 0; } // great trees, round 6: a canopy feature spent (canopyFeatureOverlay)
  return a >>> 0;
}
// an eight-cornered solid (bottom four counter-clockwise from above, then the top four over them): six faces
function hexa(V, n, P, col, mat, top = col) {
  let x = 0, y = 0, z = 0; for (const p of P) { x += p[0]; y += p[1]; z += p[2]; } centre(x / 8, y / 8, z / 8);
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; n = pushQuad(V, n, P[i], P[j], P[j + 4], P[i + 4], col, mat); }
  n = pushQuad(V, n, P[4], P[5], P[6], P[7], top, mat);
  if (P[0][2] > .005 || P[1][2] > .005) n = pushQuad(V, n, P[3], P[2], P[1], P[0], col, mat); // a bottom only when it is off the ground
  return n;
}
// A frame for a prop: local (u along its front, v toward its back, w up) to the world, turned by `rot` about its foot.
const FRAME = { x: 0, y: 0, z: 0, c: 1, s: 0 };
const at3 = (u, v, w) => [FRAME.x + u * FRAME.c - v * FRAME.s, FRAME.y + u * FRAME.s + v * FRAME.c, FRAME.z + w];
// a box in the frame: centred at (u, v), from w0 up h; half widths a (along u) and b (along v); the top inset by `taper`
function pbox(V, n, u, v, w0, a, b, h, col, mat, taper = 0, top = col) {
  const ta = a * (1 - taper), tb = b * (1 - taper);
  return hexa(V, n, [at3(u - a, v - b, w0), at3(u + a, v - b, w0), at3(u + a, v + b, w0), at3(u - a, v + b, w0),
    at3(u - ta, v - tb, w0 + h), at3(u + ta, v - tb, w0 + h), at3(u + ta, v + tb, w0 + h), at3(u - ta, v + tb, w0 + h)], col, mat, top);
}
// a lumpy faceted stone: rings of `sides` points, each pushed in or out by the hash, round (u, v) in the frame
function lump(V, n, u, v, w0, r, h, sides, seed, col, mat, top = col) {
  const rings = [[.92, 0], [1, .38], [.7, .78]], pts = rings.map(([k, z], ri) => { const out = []; for (let i = 0; i < sides; i++) { const a = i / sides * 6.2832 + ri * .4, j = .78 + .4 * outdoorHash(seed, i, ri + 41);
    out.push(at3(u + Math.cos(a) * r * k * j, v + Math.sin(a) * r * k * j * .86, w0 + h * z * (ri ? .85 + .3 * outdoorHash(seed, i, ri + 53) : 1))); } return out; });
  const apex = at3(u + (outdoorHash(seed, 1, 61) - .5) * r * .4, v + (outdoorHash(seed, 2, 61) - .5) * r * .4, w0 + h);
  { const c = at3(u, v, w0 + h * .45); centre(c[0], c[1], c[2]); }
  for (let k = 0; k < 2; k++) for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; n = pushQuad(V, n, pts[k][i], pts[k][j], pts[k + 1][j], pts[k + 1][i], k ? top : col, mat); }
  for (let i = 0; i < sides; i++) n = pushTri(V, n, pts[2][i], pts[2][(i + 1) % sides], apex, top, mat);
  return n;
}
// Skylands v3: a look's prop colours (0-1): stone, its shade, gold, cream, pale gold, light, cloud, accent. Once per props build.
const SKY_PROP_AURUM = Object.freeze(["#efe6d2", "#cdbf9f", "#d4af37", "#f6ecd6", "#f3d77a", "#fff1c4", "#f5f8fc", "#3f6fb5"].map(hex01));
function skyPropColors(map) { const L = skyLookOf(map) || {}; return [L.stone, L.stoneDark, L.gold, L.cream, L.goldLight, L.light, L.cloud, L.accent].map((h) => hex01(h || "#efe6d2")); }
// an upright prism of `sides` faces in the frame: centred at (u, v), from w0 up h, radius r0 at the foot and r1 at the top; its top capped
function prism(V, n, u, v, w0, r0, r1, h, sides, col, mat, top = col) {
  const B = [], T = []; for (let i = 0; i < sides; i++) { const a = i / sides * 6.2832 + .3927; B.push(at3(u + Math.cos(a) * r0, v + Math.sin(a) * r0, w0)); T.push(at3(u + Math.cos(a) * r1, v + Math.sin(a) * r1, w0 + h)); }
  { const c = at3(u, v, w0 + h / 2); centre(c[0], c[1], c[2]); }
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; n = pushQuad(V, n, B[i], B[j], T[j], T[i], col, mat); }
  const apex = at3(u, v, w0 + h); for (let i = 0; i < sides; i++) n = pushTri(V, n, T[i], T[(i + 1) % sides], apex, top, mat);
  return n;
}
// a ring of `seg` short boxes round (u, v) at height z, radius R, thickness t, standing upright across v (a halo, an arch)
function ringArc(V, n, u, v, z, R, t, seg, a0, a1, col, mat, upright = true, rise = 1) { // rise: the arc's height over its half width (a flattened arch below 1)
  for (let i = 0; i < seg; i++) { const b0 = a0 + (a1 - a0) * i / seg, b1 = a0 + (a1 - a0) * (i + 1) / seg, p = (a, r, d) => upright ? at3(u + Math.cos(a) * r, v + d, z + Math.sin(a) * r * rise) : at3(u + Math.cos(a) * r, v + Math.sin(a) * r, z + d);
    n = hexa(V, n, [p(b0, R - t, -t), p(b1, R - t, -t), p(b1, R - t, t), p(b0, R - t, t), p(b0, R + t, -t), p(b1, R + t, -t), p(b1, R + t, t), p(b0, R + t, t)], col, mat); }
  return n;
}
const PROP_RECIPES = {
  // Skylands v3 (C: skyPropColors): a fluted ivory column on its plinth with a gold necking and capital; broken: a stump and a
  // fallen drum beside it. A ring column (the sanctum's, the amphitheatre's) stands taller.
  skyColumn(V, n, o, C, k) { const H = o.ring ? 2.1 : 1.75;
    n = pbox(V, n, 0, 0, 0, .34, .34, .14, C[1], 1, .05); n = pbox(V, n, 0, 0, .14, .28, .28, .1, C[3], 1, .08);
    if (o.broken) { const h = H * (.32 + .1 * (Math.abs(k) % 3)); n = prism(V, n, 0, 0, .24, .2, .19, h, 8, C[0], 1, C[1]); n = prism(V, n, .52, .18, 0, .2, .2, .22, 7, C[0], 1, C[1]); return pbox(V, n, .52, .18, .2, .21, .04, .03, C[2], 8); }
    n = prism(V, n, 0, 0, .24, .2, .17, H - .4, 8, C[0], 1); n = prism(V, n, 0, 0, H - .16, .19, .23, .1, 8, C[2], 8);
    n = pbox(V, n, 0, 0, H - .06, .3, .3, .1, C[3], 1); return pbox(V, n, 0, 0, H + .04, .32, .32, .03, C[4], 8); },
  // a winged figure, robed, on a stepped plinth, its wings raised and a gold ring behind its head (the angels' perch)
  skyStatue(V, n, o, C, k) {
    n = pbox(V, n, 0, 0, 0, .38, .34, .16, C[1], 1, .04); n = pbox(V, n, 0, 0, .16, .3, .27, .14, C[3], 1, .06); n = pbox(V, n, 0, 0, .3, .31, .28, .02, C[2], 8);
    n = pbox(V, n, 0, 0, .32, .2, .15, .82, C[0], 2, .45); n = lump(V, n, 0, -.01, 1.12, .11, .2, 5, k, C[3], 2);
    for (const sg of [-1, 1]) n = hexa(V, n, [at3(sg * .1, .06, .55), at3(sg * .14, .14, .55), at3(sg * .14, .14, 1.1), at3(sg * .1, .06, 1.1), at3(sg * .5, .2, .62), at3(sg * .52, .26, .7), at3(sg * .66, .3, 1.62), at3(sg * .62, .22, 1.58)], C[0], 2, C[3]);
    return ringArc(V, n, 0, .1, 1.24, .22, .025, 5, 0, 6.2832, C[2], 9); },
  // a fluted stand, a gold bowl and a still flame of pale gold light
  skyBrazier(V, n, o, C, k) { n = pbox(V, n, 0, 0, 0, .2, .2, .12, C[1], 1, .1); n = prism(V, n, 0, 0, .12, .07, .06, .5, 6, C[3], 1);
    n = prism(V, n, 0, 0, .62, .1, .26, .12, 8, C[2], 8); n = prism(V, n, 0, 0, .74, .2, .02, .42, 6, C[5], 9); return n; },
  // an arch over a path's mouth (`span` tiles from the middle to each pier), or the great gate: piers with gold capitals, a curved
  // arch with a gold band, a keystone; the gate taller and wider, with a lit veil between its piers
  skyArch(V, n, o, C, k) { const big = o.kind === "skyGreatGate", sp = Number(o.span) || 2, H = big ? 2.6 : 1.55, pw = big ? .26 : .18, rise = big ? .62 : .5;
    for (const sg of [-1, 1]) { n = pbox(V, n, sg * sp, 0, 0, pw + .02, pw + .02, H, C[0], 1, .08); n = pbox(V, n, sg * sp, 0, H, pw + .06, pw + .06, .1, C[2], 8); }
    n = ringArc(V, n, 0, 0, H + .08, sp, big ? .16 : .12, big ? 6 : 5, 0, Math.PI, C[3], 1, true, rise); if (!big) n = ringArc(V, n, 0, -.13, H + .08, sp, .03, 3, 0, Math.PI, C[2], 8, true, rise);
    n = pbox(V, n, 0, 0, H + sp * rise + (big ? .06 : .02), .14, .16, .24, C[2], 8, .2);
    if (big) n = pbox(V, n, 0, .02, .1, sp - pw - .05, .015, H - .1, C[5], 9);
    return n; },
  // a reflecting pool's gold lip round its w × h tiles (the pool itself is the ground's water)
  skyPoolRim(V, n, o, C, k) { const w0 = Number(o.w) || 2, h0 = Number(o.h) || 2, x0 = -.5, y0 = -.5, t = .06;
    n = pbox(V, n, x0 + w0 / 2, y0, 0, w0 / 2, t, .08, C[2], 8); n = pbox(V, n, x0 + w0 / 2, y0 + h0, 0, w0 / 2, t, .08, C[2], 8);
    n = pbox(V, n, x0, y0 + h0 / 2, 0, t, h0 / 2, .08, C[2], 8); return pbox(V, n, x0 + w0, y0 + h0 / 2, 0, t, h0 / 2, .08, C[2], 8); },
  // cloud spilling off the rim above (`drop` levels up) and down the cliff into the sea of cloud
  skyCloudfall(V, n, o, C, k) { const top = (Number(o.drop) || 1) * OUTDOOR.terrain.level;
    n = hexa(V, n, [at3(-.36, -.52, 0), at3(.36, -.52, 0), at3(.36, -.3, 0), at3(-.36, -.3, 0), at3(-.34, -.56, top), at3(.34, -.56, top), at3(.34, -.48, top), at3(-.34, -.48, top)], C[0], 2, C[6]);
    for (let i = 0; i < 3; i++) n = lump(V, n, (outdoorHash(k, i, 3) - .5) * .4, -.36 + i * .08, top * (.66 - i * .3), .22 + i * .06, .3, 6, k + i, i ? C[1] : C[6], 2, C[6]);
    return n; },
  // a shaft of light onto the terrace: a thin lit beam and a pool of light on the ground
  skyShaft(V, n, o, C, k) { n = prism(V, n, 0, 0, 0, .24, .24, .015, 8, C[4], 9); // where the light falls: a pool of it on the stone, and motes hanging in it
    for (let i = 0; i < 5; i++) { const a = i * 2.4 + outdoorHash(k, i, 7), r = .1 + .2 * outdoorHash(k, i, 11), z = .35 + i * .42 + .2 * outdoorHash(k, i, 13), m = .035 + .02 * outdoorHash(k, i, 17);
      n = hexa(V, n, [at3(Math.cos(a) * r, Math.sin(a) * r - m, z), at3(Math.cos(a) * r + m, Math.sin(a) * r, z), at3(Math.cos(a) * r, Math.sin(a) * r + m, z), at3(Math.cos(a) * r - m, Math.sin(a) * r, z), at3(Math.cos(a) * r, Math.sin(a) * r - m * .2, z + m * 2), at3(Math.cos(a) * r + m * .2, Math.sin(a) * r, z + m * 2), at3(Math.cos(a) * r, Math.sin(a) * r + m * .2, z + m * 2), at3(Math.cos(a) * r - m * .2, Math.sin(a) * r, z + m * 2)], i % 2 ? C[1] : C[0], 9); }
    return n; },
  // a boulder of the kind's stone, lichen-pale on top (sealed); moved or broken: three stones in a little scatter
  boulder(V, n, o, C, k) { if (OUTDOOR.props.rubble.test(String(o.state || ""))) { for (let i = 0; i < 3; i++) n = lump(V, n, (outdoorHash(k, i, 3) - .5) * .6, (outdoorHash(k, i, 5) - .5) * .4, 0, .12 + .06 * outdoorHash(k, i, 7), .12 + .08 * outdoorHash(k, i, 9), 5, k + i, C[1], 0, C[0]); return n; }
    return lump(V, n, 0, 0, 0, .36 + .08 * outdoorHash(k, 1, 11), .44 + .16 * outdoorHash(k, 2, 13), 7, k, C[0], 0, C[2]); },
  // a strongbox: a body with iron bands and a gold hasp; the lid domed, or thrown back when opened
  chest(V, n, o, C, k) { const op = OUTDOOR.props.opened.test(String(o.state || "")), a = .3, b = .2, h = .26;
    n = pbox(V, n, 0, 0, 0, a, b, h, C[0], 7); n = pbox(V, n, -a * .62, 0, 0, .025, b + .012, h + .012, C[1], 8); n = pbox(V, n, a * .62, 0, 0, .025, b + .012, h + .012, C[1], 8);
    if (op) { n = hexa(V, n, [at3(-a, b, h), at3(a, b, h), at3(a, b + .04, h), at3(-a, b + .04, h), at3(-a, b - .02, h + .27), at3(a, b - .02, h + .27), at3(a, b + .1, h + .26), at3(-a, b + .1, h + .26)], C[0], 7);
      n = pbox(V, n, 0, 0, h - .03, a - .03, b - .03, .02, [.06, .05, .04], 7); } // the open lid leaning back, and the dark inside
    else { n = pbox(V, n, 0, 0, h, a + .01, b + .01, .07, C[0], 7, .18, C[0]); n = pbox(V, n, 0, -b - .012, h - .1, .045, .012, .12, C[2], 8); }
    return n; },
  // a supply crate: slats and a lid of rough planks, a bundle tied on top
  crate(V, n, o, C, k) { const op = OUTDOOR.props.opened.test(String(o.state || "")), a = .3, b = .26, h = .34;
    n = pbox(V, n, 0, 0, 0, a, b, h, C[0], 5); for (const w of [.05, h - .06]) n = pbox(V, n, 0, 0, w, a + .015, b + .015, .05, C[1], 5);
    for (const u of [-a, a]) for (const v of [-b, b]) n = pbox(V, n, u * .96, v * .96, 0, .03, .03, h + .01, C[1], 5);
    if (!op) n = pbox(V, n, .04, .02, h, .18, .1, .1, C[2], 7, .25); return n; },
  // a weapons cache: a long chest, steel fittings, a hilt laid across it
  armory(V, n, o, C, k) { const op = OUTDOOR.props.opened.test(String(o.state || "")), a = .38, b = .18, h = .24;
    n = pbox(V, n, 0, 0, 0, a, b, h, C[0], 5); n = pbox(V, n, 0, 0, h, a + .01, b + .01, .05, C[1], 5, .1);
    for (const u of [-a * .7, 0, a * .7]) n = pbox(V, n, u, 0, 0, .02, b + .012, h + .055, C[2], 8);
    if (!op) { n = pbox(V, n, .02, 0, h + .05, .3, .025, .02, C[2], 8); n = pbox(V, n, -.2, 0, h + .05, .02, .09, .03, C[1], 8); }
    return n; },
  // a shrine: a stepped plinth, a carved column, and its ring of light above
  shrine(V, n, o, C, k) { n = pbox(V, n, 0, 0, 0, .34, .3, .1, C[1], 1); n = pbox(V, n, 0, 0, .1, .24, .21, .08, C[1], 1, .1);
    n = pbox(V, n, 0, 0, .18, .07, .07, .44, C[0], 1, .2); n = pbox(V, n, 0, 0, .62, .1, .1, .05, C[0], 1);
    const R = .22, z = .9, seg = 8; for (let i = 0; i < seg; i++) { if (i === 6) continue; const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832, t = .028;
      n = hexa(V, n, [at3(Math.cos(a0) * (R - t), -t, z + Math.sin(a0) * (R - t)), at3(Math.cos(a1) * (R - t), -t, z + Math.sin(a1) * (R - t)), at3(Math.cos(a1) * (R - t), t, z + Math.sin(a1) * (R - t)), at3(Math.cos(a0) * (R - t), t, z + Math.sin(a0) * (R - t)),
        at3(Math.cos(a0) * (R + t), -t, z + Math.sin(a0) * (R + t)), at3(Math.cos(a1) * (R + t), -t, z + Math.sin(a1) * (R + t)), at3(Math.cos(a1) * (R + t), t, z + Math.sin(a1) * (R + t)), at3(Math.cos(a0) * (R + t), t, z + Math.sin(a0) * (R + t))], C[2], 9); }
    return n; },
  // a waystone pylon: a pale shaft on a dark footing, a lit band near its top and a crown stone
  pylon(V, n, o, C, k) { n = pbox(V, n, 0, 0, 0, .3, .3, .14, C[1], 1, .15); n = pbox(V, n, 0, 0, .14, .09, .09, .78, C[0], 2, .25);
    n = pbox(V, n, 0, 0, .7, .085, .085, .07, C[2], 9); n = lump(V, n, 0, 0, .92, .12, .2, 5, k, C[0], 2); return n; },
  // a weathered standing stone, leaning a little, with a lighter face carved into it
  standingStone(V, n, o, C, k) { const lean = (outdoorHash(k, 3, 17) - .5) * .12;
    n = hexa(V, n, [at3(-.2, -.12, 0), at3(.2, -.12, 0), at3(.2, .12, 0), at3(-.2, .12, 0), at3(-.15 + lean, -.09, .95), at3(.13 + lean, -.09, .86), at3(.13 + lean, .09, .86), at3(-.15 + lean, .09, .95)], C[0], 0, C[2]);
    n = pbox(V, n, lean * .5, -.125, .45, .11, .006, .22, C[2], 0); n = lump(V, n, .22, .1, 0, .1, .1, 5, k, C[1], 0); return n; },
  // the Watcher's tomb or shrine: a pale sarcophagus on a dark plinth, its headstone carved with the eye, a halo over it
  // until it is opened (then the lid lies aside and the halo is gone)
  tomb(V, n, o, C, k) { const op = OUTDOOR.props.opened.test(String(o.state || ""));
    n = pbox(V, n, 0, 0, 0, .42, .3, .1, C[1], 1, .05); n = pbox(V, n, 0, .02, .1, .34, .22, .26, C[0], 1, .04);
    n = op ? pbox(V, n, .3, .05, .1, .3, .2, .05, C[0], 1, .05) : pbox(V, n, 0, .02, .36, .36, .24, .06, C[0], 1, .12);
    n = pbox(V, n, 0, .3, .1, .3, .05, .62, C[0], 1, .1); n = pbox(V, n, 0, .245, .5, .09, .008, .09, C[2], 9);
    if (!op) { const R = .3, z = 1.22, seg = 8; for (let i = 0; i < seg; i++) { const a0 = i / seg * 6.2832, a1 = (i + 1) / seg * 6.2832, t = .025;
      n = hexa(V, n, [at3(Math.cos(a0) * (R - t), Math.sin(a0) * (R - t), z - t), at3(Math.cos(a1) * (R - t), Math.sin(a1) * (R - t), z - t), at3(Math.cos(a1) * (R + t), Math.sin(a1) * (R + t), z - t), at3(Math.cos(a0) * (R + t), Math.sin(a0) * (R + t), z - t),
        at3(Math.cos(a0) * (R - t), Math.sin(a0) * (R - t), z + t), at3(Math.cos(a1) * (R - t), Math.sin(a1) * (R - t), z + t), at3(Math.cos(a1) * (R + t), Math.sin(a1) * (R + t), z + t), at3(Math.cos(a0) * (R + t), Math.sin(a0) * (R + t), z + t)], C[2], 9); } }
    return n; },
  // a way down: a stone portal, its threshold and the dark of the stair beyond
  portal(V, n, o, C, k) { n = pbox(V, n, -.36, 0, 0, .09, .14, .95, C[0], 1, .08); n = pbox(V, n, .36, 0, 0, .09, .14, .95, C[0], 1, .08);
    n = pbox(V, n, 0, 0, .95, .48, .17, .15, C[0], 1, .05); n = pbox(V, n, 0, 0, 1.1, .3, .12, .08, C[2], 1, .2);
    n = pbox(V, n, 0, .04, 0, .27, .1, .9, [.03, .03, .04], 7); n = pbox(V, n, 0, -.2, 0, .32, .08, .04, C[1], 1); return n; },
  // the world caches (release 907), by spot; a find not yet taken keeps a small glint (its own light)
  worldCache(V, n, o, C, k) { const live = !OUTDOOR.props.opened.test(String(o.state || "")), glint = (u, v, w) => pbox(V, n, u, v, w, .025, .025, .05, [1, .9, .55], 9, .6);
    if (o.spot === "corpse") { // a cloak fallen flat, the skull, ribs, a boot
      n = lump(V, n, .04, 0, 0, .3, .15, 6, k, C[0], 7); n = lump(V, n, -.27, -.04, 0, .1, .15, 5, k + 3, C[2], 0);
      for (const u of [-.08, .04, .16]) n = pbox(V, n, u, -.06, .06, .012, .1, .02, C[2], 0, 0);
      n = pbox(V, n, .3, .08, 0, .07, .04, .06, C[1], 7); if (live) n = glint(.2, -.12, .08); return n; }
    if (o.spot === "throne") { const st = hex01("#5a5248"), dk = hex01("#211d19"), gold = hex01("#a08a52"), arm = hex01("#6b6255"); // the high back, the seat and arms, the dark beneath, a worn crest
      n = pbox(V, n, 0, .2, 0, .3, .07, 1.25, st, 1, .06); n = pbox(V, n, 0, .2, 1.25, .2, .07, .14, st, 1, .4); n = pbox(V, n, 0, .02, 0, .3, .22, .36, dk, 1);
      n = pbox(V, n, 0, 0, .36, .34, .24, .08, arm, 1); for (const u of [-.32, .32]) n = pbox(V, n, u, .02, .36, .04, .22, .22, arm, 1);
      n = pbox(V, n, 0, .125, 1.05, .07, .01, .07, gold, 8); if (live) n = glint(0, -.25, .12); return n; }
    if (o.spot === "lever") { const st = hex01("#6e665a"), sealed = o.state === "sealed"; // a barred alcove in the wall: its arch, the dark recess, the bars until the lever is pulled
      n = pbox(V, n, -.36, .36, 0, .07, .1, .95, st, 1); n = pbox(V, n, .36, .36, 0, .07, .1, .95, st, 1); n = pbox(V, n, 0, .36, .95, .43, .1, .14, st, 1, .1);
      n = pbox(V, n, 0, .44, 0, .29, .03, .95, [.06, .05, .045], 7); n = pbox(V, n, 0, .32, 0, .3, .06, .08, st, 1);
      if (sealed) for (const u of [-.18, -.06, .06, .18]) n = pbox(V, n, u, .3, .08, .014, .014, .86, hex01("#5c5a56"), 8);
      if (live) n = glint(0, .36, .18); return n; }
    if (live) { n = pbox(V, n, 0, 0, 0, .16, .12, .14, hex01("#7a5a36"), 7, .1); n = pbox(V, n, 0, 0, .14, .1, .125, .02, hex01("#5c4227"), 7); n = glint(.08, -.13, .18); } // a small bundle
    else n = pbox(V, n, 0, 0, 0, .18, .13, .02, hex01("#5c4227"), 7, .2); // taken: its wrapping left lying open
    return n; },
  // the lever that lifts an alcove's bars: a stone base, its iron arm up, or down once pulled
  lever(V, n, o, C, k) { const down = o.state === "pulled" || OUTDOOR.props.opened.test(String(o.state || "")), t = down ? 2.2 : .45, L = .32, ev = -L * Math.sin(t), ew = .32 + L * Math.cos(t);
    n = pbox(V, n, 0, .3, 0, .16, .1, .5, C[0], 1, .1); n = pbox(V, n, 0, .2, .3, .05, .02, .1, C[1], 8);
    n = hexa(V, n, [at3(-.018, .17, .32), at3(.018, .17, .32), at3(.018, .14, .32), at3(-.018, .14, .32), at3(-.018, .17 + ev, ew), at3(.018, .17 + ev, ew), at3(.018, .14 + ev, ew), at3(-.018, .14 + ev, ew)], hex01("#4a4d52"), 8);
    n = lump(V, n, 0, .155 + ev, ew - .02, .04, .07, 5, k, C[2], 8); return n; },
  // a way through a wall: a crossing's way out, a building's door (dark beyond; its frame lit; locked, barred, or open with its door
  // swung back into the room), or a ladder up to a hatch. Open doors stand open so the view through them is never blocked.
  doorway(V, n, o, C, k) {
    if (o.groveExit) { const bark = hex01(PROP_LOOK.exitWood?.[0] || "#5a3e26"), barkL = hex01(PROP_LOOK.exitWood?.[1] || "#7a5634"), glow = PROP_LOOK.groveExit || [.45, 1, .7]; // a look pass's glow (outdoorProps sets PROP_LOOK) // a Grove Ascent's way out: a hollow under an arch of roots, faintly lit
      for (const u of [-1, 1]) { n = pbox(V, n, u * .34, .4, 0, .09, .12, .7, bark, 5, .03); n = pbox(V, n, u * .26, .4, .66, .1, .11, .22, barkL, 5, .03); }
      n = pbox(V, n, 0, .4, .86, .22, .12, .1, bark, 5, .04); n = pbox(V, n, 0, .48, 0, .26, .02, .82, [.02, .04, .03], 7); n = pbox(V, n, 0, .46, .02, .18, .01, .5, glow, 9); return n; }
    if (o.kind === "buildingStair" && o.dir !== "door") { const wd = hex01("#8a6a3e"); // a ladder against the wall, up to a hatch
      for (const u of [-.2, .2]) n = pbox(V, n, u, .32, 0, .025, .025, 1.6, wd, 5, 0);
      for (let w = .2; w < 1.55; w += .22) n = pbox(V, n, 0, .32, w, .2, .016, .018, wd, 5, 0);
      n = pbox(V, n, 0, .36, 1.6, .36, .06, .05, C[1], 5); n = pbox(V, n, 0, .36, 1.62, .3, .05, .05, [.03, .03, .035], 7); return n; }
    const fr = C[2], door = o.kind === "buildingStair", locked = door && o.lock && !o.unlocked, barred = door && o.barred && !o.opened, pv = .4, H = 1.12, half = .3;
    n = pbox(V, n, -half - .07, pv, 0, .075, .1, H, fr, 1, .04); n = pbox(V, n, half + .07, pv, 0, .075, .1, H, fr, 1, .04); // the jambs
    n = pbox(V, n, 0, pv, H, half + .15, .11, .16, fr, 1, .08); n = pbox(V, n, 0, pv - .02, 0, half + .1, .12, .035, fr, 1); // the lintel and the sill
    if (door) n = pbox(V, n, 0, pv - .105, H - .03, half, .006, .025, [1, .92, .64], 9); // its frame lit (the standard view's glow)
    n = pbox(V, n, 0, pv + .08, 0, half, .02, H, [.025, .022, .02], 7); // the dark beyond
    if (locked) { n = pbox(V, n, 0, pv - .03, .02, half - .01, .03, H - .04, C[0], 7); n = pbox(V, n, 0, pv - .07, .5, .07, .015, .06, hex01("#c9a24a"), 8); }
    else if (barred) for (const u of [-.18, 0, .18]) n = pbox(V, n, u, pv - .05, .03, .016, .016, H - .06, hex01("#6a6458"), 8);
    else { const th = 1.75, cu = Math.cos(th), sv = Math.sin(th), hu = -half, hv = pv - .04, L = half * 2 - .02, tk = .035; // the leaf, swung back on its hinge into the room
      const P = (a, b, w) => at3(hu + a * cu - b * sv, hv - a * sv - b * cu, w);
      n = hexa(V, n, [P(0, 0, .02), P(L, 0, .02), P(L, tk, .02), P(0, tk, .02), P(0, 0, H - .04), P(L, 0, H - .04), P(L, tk, H - .04), P(0, tk, H - .04)], C[0], 7);
      n = pbox(V, n, hu + L * .8 * cu + .02 * sv, hv - L * .8 * sv + .02 * cu, .5, .02, .02, .04, hex01("#4a4d52"), 8); } // its ring
    return n; },
};
// Which way a prop that stands against a wall faces: its back to a blocked neighbour (or the map's edge), its front to the open
// floor; its own tile blocked (a door in the wall itself), it stands at that tile's face toward the open side. Returns
// { rot, shift } (shift: how far from the tile's centre toward its back the frame moves). Pure.
export function outdoorWallFacing(map, x, y) {
  const w = Math.max(1, Number(map?.width) || 32), tiles = map?.tiles || [], h = Math.max(1, Math.floor(tiles.length / w)), X = Math.floor(x), Y = Math.floor(y);
  const blocked = (tx, ty) => tx < 0 || ty < 0 || tx >= w || ty >= h || !tiles[ty * w + tx] || !!tiles[ty * w + tx].blocked;
  // the back's direction (dx, dy) and the turn that puts it there (v = (-sin rot, cos rot) points to the back)
  const ROT = [[0, -1, Math.PI], [0, 1, 0], [1, 0, -Math.PI / 2], [-1, 0, Math.PI / 2]];
  if (blocked(X, Y)) { for (const [dx, dy, r] of ROT) if (!blocked(X - dx, Y - dy)) return { rot: r, shift: -.9 }; return { rot: Math.PI, shift: 0 }; } // (its frame at the face, .4 in front of its origin)
  for (const [dx, dy, r] of ROT) if (blocked(X + dx, Y + dy)) return { rot: r, shift: .5 - .42 };
  return { rot: Math.PI, shift: -.3 };
}
// The props of a section (or a floor) as solids, in the same vertex layout as outdoorMesh. zAt(x, y): the floor's height
// there (0 outdoors). Returns { data, verts, props, objects } (objects: the props drawn, for their shadows). Pure.
const PROP_LOOK = { groveExit: null, exitWood: null }; // the props being built: a Grove Ascent look pass's colours (GROVE_PASSES.look), else null
export function outdoorProps(map, zAt = null, seen = null) {
  PROP_LOOK.groveExit = groveLookOf(map)?.glow.exit || null; PROP_LOOK.exitWood = groveLookOf(map)?.exitWood || null;
  const P = OUTDOOR.props; let list = (map?.objects || []).filter((o) => outdoorPropObject(o) && (!seen || seen(Math.floor(o.x + .5), Math.floor(o.y + .5)))).slice(0, P.max), feats = canopyOverlayObjects(map);
  if (map?.skyGrand) { let room = SKY_PROPS.budget[DRESS.quality] ?? SKY_PROPS.budget.balanced; const skip = DRESS.quality === "low" ? SKY_PROPS.lowSkip : null; // Skylands v3: the dressing within its tier's budget (the ways and arches come first in the list)
    list = list.filter((o) => { const K = P.kinds[o.kind]; if (!K.sky) return true; if (skip && skip.includes(o.kind)) return false; const v = K.maxVerts || P.maxVerts; if (v > room) return false; room -= v; return true; }); }
  let cap = 0; for (const o of list) cap += P.kinds[o.kind].maxVerts || P.maxVerts; const skyC = map?.skyGrand ? skyPropColors(map) : null;
  const V = new Float32Array((cap + feats.length * CANOPY_OVERLAY.maxVerts) * OUTDOOR_FLOATS); let n = 0, kept = 0; const objects = [];
  for (const o of list) { const K = P.kinds[o.kind], C = K.sky ? skyC || SKY_PROP_AURUM : K.colors.map(hex01), k = (Math.round(o.x * 4) * 131 + Math.round(o.y * 4) * 7919) | 0, recipe = PROP_RECIPES[K.recipe];
    const wf = K.wall ? outdoorWallFacing(map, Number(o.x) + .5, Number(o.y) + .5) : null;
    let x = Number(o.x) + .5, y = Number(o.y) + .62, rot = Math.PI + (outdoorHash(k, 5, 19) - .5) * .5; // the front faces the bottom of the map, as the ordinary view draws it
    if (wf) { rot = wf.rot; x = Number(o.x) + .5 - Math.sin(rot) * wf.shift; y = Number(o.y) + .5 + Math.cos(rot) * wf.shift; } // against a wall: square to it, at its face
    if (K.sky) { rot = o.axis === "y" ? Math.PI / 2 : o.facing === "left" ? -Math.PI / 2 : o.facing === "right" ? Math.PI / 2 : o.facing === "up" ? 0 : Math.PI; y = Number(o.y) + .5; } // Skylands v3: square to its tile and the way it guards
    FRAME.x = x; FRAME.y = y; FRAME.z = zAt ? Number(zAt(x, y)) || 0 : 0; FRAME.c = Math.cos(rot); FRAME.s = Math.sin(rot);
    const n0 = n; n = recipe(V, n, o, C, k); if (n - n0 > (K.maxVerts || P.maxVerts)) throw new Error(`prop ${o.kind} over its vertex bound`); kept++; objects.push(o); }
  for (const o of feats) { const n0 = n; n = canopyFeatureOverlay(V, n, o); if (n - n0 > CANOPY_OVERLAY.maxVerts) throw new Error(`canopy feature ${o.canopyFeature} over its vertex bound`); }
  return { data: V.subarray(0, n * OUTDOOR_FLOATS), verts: n, props: kept, objects };
}
// TREES_V27's canopy features in Close View (great trees, round 6): the part of a feature that changes when it is spent, built with
// the props (so gathering a nest or opening a cache rebuilds only the props, outdoorPropSignature, never the tree): a nest's three
// eggs, gone once gathered; a cache's lid shut with its clasp, thrown back on its hinge (`open` radians) once opened, the empty
// hollow dark under it. The rest of each is the great tree's dressing (GREAT_TREE_DRESS.feature), at the same deck height.
export const CANOPY_OVERLAY = f({ kinds: f(["nest", "cache"]), maxVerts: 96, open: 1.95, hollow: f([.12, .08, .05]) });
const canopyOverlayObjects = (map) => (map?.objects || []).filter((o) => o?.canopyFeature && CANOPY_OVERLAY.kinds.includes(o.canopyFeature) && Number.isFinite(Number(o.deckLevel)) && Number.isFinite(Number(o.x)) && Number.isFinite(Number(o.y)));
export const canopyFeatureSpent = (o) => o?.state === "used";
function canopyFeatureOverlay(V, n, o) {
  const FD = GREAT_TREE_DRESS.feature, S = GREAT_TREE_DRESS.nest, x = Number(o.x) + .5, y = Number(o.y) + .5, z = Number(o.deckLevel) * OUTDOOR.terrain.canopyLevel + .01, spent = canopyFeatureSpent(o);
  if (o.canopyFeature === "nest") { if (spent) return n; for (let e = 0; e < 3; e++) { const ex = x + (e - 1) * .2, ey = y + (e === 1 ? .12 : -.07), ez = z + .2, r = .12, hz = .16, pts = [[ex + r, ey, ez], [ex, ey + r, ez], [ex - r, ey, ez], [ex, ey - r, ez]], up = [ex, ey, ez + hz], dn = [ex, ey, ez - hz];
    centre(ex, ey, ez); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; n = pushTri(V, n, pts[i], pts[j], up, S.egg, 7); n = pushTri(V, n, pts[j], pts[i], dn, S.egg, 7); } } return n; }
  const c = FD.cache, th = spent ? CANOPY_OVERLAY.open : 0, yh = y + .2 * c, zh = z + .3 * c, cs = Math.cos(th), sn = Math.sin(th);
  const L = (u, v, w) => [x + u * .28 * c, yh - v * cs + w * sn, zh + v * sn + w * cs]; // u across, v from the hinge toward the front, w up through the lid
  n = hexa(V, n, [L(-1, 0, 0), L(1, 0, 0), L(1, .4 * c, 0), L(-1, .4 * c, 0), L(-1, 0, .08 * c), L(1, 0, .08 * c), L(1, .4 * c, .08 * c), L(-1, .4 * c, .08 * c)], FD.barkHi, 5);
  if (!spent) n = hexa(V, n, [L(-.18, .38 * c, -.12 * c), L(.18, .38 * c, -.12 * c), L(.18, .415 * c, -.12 * c), L(-.18, .415 * c, -.12 * c), L(-.18, .38 * c, .085 * c), L(.18, .38 * c, .085 * c), L(.18, .415 * c, .085 * c), L(-.18, .415 * c, .085 * c)], FD.gold, 7); // the clasp over the front
  else { const h = .005; centre(x, y, zh - 1); n = pushQuad(V, n, [x - .24 * c, y - .16 * c, zh + h], [x + .24 * c, y - .16 * c, zh + h], [x + .24 * c, y + .16 * c, zh + h], [x - .24 * c, y + .16 * c, zh + h], CANOPY_OVERLAY.hollow, 5); } // the empty hollow
  return n;
}

// ---------------------------------------------------------------------------------------------- the buildings
// The houses' drawn heights (OUTDOOR.buildings, scaled by `tall`): wall, lintel (the top of a door's opening), roof pitch a
// tile, ridge cap and flat slab. One frozen object, made once.
const HEIGHTS = (() => { const B = OUTDOOR.buildings, K = B.tall; return f({ wall: B.wall.h * K.wall, lintel: B.wall.lintel * K.door, pitch: B.pitch * K.roof, ridge: B.ridge * K.roof, flat: B.flat * K.roof }); })();
export const outdoorBuildingHeights = () => HEIGHTS;
// Is the Wayfarer, feet at (px, py), inside the house `id` (OUTDOOR.buildings.fade): on one of its tiles that is not its door,
// or on its door tile more than `doorDepth` past the door's edge. Standing in the doorway or beside a wall is outside. Pure.
export function outdoorInsideHouse(map, id, px, py) {
  const w = Math.max(1, Number(map?.width) || 32), tiles = map?.tiles || [], h = Math.max(1, Number(map?.height) || Math.floor(tiles.length / w)), x = Math.floor(px), y = Math.floor(py);
  if (!(x >= 0 && y >= 0 && x < w && y < h)) return false; const t = tiles[y * w + x]; if (!t || t.buildingId !== id || !OUTDOOR.buildings.structures.test(String(t.structure || ""))) return false;
  if (!/Door$/.test(String(t.structure))) return true; const dd = OUTDOOR.buildings.fade.doorDepth;
  switch (t.doorSide) { case "south": return y + 1 - py > dd; case "north": return py - y > dd; case "east": return x + 1 - px > dd; case "west": return px - x > dd; default: return true; }
}
// The houses of a section (shelters and hamlets: tiles whose `structure` is a shack's or a district's wall, inside or door,
// grouped by buildingId). Returns { data, verts, walls (vertices of walls, first), roofs: [{ id, start, count, x0, y0, x1, y1 }] }:
// the walls of every house first, then each house's roof as its own run, so a roof can be left out while the rest is drawn.
// Pure.
export function outdoorBuildings(map, R = null, D = HEIGHTS) { // R: the relief (each wall stands on its tile's level, a roof on its house's first); D: the heights (tests compare others)
  const B = OUTDOOR.buildings, w = Math.max(1, Number(map?.width) || 32), tiles = map?.tiles || [], h = Math.max(1, Number(map?.height) || Math.floor(tiles.length / w));
  const houses = new Map();
  for (let i = 0; i < w * h; i++) { const t = tiles[i]; if (!t?.buildingId || !B.structures.test(String(t.structure || ""))) continue; let H = houses.get(t.buildingId);
    if (!H) { if (houses.size >= B.max) continue; H = { id: t.buildingId, cells: [], x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity, look: t.shelterFamily || t.districtStyle || "" }; houses.set(t.buildingId, H); }
    const x = i % w, y = Math.floor(i / w); H.cells.push(i); H.x0 = Math.min(H.x0, x); H.y0 = Math.min(H.y0, y); H.x1 = Math.max(H.x1, x + 1); H.y1 = Math.max(H.y1, y + 1); }
  if (!houses.size) return { data: new Float32Array(0), verts: 0, walls: 0, roofs: [] };
  const objs = new Map(); for (const o of map?.objects || []) if (o && houses.has(o.id)) objs.set(o.id, o);
  let cells = 0; for (const H of houses.values()) cells += H.cells.length; // the bound: a tile's walls and lintel (5 x 36), its roof (two quads) and four edge faces in two parts, a ridge a house
  const V = new Float32Array((cells * B.perTile + houses.size * 36) * OUTDOOR_FLOATS); let n = 0; const roofs = [];
  const lookOf = (H) => { const o = objs.get(H.id); return B.looks[o?.family] || B.looks[o?.districtStyle] || B.looks[H.look] || B.looks.other; };
  const inHouse = (H, x, y) => x >= 0 && y >= 0 && x < w && y < h && tiles[y * w + x]?.buildingId === H.id;
  const T = B.wall.t, Hw = D.wall, side = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };
  // the walls: a slab along each wall side, inside its tile; a lintel over a door
  for (const H of houses.values()) { const L = lookOf(H), wc = hex01(L.wall), tc = hex01(L.trim);
    for (const i of H.cells) { const t = tiles[i], x = i % w, y = Math.floor(i / w), w0 = n;
      const slab = (dx, dy, z0, z1, col, top) => { // the wall on side (dx, dy) of tile (x, y), from z0 to z1
        const xa = dx > 0 ? x + 1 - T : x, xb = dx < 0 ? x + T : x + 1, ya = dy > 0 ? y + 1 - T : y, yb = dy < 0 ? y + T : y + 1;
        n = hexa(V, n, [[xa, ya, z0], [xb, ya, z0], [xb, yb, z0], [xa, yb, z0], [xa, ya, z1], [xb, ya, z1], [xb, yb, z1], [xa, yb, z1]], col, L.mat, top); };
      for (const sd of t.wallSides || []) { const d = side[sd]; if (d) slab(d[0], d[1], 0, Hw, wc, tc); }
      if (t.doorSide && side[t.doorSide]) { const d = side[t.doorSide]; slab(d[0], d[1], D.lintel, Hw, tc, tc); }
      const dz = R ? Math.max(0, R.top[i]) : 0; if (dz) for (let v = w0; v < n; v++) V[v * OUTDOOR_FLOATS + 2] += dz; }
    }
  const walls = n;
  // the roofs: one run a house. Gable: the height over (X, Y) falls from the ridge (the long axis' middle line) to the eaves.
  for (const H of houses.values()) { const L = lookOf(H), rc = hex01(L.roof), tc = hex01(L.trim), o = objs.get(H.id), start = n;
    const flat = o?.roofProfile === "flat" || o?.roofProfile === "stepped", alongX = H.x1 - H.x0 >= H.y1 - H.y0, half = (alongX ? H.y1 - H.y0 : H.x1 - H.x0) / 2, mid = alongX ? (H.y0 + H.y1) / 2 : (H.x0 + H.x1) / 2;
    const zr = (X, Y) => flat ? Hw + D.flat : Hw + Math.min(D.ridge, Math.max(0, half - Math.abs((alongX ? Y : X) - mid)) * D.pitch);
    const e = B.eave;
    for (const i of H.cells) { const x = i % w, y = Math.floor(i / w);
      // the roof over this tile, reaching `e` past its edges where the house ends (the eaves overhang)
      const ox0 = inHouse(H, x - 1, y) ? 0 : e, ox1 = inHouse(H, x + 1, y) ? 0 : e, oy0 = inHouse(H, x, y - 1) ? 0 : e, oy1 = inHouse(H, x, y + 1) ? 0 : e;
      const xa = x - ox0, xb = x + 1 + ox1, ya = y - oy0, yb = y + 1 + oy1, za = (X, Y) => zr(Math.min(Math.max(X, H.x0), H.x1), Math.min(Math.max(Y, H.y0), H.y1)) - (X < H.x0 || X > H.x1 || Y < H.y0 || Y > H.y1 ? e * D.pitch : 0);
      // a gable crossing this tile is split at the ridge so both slopes stay planar
      const r = mid, segs = []; if (!flat && (alongX ? (ya < r && yb > r) : (xa < r && xb > r))) { if (alongX) segs.push([xa, xb, ya, r], [xa, xb, r, yb]); else segs.push([xa, r, ya, yb], [r, xb, ya, yb]); } else segs.push([xa, xb, ya, yb]);
      for (const [p0, p1, q0, q1] of segs) { centre((p0 + p1) / 2, (q0 + q1) / 2, -1); n = pushQuad(V, n, [p0, q0, za(p0, q0)], [p1, q0, za(p1, q0)], [p1, q1, za(p1, q1)], [p0, q1, za(p0, q1)], rc, 7); }
      // the gable ends and fascia: where the house ends, a face from the wall's top up to the roof's edge
      for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { if (inHouse(H, x + dx, y + dy)) continue;
        const ax = dx > 0 ? x + 1 : x, bx = dx < 0 ? x : x + 1, ay = dy > 0 ? y + 1 : y, by = dy < 0 ? y : y + 1, A = dx !== 0 ? [ax, y] : [x, ay], Bp = dx !== 0 ? [ax, y + 1] : [x + 1, ay];
        const pts = [A, Bp]; if (!flat && (alongX ? (dx !== 0 && A[1] < r && Bp[1] > r) : (dy !== 0 && A[0] < r && Bp[0] > r))) pts.splice(1, 0, alongX ? [ax, r] : [r, ay]);
        centre(x + .5, y + .5, Hw * .5); for (let k = 0; k < pts.length - 1; k++) { const P0 = pts[k], P1 = pts[k + 1], z0 = zr(P0[0], P0[1]), z1 = zr(P1[0], P1[1]); if (z0 - Hw < .01 && z1 - Hw < .01) continue;
          const fc = flat ? tc : hex01(L.wall), a0 = [P0[0], P0[1], Hw], a1 = [P1[0], P1[1], Hw];
          n = z0 - Hw < .01 ? pushTri(V, n, a0, a1, [P1[0], P1[1], z1], fc, L.mat) : z1 - Hw < .01 ? pushTri(V, n, a0, a1, [P0[0], P0[1], z0], fc, L.mat) : pushQuad(V, n, a0, a1, [P1[0], P1[1], z1], [P0[0], P0[1], z0], fc, L.mat); } } }
    if (!flat) { const len = alongX ? [H.x0 - e, H.x1 + e] : [H.y0 - e, H.y1 + e], z = Hw + Math.min(D.ridge, half * D.pitch); // the ridge beam
      FRAME.x = alongX ? (len[0] + len[1]) / 2 : mid; FRAME.y = alongX ? mid : (len[0] + len[1]) / 2; FRAME.z = z - .03; FRAME.c = alongX ? 1 : 0; FRAME.s = alongX ? 0 : 1; n = pbox(V, n, 0, 0, 0, (len[1] - len[0]) / 2, .05, .08, tc, 5); }
    const dz = R ? Math.max(0, R.top[H.cells[0]]) : 0; if (dz) for (let v = start; v < n; v++) V[v * OUTDOOR_FLOATS + 2] += dz;
    roofs.push({ id: H.id, start, count: n - start, x0: H.x0, y0: H.y0, x1: H.x1, y1: H.y1, flat, base: dz }); } // flat, base: for outdoorRoofTopAt
  return { data: V.subarray(0, n * OUTDOOR_FLOATS), verts: n, walls, roofs };
}

// CLOSE_VIEW_SKY_DISCS (Tim, 2026-12-22: "the platforms should be 3D floating platforms in Close View, so they look realistic"):
// a skyway's floating discs (skylands.ts SKY_DISCS, map.skyDiscs) as solids at their real height. Before, Close View painted them
// flat on the ground (the ordinary renderer's world capture). Each disc is a lens: a pale top at `level` levels over the ground
// under its centre (Close View's level height on the relief, the flat floor's LIFT_PER_LEVEL off it), a gold rim band `rim` deep,
// and an underside of lavender stone tapering `under` down to `underK` of its radius, closed below. The disc's radius is the
// game's (its footing), so the top is exactly where the feet stand. `sides` facets; static (no bob), built once a section with
// the other solids, so it costs nothing a frame and needs no reduced-motion case. Colours follow the Standard View's drawSkyDisc.
// Skylands v3 (skylands.ts SKY_GRAND): an island's cliff in Close View (terrain face kind 7, close-view-gl.ts): pale stone (`light`: the
// tile colour's base share and its grain), a gold course under each level's lip (`band`: where in a level it begins and is full,
// `goldMix`), the foot fading into the cloud (`foot` tiles, `cloudMix`), lit (`lit`) with a share of the sky's light (`ambient`) so a
// face turned from the sun is still ivory, not grey.
// Skylands v3: the islands' dressing in Close View is bounded by the tier the scene is built at (outdoorTreeDressQuality: the scene is
// rebuilt when it changes): at most `budget` vertices of it (each piece counted at its kind's maxVerts, the list's order kept, so the
// arches over the ways come first), and on the low tier no cloud falls or shafts of light (`lowSkip`; the ordinary view keeps them).
export const SKY_PROPS = f({ budget: f({ low: 12000, balanced: 22000, full: 30000 }), lowSkip: f(["skyCloudfall", "skyShaft"]), seaReach: 3 }); // seaReach: the cloud sea drawn this far round the islands (skySeaSkirt)
// The tiles of a `:v3` Skyland the heightfield draws: every island and path tile, and the cloud sea within `reach` tiles of them. Pure.
export function skySeaSkirt(tiles, w, h, reach) {
  const keep = new Uint8Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const t = tiles[y * w + x]; if (!t || t.kind === "void") continue;
    for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) { const X = x + dx, Y = y + dy; if (X >= 0 && Y >= 0 && X < w && Y < h) keep[Y * w + X] = 1; } }
  return keep;
}
export const SKY_FACE = f({ light: f([.86, .16]), band: f([.86, .94]), goldMix: .78, gold: f([.84, .67, .26]), foot: 1.1, cloudMix: .82, cloud: f([.97, .97, .99]), lit: .72, ambient: .55 });
export const CLOSE_VIEW_SKY_DISCS = f({ sides: 24, rim: .1, under: .55, underK: .42, keel: .12, top: f([.9, .88, .95]), centre: f([.92, .9, .96]), rimCol: f([.85, .72, .4]), underCol: f([.56, .54, .63]), keelCol: f([.42, .4, .5]), mat: 2, underMat: 1, max: 8 }); // mat: the top and rim (2, smooth like the Standard View's disc); underMat: the stone under it (1)
// The drawn height of a disc's top: the ground under its centre plus its level at the given level height. Pure.
export function outdoorDiscTopZ(d, R, unit) { return (R ? outdoorSurfaceZ(R, d.x, d.y) : 0) + (Number(d.level) || 0) * unit; }
export function outdoorDiscMesh(map, R = null) {
  const D = CLOSE_VIEW_SKY_DISCS, list = (map?.skyDiscs || []).slice(0, D.max), unit = R ? OUTDOOR.terrain.level : LIFT_PER_LEVEL, N = D.sides;
  const V = new Float32Array(list.length * N * 7 * 3 * OUTDOOR_FLOATS); let n = 0;
  for (const d of list) {
    const r = Number(d.r) || 1, top = outdoorDiscTopZ(d, R, unit), z1 = top - D.rim, z2 = top - D.rim - D.under, z3 = z2 - D.keel, rk = r * D.underK;
    const ring = (rad, z, i) => { const a = i / N * 6.2832; return [d.x + Math.cos(a) * rad, d.y + Math.sin(a) * rad, z]; };
    const c = [d.x, d.y, top], bottom = [d.x, d.y, z3];
    for (let i = 0; i < N; i++) { const j = i + 1;
      centre(d.x, d.y, top - 1); n = pushTri(V, n, c, ring(r, top, i), ring(r, top, j), i % 2 ? D.top : D.centre, D.mat); // the top, faintly ribbed
      centre(d.x, d.y, (top + z1) / 2); n = pushQuad(V, n, ring(r, top, i), ring(r, top, j), ring(r, z1, j), ring(r, z1, i), D.rimCol, D.mat); // the gold rim
      centre(d.x, d.y, z1); n = pushQuad(V, n, ring(r, z1, i), ring(r, z1, j), ring(rk, z2, j), ring(rk, z2, i), D.underCol, D.underMat); // the underside
      centre(d.x, d.y, z2 + 1); n = pushTri(V, n, ring(rk, z2, i), ring(rk, z2, j), bottom, D.keelCol, D.underMat); } // the keel under it
  }
  return { data: V.subarray(0, n * OUTDOOR_FLOATS), verts: n, discs: list.length };
}
// the solids with the discs after them (the discs are part of the static mesh: no new draw call)
function withDiscs(mesh, map, R) { if (!map?.skyDiscs?.length) return mesh; const dm = outdoorDiscMesh(map, R); if (!dm.verts) return mesh;
  const data = new Float32Array((mesh.verts + dm.verts) * OUTDOOR_FLOATS); data.set(mesh.data, 0); data.set(dm.data, mesh.verts * OUTDOOR_FLOATS);
  return { ...mesh, data, verts: mesh.verts + dm.verts, discs: dm.discs }; }

// The outdoor scene of a section for the GPU: the sky, the per-tile ground and the static solids, rebuilt only when its
// signature changes (a dig, a block, a felled tree). Cached per map.
const SCENES = new WeakMap();
export function outdoorScene(map, relief = false) { // relief: build the heightfield and stand the solids on it (the GPU can draw it)
  if (!map || typeof map !== "object") return null; const sig = outdoorSignature(map), psig = outdoorPropSignature(map), sky = outdoorSky(map); let sc = SCENES.get(map);
  if (sc && sc.sig === sig && sc.psig === psig && sc.sky === sky && sc.relief === relief && sc.tq === DRESS.quality) return sc;
  const same = sc && sc.sig === sig && sc.sky === sky && sc.relief === relief && sc.tq === DRESS.quality, R = relief ? outdoorRelief(map) : null, terrain = same ? sc.terrain : outdoorTerrainData(map), mesh = same ? sc.mesh : withDiscs(outdoorMesh(map, sky, R), map, R), houses = same ? sc.houses : outdoorBuildings(map, R);
  const props = outdoorProps(map, R ? (x, y) => outdoorSurfaceZ(R, x, y) : null), ground = same ? sc.ground : R ? outdoorTerrainMesh(map, R) : null;
  sc = { sig, psig, sky, relief, tq: DRESS.quality, R, terrain, mesh, props, houses, ground, solids: joinSolids(mesh, props, houses), key: {} }; SCENES.set(map, sc); return sc; // tq: the great trees' dressing tier (GREAT_TREE_DRESS); // key: a fresh object each rebuild (the GPU side uploads when it changes)
}
// outcrops, trees, props and houses in one buffer, the roofs last (one draw call, or one a run when a roof is left out).
// housesAt: where the houses begin in it (a roof's start is counted from there); roofStart: where the roofs begin.
// propsAt..housesAt: the props' vertices (close-view-gl.ts draws them after the creature silhouette pass, Tim 2026-11-19)
function joinSolids(a, b, c) { const verts = a.verts + b.verts + c.verts, housesAt = a.verts + b.verts, propsAt = a.verts; if (verts === a.verts) return { data: a.data, verts, propsAt, housesAt, roofStart: verts };
  const data = new Float32Array(verts * OUTDOOR_FLOATS); data.set(a.data, 0); data.set(b.data, a.verts * OUTDOOR_FLOATS); data.set(c.data, housesAt * OUTDOOR_FLOATS); return { data, verts, propsAt, housesAt, roofStart: housesAt + c.walls }; }
// The props of an interior floor for the GPU (the same solids, on the floor's own heights), rebuilt only when one changes.
const PROP_SCENES = new WeakMap();
export function propScene(map, zAt = null, seen = null) { // seen: what the fog of war has shown (null: everything); an unseen prop is not built
  if (!map || typeof map !== "object") return null; const psig = outdoorPropSignature(map, seen); let sc = PROP_SCENES.get(map);
  if (sc && sc.psig === psig) return sc; const props = outdoorProps(map, zAt, seen);
  sc = { psig, props, solids: props, key: {} }; PROP_SCENES.set(map, sc); return sc;
}

// Roof decks (roof-decks.ts): the drawn height of a house's roof over the point (X, Y), as outdoorBuildings lays it (the walls'
// height, then the gable's rise from the eaves or the flat roof's slab, all scaled by `tall`), on the relief's top at the house's first tile. `deck` is
// a roof-decks.ts deck ({ x0, y0, x1, y1, roofProfile, cells }). Pure.
// A house's roof as outdoorBuildings drew it (a `roofs` entry: { x0, y0, x1, y1, flat, base }): its drawn top over (X, Y), the
// eaves' overhang left out. Pure, no allocation.
export function outdoorRoofTopAt(r, X, Y) {
  const D = HEIGHTS, x = Math.min(Math.max(X, r.x0), r.x1), y = Math.min(Math.max(Y, r.y0), r.y1), alongX = r.x1 - r.x0 >= r.y1 - r.y0;
  const half = (alongX ? r.y1 - r.y0 : r.x1 - r.x0) / 2, mid = alongX ? (r.y0 + r.y1) / 2 : (r.x0 + r.x1) / 2;
  return (Number(r.base) || 0) + D.wall + (r.flat ? D.flat : Math.min(D.ridge, Math.max(0, half - Math.abs((alongX ? y : x) - mid)) * D.pitch));
}
// LANDFORM_DECKS (landform-decks.ts, landscape 46): a land deck's walked top, flat at its level at the ground's scale (a level is
// OUTDOOR.terrain.level, as the tiles round it are drawn). Pure.
export function landDeckSurfaceZ(deck, X, Y) { return (Number(deck?.level) || 0) * OUTDOOR.terrain.level; }
// The land decks' solids, built once a section with the props: a ledge a slab of rock (its underside tucked toward the face it stands
// against), an arch a slab that thickens toward its two shoulders (its underside the arch's curve over the pass), a span or catwalk a
// deck of planks with, on a railed one, posts and a rope each side, and under a span a few hanging lianas. At most
// LANDFORM_DECKS.view.maxVerts by tier (cells past it are left out, never half a cell). Pure.
const LAND_DECK_COLOR = Object.freeze({ ledge: [.55, .53, .48], arch: [.6, .55, .48], span: [.45, .33, .2], catwalk: [.56, .44, .3], rope: [.78, .66, .42], liana: [.24, .4, .18], post: [.3, .22, .13] });
// landscape 47's polish (LANDFORM_DECKS.look.view): a ledge's slab and a moss cap; an arch in `archSeg` pieces a cell along its run, its
// underside a round intrados from shoulder to shoulder; planks laid on a frame, each its own tone; a railed deck's rope in two sagging strands.
const landDeckCellVerts = (d) => (d.kind === "span" || d.kind === "catwalk" ? 36 + 24 + (d.rail ? 72 + 48 : 0) + (d.kind === "span" ? 12 : 0) : d.kind === "arch" ? 24 * LANDFORM_DECKS.look.view.archSeg + 12 + 6 : 36 + 6);
export function landDeckVertsBound(map) { const D = Array.isArray(map?.canopyDecks) ? map.canopyDecks : null; if (!D) return 0; let n = 0; for (const d of D) if (typeof d?.kind === "string" && d.kind !== "canopy" && Array.isArray(d.cells)) n += d.cells.length * landDeckCellVerts(d);
  return Math.min(n, LANDFORM_DECKS_VIEW.maxVerts[DRESS.quality] || LANDFORM_DECKS_VIEW.maxVerts.balanced); }
function landDeckSolids(V, n, map, cap) {
  const U = OUTDOOR.terrain.level, Vw = LANDFORM_DECKS_VIEW, w = Math.max(1, Number(map.width) || 32), tiles = map.tiles || [], end = n + cap, at = new Map();
  for (const d of map.canopyDecks) if (typeof d?.kind === "string" && d.kind !== "canopy") for (const i of d.cells || []) { if (!at.has(i)) at.set(i, []); at.get(i).push(Number(d.level)); }
  const box = (x0, y0, x1, y1, z0, z1, col, mat, b0 = 0) => { centre((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); const P = (x, y, z) => [x, y, z];
    n = pushQuad(V, n, P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), col, mat); // top
    n = pushQuad(V, n, P(x0 + b0, y0 + b0, z0), P(x1 - b0, y0 + b0, z0), P(x1 - b0, y1 - b0, z0), P(x0 + b0, y1 - b0, z0), col.map((v) => v * .7), mat); // under
    n = pushQuad(V, n, P(x0, y0, z1), P(x1, y0, z1), P(x1 - b0, y0 + b0, z0), P(x0 + b0, y0 + b0, z0), col.map((v) => v * .85), mat);
    n = pushQuad(V, n, P(x0, y1, z1), P(x1, y1, z1), P(x1 - b0, y1 - b0, z0), P(x0 + b0, y1 - b0, z0), col.map((v) => v * .85), mat);
    n = pushQuad(V, n, P(x0, y0, z1), P(x0, y1, z1), P(x0 + b0, y1 - b0, z0), P(x0 + b0, y0 + b0, z0), col.map((v) => v * .8), mat);
    n = pushQuad(V, n, P(x1, y0, z1), P(x1, y1, z1), P(x1 - b0, y1 - b0, z0), P(x1 - b0, y0 + b0, z0), col.map((v) => v * .8), mat); };
  const Lv = LANDFORM_DECKS.look.view, moss = Lv.moss, P = (x, y, z) => [x, y, z];
  for (const d of map.canopyDecks) { if (typeof d?.kind !== "string" || d.kind === "canopy" || !Array.isArray(d.cells)) continue; const L = Number(d.level), top = L * U, per = landDeckCellVerts(d), nC = d.cells.length;
    d.cells.forEach((i, k) => { if (n + per > end) return; const x = i % w, y = Math.floor(i / w), g = (Number(tiles[i]?.elev) || 0) * U, j = outdoorHash(x, y, 77) * .08, base = LAND_DECK_COLOR[d.kind] || LAND_DECK_COLOR.ledge, col = base.map((v) => Math.min(1, v * (.92 + j)));
      if (d.kind === "ledge") { box(x, y, x + 1, y + 1, top - Vw.slab.ledge, top, col, 0, .18); // the slab, tapering under; a moss cap over part of it
        if (outdoorHash(x, y, 91) < LANDFORM_DECKS.look.moss.ledge) { const a0 = .1 + outdoorHash(x, y, 92) * .3, a1 = a0 + .3 + outdoorHash(x, y, 93) * .3; centre(x + .5, y + .5, top - .2); n = pushQuad(V, n, P(x + a0, y + .12, top + .012), P(x + a1, y + .1, top + .012), P(x + a1 - .05, y + .86, top + .012), P(x + a0 + .04, y + .9, top + .012), moss, 4); }
        else { centre(x + .5, y + .5, top - .2); n = pushQuad(V, n, P(x + .2, y + .2, top + .006), P(x + .8, y + .25, top + .006), P(x + .75, y + .8, top + .006), P(x + .25, y + .75, top + .006), col.map((v) => Math.min(1, v * 1.08)), 0); } return; }
      if (d.kind === "arch") { // in pieces along the run, the underside a round intrados: thin at the crown, down to the ground at the shoulders
        const prev = d.cells[k - 1], next = d.cells[k + 1], dir = next != null ? next - i : prev != null ? i - prev : 1, alongX = Math.abs(dir) === 1, sgn = Math.sign(dir) || 1, S = Lv.archSeg, H = Math.max(0, top - g);
        const under = (t) => { const c = nC > 1 ? Math.min(1, Math.abs(k + t - nC / 2) / (nC / 2)) : 1; return Math.max(Vw.slab.arch, H * .96 * (1 - Math.sqrt(Math.max(0, 1 - c * c)))); };
        for (let q = 0; q < S; q++) { const t0 = q / S, t1 = (q + 1) / S, u0 = sgn > 0 ? t0 : 1 - t0, u1 = sgn > 0 ? t1 : 1 - t1, z0 = top - under(t0), z1 = top - under(t1);
          const A = alongX ? [x + u0, y] : [x, y + u0], B = alongX ? [x + u1, y] : [x, y + u1], o = alongX ? [0, 1] : [1, 0], cz = (z0 + z1) / 2 * .5 + top * .5, tone = col.map((v, c) => Math.min(1, v * (.96 + outdoorHash(x * 3 + q, y, 95) * .1) + (c === 1 ? .01 : 0)));
          centre((A[0] + B[0]) / 2 + o[0] / 2, (A[1] + B[1]) / 2 + o[1] / 2, cz);
          n = pushQuad(V, n, P(A[0], A[1], top), P(B[0], B[1], top), P(B[0] + o[0], B[1] + o[1], top), P(A[0] + o[0], A[1] + o[1], top), tone, 0); // its walked top
          n = pushQuad(V, n, P(A[0], A[1], z0), P(B[0], B[1], z1), P(B[0] + o[0], B[1] + o[1], z1), P(A[0] + o[0], A[1] + o[1], z0), tone.map((v) => v * .62), 0); // the intrados
          n = pushQuad(V, n, P(A[0], A[1], top), P(B[0], B[1], top), P(B[0], B[1], z1), P(A[0], A[1], z0), tone.map((v) => v * .84), 0); // its two faces
          n = pushQuad(V, n, P(A[0] + o[0], A[1] + o[1], top), P(B[0] + o[0], B[1] + o[1], top), P(B[0] + o[0], B[1] + o[1], z1), P(A[0] + o[0], A[1] + o[1], z0), tone.map((v) => v * .8), 0); }
        if (k === 0 || k === nC - 1) { const z = top - under(k === 0 ? 0 : 1); centre(x + .5, y + .5, (z + top) / 2); const e = k === 0 ? 0 : 1; // an end cap at the shoulder
          if (alongX) n = pushQuad(V, n, P(x + (sgn > 0 ? e : 1 - e), y, top), P(x + (sgn > 0 ? e : 1 - e), y + 1, top), P(x + (sgn > 0 ? e : 1 - e), y + 1, z), P(x + (sgn > 0 ? e : 1 - e), y, z), col.map((v) => v * .78), 0);
          else n = pushQuad(V, n, P(x, y + (sgn > 0 ? e : 1 - e), top), P(x + 1, y + (sgn > 0 ? e : 1 - e), top), P(x + 1, y + (sgn > 0 ? e : 1 - e), z), P(x, y + (sgn > 0 ? e : 1 - e), z), col.map((v) => v * .78), 0); }
        if (outdoorHash(x, y, 96) < LANDFORM_DECKS.look.moss.arch) { centre(x + .5, y + .5, top - .3); n = pushQuad(V, n, P(x + .15, y + .2, top + .012), P(x + .7, y + .15, top + .012), P(x + .8, y + .7, top + .012), P(x + .2, y + .85, top + .012), moss, 4); }
        return; }
      const ax = d.axis !== "y", t0 = top - Vw.slab[d.kind]; box(ax ? x : x + .1, ax ? y + .1 : y, ax ? x + 1 : x + .9, ax ? y + .9 : y + 1, t0, top - .03, LAND_DECK_COLOR.post.map((v) => v * 1.25), 7, 0); // the frame (stringers)
      for (let q = 0; q < 4; q++) { const a0 = q / 4 + .02, a1 = (q + 1) / 4 - .02, tone = Lv.plank.map((v) => Math.min(1, v * (.86 + outdoorHash(x * 4 + q, y, 97) * .28))), zt = top + (outdoorHash(x, y * 4 + q, 98) - .5) * .02; centre(x + .5, y + .5, t0); // a plank, its own tone
        n = ax ? pushQuad(V, n, P(x + a0, y + .06, zt), P(x + a1, y + .06, zt), P(x + a1, y + .94, zt), P(x + a0, y + .94, zt), tone, 7) : pushQuad(V, n, P(x + .06, y + a0, zt), P(x + .94, y + a0, zt), P(x + .94, y + a1, zt), P(x + .06, y + a1, zt), tone, 7); }
      if (d.kind === "span") { const Lc = LAND_DECK_COLOR.liana; for (const f of [.3, .7]) { const lx = ax ? x + f : x + .5, ly = ax ? y + .5 : y + f, len = .5 + outdoorHash(x, y, 81 + f * 10) * .7; centre(lx, ly, t0 - len / 2); n = pushQuad(V, n, [lx - .03, ly, t0], [lx + .03, ly, t0], [lx + .02, ly, t0 - len], [lx - .02, ly, t0 - len], Lc, 4); } }
      if (d.rail) { const Pc = LAND_DECK_COLOR.post, Rc = LAND_DECK_COLOR.rope, H = Vw.rail, q = Vw.post, sag = Lv.sag; for (const side of [.12, .88]) { const sx = ax ? x + .5 : x + side, sy = ax ? y + side : y + .5;
        box(sx - q, sy - q, sx + q, sy + q, top, top + H, Pc, 5, 0);
        for (const h of [.85, .48]) { const zA = top + H * h, at = (f) => (ax ? [x + f, y + side, zA - Math.sin(f * Math.PI) * sag] : [x + side, y + f, zA - Math.sin(f * Math.PI) * sag]); // a strand, sagging between the posts
          for (const [f0, f1] of [[0, .5], [.5, 1]]) { const a = at(f0), b = at(f1); centre((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, top); n = pushQuad(V, n, a, b, [b[0], b[1], b[2] - .035], [a[0], a[1], a[2] - .035], Rc, 7); } } } } }); }
  return n;
}
export function outdoorRoofZ(deck, X, Y, R = null) {
  // a great tree's canopy layer (trees.ts TREES_V23): its level at the tree's drawn scale
  if (!deck) return 0; if (deck.land) return landDeckSurfaceZ(deck, X, Y); /* LANDFORM_DECKS: a land deck at the ground's scale */ if (deck.canopy) { const L = R?.limbSurfs?.[Number(deck.tier) || 0] ?? (deck.tier ? null : R?.limbSurf), tx = Math.floor(X), ty = Math.floor(Y), i = ty * (R?.w || 32) + tx, c = L?.corners; // a limb of the network: its walked ramp (canopyLimbSurface)
    if (c && tx >= 0 && ty >= 0 && tx < R.w && ty < R.h && c[i * 4] === c[i * 4]) { const fx = Math.min(1, Math.max(0, X - tx)), fy = Math.min(1, Math.max(0, Y - ty)), k = i * 4; return ((c[k] * (1 - fx) + c[k + 1] * fx) * (1 - fy) + (c[k + 3] * (1 - fx) + c[k + 2] * fx) * fy) * OUTDOOR.terrain.canopyLevel; }
    return deck.level * OUTDOOR.terrain.canopyLevel; } const D = HEIGHTS, Hw = D.wall, flat = deck.roofProfile === "flat" || deck.roofProfile === "stepped"; // the tall (scaled) heights, as drawn
  const alongX = deck.x1 - deck.x0 >= deck.y1 - deck.y0, half = (alongX ? deck.y1 - deck.y0 : deck.x1 - deck.x0) / 2, mid = alongX ? (deck.y0 + deck.y1) / 2 : (deck.x0 + deck.x1) / 2;
  const x = Math.min(Math.max(X, deck.x0), deck.x1), y = Math.min(Math.max(Y, deck.y0), deck.y1);
  const roof = flat ? Hw + D.flat : Hw + Math.min(D.ridge, Math.max(0, half - Math.abs((alongX ? y : x) - mid)) * D.pitch);
  return roof + (R && deck.cells?.length ? Math.max(0, R.top[deck.cells[0]] || 0) : 0);
}
