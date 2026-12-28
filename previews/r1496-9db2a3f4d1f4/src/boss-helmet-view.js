// The boss helmets in Standard View (boss-helmet-looks.ts holds the data and the colours): each drawn over the Wayfarer's sprite head
// as the crystal mask is (suit-looks-view.ts drawHeadLookStd calls in, with her head's rect grown by `grow`), for each facing. Paths
// and fills only: no gradients, no allocation beyond the path calls. The motion runs on the frame's clock `t` (seconds) and holds still
// under Reduced Motion (`still`): the Void Mask's stars drift, the Hoop Halo's eyes turn, the Belfry's candles flicker, the ribbons
// sway, the Facet Helm parts in a dodge, the moth's ash drifts (a longer trail while she moves). Under `fine` px of head height only
// the shapes and one or two marks are drawn, so the small sprite reads clean.
import { BOSS_HELMET_MOTION } from './boss-helmet-looks.js?v=r1496-9db2a3f4d1f4';

const TAU = Math.PI * 2;
export const BOSS_HELMET_STD = Object.freeze({
  grow: 1.1, fine: 20,
  voidMask: Object.freeze({ tail: Object.freeze([.5]), stars: Object.freeze([[10, .1, 1], [130, -.25, -1], [230, .3, 1], [300, -.45, 1], [70, -.6, -1]]) }), // the swept-back crown [dx, dy, rx, ry]; stars [deg, height, turn]
  hoopHalo: Object.freeze({ lift: 1.5, rx: .82, ry: .2, thick: .12, tilt: .12, bob: .06, eye: .16 }),
  belfryCowl: Object.freeze({ grow: 1.12, peak: 1.55, arch: .6, archTop: .5, drape: 1.28, flare: 1.14 }),
  ribbonCrown: Object.freeze({ y: -.62, h: .16, tine: .34, ribbons: Object.freeze([[-1.08, 1.05, 0], [-.6, 1.25, 1.3], [.62, 1.2, 2.4], [1.1, 1.0, 3.6]]) }), // [x, length, phase] in half-widths
  facetHelm: Object.freeze({ grow: .98, slit: -.12, part: .1 }),
  mothVeil: Object.freeze({ cap: -.22, wing: .62, ash: 7, run: 12 }),
  // the lantern: its gallery's height over the head's top and half width, the glass's height and half width, the cap; the legs'
  // knee and tip [x, y] in half sizes (one side, mirrored), the front pair's shorter; how far they flex
  spinnerLantern: Object.freeze({ y: -1.06, gallery: .78, glass: Object.freeze([.62, .42]), cap: .46, legs: Object.freeze([[1.08, -1.2, 1.12, -.1], [1.22, -.98, 1.18, .42], [.8, -1.32, .92, -.5]]), flex: .05, w: .13 }),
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
  // the halo floats a little over her head (never on it): a bronze ring seen from just above, its far half behind and its near half in
  // front, a lit top edge, verdigris eyes turning round it; it bobs gently (still under Reduced Motion)
  const C = BOSS_HELMET_STD.hoopHalo, ph = phase(t, 'hoopHalo', still), bob = still ? 0 : Math.sin(ph * TAU * 3) * hh * C.bob, side = facing === 'left' ? -1 : facing === 'right' ? 1 : 0;
  const y = cy - hh * C.lift + bob, rx = hw * C.rx, ry = Math.max(1.5, hh * C.ry), lw = Math.max(1.5, hh * C.thick), tilt = side ? -side * C.tilt : 0, vu = VIEW[facing] ?? 0;
  ctx.save(); ctx.lineCap = 'round';
  const arc = (a0, a1, w, c) => { ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, tilt, a0, a1); ctx.lineWidth = w; ctx.strokeStyle = c; ctx.stroke(); };
  arc(Math.PI, TAU, lw + Math.max(1, lw * .5), L.edge); arc(Math.PI, TAU, lw, L.bandDark); // the far half, in shade
  arc(0, Math.PI, lw + Math.max(1, lw * .5), L.edge); arc(0, Math.PI, lw, L.band); // the near half
  if (fine) { ctx.beginPath(); ctx.ellipse(cx, y - lw * .3, rx, ry, tilt, .15 * Math.PI, .85 * Math.PI); ctx.lineWidth = Math.max(1, lw * .35); ctx.strokeStyle = L.bandLit; ctx.stroke(); }
  for (let j = 0; j < 3; j++) { const u = (j + ph) * TAU / 3 - vu, front = Math.cos(u), x = cx + Math.sin(u) * rx, ey = y + front * ry, r = Math.max(1, hh * C.eye) * (.6 + .4 * Math.max(0, front));
    if (front < -.2) { if (fine) dot(ctx, x, ey, Math.max(.5, r * .35), L.rim); continue; } // behind: only a glint of its ring
    if (fine) { ell(ctx, x, ey, r * Math.max(.5, Math.abs(Math.cos(Math.asin(Math.max(-1, Math.min(1, Math.sin(u))))))), r, 0, L.rim); ell(ctx, x, ey, r * .5, r * .55, 0, L.eye); dot(ctx, x, ey, Math.max(.5, r * .16), L.eyeCore); }
    else dot(ctx, x, ey, .5, L.eye); }
  ctx.restore();
}
function belfryCowl(ctx, cx, cy, hw, hh, facing, L, t, still, fine) {
  // a hood of weathered sandstone: a peaked silhouette (the point leaning back, away from her facing side on), lit on one side and in
  // shade on the other; from the front a pointed arch with a pale moulding framing her face, the face in the hood's shadow, a candle at
  // each cheek; side on, the arch's edge toward her facing; from behind the plain hood and a lit lancet window
  const C = BOSS_HELMET_STD.belfryCowl, side = facing === 'left' ? -1 : facing === 'right' ? 1 : 0, back = facing === 'up', w = hw * C.grow, lw = Math.max(1, hw * .09);
  const bot = cy + hh * C.drape, top = cy - hh * C.peak, px = cx - side * hw * .3, m = side < 0 ? -1 : 1, X = (x) => cx + m * (x - cx);
  const hood = () => { ctx.beginPath(); ctx.moveTo(X(cx - w * C.flare), bot); ctx.lineTo(X(cx - w * 1.02), cy - hh * .15);
    ctx.quadraticCurveTo(X(cx - w * .98), cy - hh * 1.05, side ? X(px - w * .1) : px, top); ctx.quadraticCurveTo(X(cx + w * .95), cy - hh * 1.0, X(cx + w * (side ? .98 : 1.03)), cy - hh * .25);
    ctx.lineTo(X(cx + w * (side ? .95 : C.flare)), bot); ctx.closePath(); };
  const ax = side ? cx + side * w * .66 : cx, aw = side ? w * .3 : w * C.arch, ay = cy - hh * C.archTop, ab = cy + hh * 1.0;
  const arch = () => { ctx.moveTo(ax - aw, ab); ctx.lineTo(ax - aw, ay + hh * .3); ctx.quadraticCurveTo(ax - aw, ay - hh * .1, ax, ay - hh * .42); ctx.quadraticCurveTo(ax + aw, ay - hh * .1, ax + aw, ay + hh * .3); ctx.lineTo(ax + aw, ab); };
  ctx.save();
  hood(); ctx.lineWidth = lw * 2; ctx.strokeStyle = L.edge; ctx.stroke();
  hood(); if (!back) { arch(); ctx.closePath(); } ctx.fillStyle = L.stone; ctx.fill('evenodd');
  // the shaded half (the far side from the light, which falls from her left above) and the lit crown
  ctx.save(); hood(); if (!back) { arch(); ctx.closePath(); } ctx.clip('evenodd');
  ctx.fillStyle = L.stoneDark; if (side) ctx.fillRect(X(cx - w * 1.3), cy - hh * 2, m * w * 1.0, hh * 4); else if (back) ctx.fillRect(cx + w * .25, cy - hh * 2, w, hh * 4); else ctx.fillRect(cx + w * .1, cy - hh * 2, w * 1.1, hh * 4); // the half in shade
  ctx.fillRect(cx - w * 1.3, cy + hh * .7, w * 2.6, hh); // the drape's lower course, darker
  if (fine) { ctx.globalAlpha = .5; ctx.fillStyle = L.rim; ctx.beginPath(); ctx.moveTo(X(cx - w * .98), cy - hh * .1); ctx.quadraticCurveTo(X(cx - w * .9), cy - hh * 1.0, side ? X(px - w * .1) : px, top + hh * .05); ctx.lineWidth = Math.max(1, hw * .1); ctx.strokeStyle = L.rim; ctx.stroke(); ctx.globalAlpha = 1; } // the lit edge
  if (fine) { ctx.fillStyle = L.edge; ctx.globalAlpha = .35; for (const k of [-.1, .45]) ctx.fillRect(cx - w * 1.1, cy + hh * k, w * 2.2, Math.max(1, hh * .05)); ctx.globalAlpha = 1; } // two faint courses
  ctx.restore();
  if (!back) { // the face in the hood's shadow, the moulding, the candles
    ctx.save(); ctx.beginPath(); arch(); ctx.closePath(); ctx.clip(); ctx.globalAlpha = .5; ctx.fillStyle = L.face; ctx.fillRect(ax - aw, ay - hh * .5, aw * 2, hh * .55); ctx.globalAlpha = .28; ctx.fillRect(ax - aw, ay, aw * 2, bot - ay); ctx.restore();
    ctx.beginPath(); arch(); ctx.lineWidth = Math.max(1.2, hw * .13); ctx.strokeStyle = L.edge; ctx.stroke(); ctx.beginPath(); arch(); ctx.lineWidth = Math.max(1, hw * .08); ctx.strokeStyle = L.rim; ctx.stroke();
    const k = still ? 1 : [1, .84, 1.1, .9, 1.04, .78, .97, 1.08][Math.floor(phase(t, 'belfryCowl', still) * 8) % 8], fy = cy + hh * .35;
    for (const s of side ? [side] : [-1, 1]) { const fx = side ? ax : ax + s * aw * .72;
      if (fine) { ctx.globalAlpha = .35 * k; ell(ctx, fx, fy - hh * .1, hw * .16, hh * .2, 0, L.candle); ctx.globalAlpha = 1; poly(ctx, [fx - hw * .06, fy, fx + hw * .06, fy, fx, fy - hh * .28 * k], L.candle); dot(ctx, fx, fy - hh * .06, Math.max(.5, hw * .03), L.candleHot); }
      else { dot(ctx, fx, fy, .6, L.candleHot); } } }
  else if (fine) { const k = still ? 1 : .9 + .1 * Math.sin(t * 9); ctx.globalAlpha = k; poly(ctx, [cx - hw * .1, cy + hh * .1, cx - hw * .1, cy - hh * .2, cx, cy - hh * .34, cx + hw * .1, cy - hh * .2, cx + hw * .1, cy + hh * .1], L.candle); ctx.globalAlpha = 1; }
  else dot(ctx, cx, cy - hh * .1, .6, L.candle);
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
function spinnerLantern(ctx, cx, cy, hw, hh, facing, L, t, still, fine, moving, layer) {
  // the lantern over her crown (an iron gallery, lit glass behind bars, a red cap), and eight thin jointed legs curling down round her
  // head from the gallery: the far ones behind her head, the near ones over it; two red eyes on her brow from the front
  const C = BOSS_HELMET_STD.spinnerLantern, side = facing === 'left' ? -1 : facing === 'right' ? 1 : 0, back = facing === 'up', ph = phase(t, 'spinnerLantern', still), gy = cy + hh * C.y, lw = Math.max(1, hw * C.w);
  ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  const leg = (s, [kx, ky, tx, ty], j) => { const fl = still ? 0 : Math.sin(ph * TAU + j * 1.3) * C.flex, x0 = cx + s * hw * C.gallery * .8, x1 = cx + s * hw * (kx + fl), y1 = cy + hh * ky, x2 = cx + s * hw * (tx + fl * .6), y2 = cy + hh * ty;
    ctx.beginPath(); ctx.moveTo(x0, gy); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = L.edge; ctx.lineWidth = lw * 1.9; ctx.stroke(); ctx.strokeStyle = L.leg; ctx.lineWidth = lw; ctx.stroke();
    if (fine) { ctx.fillStyle = L.knee; ctx.fillRect(Math.round(x1 - lw * .6), Math.round(y1 - lw * .6), Math.max(1, Math.round(lw * 1.2)), Math.max(1, Math.round(lw * 1.2))); } };
  if (layer === 'behind') { if (side) C.legs.forEach((q, j) => leg(-side, q, j)); else if (!back) C.legs.forEach((q, j) => { if (j === 2) { leg(-1, q, j); leg(1, q, j); } }); }
  if (layer === 'front') {
    if (side) C.legs.forEach((q, j) => leg(side, q, j)); else C.legs.forEach((q, j) => { if (j !== 2 || back) { leg(-1, q, j); leg(1, q, j); } });
    const gw = hw * C.gallery, [gh, gwh] = C.glass, top = gy - hh * gh, ww = hw * gwh;
    ctx.fillStyle = L.glass; ctx.fillRect(cx - ww, top, ww * 2, gy - top); if (fine) { ctx.globalAlpha = .55 + (still ? .2 : .25 * Math.sin(ph * TAU)); ctx.fillStyle = L.glassHot; ctx.fillRect(cx - ww * .55, top + (gy - top) * .2, ww * .6, (gy - top) * .6); ctx.globalAlpha = 1; }
    if (fine) { ctx.fillStyle = L.iron; for (const k of [-1, 0, 1]) ctx.fillRect(Math.round(cx + k * ww * .66 - .5), top, 1, gy - top); }
    ctx.strokeStyle = L.edge; ctx.lineWidth = Math.max(1, lw * .6); ctx.strokeRect(cx - ww, top, ww * 2, gy - top);
    ctx.fillStyle = L.edge; ctx.fillRect(cx - gw - 1, gy - 1, gw * 2 + 2, Math.max(2, hh * .14) + 2); ctx.fillStyle = L.iron; ctx.fillRect(cx - gw, gy, gw * 2, Math.max(1.5, hh * .14));
    poly(ctx, [cx - ww * 1.3, top, cx + ww * 1.3, top, cx, top - hh * C.cap], L.cap); if (fine) poly(ctx, [cx - ww * 1.0, top, cx - ww * .1, top, cx - ww * .05, top - hh * C.cap * .85], L.capLit);
    if (!back) for (const s of side ? [side] : [-1, 1]) dot(ctx, cx + s * hw * (side ? .55 : .3), cy - hh * .45, Math.max(.6, hw * .09), L.eye); }
  ctx.restore();
}
const DRAW = Object.freeze({ 'helm:voidMask': voidMask, 'helm:hoopHalo': hoopHalo, 'helm:belfryCowl': belfryCowl, 'helm:ribbonCrown': ribbonCrown, 'helm:facetHelm': facetHelm, 'helm:mothVeil': mothVeil, 'helm:spinnerLantern': spinnerLantern });
const LAYERED = new Set(['helm:ribbonCrown', 'helm:mothVeil', 'helm:spinnerLantern']); // drawn in two layers: behind her head (before it) and over it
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
