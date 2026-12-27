import { drawHeadPiecePx } from './head-pieces.js?v=r1485-bec67714fe03'; // the crafted head pieces (2026-12-27)
// The frame's looks in Standard View (suit-looks.ts holds the rules): the crystal mask's head and the power suit's helmet drawn
// over the Wayfarer's sprite head (renderer.ts actor, after the body; her head's rect, the Skull Clamp's), and the crystal over the
// suit's own helmet (renderer.ts drawPowerSuit's dome: at (0, -.875u), u = .9 of a tile, about .1u round). Paths and fills only:
// no gradients but the helmet's one, no allocation beyond the path calls, nothing that moves (Reduced Motion is unchanged).
import { drawBossHelmetPx, isBossHelmetStd } from './boss-helmet-view.js?v=r1485-bec67714fe03'; // the boss helmets (2026-12-27)
export const SUIT_LOOKS_STD = Object.freeze({
  crystal: Object.freeze({ grow: 1.14, chin: .12, back: .78 /* the back of the head brought in, seen side on (Tim, 2026-12-24: "more svelte") */, fine: 22 /* a head under this many px tall: no shards or eye cuts */ }),
  helmet: Object.freeze({ grow: 1.16, lift: .05, plate: '#5d636b', plateMid: '#363a41', plateDark: '#1a1c20', edge: '#0a0b0d', visorTop: '#3c5560', visorMid: '#0c1216', visorLow: '#1b2a30', glint: '#9cc6d455', module: '#3b4047' }),
  suitHead: Object.freeze({ y: -.875, rx: .095, ry: .1, grow: 1.12 }), // drawPowerSuit's helmet dome, in u
});
const poly = (ctx, pts, fill) => { ctx.beginPath(); for (let i = 0; i < pts.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); };
// The crystal mask's head, centred (cx, cy) px, `hw` by `hh` px half-size, after the Close View model (crystal-mask-model.ts): a cut
// stone with a squared, angular chin and a clean polished front (a brow line and the bridge of a nose, no eyes), its far half in the
// deep shade, and over the crown a crest of needle-tipped shards swept up and back (away from her facing; seen from the front, leaning
// to one side), one thrown out at an angle.
export function drawCrystalHeadPx(ctx, cx, cy, hw, hh, facing, look) {
  const C = SUIT_LOOKS_STD.crystal, side = facing === 'left' ? -1 : facing === 'right' ? 1 : 0, top = cy - hh, bot = cy + hh, lw = Math.max(1, hw * .08), back = facing === 'up';
  const lean = side ? -side : .45; // the crest sweeps away from the way she looks
  ctx.save();
  if (2 * hh >= C.fine) { const sh = (bx, h, w, dx, c) => poly(ctx, [bx - w, top + hh * .3, bx + w, top + hh * .3, bx + w * .1 + dx * hw, top - h], c); // a needle-tipped shard
    sh(cx + lean * hw * .55, hh * .55, hw * .2, lean * .75, look.deep); sh(cx - lean * hw * .15, hh * .85, hw * .24, lean * .45, look.shard); sh(cx + lean * hw * .2, hh * .7, hw * .2, lean * .6, look.pale);
    sh(cx - lean * hw * .6, hh * .25, hw * .14, -lean * .55, look.shard); } // the crest, then the one thrown out the other way
  const xl = hw * (side > 0 ? C.back : 1), xr = hw * (side < 0 ? C.back : 1); // the half behind her (side on) narrower
  const outline = [cx - xl * .62, top + hh * .1, cx + xr * .62, top + hh * .1, cx + xr, cy - hh * .1, cx + xr * .78, cy + hh * .55, cx + hw * .3, bot + hh * C.chin, cx - hw * .3, bot + hh * C.chin, cx - xl * .78, cy + hh * .55, cx - xl, cy - hh * .1];
  poly(ctx, outline, look.pale);
  const far = side >= 0 ? -1 : 1; // the half turned away
  const xf = far < 0 ? xl : xr; poly(ctx, [cx, top + hh * .1, cx + far * xf * .62, top + hh * .1, cx + far * xf, cy - hh * .1, cx + far * xf * .78, cy + hh * .55, cx + far * hw * .3, bot + hh * C.chin, cx, bot + hh * C.chin], back ? look.pale : look.deep);
  if (!back && 2 * hh >= C.fine * .6) { const nx = cx + side * hw * .3; ctx.fillStyle = look.shard; ctx.fillRect(nx - hw * .06, cy - hh * .2, hw * .12, hh * .55); // the bridge of the nose, lit
    ctx.fillStyle = look.deep; ctx.fillRect(cx - hw * .7 + side * hw * .2, cy - hh * .26, hw * 1.4, Math.max(1, hh * .08)); } // the brow's shadow line
  ctx.lineWidth = lw; ctx.strokeStyle = look.edge; ctx.beginPath(); for (let i = 0; i < outline.length; i += 2) ctx[i ? 'lineTo' : 'moveTo'](outline[i], outline[i + 1]); ctx.closePath(); ctx.stroke();
  ctx.restore();
}
// The power suit's helmet (drawPowerSuit's look) over her sprite's head, centred (cx, cy), `hw` by `hh` px: the graphite dome, the
// smoked visor band across the eyes (wrapping toward her facing; none from behind), a small side module.
export function drawSuitHelmetPx(ctx, cx, cy, hw, hh, facing) {
  const H = SUIT_LOOKS_STD.helmet, side = facing === 'left' ? -1 : facing === 'right' ? 1 : 0, lw = Math.max(1, hw * .06);
  ctx.save();
  const g = ctx.createLinearGradient(cx - hw, cy - hh, cx + hw, cy + hh); g.addColorStop(0, H.plate); g.addColorStop(.4, H.plateMid); g.addColorStop(1, H.plateDark);
  ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(cx, cy, hw, hh, 0, 0, Math.PI * 2); ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = H.edge; ctx.stroke();
  if (facing !== 'up') { const vy = cy - hh * .22, vh = hh * .42, x0 = side > 0 ? cx - hw * .1 : side < 0 ? cx - hw * .95 : cx - hw * .82, x1 = side > 0 ? cx + hw * .95 : side < 0 ? cx + hw * .1 : cx + hw * .82;
    const v = ctx.createLinearGradient(0, vy, 0, vy + vh); v.addColorStop(0, H.visorTop); v.addColorStop(.5, H.visorMid); v.addColorStop(1, H.visorLow); ctx.fillStyle = v; ctx.fillRect(x0, vy, x1 - x0, vh);
    ctx.fillStyle = H.glint; ctx.fillRect(x0 + (x1 - x0) * .2, vy + vh * .12, (x1 - x0) * .4, Math.max(1, vh * .1)); }
  if (side) { ctx.fillStyle = H.module; ctx.fillRect(cx - side * hw * .85 - hw * .14, cy - hh * .25, hw * .28, hh * .42); }
  ctx.restore();
}
// The power suit's own helmet in Standard View when worn without the Headdress (renderer.ts drawPowerSuit; Tim, 2026-12-27: "a bit too
// big... sphere-like... closer to the skull"): a skull-shaped dome in place of the round one, crown, temples and a jaw drawn in,
// in drawPowerSuit's frame (x right, y up negative, units of u; side on, facing +x). The Headdress combination keeps the round dome
// (drawSuitHelmetPx, unchanged). `front`/`side`: the outline's points [x, y] (quadratic control, end) after its start at the crown.
export const SUIT_SKULL_STD = Object.freeze({
  front: Object.freeze({ start: Object.freeze([0, -.968]), path: Object.freeze([[.085, -.965, .085, -.88], [.085, -.818, .052, -.795], [null, null, -.052, -.795], [-.085, -.818, -.085, -.88], [-.085, -.965, 0, -.968]].map((q) => Object.freeze(q))) }),
  side: Object.freeze({ start: Object.freeze([-.01, -.968]), path: Object.freeze([[.088, -.966, .092, -.88], [.09, -.81, .045, -.795], [null, null, -.05, -.795], [-.088, -.83, -.088, -.885], [-.086, -.966, -.01, -.968]].map((q) => Object.freeze(q))) }),
});
export function drawSuitSkullDomePx(ctx, u, side, fill, edge, lw) {
  const P = side ? SUIT_SKULL_STD.side : SUIT_SKULL_STD.front; ctx.beginPath(); ctx.moveTo(P.start[0] * u, P.start[1] * u);
  for (const [cx, cy, x, y] of P.path) { if (cx === null) ctx.lineTo(x * u, y * u); else ctx.quadraticCurveTo(cx * u, cy * u, x * u, y * u); }
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = lw; ctx.strokeStyle = edge; ctx.stroke();
}
// Over her sprite's head rect H ([x, y, w, h] body units; `at` maps them to px, `unit` px a body unit), as the Skull Clamp's head is.
// A boss helmet (boss-helmet-view.ts) takes the frame's clock `t` (s), `still` (Reduced Motion), `dodge` and `moving`: what lies behind
// her head first (only what shows past it), then the helmet over it.
export function drawHeadLookStd(ctx, at, unit, H, facing, kind, look, t = 0, still = true, dodge = false, moving = false) {
  const [x, y] = at(H[0], H[1]), w = H[2] * unit, h = H[3] * unit;
  if (isBossHelmetStd(kind)) { drawBossHelmetPx(ctx, x + w / 2, y + h / 2, w / 2, h / 2, facing, kind, look, t, still, dodge, moving, 'behind'); drawBossHelmetPx(ctx, x + w / 2, y + h / 2, w / 2, h / 2, facing, kind, look, t, still, dodge, moving, 'front'); }
  else if (look?.kind && kind === look.kind) { const C = SUIT_LOOKS_STD.crystal; drawHeadPiecePx(ctx, x + w / 2, y + h / 2, w / 2 * C.grow, h / 2 * C.grow, facing, kind); return; } // a crafted head piece (head-pieces.ts)
  if (kind === 'crystalMask' && look) { const C = SUIT_LOOKS_STD.crystal; drawCrystalHeadPx(ctx, x + w / 2, y + h / 2, w / 2 * C.grow, h / 2 * C.grow, facing, look); }
  else if (kind === 'helmet') { const M = SUIT_LOOKS_STD.helmet; drawSuitHelmetPx(ctx, x + w / 2, y + h / 2 - h * M.lift, w / 2 * M.grow, h / 2 * M.grow, facing); }
}
// The crystal over the power suit's own helmet (drawPowerSuit's arguments: tile x, y, tile size s, facing, now ms, walk frame).
// `kind`: a boss helmet (boss-helmet-view.ts) is drawn there in the crystal's place, on the frame's clock (`still`: Reduced Motion).
export function drawCrystalOverSuitStd(ctx, x, y, s, facing, now, frame, look, kind = 'crystalMask', still = true, dodge = false) {
  const S = SUIT_LOOKS_STD.suitHead, u = s * .9, bob = frame ? Math.abs(Math.sin(now / 1000 * 9)) * u * .012 : 0; // drawPowerSuit's walk bob
  if (isBossHelmetStd(kind)) { const cx = x * s + s / 2, cy = y * s + s * .84 - bob + S.y * u, hw = S.rx * u * S.grow * 1.1, hh = S.ry * u * S.grow;
    drawBossHelmetPx(ctx, cx, cy, hw, hh, facing, kind, look, now / 1000, still, dodge, !!frame, 'behind'); drawBossHelmetPx(ctx, cx, cy, hw, hh, facing, kind, look, now / 1000, still, dodge, !!frame, 'front'); return; }
  if (look?.kind) { drawHeadPiecePx(ctx, x * s + s / 2, y * s + s * .84 - bob + S.y * u, S.rx * u * S.grow * 1.1, S.ry * u * S.grow, facing, look.kind); return; } // a crafted head piece in the helmet's place
  if (kind !== 'crystalMask') return;
  drawCrystalHeadPx(ctx, x * s + s / 2, y * s + s * .84 - bob + S.y * u, S.rx * u * S.grow * 1.1, S.ry * u * S.grow, facing, look);
}
