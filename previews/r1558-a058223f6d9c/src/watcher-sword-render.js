// Drawing the Watcher's last life, the Swordsman (watcher-sword.ts), in Standard View (Close View shows the same drawing on its
// billboard: close-view-beasts.ts keeps the Watcher off the Listener's rig). An original figure: tall and thin, old, sinew and long
// bone, grey-violet skin, a loincloth of undyed cloth and nothing else, its face a single lidless eye (the Watcher, wearing a body),
// a crude iron cleaver nicked along its edge, its grip wrapped in cloth. Pose from the fight (`sw.pose`, set in place each frame):
// `lift` the blade raised (1 overhead, -1 driven down), `lean` the body's tilt, `crouch` the knees, `swing` the arm thrown through,
// `spin` a full circle, `trail` the blade's arc behind it, `walk` the stride, `dir` its facing. Anticipation (the blade drawn back as
// a move winds up), follow-through (the arm carried past), cloth moving with the body and the wind of the blade. Its marks (world
// space): every telegraph and what it set loose. Flat fills and strokes, nothing cached, nothing allocated but the paths; still
// under reduced motion (no sway, no trails' flicker). No Math.hypot.
import { DANGER } from "./monster-pack.js?v=r1558-a058223f6d9c";
import { WATCHER_SWORD } from "./watcher-sword.js?v=r1558-a058223f6d9c";

const TAU = Math.PI * 2, S = WATCHER_SWORD;
export const SWORD_INK = Object.freeze({ skin: "#9d93ad", skinDark: "#6c6380", sinew: "#4f4762", cloth: "#d9cfb6", clothDark: "#a89a7c", clothEdge: "#7a6d55",
  iron: "#5d5a60", ironEdge: "#a9a4ad", rust: "#7b5a44", wrap: "#c9bb98", eye: "#efe9ff", iris: "#7a52c9", pupil: "#0b0614", trail: "rgba(233,226,255,", ghost: "rgba(198,182,255," });

// The blade, from the hand at (0, 0) along +x, `L` long: a rough cleaver, wider toward its end, three nicks, a cloth-wrapped grip.
function cleaver(ctx, L, u, quiet, ghost = 0) {
  const g = Math.max(.5, u * .02), w0 = u * .07, w1 = u * .12;
  if (!ghost) { ctx.fillStyle = SWORD_INK.wrap; ctx.fillRect(-u * .14, -u * .035, u * .16, u * .07); ctx.strokeStyle = SWORD_INK.clothEdge; ctx.lineWidth = g; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-u * .12 + i * u * .05, -u * .035); ctx.lineTo(-u * .1 + i * u * .05, u * .035); ctx.stroke(); } }
  ctx.beginPath(); ctx.moveTo(u * .02, -w0); ctx.lineTo(L * .55, -w0 * 1.05); ctx.lineTo(L * .9, -w1); ctx.lineTo(L, -w1 * .6); ctx.lineTo(L * .98, w1 * .4);
  ctx.lineTo(L * .8, w0 * .9); ctx.lineTo(L * .74, w0 * .5); ctx.lineTo(L * .68, w0 * .95); ctx.lineTo(L * .45, w0 * .9); ctx.lineTo(L * .4, w0 * .45); ctx.lineTo(L * .35, w0 * .9); ctx.lineTo(u * .02, w0); ctx.closePath(); // the nicks along its edge
  ctx.fillStyle = ghost ? SWORD_INK.ghost + (.55 * ghost).toFixed(3) + ")" : SWORD_INK.iron; ctx.fill();
  ctx.strokeStyle = ghost ? "rgba(94,70,168," + (.9 * ghost).toFixed(3) + ")" : SWORD_INK.ironEdge; ctx.lineWidth = ghost ? Math.max(1, g * 1.6) : g; ctx.stroke();
  if (ghost) { ctx.strokeStyle = "rgba(255,255,255," + (.7 * ghost).toFixed(3) + ")"; ctx.lineWidth = g; ctx.beginPath(); ctx.moveTo(L * .1, -w0 * .4); ctx.lineTo(L * .88, -w1 * .55); ctx.stroke(); ctx.fillStyle = "rgba(94,70,168," + (.8 * ghost).toFixed(3) + ")"; ctx.fillRect(-u * .14, -u * .03, u * .16, u * .06); } // its edge's light, and the grip's wrap
  if (!ghost) { ctx.fillStyle = SWORD_INK.rust; ctx.globalAlpha *= .6; ctx.fillRect(L * .5, -w0 * .6, L * .12, w0 * .5); ctx.fillRect(L * .2, w0 * .1, L * .08, w0 * .5); ctx.globalAlpha /= .6; }
}

// A limb from (ax, ay) to (bx, by) through a joint bent out by `bend` (pixels, to its left), `w0` thick at its root and `w1` at its end:
// a filled, tapered shape (two quads), so the figure has mass, not sticks.
function limb(ctx, ax, ay, bx, by, bend, w0, w1, fill, edge, lw) {
  const mx = (ax + bx) / 2, my = (ay + by) / 2, dx = bx - ax, dy = by - ay, m = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / m, ny = dx / m, jx = mx + nx * bend, jy = my + ny * bend, wj = (w0 + w1) / 2;
  ctx.beginPath(); ctx.moveTo(ax + nx * w0, ay + ny * w0); ctx.lineTo(jx + nx * wj, jy + ny * wj); ctx.lineTo(bx + nx * w1, by + ny * w1); ctx.lineTo(bx - nx * w1, by - ny * w1); ctx.lineTo(jx - nx * wj, jy - ny * wj); ctx.lineTo(ax - nx * w0, ay - ny * w0); ctx.closePath();
  ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = edge; ctx.lineWidth = lw; ctx.stroke(); JOINT.x = jx; JOINT.y = jy;
}
const JOINT = { x: 0, y: 0 };
// The Swordsman's body at (k, b) (its feet), `u` its size in pixels; `F` the fight, `t` seconds, `quiet` reduced motion, `rest` on one
// knee (its long rest in the flurry, or its last breath).
export function drawSwordsman(ctx, k, b, u, F, t, quiet, rest = false) {
  const sw = F?.sw, P = sw?.pose || REST_POSE, dir = P.dir < 0 ? -1 : 1, kneel = rest || (sw?.rest > 0) ? 1 : 0, crouch = Math.max(0, Math.min(1, P.crouch)) * .8, H = u * 2.5 * (1 - crouch * .12 - kneel * .22), lean = Math.max(-1, Math.min(1, P.lean)) * .22;
  const breathe = quiet ? 0 : Math.sin(t * (kneel ? 3.2 : 1.6)) * u * (kneel ? .03 : .012), stride = quiet || kneel ? 0 : Math.sin((P.walk || 0) * Math.PI * 2) * u * .1, lw = Math.max(.8, u * .02);
  ctx.save(); ctx.translate(k, b); ctx.scale(dir, 1); ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(0, 0, u * .55, u * .13, 0, 0, TAU); ctx.fill(); // its shadow
  const hipY = -H * .47, hipX = lean * H * .18, neckY = -H * .85 + breathe, neckX = hipX + lean * H * .55 + u * .07 /* an old man's stoop: the neck carried forward */, knee = u * (.1 + crouch * .16);
  // the legs: long, bare, sinew; the far leg in shadow; the knees out as it crouches; feet wrapped in strips of the same cloth
  const farFoot = kneel ? -u * .38 : -u * .17 + stride * 1.4, nearFoot = kneel ? u * .3 : u * .2 - stride * 1.4;
  limb(ctx, hipX - u * .08, hipY, farFoot, kneel ? -u * .02 : 0, -(knee + u * .04), u * .075, u * .05, SWORD_INK.skinDark, SWORD_INK.sinew, lw);
  ctx.fillStyle = SWORD_INK.clothDark; ctx.fillRect(farFoot - u * .08, -u * .06, u * .16, u * .06);
  if (kneel) limb(ctx, hipX + u * .08, hipY, u * .05, -u * .02, u * .25, u * .085, u * .055, SWORD_INK.skin, SWORD_INK.sinew, lw); // the knee down
  else limb(ctx, hipX + u * .08, hipY, nearFoot, 0, knee, u * .085, u * .055, SWORD_INK.skin, SWORD_INK.sinew, lw);
  ctx.fillStyle = SWORD_INK.cloth; ctx.fillRect((kneel ? u * .05 : nearFoot) - u * .08, -u * .06, u * .16, u * .06);
  // the torso: a long, narrow trunk, broad at the bone of the shoulders, the belly drawn in; ribs, and the shade down its far side
  const shX = neckX, shY = neckY + u * .1, sW = u * .26, wW = u * .14;
  ctx.beginPath(); ctx.moveTo(shX - sW, shY); ctx.quadraticCurveTo(shX - sW * .9, (shY + hipY) * .5 + u * .05, hipX - wW, hipY); ctx.lineTo(hipX + wW, hipY); ctx.quadraticCurveTo(shX + sW * .8, (shY + hipY) * .5, shX + sW, shY); ctx.quadraticCurveTo(shX, shY - u * .07, shX - sW, shY); ctx.closePath();
  ctx.fillStyle = SWORD_INK.skin; ctx.fill(); ctx.strokeStyle = SWORD_INK.sinew; ctx.lineWidth = lw; ctx.stroke();
  ctx.save(); ctx.clip(); ctx.fillStyle = SWORD_INK.skinDark; ctx.globalAlpha *= .55; ctx.fillRect(shX - sW * 1.2, shY - u * .1, sW * .55, hipY - shY + u * .2); ctx.restore();
  ctx.strokeStyle = SWORD_INK.sinew; ctx.lineWidth = Math.max(.6, u * .014); for (let i = 0; i < 4; i++) { const f = .18 + i * .11, y = shY + (hipY - shY) * f, x = shX + (hipX - shX) * f, half = sW * (1 - f * .5) * .7; ctx.beginPath(); ctx.moveTo(x - half, y - u * .01); ctx.quadraticCurveTo(x, y + u * .035, x + half, y - u * .01); ctx.stroke(); }
  ctx.beginPath(); ctx.moveTo(shX - sW * .2, shY + u * .02); ctx.lineTo(shX, shY + u * .1); ctx.lineTo(shX + sW * .2, shY + u * .02); ctx.stroke(); // the collarbones
  // the loincloth: a rope at the hips, the wrap, and a long fall of undyed cloth that lags its lean and lifts in the blade's wind
  const wind = quiet ? 0 : Math.sin(t * 3.1) * .25 + (P.swing + P.spin) * .7, flap = -lean * H * .35 - (wind + stride * 3 / u) * u * .14;
  ctx.fillStyle = SWORD_INK.cloth; ctx.beginPath(); ctx.moveTo(hipX - wW * 1.15, hipY - u * .05); ctx.lineTo(hipX + wW * 1.15, hipY - u * .05); ctx.lineTo(hipX + wW * 1.05, hipY + u * .07); ctx.lineTo(hipX - wW * 1.05, hipY + u * .07); ctx.closePath(); ctx.fill(); ctx.strokeStyle = SWORD_INK.clothEdge; ctx.lineWidth = lw; ctx.stroke();
  ctx.strokeStyle = SWORD_INK.rust; ctx.lineWidth = Math.max(1, u * .025); ctx.beginPath(); ctx.moveTo(hipX - wW * 1.15, hipY - u * .03); ctx.lineTo(hipX + wW * 1.15, hipY - u * .03); ctx.moveTo(hipX + wW * .7, hipY - u * .03); ctx.lineTo(hipX + wW * .9 + flap * .3, hipY + u * .18); ctx.stroke(); // its rope, and the knot's end
  ctx.beginPath(); ctx.moveTo(hipX - u * .1, hipY + u * .06); ctx.lineTo(hipX + u * .1, hipY + u * .06); ctx.quadraticCurveTo(hipX + u * .09 + flap * .5, hipY + u * .34, hipX + u * .04 + flap, hipY + u * .52); ctx.lineTo(hipX - u * .07 + flap, hipY + u * .47); ctx.quadraticCurveTo(hipX - u * .1 + flap * .4, hipY + u * .25, hipX - u * .1, hipY + u * .06); ctx.closePath();
  ctx.fillStyle = SWORD_INK.clothDark; ctx.fill(); ctx.strokeStyle = SWORD_INK.clothEdge; ctx.lineWidth = lw; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hipX - u * .02, hipY + u * .1); ctx.quadraticCurveTo(hipX + flap * .5, hipY + u * .3, hipX - u * .01 + flap * .8, hipY + u * .45); ctx.stroke(); // a fold down it
  // the head: long and bowed, bald on its crown, grey hair to the shoulders and a long beard that moves; its face one lidless eye
  const hx = neckX + lean * u * .22, hy = neckY - u * .17; ctx.fillStyle = SWORD_INK.skin; ctx.beginPath(); ctx.ellipse(hx, hy, u * .12, u * .16, lean * .8, 0, TAU); ctx.fill(); ctx.strokeStyle = SWORD_INK.sinew; ctx.lineWidth = lw; ctx.stroke();
  ctx.strokeStyle = "#d8d2de"; ctx.lineWidth = Math.max(.7, u * .016); for (let i = 0; i < 5; i++) { const sx = hx - u * .1 + i * u * .025; ctx.beginPath(); ctx.moveTo(sx, hy - u * .06); ctx.quadraticCurveTo(sx - u * .08 - flap * .2, hy + u * .1, sx - u * .12 - flap * .25, hy + u * .26 + i * u * .02); ctx.stroke(); }
  ctx.fillStyle = "#cfc8d6"; ctx.beginPath(); ctx.moveTo(hx - u * .06, hy + u * .08); ctx.quadraticCurveTo(hx + u * .02 - flap * .15, hy + u * .42, hx + u * .04 - flap * .3, hy + u * .5); ctx.quadraticCurveTo(hx + u * .08, hy + u * .3, hx + u * .1, hy + u * .07); ctx.closePath(); ctx.fill(); // the beard
  ctx.fillStyle = SWORD_INK.eye; ctx.beginPath(); ctx.ellipse(hx + u * .04, hy - u * .02, u * .065, u * .045, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = SWORD_INK.iris; ctx.lineWidth = lw; ctx.stroke();
  ctx.fillStyle = SWORD_INK.iris; ctx.beginPath(); ctx.arc(hx + u * .05, hy - u * .02, u * .028, 0, TAU); ctx.fill(); ctx.fillStyle = SWORD_INK.pupil; ctx.beginPath(); ctx.arc(hx + u * .05, hy - u * .02, u * .012, 0, TAU); ctx.fill();
  // the arms: the far one loose (it steadies the blade on a two-handed cut), the sword arm by the pose; the blade from its hand
  const lift = Math.max(-1, Math.min(1, P.lift)), swing = Math.max(0, Math.min(1, P.swing)), armL = u * .62;
  const armA = kneel ? 1.15 : -Math.PI / 2 * lift + (swing > 0 ? (1 - swing) * .4 - swing * 1.1 : .55), hand = HAND; hand.x = shX + sW * .8 + Math.cos(armA) * armL; hand.y = shY + Math.sin(armA) * armL;
  limb(ctx, shX - sW * .8, shY, shX - sW * .9 - u * .05 + flap * .08, shY + u * .62, -u * .08, u * .05, u * .04, SWORD_INK.skinDark, SWORD_INK.sinew, lw);
  if (!quiet && (P.trail > 0 || P.spin > 0)) { const a = Math.max(P.trail, P.spin); ctx.strokeStyle = SWORD_INK.trail + (.5 * a).toFixed(3) + ")"; ctx.lineWidth = Math.max(3, u * .2 * a); ctx.beginPath(); // the blade's trail
    if (P.spin > 0) ctx.ellipse(hipX, hipY, u * 1.6, u * .55, 0, 0, TAU); else ctx.arc(shX + sW * .8, shY, armL + u * 1.3, armA - 2, armA); ctx.stroke();
    ctx.strokeStyle = SWORD_INK.trail + (.85 * a).toFixed(3) + ")"; ctx.lineWidth = Math.max(1, u * .04); ctx.stroke(); }
  const bladeA = lift < -.5 ? Math.PI * .5 : kneel ? armA + .7 : armA - .25, L = u * 1.55; // driven down into the page when planted; leaning on it, kneeling
  ctx.save(); ctx.translate(hand.x, hand.y); ctx.rotate(bladeA); cleaver(ctx, L, u * 1.35, quiet);
  if (P.swing > .82 || P.spin > .9) { const k = Math.max(P.swing, P.spin); ctx.strokeStyle = "rgba(255,248,236," + (quiet ? .7 : k).toFixed(3) + ")"; ctx.lineWidth = Math.max(1.5, u * .05); ctx.beginPath(); // the impact frame: a starburst where the edge struck
    for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + .3, r0 = u * .12, r1 = u * (.3 + (i % 2) * .15) * k; ctx.moveTo(L + Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(L + Math.cos(a) * r1, Math.sin(a) * r1); } ctx.stroke(); }
  ctx.restore();
  limb(ctx, shX + sW * .8, shY, hand.x, hand.y, u * .06, u * .06, u * .045, SWORD_INK.skin, SWORD_INK.sinew, lw);
  ctx.restore();
}
const HAND = { x: 0, y: 0 };
const REST_POSE = Object.freeze({ blade: .6, lift: 0, lean: 0, swing: 0, spin: 0, crouch: 0, dir: 1, trail: 0, walk: 0 });

// Its marks in world space (s pixels a tile): every telegraph, then what it set loose. `e` the Watcher, `F` its fight.
export function drawSwordMarks(ctx, e, F, s, now, quiet, page) {
  const sw = F?.sw; if (!sw) return; const x = (e.x + .5) * s, y = (e.y + .45) * s, pulse = quiet ? 1 : .6 + .4 * Math.abs(Math.sin(now / 110));
  ctx.save(); ctx.lineCap = "round";
  const T = sw.t;
  switch (sw.id) {
    case "lunge": { const L = S.lunge;
      if (sw.phase === "windup") { telegraphPoint(ctx, sw.ax * s, sw.ay * s, s, T / L.windup); break; }
      if (sw.phase === "beat") { if (!sw.h1) ringMark(ctx, x, y, L.r1 * s, s, Math.min(1, T / L.beat)); else if (!sw.h2) ringMark(ctx, x, y, L.r2 * s, s, Math.min(1, (T - L.beat) / L.gap2)); } break; }
    case "beams": if (sw.phase === "windup") fanMark(ctx, x, y, Math.atan2(sw.ay * s - y, sw.ax * s - x), s, T / S.beams.windup); break;
    case "clap": if (sw.phase === "windup") ringMark(ctx, x, y, s * .8, s, T / S.clap.windup); break;
    case "blades": if (sw.phase === "windup") { ctx.strokeStyle = SWORD_INK.ghost + (.6 * pulse).toFixed(3) + ")"; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.arc(x, y, S.blades.ring * s, 0, TAU); ctx.stroke(); } break;
    case "cross": if (sw.phase === "tele") { const L = S.cross.length / 2 * s, k = Math.min(1, T / S.cross.telegraph), ux = Math.cos(sw.a), uy = Math.sin(sw.a); lineMark(ctx, sw.ax * s - ux * L, sw.ay * s - uy * L, sw.ax * s + ux * L, sw.ay * s + uy * L, S.cross.width * s, s, k); lineMark(ctx, sw.ax * s + uy * L, sw.ay * s - ux * L, sw.ax * s - uy * L, sw.ay * s + ux * L, S.cross.width * s, s, k); } break;
    case "sunder": if (sw.phase === "tele") { const U = S.sunder, k = Math.min(1, T / U.telegraph); for (let i = 0; i < sw.ln; i++) { const ux = Math.cos(sw.lines[i]), uy = Math.sin(sw.lines[i]); lineMark(ctx, sw.bx * s + ux * U.inner * s, sw.by * s + uy * U.inner * s, sw.bx * s + ux * U.reach * s, sw.by * s + uy * U.reach * s, U.width * s, s, k); } } break;
    case "feint": { const Fe = S.feint;
      if (sw.phase === "windup") { const a = sw.pose.dir > 0 ? 0 : Math.PI; ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, Fe.reach * s, a - .7, a + .7); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      if (sw.phase === "thrust") { const dx = sw.ax * s - x, dy = sw.ay * s - y, m = Math.sqrt(dx * dx + dy * dy) || 1; lineMark(ctx, x, y, x + dx / m * Fe.len * s, y + dy / m * Fe.len * s, Fe.width * s, s, Math.min(1, T / Fe.thrust)); } break; }
    case "stance": { const St = S.stance; if (sw.phase === "hold") { ctx.setLineDash(DASH_ON); ctx.strokeStyle = SWORD_INK.ghost + ".55)"; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.arc(x, y, St.r * s, 0, TAU); ctx.stroke(); ctx.setLineDash(DASH_OFF); }
      if (sw.phase === "tell") ringMark(ctx, x, y, St.r * s, s, Math.min(1, T / St.tell)); break; }
    case "whirl": { const Wh = S.whirl; if (sw.phase === "dash") telegraphPoint(ctx, sw.ax * s, sw.ay * s, s, Math.min(1, T / Wh.dash));
      if (sw.phase === "tell") { ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, Wh.r * s, sw.a - Wh.arc / 2, sw.a + Wh.arc / 2); ctx.closePath(); ctx.fill(); ctx.stroke(); } break; }
    case "plant": if (sw.phase === "windup") { ringMark(ctx, x, y, S.plant.ring * s, s, T / S.plant.windup); if (page) for (let ry = page.y0 + page.rule - 1 + .82; ry < page.y1 - page.foot + 1; ry += page.rule) { ctx.strokeStyle = DANGER.fill; ctx.lineWidth = Math.max(1, s * .2); ctx.beginPath(); ctx.moveTo(page.x0 * s, ry * s); ctx.lineTo((page.x1 + 1) * s, ry * s); ctx.stroke(); } } break;
  }
  // what it set loose
  for (const q of sw.beams) { if (!q.on) continue; const a = Math.atan2(q.dy, q.dx), hang = q.hang > 0 && !q.ret, glow = hang ? pulse : 1;
    ctx.save(); ctx.translate(q.x * s, q.y * s); ctx.rotate(q.ret ? a + Math.PI : a); ctx.strokeStyle = hang ? DANGER.hex : SWORD_INK.trail + ".85)"; ctx.lineWidth = Math.max(2, s * .16 * glow); ctx.beginPath(); ctx.arc(-s * .35, 0, s * .55, -1.1, 1.1); ctx.stroke();
    ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .05); ctx.stroke(); ctx.restore(); }
  for (let i = 0; i < 2; i++) { const q = sw.rings[i]; if (!q.on) continue; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(2, S.clap.width * s * .7); ctx.beginPath(); ctx.arc(q.x * s, q.y * s, q.r * s, 0, TAU); ctx.stroke(); ctx.strokeStyle = i ? SWORD_INK.ghost + ".6)" : SWORD_INK.trail + ".6)"; ctx.lineWidth = Math.max(1, s * .05); ctx.stroke(); }
  if (sw.rings[0].on && sw.rings[1].on && sw.rings[0].dir < 0) { const r = (sw.rings[0].r + sw.rings[1].r) / 2; ctx.fillStyle = DANGER.fill; ctx.beginPath(); ctx.arc(sw.rings[0].x * s, sw.rings[0].y * s, (r + S.clap.burst) * s, 0, TAU); ctx.arc(sw.rings[0].x * s, sw.rings[0].y * s, Math.max(0, r - S.clap.burst) * s, 0, TAU, true); ctx.fill("evenodd"); } // where they will meet
  if (sw.burst.on) { const B = sw.burst, k = Math.max(0, B.left / S.clap.burstLife); ctx.fillStyle = `rgba(255,236,250,${(.65 * k).toFixed(3)})`; ctx.beginPath(); ctx.arc(B.x * s, B.y * s, (B.r + S.clap.burst) * s, 0, TAU); ctx.arc(B.x * s, B.y * s, Math.max(0, B.r - S.clap.burst) * s, 0, TAU, true); ctx.fill("evenodd"); }
  for (const q of sw.blades) { if (!q.on) continue; const M = q.mode ? S.blades[q.mode] : null, k = M ? Math.min(1, q.t / M.tele) : 0, fade = Math.min(1, q.life / 1.2);
    if (q.mode === "spin") ringMark(ctx, q.x * s, q.y * s, M.r * s, s, k);
    else if (M) { const dx = q.ax - q.x, dy = q.ay - q.y, m = Math.sqrt(dx * dx + dy * dy) || 1; lineMark(ctx, q.x * s, q.y * s, (q.x + dx / m * M.len) * s, (q.y + dy / m * M.len) * s, M.width * s, s, k); }
    const ang = q.stuck > 0 ? Math.PI / 2 : q.mode === "spin" ? q.t * 14 : q.mode ? Math.atan2(q.ay - q.y, q.ax - q.x) : q.a;
    ctx.fillStyle = "rgba(40,24,80," + (.22 * fade).toFixed(3) + ")"; ctx.beginPath(); ctx.ellipse(q.x * s, q.y * s + s * .1, s * .45, s * .13, 0, 0, TAU); ctx.fill(); // where it hovers
    const hover = q.stuck > 0 ? s * .6 : s * (.45 + (quiet ? 0 : Math.sin(now / 260 + q.a) * .08));
    ctx.save(); ctx.translate(q.x * s, q.y * s - hover); ctx.rotate(ang); cleaver(ctx, s * 1.4, s * 1.2, quiet, fade); ctx.restore(); }
  if (sw.waves.on && page) { const Wv = sw.waves; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(2, s * .22); ctx.beginPath();
    for (let ry = page.y0 + page.rule - 1 + .82; ry < page.y1 - page.foot + 1; ry += page.rule) for (const sg of SIDES) { const hx = (Wv.x + sg * Wv.r) * s; ctx.moveTo(hx - sg * s * .9, ry * s); ctx.lineTo(hx, ry * s); } ctx.stroke(); }
  ctx.restore();
}
const SIDES = Object.freeze([-1, 1]), DASH_ON = [6, 5], DASH_OFF = [];
// A point it is about to land on: a closing ring and a cross.
function telegraphPoint(ctx, x, y, s, k) { k = Math.max(0, Math.min(1, k)); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.arc(x, y, s * (1.2 - .6 * k), 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - s * .4, y); ctx.lineTo(x + s * .4, y); ctx.moveTo(x, y - s * .4); ctx.lineTo(x, y + s * .4); ctx.stroke(); }
// A disc about to be struck: filled, its edge, and a ring closing on its edge as the blow comes.
function ringMark(ctx, x, y, r, s, k) { k = Math.max(0, Math.min(1, k)); ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.strokeStyle = DANGER.hex; ctx.beginPath(); ctx.arc(x, y, r * k, 0, TAU); ctx.stroke(); }
// A line about to be cut: its band, and its edge thickening as the blow comes.
function lineMark(ctx, ax, ay, bx, by, w, s, k) { ctx.strokeStyle = DANGER.fill; ctx.lineWidth = Math.max(2, w); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06 + Math.max(0, Math.min(1, k)) * s * .2); ctx.stroke(); }
// The fan the beams will fly along.
function fanMark(ctx, x, y, a, s, k) { const B = S.beams, n = B.count[1], L = s * 4; ctx.strokeStyle = DANGER.fill; ctx.lineWidth = Math.max(2, B.width * s); ctx.beginPath(); for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * B.spread; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(b) * L, y + Math.sin(b) * L); } ctx.stroke(); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .05 + Math.max(0, Math.min(1, k)) * s * .12); ctx.stroke(); }
