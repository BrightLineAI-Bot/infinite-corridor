// The Rampart Staff's presentation (rampart-staff.ts holds the rules). Presentation only: the Standard View's canvas drawing of the
// staff (carried and swinging), the Psionic Shield's bubble, Ballast's glow, the arts and their marks on the ground, the charge ring,
// the HUD readout, the fallen watch-wall and the icon. Close View holds the staff as hero gear and draws the bubble and the bursts as
// models (rampart-staff-cv.ts); the cracks and fissures on the ground are the ground pass's, which Close View captures into its floor.
// Nothing here allocates per frame.
//
// THE STAFF (original): a long, straight Bo staff of dark ironwood, as long as she is tall, shod with dull iron at both ends, a
// leather-and-cord wrap at its middle where her hands hold it, two thin bronze bands either side of the wrap. Its look comes from
// its use, not its make: the spin draws a whole ring round her, the twist two crossing arcs, the slam a heavy cut that cracks the
// ground. EFFECTS: the Psionic Shield, a faint pale-cyan bubble round her of hexagonal facets that brighten where a blow lands, a
// thin second ring of its strength, its break (the facets fly apart) and its cooldown (a dim, cracked outline with a clock); Ballast,
// a warm amber glow along the staff and a ring of amber marks at her feet; the Ironwood Guard (the staff held across her, a bright
// edge while the Riposte window is open), the Riposte's flash, Groundswell's sweeping ring, Stonewake's ring and its fissure, the
// slam's crack and the Keynote's ring. Reduced motion holds every turn, shimmer and pulse still; the low tier drops the second layers.
import { RAMPART_STAFF as R, rampartBand, rampartBands, ironwoodOn, riposteOpen } from './rampart-staff.js?v=r1450-269f5c4e2a84';
import { chargeRingSpec, ringFromBands, drawChargeRing, windowOf } from './charge-ring.js?v=r1450-269f5c4e2a84';

const f = Object.freeze, L = R.look;
const TAU = Math.PI * 2;
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(x) ? x : lo));
const quiet = (game) => !!(game?.presentation?.reduceMotion || game?.presentation?.safeMode);
const low = (game) => game?.presentation?.effectiveQuality === 'low';
export const RAMPART_LOOK = f({
  // Standard View sizes (tiles): the staff's whole length, its thickness, the iron shoe, the wrap; the bubble's radius and facets.
  std: f({ length: 1.5, width: .075, shoe: .12, wrap: .09, band: .03 }),
  bubble: f({ radius: .66, squash: .86, facets: 12, spin: .25, rim: .035 }),
  // The swing sweep in the staff's colours (melee-swing.ts drawSwingSweep's look; `blade` null: this module draws the staff itself).
  swing: f({ wedge: '#3e2a1a', cue: '#e8d8b8', glow: 'rgba(224,180,92,1)', edge: '#f3e3c0', blade: null, shaft: '#3e2a1a', head: '#f3e3c0', lane: 0, laneFromHilt: false }),
  ballastSwing: f({ wedge: '#7a5418', cue: '#ffdf8a', glow: 'rgba(255,223,138,1)', edge: '#ffefc4', blade: null, shaft: '#7a5418', head: '#ffefc4', lane: 0, laneFromHilt: false }),
});
const V = RAMPART_LOOK;

// The staff along angle `a` through (hx, hy) (its middle, in px): dark wood, iron shoes, the wrap and its bands; `glow` (0..1) lights
// Ballast's amber along it; `edge` (0..1) a bright pale edge (the Riposte window).
export function drawStaffShape(ctx, hx, hy, a, s, len = V.std.length, glow = 0, edge = 0, alpha = 1) {
  const c = Math.cos(a), d = Math.sin(a), h = len * s / 2, w = Math.max(2.5, V.std.width * s), P = (u) => [hx + c * u * h, hy + d * u * h];
  ctx.save(); try {
    ctx.globalAlpha = alpha; ctx.lineCap = 'round';
    if (glow > .02) { ctx.strokeStyle = L.ballast; for (const [k, lw] of [[.16, 3.2], [.3, 2]]) { ctx.globalAlpha = alpha * k * glow; ctx.lineWidth = w * lw; ctx.beginPath(); ctx.moveTo(...P(-.96)); ctx.lineTo(...P(.96)); ctx.stroke(); } ctx.globalAlpha = alpha; } // Ballast: a soft amber haze along it
    ctx.strokeStyle = '#1c130c'; ctx.lineWidth = w + 2; ctx.beginPath(); ctx.moveTo(...P(-1)); ctx.lineTo(...P(1)); ctx.stroke(); // the dark outline
    ctx.strokeStyle = L.wood; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(...P(-1)); ctx.lineTo(...P(1)); ctx.stroke(); // the ironwood
    ctx.strokeStyle = L.woodLit; ctx.lineWidth = Math.max(1, w * .3); ctx.beginPath(); ctx.moveTo(hx + c * -h * .9 - d * w * .2, hy + d * -h * .9 + c * w * .2); ctx.lineTo(hx + c * h * .9 - d * w * .2, hy + d * h * .9 + c * w * .2); ctx.stroke(); // its lit grain
    const shoe = V.std.shoe / (len / 2); ctx.lineCap = 'butt';
    for (const sg of [-1, 1]) { ctx.strokeStyle = L.iron; ctx.lineWidth = w * 1.15; ctx.beginPath(); ctx.moveTo(...P(sg)); ctx.lineTo(...P(sg * (1 - shoe))); ctx.stroke(); // the iron shoes
      ctx.strokeStyle = L.ironDark; ctx.lineWidth = w * 1.3; ctx.beginPath(); ctx.moveTo(...P(sg * (1 - shoe))); ctx.lineTo(...P(sg * (1 - shoe * 1.2))); ctx.stroke(); }
    const wr = V.std.wrap / (len / 2); ctx.strokeStyle = L.wrap; ctx.lineWidth = w * 1.12; ctx.beginPath(); ctx.moveTo(...P(-wr)); ctx.lineTo(...P(wr)); ctx.stroke(); // the wrap
    ctx.strokeStyle = '#8a6a2a'; ctx.lineWidth = w * 1.25; for (const sg of [-1, 1]) { const b = sg * (wr + V.std.band / (len / 2)); ctx.beginPath(); ctx.moveTo(...P(b - .012)); ctx.lineTo(...P(b + .012)); ctx.stroke(); } // the bronze bands
    if (edge > .02) { ctx.globalAlpha = alpha * edge; ctx.strokeStyle = L.psiGlow; ctx.lineWidth = Math.max(1.5, w * .45); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(...P(-1)); ctx.lineTo(...P(1)); ctx.stroke(); }
  } finally { ctx.restore(); }
}
const ballastGlow = (game) => { const K = game?.rampart; return K ? clamp(K.ballast / R.ballast.max) : 0; };
// The staff carried, on its swing, or held across her for the guard. (x, y) her centre in px.
export function drawRampartHeld(ctx, x, y, s, facing, game, now, swing = null) {
  const K = game?.rampart, glow = ballastGlow(game), edge = riposteOpen(game) ? 1 : 0;
  if (swing && swing.weight > .02 && swing.phase !== 'recover') { // on the swing: the staff through her hands along its drawn angle
    const hx = x + Math.cos(swing.angle) * s * .18, hy = y + Math.sin(swing.angle) * s * .18;
    drawStaffShape(ctx, hx, hy, swing.angle, s, V.std.length, Math.max(glow, .15), edge, clamp(swing.weight)); return;
  }
  const side = facing === 'left' ? -1 : 1, up = facing === 'up';
  if (ironwoodOn(game) || K?.braced) { drawStaffShape(ctx, x + side * s * .12, y - s * .05, side > 0 ? -.18 : Math.PI + .18, s, V.std.length, glow, edge, 1); return; } // across her body: the guard
  const art = game?.player?.attackVisual, raised = art?.weaponKind === 'rampart-staff' && art.rampartArt && (Number(now) || 0) < (game.player.attackUntil || 0);
  const a = raised ? -Math.PI / 2 + side * .15 : side > 0 ? -1.15 : Math.PI + 1.15; // raised for an art, else held upright and slanted beside her
  drawStaffShape(ctx, x + side * s * .3, y - s * .05, a, s, V.std.length, glow, edge, up ? .85 : 1);
}
export const rampartSwingLook = (game) => (ballastGlow(game) > .5 ? V.ballastSwing : V.swing);
// The renderer's weighted swing for the staff: the sweep in its colours, then the staff itself along the swing.
// The spin is drawn as its own smear: both iron-shod ends trail a thin bright ring round her (a broad wedge over a whole turn would
// read as a filled disc), fading after the strike; the twist and the slam take the shared sweep in the staff's colours.
export function drawRampartSwing(ctx, q, sx, sy, s, game, now, sweep) {
  const look = rampartSwingLook(game);
  if (q.step === 1 && (q.phase === 'active' || q.phase === 'follow')) {
    const cx = sx(q.x), cy = sy(q.y), R0 = q.tip * s * .92, from = q.aim + q.relFrom, cur = q.phase === 'active' && q.relTrail != null ? q.aim + q.relTrail : q.aim + q.relTo, fade = q.phase === 'active' ? 1 : Math.max(0, 1 - (q.elapsedMs - (q.activeEnd || 0)) / 220), lo = low(game);
    if (fade > 0 && cur > from) { ctx.save(); try { ctx.lineCap = 'round';
      for (const [k, lw, col, r] of [[.28, .16, look.glow, R0], [.9, .045, look.edge, R0], ...(lo ? [] : [[.45, .03, look.edge, R0 * .55]])]) { // the far end's ring, its glow, and the near end's inner ring
        const tail = Math.max(from, cur - Math.PI * 1.6); ctx.globalAlpha = k * fade; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, s * lw);
        ctx.beginPath(); ctx.arc(cx, cy, r, tail, cur); ctx.stroke(); ctx.beginPath(); ctx.arc(cx, cy, r * .97, tail + Math.PI, cur + Math.PI); ctx.stroke(); }
    } finally { ctx.restore(); } }
  } else sweep(ctx, q, sx, sy, s, look);
  drawRampartHeld(ctx, sx(q.x), sy(q.y), s, game?.player?.facing, game, now, q);
}

// ---------------------------------------------------------------- the ground (renderer.ts ground pass; Close View captures it)
// The slam's cracks and Stonewake's fissures in world pixels (`s` px a tile). Returns how many were drawn.
export function drawRampartGround(ctx, game, s, now = 0) {
  const K = game?.rampart; if (!K || !(s > 0)) return 0; let n = 0; const still = quiet(game), t = now / 1000, lo = low(game);
  ctx.save(); try {
    for (const c of K.cracks) { if (!c.on) continue; n++;
      const k = clamp(c.life / Math.min(.5, c.max)), x = c.x * s, y = c.y * s, r = c.r * s;
      ctx.lineCap = 'round';
      for (const [col, lw, al] of [['#e3cc98', .13, .6], [L.crack, .07, 1]]) { ctx.globalAlpha = al * k; ctx.strokeStyle = col; ctx.lineWidth = Math.max(1.5, s * lw); // a pale broken edge, then the dark split
        for (let i = 0; i < 7; i++) { const a = c.a + (i - 3) * .7 + Math.sin(c.seed + i) * .25, l = r * (.55 + .45 * Math.abs(Math.sin(c.seed * 3 + i))), m = .5 + .2 * Math.sin(c.seed + i * 2);
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a + .2) * l * m, y + Math.sin(a + .2) * l * m * .62); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * .62); ctx.stroke(); } }
      if (!lo) { ctx.globalAlpha = .35 * k; ctx.strokeStyle = L.crackLit; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.ellipse(x, y, r * .35, r * .22, 0, 0, TAU); ctx.stroke(); }
    }
    for (const q of K.fissures) { if (!q.on) continue; n++;
      const k = clamp(q.left / .6), x = q.x * s, y = q.y * s, r = q.r * s, pulse = still ? .8 : .7 + .3 * Math.sin(t * 6 + q.seed);
      ctx.globalAlpha = .3 * k; ctx.fillStyle = L.ballastDeep; ctx.beginPath(); ctx.ellipse(x, y, r, r * .62, 0, 0, TAU); ctx.fill(); // the broken ground
      ctx.globalAlpha = .85 * k; ctx.strokeStyle = L.crack; ctx.lineWidth = Math.max(2.5, s * .08); ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) { const a = q.seed + i * TAU / 6, l = r * (.7 + .25 * Math.sin(q.seed * 2 + i)); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l * .5, y + Math.sin(a + .3) * l * .31); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * .62); ctx.stroke(); }
      ctx.globalAlpha = .7 * k * pulse; ctx.strokeStyle = L.ballast; ctx.lineWidth = Math.max(1.2, s * .03); // the glow in the cracks
      for (let i = 0; i < 6; i++) { const a = q.seed + i * TAU / 6, l = r * (.7 + .25 * Math.sin(q.seed * 2 + i)); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l * .5, y + Math.sin(a + .3) * l * .31); ctx.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l * .62); ctx.stroke(); }
    }
  } finally { ctx.restore(); }
  return n;
}

// ---------------------------------------------------------------- effects (combat-visuals.ts drawRangedEffects; both views)
// THE PSIONIC SHIELD, drawn the same way in both views (Standard View here; Close View projects it and calls drawPsionicDome from
// its overlay pass, close-view.ts rampartDomeOverlay): a soft, glowing, translucent dome round her, clear at its heart and brighter
// toward its rim; a faint shimmer of hexagons across it; where a blow meets it, a ripple of rings spreading from the impact point;
// emptied, it shatters (a white flash and shards flying out) and stands as a dim, cracked outline with the clock of its cooldown;
// rebuilding, a bright line climbs through it from the ground up, filling it. Reduced motion holds every shimmer and spread still.
// The gradient is made once a canvas and reused (scaled to the dome), so nothing is allocated a frame.
const HEXES = f(Array.from({ length: 16 }, (_, i) => { const r = Math.sqrt((i + .5) / 16) * .8, a = i * 2.39996; return f([Math.cos(a) * r, Math.sin(a) * r, (i * 1.7) % 6.283]); }));
const GRADS = new WeakMap();
function domeGradient(ctx) { let g = GRADS.get(ctx); if (!g) { g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1); g.addColorStop(0, 'rgba(143,227,255,0)'); g.addColorStop(.55, 'rgba(143,227,255,.05)'); g.addColorStop(.86, 'rgba(143,227,255,.22)'); g.addColorStop(.97, 'rgba(217,246,255,.55)'); g.addColorStop(1, 'rgba(217,246,255,0)'); GRADS.set(ctx, g); } return g; }
const hexPath = (ctx, x, y, r) => { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3 + Math.PI / 6; k ? ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r) : ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } ctx.closePath(); };
// The dome at (cx, cy) px, radii rx, ry; `S` the shield (game.rampart.shield); (hx, hy) the screen direction of the last blow.
export function drawPsionicDome(ctx, S, cx, cy, rx, ry, t, still = false, lo = false, hx = 1, hy = 0, flashes = null) {
  if (!S || !(S.max > 0) || !(rx > 1) || !(ry > 1)) return false;
  const frac = clamp(S.hp / S.max), struck = clamp(S.flash / .25);
  ctx.save(); try {
    if (S.broken > 0) { // broken: a dim cracked outline and the clock of its cooldown; just broken, a white flash
      const k = clamp(S.broken / R.shield.breakCooldown), fresh = clamp((k - .94) / .06);
      if (fresh > 0) { ctx.globalAlpha = .55 * fresh; ctx.fillStyle = L.psiGlow; ctx.beginPath(); ctx.ellipse(cx, cy, rx * (1 + .25 * (1 - fresh)), ry * (1 + .25 * (1 - fresh)), 0, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = .55; ctx.strokeStyle = L.psi; ctx.lineWidth = 1.5; ctx.setLineDash([3, 7]); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.globalAlpha = .85; ctx.strokeStyle = L.psi; ctx.lineWidth = Math.max(2, rx * .06); ctx.beginPath(); ctx.ellipse(cx, cy, rx * 1.1, ry * 1.1, 0, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - k)); ctx.stroke();
      return true; }
    const rebuilding = S.rebuild > 0, fill = rebuilding ? clamp(1 - S.rebuild / R.shield.rebuild) : 1;
    if (!(frac > .01) && !rebuilding) return false;
    const body = (.55 + .45 * frac) * (1 + .8 * struck);
    ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.clip();
    if (rebuilding) { const top = cy + ry - 2 * ry * fill; ctx.beginPath(); ctx.rect(cx - rx, top, 2 * rx, cy + ry - top); ctx.clip(); }
    ctx.translate(cx, cy); ctx.scale(rx, ry); ctx.globalAlpha = Math.min(1, body); ctx.fillStyle = domeGradient(ctx); ctx.fillRect(-1, -1, 2, 2); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.clip();
    if (!lo) for (const [ux, uy, ph] of HEXES) { const sh = still ? .45 : .5 + .5 * Math.sin(t * 2.1 + ph); ctx.globalAlpha = (.05 + .22 * sh) * (.5 + .5 * frac); ctx.strokeStyle = L.psiGlow; ctx.lineWidth = 1; hexPath(ctx, cx + ux * rx, cy + uy * ry, Math.max(3, rx * .13)); ctx.stroke(); } // the hex shimmer
    if (rebuilding) { const y = cy + ry - 2 * ry * fill; ctx.globalAlpha = .85; ctx.strokeStyle = L.psiGlow; ctx.lineWidth = Math.max(1.5, ry * .03); ctx.beginPath(); ctx.moveTo(cx - rx, y); ctx.lineTo(cx + rx, y); ctx.stroke(); } // the fill line climbing
    ctx.restore();
    ctx.globalAlpha = (.25 + .35 * frac) * (1 + struck); ctx.strokeStyle = L.psiGlow; ctx.lineWidth = Math.max(1.2, rx * .025); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU); ctx.stroke(); // the rim
    if (S.ripple > 0) { const u = clamp(1 - S.ripple / .5), hl = Math.hypot(hx, hy) || 1, px = cx + hx / hl * rx * .9, py = cy + hy / hl * ry * .9; // the ripple where the blow met it
      for (let k = 0; k < (lo ? 1 : 3); k++) { const w = still ? .5 : clamp(u - k * .16); if (!(w > 0)) continue; ctx.globalAlpha = .8 * (1 - w); ctx.strokeStyle = L.psiGlow; ctx.lineWidth = Math.max(1.5, rx * .04 * (1 - w)); ctx.beginPath(); ctx.ellipse(px, py, rx * (.06 + .42 * w), ry * (.06 + .42 * w), 0, 0, TAU); ctx.stroke(); }
      ctx.globalAlpha = .5 * (1 - u); ctx.fillStyle = L.psiGlow; ctx.beginPath(); ctx.ellipse(px, py, rx * .14, ry * .14, 0, 0, TAU); ctx.fill(); }
  } finally { ctx.restore(); }
  void flashes; return true;
}
export function drawPsionicBubble(ctx, game, px, py, s, t) {
  const S = game?.rampart?.shield, B = V.bubble; if (!S) return false;
  const a = Number(S.hitA) || 0; return drawPsionicDome(ctx, S, px, py, B.radius * s, B.radius * s * B.squash, t, quiet(game), low(game), Math.cos(a), Math.sin(a) * B.squash);
}
export function drawRampartEffects(ctx, game, toScreen, s, t, capture = null) {
  const K = game?.rampart; if (!K || capture) return; // Close View draws all of these as models (rampart-staff-cv.ts)
  const p = game.player, still = quiet(game), lo = low(game);
  ctx.save(); try {
    const [px, py] = toScreen({ x: p.x + .5, y: p.y + .45 });
    if (!capture) drawPsionicBubble(ctx, game, px, py, s, t);
    // Ballast: amber marks round her feet, one lit for each tenth of the meter
    if (K.ballast > .5 && !capture) { const n = 10, lit = Math.round(K.ballast / (K.ballast > R.ballast.max ? R.tenet.max : R.ballast.max) * n);
      for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + i * TAU / n, mx = px + Math.cos(a) * s * .84, my = py + s * .06 + Math.sin(a) * s * .72, r = Math.max(2.5, s * .075); ctx.globalAlpha = i < lit ? .95 : .3; ctx.fillStyle = i < lit ? L.ballast : L.ballastDeep;
        ctx.beginPath(); ctx.moveTo(mx, my - r * 1.3); ctx.lineTo(mx + r, my); ctx.lineTo(mx, my + r * 1.3); ctx.lineTo(mx - r, my); ctx.closePath(); ctx.fill(); } } // amber diamonds round the bubble
    // the Ironwood Guard: a pale arc in front of her while the Riposte window is open
    if (riposteOpen(game)) { const a = Math.atan2(game.save?.lastAim?.y || 0, game.save?.lastAim?.x || 1); ctx.globalAlpha = .9; ctx.strokeStyle = L.psiGlow; ctx.lineWidth = Math.max(3, s * .09); ctx.beginPath(); ctx.arc(px, py, s * .9, a - .85, a + .85); ctx.stroke(); ctx.globalAlpha = .4; ctx.lineWidth = Math.max(6, s * .2); ctx.stroke(); } // the Riposte window: a bright guard arc ahead of the bubble
    for (const q of K.flashes) { if (!(q.life > 0)) continue; const u = 1 - q.life / q.max, [x, y] = toScreen({ x: q.x, y: q.y }), r = q.r * s;
      if (q.kind === 'riposte') { ctx.globalAlpha = .9 * (1 - u); ctx.strokeStyle = L.psiGlow; ctx.lineWidth = 3; for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r * .3, y + Math.sin(a) * r * .3); ctx.lineTo(x + Math.cos(a) * r * (.6 + .6 * u), y + Math.sin(a) * r * (.6 + .6 * u)); ctx.stroke(); } }
      else if (q.kind === 'break') { if (!capture) { ctx.globalAlpha = .9 * (1 - u); ctx.fillStyle = L.psi; for (let i = 0; i < (lo ? 6 : 12); i++) { const a = i * 2.39, d = r * (.6 + 1.1 * u); ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d * .86); ctx.lineTo(x + Math.cos(a + .18) * (d + s * .12), y + Math.sin(a + .18) * (d + s * .12) * .86); ctx.lineTo(x + Math.cos(a - .1) * (d + s * .07), y + Math.sin(a - .1) * (d + s * .07) * .86); ctx.closePath(); ctx.fill(); } } }
      else if (q.kind === 'shatter') { const k = still ? .8 : u, rr = r * (.25 + .85 * k); // Fault Line's Shatter: a pale-cyan shock ring with a white core and flying facets
        ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .35 * (1 - u); ctx.fillStyle = L.psi; ctx.beginPath(); ctx.ellipse(x, y, rr, rr * .7, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = .95 * (1 - u); ctx.strokeStyle = L.psiGlow; ctx.lineWidth = Math.max(3, s * .14 * (1 - u * .6)); ctx.beginPath(); ctx.ellipse(x, y, rr, rr * .7, 0, 0, TAU); ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.ellipse(x, y, rr * .92, rr * .64, 0, 0, TAU); ctx.stroke();
        ctx.fillStyle = L.psi; for (let i = 0; i < (lo ? 8 : 16); i++) { const a = i * 2.39, d = rr * (.7 + .4 * ((i * 7) % 5) / 5); ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d * .7); ctx.lineTo(x + Math.cos(a + .08) * (d + s * .18), y + Math.sin(a + .08) * (d + s * .18) * .7); ctx.lineTo(x + Math.cos(a - .06) * (d + s * .1), y + Math.sin(a - .06) * (d + s * .1) * .7); ctx.closePath(); ctx.fill(); } }
      else if (q.kind === 'restore') { ctx.globalAlpha = .7 * (1 - u); ctx.strokeStyle = L.psiGlow; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r * (1.3 - .5 * u), r * (1.3 - .5 * u) * .86, 0, 0, TAU); ctx.stroke(); }
      else if (q.kind === 'guard') { ctx.globalAlpha = .7 * (1 - u); ctx.strokeStyle = L.psi; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.ellipse(x, y, r * (.8 + .3 * u), r * (.8 + .3 * u) * .86, 0, 0, TAU); ctx.stroke(); }
      else { // groundswell, stonewake, keynote: an expanding ring on the ground (amber; the Keynote pale)
        const col = q.kind === 'keynote' ? L.psiGlow : L.ballast; ctx.globalAlpha = .85 * (1 - u); ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, s * (q.kind === 'stonewake' ? .12 : .08) * (1 - u * .6));
        ctx.beginPath(); ctx.ellipse(x, y, r * (.35 + .65 * (still ? 1 : u)), r * (.35 + .65 * (still ? 1 : u)) * .62, 0, 0, TAU); ctx.stroke();
        if (!lo && q.kind !== 'keynote') { ctx.globalAlpha = .4 * (1 - u); ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.ellipse(x, y, r * (.15 + .5 * (still ? 1 : u)), r * (.15 + .5 * (still ? 1 : u)) * .62, 0, 0, TAU); ctx.stroke(); } }
    }
  } finally { ctx.restore(); }
}
// The staff's charge ring (combat-visuals.ts draws every ring last). A band on cooldown greys (the medium and full ones).
const RING = chargeRingSpec({ small: L.ring.small, medium: L.ring.medium, full: L.ring.full, track: L.ring.track });
export function drawRampartRing(ctx, game, toScreen, s, t) {
  const H = game?.weaponArts?.hold, K = game?.rampart, p = game?.player; if (!H?.on || !p || !game.rampartLadder?.()) return null;
  const k = typeof game.chargeQuicken === 'function' ? Number(game.chargeQuicken(R.breath.span)) || 1 : 1, b = rampartBands(k);
  ringFromBands(RING, b, H.held, k, windowOf(game), true); RING.flash = K ? K.bandFlash / .35 : 0; RING.fullOff = !!(K && K.cd.stonewake > 0);
  const [x, y] = toScreen({ x: p.x + .5, y: p.y + .45 });
  ctx.save(); try { return drawChargeRing(ctx, x, y, .66 * s, RING, quiet(game), t); } finally { ctx.restore(); }
}

// ---------------------------------------------------------------- the HUD (main.ts updateHud)
export function rampartHud(game) {
  const K = game?.rampart, H = game?.weaponArts?.hold, S = K?.shield;
  const k = typeof game?.chargeQuicken === 'function' ? Number(game.chargeQuicken(R.breath.span)) || 1 : 1;
  return {
    holding: !!H?.on, band: H?.on ? rampartBand(H.held, k) : '', armed: !!game?.weaponArts?.armed, presses: Number(game?.weaponArts?.presses) || 0,
    ballast: K ? Math.floor(K.ballast) : 0, shield: S ? S.hp : 0, shieldMax: S ? S.max : 0, broken: S ? S.broken : 0, rebuilding: S ? S.rebuild > 0 : false,
    stance: K ? K.stance : 0, riposte: riposteOpen(game), rebound: K ? K.rebound > 0 : false, cd: K ? K.cd : null,
  };
}

// ---------------------------------------------------------------- the fallen watch-wall and the icon
// A short run of toppled wall (three tumbled blocks and a broken post), the staff lying across the rubble until taken.
export function drawRampartWall(ctx, o, s) {
  const x = (o.x + .5) * s, y = (o.y + .5) * s, open = o.state === 'opened';
  ctx.save(); try {
    ctx.fillStyle = '#5b5650'; ctx.fillRect(x - s * .42, y - s * .02, s * .34, s * .22); ctx.fillStyle = '#6f6a62'; ctx.fillRect(x - s * .42, y - s * .06, s * .34, s * .06); // the standing stub of wall
    ctx.fillStyle = '#4c4842'; ctx.save(); ctx.translate(x + s * .05, y + s * .12); ctx.rotate(.35); ctx.fillRect(-s * .14, -s * .08, s * .28, s * .16); ctx.restore(); // a tumbled block
    ctx.fillStyle = '#57524b'; ctx.save(); ctx.translate(x + s * .3, y + s * .02); ctx.rotate(-.5); ctx.fillRect(-s * .1, -s * .07, s * .2, s * .14); ctx.restore();
    ctx.strokeStyle = '#3a2b1d'; ctx.lineWidth = Math.max(2, s * .07); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x - s * .1, y - s * .32); ctx.lineTo(x - s * .04, y - s * .02); ctx.stroke(); // the broken watch-post
    ctx.strokeStyle = '#2a1f15'; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(x - s * .13, y - s * .32); ctx.lineTo(x - s * .06, y - s * .38); ctx.lineTo(x - s * .02, y - s * .3); ctx.stroke();
    ctx.strokeStyle = '#3e3a35'; ctx.lineWidth = 1; for (const yy of [y + s * .05, y + s * .12]) { ctx.beginPath(); ctx.moveTo(x - s * .42, yy); ctx.lineTo(x - s * .08, yy); ctx.stroke(); } // mortar courses
    if (!open) drawStaffShape(ctx, x + s * .02, y + s * .2, -.22, s, .9, 0, 0, 1); // the staff across the rubble
  } finally { ctx.restore(); }
}
export function drawRampartWallIcon(ctx, x, y, size) { drawRampartWall(ctx, { x: x / size - .5, y: y / size - .5, state: 'closed' }, size); }
export function drawRampartIcon(ctx, x, y, size) { ctx.save(); try { drawStaffShape(ctx, x, y, -Math.PI / 4, size, 1, 0, 0, 1); } finally { ctx.restore(); } }
