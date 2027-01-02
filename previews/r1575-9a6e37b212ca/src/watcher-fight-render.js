// The Watcher's arc, step 7: drawing the Watcher and its fight (watcher-fight.ts); its three lives (Tim, 2026-12-30). Standard View
// draws both; Close View captures the floor marks (drawWatcherEffects runs with the rest of the ground effects) and shows the body by
// its fallback.
//
// The body (drawWatcherBody, from monster-render.ts BODY.listener for an actor flagged `watcherBoss`): a great almond eye hung over the
// pupil of the floor's sigil. Life I: shut while the lid is down or while it turns, then open. Life II: split along the stroke into two
// half-eyes orbiting the pupil. Life III: the Reader, the eye wide, the lid gone, the four tools of the sigil hanging under it on
// threads. Between lives it shudders shut, the stroke through it. The marks (drawWatcherEffects, drawn over the Dark so a telegraph is
// never hidden): its sounding ring, the pressure fields filling as they arm, the lid's fall (disc or outer ring) and the blink, the
// gaze along its line (thin while it follows, bright when it locks, then its sweep), the cuts, the quarter and the page about to fold
// and their creases, the sunder lines, the rim and the stroke cracking before they break, the writing lines, the Last Line's wash with
// its one blank place, and the shots it holds frozen. Screen space (drawWatcherScreen): the white fade as the page comes (none under
// reduced motion: a cut), and its boss bar with its three lives (I, II, III). Flat strokes and fills only: no gradients, nothing
// cached, nothing allocated but the paths; still under reduced motion. No Math.hypot.
import { DANGER } from "./monster-pack.js?v=r1575-9a6e37b212ca";
import { WATCHER_FIGHT } from "./watcher-fight.js?v=r1575-9a6e37b212ca";
import { drawSwordsman, drawSwordMarks } from "./watcher-sword-render.js?v=r1575-9a6e37b212ca";

const TAU = Math.PI * 2;
const INK = { lid: "#1c1530", lidEdge: "#8d7bd1", white: "#e9e2ff", iris: "#7a52c9", pupil: "#07040f", stroke: "#f3eaff", tool: "#b9a6e6", glow: "rgba(201,166,255,", ink: "#1b1530", reader: "#5e46a8", page: "rgba(255,250,236,", crack: "#5b3f9e" };
const ease = (k) => k * k * (3 - 2 * k);
function almond(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.moveTo(x - rx, y); ctx.quadraticCurveTo(x, y - ry * 2, x + rx, y); ctx.quadraticCurveTo(x, y + ry * 2, x - rx, y); ctx.closePath(); }
// Half an almond, cut along the stroke: `up` the upper half.
function halfAlmond(ctx, x, y, rx, ry, up) { ctx.beginPath(); ctx.moveTo(x - rx, y); ctx.quadraticCurveTo(x, y + (up ? -ry * 2 : ry * 2), x + rx, y); ctx.closePath(); }
function openEye(ctx, k, y, rx, ry, look, u) {
  almond(ctx, k, y, rx, ry); ctx.fillStyle = INK.white; ctx.fill();
  ctx.fillStyle = INK.iris; ctx.beginPath(); ctx.arc(k + look, y, ry * .95, 0, TAU); ctx.fill();
  ctx.fillStyle = INK.pupil; ctx.beginPath(); ctx.ellipse(k + look, y, ry * .28, ry * .7, 0, 0, TAU); ctx.fill();
}

// The ring of folded lids round the eye (life I): `n` lids, each a crescent folded back on itself, layered, turning slowly; `open`
// 0..1 how far they have opened out (the Reader's, life II, are fanned wide).
function lidRing(ctx, x, y, R, u, t, open, quiet, urge = 0) {
  const n = 8, turn = quiet ? 0 : t * (.12 + urge * .12);
  ctx.fillStyle = "#4a3a7c"; ctx.strokeStyle = INK.lidEdge; ctx.lineWidth = Math.max(1, u * .03); ctx.beginPath(); ctx.ellipse(x, y, R * (1.22 + open * .28), R * (1.22 + open * .28) * .62, 0, 0, TAU); ctx.fill(); ctx.stroke(); // the socket the lids fold back into: one organ, not loose petals
  ctx.fillStyle = "#5d4b94"; ctx.beginPath(); ctx.ellipse(x, y - R * .08, R * (1.05 + open * .22), R * (1.05 + open * .22) * .55, 0, 0, TAU); ctx.fill(); // its inner rim, lit from above
  for (let i = 0; i < n; i++) { const a = turn + i * TAU / n, ca = Math.cos(a), sa = Math.sin(a), r0 = R * (1.05 + open * .2), r1 = R * (1.5 + open * .3), wd = R * .42; // each a lid folded back: a broad crescent, its fold line
    ctx.beginPath(); ctx.moveTo(x + ca * r0 - sa * wd, y + (sa * r0 + ca * wd) * .62); ctx.quadraticCurveTo(x + ca * r1, y + sa * r1 * .62, x + ca * r0 + sa * wd, y + (sa * r0 - ca * wd) * .62);
    ctx.quadraticCurveTo(x + ca * (r0 * .6 + r1 * .4), y + sa * (r0 * .6 + r1 * .4) * .62, x + ca * r0 - sa * wd, y + (sa * r0 + ca * wd) * .62); ctx.closePath();
    ctx.fillStyle = i % 2 ? "#6e5aae" : "#7f6bc0"; ctx.fill(); ctx.strokeStyle = INK.lidEdge; ctx.lineWidth = Math.max(1, u * .025); ctx.stroke();
    ctx.strokeStyle = "#2a1f45"; ctx.lineWidth = Math.max(.8, u * .015); ctx.beginPath(); ctx.moveTo(x + ca * (r0 + R * .08), y + sa * (r0 + R * .08) * .62); ctx.lineTo(x + ca * (r1 - R * .12), y + sa * (r1 - R * .12) * .62); ctx.stroke(); }
}
// The four tools of the sigil hung under the eye like a mobile (the Reader): a bar, four threads, on each a tool (the lid, an arc; the
// eye, a ring with its pupil; the stroke, a rod; the tools, a hook), swaying out of step.
function mobile(ctx, x, y, R, u, t, quiet, drift = 0) {
  const top = y + R * 1.35, sway = quiet ? 0 : (Math.sin(t * .9) * .04 - Math.cos(drift) * .1) * u; // the tools hang back against its drift, then swing through (a pendulum's lag) ctx.strokeStyle = INK.reader; ctx.lineWidth = Math.max(1.2, u * .03);
  ctx.beginPath(); ctx.moveTo(x - R * .9, top); ctx.quadraticCurveTo(x, top - u * .08, x + R * .9, top); ctx.stroke();
  for (let i = 0; i < 4; i++) { const tx = x + (i - 1.5) * R * .58, len = u * (.32 + (i % 2) * .12), sw = (i % 2 ? sway : -sway) * (1 + i * .2), bot = top + len;
    ctx.strokeStyle = INK.reader; ctx.lineWidth = Math.max(1, u * .018); ctx.beginPath(); ctx.moveTo(tx, top); ctx.lineTo(tx + sw, bot); ctx.stroke();
    const bx = tx + sw; ctx.lineWidth = Math.max(1.4, u * .035); ctx.beginPath();
    if (i === 0) { ctx.arc(bx, bot + u * .07, u * .09, Math.PI * 1.05, TAU - .05); ctx.stroke(); ctx.beginPath(); for (let k = -2; k <= 2; k++) { ctx.moveTo(bx + k * u * .035, bot + u * .05); ctx.lineTo(bx + k * u * .038, bot + u * .1); } ctx.stroke(); }
    else if (i === 1) { ctx.arc(bx, bot + u * .08, u * .07, 0, TAU); ctx.stroke(); ctx.fillStyle = INK.pupil; ctx.beginPath(); ctx.arc(bx, bot + u * .08, u * .025, 0, TAU); ctx.fill(); }
    else if (i === 2) { ctx.moveTo(bx - u * .07, bot + u * .17); ctx.lineTo(bx + u * .07, bot + u * .01); ctx.stroke(); }
    else { ctx.moveTo(bx, bot); ctx.lineTo(bx, bot + u * .12); ctx.quadraticCurveTo(bx, bot + u * .18, bx - u * .06, bot + u * .16); ctx.stroke(); } }
}
// A reflection of the Wayfarer (life II's "her own tools"): a hooded walker's outline in glass, the eye's violet in it; nothing of the
// Listener's robe.
function drawReflection(ctx, q) {
  const { k, b, u, t, e } = q, quiet = !!e.reduceMotion, bob = quiet ? 0 : Math.sin(t * 3 + (e.x || 0)) * u * .02;
  ctx.save(); ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.beginPath(); ctx.ellipse(k, b, u * .22, u * .06, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = "rgba(214,204,255,.28)"; ctx.strokeStyle = "rgba(233,226,255,.8)"; ctx.lineWidth = Math.max(1, u * .03);
  ctx.beginPath(); ctx.moveTo(k - u * .2, b - u * .05); ctx.lineTo(k - u * .16, b - u * .55 + bob); ctx.quadraticCurveTo(k, b - u * 1.02 + bob, k + u * .16, b - u * .55 + bob); ctx.lineTo(k + u * .2, b - u * .05); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = INK.iris; ctx.beginPath(); ctx.ellipse(k, b - u * .66 + bob, u * .06, u * .035, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = "rgba(233,226,255,.55)"; ctx.beginPath(); ctx.moveTo(k + u * .2, b - u * .45 + bob); ctx.lineTo(k + u * .42, b - u * .7 + bob); ctx.stroke(); // its weapon, a line of light
  ctx.restore();
}

// The height of its card in Close View (tiles above its feet): each form's whole body, the Swordsman's raised blade included, so the
// card never cuts it (close-view.ts takes the taller of this and the actor's own).
const CARD = Object.freeze({ eye: 3.4, reader: 4, sword: 7.8 }); // (the Swordsman raised high by its hover, its float and its leap: 2026-12-31; the knee drop's height, 7.8)
export function watcherCardHeight(e) { const F = e?.watcherFight, life = Number(F?.life) || 1; return life >= 3 ? CARD.sword : life === 2 || F?.shift?.to === 2 ? CARD.reader : CARD.eye; }

export function drawWatcherBody(ctx, q) {
  const { k, b, u, t, e } = q; if (e.watcherReflection) return drawReflection(ctx, q);
  const F = e.watcherFight || null, life = F?.breath ? Number(F.life) || 1 : Number(F?.life) || 1, phase = F?.phase || "lid", quiet = !!e.reduceMotion, shift = F?.shift || null;
  // life III: the Swordsman (watcher-sword-render.ts); its last breath, on one knee; as it turns into it, the eye shut over a body forming
  if (life >= 3 && !(shift && shift.left > shift.total * .45)) { drawSwordsman(ctx, k, b, u, F, t, quiet, !!F?.breath); if (shift) { const a = Math.max(0, shift.left / (shift.total * .45)); ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = INK.page + ".9)"; ctx.beginPath(); ctx.ellipse(k, b - u, u * .6, u * 1.1, 0, 0, TAU); ctx.fill(); ctx.restore(); } return; }
  // how far open the eye is (Tim, 2026-12-31: every animation tight): shut while the lid is down and between lives; opening as the lid's
  // turn runs out (not a pop); closing through the blink's telegraph (the warning in the eye itself); a slit of a pupil once a gaze locks
  const reader = life === 2 || shift?.to === 2, turnK = F?.turn > 0 ? 1 - Math.max(0, Math.min(1, F.turn / WATCHER_FIGHT.turn)) : 1;
  let open = F?.breath ? 1 : shift || life === 1 && phase === "lid" ? 0 : ease(turnK); if (F?.blink && F.blink.total > 0) open = Math.min(open, ease(Math.max(0, F.blink.left / F.blink.total)));
  const shut = open < .06, locked = !!(F?.gaze && !(F.gaze.track > 0));
  // its charge (Tim, 2026-12-31: "more striking"): 0..1 as a gaze tracks toward its lock, 1 while locked and firing; 0 otherwise
  const G1 = life === 2 ? WATCHER_FIGHT.v2.two.gaze : WATCHER_FIGHT.v2.one.gaze, gz = F?.gaze, charge = !gz ? 0 : gz.sweep ? 1 : gz.track > 0 ? 1 - Math.max(0, gz.track / G1.track) : 1;
  const blinkK = F?.blink && F.blink.total > 0 ? 1 - Math.max(0, F.blink.left / F.blink.total) : 0;
  const y = b - u * (1.05 + (reader ? .35 : 0) + (quiet ? 0 : Math.sin(t * 1.3) * .04)), R = u * (reader ? .6 : .62), rx = R, ry = R * .42; // (kept inside its Close View card: the fanned lids and the glow stay within it)
  ctx.save(); ctx.lineCap = "round";
  ctx.fillStyle = INK.glow + (shut ? ".12)" : (.24 + .3 * charge).toFixed(3) + ")"); ctx.beginPath(); ctx.ellipse(k, y, R * (1.6 + .15 * charge), R * (1.2 + .1 * charge), 0, 0, TAU); ctx.fill(); // its glow, brighter as a gaze charges
  ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(k, b, u * .35, u * .09, 0, 0, TAU); ctx.fill(); // its shadow on the stones
  lidRing(ctx, k, y, R, u, t, reader ? 1 : shut ? 0 : Math.max(0, .35 + .4 * charge - .35 * ease(blinkK)), quiet, (gz ? 1.8 : 0) + blinkK * 3); // the lids flare open as a gaze charges, fold in as it blinks, and turn faster when it acts
  const j = shift && !quiet ? Math.sin(t * 40) * u * .02 : 0;
  if (shut) { // the lid down: heavy, folded over the eye, its lashes hanging
    almond(ctx, k + j, y, rx, ry * .55); ctx.fillStyle = INK.lid; ctx.fill(); ctx.strokeStyle = INK.lidEdge; ctx.lineWidth = Math.max(1.5, u * .05); ctx.stroke();
    ctx.strokeStyle = "#5e4f8f"; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(k + j - rx * .8, y - ry * .1); ctx.quadraticCurveTo(k + j, y - ry * .9, k + j + rx * .8, y - ry * .1); ctx.stroke(); // the fold of the lid
    ctx.strokeStyle = INK.lidEdge; ctx.lineWidth = Math.max(1.5, u * .04); ctx.beginPath(); for (let i = -3; i <= 3; i++) { const x = k + j + i * rx * .26; ctx.moveTo(x, y + ry * .45); ctx.lineTo(x + i * u * .015, y + ry * .45 + u * .1); } ctx.stroke();
    if (shift) { ctx.strokeStyle = INK.stroke; ctx.lineWidth = Math.max(1.5, u * .04); ctx.beginPath(); ctx.moveTo(k - rx * 1.3, y + ry * 1.6); ctx.lineTo(k + rx * 1.3, y - ry * 1.6); ctx.stroke(); }
  } else {
    const look = e.facing ? Math.max(-1, Math.min(1, Number(e.facing.x) || 0)) * rx * .25 : 0, lookY = e.facing ? Math.max(-1, Math.min(1, Number(e.facing.y) || 0)) * ry * .3 : 0;
    almond(ctx, k, y, rx, ry); ctx.fillStyle = INK.white; ctx.fill();
    ctx.save(); almond(ctx, k, y, rx, ry); ctx.clip();
    if (!reader) { const hurt = Math.max(0, 1 - (Number(e.hp) || 0) / (Number(e.maxHp) || 1)), vv = .35 + .45 * hurt + .2 * charge; ctx.strokeStyle = `rgba(150,40,110,${vv.toFixed(3)})`; ctx.lineWidth = Math.max(.7, u * .012); ctx.beginPath(); // its veins, from the corners in, redder as it is hurt and as it charges
      for (let i = 0; i < VEINS.length; i += 3) { const sd = VEINS[i], a = VEINS[i + 1], L = VEINS[i + 2], x0 = k + sd * rx * .98, y0 = y + a * ry * .5, x1 = x0 - sd * rx * L, y1 = y0 + a * ry * .35; ctx.moveTo(x0, y0); ctx.quadraticCurveTo((x0 + x1) / 2, y0 + a * ry * .6, x1, y1); ctx.moveTo((x0 + x1) / 2, (y0 + y1) / 2 + a * ry * .2); ctx.lineTo((x0 + x1) / 2 - sd * rx * .08, (y0 + y1) / 2 + a * ry * .55); } ctx.stroke(); }
    ctx.fillStyle = INK.iris; ctx.beginPath(); ctx.arc(k + look, y + lookY, ry * (reader ? 1.05 : .95), 0, TAU); ctx.fill();
    if (charge > 0) { ctx.fillStyle = `rgba(236,210,255,${(.5 * charge * (quiet ? .7 : .75 + .25 * Math.sin(t * 18))).toFixed(3)})`; ctx.beginPath(); ctx.arc(k + look, y + lookY, ry * .95 * (.4 + .5 * charge), 0, TAU); ctx.fill(); } // the light gathering in its iris
    ctx.strokeStyle = "#3a2470"; ctx.lineWidth = Math.max(1, u * .03); ctx.beginPath(); ctx.arc(k + look, y + lookY, ry * (reader ? 1.05 : .95), 0, TAU); ctx.stroke(); // the dark ring round the iris
    ctx.strokeStyle = "#9e7be0"; ctx.lineWidth = Math.max(.8, u * .012); ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i * TAU / 10; ctx.moveTo(k + look + Math.cos(a) * ry * .35, y + lookY + Math.sin(a) * ry * .35); ctx.lineTo(k + look + Math.cos(a) * ry * .9, y + lookY + Math.sin(a) * ry * .9); } ctx.stroke(); // the iris's grain
    ctx.fillStyle = INK.pupil; ctx.beginPath(); ctx.ellipse(k + look, y + lookY, ry * (locked ? .12 : gz ? .34 - .2 * charge : .26), ry * (locked ? .82 : .72), 0, 0, TAU); ctx.fill(); // wide as it finds her, narrowing to a slit as it locks
    ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.beginPath(); ctx.arc(k + look - ry * .3, y + lookY - ry * .35, ry * .12, 0, TAU); ctx.fill();
    ctx.restore();
    almond(ctx, k, y, rx, ry); ctx.strokeStyle = INK.lidEdge; ctx.lineWidth = Math.max(1.5, u * .05); ctx.stroke();
    if (open < 1) { const c = y - ry * 2 + ry * 2.05 * (1 - open) * 1.05; ctx.save(); almond(ctx, k, y, rx, ry); ctx.clip(); ctx.fillStyle = INK.lid; ctx.beginPath(); ctx.moveTo(k - rx * 1.1, y - ry * 2.2); ctx.lineTo(k + rx * 1.1, y - ry * 2.2); ctx.lineTo(k + rx * 1.1, y - ry * .2 + (c - y) * .3); ctx.quadraticCurveTo(k, c + ry * .6, k - rx * 1.1, y - ry * .2 + (c - y) * .3); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = INK.lidEdge; ctx.lineWidth = Math.max(1.5, u * .045); ctx.beginPath(); ctx.moveTo(k - rx * 1.1, y - ry * .2 + (c - y) * .3); ctx.quadraticCurveTo(k, c + ry * .6, k + rx * 1.1, y - ry * .2 + (c - y) * .3); ctx.stroke(); ctx.restore(); } // the lid coming down (or lifting)
    if (!reader) { ctx.fillStyle = INK.lid; ctx.beginPath(); ctx.moveTo(k - rx, y); ctx.quadraticCurveTo(k, y - ry * 2.1, k + rx, y); ctx.quadraticCurveTo(k, y - ry * 1.55, k - rx, y); ctx.fill(); } // its heavy upper lid, half down
  }
  if (reader) mobile(ctx, k, y, R, u, t, quiet, Number(F?.drift) || 0);
  ctx.restore();
}

// Its veins: [side (-1 left corner, 1 right), height (-1..1), length (share of the eye's half width)], fixed.
const VEINS = Object.freeze([-1, -.5, .45, -1, .1, .6, -1, .55, .4, 1, -.45, .5, 1, .05, .55, 1, .5, .42]);
// The marks' shapes (module functions: nothing made a frame).
function ring(ctx, q, cx, cy, radius, s) { if (!q) return; const k = 1 - Math.max(0, Math.min(1, q.left / (q.total || 1))); ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.arc(cx, cy, radius * s, 0, TAU); ctx.fill(); ctx.stroke(); ctx.strokeStyle = DANGER.hex; ctx.beginPath(); ctx.arc(cx, cy, radius * s * k, 0, TAU); ctx.stroke(); }
function half(ctx, pulse, x0, y0, x1, y1) { ctx.globalAlpha *= pulse; ctx.fillStyle = DANGER.fill; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); ctx.globalAlpha /= pulse; }
function crease(ctx, ax, ay, size, vertical, horizontal, w, s) { ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, w * s); ctx.beginPath(); if (vertical) { ctx.moveTo(ax, 0); ctx.lineTo(ax, size); } if (horizontal) { ctx.moveTo(0, ay + .05 * s); ctx.lineTo(size, ay + .05 * s); } ctx.stroke(); }
const DASH = [0, 0], NO_DASH = [];
function cracks(ctx, ax, ay, r0, r1, s, pulse) { ctx.fillStyle = DANGER.fill; ctx.beginPath(); ctx.arc(ax, ay, r0 * s, 0, TAU); ctx.arc(ax, ay, r1 * s, 0, TAU, true); ctx.fill("evenodd"); ctx.strokeStyle = INK.crack; ctx.globalAlpha *= pulse; ctx.lineWidth = Math.max(1.5, s * .07); DASH[0] = s * .35; DASH[1] = s * .25; ctx.setLineDash(DASH); for (let r = r1; r < r0; r += .5) { ctx.beginPath(); ctx.arc(ax, ay, r * s, 0, TAU); ctx.stroke(); } ctx.setLineDash(NO_DASH); ctx.globalAlpha /= pulse; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.arc(ax, ay, r1 * s, 0, TAU); ctx.stroke(); }

// The fight's marks in world space (s pixels a tile), for every Watcher here.
export function drawWatcherEffects(ctx, enemies, s, now, quiet = false) {
  const X = WATCHER_FIGHT, V = X.v2, A = X.arena;
  for (const e of enemies || []) {
    if (!e.watcherBoss || e.dead) continue; const F = e.watcherFight; if (!F) continue;
    const cx = (e.x + .5) * s, cy = (e.y + .45) * s, ax = (A.centre.x + .5) * s, ay = (A.centre.y + .45) * s, pulse = quiet ? 1 : .6 + .4 * Math.abs(Math.sin(now / 120)); ctx.save(); ctx.lineCap = "round";
    if (F.ring?.on) { ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(2, V.one.sounding.width * s * .6); ctx.beginPath(); ctx.arc(cx, cy, F.ring.r * s, 0, TAU); ctx.stroke(); ctx.strokeStyle = INK.glow + ".45)"; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.arc(cx, cy, Math.max(0, F.ring.r - .5) * s, 0, TAU); ctx.stroke(); }
    for (const f of F.fields || []) { const k = 1 - Math.max(0, Math.min(1, f.left / (f.total || 1))), r = V.one.fields.radius * s;
      ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.arc(f.x * s, f.y * s, r, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = DANGER.fillStrong; ctx.beginPath(); ctx.arc(f.x * s, f.y * s, r * k, 0, TAU); ctx.fill(); }
    if (F.fall) { const Fa = V.one.fall; if (F.fall.outer) { const k = 1 - Math.max(0, Math.min(1, F.fall.left / (F.fall.total || 1))); ctx.fillStyle = DANGER.fill; ctx.beginPath(); ctx.arc(cx, cy, Fa.outer * s, 0, TAU); ctx.arc(cx, cy, Fa.inner * s, 0, TAU, true); ctx.fill("evenodd"); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.arc(cx, cy, Fa.inner * s, 0, TAU); ctx.stroke(); ctx.strokeStyle = DANGER.hex; ctx.beginPath(); ctx.arc(cx, cy, (Fa.outer - (Fa.outer - Fa.inner) * k) * s, 0, TAU); ctx.stroke(); } else ring(ctx, F.fall, cx, cy, Fa.inner, s); }
    ring(ctx, F.blink, cx, cy, X.blink.radius, s);
    for (let i = 0; i < 1; i++) {
      const g = F.gaze, G = F.life === 2 ? V.two.gaze : V.one.gaze; if (!g) continue; const ox = (Number.isFinite(g.ox) ? g.ox : e.x + .5) * s, oy = (Number.isFinite(g.oy) ? g.oy : e.y + .45) * s, L = G.length * s;
      if (g.sweep) { const a = g.sweep.a, k = Math.max(0, Math.min(1, g.sweep.left / G.sweep.time)); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(a) * L, oy + Math.sin(a) * L); // the gaze cutting: a beam of its light, swinging on
        ctx.strokeStyle = INK.glow + (.35 * (.5 + .5 * k)).toFixed(3) + ")"; ctx.lineWidth = Math.max(3, G.width * s * 1.6); ctx.stroke(); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(2, G.width * s * .7); ctx.stroke();
        ctx.strokeStyle = quiet ? INK.white : `rgba(255,246,255,${(.7 + .3 * Math.sin(now / 30)).toFixed(3)})`; ctx.lineWidth = Math.max(1, G.width * s * .25); ctx.stroke(); continue; }
      const dx = g.x * s - ox, dy = g.y * s - oy, m = Math.sqrt(dx * dx + dy * dy) || 1, locked = !(g.track > 0), k = locked ? 1 : 1 - Math.max(0, g.track / G.track), ux = dx / m, uy = dy / m;
      // tracking: its line thickening as it charges, and a sight closing on her; locked: the band it will cut, its edge bright, closing in
      ctx.strokeStyle = DANGER.fill; ctx.lineWidth = Math.max(1, G.width * s * (locked ? 1 : .25 + .55 * k)); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + ux * L, oy + uy * L); ctx.stroke();
      ctx.strokeStyle = locked ? DANGER.hex : DANGER.edge; ctx.lineWidth = Math.max(1, s * (locked ? .1 + .12 * (1 - Math.max(0, g.lock / G.lock)) : .05)); ctx.stroke();
      if (!locked) { const tx = g.x * s, ty = g.y * s, r = s * (1.4 - .8 * k); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.arc(tx, ty, r, 0, TAU); for (let q = 0; q < 4; q++) { const a = q * Math.PI / 2 + (quiet ? 0 : now / 900); ctx.moveTo(tx + Math.cos(a) * r * .6, ty + Math.sin(a) * r * .6); ctx.lineTo(tx + Math.cos(a) * r * 1.3, ty + Math.sin(a) * r * 1.3); } ctx.stroke(); }
    }
    if (F.fold) { const qx = F.fold.q & 1, qy = F.fold.q >> 1, mx = (A.centre.x + .5) * s, my = (A.centre.y + .5) * s; half(ctx, pulse, qx ? mx : 0, qy ? my : 0, qx ? A.size * s : mx, qy ? A.size * s : my); crease(ctx, ax, ay, A.size * s, true, true, V.three.quarter.crease, s); }
    if (F.pfold) { const q = F.pfold, mx = (A.centre.x + .5) * s, my = (A.centre.y + .5) * s; if (q.axis === "x") half(ctx, pulse, q.side > 0 ? mx : 0, 0, q.side > 0 ? A.size * s : mx, A.size * s); else half(ctx, pulse, 0, q.side > 0 ? my : 0, A.size * s, q.side > 0 ? A.size * s : my); crease(ctx, ax, ay, A.size * s, q.axis === "x", q.axis === "y", V.three.fold.crease, s); }
    if (F.sunder?.left > 0) { const S = V.two.sunder, inner = V.floor.sunder.inner, k = 1 - Math.max(0, Math.min(1, F.sunder.left / (F.sunder.total || 1)));
      for (let i = 0; i < F.sunder.n; i++) { const ux = Math.cos(F.sunder.a[i]), uy = Math.sin(F.sunder.a[i]); ctx.strokeStyle = DANGER.fill; ctx.lineWidth = Math.max(2, S.width * s); ctx.beginPath(); ctx.moveTo(ax + ux * inner * s, ay + uy * inner * s); ctx.lineTo(ax + ux * S.reach * s, ay + uy * S.reach * s); ctx.stroke(); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06 + k * s * .2); ctx.stroke(); } }
    // cracking before a break: the rim's next step, and the stroke as life II begins
    if (F.rimCrack) { const R = V.floor.rim, k = F.rimCrack.k; cracks(ctx, ax, ay, k > 1 ? R[k - 2] : A.radius, R[k - 1], s, pulse); }
    if (F.shift?.to === 2) { const sx = V.floor.slash[0], sy = V.floor.slash[1], m = Math.sqrt(sx * sx + sy * sy), ux = sx / m, uy = sy / m, L = A.radius * s; ctx.strokeStyle = INK.crack; ctx.globalAlpha *= pulse; ctx.lineWidth = Math.max(1, s * .08); DASH[0] = s * .4; DASH[1] = s * .2; ctx.setLineDash(DASH);
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(ax + ux * V.floor.iris * s * side, ay + uy * V.floor.iris * s * side); ctx.lineTo(ax + ux * L * side, ay + uy * L * side); ctx.stroke(); } ctx.setLineDash(NO_DASH); ctx.globalAlpha /= pulse; }
    for (const q of F.ink || []) { if (!q.on) continue; const y = q.y * s;
      if (q.left > 0) { ctx.strokeStyle = DANGER.fill; ctx.lineWidth = Math.max(2, V.two.ink.width * s); ctx.beginPath(); ctx.moveTo(q.x0 * s, y); ctx.lineTo(q.x1 * s, y); ctx.stroke(); continue; }
      ctx.strokeStyle = INK.ink; ctx.lineWidth = Math.max(2, V.two.ink.width * s * .7); ctx.beginPath(); ctx.moveTo(q.x0 * s, y); ctx.lineTo(q.head * s, y); ctx.stroke(); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.stroke(); }
    if (F.last) { const L = V.three.last, k = 1 - Math.max(0, Math.min(1, F.last.left / (F.last.total || 1))), P = V.page;
      ctx.fillStyle = `rgba(255,80,190,${(.1 + .22 * k).toFixed(3)})`; ctx.beginPath(); ctx.rect(P.x0 * s, P.y0 * s, (P.x1 - P.x0 + 1) * s, (P.y1 - P.y0 + 1) * s); ctx.arc(F.last.x * s, F.last.y * s, L.blank * s, 0, TAU, true); ctx.fill("evenodd");
      ctx.strokeStyle = "#fffdf4"; ctx.lineWidth = Math.max(2, s * .1); ctx.beginPath(); ctx.arc(F.last.x * s, F.last.y * s, L.blank * s, 0, TAU); ctx.stroke(); }
    if (F.life >= 3 && !F.breath) drawSwordMarks(ctx, e, F, s, now, quiet, V.page); // the Swordsman's telegraphs, beams, rings, blades and waves
    if (F.frozen?.length) { ctx.fillStyle = INK.white; ctx.strokeStyle = INK.iris; ctx.lineWidth = 1; for (const q of F.frozen) { ctx.beginPath(); ctx.arc(q.x * s, q.y * s, Math.max(2, s * .12), 0, TAU); ctx.fill(); ctx.stroke(); } }
    ctx.restore();
  }
}

// Screen space (renderer.ts, beside the other meters): the white fade as the page comes (a cut under reduced motion: nothing drawn),
// and its boss bar, top centre under the status panel: its name and its life's, the bar, and its three lives as I, II, III (spent, now, to come).
const ROMAN = ["I", "II", "III"];
const WATCHER_METER = Object.freeze({ top: 86 }); // below the status panel (top left) and the compass, so neither hides it
export function drawWatcherScreen(ctx, g, w, h, now, quiet = false) {
  const m = g?.watcherMeter?.(); if (!m) return; const e = g.enemies.find((q) => q.watcherBoss && !q.dead), F = e?.watcherFight;
  if (F?.fade && !quiet) { const k = 1 - Math.abs(2 * Math.max(0, Math.min(1, F.fade.left / (F.fade.total || 1))) - 1); ctx.save(); ctx.fillStyle = INK.page + k.toFixed(3) + ")"; ctx.fillRect(0, 0, w, h); ctx.restore(); }
  const bw = Math.min(240, w * .56), bx = (w - bw) / 2, by = WATCHER_METER.top, k = Math.max(0, Math.min(1, m.hp / m.maxHp));
  ctx.save(); ctx.fillStyle = "#0a0610c0"; ctx.fillRect(bx - 2, by - 2, bw + 4, 10);
  ctx.fillStyle = m.shifting ? `rgba(233,226,255,${quiet ? .8 : .55 + .35 * Math.sin(now / 90)})` : m.breath ? "#e9e2ff" : "#a36bff"; ctx.fillRect(bx, by, bw * (m.shifting ? 1 : k), 6);
  ctx.strokeStyle = "#ffffff40"; ctx.lineWidth = 1; ctx.strokeRect(bx - .5, by - .5, bw + 1, 7);
  ctx.font = "bold 10px sans-serif"; ctx.textAlign = "center"; ctx.fillStyle = "#f2e6ff"; ctx.strokeStyle = "#000c"; ctx.lineWidth = 3;
  const label = `${m.name.toUpperCase()} · ${m.title}`; ctx.strokeText(label, w / 2, by + 20); ctx.fillText(label, w / 2, by + 20);
  for (let i = 0; i < m.lives; i++) { // its lives: a pip each, spent ones dark, the one now lit
    const x = bx + bw + 10 + i * 18, y = by + 3, now_ = i + 1 === m.life, spent = i + 1 < m.life;
    ctx.fillStyle = spent ? "#2a2236" : now_ ? "#e9e2ff" : "#6a5a8a"; ctx.beginPath(); ctx.moveTo(x, y - 6); ctx.lineTo(x + 6, y); ctx.lineTo(x, y + 6); ctx.lineTo(x - 6, y); ctx.closePath(); ctx.fill(); ctx.strokeStyle = "#000a"; ctx.lineWidth = 1; ctx.stroke();
    ctx.font = "bold 7px sans-serif"; ctx.fillStyle = spent ? "#6a5a8a" : "#1c1530"; ctx.fillText(ROMAN[i] || "", x, y + 2.5);
  }
  ctx.restore();
}

// The Watcher's arc, step 10: what the Mantle shows (watcher-mantle.ts), drawn with the ground effects (and captured with them in Close
// View): a small open eye over each foe and hidden way it senses (the game's pool, `marks.n` in use, at most WATCHER_MANTLE.caps.marks),
// and the shots it holds frozen round the Wayfarer. Flat strokes and fills; nothing allocated but the paths; still under reduced motion.
export function drawMantleSight(ctx, marks, frozen, s, now, quiet = false) {
  const n = Number(marks?.n) || 0, r = Math.max(3, s * .22) * (quiet ? 1 : .85 + .15 * Math.sin(now / 260));
  if (!n && !(Array.isArray(frozen) && frozen.length)) return;
  ctx.save(); ctx.lineWidth = Math.max(1, s * .05);
  for (let i = 0; i < n; i++) {
    const q = marks[i], x = q.x * s, y = (q.y - .95) * s, way = q.kind === "way";
    almond(ctx, x, y, r, r * .42); ctx.fillStyle = INK.white; ctx.fill(); ctx.strokeStyle = way ? INK.tool : INK.lidEdge; ctx.stroke();
    ctx.fillStyle = way ? INK.tool : INK.iris; ctx.beginPath(); ctx.arc(x, y, r * .36, 0, TAU); ctx.fill();
    ctx.fillStyle = INK.pupil; ctx.beginPath(); ctx.arc(x, y, r * .15, 0, TAU); ctx.fill();
  }
  if (Array.isArray(frozen) && frozen.length) { ctx.fillStyle = INK.white; ctx.strokeStyle = INK.iris; ctx.lineWidth = 1; for (const q of frozen) { ctx.beginPath(); ctx.arc(q.x * s, q.y * s, Math.max(2, s * .1), 0, TAU); ctx.fill(); ctx.stroke(); } }
  ctx.restore();
}
