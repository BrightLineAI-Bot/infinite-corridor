// The Skylands' host in Close View (sky-angels.ts: the Sixfold Herald, the Fourfaced Warden, the Vigil Wheel, the Lotus Votary and the
// Cloudbearer; Tim, 2026-12-26: "rework their Close View bodies so they look better"). Solid skinned bodies on the shared beast rig
// (close-view-beast-rig.ts), drawn in their own slots (close-view-beasts.ts SKY_HOST_SLOT) so a round of them never takes a world beast's.
// What the budget is spent on: wings of layered feathers (long primaries, secondaries, gold coverts over them) so their silhouettes read;
// eyes as real discs that glow (an ivory sclera, a gold iris, a dark pupil; emissive channel 1, blinking by a brief fade); the Warden's
// four faces built out large enough to read across a room; the Wheel's rings as true tori with eyes set on their rims; halo and glow cards
// behind the heads (channel 3, dithered through); fires and flame rings lit from within (channel 2). Idle motion: wings breathe, rings
// turn, arms sway, trunks swing and ears fan. Reduced Motion holds all of it still (wings at rest, rings set, no blink); the moves still
// pose (a wing sweep, a raised hand, curled trunks).
// Meshes are built once per kind and tier and cached (bounded); a frame writes only the bones. No allocation per frame.
import { defineSkeleton, createPose, resetPose, setEuler, resolveBone, writeSkin, meshBuilder, clamp01, smooth, TIER_DETAIL } from "./close-view-beast-rig.ts";
import { SKY_HOST_KINDS } from "./sky-angels.ts";

const TAU = Math.PI * 2;
// Emissive channels: 1 the eyes, 2 fire and flame rings, 3 halo and glow cards (dithered through), 4 the Wheel's rims.
export const HOST_CV = Object.freeze({
  triangles: Object.freeze({ full: 2600, balanced: 1600, low: 950 }), // one body, each tier (the lemurs' own; a beast's: 5000 / 3000 / 1200)
  scale: Object.freeze({ sixfoldHerald: 1.15, fourfacedWarden: 1.15, vigilWheel: 1.1, lotusVotary: 1.15, cloudbearer: 1 }), // Close View size over the standard view's
  hover: Object.freeze({ sixfoldHerald: .35, fourfacedWarden: .25, vigilWheel: .35, lotusVotary: .25, cloudbearer: 0 }),
  breathe: Object.freeze({ rate: 1.6, wing: .12, bob: .05 }), spin: Object.freeze([.7, -.55, .9]), blink: Object.freeze({ every: 3.4, ms: 140 }),
  halo: .42, deathMs: 1400, turn: 6,
});
// (a shade deeper and warmer than their standard-view paint: the grand islands are ivory marble under a bright haze, and the bodies must
// stand off them)
const C = Object.freeze({ ivory: 0xe4d2ac, ivoryDeep: 0xbfa274, gold: 0xd09526, goldLight: 0xf2c14e, deep: 0x4a3418, fire: 0xffd27a, white: 0xfffaf0,
  card: 0xfff1c4, pupil: 0x1e1206, iris: 0xe39a22, tan: 0xcd9c60, bronze: 0xa06c28, pink: 0xe8b4aa, crimson: 0xa82450, pale: 0xe2d8c4 });

// ---------------------------------------------------------------- shared primitives (bone-local [f, r, u])
let DET = 1; // the tier's detail while a mesh is built (hostMesh): every primitive's sides scale with it
const q = (n, min = 3) => Math.max(min, Math.round(n * (DET >= .9 ? 1 : DET >= .6 ? .7 : .45)));
const nrm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function basis(n) { n = nrm(n); const h = Math.abs(n[2]) < .9 ? [0, 0, 1] : [1, 0, 0], a = nrm(crs(h, n)), b = crs(n, a); return [n, a, b]; }
const P3 = (c, a, b, x, y) => [c[0] + a[0] * x + b[0] * y, c[1] + a[1] * x + b[1] * y, c[2] + a[2] * x + b[2] * y];
// A flat disc facing `n` (two-sided unless `one`): radius `r` (ellipse `ry` across), `seg` sides.
function disc(M, c, n, r, seg, hex, emit = 0, one = false, ry = r) {
  const [N, A, B] = basis(n); M.color(hex, emit); seg = q(seg, 4);
  for (const s of one ? [1] : [1, -1]) { const ctr = M.vertex(c[0], c[1], c[2], N[0] * s, N[1] * s, N[2] * s), ring = [];
    for (let k = 0; k < seg; k++) { const t = k / seg * TAU, p = P3(c, A, B, Math.cos(t) * r, Math.sin(t) * ry); ring.push(M.vertex(p[0], p[1], p[2], N[0] * s, N[1] * s, N[2] * s)); }
    for (let k = 0; k < seg; k++) { const k2 = (k + 1) % seg; s > 0 ? M.tri(ctr, ring[k], ring[k2]) : M.tri(ctr, ring[k2], ring[k]); } }
}
// An eye that glows: sclera, iris and pupil, each a little proud of the last, facing `n` (one-sided: it is seen from its front).
function eye(M, c, n, r, seg) { if (DET < .6) { disc(M, c, n, r * 1.1, 5, C.white, 1, true, r * .8); disc(M, [c[0] + nrm(n)[0] * r * .1, c[1] + nrm(n)[1] * r * .1, c[2] + nrm(n)[2] * r * .1], n, r * .4, 4, C.pupil, 0, true); return; } const N = nrm(n), o = (d) => [c[0] + N[0] * d, c[1] + N[1] * d, c[2] + N[2] * d];
  disc(M, c, N, r * 1.25, seg, C.white, 1, true, r * .85); disc(M, o(r * .06), N, r * .62, Math.max(5, seg - 2), C.iris, 1, true); disc(M, o(r * .12), N, r * .2, 5, C.pupil, 0, true, r * .5); }
// A torus about `axis` through `c`: ring radius R, tube radius r.
function torus(M, c, axis, R, r, segR, segr, hex, emit = 0, arc = 1) {
  segR = q(segR, 8); segr = q(segr, 3); const [N, A, B] = basis(axis), rows = []; M.color(hex, emit); const open = arc < 1, nR = open ? segR + 1 : segR;
  for (let i = 0; i < nR; i++) { const t = i / segR * TAU * arc, ca = Math.cos(t), sa = Math.sin(t), dir = [A[0] * ca + B[0] * sa, A[1] * ca + B[1] * sa, A[2] * ca + B[2] * sa], row = [];
    for (let k = 0; k < segr; k++) { const q = k / segr * TAU, cq = Math.cos(q), sq = Math.sin(q), nn = [dir[0] * cq + N[0] * sq, dir[1] * cq + N[1] * sq, dir[2] * cq + N[2] * sq];
      row.push(M.vertex(c[0] + dir[0] * R + nn[0] * r, c[1] + dir[1] * R + nn[1] * r, c[2] + dir[2] * R + nn[2] * r, nn[0], nn[1], nn[2])); }
    rows.push(row); }
  for (let i = 0; i < (open ? segR : nR); i++) { const a = rows[i], b = rows[(i + 1) % nR]; for (let k = 0; k < segr; k++) { const k2 = (k + 1) % segr; M.tri(a[k], b[k], b[k2]); M.tri(a[k], b[k2], a[k2]); } }
}
// A feather (or a petal): a two-sided leaf from `b` along unit `d`, `len` long and `w` wide, lying in the plane with normal `n`.
function leaf(M, b, d, n, len, w, hex, emit = 0) {
  const s = nrm(crs(n, d)), p = (t, x) => [b[0] + d[0] * len * t + s[0] * w * x, b[1] + d[1] * len * t + s[1] * w * x, b[2] + d[2] * len * t + s[2] * w * x];
  const pts = DET < .6 ? [p(0, 0), p(.4, .85), p(1, 0), p(.4, -.85)] : [p(0, 0), p(.3, .9), p(.75, .7), p(1, 0), p(.75, -.7), p(.3, -.9)]; M.color(hex, emit); M.poly(pts); M.poly(pts, true);
}
// A wing of layered feathers in the bone's r-u plane on side `s` (+1 the creature's right): an arm out from the root at `arm` (radians
// from the side toward up), primaries hanging from it, then secondaries and gold coverts laid over them; eyes on the primaries.
function wing(M, s, arm, reach, len, n, detail, eyes, eyeR) {
  const layers = detail >= .9 ? 3 : detail >= .6 ? 2 : 1, out = [];
  const L = (k, count, l, f, hex) => { for (let i = 0; i < count; i++) { const t = .1 + .9 * i / Math.max(1, count - 1), a = arm - (1 - t) * 1.75 - .1, base = [f, s * Math.cos(arm) * reach * t, Math.sin(arm) * reach * t], d = [0, s * Math.cos(a), Math.sin(a)];
    leaf(M, base, d, [1, 0, 0], l * (.42 + .58 * t), l * .17, hex); if (k === 0 && eyes && i % 2 === 0 && out.length < eyes) out.push([f + .012, base[1] + d[1] * l * (.42 + .58 * t) * .55, base[2] + d[2] * l * (.42 + .58 * t) * .55]); } };
  L(0, Math.max(4, Math.round(n * (layers > 1 ? 1 : .8))), len, -.02, C.ivory);
  if (layers > 1) L(1, Math.max(3, Math.round(n * .85)), len * .62, 0, C.ivoryDeep);
  if (layers > 2) L(2, Math.max(3, Math.round(n * .7)), len * .32, .02, C.gold);
  for (const c of out) eye(M, c, [1, 0, 0], eyeR, detail >= .9 ? 9 : 6);
}
const cone = (M, at, F, len, r, seg, hex, emit) => { M.color(hex, emit); M.lathe({ at, F, rings: [[0, r], [len, 0]], seg, minSeg: 4, caps: false }); };

// ---------------------------------------------------------------- the five bodies
const RIGS = {
  sixfoldHerald: {
    bones: [["root", null, [0, 0, 0]], ["body", "root", [0, 0, 1]], ["halo", "body", [0, 0, .72]], ["wingL", "body", [-.05, -.12, .3]], ["wingR", "body", [-.05, .12, .3]],
      ["faceL", "body", [.06, -.06, .42]], ["faceR", "body", [.06, .06, .42]], ["footL", "body", [.03, -.05, -.2]], ["footR", "body", [.03, .05, -.2]]],
    build(M, d) {
      M.bone("halo"); disc(M, [-.12, 0, -.2], [1, 0, 0], .5, d >= .9 ? 18 : 10, C.card, 3, true); torus(M, [0, 0, 0], [0, 0, 1], .26, .024, d >= .9 ? 20 : 12, d >= .6 ? 5 : 3, C.goldLight, 2);
      M.bone("body").color(C.gold, 2).lathe({ at: [0, 0, -.55], F: [0, 0, 1], rings: [[0, 0], [.12, .1], [.4, .16], [.75, .15], [.96, .09], [1.14, 0]], seg: 12, minSeg: 6 });
      M.color(C.white, 2).ellipsoid({ at: [.06, 0, -.05], radius: [.08, .08, .3], F: [0, 0, 1], U: [1, 0, 0], rings: 4, seg: 8, minSeg: 5 });
      for (let i = 0; i < (d >= .6 ? 8 : 4); i++) { const a = i / 8 * TAU, y = Math.sin(a) * .15; cone(M, [Math.cos(a) * .12, y, .25 + (i % 2) * .15], [Math.cos(a) * .4, Math.sin(a) * .5, 1], .24, .04, 5, C.fire, 2); } // tongues
      for (const [b, s] of [["wingL", -1], ["wingR", 1]]) { M.bone(b); wing(M, s, .5, .62, .72, 7, d, d >= .6 ? 4 : 2, .05); }
      for (const [b, s] of [["faceL", -1], ["faceR", 1]]) { M.bone(b); for (let i = 0; i < (d >= .6 ? 4 : 3); i++) { const a = 1.25 + i * .22; leaf(M, [.02 + i * .008, 0, 0], nrm([.25, -s * Math.cos(a), Math.sin(a)]), [1, 0, 0], .42 - i * .05, .075, i % 2 ? C.ivoryDeep : C.ivory); } eye(M, [.07, -s * .1, .2], [1, 0, 0], .04, 7); eye(M, [.06, -s * .05, .3], [1, 0, 0], .035, 6); }
      for (const [b, s] of [["footL", -1], ["footR", 1]]) { M.bone(b); for (let i = 0; i < (d >= .6 ? 4 : 3); i++) { const a = -1.3 - i * .18; leaf(M, [.01 + i * .008, 0, 0], nrm([.15, -s * Math.cos(a) * .6, Math.sin(a)]), [1, 0, 0], .5 - i * .05, .07, i % 2 ? C.ivoryDeep : C.ivory); } eye(M, [.06, s * .02, -.22], [1, 0, 0], .035, 6); }
    },
  },
  fourfacedWarden: {
    bones: [["root", null, [0, 0, 0]], ["body", "root", [0, 0, .85]], ["head", "body", [0, 0, .47]], ["wingL", "body", [-.04, -.15, .25]], ["wingR", "body", [-.04, .15, .25]], ["wheel", "body", [0, 0, -.45]], ["wheel2", "body", [0, 0, -.45]]],
    build(M, d) {
      M.bone("body").color(C.bronze).ellipsoid({ at: [0, 0, 0], radius: [.2, .2, .3], rings: 5, seg: 10, minSeg: 6 });
      for (const s of [-1, 1]) for (let i = 0; i < (d >= .6 ? 5 : 3); i++) { const a = -1.15 - i * .14; leaf(M, [.12, s * .06, .26], nrm([.35, -s * Math.cos(a) * .5, Math.sin(a)]), [1, 0, 0], .55 - i * .04, .08, i % 2 ? C.ivoryDeep : C.ivory); } // the lower pair, mantling
      M.bone("head").color(C.ivory).ellipsoid({ at: [0, 0, 0], radius: [.17, .17, .15], rings: 5, seg: 10, minSeg: 6 });
      // the cat, to the front: a gold muzzle, a mane of flame, three eyes
      M.color(C.gold).ellipsoid({ at: [.15, 0, -.04], radius: [.08, .1, .07], rings: 3, seg: 8, minSeg: 5 }); M.color(C.deep).box({ at: [.22, 0, -.07], size: [.01, .03, .012] });
      for (let i = 0; i < (d >= .6 ? 10 : 6); i++) { const a = i / (d >= .6 ? 10 : 6) * TAU; cone(M, [.1, Math.cos(a) * .15, Math.sin(a) * .14], [.1, Math.cos(a), Math.sin(a)], .16, .035, 4, C.fire, 2); }
      eye(M, [.19, -.055, .04], [1, 0, 0], .032, 7); eye(M, [.19, .055, .04], [1, 0, 0], .032, 7); eye(M, [.18, 0, .1], [1, 0, 0], .028, 6);
      // the raptor, to its left: a long hooked beak and its eye
      M.color(C.pale).lathe({ at: [.02, -.15, .01], F: [.1, -1, -.15], rings: [[0, .06], [.12, .045], [.22, .02], [.26, 0]], seg: 7, minSeg: 5 }); cone(M, [.03, -.4, -.03], [0, -.3, -1], .07, .02, 4, C.pale, 0); eye(M, [.06, -.15, .07], [.3, -1, 0], .03, 6);
      // the bull, to its right: a brass snout and three horns
      M.color(0xc9a256).ellipsoid({ at: [.03, .17, -.04], radius: [.08, .1, .07], rings: 3, seg: 8, minSeg: 5 }); eye(M, [.06, .15, .07], [.3, 1, 0], .03, 6);
      for (const [r, u, k] of [[.6, 1, .3], [1, .4, .32], [.8, -.2, .26]]) { M.color(C.goldLight).lathe({ at: [0, .13, .07], F: [.05, r, u], rings: [[0, .03], [k * .6, .022], [k, 0]], seg: 6, minSeg: 4 }); }
      // the mask, looking back: smooth, mouthless, its eyes closed
      M.color(C.pale).ellipsoid({ at: [-.13, 0, .02], radius: [.06, .13, .12], rings: 3, seg: 8, minSeg: 5 }); for (const s of [-1, 1]) M.color(C.deep).box({ at: [-.19, s * .045, .05], size: [.004, .025, .004] });
      for (const [b, s] of [["wingL", -1], ["wingR", 1]]) { M.bone(b); wing(M, s, 1.05, .5, .62, 6, d, d >= .6 ? 3 : 2, .045); }
      M.bone("wheel"); torus(M, [0, 0, 0], [1, 0, 0], .3, .035, d >= .9 ? 22 : 14, d >= .6 ? 6 : 4, C.gold); for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI; M.color(C.gold).box({ at: [0, 0, 0], F: [0, Math.cos(a), Math.sin(a)], U: [1, 0, 0], size: [.28, .01, .01] }); }
      for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; eye(M, [.04, Math.cos(a) * .3, Math.sin(a) * .3], [1, 0, 0], .04, 6); }
      M.bone("wheel2"); torus(M, [0, 0, 0], [0, 1, 0], .25, .028, d >= .9 ? 18 : 12, d >= .6 ? 5 : 3, C.goldLight);
    },
  },
  vigilWheel: {
    bones: [["root", null, [0, 0, 0]], ["core", "root", [0, 0, 1]], ["halo", "core", [0, 0, 0]], ["ring0", "core", [0, 0, 0]], ["ring1", "core", [0, 0, 0]], ["ring2", "core", [0, 0, 0]]],
    build(M, d) {
      const sr = d >= .9 ? 28 : d >= .6 ? 20 : 14, st = d >= .9 ? 7 : d >= .6 ? 5 : 4, es = d >= .9 ? 9 : 6;
      M.bone("halo"); disc(M, [-.22, 0, 0], [1, 0, 0], 1.0, d >= .9 ? 22 : 12, C.card, 3, true);
      for (let i = 0; i < (d >= .6 ? 12 : 6); i++) { const a = i / (d >= .6 ? 12 : 6) * TAU; M.color(C.card, 3).box({ at: [-.21, Math.cos(a) * .95, Math.sin(a) * .95], F: [0, Math.cos(a), Math.sin(a)], U: [1, 0, 0], size: [.25, .008, .004] }); } // rays
      M.bone("core").color(C.white, 2).ellipsoid({ at: [0, 0, 0], radius: [.17, .17, .17], rings: 5, seg: 10, minSeg: 6 });
      for (let i = 0; i < 3; i++) cone(M, [0, (i - 1) * .06, .14], [0, (i - 1) * .2, 1], .3 - Math.abs(i - 1) * .1, .05, 5, C.fire, 2);
      eye(M, [.17, 0, 0], [1, 0, 0], .1, es + 2);
      const rimEyes = (bone, axis, R, n, rim) => { M.bone(bone); const [N, A, B] = basis(axis); torus(M, [0, 0, 0], axis, R, .055, sr, st, C.gold, rim);
        for (let i = 0; i < n; i++) { const t = (i + .3) / n * TAU, dir = [A[0] * Math.cos(t) + B[0] * Math.sin(t), A[1] * Math.cos(t) + B[1] * Math.sin(t), A[2] * Math.cos(t) + B[2] * Math.sin(t)];
          for (const s of [1, -1]) eye(M, [dir[0] * R + N[0] * .05 * s, dir[1] * R + N[1] * .05 * s, dir[2] * R + N[2] * .05 * s], [N[0] * s, N[1] * s, N[2] * s], .055, es); } };
      rimEyes("ring0", [1, 0, 0], .66, d >= .6 ? 6 : 4, 4); rimEyes("ring1", [0, 1, 0], .54, d >= .6 ? 5 : 3, 0); rimEyes("ring2", [0, 0, 1], .44, d >= .6 ? 4 : 3, 0);
    },
  },
  lotusVotary: {
    bones: [["root", null, [0, 0, 0]], ["body", "root", [0, 0, .78]], ["head", "body", [0, 0, .67]], ["halo", "body", [-.12, 0, .6]],
      ...[-1, 1].flatMap((s) => [0, 1, 2, 3].map((i) => [`arm${s < 0 ? "L" : "R"}${i}`, "body", [0, s * .15, .48]]))],
    build(M, d) {
      M.bone("body"); for (let i = 0; i < (d >= .6 ? 10 : 6); i++) { const a = i / (d >= .6 ? 10 : 6) * TAU; leaf(M, [Math.cos(a) * .08, Math.sin(a) * .08, -.33], nrm([Math.cos(a), Math.sin(a), .5]), [-Math.sin(a), Math.cos(a), 0], .34, .13, i % 2 ? C.pink : C.ivory); } // the lotus
      for (let i = 0; i < (d >= .6 ? 6 : 4); i++) { const a = (i + .5) / (d >= .6 ? 6 : 4) * TAU; leaf(M, [Math.cos(a) * .05, Math.sin(a) * .05, -.3], nrm([Math.cos(a), Math.sin(a), 1.4]), [-Math.sin(a), Math.cos(a), 0], .22, .09, C.gold); }
      M.color(C.tan).lathe({ at: [0, 0, -.26], F: [0, 0, 1], rings: [[0, .28], [.08, .27], [.13, .13], [.42, .16], [.52, .1], [.6, 0]], seg: 12, minSeg: 6 }); torus(M, [.0, 0, .25], [0, 0, 1], .15, .015, 12, 4, C.gold);
      M.bone("head").color(C.tan).ellipsoid({ at: [0, 0, 0], radius: [.12, .12, .14], rings: 4, seg: 9, minSeg: 6 });
      M.color(C.gold).lathe({ at: [0, 0, .1], F: [0, 0, 1], rings: [[0, .12], [.05, .11], [.05, .085], [.12, .08], [.12, .055], [.24, 0]], seg: 8, minSeg: 5 });
      eye(M, [.115, -.045, .02], [1, 0, 0], .022, 6); eye(M, [.115, .045, .02], [1, 0, 0], .022, 6);
      M.bone("halo"); disc(M, [-.03, 0, 0], [1, 0, 0], .7, d >= .9 ? 18 : 10, C.card, 3, true); torus(M, [0, 0, 0], [1, 0, 0], .72, .04, d >= .9 ? 26 : 16, d >= .6 ? 5 : 3, C.goldLight, 2);
      for (let i = 0; i < (d >= .6 ? 14 : 7); i++) { const a = i / (d >= .6 ? 14 : 7) * TAU; cone(M, [0, Math.cos(a) * .74, Math.sin(a) * .74], [0, Math.cos(a), Math.sin(a)], .17, .035, 4, C.fire, 2); }
      const ARMS = [[1.3, "blades"], [.72, "bow"], [.12, "lamp"], [-.45, "noose"]];
      for (const s of [-1, 1]) ARMS.forEach(([a, what], i) => {
        const dir = [0, s * Math.cos(a), Math.sin(a)], h = [dir[0] * .62, dir[1] * .62, dir[2] * .62]; M.bone(`arm${s < 0 ? "L" : "R"}${i}`).color(C.tan).lathe({ at: [0, 0, 0], F: dir, rings: [[0, .045], [.3, .04], [.56, .03], [.6, 0]], seg: 6, minSeg: 4, caps: false });
        if (d >= .6) torus(M, [dir[0] * .45, dir[1] * .45, dir[2] * .45], dir, .034, .009, 8, 3, C.gold); M.color(C.tan).ellipsoid({ at: h, radius: [.05, .05, .05], rings: d >= .6 ? 3 : 2, seg: 6, minSeg: 4 }); eye(M, [h[0] + .05, h[1], h[2]], [1, 0, 0], .028, 6);
        if (what === "blades") M.color(C.white).box({ at: [h[0], h[1] + dir[1] * .18, h[2] + dir[2] * .18], F: dir, U: [1, 0, 0], size: [.17, .025, .006] });
        else if (what === "bow") torus(M, h, [1, 0, 0], .17, .011, 12, 3, C.goldLight, 0, .45);
        else if (what === "lamp") { M.color(C.gold).lathe({ at: [h[0], h[1], h[2] + .04], F: [0, 0, 1], rings: [[0, .07], [.03, .05], [.03, 0]], seg: 7, minSeg: 4 }); cone(M, [h[0], h[1], h[2] + .07], [0, 0, 1], .16, .04, 5, C.fire, 2); }
        else torus(M, [h[0], h[1] + dir[1] * .12, h[2] + dir[2] * .12], [1, 0, 0], .08, .01, 10, 3, C.card, 3);
      });
    },
  },
  cloudbearer: {
    bones: [["root", null, [0, 0, 0]], ["body", "root", [0, 0, 1]], ["head", "body", [.78, 0, .05]], ["earL", "body", [.55, -.32, .16]], ["earR", "body", [.55, .32, .16]],
      ["trunk0", "head", [.24, -.09, -.08]], ["trunk1", "head", [.26, 0, -.06]], ["trunk2", "head", [.24, .09, -.08]], ["tip0", "trunk0", [.12, -.03, -.4]], ["tip1", "trunk1", [.14, 0, -.45]], ["tip2", "trunk2", [.12, .03, -.4]],
      ["legFL", "body", [.42, -.32, -.38]], ["legFR", "body", [.42, .32, -.38]], ["legBL", "body", [-.48, -.32, -.38]], ["legBR", "body", [-.48, .32, -.38]], ["tail", "body", [-.88, 0, .08]], ["pavilion", "body", [-.2, 0, .5]]],
    build(M, d) {
      M.bone("body").color(C.ivory).ellipsoid({ at: [0, 0, 0], radius: [.92, .55, .5], rings: d >= .6 ? 7 : 4, seg: d >= .6 ? 14 : 10, minSeg: 8 });
      M.color(C.gold).ellipsoid({ at: [-.12, 0, .14], radius: [.66, .57, .4], rings: d >= .6 ? 4 : 3, seg: d >= .6 ? 12 : 8, minSeg: 6 }); // the caparison, over its back
      for (const s of [-1, 1]) for (const x of [-.45, -.12, .2]) { const c = [x, s * .58, .1]; disc(M, c, [0, s, .15], .08, d >= .6 ? 10 : 6, C.crimson, 0, true); void 0; for (let i = 0; i < (d >= .9 ? 6 : 0); i++) { const a = i / 6 * TAU; disc(M, [c[0] + Math.cos(a) * .055, c[1] + s * .012, c[2] + Math.sin(a) * .055], [0, s, .15], .022, 5, C.white, 0, true); } }
      for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .4; M.bone("pavilion").color(C.card, 3).bolt({ at: [0, 0, 0], points: [[Math.cos(a) * .35, Math.sin(a) * .35, 0], [Math.cos(a) * .3, Math.sin(a) * .3, .25], [Math.cos(a) * .12, Math.sin(a) * .12, .42], [0, 0, .46]], width: .015 }); }
      torus(M, [0, 0, .6], [0, 0, 1], .3, .02, d >= .9 ? 20 : 12, d >= .6 ? 4 : 3, C.goldLight, 3);
      M.bone("head").color(C.ivory).ellipsoid({ at: [.02, 0, 0], radius: [.3, .3, .32], rings: 5, seg: 10, minSeg: 6 }); disc(M, [.27, 0, .2], [1, 0, .3], .05, 6, C.goldLight, 1, true);
      for (const s of [-1, 1]) eye(M, [.2, s * .22, .08], [.4, s, 0], .045, 7);
      for (const s of [-1, 1]) for (const [r, u, k] of [[.28, .1, .5], [.36, -.08, .55], [.22, -.28, .45]]) { const F = nrm([1, s * r, u]); M.color(C.pale).lathe({ at: [.2, s * .1, -.1], F, rings: [[0, .045], [k * .4, .035], [k * .85, .015], [k, 0]], seg: 6, minSeg: 4 }); if (d >= .9) torus(M, [.2 + F[0] * k * .25, s * .1 + F[1] * k * .25, -.1 + F[2] * k * .25], F, .038, .01, 8, 3, C.gold); } // six tusks
      for (let i = 0; i < 3; i++) { M.bone(`trunk${i}`).color(C.ivory).lathe({ at: [0, 0, 0], F: [.25, (i - 1) * .06, -1], rings: [[0, .085], [.25, .07], [.42, .06]], seg: 8, minSeg: 5, caps: false });
        M.bone(`tip${i}`).color(C.ivory).lathe({ at: [0, 0, 0], F: [.35, (i - 1) * .05, -1], rings: [[0, .06], [.25, .045], [.34, .03], [.36, 0]], seg: 7, minSeg: 5 }); }
      for (const [b, s] of [["earL", -1], ["earR", 1]]) { M.bone(b); disc(M, [-.06, s * .08, 0], [.2, s, 0], .38, d >= .9 ? 14 : 8, C.ivory, 0, false, .42); if (d >= .6) torus(M, [-.06, s * .085, 0], [.2, s, 0], .32, .012, d >= .6 ? 16 : 10, 3, C.gold);
        for (const [y, u] of [[.15, .12], [.0, -.08], [-.12, .15]]) eye(M, [-.06 + y * .2, s * .1, u], [.2, s, 0], .045, 6); }
      for (const b of ["legFL", "legFR", "legBL", "legBR"]) { M.bone(b).color(C.ivory).lathe({ at: [0, 0, 0], F: [0, 0, -1], rings: [[0, .19], [.45, .17], [.58, .18], [.62, 0]], seg: 10, minSeg: 6 }); if (d >= .6) torus(M, [0, 0, -.5], [0, 0, 1], .18, .022, 12, 4, C.gold); }
      M.bone("tail").color(C.ivory).lathe({ at: [0, 0, 0], F: [-.3, 0, -1], rings: [[0, .03], [.45, .015], [.5, 0]], seg: 5, minSeg: 4 });
    },
  },
};
export const HOST_SKELETONS = Object.freeze(Object.fromEntries(Object.entries(RIGS).map(([k, R]) => [k, defineSkeleton(R.bones.map(([name, parent, at]) => ({ name, parent, at })))])));
// the bind offsets above are each bone's offset from its parent: defineSkeleton adds them up
const MESHES = new Map();
export function hostMesh(kind, tier = "full") {
  const key = `${kind}:${tier}`; let m = MESHES.get(key); if (m) return m;
  const R = RIGS[kind]; if (!R) return null; DET = TIER_DETAIL[tier] ?? 1; const M = meshBuilder(HOST_SKELETONS[kind], DET); R.build(M, DET); DET = 1; m = M.done();
  MESHES.set(key, m); if (MESHES.size > 20) MESHES.delete(MESHES.keys().next().value); return m;
}
export const HOST_CV_KINDS = Object.freeze(Object.keys(RIGS));
void SKY_HOST_KINDS;

// ---------------------------------------------------------------- a frame
export function createHostTrack(kind) {
  const sk = HOST_SKELETONS[kind];
  return { kind, pose: createPose(sk), bi: sk.index, at: NaN, yaw: NaN, deathAt: null, walk: 0, px: NaN, py: NaN, wind: 0, strike: 0,
    frame: { kind, tier: "full", mesh: null, skin: null, boneCount: sk.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, phase: "", contact: 0, cloud: false } };
}
const ARM_ORDER = Object.freeze({ blades: 0, bow: 1, lamp: 2, noose: 3 });
function E(P, bi, name, yaw, pitch, roll) { const i = bi[name]; if (i !== undefined) setEuler(P, i, yaw, pitch, roll); } // a local turn; the bones are resolved once, parents first, after the pose
export function sampleHost(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, dead = !!env.dead, kind = tr.kind, H = HOST_CV, S = Math.max(.25, Math.min(5, Number(env.scale) || 1)) * (H.scale[kind] || 1);
  const dt = Number.isFinite(tr.at) ? Math.min(.1, Math.max(0, (now - tr.at) / 1000)) : 0; tr.at = now;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / H.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, s = e.pack, att = s?.attack || "", ph = s?.phase || "";
  const windWant = att && ph === "windup" ? 1 : 0, strikeWant = att && ph && ph !== "windup" && ph !== "recover" ? 1 : att && ph === "recover" ? .5 : 0;
  const ease = (cur, to, r) => reduce || !(dt > 0) ? to : cur + (to - cur) * Math.min(1, dt * r); tr.wind = ease(tr.wind, windWant, 8); tr.strike = ease(tr.strike, strikeWant, 10);
  const w = tr.wind, k = tr.strike;
  // facing: at the Wayfarer (its eyes' direction), else where it moves, else its standard-view side
  const mx = Number.isFinite(tr.px) ? env.x - tr.px : 0, my = Number.isFinite(tr.py) ? env.y - tr.py : 0, moving = Math.hypot(mx, my) > .002 && Math.hypot(mx, my) < 1.5; tr.px = env.x; tr.py = env.y;
  let want = Number.isFinite(e.angelLookX) && (e.angelLookX || e.angelLookY) ? Math.atan2(e.angelLookY, e.angelLookX) : moving ? Math.atan2(my, mx) : e.facingX < 0 ? Math.PI : 0;
  if (att === "tuskCharge" && s?.data?.aim) want = Math.atan2(s.data.aim.y, s.data.aim.x);
  if (!Number.isFinite(tr.yaw)) tr.yaw = want; if (!dead) tr.yaw += Math.atan2(Math.sin(want - tr.yaw), Math.cos(want - tr.yaw)) * Math.min(1, reduce ? 1 : dt * H.turn);
  tr.walk = moving && !reduce ? tr.walk + dt * 5 : tr.walk;
  const P = tr.pose, bi = tr.bi, br = Math.sin(t * H.breathe.rate * TAU / 2), fall = dead ? smooth(death / .6) : 0;
  resetPose(P); setEuler(P, bi.root, tr.yaw, 0, 0); P.scl[bi.root] = S; resolveBone(P, bi.root, env.x, env.y, env.z + (H.hover[kind] || 0) * S * (1 - fall));
  if (kind === "sixfoldHerald") {
    P.off[bi.body * 3 + 2] = br * H.breathe.bob - fall * .6; E(P, bi, "body", 0, fall * .5, 0); E(P, bi, "halo", reduce ? 0 : t * .4, 0, 0);
    const flap = br * H.breathe.wing + (att === "wingSweep" ? -1.1 * k + .5 * w : att ? .3 * w : 0);
    for (const [n, sd] of [["wingL", -1], ["wingR", 1]]) E(P, bi, n, sd * (att === "wingSweep" ? -.8 * k : 0), 0, -sd * flap);
    const part = (att === "heraldLance" || att === "kindlingRing" || att === "lanceHalo") ? .45 * w + .25 * k : 0;
    for (const [n, sd] of [["faceL", -1], ["faceR", 1]]) E(P, bi, n, -sd * part, 0, sd * part * .6);
    for (const [n, sd] of [["footL", -1], ["footR", 1]]) E(P, bi, n, 0, 0, sd * br * .04);
  } else if (kind === "fourfacedWarden") {
    P.off[bi.body * 3 + 2] = br * H.breathe.bob - fall * .4; E(P, bi, "body", 0, att === "wheelCharge" ? .25 * k : 0, 0);
    E(P, bi, "head", 0, (att === "wardenGaze" || att === "eyeBeam") ? -.12 * w : 0, 0);
    const flap = br * H.breathe.wing * .8 + (att === "wheelCharge" ? .5 * k : att ? -.3 * w : 0); for (const [n, sd] of [["wingL", -1], ["wingR", 1]]) E(P, bi, n, 0, 0, -sd * flap);
    E(P, bi, "wheel", 0, 0, reduce ? 0 : t * (att === "wheelCharge" ? 9 : 1.4)); E(P, bi, "wheel2", reduce ? 0 : t * .8, 0, 0);
  } else if (kind === "vigilWheel") {
    P.off[bi.core * 3 + 2] = br * H.breathe.bob - fall * .8; E(P, bi, "core", 0, 0, 0); E(P, bi, "halo", 0, 0, reduce ? 0 : t * .15);
    const fast = 1 + 1.5 * (w + k), sp = H.spin; E(P, bi, "ring0", 0, 0, reduce ? .3 : t * sp[0] * fast); E(P, bi, "ring1", 0, reduce ? .5 : t * sp[1] * fast, .25); E(P, bi, "ring2", reduce ? .2 : t * sp[2] * fast, .3, 0);
  } else if (kind === "lotusVotary") {
    P.off[bi.body * 3 + 2] = br * H.breathe.bob - fall * .4; E(P, bi, "body", 0, 0, 0); E(P, bi, "head", 0, 0, 0); E(P, bi, "halo", 0, 0, reduce ? 0 : t * .2);
    const hand = att === "votaryArms" ? ARM_ORDER[s?.data?.arm] ?? -1 : -1;
    for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) { const lift = i === hand ? .45 * w + .2 * k : 0, sway = Math.sin(t * 1.3 + i * 1.7 + sd) * .07; E(P, bi, `arm${sd < 0 ? "L" : "R"}${i}`, 0, -lift * .4, -sd * (sway + lift)); }
  } else if (kind === "cloudbearer") {
    const rear = att === "islandStomp" ? .28 * w - .1 * k : 0, charge = att === "tuskCharge" ? .12 * (w + k) : 0;
    P.off[bi.body * 3 + 2] = (reduce ? 0 : Math.abs(Math.sin(tr.walk)) * .03) - fall * .3; E(P, bi, "body", 0, -rear + charge, fall * .2);
    E(P, bi, "head", 0, charge * 1.5 - rear * .5, 0);
    for (const [n, sd] of [["earL", -1], ["earR", 1]]) E(P, bi, n, -sd * (br * .12 + .1 * w), 0, 0);
    const curl = att === "trunkSweep" ? -.9 * w + 1.2 * k : att ? -.5 * w : 0;
    for (let i = 0; i < 3; i++) { const sway = reduce ? 0 : Math.sin(t * 1.1 + i * 1.3) * .12; E(P, bi, `trunk${i}`, (att === "trunkSweep" ? (k - .5) * .8 : 0) + sway * .5, curl * .5 + sway, 0); E(P, bi, `tip${i}`, 0, curl * .8 + sway, 0); }
    for (const [n, ph0] of [["legFL", 0], ["legBR", 0], ["legFR", Math.PI], ["legBL", Math.PI]]) E(P, bi, n, 0, reduce ? 0 : Math.sin(tr.walk + ph0) * .3 * (moving ? 1 : 0) + rear * (n.startsWith("legF") ? -1.4 : .3), 0);
    E(P, bi, "tail", 0, reduce ? 0 : Math.sin(t * 2) * .2, 0); E(P, bi, "pavilion", 0, 0, 0);
  }
  for (let i = 1; i < P.skeleton.count; i++) resolveBone(P, i); // parents first (the skeleton is stored so)
  writeSkin(P);
  const F = tr.frame, life = dead ? Math.max(0, 1 - death * 1.4) : 1, B = H.blink, blink = !reduce && !dead && ((now + (e.id?.length || 3) * 977) % (B.every * 1000)) < B.ms;
  F.emitK[0] = life * (1.15 + .35 * (w + k)); F.emitK[1] = life * (1.2 + .5 * (w + k)) * (reduce ? 1 : .9 + .1 * Math.sin(now / 160)); F.emitK[2] = life * (1 + .4 * w); F.emitK[3] = life * (.9 + .8 * (w + k));
  F.emitA[0] = blink ? .15 : 1; F.emitA[1] = 1; F.emitA[2] = H.halo * life; F.emitA[3] = 1;
  F.tier = env.tier || "full"; F.mesh = hostMesh(kind, F.tier); F.skin = P.skin; F.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .5) / .5) : 1);
  F.hit = clamp01(Number(e.hitFlash) || 0) * .8; F.x = env.x; F.y = env.y; F.z = env.z; F.yaw = tr.yaw; F.scale = S; F.shadow = 1; F.air = (H.hover[kind] || 0) * S; F.phase = att ? `${att}:${ph}` : dead ? "death" : "idle"; F.contact = 0; F.cloud = true;
  return F;
}
