// The Lodestar Keel in Close View (reworked 2026-12-28 with the Standard View, on Tim's "a walking upside-down continent-citadel on robot
// strider legs... the top is weak and the parts aren't coherent"): the same walking citadel as its Standard View art, on the shared beast
// rig (close-view-beast-rig.ts). Its bones are laid each frame from its pose contract (lodestar-keel-moves.ts: e.keelAlt, e.keelRoll,
// e.keelYaw, e.keelWalk, e.keelHeadX/Y, e.keelCrouch, e.keelAir, e.keelLash, e.keelEye, e.keelDoors, e.keelLance, e.keelBays,
// e.keelPrizeK), so the views agree. The hull bone carries one coherent body: the inverted island (basalt strata narrowing to the keel's
// point, the underworks' amber windows and copper pipes round its lower strata), its bronze girdle (hip mounts, the lance lenses), and on
// top the citadel of the avatars: a pale deck with a rim wall and merlons, the tall central spire with its cyan beacon, lesser towers with
// glass spires and domes, a long palace, gardens of round trees, the salvo bays at its rim and the striped fairground launcher. Six robot
// strider legs of three bones each (thigh with its piston, long shin with a hazard band, splayed foot), their knees high above the girdle
// by two-bone IK from the hips to feet that walk in two tripods (the same gait as the Standard View's); two hangar doors that slide open;
// four root cables of two bones each (whipping out in a Root Lash); its eye (lode-iron, emissive). 31 bones. Emissive channels: 1 the eye,
// 2 the citadel's cyan, 3 the underworks' amber, 4 the lances. Capsized, the hull rolls over in its girdle (about the girdle's height), so
// the point rises and the citadel hangs beneath. Meshes are built once per tier and cached; a frame writes only the bones. No allocation
// per frame.
import { KEEL } from "./lodestar-keel.js?v=r1546-334650216d03";
import { KEEL_FORM } from "./lodestar-keel-render.js?v=r1546-334650216d03";
import { defineSkeleton, createPose, resetPose, setWorldAxes, aimWorld, resolveBone, writeSkin, meshBuilder, clamp01, solveTwoBone, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1546-334650216d03";

const hex = (s) => parseInt(s.slice(1), 16), FO = KEEL_FORM, LG = KEEL.legs;
// a shade brighter and warmer than the Standard View's, so the scene's fog and light do not grey it out
const COL = Object.freeze({ rock: hex("#7a6e62"), rockHi: hex("#8a7f72"), rockDark: hex("#4e463f"), ochre: hex("#716150"), bronze: hex("#a86a2c"), bronzeHi: hex("#eab76c"), bronzeDark: hex("#6a4420"),
  leg: hex("#4a525b"), legHi: hex("#9aa6b2"), legDark: hex("#262b31"), joint: hex("#d18e3e"), hazard: hex("#f0b838"), piston: hex("#d6dee6"),
  stone: hex("#e4e8ec"), stoneDark: hex("#a9b3bc"), stoneHi: hex("#ffffff"), glass: hex("#58e6ff"), glassDark: hex("#2a8ca6"), beacon: hex("#b4fbff"),
  turf: hex("#5f9a40"), tree: hex("#3c7a34"), treeHi: hex("#5aa046"), trunk: hex("#4a3524"), window: hex("#ffbf5a"), pipe: hex("#c27a3e"), vent: hex("#221c18"),
  iron: hex("#2e3238"), glow: hex("#9fd4ff"), laser: hex("#ff58da"), prizeRed: hex("#e8413a"), prizeWhite: hex("#fff6e6"), prizeGold: hex("#ffd34a"), cable: hex("#3a2c22"), cableHi: hex("#8a5a34") });
// Its budget (the beast slot's), its emissive channels, its presentation scale (a citadel that size would fill the chase camera's frame;
// its marks keep the true size), its height in Close View (the chase camera rides low behind her: drawn no higher than `hover` tiles; its
// marks and blows keep the true height), the legs' bone lengths at rest (model units: thigh, shin; each is scaled to reach its knee and
// foot), the knee's place (a share of the way out to the foot, `rise` up over the hip), the feet's ring (times KEEL.legs.reach), the cables, and its fade while it stands over
// her (Close View's camera rides behind her: a hull overhead would hide her and the marks under it).
export const KEEL_CV = Object.freeze({ triangles: Object.freeze({ full: 4800, balanced: 2900, low: 1150 }), emit: Object.freeze({ eye: 1, city: 2, amber: 3, lance: 4 }), closeViewScale: .34, deathMs: 4200, hover: 2,
  thigh: 2.9, shin: 5.6, knee: .4, rise: 2.4, reach: 1.3, roots: 4, seg: .7, fade: Object.freeze({ over: .6, near: 1, far: 2.6, between: .22, clear: 3.2, beyond: Object.freeze([.4, 1.4]) }) }); // between / clear: with the camera's place known, it fades to `between` only while it stands between the camera and her (within `near` of the sight line, easing out by `clear`), and beyond her (the sight line ends at her before it) fades only to `over` while its axis is within `beyond` tiles of her
const BONES = ["hull", "eye", "doorL", "doorR"]; for (let i = 0; i < LG.n; i++) BONES.push(`thigh${i}`, `shin${i}`, `foot${i}`); for (let i = 0; i < KEEL_CV.roots; i++) BONES.push(`root${i}_0`, `root${i}_1`);
export const KEEL_SKELETON = defineSkeleton(BONES.map((name) => ({ name, parent: null, at: [0, 0, 0] })));
export const KEEL_BONES = KEEL_SKELETON.count;
const BI = KEEL_SKELETON.index, H = FO.hull, W = FO.half, GA = FO.girdle.at, L = FO.layers;
// the hull's profile (as the Standard View's): ring k at a share ZS of the height from the tip, a share WIDTH of the top's half width
const ZS = (() => { const w = Array.from({ length: L }, (_, k) => .7 + .6 * ((k * 5 + 2) % 7) / 6), sum = w.reduce((a, b) => a + b, 0); const z = [0]; for (const v of w) z.push(z[z.length - 1] + v / sum); return z; })();
const WIDTH = (k) => k === 0 ? .04 : .1 + .9 * Math.pow(k / L, .78);
const radiusAt = (share) => { for (let k = 0; k < L; k++) if (share <= ZS[k + 1]) { const f = (share - ZS[k]) / (ZS[k + 1] - ZS[k]); return W * (WIDTH(k) + (WIDTH(k + 1) - WIDTH(k)) * f); } return W; };
const GR = radiusAt(GA) * (1 + FO.girdle.proud); // the girdle's radius (model units)
export const legAngle = (i) => i / LG.n * Math.PI * 2;

// ---------------------------------------------------------------- the mesh (built once per tier)
// The hull in its bone's frame: the origin at the centre of its deck, +u up out of the deck; the cone hangs down -u to its tip at -H.
function buildMesh(tier) {
  const mb = meshBuilder(KEEL_SKELETON, TIER_DETAIL[tier] ?? 1), full = tier === "full", low = tier === "low", E = KEEL_CV.emit, seg = full ? 16 : low ? 8 : 12, ring = full ? 28 : low ? 10 : 16;
  const down = [0, 0, -1], up = [0, 0, 1], R0 = [1, 0, 0], at = (share) => -(1 - share) * H;
  mb.bone("hull");
  // the strata (flat facets, banded), from the deck's underside down to the point
  for (let k = L - 1; k >= 0; k--) { const a0 = (1 - ZS[k + 1]) * H, a1 = (1 - ZS[k]) * H, r0 = W * WIDTH(k + 1), r1 = W * WIDTH(k);
    mb.color(k % 3 === 1 ? COL.ochre : k % 3 === 2 ? COL.rockHi : COL.rock).lathe({ at: [0, 0, 0], F: down, U: R0, seg, minSeg: 6, smooth: false, caps: false, rings: [[a0, r0 * 1.02], [a0 + .05, r0 * 1.05], [a1, r1]], phase: k * .37 }); }
  mb.color(COL.iron).lathe({ at: [0, 0, 0], F: down, U: R0, seg: 8, minSeg: 5, smooth: false, rings: [[H - .02, W * .1], [H + .9, 0]] }); // the keel's iron point
  // the underworks: amber windows round the lower strata, copper pipes, vents
  if (!low) { const n = full ? 22 : 12; for (let i = 0; i < n; i++) { const sh = [.2, .3, .38, .46, .72][i % 5], a = i * 2.39996, r = radiusAt(sh) * 1.01, u = at(sh);
    mb.color(COL.window, E.amber).box({ at: [Math.cos(a) * r, Math.sin(a) * r, u], F: [Math.cos(a), Math.sin(a), 0], U: up, size: [.04, .09, .12], bevel: 0 }); }
    for (let i = 0; i < (full ? 8 : 5); i++) { const a = i * 2 * Math.PI / (full ? 8 : 5) + .3, s0 = .14, s1 = .5, r0 = radiusAt(s0) * 1.03, r1 = radiusAt(s1) * 1.03, A0 = [Math.cos(a) * r0, Math.sin(a) * r0, at(s0)], A1 = [Math.cos(a) * r1, Math.sin(a) * r1, at(s1)];
      const d = [A1[0] - A0[0], A1[1] - A0[1], A1[2] - A0[2]], len = Math.hypot(d[0], d[1], d[2]); mb.color(COL.pipe).box({ at: [(A0[0] + A1[0]) / 2, (A0[1] + A1[1]) / 2, (A0[2] + A1[2]) / 2], F: d, U: [Math.cos(a), Math.sin(a), 0], size: [len / 2, .06, .06], bevel: 0 }); } }
  // the girdle: a bronze band, its hip mounts, the lance lenses at its front (+f), the hangar doors' lit recesses either side
  const g0 = -(1 - GA) * H - FO.girdle.depth / 2 * H / FO.hull * 1.2, g1 = g0 + FO.girdle.depth * 1.2;
  mb.color(COL.bronze).lathe({ at: [0, 0, 0], F: up, U: R0, seg: ring, minSeg: 8, smooth: true, rings: [[g0 - .05, GR * .9], [g0, GR], [g1, GR], [g1 + .05, GR * .9]] });
  mb.color(COL.bronzeHi).lathe({ at: [0, 0, 0], F: up, U: R0, seg: ring, minSeg: 8, smooth: true, caps: false, rings: [[g1 - .06, GR * 1.02], [g1 - .02, GR * 1.03]] });
  if (!low) for (let i = 0; i < LG.n; i++) { const a = legAngle(i); mb.color(COL.joint).box({ at: [Math.cos(a) * GR * 1.04, Math.sin(a) * GR * 1.04, (g0 + g1) / 2], F: [Math.cos(a), Math.sin(a), 0], U: up, size: [.18, .22, .22], bevel: .2 }); }
  for (let i = -1; i <= 1; i++) { if (low && i) continue; const a = i * .28; mb.color(COL.laser, E.lance).ellipsoid({ at: [Math.cos(a) * GR * 1.03, Math.sin(a) * GR * 1.03, (g0 + g1) / 2], F: [Math.cos(a), Math.sin(a), 0], radius: [.08, .13, .13], rings: 3, seg: 6, minSeg: 5 }); }
  for (const side of [-1, 1]) { const a = side * 1.15; mb.color(COL.window, E.amber).box({ at: [Math.cos(a) * GR * .99, Math.sin(a) * GR * .99, (g0 + g1) / 2], F: [Math.cos(a), Math.sin(a), 0], U: up, size: [.03, .32, .2], bevel: 0 }); }
  // the deck: its slab, its paving, the rim wall and its merlons
  mb.color(COL.stoneDark).lathe({ at: [0, 0, 0], F: up, U: R0, seg: ring, minSeg: 8, smooth: false, rings: [[-.3, W * 1.0], [0, W * 1.02]] });
  mb.color(COL.stone).lathe({ at: [0, 0, 0], F: up, U: R0, seg: ring, minSeg: 8, smooth: false, rings: [[0, W * 1.02], [.02, W * .97], [.02, 0]] });
  mb.color(COL.stoneHi).lathe({ at: [0, 0, 0], F: up, U: R0, seg: ring, minSeg: 8, smooth: false, caps: false, rings: [[0, W * 1.02], [.28, W * 1.02], [.28, W * .95], [0, W * .95]] });
  if (full) for (let i = 0; i < 14; i++) { const a = i / 14 * Math.PI * 2; mb.color(COL.stoneHi).box({ at: [Math.cos(a) * W * .985, Math.sin(a) * W * .985, .36], F: [Math.cos(a), Math.sin(a), 0], U: up, size: [.05, .1, .08], bevel: 0 }); }
  // the citadel: the central spire (a ring halfway, its beacon), towers with glass spires or domes, the palace, domes, gardens
  mb.color(COL.stone).lathe({ at: [0, 0, 0], F: up, U: R0, seg: full ? 10 : 6, minSeg: 5, smooth: false, rings: [[0, .6], [.5, .55], [4.3, .1], [4.9, 0]] });
  mb.color(COL.stoneHi).lathe({ at: [0, 0, 0], F: up, U: R0, seg: full ? 12 : 6, minSeg: 6, smooth: true, rings: [[2.1, .3], [2.15, .66], [2.28, .66], [2.33, .3]] });
  mb.color(COL.glass, E.city).lathe({ at: [0, 0, 0], F: up, U: R0, seg: 6, minSeg: 5, smooth: false, caps: false, rings: [[2.2, .68], [2.24, .68]] });
  mb.color(COL.beacon, E.city).ellipsoid({ at: [0, 0, 4.95], radius: [.16, .16, .16], rings: 3, seg: 6, minSeg: 5 });
  const T = [[-.55, -.42, .26, 1.9, 1], [.5, -.5, .24, 1.6, 2], [-.8, -.08, .2, 1.2, 0], [.8, -.12, .21, 1.45, 1], [-.48, .3, .22, 1.05, 2], [.16, .58, .18, .8, 0], [-.2, .76, .15, .65, 1], [.62, .4, .18, .9, 1]];
  for (const [u, v, w0, h0, roof] of (low ? T.slice(0, 4) : T)) { const x = v * W * .9, y = -u * W * .9, w = w0 * 1.15, h = h0 * 1.35; // v forward (+f), u to its left (-r)
    mb.color(COL.stone).box({ at: [x, y, h / 2], size: [w, w, h / 2], bevel: 0 });
    if (!low) for (let j = 0; j < 2; j++) mb.color(COL.glass, E.city).box({ at: [x + w * 1.01, y, h * (.35 + .3 * j)], size: [.01, w * .6, .05], bevel: 0 });
    if (roof === 1) mb.color(COL.glassDark).lathe({ at: [x, y, h], F: up, U: R0, seg: 4, minSeg: 4, smooth: false, rings: [[0, w * 1.45], [w * 3.2, 0]], phase: Math.PI / 4 });
    else if (roof === 2) mb.color(COL.glass, E.city).ellipsoid({ at: [x, y, h], radius: [w * 1.1, w * 1.1, w * 1.1], rings: 3, seg: 8, minSeg: 5 });
    else mb.color(COL.stoneHi).box({ at: [x, y, h + .04], size: [w * 1.1, w * 1.1, .05], bevel: 0 }); }
  if (!low) { mb.color(COL.stone).box({ at: [-.56 * W * .9, .1 * W * .9, .45], size: [.35, .9, .45], bevel: 0 }); mb.color(COL.glass, E.city).ellipsoid({ at: [-.56 * W * .9, .1 * W * .9, .92], radius: [.42, .42, .38], rings: 3, seg: 10, minSeg: 6 }); // the palace
    mb.color(COL.glass, E.city).ellipsoid({ at: [-.06 * W, -.42 * W, .05], radius: [.55, .55, .48], rings: 3, seg: 10, minSeg: 6 });
    for (const [u, v, r] of [[-.28, -.62, .5], [.3, .42, .45], [-.62, .42, .4]]) { const x = v * W * .9, y = -u * W * .9; mb.color(COL.turf).lathe({ at: [x, y, 0], F: up, U: R0, seg: 8, minSeg: 6, rings: [[.02, r], [.05, r * .9], [.05, 0]] });
      for (let j = 0; j < (full ? 3 : 2); j++) { const tx = x + Math.cos(j * 2.1) * r * .5, ty = y + Math.sin(j * 2.1) * r * .5; mb.color(COL.trunk).box({ at: [tx, ty, .15], size: [.03, .03, .12], bevel: 0 }); mb.color(j % 2 ? COL.tree : COL.treeHi).ellipsoid({ at: [tx, ty, .38], radius: [.18, .18, .17], rings: 3, seg: 6, minSeg: 5 }); } } }
  // the salvo bays at the rim and the fairground launcher at its front
  if (!low) for (const a of [2.3, 2.9, -2.4, -2.95]) { const x = Math.cos(a) * W * .82, y = Math.sin(a) * W * .82; mb.color(COL.legDark).box({ at: [x, y, .14], F: [Math.cos(a), Math.sin(a), 0], U: up, size: [.22, .28, .14], bevel: full ? .1 : 0 });
    mb.color(COL.prizeRed).box({ at: [x, y, .3], F: [Math.cos(a), Math.sin(a), 0], U: up, size: [.04, .2, .04], bevel: 0 }); }
  { const a = .55, x = Math.cos(a) * W * .78, y = Math.sin(a) * W * .78; for (let j = 0; j < 4; j++) mb.color(j % 2 ? COL.prizeWhite : COL.prizeRed).box({ at: [x, y - .3 + j * .2, .26], F: [Math.cos(a), Math.sin(a), 0], U: up, size: [.22, .1, .26], bevel: 0 });
    mb.color(COL.prizeGold, E.amber).box({ at: [x, y, .58], F: [Math.cos(a), Math.sin(a), 0], U: up, size: [.26, .44, .06], bevel: 0 });
    mb.color(COL.prizeGold).box({ at: [x - .1, y, .9], F: [.5, 0, .86], U: [-.86, 0, .5], size: [.38, .07, .07], bevel: 0 }); mb.color(COL.prizeRed).lathe({ at: [x + .1, y, 1.25], F: [.5, 0, .86], U: up, seg: 6, minSeg: 5, rings: [[0, .09], [.18, 0]] }); }
  // the eye: lode-iron in a bronze setting, its light (channel 1)
  mb.bone("eye").color(COL.bronzeDark).ellipsoid({ at: [0, 0, 0], radius: [FO.eye * 1.5, FO.eye * 1.5, FO.eye * 1.2], rings: full ? 4 : 3, seg: full ? 10 : 6, minSeg: 5 });
  mb.color(COL.iron).ellipsoid({ at: [FO.eye * .5, 0, 0], radius: [FO.eye * 1.05, FO.eye * 1.05, FO.eye * 1.05], rings: full ? 4 : 3, seg: full ? 10 : 6, minSeg: 5 });
  mb.color(COL.glow, E.eye).ellipsoid({ at: [FO.eye * 1.3, 0, 0], radius: [FO.eye * .45, FO.eye * .55, FO.eye * .55], rings: 3, seg: 6, minSeg: 5 });
  // the hangar doors: panels that slide up off their recesses (their bones' +u)
  for (const side of ["doorL", "doorR"]) mb.bone(side).color(COL.bronzeDark).box({ at: [0, 0, 0], size: [.04, .36, .24], bevel: 0 }).color(COL.hazard).box({ at: [.02, 0, -.2], size: [.03, .36, .03], bevel: 0 });
  // the legs: a thigh (box beam, its piston, a hip and a knee joint) along +f; a shin (a long thin beam, a hazard band near its foot); a foot
  const TL = KEEL_CV.thigh, SL = KEEL_CV.shin;
  for (let i = 0; i < LG.n; i++) {
    mb.bone(`thigh${i}`).color(COL.leg).box({ at: [TL / 2, 0, 0], size: [TL / 2, .13, .16], taper: .25, bevel: 0 });
    if (!low) mb.color(COL.piston).box({ at: [TL * .45, 0, -.24], size: [TL * .3, .04, .04], bevel: 0 }).color(COL.legDark).box({ at: [TL * .25, 0, -.2], size: [TL * .14, .07, .07], bevel: 0 })
      .color(COL.joint).ellipsoid({ at: [0, 0, 0], radius: [.22, .2, .22], rings: 3, seg: 6, minSeg: 5 }).ellipsoid({ at: [TL, 0, 0], radius: [.2, .2, .2], rings: 3, seg: 6, minSeg: 5 });
    mb.bone(`shin${i}`).color(COL.leg).box({ at: [SL / 2, 0, 0], size: [SL / 2, .09, .09], taper: .3, bevel: 0 }).color(COL.hazard).box({ at: [SL * .8, 0, 0], size: [SL * .06, .1, .1], bevel: 0 });
    if (!low) mb.color(COL.legHi).box({ at: [SL * .4, 0, .08], size: [SL * .3, .02, .02], bevel: 0 });
    mb.bone(`foot${i}`).color(COL.legDark).box({ at: [0, 0, .05], size: [.32, .32, .06], taper: .4, bevel: 0 }); if (!low) mb.color(COL.joint).ellipsoid({ at: [0, 0, .18], radius: [.12, .12, .12], rings: 3, seg: 6, minSeg: 5 }); }
  // the root cables: each segment hangs down its bone's -u from the origin, tapering
  for (let i = 0; i < KEEL_CV.roots; i++) for (let j = 0; j < 2; j++) { const w = .08 * (1 - j * .3); mb.bone(`root${i}_${j}`).color(j ? COL.cableHi : COL.cable).box({ at: [0, 0, -KEEL_CV.seg / 2], size: [w, w, KEEL_CV.seg / 2 + .02], taper: .25, bevel: 0 }); }
  return mb.done();
}
const MESHES = new Map();
export function keelMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createKeelTrack() {
  return { pose: createPose(KEEL_SKELETON), deathAt: null, q: new Float64Array(3), hip: new Float64Array(3), foot: new Float64Array(3), knee: new Float64Array(3), pole: new Float64Array(3),
    frame: { kind: "lodestarKeel", tier: "full", mesh: null, skin: null, boneCount: KEEL_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 0, air: 0, phase: "", contact: 0, cloud: false } };
}
function lay(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz, x, y, z, s) { setWorldAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz); place(P, i, x, y, z, s); }
function place(P, i, x, y, z, s) { P.scl[i] = s; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
const V = new Float64Array(3), HF = { tx: 0, ty: 0, tz: 0, fx: 1, fy: 0, rx: 0, ry: 1, rz: 0, ux: 0, uy: 0, uz: 1, S: 1 };
// a point in the hull's frame (f, r, u from its deck's centre) in the world (HF: this frame's hull axes)
function at(f, r, u, out) { const h = HF; out[0] = h.tx + (h.fx * f + h.rx * r + h.ux * u) * h.S; out[1] = h.ty + (h.fy * f + h.ry * r + h.uy * u) * h.S; out[2] = h.tz + (h.rz * r + h.uz * u) * h.S; return out; }
function norm(x, y, z) { const m = Math.hypot(x, y, z) || 1; V[0] = x / m; V[1] = y / m; V[2] = z / m; return V; }
export function sampleKeel(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, (Number(env.scale) || 1) / Math.max(.6, Number(e.scale) || 1))) * KEEL_CV.closeViewScale, dead = !!env.dead || !!e.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / KEEL_CV.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, P = tr.pose, gz = Number(env.z) || 0, Q = tr.q;
  const alt = Math.min(KEEL_CV.hover, Math.max(0, Number(e.keelAlt ?? KEEL.hover) || 0)) * (1 - .35 * clamp01(death * 2)), yaw = Number(e.keelYaw) || 0, th = Math.PI * clamp01(Number(e.keelRoll) || 0);
  const fx = Math.cos(yaw), fy = Math.sin(yaw), rx0 = -fy, ry0 = fx, ct = Math.cos(th), st = Math.sin(th);
  // the hull's frame rolled about its forward axis (about the girdle's height): up u = cos·z + sin·r, right r' = cos·r − sin·z
  const ux = st * rx0, uy = st * ry0, uz = ct, rx = ct * rx0, ry = ct * ry0, rz = -st;
  const gh = alt + H * GA, ox = env.x, oy = env.y, dTop = H * (1 - GA), topX = ox + ux * dTop * S, topY = oy + uy * dTop * S, topZ = gz + (gh + uz * dTop) * S;
  resetPose(P);
  lay(P, BI.hull, fx, fy, 0, rx, ry, rz, ux, uy, uz, topX, topY, topZ, S);
  HF.tx = topX; HF.ty = topY; HF.tz = topZ; HF.fx = fx; HF.fy = fy; HF.rx = rx; HF.ry = ry; HF.rz = rz; HF.ux = ux; HF.uy = uy; HF.uz = uz; HF.S = S;
  // the doors: on the girdle either side, sliding up as they open
  const doors = clamp01(Number(e.keelDoors) || 0), g = -(1 - GA) * H;
  for (const [name, side] of [["doorL", -1], ["doorR", 1]]) { const a = side * 1.15; at(Math.cos(a) * GR * 1.02, Math.sin(a) * GR * 1.02, g + doors * .42, Q); const dx = fx * Math.cos(a) + rx * Math.sin(a), dy = fy * Math.cos(a) + ry * Math.sin(a), dz = rz * Math.sin(a);
    aimWorld(P, BI[name], 0, dx, dy, dz, ux, uy, uz); place(P, BI[name], Q[0], Q[1], Q[2], S); }
  // the legs: the hips level round the girdle (whatever the hull's roll), the feet where the gait sets them, knees by two-bone IK (pole out and up)
  const walk = Number(e.keelWalk) || 0, hx = Number(e.keelHeadX) || 1, hy = Number(e.keelHeadY) || 0, air = clamp01(Number(e.keelAir) || 0), crouch = clamp01(Number(e.keelCrouch) || 0);
  const low = clamp01(1 - alt / KEEL_CV.hover), reach = LG.reach * KEEL_CV.reach * (1 + LG.splay * Math.max(low, crouch * .5)) * (1 - .3 * air), hipZ = gz + gh * S, Hp = tr.hip, Ft = tr.foot, Kn = tr.knee, Po = tr.pole;
  for (let i = 0; i < LG.n; i++) { const a = legAngle(i), ca = Math.cos(a), sa = Math.sin(a), ph = ((walk / LG.stride + (i % 2) * .5 + i * .02) % 1 + 1) % 1; let u, lift = 0;
    if (ph < LG.stance) u = .5 - ph / LG.stance; else { const q = (ph - LG.stance) / (1 - LG.stance); u = -.5 + q; lift = Math.sin(Math.PI * q) * LG.lift; }
    const stp = air > .02 ? 0 : LG.stride * .5 * u;
    Hp[0] = ox + ca * GR * S; Hp[1] = oy + sa * GR * S; Hp[2] = hipZ;
    Ft[0] = ox + (ca * reach + hx * stp) * S; Ft[1] = oy + (sa * reach + hy * stp) * S; Ft[2] = gz + (air > .02 ? Math.max(0, alt - KEEL.hover * .3) * air : lift) * S;
    // the knee: out from the hip a share of the way to the foot and high above it (a strider's), the bones scaled to reach (as the Standard View lays them)
    const hd = Math.hypot(Ft[0] - Hp[0], Ft[1] - Hp[1]); Kn[0] = Hp[0] + ca * hd * KEEL_CV.knee; Kn[1] = Hp[1] + sa * hd * KEEL_CV.knee; Kn[2] = Hp[2] + KEEL_CV.rise * (1 - .45 * crouch) * S;
    const l1 = Math.hypot(Kn[0] - Hp[0], Kn[1] - Hp[1], Kn[2] - Hp[2]), l2 = Math.hypot(Ft[0] - Kn[0], Ft[1] - Kn[1], Ft[2] - Kn[2]); void solveTwoBone; void Po;
    aimWorld(P, BI[`thigh${i}`], 0, Kn[0] - Hp[0], Kn[1] - Hp[1], Kn[2] - Hp[2], 0, 0, 1); place(P, BI[`thigh${i}`], Hp[0], Hp[1], Hp[2], l1 / KEEL_CV.thigh);
    aimWorld(P, BI[`shin${i}`], 0, Ft[0] - Kn[0], Ft[1] - Kn[1], Ft[2] - Kn[2], 0, 0, 1); place(P, BI[`shin${i}`], Kn[0], Kn[1], Kn[2], l2 / KEEL_CV.shin);
    lay(P, BI[`foot${i}`], ca, sa, 0, -sa, ca, 0, 0, 0, 1, Ft[0], Ft[1], Ft[2], S); }
  // the root cables: from a ring round its lower strata, each bending with its sway and, in a Root Lash, out along the lash's heading
  const lash = clamp01(Number(e.keelLash) || 0), la = Number(e.keelLashA) || 0, lhx = Math.cos(la), lhy = Math.sin(la), seg = KEEL_CV.seg;
  for (let i = 0; i < KEEL_CV.roots; i++) { const a = (i + .5) / KEEL_CV.roots * Math.PI * 2, sh = .16, rr = radiusAt(sh) * .9; at(Math.cos(a) * rr, Math.sin(a) * rr, -(1 - sh) * H, Q);
    let x = Q[0], y = Q[1], z = Q[2];
    for (let j = 0; j < 2; j++) { const sw = reduce ? 0 : Math.sin(t * 1.3 + i * 1.7 + j * .6) * .25 * (j + 1) / 2, wl = lash * (i % 2 ? 1 : .7) * (j + 1) / 1.5;
      const d = norm(-ux + fx * sw + lhx * wl * 1.6, -uy + fy * sw + lhy * wl * 1.6, -uz - wl * .2), dx = d[0], dy = d[1], dz = d[2]; // its down (the bone's -u)
      aimWorld(P, BI[`root${i}_${j}`], 2, -dx, -dy, -dz, fx, fy, 0); place(P, BI[`root${i}_${j}`], x, y, z, S); x += dx * seg * S; y += dy * seg * S; z += dz * seg * S; } }
  // the eye at the point, looking down its axis (its bone's +f along the hull's -u)
  at(0, 0, -H - .05, Q); aimWorld(P, BI.eye, 0, -ux, -uy, -uz, fx, fy, 0); place(P, BI.eye, Q[0], Q[1], Q[2], S);
  writeSkin(P);
  const Fr = tr.frame, tier = env.tier || "full", eye = clamp01((Number(e.keelEye) || 0) + (e.keelGrounded ? .3 : 0) + (Number(e.keelClampK) || 0)), pulse = reduce ? 1 : .85 + .15 * Math.sin(t * 6), lance = clamp01(Number(e.keelLance) || 0);
  Fr.emitK[0] = dead ? 0 : (.35 + 1.4 * eye) * pulse; Fr.emitK[1] = dead ? 0 : .55 + (reduce ? 0 : .15 * Math.sin(t * 2.4)); Fr.emitK[2] = dead ? .05 : .7 + .3 * doors; Fr.emitK[3] = dead ? 0 : .15 + 1.2 * lance; Fr.emitA.fill(1);
  let over = 1; const T = env.target, Fd = KEEL_CV.fade;
  if (T && Number.isFinite(T.x) && Number.isFinite(T.camX) && Number.isFinite(T.camY)) { // how near its hull's axis comes to the camera's sight line to her (a segment, camera to her feet)
    const ax = T.camX, ay = T.camY, bx = T.x + .5, by = T.y + .75, kx = env.x, ky = env.y, vx = bx - ax, vy = by - ay, vv = vx * vx + vy * vy, u0 = vv > 1e-6 ? ((kx - ax) * vx + (ky - ay) * vy) / vv : 1, u = clamp01(u0), d = Math.hypot(kx - ax - vx * u, ky - ay - vy * u);
    over = u0 >= 1 ? Fd.over + (1 - Fd.over) * clamp01((d - Fd.beyond[0]) / (Fd.beyond[1] - Fd.beyond[0])) : Fd.between + (1 - Fd.between) * clamp01((d - Fd.near) / (Fd.clear - Fd.near)); }
  else if (T && Number.isFinite(T.x)) { const d = Math.hypot((Number(e.x) || 0) - T.x, (Number(e.y) || 0) - T.y); over = Fd.over + (1 - Fd.over) * clamp01((d - Fd.near) / (Fd.far - Fd.near)); } // standing over her (the chase camera rides inside its reach): see-through
  Fr.kind = "lodestarKeel"; Fr.tier = tier; Fr.mesh = keelMesh(tier); Fr.skin = P.skin;
  Fr.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .75) / .25) : 1) * over; Fr.hit = clamp01(Number(e.hitFlash) || 0) * .5;
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = yaw; Fr.scale = S; Fr.shadow = 0; Fr.air = alt; Fr.phase = e.keelMove || (e.keelGrounded ? "grounded" : "walk"); Fr.contact = 0; Fr.cloud = false;
  return Fr;
}
export const KEEL_CV_RADIUS = KEEL.radius;

// ---------------------------------------------------------------- its flyers (a small body in the minion allowance, BEAST_SLOT.minion)
// A jetpack flyer: a pale hard suit, a helmet with a cyan visor (emissive 2), a dark pack with two nozzles and their flames (emissive 1,
// sputtering as its fuel runs low), a laser in its hand (emissive 3 as it fires). One bone, laid each frame from e.keelFlyZ, e.keelFlyA,
// e.keelFlyFire and e.keelFlyLife (lodestar-keel-moves.ts keelFlyerFrame). Built once per tier.
export const FLYER_CV = Object.freeze({ triangles: Object.freeze({ full: 700, balanced: 460, low: 180 }), closeViewScale: .9 });
export const FLYER_SKELETON = defineSkeleton([{ name: "body", parent: null, at: [0, 0, 0] }]);
function buildFlyer(tier) {
  const mb = meshBuilder(FLYER_SKELETON, TIER_DETAIL[tier] ?? 1), full = tier === "full", r = full ? 3 : 2, sg = full ? 8 : 6;
  mb.bone("body").color(COL.stone).ellipsoid({ at: [0, 0, .42], radius: [.15, .17, .24], rings: r, seg: sg, minSeg: 5 });
  mb.color(COL.prizeRed).box({ at: [0, 0, .46], size: [.16, .18, .03], bevel: 0 });
  mb.color(COL.stone).ellipsoid({ at: [0, 0, .78], radius: [.13, .13, .13], rings: r, seg: sg, minSeg: 5 }).color(COL.glass, 2).box({ at: [.1, 0, .79], size: [.04, .1, .05], bevel: 0 });
  mb.color(COL.leg).box({ at: [-.18, 0, .48], size: [.08, .17, .2], bevel: 0 }).color(COL.hazard).box({ at: [-.2, 0, .62], size: [.07, .17, .025], bevel: 0 });
  for (const y of [-.1, .1]) { mb.color(COL.legDark).box({ at: [-.2, y, .24], size: [.06, .05, .06], bevel: 0 }); mb.color(hex("#ffb24a"), 1).lathe({ at: [-.2, y, .2], F: [0, 0, -1], U: [1, 0, 0], seg: 5, minSeg: 4, rings: [[0, .05], [.28, 0]] }); }
  for (const y of [-.07, .07]) mb.color(COL.legDark).box({ at: [0, y, .14], size: [.05, .05, .14], bevel: 0 });
  mb.color(COL.legDark).box({ at: [.18, .14, .45], size: [.16, .03, .03], bevel: 0 }).color(COL.laser, 3).box({ at: [.35, .14, .45], size: [.02, .03, .03], bevel: 0 });
  return mb.done();
}
const FLYER_MESHES = new Map();
export function keelFlyerMesh(tier = "full") { let m = FLYER_MESHES.get(tier); if (!m) { m = buildFlyer(tier); FLYER_MESHES.set(tier, m); } return m; }
export function createKeelFlyerTrack() { return { pose: createPose(FLYER_SKELETON), deathAt: null, frame: { kind: "keelFlyer", tier: "full", mesh: null, skin: null, boneCount: 1, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, phase: "", contact: 0, cloud: false } }; }
export function sampleKeelFlyer(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, dead = !!env.dead || !!e.dead; if (dead) return null;
  const S = Math.max(.25, Math.min(4, Number(env.scale) || 1)) * FLYER_CV.closeViewScale, t = reduce ? 0 : now / 1000, P = tr.pose, gz = Number(env.z) || 0;
  const z = gz + (Number.isFinite(e.keelFlyZ) ? e.keelFlyZ : 1) * .8 + (reduce ? 0 : Math.sin(t * 5 + (Number(e.x) || 0)) * .05), a = Number(e.keelFlyA) || 0, ca = Math.cos(a), sa = Math.sin(a), tilt = .22;
  resetPose(P); lay(P, 0, ca * Math.cos(tilt), sa * Math.cos(tilt), -Math.sin(tilt), -sa, ca, 0, ca * Math.sin(tilt), sa * Math.sin(tilt), Math.cos(tilt), env.x, env.y, z, S); writeSkin(P);
  const fuel = Number.isFinite(e.keelFlyLife) ? e.keelFlyLife : 1, sput = fuel < .2 && !reduce ? (Math.floor(t * 14) % 2) : 1, Fr = tr.frame;
  Fr.emitK[0] = sput ? 1.2 + (reduce ? 0 : .3 * Math.sin(t * 30)) : .1; Fr.emitK[1] = 1; Fr.emitK[2] = .2 + 1.6 * clamp01(Number(e.keelFlyFire) || 0); Fr.emitK[3] = 0; Fr.emitA.fill(1);
  Fr.tier = env.tier || "full"; Fr.mesh = keelFlyerMesh(Fr.tier); Fr.skin = P.skin; Fr.alpha = e.fleeFade != null ? clamp01(e.fleeFade) : 1; Fr.hit = clamp01(Number(e.hitFlash) || 0) * .6;
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = a; Fr.scale = S; Fr.shadow = 1; Fr.air = z - gz; Fr.phase = "fly"; Fr.contact = 0; Fr.cloud = false; return Fr;
}
