// Transpose's seal, drawn (Tim, 2026-12-12: "it reads as a hexagram; make it an arcane sigil"). An original sigil of
// concentric rings: an outer band of eight cartouches, each a small "room" holding a rune; a middle ring with an inscribed
// square of crossing chords, a circle tangent inside it and four round rooms at its quarters; and a large central rune, the
// Transpose mark (a stave between two opposed hooks). No star polygon anywhere: no two triangles, no six- or eight-point star.
//
// Motion: the outer band turns one way (`spin.outer`), the middle ring the other (`spin.middle`) and the central rune slowly
// (`spin.centre`). Reduced motion and safe mode stop every ring. The low quality tier drops the secondary runes (the runes in the
// cartouches and the middle ring's rooms' marks); the rings, chords and the central rune stay.
//
// Cost: each layer is painted once into a sprite (glimpse-paint.ts makeCanvas: an OffscreenCanvas or a canvas) at a size
// bucket (`sprite.sizes`, chosen from the seal's on-screen size) and redrawn by one transform and one drawImage per ring a
// frame. Where no canvas can be made (tests, a refused context) the same paths are stroked directly. No per-frame allocation.
// Both views: weapon-arts.ts drawWeaponArts calls drawTransposeSigil on the floor layer, which Close View projects.
import { makeCanvas } from "./glimpse-paint.ts";

const f = Object.freeze;
export const TRANSPOSE_SIGIL = f({
  // radii as shares of the seal's radius
  ring: f({ outer: 1, band: .86, middle: .68, inner: .48, centre: .3, cartouche: .93 }),
  cartouches: 8, cartoucheArc: .2, cartoucheDepth: .1, ticks: 40, rooms: 4, roomR: .065,
  spin: f({ outer: .32, middle: -.5, centre: .12 }), // rad/s; the middle ring turns against the outer band
  // eight small runes, one in each cartouche: strokes in the cartouche's own frame (x along the band, y outward), -1..1
  runes: f([
    f([[-.6, -.6, -.6, .6], [-.6, 0, .5, -.6], [-.6, 0, .5, .6]]),
    f([[-.5, -.7, .5, -.7], [0, -.7, 0, .7], [-.5, .7, .5, .7]]),
    f([[-.6, .6, 0, -.7], [0, -.7, .6, .6], [-.3, .1, .3, .1]]),
    f([[-.6, -.6, .6, .6], [-.6, .6, 0, 0], [.2, -.7, .6, -.2]]),
    f([[-.6, -.5, -.6, .6], [.6, -.5, .6, .6], [-.6, -.5, .6, -.5], [0, 0, 0, .6]]),
    f([[-.6, 0, .6, 0], [-.2, -.7, -.2, .7], [.3, -.4, .3, .4]]),
    f([[-.6, .6, -.6, -.6], [-.6, -.6, .5, 0], [.5, 0, -.6, .6]]),
    f([[-.5, -.7, .5, .7], [.5, -.7, -.5, .7], [-.6, 0, -.2, 0]]),
  ]),
  sprite: f({ sizes: f([128, 256, 512]), over: 1.25 }), // sprite px per seal diameter on screen (times `over`, to the next bucket)
  line: f({ outer: .022, band: .012, chord: .014, rune: .012, centre: .026 }), // stroke widths as shares of the radius
});
const G = TRANSPOSE_SIGIL, TAU = Math.PI * 2;

// ---------------------------------------------------------------- the paths (shared by the sprites and the direct fallback)
// Each paints its layer centred at (0, 0) with radius R in the current transform. `C`: { seal, sealCore }.
function paintOuter(ctx, R, C) {
  ctx.strokeStyle = C.sealCore; ctx.lineWidth = Math.max(1, R * G.line.outer); ctx.beginPath(); ctx.arc(0, 0, R * G.ring.outer, 0, TAU); ctx.stroke();
  ctx.strokeStyle = C.seal; ctx.lineWidth = Math.max(1, R * G.line.band); ctx.beginPath(); ctx.arc(0, 0, R * G.ring.band, 0, TAU); ctx.stroke();
  // the ticks between the band's circles, gapped where the cartouches stand
  ctx.beginPath(); const per = G.ticks / G.cartouches;
  for (let i = 0; i < G.ticks; i++) { if (i % per === 0 || i % per === per - 1 || i % per === 1) continue; const a = i * TAU / G.ticks; ctx.moveTo(Math.cos(a) * R * .875, Math.sin(a) * R * .875); ctx.lineTo(Math.cos(a) * R * .95, Math.sin(a) * R * .95); }
  ctx.stroke();
  // the cartouches: rounded rooms along the band
  ctx.lineWidth = Math.max(1, R * G.line.band);
  for (let i = 0; i < G.cartouches; i++) {
    const a = i * TAU / G.cartouches, r0 = R * (G.ring.cartouche - G.cartoucheDepth / 2), r1 = R * (G.ring.cartouche + G.cartoucheDepth / 2), h = G.cartoucheArc / 2 / G.ring.cartouche;
    ctx.beginPath(); ctx.arc(0, 0, r1, a - h, a + h); ctx.arc(Math.cos(a + h) * R * G.ring.cartouche, Math.sin(a + h) * R * G.ring.cartouche, R * G.cartoucheDepth / 2, a + h, a + h + Math.PI);
    ctx.arc(0, 0, r0, a + h, a - h, true); ctx.arc(Math.cos(a - h) * R * G.ring.cartouche, Math.sin(a - h) * R * G.ring.cartouche, R * G.cartoucheDepth / 2, a - h + Math.PI, a - h); ctx.closePath();
    const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * .35; ctx.fillStyle = C.sealDeep; ctx.fill(); ctx.globalAlpha = a0; ctx.stroke();
  }
}
function paintRunes(ctx, R, C) { // the secondary runes: one in each cartouche
  ctx.strokeStyle = C.sealCore; ctx.lineWidth = Math.max(1, R * G.line.rune); ctx.lineCap = "round"; ctx.beginPath();
  const sx = R * G.cartoucheArc * .34, sy = R * G.cartoucheDepth * .32;
  for (let i = 0; i < G.cartouches; i++) {
    const a = i * TAU / G.cartouches, cx = Math.cos(a) * R * G.ring.cartouche, cy = Math.sin(a) * R * G.ring.cartouche, tx = -Math.sin(a), ty = Math.cos(a), ox = Math.cos(a), oy = Math.sin(a);
    for (const [x0, y0, x1, y1] of G.runes[i % G.runes.length]) { ctx.moveTo(cx + tx * x0 * sx + ox * y0 * sy, cy + ty * x0 * sx + oy * y0 * sy); ctx.lineTo(cx + tx * x1 * sx + ox * y1 * sy, cy + ty * x1 * sx + oy * y1 * sy); }
  }
  // the middle ring's rooms' marks (drawn with the runes: secondary detail)
  for (let i = 0; i < G.rooms; i++) { const a = i * TAU / G.rooms, cx = Math.cos(a) * R * G.ring.middle, cy = Math.sin(a) * R * G.ring.middle, r = R * G.roomR * .45; ctx.moveTo(cx - Math.sin(a) * r, cy + Math.cos(a) * r); ctx.lineTo(cx + Math.sin(a) * r, cy - Math.cos(a) * r); }
  ctx.stroke(); ctx.lineCap = "butt";
}
function paintMiddle(ctx, R, C) {
  ctx.strokeStyle = C.seal; ctx.lineWidth = Math.max(1, R * G.line.band); ctx.beginPath(); ctx.arc(0, 0, R * G.ring.middle, 0, TAU); ctx.stroke();
  ctx.lineWidth = Math.max(1, R * G.line.chord); ctx.beginPath(); // the inscribed square: four crossing chords (corners at the diagonals)
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, b = a + Math.PI / 2; ctx.moveTo(Math.cos(a) * R * G.ring.middle, Math.sin(a) * R * G.ring.middle); ctx.lineTo(Math.cos(b) * R * G.ring.middle, Math.sin(b) * R * G.ring.middle); }
  ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, R * G.ring.inner, 0, TAU); ctx.stroke(); // tangent inside the square
  for (let i = 0; i < G.rooms; i++) { const a = i * TAU / G.rooms; ctx.beginPath(); ctx.arc(Math.cos(a) * R * G.ring.middle, Math.sin(a) * R * G.ring.middle, R * G.roomR, 0, TAU); ctx.fillStyle = C.sealDeep; ctx.fill(); ctx.stroke(); } // round rooms at the quarters
}
function paintCentre(ctx, R, C) { // the Transpose mark: a stave between two crescents turned away from each other (an exchange), in a faint ring
  const a0 = ctx.globalAlpha; ctx.strokeStyle = C.seal; ctx.lineWidth = Math.max(1, R * G.line.band); ctx.globalAlpha = a0 * .6; ctx.beginPath(); ctx.arc(0, 0, R * G.ring.centre, 0, TAU); ctx.stroke(); ctx.globalAlpha = a0;
  const w = Math.max(1, R * G.line.centre), r = R * .17, d = R * .2; ctx.strokeStyle = C.sealCore; ctx.lineWidth = w; ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, -R * .25); ctx.lineTo(0, R * .25); ctx.moveTo(-R * .07, 0); ctx.lineTo(R * .07, 0); ctx.stroke(); // the stave and its crossbar
  ctx.beginPath(); ctx.arc(d, 0, r, Math.PI * .62, Math.PI * 1.38); ctx.stroke(); // the right crescent, opening right
  ctx.beginPath(); ctx.arc(-d, 0, r, -Math.PI * .38, Math.PI * .38); ctx.stroke(); // the left crescent, opening left
  ctx.fillStyle = C.sealCore; ctx.beginPath(); ctx.arc(0, -R * .25, w * .9, 0, TAU); ctx.moveTo(w * .9, R * .25); ctx.arc(0, R * .25, w * .9, 0, TAU); ctx.fill(); ctx.lineCap = "butt"; // the stave's knots
}
const LAYERS = f([paintOuter, paintRunes, paintMiddle, paintCentre]); // the order they are drawn in
const OUTER = 0, RUNES = 1, MIDDLE = 2, CENTRE = 3;

// ---------------------------------------------------------------- the sprites (one set, at one size bucket)
const CACHE = { size: 0, layers: [null, null, null, null], colors: null, failed: false, builds: 0 };
export const transposeSigilCache = () => ({ size: CACHE.size, builds: CACHE.builds, sprites: !!CACHE.layers[0] }); // tests
export function sigilBucket(px) { const S = G.sprite.sizes, want = px * G.sprite.over; for (const n of S) if (n >= want) return n; return S[S.length - 1]; }
function sprites(px, C) {
  const size = sigilBucket(px);
  if (CACHE.size === size && CACHE.colors === C && CACHE.layers[0]) return CACHE.layers;
  if (CACHE.failed) return null;
  for (let i = 0; i < LAYERS.length; i++) {
    let cv = null; try { cv = makeCanvas(size, size); } catch { cv = null; }
    const g = cv?.getContext?.("2d"); if (!g) { CACHE.failed = true; CACHE.layers.fill(null); return null; }
    g.translate(size / 2, size / 2); LAYERS[i](g, size / 2 * .97, C); CACHE.layers[i] = cv;
  }
  CACHE.size = size; CACHE.colors = C; CACHE.builds++; return CACHE.layers;
}
// One ring: one transform and one drawImage (or its paths, with no sprite), under its own save/restore.
function layer(ctx, L, i, x, y, R, a, C) {
  ctx.save(); ctx.translate(x, y); if (a) ctx.rotate(a);
  if (L) { const D = R * 2 / .97; ctx.drawImage(L[i], -D / 2, -D / 2, D, D); } else LAYERS[i](ctx, R, C);
  ctx.restore();
}

// Draws the seal at screen (x, y), radius R px, `age` s since it was laid. `fade` 0..1, `buff`: the Wayfarer stands in it
// (the band glows), `still`: reduced motion (no turning), `low`: the low tier (no secondary runes). `C`: WEAPON_ARTS.colors.
// Returns the number of ring layers drawn (tests).
export function drawTransposeSigil(ctx, x, y, R, age, fade, buff, still, low, C) {
  if (!(R > 0) || !(fade > 0)) return 0;
  const t = still ? 0 : Math.max(0, Number(age) || 0), L = sprites(R * 2, C), spinO = t * G.spin.outer, spinM = t * G.spin.middle, spinC = t * G.spin.centre;
  let n = 0; ctx.save();
  try {
    ctx.globalAlpha = .22 * fade; ctx.fillStyle = C.sealDeep; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); // the ground under it
    ctx.globalAlpha = .9 * fade;
    for (let i = 0; i < LAYERS.length; i++) {
      if (i === RUNES && low) continue;
      layer(ctx, L, i, x, y, R, i === OUTER || i === RUNES ? spinO : i === MIDDLE ? spinM : spinC, C); n++;
    }
    if (buff) { ctx.globalAlpha = (still ? .45 : .35 + .15 * Math.sin(t * 4)) * fade; ctx.strokeStyle = C.sealCore; ctx.lineWidth = Math.max(2, R * .045); ctx.beginPath(); ctx.arc(x, y, R * G.ring.outer, 0, TAU); ctx.stroke(); } // standing in it: the band glows
  } finally { ctx.restore(); }
  return n;
}
// For tests: paints one layer directly (no sprite) into `ctx` at (0, 0) radius R.
export const paintSigilLayer = (ctx, i, R, C) => LAYERS[i](ctx, R, C);
export const SIGIL_LAYERS = f({ OUTER, RUNES, MIDDLE, CENTRE, count: LAYERS.length });
