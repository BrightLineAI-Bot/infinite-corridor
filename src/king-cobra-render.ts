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
export const COBRA_SHAPE = Object.freeze({ rearN: 7, pull: .88, anchor: .55, lean: .25, arch: .35, coil: Object.freeze({ share: .62, turns: 2.6, r: .55, rise: .9, spin: 900, draw: 8, chunk: 3 }) });
// The hood (Tim, 2026-12-05: "a tall, narrow spade, the neck itself spread by its ribs, not a disc round the head"): it runs down the
// neck from `from` to `to` points behind the head (the head sits on its upper edge), widest `peak` of the way down, its upper edge `top`
// of that width and closing to `tail` where it meets the neck; `ribs` ribs a side fan out as it spreads. Seen edge on (the Cobra side on
// to the camera) it narrows to `edge` of its width and stands `flap` girths out behind the neck: a thin, gently curved flap. The front:
// pale throat scales, `rim` of the width grey at the curled edges, `bars` dark bands down the throat; the back: grey, spotted, a faint chevron.
// The head: `len` × `wide` girths, broad and flat, a rounded snout, eyes `eye` girths across; tilted `tilt` forward toward its aim.
// Sway (reared only): the raised column and head sway `sway` tiles at `swayRate` rad/s; `hypno` tiles at `hypnoRate` under the gaze; each
// strike bobs the head `bob` tiles at `bobRate` rad/s.
export const COBRA_HOOD = Object.freeze({ from: .45, to: 5.5, peak: .28, top: .6, tail: 0, straight: .7, ribs: 5, edge: .2, flap: .9, rim: .2, bars: Object.freeze([.42, .6, .78]),
  len: 2.6, wide: 1, eye: .13, tilt: .14, sway: .07, swayRate: 1.15, hypno: .2, hypnoRate: 2.3, bob: .2, bobRate: 13 });
// Where the spots sit on the hood's back (s down it, v across it), fixed.
const HOOD_SPOTS = Object.freeze([[.2, -.62], [.24, .6], [.42, -.78], [.46, .74], [.55, -.4], [.58, .42], [.7, -.62], [.74, .6], [.36, -.32], [.33, .3]]);
export const COBRA_BOB_POSES = new Set(["lunge", "bite", "flurry", "spit", "feast"]);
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
    SX[0] += h.x * u * Sh.lean * rear; SY[0] += h.y * u * Sh.lean * .5 * rear;
    if (!reduce && !e.dead) { // reared, it sways: the column and head side to side (wider and slower-lidded under the gaze); a strike bobs the head down and forward
      const H = COBRA_HOOD, gz = e.cobraPose === "hypno" || e.cobraPose === "hypnoWind", t = now / 1000, sw = u * (H.sway * rear + (gz ? H.hypno : 0)) * Math.sin(t * (gz ? H.hypnoRate : H.swayRate) + (e.x || 0) * .7), bob = COBRA_BOB_POSES.has(e.cobraPose) ? u * H.bob * Math.max(0, Math.sin(t * H.bobRate)) : 0;
      for (let i = 0; i < rearN; i++) { const k = Math.pow(1 - i / rearN, 1.4); SX[i] += -h.y * sw * k + h.x * bob * k; SY[i] += h.x * sw * k * .5 + h.y * bob * k * .5; SL[i] -= bob * k * .6; } } }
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
const HK = 12, ELX = new Float32Array(HK + 1), ELY = new Float32Array(HK + 1), ERX = new Float32Array(HK + 1), ERY = new Float32Array(HK + 1), ECX = new Float32Array(HK + 1), ECY = new Float32Array(HK + 1), ENX = new Float32Array(HK + 1), ENY = new Float32Array(HK + 1), EHW = new Float32Array(HK + 1);
const Q = { x: 0, y: 0 };
function spineAt(fi) { const i = Math.max(0, Math.min(N - 2, Math.floor(fi))), f = Math.max(0, Math.min(1, fi - i)); Q.x = SX[i] + (SX[i + 1] - SX[i]) * f; Q.y = SY[i] - SL[i] + ((SY[i + 1] - SL[i + 1]) - (SY[i] - SL[i])) * f; return Q; }
const neckR = (fi) => { const i = Math.max(0, Math.min(N - 2, Math.floor(fi))), k = Math.max(0, Math.min(1, fi - i)); return (SR[i] + (SR[i + 1] - SR[i]) * k) * .95; };
export const cobraHoodShape = (s) => { const H = COBRA_HOOD; return s < H.peak ? H.top + (1 - H.top) * Math.sin(Math.PI / 2 * s / H.peak) : H.tail + (1 - H.tail) * (.5 + .5 * Math.cos(Math.PI * (s - H.peak) / (1 - H.peak))); };
// A point on the hood: `s` down it, `v` across it (-1 one edge, 1 the other).
function hoodPt(s, v) { const k = Math.min(HK - 1, Math.floor(s * HK)), f = s * HK - k, cx = ECX[k] + (ECX[k + 1] - ECX[k]) * f, cy = ECY[k] + (ECY[k + 1] - ECY[k]) * f, w = (EHW[k] + (EHW[k + 1] - EHW[k]) * f) * v;
  Q.x = cx + (ENX[k] + (ENX[k + 1] - ENX[k]) * f) * w; Q.y = cy + (ENY[k] + (ENY[k + 1] - ENY[k]) * f) * w; return Q; }
// Its outline: `pad` px beyond the edges, but none where it closes into the neck (so no seam across the neck there).
function hoodPath(ctx, grow, pad = 0) { const pd = (k) => pad * (k === HK ? 0 : 1); ctx.beginPath(); ctx.moveTo(ECX[0] + ENX[0] * (EHW[0] * grow + pad), ECY[0] + ENY[0] * (EHW[0] * grow + pad));
  for (let k = 1; k <= HK; k++) ctx.lineTo(ECX[k] + ENX[k] * (EHW[k] * grow + pd(k)), ECY[k] + ENY[k] * (EHW[k] * grow + pd(k)));
  for (let k = HK; k >= 0; k--) ctx.lineTo(ECX[k] - ENX[k] * (EHW[k] * grow + pd(k)), ECY[k] - ENY[k] * (EHW[k] * grow + pd(k)));
  // its upper edge: a shallow round shoulder behind the head
  const tx = ECX[0] - (ECX[1] - ECX[0]) * 1.4, ty = ECY[0] - (ECY[1] - ECY[0]) * 1.4; const up = Math.hypot(tx - ECX[0], ty - ECY[0]) || 1; ctx.quadraticCurveTo(tx + (ECX[0] - tx) * (1 - grow) - (ECX[0] - tx) / up * pad, ty + (ECY[0] - ty) * (1 - grow) - (ECY[0] - ty) / up * pad, ECX[0] + ENX[0] * (EHW[0] * grow + pad), ECY[0] + ENY[0] * (EHW[0] * grow + pad)); ctx.closePath(); }
function drawHood(ctx, e, r, rear, spread, h, t, reduce) {
  const H = COBRA_HOOD, coil = !!e.cobraCoilAt, to = coil ? 2.4 : H.to, rk = Math.max(0, Math.min(1, (rear - .2) / .5)), ay = Math.abs(h.y);
  // how it faces the camera: flat on the ground it is seen from above (its back); reared, its face turns with the heading, edge on side on
  const view = 1 + (H.edge + (1 - H.edge) * ay - 1) * rk, side = Math.max(0, Math.min(1, (.6 - ay) / .45)) * rk, front = rk > .5 && h.y > -.08 && side < .7;
  const wide = r * (COBRA.body.hood - 1) * spread;
  // its midline: mostly the straight line from under the head to the neck (it stands flat, not bowed with the column)
  spineAt(H.from); const x0 = Q.x, y0 = Q.y; spineAt(to); const x1 = Q.x, y1 = Q.y; let tx = x1 - x0, ty = y1 - y0; const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
  for (let k = 0; k <= HK; k++) { const s = k / HK; spineAt(H.from + (to - H.from) * s); Q.x += (x0 + (x1 - x0) * s - Q.x) * H.straight; Q.y += (y0 + (y1 - y0) * s - Q.y) * H.straight;
    let nx = -ty, ny = tx; if (nx * -h.x + ny * -h.y * .3 < 0) { nx = -nx; ny = -ny; } // n points behind the Cobra (its flap side when side on)
    const sh = cobraHoodShape(s), nr = neckR(H.from + (to - H.from) * s), hw = (nr + wide * sh * view) * (1 - side) + (nr * .55 + wide * sh * .22) * side, back = side * (r * .55 + wide * sh * H.flap * .5);
    ECX[k] = Q.x + nx * back; ECY[k] = Q.y + ny * back; ENX[k] = nx; ENY[k] = ny; EHW[k] = hw;
    ELX[k] = ECX[k] + nx * hw; ELY[k] = ECY[k] + ny * hw; ERX[k] = ECX[k] - nx * hw; ERY[k] = ECY[k] - ny * hw; }
  ctx.fillStyle = A.outline; hoodPath(ctx, 1, 2.5); ctx.fill();
  ctx.fillStyle = A.scale; hoodPath(ctx, 1); ctx.fill();
  const lw = Math.max(1, r * .07);
  if (front) { // the face: pale throat inside a grey rim (the edges curl forward: it is cupped), the ribs faint under the skin, dark bands down the throat
    ctx.fillStyle = A.belly; hoodPath(ctx, 1 - H.rim); ctx.fill();
    ctx.strokeStyle = A.bellyLine; ctx.lineWidth = lw; ctx.globalAlpha = .55 * spread;
    for (let i = 1; i <= H.ribs; i++) { const s0 = .1 + .72 * i / (H.ribs + 1), s1 = Math.min(1, s0 + .06 + .3 * (1 - spread)); for (let v = -1; v <= 1; v += 2) { hoodPt(s0, v * .12); const x0 = Q.x, y0 = Q.y; hoodPt(s1, v * .78); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(Q.x, Q.y); ctx.stroke(); } }
    ctx.globalAlpha = 1; ctx.strokeStyle = A.scaleDark; ctx.lineWidth = Math.max(1, r * .2);
    for (let j = 0; j < H.bars.length; j++) { const s0 = H.bars[j]; hoodPt(s0, -.5); const x0 = Q.x, y0 = Q.y; hoodPt(s0 + .05, 0); const cx = Q.x, cy = Q.y; hoodPt(s0, .5); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, Q.x, Q.y); ctx.stroke(); } }
  else { // the back: grey, a lighter ridge down the middle, the ribs, a faint darker chevron, black spots
    ctx.globalAlpha = .45 * spread; ctx.strokeStyle = A.scaleDark; ctx.lineWidth = lw;
    for (let i = 1; i <= H.ribs; i++) { const s0 = .1 + .72 * i / (H.ribs + 1), s1 = Math.min(1, s0 + .06 + .3 * (1 - spread)); for (let v = -1; v <= 1; v += 2) { hoodPt(s0, v * .1); const x0 = Q.x, y0 = Q.y; hoodPt(s1, v * .85); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(Q.x, Q.y); ctx.stroke(); } }
    ctx.globalAlpha = .35 * spread; ctx.lineWidth = Math.max(1, r * .22); hoodPt(.42, -.62); ctx.beginPath(); ctx.moveTo(Q.x, Q.y); hoodPt(.16, 0); ctx.lineTo(Q.x, Q.y); hoodPt(.42, .62); ctx.lineTo(Q.x, Q.y); ctx.stroke();
    ctx.globalAlpha = 1; ctx.strokeStyle = A.scaleLight; ctx.lineWidth = Math.max(1, neckR(to) * .5); hoodPt(.02, 0); ctx.beginPath(); ctx.moveTo(Q.x, Q.y); hoodPt(.98, 0); ctx.lineTo(Q.x, Q.y); ctx.stroke();
    ctx.fillStyle = A.spot; const sr = r * (.16 + .06 * view); for (let j = 0; j < HOOD_SPOTS.length; j++) { hoodPt(HOOD_SPOTS[j][0], HOOD_SPOTS[j][1]); ctx.beginPath(); ctx.ellipse(Q.x, Q.y, sr * (side > .5 ? .6 : 1), sr * .75, 0, 0, TAU); ctx.fill(); }
    if (side > .3 && rk > .5 && h.y > -.35) { ctx.strokeStyle = A.belly; ctx.globalAlpha = Math.min(1, (side - .3) * 3); ctx.lineWidth = Math.max(1, r * .2); hoodPt(.05, -.82); ctx.beginPath(); ctx.moveTo(Q.x, Q.y); for (let k = 1; k <= 8; k++) { hoodPt(k / 8 * .95, -.82); ctx.lineTo(Q.x, Q.y); } ctx.stroke(); ctx.globalAlpha = 1; } }
  if (!reduce && (e.cobraPose === "hypno" || e.cobraPose === "hypnoWind")) { hoodPt(.3, 0); const cx = Q.x, cy = Q.y, hw = EHW[4] * 1.2, hh = Math.hypot(ECX[HK] - ECX[0], ECY[HK] - ECY[0]) * .6 + r;
    ctx.strokeStyle = A.gaze + ".5)"; ctx.lineWidth = Math.max(1, r * .12); for (let i = 0; i < 3; i++) { const k = (t * 1.2 + i / 3) % 1; ctx.globalAlpha = 1 - k; ctx.beginPath(); ctx.ellipse(cx, cy, hw * (1 + k * 1.6), hh * (1 + k * 1.2), 0, 0, TAU); ctx.stroke(); } ctx.globalAlpha = 1; }
}
function drawHoodAndHead(ctx, e, u, rear, hood, h, now, reduce, dead) {
  const H = COBRA_HOOD, hx = SX[0], hy = SY[0] - SL[0], r = SR[1] * 1.05, pose = e.cobraPose, t = now / 1000, spread = dead ? 0 : hood;
  if (spread > .04) drawHood(ctx, e, r, rear, spread, h, t, reduce);
  // the head: broad, a little flat, a rounded snout; held level on top of the hood, tilted a touch forward toward its aim (seen from
  // above on the ground; foreshortened when it looks at the camera)
  const open = OPEN_MOUTH.has(pose) && !dead, flick = !dead && !reduce && !open && Math.sin(t * 2.3 + (e.x || 0)) > .93;
  let ax = h.x, ay = h.y * .55 + rear * H.tilt; const am = Math.hypot(ax, ay) || 1, fore = Math.max(.62, Math.min(1, am)); ax /= am; ay /= am;
  const L = r * H.len * fore, W = r * H.wide, px = -ay, py = ax, tipx = hx + ax * L * .62, tipy = hy + ay * L * .62, bx = hx - ax * L * .38, by = hy - ay * L * .38;
  if (flick) { const fk = r * (.7 + .35 * Math.sin(t * 40)); ctx.strokeStyle = A.tongue; ctx.lineWidth = Math.max(1, r * .1); ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.lineTo(tipx + ax * fk, tipy + ay * fk);
    ctx.lineTo(tipx + ax * (fk + r * .3) + px * r * .18, tipy + ay * (fk + r * .3) + py * r * .18); ctx.moveTo(tipx + ax * fk, tipy + ay * fk); ctx.lineTo(tipx + ax * (fk + r * .3) - px * r * .18, tipy + ay * (fk + r * .3) - py * r * .18); ctx.stroke(); }
  if (open) { // the jaws wide: the lower jaw drops, the pink mouth and two long fangs
    const gape = r * (pose === "lunge" || pose === "feast" ? 1.1 : .75);
    ctx.fillStyle = A.outline; ctx.beginPath(); ctx.moveTo(bx + px * W * .5, by + py * W * .5); ctx.lineTo(tipx + ax * r * .3 + px * gape * .3, tipy + ay * r * .3 + py * gape * .3 + gape * .5); ctx.lineTo(bx - px * W * .5, by - py * W * .5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = A.mouth; ctx.beginPath(); ctx.moveTo(bx + px * W * .35, by + py * W * .35); ctx.lineTo(tipx + ax * r * .2, tipy + ay * r * .2 + gape * .45); ctx.lineTo(bx - px * W * .35, by - py * W * .35); ctx.closePath(); ctx.fill();
    ctx.fillStyle = A.fang; for (let sd = -1; sd <= 1; sd += 2) { const fx = tipx - ax * r * .25 + px * W * .25 * sd, fy = tipy - ay * r * .25 + py * W * .25 * sd; ctx.beginPath(); ctx.moveTo(fx - r * .08, fy); ctx.lineTo(fx + r * .08, fy); ctx.lineTo(fx, fy + gape * .4); ctx.closePath(); ctx.fill(); } }
  // the outline: from the back of the head out over the temples (its widest), in along the jaw to a rounded snout
  for (let pass = 0; pass < 2; pass++) { const g = pass ? 0 : 2, Wg = W + g; ctx.fillStyle = pass ? (dead ? A.scaleDark : A.scale) : A.outline; ctx.beginPath();
    ctx.moveTo(bx - ax * g + px * Wg * .72, by - ay * g + py * Wg * .72);
    ctx.bezierCurveTo(hx - ax * L * .18 + px * Wg * 1.02, hy - ay * L * .18 + py * Wg * 1.02, hx + ax * L * .3 + px * Wg * .9, hy + ay * L * .3 + py * Wg * .9, tipx - ax * L * .12 + px * Wg * .52, tipy - ay * L * .12 + py * Wg * .52);
    ctx.quadraticCurveTo(tipx + ax * (L * .1 + g), tipy + ay * (L * .1 + g), tipx - ax * L * .12 - px * Wg * .52, tipy - ay * L * .12 - py * Wg * .52);
    ctx.bezierCurveTo(hx + ax * L * .3 - px * Wg * .9, hy + ay * L * .3 - py * Wg * .9, hx - ax * L * .18 - px * Wg * 1.02, hy - ay * L * .18 - py * Wg * 1.02, bx - ax * g - px * Wg * .72, by - ay * g - py * Wg * .72);
    ctx.quadraticCurveTo(bx - ax * (L * .12 + g), by - ay * (L * .12 + g), bx - ax * g + px * Wg * .72, by - ay * g + py * Wg * .72); ctx.fill(); }
  // the crown: big smooth plates on top (a light sheen; faint seams: the back pair split down the middle, the curve in front of them, the snout's edge)
  ctx.fillStyle = A.scaleLight; ctx.globalAlpha = .55; ctx.beginPath(); ctx.ellipse(hx + ax * L * .02, hy + ay * L * .02, W * .55, L * .32, Math.atan2(ay, ax) + Math.PI / 2, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
  ctx.strokeStyle = A.scaleDark; ctx.lineWidth = Math.max(1, r * .05); ctx.globalAlpha = .45; ctx.beginPath();
  ctx.moveTo(hx - ax * L * .02, hy - ay * L * .02); ctx.lineTo(hx - ax * L * .34, hy - ay * L * .34);
  ctx.moveTo(hx - ax * L * .12 + px * W * .6, hy - ay * L * .12 + py * W * .6); ctx.quadraticCurveTo(hx + ax * L * .12, hy + ay * L * .12, hx - ax * L * .12 - px * W * .6, hy - ay * L * .12 - py * W * .6);
  ctx.moveTo(hx + ax * L * .4 + px * W * .42, hy + ay * L * .4 + py * W * .42); ctx.quadraticCurveTo(hx + ax * L * .56, hy + ay * L * .56, hx + ax * L * .4 - px * W * .42, hy + ay * L * .4 - py * W * .42); ctx.stroke(); ctx.globalAlpha = 1;
  // the eyes: small and dark, with a glint (gold and glowing while it holds a gaze); shut when dead
  const gaze = pose === "hypno" || pose === "hypnoWind";
  for (let sd = -1; sd <= 1; sd += 2) { const ex = hx + ax * L * .22 + px * W * .74 * sd, ey = hy + ay * L * .22 + py * W * .74 * sd, er = r * H.eye;
    if (dead) { ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, r * .08); ctx.beginPath(); ctx.moveTo(ex - er, ey); ctx.lineTo(ex + er, ey); ctx.stroke(); continue; }
    if (gaze) { ctx.fillStyle = A.gaze + (reduce ? ".6)" : (.45 + .35 * Math.sin(t * 9)).toFixed(2) + ")"); ctx.beginPath(); ctx.arc(ex, ey, er * 3, 0, TAU); ctx.fill(); }
    ctx.fillStyle = gaze ? "#ffcf5a" : A.eye; ctx.beginPath(); ctx.arc(ex, ey, er, 0, TAU); ctx.fill(); ctx.fillStyle = A.eyeGlint; ctx.beginPath(); ctx.arc(ex - er * .35, ey - er * .4, er * .4, 0, TAU); ctx.fill(); }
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
      if (q.kind === 2) { ctx.strokeStyle = A.fang; ctx.lineWidth = Math.max(1.5, s * .05); for (let sd = -1; sd <= 1; sd += 2) { ctx.beginPath(); ctx.moveTo(x + sd * r * .3, y - s * .9); ctx.lineTo(x + sd * r * .2, y - s * .9 + r * .8); ctx.stroke(); } continue; }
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
