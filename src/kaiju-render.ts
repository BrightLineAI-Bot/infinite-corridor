// The Joka in the Standard View: an upright reptile titan seen from above and in front, as every walking beast is drawn (height lifted
// up the screen at KAIJU_VIEW.lift of a tile per tile). From its pose contract only (kaiju-moves.ts; never timing): two column legs that
// step with its gait, a heavy leaning body banded with rust-red belly scutes, a long tail dragging behind it with a rake of white barbs at
// its end, a staggered double row of white bone tines hooked back down its spine and tail, two forged-iron spears standing back from its
// shoulders with forge-glowing roots, short clawed arms, and a low head with ember eyes and an amber ploughshare horn. Its beam, the arc
// between its spears and its held hand are drawn with it.
// On the ground (drawKaijuGround): each mark (the lanes, the cones, the slam's circle, the zaps' rings, the tail's arc), the scorches and
// the burning furrows, the bolts and the crescent, the bursts (impacts, shock rings, sparks, the tremor's rings) and the tremor's dust.
// Over the view (drawConduitArc): Conduit Arc's arcs, its Echo. Drawing only; nothing here feeds back into the game. Colour strings are
// precomputed (alpha by globalAlpha); the pose's points are one preallocated array written each draw; nothing allocated per frame.
import { KAIJU, KAIJU_VIEW, KAIJU_ART, CONDUIT_ARC, isKaiju } from "./kaiju.ts";

const TAU = Math.PI * 2, U = KAIJU, V = KAIJU_VIEW, A = KAIJU_ART;
const DANGER = Object.freeze({ fill: "rgba(255,96,40,.16)", strong: "rgba(255,96,40,.34)", edge: "rgba(255,150,80,.85)", arc: "rgba(150,210,255,.3)", arcEdge: "rgba(190,232,255,.9)" });
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
const hyp = (x, y) => Math.sqrt(x * x + y * y); // (no Math.hypot in a draw: V8 boxes its arguments)
let S_ = 32, OX = 0, OY = 0; const SX = { x: 0, y: 0 };
function scr(x, y, z) { SX.x = (x + .5) * S_ + OX; SX.y = (y + .5 - z * V.lift) * S_ + OY; return SX; }
// The body's frame this draw: its place, facing (f), right (r), the scale.
const B = { x: 0, y: 0, cf: 1, sf: 0, k: 1 };
// A point in its frame (f forward, r right, z up, tiles) to the screen.
function at(f, r, z) { return scr(B.x + (B.cf * f - B.sf * r) * B.k, B.y + (B.sf * f + B.cf * r) * B.k, z * B.k); }
// A stroke from one body point to another, `w` tiles wide.
const P0 = { x: 0, y: 0 };
function seg(ctx, f0, r0, z0, f1, r1, z1, w, col) { const a = at(f0, r0, z0); P0.x = a.x; P0.y = a.y; const b = at(f1, r1, z1); ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, w * S_ * B.k); ctx.beginPath(); ctx.moveTo(P0.x, P0.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
function dot(ctx, f, r, z, rad, col) { const a = at(f, r, z); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(a.x, a.y, Math.max(.8, rad * S_ * B.k), 0, TAU); ctx.fill(); }

// ---------------------------------------------------------------- the pose's points (one array, written each draw)
const TN = 8; // tail joints
const TAIL = new Float64Array(TN * 3);
const J = { hipZ: 0, chestF: 0, chestZ: 0, headF: 0, headZ: 0, pitch: 0, walk: 0, gait: 0, jaw: 0 };
function pose(e, t, quiet) {
  const crouch = clamp01(Number(e.kjCrouch) || 0), head = Math.max(-.5, Math.min(1, Number(e.kjHead) || 0)), walk = clamp01(Number(e.kjWalk) || 0), lean = Number(e.kjLean) || 0;
  const breathe = quiet ? 0 : Math.sin(t * 1.6) * .04, bob = quiet ? 0 : walk * Math.abs(Math.sin((Number(e.kjGait) || 0) * Math.PI)) * .08;
  J.walk = walk; J.gait = (Number(e.kjGait) || 0) * Math.PI; J.jaw = clamp01(Number(e.kjJaw) || 0);
  J.hipZ = 1.75 - crouch * .45 - bob; J.chestF = .55 + Math.abs(lean) * .25 + head * .25; J.chestZ = 3.05 - crouch * .55 - bob + breathe - head * .3;
  J.headF = 1.05 + head * .6 + Math.abs(lean) * .1; J.headZ = 4.15 - crouch * .6 - bob + breathe - head * 1.35; J.pitch = head;
  // the tail: from the hip back, dragging to the ground; swung by a whip, swaying as it walks
  const sweep = Math.max(-1, Math.min(1, Number(e.kjTail) || 0));
  for (let i = 0; i < TN; i++) { const q = (i + 1) / TN, f = -.45 - q * V.tail, z = Math.max(.08, J.hipZ * .9 * Math.pow(1 - q, 1.6)), sway = (quiet ? 0 : Math.sin(t * 1.3 - i * .5) * .08 * q + walk * Math.sin(J.gait - i * .4) * .1 * q) + sweep * Math.sin(q * 1.4) * 2.2 * q;
    TAIL[i * 3] = f * Math.cos(sweep * q * .9) + 0; TAIL[i * 3 + 1] = sway + f * Math.sin(-sweep * q * .9) * .3; TAIL[i * 3 + 2] = z; }
}

// ---------------------------------------------------------------- the body
function tail(ctx) {
  let pf = -.2, pr = 0, pz = J.hipZ;
  for (let i = 0; i < TN; i++) { const f = TAIL[i * 3], r = TAIL[i * 3 + 1], z = TAIL[i * 3 + 2], w = .78 * (1 - i / TN) + .1;
    seg(ctx, pf, pr, pz, f, r, z, w + .08, A.hideDark); seg(ctx, pf, pr, pz, f, r, z, w, i % 2 ? A.hide : A.hideLit); pf = f; pr = r; pz = z; }
  // the tines down the tail, shrinking; the rake at its end
  for (let i = 0; i < TN - 1; i++) { const f = TAIL[i * 3], r = TAIL[i * 3 + 1], z = TAIL[i * 3 + 2], h = .42 * (1 - i / TN) + .08, side = i % 2 ? .12 : -.12, w = .78 * (1 - i / TN) + .1;
    tine(ctx, f, r + side, z + w * .45, h, TAIL[(i + 1) * 3] - f); }
  const L = (TN - 1) * 3, f = TAIL[L], r = TAIL[L + 1], z = TAIL[L + 2], df = f - TAIL[L - 3], dr = r - TAIL[L - 2], m = hyp(df, dr) || 1;
  for (let k = -2; k <= 2; k++) { const a = Math.atan2(dr, df) + k * .32, ef = f + Math.cos(a) * .55, er = r + Math.sin(a) * .55; seg(ctx, f, r, z + .05, ef, er, z + .12 + Math.abs(k) * .04, .11, A.boneShade); seg(ctx, f, r, z + .08, ef, er, z + .15 + Math.abs(k) * .04, .06, A.bone); }
  void m;
}
// A tine: a short sickle hook of bone, raked back (toward -f by `back`), `h` tall.
function tine(ctx, f, r, z, h, back) { const a = at(f, r, z), x0 = a.x, y0 = a.y, b = at(f + Math.sign(back || -1) * h * .55, r, z + h), x1 = b.x, y1 = b.y, c = at(f + Math.sign(back || -1) * h * .15, r, z + h * .55);
  ctx.fillStyle = A.bone; ctx.strokeStyle = A.boneShade; ctx.lineWidth = Math.max(.8, S_ * .02); ctx.beginPath(); ctx.moveTo(x0 - S_ * .07 * B.k, y0); ctx.quadraticCurveTo(c.x - S_ * .05, c.y, x1, y1); ctx.quadraticCurveTo(c.x + S_ * .08, c.y + S_ * .05, x0 + S_ * .09 * B.k, y0); ctx.closePath(); ctx.fill(); ctx.stroke(); }
function leg(ctx, side) {
  const phase = J.gait + (side > 0 ? 0 : Math.PI), stride = J.walk * .45, ff = Math.sin(phase) * stride, lift = Math.max(0, Math.cos(phase)) * J.walk * .3, r = side * .6;
  taper(ctx, -.05, r * .85, J.hipZ, .25 + ff * .5, r * 1.05, .95 + lift, .95, .62, A.hide, A.hideDark); // the thigh
  taper(ctx, .25 + ff * .5, r * 1.05, .95 + lift, .1 + ff, r * 1.1, .15 + lift, .6, .52, A.hideDark, "#000"); // the shin, a column
  taper(ctx, -.05 + ff, r * 1.1, .1 + lift, .45 + ff, r * 1.1, .06 + lift, .42, .34, A.hideDark); // the foot
  for (let k = -1; k <= 1; k++) taper(ctx, .45 + ff, r * 1.1 + k * .14, .06 + lift, .66 + ff, r * 1.1 + k * .17, .02 + lift, .09, 0, A.bone, null, true); // white claws
}
function arm(ctx, side, reach, lift) {
  const r = side * .62, hf = .95 + reach * .9, hz = 2.35 + reach * .35 + lift * 1.1, hr = side * (.5 - reach * .25);
  seg(ctx, .55, r, 2.85, .85 + reach * .4, r * .95, 2.45 + reach * .2 + lift * .5, .26, A.hideDark); seg(ctx, .85 + reach * .4, r * .95, 2.45 + reach * .2 + lift * .5, hf, hr, hz, .22, A.hide);
  for (let k = -1; k <= 1; k++) seg(ctx, hf, hr, hz, hf + .2, hr + k * .09, hz - .1, .05, A.bone);
}
// A tapered limb or trunk: from body point a (`w0` tiles wide) to b (`w1`), its ends rounded; filled `col`, outlined `edge`.
const Q0 = { x: 0, y: 0 }, Q1 = { x: 0, y: 0 };
function taper(ctx, f0, r0, z0, f1, r1, z1, w0, w1, col, edge = null, point = false) {
  const a = at(f0, r0, z0); Q0.x = a.x; Q0.y = a.y; const b = at(f1, r1, z1); Q1.x = b.x; Q1.y = b.y;
  const dx = Q1.x - Q0.x, dy = Q1.y - Q0.y, m = hyp(dx, dy) || 1, nx = -dy / m, ny = dx / m, h0 = w0 * S_ * B.k / 2, h1 = w1 * S_ * B.k / 2, an = Math.atan2(dy, dx);
  ctx.beginPath(); ctx.moveTo(Q0.x + nx * h0, Q0.y + ny * h0);
  if (point) ctx.lineTo(Q1.x, Q1.y); else { ctx.lineTo(Q1.x + nx * h1, Q1.y + ny * h1); ctx.arc(Q1.x, Q1.y, h1, an + Math.PI / 2, an - Math.PI / 2, true); }
  ctx.lineTo(Q0.x - nx * h0, Q0.y - ny * h0); ctx.arc(Q0.x, Q0.y, h0, an - Math.PI / 2, an + Math.PI / 2, true); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = Math.max(1, S_ * .035); ctx.stroke(); }
}
function spear(ctx, side, arc) {
  const r = side * .7, rf = .2, rz = J.chestZ + .2, tf = -.95, tr = side * 1.55, tz = rz + V.spear * .9;
  taper(ctx, rf, r, rz, tf, tr, tz, .42, 0, A.iron, A.ironDark, true); // a forged spike: broad at its root, hammered to a point
  taper(ctx, rf - .02, r - side * .06, rz + .1, tf + .05, tr - side * .06, tz - .1, .08, 0, A.ironLit, null, true); // its lit edge
  for (let k = 1; k <= 2; k++) { const q = k * .28, bf = rf + (tf - rf) * q, br = r + (tr - r) * q, bz = rz + (tz - rz) * q, wq = .42 * (1 - q) + .06; taper(ctx, bf, br - side * wq * .5, bz, bf, br + side * wq * .5, bz + .05, .09, .09, A.ironDark); } // hammered bands
  dot(ctx, rf, r, rz, .24, A.forge); dot(ctx, rf, r, rz, .13, A.ember); // the forge-glow root
  if (arc > .05) dot(ctx, tf, tr, tz, .1 + .12 * arc, A.arc);
}
function torso(ctx, glow) {
  taper(ctx, -.1, 0, J.hipZ - .1, J.chestF, 0, J.chestZ, 1.75, 1.2, A.hide, A.hideDark); // the trunk: broad hips, a deep chest
  taper(ctx, -.35, -.3, J.hipZ + .2, J.chestF - .35, -.3, J.chestZ + .15, .5, .32, A.hideLit); // the moss sheen along its upper flank
  // the banded belly scutes (rust-red, dark seams, glowing as it charges its breath)
  taper(ctx, .3, 0, J.hipZ - .1, J.chestF + .38, 0, J.chestZ - .3, .95, .62, A.scute, A.scuteDark);
  for (let i = 0; i < 7; i++) { const q = (i + .5) / 7, f = .3 + (J.chestF + .38 - .3) * q, z = J.hipZ - .1 + (J.chestZ - .3 - J.hipZ + .1) * q, w = .44 - .14 * q; seg(ctx, f, -w, z, f, w, z + .05, .05, glow > .05 ? A.forge : A.scuteDark); }
  if (glow > .05) { const a = ctx.globalAlpha; ctx.globalAlpha = a * glow * .55; taper(ctx, .3, 0, J.hipZ, J.chestF + .35, 0, J.chestZ - .25, .6, .4, A.ember); ctx.globalAlpha = a; }
  // the dorsal tines: a staggered double row down its back
  for (let i = 0; i < V.tines; i++) { const q = i / (V.tines - 1), f = J.chestF - .25 - (J.chestF + .45) * q, z = J.chestZ + .55 - (J.chestZ - J.hipZ) * q, h = .6 - .22 * q; tine(ctx, f - .35, i % 2 ? .2 : -.2, z, h, -1); }
}
function head(ctx, glow) {
  const f = J.headF, z = J.headZ, jaw = J.jaw;
  taper(ctx, J.chestF - .05, 0, J.chestZ + .15, f - .3, 0, z - .05, .95, .7, A.hide, A.hideDark); // the thick neck
  // the lower jaw (drops open), the mouth's fire when it breathes
  taper(ctx, f - .2, 0, z - .3, f + .55, 0, z - .3 - jaw * .5, .58, .34, A.hideDark, "#000");
  if (glow > .05 && jaw > .1) dot(ctx, f + .4, 0, z - .25 - jaw * .25, .12 + .12 * glow, A.fireCore);
  // the skull: broad at the back, a blunt wedge of a snout
  taper(ctx, f - .35, 0, z, f + .62, 0, z - .08, .82, .44, A.hide, A.hideDark);
  taper(ctx, f - .3, 0, z + .14, f + .3, 0, z + .1, .5, .3, A.hideLit); // its brow
  for (let i = 0; i < 3; i++) dot(ctx, f + .35 + i * .08, (i % 2 ? .1 : -.1), z - .2 - jaw * .2, .035, A.bone); // teeth
  // ember eyes; the amber ploughshare horn (a broad flat blade hooked forward, a notched edge)
  dot(ctx, f + .12, -.26, z + .08, .075, A.eye); dot(ctx, f + .12, .26, z + .08, .075, A.eye);
  const h0 = at(f - .1, 0, z + .2); const h0x = h0.x, h0y = h0.y; const h1 = at(f + .1, 0, z + .95); const h1x = h1.x, h1y = h1.y; const h2 = at(f + .7, 0, z + .62); const h2x = h2.x, h2y = h2.y; const h3 = at(f + .38, 0, z + .22), h3x = h3.x, h3y = h3.y;
  ctx.fillStyle = A.horn; ctx.strokeStyle = A.hornDark; ctx.lineWidth = Math.max(1, S_ * .035); ctx.beginPath(); ctx.moveTo(h0x - S_ * .17, h0y); ctx.quadraticCurveTo(h1x - S_ * .12, h1y, h2x, h2y); ctx.lineTo((h2x + h3x) / 2 - S_ * .06, (h2y + h3y) / 2 - S_ * .02); ctx.lineTo(h3x, h3y); ctx.lineTo(h0x + S_ * .17, h0y); ctx.closePath(); ctx.fill(); ctx.stroke();
}
// The arc between its spear tips: a jagged line that crackles.
function conduit(ctx, k, t, quiet) {
  const a = at(-.65, -1.2, J.chestZ + .15 + V.spear), ax = a.x, ay = a.y, b = at(-.65, 1.2, J.chestZ + .15 + V.spear), bx = b.x, by = b.y, n = 7;
  ctx.save(); ctx.globalAlpha *= clamp01(k); ctx.lineCap = "round";
  for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? A.arcCore : A.arc; ctx.lineWidth = Math.max(1, S_ * (pass ? .04 : .12)); ctx.beginPath(); ctx.moveTo(ax, ay);
    for (let i = 1; i < n; i++) { const q = i / n, j = quiet ? (i % 2 ? .5 : -.5) : Math.sin(t * 37 + i * 2.3) + Math.sin(t * 23 + i * 5.1) * .5; ctx.lineTo(ax + (bx - ax) * q, ay + (by - ay) * q + j * S_ * .22); }
    ctx.lineTo(bx, by); ctx.stroke(); }
  ctx.restore();
}
// The beam: from its jaws to the ground along its line, a fire glow with a white-hot core.
function beam(ctx, e, t, quiet) {
  const a = Number(e.kjBeamA) || 0, k = clamp01(Number(e.kjBeamOn) || 0); if (k < .05) return;
  const mf = J.headF + .45, mz = J.headZ - .2, o = at(mf, 0, mz), ox = o.x, oy = o.y, L = U.beam.length;
  const ex = B.x + Math.cos(a) * (L + U.radius * .8), ey = B.y + Math.sin(a) * (L + U.radius * .8), E = scr(ex, ey, .2), exs = E.x, eys = E.y;
  ctx.save(); ctx.lineCap = "round"; const flick = quiet ? 1 : .85 + .15 * Math.sin(t * 40);
  ctx.globalAlpha = .35 * k; ctx.strokeStyle = A.fire; ctx.lineWidth = S_ * U.beam.half * 2.6 * flick; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(exs, eys); ctx.stroke();
  ctx.globalAlpha = .8 * k; ctx.strokeStyle = A.forge; ctx.lineWidth = S_ * U.beam.half * 1.4 * flick; ctx.stroke();
  ctx.globalAlpha = k; ctx.strokeStyle = A.fireCore; ctx.lineWidth = S_ * U.beam.half * .55; ctx.stroke();
  ctx.fillStyle = A.fireCore; ctx.globalAlpha = .7 * k; ctx.beginPath(); ctx.arc(exs, eys, S_ * .7 * flick, 0, TAU); ctx.fill();
  ctx.restore();
}
export function drawKaiju(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isKaiju(e)) return false;
  const quiet = !!(pres?.reduceMotion || pres?.safeMode), t = quiet ? 0 : now / 1000, portrait = !("kjWalk" in e);
  S_ = s; OX = ox; OY = oy; const yaw = Number.isFinite(e.kjYaw) ? e.kjYaw : portrait ? Math.PI * .35 : (e.facingX < 0 ? Math.PI : 0);
  B.x = Number(e.x) || 0; B.y = Number(e.y) || 0; B.cf = Math.cos(yaw); B.sf = Math.sin(yaw); B.k = V.scale * (portrait ? .55 : 1);
  const air = Math.max(0, Number(e.kjAir) || 0), glow = clamp01(Number(e.kjGlow) || 0), arc = clamp01(Number(e.kjArc) || 0), reach = clamp01(Number(e.kjReach) || 0), lift = clamp01(Number(e.kjLift) || 0);
  pose(e, t, quiet);
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  // the shadow (stays on the ground through the hop)
  { const c = scr(B.x, B.y, 0); ctx.fillStyle = "rgba(0,0,0,.32)"; ctx.beginPath(); ctx.ellipse(c.x, c.y, s * 1.5 * B.k / (1 + air * .2), s * .7 * B.k / (1 + air * .2), 0, 0, TAU); ctx.fill(); }
  if (air > 0) { OY -= air * V.lift * s; }
  if (e.dead) ctx.globalAlpha = .9;
  const tailBehind = -B.sf <= .05, facingAway = B.sf < -.15, nearSide = B.cf >= 0 ? 1 : -1; // the near side: the one whose right-hand offset has the larger screen y (r = (-sf, cf): y grows with cf)
  if (tailBehind) tail(ctx);
  leg(ctx, -nearSide); arm(ctx, -nearSide, -nearSide > 0 ? reach : 0, -nearSide > 0 ? lift : 0); spear(ctx, -nearSide, arc); // its grabbing hand is its right
  if (facingAway) head(ctx, glow);
  torso(ctx, glow);
  if (!facingAway) head(ctx, glow);
  leg(ctx, nearSide); spear(ctx, nearSide, arc); arm(ctx, nearSide, nearSide > 0 ? reach : 0, nearSide > 0 ? lift : 0);
  if (!tailBehind) tail(ctx);
  if (arc > .05) conduit(ctx, arc, t, quiet);
  beam(ctx, e, t, quiet);
  if (e.hitFlash > 0) { const c = at(.3, 0, 2.4); ctx.globalAlpha = Math.min(.45, e.hitFlash * 2); ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.ellipse(c.x, c.y, s * .9 * B.k, s * 1.4 * B.k, 0, 0, TAU); ctx.fill(); }
  ctx.restore(); OY = oy; return true;
}

// ---------------------------------------------------------------- the ground
function fillEdge(ctx, k) { ctx.fillStyle = k > .7 ? DANGER.strong : DANGER.fill; ctx.fill(); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, S_ * .04); ctx.stroke(); }
function markLane(ctx, q, k) { const ca = Math.cos(q.a), sa = Math.sin(q.a), nx = -sa * q.r2 * S_, ny = ca * q.r2 * S_, a = scr(q.x, q.y, 0), ax = a.x, ay = a.y, b = scr(q.x + ca * q.r, q.y + sa * q.r, 0);
  ctx.beginPath(); ctx.moveTo(ax + nx, ay + ny); ctx.lineTo(b.x + nx, b.y + ny); ctx.lineTo(b.x - nx, b.y - ny); ctx.lineTo(ax - nx, ay - ny); ctx.closePath(); fillEdge(ctx, k);
  // the lane fills from its root as the wind-up runs
  const c = scr(q.x + ca * q.r * k, q.y + sa * q.r * k, 0); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(2, S_ * .1); ctx.beginPath(); ctx.moveTo(c.x + nx, c.y + ny); ctx.lineTo(c.x - nx, c.y - ny); ctx.stroke(); }
function markSector(ctx, q, k, inner = 0) { const c = scr(q.x, q.y, 0), cx = c.x, cy = c.y, R = q.r * S_;
  ctx.beginPath(); if (inner > 0) ctx.arc(cx, cy, inner * S_, q.a + q.r2, q.a - q.r2, true); else ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, q.a - q.r2, q.a + q.r2); ctx.closePath(); fillEdge(ctx, k);
  ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(2, S_ * .08); ctx.beginPath(); ctx.arc(cx, cy, Math.max(inner * S_, R * k), q.a - q.r2, q.a + q.r2); ctx.stroke(); }
function markRing(ctx, q, k, col = null) { const c = scr(q.x, q.y, 0); ctx.beginPath(); ctx.arc(c.x, c.y, q.r * S_, 0, TAU); if (col) { ctx.fillStyle = DANGER.arc; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, S_ * .05); ctx.stroke(); } else fillEdge(ctx, k);
  ctx.beginPath(); ctx.arc(c.x, c.y, q.r * S_ * (1 - k * .85), 0, TAU); ctx.strokeStyle = col || DANGER.edge; ctx.lineWidth = Math.max(1.5, S_ * .06); ctx.stroke(); }
function patchStrip(ctx, q, burn, t, quiet) {
  const life = clamp01(1 - q.t / (q.life || 1)), fade = Math.min(1, life * 4), ca = Math.cos(q.a), sa = Math.sin(q.a), h = q.len / 2, a = scr(q.x - ca * h, q.y - sa * h, 0), ax = a.x, ay = a.y, b = scr(q.x + ca * h, q.y + sa * h, 0);
  ctx.globalAlpha = .75 * fade; ctx.strokeStyle = burn ? "#2a1408" : "#1a0e08"; ctx.lineWidth = q.r * 2 * S_; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(b.x, b.y); ctx.stroke();
  const fl = quiet ? .8 : .65 + .35 * Math.sin(t * 9 + q.x * 3 + q.y);
  ctx.globalAlpha = .7 * fade * fl; ctx.strokeStyle = burn ? A.fire : A.forge; ctx.lineWidth = q.r * (burn ? 1.1 : .6) * S_; ctx.stroke();
  ctx.globalAlpha = .6 * fade * fl; ctx.strokeStyle = A.fireCore; ctx.lineWidth = Math.max(1, q.r * .25 * S_); ctx.stroke();
  ctx.globalAlpha = 1;
}
export function drawKaijuGround(ctx, e, s, now, opts = null) {
  const Fx = e?.kjFx; if (!Fx || e.dead) return false; // fallen: nothing of it is drawn on the ground (its frame sweeps the pools)
  const quiet = !!opts?.quiet, t = quiet ? 0 : now / 1000; S_ = s; OX = 0; OY = 0; ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const q of Fx.furrow) if (q.on) patchStrip(ctx, q, false, t, quiet);
  for (const q of Fx.scorch) if (q.on) patchStrip(ctx, q, true, t, quiet);
  for (const q of Fx.marks) { if (!q.on) continue; const k = q.total > 0 ? clamp01(1 - q.warn / q.total) : 1;
    if (q.kind === "lane") markLane(ctx, q, k); else if (q.kind === "sector" || q.kind === "cone") markSector(ctx, q, k); else if (q.kind === "arc") markSector(ctx, q, k, q.r3); else if (q.kind === "ring") markRing(ctx, q, k, q.r < 1 ? DANGER.arcEdge : null); }
  for (const q of Fx.zaps) { if (!q.on) continue; const c = scr(q.x, q.y, 0), cx = c.x, cy = c.y;
    if (!q.struck) { const k = clamp01(q.t / (q.warn || 1)); ctx.fillStyle = DANGER.arc; ctx.beginPath(); ctx.arc(cx, cy, U.zap.r * S_, 0, TAU); ctx.fill(); ctx.strokeStyle = DANGER.arcEdge; ctx.lineWidth = Math.max(1, S_ * .05); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, U.zap.r * S_ * (1 - .8 * k), 0, TAU); ctx.stroke(); }
    else { ctx.strokeStyle = A.arcCore; ctx.lineWidth = Math.max(2, S_ * .12); ctx.beginPath(); ctx.moveTo(cx, cy - S_ * 6); for (let i = 1; i <= 5; i++) ctx.lineTo(cx + (i % 2 ? 1 : -1) * S_ * .3 * (quiet ? 1 : Math.sin(t * 50 + i)), cy - S_ * 6 + i * S_ * 1.2); ctx.stroke();
      ctx.fillStyle = A.arc; ctx.globalAlpha = .6; ctx.beginPath(); ctx.arc(cx, cy, U.zap.r * S_, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; } }
  for (const q of Fx.bolts) { if (!q.on) continue; const c = scr(q.x, q.y, 1), cx = c.x, cy = c.y, tl = scr(q.x - Math.cos(q.a) * .9, q.y - Math.sin(q.a) * .9, 1.1);
    ctx.strokeStyle = A.arc; ctx.globalAlpha = .6; ctx.lineWidth = Math.max(2, S_ * .16); ctx.beginPath(); ctx.moveTo(tl.x, tl.y); ctx.lineTo(cx, cy); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = A.arcCore; ctx.beginPath(); ctx.arc(cx, cy, S_ * .2, 0, TAU); ctx.fill(); ctx.strokeStyle = A.arc; ctx.lineWidth = Math.max(1, S_ * .06); ctx.stroke();
    const sh = scr(q.x, q.y, 0); ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(sh.x, sh.y, S_ * .25, S_ * .12, 0, 0, TAU); ctx.fill(); }
  for (const q of Fx.cres) { if (!q.on) continue; const c = scr(q.x, q.y, .5), cx = c.x, cy = c.y, R = U.slash.half * S_;
    ctx.fillStyle = A.horn; ctx.globalAlpha = .85; ctx.beginPath(); ctx.arc(cx - Math.cos(q.a) * R * .6, cy - Math.sin(q.a) * R * .6, R, q.a - 1.2, q.a + 1.2); ctx.arc(cx - Math.cos(q.a) * R * 1.05, cy - Math.sin(q.a) * R * 1.05, R * .95, q.a + 1.05, q.a - 1.05, true); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = A.fireCore; ctx.lineWidth = Math.max(1, S_ * .05); ctx.stroke(); ctx.globalAlpha = 1; }
  for (const q of Fx.bursts) { if (!q.on) continue; const k = clamp01(q.t / (q.total || 1)), c = scr(q.x, q.y, 0), cx = c.x, cy = c.y;
    ctx.globalAlpha = 1 - k;
    if (q.kind === 2 || q.kind === 5) { ctx.strokeStyle = q.kind === 5 ? "#c9b48a" : A.ember; ctx.lineWidth = Math.max(1.5, S_ * (q.kind === 5 ? .07 : .14)); ctx.beginPath(); ctx.ellipse(cx, cy, q.r * S_ * (.3 + .7 * k), q.r * S_ * (.3 + .7 * k) * .7, 0, 0, TAU); ctx.stroke(); }
    else if (q.kind === 4) { ctx.fillStyle = A.arc; ctx.beginPath(); ctx.arc(cx, cy, q.r * S_ * (.5 + k), 0, TAU); ctx.fill(); }
    if (q.kind !== 4) { ctx.fillStyle = "#6a5a44"; for (let i = 0; i < 5; i++) { const a = i * 1.257 + q.x, d = q.r * S_ * (.4 + .6 * k); ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * .6 - k * S_ * .4, S_ * (.12 + .1 * (1 - k)), 0, TAU); ctx.fill(); } }
    ctx.globalAlpha = 1; }
  // the walking tremor's dust across the floor round it (seen whatever the shake setting)
  const quake = clamp01(Number(e.kjQuake) || 0);
  if (quake > .02) { ctx.fillStyle = "#8a7a60"; for (let i = 0; i < 14; i++) { const a = i * 2.399, d = 1.5 + (i * 7 % 11) * .55, c = scr(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 0); ctx.globalAlpha = .35 * quake; ctx.beginPath(); ctx.ellipse(c.x, c.y - (1 - quake) * S_ * .3, S_ * (.25 + .2 * (1 - quake)), S_ * .1, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
  ctx.restore(); return true;
}

// ---------------------------------------------------------------- Conduit Arc (its Echo): the arcs between foes, for CONDUIT_ARC.flash s
export function drawConduitArc(ctx, flash, s, now, quiet = false) {
  if (!Array.isArray(flash)) return false; let n = 0;
  for (const q of flash) { if (!q.on) continue; const age = (now - q.at) / 1000; if (!(age >= 0 && age < CONDUIT_ARC.flash)) continue; n++;
    const k = 1 - age / CONDUIT_ARC.flash, ax = q.x0 * s, ay = q.y0 * s, bx = q.x1 * s, by = q.y1 * s;
    ctx.save(); ctx.globalAlpha = k; ctx.lineCap = "round";
    for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? "#ffffff" : CONDUIT_ARC.color; ctx.lineWidth = Math.max(1, s * (pass ? .04 : .12)); ctx.beginPath(); ctx.moveTo(ax, ay);
      for (let i = 1; i < 6; i++) { const u = i / 6, j = quiet ? (i % 2 ? .4 : -.4) : Math.sin(now / 21 + i * 2.7); ctx.lineTo(ax + (bx - ax) * u - (by - ay) / (hyp(bx - ax, by - ay) || 1) * j * s * .25, ay + (by - ay) * u + (bx - ax) / (hyp(bx - ax, by - ay) || 1) * j * s * .25); }
      ctx.lineTo(bx, by); ctx.stroke(); }
    ctx.restore(); }
  return n > 0;
}
