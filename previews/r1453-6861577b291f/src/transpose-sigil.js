// Transpose's seal, drawn (Tim, 2026-12-12: first "an arcane sigil, not a hexagram"; then "more cosmic and more organic, with some
// interwoven lines: a hint of Celtic or Norse knotwork, but mostly cosmic"). An original orrery-sigil of concentric orbits:
// - the outer orbits (two fine rings) carry three small planets, each lit on the side toward the core, a faint trail behind it;
// - the inner orbit carries two moons, and two flowing ribbons (three-lobed polar curves, half a lobe apart) weave over and under
//   each other and that orbit, a gentle knot: at each crossing one passes over, broken by a dark casing, alternately;
// - the core is an eclipsed sun: a dark disc ringed by a bright rim and a soft corona, two faint spiral arms round it;
// - star dust and a few tiny constellations lie between the orbits (secondary detail).
// No straight chord crosses the sigil: no star polygon of any kind.
//
// Motion: the outer orbits turn one way (`spin.outer`), the inner orbit and its knot the other (`spin.middle`), the core slowly
// (`spin.centre`), the dust drifting with the outer orbits. Reduced motion and safe mode stop every ring. The low quality tier
// drops the dust and constellations; the orbits, bodies, knot and core stay.
//
// Cost: each layer is painted once into a sprite (glimpse-paint.ts makeCanvas: an OffscreenCanvas or a canvas) at a size
// bucket (`sprite.sizes`, chosen from the seal's on-screen size) and redrawn by one transform and one drawImage per layer a
// frame. Where no canvas can be made (tests, a refused context) the same paths are drawn directly. No per-frame allocation.
// A GROUND DECAL (Tim, 2026-12-16: "it's too bright. And it's in the foreground... It should just be kind of like painted on the
// ground. And the character and all the enemies should be walking over it"): both views draw it in the renderer's ground pass,
// before the actors, telegraphs, projectiles and pickups (weapon-arts.ts drawTransposeGround from renderer.ts render, which Close
// View's ground texture captures too), never over them. It is dimmed to paint (`decal`): a faint bed, the rings at `decal.layers`,
// a soft corona (`decal.corona`), the standing band a thin low glow; no additive blending anywhere.
import { makeCanvas } from "./glimpse-paint.js?v=r1453-6861577b291f";

const f = Object.freeze;
export const TRANSPOSE_SIGIL = f({
  // radii as shares of the seal's radius
  ring: f({ outer: 1, orbit: .88, inner: .62, core: .17, corona: .32 }),
  planets: f([f([.3, .055]), f([2.4, .04]), f([4.4, .048])]), // [angle, radius] on the outer orbit
  moons: f([f([1.2, .036]), f([4.3, .03])]), // on the inner orbit
  trail: f({ span: .55, steps: 6 }), // radians behind each body, drawn in fading steps
  ribbon: f({ base: .55, swing: .27, lobes: 3, samples: 144, casing: 3.2, over: .16 }), // r = base + swing cos(lobes θ + phase); `over`: the redrawn span at a crossing (rad)
  dust: f({ specks: 70, from: .2, to: .98, seed: 2741, constellations: 4, stars: 3, reach: .16 }),
  spiral: f({ arms: 2, turns: .85, from: .2, to: .44 }),
  spin: f({ outer: .3, middle: -.42, centre: .18 }), // rad/s; the inner orbit and knot turn against the outer orbits
  sprite: f({ sizes: f([128, 256, 512]), over: 1.25 }), // sprite px per seal diameter on screen (times `over`, to the next bucket)
  line: f({ outer: .02, orbit: .011, ribbon: .018, dust: .009 }), // stroke widths as shares of the radius
  // Painted on the ground (2026-12-16; was a .22 bed, .9 rings, a .75 corona and a .35-.5 band): alphas times the fade.
  decal: f({ bed: .12, layers: .42, corona: .4, band: .16, bandPulse: .06, bandStill: .2 }),
});
const G = TRANSPOSE_SIGIL, TAU = Math.PI * 2;

// ---------------------------------------------------------------- the paths (shared by the sprites and the direct fallback)
// Each paints its layer centred at (0, 0) with radius R in the current transform. `C`: { seal, sealCore, sealDeep }.
function body(ctx, R, a, r, size, C, dir) { // a planet or moon at angle a on orbit r: lit toward the core, a fading trail behind
  const a0 = ctx.globalAlpha, T = G.trail; ctx.lineCap = "round";
  for (let i = 0; i < T.steps; i++) { const k = 1 - i / T.steps; ctx.globalAlpha = a0 * .5 * k; ctx.lineWidth = Math.max(1, R * size * 1.1 * k); ctx.beginPath(); ctx.arc(0, 0, R * r, a - dir * T.span * (i + 1) / T.steps, a - dir * T.span * i / T.steps, dir < 0); ctx.stroke(); }
  ctx.globalAlpha = a0; const x = Math.cos(a) * R * r, y = Math.sin(a) * R * r, q = R * size;
  ctx.fillStyle = C.sealCore; ctx.beginPath(); ctx.arc(x, y, q, 0, TAU); ctx.fill(); // the lit body
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, q, 0, TAU); ctx.clip(); ctx.fillStyle = C.sealDeep; ctx.beginPath(); ctx.arc(x + Math.cos(a) * q * .55, y + Math.sin(a) * q * .55, q, 0, TAU); ctx.fill(); ctx.restore(); // its night side, away from the core
  ctx.lineCap = "butt";
}
function paintOuter(ctx, R, C) {
  ctx.strokeStyle = C.sealCore; ctx.lineWidth = Math.max(1, R * G.line.outer); ctx.beginPath(); ctx.arc(0, 0, R * G.ring.outer, 0, TAU); ctx.stroke();
  ctx.strokeStyle = C.seal; ctx.lineWidth = Math.max(1, R * G.line.orbit); ctx.beginPath(); ctx.arc(0, 0, R * G.ring.orbit, 0, TAU); ctx.stroke();
  for (const [a, size] of G.planets) body(ctx, R, a, G.ring.orbit, size, C, 1);
}
// star dust (a fixed seeded scatter) and tiny constellations: a few stars joined by short lines (secondary detail)
function rand(seed) { let x = seed >>> 0; return () => { x = (Math.imul(x, 1664525) + 1013904223) >>> 0; return x / 4294967296; }; }
function paintDust(ctx, R, C) {
  const D = G.dust, r = rand(D.seed), a0 = ctx.globalAlpha; ctx.fillStyle = C.sealCore;
  for (let i = 0; i < D.specks; i++) { const a = r() * TAU, d = R * (D.from + (D.to - D.from) * Math.sqrt(r())), q = Math.max(.6, R * (.004 + .008 * r())); ctx.globalAlpha = a0 * (.35 + .55 * r()); ctx.beginPath(); ctx.arc(Math.cos(a) * d, Math.sin(a) * d, q, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = a0 * .6; ctx.strokeStyle = C.sealCore; ctx.lineWidth = Math.max(.6, R * G.line.dust);
  for (let i = 0; i < D.constellations; i++) { const a = (i + .5) * TAU / D.constellations + .4, d = R * (G.ring.inner + G.ring.orbit) / 2; let x = Math.cos(a) * d, y = Math.sin(a) * d; ctx.beginPath(); ctx.moveTo(x, y);
    for (let j = 1; j < D.stars; j++) { const b = r() * TAU; x += Math.cos(b) * R * D.reach * (.5 + .5 * r()); y += Math.sin(b) * R * D.reach * (.5 + .5 * r()); ctx.lineTo(x, y); }
    ctx.stroke(); }
  ctx.globalAlpha = a0;
}
// the knot: two three-lobed ribbons half a lobe apart and the inner orbit, woven (each crossing: one over, alternately)
const ribbonR = (k, t) => G.ribbon.base + G.ribbon.swing * Math.cos(G.ribbon.lobes * t + k * Math.PI / G.ribbon.lobes);
const curveR = (k, t) => k < 2 ? ribbonR(k, t) : G.ring.inner; // 0, 1: the ribbons; 2: the orbit
function strand(ctx, R, k, t0, t1, C, casing) { // part of curve k from angle t0 to t1, cased (the dark gap round a strand that passes over)
  const n = Math.max(2, Math.ceil(Math.abs(t1 - t0) / TAU * G.ribbon.samples));
  ctx.beginPath(); for (let i = 0; i <= n; i++) { const t = t0 + (t1 - t0) * i / n, r = R * curveR(k, t); i ? ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r) : ctx.moveTo(Math.cos(t) * r, Math.sin(t) * r); }
  const w = Math.max(1, R * (k < 2 ? G.line.ribbon : G.line.orbit));
  if (casing) { ctx.strokeStyle = C.sealDeep; ctx.lineWidth = w * G.ribbon.casing; ctx.stroke(); }
  ctx.strokeStyle = k < 2 ? C.sealCore : C.seal; ctx.lineWidth = w; ctx.stroke();
}
function paintWeave(ctx, R, C) {
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (let k = 2; k >= 0; k--) strand(ctx, R, k, 0, TAU, C, false); // all three under, first
  const N = G.ribbon.samples * 2, O = G.ribbon.over; let flip = 0;
  for (let i = 0; i < N; i++) { const t0 = i * TAU / N, t1 = (i + 1) * TAU / N; // each crossing (a sign change between two curves): one strand redrawn over it
    for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) { const d0 = curveR(a, t0) - curveR(b, t0), d1 = curveR(a, t1) - curveR(b, t1); if (d0 === 0 || d0 * d1 > 0) continue;
      const tc = t0 + (t1 - t0) * d0 / (d0 - d1), top = flip++ % 2 ? a : b; strand(ctx, R, top, tc - O / 2, tc + O / 2, C, true); } }
  ctx.lineCap = "butt";
  for (const [a, size] of G.moons) body(ctx, R, a, G.ring.inner, size, C, -1);
}
function paintCore(ctx, R, C) { // the eclipsed sun: a soft corona, a dark disc with a bright rim, two faint spiral arms
  const a0 = ctx.globalAlpha, g = typeof ctx.createRadialGradient === "function" ? ctx.createRadialGradient(0, 0, R * G.ring.core * .9, 0, 0, R * G.ring.corona) : null;
  if (g) { g.addColorStop(0, C.sealCore); g.addColorStop(.35, C.seal); g.addColorStop(1, "rgba(184,150,207,0)"); }
  ctx.globalAlpha = a0 * (g ? G.decal.corona : .3); ctx.fillStyle = g || C.seal; ctx.beginPath(); ctx.arc(0, 0, R * G.ring.corona, 0, TAU); ctx.fill(); // (no gradient to be had: a flat haze)
  const S = G.spiral; ctx.globalAlpha = a0 * .55; ctx.strokeStyle = C.sealCore; ctx.lineWidth = Math.max(1, R * G.line.orbit); ctx.lineCap = "round";
  for (let k = 0; k < S.arms; k++) { ctx.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40, t = k * TAU / S.arms + u * S.turns * TAU, r = R * (S.from + (S.to - S.from) * u); i ? ctx.lineTo(Math.cos(t) * r, Math.sin(t) * r) : ctx.moveTo(Math.cos(t) * r, Math.sin(t) * r); } ctx.stroke(); }
  ctx.globalAlpha = a0; ctx.fillStyle = C.sealDeep; ctx.beginPath(); ctx.arc(0, 0, R * G.ring.core, 0, TAU); ctx.fill(); // the dark disc
  ctx.strokeStyle = C.sealCore; ctx.lineWidth = Math.max(1, R * G.line.outer); ctx.beginPath(); ctx.arc(0, 0, R * G.ring.core, 0, TAU); ctx.stroke(); // its bright rim
  ctx.lineCap = "butt";
}
const LAYERS = f([paintOuter, paintDust, paintWeave, paintCore]); // the order they are drawn in
const OUTER = 0, DUST = 1, MIDDLE = 2, CENTRE = 3, RUNES = DUST; // RUNES: the secondary layer (its first name), dropped on the low tier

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
// (the band glows), `still`: reduced motion (no turning), `low`: the low tier (no dust or constellations). `C`: WEAPON_ARTS.colors.
// Returns the number of ring layers drawn (tests).
export function drawTransposeSigil(ctx, x, y, R, age, fade, buff, still, low, C) {
  if (!(R > 0) || !(fade > 0)) return 0;
  const t = still ? 0 : Math.max(0, Number(age) || 0), L = sprites(R * 2, C), spinO = t * G.spin.outer, spinM = t * G.spin.middle, spinC = t * G.spin.centre;
  let n = 0; ctx.save();
  try {
    const D = G.decal; ctx.globalCompositeOperation = "source-over"; // paint on the ground: never additive
    ctx.globalAlpha = D.bed * fade; ctx.fillStyle = C.sealDeep; ctx.beginPath(); ctx.arc(x, y, R, 0, TAU); ctx.fill(); // the ground under it
    ctx.globalAlpha = D.layers * fade;
    for (let i = 0; i < LAYERS.length; i++) {
      if (i === DUST && low) continue;
      layer(ctx, L, i, x, y, R, i === OUTER || i === DUST ? spinO : i === MIDDLE ? spinM : spinC, C); n++;
    }
    if (buff) { ctx.globalAlpha = (still ? D.bandStill : D.band + D.bandPulse * Math.sin(t * 4)) * fade; ctx.strokeStyle = C.sealCore; ctx.lineWidth = Math.max(2, R * .045); ctx.beginPath(); ctx.arc(x, y, R * G.ring.outer, 0, TAU); ctx.stroke(); } // standing in it: the band glows
  } finally { ctx.restore(); }
  return n;
}
// For tests: paints one layer directly (no sprite) into `ctx` at (0, 0) radius R.
export const paintSigilLayer = (ctx, i, R, C) => LAYERS[i](ctx, R, C);
export const SIGIL_LAYERS = f({ OUTER, DUST, RUNES, MIDDLE, CENTRE, count: LAYERS.length });
