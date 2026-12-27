// The Wandering Belfry in the Standard View (reworked 2026-12-27 on Tim's "the Belfry looks pretty bad... make it more mysterious and
// engaging"): an eerie, ancient cathedral tower that walks. Its masonry blocks come from the shared pose (belfry-rig.ts), each an upright
// box seen in the view's slant (the sides facing the viewer, then its top), back to front, as the Land Crab's body is laid in layers:
// four legs of weathered dark stone (hip, knee, foot) carried by flying buttresses that spring from the nave's corners; the square nave,
// streaked with grime, moss on its ledges, lichen and cracks, its gothic lancet windows lit by a cold candle-ghost light with the
// silhouettes of an empty choir standing in them (flaring for Choir Windows) and its darkened door-mouth with a faint light inside; the
// open belfry on top with its verdigris bell, its bell ropes dangling down the nave's front; a crooked slate spire. Dust and motes drift
// round it. The leg under strain (e.belExposed) burns with glowing cracks; a broken leg is a stilt of old timber and iron.
// On the ground (drawBelfryGround): its shadow and footprints, the exposed leg's mark, and every mark before a blow: the toll's ring and
// the rings rolling out, the stones' spots and the fallen stones (its cover blocks), the stamp's growing shadow, the choir's lanes and
// bolts, the inhale's draw, the flail's band, and the dust where things land. Drawing only; nothing here feeds back into the game.
// Scratch records only: no allocation per frame (colour strings precomputed; weathering placed by a fixed hash of the slot and side).
import { BELFRY, isBelfry } from "./belfry.ts";
import { createBelfryPose, belfryPose, BEL_SLOTS, BEL_STRIDE, BEL_MAT, BELFRY_FORM, doorAt } from "./belfry-rig.ts";
import { belfryPoseDefaults } from "./belfry-moves.ts";
import { BELFRY_PARTS } from "./belfry.ts";
import { partAt } from "./part-break.ts";
const RUB = { x: 0, y: 0 };

const TAU = Math.PI * 2;
// An original palette: dark weathered stone, grime, moss and lichen; blue-black slate; old timber and iron; verdigris bronze; a cold
// ghost-light in the windows; amber for the cracks of the leg under strain.
export const BELFRY_ART = Object.freeze({
  stone: "#7a766b", dark: "#4f4b43", roof: "#2e353b", timber: "#4a3628", frame: "#5e4632", iron: "#4a4a52",
  bronze: "#4f8676", bronzeHi: "#a7dcc7", bronzeDark: "#1d3731",
  glow: "#bfe2ff", glowHot: "#f2fbff", window: "#0b0e14", door: "#050609", maw: "#2c4a5e", mortar: "rgba(22,20,17,.5)",
  moss: "#455f2e", mossHi: "#6c8a3a", lichen: "#b9b77a", crack: "rgba(14,12,10,.8)", grime: "rgba(18,20,16,.38)",
  strain: "#ffb347", strainHot: "#fff0c8", strainGlow: "rgba(255,170,60,.35)", rope: "#8b7a58", choir: "#06070b",
  shadow: "rgba(8,8,10,.46)", mist: "#c9d8e4", dust: "rgba(190,184,168,.55)", mote: "rgba(214,232,255,.55)", chain: "#2a2a2c", bolt: "#eef6ff", boltGlow: "rgba(200,230,255,.45)", ring: "rgba(166,226,210,.85)",
});
// Its danger marks are the shared ones (monster-pack.ts DANGER), and a hot edge for a mark about to land.
export const BELFRY_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)", hot: "rgba(255,230,245,.85)" });
const A = BELFRY_ART, D = BELFRY_DANGER;
const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const LV = 16, shades = (hex) => { const m = hexRgb(hex), out = []; for (let k = 0; k < LV; k++) { const l = .38 + .8 * k / (LV - 1); out.push(`rgb(${Math.min(255, Math.round(m[0] * l))},${Math.min(255, Math.round(m[1] * l))},${Math.min(255, Math.round(m[2] * l))})`); } return Object.freeze(out); };
// by BEL_MAT: stone, dark, roof, timber, buttress, frame, iron
const MAT_SHADES = Object.freeze([shades(A.stone), shades(A.dark), shades(A.roof), shades(A.timber), shades(A.stone), shades(A.frame), shades(A.iron)]);
const BRONZE = shades(A.bronze), alphaRamp = (rgb) => Object.freeze(Array.from({ length: 11 }, (_, i) => `rgba(${rgb},${(i / 10).toFixed(2)})`));
const GLOW_A = alphaRamp("191,226,255"), STRAIN_A = alphaRamp("255,179,71"), MOTE_A = alphaRamp("214,232,255");
// The view: a height lifts a point up the screen by `lift` of itself (the Standard View's oblique slant); light from the north-west, above.
// `motes`: how many dust motes drift round it (a fixed count); `ropes`: its dangling bell ropes; `choir`: figures standing in a window.
export const BELFRY_VIEW = Object.freeze({ lift: .55, portrait: .3, behind: .5, course: .6, near: 1, hang: .15, /* the hung bell drawn this share of the cage's half-depth toward the viewer, `hang` tiles lower: from above the roof would hide it */ light: Object.freeze([-.45, -.35, .82]),
  motes: 12, mist: 5, ropes: 2, choir: 2, strainPulse: BELFRY.expose.pulse });
const ZK = BELFRY_VIEW.lift, LIGHT = (() => { const [x, y, z] = BELFRY_VIEW.light, m = Math.hypot(x, y, z); return [x / m, y / m, z / m]; })();
const level = (k) => Math.max(0, Math.min(LV - 1, Math.round(k * (LV - 1))));
const ramp = (R, k) => R[Math.max(0, Math.min(10, Math.round(k * 10)))];
// a fixed hash (0..1) of two small integers: where moss, lichen and cracks sit on a face (the same every frame)
const fx = (a, b) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v); };

// ---------------------------------------------------------------- scratch
const POSE = createBelfryPose(), SX = { x: 0, y: 0 }, ORDER = new Int8Array(BEL_SLOTS + 1), KEY = new Float64Array(BEL_SLOTS + 1), C8 = new Float64Array(16), DOOR = { x: 0, y: 0, z: 0 };
let S_ = 48, OX = 0, OY = 0, T_ = 0, REDUCE = false;
function scr(x, y, z) { SX.x = x * S_ + OX; SX.y = (y + .1 - z * ZK) * S_ + OY; return SX; }

// ---------------------------------------------------------------- the body
export function drawBelfry(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isBelfry(e)) return false;
  const reduce = !!(pres?.reduceMotion || pres?.safeMode), t = reduce ? 0 : now / 1000, portrait = !Number.isFinite(e.belYaw);
  const alpha = (e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1) * (e.dead ? .92 : 1) * (Number(e.belOver) > 0 ? BELFRY_VIEW.behind + (1 - BELFRY_VIEW.behind) * (1 - Number(e.belOver)) : 1); if (!(alpha > .01)) return false;
  const src = portrait ? PORTRAIT_SRC(e) : e; S_ = s; OX = ox; OY = oy; T_ = t; REDUCE = reduce; belfryPose(src, t, POSE, portrait ? BELFRY_VIEW.portrait : 1);
  ctx.save(); ctx.globalAlpha *= alpha;
  const lw = Math.max(1, s * .02 * POSE.scale), B = POSE.b;
  // the draw order: by depth (south nearer), lower first; the roof and spire last of their column; the bell among the cage's posts
  let n = 0; for (let i = 0; i < BEL_SLOTS; i++) { if (!POSE.on[i]) continue; const o = i * BEL_STRIDE; ORDER[n] = i; KEY[n] = B[o + 1] + B[o + 2] * .05 + (i >= 18 && i <= 19 ? 5 : 0); n++; }
  ORDER[n] = -1; KEY[n] = POSE.bell.chain ? POSE.bell.y + .3 : POSE.y + 5.5; n++; // hung, it is drawn in the cage's near opening, over the roof's eave
  for (let i = 1; i < n; i++) { const k = KEY[i], v = ORDER[i]; let j = i - 1; while (j >= 0 && KEY[j] > k) { KEY[j + 1] = KEY[j]; ORDER[j + 1] = ORDER[j]; j--; } KEY[j + 1] = k; ORDER[j + 1] = v; }
  const glow = POSE.glow, flare = Math.max(0, glow - .35) / .65, flick = reduce ? 1 : .82 + .18 * Math.sin(t * 7 + Math.sin(t * 2.3) * 2);
  const strain = POSE.exposed >= 0 ? POSE.exposeK * (reduce ? .9 : .7 + .3 * Math.sin(t * BELFRY_VIEW.strainPulse * TAU)) : 0;
  for (let k = 0; k < n; k++) { const i = ORDER[k]; if (i < 0) { drawBell(ctx, lw); continue; }
    if (i % 3 === 0 && i < 12) buttress(ctx, i / 3, lw); // a leg's flying buttress, drawn just before its hip
    drawBox(ctx, i, lw, i === 12 ? glow * flick : 0, flare, i < 12 && ((i / 3) | 0) === POSE.exposed ? strain : 0);
    if (i === 12) ropes(ctx, lw); }
  if (glow > .5 && !reduce) { const g = Math.max(0, (glow - .5) * 2); ctx.globalAlpha *= .3 * g; ctx.fillStyle = A.glowHot; const P = scr(POSE.x, POSE.y, POSE.base + 1.6); ctx.beginPath(); ctx.ellipse(P.x, P.y, s * 2.4, s * 1.6, 0, 0, TAU); ctx.fill(); ctx.globalAlpha /= .3 * g; }
  if (!reduce && !portrait && !e.dead) motes(ctx, s);
  ctx.restore(); return true;
}
const PORT = { kind: "belfry", x: 0, y: 0, ...belfryPoseDefaults(), belYaw: Math.PI * .62, belGlow: .5 };
const PORTRAIT_SRC = (e) => { PORT.x = Number(e.x) || 0; PORT.y = Number(e.y) || 0; return PORT; };

// One block: its four corners at the bottom and top (C8: x, y pairs on screen; the top tapered, the spire's crooked), its sides facing
// the viewer, then its top. The nave (slot 12) carries its windows and door on the faces drawn; a stilt (BEL_MAT.frame) is a lattice.
const SIDE = new Int8Array([1, 0, -1, 0, 0, 1, 0, -1]); // forward, back, right, left as (sf, sr)
function drawBox(ctx, i, lw, glow, flare, strain) {
  const B = POSE.b, o = i * BEL_STRIDE, cx = B[o], cy = B[o + 1], cz = B[o + 2], c = B[o + 3], sn = B[o + 4], hf = B[o + 5], hr = B[o + 6], hu = B[o + 7], tp = 1 - B[o + 8], mat = B[o + 9] | 0, SH = MAT_SHADES[mat], crook = B[o + 10];
  if (mat === BEL_MAT.frame) { stilt(ctx, cx, cy, cz, c, sn, hf, hu, lw); return; }
  for (let k = 0; k < 4; k++) { const sf = k === 0 || k === 3 ? -1 : 1, sr = k < 2 ? -1 : 1;
    let P = scr(cx + c * sf * hf - sn * sr * hr, cy + sn * sf * hf + c * sr * hr, cz - hu); C8[k * 2] = P.x; C8[k * 2 + 1] = P.y;
    P = scr(cx + (c * sf * hf - sn * sr * hr) * tp - sn * crook, cy + (sn * sf * hf + c * sr * hr) * tp + c * crook, cz + hu); C8[8 + k * 2] = P.x; C8[8 + k * 2 + 1] = P.y; }
  const stone = mat === BEL_MAT.stone || mat === BEL_MAT.dark || mat === BEL_MAT.buttress, spire = B[o + 8] > .5;
  // corners 0 (-f,-r), 1 (+f,-r), 2 (+f,+r), 3 (-f,+r); a side is the edge between two corners
  for (let sd = 0; sd < 4; sd++) { const sf = SIDE[sd * 2], sr = SIDE[sd * 2 + 1], nx = c * sf - sn * sr, ny = sn * sf + c * sr; if (ny <= .02) continue; // only the sides facing the viewer
    const a = sf > 0 ? 1 : sf < 0 ? 3 : sr > 0 ? 2 : 0, b = sf > 0 ? 2 : sf < 0 ? 0 : sr > 0 ? 3 : 1, up = spire ? .8 : .3, lit = .35 + .65 * Math.max(0, Math.min(1, (nx * LIGHT[0] + ny * LIGHT[1]) * (spire ? 1.6 : 1) + up * LIGHT[2]));
    ctx.fillStyle = SH[level(lit * .85)]; ctx.beginPath(); ctx.moveTo(C8[a * 2], C8[a * 2 + 1]); ctx.lineTo(C8[b * 2], C8[b * 2 + 1]); ctx.lineTo(C8[8 + b * 2], C8[8 + b * 2 + 1]); ctx.lineTo(C8[8 + a * 2], C8[8 + a * 2 + 1]); ctx.closePath(); ctx.fill();
    if (stone && hu > .25) { courses(ctx, a, b, hu, lw, sd); weather(ctx, i, sd, a, b, hu, lw); }
    if (mat === BEL_MAT.roof) slates(ctx, a, b, lw);
    ctx.strokeStyle = A.mortar; ctx.lineWidth = lw * .8; ctx.beginPath(); ctx.moveTo(C8[a * 2], C8[a * 2 + 1]); ctx.lineTo(C8[b * 2], C8[b * 2 + 1]); ctx.lineTo(C8[8 + b * 2], C8[8 + b * 2 + 1]); ctx.lineTo(C8[8 + a * 2], C8[8 + a * 2 + 1]); ctx.closePath(); ctx.stroke();
    if (i === 12) naveFace(ctx, a, b, sf, glow, flare, lw);
    if (mat === BEL_MAT.buttress) { const m = (C8[a * 2] + C8[b * 2]) / 2, my = (C8[a * 2 + 1] + C8[b * 2 + 1]) / 2, mt = (C8[8 + a * 2] + C8[8 + b * 2]) / 2, mty = (C8[8 + a * 2 + 1] + C8[8 + b * 2 + 1]) / 2; // a buttress fin down its middle
      ctx.strokeStyle = SH[level(lit * .5)]; ctx.lineWidth = lw * 3; ctx.beginPath(); ctx.moveTo(m, my); ctx.lineTo(mt, mty); ctx.stroke(); ctx.strokeStyle = SH[level(Math.min(1, lit * 1.15))]; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(m - lw * 1.4, my); ctx.lineTo(mt - lw * 1.4, mty); ctx.stroke(); }
    if (strain > .02) strainCracks(ctx, i, sd, a, b, strain, lw); }
  // the top
  ctx.fillStyle = SH[level(mat === BEL_MAT.roof ? .62 : i < 12 ? .5 : .72)]; ctx.beginPath(); ctx.moveTo(C8[8], C8[9]); ctx.lineTo(C8[10], C8[11]); ctx.lineTo(C8[12], C8[13]); ctx.lineTo(C8[14], C8[15]); ctx.closePath(); ctx.fill(); ctx.strokeStyle = A.mortar; ctx.lineWidth = lw * .8; ctx.stroke();
  if (i === 13) { ctx.fillStyle = "rgba(6,7,10,.62)"; ctx.beginPath(); for (let k = 0; k < 4; k++) { const j = (k + 2) % 4, x = C8[8 + k * 2] + (C8[8 + j * 2] - C8[8 + k * 2]) * .1, y = C8[9 + k * 2] + (C8[9 + j * 2] - C8[9 + k * 2]) * .1; if (k) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.closePath(); ctx.fill(); } // the belfry's floor in its own dark
  else if (stone && hf > .3) topMoss(ctx, i, hf, lw);
  if (mat === BEL_MAT.iron) { ctx.strokeStyle = "#5a5a62"; ctx.lineWidth = lw; ctx.stroke(); }
  if (spire) { const P = scr(cx - sn * crook, cy + c * crook, cz + hu + hf * .2); ctx.strokeStyle = SH[level(.9)]; ctx.lineWidth = lw; ctx.beginPath(); for (let k = 0; k < 4; k++) { ctx.moveTo(C8[k * 2], C8[k * 2 + 1]); ctx.lineTo(C8[8 + k * 2], C8[8 + k * 2 + 1]); } ctx.stroke(); // the spire's hips
    // its finial: a bent iron rod with a ball, leaning further than the spire
    const x0 = P.x, y0 = P.y; ctx.strokeStyle = A.iron; ctx.lineWidth = Math.max(1.2, lw * 1.4); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + S_ * .05, y0 - S_ * .25, x0 + S_ * .16, y0 - S_ * .42); ctx.stroke();
    ctx.fillStyle = BRONZE[5]; ctx.beginPath(); ctx.arc(x0 + S_ * .17, y0 - S_ * .44, Math.max(1.5, S_ * .055), 0, TAU); ctx.fill(); }
}
// The courses of dressed stone: a faint mortar line every `course` tiles up a side, a joint or two staggered between.
function courses(ctx, a, b, hu, lw, sd) {
  const n = Math.min(6, Math.floor(hu * 2 / BELFRY_VIEW.course)); if (n < 1) return; ctx.strokeStyle = A.mortar; ctx.lineWidth = lw * .5; ctx.beginPath();
  for (let k = 1; k <= n; k++) { const v = k / (n + 1); let P = facePt(a, b, 0, v); ctx.moveTo(P.x, P.y); P = facePt(a, b, 1, v); ctx.lineTo(P.x, P.y);
    if (k < n) { const u = (k + sd) % 2 ? .35 : .65; P = facePt(a, b, u, v); ctx.moveTo(P.x, P.y); P = facePt(a, b, u, (k + 1) / (n + 1)); ctx.lineTo(P.x, P.y); } }
  ctx.stroke();
}
// Weathering on a side: grime gathered low, moss hanging from its top edge, lichen spots, and a crack or two (placed by a fixed hash).
function weather(ctx, i, sd, a, b, hu, lw) {
  quad(ctx, a, b, 0, 1, 0, .32); ctx.fillStyle = A.grime; ctx.fill(); // grime low on the face
  const big = hu > .6, h0 = fx(i, sd);
  // moss drips from the top edge
  ctx.fillStyle = A.moss; for (let k = 0; k < (big ? 3 : 1); k++) { const u = .12 + .76 * fx(i * 7 + k, sd + 3), d = .1 + .22 * fx(i + k, sd * 5 + 1); let P = facePt(a, b, u - .09, 1); ctx.beginPath(); ctx.moveTo(P.x, P.y); P = facePt(a, b, u, 1 - d); const mx = P.x, my = P.y; P = facePt(a, b, u + .1, 1); ctx.quadraticCurveTo(mx, my + (my - P.y) * .4, P.x, P.y); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = A.lichen; for (let k = 0; k < (big ? 3 : 1); k++) { const P = facePt(a, b, .15 + .7 * fx(i + 11, sd * 3 + k), .2 + .6 * fx(i * 3 + k, sd + 9)); ctx.globalAlpha *= .55; ctx.beginPath(); ctx.arc(P.x, P.y, Math.max(1, S_ * .035), 0, TAU); ctx.fill(); ctx.globalAlpha /= .55; }
  if (big || h0 > .5) { ctx.strokeStyle = A.crack; ctx.lineWidth = lw * .9; ctx.beginPath(); let u = .2 + .6 * fx(i, sd + 17), v = .95; let P = facePt(a, b, u, v); ctx.moveTo(P.x, P.y);
    for (let k = 0; k < 4; k++) { u += (fx(i + k, sd + 23) - .5) * .22; v -= .14 + .08 * fx(k, i); P = facePt(a, b, u, v); ctx.lineTo(P.x, P.y); } ctx.stroke(); }
}
// The cracks of the leg under strain: a branching seam down the face, burning amber, pulsing (a wide soft stroke under a thin hot one).
function strainCracks(ctx, i, sd, a, b, k, lw) {
  for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? A.strainHot : ramp(STRAIN_A, .5 * k); ctx.lineWidth = pass ? lw * .9 : lw * 4; ctx.globalAlpha *= pass ? Math.min(1, k * 1.2) : 1; ctx.beginPath();
    let u = .3 + .4 * fx(i, sd + 31), v = 1; let P = facePt(a, b, u, v); ctx.moveTo(P.x, P.y);
    for (let q = 0; q < 7; q++) { u += (fx(i + q, sd + 41) - .5) * .16; v -= .14; P = facePt(a, b, Math.max(.06, Math.min(.94, u)), Math.max(0, v)); ctx.lineTo(P.x, P.y);
      if (q === 2 || q === 4) { const bx = P.x, by = P.y, du = (fx(q, i + sd) > .5 ? 1 : -1) * (.18 + .1 * fx(i, q)); P = facePt(a, b, Math.max(.04, Math.min(.96, u + du)), Math.max(0, v - .12)); ctx.lineTo(P.x, P.y); P = facePt(a, b, Math.max(.04, Math.min(.96, u + du * 1.6)), Math.max(0, v - .2)); ctx.lineTo(P.x, P.y); ctx.moveTo(bx, by); } } // a branch
    ctx.stroke(); if (pass) ctx.globalAlpha /= Math.min(1, k * 1.2); }
}
// Moss on a block's top: clumps of a few overlapping blobs gathered toward its edges, placed by a fixed hash.
function topMoss(ctx, i, hf, lw) {
  const n = hf > 1 ? 3 : 1; for (let k = 0; k < n; k++) { const edge = fx(i, k + 40) > .5, u = edge ? (fx(i + 3, k + 50) > .5 ? .88 : .12) : .2 + .6 * fx(i + 3, k + 50), v = edge ? .2 + .6 * fx(i + 5, k + 60) : (fx(i + 5, k + 60) > .5 ? .88 : .12);
    const x0 = C8[8] + (C8[10] - C8[8]) * u, y0 = C8[9] + (C8[11] - C8[9]) * u, x1 = C8[14] + (C8[12] - C8[14]) * u, y1 = C8[15] + (C8[13] - C8[15]) * u, x = x0 + (x1 - x0) * v, y = y0 + (y1 - y0) * v, r = S_ * (.09 + .08 * fx(i, k + 70)) * Math.min(1.5, hf * 1.4);
    ctx.globalAlpha *= .7; for (let j = 0; j < 4; j++) { ctx.fillStyle = j === 3 ? A.mossHi : A.moss; ctx.beginPath(); ctx.ellipse(x + (fx(j, i + k) - .5) * r * 2.2, y + (fx(j + 4, i + k) - .5) * r * 1.1, r * (.6 + .5 * fx(j + 8, k)), r * (.35 + .3 * fx(j + 9, k)), 0, 0, TAU); ctx.fill(); } ctx.globalAlpha /= .7; }
  void lw;
}
// Slate courses on the spire: thin dark bands across each face toward the tip.
function slates(ctx, a, b, lw) { ctx.strokeStyle = "rgba(8,10,14,.45)"; ctx.lineWidth = lw * .6; ctx.beginPath(); for (let k = 1; k < 6; k++) { const v = k / 6; let P = facePt(a, b, 0, v); ctx.moveTo(P.x, P.y); P = facePt(a, b, 1, v); ctx.lineTo(P.x, P.y); } ctx.stroke(); }
// A point on side (a, b) of the current box: u along it, v up it (0..1).
const FP = { x: 0, y: 0 };
function facePt(a, b, u, v) { const x0 = C8[a * 2] + (C8[b * 2] - C8[a * 2]) * u, y0 = C8[a * 2 + 1] + (C8[b * 2 + 1] - C8[a * 2 + 1]) * u, x1 = C8[8 + a * 2] + (C8[8 + b * 2] - C8[8 + a * 2]) * u, y1 = C8[8 + a * 2 + 1] + (C8[8 + b * 2 + 1] - C8[8 + a * 2 + 1]) * u; FP.x = x0 + (x1 - x0) * v; FP.y = y0 + (y1 - y0) * v; return FP; }
function quad(ctx, a, b, u0, u1, v0, v1) { ctx.beginPath(); let P = facePt(a, b, u0, v0); ctx.moveTo(P.x, P.y); P = facePt(a, b, u1, v0); ctx.lineTo(P.x, P.y); P = facePt(a, b, u1, v1); ctx.lineTo(P.x, P.y); P = facePt(a, b, u0, v1); ctx.lineTo(P.x, P.y); ctx.closePath(); }
// A gothic lancet on side (a, b): straight jambs to v1, then two curves meeting in a point `peak` of its height above.
function lancet(ctx, a, b, u0, u1, v0, v1, peak = .42) {
  ctx.beginPath(); let P = facePt(a, b, u0, v0); ctx.moveTo(P.x, P.y); P = facePt(a, b, u1, v0); ctx.lineTo(P.x, P.y); P = facePt(a, b, u1, v1); ctx.lineTo(P.x, P.y);
  const um = (u0 + u1) / 2, vt = v1 + (v1 - v0) * peak; P = facePt(a, b, u1, v1 + (vt - v1) * .7); let cxp = P.x, cyp = P.y; P = facePt(a, b, um, vt); ctx.quadraticCurveTo(cxp, cyp, P.x, P.y);
  P = facePt(a, b, u0, v1 + (vt - v1) * .7); cxp = P.x; cyp = P.y; P = facePt(a, b, u0, v1); ctx.quadraticCurveTo(cxp, cyp, P.x, P.y); ctx.closePath();
}
// The nave's side: two tiers of two lancet windows (black, lit from within by a cold candle-ghost light; flaring for Choir Windows), an
// empty choir standing in each (dark hooded silhouettes against the light), a mullion; the front side its darkened door-mouth.
const TIERS = Object.freeze([[.08, .4], [.54, .82]]), WIN = Object.freeze([[.13, .37], [.63, .87]]);
function naveFace(ctx, a, b, sf, glow, flare, lw) {
  const lightK = .3 + .7 * glow;
  for (let ti = 0; ti < 2; ti++) { const v0 = TIERS[ti][0], v1 = TIERS[ti][1]; for (let wi = 0; wi < 2; wi++) { const u0 = WIN[wi][0], u1 = WIN[wi][1]; if (sf > 0 && ti === 0) continue;
    lancet(ctx, a, b, u0 - .04, u1 + .04, v0 - .04, v1 + .02, .5); ctx.fillStyle = ramp(GLOW_A, .18 * lightK + .3 * flare); ctx.fill(); // its light spilling on the stone
    lancet(ctx, a, b, u0, u1, v0, v1); ctx.fillStyle = A.window; ctx.fill();
    ctx.fillStyle = ramp(GLOW_A, Math.min(1, .25 + lightK * .85)); ctx.fill(); if (flare > .05) { ctx.fillStyle = A.glowHot; ctx.globalAlpha *= flare; ctx.fill(); ctx.globalAlpha /= flare; }
    choir(ctx, a, b, u0, u1, v0, v1, ti * 2 + wi);
    let P = facePt(a, b, (u0 + u1) / 2, v0); ctx.strokeStyle = A.choir; ctx.lineWidth = lw * .8; ctx.beginPath(); ctx.moveTo(P.x, P.y); P = facePt(a, b, (u0 + u1) / 2, v1 + (v1 - v0) * .3); ctx.lineTo(P.x, P.y); ctx.stroke(); // the mullion
    lancet(ctx, a, b, u0, u1, v0, v1); ctx.strokeStyle = MAT_SHADES[1][3]; ctx.lineWidth = lw * 1.5; ctx.stroke(); } }
  if (sf > 0) { const open = POSE.door; lancet(ctx, a, b, .34, .66, 0, .3, .5); ctx.fillStyle = A.door; ctx.fill(); // the door-mouth: dark, a faint light far inside
    quad(ctx, a, b, .44, .56, .02, .12); ctx.fillStyle = ramp(GLOW_A, .25 + .2 * Math.sin(T_ * 1.7) * (REDUCE ? 0 : 1)); ctx.fill();
    if (open > .02) { lancet(ctx, a, b, .5 - .13 * open, .5 + .13 * open, .02, .27, .5); ctx.fillStyle = A.maw; ctx.fill(); ctx.globalAlpha *= .7 * open; ctx.fillStyle = A.glow; ctx.fill(); ctx.globalAlpha /= .7 * open; }
    ctx.strokeStyle = MAT_SHADES[1][2]; ctx.lineWidth = lw * 2.2; lancet(ctx, a, b, .34, .66, 0, .3, .5); ctx.stroke(); }
}
// The empty choir: `choir` hooded figures standing in a window, their heads and shoulders dark against its light, a little apart.
function choir(ctx, a, b, u0, u1, v0, v1, w) {
  ctx.fillStyle = A.choir; ctx.globalAlpha *= .9; const fw = Math.hypot(C8[b * 2] - C8[a * 2], C8[b * 2 + 1] - C8[a * 2 + 1]), n = BELFRY_VIEW.choir, du = (u1 - u0) / (n + .3);
  for (let k = 0; k < n; k++) { const um = u0 + du * (k + .65) + (fx(w, k) - .5) * du * .25, hw = du * .4, hh = (v1 - v0) * (.55 + .15 * fx(k, w + 3));
    let P = facePt(a, b, um - hw, v0); ctx.beginPath(); ctx.moveTo(P.x, P.y); P = facePt(a, b, um - hw * .75, v0 + hh * .62); ctx.lineTo(P.x, P.y);
    P = facePt(a, b, um, v0 + hh * .78); const nx = P.x, ny = P.y; P = facePt(a, b, um + hw * .75, v0 + hh * .62); ctx.quadraticCurveTo(nx, ny - S_ * .02, P.x, P.y); // the shoulders
    P = facePt(a, b, um + hw, v0); ctx.lineTo(P.x, P.y); ctx.closePath(); ctx.fill();
    P = facePt(a, b, um, v0 + hh * .9); ctx.beginPath(); ctx.ellipse(P.x, P.y, Math.max(1, fw * hw * .5), Math.max(1.2, fw * hw * .62), 0, 0, TAU); ctx.fill(); } // the hooded head
  ctx.globalAlpha /= .9;
}
// A leg's flying buttress: an arch of stone springing from the nave's corner, high up, down to the top of its hip (whole or a stump),
// with a pinnacle on the pier. Drawn in the leg's place in the depth order.
const FB = { x: 0, y: 0 };
function buttress(ctx, leg, lw) {
  const B = POSE.b, kn = (leg * 3 + 1) * BEL_STRIDE, nave = 12 * BEL_STRIDE; if (!POSE.on[leg * 3 + 1] || (B[kn + 9] | 0) === BEL_MAT.frame) return; // a stilt has lost its buttress
  const L = BELFRY_PARTS.parts[leg], sf = L.at[0] > 0 ? 1 : -1, sr = L.side, c = B[nave + 3], sn = B[nave + 4], h = B[nave + 5] * .98, ztop = B[nave + 2] + B[nave + 7] * .85;
  const ax = B[nave] + c * sf * h - sn * sr * h, ay = B[nave + 1] + sn * sf * h + c * sr * h; // the nave's corner, high
  const bx = B[kn], by = B[kn + 1], bz = B[kn + 2] + B[kn + 7]; // down to the top of its knee's pier
  let P = scr(ax, ay, ztop); const x0 = P.x, y0 = P.y; P = scr(bx, by, bz); const x1 = P.x, y1 = P.y; P = scr(ax + (bx - ax) * .85, ay + (by - ay) * .85, ztop + .1); FB.x = P.x; FB.y = P.y;
  const SH = MAT_SHADES[1]; ctx.lineCap = "round";
  ctx.strokeStyle = SH[3]; ctx.lineWidth = lw * 7; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(FB.x, FB.y, x1, y1); ctx.stroke(); // its underside
  ctx.strokeStyle = MAT_SHADES[0][9]; ctx.lineWidth = lw * 3; ctx.beginPath(); ctx.moveTo(x0, y0 - lw * 1.5); ctx.quadraticCurveTo(FB.x, FB.y - lw * 2, x1, y1 - lw * 1.5); ctx.stroke(); // its lit back
  ctx.strokeStyle = A.moss; ctx.lineWidth = lw * 2; ctx.beginPath(); ctx.moveTo(x0 + (FB.x - x0) * .3, y0 + (FB.y - y0) * .3 - lw); ctx.quadraticCurveTo(FB.x, FB.y - lw * 2.5, FB.x + (x1 - FB.x) * .3, FB.y + (y1 - FB.y) * .3 - lw); ctx.stroke(); // moss along its back
  ctx.lineCap = "butt";
  // the pinnacle on the pier
  ctx.fillStyle = SH[7]; ctx.beginPath(); ctx.moveTo(x1 - S_ * .1, y1); ctx.lineTo(x1, y1 - S_ * .42); ctx.lineTo(x1 + S_ * .1, y1); ctx.closePath(); ctx.fill(); ctx.fillStyle = SH[3]; ctx.beginPath(); ctx.moveTo(x1, y1 - S_ * .42); ctx.lineTo(x1 + S_ * .1, y1); ctx.lineTo(x1 + S_ * .02, y1); ctx.closePath(); ctx.fill();
}
// A broken leg's stilt: four timber uprights at its corners from under the stump down to its shoe, cross-braced on the sides facing the
// viewer, two iron bands round it, a stone or two still caught in it.
const ST = new Float64Array(16);
function stilt(ctx, cx, cy, cz, c, sn, hf, hu, lw) {
  const SH = MAT_SHADES[BEL_MAT.frame], k = POSE.scale;
  for (let q = 0; q < 4; q++) { const sf = q === 0 || q === 3 ? -1 : 1, sr = q < 2 ? -1 : 1, ox = c * sf * hf - sn * sr * hf, oy = sn * sf * hf + c * sr * hf;
    let P = scr(cx + ox, cy + oy, cz + hu); ST[q * 2] = P.x; ST[q * 2 + 1] = P.y; P = scr(cx + ox * .8, cy + oy * .8, cz - hu); ST[8 + q * 2] = P.x; ST[8 + q * 2 + 1] = P.y; }
  ctx.lineCap = "round";
  // the braces first (behind the near uprights): an X on each side facing the viewer
  ctx.strokeStyle = SH[5]; ctx.lineWidth = Math.max(1.2, S_ * .055 * k); ctx.beginPath();
  for (let sd = 0; sd < 4; sd++) { const sf = SIDE[sd * 2], sr = SIDE[sd * 2 + 1]; if (sn * sf + c * sr <= .02) continue; const a = sf > 0 ? 1 : sf < 0 ? 3 : sr > 0 ? 2 : 0, b = sf > 0 ? 2 : sf < 0 ? 0 : sr > 0 ? 3 : 1;
    ctx.moveTo(ST[a * 2], ST[a * 2 + 1]); ctx.lineTo(ST[8 + b * 2], ST[8 + b * 2 + 1]); ctx.moveTo(ST[b * 2], ST[b * 2 + 1]); ctx.lineTo(ST[8 + a * 2], ST[8 + a * 2 + 1]); }
  ctx.stroke();
  for (let q = 0; q < 4; q++) { ctx.strokeStyle = SH[4]; ctx.lineWidth = Math.max(2, S_ * .1 * k); ctx.beginPath(); ctx.moveTo(ST[q * 2], ST[q * 2 + 1]); ctx.lineTo(ST[8 + q * 2], ST[8 + q * 2 + 1]); ctx.stroke();
    ctx.strokeStyle = SH[11]; ctx.lineWidth = Math.max(1, S_ * .03 * k); ctx.beginPath(); ctx.moveTo(ST[q * 2] - S_ * .025, ST[q * 2 + 1]); ctx.lineTo(ST[8 + q * 2] - S_ * .025, ST[8 + q * 2 + 1]); ctx.stroke(); }
  ctx.strokeStyle = A.iron; ctx.lineWidth = Math.max(1.5, S_ * .06 * k);
  for (const zz of BANDS) { ctx.beginPath(); for (let q = 0; q < 4; q++) { const x = ST[q * 2] + (ST[8 + q * 2] - ST[q * 2]) * zz, y = ST[q * 2 + 1] + (ST[8 + q * 2 + 1] - ST[q * 2 + 1]) * zz; if (q) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.closePath(); ctx.stroke(); }
  ctx.lineCap = "butt";
  // a stone or two still caught in the frame
  const P = scr(cx, cy, cz + hu * .35), r = S_ * .15 * k; ctx.fillStyle = MAT_SHADES[0][7]; ctx.fillRect(P.x - r, P.y - r * .8, r * 1.7, r * 1.2); ctx.fillStyle = MAT_SHADES[0][4]; ctx.fillRect(P.x - r, P.y + r * .2, r * 1.7, r * .4); ctx.strokeStyle = A.mortar; ctx.lineWidth = lw * .7; ctx.strokeRect(P.x - r, P.y - r * .8, r * 1.7, r * 1.6);
}
const BANDS = Object.freeze([.18, .72]); // the iron bands, as shares down the uprights
// Its bell ropes: frayed ropes hanging from the belfry's lip down the nave's front, swaying with the tower and the wind.
function ropes(ctx, lw) {
  const B = POSE.b, o = 13 * BEL_STRIDE, c = B[o + 3], sn = B[o + 4], f = B[o + 5] * .96, z0 = B[o + 2], zb = POSE.base + .55 * POSE.scale, n = BELFRY_VIEW.ropes;
  ctx.strokeStyle = A.rope; ctx.lineWidth = Math.max(1, lw * .9); ctx.beginPath();
  for (let k = 0; k < n; k++) { const r = (k ? .55 : -.75) * POSE.scale, sway = REDUCE ? 0 : Math.sin(T_ * (1.1 + k * .4) + k * 2) * .12 + POSE.lean * 4;
    let P = scr(B[o] + c * f - sn * r, B[o + 1] + sn * f + c * r, z0); const x0 = P.x, y0 = P.y; P = scr(B[o] + c * (f + .1) - sn * (r + sway), B[o + 1] + sn * (f + .1) + c * (r + sway), zb + k * .4); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + (P.x - x0) * .3, (y0 + P.y) / 2, P.x, P.y);
    ctx.moveTo(P.x, P.y); ctx.lineTo(P.x - S_ * .04, P.y + S_ * .08); ctx.moveTo(P.x, P.y); ctx.lineTo(P.x + S_ * .04, P.y + S_ * .07); } // a frayed end
  ctx.stroke();
}
// Dust and motes: a fixed few drifting slowly up and round the tower, faint and cold (none with reduced motion).
function motes(ctx, s) {
  const n = BELFRY_VIEW.motes, k = POSE.scale; for (let i = 0; i < n; i++) { const ph = (T_ * (.05 + .03 * fx(i, 1)) + fx(i, 2)) % 1, a = fx(i, 3) * TAU + T_ * .15 * (fx(i, 4) - .5), r = (1.2 + 2.6 * fx(i, 5)) * k;
    const P = scr(POSE.x + Math.cos(a) * r, POSE.y + Math.sin(a) * r * .7, (.5 + ph * 8) * k), al = Math.sin(ph * Math.PI) * (.35 + .4 * fx(i, 6));
    ctx.fillStyle = ramp(MOTE_A, al); ctx.beginPath(); ctx.arc(P.x, P.y, Math.max(1, s * (.03 + .03 * fx(i, 7))), 0, TAU); ctx.fill(); }
}
// The bell: a verdigris bronze bell hung from the yoke (a pendulum), or out on its chain once loose; its lip catches the light.
function drawBell(ctx, lw) {
  const Bl = POSE.bell, k = POSE.scale, S = S_;
  if (Bl.chain) { const P0 = scr(Bl.px, Bl.py, Bl.pz); const x0 = P0.x, y0 = P0.y, P1 = scr(Bl.x, Bl.y, Bl.z + BELFRY_FORM.bell.length * .45 * k); ctx.strokeStyle = A.chain; ctx.lineWidth = Math.max(1.5, S * .08 * k); ctx.setLineDash?.(LINK); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(P1.x, P1.y); ctx.stroke(); ctx.setLineDash?.(NONE); }
  const len = BELFRY_FORM.bell.length * k * S, lip = BELFRY_FORM.bell.lip * k * S, near = BELFRY_FORM.post.at * BELFRY_VIEW.near * k, top = scr(Bl.chain ? Bl.x : Bl.px, Bl.chain ? Bl.y : Bl.py + near, Bl.chain ? Bl.z + BELFRY_FORM.bell.length * .45 * k : Bl.pz - BELFRY_VIEW.hang * k), tx = top.x, ty = top.y;
  const dx = Bl.chain ? 0 : Bl.dx * len * .9, dy = Bl.chain ? len * ZK : (Bl.dy - Bl.dz * ZK) * len, ang = Math.atan2(dx, dy);
  ctx.save(); ctx.translate(tx, ty); ctx.rotate(-ang); const h = Math.hypot(dx, dy) || len * ZK;
  // the dark of the belfry behind it, so it reads against the slate
  if (!Bl.chain) { ctx.fillStyle = "rgba(4,5,8,.55)"; ctx.beginPath(); ctx.ellipse(0, h * .5, lip * 1.25, h * .75, 0, 0, TAU); ctx.fill(); }
  ctx.fillStyle = A.bronze; ctx.beginPath(); ctx.moveTo(-lip * .32, 0); ctx.quadraticCurveTo(-lip * .45, h * .55, -lip, h); ctx.lineTo(lip, h); ctx.quadraticCurveTo(lip * .45, h * .55, lip * .32, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = BRONZE[2]; ctx.beginPath(); ctx.moveTo(lip * .12, 0); ctx.lineTo(lip * .32, 0); ctx.quadraticCurveTo(lip * .45, h * .55, lip, h); ctx.lineTo(lip * .3, h); ctx.closePath(); ctx.fill(); // its shaded side
  ctx.fillStyle = A.bronzeHi; ctx.globalAlpha *= .8; ctx.beginPath(); ctx.moveTo(-lip * .22, h * .05); ctx.quadraticCurveTo(-lip * .32, h * .55, -lip * .62, h * .95); ctx.lineTo(-lip * .45, h * .95); ctx.quadraticCurveTo(-lip * .18, h * .55, -lip * .1, h * .05); ctx.closePath(); ctx.fill(); ctx.globalAlpha /= .8; // its lit flank
  ctx.fillStyle = "rgba(20,34,30,.55)"; ctx.beginPath(); ctx.moveTo(-lip * .25, h * .3); ctx.lineTo(-lip * .3, h * .7); ctx.lineTo(-lip * .2, h * .72); ctx.closePath(); ctx.fill(); // a streak of old patina
  ctx.strokeStyle = A.bronzeDark; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(-lip * .32, 0); ctx.quadraticCurveTo(-lip * .45, h * .55, -lip, h); ctx.lineTo(lip, h); ctx.quadraticCurveTo(lip * .45, h * .55, lip * .32, 0); ctx.stroke(); ctx.fillStyle = A.bronzeDark; ctx.beginPath(); ctx.ellipse(0, h, lip, lip * .28, 0, 0, TAU); ctx.fill(); // its mouth
  ctx.strokeStyle = A.bronzeHi; ctx.lineWidth = lw * 1.2; ctx.beginPath(); ctx.moveTo(-lip * .78, h * .82); ctx.lineTo(lip * .78, h * .82); ctx.stroke(); // the sound bow
  ctx.restore();
}
const LINK = [4, 3], NONE = [], DASH = [6, 5];

// ---------------------------------------------------------------- the ground
export function drawBelfryGround(ctx, e, s, now, opts = {}) {
  if (!isBelfry(e)) return; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, lw = Math.max(1, s * .03), gx = (x) => (x + .5) * s, gy = (y) => (y + .6) * s, Fx = e.belFx;
  S_ = s; OX = 0; OY = 0;
  if (Number.isFinite(e.belYaw)) { belfryPose(e, t, POSE, 1); ctx.save(); ctx.globalAlpha *= e.dead ? .6 : 1; ctx.fillStyle = A.shadow;
    ctx.beginPath(); ctx.ellipse(POSE.x * s, (POSE.y + .1) * s, s * 2.7, s * 2.25, 0, 0, TAU); ctx.fill(); // the nave's shadow
    for (let i = 0; i < 4; i++) { if (!POSE.on[i * 3 + 2]) continue; const o = (i * 3 + 2) * BEL_STRIDE, z = POSE.b[o + 2]; ctx.globalAlpha = (e.dead ? .6 : 1) * Math.max(.25, 1 - z / 3); ctx.beginPath(); ctx.ellipse(POSE.b[o] * s, (POSE.b[o + 1] + .1) * s, s * .7 * (1 + z * .15), s * .5 * (1 + z * .15), 0, 0, TAU); ctx.fill(); } // each foot's (a lifted one's grows)
    // a cold mist clinging round its feet, drifting (still with reduced motion)
    if (!e.dead) for (let j = 0; j < BELFRY_VIEW.mist; j++) { const a = fx(j, 90) * TAU + t * .06 * (fx(j, 91) - .5), r = s * (1.6 + 1.2 * fx(j, 92)), x = POSE.x * s + Math.cos(a) * r, y = (POSE.y + .2) * s + Math.sin(a) * r * .55;
      ctx.globalAlpha = .16 + .1 * Math.sin(t * .4 + j * 1.7); ctx.fillStyle = A.mist; ctx.beginPath(); ctx.ellipse(x, y, s * (1.1 + .6 * fx(j, 93)), s * (.38 + .2 * fx(j, 94)), 0, 0, TAU); ctx.fill(); }
    ctx.restore();
    // the leg under strain: an amber ring pulsing round its foot and cracks run out from it over the ground (seen even behind the nave)
    if (POSE.exposed >= 0 && !e.dead) { const o = (POSE.exposed * 3 + 2) * BEL_STRIDE, x = POSE.b[o] * s, y = (POSE.b[o + 1] + .1) * s, k = POSE.exposeK, pul = quiet ? .5 : .5 + .5 * Math.sin(t * BELFRY.expose.pulse * TAU);
      ctx.save(); ctx.strokeStyle = ramp(STRAIN_A, (.45 + .4 * pul) * k); ctx.lineWidth = lw * (1.6 + pul); ctx.beginPath(); ctx.ellipse(x, y, s * (.95 + .12 * pul), s * (.72 + .09 * pul), 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = ramp(STRAIN_A, .7 * k); ctx.lineWidth = lw; ctx.beginPath(); for (let j = 0; j < 5; j++) { const a = j * 1.26 + POSE.exposed, r0 = s * .7, r1 = s * (1.25 + .25 * fx(j, POSE.exposed)); ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0 * .76); ctx.lineTo(x + Math.cos(a + .12) * (r0 + r1) / 2, y + Math.sin(a + .12) * (r0 + r1) / 2 * .76); ctx.lineTo(x + Math.cos(a - .05) * r1, y + Math.sin(a - .05) * r1 * .76); } ctx.stroke(); ctx.restore(); } }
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
      if (k > .55) { const h = (1 - k) / .45 * 6 * s * ZK; stone(ctx, x, y - h, s, 1, q.seq); } }
    else stone(ctx, x, y, s, Math.min(1, q.left / .6), q.seq); }
  // the choir's bolts: pale, cold, with a short trail
  for (const b of Fx.bolts) { if (!b.on) continue; const x = gx(b.x), y = gy(b.y) - s * .5, m = Math.hypot(b.vx, b.vy) || 1; ctx.strokeStyle = A.boltGlow; ctx.lineWidth = Math.max(2, s * .3); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x - b.vx / m * s * .9, y - b.vy / m * s * .9); ctx.lineTo(x, y); ctx.stroke(); ctx.fillStyle = A.bolt; ctx.beginPath(); ctx.arc(x, y, Math.max(2, s * .16), 0, TAU); ctx.fill(); ctx.lineCap = "butt"; }
  // a broken leg's fallen courses: dressed stones scattered round its stilt
  if (Number(e.belBroken) & 15 && Number.isFinite(e.belYaw)) for (let i = 0; i < 4; i++) { if (!(e.belBroken & (1 << i))) continue; partAt(BELFRY_PARTS, i, e.x, e.y, e.belYaw, RUB);
    for (let k = 0; k < 3; k++) { const a = i * 1.7 + k * 2.1, r = .55 + .35 * k; stone(ctx, gx(RUB.x + Math.cos(a) * r), gy(RUB.y + Math.sin(a) * r * .8), s * (.7 - k * .12), 1, i * 3 + k); } }
  for (const b of Fx.bursts) { if (!b.on) continue; const k = b.t / (b.total || 1); ctx.save(); ctx.globalAlpha *= Math.max(0, 1 - k); ctx.strokeStyle = b.kind === 3 ? A.glow : b.kind === 2 ? A.strain : A.dust; ctx.lineWidth = lw * (3 - 2 * k); ctx.beginPath(); ctx.arc(gx(b.x), gy(b.y), b.r * s * (.5 + .7 * k), 0, TAU); ctx.stroke(); ctx.restore(); }
  // the Bell Chamber: her outline glimpsed in the door-mouth while it holds her
  if (e.belHolding && Number.isFinite(e.belYaw)) { doorAt(POSE, DOOR); ctx.save(); ctx.globalAlpha *= .5 + .3 * Math.sin(t * 12); ctx.strokeStyle = A.glow; ctx.lineWidth = lw * 2; ctx.beginPath(); ctx.arc(DOOR.x * s, (DOOR.y + .1) * s, s * .7, 0, TAU); ctx.stroke(); ctx.restore(); }
}
// A dressed stone block on the ground (its top and the side facing the viewer, mossed), `a` its alpha.
function stone(ctx, x, y, s, a, n = 0) {
  const h = BELFRY.masonry.block * s, up = h * 1.2 * ZK; ctx.save(); ctx.globalAlpha *= Math.max(0, a); const SH = MAT_SHADES[0];
  ctx.fillStyle = SH[4]; ctx.fillRect(x - h, y - up, h * 2, up); ctx.fillStyle = SH[10]; ctx.fillRect(x - h, y - up - h * 1.4, h * 2, h * 1.4);
  ctx.fillStyle = A.moss; ctx.globalAlpha *= .75; ctx.beginPath(); ctx.ellipse(x - h * .3 + fx(n, 1) * h * .6, y - up - h * .9, h * .5, h * .3, 0, 0, TAU); ctx.fill(); ctx.globalAlpha /= .75;
  ctx.strokeStyle = A.mortar; ctx.lineWidth = Math.max(1, s * .02); ctx.strokeRect(x - h, y - up - h * 1.4, h * 2, h * 1.4 + up); ctx.beginPath(); ctx.moveTo(x - h, y - up); ctx.lineTo(x + h, y - up); ctx.stroke(); ctx.restore();
}
