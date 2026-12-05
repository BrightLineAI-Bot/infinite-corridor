// The King Cobra in Standard View (Tim, 2026-12-05): a very long grey snake spotted black, slithering in S-curves along the ground,
// rearing up with its broad hood spread. Its body follows the trail its head laid (king-cobra.ts e.cobraFx.trail); its poses read only the
// pose contract (e.cobraPose, e.cobraRear, e.cobraHood, e.cobraBulge, e.cobraGulp, e.cobraCoilAt). Its ground: venom globs and
// puddles, fang marks in the air, shed husks, bursts; the Echo's husks; the HUD's venom icon and the hypnosis cue. Pure drawing: no state
// but what it is handed, nothing allocated per frame beyond canvas calls (its scratch points are module-level).
import { COBRA, cobraPools, cobraBodyPoint } from "./king-cobra.ts";

const TAU = Math.PI * 2;
// Tim's colours: grey with black spots; a pale belly and throat; venom green.
export const COBRA_ART = Object.freeze({
  scale: "#8f8d88", scaleLight: "#b4b1ab", ridge: "#a3a19b", scaleDark: "#5f5d59", outline: "#1c1b1a", spot: "#141414", belly: "#ddd6c4", bellyLine: "#a59d88",
  eye: "#1a1208", eyeGlint: "#f6e7b0", gaze: "rgba(255,214,120,", mouth: "#7a2b33", mouthIn: "#ecd2cc", fang: "#efe6cf", tongue: "#3a0d16",
  venom: "#7dd34a", venomDeep: "#2f6a1a", venomFoam: "#d8ff9a", husk: "rgba(214,208,192,", huskEdge: "rgba(120,114,100,",
});
const A = COBRA_ART;
export const COBRA_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", edge: "rgba(255,130,210,.72)" });
const N = COBRA.body.points;
// The body's drawn shape (both views; presentation only): the rear's column (`rearN` points pulled `pull` of the way in to a point `anchor`
// tiles a unit behind the head, the head `lean` forward, the column bowed back `arch` at its middle: a swan's neck, not a post); the coil (the front `share` wound `turns` times, `r` out, rising `rise` to the head,
// turning a full circle each `spin` ms; the rest of the body drawn in after it over `draw` points; its loops drawn `chunk` points at a time).
export const COBRA_SHAPE = Object.freeze({ rearN: 10, rise: .6, liftPow: 2, leanN: 3, pull: .88, anchor: .55, lean: .25, arch: .35, coil: Object.freeze({ share: .62, turns: 2.6, r: .55, rise: .9, spin: 900, draw: 8, chunk: 3 }) });
// The hood (Tim, 2026-12-05: "a tall, narrow spade, the neck itself spread by its ribs, not a disc round the head"): it runs down the
// neck from `from` to `to` points behind the head (the head sits on its upper edge), widest `peak` of the way down, its upper edge `top`
// of that width and closing to `tail` where it meets the neck; `ribs` ribs a side fan out as it spreads. Seen edge on (the Cobra side on
// to the camera) it narrows to `edge` of its width and stands `flap` girths out behind the neck: a thin, gently curved flap. The front:
// pale throat scales, `rim` of the width grey at the curled edges, `bars` dark bands down the throat; the back: plain grey, pale
// chevrons (COBRA_CHEVRONS).
// The head: `len` × `wide` girths, broad and flat, a blunt wedge of a snout, eyes `eye` girths across; tilted `tilt` forward toward its aim.
// Sway (reared only): the raised column and head sway `sway` tiles at `swayRate` rad/s; `hypno` tiles at `hypnoRate` under the gaze; each
// strike bobs the head `bob` tiles at `bobRate` rad/s.
export const COBRA_HOOD = Object.freeze({ from: .45, to: 5.5, peak: .28, top: .6, tail: 0, straight: .7, ribs: 5, edge: .2, flap: .9, rim: .2, bars: Object.freeze([.42, .6, .78]),
  len: 3.1, wide: 1.05, eye: .14, bridge: .45, tilt: .14, sway: .07, swayRate: 1.15, hypno: .2, hypnoRate: 2.3, bob: .2, bobRate: 13 });
export const COBRA_BOB_POSES = new Set(["lunge", "bite", "flurry", "spit", "feast"]);
// The rise (Tim, 2026-12-05: "the bend looks like an unnatural angle rather than a snake's curve"): along the rearing front (t: 0 at the
// head, 1 where it meets the ground) how far each point is drawn in toward the column's foot (all of the way over the top, easing to none
// over the last `rise` of it) and how high it is lifted ((1 - t) ^ `liftPow`: steep in the column, flat where it meets the ground). The
// two together lay a J curve, never a corner; both views use them. The head leans out over the last `leanN` points.
const smooth01 = (x) => { const k = Math.max(0, Math.min(1, x)); return k * k * (3 - 2 * k); };
export const cobraRisePull = (t) => smooth01((1 - t) / COBRA_SHAPE.rise);
export const cobraRiseLift = (t) => Math.pow(Math.max(0, 1 - t), COBRA_SHAPE.liftPow);
// The jaw and fangs (both views; presentation only; Tim, 2026-12-05: folding fangs and rows of small teeth, a wide gape): how wide each
// pose opens the mouth (0..1), eased at `ease`/s; Standard View drops the lower jaw `gape` girths at full, Close View swings it `jawMax`
// rad (past 120 degrees at the strike's peak). The two long fangs lie folded flat back along the roof of the mouth (`fold` rad from
// pointing straight back) while it is shut and swing forward and down to `erect` rad as it opens, following the gape at `lag`/s (a beat
// behind it): folded below `from` of the gape, fully out from `full`. Standard View draws them `len` girths long, bowed `curve`. Rows of
// small hooked teeth line both jaws: `teeth` a side, `tooth` girths long (Close View: `rows` rows a jaw).
export const COBRA_JAW = Object.freeze({ open: Object.freeze({ lunge: .9, swallow: .7, spit: .75, bite: .85, flurry: .7, feast: .8, recoil: .6, spitWind: .25, biteWind: .2, flurryWind: .25, expel: .3 }),
  ease: 14, lag: 9, from: .12, full: .7, fold: 0, erect: 1.75, len: .8, curve: .22, gape: 1.6, jawMax: 2.2, teeth: 6, tooth: .13, rows: Object.freeze({ full: 2, balanced: 1, low: 0 }) });
export const cobraFangOut = (open) => smooth01((open - COBRA_JAW.from) / (COBRA_JAW.full - COBRA_JAW.from));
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
  else if (rear > .01) { // the rear: a J curve up from the ground into a column a little behind the head, bowed back, the head leaning out over it
    const bx = SX[0] - h.x * u * Sh.anchor, by = SY[0] - h.y * u * Sh.anchor;
    for (let i = 0; i < rearN; i++) { const t = i / rearN, pk = cobraRisePull(t), k = rear * Sh.pull * pk, arch = Math.sin(Math.PI * t) * pk * Sh.arch * u * rear, ln = Math.max(0, 1 - i / Sh.leanN), lean = Sh.lean * u * rear * ln * ln;
      SX[i] = SX[i] + (bx - SX[i]) * k - h.x * (arch - lean); SY[i] = SY[i] + (by - SY[i]) * k - h.y * (arch - lean) * .5; SL[i] = rear * B.rearHeight * u * cobraRiseLift(t); }
    if (!reduce && !e.dead) { // reared, it sways: the column and head side to side (wider and slower-lidded under the gaze); a strike bobs the head down and forward
      const H = COBRA_HOOD, gz = e.cobraPose === "hypno" || e.cobraPose === "hypnoWind", t = now / 1000, sw = u * (H.sway * rear + (gz ? H.hypno : 0)) * Math.sin(t * (gz ? H.hypnoRate : H.swayRate) + (e.x || 0) * .7), bob = COBRA_BOB_POSES.has(e.cobraPose) ? u * H.bob * Math.max(0, Math.sin(t * H.bobRate)) : 0;
      for (let i = 0; i < rearN; i++) { const k = Math.pow(1 - i / rearN, 1.4); SX[i] += -h.y * sw * k + h.x * bob * k; SY[i] += h.x * sw * k * .5 + h.y * bob * k * .5; SL[i] -= bob * k * .6; } } }
  if (e.cobraBulge > 0) { const g = Math.max(0, Math.min(1, Number(e.cobraGulp) || 0)), at = (.12 + .84 * g) * (N - 1), big = e.cobraBulge === 1 ? 1.9 : 1.45;
    for (let i = 0; i < N; i++) { const d = Math.abs(i - at); if (d < 3) SR[i] *= 1 + (big - 1) * (1 - d / 3); } }
}
// The body (Tim, 2026-12-05: "everything seamless... smooth", no disjointed lines): drawn in two passes. First every part's outline (body,
// hood, the neck into the nape, the head) at one weight; then every part's fill over them, so the outlines that fall inside the cobra are
// covered and what is left is one continuous silhouette. Inside it only closed, smooth shapes: the lighter ridge tone, the pale belly band,
// the spots, the hood's face and the chevrons on its back, the eyes; soft shading is a cached gradient, never a pencil stroke.
// `line`: the outline's weight (u per side); `ridge`: the width of the back's lighter tone (A.ridge, opaque, so its overlapping round ends never stack into spots); `belly`: the belly band's half width (neck
// girths), `bellyRamp`: the points over which it comes to a point where it fades in; `sheen`: the soft light on the crown and the hood.
export const COBRA_INK = Object.freeze({ line: .04, ridge: .3, belly: .55, bellyRamp: 2.5, sheen: .26 });
// The back of the hood (Tim's drawing, 2026-12-05: "the back of the hood will have chevron patterns", no spots there): plain grey with
// pale bands nested in a V pointing down the neck, each `w` of the hood's length deep, its point `apex` of the way down, its arms rising
// `rise` of the way up the hood for each half width out (running on out to the edge). Thin dark edges `edge` of the outline's weight.
// (Close View's leaves have a free upper edge: there the arms stop `top` short of it rather than run off it, and `edgeIn` of the way out, inside the leaf's curled rim.)
export const COBRA_CHEVRONS = Object.freeze({ bands: Object.freeze([Object.freeze({ apex: .32, w: .12 }), Object.freeze({ apex: .64, w: .12 })]), rise: .34, edge: .6, top: .04, edgeIn: .93 });
// The head's frame and the hood's view this frame (module scratch; set by layHead/layHood before drawing).
const HD = { x: 0, y: 0, r: 0, nx0: 0, ny0: 0, nr: 0, gape: 0, open: false, bridge: false, throat: false, belly: false, jaw: null };
const HV = { on: false, front: false, side: 0, view: 1, rk: 0, spread: 0 };
function tube(ctx, from, to, color, widthK, lift = 0, add = 0) {
  ctx.strokeStyle = color;
  for (let i = from; i > to; i--) { ctx.lineWidth = Math.max(1, (SR[i] + SR[i - 1]) * widthK + add); ctx.beginPath(); ctx.moveTo(SX[i], SY[i] - SL[i] - lift * SR[i]); ctx.lineTo(SX[i - 1], SY[i - 1] - SL[i - 1] - lift * SR[i - 1]); ctx.stroke(); }
}
// One stroke along points `from` down to `to` (a loop's stretch of the coil: no seams inside it), at the stretch's mean girth.
function run(ctx, from, to, color, widthK, lift = 0, add = 0) {
  let r = 0; for (let i = from; i >= to; i--) r += SR[i]; r /= from - to + 1;
  ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, r * 2 * widthK + add); ctx.beginPath(); ctx.moveTo(SX[from], SY[from] - SL[from] - lift * SR[from]);
  for (let i = from - 1; i >= to; i--) ctx.lineTo(SX[i], SY[i] - SL[i] - lift * SR[i]); ctx.stroke();
}
// A point on the edge of the belly band at spine point `i` (`sd` the side), its width ramping up from nothing over the band's first points.
function bandPt(i, sd, from, w) { const a = Math.max(0, i - 1), b = Math.min(N - 1, i + 1), dx = SX[a] - SX[b], dy = (SY[a] - SL[a]) - (SY[b] - SL[b]), m = Math.hypot(dx, dy) || 1, k = smooth01((from + 1 - i) / COBRA_INK.bellyRamp) * w * sd;
  Q.x = SX[i] - dy / m * k; Q.y = SY[i] - SL[i] + SR[i] * .05 + dx / m * k; return Q; }
// The raised neck's pale belly: one closed band from a point low on the curve (where it fades in) up to the head.
function bellyBand(ctx, from, w) { ctx.beginPath(); bandPt(from + 1, 1, from, w); ctx.moveTo(Q.x, Q.y); for (let i = from; i >= 0; i--) { bandPt(i, 1, from, w); ctx.lineTo(Q.x, Q.y); }
  for (let i = 0; i <= from; i++) { bandPt(i, -1, from, w); ctx.lineTo(Q.x, Q.y); } ctx.closePath(); ctx.fill(); }
// The soft light on the crown and the hood: one radial gradient per canvas, made once, laid in a part's own frame by the transform.
const SHEEN = new WeakMap();
function sheenOf(ctx) { if (typeof ctx.createRadialGradient !== "function") return null; let g = SHEEN.get(ctx); if (!g) { g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); if (!g || typeof g.addColorStop !== "function") return null; g.addColorStop(0, `rgba(255,255,255,${COBRA_INK.sheen})`); g.addColorStop(1, "rgba(255,255,255,0)"); SHEEN.set(ctx, g); } return g; }
// Fill the current path with the sheen centred at (x, y), `a` along the angle `rot`, `b` across it.
function sheen(ctx, x, y, rot, a, b) { const g = sheenOf(ctx); if (!g || !(a > 0) || !(b > 0)) return; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(a, b); ctx.fillStyle = g; ctx.fill(); ctx.restore(); }
export function drawCobraBody(ctx, e, s, now, ox = 0, oy = 0, { reduce = false, alpha = 1, dead = false } = {}) {
  const scale = Math.max(.6, Number(e.scale) || 1), u = s * scale * .8; cobraPools(e); layBody(e, s, ox, oy, u, now, reduce);
  const rear = Math.max(0, Math.min(1, Number(e.cobraRear) || 0)), hood = Math.max(0, Math.min(1, Number(e.cobraHood) || 0)), h = e.cobraHeading || { x: e.facingX < 0 ? -1 : 1, y: 0 };
  const OW = Math.max(1, u * COBRA_INK.line), coil = !!e.cobraCoilAt, grey = dead ? A.scaleDark : A.scale;
  ctx.save(); ctx.globalAlpha = alpha; ctx.lineCap = "round"; ctx.lineJoin = "round";
  // its shadow along the ground
  // (one stroke, so the rearing column's points, gathered at its foot, don't stack into a dark blot)
  ctx.globalAlpha = alpha * .25; ctx.strokeStyle = "#000"; ctx.lineWidth = Math.max(1, SR[Math.floor(N * COBRA.body.thick)] * 2.1); ctx.beginPath(); ctx.moveTo(SX[N - 1] + SR[N - 1] * .3, SY[N - 1] + SR[N - 1] * .45);
  for (let i = N - 2; i >= 0; i--) ctx.lineTo(SX[i] + SR[i] * .3, SY[i] + SR[i] * .45); ctx.stroke();
  ctx.globalAlpha = alpha;
  layHood(e, SR[1] * 1.05, rear, dead ? 0 : hood, h); layHead(e, rear, h, now, reduce, dead);
  // pass one: every outline, at one weight
  tube(ctx, N - 1, 0, A.outline, .88, 0, OW * 2);
  if (HV.on) { ctx.strokeStyle = A.outline; ctx.lineWidth = OW * 2; hoodPath(ctx, 1); ctx.stroke(); }
  ctx.strokeStyle = A.outline; ctx.lineWidth = OW * 2; if (HD.bridge && !HD.throat) { neckPath(ctx); ctx.stroke(); } headPath(ctx, HD.x, HD.y, 1); ctx.stroke();
  // pass two: the fills, back to front, each covering the outlines inside it
  tube(ctx, N - 1, 0, grey, .88);
  if (!dead) tube(ctx, N - 1, 0, A.ridge, COBRA_INK.ridge, .28);
  // the coil's loops: drawn again one stretch at a time (outline, grey, ridge), back to front, so each loop shows its edge over the one
  // under it instead of melting into one grey mass
  if (coil && !dead) { const n = Math.floor(N * COBRA_SHAPE.coil.share), c = COBRA_SHAPE.coil.chunk; for (let i = n - 1; i > 0; i -= c) { const j = Math.max(0, i - c); run(ctx, i, j, A.outline, .88, 0, OW * 2); run(ctx, i, j, grey, .88); run(ctx, i, j, A.ridge, COBRA_INK.ridge, .28); } }
  // the black spots: a fixed pattern down the body, on either side of the ridge (the hood and the raised neck's belly cover them: both are plain)
  ctx.fillStyle = A.spot;
  for (let i = 2; i < N - 1; i++) { const k = spotAt(i); if (k > 6) continue; const dx = SX[i - 1] - SX[i + 1], dy = (SY[i - 1] - SL[i - 1]) - (SY[i + 1] - SL[i + 1]), m = Math.hypot(dx, dy) || 1, nx = -dy / m, ny = dx / m, side = k % 2 ? 1 : -1, r = SR[i];
    const px = SX[i] + nx * r * .45 * side, py = SY[i] - SL[i] + ny * r * .35 * side - r * .1; ctx.beginPath(); ctx.ellipse(px, py, r * (.22 + (k % 3) * .06), r * .17, Math.atan2(dy, dx), 0, TAU); ctx.fill();
    if (k < 2) { ctx.beginPath(); ctx.arc(SX[i] - nx * r * .2 * side, SY[i] - SL[i] - r * .15, r * .1, 0, TAU); ctx.fill(); } }
  // the raised neck's belly: pale scutes facing the camera when it faces down the screen, fading in as the body lifts off the ground,
  // one closed band that comes to a point where it starts (no hard edge at the bend)
  if (HD.belly) { const top = SL[0] || 1; let from = 0; while (from < COBRA_SHAPE.rearN && SL[from + 1] / top > .28) from++;
    ctx.globalAlpha = alpha * Math.min(1, (rear - .2) * 2); ctx.fillStyle = A.belly; bellyBand(ctx, from, SR[2] * COBRA_INK.belly); ctx.globalAlpha = alpha; }
  if (HV.on) drawHood(ctx, e, SR[1] * 1.05, now / 1000, reduce, OW, grey);
  drawHead(ctx, e, now, reduce, dead, OW, grey);
  ctx.restore();
  return u;
}
const HK = 12, ENR = new Float32Array(HK + 1), ECX = new Float32Array(HK + 1), ECY = new Float32Array(HK + 1), ENX = new Float32Array(HK + 1), ENY = new Float32Array(HK + 1), EHW = new Float32Array(HK + 1);
const Q = { x: 0, y: 0 };
function spineAt(fi) { const i = Math.max(0, Math.min(N - 2, Math.floor(fi))), f = Math.max(0, Math.min(1, fi - i)); Q.x = SX[i] + (SX[i + 1] - SX[i]) * f; Q.y = SY[i] - SL[i] + ((SY[i + 1] - SL[i + 1]) - (SY[i] - SL[i])) * f; return Q; }
const neckR = (fi) => { const i = Math.max(0, Math.min(N - 2, Math.floor(fi))), k = Math.max(0, Math.min(1, fi - i)); return (SR[i] + (SR[i + 1] - SR[i]) * k) * .88; };
export const cobraHoodShape = (s) => { const H = COBRA_HOOD; return s < H.peak ? H.top + (1 - H.top) * Math.sin(Math.PI / 2 * s / H.peak) : H.tail + (1 - H.tail) * (.5 + .5 * Math.cos(Math.PI * (s - H.peak) / (1 - H.peak))); };
// A point on the hood: `s` down it (0..1), `v` across it (-1 one edge, 1 the other; beyond them runs on outward).
function hoodPt(s, v) { s = Math.max(0, Math.min(1, s)); const k = Math.min(HK - 1, Math.floor(s * HK)), f = s * HK - k, cx = ECX[k] + (ECX[k + 1] - ECX[k]) * f, cy = ECY[k] + (ECY[k + 1] - ECY[k]) * f, w = (EHW[k] + (EHW[k + 1] - EHW[k]) * f) * v;
  Q.x = cx + (ENX[k] + (ENX[k + 1] - ENX[k]) * f) * w; Q.y = cy + (ENY[k] + (ENY[k + 1] - ENY[k]) * f) * w; return Q; }
// Its shape. `grow` < 1 (the pale face inside its rim) closes toward the neck's own belly band at the bottom, so the two meet without a step.
const hw = (k, grow) => grow >= 1 ? EHW[k] : ENR[k] * .58 + (EHW[k] - ENR[k]) * grow;
function hoodPath(ctx, grow) { ctx.beginPath(); ctx.moveTo(ECX[0] + ENX[0] * hw(0, grow), ECY[0] + ENY[0] * hw(0, grow));
  for (let k = 1; k <= HK; k++) ctx.lineTo(ECX[k] + ENX[k] * hw(k, grow), ECY[k] + ENY[k] * hw(k, grow));
  for (let k = HK; k >= 0; k--) ctx.lineTo(ECX[k] - ENX[k] * hw(k, grow), ECY[k] - ENY[k] * hw(k, grow));
  // its upper edge: a shallow round shoulder behind the head
  const g = Math.min(1, grow), tx = ECX[0] - (ECX[1] - ECX[0]) * 1.4, ty = ECY[0] - (ECY[1] - ECY[0]) * 1.4; ctx.quadraticCurveTo(tx + (ECX[0] - tx) * (1 - g), ty + (ECY[0] - ty) * (1 - g), ECX[0] + ENX[0] * hw(0, grow), ECY[0] + ENY[0] * hw(0, grow)); ctx.closePath(); }
// The hood's shape this frame (no drawing): its midline, how wide, how it faces the camera.
function layHood(e, r, rear, spread, h) {
  const H = COBRA_HOOD, coil = !!e.cobraCoilAt, to = coil ? 2.4 : H.to, rk = Math.max(0, Math.min(1, (rear - .2) / .5)), ay = Math.abs(h.y);
  HV.on = spread > .04; HV.spread = spread; if (!HV.on) return;
  // how it faces the camera: flat on the ground it is seen from above (its back); reared, its face turns with the heading, edge on side on
  const view = 1 + (H.edge + (1 - H.edge) * ay - 1) * rk, side = Math.max(0, Math.min(1, (.6 - ay) / .45)) * rk;
  HV.view = view; HV.side = side; HV.rk = rk; HV.front = rk > .5 && h.y > -.08 && side < .7;
  const wide = r * (COBRA.body.hood - 1) * spread;
  // its midline: mostly the straight line from under the head to the neck (it stands flat, not bowed with the column)
  spineAt(H.from); const x0 = Q.x, y0 = Q.y; spineAt(to); const x1 = Q.x, y1 = Q.y; let tx = x1 - x0, ty = y1 - y0; const m = Math.hypot(tx, ty) || 1; tx /= m; ty /= m;
  for (let k = 0; k <= HK; k++) { const s = k / HK; spineAt(H.from + (to - H.from) * s); Q.x += (x0 + (x1 - x0) * s - Q.x) * H.straight; Q.y += (y0 + (y1 - y0) * s - Q.y) * H.straight;
    let nx = -ty, ny = tx; if (nx * -h.x + ny * -h.y * .3 < 0) { nx = -nx; ny = -ny; } // n points behind the Cobra (its flap side when side on)
    const sh = cobraHoodShape(s), nr = neckR(H.from + (to - H.from) * s), half = (nr + wide * sh * view) * (1 - side) + (nr * .55 + wide * sh * .22) * side, back = side * (r * .55 + wide * sh * H.flap * .5);
    ECX[k] = Q.x + nx * back; ECY[k] = Q.y + ny * back; ENX[k] = nx; ENY[k] = ny; EHW[k] = half; ENR[k] = nr; }
}
// One chevron's V (its point `apex` down the hood, offset `d` further down): the left arm out past the edge, a rounded point, the right arm.
function chevronV(ctx, apex, d) { const C = COBRA_CHEVRONS;
  for (let i = 4; i >= 1; i--) { const v = -i / 4 * 1.5; hoodPt(apex + d + C.rise * v, v); if (i === 4) ctx.moveTo(Q.x, Q.y); else ctx.lineTo(Q.x, Q.y); }
  hoodPt(apex + d + .02, 0); const cx = Q.x, cy = Q.y; hoodPt(apex + d - C.rise * .25, .25); ctx.quadraticCurveTo(cx, cy, Q.x, Q.y);
  for (let i = 2; i <= 4; i++) { const v = i / 4 * 1.5; hoodPt(apex + d - C.rise * v, v); ctx.lineTo(Q.x, Q.y); } }
function chevronBack(ctx, apex, d) { const C = COBRA_CHEVRONS;
  for (let i = 4; i >= 2; i--) { const v = i / 4 * 1.5; hoodPt(apex + d - C.rise * v, v); ctx.lineTo(Q.x, Q.y); }
  hoodPt(apex + d + .02, 0); const cx = Q.x, cy = Q.y; hoodPt(apex + d - C.rise * .25, -.25); ctx.quadraticCurveTo(cx, cy, Q.x, Q.y);
  for (let i = 2; i <= 4; i++) { const v = -i / 4 * 1.5; hoodPt(apex + d + C.rise * v, v); ctx.lineTo(Q.x, Q.y); } ctx.closePath(); }
// The hood's fill and markings (its outline is in the body's first pass).
function drawHood(ctx, e, r, t, reduce, OW, grey) {
  const H = COBRA_HOOD, a0 = ctx.globalAlpha;
  ctx.fillStyle = grey; hoodPath(ctx, 1); ctx.fill();
  if (HV.front) { // the face: pale throat inside a grey rim (the edges curl forward: it is cupped), dark crescent bands down the throat
    ctx.fillStyle = A.belly; hoodPath(ctx, 1 - H.rim); ctx.fill();
    ctx.fillStyle = A.scaleDark; ctx.globalAlpha = a0 * .85;
    for (let j = 0; j < H.bars.length; j++) { const s0 = H.bars[j], th = .045; hoodPt(s0 + th * .5, -.55); ctx.beginPath(); ctx.moveTo(Q.x, Q.y); hoodPt(s0 - .02, 0); let cx = Q.x, cy = Q.y; hoodPt(s0 + th * .5, .55); ctx.quadraticCurveTo(cx, cy, Q.x, Q.y);
      hoodPt(s0 + th + .07, 0); cx = Q.x; cy = Q.y; hoodPt(s0 + th * .5, -.55); ctx.quadraticCurveTo(cx, cy, Q.x, Q.y); ctx.closePath(); ctx.fill(); }
    ctx.globalAlpha = a0; }
  else { // the back (Tim's drawing): plain grey, a soft light across its curve, pale chevrons nested down toward the neck; no spots
    hoodPt(.3, 0); const sx = Q.x, sy = Q.y, rot = Math.atan2(ECY[HK] - ECY[0], ECX[HK] - ECX[0]); hoodPath(ctx, 1); sheen(ctx, sx, sy, rot, Math.hypot(ECX[HK] - ECX[0], ECY[HK] - ECY[0]) * .6 + 1, EHW[3] * 1.1 + 1);
    const C = COBRA_CHEVRONS, show = 1 - HV.side; if (show > .05) { ctx.save(); hoodPath(ctx, 1); ctx.clip(); ctx.globalAlpha = a0 * Math.min(1, show * 1.5);
      for (let j = 0; j < C.bands.length; j++) { const b = C.bands[j]; ctx.beginPath(); chevronV(ctx, b.apex, 0); chevronBack(ctx, b.apex, b.w);
        ctx.fillStyle = A.belly; ctx.fill(); ctx.strokeStyle = A.scaleDark; ctx.lineWidth = Math.max(1, OW * C.edge); ctx.stroke(); }
      ctx.restore(); ctx.globalAlpha = a0; } }
  if (!reduce && (e.cobraPose === "hypno" || e.cobraPose === "hypnoWind")) { hoodPt(.3, 0); const cx = Q.x, cy = Q.y, hw = EHW[4] * 1.2, hh = Math.hypot(ECX[HK] - ECX[0], ECY[HK] - ECY[0]) * .6 + r;
    ctx.strokeStyle = A.gaze + ".5)"; ctx.lineWidth = Math.max(1, r * .12); for (let i = 0; i < 3; i++) { const k = (t * 1.2 + i / 3) % 1; ctx.globalAlpha = a0 * (1 - k); ctx.beginPath(); ctx.ellipse(cx, cy, hw * (1 + k * 1.6), hh * (1 + k * 1.2), 0, 0, TAU); ctx.stroke(); } ctx.globalAlpha = a0; }
}
// The jaw's eased gape and the fangs' swing, per Cobra (presentation only; never saved).
const JAW = new WeakMap();
function jawOf(e, now, pose, dead, reduce) {
  let m = JAW.get(e); if (!m) { m = { at: now, open: 0, fang: 0 }; JAW.set(e, m); }
  const J = COBRA_JAW, dt = Math.max(0, Math.min(.1, (now - m.at) / 1000)), to = dead ? .3 : J.open[pose] || 0; m.at = now;
  if (reduce || !(dt > 0)) { m.open = to; m.fang = cobraFangOut(to); return m; }
  m.open += (to - m.open) * Math.min(1, dt * J.ease); m.fang += (cobraFangOut(m.open) - m.fang) * Math.min(1, dt * J.lag); return m;
}
// Head-local point: `f` along the head (in head lengths from its centre), `s` across it (in half widths).
const HP = { x: 0, y: 0, ax: 0, ay: 0, px: 0, py: 0, L: 0, W: 0 };
const hp = (cx, cy, f, s) => { Q.x = cx + HP.ax * HP.L * f + HP.px * HP.W * s; Q.y = cy + HP.ay * HP.L * f + HP.py * HP.W * s; return Q; };
// The head's outline, nape to snout and back (f, s): a broad, flat spade, widest at the temples, narrowing in straight cheeks to a blunt
// squared-off snout (a wedge, not a ball, even foreshortened toward the camera).
const HEAD_OUTLINE = Object.freeze([[-.5, .52], [-.32, .9], [-.08, 1], [.16, .9], [.34, .66], [.48, .38], [.56, .16], [.58, 0], [.56, -.16], [.48, -.38], [.34, -.66], [.16, -.9], [-.08, -1], [-.32, -.9], [-.5, -.52]]);
// `drop` (the lower jaw): each point lowered by its share of the way from the hinge at the back of the head to the snout.
const dropAt = (f) => Math.max(0, Math.min(1, (f + .5) / 1.08));
function headPath(ctx, cx, cy, grow, drop = 0) {
  const O = HEAD_OUTLINE, n = O.length; ctx.beginPath();
  for (let i = 0; i <= n; i++) { const a = O[i % n], b = O[(i + 1) % n]; hp(cx, cy, a[0] * grow, a[1] * grow); const ax = Q.x, ay = Q.y + drop * dropAt(a[0]); hp(cx, cy, b[0] * grow, b[1] * grow); Q.y += drop * dropAt(b[0]); const mx = (ax + Q.x) / 2, my = (ay + Q.y) / 2;
    if (i === 0) ctx.moveTo(mx, my); else ctx.quadraticCurveTo(ax, ay, mx, my); }
  ctx.closePath(); }
// The neck into the nape: one shape from the neck's girth to the back of the skull (outlined in the first pass, filled in the second).
function neckPath(ctx) { const nx = HD.nx0, ny = HD.ny0, nr = HD.nr, hx = HD.x, hy = HD.y, dx = hx - nx, dy = hy - ny, m = Math.hypot(dx, dy) || 1, qx = -dy / m, qy = dx / m; ctx.beginPath();
  ctx.moveTo(nx + qx * nr * .88, ny + qy * nr * .88); hp(hx, hy, -.3, .8); ctx.quadraticCurveTo(nx * .4 + Q.x * .6 + qx * nr * .1, ny * .4 + Q.y * .6 + qy * nr * .1, Q.x, Q.y);
  hp(hx, hy, -.3, -.8); ctx.lineTo(Q.x, Q.y); const bx = Q.x, by = Q.y; ctx.quadraticCurveTo(nx * .4 + bx * .6 - qx * nr * .1, ny * .4 + by * .6 - qy * nr * .1, nx - qx * nr * .88, ny - qy * nr * .88); ctx.closePath(); }
// The screen height of the head's lower edge at `f` (the lower of the two sides `s` out): where things hanging from the upper jaw show.
const lowEdge = (cx, cy, f, s) => { hp(cx, cy, f, s); const y = Q.y; hp(cx, cy, f, -s); return Math.max(y, Q.y); };
// A row of small hooked teeth along each side of a jaw (centre cx, cy): `dir` 1 hang down from the upper jaw, -1 stand up from the lower.
function teeth(ctx, cx, cy, dir, len, drop = 0) {
  if (len < .8) return; const n = COBRA_JAW.teeth; ctx.strokeStyle = A.fang; ctx.lineWidth = Math.max(1, len * .35); ctx.beginPath();
  for (let sd = -1; sd <= 1; sd += 2) for (let i = 0; i < n; i++) { const f0 = .34 - i * .08; const s0 = (.42 + i * .07) * .9, ey = dir > 0 ? lowEdge(cx, cy, f0 * .9, s0 * 1.05) : 0; hp(cx, cy, f0 * .9, s0 * sd); const x = Q.x, y = (dir > 0 ? ey : Q.y) + drop * dropAt(f0); ctx.moveTo(x, y); ctx.quadraticCurveTo(x, y + dir * len * .7, x - HP.ax * len * .35, y + dir * len - HP.ay * len * .35); }
  ctx.stroke(); }
// The head's frame this frame (no drawing): broad and a little flat, longer than wide, held level on the neck, tilted a touch toward its
// aim (from above on the ground; a little foreshortened when it looks at the camera), its nape growing out of the neck.
function layHead(e, rear, h, now, reduce, dead) {
  const H = COBRA_HOOD, J = COBRA_JAW, r = SR[1] * 1.05, spread = HV.on ? HV.spread : 0, front = rear > .45 && h.y > -.08 && !e.cobraCoilAt;
  let ax = h.x, ay = h.y * .55 + rear * H.tilt; const am = Math.hypot(ax, ay) || 1, fore = Math.max(.9, Math.min(1, am)); ax /= am; ay /= am;
  HP.ax = ax; HP.ay = ay; HP.px = -ay; HP.py = ax; HP.L = r * H.len * fore; HP.W = r * H.wide;
  HD.r = r; HD.x = SX[0] + ax * HP.L * .2; HD.y = SY[0] - SL[0] + ay * HP.L * .2; HD.jaw = jawOf(e, now, e.cobraPose, dead, reduce); HD.gape = r * J.gape * HD.jaw.open; HD.open = HD.gape > r * .08;
  spineAt(1.1); HD.nx0 = Q.x; HD.ny0 = Q.y; HD.nr = neckR(1.1) / .88;
  // (looking at the camera over a raised hood, what shows under the chin is the pale throat; over a hood spread side on, the hood itself
  // carries the head, so no bridge cuts a notch into it)
  HD.throat = front && h.y > .3 && spread > .3; HD.bridge = HD.throat || spread < H.bridge;
  HD.belly = rear > .2 && !e.cobraCoilAt && h.y > -.35;
}
function drawHead(ctx, e, now, reduce, dead, OW, grey) {
  const H = COBRA_HOOD, J = COBRA_JAW, r = HD.r, hx = HD.x, hy = HD.y, ax = HP.ax, ay = HP.ay, jaw = HD.jaw, pose = e.cobraPose, t = now / 1000, a0 = ctx.globalAlpha;
  // the lower jaw and the open mouth: the jaw swings down from its hinge at the back of the head, pale outside (outlined like the rest),
  // a pale pink-white lining, the dark throat at its back, the tongue's sheath, small teeth
  if (HD.open) { const dn = HD.gape;
    headPath(ctx, hx, hy, .9, dn); ctx.strokeStyle = A.outline; ctx.lineWidth = OW * 2; ctx.stroke(); ctx.fillStyle = A.belly; ctx.fill();
    ctx.fillStyle = A.mouthIn; ctx.beginPath(); hp(hx, hy, -.3, .66); ctx.moveTo(Q.x, Q.y); hp(hx, hy, .5, .3); ctx.lineTo(Q.x, Q.y); hp(hx, hy, .5, -.3); ctx.lineTo(Q.x, Q.y); hp(hx, hy, -.3, -.66); ctx.lineTo(Q.x, Q.y);
    hp(hx, hy, .4, -.42); ctx.lineTo(Q.x, Q.y + dn * dropAt(.4)); hp(hx, hy, .4, .42); ctx.lineTo(Q.x, Q.y + dn * dropAt(.4)); ctx.closePath(); ctx.fill();
    ctx.fillStyle = A.mouth; hp(hx, hy, -.18, 0); ctx.beginPath(); ctx.ellipse(Q.x, Q.y + dn * .12, HP.W * .26, dn * .1 + 1, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.belly; hp(hx, hy, .2, 0); ctx.beginPath(); ctx.ellipse(Q.x, Q.y + dn * dropAt(.2) * .85, HP.W * .12, HP.L * .14 + 1, Math.atan2(ay, ax) + Math.PI / 2, 0, TAU); ctx.fill();
    teeth(ctx, hx, hy, -1, r * J.tooth * jaw.open, dn); }
  // the upper jaw's small teeth, then the two long fangs (drawn under the skull, so only what hangs below the jaw shows): folded back
  // along the roof while it is shut, swinging forward and down as it opens (a beat behind the jaw); slender, curved, ivory, green at the tip
  if (HD.open && !dead) teeth(ctx, hx, hy, 1, r * J.tooth * jaw.open);
  if (jaw.fang > .04 && !dead) { const a = J.fold + (J.erect - J.fold) * jaw.fang, ca = Math.cos(a), sa = Math.sin(a), fl = r * J.len * (.45 + .55 * jaw.fang), dx = -ax * ca, dy = -ay * ca + sa;
    for (let sd = -1; sd <= 1; sd += 2) { const fy = lowEdge(hx, hy, .42, .62) - r * .05; hp(hx, hy, .42, .3 * sd); const fx = Q.x, tx = fx + dx * fl, ty = fy + dy * fl, cx = (fx + tx) / 2 + ax * fl * J.curve, cy = (fy + ty) / 2 + ay * fl * J.curve;
      ctx.strokeStyle = A.fang; ctx.lineWidth = Math.max(1, r * .1); ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(cx, cy, tx, ty); ctx.stroke();
      ctx.strokeStyle = A.venom; ctx.lineWidth = Math.max(1, r * .055); ctx.beginPath(); ctx.moveTo(fx + (tx - fx) * .74 + (cx - (fx + tx) / 2) * .3, fy + (ty - fy) * .74 + (cy - (fy + ty) / 2) * .3); ctx.lineTo(tx, ty); ctx.stroke(); } }
  // the neck into the nape (its outline is in the first pass), the pale belly running on over it to the chin, then the head
  if (HD.bridge) { ctx.fillStyle = HD.throat ? A.belly : grey; neckPath(ctx); ctx.fill(); }
  if (HD.bridge && !HD.throat && HD.belly) { ctx.globalAlpha = a0 * Math.min(1, (e.cobraRear - .2) * 2); ctx.fillStyle = A.belly; const w = SR[2] * COBRA_INK.belly; hp(hx, hy, -.3, 0); const cx = Q.x, cy = Q.y, dx = cx - SX[2], dy = cy - (SY[2] - SL[2]), m = Math.hypot(dx, dy) || 1, qx = -dy / m * w, qy = dx / m * w, by = SY[2] - SL[2] + SR[2] * .05;
    ctx.beginPath(); ctx.moveTo(SX[2] + qx, by + qy); ctx.lineTo(cx + qx, cy + qy); ctx.lineTo(cx - qx, cy - qy); ctx.lineTo(SX[2] - qx, by - qy); ctx.closePath(); ctx.fill(); ctx.globalAlpha = a0; }
  ctx.fillStyle = grey; headPath(ctx, hx, hy, 1); ctx.fill();
  // the crown: gently domed, a soft light toward its back (no seams drawn on it)
  hp(hx, hy, -.08, 0); sheen(ctx, Q.x, Q.y, Math.atan2(ay, ax), HP.L * .55, HP.W * .85);
  // the eyes: small and dark, set in toward the front of the head's sides (well inside its outline) under a soft brow ridge (a closed
  // darker lens of tone just above each); gold and glowing while it holds a gaze; shut when dead
  const gaze = pose === "hypno" || pose === "hypnoWind";
  for (let sd = -1; sd <= 1; sd += 2) { hp(hx, hy, .2, .6 * sd); const ex = Q.x, ey = Q.y, er = r * H.eye;
    ctx.fillStyle = A.scaleDark; ctx.globalAlpha = a0 * .45; ctx.beginPath(); hp(hx, hy, .04, .5 * sd); ctx.moveTo(Q.x, Q.y); hp(hx, hy, .2, .36 * sd); let bx = Q.x, by = Q.y; hp(hx, hy, .36, .5 * sd); ctx.quadraticCurveTo(bx, by, Q.x, Q.y);
    hp(hx, hy, .2, .5 * sd); bx = Q.x; by = Q.y; hp(hx, hy, .04, .5 * sd); ctx.quadraticCurveTo(bx, by, Q.x, Q.y); ctx.closePath(); ctx.fill(); ctx.globalAlpha = a0;
    if (dead) { ctx.fillStyle = A.outline; ctx.beginPath(); ctx.ellipse(ex, ey, er, er * .3, Math.atan2(HP.py, HP.px), 0, TAU); ctx.fill(); continue; }
    if (gaze) { ctx.fillStyle = A.gaze + (reduce ? ".6)" : (.45 + .35 * Math.sin(t * 9)).toFixed(2) + ")"); ctx.beginPath(); ctx.arc(ex, ey, er * 3, 0, TAU); ctx.fill(); }
    ctx.fillStyle = gaze ? "#ffcf5a" : A.eye; ctx.beginPath(); ctx.arc(ex, ey, er, 0, TAU); ctx.fill(); ctx.fillStyle = A.eyeGlint; ctx.beginPath(); ctx.arc(ex - er * .3, ey - er * .35, er * .35, 0, TAU); ctx.fill(); }
  // the tongue: thin, dark and forked, flicked out now and then while the mouth is shut
  if (!dead && !reduce && !HD.open && Math.sin(t * 2.3 + (e.x || 0)) > .93) { hp(hx, hy, .58, 0); const tx = Q.x, ty = Q.y, fk = r * (.7 + .35 * Math.sin(t * 40)); ctx.strokeStyle = A.tongue; ctx.lineWidth = Math.max(1, r * .07); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + ax * fk, ty + ay * fk);
    ctx.lineTo(tx + ax * (fk + r * .3) + HP.px * r * .16, ty + ay * (fk + r * .3) + HP.py * r * .16); ctx.moveTo(tx + ax * fk, ty + ay * fk); ctx.lineTo(tx + ax * (fk + r * .3) - HP.px * r * .16, ty + ay * (fk + r * .3) - HP.py * r * .16); ctx.stroke(); }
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
  ctx.fillStyle = A.huskEdge + ".35)"; // the empty scales: faint closed ovals along it, square to its run
  for (let i = 1; i < pts * 2; i++) { const t = i / (pts * 2) - .5, w = Math.sin(t * TAU * .9) * girth * 1.6, X = x + ax * len * t + px * w, Y = y + (ay * len * t + py * w) * .6; ctx.beginPath(); ctx.ellipse(X, Y, girth * .32, girth * .2, Math.atan2(ay, ax), 0, TAU); ctx.fill(); }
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
