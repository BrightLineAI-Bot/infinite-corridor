// The Errata in the Standard View: the swarm renderer (page-swarm.ts's cards, aimed by errata-moves.ts). Each card is a small page, a
// rotated quad that flips as it spins (its width the cosine of its spin), drawn in three batched passes (one path a shade: the lit face,
// the half-turned, the back), every card's corners written straight into the path: no allocation per frame. The quality tier draws a
// share of the pool (ERRATA_SWARM.tier: 120, 84, 48; every shape's points are spread through the pool, so any share reads whole); on full
// a fourth pass rules a line of text on each lit page. The True Page is drawn last, gilt, with its light (brighter while her blows reach
// it: e.errOnPage). Reduced motion: the cards' flutter and most of their spin are off at the source (errata-hooks.ts sets e.errQuiet), and
// the page's light holds still. On the ground (drawErrataGround, before the actors): its shadow, every mark before a blow (the Open
// Hand's cone, the Blades' lanes, the Reading Face's gaze with its lines of text, the Folio Wall's ring and its gap), the ink (wet ink
// thin and glossy, set ink black), the Scribbles' shadows, the bursts, and her Mark. Erratum's strike-through (its Echo: drawErratum).
// Drawing only; nothing here feeds back into the game.
import { ERRATA, ERRATA_SWARM, ERRATUM, isErrata } from "./errata.ts";
import { errataSwarm, ERRATA_SHAPES } from "./errata-moves.ts";

const TAU = Math.PI * 2, U = ERRATA, SW = ERRATA_SWARM;
// An original palette: old paper in three shades, ink, the True Page's gilt, a pale text-light for the gaze.
export const ERRATA_ART = Object.freeze({
  paper: "#f3ead2", edge: "rgba(58,46,32,.6)", paperMid: "#d6c9aa", paperBack: "#ad9f80", rule: "rgba(70,60,50,.55)", ink: "#141626", inkWet: "rgba(40,48,92,.55)", inkGloss: "rgba(170,190,255,.5)",
  gilt: "#f4c95a", giltHi: "#fff2c4", giltEdge: "#9a6a18", shadow: "rgba(20,16,12,.28)", gaze: "rgba(255,236,170,.14)", gazeEdge: "rgba(255,230,150,.7)", gazeText: "rgba(255,240,190,.55)",
  gap: "rgba(150,255,190,.75)", mark: "rgba(255,210,110,.85)",
});
export const ERRATA_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)", hot: "rgba(255,230,245,.85)" });
// A card's size on screen (tiles: half width and half height), the view's lift (a height lifts a point up the screen by `lift` of
// itself), the True Page's size and light, the portrait's scale.
export const ERRATA_FORM = Object.freeze({ cardW: .17, cardH: .23, low: .35, lift: .75, page: Object.freeze([.22, .3]), glow: .8, portrait: .32 });
const A = ERRATA_ART, D = ERRATA_DANGER, FO = ERRATA_FORM;
const GLOW_A = Object.freeze(Array.from({ length: 11 }, (_, i) => `rgba(255,214,110,${(i / 10 * .55).toFixed(2)})`));
const SHADES = Object.freeze([A.paper, A.paperMid, A.paperBack]);

// ---------------------------------------------------------------- the body
const tierOf = (pres) => { const q = pres?.effectiveQuality || pres?.quality; return q === "low" ? "low" : q === "balanced" ? "balanced" : "full"; };
// whether card i is drawn on this tier (low: 2 of every 5, balanced: 7 of every 10)
export const cardShown = (i, tier) => tier === "low" ? i % 5 < 2 : tier === "balanced" ? i % 10 < 7 : true;
export function shownCount(tier) { let n = 0; for (let i = 0; i < SW.cards; i++) if (cardShown(i, tier)) n++; return n; }
function shadeOf(c) { return c > .45 ? 0 : c > -.2 ? 1 : 2; }
// one card's corners into the current path: centre (x, y) on screen, in-plane turn a, flip c (its spin's cosine), size w, h (px)
function card(ctx, x, y, a, c, w, h) { const ww = w * Math.max(.18, Math.abs(c)), ca = Math.cos(a), sa = Math.sin(a), ux = ca * ww, uy = sa * ww, vx = -sa * h, vy = ca * h;
  ctx.moveTo(x - ux - vx, y - uy - vy); ctx.lineTo(x + ux - vx, y + uy - vy); ctx.lineTo(x + ux + vx, y + uy + vy); ctx.lineTo(x - ux + vx, y - uy + vy); ctx.closePath(); }
// Returns false when nothing was drawn. A Bestiary portrait (no pose contract on it) is a still cloud with its page.
export function drawErrata(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isErrata(e)) return false;
  const reduce = !!(pres?.reduceMotion || pres?.safeMode), t = reduce ? 0 : now / 1000, portrait = !Number.isFinite(e.errCX) && !Number.isFinite(e.errRun?.cx);
  let alpha = e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1; if (!(alpha > .01)) return false;
  const tier = portrait ? "low" : tierOf(pres), w = FO.cardW * s, h = FO.cardH * s, lift = FO.lift, sx0 = (Number(ox) || 0) * .1 * s, sy0 = (Number(oy) || 0) * .1 * s;
  ctx.save(); ctx.globalAlpha *= alpha;
  if (portrait) { // the Bestiary: the cloud's own points round the figure's place, still
    const P = ERRATA_SHAPES.cloud, k = FO.portrait * 3, gx = (Number(e.x) || 0) + .5, gy = (Number(e.y) || 0) + .5;
    for (let pass = 0; pass < 3; pass++) { ctx.fillStyle = SHADES[pass]; ctx.beginPath(); for (let i = 0; i < SW.cards; i++) { if (!cardShown(i, tier)) continue; const c = Math.cos(i * 1.3); if (shadeOf(c) !== pass) continue; const o = i * 3;
      card(ctx, (gx + P[o] * k) * s, (gy + .1 + P[o + 1] * k * .5 - (P[o + 2] + 1) * k * lift) * s, i * .7, c, w * .8, h * .8); } ctx.fill(); }
    drawPage(ctx, gx * s, (gy + .1 - k * lift) * s, s * .8, .8, 0, false, 0); ctx.restore(); return true;
  }
  drawCards(ctx, e, s, tier, false, sx0, sy0);
  // the True Page: gilt, inside the mass, its light (stronger while her blows reach it, brightest in a Rewrite)
  const bob = reduce ? 0 : .12 * Math.sin(t * 2.2), alt = e.dead ? Math.max(.03, Number(e.errAlt) || 0) : U.hover + .15 + bob, px = ((Number(e.x) || 0) + .5) * s + sx0, py = ((Number(e.y) || 0) + .6 - alt * lift) * s + sy0;
  drawPage(ctx, px, py, s, Math.max(0, Math.min(1, Number(e.errGlow) || 0)), reduce ? 0 : t, !!e.errOnPage && !e.dead, Math.max(0, Math.min(1, Number(e.hitFlash) || 0) * 4));
  ctx.restore(); return true;
}
// The swarm's cards, the low ones (lying or skimming the ground: z under FO.low, drawn with the ground before every actor, so she
// stands on them) or the rest (with the body, sorted with the actors). Three batched fills, one edge stroke a shade, a text pass on full.
function drawCards(ctx, e, s, tier, ground, sx0 = 0, sy0 = 0) {
  const sw = errataSwarm(e), X = sw.pos, S = sw.spin, w = FO.cardW * s, h = FO.cardH * s, lift = FO.lift, L = FO.low;
  ctx.strokeStyle = A.edge; ctx.lineWidth = Math.max(1, s * .014);
  for (let pass = 0; pass < 3; pass++) { ctx.fillStyle = SHADES[pass]; ctx.beginPath(); let any = false;
    for (let i = 0; i < sw.n; i++) { if (!cardShown(i, tier) || (X[i * 3 + 2] < L) !== ground) continue; const c = Math.cos(S[i]); if (shadeOf(c) !== pass) continue; const o = i * 3; any = true;
      card(ctx, X[o] * s + sx0, (X[o + 1] + .1 - X[o + 2] * lift) * s + sy0, S[i] * .5 + i, c, w, h); }
    if (any) { ctx.fill(); if (tier !== "low") ctx.stroke(); } } // the pages' edges (one stroke a shade; none on the low tier)
  if (tier === "full") { ctx.strokeStyle = A.rule; ctx.lineWidth = Math.max(1, s * .012); ctx.beginPath(); // a line of text on each lit page
    for (let i = 0; i < sw.n; i++) { const c = Math.cos(S[i]); if (c <= .45 || (X[i * 3 + 2] < L) !== ground) continue; const o = i * 3, a = S[i] * .5 + i, ca = Math.cos(a), sa = Math.sin(a), x = X[o] * s + sx0, y = (X[o + 1] + .1 - X[o + 2] * lift) * s + sy0, ww = w * .6 * c;
      ctx.moveTo(x - ca * ww - sa * h * .3, y - sa * ww + ca * h * .3); ctx.lineTo(x + ca * ww - sa * h * .3, y + sa * ww + ca * h * .3); ctx.moveTo(x - ca * ww + sa * h * .2, y - sa * ww - ca * h * .2); ctx.lineTo(x + ca * ww * .5 + sa * h * .2, y + sa * ww * .5 - ca * h * .2); }
    ctx.stroke(); }
}
function drawPage(ctx, x, y, s, glow, t, onPage, hit) {
  const w = FO.page[0] * s, h = FO.page[1] * s, a = .25 * Math.sin(t * 1.3), c = .75 + .25 * Math.cos(t * 1.9);
  if (glow > .05) { ctx.fillStyle = GLOW_A[Math.round(glow * 10)]; ctx.beginPath(); ctx.arc(x, y, s * FO.glow * (onPage ? 1.15 : 1), 0, TAU); ctx.fill(); }
  ctx.fillStyle = hit > .3 ? A.giltHi : A.gilt; ctx.beginPath(); card(ctx, x, y, a, c, w, h); ctx.fill(); ctx.strokeStyle = A.giltEdge; ctx.lineWidth = Math.max(1, s * .025); ctx.stroke();
  if (onPage) { ctx.strokeStyle = A.giltHi; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.arc(x, y, s * .42, 0, TAU); ctx.stroke(); }
}

// ---------------------------------------------------------------- the ground
export function drawErrataGround(ctx, e, s, now, opts = {}) {
  if (!isErrata(e)) return; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, lw = Math.max(1, s * .03), Fx = e.errFx, gx = (x) => (x + .5) * s, gy = (y) => (y + .6) * s;
  const cx = Number.isFinite(e.errCX) ? e.errCX : e.x, cy = Number.isFinite(e.errCY) ? e.errCY : e.y;
  if (!e.dead && e.fleeFade == null) { ctx.save(); ctx.fillStyle = A.shadow; ctx.beginPath(); ctx.ellipse(gx(cx), gy(cy), 1.5 * s, 1 * s, 0, 0, TAU); ctx.fill(); // its shadow, and the Scribbles'
    if (e.errSplit && e.errRun?.sc) for (const q of e.errRun.sc) { ctx.beginPath(); ctx.ellipse(gx(q.x), gy(q.y), .55 * s, .35 * s, 0, 0, TAU); ctx.fill(); } ctx.restore(); }
  if (Fx) {
    for (const q of Fx.ink) { if (!q.on) continue; const wet = q.t < U.marginalia.wet, fade = Math.min(1, (q.life - q.t) / .5);
      ctx.save(); ctx.globalAlpha *= Math.max(0, fade); ctx.lineCap = "round"; ctx.strokeStyle = wet ? A.inkWet : A.ink; ctx.lineWidth = (wet ? .18 + .3 * q.t / U.marginalia.wet : U.marginalia.half * 2) * s;
      ctx.beginPath(); ctx.moveTo(gx(q.x0), gy(q.y0)); ctx.lineTo(gx(q.x1), gy(q.y1)); ctx.stroke(); ctx.strokeStyle = A.inkGloss; ctx.lineWidth = Math.max(1, s * .05); ctx.stroke(); ctx.restore(); }
    for (const q of Fx.marks) { if (!q.on) continue; const k = q.total > 0 ? Math.max(0, Math.min(1, 1 - q.warn / q.total)) : 1;
      ctx.save(); ctx.translate(gx(q.x), gy(q.y));
      if (q.kind === "cone" || q.kind === "gaze") { const gaze = q.kind === "gaze", L = q.len * s; ctx.rotate(q.a); ctx.fillStyle = gaze ? A.gaze : k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, L, -q.half, q.half); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = gaze ? A.gazeEdge : k > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.stroke();
        if (gaze) { ctx.strokeStyle = A.gazeText; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); const flow = (t * 2) % 1; // lines of text read down the gaze
          for (let j = 1; j <= 7; j++) { const d = (j + flow) / 8 * L, hw = Math.tan(q.half) * d * .8; for (let m = -2; m <= 2; m++) { const y0 = m / 2.5 * hw; ctx.moveTo(d, y0 - hw * .12); ctx.lineTo(d, y0 + hw * .12); } } ctx.stroke(); }
        else { ctx.fillStyle = D.fillStrong; ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, L * k, -q.half, q.half); ctx.closePath(); ctx.fill(); } }
      else if (q.kind === "lane") { ctx.rotate(q.a); const r = q.half * s, L = q.len * s; ctx.fillStyle = D.fill; ctx.fillRect(0, -r, L, r * 2); ctx.fillStyle = D.fillStrong; ctx.fillRect(0, -r, L * k, r * 2); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.strokeRect(0, -r, L, r * 2); }
      else if (q.kind === "ring") { const r = q.r * s, band = .45 * s; ctx.lineWidth = band; ctx.strokeStyle = k > .8 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(0, 0, r, q.a + q.half, q.a - q.half + TAU); ctx.stroke();
        ctx.lineWidth = lw; ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.beginPath(); ctx.arc(0, 0, r - band / 2, q.a + q.half, q.a - q.half + TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r * k, 0, TAU); ctx.stroke(); // the collapse to come, closing in
        ctx.strokeStyle = A.gap; ctx.lineWidth = Math.max(2, s * .08); const ga = q.a, gr = r; ctx.beginPath(); ctx.moveTo(Math.cos(ga - q.half) * (gr - band), Math.sin(ga - q.half) * (gr - band)); ctx.lineTo(Math.cos(ga - q.half) * (gr + band), Math.sin(ga - q.half) * (gr + band));
        ctx.moveTo(Math.cos(ga + q.half) * (gr - band), Math.sin(ga + q.half) * (gr - band)); ctx.lineTo(Math.cos(ga + q.half) * (gr + band), Math.sin(ga + q.half) * (gr + band)); ctx.stroke(); }
      ctx.restore(); }
  }
  if (Number.isFinite(e.errCX) && (e.fleeFade == null || e.fleeFade > .01)) { ctx.save(); if (e.fleeFade != null) ctx.globalAlpha *= Math.max(0, Math.min(1, e.fleeFade)); drawCards(ctx, e, s, tierOf(opts.pres), true); ctx.restore(); } // the pages lying low: under her feet
  if (Fx) {
    for (const q of Fx.bursts) { if (!q.on) continue; const k = q.t / (q.total || 1), r = q.r * s * (.5 + .5 * k); ctx.save(); ctx.globalAlpha *= Math.max(0, 1 - k); ctx.strokeStyle = q.kind === 3 ? A.gilt : q.kind === 2 ? A.mark : A.paperMid; ctx.lineWidth = Math.max(1.5, s * .06);
      ctx.beginPath(); ctx.arc(gx(q.x), gy(q.y), r, 0, TAU); ctx.stroke(); ctx.restore(); }
  }
  // the Rewrite's telegraph: a gilt ring turning round the mass, its arc the swirl's time left (strike the True Page before it closes)
  if (e.errMove === "errRewrite" && !e.dead) { const k = Math.max(0, Math.min(1, Number(e.errK) || 0)), x = gx(cx), y = gy(cy), r = 2.3 * s; ctx.save(); ctx.strokeStyle = A.gilt; ctx.lineWidth = Math.max(2, s * .08);
    ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, -Math.PI / 2 + t * 2, -Math.PI / 2 + t * 2 + TAU * (1 - k)); ctx.stroke(); ctx.globalAlpha *= .35; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.stroke(); ctx.restore(); }
  // her Mark: a gilt ring of letters at her feet while she is Marked
  const p = opts.player; if (e.errMarked && p && Number.isFinite(p.x)) { const x = gx(p.x), y = gy(p.y), r = .55 * s, spin = t * 1.5; ctx.save(); ctx.strokeStyle = A.mark; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, TAU); ctx.stroke();
    ctx.beginPath(); for (let i = 0; i < 8; i++) { const a = spin + i / 8 * TAU, bx = x + Math.cos(a) * r * .8, by = y + Math.sin(a) * r * .44; ctx.moveTo(bx - s * .06, by); ctx.lineTo(bx + s * .06, by); } ctx.stroke(); ctx.restore(); }
}

// ---------------------------------------------------------------- Erratum (its Echo): the blow struck out where she stood
export function drawErratum(ctx, F, s) {
  if (!F || !(F.t > 0)) return; const k = F.t / ERRATUM.flash, x = (F.x + .5) * s, y = (F.y + .6) * s, r = s * (1.2 - .5 * k);
  ctx.save(); ctx.globalAlpha *= Math.min(1, k * 1.4); ctx.strokeStyle = ERRATUM.color; ctx.lineWidth = Math.max(2, s * .09);
  ctx.beginPath(); ctx.arc(x, y - s * .5, r, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - r * 1.1, y - s * .5 + r * .25); ctx.lineTo(x + r * 1.1, y - s * .5 - r * .25); ctx.stroke(); ctx.restore();
}
