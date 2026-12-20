// The Skull Clamp's presentation (skull-clamp.ts holds the rules). Presentation only: the Standard View's clamp on her head, the
// psychic moves, the Litany's motes, Perform and the Codas, the charge ring, the trepanner's chair and the icon; and the same
// effects for Close View, drawn in its overlay pass through its own projection (close-view.ts clampOverlay hands drawClampWorld a
// projector), so they blend over the scene (the Close View model's alpha is dithered). The head itself is a model in Close View
// (skull-clamp-model.ts). Nothing here allocates per frame: the gradients are made once per canvas and kept.
//
// THE MOVES' LOOK: MIND LANCE, a thin white-cored cyan bolt from her eyes, flaring at its end; RECOIL WAVE, three violet arcs of
// force rolling out across the cone; RING PULSE, a ring that shrinks in on her with inward chevrons (a pull, not a push);
// THOUGHTQUAKE, a violet ring cracking outward with jagged rays; CYCLOPS LANCE, a broad beam from her eyes, white at the core,
// shimmering, its far end blooming. PERFORM: the refrain's sigil rises from her head in its colour; a fizzle, a grey puff.
// THE LITANY: a mote of thoughtglass per sounding refrain, circling her head in its colour, bigger each tier; a pinned one ringed
// in white. Reduced motion holds every orbit and shimmer still; the low tier drops the glows.
import { SKULL_CLAMP as C0, REFRAINS, clampBand, clampBands, clampHolding } from './skull-clamp.js?v=r1339-7991761f3f89';
import { chargeRingSpec, ringFromBands, drawChargeRing, windowOf } from './charge-ring.js?v=r1339-7991761f3f89';

const L = C0.look, TAU = Math.PI * 2;
const clamp01 = (x) => Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));
const quiet = (game) => !!(game?.presentation?.reduceMotion || game?.presentation?.safeMode);
const low = (game) => game?.presentation?.effectiveQuality === 'low';
export const CLAMP_VIEW = Object.freeze({
  eyeUp: .29, // Standard View: her eyes above the tile's centre, in tiles
  eyePulseMs: 260, // the eyes' and glass's slow pulse (both views; still under reduced motion)
  head: Object.freeze({ band: .26, bandH: .15, strap: .13, bolt: .07 }), // shares of her head rect
  crystal: Object.freeze({ x: .68, lean: .55, len: .22, w: .1 }), // the shard: where it rises on the head (share), its lean (rad), length and width (tiles)
  motes: Object.freeze({ radius: .34, up: .3, spin: 1.3, size: Object.freeze([.04, .055, .075]) }),
});
const V = CLAMP_VIEW;
// How bright her eyes and the glass burn now (0..1): a move flares them, a hold builds them, a beam holds them white.
export function clampGlow(game) {
  const C = game?.clamp; if (!C) return 0; let g = 0;
  if (C.head.kind) g = Math.max(g, 1 - C.head.t / Math.max(.05, C.head.dur));
  if (clampHolding(game)) g = Math.max(g, .4 + .6 * clamp01((C.press.t - C0.press.grace) / C0.bands.full));
  if (C.beam.on) g = 1; return g;
}

// ---------------------------------------------------------------- Standard View: the clamp on her head
// `at(a, b)` maps the body's own units to px; `k` px a unit; `head` her head rect [x, y, w, h] and `eyes` [x0, x1, y, size] in the
// same units; `facing` her facing; `glow` 0..1.
export function drawClampHeadStd(ctx, at, k, head, eyes, facing, glow = 0, still = false, t = 0) {
  const [hx, hy, hw, hh] = head, H = V.head, back = facing === 'up', side = facing === 'left' ? -1 : 1;
  const R = (c, a, b, w, h) => { const [x, y] = at(a, b); ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))); };
  ctx.save(); try {
    // the crown strap over the top, then the brow band and its temple bolts
    R(L.ironDark, hx + hw * (.5 - H.strap / 2) - .01, hy - .025, hw * H.strap + .02, hh * H.band + .04);
    R(L.ironLit, hx + hw * (.5 - H.strap / 2), hy - .02, hw * H.strap * .45, hh * H.band + .03);
    const by = hy + hh * H.band; R(L.ironDark, hx - .02, by - .005, hw + .04, hh * H.bandH + .01); R(L.iron, hx - .015, by, hw + .03, hh * H.bandH); R(L.ironLit, hx - .01, by + .004, hw + .02, Math.max(.008, hh * H.bandH * .25));
    for (const u of [0, 1]) { const bx = (u ? hx + hw : hx) - H.bolt / 2; R(L.ironDark, bx - .005, by - .012, H.bolt + .01, hh * H.bandH + .024); R(L.bolt, bx, by - .006, H.bolt, hh * H.bandH + .012); R(L.ironDark, bx + H.bolt * .35, by + hh * H.bandH * .35, H.bolt * .3, H.bolt * .3); }
    // the thoughtglass shard, half sunk at the crown, leaning out
    const Cr = V.crystal, cx = hx + hw * (side > 0 ? Cr.x : 1 - Cr.x), [bx, byy] = at(cx, hy + .02), a = -Math.PI / 2 + side * Cr.lean, len = Cr.len * k, w = Cr.w * k;
    const ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
    if (glow > .05) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .25 * glow; ctx.fillStyle = L.glass; ctx.beginPath(); ctx.arc(bx + ux * len * .6, byy + uy * len * .6, len * (.55 + .2 * glow), 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
    const P = (u, v) => [bx + ux * len * u + nx * w * v, byy + uy * len * u + ny * w * v];
    ctx.fillStyle = L.ironDark; ctx.beginPath(); ctx.moveTo(...P(-.06, -.75)); ctx.lineTo(...P(-.06, .75)); ctx.lineTo(...P(.1, .62)); ctx.lineTo(...P(.1, -.62)); ctx.closePath(); ctx.fill(); // the collar
    ctx.fillStyle = L.glassDeep; ctx.beginPath(); ctx.moveTo(...P(.08, -.5)); ctx.lineTo(...P(.78, -.5)); ctx.lineTo(...P(1, 0)); ctx.lineTo(...P(.08, 0)); ctx.closePath(); ctx.fill(); // the far facet
    ctx.fillStyle = L.glass; ctx.beginPath(); ctx.moveTo(...P(.08, 0)); ctx.lineTo(...P(1, 0)); ctx.lineTo(...P(.78, .5)); ctx.lineTo(...P(.08, .5)); ctx.closePath(); ctx.fill(); // the near facet
    ctx.strokeStyle = L.glassLit; ctx.globalAlpha = .7 + .3 * glow; ctx.lineWidth = Math.max(1, k * .012); ctx.beginPath(); ctx.moveTo(...P(.12, .05)); ctx.lineTo(...P(.95, .02)); ctx.stroke(); ctx.globalAlpha = 1; // the ridge's shine
    if (!still && glow > .3) { const s = (Math.sin(t * 9) + 1) / 2; ctx.fillStyle = L.glassLit; ctx.globalAlpha = .5 * glow * s; ctx.beginPath(); ctx.arc(...P(.9, .1), Math.max(1.2, k * .02), 0, TAU); ctx.fill(); ctx.globalAlpha = 1; } // a glint
    if (back) return;
    // her eyes: burning pale cyan through the face
    const [ex0, ex1, ey, es] = eyes, list = facing === 'left' ? [ex0] : facing === 'right' ? [ex1] : [ex0, ex1];
    const pulse = still ? 1 : .88 + .12 * Math.sin(t * 1000 / CLAMP_VIEW.eyePulseMs); // in step with Close View's glow (close-view.ts clampOverlay)
    for (const ex of list) { const [x, y] = at(ex, ey), sz = es * k;
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = (.22 + .3 * glow) * pulse; ctx.fillStyle = L.glass; ctx.fillRect(x - sz * .4, y - sz * .35, sz * 1.8, sz * 1.7); ctx.globalCompositeOperation = 'source-over'; // a soft halo, smaller than the glass's
      ctx.globalAlpha = 1; ctx.fillStyle = L.eye; ctx.fillRect(Math.round(x), Math.round(y), Math.max(2, Math.round(sz)), Math.max(2, Math.round(sz))); }
  } finally { ctx.restore(); }
}

// ---------------------------------------------------------------- the effects, through any projection
// `P(x, y, z)`: world tiles (z up, tiles above her feet) to px, written into P.sx / P.sy; false when off screen. `s` px a tile at her.
// `eye` [x, y, z]: where her eyes are. Shared by both views (Standard: z is drawn straight up the screen).
function line(ctx, P, x0, y0, z0, x1, y1, z1) { if (!P(x0, y0, z0)) return false; const ax = P.sx, ay = P.sy; if (!P(x1, y1, z1)) return false; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(P.sx, P.sy); ctx.stroke(); return true; }
function ring(ctx, P, x, y, z, r, a0 = 0, a1 = TAU, n = 28) { let open = false; ctx.beginPath(); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; if (!P(x + Math.cos(a) * r, y + Math.sin(a) * r, z)) { open = false; continue; } if (open) ctx.lineTo(P.sx, P.sy); else { ctx.moveTo(P.sx, P.sy); open = true; } } ctx.stroke(); }
// A beam in perspective: a quad from (x0,y0,z0) to (x1,y1,z1), `w` tiles wide at each end as the view sizes it there (so a beam
// running away from the camera narrows), drawn in the current style; `cap` rounds its far end. Nothing is allocated.
const BQ = { ax: 0, ay: 0, aw: 0, bx: 0, by: 0, bw: 0 };
function beam(ctx, P, x0, y0, z0, x1, y1, z1, w, cap = true) {
  if (!P(x0, y0, z0)) return false; BQ.ax = P.sx; BQ.ay = P.sy; if (!P(x0, y0, z0 + w)) return false; BQ.aw = Math.hypot(P.sx - BQ.ax, P.sy - BQ.ay) / 2;
  if (!P(x1, y1, z1)) return false; BQ.bx = P.sx; BQ.by = P.sy; if (!P(x1, y1, z1 + w)) return false; BQ.bw = Math.hypot(P.sx - BQ.bx, P.sy - BQ.by) / 2;
  const dx = BQ.bx - BQ.ax, dy = BQ.by - BQ.ay, m = Math.hypot(dx, dy) || 1, nx = -dy / m, ny = dx / m;
  ctx.beginPath(); ctx.moveTo(BQ.ax + nx * BQ.aw, BQ.ay + ny * BQ.aw); ctx.lineTo(BQ.bx + nx * BQ.bw, BQ.by + ny * BQ.bw);
  if (cap) ctx.arc(BQ.bx, BQ.by, BQ.bw, Math.atan2(ny, nx), Math.atan2(ny, nx) - Math.PI, true); else ctx.lineTo(BQ.bx - nx * BQ.bw, BQ.by - ny * BQ.bw);
  ctx.lineTo(BQ.ax - nx * BQ.aw, BQ.ay - ny * BQ.aw); ctx.closePath(); ctx.fill(); return true;
}
// a spot `r` tiles round (x, y, z) as the view sizes it there
function spot(ctx, P, x, y, z, r) { if (!P(x, y, z)) return false; const cx = P.sx, cy = P.sy; if (!P(x, y, z + r)) return false; const R = Math.hypot(P.sx - cx, P.sy - cy); ctx.beginPath(); ctx.arc(cx, cy, Math.max(1, R), 0, TAU); ctx.fill(); return true; }
export function drawClampWorld(ctx, game, P, s, eye, feet, t, capture = false) {
  const C = game?.clamp; if (!C || capture) return; const still = quiet(game), lo = low(game), cx = eye[0], cy = eye[1]; // round her eyes (Close View: where the head model put them)
  ctx.save(); try {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const q of C.flashes) { if (!(q.life > 0)) continue; const u = 1 - q.life / q.max, fade = 1 - u;
      if (q.kind === 'lance') { const k3 = Math.min(1, .35 + u * 3), x1 = q.x + q.dx * q.r * k3, y1 = q.y + q.dy * q.r * k3, z1 = feet + .55; // the bolt shoots out, then fades
        ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = L.beam; ctx.globalAlpha = .35 * fade; beam(ctx, P, eye[0], eye[1], eye[2], x1, y1, z1, .16);
        ctx.globalAlpha = .9 * fade; ctx.fillStyle = L.beamCore; beam(ctx, P, eye[0], eye[1], eye[2], x1, y1, z1, .045);
        ctx.fillStyle = L.glassLit; ctx.globalAlpha = .7 * fade; spot(ctx, P, x1, y1, z1, .09 + .12 * u); ctx.globalCompositeOperation = 'source-over'; }
      else if (q.kind === 'wave') { const a = Math.atan2(q.dy, q.dx), half = C0.wave.arc / 2 * Math.PI / 180;
        ctx.strokeStyle = L.wave; for (let i = 0; i < (lo ? 2 : 3); i++) { const r = q.r * Math.min(1, u * 1.4 + i * .16); ctx.globalAlpha = .75 * fade * (1 - i * .25); ctx.lineWidth = Math.max(2, s * (.09 - i * .02)); ring(ctx, P, q.x, q.y, feet + .35, r, a - half, a + half, 12); } }
      else if (q.kind === 'pulse') { const r = q.r * (1 - .75 * u); ctx.strokeStyle = L.pulse; ctx.globalAlpha = .85 * fade; ctx.lineWidth = Math.max(2, s * .08); ring(ctx, P, q.x, q.y, feet + .08, r);
        if (!lo) { ctx.lineWidth = Math.max(1.5, s * .05); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + (still ? 0 : u), c = Math.cos(a), d = Math.sin(a), r0 = r + .22, r1 = r + .05;
            line(ctx, P, q.x + Math.cos(a - .12) * r0, q.y + Math.sin(a - .12) * r0, feet + .08, q.x + c * r1, q.y + d * r1, feet + .08); line(ctx, P, q.x + Math.cos(a + .12) * r0, q.y + Math.sin(a + .12) * r0, feet + .08, q.x + c * r1, q.y + d * r1, feet + .08); } } } // inward chevrons: a pull
      else if (q.kind === 'quake') { const r = q.r * Math.min(1, .2 + u * 1.2); ctx.strokeStyle = L.quake; ctx.globalAlpha = .9 * fade; ctx.lineWidth = Math.max(3, s * .12); ring(ctx, P, q.x, q.y, feet + .05, r, 0, TAU, 36);
        ctx.lineWidth = Math.max(1.5, s * .035); ctx.strokeStyle = L.glassLit; ctx.globalAlpha = .8 * fade; for (let i = 0; i < (lo ? 6 : 10); i++) { const a = i * 2.399, r0 = r * .55, r1 = r * (.8 + .15 * (i % 3)), am = a + (i % 2 ? .1 : -.1); // short jagged cracks out to the ring
          if (P(q.x + Math.cos(a) * r0, q.y + Math.sin(a) * r0, feet + .05)) { ctx.beginPath(); ctx.moveTo(P.sx, P.sy); if (P(q.x + Math.cos(am) * (r0 + r1) / 2, q.y + Math.sin(am) * (r0 + r1) / 2, feet + .05)) ctx.lineTo(P.sx, P.sy); if (P(q.x + Math.cos(a) * r1, q.y + Math.sin(a) * r1, feet + .05)) ctx.lineTo(P.sx, P.sy); ctx.stroke(); } } }
      else if (q.kind === 'perform' && q.ref >= 0) { const Rf = REFRAINS[q.ref]; if (P(cx, cy, eye[2] + .25 + .5 * u)) { const x = P.sx, y = P.sy, r = s * (.16 + .1 * u);
          ctx.globalAlpha = .9 * fade; ctx.strokeStyle = Rf.colour; ctx.lineWidth = Math.max(2, s * .05); ctx.beginPath(); for (let i = 0; i < 3; i++) { const a = -Math.PI / 2 + i * TAU / 3; const n = Rf.notes[i] === 'A'; ctx.moveTo(x + Math.cos(a) * r + (n ? 0 : r * .2), y + Math.sin(a) * r); if (n) { ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r - r * .2); ctx.lineTo(x + Math.cos(a) * r + r * .2, y + Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r + r * .2); ctx.lineTo(x + Math.cos(a) * r - r * .2, y + Math.sin(a) * r); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r - r * .2); } else ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, r * .2, 0, TAU); } ctx.stroke();
          ctx.beginPath(); ctx.arc(x, y, r * 1.35, 0, TAU); ctx.globalAlpha = .45 * fade; ctx.stroke(); } } // the refrain's three notes in a ring, rising
      else if (q.kind === 'fizzle') { if (P(cx, cy, eye[2] + .1)) { ctx.fillStyle = '#8a8f96'; ctx.globalAlpha = .5 * fade; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(P.sx + (i - 1.5) * s * .08, P.sy - s * .2 * u - (i % 2) * s * .05, s * .05, 0, TAU); ctx.fill(); } } }
    }
    for (const q of C.chains) { if (!(q.life > 0)) continue; const fade = q.life / q.max; ctx.strokeStyle = '#fff07a'; ctx.globalAlpha = .9 * fade; ctx.lineWidth = Math.max(1.5, s * .04);
      if (P(q.x0, q.y0, feet + .5)) { ctx.beginPath(); ctx.moveTo(P.sx, P.sy); for (let i = 1; i <= 4; i++) { const u = i / 4, j = i < 4 ? (i % 2 ? .12 : -.12) : 0; if (P(q.x0 + (q.x1 - q.x0) * u - (q.y1 - q.y0) * j * .3, q.y0 + (q.y1 - q.y0) * u + (q.x1 - q.x0) * j * .3, feet + .5)) ctx.lineTo(P.sx, P.sy); } ctx.stroke(); } }
    // Cyclops Lance: the beam from her eyes
    const B = C.beam; if (B.on) { const x1 = eye[0] + B.dx * B.len, y1 = eye[1] + B.dy * B.len, sh = still ? 1 : .85 + .15 * Math.sin(t * 40);
      ctx.globalCompositeOperation = 'lighter'; const W = C0.cyclops.width, z1 = feet + .55;
      if (!lo) { ctx.fillStyle = L.beam; ctx.globalAlpha = .14; beam(ctx, P, eye[0], eye[1], eye[2], x1, y1, z1, W * 1.2 * sh); }
      ctx.fillStyle = L.beam; ctx.globalAlpha = .45; beam(ctx, P, eye[0], eye[1], eye[2], x1, y1, z1, W * .75 * sh);
      ctx.fillStyle = L.beamCore; ctx.globalAlpha = .85; beam(ctx, P, eye[0], eye[1], eye[2], x1, y1, z1, W * .22);
      ctx.fillStyle = L.glassLit; ctx.globalAlpha = .6; spot(ctx, P, x1, y1, z1, .3 + (still ? 0 : .06 * Math.sin(t * 23)));
      if (!lo) { ctx.strokeStyle = L.glassLit; ctx.lineWidth = 1.5; ctx.globalAlpha = .5; for (let i = 0; i < 3; i++) { const u2 = ((still ? .3 : t * 2.2) + i / 3) % 1; ring(ctx, P, eye[0] + B.dx * B.len * u2, eye[1] + B.dy * B.len * u2, eye[2] + (z1 - eye[2]) * u2, W * .6, 0, TAU, 10); } } // rings running down the beam
      ctx.fillStyle = L.glassLit; ctx.globalAlpha = .7; spot(ctx, P, eye[0], eye[1], eye[2], .045);
      ctx.globalCompositeOperation = 'source-over'; }
    // the Litany's motes round her head
    let n = 0; for (const sl of C.litany) if (sl.on) n++;
    if (n) { let i = 0; const M = V.motes, spin = still ? 0 : t * M.spin;
      for (const sl of C.litany) { if (!sl.on) continue; const a = spin + i * TAU / n, x = cx + Math.cos(a) * M.radius, y = cy + Math.sin(a) * M.radius * .9; i++;
        if (!P(x, y, eye[2] + M.up - .2 + (still ? 0 : .04 * Math.sin(t * 3 + i)))) continue; const r = s * M.size[sl.tier] * (1 + .6 * sl.flash), mx = P.sx, my = P.sy, Rf = REFRAINS[sl.ref];
        if (!lo) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .35; ctx.fillStyle = Rf.colour; ctx.beginPath(); ctx.arc(mx, my, r * 2, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = 'source-over'; }
        ctx.globalAlpha = .95; ctx.fillStyle = Rf.colour; ctx.beginPath(); ctx.moveTo(mx, my - r * 1.4); ctx.lineTo(mx + r, my); ctx.lineTo(mx, my + r * 1.4); ctx.lineTo(mx - r, my); ctx.closePath(); ctx.fill(); // a cut gem
        ctx.fillStyle = '#ffffff'; ctx.globalAlpha = .6; ctx.beginPath(); ctx.moveTo(mx, my - r * 1.4); ctx.lineTo(mx + r * .45, my - r * .2); ctx.lineTo(mx, my); ctx.closePath(); ctx.fill();
        if (sl.pinned) { ctx.globalAlpha = .9; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = Math.max(1.5, s * .025); ctx.beginPath(); ctx.arc(mx, my, r * 1.9, 0, TAU * clamp01(sl.left / C0.litany.pin)); ctx.stroke(); } } } // a pinned one: ringed in white, the ring its time left
  } finally { ctx.restore(); }
}
// Standard View: the world's tiles to the screen through the game's own toScreen, z drawn straight up.
const STD_P = Object.assign((x, y, z) => { const q = STD_P.to({ x, y }); STD_P.sx = q[0]; STD_P.sy = q[1] - z * STD_P.s; return true; }, { sx: 0, sy: 0, s: 1, to: null });
const STD_EYE = [0, 0, 0];
export function drawClampEffects(ctx, game, toScreen, s, t, capture = null) {
  const C = game?.clamp; if (!C || capture) return; const p = game.player;
  STD_P.to = toScreen; STD_P.s = s; STD_EYE[0] = p.x + .5; STD_EYE[1] = p.y + .45; STD_EYE[2] = V.eyeUp;
  drawClampWorld(ctx, game, STD_P, s, STD_EYE, 0, t, false);
}
// the charge ring while Tool is held past the grace
const RING = chargeRingSpec({ small: L.ring.small, medium: L.ring.medium, full: L.ring.full, track: L.ring.track });
export function drawClampRing(ctx, game, toScreen, s, t) {
  if (!clampHolding(game)) return null; const C = game.clamp, p = game.player, k = typeof game.chargeQuicken === 'function' ? Number(game.chargeQuicken(C0.breath.span)) || 1 : 1, b = clampBands(k);
  ringFromBands(RING, { small: b.perform, full: b.full, max: b.max }, C.press.t - C0.press.grace, k, windowOf(game), true); RING.flash = C.press.bandFlash / .35; RING.fullOff = C.cd.cyclops > 0;
  const [x, y] = toScreen({ x: p.x + .5, y: p.y + .45 });
  ctx.save(); try { return drawChargeRing(ctx, x, y, .66 * s, RING, quiet(game), t); } finally { ctx.restore(); }
}
export const clampRingBand = (game) => (clampHolding(game) ? clampBand(game.clamp.press.t - C0.press.grace) : '');

// ---------------------------------------------------------------- the trepanner's chair and the icon
export function drawClampChair(ctx, o, s) {
  const x = (o.x + .5) * s, y = (o.y + .5) * s, open = o.state === 'opened';
  ctx.save(); try {
    ctx.fillStyle = '#2a2622'; ctx.save(); ctx.translate(x, y + s * .08); ctx.rotate(-.45); ctx.fillRect(-s * .2, -s * .06, s * .4, s * .12); ctx.restore(); // the seat, tipped
    ctx.strokeStyle = '#4a4540'; ctx.lineWidth = Math.max(2, s * .05); ctx.beginPath(); ctx.moveTo(x - s * .18, y + s * .24); ctx.lineTo(x - s * .08, y + s * .02); ctx.moveTo(x + s * .14, y + s * .3); ctx.lineTo(x + s * .12, y + s * .06); ctx.stroke(); // legs
    ctx.beginPath(); ctx.moveTo(x - s * .1, y - s * .02); ctx.lineTo(x - s * .3, y - s * .32); ctx.stroke(); // the back
    ctx.strokeStyle = '#6a6560'; ctx.lineWidth = Math.max(1.5, s * .035); ctx.beginPath(); ctx.arc(x - s * .33, y - s * .38, s * .1, 0, TAU); ctx.stroke(); // the head-brace
    ctx.strokeStyle = '#5b3a24'; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(x - s * .2, y - s * .2); ctx.lineTo(x - s * .02, y - s * .12); ctx.stroke(); // a strap
    ctx.fillStyle = '#b08a4a'; for (const [dx, dy] of [[.22, .18], [.3, .05], [.08, .32]]) ctx.fillRect(x + s * dx, y + s * dy, Math.max(2, s * .05), Math.max(1, s * .02)); // brass trephine bits in the weeds
    if (!open) drawClampIcon(ctx, x - s * .33, y - s * .38, s * .34);
  } finally { ctx.restore(); }
}
// The Clamp's icon: an iron band with a bolt each side and the thoughtglass shard rising through it. (x, y) its centre, `r` its size.
export function drawClampIcon(ctx, x, y, r) {
  ctx.save(); try {
    ctx.fillStyle = L.ironDark; ctx.fillRect(x - r * .5, y - r * .08, r, r * .2); ctx.fillStyle = L.iron; ctx.fillRect(x - r * .48, y - r * .06, r * .96, r * .14);
    ctx.fillStyle = L.bolt; ctx.fillRect(x - r * .56, y - r * .1, r * .14, r * .24); ctx.fillRect(x + r * .42, y - r * .1, r * .14, r * .24);
    ctx.fillStyle = L.glassDeep; ctx.beginPath(); ctx.moveTo(x + r * .02, y - r * .02); ctx.lineTo(x + r * .2, y - r * .5); ctx.lineTo(x + r * .3, y - r * .44); ctx.lineTo(x + r * .14, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = L.glass; ctx.beginPath(); ctx.moveTo(x - r * .1, y - r * .02); ctx.lineTo(x + r * .08, y - r * .56); ctx.lineTo(x + r * .2, y - r * .5); ctx.lineTo(x + r * .02, y - r * .02); ctx.closePath(); ctx.fill();
  } finally { ctx.restore(); }
}
