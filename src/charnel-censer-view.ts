// The Charnel Censer's presentation (charnel-censer.ts holds the rules). Presentation only: the Standard View's canvas drawing of the
// censer (carried and swinging), its smoke, the Incense haze on smoked foes, the HUD readout, the Sexton's Lychgate and the icon.
// Close View holds the censer as hero gear and draws the swing, smoke and haze as models (charnel-censer-cv.ts). Nothing here
// allocates per frame.
//
// THE CENSER (original): a thurible of bone and brass: a brass bowl ringed with a cage of pale bone ribs under a domed lid, an ember
// glowing through the gaps, hung on a dark chain from a short bone grip. At rest it sways below her hand; in the chain it whirls out
// on its chain to the swing's reach and trails smoke, grey with gold in it. The Drop lifts it overhead and brings it down.
import { CHARNEL_CENSER as C, thuribleAt, markReadyIn, requiemOn } from './charnel-censer.ts';
import { liveRemains } from './remains.ts';

const L = C.look, TAU = Math.PI * 2;
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(x) ? x : lo));
const quiet = (game) => !!(game?.presentation?.reduceMotion || game?.presentation?.safeMode);
const low = (game) => game?.presentation?.effectiveQuality === 'low';
export const CENSER_LOOK = Object.freeze({
  std: Object.freeze({ ball: .17, hang: .42, grip: .14 }),
  // the swing sweep in the censer's colours (melee-swing.ts drawSwingSweep's look; `blade` null: this module draws the censer)
  swing: Object.freeze({ wedge: '#6b5a3a', cue: '#e8d8a8', glow: 'rgba(214,182,110,1)', edge: '#f4e6c0', blade: null, shaft: '#6b5a3a', head: '#f4e6c0', lane: 0, laneFromHilt: false }),
});
const V = CENSER_LOOK;
export const censerSwingLook = () => V.swing;

// The thurible at (x, y) px, `r` px in radius; `ember` (0..1) its glow; `tilt` its swing.
export function drawThurible(ctx, x, y, r, ember = 1, tilt = 0, alpha = 1) {
  ctx.save(); try {
    ctx.globalAlpha = alpha; ctx.translate(x, y); ctx.rotate(tilt);
    if (ember > .05) { ctx.globalAlpha = alpha * .3 * ember; ctx.fillStyle = L.ember; ctx.beginPath(); ctx.arc(0, 0, r * 1.6, 0, TAU); ctx.fill(); ctx.globalAlpha = alpha; }
    ctx.fillStyle = '#2a2016'; ctx.beginPath(); ctx.arc(0, r * .08, r * 1.08, 0, TAU); ctx.fill(); // its outline
    ctx.fillStyle = L.brass; ctx.beginPath(); ctx.arc(0, r * .15, r * .95, 0, Math.PI); ctx.closePath(); ctx.fill(); // the bowl
    ctx.fillStyle = L.brassLit; ctx.beginPath(); ctx.ellipse(0, r * .15, r * .95, r * .28, 0, 0, TAU); ctx.fill(); // its rim
    ctx.fillStyle = L.ember; ctx.globalAlpha = alpha * (.6 + .4 * ember); ctx.beginPath(); ctx.ellipse(0, r * .05, r * .6, r * .2, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = alpha; // the coals
    ctx.strokeStyle = L.bone; ctx.lineWidth = Math.max(1.2, r * .2); ctx.lineCap = 'round';
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(i * r * .36, r * .1); ctx.quadraticCurveTo(i * r * .5, -r * .6, 0, -r * .95); ctx.stroke(); } // the cage of bone ribs
    ctx.fillStyle = L.brass; ctx.beginPath(); ctx.arc(0, -r * .95, r * .22, 0, TAU); ctx.fill(); // the lid's crown, where the chain meets it
  } finally { ctx.restore(); }
}
function chain(ctx, ax, ay, bx, by, s, sag = .12) {
  const mx = (ax + bx) / 2, my = (ay + by) / 2 + s * sag;
  ctx.strokeStyle = '#1e1810'; ctx.lineWidth = Math.max(2, s * .05); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke();
  ctx.strokeStyle = L.chain; ctx.lineWidth = Math.max(1, s * .028); ctx.setLineDash(DASH(s)); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my, bx, by); ctx.stroke(); ctx.setLineDash(NO_DASH);
}
const DASH_A = [2, 1.5], NO_DASH = [];
const DASH = (s) => { DASH_A[0] = Math.max(2, s * .05); DASH_A[1] = Math.max(1.5, s * .03); return DASH_A; };
// Carried (x, y: her hand, px): the bone grip in her hand and the thurible swaying below it on its chain.
export function drawCenserHeld(ctx, x, y, s, facing, game, now) {
  const side = facing === 'left' ? -1 : 1, still = quiet(game), sway = still ? 0 : Math.sin((Number(now) || 0) / 380) * .35;
  const gx = x + side * s * .24, gy = y + s * .02, bx = gx + Math.sin(sway) * s * V.std.hang, by = gy + Math.cos(sway) * s * V.std.hang;
  ctx.save(); try { ctx.lineCap = 'round';
    ctx.strokeStyle = L.boneShade; ctx.lineWidth = Math.max(2.5, s * .07); ctx.beginPath(); ctx.moveTo(gx - side * s * .06, gy - s * .04); ctx.lineTo(gx + side * s * .04, gy + s * .02); ctx.stroke(); // the grip
    chain(ctx, gx, gy, bx, by - s * V.std.ball * .9, s, .02);
    drawThurible(ctx, bx, by, s * V.std.ball, requiemOn(game) ? 1 : .8, -sway * .6);
  } finally { ctx.restore(); }
}
// On a swing (melee-swing.ts swingIndicator `q`): the sweep in its colours, the chain from her hand out to the thurible at the swing's
// drawn angle and reach, the thurible itself. `sweep` is melee-swing.ts drawSwingSweep.
const AT = { x: 0, y: 0, z: 0, a: 0, swinging: false };
export function drawCenserSwing(ctx, q, sx, sy, s, game, now, sweep) {
  if (typeof sweep === 'function') sweep(ctx, q, sx, sy, s, V.swing);
  if (!(q.weight > .02)) return;
  const at = thuribleAt(game, now, AT, q), hx = sx(q.x + Math.cos(q.aim) * .18), hy = sy(q.y + Math.sin(q.aim) * .18), bx = sx(at.x), by = sy(at.y) - (at.z - .45) * s;
  ctx.save(); try { ctx.lineCap = 'round'; ctx.globalAlpha = clamp(q.weight);
    chain(ctx, hx, hy, bx, by, s, q.phase === 'active' ? 0 : .08);
    drawThurible(ctx, bx, by, s * V.std.ball * 1.1, q.phase === 'active' ? 1 : .8, at.a + Math.PI / 2, clamp(q.weight));
  } finally { ctx.restore(); }
}
// The smoke (K.puffs, rules' coordinates) and the Incense haze on smoked foes, in Standard View (Close View: charnel-censer-cv.ts).
const FOE = { x: 0, y: 0 };
export function drawCenserEffects(ctx, game, toScreen, s, t, capture = null) {
  const K = game?.censer; if (!K || capture) return 0; const lo = low(game), still = quiet(game); let n = 0;
  ctx.save(); try {
    for (const q of K.puffs) { if (!(q.life > 0)) continue; n++; const u = 1 - q.life / q.max, [x, y] = toScreen(q), r = q.r * s * (1 + u * .8);
      ctx.globalAlpha = .32 * (1 - u); ctx.fillStyle = q.gold ? L.smokeGold : L.smoke; ctx.beginPath(); ctx.arc(x, y - q.z * s, r, 0, TAU); ctx.fill();
      if (!lo) { ctx.globalAlpha = .18 * (1 - u); ctx.beginPath(); ctx.arc(x + r * .4, y - q.z * s - r * .3, r * .6, 0, TAU); ctx.fill(); } }
    for (const q of K.incense) { if (!q.on || !q.foe || q.foe.dead || !(q.left > 0)) continue; n++;
      const e = q.foe; FOE.x = e.x + .5; FOE.y = e.y + .45; const [x, y] = toScreen(FOE), k = q.stacks / C.incense.max, fade = clamp(q.left / .6), r = s * (.42 + .1 * k), drift = still ? 0 : t * .9;
      ctx.globalAlpha = (.12 + .16 * k) * fade; ctx.fillStyle = L.haze; ctx.beginPath(); ctx.ellipse(x, y - s * .1, r * 1.1, r * .9, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = L.hazeGold; for (let i = 0; i < (lo ? 2 : 4); i++) { const a = drift + i * TAU / 4 + e.x; ctx.globalAlpha = (.18 + .2 * k) * fade; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * .8, y - s * .15 + Math.sin(a) * r * .5 - (still ? 0 : ((t * .6 + i * .25) % 1) * s * .25), s * (.06 + .03 * k), 0, TAU); ctx.fill(); }
      ctx.globalAlpha = .9 * fade; ctx.fillStyle = L.brassLit; for (let i = 0; i < q.stacks; i++) { ctx.beginPath(); ctx.arc(x + (i - (q.stacks - 1) / 2) * s * .11, y - s * .78, Math.max(1.5, s * .035), 0, TAU); ctx.fill(); } } // a gold pip a stack, over its head
  } finally { ctx.restore(); }
  return n;
}
// The HUD readout (main.ts updateHud's #weaponMeter).
export function censerHud(game) {
  const R = liveRemains(game), mark = markReadyIn(game), req = Number(game?.censer?.requiem) || 0;
  return { heaps: R.heaps, bombs: R.bomb, marks: R.marks, markIn: mark, requiem: req,
    text: `${C.name} · heaps ${R.heaps}${R.bomb ? ` (${R.bomb} bomb${R.bomb === 1 ? '' : 's'})` : ''}${R.marks ? ` · ${R.marks} rising` : ''}${req > 0 ? ` · REQUIEM ${req.toFixed(1)}s` : mark > 0 ? ` · mark ${mark.toFixed(1)}s` : ' · mark ready'}` };
}

// ---------------------------------------------------------------- the Sexton's Lychgate and the icon
// A roofed churchyard gate: two grey timber posts on stone, a pitched roof of dark shingles, the bier-stone beneath, the Censer hanging
// from the tie-beam on its chain (gone once taken).
export function drawLychgate(ctx, o, s) {
  const x = (o.x + .5) * s, y = (o.y + .5) * s, open = o.state === 'opened';
  ctx.save(); try {
    ctx.fillStyle = '#6e6a62'; ctx.fillRect(x - s * .34, y + s * .1, s * .68, s * .14); ctx.fillStyle = '#85807a'; ctx.fillRect(x - s * .34, y + s * .1, s * .68, s * .04); // the bier-stone
    ctx.fillStyle = '#56504a'; ctx.fillRect(x - s * .46, y + s * .14, s * .14, s * .1); ctx.fillRect(x + s * .32, y + s * .14, s * .14, s * .1); // the posts' stone footings
    ctx.fillStyle = '#5d5144'; ctx.fillRect(x - s * .43, y - s * .46, s * .08, s * .62); ctx.fillRect(x + s * .35, y - s * .46, s * .08, s * .62); // the timber posts
    ctx.fillStyle = '#4a4036'; ctx.fillRect(x - s * .46, y - s * .5, s * .92, s * .07); // the tie-beam
    ctx.fillStyle = '#2f2a26'; ctx.beginPath(); ctx.moveTo(x - s * .6, y - s * .46); ctx.lineTo(x, y - s * .86); ctx.lineTo(x + s * .6, y - s * .46); ctx.closePath(); ctx.fill(); // the roof
    ctx.strokeStyle = '#46403a'; ctx.lineWidth = 1; for (let i = 1; i < 4; i++) { const k = i / 4; ctx.beginPath(); ctx.moveTo(x - s * .6 * (1 - k * .9), y - s * (.46 + .4 * k * .9)); ctx.lineTo(x + s * .6 * (1 - k * .9), y - s * (.46 + .4 * k * .9)); ctx.stroke(); } // shingle courses
    if (!open) { chain(ctx, x, y - s * .44, x, y - s * .14, s, 0); drawThurible(ctx, x, y - s * .05, s * .12, .5, 0); }
  } finally { ctx.restore(); }
}
export function drawCenserIcon(ctx, x, y, size) { ctx.save(); try { chain(ctx, x - size * .3, y - size * .35, x + size * .05, y + size * .05, size, 0); drawThurible(ctx, x + size * .1, y + size * .15, size * .22, .9, -.4); } finally { ctx.restore(); } }
