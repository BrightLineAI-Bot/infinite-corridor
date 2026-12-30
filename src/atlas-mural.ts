// The Atlas mural (Tim, 2026-12-30: "some type of beautiful mural that captures the themes of the infinite corridor... it
// can just grow and grow as you explore"; octagons; "no inscription, just beauty"). The Atlas page overview (each page about
// 15×15 sections) draws every explored page as an octagon, and this module turns them into one growing ornamental image.
//
// THE READING (Tim, 2026-12-30): we are explorers of the further reaches; the holy and the terrible are one thing seen from two
// sides; what is venerated may be vast and strange; something is coterminous with all of it. So the mural has two orders, and
// the second is not hidden by the first: it is the first, seen whole.
//  - THE SURFACE, close up: a rose window. Cathedral octagons in a heavy double frame; the game's own emblems turned outward
//    from the Refuge (doors and the corridor on the four roads, the Surveyor's chain, the bells, the moon, lanterns on the
//    diagonals, the Uncut Key, torn pages, the Tome, hourglass, compass, moth...); a ring in each page that closes as it is read;
//    corridors joining neighbouring pages; gold knots where four meet.
//  - THE PRESENCE, whole: great circles in page space (MURAL.spheres), drawn only inside the read ground, as knocked-out
//    bands that pass under the emblems and over the lattice. Within one page an arc is just a curve of ornament. Across the explored ground they resolve into immense interlocking circles, each with
//    an aperture at its centre: one body, coterminous with the map, watching. The Refuge's halo is its innermost ring; the
//    concentric rings round it go on for ever. Exploring is uncovering it. Where its order shows through the surface (the
//    diamonds between octagons, the corridors, the frame's edge) it is fine linework in another tone: apertures, tendrils under
//    the corridors, roots reaching out into ground not yet read; the more pages are read the more of it shows (MURAL.deep).
//  - THE STITCHING: the Dreamlands run through the whole Corridor, between forms of thought and of matter. In the mural they
//    are the interstices: in every diamond between read pages a fine, pale four-point stitch, and a thread down the seam
//    between any two read neighbours, so the solid octagons are sewn into one cloth (MURAL.stitch).
//  - THE EXPLORER (opts.here, optional { px, py }): no figure, only a node in the pattern where fine threads converge on the
//    page the Wayfarer stands in. The explorer is part of the image, not outside it.
//  - DRIFT: the farther a page lies from the Refuge, the less its emblem is a human object (MURAL.drift: bells and lanterns near
//    home, stars and shells in the Far Sleep, bare rule and crystal past the far realms), as the Corridor forgets it was ever
//    human (narrative bible section 1: shown, never stated). Nothing is written anywhere in the mural.
//  - THE CENTRE (page 0,0, the Refuge): the Watcher's sigil (watcher.ts: a shut lid, an open eye, a stroke through both that
//    runs past the edge, the tools beneath) inside a Wayglass ring that is a halo from outside (rays out) and a maw from inside
//    (teeth in); the pupil is the Refuge's ember, and inside it nested octagons go down. The stroke runs on along the
//    north-east to south-west diagonal through every explored page on it, and a little past the last.
//
// The surface is a mandala: a page's emblem comes from its distance and its place up to the grid's eight symmetries (the same
// rose is revealed whichever way you walk); its region or feature kind (sea, deep, a Reading) overrides that where it applies.
//
// drawAtlasMural(ctx, x, y, w, h, cells, opts): `cells` [{ px, py, explored 0..1, kind? }]; opts { cell (px per page), cx, cy
// (page at the rect's centre), t (seconds), still (reduced motion), quality ("low" | "balanced" | "full"), ink (black on
// white: the tattoo), background (default true: fill the rect), here (optional { px, py }: the explorer's page), layer ("all" default | "static" | "motion") }. Returns the
// pages drawn. The caller caches layer "static" into an offscreen canvas when the cells change and draws layer "motion" (the
// ember's breath, the Wayglass glow and the explorer's node: a handful of fills and strokes, no allocation) over it each frame; under `still` the motion
// layer is fixed (t ignored). Draw calls are batched by style, so their number stays constant however many pages there are;
// path work is bounded per page. Deterministic: no Math.random, no clock. Pure drawing; no DOM.

export const MURAL = Object.freeze({
  // geometry, as fractions of the page cell or of the octagon's apothem
  gap: .035,          // the octagon's inset from its cell (the leading between panes), of the cell
  ring: .8,           // the reading ring's radius, of the apothem
  veil: .52,
  centre: .58,        // the centrepiece's unit, of the apothem          // the emblem's disc, which the presence passes under, of the apothem
  motif: .56,         // the emblem's unit radius, of the apothem
  passage: .16,       // half the width of a corridor between pages, of the apothem
  frame: .12,         // the double frame's inner line inset, of the apothem
  // line widths, of the cell (clamped to px)
  lw: { motif: .026, thin: .011, frame: .042, ring: .016, deep: .011, sphere: .016, inkSphere: .012, stitch: .008, min: .6, max: 6 },
  stitch: { alpha: .5, star: .78 },   // the Dreamlands' stitching in the interstices: its glow, and the four-point star's reach
  here: { threads: 8, reach: .46, ring: .2 }, // the explorer's node: threads converging on the page they stand in
  // level of detail by cell size in px
  lod: { motif: 12, lowMotif: 24, deep: 14, seed: 4, iris: 40 },
  alphas: [.38, .62, .85, 1],          // partly explored pages, by band; ink draws them thinner instead
  inkWidths: [.55, .7, .85, 1],
  // the deep order: how much shows through, by the count of explored pages (none at `none`, all at `full`)
  deep: { none: 3, full: 140, rootReach: .62, aperture: .5 },
  // the presence: concentric rings round the Refuge every `ringStep` pages (from `ringFirst`), and one sphere in each block of
  // `block`×`block` pages, its centre (always a diamond) and radius (`rMin`..`rMax` pages) from the block's hash; each is a
  // knocked-out band `band` cells wide, at most `maxRings` rings and `maxSpheres` spheres a draw
  spheres: { ringFirst: 1.5, ringStep: 3, block: 10, rMin: 2.5, rMax: 8, band: .07, eye: 1.15, maxRings: 400, maxSpheres: 900 },
  // the drift outward, in pages from the Refuge (a page is about 15 sections): dream emblems mix in from `dream` (the Far
  // Sleep, 36 sections) and own `dreamFull`; the inhuman mix in from `far` (the far realms, 1000 sections) and own `farFull`
  drift: { dream: 2.4, dreamFull: 6, far: 67, farFull: 130 },
  pools: Object.freeze({
    human: ["bell", "lantern", "key", "page", "book", "door", "hourglass", "chain", "compass", "seed", "page", "book", "lantern", "bell", "moth", "stair"],
    dream: ["star", "shell", "moon", "eye", "key", "moth", "halo", "lid", "enso", "star", "shell", "pentagon"],
    far: ["rule", "trio", "pentagon", "halo", "lid", "star", "rule", "trio"],
  }),
  // a Reading's own emblems (lore.ts READINGS keys), used on about half its pages; sea, deep and refuge always take theirs
  regions: Object.freeze({
    longCampaign: ["bell", "lantern", "door"], riverThatRemembers: ["wave", "moon", "lantern"], transparentEye: ["eye", "seed", "star"],
    yellowCity: ["stair", "key", "door"], pathAlone: ["enso", "moon", "seed"], threeBrothers: ["lantern", "key", "book"],
    bookOfImages: ["book", "moon", "moth"], underTheFloor: ["stair", "door", "roots"], secondCampaign: ["seed", "bell", "roots"],
    dreamlands: ["star", "key", "shell"],
  }),
  kinds: Object.freeze({ sea: "wave", deep: "roots", refuge: "lantern" }),
  regionShare: .5,
  palette: Object.freeze({
    ground: "#0b1016", pane: "#111a23", line: "#dccaa0", gold: "#dba744", glass: "#7fc6c4", deep: "#a0708e", sphere: "#b0798f",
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
      M(-.62, -.24); Q(-.36, -.32, -.14, -.24); M(-.62, 0); Q(-.36, -.08, -.14, 0); M(.14, -.24); Q(.36, -.32, .62, -.24); M(.14, 0); Q(.36, -.08, .62, 0); }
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
  chain(m) { if (m === 0) { E(-.44, 0, .3, .17); E(0, 0, .3, .08); E(.44, 0, .3, .17); M(-.86, 0); L(-.74, 0); M(.74, 0); L(.86, 0); } },
  compass(m) {
    if (m === 0) { O(0, 0, .7); O(0, 0, .58); M(0, -.6); L(.13, 0); L(0, .6); L(-.13, 0); Z(); M(.58, 0); L(.7, 0); M(-.58, 0); L(-.7, 0); M(0, .58); L(0, .7); M(0, -.7); L(0, -.84); }
    else if (m === 1) { M(0, -.6); L(.13, 0); L(-.13, 0); Z(); }
  },
  moon(m) {
    if (m === 0) { A(0, 0, .62, -2.2, 2.2); Aj(-.75, 0, .631, .915, -.915, true); M(.6, -.66); L(.6, -.5); M(.52, -.58); L(.68, -.58); }
    else if (m === 1) { A(0, 0, .62, -2.2, 2.2); Aj(-.75, 0, .631, .915, -.915, true); Z(); }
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
  wave(m) { if (m === 0) for (let i = -1; i <= 1; i++) { const v = i * .34; M(-.76, v); Q(-.57, v - .2, -.38, v); Q(-.19, v + .2, 0, v); Q(.19, v - .2, .38, v); Q(.57, v + .2, .76, v); } },
  roots(m) {
    if (m === 0) { M(0, -.8); L(0, -.1); Q(-.1, .3, -.56, .72); M(0, -.1); Q(.1, .3, .56, .72); M(0, -.1); L(0, .82); M(-.27, .38); Q(-.42, .52, -.3, .82); M(.27, .38); Q(.42, .52, .3, .82); M(-.3, -.6); Q(0, -.45, .3, -.6); }
    else if (m === 1) O(0, -.82, .07);
  },
  star(m) {
    if (m === 0) { M(0, -.72); Q(.08, -.08, .72, 0); Q(.08, .08, 0, .72); Q(-.08, .08, -.72, 0); Q(-.08, -.08, 0, -.72); M(.52, -.55); L(.26, -.26); }
    else if (m === 1) { O(.55, -.58, .055); O(-.5, .6, .045); O(-.62, -.44, .035); }
  },
  shell(m) { // What the Sleeper Dreams: a shell that keeps a breathing
    if (m === 0) { M(SPIRAL[0], SPIRAL[1]); for (let i = 2; i < SPIRAL.length; i += 2) L(SPIRAL[i], SPIRAL[i + 1]); }
  },
  eye(m) { if (m === 0) { almond(0, 0, .76, .3); O(0, 0, .25); } else if (m === 1) O(0, 0, .1); },
  lid(m) { // the Watcher's shut lid: even closed, it sees
    if (m === 0) { M(-.76, -.08); Q(0, .52, .76, -.08); M(-.42, .14); L(-.5, .38); M(0, .22); L(0, .5); M(.42, .14); L(.5, .38); M(-.6, -.32); Q(0, -.1, .6, -.32); }
  },
  enso(m) { if (m === 0) { A(0, 0, .62, -1.1, 4.5); A(.03, .02, .55, -.7, 3.9); } },
  halo(m) { // a halo from outside, a maw from inside: the same ring
    if (m === 0) { O(0, 0, .44); for (let i = 0; i < 12; i++) { const a = i * TAU / 12, c = Math.cos(a), s = Math.sin(a), b = a + TAU / 24, cb = Math.cos(b), sb = Math.sin(b);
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
// The emblem a page carries (page 0,0 is the centrepiece: "centre"). Pure: the same page and kind always give the same emblem.
export function muralMotifAt(px, py, kind) {
  px = sane(px) || 0; py = sane(py) || 0;
  if (!px && !py) return "centre";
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

// ---- the drawing ----
let KEYS = null;
const key = (px, py) => px + "," + py;
const isOn = (px, py) => KEYS.has(key(px, py));
function octPath(cx, cy, apo) { const r = apo / C225; CX.moveTo(cx + VC[0] * r, cy + VS[0] * r); for (let k = 1; k < 8; k++) CX.lineTo(cx + VC[k] * r, cy + VS[k] * r); CX.closePath(); }
function side(cx, cy, apo, j) { const r = apo / C225; CX.moveTo(cx + VC[j] * r, cy + VS[j] * r); CX.lineTo(cx + VC[j + 1] * r, cy + VS[j + 1] * r); }
function outerSide(px, py, j) { if (!(j & 1)) return !isOn(px + DX[j], py + DY[j]); return !isOn(px + DX[j], py) && !isOn(px, py + DY[j]) && !isOn(px + DX[j], py + DY[j]); }
const clampW = (v) => Math.max(MURAL.lw.min, Math.min(MURAL.lw.max, v));
const band = (e) => e >= 1 ? 3 : e >= .67 ? 2 : e >= .34 ? 1 : 0;

export function drawAtlasMural(ctx, x, y, w, h, cells, opts = {}) {
  if (!ctx || !(w > 0) || !(h > 0)) return 0;
  opts = opts || {};
  const s = Number(opts.cell) > 0 ? Number(opts.cell) : 32, ccx = Number(opts.cx) || 0, ccy = Number(opts.cy) || 0;
  const ink = !!opts.ink, still = !!opts.still, q = opts.quality === "low" ? 0 : opts.quality === "full" ? 2 : 1;
  const layer = opts.layer === "static" || opts.layer === "motion" ? opts.layer : "all";
  const P = MURAL.palette, LINE = ink ? MURAL.ink.line : P.line, GROUND = ink ? MURAL.ink.ground : P.ground;
  // page (px, py) is drawn at (x + w/2 + (px - cx)·s, y + h/2 + (py - cy)·s); offsets kept relative so huge pages stay exact
  const hw = w / 2, hh = h / 2, apo = s * (.5 - MURAL.gap);
  const list = Array.isArray(cells) ? cells : [];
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
    const mx = hw / s + 1.5, my = hh / s + 1.5, vis = [];
    for (const c of list) {
      if (!c) continue; const px = sane(c.px), py = sane(c.py), e = Math.max(0, Math.min(1, Number(c.explored) || 0));
      if (!Number.isFinite(px) || !Number.isFinite(py) || !(e > 0)) continue;
      const k = key(px, py); if (KEYS.has(k)) continue;
      const rx = px - ccx, ry = py - ccy;
      const rec = { px, py, e, kind: typeof c.kind === "string" ? c.kind : "", sx: x + hw + rx * s, sy: y + hh + ry * s, motif: "", tone: -1 };
      KEYS.set(k, rec); if (Math.abs(rx) <= mx && Math.abs(ry) <= my) vis.push(rec);
    }
    const total = KEYS.size, reveal = ramp(total, MURAL.deep.none, MURAL.deep.full);
    const lwThin = clampW(s * MURAL.lw.thin), lwFrame = clampW(s * MURAL.lw.frame), lwMotif = clampW(s * MURAL.lw.motif), lwRing = clampW(s * MURAL.lw.ring), lwDeep = clampW(s * MURAL.lw.deep);
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    if (!ink) { ctx.fillStyle = P.pane; ctx.beginPath(); for (const c of vis) octPath(c.sx, c.sy, apo); ctx.fill(); }
    if (s < MURAL.lod.seed) { ctx.fillStyle = LINE; ctx.beginPath(); for (const c of vis) { ctx.moveTo(c.sx + s * .3, c.sy); ctx.arc(c.sx, c.sy, s * .3, 0, TAU); } ctx.fill(); return vis.length; }
    for (const c of vis) { c.motif = muralMotifAt(c.px, c.py, c.kind); c.tone = toneOf(c.px, c.py, c.kind); }

    // seeds: ground not yet read, faint, where it touches the read (and any page listed with nothing read)
    const seeds = [], seen = new Set();
    const addSeed = (px, py) => { const k = key(px, py); if (KEYS.has(k) || seen.has(k)) return; if (Math.abs(px - ccx) > mx || Math.abs(py - ccy) > my) return; seen.add(k); seeds.push(px, py); };
    for (const c of list) if (c && !(Number(c.explored) > 0)) { const px = sane(c.px), py = sane(c.py); if (Number.isFinite(px) && Number.isFinite(py)) addSeed(px, py); }
    for (const c of vis) for (let j = 0; j < 8; j++) addSeed(c.px + DX[j], c.py + DY[j]);
    const seedX = (i) => x + hw + (seeds[i] - ccx) * s, seedY = (i) => y + hh + (seeds[i + 1] - ccy) * s;
    if (!ink) { ctx.globalAlpha = .24; ctx.strokeStyle = LINE; ctx.lineWidth = lwThin; ctx.beginPath(); for (let i = 0; i < seeds.length; i += 2) octPath(seedX(i), seedY(i), apo * .94); ctx.stroke(); }
    ctx.globalAlpha = ink ? 1 : .5; ctx.fillStyle = LINE; ctx.beginPath();
    for (let i = 0; i < seeds.length; i += 2) { const sx = seedX(i), sy = seedY(i), r = Math.max(.7, s * .022);
      ctx.moveTo(sx + r * 1.6, sy); ctx.arc(sx, sy, r * 1.6, 0, TAU);
    }
    ctx.fill(); ctx.globalAlpha = 1;

    // every pane's thin leading
    ctx.strokeStyle = LINE; ctx.lineWidth = lwThin; ctx.globalAlpha = ink ? 1 : .55; ctx.beginPath(); for (const c of vis) octPath(c.sx, c.sy, apo); ctx.stroke(); ctx.globalAlpha = 1;
    const ringR = apo * MURAL.ring, pw = apo * MURAL.passage, wallIn = Math.sqrt(Math.max(0, ringR * ringR - pw * pw)), gapW = s - 2 * apo;
    // corridors between neighbouring pages: the leading is opened, two walls run ring to ring
    ctx.fillStyle = ink ? GROUND : P.pane; ctx.beginPath();
    for (const c of vis) { if (isOn(c.px + 1, c.py)) ctx.rect(c.sx + apo - s * .06, c.sy - pw, s * .12 + gapW, pw * 2); if (isOn(c.px, c.py + 1)) ctx.rect(c.sx - pw, c.sy + apo - s * .06, pw * 2, s * .12 + gapW); }
    ctx.fill();
    ctx.strokeStyle = LINE; ctx.lineWidth = lwThin * 1.3; ctx.beginPath();
    for (const c of vis) {
      if (isOn(c.px + 1, c.py)) { ctx.moveTo(c.sx + wallIn, c.sy - pw); ctx.lineTo(c.sx + s - wallIn, c.sy - pw); ctx.moveTo(c.sx + wallIn, c.sy + pw); ctx.lineTo(c.sx + s - wallIn, c.sy + pw); }
      if (isOn(c.px, c.py + 1)) { ctx.moveTo(c.sx - pw, c.sy + wallIn); ctx.lineTo(c.sx - pw, c.sy + s - wallIn); ctx.moveTo(c.sx + pw, c.sy + wallIn); ctx.lineTo(c.sx + pw, c.sy + s - wallIn); }
    }
    ctx.stroke();

    // the deep order showing through: tendrils under the corridors, apertures in the diamonds, roots out of the frame
    if (s >= MURAL.lod.deep && q > 0 && reveal > 0) {
      ctx.strokeStyle = ink ? LINE : P.deep; ctx.lineWidth = lwDeep; ctx.globalAlpha = ink ? 1 : .85; ctx.beginPath();
      for (const c of vis) for (let j = 0; j < 4; j += 2) {
        const nx = c.px + DX[j], ny = c.py + DY[j]; if (!isOn(nx, ny) || unit(mix(c.px * 2 + j, c.py, 31)) >= reveal) continue;
        if ((j === 0 && c.py === 0) || (j === 2 && c.px === 0)) continue;   // the roads keep their gold thread
        const ax = DX[j], ay = DY[j], bx = -ay, by = ax, a0 = c.sx + ax * wallIn, b0 = c.sy + ay * wallIn, len = s - 2 * wallIn, amp = pw * .62, f = (mix(c.px, c.py, 33 + j) & 1) ? 1 : -1;
        ctx.moveTo(a0, b0);
        for (let i = 1; i <= 3; i++) { const t0 = (i - .5) / 3, t1 = i / 3, sg = (i & 1 ? 1 : -1) * f; ctx.quadraticCurveTo(a0 + ax * len * t0 + bx * amp * sg, b0 + ay * len * t0 + by * amp * sg, a0 + ax * len * t1, b0 + ay * len * t1); }
      }
      // the diamond south-east of each page, where all four round it are read
      const hs = gapW / 2 + apo * Math.tan(Math.PI / 8);
      for (const c of vis) {
        if (!(isOn(c.px + 1, c.py) && isOn(c.px, c.py + 1) && isOn(c.px + 1, c.py + 1))) continue;
        const hq = mix(c.px, c.py, 41); if (unit(hq) >= reveal * MURAL.deep.aperture) continue;
        const dx = c.sx + s / 2, dy = c.sy + s / 2, rx = hs * .62, ry = hs * .22;
        if (hq & 1) { ctx.moveTo(dx - rx, dy); ctx.quadraticCurveTo(dx, dy - ry * 2, dx + rx, dy); ctx.quadraticCurveTo(dx, dy + ry * 2, dx - rx, dy); ctx.moveTo(dx, dy - ry * 1.2); ctx.lineTo(dx, dy + ry * 1.2); }
        else { ctx.moveTo(dx, dy - rx); ctx.quadraticCurveTo(dx - ry * 2, dy, dx, dy + rx); ctx.quadraticCurveTo(dx + ry * 2, dy, dx, dy - rx); ctx.moveTo(dx - ry * 1.2, dy); ctx.lineTo(dx + ry * 1.2, dy); }
      }
      for (const c of vis) for (let j = 1; j < 8; j += 2) {
        if (!outerSide(c.px, c.py, j) || unit(mix(c.px + j * 7, c.py, 53)) >= reveal * MURAL.deep.rootReach) continue;
        const ux = DX[j] * R2, uy = DY[j] * R2, bx = -uy, by = ux, x0 = c.sx + ux * apo, y0 = c.sy + uy * apo, len = s * (.2 + .18 * unit(mix(c.px, c.py, 54 + j))), f = (mix(c.px, c.py, 55 + j) & 1) ? 1 : -1;
        ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + ux * len * .5 + bx * len * .3 * f, y0 + uy * len * .5 + by * len * .3 * f, x0 + ux * len, y0 + uy * len);
        ctx.moveTo(x0 + ux * len * .45 + bx * len * .12 * f, y0 + uy * len * .45 + by * len * .12 * f); ctx.quadraticCurveTo(x0 + ux * len * .6 - bx * len * .25 * f, y0 + uy * len * .6 - by * len * .25 * f, x0 + ux * len * .72 - bx * len * .32 * f, y0 + uy * len * .72 - by * len * .32 * f);
      }
      ctx.stroke(); ctx.globalAlpha = 1;
    }

    // the Dreamlands' stitching: a pale star in each diamond with two or more read pages round it, a thread down each seam
    if (s >= MURAL.lod.deep && q > 0) {
      const tan = Math.tan(Math.PI / 8), hs = gapW / 2 + apo * tan, tip = s / 2 - hs, st = hs * MURAL.stitch.star;
      ctx.strokeStyle = ink ? LINE : P.stitch; ctx.lineWidth = clampW(s * MURAL.lw.stitch); ctx.globalAlpha = ink ? 1 : MURAL.stitch.alpha; ctx.beginPath();
      for (const c of vis) {
        for (let corner = 0; corner < 4; corner++) {          // the diamond at this corner, drawn by its first read page in reading order
          const nwx = c.px - (corner & 1 ? 0 : 1), nwy = c.py - (corner & 2 ? 0 : 1); let n = 0, first = null;
          for (let k = 0; k < 4; k++) { const o = KEYS.get(key(nwx + (k & 1), nwy + (k >> 1))); if (o) { n++; if (!first) first = o; } }
          if (first !== c || n < 2) continue;
          const dx = c.sx + (nwx + .5 - c.px) * s, dy = c.sy + (nwy + .5 - c.py) * s;
          ctx.moveTo(dx, dy - st); ctx.quadraticCurveTo(dx, dy, dx + st, dy); ctx.quadraticCurveTo(dx, dy, dx, dy + st); ctx.quadraticCurveTo(dx, dy, dx - st, dy); ctx.quadraticCurveTo(dx, dy, dx, dy - st);
        }
        if (isOn(c.px + 1, c.py)) { const sx = c.sx + s / 2; ctx.moveTo(sx, c.sy - tip); ctx.lineTo(sx, c.sy - pw); ctx.moveTo(sx, c.sy + pw); ctx.lineTo(sx, c.sy + tip); }
        if (isOn(c.px, c.py + 1)) { const sy = c.sy + s / 2; ctx.moveTo(c.sx - tip, sy); ctx.lineTo(c.sx - pw, sy); ctx.moveTo(c.sx + pw, sy); ctx.lineTo(c.sx + tip, sy); }
      }
      ctx.stroke(); ctx.globalAlpha = 1;
    }

    // the roads' gold thread, and the Watcher's stroke along the north-east to south-west diagonal, on past the edge
    ctx.strokeStyle = ink ? LINE : P.gold; ctx.lineWidth = lwThin * 1.2; ctx.beginPath();
    for (const c of vis) { if (c.py === 0 && isOn(c.px + 1, 0)) { ctx.moveTo(c.sx + ringR, c.sy); ctx.lineTo(c.sx + s - ringR, c.sy); } if (c.px === 0 && isOn(0, c.py + 1)) { ctx.moveTo(c.sx, c.sy + ringR); ctx.lineTo(c.sx, c.sy + s - ringR); } }
    ctx.stroke();
    ctx.strokeStyle = ink ? LINE : P.glass; ctx.lineWidth = lwThin * 1.4; ctx.beginPath();
    for (const c of vis) { if (c.px !== -c.py) continue;
      for (let dir = -1; dir <= 1; dir += 2) { const ux = dir * R2, uy = -dir * R2;
        if (isOn(c.px + dir, c.py - dir)) { if (dir === 1) { ctx.moveTo(c.sx + ux * ringR, c.sy + uy * ringR); ctx.lineTo(c.sx + ux * (s * Math.SQRT2 - ringR), c.sy + uy * (s * Math.SQRT2 - ringR)); } }
        else if (Math.sign(c.px) === dir || c.px === 0) { ctx.moveTo(c.sx + ux * ringR, c.sy + uy * ringR); ctx.lineTo(c.sx + ux * s * 1.1, c.sy + uy * s * 1.1); } } }
    ctx.stroke();

    // gold knots where four pages meet
    if (q > 0 && s >= MURAL.lod.deep) {
      ctx.fillStyle = ink ? LINE : P.gold; ctx.beginPath(); let any = false;
      for (const c of vis) if (isOn(c.px + 1, c.py) && isOn(c.px, c.py + 1) && isOn(c.px + 1, c.py + 1) && unit(mix(c.px, c.py, 41)) >= reveal * MURAL.deep.aperture) { any = true; const dx = c.sx + s / 2, dy = c.sy + s / 2, r = Math.max(.8, s * .024); ctx.moveTo(dx + r, dy); ctx.arc(dx, dy, r, 0, TAU); }
      if (any) ctx.fill();
    }

    // the frame round all the read ground: heavy, doubled
    ctx.strokeStyle = LINE; ctx.lineWidth = lwFrame; ctx.beginPath();
    for (const c of vis) for (let j = 0; j < 8; j++) if (outerSide(c.px, c.py, j)) side(c.sx, c.sy, apo, j);
    ctx.stroke();
    ctx.lineWidth = lwThin * 1.2; ctx.beginPath();
    for (const c of vis) for (let j = 0; j < 8; j++) if (outerSide(c.px, c.py, j)) side(c.sx, c.sy, apo * (1 - MURAL.frame), j);
    ctx.stroke();

    // the presence: great circles in page space, whole, clipped to the read ground (and later masked out of the medallions,
    // so they show only in the panes' corners and the gaps). Each sphere is centred on a diamond, where an aperture opens.
    const S = MURAL.spheres, sphereOn = s >= MURAL.lod.deep * .6 && vis.length > 0;
    if (sphereOn) {
      ctx.save(); ctx.beginPath();
      const sideLen = 2 * apo * Math.tan(Math.PI / 8), inner = apo * (1 - MURAL.frame);
      for (const c of vis) {   // the read ground, inside the frame: each pane, the seams to its read neighbours, the diamonds between four
        octPath(c.sx, c.sy, inner);
        if (isOn(c.px + 1, c.py)) ctx.rect(c.sx + inner - 1, c.sy - sideLen / 2, s - 2 * inner + 2, sideLen);
        if (isOn(c.px, c.py + 1)) ctx.rect(c.sx - sideLen / 2, c.sy + inner - 1, sideLen, s - 2 * inner + 2);
        if (isOn(c.px + 1, c.py) && isOn(c.px, c.py + 1) && isOn(c.px + 1, c.py + 1)) { const dx = c.sx + s / 2, dy = c.sy + s / 2, hd = s / 2 * Math.tan(Math.PI / 8) + 2; ctx.moveTo(dx, dy - hd); ctx.lineTo(dx + hd, dy); ctx.lineTo(dx, dy + hd); ctx.lineTo(dx - hd, dy); ctx.closePath(); }
      }
      ctx.clip();
      ctx.strokeStyle = ink ? LINE : P.sphere; ctx.lineWidth = clampW(s * (ink ? MURAL.lw.inkSphere : MURAL.lw.sphere)); ctx.beginPath();
      const ox0 = x + hw - ccx * s, oy0 = y + hh - ccy * s;           // the Refuge on screen (may be far away)
      const dNear = Math.hypot(Math.max(0, Math.abs(ccx) - mx), Math.max(0, Math.abs(ccy) - my)), dFar = Math.hypot(Math.abs(ccx) + mx, Math.abs(ccy) + my);
      const n0 = Math.max(0, Math.ceil((dNear - S.ringFirst) / S.ringStep)), n1 = Math.floor((dFar - S.ringFirst) / S.ringStep);
      // each circle is a band: one path, stroked wide in the line's colour and then a little less wide in the ground's, so its
      // two edges are left and the lattice under it is knocked out
      const bw = s * S.band;
      // counted, not stepped: far out, n0 may be too large for n0 + 1 to differ from it
      for (let i = 0, last = Math.min(S.maxRings, n1 - n0); i <= last; i++) { const R = (S.ringFirst + (n0 + i) * S.ringStep) * s; ctx.moveTo(ox0 + R, oy0); ctx.arc(ox0, oy0, R, 0, TAU); }
      const bxa = Math.floor((ccx - mx) / S.block) - 1, bxb = Math.floor((ccx + mx) / S.block) + 1, bya = Math.floor((ccy - my) / S.block) - 1, byb = Math.floor((ccy + my) / S.block) + 1;
      let count = 0;
      for (let j = 0; j <= byb - bya && count < S.maxSpheres; j++) for (let i = 0; i <= bxb - bxa && count < S.maxSpheres; i++, count++) { const bx = bxa + i, by = bya + j;
        blockSphere(bx, by); const ex = x + hw + (SX - ccx) * s, ey = y + hh + (SY - ccy) * s, R = SR * s; ctx.moveTo(ex + R, ey); ctx.arc(ex, ey, R, 0, TAU); }
      const edge = ctx.lineWidth; ctx.lineWidth = 2 * bw + edge; ctx.stroke();
      ctx.strokeStyle = ink ? GROUND : P.pane; ctx.lineWidth = Math.max(.5, 2 * bw - edge);
      ctx.stroke(); ctx.restore();
      // the apertures at the spheres' hearts, where the ground round them has been read
      if (s >= MURAL.lod.motif) {
        ctx.strokeStyle = ink ? LINE : P.sphere; ctx.lineWidth = lwThin * 1.3; ctx.beginPath(); let any = false; count = 0;
        for (let j = 0; j <= byb - bya && count < S.maxSpheres; j++) for (let i = 0; i <= bxb - bxa && count < S.maxSpheres; i++, count++) { const bx = bxa + i, by = bya + j;
          blockSphere(bx, by); const fx = SX - .5, fy = SY - .5; let n = 0; for (let k = 0; k < 4; k++) if (isOn(fx + (k & 1), fy + (k >> 1))) n++;
          if (n < 3) continue; any = true;
          const ex = x + hw + (SX - ccx) * s, ey = y + hh + (SY - ccy) * s, r = (s / 2 - apo + apo * Math.tan(Math.PI / 8)) * S.eye;
          pen(ex, ey, Math.atan2(SY, SX), r); almond(0, 0, 1, .36); O(0, 0, .3); M(0, -.22); L(0, .22);
        }
        if (any) ctx.stroke();
      }
    }

    // the emblems' own discs: the presence passes under them, and over everything else
    if (sphereOn) { ctx.fillStyle = ink ? GROUND : P.pane; ctx.beginPath(); const mr = apo * MURAL.veil; for (const c of vis) { const r = !c.px && !c.py ? apo * .9 : mr; ctx.moveTo(c.sx + r, c.sy); ctx.arc(c.sx, c.sy, r, 0, TAU); } ctx.fill(); }
    // the reading rings: each closes as its page is read, beginning from the side facing out
    ctx.strokeStyle = LINE;
    for (let b = 0; b < 4; b++) {
      let any = false; ctx.beginPath();
      for (const c of vis) { if (band(c.e) !== b || (!c.px && !c.py)) continue; any = true; const a0 = Math.atan2(c.py, c.px), sweep = c.e >= 1 ? TAU : Math.max(.15, c.e * TAU);
        ctx.moveTo(c.sx + Math.cos(a0) * ringR, c.sy + Math.sin(a0) * ringR); ctx.arc(c.sx, c.sy, ringR, a0, a0 + sweep); }
      if (!any) continue; ctx.globalAlpha = ink ? 1 : MURAL.alphas[b]; ctx.lineWidth = lwRing * (ink ? MURAL.inkWidths[b] : 1); ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // the emblems, batched by tone and by how far read
    const mk = apo * MURAL.motif;
    if (s >= (q === 0 ? MURAL.lod.lowMotif : MURAL.lod.motif)) {
      for (let tone = 0; tone < TONES.length; tone++) for (let b = 0; b < 4; b++) {
        const col = ink ? LINE : P[TONES[tone]];
        for (let mode = 0; mode < 2; mode++) {
          let any = false; ctx.beginPath();
          for (const c of vis) { if ((!c.px && !c.py) || band(c.e) !== b || c.tone !== tone) continue; any = true; placePen(c, mk); MOTIFS[c.motif](mode); }
          if (!any) continue;
          ctx.globalAlpha = ink ? 1 : MURAL.alphas[b];
          if (mode === 0) { ctx.strokeStyle = col; ctx.lineWidth = lwMotif * (ink ? MURAL.inkWidths[b] : 1); ctx.stroke(); } else { ctx.fillStyle = col; ctx.fill(); }
        }
      }
      ctx.globalAlpha = 1; ctx.fillStyle = ink ? LINE : P.gold; ctx.beginPath(); let lit = false;
      for (const c of vis) { if (c.e < 1 || (!c.px && !c.py) || !LIT.has(c.motif)) continue; lit = true; placePen(c, mk); MOTIFS[c.motif](2); }
      if (lit) ctx.fill();
    } else {   // too small for emblems: a dot at each page's heart
      ctx.fillStyle = LINE; ctx.beginPath(); const r = Math.max(.7, s * .07); for (const c of vis) { if (!c.px && !c.py) continue; ctx.moveTo(c.sx + r, c.sy); ctx.arc(c.sx, c.sy, r, 0, TAU); } ctx.fill();
    }
    const centre = KEYS.get("0,0"); if (centre && vis.includes(centre)) drawCentre(centre, apo, lwMotif, lwThin, lwDeep, reveal);
    return vis.length;
  }

  function placePen(c, mk) { const th = Math.atan2(c.py, c.px), qa = Math.round(th / (Math.PI / 4)) * (Math.PI / 4); pen(c.sx, c.sy, qa + Math.PI / 2, mk); }

  function drawCentre(c, apo, lwMotif, lwThin, lwDeep, reveal) {
    const glass = ink ? LINE : P.glass, gold = ink ? LINE : P.gold, deep = ink ? LINE : P.deep;
    pen(c.sx, c.sy, 0, apo * MURAL.centre);
    // a second octagon inside the first, and eight points for the eight ways out
    ctx.strokeStyle = LINE; ctx.lineWidth = lwThin * 1.2; ctx.beginPath(); octPath(c.sx, c.sy, apo * .92); ctx.stroke();
    ctx.fillStyle = gold; ctx.beginPath(); const vr = apo * .92 / C225, dr = Math.max(.8, s * .018);
    for (let i = 0; i < 8; i++) { const vx = c.sx + VC[i] * vr, vy = c.sy + VS[i] * vr; ctx.moveTo(vx + dr, vy); ctx.arc(vx, vy, dr, 0, TAU); } ctx.fill();
    // beneath the ring: roots go down, more of them the more is read; and a fine second ring that does not line up with the first
    ctx.strokeStyle = deep; ctx.lineWidth = lwDeep * 1.1; ctx.beginPath();
    const roots = 3 + Math.round(reveal * 4);
    for (let i = 0; i < roots; i++) { const u = (i - (roots - 1) / 2) * .22, sg = i & 1 ? 1 : -1; M(u * .8, 1.3); Q(u * 1.1 + .1 * sg, 1.48, u * 1.3, 1.66); if (i % 2 === 0) { M(u * 1.05, 1.48); Q(u * 1.2 - .12 * sg, 1.55, u * 1.22 - .2 * sg, 1.64); } }
    if (q > 0) for (let i = 0; i < 16; i++) { const a = i * TAU / 16 + TAU / 32; M(Math.cos(a) * .97, Math.sin(a) * .97); Q(Math.cos(a + .1) * 1.04, Math.sin(a + .1) * 1.04, Math.cos(a + .2) * .97, Math.sin(a + .2) * .97); }
    ctx.stroke();
    // the Wayglass ring: a halo from outside (rays out), a maw from inside (teeth in), open at the top where the way goes on
    ctx.strokeStyle = glass; ctx.lineWidth = lwMotif; ctx.beginPath();
    A(0, 0, 1.2, -Math.PI / 2 + .26, -Math.PI / 2 - .26 + TAU); A(0, 0, 1.1, -Math.PI / 2 + .3, -Math.PI / 2 - .3 + TAU);
    for (let i = 1; i < 24; i++) { const a = -Math.PI / 2 + i * TAU / 24, ca = Math.cos(a), sa = Math.sin(a), rl = i % 2 ? 1.42 : 1.33;
      M(ca * 1.26, sa * 1.26); L(ca * rl, sa * rl);
      const b0 = a - .09, b1 = a + .09; M(Math.cos(b0) * 1.04, Math.sin(b0) * 1.04); L(ca * (i % 2 ? .9 : .95), sa * (i % 2 ? .9 : .95)); L(Math.cos(b1) * 1.04, Math.sin(b1) * 1.04); }
    ctx.stroke();
    // the sigil: the shut lid, the open eye, the tools beneath
    ctx.strokeStyle = LINE; ctx.lineWidth = lwMotif * 1.1; ctx.beginPath();
    M(-.52, -.62); Q(0, -.3, .52, -.62); M(-.3, -.5); L(-.36, -.36); M(0, -.46); L(0, -.32); M(.3, -.5); L(.36, -.36);
    almond(0, 0, .66, .26); O(0, 0, .22);
    M(-.16, .54); L(.14, .66); L(0, .86); M(.22, .45); L(.26, .47);
    ctx.stroke();
    // the stroke through both, on past the edge of the stone
    ctx.strokeStyle = glass; ctx.lineWidth = lwMotif * .9; ctx.beginPath(); M(-1.6, 1.6); L(-.3, .3); M(.3, -.3); L(1.6, -1.6); M(-.2, .2); L(-.11, .11); M(.11, -.11); L(.2, -.2); ctx.stroke();
    // inside the iris, round the ember: nested octagons going down
    if (q > 0 && s >= MURAL.lod.iris) { ctx.strokeStyle = deep; ctx.lineWidth = lwDeep * .8; ctx.beginPath();
      for (let j = 0; j < 2; j++) { const r = j ? .12 : .17, off = j ? 0 : Math.PI / 8; M(Math.cos(off) * r, Math.sin(off) * r); for (let i = 1; i <= 8; i++) { const a = off + i * Math.PI / 4; L(Math.cos(a) * r, Math.sin(a) * r); } } ctx.stroke(); }
    ctx.fillStyle = gold; ctx.beginPath(); M(0, -.1); Q(.085, .02, 0, .085); Q(-.085, .02, 0, -.1); Z(); ctx.fill();   // the ember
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
        ctx.strokeStyle = ink ? LINE : P.stitch; ctx.lineWidth = clampW(s * MURAL.lw.stitch) * 1.2; ctx.globalAlpha = ink ? 1 : .7 + .3 * pulse; ctx.beginPath();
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
