// The Stormwheel in Close View: the same storm as its Standard View art, on the shared beast rig (close-view-beast-rig.ts). The Hailheart
// (a faceted ice core, emissive), its six hailstones, twelve cloud-puff bones on the turning ring (every second puff of the shared pose's
// 24, drawn larger; the low tier makes them coarse), and two funnel bones that reach down from the ring onto a Funnel Drop's circle;
// every bone a root laid each frame from the shared pose (stormwheel-rig.ts), so the views agree. Its rain, its marks and the eye's rim
// are the ground pass's (stormwheel-render.ts drawStormwheelGround, captured into Close View's floor). Meshes are built once per tier
// and cached; a frame writes only the bones. No allocation per frame.
import { STORMWHEEL } from "./stormwheel.ts";
import { createStormwheelPose, stormwheelPose, STORMWHEEL_FORM } from "./stormwheel-rig.ts";
import { STORMWHEEL_ART } from "./stormwheel-render.ts";
import { defineSkeleton, createPose, resetPose, setWorldAxes, resolveBone, writeSkin, meshBuilder, clamp01, TIER_DETAIL } from "./close-view-beast-rig.ts";

const hex = (s) => parseInt(s.slice(1), 16), A = STORMWHEEL_ART, F = STORMWHEEL_FORM, U = STORMWHEEL;
const COL = Object.freeze({ cloud: hex(A.cloud), cloudMid: hex(A.cloudMid), cloudTop: hex(A.cloudTop), heart: hex(A.heart), heartDark: hex(A.heartDark), heartLight: hex(A.heartLight), hail: hex(A.hail), funnel: hex("#66708a"), cvCloud: hex("#4a5363"), cvCloudMid: hex("#5d6779"), cvCloudTop: hex("#8f9aac") }); // the cloud a shade lighter than the Standard View's: the scene's light darkens it
// Its budget (the beast slot's, BEAST_SLOT.triangles), its emissive channels (1 the heart, 2 the hailstones), its fall.
export const STORMWHEEL_CV = Object.freeze({ triangles: Object.freeze({ full: 2600, balanced: 1500, low: 700 }), emit: Object.freeze({ heart: 1, hail: 2 }), deathMs: 2400, closeViewScale: 1, puffs: 12,
  ring: Object.freeze({ lift: 0, size: .62, behind: -1, side: 6 }), heartZ: .6, funnel: .32 }); // heartZ: the heart and its hail drawn this share of their height, so the low camera keeps them in frame
const HAIL = U.stones.count, PUFFS = STORMWHEEL_CV.puffs;
const BONES = ["heart", ...Array.from({ length: HAIL }, (_, i) => `hail${i}`), ...Array.from({ length: PUFFS }, (_, i) => `puff${i}`), "funnel0", "funnel1"];
export const STORMWHEEL_SKELETON = defineSkeleton(BONES.map((name) => ({ name, parent: null, at: [0, 0, 0] })));
export const STORMWHEEL_BONES = STORMWHEEL_SKELETON.count;
const BI = STORMWHEEL_SKELETON.index, HAIL_BONE = Int16Array.from(Array.from({ length: HAIL }, (_, i) => BI[`hail${i}`])), PUFF_BONE = Int16Array.from(Array.from({ length: PUFFS }, (_, i) => BI[`puff${i}`]));

// ---------------------------------------------------------------- the mesh (built once per tier)
function buildMesh(tier) {
  const mb = meshBuilder(STORMWHEEL_SKELETON, TIER_DETAIL[tier] ?? 1), E = STORMWHEEL_CV.emit, low = tier === "low", full = tier === "full", r = F.heart;
  // the heart: a faceted gem (a coarse ellipsoid reads as cut facets), a pale core inside
  mb.bone("heart").color(COL.heart, E.heart).ellipsoid({ at: [0, 0, 0], radius: [r, r, r * 1.25], rings: low ? 3 : 4, seg: low ? 5 : 6 });
  if (!low) mb.color(COL.heartLight, E.heart).ellipsoid({ at: [0, 0, 0], radius: [r * .45, r * .45, r * .6], rings: 3, seg: 6, phase: .5 });
  for (let i = 0; i < HAIL; i++) mb.bone(`hail${i}`).color(COL.hail, E.hail).ellipsoid({ at: [0, 0, 0], radius: [F.hail, F.hail, F.hail * 1.2], rings: 2, seg: 4 });
  // the cloud puffs: a dark lower lobe and a lit top lobe
  for (let i = 0; i < PUFFS; i++) { mb.bone(`puff${i}`).color(i % 2 ? COL.cvCloud : COL.cvCloudMid).ellipsoid({ at: [0, 0, 0], radius: [1.25, 1.25, .85], rings: low ? 3 : 5, seg: low ? 7 : 11 });
    if (!low) mb.color(COL.cvCloudTop).ellipsoid({ at: [-.25, -.2, .45], radius: [.85, .85, .55], rings: 4, seg: 9 }); }
  // the funnels: a lathe from a narrow foot (z 0) up to a wide mouth under the cloud (z 1, scaled to its reach)
  for (const b of ["funnel0", "funnel1"]) mb.bone(b).color(COL.funnel).lathe({ at: [0, 0, 0], F: [0, 0, 1], U: [1, 0, 0], rings: [[0, .25], [.35, .45], [.7, 1], [1, 1.9]], seg: low ? 8 : 12, smooth: true });
  return mb.done();
}
const MESHES = new Map();
export function stormwheelMesh(tier = "full") { let m = MESHES.get(tier); if (!m) { m = buildMesh(tier); MESHES.set(tier, m); } return m; }

// ---------------------------------------------------------------- a frame
export function createStormwheelTrack() {
  return { pose: createPose(STORMWHEEL_SKELETON), up: createStormwheelPose(), deathAt: null, frame: { kind: "stormwheel", tier: "full", mesh: null, skin: null, boneCount: STORMWHEEL_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4), x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 0, air: 0, phase: "", contact: 0, cloud: false } };
}
function lay(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz, x, y, z, s) { setWorldAxes(P, i, fx, fy, fz, rx, ry, rz, ux, uy, uz); P.scl[i] = s; const b = P.skeleton.bind; P.off[i * 3] = x - b[i * 3]; P.off[i * 3 + 1] = y - b[i * 3 + 1]; P.off[i * 3 + 2] = z - b[i * 3 + 2]; resolveBone(P, i); }
const GONE = 1e-3;
export function sampleStormwheel(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(4, (Number(env.scale) || 1) / Math.max(.6, Number(e.scale) || 1))) * STORMWHEEL_CV.closeViewScale, dead = !!env.dead || !!e.dead;
  if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) tr.deathAt = null; const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / STORMWHEEL_CV.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, W = stormwheelPose(e, t, tr.up), P = tr.pose, bx = (Number(e.x) || 0) + .5, by = (Number(e.y) || 0) + .5, gz = Number(env.z) || 0;
  resetPose(P);
  const H = W.heart, hs = H.spin, c = Math.cos(hs), s = Math.sin(hs);
  lay(P, BI.heart, c, s, 0, -s, c, 0, 0, 0, 1, env.x + (H.x - bx) * S, env.y + (H.y - by) * S, gz + H.z * STORMWHEEL_CV.heartZ * S, dead ? S * Math.max(GONE, 1 - death) : S);
  for (let i = 0; i < HAIL; i++) { const h = W.hail[i]; lay(P, HAIL_BONE[i], 1, 0, 0, 0, 1, 0, 0, 0, 1, env.x + (h.x - bx) * S, env.y + (h.y - by) * S, gz + h.z * STORMWHEEL_CV.heartZ * S, h.on && !dead ? S : GONE); }
  const away = !!(e.retreating || e.fleeTo), spread = W.puffs.length / PUFFS;
  // the ring: its puffs high (`lift` over the shared pose's height), smaller than the Standard View's heaps; the near side (between the
  // camera, which sits south of her, and her: `cull`) is cut away so the cloud never fills the screen
  const C = STORMWHEEL_CV.ring, tx = env.target?.x, ty = env.target?.y, cull = Number.isFinite(tx) && Number.isFinite(ty);
  for (let i = 0; i < PUFFS; i++) { const q = W.puffs[Math.floor(i * spread)], k = (dead ? 1 - clamp01(death * 1.6) : 1) * (away ? .8 : 1), a = Math.atan2(q.y - W.y, q.x - W.x), ca = Math.cos(a), sa = Math.sin(a);
    const near = cull && q.y - .5 > ty + C.behind && Math.abs(q.x - .5 - tx) < C.side;
    lay(P, PUFF_BONE[i], ca, sa, 0, -sa, ca, 0, 0, 0, 1, env.x + (q.x - bx) * S, env.y + (q.y - by) * S, gz + (q.z + C.lift) * S, near ? GONE : Math.max(GONE, S * q.r * C.size * k)); }
  // the funnels: the Funnel Drop's circles as they wind up, and a landing's burst
  let n = 0; const Fx = e.swFx;
  if (Fx && !dead) { for (const q of Fx.marks) { if (n >= 2) break; if (!q.on || q.kind !== "funnel") continue; const k = q.total > 0 ? clamp01(1 - q.warn / q.total) : 1; layFunnel(P, n++, q.x + .5, q.y + .5, k, env, bx, by, gz, S); }
    for (const q of Fx.bursts) { if (n >= 2) break; if (!q.on || q.kind !== 1) continue; layFunnel(P, n++, q.x + .5, q.y + .5, 1, env, bx, by, gz, S); } }
  for (; n < 2; n++) lay(P, BI[n ? "funnel1" : "funnel0"], 1, 0, 0, 0, 1, 0, 0, 0, 1, env.x, env.y, gz, GONE);
  writeSkin(P);
  const Fr = tr.frame, tier = env.tier || "full", pulse = reduce ? 1 : .85 + .15 * Math.sin(t * 3), stun = (Number(e.swStun) || 0) > 0 ? (reduce ? .5 : .4 + .6 * Math.abs(Math.sin(t * 24))) : 1;
  Fr.emitK[0] = dead ? 0 : 1.2 * pulse * stun + .3 * W.close; Fr.emitK[1] = dead ? 0 : 1.1; Fr.emitK[2] = 0; Fr.emitK[3] = 0; Fr.emitA.fill(1);
  Fr.kind = "stormwheel"; Fr.tier = tier; Fr.mesh = stormwheelMesh(tier); Fr.skin = P.skin; Fr.alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1) * clamp01(W.fade + .001); Fr.hit = clamp01(Number(e.hitFlash) || 0) * .5;
  Fr.x = env.x; Fr.y = env.y; Fr.z = gz; Fr.yaw = 0; Fr.scale = S; Fr.shadow = 0; Fr.air = 0; Fr.phase = e.swMove || "drift"; Fr.contact = 0; Fr.cloud = false;
  return Fr;
}
// a funnel bone over (x, y): its mouth up at the cloud, reaching `k` of the way down (a lathe 1 tall, scaled up along its axis)
function layFunnel(P, n, x, y, k, env, bx, by, gz, S) {
  const i = BI[n ? "funnel1" : "funnel0"], top = F.cloudZ + .3, foot = top * (1 - k), h = Math.max(.05, top - foot), r = U.funnel.radius * STORMWHEEL_CV.funnel;
  // non-uniform: the bone's u axis (its length) carries the height, its f and r the mouth's width (the rig scales uniformly, so the
  // axes are scaled: f and r by the width, u by the height, through setWorldAxes' basis)
  setWorldAxes(P, i, r, 0, 0, 0, r, 0, 0, 0, h); P.scl[i] = S; const b = P.skeleton.bind; P.off[i * 3] = env.x + (x - bx) * S - b[i * 3]; P.off[i * 3 + 1] = env.y + (y - by) * S - b[i * 3 + 1]; P.off[i * 3 + 2] = gz + foot * S - b[i * 3 + 2]; resolveBone(P, i);
}
