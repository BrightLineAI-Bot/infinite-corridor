// The Hoopwarden in Close View (Tim, 2026-12-26; design catalogue M3): the standard view's wheel (hoop-render.ts) as one skinned body on
// the shared beast rig. A bronze rim of plates in two halves (`rimA` the upper, `rimB` the lower, so a half-wheel shows its own), eight
// bone spokes each on a bone of its own, four rim blades that slide out, and the hub with its eye (emissive) on both faces. It rolls on
// its edge (the wheel turns by how far it has rolled), spins like a coin, tips over flat where it falls, and the spokes it throws fly
// as two javelin bones of its own (`jav0`, `jav1`) placed where the game's spokes are, while their sockets stand empty. Nothing here
// changes timing, damage, reach or targeting: it reads only the pose contract (hoopwarden.ts).
import { defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, writeSkin, meshBuilder, clamp01, smooth, span, kick } from "./close-view-beast-rig.ts";
import { HOOP, hoopHeading } from "./hoopwarden.ts";

export const HOOP_RIG = Object.freeze({
  closeViewScale: 1, // the wheel is already its own size in tiles (HOOP.body.radius)
  R: HOOP.body.radius, halfR: HOOP.body.halfRadius, band: .12, thick: .16, spoke: .05, hub: .3, eye: .12, bladeOut: .3,
  segs: Object.freeze({ full: 20, balanced: 14, low: 10 }), turnRate: 6, deathMs: 1400, hitMs: 300,
});
const R = HOOP_RIG, TAU = Math.PI * 2;
export const HOOP_SKELETON = defineSkeleton([
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'wheel', parent: 'root', at: [0, 0, R.R] },
  { name: 'hub', parent: 'wheel', at: [0, 0, 0] },
  { name: 'rimA', parent: 'wheel', at: [0, 0, 0] }, { name: 'rimB', parent: 'wheel', at: [0, 0, 0] },
  ...Array.from({ length: 8 }, (_, i) => ({ name: 'spoke' + i, parent: 'wheel', at: [0, 0, 0] })),
  ...Array.from({ length: 4 }, (_, i) => ({ name: 'blade' + i, parent: 'wheel', at: [0, 0, 0] })),
  { name: 'jav0', parent: 'root', at: [0, 0, .5] }, { name: 'jav1', parent: 'root', at: [0, 0, .5] },
]);
const BI = HOOP_SKELETON.index, E_EYE = 1;
const C = Object.freeze({ rim: 0xb98a3e, rimDark: 0x6e4a22, bone: 0xe9dcc0, boneDark: 0xa8987a, blade: 0xd8dde2, hub: 0x5a3c1c, eye: 0xffcf5a });
const spokeAngle = (i) => (i / 8) * TAU + Math.PI / 8;
const bladeAngle = (i) => (i / 4) * TAU + .4;
// the wheel lies in its (f, u) plane, its axle along r
function buildHoopMesh(tier) {
  const detail = tier === 'full' ? 1 : tier === 'low' ? .4 : .7, B = meshBuilder(HOOP_SKELETON, detail), n = R.segs[tier] || R.segs.full, rm = R.R - R.band / 2;
  for (let k = 0; k < n; k++) { const a = (k + .5) / n * TAU, c = Math.cos(a), s = Math.sin(a), len = TAU * rm / n * .54;
    B.bone(s >= 0 ? 'rimA' : 'rimB').color(k % 2 ? C.rim : C.rimDark).box({ at: [c * rm, 0, s * rm], F: [-s, 0, c], U: [c, 0, s], size: [len, R.thick / 2, R.band / 2], bevel: .3 }); }
  for (let i = 0; i < 8; i++) { const a = spokeAngle(i), c = Math.cos(a), s = Math.sin(a), r0 = R.hub * .8, r1 = R.R - R.band, m = (r0 + r1) / 2;
    B.bone('spoke' + i).color(i % 2 ? C.bone : C.boneDark).box({ at: [c * m, 0, s * m], F: [c, 0, s], U: [0, 1, 0], size: [(r1 - r0) / 2, R.spoke, R.spoke], bevel: .2 }); }
  for (let i = 0; i < 4; i++) { const a = bladeAngle(i), c = Math.cos(a), s = Math.sin(a);
    B.bone('blade' + i).color(C.blade).slab({ at: [c * (R.R - .05), 0, s * (R.R - .05)], F: [-s, 0, c], U: [c, 0, s], thick: .04, points: [[-.18, 0], [.12, 0], [-.02, R.bladeOut]] }); }
  B.bone('hub').color(C.hub).lathe({ at: [0, 0, 0], F: [0, 1, 0], U: [0, 0, 1], rings: [[-.13, .06], [-.13, R.hub], [.13, R.hub], [.13, .06]], seg: 12, smooth: false });
  for (const side of [-1, 1]) B.bone('hub').color(C.eye, E_EYE).ellipsoid({ at: [0, side * .14, 0], radius: [R.eye, .04, R.eye], rings: 4, seg: 10 });
  for (const j of ['jav0', 'jav1']) { B.bone(j).color(C.bone).box({ at: [0, 0, 0], size: [(R.R - R.band - R.hub * .8) / 2, R.spoke, R.spoke], bevel: .2 }); B.color(C.rim).box({ at: [(R.R - R.hub) / 2 + .06, 0, 0], size: [.07, .07, .07], bevel: .2 }); }
  return B.done();
}
const MESHES = { full: null, balanced: null, low: null };
export function hoopMesh(tier = 'full') { return MESHES[tier] ||= buildHoopMesh(tier); }

export function createHoopTrack() {
  return {
    pose: createPose(HOOP_SKELETON), yaw: NaN, at: NaN, hp: NaN, hitAt: -Infinity, deathAt: null, x: 0, y: 0, z: 0,
    frame: { kind: 'hoopwarden', tier: 'full', mesh: null, skin: null, boneCount: HOOP_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(4), phase: '', contact: 0, cloud: false },
  };
}
export function sampleHoop(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(5, Number(env.scale) || 1)), P = tr.pose;
  const gapMs = Number.isFinite(tr.at) ? now - tr.at : Infinity, dt = Number.isFinite(gapMs) ? Math.min(.1, Math.max(0, gapMs / 1000)) : 0; tr.at = now;
  const dead = !!env.dead; if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) { tr.deathAt = null; tr.x = env.x; tr.y = env.y; tr.z = env.z; }
  const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / R.deathMs; if (death >= 1) return null;
  const t = reduce ? 0 : now / 1000, h = hoopHeading(e), half = e.hoopHalf === 1 || e.hoopHalf === 2 ? e.hoopHalf : 0, rad = half ? R.halfR : R.R, k = rad / R.R;
  const tip = dead ? Math.max(clamp01(Number(e.hoopTip) || 0), smooth(Math.min(1, death * 2))) : clamp01(Number(e.hoopTip) || 0), flat = tip * tip * (3 - 2 * tip);
  // its yaw: along its heading (eased); falling, it turns side-on to where it falls; spinning, the coin's turn on top
  const at = e.hoopTipAt || h; let want = Math.atan2(h.y, h.x); if (flat > 0) want = Math.atan2(at.y, at.x) - Math.PI / 2; if (!Number.isFinite(tr.yaw)) tr.yaw = want;
  tr.yaw += Math.atan2(Math.sin(want - tr.yaw), Math.cos(want - tr.yaw)) * Math.min(1, dt * R.turnRate || 1); const spin = e.hoopState === 'spin' || (Number(e.hoopBlades) || 0) > .05 ? Number(e.hoopSpin) || 0 : 0, yaw = tr.yaw + spin;
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) tr.hitAt = now; tr.hp = e.hp; const hT = (now - tr.hitAt) / 1000, hit = hT < R.hitMs / 1000 ? kick(hT, 18, 10) : 0;
  const sway = reduce ? 0 : Math.sin(t * 13) * .18 * (Number(e.hoopWobble) || 0) + (e.hoopState === 'stall' ? Math.sin(t * 5) * .06 : 0);
  resetPose(P); setEuler(P, BI.root, yaw, 0, 0); P.scl[BI.root] = S; resolveBone(P, BI.root, tr.x, tr.y, env.z);
  // the wheel: it turns as it rolls (about its axle), leans with its wobble, and lies flat as it tips (onto its side, toward where it falls)
  const turn = -(Number(e.hoopRoll) || 0) / Math.max(.3, rad) + (half === 2 ? Math.PI : 0);
  setOffset(P, BI.wheel, 0, rad * .55 * flat, (rad - R.R) * (1 - flat) + (R.thick - R.R) * flat); setEuler(P, BI.wheel, 0, turn * (1 - flat), sway + hit * .06 - flat * Math.PI / 2); P.scl[BI.wheel] = k; resolveBone(P, BI.wheel);
  resolveBone(P, BI.hub);
  const show = (name, on) => { P.scl[BI[name]] = on ? 1 : .001; resolveBone(P, BI[name]); };
  show('rimA', half !== 2); show('rimB', half !== 1);
  const out = Math.max(0, Math.min(2, Number(e.hoopSpokesOut) || 0)), keep = (i) => half === 1 ? Math.sin(spokeAngle(i)) > 0 : half === 2 ? Math.sin(spokeAngle(i)) < 0 : true;
  for (let i = 0; i < 8; i++) show('spoke' + i, keep(i) && !(i % 4 === 0 && i / 4 < out));
  const blades = clamp01(Number(e.hoopBlades) || 0);
  for (let i = 0; i < 4; i++) { const a = bladeAngle(i), o = (blades - 1) * R.bladeOut; setOffset(P, BI['blade' + i], Math.cos(a) * o, 0, Math.sin(a) * o); P.scl[BI['blade' + i]] = blades > .02 && (half !== 1 || Math.sin(a) > 0) && (half !== 2 || Math.sin(a) < 0) ? 1 : .001; resolveBone(P, BI['blade' + i]); }
  // the spokes in flight: where the game's are, spinning end over end, in the root's frame
  const Fx = e.hoopFx, cy = Math.cos(yaw), sy = Math.sin(yaw);
  for (let j = 0; j < 2; j++) { const q = Fx?.spokes?.[j], name = 'jav' + j;
    if (!q?.on || dead) { P.scl[BI[name]] = .001; resolveBone(P, BI[name]); continue; }
    const wx = (q.x - e.x) / S, wy = (q.y - e.y) / S; setOffset(P, BI[name], wx * cy + wy * sy, -wx * sy + wy * cy, 0); setEuler(P, BI[name], Math.atan2(q.ay, q.ax) - yaw, reduce ? 0 : t * 18, 0); P.scl[BI[name]] = 1; resolveBone(P, BI[name]); }
  writeSkin(P);
  const F = tr.frame, life = dead ? 1 - span(death, .5, 1) : 1, open = e.hoopState === 'flat' ? 1.6 : e.hoopState === 'stall' ? .5 : 1;
  F.emitK[0] = life * open * (1 + (reduce ? 0 : .15 * Math.sin(t * 3))); F.emitK[1] = 0; F.emitK[2] = 0; F.emitK[3] = 0;
  F.emitA[0] = 1; F.emitA[1] = 1; F.emitA[2] = 1; F.emitA[3] = 0;
  F.tier = env.tier || 'full'; F.mesh = hoopMesh(F.tier); F.skin = P.skin; F.alpha = life;
  F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8 + Math.max(0, hit) * .4;
  F.x = tr.x; F.y = tr.y; F.z = env.z; F.yaw = yaw; F.scale = S; F.air = 0; F.shadow = 1; F.phase = e.pack?.attack ? `${e.pack.attack}:${e.pack.phase}` : dead ? 'death' : e.hoopState || 'move';
  F.contact = 0; F.cloud = false;
  return F;
}
export const hoopBone = (tr, name) => { const i = BI[name]; return [tr.pose.wp[i * 3], tr.pose.wp[i * 3 + 1], tr.pose.wp[i * 3 + 2]]; };
