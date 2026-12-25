// The Grove Ascent (Tim, 2026-12-24: "a crossing dungeon type... like a great tree, a condensed great tree. You have to go from the
// base to the top, and sometimes from the top to the base, with a winding series of branches. It's like a grove... the only dungeon
// you can play in Close View so far"). A rare crossing, rolled once when an ordinary crossing in tree country is first generated
// (`groveAscent` on its history: the version, 0 for none; a crossing generated before has no pin and never becomes one).
//
// It is not a new engine: the map is a closed glade of moss and roots (32 by 32, a section's size, walled by root wood), and on it
// the great tree package (trees.ts growTrees, at the Rite's tree version 29) grows a grove: a climbed tree wound round its trunk,
// companion trunks whose crowns join it in one canopy (shared decks and bridges), the limb network with its forks, loops, vistas and
// landings, upper tiers, features (caches, nests, rain pools, shrines) and the canopy's own creatures. Everything that holds on a
// great tree holds here (game.ts treeArea): the decks, the tiers, the footing of release 1420, the falls (FALL, `fall.canopy`,
// FALL_LETHAL: lethal from five levels) and, on an ascent, the glider.
// - Ascent (most): she starts at the roots by the climb's foot and the warden waits on the crown, where the tree's door was.
// - Descent (`descentShare`): she starts on the crown and the warden waits in the root hollow by the climb's foot. The glider does
//   not open in a descent (GROVE_ASCENT.text.noGlide), so the way down is the climb; the vine down from a vista is not laid there.
// The warden is the crossing's guardian (boss, gateWarden): its fall clears the crossing and pays once (dungeon-completion.ts), and
// the cleared return opens where it fell. The route is proved by groveAscentRoute (walked a level at a time, deck and wood alike,
// no jump, no glide, no tool); a map whose goal it cannot reach is laid again from the next attempt.
// Bounded: at most `attempts` tree layouts once per crossing generation; nothing per frame.
import { hashSeed } from "./random.js?v=r1437-d429719c3c48";
import { growTrees, mendCanopyLayer } from "./trees.js?v=r1437-d429719c3c48";
import { reachableFromPlaza, trappedTiles, sectionRegion, FALL_DAMAGE } from "./landscape.js?v=r1437-d429719c3c48";
import { roofDeckIndex } from "./roof-decks.js?v=r1437-d429719c3c48";

export const GROVE_ASCENT = Object.freeze({
  // the pin a grove first generated now takes (history `groveAscent`). 1: the grove of release 1428 (today's look and way, kept
  // byte for byte for every grove already pinned 1); 2 (Tim, 2026-12-25): the Ashwood default, GROVE_DEFAULT below
  version: 2,
  rollVersion: 1, // the roll's own hash namespace (groveAscentRoll), kept at 1 so the same crossings become groves under every pin
  regionsVersion: 46, // the world regions read for the roll (landscape.ts regionAt at this version), pinned so the roll never moves
  // of the ordinary crossings first generated from this version on, in sections of these regions (hashed per crossing); none elsewhere
  rate: Object.freeze({ jungle: 1 / 16, forest: 1 / 20, amber: 1 / 20 }),
  descentShare: .3, // of the Grove Ascents, the share laid as a descent (hashed per crossing)
  size: 32,
  treeVersion: 29, // trees.ts: the Rite's tree at version 29 (broad, layer, limb network, tiers, grove, features, life)
  attempts: 16, // tree layouts tried, each from its own hashed site; the first with `minCompanions` joined trunks and a proved route wins, else the best proved one
  minCompanions: 2, // joined companion trunks wanted (with the climbed tree: three trunks or more)
  clearing: 2, // tiles round the glade's middle kept open (the trees stand round it)
  floor: Object.freeze({ moss: "fungusFloor", roots: "rootFloor", wall: "stranglerFig", knot: "rootKnot", cap: "glowcap", lamp: "groveLantern" }), // the wall: a cage of roots (the Karst Jungle's strangler fig), drawn as roots, not a ridge
  // The lantern rest (Tim, 2026-12-25: "the groves can have a midsection safe point"): one along the way, about halfway: in an ascent
  // the first crown at or past `rest.ascent` of the route (else the first bough past half), in a descent the first bough past
  // `rest.descent` (a mid tier). Reached (within `reach` tiles, at its height), it is lit; a death after that wakes her there.
  rest: Object.freeze({ ascent: .4, descent: .5, reach: .9, levels: .6 }),
  dress: Object.freeze({ roots: .3, caps: .05, knots: .03, lanterns: 8, lanternGap: 4 }), // shares of the free floor; lanterns on posts (blocked tiles)
  rootFoes: Object.freeze({ kinds: Object.freeze(["rootBrute", "coilStalker", "veilMoth"]) /* the verdant ruins' own (adventures.ts) that walk a crossing */, count: Object.freeze([2, 4]), gap: 4, clearOfStart: 6 }),
  warden: Object.freeze({ kind: "rootBrute", name: "Grove Warden" }),
  // the look: denser, interior-lit gloom than a great tree in the open (Close View: close-view-outdoor.ts OUTDOOR's own tables, no new
  // sky: a night mood, so the carried light is at its strongest, over a fen's murky sky)
  look: Object.freeze({ mood: "night", sky: "fog" }),
  goalCache: true, // a chest beside the warden (the game's own loot, once)
  text: Object.freeze({
    name: "Grove Ascent", descentName: "Grove Descent",
    enterUp: "A grove of great trunks, close and dark, lit by fungus and old lanterns. The way out is at the top: climb.",
    enterDown: "You stand in the crown of a grove of great trunks. The way out is down among the roots. The air here will not hold a wing.",
    restName: "Grove lantern", restLit: "The lantern holds your place.", restWoke: "You wake by the grove lantern. The climb is still yours.",
    noGlide: "The grove's air won't hold a wing.",
    lore: "Trunks crowd together over a floor of moss and roots. Somebody hung lanterns here, long ago, all the way up.",
  }),
});

// ---------------------------------------------------------------- the passes (Tim, 2026-12-25: "six visual passes and routing passes on the grove dungeon")
// Seven looks and six route grammars over the same great-tree package; 0 in each is release 1428's grove, which every grove pinned 1
// keeps (nothing below is read at 0, so its generation is byte for byte). From pin 2 a new grove takes GROVE_DEFAULT (the Ashwood, look
// 7, and Braid or Hub). The dev query (`?groveLook=N&groveRoute=N`, read once) or a test (setGrovePasses) overrides either axis for a
// preview. The passes are written on the map they laid (groveAscent.look, .route): the views read the look from the map.
// Presentation numbers are 0-255 RGB unless named 0-1.
const fz = Object.freeze, look = (o) => fz(o);
export const GROVE_PASSES = fz({
  version: 1,
  query: fz({ look: "groveLook", route: "groveRoute" }),
  restCrown: .08, restBand: fz([fz([.35, .7]), fz([.31, .74])]), // the shares of the way searched for it, in turn // a route pass's lantern rest: the wood nearest the middle of the way, a crown counted this share of the way nearer
  hopClear: 1, // a hop's gap: nothing to stand on within this many levels under her own less one (open air)
  look: fz([null,
    // 1 Lantern Hollow: old lanterns everywhere, the only light warm amber; umber bark, olive moss; a close brown dark
    look({ name: "Lantern Hollow", line: "warm lantern light in a close umber dark: many lanterns, olive moss, dark bark",
      sky: fz({ zenith: [10, 7, 5], horizon: [44, 28, 16], haze: [58, 38, 22], ridge: [20, 14, 9], ambient: [.3, .25, .2], sun: [255, 186, 116], sunAz: 210, sunEl: 55, sunK: .16, clouds: .6, cloud: [40, 30, 22], cloudDark: .5, stars: 0, moon: 0, grade: [1.06, .98, .88, 1.04], torch: 1 }),
      fog: fz({ near: .8, far: .72 }), light: fz({ torch: [255, 172, 92], reach: 1.15, strength: 1.15 }), vignette: .44,
      air: fz({ deep: [.2, .13, .07], deepMix: .6, dapple: .08, under: .45 }), tree: fz({ bark: fz(["#5e3e22", "#2e1c0e"]), leaf: fz(["#4a5a22", "#647a2e", "#334218", "#7a9238"]) }),
      canopy: fz({ fringe: 0, share: .5 }), dress: fz({ roots: .35, caps: .015, knots: .03, lanterns: 16, lanternGap: 3 }),
      glow: fz({ lantern: fz([1, .7, .3]), cap: fz([.95, .78, .45]), exit: fz([1, .68, .32]), rest: fz([1, .74, .36]) }),
      std: fz({ wash: "26,15,6", washA: .42, light: "255,168,84", lightR: 4.2, lightA: .34, glowR: 2.2, glowA: .42, motes: 8, mote: "255,196,120", drift: "fall", shafts: 0 }) }),
    // 2 Foxfire: no lanterns to speak of; the light is the fungus's, cyan and green, under a violet-black canopy of silver bark and teal leaf
    look({ name: "Foxfire", line: "bioluminescent: dense glowcaps and spores, cyan light, silver bark and teal leaves",
      sky: fz({ zenith: [4, 8, 20], horizon: [14, 38, 50], haze: [18, 56, 66], ridge: [8, 18, 24], ambient: [.22, .38, .44], sun: [120, 255, 220], sunAz: 230, sunEl: 62, sunK: .12, clouds: .3, cloud: [20, 40, 50], cloudDark: .6, stars: .3, moon: 0, grade: [.9, 1.04, 1.08, 1], torch: .95 }),
      fog: fz({ near: .85, far: .85 }), light: fz({ torch: [110, 255, 214], reach: 1, strength: .9 }), vignette: .42,
      air: fz({ deep: [.05, .25, .3], deepMix: .7, dapple: .04, under: .5 }), tree: fz({ bark: fz(["#6a6e70", "#2c3034"]), leaf: fz(["#1e5a58", "#2c7a74", "#123e3c", "#3aa496"]) }),
      canopy: fz({ fringe: 0, share: .5 }), dress: fz({ roots: .2, caps: .1, knots: .02, lanterns: 3, lanternGap: 6 }),
      glow: fz({ lantern: fz([.5, .95, 1]), cap: fz([.35, 1, .85]), exit: fz([.4, 1, .9]), rest: fz([.45, 1, .9]) }),
      std: fz({ wash: "4,22,30", washA: .44, light: "110,255,214", lightR: 3.6, lightA: .26, glowR: 1.8, glowA: .5, motes: 24, mote: "130,255,225", drift: "rise", shafts: 0 }) }),
    // 3 Moonshaft: a thin canopy, moonlight falling in shafts through it, cold and clear; pale bark, blue-green leaf, few lanterns
    look({ name: "Moonshaft", line: "moonlit: a thinner canopy, cold light in shafts and dapple, pale bark, clear air",
      sky: fz({ zenith: [12, 18, 40], horizon: [70, 86, 120], haze: [88, 102, 138], ridge: [30, 36, 54], ambient: [.42, .48, .66], sun: [200, 214, 255], sunAz: 250, sunEl: 72, sunK: .7, clouds: 0, cloud: [62, 72, 104], cloudDark: .3, stars: .9, moon: 1, grade: [.94, .99, 1.08, 1], torch: .8 }),
      fog: fz({ near: 1.2, far: 1.25 }), light: fz({ torch: [210, 222, 255], reach: 1, strength: .8 }), vignette: .3,
      air: fz({ deep: [.18, .24, .4], deepMix: .5, dapple: .48, under: .3 }), tree: fz({ bark: fz(["#9c9a92", "#57554e"]), leaf: fz(["#2c4c52", "#3e6a6c", "#1c3438", "#5a8a86"]) }),
      canopy: fz({ fringe: 3, share: .35 }), dress: fz({ roots: .25, caps: .03, knots: .03, lanterns: 4, lanternGap: 6 }),
      glow: fz({ lantern: fz([.8, .88, 1]), cap: fz([.6, .8, 1]), exit: fz([.7, .85, 1]), rest: fz([.8, .9, 1]) }),
      std: fz({ wash: "10,16,40", washA: .34, light: "200,214,255", lightR: 3.4, lightA: .2, glowR: 1.8, glowA: .3, motes: 6, mote: "220,230,255", drift: "fall", shafts: 4 }) }),
    // 4 Ember Hollows: lit red from below, as if the roots smoulder; charcoal bark, rust and amber leaves, sparks rising
    look({ name: "Ember Hollows", line: "ember-lit hollows: red light from below, charcoal bark, rust leaves, rising sparks",
      sky: fz({ zenith: [26, 8, 6], horizon: [118, 40, 16], haze: [148, 58, 24], ridge: [40, 14, 8], ambient: [.5, .3, .22], sun: [255, 120, 60], sunAz: 200, sunEl: 12, sunK: .35, clouds: .5, cloud: [80, 30, 18], cloudDark: .6, stars: 0, moon: 0, grade: [1.1, .94, .84, 1.05], torch: 1.1 }),
      fog: fz({ near: .9, far: .9 }), light: fz({ torch: [255, 120, 60], reach: 1.1, strength: 1.2 }), vignette: .4,
      air: fz({ deep: [.3, .08, .03], deepMix: .65, dapple: .06, under: .4 }), tree: fz({ bark: fz(["#3a2a22", "#160e0a"]), leaf: fz(["#7a2e14", "#a84a20", "#4e1c0c", "#c8702c"]) }),
      canopy: fz({ fringe: 0, share: .5 }), dress: fz({ roots: .45, caps: .01, knots: .07, lanterns: 8, lanternGap: 4 }),
      glow: fz({ lantern: fz([1, .45, .15]), cap: fz([1, .5, .2]), exit: fz([1, .4, .12]), rest: fz([1, .5, .2]) }),
      std: fz({ wash: "40,8,2", washA: .38, light: "255,120,60", lightR: 4, lightA: .3, glowR: 2, glowA: .46, motes: 18, mote: "255,140,60", drift: "rise", shafts: 0 }) }),
    // 5 Mistwood: a drowned white-green fog close round her, heavy hanging leaf, moss everywhere, the trunks looming out of it
    look({ name: "Mistwood", line: "thick pale fog close in, heavy hanging canopy, mossy roots everywhere, trunks looming",
      sky: fz({ zenith: [96, 112, 104], horizon: [150, 170, 158], haze: [170, 188, 176], ridge: [110, 124, 116], ambient: [.66, .72, .68], sun: [230, 240, 220], sunAz: 220, sunEl: 55, sunK: .25, clouds: .9, cloud: [200, 210, 204], cloudDark: .2, stars: 0, moon: 0, grade: [.96, 1.02, .98, .96], torch: .6 }),
      fog: fz({ near: .45, far: .45 }), light: fz({ torch: [240, 236, 200], reach: .9, strength: .7 }), vignette: .26,
      air: fz({ deep: [.55, .62, .58], deepMix: .85, dapple: .05, under: .25 }), tree: fz({ bark: fz(["#4e5a3a", "#26301a"]), leaf: fz(["#3c6a3a", "#58884e", "#284a28", "#7aa868"]) }),
      canopy: fz({ fringe: -1, share: .6 }), dress: fz({ roots: .6, caps: .04, knots: .04, lanterns: 6, lanternGap: 5 }),
      glow: fz({ lantern: fz([1, .95, .7]), cap: fz([.8, 1, .8]), exit: fz([.85, 1, .8]), rest: fz([.9, 1, .8]) }),
      std: fz({ wash: "196,214,204", washA: .3, light: "250,246,220", lightR: 3, lightA: .16, glowR: 1.6, glowA: .3, motes: 10, mote: "236,244,236", drift: "fall", shafts: 0 }) }),
    // 6 Bloomfall: a rose-violet dusk, the crowns in pink blossom, petals drifting, plum bark, lanterns rose-gold
    look({ name: "Bloomfall", line: "rose dusk: crowns in pink blossom, drifting petals, plum bark, rose-gold lanterns",
      sky: fz({ zenith: [40, 18, 60], horizon: [188, 90, 120], haze: [168, 90, 130], ridge: [60, 28, 50], ambient: [.52, .4, .54], sun: [255, 150, 170], sunAz: 195, sunEl: 9, sunK: .45, clouds: .2, cloud: [200, 120, 150], cloudDark: .3, stars: .4, moon: 0, grade: [1.04, .96, 1.04, 1.02], torch: 1 }),
      fog: fz({ near: 1, far: 1 }), light: fz({ torch: [255, 170, 200], reach: 1, strength: 1 }), vignette: .34,
      air: fz({ deep: [.3, .12, .24], deepMix: .55, dapple: .2, under: .34 }), tree: fz({ bark: fz(["#5a3646", "#2a1420"]), leaf: fz(["#a8406e", "#d0679a", "#6e2448", "#f0a0c4"]) }),
      canopy: fz({ fringe: -1, share: .5 }), dress: fz({ roots: .3, caps: .03, knots: .03, lanterns: 10, lanternGap: 4 }),
      glow: fz({ lantern: fz([1, .6, .8]), cap: fz([1, .7, .9]), exit: fz([1, .6, .85]), rest: fz([1, .66, .86]) }),
      std: fz({ wash: "40,12,36", washA: .3, light: "255,170,200", lightR: 3.8, lightA: .24, glowR: 2, glowA: .4, motes: 16, mote: "255,176,214", drift: "fall", shafts: 0 }) }),
    // 7 Ashwood (Tim, 2026-12-25, the default from grove version 2: GROVE_DEFAULT): Lantern Hollow recoloured. "Ash gray... petrified
    // wood... not black... ash white and gray with some green, and maybe some flecks of red". Ash-white and grey petrified bark with
    // cream highlights; living green leaf with a share of bare grey limbs (leaf[2]); small red accents (tree.accent: a crown clump in
    // `accentEvery` and the berries in Close View; the falling motes in the Standard View); the lanterns kept, warm amber; clear air,
    // not fogged or dusty. Its own floor kinds (floor: pale ash ground, petrified roots, a cage of petrified roots, a lantern on ash).
    look({ name: "Ashwood", line: "Lantern Hollow in ash: ash-white and grey petrified wood, cream highlights, green and bare limbs, flecks of red, warm lanterns",
      sky: fz({ zenith: [70, 72, 76], horizon: [168, 162, 150], haze: [150, 146, 138], ridge: [96, 94, 90], ambient: [.66, .64, .6], sun: [238, 236, 230], sunAz: 210, sunEl: 48, sunK: .45, clouds: .45, cloud: [196, 194, 190], cloudDark: .3, stars: 0, moon: 0, grade: [1, 1, 1.01, 1.03], torch: .7 }),
      fog: fz({ near: 1.15, far: 1.2 }), light: fz({ torch: [255, 182, 104], reach: 1, strength: .8 }), vignette: .3,
      air: fz({ deep: [.4, .39, .37], deepMix: .4, dapple: .16, under: .32 }),
      tree: fz({ bark: fz(["#cdc9be", "#878480"]), leaf: fz(["#66804a", "#86a066", "#9c978c", "#acc488"]), tint: "#ddd6c866", accent: "#b8382c", accentEvery: 9, face: fz(["#bdb5a5", "#7f796f"]), under: "#8a8478" }),
      floor: fz({ moss: "ashMoss", roots: "ashRoot", wall: "petrifiedCage", lamp: "ashLantern" }),
      // the Standard View's wood and canopy in ash (renderer.ts and landscape-render.ts read these through setTreeLook / STD_GROVE; no
      // other look has them, so every other map's canopy draws as before): the tree tiles painted as these kinds (`paint`), the colours of
      // those paints (`wood`), the canopy layer's cells and limb bands (`layer`, over CANOPY_LAYER_DRAW), a red fleck on one layer cell in `fleckEvery`
      stdWood: fz({
        paint: fz({ canopyBranch: "ashBranch", canopyCrown: "ashCrown", canopyTrunk: "ashTrunk", canopyLeaf: "ashLeaf" }),
        wood: fz({ plank: fz(["#d2ccbf", "#a39d91"]), grain: "#7d777055", moss: "#86a066aa", crown: fz(["#8d9779", "#7b8468"]), crownSpeck: fz(["#a3ad8c", "#bab6ab", "#76825f", "#8d8b84"]), leaf: "#7f9462", leafSpeck: fz(["#9aae7a", "#a8a69c", "#6f8456"]), red: "#b8382c" }),
        trail: "#f3ecdcb0", trailShade: "#5a554d4d", rim: "#efe7d4cc", rimInset: "#5f5a5199",
        layer: fz({ top: fz(["#8c9478", "#9a9d8e", "#7f8a6a", "#a5a395"]), under: "#77726a", limb: fz(["#aaa59a", "#b7b2a6"]), limbEdge: "#6f6a62", worn: "#e2dac8" }), fleckEvery: 11 }),
      tiles: fz({ canopyTrunk: "#aeaba3", canopyBranch: "#c0bcb1", canopyLeaf: "#6e8f48" }), exitWood: fz(["#8f897e", "#c4bcab"]), // Close View: the grove's wood in ash (in place of the atlas's browns), the way out's hollow
      canopy: fz({ fringe: 0, share: .5 }), dress: fz({ roots: .35, caps: 0, knots: 0, lanterns: 16, lanternGap: 3 }),
      glow: fz({ lantern: fz([1, .72, .34]), cap: fz([1, .42, .32]), exit: fz([1, .7, .36]), rest: fz([1, .76, .4]) }),
      std: fz({ wash: "150,144,134", washA: .1, light: "255,176,96", lightR: 4, lightA: .26, glowR: 2.2, glowA: .38, motes: 10, mote: "200,52,40", drift: "fall", shafts: 0 }) }),
  ]),
  // the glow decor a look adds in Close View (a lit head on each lantern post, a lit cap on each glowcap), at most `max` heads
  glowDecor: fz({ max: 64, lantern: fz({ h: 1.3, w: .16, tall: .2 }), cap: fz({ h: .34, r: .3 }) }),
  route: fz([null,
    // 1 Thread: every shortcut taken out (loops, rejoins and every bridge the grove can do without): one way, the long spiral, then the sky-bridges in a line
    fz({ name: "Thread", line: "one way only: the long spiral up the climbed trunk, then the sky-bridges in a single line", grammar: "thread" }),
    // 2 Braid: the goal is a crown reached two ways that share no bridge; everything else is taken out
    fz({ name: "Braid", line: "two strands that part after the climb and rejoin at the far crown", grammar: "braid" }),
    // 3 Hub: the climbed crown is the hub; bridges between the other crowns are taken out, so each is a spoke; the cache on another spoke
    fz({ name: "Hub", line: "the climbed crown is a hub: a spoke to each trunk, the warden at the end of the longest, the cache on another", grammar: "hub" }),
    // 4 Relay: the crowns in a chain, nearest to farthest; a bridge that skips one is taken out; the cache on the last but one
    fz({ name: "Relay", line: "trunk to trunk in a chain, each crown in turn, the cache on the last but one and the warden on the last", grammar: "relay" }),
    // 5 Broken bridge: one sky-bridge on the way has lost a plank: a Jump over a one-tile gap at her own height (the only way across)
    fz({ name: "Broken Bridge", line: "the one way across has a missing plank: a level Jump over a one-tile gap, no other way", grammar: "broken" }),
    // 6 Plunge: the crown whose way down takes the most short drops onto the tier or bough below (`ledge` levels at most: a landing, never lethal)
    fz({ name: "Plunge", line: "made for the way down: short drops from bough to deck to bough (no glider), the climb the way up", grammar: "plunge", ledge: 3, hurt: .5, minDrops: 2 }),
  ]),
});
let PASS_OVERRIDE = null, PASS_QUERY = null;
const passIndex = (v, list) => { const n = Math.floor(Number(v)); return n >= 0 && n < list.length ? n : 0; };
// Tests and the lab: generate with these passes (null: back to the query, or today's).
export function setGrovePasses(p) { PASS_OVERRIDE = p ? fz({ look: passIndex(p.look, GROVE_PASSES.look), route: passIndex(p.route, GROVE_PASSES.route) }) : null; return PASS_OVERRIDE; }
export function grovePassOverride() {
  if (PASS_OVERRIDE) return PASS_OVERRIDE;
  if (!PASS_QUERY) { let q = null; try { q = typeof location !== "undefined" && location?.search ? new URLSearchParams(location.search) : null; } catch { q = null; }
    PASS_QUERY = fz({ look: passIndex(q?.get(GROVE_PASSES.query.look), GROVE_PASSES.look), route: passIndex(q?.get(GROVE_PASSES.query.route), GROVE_PASSES.route) }); }
  return PASS_QUERY;
}
// The default of a grove first generated at pin 2 or later (Tim, 2026-12-25: the Ashwood look; the way "Braid" or "Hub", each new
// grove its own seeded roll, `routes` in equal shares). The route is rolled once, written on the grove's history (`groveRoute`,
// game.ts generatePinnedDungeon) and on its map (groveAscent.route), so it is the same every load; the dev query or setGrovePasses
// still overrides either axis for a preview (a pass other than 0 wins). Pin 1 never reads this.
export const GROVE_DEFAULT = fz({ version: 2, look: 7, routes: fz([2, 3]) });
export function groveDefaultRoute(seed, id) { const R = GROVE_DEFAULT.routes; return R[Math.min(R.length - 1, Math.floor(frac(`${seed}:grove-route:v${GROVE_DEFAULT.version}:${id}`) * R.length))]; }
// The passes a grove of this pin is laid with: pin 1, the query or override (0 and 0: today's); pin 2 on, the default under them.
// route: the route already pinned on its history, if any.
export function grovePassesFor(seed, id, version = GROVE_ASCENT.version, route = null) {
  const o = grovePassOverride(); if (!(Number(version) >= GROVE_DEFAULT.version)) return o;
  const pinned = Number(route), r = o.route || (pinned >= 1 && pinned < GROVE_PASSES.route.length ? pinned : groveDefaultRoute(seed, id));
  return fz({ look: o.look || GROVE_DEFAULT.look, route: r });
}
// A tile of a grove's lantern post, under any look (its own kind, or a look's: GROVE_PASSES.look floor.lamp).
const LAMPS = new Set([GROVE_ASCENT.floor.lamp]); for (const L of GROVE_PASSES.look) if (L?.floor?.lamp) LAMPS.add(L.floor.lamp);
export const isGroveLamp = (kind) => LAMPS.has(kind);
// The floor kinds a look lays (its own over the grove's), or the grove's own.
const groveFloor = (L) => (L?.floor ? fz({ ...GROVE_ASCENT.floor, ...L.floor }) : GROVE_ASCENT.floor);
// The look pass a grove was laid with (null: today's look).
export const groveLookOf = (map) => (map?.groveAscent && GROVE_PASSES.look[Number(map.groveAscent.look) | 0]) || null;
// The look pass's sky for Close View (close-view-outdoor.ts outdoorSky reads it in place of the region's under its mood): the same
// record outdoorSkyMix builds, from the pass's own numbers. One per pass, made once.
const LOOK_SKY = new Map(), c01 = (c) => fz(c.map((v) => v / 255)), hx01 = (h) => { const n = parseInt(String(h).slice(1, 7), 16); return fz([(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]); };
export function groveLookSky(map) {
  const L = groveLookOf(map); if (!L) return null; let s = LOOK_SKY.get(L); if (s) return s; const k = L.sky, D = Math.PI / 180, az = k.sunAz * D, el = k.sunEl * D;
  s = fz({ id: "grove", mood: "grove", zenith: c01(k.zenith), horizon: c01(k.horizon), haze: c01(k.haze), ridge: c01(k.ridge), ridgeH: .02, rough: .6,
    sun: fz([Math.cos(az) * Math.cos(el), Math.sin(az) * Math.cos(el), Math.sin(el)]), sunC: fz(k.sun.map((v) => v / 255 * k.sunK)), ambient: fz([...k.ambient]),
    clouds: k.clouds, grade: fz([...k.grade]), crown: hx01(L.tree.leaf[1]), bark: hx01(L.tree.bark[0]), frost: 0, cloud: c01(k.cloud), cloudDark: k.cloudDark, stars: k.stars, moon: k.moon, planet: 0, lightning: 0, torch: k.torch });
  LOOK_SKY.set(L, s); return s;
}
// A look pass's bark and leaves in place of a tree's own look (trees.ts TREES.looks' shape), or null.
export const groveTreeLook = (map) => groveLookOf(map)?.tree || null;
// The look pass's carried light, fog and air for Close View's frame (close-view.ts): writes the frame's numbers in place. Nothing allocated.
const TORCH01 = new Map();
export function groveLookFrame(F, map) {
  const L = groveLookOf(map); if (!L) return false; let t = TORCH01.get(L); if (!t) TORCH01.set(L, t = c01(L.light.torch));
  F.fogNear *= L.fog.near; F.fogFar *= L.fog.far; F.fogP[0] = F.fogNear; F.fogP[1] = F.fogFar; F.reach = F.fogFar + 2;
  F.torch[0] = t[0]; F.torch[1] = t[1]; F.torch[2] = t[2]; F.torchP[0] *= L.light.reach; F.torchP[1] *= L.light.strength; F.finish[0] = L.vignette; return true;
}
// The Standard View's look (renderer.ts, over the grove's floor and trees, under the HUD): a wash of the pass's gloom over the view,
// its light round her and on each lantern and glowcap in view, moon shafts and drifting motes (spores, sparks, petals). Bounded: the
// tiles in view, `motes` and `shafts` a frame; still with reduced motion (the motes stand where they are). Nothing allocated per frame
// but the gradients the canvas makes.
export function drawGroveLookStd(ctx, g, s, now, l, t, r, b, reduce = false) {
  const L = groveLookOf(g?.map); if (!L || typeof ctx?.fillRect !== "function") return 0; const S = L.std, p = g.player, tiles = g.map.tiles; let drawn = 0;
  ctx.save(); ctx.globalCompositeOperation = "source-over"; ctx.fillStyle = `rgba(${S.wash},${S.washA})`; ctx.fillRect(l * s, t * s, (r - l) * s, (b - t) * s);
  const glow = (x, y, R, rgb, a) => { if (typeof ctx.createRadialGradient !== "function") return; const gr = ctx.createRadialGradient(x * s, y * s, 0, x * s, y * s, R * s); gr.addColorStop(0, `rgba(${rgb},${a})`); gr.addColorStop(1, `rgba(${rgb},0)`); ctx.fillStyle = gr; ctx.fillRect((x - R) * s, (y - R) * s, 2 * R * s, 2 * R * s); drawn++; };
  ctx.globalCompositeOperation = "lighter"; glow(p.x + .5, p.y + .5, S.lightR, S.light, S.lightA);
  const x0 = Math.max(0, Math.floor(l)), x1 = Math.min(W - 1, Math.ceil(r)), y0 = Math.max(0, Math.floor(t)), y1 = Math.min(W - 1, Math.ceil(b)), lamp = toRgb(L.glow.lantern), cap = toRgb(L.glow.cap);
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const k = tiles[y * W + x]?.kind; if (isGroveLamp(k)) glow(x + .5, y + .4, S.glowR, lamp, S.glowA); else if (k === GROVE_ASCENT.floor.cap) glow(x + .5, y + .5, S.glowR * .6, cap, S.glowA * .7); }
  for (const o of g.map.objects || []) if (o.groveRest && o.state === "lit" && o.x >= l - 2 && o.x <= r + 2 && o.y >= t - 2 && o.y <= b + 2) glow(o.x + .5, o.y + .5, S.glowR * 1.4, toRgb(L.glow.rest), S.glowA);
  if (S.shafts) { ctx.globalCompositeOperation = "lighter"; for (let i = 0; i < S.shafts; i++) { const sx = l + ((i * 7.3 + (reduce ? 0 : now / 4000)) % (r - l + 4)) - 2; ctx.fillStyle = `rgba(${S.light},.07)`; ctx.beginPath(); ctx.moveTo(sx * s, t * s); ctx.lineTo((sx + 1.2) * s, t * s); ctx.lineTo((sx + 3.4) * s, b * s); ctx.lineTo((sx + 1.8) * s, b * s); ctx.fill(); drawn++; } }
  const span = Math.max(1, r - l), tall = Math.max(1, b - t), T = reduce ? 0 : now / 1000, dir = S.drift === "rise" ? -1 : 1; ctx.fillStyle = `rgba(${S.mote},.8)`;
  for (let i = 0; i < S.motes; i++) { const hx = ((i * 0.6180339 + .13) % 1), hy = ((i * 0.4142135 + .37) % 1), x = l + ((hx * span + Math.sin(T * .5 + i) * .6) % span + span) % span, y = t + (((hy * tall + dir * T * (.25 + (i % 3) * .1)) % tall) + tall) % tall;
    ctx.globalAlpha = .45 + .4 * ((i * 37) % 10) / 10; ctx.fillRect(x * s - 1.5, y * s - 1.5, 3, 3); drawn++; }
  ctx.restore(); return drawn;
}
const RGB = new Map(); function toRgb(c) { let v = RGB.get(c); if (!v) RGB.set(c, v = c.map((q) => Math.round(q * 255)).join(",")); return v; }

const W = 32, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], idx = (x, y) => y * W + x;
const frac = (s) => (hashSeed(s) % 100000) / 100000;
export const isGroveAscentMap = (map) => !!map?.groveAscent;
export const groveDescent = (map) => map?.groveAscent?.dir === "descent";

// The crossing's section from its id (dungeon:<seed>:g<n>:<rx>:<ry>:<object>), or null.
export function groveSectionOf(id) { const m = String(id || "").match(/^dungeon:[^:]*:g\d+:(-?\d+):(-?\d+):/); return m ? { rx: Number(m[1]), ry: Number(m[2]) } : null; }
export function groveRegion(seed, id) { const s = groveSectionOf(id); return s ? sectionRegion(seed, s.rx, s.ry, GROVE_ASCENT.regionsVersion).type : null; }
// Is this crossing a Grove Ascent? Pure on the seed and the id. Returns its direction, or null.
export function groveAscentRoll(seed, id) {
  const G = GROVE_ASCENT, rate = G.rate[groveRegion(seed, id)] || 0; if (!(rate > 0)) return null;
  if (frac(`${seed}:grove-ascent:v${G.rollVersion}:${id}`) >= rate) return null;
  return frac(`${seed}:grove-ascent:dir:v${G.rollVersion}:${id}`) < G.descentShare ? "descent" : "ascent";
}

// ---------------------------------------------------------------- the route (the solver)
// Surfaces: every open tile at its height (wood or ground), and every canopy deck cell at its deck's level (tier by tier). A step
// goes to an edge neighbour within one level up or down (the climb's and the layer's own rule; a jump is never needed). Lethal
// ground is never stood on. Returns { reached: Uint8Array per node, nodes, at(x, y, level) } over nodes tile×(1+tiers).
export function groveSurfaces(map) {
  const T = map.tiles, X = roofDeckIndex(map), byKey = new Map(), nodes = [];
  const add = (i, level, deck) => { const k = `${i}:${level}`; if (byKey.has(k)) return; byKey.set(k, nodes.length); nodes.push({ i, level, deck }); };
  for (let i = 0; i < W * W; i++) { const t = T[i]; if (t && !t.blocked) add(i, Number(t.elev) || 0, null); }
  for (const d of X.decks) if (d.canopy) for (const i of d.cells) add(i, d.level, d.id);
  return { nodes, byKey, at: (x, y, level) => byKey.get(`${idx(x, y)}:${level}`) };
}
export function groveReach(map, from, S = groveSurfaces(map), prev = null, opts = null) {
  const seen = new Uint8Array(S.nodes.length), q = []; for (const k of from) if (k != null && !seen[k]) { seen[k] = 1; q.push(k); if (prev) prev[k] = -1; }
  const levelsAt = new Map(); for (let k = 0; k < S.nodes.length; k++) { const n = S.nodes[k]; let L = levelsAt.get(n.i); if (!L) levelsAt.set(n.i, L = []); L.push(k); }
  const gaps = Array.isArray(opts?.gaps) ? opts.gaps : null, hop = !!gaps?.length, drop = Number(opts?.drop) || 0; // GROVE_PASSES.route: a level hop over one of these one-tile gaps (a broken bridge's), and a drop of up to `drop` levels onto what is below (a plunge)
  for (let h = 0; h < q.length; h++) { const n = S.nodes[q[h]], x = n.i % W, y = Math.floor(n.i / W);
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue;
      for (const k of levelsAt.get(idx(nx, ny)) || []) if (!seen[k] && Math.abs(S.nodes[k].level - n.level) <= 1) { seen[k] = 1; q.push(k); if (prev) prev[k] = q[h]; }
      if (hop || drop) { const L = levelsAt.get(idx(nx, ny)) || [], near = L.some((k) => Math.abs(S.nodes[k].level - n.level) <= 1);
        if (drop && !near) { let best = -1; for (const k of L) { const v = S.nodes[k].level; if (v < n.level - 1 && (best < 0 || v > S.nodes[best].level)) best = k; } // a fall lands on the highest thing under it
          if (best >= 0 && !L.some((k) => S.nodes[k].level > n.level + 1 && !S.nodes[k].deck) && n.level - S.nodes[best].level <= drop && !seen[best]) { seen[best] = 1; q.push(best); if (prev) prev[best] = q[h]; } }
        const mt = map.tiles[idx(nx, ny)]; // the gap: a tile nothing stands on near her height (no wood, no root, no deck), open to the sky
        if (hop && mt && gaps.includes(idx(nx, ny)) && !mt.blocked && !((Number(mt.elev) || 0) >= n.level - 1 - GROVE_PASSES.hopClear) && !L.some((k) => S.nodes[k].level >= n.level - 1 - GROVE_PASSES.hopClear)) { const fx = x + 2 * dx, fy = y + 2 * dy; // open air under the gap, then the far side at her own height
          if (fx >= 0 && fy >= 0 && fx < W && fy < W) for (const k of levelsAt.get(idx(fx, fy)) || []) if (!seen[k] && S.nodes[k].level === n.level) { seen[k] = 1; q.push(k); if (prev) prev[k] = q[h]; } } } } }
  return seen;
}
// GROVE_PASSES.route's plunge: the fewest steps from a to b when drops are allowed but their fall damage (FALL_DAMAGE, no landing roll
// counted) may add up to `hurt` of her health at most: a search over (node, damage taken so far) in steps of `unit`. Bounded: nodes x
// (hurt / unit + 1) states. Returns the node list, or null.
function hurtWay(map, S, a, b, opts) {
  const unit = .05, cap = Math.round(opts.hurt / unit), K = cap + 1, N = S.nodes.length, prev = new Int32Array(N * K).fill(-2), q = [a * K]; prev[a * K] = -1;
  const levelsAt = new Map(); for (let k = 0; k < N; k++) { const n = S.nodes[k]; let L = levelsAt.get(n.i); if (!L) levelsAt.set(n.i, L = []); L.push(k); }
  const visit = (k, h, from) => { const st = k * K + h; if (prev[st] !== -2) return; prev[st] = from; q.push(st); };
  for (let hd = 0; hd < q.length; hd++) { const st = q[hd], k = Math.floor(st / K), h = st % K; if (k === b) { const out = []; for (let s2 = st; s2 >= 0; s2 = prev[s2]) { const n = S.nodes[Math.floor(s2 / K)]; out.unshift({ x: n.i % W, y: Math.floor(n.i / W), level: n.level, deck: n.deck }); } return out; }
    const n = S.nodes[k], x = n.i % W, y = Math.floor(n.i / W);
    for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= W) continue; const L = levelsAt.get(idx(nx, ny)) || []; let near = false;
      for (const j of L) if (Math.abs(S.nodes[j].level - n.level) <= 1) { near = true; visit(j, h, st); }
      if (near || L.some((j) => S.nodes[j].level > n.level + 1 && !S.nodes[j].deck)) continue; let best = -1; for (const j of L) { const v = S.nodes[j].level; if (v < n.level - 1 && (best < 0 || v > S.nodes[best].level)) best = j; }
      if (best < 0) continue; const drop = n.level - S.nodes[best].level; if (drop > opts.drop) continue; const h2 = h + Math.round((FALL_DAMAGE[drop] || 0) / unit); if (h2 <= cap) visit(best, h2, st); } }
  return null;
}
// Is the goal reached from the start on foot? (the generator's gate, and the tests' solver)
export function groveAscentRoute(map, opts = map?.groveAscent?.solve || null) {
  const G = map?.groveAscent; if (!G) return false; const S = groveSurfaces(map), a = S.at(G.start.x, G.start.y, G.start.level), b = S.at(G.goal.x, G.goal.y, G.goal.level);
  if (a == null || b == null) return false; if (opts?.hurt) return !!hurtWay(map, S, a, b, opts); return !!groveReach(map, [a], S, null, opts)[b];
}

// The shortest such way from the start to the goal, as [{ x, y, level, deck }] (tests and the lab), or null.
export function groveRoutePath(map, opts = map?.groveAscent?.solve || null) {
  const G = map?.groveAscent; if (!G) return null; const S = groveSurfaces(map), a = S.at(G.start.x, G.start.y, G.start.level), b = S.at(G.goal.x, G.goal.y, G.goal.level); if (a == null || b == null) return null;
  if (opts?.hurt) return hurtWay(map, S, a, b, opts);
  const prev = new Int32Array(S.nodes.length).fill(-2), seen = groveReach(map, [a], S, prev, opts); if (!seen[b]) return null;
  const out = []; for (let k = b; k >= 0; k = prev[k]) { const n = S.nodes[k]; out.unshift({ x: n.i % W, y: Math.floor(n.i / W), level: n.level, deck: n.deck }); } return out;
}
// ---------------------------------------------------------------- the generator
function glade(seed, id, roots = GROVE_ASCENT.dress.roots, F = GROVE_ASCENT.floor) {
  const tiles = [];
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const edge = x === 0 || y === 0 || x === W - 1 || y === W - 1;
    tiles.push(edge ? { x, y, kind: F.wall, blocked: true, landscape: "grove", elev: 0, detail: (x * 7 + y * 3) % 4 } : { x, y, kind: frac(`${seed}:${id}:grove-floor:${x}:${y}`) < roots ? F.roots : F.moss, blocked: false, landscape: "grove", elev: 0, detail: (x * 5 + y * 11) % 4 }); }
  return tiles;
}
function layAttempt(seed, id, k, look = null) {
  const G = GROVE_ASCENT, c = Math.floor(W / 2), r = G.clearing, map = { tiles: look ? glade(seed, id, look.dress.roots, groveFloor(look)) : glade(seed, id), objects: [], enemySpawns: [], exits: {}, landscape: { version: 46, biome: G.look.sky, name: G.text.name }, skyMood: G.look.mood };
  const rx = 4096 + (hashSeed(`${seed}:${id}:grove-site:${k}`) % 60000), ry = -(4096 + (hashSeed(`${seed}:${id}:grove-site-y:${k}`) % 60000)); // the tree package's site: its own, never a real section's
  const ground = (x, y) => { const t = x >= 1 && y >= 1 && x <= 30 && y <= 30 && map.tiles[idx(x, y)]; return !!t && !t.blocked && !t.slope && !(t.elev > 0) && !t.canopy && !(Math.abs(x - c) <= r && Math.abs(y - c) <= r); };
  const tree = growTrees(map, seed, rx, ry, { ground, reachable: (m) => reachableFromPlaza(m, { x: c, y: c }), trapped: (m) => trappedTiles(m, W, W, { x: c, y: c }), version: 14, region: "rite", force: true, broad: true, layer: true, net: true, tiered: true, grove: true, features: true, life: true, safe: false });
  return tree ? { map, rx, ry, companions: (map.canopy.trees || []).filter((t) => t.grove).length } : null;
}
// The foot of the climb: an open ground tile beside the lowest wood of the climbed tree (elev 1), reached from the glade's middle.
function climbFoot(map) {
  const c = Math.floor(W / 2), seen = reachableFromPlaza(map, { x: c, y: c }); let best = null;
  for (let i = 0; i < W * W; i++) { const t = map.tiles[i]; if (!t?.canopy || t.blocked || Number(t.elev) !== 1) continue; const x = i % W, y = Math.floor(i / W);
    for (const [dx, dy] of N4) { const j = idx(x + dx, y + dy), g = map.tiles[j]; if (g && !g.blocked && !g.canopy && !(g.elev > 0) && seen[j] && (!best || j < best.j)) best = { j, x: x + dx, y: y + dy, wood: { x, y } }; } }
  return best;
}
// The crown farthest along the way from the climb's foot: of every trunk's crown tiles (the climbed tree's and each joined companion's),
// the one the most steps away on foot (so the way runs the climb, then the bridges and decks across the grove), and a crown tile of
// the same trunk beside it. Ties go to the lower tile index.
function farCrown(map, foot, opts = null, only = null) { // opts, only: GROVE_PASSES.route (the solver's extra steps; one tree's crown alone)
  const S = groveSurfaces(map), from = S.at(foot.x, foot.y, 0), dist = new Int32Array(S.nodes.length).fill(-1); if (from == null) return null;
  const prev = new Int32Array(S.nodes.length).fill(-2), seen = groveReach(map, [from], S, prev, opts);
  const depth = (k) => { if (dist[k] >= 0) return dist[k]; let n = 0, j = k; const walk = []; while (j >= 0 && dist[j] < 0) { walk.push(j); j = prev[j]; } let base = j >= 0 ? dist[j] : -1; for (let w = walk.length - 1; w >= 0; w--) dist[walk[w]] = ++base; return dist[k]; };
  let best = null;
  for (const tr of map.canopy.trees || []) { if (only && tr !== only) continue; const crown = []; for (let j = 0; j < tr.size; j++) for (let i = 0; i < tr.size; i++) { const x = tr.x0 + i, y = tr.y0 + j, t = map.tiles[idx(x, y)]; if (t?.kind === "canopyTrunk" && Number(t.elev) === Number(tr.top)) crown.push({ x, y }); }
    for (const q of crown) { const k = S.at(q.x, q.y, Number(tr.top)); if (k == null || !seen[k]) continue; const d = depth(k), i = idx(q.x, q.y);
      if (!best || d > best.d || (d === best.d && i < best.i)) best = { d, i, x: q.x, y: q.y, level: Number(tr.top), crown, companion: !!tr.grove }; } }
  if (!best) return null;
  const stand = best.crown.filter((q) => q.x !== best.x || q.y !== best.y).sort((a, b) => (Math.abs(a.x - best.x) + Math.abs(a.y - best.y)) - (Math.abs(b.x - best.x) + Math.abs(b.y - best.y)) || a.y - b.y || a.x - b.x)[0] || best;
  return { mid: { x: best.x, y: best.y }, stand: { x: stand.x, y: stand.y }, top: best.level, steps: best.d, companion: best.companion };
}
// ---------------------------------------------------------------- the route passes' grammars (GROVE_PASSES.route)
// Each works on the grove as laid (its decks and limb paths; trees.ts is never asked again): it takes out whole links (a bridge,
// loop or rejoin: the cells only it holds, never its two ends, never a cell anything stands on) where the grove stays whole without
// them (every feature, creature and trunk's crown still reached on foot), and it picks the goal crown. Returns { ok, tree?, crown?,
// cacheTree?, solve?, note }. A grammar that does not fit leaves the map as it found it (ok false).
const LINKS = new Set(["bridge", "loop", "rejoin"]);
const crownTiles = (map, tr) => { const out = []; for (let j = 0; j < tr.size; j++) for (let i = 0; i < tr.size; i++) { const x = tr.x0 + i, y = tr.y0 + j, t = map.tiles[idx(x, y)]; if (t?.kind === "canopyTrunk" && Number(t.elev) === Number(tr.top)) out.push({ x, y, level: Number(tr.top) }); } return out; };
const treeOfCell = (map, i) => { const x = i % W, y = Math.floor(i / W); let best = null, bd = Infinity; for (const tr of map.canopy.trees || []) { const dx = Math.max(tr.x0 - x, 0, x - (tr.x0 + tr.size - 1)), dy = Math.max(tr.y0 - y, 0, y - (tr.y0 + tr.size - 1)), d = dx + dy; if (d < bd) { bd = d; best = tr; } } return best; };
const climbedTree = (map) => (map.canopy.trees || []).find((t) => !t.grove) || null;
function standing(map) { const at = new Set(); for (const o of map.objects || []) at.add(idx(Math.round(o.x), Math.round(o.y))); for (const q of map.canopyLife || []) at.add(idx(Math.floor(q.x), Math.floor(q.y))); return at; }
function linkInterior(map, p, busy = standing(map)) { const other = new Set(); for (const q of map.canopyPaths) if (q !== p) for (const i of q.cells) other.add(i);
  const cells = p.cells.slice(1, -1).filter((i) => !other.has(i)); return cells.length && !cells.some((i) => busy.has(i)) ? cells : null; }
function cutCells(map, cells, paths = new Set(), add = []) { const undo = { decks: map.canopyDecks, paths: map.canopyPaths };
  map.canopyDecks = map.canopyDecks.map((d) => (Number(d.tier) || 0) || !d.cells.some((i) => cells.has(i)) ? d : { ...d, cells: d.cells.filter((i) => !cells.has(i)) }).filter((d) => d.cells.length);
  map.canopyPaths = [...map.canopyPaths.filter((p) => !paths.has(p)), ...add]; return undo; }
const uncut = (map, u) => { map.canopyDecks = u.decks; map.canopyPaths = u.paths; };
// What must stay reached: every feature but the vine and lookout (gone in a descent and from every grove) at its deck, every canopy
// creature at its deck, and a crown tile of every trunk.
function wholeFrom(map, foot, opts = null, goal = null) {
  const S = groveSurfaces(map), a = S.at(foot.x, foot.y, 0); if (a == null) return false; const seen = groveReach(map, [a], S, null, opts), hit = (x, y, L) => { const k = S.at(x, y, L); return k != null && !!seen[k]; };
  for (const o of map.objects || []) if (o.canopyFeature && o.canopyFeature !== "vine" && o.canopyFeature !== "lookout" && o.deckLevel != null && !N4.concat([[0, 0]]).some(([dx, dy]) => [-1, 0, 1].some((d) => hit(o.x + dx, o.y + dy, o.deckLevel + d)))) return false;
  for (const q of map.canopyLife || []) if (!hit(Math.floor(q.x), Math.floor(q.y), q.deckLevel)) return false;
  for (const tr of map.canopy.trees || []) if (!crownTiles(map, tr).some((c) => hit(c.x, c.y, c.level))) return false;
  return !goal || hit(goal.x, goal.y, goal.level);
}
// The links a way uses: those whose own cells it walks.
function linksOn(map, way) { const on = new Set(way.map((q) => q.x + q.y * W)), out = new Set(); for (const p of map.canopyPaths) if (LINKS.has(p.kind) && (linkInterior(map, p, new Set()) || []).some((i) => on.has(i))) out.add(p); return out; } // the cells only that link holds
function wayBetween(map, a, b, opts = null) { const S = groveSurfaces(map), ka = S.at(a.x, a.y, a.level), kb = S.at(b.x, b.y, b.level); if (ka == null || kb == null) return null; if (opts?.hurt) return hurtWay(map, S, ka, kb, opts);
  const prev = new Int32Array(S.nodes.length).fill(-2), seen = groveReach(map, [ka], S, prev, opts); if (!seen[kb]) return null;
  const out = []; for (let k = kb; k >= 0; k = prev[k]) { const n = S.nodes[k]; out.unshift({ x: n.i % W, y: Math.floor(n.i / W), level: n.level, deck: n.deck }); } return out; }
// Take out every link not kept that the grove can do without (in the order they were laid). Returns how many went.
function thinLinks(map, foot, keep = new Set(), goal = null, opts = null) { let gone = 0;
  for (const p of [...map.canopyPaths]) { if (!LINKS.has(p.kind) || keep.has(p)) continue; const cells = linkInterior(map, p); if (!cells) continue;
    const u = cutCells(map, new Set(cells), new Set([p])); if (wholeFrom(map, foot, opts, goal)) gone++; else uncut(map, u); }
  return gone; }
const footAt = (foot) => ({ x: foot.x, y: foot.y, level: 0 });
const crownGoal = (cr) => ({ x: cr.mid.x, y: cr.mid.y, level: cr.top });
// A crown tile of `tr` to stand a thing beside: not the start, the goal or the warden's tile.
function crownSpot(map, tr, avoid = []) { const c = crownTiles(map, tr).filter((q) => !avoid.some((a) => a && a.x === q.x && a.y === q.y)); return c[0] || null; }
function groveShape(RT, map, foot) {
  mendCanopyLayer(map); // the layer as loadArea keeps it (smoothed, regrouped, kept to what the crown reaches), before any link is taken out
  const r = groveShapeCore(RT, map, foot); if (!r.ok || r.solve?.gaps) return r; // a broken bridge's far side is kept as laid (game.ts loadArea does not mend it)
  const u0 = { decks: map.canopyDecks, paths: map.canopyPaths, life: map.canopyLife, objects: map.objects }; mendCanopyLayer(map); // what loadArea keeps of the layer, kept here, so the map proved is the map played
  if (wholeFrom(map, foot, r.solve)) return r; Object.assign(map, { canopyDecks: u0.decks, canopyPaths: u0.paths, canopyLife: u0.life, objects: u0.objects }); return { ok: false, note: "mended away" };
}
function groveShapeCore(RT, map, foot) {
  const u0 = { decks: map.canopyDecks, paths: map.canopyPaths }, fail = (note) => { uncut(map, u0); return { ok: false, note }; }, F = footAt(foot);
  const comps = (map.canopy.trees || []).filter((t) => t.grove), home = climbedTree(map);
  const reach = (tr, opts = null) => { const cr = farCrown(map, foot, opts, tr); return cr ? { tr, cr } : null; };
  if (RT.grammar === "thread") { const before = farCrown(map, foot); if (!before) return fail("no crown"); const gone = thinLinks(map, foot, new Set(), crownGoal(before)); const cr = farCrown(map, foot);
    return cr ? { ok: true, crown: cr, note: { links: gone } } : fail("no crown"); }
  if (RT.grammar === "braid") { let best = null;
    for (const tr of comps) { const r = reach(tr); if (!r) continue; const goal = crownGoal(r.cr), A = wayBetween(map, F, goal); if (!A) continue; const LA = linksOn(map, A); if (!LA.size) continue;
      const cells = new Set(); for (const p of LA) for (const i of linkInterior(map, p, new Set()) || []) cells.add(i); const u = cutCells(map, cells, LA); const B = wayBetween(map, F, goal); uncut(map, u); if (!B) continue;
      const LB = linksOn(map, B); if ([...LB].some((p) => LA.has(p))) continue; if (!best || r.cr.steps > best.cr.steps) best = { ...r, LA, LB, goal }; }
    if (!best) return fail("no two strands"); const keep = new Set([...best.LA, ...best.LB]), gone = thinLinks(map, foot, keep, best.goal);
    return { ok: true, crown: best.cr, note: { links: gone, strands: [[...best.LA].map((p) => p.id), [...best.LB].map((p) => p.id)] } }; }
  if (RT.grammar === "hub") { if (!home || !comps.length) return fail("no hub"); let gone = 0;
    for (const p of [...map.canopyPaths]) { if (p.kind !== "bridge") continue; const a = treeOfCell(map, p.cells[0]), b = treeOfCell(map, p.cells.at(-1)); if (a === home || b === home || a === b) continue;
      const cells = linkInterior(map, p); if (!cells) continue; const u = cutCells(map, new Set(cells), new Set([p])); if (wholeFrom(map, foot)) gone++; else uncut(map, u); }
    const spokes = comps.map((tr) => reach(tr)).filter(Boolean).sort((a, b) => b.cr.steps - a.cr.steps); if (!spokes.length) return fail("no spoke");
    const left = map.canopyPaths.filter((p) => p.kind === "bridge" && ![treeOfCell(map, p.cells[0]), treeOfCell(map, p.cells.at(-1))].includes(home)).length;
    return { ok: true, crown: spokes[0].cr, cacheTree: spokes[1]?.tr || null, note: { links: gone, spokes: spokes.length, rim: left } }; }
  if (RT.grammar === "relay") { if (!home || comps.length < 2) return fail("too few trunks");
    const inside = (q, tr) => treeOfCell(map, idx(q.x, q.y)) === tr && Math.abs(q.level - Number(tr.top)) <= 3; // on that trunk's crown (the trunk nearest, near its top)
    const chainOf = (last) => { const cr = farCrown(map, foot, null, last), way = cr && wayBetween(map, F, crownGoal(cr)); if (!way) return null; const seq = [];
      for (const q of way) for (const tr of comps) if (inside(q, tr) && !seq.includes(tr)) seq.push(tr); return seq.at(-1) === last ? { cr, seq } : null; }; // the trunks' crowns the way passes, in turn
    let best = null; for (const tr of comps) { const c = chainOf(tr); if (c && (!best || c.seq.length > best.seq.length || (c.seq.length === best.seq.length && c.cr.steps > best.cr.steps))) best = { tr, ...c }; }
    if (!best || best.seq.length < 2) return fail("no chain of crowns"); const chain = [home, ...best.seq]; let gone = 0;
    for (const p of [...map.canopyPaths]) { if (p.kind !== "bridge") continue; const a = chain.indexOf(treeOfCell(map, p.cells[0])), b = chain.indexOf(treeOfCell(map, p.cells.at(-1))); if (a < 0 || b < 0 || Math.abs(a - b) <= 1) continue; // a bridge that skips a crown of the chain
      const cells = linkInterior(map, p); if (!cells) continue; const u = cutCells(map, new Set(cells), new Set([p])); const c = wholeFrom(map, foot) && chainOf(best.tr); if (c && c.seq.length >= best.seq.length) gone++; else uncut(map, u); }
    const end = chainOf(best.tr); if (!end) return fail("no chain of crowns");
    return { ok: true, crown: end.cr, tree: best.tr, cacheTree: end.seq.at(-2), note: { links: gone, chain: end.seq.length + 1 } }; }
  if (RT.grammar === "broken") { const pre = farCrown(map, foot); if (!pre) return fail("no crown"); thinLinks(map, foot, new Set(), crownGoal(pre)); const cr = farCrown(map, foot); if (!cr) return fail("no crown");
    const goal = crownGoal(cr), way = wayBetween(map, F, goal); if (!way) return fail("no way"); const S = groveSurfaces(map), busy = standing(map), lv = (i) => { const d = map.canopyDecks.find((q) => !(Number(q.tier) || 0) && q.cells.includes(i)); return d ? Number(d.level) : null; };
    const levelsAt = (i) => S.nodes.filter((n) => n.i === i).map((n) => n.level);
    for (const p of linksOn(map, way)) { if (p.kind !== "bridge") continue; const own = new Set(linkInterior(map, p, new Set()) || []);
      for (let j = 1; j < p.cells.length - 1; j++) { const A = p.cells[j - 1], Gc = p.cells[j], B = p.cells[j + 1]; if (!own.has(Gc) || busy.has(Gc) || Gc - A !== B - Gc || ![1, W].includes(Math.abs(Gc - A))) continue;
        const L = lv(A); if (L == null || lv(B) !== L) continue; if (levelsAt(Gc).filter((v) => v !== lv(Gc)).some((v) => v >= L - 1 - GROVE_PASSES.hopClear)) continue;
        const a = { ...p, id: `${p.id}a`, cells: p.cells.slice(0, j), broken: "a" }, b = { ...p, id: `${p.id}b`, cells: p.cells.slice(j + 1), broken: "b" };
        const u = cutCells(map, new Set([Gc]), new Set([p]), [a, b]);
        const solve = { gaps: [Gc] }, tr = treeOfCell(map, idx(cr.mid.x, cr.mid.y)), c2 = wholeFrom(map, foot, solve, goal) ? farCrown(map, foot, solve, tr) : null;
        const stand = c2 && { x: c2.stand.x, y: c2.stand.y, level: c2.top }; // both ends of the way (the ascent's goal, the descent's start) only across the gap
        if (c2 && !wayBetween(map, F, crownGoal(c2)) && !wayBetween(map, F, stand) && wayBetween(map, F, stand, solve)) return { ok: true, crown: c2, solve, note: { gap: { x: Gc % W, y: Math.floor(Gc / W), level: L }, bridge: p.id } };
        uncut(map, u); } }
    return fail("no straight plank to take"); }
  if (RT.grammar === "plunge") { const solve = { drop: RT.ledge, hurt: RT.hurt }; let best = null;
    for (const tr of map.canopy.trees || []) { const r = reach(tr); if (!r) continue; const down = wayBetween(map, { x: r.cr.stand.x, y: r.cr.stand.y, level: r.cr.top }, F, solve); if (!down) continue;
      let drops = 0; for (let n = 1; n < down.length; n++) if (down[n - 1].level - down[n].level >= 2) drops++; const walked = wayBetween(map, { x: r.cr.stand.x, y: r.cr.stand.y, level: r.cr.top }, F)?.length || down.length, saved = walked - down.length;
      if (!best || saved > best.saved || (saved === best.saved && drops > best.drops)) best = { ...r, drops, saved, len: down.length, walked }; }
    if (!best || best.drops < RT.minDrops || best.saved < 1) return fail("too few ledges"); return { ok: true, crown: best.cr, tree: best.tr, solve, note: { drops: best.drops, down: best.len, walked: best.walked } }; }
  return fail("unknown grammar");
}
function dressGlade(map, seed, id, keep, D = GROVE_ASCENT.dress, F = GROVE_ASCENT.floor) { // D, F: a look pass's dress and floor (GROVE_PASSES.look), else the grove's own
  const busy = new Set(keep);
  for (const o of map.objects) busy.add(idx(Math.round(o.x), Math.round(o.y)));
  for (const d of map.canopyDecks || []) for (const i of d.cells || []) busy.add(i); // never a blocked tile under a deck: loadArea's mend (trees.ts mendCanopyLayer) takes a deck cell off one
  const near = (i, set, d) => { const x = i % W, y = Math.floor(i / W); for (const j of set) if (Math.abs(j % W - x) <= d && Math.abs(Math.floor(j / W) - y) <= d) return true; return false; };
  // glowing caps and root knots on free floor that walls nothing off (checked against the middle's reach)
  const c = Math.floor(W / 2), before = reachableFromPlaza(map, { x: c, y: c });
  for (let i = 0; i < W * W; i++) { const t = map.tiles[i]; if (!t || t.blocked || t.canopy || t.elev > 0 || busy.has(i) || near(i, keep, 1)) continue; const x = i % W, y = Math.floor(i / W);
    const f = frac(`${seed}:${id}:grove-dress:${x}:${y}`), kind = f < D.caps ? F.cap : f < D.caps + D.knots ? F.knot : null; if (!kind) continue;
    const was = { ...t }; Object.assign(t, { kind, blocked: true }); const now = reachableFromPlaza(map, { x: c, y: c }); let cut = false; for (let j = 0; j < W * W; j++) if (before[j] && !now[j] && !map.tiles[j].blocked) { cut = true; break; }
    if (cut) { for (const k2 of Object.keys(t)) delete t[k2]; Object.assign(t, was); } }
  // old lanterns on posts (`groveLantern`, a blocked tile on moss, drawn lit in both views), `lanternGap` apart, walling nothing off
  const lit = []; for (let k = 0; k < 400 && lit.length < D.lanterns; k++) { const i = hashSeed(`${seed}:${id}:grove-lantern:${k}`) % (W * W), t = map.tiles[i]; if (!t || t.blocked || t.canopy || t.elev > 0 || busy.has(i) || near(i, keep, 1) || near(i, lit, D.lanternGap)) continue;
    const was = { ...t }; Object.assign(t, { kind: F.lamp, blocked: true }); const now = reachableFromPlaza(map, { x: c, y: c }); let cut = false; for (let j = 0; j < W * W; j++) if (before[j] && !now[j] && !map.tiles[j].blocked) { cut = true; break; }
    if (cut) { for (const k2 of Object.keys(t)) delete t[k2]; Object.assign(t, was); continue; } lit.push(i); busy.add(i); }
}
// passes: GROVE_PASSES' look and route (0 and 0, today's grove, byte for byte; the dev query or a test sets others: grovePassOverride)
// version 2 on (GROVE_DEFAULT): the Ashwood look and a Braid or Hub way unless passes are named (game.ts names the history's route)
export function generateGroveAscent(seed, id, dir = "ascent", version = GROVE_ASCENT.version, passes = grovePassesFor(seed, id, version)) {
  const G = GROVE_ASCENT; let pick = null, k = 0;
  const LK = GROVE_PASSES.look[Number(passes?.look) | 0] || null, RT = GROVE_PASSES.route[Number(passes?.route) | 0] || null; // null: today's
  const attempt = (n) => { const a = layAttempt(seed, id, n, LK); if (!a) return null; const foot = climbFoot(a.map); if (!foot) return null; a.foot = foot; a.k = n; return a; };
  for (; k < G.attempts; k++) { const a = attempt(k); if (!a) continue; if (!pick || a.companions > pick.companions) pick = a; if (a.companions >= G.minCompanions) break; }
  if (!pick) return null;
  if (RT) { // the route pass's grammar: on the grove picked as today, else on the first other attempt it fits (bounded by `attempts`); none: today's way, `routeMissed`
    const shaped = (R2, P2) => { const m0 = layGrove(seed, id, dir, version, pick, LK, R2, P2, "shape"); if (m0) return m0;
      for (let n = 0; n < G.attempts; n++) { if (n === pick.k) continue; const a = attempt(n); if (!a || a.companions < Math.min(G.minCompanions, pick.companions)) continue; const m = layGrove(seed, id, dir, version, a, LK, R2, P2, "shape"); if (m) return m; }
      pick = attempt(pick.k); return null; };
    const m1 = shaped(RT, passes); if (m1) return m1;
    // pin 2 on: a default way (GROVE_DEFAULT.routes) that fits no layout gives way to the other default way before today's (`routeFrom`: the one rolled)
    const r0 = Number(passes?.route) | 0;
    if (Number(version) >= GROVE_DEFAULT.version && GROVE_DEFAULT.routes.includes(r0)) for (const r2 of GROVE_DEFAULT.routes) { if (r2 === r0) continue; const m2 = shaped(GROVE_PASSES.route[r2], fz({ look: Number(passes?.look) | 0, route: r2 })); if (m2) { m2.groveAscent.routeFrom = r0; return m2; } } }
  // a layout whose way is not proved on the layer as the game keeps it is passed over for the next attempt (bounded by `attempts`)
  const laid = layGrove(seed, id, dir, version, pick, LK, RT, passes, RT ? "missed" : null); if (laid) return laid;
  for (k++; k < G.attempts; k++) { const a = attempt(k); if (!a) continue; const m = layGrove(seed, id, dir, version, a, LK, RT, passes, RT ? "missed" : null); if (m) return m; }
  return null;
}
// A route pass's lantern rest: the wood nearest the middle of the way (a crown's a little before), within GROVE_PASSES.restBand, or null.
function nearMiddle(path, wood, crown) { let at = null;
  for (const [lo, hi] of GROVE_PASSES.restBand) { let bd = Infinity; path.forEach((q, n) => { const d = Math.abs(n - path.length / 2) - (crown(q) ? GROVE_PASSES.restCrown * path.length : 0); if (n > path.length * lo && n < path.length * hi && wood(q) && d < bd) { bd = d; at = q; } }); if (at) break; }
  return at; }
// mode: "shape" (the route pass's grammar must fit, else null), "missed" (it fitted no attempt: today's way), null (no route pass)
function layGrove(seed, id, dir, version, pick, LK = null, RT = null, passes = null, mode = null) {
  const G = GROVE_ASCENT;
  mendCanopyLayer(pick.map); // the layer exactly as loadArea mends it (game.ts), so the way proved is the way played
  const shape = mode === "shape" ? groveShape(RT, pick.map, pick.foot) : null; if (shape && !shape.ok) return null;
  const { map, foot } = pick, cr = shape ? (shape.crown || farCrown(map, foot, shape.solve, shape.tree)) : farCrown(map, foot); if (!cr) return null;
  if (LK || RT) dressGlade(map, seed, id, [idx(foot.x, foot.y), idx(cr.mid.x, cr.mid.y), idx(cr.stand.x, cr.stand.y), idx(W / 2, W / 2)], LK?.dress || G.dress, groveFloor(LK));
  else dressGlade(map, seed, id, [idx(foot.x, foot.y), idx(cr.mid.x, cr.mid.y), idx(cr.stand.x, cr.stand.y), idx(W / 2, W / 2)]); // before anything of either way is laid: a descent is the same grove
  map.objects = map.objects.filter((o) => o.kind !== "canopyGate" && !o.canopyFolk && o.kind !== "villager" && o.canopyFeature !== "lookout" && !(dir === "descent" && o.canopyFeature === "vine")); // no door out of the crown, no Bowerkin, no vine down in a descent
  const up = dir !== "descent", start = up ? { x: foot.x, y: foot.y, level: 0 } : { x: cr.stand.x, y: cr.stand.y, level: cr.top }, goal = up ? { x: cr.mid.x, y: cr.mid.y, level: cr.top } : { x: foot.x, y: foot.y, level: 0 };
  // descent: the warden's hollow is the climb's foot; she arrives on the crown. Ascent: she arrives at the foot, the warden on the crown.
  const wardenAt = up ? goal : (() => { const c = Math.floor(W / 2); return { x: c, y: c, level: 0 }; })();
  Object.assign(map, { id, seed, name: up ? G.text.name : G.text.descentName, recipe: "grove-ascent", identity: "a grove of great trunks", danger: "heights", width: W, height: W,
    entry: { x: start.x, y: start.y }, groveAscent: { version, dir: up ? "ascent" : "descent", start, goal, rx: pick.rx, ry: pick.ry, companions: pick.companions, steps: cr.steps, far: cr.companion } });
  if (LK) map.groveAscent.look = Number(passes.look) | 0; // GROVE_PASSES: only a pass other than today's is written on the map
  if (RT) { map.groveAscent.route = Number(passes.route) | 0; if (!shape) map.groveAscent.routeMissed = true; else { if (shape.solve) map.groveAscent.solve = shape.solve; if (shape.note) map.groveAscent.shape = shape.note; } }
  // the way out stands a step from where she arrives (never on her: it is drawn as a doorway), on a tile at her height
  const exitAt = [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].map(([dx, dy]) => ({ x: start.x + dx, y: start.y + dy })).find((q) => { const t = map.tiles[idx(q.x, q.y)]; return t && !t.blocked && (Number(t.elev) || 0) === start.level && (up ? !t.canopy : true) && !(q.x === goal.x && q.y === goal.y) && !map.objects.some((o) => Math.round(o.x) === q.x && Math.round(o.y) === q.y); }) || start;
  map.objects.push({ id: "grove-exit", kind: "exit", name: up ? "Back down to the world" : "Back out of the crown", x: exitAt.x, y: exitAt.y, state: "open", actions: ["exit"], groveExit: true }); // drawn as a hollow under a root arch (renderer.ts, close-view-outdoor.ts)
  const cacheAt = shape?.cacheTree ? (crownSpot(map, shape.cacheTree, [start, goal, wardenAt]) || wardenAt) : wardenAt; // a route pass may set the cache on a crown of its own
  if (G.goalCache) { const spot = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => ({ x: cacheAt.x + dx, y: cacheAt.y + dy })).find((q) => { const t = map.tiles[idx(q.x, q.y)]; return t && !t.blocked && (Number(t.elev) || 0) === cacheAt.level && !map.objects.some((o) => Math.round(o.x) === q.x && Math.round(o.y) === q.y); }); if (spot) map.objects.push({ id: "grove-warden-cache", kind: "chest", name: "Warden's cache", x: spot.x, y: spot.y, state: "closed", actions: ["open"], groveCache: true }); }
  map.enemySpawns = [{ id: "grove-warden", kind: G.warden.kind, name: G.warden.name, x: wardenAt.x, y: wardenAt.y, boss: true, dungeonRole: "gateWarden", groveWarden: true }];
  // root foes on the floor, away from the start and the warden
  const F = G.rootFoes, n = F.count[0] + hashSeed(`${seed}:${id}:grove-foes`) % (F.count[1] - F.count[0] + 1), placed = [];
  for (let k = 0; k < 300 && placed.length < n; k++) { const i = hashSeed(`${seed}:${id}:grove-foe:${k}`) % (W * W), t = map.tiles[i], x = i % W, y = Math.floor(i / W); if (!t || t.blocked || t.canopy || t.elev > 0) continue;
    if (up && Math.hypot(x - start.x, y - start.y) < F.clearOfStart) continue; if (placed.some((q) => Math.hypot(q.x - x, q.y - y) < F.gap) || Math.hypot(x - wardenAt.x, y - wardenAt.y) < F.gap) continue;
    placed.push({ id: `grove-foe-${placed.length}`, kind: F.kinds[hashSeed(`${seed}:${id}:grove-foe-kind:${k}`) % F.kinds.length], x, y }); }
  map.enemySpawns.push(...placed);
  if (!map.groveAscent.solve?.gaps) mendCanopyLayer(map); // again, as loadArea will (nothing blocked lies under a deck, so it is the same layer; a broken-bridge pass is not mended there either)
  if (!groveAscentRoute(map)) return null; // never laid without a proved way (the caller lays an ordinary crossing instead)
  // the lantern rest, on a tile of wood along the route (never a deck cell: it stands at the wood's own height), never the start or goal
  { const path = groveRoutePath(map), R = G.rest, from = Math.floor(path.length * (up ? R.ascent : R.descent)), wood = (q) => !q.deck && map.tiles[idx(q.x, q.y)]?.canopy && !(q.x === start.x && q.y === start.y) && !(q.x === goal.x && q.y === goal.y) && !map.objects.some((o) => Math.round(o.x) === q.x && Math.round(o.y) === q.y);
    const crownTop = new Set((map.canopy.trees || []).map((t) => Number(t.top))), crown = (q) => map.tiles[idx(q.x, q.y)]?.kind === "canopyTrunk" && crownTop.has(q.level);
    const near = !shape && RT && Number(version) >= GROVE_DEFAULT.version ? nearMiddle(path, wood, crown) : null; // pin 2 on: a missed grammar's rest is still near the middle where it can be
    let at = shape ? null : near || (up ? path.slice(from).find((q) => wood(q) && crown(q)) : null) || path.slice(Math.floor(path.length / 2)).find(wood) || path.slice(from).find(wood);
    if (shape) { at = nearMiddle(path, wood, crown);
      if (!at) return null; } // a route pass: the wood nearest the middle (a crown's a little before); none near it: the next attempt
    if (at) map.objects.push({ id: "grove-rest", kind: "groveRest", name: G.text.restName, x: at.x, y: at.y, atLevel: at.level, state: "dark", actions: [], groveRest: true }); }
  return map;
}
