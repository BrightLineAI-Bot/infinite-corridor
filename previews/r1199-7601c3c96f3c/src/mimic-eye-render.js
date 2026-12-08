// The Mimic Eye in Standard View (Tim, 2026-12-06; mimic-eye.ts): a great chameleon seen from the side, its body, head, near limbs and
// tail laid as one silhouette (every part traced twice: an outline pass under one fill pass, so no seam shows where a limb or the
// tail meets the body). It prowls on all fours and stands up into a fighting stance (e.mimicStand), its skin's colours ripple along it
// and warm when it fights, its two turret eyes look about on their own (mimic-eye.ts mimicEyeAim, shared with Close View), it fades
// to a shimmer (e.mimicCloak), and in a borrowed form it is drawn by that beast's own art with a shimmer at the change.
// drawMimicGround: the eye beams (and the sweep each will make, through the windup), the upheaval's pieces and broken ground, the
// copied bolts and bursts. Pure drawing: it reads the beast's fields and pools and never changes them. Allocation-free per frame but
// for colour strings (cached, bounded) and a per-beast memory made once.
import { MIMIC, MIMIC_FORMS, mimicEyeAim, mimicHeading, mimicEyeSpot, mimicGrabReach } from "./mimic-eye.js?v=r1199-7601c3c96f3c";
import { MONSTER_PACK } from "./monster-pack.js?v=r1199-7601c3c96f3c";
import { drawPackMonster } from "./monster-render.js?v=r1199-7601c3c96f3c";
import { drawStalker } from "./stalker-render.js?v=r1199-7601c3c96f3c";
import { STALKER } from "./stalker.js?v=r1199-7601c3c96f3c";
import { drawSunTitan } from "./sun-titan-render.js?v=r1199-7601c3c96f3c";
import { ATLAS_TILE_COLORS } from "./atlas-colors.js?v=r1199-7601c3c96f3c";
import { MIMIC_ART, MIMIC_BODY, MIMIC_LAID, layMimicBody, mimicTailEase, mimicWhipClock, mimicGrabTarget, MIMIC_SKIN, mimicSkinMemory, mimicSkinTick, SIL, J, NS, TN, TOPX, TOPY, BOTX, BOTY, MIDX, MIDY, NX, NY, TLX, TLY, TLZ, TLW, NEAR_F, NEAR_H, FAR_F, FAR_H, NEAR, headPt, laySkeleton } from "./mimic-eye-body.js?v=r1199-7601c3c96f3c";
export { MIMIC_ART, MIMIC_BODY, MIMIC_LAID, layMimicBody }; // the layout lives in mimic-eye-body.ts (a leaf); kept here for its readers

const TAU = Math.PI * 2;
export const MIMIC_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", faint: "rgba(255,80,190,.08)", edge: "rgba(255,130,210,.72)" });
const A = MIMIC_ART, B = MIMIC_BODY;
// Colour strings, cached by quantised value (bounded: cleared when it fills).
const HSL = new Map();
function hsl(h, sat, l, a = 1) {
  const H = ((Math.round(h) % 360) + 360) % 360, S = Math.round(sat), L = Math.round(l), Al = Math.round(a * 20);
  const key = ((H * 101 + S) * 101 + L) * 21 + Al; let v = HSL.get(key);
  if (!v) { if (HSL.size > 4096) HSL.clear(); v = Al >= 20 ? `hsl(${H},${S}%,${L}%)` : `hsla(${H},${S}%,${L}%,${Al / 20})`; HSL.set(key, v); }
  return v;
}
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (x) => { const k = clamp01(x); return k * k * (3 - 2 * k); };
// Each beast's drawing memory (made once): its last spot (its gait), its blow's start, its colour's warmth, the form it left.
const MEM = new WeakMap();
const REACH = { k: 0, hold: 0, dist: 0, ax: 0, ay: 0 };
function memOf(e) { let m = MEM.get(e); if (!m) { m = { x: e.x, y: e.y, phase: 0, speed: 0, at: -1, blowN: 0, blowAt: -1e9, heat: 0, form: null, lastForm: null, proxy: null, proxyKind: null, curl: NaN, skin: mimicSkinMemory() }; MEM.set(e, m); } return m; }
// The ground's colour under it (the Atlas's colour of that tile's kind: what its skin matches), or null.
export function mimicGroundHex(map, x, y) {
  const w = Number(map?.width) || 0, t = w > 0 ? map.tiles?.[Math.floor(y + .5) * w + Math.floor(x + .5)] : null; return (t && ATLAS_TILE_COLORS[t.kind]) || null;
}

// ---------------------------------------------------------------- tracing (pass 0: outline, 1: fill, 2: the shimmer)
function torsoPath(ctx, U) {
  ctx.beginPath(); ctx.moveTo(BOTX[0] * U, BOTY[0] * U);
  for (let i = 0; i <= NS; i++) { // the back with its crest: a small sawtooth along the top
    const x = TOPX[i] * U, y = TOPY[i] * U; if (i % 2 === 1 && i < NS - 1) { const cx = x + NX[i] * .09 * U, cy = y + NY[i] * .09 * U; ctx.lineTo(cx, cy); } else ctx.lineTo(x, y); }
  for (let i = NS; i >= 0; i--) ctx.lineTo(BOTX[i] * U, BOTY[i] * U);
  ctx.closePath();
}
// the head's outline in its own frame (forward +x, units of U)
const HEAD = Object.freeze([[.98, -.02], [.84, .12], [.58, .26], [.26, .34], [-.08, .3], [-.32, .12], [-.42, -.16], [-.66, -.82], [-.34, -.66], [.02, -.52], [.38, -.36], [.72, -.18]]);
const HP = new Float32Array(HEAD.length * 2);
function headPath(ctx, U, gape) {
  const c = Math.cos(J.ha), sn = Math.sin(J.ha);
  for (let i = 0; i < HEAD.length; i++) { let x = HEAD[i][0], y = HEAD[i][1]; if (gape > 0 && i >= 1 && i <= 3) { const k = gape * (i === 1 ? 1 : i === 2 ? .75 : .35); y += k * .28; x -= k * .05; }
    x *= B.head; y *= B.head; HP[i * 2] = (J.hx + x * c - y * sn) * U; HP[i * 2 + 1] = (J.hy + x * sn + y * c) * U; }
  const n = HEAD.length; ctx.beginPath(); ctx.moveTo((HP[0] + HP[2]) / 2, (HP[1] + HP[3]) / 2);
  for (let i = 1; i <= n; i++) { const a = i % n, b = (i + 1) % n; ctx.quadraticCurveTo(HP[a * 2], HP[a * 2 + 1], (HP[a * 2] + HP[b * 2]) / 2, (HP[a * 2 + 1] + HP[b * 2 + 1]) / 2); }
  ctx.closePath();
}
const PT = { x: 0, y: 0 }, PT2 = { x: 0, y: 0 };
function neckPath(ctx, U) { // a thick join from the shoulders into the head
  const i = NS, j = NS - 2; ctx.beginPath(); ctx.moveTo(TOPX[j] * U, TOPY[j] * U); headPt(-.5, -.3, PT); ctx.quadraticCurveTo(TOPX[i] * U, TOPY[i] * U, PT.x * U, PT.y * U);
  headPt(-.1, .3, PT2); ctx.lineTo(PT2.x * U, PT2.y * U); ctx.quadraticCurveTo(BOTX[i] * U, BOTY[i] * U, BOTX[j] * U, BOTY[j] * U); ctx.closePath();
}
// The tail as one tube (Tim, 2026-12-07): its two edges laid off the spine by the half width (TLW) along each point's normal, then
// traced as one smooth closed outline (midpoint quadratics) with a round point at the tip, so it reads as a single tapering body
// winding into its coil, never a chain of round segments. A whipped tail's depth (TLZ) is squashed into the height.
const TEX = new Float32Array((TN + 1) * 4), TSY = new Float32Array(TN + 1);
function layTailEdges(U, inset) {
  const q = lerp(B.tail.squash, 1, SIL.reach); // reaching to grab, its depth is where she stands on the ground
  for (let i = 0; i <= TN; i++) TSY[i] = TLY[i] + TLZ[i] * q;
  for (let i = 0; i <= TN; i++) {
    const a = Math.max(0, i - 1), b = Math.min(TN, i + 1), dx = TLX[b] - TLX[a], dy = TSY[b] - TSY[a], m = Math.hypot(dx, dy) || 1, w = TLW[i] * inset;
    TEX[i * 4] = (TLX[i] - dy / m * w) * U; TEX[i * 4 + 1] = (TSY[i] + dx / m * w) * U; TEX[i * 4 + 2] = (TLX[i] + dy / m * w) * U; TEX[i * 4 + 3] = (TSY[i] - dx / m * w) * U;
  }
}
function tailPath(ctx, U, inset) {
  layTailEdges(U, inset); ctx.beginPath(); ctx.moveTo(TEX[0], TEX[1]);
  for (let i = 1; i < TN; i++) ctx.quadraticCurveTo(TEX[i * 4], TEX[i * 4 + 1], (TEX[i * 4] + TEX[i * 4 + 4]) / 2, (TEX[i * 4 + 1] + TEX[i * 4 + 5]) / 2);
  const n = TN * 4; ctx.lineTo(TEX[n], TEX[n + 1]);
  { const dx = TLX[TN] - TLX[TN - 1], dy = TSY[TN] - TSY[TN - 1], m = Math.hypot(dx, dy) || 1, w = TLW[TN] * 2; // the round point
    ctx.quadraticCurveTo((TLX[TN] + dx / m * w) * U, (TSY[TN] + dy / m * w) * U, TEX[n + 2], TEX[n + 3]); }
  for (let i = TN - 1; i > 0; i--) ctx.quadraticCurveTo(TEX[i * 4 + 2], TEX[i * 4 + 3], (TEX[i * 4 + 2] + TEX[i * 4 - 2]) / 2, (TEX[i * 4 + 3] + TEX[i * 4 - 1]) / 2);
  ctx.lineTo(TEX[2], TEX[3]); // left open at the hip: its outline never draws a seam across the root (fill closes it)
}
function tailStroke(ctx, U, extra, color) {
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineJoin = "round"; tailPath(ctx, U, 1); ctx.fill();
  if (extra > 0) { ctx.lineWidth = extra * U; ctx.stroke(); }
}
// Its bands: short stretches of the tube between two cross-sections (so each band lies across the tube wherever it turns), inset
// from the edge so the outline stays whole.
function tailBands(ctx, U, bandC) {
  layTailEdges(U, .9); const step = B.tail.band;
  for (let i = step[0]; i + step[1] <= TN - 2; i += step[2]) {
    const j = i + step[1]; ctx.fillStyle = bandC(NS + i / 3); ctx.beginPath(); ctx.moveTo(TEX[i * 4], TEX[i * 4 + 1]);
    for (let k = i + 1; k <= j; k++) ctx.lineTo(TEX[k * 4], TEX[k * 4 + 1]);
    for (let k = j; k >= i; k--) ctx.lineTo(TEX[k * 4 + 2], TEX[k * 4 + 3]);
    ctx.closePath(); ctx.fill();
  }
}
// Its patterns (MIMIC_SKIN.patterns: bands, spots, net, speckle, plain), drawn in the marks' colour inside the body (clipped) and along
// the tail. Where each spot and speck sits: fixed tables, laid once (a section along the body, a share across it from the back down,
// a radius in units of U).
const fr = (x) => x - Math.floor(x), jit = (i, k) => fr(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453);
const SPOTS = Object.freeze(Array.from({ length: NS - 1 }, (_, i) => Object.freeze([i + .6 + .5 * jit(i, 1), .18 + .5 * jit(i, 2), .1 + .07 * jit(i, 3)])));
const SPECKS = Object.freeze(Array.from({ length: 34 }, (_, i) => Object.freeze([.3 + (NS - .8) * fr(i * .618), .08 + .8 * jit(i, 4), .028 + .025 * jit(i, 5)])));
function bodyAt(f, t, out) { const i = Math.max(0, Math.min(NS - 1, Math.floor(f))), k = Math.min(1, f - i), tx = lerp(TOPX[i], TOPX[i + 1], k), ty = lerp(TOPY[i], TOPY[i + 1], k), bx = lerp(BOTX[i], BOTX[i + 1], k), by = lerp(BOTY[i], BOTY[i + 1], k);
  out.x = lerp(tx, bx, t); out.y = lerp(ty, by, t); return out; }
function torsoPattern(ctx, U, p, bandC) {
  if (p === 0) { for (let b = 1; b < NS - 1; b += 2) { ctx.fillStyle = bandC(b); ctx.beginPath(); ctx.moveTo(TOPX[b] * U, TOPY[b] * U); ctx.lineTo(TOPX[b + 1] * U, TOPY[b + 1] * U); ctx.lineTo(BOTX[b + 1] * U, BOTY[b + 1] * U); ctx.lineTo(BOTX[b] * U, BOTY[b] * U); ctx.closePath(); ctx.fill(); } return; }
  if (p === 1) { for (const q of SPOTS) { bodyAt(q[0], q[1], PT); ctx.fillStyle = bandC(q[0]); ctx.beginPath(); ctx.ellipse(PT.x * U, PT.y * U, q[2] * 1.35 * U, q[2] * U, .3, 0, TAU); ctx.fill(); } return; }
  if (p === 2) { ctx.strokeStyle = bandC(NS / 2); ctx.lineWidth = Math.max(1, .07 * U); ctx.beginPath(); // diamonds: zigzags each way across it
    for (let b = 0; b < NS; b += 2) { bodyAt(b, 0, PT); ctx.moveTo(PT.x * U, PT.y * U); bodyAt(b + 2, .5, PT); ctx.lineTo(PT.x * U, PT.y * U); bodyAt(b, 1, PT); ctx.lineTo(PT.x * U, PT.y * U);
      bodyAt(b + 2, 0, PT); ctx.moveTo(PT.x * U, PT.y * U); bodyAt(b, .5, PT); ctx.lineTo(PT.x * U, PT.y * U); bodyAt(b + 2, 1, PT); ctx.lineTo(PT.x * U, PT.y * U); } ctx.stroke(); return; }
  if (p === 3) { ctx.fillStyle = bandC(NS / 2); ctx.beginPath(); for (const q of SPECKS) { bodyAt(q[0], q[1], PT); ctx.moveTo(PT.x * U + q[2] * U, PT.y * U); ctx.arc(PT.x * U, PT.y * U, q[2] * U, 0, TAU); } ctx.fill(); }
}
const tailAt = (i, t, out) => { out.x = lerp(TEX[i * 4], TEX[i * 4 + 2], t); out.y = lerp(TEX[i * 4 + 1], TEX[i * 4 + 3], t); return out; };
function tailPattern(ctx, U, p, bandC) {
  if (p === 0) { tailBands(ctx, U, bandC); return; }
  if (p === 4) return; layTailEdges(U, .9);
  if (p === 1) { for (let i = 3; i <= TN - 4; i += 4) { tailAt(i, .3 + .4 * jit(i, 6), PT); const r = TLW[i] * U * .5; ctx.fillStyle = bandC(NS + i / 3); ctx.beginPath(); ctx.ellipse(PT.x, PT.y, r * 1.2, r, 0, 0, TAU); ctx.fill(); } return; }
  if (p === 2) { ctx.strokeStyle = bandC(NS + 4); ctx.lineWidth = Math.max(1, .05 * U); ctx.beginPath();
    for (let ph = 0; ph < 2; ph++) for (let i = 1; i <= TN - 3; i += 2) { tailAt(i, ((i >> 1) + ph) % 2 ? .15 : .85, PT); if (i === 1) ctx.moveTo(PT.x, PT.y); else ctx.lineTo(PT.x, PT.y); } ctx.stroke(); return; }
  if (p === 3) { ctx.fillStyle = bandC(NS + 4); ctx.beginPath(); for (let i = 2; i <= TN - 3; i += 2) { tailAt(i, .2 + .6 * jit(i, 7), PT); const r = Math.max(.02, TLW[i] * .18) * U; ctx.moveTo(PT.x + r, PT.y); ctx.arc(PT.x, PT.y, r, 0, TAU); } ctx.fill(); }
}
// A pattern, or two crossfading (the one going at 1 - k, the one coming at k).
function patterns(ctx, SK, fn, U, bandC) {
  const keep = ctx.globalAlpha;
  if (SK.pa === SK.pb || SK.k >= 1) { fn(ctx, U, SK.pb, bandC); return; }
  ctx.globalAlpha = keep * (1 - SK.k); fn(ctx, U, SK.pa, bandC); ctx.globalAlpha = keep * SK.k; fn(ctx, U, SK.pb, bandC); ctx.globalAlpha = keep;
}
const tailInFront = () => SIL.reach > .3 || TLZ[TN >> 1] > B.tail.front; // a grab throws it out past its near side
function limbStroke(ctx, U, L, w1, w2, extra, color, foot) {
  ctx.strokeStyle = color; ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.lineWidth = (w1 + extra) * U; ctx.beginPath(); ctx.moveTo(L.ax * U, L.ay * U); ctx.lineTo(L.kx * U, L.ky * U); ctx.stroke();
  ctx.lineWidth = (w2 + extra) * U; ctx.beginPath(); ctx.moveTo(L.kx * U, L.ky * U); ctx.lineTo(L.fx * U, L.fy * U); ctx.stroke();
  if (foot === "fist") { ctx.lineWidth = (.36 + extra) * U; ctx.beginPath(); ctx.moveTo(L.fx * U, L.fy * U); ctx.lineTo(L.fx * U + .02 * U, L.fy * U); ctx.stroke(); }
  else if (foot) { // a clasping foot: two toe-bundles splayed fore and back
    const dx = L.fx - L.kx, dy = L.fy - L.ky, m = Math.hypot(dx, dy) || 1, ux = dx / m, uy = dy / m;
    ctx.lineWidth = (.11 + extra) * U; ctx.beginPath(); ctx.moveTo(L.fx * U, L.fy * U); ctx.lineTo((L.fx + .16 - uy * .02) * U, (L.fy + .02 + ux * .02) * U); ctx.moveTo(L.fx * U, L.fy * U); ctx.lineTo((L.fx - .14) * U, (L.fy + .03) * U); ctx.stroke();
  }
}

// ---------------------------------------------------------------- the body
const EYE = { a: 0, pitch: 0 }, PUP = { x: 0, y: 0 }; // PUP: the last eye's pupil (its beam leaves from there)
function drawEye(ctx, U, e, i, tSec, near, cx, cy, r, skin, laserK, quiet) {
  mimicEyeAim(e, i, quiet ? 0 : tSec, EYE);
  const h = mimicHeading(e), rel = EYE.a - Math.atan2(h.y, h.x), out = i === 0 ? -1 : 1, lat = Math.sin(rel) * out * (near ? 1 : -1);
  const face = (e.facingX || 1) >= 0 ? 1 : -1, fwd = Math.cos(rel) * (face > 0 ? 1 : 1);
  // the turret: a scaly cone, its rings tilted to where it looks
  ctx.fillStyle = skin; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = A.eyeRing; ctx.lineWidth = Math.max(1, r * .12);
  const px = fwd * r * .5 * (1 - .35 * Math.max(0, lat)), py = -EYE.pitch * r * .45;
  for (let k = 1; k <= 2; k++) { const f = 1 - k * .3; ctx.beginPath(); ctx.ellipse(cx + px * (1 - f) * .9, cy + py * (1 - f) * .9, r * f, r * f * (.8 + .2 * Math.max(0, lat)), 0, 0, TAU); ctx.stroke(); }
  const pr = r * (.17 + .13 * Math.max(0, lat)) * (near ? 1 : .8); PUP.x = cx + px; PUP.y = cy + py;
  if (laserK > 0) { ctx.fillStyle = A.laserGlow + (.25 + .45 * laserK) + ")"; ctx.beginPath(); ctx.arc(cx + px, cy + py, pr * (2 + 2 * laserK), 0, TAU); ctx.fill(); }
  ctx.fillStyle = laserK > .5 ? A.laser : A.pupil; ctx.beginPath(); ctx.arc(cx + px, cy + py, pr, 0, TAU); ctx.fill();
  ctx.fillStyle = laserK > .5 ? A.laserCore : A.glint; ctx.beginPath(); ctx.arc(cx + px - pr * .3, cy + py - pr * .35, pr * .35, 0, TAU); ctx.fill();
}
// One pass over the silhouette: the tail, torso, neck, head and near limbs, in `color` widened by `extra` (the outline) or not.
function silhouette(ctx, U, extra, color, bandsFn) {
  if (!tailInFront()) tailStroke(ctx, U, extra, color);
  limbStroke(ctx, U, NEAR_H, .3, .22, extra, color, true);
  ctx.fillStyle = color; ctx.strokeStyle = color; ctx.lineWidth = extra * U; ctx.lineJoin = "round";
  torsoPath(ctx, U); ctx.fill(); if (extra > 0) ctx.stroke();
  neckPath(ctx, U); ctx.fill(); if (extra > 0) ctx.stroke();
  headPath(ctx, U, SIL.gape); ctx.fill(); if (extra > 0) ctx.stroke();
  limbStroke(ctx, U, NEAR_F, .27, .21, extra, color, SIL.fist ? "fist" : true);
  if (bandsFn) bandsFn();
}

// Eye i's beam, from its pupil (PUP, just drawn; the body's frame: translated to its feet, flipped to its facing) to the beam's far
// end on the ground (the beam's own line: from mimicEyeSpot along its angle as far as walls let it). The far eye's beam is drawn
// before the body (it passes behind the head), the near eye's after (in front of it): Tim, 2026-12-07.
function drawBeam(ctx, e, i, s, face, tSec, quiet, alpha) {
  const b = e.mimicFx?.beams?.[i]; if (!b || !b.on) return;
  const ex = (b.x - e.x + Math.cos(b.a) * b.len) * s * face, ey = (b.y - e.y + Math.sin(b.a) * b.len + .6 - A.feet) * s, keep = ctx.globalAlpha;
  ctx.globalAlpha = alpha; ctx.lineCap = "round";
  ctx.strokeStyle = A.laserGlow + ".28)"; ctx.lineWidth = Math.max(6, MIMIC.laser.width * 3.2 * s); ctx.beginPath(); ctx.moveTo(PUP.x, PUP.y); ctx.lineTo(ex, ey); ctx.stroke();
  ctx.strokeStyle = A.laser; ctx.lineWidth = Math.max(3, MIMIC.laser.width * 1.4 * s * (quiet ? 1 : .85 + .15 * Math.sin(tSec * 40))); ctx.stroke();
  ctx.strokeStyle = A.laserCore; ctx.lineWidth = Math.max(1.5, MIMIC.laser.width * .5 * s); ctx.stroke();
  ctx.fillStyle = A.laserGlow + ".5)"; ctx.beginPath(); ctx.arc(ex, ey, s * .35, 0, TAU); ctx.fill();
  ctx.fillStyle = A.laserCore; ctx.beginPath(); ctx.arc(PUP.x, PUP.y, Math.max(1.5, MIMIC.laser.width * .4 * s), 0, TAU); ctx.fill(); // the flare at its pupil
  ctx.globalAlpha = keep;
}
export function drawMimicBody(ctx, e, s, now, X, Y, { reduce = false, alpha = 1, dead = false, hues = null, ground = null } = {}) {
  const m = memOf(e), tSec = reduce ? 0 : now / 1000, U = s * (Number(e.scale) || 1.3) * A.unit, face = (e.facingX || 1) >= 0 ? 1 : -1;
  const dtm = m.at >= 0 ? Math.max(0, Math.min(.25, (now - m.at) / 1000)) : 0; m.at = now;
  const mv = Math.hypot(e.x - m.x, e.y - m.y); m.x = e.x; m.y = e.y; m.speed = lerp(m.speed, dtm > 0 ? mv / dtm : 0, Math.min(1, dtm * 8));
  const moving = !dead && !reduce && m.speed > .35; if (moving) m.phase += dtm * (4 + m.speed * 2.2);
  const pose = dead ? null : e.mimicPose, st = dead ? 0 : clamp01(Number(e.mimicStand) || 0);
  if ((Number(e.mimicBlow) || 0) !== m.blowN) { m.blowN = Number(e.mimicBlow) || 0; m.blowAt = now; }
  const blowK = clamp01((now - m.blowAt) / 260), fighting = !!pose && pose !== "recover";
  m.heat = lerp(m.heat, fighting ? 1 : 0, Math.min(1, dtm * A.warmRate * .5));
  m.curl = mimicTailEase(m.curl, e.mimicHolding ? "hold" : pose, dead, e.mimicTail === "tail", dtm, reduce); // the tail winds and unwinds, never jumps
  mimicWhipClock(m, pose, now, reduce); // its spin: a weighted sweep, the tip following through (mimic-eye-body.ts whipYaw)
  { const R = mimicGrabReach(e, m, dtm, reduce, REACH); // a tail grab: the tail itself out to her and round her, in its own units
    if (R.k > 0) { const k = R.dist / ((Number(e.scale) || 1.3) * A.unit); mimicGrabTarget(R.k, R.hold, R.ax * face * k, R.ay * k, 1); } }
  layMimicBody(st, pose, blowK, m.phase, moving, dead, reduce ? 0 : tSec, m.curl);
  // its colours: its skin's scheme (MIMIC_SKIN: its own green bands most often, sometimes the ground's or another), a drift, a ripple
  // along it, warming as it fights; washed out to a shimmer by its cloak, greyed in death
  const SK = mimicSkinTick(m.skin, e.id, now, e.pack?.seq ?? null, reduce, ground, e.pack?.attack ?? null), dH = A.drift * SK.drift * Math.sin(tSec * A.driftRate + (e.id ? String(e.id).length : 0)) + (A.warm - A.hue) * m.heat * SK.warm;
  const cloak = clamp01(Number(e.mimicCloak) || 0), baseH = SK.h + dH, sr = Math.min(1.3, SK.s / A.skin[0]), dl = (SK.l - A.skin[1]) * .5;
  const gs = dead ? .25 : 1 - cloak * .6, skin = hsl(baseH, SK.s * gs, SK.l), far = hsl(baseH, A.far[0] * sr * gs, SK.l - (A.skin[1] - A.far[1]));
  const bandC = (i) => hsl(SK.bh + dH + A.ripple * SK.drift * Math.sin(tSec * A.rippleRate - i * .9), SK.bs * gs, SK.bl + 6 * Math.sin(tSec * .7 + i));
  const fade = alpha * (1 - cloak * (1 - MIMIC.cloak.alpha));
  ctx.save(); ctx.translate(X, Y); ctx.scale(face, 1); ctx.lineCap = "round"; ctx.lineJoin = "round";
  // its shadow
  ctx.globalAlpha = .28 * alpha * (1 - cloak * .85); ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(-.2 * U, 0, 1.9 * U, .32 * U, 0, 0, TAU); ctx.fill();
  if (cloak > .04) { // the shimmer: a pale, wavering edge where the air bends round it
    const wob = reduce ? 0 : Math.sin(tSec * 9) * .04 * U; ctx.globalAlpha = Math.min(.5, cloak * .42) * alpha; ctx.save(); ctx.translate(wob, -wob * .5);
    silhouette(ctx, U, A.outlineK * 2.2, A.shimmer + ".9)", null); ctx.restore(); }
  ctx.globalAlpha = fade;
  // the far limbs and far eye, behind the body
  limbStroke(ctx, U, FAR_H, .3, .22, A.outlineK * 2, A.outline, true); limbStroke(ctx, U, FAR_H, .3, .22, 0, far, true);
  limbStroke(ctx, U, FAR_F, .27, .21, A.outlineK * 2, A.outline, SIL.fist ? "fist" : true); limbStroke(ctx, U, FAR_F, .27, .21, 0, far, SIL.fist ? "fist" : true);
  headPt(.4, -.28, PT); const fx = PT.x * U, fy = PT.y * U, fr = .2 * U * B.head;
  ctx.fillStyle = A.outline; ctx.beginPath(); ctx.arc(fx, fy, fr + A.outlineK * U, 0, TAU); ctx.fill();
  const laserK = pose === "laser" ? 1 : pose === "laserWind" ? .4 + .3 * Math.sin(tSec * 18) : 0, quiet = reduce;
  const nearI = face > 0 ? 1 : 0;
  drawEye(ctx, U, e, 1 - nearI, tSec, false, fx, fy, fr, far, laserK, quiet);
  drawBeam(ctx, e, 1 - nearI, s, face, tSec, quiet, alpha); // the far beam, behind the head and body
  // the silhouette: one outline pass, one fill pass
  silhouette(ctx, U, A.outlineK * 2, A.outline, null);
  silhouette(ctx, U, 0, skin, null);
  // its markings, inside the body: bands across it, a pale flank stripe, the belly's edge, the crest's tips
  ctx.save(); torsoPath(ctx, U); ctx.clip();
  patterns(ctx, SK, torsoPattern, U, bandC);
  ctx.strokeStyle = hsl(baseH + 40, A.stripe[0] * sr * gs, A.stripe[1] + dl); ctx.lineWidth = .12 * U; ctx.beginPath();
  for (let i = 1; i < NS; i++) { const x = lerp(MIDX[i], BOTX[i], .35), y = lerp(MIDY[i], BOTY[i], .35); if (i === 1) ctx.moveTo(x * U, y * U); else ctx.lineTo(x * U, y * U); } ctx.stroke();
  ctx.fillStyle = hsl(baseH + 10, A.belly[0] * sr * gs, A.belly[1] + dl); ctx.beginPath(); ctx.moveTo(BOTX[0] * U, BOTY[0] * U);
  for (let i = 0; i <= NS; i++) ctx.lineTo(lerp(BOTX[i], MIDX[i], .18) * U, lerp(BOTY[i], MIDY[i], .18) * U); for (let i = NS; i >= 0; i--) ctx.lineTo(BOTX[i] * U, BOTY[i] * U); ctx.fill();
  ctx.restore();
  // the tail (swung round in front of it by the whip: over the body, its own outline then fill) and its bands
  if (tailInFront()) { tailStroke(ctx, U, A.outlineK * 2, A.outline); tailStroke(ctx, U, 0, skin); }
  patterns(ctx, SK, tailPattern, U, bandC);
  // the casque: a ridge line and its rim; the mouth line; the nostril
  ctx.save(); headPath(ctx, U, SIL.gape); ctx.clip();
  ctx.fillStyle = hsl(baseH + 25, A.casque[0] * sr * gs, A.casque[1] - 8 + dl); ctx.beginPath(); headPt(-.66, -.82, PT); ctx.moveTo(PT.x * U, PT.y * U); headPt(-.34, -.66, PT); ctx.lineTo(PT.x * U, PT.y * U);
  headPt(.0, -.44, PT); ctx.lineTo(PT.x * U, PT.y * U); headPt(-.4, -.18, PT); ctx.lineTo(PT.x * U, PT.y * U); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = hsl(baseH + 50, A.stripe[0] * sr * gs, A.stripe[1] + dl); ctx.lineWidth = .07 * U; ctx.beginPath(); headPt(.84, .1, PT); ctx.moveTo(PT.x * U, PT.y * U); headPt(.3, .22, PT); ctx.quadraticCurveTo((PT.x + .1) * U, (PT.y + .02) * U, PT.x * U, PT.y * U); headPt(-.25, .1, PT); ctx.lineTo(PT.x * U, PT.y * U); ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = A.mouth; ctx.lineWidth = Math.max(1, .045 * U); ctx.beginPath(); headPt(.97, -.01, PT); ctx.moveTo(PT.x * U, PT.y * U); headPt(.45, .14 + SIL.gape * .1, PT2); ctx.quadraticCurveTo(lerp(PT.x, PT2.x, .5) * U, (lerp(PT.y, PT2.y, .5) + .03) * U, PT2.x * U, PT2.y * U); ctx.stroke();
  if (SIL.gape > .2) { ctx.fillStyle = A.mouth; ctx.beginPath(); headPt(.95, .0, PT); ctx.moveTo(PT.x * U, PT.y * U); headPt(.85, .1 + SIL.gape * .22, PT); ctx.lineTo(PT.x * U, PT.y * U); headPt(.55, .14 + SIL.gape * .1, PT); ctx.lineTo(PT.x * U, PT.y * U); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = A.mouth; headPt(.86, -.12, PT); ctx.beginPath(); ctx.arc(PT.x * U, PT.y * U, .03 * U, 0, TAU); ctx.fill();
  // a knuckle crease on the near limbs (one short stroke at each joint, inside the silhouette)
  ctx.strokeStyle = hsl(baseH, SK.s * gs, SK.l - 16); ctx.lineWidth = Math.max(1, .035 * U);
  for (const L of NEAR) { const dx = L.fx - L.ax, dy = L.fy - L.ay, mm = Math.hypot(dx, dy) || 1; ctx.beginPath(); ctx.moveTo((L.kx - dy / mm * .06) * U, (L.ky + dx / mm * .06) * U); ctx.lineTo((L.kx + dy / mm * .06) * U, (L.ky - dx / mm * .06) * U); ctx.stroke(); }
  // the near limbs' own edge where they cross the body (a slightly darker skin line, never the black outline)
  const edge = hsl(baseH, SK.s * gs, SK.l - 20);
  if (st > .2 || pose === "kick") { limbStroke(ctx, U, NEAR_H, .3, .22, .06, edge, true); limbStroke(ctx, U, NEAR_H, .3, .22, 0, skin, true); }
  limbStroke(ctx, U, NEAR_F, .27, .21, .06, edge, SIL.fist ? "fist" : true); limbStroke(ctx, U, NEAR_F, .27, .21, 0, skin, SIL.fist ? "fist" : true);
  if (pose === "spin") { ctx.strokeStyle = A.shimmer + ".55)"; ctx.lineWidth = Math.max(1, .06 * U); for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.ellipse(MIDX[0] * U, MIDY[0] * U + .1 * U, (2.2 + k * .25) * U, (.55 + k * .08) * U, 0, Math.PI * (.85 + k * .05), Math.PI * (1.7 - k * .1)); ctx.stroke(); } }
  // the near eye, on top
  headPt(.2, -.14, PT); drawEye(ctx, U, e, nearI, tSec, true, PT.x * U, PT.y * U, .27 * U * B.head, skin, laserK, quiet);
  drawBeam(ctx, e, nearI, s, face, tSec, quiet, alpha); // the near beam, over it
  ctx.restore();
  if (hues) { hues.skin = skin; hues.base = baseH; }
  return { U, face };
}
// The tongue, from its mouth to (`x1`, `y1`) px (where it strikes: A.tongueShape.lift over the ground, at her middle): a filled lash
// tapering from the mouth (A.tongueShape.w), bowed while it flies (`tk` < 1), ending in a sticky bulb with a darker pad and a gloss.
function drawTongue(ctx, X, Y, U, s, face, x1, y1, tk, alpha) {
  const T = A.tongueShape; mouthAt(X, Y, U, face, PT); const x0 = PT.x, y0 = PT.y, len = Math.hypot(x1 - x0, y1 - y0) || 1, dx = (x1 - x0) / len, dy = (y1 - y0) / len;
  x1 -= dx * Math.min(len * .5, T.tip[0] * U * 1.2); y1 -= dy * Math.min(len * .5, T.tip[0] * U * 1.2); // its bulb ends on her
  const bow = .2 * s * (1 - tk), mx = (x0 + x1) / 2 - dy * bow, my = (y0 + y1) / 2 + dx * bow, nx = -dy, ny = dx;
  const w0 = T.w[0] * U, w1 = T.w[1] * U, keep = ctx.globalAlpha; ctx.globalAlpha = alpha;
  const lash = () => { ctx.beginPath(); ctx.moveTo(x0 + nx * w0, y0 + ny * w0); ctx.quadraticCurveTo(mx + nx * (w0 + w1) / 2, my + ny * (w0 + w1) / 2, x1 + nx * w1, y1 + ny * w1);
    ctx.lineTo(x1 - nx * w1, y1 - ny * w1); ctx.quadraticCurveTo(mx - nx * (w0 + w1) / 2, my - ny * (w0 + w1) / 2, x0 - nx * w0, y0 - ny * w0); ctx.closePath(); };
  ctx.lineJoin = "round"; ctx.strokeStyle = A.tongueEdge; ctx.lineWidth = Math.max(1.5, .05 * U); lash(); ctx.stroke(); ctx.fillStyle = A.tongue; ctx.fill();
  const a = Math.atan2(dy, dx), cx = x1 + dx * T.tip[0] * U * .6, cy = y1 + dy * T.tip[0] * U * .6; // the bulb, a little past the lash's end
  ctx.fillStyle = A.tongue; ctx.beginPath(); ctx.ellipse(cx, cy, T.tip[0] * U, T.tip[1] * U, a, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.tongueTip; ctx.beginPath(); ctx.ellipse(cx + dx * T.tip[0] * U * T.cup, cy + dy * T.tip[0] * U * T.cup, T.tip[0] * U * .5, T.tip[1] * U * .82, a, 0, TAU); ctx.fill(); // its sticky pad
  ctx.fillStyle = A.tongueGloss; ctx.beginPath(); ctx.ellipse(cx - dx * T.tip[0] * U * .25 - nx * T.tip[1] * U * .4, cy - dy * T.tip[0] * U * .25 - ny * T.tip[1] * U * .4, T.tip[0] * U * .28, T.tip[1] * U * .18, a, 0, TAU); ctx.fill();
  ctx.globalAlpha = keep;
}
// Where its mouth is, on screen, for the tongue (after drawMimicBody laid the skeleton).
function mouthAt(X, Y, U, face, out) { headPt(.94, .04, out); out.x = X + out.x * U * face; out.y = Y + out.y * U; return out; }

const REDUCED = Object.freeze({ reduceMotion: true });
// The form it borrowed, drawn by that beast's own art (a proxy over it: its kind and size; never changes the beast).
function formProxy(e, id, m, ox, oy) {
  const R = MIMIC_FORMS[id]; if (!R) return null;
  if (!m.proxy || m.proxyKind !== id) { m.proxy = Object.create(e); m.proxyKind = id; }
  const q = m.proxy, def = MONSTER_PACK[R.kind];
  q.kind = R.kind; q.x = e.x + ox; q.y = e.y + oy; q.facingX = e.facingX; q.hitFlash = e.hitFlash;
  q.scale = (R.own ? STALKER.size : (R.base || def?.form?.scale || 1)) * R.size;
  if (R.extra) Object.assign(q, R.extra);
  if (id === "stalker") { const a = e.mimicStalk || { form: "cat", kind: "prowl", t: 0, total: 1 }; q.stalkForm = a.form; q.stalkAct = a; q.stalkLift = Number(e.mimicStalkLift) || 0; q.stalkGhosts = null; q.stalkHide = 0; }
  return q;
}
function drawForm(ctx, e, id, s, now, ox, oy, reduce, m) {
  const q = formProxy(e, id, m, ox, oy); if (!q) return false;
  if (id === "stalker") { drawStalker(ctx, q, s, now, reduce); return true; }
  if (id === "sunTitan") { drawSunTitan(ctx, q, s, now, 0, 0, reduce ? REDUCED : null); return true; } // the Titan's own art (sun-titan-render.ts)
  return drawPackMonster(ctx, q, s, now, (e.facingX || 1) >= 0 ? "right" : "left");
}
// The change of form: pale rippling bands across where it stands.
function drawShimmer(ctx, X, Y, U, k, tSec, reduce) {
  if (!(k > 0)) return; ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) { const ph = reduce ? i / 5 : (tSec * 1.8 + i / 5) % 1, y = Y - ph * 3.2 * U, w = (1.6 + Math.sin(i * 2.3) * .4) * U;
    ctx.globalAlpha = k * .55 * Math.sin(Math.PI * ph); ctx.strokeStyle = A.shimmer + ".9)"; ctx.lineWidth = Math.max(1, .08 * U);
    ctx.beginPath(); for (let j = 0; j <= 8; j++) { const x = X - w + (2 * w) * j / 8, yy = y + Math.sin(j * 1.7 + tSec * 6) * .06 * U; if (j) ctx.lineTo(x, yy); else ctx.moveTo(x, yy); } ctx.stroke(); }
  ctx.restore();
}
// The blows it holds: glyph motes circling its casque, one a kind, in that kind's colour.
function drawCopies(ctx, e, X, Y, U, face, tSec, reduce) {
  const F = e.mimicFx; if (!F) return; let n = 0;
  for (const q of F.copies) { if (!q.on || !(q.until > F.clock)) continue; n++;
    const left = clamp01((q.until - F.clock) / MIMIC.copy.life), a = (reduce ? 0 : tSec * 2.2) + n * TAU / 3, hx = X + J.hx * U * face, hy = Y + (J.hy - .9) * U;
    const x = hx + Math.cos(a) * .55 * U, y = hy + Math.sin(a) * .18 * U, r = .1 * U * (.7 + .3 * left), c = MIMIC.copy.colors[q.kind] || "#fff";
    ctx.save(); ctx.globalAlpha = .45 + .55 * left; ctx.fillStyle = c; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, .025 * U);
    ctx.beginPath(); ctx.moveTo(x, y - r * 1.5); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r * 1.5); ctx.lineTo(x - r, y); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
}
export function drawMimicEye(ctx, e, s, now, ox = 0, oy = 0, presentation = null, map = null) {
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), fade = e.fleeFade != null ? clamp01(e.fleeFade) : 1, m = memOf(e), tSec = reduce ? 0 : now / 1000, ground = mimicGroundHex(map, e.x, e.y);
  const X = (e.x + ox + .5) * s, Y = (e.y + oy + A.feet) * s, stun = clamp01(Number(e.poiseBreak) || 0), U = s * (Number(e.scale) || 1.3) * A.unit;
  if (e.mimicForm !== m.form) { if (m.form) m.lastForm = m.form; m.form = e.mimicForm || null; }
  const shim = clamp01(Number(e.mimicShimmer) || 0);
  ctx.save();
  if (stun > 0 && !reduce && !e.dead) { const sway = Math.sin(tSec * 7) * .05 * stun; ctx.translate(X, Y); ctx.rotate(sway); ctx.translate(-X, -Y); }
  if (e.mimicForm && !e.dead) {
    ctx.globalAlpha = fade * (1 - shim * .75); drawForm(ctx, e, e.mimicForm, s, now, ox, oy, reduce, m);
    if (shim > 0) { ctx.globalAlpha = 1; drawMimicBody(ctx, e, s, now, X, Y, { reduce, alpha: fade * shim * .8, ground }); }
  } else {
    drawMimicBody(ctx, e, s, now, X, Y, { reduce, alpha: fade, dead: !!e.dead, ground });
    const sk = m.skin.out.shimmer * (1 - clamp01(Number(e.mimicCloak) || 0)); if (sk > 0 && !e.dead && !reduce) drawShimmer(ctx, X, Y, U, sk * fade, tSec, reduce); // its skin changing
    if (shim > 0 && m.lastForm && !e.dead) { ctx.globalAlpha = fade * shim * .7; drawForm(ctx, e, m.lastForm, s, now, ox, oy, reduce, m); ctx.globalAlpha = 1; }
    const face = (e.facingX || 1) >= 0 ? 1 : -1, cloak = clamp01(Number(e.mimicCloak) || 0);
    // the tongue: a pink lash from its mouth along its aim, tapering to a sticky bulb (a tail grab is the tail itself: drawMimicBody)
    const tk = clamp01(Number(e.mimicTongue) || 0), aim = e.mimicTongueAim, grab = e.mimicPose === "grab" || e.mimicPose === "hold" || !!e.mimicHolding;
    if (tk > 0 && aim && !e.dead && !(grab && e.mimicTail === "tail")) { let ax = aim.x, ay = aim.y, d = MIMIC.tongue.reach * tk; const al = Math.hypot(ax, ay) || 1; ax /= al; ay /= al;
      if (grab) { d = REACH.dist; ax = REACH.ax; ay = REACH.ay; } // where she is, reeled in (drawMimicBody's mimicGrabReach, just now)
      drawTongue(ctx, X, Y, U, s, face, X + ax * d * s, Y + (ay * d - A.tongueShape.lift) * s, tk, fade * (1 - cloak * .8)); }
    if (!e.dead) drawCopies(ctx, e, X, Y, U, face, tSec, reduce);
    if (e.hitFlash > 0 && !e.dead) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.3, e.hitFlash * 2) * fade * (1 - cloak); ctx.fillStyle = "#fff6ea"; ctx.beginPath(); ctx.ellipse(X, Y - 1.3 * U, 1.6 * U, 1 * U, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; }
  }
  if (shim > 0 && !e.dead) drawShimmer(ctx, X, Y, U, shim, tSec, reduce);
  ctx.restore();
  return true;
}

// ---------------------------------------------------------------- its ground
const gx = (x, s) => (x + .5) * s, gy = (y, s) => (y + .6) * s, SPOT = { x: 0, y: 0, z: 0 };
function sweepArc(ctx, b, bx, by, s, R) { // where a beam starts, which way it turns and how far: a faint sector, its edge, an arrowhead
  const x = gx(bx, s), y = gy(by, s), a0 = b.a0, a1 = b.a0 + b.dir * b.sweep, steps = 18;
  ctx.fillStyle = MIMIC_DANGER.faint; ctx.beginPath(); ctx.moveTo(x, y); for (let i = 0; i <= steps; i++) { const a = a0 + (a1 - a0) * i / steps; ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } ctx.closePath(); ctx.fill();
  ctx.strokeStyle = MIMIC_DANGER.edge; ctx.lineWidth = Math.max(2, s * .06); ctx.setLineDash([s * .25, s * .15]);
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a0) * R, y + Math.sin(a0) * R); ctx.stroke(); ctx.setLineDash([]);
  const r2 = R * .55; ctx.beginPath(); for (let i = 0; i <= steps; i++) { const a = a0 + (a1 - a0) * i / steps, px = x + Math.cos(a) * r2, py = y + Math.sin(a) * r2; if (i) ctx.lineTo(px, py); else ctx.moveTo(px, py); } ctx.stroke();
  const ax = x + Math.cos(a1) * r2, ay = y + Math.sin(a1) * r2, tx = -Math.sin(a1) * b.dir, ty = Math.cos(a1) * b.dir, hs = s * .3;
  ctx.fillStyle = MIMIC_DANGER.edge; ctx.beginPath(); ctx.moveTo(ax + tx * hs, ay + ty * hs); ctx.lineTo(ax - Math.cos(a1) * hs * .7, ay - Math.sin(a1) * hs * .7); ctx.lineTo(ax + Math.cos(a1) * hs * .7, ay + Math.sin(a1) * hs * .7); ctx.closePath(); ctx.fill();
}
export function drawMimicGround(ctx, e, s, now = 0, { quiet = false, capture = false } = {}) {
  const F = e?.mimicFx; if (!F || e.dead) return false; const t = quiet ? 0 : now / 1000;
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  // broken ground: dark torn patches with cracks, fading at the end
  for (const q of F.scars) { if (!q.on) continue; const k = q.t / (q.life || 1), a = Math.min(1, (1 - k) * 5), x = gx(q.x, s), y = gy(q.y, s), r = q.r * s;
    ctx.globalAlpha = a; ctx.fillStyle = A.scar + ".55)"; ctx.beginPath();
    for (let i = 0; i < 7; i++) { const an = q.ang + i * TAU / 7, rr = r * (.75 + .25 * Math.sin(i * 2.7 + q.ang * 3)); if (i) ctx.lineTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr * .55); else ctx.moveTo(x + Math.cos(an) * rr, y + Math.sin(an) * rr * .55); }
    ctx.closePath(); ctx.fill(); ctx.strokeStyle = A.crack + ".8)"; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath();
    for (let i = 0; i < 4; i++) { const an = q.ang * 2 + i * 1.7; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(an) * r * 1.1, y + Math.sin(an) * r * .6); } ctx.stroke(); }
  ctx.globalAlpha = 1;
  // the eye beams' sweeps through the windup (on the floor, so Close View shows them too): from where each eye stands over the
  // ground, as long as the beam; the beams themselves are drawn with the body (drawBeam) and, in Close View, standing in the air
  if (e.mimicPose === "laserWind") for (let i = 0; i < F.beams.length; i++) { mimicEyeSpot(e, i, SPOT); sweepArc(ctx, F.beams[i], SPOT.x, SPOT.y, s, MIMIC.laser.length * s); }
  // the upheaval's marks fill as the pieces fly in
  for (const q of F.marks) { if (!q.on) continue; const k = clamp01(q.t / (q.total || 1)), x = gx(q.x, s), y = gy(q.y, s), r = q.r * s;
    ctx.fillStyle = MIMIC_DANGER.fill; ctx.strokeStyle = MIMIC_DANGER.edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = MIMIC_DANGER.fill; ctx.beginPath(); ctx.ellipse(x, y, r * k, r * .6 * k, 0, 0, TAU); ctx.fill(); }
  if (!capture) {
    // the upheaval's pieces rise, spin and fly, their shadows on the ground
    for (const d of F.debris) { if (!d.on) continue; const x = gx(d.x, s), y = gy(d.y, s), lift = d.lift * s, sz = s * .62, rot = d.spin + (quiet ? 0 : d.t * 5);
      ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(x, y, sz * .6, sz * .25, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(x, y - lift); ctx.rotate(rot * .3);
      ctx.fillStyle = d.stone ? A.stoneEdge : "#3b3022"; ctx.fillRect(-sz * .5, -sz * .3, sz, sz * .7);
      ctx.fillStyle = d.stone ? A.stone : A.tile; ctx.fillRect(-sz * .45, -sz * .25, sz * .9, sz * .6);
      ctx.fillStyle = d.stone ? A.stoneTop : A.tileTop; ctx.fillRect(-sz * .45, -sz * .25, sz * .9, sz * .22);
      ctx.restore(); }
    // its copied bolts and bursts
    for (const q of F.bolts) { if (!q.on) continue; const x = gx(q.x, s), y = gy(q.y, s) - s * .45, m = Math.hypot(q.vx, q.vy) || 1, c = q.magic ? MIMIC.copy.colors.spell : MIMIC.copy.colors.shot;
      ctx.strokeStyle = c; ctx.globalAlpha = .45; ctx.lineWidth = Math.max(2, q.r * s); ctx.beginPath(); ctx.moveTo(x - q.vx / m * s * .7, y - q.vy / m * s * .7); ctx.lineTo(x, y); ctx.stroke();
      ctx.globalAlpha = 1; ctx.fillStyle = c; ctx.strokeStyle = A.outline; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(x, y, q.r * s * .7, 0, TAU); ctx.fill(); ctx.stroke(); }
    for (const q of F.blasts) { if (!q.on) continue; const k = clamp01(q.t / (q.arm || 1)), x = gx(q.x, s), y = gy(q.y, s), r = q.r * s;
      ctx.strokeStyle = MIMIC.copy.colors.spell; ctx.lineWidth = Math.max(2, s * .06); ctx.globalAlpha = .9; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = MIMIC_DANGER.fill; ctx.beginPath(); ctx.ellipse(x, y, r * k, r * .6 * k, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  }
  for (const q of F.bursts) { if (!q.on) continue; const k = clamp01(q.t / (q.total || 1)), x = gx(q.x, s), y = gy(q.y, s), r = q.r * s * (.4 + .8 * k);
    if (capture && q.kind !== 0 && q.kind !== 4) continue;
    ctx.globalAlpha = Math.max(0, 1 - k);
    if (q.kind === 0 || q.kind === 4) { ctx.strokeStyle = A.dust + ".8)"; ctx.lineWidth = Math.max(2, s * .08 * (1 - k)); ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, TAU); ctx.stroke();
      if (q.kind === 4) { ctx.fillStyle = A.stone; for (let i = 0; i < 6; i++) { const a = i * 1.05 + q.x, d = r * (.4 + .6 * k); ctx.fillRect(x + Math.cos(a) * d - s * .05, y + Math.sin(a) * d * .5 - s * .05 - Math.sin(Math.PI * k) * s * .5, s * .1, s * .1); } } }
    else if (q.kind === 1) { ctx.strokeStyle = MIMIC.copy.colors.spell; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.arc(x, y - s * 1.2, r, 0, TAU); ctx.stroke(); }
    else if (q.kind === 2) { ctx.strokeStyle = A.spark + ".9)"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); for (let i = 0; i < 5; i++) { const a = i * 1.26 + q.y; ctx.moveTo(x + Math.cos(a) * r * .3, y - s * .4 + Math.sin(a) * r * .3); ctx.lineTo(x + Math.cos(a) * r, y - s * .4 + Math.sin(a) * r); } ctx.stroke(); }
    else if (q.kind === 3) { ctx.strokeStyle = A.shimmer + ".8)"; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse(x, y, r * 1.2, r * .5, 0, 0, TAU); ctx.stroke(); } }
  ctx.restore();
  return true;
}
