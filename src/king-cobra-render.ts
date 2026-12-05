// The King Cobra in Standard View (Tim, 2026-12-05): a very long grey snake spotted black, slithering in S-curves along the ground,
// rearing up with its broad hood spread. Its body follows the trail its head laid (king-cobra.ts e.cobraFx.trail); its poses read only the
// pose contract (e.cobraPose, e.cobraRear, e.cobraHood, e.cobraBulge, e.cobraGulp, e.cobraCoilAt). Its ground: venom globs and
// puddles, fang marks in the air, shed husks, bursts; the Echo's husks; the HUD's venom icon and the hypnosis cue. Pure drawing: no state
// but what it is handed, nothing allocated per frame beyond canvas calls (its scratch points are module-level).
import { COBRA, cobraPools, cobraBodyPoint } from "./king-cobra.ts";

const TAU = Math.PI * 2;
// Tim's colours: grey with black spots; a pale belly and throat; venom green.
export const COBRA_ART = Object.freeze({
  scale: "#8f8d88", scaleLight: "#b4b1ab", scaleDark: "#5f5d59", outline: "#1c1b1a", spot: "#141414", belly: "#ddd6c4", bellyLine: "#a59d88",
  eye: "#1a1208", eyeGlint: "#f6e7b0", gaze: "rgba(255,214,120,", mouth: "#7a2b33", fang: "#f6f2e6", tongue: "#3a0d16",
  venom: "#7dd34a", venomDeep: "#2f6a1a", venomFoam: "#d8ff9a", husk: "rgba(214,208,192,", huskEdge: "rgba(120,114,100,",
});
const A = COBRA_ART;
export const COBRA_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", edge: "rgba(255,130,210,.72)" });
const OPEN_MOUTH = new Set(["lunge", "spit", "bite", "flurry", "feast", "hypno", "recoil"]);
const N = COBRA.body.points;
// The body's drawn shape (both views; presentation only): the rear's column (`rearN` points pulled `pull` of the way in to a point `anchor`
// tiles a unit behind the head, the head `lean` forward, the column bowed back `arch` at its middle: a swan's neck, not a post); the coil (the front `share` wound `turns` times, `r` out, rising `rise` to the head,
// turning a full circle each `spin` ms; the rest of the body drawn in after it over `draw` points; its loops drawn `chunk` points at a time).
export const COBRA_SHAPE = Object.freeze({ rearN: 7, pull: .88, anchor: .55, lean: .25, arch: .6, coil: Object.freeze({ share: .62, turns: 2.6, r: .55, rise: .9, spin: 900, draw: 8, chunk: 3 }) });
// Scratch: the body's screen points (x, y on the ground, lift above it), filled each draw.
const SX = new Float32Array(N), SY = new Float32Array(N), SL = new Float32Array(N), SR = new Float32Array(N);
const P = { x: 0, y: 0 };
const spotAt = (i) => ((i * 7919 + 13) % 11); // which segments carry spots, and where (a fixed pattern, no randomness)
// The girth a share `u` (0 head .. 1 tail) down the body: a neck, a thick middle, a long thinning tail.
export function cobraGirth(u) { const T = COBRA.body.thick; return u < .06 ? .72 + u * 3 : u < T ? .9 + (u - .06) / (T - .06) * .1 : Math.max(.16, 1 - Math.pow((u - T) / (1 - T), 1.35) * .84); }
// The body's screen points for this frame: the trail; the front reared up (its ground points drawn in under the head); the coil wrapped
// round what it holds; the bulge swelling where the swallowed thing is.
function layBody(e, s, ox, oy, u, now, reduce) {
  const rear = Math.max(0, Math.min(1, Number(e.cobraRear) || 0)), B = COBRA.body, Sh = COBRA_SHAPE, rearN = Sh.rearN, h = e.cobraHeading || { x: e.facingX < 0 ? -1 : 1, y: 0 };
  for (let i = 0; i < N; i++) { cobraBodyPoint(e, i, P); SX[i] = (P.x + ox + .5) * s; SY[i] = (P.y + oy + .72) * s; SL[i] = 0; SR[i] = u * B.radius * cobraGirth(i / (N - 1)); }
  // the slither: the body's own curves ripple a little as it moves (drawn only)
  if (!reduce && !e.dead) { const t = now / 1000; for (let i = 2; i < N - 1; i++) { const dx = SX[i - 1] - SX[i + 1], dy = SY[i - 1] - SY[i + 1], m = Math.hypot(dx, dy) || 1, w = Math.sin(t * 2.2 - i * .5) * u * .03 * (i / N); SX[i] += -dy / m * w; SY[i] += dx / m * w; } }
  if (e.cobraCoilAt && !e.dead) { // the coil: the front of the body wound round the held Wayfarer, rising a little; the rest drawn in after it
    const C = Sh.coil, cx = (e.cobraCoilAt.x + ox + .5) * s, cy = (e.cobraCoilAt.y + oy + .72) * s, n = Math.floor(N * C.share), R = u * C.r, x0 = SX[n - 1], y0 = SY[n - 1];
    for (let i = 1; i < n; i++) { const a = i / n * TAU * C.turns + (reduce ? 0 : now / C.spin), r = R * (1.05 + .25 * (i / n)); SX[i] = cx + Math.cos(a) * r; SY[i] = cy + Math.sin(a) * r * .5; SL[i] = (1 - i / n) * u * C.rise; }
    SX[0] = cx + Math.cos(.4) * R * .8; SY[0] = cy; SL[0] = u * C.rise * 1.25;
    const dx = SX[n - 1] - x0, dy = SY[n - 1] - y0; for (let i = n; i < N; i++) { const k = Math.max(0, 1 - (i - n + 1) / C.draw); SX[i] += dx * k; SY[i] += dy * k; } }
  else if (rear > .01) { // the rear: the front rises into a column a little behind the head (the head stays near where it is)
    const bx = SX[0] - h.x * u * Sh.anchor, by = SY[0] - h.y * u * Sh.anchor;
    for (let i = 0; i < rearN; i++) { const t = i / rearN, k = rear * Sh.pull * (1 - t * .2), arch = Math.sin(Math.PI * t) * Sh.arch * u * rear; SX[i] = SX[i] + (bx - SX[i]) * k - h.x * arch; SY[i] = SY[i] + (by - SY[i]) * k - h.y * arch * .5; SL[i] = rear * B.rearHeight * u * Math.pow(1 - t, 1.15); }
    SX[0] += h.x * u * Sh.lean * rear; SY[0] += h.y * u * Sh.lean * .5 * rear; }
  if (e.cobraBulge > 0) { const g = Math.max(0, Math.min(1, Number(e.cobraGulp) || 0)), at = (.12 + .84 * g) * (N - 1), big = e.cobraBulge === 1 ? 1.9 : 1.45;
    for (let i = 0; i < N; i++) { const d = Math.abs(i - at); if (d < 3) SR[i] *= 1 + (big - 1) * (1 - d / 3); } }
}
// One stroke along points `from` down to `to` (a loop's stretch of the coil: no seams inside it), at the stretch's mean girth.
function run(ctx, from, to, color, widthK, lift = 0) {
  let r = 0; for (let i = from; i >= to; i--) r += SR[i]; r /= from - to + 1;
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, r * 2 * widthK); ctx.beginPath(); ctx.moveTo(SX[from], SY[from] - SL[from] - lift * SR[from]);
  for (let i = from - 1; i >= to; i--) ctx.lineTo(SX[i], SY[i] - SL[i] - lift * SR[i]); ctx.stroke();
}
function tube(ctx, from, to, color, widthK, lift = 0) {
  ctx.strokeStyle = color;
  for (let i = from; i > to; i--) { ctx.lineWidth = Math.max(1, (SR[i] + SR[i - 1]) * widthK); ctx.beginPath(); ctx.moveTo(SX[i], SY[i] - SL[i] - lift * SR[i]); ctx.lineTo(SX[i - 1], SY[i - 1] - SL[i - 1] - lift * SR[i - 1]); ctx.stroke(); }
}
// The body: an outline, the grey, a lighter ridge along its back, the black spots; the raised neck shows its pale belly scales.
export function drawCobraBody(ctx, e, s, now, ox = 0, oy = 0, { reduce = false, alpha = 1, dead = false } = {}) {
  const scale = Math.max(.6, Number(e.scale) || 1), u = s * scale * .8; cobraPools(e); layBody(e, s, ox, oy, u, now, reduce);
  const rear = Math.max(0, Math.min(1, Number(e.cobraRear) || 0)), hood = Math.max(0, Math.min(1, Number(e.cobraHood) || 0)), h = e.cobraHeading || { x: e.facingX < 0 ? -1 : 1, y: 0 };
  ctx.save(); ctx.globalAlpha = alpha; ctx.lineCap = "round"; ctx.lineJoin = "round";
  // its shadow along the ground
  ctx.globalAlpha = alpha * .25; ctx.strokeStyle = "#000"; for (let i = N - 1; i > 0; i--) { ctx.lineWidth = Math.max(1, SR[i] * 2.3); ctx.beginPath(); ctx.moveTo(SX[i] + SR[i] * .3, SY[i] + SR[i] * .45); ctx.lineTo(SX[i - 1] + SR[i] * .3, SY[i - 1] + SR[i] * .45); ctx.stroke(); }
  ctx.globalAlpha = alpha;
  tube(ctx, N - 1, 0, A.outline, 1.0 + .12);
  tube(ctx, N - 1, 0, dead ? A.scaleDark : A.scale, .88);
  tube(ctx, N - 1, 0, A.scaleLight, .3, .28);
  // the coil's loops: drawn again one segment at a time (outline, grey, ridge), back to front, so each loop shows its edge over the one
  // under it instead of melting into one grey mass
  if (e.cobraCoilAt && !dead) { const n = Math.floor(N * COBRA_SHAPE.coil.share), c = COBRA_SHAPE.coil.chunk; for (let i = n - 1; i > 0; i -= c) { const j = Math.max(0, i - c); run(ctx, i, j, A.outline, 1.12); run(ctx, i, j, A.scale, .88); run(ctx, i, j, A.scaleLight, .3, .28); } }
  // the raised neck's belly: pale scutes facing the camera when it faces down the screen
  if (rear > .2 && !e.cobraCoilAt && h.y > -.35) { ctx.globalAlpha = alpha * Math.min(1, (rear - .2) * 2); tube(ctx, 7, 0, A.belly, .55, -.05); ctx.strokeStyle = A.bellyLine; ctx.lineWidth = 1;
    for (let i = 1; i < 7; i++) { const y = SY[i] - SL[i], x = SX[i], r = SR[i] * .5; ctx.beginPath(); ctx.moveTo(x - r, y); ctx.lineTo(x + r, y); ctx.stroke(); } ctx.globalAlpha = alpha; }
  // the black spots: a fixed pattern down the body, on either side of the ridge
  ctx.fillStyle = A.spot;
  for (let i = 2; i < N - 1; i++) { const k = spotAt(i); if (k > 6) continue; const dx = SX[i - 1] - SX[i + 1], dy = (SY[i - 1] - SL[i - 1]) - (SY[i + 1] - SL[i + 1]), m = Math.hypot(dx, dy) || 1, nx = -dy / m, ny = dx / m, side = k % 2 ? 1 : -1, r = SR[i];
    const px = SX[i] + nx * r * .45 * side, py = SY[i] - SL[i] + ny * r * .35 * side - r * .1; ctx.beginPath(); ctx.ellipse(px, py, r * (.22 + (k % 3) * .06), r * .17, Math.atan2(dy, dx), 0, TAU); ctx.fill();
    if (k < 2) { ctx.beginPath(); ctx.arc(SX[i] - nx * r * .2 * side, SY[i] - SL[i] - r * .15, r * .1, 0, TAU); ctx.fill(); } }
  drawHoodAndHead(ctx, e, u, rear, hood, h, now, reduce, dead);
  ctx.restore();
  return u;
}
function drawHoodAndHead(ctx, e, u, rear, hood, h, now, reduce, dead) {
  const hx = SX[0], hy = SY[0] - SL[0], nx = SX[1], ny = SY[1] - SL[1], r = SR[1] * 1.05, front = h.y > -.35 && rear > .4, pose = e.cobraPose, t = now / 1000;
  // the hood: spread from the neck just under the head, wide and flat; its back spotted, its face pale with dark bars
  const spread = dead ? 0 : hood;
  if (spread > .05) { const w = r * (1 + (COBRA.body.hood - 1) * spread), hh = r * (1.7 + .9 * spread) * (front ? 1 : .62), nk = Math.atan2(hy - ny, hx - nx), back = rear > .4 ? .55 : 1.05, cx = front ? (hx + nx) / 2 : hx - Math.cos(nk) * hh * back, cy = front ? (hy + ny) / 2 + hh * .25 : hy - Math.sin(nk) * hh * back;
    // seen from the front (reared toward the camera) it stands upright; lying low it spreads flat across the neck, along the body
    const rot = front ? 0 : nk, ew = front ? w : hh, eh = front ? hh : w * (rear > .4 ? 1 : .82);
    ctx.fillStyle = A.outline; ctx.beginPath(); ctx.ellipse(cx, cy, ew + 2, eh + 2, rot, 0, TAU); ctx.fill();
    ctx.fillStyle = front ? A.belly : A.scale; ctx.beginPath(); ctx.ellipse(cx, cy, ew, eh, rot, 0, TAU); ctx.fill();
    if (front) { ctx.strokeStyle = A.scaleDark; ctx.lineWidth = Math.max(1, r * .16); for (let i = 0; i < 3; i++) { const y = cy + hh * (.05 + i * .28); ctx.beginPath(); ctx.ellipse(cx, y, w * (.75 - i * .15), hh * .08, 0, 0, Math.PI); ctx.stroke(); }
      ctx.fillStyle = A.scale; ctx.beginPath(); ctx.ellipse(cx - w * .82, cy, w * .22, hh * .82, 0, 0, TAU); ctx.ellipse(cx + w * .82, cy, w * .22, hh * .82, 0, 0, TAU); ctx.fill(); }
    else { ctx.fillStyle = A.spot; for (let i = 0; i < 6; i++) { const a = i * 1.1 + .4, lx = Math.cos(a) * ew * .55, ly = Math.sin(a) * eh * .5, px = cx + lx * Math.cos(rot) - ly * Math.sin(rot), py = cy + lx * Math.sin(rot) + ly * Math.cos(rot); ctx.beginPath(); ctx.ellipse(px, py, r * .2, r * .15, a, 0, TAU); ctx.fill(); } }
    if (!dead && (pose === "hypno" || pose === "hypnoWind") && !reduce) { ctx.strokeStyle = A.gaze + ".5)"; ctx.lineWidth = Math.max(1, r * .12); for (let i = 0; i < 3; i++) { const k = (t * 1.2 + i / 3) % 1; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse(cx, cy - hh * .3, w * (1 + k * 1.6), hh * (1 + k * 1.2), 0, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; } }
  // the head: a broad wedge along its heading (seen from above when on the ground; from the front, tilted, when reared)
  const open = OPEN_MOUTH.has(pose) && !dead, flick = !dead && !reduce && !open && Math.sin(t * 2.3 + (e.x || 0)) > .93;
  let ax = h.x, ay = h.y * .55 - rear * .55; const am = Math.hypot(ax, ay) || 1; ax /= am; ay /= am;
  const L = r * 2.2, W = r * 1.35, px = -ay, py = ax, tipx = hx + ax * L * .7, tipy = hy + ay * L * .7, bx = hx - ax * L * .35, by = hy - ay * L * .35;
  if (flick) { ctx.strokeStyle = A.tongue; ctx.lineWidth = Math.max(1, r * .12); ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.lineTo(tipx + ax * r * .8, tipy + ay * r * .8); ctx.lineTo(tipx + ax * r * 1.1 + px * r * .2, tipy + ay * r * 1.1 + py * r * .2); ctx.moveTo(tipx + ax * r * .8, tipy + ay * r * .8); ctx.lineTo(tipx + ax * r * 1.1 - px * r * .2, tipy + ay * r * 1.1 - py * r * .2); ctx.stroke(); }
  if (open) { // the jaws wide: the lower jaw drops, the pink mouth and two long fangs
    const gape = r * (pose === "lunge" || pose === "feast" ? 1.1 : .75);
    ctx.fillStyle = A.outline; ctx.beginPath(); ctx.moveTo(bx + px * W * .5, by + py * W * .5); ctx.lineTo(tipx + ax * r * .3 + px * gape * .3, tipy + ay * r * .3 + py * gape * .3 + gape * .5); ctx.lineTo(bx - px * W * .5, by - py * W * .5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = A.mouth; ctx.beginPath(); ctx.moveTo(bx + px * W * .35, by + py * W * .35); ctx.lineTo(tipx + ax * r * .2, tipy + ay * r * .2 + gape * .45); ctx.lineTo(bx - px * W * .35, by - py * W * .35); ctx.closePath(); ctx.fill();
    ctx.fillStyle = A.fang; for (const sd of [-1, 1]) { const fx = tipx - ax * r * .2 + px * W * .22 * sd, fy = tipy - ay * r * .2 + py * W * .22 * sd; ctx.beginPath(); ctx.moveTo(fx - r * .08, fy); ctx.lineTo(fx + r * .08, fy); ctx.lineTo(fx, fy + gape * .4); ctx.closePath(); ctx.fill(); } }
  ctx.fillStyle = A.outline; ctx.beginPath(); ctx.moveTo(tipx + ax * 2, tipy + ay * 2); ctx.quadraticCurveTo(hx + px * (W + 2), hy + py * (W + 2), bx, by); ctx.quadraticCurveTo(hx - px * (W + 2), hy - py * (W + 2), tipx + ax * 2, tipy + ay * 2); ctx.fill();
  ctx.fillStyle = dead ? A.scaleDark : A.scale; ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.quadraticCurveTo(hx + px * W, hy + py * W, bx, by); ctx.quadraticCurveTo(hx - px * W, hy - py * W, tipx, tipy); ctx.fill();
  ctx.fillStyle = A.scaleLight; ctx.beginPath(); ctx.ellipse(hx - ax * r * .1, hy - ay * r * .1 - r * .12, W * .35, L * .22, Math.atan2(ay, ax) + Math.PI / 2, 0, TAU); ctx.fill();
  // the eyes: dark, with a glint (gold and glowing while it holds a gaze); shut when dead
  for (const sd of [-1, 1]) { const ex = hx + ax * r * .15 + px * W * .55 * sd, ey = hy + ay * r * .15 + py * W * .55 * sd - r * .1;
    if (dead) { ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, r * .1); ctx.beginPath(); ctx.moveTo(ex - r * .15, ey); ctx.lineTo(ex + r * .15, ey); ctx.stroke(); continue; }
    const gaze = pose === "hypno" || pose === "hypnoWind";
    if (gaze) { ctx.fillStyle = A.gaze + (reduce ? ".6)" : (.45 + .35 * Math.sin(t * 9)).toFixed(2) + ")"); ctx.beginPath(); ctx.arc(ex, ey, r * .42, 0, TAU); ctx.fill(); }
    ctx.fillStyle = gaze ? "#ffcf5a" : A.eye; ctx.beginPath(); ctx.arc(ex, ey, r * .2, 0, TAU); ctx.fill(); ctx.fillStyle = A.eyeGlint; ctx.beginPath(); ctx.arc(ex - r * .06, ey - r * .07, r * .07, 0, TAU); ctx.fill(); }
  // the dark band behind the eyes
  ctx.strokeStyle = A.spot; ctx.lineWidth = Math.max(1, r * .14); ctx.beginPath(); ctx.moveTo(hx - ax * r * .45 + px * W * .7, hy - ay * r * .45 + py * W * .7); ctx.quadraticCurveTo(hx - ax * r * .7, hy - ay * r * .7, hx - ax * r * .45 - px * W * .7, hy - ay * r * .45 - py * W * .7); ctx.stroke();
}

// ---------------------------------------------------------------- it, in the world
export function drawKingCobra(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), fade = e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1;
  const stun = Math.max(0, Math.min(1, Number(e.poiseBreak) || 0));
  ctx.save();
  if (stun > 0 && !reduce && !e.dead) { const k = (e.x + ox + .5) * s, b = (e.y + oy + .7) * s, sway = Math.sin(now / 1000 * 7) * .05 * stun; ctx.translate(k, b); ctx.rotate(sway); ctx.translate(-k, -b); }
  drawCobraBody(ctx, e, s, now, ox, oy, { reduce, alpha: fade, dead: !!e.dead });
  if (e.hitFlash > 0 && !e.dead) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2) * fade; ctx.fillStyle = "#fff6ea"; ctx.beginPath(); ctx.arc(SX[0], SY[0] - SL[0], SR[1] * 2.4, 0, TAU); ctx.fill(); }
  ctx.restore();
  return true;
}

// A shed husk: a pale, hollow, translucent length of skin with its scale pattern, curled in an S along (ax, ay). `len` in pixels.
export function drawHusk(ctx, x, y, ax, ay, len, girth, alpha, now = 0) {
  const px = -ay, py = ax; ctx.save(); ctx.lineCap = "round"; ctx.globalAlpha = alpha;
  const pts = 7; ctx.strokeStyle = A.huskEdge + ".9)"; ctx.lineWidth = Math.max(2, girth * 2.2);
  ctx.beginPath(); for (let i = 0; i <= pts; i++) { const t = i / pts - .5, w = Math.sin(t * TAU * .9) * girth * 1.6, X = x + ax * len * t + px * w, Y = y + (ay * len * t + py * w) * .6; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); } ctx.stroke();
  ctx.strokeStyle = A.husk + ".75)"; ctx.lineWidth = Math.max(1.5, girth * 1.6); ctx.stroke();
  ctx.strokeStyle = A.huskEdge + ".55)"; ctx.lineWidth = 1; // the empty scales: little crossing marks along it
  for (let i = 1; i < pts * 2; i++) { const t = i / (pts * 2) - .5, w = Math.sin(t * TAU * .9) * girth * 1.6, X = x + ax * len * t + px * w, Y = y + (ay * len * t + py * w) * .6; ctx.beginPath(); ctx.moveTo(X - girth * .5, Y - girth * .3); ctx.lineTo(X + girth * .5, Y + girth * .3); ctx.stroke(); }
  ctx.restore();
}
// Its ground: venom puddles, husks, globs in flight, the fang marks, bursts. `capture`: Close View's floor (only what lies on the ground).
export function drawCobraGround(ctx, e, s, now = 0, { quiet = false, capture = false } = {}) {
  const F = e?.cobraFx; if (!F) return false; const t = quiet ? 0 : now / 1000;
  const gx = (x) => (x + .5) * s, gy = (y) => (y + .72) * s;
  ctx.save(); ctx.lineCap = "round";
  for (const q of F.puddles) { if (!q.on) continue; const k = q.t / (q.life || 1), r = q.r * s * (1 - .25 * Math.max(0, (k - .7) / .3)), x = gx(q.x), y = gy(q.y);
    ctx.globalAlpha = Math.max(0, Math.min(1, (1 - k) * 2.5)); ctx.fillStyle = A.venomDeep; ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.venom; ctx.beginPath(); ctx.ellipse(x, y, r * .78, r * .42, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.venomFoam; for (let i = 0; i < 3; i++) { const ph = (t * 1.1 + i * .33) % 1, a = i * 2.1 + q.x; ctx.globalAlpha = Math.max(0, (1 - ph) * (1 - k)); ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * .45, y + Math.sin(a) * r * .22, s * .045 * (.5 + ph), 0, TAU); ctx.fill(); } }
  ctx.globalAlpha = 1;
  for (const q of F.husks) { if (!q.on) continue; const k = q.t / (q.life || 1); drawHusk(ctx, gx(q.x), gy(q.y), q.ax, q.ay, s * 2.2, s * .16, Math.max(0, Math.min(1, (1 - k) * 4)) * (q.stood > 0 && !quiet ? .75 + .25 * Math.sin(t * 20) : 1), now); }
  if (!capture) {
    for (const q of F.globs) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y) - s * .55, m = Math.hypot(q.vx, q.vy) || 1;
      ctx.globalAlpha = .5; ctx.strokeStyle = A.venom; ctx.lineWidth = Math.max(2, s * .12); ctx.beginPath(); ctx.moveTo(x - q.vx / m * s * .6, y - q.vy / m * s * .6); ctx.lineTo(x, y); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = A.venom; ctx.strokeStyle = A.venomDeep; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.arc(x, y, q.r * s * .55, 0, TAU); ctx.fill(); ctx.stroke(); }
    // the fang marks: two curved streaks hanging at head height, pale with a green edge; faint until they arm
    for (const q of F.fangs) { if (!q.on) continue; const k = q.t / (q.life || 1), armed = q.t >= COBRA.recoil.arm, ax = gx(q.x0), ay = gy(q.y0) - s * .7, bx = gx(q.x1), by = gy(q.y1) - s * .7;
      ctx.globalAlpha = (armed ? 1 : .45) * Math.max(0, 1 - k * k) * (q.spent ? .5 : 1); ctx.strokeStyle = A.venom; ctx.lineWidth = Math.max(3, q.r * s * 1.2); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2, (ay + by) / 2 + s * .25, bx, by); ctx.stroke();
      ctx.strokeStyle = A.fang; ctx.lineWidth = Math.max(1.5, q.r * s * .45); ctx.stroke(); }
    for (const q of F.bursts) { if (!q.on) continue; const k = q.t / (q.total || 1), x = gx(q.x), y = gy(q.y), r = q.r * s * (.4 + .8 * k); ctx.globalAlpha = Math.max(0, 1 - k);
      if (q.kind === 1) { ctx.fillStyle = A.venom; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, d = r * (.6 + .4 * k); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .55 - s * .3 * Math.sin(Math.PI * k), s * .06, 0, TAU); ctx.fill(); } continue; }
      if (q.kind === 2) { ctx.strokeStyle = A.fang; ctx.lineWidth = Math.max(1.5, s * .05); for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(x + sd * r * .3, y - s * .9); ctx.lineTo(x + sd * r * .2, y - s * .9 + r * .8); ctx.stroke(); } continue; }
      if (q.kind === 3) { ctx.fillStyle = A.husk + ".9)"; for (let i = 0; i < 9; i++) { const a = i * 2.4, d = q.r * s * (.2 + 1.1 * k); ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * d, y + Math.sin(a) * d * .55 - s * (1 - k) * .5, s * .06, s * .035, a, 0, TAU); ctx.fill(); } continue; }
      if (q.kind === 4) { ctx.strokeStyle = A.scaleDark; ctx.lineWidth = Math.max(2, s * .07 * (1 - k)); ctx.beginPath(); ctx.ellipse(x, y - s * .4, r, r * .6, 0, 0, TAU); ctx.stroke(); continue; }
      ctx.strokeStyle = A.scaleLight; ctx.lineWidth = Math.max(2, s * .08 * (1 - k)); ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, TAU); ctx.stroke(); }
  }
  ctx.restore(); return true;
}
// The Shed Husk's husks (its Echo): the same pale skins, smaller, where the Wayfarer shed them.
export function drawEchoHusks(ctx, husks, s, now = 0) {
  if (!Array.isArray(husks)) return false; let any = false;
  for (const q of husks) { if (!q.on) continue; any = true; const k = q.t / (q.life || 1); drawHusk(ctx, (q.x + .5) * s, (q.y + .72) * s, .8, .6, s * 1.1, s * .1, Math.max(0, Math.min(1, (1 - k) * 4)) * .9, now); }
  return any;
}
// The hypnosis cue over the Wayfarer's head: a slowly turning golden spiral and a ring emptying with the time left. No instruction text
// (Tim, 2026-12-05): mashing attack or dodge still shortens it; the player just has to know it.
// (x, y): the feet in pixels. `left`, `total`: seconds.
export function drawHypnoCue(ctx, x, y, s, left, total, now = 0, quiet = false) {
  if (!(left > 0)) return false; const cx = x, cy = y - s * 1.55, r = s * .28, k = Math.max(0, Math.min(1, left / (total || 1))), spin = quiet ? 0 : now / 600;
  ctx.save(); ctx.lineCap = "round";
  ctx.strokeStyle = "rgba(40,24,0,.55)"; ctx.lineWidth = Math.max(2, r * .25); ctx.beginPath(); ctx.arc(cx, cy, r * 1.35, 0, TAU); ctx.stroke();
  ctx.strokeStyle = "#ffcf5a"; ctx.beginPath(); ctx.arc(cx, cy, r * 1.35, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
  ctx.strokeStyle = "#ffe9a8"; ctx.lineWidth = Math.max(1.5, r * .14); ctx.beginPath();
  for (let i = 0; i <= 40; i++) { const a = i / 40 * TAU * 2.5 + spin, rr = r * i / 40; const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke();
  ctx.restore(); return true;
}
// A husk's freeze on the Wayfarer: pale scales locked round her legs (drawn at her feet while frozen).
export function drawHuskFreeze(ctx, x, y, s, k) {
  if (!(k > 0)) return false; ctx.save(); ctx.globalAlpha = Math.min(1, k * 3);
  ctx.fillStyle = A.husk + ".8)"; ctx.strokeStyle = A.huskEdge + ".9)"; ctx.lineWidth = 1.5;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.ellipse(x, y - s * (.08 + i * .14), s * (.26 - i * .03), s * .07, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  ctx.restore(); return true;
}
