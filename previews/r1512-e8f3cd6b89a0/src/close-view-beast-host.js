// The Skylands' host in Close View (sky-angels.ts: the Vane Lantern, the Mask Totem, the Crooked Orrery, the Threadwright and the
// Carillon Strider; Tim, 2026-12-26: "rework their Close View bodies so they look better", then: strange, original, only loosely
// inspired). Solid skinned bodies on the shared beast rig (close-view-beast-rig.ts), drawn in their own slots (close-view-beasts.ts
// SKY_HOST_SLOT) so a round of them never takes a world beast's. What the budget is spent on: the Lantern's twelve curved blades, each on
// its own hinge; the Totem's prism with four masks built out of its sides and two great stone hands; the Orrery's square, triangle and
// oval as swept tubes with lenses at their corners and jointed callipers; the Threadwright's spindle, eight two-jointed arms with their
// tools and glowing threads stretched between its hands (skinned across two bones, so they stretch as the arms move); the Strider's
// three bells on six stilts with clappers hanging from its mouth. Eyes and lenses are real discs that glow (an ivory sclera, a gold iris,
// a dark pupil; emissive channel 1, blinking by a brief fade); glow cards and threads (channel 3, dithered through); fire, white cores
// and the light in a bell's mouth (channel 2). Idle motion: blades breathe, the prism turns, hoops tumble, arms sway, stilts walk.
// Reduced Motion holds all of it still (blades at rest, hoops set, no blink); the moves still pose (a fan of blades, a raised arm, a
// clapper swung).
// Polish (2026-12-26): light baked into the vertex colours (bakeTone), keeled pointed blades gold inside, the Threadwright's shears on
// their own hinges (open on the wind-up, shut on the cut), the Totem's hands planting and shoving, the Strider's clappers flung across.
// Meshes are built once per kind and tier and cached (bounded); a frame writes only the bones. No allocation per frame.
import { defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, writeSkin, meshBuilder, clamp01, smooth, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1512-e8f3cd6b89a0";
import { SKY_HOST_KINDS } from "./sky-angels.js?v=r1512-e8f3cd6b89a0";

const TAU = Math.PI * 2;
// Emissive channels: 1 the eyes and lenses, 2 fire, white cores and the light in a bell's mouth, 3 glow cards and threads (dithered through), 4 the Orrery's square.
export const HOST_CV = Object.freeze({
  triangles: Object.freeze({ full: 2600, balanced: 1600, low: 950 }), // one body, each tier (the lemurs' own; a beast's: 5000 / 3000 / 1200)
  scale: Object.freeze({ sixfoldHerald: 1.15, fourfacedWarden: 1.15, vigilWheel: 1.1, lotusVotary: 1.15, cloudbearer: .85 }), // Close View size over the standard view's
  hover: Object.freeze({ sixfoldHerald: .35, fourfacedWarden: .25, vigilWheel: .35, lotusVotary: .25, cloudbearer: 0 }),
  breathe: Object.freeze({ rate: 1.6, wing: .12, bob: .05 }), spin: Object.freeze([.7, -.55, .9]), blink: Object.freeze({ every: 3.4, ms: 140 }),
  halo: .42, deathMs: 1400, turn: 6,
});
// (a shade deeper and warmer than their standard-view paint: the grand islands are ivory marble under a bright haze, and the bodies must
// stand off them)
const C = Object.freeze({ bladeIn: 0xc08a3a, bladeOut: 0xf0e2c2, ivory: 0xe4d2ac, ivoryDeep: 0xbfa274, gold: 0xd09526, goldLight: 0xf2c14e, deep: 0x4a3418, fire: 0xffd27a, white: 0xfffaf0,
  card: 0xfff1c4, pupil: 0x1e1206, iris: 0xe39a22, tan: 0xcd9c60, bronze: 0xa06c28, pink: 0xe8b4aa, crimson: 0xa82450, pale: 0xe2d8c4, stone: 0xd6c8a6, moonShade: 0xd8c79e, limb: 0xd9bf8c });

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

// ---------------------------------------------------------------- more primitives
// A tube swept round (or along) a polyline of bone-local points, its rings square to the path and turned about `n` (the loop's plane
// normal, or any steady hint), radius `r`, `segr` sides.
function loopTube(M, pts, n, r, segr, hex, emit = 0, closed = true) {
  segr = q(segr, 3); M.color(hex, emit); const rows = [], N = pts.length;
  for (let i = 0; i < N; i++) { const a = pts[closed ? (i - 1 + N) % N : Math.max(0, i - 1)], b = pts[closed ? (i + 1) % N : Math.min(N - 1, i + 1)], t = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), s = nrm(crs(t, n)), u = crs(s, t), row = [];
    for (let k = 0; k < segr; k++) { const th = k / segr * TAU, cx = Math.cos(th), sx = Math.sin(th), d = [s[0] * cx + u[0] * sx, s[1] * cx + u[1] * sx, s[2] * cx + u[2] * sx]; row.push(M.vertex(pts[i][0] + d[0] * r, pts[i][1] + d[1] * r, pts[i][2] + d[2] * r, d[0], d[1], d[2])); }
    rows.push(row); }
  for (let i = 0; i < (closed ? N : N - 1); i++) { const A = rows[i], B = rows[(i + 1) % N]; for (let k = 0; k < segr; k++) { const k2 = (k + 1) % segr; M.tri(A[k], B[k], B[k2]); M.tri(A[k], B[k2], A[k2]); } }
}
// A glowing thread between two bones (model bind space ends `a` on bone `ba`, `b` on bone `bb`): two crossed ribbons, both sides, whose
// far ends ride the second bone, so it stretches as the arms move.
function thread(M, a, b, ba, bb, w, hex, emit) {
  M.color(hex, emit); const d = nrm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
  for (const s of [nrm(crs(d, [0, 0, 1])), nrm(crs(d, crs(d, [0, 0, 1])))]) { const v = (p, k, wt) => M.vertexBlend(p[0] + s[0] * w * k, p[1] + s[1] * w * k, p[2] + s[2] * w * k, 0, 0, 1, ba, bb, wt, hex);
    const A0 = v(a, -1, 0), A1 = v(a, 1, 0), B0 = v(b, -1, 1), B1 = v(b, 1, 1); M.tri(A0, A1, B1); M.tri(A0, B1, B0); M.tri(A0, B1, A1); M.tri(A0, B0, B1); }
}
const bindAt = (bone, kind) => { const sk = HOST_SKELETONS[kind], i = sk.index[bone]; return [sk.bindWorld[i * 3], sk.bindWorld[i * 3 + 1], sk.bindWorld[i * 3 + 2]]; };
// A local rotation of `a` radians about the unit axis (x, y, z) (Rodrigues; stored by columns f, r, u).
function setAxisAngle(P, i, x, y, z, a) {
  const c = Math.cos(a), s = Math.sin(a), t = 1 - c, m = P.rot, o = i * 9;
  m[o] = t * x * x + c; m[o + 1] = t * x * y + s * z; m[o + 2] = t * x * z - s * y;
  m[o + 3] = t * x * y - s * z; m[o + 4] = t * y * y + c; m[o + 5] = t * y * z + s * x;
  m[o + 6] = t * x * z + s * y; m[o + 7] = t * y * z - s * x; m[o + 8] = t * z * z + c;
}

// ---------------------------------------------------------------- the five bodies
// The Vane Lantern: twelve blades, each on its own hinge at the cap (`b0`..`b11`), curving down round the lens to close as a cage; they
// open by turning about their own tangent. A lens on each blade, the great one in a gold ring at the centre, a glow card behind it.
const LANTERN_CV = Object.freeze({ blades: 12, drop: 1.48, bulge: .56, width: .12, keel: .028 });
const bladePoint = (phi, t) => { const r = .07 + LANTERN_CV.bulge * Math.sin(Math.PI * t) * (1 - .18 * t); return [Math.cos(phi) * r, Math.sin(phi) * r, -LANTERN_CV.drop * t]; };
// The Threadwright's arms (the right four; the left mirror them): the angle of the hand from the shoulder (radians from the side toward
// up), the tool. The upper arm rises from the shoulder, the forearm falls to the hand: jointed like a long-legged insect's.
const WEAVER_ARMS = Object.freeze([[1.2, "blades"], [.66, "bow"], [.1, "lamp"], [-.46, "noose"]]);
const WEAVER_CV = Object.freeze({ shoulder: Object.freeze([0, .13, .3]), upper: .5, fore: .56, up: .6, down: .55, shear: .3 });
const weaverDirs = (a, s) => [[0, s * Math.cos(a + WEAVER_CV.up), Math.sin(a + WEAVER_CV.up)], [0, s * Math.cos(a - WEAVER_CV.down), Math.sin(a - WEAVER_CV.down)]];
// The Carillon Strider: six stilt legs round the great bell's lip, each a thigh rising to a high knee and a shin falling to a gold point.
const CARILLON_CV = Object.freeze({ legs: 6, hip: .56, knee: Object.freeze([1.0, .58]), foot: Object.freeze([1.12, -1.2]) });
const legDir = (i) => (i + .5) / CARILLON_CV.legs * TAU;
const RIGS = {
  sixfoldHerald: {
    bones: [["root", null, [0, 0, 0]], ["body", "root", [0, 0, 1.05]], ["cap", "body", [0, 0, .74]], ...Array.from({ length: 12 }, (_, i) => [`b${i}`, "cap", [0, 0, 0]]), ["drop", "body", [0, 0, -.86]]],
    build(M, d) {
      M.bone("body"); disc(M, [-.14, 0, 0], [1, 0, 0], .62, d >= .9 ? 18 : 10, C.card, 3, true); // the light it holds, a card behind the lens
      torus(M, [0, 0, 0], [1, 0, 0], .22, .046, d >= .9 ? 22 : 12, d >= .6 ? 5 : 3, C.gold); M.color(C.white, 2).ellipsoid({ at: [-.02, 0, 0], radius: [.06, .19, .19], rings: 3, seg: 10, minSeg: 6 });
      eye(M, [.07, 0, 0], [1, 0, 0], .15, d >= .9 ? 12 : 8); eye(M, [-.08, 0, 0], [-1, 0, 0], .11, 7); // the lens, both ways
      for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; M.color(C.goldLight).box({ at: [0, Math.cos(a) * .11, .45 + Math.sin(a) * .02], F: [0, Math.cos(a) * .2, 1], U: [1, 0, 0], size: [.27, .008, .008] }); } // fine stays from the cap
      M.bone("cap").color(C.gold).lathe({ at: [0, 0, -.05], F: [0, 0, 1], rings: [[0, .18], [.06, .17], [.12, .1], [.3, 0]], seg: 12, minSeg: 6 });
      for (let i = 0; i < 3; i++) M.color(C.goldLight).ellipsoid({ at: [0, 0, .36 + i * .1], radius: [.022, .022, .022], rings: 2, seg: 5, minSeg: 4 }); // a thread of beads that ends on nothing
      const nS = d >= .9 ? 7 : d >= .6 ? 5 : 4, eyesPer = d >= .6 ? 2 : 1;
      for (let i = 0; i < LANTERN_CV.blades; i++) { const phi = (i + .5) / LANTERN_CV.blades * TAU, tau = [-Math.sin(phi), Math.cos(phi), 0]; M.bone(`b${i}`);
        const strip = (w0, off, hex, emit = 0, keel = 0, inner = hex) => { M.color(hex, emit); const L = [], R = [], K = [];
          for (let j = 0; j <= nS; j++) { const t = j / nS, c = bladePoint(phi, t), c2 = bladePoint(phi, Math.min(1, t + .02)), c1 = bladePoint(phi, Math.max(0, t - .02)), tg = nrm([c2[0] - c1[0], c2[1] - c1[1], c2[2] - c1[2]]), n0 = nrm(crs(tg, tau)), w = w0 * Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(.06, t))), .55);
            const p = [c[0] + n0[0] * off, c[1] + n0[1] * off, c[2] + n0[2] * off]; L.push([p[0] - tau[0] * w, p[1] - tau[1] * w, p[2]]); R.push([p[0] + tau[0] * w, p[1] + tau[1] * w, p[2]]); K.push([p[0] + n0[0] * keel * w / w0, p[1] + n0[1] * keel * w / w0, p[2] + n0[2] * keel * w / w0]); }
          for (let j = 0; j < nS; j++) for (const quad of keel ? [[L[j], K[j], K[j + 1], L[j + 1]], [K[j], R[j], R[j + 1], K[j + 1]]] : [[L[j], R[j], R[j + 1], L[j + 1]]]) { M.color(inner, emit).poly(quad); M.color(hex, emit).poly(quad, true); } }; // (the flipped face is the outside)
        strip(LANTERN_CV.width, 0, i % 2 ? C.ivory : C.bladeOut, 0, d >= .6 ? LANTERN_CV.keel : 0, C.bladeIn); strip(LANTERN_CV.width * .22, .012 + (d >= .6 ? LANTERN_CV.keel : 0), C.gold); // the blade, its gold spine
        for (const t of eyesPer > 1 ? [.42, .72] : [.6]) { const c = bladePoint(phi, t), o = nrm([Math.cos(phi), Math.sin(phi), .25]); eye(M, [c[0] + o[0] * .02, c[1] + o[1] * .02, c[2] + o[2] * .02], o, .045, d >= .9 ? 8 : 6); } }
      M.bone("drop").color(C.gold).lathe({ at: [0, 0, .08], F: [0, 0, -1], rings: [[0, .07], [.06, .06], [.22, 0]], seg: 8, minSeg: 4 });
    },
  },
  fourfacedWarden: {
    bones: [["root", null, [0, 0, 0]], ["body", "root", [0, 0, .98]], ["orbit", "root", [0, 0, 1.05]], ["handL", "orbit", [0, -.82, -.1]], ["handR", "orbit", [0, .82, .28]]],
    build(M, d) {
      const H = .74, A = .3;
      M.bone("body").color(C.pale).box({ at: [0, 0, 0], size: [A, A, H], bevel: .1 });
      M.color(C.gold); for (const z of [-H + .06, H - .08]) M.box({ at: [0, 0, z], size: [A + .015, A + .015, .025] }); // gold bands
      M.color(C.ivoryDeep); for (const z of [-.16, .5]) M.box({ at: [0, 0, z], size: [A + .006, A + .006, .012] }); // carved grooves
      M.color(C.stone).lathe({ at: [0, 0, -H], F: [0, 0, -1], rings: [[0, A * 1.35], [.3, 0]], seg: 4, minSeg: 4, phase: Math.PI / 4, smooth: false }); // the point it turns on
      M.color(C.gold).box({ at: [0, 0, H + .04], size: [A + .05, A + .05, .04] }); M.color(C.goldLight).box({ at: [0, 0, H + .12], size: [A * .7, A * .7, .045] }); M.color(C.gold).lathe({ at: [0, 0, H + .16], F: [0, 0, 1], rings: [[0, A * .55], [.2, 0]], seg: 4, minSeg: 4, phase: Math.PI / 4, smooth: false }); // the stepped cap
      const es = d >= .9 ? 8 : 6, face = (N) => [N[0] * (A + .012), N[1] * (A + .012)], up = [0, 0, 1], mz = .2;
      // the moon (+f): a pale disc, a shadow across it, two eyes
      { const N = [1, 0, 0], [fx, fy] = face(N); disc(M, [fx, fy, mz], N, .235, d >= .9 ? 16 : 10, 0xf7f0dc, 0, true); disc(M, [fx + .006, fy + .07, mz - .01], N, .18, d >= .9 ? 12 : 8, C.moonShade, 0, true, .17); eye(M, [fx + .012, fy - .075, mz + .04], N, .056, es); eye(M, [fx + .012, fy + .055, mz + .04], N, .05, es); }
      // the keyhole (+r): a gold plate, a dark keyhole, one eye in its round part
      { const N = [0, 1, 0], [fx, fy] = face(N); M.color(C.gold).box({ at: [fx, fy, mz], F: [0, 1, 0], U: [0, 0, 1], size: [.012, .17, .22] }); disc(M, [fx, fy + .014, mz + .06], N, .075, 10, C.deep, 0, true); { const key = [[fx - .04, fy + .015, mz + .03], [fx - .07, fy + .015, mz - .14], [fx + .07, fy + .015, mz - .14], [fx + .04, fy + .015, mz + .03]]; M.color(C.deep).poly(key); M.poly(key, true); } eye(M, [fx, fy + .02, mz + .06], N, .05, es); }
      // the shell (-f): a spiral cone standing out of the stone, three small eyes round it
      { const N = [-1, 0, 0], [fx, fy] = face(N); M.color(0xefe2c2).lathe({ at: [fx, fy, mz], F: [-1, 0, .25], rings: [[0, .18], [.08, .15], [.16, .1], [.24, .05], [.3, 0]], seg: 10, minSeg: 6 });
        for (const [t, rr] of [[.05, .17], [.13, .125], [.21, .075]]) torus(M, [fx - t, fy, mz + t * .25], [-1, 0, .25], rr, .012, 12, 3, C.gold); for (const [y, z] of [[-.17, .12], [.17, .08], [0, -.12]]) eye(M, [fx - .012, fy + y, mz + z], N, .03, es); }
      // the bell (-r): a bell standing out of the side, its mouth dark, a crack that glows
      { const N = [0, -1, 0], [fx, fy] = face(N); M.color(0xe6d2a0).lathe({ at: [fx, fy, mz], F: N, rings: [[0, .08], [.06, .09], [.12, .13], [.16, .2], [.18, .2]], seg: 12, minSeg: 6, caps: false }); disc(M, [fx, fy - .13, mz], N, .17, 10, C.deep, 0, true); disc(M, [fx, fy - .12, mz], N, .1, 8, C.fire, 2, true);
        M.color(C.fire, 2).bolt({ at: [0, 0, 0], points: [[fx + .1, fy - .1, mz + .02], [fx + .12, fy - .06, mz + .06], [fx + .1, fy - .03, mz + .1]], width: .008 }); }
      for (const N of [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0]]) { const T = [-N[1], N[0], 0], [fx, fy] = face(N); for (let k = -1; k <= 1; k++) eye(M, [fx + T[0] * k * .1, fy + T[1] * k * .1, -.3], N, .028, 6); } // a tally of three small eyes under each mask
      for (const [b, s] of [["handL", -1], ["handR", 1]]) { M.bone(b).color(C.stone).box({ at: [0, 0, 0], size: [.07, .17, .17], bevel: .2 });
        for (let i = 0; i < 4; i++) M.box({ at: [.01, (i - 1.5) * .085, .23 + (i === 1 || i === 2 ? .03 : 0)], size: [.055, .036, .09], bevel: .2 });
        M.ellipsoid({ at: [.02, -s * .2, .02], radius: [.05, .06, .11], rings: 3, seg: 6, minSeg: 4 }); torus(M, [0, 0, -.19], [0, 0, 1], .12, .032, 12, 4, C.gold);
        eye(M, [.075, 0, .02], [1, 0, 0], .055, es); eye(M, [-.075, 0, .02], [-1, 0, 0], .045, 6); } // an eye in each palm, one on its back
    },
  },
  vigilWheel: {
    bones: [["root", null, [0, 0, 0]], ["core", "root", [0, 0, 1.08]], ["glow", "core", [0, 0, 0]], ["hoop0", "core", [0, 0, 0]], ["hoop1", "core", [0, 0, 0]], ["hoop2", "core", [0, 0, 0]],
      ["arm0", "hoop0", [0, .55, .55]], ["fore0", "arm0", [0, .3, .3]], ["arm1", "hoop1", [.59, 0, -.34]], ["fore1", "arm1", [.32, 0, -.25]], ["arm2", "hoop2", [-.47, -.29, 0]], ["fore2", "arm2", [-.25, -.35, .05]]],
    build(M, d) {
      const es = d >= .9 ? 9 : 6, st = d >= .9 ? 7 : d >= .6 ? 5 : 4;
      M.bone("glow"); disc(M, [-.24, 0, 0], [1, 0, 0], .75, d >= .9 ? 20 : 12, C.card, 3, true);
      M.bone("core").color(C.fire, 2).lathe({ at: [0, 0, -.36], F: [0, 0, 1], rings: [[0, 0], [.36, .31], [.72, 0]], seg: 4, minSeg: 4, smooth: false }); torus(M, [0, 0, 0], [0, 0, 1], .3, .022, 14, 3, C.bronze); eye(M, [.24, 0, 0], [1, 0, 0], .17, es + 3); eye(M, [-.24, 0, 0], [-1, 0, 0], .12, es); // a faceted core, alight, a lens each way
      const lensAt = (c, n) => { M.color(C.gold).ellipsoid({ at: c, radius: [.065, .065, .065], rings: 2, seg: 6, minSeg: 4 }); for (const s of [1, -1]) eye(M, [c[0] + n[0] * .06 * s, c[1] + n[1] * .06 * s, c[2] + n[2] * .06 * s], [n[0] * s, n[1] * s, n[2] * s], .082, s > 0 ? es : 6); };
      // the square (in the r-u plane), the triangle (in the f-u plane), the long oval (flat in f-r)
      M.bone("hoop0"); { const r = .58, P = [[0, r, r], [0, -r, r], [0, -r, -r], [0, r, -r]]; loopTube(M, P, [1, 0, 0], .06, st, C.gold, 4); for (const p of P) lensAt(p, [1, 0, 0]); }
      M.bone("hoop1"); { const r = .68, P = [0, 1, 2].map((k) => { const a = k / 3 * TAU - Math.PI / 2; return [Math.cos(a) * r, 0, -Math.sin(a) * r]; }); loopTube(M, P, [0, 1, 0], .052, st, C.goldLight, 0); for (let k = 0; k < 3; k++) { lensAt(P[k], [0, 1, 0]); const m = P[(k + 1) % 3]; lensAt([(P[k][0] + m[0]) / 2, 0, (P[k][2] + m[2]) / 2], [0, 1, 0]); } }
      M.bone("hoop2"); { const n = d >= .6 ? 24 : 14, P = Array.from({ length: n }, (_, i) => { const a = i / n * TAU; return [Math.cos(a) * .78, Math.sin(a) * .36, 0]; }); loopTube(M, P, [0, 0, 1], .052, st, C.gold, 0); for (let i = 0; i < 4; i++) lensAt(P[Math.round(i * n / 4) % n], [0, 0, 1]); }
      // thin jointed arms with callipers, one from each hoop
      for (const [a, f, dir] of [["arm0", "fore0", [0, .3, .3]], ["arm1", "fore1", [.32, 0, -.25]], ["arm2", "fore2", [-.25, -.35, .05]]]) { const L = Math.hypot(...dir), D = nrm(dir);
        M.bone(a).color(C.bronze).lathe({ at: [0, 0, 0], F: D, rings: [[0, .032], [L, .022]], seg: 5, minSeg: 4, caps: false }); M.color(C.goldLight).ellipsoid({ at: dir, radius: [.035, .035, .035], rings: 2, seg: 6, minSeg: 4 });
        const D2 = nrm([D[0] + (a === "arm1" ? 0 : .3), D[1] + (a === "arm1" ? .4 : 0), D[2] - .2]); M.bone(f).color(C.bronze).lathe({ at: [0, 0, 0], F: D2, rings: [[0, .022], [.34, .013]], seg: 5, minSeg: 4, caps: false });
        const tip = [D2[0] * .34, D2[1] * .34, D2[2] * .34], side = nrm(crs(D2, [0, 0, 1])); for (const s of [-1, 1]) M.color(C.goldLight).box({ at: [tip[0] + D2[0] * .05 + side[0] * s * .025, tip[1] + D2[1] * .05 + side[1] * s * .025, tip[2] + D2[2] * .05], F: D2, U: [0, 0, 1], size: [.08, .01, .01] }); }
    },
  },
  lotusVotary: {
    bones: [["root", null, [0, 0, 0]], ["body", "root", [0, 0, 1.12]], ["whorl", "body", [0, 0, -.38]],
      ...[-1, 1].flatMap((s) => WEAVER_ARMS.flatMap(([a], i) => { const S = WEAVER_CV.shoulder, up = weaverDirs(a, s)[0], L = WEAVER_CV.upper, nm = `${s < 0 ? "L" : "R"}${i}`; const dn = weaverDirs(a, s)[1], F = WEAVER_CV.fore; return [[`arm${nm}`, "body", [S[0], s * S[1], S[2] - i * .07]], [`fore${nm}`, `arm${nm}`, [up[0] * L, up[1] * L, up[2] * L]],
        ...(i === 0 ? ["a", "b"].map((ab) => [`shear${nm}${ab}`, `fore${nm}`, [dn[0] * (F + .05), dn[1] * (F + .05), dn[2] * (F + .05)]]) : [])]; }))],
    build(M, d) {
      M.bone("body").color(C.ivory).lathe({ at: [0, 0, -.72], F: [0, 0, 1], rings: [[0, 0], [.22, .14], [.5, .25], [.72, .26], [1.02, .17], [1.42, 0]], seg: 14, minSeg: 7 }); // the spindle, a long double point
      for (const [z, r] of d >= .6 ? [[-.2, .225], [.06, .26], [.32, .21]] : [[.06, .26]]) torus(M, [0, 0, z], [0, 0, 1], r, .014, 12, 3, C.gold); // thread wound on it
      for (const z of [.36, .02, -.3]) { eye(M, [Math.sqrt(Math.max(0, .26 * .26 - (z * .3) ** 2)) * .92, 0, z], [1, 0, .1], z === .02 ? .07 : .05, d >= .9 ? 9 : 6); eye(M, [-.24, 0, z], [-1, 0, .1], .045, 6); } // three down its front, three down its back
      M.bone("whorl"); torus(M, [0, 0, 0], [0, 0, 1], .3, .035, d >= .9 ? 16 : 10, d >= .6 ? 4 : 3, C.gold); M.color(C.goldLight).lathe({ at: [0, 0, -.02], F: [0, 0, 1], rings: [[0, .3], [.04, .3]], seg: 12, minSeg: 6, caps: false });
      const es = d >= .9 ? 8 : 6, hands = {};
      for (const s of [-1, 1]) WEAVER_ARMS.forEach(([a, what], i) => {
        const nm = `${s < 0 ? "L" : "R"}${i}`, [up, dn] = weaverDirs(a, s), L = WEAVER_CV.upper, F = WEAVER_CV.fore;
        M.bone(`arm${nm}`).color(C.tan).lathe({ at: [0, 0, 0], F: up, rings: [[0, .047], [L * .5, .038], [L, .03]], seg: 6, minSeg: 4, caps: false });         M.bone(`fore${nm}`).color(C.gold).ellipsoid({ at: [0, 0, 0], radius: [.045, .045, .045], rings: 2, seg: 6, minSeg: 4 }); M.color(C.limb).lathe({ at: [0, 0, 0], F: dn, rings: [[0, .028], [F * .7, .022], [F, .018]], seg: 6, minSeg: 4, caps: false });
        const h = [dn[0] * F, dn[1] * F, dn[2] * F]; eye(M, [h[0] + .04, h[1], h[2]], [1, 0, 0], .042, es); M.color(C.gold).ellipsoid({ at: h, radius: [.035, .045, .045], rings: 2, seg: 6, minSeg: 4 }); // a lens at the wrist
        const o = [h[0] + dn[0] * .05, h[1] + dn[1] * .05, h[2] + dn[2] * .05];
        if (what === "blades") { if (d >= .6) M.color(C.gold).ellipsoid({ at: o, radius: [.03, .03, .03], rings: 2, seg: 5, minSeg: 4 }); // the shears' pivot; each blade on its own hinge (shear..a/b), opening and snapping shut
          for (const ab of ["a", "b"]) { M.bone(`shear${nm}${ab}`); leaf(M, [0, 0, 0], dn, [1, 0, 0], .3, .035, C.white); if (d >= .6) M.color(C.bronze).box({ at: [-dn[0] * .04, -dn[1] * .04, -dn[2] * .04], F: dn, U: [1, 0, 0], size: [.04, .012, .012] }); } }
        else if (what === "bow") { M.color(C.gold).lathe({ at: o, F: dn, rings: [[0, 0], [.08, .045], [.16, .045], [.26, 0]], seg: 6, minSeg: 4, rs: .55 }); M.color(C.card, 3).box({ at: [o[0] + dn[0] * .34, o[1] + dn[1] * .34, o[2] + dn[2] * .34], F: dn, U: [1, 0, 0], size: [.1, .006, .006] }); } // a shuttle, its thread running on
        else if (what === "lamp") { M.color(C.fire, 2).ellipsoid({ at: [o[0], o[1], o[2] + .06], radius: [.065, .065, .065], rings: 3, seg: 8, minSeg: 5 }); if (d >= .6) for (let k = 0; k < 2; k++) { const ax = [Math.cos(k * 1.6), Math.sin(k * 1.6), .5]; torus(M, [o[0], o[1], o[2] + .06], ax, .085, .009, 8, 3, 0xff9a2e, 2); } } // an ember knot
        else torus(M, [o[0] + dn[0] * .1, o[1] + dn[1] * .1, o[2] + dn[2] * .1], [1, 0, 0], .1, .011, 12, 3, C.card, 3, .85); // the snaring loop
        hands[nm] = h;
      });
      // the threads, hand to hand down each side and across its front (model bind space; each end rides its own arm)
      const W = (nm) => { const b = bindAt(`fore${nm}`, "lotusVotary"), h = hands[nm]; return [b[0] + h[0] + .03, b[1] + h[1], b[2] + h[2]]; };
      const pairs = [["L0", "L1"], ["L1", "L2"], ["L2", "L3"], ["R0", "R1"], ["R1", "R2"], ["R2", "R3"], ["L1", "R2"], ["R1", "L2"], ...(d >= .6 ? [["L0", "R3"], ["R0", "L3"]] : [])];
      for (const [a, b] of pairs) thread(M, W(a), W(b), `fore${a}`, `fore${b}`, .014, C.card, 2);
    },
  },
  cloudbearer: {
    bones: [["root", null, [0, 0, 0]], ["body", "root", [0, 0, 1.24]], ["bell2", "body", [0, 0, .56]], ["bell3", "bell2", [0, 0, .4]],
      ...Array.from({ length: 6 }, (_, i) => { const a = legDir(i), H = CARILLON_CV.hip, K = CARILLON_CV.knee; return [[`thigh${i}`, "body", [Math.cos(a) * H, Math.sin(a) * H, .06]], [`shin${i}`, `thigh${i}`, [Math.cos(a) * (K[0] - H), Math.sin(a) * (K[0] - H), K[1] - .06]]]; }).flat(),
      ...[-1, 0, 1].flatMap((s, i) => [[`clap${i}`, "body", [0, s * .22, .26]], [`clapEnd${i}`, `clap${i}`, [0, s * .06, -.5]]])],
    build(M, d) {
      const sg = d >= .9 ? 20 : 12, bell = (z0, rings, hex) => M.color(hex).lathe({ at: [0, 0, z0], F: [0, 0, 1], rings, seg: sg, minSeg: 8, caps: false });
      M.bone("body"); bell(0, [[0, .66], [.04, .64], [.12, .55], [.3, .45], [.48, .36], [.56, .3], [.62, .18], [.64, 0]], C.ivory);
      disc(M, [0, 0, .05], [0, 0, -1], .6, sg, C.deep, 0, true); disc(M, [0, 0, .12], [0, 0, -1], .3, 10, C.fire, 2, true); // its dark mouth, warm far up inside
      for (const [z, r] of d >= .6 ? [[.02, .66], [.2, .52], [.5, .35]] : [[.02, .66]]) torus(M, [0, 0, z], [0, 0, 1], r, z < .1 ? .034 : .022, sg, 3, z < .1 ? C.bronze : C.gold); // a heavy bronze lip
      for (const back of [0, Math.PI]) for (const k of [-1, 0, 1]) { const A = back + k * .55, n = [Math.cos(A), Math.sin(A), .35]; eye(M, [Math.cos(A) * .43, Math.sin(A) * .43, .33], n, .068, d >= .9 ? 9 : 6); } // eyes about its waist, three before, three behind
      M.bone("bell2"); bell(0, [[0, .37], [.04, .35], [.14, .29], [.28, .21], [.36, .14], [.4, 0]], C.ivory); torus(M, [0, 0, .02], [0, 0, 1], .37, .018, 16, 3, C.gold); eye(M, [.27, 0, .16], [1, 0, .3], .045, 7); eye(M, [-.27, 0, .16], [-1, 0, .3], .045, 6);
      for (const s of [-1, 1]) { M.color(C.goldLight).lathe({ at: [0, s * .3, .02], F: [0, s * .25, -1], rings: [[0, .012], [.14, .01]], seg: 4, minSeg: 4, caps: false }); M.color(C.ivory).ellipsoid({ at: [0, s * .34, -.15], radius: [.05, .05, .07], rings: 3, seg: 6, minSeg: 4 }); } // two small clappers on its rim
      M.bone("bell3"); bell(0, [[0, .2], [.05, .18], [.16, .12], [.24, .07], [.27, 0]], C.ivory); if (d >= .6) torus(M, [0, 0, .02], [0, 0, 1], .2, .014, 10, 3, C.gold); M.color(C.gold).ellipsoid({ at: [0, 0, .32], radius: [.05, .05, .05], rings: 3, seg: 7, minSeg: 5 }); torus(M, [0, 0, .42], [1, 0, 0], .05, .012, 8, 3, C.goldLight); // its knob, and a loop that holds nothing
      const K = CARILLON_CV.knee, Ft = CARILLON_CV.foot, Hh = CARILLON_CV.hip;
      for (let i = 0; i < 6; i++) { const a = legDir(i), ca = Math.cos(a), sa = Math.sin(a), up = [ca * (K[0] - Hh), sa * (K[0] - Hh), K[1] - .06], dn = [ca * (Ft[0] - K[0]), sa * (Ft[0] - K[0]), Ft[1] - K[1]], Lu = Math.hypot(...up), Ld = Math.hypot(...dn);
        M.bone(`thigh${i}`).color(C.ivory).lathe({ at: [0, 0, 0], F: nrm(up), rings: [[0, .056], [Lu * .5, .047], [Lu, .042]], seg: 8, minSeg: 5, caps: false });
        M.bone(`shin${i}`).color(C.gold).ellipsoid({ at: [0, 0, 0], radius: [.07, .07, .07], rings: 2, seg: 6, minSeg: 4 }); M.color(C.ivoryDeep).lathe({ at: [0, 0, 0], F: nrm(dn), rings: [[0, .042], [Ld * .85, .03], [Ld * .86, .045], [Ld, 0]], seg: 8, minSeg: 5, caps: false }); if (d >= .6) torus(M, [dn[0] * .85, dn[1] * .85, dn[2] * .85], nrm(dn), .05, .015, 8, 3, C.gold); }
      for (let i = 0; i < 3; i++) { M.bone(`clap${i}`).color(C.goldLight).lathe({ at: [0, 0, 0], F: [0, (i - 1) * .12, -1], rings: [[0, .028], [.5, .024]], seg: 6, minSeg: 4, caps: false });
        M.bone(`clapEnd${i}`).color(C.gold).ellipsoid({ at: [0, 0, 0], radius: [.04, .04, .04], rings: 2, seg: 6, minSeg: 4 }); M.color(C.goldLight).lathe({ at: [0, 0, 0], F: [0, 0, -1], rings: [[0, .024], [.24, .02]], seg: 6, minSeg: 4, caps: false });
        M.color(C.ivory).ellipsoid({ at: [0, 0, -.36], radius: [.12, .12, .15], rings: 3, seg: 8, minSeg: 5 }); if (d >= .6) torus(M, [0, 0, -.36], [0, 0, 1], .12, .016, 8, 3, C.bronze); } // heavy clappers
    },
  },
};
export const HOST_SKELETONS = Object.freeze(Object.fromEntries(Object.entries(RIGS).map(([k, R]) => [k, defineSkeleton(R.bones.map(([name, parent, at]) => ({ name, parent, at })))])));
// the bind offsets above are each bone's offset from its parent: defineSkeleton adds them up
// Baked light (once per mesh): the actor light is mostly the floor's flat light (close-view-gl.ts CLOSE_VIEW_ACTOR_LOOK form), which
// leaves ivory and gold as flat as the marble they stand on. So every unlit vertex is shaded here: faces turned down sink into a warm
// umber shadow, faces turned up keep their colour and catch a little sun, and the lower half of the body sits a shade deeper (the
// bright islands bounce light up, but not that much). Emissive parts (eyes, lenses, fire, glow) are left as they are.
const TONE = Object.freeze({ shadow: Object.freeze([.86, .74, .58]), low: .8, sun: 1.05, curve: 1, foot: .1 });
function bakeTone(m) {
  const N = m.normals, P = m.positions, S = m.skin, col = Float32Array.from(m.colors), T = TONE; let z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < m.vertexCount; i++) { const z = P[i * 3 + 2]; if (z < z0) z0 = z; if (z > z1) z1 = z; }
  for (let i = 0; i < m.vertexCount; i++) { if (S[i * 4 + 1] > .5) continue;
    const up = Math.pow(.5 + .5 * N[i * 3 + 2], T.curve), h = (P[i * 3 + 2] - z0) / Math.max(.01, z1 - z0), lift = (1 - T.foot * (1 - h));
    for (let c = 0; c < 3; c++) { const shade = T.shadow[c] * T.low, k = (shade + (T.sun - shade) * up) * lift; col[i * 3 + c] = Math.min(1, col[i * 3 + c] * k); } }
  return Object.freeze({ ...m, colors: col });
}
const MESHES = new Map();
export function hostMesh(kind, tier = "full") {
  const key = `${kind}:${tier}`; let m = MESHES.get(key); if (m) return m;
  const R = RIGS[kind]; if (!R) return null; DET = TIER_DETAIL[tier] ?? 1; const M = meshBuilder(HOST_SKELETONS[kind], DET); R.build(M, DET); DET = 1; m = bakeTone(M.done());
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
    P.off[bi.body * 3 + 2] = br * H.breathe.bob - fall * .6; E(P, bi, "body", 0, fall * .5, 0);
    // the blades: breathing a little open and shut; half open on a blaze for the lance and the fire; wide as a fan for the sweep
    const open = (reduce ? .1 : .1 + .07 * br) + (att === "wingSweep" ? .45 * w + 1.9 * k : att ? .55 * w + .25 * k : 0) + fall * .9;
    E(P, bi, "cap", att === "wingSweep" ? -.35 * w + 1.3 * k : 0, 0, 0); // the fan sweeps round: the whole cage turns on its hinges
    for (let i = 0; i < 12; i++) { const phi = (i + .5) / 12 * TAU, ripple = reduce ? 0 : Math.sin(t * 2.2 + i * .9) * .03; setAxisAngle(P, bi[`b${i}`], -Math.sin(phi), Math.cos(phi), 0, -(open + ripple)); }
    E(P, bi, "drop", 0, 0, 0); P.off[bi.drop * 3 + 2] = -open * .25;
  } else if (kind === "fourfacedWarden") {
    P.off[bi.body * 3 + 2] = br * H.breathe.bob - fall * .4; E(P, bi, "body", reduce ? .3 : t * .45, att === "wheelCharge" ? .2 * k : fall * .4, 0); // the prism turns slowly on its point
    // the hands circle it; for a move they come round to its sides and rise (the gaze and the beam) or shove forward (the run)
    const run = att === "wheelCharge", act = att ? Math.max(w, k) : 0, orbit = reduce ? 0 : -t * .7, shove = run ? .62 * k - .1 * w : 0, rise = att ? (run ? .34 * w - .3 * k : .22 * w + .1 * k) : 0;
    E(P, bi, "orbit", orbit * (1 - act), 0, 0); P.off[bi.orbit * 3 + 2] = br * .04 - fall * .5;
    for (const [n, sd] of [["handL", -1], ["handR", 1]]) { E(P, bi, n, sd * .2 * act, run ? .5 * w - 1.2 * k : 0, sd * (reduce ? 0 : Math.sin(t * .9 + sd) * .15)); setOffset(P, bi[n], shove, 0, rise + (reduce ? 0 : Math.sin(t * 1.3 + sd * 1.7) * .05)); }
  } else if (kind === "vigilWheel") {
    P.off[bi.core * 3 + 2] = br * H.breathe.bob - fall * .8; E(P, bi, "core", reduce ? 0 : t * .3, 0, 0); E(P, bi, "glow", 0, 0, 0);
    const fast = 1 + 1.5 * (w + k), sp = H.spin; // three hoops, three speeds, none of them agreeing
    E(P, bi, "hoop0", .5, .35, reduce ? .3 : t * sp[0] * fast); E(P, bi, "hoop1", -.6 + (reduce ? 0 : Math.sin(t * .4) * .3), reduce ? .5 : t * sp[1] * fast, .4); E(P, bi, "hoop2", reduce ? .2 : t * sp[2] * fast, .5 + (reduce ? 0 : Math.sin(t * .6) * .25), -.3);
    const reach = att ? .5 * w + .8 * k : 0; // the arms unfold to measure
    for (let i = 0; i < 3; i++) { const sw = reduce ? 0 : Math.sin(t * 1.2 + i * 2) * .15; E(P, bi, `arm${i}`, sw, -reach * .6, 0); E(P, bi, `fore${i}`, 0, -reach + sw, 0); }
  } else if (kind === "lotusVotary") {
    P.off[bi.body * 3 + 2] = br * H.breathe.bob - fall * .4; E(P, bi, "body", 0, fall * .4, 0); E(P, bi, "whorl", reduce ? 0 : t * 1.1, 0, 0);
    const hand = att === "votaryArms" ? ARM_ORDER[s?.data?.arm] ?? -1 : -1;
    for (const sd of [-1, 1]) for (let i = 0; i < 4; i++) { const nm = `${sd < 0 ? "L" : "R"}${i}`, lift = i === hand ? .5 * w + .25 * k : 0, sway = reduce ? 0 : Math.sin(t * 1.3 + i * 1.7 + sd) * .08;
      E(P, bi, `arm${nm}`, 0, -lift * .5, -sd * (sway + lift)); E(P, bi, `fore${nm}`, 0, -lift * .6 + (reduce ? 0 : Math.sin(t * 1.7 + i + sd) * .06), sd * lift * .4);
      if (i === 0) { const snip = Math.max(0, (reduce ? WEAVER_CV.shear : WEAVER_CV.shear + .12 * Math.sin(t * 2.3 + sd)) + (hand === 0 ? .55 * w - 1.1 * k : 0)); // the shears: ajar, wide on the wind-up, shut on the cut
        setAxisAngle(P, bi[`shear${nm}a`], 1, 0, 0, snip); setAxisAngle(P, bi[`shear${nm}b`], 1, 0, 0, -snip); } }
  } else if (kind === "cloudbearer") {
    const rear = att === "islandStomp" ? .2 * w - .08 * k : 0, charge = att === "tuskCharge" ? .1 * (w + k) : 0;
    const twist = att === "trunkSweep" ? -.3 * w + .5 * k : 0; // the bells wring round into the swing, the upper ones a beat behind
    P.off[bi.body * 3 + 2] = (reduce ? 0 : Math.abs(Math.sin(tr.walk)) * .04) - fall * .5 + rear * .6; E(P, bi, "body", 0, -rear + charge, fall * .25);
    const toll = reduce ? 0 : Math.sin(t * 1.4) * .04; E(P, bi, "bell2", twist, toll + rear * .4, toll * .6); E(P, bi, "bell3", -twist * .6, -toll * 1.4 - rear * .3, 0);
    // six stilts in two alternating threes: a foot lifts by turning its thigh and shin about the leg's own tangent
    for (let i = 0; i < 6; i++) { const a = legDir(i), tx = -Math.sin(a), ty = Math.cos(a), ph = tr.walk + (i % 2) * Math.PI, lift = reduce || !moving ? 0 : Math.max(0, Math.sin(ph)) * .32, fore = Math.cos(a) > .3 ? rear * 1.6 : 0;
      setAxisAngle(P, bi[`thigh${i}`], tx, ty, 0, -(lift + fore) * .7); setAxisAngle(P, bi[`shin${i}`], tx, ty, 0, (lift + fore) * .9); }
    // the clapper-arms swing: back on the windup, round and out for the swing, forward for the chimes
    const swing = att === "trunkSweep" ? -.9 * w + 1.8 * k : att === "trunkVolley" ? -.6 * w + 1.2 * k : att ? -.3 * w : 0;
    const arc = att === "trunkSweep" ? .7 * w - 1.5 * k : 0; // and across: drawn to one side on the wind-up, flung round to the other
    for (let i = 0; i < 3; i++) { const sway = reduce ? 0 : Math.sin(t * 1.1 + i * 1.3) * .1, side = att === "trunkSweep" ? (k - .5) * .8 * (i - 1) : 0;
      E(P, bi, `clap${i}`, side, -swing * .6 + sway, (i - 1) * .1 + arc * (1 - Math.abs(i - 1) * .2)); E(P, bi, `clapEnd${i}`, 0, -swing * .5 + sway * 1.4, 0); }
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
