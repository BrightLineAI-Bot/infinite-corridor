// Reactive dungeon floors, drawn (dungeon-floors.ts): the kindling floor's veins, dark until a kill's light runs into them, and its
// hearth; the rune wells, their charge and their pulse. Drawn on the ground after the tiles (renderer.ts), so Close View's ground
// texture carries them too. Bounded: only the tiles in view, a fixed number of marks each, the wells (at most three) and the
// pulse pool; nothing is allocated per frame. Reduced motion: the light is there at once, no flicker, a pulse is one ring.
import { KINDLING, RUNE_WELLS, veinAt } from './dungeon-floors.js?v=r1441-7a8e23b33a63';
import { dungeonTileVisibility } from './dungeon-framework.js?v=r1441-7a8e23b33a63';

const TAU = Math.PI * 2;
const isVein = (R, x, y) => x >= 0 && y >= 0 && x < R.F.W && y < R.F.H && R.F.dist[y * R.F.W + x] >= 0 && veinAt(y * R.F.W + x, R.plan.salt);
const litNow = (R, x, y, now) => R.litAt[y * R.F.W + x] <= now;
// a vein's knot in tile i: off the tile's middle by its salt, so the runs between knots read as cracks, not as a grid
const knot = (i, salt, k) => ((((Math.imul(i + 7, 2246822519) ^ salt) >>> (k ? 11 : 3)) & 255) / 255 - .5) * .46;
// the runs from each vein tile in view to its east and south neighbours that carry a vein, `lit` those whose ends are both lit
function veinPath(ctx, R, s, now, x0, y0, x1, y1, map, lit) {
  const W = R.F.W, salt = R.plan.salt; let n = 0; ctx.beginPath();
  for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const i = y * W + x; if (!isVein(R, x, y) || dungeonTileVisibility(map, x, y) === 'unseen') continue; const on = litNow(R, x, y, now);
    const ax = (x + .5 + knot(i, salt, 0)) * s, ay = (y + .5 + knot(i, salt, 1)) * s;
    for (let k = 0; k < 2; k++) { const X = x + (k ? 0 : 1), Y = y + (k ? 1 : 0); if (!isVein(R, X, Y)) continue; const j = Y * W + X, both = on && litNow(R, X, Y, now); if (both !== lit) continue;
      ctx.moveTo(ax, ay); ctx.lineTo((X + .5 + knot(j, salt, 0)) * s, (Y + .5 + knot(j, salt, 1)) * s); n++; } }
  return n;
}
export function drawDungeonFloor(ctx, g, s, now, l, t, r, b, quiet = false) {
  const R = g?.area === 'dungeon' ? g.map?._floor : null; if (!R) return 0;
  const map = g.map, W = R.F.W, x0 = Math.max(0, l | 0), y0 = Math.max(0, t | 0), x1 = Math.min(W, Math.ceil(r)), y1 = Math.min(R.F.H, Math.ceil(b));
  let drawn = 0;
  if (R.plan.kind === 'kindle') {
    const K = KINDLING, P = K.paint;
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { // the warmth of the lit floor, a flare as the light arrives
      const i = y * W + x; if (R.F.dist[i] < 0 || !(R.litAt[i] <= now) || dungeonTileVisibility(map, x, y) === 'unseen') continue; const age = now - R.litAt[i];
      ctx.globalAlpha = !quiet && age < K.flareMs ? .34 * (1 - age / K.flareMs) + .13 : .13; ctx.fillStyle = P.glow; ctx.fillRect(x * s, y * s, s + 1, s + 1); drawn++; }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (veinPath(ctx, R, s, now, x0, y0, x1, y1, map, false)) { ctx.globalAlpha = .75; ctx.strokeStyle = P.vein; ctx.lineWidth = Math.max(1.5, s * .07); ctx.stroke(); ctx.globalAlpha = .3; ctx.strokeStyle = P.crack; ctx.lineWidth = Math.max(1, s * .025); ctx.stroke(); }
    if (veinPath(ctx, R, s, now, x0, y0, x1, y1, map, true)) { ctx.globalAlpha = .3; ctx.strokeStyle = P.ember; ctx.lineWidth = Math.max(3, s * .26); ctx.stroke(); ctx.globalAlpha = .95; ctx.lineWidth = Math.max(2, s * .085); ctx.stroke();
      ctx.globalAlpha = .9; ctx.strokeStyle = P.core; ctx.lineWidth = Math.max(1, s * .03); ctx.stroke(); }
    ctx.globalAlpha = 1; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
    const h = R.plan.hearth; if (h && h.x >= x0 - 2 && h.x <= x1 + 2 && h.y >= y0 - 2 && h.y <= y1 + 2 && dungeonTileVisibility(map, h.x, h.y) !== 'unseen') {
      const site = g.save?.dungeonFloors?.sites?.[R.plan.id], need = Math.max(1, site?.need | 0), n = Math.min(need, site?.n | 0), kindled = !!site?.kindled, cx = (h.x + .5) * s, cy = (h.y + .5) * s, rad = s * 1.15;
      if (kindled) { const f = quiet ? 1 : .85 + .15 * Math.sin(now / 170) * Math.sin(now / 410); ctx.globalAlpha = .34 * f; ctx.fillStyle = P.glow; ctx.beginPath(); ctx.arc(cx, cy, rad * 1.25, 0, TAU); ctx.fill(); ctx.globalAlpha = .5 * f; ctx.fillStyle = P.ember; ctx.beginPath(); ctx.arc(cx, cy, rad * .7, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = .9; ctx.strokeStyle = kindled ? P.ember : P.ring; ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.stroke();
      for (let k = 0; k < need; k++) { const a = -Math.PI / 2 + k / need * TAU, on = kindled || k < n, px = cx + Math.cos(a) * rad, py = cy + Math.sin(a) * rad, m = Math.max(3, s * (on ? .2 : .14));
        ctx.globalAlpha = 1; ctx.fillStyle = on ? P.core : P.vein; ctx.fillRect(px - m / 2, py - m / 2, m, m); if (on) { ctx.globalAlpha = .45; ctx.fillStyle = P.ember; ctx.fillRect(px - m, py - m, m * 2, m * 2); } }
      ctx.globalAlpha = 1; drawn++;
    }
    return drawn;
  }
  const RW = RUNE_WELLS, P = RW.paint, site = g.save?.dungeonFloors?.sites?.[R.plan.id], wells = R.plan.wells;
  for (let k = 0; k < wells.length; k++) { const q = wells[k]; if (q.x < x0 - 5 || q.x > x1 + 5 || q.y < y0 - 5 || q.y > y1 + 5 || dungeonTileVisibility(map, q.x, q.y) === 'unseen') continue;
    const c = Math.min(RW.charges, site?.c?.[k] | 0), resting = R.rest[k] > now, cx = (q.x + .5) * s, cy = (q.y + .5) * s, rad = s * 1.05, hot = c / RW.charges;
    ctx.globalAlpha = .22; ctx.strokeStyle = P.lit; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.arc(cx, cy, RW.catch * s, 0, TAU); ctx.stroke(); // its reach: a foe slain inside charges it
    ctx.globalAlpha = .5 + .3 * hot; ctx.fillStyle = P.faint; ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.fill();
    ctx.globalAlpha = resting ? .45 : .95; ctx.strokeStyle = c ? P.lit : P.rune; ctx.lineWidth = Math.max(2, s * .07); ctx.beginPath(); ctx.arc(cx, cy, rad, 0, TAU); ctx.stroke();
    ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.arc(cx, cy, rad * .55, 0, TAU); ctx.stroke();
    for (let m = 0; m < 6; m++) { const a = m / 6 * TAU + .26, u = Math.cos(a), v = Math.sin(a); ctx.beginPath(); ctx.moveTo(cx + u * rad * .58, cy + v * rad * .58); ctx.lineTo(cx + u * rad * .95, cy + v * rad * .95); ctx.stroke(); } // the rune's spokes
    for (let m = 0; m < RW.charges; m++) { const a = -Math.PI / 2 + m / RW.charges * TAU, px = cx + Math.cos(a) * rad * .3, py = cy + Math.sin(a) * rad * .3, z = Math.max(3, s * .16), on = m < c; // its charge
      ctx.globalAlpha = on ? 1 : .6; ctx.fillStyle = on ? P.core : P.rune; ctx.beginPath(); ctx.moveTo(px, py - z); ctx.lineTo(px + z * .7, py); ctx.lineTo(px, py + z); ctx.lineTo(px - z * .7, py); ctx.closePath(); ctx.fill(); }
    ctx.globalAlpha = 1; drawn++; }
  const pool = R.pulses, PP = RW.pulse, ms = PP.ms;
  for (let k = 0; k < PP.pool; k++) { const age = now - pool[k * 3 + 2]; if (!(age >= 0 && age < ms)) continue; const u = age / ms, cx = (pool[k * 3] + .5) * s, cy = (pool[k * 3 + 1] + .5) * s;
    const rr = quiet ? PP.radius * s : Math.max(1, PP.radius * s * (.2 + .8 * u)); ctx.globalAlpha = .5 * (1 - u); ctx.strokeStyle = P.edge; ctx.lineWidth = Math.max(4, s * (.34 - u * .2)); ctx.beginPath(); ctx.arc(cx, cy, rr, 0, TAU); ctx.stroke(); // a dark edge, so the ring reads on pale floors
    ctx.globalAlpha = quiet ? .6 * (1 - u) : .95 * (1 - u); ctx.strokeStyle = P.lit; ctx.lineWidth = Math.max(2, s * (.22 - u * .16)); ctx.beginPath(); ctx.arc(cx, cy, quiet ? PP.radius * s : Math.max(1, PP.radius * s * (.2 + .8 * u)), 0, TAU); ctx.stroke();
    ctx.globalAlpha = .25 * (1 - u); ctx.fillStyle = P.lit; ctx.beginPath(); ctx.arc(cx, cy, PP.radius * s * (quiet ? 1 : .2 + .8 * u), 0, TAU); ctx.fill(); drawn++; }
  ctx.globalAlpha = 1; return drawn;
}
