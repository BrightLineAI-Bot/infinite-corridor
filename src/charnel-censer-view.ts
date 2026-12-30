// The Charnel Censer's presentation (charnel-censer.ts holds the rules). Presentation only: the Standard View's canvas drawing of the
// censer (carried and swinging), its smoke, the Incense haze on smoked foes, the HUD readout, the Sexton's Lychgate and the icon.
// Close View holds the censer as hero gear and draws the swing, smoke and haze as models (charnel-censer-cv.ts). Nothing here
// allocates per frame.
//
// THE CENSER (original): a thurible of bone and brass: a brass bowl ringed with a cage of pale bone ribs under a domed lid, an ember
// glowing through the gaps, hung on a dark chain from a short bone grip. At rest it sways below her hand; in the chain it whirls out
// on its chain to the swing's reach and trails smoke, grey with gold in it. The Drop lifts it overhead and brings it down.
import { CHARNEL_CENSER as C, thuribleAt, markReadyIn, requiemOn, censerBand, censerBands } from './charnel-censer.ts';
import { chargeRingSpec, ringFromBands, drawChargeRing, windowOf } from './charge-ring.ts';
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
// The Censer's charge ring (combat-visuals.ts draws every ring last; Close View draws the same pass on its floor). A band on cooldown greys.
const RING = chargeRingSpec({ small: '#cdb36d', medium: '#f2ead4', full: '#ffe6a0', track: '#3a3226' });
export function drawCenserRing(ctx, game, toScreen, s, t) {
  const H = game?.weaponArts?.hold, K = game?.censer, p = game?.player; if (!H?.on || !p || !game.censerLadder?.()) return null;
  const k = typeof game.chargeQuicken === 'function' ? Number(game.chargeQuicken(C.ladder.breath.span)) || 1 : 1, b = censerBands(k);
  ringFromBands(RING, b, H.held, k, windowOf(game), true); RING.flash = K ? K.bandFlash / .35 : 0; RING.fullOff = !!(K && K.cd.full > 0);
  const [x, y] = toScreen({ x: p.x + .5, y: p.y + .45 });
  ctx.save(); try { return drawChargeRing(ctx, x, y, .66 * s, RING, quiet(game), t); } finally { ctx.restore(); }
}
// The ladder's flashes and the Orbit Spin's reach, and Requiem's glow round her (Standard View; Close View: charnel-censer-cv.ts).
const ME = { x: 0, y: 0 };
export function drawCenserArts(ctx, game, toScreen, s, t, capture = null) {
  const K = game?.censer, p = game?.player; if (!K || !p || capture) return 0; const still = quiet(game); let n = 0;
  ctx.save(); try {
    if (K.requiem > 0) { ME.x = p.x + .5; ME.y = p.y + .45; const [x, y] = toScreen(ME), pulse = still ? .8 : .65 + .35 * Math.sin(t * 5), fade = clamp(K.requiem / 1.5); n++;
      ctx.globalAlpha = .22 * pulse * fade; ctx.fillStyle = L.ember; ctx.beginPath(); ctx.ellipse(x, y + s * .25, s * .75, s * .42, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = .8 * fade; ctx.strokeStyle = L.brassLit; ctx.lineWidth = Math.max(1.5, s * .05); ctx.setLineDash(DASH(s)); ctx.beginPath(); ctx.ellipse(x, y + s * .25, s * .8, s * .45, still ? 0 : t, 0, TAU); ctx.stroke(); ctx.setLineDash(NO_DASH); }
    const S = K.spin; if (S.on) { ME.x = p.x + .5; ME.y = p.y + .45; const [x, y] = toScreen(ME), r = S.reach * s, a = Math.atan2(Number(game.save?.lastAim?.y) || 0, Number(game.save?.lastAim?.x) || 1), h = C.spin.cone.degrees / 2 * Math.PI / 180; n++;
      ctx.globalAlpha = .28; ctx.fillStyle = L.smokeGold; ctx.beginPath(); if (S.walking) { ctx.moveTo(x, y); ctx.arc(x, y, r, a - h, a + h); ctx.closePath(); } else ctx.ellipse(x, y, r, r * .62, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = .7; ctx.strokeStyle = L.brassLit; ctx.lineWidth = Math.max(1.5, s * .045); ctx.beginPath(); if (S.walking) { ctx.moveTo(x, y); ctx.arc(x, y, r, a - h, a + h); ctx.closePath(); } else ctx.ellipse(x, y, r, r * .62, 0, 0, TAU); ctx.stroke(); }
    for (const q of K.flashes) { if (!(q.life > 0) || q.kind === 'ring' || q.kind === 'cone') continue; n++; const u = 1 - q.life / q.max, [x, y] = toScreen(q), r = q.r * s * (q.kind === 'slam' ? (.3 + .7 * (still ? 1 : u)) : 1);
      ctx.globalAlpha = .9 * (1 - u); ctx.strokeStyle = q.kind === 'slam' ? L.ember : L.brassLit; ctx.lineWidth = Math.max(2, s * (q.kind === 'slam' ? .16 : .08) * (1 - u * .6));
      ctx.beginPath(); if (q.kind === 'sweep') { const h = C.ladder.medium.sweep.degrees / 2 * Math.PI / 180; ctx.arc(x, y, r, q.a - h, q.a + h); } else ctx.ellipse(x, y, r, r * .62, 0, 0, TAU); ctx.stroke(); }
  } finally { ctx.restore(); }
  return n;
}
// The HUD readout (main.ts updateHud's #weaponMeter).
export function censerHud(game) {
  const R = liveRemains(game), mark = markReadyIn(game), req = Number(game?.censer?.requiem) || 0, H = game?.weaponArts?.hold, k = typeof game?.chargeQuicken === 'function' ? Number(game.chargeQuicken(C.ladder.breath.span)) || 1 : 1;
  const band = H?.on && game?.censerLadder?.() ? censerBand(H.held, k) : '', L = C.ladder;
  if (band) return { heaps: R.heaps, bombs: R.bomb, marks: R.marks, markIn: mark, requiem: req, band, text: `${C.name} · ${band === 'small' ? L.small.name : band === 'medium' ? L.medium.name : L.full.name}` };
  return { heaps: R.heaps, bombs: R.bomb, marks: R.marks, markIn: mark, requiem: req, band: '', armed: !!game?.weaponArts?.armed, presses: Number(game?.weaponArts?.presses) || 0,
    text: `${C.name}${game?.weaponArts?.armed ? ' · armed' : ''} · heaps ${R.heaps}${R.bomb ? ` (${R.bomb} bomb${R.bomb === 1 ? '' : 's'})` : ''}${R.marks ? ` · ${R.marks} rising` : ''}${req > 0 ? ` · REQUIEM ${req.toFixed(1)}s` : mark > 0 ? ` · mark ${mark.toFixed(1)}s` : ' · mark ready'}` };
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
