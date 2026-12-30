// The Hoopwarden in Close View (Tim, 2026-12-26; repass 2026-12-27: compact, rigid, wheels within wheels set with eyes, a stable fiery
// eye at the hub). One skinned body on the shared beast rig: a solid bronze rim (a ring swept round, in two halves `rimA` the upper and
// `rimB` the lower, so a half-wheel shows its own) carrying a band of small eyes on both faces, four bone spokes each on a bone of its
// own, four rim blades that slide out; inside it two more rings on bones of their own (`ringIn` upright, `ringTilt` tilted) that turn on
// their own axes, eyes set on them; and at the hub the central eye on its own bone, never turning with the rings: it looks at her, a
// burning iris (emissive channel 1) with a dark slit and fiery veins round it (channel 2). The spokes it throws fly as two javelin bones
// (`jav0`, `jav1`). Its fireballs and beams are cards (drawHoopCloseFx). It reads only the pose contract (hoopwarden.ts): nothing here
// changes timing, damage, reach or targeting. Reduced motion: the rings turn slowly and nothing shimmers.
// Wheels Within Wheels and Hoop Lash (2026-12-27): a third, small ring (`ringCore`, full tier) hugs the eye. Its three ring bones leave the
// rig when the game's rings do (e.hoopFx.rings): shuddering apart in a windup, a rolled ring stood on its edge rolling, a disc laid flat
// and spinning at `discLift`, a lashed ring spinning like a saw at the end of its tether; drawHoopCloseFx adds a fiery glow to each disc,
// the tether as a row of cards from the eye, and a card for each ring a coarser tier has no bone for.
import { defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, writeSkin, meshBuilder, clamp01, smooth, span, kick } from "./close-view-beast-rig.js?v=r1531-54d82c4596f6";
import { HOOP, hoopHeading } from "./hoopwarden.js?v=r1531-54d82c4596f6";

export const HOOP_RIG = Object.freeze({
  closeViewScale: 1, // the wheel is already its own size in tiles (HOOP.body.radius, about two tiles across)
  R: HOOP.body.radius, halfR: HOOP.body.halfRadius, tube: .085, spoke: .035, central: .27, bladeOut: .22,
  inner: .68, tilt: .5, tiltAngle: .8, innerRate: 1.2, tiltRate: -1.8, fireRings: 3, quiet: .12,
  core: .42, coreRate: 2.6, coreTilt: -.5, part: .45, discLift: .6, discSpin: 11, lashSpin: 9, tetherCards: 7, ringCards: 14,
  // per tier: the rings' segments round and round their tube, the eyes on each ring, both faces of the rim or one, the eye's veins
  tiers: Object.freeze({
    full: Object.freeze({ rim: [28, 6], inner: [22, 5], tilt: [18, 4], core: [14, 3], rimEyes: 10, faces: 2, innerEyes: 6, tiltEyes: 4, coreEyes: 2, veins: 9 }),
    balanced: Object.freeze({ rim: [12, 4], inner: [10, 3], tilt: null, core: null, rimEyes: 4, faces: 1, innerEyes: 0, tiltEyes: 0, coreEyes: 0, veins: 3 }),
    low: Object.freeze({ rim: [12, 3], inner: null, tilt: null, core: null, rimEyes: 4, faces: 1, innerEyes: 0, tiltEyes: 0, coreEyes: 0, veins: 0 }),
  }),
  turnRate: 6, deathMs: 1400, hitMs: 300,
  cards: Object.freeze({ ball: 0xffa030, ballHot: 0xfff2c0, beam: 0xff6a20, beamHot: 0xfff6dc, aim: 0xff82d2, maxBeamCards: 24, ring: 0xb98a3e, disc: 0xff7a1e }),
});
const R = HOOP_RIG, TAU = Math.PI * 2;
export const HOOP_SKELETON = defineSkeleton([
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'wheel', parent: 'root', at: [0, 0, R.R] },
  { name: 'rimA', parent: 'wheel', at: [0, 0, 0] }, { name: 'rimB', parent: 'wheel', at: [0, 0, 0] },
  ...Array.from({ length: 4 }, (_, i) => ({ name: 'spoke' + i, parent: 'wheel', at: [0, 0, 0] })),
  ...Array.from({ length: 4 }, (_, i) => ({ name: 'blade' + i, parent: 'wheel', at: [0, 0, 0] })),
  { name: 'ringIn', parent: 'root', at: [0, 0, R.R] }, { name: 'ringTilt', parent: 'root', at: [0, 0, R.R] }, { name: 'ringCore', parent: 'root', at: [0, 0, R.R] },
  { name: 'eye', parent: 'root', at: [0, 0, R.R] },
  { name: 'jav0', parent: 'root', at: [0, 0, .45] }, { name: 'jav1', parent: 'root', at: [0, 0, .45] },
]);
const BI = HOOP_SKELETON.index, E_EYE = 1, E_VEIN = 2;
const RING_BONES = Object.freeze(['ringIn', 'ringTilt', 'ringCore']), RING_RATE = Object.freeze([R.innerRate, R.tiltRate, R.coreRate]), RING_TILT = Object.freeze([0, R.tiltAngle, R.coreTilt]), RING_FRAC = Object.freeze([R.inner, R.tilt, R.core]);
const C = Object.freeze({ rim: 0xb98a3e, rimDark: 0x7a5226, bone: 0xe9dcc0, boneDark: 0xa8987a, blade: 0xd8dde2, white: 0xf4ecd8, iris: 0xc98a2a, pupil: 0x140c06, socket: 0x1c0f08, fire: 0xff6a12, vein: 0xff3a12, slit: 0x0c0402 });
const spokeAngle = (i) => (i / 4) * TAU + Math.PI / 4;
const bladeAngle = (i) => (i / 4) * TAU + .4;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
// a quad facing away from `centre`
function quadOut(B, pts, centre) { const n = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])), m = [(pts[0][0] + pts[2][0]) / 2 - centre[0], (pts[0][1] + pts[2][1]) / 2 - centre[1], (pts[0][2] + pts[2][2]) / 2 - centre[2]]; B.poly(n[0] * m[0] + n[1] * m[1] + n[2] * m[2] >= 0 ? pts : pts.slice().reverse()); }
// a ring of radius `rr` and tube `rt` in the bone's (f, u) plane (axle along r), `seg` round and `tube` round its tube; `pick(a)` chooses the
// bone for a segment (the rim's halves)
function torus(B, rr, rt, seg, tube, color, pick) {
  for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; B.bone(pick((a0 + a1) / 2)).color(k % 2 ? color : C.rimDark);
    for (let j = 0; j < tube; j++) { const b0 = j / tube * TAU, b1 = (j + 1) / tube * TAU;
      const P = (a, b) => [Math.cos(a) * (rr + Math.cos(b) * rt), Math.sin(b) * rt, Math.sin(a) * (rr + Math.cos(b) * rt)], cen = (a) => [Math.cos(a) * rr, 0, Math.sin(a) * rr];
      quadOut(B, [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)], cen((a0 + a1) / 2)); } }
}
// a small eye centred at `at`, facing `n`, its width along `t` (unit vectors), `r` across: white, iris, pupil, each a little proud
function eyeDisc(B, at, n, t, r) {
  const v = cross(n, t), ring = (rad, k, lift, f = .62) => { const out = []; for (let i = 0; i < k; i++) { const a = i / k * TAU, c = Math.cos(a) * rad, s = Math.sin(a) * rad * f; out.push([at[0] + t[0] * c + v[0] * s + n[0] * lift, at[1] + t[1] * c + v[1] * s + n[1] * lift, at[2] + t[2] * c + v[2] * s + n[2] * lift]); } return out; };
  const face = (pts) => { const nn = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])); B.poly(nn[0] * n[0] + nn[1] * n[1] + nn[2] * n[2] >= 0 ? pts : pts.slice().reverse()); };
  B.color(C.white); face(ring(r, 8, .004)); B.color(C.iris); face(ring(r * .45, 4, .008, 1)); B.color(C.pupil); face(ring(r * .22, 4, .012, 1));
}
function buildHoopMesh(tier) {
  const T = R.tiers[tier] || R.tiers.full, detail = tier === 'full' ? 1 : tier === 'low' ? .4 : .7, B = meshBuilder(HOOP_SKELETON, detail), rm = R.R - R.tube;
  torus(B, rm, R.tube, T.rim[0], T.rim[1], C.rim, (a) => Math.sin(a) >= 0 ? 'rimA' : 'rimB');
  for (let i = 0; i < T.rimEyes; i++) { const a = (i + .5) / T.rimEyes * TAU, c = Math.cos(a), s = Math.sin(a); B.bone(s >= 0 ? 'rimA' : 'rimB');
    for (let f = 0; f < T.faces; f++) { const side = f ? -1 : 1; eyeDisc(B, [c * rm, side * R.tube * .9, s * rm], [0, side, 0], [-s, 0, c], R.tube * .95); } }
  for (let i = 0; i < 4; i++) { const a = spokeAngle(i), c = Math.cos(a), s = Math.sin(a), r0 = R.central * .9, r1 = rm - R.tube * .5, m = (r0 + r1) / 2;
    B.bone('spoke' + i).color(i % 2 ? C.bone : C.boneDark).box({ at: [c * m, 0, s * m], F: [c, 0, s], U: [0, 1, 0], size: [(r1 - r0) / 2, R.spoke, R.spoke], bevel: .2 }); }
  for (let i = 0; i < 4; i++) { const a = bladeAngle(i), c = Math.cos(a), s = Math.sin(a);
    B.bone('blade' + i).color(C.blade).slab({ at: [c * (R.R - .04), 0, s * (R.R - .04)], F: [-s, 0, c], U: [c, 0, s], thick: .03, points: [[-.13, 0], [.09, 0], [-.02, R.bladeOut]] }); }
  const inner = (bone, rr, spec, eyes) => { if (!spec) return; torus(B, rr, R.tube * .7, spec[0], spec[1], C.rim, () => bone); B.bone(bone);
    for (let i = 0; i < eyes; i++) { const a = (i + .25) / eyes * TAU, c = Math.cos(a), s = Math.sin(a); eyeDisc(B, [c * (rr + R.tube * .7), 0, s * (rr + R.tube * .7)], [c, 0, s], [0, 1, 0], R.tube * .8); } };
  inner('ringIn', R.R * R.inner, T.inner, T.innerEyes); inner('ringTilt', R.R * R.tilt, T.tilt, T.tiltEyes); inner('ringCore', R.R * R.core, T.core, T.coreEyes);
  // the central eye (its bone looks along +f): a dark socket, the burning iris, the slit, the veins
  B.bone('eye').color(C.socket).lathe({ at: [-.03, 0, 0], F: [1, 0, 0], U: [0, 0, 1], rings: [[-.05, 0], [-.05, R.central * 1.15], [.0, R.central * 1.15]], seg: tier === 'low' ? 8 : 12, smooth: false });
  B.color(C.fire, E_EYE).ellipsoid({ at: [0, 0, 0], radius: [.045, R.central, R.central * .92], rings: 6, seg: 16, minSeg: 16 }); // round at every tier (a coarse one reads as a sign)
  B.color(C.slit).box({ at: [.055, 0, 0], size: [.012, R.central * .15, R.central * .75], bevel: 0 });
  for (let i = 0; i < T.veins; i++) { const a = (i / T.veins) * TAU + .2, c = Math.cos(a), s = Math.sin(a), j = i % 2 ? .3 : -.25, P = (rad, da) => [.01, Math.cos(a + da) * rad, Math.sin(a + da) * rad];
    B.color(C.vein, E_VEIN).bolt({ at: [0, 0, 0], points: [P(R.central * .85, 0), P(R.central * 1.3, j * .25), P(R.central * (1.55 + (i % 3) * .12), -j * .15)], width: .008 }); }
  for (const jv of ['jav0', 'jav1']) { B.bone(jv).color(C.bone).box({ at: [0, 0, 0], size: [.3, R.spoke, R.spoke], bevel: .2 }); B.color(C.rim).box({ at: [.32, 0, 0], size: [.05, .05, .05], bevel: .2 }); }
  return B.done();
}
const MESHES = { full: null, balanced: null, low: null };
export function hoopMesh(tier = 'full') { return MESHES[tier] ||= buildHoopMesh(tier); }

export function createHoopTrack() {
  return {
    pose: createPose(HOOP_SKELETON), yaw: NaN, eyeYaw: NaN, at: NaN, hp: NaN, hitAt: -Infinity, deathAt: null, x: 0, y: 0, z: 0,
    frame: { kind: 'hoopwarden', tier: 'full', mesh: null, skin: null, boneCount: HOOP_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(4), phase: '', contact: 0, cloud: false },
  };
}
const ease = (cur, want, k) => cur + Math.atan2(Math.sin(want - cur), Math.cos(want - cur)) * k;
export function sampleHoop(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(5, Number(env.scale) || 1)), P = tr.pose;
  const gapMs = Number.isFinite(tr.at) ? now - tr.at : Infinity, dt = Number.isFinite(gapMs) ? Math.min(.1, Math.max(0, gapMs / 1000)) : 0; tr.at = now;
  const dead = !!env.dead; if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) { tr.deathAt = null; tr.x = env.x; tr.y = env.y; tr.z = env.z; }
  const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / R.deathMs; if (death >= 1) return null;
  const t = now / 1000 * (reduce ? R.quiet : 1), h = hoopHeading(e), half = e.hoopHalf === 1 || e.hoopHalf === 2 ? e.hoopHalf : 0, rad = half ? R.halfR : R.R, k = rad / R.R, fire = e.hoopState === 'fire';
  const tip = dead ? Math.max(clamp01(Number(e.hoopTip) || 0), smooth(Math.min(1, death * 2))) : clamp01(Number(e.hoopTip) || 0), flat = tip * tip * (3 - 2 * tip);
  // its yaw: along its heading (eased); falling, side-on to where it falls; the coin's and the Fire Wheel's spin on top
  const at = e.hoopTipAt || h; let want = Math.atan2(h.y, h.x); if (flat > 0 && !fire) want = Math.atan2(at.y, at.x) - Math.PI / 2; if (!Number.isFinite(tr.yaw)) tr.yaw = want;
  tr.yaw = ease(tr.yaw, want, dt > 0 ? Math.min(1, dt * R.turnRate) : 1);
  const spin = e.hoopState === 'spin' || fire || (Number(e.hoopBlades) || 0) > .05 ? Number(e.hoopSpin) || 0 : 0, yaw = tr.yaw + spin;
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) tr.hitAt = now; tr.hp = e.hp; const hT = (now - tr.hitAt) / 1000, hit = hT < R.hitMs / 1000 ? kick(hT, 18, 10) : 0;
  const sway = reduce ? 0 : Math.sin(now / 1000 * 13) * .14 * (Number(e.hoopWobble) || 0); // only the Wobble Fall's tell: the rim is rigid
  resetPose(P); setEuler(P, BI.root, yaw, 0, 0); P.scl[BI.root] = S; resolveBone(P, BI.root, tr.x, tr.y, env.z);
  const hubZ = (rad - R.R) * (1 - flat) + ((fire ? rad * .35 : R.tube) - R.R) * flat, hubR = fire ? 0 : rad * .55 * flat;
  const turn = -(Number(e.hoopRoll) || 0) / Math.max(.3, rad) + (half === 2 ? Math.PI : 0);
  setOffset(P, BI.wheel, 0, hubR, hubZ); setEuler(P, BI.wheel, 0, turn * (1 - flat), sway - flat * Math.PI / 2); P.scl[BI.wheel] = k; resolveBone(P, BI.wheel);
  const show = (name, on) => { P.scl[BI[name]] = on ? 1 : .001; resolveBone(P, BI[name]); };
  show('rimA', half !== 2); show('rimB', half !== 1);
  const out = Math.max(0, Math.min(2, Number(e.hoopSpokesOut) || 0)), keep = (i) => half === 1 ? Math.sin(spokeAngle(i)) > 0 : half === 2 ? Math.sin(spokeAngle(i)) < 0 : true;
  for (let i = 0; i < 4; i++) show('spoke' + i, keep(i) && !(i % 2 === 0 && i / 2 < out));
  const blades = clamp01(Number(e.hoopBlades) || 0);
  for (let i = 0; i < 4; i++) { const a = bladeAngle(i), o = (blades - 1) * R.bladeOut; setOffset(P, BI['blade' + i], Math.cos(a) * o, 0, Math.sin(a) * o); P.scl[BI['blade' + i]] = blades > .02 && (half !== 1 || Math.sin(a) > 0) && (half !== 2 || Math.sin(a) < 0) ? 1 : .001; resolveBone(P, BI['blade' + i]); }
  // the inner rings: each turns on its own axis round the hub (faster in the Fire Wheel); the eyed half keeps the core ring, the other
  // half none. A ring the game has away from the body (e.hoopFx.rings) is posed where it is: rolled, flown flat, or lashed.
  const rate = fire ? R.fireRings : 1, cyw = Math.cos(yaw), syw = Math.sin(yaw), rings = e.hoopFx?.rings;
  for (let j = 0; j < 3; j++) { const name = RING_BONES[j], bi = BI[name], q = rings?.[j], keepIt = !dead && (half === 0 || (half === 1 && j === 2));
    setOffset(P, bi, 0, hubR, hubZ + (half === 1 ? .1 : 0)); setEuler(P, bi, t * RING_RATE[j] * rate, flat * Math.PI / 2 * (fire ? 1 : 0), RING_TILT[j]); P.scl[bi] = keepIt ? 1 : .001;
    if (keepIt && q?.on) {
      if (q.state === 'seat') { if (q.u > 0) { const sh = reduce ? 0 : Math.sin(now / 23 + j * 2) * .03 * q.u, fx = q.ax * R.part * q.u / S, fy = q.ay * R.part * q.u / S; setOffset(P, bi, fx * cyw + fy * syw + sh, -fx * syw + fy * cyw + hubR, hubZ + sh); } }
      else { const wx = (q.x - e.x) / S, wy = (q.y - e.y) / S, fx = wx * cyw + wy * syw, fy = -wx * syw + wy * cyw, rr = R.R * RING_FRAC[j];
        if (q.kind === 'lane') { setOffset(P, bi, fx, fy, rr - R.R); setEuler(P, bi, Math.atan2(q.ay, q.ax) - yaw, -q.roll / Math.max(.1, rr * S), 0); }
        else if (q.kind === 'lash') { setOffset(P, bi, fx, fy, hubZ + (half === 1 ? .1 : 0)); setEuler(P, bi, q.ang + Math.PI / 2 - yaw, reduce ? 0 : now / 1000 * R.lashSpin * (q.spin || 1), 0); }
        else { setOffset(P, bi, fx, fy, R.discLift - R.R); setEuler(P, bi, reduce ? j : now / 1000 * R.discSpin * (q.spin || 1), 0, Math.PI / 2); } } }
    resolveBone(P, bi); }
  // the central eye: stable, never turning with the rings; it looks at her (or along its heading)
  let ew = Math.atan2(h.y, h.x); if (env.target && !dead) { const tx = env.target.x - e.x, ty = env.target.y - e.y; if (Math.hypot(tx, ty) > .2) ew = Math.atan2(ty, tx); }
  const B = e.hoopFx?.beam; if (B?.on) ew = B.a; // a beam: the eye looks down it
  if (!Number.isFinite(tr.eyeYaw)) tr.eyeYaw = ew; tr.eyeYaw = ease(tr.eyeYaw, ew, dt > 0 ? Math.min(1, dt * 10) : 1);
  setOffset(P, BI.eye, 0, hubR, hubZ + (half === 1 ? .1 : 0)); setEuler(P, BI.eye, tr.eyeYaw - yaw, fire || flat > .5 ? -.6 * flat : 0, 0); P.scl[BI.eye] = half === 2 ? .001 : half === 1 ? .85 : 1; resolveBone(P, BI.eye);
  // the spokes in flight: where the game's are, spinning end over end, in the root's frame
  const Fx = e.hoopFx, cy = Math.cos(yaw), sy = Math.sin(yaw);
  for (let j = 0; j < 2; j++) { const q = Fx?.spokes?.[j], name = 'jav' + j;
    if (!q?.on || dead) { P.scl[BI[name]] = .001; resolveBone(P, BI[name]); continue; }
    const wx = (q.x - e.x) / S, wy = (q.y - e.y) / S; setOffset(P, BI[name], wx * cy + wy * sy, -wx * sy + wy * cy, 0); setEuler(P, BI[name], Math.atan2(q.ay, q.ax) - yaw, reduce ? 0 : now / 1000 * 18, 0); P.scl[BI[name]] = 1; resolveBone(P, BI[name]); }
  writeSkin(P);
  const F = tr.frame, life = dead ? 1 - span(death, .5, 1) : 1, att = e.pack?.attack, burn = e.hoopState === 'flat' ? 1.6 : e.hoopState === 'bare' ? 1.75 : att === 'hoopLance' || att === 'hoopSear' || fire ? 1.45 : 1.1;
  F.emitK[0] = life * burn * (1 + (reduce ? 0 : .12 * Math.sin(now / 300))); F.emitK[1] = life * burn * .9; F.emitK[2] = 0; F.emitK[3] = 0;
  F.emitA[0] = 1; F.emitA[1] = 1; F.emitA[2] = 1; F.emitA[3] = 0;
  F.tier = env.tier || 'full'; F.mesh = hoopMesh(F.tier); F.skin = P.skin; F.alpha = life;
  F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8 + Math.max(0, hit) * .4;
  F.x = tr.x; F.y = tr.y; F.z = env.z; F.yaw = yaw; F.scale = S; F.air = 0; F.shadow = 1; F.phase = att ? `${att}:${e.pack.phase}` : dead ? 'death' : e.hoopState || 'move';
  F.contact = 0; F.cloud = false;
  return F;
}
export const hoopBone = (tr, name) => { const i = BI[name]; return [tr.pose.wp[i * 3], tr.pose.wp[i * 3 + 1], tr.pose.wp[i * 3 + 2]]; };
// Its fire in Close View (close-view.ts hands its card helper): fireballs as glowing cards, the beam as a row of cards from the eye at the
// eye's height (the aiming line thin, the burning beam wide with a white-hot core), at most `maxBeamCards` along it. Reduced motion: steady.
export function drawHoopCloseFx(enemies, card, reduce = false, now = 0) {
  const Cd = R.cards;
  for (const e of enemies || []) {
    if (e.kind !== 'hoopwarden' || e.dead || !e.hoopFx) continue; const F = e.hoopFx;
    for (const q of F.fire || []) { if (!q.on) continue; card(q.x + .5, q.y + .62, .25, .65, .2, 11, 1, Cd.ball, 0); card(q.x + .5, q.y + .62, .35, .55, .1, 11, 1, Cd.ballHot, 0); }
    // its rings away from the body: a disc's fiery glow (and a card for the ring itself, which a coarser tier has no bone for); a lashed
    // ring's tether as a row of cards from the eye
    for (const q of F.rings || []) { if (!q.on || q.state === 'seat') continue; const x = q.x + .5, y = q.y + .62, rr = R.R * RING_FRAC[q.which], n = R.ringCards, flick = reduce ? 1 : 1 + .15 * Math.sin(now / 45 + q.which), dot = rr * TAU / n * .75;
      if (q.kind === 'lane') { // rolled on its edge, in the plane of its lane, its rim turning
        const turn = q.roll / Math.max(.1, rr); for (let i = 0; i < n; i++) { const a = turn + i / n * TAU, c = Math.cos(a) * rr, z = rr + Math.sin(a) * rr; card(x + q.ax * c, y + q.ay * c, z - dot, z + dot, dot, 11, 1, i % 3 ? Cd.ring : Cd.ballHot, 0); } continue; }
      const lash = q.kind === 'lash', z = lash ? HOOP.body.radius * (e.hoopHalf ? .85 : 1) : R.discLift, spin = reduce ? 0 : now / 1000 * (lash ? R.lashSpin : R.discSpin) * (q.spin || 1);
      if (lash) { const tx = Math.cos(q.ang + Math.PI / 2), ty = Math.sin(q.ang + Math.PI / 2); // upright, edge along its swing, spinning like a saw
        for (let i = 0; i < n; i++) { const a = spin + i / n * TAU, c = Math.cos(a) * rr, zz = z + Math.sin(a) * rr; card(x + tx * c, y + ty * c, zz - dot * flick, zz + dot * flick, dot, 11, .95, i % 2 ? Cd.disc : Cd.ballHot, 0); }
        const hx = e.x + .5, hy = e.y + .62; for (let i = 1; i < R.tetherCards; i++) { const k = i / R.tetherCards; card(hx + (x - hx) * k, hy + (y - hy) * k, z - .05, z + .05, .09, 11, .95, Cd.beam, 0); } continue; }
      for (let i = 0; i < n; i++) { const a = spin + i / n * TAU; card(x + Math.cos(a) * rr, y + Math.sin(a) * rr, z - dot * .6 * flick, z + dot * .6 * flick, dot, 11, .95, i % 2 ? Cd.disc : Cd.ballHot, 0); } // a disc: flat, a ring of fire
      card(x, y, z - .05, z + .05, rr * .9, 11, .35, Cd.disc, 0); }
    const B = F.beam; if (!B?.on) continue;
    const len = Math.min(B.len, 34), n = Math.min(Cd.maxBeamCards, Math.max(4, Math.ceil(len / .7))), z = HOOP.body.radius * (e.hoopHalf ? .85 : 1), c = Math.cos(B.a), s = Math.sin(B.a), flick = reduce ? 1 : 1 + .1 * Math.sin(now / 40);
    for (let i = 1; i <= n; i++) { const d = len * i / n, x = B.x + .5 + c * d, y = B.y + .62 + s * d;
      if (B.aim) card(x, y, z - .02, z + .02, .04, 11, .7, Cd.aim, 0);
      else { card(x, y, z - .12 * flick, z + .12 * flick, .2, 11, .85, Cd.beam, 0); card(x, y, z - .04, z + .04, .08, 11, 1, Cd.beamHot, 0); } }
  }
}
