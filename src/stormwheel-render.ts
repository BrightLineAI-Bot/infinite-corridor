// The Stormwheel in the Standard View: a ring of black storm cloud, 24 puffs turning slowly round a calm eye, their tops lit grey; in
// the eye, the Hailheart: a faceted core of blue ice with a white glint, a cold halo round it, six hailstones circling it like moons.
// Its pose is the shared one (stormwheel-rig.ts), so Close View agrees.
// On the ground (drawStormwheelGround): the storm's shade over everything round the eye, rain streaks falling everywhere but the eye (a
// fixed set of streaks, masked by the eye's circle), the calm's pale rim, and the marks: the crackle under her before a Ground Strike,
// the hail's targets, the funnel's circle, the shear's arrow of flattened grass; the bolts, the funnels and the bursts; and her Soak as
// drops round her feet. Eyewall, its Echo, is drawn by drawEyewall. In Close View's floor capture (opts.capture) the clouds and the heart
// are the 3D ones, so only the ground's part is painted. Drawing only; nothing here feeds back into the game. Colour strings are
// precomputed; no allocation per frame.
import { STORMWHEEL, STORMWHEEL_CAPS, EYEWALL, isStormwheel } from "./stormwheel.ts";
import { createStormwheelPose, stormwheelPose, STORMWHEEL_FORM } from "./stormwheel-rig.ts";
import { stormwheelPoseDefaults } from "./stormwheel-moves.ts";

const TAU = Math.PI * 2, U = STORMWHEEL, F = STORMWHEEL_FORM;
// An original palette: slate and soot for the cloud, steel-blue rain, ice blues and white for the heart, a pale gold-white for the bolts.
export const STORMWHEEL_ART = Object.freeze({
  cloud: "#2b313b", cloudMid: "#3d4553", cloudTop: "#6a7485", cloudLight: "#9aa6b8", cloudRim: "#151920", heart: "#7fc4f2", heartDark: "#2f6fa8", heartLight: "#d8f1ff", heartCore: "#ffffff",
  hail: "#e6f6ff", hailEdge: "#6aa4cc", shade: "rgba(14,22,40,.42)", rain: "rgba(196,220,245,.8)", rim: "rgba(220,240,255,.55)", calm: "rgba(200,230,255,.08)",
  bolt: "#fff6d8", boltGlow: "rgba(190,220,255,.6)", grass: "rgba(236,246,220,.75)", soak: "#7fc0ff", eyewall: EYEWALL.color, funnel: "rgba(52,60,74,.85)", funnelEdge: "rgba(150,165,185,.7)",
});
export const STORMWHEEL_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)", hot: "rgba(255,230,245,.85)" });
const A = STORMWHEEL_ART, D = STORMWHEEL_DANGER;
const ramp = (rgb) => Object.freeze(Array.from({ length: 11 }, (_, i) => `rgba(${rgb},${(i / 10).toFixed(2)})`));
const ICE = ramp("150,210,255"), WHITE = ramp("246,252,255"), GREY = ramp("120,132,150"), CLOUD = ramp("43,49,59"), TOP = ramp("120,132,150");
const rp = (R, k) => R[Math.max(0, Math.min(10, Math.round(k * 10)))];
export const STORMWHEEL_VIEW = Object.freeze({ lift: .55, portrait: .3, reach: 5, slant: .35, streak: .7, thin: .3, cloudAlpha: .9 });
const ZK = STORMWHEEL_VIEW.lift, POSE = createStormwheelPose(), GPOSE = createStormwheelPose(), SX = { x: 0, y: 0 };
let S_ = 1, OX = 0, OY = 0; const FLY = { x: 0, y: 0, z: 0 };
function scr(x, y, z) { SX.x = x * S_ + OX; SX.y = (y + .1 - z * ZK) * S_ + OY; return SX; }
const PORT = { kind: "stormwheel", x: 0, y: 0, id: "portrait", ...stormwheelPoseDefaults(), swSpin: .4 };
const PORTRAIT_SRC = (e) => { PORT.x = Number(e.x) || 0; PORT.y = Number(e.y) || 0; return PORT; };
// The rain: a fixed set of streak offsets (tiles round the eye, and a phase), made once.
const RAIN = (() => { const n = STORMWHEEL_CAPS.rain, a = new Float32Array(n * 3); let h = 2166136261; const nx = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
  for (let i = 0; i < n; i++) { a[i * 3] = nx(); a[i * 3 + 1] = nx(); a[i * 3 + 2] = nx(); } return a; })();

// ---------------------------------------------------------------- the heart and its hail
function drawHeart(ctx, P, s, t, quiet, closed) {
  const H = P.heart, c = scr(H.x, H.y, H.z), x = c.x, y = c.y, r = H.r * s, k = P.stun > 0 ? .5 + .5 * Math.abs(Math.sin(t * 24)) : 1;
  ctx.fillStyle = rp(ICE, .14 + .06 * closed); ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, TAU); ctx.fill(); // its cold halo
  ctx.fillStyle = rp(ICE, .22); ctx.beginPath(); ctx.arc(x, y, r * 1.6, 0, TAU); ctx.fill();
  // a faceted gem: six outer points round a turning axis, its facets alternately lit and dark
  const sp = H.spin; ctx.lineWidth = Math.max(1, s * .025); ctx.strokeStyle = A.heartDark;
  for (let i = 0; i < 6; i++) { const a0 = sp + i * TAU / 6, a1 = a0 + TAU / 6, x0 = x + Math.cos(a0) * r, y0 = y + Math.sin(a0) * r * 1.2, x1 = x + Math.cos(a1) * r, y1 = y + Math.sin(a1) * r * 1.2;
    ctx.fillStyle = i % 2 ? A.heart : (Math.cos(a0 + .5) > 0 ? A.heartLight : A.heartDark); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x0, y0); ctx.lineTo(x1, y1); ctx.closePath(); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = rp(WHITE, .85 * k); ctx.beginPath(); ctx.moveTo(x - r * .25, y - r * .55); ctx.lineTo(x - r * .05, y - r * .2); ctx.lineTo(x - r * .4, y - r * .1); ctx.closePath(); ctx.fill(); // its glint
  ctx.fillStyle = A.heartCore; ctx.globalAlpha *= .6 + .4 * k; ctx.beginPath(); ctx.arc(x, y, r * .2, 0, TAU); ctx.fill(); ctx.globalAlpha /= .6 + .4 * k;
}
function drawHail(ctx, h, s) { const c = scr(h.x, h.y, h.z), r = F.hail * s; ctx.fillStyle = A.hail; ctx.strokeStyle = A.hailEdge; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.moveTo(c.x, c.y - r); ctx.lineTo(c.x + r * .8, c.y); ctx.lineTo(c.x, c.y + r); ctx.lineTo(c.x - r * .8, c.y); ctx.closePath(); ctx.fill(); ctx.stroke(); }
// a puff over her (as drawn: its lift taken off) is thinned to `thin`, so she is never lost under the cloud
let PX = NaN, PY = NaN;
function drawPuff(ctx, q, s) { const c = scr(q.x, q.y, q.z), x = c.x, y = c.y, r = q.r * s, d = Number.isFinite(PX) ? Math.hypot(q.x - PX, q.y - q.z * ZK - PY) : 99, k = d < q.r * 1.6 ? STORMWHEEL_VIEW.thin + (1 - STORMWHEEL_VIEW.thin) * Math.max(0, (d - q.r * .6) / q.r) : 1;
  if (k < 1) ctx.globalAlpha *= k;
  // a cumulus heap: a dark underside, three lumpy lobes, a lit crown, a few wisps trailing with the turn
  ctx.globalAlpha *= STORMWHEEL_VIEW.cloudAlpha;
  ctx.fillStyle = A.cloudRim; ctx.beginPath(); ctx.ellipse(x, y + r * .22, r * 1.05, r * .5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = q.shade > .6 ? A.cloudMid : A.cloud; ctx.beginPath(); ctx.arc(x - r * .45, y + r * .02, r * .55, 0, TAU); ctx.arc(x + r * .42, y + r * .05, r * .5, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - r * .18, r * .62, 0, TAU); ctx.fill();
  ctx.fillStyle = A.cloudTop; ctx.beginPath(); ctx.arc(x - r * .12, y - r * .42, r * .36, 0, TAU); ctx.arc(x - r * .55, y - r * .14, r * .22, 0, TAU); ctx.fill();
  ctx.fillStyle = A.cloudLight; ctx.beginPath(); ctx.arc(x - r * .2, y - r * .52, r * .16, 0, TAU); ctx.fill();
  ctx.globalAlpha /= STORMWHEEL_VIEW.cloudAlpha; if (k < 1) ctx.globalAlpha /= k; }
// a lightning bolt from the cloud base down to (x, y): a jagged line, hashed by `seed`
function drawBolt(ctx, x, y, s, k, seed) {
  const top = scr(x, y, F.cloudZ), tx = top.x, ty = top.y, g = scr(x, y, 0), gx = g.x, gy = g.y, n = 6;
  for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? A.bolt : A.boltGlow; ctx.lineWidth = (pass ? Math.max(1, s * .07) : s * .22) * k; ctx.beginPath(); ctx.moveTo(tx, ty);
    for (let i = 1; i < n; i++) { const f = i / n, j = Math.sin(seed * 7.3 + i * 12.9) * s * .35; ctx.lineTo(tx + (gx - tx) * f + j, ty + (gy - ty) * f); } ctx.lineTo(gx, gy); ctx.stroke(); }
}
// a funnel: a tapering cone of cloud from the ring's height down toward (x, y), reaching `k` of the way
function drawFunnel(ctx, x, y, s, k, t, r) {
  const top = scr(x, y, F.cloudZ + .3), tx = top.x, ty = top.y, low = F.cloudZ * (1 - k), b = scr(x, y, low), bx = b.x, by = b.y, w0 = r * s * .9, w1 = s * (.25 + .35 * k);
  ctx.fillStyle = A.funnel; ctx.beginPath(); ctx.moveTo(tx - w0, ty); ctx.quadraticCurveTo(bx - w1 * 2, (ty + by) / 2, bx - w1, by); ctx.lineTo(bx + w1, by); ctx.quadraticCurveTo(bx + w1 * 2, (ty + by) / 2, tx + w0, ty); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = A.funnelEdge; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath();
  for (let i = 0; i < 4; i++) { const f = (i + .5) / 4, yy = ty + (by - ty) * f, ww = w0 + (w1 - w0) * f, ph = t * 6 + i; ctx.moveTo(tx + (bx - tx) * f - ww * .8, yy); ctx.quadraticCurveTo(tx + (bx - tx) * f + Math.sin(ph) * ww * .3, yy + s * .12, tx + (bx - tx) * f + ww * .8, yy); } ctx.stroke();
}

// ---------------------------------------------------------------- the body
export function drawStormwheel(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isStormwheel(e)) return false;
  const quiet = !!(pres?.reduceMotion || pres?.safeMode), t = quiet ? 0 : now / 1000, portrait = !Number.isFinite(e.swEyeR), src = portrait ? PORTRAIT_SRC(e) : e;
  const sc0 = portrait ? s * STORMWHEEL_VIEW.portrait : s;
  S_ = sc0; OX = ox + (portrait ? (Number(e.x) + .5) * s * (1 - STORMWHEEL_VIEW.portrait) : 0); OY = oy + (portrait ? (Number(e.y) + .5) * s * (1 - STORMWHEEL_VIEW.portrait) : 0);
  PX = portrait ? NaN : (Number.isFinite(e.swPX) ? e.swPX + .5 : NaN); PY = portrait ? NaN : (Number.isFinite(e.swPY) ? e.swPY + .5 : NaN);
  stormwheelPose(src, t, POSE); const P = POSE, fade = (e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1) * Math.max(0, Math.min(1, P.fade)); if (!(fade > .01)) return false;
  ctx.save(); ctx.globalAlpha *= fade;
  // the puffs behind the eye (north of its centre) first, then the funnels, the heart and its hail, then the puffs in front
  for (const q of P.puffs) if (q.y < P.y) drawPuff(ctx, q, sc0);
  const Fx = portrait ? null : e.swFx;
  if (Fx) {
    for (const q of Fx.marks) { if (!q.on || q.kind !== "funnel") continue; const k = q.total > 0 ? 1 - q.warn / q.total : 1; drawFunnel(ctx, q.x + .5, q.y + .5, sc0, Math.min(1, k * 1.05), t, U.funnel.radius); }
    for (const q of Fx.bursts) { if (!q.on) continue; const k = q.total > 0 ? 1 - q.t / q.total : 0; if (q.kind === 0) drawBolt(ctx, q.x + .5, q.y + .5, sc0, k, q.x * 3.1 + q.y); else if (q.kind === 1) drawFunnel(ctx, q.x + .5, q.y + .5, sc0, 1, t, U.funnel.radius * (1 + .3 * (1 - k))); }
  }
  for (const h of P.hail) if (h.on && h.y < P.heart.y) drawHail(ctx, h, sc0);
  drawHeart(ctx, P, sc0, t, quiet, P.close);
  for (const h of P.hail) if (h.on && h.y >= P.heart.y) drawHail(ctx, h, sc0);
  if (Fx) for (const H of Fx.hail) if (H.on) { FLY.x = H.x + .5; FLY.y = H.y + .5; FLY.z = H.z; drawHail(ctx, FLY, sc0); }
  for (const q of P.puffs) if (q.y >= P.y) drawPuff(ctx, q, sc0);
  ctx.restore(); return true;
}

// ---------------------------------------------------------------- the ground
// `opts`: quiet (reduced motion), capture (Close View's floor), player (her place, for her Soak), size (the section's width).
export function drawStormwheelGround(ctx, e, s, now, opts = {}) {
  if (!isStormwheel(e) || !Number.isFinite(e.swEyeR)) return; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, lw = Math.max(1, s * .03), Fx = e.swFx, gx = (x) => (x + .5) * s, gy = (y) => (y + .6) * s;
  S_ = s; OX = 0; OY = 0; stormwheelPose(e, t, GPOSE); const P = GPOSE, cx = gx(e.x), cy = gy(e.y), fade = (e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1) * Math.max(0, Math.min(1, P.fade)); if (!(fade > .01)) return;
  const R = (U.ring + STORMWHEEL_VIEW.reach) * s, er = P.eyeR * s, live = !e.dead && !e.retreating && !e.fleeTo;
  ctx.save(); ctx.globalAlpha *= fade;
  // the storm's shade: everything round the eye, the eye left clear (even-odd)
  ctx.fillStyle = A.shade; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.moveTo(cx + er, cy); ctx.arc(cx, cy, er, 0, TAU, true); ctx.fill("evenodd");
  ctx.fillStyle = A.calm; ctx.beginPath(); ctx.arc(cx, cy, er, 0, TAU); ctx.fill();
  ctx.strokeStyle = A.rim; ctx.lineWidth = lw * 1.6; ctx.setLineDash([s * .35, s * .2]); ctx.lineDashOffset = -t * s * .6; ctx.beginPath(); ctx.arc(cx, cy, er, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
  // the rain: streaks everywhere round it but the eye
  if (live) { const n = STORMWHEEL_CAPS.rain, V = STORMWHEEL_VIEW, len = V.streak * s; ctx.strokeStyle = A.rain; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath();
    for (let i = 0; i < n; i++) { const fx = RAIN[i * 3], fy = RAIN[i * 3 + 1], ph = RAIN[i * 3 + 2], yy = ((fy + t * (.9 + ph * .5)) % 1) * 2 - 1, x = cx + (fx * 2 - 1) * R, y = cy + yy * R, dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy < er * er * 1.05 || dx * dx + dy * dy > R * R) continue; ctx.moveTo(x, y); ctx.lineTo(x - len * V.slant, y + len); } ctx.stroke(); }
  if (Fx) {
    for (const q of Fx.marks) { if (!q.on) continue; const k = q.total > 0 ? 1 - q.warn / q.total : 1, x = gx(q.x), y = gy(q.y);
      if (q.kind === "crackle") { const r = q.r * s, j = quiet ? 0 : Math.sin(t * 40) * .06; ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = k > .8 ? D.hot : D.edge; ctx.lineWidth = lw * 1.4; ctx.beginPath();
          for (let i = 0; i <= 10; i++) { const a = i * TAU / 10, rr = r * (i % 2 ? .78 + j : 1); if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); else ctx.moveTo(x + rr, y); } ctx.stroke();
          ctx.strokeStyle = rp(WHITE, .5 + .5 * k); ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, r * (1 - k * .8), 0, TAU); ctx.stroke(); }
      else if (q.kind === "hail") { const r = q.r * s; ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.stroke(); ctx.strokeStyle = rp(ICE, .8); ctx.beginPath(); ctx.moveTo(x - r * .5, y); ctx.lineTo(x + r * .5, y); ctx.moveTo(x, y - r * .5); ctx.lineTo(x, y + r * .5); ctx.stroke(); }
      else if (q.kind === "funnel") { const r = q.r * s; ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw * 1.3; ctx.stroke();
          ctx.strokeStyle = rp(GREY, .8); ctx.lineWidth = lw; ctx.beginPath(); for (let i = 0; i < 3; i++) { const a0 = t * 3 + i * TAU / 3; ctx.moveTo(x + Math.cos(a0) * r * .2, y + Math.sin(a0) * r * .2); ctx.quadraticCurveTo(x + Math.cos(a0 + 1) * r * .7, y + Math.sin(a0 + 1) * r * .7, x + Math.cos(a0 + 2) * r * .95, y + Math.sin(a0 + 2) * r * .95); } ctx.stroke(); }
      else if (q.kind === "arrow") { const L = q.r * s, a = q.a; ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.strokeStyle = A.grass; ctx.lineWidth = lw * 1.2; ctx.beginPath();
          for (let i = -3; i <= 3; i++) { const o = i * s * .45, l = L * (1 - Math.abs(i) * .12); ctx.moveTo(0, o); ctx.lineTo(l * Math.min(1, k * 1.4), o); } ctx.moveTo(L, 0); ctx.lineTo(L - s * 1.1, -s * 1.1); ctx.moveTo(L, 0); ctx.lineTo(L - s * 1.1, s * 1.1); ctx.stroke(); ctx.restore(); } }
    for (const q of Fx.bursts) { if (!q.on) continue; const k = q.total > 0 ? q.t / q.total : 1, x = gx(q.x), y = gy(q.y), r = q.r * s * (.4 + .6 * k);
      ctx.strokeStyle = q.kind === 0 ? rp(WHITE, 1 - k) : q.kind === 2 ? rp(ICE, 1 - k) : q.kind === 1 ? rp(GREY, 1 - k) : rp(ICE, 1 - k); ctx.lineWidth = lw * 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); }
    for (const H of Fx.hail) { if (!H.on) continue; ctx.fillStyle = "rgba(10,16,28,.3)"; ctx.beginPath(); ctx.ellipse(gx(H.x), gy(H.y), s * .2, s * .09, 0, 0, TAU); ctx.fill(); }
  }
  // the heart's shadow on the ground (it floats; a sharp disc once it has sunk)
  ctx.fillStyle = "rgba(10,20,40,.28)"; ctx.beginPath(); ctx.ellipse(cx, cy, F.heart * s * (1.2 + .4 * P.close), F.heart * s * .5, 0, 0, TAU); ctx.fill();
  // her Soak: drops round her feet while it lasts
  const pl = opts.player, soak = Number(e.swSoak) || 0;
  if (pl && soak > .05 && !e.dead) { const x = (pl.x + .5) * s, y = (pl.y + .95) * s, k = Math.min(1, soak / U.rain.soak); ctx.fillStyle = A.soak; ctx.globalAlpha *= .4 + .6 * k;
    for (let i = 0; i < 4; i++) { const a = Math.PI * (.1 + .8 * i / 3), px = x + Math.cos(a) * s * .5, py = y + Math.sin(a) * s * .2 - (quiet ? 0 : ((t * 2 + i * .25) % 1) * s * .2); ctx.beginPath(); ctx.moveTo(px, py - s * .12); ctx.quadraticCurveTo(px + s * .07, py, px, py + s * .05); ctx.quadraticCurveTo(px - s * .07, py, px, py - s * .12); ctx.fill(); }
    ctx.globalAlpha /= .4 + .6 * k; }
  ctx.restore();
}
// Eyewall, its Echo: the calm ring round her while it stands.
export function drawEyewall(ctx, S, player, s, now, quiet = false) {
  if (!S || !(S.left > 0) || !player) return; const k = Math.min(1, S.left / EYEWALL.seconds), x = (player.x + .5) * s, y = (player.y + .6) * s, r = EYEWALL.radius * s, t = quiet ? 0 : now / 1000;
  ctx.save(); ctx.fillStyle = rp(ICE, .18 * k); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  ctx.strokeStyle = "rgba(20,40,70,.6)"; ctx.globalAlpha *= k; ctx.lineWidth = Math.max(2, s * .12); ctx.stroke(); ctx.globalAlpha /= k;
  ctx.strokeStyle = rp(WHITE, .9 * k); ctx.lineWidth = Math.max(1, s * .06); ctx.setLineDash([s * .3, s * .16]); ctx.lineDashOffset = -t * s; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.lineDashOffset = 0;
  ctx.strokeStyle = rp(ICE, .7 * k); ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = t * 2.5 + i * TAU / 3; ctx.moveTo(x + Math.cos(a) * r * 1.12, y + Math.sin(a) * r * 1.12); ctx.arc(x, y, r * 1.12, a, a + .9); } ctx.stroke();
  ctx.restore();
}
