// The Wandering Belfry in Close View: the same tower as its Standard View art, on the shared beast rig (close-view-beast-rig.ts). Its
// bones are roots laid each frame from the shared pose (belfry-rig.ts), so the views agree: 4 legs × 3 blocks (hip, knee, foot), the
// nave (its ledge, the cage's posts and roof ride on it), the spire, the yoke's 2 halves, the bell, and 4 shutters (the door-mouth and
// three window shutters). 21 bones. Box-and-prism masonry with chamfered edges at full; the windows and the door's throat are emissive
// (they glow, flare for Choir Windows, and burn while it inhales); the bell is a lathe of bronze that flashes as it tolls. A broken leg's
// knee and foot are laid at nothing (drawn missing). Meshes are built once per tier and cached; a frame writes only the bones.
import { BELFRY } from "./belfry.js?v=r1473-02d78187420c";
import { createBelfryPose, belfryPose, BEL_STRIDE, BELFRY_FORM } from "./belfry-rig.js?v=r1473-02d78187420c";
import { BELFRY_ART } from "./belfry-render.js?v=r1473-02d78187420c";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.js?v=r1473-02d78187420c";

const hex = (s) => parseInt(s.slice(1), 16), A = BELFRY_ART, FO = BELFRY_FORM;
const COL = Object.freeze({ stone: hex("#b9aa8d"), dark: hex("#7b6d58"), roof: hex(A.roof), timber: hex(A.timber), bronze: hex(A.bronze), bronzeHi: hex(A.bronzeHi), window: hex(A.window), glow: hex(A.glow), maw: hex(A.maw), door: hex(A.door) });
// Its budget (the beast slot's, and the catalogue's "about 2400" at full), its emissive channels and its presentation.
export const BELFRY_CV = Object.freeze({ triangles: Object.freeze({ full: 2600, balanced: 1400, low: 600 }), emit: Object.freeze({ window: 1, shutter: 2, bell: 3, maw: 4 }),
  closeViewScale: .5, /* presentation only: a ten-tile tower would fill the chase camera's frame; its marks keep the true size */ deathMs: 4200, behind: .45 });
const LEGS = ["FL", "FR", "BL", "BR"], BONES = [];
for (const l of LEGS) BONES.push(`hip${l}`, `knee${l}`, `foot${l}`);
BONES.push("nave", "spire", "yokeL", "yokeR", "bell", "door", "shutL", "shutR", "shutB");
export const BELFRY_SKELETON = defineSkeleton(BONES.map((name) => ({ name, parent: null, at: [0, 0, 0] })));
export const BELFRY_BONES = BELFRY_SKELETON.count;
const BI = BELFRY_SKELETON.index;

// ---------------------------------------------------------------- the mesh (built once per tier)
function buildMesh(tier) {
  const mb = meshBuilder(BELFRY_SKELETON, TIER_DETAIL[tier] ?? 1), full = tier === "full", low = tier === "low", E = BELFRY_CV.emit, bv = full ? .18 : 0;
  for (const l of LEGS) {
    mb.bone(`hip${l}`).color(COL.stone).box({ at: [0, 0, 0], size: [FO.hip.half, FO.hip.half, FO.hip.half], bevel: bv });
    if (!low) for (const [x, y] of [[FO.hip.half, 0], [-FO.hip.half, 0], [0, FO.hip.half], [0, -FO.hip.half]]) mb.color(COL.dark).box({ at: [x * 1.05, y * 1.05, -.05], size: [x ? .1 : .14, y ? .1 : .14, FO.hip.half * .95], taper: .5, bevel: 0 }); // buttress fins
    mb.bone(`knee${l}`).color(COL.dark).box({ at: [0, 0, 0], size: [FO.knee.half, FO.knee.half, FO.knee.half * 1.15], bevel: bv });
    mb.bone(`foot${l}`).color(COL.stone).box({ at: [0, 0, 0], size: [FO.foot.half, FO.foot.half, FO.foot.hu], bevel: bv });
    if (!low) mb.color(COL.dark).box({ at: [0, 0, -FO.foot.hu * .8], size: [FO.foot.half * 1.12, FO.foot.half * 1.12, FO.foot.hu * .22], bevel: 0 }); // its plinth
  }
  // the nave and what rides on it: the ledge, the cage's four posts, its roof; the windows on its four sides, two tiers of two
  const nh = FO.nave.half, nu = FO.nave.hu, ledgeZ = nu + FO.ledge.hu, postZ = nu + FO.ledge.hu * 2 + FO.post.hu, roofZ = postZ + FO.post.hu + FO.roof.hu;
  mb.bone("nave").color(COL.stone).box({ at: [0, 0, 0], size: [nh, nh, nu], bevel: full ? .06 : 0 });
  if (full) for (const z of [-.45, .45]) mb.color(COL.dark).box({ at: [0, 0, z * nu], size: [nh * 1.01, nh * 1.01, .05], bevel: 0 }); // string courses
  mb.color(COL.dark).box({ at: [0, 0, ledgeZ], size: [FO.ledge.half, FO.ledge.half, FO.ledge.hu], bevel: 0 });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) mb.color(COL.stone).box({ at: [sx * FO.post.at, sy * FO.post.at, postZ], size: [FO.post.half, FO.post.half, FO.post.hu], bevel: full ? .2 : 0 });
  mb.color(COL.roof).box({ at: [0, 0, roofZ], size: [FO.roof.half, FO.roof.half, FO.roof.hu], bevel: 0 });
  for (let side = 0; side < 4; side++) { const fx = [1, -1, 0, 0][side], fy = [0, 0, 1, -1][side], F = fx ? [0, fx, 0] : [fy, 0, 0], U = [0, 0, 1];
    for (const z of [-.25, .55]) for (const o of [-.5, .5]) { if (side === 0 && z < 0) continue; // the front's lower tier is the door
      mb.color(COL.window, E.window).box({ at: [fx * (nh + .01), fy * (nh + .01), 0].map((v, k) => v + (k === 2 ? z * nu : 0) + (k === 0 && !fx ? o * nh : 0) + (k === 1 && !fy ? o * nh : 0)), F, U, size: [nh * .16, .03, nu * .2], bevel: 0 }); } }
  mb.bone("spire").color(COL.roof).box({ at: [0, 0, 0], size: [FO.spire.half, FO.spire.half, FO.spire.hu], taper: FO.spire.taper, bevel: 0 });
  if (!low) mb.color(COL.bronzeHi).ellipsoid({ at: [0, 0, FO.spire.hu + .15], radius: [.12, .12, .16], rings: 3, seg: 6 });
  for (const b of ["yokeL", "yokeR"]) mb.bone(b).color(COL.timber).box({ at: [0, 0, 0], size: [FO.yoke.thick, FO.yoke.half, FO.yoke.thick], bevel: 0 });
  // the bell: hung down its bone's -u from its crown
  const L = FO.bell.length, lip = FO.bell.lip; mb.bone("bell").color(COL.bronze, E.bell).lathe({ at: [0, 0, 0], F: [0, 0, -1], U: [1, 0, 0], seg: full ? 14 : low ? 8 : 10, minSeg: 6,
    rings: [[0, 0], [.02, lip * .28], [L * .2, lip * .36], [L * .55, lip * .5], [L * .85, lip * .82], [L, lip], [L * 1.02, lip * .9], [L * 1.02, 0]] });
  if (!low) mb.color(COL.bronzeHi, E.bell).box({ at: [0, 0, .08], size: [.08, .2, .08], bevel: 0 }); // its crown loop
  // the door-mouth (its leaf hinged at one side; the throat behind it burns as it inhales) and three window shutters
  mb.bone("door").color(COL.door).box({ at: [0, .32, 0], size: [.04, .32, .55], bevel: 0 }).color(COL.maw, E.maw).box({ at: [-.06, .32, 0], size: [.015, .26, .45], bevel: 0 });
  for (const b of ["shutL", "shutR", "shutB"]) mb.bone(b).color(COL.timber).box({ at: [0, 0, 0], size: [.03, nh * .55, .1], bevel: 0 }).color(COL.glow, E.shutter).box({ at: [-.03, 0, -.18], size: [.012, nh * .5, .06], bevel: 0 });
  return mb.done();
}
const MESHES = new Map();
export function belfryMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createBelfryTrack() {
  return { pose: createPose(BELFRY_SKELETON), up: createBelfryPose(), deathAt: null, frame: { kind: "belfry", tier: "full", mesh: null, skin: null, boneCount: BELFRY_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 0, air: 0, phase: "", contact: 0, cloud: false } };
}
function lay(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz, x, y, z, s) { setWorldAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz); P.scl[i] = s; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
const GONE = 1e-3;
// the bones laid from the pose's blocks (belfry-rig.ts slots), and the shutters' bones, as indices (made once)
const SLOT_BONES = Int16Array.from([...LEGS.flatMap((l) => [`hip${l}`, `knee${l}`, `foot${l}`]), "nave", "spire", "yokeL", "yokeR"].map((n) => BI[n]));
const SLOT_OF = Int16Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 19, 20, 21]);
const SHUT_BONES = Int16Array.from(["shutL", "shutR", "shutB"].map((n) => BI[n]));
export function sampleBelfry(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, (Number(env.scale) || 1) / Math.max(.6, Number(e.scale) || 1))) * BELFRY_CV.closeViewScale, dead = !!env.dead || !!e.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / BELFRY_CV.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, W = belfryPose(e, t, tr.up, 1), P = tr.pose, bx = (Number(e.x) || 0) + .5, by = (Number(e.y) || 0) + .5, gz = Number(env.z) || 0, B = W.b, c = W.c, s = W.s;
  resetPose(P);
  for (let k = 0; k < SLOT_BONES.length; k++) { const slot = SLOT_OF[k], o = slot * BEL_STRIDE; lay(P, SLOT_BONES[k], c, s, 0, -s, c, 0, 0, 0, 1, env.x + (B[o] - bx) * S, env.y + (B[o + 1] - by) * S, gz + B[o + 2] * S, W.on[slot] ? S : GONE); }
  { const Bl = W.bell; let ux = -Bl.dx, uy = -Bl.dy, uz = -Bl.dz; const um = Math.hypot(ux, uy, uz) || 1; ux /= um; uy /= um; uz /= um; // the bell's up runs from its mouth to its crown
    let fx = c, fy = s, fz = 0; const d = fx * ux + fy * uy + fz * uz; fx -= ux * d; fy -= uy * d; fz -= uz * d; const fm = Math.hypot(fx, fy, fz) || 1; fx /= fm; fy /= fm; fz /= fm;
    const rx = uy * fz - uz * fy, ry = uz * fx - ux * fz, rz = ux * fy - uy * fx, top = Bl.chain ? .45 * FO.bell.length : 0, cx = (Bl.chain ? Bl.x - Bl.dx * top : Bl.px), cy = (Bl.chain ? Bl.y - Bl.dy * top : Bl.py), cz = Bl.chain ? Bl.z - Bl.dz * top : Bl.pz;
    lay(P, BI.bell, fx, fy, fz, rx, ry, rz, ux, uy, uz, env.x + (cx - bx) * S, env.y + (cy - by) * S, gz + cz * S, S); }
  // the door: on the nave's front face, its leaf swung open about its hinge; the shutters on the other three faces
  { const o = 12 * BEL_STRIDE, nx = B[o], ny = B[o + 1], nz = B[o + 2] - FO.nave.hu * .45, h = FO.nave.half + .02, op = W.door * 1.45, oc = Math.cos(op), os = Math.sin(op);
    const hx = nx + c * h + s * .32, hy = ny + s * h - c * .32, fx = c * oc + s * os, fy = s * oc - c * os; // the hinge at the door's left, the leaf turned out
    lay(P, BI.door, fx, fy, 0, -fy, fx, 0, 0, 0, 1, env.x + (hx - bx) * S, env.y + (hy - by) * S, gz + nz * S, S);
    const z2 = B[o + 2] + FO.nave.hu * .78;
    for (let k = 0; k < 3; k++) { const ax = k === 0 ? -s : k === 1 ? s : -c, ay = k === 0 ? c : k === 1 ? -c : -s; lay(P, SHUT_BONES[k], ax, ay, 0, -ay, ax, 0, 0, 0, 1, env.x + (nx + ax * h - bx) * S, env.y + (ny + ay * h - by) * S, gz + z2 * S, S); } }
  writeSkin(P);
  const Fr = tr.frame, tier = env.tier || "full", flick = reduce ? 1 : .88 + .12 * Math.sin(t * 9 + Math.sin(t * 3.1)), tolled = Math.min(1, Math.abs(Number(e.belSwing) || 0) * 1.2);
  Fr.emitK[0] = dead ? 0 : (.25 + 1.1 * W.glow) * flick; Fr.emitK[1] = dead ? 0 : .2 + 1.2 * Math.max(0, W.glow - .35); Fr.emitK[2] = dead ? 0 : .1 + .5 * tolled; Fr.emitK[3] = dead ? 0 : .2 + 1.3 * W.door; Fr.emitA.fill(1);
  Fr.kind = "belfry"; Fr.tier = tier; Fr.mesh = belfryMesh(tier); Fr.skin = P.skin;
  Fr.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .75) / .25) : 1) * (1 - (1 - BELFRY_CV.behind) * clamp01(Number(e.belOver) || 0)); Fr.hit = clamp01(Number(e.hitFlash) || 0) * .5;
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = W.yaw; Fr.scale = S; Fr.shadow = 0; Fr.air = 0; Fr.phase = e.belMove || (W.kneel > .5 ? "kneel" : "walk"); Fr.contact = 0; Fr.cloud = false;
  return Fr;
}
export const BELFRY_CV_RADIUS = BELFRY.radius;
