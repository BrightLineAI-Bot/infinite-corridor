// The Unfolder in Close View: the same solid as its Standard View art, on the shared beast rig (close-view-beast-rig.ts). Six face
// bones and one core bone (and, for the Hypercube, one inner-cube bone), every bone a root laid each frame from the shared pose
// (unfolder-rig.ts), so the views agree. A face is a bevelled slab of pale stone with a carved inner square on its outer side (full tier) and
// warm ochre stone on its inner side crossed by gold veins, its four seams gold bars (emissive: they blaze shut and dim as it opens); the core a white-gold
// octahedron (emissive), shown only once it has opened; the inner cube a smaller stone block with gold seams. Meshes are built once per
// tier and cached; a frame writes only the bones. No allocation per frame.
import { UNFOLDER } from "./unfolder.ts";
import { createUnfolderPose, unfolderPose } from "./unfolder-rig.ts";
import { UNFOLDER_ART } from "./unfolder-render.ts";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.ts";

const hex = (s) => parseInt(s.slice(1), 16), A = UNFOLDER_ART, H = UNFOLDER.face / 2;
const COL = Object.freeze({ stone: hex(A.stone), stoneDark: hex(A.stoneDark), inner: hex(A.inner), innerDark: hex(A.innerDark), gold: hex(A.gold), goldHot: hex(A.goldHot), core: hex(A.core) });
// Its budget (the beast slot's, BEAST_SLOT.triangles, and the catalogue's "about 900" at full), its emissive channels (1 the seams, 2 the
// core, 3 the inner veins) and its fall.
export const UNFOLDER_CV = Object.freeze({ triangles: Object.freeze({ full: 1000, balanced: 750, low: 420 }), emit: Object.freeze({ seam: 1, core: 2, vein: 3 }), closeViewScale: 1, deathMs: 3600, thick: .13 });
const BONES = ["face0", "face1", "face2", "face3", "face4", "face5", "core", "inner"];
export const UNFOLDER_SKELETON = defineSkeleton(BONES.map((name) => ({ name, parent: null, at: [0, 0, 0] })));
export const UNFOLDER_BONES = UNFOLDER_SKELETON.count;
const BI = UNFOLDER_SKELETON.index;

// ---------------------------------------------------------------- the mesh (built once per tier)
// A face in its bone's frame: f and r its in-plane axes, u its outer normal (the slab's +u side is the stone's outside).
function faceMesh(mb, bone, tier) {
  const full = tier === "full", low = tier === "low", t = UNFOLDER_CV.thick, h = H * .985, sw = .085, E = UNFOLDER_CV.emit;
  mb.bone(bone).color(COL.stone).box({ at: [0, 0, 0], size: [h, h, t], bevel: full ? .25 : 0 });
  // the gold seams: a bar along each edge, proud of both sides (they read from inside and out)
  for (const [x, y, lx, ly] of [[h, 0, sw, h], [-h, 0, sw, h], [0, h, h, sw], [0, -h, h, sw]]) mb.color(COL.gold, E.seam).box({ at: [x, y, 0], size: [lx, ly, t * 1.25], bevel: 0 });
  if (!low) mb.color(COL.inner).box({ at: [0, 0, -t * 1.01], size: [h * .93, h * .93, .015], bevel: 0 }); // its warm inside (seen when it lies open)
  if (full) mb.color(COL.stoneDark).box({ at: [0, 0, t * 1.01], size: [h * .62, h * .62, .02], bevel: 0 }); // the outside's carved inner square
  if (!low) mb.color(COL.goldHot, E.vein).box({ at: [0, 0, -t * 1.06], size: [h * .9, .04, .02], bevel: 0 }).box({ at: [0, 0, -t * 1.06], size: [.04, h * .9, .02], bevel: 0 }); // the inside's cross of veins
}
function buildMesh(tier) {
  const mb = meshBuilder(UNFOLDER_SKELETON, TIER_DETAIL[tier] ?? 1), E = UNFOLDER_CV.emit, low = tier === "low";
  for (let i = 0; i < 6; i++) faceMesh(mb, `face${i}`, tier);
  // the core: an octahedron of light (an ellipsoid of two rings and four sides is exactly one), a faint larger shell round it
  mb.bone("core").color(COL.core, E.core).ellipsoid({ at: [0, 0, 0], radius: [1, 1, 1.4], rings: 2, seg: 4, minSeg: 4 });
  if (!low) mb.color(COL.goldHot, E.core).ellipsoid({ at: [0, 0, 0], radius: [.55, .55, .8], rings: 2, seg: 4, minSeg: 4, phase: Math.PI / 4 });
  // the inner cube (unit half size; its bone scales it): stone with gold seams on its twelve edges
  mb.bone("inner").color(COL.stone).box({ at: [0, 0, 0], size: [.96, .96, .96], bevel: low ? 0 : .2 });
  if (!low) for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) mb.color(COL.gold, E.seam).box({ at: [s1 * .93, s2 * .93, 0], size: [.06, .06, .9], bevel: 0 }); // its four upright seams, on its edges
  return mb.done();
}
const MESHES = new Map();
export function unfolderMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createUnfolderTrack() {
  return { pose: createPose(UNFOLDER_SKELETON), up: createUnfolderPose(), deathAt: null, frame: { kind: "unfolder", tier: "full", mesh: null, skin: null, boneCount: UNFOLDER_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 0, air: 0, phase: "", contact: 0, cloud: false } };
}
function lay(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz, x, y, z, s) { setWorldAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz); P.scl[i] = s; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
export function sampleUnfolder(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, Number(env.scale) || 1)), dead = !!env.dead || !!e.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / UNFOLDER_CV.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, W = unfolderPose(e, t, tr.up, 1), P = tr.pose, bx = (Number(e.x) || 0) + .5, by = (Number(e.y) || 0) + .5, gz = Number(env.z) || 0;
  resetPose(P);
  for (let i = 0; i < 6; i++) { const o = i * 12, f = W.f; lay(P, BI[`face${i}`], f[o + 6], f[o + 7], f[o + 8], f[o + 9], f[o + 10], f[o + 11], f[o + 3], f[o + 4], f[o + 5], env.x + (f[o] - bx) * S, env.y + (f[o + 1] - by) * S, gz + f[o + 2] * S, S); }
  { const C = W.core, c = Math.cos(C.spin), s = Math.sin(C.spin); lay(P, BI.core, c, s, 0, -s, c, 0, 0, 0, 1, env.x + (C.x - bx) * S, env.y + (C.y - by) * S, gz + C.z * S, Math.max(1e-3, C.s * S)); }
  { const I = W.inner, f = I.f, n = 2 * 12; // the inner cube's frame from its top face (normal +z turned) and that face's axes
    lay(P, BI.inner, f[n + 6], f[n + 7], f[n + 8], f[n + 9], f[n + 10], f[n + 11], f[n + 3], f[n + 4], f[n + 5], env.x + (I.x - bx) * S, env.y + (I.y - by) * S, gz + I.z * S, Math.max(1e-3, I.s * H * S)); }
  writeSkin(P);
  const Fr = tr.frame, tier = env.tier || "full", pulse = reduce ? 1 : .85 + .15 * Math.sin(t * 5);
  Fr.emitK[0] = dead ? 0 : Math.max(.25, W.seam) * (1 + (now - (Number(e.unfClang) || -1e9) < 260 ? .6 : 0)); Fr.emitK[1] = dead ? 0 : W.coreK * pulse; Fr.emitK[2] = dead ? 0 : .35 + .65 * W.open; Fr.emitK[3] = 0; Fr.emitA.fill(1);
  Fr.kind = "unfolder"; Fr.tier = tier; Fr.mesh = unfolderMesh(tier); Fr.skin = P.skin; Fr.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .75) / .25) : 1); Fr.hit = clamp01(Number(e.hitFlash) || 0) * .6;
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = Number(e.unfYaw) || 0; Fr.scale = S; Fr.shadow = 0; Fr.air = Math.max(0, Number(e.unfAlt) || 0); Fr.phase = e.unfMove || e.unfShape || "cube"; Fr.contact = 0; Fr.cloud = false;
  return Fr;
}
