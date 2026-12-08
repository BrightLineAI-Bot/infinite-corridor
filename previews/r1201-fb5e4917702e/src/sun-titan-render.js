// The Sun Titan in Standard View (Tim, 2026-12-06): a proud golden lion, red at its mane's roots, its spine and its tail's burning tuft,
// and where its head should be a blinding solar orb: a white-hot core, a corona of flares that is its mane, a faint penumbra round it, no
// face to read. The orb brightens as it charges (e.sunGlow). Come out of its dark it is void-touched for a while: black shading and smoke
// over the gold. Its pride (the lionesses) share the body, smaller, with an ember for a head and the void on them always.
// Its ground: fires, fang marks in the air, launched bite marks, small suns, standing crescents, eruptions' warning glows and bursts; its
// darkness over everything (drawSunDark); the Nova Lion's flame from the Wayfarer; the HUD's void icon.
// Pure drawing: it reads the pose contract (sun-titan.ts) and the pools, keeps no state, and allocates nothing per frame beyond canvas calls
// (a few gradients). The outline is one seamless silhouette: every part's outline is stroked first, then every part is filled over it.
import { SUN, SUN_ECHO, sunHeading, sunDarkLevel, sunVoidStacks } from "./sun-titan.js?v=r1201-fb5e4917702e";
import { CRIPPLE } from "./cripple.js?v=r1201-fb5e4917702e";

const TAU = Math.PI * 2;
// Tim's colours: mostly golden yellow, red accents; the orb white-gold; void black-violet.
export const SUN_ART = Object.freeze({
  gold: "#eab53a", goldLight: "#f8d36e", goldDeep: "#c9861f", goldFar: "#b8791d", belly: "#fbe3a2", outline: "#3b1606",
  red: "#c4261c", redDeep: "#8e1410", ember: "#ff7a1c", flame: "#ffb02e", flameHot: "#fff1b0",
  core: "#fffdf0", orb: "#ffe680", coronaGold: "#ffcf3a", coronaRed: "#e8401c", penumbra: "rgba(255,190,70,",
  voidInk: "rgba(14,6,22,", voidSmoke: "rgba(30,14,44,", voidRim: "#7a3cff",
  dark: "rgba(5,3,9,", darkEdge: "rgba(40,18,70,",
});
const A = SUN_ART;
// Its drawn shape (presentation only; tiles at the Titan's own scale as a world beast, 1.89: 1.4 × the boss form's 1.35; `u` the drawing's
// unit at that scale, in tiles; `lioness` hers at her own scale). `len` the body, `legs` their length, `depth` the chest's,
// `orb` the head's radius, `flares` the corona's count and reach, `tail` its sweep, `ruff` the neck flares.
export const SUN_SHAPE = Object.freeze({ base: 1.89, u: .8, lioness: .58, len: 2.5, legs: 1.0, depth: .9, waist: .62, haunch: .8, orb: .44, flares: 18, reach: .72, ruff: 10, tail: 1.5, stride: 9, lift: .16, smoke: 7, breathBlobs: 12 });
const S = SUN_SHAPE;
// The poses' body offsets (tiles; facing right): head forward/up, body drop, front and back leg spread, tail raise. Read by sunPoseAt.
export const SUN_POSES = Object.freeze({
  rest: Object.freeze({ hx: 0, hy: 0, drop: 0, front: 0, back: 0, tail: 0, head: 1 }),
  crouch: Object.freeze({ hx: -.1, hy: .25, drop: .32, front: .25, back: -.15, tail: .4, head: 1 }),
  biteWind: Object.freeze({ hx: -.35, hy: -.1, drop: .2, front: .2, back: -.1, tail: .3, head: 1 }),
  bite: Object.freeze({ hx: .45, hy: .45, drop: .1, front: .45, back: -.35, tail: -.2, head: 1.05 }),
  fangWind: Object.freeze({ hx: -.25, hy: -.35, drop: .05, front: 0, back: 0, tail: .2, head: 1.05 }),
  fang: Object.freeze({ hx: .35, hy: .1, drop: 0, front: .25, back: -.1, tail: 0, head: 1.1 }),
  orbsWind: Object.freeze({ hx: -.05, hy: -.55, drop: -.05, front: -.1, back: .05, tail: .3, head: 1.25 }),
  orbs: Object.freeze({ hx: .1, hy: -.45, drop: 0, front: 0, back: 0, tail: .2, head: 1.3 }),
  lashWind: Object.freeze({ hx: -.15, hy: .1, drop: .15, front: .1, back: -.1, tail: 1, head: 1 }),
  lash: Object.freeze({ hx: .1, hy: 0, drop: .05, front: .15, back: -.15, tail: -1, head: 1 }),
  breathWind: Object.freeze({ hx: -.2, hy: -.2, drop: .1, front: .05, back: 0, tail: .3, head: 1.2 }),
  breath: Object.freeze({ hx: .3, hy: .25, drop: .15, front: .25, back: -.1, tail: .1, head: 1.15 }),
  cometWind: Object.freeze({ hx: .1, hy: .35, drop: .38, front: .3, back: -.25, tail: .6, head: 1.2 }),
  comet: Object.freeze({ hx: .45, hy: .2, drop: .2, front: .6, back: -.6, tail: -.4, head: 1.2 }),
  pounceWind: Object.freeze({ hx: .05, hy: .4, drop: .45, front: .2, back: -.05, tail: .8, head: 1 }),
  pounce: Object.freeze({ hx: .45, hy: -.1, drop: -.05, front: .75, back: -.7, tail: -.5, head: 1.1 }),
  land: Object.freeze({ hx: .2, hy: .35, drop: .3, front: .45, back: -.4, tail: .5, head: 1.1 }),
  darkWind: Object.freeze({ hx: 0, hy: .3, drop: .15, front: .1, back: 0, tail: -.3, head: .8 }),
  vanish: Object.freeze({ hx: 0, hy: .35, drop: .25, front: .1, back: 0, tail: -.4, head: .6 }),
  emerge: Object.freeze({ hx: .15, hy: -.4, drop: -.1, front: .1, back: 0, tail: .7, head: 1.25 }),
  eruptWind: Object.freeze({ hx: -.1, hy: -.5, drop: 0, front: -.05, back: .05, tail: .5, head: 1.2 }),
  plunge: Object.freeze({ hx: .55, hy: 1.15, drop: .3, front: .35, back: -.2, tail: .9, head: 1.15 }),
  hop: Object.freeze({ hx: .25, hy: -.15, drop: -.05, front: .55, back: -.55, tail: .6, head: 1 }),
  recover: Object.freeze({ hx: 0, hy: .1, drop: .08, front: .05, back: 0, tail: .1, head: 1 }),
});
// The pose of a lioness, from her attack's phase (she has no pose contract of her own).
const LIONESS_POSE = (e) => { const s = e.pack; if (!s?.attack) return "rest"; if (s.phase === "windup") return s.attack === "leapSlam" ? "pounceWind" : "biteWind"; return s.attack === "leapSlam" ? "pounce" : "bite"; };

// ---------------------------------------------------------------- the body
// The drawing's frame (tiles of the unit `u`; facing right; y down; the ground at 0): high withers over a deep chest, a lean waist, a
// round haunch; long legs jointed at the elbow and wrist (the knee and hock behind), solved to their paws; a neck that carries the head
// high and forward. The lioness has the same frame, leaner and lower, and a red lioness head of her own (Tim, 2026-12-07) instead of a sun.
// `back` the topline rump to withers, `under` the underline chest to buttock (the neck is laid between them from the head); `fore` and
// `hind` the leg segments, `foreW` / `hindW` their widths at each joint and the paw; `top` / `throat` where the neck meets the head.
export const SUN_FRAME = Object.freeze({
  lion: Object.freeze({
    back: [[-1.32, -1.42], [-1.22, -1.78], [-.85, -1.96], [-.3, -1.85], [.22, -1.9], [.62, -2.1]],
    under: [[1.2, -1.52], [1.1, -1.12], [.72, -.97], [.2, -1.1], [-.35, -1.26], [-.78, -1.14], [-1.16, -1.16]],
    shoulder: [.66, -1.5], hip: [-.9, -1.56], head: [1.45, -2.5], tail: [-1.22, -1.72], top: [-.2, -.2], throat: [.12, .26],
    fore: [.6, .58, .14], hind: [.62, .58, .4], foreW: [.42, .3, .19, .19], hindW: [.56, .34, .18, .17], paw: [.22, .11], tailW: [.14, .07], tailLen: 1.5,
    muscle: Object.freeze({ shoulder: [.62, -1.6, .46, .52], haunch: [-.86, -1.58, .5, .5] }),
  }),
  lioness: Object.freeze({
    back: [[-1.16, -1.26], [-1.08, -1.52], [-.76, -1.63], [-.25, -1.53], [.25, -1.57], [.56, -1.7]],
    under: [[.98, -1.3], [.92, -1.0], [.6, -.9], [.16, -1.0], [-.35, -1.1], [-.72, -1.0], [-1.02, -1.04]],
    shoulder: [.56, -1.24], hip: [-.8, -1.3], head: [1.3, -1.86], tail: [-1.08, -1.5], top: [-.16, -.12], throat: [.08, .18],
    fore: [.5, .5, .12], hind: [.52, .48, .34], foreW: [.32, .23, .14, .14], hindW: [.44, .27, .14, .13], paw: [.17, .085], tailW: [.1, .05], tailLen: 1.35,
    muscle: Object.freeze({ shoulder: [.55, -1.32, .36, .4], haunch: [-.76, -1.34, .4, .4] }),
  }),
});
// The lioness's head (Tim, 2026-12-07: a real lioness head, red, no mane; a deeper red toward a dark muzzle; a jaw that opens to bite).
const LIONESS_HEAD = Object.freeze({ r: .299, muzzle: [.299, .081, .218, .149], jaw: [.23, .196, .196, .086], ear: .161, eye: [.092, -.057, .046], nose: [.437, .034, .063], eyeC: "#ffb02e",
  red: "#c4261c", deep: "#8e1410", snout: "#5a0e0c", noseC: "#1c0606", tooth: "#f3e6c8" });

const P = { hx: 0, hy: 0, drop: 0, front: 0, back: 0, tail: 0, head: 1 };
function poseOf(name) { return SUN_POSES[name] || SUN_POSES.rest; }
function blendPose(e, lioness) { const q = poseOf(lioness ? LIONESS_POSE(e) : (e.sunPose || "rest")); for (const k in P) P[k] = q[k]; return P; }
// Module scratch (nothing allocated per draw): the torso outline's points, the legs' joints.
const PTS = new Float64Array(64); let NPT = 0;
const LEG = new Float64Array(16), JNT = new Float64Array(2), HEAD = { x: 0, y: 0 }, TAILP = new Float64Array(20), TIP = { x: 0, y: 0 };
const push = (x, y) => { PTS[NPT * 2] = x; PTS[NPT * 2 + 1] = y; NPT++; };
// A closed smooth curve through PTS (Catmull-Rom as Béziers), in units of u.
function smoothClosed(ctx, u) {
  const n = NPT, X = (i) => PTS[((i + n) % n) * 2] * u, Y = (i) => PTS[((i + n) % n) * 2 + 1] * u;
  ctx.moveTo(X(0), Y(0));
  for (let i = 0; i < n; i++) ctx.bezierCurveTo(X(i) + (X(i + 1) - X(i - 1)) / 6, Y(i) + (Y(i + 1) - Y(i - 1)) / 6, X(i + 1) - (X(i + 2) - X(i)) / 6, Y(i + 1) - (Y(i + 2) - Y(i)) / 6, X(i + 1), Y(i + 1));
  ctx.closePath();
}
// The torso and neck as one outline: the topline, up the neck's crest to the head, down the throat, the underline back to the rump.
function torsoPoints(F, dy, hx, hy) {
  NPT = 0; for (const p of F.back) push(p[0], p[1] + dy);
  const w = F.back[F.back.length - 1], tx = hx + F.top[0], ty = hy + F.top[1], bx = hx + F.throat[0], by = hy + F.throat[1], c = F.under[0];
  push(w[0] + (tx - w[0]) * .5, w[1] + dy + (ty - w[1] - dy) * .5 - .06); push(tx, ty); push(bx, by); push((bx + c[0]) / 2 + .05, (by + c[1] + dy) / 2);
  for (const p of F.under) push(p[0], p[1] + dy);
}
// Two-bone IK in the drawing's plane: from (ax, ay) to (bx, by) with segments l1, l2; `pole` +1 bends the joint back, -1 forward.
function ik(ax, ay, bx, by, l1, l2, pole) {
  let dx = bx - ax, dy = by - ay; const raw = Math.hypot(dx, dy) || 1e-6, d = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, raw)); dx /= raw; dy /= raw;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  JNT[0] = ax + dx * a - dy * h * pole; JNT[1] = ay + dy * a + dx * h * pole;
}
// A leg's joints into LEG (top, middle joint, low joint, paw: x, y each). Forelegs bend the elbow back, hind legs the knee forward.
function legJoints(F, hind, x, y, px, py) {
  const L = hind ? F.hind : F.fore, lx = px + (hind ? -.16 : -.04), ly = py - L[2];
  ik(x, y, lx, ly, L[0], L[1], hind ? -1 : 1);
  LEG[0] = x; LEG[1] = y; LEG[2] = JNT[0]; LEG[3] = JNT[1]; LEG[4] = lx; LEG[5] = ly; LEG[6] = px; LEG[7] = py;
}
// The leg as one tapered shape: offsets either side of the joints, round at each joint, and the paw.
function legShape(ctx, F, hind, u, grow) {
  const W = hind ? F.hindW : F.foreW, g = grow / u;
  ctx.beginPath();
  for (let side = 0; side < 2; side++) {
    for (let k = 0; k < 4; k++) { const i = side ? 3 - k : k, i0 = Math.max(0, i - 1), i1 = Math.min(3, i + 1);
      let dx = LEG[i1 * 2] - LEG[i0 * 2], dy = LEG[i1 * 2 + 1] - LEG[i0 * 2 + 1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
      const w = W[i] / 2 + g, sx = -dy * w * (side ? -1 : 1), sy = dx * w * (side ? -1 : 1);
      if (!side && !k) ctx.moveTo((LEG[i * 2] + sx) * u, (LEG[i * 2 + 1] + sy) * u); else ctx.lineTo((LEG[i * 2] + sx) * u, (LEG[i * 2 + 1] + sy) * u); }
  }
  ctx.closePath(); ctx.fill(); ctx.beginPath(); // (each part filled on its own: windings never cancel)
  for (let i = 1; i < 3; i++) { ctx.moveTo((LEG[i * 2] + W[i] / 2 + g) * u, LEG[i * 2 + 1] * u); ctx.arc(LEG[i * 2] * u, LEG[i * 2 + 1] * u, (W[i] / 2 + g) * u, 0, TAU); }
  const pw = F.paw; ctx.moveTo((LEG[6] + .06 + pw[0] + g) * u, (LEG[7] - pw[1]) * u); ctx.ellipse((LEG[6] + .06) * u, (LEG[7] - pw[1]) * u, (pw[0] + g) * u, (pw[1] + g) * u, 0, 0, TAU);
}
// The tail as a tapered shape through a quadratic from its root, raised (1: coiled high) or swept low and forward (-1); TIP is its end.
function tailShape(ctx, F, u, dy, raise, sway, dead, grow) {
  const x0 = F.tail[0], y0 = F.tail[1] + dy, tl = F.tailLen, g = grow / u;
  let mx = x0 - tl * .55, my = y0 + .5 - raise * .5 + sway * .1, ex = x0 - tl * (.85 - Math.max(0, -raise) * .4) + Math.max(0, -raise) * tl * 1.2, ey = y0 - .25 - raise * .75 + sway * .15;
  if (dead) { mx = x0 - tl * .5; my = -.12; ex = x0 - tl * 1.05; ey = -.1; }
  const n = 9; for (let i = 0; i <= n; i++) { const k = i / n, a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, c = k * k; TAILP[i * 2] = a * x0 + b * mx + c * ex; TAILP[i * 2 + 1] = a * y0 + b * my + c * ey; }
  TIP.x = ex; TIP.y = ey;
  ctx.beginPath();
  for (let side = 0; side < 2; side++) for (let k = 0; k <= n; k++) { const i = side ? n - k : k, i0 = Math.max(0, i - 1), i1 = Math.min(n, i + 1);
    let dx = TAILP[i1 * 2] - TAILP[i0 * 2], ddy = TAILP[i1 * 2 + 1] - TAILP[i0 * 2 + 1]; const l = Math.hypot(dx, ddy) || 1; dx /= l; ddy /= l;
    const w = (F.tailW[0] + (F.tailW[1] - F.tailW[0]) * i / n) / 2 + g, sg = side ? -1 : 1;
    if (!side && !k) ctx.moveTo((TAILP[i * 2] - ddy * w * sg) * u, (TAILP[i * 2 + 1] + dx * w * sg) * u); else ctx.lineTo((TAILP[i * 2] - ddy * w * sg) * u, (TAILP[i * 2 + 1] + dx * w * sg) * u); }
  ctx.closePath();
}
// The lioness's head at (x, y) (unit u, facing right): skull, ears, muzzle, the jaw open by `bite` (0..1). `grow` the outline pass.
function lionessHeadShape(ctx, x, y, u, bite, grow) {
  const H = LIONESS_HEAD, g = grow / u, r = H.r + g, m = H.muzzle, j = H.jaw;
  ctx.beginPath();
  ctx.moveTo((x + r) * u, y * u); ctx.arc(x * u, y * u, r * u, 0, TAU);
  for (let q = 0; q < 2; q++) { const ex = q ? .06 : -.1, k = q ? .9 : 1; const bx = x + ex, by = y - H.r * .8; ctx.moveTo((bx - .09 * k - g) * u, (by + .04) * u); ctx.lineTo((bx - .02) * u, (by - H.ear * k - g * 1.5) * u); ctx.lineTo((bx + .08 * k + g) * u, (by + .05) * u); ctx.closePath(); }
  ctx.moveTo((x + m[0] + m[2] + g) * u, (y + m[1]) * u); ctx.ellipse((x + m[0]) * u, (y + m[1]) * u, (m[2] + g) * u, (m[3] + g) * u, -.12, 0, TAU);
  const ja = bite * .55; ctx.moveTo((x + .02) * u, (y + j[1] * .6) * u); ctx.ellipse((x + j[0] * Math.cos(ja)) * u, (y + j[1] + j[0] * Math.sin(ja) * .9) * u, (j[2] + g) * u, (j[3] + g) * u, ja, 0, TAU);
}
function drawLionessHead(ctx, x, y, u, bite, ow, dead, voidK) {
  const H = LIONESS_HEAD, m = H.muzzle, j = H.jaw, ja = bite * .55;
  ctx.fillStyle = A.outline; lionessHeadShape(ctx, x, y, u, bite, ow); ctx.fill();
  if (bite > .2) { ctx.fillStyle = "#2a0606"; ctx.beginPath(); ctx.ellipse((x + .26) * u, (y + .15 + bite * .06) * u, .13 * u, (.04 + bite * .07) * u, ja * .5, 0, TAU); ctx.fill(); } // the open mouth
  const gr = ctx.createRadialGradient((x - .05) * u, (y - .08) * u, .02 * u, (x + .1) * u, y * u, .5 * u); gr.addColorStop(0, "#e2402c"); gr.addColorStop(.55, H.red); gr.addColorStop(1, H.deep);
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x * u, y * u, H.r * u, 0, TAU); ctx.fill();
  for (let q = 0; q < 2; q++) { const ex = q ? .06 : -.1, k = q ? .9 : 1; const bx = x + ex, by = y - H.r * .8; ctx.fillStyle = k < 1 ? H.red : H.deep; ctx.beginPath(); ctx.moveTo((bx - .09 * k) * u, (by + .04) * u); ctx.lineTo((bx - .02) * u, (by - H.ear * k) * u); ctx.lineTo((bx + .08 * k) * u, (by + .05) * u); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = H.deep; ctx.beginPath(); ctx.ellipse((x + j[0] * Math.cos(ja)) * u, (y + j[1] + j[0] * Math.sin(ja) * .9) * u, j[2] * u, j[3] * u, ja, 0, TAU); ctx.fill();
  if (bite > .2) { ctx.fillStyle = H.tooth; ctx.beginPath(); ctx.moveTo((x + .3) * u, (y + .14) * u); ctx.lineTo((x + .33) * u, (y + .22) * u); ctx.lineTo((x + .36) * u, (y + .14) * u); ctx.fill(); }
  const mg = ctx.createLinearGradient((x + .1) * u, 0, (x + .42) * u, 0); mg.addColorStop(0, H.red); mg.addColorStop(1, H.snout);
  ctx.fillStyle = mg; ctx.beginPath(); ctx.ellipse((x + m[0]) * u, (y + m[1]) * u, m[2] * u, m[3] * u, -.12, 0, TAU); ctx.fill();
  ctx.fillStyle = H.noseC; ctx.beginPath(); ctx.ellipse((x + H.nose[0]) * u, (y + H.nose[1]) * u, H.nose[2] * u, H.nose[2] * .75 * u, 0, 0, TAU); ctx.fill();
  if (!dead) { ctx.fillStyle = H.eyeC; ctx.beginPath(); ctx.ellipse((x + H.eye[0]) * u, (y + H.eye[1]) * u, H.eye[2] * u, H.eye[2] * .6 * u, -.2, 0, TAU); ctx.fill(); }
  else { ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo((x + H.eye[0] - .04) * u, (y + H.eye[1]) * u); ctx.lineTo((x + H.eye[0] + .04) * u, (y + H.eye[1]) * u); ctx.stroke(); }
  if (voidK > 0) { ctx.globalAlpha *= .35 * voidK; ctx.fillStyle = A.voidInk + "1)"; ctx.beginPath(); ctx.arc((x - .06) * u, (y - .04) * u, H.r * .9 * u, Math.PI, TAU); ctx.fill(); }
}
// A colour between two #rrggbb colours (the legs darkening with the void). A short string per call: only while void-touched.
const VOID_LEG = "#1a0c22";
function mixHex(a, b, k) { if (!(k > 0)) return a; k = Math.min(1, k); const c = (i) => Math.round(parseInt(a.substr(i, 2), 16) * (1 - k) + parseInt(b.substr(i, 2), 16) * k).toString(16).padStart(2, "0"); return "#" + c(1) + c(3) + c(5); }
function legGrad(ctx, u, top, bot, c0, c1) { const g = ctx.createLinearGradient(0, top * u, 0, bot * u); g.addColorStop(0, c0); g.addColorStop(1, c1); return g; }
// The legs' state for one draw (set by drawSunTitan; module scratch), the paw's place (PAW), and one leg drawn.
const LS = { F: null, dead: false, inAir: false, front: 0, back: 0, move: 0, cyc: 0, sx: 0, sy: 0, hx: 0, hy: 0, u: 1 }, PAW = new Float64Array(2);
// The paws: planted under the shoulder and hip, spread by the pose, striding while it walks; in the air reaching and trailing; dead, sprawled.
function pawAt(hind, near) {
  const F = LS.F, ph = LS.cyc + (hind ? Math.PI : 0) + (near ? 0 : Math.PI * .5), st = Math.sin(ph) * .32 * LS.move, lift = Math.max(0, Math.cos(ph)) * .16 * LS.move;
  if (LS.dead) { PAW[0] = hind ? LS.hx - .95 - (near ? 0 : .25) : LS.sx + .95 + (near ? 0 : .25); PAW[1] = -.08; return; }
  if (LS.inAir) { const L = hind ? F.hind : F.fore, reach = L[0] + L[1] + L[2];
    if (hind) { PAW[0] = LS.hx - .25 + Math.min(0, LS.back) * .9 - (near ? 0 : .12); PAW[1] = LS.hy + reach * .72; } else { PAW[0] = LS.sx + .2 + Math.max(0, LS.front) * .8 + (near ? 0 : .1); PAW[1] = LS.sy + reach * .7; } return; }
  if (hind) PAW[0] = LS.hx + .06 + LS.back * .7 - st - (near ? 0 : .14); else PAW[0] = LS.sx + .04 + LS.front * .7 + st + (near ? 0 : .12); PAW[1] = -lift;
}
function drawLeg(ctx, hind, near, grow, col) {
  pawAt(hind, near); legJoints(LS.F, hind, hind ? LS.hx + (near ? 0 : .08) : LS.sx - (near ? 0 : .06), hind ? LS.hy : LS.sy, PAW[0], PAW[1]); ctx.fillStyle = col; legShape(ctx, LS.F, hind, LS.u, grow); ctx.fill();
}
// Draws the lion (or a lioness). Returns true.
export function drawSunTitan(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  if (e.sunHidden && !e.dead) return true; // in its dark: nothing but the dark (drawSunDark)
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), lioness = e.kind !== "sunTitan", F = lioness ? SUN_FRAME.lioness : SUN_FRAME.lion;
  const fade = e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1, dead = !!e.dead, t = reduce ? 0 : now / 1000;
  const scale = lioness ? (Number(e.scale) || 1) * S.lioness : (Number(e.scale) || S.base) / S.base, u = s * scale * S.u, f = (e.facingX ?? 1) < 0 ? -1 : 1;
  const air = dead ? 0 : (Number(e.sunAir) || 0) * s, gx = (e.x + .5 + ox) * s, gy = (e.y + .72 + oy) * s, comet = lioness || dead ? 0 : Math.max(0, Math.min(1, Number(e.sunComet) || 0));
  const voidK = lioness ? .8 : e.sunVoidMax > 0 ? Math.max(0, Math.min(1, (Number(e.sunVoid) || 0) / e.sunVoidMax * 1.6)) : 0;
  const glow = lioness ? 0 : Math.max(0, Math.min(1.2, Number(e.sunGlow) || 0)), stun = Math.max(0, Math.min(1, Number(e.poiseBreak) || 0));
  // its shadow on the ground (stays down while it leaps)
  ctx.save(); ctx.globalAlpha = .28 * fade * (1 - comet * .5); ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(gx + (dead ? f * .2 * u : 0), gy, S.len * (dead ? .78 : .62) * u / Math.max(1, 1 + air / s * .25), .3 * u, 0, 0, TAU); ctx.fill(); ctx.restore();
  if (comet > 0) drawComet(ctx, e, gx, gy - air - 1.4 * u, u, comet, t, fade);
  if (comet >= .98) return true;
  const pose = blendPose(e, lioness), move = dead ? 0 : Math.max(0, Math.min(1, Number(e.sunMove) || 0)), cyc = reduce ? 0 : t * S.stride * (.6 + .6 * move);
  const breathe = reduce || dead ? 0 : Math.sin(t * 2.1) * .025, sway = reduce || dead ? 0 : Math.sin(t * 1.7);
  // the body's lift (drop lowers it; dead it lies on the ground) and the head's place
  const dy = dead ? .78 : pose.drop * .5 + breathe;
  if (dead) { HEAD.x = F.head[0] + .45; HEAD.y = lioness ? -LIONESS_HEAD.r - .02 : -S.orb * .9 - .02; }
  else { HEAD.x = F.head[0] + pose.hx * .9; HEAD.y = F.head[1] + pose.hy * .9 + dy * .8; }
  const bite = lioness ? (dead ? .25 : (e.pack?.attack && e.pack.phase !== "windup" ? 1 : 0)) : 0;
  ctx.save(); ctx.translate(gx, gy - air); if (stun > 0 && !reduce && !dead) ctx.rotate(Math.sin(t * 7) * .05 * stun);
  if (!lioness && e.sunTwist && !reduce && !dead) ctx.rotate(e.sunTwist * .35 * f);
  ctx.scale(f, 1); ctx.globalAlpha = fade * (1 - comet);
  const ow = Math.max(1.5, u * .065), sx = F.shoulder[0], sy = F.shoulder[1] + dy, hx = F.hip[0], hy = F.hip[1] + dy, inAir = air > s * .05;
  // the paws: planted under the shoulder and hip, spread by the pose, striding while it walks; in the air, reaching and trailing
  LS.F = F; LS.dead = dead; LS.inAir = inAir; LS.front = pose.front; LS.back = pose.back; LS.move = move; LS.cyc = cyc; LS.sx = sx; LS.sy = sy; LS.hx = hx; LS.hy = hy; LS.u = u;
  const leg = drawLeg;
  const raise = dead ? 0 : pose.tail + (Number(e.sunTail) || 0) * -1.6;
  // 1. the outline: every part filled a little larger in the outline colour (one seamless silhouette)
  for (let q = 0; q < 2; q++) { leg(ctx, q === 1, false, ow, A.outline); leg(ctx, q === 1, true, ow, A.outline); }
  tailShape(ctx, F, u, dy, raise, sway, dead, ow); ctx.fillStyle = A.outline; ctx.fill();
  torsoPoints(F, dy, HEAD.x, HEAD.y); ctx.beginPath(); smoothClosed(ctx, u); ctx.strokeStyle = A.outline; ctx.lineWidth = ow * 2; ctx.lineJoin = "round"; ctx.stroke(); ctx.fillStyle = A.outline; ctx.fill();
  // 2. the far legs (in shadow), the tail, the body, the near legs
    leg(ctx, false, false, 0, legGrad(ctx, u, sy, 0, mixHex(A.goldDeep, VOID_LEG, voidK * .6), mixHex(A.goldFar, VOID_LEG, voidK * .5))); leg(ctx, true, false, 0, legGrad(ctx, u, hy, 0, mixHex(A.goldDeep, VOID_LEG, voidK * .6), mixHex(A.goldFar, VOID_LEG, voidK * .5)));
  leg(ctx, false, true, 0, legGrad(ctx, u, sy, 0, mixHex(A.gold, VOID_LEG, voidK * .55), mixHex(A.goldDeep, VOID_LEG, voidK * .45))); leg(ctx, true, true, 0, legGrad(ctx, u, hy, 0, mixHex(A.gold, VOID_LEG, voidK * .55), mixHex(A.goldDeep, VOID_LEG, voidK * .45))); // the near legs: the body over their tops (one seamless shape)
  tailShape(ctx, F, u, dy, raise, sway, dead, 0); { const g = ctx.createLinearGradient(F.tail[0] * u, 0, TIP.x * u, 0); g.addColorStop(0, A.gold); g.addColorStop(.65, A.goldDeep); g.addColorStop(1, A.red); ctx.fillStyle = g; } ctx.fill();
  torsoPoints(F, dy, HEAD.x, HEAD.y); ctx.beginPath(); smoothClosed(ctx, u);
  { const top = F.back[2][1] + dy, bot = F.under[2][1] + dy, g = ctx.createLinearGradient(0, top * u, 0, bot * u); g.addColorStop(0, A.goldDeep); g.addColorStop(.3, A.gold); g.addColorStop(.7, A.gold); g.addColorStop(1, A.belly); ctx.fillStyle = g; } ctx.fill();
  // shading inside the body: the red along its topline, the shoulder's and haunch's muscle, the flank's flame marks, its shade underneath
  ctx.save(); ctx.clip();
  const al = ctx.globalAlpha, M = F.muscle;
  ctx.globalAlpha = al * .85; ctx.fillStyle = A.red; ctx.beginPath(); NPT = 0; for (const p of F.back) push(p[0], p[1] + dy - .02); for (let i = F.back.length - 1; i >= 0; i--) push(F.back[i][0], F.back[i][1] + dy + (lioness ? .07 : .1));
  smoothClosed(ctx, u); ctx.fill();
  for (let q = 0; q < 2; q++) { const m = q ? M.haunch : M.shoulder, mx = m[0], my = m[1] + dy, g = ctx.createRadialGradient((mx - .08) * u, (my - .12) * u, .05 * u, mx * u, my * u, m[2] * 1.2 * u);
    g.addColorStop(0, "rgba(255,236,160,.55)"); g.addColorStop(.7, "rgba(248,211,110,.12)"); g.addColorStop(1, "rgba(140,80,20,.28)"); ctx.globalAlpha = al; ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(mx * u, my * u, m[2] * u, m[3] * u, 0, 0, TAU); ctx.fill(); }
  { const g = ctx.createLinearGradient(0, (F.under[2][1] + dy - .25) * u, 0, (F.under[2][1] + dy) * u); g.addColorStop(0, "rgba(120,60,10,0)"); g.addColorStop(1, "rgba(120,60,10,.3)"); ctx.fillStyle = g; ctx.fillRect(-1.6 * u, (F.under[2][1] + dy - .3) * u, 3.2 * u, .4 * u); }
  if (!lioness) { ctx.globalAlpha = al * .9; ctx.fillStyle = A.red; for (let i = 0; i < 3; i++) { const x = -.3 + i * .3, y = -1.7 + dy + i * .03, h = .42 - i * .06; // flame licks up the flank
      ctx.beginPath(); ctx.moveTo((x - .08) * u, (y + h) * u); ctx.quadraticCurveTo((x - .1) * u, (y + h * .3) * u, (x - .02) * u, y * u); ctx.quadraticCurveTo((x + .03) * u, (y + h * .45) * u, (x + .08) * u, (y + h) * u); ctx.closePath(); ctx.fill(); } }
  if (voidK > 0) { const g = ctx.createLinearGradient(0, (F.back[2][1] + dy - .1) * u, 0, (F.under[2][1] + dy) * u); g.addColorStop(0, A.voidInk + (.9 * voidK) + ")"); g.addColorStop(.6, A.voidInk + (.45 * voidK) + ")"); g.addColorStop(1, A.voidInk + (.12 * voidK) + ")");
    ctx.globalAlpha = al; ctx.fillStyle = g; ctx.fillRect(-1.6 * u, -2.8 * u, 3.6 * u, 2.8 * u); }
  if (lioness) { const g = ctx.createRadialGradient(HEAD.x * u, HEAD.y * u, .1 * u, HEAD.x * u, HEAD.y * u, .75 * u); g.addColorStop(0, "rgba(196,38,28,.95)"); g.addColorStop(1, "rgba(196,38,28,0)"); // the gold neck reddening into her red head
    ctx.globalAlpha = al; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(HEAD.x * u, HEAD.y * u, .75 * u, 0, TAU); ctx.fill(); }
  ctx.restore();
  // the neck's ruff: flames along its crest up into the corona (the lion only)
  if (!lioness) { const w = F.back[F.back.length - 1], n = S.ruff, tx = HEAD.x + F.top[0], ty = HEAD.y + F.top[1];
    for (let i = 0; i < n; i++) { const k = (i + .5) / n, x = w[0] + (tx - w[0]) * k, y = w[1] + dy + (ty - w[1] - dy) * k, len = (.3 + .3 * k) * (dead ? .5 : 1 + (reduce ? 0 : .12 * Math.sin(t * 6 + i * 1.9))), a = -2.3 + k * .4;
      ctx.fillStyle = i % 2 ? A.coronaGold : A.coronaRed; ctx.globalAlpha = fade * (dead ? .5 : 1); ctx.beginPath(); ctx.moveTo((x - .07) * u, (y + .05) * u); ctx.quadraticCurveTo((x + Math.cos(a) * len * .5 + .03) * u, (y + Math.sin(a) * len * .5) * u, (x + Math.cos(a) * len) * u, (y + Math.sin(a) * len) * u); ctx.quadraticCurveTo((x + .04) * u, (y - .05) * u, (x + .09) * u, (y + .06) * u); ctx.closePath(); ctx.fill(); } ctx.globalAlpha = fade * (1 - comet); }
  // the tail's burning tuft
  flameTuft(ctx, TIP.x * u, TIP.y * u, (lioness ? .2 : .32) * u, t, dead ? .35 : 1);
  if (lioness) drawLionessHead(ctx, HEAD.x, HEAD.y, u, bite, ow, dead, voidK);
  // void smoke rising off the back
  if (voidK > 0 && !reduce && !dead) smoke(ctx, u, F.back[2][1] + dy + .3, t, voidK * fade, e.id);
  ctx.restore();
  // the lion's head: the solar orb (drawn unflipped, placed by the flipped frame)
  if (!lioness) { const hxW = gx + f * HEAD.x * u, hyW = gy - air + HEAD.y * u;
    drawOrb(ctx, hxW, hyW, u, 1, dead ? 0 : glow * pose.head, t, fade * (1 - comet), voidK, dead, false, reduce);
    if (!dead && e.sunPose === "breath") drawBreathStream(ctx, e, hxW, hyW, s, t, fade); }
  if (e.hitFlash > 0 && !dead) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2) * fade; ctx.fillStyle = "#fff6ea"; ctx.beginPath(); ctx.ellipse(gx, gy - air - 1.5 * u, S.len * .55 * u, .55 * u, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  return true;
}
// A burning tuft: red outer lobes, gold within, a hot core; flickering.
function flameTuft(ctx, x, y, r, t, k) {
  ctx.save(); ctx.globalCompositeOperation = "source-over";
  const lobes = 5;
  for (const [col, sc] of [[A.redDeep, 1.15], [A.red, 1], [A.ember, .78], [A.flame, .58], [A.flameHot, .32]]) {
    ctx.fillStyle = col; ctx.beginPath();
    for (let i = 0; i <= lobes * 2; i++) { const a = -Math.PI / 2 + (i / (lobes * 2) - .5) * Math.PI * 1.5, fl = i % 2 ? .55 : 1 + .25 * Math.sin(t * 13 + i * 1.7), rr = r * sc * fl * k;
      const X = x + Math.cos(a) * rr * .8, Y = y + Math.sin(a) * rr * (i % 2 ? 1 : 1.6) - r * .2; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
    ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
// Void smoke: `S.smoke` puffs rising off its back, looping.
function smoke(ctx, u, tBody, t, k, id) {
  const seed = (typeof id === "number" ? id : String(id).length) * .37;
  for (let i = 0; i < S.smoke; i++) { const ph = (t * .45 + i / S.smoke + seed) % 1, x = (-S.len * .45 + (i / (S.smoke - 1)) * S.len * .9 + Math.sin(t * 1.3 + i) * .1) * u, y = (tBody - .3 - ph * 1.2) * u, r = (.14 + ph * .22) * u;
    ctx.globalAlpha = k * (1 - ph) * .75; ctx.fillStyle = A.voidSmoke + "1)"; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
}
// The orb: its penumbra (a faint halo), the corona of flares (its mane: gold and red, longer as it charges), the white-hot core. No face.
function drawOrb(ctx, x, y, u, size, glow, t, alpha, voidK, dead, lioness, reduce) {
  if (!(alpha > 0)) return;
  const r = S.orb * u * size * (dead ? .92 : 1 + .1 * glow + (reduce ? 0 : .03 * Math.sin(t * 6))), reach = S.reach * u * size * (.75 + .55 * glow);
  ctx.save();
  if (dead) { // fallen: the sun gone ember-dark on its body, a faint corona still about it
    ctx.globalAlpha = alpha * .45; ctx.fillStyle = A.redDeep; for (let i = 0; i < S.flares; i++) { const a = (i + .5) / S.flares * TAU, len = r + reach * .45, w = r * .3;
      ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * .85 - Math.sin(a) * w, y + Math.sin(a) * r * .85 + Math.cos(a) * w); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.lineTo(x + Math.cos(a) * r * .85 + Math.sin(a) * w, y + Math.sin(a) * r * .85 - Math.cos(a) * w); ctx.closePath(); ctx.fill(); }
    ctx.globalAlpha = alpha; ctx.fillStyle = A.outline; ctx.beginPath(); ctx.arc(x, y, r * 1.06, 0, TAU); ctx.fill();
    const g = ctx.createRadialGradient(x - r * .25, y - r * .25, r * .1, x, y, r); g.addColorStop(0, A.ember); g.addColorStop(.5, A.redDeep); g.addColorStop(1, "#3a0a08");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.restore(); return; }
  // the penumbra
  const pen = ctx.createRadialGradient(x, y, r * .8, x, y, r + reach * 2.2); pen.addColorStop(0, A.penumbra + (.45 * alpha * (.5 + .5 * glow)) + ")"); pen.addColorStop(1, A.penumbra + "0)");
  ctx.fillStyle = pen; ctx.beginPath(); ctx.arc(x, y, r + reach * 2.2, 0, TAU); ctx.fill();
  if (voidK > 0) { ctx.globalAlpha = alpha * voidK * .7; ctx.strokeStyle = A.voidRim; ctx.lineWidth = Math.max(2, u * .08); ctx.beginPath(); ctx.arc(x, y, r + reach * .9, 0, TAU); ctx.stroke(); }
  // the corona: flares in two rings (red behind, gold in front), each a curved flame, slowly turning
  const n = lioness ? 8 : S.flares, spin = reduce ? 0 : t * .25;
  for (const ring of [0, 1]) { ctx.fillStyle = ring ? A.coronaGold : A.coronaRed; ctx.globalAlpha = alpha;
    for (let i = 0; i < n; i++) { const a = spin * (ring ? 1 : -.7) + (i + ring * .5) / n * TAU, len = (r + reach * (ring ? .8 : 1.05) * (.75 + .35 * Math.sin(t * 5 + i * 2.3 + ring))) , w = r * (ring ? .32 : .42), bend = .35 * Math.sin(t * 3 + i);
      const bx = x + Math.cos(a) * r * .8, by = y + Math.sin(a) * r * .8, tx = x + Math.cos(a + bend * .3) * len, ty = y + Math.sin(a + bend * .3) * len, px = -Math.sin(a) * w, py = Math.cos(a) * w;
      ctx.beginPath(); ctx.moveTo(bx + px, by + py); ctx.quadraticCurveTo(x + Math.cos(a + bend * .5) * len * .7 + px * .3, y + Math.sin(a + bend * .5) * len * .7 + py * .3, tx, ty); ctx.quadraticCurveTo(x + Math.cos(a - bend * .2) * len * .6 - px * .4, y + Math.sin(a - bend * .2) * len * .6 - py * .4, bx - px, by - py); ctx.closePath(); ctx.fill(); } }
  // the core: an outline ring (one silhouette with the body below), then white-hot, blinding as it charges
  ctx.globalAlpha = alpha; ctx.fillStyle = A.outline; ctx.beginPath(); ctx.arc(x, y, r * 1.06, 0, TAU); ctx.fill();
  const core = ctx.createRadialGradient(x - r * .2, y - r * .2, r * .1, x, y, r); core.addColorStop(0, A.core); core.addColorStop(.55, A.orb); core.addColorStop(1, voidK > .3 ? "#d08a20" : A.coronaGold);
  ctx.fillStyle = core; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  if (glow > .7) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha * Math.min(1, (glow - .7) * 2.2); const b = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4); b.addColorStop(0, "rgba(255,255,240,.95)"); b.addColorStop(1, "rgba(255,240,180,0)"); ctx.fillStyle = b; ctx.beginPath(); ctx.arc(x, y, r * 2.4, 0, TAU); ctx.fill(); }
  ctx.restore();
}
// The comet: a blazing head along its heading with a long tail behind.
function drawComet(ctx, e, x, y, u, k, t, fade) {
  const h = sunHeading(e), a = Math.atan2(h.y, h.x), len = 3.2 * u;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = fade * k;
  const g = ctx.createLinearGradient(-len, 0, u * .6, 0); g.addColorStop(0, "rgba(255,90,20,0)"); g.addColorStop(.6, "rgba(255,150,40,.75)"); g.addColorStop(1, "rgba(255,250,220,1)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(u * .75, 0); ctx.quadraticCurveTo(0, -u * .75, -len, -u * .12); ctx.lineTo(-len, u * .12); ctx.quadraticCurveTo(0, u * .75, u * .75, 0); ctx.fill();
  ctx.fillStyle = A.red; ctx.globalAlpha = fade * k * .7; for (let i = 0; i < 5; i++) { const ph = (t * 3 + i / 5) % 1; ctx.beginPath(); ctx.arc(-len * ph, Math.sin(i * 2.1 + t * 9) * u * .35 * ph, u * .1 * (1 - ph), 0, TAU); ctx.fill(); }
  ctx.globalAlpha = fade * k; ctx.fillStyle = A.core; ctx.beginPath(); ctx.arc(u * .2, 0, u * .42, 0, TAU); ctx.fill();
  ctx.restore();
}
// The flamethrower's stream from the orb along its heading (world space; SUN.breath.length), flickering blobs.
function drawBreathStream(ctx, e, x, y, s, t, fade) {
  const h = sunHeading(e), len = SUN.breath.length * s, half = SUN.breath.arc * Math.PI / 360;
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < S.breathBlobs; i++) { const ph = ((t * 2.4 + i / S.breathBlobs) % 1), d = ph * len, w = Math.tan(half) * d * .9 + s * .15, off = Math.sin(i * 2.7 + t * 11) * w * .5;
    const px = x + h.x * d - h.y * off, py = y + h.y * d * .7 + h.x * off * .7 + ph * s * .5; ctx.globalAlpha = fade * (1 - ph) * .85;
    ctx.fillStyle = ph < .25 ? A.flameHot : ph < .6 ? A.flame : A.red; ctx.beginPath(); ctx.arc(px, py, w * .55 + s * .1, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ---------------------------------------------------------------- its ground and air
// Fires, fang marks, bite marks in flight, suns, crescents, eruptions, bursts. `capture`: Close View's floor (only what lies on the ground).
export function drawSunGround(ctx, e, s, now = 0, { quiet = false, capture = false } = {}) {
  const F = e?.sunFx; if (!F) return false; const t = quiet ? 0 : now / 1000;
  const gx = (x) => (x + .5) * s, gy = (y) => (y + .72) * s;
  ctx.save(); ctx.lineCap = "round";
  // fires on the ground: a scorched ring, flickering tongues
  for (const q of F.flames) { if (!q.on) continue; const k = q.t / (q.life || 1), x = gx(q.x), y = gy(q.y), r = q.r * s, a = Math.max(0, Math.min(1, (1 - k) * 3)) * Math.min(1, q.t * 6);
    ctx.globalAlpha = a * .6; ctx.fillStyle = "#3a1208"; ctx.beginPath(); ctx.ellipse(x, y, r, r * .5, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = a * .85; ctx.fillStyle = A.red; ctx.beginPath(); ctx.ellipse(x, y, r * .85, r * .4, 0, 0, TAU); ctx.fill();
    if (!capture) for (let i = 0; i < 4; i++) { const ph = (t * 1.6 + i * .27 + q.x * .13) % 1, ox = Math.cos(i * 1.9 + q.y) * r * .45, h = s * (.25 + .35 * (1 - ph)) * (q.kind ? .8 : 1);
      ctx.globalAlpha = a * (1 - ph * .6); ctx.fillStyle = i % 2 ? A.flame : A.ember; ctx.beginPath(); ctx.moveTo(x + ox - s * .1, y); ctx.quadraticCurveTo(x + ox - s * .05, y - h * .6, x + ox + Math.sin(t * 9 + i) * s * .05, y - h); ctx.quadraticCurveTo(x + ox + s * .07, y - h * .5, x + ox + s * .1, y); ctx.closePath(); ctx.fill(); } }
  // the eruptions' warning glows (on the ground): growing, pulsing; then the burst
  for (const q of F.erupts) { if (!q.on || !q.armed) continue; const x = gx(q.x), y = gy(q.y), r = q.r * s;
    if (q.t < q.warn) { const k = q.t / q.warn; ctx.globalAlpha = .3 + .5 * k; ctx.fillStyle = "rgba(255,120,30,.35)"; ctx.beginPath(); ctx.ellipse(x, y, r * (.35 + .65 * k), r * .5 * (.35 + .65 * k), 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = A.flame; ctx.lineWidth = Math.max(2, s * .06); ctx.globalAlpha = .55 + .45 * Math.sin(t * 22); ctx.beginPath(); ctx.ellipse(x, y, r, r * .5, 0, 0, TAU); ctx.stroke(); continue; }
    if (capture) continue; const k = Math.min(1, (q.t - q.warn) / (q.live || .3)); ctx.globalAlpha = 1 - k * .7;
    const g = ctx.createLinearGradient(x, y, x, y - s * 3); g.addColorStop(0, A.flameHot); g.addColorStop(.5, A.flame); g.addColorStop(1, "rgba(200,40,20,0)"); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - r * .8, y); ctx.quadraticCurveTo(x - r * .3, y - s * 2 * (.5 + k), x, y - s * 3 * (.6 + .4 * k)); ctx.quadraticCurveTo(x + r * .3, y - s * 2 * (.5 + k), x + r * .8, y); ctx.closePath(); ctx.fill(); }
  if (!capture) {
    // fang marks in the air: curved slashes at head height, gold-white with a red edge; faint until they arm
    for (const q of F.fangs) { if (!q.on) continue; const k = q.t / (q.life || 1), armed = q.t >= SUN.bite.arm, ax = gx(q.x0), ay = gy(q.y0) - s * 1.1, bx = gx(q.x1), by = gy(q.y1) - s * 1.1;
      ctx.globalAlpha = (armed ? 1 : .45) * Math.max(0, 1 - k * k) * (q.spent ? .5 : 1); ctx.strokeStyle = A.red; ctx.lineWidth = Math.max(3, q.r * s * 1.3); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2 + s * .15, (ay + by) / 2 + s * .2, bx, by); ctx.stroke();
      ctx.strokeStyle = A.flameHot; ctx.lineWidth = Math.max(1.5, q.r * s * .5); ctx.stroke(); }
    // a launched bite mark: two arcs of glowing fangs closing on each other
    for (const q of F.shots) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y) - s * 1, a = Math.atan2(q.vy, q.vx), r = q.r * s * 1.4;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = .45; ctx.fillStyle = A.flame; ctx.beginPath(); ctx.ellipse(-r * .8, 0, r * 1.4, r * .5, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      for (const sd of [-1, 1]) { ctx.strokeStyle = A.red; ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.arc(0, sd * r * .15, r, sd < 0 ? Math.PI * 1.1 : Math.PI * .15, sd < 0 ? Math.PI * 1.85 : Math.PI * .9); ctx.stroke();
        ctx.fillStyle = A.flameHot; for (let i = 0; i < 4; i++) { const b = (sd < 0 ? Math.PI * 1.2 : Math.PI * .25) + i * .17 * Math.PI, fx = Math.cos(b) * r, fy = sd * r * .15 + Math.sin(b) * r; ctx.beginPath(); ctx.moveTo(fx - s * .04, fy); ctx.lineTo(fx * .7, fy * .7 - sd * s * .02); ctx.lineTo(fx + s * .04, fy); ctx.closePath(); ctx.fill(); } }
      ctx.restore(); }
    // small suns, their little coronas turning
    for (const q of F.orbs) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y) - s * .9, r = q.r * s;
      ctx.globalAlpha = .35; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(gx(q.x), gy(q.y), r * .8, r * .3, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = A.coronaRed; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 3; ctx.beginPath(); ctx.moveTo(x + Math.cos(a + .35) * r, y + Math.sin(a + .35) * r); ctx.lineTo(x + Math.cos(a) * r * 1.7, y + Math.sin(a) * r * 1.7); ctx.lineTo(x + Math.cos(a - .35) * r, y + Math.sin(a - .35) * r); ctx.fill(); }
      ctx.fillStyle = A.outline; ctx.beginPath(); ctx.arc(x, y, r * 1.06, 0, TAU); ctx.fill(); ctx.fillStyle = A.orb; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = A.core; ctx.beginPath(); ctx.arc(x - r * .2, y - r * .2, r * .5, 0, TAU); ctx.fill(); }
    // crescent shockwaves: standing up out of the ground (rising), running outward
    for (const q of F.waves) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y), rise = q.rise > 0 ? 1 - q.rise / SUN.pounce.rise : 1, h = s * 1.5 * rise, w = q.r * s * 2.2, a = Math.atan2(q.dy, q.dx), px = -Math.sin(a), py = Math.cos(a) * .5;
      ctx.globalAlpha = .9; ctx.fillStyle = A.flame; ctx.strokeStyle = A.red; ctx.lineWidth = Math.max(1.5, s * .05);
      ctx.beginPath(); ctx.moveTo(x - px * w, y - py * w); ctx.quadraticCurveTo(x + Math.cos(a) * s * .35, y + Math.sin(a) * s * .2 - h * 1.25, x + px * w, y + py * w); ctx.quadraticCurveTo(x + Math.cos(a) * s * .1, y - h * .55, x - px * w, y - py * w); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    for (const q of F.bursts) { if (!q.on) continue; const k = q.t / (q.total || 1), x = gx(q.x), y = gy(q.y), r = q.r * s * (.4 + .8 * k); ctx.globalAlpha = Math.max(0, 1 - k);
      if (q.kind === 4) { ctx.fillStyle = A.voidSmoke + ".8)"; for (let i = 0; i < 9; i++) { const a = i * 2.4, d = r * (.3 + .9 * k); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .5 - s * .6 * k, s * .22 * (1 - k * .5), 0, TAU); ctx.fill(); }
        ctx.strokeStyle = A.flameHot; ctx.lineWidth = Math.max(2, s * .1 * (1 - k)); ctx.beginPath(); ctx.ellipse(x, y - s * .5, r, r * .55, 0, 0, TAU); ctx.stroke(); continue; }
      ctx.strokeStyle = q.kind === 1 ? A.flameHot : q.kind === 3 ? A.goldLight : A.flame; ctx.lineWidth = Math.max(2, s * .09 * (1 - k)); ctx.beginPath(); ctx.ellipse(x, y - (q.kind === 1 ? s * .9 : 0), r, r * .55, 0, 0, TAU); ctx.stroke(); }
  }
  ctx.restore(); return true;
}
// Its darkness, over everything (the Wayfarer, creatures and the Titan itself): a near-opaque zone with a ragged, crawling edge.
export function drawSunDark(ctx, e, s, now = 0, { quiet = false } = {}) {
  const D = e?.sunFx?.dark, k = sunDarkLevel(D); if (!(k > 0)) return false;
  const t = quiet ? 0 : now / 1000, x = (D.x + .5) * s, y = (D.y + .6) * s, r = D.r * Math.max(.05, D.grow) * s, n = 28;
  ctx.save();
  ctx.globalAlpha = k * .55; ctx.fillStyle = A.darkEdge + "1)"; ctx.beginPath();
  for (let i = 0; i <= n; i++) { const a = i / n * TAU, rr = r * (1.08 + .06 * Math.sin(a * 5 + t * 1.3) + .04 * Math.sin(a * 9 - t * 2.1)); if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .72); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .72); }
  ctx.fill();
  ctx.globalAlpha = k * SUN.dark.opacity; ctx.fillStyle = A.dark + "1)"; ctx.beginPath();
  for (let i = 0; i <= n; i++) { const a = i / n * TAU, rr = r * (1 + .05 * Math.sin(a * 6 - t * 1.6) + .03 * Math.sin(a * 11 + t)); if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .72); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .72); }
  ctx.fill(); ctx.restore(); return true;
}
// The Nova Lion (its Echo): a cone of flame from the Wayfarer along the pour's aim.
export function drawNovaFlame(ctx, q, s, now = 0, quiet = false) {
  if (!q) return false; const t = quiet ? 0 : now / 1000, x = q.x * s, y = q.y * s + s * .1, len = SUN_ECHO.length * s, half = SUN_ECHO.arc * Math.PI / 360;
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 10; i++) { const ph = (t * 2.8 + i / 10) % 1, d = ph * len, w = Math.tan(half) * d * .85 + s * .1, off = Math.sin(i * 2.3 + t * 12) * w * .5;
    ctx.globalAlpha = (1 - ph) * .8; ctx.fillStyle = ph < .3 ? A.flameHot : ph < .65 ? A.flame : A.red; ctx.beginPath(); ctx.arc(x + q.ax * d - q.ay * off, y + q.ay * d + q.ax * off, w * .5 + s * .08, 0, TAU); ctx.fill(); }
  ctx.restore(); return true;
}
// The HUD's void icon: a dark sun with its stacks, the ring its time left.
export function drawSunVoidIcon(ctx, x, y, s, save, now = 0, quiet = false) {
  const n = sunVoidStacks(save); if (!(n > 0)) return false; const c = save.sunTitan.cripple, r = s * .26, k = Math.max(0, Math.min(1, (Number(c?.left) || 0) / CRIPPLE.duration)), pulse = quiet ? 1 : .94 + .06 * Math.sin(now / 150);
  ctx.save(); ctx.lineWidth = Math.max(2, r * .28); ctx.strokeStyle = "rgba(0,0,0,.5)"; ctx.beginPath(); ctx.arc(x, y, r * 1.3, 0, TAU); ctx.stroke();
  ctx.strokeStyle = A.voidRim; ctx.beginPath(); ctx.arc(x, y, r * 1.3, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
  ctx.fillStyle = A.coronaRed; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.beginPath(); ctx.moveTo(x + Math.cos(a + .3) * r * .7, y + Math.sin(a + .3) * r * .7); ctx.lineTo(x + Math.cos(a) * r * 1.05 * pulse, y + Math.sin(a) * r * 1.05 * pulse); ctx.lineTo(x + Math.cos(a - .3) * r * .7, y + Math.sin(a - .3) * r * .7); ctx.fill(); }
  ctx.fillStyle = "#120a1c"; ctx.beginPath(); ctx.arc(x, y, r * .72, 0, TAU); ctx.fill(); ctx.strokeStyle = A.voidRim; ctx.lineWidth = Math.max(1, r * .12); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.max(8, Math.round(r * .9))}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(n), x + r * 1.05, y + r * .95);
  ctx.restore(); return true;
}
