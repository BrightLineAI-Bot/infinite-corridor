// The Sidelong in the Standard View (reworked 2026-12-28): a thin tall body of wet bark folded over like a wading bird asleep, one long
// wading leg and one tucked up, a hunched back ridged with pale bone plates and hung with moss, a long eyeless head, and six arms of five
// jointed segments with long three-fingered hands: folded like a mantis's at its sides, or reaching in (from its body, from her side,
// closing round her). Every joint comes from the pose both views share (sidelong-rig.ts). Unseen it is drawn faint and wavering
// (`unseenAlpha`: at the edge of your sight); caught in her sight, stooping or lying open it is drawn whole, its plates lit (lying open, a
// pale ring breathes round it on the ground). Both Edges' false image is the same shape in a dusk tint, shimmering.
// On the ground (drawSidelongGround): each reach's lane (chevrons running in along it), the grasp's band across her, the Stoop's circle,
// the shriek's ring, the bursts (the false image's, the Stoop's splash of mud), Footfall Mimic's ripples and the open body's ring. Over
// the view (drawSidelongView, both views): an arrow at the screen's edge for every reach, grasp and Stoop coming in (always on screen, at
// least `minAlpha` strong: on a portrait phone the arm's root is off the screen), Lights Out's closing dark, and Corner of the Eye's
// markers for foes behind her. Drawing only; nothing here feeds back into the game. Colour strings are precomputed; the pose is one record
// written each draw; Lights Out's gradient is kept while the view's size and strength step are unchanged; nothing allocated per frame
// otherwise.
import { SIDELONG, SIDELONG_VIEW, CORNER_EYE, CORNER_EYE_ECHO_ID, isSidelong } from "./sidelong.js?v=r1498-f13aa9a3b0a6";
import { createSidelongPose, sidelongPose, SIDELONG_SEGS } from "./sidelong-rig.js?v=r1498-f13aa9a3b0a6";
import { hasEcho } from "./echoes.js?v=r1498-f13aa9a3b0a6";

const TAU = Math.PI * 2, U = SIDELONG, V = SIDELONG_VIEW;
// An original palette: wet bark greys and lichen for the body, a cold bone-white rim when caught, a dusk violet for its false image.
export const SIDELONG_ART = Object.freeze({
  bark: "#625e52", barkDark: "#1e1c18", barkLit: "#948e7c", barkAlt: "#57544a", lichen: "#83945c", joint: "#bdb6a0", head: "#3e3b34", rim: "#eef3ff", plate: "#dcd6c1", claw: "#ece6d2",
  fake: "#8a7fb4", fakeDark: "#3a3352", fakeLit: "#b9aee0",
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

// ---------------------------------------------------------------- the body and arms, from the shared pose (sidelong-rig.ts)
const POSE = createSidelongPose(); // one record, written each draw (both images and all six arms); nothing allocated per frame
const SN = SIDELONG_SEGS;
// A tapered limb from (ax, ay, az) to (bx, by, bz), `w0` to `w1` pixels: a dark outline, the bark, a lit upper edge.
function limb(ctx, ax, ay, az, bx, by, bz, w0, w1, P) {
  const a = scr(ax, ay, az), x0 = a.x, y0 = a.y, b = scr(bx, by, bz), x1 = b.x, y1 = b.y, w = (w0 + w1) / 2;
  ctx.strokeStyle = P.dark; ctx.lineWidth = w + 2.2; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  ctx.strokeStyle = P.mid; ctx.lineWidth = w; ctx.stroke();
  if (w > 3) { ctx.strokeStyle = P.lit; ctx.lineWidth = Math.max(1, w * .28); ctx.beginPath(); ctx.moveTo(x0 - w * .12, y0 - w * .22); ctx.lineTo(x1 - w * .12, y1 - w * .22); ctx.stroke(); }
}
const BODY_P = { dark: A.barkDark, mid: A.bark, lit: A.barkLit, joint: A.joint, head: A.head, crown: A.barkLit, plate: A.plate, moss: A.lichen },
  ALT_P = { ...BODY_P, mid: A.barkAlt }, // every other arm segment a shade darker: jointed, not a pipe
  FAKE_P = { dark: A.fakeDark, mid: A.fake, lit: A.fakeLit, joint: A.fakeLit, head: A.fakeDark, crown: A.fakeLit, plate: A.fakeLit, moss: A.fake };
// One arm's five segments and its hand (pixel widths `V.armWidth` of the tile at the shoulder, thinning to the hand).
function drawArm(ctx, R, s, P, t, quiet) {
  const Q = R.pts, w0 = V.armWidth * s, out = R.mode > 0;
  for (let j = 0; j < SN; j++) { const o = j * 3, k0 = j / SN, k1 = (j + 1) / SN; limb(ctx, Q[o], Q[o + 1], Q[o + 2], Q[o + 3], Q[o + 4], Q[o + 5], Math.max(2, w0 * (1.1 - .55 * k0)), Math.max(1.6, w0 * (1.1 - .55 * k1)), j % 2 && P === BODY_P ? ALT_P : P); }
  ctx.fillStyle = P.joint; for (let j = 1; j < SN; j++) { if (!out && j !== 2) continue; const o = j * 3, J = scr(Q[o], Q[o + 1], Q[o + 2]); ctx.beginPath(); ctx.arc(J.x, J.y, Math.max(1, w0 * (.42 - .2 * j / SN)), 0, TAU); ctx.fill(); } // knuckles (folded, only the elbow shows)
  // the hand: three long fingers from the last joint, spread when it reaches, closed when folded, pale claws
  const o = (SN - 1) * 3, a = scr(Q[o], Q[o + 1], Q[o + 2]), ax = a.x, ay = a.y, b = scr(Q[o + 3], Q[o + 4], Q[o + 5]), bx = b.x, by = b.y, base = Math.atan2(by - ay, bx - ax);
  const spread = out ? V.handSpread : V.handSpread * .25, fl = s * V.finger * (out ? 1 : .7);
  for (let f = -1; f <= 1; f++) { const an = base + f * spread + (quiet ? 0 : .04 * Math.sin(t * 5 + f)), ex = bx + Math.cos(an) * fl, ey = by + Math.sin(an) * fl, kx = bx + Math.cos(an - f * .25) * fl * .5, ky = by + Math.sin(an - f * .25) * fl * .5;
    ctx.strokeStyle = P.dark; ctx.lineWidth = Math.max(1.6, w0 * .45); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(kx, ky); ctx.lineTo(ex, ey); ctx.stroke();
    ctx.strokeStyle = P.mid; ctx.lineWidth = Math.max(1, w0 * .25); ctx.stroke();
    ctx.fillStyle = A.claw; ctx.beginPath(); ctx.arc(ex, ey, Math.max(1, w0 * .2), 0, TAU); ctx.fill(); }
}
// An arm's shadow on the ground (its points dropped to z 0), drawn under everything.
function armShadow(ctx, R, s) { const Q = R.pts; ctx.strokeStyle = rp(MUD, .28); ctx.lineWidth = Math.max(2, V.armWidth * s * .8); ctx.beginPath();
  for (let j = 0; j <= SN; j++) { const o = j * 3, P = scr(Q[o] + Q[o + 2] * .25, Q[o + 1] + Q[o + 2] * .15, 0); if (j) ctx.lineTo(P.x, P.y); else ctx.moveTo(P.x, P.y); } ctx.stroke(); }
// One image's body: shadow, the wading leg and the tucked one, spine and hunched back with its bone plates and hanging moss, the neck,
// the long eyeless head. `glow` 0..1 the pale light of its plates (caught, or lying open).
function drawBodyOf(ctx, I, s, t, P, glow, quiet) {
  const J = I.J, X = (i) => J[i * 3], Y = (i) => J[i * 3 + 1], Z = (i) => J[i * 3 + 2];
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  // shadows: the foot, and the body's bulk dropped to the ground
  ctx.fillStyle = rp(MUD, .32); let g = scr(X(0), Y(0), 0); ctx.beginPath(); ctx.ellipse(g.x, g.y, s * .3, s * .1, 0, 0, TAU); ctx.fill();
  g = scr((X(2) + X(4)) / 2 + .15, (Y(2) + Y(4)) / 2 + .1, 0); ctx.fillStyle = rp(MUD, .26); ctx.beginPath(); ctx.ellipse(g.x, g.y, s * .75, s * .24, 0, 0, TAU); ctx.fill();
  // the tucked leg (behind the wading one)
  limb(ctx, X(2), Y(2), Z(2) - .1, I.tuck[0], I.tuck[1], I.tuck[2], s * .07, s * .055, P); limb(ctx, I.tuck[0], I.tuck[1], I.tuck[2], I.tuck[3], I.tuck[4], I.tuck[5], s * .055, s * .04, P);
  // the wading leg: shin and thigh, a knob of a knee, long toes
  limb(ctx, X(0), Y(0), Z(0), X(1), Y(1), Z(1), s * .07, s * .085, P); limb(ctx, X(1), Y(1), Z(1), X(2), Y(2), Z(2), s * .095, s * .13, P);
  const kn = scr(X(1), Y(1), Z(1)); ctx.fillStyle = P.joint; ctx.beginPath(); ctx.arc(kn.x, kn.y, Math.max(1.5, s * .07), 0, TAU); ctx.fill();
  const ft = scr(X(0), Y(0), 0); ctx.strokeStyle = P.dark; ctx.lineWidth = Math.max(1.2, s * .04); for (let f = -1; f <= 1; f++) { ctx.beginPath(); ctx.moveTo(ft.x, ft.y); ctx.lineTo(ft.x + I.fx * s * .3 + f * s * .14, ft.y + I.fy * s * .14 + Math.abs(f) * s * .03); ctx.stroke(); }
  // the pale glow round its back when caught or lying open
  if (glow > .02) { ctx.strokeStyle = rp(WHITE, .22 * glow); ctx.lineWidth = s * (.62 + .1 * glow); ctx.beginPath(); let q = scr(X(2), Y(2), Z(2)); ctx.moveTo(q.x, q.y); for (let i = 3; i <= 5; i++) { q = scr(X(i), Y(i), Z(i)); ctx.lineTo(q.x, q.y); } ctx.stroke(); }
  // spine and back: thick, hunched
  limb(ctx, X(2), Y(2), Z(2), X(3), Y(3), Z(3), s * .3, s * .44, P); limb(ctx, X(3), Y(3), Z(3), X(4), Y(4), Z(4), s * .46, s * .32, P);
  // bark: short dark cracks across the back
  ctx.strokeStyle = P.dark; ctx.lineWidth = Math.max(1, s * .025);
  for (let i = 0; i < 5; i++) { const u = (i + .5) / 5, bi = u < .45 ? 2 : 3, k = u < .45 ? u / .45 : (u - .45) / .55, x = X(bi) + (X(bi + 1) - X(bi)) * k, y = Y(bi) + (Y(bi + 1) - Y(bi)) * k, z = Z(bi) + (Z(bi + 1) - Z(bi)) * k, c = scr(x, y, z), w = s * (.09 + .04 * (i % 2));
    ctx.beginPath(); ctx.moveTo(c.x - w, c.y + w * .4); ctx.lineTo(c.x + w * .2, c.y - w * .1); ctx.stroke(); }
  // its bone plates along the ridge (pale; they light when it is caught or open)
  for (let i = 0; i < 4; i++) { const u = .15 + i * .24, x = X(3) + (X(4) - X(3)) * u, y = Y(3) + (Y(4) - Y(3)) * u, z = Z(3) + (Z(4) - Z(3)) * u + .17, c = scr(x, y, z), r = s * (.075 - .008 * i);
    if (glow > .02) { ctx.fillStyle = rp(WHITE, .35 * glow); ctx.beginPath(); ctx.arc(c.x, c.y, r * 2.1, 0, TAU); ctx.fill(); }
    ctx.fillStyle = glow > .5 ? A.rim : P.plate; ctx.beginPath(); ctx.ellipse(c.x, c.y, r * 1.2, r * .8, 0, 0, TAU); ctx.fill(); }
  // moss hanging from its back, swaying
  ctx.strokeStyle = P.moss; ctx.lineWidth = Math.max(1, s * .03);
  for (let i = 0; i < 6; i++) { const u = .1 + i * .16, bi = u < .4 ? 2 : 3, k = u < .4 ? .5 + u : (u - .4) / .6, x = X(bi) + (X(bi + 1) - X(bi)) * k, y = Y(bi) + (Y(bi + 1) - Y(bi)) * k, z = Z(bi) + (Z(bi + 1) - Z(bi)) * k - .05, c = scr(x, y, z), L = s * (.35 + .25 * ((i * 7) % 3) / 2), sw = quiet ? 0 : Math.sin(t * 1.7 + i) * s * .05;
    ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.quadraticCurveTo(c.x + sw, c.y + L * .5, c.x + sw * 1.6, c.y + L); ctx.stroke(); }
  // the neck and the long eyeless head
  limb(ctx, X(4), Y(4), Z(4), X(5), Y(5), Z(5), s * .2, s * .14, P);
  const h0 = scr(X(5), Y(5), Z(5)), hx0 = h0.x, hy0 = h0.y, h1 = scr(X(6), Y(6), Z(6)), hx1 = h1.x, hy1 = h1.y, ang = Math.atan2(hy1 - hy0, hx1 - hx0), len = Math.max(s * .25, Math.hypot(hx1 - hx0, hy1 - hy0)), cx = (hx0 + hx1) / 2, cy = (hy0 + hy1) / 2;
  ctx.fillStyle = P.dark; ctx.beginPath(); ctx.ellipse(cx, cy, len * .58 + 1.5, s * .17 + 1.5, ang, 0, TAU); ctx.fill();
  ctx.fillStyle = P.head; ctx.beginPath(); ctx.ellipse(cx, cy, len * .58, s * .17, ang, 0, TAU); ctx.fill();
  ctx.fillStyle = P.crown; ctx.beginPath(); ctx.ellipse(cx - Math.cos(ang) * len * .18, cy - Math.sin(ang) * len * .18 - s * .04, len * .34, s * .09, ang, 0, TAU); ctx.fill(); // its smooth crown, lit
  ctx.strokeStyle = P.dark; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(cx - Math.cos(ang) * len * .1, cy - Math.sin(ang) * len * .1 + s * .07); ctx.lineTo(hx1 - Math.cos(ang) * s * .04, hy1 - Math.sin(ang) * s * .04 + s * .03); ctx.stroke(); // the seam where a mouth would be
  if (glow > .02) { ctx.strokeStyle = rp(WHITE, .3 + .6 * glow); ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.ellipse(cx, cy, len * .62 + 2, s * .21 + 2, ang, 0, TAU); ctx.stroke(); }
}
// One image (`img` 0 the real one, 1 the false one): the far-side folded arms, its body, the near-side ones, then every arm that is out.
function drawImage(ctx, e, s, t, img, quiet) {
  const I = POSE.imgs[img], P = img ? FAKE_P : BODY_P, seen = img ? !!e.sdlFakeSeen : !!e.sdlSeen, exposed = img ? 0 : clamp01(Number(e.sdlExposed) || 0);
  const pulse = quiet ? 1 : .75 + .25 * Math.sin(t * 8), glow = Math.max(seen ? Math.max(.35, img ? 0 : Number(e.sdlCaught) || 0) : 0, exposed * pulse);
  for (const R of POSE.arms) if (R.on && R.mode > 0 && (R.img || 0) === img) armShadow(ctx, R, s);
  for (const R of POSE.arms) if (R.on && R.mode === 0 && !img && R.side * (I.fx >= 0 ? 1 : -1) < 0) drawArm(ctx, R, s, P, t, quiet);
  drawBodyOf(ctx, I, s, t, P, img ? 0 : glow, quiet);
  if (img) { for (let sd = -1; sd <= 1; sd += 2) { const q = (2 + (sd > 0 ? 0 : 1)) * 3, x0 = I.sh[q], y0 = I.sh[q + 1], z0 = I.sh[q + 2]; limb(ctx, x0, y0, z0, x0 - I.fy * sd * .35, y0 + I.fx * sd * .35, z0 + .4, s * .1, s * .08, P); limb(ctx, x0 - I.fy * sd * .35, y0 + I.fx * sd * .35, z0 + .4, I.J[0] - I.fy * sd * .45, I.J[1] + I.fx * sd * .45, .25, s * .08, s * .05, P); } }
  else for (const R of POSE.arms) if (R.on && R.mode === 0 && R.side * (I.fx >= 0 ? 1 : -1) >= 0) drawArm(ctx, R, s, P, t, quiet);
  for (const R of POSE.arms) if (R.on && R.mode > 0 && (R.img || 0) === img) drawArm(ctx, R, s, P, t, quiet);
}
export function drawSidelong(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isSidelong(e)) return false;
  const quiet = !!(pres?.reduceMotion || pres?.safeMode), t = quiet ? 0 : now / 1000, fade = Number.isFinite(e.sdlFade) ? clamp01(e.sdlFade) : 1, portrait = !Number.isFinite(e.sdlFade);
  S_ = s; OX = ox; OY = oy; sidelongPose(e, t, POSE, quiet); ctx.save();
  // unseen: faint and wavering at the edge of sight; caught, lying open, stooping (or a portrait, or fallen): whole
  const whole = portrait || e.dead || e.sdlSeen || (Number(e.sdlExposed) || 0) > .3 || (Number(e.sdlStoop) || 0) > .05;
  const seenK = whole ? 1 : V.unseenAlpha * (quiet ? 1 : .88 + .12 * Math.sin(t * 3.1));
  if (POSE.imgs[1].on) { ctx.globalAlpha = clamp01(e.sdlFake) * fade * (e.sdlFakeSeen ? .95 : V.unseenAlpha) * (quiet ? 1 : .82 + .18 * Math.sin(t * 7)); /* the false image looks like the real one (a faint shimmer and a dusk tint give it away) */ drawImage(ctx, e, s, t, 1, quiet); ctx.globalAlpha = 1; }
  if (fade > .01) { ctx.globalAlpha = fade * seenK; drawImage(ctx, e, s, t, 0, quiet); }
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
// The Stoop's circle: where its head comes down; filling as the wind-up runs, a pale bead where the head is aimed.
function ring(ctx, q, s, t, quiet) {
  const k = q.total > 0 ? 1 - q.warn / q.total : 1, c = scr(q.x, q.y, 0), r = q.r * s, pulse = quiet ? 1 : .85 + .15 * Math.sin(t * 12);
  ctx.fillStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.ellipse(c.x, c.y, r, r * .62, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1.5, s * .05); ctx.stroke();
  ctx.fillStyle = rp(PINK, .35 + .4 * k * pulse); ctx.beginPath(); ctx.ellipse(c.x, c.y, r * k, r * .62 * k, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = rp(PINK, .9); ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.moveTo(c.x - r * .3, c.y); ctx.lineTo(c.x + r * .3, c.y); ctx.moveTo(c.x, c.y - r * .2); ctx.lineTo(c.x, c.y + r * .2); ctx.stroke();
}
export function drawSidelongGround(ctx, e, s, now, opts = {}) {
  if (!isSidelong(e) || !e.sdlFx) return false; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, Fx = e.sdlFx; S_ = s; OX = 0; OY = 0; ctx.save();
  for (const q of Fx.marks) { if (!q.on) continue; if (q.kind === "lane") lane(ctx, q, s, t, quiet); else if (q.kind === "band") band(ctx, q, s, t); else if (q.kind === "ring") ring(ctx, q, s, t, quiet); }
  for (const q of Fx.bursts) { if (!q.on) continue; const k = clamp01(q.t / (q.total || 1)), P = scr(q.x, q.y, 0);
    if (q.kind === 1) { ctx.strokeStyle = rp(WHITE, .85 * (1 - k * .6)); ctx.lineWidth = Math.max(2, s * .1); ctx.beginPath(); ctx.ellipse(P.x, P.y, q.r * s * Math.min(1, k * 1.4), q.r * s * .6 * Math.min(1, k * 1.4), 0, 0, TAU); ctx.stroke(); }
    else if (q.kind === 3) { ctx.fillStyle = rp(MUD, .75 * (1 - k)); for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + .3, rr = q.r * s * (.4 + 1.1 * k); ctx.beginPath(); ctx.arc(P.x + Math.cos(a) * rr, P.y + Math.sin(a) * rr * .6 - Math.sin(k * Math.PI) * s * .5, Math.max(1.5, s * .1 * (1 - k)), 0, TAU); ctx.fill(); }
      ctx.strokeStyle = rp(MUD, .6 * (1 - k)); ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.ellipse(P.x, P.y, q.r * s * (.5 + k), q.r * s * .6 * (.5 + k), 0, 0, TAU); ctx.stroke(); } // the Stoop's splash of mud
    else { ctx.fillStyle = rp(DUSK, .7 * (1 - k)); for (let i = 0; i < 7; i++) { const a = i * TAU / 7, rr = q.r * s * (.3 + k); ctx.beginPath(); ctx.arc(P.x + Math.cos(a) * rr, P.y + Math.sin(a) * rr * .6 - k * s * .6, Math.max(1.5, s * .08 * (1 - k)), 0, TAU); ctx.fill(); } } }
  // lying open: a pale ring breathing on the ground round its body (strike it now, from any side)
  const ex = clamp01(Number(e.sdlExposed) || 0); if (ex > .05 && !e.dead) { const P = scr(e.x, e.y, 0), k = quiet ? 1 : .8 + .2 * Math.sin(t * 8), r = s * V.openRing * (.9 + .1 * k);
    ctx.strokeStyle = rp(WHITE, .75 * ex * k); ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.ellipse(P.x, P.y, r, r * .55, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = rp(WHITE, .3 * ex); ctx.lineWidth = Math.max(4, s * .2); ctx.stroke(); }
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
// (the AAA pass, 2026-12-28: in portrait Close View its arms wind up out of frame, so the arrow carries the warning alone) a soft glow
// round each arrow (`halo` of its length, at `haloA`), and past `late` of the wind-up a second chevron behind it, `gap` of its length out
export const SIDELONG_ARROW = Object.freeze({ halo: .85, haloA: .3, late: .55, gap: .55, second: .7, under: .6 }); // under: no halo on an arrow whose screen direction points this far down
function chevron(ctx, tipX, tipY, ix, iy, len) { const nx = -iy, ny = ix, bx = tipX - ix * len, by = tipY - iy * len;
  ctx.beginPath(); ctx.moveTo(tipX, tipY); ctx.lineTo(bx + nx * len * .45, by + ny * len * .45); ctx.lineTo(bx + ix * len * .2, by + iy * len * .2); ctx.lineTo(bx - nx * len * .45, by - ny * len * .45); ctx.closePath(); ctx.fill(); ctx.stroke(); }
function edgeArrow(ctx, w, h, ux, uy, len, fill, alpha, k = 0) {
  const R = SIDELONG_ARROW, P = edgePoint(w, h, ux, uy, V.inset + len * .5), px = P.x, py = P.y, ix = -ux, iy = -uy, tipX = px + ix * len * .5, tipY = py + iy * len * .5;
  if (uy < R.under) { ctx.globalAlpha = alpha * R.haloA; ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(px, py, len * R.halo, 0, Math.PI * 2); ctx.fill(); } // (none under her: a portrait view's lowest arrow sits near her feet)
  ctx.fillStyle = fill;
  ctx.globalAlpha = alpha; ctx.strokeStyle = D.arrowEdge; ctx.lineWidth = 2; chevron(ctx, tipX, tipY, ix, iy, len);
  if (k > R.late) { ctx.globalAlpha = alpha * R.second * (k - R.late) / (1 - R.late); chevron(ctx, tipX - ix * len * R.gap, tipY - iy * len * R.gap, ix, iy, len * .7); }
  ctx.globalAlpha = 1;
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
  const eye = hasEcho(g.save, CORNER_EYE_ECHO_ID); let here = eye; if (!here) for (const e of g.enemies) if (isSidelong(e) && !e.dead) { here = true; break; }
  if (!here) return false; // no Sidelong and no Corner of the Eye: the ordinary view is untouched (not even a save and restore)
  let drew = false; ctx.save();
  for (const e of g.enemies) { if (!isSidelong(e) || e.dead) continue;
    if (e.sdlDark > .02) { vignette(ctx, w, h, clamp01(e.sdlDark)); drew = true; }
    const Fx = e.sdlFx; if (!Fx) continue;
    for (const q of Fx.marks) { if (!q.on) continue; const k = q.total > 0 ? 1 - q.warn / q.total : 1, pulse = quiet ? 1 : .8 + .2 * Math.sin(t * 14);
      const a = Math.max(V.minAlpha, .7 + .3 * k) * pulse, len = V.arrow * (1 + .25 * k);
      if (q.kind === "lane") { const d = screenDir(q.x - p.x, q.y - p.y, yaw); edgeArrow(ctx, w, h, d.x, d.y, len, D.arrow, a, k); drew = true; }
      else if (q.kind === "ring") { const d = screenDir(e.x - p.x, e.y - p.y, yaw); edgeArrow(ctx, w, h, d.x, d.y, len, D.arrow, a, k); drew = true; }
      else if (q.kind === "band") { const ux = Math.cos(q.a), uy = Math.sin(q.a); for (let sd = -1; sd <= 1; sd += 2) { const d = screenDir(-uy * sd, ux * sd, yaw); edgeArrow(ctx, w, h, d.x, d.y, len, D.arrow, a, k); } drew = true; } } }
  // Corner of the Eye: foes behind her, marked at the edge
  if (eye) { const L = g.save?.lastAim, lx = Number(L?.x) || 0, ly = Number(L?.y) || 1, lm = Math.hypot(lx, ly) || 1; let n = 0;
    for (const e of g.enemies) { if (n >= CORNER_EYE.markers) break; if (e.dead || e.ambient || e.passiveBehavior || e.friendly || e.hidden || e.astralAllyOf || !(e.hp > 0)) continue;
      const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy); if (d > CORNER_EYE.reach || d < .5 || (dx * lx + dy * ly) / (d * lm) > CORNER_EYE.behind) continue;
      const u = screenDir(dx, dy, yaw), P = edgePoint(w, h, u.x, u.y, V.inset * .5 + V.marker), r = V.marker * (1 - .4 * d / CORNER_EYE.reach);
      ctx.fillStyle = rp(EYE, .75); ctx.strokeStyle = "#0b0f1a"; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(P.x + u.x * r, P.y + u.y * r); ctx.lineTo(P.x - u.y * r * .6, P.y + u.x * r * .6); ctx.lineTo(P.x + u.y * r * .6, P.y - u.x * r * .6); ctx.closePath(); ctx.fill(); ctx.stroke(); n++; drew = true; } }
  ctx.restore(); return drew;
}
