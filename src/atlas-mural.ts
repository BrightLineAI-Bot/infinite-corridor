// The Atlas mural (Tim, 2026-12-30: "some type of beautiful mural that captures the themes of the infinite corridor... it
// can just grow and grow as you explore"; octagons; "no inscription, just beauty"; then: "too busy... the symbols are too
// concrete... more subtle themes woven together in larger overarching patterns"). The Atlas page overview (each page about
// 15×15 sections) draws every explored page as an octagon, and this module turns them into one growing ornamental image.
//
// WHAT IT SAYS (never in words). We are explorers of the further reaches of experience, and experience is everything: a fight,
// a craft, a long walk, the way you do a small thing every day. Going far still means going deep, and every traveller finds
// their own way there. The holy and the vast are one thing seen at two distances. So:
//  - THE CELLS. One octagon per page, as on a tabletop map: a read page is a lit pane (its region's quiet tint, cell.region:
//    a Reading, a far realm, a biome) with a crisp outline; region borders are a heavier line; ground next to the read is a
//    faint outline (in ink, a point). At a glance: where you have been, and which country it was.
//  - THE PATHS (one structure for both versions). Every walked page sends a thread through one neighbour toward the Refuge, the
//    way it was most likely reached: a breadth-first reading of the explored ground from the Refuge, the neighbour chosen,
//    where two would do, by a step of Wolfram's Rule 30 over hashed cells (organic, but lawful). The threads join as they come
//    in and thicken with every page that feeds them (MURAL.flow): many paths, one end.
//  - THE HOPS. Ground reached without walking to it (the canopy sling, a fold) is not joined to the Refuge's: its page nearest
//    the Refuge is a lit node, a beacon, with an unwalked dotted way home (MURAL.hop). Walk the gap and the dots go; the
//    hop's threads join the rest.
//  - THE LANDMARKS. Emblems only on real places: the Refuge, and what the Atlas marks (cell.landmark: Watcher sites, world
//    beasts' homes with the Atlas's hollow triangle, hometowns, gates, the Deep, Pentagons: MURAL.landmarkMotifs). They sit in
//    their cells turned to their exact bearing from the Refuge: every emblem has a natural top (the bell's crown, the
//    lantern's ring, the moon's horns, the stair's highest step...), and the top always points away from the Refuge, so each
//    shows at a glance which way its page lies. A world beast's home adds the Atlas's hollow triangle at the outer edge.
//  - THE PRESENCE. Great circles in page space (MURAL.spheres: rings round the Refuge for ever, and one sphere in every block
//    of pages, each centred on a diamond where an aperture opens), seen only through the read pages' windows: knocked-out bands,
//    every piece ending on a page's edge (the tattoo leaves them out: its border carries the edge). In one page an arc is ornament; across many they are one vast body,
//    coterminous with the map, under the window and through it.
//  - THE DRIFT. An unknown landmark's emblem is chosen from the page (muralMotifAt): less human the farther out (MURAL.drift).
//  - THE CENTRE (page 0,0, the Refuge): the Watcher's sigil (watcher.ts: the shut lid, the open eye, the stroke through both that
//    runs past the edge, the tools beneath) in a Wayglass ring that is a halo from outside and a maw from inside. Every path
//    ends in it. The stroke runs on along the north-east to south-west diagonal through every read page on it.
//  - THE TATTOO (opts.tattoo: black on white). The same cells as light outlines, region borders heavier, the paths as weighted
//    seams, the hops dotted, landmark emblems small and thin, the sigil pared down; no great circles. At its edge, a slime
//    mould (muralMoldGrowth): nothingness outside, entropy at the edge, clarity within. It grows out of each island's edge
//    (each sling island its own), farther along the island's main axis, thick at its roots and fine at its front.
//  - Nothing is written anywhere in the mural.
//
// drawAtlasMural(ctx, x, y, w, h, cells, opts): `cells` [{ px, py, explored 0..1, kind?, landmark?, region? }]; opts { cell (px per page), cx, cy
// (page at the rect's centre), t (seconds), still (reduced motion), quality ("low" | "balanced" | "full"), ink (the colour
// design in black on white), tattoo (the tattoo design), background (default true: fill the rect), here (optional { px, py }:
// the explorer's page), layer ("all" default | "static" | "motion") }. Returns the pages drawn. The caller caches layer
// "static" into an offscreen canvas when the cells change and draws layer "motion" (the ember's breath, the Wayglass glow and
// the explorer's node: a handful of fills and strokes, no allocation) over it each frame; under `still` the motion layer is
// fixed (t ignored). Draw calls are batched by style, so their number stays constant however many pages there are; path work
// is bounded per page. Deterministic: no Math.random, no clock in the static layer. Pure drawing; no DOM.

export const MURAL = Object.freeze({
  // geometry, as fractions of the page cell or of the octagon's apothem
  gap: .035,          // the octagon's inset from its cell (the leading between panes), of the cell
  ring: .8,           // a landmark's reading ring, of the apothem
  veil: .86,          // a landmark's disc, which the paths and the presence pass under, of the apothem
  centre: .58,        // the centrepiece's unit, of the apothem
  motif: .5,          // a landmark emblem's unit radius, of the apothem (the tattoo's: `tattooMotif`)
  tattooMotif: .36,
  frame: .1,          // the double frame's inner line inset, of the apothem
  // THE DRAWING RULES (Tim, 2026-12-31: "clean vector images... the lines and the curves... radius reliably and
  // consistently"). Every stroke is one of `strokes` (of the cell, never under `minPx` device px, so nothing is drawn
  // mushy); caps and joins are round everywhere; the orderly lattice has no jitter: threads run exactly straight between
  // cell centres and edge midpoints and turn on quarter-circle fillets of one radius (`fillet`, of the cell); opts.dpr, if
  // given, snaps every cell centre to the device half-pixel grid so straight lines land crisp.
  strokes: Object.freeze({ hair: .006, fine: .009, regular: .014, bold: .022, heavy: .032 }),
  minPx: .75,
  fillet: .5,
  // line widths, of the cell (clamped to px), each one of the strokes above
  lw: { motif: .022, thin: .009, frame: .032, ring: .009, deep: .009, sphere: .014, path: .014, min: .75, max: 9 },
  // the paths' weight: a path's flow is the pages that feed it; its class is floor(log2(flow) / `per`), up to `classes` - 1,
  // and its width the path width × (1 + `grow` × class)
  flow: { per: 1.4, classes: 6, steps: ["fine", "regular", "regular", "bold", "bold", "heavy"], tattooSteps: ["regular", "regular", "bold", "bold", "heavy", "heavy"] },
  // the tattoo's edge (muralMoldGrowth). The explored world is a tear in the void: its rim a hollow tube `pad` cells outside
  // the read ground all the way round (`tube` cells across, a `wall` outline, its inner line closed), sampled `borderStep`
  // apart (never more than `maxSamples` points). Round it, froth (`mesh`): our world held in bubbles, breaking into smaller
  // and smaller ones until they stop existing in the sea of nothing. Bubbles are packed against the tube's outer side, `rMax`
  // cells across the radius next to it, falling away by e every `decay` + `decayStress` × the stress cells out (never under
  // `rMin`), so the froth runs deep at a corner and short along a straight run; any two keep a gap of `gapMin` + `gapK` ×
  // their mean radius, and the tube `gap`; the froth is `thin` cells deep along a straight run and `wide` at a corner (the
  // stress where the tear turns: `straight` is a straight run's share of read pages in the 5×5 round a point, `corner` how much
  // less a corner's is); the small ones drift aside (`drift` × their distance) and thin out (fewer as the radius nears `rMin`,
  // over `fade` × `rMax`), so the froth dissolves rather than ending in a line; a bubble is kept only if it touches the tube or a
  // kept bubble nearer it; along a straight run up to
  // `sparse` of them are left open. Beyond, a little flotsam: at most `maxFlotsam` tiny bubbles (`flotsamR` cells) drifting
  // out to `reach`, about `flotsam` a rim point (more where stressed). Drawn in the `stroke` weight; at most `maxCells`.
  mold: { pad: .3, tube: .09, borderStep: .06, maxSamples: 120000, wall: "fine",
    mesh: { gap: .02, gapMin: .012, gapK: .3, rMin: .01, rMax: .072, straight: .4, corner: .22, reach: 3.3,
      // the froth's depth: a light base band of `depth0` + `depthK` × √n cells (never past `depthMax`), swelling a little with a
      // smooth noise along the rim (`lumpNoise`, `lumpScale` cells across) and the corner stress (`lumpStress`)
      depth0: .075, depthK: .009, depthMax: .32, lumpNoise: .5, lumpStress: .3, lumpScale: 1.7,
      // packing like foam: radii in tiers from `rMax` down by `tierFall` to `rMin`, largest first, each tier filling the gaps
      // the larger left; d cells out a bubble is at most rMax × e^(-d / `sizeLen`) (× (1 + `sizePeak` × the peak), so plumes keep
      // bigger bubbles farther), and is kept with chance `density` × (1 + `densityPeak` × the peak) × e^(-d / (`decay` × (1 +
      // `decayPeak` × the peak))): a soft gradient, not a crust; a plume's bubbles hold on to the froth more loosely
      // (`plumeHold`); at most `maxTries` placements tried
      tierFall: .78, sizeLen: .2, sizePeak: 4.6, density: .36, decay: .1, decayPeak: 5, densityPeak: .6, plumeHold: .2, fan: .06, maxTries: 260000,
      // peaks, scaled to each island (more read ground, more froth): its size sz = √(n / `sizeRef`), at most 1. It picks
      // round(`peakBase` + rim length / `peakRim` + `peakIrreg` × its mean corner stress) plumes (1..`peaksPerIsland`, at most
      // 1 + n / `peakPages`; `maxPeaks` in all, the largest islands first, then one for each other island up to `maxPeaksAll`)
      // by a score of convexity + `peakAxis` × facing along its main axis + `peakNoise` × a hash, spread along the coast: no
      // two within `peakGap` + `peakGapK` × sz cells, and each next one trading its score against its distance from those
      // chosen (`peakEven`). Strength (1 - `peakSoft` × (1 - score / best)) × (`peakStMin` .. 1 by sz). A plume runs `peakL0` +
      // `peakLK` × √n cells (never past `peakLMax`) × its strength, falling off along the rim as a Gaussian `peakW` × (`peakWMin`
      // .. 1 by sz) cells wide raised to `peakSharp` (a peak, not a mound), fanning a little (`fan`) as it goes out. An island's
      // froth density runs `densMin` .. 1 by sz, and its row against the tube keeps `frontMin` .. 1 of itself.
      peakBase: .1, peakIrreg: .8, peaksPerIsland: 8, maxPeaks: 12, maxPeaksAll: 30, peakAxis: 1.2, peakNoise: .25, peakGap: 3, peakGapK: 1, peakEven: 1.5, peakSoft: .45,
      peakL0: .2, peakLK: .137, peakLMax: 1.8, peakW: .9, peakWMin: .35, peakStMin: .45, peakRim: 13, peakPages: 20, peakSharp: 2.5, sizeRef: 90, densMin: .4, frontMin: .35,
      // rafts: every plume sheds one beyond its tip, `raftGap` cells out, `raftR` across (× 0.6 + 0.4 × its strength), packed
      // from `raftTop` × rMax, drifting up to `raftDrift` off the plume's line, with a loose spray of `scatter` small bubbles
      // (more for a stronger plume, `scatterR` at most × rMin) round it and up to `scatterTail` past it, thinning unevenly
      // (`scatterThin`), `scatterSide` astray. A strong, long plume (over `raftTwo`, `raftTwoLen`) sheds a second, farther and
      // aside. A raft that cannot form `raftMin` bubbles is tried `raftPush` farther out; a second that still cannot is dropped.
      raftGap: [.08, .22], raftR: [.12, .2], raftTop: .8, raftDrift: .4, raftTwo: .85, raftTwoLen: .7, raftMin: 5, raftPush: .3,
      scatter: [5, 12], scatterTail: .9, scatterThin: .55, scatterSide: .3, scatterR: 1.4,
      // the border kept light: outside plumes (weight under `rowPlume`) the row against the tube gaps on half the squares of a
      // `rowGapLen` checkerboard (chance `rowGap`, within `rowGapDepth`), never two side by side, and small fillers (under
      // `fillR` × rMax, within `fillDepth`) keep `fillKeep`
      rowGap: .5, rowGapLen: .3, rowGapDepth: .2, rowPlume: .35, fillR: .5, fillDepth: .32, fillKeep: .35,
      flotsam: .025, flotsamR: [.008, .015], maxFlotsam: 60, stroke: "fine", maxCells: 9000,
      // trails: the thin tips of the peaks, one from each (at most `maxTrails`), of up to round(`trailK` × √n × strength)
      // bubbles (`trailMin`..`trailMax`). Each starts at `trailR0` × rMax, shrinks by `trailFall` a bubble,
      // with a gap of `trailGap` × its radius widening by `trailOpen` along the tail, wanders by up to `trailWander` radians
      // a bubble and curls by `trailCurl`, and on `trailSplit` of the tails divides halfway into two thinner ones `trailFork`
      // apart.
      maxTrails: 30, trailVeer: .75, trailK: 1.4, trailMin: 4, trailMax: 20,
      trailR0: .85, trailFall: .87, trailGap: .35, trailOpen: 1.2, trailWander: .22, trailCurl: .05, trailSplit: .45, trailFork: .38 } },
  // emblem units (outward is up): a beast home's inverted hollow triangle, its apex at `beastAt` (pointing in, toward the
  // Refuge), its base `beastLen` farther out, `beastHalf` wide;
  // the tattoo's disc under an emblem
  pointer: { beastAt: 1.06, beastLen: .34, beastHalf: .19, veil: 1.62 },
  // a hop (read ground not joined to the Refuge's by walked pages): its unwalked way home is `dots` dots, `step` cells apart,
  // of radius `dot` cells, fading
  hop: { dots: 8, step: .3, dot: .032 },
  // the landmarks the Atlas marks (cell.landmark) and the emblem each carries. "beast:<home>" is a world beast's home
  // (world-beasts.ts BEAST_HOMES, and far-realms.ts's Ink Wastes): it also carries the Atlas's hollow triangle.
  landmarkMotifs: Object.freeze({
    refuge: "lantern", hometown: "lantern", town: "door", watcher: "lid", gate: "key", deep: "stair", pentagon: "pentagon", wayglass: "halo",
    // the Atlas's discovered features (atlas-view.ts PAGE_LANDMARKS: one a page, where no important place is): a boss arena, a
    // Listener's town, a crossing, a Singing Array, a Sky Stair, a district, a dive site, a bayou
    arena: "star", listener: "enso", crossing: "door", shrine: "bell", skyStair: "moon", district: "compass", dive: "shell", bayou: "roots",
    "beast:mire": "roots", "beast:dunes": "enso", "beast:water": "wave", "beast:canyon": "stair", "beast:glass": "trio", "beast:dungeon": "door",
    "beast:firelands": "moth", "beast:forest": "seed", "beast:keeps": "bell", "beast:peaks": "star", "beast:lumen": "eye", "beast:ink": "shell",
  }),
  // a region's quiet pane tint (cell.region: a Reading, a far realm or domain, a biome): a known key's own, else one by hash
  regionTints: Object.freeze({
    colours: ["#1d2830", "#262619", "#1e2234", "#2a2128", "#1a2d2a", "#2b2a1d", "#222430", "#2e2224"],
    keys: Object.freeze({ longCampaign: 1, riverThatRemembers: 0, transparentEye: 4, yellowCity: 5, pathAlone: 6, threeBrothers: 3, bookOfImages: 7, underTheFloor: 2, secondCampaign: 5, dreamlands: 2,
      ink: 2, monsterFolk: 3, giantFolk: 1, giants: 7, sea: 0, deep: 6 }),
  }),
  node: .065,         // a thread's end or branch point, of the apothem: one small point, the same everywhere
  here: { threads: 8, reach: .46, ring: .2 }, // the explorer's node: threads converging on the page they stand in
  // level of detail by cell size in px
  lod: { motif: 12, lowMotif: 24, deep: 14, seed: 4, iris: 40, node: 8 },
  alphas: [.38, .62, .85, 1],          // partly explored landmarks, by band; ink draws them thinner instead, in the strokes below
  inkSteps: Object.freeze({ ring: ["hair", "hair", "fine", "fine"], motif: ["fine", "regular", "regular", "bold"], tattooMotif: ["fine", "fine", "regular", "regular"] }),
  // the deep order (roots reaching out of the frame): how much shows, by the count of explored pages (none at `none`, all at `full`)
  deep: { none: 3, full: 140 },
  // the presence: concentric rings round the Refuge every `ringStep` pages (from `ringFirst`), and one sphere in each block of
  // `block`×`block` pages, its centre (always a diamond) and radius (`rMin`..`rMax` pages) from the block's hash; a band
  // `band` cells wide in colour; at most `maxRings` rings and `maxSpheres` spheres a draw
  spheres: { ringFirst: 1.5, ringStep: 3, block: 10, rMin: 2.5, rMax: 8, band: .06, eye: 1.15, maxRings: 400, maxSpheres: 900 },
  // the drift outward, in pages from the Refuge (a page is about 15 sections): dream emblems mix in from `dream` (the Far
  // Sleep, 36 sections) and own `dreamFull`; the inhuman mix in from `far` (the far realms, 1000 sections) and own `farFull`
  drift: { dream: 2.4, dreamFull: 6, far: 67, farFull: 130 },
  pools: Object.freeze({
    human: ["bell", "lantern", "key", "page", "book", "door", "hourglass", "chain", "compass", "seed", "page", "book", "lantern", "bell", "moth", "stair"],
    dream: ["star", "shell", "moon", "eye", "key", "moth", "halo", "lid", "enso", "star", "shell", "pentagon"],
    far: ["rule", "trio", "pentagon", "halo", "lid", "star", "rule", "trio"],
  }),
  // a Reading's own emblems (lore.ts READINGS keys), used on about half its landmarks; sea, deep and refuge always take theirs
  regions: Object.freeze({
    longCampaign: ["bell", "lantern", "door"], riverThatRemembers: ["wave", "moon", "lantern"], transparentEye: ["eye", "seed", "star"],
    yellowCity: ["stair", "key", "door"], pathAlone: ["enso", "moon", "seed"], threeBrothers: ["lantern", "key", "book"],
    bookOfImages: ["book", "moon", "moth"], underTheFloor: ["stair", "door", "roots"], secondCampaign: ["seed", "bell", "roots"],
    dreamlands: ["star", "key", "shell"],
  }),
  kinds: Object.freeze({ sea: "wave", deep: "roots", refuge: "lantern" }),
  regionShare: .5,
  palette: Object.freeze({
    ground: "#0b1016", pane: "#10181f", lit: "#18222b", line: "#dccaa0", path: "#cdbb92", gold: "#dba744", glass: "#7fc6c4", deep: "#a0708e", sphere: "#a8768c",
    stitch: "#cbc2f2", sea: "#8fb6cb", earth: "#b98f61", dream: "#bdb2dd", far: "#b4c1cf",
  }),
  ink: Object.freeze({ ground: "#ffffff", line: "#000000" }),
});

const TAU = Math.PI * 2, R2 = Math.SQRT1_2, C225 = Math.cos(Math.PI / 8);
const DX = [1, 1, 0, -1, -1, -1, 0, 1], DY = [0, 1, 1, 1, 0, -1, -1, -1];   // side j faces 45°·j (screen y down)
const VC = new Float64Array(9), VS = new Float64Array(9);                       // the octagon's vertices, unit circumradius
for (let k = 0; k < 9; k++) { const a = (k - .5) * Math.PI / 4; VC[k] = Math.cos(a); VS[k] = Math.sin(a); }
const SPIRAL = (() => { const n = 30, out = new Float64Array(n * 2); for (let i = 0; i < n; i++) { const th = i / (n - 1) * 3.3 * Math.PI, r = .06 * Math.exp(.27 * th); out[i * 2] = Math.cos(th) * r; out[i * 2 + 1] = Math.sin(th) * r; } return out; })();
const PENTA = (() => { const out = new Float64Array(10); for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; out[i * 2] = Math.cos(a); out[i * 2 + 1] = Math.sin(a); } return out; })();

// ---- the pen: emblems are written in local units (radius 1, up is -v), then turned and scaled onto the page ----
let CX = null, PX = 0, PY = 0, PC = 1, PS = 0, PK = 1, PA = 0;
function pen(x, y, ang, k) { PX = x; PY = y; PA = ang; PC = Math.cos(ang); PS = Math.sin(ang); PK = k; }
const tx = (u, v) => PX + (u * PC - v * PS) * PK, ty = (u, v) => PY + (u * PS + v * PC) * PK;
function M(u, v) { CX.moveTo(tx(u, v), ty(u, v)); }
function L(u, v) { CX.lineTo(tx(u, v), ty(u, v)); }
function Q(a, b, u, v) { CX.quadraticCurveTo(tx(a, b), ty(a, b), tx(u, v), ty(u, v)); }
function B(a, b, c, d, u, v) { CX.bezierCurveTo(tx(a, b), ty(a, b), tx(c, d), ty(c, d), tx(u, v), ty(u, v)); }
function Z() { CX.closePath(); }
function A(u, v, r, a0, a1, ccw) { M(u + r * Math.cos(a0), v + r * Math.sin(a0)); CX.arc(tx(u, v), ty(u, v), r * PK, a0 + PA, a1 + PA, !!ccw); }
function Aj(u, v, r, a0, a1, ccw) { CX.arc(tx(u, v), ty(u, v), r * PK, a0 + PA, a1 + PA, !!ccw); } // joined to the path
function O(u, v, r) { A(u, v, r, 0, TAU); }
function E(u, v, rx, ry) { M(u + rx, v); CX.ellipse(tx(u, v), ty(u, v), rx * PK, ry * PK, PA, 0, TAU); }
function D(u, v, r) { M(u, v - r); L(u + r * .6, v); L(u, v + r); L(u - r * .6, v); Z(); }       // a crystal, a lozenge
function almond(u, v, rx, ry) { M(u - rx, v); Q(u, v - ry * 2, u + rx, v); Q(u, v + ry * 2, u - rx, v); Z(); }

// ---- the emblems. m: 0 the stroke, 1 the fill (the page's tone), 2 the gold (a fully read page only: its light is lit) ----
const MOTIFS = {
  bell(m) {
    if (m === 0) { M(-.62, .5); B(-.5, .35, -.5, -.2, -.36, -.47); B(-.25, -.74, .25, -.74, .36, -.47); B(.5, -.2, .5, .35, .62, .5); Z();
      M(0, -.67); L(0, -.8); A(0, -.87, .07, Math.PI / 2, Math.PI / 2 + TAU); M(.14, -.52); L(.06, -.34); L(.16, -.18); L(.09, .02); M(-.44, .3); Q(0, .2, .44, .3); }
    else if (m === 1) O(0, .64, .1);
  },
  lantern(m) {
    if (m === 0) { O(0, -.84, .1); M(-.24, -.62); L(.24, -.62); L(.38, -.48); L(-.38, -.48); Z(); M(-.34, -.48); L(-.28, .5); M(.34, -.48); L(.28, .5); M(-.38, .5); L(.38, .5); L(.3, .64); L(-.3, .64); Z();
      M(0, -.28); Q(.17, .04, 0, .26); Q(-.17, .04, 0, -.28); }
    else if (m === 2) { M(0, -.28); Q(.17, .04, 0, .26); Q(-.17, .04, 0, -.28); Z(); }
  },
  key(m) { // the Uncut Key: its bow is the sigil's eye; no ward is cut
    if (m === 0) { O(0, -.5, .32); almond(0, -.5, .2, .09); M(0, -.18); L(0, .82); M(-.11, -.08); L(.11, -.08); M(0, .5); L(.2, .5); L(.2, .82); L(0, .82); }
    else if (m === 1) O(0, -.5, .055);
  },
  page(m) { // a torn page: the ruled lines break off before the end
    if (m === 0) { M(-.5, -.7); L(.5, -.7); L(.5, .44); L(.33, .62); L(.2, .46); L(.03, .7); L(-.15, .5); L(-.33, .66); L(-.5, .5); Z();
      M(-.33, -.46); L(.33, -.46); M(-.33, -.24); L(.33, -.24); M(-.33, -.02); L(.24, -.02); M(-.33, .2); L(.02, .2); }
  },
  book(m) { // the Tome, open
    if (m === 0) { M(0, -.42); Q(-.4, -.6, -.8, -.48); L(-.8, .46); Q(-.4, .34, 0, .52); Q(.4, .34, .8, .46); L(.8, -.48); Q(.4, -.6, 0, -.42); L(0, .52);
      M(-.62, -.24); Q(-.36, -.32, -.14, -.24); M(-.62, 0); Q(-.36, -.08, -.14, 0); M(.14, -.24); Q(.36, -.32, .62, -.24); M(.14, 0); Q(.36, -.08, .62, 0); M(0, .52); L(.08, .82); L(.02, .76); L(-.04, .84); L(0, .52); }   // the ribbon hangs from the base
  },
  door(m) { // a door seen from a road
    if (m === 0) { M(-.38, .74); L(-.38, -.24); Q(-.38, -.72, 0, -.74); Q(.38, -.72, .38, -.24); L(.38, .74); M(-.58, .74); L(.58, .74);
      M(-.22, .74); L(-.22, -.18); Q(-.22, -.5, 0, -.52); Q(.22, -.5, .22, -.18); L(.22, .74); }
    else if (m === 1) O(.12, .2, .045);
  },
  corridor(m) { // the corridor going on: arches nested toward a light
    if (m === 0) { M(-.62, .74); L(-.62, -.3); Q(-.62, -.78, 0, -.8); Q(.62, -.78, .62, -.3); L(.62, .74);
      M(-.34, .34); L(-.34, -.22); Q(-.34, -.5, 0, -.51); Q(.34, -.5, .34, -.22); L(.34, .34);
      M(-.15, .08); L(-.15, -.18); Q(-.15, -.31, 0, -.32); Q(.15, -.31, .15, -.18); L(.15, .08);
      M(-.62, .74); L(-.15, .08); M(.62, .74); L(.15, .08); }
    else if (m === 2) O(0, -.1, .06);
  },
  chain(m) { if (m === 0) { E(0, -.34, .17, .26); E(0, .06, .07, .26); E(0, .46, .17, .26); M(0, -.6); L(0, -.74); M(-.2, -.8); L(.2, -.8); } },   // the surveyor's chain, its handle at the top
  compass(m) {
    if (m === 0) { O(0, 0, .7); O(0, 0, .58); M(0, -.6); L(.13, 0); L(0, .6); L(-.13, 0); Z(); M(.58, 0); L(.7, 0); M(-.58, 0); L(-.7, 0); M(0, .58); L(0, .7); M(0, -.7); L(0, -.84); }
    else if (m === 1) { M(0, -.6); L(.13, 0); L(-.13, 0); Z(); }
  },
  moon(m) {   // a cup of a crescent, its horns at the top, a small star held between them
    const H = Math.PI / 2;
    if (m === 0) { A(0, 0, .62, H - 2.2, H + 2.2); Aj(0, -.75, .631, H + .915, H - .915, true); M(0, -.62); L(0, -.46); M(-.08, -.54); L(.08, -.54); }
    else if (m === 1) { A(0, 0, .62, H - 2.2, H + 2.2); Aj(0, -.75, .631, H + .915, H - .915, true); Z(); }
  },
  hourglass(m) {
    if (m === 0) { M(-.4, -.68); L(.4, -.68); L(-.4, .68); L(.4, .68); Z(); M(-.52, -.78); L(.52, -.78); M(-.52, .78); L(.52, .78); M(-.26, .62); Q(0, .34, .26, .62); }   // its sand fallen to the base
    else if (m === 1) { M(-.24, .6); L(.24, .6); L(0, .26); Z(); }
  },
  seed(m) {
    if (m === 0) { M(0, .74); Q(.3, .4, 0, .06); Q(-.3, .4, 0, .74); M(0, .06); L(0, -.42); M(0, -.34); Q(-.3, -.68, -.56, -.44); Q(-.3, -.24, 0, -.34); M(0, -.34); Q(.3, -.68, .56, -.44); Q(.3, -.24, 0, -.34); }
  },
  moth(m) {
    if (m === 0) { M(0, -.4); L(0, .44); M(0, -.18); Q(-.72, -.78, -.76, -.08); Q(-.4, .06, 0, .02); M(0, -.18); Q(.72, -.78, .76, -.08); Q(.4, .06, 0, .02);
      M(0, .06); Q(-.56, .16, -.44, .52); Q(-.16, .52, 0, .22); M(0, .06); Q(.56, .16, .44, .52); Q(.16, .52, 0, .22); M(0, -.4); Q(-.08, -.62, -.24, -.7); M(0, -.4); Q(.08, -.62, .24, -.7); }
    else if (m === 1) { O(-.42, -.3, .07); O(.42, -.3, .07); }
  },
  stair(m) { if (m === 0) { M(-.75, .6); L(-.75, .32); L(-.45, .32); L(-.45, .04); L(-.15, .04); L(-.15, -.24); L(.15, -.24); L(.15, .04); L(.45, .04); L(.45, .32); L(.75, .32); L(.75, .6); Z(); M(-.15, -.24); L(0, -.52); L(.15, -.24); } },   // the Deep's stair: a stepped pyramid, its broad base toward the Refuge, its point away
  wave(m) { if (m === 0) for (let i = -1; i <= 1; i++) { const v = i * .34, k = .62 + .19 * i; M(-.76 * k, v); Q(-.57 * k, v - .2, -.38 * k, v); Q(-.19 * k, v + .2, 0, v); Q(.19 * k, v - .2, .38 * k, v); Q(.57 * k, v + .2, .76 * k, v); } },   // the swell builds from the top: longest at the base
  roots(m) {
    if (m === 0) { M(0, -.8); L(0, -.1); Q(-.1, .3, -.56, .72); M(0, -.1); Q(.1, .3, .56, .72); M(0, -.1); L(0, .82); M(-.27, .38); Q(-.42, .52, -.3, .82); M(.27, .38); Q(.42, .52, .3, .82); M(-.3, -.6); Q(0, -.45, .3, -.6); }
    else if (m === 1) O(0, -.82, .07);
  },
  star(m) {
    if (m === 0) { M(0, -.95); Q(.08, -.08, .62, 0); Q(.08, .08, 0, .62); Q(-.08, .08, -.62, 0); Q(-.08, -.08, 0, -.95); }   // its top ray the longest
    else if (m === 1) { O(.5, -.55, .05); O(-.5, -.55, .05); }
  },
  shell(m) { // What the Sleeper Dreams: a shell that keeps a breathing
    if (m === 0) { M(SPIRAL[0], SPIRAL[1]); for (let i = 2; i < SPIRAL.length; i += 2) L(SPIRAL[i], SPIRAL[i + 1]); M(-.46, .7); Q(0, .58, .46, .7); }   // its lip at the base
  },
  eye(m) { if (m === 0) { almond(0, 0, .76, .3); O(0, 0, .25); M(-.56, -.36); Q(0, -.72, .56, -.36); } else if (m === 1) O(0, 0, .1); },   // the upper lid's crease above it
  lid(m) { // the Watcher's shut lid: even closed, it sees
    if (m === 0) { M(-.76, -.08); Q(0, .52, .76, -.08); M(-.42, .14); L(-.5, .38); M(0, .22); L(0, .5); M(.42, .14); L(.5, .38); M(-.6, -.32); Q(0, -.1, .6, -.32); }
  },
  enso(m) { if (m === 0) { A(0, 0, .62, -Math.PI / 2 + .42, Math.PI * 1.5 - .42); A(0, .03, .55, -Math.PI / 2 + .75, Math.PI * 1.5 - .95); } },   // left open at the top
  halo(m) { // a halo from outside, a maw from inside: the same ring
    if (m === 0) { A(0, 0, .44, -Math.PI / 2 + .35, Math.PI * 1.5 - .35); for (let i = 0; i < 12; i++) { if (i === 9) continue; const a = i * TAU / 12, c = Math.cos(a), s = Math.sin(a), b = a + TAU / 24, cb = Math.cos(b), sb = Math.sin(b);   // open at the top, like the Wayglass
      M(c * .52, s * .52); L(c * .74, s * .74); M(cb * .44, sb * .44); L(cb * .28, sb * .28); } }
    else if (m === 1) O(0, 0, .08);
  },
  trio(m) { if (m === 0) { D(-.44, .16, .32); D(0, -.24, .38); D(.44, .16, .32); M(-.7, .62); L(.7, .62); } },
  rule(m) { // an Elder Wanderer's rule, unfolding row by row
    if (m === 1) { const s = .16; for (let r = 0; r < 4; r++) for (let k = 0; k <= r; k++) if ((k & (r - k)) === 0) { const u = (k - r / 2) * s * 1.5, v = -.55 + r * s * 1.5; M(u - s / 2, v - s / 2); L(u + s / 2, v - s / 2); L(u + s / 2, v + s / 2); L(u - s / 2, v + s / 2); Z(); } }
    else if (m === 0) { M(-.7, .42); L(.7, .42); M(-.5, .62); L(.5, .62); }
  },
  pentagon(m) {
    if (m === 0) for (let j = 0; j < 2; j++) { const k = j ? .46 : .72; M(PENTA[0] * k, PENTA[1] * k); for (let i = 1; i < 5; i++) L(PENTA[i * 2] * k, PENTA[i * 2 + 1] * k); Z(); }
    else if (m === 1) O(0, 0, .09);
  },
};
export const MURAL_MOTIFS = Object.freeze(Object.keys(MOTIFS));
// One emblem's stroke, alone, into `ctx` at (x, y) turned by `ang` (muralEmblemAngle) and scaled by `k`: for tests and tools.
export function muralTraceMotif(ctx, name, x, y, ang, k) { if (!ctx || !MOTIFS[name]) return false; const prev = CX; CX = ctx; pen(x, y, ang, k); ctx.beginPath(); MOTIFS[name](0); CX = prev; return true; }
const LIT = new Set(["lantern", "corridor"]);
const TONES = ["line", "sea", "earth", "dream", "far"];

// ---- deterministic choices ----
function mix(a, b, salt) { let h = Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul(((b | 0) + salt) | 0, 0xc2b2ae35); h ^= h >>> 15; h = Math.imul(h, 0x2c1b3c6d); h ^= h >>> 12; h = Math.imul(h, 0x297a2d39); h ^= h >>> 15; return h >>> 0; }
const unit = (h) => (h % 100003) / 100003;
const ramp = (d, a, b) => d <= a ? 0 : d >= b ? 1 : (d - a) / (b - a);
const sane = (n) => { n = Math.round(Number(n)); return Number.isFinite(n) ? n : NaN; };
// The emblem a page carries (page 0,0 is the centrepiece: "centre"); a landmark the Atlas marks takes its own (MURAL.landmarkMotifs).
// Pure: the same page, kind and landmark always give the same emblem.
export function muralMotifAt(px, py, kind, landmark) {
  px = sane(px) || 0; py = sane(py) || 0;
  if (!px && !py) return "centre";
  const own = typeof landmark === "string" && MURAL.landmarkMotifs[landmark]; if (own) return own;
  const fixed = kind && MURAL.kinds[kind]; if (fixed) return fixed;
  const region = kind && MURAL.regions[kind];
  if (region && unit(mix(px, py, 71)) < MURAL.regionShare) return region[mix(px, py, 72) % region.length];
  if (px === 0 || py === 0) return (Math.abs(px + py) % 2) ? "door" : "corridor";              // the four roads
  if (px === -py) return px > 0 ? "chain" : "bell";                                             // the stroke's diagonal
  if (px === py) return px < 0 ? "moon" : "lantern";
  const a = Math.min(Math.abs(px), Math.abs(py)), b = Math.max(Math.abs(px), Math.abs(py)), d = Math.hypot(px, py);
  const h = mix(a, b, 7), r = unit(mix(b, a, 13));
  const pool = r < ramp(d, MURAL.drift.far, MURAL.drift.farFull) ? MURAL.pools.far : r < ramp(d, MURAL.drift.dream, MURAL.drift.dreamFull) ? MURAL.pools.dream : MURAL.pools.human;
  return pool[h % pool.length];
}
function toneOf(px, py, kind) {      // 0 line, 1 sea, 2 earth, 3 dream, 4 far
  if (kind === "sea" || kind === "riverThatRemembers") return 1; if (kind === "deep" || kind === "underTheFloor") return 2; if (kind === "dreamlands") return 3;
  const d = Math.hypot(px, py); return d >= MURAL.drift.far ? 4 : d >= MURAL.drift.dreamFull ? 3 : 0;
}
// The sphere of block (bx, by) of the presence, in page units: writes SX, SY, SR (no allocation).
let SX = 0, SY = 0, SR = 0;
function sphereOf(bx, by) { const S = MURAL.spheres, h = mix(bx, by, 91), h2 = mix(by, bx, 92); SX = Math.floor((bx + .15 + .7 * unit(h)) * S.block) + .5; SY = Math.floor((by + .15 + .7 * unit(h2)) * S.block) + .5; SR = S.rMin + (S.rMax - S.rMin) * unit((h ^ h2) >>> 0); }
// The spheres come in pairs, mirrored across the Watcher's diagonal (px = -py, north-east to south-west through the Refuge):
// a block south-west of it takes its partner's sphere, reflected ((x, y) -> (-y, -x)); a block the diagonal halves keeps its
// sphere's heart on the diagonal.
function blockSphere(bx, by) {
  const side = bx + by + 1;   // the sign of the block centre's x + y (the blocks are aligned, so each has its mirror block)
  if (side < 0) { sphereOf(-by - 1, -bx - 1); const t = SX; SX = -SY; SY = -t; }
  else { sphereOf(bx, by); if (side === 0) SY = -SX; }
}
export function muralSphere(bx, by) { blockSphere(Math.trunc(Number(bx)) || 0, Math.trunc(Number(by)) || 0); return { x: SX, y: SY, r: SR }; }

// ---- landmarks and paths ----
// The turn of a page's emblem: its local up points straight away from the Refuge, along the page's exact bearing (radians,
// screen space, y down). Due north (py < 0) is 0, east π/2, south π, west -π/2: the emblem points the way the page lies.
export function muralEmblemAngle(px, py) { px = Number(px) || 0; py = Number(py) || 0; return (!px && !py) ? 0 : Math.atan2(py, px) + Math.PI / 2; }
// The compass bearing of a page from the Refuge, clockwise from north, in degrees [0, 360).
export function muralBearing(px, py) { const b = Math.atan2(Number(px) || 0, -(Number(py) || 0)) * 180 / Math.PI; return (b + 360) % 360; }
// Does this page carry an emblem? Only real places: the Refuge (page 0,0, or any page of kind "refuge"), and any page the Atlas
// marks with a landmark (cell.landmark: a key of MURAL.landmarkMotifs, e.g. "watcher", "beast:ink", "hometown", "gate").
export function muralLandmark(px, py, kind, landmark) {
  px = sane(px) || 0; py = sane(py) || 0;
  return (!px && !py) || kind === "refuge" || (typeof landmark === "string" && landmark.length > 0);
}
// One step of Wolfram's Rule 30 over hashed cells: left XOR (centre OR right), along the row and down the column, as two bits.
function rule30(px, py) {
  const l = mix(px - 1, py, 5) & 1, c = mix(px, py, 5) & 1, r = mix(px + 1, py, 5) & 1, u = mix(px, py - 1, 6) & 1, c2 = mix(px, py, 6) & 1, dn = mix(px, py + 1, 6) & 1;
  return (l ^ (c | r)) | ((u ^ (c2 | dn)) << 1);
}
const CAND = [null, null, null, null];
// The paths: a breadth-first reading of the read ground from the Refuge; ground not joined to it (a sling hop, a fold, a
// lone page reached some other way) is read from each piece's page nearest the Refuge, and that page is a `hop`: it has no
// walked way home yet. Each page's parent is a neighbour one step nearer, chosen by Rule 30 where several are; each page's
// flow is itself and every page that feeds through it.
function buildPaths(all) {
  for (const r of all) { r.dist = -1; r.parent = null; r.kids = 0; r.flow = 0; r.hop = false; }
  const order = [];
  const reach = (root) => { root.dist = 0; order.push(root); for (let i = order.length - 1; i < order.length; i++) { const c = order[i]; for (let j = 0; j < 8; j += 2) { const n = KEYS.get(key(c.px + DX[j], c.py + DY[j])); if (n && n.dist < 0) { n.dist = c.dist + 1; order.push(n); } } } };
  const origin = KEYS.get("0,0"); if (origin) reach(origin);
  if (order.length < all.length) {
    const rest = all.filter((r) => r.dist < 0).sort((p, q) => (Math.hypot(p.px, p.py) - Math.hypot(q.px, q.py)) || (p.px - q.px) || (p.py - q.py));
    for (const r of rest) if (r.dist < 0) { r.hop = true; reach(r); }
  }
  for (const c of order) {
    if (c.dist === 0) continue; let n = 0;
    for (let j = 0; j < 8; j += 2) { const o = KEYS.get(key(c.px + DX[j], c.py + DY[j])); if (o && o.dist === c.dist - 1) CAND[n++] = o; }
    c.parent = CAND[n === 1 ? 0 : rule30(c.px, c.py) % n]; c.parent.kids++;
  }
  for (let i = order.length - 1; i >= 0; i--) { const c = order[i]; c.flow += 1; if (c.parent) c.parent.flow += c.flow; }
  CAND.fill(null);
}
const flowClass = (f) => Math.min(MURAL.flow.classes - 1, Math.floor(Math.log2(Math.max(1, f)) / MURAL.flow.per));
// A region's pane tint: a known key's own, else one of the tints by the key's hash ("" is the plain pane).
function tintOf(region) {
  if (!region) return -1; const T = MURAL.regionTints, k = T.keys[region]; if (k !== undefined) return k;
  let h = 0; for (let i = 0; i < region.length && i < 64; i++) h = Math.imul(h ^ region.charCodeAt(i), 0x01000193); return (h >>> 0) % T.colours.length;
}

// ---- the slime mould (the tattoo's edge) ----
// Nothingness outside, the mould at the edge, clarity within. Pure and deterministic: the same explored pages give the same
// mould, whatever the view. Returns { border: Float32Array of [x1, y1, x2, y2] (the root tube's centre line, in pieces),
// borderCount, segs: Float32Array of [x1, y1, cx, cy, x2, y2, width] (tendril pieces, quadratic), count }, all in page units.
// Cached on the last cells seen.
const OCT_K = [-.9238795325, .3826834323, .4142135623];
// Signed distance from (x, y) to a page's whole-cell octagon (apothem a half; negative inside).
function octDist(x, y) {
  let px = Math.abs(x), py = Math.abs(y), d = OCT_K[0] * px + OCT_K[1] * py; if (d < 0) { px -= 2 * d * OCT_K[0]; py -= 2 * d * OCT_K[1]; }
  d = -OCT_K[0] * px + OCT_K[1] * py; if (d < 0) { px += 2 * d * OCT_K[0]; py -= 2 * d * OCT_K[1]; }
  const r = .5, cx = Math.max(-OCT_K[2] * r, Math.min(OCT_K[2] * r, px)); px -= cx; py -= r;
  return Math.hypot(px, py) * Math.sign(py);
}
let MOLD_CACHE = { ref: null, sig: -1, out: null };
export function muralMoldGrowth(cells) {
  const list = Array.isArray(cells) ? cells : [];
  let sig = list.length >>> 0;
  for (const c of list) if (c && Number(c.explored) > 0) sig = (Math.imul(sig ^ (mix(sane(c.px) | 0, sane(c.py) | 0, 3)), 0x01000193) >>> 0);
  if (MOLD_CACHE.ref === list && MOLD_CACHE.sig === sig && MOLD_CACHE.out) return MOLD_CACHE.out;
  const M = MURAL.mold, on = new Set(), pts = [];
  for (const c of list) { if (!c || !(Number(c.explored) > 0)) continue; const px = sane(c.px), py = sane(c.py); if (!Number.isFinite(px) || !Number.isFinite(py) || Math.abs(px) > 1e9 || Math.abs(py) > 1e9) continue; const k = px + "," + py; if (!on.has(k)) { on.add(k); pts.push(px, py); } }
  const has = (i, j) => on.has(i + "," + j);
  // the distance from a point to the read ground (to the nearest read page's octagon), looking `r` pages round
  // (the read ground: every read page's whole-cell octagon, and the square between any two read neighbours, so a straight
  // edge stays straight across the notch between two octagons)
  const box = (x, y) => { const qx = Math.abs(x) - .5, qy = Math.abs(y) - .5; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0); };
  // (a page the read ground closes round, with three or four read neighbours, counts as read for the border, so the tube
  // never folds into a slot one page wide)
  const solid = (i, j) => has(i, j) || (has(i + 1, j) + has(i - 1, j) + has(i, j + 1) + has(i, j - 1)) >= 3;
  const dist = (X, Y, r = 2) => { const i0 = Math.round(X), j0 = Math.round(Y); let best = 9;
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { const i = i0 + di, j = j0 + dj; if (!solid(i, j)) continue;
      let d = octDist(X - i, Y - j); if (d < best) best = d;
      if (solid(i + 1, j)) { d = box(X - i - .5, Y - j); if (d < best) best = d; }
      if (solid(i, j + 1)) { d = box(X - i, Y - j - .5); if (d < best) best = d; } }
    return best; };
  // the islands (four-connected), nearest the Refuge first
  const seen = new Set(), islands = [];
  for (let i = 0; i < pts.length; i += 2) {
    const k0 = pts[i] + "," + pts[i + 1]; if (seen.has(k0)) continue; seen.add(k0); const isl = [pts[i], pts[i + 1]];
    for (let q = 0; q < isl.length; q += 2) for (let j = 0; j < 8; j += 2) { const nx = isl[q] + DX[j], ny = isl[q + 1] + DY[j], k = nx + "," + ny; if (on.has(k) && !seen.has(k)) { seen.add(k); isl.push(nx, ny); } }
    let near = Infinity; for (let q = 0; q < isl.length; q += 2) near = Math.min(near, Math.hypot(isl[q], isl[q + 1])); islands.push({ cells: isl, near });
  }
  islands.sort((a, b) => a.near - b.near || a.cells[0] - b.cells[0] || a.cells[1] - b.cells[1]);
  // marching squares over a grid of values: emits each piece of the zero contour
  const march = (V, nx, ny, x0, y0, step, emit) => {
    const lerp = (a, b) => a / (a - b);
    for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const a = V[j * nx + i], b = V[j * nx + i + 1], c = V[(j + 1) * nx + i + 1], d = V[(j + 1) * nx + i];
      const code = (a < 0 ? 8 : 0) | (b < 0 ? 4 : 0) | (c < 0 ? 2 : 0) | (d < 0 ? 1 : 0); if (code === 0 || code === 15) continue;
      const X = x0 + i * step, Y = y0 + j * step, tX = X + step * lerp(a, b), rY = Y + step * lerp(b, c), bX = X + step * lerp(d, c), lY = Y + step * lerp(a, d);
      switch (code) {
        case 1: case 14: emit(X, lY, bX, Y + step); break; case 2: case 13: emit(bX, Y + step, X + step, rY); break;
        case 3: case 12: emit(X, lY, X + step, rY); break; case 4: case 11: emit(tX, Y, X + step, rY); break;
        case 6: case 9: emit(tX, Y, bX, Y + step); break; case 7: case 8: emit(X, lY, tX, Y); break;
        case 5: emit(X, lY, tX, Y); emit(bX, Y + step, X + step, rY); break; case 10: emit(tX, Y, X + step, rY); emit(X, lY, bX, Y + step); break;
      }
    }
  };
  // the stress at a point: where the edge of the read ground turns outward (a convex corner, a tip), 1; along a straight
  // run, 0 (the share of read pages in the 5×5 round it: about two fifths on a straight run, fewer at a corner); smooth,
  // by interpolating the lattice
  const fracAt = (i, j) => { let n = 0; for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) n += solid(i + di, j + dj) ? 1 : 0; return n / 25; };
  const stressLat = new Map(), S = M.mesh;
  const stressAt = (X, Y) => { const i = Math.floor(X), j = Math.floor(Y), fu = X - i, fv = Y - j;
    const at = (p, q) => { const k = p + "," + q; let v = stressLat.get(k); if (v === undefined) { v = Math.max(0, Math.min(1, (S.straight - fracAt(p, q)) / S.corner)); stressLat.set(k, v); } return v; };
    return (at(i, j) * (1 - fu) + at(i + 1, j) * fu) * (1 - fv) + (at(i, j + 1) * (1 - fu) + at(i + 1, j + 1) * fu) * fv; };
  // the root tube: the contour `pad` out, by marching squares over each island's box
  let area = 0; const boxes = [], reach = M.pad + S.reach + .3;
  for (const isl of islands) { const C = isl.cells; let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity; for (let q = 0; q < C.length; q += 2) { x0 = Math.min(x0, C[q]); x1 = Math.max(x1, C[q]); y0 = Math.min(y0, C[q + 1]); y1 = Math.max(y1, C[q + 1]); } const m = .5 + reach + .2; boxes.push([x0 - m, x1 + m, y0 - m, y1 + m]); area += (x1 - x0 + 2 * m) * (y1 - y0 + 2 * m); }
  const step = Math.max(M.borderStep, Math.sqrt(area / M.maxSamples)), border = [];
  const borderIsl = [];
  for (let bi = 0; bi < boxes.length; bi++) { const [x0, x1, y0, y1] = boxes[bi];
    const nx = Math.ceil((x1 - x0) / step) + 1, ny = Math.ceil((y1 - y0) / step) + 1, D = new Float32Array(nx * ny), V = new Float32Array(nx * ny);
    // a local occupancy grid of solid pages, for a fast distance field over this box
    const ox = Math.floor(x0) - 3, oy = Math.floor(y0) - 3, ow = Math.ceil(x1) - ox + 4, oh = Math.ceil(y1) - oy + 4, occ = new Uint8Array(ow * oh);
    for (let j = 0; j < oh; j++) for (let i = 0; i < ow; i++) occ[j * ow + i] = solid(ox + i, oy + j) ? 1 : 0;
    const so = (i, j) => { const a = i - ox, b = j - oy; return a >= 0 && b >= 0 && a < ow && b < oh && occ[b * ow + a] === 1; };
    const fdist = (X, Y) => { const i0 = Math.round(X), j0 = Math.round(Y); let best = 9;
      for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) { const i = i0 + di, j = j0 + dj; if (!so(i, j)) continue;
        let d = octDist(X - i, Y - j); if (d < best) best = d;
        if (so(i + 1, j)) { d = box(X - i - .5, Y - j); if (d < best) best = d; }
        if (so(i, j + 1)) { d = box(X - i, Y - j - .5); if (d < best) best = d; } }
      return best; };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const X = x0 + i * step, Y = y0 + j * step; D[j * nx + i] = fdist(X, Y); }
    for (let k = 0; k < nx * ny; k++) V[k] = D[k] - M.pad;
    march(V, nx, ny, x0, y0, step, (p, q, r, t) => { border.push(p, q, r, t); borderIsl.push(bi); });
  }
  // the froth, packed like foam round each island's rim: deeper where the rim swells (noise, corner stress, the main axis) and the
  // more the island holds; largest bubbles first, each smaller tier filling the gaps; then only those that hold on (touch the
  // tube, or a kept bubble nearer it) are kept
  const lich = [], grid = new Map(), G0 = M.tube / 2 + S.gap, cellKey = (X, Y) => Math.floor(X / .2) + "," + Math.floor(Y / .2);
  const clear = (X, Y, r) => { const gx = Math.floor(X / .2), gy = Math.floor(Y / .2);
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const a = grid.get((gx + di) + "," + (gy + dj)); if (!a) continue; for (const q of a) if (Math.hypot(X - lich[q * 4], Y - lich[q * 4 + 1]) < r + lich[q * 4 + 2] + gapOf(r, lich[q * 4 + 2]) - 1e-9) return false; }
    return true; };
  const put = (X, Y, r, d) => { const q = lich.length / 4; lich.push(X, Y, r, d); const k = cellKey(X, Y); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(q); return q; };
  const gapOf = (r1, r2) => S.gapMin + S.gapK * (r1 + r2) / 2;
  const noise = (X, Y, scale, salt) => { const u = X / scale, v = Y / scale, i = Math.floor(u), j = Math.floor(v), fu = u - i, fv = v - j, su = fu * fu * (3 - 2 * fu), sv = fv * fv * (3 - 2 * fv);
    const hh = (p, q) => unit(mix(p, q, salt)); return (hh(i, j) * (1 - su) + hh(i + 1, j) * su) * (1 - sv) + (hh(i, j + 1) * (1 - su) + hh(i + 1, j + 1) * su) * sv; };
  // each island: its size, its centre and main axis, its froth's base depth
  const info = islands.map((isl) => { const C = isl.cells, n = C.length / 2; let mx = 0, my = 0; for (let q = 0; q < C.length; q += 2) { mx += C[q]; my += C[q + 1]; } mx /= n; my /= n;
    let sxx = 0, syy = 0, sxy = 0; for (let q = 0; q < C.length; q += 2) { const dx = C[q] - mx, dy = C[q + 1] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; } sxx /= n; syy /= n; sxy /= n;
    const th = .5 * Math.atan2(2 * sxy, sxx - syy), tr = sxx + syy, det = Math.sqrt(Math.max(0, (sxx - syy) * (sxx - syy) / 4 + sxy * sxy)), s1 = Math.sqrt(Math.max(0, tr / 2 + det)), s2 = Math.sqrt(Math.max(0, tr / 2 - det));
    return { n, mx, my, ax: Math.cos(th), ay: Math.sin(th), elong: s1 > 1e-6 ? (s1 - s2) / s1 : 0, base: Math.min(S.depthMax, S.depth0 + S.depthK * Math.sqrt(n)) }; });
  // the rim, sampled: each piece's middle, outward normal, stress and froth depth
  const rimN = border.length / 4, RX = new Float32Array(rimN), RY = new Float32Array(rimN), NX = new Float32Array(rimN), NY = new Float32Array(rimN), RS = new Float32Array(rimN), RD = new Float32Array(rimN), RA = new Float32Array(rimN);
  for (let i = 0; i < rimN; i++) {
    const X = (border[i * 4] + border[i * 4 + 2]) / 2, Y = (border[i * 4 + 1] + border[i * 4 + 3]) / 2, e = .02, gx = dist(X + e, Y) - dist(X - e, Y), gy = dist(X, Y + e) - dist(X, Y - e), gl = Math.hypot(gx, gy) || 1;
    const I = info[borderIsl[i]], st = stressAt(X, Y), dx = X - I.mx, dy = Y - I.my, dl = Math.hypot(dx, dy) || 1, along = ((dx * I.ax + dy * I.ay) / dl) ** 2 * I.elong, nz = noise(X, Y, S.lumpScale, 471);
    RX[i] = X; RY[i] = Y; NX[i] = gx / gl; NY[i] = gy / gl; RS[i] = st; RD[i] = I.base * (1 + S.lumpNoise * (nz - .5) * 2 + S.lumpStress * st); RA[i] = along;
  }
  // peaks: a few plumes, chosen from the island's own shape
  const peaks = [], RW = new Float32Array(rimN);   // peaks: [rim index, island, strength, length]
  // more read ground, more froth: every island's plumes, their width, length and strength, and its froth's density, scale
  // with its size (`sz` = √(n / `sizeRef`), at most 1), and its plume count with its rim's length (one per `peakRim` cells)
  for (const I of info) { I.sz = Math.min(1, Math.sqrt(I.n / S.sizeRef)); I.dens = S.densMin + (1 - S.densMin) * I.sz; I.pw = S.peakW * (S.peakWMin + (1 - S.peakWMin) * I.sz); }
  const bySize = info.map((I, ii) => ii).sort((a, b) => info[b].n - info[a].n || a - b);   // the largest islands take their share first
  for (const ii of bySize) {
    if (peaks.length / 4 >= S.maxPeaksAll) break;
    const I = info[ii], rim = []; let irr = 0, rimLen = 0; for (let i = 0; i < rimN; i++) if (borderIsl[i] === ii) { rim.push(i); irr += RS[i]; rimLen += Math.hypot(border[i * 4 + 2] - border[i * 4], border[i * 4 + 3] - border[i * 4 + 1]); } if (!rim.length) continue; irr /= rim.length;
    const want = Math.max(1, Math.min(S.peaksPerIsland, 1 + Math.floor(I.n / S.peakPages), S.maxPeaks - peaks.length / 4, Math.round(S.peakBase + rimLen / S.peakRim + S.peakIrreg * irr)));   // (at least one, every island)
    const score = (i) => RS[i] + S.peakAxis * RA[i] + S.peakNoise * unit(mix(Math.floor(RX[i] * 211), Math.floor(RY[i] * 223), 457));
    const ranked = rim.map((i) => [score(i), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]), best = ranked[0][0] || 1, angOf = (i) => Math.atan2(RY[i] - I.my, RX[i] - I.mx), picks = [];
    const gapMin = S.peakGap + S.peakGapK * I.sz;
    const even = rimLen / (2 * want);   // spread along the coast: each next peak weighs its score against its distance from those chosen
    while (picks.length < want) { let bv = -Infinity, bp = null;
      for (const [sc, i] of ranked) { let md = Infinity; for (const p of picks) md = Math.min(md, Math.hypot(RX[i] - RX[p[1]], RY[i] - RY[p[1]])); if (md < gapMin) continue;
        const v = sc / best + (picks.length ? S.peakEven * Math.min(1, md / even) : 0); if (v > bv) { bv = v; bp = [sc, i]; } }
      if (!bp) break; picks.push(bp); }   // (no two closer than gapMin, in a straight line, which is never longer than the rim between)
    const len = Math.min(S.peakLMax, S.peakL0 + S.peakLK * Math.sqrt(I.n));
    for (const [sc, i] of picks) { const st = (1 - S.peakSoft * (1 - Math.max(0, sc) / best)) * (S.peakStMin + (1 - S.peakStMin) * I.sz); peaks.push(i, ii, st, len * st); }
  }
  for (let i = 0; i < rimN; i++) {   // each rim point's plume: the strongest nearby peak, falling off as a Gaussian along the rim
    let w = 0, add = 0; for (let p = 0; p < peaks.length; p += 4) { if (peaks[p + 1] !== borderIsl[i]) continue; const q = peaks[p], pw = info[peaks[p + 1]].pw, g = Math.exp(-((RX[i] - RX[q]) ** 2 + (RY[i] - RY[q]) ** 2) / (pw * pw)); const gs = g ** S.peakSharp; if (peaks[p + 2] * gs > w) { w = peaks[p + 2] * gs; add = peaks[p + 3] * gs; } /* sharpened: a peak, not a mound */ }
    RW[i] = w; RD[i] += add;
  }
  const rowGap = (X, Y) => { const gx = Math.floor(X / S.rowGapLen), gy = Math.floor(Y / S.rowGapLen); return ((gx + gy) & 1) === 0 && unit(mix(gx, gy, 509)) < S.rowGap; };   // gaps only on alternate squares: never two side by side
  let tries = 0; const lichW = [];
  for (let r = S.rMax, tier = 0; r >= S.rMin - 1e-9 && lich.length / 4 < S.maxCells && tries < S.maxTries; r *= S.tierFall, tier++) {
    for (let i = (tier * 7) % 3; i < rimN && tries < S.maxTries && lich.length / 4 < S.maxCells; i += Math.max(1, Math.round(r / (M.borderStep * 1.2)))) {
      const depth = RD[i]; if (depth <= 0) continue;
      for (let d = 0, row = 0; d < depth && row < 40; row++) {
        const d0 = d, w = RW[i], cap = S.rMax * Math.exp(-d0 / (S.sizeLen * (1 + S.sizePeak * w))); d += 2 * r + gapOf(r, r) * .8;
        if (r > cap * 1.02) continue;
        tries++; const h = mix(i * 31 + tier * 7, row, 481);
        if (w < S.rowPlume && d0 < S.rowGapDepth && rowGap(RX[i], RY[i])) continue;   // a small gap in the row against the tube
        if (w < S.rowPlume && r < S.rMax * S.fillR && d0 < S.fillDepth && unit(h >>> 13) > S.fillKeep) continue;   // fewer small fillers by the rim
        if (d0 <= 2 * r + .01 && unit(h >>> 17) > S.frontMin + (1 - S.frontMin) * info[borderIsl[i]].sz) continue;   // a small island's row against the tube is thinner too
        if (d0 > 2 * r + .01 && unit(h) > Math.min(1, S.density * info[borderIsl[i]].dens * (1 + S.densityPeak * w)) * Math.exp(-d0 / (S.decay * (1 + S.decayPeak * w)))) continue;
        const side = (unit(h >>> 7) - .5) * 2 * (r * 1.1 + S.fan * w * d0), off = G0 + (d - 2 * r - gapOf(r, r) * .8) + r, X = RX[i] + NX[i] * off - NY[i] * side, Y = RY[i] + NY[i] * off + NX[i] * side, dd = dist(X, Y);
        if (dd - r < M.pad + M.tube / 2 + S.gap - 1e-6 || !clear(X, Y, r)) continue;
        put(X, Y, r, dd - r - (M.pad + M.tube / 2)); lichW.push(w);
      }
    }
  }
  // hold on: in order of nearness to the tube, a bubble stays if it touches the tube or a bubble that stays
  const n0 = lich.length / 4, order = Array.from({ length: n0 }, (_, q) => q).sort((a, b) => lich[a * 4 + 3] - lich[b * 4 + 3] || a - b), keep = new Uint8Array(n0), circles = [];
  for (const q of order) {
    const X = lich[q * 4], Y = lich[q * 4 + 1], r = lich[q * 4 + 2]; if (lich[q * 4 + 3] <= S.gap * 2.5) { keep[q] = 1; continue; }
    const gx = Math.floor(X / .2), gy = Math.floor(Y / .2);
    for (let dj = -1; dj <= 1 && !keep[q]; dj++) for (let di = -1; di <= 1 && !keep[q]; di++) { const a = grid.get((gx + di) + "," + (gy + dj)); if (!a) continue;
      for (const o of a) if (keep[o] && lich[o * 4 + 3] < lich[q * 4 + 3] && Math.hypot(X - lich[o * 4], Y - lich[o * 4 + 1]) <= r + lich[o * 4 + 2] + gapOf(r, lich[o * 4 + 2]) * 3 + S.plumeHold * lichW[q]) { keep[q] = 1; break; } }   // a plume holds on more loosely
  }
  for (let q = 0; q < n0; q++) if (keep[q]) circles.push(lich[q * 4], lich[q * 4 + 1], lich[q * 4 + 2]);
  // (the dropped ones leave the grid: rebuild it from the kept)
  grid.clear(); lich.length = 0; for (let q = 0; q < circles.length; q += 3) put(circles[q], circles[q + 1], circles[q + 2], 0);
  const bubbles = circles.length / 3;
  // flotsam: a few tiny bubbles drifting beyond the froth, clear of everything, within `reach`
  let flot = 0;
  for (let i = 0; i < border.length && flot < S.maxFlotsam; i += 4) {
    const mx = (border[i] + border[i + 2]) / 2, my = (border[i + 1] + border[i + 3]) / 2, h = mix(Math.floor(mx * 983), Math.floor(my * 977), 431), st = stressAt(mx, my);
    if (unit(h) >= S.flotsam * (.3 + st)) continue;
    const e = .02, gx = dist(mx + e, my) - dist(mx - e, my), gy = dist(mx, my + e) - dist(mx, my - e), gl = Math.hypot(gx, gy) || 1, tw = (unit(h >>> 5) - .5) * 1.2, ux = gx / gl, uy = gy / gl;
    const vx = ux * Math.cos(tw) - uy * Math.sin(tw), vy = ux * Math.sin(tw) + uy * Math.cos(tw), r = S.flotsamR[0] + (S.flotsamR[1] - S.flotsamR[0]) * unit(h >>> 9);
    const depth = RD[i / 4], out = M.tube / 2 + depth + .08 + Math.max(0, Math.min(S.reach, depth + .6) - depth - .2) * unit(h >>> 13), X = mx + vx * out, Y = my + vy * out, dd = dist(X, Y);
    if (dd + r > M.pad + S.reach || dd - r < M.pad + M.tube / 2 + S.gap) continue;
    let ok = true; for (let q = 0; q < circles.length && ok; q += 3) if (Math.hypot(X - circles[q], Y - circles[q + 1]) < r + circles[q + 2] + gapOf(r, circles[q + 2])) ok = false;
    if (!ok) continue; circles.push(X, Y, r); put(X, Y, r, 0); flot++;
  }
  // rafts: foam breaking off the deepest bulges, a short way out, joined to the froth by a few small bubbles
  const raftStart = circles.length / 3, raftMeta = [], raftAt = new Map(); let rafts = 0;   // raftAt: rim index -> how far out its raft ends
  const place = (X, Y, r) => { const dq = dist(X, Y, Math.ceil(M.pad + S.reach)); if (dq + r > M.pad + S.reach || dq - r < M.pad + M.tube / 2 + S.gap || !clear(X, Y, r)) return false; circles.push(X, Y, r); put(X, Y, r, 0); return true; };
  for (let p = 0; p < peaks.length; p += 4) {   // every plume sheds a raft beyond its tip; a strong, long one a second, farther and aside
    const i = peaks[p], ii = peaks[p + 1], st = peaks[p + 2], two = st >= S.raftTwo && peaks[p + 3] >= S.raftTwoLen ? 2 : 1;
    for (let k = 0; k < two; k++) {
      const h = mix(i * 3 + k, ii, 491), R = (S.raftR[0] + (S.raftR[1] - S.raftR[0]) * unit(h)) * (.6 + .4 * st) * (k ? .75 : 1), gapOut = S.raftGap[0] + (S.raftGap[1] - S.raftGap[0]) * unit(h >>> 5);
      let off0 = G0 + RD[i] * (k ? 1.05 : .7) + gapOut + R + (k ? R * 1.2 : 0); if (M.pad + off0 + R > M.pad + S.reach) off0 = S.reach - R - .02;
      const d0 = k ? raftAt.get(i) || G0 + RD[i] * .7 : G0 + RD[i] * .7;   // joined to the plume, or to the raft before it
      // a raft too crowded to form (fewer than `raftMin`) is taken back and tried `raftPush` farther out; a second one that
      // still cannot form is dropped (its trail then starts past the first); a first one keeps its best attempt
      let best = null;
      for (let tryN = 0; tryN < 2; tryN++) {
        const off = Math.min(off0 + tryN * S.raftPush, S.reach - R - .02), side = k ? ((h & 1) ? 1 : -1) * (R * 1.6 + S.raftDrift * unit(h >>> 3)) : (unit(h >>> 3) - .5) * S.raftDrift;   // drifting a little off the plume's line
        const cx = RX[i] + NX[i] * off - NY[i] * side, cy = RY[i] + NY[i] * off + NX[i] * side, first = circles.length / 3, lich0 = lich.length / 4;
        for (let r = S.rMax * S.raftTop * (k ? .85 : 1); r >= S.rMin - 1e-9; r *= S.tierFall) for (let q = 0; q < 40; q++) {   // a sunflower spiral, larger at its heart, loosely
          const rad = R * Math.sqrt((q + .5) / 40), a = q * 2.39996 + unit(h >>> 9) * TAU; if (r > S.rMax * S.raftTop * (1 - .75 * rad / R) * 1.02) continue;
          if (unit(mix(q, Math.floor(r * 1e4) + k * 7, 497)) > .7) continue;
          place(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad, r);
        }
        const body = circles.length / 3 - first;
        if (body >= S.raftMin || (!k && tryN === 1 && body >= S.raftMin - 1)) { best = { off, side, cx, cy, first, R }; break; }
        for (let q = lich.length / 4 - 1; q >= lich0; q--) { const kk = cellKey(lich[q * 4], lich[q * 4 + 1]), arr = grid.get(kk); if (arr && arr[arr.length - 1] === q) arr.pop(); }   // take it back
        lich.length = lich0 * 4; circles.length = first * 3;
      }
      if (!best) continue;
      const nS = Math.round(S.scatter[0] + (S.scatter[1] - S.scatter[0]) * st);   // loose spray round the raft and past it, thinning unevenly, no tidy chain
      for (let q = 0; q < nS; q++) { const hq = mix(i * 13 + q, k, 503), t = unit(hq), dd = d0 + (best.off + R + S.scatterTail * st - d0) * t; if (unit(hq >>> 4) < t * S.scatterThin) continue;
        const sd = best.side * Math.min(1, t * 1.3) + (unit(hq >>> 8) - .5) * 2 * S.scatterSide * (.4 + t), X = RX[i] + NX[i] * dd - NY[i] * sd, Y = RY[i] + NY[i] * dd + NX[i] * sd;
        place(X, Y, S.rMin * (1 + S.scatterR * unit(hq >>> 12)) * (1 - .45 * t)); }
      raftMeta.push(best.first, circles.length / 3 - best.first, best.cx, best.cy); rafts++; raftAt.set(i, best.off + R);
    }
  }
  // trails: a few tails of bubbles streaming off each island into the void, more and longer the more it holds
  const trailMeta = [], trailStart = circles.length / 3; let trails = 0;
  const free = (X, Y, r) => { if (!clear(X, Y, r)) return false; for (let q = bubbles * 3; q < circles.length; q += 3) if (Math.abs(X - circles[q]) < .3 && Math.abs(Y - circles[q + 1]) < .3 && Math.hypot(X - circles[q], Y - circles[q + 1]) < r + circles[q + 2] + gapOf(r, circles[q + 2]) * .6) return false; return true; };
  const tail = (sx, sy, ang, r0, count, h, depth) => {   // one tail: shrinking bubbles, wandering, perhaps splitting
    const first = circles.length / 3; let x = sx, y = sy, r = r0, a = ang, placed = 0;
    for (let k = 0; k < count && r >= S.rMin && circles.length / 3 < S.maxCells + S.maxFlotsam + 4000; k++) {
      const hk = mix(h, k, 451); a += S.trailCurl + (unit(hk) - .5) * 2 * S.trailWander;
      if (k > 0) { const t = k / Math.max(1, count), rn = r * S.trailFall, g = gapOf(r, rn) + rn * S.trailGap * (1 + S.trailOpen * t * t * 4); x += Math.cos(a) * (r + rn + g); y += Math.sin(a) * (r + rn + g); r = rn; }
      if (dist(x, y) - r < M.pad + M.tube / 2 + S.gap) continue;
      if (k === 0 && !free(x, y, r)) {   // the first bubble lands in the froth: the trail streams out of the froth bubble it meets
        let q = -1, bd = Infinity; for (let o = 0; o < bubbles * 3; o += 3) { const dq = Math.hypot(x - circles[o], y - circles[o + 1]); if (dq < bd) { bd = dq; q = o; } }
        if (q >= 0 && bd < .3) { x = circles[q]; y = circles[q + 1]; r = Math.min(r, circles[q + 2]); }
        continue;
      }
      if (free(x, y, r)) { circles.push(x, y, r); placed++; }
      if (depth === 0 && k === Math.floor(count * .45) && unit(h >>> 6) < S.trailSplit) {   // divide into two thinner tails
        const rest = count - k - 1; tail(x, y, a + S.trailFork, r * .85, Math.round(rest * .8), mix(h, 3, 453), 1); a -= S.trailFork * .6; r *= .9;
      }
    }
    if (placed) trailMeta.push(first, circles.length / 3 - first);
  };
  for (let p = 0; p < peaks.length && trails < S.maxTrails; p += 4) {   // from each plume's tip, a thin trail streams on
    const i = peaks[p], st = peaks[p + 2], n = info[peaks[p + 1]].n, count = Math.max(S.trailMin, Math.min(S.trailMax, Math.round(S.trailK * Math.sqrt(n) * st)));
    const h = mix(Math.floor(RX[i] * 997), Math.floor(RY[i] * 991), 461), r0 = S.rMax * S.trailR0 * .6, off = raftAt.has(i) ? raftAt.get(i) + S.gap * 3 + r0 : G0 + RD[i] * .85;   // on past the raft, if one broke off here
    const a0 = Math.atan2(NY[i], NX[i]) + (raftAt.has(i) ? ((h & 1) ? 1 : -1) * S.trailVeer * .3 : 0);
    tail(RX[i] + NX[i] * off, RY[i] + NY[i] * off, a0, r0, count, h, 0); trails++;
  }
  const res = { border: Float32Array.from(border), borderCount: border.length / 4, cells: Float32Array.from(circles), cellCount: circles.length / 3, flotsamCount: flot, bubbleCount: bubbles,
    trailCount: trails, trailStart, trails: Int32Array.from(trailMeta), raftCount: rafts, raftStart, rafts: Float32Array.from(raftMeta),
    peakCount: peaks.length / 4, peaks: Float32Array.from(peaks.flatMap((v, k) => (k % 4 === 0 ? [RX[v], RY[v]] : k % 4 === 1 ? [] : [v]))) };
  MOLD_CACHE = { ref: list, sig, out: res };
  return res;
}

// ---- the drawing ----
let KEYS = null;
const key = (px, py) => px + "," + py;
const isOn = (px, py) => KEYS.has(key(px, py));
function octPath(cx, cy, apo) { const r = apo / C225; CX.moveTo(cx + VC[0] * r, cy + VS[0] * r); for (let k = 1; k < 8; k++) CX.lineTo(cx + VC[k] * r, cy + VS[k] * r); CX.closePath(); }
function side(cx, cy, apo, j) { const r = apo / C225; CX.moveTo(cx + VC[j] * r, cy + VS[j] * r); CX.lineTo(cx + VC[j + 1] * r, cy + VS[j + 1] * r); }
function outerSide(px, py, j) { if (!(j & 1)) return !isOn(px + DX[j], py + DY[j]); return !isOn(px + DX[j], py) && !isOn(px, py + DY[j]) && !isOn(px + DX[j], py + DY[j]); }
const clampW = (v) => Math.max(MURAL.lw.min, Math.min(MURAL.lw.max, v));
// One of the drawing rules' stroke widths at cell size s, in px.
const strokeAt = (name, s) => Math.max(MURAL.minPx, Math.min(MURAL.lw.max * 1.5, s * (MURAL.strokes[name] || MURAL.strokes.regular)));
const band = (e) => e >= 1 ? 3 : e >= .67 ? 2 : e >= .34 ? 1 : 0;

export function drawAtlasMural(ctx, x, y, w, h, cells, opts = {}) {
  if (!ctx || !(w > 0) || !(h > 0)) return 0;
  opts = opts || {};
  if (opts.organic) return drawAtlasOrganic(ctx, x, y, w, h, cells, opts);   // the third layer's own look
  const s = Number(opts.cell) > 0 ? Number(opts.cell) : 32, ccx = Number(opts.cx) || 0, ccy = Number(opts.cy) || 0;
  const tattoo = !!opts.tattoo, ink = tattoo || !!opts.ink, still = !!opts.still, q = opts.quality === "low" ? 0 : opts.quality === "full" ? 2 : 1;
  const layer = opts.layer === "static" || opts.layer === "motion" ? opts.layer : "all";
  const P = MURAL.palette, LINE = ink ? MURAL.ink.line : P.line, GROUND = ink ? MURAL.ink.ground : P.ground;
  // page (px, py) is drawn at (x + w/2 + (px - cx)·s, y + h/2 + (py - cy)·s); offsets kept relative so huge pages stay exact
  const hw = w / 2, hh = h / 2, apo = s * (.5 - MURAL.gap);
  const list = Array.isArray(cells) ? cells : [];
  const dpr = Number(opts.dpr) > 0 ? Number(opts.dpr) : 0, snap = (v) => dpr ? (Math.round(v * dpr - .5) + .5) / dpr : v;   // a cell centre on the device half-pixel grid
  const strokeW = (name) => strokeAt(name, s);
  CX = ctx; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  let drawn = 0;
  try {
    if (layer !== "motion") drawn = drawStatic();
    if (layer !== "static") drawMotion();
  } finally { ctx.restore(); CX = null; KEYS = null; }
  return drawn;

  function drawStatic() {
    if (opts.background !== false) { ctx.fillStyle = GROUND; ctx.fillRect(x, y, w, h); }
    KEYS = new Map();
    const mx = hw / s + 2.5, my = hh / s + 2.5, vis = [], all = [];
    for (const c of list) {
      if (!c) continue; const px = sane(c.px), py = sane(c.py), e = Math.max(0, Math.min(1, Number(c.explored) || 0));
      if (!Number.isFinite(px) || !Number.isFinite(py) || !(e > 0)) continue;
      const k = key(px, py); if (KEYS.has(k)) continue;
      const rx = px - ccx, ry = py - ccy;
      const rec = { px, py, e, kind: typeof c.kind === "string" ? c.kind : "", landmark: typeof c.landmark === "string" ? c.landmark : "", region: typeof c.region === "string" ? c.region : "",
        sx: snap(x + hw + rx * s), sy: snap(y + hh + ry * s), motif: "", tone: -1, tint: -1, mark: false, dist: -1, parent: null, kids: 0, flow: 0, hop: false };
      KEYS.set(k, rec); all.push(rec); if (Math.abs(rx) <= mx && Math.abs(ry) <= my) vis.push(rec);
    }
    const reveal = ramp(all.length, MURAL.deep.none, MURAL.deep.full);
    const lwThin = clampW(s * MURAL.lw.thin), lwFrame = clampW(s * MURAL.lw.frame), lwMotif = clampW(s * MURAL.lw.motif), lwRing = clampW(s * MURAL.lw.ring), lwDeep = clampW(s * MURAL.lw.deep);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (s < MURAL.lod.seed) { ctx.fillStyle = ink ? LINE : P.lit; ctx.beginPath(); for (const c of vis) { ctx.moveTo(c.sx + s * .4, c.sy); ctx.arc(c.sx, c.sy, s * .4, 0, TAU); } ctx.fill(); return vis.length; }
    buildPaths(all);
    for (const c of vis) { c.tint = tintOf(c.region); c.mark = muralLandmark(c.px, c.py, c.kind, c.landmark); if (c.mark) { c.motif = muralMotifAt(c.px, c.py, c.kind, c.landmark); c.tone = toneOf(c.px, c.py, c.kind); } }
    const centre = KEYS.get("0,0"), centreOn = !!centre && vis.includes(centre);

    // the cells: ground not yet read is a faint outline where it touches the read; read ground is a lit pane (its region's
    // tint) with a crisp outline, a heavier edge round all the read ground, and a medium line where one region meets another
    const seeds = [], seen = new Set();
    const addSeed = (px, py) => { const k = key(px, py); if (KEYS.has(k) || seen.has(k)) return; if (Math.abs(px - ccx) > mx || Math.abs(py - ccy) > my) return; seen.add(k); seeds.push(px, py); };
    for (const c of list) if (c && !(Number(c.explored) > 0)) { const px = sane(c.px), py = sane(c.py); if (Number.isFinite(px) && Number.isFinite(py)) addSeed(px, py); }
    for (const c of vis) for (let j = 0; j < 8; j++) addSeed(c.px + DX[j], c.py + DY[j]);
    ctx.strokeStyle = LINE; ctx.lineWidth = strokeW(ink ? "hair" : "fine"); ctx.globalAlpha = ink ? 1 : .2; ctx.beginPath();
    if (!ink) { for (let i = 0; i < seeds.length; i += 2) octPath(x + hw + (seeds[i] - ccx) * s, y + hh + (seeds[i + 1] - ccy) * s, apo); ctx.stroke(); }
    else if (!tattoo) {   // ink: ground not yet read is only a point, so read cells are the only outlines (the tattoo: not even
      // that; its froth lies there, and a point among bubbles is only a speck)
      ctx.fillStyle = LINE; const r = Math.max(.6, s * .014); for (let i = 0; i < seeds.length; i += 2) { const sx = x + hw + (seeds[i] - ccx) * s, sy = y + hh + (seeds[i + 1] - ccy) * s; ctx.moveTo(sx + r, sy); ctx.arc(sx, sy, r, 0, TAU); } ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!ink) {
      for (let t = -1; t < MURAL.regionTints.colours.length; t++) for (let b = 0; b < 4; b++) {
        let any = false; ctx.beginPath(); for (const c of vis) if (c.tint === t && band(c.e) === b) { any = true; octPath(c.sx, c.sy, apo); }
        if (!any) continue; ctx.fillStyle = t < 0 ? P.lit : MURAL.regionTints.colours[t]; ctx.globalAlpha = .45 + .55 * MURAL.alphas[b]; ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    if (!tattoo) presence();   // the tattoo has no great circles: its border carries the edge instead
    else mold();
    if (!tattoo) {
      // the stitching: a pale point where four read pages meet
      if (s >= MURAL.lod.deep && q > 0) {
        ctx.fillStyle = ink ? LINE : P.stitch; ctx.globalAlpha = ink ? 1 : .55; ctx.beginPath(); let any = false;
        for (const c of vis) if (isOn(c.px + 1, c.py) && isOn(c.px, c.py + 1) && isOn(c.px + 1, c.py + 1)) { any = true; const dx = c.sx + s / 2, dy = c.sy + s / 2, r = Math.max(.7, s * .016); ctx.moveTo(dx + r, dy); ctx.arc(dx, dy, r, 0, TAU); }
        if (any) ctx.fill(); ctx.globalAlpha = 1;
      }
    }
    // every read cell's outline, crisp; the region borders; the edge of all the read ground
    ctx.strokeStyle = LINE; ctx.lineWidth = strokeW("fine"); ctx.globalAlpha = ink ? 1 : .5; ctx.beginPath(); for (const c of vis) octPath(c.sx, c.sy, apo); ctx.stroke();
    ctx.globalAlpha = ink ? 1 : .8; ctx.lineWidth = strokeW(tattoo ? "bold" : "regular"); ctx.beginPath(); let borders = false;
    for (const c of vis) for (let j = 0; j < 4; j += 2) { const n = KEYS.get(key(c.px + DX[j], c.py + DY[j])); if (n && n.region !== c.region) { borders = true; side(c.sx, c.sy, apo, j); side(n.sx, n.sy, apo, j + 4); } }
    if (borders) ctx.stroke(); ctx.globalAlpha = 1;
    if (!tattoo) { ctx.lineWidth = strokeW("bold"); ctx.beginPath(); for (const c of vis) for (let j = 0; j < 8; j++) if (outerSide(c.px, c.py, j)) side(c.sx, c.sy, apo, j); ctx.stroke(); }
    // the Watcher's stroke along the north-east to south-west diagonal, and on past the last page
    const ringR = apo * MURAL.ring;
    ctx.strokeStyle = ink ? LINE : P.glass; ctx.lineWidth = strokeW("regular"); ctx.beginPath();
    for (const c of vis) { if (c.px !== -c.py) continue;
      for (let dir = -1; dir <= 1; dir += 2) { const ux = dir * R2, uy = -dir * R2, r0 = c.mark ? ringR : apo * .2;
        if (isOn(c.px + dir, c.py - dir)) { if (dir === 1) { const n = KEYS.get(key(c.px + 1, c.py - 1)), r1 = n.mark ? ringR : apo * .2; ctx.moveTo(c.sx + ux * r0, c.sy + uy * r0); ctx.lineTo(c.sx + ux * (s * Math.SQRT2 - r1), c.sy + uy * (s * Math.SQRT2 - r1)); } }
        else if (Math.sign(c.px) === dir || c.px === 0) { ctx.moveTo(c.sx + ux * r0, c.sy + uy * r0); ctx.lineTo(c.sx + ux * s * 1.1, c.sy + uy * s * 1.1); } } }
    ctx.stroke();
    // the paths, by flow: thin twigs first, the trunks last. Exactly straight from a cell's centre or edge midpoint to the
    // next; a turn is a quarter circle of radius `fillet` × cell, tangent to both runs (arcTo), so every join meets exactly.
    ctx.strokeStyle = ink ? LINE : P.path; const R = s * MURAL.fillet;
    for (let cls = 0; cls < MURAL.flow.classes; cls++) {
      let any = false; ctx.beginPath();
      for (const c of vis) {
        const p = c.parent; if (!p || flowClass(c.flow) !== cls) continue; any = true;
        const m1x = (c.sx + p.sx) / 2, m1y = (c.sy + p.sy) / 2;
        if (c.kids === 0) { ctx.moveTo(c.sx, c.sy); ctx.lineTo(m1x, m1y); } else ctx.moveTo(m1x, m1y);
        if (!p.parent) { ctx.lineTo(p.sx, p.sy); continue; }
        const m2x = (p.sx + p.parent.sx) / 2, m2y = (p.sy + p.parent.sy) / 2;
        if ((c.px - p.px) === (p.px - p.parent.px) && (c.py - p.py) === (p.py - p.parent.py)) ctx.lineTo(m2x, m2y);   // straight on
        else { ctx.arcTo(p.sx, p.sy, m2x, m2y, R); ctx.lineTo(m2x, m2y); }                                              // a turn
      }
      if (!any) continue; ctx.lineWidth = strokeW((tattoo ? MURAL.flow.tattooSteps : MURAL.flow.steps)[cls]); ctx.stroke();
    }
    // a hop (ground reached without walking: the sling, a fold): an unwalked way home, dotted, fading toward the Refuge; it
    // goes when walked ground joins the hop to the rest
    if (s >= MURAL.lod.node) {
      const H = MURAL.hop; ctx.fillStyle = ink ? LINE : P.path; ctx.beginPath(); let any = false;
      for (const c of vis) {
        if (!c.hop) continue; any = true; const d = Math.hypot(c.px, c.py) || 1, ux = -c.px / d, uy = -c.py / d;
        for (let i = 0; i < H.dots; i++) { const t = apo * .3 + i * s * H.step, r = Math.max(.6, s * H.dot * (1 - i / H.dots * .6)); if (t > d * s) break; const px = c.sx + ux * t, py = c.sy + uy * t; ctx.moveTo(px + r, py); ctx.arc(px, py, r, 0, TAU); }
      }
      if (any) { ctx.globalAlpha = ink ? 1 : .75; ctx.fill(); ctx.globalAlpha = 1; }
    }
    // the landmarks' discs: the paths and the presence pass under them
    const veil = apo * (tattoo ? MURAL.tattooMotif * MURAL.pointer.veil : MURAL.veil), showMotifs = s >= (q === 0 ? MURAL.lod.lowMotif : MURAL.lod.motif);
    if (showMotifs) { ctx.fillStyle = ink ? GROUND : P.lit; ctx.beginPath(); let any = false; for (const c of vis) { if (!c.mark) continue; any = true; const r = !c.px && !c.py ? apo * .9 : veil; ctx.moveTo(c.sx + r, c.sy); ctx.arc(c.sx, c.sy, r, 0, TAU); } if (any) ctx.fill(); }
    // the quiet nodes: one small point where a thread ends or branches, the same everywhere (no rings, no part-read arcs:
    // nothing on the overview marks a page that is not a place); a hop's point is lit gold, its dotted way home beside it
    if (s >= MURAL.lod.node) {
      const rDot = Math.max(.8, apo * MURAL.node);
      ctx.fillStyle = LINE; ctx.globalAlpha = ink ? 1 : .85; ctx.beginPath(); let any = false;
      for (const c of vis) if (!c.mark && !c.hop && (c.kids === 0 || c.kids >= 2)) { any = true; ctx.moveTo(c.sx + rDot, c.sy); ctx.arc(c.sx, c.sy, rDot, 0, TAU); }
      if (any) ctx.fill(); ctx.globalAlpha = 1;
      ctx.beginPath(); any = false; for (const c of vis) if (c.hop && !c.mark) { any = true; ctx.moveTo(c.sx + rDot * 1.25, c.sy); ctx.arc(c.sx, c.sy, rDot * 1.25, 0, TAU); }
      if (any) { ctx.fillStyle = ink ? LINE : P.gold; ctx.fill(); }
    }
    // the landmarks: a thin ring and the emblem, sitting in the cell (the tattoo: the emblem alone, small and thin); a world
    // beast's home carries the Atlas's hollow triangle in the cell's upper corner
    if (showMotifs) {
      if (!tattoo) {
        ctx.strokeStyle = LINE;
        for (let b = 0; b < 4; b++) {
          let any = false; ctx.beginPath();
          for (const c of vis) { if (!c.mark || band(c.e) !== b || (!c.px && !c.py)) continue; any = true; ctx.moveTo(c.sx + ringR, c.sy); ctx.arc(c.sx, c.sy, ringR, 0, TAU); }   // whole: how read a page is shows in its weight, never a part ring
          if (!any) continue; ctx.globalAlpha = ink ? 1 : MURAL.alphas[b]; ctx.lineWidth = strokeW(ink ? MURAL.inkSteps.ring[b] : "fine"); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      const mk = apo * (tattoo ? MURAL.tattooMotif : MURAL.motif), lwM = tattoo ? lwThin * 1.5 : lwMotif;
      for (let tone = 0; tone < TONES.length; tone++) for (let b = 0; b < 4; b++) {
        const col = ink ? LINE : P[TONES[tone]];
        for (let mode = 0; mode < 2; mode++) {
          let any = false; ctx.beginPath();
          for (const c of vis) { if (!c.mark || (!c.px && !c.py) || band(c.e) !== b || c.tone !== tone) continue; any = true; placePen(c, mk); MOTIFS[c.motif](mode); }
          if (!any) continue;
          ctx.globalAlpha = ink ? 1 : MURAL.alphas[b];
          if (mode === 0) { ctx.strokeStyle = col; ctx.lineWidth = strokeW(tattoo ? MURAL.inkSteps.tattooMotif[b] : ink ? MURAL.inkSteps.motif[b] : "bold"); ctx.stroke(); } else { ctx.fillStyle = col; ctx.fill(); }
        }
      }
      ctx.globalAlpha = 1;
      if (!tattoo) { ctx.fillStyle = ink ? LINE : P.gold; ctx.beginPath(); let lit = false;
        for (const c of vis) { if (!c.mark || c.e < 1 || (!c.px && !c.py) || !LIT.has(c.motif)) continue; lit = true; placePen(c, mk); MOTIFS[c.motif](2); }
        if (lit) ctx.fill(); }
      ctx.strokeStyle = ink ? LINE : P.gold; ctx.lineWidth = strokeW("regular"); ctx.beginPath(); let beasts = false;
      for (const c of vis) { if (!c.landmark.startsWith("beast:") || (!c.px && !c.py)) continue; beasts = true; placePen(c, mk); beastMark(); }
      if (beasts) ctx.stroke();
    }
    if (centreOn && s >= MURAL.lod.node) (tattoo ? drawTattooCentre : drawCentre)(centre, apo, lwMotif, lwThin, lwDeep, reveal);
    return vis.length;

    // The tattoo's edge: the rim tube round each island of read ground, hollow (its inner line closed), and the lichen crusting
    // round it, clean circles in one stroke (muralMoldGrowth, cached on the cells); only what is in view.
    function mold() {
      if (s < MURAL.lod.node) return; const G = muralMoldGrowth(list), M = MURAL.mold, bd = G.border, cl = G.cells; if (!G.borderCount) return;
      const vx0 = ccx - hw / s - 1, vx1 = ccx + hw / s + 1, vy0 = ccy - hh / s - 1, vy1 = ccy + hh / s + 1, wall = strokeW(M.wall);
      const SX = (v) => x + hw + (v - ccx) * s, SY = (v) => y + hh + (v - ccy) * s;
      for (let pass = 0; pass < 2; pass++) {   // the tube: ink at its width plus the wall, then the ground's colour at its width less the wall
        ctx.strokeStyle = pass ? GROUND : LINE; let any = false; ctx.beginPath();
        for (let i = 0; i < G.borderCount; i++) { const o = i * 4, ax = bd[o], ay = bd[o + 1], bx = bd[o + 2], by = bd[o + 3]; if (Math.max(ax, bx) < vx0 || Math.min(ax, bx) > vx1 || Math.max(ay, by) < vy0 || Math.min(ay, by) > vy1) continue; any = true; ctx.moveTo(SX(ax), SY(ay)); ctx.lineTo(SX(bx), SY(by)); }
        if (any) { ctx.lineWidth = pass ? Math.max(.5, s * M.tube - wall) : s * M.tube + wall; ctx.stroke(); }
      }
      if (G.cellCount) {
        ctx.strokeStyle = LINE; ctx.lineWidth = strokeW(M.mesh.stroke); ctx.beginPath(); let any = false;
        for (let i = 0; i < G.cellCount; i++) { const o = i * 3, cx2 = cl[o], cy2 = cl[o + 1], r = cl[o + 2]; if (cx2 + r < vx0 || cx2 - r > vx1 || cy2 + r < vy0 || cy2 - r > vy1) continue; any = true; ctx.moveTo(SX(cx2) + r * s, SY(cy2)); ctx.arc(SX(cx2), SY(cy2), r * s, 0, TAU); }
        if (any) ctx.stroke();
      }
    }

    // The presence (colour only): great circles in page space, whole, seen through the read pages' windows: a knocked-out band
    // (one path, stroked wide in its colour and then a little less wide in the ground's), every piece ending on a page's
    // edge. Each sphere's heart is a diamond, and an aperture opens there once the ground round it is read.
    function presence() {
      const S = MURAL.spheres; if (!(s >= MURAL.lod.deep * .6) || !vis.length) return;
      ctx.save(); ctx.beginPath();
      const inner = apo * (1 - MURAL.frame);
      for (const c of vis) octPath(c.sx, c.sy, inner);
      ctx.clip();
      ctx.strokeStyle = ink ? LINE : P.sphere; ctx.beginPath();
      const ox0 = x + hw - ccx * s, oy0 = y + hh - ccy * s;           // the Refuge on screen (may be far away)
      const dNear = Math.hypot(Math.max(0, Math.abs(ccx) - mx), Math.max(0, Math.abs(ccy) - my)), dFar = Math.hypot(Math.abs(ccx) + mx, Math.abs(ccy) + my);
      const n0 = Math.max(0, Math.ceil((dNear - S.ringFirst) / S.ringStep)), n1 = Math.floor((dFar - S.ringFirst) / S.ringStep);
      // counted, not stepped: far out, n0 may be too large for n0 + 1 to differ from it
      for (let i = 0, last = Math.min(S.maxRings, n1 - n0); i <= last; i++) { const R = (S.ringFirst + (n0 + i) * S.ringStep) * s; ctx.moveTo(ox0 + R, oy0); ctx.arc(ox0, oy0, R, 0, TAU); }
      const bxa = Math.floor((ccx - mx) / S.block) - 1, bxb = Math.floor((ccx + mx) / S.block) + 1, bya = Math.floor((ccy - my) / S.block) - 1, byb = Math.floor((ccy + my) / S.block) + 1;
      let count = 0;
      for (let j = 0; j <= byb - bya && count < S.maxSpheres; j++) for (let i = 0; i <= bxb - bxa && count < S.maxSpheres; i++, count++) { blockSphere(bxa + i, bya + j); const ex = x + hw + (SX - ccx) * s, ey = y + hh + (SY - ccy) * s, R = SR * s; ctx.moveTo(ex + R, ey); ctx.arc(ex, ey, R, 0, TAU); }
      { const edge = strokeW(ink ? "hair" : "regular"), bw = s * S.band; ctx.lineWidth = 2 * bw + edge; ctx.stroke(); ctx.strokeStyle = ink ? GROUND : P.lit; ctx.lineWidth = Math.max(.5, 2 * bw - edge); ctx.stroke(); }
      ctx.restore();
      if (s >= MURAL.lod.motif) {
        ctx.strokeStyle = ink ? LINE : P.sphere; ctx.lineWidth = strokeW("regular"); ctx.beginPath(); let any = false; count = 0;
        for (let j = 0; j <= byb - bya && count < S.maxSpheres; j++) for (let i = 0; i <= bxb - bxa && count < S.maxSpheres; i++, count++) {
          blockSphere(bxa + i, bya + j); const fx = SX - .5, fy = SY - .5; let n = 0; for (let k = 0; k < 4; k++) if (isOn(fx + (k & 1), fy + (k >> 1))) n++;
          if (n < 3) continue; any = true;
          const ex = x + hw + (SX - ccx) * s, ey = y + hh + (SY - ccy) * s, r = (s / 2 - apo + apo * Math.tan(Math.PI / 8)) * S.eye * (tattoo ? .7 : 1);
          pen(ex, ey, Math.atan2(SY, SX), r); almond(0, 0, 1, .36); O(0, 0, .3); M(0, -.22); L(0, .22);
        }
        if (any) ctx.stroke();
      }
    }
  }

  function placePen(c, mk) { pen(c.sx, c.sy, muralEmblemAngle(c.px, c.py), mk); }
  // A world beast's home: the Atlas's hollow triangle at the emblem's outward edge, inverted like a wolf's head: its flat base
  // faces out, its apex points along the bearing back toward the Refuge (a home in the north: base up, point down).
  function beastMark() { const T = MURAL.pointer, b = T.beastAt, t = T.beastLen, hw2 = T.beastHalf; M(0, -b); L(hw2, -b - t); L(-hw2, -b - t); Z(); }

  function drawCentre(c, apo, lwMotif, lwThin, lwDeep, reveal) {
    const glass = ink ? LINE : P.glass, gold = ink ? LINE : P.gold, deep = ink ? LINE : P.deep;
    pen(c.sx, c.sy, 0, apo * MURAL.centre);
    // a second octagon inside the first, and eight points for the eight ways out
    ctx.strokeStyle = LINE; ctx.lineWidth = strokeW("regular"); ctx.beginPath(); octPath(c.sx, c.sy, apo * .92); ctx.stroke();
    ctx.fillStyle = gold; ctx.beginPath(); const vr = apo * .92 / C225, dr = Math.max(.8, s * .016);
    for (let i = 0; i < 8; i++) { const vx = c.sx + VC[i] * vr, vy = c.sy + VS[i] * vr; ctx.moveTo(vx + dr, vy); ctx.arc(vx, vy, dr, 0, TAU); } ctx.fill();
    // beneath the ring: roots go down, more of them the more is read; and a fine second ring that does not line up with the first
    ctx.strokeStyle = deep; ctx.lineWidth = strokeW("fine"); ctx.beginPath();
    const roots = 3 + Math.round(reveal * 4);
    for (let i = 0; i < roots; i++) { const u = (i - (roots - 1) / 2) * .22, sg = i & 1 ? 1 : -1; M(u * .8, 1.3); Q(u * 1.1 + .1 * sg, 1.48, u * 1.3, 1.66); if (i % 2 === 0) { M(u * 1.05, 1.48); Q(u * 1.2 - .12 * sg, 1.55, u * 1.22 - .2 * sg, 1.64); } }
    if (q > 0) for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + TAU / 32; M(Math.cos(a) * .97, Math.sin(a) * .97); Q(Math.cos(a + .1) * 1.04, Math.sin(a + .1) * 1.04, Math.cos(a + .2) * .97, Math.sin(a + .2) * .97); }
    ctx.stroke();
    // the Wayglass ring: a halo from outside (rays out), a maw from inside (teeth in), open at the top where the way goes on
    ctx.strokeStyle = glass; ctx.lineWidth = strokeW("bold"); ctx.beginPath();
    A(0, 0, 1.2, -Math.PI / 2 + .26, -Math.PI / 2 - .26 + TAU); A(0, 0, 1.1, -Math.PI / 2 + .3, -Math.PI / 2 - .3 + TAU);
    for (let i = 1; i < 24; i++) { const a = -Math.PI / 2 + i * TAU / 24, ca = Math.cos(a), sa = Math.sin(a), rl = i % 2 ? 1.42 : 1.33;
      M(ca * 1.26, sa * 1.26); L(ca * rl, sa * rl);
      const b0 = a - .09, b1 = a + .09; M(Math.cos(b0) * 1.04, Math.sin(b0) * 1.04); L(ca * (i % 2 ? .9 : .95), sa * (i % 2 ? .9 : .95)); L(Math.cos(b1) * 1.04, Math.sin(b1) * 1.04); }
    ctx.stroke();
    sigil(lwMotif, lwDeep, glass, gold, deep, true);
  }
  // The sigil itself: the shut lid, the open eye, the tools beneath, the stroke through both and on past the edge of the stone.
  function sigil(lwMotif, lwDeep, glass, gold, deep, iris) {
    ctx.strokeStyle = LINE; ctx.lineWidth = strokeW(iris ? "bold" : "regular"); ctx.beginPath();
    M(-.52, -.62); Q(0, -.3, .52, -.62); M(-.3, -.5); L(-.36, -.36); M(0, -.46); L(0, -.32); M(.3, -.5); L(.36, -.36);
    almond(0, 0, .66, .26); O(0, 0, .22);
    M(-.16, .54); L(.14, .66); L(0, .86); M(.22, .45); L(.26, .47);
    ctx.stroke();
    ctx.strokeStyle = glass; ctx.lineWidth = strokeW(iris ? "regular" : "fine"); ctx.beginPath(); M(-1.6, 1.6); L(-.3, .3); M(.3, -.3); L(1.6, -1.6); M(-.2, .2); L(-.11, .11); M(.11, -.11); L(.2, -.2); ctx.stroke();
    if (iris && q > 0 && s >= MURAL.lod.iris) { ctx.strokeStyle = deep; ctx.lineWidth = strokeW("hair"); ctx.beginPath();
      for (let j = 0; j < 2; j++) { const r = j ? .12 : .17, off = j ? 0 : Math.PI / 8; M(Math.cos(off) * r, Math.sin(off) * r); for (let i = 1; i <= 8; i++) { const a = off + i * Math.PI / 4; L(Math.cos(a) * r, Math.sin(a) * r); } } ctx.stroke(); }
    ctx.fillStyle = gold; ctx.beginPath(); M(0, -.1); Q(.085, .02, 0, .085); Q(-.085, .02, 0, -.1); Z(); ctx.fill();   // the ember
  }
  // The tattoo's centre, pared down: one halo-and-maw ring and the sigil.
  function drawTattooCentre(c, apo, lwMotif, lwThin, lwDeep) {
    pen(c.sx, c.sy, 0, apo * MURAL.centre);
    ctx.strokeStyle = LINE; ctx.lineWidth = strokeW("regular"); ctx.beginPath();
    A(0, 0, 1.12, -Math.PI / 2 + .3, -Math.PI / 2 - .3 + TAU);
    for (let i = 1; i < 16; i++) { const a = -Math.PI / 2 + i * TAU / 16, ca = Math.cos(a), sa = Math.sin(a); M(ca * 1.2, sa * 1.2); L(ca * (i % 2 ? 1.42 : 1.32), sa * (i % 2 ? 1.42 : 1.32)); M(ca * 1.04, sa * 1.04); L(ca * .94, sa * .94); }
    ctx.stroke();
    sigil(lwThin * 1.5, lwDeep, LINE, LINE, LINE, false);
  }

  function drawMotion() {
    if (s < MURAL.lod.motif) return;
    const t = still ? 0 : Number(opts.t) || 0;
    // the explorer's node: fine threads converging on the page they stand in, a small open ring at the meeting
    const hx = opts.here ? sane(opts.here.px) : NaN, hy = opts.here ? sane(opts.here.py) : NaN;
    if (Number.isFinite(hx) && Number.isFinite(hy)) {
      const ex = x + hw + (hx - ccx) * s, ey = y + hh + (hy - ccy) * s, H = MURAL.here;
      if (ex > x - s && ex < x + w + s && ey > y - s && ey < y + h + s) {
        const pulse = .5 + .5 * Math.sin(t * 1.7), r0 = apo * H.ring * (1 + .12 * pulse), r1 = apo * (H.ring + H.reach);
        ctx.strokeStyle = ink ? LINE : P.stitch; ctx.lineWidth = strokeW("fine"); ctx.globalAlpha = ink ? 1 : .7 + .3 * pulse; ctx.beginPath();
        for (let i = 0; i < H.threads; i++) { const a = i * TAU / H.threads + Math.PI / H.threads, ca = Math.cos(a), sa = Math.sin(a), b = a + .35, cb = Math.cos(b), sb = Math.sin(b);
          ctx.moveTo(ex + cb * r1, ey + sb * r1); ctx.quadraticCurveTo(ex + Math.cos(a + .18) * (r0 + r1) * .5, ey + Math.sin(a + .18) * (r0 + r1) * .5, ex + ca * r0, ey + sa * r0); }
        ctx.moveTo(ex + r0, ey); ctx.arc(ex, ey, r0, 0, TAU); ctx.stroke();
        ctx.fillStyle = ink ? LINE : P.stitch; ctx.beginPath(); const rd = Math.max(.8, s * .02); ctx.moveTo(ex + rd, ey); ctx.arc(ex, ey, rd, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      }
    }
    if (ink) return;
    let on = false; for (const c of list) if (c && sane(c.px) === 0 && sane(c.py) === 0 && Number(c.explored) > 0) { on = true; break; }
    if (!on) return;
    const sx = x + hw - ccx * s, sy = y + hh - ccy * s; if (sx < x - s || sx > x + w + s || sy < y - s || sy > y + h + s) return;
    const breath = .5 + .5 * Math.sin(t * 1.1), glow = .5 + .5 * Math.sin(t * .6 + 1);
    pen(sx, sy, 0, apo * MURAL.centre);
    ctx.fillStyle = P.gold; ctx.globalAlpha = .08 + .1 * breath; ctx.beginPath(); O(0, 0, .2 + .05 * breath); ctx.fill();
    ctx.globalAlpha = .16 + .1 * breath; ctx.beginPath(); O(0, 0, .09); ctx.fill();
    ctx.strokeStyle = P.glass; ctx.lineWidth = clampW(s * MURAL.lw.motif) * 2.2; ctx.globalAlpha = .1 + .14 * glow; ctx.beginPath(); A(0, 0, 1.15, -Math.PI / 2 + .3, -Math.PI / 2 - .3 + TAU); ctx.stroke();
    ctx.globalAlpha = 1;
  }
}


// ================================================================ the organic layer
// The Atlas's third layer (pages of 459 sections, atlas-view.ts ATLAS_TIERS.looks): no cells, no emblems, a living pattern grown
// from the explored pages alone, built once per page set (cached like the froth) and drawn as a few batched strokes. Three
// candidates (MURAL.organic.style, or opts.organicStyle):
//  "venation"  a leaf's veins: space colonisation from the Ember Refuge (and from the page of each island nearest it) toward
//              points scattered through every read page; each vein as thick as the tissue it feeds (√ of what lies beyond it)
//  "turing"    a skin of Turing spots and stripes: a Gray-Scott reaction-diffusion on a grid laid over the read pages, its feed and
//              kill tuned page by page from a hash of the page's region, drawn as the contours of the pattern
//  "tissue"    cells like a dragonfly's wing: sites scattered through the read pages, each the Voronoi cell of its site,
//              inset so the walls between read as channels, a few with a lit nucleus
// Everything is deterministic (hashes of the page coordinates), bounded (`maxPoints`, `maxNodes`, `maxGrid`, `steps`, `agents`)
// and never per frame: the overview draws it into its cached image.
const ORGANIC = {
  styles: ["venation", "turing", "tissue", "morpho", "symmetry"], style: "morpho", sliced: ["morpho", "symmetry"], fallback: "venation",
  venation: { perPage: 22, maxPoints: 5000, step: .085, influence: .7, kill: .07, maxNodes: 14000, iterations: 700, width: [.004, .03], power: .42 },
  turing: { grid: 22, maxGrid: 36000, steps: 1800, du: 1, dv: .5, modes: [[.029, .057], [.03, .0565], [.0285, .0575]], seed: .006, level: [.18, .3] },
  tissue: { perPage: 4, ghosts: 3, maxSites: 4000, reach: .9, neighbours: 16, inset: .78, nucleus: .25 },
  // D "morpho": a reaction-diffusion whose (feed, kill) glides through Pearson's map with distance from the Refuge (in pages of
  // the layer): sparse spots at home, worms, a coral labyrinth, holes, a dense splitting skin, then bubbles at the far frontier; blended smoothly
  // (smoothstep between the `zones`), nudged a little per page by `nudge`. Built in slices of at most `slice` cell updates.
  morpho: { grid: 20, maxGrid: 22000, steps: 1100, du: .5, dv: .25, nudge: .0012, noise: .006, slice: 40000,
    zones: [[0, .0367, .0649], [2.5, .0290, .0570], [5, .0545, .0620], [7.5, .0390, .0580], [10, .0620, .0610], [13, .0980, .0570]], level: [.2, .32] },
  // E "symmetry": a quasi-crystal of `n` plane waves (n-fold symmetric), its order rising with distance from the Refuge: four-fold
  // at home, five (Penrose-like), six, seven, eight-fold rosettes far out (`zones`, blended by smoothstep), `waves` crests a
  // page, gently domain-warped (`warp` pages, over a lattice of `warpCell` pages). Built in slices of `slice` grid cells.
  symmetry: { grid: 18, maxGrid: 40000, waves: 2.1, warp: .12, warpCell: 1.6, slice: 6000, zones: [[0, 4], [2.5, 5], [5, 6], [7.5, 7], [10, 8]], level: [.45, -.05] },
  palette: { vein: "#d9c48f", glow: "#7fc6c4", deep: "#a8768c", refuge: "#e6b45a" },
};
function organicDomain(list) {
  const on = new Map(); let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const c of list) { if (!c || !(Number(c.explored) > 0)) continue; const px = sane(c.px), py = sane(c.py); if (!Number.isFinite(px) || !Number.isFinite(py)) continue;
    on.set(px + "," + py, c); if (px < minX) minX = px; if (py < minY) minY = py; if (px > maxX) maxX = px; if (py > maxY) maxY = py; }
  return { on, minX, minY, maxX, maxY, n: on.size };
}
// marching squares over a grid `f` (gw × gh, cell size `cs` in page units, origin u0, v0) at `level`: segments [u1, v1, u2, v2...]
function contourSegments(f, gw, gh, u0, v0, cs, level, out, inner = null, j0 = 0, j1 = gh - 1) {
  for (let j = j0; j < Math.min(j1, gh - 1); j++) for (let i = 0; i < gw - 1; i++) {
    if (inner && !(inner[j * gw + i] && inner[j * gw + i + 1] && inner[(j + 1) * gw + i] && inner[(j + 1) * gw + i + 1])) continue;   // (inside the read ground only: no outline)
    const a = f[j * gw + i], b = f[j * gw + i + 1], c = f[(j + 1) * gw + i + 1], d = f[(j + 1) * gw + i];
    const k = (a > level ? 8 : 0) | (b > level ? 4 : 0) | (c > level ? 2 : 0) | (d > level ? 1 : 0); if (k === 0 || k === 15) continue;
    const x = u0 + i * cs, y = v0 + j * cs, t = (p, q) => (level - p) / ((q - p) || 1e-9);
    const T = [x + cs * t(a, b), y], R = [x + cs, y + cs * t(b, c)], B = [x + cs * t(d, c), y + cs], L = [x, y + cs * t(a, d)];
    const seg = (p, q) => out.push(p[0], p[1], q[0], q[1]);
    switch (k) { case 1: case 14: seg(L, B); break; case 2: case 13: seg(B, R); break; case 3: case 12: seg(L, R); break; case 4: case 11: seg(T, R); break;
      case 5: seg(L, T); seg(B, R); break; case 6: case 9: seg(T, B); break; case 7: case 8: seg(L, T); break; case 10: seg(T, R); seg(L, B); break; }
  }
  return out;
}
function organicGrid(D, G, maxGrid) {
  let g = G; const span = () => D.n * g * g; while (g > 2 && span() > maxGrid) g--;   // the budget counts the read ground's cells
  const u0 = D.minX - 1, v0 = D.minY - 1, gw = (D.maxX - D.minX + 2) * g + 1, gh = (D.maxY - D.minY + 2) * g + 1, cs = 1 / g;
  const on = (u, v) => D.on.has(Math.round(u) + "," + Math.round(v)) ? 1 : 0, mask = new Uint8Array(gw * gh);   // the read ground, its corners rounded (5 of 9 samples)
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const u = u0 + i * cs, v = v0 + j * cs; let k = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) k += on(u + a * .3, v + b * .3); if (k >= 5) mask[j * gw + i] = 1; }
  return { g, u0, v0, gw, gh, cs, mask };
}
function organicVenation(D) {
  const O = ORGANIC.venation, pts = [];
  for (const [k, c] of D.on) { const [px, py] = k.split(",").map(Number); for (let i = 0; i < O.perPage && pts.length / 2 < O.maxPoints; i++) { const h = mix(px * 977 + i, py, 701); pts.push(px - .5 + unit(h), py - .5 + unit(h >>> 11 ^ mix(i, px, 703))); } }
  // roots: the Refuge, and for each island (4-connected pages) the page nearest it
  const seen = new Set(), roots = [];
  for (const [k] of D.on) { if (seen.has(k)) continue; const stack = [k], isl = []; seen.add(k); while (stack.length) { const q = stack.pop(); isl.push(q); const [a, b] = q.split(",").map(Number); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (a + dx) + "," + (b + dy); if (D.on.has(n) && !seen.has(n)) { seen.add(n); stack.push(n); } } }
    let best = null, bd = Infinity; for (const q of isl) { const [a, b] = q.split(",").map(Number), d = Math.hypot(a, b) + (a * 1e-6 + b * 1e-9); if (d < bd) { bd = d; best = [a, b]; } } roots.push(best); }
  const NX = [], NY = [], PAR = [], alive = new Uint8Array(pts.length / 2).fill(1); let left = pts.length / 2;
  for (const [a, b] of roots) { NX.push(a); NY.push(b); PAR.push(-1); }
  const cellOf = (u, v) => Math.floor(u / O.influence) + "," + Math.floor(v / O.influence), grid = new Map(), addNode = (i) => { const k = cellOf(NX[i], NY[i]); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(i); };
  for (let i = 0; i < NX.length; i++) addNode(i);
  for (let it = 0; it < O.iterations && left > 0 && NX.length < O.maxNodes; it++) {
    const sx = new Map(), sy = new Map(), cnt = new Map(); let grew = false;
    for (let a = 0; a < alive.length; a++) { if (!alive[a]) continue; const u = pts[a * 2], v = pts[a * 2 + 1], gx = Math.floor(u / O.influence), gy = Math.floor(v / O.influence); let best = -1, bd = O.influence;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) for (const n of grid.get((gx + di) + "," + (gy + dj)) || []) { const d = Math.hypot(NX[n] - u, NY[n] - v); if (d < bd) { bd = d; best = n; } }
      if (best < 0) continue; if (bd < O.kill) { alive[a] = 0; left--; continue; }
      sx.set(best, (sx.get(best) || 0) + (u - NX[best]) / bd); sy.set(best, (sy.get(best) || 0) + (v - NY[best]) / bd); cnt.set(best, (cnt.get(best) || 0) + 1); }
    for (const [n, c] of cnt) { let dx = sx.get(n), dy = sy.get(n); const l = Math.hypot(dx, dy); if (l < 1e-9) continue; dx /= l; dy /= l; const ux = NX[n] + dx * O.step, uy = NY[n] + dy * O.step, gx = Math.floor(ux / O.influence), gy = Math.floor(uy / O.influence); let dup = false;
      for (let dj = -1; dj <= 1 && !dup; dj++) for (let di = -1; di <= 1 && !dup; di++) for (const m2 of grid.get((gx + di) + "," + (gy + dj)) || []) if (Math.hypot(NX[m2] - ux, NY[m2] - uy) < O.step * .5) { dup = true; break; }
      if (dup) continue; const i = NX.length; NX.push(ux); NY.push(uy); PAR.push(n); addNode(i); grew = true; if (NX.length >= O.maxNodes) break; }
    if (!grew) break;
  }
  const load = new Float64Array(NX.length).fill(1); for (let i = NX.length - 1; i >= 0; i--) if (PAR[i] >= 0) load[PAR[i]] += load[i];
  return { kind: "venation", NX, NY, PAR, load, roots };
}
function organicTuring(D) {
  const O = ORGANIC.turing, G = organicGrid(D, O.grid, O.maxGrid), { gw, gh, mask } = G, n = gw * gh;
  let U = new Float32Array(n).fill(1), V = new Float32Array(n), U2 = new Float32Array(n), V2 = new Float32Array(n);
  const F = new Float32Array(n), K = new Float32Array(n);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const q = j * gw + i; if (!mask[q]) continue; const u = G.u0 + i * G.cs, v = G.v0 + j * G.cs, px = Math.round(u), py = Math.round(v), h = mix(px, py, 711), t = unit(h), t2 = unit(mix(py, px, 713));
    const md = O.modes[Math.floor(t * O.modes.length) % O.modes.length]; F[q] = md[0] + (t2 - .5) * .002; K[q] = md[1]; /* each page its own mode: spots, worms, coral */ } /* the seeds: small blobs, by a hash of the grid cell */
  for (let j = 2; j < gh - 2; j++) for (let i = 2; i < gw - 2; i++) if (mask[j * gw + i] && unit(mix(i, j, 717)) < O.seed) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const q = (j + b) * gw + i + a; V[q] = .5; U[q] = .5; }
  const cellsOn = []; for (let j = 1; j < gh - 1; j++) for (let i = 1; i < gw - 1; i++) if (mask[j * gw + i]) cellsOn.push(j * gw + i);
  for (let s = 0; s < O.steps; s++) {
    for (const q of cellsOn) {
      const u = U[q], v = V[q], a = mask[q - 1] ? q - 1 : q, b = mask[q + 1] ? q + 1 : q, c = mask[q - gw] ? q - gw : q, e = mask[q + gw] ? q + gw : q;   /* no flux across the edge of the read ground */
      const d1 = mask[q - gw - 1] ? q - gw - 1 : q, d2 = mask[q - gw + 1] ? q - gw + 1 : q, d3 = mask[q + gw - 1] ? q + gw - 1 : q, d4 = mask[q + gw + 1] ? q + gw + 1 : q;   /* the nine-point Laplacian: no grain */
      const lu = (U[a] + U[b] + U[c] + U[e]) * .2 + (U[d1] + U[d2] + U[d3] + U[d4]) * .05 - u, lv = (V[a] + V[b] + V[c] + V[e]) * .2 + (V[d1] + V[d2] + V[d3] + V[d4]) * .05 - v, r = u * v * v;
      U2[q] = u + O.du * lu - r + F[q] * (1 - u); V2[q] = v + O.dv * lv + r - (F[q] + K[q]) * v; }
    let t = U; U = U2; U2 = t; t = V; V = V2; V2 = t;
  }
  const segs = []; for (const lv of O.level) segs.push(contourSegments(V, gw, gh, G.u0, G.v0, G.cs, lv, []));
  return { kind: "turing", segs };
}
function organicTissue(D) {
  // cells like a dragonfly's wing: sites scattered through the read pages (denser near the Refuge's threads: a page's sites
  // shrink with its distance), each cell the Voronoi region of its site, clipped by the bisectors with its nearest neighbours
  const O = ORGANIC.tissue, SX = [], SY = [];
  for (const [k] of D.on) { const [px, py] = k.split(",").map(Number); for (let i = 0; i < O.perPage && SX.length < O.maxSites; i++) { const h = mix(px * 613 + i, py, 731); SX.push(px - .5 + unit(h)); SY.push(py - .5 + unit(mix(h, i, 733))); } }
  const real = SX.length;   // ghosts in the unread pages round them close the edge cells, and are not drawn
  for (const [k] of D.on) { const [px, py] = k.split(",").map(Number); for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { if (D.on.has((px + i) + "," + (py + j))) continue;
    for (let g = 0; g < O.ghosts; g++) { const h = mix((px + i) * 619 + g, py + j, 737); SX.push(px + i - .5 + unit(h)); SY.push(py + j - .5 + unit(mix(h, g, 739))); } } }
  const B = O.reach, grid = new Map(), key = (u, v) => Math.floor(u / B) + "," + Math.floor(v / B);
  for (let i = 0; i < SX.length; i++) { const k = key(SX[i], SY[i]); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(i); }
  const polys = [];
  for (let i = 0; i < real; i++) {
    const u = SX[i], v = SY[i], gx = Math.floor(u / B), gy = Math.floor(v / B), near = [];
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) for (const n of grid.get((gx + di) + "," + (gy + dj)) || []) if (n !== i) near.push(n);
    near.sort((a, b) => Math.hypot(SX[a] - u, SY[a] - v) - Math.hypot(SX[b] - u, SY[b] - v) || a - b);
    let P = []; for (let k = 0; k < 8; k++) { const a = k * TAU / 8; P.push([u + Math.cos(a) * B * .5, v + Math.sin(a) * B * .5]); /* no farther than half a bucket: every neighbour that can clip it is in the 3 × 3 buckets */ }
    for (const n of near.slice(0, O.neighbours)) {   // clip by the half-plane nearer i than n
      const mx = (u + SX[n]) / 2, my = (v + SY[n]) / 2, nx = SX[n] - u, ny = SY[n] - v, side = (p) => (p[0] - mx) * nx + (p[1] - my) * ny, out = [];
      for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], sa = side(a), sb = side(b); if (sa <= 0) out.push(a); if ((sa <= 0) !== (sb <= 0)) { const t = sa / (sa - sb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } }
      P = out; if (P.length < 3) break; }
    if (P.length < 3) continue;
    // keep only cells whose site's page is read, and shrink each toward its site (the walls between become channels)
    const shrink = O.inset; polys.push(P.map(([x, y]) => [u + (x - u) * shrink, v + (y - v) * shrink]), i);
  }
  return { kind: "tissue", polys, SX, SY };
}
// The regime at a distance: smoothstep between the zones of a table [[distance, ...values]].
function zoneAt(zones, d) { if (d <= zones[0][0]) return zones[0].slice(1); for (let i = 1; i < zones.length; i++) if (d <= zones[i][0]) { const a = zones[i - 1], b = zones[i], t0 = (d - a[0]) / (b[0] - a[0]), t = t0 * t0 * (3 - 2 * t0); return a.slice(1).map((v, k) => v + (b[k + 1] - v) * t); } return zones[zones.length - 1].slice(1); }
export const muralOrganicZone = (style, d) => zoneAt(ORGANIC[style].zones, d);
// a quasi-crystal of n plane waves at p (page units), crests `waves` a page: n-fold symmetric about the Refuge
export function muralQuasi(n, u, v, waves = ORGANIC.symmetry.waves) { const k = TAU * waves; let f = 0; for (let i = 0; i < n; i++) { const a = Math.PI * i / n; f += Math.cos(k * (u * Math.cos(a) + v * Math.sin(a))); } return f / n; }
function warpNoise(u, v, cell, salt) { const x = u / cell, y = v / cell, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy), h = (a, b) => unit(mix(a, b, salt)) * 2 - 1;
  return (h(i, j) * (1 - sx) + h(i + 1, j) * sx) * (1 - sy) + (h(i, j + 1) * (1 - sx) + h(i + 1, j + 1) * sx) * sy; }
// A sliced build: step(maxUpdates, deadline) does at most `maxUpdates` units of work (cell updates; and stops early, between
// units, once performance.now() passes `deadline` if one is given) and returns whether it is done; `result` is then set.
// The grid of a sliced build, laid out at once (cheap: its size only); its mask is filled in slices (`maskRows`).
function gridLayout(D, G, maxGrid) {
  let g = G; while (g > 2 && D.n * g * g > maxGrid) g--;
  const u0 = D.minX - 1, v0 = D.minY - 1, gw = (D.maxX - D.minX + 2) * g + 1, gh = (D.maxY - D.minY + 2) * g + 1, cs = 1 / g;
  return { g, u0, v0, gw, gh, cs, mask: new Uint8Array(gw * gh) };
}
function maskRow(D, G, j) { const on = (u, v) => D.on.has(Math.round(u) + "," + Math.round(v)) ? 1 : 0, v = G.v0 + j * G.cs;
  for (let i = 0; i < G.gw; i++) { const u = G.u0 + i * G.cs; let k = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) k += on(u + a * .3, v + b * .3); if (k >= 5) G.mask[j * G.gw + i] = 1; } }
// A sliced build: phases of small units (grid rows, cell updates, contour rows); step(maxUnits, deadline) does at most
// `maxUnits` units (a row counts as its cells) and stops early, between units, once performance.now() passes `deadline`.
const SLICE_CHUNK = 1024;   // units between deadline checks (a chunk is well under a millisecond)
function slicedJob(job, phases) {
  let p = 0;
  job.step = (maxUnits = Infinity, deadline = 0) => {
    if (job.result) return true; let did = 0;
    while (p < phases.length && did < maxUnits) {
      const b = Math.min(SLICE_CHUNK, maxUnits - did), n = Math.max(1, Math.min(b, phases[p](b))); did += n; job.work += n;   // (a unit of setup counts as at most its share)
      if (phases[p].over) p++;
      if (deadline && performance.now() > deadline) break;
    }
    return !!job.result;
  };
  Object.defineProperty(job, "done", { get: () => !!job.result, enumerable: true });
  return job;
}
function contourPhases(job, getField, levels, inner, out) {
  return levels.map((lv, k) => { let j = 0; const f = (budget) => { const G = job.G, rows = Math.max(1, Math.floor(budget / G.gw)), j1 = Math.min(G.gh - 1, j + rows); contourSegments(getField(), G.gw, G.gh, G.u0, G.v0, G.cs, lv, out[k], inner ? G.mask : null, j, j1); const n = (j1 - j) * G.gw; j = j1; f.over = j >= G.gh - 1; return n || (f.over = true, 0); }; return f; });
}
function maskPhase(job, D) { let j = 0; const f = (budget) => { const G = job.G, rows = Math.max(1, Math.floor(budget / G.gw)), j1 = Math.min(G.gh, j + rows); for (; j < j1; j++) maskRow(D, G, j); f.over = j >= G.gh; return rows * G.gw; }; return f; }
function morphoJob(D) {
  const O = ORGANIC.morpho; let U, V, U2, V2, F, K, cellsOn, s = 0, idx = 0; const segs = O.level.map(() => []);
  const job = { kind: "morpho", work: 0, total: 0, result: null, G: gridLayout(D, O.grid, O.maxGrid) }, phases = [];
  phases.push(maskPhase(job, D));
  { const f = () => { const n = job.G.gw * job.G.gh; U = new Float32Array(n).fill(1); V = new Float32Array(n); U2 = new Float32Array(n).fill(1); V2 = new Float32Array(n); F = new Float32Array(n); K = new Float32Array(n); cellsOn = []; f.over = true; return Math.max(1, n >> 4); }; phases.push(f); }
  { let j = 1; const f = (budget) => { const G = job.G, { gw, gh, mask } = G, rows = Math.max(1, Math.floor(budget / gw)), j1 = Math.min(gh - 1, j + rows);   // each read cell's regime, row by row
      for (; j < j1; j++) for (let i = 1; i < gw - 1; i++) { const q = j * gw + i; if (!mask[q]) continue; cellsOn.push(q); const u = G.u0 + i * G.cs, v = G.v0 + j * G.cs, [fe, k] = zoneAt(O.zones, Math.hypot(u, v)), h = unit(mix(Math.round(u), Math.round(v), 751)) - .5; F[q] = fe + h * O.nudge; K[q] = k; }
      f.over = j >= gh - 1; return rows * gw; }; phases.push(f); }
  { let c = 0; const f = (budget) => { const { gw, gh, mask } = job.G, n = gw * gh, end = Math.min(cellsOn.length, c + Math.max(1, budget >> 3));   // seeds: small blobs, by hash
      for (; c < end; c++) { const q = cellsOn[c]; if (unit(mix(q, 7, 753)) < O.noise) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const r = q + b * gw + a; if (r >= 0 && r < n && mask[r]) { V[r] = .5; U[r] = .5; } } }
      f.over = c >= cellsOn.length; if (f.over) { job.cellsOn = cellsOn; job.total = cellsOn.length * O.steps; } return budget; }; phases.push(f); }
  { const f = (budget) => { const { gw, mask } = job.G; let did = 0;
      while (s < O.steps && did < budget) {
        const take = Math.min(cellsOn.length - idx, budget - did), end = idx + take;
        for (; idx < end; idx++) { const q = cellsOn[idx], u = U[q], v = V[q];
          const a = mask[q - 1] ? q - 1 : q, b = mask[q + 1] ? q + 1 : q, c = mask[q - gw] ? q - gw : q, e = mask[q + gw] ? q + gw : q, d1 = mask[q - gw - 1] ? q - gw - 1 : q, d2 = mask[q - gw + 1] ? q - gw + 1 : q, d3 = mask[q + gw - 1] ? q + gw - 1 : q, d4 = mask[q + gw + 1] ? q + gw + 1 : q;
          const lu = (U[a] + U[b] + U[c] + U[e]) * .2 + (U[d1] + U[d2] + U[d3] + U[d4]) * .05 - u, lv = (V[a] + V[b] + V[c] + V[e]) * .2 + (V[d1] + V[d2] + V[d3] + V[d4]) * .05 - v, r = u * v * v;
          U2[q] = u + O.du * lu - r + F[q] * (1 - u); V2[q] = v + O.dv * lv + r - (F[q] + K[q]) * v; }
        did += take; if (idx >= cellsOn.length) { idx = 0; s++; let t = U; U = U2; U2 = t; t = V; V = V2; V2 = t; }
        if (!cellsOn.length) s = O.steps;
      }
      f.over = s >= O.steps; return did || (f.over = true, 0); }; phases.push(f); }
  phases.push(...contourPhases(job, () => V, O.level, true, segs));
  { const f = () => { job.field = V; job.result = { kind: "morpho", segs }; f.over = true; return 1; }; phases.push(f); }
  return slicedJob(job, phases);
}
function symmetryJob(D) {
  const O = ORGANIC.symmetry, segs = O.level.map(() => []); let fld = null, q = 0;
  const job = { kind: "symmetry", work: 0, total: 0, result: null, G: gridLayout(D, O.grid, O.maxGrid) }, phases = [maskPhase(job, D)];
  { const f = (budget) => { const G = job.G, { gw, gh, mask } = G; if (!fld) { fld = new Float32Array(gw * gh).fill(-2); job.total = gw * gh; } const end = Math.min(gw * gh, q + budget), n0 = q;
      for (; q < end; q++) { if (!mask[q]) continue; const i = q % gw, j = (q - i) / gw, u = G.u0 + i * G.cs, v = G.v0 + j * G.cs, d = Math.hypot(u, v);
        const wu = u + O.warp * warpNoise(u, v, O.warpCell, 761), wv = v + O.warp * warpNoise(u, v, O.warpCell, 763), nz = zoneAt(O.zones, d)[0], m0 = Math.floor(nz), t = nz - m0;
        fld[q] = t < 1e-6 ? muralQuasi(m0, wu, wv) : muralQuasi(m0, wu, wv) * (1 - t) + muralQuasi(m0 + 1, wu, wv) * t; }
      f.over = q >= gw * gh; return q - n0 || (f.over = true, 0); }; phases.push(f); }
  phases.push(...contourPhases(job, () => fld, O.level, true, segs));
  { const f = () => { job.field = fld; job.result = { kind: "symmetry", segs }; f.over = true; return 1; }; phases.push(f); }
  return slicedJob(job, phases);
}
const ORGANIC_SLOTS = new Map();   // style -> { ref, sig, out | job }: one per style, so the fallback never evicts the build
const organicSig = (list, st) => { let sig = st + ":" + list.length; for (const c of list) if (c && Number(c.explored) > 0) sig += "," + c.px + ":" + c.py; return sig; };
// The build of a sliced style for a set of cells (made once per page set; advance it with job.step).
export function muralOrganicJob(cells, style = ORGANIC.style) {
  const list = Array.isArray(cells) ? cells : [], st = ORGANIC.sliced.includes(style) ? style : ORGANIC.sliced[0], sig = organicSig(list, st);
  let e = ORGANIC_SLOTS.get(st); if (e && e.sig === sig) return e.job;
  const D = organicDomain(list), job = D.n ? (st === "symmetry" ? symmetryJob(D) : morphoJob(D)) : { kind: st, done: true, work: 0, total: 0, result: { kind: st, empty: true }, step: () => true };
  ORGANIC_SLOTS.set(st, { sig, job }); return job;
}
// The organic pattern for a set of cells (cached per style by a signature of the pages): a sliced style is finished here at once.
export function muralOrganicGrowth(cells, style = ORGANIC.style) {
  const list = Array.isArray(cells) ? cells : [], st = ORGANIC.styles.includes(style) ? style : ORGANIC.style;
  if (ORGANIC.sliced.includes(st)) { const job = muralOrganicJob(list, st); job.step(); return job.result; }
  const sig = organicSig(list, st), e = ORGANIC_SLOTS.get(st); if (e && e.sig === sig) return e.out;
  const D = organicDomain(list); let out = { kind: st, empty: true };
  if (D.n) out = st === "turing" ? organicTuring(D) : st === "tissue" ? organicTissue(D) : organicVenation(D);
  ORGANIC_SLOTS.set(st, { sig, out }); return out;
}
export const MURAL_ORGANIC = ORGANIC;
function drawAtlasOrganic(ctx, x, y, w, h, cells, opts) {
  const s = Number(opts.cell) > 0 ? Number(opts.cell) : 32, ccx = Number(opts.cx) || 0, ccy = Number(opts.cy) || 0, P = MURAL.palette, C = ORGANIC.palette;
  const X = (u) => x + w / 2 + (u - ccx) * s, Y = (v) => y + h / 2 + (v - ccy) * s, lw = (k) => Math.max(MURAL.strokes.minPx, k * s);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  if (opts.background !== false && opts.layer !== "motion") { ctx.fillStyle = P.ground; ctx.fillRect(x, y, w, h); }
  if (opts.layer === "motion") { ctx.restore(); return 0; }
  const list = Array.isArray(cells) ? cells : [], want = ORGANIC.styles.includes(opts.organicStyle) ? opts.organicStyle : ORGANIC.style;
  // a sliced style still building (opts.sliced: the Atlas advances it a few ms a frame) shows the venation meanwhile
  const pending = opts.sliced && ORGANIC.sliced.includes(want) && !muralOrganicJob(list, want).done, G = muralOrganicGrowth(list, pending ? ORGANIC.fallback : want); let n = 0;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  if (G.kind === "venation" && !G.empty) {
    const O = ORGANIC.venation, max = Math.max(...G.roots.map(() => 1), ...G.load), classes = 6;
    for (let k = 0; k < classes; k++) { ctx.beginPath(); let any = false;
      for (let i = 0; i < G.NX.length; i++) { const p = G.PAR[i]; if (p < 0) continue; const t = Math.pow(G.load[i] / max, O.power), c = Math.min(classes - 1, Math.floor(t * classes)); if (c !== k) continue; any = true; ctx.moveTo(X(G.NX[p]), Y(G.NY[p])); ctx.lineTo(X(G.NX[i]), Y(G.NY[i])); }
      if (!any) continue; ctx.strokeStyle = k >= classes - 2 ? C.vein : k >= 2 ? C.vein : C.glow; ctx.globalAlpha = .55 + .45 * k / (classes - 1); ctx.lineWidth = lw(O.width[0] + (O.width[1] - O.width[0]) * (k / (classes - 1)) ** 1.5); ctx.stroke(); n++; }
    ctx.globalAlpha = 1;
  } else if (G.kind === "tissue" && !G.empty) {
    const O = ORGANIC.tissue; ctx.beginPath();
    for (let k = 0; k < G.polys.length; k += 2) { const P = G.polys[k]; ctx.moveTo(X(P[0][0]), Y(P[0][1])); for (let i = 1; i < P.length; i++) ctx.lineTo(X(P[i][0]), Y(P[i][1])); ctx.closePath(); }
    ctx.strokeStyle = C.vein; ctx.lineWidth = lw(.01); ctx.stroke(); n++;
    ctx.beginPath(); for (let k = 0; k < G.polys.length; k += 2) { const i = G.polys[k + 1]; if (unit(mix(i, 3, 741)) > O.nucleus) continue; const r = Math.max(.6, s * .018); ctx.moveTo(X(G.SX[i]) + r, Y(G.SY[i])); ctx.arc(X(G.SX[i]), Y(G.SY[i]), r, 0, TAU); }
    ctx.fillStyle = C.glow; ctx.globalAlpha = .8; ctx.fill(); ctx.globalAlpha = 1; n++;
  } else if ((G.kind === "morpho" || G.kind === "symmetry") && !G.empty) {
    G.segs.forEach((seg, k) => { if (!seg.length) return; ctx.beginPath(); for (let i = 0; i < seg.length; i += 4) { ctx.moveTo(X(seg[i]), Y(seg[i + 1])); ctx.lineTo(X(seg[i + 2]), Y(seg[i + 3])); }
      ctx.strokeStyle = k ? (G.kind === "morpho" ? C.deep : C.glow) : C.vein; ctx.globalAlpha = k ? .75 : 1; ctx.lineWidth = lw(k ? .007 : .011); ctx.stroke(); n++; });
    ctx.globalAlpha = 1;
  } else if (!G.empty) {
    G.segs.forEach((seg, k) => { if (!seg.length) return; ctx.beginPath(); for (let i = 0; i < seg.length; i += 4) { ctx.moveTo(X(seg[i]), Y(seg[i + 1])); ctx.lineTo(X(seg[i + 2]), Y(seg[i + 3])); }
      ctx.strokeStyle = k ? C.vein : (G.kind === "turing" ? C.glow : C.deep); ctx.globalAlpha = k ? 1 : .7; ctx.lineWidth = lw(k ? .012 : .008); ctx.stroke(); n++; });
    ctx.globalAlpha = 1;
  }
  // the Ember Refuge: always marked, a small lit lantern-ring at its heart
  if (list.some((c) => c && Number(c.explored) > 0 && !sane(c.px) && !sane(c.py))) { const rx = X(0), ry = Y(0), r = Math.max(4, s * .09);
    ctx.fillStyle = P.ground; ctx.beginPath(); ctx.arc(rx, ry, r * 1.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = C.refuge; ctx.lineWidth = Math.max(1.2, r * .22); ctx.beginPath(); ctx.arc(rx, ry, r, 0, TAU); ctx.moveTo(rx + r * .45, ry); ctx.arc(rx, ry, r * .45, 0, TAU); ctx.stroke();
    ctx.fillStyle = C.refuge; ctx.beginPath(); ctx.arc(rx, ry, r * .18, 0, TAU); ctx.fill(); n++; }
  ctx.restore(); return n;
}
