// The Gnomon in the Standard View: a leaning black obelisk-blade of basalt, its lit face a warm grey and its far face near black, a seam
// of gold down its spine and the hour notches cut in it glowing faintly; a small fierce sun circling it (a white-gold core in rings of
// warm light, a thin corona), and a second, paler one at Two Suns; the twelve hour stones on their ring, squat standing stones with a
// lit notch, flaring before they fire, cracked and dark once broken. Its pose is the shared one (gnomon-rig.ts), so Close View agrees.
// On the ground (drawGnomonGround): the dial's ring of marks and its plinth, each sun's shadow (the long dark blade on the ground, the
// thing that matters), Noon's disc, Midnight's dark with its keyhole of light, the strike's line, the bite's closing ring, the bolts,
// the bursts, and her Umbra as five pips round her feet. In Close View's floor capture (opts.capture) the stones and the blade are the
// 3D ones, so only their footprints are painted. Drawing only; nothing here feeds back into the game. Colour strings are precomputed;
// no allocation per frame.
import { GNOMON, UMBRA, HOUR_STONE, isGnomon } from "./gnomon.ts";
import { createGnomonPose, gnomonPose, GNOMON_FORM } from "./gnomon-rig.ts";
import { gnomonPoseDefaults, midnightHole } from "./gnomon-moves.ts";

const TAU = Math.PI * 2, U = GNOMON, F = GNOMON_FORM;
// An original palette: basalt and soot for the blade, sun-gold and white for the captive sun, sandstone for the dial, a violet dusk for
// the shadow and Umbra.
export const GNOMON_ART = Object.freeze({
  lit: "#5b5560", mid: "#38333d", dark: "#16141b", edge: "#0a090d", seam: "#e9b852", notch: "#ffcf6a",
  sun: "#ffe9a8", sunHot: "#ffffff", corona: "#e07a1c", rim: "#9a3d0c", sun2: "#ffe7b0", stall: "#9aa0b4",
  stone: "#b49c78", stoneDark: "#7a6648", stoneTop: "#d8c39c", band: "#3b2f24", crack: "#2a2018", dial: "rgba(214,190,140,.45)", plinth: "#8f7b5c", plinthTop: "#b8a27c",
  shadow: "rgba(22,12,40,.5)", shadowEdge: "rgba(120,80,190,.55)", night: "rgba(8,4,22,.66)", hole: "rgba(255,236,170,.55)", holeEdge: "rgba(255,246,210,.9)",
  bolt: "#f6e2a4", boltGlow: "rgba(255,214,120,.45)", umbra: "#8a62d8", umbraOff: "rgba(40,30,60,.55)", hourStone: "#f2c46a",
});
export const GNOMON_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)", hot: "rgba(255,230,245,.85)" });
const A = GNOMON_ART, D = GNOMON_DANGER;
const ramp = (rgb) => Object.freeze(Array.from({ length: 11 }, (_, i) => `rgba(${rgb},${(i / 10).toFixed(2)})`));
const GLOW = ramp("255,168,64"), WHITE = ramp("255,250,232"), PALE = ramp("200,206,226"), NOTCH = ramp("255,207,106"), VIOLET = ramp("138,98,216");
const rp = (R, k) => R[Math.max(0, Math.min(10, Math.round(k * 10)))];
export const GNOMON_VIEW = Object.freeze({ lift: .55, portrait: .32, notches: 6 });
const ZK = GNOMON_VIEW.lift, POSE = createGnomonPose(), GPOSE = createGnomonPose(), SX = { x: 0, y: 0 };
let S_ = 1, OX = 0, OY = 0;
function scr(x, y, z) { SX.x = x * S_ + OX; SX.y = (y + .1 - z * ZK) * S_ + OY; return SX; }
const PORT = { kind: "gnomon", x: 0, y: 0, id: "portrait", ...gnomonPoseDefaults(), gnoLeanA: -2.3, gnoSunA: -.5 };
const PORTRAIT_SRC = (e) => { PORT.x = Number(e.x) || 0; PORT.y = Number(e.y) || 0; return PORT; };

// ---------------------------------------------------------------- a sun
function drawSun(ctx, S, s, t, stall, two, dim) {
  if (!(S.k > .02)) return; const P = scr(S.x, S.y, S.z), r = F.sunR * s * (two ? .8 : 1) * (.4 + .6 * S.k), fl = stall > 0 ? .5 + .5 * Math.abs(Math.sin(t * 22)) : 1, k = S.k * dim * fl;
  ctx.fillStyle = rp(GLOW, .16 * k); ctx.beginPath(); ctx.arc(P.x, P.y, r * 3.1, 0, TAU); ctx.fill();
  ctx.fillStyle = rp(GLOW, .3 * k); ctx.beginPath(); ctx.arc(P.x, P.y, r * 1.9, 0, TAU); ctx.fill();
  ctx.strokeStyle = stall > 0 ? A.stall : A.corona; ctx.lineWidth = Math.max(1, s * .03); ctx.globalAlpha *= Math.max(.05, k); // the corona's flares
  ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + t * (two ? -.8 : .8); ctx.moveTo(P.x + Math.cos(a) * r * 1.25, P.y + Math.sin(a) * r * 1.25); ctx.lineTo(P.x + Math.cos(a) * r * (1.7 + .25 * Math.sin(t * 5 + i)), P.y + Math.sin(a) * r * (1.7 + .25 * Math.sin(t * 5 + i))); } ctx.stroke();
  ctx.fillStyle = A.rim; ctx.beginPath(); ctx.arc(P.x, P.y, r * 1.18, 0, TAU); ctx.fill(); // a dark ember rim, so it reads on pale sand
  ctx.fillStyle = stall > 0 ? A.stall : two ? A.sun2 : A.sun; ctx.beginPath(); ctx.arc(P.x, P.y, r, 0, TAU); ctx.fill();
  ctx.fillStyle = A.sunHot; ctx.beginPath(); ctx.arc(P.x - r * .2, P.y - r * .2, r * .45, 0, TAU); ctx.fill(); ctx.globalAlpha /= Math.max(.05, k);
}
// ---------------------------------------------------------------- the blade
// A tapered quad along the axis foot -> mid -> top, its two faces (the lit and the shade) split down the spine.
function drawBlade(ctx, P, s, t, quiet) {
  const a = scr(P.x, P.y, 0), ax = a.x, ay = a.y, m = scr(P.midX, P.midY, P.midZ), mx = m.x, my = m.y, b = scr(P.topX, P.topY, P.topZ), bx = b.x, by = b.y;
  let dx = bx - ax, dy = by - ay; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L; const nx = -dy, ny = dx; // the screen's across
  const w0 = F.foot * s * .5, w1 = F.mid * s * .5, w2 = F.tip * s * .5, lw = Math.max(1, s * .025);
  // the shade face (right of the spine) then the lit face (left: the light is from the north-west)
  ctx.fillStyle = A.dark; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax + nx * w0, ay + ny * w0); ctx.lineTo(mx + nx * w1, my + ny * w1); ctx.lineTo(bx + nx * w2, by + ny * w2); ctx.lineTo(bx, by - lw); ctx.lineTo(mx, my); ctx.closePath(); ctx.fill();
  ctx.fillStyle = A.lit; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(ax - nx * w0, ay - ny * w0); ctx.lineTo(mx - nx * w1, my - ny * w1); ctx.lineTo(bx - nx * w2, by - ny * w2); ctx.lineTo(bx, by - lw); ctx.lineTo(mx, my); ctx.closePath(); ctx.fill();
  ctx.fillStyle = A.mid; ctx.beginPath(); ctx.moveTo(ax - nx * w0 * .35, ay - ny * w0 * .35); ctx.lineTo(mx - nx * w1 * .35, my - ny * w1 * .35); ctx.lineTo(bx, by); ctx.lineTo(mx, my); ctx.lineTo(ax, ay); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = A.edge; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(ax - nx * w0, ay - ny * w0); ctx.lineTo(mx - nx * w1, my - ny * w1); ctx.lineTo(bx - nx * w2, by - ny * w2); ctx.lineTo(bx, by - lw); ctx.lineTo(bx + nx * w2, by + ny * w2); ctx.lineTo(mx + nx * w1, my + ny * w1); ctx.lineTo(ax + nx * w0, ay + ny * w0); ctx.stroke();
  // the gold seam down its spine, and the hour notches cut across the lit face, glowing faintly (brighter as Umbra counts)
  ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(1, s * .035); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(mx, my); ctx.lineTo(bx, by); ctx.stroke();
  const glow = quiet ? .7 : .55 + .3 * Math.sin(t * 1.4);
  ctx.strokeStyle = rp(NOTCH, glow); ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath();
  for (let i = 1; i <= GNOMON_VIEW.notches; i++) { const f = i / (GNOMON_VIEW.notches + 1), px = ax + (bx - ax) * f, py = ay + (by - ay) * f, w = (w0 + (w2 - w0) * f) * .75; ctx.moveTo(px - nx * w * .15, py - ny * w * .15); ctx.lineTo(px - nx * w, py - ny * w); } ctx.stroke();
}
// an hour stone standing (its body and lit top, its notch; cracked and dark once broken), or its footprint only
function drawStone(ctx, q, s, t, quiet, foot) {
  const P = scr(q.x, q.y, 0), x = P.x, y = P.y, w = F.stoneW * s * .5, h = (q.broken ? F.stoneH * .45 : F.stoneH) * s * ZK;
  ctx.fillStyle = "rgba(20,14,10,.35)"; ctx.beginPath(); ctx.ellipse(x, y, w * 1.3, w * .55, 0, 0, TAU); ctx.fill(); if (foot) return;
  // a squat standing stone with a pointed cap: its shade face, its lit face, the cap, a dark band where the hour is cut
  ctx.fillStyle = A.stoneDark; ctx.fillRect(x - w, y - h, w * 2, h); ctx.fillStyle = A.stone; ctx.fillRect(x - w, y - h, w * 1.1, h);
  if (!q.broken) { ctx.fillStyle = A.stoneTop; ctx.beginPath(); ctx.moveTo(x - w, y - h); ctx.lineTo(x, y - h - w * 1.1); ctx.lineTo(x + w, y - h); ctx.closePath(); ctx.fill(); ctx.fillStyle = A.stoneDark; ctx.beginPath(); ctx.moveTo(x + w * .1, y - h); ctx.lineTo(x, y - h - w * 1.1); ctx.lineTo(x + w, y - h); ctx.closePath(); ctx.fill(); }
  else { ctx.fillStyle = A.stoneTop; ctx.beginPath(); ctx.ellipse(x, y - h, w, w * .45, 0, 0, TAU); ctx.fill(); }
  ctx.fillStyle = A.band; ctx.fillRect(x - w, y - h * .82, w * 2, h * .46);
  if (q.broken) { ctx.strokeStyle = A.crack; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(x - w * .6, y - h); ctx.lineTo(x - w * .1, y - h * .4); ctx.lineTo(x + w * .3, y - h * .75); ctx.stroke(); return; }
  const k = q.flare ? (quiet ? 1 : .7 + .3 * Math.sin(t * 18)) : .45;
  if (q.flare) { ctx.fillStyle = rp(GLOW, .35); ctx.beginPath(); ctx.arc(x, y - h * .6, w * 2.2, 0, TAU); ctx.fill(); }
  ctx.fillStyle = rp(NOTCH, k); ctx.fillRect(x - w * .5, y - h * .74, w * .22, h * .3); ctx.fillRect(x - w * .1, y - h * .74, w * .22, h * .3); ctx.fillRect(x + w * .3, y - h * .74, w * .22, h * .3); // its hour, three lit strokes
}

// ---------------------------------------------------------------- the body
export function drawGnomon(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isGnomon(e)) return false;
  const quiet = !!(pres?.reduceMotion || pres?.safeMode), t = quiet ? 0 : now / 1000, portrait = !Number.isFinite(e.gnoSunA) || !Number.isFinite(e.gnoLeanA), src = portrait ? PORTRAIT_SRC(e) : e;
  const alpha = (e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1) * (1 - .5 * Math.max(0, Math.min(1, Number(e.gnoOver) || 0))); if (!(alpha > .01)) return false;
  S_ = portrait ? s * GNOMON_VIEW.portrait : s; OX = ox + (portrait ? (Number(e.x) + .5) * s * (1 - GNOMON_VIEW.portrait) : 0); OY = oy + (portrait ? (Number(e.y) + .5) * s * (1 - GNOMON_VIEW.portrait) : 0);
  gnomonPose(src, t, POSE); const sc = S_;
  ctx.save(); ctx.globalAlpha *= alpha;
  const dim = 1 - .7 * POSE.hide, dark = POSE.dark;
  // the suns behind the blade (north of its foot) first, the rest after it
  for (let i = 0; i < 2; i++) if (POSE.sun[i].y < POSE.y) drawSun(ctx, POSE.sun[i], sc, t, POSE.stall, i === 1, dim);
  if (portrait) { const ring = 2.4; for (let i = 0; i < 12; i++) { const a = -Math.PI / 2 + i * TAU / 12; drawStone(ctx, { x: POSE.x + Math.cos(a) * ring, y: POSE.y + Math.sin(a) * ring * .8, broken: false, flare: 0 }, sc * .7, t, quiet, false); } }
  drawBlade(ctx, POSE, sc, t, quiet);
  if (dark > .05) { ctx.globalAlpha *= .4 * dark; ctx.fillStyle = A.dark; const b = scr(POSE.midX, POSE.midY, POSE.midZ); ctx.beginPath(); ctx.ellipse(b.x, b.y, sc * 1.4, sc * 3.2, 0, 0, TAU); ctx.fill(); ctx.globalAlpha /= .4 * dark; }
  for (let i = 0; i < 2; i++) if (POSE.sun[i].y >= POSE.y) drawSun(ctx, POSE.sun[i], sc, t, POSE.stall, i === 1, dim);
  ctx.restore(); return true;
}

// ---------------------------------------------------------------- the ground
// `opts`: quiet (reduced motion), capture (Close View's floor: footprints only), player (her place, for the Umbra pips), size (the section's width).
export function drawGnomonGround(ctx, e, s, now, opts = {}) {
  if (!isGnomon(e) || !Number.isFinite(e.gnoSunA)) return; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, lw = Math.max(1, s * .03), Fx = e.gnoFx, gx = (x) => (x + .5) * s, gy = (y) => (y + .6) * s;
  S_ = s; OX = 0; OY = 0; gnomonPose(e, t, GPOSE, Number(opts.size) || Number(e.gnoSize) || U.dial.size); const P = GPOSE, cx = gx(e.x), cy = gy(e.y), fade = e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1;
  ctx.save(); ctx.globalAlpha *= fade;
  // the dial: its plinth and its ring of marks
  ctx.fillStyle = A.plinth; ctx.beginPath(); ctx.ellipse(cx, cy, F.plinth * s * .5, F.plinth * s * .5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = A.plinthTop; ctx.beginPath(); ctx.ellipse(cx, cy - s * .06, F.plinth * s * .44, F.plinth * s * .44, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = A.dial; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(cx, cy, U.dial.ring * s * .82, 0, TAU); ctx.stroke(); ctx.beginPath();
  for (let i = 0; i < 48; i++) { const a = i * TAU / 48, r0 = U.dial.ring * s * (i % 4 ? .78 : .7), r1 = U.dial.ring * s * .86; ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0); ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1); } ctx.stroke();
  // the sun's orbit, a faint track
  ctx.strokeStyle = rp(GLOW, .18); ctx.setLineDash([s * .2, s * .3]); ctx.beginPath(); ctx.arc(cx, cy, U.sun.orbit * s, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  const run = e.gnoRun, mv = run?.move, ph = run?.phase;
  // Midnight's dark (and its keyhole of light)
  if (P.dark > .02) { const k = P.dark * (opts.capture ? 1.3 : 1); ctx.fillStyle = A.night; ctx.globalAlpha *= k; ctx.beginPath(); ctx.arc(cx, cy, U.midnight.radius * s, 0, TAU); ctx.fill(); ctx.globalAlpha /= k; } // Close View's floor shades what it captures: a little more there
  // its shadows: the long dark blade from the foot, away from each sun (Noon: a disc at its foot)
  if (!e.dead) for (let i = 0; i < 2; i++) { const k = (i ? P.two : 1) * (1 - P.noon) * (1 - P.hide); if (k < .03) continue; const a = (i ? P.sun2A : P.sunA) + Math.PI, dx = Math.cos(a), dy = Math.sin(a), Sh = U.shadow;
    const x0 = cx, y0 = cy, x1 = cx + dx * Sh.length * s, y1 = cy + dy * Sh.length * s;
    ctx.globalAlpha *= k; ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.moveTo(x0 - dy * Sh.half0 * s, y0 + dx * Sh.half0 * s); ctx.lineTo(x1 - dy * Sh.half1 * s, y1 + dx * Sh.half1 * s); ctx.lineTo(x1 + dx * Sh.half1 * s * .8, y1 + dy * Sh.half1 * s * .8); ctx.lineTo(x1 + dy * Sh.half1 * s, y1 - dx * Sh.half1 * s); ctx.lineTo(x0 + dy * Sh.half0 * s, y0 - dx * Sh.half0 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = A.shadowEdge; ctx.lineWidth = lw * .7; ctx.stroke(); ctx.globalAlpha /= k; }
  if (mv === "gnoNoon" && ph === "windup") { ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.arc(cx, cy, U.noon.radius * s * (.4 + .6 * P.noon), 0, TAU); ctx.fill(); }
  if (Fx) {
    for (const q of Fx.marks) { if (!q.on) continue; const k = q.total > 0 ? 1 - q.warn / q.total : 1, x = gx(q.x), y = gy(q.y);
      if (q.kind === "bite") { const r = q.r * s * (1 + 1.2 * (1 - k)); ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(x, y, q.r * s, 0, TAU); ctx.fill(); ctx.strokeStyle = rp(VIOLET, .9); ctx.lineWidth = lw * 2; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, q.r * s, 0, TAU); ctx.stroke(); }
      else if (q.kind === "disc") { ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(x, y, q.r * s, 0, TAU); ctx.fill(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, q.r * s * k, 0, TAU); ctx.stroke(); }
      else if (q.kind === "line") { const S = U.strike; ctx.save(); ctx.translate(x, y); ctx.rotate(q.a); ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.fillRect(-.6 * s, -S.half * s, (q.r + .6) * s, S.half * 2 * s); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.strokeRect(-.6 * s, -S.half * s, (q.r + .6) * s, S.half * 2 * s); ctx.fillStyle = D.fill; ctx.fillRect(-.6 * s, -S.half * s, (q.r + .6) * s * k, S.half * 2 * s); ctx.restore(); }
      else if (q.kind === "hole") { const live = mv === "gnoMidnight" && ph === "active", r = q.r * s; ctx.fillStyle = opts.capture ? A.holeEdge : A.hole; ctx.globalAlpha *= live ? 1 : .5 + .5 * k; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.strokeStyle = A.holeEdge; ctx.lineWidth = lw * (opts.capture ? 3 : 1.5); ctx.stroke(); ctx.globalAlpha /= live ? 1 : .5 + .5 * k; } }
    for (const b of Fx.bolts) { if (!b.on) continue; const x = gx(b.x), y = gy(b.y), m = Math.hypot(b.vx, b.vy) || 1; ctx.strokeStyle = A.boltGlow; ctx.lineWidth = s * .22; ctx.beginPath(); ctx.moveTo(x - b.vx / m * s * .7, y - b.vy / m * s * .7); ctx.lineTo(x, y); ctx.stroke(); ctx.fillStyle = A.bolt; ctx.beginPath(); ctx.moveTo(x, y - s * .16); ctx.lineTo(x + s * .1, y); ctx.lineTo(x, y + s * .16); ctx.lineTo(x - s * .1, y); ctx.closePath(); ctx.fill(); }
    for (const q of Fx.bursts) { if (!q.on) continue; const k = q.total > 0 ? q.t / q.total : 1, x = gx(q.x), y = gy(q.y), r = q.r * s * (.4 + .6 * k);
      if (q.kind === 5) { ctx.save(); ctx.translate(gx(e.x), gy(e.y)); ctx.rotate(q.a); ctx.fillStyle = rp(PALE, .55 * (1 - k)); ctx.fillRect(0, -s * (1 + k), U.strike.length * s, s * 2 * (1 + k)); ctx.restore(); continue; }
      ctx.strokeStyle = q.kind === 1 ? rp(VIOLET, 1 - k) : q.kind === 2 ? rp(WHITE, 1 - k) : rp(GLOW, 1 - k); ctx.lineWidth = lw * 1.5; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); }
  }
  // the hour stones (standing; in Close View's floor, footprints only)
  if (!e.retreating && !e.fleeTo) for (const q of P.stones) drawStone(ctx, q, s, t, quiet, !!opts.capture);
  // her Umbra: five pips round her feet, filled as it counts
  const pl = opts.player, n = Number(e.gnoUmbra) || 0;
  if (pl && n > .05 && !e.dead) { const x = (pl.x + .5) * s, y = (pl.y + .95) * s; for (let i = 0; i < UMBRA.max; i++) { const a = Math.PI * (.15 + .7 * i / (UMBRA.max - 1)), px = x + Math.cos(a) * s * .55, py = y + Math.sin(a) * s * .22, f = Math.max(0, Math.min(1, n - i));
    ctx.fillStyle = A.umbraOff; ctx.beginPath(); ctx.arc(px, py, s * .09, 0, TAU); ctx.fill(); if (f > 0) { ctx.fillStyle = rp(VIOLET, .35 + .65 * f); ctx.beginPath(); ctx.arc(px, py, s * .09 * (.5 + .5 * f), 0, TAU); ctx.fill(); } } }
  ctx.restore();
}
// Hour Stone, its Echo: the stone under her, glowing while it lasts (its reach marked).
export function drawHourStone(ctx, S, s, now, quiet = false) {
  if (!S?.on) return; const k = Math.max(0, 1 - S.t / HOUR_STONE.last), x = (S.x + .5) * s, y = (S.y + .6) * s, pulse = quiet ? 1 : .8 + .2 * Math.sin(now / 160);
  // its reach: a dark rim and a bright dashed ring over it (it reads on pale sand), the ground inside lit warm, twelve hour ticks
  ctx.save(); ctx.fillStyle = rp(GLOW, .42 * k); ctx.beginPath(); ctx.arc(x, y, HOUR_STONE.near * s, 0, TAU); ctx.fill();
  ctx.strokeStyle = A.band; ctx.globalAlpha *= k; ctx.lineWidth = Math.max(2, s * .14); ctx.stroke(); ctx.globalAlpha /= k;
  ctx.strokeStyle = rp(WHITE, k * pulse); ctx.lineWidth = Math.max(1, s * .07); ctx.setLineDash([s * .18, s * .14]); ctx.beginPath(); ctx.arc(x, y, HOUR_STONE.near * s, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.strokeStyle = rp(NOTCH, k); ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = i * TAU / 12, r0 = HOUR_STONE.near * s * .78, r1 = HOUR_STONE.near * s * .92; ctx.moveTo(x + Math.cos(a) * r0, y + Math.sin(a) * r0); ctx.lineTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1); } ctx.stroke();
  const w = s * .26, h = s * .55 * Math.min(1, S.t * 5); ctx.fillStyle = A.stone; ctx.fillRect(x - w, y - h, w * 2, h); ctx.fillStyle = A.stoneTop; ctx.beginPath(); ctx.ellipse(x, y - h, w, w * .45, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = rp(NOTCH, k * pulse); ctx.fillRect(x - w * .2, y - h * .8, w * .4, h * .45); ctx.restore();
}
export const gnomonHole = midnightHole;
