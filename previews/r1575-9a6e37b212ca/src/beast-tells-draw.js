// Beast tells, drawn (2027-01-01, stage 2: split out of beast-tells.ts). The one drawing path for every warning of where a blow will land:
// a world beast's pool of tells (drawBeastTells), one tell on its own (drawTell: the ordinary monsters' and the pack bosses' warnings,
// tells-minor.ts), and the paint of a projectile's shot lane (shotLanePaint: the renderer's lanes ahead of a legacy shooter's volley, in
// the same palette and by the same progress rule). THE LOOK is beast-tells.js?v=r1575-9a6e37b212ca's (its header): a damage tell is the game's one warning
// pink, its fill strengthens at `strongAt` of its lead and its edge goes hot at `hotAt`, a second fill grows from its root to its whole
// shape as it lands; a heavy blow's edge is wider and doubled; a minor one (an ordinary monster's) a little thinner; a pull or push is
// pale waves; a zone a dashed edge only. Reduced motion (`quiet`): nothing moves with the clock; the growth toward impact stays. A kind
// whose row names a `style` is drawn in that style's colours (drawStyledTell: the Rendhorn's storm bolts, red and black).
//
// Also drawWarnAt: one warning circle given in pixels (the hazards of owners that draw in pixels).
// Imports only the contract (beast-tells.ts). Nothing here allocates per frame: the shot lane paints are made once, at load.
import { BEAST_TELLS, BEAST_TELL_KINDS, tellProgress, freshTell } from "./beast-tells.js?v=r1575-9a6e37b212ca";

const TAU = Math.PI * 2;
const evenodd = (q) => q.shape === "ring" || q.shape === "band" || (q.shape === "sector" && q.r0 > 0) ? "evenodd" : "nonzero";

// ---------------------------------------------------------------- a pool, and one tell
// Draw every live tell in `pool` on the ground: `s` pixels a tile, (0, 0) the section's corner (callers translate as for their own
// ground); `beast` gives the ground point's offset; `quiet` reduced motion or safe mode; `capture` Close View's floor copy; `now` ms.
export function drawBeastTells(ctx, pool, beast, s, now = 0, quiet = false, capture = false) {
  if (!Array.isArray(pool)) return 0; let drawn = 0;
  for (const q of pool) { if (!q.on || !q.shape) continue; drawTell(ctx, q, beast, s, now, quiet, capture); drawn++; }
  return drawn;
}
// Draw the one tell `q` (live or not: the caller decides), its ground point offset by `beast`'s row (BEAST_TELL_KINDS[beast].oy).
export function drawTell(ctx, q, beast, s, now = 0, quiet = false, capture = false) {
  const B = BEAST_TELL_KINDS[beast], oy = B ? B.oy : .6, T = BEAST_TELLS, t = quiet ? 0 : now / 1000;
  const KS = B?.kinds[q.kind]?.style; if (KS && T.kindStyle[KS]) return drawStyledTell(ctx, q, oy, s, T.kindStyle[KS], capture);
  const S = T.style[q.sev] || T.style.blow, k = tellProgress(q), heavy = q.sev === "heavy", outline = q.sev === "zone", force = q.sev === "force";
  const lw = Math.max(T.lineMin, s * T.line) * (capture ? T.captureLine : 1) * (q.sev === "minor" ? T.minorLine : 1);
  ctx.save(); ctx.translate((q.x + .5) * s, (q.y + oy) * s); if (q.a) ctx.rotate(q.a);
  // the whole shape: its fill (stronger near impact, always strong on the Close View floor) and its edge (hot at the end)
  shapePath(ctx, q, s, 1);
  if (!outline && !force) { ctx.fillStyle = k > T.strongAt || capture ? S.strong : S.fill; ctx.fill(evenodd(q)); }
  if (outline) ctx.setLineDash?.(T.dash);
  ctx.strokeStyle = k > T.hotAt && !outline ? S.hot : S.edge; ctx.lineWidth = lw * (heavy ? T.heavyLine : 1); ctx.stroke();
  if (outline) ctx.setLineDash?.(T.none);
  const ga = ctx.globalAlpha;
  if (heavy) { ctx.globalAlpha = ga * .45; ctx.lineWidth = lw * T.heavyLine * 2.4; ctx.strokeStyle = S.edge; ctx.stroke(); ctx.globalAlpha = ga; } // a heavy blow's wide halo edge
  if (force) { const W = T.waves, out = !!B?.kinds[q.kind]?.out; ctx.strokeStyle = S.edge; ctx.lineWidth = lw; ctx.globalAlpha = ga * (.3 + .5 * k); // pale waves running in toward its root (a pull), or out from it (a push)
    for (let i = 0; i < W.count; i++) { const ph = (t * W.rate + i / W.count) % 1, f = quiet ? (i + 1) / (W.count + 1) : out ? ph : 1 - ph; shapePath(ctx, q, s, Math.max(.05, f)); ctx.stroke(); } ctx.globalAlpha = ga; }
  else if (!outline && k > 0) { shapePath(ctx, q, s, Math.max(.02, k)); ctx.fillStyle = S.fill; ctx.fill(evenodd(q)); } // the root fill growing to impact
  ctx.restore();
}
// A kind drawn in its own style (BEAST_TELLS.kindStyle; the Rendhorn's storm bolts): the shape, the growth from its root and the
// `strongAt` / `hotAt` steps are the contract's, only the colours differ. Bottom to top: the whole shape's fill (strong past `strongAt`, or
// on the Close View floor), the fill growing from the root, the black cracks (a circle's: fixed angles hashed from where it lies, so
// nothing moves with the clock), the near-black outer ring just outside the edge, and the red line on it (hot past `hotAt`; a heavy blow's
// wider). Nothing allocated.
const crackH = (v) => { const x = Math.sin(v) * 43758.5453; return x - Math.floor(x); };
function drawStyledTell(ctx, q, oy, s, S, capture) {
  const T = BEAST_TELLS, k = tellProgress(q), heavy = q.sev === "heavy", lw = Math.max(T.lineMin, s * T.line) * (capture ? T.captureLine : 1), circle = q.shape === "circle";
  ctx.save(); ctx.translate((q.x + .5) * s, (q.y + oy) * s); if (q.a) ctx.rotate(q.a);
  shapePath(ctx, q, s, 1); ctx.fillStyle = k > T.strongAt || capture ? S.strong : S.fill; ctx.fill(evenodd(q));
  if (k > 0) { shapePath(ctx, q, s, Math.max(.02, k)); ctx.fillStyle = S.root; ctx.fill(evenodd(q)); }
  if (circle && S.cracks > 0) { const R = q.r * s, seed = q.x * 12.9898 + q.y * 78.233; ctx.strokeStyle = S.crack; ctx.lineWidth = Math.max(T.lineMin, s * S.crackW) * (capture ? T.captureLine : 1); ctx.beginPath();
    for (let i = 0; i < S.cracks; i++) { const a = (i / S.cracks) * Math.PI * 2 + (crackH(seed + i * 3.7) - .5) * .9, L = R * S.crackR * (.55 + .45 * crackH(seed + i * 9.1)); let x = R * .12 * Math.cos(a), y = R * .12 * Math.sin(a); ctx.moveTo(x, y);
      for (let j = 1; j <= 3; j++) { const aj = a + (crackH(seed + i * 5.3 + j * 1.7) - .5) * .8, d = L * j / 3; x = Math.cos(aj) * d; y = Math.sin(aj) * d; ctx.lineTo(x, y); } }
    ctx.stroke(); }
  const ring = S.ringW * s;
  if (circle) { ctx.beginPath(); ctx.arc(0, 0, Math.max(.5, q.r * s + ring / 2), 0, TAU); } else shapePath(ctx, q, s, 1);
  ctx.strokeStyle = S.ring; ctx.lineWidth = Math.max(T.lineMin, ring) * (capture ? T.captureLine : 1); ctx.stroke();
  shapePath(ctx, q, s, 1); ctx.strokeStyle = k > T.hotAt ? S.hot : S.line; ctx.lineWidth = lw * (heavy ? T.heavyLine : 1); ctx.stroke();
  ctx.restore();
}
// The path of tell `q` in its own frame (origin at its x / y, +x along its heading), grown from its root to `k` of itself.
function shapePath(ctx, q, s, k) {
  ctx.beginPath();
  switch (q.shape) {
    case "circle": ctx.arc(0, 0, Math.max(.5, q.r * s * k), 0, TAU); return;
    case "ring": { const r0 = q.r0 * s, r = r0 + (q.r - q.r0) * s * k; ctx.arc(0, 0, Math.max(.5, r), 0, TAU); ctx.moveTo(r0, 0); ctx.arc(0, 0, Math.max(.25, r0), 0, TAU, true); return; }
    case "band": { const r = q.r * s, h = q.half * s * k; ctx.arc(0, 0, Math.max(.5, r + h), 0, TAU); ctx.moveTo(Math.max(0, r - h), 0); ctx.arc(0, 0, Math.max(0, r - h), 0, TAU, true); return; }
    case "lane": { const a = q.from * s, b = (q.from + (q.len - q.from) * k) * s, h = q.half * s; ctx.moveTo(a, -h); ctx.lineTo(b, -h); ctx.lineTo(b, h); ctx.lineTo(a, h); ctx.closePath(); return; }
    case "capsule": { const a = q.from * s, b = (q.from + (q.len - q.from) * k) * s, h = q.half * s, c = q.clip * s; ctx.moveTo(a, -h);
      if (c > h && b + h > c) { const xc = Math.sqrt(c * c - h * h), e = Math.asin(h / c); ctx.lineTo(Math.min(b, xc), -h); ctx.arc(0, 0, c, -e, e); } // its far end cut by the clip circle
      else { ctx.lineTo(b, -h); ctx.arc(b, 0, h, -Math.PI / 2, Math.PI / 2); }
      ctx.lineTo(a, h); ctx.arc(a, 0, h, Math.PI / 2, Math.PI * 1.5); ctx.closePath(); return; }
    case "sector": { const r0 = q.r0 * s, r = r0 + (q.r - q.r0) * s * k; if (r0 > 0) { ctx.arc(0, 0, r, -q.span, q.span); ctx.arc(0, 0, r0, q.span, -q.span, true); } else { ctx.moveTo(0, 0); ctx.arc(0, 0, Math.max(.5, r), -q.span, q.span); } ctx.closePath(); return; }
    case "cells": { if (!Array.isArray(q.cells)) return; const f = q.r * s * k, h = f / 2; for (const c of q.cells) { const x = c[0] * f, y = c[1] * f; ctx.moveTo(x - h, y - h); ctx.lineTo(x + h, y - h); ctx.lineTo(x + h, y + h); ctx.lineTo(x - h, y + h); ctx.closePath(); } return; }
  }
}

// ---------------------------------------------------------------- a warning circle in pixels (a boss's or a pack hazard's arming spot)
// One circle at pixel (x, y), `r` pixels round, `progress` (0..1) of its arming run, `s` pixels a tile: the one look, for the hazards
// whose owners keep their own effects records and draw in pixels (monster-render.ts drawPackEffects, the Crimson Tyrant's, the Doom
// Chaser's and the Briar Stag's effects). One scratch record, reused.
const AT = Object.assign(freshTell(), { on: true, kind: "circle", shape: "circle", total: 1 });
export function drawWarnAt(ctx, x, y, r, progress, s, sev = "blow") {
  const k = Math.max(0, Math.min(1, Number(progress) || 0)), S = Math.max(1, Number(s) || 32), oy = BEAST_TELL_KINDS.pack.oy; AT.sev = sev; AT.r = Math.max(.05, r / S); AT.warn = 1 - k;
  ctx.save(); ctx.translate(x - .5 * S, y - oy * S); drawTell(ctx, AT, "pack", S, 0, true); ctx.restore();
}

// ---------------------------------------------------------------- a projectile's shot lane (the renderer's lanes before a volley)
// Its paint: band `k` (0 at the shooter, fading to the tip: BEAST_TELLS.shotBands) of a lane whose wind-up has run `progress` (0..1): the
// minor blow's fill and edge, strong and hot past `strongAt` (the one progress rule), each band keeping its share. Made once here.
const withAlpha = (rgba, share) => { const m = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(rgba); if (!m || share === 1) return rgba; return `rgba(${m[1]},${m[2]},${m[3]},${String(+(Number(m[4]) * share).toFixed(3)).replace(/^0\./, ".")})`; };
const SHOT = ((T) => { const S = T.style.minor; return Object.freeze({
  calm: Object.freeze(T.shotBands.map((f) => Object.freeze({ fill: withAlpha(S.fill, f), edge: withAlpha(S.edge, f) }))),
  strong: Object.freeze(T.shotBands.map((f) => Object.freeze({ fill: withAlpha(S.strong, f), edge: withAlpha(S.hot, f) }))) }); })(BEAST_TELLS);
export const SHOT_BANDS = BEAST_TELLS.shotBands.length;
export const shotLanePaint = (k, progress = 0) => (progress > BEAST_TELLS.strongAt ? SHOT.strong : SHOT.calm)[Math.max(0, Math.min(SHOT_BANDS - 1, k | 0))];
export const shotLanePaints = () => SHOT; // (tests)
