// The Wandering Belfry's shared pose (both views draw from it, so they agree): its masonry blocks, its bell and its door, laid in the
// world from the runtime's pose contract (belfry-moves.ts; never timing). Every block is an upright box turned with its heading: its
// centre (x, y absolute tiles, the tile's centre +.5; z tiles up), its heading's cosine and sine, its half sizes (forward, right, up), a
// taper (the spire) and a material.
//
// Slots: 0..11 the legs (leg i: 3i the hip, 3i+1 the knee, 3i+2 the foot; legs front-left, front-right, back-left, back-right as
// belfry.ts BELFRY_PARTS), 12 the nave, 13 its ledge, 14..17 the belfry cage's posts, 18 the cage's roof, 19 the spire, 20 and 21 the
// yoke's halves. A slot not `on` is not drawn: a broken leg's knee and foot are gone (its hip a stump), and a yoke broken droops.
//
// The gait: a four-beat walk (the quadruped planted-foot gait, slowed): each foot swings forward a quarter of the cycle and is planted
// the rest, sliding back under the body as it walks, so a planted foot keeps its place on the ground. The Kneeling Tower drops the nave
// and folds one leg under it. Pure; one scratch pose.
import { BELFRY, BELFRY_PARTS, BELFRY_YOKE } from "./belfry.js?v=r1476-edf517c9b8d3";

const TAU = Math.PI * 2;
const clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
export const BEL_SLOTS = 22, BEL_STRIDE = 11;
// materials: 0 pale stone, 1 dark stone (the knees and ledges), 2 slate roof, 3 dark timber (the yoke), 4 stone with buttress fins
export const BEL_MAT = Object.freeze({ stone: 0, dark: 1, roof: 2, timber: 3, buttress: 4 });
// The blocks' sizes and heights (tiles): presentation, but the hit tests' parts sit where these do (BELFRY_PARTS.at).
export const BELFRY_FORM = Object.freeze({
  hip: Object.freeze({ at: 1.3, half: .55, z: 2.8 }), knee: Object.freeze({ out: .3, half: .48 }), foot: Object.freeze({ at: 1.75, half: .58, hu: .42 }),
  nave: Object.freeze({ half: 1.75, hu: 1.3, base: 3.1 }), ledge: Object.freeze({ half: 1.95, hu: .12 }), post: Object.freeze({ at: 1.38, half: .2, hu: .92 }),
  roof: Object.freeze({ half: 1.62, hu: .14 }), spire: Object.freeze({ half: 1.25, hu: 1.35, taper: .92 }), yoke: Object.freeze({ half: .68, thick: .13, drop: .35 }),
  bell: Object.freeze({ length: 1.25, lip: .78, chain: .4 }), phase: Object.freeze([0, .5, .75, .25]), swing: .25,
});
const FO = BELFRY_FORM;

export function createBelfryPose() {
  return { x: 0, y: 0, yaw: 0, c: 1, s: 0, kneel: 0, broken: 0, door: 0, glow: 0, scale: 1, base: FO.nave.base,
    b: new Float64Array(BEL_SLOTS * BEL_STRIDE), on: new Uint8Array(BEL_SLOTS),
    bell: { px: 0, py: 0, pz: 0, x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: -1, loose: 0, swing: 0, chain: false } };
}
function put(P, i, lf, lr, z, hf, hr, hu, mat, taper = 0, on = true) {
  const o = i * BEL_STRIDE, B = P.b, k = P.scale; B[o] = P.x + (P.c * lf - P.s * lr) * k; B[o + 1] = P.y + (P.s * lf + P.c * lr) * k; B[o + 2] = z * k;
  B[o + 3] = P.c; B[o + 4] = P.s; B[o + 5] = hf * k; B[o + 6] = hr * k; B[o + 7] = hu * k; B[o + 8] = taper; B[o + 9] = mat; B[o + 10] = 0; P.on[i] = on ? 1 : 0;
}
// One leg's foot offset (forward) and lift from the gait: phase t in [0, 1): a swing over its first quarter, planted after.
const FOOT = { f: 0, z: 0 };
function footGait(t, walk) {
  const G = BELFRY.gait; t = ((t % 1) + 1) % 1; const sw = FO.swing;
  if (t < sw) { const k = t / sw; FOOT.f = (-.5 + k) * G.stride * walk; FOOT.z = Math.sin(Math.PI * k) * G.lift * walk; }
  else { const k = (t - sw) / (1 - sw); FOOT.f = (.5 - k) * G.stride * walk; FOOT.z = 0; }
  return FOOT;
}
// Lay the pose from a creature's contract (e.bel*). `scale` 1 in the world; a portrait passes a smaller one.
export function belfryPose(e, t, P, scale = 1) {
  const yaw = Number(e.belYaw) || 0; P.scale = scale; P.yaw = yaw; P.c = Math.cos(yaw); P.s = Math.sin(yaw);
  const kneel = clamp01(Number(e.belKneel) || 0), walk = clamp01(Number(e.belWalk) || 0), broken = Number(e.belBroken) || 0, gait = Number(e.belGait) || 0;
  const kl = Number.isFinite(e.belKneelLeg) ? e.belKneelLeg : 0, stampLeg = Number.isFinite(e.belStampLeg) ? e.belStampLeg : -1, stampK = clamp01(Number(e.belStampK) || 0), reach = clamp01(Number(e.belStampReach) || 0);
  P.kneel = kneel; P.broken = broken; P.door = clamp01(Number(e.belDoor) || 0); P.glow = clamp01(Number(e.belGlow) || 0);
  const K = BELFRY.kneel, legOf = BELFRY_PARTS.parts, lean = kneel * .35;
  // the body leans toward the folded leg as it kneels; a walk bobs it a little each beat; a stagger shakes it
  const kf = legOf[kl].at[0] > 0 ? 1 : -1, kr = legOf[kl].side, bob = walk * Math.sin(gait * TAU * 2) * BELFRY.gait.sway, shake = (Number(e.belShake) || 0) * .08 * Math.sin(t * 40);
  P.x = (Number(e.x) || 0) + .5 + (P.c * (kf * lean) - P.s * (kr * lean + shake)) * scale; P.y = (Number(e.y) || 0) + .5 + (P.s * (kf * lean) + P.c * (kr * lean + shake)) * scale;
  let gone = 0; for (let i = 0; i < 4; i++) if (broken & (1 << i)) gone++;
  const base = FO.nave.base - kneel * (K.drop + K.more * Math.max(0, gone - K.legs)) + bob; P.base = base; // past two legs gone it sinks onto its stumps
  // legs: hip under the nave's corner, foot out at the footprint's corner, the knee between (pushed out); a broken leg keeps only its hip
  for (let i = 0; i < 4; i++) {
    const L = legOf[i], sf = L.at[0] > 0 ? 1 : -1, sr = L.side, gone = (broken & (1 << i)) !== 0, folded = kneel > .01 && i === kl && !gone, g = footGait(gait + FO.phase[i], walk);
    const hz = base - .3 - FO.hip.half * .6, hipF = sf * FO.hip.at, hipR = sr * FO.hip.at;
    let ff = sf * FO.foot.at + g.f, fr = sr * FO.foot.at, fz = FO.foot.hu + g.z;
    if (folded) { ff = sf * (FO.hip.at + .35 * kneel); fr = sr * (FO.hip.at + .35 * kneel); fz = FO.foot.hu * (1 - .3 * kneel); }
    if (i === stampLeg && !gone) { // a stamp: the foot reaches out over her and lifts, then drops
      const tx = Number(e.belStampX), ty = Number(e.belStampY);
      if (Number.isFinite(tx) && Number.isFinite(ty)) { const wx = (tx - P.x) / scale, wy = (ty - P.y) / scale, lf = P.c * wx + P.s * wy, lr = -P.s * wx + P.c * wy; ff += (lf - ff) * reach; fr += (lr - fr) * reach; }
      fz += stampK * BELFRY.stamp.lift; }
    const kz = Math.max(FO.knee.half, (hz + fz) * .5 + (folded ? -.6 * kneel : 0)), kfo = (hipF + ff) * .5 + sf * FO.knee.out, kro = (hipR + fr) * .5 + sr * FO.knee.out;
    put(P, i * 3, hipF, hipR, gone ? hz - .1 : hz, FO.hip.half, FO.hip.half, gone ? FO.hip.half * .55 : FO.hip.half, BEL_MAT.buttress);
    put(P, i * 3 + 1, kfo, kro, kz, FO.knee.half, FO.knee.half, FO.knee.half * 1.15, BEL_MAT.dark, 0, !gone);
    put(P, i * 3 + 2, ff, fr, fz, FO.foot.half, FO.foot.half, FO.foot.hu, BEL_MAT.stone, 0, !gone);
  }
  const top = base + FO.nave.hu * 2;
  put(P, 12, 0, 0, base + FO.nave.hu, FO.nave.half, FO.nave.half, FO.nave.hu, BEL_MAT.stone);
  put(P, 13, 0, 0, top + FO.ledge.hu, FO.ledge.half, FO.ledge.half, FO.ledge.hu, BEL_MAT.dark);
  const postZ = top + FO.ledge.hu * 2 + FO.post.hu;
  for (let k = 0; k < 4; k++) put(P, 14 + k, (k & 1 ? 1 : -1) * FO.post.at, (k & 2 ? 1 : -1) * FO.post.at, postZ, FO.post.half, FO.post.half, FO.post.hu, BEL_MAT.stone);
  const roofZ = postZ + FO.post.hu + FO.roof.hu; put(P, 18, 0, 0, roofZ, FO.roof.half, FO.roof.half, FO.roof.hu, BEL_MAT.roof);
  put(P, 19, 0, 0, roofZ + FO.roof.hu + FO.spire.hu, FO.spire.half, FO.spire.half, FO.spire.hu, BEL_MAT.roof, FO.spire.taper);
  const yokeBroken = (broken & (1 << BELFRY_YOKE)) !== 0, yz = roofZ - FO.roof.hu - FO.yoke.thick - .1;
  put(P, 20, 0, -FO.yoke.half, yz - (yokeBroken ? FO.yoke.drop : 0), FO.yoke.thick, FO.yoke.half, FO.yoke.thick, BEL_MAT.timber);
  put(P, 21, 0, FO.yoke.half, yz, FO.yoke.thick, FO.yoke.half, FO.yoke.thick, BEL_MAT.timber);
  // the bell: hung from the yoke's middle and swung about its right axis (a pendulum); loose (the Kneeling Tower) it is out on its chain
  const Bl = P.bell, loose = clamp01(Number(e.belLoose) || 0), sw = (Number(e.belSwing) || 0) + (yokeBroken ? .35 : 0), k = scale;
  Bl.px = P.x; Bl.py = P.y; Bl.pz = yz * k; Bl.swing = sw; Bl.loose = loose; Bl.chain = loose > .02;
  const dl = FO.bell.length * k, df = Math.sin(sw), dz = -Math.cos(sw);
  let bx = P.x + P.c * df * dl, by = P.y + P.s * df * dl, bz = Bl.pz + dz * dl; Bl.dx = P.c * df; Bl.dy = P.s * df; Bl.dz = dz;
  if (Bl.chain) { const a = Number(e.belFlailA) || 0, R = (Number(e.belFlailR) || BELFRY.flail.radius) * k, lx = P.x + Math.cos(a) * R, ly = P.y + Math.sin(a) * R, lz = (.7 + (1 - Math.min(1, R / (BELFRY.flail.radius * k || 1))) * 1.6) * k;
    bx += (lx - bx) * loose; by += (ly - by) * loose; bz += (lz - bz) * loose; const ddx = bx - P.x, ddy = by - P.y, ddz = bz - Bl.pz, m = Math.hypot(ddx, ddy, ddz) || 1; Bl.dx = ddx / m; Bl.dy = ddy / m; Bl.dz = ddz / m; }
  Bl.x = bx; Bl.y = by; Bl.z = bz;
  return P;
}
// The door's centre on the nave's front face (where she is drawn in): world tiles.
export function doorAt(P, out) { const f = FO.nave.half * P.scale; out.x = P.x + P.c * f; out.y = P.y + P.s * f; out.z = (P.base + .9) * P.scale; return out; }
