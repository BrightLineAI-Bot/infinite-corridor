// The Sidelong's shared pose (the rework, 2026-12-28). Both views read it (sidelong-render.ts draws its points with the canvas;
// close-view-beast-sidelong.ts lays its 40 bones along them), so the Standard View and Close View agree on every joint. From the
// creature's pose contract (sidelong-moves.ts: e.sdlSeen, e.sdlStag, e.sdlShriek, e.sdlStoop, e.sdlExposed, e.sdlExKind, e.sdlFaceA,
// e.sdlArms, the false image's e.sdlFake / e.sdlFakeX / e.sdlFakeY) it lays, in tiles (x and y on the ground as the game has them, z up):
//   - each image's body: a chain of six bones from its foot (a shin and a thigh: one long wading leg, the other tucked up), a spine, a
//     hunched back, a neck and a long eyeless head. Each bone has a pitch from straight up toward the way it faces; the poses (rest folded
//     over like a heron asleep, reeling upright, rearing for the Stoop, sprawled after its hands, lying dead) are rows of pitches
//     (SIDELONG_FORM.poses) blended by the contract. The image's ground point (the game's x, y: what her blows reach) is the middle of its
//     body, so a sprawled or stooping body lies over the spot it is struck at, its foot behind.
//   - its six shoulders: three pairs along the spine and the back.
//   - each of its six arms: five segments (six points) from its shoulder. Folded, up to an elbow over the shoulder and down to a long hand
//     by its foot; reaching (Long Reach), along an arc from the shoulder to the hand; reaching in from the side (Flanking Hands: a root
//     away from its body), over to a hand raised above the lane's start and in along it; closing (the Grasp), bowed out wide to the side.
// Presentation only: no timing, damage or reach is read from here. One record per caller (createSidelongPose); a frame writes into it and
// allocates nothing.
import { SIDELONG, SIDELONG_CAPS } from "./sidelong.js?v=r1555-5360701f15ee";

const U = SIDELONG, DEG = Math.PI / 180;
export const SIDELONG_SEGS = U.reach.segs; // segments an arm has (5: six arms of five fit the Close View rig's 40 bones with the body and the false image)
// The form (tiles and degrees): the six body bones' lengths (shin, thigh, spine, back, neck, head); the poses as pitches from straight up
// toward its facing (rest, reel, rear, over: sprawled after its hands, strike: the Stoop driven home, lie: fallen); the shoulders (each
// pair: the bone it rides, how far along it, how far to the side); the folded arms' elbow and hand; the arcs of a reach, the bow of a
// grasp, the lift of a flanking hand; the tucked leg.
export const SIDELONG_FORM = Object.freeze({
  seg: Object.freeze([1.2, 1.25, 1, .9, .8, .75]),
  poses: Object.freeze({
    rest: Object.freeze([-8, 12, 25, 80, 150, 170]),
    reel: Object.freeze([-4, 6, 8, 38, 72, 98]),
    rear: Object.freeze([-3, 3, -2, 10, 16, 40]),
    over: Object.freeze([30, 58, 80, 104, 132, 158]),
    strike: Object.freeze([20, 40, 85, 120, 150, 172]),
    lie: Object.freeze([92, 90, 88, 90, 92, 95]),
  }),
  anchor: 3, // the joint over its ground point (the top of its spine: the middle of its body)
  shoulders: Object.freeze([Object.freeze([3, .9, .2]), Object.freeze([3, .3, .26]), Object.freeze([2, .55, .22])]),
  fold: Object.freeze({ elbowUp: .5, elbowOut: .28, handOut: .32, handFwd: .45, handDrop: 1.35 }),
  arc: .9, bow: 1.7, lift: 1.5, liftOut: .5, tuck: Object.freeze([.45, .55]),
  sway: .05, wobble: 4, // the rest's slow sway (radians) and the exposed body's struggle (degrees)
  stretch: 1.8, // the most its neck stretches to drive its head home in a Stoop (a share of its own length)
});
const F = SIDELONG_FORM, NB = F.seg.length;

function freshImage() { return { on: false, x: 0, y: 0, face: 0, fx: 1, fy: 0, J: new Float64Array((NB + 1) * 3), sh: new Float64Array(6 * 3), tuck: new Float64Array(6), alpha: 1, rim: 0, exposed: 0, fake: false }; }
function freshArm() { return { on: false, img: 0, pts: new Float64Array((SIDELONG_SEGS + 1) * 3), out: 0, mode: 0, side: 1, pair: 0 }; }
export function createSidelongPose() { return { imgs: [freshImage(), freshImage()], arms: Array.from({ length: SIDELONG_CAPS.arms }, freshArm), t: 0 }; }

const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
const smooth = (k) => { k = clamp01(k); return k * k * (3 - 2 * k); };
const W = new Float64Array(NB); // this frame's blended pitches (degrees)
function blend(row, k) { if (k <= 0) return; for (let i = 0; i < NB; i++) W[i] += (row[i] - W[i]) * k; }

// One image's body (img 0 the real one, 1 the false one) at (x, y), facing `face` (radians, a world angle).
function layBody(e, I, x, y, face, img, t, quiet) {
  const dead = !!e.dead && !img, fold = img ? 0 : clamp01((Number(e.sdlStag) || 0) / U.caught.stagger + (Number(e.sdlShriek) || 0) * 1.5);
  const stoop = img ? 0 : clamp01(Number(e.sdlStoop) || 0), ex = img ? 0 : clamp01(Number(e.sdlExposed) || 0), kind = Number(e.sdlExKind) || 0;
  for (let i = 0; i < NB; i++) W[i] = F.poses.rest[i];
  blend(F.poses.reel, fold);
  if (stoop > 0) { blend(F.poses.rear, smooth(stoop / .75)); blend(F.poses.strike, smooth((stoop - .82) / .18)); }
  if (ex > 0) blend(kind === 1 ? F.poses.over : F.poses.strike, ex);
  if (dead) blend(F.poses.lie, 1);
  const wob = quiet ? 0 : ex > .5 ? F.wobble * Math.sin(t * 9 + img) * ex : 3 * Math.sin(t * 1.1 + img * 2);
  const fx = Math.cos(face), fy = Math.sin(face), J = I.J; I.face = face; I.fx = fx; I.fy = fy;
  // the chain from its foot (at the origin), then moved so its anchor joint stands over (x, y)
  J[0] = 0; J[1] = 0; J[2] = 0;
  for (let i = 0; i < NB; i++) { const th = (W[i] + (i >= 3 ? wob * (i - 2) * .5 : 0)) * DEG, L = F.seg[i], o = i * 3;
    J[o + 3] = J[o] + fx * Math.sin(th) * L; J[o + 4] = J[o + 1] + fy * Math.sin(th) * L; J[o + 5] = J[o + 2] + Math.cos(th) * L; }
  // the Stoop driven home (and its head held in the mud while it lies open): neck and head reach down to where its head came down
  const drive = img ? 0 : Math.max(smooth((stoop - .82) / .18), kind === 2 ? ex : 0);
  const a = F.anchor * 3, ox = x - J[a], oy = y - J[a + 1]; for (let i = 0; i <= NB; i++) { J[i * 3] += ox; J[i * 3 + 1] += oy; }
  if (drive > 0) { const n = 4 * 3, tx = Number(e.sdlStoopX) + .0, ty = Number(e.sdlStoopY) + .0;
    if (Number.isFinite(tx) && Number.isFinite(ty)) { const dx = tx - J[n], dy = ty - J[n + 1], dz = -.05 - J[n + 2], d = Math.hypot(dx, dy, dz) || 1, reach = Math.min(d, (F.seg[4] * F.stretch + F.seg[5])), k = drive;
      const nx = J[n] + dx / d * (reach - F.seg[5]), ny = J[n + 1] + dy / d * (reach - F.seg[5]), nz = J[n + 2] + dz / d * (reach - F.seg[5]);
      J[n + 3] += (nx - J[n + 3]) * k; J[n + 4] += (ny - J[n + 4]) * k; J[n + 5] += (nz - J[n + 5]) * k;
      const hx = J[n] + dx / d * reach, hy = J[n + 1] + dy / d * reach, hz = J[n + 2] + dz / d * reach;
      J[n + 6] += (hx - J[n + 6]) * k; J[n + 7] += (hy - J[n + 7]) * k; J[n + 8] += (hz - J[n + 8]) * k; } }
  // the shoulders: three pairs, each `out` to the side of the bone it rides
  const rx = -fy, ry = fx;
  for (let p = 0; p < 3; p++) { const [b, along, out] = F.shoulders[p], o = b * 3; const cx = J[o] + (J[o + 3] - J[o]) * along, cy = J[o + 1] + (J[o + 4] - J[o + 1]) * along, cz = J[o + 2] + (J[o + 5] - J[o + 2]) * along;
    for (let s = 0; s < 2; s++) { const side = s ? -1 : 1, q = (p * 2 + s) * 3; I.sh[q] = cx + rx * out * side; I.sh[q + 1] = cy + ry * out * side; I.sh[q + 2] = cz; } }
  // the tucked leg: a knee drawn up under its body and a foot folded back (from the hip)
  const h = 2 * 3; I.tuck[0] = J[h] + fx * F.tuck[0] * .5 - rx * .12; I.tuck[1] = J[h + 1] + fy * F.tuck[0] * .5 - ry * .12; I.tuck[2] = J[h + 2] - F.tuck[0];
  I.tuck[3] = I.tuck[0] - fx * F.tuck[1]; I.tuck[4] = I.tuck[1] - fy * F.tuck[1]; I.tuck[5] = I.tuck[2] - .1;
  I.on = true; I.x = x; I.y = y; I.exposed = ex; I.fake = !!img;
}
// A point on the quadratic from a to b through control c at u, into arm points at index i.
function quad(P, i, ax, ay, az, cx, cy, cz, bx, by, bz, u) { const v = 1 - u, o = i * 3; P[o] = v * v * ax + 2 * v * u * cx + u * u * bx; P[o + 1] = v * v * ay + 2 * v * u * cy + u * u * by; P[o + 2] = v * v * az + 2 * v * u * cz + u * u * bz; }
function layArm(e, A, arm, I, i, t, quiet) {
  const P = A.pts, n = SIDELONG_SEGS, pair = i >> 1, side = i % 2 ? -1 : 1, q = i * 3, sx = I.sh[q], sy = I.sh[q + 1], sz = I.sh[q + 2], fx = I.fx, fy = I.fy, rx = -fy, ry = fx;
  A.pair = pair; A.side = side; A.img = arm?.img || 0; const k = arm?.on ? clamp01(Number(arm.k) || 0) : 0; A.out = k; A.mode = k > .02 ? arm.mode : 0; A.on = true;
  if (A.mode === 0 || !arm) { // folded at its side: up to an elbow over the shoulder, down to a long hand by its foot
    const sw = quiet ? 0 : F.sway * Math.sin(t * 1.3 + i), ex = sx + rx * side * (F.fold.elbowOut + .08 * pair) - fx * .1, ey = sy + ry * side * (F.fold.elbowOut + .08 * pair) - fy * .1, ez = sz + F.fold.elbowUp - .12 * pair;
    // folded like a mantis's: the hand hangs at the body's middle height, a little ahead of the shoulder (the rear pair lower and further back)
    const hx = sx + rx * side * (F.fold.handOut + .1 * pair) + fx * (F.fold.handFwd - .3 * pair + sw), hy = sy + ry * side * (F.fold.handOut + .1 * pair) + fy * (F.fold.handFwd - .3 * pair + sw), hz = Math.max(.25, sz - F.fold.handDrop - .25 * pair);
    for (let j = 0; j <= n; j++) { const o = j * 3; if (j <= 2) { const u = j / 2; P[o] = sx + (ex - sx) * u; P[o + 1] = sy + (ey - sy) * u; P[o + 2] = sz + (ez - sz) * u; } else { const u = (j - 2) / (n - 2); P[o] = ex + (hx - ex) * u; P[o + 1] = ey + (hy - ey) * u; P[o + 2] = ez + (hz - ez) * u; } }
    return; }
  if (A.mode === 2) { // the Grasp: bowed out wide to its side, then closing
    const tx = arm.x + (arm.tx - arm.x) * k, ty = arm.y + (arm.ty - arm.y) * k, tz = .35, mx = (sx + tx) / 2, my = (sy + ty) / 2, ux = tx - sx, uy = ty - sy, um = Math.hypot(ux, uy) || 1;
    const bx = -uy / um * arm.side, by = ux / um * arm.side, cx = mx + bx * F.bow * k, cy = my + by * F.bow * k, cz = (sz + tz) / 2 + .9 * k;
    for (let j = 0; j <= n; j++) quad(P, j, sx, sy, sz, cx, cy, cz, tx, ty, tz, j / n); return; }
  // a reach: along an arc from the shoulder; from a root away from its body (Flanking Hands), over to a hand raised above the lane's start, then in along it
  const len = arm.len * k, tx = arm.x + Math.cos(arm.a) * len, ty = arm.y + Math.sin(arm.a) * len, tz = .12, far = Math.hypot(arm.x - I.x, arm.y - I.y) > 1.2;
  const wave = quiet ? 0 : .06 * Math.sin(t * 7 + i);
  if (!far) { const cx = (sx + tx) / 2, cy = (sy + ty) / 2, cz = (sz + tz) / 2 + F.arc * (.4 + .6 * k) + wave; for (let j = 0; j <= n; j++) quad(P, j, sx, sy, sz, cx, cy, cz, tx, ty, tz, j / n); return; }
  const wx = arm.x - Math.cos(arm.a) * F.liftOut, wy = arm.y - Math.sin(arm.a) * F.liftOut, wz = F.lift;
  for (let j = 0; j <= 2; j++) { const u = j / 2; quad(P, j, sx, sy, sz, (sx + wx) / 2, (sy + wy) / 2, Math.max(sz, wz) + .6, wx, wy, wz, u); }
  for (let j = 3; j <= n; j++) { const u = (j - 2) / (n - 2); quad(P, j, wx, wy, wz, (wx + tx) / 2, (wy + ty) / 2, (wz + tz) / 2 + .35 + wave, tx, ty, tz, u); }
}
// The whole pose: `t` seconds (0 under reduced motion).
export function sidelongPose(e, t, P, quiet = false) {
  P.t = t; const face = Number.isFinite(e.sdlFaceA) ? e.sdlFaceA : (Number(e.facingX) || 1) >= 0 ? 0 : Math.PI;
  layBody(e, P.imgs[0], Number(e.x) || 0, Number(e.y) || 0, face, 0, t, quiet);
  const fakeOn = !e.dead && (Number(e.sdlFake) || 0) > .02, I1 = P.imgs[1];
  if (fakeOn) { const fxp = Number(e.sdlFakeX) || 0, fyp = Number(e.sdlFakeY) || 0, ff = Number.isFinite(e.sdlFakeFaceA) ? e.sdlFakeFaceA : face; layBody(e, I1, fxp, fyp, ff, 1, t, quiet); } else I1.on = false;
  const L = Array.isArray(e.sdlArms) ? e.sdlArms : null;
  for (let i = 0; i < P.arms.length; i++) { const arm = L?.[i], img = arm?.on && arm.k > .02 ? arm.img || 0 : 0, I = img && I1.on ? I1 : P.imgs[0]; layArm(e, P.arms[i], arm?.on ? arm : null, I, i, t, quiet); if (img && !I1.on) P.arms[i].on = false; }
  return P;
}
