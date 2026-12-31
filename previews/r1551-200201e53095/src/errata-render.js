// The Errata in the Standard View: the swarm renderer (page-swarm.js?v=r1551-200201e53095's cards, aimed by errata-moves.ts). Each card is a small page, a
// rotated quad that flips as it spins (its width the cosine of its spin), drawn in three batched passes (one path a shade: the lit face,
// the half-turned, the back), every card's corners written straight into the path: no allocation per frame. The quality tier draws a
// share of the pool (ERRATA_SWARM.tier: 120, 84, 48; every shape's points are spread through the pool, so any share reads whole); on full
// a fourth pass rules a line of text on each lit page. The True Page is drawn last, gilt, with its light (brighter while her blows reach
// it: e.errOnPage). Reduced motion: the cards' flutter and most of their spin are off at the source (errata-hooks.ts sets e.errQuiet), and
// the page's light holds still. On the ground (drawErrataGround, before the actors): its shadow, every mark before a blow (the Open
// Hand's cone, the Blades' lanes, the Reading Face's gaze with its lines of text, the Folio Wall's ring and its gap), the ink (wet ink
// thin and glossy, set ink black), the Scribbles' shadows, the bursts, and her Mark. Erratum's strike-through (its Echo: drawErratum).
// Drawing only; nothing here feeds back into the game.
import { ERRATA, ERRATA_SWARM, ERRATUM, isErrata } from "./errata.js?v=r1551-200201e53095";
import { errataSwarm, ERRATA_SHAPES } from "./errata-moves.js?v=r1551-200201e53095";

const TAU = Math.PI * 2, U = ERRATA, SW = ERRATA_SWARM;
// An original palette: old paper in three shades, ink, the True Page's gilt, a pale text-light for the gaze.
export const ERRATA_ART = Object.freeze({
  paper: "#f3ead2", edge: "rgba(58,46,32,.6)", paperMid: "#d6c9aa", paperBack: "#ad9f80", rule: "rgba(70,60,50,.55)", ink: "#141626", inkWet: "rgba(40,48,92,.55)", inkGloss: "rgba(170,190,255,.5)",
  gilt: "#f4c95a", giltHi: "#fff2c4", giltEdge: "#9a6a18", shadow: "rgba(20,16,12,.28)", gaze: "rgba(255,236,170,.14)", gazeEdge: "rgba(255,230,150,.7)", gazeText: "rgba(255,240,190,.55)",
  gap: "rgba(150,255,190,.75)", mark: "rgba(255,210,110,.85)",
  // the second wave: the Kindled Leaves' fire at the edge, the whirl's speed lines, the great blade's gleam, the pasted page
  kindle: "rgba(255,150,60,.9)", kindleGlow: "rgba(255,170,70,.28)", kindleCore: "rgba(255,240,200,.95)", whirl: "rgba(255,250,235,.55)", gleam: "rgba(255,255,255,.9)", gleamGlow: "rgba(255,240,200,.3)",
  pastePaper: "#f7efda", faceBack: "rgba(236,226,198,.72)", handShadow: "rgba(16,12,10,.16)", pasteRule: "rgba(40,36,60,.7)", pasteGlue: "rgba(214,196,140,.55)", pasteSeal: "#b8322c", trail: "rgba(255,235,245,.38)",
});
export const ERRATA_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)", hot: "rgba(255,230,245,.85)" });
// A card's size on screen (tiles: half width and half height), the view's lift (a height lifts a point up the screen by `lift` of
// itself), the True Page's size and light, the portrait's scale.
export const ERRATA_FORM = Object.freeze({ cardW: .17, cardH: .23, low: .35, lift: .75, page: Object.freeze([.22, .3]), glow: .8, portrait: .32,
  // the pasted page over her (Standard View): its half size (tiles), its tilt, its height up her body (tiles), the peel's curl at most
  backing: .2, // the paper backing's blob round each page of a held hand or blade (tiles)
  paste: Object.freeze({ w: .4, h: .5, tilt: -.22, at: .55, curl: .6 }) });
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
  drawShapeGlow(ctx, e, s, t, reduce, sx0, sy0, true);
  drawCards(ctx, e, s, tier, false, sx0, sy0);
  drawShapeGlow(ctx, e, s, t, reduce, sx0, sy0, false);
  // the True Page: gilt, inside the mass, its light (stronger while her blows reach it, brightest in a Rewrite)
  const bob = reduce ? 0 : .12 * Math.sin(t * 2.2), alt = e.dead ? Math.max(.03, Number(e.errAlt) || 0) : U.hover + .15 + bob, px = ((Number(e.x) || 0) + .5) * s + sx0, py = ((Number(e.y) || 0) + .6 - alt * lift) * s + sy0;
  drawPage(ctx, px, py, s, Math.max(0, Math.min(1, Number(e.errGlow) || 0)), reduce ? 0 : t, !!e.errOnPage && !e.dead, Math.max(0, Math.min(1, Number(e.hitFlash) || 0) * 4));
  ctx.restore(); return true;
}
// The swarm's cards, the low ones (lying or skimming the ground: z under FO.low, drawn with the ground before every actor, so she
// stands on them) or the rest (with the body, sorted with the actors). Three batched fills, one edge stroke a shade, a text pass on full.
function drawCards(ctx, e, s, tier, ground, sx0 = 0, sy0 = 0) {
  const sw = errataSwarm(e), X = sw.pos, S = sw.spin, w = FO.cardW * s, h = FO.cardH * s, lift = FO.lift, L = FO.low, pasted = (Number(e.errPaste) || 0) > 0; // the pasted cards are drawn as the page on her (drawErrataPaste)
  ctx.strokeStyle = A.edge; ctx.lineWidth = Math.max(1, s * .014);
  for (let pass = 0; pass < 3; pass++) { ctx.fillStyle = SHADES[pass]; ctx.beginPath(); let any = false;
    for (let i = 0; i < sw.n; i++) { if (!cardShown(i, tier) || (X[i * 3 + 2] < L) !== ground || (pasted && PASTED[i])) continue; const c = grainC(e, i, Math.cos(S[i])); if (shadeOf(c) !== pass) continue; const o = i * 3; any = true;
      card(ctx, X[o] * s + sx0, (X[o + 1] + .1 - X[o + 2] * lift) * s + sy0, grainA(e, i, X, S[i] * .5 + i), c, w, h); }
    if (any) { ctx.fill(); if (tier !== "low") ctx.stroke(); } } // the pages' edges (one stroke a shade; none on the low tier)
  if (tier === "full") { ctx.strokeStyle = A.rule; ctx.lineWidth = Math.max(1, s * .012); ctx.beginPath(); // a line of text on each lit page
    for (let i = 0; i < sw.n; i++) { const c = grainC(e, i, Math.cos(S[i])); if (c <= .45 || (X[i * 3 + 2] < L) !== ground || (pasted && PASTED[i])) continue; const o = i * 3, a = grainA(e, i, X, S[i] * .5 + i), ca = Math.cos(a), sa = Math.sin(a), x = X[o] * s + sx0, y = (X[o + 1] + .1 - X[o + 2] * lift) * s + sy0, ww = w * .6 * c;
      ctx.moveTo(x - ca * ww - sa * h * .3, y - sa * ww + ca * h * .3); ctx.lineTo(x + ca * ww - sa * h * .3, y + sa * ww + ca * h * .3); ctx.moveTo(x - ca * ww + sa * h * .2, y - sa * ww - ca * h * .2); ctx.lineTo(x + ca * ww * .5 + sa * h * .2, y + sa * ww * .5 - ca * h * .2); }
    ctx.stroke(); }
}
// The cards' grain (errata-moves.ts alignPose): a held shape's pages lie with it, long side along it (a heading, or round a centre), their
// faces turned up (a lit page, now and then a half-turned one); free, they tumble (their own spin).
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function grainA(e, i, X, free) { const k = Number(e.errAlign) || 0; if (!(k > .01)) return free; const o = i * 3;
  const g = (e.errAlignMode === 2 ? Math.atan2(X[o + 1] - e.errAlignY, X[o] - e.errAlignX) : (Number(e.errAlignA) || 0) - Math.PI / 2) + ((i % 5) - 2) * .06; return free + wrapA(g - free) * k; }
function grainC(e, i, c) { const k = Number(e.errAlign) || 0; if (!(k > .01)) return c; const to = i % 3 === 0 ? .2 : i % 11 === 0 ? -.5 : .9; return c + (to - c) * k; }
// A paper backing in a held hand's or blade's outline (a blob round each page), so its pages read as one hand, one blade: the pages up
// in the air (with the body) or those lying low (with the ground, under her).
function drawBacking(ctx, e, s, sx0, sy0, ground) { const k = Math.min(1, Number(e.errAlign) || 0), r = FO.backing * s; if (!(k > .05)) return; const sw = errataSwarm(e), X = sw.pos, lift = FO.lift;
  ctx.save(); ctx.globalAlpha *= k; ctx.fillStyle = A.faceBack; ctx.beginPath(); for (let i = 0; i < sw.n; i++) { const o = i * 3; if ((X[o + 2] < FO.low) !== ground || sw.held[i]) continue; const x = X[o] * s + sx0, y = (X[o + 1] + .1 - X[o + 2] * lift) * s + sy0; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); } ctx.fill(); ctx.restore(); }
// The Reading Face's mask (Standard View): under the cards a pale backing in its outline, so the ring of pages reads as one face; over them
// its features (two lit eyes that hold on her, brows, the mouth's line), each placed in the face's own frame (errata-moves.ts
// ERRATA_SHAPES.face, turned by e.errFaceA) and lifted as the cards are.
const FACE_PT = [0, 0];
function facePt(e, s, sx0, sy0, y, z) { const h = Number(e.errFaceA) || 0, W = SW.faceW, x = .25 * (1 - (y / W) * (y / W)), X = Number(e.errCX) + .5 + Math.cos(h) * x - Math.sin(h) * y, Y = Number(e.errCY) + .5 + Math.sin(h) * x + Math.cos(h) * y;
  FACE_PT[0] = X * s + sx0; FACE_PT[1] = (Y + .1 - (U.face.height + z) * FO.lift) * s + sy0; return FACE_PT; }
function drawFaceMask(ctx, e, s, t, reduce, sx0, sy0, under) {
  const W = SW.faceW, H = SW.faceH, k = Math.min(1, (Number(e.errAlign) || 0)); if (!(k > .05)) return; ctx.save(); ctx.globalAlpha *= k;
  if (under) { ctx.fillStyle = A.faceBack; ctx.beginPath(); for (let j = 0; j <= 24; j++) { const a = j / 24 * TAU, P = facePt(e, s, sx0, sy0, Math.cos(a) * W * .96, Math.sin(a) * H * .96); if (j) ctx.lineTo(P[0], P[1]); else ctx.moveTo(P[0], P[1]); } ctx.fill(); ctx.restore(); return; }
  const glow = reduce ? 1 : .8 + .2 * Math.sin(t * 6), er = s * .17;
  for (const side of [1, -1]) { const P = facePt(e, s, sx0, sy0, side * .55, .45), x = P[0], y = P[1];
    ctx.fillStyle = A.kindleGlow; ctx.beginPath(); ctx.ellipse(x, y, er * 1.9 * glow, er * 1.3 * glow, 0, 0, TAU); ctx.fill(); ctx.fillStyle = A.giltHi; ctx.beginPath(); ctx.ellipse(x, y, er, er * .6, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.ink; ctx.beginPath(); ctx.arc(x, y, er * .42, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = A.ink; ctx.lineCap = "round"; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath();
  for (const side of [1, -1]) for (let j = 0; j <= 4; j++) { const u = j / 4, P = facePt(e, s, sx0, sy0, side * (.22 + .58 * u), .68 + .3 * u); if (j) ctx.lineTo(P[0], P[1]); else ctx.moveTo(P[0], P[1]); } // stern brows, low at the nose
  ctx.stroke(); ctx.fillStyle = A.ink; ctx.beginPath(); for (let j = 0; j <= 8; j++) { const u = j / 8, P = facePt(e, s, sx0, sy0, -.6 + 1.2 * u, -.7 + .16 * Math.sin(Math.PI * u)); if (j) ctx.lineTo(P[0], P[1]); else ctx.moveTo(P[0], P[1]); } // a mouth like a slot, turned down
  for (let j = 8; j >= 0; j--) { const u = j / 8, P = facePt(e, s, sx0, sy0, -.6 + 1.2 * u, -.84 + .05 * Math.sin(Math.PI * u)); ctx.lineTo(P[0], P[1]); } ctx.fill();
  ctx.fillStyle = A.kindleGlow; ctx.fill(); ctx.restore();
}
const PASTED = (() => { const a = new Uint8Array(SW.cards); for (const i of U.paste.cards) a[i] = 1; return a; })();
// The second wave's light on the body: the Kindled Leaves' kindled edges (under the cards: their glow; over: the hot rim), the whirl's
// speed lines, the great blade's gleam along its edge. Drawn only while that shape is held.
function drawShapeGlow(ctx, e, s, t, reduce, sx0, sy0, under) {
  const sw = errataSwarm(e), X = sw.pos, lift = FO.lift, sh = e.errShape;
  if (sh === "leaves" && e.errLeafK > 0) { const k = Math.min(1, Number(e.errLeafK) || 0), fl = reduce ? 1 : .85 + .15 * Math.sin(t * 22);
    ctx.save(); ctx.fillStyle = under ? A.kindleGlow : A.kindleCore; ctx.beginPath();
    for (const i of U.leaves.cards) { const o = i * 3, x = X[o] * s + sx0, y = (X[o + 1] + .1 - X[o + 2] * lift) * s + sy0, r = s * (under ? .34 * (.4 + .6 * k) * fl : .07 * (.5 + .5 * k)); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); }
    ctx.fill(); if (!under) { ctx.strokeStyle = A.kindle; ctx.lineWidth = Math.max(1, s * .035); ctx.beginPath(); for (const i of U.leaves.cards) { const o = i * 3, x = X[o] * s + sx0, y = (X[o + 1] + .1 - X[o + 2] * lift) * s + sy0, r = s * .19 * (.5 + .5 * k); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); } ctx.stroke(); }
    ctx.restore(); return; }
  if (sh === "face") { drawFaceMask(ctx, e, s, t, reduce, sx0, sy0, under); return; }
  if ((sh === "hand" || sh === "greatblade") && under) { drawBacking(ctx, e, s, sx0, sy0, false); return; }
  if (sh === "swirl" && !under) { const cx = (Number(e.errCX) + .5) * s + sx0, cy = (Number(e.errCY) + .6) * s + sy0, a0 = reduce ? 0 : t * 3; // the Rewrite: gilt lines rising round the mass as the pages fly back
    ctx.save(); ctx.strokeStyle = A.gilt; ctx.lineCap = "round"; for (let j = 0; j < 6; j++) { const z = .3 + j * .4, rr = s * (1.2 + .5 * Math.sin(j * 1.3)), y = cy - z * lift * s, a = a0 + j * 1.9; ctx.globalAlpha = .35 + .1 * (j % 3); ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse(cx, y, rr, rr * .45, 0, a, a + 1.6); ctx.stroke(); }
    ctx.restore(); return; }
  if (sh === "whirl" && !under) { const R = Number(e.errWhirlR) || 0, a0 = reduce ? 0 : Number(e.errSpinA) || 0, cx = (Number(e.errCX) + .5) * s + sx0, cy = (Number(e.errCY) + .6 - .7 * lift) * s + sy0; if (!(R > .3)) return;
    ctx.save(); ctx.strokeStyle = A.whirl; ctx.lineCap = "round"; const C = U.whirl; // speed lines along each spiral arm, trailing it
    for (let j = 0; j < C.arms * 2; j++) { const arm = j % C.arms, u = j < C.arms ? .55 : .9, rr = (C.inner * (R / C.radius) + (R - C.inner * (R / C.radius)) * Math.sqrt(u)) * s, a = arm / C.arms * TAU + u * C.curl + a0 * (1.25 - .35 * u);
      ctx.lineWidth = Math.max(1.5, s * (j < C.arms ? .045 : .06)); ctx.beginPath(); ctx.arc(cx, cy, rr, a - 1.1, a - .1); ctx.stroke(); }
    ctx.restore(); return; }
  if (sh === "greatblade" && !under) { const C = U.great, a = Number(e.errBladeA) || 0, cx = Number(e.errCX) + .5, cy = Number(e.errCY) + .5, c = Math.cos(a), sn = Math.sin(a), hot = e.errMove === "errGreat" && (Number(e.errK) || 0) > 0 ? 1 : .5;
    const P = (u, side) => { const along = C.inner * .55 + (C.length - C.inner * .55) * u, half = C.width * .5 * (1 - .88 * Math.pow(u, 1.4)) * side; return [(cx + c * along - sn * half) * s + sx0, (cy + sn * along + c * half + .1 - (C.height + .05) * lift) * s + sy0]; };
    ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (const [col, wd] of [[A.gleamGlow, .16], [A.gleam, .04]]) { ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, s * wd * hot); ctx.beginPath(); for (let j = 0; j <= 8; j++) { const [x, y] = P(j / 8, 1); if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); } for (let j = 8; j >= 0; j--) { const [x, y] = P(j / 8, -1); ctx.lineTo(x, y); } ctx.stroke(); }
    ctx.restore(); }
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
      else if (q.kind === "whirl") { const R = q.r * s, spin = t * 3, band = .42 * s; ctx.fillStyle = D.fill; ctx.globalAlpha *= .6; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); ctx.globalAlpha /= .6; // the whirl's disc: a band at its edge, the time to its opening spreading out to it, its turning teeth
        ctx.lineWidth = band; ctx.strokeStyle = k > .7 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(0, 0, R - band / 2, 0, TAU); ctx.stroke();
        ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw * 1.4; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(0, 0, Math.max(1, R * k), 0, TAU); ctx.stroke();
        ctx.lineWidth = lw; ctx.beginPath(); for (let j = 0; j < 12; j++) { const a = spin + j / 12 * TAU, r0 = R - .28 * s, r1 = R - .05 * s; ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(Math.cos(a + .2) * r1, Math.sin(a + .2) * r1); } ctx.stroke(); }
      else if (q.kind === "leaf") { const R = q.r * s; ctx.fillStyle = k > .75 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill(); // a landing: its circle, a fuse ring closing on it
        ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke(); ctx.strokeStyle = A.kindle; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.arc(0, 0, R * (1 + 1.2 * (1 - k)), 0, TAU); ctx.stroke();
        ctx.fillStyle = A.kindle; ctx.beginPath(); ctx.arc(0, 0, s * (.06 + .08 * k), 0, TAU); ctx.fill(); }
      else if (q.kind === "paste") { ctx.rotate(q.a); const r = q.half * s, L = q.len * s; ctx.fillStyle = D.fill; ctx.fillRect(0, -r, L, r * 2); ctx.fillStyle = D.fillStrong; ctx.fillRect(0, -r * .35, L * k, r * .7); // a narrow lane: a page down it
        ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.strokeRect(0, -r, L, r * 2); ctx.strokeStyle = A.gazeEdge; ctx.beginPath(); const flow = (t * 2) % 1; for (let j = 0; j < 6; j++) { const x = (j + flow) / 6 * L; ctx.moveTo(x - r * .5, -r * .6); ctx.lineTo(x, 0); ctx.lineTo(x - r * .5, r * .6); } ctx.stroke(); }
      else if (q.kind === "arc") { const R = q.r * s, R0 = q.len * s, side = q.n < 0 ? -1 : 1, a0 = -side * q.half, a1 = side * q.half; ctx.rotate(q.a); // the great blade's arc: the swing's sector, its first edge (where the blade waits) bright, arrows the way it will cut
        ctx.fillStyle = D.fill; ctx.beginPath(); ctx.arc(0, 0, R, -q.half, q.half); ctx.arc(0, 0, R0, q.half, -q.half, true); ctx.closePath(); ctx.fill(); ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.lineWidth = lw; ctx.stroke();
        { const b0 = Math.min(a0, a0 + side * (.15 + .35 * k)), b1 = Math.max(a0, a0 + side * (.15 + .35 * k)); ctx.fillStyle = D.fillStrong; ctx.beginPath(); ctx.arc(0, 0, R, b0, b1); ctx.arc(0, 0, R0, b1, b0, true); ctx.closePath(); ctx.fill(); } // the band where the blade waits, widening as the swing nears
        ctx.strokeStyle = D.hot; ctx.lineWidth = lw * 2.2; ctx.beginPath(); ctx.moveTo(Math.cos(a0) * R0, Math.sin(a0) * R0); ctx.lineTo(Math.cos(a0) * R, Math.sin(a0) * R); ctx.stroke();
        ctx.strokeStyle = D.edge; ctx.lineWidth = lw * 1.3; ctx.beginPath(); const rm = (R + R0) / 2; for (let j = 1; j <= 4; j++) { const a = a0 + (a1 - a0) * (j / 5) * (.4 + .6 * k), ex = Math.cos(a) * rm, ey = Math.sin(a) * rm, tx = -Math.sin(a) * side, ty = Math.cos(a) * side, nx = Math.cos(a), ny = Math.sin(a), hs = .22 * s;
          ctx.moveTo(ex - tx * hs + nx * hs, ey - ty * hs + ny * hs); ctx.lineTo(ex, ey); ctx.lineTo(ex - tx * hs - nx * hs, ey - ty * hs - ny * hs); } ctx.stroke(); }
      else if (q.kind === "ring") { const r = q.r * s, band = .45 * s; ctx.lineWidth = band; ctx.strokeStyle = k > .8 ? D.fillStrong : D.fill; ctx.beginPath(); ctx.arc(0, 0, r, q.a + q.half, q.a - q.half + TAU); ctx.stroke();
        ctx.lineWidth = lw; ctx.strokeStyle = k > .85 ? D.hot : D.edge; ctx.beginPath(); ctx.arc(0, 0, r - band / 2, q.a + q.half, q.a - q.half + TAU); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, r * k, 0, TAU); ctx.stroke(); // the collapse to come, closing in
        ctx.strokeStyle = A.gap; ctx.lineWidth = Math.max(2, s * .08); const ga = q.a, gr = r; ctx.beginPath(); ctx.moveTo(Math.cos(ga - q.half) * (gr - band), Math.sin(ga - q.half) * (gr - band)); ctx.lineTo(Math.cos(ga - q.half) * (gr + band), Math.sin(ga - q.half) * (gr + band));
        ctx.moveTo(Math.cos(ga + q.half) * (gr - band), Math.sin(ga + q.half) * (gr - band)); ctx.lineTo(Math.cos(ga + q.half) * (gr + band), Math.sin(ga + q.half) * (gr + band)); ctx.stroke(); }
      ctx.restore(); }
  }
  // the great blade's swept air: a pale trail from where the swing began to the blade
  if (e.errShape === "greatblade" && e.errMove === "errGreat" && Fx) { const d = e.errRun?.d, C = U.great; if (d && d.prev > 0 && !Fx.marks.some((q) => q.on && q.kind === "arc" && q.warn > 0)) { const side = d.side < 0 ? -1 : 1; let s0 = d.a - side * C.span / 2, x = gx(cx), y = gy(cy), a1 = s0 + side * d.prev; s0 = a1 - side * Math.min(d.prev, U.great.trail); // only the last of the swing: a smear behind the blade
    ctx.save(); ctx.fillStyle = A.trail; ctx.beginPath(); ctx.arc(x, y, C.length * s, side > 0 ? s0 : a1, side > 0 ? a1 : s0); ctx.arc(x, y, C.inner * s, side > 0 ? a1 : s0, side > 0 ? s0 : a1, true); ctx.closePath(); ctx.fill(); ctx.restore(); } }
  if ((e.errShape === "hand" || e.errShape === "greatblade") && Number.isFinite(e.errCX) && !e.dead) { const sw = errataSwarm(e), X = sw.pos, r = .24 * s; ctx.save(); ctx.fillStyle = A.handShadow; ctx.beginPath(); // the shape's own shadow on the ground, under its pages
    for (let i = 0; i < sw.n; i++) { if (i % 2) continue; const o = i * 3, x = X[o] * s, y = (X[o + 1] + .1) * s; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); } ctx.fill(); ctx.restore(); }
  const fade = e.dead && e.errFade != null ? Math.max(0, Math.min(1, Number(e.errFade) || 0)) : 1; // a slain one's fallen pages fade (ERRATA.fallen)
  if (Number.isFinite(e.errCX) && (e.fleeFade == null || e.fleeFade > .01) && fade > .01) { ctx.save(); if (e.fleeFade != null) ctx.globalAlpha *= Math.max(0, Math.min(1, e.fleeFade)); if (fade < 1) ctx.globalAlpha *= fade; if (e.errShape === "hand" || e.errShape === "greatblade") drawBacking(ctx, e, s, 0, 0, true); drawCards(ctx, e, s, tierOf(opts.pres), true); ctx.restore(); } // the pages lying low: under her feet
  if (Fx) {
    for (const q of Fx.bursts) { if (!q.on) continue; const k = q.t / (q.total || 1), r = q.r * s * (.5 + .5 * k); ctx.save(); ctx.globalAlpha *= Math.max(0, 1 - k); ctx.strokeStyle = q.kind === 5 ? A.kindle : q.kind === 6 ? A.gilt : q.kind === 3 ? A.gilt : q.kind === 2 ? A.mark : A.paperMid; ctx.lineWidth = Math.max(1.5, s * (q.kind === 5 ? .09 : .06));
      if (q.kind === 5) { ctx.fillStyle = A.kindleGlow; ctx.beginPath(); ctx.arc(gx(q.x), gy(q.y), q.r * s * (1.1 - .3 * k), 0, TAU); ctx.fill(); const a0 = ctx.globalAlpha; ctx.fillStyle = A.kindleCore; ctx.globalAlpha = a0 * Math.max(0, 1 - k * 2); ctx.beginPath(); ctx.arc(gx(q.x), gy(q.y), q.r * s * .45, 0, TAU); ctx.fill(); ctx.globalAlpha = a0; } // a leaf's burst: a flash, then its ring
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

// ---------------------------------------------------------------- Paste: the page pasted on her (Standard View; drawn over the actors)
// A tilted page across her middle, ruled with text and sealed, its corner curling back as it peels (e.errPaste: the share left), and a
// gilt arc over her head, the time left. Close View draws the same pages on her body (close-view-beast-errata.ts).
export function drawErrataPaste(ctx, g, s, now, liftAt = null) {
  let e = null; for (const q of g?.enemies || []) if (isErrata(q) && !q.dead && (Number(q.errPaste) || 0) > 0) { e = q; break; } const p = g?.player; if (!e || !p || !Number.isFinite(p.x)) return false;
  const P = FO.paste, k = Math.max(0, Math.min(1, Number(e.errPaste) || 0)), quiet = !!(g.presentation?.reduceMotion || g.presentation?.safeMode), t = quiet ? 0 : now / 1000, L = typeof liftAt === "function" ? Number(liftAt(p.x, p.y)) || 0 : 0;
  const x = (p.x + .5) * s, y = (p.y + .6 - P.at - L) * s, w = P.w * s, h = P.h * s, a = P.tilt + (quiet ? 0 : .05 * Math.sin(t * 3)), c = Math.cos(a), sn = Math.sin(a), at = (u, v) => [x + u * c - v * sn, y + u * sn + v * c], curl = P.curl * (1 - k) + .12;
  ctx.save(); ctx.lineJoin = "round";
  ctx.fillStyle = A.pasteGlue; ctx.beginPath(); ctx.ellipse(x, y, w * 1.25, h * 1.05, a, 0, TAU); ctx.fill(); // the paste soaking out round it
  // the page: its four corners, the lower right one curled back by the peel
  const cx0 = w - curl * w * 1.4, cy0 = h - curl * h * 1.4; let q = at(-w, -h); ctx.fillStyle = A.pastePaper; ctx.strokeStyle = A.giltEdge; ctx.lineWidth = Math.max(1.5, s * .035); ctx.beginPath(); ctx.moveTo(q[0], q[1]);
  q = at(w, -h); ctx.lineTo(q[0], q[1]); q = at(w, cy0); ctx.lineTo(q[0], q[1]); q = at(cx0, h); ctx.lineTo(q[0], q[1]); q = at(-w, h); ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.paperBack; ctx.beginPath(); q = at(w, cy0); ctx.moveTo(q[0], q[1]); q = at(cx0, h); ctx.lineTo(q[0], q[1]); q = at(cx0 - curl * w * .35, cy0 - curl * h * .35); ctx.lineTo(q[0], q[1]); ctx.closePath(); ctx.fill(); ctx.stroke(); // the curl's back
  ctx.strokeStyle = A.pasteRule; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); for (let j = 0; j < 6; j++) { const v = -h * .72 + j * h * .27, u1 = j === 5 ? w * .1 : Math.min(w * .78, v > cy0 - h * .1 ? cx0 - w * .2 : w * .78); q = at(-w * .75, v); ctx.moveTo(q[0], q[1]); q = at(u1, v); ctx.lineTo(q[0], q[1]); } ctx.stroke();
  ctx.fillStyle = A.pasteSeal; q = at(-w * .45, h * .6); ctx.beginPath(); ctx.arc(q[0], q[1], s * .07, 0, TAU); ctx.fill(); // a red seal
  // the time left: a gilt arc over her head
  const hx = x, hy = (p.y - .55 - L) * s, hr = s * .24; ctx.strokeStyle = A.shadow; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.arc(hx, hy, hr, 0, TAU); ctx.stroke();
  ctx.strokeStyle = A.gilt; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); ctx.arc(hx, hy, hr, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
  ctx.restore(); return true;
}
