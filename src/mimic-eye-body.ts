// The Mimic Eye's body layout (Tim, 2026-12-06): its art's numbers and the side-view skeleton both views lay it by (the standard view,
// mimic-eye-render.ts, traces it; Close View, close-view-beast-mimic.ts, reads the same points in the round). A leaf: it imports
// nothing, so neither view's import order can meet it half-made (the render module and the Close View roster import each other's
// neighbours). Allocation-free: every point lives in the arrays below, laid afresh each call.
const TAU = Math.PI * 2;
const lerp = (a, b, k) => a + (b - a) * k;
// Its art: hues in degrees. `hue` its resting green; `drift` how far its colour wanders (degrees) and how fast (`driftRate`); `ripple`
// the colour wave that runs head to tail along its bands; `warm` the hue it turns fighting (`warmRate` how fast it gets there).
export const MIMIC_ART = Object.freeze({
  unit: .46, feet: .8,
  hue: 112, drift: 26, driftRate: .23, ripple: 24, rippleRate: 1.1, warm: 14, warmRate: 2.2,
  skin: [62, 44], band: [70, 30], stripe: [55, 74], belly: [45, 66], far: [50, 30],
  outline: "#15201a", outlineK: .055, mouth: "#2a1418", tongue: "#e8708e", tongueTip: "#c84468", tongueEdge: "#6e2238", tongueGloss: "#ffd6e0",
  // the tongue (standard view, units of U): `w` its half width at the mouth and before the tip, `tip` the sticky bulb's half length
  // and half width, `cup` how far its sticky pad stands back from the bulb's front, `lift` how high over the ground it strikes (tiles:
  // at her middle)
  tongueShape: { w: [.075, .04], tip: [.26, .2], cup: .45, lift: .55 },
  eyeRing: "rgba(20,30,22,.45)", pupil: "#0d0f0c", glint: "rgba(255,255,240,.9)", laser: "#ff3f6a", laserCore: "#fff0f4", laserGlow: "rgba(255,70,120,",
  shimmer: "rgba(225,250,255,", crest: [60, 34], casque: [62, 50],
  stone: "#7c7a74", stoneTop: "#a19e96", stoneEdge: "#3a3936", tile: "#7a6a4c", tileTop: "#9c8b66", scar: "rgba(38,28,20,", crack: "rgba(15,10,8,",
  dust: "rgba(140,120,90,", spark: "rgba(255,240,200,",
});

// ---------------------------------------------------------------- the skeleton (local: facing +x, y up is negative; units of U)
const SIL = { gape: 0, fist: false, reach: 0 }; // the mouth's gape and whether the hands are fists (upright)
const J = { px: 0, py: 0, sx: 0, sy: 0, cx: 0, cy: 0, hx: 0, hy: 0, ha: 0, tx: 0, ty: 0 };
const NS = 12, TOPX = new Float32Array(NS + 1), TOPY = new Float32Array(NS + 1), BOTX = new Float32Array(NS + 1), BOTY = new Float32Array(NS + 1), MIDX = new Float32Array(NS + 1), MIDY = new Float32Array(NS + 1), NX = new Float32Array(NS + 1), NY = new Float32Array(NS + 1);
const TN = 40, TLX = new Float32Array(TN + 1), TLY = new Float32Array(TN + 1), TLZ = new Float32Array(TN + 1), TLW = new Float32Array(TN + 1), TLA = new Float32Array(TN + 1);
function ik(ax, ay, fx, fy, l1, l2, bend, out) {
  let dx = fx - ax, dy = fy - ay, d = Math.hypot(dx, dy) || 1e-6; const maxD = (l1 + l2) * .999; if (d > maxD) { fx = ax + dx / d * maxD; fy = ay + dy / d * maxD; dx = fx - ax; dy = fy - ay; d = maxD; }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), mx = ax + dx / d * a, my = ay + dy / d * a;
  out.ax = ax; out.ay = ay; out.fx = fx; out.fy = fy; out.kx = mx + (-dy / d) * h * bend; out.ky = my + (dx / d) * h * bend; return out;
}
// Lays the body for stance `st` (0 on all fours, 1 upright), lean `lean` (radians, + forward), breath `br`.
export const MIMIC_BODY = Object.freeze({ head: 1.3, quad: { px: -.95, py: -1.2, ang: -.05, len: 1.95, arch: .36 }, biped: { px: -.2, py: -1.42, ang: -1.12, len: 1.62, arch: .2 },
  // `eye`: the turrets on the head (headPt's units), each `out` to its side (times `head`); both views and the beams start there
  eye: { at: [.24, -.17], out: .3 },
  top: [.4, .52], bot: [.3, .34], tail: { len: 3.5, lead: .32, rise: [.12, -.18], lean: [-.25, -.4], coil: [.43, .08], coilUp: [.3, .06], turns: 1.6, ease: .12,
    w: [.3, 1.35, .022], sway: .06, squash: .35, uncurl: 4.5, front: .35, floor: -.04, lift: .9, band: [3, 2, 4],
    // the whip (its spin; Tim, 2026-12-07): a pull back (`pull` radians away, over `pullT` s), the sweep round (to `sweep`, over `sweepT`
    // s, eased), each point lagging the root by `lag` s at the tip so a wave runs down it, the tip's overshoot (`snap` radians, ringing at
    // `snapW` rad/s, dying at `snapK`/s) and the settle back (`back` s). Its length never changes: each step along it keeps its length.
    whip: { pull: .7, pullT: .35, sweep: 2.4, sweepT: .34, lag: .16, snap: .7, snapW: 18, snapK: 6, back: .5 },
    // the grab with the tail: it reaches out past its side (`out` toward the viewer, `drop` down, `bend` how far forward its middle
    // swings) to where she is, as long as it must; caught, its last `coil` share wraps round her (`coilR` round, `coilTurns` turns, rising
    // `coilRise` from `coilLow` over the ground; wrapping her in 1 / `wrap` s, drawing back at `retract` a second); the grab's reach
    // (MIMIC.grab) sets how far
    grab: { out: 1.1, drop: .35, bend: .55, coil: .45, coilR: .6, coilTurns: 1.25, coilRise: .7, coilLow: -.6, fine: 48, retract: 4, wrap: 6 } }, arm: [.66, .64], leg: [.68, .84] });
const B = MIMIC_BODY;
function laySkeleton(st, lean, br, look) {
  const Q = B.quad, P = B.biped, ang = lerp(Q.ang, P.ang, st) + lean, len = lerp(Q.len, P.len, st);
  J.px = lerp(Q.px, P.px, st); J.py = lerp(Q.py, P.py, st) - br * .03;
  J.sx = J.px + Math.cos(ang) * len; J.sy = J.py + Math.sin(ang) * len;
  const nx = -Math.sin(ang), ny = Math.cos(ang), arch = lerp(Q.arch, P.arch, st); // the belly side (down at rest); the back arches
  J.cx = (J.px + J.sx) / 2 - nx * arch; J.cy = (J.py + J.sy) / 2 - ny * arch;
  const ha = lerp(.04, -.06, st) + look * .3; J.ha = ha; J.hx = J.sx + Math.cos(ang * .35 + ha) * .48; J.hy = J.sy + Math.sin(ang * .35 + ha) * .48 - lerp(.1, .16, st);
  for (let i = 0; i <= NS; i++) { const t = i / NS, u = 1 - t, x = u * u * J.px + 2 * u * t * J.cx + t * t * J.sx, y = u * u * J.py + 2 * u * t * J.cy + t * t * J.sy;
    const tx = 2 * u * (J.cx - J.px) + 2 * t * (J.sx - J.cx), ty = 2 * u * (J.cy - J.py) + 2 * t * (J.sy - J.cy), m = Math.hypot(tx, ty) || 1, ux = ty / m, uy = -tx / m; // the back's side
    const top = B.top[0] + B.top[1] * Math.sin(Math.PI * Math.pow(t, .8)) + br * .02, bot = B.bot[0] + B.bot[1] * Math.sin(Math.PI * t) + .06 * (1 - t);
    MIDX[i] = x; MIDY[i] = y; NX[i] = ux; NY[i] = uy; TOPX[i] = x + ux * top; TOPY[i] = y + uy * top; BOTX[i] = x - ux * bot; BOTY[i] = y - uy * bot; }
}
// The whip's state (mimicWhipClock): its phase (0 none, 1 the pull back, 2 the sweep, 3 settling back) and the seconds into it.
const WHIP = { ph: 0, t: 0, from: 0, quiet: false };
const easeIO = (x) => { const k = Math.max(0, Math.min(1, x)); return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; };
// The whip's swing at share u along the tail (0 the root, 1 the tip): its yaw round the vertical, radians (+ toward the viewer).
function whipYaw(u) {
  const W = B.tail.whip, q = WHIP.quiet, tau = WHIP.t - (q ? 0 : W.lag * u);
  if (WHIP.ph === 1) return -W.pull * easeIO(tau / W.pullT);
  if (WHIP.ph === 2) { if (tau < 0) return -W.pull; if (tau < W.sweepT) return -W.pull + (W.sweep + W.pull) * easeIO(tau / W.sweepT);
    const z = tau - W.sweepT; return W.sweep + (q ? 0 : u * u * W.snap * Math.exp(-W.snapK * z) * Math.sin(W.snapW * z)); }
  if (WHIP.ph === 3) return WHIP.from * (1 - easeIO(Math.max(0, tau) / W.back));
  return 0;
}
// Each view keeps its own clock (`mem`: any object of its own) and calls this each frame before laying the body: it notes when the
// pull back, the sweep and the settle began (`nowMs`), so the whip is a function of time, never of frame rate. `quiet`: no lag, no snap.
export function mimicWhipClock(mem, pose, nowMs, quiet = false) {
  const ph = pose === "spinWind" ? 1 : pose === "spin" ? 2 : 0;
  if (mem.wPh === undefined) { mem.wPh = 0; mem.wAt = nowMs; mem.wFrom = 0; mem.wLast = 0; }
  if (ph !== (mem.wPh === 3 ? 0 : mem.wPh)) { if (ph === 0) { mem.wPh = mem.wLast ? 3 : 0; mem.wFrom = mem.wLast; } else mem.wPh = ph; mem.wAt = nowMs; }
  WHIP.ph = mem.wPh; WHIP.t = Math.max(0, (nowMs - mem.wAt) / 1000); WHIP.from = mem.wFrom; WHIP.quiet = !!quiet;
  if (WHIP.ph === 3 && WHIP.t > B.tail.whip.back + B.tail.whip.lag) { mem.wPh = 0; WHIP.ph = 0; }
  mem.wLast = whipYaw(0); return WHIP;
}
// The grab's target (mimicGrabTarget): how far out the tail is (`k` 0 .. 1), whether it holds her (`hold` 0 .. 1), and where she is in
// the body's own frame (layout units: forward, up (y down), toward the viewer).
// `side` which side it swings out past (1 toward the viewer, or its right in the round; -1 the other).
const GRAB = { k: 0, hold: 0, x: 0, y: 0, z: 0, side: 1 };
export function mimicGrabTarget(k, hold, x, z, side = 1) { GRAB.k = Math.max(0, Math.min(1, k || 0)); GRAB.hold = Math.max(0, Math.min(1, hold || 0)); GRAB.x = x || 0; GRAB.y = 0; GRAB.z = z || 0; GRAB.side = side < 0 ? -1 : 1; return GRAB; }
const FX = new Float32Array(65), FY = new Float32Array(65), FZ = new Float32Array(65), FL = new Float32Array(65);
// The tail: one tube laid by its curvature along its length (Tim, 2026-12-07). From the pelvis it runs back (`lead` of its length,
// gently bending), then winds under itself into a flat spiral whose bend tightens toward the tip (radius `coil[0]` to `coil[1]`, or
// `coilUp` upright: a smaller, rounder coil that rests on the ground behind it, a third foot), `turns` round. `curl` 1 is the full
// coil and 0 straight out behind; the views ease it between poses (B.tail.uncurl per second), so it unwinds and winds smoothly.
// The whip (whipYaw) turns each step of it round the vertical by its own lagging angle, so a wave runs down it and every step keeps its
// length: TLZ is how far each point stands toward the viewer (the standard view squashes it into the height, Close View lays it in the
// round), TLA each point's yaw. TLW is the tube's half width: thick at the hip, a fine point at the spiral's heart, its turns never
// touching. Reaching to grab (GRAB.k) it bends out past its side to her, and holding (GRAB.hold) its tip wraps round her.
function layTail(st, curl, sway) {
  const T = B.tail, rx = MIDX[0] - NX[0] * .05, ry = MIDY[0] + .12, ds = T.len / TN;
  const r0 = lerp(T.coil[0], T.coilUp[0], st), r1 = lerp(T.coil[1], T.coilUp[1], st), lead = T.lead, lc = T.len * (1 - lead);
  // the coil's total turn for linearly shrinking radius: (lc / (r0 - r1)) * ln(r0 / r1); scaled to `turns` by the radius' slope
  const k0 = (lc / (r0 - r1)) * Math.log(r0 / r1) / (T.turns * TAU), rr0 = r0 * k0, rr1 = r1 * k0;
  let th = Math.PI + lerp(T.rise[0], T.rise[1], st), x = 0, y = 0;
  TLX[0] = 0; TLY[0] = 0; TLW[0] = T.w[0] + T.w[2];
  for (let i = 1; i <= TN; i++) {
    const u = (i - .5) / TN; let kap;
    if (u < lead) kap = lerp(T.lean[0], T.lean[1], st) / (lead * T.len) * (1 + sway * T.sway * 4);
    else { const v = (u - lead) / (1 - lead), ramp = Math.min(1, v / T.ease), on = ramp * ramp * (3 - 2 * ramp); kap = -on / (rr0 + (rr1 - rr0) * v); }
    th += kap * curl * ds;
    x += Math.cos(th) * ds; y += Math.sin(th) * ds;
    TLX[i] = x; TLY[i] = y; TLW[i] = T.w[0] * Math.pow(1 - i / TN, T.w[1]) + T.w[2];
  }
  // never through the ground: a part-curled tail hanging too low is lifted, turned up about its root just enough (a smooth function
  // of the pose, so it never jumps), at most `lift` radians
  for (let pass = 0; pass < 3; pass++) {
    let w = -1, low = T.floor - ry; for (let i = 1; i <= TN; i++) if (TLY[i] > low) { low = TLY[i]; w = i; } if (w < 0) break;
    const rho = Math.hypot(TLX[w], TLY[w]), a = Math.atan2(TLY[w], TLX[w]), t = Math.max(-1, Math.min(1, (T.floor - ry) / rho)), b1 = Math.asin(t), b2 = Math.PI - b1;
    const d1 = Math.atan2(Math.sin(b1 - a), Math.cos(b1 - a)), d2 = Math.atan2(Math.sin(b2 - a), Math.cos(b2 - a)), phi = Math.max(-T.lift, Math.min(T.lift, Math.abs(d1) < Math.abs(d2) ? d1 : d2));
    const cp = Math.cos(phi), sp = Math.sin(phi); for (let i = 1; i <= TN; i++) { const px = TLX[i], py = TLY[i]; TLX[i] = px * cp - py * sp; TLY[i] = px * sp + py * cp; }
  }
  // the whip: each step turned round the vertical by its own (lagging) yaw, kept its length
  let X = 0, Y = 0, Z = 0, px = 0, py = 0; TLA[0] = whipYaw(0);
  for (let i = 1; i <= TN; i++) { const a = whipYaw((i - .5) / TN), dx = TLX[i] - px, dy = TLY[i] - py; px = TLX[i]; py = TLY[i];
    X += dx * Math.cos(a); Z += -dx * Math.sin(a); Y += dy; TLX[i] = X; TLY[i] = Y; TLZ[i] = Z; TLA[i] = a; }
  TLZ[0] = 0;
  // the grab: a smooth reach out past its side to her (a cubic from the root, out toward the viewer and down, round to her), as long
  // as it must be, resampled evenly; holding, its last share wraps round her
  const g = GRAB.k > 0 ? GRAB.k * GRAB.k * (3 - 2 * GRAB.k) : 0;
  if (g > 0) { const Gd = T.grab, n = Gd.fine, tx = GRAB.x - rx, ty = -ry + GRAB.y + Gd.coilLow, tz = GRAB.z;
    const p1x = -.3, p1y = Gd.drop, p1z = Gd.out * GRAB.side, p2x = tx * Gd.bend, p2y = ty + Gd.drop * .5, p2z = tz + Gd.out * GRAB.side;
    FL[0] = 0; for (let j = 0; j <= n; j++) { const t = j / n, u = 1 - t, b0 = u * u * u, b1 = 3 * u * u * t, b2 = 3 * u * t * t, b3 = t * t * t;
      FX[j] = b1 * p1x + b2 * p2x + b3 * tx; FY[j] = b1 * p1y + b2 * p2y + b3 * ty; FZ[j] = b1 * p1z + b2 * p2z + b3 * tz;
      if (j) FL[j] = FL[j - 1] + Math.hypot(FX[j] - FX[j - 1], FY[j] - FY[j - 1], FZ[j] - FZ[j - 1]); }
    const reachEnd = 1 - Gd.coil * GRAB.hold, total = FL[n]; let j = 0;
    for (let i = 1; i <= TN; i++) { const u = i / TN; let gx, gy, gz;
      if (u <= reachEnd || GRAB.hold <= 0) { const want = total * Math.min(1, u / reachEnd); while (j < n - 1 && FL[j + 1] < want) j++; const f = (want - FL[j]) / ((FL[j + 1] - FL[j]) || 1); gx = lerp(FX[j], FX[j + 1], f); gy = lerp(FY[j], FY[j + 1], f); gz = lerp(FZ[j], FZ[j + 1], f); }
      else { const v = (u - reachEnd) / (1 - reachEnd), an = v * Gd.coilTurns * TAU, r = Gd.coilR * (1 - .25 * v); // round her, rising
        gx = tx - Math.cos(an) * r; gz = tz + Math.sin(an) * r * GRAB.side; gy = ty - v * Gd.coilRise; }
      TLX[i] = lerp(TLX[i], gx, g); TLY[i] = lerp(TLY[i], gy, g); TLZ[i] = lerp(TLZ[i], gz, g); } }
  for (let i = 0; i <= TN; i++) { TLX[i] += rx; TLY[i] += ry; }
  SIL.reach = g;
}

const headPt = (x, y, out) => { const c = Math.cos(J.ha), sn = Math.sin(J.ha); x *= B.head; y *= B.head; out.x = J.hx + x * c - y * sn; out.y = J.hy + x * sn + y * c; return out; };
// ---------------------------------------------------------------- the limbs' targets
const NEAR_F = { ax: 0, ay: 0, kx: 0, ky: 0, fx: 0, fy: 0 }, NEAR_H = { ...NEAR_F }, FAR_F = { ...NEAR_F }, FAR_H = { ...NEAR_F }, NEAR = [NEAR_F, NEAR_H];
function layLimbs(st, phase, moving, pose, blowK) {
  // roots: the shoulder and hip, on the torso's lower side
  const sx = lerp(MIDX[NS - 1], MIDX[NS], .3) - NX[NS - 1] * .14, sy = lerp(MIDY[NS - 1], MIDY[NS], .3) - NY[NS - 1] * .14;
  const hx = MIDX[1] - NX[1] * .12, hy = MIDY[1] - NY[1] * .12, g = moving ? 1 : 0, P = Math.PI;
  const sw0 = Math.sin(phase) * .32 * g, swP = -sw0, up0 = Math.max(0, Math.cos(phase)) * .16 * g, upP = Math.max(0, -Math.cos(phase)) * .16 * g;
  // all fours: feet on the ground under the roots (a walking diagonal gait); upright: the hind feet planted wide, the hands on guard
  let bnfx = sx + .62, bnfy = sy + .02, bffx = sx + .8, bffy = sy - .3; const k = blowK;
  if (pose === "chop") { bnfx = sx + lerp(.1, 1, k); bnfy = sy + lerp(-1.1, .45, k); }
  else if (pose === "punch" || pose === "hold") { bnfx = sx + lerp(.5, 1.32, Math.sin(P * Math.min(1, k * 1.4))); bnfy = sy - .05; }
  else if (pose === "copy") { bnfx = sx + lerp(-.2, 1.2, k); bnfy = sy + lerp(-1, .3, k); }
  else if (pose === "copyWind") { bnfx = sx - .2; bnfy = sy - .95; }
  else if (pose === "grab") { bnfx = sx + 1.2; bnfy = sy - .05; }
  else if (pose === "grabWind") { bnfx = sx + .25; bnfy = sy - .45; }
  else if (pose === "upheavalWind") { bnfx = sx + .2; bnfy = sy - 1.15; bffx = sx + .5; bffy = sy - 1.25; }
  else if (pose === "upheaval") { bnfx = sx + .8; bnfy = Math.min(-.02, sy + 1.35); bffx = sx + 1; bffy = Math.min(-.04, sy + 1.3); }
  else if (pose === "spin" || pose === "spinWind") { bnfx = sx + .75; bnfy = sy - .3; bffx = sx - .25; bffy = sy - .45; }
  else if (pose === "laser" || pose === "laserWind") { bnfx = sx + .45; bnfy = sy + .2; bffx = sx + .6; bffy = sy + .05; }
  const L1 = B.arm[0], L2 = B.arm[1], H1 = lerp(B.leg[0], B.leg[1], st), H2 = H1;
  ik(sx, sy, lerp(sx + .14 + sw0, bnfx, st), lerp(-up0, bnfy, st), L1, L2, -1, NEAR_F); // the elbow points back
  ik(sx + .05, sy - .04, lerp(sx + .34 + swP, bffx, st), lerp(-upP - .02, bffy, st), L1, L2, -1, FAR_F);
  let nhx = lerp(hx - .06 + swP, hx + .34 + swP * .5, st), nhy = lerp(-upP, -upP * .6, st);
  if (pose === "kick") { const kk = Math.sin(P * Math.min(1, k * 1.3)); nhx = hx + lerp(.4, 1.55, kk); nhy = lerp(-.1, -1.15, kk); }
  ik(hx, hy, nhx, nhy, H1, H2, 1, NEAR_H); // the knee points forward
  ik(hx + .05, hy - .04, lerp(hx + .12 + sw0, hx - .3 + sw0 * .5, st), lerp(-up0, -up0 * .6, st) - .02, H1, H2, 1, FAR_H);
}

// How curled its tail wants to be in a pose (1 the full coil, 0 straight out); the views ease toward it (mimicTailEase).
// `tailGrab` when its grab reaches with the tail (e.mimicTail "tail"): the coil loosens to throw it.
export function mimicTailCurl(pose, dead, tailGrab = false) {
  return pose === "spin" ? 0 : pose === "spinWind" ? .6 : tailGrab && (pose === "grab" || pose === "hold") ? .2 : tailGrab && pose === "grabWind" ? .55 : dead ? .5 : 1;
}
// One step of the eased curl (`cur` the last, `dt` seconds): it unwinds and winds at B.tail.uncurl per second; `snap` (reduced
// motion, or the first frame) goes straight there.
export function mimicTailEase(cur, pose, dead, tailGrab, dt, snap) {
  const want = mimicTailCurl(pose, dead, tailGrab); if (snap || !Number.isFinite(cur)) return want;
  const d = want - cur, step = B.tail.uncurl * Math.max(0, dt); return Math.abs(d) <= step ? want : cur + Math.sign(d) * step;
}
// The whole body for a pose (both views lay it: Close View reads the same points in the round). `tSec` 0 holds it still; `curlNow`
// (optional) the tail's eased curl, else the pose's own. Its whip is the last mimicWhipClock's (none if never called), its grab the
// mimicGrabTarget set just before (cleared once laid).
export function layMimicBody(st, pose, blowK, phase, moving, dead, tSec, curlNow = NaN) {
  const br = Math.sin(tSec * 1.6), lean = pose === "kick" ? -.18 : pose === "punch" || pose === "hold" ? .1 * Math.sin(Math.PI * blowK) : pose === "upheaval" ? .25 : 0;
  laySkeleton(st, lean, br, pose === "laser" || pose === "laserWind" ? -.35 : 0);
  const curl = Number.isFinite(curlNow) ? curlNow : mimicTailCurl(pose, dead);
  layTail(st, curl, Math.sin(tSec * 1.3)); // the whip (mimicWhipClock) and the grab (mimicGrabTarget) as the view last set them
  GRAB.k = 0; GRAB.hold = 0; WHIP.ph = 0; // a whip clock and a grab target hold for one laying only
  layLimbs(st, phase, moving, pose, blowK);
  SIL.gape = pose === "tongue" || pose === "tongueWind" || pose === "grab" ? (pose === "tongueWind" ? .35 : .8) : pose === "laser" ? .25 : dead ? .3 : 0;
  SIL.fist = st > .5;
}
// The laid body's points (read-only views for Close View): the spine, its back and belly lines, the tail, the limbs, the head.
export const MIMIC_LAID = Object.freeze({ NS, TN, MIDX, MIDY, TOPX, TOPY, BOTX, BOTY, NX, NY, TLX, TLY, TLZ, TLW, TLA, J, SIL, NEAR_F, NEAR_H, FAR_F, FAR_H, headPt });
// The same points by name, for the standard view's tracing (mimic-eye-render.ts).
export { SIL, J, NS, TN, TOPX, TOPY, BOTX, BOTY, MIDX, MIDY, NX, NY, TLX, TLY, TLZ, TLW, TLA, NEAR_F, NEAR_H, FAR_F, FAR_H, NEAR, headPt, laySkeleton };
