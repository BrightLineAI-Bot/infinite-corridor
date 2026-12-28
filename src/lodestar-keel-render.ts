// The Lodestar Keel in the Standard View: a layered sprite drawn from its pose contract (lodestar-keel-moves.ts), hanging high over its
// shadow. Its hull is an inverted mountain of rock strata (each stratum a ring of the cone, drawn tip first so every ring above lays its
// lip over the one below and the strata read as bands), its island's turf on top with a few stunted trees, four rock fins round its
// waist (the far ones behind the hull, the near ones in front, pivoting as it turns), its root beard hanging under it (whipping down a
// lane in a Root Lash), and its lode-iron eye at the tip, blue-white as it pulls or lies grounded. Capsized it rolls right side up: the
// same strata mirrored about its middle, the point up, the roots rising from it. On the ground (drawKeelGround, before the actors): its
// shadow (wider and darker the lower it hangs), the slope's streaks over the whole section (faint through a Tilt's wind-up, bright while
// it leans, with chevrons beside her), and every mark before a blow: the Root Lash's lanes, the boulders' spots, the Keel Drop's growing
// shadow, the Pull's ring, the seeds' spots; the boulders, the thorns and the bursts. Lodestone's pulls (its Echo) too (drawLodestone).
// Drawing only; nothing here feeds back into the game. Scratch records only: no allocation per frame (colour strings precomputed).
import { KEEL, LODESTONE, isKeel } from "./lodestar-keel.ts";

const TAU = Math.PI * 2;
// An original palette: weathered slate strata banded with ochre, turf and moss on top, dark roots, a lode-iron eye with a cold blue light.
export const KEEL_ART = Object.freeze({
  rock: "#6d6458", rockDark: "#4a433b", ochre: "#8a7458", turf: "#4f7a3a", turfHi: "#6f9a4c", tree: "#2f5a2c", root: "#3a2c22", rootHi: "#5a4532",
  iron: "#2e3238", ironHi: "#7d8794", glow: "#9fd4ff", glowHot: "#e6f6ff", shadow: "rgba(14,10,8,.38)", streak: "84,104,60", thorn: "#2f4a26", thornTip: "#a9c46a",
  boulder: "#7a6f62", boulderDark: "#4d453c", dust: "rgba(196,180,150,.55)",
});
export const KEEL_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)", hot: "rgba(255,230,245,.85)" });
// Its shape on screen (tiles): the hull's height and its half width at the top, its strata, the beard's length, the eye's radius, a
// fin's reach and height and the stratum it rides, the roots, the view's lift (a height lifts a point up the screen by `lift` of itself),
// the strata's squash, the portrait's size, and the hull's alpha while she stands where it would hide her (within `near` tiles behind it).
export const KEEL_FORM = Object.freeze({ hull: 4.2, half: 3, layers: 8, beard: 2.6, eye: .4, fin: Object.freeze({ reach: 1.8, high: 1, at: 5 }), roots: 9,
  lift: .75, squash: .36, portrait: .3, soft: .72, near: 3.2 });
const A = KEEL_ART, D = KEEL_DANGER, FO = KEEL_FORM, L = FO.layers;
const hexRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const mixHex = (a, b, k) => { const x = hexRgb(a), y = hexRgb(b); return `rgb(${Math.round(x[0] + (y[0] - x[0]) * k)},${Math.round(x[1] + (y[1] - x[1]) * k)},${Math.round(x[2] + (y[2] - x[2]) * k)})`; };
// every stratum's colour (alternating slate and ochre bands, darker toward the tip) and its lip's
const STRATA = Object.freeze(Array.from({ length: L + 1 }, (_, k) => mixHex(k % 2 ? A.ochre : A.rock, A.rockDark, .55 * (1 - k / L))));
const STRATA_LIP = Object.freeze(Array.from({ length: L + 1 }, (_, k) => mixHex(k % 2 ? A.ochre : A.rock, "#c8bca8", .25)));
// each stratum's jagged edge (a ring's left and right radius, fixed) and its share of the top's width
const JAG = Object.freeze(Array.from({ length: L + 1 }, (_, k) => Object.freeze([.9 + .18 * Math.sin(k * 2.7 + 1), .9 + .18 * Math.cos(k * 1.9 + .4)])));
const WIDTH = Object.freeze(Array.from({ length: L + 1 }, (_, k) => .1 + .9 * Math.pow(k / L, .7)));
// each stratum's height (a share of the hull: uneven, so the bands read as rock, not a coil)
const ZS = (() => { const w = Array.from({ length: L }, (_, k) => .7 + .6 * ((k * 5 + 2) % 7) / 6), sum = w.reduce((a, b) => a + b, 0); const z = [0]; for (const v of w) z.push(z[z.length - 1] + v / sum); return Object.freeze(z); })();
const STREAK_A = Object.freeze(Array.from({ length: 11 }, (_, i) => `rgba(${A.streak},${(i / 10 * .85).toFixed(2)})`));
const GLOW_A = Object.freeze(Array.from({ length: 11 }, (_, i) => `rgba(159,212,255,${(i / 10 * .6).toFixed(2)})`));
// the turf's trees (place on the top's disc: [u, v] shares of its radius, size), the slope's streaks (spots over a 32-tile section), the roots
const TREES = Object.freeze([[-.45, -.2, .5], [.2, -.45, .42], [.5, .1, .36], [-.1, .3, .3], [-.65, .25, .28]].map(Object.freeze));
const STREAKS = Object.freeze(Array.from({ length: 64 }, (_, i) => Object.freeze([(i * 13.7 + (i % 5) * 3.1) % 32, (i * 7.3 + Math.floor(i / 8) * 3.9) % 32])));
const ROOT_AT = Object.freeze(Array.from({ length: FO.roots }, (_, i) => Object.freeze([(i + .5) / FO.roots * TAU, .55 + .3 * ((i * 7) % 3) / 2, .75 + .25 * ((i * 5) % 4) / 3])));

// ---------------------------------------------------------------- scratch
let S_ = 48;
const SX = { x: 0, y: 0 }, RING_Y = new Float64Array(L + 1), RING_R = new Float64Array(L + 1), RING_Z = new Float64Array(L + 1);
// A world point (tiles, the tile's centre +.5; z up) on screen.
function scr(x, y, z) { SX.x = x * S_; SX.y = (y + .1 - z * FO.lift) * S_; return SX; }

// ---------------------------------------------------------------- the body
// Returns false when nothing was drawn. A Bestiary portrait (no pose contract on it) is drawn still and small. `player`: she, if the hull
// would hide her (then it is drawn a little see-through).
export function drawKeel(ctx, e, s, now, ox = 0, oy = 0, pres = null, player = null) {
  if (!isKeel(e)) return false;
  const reduce = !!(pres?.reduceMotion || pres?.safeMode), t = reduce ? 0 : now / 1000, portrait = !Number.isFinite(e.keelAlt);
  const k = portrait ? FO.portrait : 1, alt = portrait ? .4 : Math.max(0, Number(e.keelAlt) || 0), roll = portrait ? 0 : Math.max(0, Math.min(1, Number(e.keelRoll) || 0)), c = Math.cos(Math.PI * roll);
  const gx = (Number(e.x) || 0) + .5 + (Number(ox) || 0) * .1, gy = (Number(e.y) || 0) + .5 + (Number(oy) || 0) * .1 + (portrait ? .4 : 0); S_ = s;
  let alpha = (e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1); if (!(alpha > .01)) return false;
  if (player && Number.isFinite(player.x) && !portrait) { const dx = player.x + .5 - gx, dy = player.y + .5 - gy; if (Math.abs(dx) < FO.half && dy < .3 && dy > -FO.near - alt * FO.lift) alpha *= FO.soft; } // she stands where the hull would hide her
  const H = FO.hull * k, W = FO.half * k, mid = alt + H / 2, hit = Math.max(0, Math.min(1, Number(e.hitFlash) || 0)), eye = portrait ? .5 : Math.max(0, Math.min(1, Number(e.keelEye) || 0)), lw = Math.max(1, s * .03 * k);
  for (let i = 0; i <= L; i++) { RING_Z[i] = mid + (alt + H * ZS[i] - mid) * c; RING_R[i] = W * WIDTH[i]; scr(gx, gy, RING_Z[i]); RING_Y[i] = SX.y; }
  const sx = gx * s, yaw = Number(e.keelYaw) || 0, fin = Math.max(-1, Math.min(1, Number(e.keelFin) || 0)), up = c >= 0; // hanging: the tip below; capsized: the tip above
  ctx.save(); ctx.globalAlpha *= alpha;
  if (!up) drawTurf(ctx, sx, RING_Y[L], RING_R[L] * s, false);
  drawFins(ctx, sx, gx, gy, RING_Z[FO.fin.at], RING_R[FO.fin.at], yaw, fin, k, c, true);
  if (up) drawRoots(ctx, e, sx, c, t, k, alt);
  // the strata, from the lowest on screen up, each ring laid over the one before
  for (let n = 0; n <= L; n++) { const i = up ? n : L - n, r = RING_R[i] * s, y = RING_Y[i], j = JAG[i], cx = sx + (j[1] - j[0]) * r * .25, rx = r * (j[0] + j[1]) / 2, ry = Math.max(1, r * FO.squash);
    ctx.fillStyle = STRATA[i]; ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = STRATA_LIP[i]; ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, 0, .15, Math.PI - .15); ctx.stroke(); }
  if (up) drawTurf(ctx, sx, RING_Y[L], RING_R[L] * s, true);
  drawFins(ctx, sx, gx, gy, RING_Z[FO.fin.at], RING_R[FO.fin.at], yaw, fin, k, c, false);
  if (!up) drawRoots(ctx, e, sx, c, t, k, alt);
  // the eye at the tip: lode-iron, its light the pull's and the window's
  { const r = FO.eye * Math.max(k, .5) * s, y = RING_Y[0] + (up ? r * .6 : -r * .6), glow = Math.min(1, eye + (e.keelGrounded ? .3 : 0));
    if (glow > .05) { ctx.fillStyle = GLOW_A[Math.round(glow * 10)]; ctx.beginPath(); ctx.arc(sx, y, r * (2 + (reduce ? 0 : .3 * Math.sin(t * 6))), 0, TAU); ctx.fill(); }
    ctx.fillStyle = A.iron; ctx.beginPath(); ctx.arc(sx, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = A.ironHi; ctx.lineWidth = lw; ctx.stroke();
    ctx.fillStyle = glow > .6 ? A.glowHot : A.glow; ctx.beginPath(); ctx.arc(sx, y, r * (.3 + .3 * glow), 0, TAU); ctx.fill(); }
  if (hit > .05) { ctx.globalAlpha *= hit * .35; ctx.fillStyle = "#fff4e0"; ctx.beginPath(); ctx.ellipse(sx, (RING_Y[0] + RING_Y[L]) / 2, W * s * .8, Math.abs(RING_Y[0] - RING_Y[L]) / 2 + W * s * .3, 0, 0, TAU); ctx.fill(); }
  ctx.restore(); return true;
}
// The island's top: turf on a rim of rock, a few stunted trees (seen only while it hangs; capsized it is underneath)
function drawTurf(ctx, x, y, r, top) {
  const ry = Math.max(1, r * FO.squash); ctx.fillStyle = top ? A.turf : A.rockDark; ctx.beginPath(); ctx.ellipse(x, y, r * .97, ry * .97, 0, 0, TAU); ctx.fill(); if (!top) return;
  ctx.fillStyle = A.turfHi; ctx.beginPath(); ctx.ellipse(x - r * .15, y - ry * .2, r * .6, ry * .5, 0, 0, TAU); ctx.fill();
  for (const T of TREES) { const tx = x + T[0] * r, ty = y + T[1] * ry, tr = T[2] * r * .35; ctx.fillStyle = A.root; ctx.fillRect(tx - tr * .12, ty - tr * .9, tr * .24, tr * .9); ctx.fillStyle = A.tree; ctx.beginPath(); ctx.arc(tx, ty - tr * 1.1, tr * .7, 0, TAU); ctx.fill(); }
}
// Its four fins round the waist: slabs of rock reaching out, the far ones (`back`) behind the hull, pivoting with its turn (`fin`)
function drawFins(ctx, sx, gx, gy, z, r, yaw, fin, k, c, back) {
  const F = FO.fin; for (let i = 0; i < 4; i++) { const a = yaw + Math.PI / 4 + i * Math.PI / 2, ca = Math.cos(a), sa = Math.sin(a); if ((sa < 0) !== back) continue;
    const r0 = r * .85, r1 = r + F.reach * k, tilt = fin * .5 * (ca >= 0 ? 1 : -1);
    scr(gx + ca * r0, gy + sa * r0 * FO.squash, z + F.high * k * .5); const x0 = SX.x, y0 = SX.y; scr(gx + ca * r0, gy + sa * r0 * FO.squash, z - F.high * k * .5); const x1 = SX.x, y1 = SX.y;
    scr(gx + ca * r1, gy + sa * r1 * FO.squash, z + (tilt - .1 * c) * F.high * k); const x2 = SX.x, y2 = SX.y;
    ctx.fillStyle = back ? A.rockDark : A.rock; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x2, y2); ctx.lineTo(x1, y1); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = A.rockDark; ctx.lineWidth = Math.max(1, S_ * .025); ctx.stroke(); }
  void sx;
}
// Its root beard: chains hanging from the lower strata, swaying; in a Root Lash they whip out along its heading
function drawRoots(ctx, e, sx, c, t, k, alt) {
  const s = S_, lash = Math.max(0, Math.min(1, Number(e.keelLash) || 0)), la = Number(e.keelLashA) || 0, lx = Math.cos(la), ly = Math.sin(la);
  for (let i = 0; i < FO.roots; i++) { const R = ROOT_AT[i], ring = 1 + (i % 2), r = RING_R[ring] * s * R[1], x0 = sx + Math.cos(R[0]) * r, y0 = RING_Y[ring] + Math.sin(R[0]) * r * FO.squash;
    const sway = Math.sin(t * 1.3 + i * 1.7) * .25 * s * k, hang = FO.beard * R[2] * k * s * FO.lift * c, w = lash * (i % 3 === 1 ? 1 : .7);
    const x2 = x0 + sway + lx * w * 2.4 * s, y2 = y0 + hang * (1 - w * .7) + ly * w * 1.8 * s + w * alt * FO.lift * s * .8;
    ctx.strokeStyle = A.root; ctx.lineWidth = Math.max(1.5, s * (.13 - .025 * (i % 3)) * k); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 - sway * .5, y0 + hang * .55, x2, y2); ctx.stroke();
    ctx.strokeStyle = A.rootHi; ctx.lineWidth = Math.max(1, s * .025 * k); ctx.stroke(); }
}

// ---------------------------------------------------------------- the ground
export function drawKeelGround(ctx, e, s, now, opts = {}) {
  if (!isKeel(e)) return; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, lw = Math.max(1, s * .03), Fx = e.keelFx;
  const gx = (x) => (x + .5) * s, gy = (y) => (y + .6) * s; S_ = s;
  // its shadow: wider and darker the lower it hangs
  if (Number.isFinite(e.keelAlt)) { const alt = Math.max(0, Number(e.keelAlt) || 0), r = FO.half * (.75 + .25 * Math.max(0, 1 - alt / 6)) * s, k = Math.max(.35, 1 - alt / 7);
    ctx.save(); ctx.globalAlpha *= k * (e.dead ? .5 : 1); ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(gx(e.x), gy(e.y), r, r * .7, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  // the slope: streaks over the whole section, flowing the way it leans (faint as it warns, bright as it slides); chevrons beside her
  const warn = Math.max(0, Math.min(1, Number(e.keelWarn) || 0)), lean = Math.max(0, Math.min(1, Number(e.keelLean) || 0)), k = Math.max(warn * .6, lean);
  if (k > .02 && !e.dead) { const hx = Number(e.keelLeanX) || 0, hy = Number(e.keelLeanY) || 0, flow = (t * (lean > .02 ? 2.2 : .8)) % 4, len = (.7 + .8 * k) * s;
    ctx.save(); ctx.strokeStyle = STREAK_A[Math.round(k * 10)]; ctx.lineWidth = Math.max(1.5, s * .07); ctx.beginPath();
    for (const P of STREAKS) { const x = ((P[0] + hx * flow) % 32 + 32) % 32, y = ((P[1] + hy * flow) % 32 + 32) % 32; ctx.moveTo(gx(x), gy(y)); ctx.lineTo(gx(x) + hx * len, gy(y) + hy * len); } ctx.stroke();
    const p = opts.player; if (p && Number.isFinite(p.x)) { ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(2, s * (lean > .02 ? .11 : .07)); const nx = -hy, ny = hx, c = .32 * s;
      for (let i = 1; i <= 2; i++) { const cx = gx(p.x) + hx * (i * .9 + flow * .1) * s, cy = gy(p.y) + hy * (i * .9 + flow * .1) * s; ctx.beginPath(); ctx.moveTo(cx - hx * c + nx * c, cy - hy * c + ny * c); ctx.lineTo(cx, cy); ctx.lineTo(cx - hx * c - nx * c, cy - hy * c - ny * c); ctx.stroke(); } }
    ctx.restore(); }
  if (!Fx) return;
  for (const q of Fx.marks) { if (!q.on) continue; const k2 = q.total > 0 ? Math.max(0, Math.min(1, 1 - q.warn / q.total)) : 1, r = q.r * s;
    ctx.save(); ctx.translate(gx(q.x), gy(q.y));
    if (q.kind === "lane") { ctx.rotate(q.a); const L2 = q.len * s; ctx.fillStyle = D.fill; ctx.fillRect(-r, -r, L2 + r, r * 2); ctx.fillStyle = D.fillStrong; ctx.fillRect(-r, -r, (L2 + r) * k2, r * 2); ctx.strokeStyle = k2 > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.strokeRect(-r, -r, L2 + r, r * 2); }
    else if (q.kind === "shadow") { ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.arc(0, 0, r * (.25 + .75 * k2), 0, TAU); ctx.fill(); ctx.fillStyle = k2 > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.strokeStyle = k2 > .85 ? D.hot : D.edge; ctx.lineWidth = lw * 1.3; ctx.stroke(); }
    else if (q.kind === "pull") { ctx.strokeStyle = D.edge; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); ctx.fillStyle = D.fill; ctx.fill(); ctx.strokeStyle = GLOW_A[8]; for (let i = 0; i < 3; i++) { const f = 1 - ((t * .9 + i / 3) % 1); ctx.beginPath(); ctx.arc(0, 0, Math.max(1, r * f), 0, TAU); ctx.stroke(); } }
    else { ctx.fillStyle = k2 > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.strokeStyle = k2 > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.stroke(); ctx.fillStyle = D.fill; ctx.beginPath(); ctx.arc(0, 0, Math.max(1, r * k2), 0, TAU); ctx.fill(); } // a boulder's spot or a seed's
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
  for (const q of Fx.bursts) { if (!q.on) continue; const k3 = q.total > 0 ? q.t / q.total : 1; ctx.save(); ctx.globalAlpha *= Math.max(0, 1 - k3); ctx.strokeStyle = q.kind === 4 ? A.thornTip : A.dust; ctx.lineWidth = lw * 2; ctx.beginPath(); ctx.arc(gx(q.x), gy(q.y), Math.max(1, q.r * s * (.4 + .6 * k3)), 0, TAU); ctx.stroke(); ctx.restore(); }
}
function drawBoulder(ctx, x, y, r, spin, lw) {
  ctx.fillStyle = A.boulder; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = A.boulderDark; ctx.lineWidth = lw; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x + Math.cos(spin) * r * .8, y + Math.sin(spin) * r * .8); ctx.lineTo(x - Math.cos(spin) * r * .5, y - Math.sin(spin) * r * .5); ctx.stroke();
  ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.beginPath(); ctx.arc(x - r * .3, y - r * .35, r * .3, 0, TAU); ctx.fill();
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
