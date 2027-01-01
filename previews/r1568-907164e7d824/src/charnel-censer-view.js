// The Charnel Censer's presentation (charnel-censer.ts holds the rules). Presentation only: the Standard View's canvas drawing of the
// censer (carried and swinging), its smoke, the Incense haze on smoked foes, the HUD readout, the Sexton's Lychgate and the icon.
// Close View holds the censer as hero gear and draws the swing, smoke and haze as models (charnel-censer-cv.ts). Nothing here
// allocates per frame.
//
// THE CENSER (original): a thurible of bone and brass: a brass bowl ringed with a cage of pale bone ribs under a domed lid, an ember
// glowing through the gaps, hung on a dark chain from a short bone grip. At rest it sways below her hand; in the chain it whirls out
// on its chain to the swing's reach and trails smoke, grey with gold in it. The Drop lifts it overhead and brings it down.
import { CHARNEL_CENSER as C, markReadyIn, requiemOn, censerBand, censerBands } from './charnel-censer.js?v=r1568-907164e7d824';
import { chargeRingSpec, ringFromBands, drawChargeRing, windowOf } from './charge-ring.js?v=r1568-907164e7d824';
import { liveRemains } from './remains.js?v=r1568-907164e7d824';
import { golemHud } from './corpse-golem.js?v=r1568-907164e7d824'; // the Flesh Giant's time on the HUD
import { CENSER_RIG } from './charnel-censer-rig.js?v=r1568-907164e7d824';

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
// The censer in Standard View, wherever it is (carried, swung, spun, charged): the bone grip in her hand, the chain through the rope's
// nodes (charnel-censer-rig.ts; its first node is set on her hand at (x, y) px, the rest drawn by the same offset, height lifting them
// up the screen), and the thurible at its end, tilted along the last link. Before the rope exists: hanging below her hand.
const PROJ = { ox: 0, oy: 0, s: 1 };
const px = (x) => x * PROJ.s + PROJ.ox, py = (y, z) => (y - z * .62) * PROJ.s + PROJ.oy;
export function drawCenserHeld(ctx, x, y, s, facing, game, now) {
  const side = facing === 'left' ? -1 : 1, R = game?.censerRig, gx = x + side * s * .24, gy = y + s * .02;
  ctx.save(); try { ctx.lineCap = 'round';
    ctx.strokeStyle = L.boneShade; ctx.lineWidth = Math.max(2.5, s * .07); ctx.beginPath(); ctx.moveTo(gx - side * s * .06, gy - s * .04); ctx.lineTo(gx + side * s * .04, gy + s * .02); ctx.stroke(); // the grip
    if (!R?.init) { chain(ctx, gx, gy, gx, gy + s * V.std.hang - s * V.std.ball * .9, s, .02); drawThurible(ctx, gx, gy + s * V.std.hang, s * V.std.ball, .8, 0); return; }
    const P = R.p, N = CENSER_RIG.nodes; PROJ.s = s; PROJ.ox = gx - P[0] * s; PROJ.oy = gy - (P[1] - P[2] * .62) * s;
    ctx.strokeStyle = '#1e1810'; ctx.lineWidth = Math.max(2, s * .05); ctx.beginPath(); ctx.moveTo(px(P[0]), py(P[1], P[2])); for (let i = 1; i < N; i++) ctx.lineTo(px(P[i * 3]), py(P[i * 3 + 1], P[i * 3 + 2])); ctx.stroke();
    ctx.strokeStyle = L.chain; ctx.lineWidth = Math.max(1, s * .028); ctx.setLineDash(DASH(s)); ctx.beginPath(); ctx.moveTo(px(P[0]), py(P[1], P[2])); for (let i = 1; i < N; i++) ctx.lineTo(px(P[i * 3]), py(P[i * 3 + 1], P[i * 3 + 2])); ctx.stroke(); ctx.setLineDash(NO_DASH);
    const e = (N - 1) * 3, d = e - 3, ex = px(P[e]), ey = py(P[e + 1], P[e + 2]), tilt = Math.atan2(ex - px(P[d]), -(ey - py(P[d + 1], P[d + 2])));
    const swing = !!game.pendingMeleeContact || !!game.censer?.spin?.on || !!game.weaponArts?.hold?.on; drawThurible(ctx, ex, ey + s * V.std.ball * .8, s * V.std.ball * (swing ? 1.1 : 1), swing || requiemOn(game) ? 1 : .8, tilt);
  } finally { ctx.restore(); }
}
// On a swing (melee-swing.ts swingIndicator `q`): the sweep in its colours (the censer itself is drawn by drawCenserHeld on its rope).
export function drawCenserSwing(ctx, q, sx, sy, s, game, now, sweep) { if (typeof sweep === 'function') sweep(ctx, q, sx, sy, s, V.swing); void game; void now; }
// The ground (the renderer's ground pass, so Close View captures it into its floor): the Slam's crater (a scorched ring, cracks and
// a molten rim), the Burst's and the Lances' marks, the Orbit Spin's reach (a dashed ring standing, a wedge walking) and Requiem's
// glowing circle at her feet.
const ME = { x: 0, y: 0 };
export function drawCenserGround(ctx, game, s, now = 0) {
  const K = game?.censer, p = game?.player; if (!K || !p || !(s > 0)) return 0; const still = quiet(game), t = now / 1000; let n = 0;
  ctx.save(); try { ctx.lineCap = 'round';
    for (const q of K.flashes) { if (!(q.life > 0)) continue; const u = 1 - q.life / q.max, x = q.x * s, y = (q.y + .2) * s, r = q.r * s;
      if (q.kind === 'slam') { n++; const k = still ? 1 : Math.min(1, u * 3); ctx.globalAlpha = .55 * (1 - u * .7); ctx.fillStyle = '#1d1610'; ctx.beginPath(); ctx.ellipse(x, y, r * .7 * k, r * .45 * k, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = L.ember; ctx.lineWidth = Math.max(2, s * .09 * (1 - u)); ctx.globalAlpha = .95 * (1 - u); ctx.beginPath(); ctx.ellipse(x, y, r * k, r * .62 * k, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = '#2a1c10'; ctx.lineWidth = Math.max(1.5, s * .045); for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + .3, l = r * (.5 + .4 * ((i * 7) % 5) / 5) * k; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l * .55, y + Math.sin(a + .25) * l * .34); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * .62); ctx.stroke(); } }
      else if (q.kind === 'small') { n++; ctx.globalAlpha = .5 * (1 - u); ctx.strokeStyle = L.brassLit; ctx.lineWidth = Math.max(1.5, s * .05); ctx.setLineDash(DASH(s)); ctx.beginPath(); ctx.ellipse(x, y, r * (.4 + .6 * (still ? 1 : u)), r * .62 * (.4 + .6 * (still ? 1 : u)), 0, 0, TAU); ctx.stroke(); ctx.setLineDash(NO_DASH); }
      else if (q.kind === 'sweep') { n++; const h = C.ladder.medium.sweep.degrees / 2 * Math.PI / 180; ctx.globalAlpha = .35 * (1 - u); ctx.fillStyle = L.smokeGold; ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, q.a - h, q.a + h); ctx.closePath(); ctx.fill(); } }
    if (K.spin.on) { n++; const S = K.spin, a = Math.atan2(Number(game.save?.lastAim?.y) || 0, Number(game.save?.lastAim?.x) || 1), h = C.spin.cone.degrees / 2 * Math.PI / 180, x = (p.x + .5) * s, y = (p.y + .65) * s, r = S.reach * s;
      ctx.globalAlpha = .16; ctx.fillStyle = L.smokeGold; ctx.beginPath(); if (S.walking) { ctx.moveTo(x, y); ctx.arc(x, y, r, a - h, a + h); ctx.closePath(); } else ctx.ellipse(x, y, r, r * .62, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = .75; ctx.strokeStyle = L.brassLit; ctx.lineWidth = Math.max(1.5, s * .04); ctx.setLineDash(DASH(s)); ctx.lineDashOffset = still ? 0 : -t * s * 2; ctx.beginPath(); if (S.walking) { ctx.moveTo(x, y); ctx.arc(x, y, r, a - h, a + h); ctx.closePath(); } else ctx.ellipse(x, y, r, r * .62, 0, 0, TAU); ctx.stroke(); ctx.setLineDash(NO_DASH); ctx.lineDashOffset = 0; }
    if (K.requiem > 0) { n++; const x = (p.x + .5) * s, y = (p.y + .7) * s, fade = clamp(K.requiem / 1.5), pulse = still ? .8 : .7 + .3 * Math.sin(t * 5);
      ctx.globalAlpha = .3 * pulse * fade; ctx.fillStyle = L.ember; ctx.beginPath(); ctx.ellipse(x, y, s * .72, s * .42, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = .9 * fade; ctx.strokeStyle = L.brassLit; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.ellipse(x, y, s * .8, s * .48, 0, 0, TAU); ctx.stroke();
      for (let i = 0; i < 6; i++) { const a = (still ? 0 : t * .8) + i * TAU / 6; ctx.fillStyle = L.ember; ctx.beginPath(); ctx.arc(x + Math.cos(a) * s * .8, y + Math.sin(a) * s * .48, Math.max(1.5, s * .04), 0, TAU); ctx.fill(); } } // runes of ember round the circle
  } finally { ctx.restore(); }
  return n;
}
// The smoke (K.puffs, rules' coordinates) and the Incense haze on smoked foes, in Standard View (Close View: charnel-censer-cv.ts).
const FOE = { x: 0, y: 0 };
export function drawCenserEffects(ctx, game, toScreen, s, t, capture = null) {
  const K = game?.censer; if (!K || capture) return 0; const lo = low(game), still = quiet(game); let n = 0;
  let busy = 0; if (game.remains) { for (const q of game.remains.lances) if (q.on) busy++; for (const q of game.remains.flashes) if (q.life > 0) busy++; } const thin = busy >= 6 ? .55 : 1; // much in the air: the smoke thins so the blows read
  ctx.save(); try {
    for (const q of K.puffs) { if (!(q.life > 0)) continue; n++; const u = 1 - q.life / q.max, [x, y0] = toScreen(q), y = y0 - q.z * s, r = q.r * s * (1 + u * .9), fade = (1 - u) * (1 - u) * thin;
      ctx.fillStyle = q.gold ? L.smokeGold : L.smoke; // a puff: a dim shell, a brighter core high in it, a curl of its edge; fading as it swells
      ctx.globalAlpha = .22 * fade; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
      ctx.globalAlpha = .3 * fade; ctx.beginPath(); ctx.arc(x - r * .2, y - r * .25, r * .62, 0, TAU); ctx.fill();
      if (!lo) { ctx.globalAlpha = .22 * fade; ctx.fillStyle = '#efe6cc'; ctx.beginPath(); ctx.arc(x - r * .3, y - r * .35, r * .3, 0, TAU); ctx.fill();
        ctx.globalAlpha = .25 * fade; ctx.strokeStyle = q.gold ? L.hazeGold : L.haze; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.arc(x, y, r * .8, q.spin * u, q.spin * u + 2.2); ctx.stroke(); } }
    for (const q of K.incense) { if (!q.on || !q.foe || q.foe.dead || !(q.left > 0)) continue; n++;
      const e = q.foe; FOE.x = e.x + .5; FOE.y = e.y + .45; const [x, y] = toScreen(FOE), k = q.stacks / C.incense.max, fade = clamp(q.left / .6), r = s * (.4 + .12 * k), drift = still ? 0 : t * .9;
      ctx.globalAlpha = (.08 + .2 * k) * fade; ctx.fillStyle = L.haze; ctx.beginPath(); ctx.ellipse(x, y - s * .1, r * 1.1, r * .9, 0, 0, TAU); ctx.fill(); // the haze: denser with each stack (the count, read as its thickness)
      ctx.fillStyle = L.hazeGold; for (let i = 0; i < Math.min(lo ? 2 : 5, q.stacks); i++) { const a = drift + i * TAU / 5 + e.x; ctx.globalAlpha = (.2 + .2 * k) * fade; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r * .8, y - s * .15 + Math.sin(a) * r * .5 - (still ? 0 : ((t * .6 + i * .2) % 1) * s * .3), s * (.05 + .03 * k), 0, TAU); ctx.fill(); } } // a gold wisp a stack, rising
    for (const q of K.flashes) { if (!(q.life > 0) || q.kind !== 'hit') continue; n++; const u = 1 - q.life / q.max, [x, y] = toScreen(q), r = s * (.18 + .25 * u); // the impact: a hot star where the thurible struck
      ctx.globalAlpha = .95 * (1 - u); ctx.strokeStyle = L.brassLit; ctx.lineWidth = Math.max(1.5, s * .045 * (1 - u)); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + q.a; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * .3, y + Math.sin(a) * r * .3); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.stroke(); }
      ctx.globalAlpha = .6 * (1 - u); ctx.fillStyle = L.ember; ctx.beginPath(); ctx.arc(x, y, r * .3, 0, TAU); ctx.fill(); }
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
// Requiem in the air (Standard View; Close View: charnel-censer-cv.ts): embers rising round her while it lasts.
export function drawCenserArts(ctx, game, toScreen, s, t, capture = null) {
  const K = game?.censer, p = game?.player; if (!K || !p || capture || !(K.requiem > 0)) return 0; const still = quiet(game), fade = clamp(K.requiem / 1.5);
  ctx.save(); try { ME.x = p.x + .5; ME.y = p.y + .45; const [x, y] = toScreen(ME);
    for (let i = 0; i < 6; i++) { const a = (still ? 0 : t * 1.6) + i * TAU / 6, rise = still ? .4 : (t * .6 + i / 6) % 1; ctx.globalAlpha = fade * (1 - rise * .7); ctx.fillStyle = i % 2 ? L.ember : L.brassLit; ctx.beginPath(); ctx.arc(x + Math.cos(a) * s * .55, y + s * .2 - rise * s * 1.1, Math.max(1.5, s * .035), 0, TAU); ctx.fill(); }
  } finally { ctx.restore(); }
  return 1;
}
// The HUD readout (main.ts updateHud's #weaponMeter).
export function censerHud(game) {
  const R = liveRemains(game), mark = markReadyIn(game), req = Number(game?.censer?.requiem) || 0, H = game?.weaponArts?.hold, k = typeof game?.chargeQuicken === 'function' ? Number(game.chargeQuicken(C.ladder.breath.span)) || 1 : 1;
  const band = H?.on && game?.censerLadder?.() ? censerBand(H.held, k) : '', L = C.ladder;
  if (band) return { heaps: R.heaps, bombs: R.bomb, marks: R.marks, markIn: mark, requiem: req, band, text: `${C.name} · ${band === 'small' ? L.small.name : band === 'medium' ? `${L.medium.name}${game?.corpseGolem?.on ? ' · DETONATE' : ''}` : L.full.name}${golemHud(game).text}` };
  return { heaps: R.heaps, bombs: R.bomb, marks: R.marks, markIn: mark, requiem: req, band: '', armed: !!game?.weaponArts?.armed, presses: Number(game?.weaponArts?.presses) || 0,
    text: `${C.name}${game?.weaponArts?.armed ? ' · armed' : ''} · heaps ${R.heaps}${R.bomb ? ` (${R.bomb} bomb${R.bomb === 1 ? '' : 's'})` : ''}${R.marks ? ` · ${R.marks} rising` : ''}${req > 0 ? ` · REQUIEM ${req.toFixed(1)}s` : mark > 0 ? ` · mark ${mark.toFixed(1)}s` : ' · mark ready'}${golemHud(game).text}` };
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
