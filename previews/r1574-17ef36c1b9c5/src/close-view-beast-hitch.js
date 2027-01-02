// The Hitchcrown in Close View (Tim, 2026-12-27). A small body of seven bones on the shared beast rig: the crown (a thick band of old bone
// swept round, six curved bone tines rising from it, the dark wet hollow inside), its eye (a wet red iris, emissive channel 1, in a bone
// socket with a gold rim and a dark slit), two reins (long red ribbons, a wet sheen down each, that hang to a host's flanks or trail and
// whip out in the Rein Lash), its six small legs (shown alone), and the halo: the ring of black-red thorns and the red glow (emissive
// channel 2) it raises round a host's head. It is socketed to its host's head: close-view.ts hands its seat (the host's head bone where the
// host has a body of its own, else the top of the host's card); alone it stands on its legs. It reads only the pose contract
// (hitchcrown.ts): nothing here changes timing, damage, reach or targeting. Reduced motion: the reins hang still and nothing pulses.
// Fidelity pass (2026-12-27): it sits down into its host's head (`sit` below the seat, tipped `tiltRide` forward over the brow, the halo
// `haloDrop` under it), a bigger eye burning brighter, longer reins that ripple (two waves, each side its own phase) and a gold filigree
// ring round the band at the full tier, within the same triangle budgets.
import { defineSkeleton, createPose, resetPose, setEuler, setOffset, resolveBone, writeSkin, meshBuilder, clamp01, kick, span } from "./close-view-beast-rig.js?v=r1574-17ef36c1b9c5";
import { HITCH, hitchFace } from "./hitchcrown.js?v=r1574-17ef36c1b9c5";

export const HITCH_CV = Object.freeze({
  closeViewScale: 1.2, // 1.3 → 1.2 (2026-12-27: seated down into the head, a little smaller reads as worn rather than perched); the crown a little over its own size (about a tile and a quarter across), so it reads over a host's head from the camera's distance
  R: .34, band: .11, tube: .05, tine: .36, tineBack: .28, tineBase: .045, eye: .135, rein: .85, reinW: .1, thorn: .16, halo: .44, legLen: .2,
  // a card host's head over its feet: the standard view's seat (HITCH.body.seat × its scale) × `cardSeat` (its card stands a little taller)
  cardSeat: 1.15, sit: -.09, tiltRide: .16, haloDrop: .03, reinSway: .14, reinFlutter: .07, flutterRate: 5.3, eyeHot: 1.5,
  tiers: Object.freeze({
    full: Object.freeze({ band: [20, 5], tine: 7, rein: 6, thorns: 8, legs: true }),
    balanced: Object.freeze({ band: [12, 3], tine: 5, rein: 4, thorns: 6, legs: true }),
    low: Object.freeze({ band: [8, 3], tine: 4, rein: 2, thorns: 4, legs: false }),
  }),
  triangles: Object.freeze({ full: 1500, balanced: 800, low: 400 }), turnRate: 8, deathMs: 900, quiet: .1,
});
const R = HITCH_CV, TAU = Math.PI * 2;
export const HITCH_SKELETON = defineSkeleton([
  { name: 'root', parent: null, at: [0, 0, 0] },
  { name: 'crown', parent: 'root', at: [0, 0, 0] },
  { name: 'eye', parent: 'crown', at: [R.R + .03, 0, R.band * .6] },
  { name: 'reinL', parent: 'crown', at: [-R.R * .2, R.R * .95, R.band * .4] }, { name: 'reinR', parent: 'crown', at: [-R.R * .2, -R.R * .95, R.band * .4] },
  { name: 'legs', parent: 'root', at: [0, 0, 0] },
  { name: 'halo', parent: 'root', at: [0, 0, 0] },
]);
export const HITCH_BONES = HITCH_SKELETON.count;
const BI = HITCH_SKELETON.index, E_EYE = 1, E_GLOW = 2;
const C = Object.freeze({ bone: 0xefe4c8, boneMid: 0xcbb98f, boneDark: 0x8d7a55, tip: 0x7a1018, flesh: 0x3c070d, ribbon: 0x9a1622, ribbonDark: 0x5a0a12, sheen: 0xff8f8f, eye: 0xff3b2e, slit: 0x120204, gold: 0xd9a441, thorn: 0x2a0a0e, glow: 0xff2a2a, leg: 0x5a0a12 });
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function quadOut(B, pts, centre) { const n = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])), m = [(pts[0][0] + pts[2][0]) / 2 - centre[0], (pts[0][1] + pts[2][1]) / 2 - centre[1], (pts[0][2] + pts[2][2]) / 2 - centre[2]]; B.poly(n[0] * m[0] + n[1] * m[1] + n[2] * m[2] >= 0 ? pts : pts.slice().reverse()); }
// a ring round the u axis, radius `rr`, tube `rt`, at height `z`: `seg` round, `tube` round its tube, alternating `a` and `b`
function ring(B, rr, rt, z, seg, tube, a, b, sz = 1) {
  for (let k = 0; k < seg; k++) { const a0 = k / seg * TAU, a1 = (k + 1) / seg * TAU; B.color(k % 2 ? a : b);
    for (let j = 0; j < tube; j++) { const b0 = j / tube * TAU, b1 = (j + 1) / tube * TAU;
      const P = (p, q) => [Math.cos(p) * (rr + Math.cos(q) * rt), Math.sin(p) * (rr + Math.cos(q) * rt), z + Math.sin(q) * rt * sz], cen = (p) => [Math.cos(p) * rr, Math.sin(p) * rr, z];
      quadOut(B, [P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1)], cen((a0 + a1) / 2)); } }
}
function buildHitchMesh(tier) {
  const T = R.tiers[tier] || R.tiers.full, detail = tier === 'full' ? 1 : tier === 'low' ? .4 : .7, B = meshBuilder(HITCH_SKELETON, detail);
  // the crown: its band (a fat ring of bone, two rows stacked so it reads thick), the dark hollow, six tines leaning out
  B.bone('crown'); ring(B, R.R, R.tube * 1.25, R.band * .35, T.band[0], T.band[1], C.bone, C.boneMid, 1.4); if (tier === 'full') { ring(B, R.R * .97, R.tube, R.band * .95, T.band[0], T.band[1], C.boneMid, C.bone); ring(B, R.R + R.tube * 1.2, R.tube * .3, R.band * .4, 12, 2, C.gold, C.gold); } // a gold filigree ring round its face
  B.color(C.flesh).lathe({ at: [0, 0, R.band * .5], F: [0, 0, 1], U: [1, 0, 0], rings: [[-.02, 0], [-.02, R.R * .88], [.04, R.R * .9], [.04, 0]], seg: tier === 'low' ? 8 : 12 });
  for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * TAU, c = Math.cos(a), s = Math.sin(a), h = (c > .3 ? R.tine * 1.1 : c > -.3 ? R.tine : R.tineBack), /* half a step round: the two front tines flank the eye, never cross it */ base = [c * R.R, s * R.R, R.band * .8], dir = [c * .35, s * .35, 1], l = Math.hypot(...dir), F = dir.map((v) => v / l);
    B.color(i % 2 ? C.bone : C.boneMid).lathe({ at: base, F, U: [-s, c, 0], rings: [[0, R.tineBase], [h * .45, R.tineBase * .72], [h * .8, R.tineBase * .38], [h, 0]], seg: T.tine, minSeg: 4 });
    if (tier !== 'low') B.color(C.tip).lathe({ at: [base[0] + F[0] * h * .78, base[1] + F[1] * h * .78, base[2] + F[2] * h * .78], F, U: [-s, c, 0], rings: [[0, R.tineBase * .4], [h * .22, 0]], seg: Math.max(4, T.tine - 2), minSeg: 4 }); }
  // the eye in its socket: bone socket, gold rim, the red iris (emissive), a dark slit
  B.bone('eye').color(C.boneDark).lathe({ at: [-.005, 0, 0], F: [1, 0, 0], U: [0, 0, 1], rings: [[-.02, 0], [-.02, R.eye * 1.45], [.01, R.eye * 1.45], [.01, 0]], seg: tier === 'low' ? 8 : 12 });
  if (tier !== 'low') ring(B, R.eye * 1.35, R.eye * .14, 0, tier === 'full' ? 12 : 8, 3, C.gold, C.gold);
  B.color(C.eye, E_EYE).ellipsoid({ at: [.012, 0, 0], radius: [.03, R.eye, R.eye * .9], rings: 5, seg: 12, minSeg: 10 });
  B.color(C.slit).box({ at: [.04, 0, 0], size: [.006, R.eye * .16, R.eye * .7], bevel: 0 });
  // the reins: a strip each, its first row on the crown and the rest on its rein bone (they sway and whip), a sheen strip down the middle
  // (a sheet is authored in model bind space: each rein starts at its bone's bind place on the band's side and hangs from it)
  for (const [bone, side] of [['reinL', 1], ['reinR', -1]]) { const n = T.rein, grid = [], rows = [], bw = HITCH_SKELETON.bindWorld, i = BI[bone], ox = bw[i * 3], oy = bw[i * 3 + 1], oz = bw[i * 3 + 2];
    for (let r = 0; r <= n; r++) { const k = r / n, z = oz - k * R.rein, wv = R.reinW * (1 - k * .35); grid.push([[ox, oy - wv / 2, z], [ox, oy + wv / 2, z]]); /* its face toward where the crown looks (2026-12-27: no longer edge-on to her) */ rows.push(['crown', bone, Math.min(1, k * 1.6)]); }
    B.color(C.ribbon).sheet({ grid, rowBones: rows, tone: (r) => r % 2 ? C.ribbon : C.ribbonDark });
    if (tier !== 'low') { const sg = [], sr = []; for (let r = 0; r <= n; r++) { const k = r / n, z = oz - k * R.rein; sg.push([[ox + .006, oy - R.reinW * .1, z], [ox + .006, oy + R.reinW * .1, z]]); sr.push(['crown', bone, Math.min(1, k * 1.6)]); } B.color(C.sheen).sheet({ grid: sg, rowBones: sr }); } }
  // six small legs (alone)
  if (T.legs) { B.bone('legs'); for (let i = 0; i < 6; i++) { const side = i < 3 ? 1 : -1, j = i % 3, a = (j - 1) * .6, ox = Math.cos(a) * R.R * .55, oy = side * R.R * .55;
    B.color(C.leg).box({ at: [ox, oy + side * R.legLen * .45, -.02], F: [1, 0, 0], U: [0, 0, 1], size: [.018, R.legLen * .5, .018], bevel: .2 });
    B.color(C.boneMid).box({ at: [ox, oy + side * R.legLen * .95, -R.legLen * .45], F: [1, 0, 0], U: [0, 0, 1], size: [.015, .015, R.legLen * .5], bevel: .2 }); } }
  // the halo: thorns through the host's scalp and a red glow ring (emissive) round its head
  B.bone('halo'); for (let i = 0; i < T.thorns; i++) { const a = (i + .5) / T.thorns * TAU, c = Math.cos(a), s = Math.sin(a), dir = [c * .55, s * .55, 1], l = Math.hypot(...dir), F = dir.map((v) => v / l);
    B.color(C.thorn).lathe({ at: [c * R.halo, s * R.halo, -.02], F, U: [-s, c, 0], rings: [[0, .03], [R.thorn * .6, .014], [R.thorn, 0]], seg: 4, minSeg: 4 }); }
  B.color(C.glow, E_GLOW); ring(B, R.halo * 1.08, .035, -.03, tier === 'low' ? 8 : tier === 'full' ? 16 : 10, tier === 'low' ? 2 : 3, C.glow, C.glow, .5);
  return B.done();
}
const MESHES = { full: null, balanced: null, low: null };
export function hitchMesh(tier = 'full') { return MESHES[tier] ||= buildHitchMesh(tier); }

export function createHitchTrack() {
  return {
    pose: createPose(HITCH_SKELETON), yaw: NaN, at: NaN, hp: NaN, hitAt: -Infinity, deathAt: null, x: 0, y: 0, z: 0,
    frame: { kind: 'hitchcrown', tier: 'full', mesh: null, skin: null, boneCount: HITCH_SKELETON.count, alpha: 1, hit: 0, emitK: new Float32Array(4), emitA: new Float32Array(4),
      x: 0, y: 0, z: 0, yaw: 0, scale: 1, shadow: 1, air: 0, feet: new Float64Array(4), phase: '', contact: 0, cloud: false },
  };
}
const ease = (cur, want, k) => cur + Math.atan2(Math.sin(want - cur), Math.cos(want - cur)) * k;
// Its seat over the ground this frame: `env.seat` when close-view.ts found its host's head (a body's head bone, a card's top), else the
// standard view's own (the pose contract's e.hitchSeat × cardSeat while it rides), and its leap's lift on top.
export function hitchSeatZ(e, env) {
  const air = Math.max(0, Number(e.hitchAir) || 0), ride = e.hitchState === 'ride';
  if (ride && Number.isFinite(env?.seat)) return env.seat + R.sit;
  const seat = Number.isFinite(e.hitchSeat) ? e.hitchSeat : HITCH.body.ground; return (ride || e.hitchState === 'leap' ? seat * R.cardSeat : seat * .4) + air;
}
export function sampleHitch(tr, e, env) {
  const now = env.now, reduce = !!env.reduce, S = Math.max(.25, Math.min(5, Number(env.scale) || 1)), P = tr.pose;
  const gapMs = Number.isFinite(tr.at) ? now - tr.at : Infinity, dt = Number.isFinite(gapMs) ? Math.min(.1, Math.max(0, gapMs / 1000)) : 0; tr.at = now;
  const dead = !!env.dead; if (dead && tr.deathAt == null) tr.deathAt = now; if (!dead) { tr.deathAt = null; tr.x = env.x; tr.y = env.y; tr.z = (Number(env.z) || 0) + hitchSeatZ(e, env); }
  const death = tr.deathAt == null ? 0 : (now - tr.deathAt) / R.deathMs; if (death >= 1) return null;
  const t = now / 1000 * (reduce ? R.quiet : 1), h = hitchFace(e), ride = e.hitchState === 'ride', alone = !ride && e.hitchState !== 'leap';
  let want = Math.atan2(h.y, h.x); if (env.target && !dead) { const tx = env.target.x - e.x, ty = env.target.y - e.y; if (Math.hypot(tx, ty) > .2) want = Math.atan2(ty, tx); }
  if (!Number.isFinite(tr.yaw)) tr.yaw = want; tr.yaw = ease(tr.yaw, want, dt > 0 ? Math.min(1, dt * R.turnRate) : 1);
  if (!dead && Number.isFinite(tr.hp) && e.hp < tr.hp) tr.hitAt = now; tr.hp = e.hp; const hT = (now - tr.hitAt) / 1000, hit = hT < .3 ? kick(hT, 18, 10) : 0;
  const crouch = clamp01(Number(e.hitchCrouch) || 0), lash = Math.max(-1, Math.min(1, Number(e.hitchLash) || 0)), hs = Math.max(.6, Number(e.hitchHostScale) || 1), k = ride ? Math.max(.9, Math.min(1.4, Math.pow(hs, .35))) : 1;
  resetPose(P); setEuler(P, BI.root, tr.yaw, 0, 0); P.scl[BI.root] = S * k; resolveBone(P, BI.root, tr.x, tr.y, dead ? tr.z - span(death, 0, 1) * tr.z : tr.z);
  // the crown: a coil in a windup, a tumble in its death, a wobble when struck
  setOffset(P, BI.crown, 0, 0, -crouch * .05); setEuler(P, BI.crown, 0, (ride ? R.tiltRide : 0) - crouch * .25 + hit * .2 + (dead ? death * 1.4 : 0), reduce ? 0 : Math.sin(t * 2.1) * .04); P.scl[BI.crown] = 1; resolveBone(P, BI.crown);
  resolveBone(P, BI.eye);
  // the reins: hanging to the flanks (riding), trailing (alone, in the air) or cracking out ahead (the Lash: pitched up to forward)
  const out = lash > 0 ? lash : 0, rear = lash < 0 ? -lash : 0;
  for (const [name, side] of [['reinL', 1], ['reinR', -1]]) { const sway = reduce ? 0 : Math.sin(t * 2.4 + (side > 0 ? 0 : 1.3)) * R.reinSway + Math.sin(t * R.flutterRate + side) * R.reinFlutter, pitch = out > 0 ? -Math.PI / 2 * (.6 + .4 * out) : rear > 0 ? .9 * rear : ride ? -.1 - (ride ? R.tiltRide : 0) : .9, roll = ride ? side * .35 : side * .1;
    setEuler(P, BI[name], side * sway * .6, pitch + sway, roll + side * sway * .4); P.scl[BI[name]] = 1; resolveBone(P, BI[name]); }
  // its legs alone (a scuttle's bob), the halo riding
  setOffset(P, BI.legs, 0, 0, alone && !reduce ? Math.abs(Math.sin(t * 12)) * .015 : 0); P.scl[BI.legs] = alone && !dead ? 1 : .001; resolveBone(P, BI.legs);
  setOffset(P, BI.halo, 0, 0, -R.sit - R.haloDrop); setEuler(P, BI.halo, reduce ? 0 : t * .4, 0, 0); P.scl[BI.halo] = ride && !dead ? Math.max(.8, Math.min(1.5, hs * .8)) / k : .001; resolveBone(P, BI.halo);
  writeSkin(P);
  const F = tr.frame, life = dead ? 1 - span(death, .4, 1) : 1, hot = e.hitchDecree || e.hitchLone ? R.eyeHot * 1.25 : R.eyeHot;
  F.emitK[0] = life * hot * (1 + (reduce ? 0 : .15 * Math.sin(now / 240))); F.emitK[1] = life * (ride ? 1.2 + (reduce ? 0 : .3 * Math.sin(now / 260)) : 0); F.emitK[2] = 0; F.emitK[3] = 0;
  F.emitA[0] = 1; F.emitA[1] = ride ? .7 : 0; F.emitA[2] = 0; F.emitA[3] = 0;
  F.tier = env.tier || 'full'; F.mesh = hitchMesh(F.tier); F.skin = P.skin; F.alpha = life;
  F.hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)) * .8 + Math.max(0, hit) * .4;
  F.x = tr.x; F.y = tr.y; F.z = tr.z; F.yaw = tr.yaw; F.scale = S * k; F.air = Math.max(0, Number(e.hitchAir) || 0); F.shadow = ride ? 0 : 1; F.phase = e.pack?.attack ? `${e.pack.attack}:${e.pack.phase}` : dead ? 'death' : e.hitchState || 'move';
  F.contact = 0; F.cloud = false;
  return F;
}
