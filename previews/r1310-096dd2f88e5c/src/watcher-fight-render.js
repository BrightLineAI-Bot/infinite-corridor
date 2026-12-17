// The Watcher's arc, step 7: drawing the Watcher and its fight (watcher-fight.ts). Standard View draws both; Close View captures the
// floor marks (drawWatcherEffects runs with the rest of the ground effects) and shows the body by its fallback.
//
// The body (drawWatcherBody, from monster-render.ts BODY.listener for an actor flagged `watcherBoss`): a great almond eye hung over the
// pupil of the floor's sigil. Shut while the lid is down or while it turns; open in the eye's phase; a stroke laid through it in the
// slash's; small tools hung under it in the tools'. The marks (drawWatcherEffects, drawn over the Dark so a telegraph is never hidden):
// the rings of sound it gives in the dark, the pressure fields filling as they arm, the lid's fall and the blink as rings round it, the
// gaze along its line (thin while it follows, bright when it locks), the slash across the floor, the quarter about to fold, and the
// shots it holds frozen. Flat strokes and fills only: no gradients, nothing cached, nothing allocated but the paths; still under
// reduced motion. No Math.hypot.
import { DANGER } from "./monster-pack.js?v=r1310-096dd2f88e5c";
import { WATCHER_FIGHT } from "./watcher-fight.js?v=r1310-096dd2f88e5c";

const TAU = Math.PI * 2;
const INK = { lid: "#1c1530", lidEdge: "#8d7bd1", white: "#e9e2ff", iris: "#7a52c9", pupil: "#07040f", stroke: "#f3eaff", tool: "#b9a6e6", glow: "rgba(201,166,255," };
function almond(ctx, x, y, rx, ry) { ctx.beginPath(); ctx.moveTo(x - rx, y); ctx.quadraticCurveTo(x, y - ry * 2, x + rx, y); ctx.quadraticCurveTo(x, y + ry * 2, x - rx, y); ctx.closePath(); }

export function drawWatcherBody(ctx, q) {
  const { k, b, u, t, e } = q, F = e.watcherFight || null, phase = F?.phase || "lid", shut = phase === "lid" || (F?.turn > 0), quiet = !!e.reduceMotion;
  const y = b - u * (1 + (quiet ? 0 : Math.sin(t * 1.3) * .04)), rx = u * .62, ry = u * .26;
  ctx.save();
  ctx.fillStyle = INK.glow + (shut ? ".10)" : ".22)"); ctx.beginPath(); ctx.ellipse(k, y, rx * 1.5, ry * 2.6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(k, b, u * .35, u * .09, 0, 0, TAU); ctx.fill(); // its shadow on the stones
  if (shut) { // the lid down: a heavy curve, its lashes hanging
    almond(ctx, k, y, rx, ry * .55); ctx.fillStyle = INK.lid; ctx.fill(); ctx.strokeStyle = INK.lidEdge; ctx.lineWidth = Math.max(1.5, u * .05); ctx.stroke();
    ctx.beginPath(); for (let i = -3; i <= 3; i++) { const x = k + i * rx * .26; ctx.moveTo(x, y + ry * .45); ctx.lineTo(x + i * u * .015, y + ry * .45 + u * .1); } ctx.stroke();
  } else {
    almond(ctx, k, y, rx, ry); ctx.fillStyle = INK.white; ctx.fill();
    const look = e.facing ? Math.max(-1, Math.min(1, Number(e.facing.x) || 0)) * rx * .25 : 0;
    ctx.fillStyle = INK.iris; ctx.beginPath(); ctx.arc(k + look, y, ry * .95, 0, TAU); ctx.fill();
    ctx.fillStyle = INK.pupil; ctx.beginPath(); ctx.ellipse(k + look, y, ry * .28, ry * .7, 0, 0, TAU); ctx.fill();
    almond(ctx, k, y, rx, ry); ctx.strokeStyle = INK.lidEdge; ctx.lineWidth = Math.max(1.5, u * .05); ctx.stroke();
  }
  if (phase === "slash" || phase === "tools") { ctx.strokeStyle = INK.stroke; ctx.lineWidth = Math.max(1.5, u * .04); ctx.beginPath(); ctx.moveTo(k - rx * 1.3, y + ry * 1.6); ctx.lineTo(k + rx * 1.3, y - ry * 1.6); ctx.stroke(); }
  if (phase === "tools") { ctx.strokeStyle = INK.tool; ctx.lineWidth = Math.max(1, u * .035); ctx.beginPath(); ctx.moveTo(k - u * .1, y + ry * 2.2); ctx.lineTo(k + u * .05, y + ry * 2.9); ctx.lineTo(k - u * .02, y + ry * 3.4); ctx.moveTo(k + u * .1, y + ry * 2.4); ctx.lineTo(k + u * .1, y + ry * 2.9); ctx.stroke(); }
  ctx.restore();
}

// The fight's marks in world space (s pixels a tile), for every Watcher here.
export function drawWatcherEffects(ctx, enemies, s, now, quiet = false) {
  const X = WATCHER_FIGHT;
  for (const e of enemies || []) {
    if (!e.watcherBoss || e.dead) continue; const F = e.watcherFight; if (!F) continue;
    const cx = (e.x + .5) * s, cy = (e.y + .45) * s; ctx.save(); ctx.lineCap = "round";
    if (F.phase === "lid" && !(F.turn > 0)) { // its sound in the dark: a ring going out from where it is
      const k = 1 - Math.max(0, Math.min(1, (Number(F.sound) || 0) / X.lid.sound)); ctx.strokeStyle = INK.glow + (.55 * (1 - k)).toFixed(3) + ")"; ctx.lineWidth = Math.max(1, s * .06);
      ctx.beginPath(); ctx.arc(cx, cy, s * (.6 + k * 5.5), 0, TAU); ctx.stroke(); if (!quiet) { ctx.beginPath(); ctx.arc(cx, cy, s * (.4 + k * 3), 0, TAU); ctx.stroke(); }
    }
    for (const f of F.fields || []) { const k = 1 - Math.max(0, Math.min(1, f.left / (f.total || 1))), r = X.lid.fields.radius * s;
      ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.arc(f.x * s, f.y * s, r, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = DANGER.fillStrong; ctx.beginPath(); ctx.arc(f.x * s, f.y * s, r * k, 0, TAU); ctx.fill(); }
    const ring = (q, radius) => { if (!q) return; const k = 1 - Math.max(0, Math.min(1, q.left / (q.total || 1))); ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.arc(cx, cy, radius * s, 0, TAU); ctx.fill(); ctx.stroke(); ctx.strokeStyle = DANGER.hex; ctx.beginPath(); ctx.arc(cx, cy, radius * s * k, 0, TAU); ctx.stroke(); };
    ring(F.fall, X.lid.fall.radius); ring(F.blink, X.blink.radius);
    if (F.gaze) { const g = F.gaze, dx = g.x * s - cx, dy = g.y * s - cy, m = Math.sqrt(dx * dx + dy * dy) || 1, L = X.eye.gaze.length * s, locked = !(g.track > 0);
      ctx.strokeStyle = locked ? DANGER.edge : DANGER.fill; ctx.lineWidth = locked ? Math.max(2, X.eye.gaze.width * s) : Math.max(1, s * .08);
      ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + dx / m * L, cy + dy / m * L); ctx.stroke(); }
    if (F.cut) { const c = F.cut, L = X.slash.cut.length / 2 * s, k = 1 - Math.max(0, Math.min(1, c.left / (c.total || 1)));
      ctx.strokeStyle = DANGER.fill; ctx.lineWidth = Math.max(2, X.slash.cut.width * s); ctx.beginPath(); ctx.moveTo(c.x * s - c.dx * L, c.y * s - c.dy * L); ctx.lineTo(c.x * s + c.dx * L, c.y * s + c.dy * L); ctx.stroke();
      ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06 + k * s * .2); ctx.stroke(); }
    if (F.fold) { const qx = F.fold.q & 1, qy = F.fold.q >> 1, x0 = qx ? (X.arena.centre.x + .5) * s : 0, y0 = qy ? (X.arena.centre.y + .5) * s : 0, x1 = qx ? X.arena.size * s : (X.arena.centre.x + .5) * s, y1 = qy ? X.arena.size * s : (X.arena.centre.y + .5) * s;
      const blink = quiet ? 1 : .6 + .4 * Math.abs(Math.sin(now / 120)); ctx.globalAlpha *= blink; ctx.fillStyle = DANGER.fill; ctx.fillRect(x0, y0, x1 - x0, y1 - y0); ctx.globalAlpha /= blink; }
    if (F.frozen?.length) { ctx.fillStyle = INK.white; ctx.strokeStyle = INK.iris; ctx.lineWidth = 1; for (const q of F.frozen) { ctx.beginPath(); ctx.arc(q.x * s, q.y * s, Math.max(2, s * .12), 0, TAU); ctx.fill(); ctx.stroke(); } }
    ctx.restore();
  }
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
