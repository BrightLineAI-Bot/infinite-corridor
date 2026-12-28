// The Lodestar Keel in the Standard View (reworked 2026-12-28 on Tim's wave-2 notes: "a walking upside-down continent-citadel on robot
// strider legs... the top is weak and the parts aren't coherent"): a walking citadel, drawn from its pose contract (lodestar-keel-moves.ts)
// as one body seen in the view's slant. Under it, an island turned upside down: a cone of dark basalt strata tapering to its lode-iron eye,
// each stratum one band of the cone's front face (a crescent between two rings, so the strata read as one solid mass, shaded from the
// north-west); the lower strata are the underworks, where the underclass keep its life support running (rows of small amber windows,
// copper pipes, vents breathing steam), and root cables hang from them (whipping down a lane in a Root Lash). Round its waist a bronze
// girdle: six hip mounts for its legs, two hangar doors (they slide open as its flyers launch, lit inside) and three lance lenses (they glow
// before its Lance Bays fire). On top, the citadel of the avatars: a pale deck with a rim wall, a tall central spire with a cyan beacon,
// lesser towers and glass domes, small cyan figures on its plazas, four salvo bays at its rim (their lids slide back to bare the rockets)
// and a gaudy fairground launcher at its front (striped, bulb-lit, raising a prize rocket marked $). Six spindly robot strider legs,
// knees high above the girdle: a jointed thigh with its piston, a long shin with a hazard band, a splayed foot; they walk in two tripods
// from the distance walked (e.keelWalk), coil before a leap, tuck in the air and splay flat in its Keel Drop. Capsized it rolls over in
// its girdle: the cone's point up, the citadel hanging beneath. Its rockets, prize rockets and beams fly over everything (drawn with it).
// On the ground (drawKeelGround, before the actors): its shadow and its feet's, the slope's streaks, and every mark before a blow: the Root
// Lash's lanes, the lance lines, the spots of boulders, rockets ($ for a prize) and seeds, the Keel Drop's and the leap's growing
// shadows, the Clamp's ring and the Pull's; the Bounding Slam's rings (spikes or an energy wave), boulders, thorns and bursts. Its flyers
// (drawKeelFlyer), and the Undercroft over the whole view while she is inside it (drawKeelInside, both views). Lodestone's pulls (its Echo)
// too (drawLodestone). Drawing only; nothing here feeds back into the game. Scratch records only: no allocation per frame (colour strings
// precomputed, fixed tables).
import { KEEL, LODESTONE, isKeel, isKeelFlyer } from "./lodestar-keel.js?v=r1502-e5ef291122c1";

const TAU = Math.PI * 2;
// An original palette: basalt strata, bronze girdle, gunmetal legs with hazard bands, pale citadel stone and cyan glass, amber underworks.
export const KEEL_ART = Object.freeze({
  rock: "#575049", rockDark: "#38332f", rockHi: "#7d7266", ochre: "#6e5a45", rim: "#a39684",
  turf: "#4f7a3a", turfHi: "#6f9a4c", tree: "#2f5a2c", root: "#2f2620", rootHi: "#8a5a34",
  iron: "#2e3238", ironHi: "#7d8794", glow: "#9fd4ff", glowHot: "#e6f6ff",
  bronze: "#a36d32", bronzeHi: "#e3b26a", bronzeDark: "#5a3a1c",
  leg: "#3b4148", legHi: "#8c98a4", legDark: "#1d2126", joint: "#c8873a", hazard: "#e8b23c", piston: "#c9d2da",
  stone: "#d8dde2", stoneHi: "#f4f7f9", stoneDark: "#9aa4ad", glass: "#58e6ff", glassDark: "#1f6f86", beacon: "#9ff6ff",
  window: "#ffb547", windowDim: "#8a5a2a", pipe: "#b0703a", vent: "#1a1614", steam: "rgba(220,214,204,.35)",
  prizeRed: "#e8413a", prizeGold: "#ffd34a", prizeWhite: "#fff6e6", prizeBlue: "#3a7be8",
  flyerSuit: "#e9eef2", flyerDark: "#2f3a46", flyerVisor: "#58e6ff", flame: "#ff9a3c", flameHot: "#fff1a8",
  laser: "#ff4fd8", laserHot: "#fff0fb", rocket: "#e9eef2", fire: "#ff7a2c",
  shadow: "rgba(14,10,8,.38)", streak: "84,104,60", thorn: "#2f4a26", thornTip: "#a9c46a",
  boulder: "#6a6158", boulderDark: "#3f3832", dust: "rgba(196,180,150,.55)",
  chamber: "#1a0204", chamberRed: "#c0141c", chamberHot: "#ff4a3a", silhouette: "#050102",
});
export const KEEL_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)", hot: "rgba(255,230,245,.85)" });
// Its shape on screen (tiles): the hull's height and its half width at the top, its strata, the root cables' length, the eye's radius,
// the girdle (its share of the hull's height from the tip, its depth, how far it stands proud), the legs (thigh and shin as shares of the
// span, the knee's rise over the hip, widths), the view's lift (a height lifts a point up the screen by `lift` of itself), the rings'
// squash, the portrait's size, the hull's alpha while she stands where it would hide her (within `near` tiles behind it).
export const KEEL_FORM = Object.freeze({ hull: 5.2, half: 2.9, layers: 8, beard: 1.5, eye: .3, roots: 7, deck: .985,
  girdle: Object.freeze({ at: .6, depth: .36, proud: .1 }), legs: Object.freeze({ knee: .36, rise: 1.9, thigh: .16, shin: .11, foot: .28 }),
  fin: Object.freeze({ reach: 1.8, high: 1, at: 5 }), lift: .62, squash: .34, ground: .7, portrait: .26, soft: .8, near: 3.2 });
const A = KEEL_ART, D = KEEL_DANGER, FO = KEEL_FORM, L = FO.layers, LG = KEEL.legs;
const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixHex = (a, b, k) => { const x = hexRgb(a), y = hexRgb(b); return `rgb(${Math.round(x[0] + (y[0] - x[0]) * k)},${Math.round(x[1] + (y[1] - x[1]) * k)},${Math.round(x[2] + (y[2] - x[2]) * k)})`; };
const alphaRamp = (rgb) => Object.freeze(Array.from({ length: 11 }, (_, i) => `rgba(${rgb},${(i / 10).toFixed(2)})`));
const ramp = (R, k) => R[Math.max(0, Math.min(10, Math.round(k * 10)))];
// every stratum's front face (basalt, banded with a warmer layer, darker toward the tip) and its lip; the back faces (capsized only)
const STRATA = Object.freeze(Array.from({ length: L }, (_, k) => mixHex(STRATA_HEX(k), A.rockDark, .45 * (1 - k / L))));
const STRATA_BACK = Object.freeze(Array.from({ length: L }, (_, k) => mixHex(STRATA_HEX(k), "#000000", .35)));
function STRATA_HEX(k) { return k % 3 === 1 ? A.ochre : k % 3 === 2 ? A.rockHi : A.rock; }
const LIP = Object.freeze(Array.from({ length: L + 1 }, (_, k) => mixHex(A.rim, A.rockDark, .5 * (1 - k / L))));
// each ring's jag (a ring's radius times this) and its share of the top's width (an island's underside bulges, then tapers to the point)
const JAG = Object.freeze(Array.from({ length: L + 1 }, (_, k) => .94 + .1 * Math.sin(k * 2.7 + 1)));
const WIDTH = Object.freeze(Array.from({ length: L + 1 }, (_, k) => k === 0 ? .04 : .1 + .9 * Math.pow(k / L, .78)));
// each ring's height (a share of the hull: uneven, so the bands read as rock, not a coil)
const ZS = (() => { const w = Array.from({ length: L }, (_, k) => .7 + .6 * ((k * 5 + 2) % 7) / 6), sum = w.reduce((a, b) => a + b, 0); const z = [0]; for (const v of w) z.push(z[z.length - 1] + v / sum); return Object.freeze(z); })();
const UNDER = 5; // strata 1..UNDER-1 are the underworks (windows, pipes, vents)
// the underworks' windows: [stratum, angle across the front (-1..1), lit phase]; pipes: [angle, from stratum, to stratum]; vents
const WINDOWS = Object.freeze(Array.from({ length: 34 }, (_, i) => Object.freeze([[1, 2, 2, 3, 3, 3, 6, 7][i % 8], -.8 + 1.6 * (((i * 7) % 17) / 16), (i * 37 % 11) / 11])));
const PIPES = Object.freeze([[-.62, 1, 4], [-.3, 2, 4], [.22, 1, 4], [.5, 2, 4], [.78, 2, 4]].map(Object.freeze));
const VENTS = Object.freeze([[-.45, 3], [.08, 2], [.6, 3]].map(Object.freeze));
// the upper strata's cracks and chips: [stratum, across (-1..1), length (share of the band), slant]
const CRACKS = Object.freeze(Array.from({ length: 22 }, (_, i) => Object.freeze([4 + (i % 4), -.9 + 1.8 * (((i * 11) % 21) / 20), .5 + .4 * ((i * 3) % 5) / 4, -.6 + 1.2 * ((i * 7) % 9) / 8])));
const STREAK_A = alphaRamp(A.streak), GLOW_A = alphaRamp("159,212,255"), CYAN_A = alphaRamp("88,230,255"), AMBER_A = alphaRamp("255,181,71"), FIRE_A = alphaRamp("255,122,44"),
  RED_A = alphaRamp("192,20,28"), HOT_A = alphaRamp("255,74,58"), WHITE_A = alphaRamp("255,246,230"), LASER_A = alphaRamp("255,79,216"), DARK_A = alphaRamp("5,1,2"), SHADE_A = alphaRamp("8,6,10");
// The citadel on its deck (place: [u, v] shares of the deck's radius, v toward the viewer; size), back to front (sorted by v once).
// kind: 0 tower (half width, height, roof 0 flat / 1 spire / 2 dome), 1 dome (radius), 2 figure (an avatar), 3 the central spire, 4 a garden
// (radius: lawn and round trees), 5 the palace (half width, height: a long hall with a glass dome)
const CITADEL = Object.freeze([
  [4, -.28, -.62, .22], [4, .3, .42, .2], [4, -.62, .42, .17],
  [0, -.55, -.42, .22, 1.7, 1], [0, .5, -.5, .2, 1.45, 2], [5, -.1, -.56, .42, .9], [0, -.8, -.08, .17, 1.05, 0], [0, .8, -.12, .18, 1.3, 1],
  [3, 0, -.14, .32, 3.2], [1, .42, .06, .3], [2, -.36, .16, .06], [0, -.48, .3, .2, .95, 2], [2, .24, .3, .06], [0, .16, .58, .16, .7, 0], [2, -.12, .5, .06], [0, -.2, .76, .13, .55, 1],
].map(Object.freeze).sort((a, b) => a[2] - b[2]));
const BAYS = Object.freeze([[-.72, .48], [-.3, .78], [.86, .3], [.66, .62]].map(Object.freeze)); // the salvo bays on the deck's rim
const PRIZE = Object.freeze([.36, .82]); // the fairground launcher, at the deck's front edge
const STREAKS = Object.freeze(Array.from({ length: 64 }, (_, i) => Object.freeze([(i * 13.7 + (i % 5) * 3.1) % 32, (i * 7.3 + Math.floor(i / 8) * 3.9) % 32])));
const ROOT_AT = Object.freeze(Array.from({ length: FO.roots }, (_, i) => Object.freeze([-.8 + 1.6 * i / (FO.roots - 1), 1 + (i % 2), .6 + .4 * ((i * 5) % 4) / 3])));
const CONFETTI = Object.freeze([A.prizeRed, A.prizeGold, A.prizeBlue, A.prizeWhite, A.glass]);

// ---------------------------------------------------------------- scratch
let S_ = 48;
// font strings by size (a few sizes: made once each, never per frame after)
const FONTS = new Map();
function font(px, bold = true) { const n = Math.max(6, Math.min(96, Math.round(px))), key = bold ? n : -n; let f = FONTS.get(key); if (!f) { f = `${bold ? "bold " : ""}${n}px sans-serif`; FONTS.set(key, f); } return f; }
const SX = { x: 0, y: 0 }, RY = new Float64Array(L + 1), RR = new Float64Array(L + 1), RZ = new Float64Array(L + 1);
const FOOT = new Float64Array(LG.n * 4); // per leg: foot x, y (tiles), z (tiles up), behind (1) or in front (0)
// A world point (tiles, the tile's centre +.5; z up) on screen.
function scr(x, y, z) { SX.x = x * S_; SX.y = (y + .1 - z * FO.lift) * S_; return SX; }
// A ring's front (or back) half: an arc on screen.
function halfArc(ctx, cx, cy, rx, ry, front, rev) { if (front) ctx.ellipse(cx, cy, rx, ry, 0, rev ? Math.PI : 0, rev ? 0 : Math.PI, rev); else ctx.ellipse(cx, cy, rx, ry, 0, rev ? 0 : Math.PI, rev ? Math.PI : TAU, rev); }

// ---------------------------------------------------------------- the body
// Returns false when nothing was drawn. A Bestiary portrait (no pose contract on it) is drawn still and small. `player`: she, if the hull
// would hide her (then it is drawn a little see-through). A flyer is drawn by drawKeelFlyer.
export function drawKeel(ctx, e, s, now, ox = 0, oy = 0, pres = null, player = null) {
  if (isKeelFlyer(e)) return drawKeelFlyer(ctx, e, s, now, ox, oy, pres);
  if (!isKeel(e)) return false;
  const reduce = !!(pres?.reduceMotion || pres?.safeMode), t = reduce ? 0 : now / 1000, portrait = !Number.isFinite(e.keelAlt);
  const k = portrait ? FO.portrait : 1, alt = portrait ? .4 : Math.max(0, Number(e.keelAlt) || 0), roll = portrait ? 0 : clamp01(Number(e.keelRoll) || 0), c = Math.cos(Math.PI * roll);
  const gx = (Number(e.x) || 0) + .5 + (Number(ox) || 0) * .1, gy = (Number(e.y) || 0) + .5 + (Number(oy) || 0) * .1 + (portrait ? .4 : 0); S_ = s;
  let alpha = (e.fleeFade != null ? clamp01(e.fleeFade) : 1); if (!(alpha > .01)) return false;
  if (e.dead) alpha *= .85;
  if (player && Number.isFinite(player.x) && !portrait) { const dx = player.x + .5 - gx, dy = player.y + .5 - gy; if (Math.abs(dx) < FO.half && dy < .3 && dy > -FO.near - alt * FO.lift) alpha *= FO.soft; } // she stands where the hull would hide her
  const H = FO.hull * k, W = FO.half * k, mid = alt + H / 2, lw = Math.max(1, s * .03 * k), up = c >= 0; // up: point down (as it walks); else capsized
  for (let i = 0; i <= L; i++) { RZ[i] = mid + (alt + H * ZS[i] - mid) * c; RR[i] = W * WIDTH[i] * JAG[i]; scr(gx, gy, RZ[i]); RY[i] = SX.y; }
  const sx = gx * s, gz = mid + (alt + H * FO.girdle.at - mid) * c, deckZ = RZ[L], deckR = RR[L] * FO.deck;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.lineJoin = "round"; ctx.lineCap = "round";
  if (!portrait) feet(e, gx, gy, alt, k);
  // behind the hull: the far legs; capsized, the citadel hanging beneath
  if (!portrait) drawLegs(ctx, e, gx, gy, gz, k, t, true);
  if (!up) drawCitadel(ctx, e, sx, gx, gy, deckZ, deckR, k, t, -1);
  if (up) drawRoots(ctx, e, sx, k, t, alt, 1); else drawDeckUnder(ctx, sx, RY[L], deckR * s);
  // the hull: capsized, its back faces first (an upright cone shows them); then the front faces from the tip, each band over the last
  if (!up) for (let i = L - 1; i >= 0; i--) band(ctx, sx, i, STRATA_BACK[i], false);
  for (let n = 0; n < L; n++) { const i = up ? n : L - 1 - n; band(ctx, sx, i, STRATA[i], true); }
  shadeHull(ctx, sx, up);
  for (let i = 1; i < L; i++) { ctx.strokeStyle = LIP[i]; ctx.lineWidth = lw; ctx.beginPath(); halfArc(ctx, sx, RY[i], RR[i] * s, RR[i] * s * FO.squash, true, false); ctx.stroke(); }
  if (k === 1) { drawRock(ctx, sx, up, lw); drawUnderworks(ctx, e, sx, t, up, lw); }
  drawGirdle(ctx, e, sx, gx, gy, gz, k, t, lw, up);
  if (!up) drawRoots(ctx, e, sx, k, t, alt, -1);
  if (up) drawCitadel(ctx, e, sx, gx, gy, deckZ, deckR, k, t, 1);
  drawEye(ctx, e, sx, k, t, up, portrait, reduce, lw);
  if (!portrait) drawLegs(ctx, e, gx, gy, gz, k, t, false);
  const hit = clamp01(Number(e.hitFlash) || 0); if (hit > .05) { ctx.globalAlpha *= hit * .35; ctx.fillStyle = "#fff4e0"; ctx.beginPath(); ctx.ellipse(sx, (RY[0] + RY[L]) / 2, W * s * .85, Math.abs(RY[0] - RY[L]) / 2 + W * s * .3, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
  if (!portrait && e.keelFx) drawFlying(ctx, e, s, t);
  return true;
}
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
// A stratum's face: between ring i and ring i+1, their front (or back) halves.
function band(ctx, sx, i, col, front) {
  const s = S_, r0 = RR[i] * s, r1 = RR[i + 1] * s, q = FO.squash; ctx.fillStyle = col; ctx.beginPath();
  if (front) { ctx.ellipse(sx, RY[i + 1], r1, r1 * q, 0, Math.PI, 0, true); ctx.lineTo(sx + r0, RY[i]); ctx.ellipse(sx, RY[i], Math.max(.5, r0), Math.max(.5, r0 * q), 0, 0, Math.PI, false); }
  else { ctx.ellipse(sx, RY[i + 1], r1, r1 * q, 0, Math.PI, TAU, false); ctx.lineTo(sx + r0, RY[i]); ctx.ellipse(sx, RY[i], Math.max(.5, r0), Math.max(.5, r0 * q), 0, TAU, Math.PI, true); }
  ctx.closePath(); ctx.fill();
}
// The light from the north-west: the right flank of the cone in shade, a lit rim down its left.
function shadeHull(ctx, sx, up) {
  const s = S_, q = FO.squash; ctx.fillStyle = SHADE_A[up ? 4 : 3]; ctx.beginPath();
  ctx.moveTo(sx + RR[L] * s * .25, RY[L] + RR[L] * s * q * .97); for (let i = L; i >= 0; i--) ctx.lineTo(sx + RR[i] * s, RY[i] + RR[i] * s * q * .05);
  for (let i = 0; i <= L; i++) ctx.lineTo(sx + RR[i] * s * .3, RY[i] + RR[i] * s * q * .95); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = "rgba(226,214,196,.28)"; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.moveTo(sx - RR[L] * s * .98, RY[L] + 2); for (let i = L - 1; i >= 1; i--) ctx.lineTo(sx - RR[i] * s * .97, RY[i] + RR[i] * s * q * .15); ctx.stroke();
}
// The upper strata's rock: cracks and lighter chips across the bands, and a jagged lip of rock teeth along each ring's edge
function drawRock(ctx, sx, up, lw) {
  const s = S_, q = FO.squash, dir = up ? 1 : -1; ctx.strokeStyle = "rgba(24,20,17,.55)"; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath();
  for (const C of CRACKS) { const i = C[0]; if (i >= L) continue; const rm = (RR[i] + RR[i + 1]) * .5 * s, u = C[1], x = sx + u * rm, y = (RY[i] + RY[i + 1]) * .5 + Math.sqrt(Math.max(0, 1 - u * u)) * rm * q * dir, hb = Math.abs(RY[i] - RY[i + 1]) * C[2] * .5;
    ctx.moveTo(x, y - hb); ctx.lineTo(x + C[3] * s * .12, y); ctx.lineTo(x - C[3] * s * .05, y + hb); } ctx.stroke();
  ctx.fillStyle = "rgba(210,196,176,.22)"; for (const C of CRACKS) { const i = C[0]; if (i >= L) continue; const rm = (RR[i] + RR[i + 1]) * .5 * s, u = -C[1] * .9, x = sx + u * rm, y = (RY[i] + RY[i + 1]) * .5 + Math.sqrt(Math.max(0, 1 - u * u)) * rm * q * dir; ctx.fillRect(x - s * .06, y - s * .03, s * .12, s * .06); }
  ctx.fillStyle = A.rockDark; for (let i = 2; i <= L; i++) { const r = RR[i] * s, n = 9 + i; ctx.beginPath(); for (let j = 0; j < n; j++) { const u = -1 + (j + .5) * 2 / n, x = sx + u * r, y = RY[i] + Math.sqrt(Math.max(0, 1 - u * u)) * r * q * dir, w = r * 2 / n * .45, h = s * (.08 + .06 * ((i * 7 + j * 3) % 4) / 3) * dir; ctx.moveTo(x - w, y); ctx.lineTo(x + w * .2, y + h); ctx.lineTo(x + w, y); } ctx.fill(); }
}
// The underworks: amber windows in rows along the lower strata (flickering), copper pipes down them, vents breathing steam.
function drawUnderworks(ctx, e, sx, t, up, lw) {
  const s = S_, q = FO.squash, dead = !!e.dead;
  for (const P of PIPES) { const a0 = P[1], a1 = P[2]; ctx.strokeStyle = A.pipe; ctx.lineWidth = Math.max(1, s * .055); ctx.beginPath();
    for (let i = a0; i <= a1; i++) { const r = RR[i] * s, x = sx + P[0] * r, y = RY[i] + Math.sqrt(Math.max(0, 1 - P[0] * P[0])) * r * q * (up ? 1 : -1); if (i === a0) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke();
    ctx.strokeStyle = "rgba(255,214,160,.35)"; ctx.lineWidth = Math.max(.6, s * .018); ctx.stroke(); }
  for (const W of WINDOWS) { const i = W[0]; if (i >= L) continue; const rm = (RR[i] + RR[i + 1]) * .5 * s, ym = (RY[i] + RY[i + 1]) * .5, u = W[1], x = sx + u * rm, y = ym + Math.sqrt(Math.max(0, 1 - u * u)) * rm * q * (up ? 1 : -1);
    const on = dead ? 0 : .55 + .45 * Math.sin(t * (1.3 + W[2]) + W[2] * 9), ww = Math.max(1.2, s * .07 * (1 - Math.abs(u) * .4)), wh = Math.max(1.2, s * .09);
    ctx.fillStyle = on > .35 ? A.window : A.windowDim; ctx.fillRect(x - ww / 2, y - wh / 2, ww, wh); if (on > .6) { ctx.fillStyle = AMBER_A[3]; ctx.fillRect(x - ww, y - wh, ww * 2, wh * 2); } }
  for (const V of VENTS) { const i = V[1], r = RR[i] * s, x = sx + V[0] * r, y = RY[i] + Math.sqrt(1 - V[0] * V[0]) * r * q * (up ? 1 : -1);
    ctx.fillStyle = A.vent; ctx.beginPath(); ctx.ellipse(x, y, s * .12, s * .06, 0, 0, TAU); ctx.fill();
    if (!dead) { const ga = ctx.globalAlpha; for (let j = 0; j < 3; j++) { const ph = ((t * .6 + j / 3 + V[0]) % 1 + 1) % 1; ctx.fillStyle = A.steam; ctx.globalAlpha = ga * (1 - ph); ctx.beginPath(); ctx.arc(x + Math.sin(t + j) * s * .1, y + ph * s * .7 * (up ? 1 : -1), s * (.08 + ph * .18), 0, TAU); ctx.fill(); } ctx.globalAlpha = ga; } }
}
// The girdle: a bronze band round its waist (its front face), riveted, six hip mounts, two hangar doors and three lance lenses.
function drawGirdle(ctx, e, sx, gx, gy, gz, k, t, lw, up) {
  const s = S_, q = FO.squash, G = FO.girdle, W = FO.half * k, rTop = W * (.12 + .88 * Math.pow(G.at, .62)) * (1 + G.proud), zT = gz + G.depth * k / 2 * (up ? 1 : -1), zB = gz - G.depth * k / 2 * (up ? 1 : -1), rBot = rTop * .93;
  scr(gx, gy, zT); const yT = SX.y; scr(gx, gy, zB); const yB = SX.y, r0 = rBot * s, r1 = rTop * s;
  ctx.fillStyle = A.bronze; ctx.beginPath(); ctx.ellipse(sx, yT, r1, r1 * q, 0, Math.PI, 0, true); ctx.lineTo(sx + r0, yB); ctx.ellipse(sx, yB, r0, r0 * q, 0, 0, Math.PI, false); ctx.closePath(); ctx.fill();
  ctx.fillStyle = SHADE_A[4]; ctx.beginPath(); ctx.ellipse(sx, yT, r1, r1 * q, 0, Math.PI * .42, 0, true); ctx.lineTo(sx + r0, yB); ctx.ellipse(sx, yB, r0, r0 * q, 0, 0, Math.PI * .42, false); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = A.bronzeHi; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); halfArc(ctx, sx, yT, r1, r1 * q, true, false); ctx.stroke();
  ctx.strokeStyle = A.bronzeDark; ctx.lineWidth = Math.max(1, s * .035); ctx.beginPath(); halfArc(ctx, sx, yB, r0, r0 * q, true, false); ctx.stroke();
  if (k < 1) return;
  // rivets along it
  ctx.fillStyle = A.bronzeHi; for (let i = 0; i < 15; i++) { const u = -.93 + 1.86 * i / 14, ym = (yT + yB) / 2, rm = (r0 + r1) / 2; ctx.fillRect(sx + u * rm - 1, ym + Math.sqrt(1 - u * u) * rm * q - 1, 2, 2); }
  // the hangar doors (front left and right): panels that slide up, lit inside as its flyers launch; the lance lenses between
  const doors = clamp01(Number(e.keelDoors) || 0), lance = clamp01(Number(e.keelLance) || 0), dh = (yB - yT) * .8;
  for (const u of [-.55, .55]) { const rm = (r0 + r1) / 2, x = sx + u * rm, y = (yT + yB) / 2 + Math.sqrt(1 - u * u) * rm * q, wd = s * .42, top = y - dh / 2;
    ctx.fillStyle = "#120c08"; ctx.fillRect(x - wd / 2, top, wd, dh);
    if (doors > .05) { ctx.fillStyle = ramp(AMBER_A, .5 + .5 * doors); ctx.fillRect(x - wd / 2 + 1, top + 1, wd - 2, dh - 2); ctx.fillStyle = ramp(WHITE_A, doors * .7); ctx.fillRect(x - wd * .2, top + dh * .3, wd * .4, dh * .5); }
    ctx.fillStyle = A.bronzeDark; ctx.fillRect(x - wd / 2, top, wd, dh * (1 - doors * .85)); ctx.fillStyle = A.hazard; for (let j = 0; j < 3; j++) ctx.fillRect(x - wd / 2 + j * wd / 3, top + dh * (1 - doors * .85) - 2, wd / 6, 2); }
  for (const u of [-.18, 0, .18]) { const rm = (r0 + r1) / 2, x = sx + u * rm, y = (yT + yB) / 2 + Math.sqrt(1 - u * u) * rm * q, r = s * .1;
    if (lance > .05) { ctx.fillStyle = ramp(LASER_A, lance * .6); ctx.beginPath(); ctx.arc(x, y, r * (2 + lance), 0, TAU); ctx.fill(); }
    ctx.fillStyle = A.legDark; ctx.beginPath(); ctx.arc(x, y, r * 1.2, 0, TAU); ctx.fill(); ctx.fillStyle = lance > .5 ? A.laserHot : lance > .05 ? A.laser : A.glassDark; ctx.beginPath(); ctx.arc(x, y, r * .75, 0, TAU); ctx.fill(); }
}
// Its eye at the tip: lode-iron in a bronze setting, its light the pull's and the window's; the Clamp's flare white.
function drawEye(ctx, e, sx, k, t, up, portrait, reduce, lw) {
  const s = S_, r = FO.eye * Math.max(k, .5) * s, y = RY[0] + (up ? r * .5 : -r * .5), eye = portrait ? .5 : clamp01(Number(e.keelEye) || 0), glow = Math.min(1, eye + (e.keelGrounded ? .3 : 0)), cl = clamp01(Number(e.keelClampK) || 0);
  if (glow > .05) { ctx.fillStyle = ramp(GLOW_A, glow * .7); ctx.beginPath(); ctx.arc(sx, y, r * (2.1 + (reduce ? 0 : .3 * Math.sin(t * 6))), 0, TAU); ctx.fill(); }
  if (cl > .05) { ctx.fillStyle = ramp(WHITE_A, cl * .45); ctx.beginPath(); ctx.arc(sx, y, r * (2.6 + cl * 1.5), 0, TAU); ctx.fill(); }
  ctx.fillStyle = A.iron; ctx.beginPath(); ctx.moveTo(sx - r * .9, y); ctx.lineTo(sx, y + r * 3.2 * (up ? 1 : -1)); ctx.lineTo(sx + r * .9, y); ctx.closePath(); ctx.fill(); ctx.fillStyle = A.ironHi; ctx.beginPath(); ctx.moveTo(sx - r * .9, y); ctx.lineTo(sx, y + r * 3.2 * (up ? 1 : -1)); ctx.lineTo(sx - r * .3, y); ctx.closePath(); ctx.fill(); // the keel's iron point
  ctx.fillStyle = A.bronzeDark; ctx.beginPath(); ctx.arc(sx, y, r * 1.25, 0, TAU); ctx.fill();
  ctx.fillStyle = A.iron; ctx.beginPath(); ctx.arc(sx, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = A.ironHi; ctx.lineWidth = lw; ctx.stroke();
  ctx.fillStyle = cl > .5 ? "#ffffff" : glow > .6 ? A.glowHot : A.glow; ctx.beginPath(); ctx.arc(sx, y, r * (.32 + .3 * Math.max(glow, cl)), 0, TAU); ctx.fill();
}
// The deck seen from beneath (capsized): the underside of its slab, dark.
function drawDeckUnder(ctx, sx, y, r) { ctx.fillStyle = A.stoneDark; ctx.beginPath(); ctx.ellipse(sx, y, r, r * FO.squash, 0, 0, TAU); ctx.fill(); }
// The citadel: its deck (a pale slab with a rim wall), then its buildings back to front, its salvo bays and the fairground launcher.
// `dir` 1 standing on top; -1 hanging beneath it (capsized), the towers pointing down.
function drawCitadel(ctx, e, sx, gx, gy, z, R, k, t, dir) {
  const s = S_, q = FO.squash, y = (scr(gx, gy, z), SX.y), rx = R * s, ry = rx * q, dead = !!e.dead;
  if (dir > 0) { // the deck: its slab's edge, its paving, the rim wall
    ctx.fillStyle = A.stoneDark; ctx.beginPath(); ctx.ellipse(sx, y + s * .1, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.stone; ctx.beginPath(); ctx.ellipse(sx, y, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = "#c3cbd2"; ctx.beginPath(); ctx.ellipse(sx - rx * .05, y - ry * .05, rx * .8, ry * .78, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = "rgba(120,134,146,.5)"; ctx.lineWidth = Math.max(.6, s * .015); for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.ellipse(sx, y, rx * i / 4.4, ry * i / 4.4, 0, 0, TAU); ctx.stroke(); }
    ctx.strokeStyle = CYAN_A[3]; ctx.lineWidth = Math.max(.6, s * .02); ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + .2; ctx.moveTo(sx + Math.cos(a) * rx * .12, y + Math.sin(a) * ry * .12); ctx.lineTo(sx + Math.cos(a) * rx * .78, y + Math.sin(a) * ry * .78); } ctx.stroke();
    ctx.strokeStyle = A.stoneHi; ctx.lineWidth = Math.max(1, s * .07); ctx.beginPath(); halfArc(ctx, sx, y, rx * .97, ry * .97, false, false); ctx.stroke();
    merlons(ctx, sx, y, rx * .97, ry * .97, s, false);
    if (k < 1) { ctx.fillStyle = A.stoneHi; ctx.fillRect(sx - s * .1, y - s * .9 * k, s * .2, s * .9 * k); return; } }
  const bays = clamp01(Number(e.keelBays) || 0), prize = clamp01(Number(e.keelPrizeK) || 0), lift = FO.lift * s * dir;
  // back-rim bays first (v < 0 none), then the buildings, then the front-rim bays and the launcher
  for (const C of CITADEL) { const bx = sx + C[1] * rx, by = y + C[2] * ry;
    if (C[0] === 0) tower(ctx, bx, by, C[3] * s, C[4] * lift, C[5], dead, t);
    else if (C[0] === 3) spire(ctx, bx, by, C[3] * s, C[4] * lift, dead, t);
    else if (C[0] === 1 && dir > 0) dome(ctx, bx, by, C[3] * s, dead, t);
    else if (C[0] === 2 && dir > 0 && !dead) avatar(ctx, bx, by, C[3] * s, t + C[1] * 7);
    else if (C[0] === 4 && dir > 0) garden(ctx, bx, by, C[3] * rx, q);
    else if (C[0] === 5) palace(ctx, bx, by, C[3] * s, C[4] * lift, dead); }
  for (const B of BAYS) bay(ctx, sx + B[0] * rx, y + B[1] * ry, s, bays, dir);
  if (dir > 0) launcher(ctx, sx + PRIZE[0] * rx, y + PRIZE[1] * ry, s, prize, t, dead);
  if (dir > 0) { ctx.strokeStyle = A.stoneHi; ctx.lineWidth = Math.max(1, s * .08); ctx.beginPath(); halfArc(ctx, sx, y, rx * .97, ry * .97, true, false); ctx.stroke(); merlons(ctx, sx, y, rx * .97, ry * .97, s, true);
    ctx.strokeStyle = A.stoneDark; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); halfArc(ctx, sx, y + s * .05, rx, ry, true, false); ctx.stroke(); }
}
// A tower: an upright box (its front and its shaded right face), windows lit cyan, and its roof: flat with a parapet, a spire or a dome.
function tower(ctx, x, y, w, h, roof, dead, t) {
  const top = y - h, side = w * .45, up = h > 0;
  ctx.fillStyle = A.stoneDark; ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w + side, y - side * .5); ctx.lineTo(x + w + side, top - side * .5); ctx.lineTo(x + w, top); ctx.closePath(); ctx.fill();
  ctx.fillStyle = A.stone; ctx.fillRect(x - w, Math.min(y, top), w * 2, Math.abs(h));
  ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.fillRect(x - w, Math.min(y, top), w * .35, Math.abs(h));
  const rows = Math.max(1, Math.floor(Math.abs(h) / (S_ * .22))); for (let i = 0; i < rows; i++) { const wy = (up ? top : y) + (i + .4) * Math.abs(h) / rows; ctx.fillStyle = dead ? A.glassDark : (i + Math.floor(x)) % 3 ? A.glass : A.beacon; ctx.fillRect(x - w * .55, wy, w * .4, Math.max(1, S_ * .06)); ctx.fillRect(x + w * .15, wy, w * .4, Math.max(1, S_ * .06)); }
  if (!up) { ctx.fillStyle = A.stoneDark; ctx.beginPath(); ctx.moveTo(x - w, top); ctx.lineTo(x, top + w * 1.6); ctx.lineTo(x + w, top); ctx.closePath(); ctx.fill(); return; }
  if (roof === 1) { ctx.fillStyle = A.glassDark; ctx.beginPath(); ctx.moveTo(x - w * 1.1, top); ctx.lineTo(x, top - w * 3); ctx.lineTo(x + w * 1.1 + side * .5, top - side * .25); ctx.closePath(); ctx.fill(); ctx.fillStyle = A.glass; ctx.beginPath(); ctx.moveTo(x - w * 1.1, top); ctx.lineTo(x, top - w * 3); ctx.lineTo(x - w * .1, top); ctx.closePath(); ctx.fill(); }
  else if (roof === 2) { ctx.fillStyle = A.glassDark; ctx.beginPath(); ctx.arc(x + side * .2, top, w * 1.05, Math.PI, 0); ctx.fill(); ctx.fillStyle = A.glass; ctx.beginPath(); ctx.arc(x - w * .2, top - w * .1, w * .6, Math.PI, Math.PI * 1.6); ctx.lineTo(x - w * .2, top); ctx.fill(); }
  else { ctx.fillStyle = A.stoneHi; ctx.beginPath(); ctx.moveTo(x - w, top); ctx.lineTo(x + w, top); ctx.lineTo(x + w + side, top - side * .5); ctx.lineTo(x - w + side, top - side * .5); ctx.closePath(); ctx.fill(); ctx.fillStyle = A.stoneDark; for (let i = 0; i < 3; i++) ctx.fillRect(x - w + i * w * .8, top - S_ * .06, w * .4, S_ * .06); }
}
// The central spire: tall and tapering, ribbed with light, a ring halfway, its beacon pulsing cyan (the avatars' city).
function spire(ctx, x, y, w, h, dead, t) {
  const top = y - h, up = h > 0, side = w * .45;
  ctx.fillStyle = A.stoneDark; ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w + side, y - side * .5); ctx.lineTo(x + side * .3, top); ctx.closePath(); ctx.fill();
  ctx.fillStyle = A.stone; ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w * .12, top); ctx.lineTo(x - w * .12, top); ctx.closePath(); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.45)"; ctx.beginPath(); ctx.moveTo(x - w, y); ctx.lineTo(x - w * .55, y); ctx.lineTo(x - w * .06, top); ctx.lineTo(x - w * .12, top); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = dead ? A.glassDark : A.glass; ctx.lineWidth = Math.max(1, S_ * .045); ctx.beginPath(); ctx.moveTo(x + w * .15, y - h * .05); ctx.lineTo(x + w * .03, top + h * .08); ctx.stroke();
  const ry = y - h * .45; ctx.fillStyle = A.stoneHi; ctx.beginPath(); ctx.ellipse(x, ry, w * 1.15, w * .4, 0, 0, TAU); ctx.fill(); ctx.fillStyle = dead ? A.glassDark : A.glass; ctx.fillRect(x - w * .9, ry - 1, w * 1.8, 2);
  if (!up || dead) return; const pulse = .6 + .4 * Math.sin(t * 2.4);
  ctx.fillStyle = ramp(CYAN_A, .45 * pulse); ctx.beginPath(); ctx.arc(x, top, w * (1.4 + pulse), 0, TAU); ctx.fill();
  ctx.fillStyle = A.beacon; ctx.beginPath(); ctx.arc(x, top, w * .35, 0, TAU); ctx.fill(); ctx.strokeStyle = A.stoneHi; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, top - w * 1.4); ctx.stroke();
}
// The rim wall's merlons along its back (or front) half
function merlons(ctx, sx, y, rx, ry, s, front) { ctx.fillStyle = front ? A.stoneHi : A.stoneDark; const n = 22, w = s * .1, h = s * .1;
  for (let i = 0; i < n; i++) { const a = (front ? 0 : Math.PI) + (i + .5) / n * Math.PI; if (i % 2) continue; const x = sx + Math.cos(a) * rx, yy = y + Math.sin(a) * ry; ctx.fillRect(x - w / 2, yy - h, w, h); } }
// A garden of the avatars: a lawn and a few round trees
function garden(ctx, x, y, r, q) { ctx.fillStyle = A.turf; ctx.beginPath(); ctx.ellipse(x, y, r, r * q * 1.1, 0, 0, TAU); ctx.fill(); ctx.fillStyle = A.turfHi; ctx.beginPath(); ctx.ellipse(x - r * .2, y - r * q * .2, r * .55, r * q * .5, 0, 0, TAU); ctx.fill();
  for (let i = 0; i < 3; i++) { const tx = x + (i - 1) * r * .5, ty = y + ((i * 5) % 3 - 1) * r * q * .4, tr = r * (.22 + .06 * (i % 2)); ctx.fillStyle = A.root; ctx.fillRect(tx - 1, ty - tr * 1.2, 2, tr * 1.2); ctx.fillStyle = i % 2 ? A.tree : "#3f7a36"; ctx.beginPath(); ctx.arc(tx, ty - tr * 1.4, tr, 0, TAU); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.beginPath(); ctx.arc(tx - tr * .3, ty - tr * 1.7, tr * .4, 0, TAU); ctx.fill(); } }
// The palace: a long hall (its front, its shaded end, a colonnade of cyan windows) under a glass dome
function palace(ctx, x, y, w, h, dead) { const top = y - h, side = w * .3;
  ctx.fillStyle = A.stoneDark; ctx.beginPath(); ctx.moveTo(x + w, y); ctx.lineTo(x + w + side, y - side * .5); ctx.lineTo(x + w + side, top - side * .5); ctx.lineTo(x + w, top); ctx.closePath(); ctx.fill();
  ctx.fillStyle = A.stone; ctx.fillRect(x - w, Math.min(y, top), w * 2, Math.abs(h)); ctx.fillStyle = A.stoneHi; ctx.fillRect(x - w * 1.05, top - S_ * .05, w * 2.1, S_ * .07);
  ctx.fillStyle = dead ? A.glassDark : A.glass; for (let i = 0; i < 7; i++) ctx.fillRect(x - w * .85 + i * w * .25, top + Math.abs(h) * .25, w * .11, Math.abs(h) * .55);
  if (h <= 0) return; ctx.fillStyle = dead ? A.glassDark : "rgba(88,230,255,.8)"; ctx.beginPath(); ctx.ellipse(x, top - S_ * .04, w * .5, w * .45, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.ellipse(x - w * .2, top - w * .25, w * .12, w * .08, -.5, 0, TAU); ctx.fill(); }
// A glass dome: cyan, a highlight, its rim
function dome(ctx, x, y, r, dead, t) { ctx.fillStyle = A.stoneDark; ctx.beginPath(); ctx.ellipse(x, y, r * 1.08, r * .42, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = dead ? A.glassDark : "rgba(88,230,255,.75)"; ctx.beginPath(); ctx.ellipse(x, y, r, r * .9, 0, Math.PI, 0); ctx.ellipse(x, y, r, r * .38, 0, 0, Math.PI); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,.55)"; ctx.beginPath(); ctx.ellipse(x - r * .35, y - r * .5, r * .22, r * .14, -.6, 0, TAU); ctx.fill(); }
// An avatar on its plaza: a small figure of cyan light, drifting a little
function avatar(ctx, x, y, r, t) { const b = Math.sin(t * 1.7) * r * .5; ctx.fillStyle = CYAN_A[4]; ctx.beginPath(); ctx.ellipse(x, y, r * 1.6, r * .6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = A.beacon; ctx.beginPath(); ctx.arc(x, y - r * 3.4 + b, r * .7, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(x - r * .8, y + b * .2); ctx.lineTo(x, y - r * 2.8 + b); ctx.lineTo(x + r * .8, y + b * .2); ctx.closePath(); ctx.fill(); }
// A salvo bay on the rim: a dark armoured box whose lid slides back to bare a rack of red-nosed rockets
function bay(ctx, x, y, s, open, dir) { const w = s * .22, h = s * .14 * dir;
  ctx.fillStyle = A.legDark; ctx.fillRect(x - w, y - h, w * 2, h * 1.6); if (open > .05) { ctx.fillStyle = "#0b0d10"; ctx.fillRect(x - w * .85, y - h * .9, w * 1.7, h * open); ctx.fillStyle = A.prizeRed; for (let i = 0; i < 3; i++) ctx.fillRect(x - w * .7 + i * w * .55, y - h * .8, w * .3, h * .35 * open); }
  ctx.fillStyle = A.leg; ctx.fillRect(x - w + w * 2 * open * .7, y - h * 1.15, w * 2 * (1 - open * .7), h * .5); ctx.fillStyle = A.hazard; ctx.fillRect(x - w, y + h * .5, w * 2, Math.max(1, s * .025)); }
// The fairground launcher: a striped booth, bulbs along its marquee, a rail that raises a gold prize rocket marked $
function launcher(ctx, x, y, s, k, t, dead) { const w = s * .4, h = s * .36;
  for (let i = 0; i < 4; i++) { ctx.fillStyle = i % 2 ? A.prizeWhite : A.prizeRed; ctx.fillRect(x - w + i * w / 2, y - h, w / 2, h); }
  ctx.fillStyle = A.prizeGold; ctx.fillRect(x - w * 1.1, y - h * 1.25, w * 2.2, h * .32);
  for (let i = 0; i < 7; i++) { const on = dead ? 0 : (Math.floor(t * 6) + i) % 2; ctx.fillStyle = on ? "#fffbe0" : "#a8742a"; ctx.beginPath(); ctx.arc(x - w + i * w / 3, y - h * 1.09, Math.max(1, s * .025), 0, TAU); ctx.fill(); }
  const a = -.35 - k * .9, rl = s * .7, rx = x + w * .2, ry = y - h * 1.2; ctx.strokeStyle = A.legDark; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.moveTo(rx, ry); ctx.lineTo(rx + Math.cos(a) * rl, ry + Math.sin(a) * rl); ctx.stroke();
  if (k > .1) prizeRocket(ctx, rx + Math.cos(a) * rl * .6, ry + Math.sin(a) * rl * .6, a, s * .9, t); }
// A prize rocket: gold body, red nose and fins, a white band with a $
function prizeRocket(ctx, x, y, a, s, t) { const c = Math.cos(a), sn = Math.sin(a), L2 = s * .32, r = s * .075;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a);
  ctx.fillStyle = A.prizeRed; ctx.beginPath(); ctx.moveTo(-L2, 0); ctx.lineTo(-L2 - r * 1.4, -r * 1.6); ctx.lineTo(-L2 + r, 0); ctx.lineTo(-L2 - r * 1.4, r * 1.6); ctx.closePath(); ctx.fill();
  ctx.fillStyle = A.prizeGold; ctx.fillRect(-L2, -r, L2 * 1.6, r * 2); ctx.fillStyle = A.prizeWhite; ctx.fillRect(-L2 * .2, -r, L2 * .45, r * 2);
  ctx.fillStyle = A.prizeRed; ctx.beginPath(); ctx.moveTo(L2 * .6, -r); ctx.lineTo(L2 * 1.05, 0); ctx.lineTo(L2 * .6, r); ctx.closePath(); ctx.fill();
  if (s > 30) { ctx.fillStyle = A.prizeRed; ctx.font = font(r * 2); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("$", L2 * .02, 0); }
  ctx.restore(); void c; void sn; void t; }
// A leg's bearing round it: a pair to the front, a pair to the sides, a pair behind (none straight at the viewer, over her).
export const legAngle = (i) => i / LG.n * TAU;
// Where each foot stands (presentation, from the distance walked and the leap and drop): two tripods; a stepping foot lifts and swings.
function feet(e, gx, gy, alt, k) {
  const walk = Number(e.keelWalk) || 0, hx = Number(e.keelHeadX) || 1, hy = Number(e.keelHeadY) || 0, air = clamp01(Number(e.keelAir) || 0), crouch = clamp01(Number(e.keelCrouch) || 0);
  const low = clamp01(1 - alt / KEEL.hover), reach = LG.reach * k * (1 + LG.splay * Math.max(low, crouch * .5)) * (1 - .3 * air);
  for (let i = 0; i < LG.n; i++) { const a = legAngle(i), ph = ((walk / LG.stride + (i % 2) * .5 + i * .02) % 1 + 1) % 1; let u, lift = 0;
    if (ph < LG.stance) u = .5 - ph / LG.stance; else { const q = (ph - LG.stance) / (1 - LG.stance); u = -.5 + q; lift = Math.sin(Math.PI * q) * LG.lift; }
    const st = air > .02 ? 0 : LG.stride * .5, x = gx + Math.cos(a) * reach + hx * u * st, y = gy + Math.sin(a) * reach * FO.ground + hy * u * st * FO.ground;
    FOOT[i * 4] = x; FOOT[i * 4 + 1] = y; FOOT[i * 4 + 2] = air > .02 ? Math.max(0, alt - KEEL.hover * .6) * air : lift; FOOT[i * 4 + 3] = Math.sin(a) < .05 ? 1 : 0; }
}
// The legs: hip on the girdle, a knee high above it, a long shin down to a splayed foot. `back`: the far three (behind the hull).
function drawLegs(ctx, e, gx, gy, gz, k, t, back) {
  const s = S_, q = FO.squash, LF = FO.legs, W = FO.half * k, rg = W * (.12 + .88 * Math.pow(FO.girdle.at, .62)) * (1 + FO.girdle.proud), crouch = clamp01(Number(e.keelCrouch) || 0), dead = !!e.dead;
  for (let n = 0; n < LG.n; n++) { const i = back ? n : LG.n - 1 - n; if ((FOOT[i * 4 + 3] === 1) !== back) continue;
    const a = legAngle(i), hx = gx * s + Math.cos(a) * rg * s, hy = (scr(gx, gy, gz), SX.y) + Math.sin(a) * rg * s * q;
    scr(FOOT[i * 4], FOOT[i * 4 + 1], FOOT[i * 4 + 2]); const fx = SX.x, fy = SX.y;
    const rise = (LF.rise * (1 - .45 * crouch) + (dead ? -1 : 0)) * FO.lift * s * k, kx = hx + (fx - hx) * LF.knee + Math.cos(a) * s * .3, ky = Math.min(hy, fy) - rise;
    const col = back ? A.legDark : A.leg, hi = back ? A.leg : A.legHi;
    // the thigh: a box beam with its piston beneath it
    ctx.strokeStyle = A.legDark; ctx.lineWidth = s * LF.thigh * k + 2; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(kx, ky); ctx.stroke();
    ctx.strokeStyle = col; ctx.lineWidth = s * LF.thigh * k; ctx.stroke();
    ctx.strokeStyle = hi; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(hx - 1, hy - 2); ctx.lineTo(kx - 1, ky - 2); ctx.stroke();
    const px0 = hx + (kx - hx) * .2, py0 = hy + (ky - hy) * .2 + s * .1, px1 = hx + (kx - hx) * .75, py1 = hy + (ky - hy) * .75 + s * .1;
    ctx.strokeStyle = A.piston; ctx.lineWidth = Math.max(1, s * .035); ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo(px1, py1); ctx.stroke(); ctx.strokeStyle = A.legDark; ctx.lineWidth = Math.max(1.5, s * .06); ctx.beginPath(); ctx.moveTo(px0, py0); ctx.lineTo((px0 + px1) / 2, (py0 + py1) / 2); ctx.stroke();
    // the shin: long and thin, a hazard band near its foot
    ctx.strokeStyle = A.legDark; ctx.lineWidth = s * LF.shin * k + 2; ctx.beginPath(); ctx.moveTo(kx, ky); ctx.lineTo(fx, fy); ctx.stroke(); ctx.strokeStyle = col; ctx.lineWidth = s * LF.shin * k; ctx.stroke();
    ctx.strokeStyle = hi; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); ctx.moveTo(kx - 1, ky); ctx.lineTo(fx - 1, fy - s * .1); ctx.stroke();
    const bx = kx + (fx - kx) * .78, by = ky + (fy - ky) * .78, ex = kx + (fx - kx) * .86, ey = ky + (fy - ky) * .86; ctx.strokeStyle = A.hazard; ctx.lineWidth = s * LF.shin * k * 1.1; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(ex, ey); ctx.stroke();
    // the joints and the foot
    ctx.fillStyle = A.joint; ctx.beginPath(); ctx.arc(hx, hy, s * .11 * k, 0, TAU); ctx.fill(); ctx.fillStyle = A.legDark; ctx.beginPath(); ctx.arc(hx, hy, s * .05 * k, 0, TAU); ctx.fill();
    ctx.fillStyle = A.joint; ctx.beginPath(); ctx.arc(kx, ky, s * .1 * k, 0, TAU); ctx.fill(); ctx.fillStyle = back ? A.legDark : A.bronzeHi; ctx.beginPath(); ctx.arc(kx - 1, ky - 1, s * .04 * k, 0, TAU); ctx.fill();
    if (!dead && !back) { ctx.fillStyle = (Math.floor(t * 2 + i) % 2) ? "#ff5a3c" : "#5a1a10"; ctx.beginPath(); ctx.arc(kx, ky - s * .12, Math.max(1, s * .025), 0, TAU); ctx.fill(); }
    const fw = s * LF.foot * k; ctx.fillStyle = A.legDark; ctx.beginPath(); ctx.moveTo(fx - fw, fy + fw * .15); ctx.lineTo(fx, fy - fw * .45); ctx.lineTo(fx + fw, fy + fw * .15); ctx.lineTo(fx, fy + fw * .3); ctx.closePath(); ctx.fill();
    ctx.fillStyle = col; ctx.beginPath(); ctx.arc(fx, fy - fw * .2, fw * .32, 0, TAU); ctx.fill(); }
}
// Its root cables: hanging from the underworks, swaying; in a Root Lash they whip out along its heading. `dir` -1: rising (capsized).
function drawRoots(ctx, e, sx, k, t, alt, dir) {
  const s = S_, lash = clamp01(Number(e.keelLash) || 0), la = Number(e.keelLashA) || 0, lx = Math.cos(la), ly = Math.sin(la), q = FO.squash;
  for (let i = 0; i < FO.roots; i++) { const R = ROOT_AT[i], ring = R[1], r = RR[ring] * s, x0 = sx + R[0] * r, y0 = RY[ring] + Math.sqrt(Math.max(0, 1 - R[0] * R[0])) * r * q * dir;
    const sway = Math.sin(t * 1.3 + i * 1.7) * .22 * s * k, hang = FO.beard * R[2] * k * s * FO.lift * dir, w = lash * (i % 3 === 1 ? 1 : .7);
    const x2 = x0 + sway + lx * w * 2.6 * s, y2 = y0 + hang * (1 - w * .7) + ly * w * 1.9 * s + w * alt * FO.lift * s * .8 * dir;
    ctx.strokeStyle = A.root; ctx.lineWidth = Math.max(1.5, s * (.1 - .02 * (i % 3)) * k); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 - sway * .5, y0 + hang * .55, x2, y2); ctx.stroke();
    ctx.strokeStyle = A.rootHi; ctx.lineWidth = Math.max(.8, s * .02 * k); ctx.stroke();
    if (w > .5) { ctx.fillStyle = A.rootHi; ctx.beginPath(); ctx.arc(x2, y2, s * .06, 0, TAU); ctx.fill(); } }
}
// Its rockets, prize rockets and beams: over everything, drawn with it.
function drawFlying(ctx, e, s, t) {
  const Fx = e.keelFx; S_ = s;
  for (const b of Fx.beams) { if (!b.on || b.warn > 0) continue; const k = clamp01(b.fire / (b.fireTotal || 1)); scr(b.x + .5, b.y + .5, b.z); const x0 = SX.x, y0 = SX.y; scr(b.x + .5 + Math.cos(b.a) * b.len, b.y + .5 + Math.sin(b.a) * b.len, 0); const x1 = SX.x, y1 = SX.y;
    ctx.save(); ctx.lineCap = "round"; ctx.strokeStyle = ramp(LASER_A, .4 * k + .2); ctx.lineWidth = s * b.half * 1.8; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = A.laserHot; ctx.lineWidth = Math.max(1.2, s * b.half * .45); ctx.stroke(); ctx.fillStyle = A.laserHot; ctx.beginPath(); ctx.arc(x0, y0, s * .1, 0, TAU); ctx.fill(); ctx.fillStyle = ramp(LASER_A, .6); ctx.beginPath(); ctx.arc(x1, y1, s * (.25 + .1 * Math.sin(t * 40)), 0, TAU); ctx.fill(); ctx.restore(); }
  for (const q of Fx.rockets) { if (!q.on || q.wait > 0) continue; const k = clamp01(q.t / (q.total || 1)), arc = q.kind === 1 ? 4.5 : q.kind === 0 ? 2.4 : .6;
    const x = q.x0 + (q.x - q.x0) * k + .5, y = q.y0 + (q.y - q.y0) * k + .5, z = q.z0 * (1 - k) + arc * Math.sin(Math.PI * k), k2 = Math.min(1, k + .04);
    const z2 = q.z0 * (1 - k2) + arc * Math.sin(Math.PI * k2); scr(x, y, z); const px = SX.x, py = SX.y; scr(q.x0 + (q.x - q.x0) * k2 + .5, q.y0 + (q.y - q.y0) * k2 + .5, z2); const a = Math.atan2(SX.y - py, SX.x - px);
    ctx.save(); ctx.fillStyle = ramp(FIRE_A, .5); ctx.beginPath(); ctx.arc(px - Math.cos(a) * s * .25, py - Math.sin(a) * s * .25, s * (.12 + .05 * Math.sin(t * 40 + q.n)), 0, TAU); ctx.fill();
    if (q.kind === 1) { prizeRocket(ctx, px, py, a, s * 1.1, t); }
    else { ctx.translate(px, py); ctx.rotate(a); ctx.fillStyle = A.rocket; ctx.fillRect(-s * .18, -s * .045, s * .3, s * .09); ctx.fillStyle = A.prizeRed; ctx.beginPath(); ctx.moveTo(s * .12, -s * .045); ctx.lineTo(s * .2, 0); ctx.lineTo(s * .12, s * .045); ctx.closePath(); ctx.fill(); }
    ctx.restore(); }
}

// ---------------------------------------------------------------- its flyers
// A flyer: a pale hard suit and mirrored visor on a two-nozzle jetpack, flames under it (sputtering as its fuel runs low), a laser in hand
// (its muzzle flashing as it fires), its shadow on the ground below. Returns false for anything else.
export function drawKeelFlyer(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isKeelFlyer(e)) return false; const reduce = !!(pres?.reduceMotion || pres?.safeMode), t = reduce ? 0 : now / 1000;
  const z = Number.isFinite(e.keelFlyZ) ? e.keelFlyZ : 1, gx = (Number(e.x) || 0) + .5 + (Number(ox) || 0) * .1, gy = (Number(e.y) || 0) + .5 + (Number(oy) || 0) * .1, u = s * .9;
  const fuel = Number.isFinite(e.keelFlyLife) ? e.keelFlyLife : 1, sput = fuel < .2 ? (Math.floor(t * 14 + e.x) % 2) : 1, face = (Number(e.facingX) || 1) >= 0 ? 1 : -1, fire = clamp01(Number(e.keelFlyFire) || 0);
  let alpha = e.dead ? .4 : 1; if (e.fleeFade != null) alpha *= clamp01(e.fleeFade);
  ctx.save(); ctx.globalAlpha *= alpha; S_ = s; ctx.lineJoin = "round"; ctx.lineCap = "round";
  scr(gx, gy, 0); ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(SX.x, SX.y + s * .3, u * .32, u * .13, 0, 0, TAU); ctx.fill();
  scr(gx, gy, z); const x = SX.x, y = SX.y + s * .1 + (reduce ? 0 : Math.sin(t * 5 + gx) * s * .05), lean = face * .18;
  ctx.translate(x, y); ctx.rotate(lean); const ol = Math.max(1, u * .045);
  // the jets' flames (sputtering as the fuel runs out), under the pack
  if (sput) for (const dx of [-.15, .15]) { const fl = u * (.42 + .14 * Math.sin(t * 30 + dx * 20)) * (fuel < .2 ? .6 : 1); ctx.fillStyle = ramp(FIRE_A, .85); ctx.beginPath(); ctx.moveTo(-face * .12 * u + dx * u - u * .08, u * .2); ctx.lineTo(-face * .12 * u + dx * u, u * .2 + fl); ctx.lineTo(-face * .12 * u + dx * u + u * .08, u * .2); ctx.closePath(); ctx.fill();
    ctx.fillStyle = A.flameHot; ctx.beginPath(); ctx.moveTo(-face * .12 * u + dx * u - u * .04, u * .2); ctx.lineTo(-face * .12 * u + dx * u, u * .2 + fl * .55); ctx.lineTo(-face * .12 * u + dx * u + u * .04, u * .2); ctx.closePath(); ctx.fill(); }
  ctx.strokeStyle = A.flyerDark; ctx.lineWidth = ol;
  // the jetpack: two nozzles on a dark pack, behind the body
  ctx.fillStyle = A.leg; ctx.beginPath(); ctx.rect(-face * .12 * u - u * .24, -u * .42, u * .48, u * .56); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.legDark; for (const dx of [-.15, .15]) { ctx.beginPath(); ctx.rect(-face * .12 * u + dx * u - u * .07, u * .1, u * .14, u * .12); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = A.hazard; ctx.fillRect(-face * .12 * u - u * .24, -u * .3, u * .48, u * .06);
  // legs, then the body: a pale hard suit with dark joints and a red stripe
  ctx.strokeStyle = A.flyerDark; ctx.lineWidth = u * .15; ctx.beginPath(); ctx.moveTo(-u * .07, u * .05); ctx.lineTo(-u * .1 - face * u * .06, u * .38); ctx.moveTo(u * .07, u * .05); ctx.lineTo(u * .06 - face * u * .1, u * .4); ctx.stroke();
  ctx.strokeStyle = A.flyerSuit; ctx.lineWidth = u * .09; ctx.stroke();
  ctx.fillStyle = A.flyerSuit; ctx.strokeStyle = A.flyerDark; ctx.lineWidth = ol; ctx.beginPath(); ctx.ellipse(0, -u * .14, u * .19, u * .27, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.prizeRed; ctx.fillRect(-u * .18, -u * .1, u * .36, u * .07); ctx.fillStyle = A.flyerDark; ctx.fillRect(-u * .19, u * .03, u * .38, u * .05);
  // the arm and its laser, the muzzle flaring as it fires; a rocket tube over the shoulder
  ctx.fillStyle = A.legDark; ctx.save(); ctx.translate(-face * u * .14, -u * .34); ctx.rotate(-face * .4); ctx.fillRect(-u * .3, -u * .05, u * .5, u * .1); ctx.fillStyle = A.prizeRed; ctx.fillRect(face > 0 ? -u * .3 : u * .12, -u * .05, u * .08, u * .1); ctx.restore();
  const gxp = face * u * .42, gyp = -u * .16; ctx.strokeStyle = A.flyerSuit; ctx.lineWidth = u * .09; ctx.beginPath(); ctx.moveTo(face * u * .1, -u * .22); ctx.lineTo(face * u * .25, -u * .14); ctx.stroke();
  ctx.strokeStyle = A.flyerDark; ctx.lineWidth = u * .08; ctx.beginPath(); ctx.moveTo(face * u * .2, -u * .14); ctx.lineTo(gxp, gyp); ctx.stroke(); ctx.fillStyle = A.laser; ctx.beginPath(); ctx.arc(gxp, gyp, u * .035, 0, TAU); ctx.fill();
  if (fire > .05) { ctx.fillStyle = ramp(LASER_A, fire); ctx.beginPath(); ctx.arc(gxp, gyp, u * .18 * (1 + fire), 0, TAU); ctx.fill(); ctx.fillStyle = A.laserHot; ctx.beginPath(); ctx.arc(gxp, gyp, u * .07 * (1 + fire), 0, TAU); ctx.fill(); }
  // the helmet and its mirrored visor
  ctx.fillStyle = A.flyerSuit; ctx.strokeStyle = A.flyerDark; ctx.lineWidth = ol; ctx.beginPath(); ctx.arc(0, -u * .5, u * .16, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.glassDark; ctx.beginPath(); ctx.ellipse(face * u * .05, -u * .5, u * .12, u * .075, 0, 0, TAU); ctx.fill(); ctx.fillStyle = A.flyerVisor; ctx.beginPath(); ctx.ellipse(face * u * .07, -u * .52, u * .08, u * .04, 0, 0, TAU); ctx.fill();
  const hit = clamp01(Number(e.hitFlash) || 0); if (hit > .05) { ctx.globalAlpha *= hit * .6; ctx.fillStyle = "#ffffff"; ctx.beginPath(); ctx.ellipse(0, -u * .2, u * .35, u * .5, 0, 0, TAU); ctx.fill(); }
  ctx.restore(); return true;
}

// ---------------------------------------------------------------- the ground
export function drawKeelGround(ctx, e, s, now, opts = {}) {
  if (!isKeel(e)) return; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, lw = Math.max(1, s * .03), Fx = e.keelFx;
  const gx = (x) => (x + .5) * s, gy = (y) => (y + .6) * s; S_ = s;
  // its shadow (wider and darker the lower it stands) and its feet's
  if (Number.isFinite(e.keelAlt)) { const alt = Math.max(0, Number(e.keelAlt) || 0), r = FO.half * (.8 + .25 * Math.max(0, 1 - alt / 6)) * s, k = Math.max(.35, 1 - alt / 8);
    ctx.save(); ctx.globalAlpha *= k * (e.dead ? .5 : 1); ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(gx(e.x), gy(e.y), r, r * .66, 0, 0, TAU); ctx.fill();
    feet(e, e.x + .5, e.y + .5, alt, 1); for (let i = 0; i < LG.n; i++) { if (FOOT[i * 4 + 2] > .3) continue; ctx.beginPath(); ctx.ellipse(FOOT[i * 4] * s, (FOOT[i * 4 + 1] + .1) * s, s * .32, s * .14, 0, 0, TAU); ctx.fill(); }
    ctx.restore(); }
  // the slope: streaks over the whole section, flowing the way it leans (faint as it warns, bright as it slides); chevrons beside her
  const warn = clamp01(Number(e.keelWarn) || 0), lean = clamp01(Number(e.keelLean) || 0), k = Math.max(warn * .6, lean);
  if (k > .02 && !e.dead) { const hx = Number(e.keelLeanX) || 0, hy = Number(e.keelLeanY) || 0, flow = (t * (lean > .02 ? 2.2 : .8)) % 4, len = (.7 + .8 * k) * s;
    ctx.save(); ctx.strokeStyle = ramp(STREAK_A, k * .85); ctx.lineWidth = Math.max(1.5, s * .07); ctx.beginPath();
    for (const P of STREAKS) { const x = ((P[0] + hx * flow) % 32 + 32) % 32, y = ((P[1] + hy * flow) % 32 + 32) % 32; ctx.moveTo(gx(x), gy(y)); ctx.lineTo(gx(x) + hx * len, gy(y) + hy * len); } ctx.stroke();
    const p = opts.player; if (p && Number.isFinite(p.x)) { ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(2, s * (lean > .02 ? .11 : .07)); const nx = -hy, ny = hx, c = .32 * s;
      for (let i = 1; i <= 2; i++) { const cx = gx(p.x) + hx * (i * .9 + flow * .1) * s, cy = gy(p.y) + hy * (i * .9 + flow * .1) * s; ctx.beginPath(); ctx.moveTo(cx - hx * c + nx * c, cy - hy * c + ny * c); ctx.lineTo(cx, cy); ctx.lineTo(cx - hx * c - nx * c, cy - hy * c - ny * c); ctx.stroke(); } }
    ctx.restore(); }
  if (!Fx) return;
  for (const q of Fx.marks) { if (!q.on) continue; const k2 = q.total > 0 ? clamp01(1 - q.warn / q.total) : 1, r = q.r * s, hot = k2 > .85;
    ctx.save(); ctx.translate(gx(q.x), gy(q.y));
    if (q.kind === "lane" || q.kind === "lance") { ctx.rotate(q.a); const L2 = q.len * s; ctx.fillStyle = D.fill; ctx.fillRect(-r, -r, L2 + r, r * 2); ctx.fillStyle = D.fillStrong; ctx.fillRect(-r, -r, (L2 + r) * k2, r * 2); ctx.strokeStyle = hot ? D.hot : D.edge; ctx.lineWidth = lw; ctx.strokeRect(-r, -r, L2 + r, r * 2);
      if (q.kind === "lance") { ctx.strokeStyle = ramp(LASER_A, .4 + .5 * k2); ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(L2, 0); ctx.stroke(); } }
    else if (q.kind === "shadow" || q.kind === "hop") { ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.arc(0, 0, r * (.25 + .75 * k2), 0, TAU); ctx.fill(); ctx.fillStyle = k2 > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.strokeStyle = hot ? D.hot : D.edge; ctx.lineWidth = lw * 1.3; ctx.stroke();
      if (q.kind === "shadow") { ctx.strokeStyle = D.edge; ctx.lineWidth = lw; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * .5; ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15); ctx.lineTo(Math.cos(a) * r * (1.4 - .2 * k2), Math.sin(a) * r * (1.4 - .2 * k2)); ctx.stroke(); } } }
    else if (q.kind === "pull" || q.kind === "clamp") { const clampK = q.kind === "clamp"; ctx.strokeStyle = hot && clampK ? D.hot : D.edge; ctx.lineWidth = lw * (clampK ? 1.6 : 1); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); ctx.fillStyle = clampK && k2 > .6 ? D.fillStrong : D.fill; ctx.fill();
      ctx.strokeStyle = clampK ? ramp(WHITE_A, .5 + .4 * k2) : GLOW_A[8]; for (let i = 0; i < 3; i++) { const f = 1 - ((t * (clampK ? 1.6 : .9) + i / 3) % 1); ctx.beginPath(); ctx.arc(0, 0, Math.max(1, r * f), 0, TAU); ctx.stroke(); } }
    else if (q.kind === "rocket") { ctx.fillStyle = k2 > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.strokeStyle = hot ? D.hot : D.edge; ctx.lineWidth = lw; ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, Math.max(1, r * k2), 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-r * 1.2, 0); ctx.lineTo(-r * .5, 0); ctx.moveTo(r * .5, 0); ctx.lineTo(r * 1.2, 0); ctx.moveTo(0, -r * 1.2); ctx.lineTo(0, -r * .5); ctx.moveTo(0, r * .5); ctx.lineTo(0, r * 1.2); ctx.stroke();
      if (q.n === 1) { ctx.fillStyle = hot ? D.hot : A.prizeGold; ctx.font = font(Math.max(8, r * .9)); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("$", 0, 1); } }
    else { ctx.fillStyle = k2 > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.strokeStyle = hot ? D.hot : D.edge; ctx.lineWidth = lw; ctx.stroke(); ctx.fillStyle = D.fill; ctx.beginPath(); ctx.arc(0, 0, Math.max(1, r * k2), 0, TAU); ctx.fill(); } // a boulder's spot or a seed's
    ctx.restore(); }
  // flyers' lines (warned, then burning: the burn is drawn with the Keel, over everything)
  for (const b of Fx.beams) { if (!b.on || b.warn <= 0) continue; const k2 = clamp01(1 - b.warn / (b.total || 1)), r = b.half * s, L2 = b.len * s; ctx.save(); ctx.translate(gx(b.x), gy(b.y)); ctx.rotate(b.a);
    ctx.fillStyle = D.fill; ctx.fillRect(0, -r, L2, r * 2); ctx.fillStyle = D.fillStrong; ctx.fillRect(0, -r, L2 * k2, r * 2); ctx.strokeStyle = k2 > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.strokeRect(0, -r, L2, r * 2); ctx.restore(); }
  // the Bounding Slam's rings: spikes, or an energy wave
  for (const q of Fx.rings) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y), r = q.r * s, f = clamp01(1 - q.r / q.max), hw = KEEL.hop.ring.half * s;
    ctx.save(); if (q.kind === 1) { ctx.strokeStyle = ramp(CYAN_A, .35 * f + .1); ctx.lineWidth = hw * 2; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.strokeStyle = ramp(WHITE_A, .8 * f + .2); ctx.lineWidth = Math.max(1.5, hw * .5); ctx.stroke(); }
    else { ctx.fillStyle = A.rockDark; ctx.strokeStyle = A.rim; ctx.lineWidth = 1; const n = Math.max(10, Math.round(q.r * 5)); ctx.beginPath();
      for (let i = 0; i < n; i++) { const a = i / n * TAU + q.n * .3, c = Math.cos(a), sn = Math.sin(a), bx = x + c * r, by = y + sn * r, w2 = hw * .55; ctx.moveTo(bx - sn * w2, by + c * w2); ctx.lineTo(bx + c * hw * .2, by + sn * hw * .2 - hw * 1.6 * f); ctx.lineTo(bx + sn * w2, by - c * w2); ctx.closePath(); } ctx.fill(); ctx.stroke();
      ctx.strokeStyle = A.dust; ctx.lineWidth = hw; ctx.beginPath(); ctx.arc(x, y, Math.max(1, r - hw), 0, TAU); ctx.stroke(); }
    ctx.restore(); }
  for (const q of Fx.thorns) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y), h = KEEL.capsize.thornHalf * s, g = Math.min(1, q.t / .25) * Math.min(1, (KEEL.capsize.thornLife - q.t) / .5);
    ctx.save(); ctx.globalAlpha *= Math.max(0, g); ctx.fillStyle = A.thorn; ctx.fillRect(x - h, y - h, h * 2, h * 2); ctx.fillStyle = A.thornTip; ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + .3, bx = x + Math.cos(a) * h * .45, by = y + Math.sin(a) * h * .45; ctx.moveTo(bx - h * .12, by); ctx.lineTo(bx + h * .12, by); ctx.lineTo(bx + Math.cos(a) * h * .5, by - h * .55); ctx.closePath(); } ctx.fill(); ctx.restore(); }
  for (const b of Fx.boulders) { if (!b.on) continue; const r = KEEL.shed.radius * s, x = gx(b.x), y = gy(b.y);
    ctx.save();
    if (b.phase === "fall") { const z = Math.min(3.5, Math.max(0, b.wait) * 7); ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.arc(x, y, r * (1 - z / 7), 0, TAU); ctx.fill(); drawBoulder(ctx, x, y - z * FO.lift * s - r * .2, r, b.spin, lw); }
    else if (b.phase === "roll") { ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(x, y + r * .2, r, r * .45, 0, 0, TAU); ctx.fill(); drawBoulder(ctx, x, y - r * .45, r, b.spin, lw); }
    else { ctx.globalAlpha *= Math.max(0, 1 - b.t / KEEL.shed.crumble); ctx.fillStyle = A.boulderDark; for (let i = 0; i < 4; i++) { const a = i * 1.7 + b.spin; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * (.4 + b.t), y + Math.sin(a) * r * .3, r * .28, 0, TAU); ctx.fill(); } }
    ctx.restore(); }
  for (const q of Fx.bursts) { if (!q.on) continue; const k3 = q.total > 0 ? q.t / q.total : 1, x = gx(q.x), y = gy(q.y), R = Math.max(1, q.r * s * (.4 + .6 * k3)); ctx.save(); ctx.globalAlpha *= Math.max(0, 1 - k3);
    if (q.kind === 8) { for (let i = 0; i < 14; i++) { const a = i * 2.4, d = R * (.3 + .7 * ((i * 7) % 5) / 4); ctx.fillStyle = CONFETTI[i % CONFETTI.length]; ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d * .7 - k3 * s * .6, Math.max(2, s * .08), Math.max(2, s * .05)); } ctx.strokeStyle = A.prizeGold; ctx.lineWidth = lw * 2; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke(); }
    else if (q.kind === 9 || q.kind === 7) { ctx.fillStyle = ramp(FIRE_A, .7); ctx.beginPath(); ctx.arc(x, y, R * (.7 + .3 * (1 - k3)), 0, TAU); ctx.fill(); ctx.fillStyle = A.flameHot; ctx.beginPath(); ctx.arc(x, y, R * .35 * (1 - k3), 0, TAU); ctx.fill(); }
    else if (q.kind === 5) { ctx.strokeStyle = ramp(WHITE_A, .9); ctx.lineWidth = lw * 3; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke(); ctx.strokeStyle = GLOW_A[8]; ctx.lineWidth = lw * 6; ctx.stroke(); }
    else if (q.kind === 6) { ctx.strokeStyle = A.chamberHot; ctx.lineWidth = lw * 2; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * R * .3, y + Math.sin(a) * R * .3); ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); ctx.stroke(); } }
    else { ctx.strokeStyle = q.kind === 4 ? A.thornTip : A.dust; ctx.lineWidth = lw * 2; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.stroke(); }
    ctx.restore(); }
}
function drawBoulder(ctx, x, y, r, spin, lw) {
  ctx.fillStyle = A.boulder; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = A.boulderDark; ctx.lineWidth = lw; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + Math.cos(spin) * r * .8, y + Math.sin(spin) * r * .8); ctx.lineTo(x - Math.cos(spin) * r * .5, y - Math.sin(spin) * r * .5); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.beginPath(); ctx.arc(x - r * .3, y - r * .35, r * .3, 0, TAU); ctx.fill();
}

// ---------------------------------------------------------------- the Undercroft: over the whole view while she is inside it (both views)
// A red-lit chamber: dark red walls, pipes and a grated floor, a hanging lamp, the keepers' tall silhouettes with long blades either side,
// her silhouette in the middle; each blade's cut a hot red slash across her; the prompt to dodge out and the time left. Fades in and out.
// Its stage: the grated floor starts `floor` down the view (`tallFloor` in a portrait view taller than `tall` x its width, so the figures stand
// clear of the touch controls along the bottom).
export const KEEL_INSIDE_VIEW = Object.freeze({ floor: .78, tallFloor: .6, tall: 1.2 });
const INSIDE_KEEPERS = Object.freeze([[-.34, .92, -1], [.32, .98, 1], [-.18, .7, 1]].map(Object.freeze));
export function drawKeelInside(ctx, g, w, h, now) {
  let e = null; for (const q of g?.enemies || []) if (isKeel(q) && (Number(q.keelInside) || 0) > .01) { e = q; break; } if (!e) return false;
  const k = clamp01(Number(e.keelInside) || 0), tall = h > w * KEEL_INSIDE_VIEW.tall, FLOOR = tall ? KEEL_INSIDE_VIEW.tallFloor : KEEL_INSIDE_VIEW.floor, BASE = FLOOR + .02, quiet = !!(g.presentation?.reduceMotion || g.presentation?.safeMode), t = quiet ? 0 : now / 1000, cx = w / 2, cy = h * .52, u = Math.min(w, h);
  ctx.save(); ctx.globalAlpha *= k;
  ctx.fillStyle = A.chamber; ctx.fillRect(0, 0, w, h);
  // the lamp's light, in rings
  for (let i = 5; i >= 1; i--) { ctx.fillStyle = ramp(RED_A, .12 + .05 * (5 - i)); ctx.beginPath(); ctx.ellipse(cx, cy - u * .05, u * .14 * i, u * .11 * i, 0, 0, TAU); ctx.fill(); }
  // the walls: ribs and pipes, the grated floor
  ctx.fillStyle = DARK_A[8]; for (let i = 0; i < 6; i++) { const x = (i + .5) / 6 * w, ww = u * .035; ctx.fillRect(x - ww / 2, 0, ww, h * FLOOR); }
  ctx.strokeStyle = HOT_A[3]; ctx.lineWidth = Math.max(2, u * .012); ctx.beginPath(); ctx.moveTo(0, h * .2); ctx.lineTo(w, h * .16); ctx.moveTo(0, h * .26); ctx.lineTo(w, h * .23); ctx.stroke();
  ctx.fillStyle = DARK_A[9]; ctx.fillRect(0, h * FLOOR, w, h * .22); ctx.strokeStyle = RED_A[5]; ctx.lineWidth = 1; for (let i = 0; i <= 16; i++) { const x = i / 16 * w; ctx.beginPath(); ctx.moveTo(x, h * FLOOR); ctx.lineTo(cx + (x - cx) * 1.6, h); ctx.stroke(); }
  ctx.fillStyle = A.chamberHot; ctx.beginPath(); ctx.arc(cx, h * .06, u * .025, 0, TAU); ctx.fill(); ctx.strokeStyle = A.silhouette; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(cx, 0); ctx.lineTo(cx, h * .05); ctx.stroke();
  // the keepers: tall, hooded, a long blade raised; the one cutting now swings
  const slashT = Number(e.keelSlashT) || 9, slashN = Number(e.keelSlashN) || 0, cut = slashT < .3 ? 1 - slashT / .3 : 0;
  for (let i = 0; i < INSIDE_KEEPERS.length; i++) { const Kp = INSIDE_KEEPERS[i], x = cx + Kp[0] * w, base = h * BASE, hh = u * .42 * Kp[1], side = Kp[2], swing = (slashN % INSIDE_KEEPERS.length === i ? cut : 0);
    ctx.fillStyle = A.silhouette; ctx.beginPath(); ctx.moveTo(x - hh * .16, base); ctx.lineTo(x - hh * .1, base - hh * .72); ctx.arc(x, base - hh * .8, hh * .11, Math.PI, 0); ctx.lineTo(x + hh * .1, base - hh * .72); ctx.lineTo(x + hh * .16, base); ctx.closePath(); ctx.fill();
    ctx.fillStyle = A.chamberHot; ctx.fillRect(x - hh * .04 + side * hh * .02, base - hh * .82, hh * .05, hh * .015);
    const a = -side * (1.9 - 1.6 * swing) - Math.PI / 2 * (1 - side) * 0, hx = x + side * hh * .12, hy = base - hh * .6; ctx.strokeStyle = A.silhouette; ctx.lineWidth = Math.max(2, hh * .04); ctx.beginPath(); ctx.moveTo(x, base - hh * .65); ctx.lineTo(hx, hy); ctx.stroke();
    ctx.strokeStyle = swing > 0 ? A.chamberHot : "#3a0a0c"; ctx.lineWidth = Math.max(1.5, hh * .022); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(a + Math.PI / 2 * side) * hh * .55, hy + Math.sin(a + Math.PI / 2 * side) * hh * .55); ctx.stroke(); }
  // her: a cloaked silhouette braced in the middle, her blade up, rimmed in red
  const hs = u * .28, bx = cx, by = h * BASE; ctx.strokeStyle = A.chamberHot; ctx.lineWidth = 3; ctx.fillStyle = A.silhouette;
  ctx.beginPath(); ctx.arc(bx, by - hs * .86, hs * .1, 0, TAU); ctx.moveTo(bx - hs * .16, by - hs * .74); ctx.lineTo(bx + hs * .16, by - hs * .74); ctx.lineTo(bx + hs * .24, by - hs * .2); ctx.lineTo(bx + hs * .3, by); ctx.lineTo(bx + hs * .07, by); ctx.lineTo(bx, by - hs * .25); ctx.lineTo(bx - hs * .07, by); ctx.lineTo(bx - hs * .34, by); ctx.lineTo(bx - hs * .26, by - hs * .22); ctx.closePath(); ctx.stroke(); ctx.fill();
  ctx.strokeStyle = A.chamberHot; ctx.lineWidth = Math.max(3, hs * .045); ctx.beginPath(); ctx.moveTo(bx + hs * .14, by - hs * .58); ctx.lineTo(bx + hs * .52, by - hs * 1.02); ctx.stroke(); ctx.strokeStyle = A.silhouette; ctx.lineWidth = Math.max(2, hs * .025); ctx.stroke();
  // the cut: a hot slash across her
  if (cut > 0) { const a = (slashN * 1.3) % Math.PI - Math.PI / 2, L2 = hs * (.9 + .4 * (1 - cut)), mx = bx, my = by - hs * .5; ctx.strokeStyle = ramp(HOT_A, cut); ctx.lineWidth = hs * .07 * cut + 1; ctx.beginPath(); ctx.moveTo(mx - Math.cos(a) * L2, my - Math.sin(a) * L2); ctx.lineTo(mx + Math.cos(a) * L2, my + Math.sin(a) * L2); ctx.stroke();
    ctx.strokeStyle = ramp(WHITE_A, cut); ctx.lineWidth = Math.max(1, hs * .02); ctx.stroke(); ctx.fillStyle = ramp(HOT_A, .25 * cut); ctx.fillRect(0, 0, w, h); }
  // the prompt and the time left
  const left = clamp01(1 - (Number(e.keelRun?.insideT) || 0) / KEEL.inside.max), pulse = .75 + .25 * Math.sin(t * 8);
  ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.font = font(u * .062); ctx.fillStyle = "#000"; ctx.fillText("DODGE TO BREAK OUT", cx + 2, h * .36 + 2); ctx.fillStyle = ramp(WHITE_A, pulse); ctx.fillText("DODGE TO BREAK OUT", cx, h * .36);
  ctx.font = font(u * .034, false); ctx.fillStyle = A.chamberHot; ctx.fillText("INSIDE THE LODESTAR KEEL", cx, h * .31);
  ctx.fillStyle = DARK_A[8]; ctx.fillRect(cx - u * .3, h * .4, u * .6, Math.max(4, u * .014)); ctx.fillStyle = A.chamberHot; ctx.fillRect(cx - u * .3, h * .4, u * .6 * left, Math.max(4, u * .014));
  ctx.restore(); return true;
}

// Lodestone (its Echo): a blue line from where each foe stood toward the one struck, fading
export function drawLodestone(ctx, flash, s) {
  if (!flash) return; const life = LODESTONE.flash;
  for (const q of flash) { if (!q.on) continue; const k = Math.max(0, 1 - q.t / life), x0 = q.x0 * s, y0 = (q.y0 + .1) * s, x1 = q.x1 * s, y1 = (q.y1 + .1) * s, dx = x1 - x0, dy = y1 - y0, m = Math.hypot(dx, dy) || 1, ux = dx / m, uy = dy / m, h = s * .28;
    ctx.save(); ctx.globalAlpha *= k; ctx.lineCap = "round";
    ctx.strokeStyle = GLOW_A[10]; ctx.lineWidth = Math.max(3, s * .2); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); // the field line, its glow
    ctx.strokeStyle = A.glowHot; ctx.lineWidth = Math.max(1.5, s * .06); ctx.stroke();
    const ax = x0 + dx * .55, ay = y0 + dy * .55; ctx.fillStyle = A.glowHot; ctx.beginPath(); ctx.moveTo(ax + ux * h, ay + uy * h); ctx.lineTo(ax - uy * h * .6, ay + ux * h * .6); ctx.lineTo(ax + uy * h * .6, ay - ux * h * .6); ctx.closePath(); ctx.fill(); // the way it pulls
    ctx.strokeStyle = A.glow; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.arc(x1, y1, s * (.25 + .45 * (1 - k)), 0, TAU); ctx.stroke(); ctx.restore(); } // the lodestone on the one struck
}
