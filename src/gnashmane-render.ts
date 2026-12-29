// Gnashmane (internal id `gnashmane`) in Standard View (Tim, 2026-12-29): a big red lion-bodied cat, low and long, elbows out; a
// heavy mane of dark-red fur shot through with pale quills that bristle up as it charges a move (e.gnashMane); a ridge of bony scutes
// from the mane along the back and down the tail to a flat paddle of plates; and where a lion's face should be, a long flat snout of pale
// bone under heavy brows, a dark gum line, crossing teeth and a lower jaw that opens (e.gnashJaw). It drops low and splayed to slither
// (e.gnashSplay), weaving side to side (e.gnashWeave), and rears up for the Mane Slam (e.gnashRear).
// Its ground: quills in flight, rocks in the air over the marks where they will land, their bursts, bites, the slither's furrows.
// Pure drawing: it reads the pose contract (gnashmane.ts) and the pools, keeps no state, and allocates nothing per frame beyond canvas
// calls (a few gradients). One seamless silhouette: every part's outline is filled first, then every part over it.
import { gnashRockAt } from "./gnashmane.ts";

const TAU = Math.PI * 2;
export const GNASH_ART = Object.freeze({
  fur: "#b02c1e", furLight: "#d0472e", furDeep: "#741a12", furFar: "#5e140e", belly: "#c8653e", outline: "#2a0a06",
  mane: "#7c1a12", maneDeep: "#4e0e0a", maneTip: "#a8321f", quill: "#e9dcc0", quillDeep: "#b8a684",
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
  // the head: skull ellipse (relative to the head point), the snout's length, its depth at the root and the tip, the jaw's length, brow, eye
  skull: [0, -.02, .3, .26], snout: .92, root: .2, tip: .09, jaw: .86, brow: [.08, -.2, .2, .09], eye: [.12, -.11, .055],
});
const F = GNASH_FRAME;
const P = { hx: 0, hy: 0, drop: 0, front: 0, back: 0, tail: 0 };
function blendPose(e) { const q = GNASH_POSES[e.gnashPose] || GNASH_POSES.rest; for (const k in P) P[k] = q[k]; return P; }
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
// The head's silhouette at HEAD (unit u, facing right), grown by `g`: the skull, the long flat snout, the lower jaw opened by `jaw`.
function headShape(ctx, u, jaw, g) {
  const x = HEAD.x, y = HEAD.y, K = F.skull, ja = jaw * .55, L = F.snout, c = Math.cos(ja), s = Math.sin(ja), J = F.jaw, hx = x - .05, hy = y + .1;
  ctx.beginPath(); ctx.ellipse((x + K[0]) * u, (y + K[1]) * u, (K[2] + g) * u, (K[3] + g) * u, 0, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.moveTo((x + .05) * u, (y - F.root - g) * u); ctx.quadraticCurveTo((x + L * .55) * u, (y - F.root * .55 - g) * u, (x + L) * u, (y - F.tip - g) * u);
  ctx.quadraticCurveTo((x + L + .1 + g) * u, (y - F.tip * .2) * u, (x + L - .02) * u, (y + .05 + g) * u); ctx.lineTo((x + .1) * u, (y + .1 + g) * u); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx * u, (hy - g) * u); ctx.lineTo((hx + c * J + s * .02) * u, (hy + s * J - g * .5) * u); ctx.lineTo((hx + c * J - s * .07) * u, (hy + s * J + c * .07 + g) * u); ctx.lineTo((hx - s * .14) * u, (hy + c * .16 + g) * u); ctx.closePath(); ctx.fill();
}
function drawHead(ctx, u, jaw, ow, dead) {
  const x = HEAD.x, y = HEAD.y, L = F.snout, ja = jaw * .55, c = Math.cos(ja), s = Math.sin(ja), J = F.jaw, hx = x - .05, hy = y + .1;
  ctx.fillStyle = A.outline; headShape(ctx, u, jaw, ow / u);
  if (jaw > .12) { ctx.fillStyle = A.mouth; ctx.beginPath(); ctx.moveTo((x + .05) * u, (y + .08) * u); ctx.lineTo((x + L - .05) * u, (y + .05) * u); ctx.lineTo((hx + c * J) * u, (hy + s * J) * u); ctx.closePath(); ctx.fill(); }
  const g = ctx.createLinearGradient(0, (y - F.root) * u, 0, (y + .12) * u); g.addColorStop(0, A.bone); g.addColorStop(.7, A.boneShade); g.addColorStop(1, A.boneDeep);
  ctx.fillStyle = g; headShape(ctx, u, jaw, 0);
  // the brow ridge, the nostril bump, the ridges along the snout's top
  ctx.fillStyle = A.boneDeep; ctx.beginPath(); ctx.ellipse((x + F.brow[0]) * u, (y + F.brow[1]) * u, F.brow[2] * u, F.brow[3] * u, -.15, 0, TAU); ctx.fill();
  ctx.fillStyle = A.boneShade; ctx.beginPath(); ctx.ellipse((x + L - .06) * u, (y - F.tip - .02) * u, .07 * u, .045 * u, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = A.boneDeep; ctx.lineWidth = Math.max(1, u * .018); ctx.beginPath(); for (let i = 0; i < 4; i++) { const k = .25 + i * .15, sx = x + L * k, sy = y - F.root + (F.root - F.tip) * k + .02; ctx.moveTo(sx * u, sy * u); ctx.lineTo((sx + .05) * u, (sy + .05) * u); } ctx.stroke();
  // the gum line and the crossing teeth (upper teeth down; lower teeth up outside the upper jaw)
  ctx.strokeStyle = A.gum; ctx.lineWidth = Math.max(1, u * .03); ctx.beginPath(); ctx.moveTo((x + .1) * u, (y + .1) * u); ctx.lineTo((x + L - .04) * u, (y + .05) * u); ctx.stroke();
  ctx.fillStyle = A.tooth; ctx.beginPath();
  for (let i = 0; i < S.teeth; i++) { const k = (i + .5) / S.teeth, tx = x + .14 + (L - .2) * k, ty = y + .1 - .05 * k, h = .07 + .03 * (i % 2); ctx.moveTo((tx - .025) * u, ty * u); ctx.lineTo(tx * u, (ty + h) * u); ctx.lineTo((tx + .025) * u, ty * u); }
  for (let i = 0; i < S.teeth - 1; i++) { const k = (i + 1) / S.teeth, d = J * k * .95, bx = hx + c * d, by = hy + s * d, h = .07 + .03 * ((i + 1) % 2); ctx.moveTo((bx - .025) * u, by * u); ctx.lineTo((bx - s * h) * u, (by - c * h) * u); ctx.lineTo((bx + .025) * u, by * u); }
  ctx.fill();
  if (!dead) { ctx.fillStyle = A.eye; ctx.beginPath(); ctx.ellipse((x + F.eye[0]) * u, (y + F.eye[1]) * u, F.eye[2] * u, F.eye[2] * .7 * u, -.15, 0, TAU); ctx.fill(); ctx.fillStyle = A.outline; ctx.beginPath(); ctx.ellipse((x + F.eye[0] + .01) * u, (y + F.eye[1]) * u, F.eye[2] * .3 * u, F.eye[2] * .6 * u, 0, 0, TAU); ctx.fill(); }
  else { ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo((x + F.eye[0] - .05) * u, (y + F.eye[1]) * u); ctx.lineTo((x + F.eye[0] + .05) * u, (y + F.eye[1]) * u); ctx.stroke(); }
}
// The mane: a heavy ruff round the neck and shoulders (dark red, ragged), with S.quills pale quills through it, standing up by `bristle`.
function drawMane(ctx, u, dy, bristle, t, reduce, dead, ow) {
  const w = F.back[F.back.length - 1], cx = (w[0] + HEAD.x) * .5 - .1, cy = (w[1] + dy + HEAD.y) * .5 + .12, rx = .78, ry = .74;
  for (let pass = 0; pass < 2; pass++) { // the outline, then the fur over it
    ctx.fillStyle = pass ? A.mane : A.outline; ctx.beginPath(); const g = pass ? 0 : ow / u, n = 18;
    for (let i = 0; i <= n; i++) { const a = -Math.PI * 1.05 + i / n * Math.PI * 1.55, rag = i % 2 ? .82 : 1.1 + (reduce ? 0 : .04 * Math.sin(t * 7 + i)), x = cx + Math.cos(a) * (rx * rag + g), y = cy + Math.sin(a) * (ry * rag + g); if (i) ctx.lineTo(x * u, y * u); else ctx.moveTo(x * u, y * u); }
    ctx.lineTo((cx + .2) * u, (cy + ry * .8) * u); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = A.maneDeep; ctx.beginPath(); ctx.ellipse((cx - .22) * u, (cy + .18) * u, rx * .42 * u, ry * .4 * u, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = A.maneTip; ctx.lineWidth = Math.max(1, u * .028); ctx.lineCap = "round"; ctx.beginPath(); // shaggy strands sweeping back from the face
  for (let i = 0; i < 11; i++) { const a = -2.9 + i * .38, r0 = .25 + .1 * (i % 3), x0 = cx + Math.cos(a) * rx * r0, y0 = cy + Math.sin(a) * ry * r0, x1 = cx + Math.cos(a - .25) * rx * (r0 + .45), y1 = cy + Math.sin(a - .25) * ry * (r0 + .45); ctx.moveTo(x0 * u, y0 * u); ctx.quadraticCurveTo((x0 + x1) * .5 * u - .05 * u, (y0 + y1) * .5 * u, x1 * u, y1 * u); }
  ctx.stroke(); ctx.lineCap = "butt";
  ctx.fillStyle = A.maneTip; ctx.beginPath(); for (let i = 0; i < 7; i++) { const a = -2.4 + i * .3, x = cx + Math.cos(a) * rx * .7, y = cy + Math.sin(a) * ry * .7; ctx.moveTo(x * u, y * u); ctx.lineTo((x + Math.cos(a) * .25) * u, (y + Math.sin(a) * .25) * u); ctx.lineTo((x + Math.cos(a + .25) * .08) * u, (y + Math.sin(a + .25) * .08) * u); } ctx.fill();
  const lenK = dead ? .4 : .35 + .55 * bristle;
  for (let i = 0; i < S.quills; i++) { const k = i / (S.quills - 1), a = -2.75 + k * 2.1 + (reduce || dead ? 0 : .05 * Math.sin(t * (6 + 10 * bristle) + i * 1.7) * (.3 + bristle)), r0 = .45 + .12 * ((i * 7) % 3) / 2, len = (.45 + .22 * ((i * 5) % 4) / 3) * lenK + .15;
    const x0 = cx + Math.cos(a) * rx * r0, y0 = cy + Math.sin(a) * ry * r0, x1 = cx + Math.cos(a) * (rx * r0 + len), y1 = cy + Math.sin(a) * (ry * r0 + len), qw = .045;
    ctx.fillStyle = A.outline; ctx.beginPath(); ctx.moveTo((x0 - Math.sin(a) * qw * 1.6) * u, (y0 + Math.cos(a) * qw * 1.6) * u); ctx.lineTo((x1 + Math.cos(a) * .03) * u, (y1 + Math.sin(a) * .03) * u); ctx.lineTo((x0 + Math.sin(a) * qw * 1.6) * u, (y0 - Math.cos(a) * qw * 1.6) * u); ctx.fill();
    ctx.fillStyle = A.quill; ctx.beginPath(); ctx.moveTo((x0 - Math.sin(a) * qw) * u, (y0 + Math.cos(a) * qw) * u); ctx.lineTo(x1 * u, y1 * u); ctx.lineTo((x0 + Math.sin(a) * qw) * u, (y0 - Math.cos(a) * qw) * u); ctx.fill(); }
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
  const pose = blendPose(e), move = dead ? 0 : Math.max(0, Math.min(1, Number(e.gnashMove) || 0)), cyc = reduce ? 0 : t * S.stride * (.6 + .6 * move);
  const breathe = reduce || dead ? 0 : Math.sin(t * 2.3) * .02, sway = (reduce || dead ? 0 : Math.sin(t * 1.9)) + weave * 2;
  const dy = dead ? .7 : pose.drop * .5 + splay * S.splayDrop + breathe;
  if (dead) { HEAD.x = F.head[0] + .35; HEAD.y = -.3; } else { HEAD.x = F.head[0] + pose.hx * .9; HEAD.y = F.head[1] + pose.hy * .9 + dy * .9; }
  ctx.save(); ctx.translate(gx, gy - air);
  if (stun > 0 && !reduce && !dead) ctx.rotate(Math.sin(t * 7) * .05 * stun);
  ctx.scale(f, 1);
  if (rear > 0) { ctx.translate(F.hip[0] * u, 0); ctx.rotate(-rear * S.rearTilt); ctx.translate(-F.hip[0] * u, 0); } // reared on its hind legs
  if (weave && !reduce) ctx.rotate(weave * S.weaveTilt);
  ctx.globalAlpha = fade;
  const ow = Math.max(1.5, u * .06), sx = F.shoulder[0], sy = F.shoulder[1] + dy, hx = F.hip[0], hy = F.hip[1] + dy, inAir = air > s * .05;
  LS.dead = dead; LS.inAir = inAir; LS.front = pose.front; LS.back = pose.back; LS.move = move; LS.cyc = cyc; LS.splay = splay; LS.sx = sx; LS.sy = sy; LS.hx = hx; LS.hy = hy; LS.u = u;
  tailSpine(dy, dead ? 0 : pose.tail, sway, dead);
  // 1. the outline: every part a little larger in the outline colour
  for (let q = 0; q < 2; q++) { drawLeg(ctx, q === 1, false, ow, A.outline); drawLeg(ctx, q === 1, true, ow, A.outline); }
  tailShape(ctx, u, ow); ctx.fillStyle = A.outline; ctx.fill();
  torsoPoints(dy, HEAD.x, HEAD.y); ctx.beginPath(); smoothClosed(ctx, u); ctx.strokeStyle = A.outline; ctx.lineWidth = ow * 2; ctx.lineJoin = "round"; ctx.stroke(); ctx.fillStyle = A.outline; ctx.fill();
  // 2. the far legs (in shadow), the tail, the body, the near legs
  drawLeg(ctx, false, false, 0, A.furFar); drawLeg(ctx, true, false, 0, A.furFar);
  tailShape(ctx, u, 0); { const g = ctx.createLinearGradient(F.tail[0] * u, 0, TIP.x * u, 0); g.addColorStop(0, A.fur); g.addColorStop(.7, A.furDeep); g.addColorStop(1, A.furFar); ctx.fillStyle = g; } ctx.fill();
  torsoPoints(dy, HEAD.x, HEAD.y); ctx.beginPath(); smoothClosed(ctx, u);
  { const top = F.back[2][1] + dy, bot = F.under[2][1] + dy, g = ctx.createLinearGradient(0, top * u, 0, bot * u); g.addColorStop(0, A.furDeep); g.addColorStop(.3, A.fur); g.addColorStop(.75, A.furLight); g.addColorStop(1, A.belly); ctx.fillStyle = g; } ctx.fill();
  ctx.save(); ctx.clip(); // muscle at the shoulder and haunch, shaggy fur strokes along the flank
  for (const m of SHADE) { const mx = m[0], my = m[1] + dy, r = m[2], g = ctx.createRadialGradient((mx - .08) * u, (my - .1) * u, .05 * u, mx * u, my * u, r * u); g.addColorStop(0, "rgba(240,120,80,.35)"); g.addColorStop(1, "rgba(60,8,4,.25)"); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(mx * u, my * u, r * u, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = A.furDeep; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); for (let i = 0; i < 10; i++) { const x = -1.1 + i * .2, y = -1.2 + dy + (i % 3) * .1; ctx.moveTo(x * u, y * u); ctx.lineTo((x - .08) * u, (y + .16) * u); } ctx.stroke();
  ctx.restore();
  drawLeg(ctx, false, true, 0, A.fur); drawLeg(ctx, true, true, 0, A.fur);
  if (!dead) { claws(ctx, false, true, u); claws(ctx, true, true, u); }
  // the scutes: a ridge of bony plates down the back, and along the tail to the paddle's plate
  ctx.fillStyle = A.outline; ctx.beginPath(); scuteRow(ctx, u, dy, 1.25); ctx.fill(); ctx.fillStyle = A.scute; ctx.beginPath(); scuteRow(ctx, u, dy, 1); ctx.fill();
  ctx.fillStyle = A.boneShade; ctx.beginPath(); ctx.ellipse((TIP.x - TIP.ax * .08) * u, (TIP.y - TIP.ay * .08) * u, .2 * u, .085 * u, Math.atan2(TIP.ay, TIP.ax), 0, TAU); ctx.fill();
  drawMane(ctx, u, dy, bristle, t, reduce, dead, ow);
  drawHead(ctx, u, jaw, ow, dead);
  ctx.restore();
  if (e.hitFlash > 0 && !dead) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2) * fade; ctx.fillStyle = "#ffe8e0"; ctx.beginPath(); ctx.ellipse(gx, gy - air - 1.2 * u, S.len * .55 * u, .5 * u, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  return true;
}

// ---------------------------------------------------------------- its ground
// Rocks in the air over the marks where they will land (redder as they come), quills in flight, and bursts: a bite (0), a quill's puff
// (1), a slam's ring (2), a rock's burst (3), dust (4), a bash (5). `opts.quiet`: reduced motion. Returns true when it drew.
export function drawGnashGround(ctx, e, s, now, opts = null) {
  const Fx = e?.gnashFx; if (!Fx) return false;
  const quiet = !!opts?.quiet;
  for (const q of Fx.rocks) { if (!q.on) continue; const x = (q.tx + .5) * s, y = (q.ty + .6) * s, r = q.r * s;
    if (!q.landed) { const k = Math.min(1, q.wait > 0 ? 0 : q.t / (q.time || 1)); ctx.save(); ctx.globalAlpha = .35 + .45 * k; ctx.strokeStyle = A.mark + (.6 + .4 * k) + ")"; ctx.lineWidth = Math.max(1.5, s * .06); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.fillStyle = A.mark + (.12 + .2 * k) + ")"; ctx.beginPath(); ctx.arc(x, y, r * k, 0, TAU); ctx.fill(); ctx.restore();
      if (gnashRockAt(q, ROCK)) { const rx = (ROCK.x + .5) * s, ry = (ROCK.y + .6) * s, rz = ROCK.z * s; ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(rx, ry, s * .22, s * .1, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = A.outline; ctx.beginPath(); ctx.arc(rx, ry - rz, s * .2, 0, TAU); ctx.fill(); ctx.fillStyle = A.rock; ctx.beginPath(); ctx.arc(rx, ry - rz, s * .16, 0, TAU); ctx.fill(); ctx.fillStyle = A.rockLight; ctx.beginPath(); ctx.arc(rx - s * .05, ry - rz - s * .05, s * .06, 0, TAU); ctx.fill(); } } }
  for (const q of Fx.quills) { if (!q.on) continue; const m = Math.sqrt(q.vx * q.vx + q.vy * q.vy) || 1, ux = q.vx / m, uy = q.vy / m, x = (q.x + .5) * s, y = (q.y + .6) * s - (q.rise > 0 ? s * .6 : s * .35), L = s * .5;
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
