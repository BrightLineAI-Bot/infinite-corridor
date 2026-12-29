// Gnashmane (internal id `gnashmane`) in Standard View (Tim, 2026-12-29): a big red lion-bodied cat, low and long, elbows out; a
// heavy mane of dark-red fur shot through with pale quills that bristle up as it charges a move (e.gnashMane); a ridge of bony scutes
// from the mane along the back and down the tail to a flat paddle of plates; and where a lion's face should be, a long flat snout of pale
// bone under heavy brows, a dark gum line, crossing teeth and a lower jaw that opens (e.gnashJaw). It drops low and splayed to slither
// (e.gnashSplay), weaving side to side (e.gnashWeave), and rears up for the Mane Slam (e.gnashRear).
// Its ground: quills in flight, rocks in the air over the marks where they will land, their bursts, bites, the slither's furrows.
// Pure drawing: it reads the pose contract (gnashmane.ts) and the pools, keeps no state, and allocates nothing per frame beyond canvas
// calls (a few gradients). One seamless silhouette: every part's outline is filled first, then every part over it.
import { gnashRockAt } from "./gnashmane.js?v=r1524-731c23e63e73";

const TAU = Math.PI * 2;
export const GNASH_ART = Object.freeze({
  fur: "#b02c1e", furLight: "#d0472e", furDeep: "#741a12", furFar: "#5e140e", belly: "#c8653e", outline: "#2a0a06",
  mane: "#962216", maneDeep: "#5a120c", maneTip: "#c4442e", quill: "#e9dcc0", quillDeep: "#b8a684",
  bone: "#e4d8ba", boneShade: "#b9a985", boneDeep: "#8c7c5e", gum: "#4a1210", mouth: "#2a0606", tooth: "#fbf5e6", eye: "#ffb22e", claw: "#1c120e",
  scute: "#d8caa8", dust: "rgba(150,110,70,", rock: "#6d5a48", rockLight: "#9a8470", mark: "rgba(200,60,40,", burst: "#e8c890",
});
const A = GNASH_ART;
// Its drawn shape (presentation only; `base` its form scale × the boss form's 1.35; `u` the drawing's unit in tiles): `len` the body;
// `quills` the mane's quills; `scutes` the plates along its back; `teeth` along each jaw.
export const GNASH_SHAPE = Object.freeze({ base: 1.755, u: .78, len: 2.6, quills: 15, scutes: 9, tailScutes: 5, teeth: 7, stride: 9.5, splayDrop: .62, rearTilt: .55, weaveTilt: .12 });
const S = GNASH_SHAPE;
// The poses' body offsets (tiles of `u`; facing right): head forward/down, body drop, front and back leg spread, tail raise.
export const GNASH_POSES = Object.freeze({
  rest: Object.freeze({ hx: 0, hy: 0, drop: 0, front: 0, back: 0, tail: 0 }),
  biteWind: Object.freeze({ hx: -.3, hy: -.1, drop: .18, front: .15, back: -.1, tail: .3 }),
  bite: Object.freeze({ hx: .5, hy: .35, drop: .12, front: .45, back: -.35, tail: -.2 }),
  swipeWind: Object.freeze({ hx: -.15, hy: -.05, drop: .1, front: -.1, back: 0, tail: .4 }),
  swipeL: Object.freeze({ hx: .2, hy: .15, drop: .05, front: .7, back: -.15, tail: -.3 }),
  swipeR: Object.freeze({ hx: .25, hy: .1, drop: .05, front: .55, back: -.2, tail: .3 }),
  lungeWind: Object.freeze({ hx: -.1, hy: .3, drop: .38, front: .2, back: -.2, tail: .6 }),
  lunge: Object.freeze({ hx: .55, hy: .15, drop: .1, front: .75, back: -.65, tail: -.4 }),
  shakeWind: Object.freeze({ hx: -.2, hy: .2, drop: .2, front: .1, back: 0, tail: .5 }),
  shake: Object.freeze({ hx: 0, hy: .1, drop: .15, front: .1, back: 0, tail: .6 }),
  slamWind: Object.freeze({ hx: -.1, hy: -.2, drop: .15, front: 0, back: -.1, tail: .3 }),
  slamRear: Object.freeze({ hx: -.2, hy: -.4, drop: -.05, front: .35, back: .1, tail: -.4 }),
  slam: Object.freeze({ hx: .45, hy: .55, drop: .35, front: .55, back: -.3, tail: .7 }),
  slitherWind: Object.freeze({ hx: .1, hy: .35, drop: .5, front: .3, back: -.3, tail: .1 }),
  slither: Object.freeze({ hx: .35, hy: .45, drop: .55, front: .55, back: -.5, tail: -.1 }),
  slitherTurn: Object.freeze({ hx: -.1, hy: .35, drop: .5, front: .2, back: -.2, tail: .5 }),
  rocksWind: Object.freeze({ hx: -.3, hy: -.25, drop: .1, front: 0, back: 0, tail: .3 }),
  rocks: Object.freeze({ hx: .35, hy: -.1, drop: .05, front: .2, back: -.1, tail: .2 }),
  bashWind: Object.freeze({ hx: -.25, hy: .15, drop: .25, front: -.1, back: .1, tail: .4 }),
  bash: Object.freeze({ hx: .25, hy: .25, drop: .15, front: .5, back: -.4, tail: -.3 }),
  run: Object.freeze({ hx: .3, hy: .2, drop: .1, front: .5, back: -.5, tail: -.3 }),
  dart: Object.freeze({ hx: -.1, hy: 0, drop: -.05, front: -.4, back: .45, tail: .5 }),
  land: Object.freeze({ hx: .1, hy: .3, drop: .3, front: .3, back: -.25, tail: .4 }),
  recover: Object.freeze({ hx: 0, hy: .1, drop: .1, front: .05, back: 0, tail: .1 }),
  roar: Object.freeze({ hx: .2, hy: -.35, drop: .05, front: .25, back: -.1, tail: .7 }),
});
// The drawing's frame (tiles of `u`; facing right; y down; the ground at 0): a long low back, a deep chest, a lean waist; legs jointed
// at the elbow and wrist (knee and hock behind); a thick neck carrying the long head low and forward.
export const GNASH_FRAME = Object.freeze({
  back: [[-1.36, -1.22], [-1.2, -1.5], [-.75, -1.58], [-.2, -1.5], [.3, -1.6], [.7, -1.78]],
  under: [[1.18, -1.22], [1.06, -.86], [.62, -.74], [.1, -.86], [-.45, -1.0], [-.88, -.9], [-1.22, -.98]],
  shoulder: [.62, -1.2], hip: [-.92, -1.3], head: [1.5, -1.62], tail: [-1.3, -1.36], top: [-.28, -.24], throat: [0, .26],
  fore: [.52, .5, .12], hind: [.56, .5, .34], foreW: [.44, .32, .2, .2], hindW: [.56, .34, .19, .18], paw: [.24, .11], tailW: [.24, .08], tailLen: 1.9,
});
const F = GNASH_FRAME;
// The head (tiles of `u`, relative to the head point, facing right): the skull's contour from the back of the cranium over the crown and
// the brow, down the long flat snout to the nose and back along the gum line; the lower jaw's contour about its hinge (x forward, y down);
// how far it opens (radians at jaw 1); the gum line [x0, y0, x1, y1]; the brow's shade, the eye, the nostril.
export const GNASH_HEAD = Object.freeze({
  skull: [[-.3, .05], [-.32, -.11], [-.21, -.26], [-.03, -.31], [.13, -.27], [.25, -.19], [.5, -.145], [.78, -.115], [.96, -.085], [1.05, -.025], [1.01, .055], [.8, .075], [.5, .095], [.2, .115], [-.06, .15], [-.22, .13]],
  jaw: [[-.07, -.03], [.3, -.015], [.6, -.005], [.86, 0], [.93, .035], [.87, .085], [.6, .105], [.3, .135], [.05, .16], [-.09, .1]],
  hinge: [-.1, .1], jawLen: .88, open: .55, gum: [.06, .115, .96, .065], brow: [.1, -.19, .16, .07], eye: [.11, -.1, .056], nostril: [.95, -.05],
});
// The mane (tiles of `u`): the ruff's contour, each point [k (0 the withers, 1 the head), x, y, lock length]; locks per edge; how far the
// locks sweep back (and down, `back`); the mid layer's scale toward the ruff's centre; how much a bristle puffs the locks; how far the
// locks lag the stride; fur strands; the quills (the edges they root along, how deep inside the fur, their lift and sweep, their
// length [base, + bristle, shortest, + spread], their half width); the face locks round the skull (centre from the head point, radius,
// arc from/to, count, length, sweep).
export const GNASH_MANE = Object.freeze({
  ruff: [[1, -.12, -.3, .17], [.8, -.05, -.5, .22], [.5, 0, -.58, .26], [.2, -.06, -.44, .26], [0, -.26, -.12, .24], [0, -.3, .24, .22], [-.04, -.12, .6, .2], [.32, .02, .72, .19], [.7, .06, .54, .17], [1, -.06, .36, .14]],
  locks: 3, sweep: .95, back: Object.freeze([-1, .35]), inner: .8, puff: .3, lag: .18, strands: 18, strandLen: .3,
  quillEdges: Object.freeze([.6, 5]), quillRoot: .72, quillLift: Object.freeze([.95, 1.1]), quillSweep: .85, quillLen: Object.freeze([1, .55, .5, .22]), quillW: .032,
  face: Object.freeze({ at: Object.freeze([-.1, -.02]), r: .25, from: -1.75, to: 1.9, n: 9, width: .3, len: .24, sweep: 1.2 }),
});
const P = { hx: 0, hy: 0, drop: 0, front: 0, back: 0, tail: 0 };
// Its motion between poses (presentation only): each pose value eases to the new pose over `ease` seconds (the head and paws lead, the
// body follows, the tail trails); walking, the body bobs `bob` and the head keeps `headKeep` of it (the head steadies); the mane's locks
// lag the head's motion by `maneLag` (seconds of its velocity) up to `maneLagMax`.
export const GNASH_MOTION = Object.freeze({ ease: Object.freeze({ hx: .07, hy: .08, drop: .11, front: .06, back: .07, tail: .2 }), bob: .045, headKeep: .35, maneLag: .06, maneLagMax: .6, lagEase: .1 });
// Each Gnashmane's shown pose: one small array per beast (kept weakly: it goes with the beast), nothing per frame.
// [hx, hy, drop, front, back, tail, at (ms), head x, head y, head vx, head vy]
const LOOK = new WeakMap(), PK = ["hx", "hy", "drop", "front", "back", "tail"];
function lookOf(e) { let L = LOOK.get(e); if (!L) { L = new Float64Array(11); L[6] = NaN; LOOK.set(e, L); } return L; }
function blendPose(e, L, now) {
  const q = GNASH_POSES[e.gnashPose] || GNASH_POSES.rest, dt = (now - L[6]) / 1000, E = GNASH_MOTION.ease;
  for (let i = 0; i < 6; i++) { const k = PK[i], to = q[k]; L[i] = dt > 0 && dt < .5 ? L[i] + (to - L[i]) * (1 - Math.exp(-dt / E[k])) : dt === 0 ? L[i] : to; P[k] = L[i]; }
  return P;
}
// The head's velocity (tiles of u a second, eased), for the mane's lag. The first draw, or a long gap, starts it still.
function headLag(L, now, dead) {
  const dt = (now - L[6]) / 1000; L[6] = now;
  if (!(dt > 0 && dt < .5) || dead) { if (dt !== 0) { L[9] = 0; L[10] = 0; } } else { const k = 1 - Math.exp(-dt / GNASH_MOTION.lagEase); L[9] += ((HEAD.x - L[7]) / dt - L[9]) * k; L[10] += ((HEAD.y - L[8]) / dt - L[10]) * k; }
  L[7] = HEAD.x; L[8] = HEAD.y;
}
// Module scratch: the torso's points, the legs' joints, the tail's spine, the head's place, a rock's place.
const PTS = new Float64Array(64); let NPT = 0;
const LEG = new Float64Array(8), JNT = new Float64Array(2), HEAD = { x: 0, y: 0 }, TAILP = new Float64Array(24), TIP = { x: 0, y: 0, ax: -1, ay: 0 }, ROCK = { x: 0, y: 0, z: 0 };
const push = (x, y) => { PTS[NPT * 2] = x; PTS[NPT * 2 + 1] = y; NPT++; };
function smoothClosed(ctx, u) {
  const n = NPT;
  ctx.moveTo(PTS[0] * u, PTS[1] * u);
  for (let i = 0; i < n; i++) { const a = (i - 1 + n) % n, b = i, c = (i + 1) % n, d = (i + 2) % n;
    ctx.bezierCurveTo((PTS[b * 2] + (PTS[c * 2] - PTS[a * 2]) / 6) * u, (PTS[b * 2 + 1] + (PTS[c * 2 + 1] - PTS[a * 2 + 1]) / 6) * u, (PTS[c * 2] - (PTS[d * 2] - PTS[b * 2]) / 6) * u, (PTS[c * 2 + 1] - (PTS[d * 2 + 1] - PTS[b * 2 + 1]) / 6) * u, PTS[c * 2] * u, PTS[c * 2 + 1] * u); }
  ctx.closePath();
}
function torsoPoints(dy, hx, hy) {
  NPT = 0; for (const p of F.back) push(p[0], p[1] + dy);
  const w = F.back[F.back.length - 1], tx = hx + F.top[0], ty = hy + F.top[1], bx = hx + F.throat[0], by = hy + F.throat[1], c = F.under[0];
  push(w[0] + (tx - w[0]) * .5, w[1] + dy + (ty - w[1] - dy) * .5 - .1); push(tx, ty); push(bx, by); push((bx + c[0]) / 2 + .05, (by + c[1] + dy) / 2);
  for (const p of F.under) push(p[0], p[1] + dy);
}
function ik(ax, ay, bx, by, l1, l2, pole) {
  let dx = bx - ax, dy = by - ay; const raw = Math.sqrt(dx * dx + dy * dy) || 1e-6, d = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, raw)); dx /= raw; dy /= raw;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  JNT[0] = ax + dx * a - dy * h * pole; JNT[1] = ay + dy * a + dx * h * pole;
}
// The legs' state for one draw (module scratch).
const LS = { dead: false, inAir: false, front: 0, back: 0, move: 0, cyc: 0, splay: 0, sx: 0, sy: 0, hx: 0, hy: 0, u: 1 };
function legJoints(hind, near) {
  const L = hind ? F.hind : F.fore, ph = LS.cyc + (hind ? Math.PI : 0) + (near ? 0 : Math.PI * .5), st = Math.sin(ph) * .34 * LS.move, lift = Math.max(0, Math.cos(ph)) * .17 * LS.move;
  const x = hind ? LS.hx + (near ? 0 : .08) : LS.sx - (near ? 0 : .06), y = hind ? LS.hy : LS.sy; let px, py;
  if (LS.dead) { px = hind ? LS.hx - .95 - (near ? 0 : .25) : LS.sx + .95 + (near ? 0 : .25); py = -.08; }
  else if (LS.inAir) { const reach = L[0] + L[1] + L[2]; if (hind) { px = LS.hx - .3 + Math.min(0, LS.back) * .9 - (near ? 0 : .12); py = LS.hy + reach * .7; } else { px = LS.sx + .25 + Math.max(0, LS.front) * .8 + (near ? 0 : .1); py = LS.sy + reach * .68; } }
  else { // planted; splayed out wide (the slither) the paws reach far fore and aft
    const sp = LS.splay * (hind ? -.55 : .55);
    if (hind) px = LS.hx + .06 + LS.back * .7 - st - (near ? 0 : .14) + sp; else px = LS.sx + .04 + LS.front * .7 + st + (near ? 0 : .12) + sp; py = -lift; }
  const lx = px + (hind ? -.16 : -.04), ly = py - L[2];
  ik(x, y, lx, ly, L[0], L[1], hind ? -1 : 1);
  LEG[0] = x; LEG[1] = y; LEG[2] = JNT[0]; LEG[3] = JNT[1]; LEG[4] = lx; LEG[5] = ly; LEG[6] = px; LEG[7] = py;
}
function legShape(ctx, hind, u, grow) {
  const W = hind ? F.hindW : F.foreW, g = grow / u;
  ctx.beginPath();
  for (let side = 0; side < 2; side++) for (let k = 0; k < 4; k++) { const i = side ? 3 - k : k, i0 = Math.max(0, i - 1), i1 = Math.min(3, i + 1);
    let dx = LEG[i1 * 2] - LEG[i0 * 2], dy = LEG[i1 * 2 + 1] - LEG[i0 * 2 + 1]; const l = Math.sqrt(dx * dx + dy * dy) || 1; dx /= l; dy /= l;
    const w = W[i] / 2 + g, sx = -dy * w * (side ? -1 : 1), sy = dx * w * (side ? -1 : 1);
    if (!side && !k) ctx.moveTo((LEG[i * 2] + sx) * u, (LEG[i * 2 + 1] + sy) * u); else ctx.lineTo((LEG[i * 2] + sx) * u, (LEG[i * 2 + 1] + sy) * u); }
  ctx.closePath(); ctx.fill(); ctx.beginPath();
  for (let i = 1; i < 3; i++) { ctx.moveTo((LEG[i * 2] + W[i] / 2 + g) * u, LEG[i * 2 + 1] * u); ctx.arc(LEG[i * 2] * u, LEG[i * 2 + 1] * u, (W[i] / 2 + g) * u, 0, TAU); }
  const pw = F.paw; ctx.moveTo((LEG[6] + .06 + pw[0] + g) * u, (LEG[7] - pw[1]) * u); ctx.ellipse((LEG[6] + .06) * u, (LEG[7] - pw[1]) * u, (pw[0] + g) * u, (pw[1] + g) * u, 0, 0, TAU);
}
function drawLeg(ctx, hind, near, grow, col) { legJoints(hind, near); ctx.fillStyle = col; legShape(ctx, hind, LS.u, grow); ctx.fill(); }
function claws(ctx, hind, near, u) { legJoints(hind, near); const x = LEG[6] + .2, y = LEG[7]; ctx.fillStyle = A.claw; ctx.beginPath(); for (let i = 0; i < 3; i++) { const cx = x + i * .05 - .05; ctx.moveTo(cx * u, (y - .06) * u); ctx.lineTo((cx + .09) * u, (y + .01) * u); ctx.lineTo(cx * u, (y - .01) * u); } ctx.fill(); }
// The tail: a thick root tapering to a flat paddle, swept by `raise` (1 high, -1 low) and the slither's weave.
function tailSpine(dy, raise, sway, dead) {
  const x0 = F.tail[0], y0 = F.tail[1] + dy, tl = F.tailLen;
  let mx = x0 - tl * .5, my = y0 + .35 - raise * .45 + sway * .12, ex = x0 - tl * (.95 - Math.max(0, -raise) * .25), ey = y0 + .55 - raise * .85 + sway * .2;
  if (dead) { mx = x0 - tl * .5; my = -.14; ex = x0 - tl * 1.05; ey = -.1; }
  const n = 11; for (let i = 0; i <= n; i++) { const k = i / n, a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, c = k * k; TAILP[i * 2] = a * x0 + b * mx + c * ex; TAILP[i * 2 + 1] = a * y0 + b * my + c * ey; }
  TIP.x = ex; TIP.y = ey; const dx = ex - TAILP[(n - 1) * 2], ddy = ey - TAILP[(n - 1) * 2 + 1], l = Math.sqrt(dx * dx + ddy * ddy) || 1; TIP.ax = dx / l; TIP.ay = ddy / l;
}
function tailShape(ctx, u, grow) {
  const n = 11, g = grow / u; ctx.beginPath();
  for (let side = 0; side < 2; side++) for (let k = 0; k <= n; k++) { const i = side ? n - k : k, i0 = Math.max(0, i - 1), i1 = Math.min(n, i + 1);
    let dx = TAILP[i1 * 2] - TAILP[i0 * 2], ddy = TAILP[i1 * 2 + 1] - TAILP[i0 * 2 + 1]; const l = Math.sqrt(dx * dx + ddy * ddy) || 1; dx /= l; ddy /= l;
    const kk = i / n, w = (F.tailW[0] + (F.tailW[1] - F.tailW[0]) * kk) / 2 + (kk > .78 ? (kk - .78) * .45 : 0) + g, sg = side ? -1 : 1; // the paddle widens at the end
    if (!side && !k) ctx.moveTo((TAILP[i * 2] - ddy * w * sg) * u, (TAILP[i * 2 + 1] + dx * w * sg) * u); else ctx.lineTo((TAILP[i * 2] - ddy * w * sg) * u, (TAILP[i * 2 + 1] + dx * w * sg) * u); }
  ctx.closePath();
}
// A scute: a small bony plate standing up off the line at (x, y) along direction (ax, ay), `h` tall.
function scute(ctx, x, y, ax, ay, h, w, u) { const nx = ay, ny = -ax; ctx.moveTo((x - ax * w) * u, (y - ay * w) * u); ctx.lineTo((x + nx * h) * u, (y + ny * h) * u); ctx.lineTo((x + ax * w) * u, (y + ay * w) * u); ctx.closePath(); }
// ---------------------------------------------------------------- the head and the mane (one piece)
// The head is one bony skull: a domed cranium sitting inside the mane, a brow, and the long flat snout growing out of it, drawn as one
// smooth contour (GNASH_HEAD.skull, relative to HEAD, facing right); the lower jaw hangs from a hinge tucked into the cheek fur and opens
// by `jaw`. The mane is a ruff that wraps the neck and shoulders (GNASH_MANE.ruff: its contour from the forehead over the crest, down
// behind the shoulder and under the chest to the chin, each point blended from the withers to the head so it stretches with the neck),
// with locks off its edge swept back and down. Three layers of fur (deep, mid, lit) overlap so the edge reads as hair, the quills are
// rooted between the deep and the mid layer (the fur covers their roots), and a ring of face locks grows over the back of the skull.
const RUFF = new Float64Array(32), RC = { x: 0, y: 0 }; let NR = 0;
const MS = { bx: -1, by: .35, qx: -1, qy: .35, sway: 0, t: 0, cyc: 0, move: 0, bristle: 0, reduce: false };
function ruffPoints(dy) {
  const M = GNASH_MANE.ruff, w = F.back[F.back.length - 1], wx = w[0], wy = w[1] + dy; NR = M.length; let cx = 0, cy = 0;
  for (let i = 0; i < NR; i++) { const p = M[i], x = wx + (HEAD.x - wx) * p[0] + p[1], y = wy + (HEAD.y - wy) * p[0] + p[2]; RUFF[i * 2] = x; RUFF[i * 2 + 1] = y; cx += x; cy += y; }
  RC.x = cx / NR; RC.y = cy / NR;
}
// A lock's direction off an edge whose outward normal is (nx, ny): swept back by the mane's own weight (MS.bx, MS.by), lifted by the
// bristle, and swayed (lagging the stride). Written to LK.
const LK = { x: 0, y: 0 };
function lockDir(nx, ny, sweep, wob, stiff = false) {
  let x = nx + (stiff ? MS.qx : MS.bx) * sweep, y = ny + (stiff ? MS.qy : MS.by) * sweep; const l = Math.sqrt(x * x + y * y) || 1; x /= l; y /= l;
  const c = Math.cos(wob), s = Math.sin(wob); LK.x = x * c - y * s; LK.y = x * s + y * c;
}
// The ruff's path: its contour pulled toward its centre by `k`, `m` locks off each edge (the closing edge under the head has none),
// each `len` × the point's lock length.
function ruffPath(ctx, u, k, m, len, grow) {
  const G = GNASH_MANE; ctx.beginPath();
  for (let i = 0; i < NR - 1; i++) {
    const ax = RC.x + (RUFF[i * 2] - RC.x) * k, ay = RC.y + (RUFF[i * 2 + 1] - RC.y) * k, bx = RC.x + (RUFF[i * 2 + 2] - RC.x) * k, by = RC.y + (RUFF[i * 2 + 3] - RC.y) * k;
    let nx = -(by - ay), ny = bx - ax; const nl = Math.sqrt(nx * nx + ny * ny) || 1; nx /= nl; ny /= nl;
    const L0 = G.ruff[i][3] * len * (1 + G.puff * MS.bristle);
    if (!i) ctx.moveTo((ax + nx * grow) * u, (ay + ny * grow) * u);
    for (let q = 0; q < m; q++) {
      const t0 = q / m, t1 = (q + 1) / m, x0 = ax + (bx - ax) * t0, y0 = ay + (by - ay) * t0, x1 = ax + (bx - ax) * t1, y1 = ay + (by - ay) * t1, mx = (x0 + x1) / 2, my = (y0 + y1) / 2, h = (i * 7 + q * 5) % 4;
      const L = L0 * (.72 + .12 * h) + grow, wob = MS.reduce ? 0 : MS.sway * Math.sin(MS.t * 2.1 + i * 1.3 + q * .9) + MS.move * G.lag * Math.sin(MS.cyc - 1.1 - i * .25);
      lockDir(nx, ny, G.sweep, wob); const tx = mx + LK.x * L, ty = my + LK.y * L;
      ctx.quadraticCurveTo((x0 + (tx - x0) * .45 + nx * L * .28) * u, (y0 + (ty - y0) * .45 + ny * L * .28) * u, tx * u, ty * u);
      ctx.quadraticCurveTo((tx + (x1 - tx) * .55 + nx * L * .08) * u, (ty + (y1 - ty) * .55 + ny * L * .08) * u, (x1 + nx * grow) * u, (y1 + ny * grow) * u);
    }
  }
  ctx.closePath();
}
// The mane's fill: the deep layer, the quills rooted in it, the lit mid layer over their roots, the highlights along the crest.
function drawMane(ctx, u, t, dead) {
  const G = GNASH_MANE, b = MS.bristle;
  ctx.fillStyle = A.maneDeep; ruffPath(ctx, u, 1, G.locks, 1, 0); ctx.fill();
  // the quills: rooted inside the fur along the crest and the withers, swept back, standing up and out as it bristles
  const lenK = dead ? .7 : G.quillLen[0] + G.quillLen[1] * b, Q = S.quills, e0 = G.quillEdges[0], span = G.quillEdges[1] - e0;
  for (let pass = 0; pass < 2; pass++) { ctx.fillStyle = pass ? A.quill : A.outline; ctx.beginPath();
    for (let i = 0; i < Q; i++) { const f = e0 + (i + .5) / Q * span, e = Math.min(NR - 2, Math.floor(f)), r = f - e;
      const px = RUFF[e * 2] + (RUFF[e * 2 + 2] - RUFF[e * 2]) * r, py = RUFF[e * 2 + 1] + (RUFF[e * 2 + 3] - RUFF[e * 2 + 1]) * r, rx = RC.x + (px - RC.x) * G.quillRoot, ry = RC.y + (py - RC.y) * G.quillRoot;
      let nx = -(RUFF[e * 2 + 3] - RUFF[e * 2 + 1]), ny = RUFF[e * 2 + 2] - RUFF[e * 2]; const nl = Math.sqrt(nx * nx + ny * ny) || 1; nx /= nl; ny /= nl;
      const wob = MS.reduce || dead ? 0 : .06 * Math.sin(MS.t * (6 + 10 * b) + i * 1.7) * (.3 + b) + MS.move * G.lag * .6 * Math.sin(MS.cyc - 1.4 - f * .3);
      lockDir(nx * (G.quillLift[0] + G.quillLift[1] * b), ny * (G.quillLift[0] + G.quillLift[1] * b), G.quillSweep * (1 - .55 * b), wob, true); // quills are stiff: they do not stream back in a lunge
      const len = (G.quillLen[2] + G.quillLen[3] * ((i * 5) % 4) / 3) * lenK, tx = rx + LK.x * len, ty = ry + LK.y * len, w = (pass ? 1 : 1.7) * G.quillW;
      ctx.moveTo((rx - LK.y * w) * u, (ry + LK.x * w) * u); ctx.lineTo((tx + (pass ? 0 : LK.x * .03)) * u, (ty + (pass ? 0 : LK.y * .03)) * u); ctx.lineTo((rx + LK.y * w) * u, (ry - LK.x * w) * u); }
    ctx.fill(); }
  // the mid layer (one lock more per edge, so its tips fall between the deep layer's), lit from above
  { const g = ctx.createLinearGradient(0, (RC.y - 1) * u, 0, (RC.y + .8) * u); g.addColorStop(0, A.maneTip); g.addColorStop(.45, A.mane); g.addColorStop(1, A.maneDeep); ctx.fillStyle = g; }
  ruffPath(ctx, u, G.inner, G.locks + 1, .8, 0); ctx.fill();
  // strands: the fur's flow, back from the face
  ctx.strokeStyle = A.maneDeep; ctx.lineWidth = Math.max(1, u * .022); ctx.lineCap = "round"; ctx.beginPath();
  for (let i = 0; i < G.strands; i++) { const e = i % (NR - 1), r = .2 + .6 * ((i * 3) % 5) / 4, k = .5 + .2 * ((i * 7) % 3) / 2;
    const ax = RUFF[e * 2], ay = RUFF[e * 2 + 1], bx = RUFF[e * 2 + 2], by = RUFF[e * 2 + 3], px = ax + (bx - ax) * r, py = ay + (by - ay) * r, x0 = RC.x + (px - RC.x) * k, y0 = RC.y + (py - RC.y) * k;
    let nx = -(by - ay), ny = bx - ax; const nl = Math.sqrt(nx * nx + ny * ny) || 1; nx /= nl; ny /= nl; lockDir(nx * .6, ny * .6, G.sweep * 1.3, 0);
    const L = G.strandLen * (.8 + .4 * (i % 2)), x1 = x0 + LK.x * L, y1 = y0 + LK.y * L;
    ctx.moveTo(x0 * u, y0 * u); ctx.quadraticCurveTo((x0 + LK.x * L * .5 + nx * L * .2) * u, (y0 + LK.y * L * .5 + ny * L * .2) * u, x1 * u, y1 * u); }
  ctx.stroke(); ctx.lineCap = "butt";
}
// The face locks: a ring of fur over the back of the skull and the jaw's hinge, so the skull sits in the mane. Drawn after the head.
function drawFaceRuff(ctx, u, t) {
  const R = GNASH_MANE.face, cx = HEAD.x + R.at[0], cy = HEAD.y + R.at[1], n = R.n;
  { const g = ctx.createLinearGradient(0, (cy - R.r - R.len) * u, 0, (cy + R.r + R.len) * u); g.addColorStop(0, A.maneTip); g.addColorStop(.5, A.mane); g.addColorStop(1, A.maneDeep); ctx.fillStyle = g; }
  ctx.beginPath(); ctx.moveTo(cx * u, cy * u); ctx.arc(cx * u, cy * u, R.r * u, R.to, R.from + TAU, false); ctx.closePath(); ctx.fill(); ctx.beginPath(); // the fur under the locks
  for (let i = 0; i < n; i++) { const k = i / (n - 1), a = R.from - k * (TAU - R.from + R.to), c = Math.cos(a), s = Math.sin(a), d = R.width;
    const bx0 = cx + Math.cos(a - d) * R.r * .82, by0 = cy + Math.sin(a - d) * R.r * .82, bx1 = cx + Math.cos(a + d) * R.r * .82, by1 = cy + Math.sin(a + d) * R.r * .82;
    const wob = MS.reduce ? 0 : MS.sway * .8 * Math.sin(MS.t * 2.4 + i * 1.1) + MS.move * GNASH_MANE.lag * Math.sin(MS.cyc - .8 - k);
    lockDir(c, s, R.sweep, wob); const L = R.len * (.8 + .1 * (i % 3)) * (1 + .5 * GNASH_MANE.puff * MS.bristle), tx = cx + c * R.r + LK.x * L, ty = cy + s * R.r + LK.y * L;
    ctx.moveTo(bx1 * u, by1 * u); ctx.quadraticCurveTo((bx1 + (tx - bx1) * .5 + c * L * .25) * u, (by1 + (ty - by1) * .5 + s * L * .25) * u, tx * u, ty * u);
    ctx.quadraticCurveTo((bx0 + (tx - bx0) * .4) * u, (by0 + (ty - by0) * .4) * u, bx0 * u, by0 * u); ctx.closePath(); }
  ctx.fill();
}
// The head's contour into PTS: the skull (upper) or the lower jaw (opened by `ja` about its hinge).
function skullPoints() { NPT = 0; for (const p of GNASH_HEAD.skull) push(HEAD.x + p[0], HEAD.y + p[1]); }
function jawPoints(ja) { NPT = 0; const c = Math.cos(ja), s = Math.sin(ja), hx = HEAD.x + GNASH_HEAD.hinge[0], hy = HEAD.y + GNASH_HEAD.hinge[1];
  for (const p of GNASH_HEAD.jaw) push(hx + c * p[0] - s * p[1], hy + s * p[0] + c * p[1]); }
function headOutline(ctx, u, ja, ow) {
  ctx.fillStyle = A.outline; ctx.strokeStyle = A.outline; ctx.lineWidth = ow * 2; ctx.lineJoin = "round";
  jawPoints(ja); ctx.beginPath(); smoothClosed(ctx, u); ctx.stroke(); ctx.fill();
  skullPoints(); ctx.beginPath(); smoothClosed(ctx, u); ctx.stroke(); ctx.fill();
}
function drawHead(ctx, u, jaw, dead) {
  const H = GNASH_HEAD, x = HEAD.x, y = HEAD.y, ja = jaw * H.open, c = Math.cos(ja), s = Math.sin(ja), hx = x + H.hinge[0], hy = y + H.hinge[1], J = H.jawLen;
  // the shade the mane throws on the back of the skull
  { const g = ctx.createRadialGradient((x - .12) * u, y * u, .05 * u, (x - .12) * u, y * u, .5 * u); g.addColorStop(0, "rgba(30,4,2,.55)"); g.addColorStop(1, "rgba(30,4,2,0)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc((x - .12) * u, y * u, .5 * u, 0, TAU); ctx.fill(); }
  if (jaw > .1) { ctx.fillStyle = A.mouth; ctx.beginPath(); ctx.moveTo(hx * u, hy * u); ctx.lineTo((x + H.gum[2]) * u, (y + H.gum[3]) * u); ctx.lineTo((hx + c * J) * u, (hy + s * J) * u); ctx.closePath(); ctx.fill(); }
  // the lower jaw (in the skull's shade), its teeth up outside the upper jaw
  { const g = ctx.createLinearGradient(0, hy * u, 0, (hy + .18 + s * J) * u); g.addColorStop(0, A.boneShade); g.addColorStop(1, A.boneDeep); ctx.fillStyle = g; }
  jawPoints(ja); ctx.beginPath(); smoothClosed(ctx, u); ctx.fill();
  // the skull: lit from above, one ramp from the crown to the gum line
  { const g = ctx.createLinearGradient(0, (y - .32) * u, 0, (y + .14) * u); g.addColorStop(0, A.bone); g.addColorStop(.6, A.boneShade); g.addColorStop(1, A.boneDeep); ctx.fillStyle = g; }
  skullPoints(); ctx.beginPath(); smoothClosed(ctx, u); ctx.fill();
  // the brow's shadow over the eye, the ridges down the snout, the nostril
  ctx.fillStyle = "rgba(90,70,45,.45)"; ctx.beginPath(); ctx.ellipse((x + H.brow[0]) * u, (y + H.brow[1]) * u, H.brow[2] * u, H.brow[3] * u, -.12, 0, TAU); ctx.fill();
  ctx.strokeStyle = A.boneShade; ctx.lineWidth = Math.max(1, u * .016); ctx.beginPath();
  for (let i = 0; i < 4; i++) { const k = i / 3, sx = x + .38 + .48 * k, sy = y - .15 + .06 * k; ctx.moveTo(sx * u, sy * u); ctx.lineTo((sx + .06) * u, (sy + .05) * u); } ctx.stroke();
  ctx.fillStyle = A.boneDeep; ctx.beginPath(); ctx.ellipse((x + H.nostril[0]) * u, (y + H.nostril[1]) * u, .035 * u, .02 * u, -.3, 0, TAU); ctx.fill();
  // the gum line, the upper teeth down, the lower teeth up across it (they cross)
  ctx.strokeStyle = A.gum; ctx.lineWidth = Math.max(1, u * .026); ctx.beginPath(); ctx.moveTo((x + H.gum[0]) * u, (y + H.gum[1]) * u); ctx.lineTo((x + H.gum[2]) * u, (y + H.gum[3]) * u); ctx.stroke();
  ctx.fillStyle = A.tooth; ctx.beginPath();
  for (let i = 0; i < S.teeth; i++) { const k = (i + .5) / S.teeth, tx = x + H.gum[0] + (H.gum[2] - H.gum[0]) * k, ty = y + H.gum[1] + (H.gum[3] - H.gum[1]) * k, h = .065 + .03 * (i % 2); ctx.moveTo((tx - .022) * u, ty * u); ctx.lineTo(tx * u, (ty + h) * u); ctx.lineTo((tx + .022) * u, ty * u); }
  for (let i = 0; i < S.teeth - 1; i++) { const k = (i + 1) / S.teeth, d = .14 + (J - .2) * k, bx = hx + c * d - s * .01, by = hy + s * d + c * .01, h = .065 + .03 * ((i + 1) % 2); ctx.moveTo((bx - .022) * u, by * u); ctx.lineTo((bx + s * h) * u, (by - c * h) * u); ctx.lineTo((bx + .022) * u, by * u); }
  ctx.fill();
  if (!dead) { ctx.fillStyle = A.outline; ctx.beginPath(); ctx.ellipse((x + H.eye[0]) * u, (y + H.eye[1]) * u, H.eye[2] * 1.35 * u, H.eye[2] * u, -.12, 0, TAU); ctx.fill();
    ctx.fillStyle = A.eye; ctx.beginPath(); ctx.ellipse((x + H.eye[0] + .005) * u, (y + H.eye[1]) * u, H.eye[2] * u, H.eye[2] * .7 * u, -.12, 0, TAU); ctx.fill();
    ctx.fillStyle = A.outline; ctx.beginPath(); ctx.ellipse((x + H.eye[0] + .012) * u, (y + H.eye[1]) * u, H.eye[2] * .28 * u, H.eye[2] * .62 * u, 0, 0, TAU); ctx.fill(); }
  else { ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo((x + H.eye[0] - .05) * u, (y + H.eye[1]) * u); ctx.lineTo((x + H.eye[0] + .05) * u, (y + H.eye[1]) * u); ctx.stroke(); }
}
const SHADE = [[.62, -1.3, .46], [-.9, -1.3, .5]];
function scuteRow(ctx, u, dy, k) {
  const B = F.back, n = S.scutes; // along the back from the rump to behind the mane
  for (let i = 0; i < n; i++) { const q = i / (n - 1), f = q * (B.length - 2), j = Math.min(B.length - 2, Math.floor(f)), r = f - j, x = B[j][0] + (B[j + 1][0] - B[j][0]) * r, y = B[j][1] + (B[j + 1][1] - B[j][1]) * r + dy, ax = B[j + 1][0] - B[j][0], ay = B[j + 1][1] - B[j][1], l = Math.sqrt(ax * ax + ay * ay) || 1;
    scute(ctx, x, y, ax / l, ay / l, (.13 + .04 * (i % 2)) * k, .07 * k, u); }
  for (let i = 0; i < S.tailScutes; i++) { const idx = 1 + i * 2, x = TAILP[idx * 2], y = TAILP[idx * 2 + 1], ax = TAILP[(idx + 1) * 2] - TAILP[(idx - 1) * 2], ay = TAILP[(idx + 1) * 2 + 1] - TAILP[(idx - 1) * 2 + 1], l = Math.sqrt(ax * ax + ay * ay) || 1;
    scute(ctx, x, y - F.tailW[0] * (1 - idx / 11) * .45, -ax / l, -ay / l, (.11 - i * .008) * k, .055 * k, u); }
}
// Draws Gnashmane. Returns true.
export function drawGnashmane(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), dead = !!e.dead, t = reduce ? 0 : now / 1000;
  const fade = e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1, scale = (Number(e.scale) || S.base) / S.base, u = s * scale * S.u, f = (e.facingX ?? 1) < 0 ? -1 : 1;
  const air = dead ? 0 : (Number(e.gnashAir) || 0) * s, gx = (e.x + .5 + ox) * s, gy = (e.y + .72 + oy) * s, stun = Math.max(0, Math.min(1, Number(e.poiseBreak) || 0));
  const splay = dead ? 0 : Math.max(0, Math.min(1, Number(e.gnashSplay) || 0)), rear = dead ? 0 : Math.max(0, Math.min(1, Number(e.gnashRear) || 0)), weave = dead ? 0 : Math.max(-1, Math.min(1, Number(e.gnashWeave) || 0));
  const jaw = dead ? .35 : Math.max(0, Math.min(1, Number(e.gnashJaw) || 0)), bristle = Math.max(0, Math.min(1, Number(e.gnashMane) || 0));
  ctx.save(); ctx.globalAlpha = .3 * fade; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(gx, gy, S.len * (dead ? .8 : .62 + splay * .12) * u / Math.max(1, 1 + air / s * .25), .3 * u, 0, 0, TAU); ctx.fill(); ctx.restore();
  const look = lookOf(e), pose = blendPose(e, look, now), move = dead ? 0 : Math.max(0, Math.min(1, Number(e.gnashMove) || 0)), cyc = reduce ? 0 : t * S.stride * (.6 + .6 * move);
  const breathe = reduce || dead ? 0 : Math.sin(t * 2.3) * .02, sway = (reduce || dead ? 0 : Math.sin(t * 1.9)) + weave * 2, bob = reduce || dead ? 0 : GNASH_MOTION.bob * move * (.5 - .5 * Math.cos(cyc * 2));
  const dy = dead ? .7 : pose.drop * .5 + splay * S.splayDrop + breathe + bob;
  if (dead) { HEAD.x = F.head[0] + .35; HEAD.y = -.3; } else { HEAD.x = F.head[0] + pose.hx * .9; HEAD.y = F.head[1] + pose.hy * .9 + (dy - bob) * .9 + bob * GNASH_MOTION.headKeep; }
  headLag(look, now, dead || reduce);
  ctx.save(); ctx.translate(gx, gy - air);
  if (stun > 0 && !reduce && !dead) ctx.rotate(Math.sin(t * 7) * .05 * stun);
  ctx.scale(f, 1);
  if (rear > 0) { ctx.translate(F.hip[0] * u, 0); ctx.rotate(-rear * S.rearTilt); ctx.translate(-F.hip[0] * u, 0); } // reared on its hind legs
  if (weave && !reduce) ctx.rotate(weave * S.weaveTilt);
  ctx.globalAlpha = fade;
  const ow = Math.max(1.5, u * .06), sx = F.shoulder[0], sy = F.shoulder[1] + dy, hx = F.hip[0], hy = F.hip[1] + dy, inAir = air > s * .05;
  LS.dead = dead; LS.inAir = inAir; LS.front = pose.front; LS.back = pose.back; LS.move = move; LS.cyc = cyc; LS.splay = splay; LS.sx = sx; LS.sy = sy; LS.hx = hx; LS.hy = hy; LS.u = u;
  tailSpine(dy, dead ? 0 : pose.tail, sway, dead);
  const ja = jaw * GNASH_HEAD.open;
  MS.t = t; MS.cyc = cyc; MS.move = move; MS.bristle = dead ? 0 : bristle; MS.reduce = reduce || dead; MS.sway = .05 + .05 * bristle;
  { const a = rear * S.rearTilt - (weave && !reduce ? weave * S.weaveTilt : 0), M = GNASH_MOTION, lx = Math.max(-M.maneLagMax, Math.min(M.maneLagMax, look[9] * M.maneLag)), ly = Math.max(-M.maneLagMax, Math.min(M.maneLagMax, look[10] * M.maneLag)), bx = GNASH_MANE.back[0] - Math.max(0, pose.hx) * .5 - lx, by = GNASH_MANE.back[1] - ly, c = Math.cos(a), sn = Math.sin(a); MS.bx = bx * c - by * sn; MS.by = bx * sn + by * c; MS.qx = GNASH_MANE.back[0] * c - GNASH_MANE.back[1] * sn; MS.qy = GNASH_MANE.back[0] * sn + GNASH_MANE.back[1] * c; } // the mane hangs the way the ground is, whatever the body's tilt
  ruffPoints(dy);
  // 1. the outline: every part a little larger in the outline colour, so the silhouette is one shape and no seam shows inside it
  for (let q = 0; q < 2; q++) { drawLeg(ctx, q === 1, false, ow, A.outline); drawLeg(ctx, q === 1, true, ow, A.outline); }
  tailShape(ctx, u, ow); ctx.fillStyle = A.outline; ctx.fill();
  torsoPoints(dy, HEAD.x, HEAD.y); ctx.beginPath(); smoothClosed(ctx, u); ctx.strokeStyle = A.outline; ctx.lineWidth = ow * 2; ctx.lineJoin = "round"; ctx.stroke(); ctx.fillStyle = A.outline; ctx.fill();
  ruffPath(ctx, u, 1, GNASH_MANE.locks, 1, 0); ctx.stroke(); ctx.fill();
  headOutline(ctx, u, ja, ow);
  // 2. the far legs (in shadow), the tail, the body, the near legs
  drawLeg(ctx, false, false, 0, A.furFar); drawLeg(ctx, true, false, 0, A.furFar);
  tailShape(ctx, u, 0); { const g = ctx.createLinearGradient(F.tail[0] * u, 0, TIP.x * u, 0); g.addColorStop(0, A.fur); g.addColorStop(.7, A.furDeep); g.addColorStop(1, A.furFar); ctx.fillStyle = g; } ctx.fill();
  torsoPoints(dy, HEAD.x, HEAD.y); ctx.beginPath(); smoothClosed(ctx, u);
  { const top = F.back[2][1] + dy, bot = F.under[2][1] + dy, g = ctx.createLinearGradient(0, top * u, 0, bot * u); g.addColorStop(0, A.furLight); g.addColorStop(.4, A.fur); g.addColorStop(.85, A.furDeep); g.addColorStop(1, A.belly); ctx.fillStyle = g; } ctx.fill();
  ctx.save(); ctx.clip(); // muscle at the shoulder and haunch, shaggy fur strokes along the flank
  for (const m of SHADE) { const mx = m[0], my = m[1] + dy, r = m[2], g = ctx.createRadialGradient((mx - .08) * u, (my - .1) * u, .05 * u, mx * u, my * u, r * u); g.addColorStop(0, "rgba(240,120,80,.35)"); g.addColorStop(1, "rgba(60,8,4,.25)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx * u, my * u, r * u, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = A.furDeep; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); for (let i = 0; i < 10; i++) { const x = -1.1 + i * .2, y = -1.2 + dy + (i % 3) * .1; ctx.moveTo(x * u, y * u); ctx.lineTo((x - .08) * u, (y + .16) * u); } ctx.stroke();
  ctx.restore();
  { const g = ctx.createLinearGradient(0, (F.shoulder[1] + dy) * u, 0, 0); g.addColorStop(0, A.fur); g.addColorStop(.65, A.fur); g.addColorStop(1, A.furDeep); drawLeg(ctx, false, true, 0, g); drawLeg(ctx, true, true, 0, g); } // the near legs: the body's ramp, darker to the paws
  if (!dead) { claws(ctx, false, true, u); claws(ctx, true, true, u); }
  // the scutes: a ridge of bony plates down the back (into the mane), and along the tail to the paddle's plate
  ctx.fillStyle = A.outline; ctx.beginPath(); scuteRow(ctx, u, dy, 1.25); ctx.fill(); ctx.fillStyle = A.scute; ctx.beginPath(); scuteRow(ctx, u, dy, 1); ctx.fill();
  ctx.fillStyle = A.boneShade; ctx.beginPath(); ctx.ellipse((TIP.x - TIP.ax * .08) * u, (TIP.y - TIP.ay * .08) * u, .2 * u, .085 * u, Math.atan2(TIP.ay, TIP.ax), 0, TAU); ctx.fill();
  // 3. the mane over the neck and shoulders, the skull in it, the face locks over the skull's back
  drawMane(ctx, u, t, dead);
  drawHead(ctx, u, jaw, dead);
  drawFaceRuff(ctx, u, t);
  ctx.restore();
  if (e.hitFlash > 0 && !dead) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2) * fade; ctx.fillStyle = "#ffe8e0"; ctx.beginPath(); ctx.ellipse(gx, gy - air - 1.2 * u, S.len * .55 * u, .5 * u, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  return true;
}

// ---------------------------------------------------------------- its ground
// Its effects' heights (tiles above their ground point): a quill leaves the mane at `from` (× the beast's scale) and settles to its
// flight height `to` over `drop` seconds.
export const GNASH_FX = Object.freeze({ quill: Object.freeze({ from: 1.25, to: .38, drop: .28 }) });
// Rocks in the air over the marks where they will land (redder as they come), quills in flight, and bursts: a bite (0), a quill's puff
// (1), a slam's ring (2), a rock's burst (3), dust (4), a bash (5). `opts.quiet`: reduced motion. Returns true when it drew.
export function drawGnashGround(ctx, e, s, now, opts = null) {
  const Fx = e?.gnashFx; if (!Fx) return false;
  const quiet = !!opts?.quiet;
  for (const q of Fx.rocks) { if (!q.on) continue; const x = (q.tx + .5) * s, y = (q.ty + .6) * s, r = q.r * s;
    if (!q.landed) { const k = Math.min(1, q.wait > 0 ? 0 : q.t / (q.time || 1)); ctx.save(); ctx.globalAlpha = .35 + .45 * k; ctx.strokeStyle = A.mark + (.6 + .4 * k) + ")"; ctx.lineWidth = Math.max(1.5, s * .06); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.fillStyle = A.mark + (.12 + .2 * k) + ")"; ctx.beginPath(); ctx.arc(x, y, r * k, 0, TAU); ctx.fill(); ctx.restore();
      if (gnashRockAt(q, ROCK)) { const rx = (ROCK.x + .5) * s, ry = (ROCK.y + .6) * s, rz = ROCK.z * s; ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(rx, ry, s * .22, s * .1, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = A.outline; ctx.beginPath(); ctx.arc(rx, ry - rz, s * .2, 0, TAU); ctx.fill(); ctx.fillStyle = A.rock; ctx.beginPath(); ctx.arc(rx, ry - rz, s * .16, 0, TAU); ctx.fill(); ctx.fillStyle = A.rockLight; ctx.beginPath(); ctx.arc(rx - s * .05, ry - rz - s * .05, s * .06, 0, TAU); ctx.fill(); } } }
  const sc = (Number(e.scale) || S.base) / S.base, QF = GNASH_FX.quill;
  for (const q of Fx.quills) { if (!q.on) continue; const m = Math.sqrt(q.vx * q.vx + q.vy * q.vy) || 1, ux = q.vx / m, uy = q.vy / m, k = Math.min(1, (Number(q.t) || 0) / QF.drop), x = (q.x + .5) * s, y = (q.y + .6) * s - s * (QF.from * sc + (QF.to - QF.from * sc) * k * k), L = s * .5; // it leaves the mane, then falls to its flight height
    ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(2, s * .1); ctx.beginPath(); ctx.moveTo(x - ux * L, y - uy * L); ctx.lineTo(x + ux * L * .4, y + uy * L * .4); ctx.stroke();
    ctx.strokeStyle = A.quill; ctx.lineWidth = Math.max(1, s * .055); ctx.beginPath(); ctx.moveTo(x - ux * L * .9, y - uy * L * .9); ctx.lineTo(x + ux * L * .35, y + uy * L * .35); ctx.stroke();
    ctx.fillStyle = A.maneDeep; ctx.beginPath(); ctx.arc(x - ux * L * .85, y - uy * L * .85, s * .05, 0, TAU); ctx.fill(); }
  for (const q of Fx.bursts) { if (!q.on) continue; const k = q.t / (q.total || 1), x = (q.x + .5) * s, y = (q.y + .6) * s, r = q.r * s; ctx.save(); ctx.globalAlpha = Math.max(0, 1 - k);
    if (q.kind === 0) { ctx.strokeStyle = "#f6efe0"; ctx.lineWidth = Math.max(1.5, s * .07); ctx.beginPath(); for (let i = -1; i <= 1; i++) { const px = -q.ay * i * r * .35, py = q.ax * i * r * .35; ctx.moveTo(x + px - q.ax * r * .5, y + py - q.ay * r * .5); ctx.lineTo(x + px + q.ax * r * .5, y + py + q.ay * r * .5); } ctx.stroke(); }
    else if (q.kind === 2 || q.kind === 3) { ctx.strokeStyle = q.kind === 2 ? A.burst : "#e09060"; ctx.lineWidth = Math.max(2, s * .1 * (1 - k)); ctx.beginPath(); ctx.arc(x, y, r * (.4 + .6 * k), 0, TAU); ctx.stroke(); ctx.fillStyle = A.dust + (.45 * (1 - k)) + ")"; ctx.beginPath(); ctx.arc(x, y, r * (.3 + .7 * k), 0, TAU); ctx.fill();
      if (q.kind === 3) { ctx.fillStyle = A.rock; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + (quiet ? 0 : .3), d = r * (.3 + k * .9); ctx.fillRect(x + Math.cos(a) * d - s * .05, y + Math.sin(a) * d - s * .05 - k * s * .3, s * .1, s * .1); } } }
    else if (q.kind === 4) { ctx.fillStyle = A.dust + (.35 * (1 - k)) + ")"; ctx.beginPath(); ctx.ellipse(x, y, r * (.5 + k), r * (.25 + .4 * k), 0, 0, TAU); ctx.fill(); }
    else if (q.kind === 5) { const a = Math.atan2(q.ay, q.ax); ctx.strokeStyle = "#fff0d0"; ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.arc(x, y, r * (.5 + .5 * k), a - 1, a + 1); ctx.stroke(); }
    else { ctx.fillStyle = A.quill; ctx.beginPath(); ctx.arc(x, y, r * .5 * (1 - k), 0, TAU); ctx.fill(); }
    ctx.restore(); }
  return true;
}
