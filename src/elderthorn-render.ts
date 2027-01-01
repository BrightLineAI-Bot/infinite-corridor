// The Elderthorn in the Standard View (Close View shows this drawing on its card, as the Rendhorn's): a walking tree of bark, root and rot,
// posed in its own space (f forward, r right, z up, in tiles), turned to its facing and projected standing up (its height straight up the
// screen, its depth tilted down at ELDER_LOOK.tilt), drawn back to front: so a turn shows its chest and hollow heart, its flank, its back
// (the heartwood hidden, the bark's cords and the rot behind) in turn, each drawn, never a flat card flipped. From its pose contract only
// (elderthorn-moves.ts; never timing).
//
// One body (art bible, lesson 1): the legs, trunk and head are ONE silhouette (one outline drawn behind every part, the fills over it, so
// no line runs between parts); the arms root into the shoulders, tapering chains of root with round joint caps, shaded by the same ramp.
// Light: a cool moonlit key from the upper left (the lit planes warm umber), violet-black shadow planes, a warm sap-light rim on the edges
// facing its own heartwood, and a lit rim only on the edges that face the key (never a pale outline all round). Texture only where light
// falls: long bark cords, moss on the lit shoulders, shelf fungus and rot in the shadow. The crown is half dead (grey, bare, twisted) and
// half in leaf, the leaves the season's colour. Its husk (Root Passage) is the same body in ash-grey, sagging, shedding and crumbling
// away; it grows out of the ground (etRise) with soil bursting round it.
//
// On the ground (drawElderthornGround): every warning before a blow as beast tells (beast-tells.ts drawBeastTells, the one drawing path),
// the brambles' lanes erupting, the grove's trees growing and bursting, fruit arcing, bomblets, the tangles (growing, standing, withering,
// glowing before a blast), the cage's ring of roots, the season over the field (snow and frost, heat haze, falling leaves and gusts, spring
// trees and their glowing fruit), the bursts. Drawing only; nothing feeds back. Colours are ELDER_ART's (alpha by globalAlpha); the pose's
// points are preallocated arrays written each draw; nothing is allocated per frame. Reduced motion or safe mode (`quiet`): nothing moves
// with the clock (no sway, no swarm wheel, no falling leaves); the figure holds its pose.
import { drawBeastTells } from "./beast-tells-draw.ts";
import { ELDER, ELDER_VIEW, ELDER_ART, ELDER_SEASONS, isElderthorn } from "./elderthorn.ts";

const TAU = Math.PI * 2, U = ELDER, V = ELDER_VIEW, A = ELDER_ART;
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
const lerp = (a, b, k) => a + (b - a) * k;
const f_ = Object.freeze;
export const ELDER_LOOK = f_({
  tilt: .36, // depth's share of the screen's height
  outline: .055, // the one silhouette's ink (tiles)
  hipZ: 1.45, chestZ: 3, shoulderZ: 3.6, headZ: 4.2, // the trunk's heights (tiles)
  // the trunk's half-widths at NZ heights from the ground (the legs split below `split`), a gnarl (smooth, low-frequency) on each edge
  widths: f_([.62, .5, .46, .5, .56, .6, .66, .72, .78, .76, .66, .52, .4, .3]), split: 3, gnarl: f_([0, .04, -.03, .05, -.02, .03, -.04, .02, .05, -.03, .02, -.02, .03, 0]),
  leg: .26, // a leg's half-width at the hip (tapering to the foot)
  arm: f_({ shoulder: .27, elbow: .19, wrist: .13, fingers: 5, finger: .075 }),
  heart: f_({ z: 2.55, h: .78, w: .3, front: .45 }), // the hollow heartwood: its centre height, half-height, half-width, how far forward
  eyes: f_({ z: 4.12, gap: .17, r: .07 }),
  rim: "#d9b37a", rimSap: "#ffcf7a", keyRim: "#b89a78",
});
const L = ELDER_LOOK, NZ = L.widths.length;
let S_ = 32, OX = 0, OY = 0, PU = 32;
const B = { x: 0, y: 0, cf: 1, sf: 0, k: 1, sink: 0, rise: 1 };
const PT = { x: 0, y: 0, d: 0 };
// A body point (f forward, r right, z up) to the screen; PT.d its depth (nearer the viewer larger).
function at(f, r, z) { const wx = B.cf * f - B.sf * r, wy = B.sf * f + B.cf * r, zz = (z - B.sink) * B.rise * V.lift; PT.x = (B.x + .5) * S_ + OX + wx * PU; PT.y = (B.y + .5) * S_ + OY + (wy * L.tilt - zz) * PU; PT.d = wy; return PT; }
const ground = (x, y) => { PT.x = (x + .5) * S_ + OX; PT.y = (y + .5) * S_ + OY; return PT; };

// ---------------------------------------------------------------- the pose's points (preallocated, written each draw)
const LX = new Float64Array(NZ), LY = new Float64Array(NZ), RX = new Float64Array(NZ), RY = new Float64Array(NZ), CX = new Float64Array(NZ), CY = new Float64Array(NZ);
const J = { lean: 0, sway: 0, walk: 0, gait: 0, bob: 0, t: 0, quiet: false, fv: 1, back: false, near: 1, wither: 0, season: "", seasonK: 0, glow: 0, husk: false };
// Palettes: the living bark, or the husk's ash.
const PAL = { bark: A.bark, husk: f_([A.husk[0], A.husk[0], A.husk[1], A.husk[2], A.husk[3], A.husk[3]]) };
let P = PAL.bark;
function trunkPose() {
  const zTop = L.headZ + .35;
  for (let i = 0; i < NZ; i++) { const z = zTop * i / (NZ - 1), lean = J.lean * z * z / 14 + J.sway * z / 5 + (J.husk ? J.wither * .09 * z * z : 0), w = L.widths[i] * (1 - J.wither * .12);
    const c = at(lean, 0, z + (i >= L.split ? J.bob : 0)), cx = c.x, cy = c.y; CX[i] = cx; CY[i] = cy; const g = L.gnarl[i] * PU;
    LX[i] = cx - w * PU + g; LY[i] = cy; RX[i] = cx + w * PU + g * .6; RY[i] = cy; }
}
// The one silhouette: the trunk (from its fork up to the head), closed round the top.
function trunkPath(ctx) {
  ctx.beginPath(); ctx.moveTo(LX[L.split], LY[L.split]);
  for (let i = L.split + 1; i < NZ; i++) ctx.lineTo(LX[i], LY[i]);
  const top = NZ - 1; ctx.quadraticCurveTo(CX[top], CY[top] - .45 * PU, RX[top], RY[top]);
  for (let i = top - 1; i >= L.split; i--) ctx.lineTo(RX[i], RY[i]);
  ctx.quadraticCurveTo(CX[L.split], CY[L.split] + .2 * PU, LX[L.split], LY[L.split]); ctx.closePath();
}
// A leg: a root-trunk from the fork down to its foot (side: -1 left, 1 right), the foot planted by the gait.
const FOOT = { x: 0, y: 0, lift: 0 };
function footOf(side) { const ph = J.gait + (side > 0 ? 0 : Math.PI), step = J.walk * Math.sin(ph) * .42, lift = J.walk * Math.max(0, Math.cos(ph)) * .32; const p = at(step, side * .5, lift); FOOT.x = p.x; FOOT.y = p.y; FOOT.lift = lift; return FOOT; }
function legPath(ctx, side) {
  const hip = L.split, h0 = at(J.lean * 1.2 / 14 * 1.2, side * .3, L.hipZ + J.bob), hx = h0.x, hy = Math.min(h0.y, CY[hip] + .1 * PU), w = L.leg * PU;
  const f = footOf(side), fx = f.x, fy = f.y, kx = lerp(hx, fx, .55) + side * .08 * PU, ky = lerp(hy, fy, .55);
  ctx.beginPath(); ctx.moveTo(hx - w * 1.2, hy); ctx.quadraticCurveTo(kx - w * .9, ky, fx - w * .8, fy - .05 * PU); ctx.lineTo(fx + w * .8, fy - .05 * PU); ctx.quadraticCurveTo(kx + w * .9, ky, hx + w * 1.2, hy); ctx.closePath();
}
// The root-toes splayed on the ground round a foot.
function toes(ctx, side, col, w) {
  const f = footOf(side), fx = f.x, fy = f.y; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, w * PU);
  for (let i = 0; i < 4; i++) { const a = Math.PI * (.15 + .7 * i / 3) + (side > 0 ? .1 : -.1), len = (.35 + (i % 2) * .15) * PU; ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx + Math.cos(a) * len * .6, fy + Math.sin(a) * len * .15 - .06 * PU, fx + Math.cos(a) * len, fy + Math.sin(a) * len * .35); ctx.stroke(); }
}
// The head: a heavy burl grown into the trunk's top (drawn as part of the silhouette), its mouth-seam and two small sap-light eyes.
function headPath(ctx) { const c = at(J.lean * L.headZ * L.headZ / 14 + .12, 0, L.headZ + J.bob), w = .5 * PU * (1 - J.wither * .1); ctx.beginPath(); ctx.ellipse(c.x, c.y, w, w * .9, 0, 0, TAU); }
// An arm: shoulder, elbow, wrist, then root-fingers to the ground (or into it: `reach`), or unspooled into the whip (`whip` 0..1).
const AJ = new Float64Array(8);
function armJoints(side, reach, hang) {
  const sh = at(J.lean * L.shoulderZ * L.shoulderZ / 14 + .05, side * .78, L.shoulderZ + J.bob - .1); AJ[0] = sh.x; AJ[1] = sh.y;
  const swing = J.walk * Math.sin(J.gait + (side > 0 ? Math.PI : 0)) * .25, el = at(.2 + swing * .5 + reach * .4, side * (1.18 + hang), 2.2 + J.bob * .5 - reach * .3); AJ[2] = el.x; AJ[3] = el.y;
  const wr = at(.45 + swing + reach * 1, side * (1.02 + hang), .9 - reach * .8); AJ[4] = wr.x; AJ[5] = wr.y; AJ[6] = wr.d; AJ[7] = sh.d;
}
function limb(ctx, x0, y0, x1, y1, w0, w1, col) { const dx = x1 - x0, dy = y1 - y0, m = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / m, ny = dx / m; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(x0 + nx * w0, y0 + ny * w0); ctx.lineTo(x1 + nx * w1, y1 + ny * w1); const an = Math.atan2(ny, nx); ctx.arc(x1, y1, w1, an, an + Math.PI, true); ctx.lineTo(x0 - nx * w0, y0 - ny * w0); ctx.arc(x0, y0, w0, an + Math.PI, an + TAU, true); ctx.closePath(); ctx.fill(); }
function armShape(ctx, side, reach, ink, lit) {
  armJoints(side, reach, 0); const a = L.arm, o = ink ? L.outline * PU : 0;
  limb(ctx, AJ[0], AJ[1], AJ[2], AJ[3], a.shoulder * PU + o, a.elbow * PU + o, ink ? A.ink : P[lit ? 2 : 3]);
  limb(ctx, AJ[2], AJ[3], AJ[4], AJ[5], a.elbow * PU + o, a.wrist * PU + o, ink ? A.ink : P[lit ? 2 : 3]);
  if (!ink) { ctx.globalAlpha *= .8; limb(ctx, AJ[0] - a.shoulder * PU * .35, AJ[1], AJ[2] - a.elbow * PU * .35, AJ[3], a.shoulder * PU * .4, a.elbow * PU * .35, P[lit ? 1 : 2]); ctx.globalAlpha /= .8; }
  // the root-fingers: from the wrist, splaying down to the ground and dragging
  const wx = AJ[4], wy = AJ[5]; ctx.strokeStyle = ink ? A.ink : P[3]; ctx.lineCap = "round";
  for (let i = 0; i < a.fingers; i++) { const k = i / (a.fingers - 1) - .5, gx = wx + (k * .7 + side * .12) * PU, gy = wy + (.55 + Math.abs(k) * .12 - reach * .35) * PU + (1 - B.rise) * 0;
    ctx.lineWidth = Math.max(1, (a.finger * (1.2 - Math.abs(k)) * PU) + (ink ? o * 1.6 : 0)); ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + k * .25 * PU, wy + .3 * PU, gx, gy); ctx.stroke(); }
}
// The whip: the right arm unspooled, from the shoulder out along etWhipA to `len` tiles, a travelling wave in it.
function whipPath(ctx, e, k, lash, ink) {
  const a = Number(e.etWhipA) || 0, len = (lash > .5 ? U.whip.len : U.whip.reach) * k; armJoints(1, 0, 0);
  const ex = B.x + Math.cos(a) * len, ey = B.y + Math.sin(a) * len, end = ground(ex, ey), endX = end.x, endY = end.y - .25 * PU, sx = AJ[0], sy = AJ[1];
  const mx = (sx + endX) / 2, my = Math.min(sy, endY) - (1.2 - lash) * .9 * PU, w = J.quiet ? 0 : Math.sin(J.t * 9) * .3 * PU;
  let px = sx, py = sy; const N = 10;
  for (let i = 1; i <= N; i++) { const t = i / N, u = 1 - t, x = u * u * sx + 2 * u * t * (mx + w) + t * t * endX, y = u * u * sy + 2 * u * t * my + t * t * endY, w0 = (.2 - .15 * (i - 1) / N) * PU, w1 = (.2 - .15 * t) * PU;
    limb(ctx, px, py, x, y, w0 + (ink ? L.outline * PU : 0), w1 + (ink ? L.outline * PU : 0), ink ? A.ink : (i % 3 === 0 ? P[3] : P[2])); px = x; py = y; }
  if (!ink) { ctx.fillStyle = A.sap; ctx.globalAlpha *= .5 + lash * .5; ctx.beginPath(); ctx.arc(endX, endY, .1 * PU, 0, TAU); ctx.fill(); ctx.globalAlpha = Math.min(1, ctx.globalAlpha / (.5 + lash * .5)); }
}
// The crown: branches rising from the shoulders and head, each one tapering chain of three limbs bending outward, forking near the tip;
// its left half dead (bare, grey, crooked twigs), its right in leaf. The leaf masses of every living tip are drawn together in three
// passes (ink, shadow, light), so the canopy reads as one mass, never balls stuck on sticks. [side, base height, angle from vertical,
// length, bend] per branch.
const BR = f_([[-1, 3.4, -1.15, 1.8, .45], [-1, 3.75, -.7, 2, .3], [-.5, 3.95, -.3, 1.7, -.2], [.2, 4, .12, 1.85, .25], [.6, 3.9, .45, 1.9, -.2], [1, 3.7, .8, 1.95, -.35], [1, 3.35, 1.2, 1.7, -.5]]);
const TIPS = new Float64Array(BR.length * 6); let NTIP = 0; // the living tips this draw: x, y of the last two joints, a radius, depth
const Q = new Float64Array(8);
function chain(ctx, bx, by, ang, len, bend, w0, col, ink) { // writes Q: the joints (x, y) x4
  let x = bx, y = by, a = ang; Q[0] = x; Q[1] = y;
  for (let k = 1; k <= 3; k++) { const l = len * (k === 1 ? .42 : k === 2 ? .34 : .24); a += bend * (k === 1 ? .2 : .45); const nx = x + Math.sin(a) * l, ny = y - Math.cos(a) * l;
    const wa = w0 * (1 - (k - 1) * .3), wb = w0 * (1 - k * .3) + .012 * PU; limb(ctx, x, y, nx, ny, wa + (ink ? L.outline * PU : 0), wb + (ink ? L.outline * PU : 0), col); x = nx; y = ny; Q[k * 2] = x; Q[k * 2 + 1] = y; }
}
function crown(ctx, e, front) {
  const dead = A.dead, S = J.season ? A.seasons[J.season] : null, raise = Number(e.etCrown) || 0, sway = J.quiet ? 0 : Math.sin(J.t * .9) * .04, droop = J.husk ? J.wither * .5 : 0;
  if (!front) NTIP = 0;
  for (let b = 0; b < BR.length; b++) { const [side, z0, ang0, len0, bend0] = BR[b], isDead = side < 0;
    const base = at(J.lean * z0 * z0 / 14 - .22, side * .5, z0 + J.bob), bx = base.x, by = base.y, d = PT.d, wantFront = d >= .02; if (wantFront !== front) continue;
    const sgn = -B.sf * side >= 0 ? 1 : -1, spread = .68 + .32 * Math.abs(B.sf), ang = (Math.abs(ang0) * spread * (1 + raise * .2) + sway) * sgn + droop * sgn, len = len0 * (1 + raise * .12) * PU * (.35 + .65 * V.lift), bend = bend0 * sgn * (isDead ? 1 : .6) + droop * sgn;
    const w0 = .12 * PU;
    chain(ctx, bx, by, ang, len, bend, w0, A.ink, true); chain(ctx, bx, by, ang, len, bend, w0, isDead ? dead[2] : P[3], false);
    // the key's lit edge along the wood
    ctx.strokeStyle = isDead ? dead[0] : P[1]; ctx.lineWidth = Math.max(1, .035 * PU); ctx.beginPath(); ctx.moveTo(Q[0] - w0 * .5, Q[1]); ctx.lineTo(Q[2] - w0 * .4, Q[3]); ctx.lineTo(Q[4] - w0 * .25, Q[5]); ctx.stroke();
    // the dead ones: crooked side twigs off alternate joints, their tips drooping, a tatter of grey moss hanging; the living ones fork to
    // carry the leaves
    if (isDead) { for (let k = 1; k <= 3; k++) { const jx = Q[k * 2], jy = Q[k * 2 + 1], s2 = k % 2 ? 1 : -1, l2 = len * (.34 - k * .06), a2 = ang + bend * .5 + s2 * (.75 + k * .1), mx = jx + Math.sin(a2) * l2 * .6, my = jy - Math.cos(a2) * l2 * .6, ex = mx + Math.sin(a2 + s2 * .9) * l2 * .45, ey = my - Math.cos(a2 + s2 * .9) * l2 * .3 + l2 * .12;
        limb(ctx, jx, jy, mx, my, .04 * PU + L.outline * PU, .025 * PU + L.outline * PU, A.ink); limb(ctx, mx, my, ex, ey, .025 * PU + L.outline * PU, .01 * PU + L.outline * PU, A.ink);
        limb(ctx, jx, jy, mx, my, .04 * PU, .025 * PU, dead[1]); limb(ctx, mx, my, ex, ey, .025 * PU, .01 * PU, dead[1]);
        if (J.season === "winter") { ctx.fillStyle = S.leaf; ctx.beginPath(); ctx.ellipse(mx, my - .02 * PU, .08 * PU, .03 * PU, a2, 0, TAU); ctx.fill(); } }
      if (!J.husk) { ctx.strokeStyle = A.dead[0]; ctx.globalAlpha *= .55; ctx.lineWidth = Math.max(1, .03 * PU); for (let k = 1; k <= 2; k++) { const jx = Q[k * 2], jy = Q[k * 2 + 1], hang = (.35 + k * .1) * PU, sw = J.quiet ? 0 : Math.sin(J.t * 1.3 + k + b) * .05 * PU; ctx.beginPath(); ctx.moveTo(jx, jy); ctx.quadraticCurveTo(jx + sw, jy + hang * .5, jx + sw * 2, jy + hang); ctx.stroke(); } ctx.globalAlpha /= .55; } }
    else { const fx = Q[4], fy = Q[5];
      for (let k = 0; k < 2; k++) { const s2 = k ? 1 : -1, l2 = len * (.3 + .06 * k), a2 = ang + bend + s2 * .55, mx = fx + Math.sin(a2) * l2 * .55, my = fy - Math.cos(a2) * l2 * .55, ex = mx + Math.sin(a2 + s2 * .2) * l2 * .5, ey = my - Math.cos(a2 + s2 * .2) * l2 * .5;
        limb(ctx, fx, fy, mx, my, .05 * PU + L.outline * PU, .03 * PU + L.outline * PU, A.ink); limb(ctx, mx, my, ex, ey, .03 * PU + L.outline * PU, .012 * PU + L.outline * PU, A.ink);
        limb(ctx, fx, fy, mx, my, .05 * PU, .03 * PU, P[3]); limb(ctx, mx, my, ex, ey, .03 * PU, .012 * PU, P[3]); } }
    if (!isDead && NTIP < BR.length) { const keep = J.husk ? 1 - J.wither * 1.4 : 1; if (keep > 0) { TIPS[NTIP * 6] = Q[6]; TIPS[NTIP * 6 + 1] = Q[7]; TIPS[NTIP * 6 + 2] = Q[4]; TIPS[NTIP * 6 + 3] = Q[5]; TIPS[NTIP * 6 + 4] = (.58 + raise * .06) * PU * keep * (.5 + .5 * V.lift); TIPS[NTIP * 6 + 5] = sgn; NTIP++; } }
  }
  if (!front) return;
  // the canopy: every living tip's leaf mass, in three passes so it reads as one mass (ink, shadow, the season's light)
  const leaf = J.husk ? A.husk[0] : S ? S.leaf : A.leaf[1], leaf2 = J.husk ? A.husk[1] : S ? S.leaf2 : A.leaf[0], deep = J.husk ? A.husk[2] : A.leaf[2];
  for (let pass = 0; pass < 4; pass++) for (let i = 0; i < NTIP; i++) { const tx = TIPS[i * 6], ty = TIPS[i * 6 + 1], mx = TIPS[i * 6 + 2], my = TIPS[i * 6 + 3], r = TIPS[i * 6 + 4], sg = TIPS[i * 6 + 5];
    for (let c = 0; c < 3; c++) { const cx = c === 0 ? tx : c === 1 ? lerp(mx, tx, .45) + sg * .25 * PU : tx + sg * .35 * PU, cy = c === 0 ? ty - .1 * PU : c === 1 ? lerp(my, ty, .45) - .05 * PU : ty + .2 * PU, rr = r * (c === 0 ? 1 : c === 1 ? .8 : .7);
      if (pass === 0) { ctx.fillStyle = A.ink; ctx.beginPath(); ctx.ellipse(cx, cy, rr + L.outline * PU, rr * .82 + L.outline * PU, 0, 0, TAU); ctx.fill(); }
      else if (pass === 1) { ctx.fillStyle = deep; ctx.beginPath(); ctx.ellipse(cx, cy, rr, rr * .82, 0, 0, TAU); ctx.fill(); }
      else if (pass === 2) { ctx.fillStyle = leaf2; ctx.beginPath(); ctx.ellipse(cx - rr * .14, cy - rr * .16, rr * .8, rr * .62, 0, 0, TAU); ctx.fill(); }
      else { ctx.fillStyle = leaf; ctx.beginPath(); ctx.ellipse(cx - rr * .3, cy - rr * .34, rr * .46, rr * .32, -.3, 0, TAU); ctx.fill();
        if (J.season === "spring" && !J.husk) { ctx.fillStyle = A.seasons.spring.bloom; ctx.beginPath(); ctx.arc(cx + rr * .35, cy - rr * .05, rr * .12, 0, TAU); ctx.arc(cx - rr * .05, cy + rr * .25, rr * .1, 0, TAU); ctx.fill(); }
        if (J.season === "winter" && !J.husk) { ctx.fillStyle = "#f4f8ff"; ctx.beginPath(); ctx.ellipse(cx - rr * .1, cy - rr * .6, rr * .7, rr * .22, 0, 0, TAU); ctx.fill(); }
        ctx.fillStyle = deep; ctx.globalAlpha *= .9; ctx.beginPath(); ctx.ellipse(cx + rr * .4, cy + rr * .3, rr * .16, rr * .1, .4, 0, TAU); ctx.ellipse(cx + rr * .05, cy + rr * .5, rr * .14, rr * .08, 0, 0, TAU); ctx.fill(); ctx.globalAlpha /= .9;
        if (!J.season && !J.husk) { ctx.fillStyle = A.leaf[1]; ctx.globalAlpha *= .8; ctx.beginPath(); ctx.arc(cx - rr * .45, cy - rr * .45, rr * .14, 0, TAU); ctx.fill(); ctx.globalAlpha /= .8; } } } }
}
// The trunk's shading, clipped to the silhouette: the key's lit plane on the left, the shadow plane on the right, long bark cords, moss
// on the lit shoulders, shelf fungus and rot in the shadow, the heartwood (front) or the back's deep cords.
function trunkShade(ctx, e) {
  const top = NZ - 1;
  // the lit plane (a band down the left third), its warmer ridge, the shadow plane
  ctx.fillStyle = P[2]; ctx.beginPath(); ctx.moveTo(LX[0] - PU, LY[0]); for (let i = 0; i <= top; i++) ctx.lineTo(lerp(LX[i], CX[i], .62), LY[i]); ctx.lineTo(LX[top] - PU, LY[top] - PU); ctx.closePath(); ctx.fill();
  ctx.fillStyle = P[1]; ctx.beginPath(); ctx.moveTo(LX[0] - PU, LY[0]); for (let i = 0; i <= top; i++) ctx.lineTo(lerp(LX[i], CX[i], .28), LY[i]); ctx.lineTo(LX[top] - PU, LY[top] - PU); ctx.closePath(); ctx.fill();
  ctx.fillStyle = P[4]; ctx.beginPath(); ctx.moveTo(RX[0] + PU, RY[0]); for (let i = 0; i <= top; i++) ctx.lineTo(lerp(RX[i], CX[i], .45), RY[i]); ctx.lineTo(RX[top] + PU, RY[top] - PU); ctx.closePath(); ctx.fill();
  ctx.fillStyle = P[5]; ctx.beginPath(); ctx.moveTo(RX[0] + PU, RY[0]); for (let i = 0; i <= top; i++) ctx.lineTo(lerp(RX[i], CX[i], .12), RY[i]); ctx.lineTo(RX[top] + PU, RY[top] - PU); ctx.closePath(); ctx.fill();
  // bark cords: long grooves running up the trunk (dark), each with a lit ridge beside it on the key's side
  ctx.lineCap = "round";
  for (let c = 0; c < 6; c++) { const k = .15 + c * .14, tw = Math.sin(c * 1.7) * .25; ctx.strokeStyle = P[4]; ctx.lineWidth = Math.max(1, .045 * PU); ctx.beginPath();
    for (let i = L.split - 1; i <= top - 1; i++) { const x = lerp(LX[i], RX[i], k + Math.sin(i * .8 + c) * .03 + tw * (i / top) * .1), y = LY[i]; if (i === L.split - 1) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke();
    if (k < .6) { ctx.strokeStyle = P[0]; ctx.lineWidth = Math.max(1, .022 * PU); ctx.globalAlpha *= .7; ctx.beginPath(); for (let i = L.split; i <= top - 2; i++) { const x = lerp(LX[i], RX[i], k - .035 + Math.sin(i * .8 + c) * .03), y = LY[i]; if (i === L.split) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); ctx.globalAlpha /= .7; } }
  if (J.husk) { // the husk: cracks opening as it withers
    ctx.strokeStyle = A.ink; ctx.lineWidth = Math.max(1, .05 * PU); for (let c = 0; c < 4; c++) { const x0 = lerp(LX[6], RX[6], .2 + c * .2); ctx.beginPath(); ctx.moveTo(x0, LY[9] + (c % 2) * .3 * PU); ctx.lineTo(x0 + (c % 2 ? .15 : -.12) * PU, LY[6]); ctx.lineTo(x0 + .05 * PU, LY[6] + J.wither * .9 * PU); ctx.stroke(); }
    return; }
  // moss on the lit shoulders (clusters), rot and shelf fungus in the shadow
  ctx.fillStyle = A.moss; ctx.globalAlpha *= .5; for (let m = 0; m < 4; m++) { const i = 8 + (m % 3), x = lerp(LX[i], CX[i], .25 + m * .12), y = LY[i] - m * .05 * PU; ctx.beginPath(); ctx.ellipse(x, y, (.2 - m * .02) * PU, .09 * PU, -.3, 0, TAU); ctx.fill(); }
  ctx.fillStyle = A.mossLit; ctx.globalAlpha *= .45; for (let m = 0; m < 2; m++) { const i = 9 + (m % 2), x = lerp(LX[i], CX[i], .2 + m * .1), y = LY[i] - .06 * PU; ctx.beginPath(); ctx.ellipse(x, y, .09 * PU, .04 * PU, -.3, 0, TAU); ctx.fill(); } ctx.globalAlpha /= .45; ctx.globalAlpha /= .5;
  ctx.fillStyle = A.rot; ctx.globalAlpha *= .6; for (let m = 0; m < 2; m++) { const i = 5 + m * 3, x = lerp(RX[i], CX[i], .2), y = RY[i]; ctx.beginPath(); ctx.ellipse(x, y, .12 * PU, .34 * PU, .15, 0, TAU); ctx.fill(); } ctx.globalAlpha /= .6;
  for (let m = 0; m < 3; m++) { const i = 5 + m * 2, x = lerp(RX[i], CX[i], .08), y = RY[i]; ctx.fillStyle = A.fungusShade; ctx.beginPath(); ctx.ellipse(x + .04 * PU, y + .03 * PU, .2 * PU, .07 * PU, .15, 0, TAU); ctx.fill(); ctx.fillStyle = A.fungus; ctx.beginPath(); ctx.ellipse(x, y, .18 * PU, .05 * PU, .15, Math.PI, TAU); ctx.fill(); }
}
// The hollow heartwood: an almond split in the chest, dark-rimmed, glowing sap-light (amber to green at its heart), veins of light out
// through the thin bark. Seen from the front and the flanks; hidden when it walks away.
function heartwood(ctx, e, glow) {
  if (J.fv <= .02) return; const H = L.heart, c = at(J.lean * H.z * H.z / 14 + H.front, 0, H.z + J.bob), cx = c.x, cy = c.y, w = H.w * PU * (.35 + .65 * J.fv), h = H.h * PU, pulse = J.quiet ? 0 : Math.sin(J.t * 2.2) * .08, g = clamp01(.55 + glow * .45 + pulse) * (J.husk ? 1 - J.wither : 1);
  const ga = ctx.globalAlpha; ctx.globalAlpha = ga * clamp01(J.fv * 1.4);
  // the glow spilling out over the bark (three soft rings, no gradient)
  ctx.fillStyle = A.sap; for (let i = 3; i >= 1; i--) { ctx.globalAlpha = ga * clamp01(J.fv * 1.4) * g * .07 * (4 - i); ctx.beginPath(); ctx.ellipse(cx, cy, w * (1 + i * .6), h * (1 + i * .22), 0, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = ga * clamp01(J.fv * 1.4);
  // veins of light through the bark
  ctx.strokeStyle = A.sap; ctx.lineWidth = Math.max(1, .025 * PU); ctx.globalAlpha = ga * clamp01(J.fv * 1.4) * g * .7;
  for (let v = 0; v < 6; v++) { const a = -Math.PI / 2 + (v - 2.5) * .55, r0 = h * .9; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * w * .8, cy + Math.sin(a) * r0 * .8); ctx.quadraticCurveTo(cx + Math.cos(a) * w * 2.2, cy + Math.sin(a) * r0 * 1.1, cx + Math.cos(a + .3) * w * 3, cy + Math.sin(a) * r0 * 1.45); ctx.stroke(); }
  ctx.globalAlpha = ga * clamp01(J.fv * 1.4);
  // the split: ink rim, the deep inner bark, then the light
  const almond = (k, dy = 0) => { ctx.beginPath(); ctx.moveTo(cx, cy - h * k + dy); ctx.quadraticCurveTo(cx + w * 2 * k, cy + dy, cx, cy + h * k + dy); ctx.quadraticCurveTo(cx - w * 2 * k, cy + dy, cx, cy - h * k + dy); ctx.closePath(); };
  ctx.fillStyle = A.ink; almond(1.08); ctx.fill();
  if (J.husk) { ctx.fillStyle = A.husk[3]; almond(.8); ctx.fill(); ctx.globalAlpha = ga; return; } // the husk: a dead, dark hollow
  ctx.fillStyle = A.sapDeep; ctx.globalAlpha = ga * clamp01(J.fv * 1.4) * (.35 + g * .65); almond(.9); ctx.fill();
  ctx.fillStyle = A.sap; almond(.66, .04 * h); ctx.fill();
  ctx.fillStyle = A.sapGreen; almond(.42, .08 * h); ctx.fill();
  ctx.fillStyle = A.sapHot; almond(.22, .1 * h); ctx.fill();
  // the warm rim on the bark's lips facing the light
  ctx.globalAlpha = ga * clamp01(J.fv * 1.4) * g; ctx.strokeStyle = L.rimSap; ctx.lineWidth = Math.max(1, .035 * PU); almond(1.12); ctx.stroke();
  ctx.globalAlpha = ga;
}
function face(ctx, e, glow) {
  if (J.fv <= .1) return; const E = L.eyes, c = at(J.lean * E.z * E.z / 14 + .45, 0, E.z + J.bob), g = clamp01(.6 + glow * .4) * (J.husk ? 1 - J.wither * 1.5 : 1), gap = E.gap * PU * (.4 + .6 * J.fv), ga = ctx.globalAlpha, r = E.r * PU;
  // the heavy brow: a dark ridge over each eye, lower at the middle (it glowers); the mouth: a jagged split in the burl, its middle high
  ctx.fillStyle = P[5]; for (let s = -1; s <= 1; s += 2) { ctx.beginPath(); ctx.moveTo(c.x + s * gap * .15, c.y - r * .2); ctx.lineTo(c.x + s * gap * 2.1, c.y - r * 2.4); ctx.lineTo(c.x + s * gap * 2.2, c.y - r * 1.2); ctx.lineTo(c.x + s * gap * .5, c.y + r * .9); ctx.closePath(); ctx.fill(); }
  const open = Number(e.etEat) || 0; ctx.strokeStyle = A.ink; ctx.lineWidth = Math.max(1, .06 * PU); ctx.beginPath(); ctx.moveTo(c.x - gap * 1.7, c.y + .34 * PU); ctx.lineTo(c.x - gap * .8, c.y + .27 * PU); ctx.lineTo(c.x - gap * .2, c.y + .31 * PU); ctx.lineTo(c.x + gap * .4, c.y + .25 * PU - open * .06 * PU); ctx.lineTo(c.x + gap * 1.1, c.y + .3 * PU); ctx.lineTo(c.x + gap * 1.7, c.y + .35 * PU); ctx.stroke();
  if (open > .05) { ctx.fillStyle = A.sapDeep; ctx.globalAlpha = ga * open; ctx.beginPath(); ctx.ellipse(c.x, c.y + .3 * PU, gap * 1.1, .07 * PU * open, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = ga; }
  if (g <= 0) return;
  for (let s = -1; s <= 1; s += 2) { const x = c.x + s * gap, y = c.y, tilt = s * .35;
    ctx.fillStyle = A.sap; ctx.globalAlpha = ga * g * .3 * clamp01(J.fv * 1.3); ctx.beginPath(); ctx.ellipse(x, y, r * 2.2, r * 1.3, tilt, 0, TAU); ctx.fill();
    ctx.globalAlpha = ga * g * clamp01(J.fv * 1.3); ctx.beginPath(); ctx.ellipse(x, y, r * 1.25, r * .5, tilt, 0, TAU); ctx.fill();
    ctx.fillStyle = A.sapHot; ctx.beginPath(); ctx.ellipse(x - s * r * .2, y - r * .08, r * .5, r * .22, tilt, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = ga;
}
// The key's rim: a lit line on the trunk's left edge only (the edge facing the light), and the sap's warm rim low on the right.
function rims(ctx) {
  const top = NZ - 1; ctx.strokeStyle = J.husk ? A.husk[0] : L.keyRim; ctx.lineWidth = Math.max(1, .04 * PU); ctx.globalAlpha *= .9; ctx.beginPath();
  for (let i = L.split + 1; i <= top - 1; i++) { const x = LX[i] + .04 * PU, y = LY[i]; if (i === L.split + 1) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke(); ctx.globalAlpha /= .9;
}
// The swarm: seed-husk locusts wheeling round its body (fixed seeds; none move under reduced motion).
function swarm(ctx, e, front, k) {
  if (!(k > .01)) return; const n = U.swarm.motes, R = U.swarm.r, ga = ctx.globalAlpha;
  for (let i = 0; i < n; i++) { const sp = .6 + (i % 5) * .22, a = i * 2.399 + (J.quiet ? 0 : J.t * sp * (i % 2 ? 1 : -1)), rr = (1 + (i * 7 % 11) / 11 * (R - 1.2)) * k, z = .6 + (i * 5 % 13) / 13 * 3.6 + (J.quiet ? 0 : Math.sin(J.t * 3 + i) * .2);
    const wx = Math.cos(a) * rr, wy = Math.sin(a) * rr; if ((wy > 0) !== front) continue; const x = (B.x + .5 + wx) * S_ + OX, y = (B.y + .5) * S_ + OY + (wy * L.tilt - z) * PU;
    ctx.globalAlpha = ga * k; ctx.fillStyle = A.locustDark; ctx.beginPath(); ctx.ellipse(x, y, .16 * PU, .07 * PU, a + Math.PI / 2, 0, TAU); ctx.fill();
    ctx.fillStyle = A.locust; ctx.globalAlpha = ga * k * .8; ctx.beginPath(); ctx.ellipse(x - .03 * PU, y - .04 * PU, .13 * PU, .04 * PU, a + Math.PI / 2 + .5, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = ga;
}

// ---------------------------------------------------------------- the body
// Draw the figure at body point (x, y) facing `yaw`: `husk` the withered decoy (wither 0..1), else the living beast from its pose.
function figure(ctx, e, x, y, yaw, husk, wither, portrait) {
  const quiet = J.quiet, t = J.t; B.x = x; B.y = y; B.cf = Math.cos(yaw); B.sf = Math.sin(yaw); B.k = V.scale * (portrait ? .5 : 1); PU = S_ * B.k;
  J.husk = husk; J.wither = husk ? wither : 0; P = husk ? PAL.husk : PAL.bark;
  const walk = husk ? 0 : clamp01(Number(e.etWalk) || 0); J.walk = walk; J.gait = (Number(e.etGait) || 0) * Math.PI;
  J.bob = quiet || husk ? 0 : walk * Math.abs(Math.sin(J.gait)) * .07; J.lean = husk ? .25 : .35 + walk * .15 + clamp01(Number(e.etReach) || 0) * .35 + (Number(e.etEat) || 0) * .4; J.sway = quiet || husk ? 0 : Math.sin(t * .7) * .04 + walk * Math.sin(J.gait) * .05;
  J.fv = clamp01((B.sf + .45) / .9); J.back = B.sf < -.45;
  B.sink = husk ? wither * .6 : clamp01(Number(e.etSink) || 0) * 1.2; B.rise = husk ? 1 : Math.max(.02, clamp01(Number(e.etRise ?? 1)));
  const glow = husk ? 0 : clamp01(Number(e.etGlow) || 0), arm = husk ? 0 : clamp01(Number(e.etArm) || 0), reach = husk ? 0 : clamp01(Number(e.etReach) || 0), lash = clamp01(Number(e.etLash) || 0), sw = husk ? 0 : clamp01(Number(e.etSwarm) || 0);
  trunkPose(); const near = B.cf >= 0 ? 1 : -1, far = -near, ga = ctx.globalAlpha;
  // the shadow on the ground
  { const g = ground(x, y); ctx.fillStyle = "rgba(6,4,10,.34)"; ctx.globalAlpha = ga * (husk ? 1 - wither * .8 : B.rise); ctx.beginPath(); ctx.ellipse(g.x, g.y + .05 * S_, 1.6 * PU, .62 * PU, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = ga; }
  if (husk && wither > .6) ctx.globalAlpha = ga * clamp01(1 - (wither - .6) / .4); // crumbling away at the end
  swarm(ctx, e, false, sw);
  crown(ctx, e, false);
  // behind the trunk: the far arm (or the whip when it is the far one)
  const whipSide = 1, whipFar = whipSide === far;
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  if (whipFar && arm > .05) { whipPath(ctx, e, arm, lash, true); whipPath(ctx, e, arm, lash, false); }
  else { armShape(ctx, far, far === -1 ? reach : 0, true, false); armShape(ctx, far, far === -1 ? reach : 0, false, false); }
  // the one silhouette: legs, trunk and head inked together, then filled
  const o = L.outline * PU * 2; ctx.strokeStyle = A.ink; ctx.lineWidth = o;
  legPath(ctx, far); ctx.stroke(); legPath(ctx, near); ctx.stroke(); trunkPath(ctx); ctx.stroke(); headPath(ctx); ctx.stroke();
  toes(ctx, far, A.ink, .16 + L.outline * 2); toes(ctx, near, A.ink, .16 + L.outline * 2); toes(ctx, far, P[4], .16); toes(ctx, near, P[3], .16);
  ctx.fillStyle = P[4]; legPath(ctx, far); ctx.fill(); ctx.fillStyle = P[3]; legPath(ctx, near); ctx.fill();
  ctx.save(); legPath(ctx, near); ctx.clip(); ctx.fillStyle = P[2]; const f = footOf(near); ctx.fillRect(f.x - 2 * PU, CY[0] - 3 * PU, 2 * PU, 3.2 * PU); ctx.restore();
  ctx.fillStyle = P[3]; trunkPath(ctx); ctx.fill(); headPath(ctx); ctx.fill();
  ctx.save(); trunkPath(ctx); ctx.clip(); trunkShade(ctx, e); if (!J.back) heartwood(ctx, e, glow); ctx.restore();
  ctx.save(); headPath(ctx); ctx.clip(); { const c = at(J.lean * L.headZ * L.headZ / 14 + .12, 0, L.headZ + J.bob); ctx.fillStyle = P[2]; ctx.beginPath(); ctx.ellipse(c.x - .12 * PU, c.y - .1 * PU, .34 * PU, .3 * PU, 0, 0, TAU); ctx.fill(); ctx.fillStyle = P[4]; ctx.beginPath(); ctx.ellipse(c.x + .3 * PU, c.y + .12 * PU, .3 * PU, .36 * PU, 0, 0, TAU); ctx.fill(); }
  if (!J.back) face(ctx, e, glow); ctx.restore();
  rims(ctx);
  // in front: the near arm (or the whip), the crown's near half, the near locusts
  if (!whipFar && arm > .05) { whipPath(ctx, e, arm, lash, true); whipPath(ctx, e, arm, lash, false); }
  else { armShape(ctx, near, near === -1 ? reach : 0, true, true); armShape(ctx, near, near === -1 ? reach : 0, false, true); }
  crown(ctx, e, true);
  swarm(ctx, e, true, sw);
  // a blow landing on it: the bark flashes pale
  if (!husk && (Number(e.hitFlash) || 0) > 0) { ctx.globalAlpha = ga * .35; ctx.fillStyle = "#f3e6d0"; trunkPath(ctx); ctx.fill(); }
  ctx.globalAlpha = ga;
}
// The husk it leaves behind on Root Passage, and the beast itself (none while it is below the ground).
export function drawElderthorn(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isElderthorn(e)) return false;
  const quiet = !!(pres?.reduceMotion || pres?.safeMode), portrait = !("etWalk" in e); J.quiet = quiet || portrait; J.t = J.quiet ? 0 : now / 1000;
  S_ = s; OX = ox; OY = oy; J.season = e.etSeason || ""; J.seasonK = Number(e.etSeasonK) || 0;
  ctx.save();
  const H = e.etFx?.husk; if (H?.on && !e.dead) figure(ctx, e, H.x, H.y, H.yaw, true, clamp01(H.t / U.passage.husk), false);
  if (!e.etUnder) { const yaw = Number.isFinite(e.etYaw) ? e.etYaw : portrait ? Math.PI * .4 : (e.facingX < 0 ? Math.PI * .75 : Math.PI * .25);
    const dead = !!e.dead, dk = dead ? clamp01((Number(e.deathSettle) || 0) / 3) : 0;
    figure(ctx, e, Number(e.x) || 0, Number(e.y) || 0, yaw, dead, dk, portrait);
    if (!dead && (Number(e.etRise ?? 1)) < 1) soilBurst(ctx, e.x, e.y, clamp01(Number(e.etRise)), quiet); }
  ctx.restore(); return true;
}
function soilBurst(ctx, x, y, k, quiet) {
  const g = ground(x, y), gx = g.x, gy = g.y; ctx.fillStyle = A.soil;
  for (let i = 0; i < 10; i++) { const a = i * TAU / 10 + .3, d = (.6 + k * 1.1) * S_, hgt = Math.sin(Math.PI * clamp01(k * 1.3 - i * .02)) * .9 * S_; ctx.globalAlpha = 1 - k * .6; ctx.beginPath(); ctx.arc(gx + Math.cos(a) * d, gy + Math.sin(a) * d * .4 - hgt, (.08 + (i % 3) * .03) * S_, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- the ground
function rootStroke(ctx, pts, n, w, col, lit, k = 1) { if (n < 2) return; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.strokeStyle = A.ink; ctx.lineWidth = Math.max(2, (w + L.outline * 2) * S_); ctx.beginPath(); for (let i = 0; i < n; i++) { const g = ground(pts[i * 2], pts[i * 2 + 1]); if (i) ctx.lineTo(g.x, g.y - .12 * S_ * k); else ctx.moveTo(g.x, g.y - .12 * S_ * k); } ctx.stroke();
  ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, w * S_); ctx.stroke();
  ctx.strokeStyle = lit; ctx.lineWidth = Math.max(1, w * .3 * S_); ctx.beginPath(); for (let i = 0; i < n; i++) { const g = ground(pts[i * 2], pts[i * 2 + 1]); if (i) ctx.lineTo(g.x - .04 * S_, g.y - .2 * S_ * k); else ctx.moveTo(g.x - .04 * S_, g.y - .2 * S_ * k); } ctx.stroke(); }
function thorns(ctx, pts, n, k) { ctx.strokeStyle = A.bark[4]; ctx.lineWidth = Math.max(1, .05 * S_); for (let i = 1; i < n; i += 2) { const g = ground(pts[i * 2], pts[i * 2 + 1]), gx = g.x, gy = g.y - .15 * S_ * k, s = i % 4 < 2 ? 1 : -1; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(gx + s * .14 * S_, gy - .22 * S_ * k); ctx.stroke(); } }
// A small tree standing on the ground (the grove's, spring's): trunk and a leaf mass, grown `k` of the way; `fruit` a glowing fruit on it.
function sapling(ctx, x, y, k, leafCol, fruit, now, quiet, hot = 0) {
  const g = ground(x, y), gx = g.x, gy = g.y, h = (.6 + 1.5 * k) * S_, w = .12 * S_ * (.5 + k * .5);
  ctx.fillStyle = "rgba(6,4,10,.3)"; ctx.beginPath(); ctx.ellipse(gx, gy, .6 * S_ * k + 2, .22 * S_ * k + 1, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = A.ink; ctx.lineWidth = w * 2 + 3; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx + .12 * S_, gy - h * .5, gx, gy - h); ctx.stroke();
  ctx.strokeStyle = A.bark[3]; ctx.lineWidth = w * 2; ctx.stroke(); ctx.strokeStyle = A.bark[1]; ctx.lineWidth = Math.max(1, w * .6); ctx.beginPath(); ctx.moveTo(gx - w * .4, gy); ctx.quadraticCurveTo(gx + .1 * S_, gy - h * .5, gx - w * .3, gy - h); ctx.stroke();
  const r = (.28 + .42 * k) * S_, cx = gx, cy = gy - h - r * .3; ctx.fillStyle = A.ink; ctx.beginPath(); ctx.arc(cx, cy, r + 2, 0, TAU); ctx.fill(); ctx.fillStyle = A.leaf[2]; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
  ctx.fillStyle = leafCol; ctx.beginPath(); ctx.arc(cx - r * .2, cy - r * .22, r * .72, 0, TAU); ctx.fill(); ctx.fillStyle = A.leaf[1]; ctx.globalAlpha *= .6; ctx.beginPath(); ctx.arc(cx - r * .4, cy - r * .42, r * .38, 0, TAU); ctx.fill(); ctx.globalAlpha /= .6;
  if (hot > 0) { ctx.fillStyle = A.sap; ctx.globalAlpha *= hot * .55; ctx.beginPath(); ctx.arc(cx, cy, r * 1.05, 0, TAU); ctx.fill(); ctx.globalAlpha /= Math.max(.001, hot * .55); }
  if (fruit) { const p = quiet ? 1 : .85 + Math.sin(now / 240) * .15, fx = cx + r * .35, fy = cy + r * .3; ctx.fillStyle = A.fruit; ctx.globalAlpha *= .35; ctx.beginPath(); ctx.arc(fx, fy, .3 * S_ * p, 0, TAU); ctx.fill(); ctx.globalAlpha /= .35;
    ctx.fillStyle = A.ink; ctx.beginPath(); ctx.arc(fx, fy, .16 * S_ + 1.5, 0, TAU); ctx.fill(); ctx.fillStyle = A.fruit; ctx.beginPath(); ctx.arc(fx, fy, .16 * S_, 0, TAU); ctx.fill(); ctx.fillStyle = A.fruitCore; ctx.beginPath(); ctx.arc(fx - .05 * S_, fy - .05 * S_, .06 * S_, 0, TAU); ctx.fill(); }
}
function fruitBall(ctx, x, y, z, r) { const g = ground(x, y), gx = g.x, gy = g.y - z * S_; ctx.fillStyle = A.ink; ctx.beginPath(); ctx.arc(gx, gy, r * S_ + 1.5, 0, TAU); ctx.fill(); ctx.fillStyle = A.fruit; ctx.beginPath(); ctx.arc(gx, gy, r * S_, 0, TAU); ctx.fill(); ctx.fillStyle = A.fruitCore; ctx.beginPath(); ctx.arc(gx - r * .3 * S_, gy - r * .3 * S_, r * .35 * S_, 0, TAU); ctx.fill(); }
// The season over the whole section (its tint and its weather), under the actors: `k` its strength.
function seasonField(ctx, id, k, t, quiet, w, h) {
  if (!id || !(k > .01)) return; const S = A.seasons[id], ga = ctx.globalAlpha; ctx.globalAlpha = ga * k; ctx.fillStyle = S.tint; ctx.fillRect(0, 0, w * S_, h * S_);
  if (id === "winter") { ctx.fillStyle = "#f2f7ff"; for (let i = 0; i < 60; i++) { const x = ((i * 53.7) % w) + (quiet ? 0 : Math.sin(t * .8 + i) * .4), y = (((i * 31.3) % h) + (quiet ? 0 : t * (.6 + (i % 4) * .15))) % h; ctx.globalAlpha = ga * k * (.5 + (i % 3) * .15); ctx.beginPath(); ctx.arc(x * S_, y * S_, (.04 + (i % 3) * .02) * S_, 0, TAU); ctx.fill(); } }
  else if (id === "summer") { ctx.strokeStyle = S.haze; ctx.lineWidth = Math.max(1, .08 * S_); for (let i = 0; i < 14; i++) { const y = ((i * 2.3) % h) * S_, ph = quiet ? i : t * 1.5 + i; ctx.globalAlpha = ga * k; ctx.beginPath(); for (let x = 0; x <= w; x += 2) ctx.lineTo(x * S_, y + Math.sin(x * .6 + ph) * .15 * S_); ctx.stroke(); } }
  else if (id === "autumn") { for (let i = 0; i < ELDER_SEASONS.autumn.leaves; i++) { const x = (((i * 41.9) % w) + (quiet ? 0 : t * (1.2 + (i % 3) * .3))) % w, y = (((i * 17.7) % h) + (quiet ? 0 : t * (.5 + (i % 5) * .1))) % h, a = quiet ? i : t * 3 + i;
      ctx.globalAlpha = ga * k * .9; ctx.fillStyle = i % 2 ? S.leaf : S.leaf2; ctx.beginPath(); ctx.ellipse(x * S_, y * S_, .1 * S_, .045 * S_, a, 0, TAU); ctx.fill(); } }
  else if (id === "spring") { ctx.fillStyle = S.bloom; for (let i = 0; i < 36; i++) { const x = (((i * 37.1) % w) + (quiet ? 0 : Math.sin(t * .5 + i) * .6)) % w, y = (((i * 23.9) % h) + (quiet ? 0 : t * .3)) % h; ctx.globalAlpha = ga * k * .7; ctx.beginPath(); ctx.ellipse(x * S_, y * S_, .06 * S_, .035 * S_, i, 0, TAU); ctx.fill(); } }
  ctx.globalAlpha = ga;
}
export function drawElderthornGround(ctx, e, s, now, opts = null) {
  const Fx = e?.etFx; if (!Fx || e.dead) return false;
  const quiet = !!opts?.quiet, t = quiet ? 0 : now / 1000, W = opts?.width || 32, H = opts?.height || 32; S_ = s; OX = 0; OY = 0; ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  const Sn = Fx.season; seasonField(ctx, Sn.on ? Sn.id : "", Sn.on ? Math.min(1, Sn.left / 1.2, (U.season.time - Sn.left) / 1.2 + .15) : 0, t, quiet, W, H);
  // winter's frost on the ground
  for (const q of Fx.frost) { if (!q.on) continue; const g = ground(q.x, q.y), k = clamp01(q.t / .8); ctx.fillStyle = A.seasons.winter.frost; ctx.globalAlpha = k; ctx.beginPath(); ctx.ellipse(g.x, g.y, q.r * S_, q.r * S_ * .62, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = "#ffffff"; ctx.lineWidth = Math.max(1, .03 * s); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .2; ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.lineTo(g.x + Math.cos(a) * q.r * .8 * s, g.y + Math.sin(a) * q.r * .5 * s); ctx.stroke(); } ctx.globalAlpha = 1; }
  drawBeastTells(ctx, Fx.marks, "elderthorn", s, now, quiet); // every warning before a blow (beast-tells.ts, the one drawing path)
  // the underground passage: a ripple of soil where it travels (it is not drawn)
  if (e.etUnder) { const g = ground(e.x, e.y); ctx.strokeStyle = A.soilLit; ctx.lineWidth = Math.max(1, .06 * s); for (let i = 0; i < 3; i++) { ctx.globalAlpha = .6 - i * .15; ctx.beginPath(); ctx.ellipse(g.x, g.y, (.6 + i * .45 + (quiet ? 0 : (t * 2) % .45)) * s, (.25 + i * .18) * s, 0, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; }
  // the husk's roots, gripping where it stood
  if (Fx.husk.on) { const g = ground(Fx.husk.x, Fx.husk.y), k = clamp01(1 - Fx.husk.t / U.passage.husk); ctx.strokeStyle = A.husk[2]; ctx.lineWidth = Math.max(1, .1 * s); ctx.globalAlpha = k; for (let i = 0; i < 7; i++) { const a = i * TAU / 7; ctx.beginPath(); ctx.moveTo(g.x, g.y); ctx.lineTo(g.x + Math.cos(a) * 1.2 * s, g.y + Math.sin(a) * .5 * s); ctx.stroke(); } ctx.globalAlpha = 1; }
  // Bramble Rush: the lanes erupting out to the front
  const R = Fx.rush; if (R.on) { const B_ = U.bramble, fade = clamp01(1 - (R.t - (B_.len - B_.from) / B_.speed) / B_.stay);
    for (let l = 0; l < B_.lanes; l++) { const c = Math.cos(R.a[l]), sn = Math.sin(R.a[l]); for (let u = B_.from; u <= R.front; u += .55) { const x = R.x + c * u, y = R.y + sn * u, g = ground(x, y), gx = g.x, gy = g.y, hgt = (.35 + ((u * 7.3) % 1) * .35) * s * (R.front - u < 1 ? (R.front - u) : 1) * fade;
        ctx.globalAlpha = fade; ctx.strokeStyle = A.ink; ctx.lineWidth = Math.max(2, .16 * s); ctx.beginPath(); ctx.moveTo(gx - .12 * s, gy); ctx.lineTo(gx + ((u * 13) % 1 - .5) * .2 * s, gy - hgt); ctx.lineTo(gx + .12 * s, gy); ctx.stroke(); ctx.strokeStyle = A.bark[2]; ctx.lineWidth = Math.max(1, .09 * s); ctx.stroke();
        ctx.fillStyle = A.soil; ctx.beginPath(); ctx.ellipse(gx, gy, .2 * s, .07 * s, 0, 0, TAU); ctx.fill(); } } ctx.globalAlpha = 1; }
  // the tangles: growing after her, standing (a wall), glowing to a blast, withering
  for (const q of Fx.tangles) { if (!q.on) continue; const k = q.state === 2 ? 1 - q.wither : 1; ctx.globalAlpha = k;
    rootStroke(ctx, q.pts, q.n, U.tangle.thick * 1.3, q.state === 2 ? A.husk[2] : A.bark[3], q.state === 2 ? A.husk[0] : A.bark[1]); thorns(ctx, q.pts, q.n, 1);
    if (q.det) { ctx.strokeStyle = A.sap; ctx.globalAlpha = .4 + (quiet ? .2 : Math.sin(now / 90) * .2); ctx.lineWidth = Math.max(1, .09 * s); ctx.beginPath(); for (let i = 0; i < q.n; i++) { const g = ground(q.pts[i * 2], q.pts[i * 2 + 1]); if (i) ctx.lineTo(g.x, g.y - .14 * s); else ctx.moveTo(g.x, g.y - .14 * s); } ctx.stroke(); ctx.globalAlpha = k; }
    if (q.state === 0) { const g = ground(q.hx, q.hy); ctx.fillStyle = A.soil; ctx.beginPath(); ctx.ellipse(g.x, g.y, .3 * s, .12 * s, 0, 0, TAU); ctx.fill(); ctx.fillStyle = A.bark[1]; ctx.beginPath(); ctx.arc(g.x, g.y - .12 * s, .12 * s, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1; }
  // the cage: a ring of root-posts rising, arched over; shut, a wall; withering
  const c = Fx.cage; if (c.on) { const C = U.cage, n = C.posts, rise = c.state === 0 ? clamp01(1 - c.left / C.close) : 1, k = c.state === 2 ? 1 - c.wither : 1, Rr = (C.r0 + C.r) / 2;
    for (let i = 0; i < n; i++) { const a = i * TAU / n, x = c.x + Math.cos(a) * Rr, y = c.y + Math.sin(a) * Rr, g = ground(x, y), gx = g.x, gy = g.y, hgt = (.5 + 1.3 * rise) * s, lean = -Math.cos(a) * .35 * s * rise;
      ctx.globalAlpha = k; ctx.strokeStyle = A.ink; ctx.lineWidth = Math.max(2, .26 * s); ctx.beginPath(); ctx.moveTo(gx, gy); ctx.quadraticCurveTo(gx, gy - hgt * .6, gx + lean, gy - hgt); ctx.stroke();
      ctx.strokeStyle = c.state === 2 ? A.husk[1] : A.bark[3]; ctx.lineWidth = Math.max(1.5, .18 * s); ctx.stroke(); ctx.strokeStyle = c.state === 2 ? A.husk[0] : A.bark[1]; ctx.lineWidth = Math.max(1, .05 * s); ctx.beginPath(); ctx.moveTo(gx - .05 * s, gy); ctx.quadraticCurveTo(gx - .05 * s, gy - hgt * .6, gx + lean - .04 * s, gy - hgt); ctx.stroke();
      if (c.det) { ctx.fillStyle = A.sap; ctx.globalAlpha = .45; ctx.beginPath(); ctx.arc(gx, gy - hgt * .5, .12 * s, 0, TAU); ctx.fill(); } }
    if (c.tleft > 0) for (const q of c.td) { if (!q.on) continue; } ctx.globalAlpha = 1; }
  // the grove: saplings rising into trees; then a burst (or the fruit thrown)
  for (const q of Fx.trees) { if (!q.on) continue; const Gv = U.grove, k = clamp01(q.t / Gv.grow), hot = q.fruit ? 0 : clamp01((q.t - Gv.grow) / Gv.fuse); ctx.globalAlpha = q.burst ? clamp01(1 - q.fade / (q.fruit ? 1.6 : .4)) : 1;
    sapling(ctx, q.x, q.y, k, q.fruit ? A.leaf[1] : A.leaf[0], q.fruit && !q.burst, now, quiet, hot * hot); ctx.globalAlpha = 1; }
  for (const f of Fx.fruit) { if (!f.on || !f.fly) continue; const k = clamp01(f.t / U.grove.flight), x = lerp(f.x0, f.x1, k), y = lerp(f.y0, f.y1, k), z = 2 + Math.sin(Math.PI * k) * 1.6 - k * 2; fruitBall(ctx, x, y, z, .14); }
  for (const q of Fx.seeds) { if (!q.on) continue; const g = ground(q.x, q.y); ctx.fillStyle = A.ember; ctx.globalAlpha = .35; ctx.beginPath(); ctx.arc(g.x, g.y - .2 * s, .2 * s, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; ctx.fillStyle = A.ink; ctx.beginPath(); ctx.ellipse(g.x, g.y - .2 * s, .12 * s, .09 * s, q.a, 0, TAU); ctx.fill(); ctx.fillStyle = A.fungus; ctx.beginPath(); ctx.ellipse(g.x, g.y - .2 * s, .09 * s, .06 * s, q.a, 0, TAU); ctx.fill(); ctx.fillStyle = A.sapHot; ctx.beginPath(); ctx.arc(g.x - .02 * s, g.y - .22 * s, .025 * s, 0, TAU); ctx.fill(); }
  // spring's trees and their glowing fruit
  for (const q of Fx.bloom) { if (!q.on || !q.up) continue; const k = clamp01(q.t / .6 - ELDER_SEASONS.spring.lead / .6 + 1); ctx.globalAlpha = q.fade > 0 ? clamp01(1 - q.fade / 1.2) : 1; sapling(ctx, q.x, q.y, Math.max(.3, k), A.seasons.spring.leaf, q.fruit, now, quiet); ctx.globalAlpha = 1; }
  // the bursts: soil and splinters, sap flashes
  for (const q of Fx.bursts) { if (!q.on) continue; const k = clamp01(q.t / q.total), g = ground(q.x, q.y), gx = g.x, gy = g.y; ctx.globalAlpha = 1 - k;
    ctx.fillStyle = q.kind === 6 ? A.fruit : q.kind === 3 || q.kind === 4 || q.kind === 5 ? A.sap : A.soilLit; ctx.beginPath(); ctx.ellipse(gx, gy, q.r * s * (.5 + k * .6), q.r * s * .4 * (.5 + k * .6), 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.bark[2]; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + q.r, d = q.r * s * (.3 + k); ctx.beginPath(); ctx.arc(gx + Math.cos(a) * d, gy + Math.sin(a) * d * .4 - Math.sin(Math.PI * k) * .5 * s, .06 * s, 0, TAU); ctx.fill(); } }
  ctx.globalAlpha = 1; ctx.restore(); return true;
}
