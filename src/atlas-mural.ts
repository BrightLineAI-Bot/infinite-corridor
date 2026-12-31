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
//    of pages, each centred on a diamond where an aperture opens), drawn only within the read ground: knocked-out bands in
//    colour, fine continuous lines in the tattoo. In one page an arc is ornament; across many they are one vast body,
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
  lw: { motif: .022, thin: .009, frame: .032, ring: .009, deep: .009, sphere: .014, inkSphere: .006, path: .014, tattooPath: .022, cellInk: .009, min: .75, max: 9 },
  // the paths' weight: a path's flow is the pages that feed it; its class is floor(log2(flow) / `per`), up to `classes` - 1,
  // and its width the path width × (1 + `grow` × class)
  flow: { per: 1.4, classes: 6, steps: ["fine", "regular", "regular", "bold", "bold", "heavy"], tattooSteps: ["regular", "regular", "bold", "bold", "heavy", "heavy"] },
  // the tattoo's edge, a slime mould (muralMoldGrowth): from roots on each island's outer edges it grows by space colonisation
  // toward attraction points scattered `spacing` cells apart (hashed jitter) in an envelope round the island: `reach` cells
  // across its main axis, out to `reach` + `along` × (σ1 − σ2) along it (σ: the cells' spread on the axis and across it, by
  // principal components), never past `maxReach`; roots on about `rootShare` of the island's outer edges (at least one). Each step is `step` cells, turned by up to `turn` radians; a node takes
  // attractors within `influence` and eats those within `kill`. Tubes are `wMin` + `wGrow` × √(the growth they feed) cells
  // across, up to `wMax`, in `classes` widths, drawn hollow: an outline of `wall` weight round the union of all the tubes
  // (rounded ends and junctions); up to `loops` fused loops an island, between tips `fuseMin`..`fuse` cells apart.
  // Caps: `maxAttract` attractors an island, `maxIter` rounds, `maxSegments` segments in all.
  mold: { spacing: .44, reach: 1.9, along: .55, maxReach: 6, step: .18, turn: .18, influence: 1.4, kill: .32, wMin: .06, wGrow: .014, wMax: .17,
    classes: 9, loops: 8, fuse: .5, fuseMin: .32, maxAttract: 1200, maxIter: 70, maxSegments: 1300, maxRoots: 600, rootShare: .14, wall: "fine" },
  hardBorder: "bold",   // the tattoo's rigid outline round the area of clarity, one of the strokes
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
    "beast:mire": "roots", "beast:dunes": "enso", "beast:water": "wave", "beast:canyon": "stair", "beast:glass": "trio", "beast:dungeon": "door",
    "beast:firelands": "moth", "beast:forest": "seed", "beast:keeps": "bell", "beast:peaks": "star", "beast:lumen": "eye", "beast:ink": "shell",
  }),
  // a region's quiet pane tint (cell.region: a Reading, a far realm or domain, a biome): a known key's own, else one by hash
  regionTints: Object.freeze({
    colours: ["#1d2830", "#262619", "#1e2234", "#2a2128", "#1a2d2a", "#2b2a1d", "#222430", "#2e2224"],
    keys: Object.freeze({ longCampaign: 1, riverThatRemembers: 0, transparentEye: 4, yellowCity: 5, pathAlone: 6, threeBrothers: 3, bookOfImages: 7, underTheFloor: 2, secondCampaign: 5, dreamlands: 2,
      ink: 2, monsterFolk: 3, giantFolk: 1, giants: 7, sea: 0, deep: 6 }),
  }),
  here: { threads: 8, reach: .46, ring: .2 }, // the explorer's node: threads converging on the page they stand in
  // level of detail by cell size in px
  lod: { motif: 12, lowMotif: 24, deep: 14, seed: 4, iris: 40, node: 8 },
  alphas: [.38, .62, .85, 1],          // partly explored landmarks, by band; ink draws them thinner instead, in the strokes below
  inkSteps: Object.freeze({ ring: ["hair", "hair", "fine", "fine"], motif: ["fine", "regular", "regular", "bold"], tattooMotif: ["fine", "fine", "regular", "regular"] }),
  // the deep order (roots reaching out of the frame): how much shows, by the count of explored pages (none at `none`, all at `full`)
  deep: { none: 3, full: 140, rootReach: .5 },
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
    if (m === 0) { M(-.4, -.68); L(.4, -.68); L(-.4, .68); L(.4, .68); Z(); M(-.52, -.78); L(.52, -.78); M(-.52, .78); L(.52, .78); }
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
  stair(m) { if (m === 0) { M(-.7, .62); L(-.7, .32); L(-.35, .32); L(-.35, .02); L(0, .02); L(0, -.28); L(.35, -.28); L(.35, -.58); L(.7, -.58); M(-.7, .62); L(.7, .62); L(.7, -.58); } },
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
function blockSphere(bx, by) { const S = MURAL.spheres, h = mix(bx, by, 91), h2 = mix(by, bx, 92); SX = Math.floor((bx + .15 + .7 * unit(h)) * S.block) + .5; SY = Math.floor((by + .15 + .7 * unit(h2)) * S.block) + .5; SR = S.rMin + (S.rMax - S.rMin) * unit((h ^ h2) >>> 0); }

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
// Where the orderly read ground ends, growth: nothingness outside, the mould at the edge, clarity within. Pure and
// deterministic: the same explored pages give the same mould, whatever the view. Returns { segs: Float32Array of
// [x1, y1, cx, cy, x2, y2, width] in page units, each a quadratic curve (smooth through the nodes), count }. Cached on the last cells seen (the caller redraws only when they change).
let MOLD_CACHE = { ref: null, sig: -1, out: { segs: new Float32Array(0), count: 0 } };
export function muralMoldGrowth(cells) {
  const list = Array.isArray(cells) ? cells : [];
  let sig = list.length >>> 0;
  for (const c of list) if (c && Number(c.explored) > 0) sig = (Math.imul(sig ^ (mix(sane(c.px) | 0, sane(c.py) | 0, 3)), 0x01000193) >>> 0);
  if (MOLD_CACHE.ref === list && MOLD_CACHE.sig === sig) return MOLD_CACHE.out;
  const M = MURAL.mold, on = new Set(), pts = [];
  for (const c of list) { if (!c || !(Number(c.explored) > 0)) continue; const px = sane(c.px), py = sane(c.py); if (!Number.isFinite(px) || !Number.isFinite(py) || Math.abs(px) > 1e9 || Math.abs(py) > 1e9) continue; const k = px + "," + py; if (!on.has(k)) { on.add(k); pts.push(px, py); } }
  const has = (i, j) => on.has(i + "," + j);
  // the islands (four-connected), nearest the Refuge first
  const seen = new Set(), islands = [];
  for (let i = 0; i < pts.length; i += 2) {
    const k0 = pts[i] + "," + pts[i + 1]; if (seen.has(k0)) continue; seen.add(k0); const isl = [pts[i], pts[i + 1]];
    for (let q = 0; q < isl.length; q += 2) for (let j = 0; j < 8; j += 2) { const nx = isl[q] + DX[j], ny = isl[q + 1] + DY[j], k = nx + "," + ny; if (on.has(k) && !seen.has(k)) { seen.add(k); isl.push(nx, ny); } }
    let near = Infinity; for (let q = 0; q < isl.length; q += 2) near = Math.min(near, Math.hypot(isl[q], isl[q + 1])); islands.push({ cells: isl, near });
  }
  islands.sort((a, b) => a.near - b.near || a.cells[0] - b.cells[0] || a.cells[1] - b.cells[1]);
  const out = []; let total = 0;
  // distance from a point to the read ground's edge (about: to the nearest read page's centre, less half a page)
  let NX = 0, NY = 0;   // the nearest read page found by edge()
  const edge = (X, Y, rmax) => { const i0 = Math.round(X), j0 = Math.round(Y); let best = Infinity;
    for (let r = 0; r <= rmax; r++) { for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) { if (Math.max(Math.abs(di), Math.abs(dj)) !== r || !has(i0 + di, j0 + dj)) continue; const d = Math.hypot(X - i0 - di, Y - j0 - dj); if (d < best) { best = d; NX = i0 + di; NY = j0 + dj; } } if (best <= r - .71) break; }
    return best - .5; };
  for (const isl of islands) {
    if (total >= M.maxSegments) break;
    const C = isl.cells, n = C.length / 2, budget = Math.min(M.maxSegments - total, Math.max(60, Math.round(M.maxSegments * n / (pts.length / 2))));
    // the island's axes, by principal components
    let mx = 0, my = 0; for (let q = 0; q < C.length; q += 2) { mx += C[q]; my += C[q + 1]; } mx /= n; my /= n;
    let sxx = 0, syy = 0, sxy = 0; for (let q = 0; q < C.length; q += 2) { const dx = C[q] - mx, dy = C[q + 1] - my; sxx += dx * dx; syy += dy * dy; sxy += dx * dy; } sxx /= n; syy /= n; sxy /= n;
    const th = .5 * Math.atan2(2 * sxy, sxx - syy), tr = sxx + syy, det = Math.sqrt(Math.max(0, (sxx - syy) * (sxx - syy) / 4 + sxy * sxy));
    const s1 = Math.sqrt(Math.max(0, tr / 2 + det)), s2 = Math.sqrt(Math.max(0, tr / 2 - det)), ax = Math.cos(th), ay = Math.sin(th);
    const r2 = M.reach, r1 = Math.min(M.maxReach, M.reach + M.along * (s1 - s2)), rmax = Math.ceil(r1) + 2;
    // how far it may reach here: long where it heads out along the axis (from its nearest read page), short across it
    const reachAt = (X, Y) => { const dx = X - NX, dy = Y - NY, d = Math.hypot(dx, dy) || 1, c = (dx * ax + dy * ay) / d; return r2 + (r1 - r2) * Math.pow(Math.abs(c), 3); };
    // attraction points in the envelope, on a jittered lattice (coarser if the island is big)
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity; for (let q = 0; q < C.length; q += 2) { minX = Math.min(minX, C[q]); maxX = Math.max(maxX, C[q]); minY = Math.min(minY, C[q + 1]); maxY = Math.max(maxY, C[q + 1]); }
    minX -= r1 + 1; maxX += r1 + 1; minY -= r1 + 1; maxY += r1 + 1;
    let g = M.spacing; const ring = Math.max(1, (maxX - minX) * (maxY - minY) - n); if (ring / (g * g) > M.maxAttract * 2.5) g = Math.sqrt(ring / (M.maxAttract * 2.5));
    const atx = [], aty = [];
    for (let j = 0, gy = minY; gy <= maxY && atx.length < M.maxAttract; j++, gy = minY + j * g) for (let i = 0, gx = minX; gx <= maxX && atx.length < M.maxAttract; i++, gx = minX + i * g) {
      const h = mix(Math.floor(gx * 64), Math.floor(gy * 64), 131), X = gx + (unit(h) - .5) * g * .9, Y = gy + (unit(h >>> 7) - .5) * g * .9;
      if (has(Math.round(X), Math.round(Y))) continue; const e = edge(X, Y, rmax), lim = reachAt(X, Y); if (e < .12 || e > lim) continue;
      // fewer out at the far reach: the front thins into capillaries
      if (unit(h >>> 3) > 1 - .4 * (e / Math.max(.01, lim))) continue;
      atx.push(X); aty.push(Y);
    }
    if (!atx.length) continue;
    // roots: the outer edges of the island
    const nX = [], nY = [], par = [];
    for (let q = 0; q < C.length && nX.length < M.maxRoots; q += 2) for (let j = 0; j < 8; j += 2) { if (has(C[q] + DX[j], C[q + 1] + DY[j])) continue; if (unit(mix(C[q] * 4 + j, C[q + 1], 141)) >= M.rootShare && n > 2) continue; nX.push(C[q] + DX[j] * .52); nY.push(C[q + 1] + DY[j] * .52); par.push(-1); }
    if (!nX.length) { nX.push(C[0] + .52); nY.push(C[1]); par.push(-1); }
    const roots = nX.length;
    // space colonisation, on a grid of nodes `influence` wide
    const cellOf = (X, Y) => Math.floor(X / M.influence) + "," + Math.floor(Y / M.influence), grid = new Map();
    const addNode = (i) => { const k = cellOf(nX[i], nY[i]); let a = grid.get(k); if (!a) grid.set(k, (a = [])); a.push(i); };
    for (let i = 0; i < nX.length; i++) addNode(i);
    const alive = new Uint8Array(atx.length).fill(1), sumX = new Map(), sumY = new Map(); let segs = 0;
    for (let it = 0; it < M.maxIter && segs < budget; it++) {
      sumX.clear(); sumY.clear(); let anyLive = false;
      for (let a = 0; a < atx.length; a++) {
        if (!alive[a]) continue; anyLive = true; const gx = Math.floor(atx[a] / M.influence), gy = Math.floor(aty[a] / M.influence); let best = -1, bd = M.influence;
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { const arr = grid.get((gx + di) + "," + (gy + dj)); if (!arr) continue; for (const ni of arr) { const d = Math.hypot(atx[a] - nX[ni], aty[a] - nY[ni]); if (d < bd) { bd = d; best = ni; } } }
        if (best < 0) continue; if (bd < M.kill) { alive[a] = 0; continue; }
        sumX.set(best, (sumX.get(best) || 0) + (atx[a] - nX[best]) / bd); sumY.set(best, (sumY.get(best) || 0) + (aty[a] - nY[best]) / bd);
      }
      if (!anyLive || !sumX.size) break;
      const grow = [...sumX.keys()].sort((p, q) => p - q);
      for (const ni of grow) {
        if (segs >= budget) break;
        let dx = sumX.get(ni), dy = sumY.get(ni); const l = Math.hypot(dx, dy); if (l < 1e-6) continue; dx /= l; dy /= l;
        const h = mix(ni * 7 + it, Math.floor(nX[ni] * 97), 151), t = (unit(h) - .5) * 2 * M.turn, c = Math.cos(t), sn = Math.sin(t), ux = dx * c - dy * sn, uy = dx * sn + dy * c;
        const X = nX[ni] + ux * M.step, Y = nY[ni] + uy * M.step; if (has(Math.round(X), Math.round(Y)) || has(Math.round((X + nX[ni]) / 2), Math.round((Y + nY[ni]) / 2))) continue;   // never into the read ground, nor across a corner of it
        nX.push(X); nY.push(Y); par.push(ni); addNode(nX.length - 1); segs++;
      }
    }
    // the flow each tube carries: every node it feeds
    const size = new Float32Array(nX.length), kids = new Uint16Array(nX.length);
    for (let i = nX.length - 1; i >= roots; i--) { size[i] += 1; size[par[i]] += size[i]; kids[par[i]]++; }
    for (let i = roots; i < nX.length; i++) {   // a curve from the middle of the parent's tube, through the parent, to the middle of this one
      if (total >= M.maxSegments - 1) break;
      const p = par[i], g2 = par[p], w = Math.min(M.wMax, M.wMin + M.wGrow * Math.sqrt(size[i])), ex = (nX[p] + nX[i]) / 2, ey = (nY[p] + nY[i]) / 2;
      if (g2 < 0) out.push(nX[p], nY[p], (nX[p] + ex) / 2, (nY[p] + ey) / 2, ex, ey, w); else out.push((nX[g2] + nX[p]) / 2, (nY[g2] + nY[p]) / 2, nX[p], nY[p], ex, ey, w);
      if (!kids[i]) { out.push(ex, ey, (ex + nX[i]) / 2, (ey + nY[i]) / 2, nX[i], nY[i], w); total++; }   // and on to the tip
      total++;
    }
    // a few fused loops: a tip joined to a nearby node of another branch (not one of its own last few forebears or theirs)
    const anc = (a, b) => { for (let k = 0, q = a; k < 5 && q >= 0; k++, q = par[q]) if (q === b) return true; return false; }, near3 = (a, b) => anc(a, b) || anc(b, a) || (par[a] >= 0 && anc(b, par[par[a]] ?? -1));
    let loops = 0;
    for (let i = roots; i < nX.length && loops < M.loops && total < M.maxSegments; i++) {
      if (kids[i]) continue; const k = cellOf(nX[i], nY[i]), arr = grid.get(k); if (!arr) continue;
      for (const j of arr) { if (j === i || j === par[i] || par[j] === i || par[j] === par[i] || (par[i] >= 0 && par[par[i]] === j)) continue; const d = Math.hypot(nX[i] - nX[j], nY[i] - nY[j]); if (d < M.fuse && d > M.fuseMin && !near3(i, j) && !has(Math.round((nX[i] + nX[j]) / 2), Math.round((nY[i] + nY[j]) / 2)) && (mix(i, j, 171) & 3) === 0) { out.push(nX[i], nY[i], (nX[i] + nX[j]) / 2, (nY[i] + nY[j]) / 2, nX[j], nY[j], M.wMin); total++; loops++; break; } }
    }
  }
  const res = { segs: Float32Array.from(out), count: out.length / 7 };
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
    else {   // ink: ground not yet read is only a point, so read cells are the only outlines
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
      // the roots of the deep order reach out of the frame into ground not yet read
      if (s >= MURAL.lod.deep && q > 0 && reveal > 0) {
        ctx.strokeStyle = ink ? LINE : P.deep; ctx.lineWidth = strokeW("fine"); ctx.globalAlpha = ink ? 1 : .8; ctx.beginPath();
        for (const c of vis) for (let j = 1; j < 8; j += 2) {
          if (!outerSide(c.px, c.py, j) || unit(mix(c.px + j * 7, c.py, 53)) >= reveal * MURAL.deep.rootReach) continue;
          const ux = DX[j] * R2, uy = DY[j] * R2, bx = -uy, by = ux, x0 = c.sx + ux * apo, y0 = c.sy + uy * apo, len = s * (.2 + .18 * unit(mix(c.px, c.py, 54 + j))), f = (mix(c.px, c.py, 55 + j) & 1) ? 1 : -1;
          ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + ux * len * .5 + bx * len * .3 * f, y0 + uy * len * .5 + by * len * .3 * f, x0 + ux * len, y0 + uy * len);
          ctx.moveTo(x0 + ux * len * .45 + bx * len * .12 * f, y0 + uy * len * .45 + by * len * .12 * f); ctx.quadraticCurveTo(x0 + ux * len * .6 - bx * len * .25 * f, y0 + uy * len * .6 - by * len * .25 * f, x0 + ux * len * .72 - bx * len * .32 * f, y0 + uy * len * .72 - by * len * .32 * f);
        }
        ctx.stroke(); ctx.globalAlpha = 1;
      }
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
    if (tattoo) hardBorder();
    else { ctx.lineWidth = strokeW("bold"); ctx.beginPath(); for (const c of vis) for (let j = 0; j < 8; j++) if (outerSide(c.px, c.py, j)) side(c.sx, c.sy, apo, j); ctx.stroke(); }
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
    // the quiet nodes: a twig's open tip, a junction's point, a part-read page's ring part drawn, a hop lit
    if (s >= MURAL.lod.node) {
      const rTip = apo * .09, rDot = Math.max(.8, apo * .065), rRead = apo * .17;
      ctx.strokeStyle = LINE; ctx.lineWidth = strokeW("fine"); ctx.globalAlpha = ink ? 1 : .85; ctx.fillStyle = ink ? GROUND : P.lit;
      ctx.beginPath(); for (const c of vis) if (!c.mark && c.kids === 0 && !c.hop) { ctx.moveTo(c.sx + rTip, c.sy); ctx.arc(c.sx, c.sy, rTip, 0, TAU); } ctx.fill(); ctx.stroke();
      ctx.beginPath(); for (const c of vis) if (!c.mark && c.e < 1) { const a0 = Math.atan2(c.py, c.px); ctx.moveTo(c.sx + Math.cos(a0) * rRead, c.sy + Math.sin(a0) * rRead); ctx.arc(c.sx, c.sy, rRead, a0, a0 + Math.max(.3, c.e * TAU)); } ctx.lineWidth = strokeW("fine"); ctx.stroke();
      ctx.fillStyle = LINE; ctx.beginPath(); for (const c of vis) if (!c.mark && c.kids >= 2) { ctx.moveTo(c.sx + rDot, c.sy); ctx.arc(c.sx, c.sy, rDot, 0, TAU); } ctx.fill();
      ctx.globalAlpha = 1;
      // a hop's node is lit: a ring with a bright point, a beacon not yet walked to
      ctx.beginPath(); let hops = false; for (const c of vis) if (c.hop && !c.mark) { hops = true; ctx.moveTo(c.sx + apo * .2, c.sy); ctx.arc(c.sx, c.sy, apo * .2, 0, TAU); ctx.moveTo(c.sx + apo * .3, c.sy); ctx.arc(c.sx, c.sy, apo * .3, 0, TAU); }
      if (hops) { ctx.strokeStyle = ink ? LINE : P.gold; ctx.lineWidth = strokeW("regular"); ctx.stroke(); ctx.fillStyle = ink ? LINE : P.gold; ctx.beginPath(); for (const c of vis) if (c.hop && !c.mark) { const r = Math.max(.8, apo * .08); ctx.moveTo(c.sx + r, c.sy); ctx.arc(c.sx, c.sy, r, 0, TAU); } ctx.fill(); }
    }
    // the landmarks: a thin ring and the emblem, sitting in the cell (the tattoo: the emblem alone, small and thin); a world
    // beast's home carries the Atlas's hollow triangle in the cell's upper corner
    if (showMotifs) {
      if (!tattoo) {
        ctx.strokeStyle = LINE;
        for (let b = 0; b < 4; b++) {
          let any = false; ctx.beginPath();
          for (const c of vis) { if (!c.mark || band(c.e) !== b || (!c.px && !c.py)) continue; any = true; const a0 = Math.atan2(c.py, c.px), sweep = c.e >= 1 ? TAU : Math.max(.15, c.e * TAU);
            ctx.moveTo(c.sx + Math.cos(a0) * ringR, c.sy + Math.sin(a0) * ringR); ctx.arc(c.sx, c.sy, ringR, a0, a0 + sweep); }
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

    // The tattoo's edge: the slime mould round each island of read ground (muralMoldGrowth, cached on the cells), drawn in its
    // stroke weights, thickest at the roots; only the segments in view.
    function mold() {
      if (s < MURAL.lod.node) return; const G = muralMoldGrowth(list), M = MURAL.mold, seg = G.segs; if (!G.count) return;
      const vx0 = ccx - hw / s - 1, vx1 = ccx + hw / s + 1, vy0 = ccy - hh / s - 1, vy1 = ccy + hh / s + 1, wall = strokeW(M.wall);
      // hollow: every tube stroked at its width plus the wall in ink, then all of them at their width less the wall in the
      // ground's colour, so only the outline of the whole network is left, merged at every junction (rounded caps and joins)
      for (let pass = 0; pass < 2; pass++) {
        ctx.strokeStyle = pass ? GROUND : LINE;
        for (let k = M.classes - 1; k >= 0; k--) {
          let any = false; ctx.beginPath();
          for (let i = 0; i < G.count; i++) {
            const o = i * 7, wdt = seg[o + 6], cls = Math.min(M.classes - 1, Math.floor((wdt - M.wMin) / (M.wMax - M.wMin + 1e-9) * M.classes)); if (cls !== k) continue;
            const ax = seg[o], ay = seg[o + 1], qx = seg[o + 2], qy = seg[o + 3], bx = seg[o + 4], by = seg[o + 5];
            if (Math.max(ax, bx) < vx0 || Math.min(ax, bx) > vx1 || Math.max(ay, by) < vy0 || Math.min(ay, by) > vy1) continue;
            any = true; ctx.moveTo(x + hw + (ax - ccx) * s, y + hh + (ay - ccy) * s); ctx.quadraticCurveTo(x + hw + (qx - ccx) * s, y + hh + (qy - ccy) * s, x + hw + (bx - ccx) * s, y + hh + (by - ccy) * s);
          }
          if (!any) continue; const tube = s * (M.wMin + (k + .5) / M.classes * (M.wMax - M.wMin));
          ctx.lineWidth = pass ? Math.max(.5, tube - wall) : tube + wall; ctx.stroke();
        }
      }
    }

    // The tattoo's hard border round the area of clarity: the exact outline of the read ground as whole-cell octagons (half
    // a cell each way) and the diamonds between them. A straight side is drawn where its neighbour is unread. At each diamond:
    // two read pages side by side (or one above the other) carry the edge straight on across it (their sides are collinear
    // through its centre); three read bevel it along its edge toward the unread one; one read (or two across) leave their own
    // corner sides. Bold, on the vector rules; it closes exactly.
    function hardBorder() {
      const H = s / 2; ctx.strokeStyle = LINE; ctx.lineWidth = strokeW(MURAL.hardBorder); ctx.beginPath(); let any = false;
      for (const c of vis) {
        for (let j = 0; j < 8; j += 2) if (!isOn(c.px + DX[j], c.py + DY[j])) { side(c.sx, c.sy, H, j); any = true; }   // straight sides
        for (let corner = 0; corner < 4; corner++) {   // each diamond once, by its first read page in reading order
          const i0 = c.px - (corner & 1 ? 0 : 1), j0 = c.py - (corner & 2 ? 0 : 1); let first = null, n = 0;
          for (let k = 0; k < 4; k++) { const o = KEYS.get(key(i0 + (k & 1), j0 + (k >> 1))); if (o) { n++; if (!first) first = o; } }
          if (first !== c) continue;
          const dx = c.sx + (i0 + .5 - c.px) * s, dy = c.sy + (j0 + .5 - c.py) * s, hd = s * Math.tan(Math.PI / 8) * R2;   // the diamond's centre and half-diagonal
          const rd = [isOn(i0, j0), isOn(i0 + 1, j0), isOn(i0, j0 + 1), isOn(i0 + 1, j0 + 1)];
          if (n === 2 && rd[0] === rd[1]) { ctx.moveTo(dx - hd, dy); ctx.lineTo(dx + hd, dy); any = true; continue; }   // two side by side, above or below: straight on across
          if (n === 2 && rd[0] === rd[2]) { ctx.moveTo(dx, dy - hd); ctx.lineTo(dx, dy + hd); any = true; continue; }   // two one above the other: straight down across
          const inside = n >= 3;   // three read: the border bevels along the edge toward the unread one; one (or two across): their own corners
          for (let k = 0; k < 4; k++) {
            if (inside === rd[k]) continue; const px = i0 + (k & 1), py = j0 + (k >> 1), sj = k === 0 ? 1 : k === 1 ? 3 : k === 2 ? 7 : 5;
            side(c.sx + (px - c.px) * s, c.sy + (py - c.py) * s, H, sj); any = true;
          }
        }
      }
      if (any) ctx.stroke();
    }

    // The presence: great circles in page space, whole, clipped to the read ground. In colour a knocked-out band (one path,
    // stroked wide in its colour and then a little less wide in the ground's); in the tattoo a fine line. Each sphere's heart
    // is a diamond, and an aperture opens there once the ground round it is read.
    function presence() {
      const S = MURAL.spheres; if (!(s >= MURAL.lod.deep * .6) || !vis.length) return;
      ctx.save(); ctx.beginPath();
      const sideLen = 2 * apo * Math.tan(Math.PI / 8), inner = tattoo ? s / 2 + .5 : apo * (1 - MURAL.frame);
      for (const c of vis) {
        octPath(c.sx, c.sy, inner);
        if (isOn(c.px + 1, c.py)) ctx.rect(c.sx + inner - 1, c.sy - sideLen / 2, s - 2 * inner + 2, sideLen);
        if (isOn(c.px, c.py + 1)) ctx.rect(c.sx - sideLen / 2, c.sy + inner - 1, sideLen, s - 2 * inner + 2);
        if (isOn(c.px + 1, c.py) && isOn(c.px, c.py + 1) && isOn(c.px + 1, c.py + 1)) { const dx = c.sx + s / 2, dy = c.sy + s / 2, hd = s * Math.tan(Math.PI / 8) * R2 + 1; ctx.moveTo(dx, dy - hd); ctx.lineTo(dx + hd, dy); ctx.lineTo(dx, dy + hd); ctx.lineTo(dx - hd, dy); ctx.closePath(); }
      }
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
      if (tattoo) { ctx.lineWidth = strokeW("hair"); ctx.stroke(); }
      else { const edge = strokeW(ink ? "hair" : "regular"), bw = s * S.band; ctx.lineWidth = 2 * bw + edge; ctx.stroke(); ctx.strokeStyle = ink ? GROUND : P.lit; ctx.lineWidth = Math.max(.5, 2 * bw - edge); ctx.stroke(); }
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
