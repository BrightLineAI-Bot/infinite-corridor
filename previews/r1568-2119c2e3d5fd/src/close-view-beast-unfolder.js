// The Unfolder in Close View: the same solid as its Standard View art, on the shared beast rig (close-view-beast-rig.ts). Six face
// bones and one core bone (and, for the Hypercube, one inner-cube bone), every bone a root laid each frame from the shared pose
// (unfolder-rig.ts), so the views agree. A face is a bevelled slab of pale stone with a carved inner square on its outer side (full tier) and
// warm ochre stone on its inner side crossed by gold veins, its four seams gold bars (emissive: they blaze shut and dim as it opens); the core a white-gold
// octahedron (emissive), shown only once it has opened; the inner cube a smaller stone block with gold seams; its heart, a block of
// light inside the shut cube (emissive), seen only through the seams as its faces breathe apart (the rig: unfolder-rig.ts). Meshes are
// built once per tier and cached; a frame writes only the bones. No allocation per frame.
import { UNFOLDER } from "./unfolder.js?v=r1568-2119c2e3d5fd";
import { createUnfolderPose, unfolderPose } from "./unfolder-rig.js?v=r1568-2119c2e3d5fd";
import { UNFOLDER_ART } from "./unfolder-render.js?v=r1568-2119c2e3d5fd";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1568-2119c2e3d5fd";

const hex = (s) => parseInt(s.slice(1), 16), A = UNFOLDER_ART, H = UNFOLDER.face / 2;
const COL = Object.freeze({ stone: hex("#bdb29a"), /* a shade warmer and darker than the Standard View's, so the scene's light does not wash it out */ stoneDark: hex("#5e5546"), inner: hex("#9c7638"), innerDark: hex(A.innerDark), gold: hex(A.gold), goldHot: hex(A.goldHot), core: hex(A.core) });
// Its budget (the beast slot's, BEAST_SLOT.triangles, and the catalogue's "about 900" at full), its emissive channels (1 the seams, 2 the
// core, 3 the inner veins) and its fall.
export const UNFOLDER_CV = Object.freeze({ triangles: Object.freeze({ full: 1800, balanced: 700, low: 400 }), emit: Object.freeze({ seam: 1, core: 2, vein: 3, heart: 4 }), heart: .8, /* its heart's radius (of a face's half: inside the slabs however it turns) */ leak: 1.1, /* its brightness at full leak */ seamGlow: Object.freeze([.5, .55]), seamW: .045, /* a seam bar's half width (tiles): a crisp line of gold */ /* the seams' glow: always, and more while shut (1 is their own gold; above runs white) */ closeViewScale: .75, /* presentation only: at full size the cube (and a net over her) would fill the chase camera's frame; its marks on the floor keep the true size */ deathMs: 3600, thick: .16, hover: .9,
  // see-through while it hangs over her (Close View's camera is close behind her, so a net held overhead or the cage round her would hide
  // her and the danger marks under it): the body's alpha while a stamp hovers, while the cage stands, while the Theorem's ring is up
  fade: Object.freeze({ stamp: .32, crown: .5, theorem: .55, over: .45, near: 2.6 }) });
const BONES = ["face0", "face1", "face2", "face3", "face4", "face5", "core", "inner", "heart"];
export const UNFOLDER_SKELETON = defineSkeleton(BONES.map((name) => ({ name, parent: null, at: [0, 0, 0] })));
export const UNFOLDER_BONES = UNFOLDER_SKELETON.count;
const BI = UNFOLDER_SKELETON.index;

// ---------------------------------------------------------------- the mesh (built once per tier)
// A face in its bone's frame: f and r its in-plane axes, u its outer normal (the slab's +u side is the stone's outside).
function faceMesh(mb, bone, tier) {
  const full = tier === "full", low = tier === "low", t = UNFOLDER_CV.thick, h = H * .985, sw = UNFOLDER_CV.seamW, E = UNFOLDER_CV.emit;
  mb.bone(bone).color(COL.stone).box({ at: [0, 0, 0], size: [h * .93, h * .93, t], bevel: full ? .25 : 0 }); // a little short of the edge: the gold seam runs in the gap (on the cube the neighbouring slabs would bury it)
  // the gold seams: a thin inlaid line along each edge of its outer side (the slab's own edge stays stone: never a fin of light seen edge-on)
  const g = h * .965; for (const [x, y, lx, ly] of [[g, 0, sw, g], [-g, 0, sw, g], [0, g, g, sw], [0, -g, g, sw]]) mb.color(COL.gold, E.seam).box({ at: [x, y, t + .012], size: [lx, ly, .014], bevel: 0 });
  if (!low) mb.color(COL.inner).box({ at: [0, 0, -t * 1.01], size: [h * .93, h * .93, .015], bevel: 0 }); // its warm inside (seen when it lies open)
  if (full) { // the outside's carved relief (as the Standard View's texture): a raised frame, a diamond inside it and a smaller one
    const c = h * .72, w = .055, r = .028, D = Math.SQRT1_2; mb.color(COL.stoneDark);
    for (const [x, y, lx, ly] of [[c, 0, w, c], [-c, 0, w, c], [0, c, c, w], [0, -c, c, w]]) mb.box({ at: [x, y, t + r], size: [lx, ly, r], bevel: 0 });
    for (const k of [.62, .3]) { const m = h * k; for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) mb.box({ at: [sx * m / 2, sy * m / 2, t + r], F: [D, -sx * sy * D, 0], U: [0, 0, 1], size: [m * D, w * .8, r], bevel: 0 }); } }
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
  mb.bone("heart").color(COL.goldHot, E.heart).ellipsoid({ at: [0, 0, 0], radius: [1, 1, 1], rings: 2, seg: 4, minSeg: 4 }); // the light inside the shut cube (an octahedron of unit radius: inside the cube however it turns; its bone scales it)
  return mb.done();
}
const MESHES = new Map();
export function unfolderMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createUnfolderTrack() {
  return { pose: createPose(UNFOLDER_SKELETON), up: createUnfolderPose(), deathAt: null, frame: { kind: "unfolder", tier: "full", mesh: null, skin: null, boneCount: UNFOLDER_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 0, air: 0, phase: "", contact: 0, cloud: false } };
}
function lay(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz, x, y, z, s) { setWorldAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz); P.scl[i] = s; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
// How see-through it is while it hangs over the Wayfarer (UNFOLDER_CV.fade): a Net Stamp held up over her, the cage round her, the
// Theorem's raised ring; otherwise solid.
function overHer(e, target) {
  const m = e.unfMove, Fd = UNFOLDER_CV.fade; if (m === "unfStamp" && (Number(e.unfAlt) || 0) > .3) return Fd.stamp; if (m === "unfCrown") return Fd.crown; if (m === "unfTheorem") return Fd.theorem;
  // any other time it stands right over her (a net folding back up where it slammed, the cube drifting across her): see-through too
  if (target && Number.isFinite(target.x) && Math.hypot((Number(e.x) || 0) - target.x, (Number(e.y) || 0) - target.y) < Fd.near) return Fd.over;
  return 1;
}
export function sampleUnfolder(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, (Number(env.scale) || 1) / Math.max(.6, Number(e.scale) || 1))) /* close-view.ts multiplies in the creature's own size class (huge: 1.35); this body is laid at the game's true size, times its own presentation scale only */, dead = !!env.dead || !!e.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / UNFOLDER_CV.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, W = unfolderPose(e, t, tr.up, 1), P = tr.pose, bx = (Number(e.x) || 0) + .5, by = (Number(e.y) || 0) + .5, gz = Number(env.z) || 0;
  resetPose(P);
  // Close View's chase camera rides low behind her: a body floating two levels up would hang above the frame (or round the camera), so
  // here it floats no higher than `hover` (only what is drawn: the game's altitude, its marks and its blows are unchanged)
  const drop = Math.max(0, (Number(W.alt) || 0) - UNFOLDER_CV.hover);
  for (let i = 0; i < 6; i++) { const o = i * 12, f = W.f; lay(P, BI[`face${i}`], f[o + 6], f[o + 7], f[o + 8], f[o + 9], f[o + 10], f[o + 11], f[o + 3], f[o + 4], f[o + 5], env.x + (f[o] - bx) * S, env.y + (f[o + 1] - by) * S, gz + (f[o + 2] - drop) * S, S); }
  { const C = W.core, c = Math.cos(C.spin), s = Math.sin(C.spin); lay(P, BI.core, c, s, 0, -s, c, 0, 0, 0, 1, env.x + (C.x - bx) * S, env.y + (C.y - by) * S, gz + (C.z - drop) * S, Math.max(1e-3, C.s * S)); }
  { const I = W.inner, f = I.f, n = 2 * 12; // the inner cube's frame from its top face (normal +z turned) and that face's axes
    lay(P, BI.inner, f[n + 6], f[n + 7], f[n + 8], f[n + 9], f[n + 10], f[n + 11], f[n + 3], f[n + 4], f[n + 5], env.x + (I.x - bx) * S, env.y + (I.y - by) * S, gz + (I.z - drop) * S, Math.max(1e-3, I.s * H * S)); }
  { const k = clamp01(1 - W.open * 2.5), c = Math.cos(t * .4), s = Math.sin(t * .4); // the heart: inside the shut cube (its centre: the faces' mean), gone as it opens
    let x = 0, y = 0, z = 0; for (let i = 0; i < 6; i++) { x += W.f[i * 12]; y += W.f[i * 12 + 1]; z += W.f[i * 12 + 2]; }
    lay(P, BI.heart, c, s, 0, -s, c, 0, 0, 0, 1, env.x + (x / 6 - bx) * S, env.y + (y / 6 - by) * S, gz + (z / 6 - drop) * S, Math.max(1e-3, k * H * UNFOLDER_CV.heart * S)); }
  writeSkin(P);
  const Fr = tr.frame, tier = env.tier || "full", pulse = reduce ? 1 : .85 + .15 * Math.sin(t * 5);
  // shut, the seams glow and pulse softly; open, they dim and the core blazes; the heart shows through the seams as they breathe apart
  // (these four were once swallowed by the line comment above them, so the seams, core and veins drew no light: their alpha was 0)
  Fr.emitK[0] = dead ? 0 : (UNFOLDER_CV.seamGlow[0] + UNFOLDER_CV.seamGlow[1] * W.seam * (reduce ? .85 : .75 + .25 * Math.sin(t * 2.6))) * (1 + (now - (Number(e.unfClang) || -1e9) < 260 ? .6 : 0));
  Fr.emitK[1] = dead ? 0 : W.coreK * pulse * 1.6; Fr.emitK[2] = dead ? 0 : .35 + .65 * W.open; Fr.emitK[3] = dead ? 0 : Math.min(2, .4 + W.leak) * UNFOLDER_CV.leak; Fr.emitA.fill(1);
  Fr.kind = "unfolder"; Fr.tier = tier; Fr.mesh = unfolderMesh(tier); Fr.skin = P.skin; Fr.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .75) / .25) : 1) * overHer(e, env.target); Fr.hit = clamp01(Number(e.hitFlash) || 0) * .6;
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = Number(e.unfYaw) || 0; Fr.scale = S; Fr.shadow = 0; Fr.air = Math.max(0, Number(e.unfAlt) || 0); Fr.phase = e.unfMove || e.unfShape || "cube"; Fr.contact = 0; Fr.cloud = false;
  return Fr;
}
