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
import { DANGER } from "./monster-pack.ts";
import { WATCHER_FIGHT, watcherHalves } from "./watcher-fight.ts";

const TAU = Math.PI * 2;
const INK = { lid: "#1c1530", lidEdge: "#8d7bd1", white: "#e9e2ff", iris: "#7a52c9", pupil: "#07040f", stroke: "#f3eaff", tool: "#b9a6e6", glow: "rgba(201,166,255,", ink: "#1b1530", reader: "#5e46a8", page: "rgba(255,250,236,", crack: "#5b3f9e" };
function almond(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.moveTo(x - rx, y); ctx.quadraticCurveTo(x, y - ry * 2, x + rx, y); ctx.quadraticCurveTo(x, y + ry * 2, x - rx, y); ctx.closePath(); }
// Half an almond, cut along the stroke: `up` the upper half.
function halfAlmond(ctx, x, y, rx, ry, up) { ctx.beginPath(); ctx.moveTo(x - rx, y); ctx.quadraticCurveTo(x, y + (up ? -ry * 2 : ry * 2), x + rx, y); ctx.closePath(); }
function openEye(ctx, k, y, rx, ry, look, u) {
  almond(ctx, k, y, rx, ry); ctx.fillStyle = INK.white; ctx.fill();
  ctx.fillStyle = INK.iris; ctx.beginPath(); ctx.arc(k + look, y, ry * .95, 0, TAU); ctx.fill();
  ctx.fillStyle = INK.pupil; ctx.beginPath(); ctx.ellipse(k + look, y, ry * .28, ry * .7, 0, 0, TAU); ctx.fill();
}

export function drawWatcherBody(ctx, q) {
  const { k, b, u, t, e } = q, F = e.watcherFight || null, life = F?.breath ? 1 : Number(F?.life) || 1, phase = F?.phase || "lid", quiet = !!e.reduceMotion;
  const shifting = !!F?.shift, shut = !F?.breath && (shifting || life === 1 && (phase === "lid" || F?.turn > 0));
  const y = b - u * (1 + (quiet ? 0 : Math.sin(t * 1.3) * .04)), rx = u * .62, ry = u * .26, look = e.facing ? Math.max(-1, Math.min(1, Number(e.facing.x) || 0)) * rx * .25 : 0;
  ctx.save();
  ctx.fillStyle = INK.glow + (shut ? ".10)" : ".22)"); ctx.beginPath(); ctx.ellipse(k, y, rx * 1.5, ry * 2.6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(k, b, u * .35, u * .09, 0, 0, TAU); ctx.fill(); // its shadow on the stones
  ctx.strokeStyle = INK.lidEdge; ctx.lineWidth = Math.max(1.5, u * .05);
  if (shut) { // the lid down: a heavy curve, its lashes hanging (shuddering, the stroke through it, as it turns between lives)
    const j = shifting && !quiet ? Math.sin(t * 40) * u * .02 : 0;
    almond(ctx, k + j, y, rx, ry * .55); ctx.fillStyle = INK.lid; ctx.fill(); ctx.stroke();
    ctx.beginPath(); for (let i = -3; i <= 3; i++) { const x = k + j + i * rx * .26; ctx.moveTo(x, y + ry * .45); ctx.lineTo(x + i * u * .015, y + ry * .45 + u * .1); } ctx.stroke();
    if (shifting) { ctx.strokeStyle = INK.stroke; ctx.lineWidth = Math.max(1.5, u * .04); ctx.beginPath(); ctx.moveTo(k - rx * 1.3, y + ry * 1.6); ctx.lineTo(k + rx * 1.3, y - ry * 1.6); ctx.stroke(); }
  } else if (life === 2) { // the Stroke: two half-eyes orbiting the pupil
    watcherHalves(F, ORIGIN, HA, HB);
    for (let i = 0; i < 2; i++) {
      const h = i ? HB : HA, up = !i, hx = k + h.x * u * .8, hy = y + h.y * u * .8; halfAlmond(ctx, hx, hy, rx * .8, ry * .9, up); ctx.fillStyle = INK.white; ctx.fill(); ctx.stroke();
      ctx.save(); halfAlmond(ctx, hx, hy, rx * .8, ry * .9, up); ctx.clip(); ctx.fillStyle = INK.iris; ctx.beginPath(); ctx.arc(hx + look * .6, hy, ry * .8, 0, TAU); ctx.fill(); ctx.fillStyle = INK.pupil; ctx.beginPath(); ctx.ellipse(hx + look * .6, hy, ry * .24, ry * .6, 0, 0, TAU); ctx.fill(); ctx.restore();
    }
    ctx.strokeStyle = INK.stroke; ctx.lineWidth = Math.max(1, u * .03); ctx.beginPath(); ctx.moveTo(k - rx * 1.4, y + ry * 1.7); ctx.lineTo(k + rx * 1.4, y - ry * 1.7); ctx.stroke();
  } else if (life === 3) { // the Reader: the eye wide, no lid, the tools hanging under it
    const R = rx * 1.2, Ry = ry * 1.55; ctx.fillStyle = INK.glow + ".3)"; ctx.beginPath(); ctx.ellipse(k, y, R * 1.35, Ry * 2.2, 0, 0, TAU); ctx.fill();
    openEye(ctx, k, y, R, Ry, look, u);
    ctx.strokeStyle = INK.reader; ctx.lineWidth = Math.max(1.2, u * .025); const sway = quiet ? 0 : Math.sin(t * .9) * u * .03;
    for (let i = 0; i < 4; i++) { // threads, and on each a tool: the lid (an arc), the eye (a ring), the stroke (a line), the tools (a hook)
      const x = k + (i - 1.5) * R * .5, top = y + Ry * 1.6, bot = top + u * (.28 + (i % 2) * .1) + (i % 2 ? sway : -sway);
      ctx.beginPath(); ctx.moveTo(x, top); ctx.lineTo(x, bot); ctx.stroke(); ctx.beginPath();
      if (i === 0) ctx.arc(x, bot + u * .05, u * .07, Math.PI, TAU); else if (i === 1) ctx.arc(x, bot + u * .06, u * .05, 0, TAU); else if (i === 2) { ctx.moveTo(x - u * .06, bot + u * .1); ctx.lineTo(x + u * .06, bot); } else { ctx.moveTo(x, bot); ctx.lineTo(x, bot + u * .09); ctx.lineTo(x - u * .05, bot + u * .12); }
      ctx.stroke();
    }
  } else { openEye(ctx, k, y, rx, ry, look, u); almond(ctx, k, y, rx, ry); ctx.strokeStyle = INK.lidEdge; ctx.stroke(); }
  ctx.restore();
}
const HA = { x: 0, y: 0 }, HB = { x: 0, y: 0 }, ORIGIN = Object.freeze({ x: 0, y: 0 });

// The marks' shapes (module functions: nothing made a frame).
function ring(ctx, q, cx, cy, radius, s) { if (!q) return; const k = 1 - Math.max(0, Math.min(1, q.left / (q.total || 1))); ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.arc(cx, cy, radius * s, 0, TAU); ctx.fill(); ctx.stroke(); ctx.strokeStyle = DANGER.hex; ctx.beginPath(); ctx.arc(cx, cy, radius * s * k, 0, TAU); ctx.stroke(); }
function cutLine(ctx, x, y, ux, uy, L, k, s) { ctx.strokeStyle = DANGER.fill; ctx.lineWidth = Math.max(2, s); ctx.beginPath(); ctx.moveTo(x - ux * L, y - uy * L); ctx.lineTo(x + ux * L, y + uy * L); ctx.stroke(); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06 + k * s * .2); ctx.stroke(); }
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
    for (let i = 0; i < 2; i++) {
      const g = i ? F.gaze2 : F.gaze, G = i || F.life === 2 ? V.two.gaze : F.life === 3 ? V.three.gaze : V.one.gaze; if (!g) continue; const ox = (Number.isFinite(g.ox) ? g.ox : e.x + .5) * s, oy = (Number.isFinite(g.oy) ? g.oy : e.y + .45) * s, L = G.length * s;
      if (g.sweep) { const a = g.sweep.a; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(2, G.width * s); ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + Math.cos(a) * L, oy + Math.sin(a) * L); ctx.stroke(); continue; }
      const dx = g.x * s - ox, dy = g.y * s - oy, m = Math.sqrt(dx * dx + dy * dy) || 1, locked = !(g.track > 0);
      ctx.strokeStyle = locked ? DANGER.edge : DANGER.fill; ctx.lineWidth = locked ? Math.max(2, G.width * s) : Math.max(1, s * .08);
      ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(ox + dx / m * L, oy + dy / m * L); ctx.stroke();
    }
    if (F.cut) { const c = F.cut, L = (F.cut.cross ? V.two.cross.length : 26) / 2 * s, k = 1 - Math.max(0, Math.min(1, c.left / (c.total || 1)));
      cutLine(ctx, c.x * s, c.y * s, c.dx, c.dy, L, k, s); if (c.cross) cutLine(ctx, c.x * s, c.y * s, -c.dy, c.dx, L, k, s); }
    if (F.fold) { const qx = F.fold.q & 1, qy = F.fold.q >> 1, mx = (A.centre.x + .5) * s, my = (A.centre.y + .5) * s; half(ctx, pulse, qx ? mx : 0, qy ? my : 0, qx ? A.size * s : mx, qy ? A.size * s : my); if (F.life === 2) crease(ctx, ax, ay, A.size * s, true, true, V.two.fold.crease, s); }
    if (F.pfold) { const q = F.pfold, mx = (A.centre.x + .5) * s, my = (A.centre.y + .5) * s; if (q.axis === "x") half(ctx, pulse, q.side > 0 ? mx : 0, 0, q.side > 0 ? A.size * s : mx, A.size * s); else half(ctx, pulse, 0, q.side > 0 ? my : 0, A.size * s, q.side > 0 ? A.size * s : my); crease(ctx, ax, ay, A.size * s, q.axis === "x", q.axis === "y", V.three.fold.crease, s); }
    if (F.sunder?.left > 0) { const S = V.two.sunder, inner = V.floor.sunder.inner, k = 1 - Math.max(0, Math.min(1, F.sunder.left / (F.sunder.total || 1)));
      for (let i = 0; i < F.sunder.n; i++) { const ux = Math.cos(F.sunder.a[i]), uy = Math.sin(F.sunder.a[i]); ctx.strokeStyle = DANGER.fill; ctx.lineWidth = Math.max(2, S.width * s); ctx.beginPath(); ctx.moveTo(ax + ux * inner * s, ay + uy * inner * s); ctx.lineTo(ax + ux * S.reach * s, ay + uy * S.reach * s); ctx.stroke(); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06 + k * s * .2); ctx.stroke(); } }
    // cracking before a break: the rim's next step, and the stroke as life II begins
    if (F.rimCrack) { const R = V.floor.rim, k = F.rimCrack.k; cracks(ctx, ax, ay, k > 1 ? R[k - 2] : A.radius, R[k - 1], s, pulse); }
    if (F.shift?.to === 2) { const sx = V.floor.slash[0], sy = V.floor.slash[1], m = Math.sqrt(sx * sx + sy * sy), ux = sx / m, uy = sy / m, L = A.radius * s; ctx.strokeStyle = INK.crack; ctx.globalAlpha *= pulse; ctx.lineWidth = Math.max(1, s * .08); DASH[0] = s * .4; DASH[1] = s * .2; ctx.setLineDash(DASH);
      for (const side of [-1, 1]) { ctx.beginPath(); ctx.moveTo(ax + ux * V.floor.iris * s * side, ay + uy * V.floor.iris * s * side); ctx.lineTo(ax + ux * L * side, ay + uy * L * side); ctx.stroke(); } ctx.setLineDash(NO_DASH); ctx.globalAlpha /= pulse; }
    for (const q of F.ink || []) { if (!q.on) continue; const y = q.y * s;
      if (q.left > 0) { ctx.strokeStyle = DANGER.fill; ctx.lineWidth = Math.max(2, V.three.ink.width * s); ctx.beginPath(); ctx.moveTo(q.x0 * s, y); ctx.lineTo(q.x1 * s, y); ctx.stroke(); continue; }
      ctx.strokeStyle = INK.ink; ctx.lineWidth = Math.max(2, V.three.ink.width * s * .7); ctx.beginPath(); ctx.moveTo(q.x0 * s, y); ctx.lineTo(q.head * s, y); ctx.stroke(); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.stroke(); }
    if (F.last) { const L = V.three.last, k = 1 - Math.max(0, Math.min(1, F.last.left / (F.last.total || 1))), P = V.page;
      ctx.fillStyle = `rgba(255,80,190,${(.1 + .22 * k).toFixed(3)})`; ctx.beginPath(); ctx.rect(P.x0 * s, P.y0 * s, (P.x1 - P.x0 + 1) * s, (P.y1 - P.y0 + 1) * s); ctx.arc(F.last.x * s, F.last.y * s, L.blank * s, 0, TAU, true); ctx.fill("evenodd");
      ctx.strokeStyle = "#fffdf4"; ctx.lineWidth = Math.max(2, s * .1); ctx.beginPath(); ctx.arc(F.last.x * s, F.last.y * s, L.blank * s, 0, TAU); ctx.stroke(); }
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
