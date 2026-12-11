// The King Cobra in Close View (Tim, 2026-12-05): the same beast as its standard-view art (king-cobra-render.ts: a very long grey snake
// spotted with black, a pale belly, a hood that flares when it rears) as one solid skinned body on the shared beast rig
// (close-view-beast-rig.ts). It follows the pose contract (king-cobra.ts): e.cobraFx (the trail its body lies along), e.cobraHeading,
// e.cobraPose, e.cobraRear, e.cobraHood, e.cobraBulge, e.cobraGulp and e.cobraCoilAt; nothing here reads attack timing or changes the game.
//
// The body is a spine of thirty bones under one continuous loft, one bone at each point of the game's own trail (cobraBodyPoint), so
// it lies exactly where the standard view draws it and slithers in the same S-curves. Each frame every spine bone is placed at its
// point (its offset in the root's frame) and aimed along the body, never scaled except where a swallowed meal bulges it. Reared, the
// front seven points rise into a column (the standard view's own rear), the hood's two leaves flare out from the neck; coiling, the
// front of the body winds round what it holds, rising toward the head. Bounded: 36 bones, the triangle counts below; no allocation
// per frame.
import { COBRA, cobraBodyPoint } from "./king-cobra.js?v=r1237-6dac4f85d64d";
import { COBRA_ART, COBRA_SHAPE, COBRA_HOOD, COBRA_BOB_POSES, COBRA_JAW, COBRA_CHEVRONS, cobraGirth, cobraHoodShape, cobraRisePull, cobraRiseLift, cobraFangOut } from "./king-cobra-render.js?v=r1237-6dac4f85d64d";
import { defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, aimWorld, setWorldAxes, writeSkin, meshBuilder, clamp01, smooth, kick, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1237-6dac4f85d64d";

const hex = (s) => parseInt(s.slice(1), 16);
const TAU = Math.PI * 2;
const NB = COBRA.body.points; // spine bones: one at each point of the trail (30)
export const COBRA_RIG = Object.freeze({
  closeViewScale: 1,
  // model units (the root bone carries the standard view's scale): the spine's bind spacing (the trail's own spacing over the beast's
  // usual scale; the skin between two bones stretches to the trail), the body's radius at its thickest, flattened a little (`flat`)
  step: .2, radius: .22, flat: .86,
  // the standard view's tile size per unit of scale (king-cobra-render.ts: u = s * scale * .8)
  tile: .8,
  // the rear (the standard view's COBRA_SHAPE column, in the round): the front `rearN` points rise along the standard view's own J curve
  // (cobraRisePull / cobraRiseLift: drawn in toward the column's foot over the top, easing out to the ground; no corner), bowed back
  // `arch` of the standard view's own bow
  rearN: 10, arch: .4,
  // the bulge (as the standard view): `wayfarer` or `creature` times as thick at the meal, easing off over `span` points
  bulge: Object.freeze({ wayfarer: 1.9, creature: 1.45, span: 3, from: .12, to: .84 }),
  // the hood (Tim, 2026-12-05: a tall narrow spade down the neck, not a disc round the head): each leaf a curved sheet over the
  // standard view's own outline (COBRA_HOOD: from under the head down the neck, widest near the top, closing into the neck; COBRA.body.hood
  // × the neck's width, `wide` of that here: seen in the round it reads wider), `rows` ribs fanning out and `drop` of the width down toward the edge, the edge cupped `cup` of the width forward,
  // its faces `thick` apart; the top row's middle raised `shoulder` and its width drawn in `round` over its top 1/`roundRows`
  // (a round upper edge, no corners); over the neck it lies `flush` on its back (within `neckBand` of the neck's
  // half width, and from `neckFrom` down the hood, it rides the neck's bones); the face's grey rim is the last `rim` of the width out. Each leaf rides two bones (on spine points
  // `at`); folded it lies `fold` rad back along the neck's side at `shut` of its size, and opens with the pose's hood.
  hood: Object.freeze({ at: Object.freeze([1, 4]), rows: Object.freeze({ full: 10, balanced: 8, low: 3 }), cols: Object.freeze({ full: 6, balanced: 5, low: 4 }),
    drop: .16, cup: .3, thick: .012, shoulder: .07, fold: 1.35, shut: .28, wide: .8, round: .35, roundRows: 8, flush: .02, rim: .86, chevEdge: .025, neckFrom: 1.01, neckBand: .9, under: Object.freeze([2, 4, .9]) }),
  // the head (model units): its length, breadth and depth; the spots: each spotted segment's patch (a share of the spacing and girth)
  head: Object.freeze({ len: .3, wide: .21, deep: .11 }), spot: Object.freeze({ len: .5, wide: .42 }),
  ripple: Object.freeze({ rate: 2.2, wave: .5, amp: .03 }),
  tongue: Object.freeze({ every: 2.3, show: .93, reach: .14 }),
  ease: 8, deathMs: 2000, hitMs: 300,
  seg: Object.freeze({ full: 16, balanced: 12, low: 8 }),
});
const G = COBRA_RIG;
const OPEN = COBRA_JAW.open; // how wide each pose opens the mouth (shared with the standard view)
const VENOM = new Set(["spitWind", "spit", "biteWind", "bite", "flurryWind", "flurry", "recoil"]);
const GAZE = Object.freeze({ hypnoWind: 2.2, hypno: 3.4 });

// ------------------------------------------------------------------------------------------------ the skeleton
// root; s0 (the neck, at the head) .. s29 (the tail's tip), each a child of the root; the head, its jaw and tongue; the hood's leaves
// (two bones each, on the neck's points G.hood.at).
const girth = (i) => cobraGirth(i / (NB - 1));
const RX = Float64Array.from({ length: NB }, (_, i) => G.radius * girth(i)), RZ = RX.map((r) => r * G.flat);
const B0 = (() => {
  const out = [{ name: "root", parent: null, at: [0, 0, 0] }];
  for (let i = 0; i < NB; i++) out.push({ name: "s" + i, parent: "root", at: [-i * G.step, 0, RZ[i]] });
  out.push({ name: "head", parent: "root", at: [.02, 0, RZ[0]] }, { name: "jaw", parent: "head", at: [.04, 0, -.05] }, { name: "tongue", parent: "head", at: [G.head.len * 1.1, 0, -.04] });
  for (const sd of [-1, 1]) out.push({ name: sd < 0 ? "fangL" : "fangR", parent: "head", at: [G.head.len * 1.38, sd * G.head.wide * .32, -G.head.deep * .35] }); // the fangs' hinges
  for (const sd of ["L", "R"]) G.hood.at.forEach((a, k) => out.push({ name: "hood" + sd + k, parent: "root", at: [-a * G.step, 0, RZ[a]] }));
  return out;
})();
export const COBRA_SKELETON = defineSkeleton(B0);
const BI = COBRA_SKELETON.index, SI = Int16Array.from({ length: NB }, (_, i) => BI["s" + i]), HOOD_BONES = Int16Array.from(["hoodL0", "hoodL1", "hoodR0", "hoodR1"], (n) => BI[n]), FANG_BONES = Int16Array.from(["fangL", "fangR"], (n) => BI[n]);
const loc = (b, p) => { const i = BI[b] * 3, w = COBRA_SKELETON.bindWorld; return [p[0] - w[i], p[1] - w[i + 1], p[2] - w[i + 2]]; };
const spotAt = (i) => ((i * 7919 + 13) % 11); // the standard view's own fixed pattern (which segments carry spots, and where)
let PAL = null;
const pal = () => PAL ||= Object.fromEntries(Object.entries(COBRA_ART).filter(([, v]) => typeof v === "string" && v[0] === "#").map(([k, v]) => [k, hex(v)]));
// the hood's markings: the dark bands across the throat (on the neck's points, as the standard view's COBRA_HOOD.bars); its back carries
// the chevrons (COBRA_CHEVRONS), not spots
// the crown's plates (forward and across as shares of the head's length and breadth, then their half sizes)
const CROWN = Object.freeze([[.55, -.3, .3, .3], [.55, .3, .3, .3], [1.0, 0, .26, .3], [1.05, -.5, .2, .18], [1.05, .5, .2, .18]]);
const E_EYE = 1, E_VENOM = 2; // emit channels: the gaze (emitK[0]), the venom on its fangs (emitK[1])
const IRIS = hex("#d2a243"); // the gaze's gold (the standard view's glow, rgba(255,214,120))

// ------------------------------------------------------------------------------------------------ the mesh
function buildCobra(tier) {
  const C = pal(), B = meshBuilder(COBRA_SKELETON, TIER_DETAIL[tier]), low = tier === "low", full = tier === "full", seg = G.seg[tier];
  // the body: one loft from the neck to the tail's tip; grey above with a lighter ridge, the pale belly below, dark blotches in the spots' pattern
  const sections = [];
  // (under the middle of the hood, which is one skin over it, the neck sits `under` of its girth inside, so it never shows through the
  // painted hood where the leaves turn away from the neck's bones)
  for (let i = 0; i < NB; i++) { const k = i >= G.hood.under[0] && i <= G.hood.under[1] ? G.hood.under[2] : 1; sections.push({ at: [-i * G.step, 0, RZ[i] * k], rx: RX[i] * k, rz: RZ[i] * k, bones: ["s" + i, "s" + i, 0] }); }
  sections.push({ at: [-(NB - 1 + .7) * G.step, 0, RZ[NB - 1]], rx: 0, rz: 0, bones: ["s" + (NB - 1), "s" + (NB - 1), 0] });
  B.color(C.scale).loft({ seg, minSeg: 6, up: [0, 0, 1], sections, tone: (i, k, st) => {
    if (st < -.5) return C.belly;
    return st > .85 ? C.ridge : st < -.3 ? C.scaleDark : C.scale; } });
  // the spots themselves (full and balanced): flat black patches on either side of the ridge, the standard view's pattern
  // (every tier: they are what it is; the low tier only the larger ones)
  // (none on the hood's stretch of the neck: its back is plain but for the chevrons; Tim, 2026-12-05)
  for (let i = Math.ceil(COBRA_HOOD.to); i < NB - 1; i++) { const k = spotAt(i); if (k > 6 || (low && k > 4)) continue; const sd = k % 2 ? 1 : -1, rx = RX[i], rz = RZ[i], b = "s" + i;
    for (const [a, side, big] of [[.55 + (k % 3) * .12, sd, 1], [.35, -sd, .7]]) { if (big < 1 && (low || k > 3)) continue;
      const nr = Math.cos(a) * side, nu = Math.sin(a), at = [-i * G.step - (big < 1 ? G.step * .45 : 0), nr * rx, RZ[i] + nu * rz];
      B.bone(b).color(C.spot).ellipsoid({ at: loc(b, at), F: [1, 0, 0], U: [0, nr, nu], radius: [G.step * G.spot.len * big * (.85 + (k % 3) * .12), rx * G.spot.wide * big, .012], rings: 2, seg: full ? 7 : 5 }); }
    if (!low && k < 3) B.color(C.spot).ellipsoid({ at: loc(b, [-i * G.step - G.step * .5, 0, RZ[i] + rz]), F: [1, 0, 0], U: [0, 0, 1], radius: [G.step * .22, rx * .2, .01], rings: 2, seg: 5 }); }
  // the head (Tim, 2026-12-05: "it looks like it's floating"): broad and a little flat, a gently domed crown with big plates, a blunt
  // rounded snout, a pale lip under a clear mouth line, small dark eyes under a faint brow; two slender ivory fangs, green at the
  // tip, inside the upper jaw (seen only when it opens). The neck grows into it: one skin from the neck's points to the skull.
  const hb = RZ[0], H = (p) => loc("head", [p[0] + .02, p[1], p[2] + hb]), HD = G.head, L = HD.len, Wd = HD.wide, D = HD.deep;
  B.loft({ seg: Math.max(8, seg), minSeg: 6, up: [0, 0, 1], caps: false, tone: (i, k, st) => (st < -.5 ? C.belly : st > .85 ? C.ridge : C.scale), sections: [
    { at: [-2 * G.step, 0, RZ[2]], rx: RX[2], rz: RZ[2], bones: ["s2", "s2", 0] }, { at: [-G.step, 0, RZ[1]], rx: RX[1], rz: RZ[1], bones: ["s1", "s1", 0] },
    { at: [0, 0, RZ[0]], rx: RX[0], rz: RZ[0], bones: ["s0", "s0", 0] }, { at: [L * .3, 0, hb + .01], rx: (RX[0] + Wd) * .5, rz: (RZ[0] + D) * .5, bones: ["s0", "head", .6] },
    { at: [L * .7, 0, hb + .015], rx: Wd * .92, rz: D * .9, bones: ["head", "head", 0] }] });
  B.bone("head").color(C.scale).ellipsoid({ at: H([L * .75, 0, .02]), radius: [L, Wd, D], rings: low ? 4 : 6, seg: low ? 8 : 14 });
  // the crown's big plates: the pair at the back, the one between the eyes, barely a shade lighter and standing a touch proud (a soft
  // modelling of the dome, not patches)
  for (const [f0, y0, rf, rw] of CROWN) if (!low || rf > .2) B.color(C.ridge).ellipsoid({ at: H([L * f0, Wd * y0, D * .86]), radius: [L * rf, Wd * rw, D * .2], rings: 2, seg: low ? 5 : 8 });
  B.color(C.scale).ellipsoid({ at: H([L * 1.36, 0, .0]), radius: [L * .42, Wd * .52, D * .56], rings: low ? 2 : 4, seg: low ? 5 : 9 }); // the blunt snout: a wedge's end, not a ball
  B.color(C.belly).ellipsoid({ at: H([L * .85, 0, -D * .5]), radius: [L * .85, Wd * .78, D * .3], rings: 2, seg: low ? 5 : 9 }); // the pale lip
  if (!low) B.color(C.outline).ellipsoid({ at: H([L * .85, 0, -D * .3]), radius: [L * .87, Wd * .86, .006], rings: 2, seg: 10 }); // the mouth line
  B.color(C.mouthIn).ellipsoid({ at: H([L * .85, 0, -D * .62]), radius: [L * .7, Wd * .62, .01], rings: 2, seg: low ? 5 : 8 }); // the palate
  for (const sd of [-1, 1]) {
    B.color(C.eye).ellipsoid({ at: H([L * 1.18, sd * Wd * .8, D * .38]), radius: [.026, .017, .021], rings: 2, seg: low ? 4 : 7 });
    if (!low) B.color(C.eyeGlint, E_EYE).ellipsoid({ at: H([L * 1.23, sd * Wd * .86, D * .46]), radius: [.009, .007, .007], rings: 2, seg: 4 });
    if (!low) B.color(C.scaleDark).ellipsoid({ at: H([L * 1.14, sd * Wd * .7, D * .66]), F: [1, sd * .2, 0], radius: [L * .2, .022, .018], rings: 2, seg: 5 }); // the brow
    // the fang, on its hinge: long, down from the front of the upper jaw and curving back, its tip green (folded back along the roof when shut)
    const fb = sd < 0 ? "fangL" : "fangR", FP = (p) => loc(fb, [p[0] + .02, p[1], p[2] + hb]);
    B.bone(fb).color(C.fang).lathe({ at: FP([L * 1.38, sd * Wd * .32, -D * .35]), F: [.3, 0, -1], rings: [[0, .012], [.05, .008]], seg: low ? 3 : 5, caps: false });
    B.color(C.venom).lathe({ at: FP([L * 1.38 + .014, sd * Wd * .32, -D * .35 - .049]), F: [-.2, 0, -1], rings: [[0, .008], [.035, .001]], seg: low ? 3 : 5, caps: false });
    // the upper jaw's rows of small hooked teeth
    for (let row = 0; row < COBRA_JAW.rows[tier]; row++) for (let k = 0; k < COBRA_JAW.teeth - 1; k++)
      B.bone("head").color(C.fang).lathe({ at: H([L * (1.22 - k * .13), sd * Wd * (.58 + k * .05) * (1 - row * .22), -D * .42]), F: [-.4, 0, -1], rings: [[0, .006], [.026, .001]], seg: 3, caps: false });
    B.bone("head");
  }
  // the lower jaw (pale, its lining pale pink-white), swinging open on bites and spits
  const J = (p) => loc("jaw", [p[0] + .06, p[1], p[2] + hb - .05]);
  B.bone("jaw").color(C.belly).ellipsoid({ at: J([L * .75, 0, -.015]), radius: [L * .92, Wd * .82, .04], rings: low ? 3 : 4, seg: low ? 6 : 10 });
  B.color(C.mouthIn).ellipsoid({ at: J([L * .75, 0, .024]), radius: [L * .78, Wd * .66, .014], rings: 2, seg: low ? 5 : 8 });
  if (!low) B.color(C.mouth).ellipsoid({ at: J([L * .3, 0, .03]), radius: [L * .25, Wd * .3, .01], rings: 2, seg: 6 }); // the throat's dark opening
  B.color(C.mouthIn).ellipsoid({ at: J([L * .95, 0, .036]), radius: [.045, .018, .012], rings: 2, seg: low ? 4 : 6 }); // the tongue's sheath
  for (let row = 0; row < COBRA_JAW.rows[tier]; row++) for (let k = 0; k < COBRA_JAW.teeth - 1; k++) for (const sd of [-1, 1]) // the lower jaw's teeth
    B.color(C.fang).lathe({ at: J([L * (1.2 - k * .13), sd * Wd * (.56 + k * .05) * (1 - row * .22), .022]), F: [-.4, 0, 1], rings: [[0, .006], [.024, .001]], seg: 3, caps: false });
  // the tongue: forked, flicked out now and then
  const T = (p) => loc("tongue", [p[0] + G.head.len * 1.1, p[1], p[2] + hb - .04]);
  B.bone("tongue").color(C.tongue).lathe({ at: T([0, 0, 0]), F: [1, 0, 0], rings: [[0, .012], [G.tongue.reach, .008]], seg: 4, caps: false });
  for (const sd of [-1, 1]) B.lathe({ at: T([G.tongue.reach, 0, 0]), F: [1, sd * .45, 0], rings: [[0, .008], [.06, .001]], seg: 3, caps: false });
  // the hood: two leaves, each a cupped sheet down the neck (the pale face toward its aim, the grey back behind). Over the middle each
  // leaf wraps the neck's own back (lying flush on it and riding its bones, so the two leaves meet along its ridge with no seam and the
  // hood's back is one skin). The chevrons (Tim's drawing, 2026-12-05; the standard view's COBRA_CHEVRONS) are painted into that skin:
  // its rows run along the chevron lines (u = s + rise * v, s down the hood, v out across it), each edge a doubled row, so every band's
  // edge is crisp and the pattern folds and stretches with the skin; a thin dark edge `chevEdge` each side (not on low). No spots.
  const HO = G.hood, rows = HO.rows[tier], cols = HO.cols[tier], hf = COBRA_HOOD.from, ht = COBRA_HOOD.to, xa = -HO.at[0] * G.step, xb = -HO.at[1] * G.step;
  const hoodAt = (s) => { const fi = hf + (ht - hf) * s, i = Math.min(NB - 2, Math.floor(fi)), nr = RX[i] + (RX[i + 1] - RX[i]) * (fi - i); return { x: -fi * G.step, w: nr + nr * (COBRA.body.hood - 1) * HO.wide * cobraHoodShape(s) * (1 - HO.round * Math.max(0, 1 - s * HO.roundRows)), nr }; };
  const hoodPt = (s, c) => { const a = hoodAt(s), y = a.w * c, x = a.x - HO.drop * a.w * c + (s === 0 ? HO.shoulder * (1 - c * c) : 0); return [x, y, -HO.cup * a.w * c * c]; };
  const along = (x) => { const fi = Math.max(0, Math.min(NB - 1.001, -x / G.step)), i = Math.floor(fi); return [fi, i, fi - i]; };
  const neckTop = (y, x) => { const [, i, f] = along(x), rz = RZ[i] + (RZ[i + 1] - RZ[i]) * f, rx = RX[i] + (RX[i + 1] - RX[i]) * f; return Math.abs(y) >= rx ? -Infinity : rz + rz * Math.sqrt(1 - (y / rx) * (y / rx)); };
  // (what lies on the neck, and the hood's narrow lower end, ride the neck's own bones, so the skin there moves exactly as the neck does)
  const onNeck = (p, sAt) => { const [, i, f] = along(p[0]), rx = RX[i] + (RX[i + 1] - RX[i]) * f; return Math.abs(p[1]) < rx * HO.neckBand || sAt >= HO.neckFrom ? ["s" + i, "s" + (i + 1), f] : null; };
  const CH = COBRA_CHEVRONS, ex = low ? 0 : HO.chevEdge, uTop = 1 + CH.rise;
  const backAt = (u) => { for (const bd of CH.bands) { if (u >= bd.apex && u <= bd.apex + bd.w) return C.belly; if (ex && u >= bd.apex - ex && u <= bd.apex + bd.w + ex) return C.scaleDark; } return C.scale; };
  const ROWS = []; for (let r = 0; r < rows; r++) ROWS.push([r / (rows - 1) * uTop, -1]);
  for (const bd of CH.bands) for (const u of ex ? [bd.apex - ex, bd.apex, bd.apex + bd.w, bd.apex + bd.w + ex] : [bd.apex, bd.apex + bd.w]) { ROWS.push([u, 0]); ROWS.push([u, 1]); }
  ROWS.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const rowTone = ROWS.map(([u, k]) => backAt(k < 0 ? u : u + (k ? 1e-5 : -1e-5)));
  for (const [sd, top, bot] of [[-1, "hoodL0", "hoodL1"], [1, "hoodR0", "hoodR1"]]) {
    const wB = (x) => Math.max(0, Math.min(1, (x - xa) / (xb - xa)));
    // (the left leaf's columns run from its edge in, so both leaves wind the same way and light alike)
    const vOf = (c) => (sd > 0 ? cols - 1 - c : c) / (cols - 1), sOf = (r, c) => Math.max(0, Math.min(1, ROWS[r][0] - CH.rise * vOf(c)));
    for (const [face, tone] of [[1, (r) => rowTone[r]], [-1, (r, c) => (vOf(c) >= HO.rim ? C.scale : C.belly)]]) {
      const grid = ROWS.map(([u]) => { const row = []; for (let c = 0; c < cols; c++) { const v = vOf(c), p = hoodPt(Math.max(0, Math.min(1, u - CH.rise * v)), v), zn = neckTop(p[1], p[0]);
        row.push([p[0], sd * p[1], Math.max(RZ[HO.at[0]] + p[2] + face * HO.thick, zn + (face > 0 ? HO.flush : -HO.thick))]); } return row; });
      B.sheet({ grid, vertBones: (r, c) => onNeck(grid[r][c], sOf(r, c)) || [top, bot, wB(grid[r][c][0])], tone }); }
  }
  // the dark bands across the throat (the neck's underside, which faces its aim when it rears)
  for (const s of COBRA_HOOD.bars) { const fi = COBRA_HOOD.from + (COBRA_HOOD.to - COBRA_HOOD.from) * s, i = Math.round(fi), b = "s" + i;
    B.bone(b).color(C.scaleDark).ellipsoid({ at: loc(b, [-fi * G.step, 0, RZ[i] * .5]), F: [1, 0, 0], U: [0, 0, 1], radius: [.024, RX[i] * .99, RZ[i] * .55], rings: 2, seg: low ? 6 : 10 }); }
  return B.done();
}
const CMESH = new Map();
export function cobraMesh(tier = "full") { let m = CMESH.get(tier); if (!m) { m = buildCobra(tier); CMESH.set(tier, m); } return m; }

// ------------------------------------------------------------------------------------------------ the track
export function createCobraTrack() {
  return {
    pose: createPose(COBRA_SKELETON),
    pts: new Float64Array((NB + 1) * 3), // this frame's spine points (world), the head's first
    rear: 0, hood: 0, open: 0, fang: 0, yaw: NaN, at: NaN, hp: NaN, hitAt: -Infinity, hitSide: 1, deathAt: null, x: 0, y: 0, z: 0,
    frame: { kind: "kingCobra", tier: "full", mesh: null, skin: null, boneCount: COBRA_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(4), phase: "", contact: 0, cloud: false },
  };
}
const Q = { x: 0, y: 0 }, AX = new Float64Array(9);
export const cobraPoseName = (e) => e?.dead ? "dead" : e?.cobraPose || (e?.cobraRear > .5 ? "rear" : "idle");
// The spine's world points into tr.pts: the trail (with the standard view's ripple), reared, coiled, on the ground at its own girth.
function layPoints(tr, e, env, S, K, t, reduce, dead, sink) {
  const pts = tr.pts, ox = env.x - (Number(e.x) || 0), oy = env.y - (Number(e.y) || 0), gz = env.z - sink, R = G.ripple;
  for (let i = 0; i < NB; i++) { cobraBodyPoint(e, i, Q); pts[i * 3] = Q.x + ox; pts[i * 3 + 1] = Q.y + oy; pts[i * 3 + 2] = gz + RZ[i] * S; }
  if (!reduce && !dead) for (let i = 2; i < NB - 1; i++) { const dx = pts[i * 3 - 3] - pts[i * 3 + 3], dy = pts[i * 3 - 2] - pts[i * 3 + 4], m = Math.hypot(dx, dy) || 1, w = Math.sin(t * R.rate - i * R.wave) * R.amp * K * (i / NB);
    pts[i * 3] += -dy / m * w; pts[i * 3 + 1] += dx / m * w; }
  const c = e.cobraCoilAt, h = e.cobraHeading, hx = h && Math.hypot(h.x, h.y) > .01 ? h.x : Math.cos(tr.yaw), hy = h && Math.hypot(h.x, h.y) > .01 ? h.y : Math.sin(tr.yaw), Sh = COBRA_SHAPE;
  if (c && !dead) { const Cc = Sh.coil, n = Math.floor(NB * Cc.share), cx = c.x + ox, cy = c.y + oy, R0 = Cc.r * K, spin = reduce ? 0 : t * 1000 / Cc.spin, x0 = pts[(n - 1) * 3], y0 = pts[(n - 1) * 3 + 1];
    for (let i = 1; i < n; i++) { const a = i / n * TAU * Cc.turns + spin, r = R0 * (1.05 + .25 * (i / n)); pts[i * 3] = cx + Math.cos(a) * r; pts[i * 3 + 1] = cy + Math.sin(a) * r; pts[i * 3 + 2] = gz + RZ[i] * S + (1 - i / n) * Cc.rise * K; }
    pts[0] = cx + Math.cos(.4 + spin) * R0 * .8; pts[1] = cy + Math.sin(.4 + spin) * R0 * .8; pts[2] = gz + RZ[0] * S + Cc.rise * K * 1.25;
    // the rest of the body drawn in after the coil (the standard view's own)
    const dx = pts[(n - 1) * 3] - x0, dy = pts[(n - 1) * 3 + 1] - y0; for (let i = n; i < NB; i++) { const k = Math.max(0, 1 - (i - n + 1) / Cc.draw); pts[i * 3] += dx * k; pts[i * 3 + 1] += dy * k; }
  } else if (tr.rear > .01) { const n = G.rearN, rr = tr.rear, H = COBRA.body.rearHeight * K, bx = pts[0] - hx * Sh.anchor * K, by = pts[1] - hy * Sh.anchor * K;
    for (let i = 0; i < n; i++) { const s = i / n, up = cobraRiseLift(s), pk = cobraRisePull(s), k = rr * Sh.pull * pk, ln = Math.max(0, 1 - i / Sh.leanN), lean = Sh.lean * K * rr * ln * ln;
      const arch = Math.sin(Math.PI * s) * pk * Sh.arch * G.arch * K * rr; // the column bowed back at its middle (the standard view's swan neck)
      pts[i * 3] += (bx - pts[i * 3]) * k + hx * (lean - arch); pts[i * 3 + 1] += (by - pts[i * 3 + 1]) * k + hy * (lean - arch); pts[i * 3 + 2] += rr * H * up; }
    if (!reduce && !dead) { // the standard view's sway (wider under the gaze) and the strikes' head bob
      const Hd = COBRA_HOOD, gzP = e.cobraPose === "hypno" || e.cobraPose === "hypnoWind", sw = K * (Hd.sway * rr + (gzP ? Hd.hypno : 0)) * Math.sin(t * (gzP ? Hd.hypnoRate : Hd.swayRate) + (Number(e.x) || 0) * .7), bob = COBRA_BOB_POSES.has(e.cobraPose) ? K * Hd.bob * Math.max(0, Math.sin(t * Hd.bobRate)) : 0;
      for (let i = 0; i < n; i++) { const k = Math.pow(1 - i / n, 1.4); pts[i * 3] += -hy * sw * k + hx * bob * k; pts[i * 3 + 1] += hx * sw * k + hy * bob * k; pts[i * 3 + 2] -= bob * k * .6; } } }
  // one past the head, along its look, for the head's own aim
  pts[NB * 3] = pts[0] + hx * .3; pts[NB * 3 + 1] = pts[1] + hy * .3; pts[NB * 3 + 2] = pts[2] - .05 * tr.rear;
}
// A bone (a child of the root) placed at a world point: its offset in the root's frame, less its bind offset.
function placeAt(P, b, x, y, z) {
  const wr = P.wr, wp = P.wp, sk = COBRA_SKELETON, s2 = (wr[0] * wr[0] + wr[1] * wr[1] + wr[2] * wr[2]) || 1, dx = x - wp[0], dy = y - wp[1], dz = z - wp[2];
  setOffset(P, b, (wr[0] * dx + wr[1] * dy + wr[2] * dz) / s2 - sk.bind[b * 3], (wr[3] * dx + wr[4] * dy + wr[5] * dz) / s2 - sk.bind[b * 3 + 1], (wr[6] * dx + wr[7] * dy + wr[8] * dz) / s2 - sk.bind[b * 3 + 2]);
}
export function sampleCobra(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(6, Number(env.scale) || 1)), P = tr.pose, K = S * G.tile;
  const dt = Number.isFinite(tr.at) ? Math.min(.1, Math.max(0, (now - tr.at) / 1000)) : 0; tr.at = now;
  const dead = !!env.dead; if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null;
  const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / G.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, name = cobraPoseName(e), first = !Number.isFinite(tr.yaw);
  const ease = (cur, to, r = G.ease) => first || reduce || !(dt > 0) ? to : cur + (to - cur) * Math.min(1, dt * r);
  tr.rear = ease(tr.rear, dead ? 0 : clamp01(Number(e.cobraRear) || 0)); tr.hood = ease(tr.hood, dead ? 0 : clamp01(Number(e.cobraHood) || 0));
  tr.open = ease(tr.open, dead ? .35 : OPEN[name] || 0, 14);
  const h = e.cobraHeading; let aim = h && Math.hypot(h.x, h.y) > .01 ? Math.atan2(h.y, h.x) : tr.yaw; if (!Number.isFinite(aim)) aim = (Number(e.facingX) || 1) < 0 ? Math.PI : 0;
  if (first) tr.yaw = aim; else if (!dead) tr.yaw += Math.atan2(Math.sin(aim - tr.yaw), Math.cos(aim - tr.yaw)) * Math.min(1, dt * 10);
  const yaw = tr.yaw;
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) { tr.hitAt = now; tr.hitSide = (Math.floor(now) & 1) ? 1 : -1; } tr.hp = e.hp;
  const hitT = (now - tr.hitAt) / 1000, hit = hitT < G.hitMs / 1000 ? kick(hitT, 14, 9) : 0;
  const sink = dead ? .12 * S * smooth(death / .4) : 0;
  resetPose(P);
  setEuler(P, BI.root, yaw, 0, 0); P.scl[BI.root] = S; resolveBone(P, BI.root, env.x, env.y, env.z);
  layPoints(tr, e, env, S, K, t, reduce, dead, sink);
  const pts = tr.pts, Bu = G.bulge, bulge = !dead && e.cobraBulge > 0 ? (e.cobraBulge === 1 ? Bu.wayfarer : Bu.creature) : 1, at = (Bu.from + Bu.to * clamp01(Number(e.cobraGulp) || 0)) * (NB - 1);
  // the spine: each bone at its point, aimed toward the head, its back turned up (reared, its back turned away from where it looks)
  for (let i = 0; i < NB; i++) { const b = SI[i], a = Math.max(0, i - 1), c = Math.min(NB - 1, i + 1);
    placeAt(P, b, pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2]);
    let fx = pts[a * 3] - pts[c * 3], fy = pts[a * 3 + 1] - pts[c * 3 + 1], fz = pts[a * 3 + 2] - pts[c * 3 + 2]; if (Math.hypot(fx, fy, fz) < 1e-6) { fx = Math.cos(yaw); fy = Math.sin(yaw); fz = 0; }
    const up = Math.abs(fz) / (Math.hypot(fx, fy, fz) || 1);
    aimWorld(P, b, 0, fx, fy, fz, -Math.cos(yaw) * up, -Math.sin(yaw) * up, 1 - up * .6);
    if (bulge > 1 && i >= 2) { const d = Math.abs(i - at); if (d < Bu.span) P.scl[b] = 1 + (bulge - 1) * (1 - d / Bu.span); }
    if (i < 6 && hit) P.scl[b] *= 1 + .04 * Math.abs(hit);
    resolveBone(P, b); }
  // the head: at the neck's point, looking along its heading (down the body on the ground), the hit's jolt to one side
  { const b = BI.head, dx = pts[NB * 3] - pts[0], dy = pts[NB * 3 + 1] - pts[1], bx = pts[0] - pts[3], by = pts[1] - pts[4], w = clamp01(tr.rear * 1.6 + (e.cobraCoilAt ? 1 : 0));
    const fx = bx + (dx - bx) * w + hit * .12 * tr.hitSide * -Math.sin(yaw), fy = by + (dy - by) * w + hit * .12 * tr.hitSide * Math.cos(yaw), fz = -.04 - .1 * clamp01(tr.open) * (1 - tr.rear) - (dead ? .05 : 0);
    placeAt(P, b, pts[0], pts[1], pts[2]); aimWorld(P, b, 0, fx, fy, fz, 0, 0, 1); resolveBone(P, b); }
  setEuler(P, BI.jaw, 0, COBRA_JAW.jawMax * clamp01(tr.open), 0); resolveBone(P, BI.jaw);
  // the fangs: folded back along the roof while it is shut, swinging forward and down as the jaw opens (a beat behind it)
  tr.fang = first || reduce || !(dt > 0) ? cobraFangOut(tr.open) : tr.fang + (cobraFangOut(tr.open) - tr.fang) * Math.min(1, dt * COBRA_JAW.lag);
  for (let k = 0; k < 2; k++) { const b = FANG_BONES[k]; setEuler(P, b, 0, (COBRA_JAW.erect - COBRA_JAW.fold) * (1 - tr.fang), 0); P.scl[b] = .7 + .3 * tr.fang; resolveBone(P, b); }
  // the tongue: out now and then while the mouth is shut (and flickering through the gaze)
  { const shut = tr.open < .15 && !dead, flick = shut && !reduce && (Math.sin(t * G.tongue.every + (Number(e.id) || 0)) > G.tongue.show || name === "hypno"), wag = flick ? Math.sin(t * 40) * .25 : 0;
    setEuler(P, BI.tongue, wag, 0, 0); setOffset(P, BI.tongue, flick ? .06 : -.16, 0, 0); P.scl[BI.tongue] = flick ? 1 : .2; resolveBone(P, BI.tongue); }
  // the hood: each leaf's two bones on their neck points, folded flat down its sides, opening as it rears
  { const H = tr.hood, fold = G.hood.fold * (1 - H), c = Math.cos(fold), sn = Math.sin(fold), wr = P.wr, scl = G.hood.shut + (1 - G.hood.shut) * H;
    for (let k = 0; k < 4; k++) { const sd = k < 2 ? -1 : 1, hb = SI[G.hood.at[k & 1]], q = hb * 9, s = Math.hypot(wr[q], wr[q + 1], wr[q + 2]) || 1, b = HOOD_BONES[k];
      const f0 = wr[q] / s, f1 = wr[q + 1] / s, f2 = wr[q + 2] / s, r0 = wr[q + 3] / s, r1 = wr[q + 4] / s, r2 = wr[q + 5] / s, u0 = wr[q + 6] / s, u1 = wr[q + 7] / s, u2 = wr[q + 8] / s;
      // the leaf's outward direction: the neck's side, laid back along its nape by the fold (the ribs fold back); the bone's r axis is that times the side
      const dx = (r0 * sd * c + u0 * sn) * sd, dy = (r1 * sd * c + u1 * sn) * sd, dz = (r2 * sd * c + u2 * sn) * sd;
      AX[0] = f1 * dz - f2 * dy; AX[1] = f2 * dx - f0 * dz; AX[2] = f0 * dy - f1 * dx; // u = f x r
      setWorldAxes(P, b, f0, f1, f2, dx, dy, dz, AX[0], AX[1], AX[2]); placeAt(P, b, P.wp[hb * 3], P.wp[hb * 3 + 1], P.wp[hb * 3 + 2]);
      P.scl[b] = scl; resolveBone(P, b); } }
  writeSkin(P);
  const F = tr.frame, life = dead ? Math.max(0, 1 - death * 2) : 1, pulse = reduce ? 0 : .5 + .5 * Math.sin(t * 6);
  F.emitK[0] = life * (.45 + (GAZE[name] || 0) * (.8 + .2 * pulse)); F.emitK[1] = life * (VENOM.has(name) ? 1.6 + .4 * pulse : .2); F.emitK[2] = 0; F.emitK[3] = 0;
  F.emitA[0] = 1; F.emitA[1] = 1; F.emitA[2] = 1; F.emitA[3] = 1;
  F.tier = env.tier || "full"; F.mesh = cobraMesh(F.tier); F.skin = P.skin; F.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .7) / .3) : 1);
  F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8 + Math.max(0, hit) * .4;
  F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = yaw; F.scale = S; F.air = 0; F.shadow = 1; F.phase = name; F.contact = 0; F.cloud = false;
  return F;
}
export const cobraBone = (tr, name) => { const i = BI[name]; return [tr.pose.wp[i * 3], tr.pose.wp[i * 3 + 1], tr.pose.wp[i * 3 + 2]]; };
