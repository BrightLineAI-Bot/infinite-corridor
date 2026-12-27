// The Wandering Belfry in Close View (reworked 2026-12-27: "make it more mysterious and engaging"): the same eerie walking cathedral
// tower as its Standard View art, on the shared beast rig (close-view-beast-rig.ts). Its bones are roots laid each frame from the shared
// pose (belfry-rig.ts), so the views agree: 4 legs × 3 blocks (hip, knee, foot; each knee carries its pier and flying buttress up to the
// nave's corner), the nave (its ledge, the open belfry's posts and its eave ride on it; gothic lancets lit by a cold ghost-light with an
// empty choir's silhouettes standing in them, a dark door-mouth, bell ropes), the crooked spire (tilted), the yoke's 2 halves, the
// verdigris bell, 4 shutters (the door-mouth and three window shutters), 4 stilts (a broken leg's timber-and-iron frame) and the strain
// (glowing cracks laid on the exposed leg's knee). 26 bones. Emissive channels: 1 the windows (flare for Choir Windows), 2 the strain's
// cracks (pulsing), 3 the bell (flashes as it tolls), 4 the door's throat (burns while it inhales). A broken leg's knee and foot are laid
// at nothing and its stilt is laid in their place. Meshes are built once per tier and cached; a frame writes only the bones.
import { BELFRY } from "./belfry.ts";
import { createBelfryPose, belfryPose, BEL_STRIDE, BELFRY_FORM, BEL_MAT } from "./belfry-rig.ts";
import { BELFRY_ART } from "./belfry-render.ts";
import { BELFRY_PARTS } from "./belfry.ts";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.ts";

const hex = (s) => parseInt(s.slice(1), 16), A = BELFRY_ART, FO = BELFRY_FORM;
const COL = Object.freeze({ stone: hex("#6f6b61"), stone2: hex("#5f5c53"), dark: hex("#45423b"), moss: hex(A.moss), roof: hex(A.roof), timber: hex(A.timber), frame: hex("#7d5e40"), iron: hex(A.iron),
  bronze: hex(A.bronze), bronzeHi: hex(A.bronzeHi), window: hex(A.window), glow: hex(A.glow), choir: hex(A.choir), maw: hex(A.maw), door: hex(A.door), rope: hex(A.rope), strain: hex(A.strain) });
// Its budget (the beast slot's, and the catalogue's "about 2400" at full), its emissive channels and its presentation.
export const BELFRY_CV = Object.freeze({ triangles: Object.freeze({ full: 2600, balanced: 1400, low: 600 }), emit: Object.freeze({ window: 1, strain: 2, bell: 3, maw: 4 }),
  closeViewScale: .5, /* presentation only: a ten-tile tower would fill the chase camera's frame; its marks keep the true size */ deathMs: 4200, behind: .45,
  stiltHu: 1.15 /* a stilt's mesh half height (tiles): the span from a stump to the ground standing */ });
const LEGS = ["FL", "FR", "BL", "BR"], BONES = [];
for (const l of LEGS) BONES.push(`hip${l}`, `knee${l}`, `foot${l}`);
BONES.push("nave", "spire", "yokeL", "yokeR", "bell", "door", "shutL", "shutR", "shutB");
for (const l of LEGS) BONES.push(`stilt${l}`);
BONES.push("strain");
export const BELFRY_SKELETON = defineSkeleton(BONES.map((name) => ({ name, parent: null, at: [0, 0, 0] })));
export const BELFRY_BONES = BELFRY_SKELETON.count;
const BI = BELFRY_SKELETON.index;

// ---------------------------------------------------------------- the mesh (built once per tier)
function buildMesh(tier) {
  const mb = meshBuilder(BELFRY_SKELETON, TIER_DETAIL[tier] ?? 1), full = tier === "full", low = tier === "low", E = BELFRY_CV.emit, bv = full ? .14 : 0;
  const nh = FO.nave.half, nu = FO.nave.hu, ledgeZ = nu + FO.ledge.hu, postZ = nu + FO.ledge.hu * 2 + FO.post.hu, roofZ = postZ + FO.post.hu + FO.roof.hu;
  LEGS.forEach((l, li) => {
    const P = BELFRY_PARTS.parts[li], sf = P.at[0] > 0 ? 1 : -1, sr = P.side;
    mb.bone(`hip${l}`).color(COL.stone2).box({ at: [0, 0, 0], size: [FO.hip.half, FO.hip.half, FO.hip.half], taper: FO.hip.taper, bevel: bv });
    if (!low) for (const [x, y] of [[sf * FO.hip.half, 0], [0, sr * FO.hip.half]]) mb.color(COL.dark).box({ at: [x * 1.02, y * 1.02, -.05], size: [x ? .09 : .12, y ? .09 : .12, FO.hip.half * .9], taper: .5, bevel: 0 }); // buttress fins
    const kh = FO.knee.half, ku = FO.knee.half * 1.3;
    mb.bone(`knee${l}`).color(COL.dark).box({ at: [0, 0, 0], size: [kh, kh, ku], taper: FO.knee.taper, bevel: bv });
    if (!low) { // its pier rising outside the hip, a pinnacle on it, and the flyer leaning in to the nave's corner (moss along its back)
      const px = sf * (kh + .12), py = sr * (kh + .12), ph = 1.9; mb.color(COL.stone).box({ at: [px, py, ku + ph * .5 - .1], size: [.17, .17, ph * .5], taper: .15, bevel: 0 });
      mb.color(COL.dark).box({ at: [px, py, ku + ph + .2], size: [.14, .14, .32], taper: 1, bevel: 0 });
      const fx0 = px, fy0 = py, fz0 = ku + ph * .82, fx1 = -sf * .45, fy1 = -sr * .45, fz1 = ku + ph + 1.15, dx = fx1 - fx0, dy = fy1 - fy0, dz = fz1 - fz0, L = Math.hypot(dx, dy, dz);
      mb.color(COL.stone).box({ at: [(fx0 + fx1) / 2, (fy0 + fy1) / 2, (fz0 + fz1) / 2], F: [dx / L, dy / L, dz / L], U: [0, 0, 1], size: [L / 2, .11, .12], bevel: 0 });
    }
    mb.bone(`foot${l}`).color(COL.stone2).box({ at: [0, 0, 0], size: [FO.foot.half, FO.foot.half, FO.foot.hu], bevel: bv });
    // the stilt: four timber uprights (low: one), its iron shoe, and at full two cross-braces and an iron band
    const sh = FO.stilt.half, H = BELFRY_CV.stiltHu; mb.bone(`stilt${l}`).color(COL.frame);
    if (low) mb.box({ at: [0, 0, 0], size: [sh * .6, sh * .6, H], bevel: 0 });
    else { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) mb.box({ at: [x * sh, y * sh, 0], size: [.085, .085, H], bevel: 0 }); }
    if (full) {
      const bl = Math.hypot(sh * 2, H * 2) / 2; for (const [F, at] of [[[0, 1, 0], [sh, 0, 0]], [[1, 0, 0], [0, sh, 0]]]) mb.color(COL.timber).box({ at, F: [F[0] * sh * 2 / (bl * 2), F[1] * sh * 2 / (bl * 2), H * 2 / (bl * 2)], U: [0, 0, 1], size: [bl, .05, .05], bevel: 0 });
    }
    mb.color(COL.iron).box({ at: [0, 0, -H + FO.stilt.shoeHu], size: [FO.stilt.shoe, FO.stilt.shoe, FO.stilt.shoeHu], bevel: 0 });
  });
  // the nave and what rides on it: the ledge, the open belfry's four posts, its eave; the lancets on its four sides, two tiers of two
  mb.bone("nave").color(COL.stone).box({ at: [0, 0, 0], size: [nh, nh, nu], bevel: full ? .05 : 0 });
  if (full) for (const [x, y] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) mb.color(COL.dark).box({ at: [x * nh, y * nh, 0], size: [.14, .14, nu * 1.01], bevel: 0 }); // its corner quoins
  if (full) mb.color(COL.dark).box({ at: [0, 0, -nu * .86], size: [nh * 1.012, nh * 1.012, nu * .14], bevel: 0 }).color(COL.moss).box({ at: [0, 0, nu * .93], size: [nh * 1.012, nh * 1.012, nu * .07], bevel: 0 }); // grime gathered at its foot, moss under its ledge
  mb.color(COL.dark).box({ at: [0, 0, ledgeZ], size: [FO.ledge.half, FO.ledge.half, FO.ledge.hu], bevel: 0 });
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) mb.color(COL.stone).box({ at: [sx * FO.post.at, sy * FO.post.at, postZ], size: [FO.post.half, FO.post.half, FO.post.hu], bevel: full ? .2 : 0 });
  mb.color(COL.roof).box({ at: [0, 0, roofZ], size: [FO.roof.half, FO.roof.half, FO.roof.hu], taper: FO.roof.taper, bevel: 0 });
  for (let side = 0; side < 4; side++) { const fx = [1, -1, 0, 0][side], fy = [0, 0, 1, -1][side], F = fx ? [0, fx, 0] : [fy, 0, 0], U = [0, 0, 1];
    for (const z of [-.24, .55]) for (const o of [-.5, .5]) { if (side === 0 && z < 0) continue; // the front's lower tier is the door
      const at = [fx * (nh + .01) + (!fx ? o * nh : 0), fy * (nh + .01) + (!fy ? o * nh : 0), z * nu], out = [fx * .02, fy * .02, 0];
      mb.color(COL.glow, E.window).box({ at, F, U, size: [nh * .2, .03, nu * .26], bevel: 0 });
      if (full) mb.box({ at: [at[0], at[1], at[2] + nu * .26 + .14], F, U, size: [nh * .2, .03, .16], taper: 1, bevel: 0 }); // its pointed head
      if (!low && (full || z > 0)) for (const c of full ? [-.45, .45] : [0]) { const cx = !fx ? c * nh * .16 : 0, cy = !fy ? c * nh * .16 : 0; // the empty choir standing in it
        mb.color(COL.choir).box({ at: [at[0] + out[0] + cx * 1.2, at[1] + out[1] + cy * 1.2, at[2] - nu * .08], F, U, size: [nh * .06, .02, nu * .16], taper: .5, bevel: 0 }); } } }
  // the door-mouth's pointed head and a faint light far inside it
  if (!low) mb.color(COL.door).box({ at: [nh + .01, 0, -nu * .45 + .55 + .14], F: [0, 1, 0], U: [0, 0, 1], size: [.3, .03, .16], taper: 1, bevel: 0 });
  if (!low) mb.color(COL.maw, E.window).box({ at: [nh - .02, 0, -nu * .45 - .4], F: [0, 1, 0], U: [0, 0, 1], size: [.18, .02, .1], bevel: 0 });
  // its bell ropes down the nave's front
  if (!low) for (const r of [-.75, .55]) mb.color(COL.rope).box({ at: [nh + .05, r, nu * .2], size: [.025, .025, nu * .95], bevel: 0 });
  mb.bone("spire").color(COL.roof).box({ at: [0, 0, 0], size: [FO.spire.half, FO.spire.half, FO.spire.hu], taper: FO.spire.taper, bevel: 0 });
  if (!low) mb.color(COL.iron).box({ at: [.05, .08, FO.spire.hu + .3], size: [.03, .03, .32], bevel: 0 }).color(COL.bronzeHi).ellipsoid({ at: [.05, .1, FO.spire.hu + .66], radius: [.1, .1, .1], rings: 3, seg: 6 });
  for (const b of ["yokeL", "yokeR"]) mb.bone(b).color(COL.timber).box({ at: [0, 0, 0], size: [FO.yoke.thick, FO.yoke.half, FO.yoke.thick], bevel: 0 });
  // the bell: hung down its bone's -u from its crown
  const L = FO.bell.length, lip = FO.bell.lip; mb.bone("bell").color(COL.bronze, E.bell).lathe({ at: [0, 0, 0], F: [0, 0, -1], U: [1, 0, 0], seg: full ? 14 : low ? 7 : 10, minSeg: 6,
    rings: low ? [[0, 0], [L * .2, lip * .36], [L * .85, lip * .82], [L, lip], [L * 1.02, 0]] : [[0, 0], [.02, lip * .28], [L * .2, lip * .36], [L * .55, lip * .5], [L * .85, lip * .82], [L, lip], [L * 1.02, lip * .9], [L * 1.02, 0]] });
  if (!low) mb.color(COL.bronzeHi, E.bell).box({ at: [0, 0, .08], size: [.08, .2, .08], bevel: 0 }); // its crown loop
  // the door-mouth (its leaf hinged at one side; the throat behind it burns as it inhales) and three window shutters
  mb.bone("door").color(COL.door).box({ at: [0, .32, 0], size: [.04, .32, .55], bevel: 0 }).color(COL.maw, E.maw).box({ at: [-.06, .32, 0], size: [.015, .26, .45], bevel: 0 });
  if (!low) for (const b of ["shutL", "shutR", "shutB"]) mb.bone(b).color(COL.timber).box({ at: [0, 0, 0], size: [.03, nh * .55, .1], bevel: 0 }).color(COL.glow, E.window).box({ at: [-.03, 0, -.18], size: [.012, nh * .5, .06], bevel: 0 });
  // the strain: glowing cracks over the knee's four faces (laid on the exposed leg)
  mb.bone("strain").color(COL.strain, E.strain); const kh = FO.knee.half + .015, ku = FO.knee.half * 1.3;
  for (let side = 0; side < (low ? 1 : 4); side++) { const fx = [1, -1, 0, 0][side], fy = [0, 0, 1, -1][side], F = fx ? [0, fx, 0] : [fy, 0, 0];
    for (let k = 0; k < (low ? 1 : 2); k++) { const z = (k ? -.35 : .3) * ku, o = (k ? .2 : -.15) * kh, ang = k ? -.5 : .45;
      mb.box({ at: [fx * kh + (!fx ? o : 0), fy * kh + (!fy ? o : 0), z], F, U: [Math.sin(ang) * (fx ? 0 : 1), Math.sin(ang) * (fy ? 0 : 1), Math.cos(ang)], size: [.05, .02, ku * .55], bevel: 0 }); } }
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
// the bones laid from the pose's blocks (belfry-rig.ts slots), and the shutters', stilts' and strain's bones, as indices (made once)
const SLOT_BONES = Int16Array.from([...LEGS.flatMap((l) => [`hip${l}`, `knee${l}`, `foot${l}`]), "nave", "spire", "yokeL", "yokeR"].map((n) => BI[n]));
const SLOT_OF = Int16Array.from([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 19, 20, 21]);
const SHUT_BONES = Int16Array.from(["shutL", "shutR", "shutB"].map((n) => BI[n]));
const STILT_BONES = Int16Array.from(LEGS.map((l) => BI[`stilt${l}`]));
export function sampleBelfry(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, (Number(env.scale) || 1) / Math.max(.6, Number(e.scale) || 1))) * BELFRY_CV.closeViewScale, dead = !!env.dead || !!e.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / BELFRY_CV.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, W = belfryPose(e, t, tr.up, 1), P = tr.pose, bx = (Number(e.x) || 0) + .5, by = (Number(e.y) || 0) + .5, gz = Number(env.z) || 0, B = W.b, c = W.c, s = W.s;
  resetPose(P);
  for (let k = 0; k < SLOT_BONES.length; k++) { const slot = SLOT_OF[k], o = slot * BEL_STRIDE, stilted = slot < 12 && slot % 3 !== 0 && ((B[o + 9] | 0) === BEL_MAT.frame || (B[o + 9] | 0) === BEL_MAT.iron);
    if (slot === 19) { const cr = B[o + 10] / (2 * (B[o + 7] || 1)), um = Math.hypot(cr, 1), ux = -s * cr / um, uy = c * cr / um, uz = 1 / um, rx = uy * 0 - uz * s, ry = uz * c - ux * 0, rz = ux * s - uy * c; // the crooked spire: its up tilted toward its right
      lay(P, SLOT_BONES[k], c, s, 0, rx, ry, rz, ux, uy, uz, env.x + (B[o] - s * B[o + 10] * .5 - bx) * S, env.y + (B[o + 1] + c * B[o + 10] * .5 - by) * S, gz + B[o + 2] * S, W.on[slot] ? S : GONE); continue; }
    lay(P, SLOT_BONES[k], c, s, 0, -s, c, 0, 0, 0, 1, env.x + (B[o] - bx) * S, env.y + (B[o + 1] - by) * S, gz + B[o + 2] * S, W.on[slot] && !stilted ? S : GONE); }
  // the stilts: a broken leg's knee slot is its frame (laid at the frame's centre, its foot on the ground)
  for (let l = 0; l < 4; l++) { const o = (l * 3 + 1) * BEL_STRIDE, on = W.on[l * 3 + 1] && (B[o + 9] | 0) === BEL_MAT.frame, zc = B[o + 2] - B[o + 7] + BELFRY_CV.stiltHu;
    lay(P, STILT_BONES[l], c, s, 0, -s, c, 0, 0, 0, 1, env.x + (B[o] - bx) * S, env.y + (B[o + 1] - by) * S, gz + zc * S, on ? S : GONE); }
  // the strain: on the exposed leg's knee, swelling in as it comes
  { const x = W.exposed, o = (Math.max(0, x) * 3 + 1) * BEL_STRIDE; lay(P, BI.strain, c, s, 0, -s, c, 0, 0, 0, 1, env.x + (B[o] - bx) * S, env.y + (B[o + 1] - by) * S, gz + B[o + 2] * S, x >= 0 && W.exposeK > .02 && !dead ? S * (.6 + .4 * W.exposeK) : GONE); }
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
  const Fr = tr.frame, tier = env.tier || "full", flick = reduce ? 1 : .84 + .16 * Math.sin(t * 7 + Math.sin(t * 2.3) * 2), tolled = Math.min(1, Math.abs(Number(e.belSwing) || 0) * 1.2), pulse = reduce ? .85 : .65 + .35 * Math.sin(t * BELFRY.expose.pulse * Math.PI * 2);
  Fr.emitK[0] = dead ? 0 : (.45 + 1.1 * W.glow) * flick; Fr.emitK[1] = dead ? 0 : (.4 + 1.2 * pulse) * W.exposeK; Fr.emitK[2] = dead ? 0 : .1 + .5 * tolled; Fr.emitK[3] = dead ? 0 : .2 + 1.3 * W.door; Fr.emitA.fill(1);
  Fr.kind = "belfry"; Fr.tier = tier; Fr.mesh = belfryMesh(tier); Fr.skin = P.skin;
  Fr.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .75) / .25) : 1) * (1 - (1 - BELFRY_CV.behind) * clamp01(Number(e.belOver) || 0)); Fr.hit = clamp01(Number(e.hitFlash) || 0) * .5;
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = W.yaw; Fr.scale = S; Fr.shadow = 0; Fr.air = 0; Fr.phase = e.belMove || (W.kneel > .5 ? "kneel" : "walk"); Fr.contact = 0; Fr.cloud = false;
  return Fr;
}
export const BELFRY_CV_RADIUS = BELFRY.radius;
