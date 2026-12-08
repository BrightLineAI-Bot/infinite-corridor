// Standard View drawings for the cosmetics plan (step 2): the Cinder Pike in hand and the Wardrobe cache. Canvas 2D paths only,
// no allocation beyond the path calls the other sprite drawings make.
import { QUANDRIX } from './quandrix-staff.js?v=r1200-eccb2bd0ff74';
//
// The Cinder Pike (Tim, 2026-11-28: "its own drawing, similar to the staff but clearly a spear"): drawn as quandrix-staff.ts
// drawQuandrixStaff draws the staff, held upright at the side the Wayfarer faces and tipped toward the aim while it strikes, but
// longer and plainer: a dark-outlined wooden shaft from below the hand, a wrapped grip, a small iron socket collar and a long
// leaf-shaped iron point whose lower half glows ember (the cinder). In body units of the sprite's size `s`; the colours are the
// Close View pike's (close-view-models.ts CINDER_PIKE_COLOURS). A skin's `pike` colours (cosmetics.ts) replace them.
export const CINDER_PIKE_STD = Object.freeze({
  length: .92, below: .4, above: .56, hand: Object.freeze([.26, .12]), tilt: .14, thrust: .2, // the shaft's length and its share below/above the hand; the hand's offset; the idle tilt; the strike's reach forward
  shaft: .07, outline: .1, wrap: Object.freeze([.06, -.08, .085]), collar: Object.freeze([.05, .045]), // widths (s), the wrap's span (shaft lengths) and width
  head: Object.freeze({ length: .2, width: .065, glow: .08 }), // the leaf point: its length (s), half width (s), the ember glow's radius (s)
  colors: Object.freeze({ outline: '#1c140c', shaft: '#7a5a3c', wrap: '#5a4330', collar: '#3a4246', iron: '#c4c8c6', ember: '#f3a55c', glow: '#f3a55c' }),
});
// (cx, cy): the sprite's centre in pixels, as drawQuandrixStaff takes it. `colors`: a skin's (null: the default).
export function drawCinderPikeStd(ctx, cx, cy, s, facing, attacking, aim = null, colors = null) {
  const P = CINDER_PIKE_STD, C = colors || P.colors, side = facing === 'left' ? -1 : 1, hx = cx + side * s * P.hand[0], hy = cy + s * P.hand[1], L = s * P.length;
  let tilt = side * P.tilt, reach = 0;
  if (attacking) { const a = Math.atan2(aim?.y ?? 0, aim?.x ?? side) + Math.PI / 2; tilt = Math.max(-1.3, Math.min(1.3, a > Math.PI ? a - Math.PI * 2 : a)); reach = s * P.thrust; }
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(tilt); ctx.translate(0, -reach);
  const top = -L * P.above, bottom = L * P.below, H = P.head, base = top + s * H.length * .1;
  ctx.lineCap = 'round'; ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(3, s * P.outline); ctx.beginPath(); ctx.moveTo(0, bottom); ctx.lineTo(0, top); ctx.stroke();
  ctx.strokeStyle = C.shaft; ctx.lineWidth = Math.max(2, s * P.shaft); ctx.stroke();
  ctx.strokeStyle = C.wrap; ctx.lineWidth = Math.max(2.5, s * P.wrap[2]); ctx.beginPath(); ctx.moveTo(0, L * P.wrap[0]); ctx.lineTo(0, L * P.wrap[1]); ctx.stroke();
  ctx.fillStyle = C.collar; ctx.fillRect(-s * P.collar[0], top - s * P.collar[1], s * P.collar[0] * 2, s * P.collar[1] * 1.2);
  ctx.fillStyle = C.glow + '55'; ctx.beginPath(); ctx.arc(0, base - s * H.length * .3, s * H.glow, 0, 7); ctx.fill();
  const y0 = top - s * P.collar[1], y1 = y0 - s * H.length, wide = y0 - s * H.length * .38;
  ctx.fillStyle = C.ember; ctx.beginPath(); ctx.moveTo(0, y0); ctx.lineTo(s * H.width, wide); ctx.lineTo(0, wide - s * .02); ctx.lineTo(-s * H.width, wide); ctx.closePath(); ctx.fill(); // the lower, ember-lit facets
  ctx.fillStyle = C.iron; ctx.strokeStyle = C.outline; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-s * H.width, wide); ctx.lineTo(0, y1); ctx.lineTo(s * H.width, wide); ctx.lineTo(0, wide - s * .02); ctx.closePath(); ctx.fill(); ctx.stroke(); // the iron point to the tip
  ctx.restore();
}
// The Wardrobe cache (cosmetics.ts): a small lidded box bound in pale crystal with a prismatic glint, a soft light over it while it
// waits; opened, the lid stands back and the glint is gone.
export function drawWardrobeCache(ctx, o, s, now) {
  const cx = (o.x + .5) * s, cy = (o.y + .62) * s, open = o.state === 'opened', pulse = open ? 0 : .5 + .5 * Math.sin(now / 520 + o.x);
  ctx.save();
  if (!open) { const g = ctx.createRadialGradient(cx, cy - s * .1, 0, cx, cy - s * .1, s * .75); g.addColorStop(0, `rgba(190,236,255,${.22 + .12 * pulse})`); g.addColorStop(1, 'rgba(190,236,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy - s * .1, s * .75, 0, 7); ctx.fill(); }
  ctx.fillStyle = '#00000038'; ctx.beginPath(); ctx.ellipse(cx, cy + s * .2, s * .32, s * .08, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#3b4a5e'; ctx.fillRect(cx - s * .28, cy - s * .12, s * .56, s * .32); // the box
  ctx.fillStyle = '#5f7896'; ctx.fillRect(cx - s * .28, cy - s * .12, s * .56, s * .05);
  ctx.fillStyle = '#cfe9f6'; ctx.fillRect(cx - s * .3, cy - s * .02, s * .6, s * .045); ctx.fillRect(cx - s * .03, cy - s * .12, s * .06, s * .32); // crystal bands
  if (open) { ctx.fillStyle = '#2a3646'; ctx.fillRect(cx - s * .28, cy - s * .3, s * .56, s * .14); }
  else {
    ctx.fillStyle = '#4c5f78'; ctx.beginPath(); ctx.moveTo(cx - s * .3, cy - s * .12); ctx.lineTo(cx - s * .24, cy - s * .26); ctx.lineTo(cx + s * .24, cy - s * .26); ctx.lineTo(cx + s * .3, cy - s * .12); ctx.closePath(); ctx.fill(); // the lid
    ctx.fillStyle = '#eaf7ff'; ctx.beginPath(); ctx.moveTo(cx, cy - s * (.46 + .03 * pulse)); ctx.lineTo(cx + s * .07, cy - s * .32); ctx.lineTo(cx, cy - s * .22); ctx.lineTo(cx - s * .07, cy - s * .32); ctx.closePath(); ctx.fill(); // the crystal on the lid
    ctx.fillStyle = '#f1ddf6'; ctx.beginPath(); ctx.moveTo(cx, cy - s * (.46 + .03 * pulse)); ctx.lineTo(cx + s * .07, cy - s * .32); ctx.lineTo(cx, cy - s * .32); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7fe7ff'; ctx.fillRect(cx - s * .02, cy - s * .35, s * .04, s * .04);
  }
  ctx.restore();
}
// The Quandrix Staff's colours with a skin's overrides (cosmetics.ts std.staff: shaft, wrap and metal), merged once per skin; null
// (no skin) keeps drawQuandrixStaff's own colours exactly (Tim: the staff keeps its look).
const STAFF_COLOURS = new WeakMap();
export function quandrixStaffColors(over) {
  if (!over) return null;
  let c = STAFF_COLOURS.get(over); if (!c) { c = Object.freeze({ ...QUANDRIX.colors, ...over }); STAFF_COLOURS.set(over, c); }
  return c;
}
