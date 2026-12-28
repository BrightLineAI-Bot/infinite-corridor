// The Sidelong in the Standard View: a thin tall body of wet grey bark folded over like a wading bird asleep, one long stalk of a leg, a
// hunched back and an eyeless head hanging from it, four long arms of six jointed segments each hanging folded at its sides or reaching
// out along the ground. Unseen it is drawn faint and wavering (`unseenAlpha`: at the edge of your sight); caught in her sight it is drawn
// whole, a pale rim showing how long it has been held there. Both Edges' false image is the same shape, thinner, shimmering.
// On the ground (drawSidelongGround): each reach's lane (chevrons running in along it), the grasp's band across her, the shriek's ring,
// the false image's burst and Footfall Mimic's ripples. Over the view (drawSidelongView, both views): an arrow at the screen's edge for
// every reach and grasp coming in (always on screen, at least `minAlpha` strong: on a portrait phone the arm's root is off the screen),
// Lights Out's closing dark, and Corner of the Eye's markers for foes behind her. Drawing only; nothing here feeds back into the game.
// Colour strings are precomputed; Lights Out's gradient is kept while the view's size and strength step are unchanged; nothing allocated
// per frame otherwise.
import { SIDELONG, SIDELONG_VIEW, CORNER_EYE, CORNER_EYE_ECHO_ID, isSidelong } from "./sidelong.ts";
import { hasEcho } from "./echoes.ts";

const TAU = Math.PI * 2, U = SIDELONG, V = SIDELONG_VIEW;
// An original palette: wet bark greys and lichen for the body, a cold bone-white rim when caught, a dusk violet for its false image.
export const SIDELONG_ART = Object.freeze({
  bark: "#5d6260", barkDark: "#2c302f", barkLit: "#868c88", lichen: "#7d8a63", joint: "#a7ad9f", head: "#3b3f3e", rim: "#e9f0ff", fake: "#9a8cc8",
});
export const SIDELONG_DANGER = Object.freeze({ fill: "rgba(255,80,150,.16)", fillStrong: "rgba(255,80,150,.34)", edge: "rgba(255,120,180,.8)", arrow: "#ff5aa0", arrowEdge: "#1a0610" });
const A = SIDELONG_ART, D = SIDELONG_DANGER;
const ramp = (rgb) => Object.freeze(Array.from({ length: 11 }, (_, i) => `rgba(${rgb},${(i / 10).toFixed(2)})`));
const PINK = ramp("255,90,160"), WHITE = ramp("236,242,255"), DUSK = ramp("150,135,205"), MUD = ramp("40,46,40"), EYE = ramp("216,228,255");
const rp = (R, k) => R[Math.max(0, Math.min(10, Math.round(k * 10)))];
const ZK = V.lift, SX = { x: 0, y: 0 };
let S_ = 1, OX = 0, OY = 0;
function scr(x, y, z) { SX.x = (x + .5) * S_ + OX; SX.y = (y + .5 - z * ZK) * S_ + OY; return SX; }
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;

// ---------------------------------------------------------------- an arm: six jointed segments
// From (x0, y0, z0) to (x1, y1, z1) (tiles), sagging `sag` tiles at its middle, `wave` a small travelling ripple.
function drawChain(ctx, x0, y0, z0, x1, y1, z1, s, sag, wave, t, color) {
  const n = U.reach.segs, w0 = V.armWidth * s; let px = 0, py = 0;
  for (let i = 0; i <= n; i++) { const k = i / n, b = Math.sin(k * Math.PI), z = z0 + (z1 - z0) * k + sag * b + wave * Math.sin(t * 6 - k * 7) * b, P = scr(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, z), cx = P.x, cy = P.y;
    if (i > 0) { ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.5, w0 * (1.15 - .7 * k)); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(cx, cy); ctx.stroke(); }
    if (i > 0 && i < n) { ctx.fillStyle = A.joint; ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.2, w0 * (.75 - .35 * k)), 0, TAU); ctx.fill(); }
    px = cx; py = cy; }
  ctx.fillStyle = A.barkDark; ctx.beginPath(); ctx.arc(px, py, Math.max(1.5, w0 * .8), 0, TAU); ctx.fill(); // a long hand, closed
}
// ---------------------------------------------------------------- the body: stalk, folded back, hanging head
// At (x, y) (tiles), `fold` 0 folded .. 1 straightened (reeling, it straightens), `lie` 0 standing .. 1 fallen.
const SH = { x: 0, y: 0, z: 0 };
function drawBody(ctx, x, y, s, t, face, fold, lie, rim, fake) {
  const H = V.height * (1 - lie * .85), stalk = H * .62, bx = x + face * lie * 1.6, top = scr(x, y, stalk), tx = top.x, ty = top.y, foot = scr(x, y, 0), fx = foot.x, fy = foot.y;
  // the shadow
  ctx.fillStyle = rp(MUD, .35); ctx.beginPath(); ctx.ellipse(fx, fy, s * .45, s * .16, 0, 0, TAU); ctx.fill();
  ctx.lineCap = "round";
  // the stalk of a leg, thin, with one knee
  const knee = scr(x - face * .12, y, stalk * .48), kx = knee.x, ky = knee.y;
  ctx.strokeStyle = A.barkDark; ctx.lineWidth = Math.max(2, s * .11); ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(kx, ky); ctx.lineTo(tx, ty); ctx.stroke();
  ctx.strokeStyle = A.bark; ctx.lineWidth = Math.max(1.5, s * .07); ctx.beginPath(); ctx.moveTo(fx, fy); ctx.lineTo(kx, ky); ctx.lineTo(tx, ty); ctx.stroke();
  // the folded back: up and over, then down to the hanging head
  const bend = .4 + .6 * fold, back = scr(bx + face * .55, y, stalk + H * .3 * bend + .25), hx = back.x, hy = back.y, headP = scr(bx + face * (1.05 + .25 * fold), y, stalk + H * .38 * (1 - fold) * .2 + .2 + H * .22 * fold), qx = headP.x, qy = headP.y;
  ctx.strokeStyle = A.barkDark; ctx.lineWidth = Math.max(3, s * .26); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(hx, hy, qx, qy); ctx.stroke();
  ctx.strokeStyle = A.bark; ctx.lineWidth = Math.max(2, s * .17); ctx.beginPath(); ctx.moveTo(tx, ty); ctx.quadraticCurveTo(hx, hy, qx, qy); ctx.stroke();
  ctx.strokeStyle = A.lichen; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.moveTo(tx - s * .03, ty - s * .05); ctx.quadraticCurveTo(hx, hy - s * .07, qx, qy - s * .05); ctx.stroke();
  // the head: long, smooth, no eyes; a lit crown
  ctx.fillStyle = A.head; ctx.beginPath(); ctx.ellipse(qx + face * s * .1, qy + s * .14, s * .2, s * .3, face * .5, 0, TAU); ctx.fill();
  ctx.fillStyle = fake ? A.fake : A.barkLit; ctx.beginPath(); ctx.ellipse(qx + face * s * .05, qy + s * .02, s * .1, s * .14, face * .5, 0, TAU); ctx.fill(); // the false image's crown has a faint dusk to it
  if (rim > 0) { ctx.strokeStyle = rp(WHITE, .3 + .6 * rim); ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.ellipse(qx + face * s * .1, qy + s * .14, s * .26, s * .36, face * .5, 0, TAU); ctx.stroke(); }
  // the shoulder the arms hang from (tiles)
  SH.x = bx + face * .5; SH.y = y; SH.z = stalk + H * .22; ctx.lineCap = "butt";
}
// A folded arm: shoulder, elbow, hand (tiles), three segments each side of the elbow, a joint at each bend.
function drawFold(ctx, x0, y0, z0, x1, y1, z1, x2, y2, z2, s, color) {
  const w0 = V.armWidth * s * .8; let px = 0, py = 0;
  for (let i = 0; i <= 6; i++) { const a = i <= 3, k = a ? i / 3 : (i - 3) / 3, P = a ? scr(x0 + (x1 - x0) * k, y0 + (y1 - y0) * k, z0 + (z1 - z0) * k) : scr(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, z1 + (z2 - z1) * k), cx = P.x, cy = P.y;
    if (i > 0) { ctx.strokeStyle = color; ctx.lineWidth = Math.max(1.2, w0 * (1 - .4 * i / 6)); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(cx, cy); ctx.stroke(); }
    if (i === 3) { ctx.fillStyle = A.joint; ctx.beginPath(); ctx.arc(cx, cy, Math.max(1.2, w0 * .7), 0, TAU); ctx.fill(); }
    px = cx; py = cy; }
}
// One image: its body and its arms (`img` 0 the real one, 1 the false one).
function drawImage(ctx, e, x, y, s, t, img, quiet) {
  const face = (Number(e.facingX) || 1) >= 0 ? 1 : -1, dead = !!e.dead, fold = clamp01((Number(e.sdlStag) || 0) / U.caught.stagger + (Number(e.sdlShriek) || 0)), rim = img ? 0 : Number(e.sdlCaught) || 0;
  drawBody(ctx, x, y, s, t, face, fold, dead ? 1 : 0, (img ? e.sdlFakeSeen : e.sdlSeen) ? Math.max(.35, rim) : 0, !!img);
  const sx = SH.x, sy = SH.y, sz = SH.z, wave = quiet ? 0 : .08, col = A.bark;
  let out = 0; const L = e.sdlArms;
  if (Array.isArray(L)) for (const a of L) { if (!a.on || a.img !== img || !(a.k > .02)) continue; out++;
    if (a.mode === 2) drawChain(ctx, sx, sy, sz, a.x + (a.tx - a.x) * a.k, a.y + (a.ty - a.y) * a.k, .3, s, .9 * a.k, wave, t, col);
    else { const len = a.len * a.k; drawChain(ctx, sx, sy, sz, a.x + Math.cos(a.a) * len, a.y + Math.sin(a.a) * len, .15, s, .6 * a.k, wave, t, col); } }
  // the arms not out hang folded at its sides: up to an elbow over its shoulder, then down to a long hand by its foot
  for (let i = out; i < 4; i++) { const side = i % 2 ? -1 : 1, row = i >> 1, sw = quiet ? 0 : .05 * Math.sin(t * 1.3 + i);
    drawFold(ctx, sx, sy, sz, sx + side * (.35 + .25 * row), sy - .05, sz + .45 - .25 * row, x + side * (.3 + .2 * row) + sw, y + .2, .15 + .1 * row, s, col); }
}
export function drawSidelong(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isSidelong(e)) return false;
  const quiet = !!(pres?.reduceMotion || pres?.safeMode), t = quiet ? 0 : now / 1000, fade = Number.isFinite(e.sdlFade) ? clamp01(e.sdlFade) : 1, portrait = !Number.isFinite(e.sdlFade);
  S_ = s; OX = ox; OY = oy; ctx.save();
  // unseen: faint and wavering at the edge of sight; caught (or a portrait, or fallen): whole
  const seenK = portrait || e.dead || e.sdlSeen ? 1 : V.unseenAlpha * (quiet ? 1 : .85 + .15 * Math.sin(t * 3.1));
  if (e.sdlFake > .02 && !e.dead) { ctx.globalAlpha *= clamp01(e.sdlFake) * fade * (e.sdlFakeSeen ? 1 : V.unseenAlpha) * (quiet ? 1 : .85 + .15 * Math.sin(t * 7)); /* the false image looks like the real one (a faint shimmer gives it away) */ drawImage(ctx, e, Number(e.sdlFakeX) || e.x, Number(e.sdlFakeY) || e.y, s, t, 1, quiet); ctx.globalAlpha = 1; }
  if (fade > .01) { ctx.globalAlpha *= fade * seenK; drawImage(ctx, e, e.x, e.y, s, t, 0, quiet); }
  ctx.restore(); return true;
}

// ---------------------------------------------------------------- the ground
function lane(ctx, q, s, t, quiet) {
  const k = q.total > 0 ? 1 - q.warn / q.total : 1, ca = Math.cos(q.a), sa = Math.sin(q.a), nx = -sa * q.r2 * s, ny = ca * q.r2 * s, a = scr(q.x, q.y, 0), ax = a.x, ay = a.y, b = scr(q.x + ca * q.r, q.y + sa * q.r, 0), bx = b.x, by = b.y;
  ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.moveTo(ax + nx, ay + ny); ctx.lineTo(bx + nx, by + ny); ctx.lineTo(bx - nx, by - ny); ctx.lineTo(ax - nx, ay - ny); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1, s * .04); ctx.stroke();
  // chevrons running in along it, toward its end (the direction the arm comes)
  ctx.strokeStyle = rp(PINK, .5 + .4 * k); ctx.lineWidth = Math.max(1.5, s * .06); const run = quiet ? 0 : (t * 2.2) % 1;
  for (let i = 0; i < 6; i++) { const u = ((i + run) / 6) * q.r, cx = q.x + ca * u, cy = q.y + sa * u, P = scr(cx, cy, 0), px = P.x, py = P.y, w = q.r2 * .7 * s, back = .3 * s;
    ctx.beginPath(); ctx.moveTo(px - ca * back + nx * .7, py - sa * back + ny * .7); ctx.lineTo(px, py); ctx.lineTo(px - ca * back - nx * .7, py - sa * back - ny * .7); ctx.stroke(); }
}
function band(ctx, q, s, t) {
  const k = q.total > 0 ? 1 - q.warn / q.total : 1, ux = Math.cos(q.a), uy = Math.sin(q.a), nx = -uy, ny = ux, c = scr(q.x, q.y, 0), cx = c.x, cy = c.y;
  const ax = nx * q.r * s, ay = ny * q.r * s, dx = ux * q.r2 * s, dy = uy * q.r2 * s;
  ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.moveTo(cx + ax + dx, cy + ay + dy); ctx.lineTo(cx - ax + dx, cy - ay + dy); ctx.lineTo(cx - ax - dx, cy - ay - dy); ctx.lineTo(cx + ax - dx, cy + ay - dy); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1, s * .04); ctx.stroke();
  // the closing hands at either end, drawn in by the wind-up
  ctx.fillStyle = rp(PINK, .5 + .4 * k); for (let sd = -1; sd <= 1; sd += 2) { const o = (1 - .3 * k) * sd; ctx.beginPath(); ctx.arc(cx + ax * o, cy + ay * o, Math.max(2, s * .16), 0, TAU); ctx.fill(); }
}
export function drawSidelongGround(ctx, e, s, now, opts = {}) {
  if (!isSidelong(e) || !e.sdlFx) return false; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, Fx = e.sdlFx; S_ = s; OX = 0; OY = 0; ctx.save();
  for (const q of Fx.marks) { if (!q.on) continue; if (q.kind === "lane") lane(ctx, q, s, t, quiet); else if (q.kind === "band") band(ctx, q, s, t); }
  for (const q of Fx.bursts) { if (!q.on) continue; const k = clamp01(q.t / (q.total || 1)), P = scr(q.x, q.y, 0);
    if (q.kind === 1) { ctx.strokeStyle = rp(WHITE, .85 * (1 - k * .6)); ctx.lineWidth = Math.max(2, s * .1); ctx.beginPath(); ctx.ellipse(P.x, P.y, q.r * s * Math.min(1, k * 1.4), q.r * s * .6 * Math.min(1, k * 1.4), 0, 0, TAU); ctx.stroke(); }
    else { ctx.fillStyle = rp(DUSK, .7 * (1 - k)); for (let i = 0; i < 7; i++) { const a = i * TAU / 7, rr = q.r * s * (.3 + k); ctx.beginPath(); ctx.arc(P.x + Math.cos(a) * rr, P.y + Math.sin(a) * rr * .6 - k * s * .6, Math.max(1.5, s * .08 * (1 - k)), 0, TAU); ctx.fill(); } } }
  for (const q of Fx.steps) { if (!q.on || q.t < 0) continue; const k = clamp01(q.t / U.mimic.life), P = scr(q.x, q.y, 0); ctx.strokeStyle = rp(MUD, .8 * (1 - k)); ctx.lineWidth = Math.max(1, s * .05);
    ctx.beginPath(); ctx.ellipse(P.x, P.y, s * (.2 + .5 * k), s * (.08 + .2 * k), 0, 0, TAU); ctx.stroke(); }
  ctx.restore(); return true;
}

// ---------------------------------------------------------------- over the view: the edge arrows, Lights Out, Corner of the Eye
// The screen direction of world direction (dx, dy): the Standard View draws the world as it is; Close View's camera looks along `yaw`
// (screen up), so a world angle th shows at (sin(th - yaw), -cos(th - yaw)).
const DIR = { x: 0, y: 0 }, EDGE = { x: 0, y: 0 };
function screenDir(dx, dy, yaw) { if (!Number.isFinite(yaw)) { const m = Math.hypot(dx, dy) || 1; DIR.x = dx / m; DIR.y = dy / m; return DIR; } const r = Math.atan2(dy, dx) - yaw; DIR.x = Math.sin(r); DIR.y = -Math.cos(r); return DIR; }
// Where a ray from the view's centre along (ux, uy) meets the rectangle `inset` inside its edges.
// The rectangle keeps clear of the HUD bands (SIDELONG_VIEW.hud: the shares of the height the top bar and the bottom buttons cover, a
// portrait phone's and a wider screen's), so an arrow is never under a button.
function edgePoint(w, h, ux, uy, inset) {
  const H = h > w ? V.hud.portrait : V.hud.wide, top = h * H[0] + inset, bot = h - h * H[1] - inset, cy = (top + bot) / 2;
  const tx = Math.abs(ux) > 1e-6 ? (w / 2 - inset) / Math.abs(ux) : 1e9, /* from the band's centre */ ty = uy > 1e-6 ? (bot - cy) / uy : uy < -1e-6 ? (cy - top) / -uy : 1e9, t = Math.max(0, Math.min(tx, ty));
  EDGE.x = w / 2 + ux * t; EDGE.y = cy + uy * t; return EDGE; }
// An arrow at the edge, pointing in (toward the centre), `len` pixels.
function edgeArrow(ctx, w, h, ux, uy, len, fill, alpha) {
  const P = edgePoint(w, h, ux, uy, V.inset + len * .5), px = P.x, py = P.y, ix = -ux, iy = -uy, nx = -iy, ny = ix, tipX = px + ix * len * .5, tipY = py + iy * len * .5, bx = px - ix * len * .5, by = py - iy * len * .5;
  ctx.globalAlpha = alpha; ctx.fillStyle = fill; ctx.strokeStyle = D.arrowEdge; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(bx + nx * len * .45, by + ny * len * .45); ctx.lineTo(bx + ix * len * .2, by + iy * len * .2); ctx.lineTo(bx - nx * len * .45, by - ny * len * .45); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.globalAlpha = 1;
}
const VIG = { w: 0, h: 0, step: -1, g: null };
function vignette(ctx, w, h, k) {
  const step = Math.round(k * 20); if (step <= 0) return;
  if (!VIG.g || VIG.w !== w || VIG.h !== h || VIG.step !== step || !ctx.createRadialGradient) { const kk = step / 20, R = Math.hypot(w, h) / 2, clear = R * (1 - (1 - U.lightsOut.vignette) * kk), g = ctx.createRadialGradient?.(w / 2, h / 2, clear * .45, w / 2, h / 2, clear);
    if (!g) return; g.addColorStop(0, "rgba(2,3,8,0)"); g.addColorStop(1, `rgba(2,3,8,${(.93 * kk).toFixed(3)})`); VIG.g = g; VIG.w = w; VIG.h = h; VIG.step = step; }
  ctx.fillStyle = VIG.g; ctx.fillRect(0, 0, w, h);
}
// `yaw`: Close View's camera yaw, NaN in the Standard View. `g`: the game (its player, enemies, save and presentation).
export function drawSidelongView(ctx, g, w, h, now, yaw = NaN) {
  const p = g?.player; if (!p || !Array.isArray(g.enemies)) return false; const quiet = !!(g.presentation?.reduceMotion || g.presentation?.safeMode), t = quiet ? 0 : now / 1000;
  let drew = false; ctx.save();
  for (const e of g.enemies) { if (!isSidelong(e) || e.dead) continue;
    if (e.sdlDark > .02) { vignette(ctx, w, h, clamp01(e.sdlDark)); drew = true; }
    const Fx = e.sdlFx; if (!Fx) continue;
    for (const q of Fx.marks) { if (!q.on) continue; const k = q.total > 0 ? 1 - q.warn / q.total : 1, pulse = quiet ? 1 : .8 + .2 * Math.sin(t * 14);
      const a = Math.max(V.minAlpha, .7 + .3 * k) * pulse, len = V.arrow * (1 + .25 * k);
      if (q.kind === "lane") { const d = screenDir(q.x - p.x, q.y - p.y, yaw); edgeArrow(ctx, w, h, d.x, d.y, len, D.arrow, a); drew = true; }
      else if (q.kind === "band") { const ux = Math.cos(q.a), uy = Math.sin(q.a); for (let sd = -1; sd <= 1; sd += 2) { const d = screenDir(-uy * sd, ux * sd, yaw); edgeArrow(ctx, w, h, d.x, d.y, len, D.arrow, a); } drew = true; } } }
  // Corner of the Eye: foes behind her, marked at the edge
  if (hasEcho(g.save, CORNER_EYE_ECHO_ID)) { const L = g.save?.lastAim, lx = Number(L?.x) || 0, ly = Number(L?.y) || 1, lm = Math.hypot(lx, ly) || 1; let n = 0;
    for (const e of g.enemies) { if (n >= CORNER_EYE.markers) break; if (e.dead || e.ambient || e.passiveBehavior || e.friendly || e.hidden || e.astralAllyOf || !(e.hp > 0)) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy); if (d > CORNER_EYE.reach || d < .5 || (dx * lx + dy * ly) / (d * lm) > CORNER_EYE.behind) continue;
      const u = screenDir(dx, dy, yaw), P = edgePoint(w, h, u.x, u.y, V.inset * .5 + V.marker), r = V.marker * (1 - .4 * d / CORNER_EYE.reach);
      ctx.fillStyle = rp(EYE, .75); ctx.strokeStyle = "#0b0f1a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(P.x + u.x * r, P.y + u.y * r); ctx.lineTo(P.x - u.y * r * .6, P.y + u.x * r * .6); ctx.lineTo(P.x + u.y * r * .6, P.y - u.x * r * .6); ctx.closePath(); ctx.fill(); ctx.stroke(); n++; drew = true; } }
  ctx.restore(); return drew;
}
