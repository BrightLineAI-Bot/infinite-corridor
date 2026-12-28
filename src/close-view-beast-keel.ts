// The Lodestar Keel in Close View: the same inverted mountain as its Standard View art, on the shared beast rig (close-view-beast-rig.ts).
// Its bones are roots laid each frame from its pose contract (lodestar-keel-moves.ts: e.keelAlt, e.keelRoll, e.keelYaw, e.keelFin,
// e.keelLash, e.keelEye), so the views agree: the hull (its strata as stacked bands of slate and ochre narrowing to the keel's tip, the
// island's turf on top with a few stunted trees, outcrops on its flanks), 4 fins (slabs of rock round its waist, pivoting as it turns), 6
// root chains of 3 bones each (hanging under it, swaying, whipping down a lane in a Root Lash), and its eye (lode-iron, its light
// emissive channel 1). 24 bones. Capsized, the hull's axis rolls over (a half turn about its side), so the point rises and the roots
// stand up from it. Meshes are built once per tier and cached; a frame writes only the bones. No allocation per frame.
import { KEEL } from "./lodestar-keel.ts";
import { KEEL_ART, KEEL_FORM } from "./lodestar-keel-render.ts";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.ts";

const hex = (s) => parseInt(s.slice(1), 16), A = KEEL_ART, FO = KEEL_FORM;
// a shade brighter and warmer than the Standard View's, so the scene's fog and light do not grey it out
const COL = Object.freeze({ rock: hex("#8f816c"), rockDark: hex("#5e5447"), ochre: hex("#b08b58"), turf: hex("#5f9a40"), turfHi: hex("#7fb556"), tree: hex(A.tree), root: hex("#4a3524"), rootHi: hex("#6b5039"), iron: hex(A.iron), glow: hex(A.glow) });
// Its budget (the beast slot's, and the catalogue's "about 3000" at full), its emissive channel (1 the eye), its presentation scale (a
// mountain seven tiles across would fill the chase camera's frame; its marks keep the true size), the hull's root segment length, and
// its fade while it hangs over her (Close View's camera rides behind her: a hull overhead would hide her and the marks under it).
export const KEEL_CV = Object.freeze({ triangles: Object.freeze({ full: 3000, balanced: 1600, low: 700 }), emit: Object.freeze({ eye: 1 }), closeViewScale: .42, deathMs: 4200, hover: 1.4, /* Close View's chase camera rides low behind her: drawn no higher than this (tiles; its marks and blows keep the true height) */
  seg: .5, waist: .43, roots: 6, fade: Object.freeze({ over: .7, near: 1 }) });
const BONES = ["hull", "fin0", "fin1", "fin2", "fin3"]; for (let i = 0; i < KEEL_CV.roots; i++) for (let j = 0; j < 3; j++) BONES.push(`root${i}_${j}`); BONES.push("eye");
export const KEEL_SKELETON = defineSkeleton(BONES.map((name) => ({ name, parent: null, at: [0, 0, 0] })));
export const KEEL_BONES = KEEL_SKELETON.count;
const BI = KEEL_SKELETON.index;

// ---------------------------------------------------------------- the mesh (built once per tier)
// The hull in its bone's frame: the origin at the centre of its top (the island's turf), +u up out of the turf; the cone hangs down -u to
// its tip at -hull.
function buildMesh(tier) {
  const mb = meshBuilder(KEEL_SKELETON, TIER_DETAIL[tier] ?? 1), full = tier === "full", low = tier === "low", H = FO.hull, W = FO.half, E = KEEL_CV.emit, bands = low ? 3 : FO.layers;
  mb.bone("hull");
  for (let b = 0; b < bands; b++) { const a0 = H * b / bands, a1 = H * (b + 1) / bands, r0 = W * (.1 + .9 * Math.pow(1 - b / bands, .7)), r1 = W * (.1 + .9 * Math.pow(1 - (b + 1) / bands, .7));
    mb.color(b % 2 ? COL.ochre : COL.rock).lathe({ at: [0, 0, 0], F: [0, 0, -1], U: [1, 0, 0], seg: full ? 16 : 10, minSeg: 6, smooth: false, caps: false,
      rings: [[a0, r0], [a0 + .04, r0 * 1.04], [a1, r1]], phase: b * .37 }); }
  mb.color(COL.rockDark).lathe({ at: [0, 0, 0], F: [0, 0, -1], U: [1, 0, 0], seg: 8, minSeg: 5, smooth: false, rings: [[H - .02, W * .12], [H + .25, 0]] }); // its tip
  mb.color(COL.turf).lathe({ at: [0, 0, 0], F: [0, 0, 1], U: [1, 0, 0], seg: full ? 16 : 10, minSeg: 6, rings: [[-.05, W * 1.0], [.06, W * .96], [.12, 0]] }); // the turf on top
  if (!low) { const trees = full ? 5 : 3; for (let i = 0; i < trees; i++) { const a = i * 2.4 + .3, r = W * (.25 + .12 * (i % 3)), x = Math.cos(a) * r, y = Math.sin(a) * r, h = .35 + .1 * (i % 2);
    mb.color(COL.root).box({ at: [x, y, .1 + h * .5], size: [.06, .06, h * .5], bevel: 0 }); mb.color(i % 2 ? COL.tree : COL.turfHi).ellipsoid({ at: [x, y, .2 + h], radius: [.3, .3, .25], rings: 3, seg: 6, minSeg: 5 }); } }
  if (full) for (let i = 0; i < 6; i++) { const a = i * 1.05 + .5, d = .9 + .5 * (i % 3), r = W * (.1 + .9 * Math.pow(1 - d / H, .7)) * .96; // outcrops on its flanks
    mb.color(COL.rockDark).box({ at: [Math.cos(a) * r, Math.sin(a) * r, -d], F: [Math.cos(a), Math.sin(a), 0], U: [0, 0, 1], size: [.2, .32, .22], bevel: .05 }); }
  // the fins: a slab reaching out along the bone's +f, its root at the origin
  for (let i = 0; i < 4; i++) mb.bone(`fin${i}`).color(i % 2 ? COL.rock : COL.ochre).box({ at: [FO.fin.reach * .55, 0, 0], size: [FO.fin.reach * .6, .12, FO.fin.high * .5], taper: .5, bevel: full ? .04 : 0 });
  // the roots: each segment hangs down its bone's -u from the origin, tapering
  for (let i = 0; i < KEEL_CV.roots; i++) for (let j = 0; j < 3; j++) { const w = .1 * (1 - j * .25);
    mb.bone(`root${i}_${j}`).color(j % 2 ? COL.rootHi : COL.root).box({ at: [0, 0, -KEEL_CV.seg / 2], size: [w, w, KEEL_CV.seg / 2 + .02], taper: .25, bevel: 0 }); }
  mb.bone("eye").color(COL.iron).ellipsoid({ at: [0, 0, 0], radius: [FO.eye, FO.eye, FO.eye], rings: full ? 5 : 3, seg: full ? 10 : 6, minSeg: 5 });
  mb.color(COL.glow, E.eye).ellipsoid({ at: [0, 0, -FO.eye * .7], radius: [FO.eye * .45, FO.eye * .45, FO.eye * .45], rings: 3, seg: 6, minSeg: 5 });
  return mb.done();
}
const MESHES = new Map();
export function keelMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createKeelTrack() {
  return { pose: createPose(KEEL_SKELETON), deathAt: null, frame: { kind: "lodestarKeel", tier: "full", mesh: null, skin: null, boneCount: KEEL_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 0, air: 0, phase: "", contact: 0, cloud: false } };
}
function lay(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz, x, y, z, s) { setWorldAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz); P.scl[i] = s; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
const V = new Float64Array(3), HF = { tx: 0, ty: 0, tz: 0, fx: 1, fy: 0, rx: 0, ry: 1, rz: 0, ux: 0, uy: 0, uz: 1, S: 1 };
// a point in the hull's frame (f, r, u from its top's centre) in the world (HF: this frame's hull axes)
function at(f, r, u, out) { const h = HF; out[0] = h.tx + (h.fx * f + h.rx * r + h.ux * u) * h.S; out[1] = h.ty + (h.fy * f + h.ry * r + h.uy * u) * h.S; out[2] = h.tz + (h.rz * r + h.uz * u) * h.S; return out; }
function norm(x, y, z) { const m = Math.hypot(x, y, z) || 1; V[0] = x / m; V[1] = y / m; V[2] = z / m; return V; }
export function sampleKeel(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, (Number(env.scale) || 1) / Math.max(.6, Number(e.scale) || 1))) * KEEL_CV.closeViewScale, dead = !!env.dead || !!e.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / KEEL_CV.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, P = tr.pose, gz = Number(env.z) || 0, H = FO.hull, W = FO.half;
  const alt = Math.min(KEEL_CV.hover, Math.max(0, Number(e.keelAlt ?? KEEL.hover) || 0)), yaw = Number(e.keelYaw) || 0, th = Math.PI * clamp01(Number(e.keelRoll) || 0), fin = Math.max(-1, Math.min(1, Number(e.keelFin) || 0));
  const fx = Math.cos(yaw), fy = Math.sin(yaw), rx0 = -fy, ry0 = fx, ct = Math.cos(th), st = Math.sin(th);
  // the hull's frame rolled about its forward axis: up u = cos·z + sin·r, right r' = cos·r − sin·z
  const ux = st * rx0, uy = st * ry0, uz = ct, rx = ct * rx0, ry = ct * ry0, rz = -st;
  const cz = alt + H / 2, ox = env.x, oy = env.y, topX = ox + ux * H / 2 * S, topY = oy + uy * H / 2 * S, topZ = gz + (cz + uz * H / 2) * S;
  resetPose(P);
  lay(P, BI.hull, fx, fy, 0, rx, ry, rz, ux, uy, uz, topX, topY, topZ, S);
  HF.tx = topX; HF.ty = topY; HF.tz = topZ; HF.fx = fx; HF.fy = fy; HF.rx = rx; HF.ry = ry; HF.rz = rz; HF.ux = ux; HF.uy = uy; HF.uz = uz; HF.S = S;
  const Q = tr.q || (tr.q = new Float64Array(3)), wr = W * (.1 + .9 * Math.pow(1 - KEEL_CV.waist, .7));
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a), p = fin * .45 * (ca >= 0 ? 1 : -1); at(ca * wr * .85, sa * wr * .85, -H * KEEL_CV.waist, Q);
    const dx = fx * ca + rx * sa, dy = fy * ca + ry * sa, dz = rz * sa; // its reach in the world
    const sx = uy * dz - uz * dy, sy = uz * dx - ux * dz, sz = ux * dy - uy * dx, cp = Math.cos(p), sp = Math.sin(p); // its side (u × d); the pivot turns its up toward it
    lay(P, BI[`fin${i}`], dx, dy, dz, sx * cp - ux * sp, sy * cp - uy * sp, sz * cp - uz * sp, ux * cp + sx * sp, uy * cp + sy * sp, uz * cp + sz * sp, Q[0], Q[1], Q[2], S); }
  // the roots: from a ring round its lower strata, each chain bending with its sway and, in a Root Lash, out along the lash's heading
  const lash = clamp01(Number(e.keelLash) || 0), la = Number(e.keelLashA) || 0, lhx = Math.cos(la), lhy = Math.sin(la), seg = KEEL_CV.seg;
  for (let i = 0; i < KEEL_CV.roots; i++) { const a = (i + .5) / KEEL_CV.roots * Math.PI * 2, ring = H * (.72 + .08 * (i % 2)), rr = W * (.1 + .9 * Math.pow(1 - ring / H, .7)) * .85; at(Math.cos(a) * rr, Math.sin(a) * rr, -ring, Q);
    let x = Q[0], y = Q[1], z = Q[2];
    for (let j = 0; j < 3; j++) { const sw = reduce ? 0 : Math.sin(t * 1.3 + i * 1.7 + j * .6) * .25 * (j + 1) / 3, wl = lash * (i % 3 === 1 ? 1 : .7) * (j + 1) / 2;
      const d = norm(-ux + fx * sw + lhx * wl * 1.6, -uy + fy * sw + lhy * wl * 1.6, -uz - wl * .2); const dx = d[0], dy = d[1], dz = d[2]; // its down (the bone's -u)
      let px = -dy, py = dx, pz = 0; const pm = Math.hypot(px, py) || 1; px /= pm; py /= pm; if (pm < 1e-3) { px = rx; py = ry; pz = rz; } // a side across it
      const qx = py * -dz - pz * -dy, qy = pz * -dx - px * -dz, qz = px * -dy - py * -dx; // f = r × u, u = −d
      lay(P, BI[`root${i}_${j}`], qx, qy, qz, px, py, pz, -dx, -dy, -dz, x, y, z, S); x += dx * seg * S; y += dy * seg * S; z += dz * seg * S; } }
  at(0, 0, -H - .1, Q); lay(P, BI.eye, fx, fy, 0, rx, ry, rz, ux, uy, uz, Q[0], Q[1], Q[2], S);
  writeSkin(P);
  const Fr = tr.frame, tier = env.tier || "full", eye = clamp01((Number(e.keelEye) || 0) + (e.keelGrounded ? .3 : 0)), pulse = reduce ? 1 : .85 + .15 * Math.sin(t * 6);
  Fr.emitK[0] = dead ? 0 : (.35 + 1.4 * eye) * pulse; Fr.emitK[1] = Fr.emitK[2] = Fr.emitK[3] = 0; Fr.emitA.fill(1);
  let over = 1; const T = env.target; if (T && Number.isFinite(T.x) && alt > .5 && Math.hypot((Number(e.x) || 0) - T.x, (Number(e.y) || 0) - T.y) < KEEL_CV.fade.near) over = KEEL_CV.fade.over; // hanging over her: see-through
  Fr.kind = "lodestarKeel"; Fr.tier = tier; Fr.mesh = keelMesh(tier); Fr.skin = P.skin;
  Fr.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .75) / .25) : 1) * over; Fr.hit = clamp01(Number(e.hitFlash) || 0) * .5;
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = yaw; Fr.scale = S; Fr.shadow = 0; Fr.air = alt; Fr.phase = e.keelMove || (e.keelGrounded ? "grounded" : "hang"); Fr.contact = 0; Fr.cloud = false;
  return Fr;
}
export const KEEL_CV_RADIUS = KEEL.radius;
