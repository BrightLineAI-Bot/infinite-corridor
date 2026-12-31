// The Rendhorn in the Standard View (Close View shows this drawing on its card, as the Watcher's Swordsman's): the capture scene's brute
// (capture-scene-art-3.ts questParts) as a creature. A posed figure in its own space (f forward, r right, z up, in tiles), turned to its
// facing and projected as every walking beast is (height lifted up the screen at REND_VIEW.lift of a tile per tile up), drawn back to front
// as solid, shaded volumes: so a turn or its whirling spiral shows the figure from the front, the three-quarter, the side and the back in
// turn, never a flat card flipped. From its pose contract only (rendhorn-moves.ts; never timing).
//
// The body: one silhouette for the trunk (the great hump of shoulder over a bare, muscled chest, the waist and the haunches: one inked outline
// round overlapping masses, shaded by one ramp), goat legs rooted in it (a heavy furred thigh, the knee forward, the hock back, a lean cannon,
// a cloven hoof), long arms with huge forearms and fists, a low skull between the shoulders under great horns that sweep out and forward,
// ember eyes, bat wings (folded down its back, or spread), a short tufted tail; dark fur everywhere but the chest and forearms; a rim of the
// lava's light on the edges that face it. In its right fist the greatsword: a slab of black iron taller than it is, its edge chipped, its
// grip wrapped. The air rent and the blood-flame on its fist are drawn with it; the ground (drawRendhornGround) carries its tells, the lava,
// the orbs, the wave, the rent under her and the hand out of it, and the bursts.
//
// Drawing only; nothing here feeds back into the game. Colours are REND_ART's (alpha by globalAlpha); the pose's joints are one preallocated
// table written each draw and the draw order one preallocated list sorted in place; nothing is allocated per frame. Reduced motion or safe
// mode (`quiet`): nothing moves with the clock (no flap, no flicker), the figure holds its pose.
import { drawBeastTells } from "./beast-tells.ts";
import { REND, REND_VIEW, REND_ART, isRendhorn } from "./rendhorn.ts";

const TAU = Math.PI * 2, U = REND, V = REND_VIEW, A = REND_ART;
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const lerp = (a, b, k) => a + (b - a) * k;
let S_ = 32, OX = 0, OY = 0; const SX = { x: 0, y: 0 };
function scr(x, y, z) { SX.x = (x + .5) * S_ + OX; SX.y = (y + .6 - z * V.lift) * S_ + OY; return SX; } // its ground point: the tile's centre, .6 down (beast-tells.ts BEAST_TELL_KINDS.rendhorn.oy)
// The body's frame this draw: its place, facing (cf, sf), the scale.
const B = { x: 0, y: 0, cf: 1, sf: 0, k: 1 };
function at(f, r, z) { return scr(B.x + (B.cf * f - B.sf * r) * B.k, B.y + (B.sf * f + B.cf * r) * B.k, z * B.k); }
const depthOf = (f, r) => B.sf * f + B.cf * r; // nearer the viewer (south) is larger

// ---------------------------------------------------------------- its build (presentation only: tiles at the view's scale)
export const REND_LOOK = Object.freeze({
  outline: .045,
  hip: Object.freeze({ f: -.06, r: .23, z: 1.02 }), // a hip joint (r: either side)
  leg: Object.freeze({ thigh: .4, shin: .36, cannon: .3, hoofLen: .14, w: Object.freeze([.42, .27, .21, .13, .1]) }), // bone lengths and the widths down the leg
  shoulder: Object.freeze({ f: .14, r: .5, z: 1.8 }), arm: Object.freeze({ upper: .5, fore: .5, w: Object.freeze([.3, .24, .38, .22]), fist: .17 }),
  head: Object.freeze({ f: .42, z: 1.72, r: .19 }),
  // a horn, root to tip ([f, r, z, half-width]): out from the temple and up, sweeping wide over the shoulder, then forward and down to a point
  horn: Object.freeze([[.02, .12, 1.86, .1], [-.07, .3, 2.03, .086], [-.04, .52, 2.16, .07], [.1, .7, 2.2, .056], [.28, .8, 2.16, .042], [.45, .8, 2.1, .026], [.6, .74, 2.12, .008]]),
  trunk: Object.freeze([ // the masses (f, r, z, half-extents f, r, z): the hump, the chest, the waist, the haunches, the shoulders
    [-.06, 0, 1.88, .3, .4, .2], [.1, 0, 1.58, .27, .36, .26], [.02, 0, 1.26, .2, .25, .17], [-.06, 0, 1.06, .24, .31, .17], [.08, .4, 1.8, .2, .2, .18], [.08, -.4, 1.8, .2, .2, .18]]),
  wing: Object.freeze({ root: Object.freeze([-.18, .2, 1.86]), folded: Object.freeze([[-.36, .46, 2.12], [-.48, .6, 1.6], [-.52, .52, .92], [-.46, .44, 1.0], [-.38, .36, 1.16]]),
    spread: Object.freeze([[-.3, .9, 2.32], [-.4, 1.7, 2.06], [-.55, 1.95, 1.4], [-.62, 1.6, .95], [-.5, 1.1, .82]]), body: Object.freeze([-.22, .24, 1.22]) }),
  tail: Object.freeze([[-.26, 0, 1.0], [-.48, 0, .82], [-.62, 0, .56]]),
  eye: Object.freeze([.5, .085, 1.78]), eyeR: .032,
});
const L = REND_LOOK;

// ---------------------------------------------------------------- the pose: joints in its own space (preallocated, written each draw)
// Each joint is [f, r, z]; the side's are written for its left (-1) and right (+1) as indexed below.
const J = new Float64Array(64 * 3);
const HIP = [0, 1], KNEE = [2, 3], HOCK = [4, 5], FET = [6, 7], TOE = [8, 9], SHO = [10, 11], ELB = [12, 13], WRI = [14, 15], FIST = [16, 17];
const TIP = 18, HAND = 19, HEAD = 20, NECK = 21, WROOT = [22, 23], WEL = [24, 25], WWR = [26, 27], WT0 = [28, 29], WT1 = [30, 31], WT2 = [32, 33], WBOD = [34, 35];
const WPTS = [[WEL[0], WWR[0], WT0[0], WT1[0], WT2[0]], [WEL[1], WWR[1], WT0[1], WT1[1], WT2[1]]], FING = [[WT0[0], WT1[0], WT2[0]], [WT0[1], WT1[1], WT2[1]]]; // fixed index lists (no arrays made in a draw)
function setJ(i, f, r, z) { J[i * 3] = f; J[i * 3 + 1] = r; J[i * 3 + 2] = z; }
const jf = (i) => J[i * 3], jr = (i) => J[i * 3 + 1], jz = (i) => J[i * 3 + 2];
// Two-bone reach: from `a` toward target `t` with bone lengths l1, l2, the middle joint bent toward `bend` (a direction); writes `mid`.
function twoBone(a, tf, tr, tz, l1, l2, bf, br, bz, mid, end) {
  const af = jf(a), ar = jr(a), az = jz(a); let dx = tf - af, dy = tr - ar, dz = tz - az; let d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
  const max = (l1 + l2) * .999; if (d > max) { dx *= max / d; dy *= max / d; dz *= max / d; d = max; }
  const ex = af + dx, ey = ar + dy, ez = az + dz; setJ(end, ex, ey, ez);
  const ux = dx / d, uy = dy / d, uz = dz / d, cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), along = l1 * cosA, up = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  let px = bf - ux * (bf * ux + br * uy + bz * uz), py = br - uy * (bf * ux + br * uy + bz * uz), pz = bz - uz * (bf * ux + br * uy + bz * uz); const pl = Math.sqrt(px * px + py * py + pz * pz) || 1; px /= pl; py /= pl; pz /= pl;
  setJ(mid, af + ux * along + px * up, ar + uy * along + py * up, az + uz * along + pz * up);
}
// The blade: its hand's place and the blade's direction, blended from the pose's keys (rest, a cut's arc, overhead, the chop, the drag).
const SW = { hf: 0, hr: 0, hz: 0, df: 0, dr: 0, dz: 0 };
function blend(hf, hr, hz, df, dr, dz, k) { if (!(k > 0)) return; SW.hf = lerp(SW.hf, hf, k); SW.hr = lerp(SW.hr, hr, k); SW.hz = lerp(SW.hz, hz, k); SW.df = lerp(SW.df, df, k); SW.dr = lerp(SW.dr, dr, k); SW.dz = lerp(SW.dz, dz, k); }
function swordPose(e, crouch, t, quiet) {
  const swing = Number(e.rhSwing) || 0, raise = clamp01(Number(e.rhRaise) || 0), chop = clamp01(Number(e.rhChop) || 0), drag = clamp01(Number(e.rhDrag) || 0), walk = clamp01(Number(e.rhWalk) || 0);
  const sway = quiet ? 0 : Math.sin((Number(e.rhGait) || 0) * Math.PI) * .05 * walk;
  // rest: carried low at its side, the point trailing on the ground behind it
  SW.hf = .16 + sway; SW.hr = .6; SW.hz = .95 - crouch * .2; SW.df = -.62; SW.dr = .22; SW.dz = -.75;
  const cutting = e.rhMove === "rhCleave" || (e.rhMove === "rhRend" && e.rhPhase === "windup" && Math.abs(swing) < 1.2);
  const ph = swing * 1.65, wS = cutting ? 1 : Math.min(1, Math.abs(swing) * 2.2); // a cut: the blade level, swept round an arc from its right (-1) to its left (+1)
  blend(.22 + .34 * Math.cos(ph), .08 - .58 * Math.sin(ph), 1.4 - crouch * .2, Math.cos(ph), -Math.sin(ph), -.06, wS);
  blend(.02, .12, 2.28 - crouch * .3, -.35, .05, .94, raise); // overhead: the blade up and back over its shoulder
  blend(.72, .08, .82 - crouch * .2, .72, .02, -.7, chop); // driven into the ground ahead
  blend(-.02, .72, .78, -.88, .3, -.36, drag); // dragged beside and behind it
  const m = Math.sqrt(SW.df * SW.df + SW.dr * SW.dr + SW.dz * SW.dz) || 1; SW.df /= m; SW.dr /= m; SW.dz /= m;
}
function pose(e, t, quiet) {
  const walk = clamp01(Number(e.rhWalk) || 0), crouch = clamp01(Number(e.rhCrouch) || 0) * .32 + clamp01(Number(e.rhStagger) || 0) * .12, gait = (Number(e.rhGait) || 0) * Math.PI;
  const punch = Number(e.rhPunch) || 0, side = Number(e.rhPunchSide) < 0 ? -1 : 1, hammer = clamp01(Number(e.rhHammer) || 0), reach = clamp01(Number(e.rhReach) || 0), air = Math.max(0, Number(e.rhAir) || 0);
  const breathe = quiet ? 0 : Math.sin(t * 1.7) * .012;
  swordPose(e, crouch, t, quiet);
  // legs: the hip over each hoof; walking, the hooves step (a lifted swing, a planted push); aloft they tuck
  for (let sd = -1; sd <= 1; sd += 2) { const i = sd < 0 ? 0 : 1, ph = gait + (sd < 0 ? 0 : Math.PI), sw = Math.sin(ph) * .3 * walk, lift = Math.max(0, Math.cos(ph)) * .16 * walk, tuck = clamp01(air / .6) * .35;
    setJ(HIP[i], L.hip.f, sd * L.hip.r, L.hip.z - crouch);
    const hf = sw + .02 - tuck * .2, hz = lift + tuck, hr = sd * (L.hip.r + .04);
    // the goat's leg, three bones: the thigh down and forward to the knee, the shin back to the hock, the cannon down to the fetlock
    setJ(TOE[i], hf + .1, hr, hz); setJ(FET[i], hf - .02, hr, hz + .07);
    twoBone(HIP[i], jf(FET[i]) - .12, hr, jz(FET[i]) + L.leg.cannon * .92, L.leg.thigh, L.leg.shin, 1, 0, 0, KNEE[i], HOCK[i]); }
  // the trunk leans with a crouch; arms from the shoulders
  for (let sd = -1; sd <= 1; sd += 2) { const i = sd < 0 ? 0 : 1; setJ(SHO[i], L.shoulder.f + crouch * .25, sd * L.shoulder.r, L.shoulder.z - crouch + breathe); }
  setJ(NECK, .22 + crouch * .3, 0, 1.86 - crouch); setJ(HEAD, L.head.f + crouch * .35, 0, L.head.z - crouch * 1.05 + breathe);
  for (let sd = -1; sd <= 1; sd += 2) { const i = sd < 0 ? 0 : 1, swordArm = sd > 0, gs = quiet ? 0 : Math.sin(gait + (sd < 0 ? Math.PI : 0)) * .1 * walk;
    // the target for this fist: the sword hand follows the blade's grip; the free hand hangs, punches, reaches into the rent, hammers
    let tf, tr, tz;
    if (swordArm) { tf = SW.hf; tr = SW.hr; tz = SW.hz; }
    else { tf = .2 + gs; tr = -.66; tz = .98 - crouch * .6; }
    const pk = side === sd ? punch : 0;
    if (pk > 0) { tf = lerp(tf, .98, pk); tr = lerp(tr, sd * .16, pk); tz = lerp(tz, 1.45 - crouch * .4, pk); }
    else if (pk < 0) { tf = lerp(tf, -.28, -pk); tr = lerp(tr, sd * .66, -pk); tz = lerp(tz, 1.6 - crouch * .4, -pk); }
    if (!swordArm && reach > 0) { tf = lerp(tf, 1.02, reach); tr = lerp(tr, -.12, reach); tz = lerp(tz, 1.5 - crouch * .4, reach); }
    if (hammer > 0) { const up = Math.min(1, hammer / .6), down = Math.max(0, (hammer - .6) / .4); const uf = .12, ur = sd * .14, uz = 2.35 - crouch * .4, df = .62, dr = sd * .2, dz = .26;
      tf = lerp(lerp(tf, uf, up), df, down); tr = lerp(lerp(tr, ur, up), dr, down); tz = lerp(lerp(tz, uz, up), dz, down); }
    twoBone(SHO[i], tf, tr, tz, L.arm.upper, L.arm.fore, -.5, sd * .8, -.2, ELB[i], WRI[i]);
    const ux = jf(WRI[i]) - jf(ELB[i]), uy = jr(WRI[i]) - jr(ELB[i]), uz = jz(WRI[i]) - jz(ELB[i]), m = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
    setJ(FIST[i], jf(WRI[i]) + ux / m * L.arm.fist * .8, jr(WRI[i]) + uy / m * L.arm.fist * .8, jz(WRI[i]) + uz / m * L.arm.fist * .8); }
  // the sword hangs from the right fist along the blade's direction (if the hand fell short of its grip, the blade follows the hand)
  const fi = FIST[1]; setJ(HAND, jf(fi), jr(fi), jz(fi)); setJ(TIP, jf(fi) + SW.df * V.sword, jr(fi) + SW.dr * V.sword, Math.max(-.02, jz(fi) + SW.dz * V.sword));
  // wings: folded down its back, or spread; aloft they beat
  const wings = clamp01(Number(e.rhWings) || 0), beat = !quiet && (air > .15 || wings > .6) ? Math.sin(t * (air > .15 ? 11 : 3)) * (air > .15 ? .32 : .06) : 0;
  for (let sd = -1; sd <= 1; sd += 2) { const i = sd < 0 ? 0 : 1, W = L.wing, s = wings, lift = beat * s;
    setJ(WROOT[i], W.root[0] + crouch * .2, sd * W.root[1], W.root[2] - crouch);
    const pts = WPTS[i];
    for (let k = 0; k < 5; k++) { const a = W.folded[k], b = W.spread[k]; setJ(pts[k], lerp(a[0], b[0], s) + crouch * .2, sd * lerp(a[1], b[1], s), lerp(a[2], b[2], s) - crouch + lift * (k + 1) * .25); }
    setJ(WBOD[i], W.body[0], sd * W.body[1], W.body[2] - crouch); }
}

// ---------------------------------------------------------------- drawing helpers (screen paths of body points)
const Q0 = { x: 0, y: 0 }, Q1 = { x: 0, y: 0 };
function capsule(ctx, x0, y0, h0, x1, y1, h1) {
  const dx = x1 - x0, dy = y1 - y0, d = hyp(dx, dy) || 1e-6, nx = -dy / d, ny = dx / d, a = Math.atan2(dy, dx);
  // clockwise on the screen, as the ellipses are (overlapping parts of one path then never cancel under the nonzero rule)
  ctx.moveTo(x0 - nx * h0, y0 - ny * h0); ctx.lineTo(x1 - nx * h1, y1 - ny * h1); ctx.arc(x1, y1, h1, a - Math.PI / 2, a + Math.PI / 2, false); ctx.lineTo(x0 + nx * h0, y0 + ny * h0); ctx.arc(x0, y0, h0, a + Math.PI / 2, a + Math.PI * 1.5, false); ctx.closePath();
}
function seg(ctx, i0, i1, w0, w1) { const a = at(jf(i0), jr(i0), jz(i0)); Q0.x = a.x; Q0.y = a.y; const b = at(jf(i1), jr(i1), jz(i1)); capsule(ctx, Q0.x, Q0.y, w0 * S_ * B.k / 2, b.x, b.y, w1 * S_ * B.k / 2); }
// A body-frame ellipsoid's screen ellipse (its half-extents along f, r and z), added to the current path.
function blob(ctx, f, r, z, ef, er, ez) { const c = at(f, r, z), hx = Math.sqrt((ef * B.cf) ** 2 + (er * B.sf) ** 2) * S_ * B.k, hy = Math.sqrt((ef * B.sf) ** 2 + (er * B.cf) ** 2 + (ez * V.lift) ** 2) * S_ * B.k; ctx.moveTo(c.x + hx, c.y); ctx.ellipse(c.x, c.y, Math.max(.5, hx), Math.max(.5, hy), 0, 0, TAU); }
// Ink then fill: one outline round the whole path (the fill covers the inner strokes), shaded top-lit.
// Drawn in two passes (Tim's "one body, never parts"): first every part's outline in ink (INK), then every fill in depth order over it, so the
// figure carries one silhouette outline and no lines between its own parts (shading alone separates a near limb from the trunk).
let INK = false;
function solid(ctx, fill) { if (INK) { ctx.strokeStyle = A.ink; ctx.lineWidth = Math.max(1.2, L.outline * 2 * S_ * B.k); ctx.stroke(); return true; } ctx.fillStyle = fill; ctx.fill(); return false; }
let RT = 0, RH = 1, RAMP = null, RCTX = null;
let RL = 0, RW = 1;
function furRamp(ctx, dark) { // the shared ramp of its fur (opaque stops: no stacked alpha at joints)
  if (!ctx.createLinearGradient) return A.fur[dark ? 2 : 1];
  const g = ctx.createLinearGradient(RL, RT, RL + RW * .7, RT + RH); g.addColorStop(0, dark ? A.fur[1] : A.fur[0]); g.addColorStop(.38, dark ? A.fur[2] : A.fur[1]); g.addColorStop(.75, A.fur[2]); g.addColorStop(1, A.fur[dark ? 3 : 2]); return g;
}
function skinRamp(ctx, y0, y1) { if (!ctx.createLinearGradient) return A.skin[1]; const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, A.skin[0]); g.addColorStop(.5, A.skin[1]); g.addColorStop(1, A.skin[3]); return g; }
// The light: one diagonal ramp across the whole figure (RT..RT+RH, RL..RL+RW), lit warm from the upper left where the lava's glow grazes
// it, falling to near-black below and behind; a ramp, never a drawn line round each part (no outline inside the figure).
function rim() {}
// ---------------------------------------------------------------- the parts: each a path builder (in screen space, from the joints)
// A part is filled lit: the whole shape in its light colour, then the same shape shifted down and back by the light's offset in its base
// (clipped to the shape), so a crescent of the lava's warm light lies only on its upper edges, the edges that face the glow; a ramp, never a
// drawn line round each part. In the ink pass the path is only stroked (the one silhouette).
const LIT = { dx: .022, dy: .05 };
function lit(ctx, build, a0, a1, a2, base, light) {
  build(ctx, a0, a1, a2); if (INK) { ctx.strokeStyle = A.ink; ctx.lineWidth = Math.max(1.2, L.outline * 2 * S_ * B.k); ctx.stroke(); return true; }
  ctx.save(); ctx.clip(); ctx.fillStyle = light; ctx.fill(); const ox = OX, oy = OY; OX += LIT.dx * S_ * B.k; OY += LIT.dy * S_ * B.k; build(ctx, a0, a1, a2); OX = ox; OY = oy; ctx.fillStyle = base; ctx.fill(); ctx.restore();
  build(ctx, a0, a1, a2); return false; // the path is left built (details may clip to it)
}
function legPath(ctx, i) { const W = L.leg.w; ctx.beginPath(); seg(ctx, HIP[i], KNEE[i], W[0], W[1]); seg(ctx, KNEE[i], HOCK[i], W[1], W[2]); seg(ctx, HOCK[i], FET[i], W[3], W[4]); seg(ctx, FET[i], TOE[i], W[4], W[4] * .9);
  blob(ctx, jf(HIP[i]) - .03, jr(HIP[i]), jz(HIP[i]) - .12, .24, .19, .24); blob(ctx, lerp(jf(HIP[i]), jf(KNEE[i]), .55), lerp(jr(HIP[i]), jr(KNEE[i]), .55), lerp(jz(HIP[i]), jz(KNEE[i]), .55), .17, .15, .17); } // the haunch and the thigh's muscle
function leg(ctx, sd, shade) { const i = sd < 0 ? 0 : 1;
  if (lit(ctx, legPath, i, 0, 0, furRamp(ctx, shade > 0), shade > 0 ? A.fur[0] : A.furLit)) return;
  // the shag at the hock (a fringe hanging back) and the cloven hoof: two toes split at the front
  const hk = at(jf(HOCK[i]), jr(HOCK[i]), jz(HOCK[i])), hx = hk.x, hy = hk.y; ctx.fillStyle = A.fur[shade > 0 ? 3 : 2]; ctx.beginPath(); ctx.moveTo(hx - S_ * .08 * B.k, hy - S_ * .04 * B.k);
  for (let k = 0; k < 4; k++) { const tip = at(jf(HOCK[i]) - .1 - k * .02, jr(HOCK[i]), jz(HOCK[i]) - .1 - (k % 2) * .06 - k * .03); ctx.lineTo(tip.x, tip.y); const back = at(jf(HOCK[i]) - .02 - k * .02, jr(HOCK[i]), jz(HOCK[i]) - .04 - k * .04); ctx.lineTo(back.x, back.y); }
  ctx.closePath(); ctx.fill();
  const t0 = at(jf(TOE[i]) + .06, jr(TOE[i]), jz(TOE[i])), tx = t0.x, ty = t0.y, f0 = at(jf(FET[i]) - .03, jr(FET[i]), jz(TOE[i])), fx = f0.x, fy = f0.y, w = S_ * .075 * B.k;
  ctx.fillStyle = A.hoof; ctx.strokeStyle = A.ink; ctx.lineWidth = Math.max(1, S_ * .025 * B.k);
  for (let o = -1; o <= 1; o += 2) { ctx.beginPath(); ctx.moveTo(fx + o * w * .2, fy - w * .9); ctx.lineTo(tx + o * w, ty - w * .3); ctx.lineTo(tx + o * w * .35, ty + w * .25); ctx.lineTo(fx + o * w * .1, fy + w * .2); ctx.closePath(); ctx.fill(); ctx.stroke(); }
}
function upperPath(ctx, i) { const W = L.arm.w; ctx.beginPath(); seg(ctx, SHO[i], ELB[i], W[0], W[1]); blob(ctx, jf(SHO[i]), jr(SHO[i]), jz(SHO[i]) + .02, .2, .2, .19); }
function forePath(ctx, i) { const W = L.arm.w; ctx.beginPath(); // the forearm swells below the elbow and narrows to the wrist; the fist
  const mf = lerp(jf(ELB[i]), jf(WRI[i]), .4), mr = lerp(jr(ELB[i]), jr(WRI[i]), .4), mz = lerp(jz(ELB[i]), jz(WRI[i]), .4);
  const a = at(jf(ELB[i]), jr(ELB[i]), jz(ELB[i])); Q1.x = a.x; Q1.y = a.y; const m = at(mf, mr, mz), mx = m.x, my = m.y; capsule(ctx, Q1.x, Q1.y, W[1] * S_ * B.k / 2, mx, my, W[2] * S_ * B.k / 2);
  const b = at(jf(WRI[i]), jr(WRI[i]), jz(WRI[i])); capsule(ctx, mx, my, W[2] * S_ * B.k / 2, b.x, b.y, W[3] * S_ * B.k / 2);
  const f = at(jf(FIST[i]), jr(FIST[i]), jz(FIST[i])), r = L.arm.fist * S_ * B.k; ctx.moveTo(f.x + r, f.y); ctx.ellipse(f.x, f.y, r, r * .9, 0, 0, TAU); }
function arm(ctx, sd, shade, blood, t, quiet) { const i = sd < 0 ? 0 : 1;
  lit(ctx, upperPath, i, 0, 0, furRamp(ctx, shade > 0), shade > 0 ? A.fur[0] : A.furLit);
  if (lit(ctx, forePath, i, 0, 0, shade > 0 ? A.skin[2] : A.skin[1], shade > 0 ? A.skin[0] : A.skinLit)) return;
  { const f = at(jf(FIST[i]), jr(FIST[i]), jz(FIST[i])), r = L.arm.fist * S_ * B.k, fx = f.x, fy = f.y; ctx.strokeStyle = A.skin[3]; ctx.lineWidth = Math.max(1, r * .14); ctx.beginPath(); for (let k = -1; k <= 1; k++) { ctx.moveTo(fx + k * r * .38, fy - r * .55); ctx.lineTo(fx + k * r * .38, fy - r * .05); } ctx.stroke(); } // the knuckles
  if (blood > .02 && sd < 0) bloodFlame(ctx, FIST[i], blood, t, quiet);
}
function bloodFlame(ctx, ix, k, t, quiet) { const c = at(jf(ix), jr(ix), jz(ix)), cx = c.x, cy = c.y, R = S_ * B.k * (.2 + .12 * k), ga = ctx.globalAlpha;
  if (ctx.createRadialGradient) { const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 2.2); g.addColorStop(0, A.bloodGlow); g.addColorStop(1, "rgba(216,20,44,0)"); ctx.fillStyle = g; ctx.globalAlpha = ga * k; ctx.beginPath(); ctx.arc(cx, cy, R * 2.2, 0, TAU); ctx.fill(); }
  for (let j = 0; j < 5; j++) { const fl = quiet ? .8 : .65 + .35 * Math.sin(t * 14 + j * 1.9), a = -Math.PI / 2 + (j - 2) * .45, h = R * (1.1 + .5 * fl), bx = cx + Math.cos(a + Math.PI / 2) * R * .35;
    ctx.globalAlpha = ga * k * .9; ctx.fillStyle = j % 2 ? A.blood : "#ff3a2a"; ctx.beginPath(); ctx.moveTo(bx - R * .3, cy); ctx.quadraticCurveTo(bx + Math.cos(a) * h * .4 - R * .2, cy + Math.sin(a) * h * .5, bx + Math.cos(a) * h, cy + Math.sin(a) * h); ctx.quadraticCurveTo(bx + Math.cos(a) * h * .4 + R * .2, cy + Math.sin(a) * h * .5, bx + R * .3, cy); ctx.closePath(); ctx.fill(); }
  ctx.globalAlpha = ga * k; ctx.fillStyle = A.bloodCore; ctx.beginPath(); ctx.arc(cx, cy - R * .2, R * .35, 0, TAU); ctx.fill(); ctx.globalAlpha = ga;
}
function wingPath(ctx, i) {
  const r0 = at(jf(WROOT[i]), jr(WROOT[i]), jz(WROOT[i])), r0x = r0.x, r0y = r0.y, el = at(jf(WEL[i]), jr(WEL[i]), jz(WEL[i])), elx = el.x, ely = el.y, wr = at(jf(WWR[i]), jr(WWR[i]), jz(WWR[i])), wrx = wr.x, wry = wr.y;
  ctx.beginPath(); ctx.moveTo(r0x, r0y); ctx.lineTo(elx, ely); ctx.lineTo(wrx, wry); // root, elbow, wrist, the three finger tips with scalloped edges between, back to the flank
  let px = wrx, py = wry; for (const ti of FING[i]) { const q = at(jf(ti), jr(ti), jz(ti)), qx = q.x, qy = q.y; if (px !== wrx || py !== wry) ctx.quadraticCurveTo((px + qx) / 2 + (wrx - (px + qx) / 2) * .25, (py + qy) / 2 + (wry - (py + qy) / 2) * .25, qx, qy); else ctx.lineTo(qx, qy); px = qx; py = qy; }
  const bd = at(jf(WBOD[i]), jr(WBOD[i]), jz(WBOD[i])); ctx.quadraticCurveTo((px + bd.x) / 2 + (wrx - (px + bd.x) / 2) * .25, (py + bd.y) / 2 + (wry - (py + bd.y) / 2) * .25, bd.x, bd.y); ctx.closePath();
}
function wing(ctx, sd, shade, front) { const i = sd < 0 ? 0 : 1;
  if (lit(ctx, wingPath, i, 0, 0, A.wing[shade > 0 ? 2 : 1], A.wingLit0)) return;
  const ga = ctx.globalAlpha; if (!front) { ctx.globalAlpha = ga * .6; ctx.fillStyle = A.wingLit; ctx.fill(); ctx.globalAlpha = ga; } // seen from behind, the lava's light comes through the membrane
  const r0 = at(jf(WROOT[i]), jr(WROOT[i]), jz(WROOT[i])), r0x = r0.x, r0y = r0.y, el = at(jf(WEL[i]), jr(WEL[i]), jz(WEL[i])), elx = el.x, ely = el.y, wr = at(jf(WWR[i]), jr(WWR[i]), jz(WWR[i])), wrx = wr.x, wry = wr.y;
  ctx.strokeStyle = A.fur[shade > 0 ? 3 : 2]; ctx.lineCap = "round"; ctx.lineWidth = Math.max(1.5, S_ * .07 * B.k); ctx.beginPath(); ctx.moveTo(r0x, r0y); ctx.lineTo(elx, ely); ctx.lineTo(wrx, wry); ctx.stroke(); // the arm and finger bones over it
  ctx.lineWidth = Math.max(1, S_ * .035 * B.k); ctx.beginPath(); for (const ti of FING[i]) { const q = at(jf(ti), jr(ti), jz(ti)); ctx.moveTo(wrx, wry); ctx.lineTo(q.x, q.y); } ctx.stroke();
  ctx.fillStyle = A.horn[2]; ctx.beginPath(); ctx.moveTo(wrx, wry - S_ * .02); ctx.lineTo(wrx + (wrx - elx) * .12, wry - S_ * .16 * B.k); ctx.lineTo(wrx + S_ * .03, wry); ctx.closePath(); ctx.fill(); // the wrist's thumb claw
}
function tailPath(ctx) { const T = L.tail; ctx.beginPath(); for (let k = 0; k < T.length - 1; k++) { const a = at(T[k][0], T[k][1], T[k][2]); Q0.x = a.x; Q0.y = a.y; const b = at(T[k + 1][0], T[k + 1][1], T[k + 1][2]); capsule(ctx, Q0.x, Q0.y, S_ * B.k * (.07 - k * .02), b.x, b.y, S_ * B.k * (.05 - k * .02)); }
  const e = T[T.length - 1], c = at(e[0], e[1], e[2]); ctx.moveTo(c.x + S_ * .06 * B.k, c.y + S_ * .05 * B.k); ctx.ellipse(c.x, c.y + S_ * .05 * B.k, S_ * .06 * B.k, S_ * .12 * B.k, 0, 0, TAU); }
function tail(ctx, shade) { lit(ctx, tailPath, 0, 0, 0, A.fur[shade > 0 ? 3 : 2], A.fur[1]); }
let CR = 0;
function trunkPath(ctx) { const crouch = CR; ctx.beginPath(); for (const m of L.trunk) blob(ctx, m[0] + crouch * (m[2] > 1.5 ? .25 : .1), m[1], m[2] - crouch * (m[2] > 1.5 ? 1 : .6), m[3], m[4], m[5]); }
function trunk(ctx, crouch, front, facingAway) { CR = crouch;
  if (lit(ctx, trunkPath, 0, 0, 0, furRamp(ctx, false), A.furLit)) return;
  // the bare chest: two great pectoral masses and the ridged belly, turned to where its front faces, clipped to the trunk
  const fv = B.sf; if (fv > -.25) { ctx.save(); trunkPath(ctx); ctx.clip(); const k = clamp01((fv + .25) / .6);
    const c0 = at(.32, 0, 1.6 - crouch), y0 = c0.y, c1 = at(.25, 0, 1.15 - crouch * .6), y1 = c1.y; ctx.globalAlpha *= k;
    ctx.beginPath(); blob(ctx, .3 + crouch * .25, -.15, 1.6 - crouch, .1, .17, .12); blob(ctx, .3 + crouch * .25, .15, 1.6 - crouch, .1, .17, .12); blob(ctx, .26 + crouch * .15, 0, 1.32 - crouch * .8, .1, .14, .18);
    ctx.fillStyle = skinRamp(ctx, y0 - S_ * .3, y1 + S_ * .2); ctx.fill(); ctx.strokeStyle = A.skin[3]; ctx.lineWidth = Math.max(1, S_ * .02 * B.k);
    ctx.beginPath(); { const a = at(.34 + crouch * .25, 0, 1.72 - crouch), ax = a.x, ay = a.y, b = at(.34 + crouch * .2, 0, 1.48 - crouch * .9); ctx.moveTo(ax, ay); ctx.lineTo(b.x, b.y); } // the cleft between the pectorals
    for (let b = 0; b < 3; b++) { const y = 1.42 - b * .1 - crouch * .8, a = at(.33 + crouch * .15, -.09, y), bx = a.x, by = a.y, c = at(.33 + crouch * .15, .09, y); ctx.moveTo(bx, by); ctx.lineTo(c.x, c.y); } ctx.stroke(); // the belly's ridges
    ctx.restore(); }
  // the shag over the hump and shoulders: a fringe of tufts along its top edge
  ctx.fillStyle = A.fur[0]; ctx.beginPath();
  for (let k = -4; k <= 4; k++) { const r = k * .1, base = at(-.12 + crouch * .25, r, 2.02 - crouch - Math.abs(k) * .015), bx = base.x, by = base.y, tip = at(-.2 + crouch * .25, r * 1.1, 2.12 - crouch - Math.abs(k) * .02 + (k % 2 ? .03 : 0)); ctx.moveTo(bx - S_ * .05 * B.k, by); ctx.lineTo(tip.x, tip.y); ctx.lineTo(bx + S_ * .05 * B.k, by); }
  ctx.fill();
  if (facingAway) { ctx.strokeStyle = A.fur[3]; ctx.lineWidth = Math.max(1, S_ * .03 * B.k); ctx.beginPath(); const a = at(-.2, 0, 1.95 - crouch), ax = a.x, ay = a.y, b = at(-.14, 0, 1.15 - crouch * .6); ctx.moveTo(ax, ay); ctx.lineTo(b.x, b.y); ctx.stroke(); } // the spine's furrow down its back
}
function hornPath(ctx, sd) { const H = L.horn, bf = jf(HEAD) - L.head.f, bz = jz(HEAD) - L.head.z;
  ctx.beginPath(); for (let k = 0; k < H.length - 1; k++) { const a = at(H[k][0] + bf, sd * H[k][1], H[k][2] + bz); Q0.x = a.x; Q0.y = a.y; const b = at(H[k + 1][0] + bf, sd * H[k + 1][1], H[k + 1][2] + bz); capsule(ctx, Q0.x, Q0.y, H[k][3] * S_ * B.k, b.x, b.y, H[k + 1][3] * S_ * B.k); } }
function horn(ctx, sd) { const H = L.horn, bf = jf(HEAD) - L.head.f, bz = jz(HEAD) - L.head.z;
  if (lit(ctx, hornPath, sd, 0, 0, A.horn[2], A.horn[0])) return;
  ctx.save(); ctx.clip(); ctx.strokeStyle = A.horn[3]; ctx.lineWidth = Math.max(1, S_ * .014 * B.k); ctx.beginPath(); for (let k = 1; k < 5; k++) { const c = at(H[k][0] + bf, sd * H[k][1], H[k][2] + bz), cx = c.x, cy = c.y, w = H[k][3] * S_ * B.k * 1.2; ctx.moveTo(cx - w, cy - w * .4); ctx.lineTo(cx + w, cy + w * .4); } ctx.stroke(); ctx.restore(); // its ridges
}
function headPath(ctx) { const hf = jf(HEAD), hz = jz(HEAD); ctx.beginPath(); blob(ctx, hf, 0, hz, .2, L.head.r, .17); blob(ctx, hf + .14, 0, hz - .07, .12, .12, .11); blob(ctx, hf + .02, 0, hz + .08, .14, .2, .07); } // the skull, the jaw, the heavy brow
function head(ctx, facingAway, glare) { const hf = jf(HEAD), hz = jz(HEAD);
  if (lit(ctx, headPath, 0, 0, 0, furRamp(ctx, false), A.furLit)) return;
  if (!facingAway && B.sf > -.1) { // the brow's shadow, the eyes under it and the dark of the jaw: only a face turned toward the viewer shows them
    const k = clamp01((B.sf + .1) / .5), ga = ctx.globalAlpha; ctx.globalAlpha = ga * k;
    ctx.fillStyle = A.fur[3]; ctx.beginPath(); blob(ctx, hf + .14, 0, hz - .02, .06, .15, .03); ctx.fill(); // under the brow
    for (let sd = -1; sd <= 1; sd += 2) { const e = at(hf + .16, sd * L.eye[1], hz - .01), ex = e.x, ey = e.y, r = L.eyeR * S_ * B.k * (1 + glare * .4);
      ctx.fillStyle = A.eye; ctx.beginPath(); ctx.ellipse(ex, ey, r * 1.6, r * .7, sd * .4, 0, TAU); ctx.fill(); ctx.fillStyle = A.eyeCore; ctx.beginPath(); ctx.arc(ex, ey, r * .45, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = ga; }
}
function sword(ctx, shade) {
  const h = at(jf(HAND), jr(HAND), jz(HAND)), hx = h.x, hy = h.y, tp = at(jf(TIP), jr(TIP), jz(TIP)), tx = tp.x, ty = tp.y, dx = tx - hx, dy = ty - hy, len = hyp(dx, dy) || 1e-6, ux = dx / len, uy = dy / len;
  // the flat's breadth on screen: the blade's width turned with the view (its flat faces sideways off its swing), never thinner than its spine
  const nx = -uy, ny = ux, wid = Math.max(.12, Math.abs(SW.df * B.sf + SW.dr * -B.cf) * .5 + .5) * V.blade * S_ * B.k, grip = .3 * S_ * B.k, gx = hx - ux * grip * .5, gy = hy - uy * grip * .5;
  // the grip (wrapped hide) through the fist, the crude crossbar, the slab of the blade: square at the guard, a chipped edge, a blunt clipped point
  ctx.lineCap = "butt"; ctx.strokeStyle = A.ink; ctx.lineWidth = Math.max(2, S_ * .09 * B.k); ctx.beginPath(); ctx.moveTo(gx, gy); ctx.lineTo(hx + ux * grip * .6, hy + uy * grip * .6); ctx.stroke(); ctx.strokeStyle = A.grip; ctx.lineWidth = Math.max(1, S_ * .055 * B.k); ctx.stroke();
  const bx = hx + ux * grip * .6, by = hy + uy * grip * .6, ex = tx, ey = ty, w = wid / 2;
  ctx.beginPath(); ctx.moveTo(bx + nx * w * 1.05, by + ny * w * 1.05);
  const NICK = 6; for (let k = 1; k <= NICK; k++) { const a = k / (NICK + 1), x = bx + (ex - bx) * a, y = by + (ey - by) * a, d = (k % 2 ? .82 : 1) * w; ctx.lineTo(x + nx * d, y + ny * d); }
  ctx.lineTo(ex + nx * w * .7 - ux * w * .6, ey + ny * w * .7 - uy * w * .6); ctx.lineTo(ex - nx * w * .2, ey - ny * w * .2); ctx.lineTo(ex - nx * w, ey - ny * w); ctx.lineTo(bx - nx * w, by - ny * w); ctx.closePath();
  ctx.strokeStyle = A.ink; ctx.lineWidth = Math.max(1.2, L.outline * 1.8 * S_ * B.k); ctx.lineJoin = "miter"; ctx.stroke();
  let fill = A.iron[2]; if (ctx.createLinearGradient) { const g = ctx.createLinearGradient(bx + nx * w, by + ny * w, bx - nx * w, by - ny * w); g.addColorStop(0, shade > 0 ? A.iron[2] : A.iron[1]); g.addColorStop(.5, A.iron[2]); g.addColorStop(1, A.iron[3]); fill = g; }
  ctx.fillStyle = fill; ctx.fill(); ctx.lineJoin = "round";
  ctx.strokeStyle = A.edge; ctx.globalAlpha *= .55; ctx.lineWidth = Math.max(1, S_ * .018 * B.k); ctx.beginPath(); ctx.moveTo(bx + nx * w * .85, by + ny * w * .85); ctx.lineTo(ex + nx * w * .55, ey + ny * w * .55); ctx.stroke(); ctx.globalAlpha /= .55; // the edge's bright line
  ctx.strokeStyle = A.iron[3]; ctx.lineWidth = Math.max(1, S_ * .02 * B.k); ctx.beginPath(); ctx.moveTo(bx + ux * w, by + uy * w); ctx.lineTo(bx + (ex - bx) * .7, by + (ey - by) * .7); ctx.stroke(); // its fuller, hammered crooked
  ctx.strokeStyle = A.ink; ctx.lineWidth = Math.max(2, S_ * .07 * B.k); ctx.beginPath(); ctx.moveTo(bx + nx * w * 1.5, by + ny * w * 1.5); ctx.lineTo(bx - nx * w * 1.5, by - ny * w * 1.5); ctx.stroke(); ctx.strokeStyle = A.iron[1]; ctx.lineWidth = Math.max(1, S_ * .035 * B.k); ctx.stroke(); // the crossbar
}
function airRent(ctx, Rt, t, quiet) { if (!Rt?.on || !(Rt.k > .01)) return; const c = scr(Rt.x, Rt.y, 1.55), cx = c.x, cy = c.y, H = S_ * (.5 + .55 * Rt.k), W = S_ * .1 * Rt.k, ga = ctx.globalAlpha, jit = quiet ? 0 : Math.sin(t * 23) * .12;
  ctx.fillStyle = A.rent; ctx.globalAlpha = ga * .35; ctx.beginPath(); ctx.ellipse(cx, cy, W * 3.5, H * 1.15, .25, 0, TAU); ctx.fill();
  ctx.globalAlpha = ga; ctx.fillStyle = A.rentVoid; ctx.beginPath(); ctx.moveTo(cx - W * .3, cy - H); ctx.quadraticCurveTo(cx + W * (1.4 + jit), cy - H * .2, cx + W * .2, cy + H); ctx.quadraticCurveTo(cx - W * (1.4 - jit), cy + H * .1, cx - W * .3, cy - H); ctx.fill();
  ctx.strokeStyle = A.rent; ctx.lineWidth = Math.max(1, S_ * .045); ctx.stroke(); ctx.strokeStyle = A.rentCore; ctx.lineWidth = Math.max(1, S_ * .015); ctx.stroke(); }

// ---------------------------------------------------------------- the figure
const ORDER = new Array(10).fill(null).map(() => ({ id: 0, d: 0 })); // the draw list (preallocated, sorted in place)
function order(n) { for (let i = 1; i < n; i++) { const a = ORDER[i]; let j = i - 1; while (j >= 0 && ORDER[j].d > a.d) { ORDER[j + 1] = ORDER[j]; j--; } ORDER[j + 1] = a; } }
function put(n, id, d) { ORDER[n].id = id; ORDER[n].d = d; return n + 1; }
export function drawRendhorn(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isRendhorn(e)) return false;
  const quiet = !!(pres?.reduceMotion || pres?.safeMode), t = quiet ? 0 : now / 1000, portrait = !("rhWalk" in e);
  S_ = s; OX = ox; OY = oy; const yaw = Number.isFinite(e.rhYaw) ? e.rhYaw : portrait ? Math.PI * .32 : (e.facingX < 0 ? Math.PI : 0);
  B.x = Number(e.x) || 0; B.y = Number(e.y) || 0; B.cf = Math.cos(yaw); B.sf = Math.sin(yaw); B.k = V.scale * (portrait ? .75 : 1);
  const air = Math.max(0, Number(e.rhAir) || 0), crouch = clamp01(Number(e.rhCrouch) || 0) * .32 + clamp01(Number(e.rhStagger) || 0) * .12, blood = clamp01(Number(e.rhBlood) || 0);
  pose(e, t, quiet);
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  const g0 = scr(B.x, B.y, 0), gy = g0.y; { ctx.fillStyle = "rgba(0,0,0,.34)"; ctx.beginPath(); ctx.ellipse(g0.x, gy, s * .85 * B.k / (1 + air * .3), s * .36 * B.k / (1 + air * .3), 0, 0, TAU); ctx.fill(); }
  if (air > 0) OY -= air * V.lift * s;
  if (e.dead) ctx.globalAlpha = .9;
  { const top = at(0, 0, 2.2).y; RT = top; RH = Math.max(1, (gy - (air > 0 ? air * V.lift * s : 0)) - top); RW = s * 1.4 * B.k; RL = g0.x - RW / 2; }
  const facingAway = B.sf < -.12, near = B.cf >= 0 ? 1 : -1; // the near side: the one whose right-hand offset has the larger screen y
  // the parts by depth (the wings at the back, the arms at the shoulders, the head forward of the trunk); the sword with its hand
  let n = 0;
  for (let sd = -1; sd <= 1; sd += 2) { const i = sd < 0 ? 0 : 1;
    n = put(n, 1 + i, depthOf(jf(WEL[i]) * .6 + jf(WROOT[i]) * .4, sd * .5) - .15); // wings
    n = put(n, 3 + i, depthOf(jf(HIP[i]), jr(HIP[i])) + .01); // legs
    n = put(n, 5 + i, depthOf(lerp(jf(SHO[i]), jf(FIST[i]), .5), lerp(jr(SHO[i]), jr(FIST[i]), .5)) + .02); } // arms
  n = put(n, 7, 0); // the trunk
  n = put(n, 8, depthOf(jf(HEAD) - .15, 0)); // the head and horns
  n = put(n, 9, depthOf(-.4, 0) - .05); // the tail
  order(n);
  const swordD = depthOf(lerp(jf(HAND), jf(TIP), .5), lerp(jr(HAND), jr(TIP), .5)), Rt = e.rhFx?.rent; let swordDone = false, rentDone = false;
  const rentD = Rt?.on ? depthOf(U.radius + .55, 0) : 0;
  for (let pass = 0; pass < 2; pass++) { INK = pass === 0;
  for (let k = 0; k < n; k++) { const it = ORDER[k];
    if (!INK && !swordDone && swordD < it.d) { sword(ctx, -near); swordDone = true; }
    if (!INK && !rentDone && Rt?.on && rentD < it.d) { airRent(ctx, Rt, t, quiet); rentDone = true; }
    switch (it.id) {
      case 1: case 2: { const sd = it.id === 1 ? -1 : 1; wing(ctx, sd, sd === near ? 0 : 1, !facingAway); break; }
      case 3: case 4: { const sd = it.id === 3 ? -1 : 1; leg(ctx, sd, sd === near ? 0 : 1); break; }
      case 5: case 6: { const sd = it.id === 5 ? -1 : 1; arm(ctx, sd, sd === near ? 0 : 1, blood, t, quiet); break; }
      case 7: trunk(ctx, crouch, !facingAway, facingAway); break;
      case 8: { if (facingAway) { horn(ctx, -1); horn(ctx, 1); head(ctx, true, 0); } else { const farS = -near; horn(ctx, farS); head(ctx, false, blood); horn(ctx, near); } break; }
      case 9: tail(ctx, facingAway ? 0 : 1); break;
    } } }
  INK = false;
  if (!swordDone) sword(ctx, -near);
  if (Rt?.on && !rentDone) airRent(ctx, Rt, t, quiet);
  if (e.hitFlash > 0) { CR = crouch; trunkPath(ctx); ctx.globalAlpha = Math.min(.45, e.hitFlash * 2); ctx.fillStyle = "#fff"; ctx.fill(); }
  ctx.restore(); OY = oy; return true;
}

// ---------------------------------------------------------------- the ground
export function drawRendhornGround(ctx, e, s, now, opts = null) {
  const Fx = e?.rhFx; if (!Fx || e.dead) return false; // fallen: nothing of it is drawn on the ground (its frame sweeps the pools)
  const quiet = !!opts?.quiet, t = quiet ? 0 : now / 1000; S_ = s; OX = 0; OY = 0; ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round"; const ga = ctx.globalAlpha;
  // the lava: a crust round a molten core that cools toward its end, its glow flickering
  for (const q of Fx.lava) { if (!q.on) continue; const life = clamp01(1 - q.t / (q.life || 1)), fade = Math.min(1, life * 5), c = scr(q.x, q.y, 0), cx = c.x, cy = c.y, R = q.r * s, fl = quiet ? .85 : .7 + .3 * Math.sin(t * 7 + q.x * 3.1 + q.y * 1.7);
    const h = ((q.x * 73.1 + q.y * 37.7) % 1 + 1) % 1, rot = h * 3, sx = 1.1 + h * .35, sy = .62 + (1 - h) * .2; // each patch its own torn shape (from where it lies: no randomness)
    ctx.globalAlpha = ga * .8 * fade; ctx.fillStyle = A.lavaCrust; ctx.beginPath(); ctx.ellipse(cx, cy, R * sx, R * sy, rot * .3, 0, TAU); ctx.ellipse(cx + R * .35 * (h - .5), cy + R * .2, R * .7, R * .45, -rot * .2, 0, TAU); ctx.fill();
    ctx.globalAlpha = ga * fade * fl; ctx.fillStyle = A.lava; ctx.beginPath(); ctx.ellipse(cx + R * .12 * (h - .5), cy, R * (.35 + .35 * life) * sx * .8, R * (.22 + .18 * life) * sy * 1.2, rot * .3, 0, TAU); ctx.fill();
    ctx.globalAlpha = ga * fade * fl * .9; ctx.fillStyle = A.lavaCore; ctx.beginPath(); ctx.ellipse(cx, cy, R * .22 * life + 1, R * .12 * life + 1, rot * .3, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = ga;
  drawBeastTells(ctx, Fx.marks, "rendhorn", s, now, quiet); // every warning before a blow (beast-tells.ts, the one drawing path)
  // the wave: a band of torn earth running out
  const v = Fx.wave; if (v.on) { const c = scr(v.x, v.y, 0); ctx.strokeStyle = "#c9a070"; ctx.lineWidth = Math.max(2, U.wave.band * s * .9); ctx.globalAlpha = ga * .75; ctx.beginPath(); ctx.ellipse(c.x, c.y, v.r * s, v.r * s, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = A.lavaCore; ctx.lineWidth = Math.max(1, s * .06); ctx.stroke(); ctx.globalAlpha = ga; }
  // the rent under her and the hand coming out of it
  const G = Fx.grip; if (G.on && G.k > .01) { const c = scr(G.x, G.y, 0), cx = c.x, cy = c.y, R = U.rend.r * s * (.35 + .65 * G.k), jit = quiet ? 0 : Math.sin(t * 19) * .06;
    ctx.fillStyle = A.rent; ctx.globalAlpha = ga * .3; ctx.beginPath(); ctx.ellipse(cx, cy, R * 1.1, R * .5, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = ga; ctx.fillStyle = A.rentVoid; ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.quadraticCurveTo(cx, cy - R * (.22 + jit), cx + R, cy); ctx.quadraticCurveTo(cx, cy + R * (.25 - jit), cx - R, cy); ctx.fill();
    ctx.strokeStyle = A.rent; ctx.lineWidth = Math.max(1, s * .05); ctx.stroke(); ctx.strokeStyle = A.rentCore; ctx.lineWidth = Math.max(1, s * .015); ctx.stroke();
    if (G.hand > .02) { const h = s * .9 * G.hand; ctx.fillStyle = A.skin[1]; ctx.strokeStyle = A.ink; ctx.lineWidth = Math.max(1, s * .035); // the forearm rising out of the rent, the fingers closed round her
      ctx.beginPath(); ctx.moveTo(cx - s * .13, cy); ctx.lineTo(cx - s * .1, cy - h * .7); ctx.lineTo(cx + s * .1, cy - h * .7); ctx.lineTo(cx + s * .13, cy); ctx.closePath(); ctx.stroke(); ctx.fill();
      for (let k = 0; k < 4; k++) { const fx = cx - s * .16 + k * s * .105; ctx.beginPath(); ctx.moveTo(fx, cy - h * .68); ctx.quadraticCurveTo(fx - s * .02, cy - h * 1.05, fx + s * .05, cy - h * 1.12); ctx.lineWidth = Math.max(1.5, s * .07); ctx.strokeStyle = A.ink; ctx.stroke(); ctx.lineWidth = Math.max(1, s * .045); ctx.strokeStyle = A.skin[0]; ctx.stroke(); } } }
  // the blood-fire orbs
  for (const q of Fx.orbs) { if (!q.on) continue; const c = scr(q.x, q.y, .9), cx = c.x, cy = c.y, R = U.spiral.r * s, sh = scr(q.x, q.y, 0);
    ctx.globalAlpha = ga * .25; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(sh.x, sh.y, R * .9, R * .4, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = ga * .55; ctx.fillStyle = A.blood; ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, TAU); ctx.fill(); ctx.globalAlpha = ga; ctx.fillStyle = "#ff4a3a"; ctx.beginPath(); ctx.arc(cx, cy, R * .8, 0, TAU); ctx.fill();
    ctx.fillStyle = A.bloodCore; ctx.beginPath(); ctx.arc(cx, cy, R * .35, 0, TAU); ctx.fill(); }
  // bursts: impacts (dust), the eruptions' spouts, the blood blast, sparks
  for (const q of Fx.bursts) { if (!q.on) continue; const k = clamp01(q.t / (q.total || 1)), c = scr(q.x, q.y, 0), cx = c.x, cy = c.y; ctx.globalAlpha = ga * (1 - k);
    if (q.kind === 6) { const h = s * (1.4 * (1 - (1 - k) * (1 - k))); ctx.fillStyle = A.lava; ctx.beginPath(); ctx.moveTo(cx - q.r * s * .5, cy); ctx.quadraticCurveTo(cx, cy - h * 1.4, cx + q.r * s * .5, cy); ctx.fill(); ctx.fillStyle = A.lavaCore; ctx.beginPath(); ctx.moveTo(cx - q.r * s * .2, cy); ctx.quadraticCurveTo(cx, cy - h, cx + q.r * s * .2, cy); ctx.fill(); }
    else if (q.kind === 7 || q.kind === 5) { const R = q.r * s * (.3 + .7 * k); ctx.fillStyle = q.kind === 7 ? A.blood : A.bloodGlow; ctx.beginPath(); ctx.ellipse(cx, cy, R, R * .7, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = A.bloodCore; ctx.lineWidth = Math.max(1, s * .06 * (1 - k)); ctx.stroke(); }
    else if (q.kind === 4) { ctx.fillStyle = A.blood; ctx.beginPath(); ctx.arc(cx, cy - s * .5, q.r * s * (.5 + k), 0, TAU); ctx.fill(); }
    else { ctx.strokeStyle = q.kind === 3 ? A.edge : "#b08a60"; ctx.lineWidth = Math.max(1.5, s * .1); ctx.beginPath(); ctx.ellipse(cx, cy, q.r * s * (.3 + .7 * k), q.r * s * (.3 + .7 * k) * .7, 0, 0, TAU); ctx.stroke();
      if (q.kind !== 3) { ctx.fillStyle = "#6a5a44"; for (let i = 0; i < 5; i++) { const a = i * 1.257 + q.x, d = q.r * s * (.4 + .6 * k); ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * .6 - k * s * .4, s * (.1 + .08 * (1 - k)), 0, TAU); ctx.fill(); } } } }
  ctx.restore(); return true;
}
