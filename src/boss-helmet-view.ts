// The boss helmets in Standard View (boss-helmet-looks.ts holds the data and the colours): each drawn over the Wayfarer's sprite head
// as the crystal mask is (suit-looks-view.ts drawHeadLookStd calls in, with her head's rect grown by `grow`), for each facing. Paths
// and fills only: no gradients, no allocation beyond the path calls. The motion runs on the frame's clock `t` (seconds) and holds still
// under Reduced Motion (`still`): the Void Mask's stars drift, the Hoop Halo's eyes turn, the Belfry's candles flicker, the ribbons
// sway, the Facet Helm parts in a dodge, the moth's ash drifts (a longer trail while she moves). Under `fine` px of head height only
// the shapes and one or two marks are drawn, so the small sprite reads clean.
import { BOSS_HELMET_MOTION } from './boss-helmet-looks.ts';

const TAU = Math.PI * 2;
export const BOSS_HELMET_STD = Object.freeze({
  grow: 1.1, fine: 20,
  voidMask: Object.freeze({ tail: Object.freeze([.5]), stars: Object.freeze([[10, .1, 1], [130, -.25, -1], [230, .3, 1], [300, -.45, 1], [70, -.6, -1]]) }), // the swept-back crown [dx, dy, rx, ry]; stars [deg, height, turn]
  hoopHalo: Object.freeze({ top: -.62, h: .34, eye: .2 }),
  belfryCowl: Object.freeze({ grow: 1.18, peak: .5, arch: .5, archTop: -.42 }),
  ribbonCrown: Object.freeze({ y: -.62, h: .16, tine: .34, ribbons: Object.freeze([[-1.08, 1.05, 0], [-.6, 1.25, 1.3], [.62, 1.2, 2.4], [1.1, 1.0, 3.6]]) }), // [x, length, phase] in half-widths
  facetHelm: Object.freeze({ grow: .98, slit: -.12, part: .1 }),
  mothVeil: Object.freeze({ cap: -.22, wing: .62, ash: 7, run: 12 }),
});
const poly = (ctx, pts, fill) => { ctx.beginPath(); for (let i = 0; i < pts.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
const ell = (ctx, x, y, rx, ry, rot, fill) => { ctx.beginPath(); ctx.ellipse(x, y, Math.max(.5, rx), Math.max(.5, ry), rot, 0, TAU); ctx.fillStyle = fill; ctx.fill(); };
const dot = (ctx, x, y, r, fill) => { ctx.fillStyle = fill; ctx.fillRect(Math.round(x - r), Math.round(y - r), Math.max(1, Math.round(r * 2)), Math.max(1, Math.round(r * 2))); };
// the angle round the head the viewer sees (0 her face, PI the back of her head) and the sign of "behind" on screen
const VIEW = Object.freeze({ down: 0, up: Math.PI, right: -Math.PI / 2, left: Math.PI / 2 });
const phase = (t, id, still) => { const P = BOSS_HELMET_MOTION[id].period / 1000; return still || !(P > 0) ? 0 : ((t % P) + P) % P / P; };

function voidMask(ctx, cx, cy, hw, hh, facing, L, t, still, fine) {
  const C = BOSS_HELMET_STD.voidMask, side = facing === 'left' ? -1 : facing === 'right' ? 1 : 0, back = facing === 'up', lw = Math.max(1, hw * .08);
  // one smooth outline: a narrow chin, full at the temples, the crown swept up and back (away from her facing, side on; straight up from
  // the front and behind, a little taller)
  // drawn for her facing right (or the front); `m` mirrors it for the left
  const m = side < 0 ? -1 : 1, X = (x) => cx + m * (x - cx), R = hw * (side ? .95 : 1), Lx = hw * (side ? 1 + C.tail[0] : 1), tx = cx - (side ? hw * C.tail[0] : 0), ty = cy - hh * (side ? 1.3 : 1.52), chin = cx + (side ? hw * .18 : 0);
  const outline = () => { ctx.beginPath(); ctx.moveTo(X(chin), cy + hh * 1.05);
    ctx.bezierCurveTo(X(cx + R * .75), cy + hh * 1.0, X(cx + R), cy + hh * .35, X(cx + R), cy - hh * .1);
    ctx.bezierCurveTo(X(cx + R), cy - hh * .85, X(tx + hw * .55), ty, X(tx), ty);
    ctx.bezierCurveTo(X(tx - hw * .6 - (Lx - hw) * .4), ty, X(cx - Lx), cy - hh * .75, X(cx - Lx * .97), cy - hh * .1);
    ctx.bezierCurveTo(X(cx - Lx * .95), cy + hh * .45, X(cx - hw * .75), cy + hh * 1.0, X(chin), cy + hh * 1.05); ctx.closePath(); };
  ctx.save(); outline(); ctx.lineWidth = lw * 2; ctx.strokeStyle = L.edge; ctx.stroke(); ctx.fillStyle = L.shell; ctx.fill();
  if (!back) { ctx.save(); outline(); ctx.clip(); ell(ctx, cx + side * hw * .3 - hw * .15, cy - hh * .45, hw * .32, hh * .62, -.25 - side * .2, L.shellLit); ctx.restore(); } // the long glossy highlight on the brow
  if (fine) { ctx.save(); outline(); ctx.clip(); ctx.globalAlpha = .55; ctx.strokeStyle = L.rim; ctx.lineWidth = Math.max(1, hw * .06); outline(); ctx.stroke(); ctx.restore(); }
  const ph = phase(t, 'voidMask', still), vu = VIEW[facing] ?? 0;
  for (const [deg, h, turn] of C.stars) { const u = deg * Math.PI / 180 + turn * ph * TAU - vu, front = Math.cos(u); if (front < .15) continue;
    const x = cx + Math.sin(u) * hw * .72, y = cy + h * hh + Math.sin(ph * TAU + deg) * hh * .12; dot(ctx, x, y, fine ? Math.max(.6, hw * .05) : .5, front > .6 ? L.star : L.starDim); }
  ctx.restore();
}
function hoopHalo(ctx, cx, cy, hw, hh, facing, L, t, still, fine) {
  const C = BOSS_HELMET_STD.hoopHalo, y0 = cy + hh * C.top, h = Math.max(2, hh * C.h), w = hw * 1.06, lw = Math.max(1, hw * .07), sag = hh * .08;
  ctx.save();
  const band = () => { ctx.beginPath(); ctx.moveTo(cx - w, y0); ctx.quadraticCurveTo(cx, y0 + sag * 2, cx + w, y0); ctx.lineTo(cx + w, y0 + h); ctx.quadraticCurveTo(cx, y0 + h + sag * 2, cx - w, y0 + h); ctx.closePath(); };
  band(); ctx.fillStyle = L.band; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = L.edge; ctx.stroke();
  ctx.fillStyle = L.bandLit; ctx.fillRect(cx - w * .8, y0 + sag * .6, w * 1.6, Math.max(1, h * .18)); // the lit top edge
  if (fine) { ctx.fillStyle = L.bandDark; ctx.fillRect(cx - w * .85, y0 + h * .78 + sag, w * 1.7, Math.max(1, h * .14)); }
  const ph = phase(t, 'hoopHalo', still), vu = VIEW[facing] ?? 0;
  for (let j = 0; j < 3; j++) { const u = (j + ph) * TAU / 3 - vu, front = Math.cos(u); if (front < .1) continue;
    const x = cx + Math.sin(u) * w * .86, y = y0 + h * .5 + sag * (1 - Math.sin(u) ** 2), r = Math.max(1, hh * C.eye) * (.55 + .45 * front);
    if (fine) { ell(ctx, x, y, r * Math.max(.45, front), r, 0, L.rim); ell(ctx, x, y, r * .55 * Math.max(.45, front), r * .55, 0, L.eye); dot(ctx, x, y, Math.max(.5, r * .18), L.eyeCore); }
    else dot(ctx, x, y, .5, L.eye); }
  ctx.restore();
}
function belfryCowl(ctx, cx, cy, hw, hh, facing, L, t, still, fine) {
  const C = BOSS_HELMET_STD.belfryCowl, side = facing === 'left' ? -1 : facing === 'right' ? 1 : 0, back = facing === 'up', w = hw * C.grow, top = cy - hh * (1 + C.peak * .5), bot = cy + hh * 1.02, lw = Math.max(1, hw * .08);
  ctx.save(); ctx.lineWidth = lw; ctx.strokeStyle = L.edge;
  const hood = () => { ctx.beginPath(); ctx.moveTo(cx - w, bot); ctx.lineTo(cx - w * 1.02, cy - hh * .2); ctx.quadraticCurveTo(cx - w * .95, top + hh * .2, cx - side * w * .15, top); ctx.quadraticCurveTo(cx + w * .95, top + hh * .2, cx + w * 1.02, cy - hh * .2); ctx.lineTo(cx + w, bot); ctx.closePath(); };
  const arch = () => { const ax = side ? cx + side * w * .62 : cx, aw = side ? w * .36 : w * C.arch * 1.35, ay = cy + hh * C.archTop; ctx.moveTo(ax - aw, bot); ctx.lineTo(ax - aw, ay + hh * .25); ctx.quadraticCurveTo(ax - aw, ay - hh * .05, ax, ay - hh * .35); ctx.quadraticCurveTo(ax + aw, ay - hh * .05, ax + aw, ay + hh * .25); ctx.lineTo(ax + aw, bot); ctx.closePath(); return [ax, aw, ay]; };
  hood(); ctx.stroke(); hood(); let A = null; if (!back) A = arch(); ctx.fillStyle = L.stone; ctx.fill('evenodd');
  if (fine) { ctx.save(); hood(); if (!back) arch(); ctx.clip('evenodd'); ctx.fillStyle = L.stoneDark; for (const k of [.15, .55]) ctx.fillRect(cx - w * 1.1, cy + hh * (k - .5), w * 2.2, Math.max(1, hh * .06)); ctx.restore(); } // the courses
  poly(ctx, [cx - side * w * .15, top, cx - w * .55, top + hh * .42, cx + w * .55, top + hh * .42], L.slate); // the slate cap
  if (A) { const [ax, aw, ay] = A; ctx.lineWidth = Math.max(1, hw * .1); ctx.strokeStyle = L.rim; ctx.beginPath(); ctx.moveTo(ax - aw, bot); ctx.lineTo(ax - aw, ay + hh * .25); ctx.quadraticCurveTo(ax - aw, ay - hh * .05, ax, ay - hh * .35); ctx.quadraticCurveTo(ax + aw, ay - hh * .05, ax + aw, ay + hh * .25); ctx.lineTo(ax + aw, bot); ctx.stroke(); // the arch's pale rim
    ctx.globalAlpha = .55; poly(ctx, [ax - aw * .92, ay + hh * .22, ax, ay - hh * .28, ax + aw * .92, ay + hh * .22, ax + aw * .92, ay + hh * .34, ax - aw * .92, ay + hh * .34], L.face); ctx.globalAlpha = 1; // the hood's shade over the brow
    const k = still ? 1 : [1, .84, 1.1, .9, 1.04, .78, .97, 1.08][Math.floor(phase(t, 'belfryCowl', still) * 8) % 8], fy = cy + hh * .05;
    for (const s of side ? [side] : [-1, 1]) { const fx = ax + s * aw * .72; if (fine) { poly(ctx, [fx - hw * .07, fy, fx + hw * .07, fy, fx, fy - hh * .26 * k], L.candle); dot(ctx, fx, fy - hh * .05, Math.max(.5, hw * .03), L.candleHot); } else dot(ctx, fx, fy, .5, L.candle); } }
  if (back && fine) { const k = still ? 1 : .9 + .1 * Math.sin(t * 9); ctx.globalAlpha = k; poly(ctx, [cx - hw * .1, cy + hh * .1, cx - hw * .1, cy - hh * .2, cx, cy - hh * .34, cx + hw * .1, cy - hh * .2, cx + hw * .1, cy + hh * .1], L.candle); ctx.globalAlpha = 1; } // the lancet window
  ctx.restore();
}
function ribbonCrown(ctx, cx, cy, hw, hh, facing, L, t, still, fine, moving, layer) {
  const C = BOSS_HELMET_STD.ribbonCrown, side = facing === 'left' ? -1 : facing === 'right' ? 1 : 0, back = facing === 'up', y = cy + hh * C.y, ph = phase(t, 'ribbonCrown', still), lw = Math.max(1, hw * .07);
  ctx.save();
  if (layer === 'behind' && !back || layer === 'front' && back) { // the ribbons: behind her head, but over it from behind
    for (const [rx, len, p] of C.ribbons) { const x0 = side ? cx - side * hw * (.55 + rx * .25) : cx + rx * hw, w = Math.max(1.5, hw * .2), L0 = len * hh * (moving ? .85 : 1), sw = Math.sin(ph * TAU + p) * hw * (moving ? .3 : .16), stream = side && moving ? -side * hw * .7 : 0;
      ctx.beginPath(); ctx.moveTo(x0 - w / 2, y); ctx.quadraticCurveTo(x0 + sw - w / 2 + stream * .5, y + L0 * .5, x0 + sw * 1.6 + stream - w * .3, y + L0); ctx.lineTo(x0 + sw * 1.6 + stream + w * .3, y + L0); ctx.quadraticCurveTo(x0 + sw + w / 2 + stream * .5, y + L0 * .5, x0 + w / 2, y); ctx.closePath();
      ctx.fillStyle = L.ribbon; ctx.fill(); if (fine) { ctx.fillStyle = L.ribbonDark; ctx.fillRect(Math.round(x0 + sw * 1.6 + stream - w * .3), Math.round(y + L0 * .82), Math.max(1, Math.round(w * .6)), Math.max(1, Math.round(L0 * .18))); ctx.globalAlpha = .7; ctx.fillStyle = L.sheen; ctx.fillRect(Math.round(x0 - w * .25 + sw * .3), Math.round(y + L0 * .12), 1, Math.max(1, Math.round(L0 * .32))); ctx.globalAlpha = 1; } } }
  if (layer === 'front') { // the circlet and its tines
    const w = hw * 1.04, h = Math.max(1.5, hh * C.h);
    ctx.fillStyle = L.edge; ctx.fillRect(cx - w - lw / 2, y - lw / 2, w * 2 + lw, h + lw);
    for (let i = -3; i <= 3; i++) { const u = i / 3.3, x = cx + (side ? (u * .8 + side * .25) : u) * w, th = hh * C.tine * (1 - Math.abs(i) * .2) * (side && Math.sign(i) === -side ? .6 : 1); if (!fine && Math.abs(i) % 2) continue;
      poly(ctx, [x - hw * .1, y + 1, x + hw * .1, y + 1, x + (side ? side * hw * .03 : u * hw * .06), y - th], L.bone); }
    ctx.fillStyle = L.bone; ctx.fillRect(cx - w, y, w * 2, h); ctx.fillStyle = L.boneDark; ctx.fillRect(cx - w, y + h * .6, w * 2, Math.max(1, h * .4));
    if (!back) dot(ctx, cx + side * w * .75, y + h * .45, Math.max(.6, hw * .08), L.eye); }
  ctx.restore();
}
function facetHelm(ctx, cx, cy, hw, hh, facing, L, t, still, fine, moving, layer, dodge) {
  // the cut cube: from the front or behind a six-sided outline (pointed crown, pointed chin, widest at the eyes) with the square face as
  // a diamond in it, gold in the seams and across the eyes; side on, the side square as a diamond with the front corners beside it
  const C = BOSS_HELMET_STD.facetHelm, side = facing === 'left' ? -1 : facing === 'right' ? 1 : 0, back = facing === 'up', w = hw * C.grow, h = hh * C.grow * 1.08, my = cy + hh * C.slit;
  const p = dodge ? Math.max(1, hw * C.part) : 0, lw = Math.max(1, hw * .07), g = Math.max(1, hw * (fine ? .1 : .14)) + p;
  const T = [cx, cy - h], B = [cx, cy + h * .98], Lm = [cx - w, my], Rm = [cx + w, my], TL = [cx - w * .72, cy - h * .78], TR = [cx + w * .72, cy - h * .78], BL = [cx - w * .62, cy + h * .7], BR = [cx + w * .62, cy + h * .7];
  ctx.save();
  poly(ctx, [...T, ...TR, ...Rm, ...BR, ...B, ...BL, ...Lm, ...TL], L.edge); // the outline, then gold behind the plates
  const inset = (pts, k) => { const n = pts.length / 2; let mx = 0, my2 = 0; for (let i = 0; i < pts.length; i += 2) { mx += pts[i] / n; my2 += pts[i + 1] / n; } const o = []; for (let i = 0; i < pts.length; i += 2) { const dx = pts[i] - mx, dy = pts[i + 1] - my2, l = Math.hypot(dx, dy) || 1; o.push(pts[i] - dx / l * k + dx / l * p * .6, pts[i + 1] - dy / l * k + dy / l * p * .6); } return o; };
  const sh = Math.max(.5, lw * .4); poly(ctx, [T[0], T[1] + sh, TR[0] - sh, TR[1], Rm[0] - sh, Rm[1], BR[0] - sh, BR[1], B[0], B[1] - sh, BL[0] + sh, BL[1], Lm[0] + sh, Lm[1], TL[0] + sh, TL[1]], L.seam);
  const plate = (pts, c) => poly(ctx, inset(pts, g * .5), c);
  const D = side ? [cx + side * w * .2, cy - h, cx + side * w * .2 + w * .66, my, cx + side * w * .2, cy + h * .98, cx + side * w * .2 - w * .66, my] : [...T, ...Rm, ...B, ...Lm]; // the square face, a diamond
  if (!side) { plate([...T, ...TR, ...Rm], L.top); plate([...T, ...TL, ...Lm], back ? L.side : L.top); plate([...Rm, ...BR, ...B], L.side); plate([...Lm, ...BL, ...B], L.side); } // the corner triangles
  else { const f = side > 0 ? 1 : -1; plate([D[0], D[1], cx + f * w, cy - h * .78, cx + f * w, my], L.top); plate([D[4], D[5], cx + f * w * .9, cy + h * .7, cx + f * w, my], L.side); plate([D[0], D[1], cx - f * w * .72, cy - h * .78, cx - f * w, my, D[6], D[7]], L.side); plate([D[4], D[5], cx - f * w * .62, cy + h * .7, cx - f * w, my, D[6], D[7]], L.side); }
  if (back || side) plate(D, back ? L.side : L.face); else { plate([D[0], D[1], D[2], D[3], D[6], D[7]], L.face); plate([D[2], D[3], D[4], D[5], D[6], D[7]], L.face); } // the front square in two across the eyes
  if (!back) { ctx.fillStyle = L.slit; const x0 = side ? D[6] + w * .05 : cx - w * .8, x1 = side ? D[2] + side * w * .1 : cx + w * .8; ctx.fillRect(Math.min(x0, x1), my - Math.max(.5, g * .35), Math.abs(x1 - x0), Math.max(1, g * .7)); }
  ctx.restore();
}
function mothVeil(ctx, cx, cy, hw, hh, facing, L, t, still, fine, moving, layer) {
  const C = BOSS_HELMET_STD.mothVeil, side = facing === 'left' ? -1 : facing === 'right' ? 1 : 0, back = facing === 'up', ph = phase(t, 'mothVeil', still);
  ctx.save();
  // a wing (s the side it is on, k its size): from the cheek, swept up and back past the head, a pale band and an ember eyespot on it
  const wing = (s, bx, by, k, dir) => { const r = hw * k, up = hh * k;
    poly(ctx, [bx, by + up * .15, bx + s * r * .5, by - up * .55, bx + s * r * .95, by - up * .78, bx + s * r * 1.05, by - up * .2, bx + s * r * .55, by + up * .3], L.wingDark);
    poly(ctx, [bx + s * r * .08, by + up * .08, bx + s * r * .5, by - up * .46, bx + s * r * .88, by - up * .66, bx + s * r * .95, by - up * .22, bx + s * r * .52, by + up * .2], L.wing);
    if (fine) { poly(ctx, [bx + s * r * .3, by - up * .2, bx + s * r * .62, by - up * .55, bx + s * r * .74, by - up * .4, bx + s * r * .42, by - up * .05], L.ash); ell(ctx, bx + s * r * .7, by - up * .3, Math.max(1, hw * .1), Math.max(1, hh * .1), 0, L.eye); dot(ctx, bx + s * r * .7, by - up * .3, Math.max(.5, hw * .04), L.edge); }
    else dot(ctx, bx + s * r * .65, by - up * .3, .5, L.eye); };
  if (layer === 'behind') { // the ash, drifting off behind (up from the front, away from her facing side on); the far wing
    const n = moving ? C.run : C.ash; for (let j = 0; j < n; j++) { const age = (ph + j / n) % 1, s = j % 2 ? 1 : -1, dx = side ? -side * (hw * .9 + age * hw * (moving ? 2.6 : 1.0)) : s * hw * (.95 + age * .45), dy = side ? -hh * (.1 + age * .45) + Math.sin(j * 2.1) * hh * .2 : -hh * (.35 + age * (moving ? 1.3 : .75));
      ctx.globalAlpha = (1 - age) * .85; dot(ctx, cx + dx, cy + dy, fine ? Math.max(.6, hw * .05 * (1 - age * .5)) : .5, j % 5 === 2 ? L.vein : L.ash); } ctx.globalAlpha = 1;
    if (!side) for (const s of [-1, 1]) wing(s, cx + s * hw * .82, cy + hh * .05, C.wing, 0); }
  if (layer === 'front') { // the cap, dipping to a point at the brow; the near wing laid back along the head, side on; the feelers
    const w = hw * 1.04, y0 = cy - hh * 1.06, yb = cy + hh * C.cap, lw = Math.max(1, hw * .07);
    ctx.beginPath(); ctx.moveTo(cx - w, yb + hh * .1); ctx.quadraticCurveTo(cx - w, y0, cx, y0); ctx.quadraticCurveTo(cx + w, y0, cx + w, yb + hh * .1);
    if (!back && !side) { ctx.lineTo(cx + w * .35, yb - hh * .08); ctx.lineTo(cx, yb + hh * .2); ctx.lineTo(cx - w * .35, yb - hh * .08); } else if (side) ctx.lineTo(cx + side * w * .45, yb + hh * .12);
    else { ctx.lineTo(cx + w * .9, cy + hh * .7); ctx.lineTo(cx - w * .9, cy + hh * .7); } // behind: the veil down the nape
    ctx.closePath(); ctx.lineWidth = lw; ctx.strokeStyle = L.edge; ctx.stroke(); ctx.fillStyle = L.cap; ctx.fill();
    if (fine) { ctx.fillStyle = L.capDark; ctx.fillRect(cx - w * .55, y0 + hh * .18, w * 1.1, Math.max(1, hh * .07)); if (back) ctx.fillRect(cx - w * .8, cy + hh * .35, w * 1.6, Math.max(1, hh * .07)); }
    if (side) wing(-side, cx + side * hw * .45, cy + hh * .05, C.wing * 1.05, 0);
    if (fine) { ctx.strokeStyle = L.wing; ctx.lineWidth = Math.max(1, hw * .045); for (const s of side ? [-side] : [-1, 1]) { ctx.beginPath(); ctx.moveTo(cx + s * w * .2 + side * w * .3, y0 + hh * .12); ctx.quadraticCurveTo(cx + s * w * .38 + side * w * .2, y0 - hh * .3, cx + s * w * .62 + (side ? -side * w * .2 : 0), y0 - hh * .38); ctx.stroke(); } } }
  ctx.restore();
}
const DRAW = Object.freeze({ 'helm:voidMask': voidMask, 'helm:hoopHalo': hoopHalo, 'helm:belfryCowl': belfryCowl, 'helm:ribbonCrown': ribbonCrown, 'helm:facetHelm': facetHelm, 'helm:mothVeil': mothVeil });
const LAYERED = new Set(['helm:ribbonCrown', 'helm:mothVeil']); // drawn in two layers: behind her head (before it) and over it
export const isBossHelmetStd = (kind) => Object.hasOwn(DRAW, kind);
// The helmet `kind` (a boss-helmet-looks.ts kit) over a head centred (cx, cy), `hw` by `hh` px half-size; `layer` 'behind' (drawn
// before her head: only the layered helmets draw anything) or 'front'.
export function drawBossHelmetPx(ctx, cx, cy, hw, hh, facing, kind, look, t = 0, still = true, dodge = false, moving = false, layer = 'front') {
  const fn = DRAW[kind]; if (!fn || !look) return;
  if (layer === 'behind' && !LAYERED.has(kind)) return;
  const G = BOSS_HELMET_STD.grow, fine = 2 * hh >= BOSS_HELMET_STD.fine;
  if (layer === 'behind' && facing !== 'up') { ctx.save(); ctx.beginPath(); ctx.rect(cx - hw * 8, cy - hh * 8, hw * 16, hh * 16); ctx.rect(cx - hw * .98, cy - hh * .98, hw * 1.96, hh * 1.96); ctx.clip('evenodd'); } // behind her head (the sprite's square head): only what shows past it
  fn(ctx, cx, cy, hw * G, hh * G, facing === 'left' || facing === 'right' || facing === 'up' ? facing : 'down', look, Number(t) || 0, !!still, fine, !!moving, layer, !!dodge);
  if (layer === 'behind' && facing !== 'up') ctx.restore();
}
