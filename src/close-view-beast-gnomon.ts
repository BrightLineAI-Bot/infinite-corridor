// The Gnomon in Close View: the same sundial as its Standard View art, on the shared beast rig (close-view-beast-rig.ts). Two obelisk
// bones (the lower shaft and the upper blade, which bends and leans, and tips flat for the Sundial Strike), two sun bones (the second
// shown at Two Suns), its plinth, and twelve hour-stone bones as static props round it (a broken one sunk and tilted), every bone a root
// laid each frame from the shared pose (gnomon-rig.ts), so the views agree. The blade is basalt with a gold seam and glowing hour
// notches (emissive), the suns white-gold cores in a warm shell (emissive), each stone sandstone with a lit notch that flares before
// it fires. Its shadows, marks and bolts are the ground pass's (gnomon-render.ts drawGnomonGround, captured into Close View's floor).
// Meshes are built once per tier and cached; a frame writes only the bones. No allocation per frame.
import { GNOMON } from "./gnomon.ts";
import { createGnomonPose, gnomonPose, GNOMON_FORM } from "./gnomon-rig.ts";
import { GNOMON_ART } from "./gnomon-render.ts";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.ts";

const hex = (s) => parseInt(s.slice(1), 16), A = GNOMON_ART, F = GNOMON_FORM, U = GNOMON;
const COL = Object.freeze({ lit: hex("#4a4550"), dark: hex("#1f1c25"), seam: hex(A.seam), notch: hex(A.notch), sun: hex(A.sun), corona: hex("#ffbf4a"), sun2: hex(A.sun2), stone: hex(A.stone), stoneDark: hex(A.stoneDark), plinth: hex(A.plinth) });
// Its budget (the beast slot's, BEAST_SLOT.triangles), its emissive channels (1 the blade's seam and notches, 2 the first sun, 3 the
// stones' notches, 4 the second sun), its fall and how see-through the blade is when it stands between her and the camera.
export const GNOMON_CV = Object.freeze({ triangles: Object.freeze({ full: 2400, balanced: 1400, low: 700 }), emit: Object.freeze({ seam: 1, sun: 2, stone: 3, sun2: 4 }), deathMs: 2600, closeViewScale: 1, near: 3, behind: .55 });
const STONES = U.dial.stones;
const BONES = ["shaft", "blade", "sun0", "sun1", "plinth", ...Array.from({ length: STONES }, (_, i) => `stone${i}`)];
export const GNOMON_SKELETON = defineSkeleton(BONES.map((name) => ({ name, parent: null, at: [0, 0, 0] })));
export const GNOMON_BONES = GNOMON_SKELETON.count;
const BI = GNOMON_SKELETON.index, STONE_BONE = Int16Array.from(Array.from({ length: STONES }, (_, i) => BI[`stone${i}`]));

// ---------------------------------------------------------------- the mesh (built once per tier); each bone's u axis runs up its part
function buildMesh(tier) {
  const mb = meshBuilder(GNOMON_SKELETON, TIER_DETAIL[tier] ?? 1), E = GNOMON_CV.emit, low = tier === "low", full = tier === "full", H = U.height, L1 = H * F.shaft, L2 = H - L1;
  // the shaft: a tapered square column of basalt from the foot to the bend, its lit and dark faces
  mb.bone("shaft").color(COL.lit).box({ at: [0, 0, L1 / 2], size: [F.foot / 2, F.foot / 2 * .62, L1 / 2], taper: 1 - F.mid / F.foot, bevel: full ? .08 : 0 });
  mb.color(COL.seam, E.seam).box({ at: [F.foot / 2 * .82, 0, L1 / 2], size: [.03, .05, L1 / 2 * .98], bevel: 0 });
  if (!low) for (let i = 1; i <= 3; i++) mb.color(COL.notch, E.seam).box({ at: [F.foot / 2 * (1 - .2 * i / 4) * .9, 0, L1 * i / 4], size: [.05, F.foot / 2 * .45, .05], bevel: 0 });
  // the blade: tapering to a point, the seam running on up it
  mb.bone("blade").color(COL.dark).box({ at: [0, 0, L2 / 2], size: [F.mid / 2, F.mid / 2 * .62, L2 / 2], taper: 1 - F.tip / F.mid, bevel: full ? .06 : 0 });
  mb.color(COL.seam, E.seam).box({ at: [F.mid / 2 * .62, 0, L2 / 2], size: [.03, .04, L2 / 2 * .95], taper: .7, bevel: 0 });
  if (!low) for (let i = 1; i <= 3; i++) mb.color(COL.notch, E.seam).box({ at: [F.mid / 2 * (1 - .8 * i / 4) * .9, 0, L2 * i / 4], size: [.04, F.mid / 2 * .4 * (1 - .6 * i / 4), .045], bevel: 0 });
  // the suns: a white core in a warm shell (emissive)
  for (const [b, ch, c] of [["sun0", E.sun, COL.sun], ["sun1", E.sun2, COL.sun2]]) { mb.bone(b).color(c, ch).ellipsoid({ at: [0, 0, 0], radius: [F.sunR * .7, F.sunR * .7, F.sunR * .7], rings: low ? 4 : 7, seg: low ? 8 : 14 });
    if (!low) mb.color(COL.corona, ch).ellipsoid({ at: [0, 0, 0], radius: [F.sunR * .95, F.sunR * .95, F.sunR * .95], rings: 6, seg: 12, phase: .3 }); }
  // the plinth: a low disc of sandstone round its foot
  mb.bone("plinth").color(COL.plinth).lathe({ at: [0, 0, 0], F: [0, 0, 1], U: [1, 0, 0], rings: [[0, F.plinth / 2], [.14, F.plinth / 2 * .94], [.14, 0]], seg: low ? 10 : 18, smooth: false });
  // the hour stones: squat sandstone blocks, a lit notch on their face
  for (let i = 0; i < STONES; i++) { const w = F.stoneW / 2, h = F.stoneH / 2; mb.bone(`stone${i}`).color(i % 2 ? COL.stone : COL.stoneDark).box({ at: [0, 0, h], size: [w, w, h], taper: .18, bevel: 0 });
    mb.color(COL.notch, E.stone).box({ at: [w * 1.01, 0, h * 1.25], size: [.02, w * .22, h * .32], bevel: 0 }); }
  return mb.done();
}
const MESHES = new Map();
export function gnomonMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createGnomonTrack() {
  return { pose: createPose(GNOMON_SKELETON), up: createGnomonPose(), deathAt: null, frame: { kind: "gnomon", tier: "full", mesh: null, skin: null, boneCount: GNOMON_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 0, air: 0, phase: "", contact: 0, cloud: false } };
}
function lay(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz, x, y, z, s) { setWorldAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz); P.scl[i] = s; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
// a part along (dx, dy, dz) from (x, y, z): its u up the part, its f across it toward the azimuth's side
function layAlong(P, i, x0, y0, z0, x1, y1, z1, env, bx, by, gz, S) {
  let ux = x1 - x0, uy = y1 - y0, uz = z1 - z0; const m = Math.hypot(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m;
  let fx = -uy, fy = ux, fz = 0; const fm = Math.hypot(fx, fy) || 1; if (fm < 1e-3) { fx = 1; fy = 0; } else { fx /= fm; fy /= fm; }
  const rx = uy * fz - uz * fy, ry = uz * fx - ux * fz, rz = ux * fy - uy * fx;
  lay(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz, env.x + (x0 - bx) * S, env.y + (y0 - by) * S, gz + z0 * S, S);
}
export function sampleGnomon(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, (Number(env.scale) || 1) / Math.max(.6, Number(e.scale) || 1))) * GNOMON_CV.closeViewScale, dead = !!env.dead || !!e.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / GNOMON_CV.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, W = gnomonPose(e, t, tr.up), P = tr.pose, bx = (Number(e.x) || 0) + .5, by = (Number(e.y) || 0) + .5, gz = Number(env.z) || 0, GONE = 1e-3;
  resetPose(P);
  layAlong(P, BI.shaft, W.x, W.y, 0, W.midX, W.midY, W.midZ, env, bx, by, gz, S);
  layAlong(P, BI.blade, W.midX, W.midY, W.midZ, W.topX, W.topY, W.topZ, env, bx, by, gz, S);
  for (let k = 0; k < 2; k++) { const Q = W.sun[k], on = !dead && Q.k > .03, sp = reduce ? 0 : t * (k ? -1.2 : 1.2), c = Math.cos(sp), s = Math.sin(sp);
    lay(P, BI[`sun${k}`], c, s, 0, -s, c, 0, 0, 0, 1, env.x + (Q.x - bx) * S, env.y + (Q.y - by) * S, gz + Q.z * S, on ? S * (.4 + .6 * Q.k) : GONE); }
  lay(P, BI.plinth, 1, 0, 0, 0, 1, 0, 0, 0, 1, env.x, env.y, gz, S);
  const hide = !!(e.retreating || e.fleeTo);
  for (let i = 0; i < STONES; i++) { const q = W.stones[i], a = Math.atan2(q.y - W.y, q.x - W.x), c = Math.cos(a), s = Math.sin(a), lean = q.broken ? .45 : 0, cl = Math.cos(lean), sl = Math.sin(lean);
    // its face (f) looks out from the dial; broken, it is sunk and leans outward
    lay(P, STONE_BONE[i], c * cl, s * cl, -sl, -s, c, 0, c * sl, s * sl, cl, env.x + (q.x - bx) * S, env.y + (q.y - by) * S, gz - (q.broken ? F.stoneH * .45 : 0) * S, hide ? GONE : S); }
  writeSkin(P);
  const Fr = tr.frame, tier = env.tier || "full", pulse = reduce ? 1 : .85 + .15 * Math.sin(t * 5), stall = (Number(e.gnoStall) || 0) > 0 ? (reduce ? .5 : .4 + .6 * Math.abs(Math.sin(t * 22))) : 1, dim = 1 - .7 * W.hide;
  Fr.emitK[0] = dead ? 0 : .6 + .5 * clamp01((Number(e.gnoUmbra) || 0) / 5) + .3 * W.dark; Fr.emitK[1] = dead ? 0 : 1.35 * pulse * stall * dim; Fr.emitK[2] = dead ? 0 : (Number(e.gnoFlare) || 0) ? 1.6 : .55; Fr.emitK[3] = dead ? 0 : 1.25 * W.two * pulse * stall * dim; Fr.emitA.fill(1);
  // see-through while the blade stands between her and the camera close behind her (she is north of its foot, under its lean)
  const tx = env.target?.x, ty = env.target?.y, near = Number.isFinite(tx) && Math.hypot(tx - (Number(e.x) || 0), ty - (Number(e.y) || 0)) < GNOMON_CV.near;
  Fr.kind = "gnomon"; Fr.tier = tier; Fr.mesh = gnomonMesh(tier); Fr.skin = P.skin; Fr.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * (dead ? 1 - clamp01((death - .75) / .25) : 1) * (near ? GNOMON_CV.behind : 1); Fr.hit = clamp01(Number(e.hitFlash) || 0) * .5;
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = W.az; Fr.scale = S; Fr.shadow = 0; Fr.air = 0; Fr.phase = e.gnoMove || "stand"; Fr.contact = 0; Fr.cloud = false;
  return Fr;
}
