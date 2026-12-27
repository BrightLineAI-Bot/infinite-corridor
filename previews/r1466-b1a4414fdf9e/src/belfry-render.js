// The Wandering Belfry in the Standard View: its masonry blocks drawn from the shared pose (belfry-rig.ts), each an upright box seen in
// the view's slant (the sides facing the viewer, then its top), back to front, as the Land Crab's body is laid in layers: four legs of
// stacked dressed stone (hip, knee, foot) with buttress fins, the square nave with two tiers of arched windows that glow (and flare
// for Choir Windows) and its door-mouth, the belfry cage, slate roof and spire, the yoke and its great bronze bell swung as a pendulum
// (out on its chain once the tower kneels). A broken leg is drawn missing: only its hip's stump is left.
// On the ground (drawBelfryGround): its shadow and footprints, and every mark before a blow: the toll's ring and the rings rolling out,
// the stones' spots and the fallen stones (its cover blocks), the stamp's growing shadow, the choir's lanes and bolts, the inhale's
// draw, the flail's band, and the dust where things land. Drawing only; nothing here feeds back into the game. Scratch records only:
// no allocation per frame (colour strings precomputed).
import { BELFRY, isBelfry } from "./belfry.js?v=r1466-b1a4414fdf9e";
import { createBelfryPose, belfryPose, BEL_SLOTS, BEL_STRIDE, BEL_MAT, BELFRY_FORM, doorAt } from "./belfry-rig.js?v=r1466-b1a4414fdf9e";
import { belfryPoseDefaults } from "./belfry-moves.js?v=r1466-b1a4414fdf9e";
import { BELFRY_PARTS } from "./belfry.js?v=r1466-b1a4414fdf9e";
import { partAt } from "./part-break.js?v=r1466-b1a4414fdf9e";
const RUB = { x: 0, y: 0 };

const TAU = Math.PI * 2;
// An original palette: pale weathered sandstone, darker coursing stone, blue-grey slate, dark timber, bronze, warm lamp-light.
export const BELFRY_ART = Object.freeze({
  stone: "#cdbfa3", dark: "#8d7f69", roof: "#56606c", timber: "#5b3f2a", bronze: "#b0773a", bronzeHi: "#e8b56a", bronzeDark: "#5e3a1c",
  glow: "#ffd47a", glowHot: "#fff3c4", window: "#2a2230", door: "#1b1418", maw: "#7a2a1c", mortar: "rgba(60,48,36,.42)", ivy: "#4f6b3a",
  shadow: "rgba(14,10,8,.38)", dust: "rgba(206,192,164,.6)", chain: "#3a3330", bolt: "#f3eedd", boltGlow: "rgba(255,244,214,.45)", ring: "rgba(232,184,106,.85)",
});
// Its danger marks are the shared ones (monster-pack.ts DANGER), and a hot edge for a mark about to land.
export const BELFRY_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)", hot: "rgba(255,230,245,.85)" });
const A = BELFRY_ART, D = BELFRY_DANGER;
const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const LV = 16, shades = (hex) => { const m = hexRgb(hex), out = []; for (let k = 0; k < LV; k++) { const l = .42 + .72 * k / (LV - 1); out.push(`rgb(${Math.min(255, Math.round(m[0] * l))},${Math.min(255, Math.round(m[1] * l))},${Math.min(255, Math.round(m[2] * l))})`); } return Object.freeze(out); };
const MAT_SHADES = Object.freeze([shades(A.stone), shades(A.dark), shades(A.roof), shades(A.timber), shades(A.stone)]);
const BRONZE = shades(A.bronze), GLOW_A = Object.freeze(Array.from({ length: 11 }, (_, i) => `rgba(255,212,122,${(i / 10).toFixed(2)})`));
// The view: a height lifts a point up the screen by `lift` of itself (the Standard View's oblique slant); light from the north-west, above.
export const BELFRY_VIEW = Object.freeze({ lift: .55, portrait: .3, behind: .5, course: .5, near: 1, hang: .15, /* the hung bell drawn this share of the cage's half-depth toward the viewer, `hang` tiles lower: from above the roof would hide it */ light: Object.freeze([-.45, -.35, .82]) });
const ZK = BELFRY_VIEW.lift, LIGHT = (() => { const [x, y, z] = BELFRY_VIEW.light, m = Math.hypot(x, y, z); return [x / m, y / m, z / m]; })();
const level = (k) => Math.max(0, Math.min(LV - 1, Math.round(k * (LV - 1))));

// ---------------------------------------------------------------- scratch
const POSE = createBelfryPose(), SX = { x: 0, y: 0 }, ORDER = new Int8Array(BEL_SLOTS + 1), KEY = new Float64Array(BEL_SLOTS + 1), C8 = new Float64Array(16), DOOR = { x: 0, y: 0, z: 0 };
let S_ = 48, OX = 0, OY = 0;
function scr(x, y, z) { SX.x = x * S_ + OX; SX.y = (y + .1 - z * ZK) * S_ + OY; return SX; }

// ---------------------------------------------------------------- the body
export function drawBelfry(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isBelfry(e)) return false;
  const reduce = !!(pres?.reduceMotion || pres?.safeMode), t = reduce ? 0 : now / 1000, portrait = !Number.isFinite(e.belYaw);
  const alpha = (e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1) * (e.dead ? .92 : 1) * (Number(e.belOver) > 0 ? BELFRY_VIEW.behind + (1 - BELFRY_VIEW.behind) * (1 - Number(e.belOver)) : 1); if (!(alpha > .01)) return false;
  const src = portrait ? PORTRAIT_SRC(e) : e; S_ = s; OX = ox; OY = oy; belfryPose(src, t, POSE, portrait ? BELFRY_VIEW.portrait : 1);
  ctx.save(); ctx.globalAlpha *= alpha;
  const lw = Math.max(1, s * .02 * POSE.scale), B = POSE.b;
  // the draw order: by depth (south nearer), lower first; the roof and spire last of their column; the bell among the cage's posts
  let n = 0; for (let i = 0; i < BEL_SLOTS; i++) { if (!POSE.on[i]) continue; const o = i * BEL_STRIDE; ORDER[n] = i; KEY[n] = B[o + 1] + B[o + 2] * .05 + (i >= 18 && i <= 19 ? 5 : 0); n++; }
  ORDER[n] = -1; KEY[n] = POSE.bell.chain ? POSE.bell.y + .3 : POSE.y + 5.5; n++; // hung, it is drawn in the cage's near opening, over the roof's eave
  for (let i = 1; i < n; i++) { const k = KEY[i], v = ORDER[i]; let j = i - 1; while (j >= 0 && KEY[j] > k) { KEY[j + 1] = KEY[j]; ORDER[j + 1] = ORDER[j]; j--; } KEY[j + 1] = k; ORDER[j + 1] = v; }
  const glow = POSE.glow, flare = Math.max(0, glow - .35) / .65, flick = reduce ? 1 : .85 + .15 * Math.sin(t * 9 + Math.sin(t * 3.1));
  for (let k = 0; k < n; k++) { const i = ORDER[k]; if (i < 0) { drawBell(ctx, lw); continue; } drawBox(ctx, i, lw, i === 12 ? glow * flick : 0, flare); }
  if (glow > .5 && !reduce) { const g = Math.max(0, (glow - .5) * 2); ctx.globalAlpha *= .35 * g; ctx.fillStyle = A.glowHot; const P = scr(POSE.x, POSE.y, POSE.base + 1.6); ctx.beginPath(); ctx.ellipse(P.x, P.y, s * 2.4, s * 1.6, 0, 0, TAU); ctx.fill(); }
  ctx.restore(); return true;
}
const PORT = { kind: "belfry", x: 0, y: 0, ...belfryPoseDefaults(), belYaw: Math.PI * .62, belGlow: .5 };
const PORTRAIT_SRC = (e) => { PORT.x = Number(e.x) || 0; PORT.y = Number(e.y) || 0; return PORT; };

// One block: its four corners at the bottom and top (C8: x, y pairs on screen; the top tapered), its sides facing the viewer, then its top.
// The nave (slot 12) carries its windows and door on the faces drawn.
const SIDE = new Int8Array([1, 0, -1, 0, 0, 1, 0, -1]); // forward, back, right, left as (sf, sr)
function drawBox(ctx, i, lw, glow, flare) {
  const B = POSE.b, o = i * BEL_STRIDE, cx = B[o], cy = B[o + 1], cz = B[o + 2], c = B[o + 3], sn = B[o + 4], hf = B[o + 5], hr = B[o + 6], hu = B[o + 7], tp = 1 - B[o + 8], mat = B[o + 9] | 0, SH = MAT_SHADES[mat];
  for (let k = 0; k < 4; k++) { const sf = k === 0 || k === 3 ? -1 : 1, sr = k < 2 ? -1 : 1;
    let P = scr(cx + c * sf * hf - sn * sr * hr, cy + sn * sf * hf + c * sr * hr, cz - hu); C8[k * 2] = P.x; C8[k * 2 + 1] = P.y;
    P = scr(cx + (c * sf * hf - sn * sr * hr) * tp, cy + (sn * sf * hf + c * sr * hr) * tp, cz + hu); C8[8 + k * 2] = P.x; C8[8 + k * 2 + 1] = P.y; }
  // corners 0 (-f,-r), 1 (+f,-r), 2 (+f,+r), 3 (-f,+r); a side is the edge between two corners
  for (let sd = 0; sd < 4; sd++) { const sf = SIDE[sd * 2], sr = SIDE[sd * 2 + 1], nx = c * sf - sn * sr, ny = sn * sf + c * sr; if (ny <= .02) continue; // only the sides facing the viewer
    const a = sf > 0 ? 1 : sf < 0 ? 3 : sr > 0 ? 2 : 0, b = sf > 0 ? 2 : sf < 0 ? 0 : sr > 0 ? 3 : 1, up = B[o + 8] > .5 ? .8 : .3, lit = .4 + .6 * Math.max(0, Math.min(1, (nx * LIGHT[0] + ny * LIGHT[1]) * (B[o + 8] > .5 ? 1.6 : 1) + up * LIGHT[2]));
    ctx.fillStyle = SH[level(lit * .85)]; ctx.beginPath(); ctx.moveTo(C8[a * 2], C8[a * 2 + 1]); ctx.lineTo(C8[b * 2], C8[b * 2 + 1]); ctx.lineTo(C8[8 + b * 2], C8[8 + b * 2 + 1]); ctx.lineTo(C8[8 + a * 2], C8[8 + a * 2 + 1]); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = A.mortar; ctx.lineWidth = lw * .8; ctx.stroke();
    if (mat !== BEL_MAT.roof && mat !== BEL_MAT.timber && hu > .3) courses(ctx, a, b, hu, lw, sd);
    if (i === 12) naveFace(ctx, a, b, sf, glow, flare, lw);
    if (mat === BEL_MAT.buttress) { const m = (C8[a * 2] + C8[b * 2]) / 2, my = (C8[a * 2 + 1] + C8[b * 2 + 1]) / 2, mt = (C8[8 + a * 2] + C8[8 + b * 2]) / 2, mty = (C8[8 + a * 2 + 1] + C8[8 + b * 2 + 1]) / 2; // a buttress fin down its middle
      ctx.strokeStyle = SH[level(lit * .55)]; ctx.lineWidth = lw * 3; ctx.beginPath(); ctx.moveTo(m, my); ctx.lineTo(mt, mty); ctx.stroke(); } }
  // the top
  ctx.fillStyle = SH[level(mat === BEL_MAT.roof ? .7 : .84)]; ctx.beginPath(); ctx.moveTo(C8[8], C8[9]); ctx.lineTo(C8[10], C8[11]); ctx.lineTo(C8[12], C8[13]); ctx.lineTo(C8[14], C8[15]); ctx.closePath(); ctx.fill(); ctx.strokeStyle = A.mortar; ctx.lineWidth = lw * .8; ctx.stroke();
  if (B[o + 8] > .5) { const P = scr(cx, cy, cz + hu + hf * .25); ctx.strokeStyle = SH[level(.95)]; ctx.lineWidth = lw; ctx.beginPath(); for (let k = 0; k < 4; k++) { ctx.moveTo(C8[k * 2], C8[k * 2 + 1]); ctx.lineTo(C8[8 + k * 2], C8[8 + k * 2 + 1]); } ctx.stroke(); // the spire's hips
    ctx.fillStyle = A.bronzeHi; ctx.beginPath(); ctx.arc(P.x, P.y, Math.max(1.5, S_ * .07), 0, TAU); ctx.fill(); ctx.strokeStyle = A.bronzeHi; ctx.lineWidth = Math.max(1, lw * 1.2); ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(P.x, P.y - S_ * .35); ctx.moveTo(P.x - S_ * .1, P.y - S_ * .24); ctx.lineTo(P.x + S_ * .1, P.y - S_ * .24); ctx.stroke(); } // its finial
}
// The courses of dressed stone: a mortar line every `course` tiles up a side, a joint or two staggered between.
function courses(ctx, a, b, hu, lw, sd) {
  const n = Math.min(6, Math.floor(hu * 2 / BELFRY_VIEW.course)); if (n < 1) return; ctx.strokeStyle = A.mortar; ctx.lineWidth = lw * .6; ctx.beginPath();
  for (let k = 1; k <= n; k++) { const v = k / (n + 1), x0 = C8[a * 2] + (C8[8 + a * 2] - C8[a * 2]) * v, y0 = C8[a * 2 + 1] + (C8[8 + a * 2 + 1] - C8[a * 2 + 1]) * v, x1 = C8[b * 2] + (C8[8 + b * 2] - C8[b * 2]) * v, y1 = C8[b * 2 + 1] + (C8[8 + b * 2 + 1] - C8[b * 2 + 1]) * v;
    ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); const u = (k + sd) % 2 ? .35 : .65, v2 = (k + 1) / (n + 1), jx = x0 + (x1 - x0) * u, jy = y0 + (y1 - y0) * u, jx2 = C8[a * 2] + (C8[8 + a * 2] - C8[a * 2]) * v2 + ((C8[b * 2] + (C8[8 + b * 2] - C8[b * 2]) * v2) - (C8[a * 2] + (C8[8 + a * 2] - C8[a * 2]) * v2)) * u, jy2 = C8[a * 2 + 1] + (C8[8 + a * 2 + 1] - C8[a * 2 + 1]) * v2 + ((C8[b * 2 + 1] + (C8[8 + b * 2 + 1] - C8[b * 2 + 1]) * v2) - (C8[a * 2 + 1] + (C8[8 + a * 2 + 1] - C8[a * 2 + 1]) * v2)) * u;
    if (k < n) { ctx.moveTo(jx, jy); ctx.lineTo(jx2, jy2); } }
  ctx.stroke();
}
// A point on side (a, b) of the current box: u along it, v up it (0..1).
const FP = { x: 0, y: 0 };
function facePt(a, b, u, v) { const x0 = C8[a * 2] + (C8[b * 2] - C8[a * 2]) * u, y0 = C8[a * 2 + 1] + (C8[b * 2 + 1] - C8[a * 2 + 1]) * u, x1 = C8[8 + a * 2] + (C8[8 + b * 2] - C8[8 + a * 2]) * u, y1 = C8[8 + a * 2 + 1] + (C8[8 + b * 2 + 1] - C8[8 + a * 2 + 1]) * u; FP.x = x0 + (x1 - x0) * v; FP.y = y0 + (y1 - y0) * v; return FP; }
function quadOn(ctx, a, b, u0, u1, v0, v1, arch) {
  ctx.beginPath(); let P = facePt(a, b, u0, v0); ctx.moveTo(P.x, P.y); P = facePt(a, b, u1, v0); ctx.lineTo(P.x, P.y); P = facePt(a, b, u1, v1); ctx.lineTo(P.x, P.y);
  if (arch) { const P2 = facePt(a, b, (u0 + u1) / 2, v1 + (v1 - v0) * .28), P3 = facePt(a, b, u0, v1); ctx.quadraticCurveTo(P2.x, P2.y, P3.x, P3.y); } else { P = facePt(a, b, u0, v1); ctx.lineTo(P.x, P.y); }
  ctx.closePath();
}
// The nave's side: two tiers of two arched windows (dark, lit from within; flaring for Choir Windows); the front side its door-mouth.
const TIERS = Object.freeze([[.14, .4], [.56, .8]]), WIN = Object.freeze([[.13, .38], [.62, .87]]);
function naveFace(ctx, a, b, sf, glow, flare, lw) {
  for (const [v0, v1] of TIERS) for (const [u0, u1] of WIN) { if (sf > 0 && v0 < .3) continue; quadOn(ctx, a, b, u0, u1, v0, v1, true); ctx.fillStyle = A.window; ctx.fill();
    if (glow > .02) { ctx.fillStyle = GLOW_A[Math.max(1, Math.min(10, Math.round(glow * 10)))]; ctx.fill(); if (flare > .05) { ctx.fillStyle = A.glowHot; ctx.globalAlpha *= flare; ctx.fill(); ctx.globalAlpha /= flare; } }
    ctx.strokeStyle = A.mortar; ctx.lineWidth = lw; ctx.stroke(); }
  if (sf > 0) { const open = POSE.door; quadOn(ctx, a, b, .36, .64, 0, .34, true); ctx.fillStyle = A.door; ctx.fill(); // the door-mouth: open, a red throat
    if (open > .02) { quadOn(ctx, a, b, .5 - .12 * open, .5 + .12 * open, .02, .3, true); ctx.fillStyle = A.maw; ctx.fill(); ctx.globalAlpha *= .6 * open; ctx.fillStyle = A.glow; ctx.fill(); ctx.globalAlpha /= .6 * open; }
    ctx.strokeStyle = MAT_SHADES[1][3]; ctx.lineWidth = lw * 1.6; quadOn(ctx, a, b, .36, .64, 0, .34, true); ctx.stroke(); }
}
// The bell: a bronze bell hung from the yoke (a pendulum), or out on its chain once loose; its lip catches the light.
function drawBell(ctx, lw) {
  const Bl = POSE.bell, k = POSE.scale, S = S_;
  if (Bl.chain) { const P0 = scr(Bl.px, Bl.py, Bl.pz); const x0 = P0.x, y0 = P0.y, P1 = scr(Bl.x, Bl.y, Bl.z + BELFRY_FORM.bell.length * .45 * k); ctx.strokeStyle = A.chain; ctx.lineWidth = Math.max(1.5, S * .07 * k); ctx.setLineDash?.(LINK); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(P1.x, P1.y); ctx.stroke(); ctx.setLineDash?.(NONE); }
  const len = BELFRY_FORM.bell.length * k * S, lip = BELFRY_FORM.bell.lip * k * S, near = BELFRY_FORM.post.at * BELFRY_VIEW.near * k, top = scr(Bl.chain ? Bl.x : Bl.px, Bl.chain ? Bl.y : Bl.py + near, Bl.chain ? Bl.z + BELFRY_FORM.bell.length * .45 * k : Bl.pz - BELFRY_VIEW.hang * k), tx = top.x, ty = top.y;
  const dx = Bl.chain ? 0 : Bl.dx * len * .9, dy = Bl.chain ? len * ZK : (Bl.dy - Bl.dz * ZK) * len, ang = Math.atan2(dx, dy);
  ctx.save(); ctx.translate(tx, ty); ctx.rotate(-ang); const h = Math.hypot(dx, dy) || len * ZK;
  ctx.fillStyle = A.bronze; ctx.beginPath(); ctx.moveTo(-lip * .32, 0); ctx.quadraticCurveTo(-lip * .45, h * .55, -lip, h); ctx.lineTo(lip, h); ctx.quadraticCurveTo(lip * .45, h * .55, lip * .32, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = BRONZE[3]; ctx.beginPath(); ctx.moveTo(lip * .12, 0); ctx.lineTo(lip * .32, 0); ctx.quadraticCurveTo(lip * .45, h * .55, lip, h); ctx.lineTo(lip * .3, h); ctx.closePath(); ctx.fill(); // its shaded side
  ctx.fillStyle = A.bronzeHi; ctx.beginPath(); ctx.moveTo(-lip * .22, h * .05); ctx.quadraticCurveTo(-lip * .32, h * .55, -lip * .62, h * .95); ctx.lineTo(-lip * .45, h * .95); ctx.quadraticCurveTo(-lip * .18, h * .55, -lip * .1, h * .05); ctx.closePath(); ctx.fill(); // its lit flank
  ctx.strokeStyle = A.bronzeDark; ctx.lineWidth = lw; ctx.stroke(); ctx.fillStyle = A.bronzeDark; ctx.beginPath(); ctx.ellipse(0, h, lip, lip * .28, 0, 0, TAU); ctx.fill(); // its mouth
  ctx.strokeStyle = A.bronzeHi; ctx.lineWidth = lw * 1.2; ctx.beginPath(); ctx.moveTo(-lip * .78, h * .82); ctx.lineTo(lip * .78, h * .82); ctx.stroke(); // the sound bow
  ctx.restore();
}
const LINK = [4, 3], NONE = [], DASH = [6, 5];

// ---------------------------------------------------------------- the ground
export function drawBelfryGround(ctx, e, s, now, opts = {}) {
  if (!isBelfry(e)) return; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, lw = Math.max(1, s * .03), gx = (x) => (x + .5) * s, gy = (y) => (y + .6) * s, Fx = e.belFx;
  S_ = s; OX = 0; OY = 0;
  if (Number.isFinite(e.belYaw)) { belfryPose(e, t, POSE, 1); ctx.save(); ctx.globalAlpha *= e.dead ? .6 : 1; ctx.fillStyle = A.shadow;
    ctx.beginPath(); ctx.ellipse(POSE.x * s, (POSE.y + .1) * s, s * 2.5, s * 2.1, 0, 0, TAU); ctx.fill(); // the nave's shadow
    for (let i = 0; i < 4; i++) { if (!POSE.on[i * 3 + 2]) continue; const o = (i * 3 + 2) * BEL_STRIDE, z = POSE.b[o + 2]; ctx.globalAlpha = (e.dead ? .6 : 1) * Math.max(.25, 1 - z / 3); ctx.beginPath(); ctx.ellipse(POSE.b[o] * s, (POSE.b[o + 1] + .1) * s, s * .7 * (1 + z * .15), s * .5 * (1 + z * .15), 0, 0, TAU); ctx.fill(); } // each foot's (a lifted one's grows)
    ctx.restore(); }
  if (!Fx) return;
  for (const q of Fx.marks) { if (!q.on) continue; const k = q.total > 0 ? 1 - q.warn / q.total : 1, fill = k > .7 ? D.fillStrong : D.fill, x = gx(q.x), y = gy(q.y);
    ctx.save(); ctx.translate(x, y);
    if (q.kind === "toll") { ctx.strokeStyle = k > .8 ? D.hot : D.edge; ctx.lineWidth = lw * (1 + k); ctx.setLineDash?.(DASH); ctx.beginPath(); ctx.arc(0, 0, q.r * s, 0, TAU); ctx.stroke(); ctx.setLineDash?.(NONE); ctx.fillStyle = D.fill; ctx.globalAlpha *= .6 * k; ctx.beginPath(); ctx.arc(0, 0, q.r * s * k, 0, TAU); ctx.fill(); }
    else if (q.kind === "shadow") { const r = Math.max(q.r0, .2) * s; ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(0, 0, r, r * .9, 0, 0, TAU); ctx.fill(); ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(0, 0, q.r * s, 0, TAU); ctx.fill(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw * 1.4; ctx.stroke(); }
    else if (q.kind === "lane") { const L = q.r * s; ctx.rotate(q.a); ctx.fillStyle = fill; ctx.fillRect(s * BELFRY.radius * .6, -s * .32, L, s * .64); ctx.strokeStyle = D.edge; ctx.lineWidth = lw * .8; ctx.strokeRect(s * BELFRY.radius * .6, -s * .32, L, s * .64); }
    else if (q.kind === "inhale") { ctx.strokeStyle = D.edge; ctx.lineWidth = lw; for (let j = 0; j < 7; j++) { const a = q.a + (j - 3) * .32, ph = quiet ? .5 : 1 - ((t * 1.6 + j * .37) % 1), r1 = q.r * s * ph, r0 = r1 * .55; ctx.globalAlpha = .3 + .5 * k; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.stroke(); } }
    else if (q.kind === "flail") { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(0, 0, q.r * s, 0, TAU); ctx.arc(0, 0, q.r0 * s, 0, TAU, true); ctx.fill(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw * 1.4; ctx.beginPath(); ctx.arc(0, 0, q.r * s, 0, TAU); ctx.stroke(); ctx.setLineDash?.(DASH); ctx.beginPath(); ctx.arc(0, 0, q.r0 * s, 0, TAU); ctx.stroke(); ctx.setLineDash?.(NONE); }
    ctx.restore(); }
  // the toll's rings rolling out
  for (const q of Fx.rings) { if (!q.on || q.t < q.arming) continue; const k = (q.t - q.arming) / (q.life || 1); ctx.save(); ctx.globalAlpha *= Math.max(0, 1 - k * .7); ctx.strokeStyle = A.ring; ctx.lineWidth = Math.max(2, s * BELFRY.toll.band * .9); ctx.beginPath(); ctx.arc(gx(q.x), gy(q.y), Math.max(1, q.ring * s), 0, TAU); ctx.stroke(); ctx.strokeStyle = A.glowHot; ctx.lineWidth = Math.max(1, s * .06); ctx.stroke(); ctx.restore(); }
  // the stones: a falling one's spot fills toward its landing and the stone drops into it; a fallen one is a dressed block (cover)
  const M = BELFRY.masonry;
  for (const q of Fx.stones) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y);
    if (!q.rest) { const k = Math.max(0, Math.min(1, q.t / (q.at || 1))); ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(x, y, M.radius * s, 0, TAU); ctx.fill(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.stroke();
      ctx.fillStyle = D.fill; ctx.beginPath(); ctx.arc(x, y, M.radius * s * k, 0, TAU); ctx.fill();
      if (k > .55) { const h = (1 - k) / .45 * 6 * s * ZK; stone(ctx, x, y - h, s, 1); } }
    else stone(ctx, x, y, s, Math.min(1, q.left / .6)); }
  // the choir's bolts: pale, with a short trail
  for (const b of Fx.bolts) { if (!b.on) continue; const x = gx(b.x), y = gy(b.y) - s * .5, m = Math.hypot(b.vx, b.vy) || 1; ctx.strokeStyle = A.boltGlow; ctx.lineWidth = Math.max(2, s * .3); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x - b.vx / m * s * .9, y - b.vy / m * s * .9); ctx.lineTo(x, y); ctx.stroke(); ctx.fillStyle = A.bolt; ctx.beginPath(); ctx.arc(x, y, Math.max(2, s * .16), 0, TAU); ctx.fill(); ctx.lineCap = "butt"; }
  // a broken leg's fallen courses: dressed stones scattered where its foot stood (the leg is drawn missing)
  if (Number(e.belBroken) & 15 && Number.isFinite(e.belYaw)) for (let i = 0; i < 4; i++) { if (!(e.belBroken & (1 << i))) continue; partAt(BELFRY_PARTS, i, e.x, e.y, e.belYaw, RUB);
    for (let k = 0; k < 3; k++) { const a = i * 1.7 + k * 2.1, r = .35 + .3 * k; stone(ctx, gx(RUB.x + Math.cos(a) * r), gy(RUB.y + Math.sin(a) * r * .8), s * (.75 - k * .12), 1); } }
  for (const b of Fx.bursts) { if (!b.on) continue; const k = b.t / (b.total || 1); ctx.save(); ctx.globalAlpha *= Math.max(0, 1 - k); ctx.strokeStyle = b.kind === 3 ? A.glow : A.dust; ctx.lineWidth = lw * (3 - 2 * k); ctx.beginPath(); ctx.arc(gx(b.x), gy(b.y), b.r * s * (.5 + .7 * k), 0, TAU); ctx.stroke(); ctx.restore(); }
  // the Bell Chamber: her outline glimpsed in the door-mouth while it holds her
  if (e.belHolding && Number.isFinite(e.belYaw)) { doorAt(POSE, DOOR); ctx.save(); ctx.globalAlpha *= .5 + .3 * Math.sin(t * 12); ctx.strokeStyle = A.glow; ctx.lineWidth = lw * 2; ctx.beginPath(); ctx.arc(DOOR.x * s, (DOOR.y + .1) * s, s * .7, 0, TAU); ctx.stroke(); ctx.restore(); }
}
// A dressed stone block on the ground (its top and the side facing the viewer), `a` its alpha.
function stone(ctx, x, y, s, a) {
  const h = BELFRY.masonry.block * s, up = h * 1.2 * ZK; ctx.save(); ctx.globalAlpha *= Math.max(0, a); const SH = MAT_SHADES[0];
  ctx.fillStyle = SH[6]; ctx.fillRect(x - h, y - up, h * 2, up); ctx.fillStyle = SH[13]; ctx.fillRect(x - h, y - up - h * 1.4, h * 2, h * 1.4);
  ctx.strokeStyle = A.mortar; ctx.lineWidth = Math.max(1, s * .02); ctx.strokeRect(x - h, y - up - h * 1.4, h * 2, h * 1.4 + up); ctx.beginPath(); ctx.moveTo(x - h, y - up); ctx.lineTo(x + h, y - up); ctx.stroke(); ctx.restore();
}
