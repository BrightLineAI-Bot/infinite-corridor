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
  outline: "#15201a", outlineK: .055, mouth: "#2a1418", tongue: "#e8708e", tongueTip: "#c84468", tongueEdge: "#6e2238",
  eyeRing: "rgba(20,30,22,.45)", pupil: "#0d0f0c", glint: "rgba(255,255,240,.9)", laser: "#ff3f6a", laserCore: "#fff0f4", laserGlow: "rgba(255,70,120,",
  shimmer: "rgba(225,250,255,", crest: [60, 34], casque: [62, 50],
  stone: "#7c7a74", stoneTop: "#a19e96", stoneEdge: "#3a3936", tile: "#7a6a4c", tileTop: "#9c8b66", scar: "rgba(38,28,20,", crack: "rgba(15,10,8,",
  dust: "rgba(140,120,90,", spark: "rgba(255,240,200,",
});

// ---------------------------------------------------------------- the skeleton (local: facing +x, y up is negative; units of U)
const SIL = { gape: 0, fist: false }; // the mouth's gape and whether the hands are fists (upright)
const J = { px: 0, py: 0, sx: 0, sy: 0, cx: 0, cy: 0, hx: 0, hy: 0, ha: 0, tx: 0, ty: 0 };
const NS = 12, TOPX = new Float32Array(NS + 1), TOPY = new Float32Array(NS + 1), BOTX = new Float32Array(NS + 1), BOTY = new Float32Array(NS + 1), MIDX = new Float32Array(NS + 1), MIDY = new Float32Array(NS + 1), NX = new Float32Array(NS + 1), NY = new Float32Array(NS + 1);
const TN = 26, TLX = new Float32Array(TN + 1), TLY = new Float32Array(TN + 1), TLW = new Float32Array(TN + 1);
function ik(ax, ay, fx, fy, l1, l2, bend, out) {
  let dx = fx - ax, dy = fy - ay, d = Math.hypot(dx, dy) || 1e-6; const maxD = (l1 + l2) * .999; if (d > maxD) { fx = ax + dx / d * maxD; fy = ay + dy / d * maxD; dx = fx - ax; dy = fy - ay; d = maxD; }
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), mx = ax + dx / d * a, my = ay + dy / d * a;
  out.ax = ax; out.ay = ay; out.fx = fx; out.fy = fy; out.kx = mx + (-dy / d) * h * bend; out.ky = my + (dx / d) * h * bend; return out;
}
// Lays the body for stance `st` (0 on all fours, 1 upright), lean `lean` (radians, + forward), breath `br`.
export const MIMIC_BODY = Object.freeze({ head: 1.3, quad: { px: -.95, py: -1.2, ang: -.05, len: 1.95, arch: .36 }, biped: { px: -.2, py: -1.42, ang: -1.12, len: 1.62, arch: .2 },
  top: [.4, .52], bot: [.3, .34], tail: { quad: .95, biped: 1.15, curl: .42, turns: 1.45 }, arm: [.66, .64], leg: [.68, .84] });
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
// The tail: from the pelvis back and down, then curled up on itself (upright, it reaches the ground first: a third leg). `curl` 1 a
// full curl, 0 straight out; `whip` (radians) swings a straightened tail round (the spin).
function layTail(st, curl, sway, whip) {
  const T = B.tail, rx = MIDX[0] - NX[0] * .05, ry = MIDY[0] + .12, n1 = 9;
  if (curl < .3) { // the whip: straight out behind, swung round toward the viewer and forward (squashed: it turns in depth)
    const L = 2.5, a = Math.PI + whip;
    for (let i = 0; i <= TN; i++) { const k = i / TN; TLX[i] = rx + Math.cos(a) * L * k; TLY[i] = ry + Math.sin(a) * L * k * .35 + Math.abs(Math.sin(whip)) * k * .25 - k * k * .1; TLW[i] = .3 * Math.pow(1 - k, .85) + .035; }
    return; }
  const ex = rx - lerp(T.quad, T.biped, st), ey = lerp(ry + .3, -.06, st), cr = T.curl, cx = ex - cr * .1, cy = ey - cr;
  for (let i = 0; i <= TN; i++) {
    let x, y; const w = .3 * Math.pow(1 - i / TN, .85) + .035;
    if (i <= n1) { const k = i / n1, bend = Math.sin(k * Math.PI) * (.22 + sway * .06) * (1 - st * .7); x = lerp(rx, ex, k); y = lerp(ry, ey, k) + bend; }
    else { const k = (i - n1) / (TN - n1), turn = k * T.turns * TAU * curl, rr = cr * (1 - .8 * k);
      x = cx - Math.cos(Math.PI / 2 + turn) * rr; y = cy + Math.sin(Math.PI / 2 + turn) * rr; }
    TLX[i] = x; TLY[i] = y; TLW[i] = w;
  }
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

// The whole body for a pose (both views lay it: Close View reads the same points in the round). `tSec` 0 holds it still.
export function layMimicBody(st, pose, blowK, phase, moving, dead, tSec) {
  const br = Math.sin(tSec * 1.6), lean = pose === "kick" ? -.18 : pose === "punch" || pose === "hold" ? .1 * Math.sin(Math.PI * blowK) : pose === "upheaval" ? .25 : 0;
  laySkeleton(st, lean, br, pose === "laser" || pose === "laserWind" ? -.35 : 0);
  const curl = pose === "spin" ? 0 : pose === "spinWind" ? .6 : dead ? .5 : 1, whip = pose === "spin" ? lerp(-.6, 2.4, blowK) : 0;
  layTail(st, curl, Math.sin(tSec * 1.3), whip);
  layLimbs(st, phase, moving, pose, blowK);
  SIL.gape = pose === "tongue" || pose === "tongueWind" || pose === "grab" ? (pose === "tongueWind" ? .35 : .8) : pose === "laser" ? .25 : dead ? .3 : 0;
  SIL.fist = st > .5;
}
// The laid body's points (read-only views for Close View): the spine, its back and belly lines, the tail, the limbs, the head.
export const MIMIC_LAID = Object.freeze({ NS, TN, MIDX, MIDY, TOPX, TOPY, BOTX, BOTY, NX, NY, TLX, TLY, TLW, J, SIL, NEAR_F, NEAR_H, FAR_F, FAR_H, headPt });
// The same points by name, for the standard view's tracing (mimic-eye-render.ts).
export { SIL, J, NS, TN, TOPX, TOPY, BOTX, BOTY, MIDX, MIDY, NX, NY, TLX, TLY, TLW, NEAR_F, NEAR_H, FAR_F, FAR_H, NEAR, headPt, laySkeleton };
