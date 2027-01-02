// Living paintings (prototype v2, 2026-12-08; v1 2026-12-07 after Tim's "Aurora Falls" reference). A pixel scene is
// DATA: a small native canvas, a limited named palette, and ordered layers (sky, clouds, aurora, moon, rock masses,
// slabs, water, sea, surf, rain, lightning, grass, mist, haze, glows, stars, particles, sprites, actors, a caption). The
// engine paints palette INDICES into a native-size buffer, so every frame uses only the scene's palette, then expands
// them to RGBA and the player scales that up with hard pixel edges.
//
// Caching: static layers are painted once into a base with a per-pixel depth (which layer owns the pixel). Each frame
// repaints only the animated layers, inside their own rectangles (one per layer, not one box for the scene), plus the
// rectangles of dynamic layers (walking actors, the light they carry, a lightning flash) where they are now and where
// they were last frame. Animated layers respect the depth, so a static stone hides the stranger standing behind it.
// Light and mist are palette filters: a look-up table maps each colour to the nearest palette colour of itself tinted
// toward the light, applied in dithered steps. A static filter is promoted to animated only where something animated
// can reach under it.
//
// Two clocks: ambient motion (aurora, water, mist, flicker) is periodic in the scene's loop, so a looping scene is
// seamless; actors and `rise`/`fall` envelopes follow a story clock (the time within a shot, or the loop time).
//
// Sequences (renderSequence) are story scenes in the shape of scenes.ts definitions: shots with a scene (in place of
// scenes.js?v=r1575-4d4906dfd971's atlas `panel`), a duration in ms, a camera (scenes.ts presets "still" | "pan" | "push" | "shake", or an
// explicit integer pan/zoom over a larger painted canvas), a caption or timed captions, choreography cues that walk
// the scene's actor slots, and transitions (cut, fade through black, dither dissolve). Reduced motion shows one still
// keyframe per shot with its captions. Deterministic; pure TypeScript; no DOM at import. Scenes: pixel-scenes.ts;
// generated scenes: pixel-compose.ts; figure sprites: pixel-figures.ts.
import { TAU, clamp, seeded, hex, makeCanvas } from "./glimpse-paint.js?v=r1575-4d4906dfd971";

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);
const BAYER8 = (() => {
  let m = [[0]];
  for (let k = 0; k < 3; k++) {
    const n = m.length, r = Array.from({ length: 2 * n }, () => []);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = 4 * m[y][x]; r[y][x] = v; r[y][x + n] = v + 2; r[y + n][x] = v + 3; r[y + n][x + n] = v + 1; }
    m = r;
  }
  return Float32Array.from(m.flat(), (v) => (v + .5) / 64);
})();
const LITTLE = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
const MAX_LAYERS = 250, MAX_PARTICLES = 400, MAX_STARS = 600, MAX_BLOBS = 64, MAX_BLADES = 900, MAX_ACTORS = 6, MAX_SHOTS = 24, MAX_SHAPES = 96, MAX_POINTS = 64, MAX_STREAKS = 24;

// ------------------------------------------------------------------ noise (integer hash, value noise, periodic axes)
function hash3(x, y, s) {
  let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967296;
}
const wrap = (i, p) => (p > 0 ? ((i % p) + p) % p : i);
// Value noise in [0,1); an axis with period p > 0 wraps every p lattice cells (time axes use this for seamless loops).
export function vnoise(x, y, s = 0, px = 0, py = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const x0 = wrap(xi, px), x1 = wrap(xi + 1, px), y0 = wrap(yi, py), y1 = wrap(yi + 1, py);
  const a = hash3(x0, y0, s), b = hash3(x1, y0, s), c = hash3(x0, y1, s), d = hash3(x1, y1, s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const frac = (v) => v - Math.floor(v);
const smooth01 = (a, b, v) => { const k = clamp((v - a) / (b - a || 1e-9)); return k * k * (3 - 2 * k); };
// A palette level from a value in 0..1: posterised into n steps, with a Bayer-dithered seam whose width is `dither`.
const level = (v, n, b, dither) => Math.floor(v * n + .5 + (b - .5) * dither);
const bay4 = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
// A story envelope: `rise: [t0, t1]` fades a layer in, `fall: [t0, t1]` out, on the story clock (seconds).
const envelope = (L, tau) => (L.rise ? smooth01(L.rise[0], L.rise[1], tau) : 1) * (L.fall ? 1 - smooth01(L.fall[0], L.fall[1], tau) : 1);
// A polyline [[x, y], ...] read as y at x (clamped at the ends).
export function lineAt(pts, x) {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (x <= pts[i][0]) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i]; return ay + (by - ay) * (x - ax) / (bx - ax || 1); }
  return pts[pts.length - 1][1];
}

// ------------------------------------------------------------------ compile
const COMPILED = new WeakMap();
function compile(scene) {
  let S = COMPILED.get(scene); if (S) return S;
  const w = scene.w | 0, h = scene.h | 0, names = Object.keys(scene.palette), index = new Map(names.map((n, i) => [n, i]));
  if (!(w > 0 && h > 0 && w * h <= 1 << 20)) throw new Error("pixel scene: bad size");
  if (names.length < 1 || names.length > 256) throw new Error("pixel scene: palette must hold 1..256 colours");
  if (scene.layers.length > MAX_LAYERS) throw new Error("pixel scene: too many layers");
  const rgb = names.map((n) => hex(scene.palette[n])), P = new Uint32Array(names.length);
  rgb.forEach(([r, g, b], i) => { P[i] = LITTLE ? ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0 : ((r << 24) | (g << 16) | (b << 8) | 255) >>> 0; });
  const col = (n) => { const i = index.get(n); if (i === undefined) throw new Error(`pixel scene: no palette colour "${n}"`); return i; };
  let darkest = 0, dl = Infinity; rgb.forEach(([r, g, b], i) => { const l = r * .3 + g * .59 + b * .11; if (l < dl) { dl = l; darkest = i; } });
  S = { scene, w, h, period: scene.period || 8, still: scene.still ?? 0, seed: scene.seed | 0, rgb, P, col, darkest, ids: new Map(), layers: [],
    base: new Uint8Array(w * h), depth: new Uint8Array(w * h), own: new Uint8Array(w * h), frame: new Uint8Array(w * h), field: new Float32Array(w * h),
    built: false, fresh: true, prevDyn: [], spans: null, gen: 0, ops: 0, fadeLuts: null };
  scene.layers.forEach((L, i) => { if (L.id) S.ids.set(L.id, i + 1); });
  scene.layers.forEach((L, i) => {
    const prep = PREP[L.kind]; if (!prep) throw new Error(`pixel scene: unknown layer kind "${L.kind}"`);
    const C = prep(L, S, i + 1); C.li = i + 1; C.kind = L.kind; C.L = L; C.bounds = clipBox(C.bounds || [0, 0, w, h], w, h); S.layers.push(C);
  });
  if (S.layers.filter((C) => C.kind === "actor").length > MAX_ACTORS) throw new Error(`pixel scene: at most ${MAX_ACTORS} actors`);
  for (const C of S.layers) if (C.follow) { const a = S.layers[(S.ids.get(C.follow) || 0) - 1]; if (!a || a.kind !== "actor") throw new Error(`pixel scene: no actor "${C.follow}"`); C.actor = a; const r = C.radius; C.reach = [a.reach[0] - r, a.reach[1] - r * 2, a.reach[2] + r, a.reach[3] + r]; }
  // A static palette filter must re-apply every frame where an animated layer below it can change the pixels it tints.
  const reach = [];
  for (const C of S.layers) {
    if (!C.anim && C.filter && reach.some((r) => overlaps(r, C.bounds))) C.anim = true;
    if (C.anim) reach.push(C.reach ? clipBox(C.reach, w, h) : C.bounds);
  }
  S.rects = S.layers.filter((C) => C.anim && !C.dyn).map((C) => C.bounds);
  S.dynLayers = S.layers.filter((C) => C.anim && C.dyn);
  S.staticSpans = spanify(S.rects, w, h);
  S.fullSpans = spanify([[0, 0, w, h]], w, h);
  let d = null; for (const b of S.rects) d = d ? [Math.min(d[0], b[0]), Math.min(d[1], b[1]), Math.max(d[2], b[2]), Math.max(d[3], b[3])] : b.slice();
  S.dirty = d; COMPILED.set(scene, S); return S;
}
const clipBox = (b, w, h) => [clamp(Math.floor(b[0]), 0, w), clamp(Math.floor(b[1]), 0, h), clamp(Math.ceil(b[2]), 0, w), clamp(Math.ceil(b[3]), 0, h)];
const overlaps = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
// Rectangles -> per-row merged spans [y, x0, x1, ...]: the pixels one frame repaints.
function spanify(rects, w, h) {
  const out = [], iv = [];
  let y0 = h, y1 = 0; for (const r of rects) if (r[2] > r[0] && r[3] > r[1]) { y0 = Math.min(y0, r[1]); y1 = Math.max(y1, r[3]); }
  for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) {
    iv.length = 0;
    for (const r of rects) if (r[1] <= y && y < r[3] && r[0] < r[2]) iv.push(r);
    if (!iv.length) continue;
    iv.sort((a, b) => a[0] - b[0]);
    let a = iv[0][0], b = iv[0][2];
    for (let k = 1; k < iv.length; k++) { if (iv[k][0] <= b) b = Math.max(b, iv[k][2]); else { out.push(y, a, b); a = iv[k][0]; b = iv[k][2]; } }
    out.push(y, a, b);
  }
  return Int32Array.from(out);
}
const spanArea = (sp) => { let a = 0; for (let k = 0; k < sp.length; k += 3) a += sp[k + 2] - sp[k + 1]; return a; };

// A tint table: each palette colour -> the nearest colour (among `into`, or all) to itself moved `amount` toward `toward`.
function tintLut(S, toward, amount, into) {
  const t = S.rgb[typeof toward === "number" ? toward : S.col(toward)], cand = into ? into.map(S.col) : S.rgb.map((_, i) => i), lut = new Uint8Array(256);
  for (let i = 0; i < S.rgb.length; i++) {
    const c = S.rgb[i], r = c[0] + (t[0] - c[0]) * amount, g = c[1] + (t[1] - c[1]) * amount, b = c[2] + (t[2] - c[2]) * amount;
    let best = i, bd = Infinity;
    for (const j of cand) { const q = S.rgb[j], dr = q[0] - r, dg = q[1] - g, db = q[2] - b, dd = dr * dr * .3 + dg * dg * .59 + db * db * .11; if (dd < bd) { bd = dd; best = j; } }
    lut[i] = best;
  }
  return lut;
}
const luts = (S, L) => (L.amounts || [.25, .5, .75]).map((a) => tintLut(S, L.tint, a, L.into));
function onlyMask(S, only) { if (!only) return null; const m = new Uint8Array(256); for (const id of only) { const li = S.ids.get(id); if (!li) throw new Error(`pixel scene: no layer "${id}"`); m[li] = 1; } return m; }

// Polygon -> mask (even-odd, pixel centres), with optional seeded jagging of the edges.
function jagged(pts, jag, step, seed) {
  if (!(jag > 0)) return pts;
  const poly = [];
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length], len = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(len / (step || 4)));
    const nx = -(by - ay) / (len || 1), ny = (bx - ax) / (len || 1);
    for (let k = 0; k < n; k++) {
      const f = k / n, x = ax + (bx - ax) * f, y = ay + (by - ay) * f, j = k === 0 ? 0 : (vnoise(x * .21, y * .21, seed) - .5) * 2 * jag + (hash3(Math.round(x), Math.round(y), seed + 7) - .5) * jag * .7;
      poly.push([x + nx * j, y + ny * j]);
    }
  }
  return poly;
}
function fillPoly(mask, w, h, poly, value, box) {
  const xs = [];
  let ya = h, yb = 0; for (const p of poly) { ya = Math.min(ya, p[1]); yb = Math.max(yb, p[1]); }
  for (let y = Math.max(0, Math.floor(ya)); y < Math.min(h, Math.ceil(yb) + 1); y++) {
    const cy = y + .5; xs.length = 0;
    for (let i = 0; i < poly.length; i++) { const [ax, ay] = poly[i], [bx, by] = poly[(i + 1) % poly.length]; if ((ay <= cy) !== (by <= cy)) xs.push(ax + (cy - ay) / (by - ay) * (bx - ax)); }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2) {
      const a = Math.max(0, Math.ceil(xs[k] - .5)), b = Math.min(w - 1, Math.floor(xs[k + 1] - .5));
      for (let x = a; x <= b; x++) mask[y * w + x] = value;
      if (a <= b && value) { box[1] = Math.min(box[1], y); box[3] = Math.max(box[3], y + 1); box[0] = Math.min(box[0], a); box[2] = Math.max(box[2], b + 1); }
    }
  }
}
// A mass outline: `points` (one ring), or `shapes` (a union of rings), less `holes` (rings cut out: arches, windows).
function shapeMask(S, L, li) {
  const { w, h } = S, mask = new Uint8Array(w * h), box = [w, h, 0, 0], jag = L.jag ?? 1.5, step = L.jagStep ?? 4, seed = S.seed + (L.seed ?? li * 17);
  const rings = L.shapes || [L.points];
  rings.forEach((pts, k) => fillPoly(mask, w, h, jagged(pts, jag, step, seed + k * 101), 1, box));
  for (const pts of L.holes || []) fillPoly(mask, w, h, jagged(pts, L.holeJag ?? 0, step, seed + 999), 0, [w, h, 0, 0]);
  return { mask, bounds: box[2] > box[0] ? box : [0, 0, 0, 0] };
}

// ------------------------------------------------------------------ layer kinds
// Each prep(L, S, li) returns { anim, dyn?, filter?, bounds, reach?, box?, draw(S, C, buf, anim, u, ta, clk) }. `u` is
// the loop phase 0..1; `ta` the story seconds or null (once-captions); `clk.tau` the story clock for actors and
// envelopes, `clk.paths` the shot's choreographed actor paths. Static layers claim depth; animated ones yield to it.
const PREP = {
  // Vertical gradient through named stops [[y, colour], ...], dithered between neighbours.
  sky(L, S) {
    const stops = L.stops.map(([y, c]) => [y, S.col(c)]), rows = new Uint8Array(S.h * 2), mixk = new Float32Array(S.h);
    for (let y = 0; y < S.h; y++) {
      let i = 0; while (i < stops.length - 2 && y >= stops[i + 1][0]) i++;
      const [ya, ca] = stops[i], [yb, cb] = stops[Math.min(i + 1, stops.length - 1)];
      rows[y * 2] = ca; rows[y * 2 + 1] = cb; mixk[y] = yb > ya ? clamp((y - ya) / (yb - ya)) : 0;
    }
    return { anim: false, bounds: [0, 0, S.w, L.bottom ?? S.h], draw(S, C, buf) {
      const { w } = S, dep = S.depth, y1 = C.bounds[3];
      for (let y = 0; y < y1; y++) for (let x = 0; x < w; x++) { const p = y * w + x; buf[p] = mixk[y] > BAYER[(y & 3) * 4 + (x & 3)] ? rows[y * 2 + 1] : rows[y * 2]; dep[p] = C.li; }
    } };
  },
  // Fixed stars, a few twinkling at integer frequencies of the loop; bright ones get a dim cross.
  stars(L, S) {
    const r = seeded(S.seed ^ (L.seed ?? 31)), [ax, ay, aw, ah] = L.area || [0, 0, S.w, S.h * .5], n = Math.min(L.count || 40, MAX_STARS), ramp = L.ramp.map(S.col);
    const st = new Float32Array(n * 5);
    for (let i = 0; i < n; i++) { st[i * 5] = Math.floor(ax + r() * aw); st[i * 5 + 1] = Math.floor(ay + Math.pow(r(), L.bias ?? 1) * ah); st[i * 5 + 2] = Math.pow(r(), L.dim ?? 2); st[i * 5 + 3] = 1 + Math.floor(r() * (L.speed ?? 3)); st[i * 5 + 4] = r(); }
    const tw = L.twinkle ?? .4;
    return { anim: tw > 0 || !!(L.rise || L.fall), bounds: [ax - 1, ay - 1, ax + aw + 1, ay + ah + 1], draw(S, C, buf, anim, u, ta, clk) {
      const { w, h } = S, dep = S.depth, li = C.li, m = ramp.length, e = envelope(L, clk.tau);
      for (let i = 0; i < n; i++) {
        const x = st[i * 5], y = st[i * 5 + 1], b = e * st[i * 5 + 2] * (1 - tw * (.5 + .5 * Math.sin(TAU * (u * st[i * 5 + 3] + st[i * 5 + 4]))));
        const lv = Math.min(m - 1, Math.floor(b * m)); S.ops++;
        if (x < 0 || y < 0 || x >= w || y >= h || b < .5 / m) continue;
        const p = y * w + x; if (anim ? dep[p] > li : false) continue; buf[p] = ramp[lv]; if (!anim) dep[p] = li;
        if (lv >= m - 1 && st[i * 5 + 2] > .8) for (let k = 0; k < 4; k++) {
          const qx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), qy = y + (k === 2 ? 1 : k === 3 ? -1 : 0); if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue;
          const q = qy * w + qx; if (anim && dep[q] > li) continue; buf[q] = ramp[Math.max(0, m - 3)]; if (!anim) dep[q] = li;
        }
      }
    } };
  },
  // Aurora curtains: a hem line rippling with two sines (integer cycles per loop), rays from time-periodic value noise,
  // brightest at the hem and where the curtain folds, fading upward into a crown ramp (violet over green). `rise`
  // brings it in on the story clock.
  aurora(L, S) {
    const bands = L.bands.map((B, i) => ({ y: B.y, amp: B.amp ?? 8, f1: B.f1 ?? 1 / 60, f2: B.f2 ?? 1 / 27, k1: B.k1 ?? 1, k2: B.k2 ?? 2, p1: B.p1 ?? i * .37, p2: B.p2 ?? i * .71,
      height: B.height ?? 30, skirt: B.skirt ?? 3, pow: B.pow ?? 1.6, base: B.base ?? .55, rays: B.rays ?? .4, rs: B.rayScale ?? .3, rk: B.rayCycles ?? 5, fold: B.fold ?? .5, hem: B.hem ?? .35,
      ramp: B.ramp.map(S.col), crown: (B.crown || []).map(S.col), crownAt: B.crownAt ?? .6, dither: B.dither ?? .8, seed: S.seed + 101 * (i + 1), x0: B.x0 ?? 0, x1: B.x1 ?? S.w, taper: B.taper ?? 24,
      tilt: B.tilt ?? 0, wander: B.wander ?? 0, wk: B.wanderCycles ?? 1 }));
    let y0 = S.h, y1 = 0; for (const B of bands) { const tl = Math.abs(B.tilt) * S.w / 2; y0 = Math.min(y0, B.y - tl - B.amp - B.wander - B.height * 1.25 - 1); y1 = Math.max(y1, B.y + tl + B.amp + B.wander + B.skirt + 2); }
    return { anim: true, bounds: [0, y0, S.w, y1], draw(S, C, buf, anim, u, ta, clk) {
      const { w, h } = S, dep = S.depth, li = C.li, env = envelope(L, clk.tau); if (env <= 0) return;
      for (let bi = 0; bi < bands.length; bi++) {
        const B = bands[bi], n = B.ramp.length, nc = B.crown.length, a1t = TAU * (u * B.k1 + B.p1), a2t = TAU * (-u * B.k2 + B.p2);
        for (let x = Math.max(0, B.x0); x < Math.min(w, B.x1); x++) {
          const a1 = TAU * x * B.f1 + a1t, a2 = TAU * x * B.f2 + a2t, hem = B.y + B.tilt * (x - w / 2) + B.amp * (.62 * Math.sin(a1) + .38 * Math.sin(a2)) + B.wander * (vnoise(x * .025, u * B.wk, B.seed + 9, 0, B.wk) * 2 - 1);
          const slope = Math.abs(B.amp * TAU * (.62 * B.f1 * Math.cos(a1) + .38 * B.f2 * Math.cos(a2)));
          const edge = Math.min(1, (x - B.x0 + 1) / B.taper, (B.x1 - x) / B.taper);
          const ray = env * clamp(B.base + B.rays * ((vnoise(x * B.rs, u * B.rk, B.seed, 0, B.rk) * .6 + vnoise(x * B.rs * .22, u * 2, B.seed + 3, 0, 2) * .4) * 2 - 1) * 1.25 + B.fold * Math.min(1, slope)) * edge;
          const ht = B.height * (.75 + .5 * vnoise(x * .05, u * 2, B.seed + 5, 0, 2)), top = Math.max(0, Math.floor(hem - ht)), bot = Math.min(h - 1, Math.ceil(hem + B.skirt));
          for (let y = top; y <= bot; y++) {
            const p = y * w + x; S.ops++; if (dep[p] > li) continue;
            const k = (hem - y) / ht, I = k < 0 ? ray * (1 + B.hem) * (1 + (k * ht) / B.skirt) : ray * (Math.pow(1 - k, B.pow) + B.hem * Math.max(0, 1 - k * ht / 2.5));
            const bay = BAYER[(y & 3) * 4 + (x & 3)];
            if (nc && k + (bay - .5) * .18 > B.crownAt) { const lv = level(I * 1.6, nc, bay, B.dither); if (lv > 0) buf[p] = B.crown[Math.min(lv, nc) - 1]; }
            else { const lv = level(I, n, bay, B.dither); if (lv > 0) buf[p] = B.ramp[Math.min(lv, n) - 1]; }
          }
        }
      }
    } };
  },
  // A moon or sun: a shaded disc lit toward `light`, with faint maria; `cut` [dx, dy, r] bites a crescent out of it.
  disc(L, S) {
    const ramp = L.ramp.map(S.col), n = ramp.length, r = L.r, [lx0, ly0] = L.light || [-.6, -.8], ln = Math.hypot(lx0, ly0) || 1, lx = lx0 / ln, ly = ly0 / ln, tex = L.texture ?? .18, seed = S.seed + (L.seed ?? 404);
    return { anim: false, bounds: [L.x - r - 1, L.y - r - 1, L.x + r + 2, L.y + r + 2], draw(S, C, buf) {
      const { w } = S, dep = S.depth, [x0, y0, x1, y1] = C.bounds;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const dx = x - L.x, dy = y - L.y, d2 = dx * dx + dy * dy; if (d2 > r * r + r * .6) continue;
        if (L.cut) { const cx = dx - L.cut[0], cy = dy - L.cut[1]; if (cx * cx + cy * cy < L.cut[2] * L.cut[2]) continue; }
        const nz = Math.sqrt(Math.max(0, 1 - d2 / (r * r))), lam = (dx / r) * lx + (dy / r) * ly + nz * .5;
        const v = .45 + .5 * lam - tex * (vnoise(x / 3, y / 3, seed) * .7 + vnoise(x / 1.5, y / 1.5, seed + 1) * .3);
        const p = y * w + x; buf[p] = ramp[clamp(level(clamp(v), n - 1, bay4(x, y), .6), 0, n - 1)]; dep[p] = C.li;
      }
    } };
  },
  // Cloud banks: a seamless tile of fractal noise, shaded toward the light with a rim, baked once; each frame it slides
  // by a whole number of tile widths per loop (`speed`), so it loops and costs one lookup per pixel.
  clouds(L, S) {
    const [ax, ay, aw, ah] = L.area, ramp = L.ramp.map(S.col), n = ramp.length, rim = L.rim ? S.col(L.rim) : -1, seed = S.seed + (L.seed ?? 211);
    const sx = Math.max(2, Math.round((L.scale || [28, 9])[0])), sy = (L.scale || [28, 9])[1], cells = Math.max(1, Math.round(Math.max(aw, L.tile || 0) / sx)), tw = cells * sx;
    const [lx0, ly0] = L.light || [0, -1], ln = Math.hypot(lx0, ly0) || 1, lx = lx0 / ln, ly = ly0 / ln, thr = L.threshold ?? .5, depthL = L.litDepth ?? 3;
    const D = new Float32Array(tw * ah), T = new Uint8Array(tw * ah).fill(255), prof = L.profile || [0, .5, 1];
    for (let j = 0; j < ah; j++) {
      const yr = (j + .5) / ah, shape = yr < prof[1] ? smooth01(prof[0], prof[1], yr) : 1 - smooth01(prof[1], prof[2], yr);
      for (let i = 0; i < tw; i++) {
        const X = i / sx, Y = j / sy;
        const nz = .55 * vnoise(X, Y, seed, cells) + .3 * vnoise(X * 2, Y * 2 + 5, seed + 1, cells * 2) + .15 * vnoise(X * 4, Y * 4 + 9, seed + 2, cells * 4);
        D[j * tw + i] = nz * (.35 + .65 * shape) * (L.gain ?? 1.15);
      }
    }
    const at = (i, j) => (j < 0 || j >= ah ? 0 : D[j * tw + wrap(i, tw)]);
    for (let j = 0; j < ah; j++) for (let i = 0; i < tw; i++) {
      const d = D[j * tw + i], b = bay4(i, j), jit = (b - .5) * (L.edge ?? .06); if (d + jit < thr) continue;
      const dl = at(Math.round(i + lx * depthL), Math.round(j + ly * depthL)), lit = clamp((d - dl) * (L.litGain ?? 5));
      const v = (L.value ?? .3) + lit * (L.lit ?? .7) - clamp((d - thr) * 2) * (L.core ?? .25);
      let c = ramp[clamp(level(clamp(v), n - 1, b, .7), 0, n - 1)];
      if (rim >= 0 && at(Math.round(i + lx * 1.5), Math.round(j + ly * 1.5)) + jit < thr) c = rim;
      T[j * tw + i] = c;
    }
    const k = L.speed ?? 0;
    return { anim: k !== 0, bounds: [ax, ay, ax + aw, ay + ah], draw(S, C, buf, anim, u) {
      const { w } = S, dep = S.depth, li = C.li, off = Math.round(u * k * tw), xa = Math.max(0, ax), xb = Math.min(w, ax + aw);
      for (let j = Math.max(0, -ay); j < ah && ay + j < S.h; j++) for (let x = xa; x < xb; x++) {
        const c = T[j * tw + wrap(x - ax - off, tw)]; S.ops++; if (c === 255) continue;
        const p = (ay + j) * w + x; if (anim) { if (dep[p] > li) continue; } else dep[p] = li; buf[p] = c;
      }
    } };
  },
  // Smoke (2026-12-31, the capture scenes' painter; docs/art-bible.md): soft volumes that wisp. A tile of fractal noise,
  // seamless on both axes, is read through a second, domain-warping tile, and both slide a whole number of tile sizes per
  // loop (`speed` [x, y], `warpSpeed` [x, y]) at different rates, so the edges curl and the density boils while the whole
  // drifts, and the loop is seamless. Opaque, posterised through `ramp` (dark to light) and lit toward `light` with a lit
  // `rim`; a dithered fringe `edge` wide at its threshold; shaped by `profile` (vertical, like clouds) and `column`
  // [cx, halfWidthTop, halfWidthBottom] (a plume), thickened by `bias` [top, bottom] (added density, top to bottom of
  // `area`), or into a `ring` [cx, cy, r0, r1, squash] (a halo). Costs four lookups a pixel a frame; still with no speeds.
  smoke(L, S) {
    const [ax, ay, aw, ah] = L.area, ramp = L.ramp.map(S.col), n = ramp.length, rim = L.rim ? S.col(L.rim) : -1, seed = S.seed + (L.seed ?? 311);
    const [sx, sy] = L.scale || [24, 14], cx = Math.max(1, Math.round(aw / sx)), cy = Math.max(1, Math.round(ah / sy)), tw = cx * sx, th = cy * Math.round(sy);
    const D = new Float32Array(tw * th), WX = new Float32Array(tw * th), WY = new Float32Array(tw * th);
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) {
      const X = i / sx, Y = j / sy, k = j * tw + i;
      const fine = L.detail ?? .2; D[k] = (1 - fine) * (.62 * vnoise(X, Y, seed, cx, cy) + .38 * vnoise(X * 2, Y * 2, seed + 1, cx * 2, cy * 2)) + fine * vnoise(X * 4, Y * 4, seed + 2, cx * 4, cy * 4);
      WX[k] = (vnoise(X * 1.5, Y * 1.5, seed + 5, Math.round(cx * 1.5) || 1, Math.round(cy * 1.5) || 1) - .5) * 2; WY[k] = (vnoise(X * 1.5, Y * 1.5, seed + 9, Math.round(cx * 1.5) || 1, Math.round(cy * 1.5) || 1) - .5) * 2;
    }
    const [kx, ky] = L.speed || [0, 0], [wx, wy] = L.warpSpeed || [0, 0], warp = L.warp ?? 6, thr = L.threshold ?? .5, edge = L.edge ?? .05, prof = L.profile || null, col = L.column || null;
    const [lx0, ly0] = L.light || [0, -1], ln = Math.hypot(lx0, ly0) || 1, lx = Math.round(lx0 / ln * (L.litDepth ?? 3)), ly = Math.round(ly0 / ln * (L.litDepth ?? 3));
    const shapeY = new Float32Array(ah); for (let j = 0; j < ah; j++) { const yr = (j + .5) / ah; shapeY[j] = prof ? (yr < prof[1] ? smooth01(prof[0], prof[1], yr) : 1 - smooth01(prof[1], prof[2], yr)) : 1; }
    const anim = !!(kx || ky || wx || wy), fps = L.fps ?? 12, cache = new Uint8Array(aw * ah), gain = L.gain ?? 1.1, bias = L.bias || null, soft = L.columnSoft ?? .3;
    // the column's weight along each row, computed once per row and x
    const colW = col ? new Float32Array(aw * ah) : null;
    if (col) for (let j = 0; j < ah; j++) { const cw = col[1] + (col[2] - col[1]) * (j / ah); for (let i = 0; i < aw; i++) colW[j * aw + i] = 1 - smooth01(soft, 1, Math.abs(ax + i - col[0]) / (cw || 1)); }
    // or a ring [cx, cy, r0, r1, squash] (a halo of cloud): densest between r0 and r1, soft either side
    const rg = L.ring || null, ringW = rg ? new Float32Array(aw * ah) : null;
    if (rg) { const [rcx, rcy, r0, r1, rsq = 1] = rg, mid = (r0 + r1) / 2, half = Math.max(1, (r1 - r0) / 2);
      for (let j = 0; j < ah; j++) for (let i = 0; i < aw; i++) { const d = Math.hypot(ax + i - rcx, (ay + j - rcy) / rsq); ringW[j * aw + i] = 1 - smooth01(.4, 1.4, Math.abs(d - mid) / half); } }
    let lastKey = -1;
    // Paint the volume at loop phase u into `cache` (255 clear). Smoke moves on its own beat (`fps`, 12 by default), so a
    // frame between beats only copies.
    const paint = (u) => {
      const ox = ((Math.round(u * kx * tw) % tw) + tw) % tw, oy = ((Math.round(u * ky * th) % th) + th) % th, qx = ((Math.round(u * wx * tw) % tw) + tw) % tw, qy = ((Math.round(u * wy * th) % th) + th) % th;
      const W2 = warp * 1, T2 = tw * 4, H2 = th * 4;
      for (let j = 0; j < ah; j++) { const sh = shapeY[j], rowB = bias ? bias[0] + (bias[1] - bias[0]) * j / ah : 0, wj = ((j - qy + H2) % th) * tw, base = j * aw;
        if (sh <= 0) { cache.fill(255, base, base + aw); continue; }
        for (let i = 0; i < aw; i++) {
          const shp = (colW ? sh * colW[base + i] : sh) * (ringW ? ringW[base + i] : 1); if (shp <= 0) { cache[base + i] = 255; continue; }
          const wk = wj + (i - qx + T2) % tw, si = (Math.round(i - ox + WX[wk] * W2) + T2) % tw, sj = (Math.round(j - oy + WY[wk] * W2) + H2) % th;
          const d = (D[sj * tw + si] * gain + rowB) * shp, x = ax + i, y = ay + j, b = BAYER[(y & 3) * 4 + (x & 3)]; S.ops++;
          if (d < thr - edge * .5 || (d < thr + edge * .5 && b > (d - thr + edge * .5) / edge)) { cache[base + i] = 255; continue; }
          const d2 = (D[((sj + ly + th) % th) * tw + (si + lx + tw) % tw] * gain + rowB) * shp, lit = clamp((d - d2) * (L.litGain ?? 6));
          const v = (L.value ?? .25) + lit * (L.lit ?? .6) + clamp((d - thr) * (L.core ?? 1.2)) * (L.coreK ?? .2);
          cache[base + i] = rim >= 0 && d2 < thr && lit > (L.rimAt ?? .3) ? rim : ramp[clamp(level(clamp(v), n - 1, b, L.dither ?? .7), 0, n - 1)];
        }
      }
    };
    return { anim, bounds: [ax, ay, ax + aw, ay + ah], draw(S, C, buf, an, u) {
      const key = anim ? Math.floor(u * S.period * fps) : 0;
      if (key !== lastKey) { paint(anim ? key / (S.period * fps) : 0); lastKey = key; }
      const { w, h } = S, dep = S.depth, li = C.li, xa = Math.max(0, ax), xb = Math.min(w, ax + aw), ya = Math.max(0, ay), yb = Math.min(h, ay + ah);
      for (let y = ya; y < yb; y++) { const row = (y - ay) * aw - ax; for (let x = xa; x < xb; x++) {
        const c = cache[row + x]; if (c === 255) continue; const p = y * w + x; S.ops++; if (an) { if (dep[p] > li) continue; } else dep[p] = li; buf[p] = c;
      } }
    } };
  },
  // Mist: clouds of puffs, each living one cycle (born small, drifting, swelling, fading) with staggered phases, summed
  // into a field and applied as dithered steps of a tint table. Loops because every life cycle is an integer fraction of it.
  mist(L, S) {
    const r = seeded(S.seed ^ (L.seed ?? 51)), [ax, ay, aw, ah] = L.area, n = Math.min(L.count || 8, MAX_BLOBS), puffs = L.puffs || 4, T = luts(S, L), nl = T.length;
    const B = new Float32Array(n * puffs * 8), sq = L.squash ?? 1.8, drift = L.drift || [12, -2], cyc = L.cycles ?? 1;
    for (let i = 0; i < n; i++) {
      const cx = ax + r() * aw, cy = ay + ah * (.25 + r() * .6), rad = (L.r || [8, 16])[0] + r() * ((L.r || [8, 16])[1] - (L.r || [8, 16])[0]), ph = (i + r() * .6) / n, kk = cyc * (1 + (r() < (L.fast ?? 0) ? 1 : 0));
      for (let j = 0; j < puffs; j++) {
        const o = (i * puffs + j) * 8, a = (j / Math.max(1, puffs - 1) - .5) * 2;
        B[o] = cx + a * rad * 1.1 + (r() - .5) * rad * .4; B[o + 1] = cy - (1 - a * a) * rad * .5 + (r() - .5) * rad * .4; B[o + 2] = rad * (.55 + .45 * (1 - a * a) + r() * .2);
        B[o + 3] = ph; B[o + 4] = kk; B[o + 5] = drift[0] * (.7 + r() * .6); B[o + 6] = drift[1] * (.7 + r() * .6); B[o + 7] = (L.alpha ?? .7) * (.7 + r() * .3);
      }
    }
    const pad = (L.r || [8, 16])[1] * 1.6;
    const box = [ax - pad - Math.abs(drift[0]) * .7, ay - pad - Math.abs(drift[1]) * .7, ax + aw + Math.abs(drift[0]) * .7 + pad, ay + ah + Math.abs(drift[1]) * .7 + pad];
    return { anim: true, filter: true, bounds: box, draw(S, C, buf, anim, u) {
      const { w } = S, dep = S.depth, li = C.li, F = S.field, [bx0, by0, bx1, by1] = C.bounds;
      for (let i = 0; i < n * puffs; i++) {
        const o = i * 8, f = frac(u * B[o + 4] + B[o + 3]), life = Math.sin(Math.PI * f), a = B[o + 7] * life * life * (3 - 2 * life);
        if (a <= .01) continue;
        const x = B[o] + B[o + 5] * (f - .5), y = B[o + 1] + B[o + 6] * (f - .5), rad = B[o + 2] * (.7 + .5 * f), ry = rad / sq;
        const xa = Math.max(bx0, Math.floor(x - rad)), xb = Math.min(bx1 - 1, Math.ceil(x + rad)), ya = Math.max(by0, Math.floor(y - ry)), yb = Math.min(by1 - 1, Math.ceil(y + ry));
        const ir2 = 1 / (rad * rad);
        for (let py = ya; py <= yb; py++) { const dy = (py - y) * sq; for (let px = xa; px <= xb; px++) { const dx = px - x, d2 = (dx * dx + dy * dy) * ir2; S.ops++; if (d2 < 1) { const q = 1 - d2; F[py * w + px] += a * q * q; } } }
      }
      const g = L.gain ?? 1, dth = L.dither ?? .8;
      for (let y = by0; y < by1; y++) for (let x = bx0; x < bx1; x++) {
        const p = y * w + x, v = F[p]; if (v === 0) continue; F[p] = 0; S.ops++;
        if (dep[p] > li) continue;
        const lv = level(Math.min(1, v * g), nl, BAYER[(y & 3) * 4 + (x & 3)], dth); if (lv > 0) buf[p] = T[Math.min(lv, nl) - 1][buf[p]];
      }
    } };
  },
  // Haze: a static vertical gradient of a tint (distance fog, a low sun's wash), `from` strength at the top of `area`
  // to `to` at its bottom, optionally only on named layers.
  haze(L, S) {
    const T = luts(S, L), nl = T.length, only = onlyMask(S, L.only), [ax, ay, aw, ah] = L.area || [0, 0, S.w, S.h];
    return { anim: false, filter: true, bounds: [ax, ay, ax + aw, ay + ah], draw(S, C, buf, anim) {
      const { w } = S, dep = S.depth, own = S.own, li = C.li, [x0, y0, x1, y1] = C.bounds, dth = L.dither ?? 1;
      for (let y = y0; y < y1; y++) {
        const I = (L.from ?? 0) + ((L.to ?? 1) - (L.from ?? 0)) * clamp((y - ay) / (ah || 1));
        for (let x = x0; x < x1; x++) {
          const p = y * w + x; S.ops++; if (anim && dep[p] > li) continue; if (only && !only[anim ? own[p] : dep[p]]) continue;
          const lv = level(I, nl, bay4(x, y), dth); if (lv > 0) buf[p] = T[Math.min(lv, nl) - 1][buf[p]];
        }
      }
    } };
  },
  // Light: a radial (or ring) pool that tints what it falls on, in dithered steps, optionally only on named layers,
  // brighter on silhouette edges (`rim`; `edgeOnly` lights nothing else), flickering at integer frequencies of the loop.
  // `follow: actorId` carries it with an actor (at the sprite's hold point, or `offset`).
  glow(L, S) {
    const T = luts(S, L), nl = T.length, only = onlyMask(S, L.only), sq = L.squash ?? 1, r = L.r, ring = L.ring || 0, fl = L.flicker || 0, ks = L.flickerK || [7, 13], seed = S.seed + 313;
    const ry = (r + ring) / sq, follow = L.follow || null;
    // `level: [[t, v], ...]` (2026-12-31, the torches that gutter out): the light's strength on the story clock, linear
    // between points and held past the ends, so a light can follow its own flame down to dark.
    const lvl = L.level ? Float64Array.from(L.level.flat()) : null, lvAt = (tau) => { const n = lvl.length; if (tau <= lvl[0]) return lvl[1]; if (tau >= lvl[n - 2]) return lvl[n - 1];
      let i = 0; while (lvl[i + 2] <= tau) i += 2; return lvl[i + 1] + (lvl[i + 3] - lvl[i + 1]) * (tau - lvl[i]) / (lvl[i + 2] - lvl[i]); };
    // A followed light sits at the actor's held point (offset, the sprite's lantern hold, or above the feet); with
    // `feet` it is a pool on the ground under the held point instead (feet: true, or a number of pixels below the feet).
    const where = (C, clk) => { if (!follow) return [L.x, L.y]; const st = C.actor.state(clk); if (!st) return null; const o = L.offset || st.hold || [0, -8];
      return L.feet ? [st.x + st.face * Math.round(o[0] * .7), st.y + (L.feet === true ? 0 : L.feet)] : [st.x + st.face * o[0], st.y + o[1]]; };
    return { anim: fl > 0 || !!L.pulse || !!follow || !!lvl || !!(L.rise || L.fall), dyn: !!follow, filter: true, follow, radius: r + ring + 1,
      bounds: follow ? [0, 0, S.w, S.h] : [L.x - r - ring - 1, L.y - ry - 1, L.x + r + ring + 2, L.y + ry + 2],
      box(S, C, clk) { const c = where(C, clk); return c ? [c[0] - r - ring - 1, c[1] - ry - 1, c[0] + r + ring + 2, c[1] + ry + 2] : null; },
      draw(S, C, buf, anim, u, ta, clk) {
        const c = where(C, clk); if (!c) return;
        const [cx, cy] = c, { w, h } = S, dep = S.depth, own = S.own, li = C.li;
        const [x0, y0, x1, y1] = follow ? clipBox([cx - r - ring - 1, cy - ry - 1, cx + r + ring + 2, cy + ry + 2], w, h) : C.bounds;
        const flick = 1 - fl * (.5 + .3 * Math.sin(TAU * u * ks[0]) + .2 * Math.sin(TAU * (u * ks[1] + .3)) + .3 * (vnoise(u * 40, 0, seed, 40, 0) - .5)) + (L.pulse ? L.pulse * Math.sin(TAU * u * (L.pulseK || 1)) : 0);
        const str = (L.strength ?? 1) * flick * envelope(L, clk.tau) * (lvl ? lvAt(clk.tau) : 1), fall = L.falloff ?? 1.6, rim = L.rim || 0, edgeOnly = !!L.edgeOnly, dth = L.dither ?? .9;
        if (str <= 0) return;
        for (let y = y0; y < y1; y++) {
          const dy = (y - cy) * sq;
          for (let x = x0; x < x1; x++) {
            const dx = x - cx, d = Math.sqrt(dx * dx + dy * dy), q = ring ? 1 - Math.abs(d - ring) / r : 1 - d / r; S.ops++;
            if (q <= 0) continue;
            const p = y * w + x; if (anim && dep[p] > li) continue; const o = anim ? own[p] : dep[p]; if (only && !only[o]) continue;
            let I = str * Math.pow(q, fall);
            if ((rim || edgeOnly) && y > 0 && x > 0 && x < w - 1 && y < h - 1) { const ow = anim ? own : dep, e = ow[p - w] !== o || ow[p - 1] !== o || ow[p + 1] !== o || ow[p + w] !== o; if (e) I *= 1 + rim; else if (edgeOnly) continue; }
            const lv = level(Math.min(1, I), nl, BAYER[(y & 3) * 4 + (x & 3)], dth); if (lv > 0) buf[p] = T[Math.min(lv, nl) - 1][buf[p]];
          }
        }
      } };
  },
  // Ripples of bent light (2026-12-31, the Gravitant Bell; additive): rings spreading from (x, y), each a lens that pushes what
  // lies under it out and back as it passes, so the frame below visibly bends (its pixels resampled from a copy of `area`,
  // `amp` pixels at most across a band `width` wide), its crest lit toward `tint` (`amounts`, like a glow) and fading as it
  // spreads. `rings: [[t0, t1, r0, r1], ...]` in story seconds; `squash` lays them in a plane. Layers above it are not bent.
  // Bounded: costs nothing between rings, the area at most while one runs; the copy allocated once.
  ripple(L, S) {
    const T = L.tint ? luts(S, L) : null, nl = T ? T.length : 0, [ax, ay, aw, ah] = L.area, sq = L.squash ?? 1, wd = L.width ?? 6, amp = L.amp ?? 2.5, rings = L.rings || [];
    const tmp = new Uint8Array(aw * ah), live = (tau) => { for (const R of rings) if (tau >= R[0] && tau <= R[1]) return true; return false; };
    return { anim: true, dyn: true, filter: true, bounds: [ax, ay, ax + aw, ay + ah], reach: [ax, ay, ax + aw, ay + ah],
      box(S, C, clk) { return live(clk.tau) ? [ax, ay, ax + aw, ay + ah] : null; },
      draw(S, C, buf, anim, u, ta, clk) {
        const tau = clk.tau; if (!live(tau)) return;
        const { w } = S, dep = S.depth, li = C.li, [x0, y0, x1, y1] = C.bounds;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) tmp[(y - ay) * aw + (x - ax)] = buf[y * w + x];
        for (const [t0, t1, r0, r1] of rings) {
          if (tau < t0 || tau > t1) continue; const k = (tau - t0) / (t1 - t0), R = r0 + (r1 - r0) * (1 - (1 - k) * (1 - k)), A = amp * (1 - k * .7), I = (L.strength ?? 1) * (1 - k);
          for (let y = y0; y < y1; y++) { const dy = (y + .5 - L.y) * sq; if (dy > R + wd || -dy > R + wd) continue;
            for (let x = x0; x < x1; x++) {
              const dx = x + .5 - L.x, d = Math.sqrt(dx * dx + dy * dy), f = (d - R) / wd; if (f <= -1 || f >= 1) continue; S.ops++;
              const p = y * w + x; if (dep[p] > li) continue;
              const s = Math.sin(f * Math.PI) * A, id = 1 / (d || 1), sx = Math.round(x - dx * id * s), sy = Math.round(y - dy * id * s / sq);
              if (sx < x0 || sy < y0 || sx >= x1 || sy >= y1) continue;
              let c = tmp[(sy - ay) * aw + (sx - ax)];
              if (T && f > -.4 && f < .25) { const lv = level(I * (1 - Math.abs(f + .08) / .33), nl, BAYER[(y & 3) * 4 + (x & 3)], .9); if (lv > 0) c = T[Math.min(lv, nl) - 1][c]; }
              buf[p] = c;
            } } }
      } };
  },
  // Lightning: at given loop phases [[start, length], ...] the `area` flashes (a tint, on `only` layers) twice and a
  // jagged bolt with a branch strikes from `bolt.y0` to `bolt.y1`. Dynamic: costs nothing between strikes.
  flash(L, S) {
    const T = luts(S, L), nl = T.length, only = onlyMask(S, L.only), [ax, ay, aw, ah] = L.area, B = L.bolt;
    const r = seeded(S.seed ^ (L.seed ?? 97)), bolt = [], branch = [];
    if (B) {
      let x = B.x, y = B.y0; bolt.push([x, y]);
      while (y < B.y1) { y += 3 + Math.floor(r() * 5); x += Math.round((r() - .5) * (B.jag ?? 7)); bolt.push([x, Math.min(y, B.y1)]); }
      const k = Math.floor(bolt.length * .35); let [bx, by] = bolt[k]; branch.push([bx, by]);
      for (let i = 0; i < 5; i++) { by += 3 + Math.floor(r() * 4); bx += (B.branch ?? 1) * (2 + Math.floor(r() * 4)); branch.push([bx, by]); }
    }
    const env = (u) => { for (const [p0, d] of L.at) { const f = frac(u - p0); if (f < d) { const q = f / d; return q < .12 ? 1 : q < .22 ? .25 : q < .34 ? .85 : .7 * (1 - q) / .66; } } return 0; };
    const boltCol = B ? S.col(B.color) : 0, glowCol = B && B.glow ? S.col(B.glow) : boltCol;
    return { anim: true, dyn: true, filter: true, bounds: [ax, ay, ax + aw, ay + ah], reach: [ax, ay, ax + aw, ay + ah],
      box(S, C, clk) { return env(clk.u) > 0 ? [ax, ay, ax + aw, ay + ah] : null; },
      draw(S, C, buf, anim, u) {
        const I = env(u); if (I <= 0) return;
        const { w, h } = S, dep = S.depth, own = S.own, li = C.li, [x0, y0, x1, y1] = C.bounds;
        for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
          const p = y * w + x; S.ops++; if (dep[p] > li) continue; if (only && !only[own[p]]) continue;
          const lv = level(I * (L.strength ?? 1), nl, bay4(x, y), 1); if (lv > 0) buf[p] = T[Math.min(lv, nl) - 1][buf[p]];
        }
        if (I < .5 || !B) return;
        const line = (pts, col, wide) => { for (let i = 0; i + 1 < pts.length; i++) { const [ax2, ay2] = pts[i], [bx, by] = pts[i + 1], n = Math.max(Math.abs(bx - ax2), Math.abs(by - ay2), 1);
          for (let s = 0; s <= n; s++) { const x = Math.round(ax2 + (bx - ax2) * s / n), y = Math.round(ay2 + (by - ay2) * s / n);
            for (let dx = -wide; dx <= wide; dx++) { const xx = x + dx; if (xx < 0 || y < 0 || xx >= w || y >= h) continue; const p = y * w + xx; if (dep[p] > li) continue; buf[p] = dx ? glowCol : col; S.ops++; } } } };
        line(branch, glowCol, 0); line(bolt, boltCol, 1);
      } };
  },
  // Rain: slanted streaks falling a whole number of times through `area` per loop, head brightest.
  rain(L, S) {
    const r = seeded(S.seed ^ (L.seed ?? 61)), [ax, ay, aw, ah] = L.area, n = Math.min(L.count || 80, MAX_PARTICLES), ramp = L.ramp.map(S.col), m = ramp.length, sl = L.slope ?? .3, [l0, l1] = L.len || [4, 8], k = L.cycles ?? 12;
    const Q = new Float32Array(n * 4); for (let i = 0; i < n; i++) { Q[i * 4] = ax + r() * aw; Q[i * 4 + 1] = r(); Q[i * 4 + 2] = Math.round(l0 + r() * (l1 - l0)); Q[i * 4 + 3] = k + Math.floor(r() * (L.spread ?? 3)); }
    return { anim: true, bounds: [ax, ay, ax + aw, ay + ah], draw(S, C, buf, anim, u) {
      const { w } = S, dep = S.depth, li = C.li, [x0, y0, x1, y1] = C.bounds;
      for (let i = 0; i < n; i++) {
        const len = Q[i * 4 + 2], f = frac(u * Q[i * 4 + 3] + Q[i * 4 + 1]), yh = ay - len + f * (ah + len), xh = Q[i * 4] + sl * (yh - ay);
        for (let s = 0; s < len; s++) {
          const y = Math.round(yh - s), x = ax + wrap(Math.round(xh - sl * s) - ax, aw); S.ops++;
          if (y < y0 || y >= y1 || x < x0 || x >= x1) continue;
          const p = y * w + x; if (dep[p] > li) continue; buf[p] = ramp[Math.min(m - 1, Math.floor((1 - s / len) * m))];
        }
      }
    } };
  },
  // Grass: blades rooted along a ground line (scattered `depth` rows below it, nearer ones taller and darker), bending
  // in travelling gusts of wind (`wind`: k gusts per loop, wavelength, amplitude in pixels).
  grass(L, S) {
    const r = seeded(S.seed ^ (L.seed ?? 41)), line = L.line, x0 = L.x0 ?? line[0][0], x1 = L.x1 ?? line[line.length - 1][0], n = Math.min(L.count || 200, MAX_BLADES);
    const ramp = L.ramp.map(S.col), near = (L.near || L.ramp).map(S.col), m = ramp.length, [h0, h1] = L.h || [2, 6], depth = L.depth ?? 8, wd = L.wind || {}, amp = wd.amp ?? 2, wk = wd.k ?? 2, wave = wd.wave ?? 60;
    const Bl = new Float32Array(n * 5); let bx0 = S.w, by0 = S.h, bx1 = 0, by1 = 0;
    for (let i = 0; i < n; i++) {
      const x = Math.round(x0 + r() * (x1 - x0)), dz = Math.pow(r(), L.bias ?? 1.4), gy = lineAt(line, x), y = Math.round(gy + dz * depth), hb = Math.max(1, Math.round((h0 + (h1 - h0) * dz) * (.6 + .8 * r())));
      Bl[i * 5] = x; Bl[i * 5 + 1] = y; Bl[i * 5 + 2] = hb; Bl[i * 5 + 3] = dz; Bl[i * 5 + 4] = r();
      bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y - hb); by1 = Math.max(by1, y);
    }
    // Draw far blades first so near ones overlap them.
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => Bl[a * 5 + 1] - Bl[b * 5 + 1] || a - b);
    const lean0 = L.lean ?? 0;
    return { anim: amp > 0, bounds: [bx0 - amp - Math.abs(lean0) - 2, by0 - 1, bx1 + amp + Math.abs(lean0) + 3, by1 + 1], draw(S, C, buf, anim, u) {
      const { w, h } = S, dep = S.depth, li = C.li;
      for (const i of order) {
        const bx = Bl[i * 5], by = Bl[i * 5 + 1], hb = Bl[i * 5 + 2], dz = Bl[i * 5 + 3], ph = Bl[i * 5 + 4];
        const gust = .5 + .5 * Math.sin(TAU * (u * wk - bx / wave) + ph * 1.2), lean = lean0 + amp * gust * (.55 + .45 * dz) * (anim ? 1 : 0) + (anim ? 0 : amp * .5);
        const R = dz > .62 ? near : ramp;
        for (let j = 0; j < hb; j++) {
          const s = (j + 1) / hb, x = bx + Math.round(lean * s * s), y = by - j; S.ops++;
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          const p = y * w + x; if (anim) { if (dep[p] > li) continue; } else dep[p] = li;
          buf[p] = R[Math.min(m - 1, Math.floor(s * m * .999 + (ph - .5) * .6))] ?? R[0];
        }
      }
    } };
  },
  // Sea: rows of glinting chop that thicken toward the shore, morphing on a periodic time axis, with a column of
  // reflected light (`glint`) under the moon or sun.
  sea(L, S) {
    const [ax, ay, aw, ah] = L.area, ramp = L.ramp.map(S.col), n = ramp.length, k = L.cycles ?? 2, seed = S.seed + (L.seed ?? 505), [s0, s1] = L.streak || [16, 4];
    const G = L.glint ? { x: L.glint.x, w0: L.glint.w0 ?? 2, w1: L.glint.w1 ?? 12, ramp: L.glint.ramp.map(S.col) } : null, [v0, v1] = L.value || [.6, .3];
    return { anim: true, bounds: [ax, ay, ax + aw, ay + ah], draw(S, C, buf, anim, u) {
      const { w } = S, dep = S.depth, li = C.li, [x0, y0, x1, y1] = C.bounds;
      for (let y = y0; y < y1; y++) {
        const f = (y - ay + .5) / ah, sl = s0 + (s1 - s0) * f, base = v0 + (v1 - v0) * f, row = y * 7.13;
        for (let x = x0; x < x1; x++) {
          const p = y * w + x; S.ops++; if (dep[p] > li) continue;
          const nz = vnoise(x / sl + row, u * k + y * .37, seed, 0, k), b = bay4(x, y);
          let c = ramp[clamp(level(clamp(base + (nz - .5) * (L.chop ?? .7)), n - 1, b, .5), 0, n - 1)];
          if (G) { const gw = G.w0 + (G.w1 - G.w0) * f, d = Math.abs(x - G.x) / gw; if (d < 1 && nz > .45 + .4 * d) c = G.ramp[clamp(level((nz - .45 - .4 * d) * 3.5, G.ramp.length - 1, b, .6), 0, G.ramp.length - 1)]; }
          buf[p] = c;
        }
      }
    } };
  },
  // Surf: foam washing up and back along a shore line, `cycles` waves per loop.
  surf(L, S) {
    const ramp = L.ramp.map(S.col), m = ramp.length, line = L.line, amp = L.amp ?? 4, k = L.cycles ?? 2, seed = S.seed + 707, x0 = line[0][0], x1 = line[line.length - 1][0];
    let ya = S.h, yb = 0; for (const [, y] of line) { ya = Math.min(ya, y); yb = Math.max(yb, y); }
    return { anim: true, bounds: [x0, ya - 2, x1 + 1, yb + amp + 2], draw(S, C, buf, anim, u) {
      const { w, h } = S, dep = S.depth, li = C.li;
      for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) {
        const gy = lineAt(line, x), wash = .5 + .5 * Math.sin(TAU * (u * k - x / (L.wave ?? 70))), reach = Math.round(amp * wash);
        for (let j = -1; j <= reach; j++) {
          const y = Math.round(gy) + j; if (y < 0 || y >= h) continue; const p = y * w + x; S.ops++; if (dep[p] > li) continue;
          const nz = vnoise(x / 3, j + u * k * 4, seed, 0, k * 4), edge = j >= reach - 1 ? 1 : 0, v = (edge ? .8 : .35) * nz + (edge ? .4 : 0) - (j / (amp + 1)) * .3;
          if (v < .25) continue; buf[p] = ramp[clamp(level(v, m - 1, bay4(x, y), .6), 0, m - 1)];
        }
      }
    } };
  },
  // A rock mass: polygon(s) (jagged), shaded through a ramp by texture noise, a lit edge toward `light`, a darkening
  // fade with depth, strata cracks and moss streaks. Static.
  mass(L, S, li) { return massPrep(L, S, li); },
  // Raised stone platforms: each slab [x, y, w, top, front] is a lit top face (inset at the back) and a darker front.
  slabs(L, S, li) {
    const parts = [];
    for (const [x, y, w, top, front, inset = 2] of L.slabs) {
      parts.push(massPrep({ ...L, ...L.topFace, jag: L.jag ?? .6, points: [[x + inset, y], [x + w - inset, y], [x + w, y + top], [x, y + top]] }, S, li));
      parts.push(massPrep({ ...L, ...L.frontFace, jag: L.jag ?? .6, points: [[x, y + top], [x + w, y + top], [x + w, y + top + front], [x, y + top + front]] }, S, li));
    }
    let b = null; for (const C of parts) { const q = C.bounds; b = b ? [Math.min(b[0], q[0]), Math.min(b[1], q[1]), Math.max(b[2], q[2]), Math.max(b[3], q[3])] : q.slice(); }
    return { anim: false, bounds: b || [0, 0, 0, 0], draw(S, C, buf, anim, u) { for (const P of parts) { P.li = C.li; P.draw(S, P, buf, anim, u); } } };
  },
  // Lit rectangles (windows, a lamp's pane): [x, y, w, h, colour, blink?]; blink [from, to] (loop phases) shows
  // `off` instead for that part of the loop.
  rects(L, S) {
    const R = L.rects.map(([x, y, w, h, c, blink]) => [x, y, w, h, S.col(c), blink || null]), off = L.off ? S.col(L.off) : -1;
    let b = null; for (const [x, y, w, h] of R) b = b ? [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x + w), Math.max(b[3], y + h)] : [x, y, x + w, y + h];
    return { anim: R.some((q) => q[5]), bounds: b || [0, 0, 0, 0], draw(S, C, buf, anim, u) {
      const { w, h } = S, dep = S.depth, li = C.li;
      for (const [x, y, rw, rh, c, blink] of R) {
        const dark = blink && off >= 0 && frac(u - blink[0]) < frac(blink[1] - blink[0]);
        for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) {
          const px = x + i, py = y + j; if (px < 0 || py < 0 || px >= w || py >= h) continue; const p = py * w + px; S.ops++;
          if (anim) { if (dep[p] > li) continue; S.own[p] = li; } else dep[p] = li; buf[p] = dark ? off : c;
        }
      }
    } };
  },
  // Falling water: a tapering column of long streaks scrolling down an integer number of noise periods per loop.
  water(L, S) {
    const ramp = L.ramp.map(S.col), n = ramp.length, sc = L.streak ?? 7, cells = Math.max(1, Math.round((L.y1 - L.y0) / sc) + 2), k = L.cycles ?? 3, seed = S.seed + (L.seed ?? 77);
    const half = Math.max(L.w0, L.w1) / 2 + Math.abs(L.lean || 0) + 1;
    return { anim: true, bounds: [L.x - half, L.y0, L.x + half + 1, L.y1 + 1], draw(S, C, buf, anim, u) {
      const { w, h } = S, dep = S.depth, li = C.li;
      for (let y = Math.max(0, L.y0); y < Math.min(h, L.y1); y++) {
        const f = (y - L.y0) / (L.y1 - L.y0), hw = (L.w0 + (L.w1 - L.w0) * f) / 2, cx = L.x + (L.lean || 0) * f, xa = Math.ceil(cx - hw), xb = Math.floor(cx + hw);
        for (let x = Math.max(0, xa); x <= Math.min(w - 1, xb); x++) {
          const p = y * w + x; S.ops++; if (dep[p] > li) continue;
          const c = hw > 0 ? Math.abs(x - cx) / hw : 0, s = vnoise((x - Math.round(L.x)) * .9 + 40, y / sc - u * cells * k, seed, 0, cells);
          const bay = BAYER[(y & 3) * 4 + (x & 3)];
          if (c > .55 && s < (c - .55) * 1.6 + .25 * (bay - .5)) continue; // ragged sheet edges show the rock behind
          const I = clamp((.25 + .85 * s) * (1 - .45 * c * c) + .35 * Math.max(0, f - .85) / .15 + (f < .04 ? .3 : 0));
          const lv = level(I, n, bay, L.dither ?? .7); buf[p] = ramp[clamp(lv, 1, n) - 1]; S.own[p] = li;
        }
      }
    } };
  },
  // Particles (embers, motes, seeds on the wind): each lives one cycle, drifting along a wobbling path, fading in and out.
  particles(L, S) {
    const r = seeded(S.seed ^ (L.seed ?? 71)), [ax, ay, aw, ah] = L.area, n = Math.min(L.count || 12, MAX_PARTICLES), ramp = L.ramp.map(S.col), m = ramp.length, v = L.drift || [0, -20];
    const Q = new Float32Array(n * 6); for (let i = 0; i < n; i++) { Q[i * 6] = ax + r() * aw; Q[i * 6 + 1] = ay + r() * ah; Q[i * 6 + 2] = r(); Q[i * 6 + 3] = (L.cycles ?? 2) + Math.floor(r() * (L.spread ?? 2)); Q[i * 6 + 4] = r(); Q[i * 6 + 5] = .6 + r() * .4; }
    const wob = L.wobble ?? 2;
    return { anim: true, bounds: [ax - Math.abs(v[0]) - wob - 1, ay - Math.abs(v[1]) - wob - 1, ax + aw + Math.abs(v[0]) + wob + 1, ay + ah + Math.abs(v[1]) + wob + 1], draw(S, C, buf, anim, u) {
      const { w, h } = S, dep = S.depth, li = C.li;
      for (let i = 0; i < n; i++) {
        const f = frac(u * Q[i * 6 + 3] + Q[i * 6 + 2]), x = Math.round(Q[i * 6] + v[0] * f + wob * Math.sin(TAU * (f * 2 + Q[i * 6 + 4]))), y = Math.round(Q[i * 6 + 1] + v[1] * f + (L.bob ?? 0) * Math.sin(TAU * (f * 3 + Q[i * 6 + 4]))); S.ops++;
        if (x < 0 || y < 0 || x >= w || y >= h) continue;
        const p = y * w + x; if (dep[p] > li) continue;
        const b = Math.sin(Math.PI * f) * Q[i * 6 + 5], lv = Math.floor(b * m + BAYER[(y & 3) * 4 + (x & 3)] * .5);
        if (lv > 0) buf[p] = ramp[Math.min(lv, m) - 1];
      }
    } };
  },
  // A small pixel bitmap: rows of characters, `key` maps a character to a palette colour, "." is clear. `frames`
  // (several row sets) animate at `fps` frames per second rounded to fit the loop.
  sprite(L, S) {
    const frames = (L.frames || [L.rows]).map((rows) => rows.map((row) => [...row].map((ch) => (ch === "." || ch === " " ? 255 : S.col(L.key[ch])))));
    const fw = Math.max(...frames.flat().map((r) => r.length)), fh = Math.max(...frames.map((f) => f.length)), flip = !!L.flip;
    const per = frames.length > 1 ? Math.max(1, Math.round((L.fps || 4) * S.period / frames.length)) * frames.length : 1;
    return { anim: frames.length > 1, bounds: [L.x, L.y, L.x + fw, L.y + fh], draw(S, C, buf, anim, u) {
      const { w, h } = S, dep = S.depth, li = C.li, F = frames[Math.floor(u * per) % frames.length];
      for (let j = 0; j < F.length; j++) { const row = F[j]; for (let i = 0; i < row.length; i++) {
        const c = row[flip ? row.length - 1 - i : i], x = L.x + i, y = L.y + j; if (c === 255 || x < 0 || y < 0 || x >= w || y >= h) continue;
        const p = y * w + x; S.ops++; if (anim) { if (dep[p] > li) continue; S.own[p] = li; } else dep[p] = li; buf[p] = c;
      } }
    } };
  },
  // An actor: a figure sprite with poses (walk, idle, kneel ...: 1-4 frames each) moving along a path of waypoints
  // [{ t, x, y, pose?, face? }] (x, y the feet; t seconds on the story clock). Walking frames step with distance
  // covered, so feet do not slide; standing poses cycle at the sprite's idle rate. It faces the way it walks, or the
  // waypoint's `face`. Its place in the layer list is its depth slot: layers after it hide it. A shot's choreography
  // can supply the path (clk.paths[id]); `ground` (a polyline) lets choreography place feet by x alone.
  actor(L, S) {
    const spr = L.sprite, key = { ...spr.key, ...(L.key || {}) }, [ax, ay] = spr.anchor;
    let fw = 0, fh = 0; for (const fr of Object.values(spr.poses)) for (const rows of fr) { fh = Math.max(fh, rows.length); for (const row of rows) fw = Math.max(fw, row.length); }
    const enc = (rows) => rows.map((row) => { const a = [...row.padEnd(fw, ".")].map((ch) => (ch === "." || ch === " " ? 255 : S.col(key[ch]))); return Uint8Array.from(a); });
    const poses = {}; for (const [name, frames] of Object.entries(spr.poses)) poses[name] = frames.map(enc);
    const stride = spr.stride ?? 3, idleFps = spr.idleFps ?? 1.5, holds = spr.holds || {};
    const prepared = new WeakMap();
    const prep = (path) => {
      let P = prepared.get(path); if (P) return P;
      const wps = path.map((q) => ({ t: q.t, x: q.x, y: q.y, pose: q.pose, face: q.face === "left" ? -1 : q.face === "right" ? 1 : 0 })).sort((a, b) => a.t - b.t);
      const cum = [0], faces = []; let face = L.face === "left" ? -1 : 1;
      for (let i = 0; i < wps.length; i++) {
        if (i) cum.push(cum[i - 1] + Math.hypot(wps[i].x - wps[i - 1].x, wps[i].y - wps[i - 1].y));
        const nx = wps[i + 1] ? wps[i + 1].x - wps[i].x : 0;
        if (nx) face = Math.sign(nx); else if (wps[i].face) face = wps[i].face;
        faces.push(face);
      }
      // A walker standing before its first move already faces the way it will go.
      const firstMove = faces.findIndex((_, i) => wps[i + 1] && wps[i + 1].x !== wps[i].x);
      if (firstMove > 0) for (let i = 0; i < firstMove; i++) if (!wps[i].face) faces[i] = faces[firstMove];
      P = { wps, cum, faces }; prepared.set(path, P); return P;
    };
    const state = (clk) => {
      const path = (clk.paths && clk.paths[L.id]) || L.path; if (!path || !path.length) return null;
      const { wps, cum, faces } = prep(path), tau = clk.tau;
      let i = 0; while (i < wps.length - 1 && tau >= wps[i + 1].t) i++;
      const a = wps[i], b = wps[i + 1], span = b ? b.t - a.t : 0, f = b && span > 0 ? clamp((tau - a.t) / span) : 0;
      const moving = !!b && span > 0 && tau >= a.t && (b.x !== a.x || b.y !== a.y);
      const x = moving ? a.x + (b.x - a.x) * f : a.x, y = moving ? a.y + (b.y - a.y) * f : a.y;
      const pose = moving ? a.pose || "walk" : a.pose || "idle"; if (pose === "hidden") return null;
      const frames = poses[pose] || poses.idle || poses.walk, nf = frames.length;
      const fi = moving ? Math.floor((cum[i] + Math.hypot(b.x - a.x, b.y - a.y) * f) / stride) % nf : Math.floor(Math.max(0, tau - (tau < a.t ? 0 : a.t)) * idleFps) % nf;
      const hp = holds[pose] ? holds[pose][fi % holds[pose].length] : null;
      return { x: Math.round(x), y: Math.round(y), face: faces[i], pose, fi, frame: frames[fi], hold: hp };
    };
    const boxOf = (st) => { const left = st.face > 0 ? st.x - ax : st.x - (fw - 1 - ax); return [left, st.y - ay, left + fw, st.y - ay + fh]; };
    let reach = L.reach || null;
    if (!reach && L.path && !L.choreographed) { reach = [S.w, S.h, 0, 0]; for (const q of L.path) { reach[0] = Math.min(reach[0], q.x - fw); reach[1] = Math.min(reach[1], q.y - fh); reach[2] = Math.max(reach[2], q.x + fw); reach[3] = Math.max(reach[3], q.y + fh); } }
    return { anim: true, dyn: true, bounds: [0, 0, S.w, S.h], reach: reach || [0, 0, S.w, S.h], state, ground: L.ground || null, size: [fw, fh, ax, ay], speed: spr.speed ?? 16,
      box(S, C, clk) { const st = state(clk); return st ? boxOf(st) : null; },
      draw(S, C, buf, anim, u, ta, clk) {
        const st = state(clk); if (!st) return;
        const { w, h } = S, dep = S.depth, own = S.own, li = C.li, [left, top] = boxOf(st), F = st.frame;
        for (let j = 0; j < F.length; j++) { const row = F[j], y = top + j; if (y < 0 || y >= h) continue;
          for (let i = 0; i < fw; i++) {
            const c = row[st.face > 0 ? i : fw - 1 - i], x = left + i; if (c === 255 || x < 0 || x >= w) continue;
            const p = y * w + x; S.ops++; if (dep[p] > li) continue; own[p] = li; buf[p] = c;
          } }
      } };
  },
  // A painted image on the story clock (2026-12-31, the capture scenes' painter): a sprite of poses (each one or more
  // frames of rows and a key, like an actor's) placed by keys [{ t, x, y, scale?, alpha?, pose?, flip? }]: x, y, scale
  // and alpha eased between keys and held past the ends, `pose` and `flip` switching at their key's time. Drawn with its
  // `anchor` at (x, y), scaled by nearest neighbour, faded by dither, its frames cycling at `fps`; repaints `area`.
  image(L, S) {
    const spr = L.sprite, key = spr.key, [ax, ay] = spr.anchor || [0, 0], fps = L.fps ?? spr.idleFps ?? 2, poses = {};
    for (const [name, frames] of Object.entries(spr.poses)) poses[name] = frames.map((rows) => { const fh = rows.length, fw = Math.max(...rows.map((r) => r.length)), A = new Uint8Array(fw * fh).fill(255);
      rows.forEach((row, j) => { for (let i = 0; i < row.length; i++) { const ch = row[i]; if (ch !== "." && ch !== " ") A[j * fw + i] = S.col(key[ch]); } }); return { fw, fh, A }; });
    const first = Object.keys(poses)[0], K = (L.keys || [{ t: 0 }]).slice().sort((a, b) => a.t - b.t);
    const track = (n, def) => { const pts = []; for (const k of K) if (typeof k[n] === "number") pts.push(k.t, k[n]); if (!pts.length) pts.push(0, def); return Float64Array.from(pts); };
    const at = (A, tau) => { const n = A.length; if (n === 2 || tau <= A[0]) return A[1]; if (tau >= A[n - 2]) return A[n - 1];
      let i = 0; while (A[i + 2] <= tau) i += 2; return A[i + 1] + (A[i + 3] - A[i + 1]) * smooth01(A[i], A[i + 2], tau); };
    const X = track("x", 0), Y = track("y", 0), SC = track("scale", 1), AL = track("alpha", 1);
    const step = (n, def, tau) => { let v = def; for (const k of K) { if (k.t > tau) break; if (k[n] !== undefined) v = k[n]; } return v; };
    const [bx, by, bw, bh] = L.area || [0, 0, S.w, S.h];
    return { anim: true, bounds: [bx, by, bx + bw, by + bh], draw(S, C, buf, anim, u, ta, clk) {
      const tau = clk.tau, a = clamp(at(AL, tau)); if (a <= 0) return;
      const pose = poses[step("pose", first, tau)] || poses[first]; if (!pose) return;
      const F = pose[Math.floor(tau * fps) % pose.length], k = Math.max(.05, at(SC, tau)), flip = !!step("flip", false, tau), x0 = at(X, tau) - (flip ? F.fw - 1 - ax : ax) * k, y0 = at(Y, tau) - ay * k;
      const { w, h } = S, dep = S.depth, own = S.own, li = C.li;
      const xa = Math.max(0, bx, Math.floor(x0)), xb = Math.min(w, bx + bw, Math.ceil(x0 + F.fw * k)), ya = Math.max(0, by, Math.floor(y0)), yb = Math.min(h, by + bh, Math.ceil(y0 + F.fh * k));
      for (let y = ya; y < yb; y++) { const j = Math.floor((y + .5 - y0) / k); if (j < 0 || j >= F.fh) continue; const row = j * F.fw;
        for (let x = xa; x < xb; x++) { let i = Math.floor((x + .5 - x0) / k); if (i < 0 || i >= F.fw) continue; if (flip) i = F.fw - 1 - i;
          const c = F.A[row + i]; if (c === 255) continue; const p = y * w + x; S.ops++; if (dep[p] > li) continue;
          if (a < 1 && BAYER[(y & 3) * 4 + (x & 3)] >= a) continue; own[p] = li; buf[p] = c; } }
    } };
  },
  // Line art on the story clock (2026-12-29, Omnividence): shapes laid in a plane and seen through a view that can tilt,
  // so a flat world can be watched from straight above and then from the side, and a square can rise into a cube. The
  // view `view: { x, y, scale, squash, up }` puts the plane's origin at (x, y); `squash` foreshortens the plane (1: seen
  // from straight above, where height cannot be seen), `up` is how many pixels a unit of height rises. Shapes, drawn in
  // order, each at plane x, y and height z, turned `rot` radians, `scale`d and dithered to `alpha`:
  //   { shape: "poly", points: [[x, y], ...] (about the shape's place), open?, stroke?, fill? }
  //   { shape: "circle", r, stroke?, fill?, dots?: n, spin? } a circle lying in the plane (an ellipse once it tilts); with
  //     `dots` only n points of it are drawn, turned by `spin` (turns)
  //   { shape: "ball", r, ramp, light?: [x, y] } a shaded sphere standing at height z
  //   { shape: "box", s, h, ramp: [dark, mid, light], stroke? } a square of side s extruded h units up: a cube when h = s
  // Any number in a shape or the view can be keyed: `keys: [{ t, ...values }]` (story seconds), eased smoothly between
  // keys and held past the ends; the shape's own value counts as a key at t = 0. Bounded: at most MAX_SHAPES shapes,
  // MAX_POINTS points a polygon; projected into fixed scratch arrays, so a frame allocates nothing.
  vector(L, S) {
    const VIEW = ["x", "y", "scale", "squash", "up"], NUM = ["x", "y", "z", "rot", "scale", "alpha", "r", "s", "h", "spin"];
    const track = (base, keys, names, defs) => { const T = {}; for (const n of names) {
      const pts = [[0, base[n] ?? defs[n]]]; for (const k of keys || []) if (typeof k[n] === "number") { if (k.t <= 0) pts[0] = [0, k[n]]; else pts.push([k.t, k[n]]); }
      pts.sort((a, b) => a[0] - b[0]); T[n] = Float64Array.from(pts.flat()); } return T; };
    const at = (A, tau) => { const n = A.length; if (n === 2 || tau <= A[0]) return A[1]; if (tau >= A[n - 2]) return A[n - 1];
      let i = 0; while (A[i + 2] <= tau) i += 2; return A[i + 1] + (A[i + 3] - A[i + 1]) * smooth01(A[i], A[i + 2], tau); };
    const view = track(L.view || {}, L.keys, VIEW, { x: S.w / 2, y: S.h / 2, scale: 1, squash: 1, up: 0 });
    const shapes = (L.shapes || []).slice(0, MAX_SHAPES).map((q) => ({ q, kind: q.shape, T: track(q, q.keys, NUM, { x: 0, y: 0, z: 0, rot: 0, scale: 1, alpha: 1, r: 4, s: 8, h: 0, spin: 0 }),
      pts: q.points ? Float64Array.from(q.points.slice(0, MAX_POINTS).flat()) : null, stroke: q.stroke ? S.col(q.stroke) : -1, fill: q.fill ? S.col(q.fill) : -1,
      ramp: q.ramp ? q.ramp.map(S.col) : null, light: q.light || [-.55, -.75] }));
    const sx = new Float64Array(MAX_POINTS * 2), sy = new Float64Array(MAX_POINTS * 2), xs = new Float64Array(MAX_POINTS * 2 + 8), V = { x: 0, y: 0, scale: 1, squash: 1, up: 0 };
    let dep, own, buf, li, w, h, ops;
    const put = (x, y, c, a) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= w || y >= h) return; const p = y * w + x; if (dep[p] > li) return;
      if (a < 1 && BAYER[(y & 3) * 4 + (x & 3)] >= a) return; buf[p] = c; own[p] = li; ops++; };
    const seg = (ax, ay, bx, by, c, a) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay)))); for (let s = 0; s <= n; s++) put(ax + (bx - ax) * s / n, ay + (by - ay) * s / n, c, a); };
    const ring = (n, c, a, closed = true) => { for (let i = 0; i + (closed ? 0 : 1) < n; i++) { const j = (i + 1) % n; seg(sx[i], sy[i], sx[j], sy[j], c, a); } };
    // Even-odd scanline fill of the first n projected points.
    const fill = (n, c, a) => {
      let ya = Infinity, yb = -Infinity; for (let i = 0; i < n; i++) { ya = Math.min(ya, sy[i]); yb = Math.max(yb, sy[i]); }
      for (let y = Math.max(0, Math.floor(ya)); y < Math.min(h, Math.ceil(yb) + 1); y++) {
        const cy = y + .5; let m = 0;
        for (let i = 0; i < n; i++) { const j = (i + 1) % n, ay = sy[i], by = sy[j]; if ((ay <= cy) !== (by <= cy)) xs[m++] = sx[i] + (cy - ay) / (by - ay) * (sx[j] - sx[i]); }
        for (let i = 1; i < m; i++) { const v = xs[i]; let k = i - 1; while (k >= 0 && xs[k] > v) { xs[k + 1] = xs[k]; k--; } xs[k + 1] = v; }
        for (let k = 0; k + 1 < m; k += 2) for (let x = Math.max(0, Math.ceil(xs[k] - .5)); x <= Math.min(w - 1, Math.floor(xs[k + 1] - .5)); x++) put(x, y, c, a);
      }
    };
    // Plane point (X, Y) at height Z -> the scratch arrays at index i.
    const proj = (i, X, Y, Z) => { sx[i] = V.x + X * V.scale; sy[i] = V.y + (Y * V.squash - Z * V.up) * V.scale; };
    return { anim: true, bounds: L.area ? [L.area[0], L.area[1], L.area[0] + L.area[2], L.area[1] + L.area[3]] : [0, 0, S.w, S.h], draw(S, C, B, anim, u, ta, clk) {
      const tau = clk.tau; dep = S.depth; own = S.own; buf = B; li = C.li; w = S.w; h = S.h; ops = 0;
      for (const n of VIEW) V[n] = at(view[n], tau);
      for (const P of shapes) {
        const T = P.T, a = clamp(at(T.alpha, tau)); if (a <= 0) continue;
        const X = at(T.x, tau), Y = at(T.y, tau), Z = at(T.z, tau), k = at(T.scale, tau), rot = at(T.rot, tau), cr = Math.cos(rot), sr = Math.sin(rot);
        if (P.kind === "poly") {
          const n = P.pts.length / 2; for (let i = 0; i < n; i++) { const px = P.pts[i * 2] * k, py = P.pts[i * 2 + 1] * k; proj(i, X + px * cr - py * sr, Y + px * sr + py * cr, Z); }
          if (P.fill >= 0 && !P.q.open) fill(n, P.fill, a); if (P.stroke >= 0) ring(n, P.stroke, a, !P.q.open);
        } else if (P.kind === "circle") {
          const r = at(T.r, tau) * k; if (r <= 0) continue;
          const dots = P.q.dots | 0, n = dots > 0 ? Math.min(dots, MAX_POINTS) : Math.max(8, Math.min(MAX_POINTS, Math.round(r * V.scale * 1.2))), ph = at(T.spin, tau) * TAU;
          for (let i = 0; i < n; i++) { const t = ph + i / n * TAU; proj(i, X + Math.cos(t) * r, Y + Math.sin(t) * r, Z); }
          if (dots > 0) { if (P.stroke >= 0) for (let i = 0; i < n; i++) put(sx[i], sy[i], P.stroke, a); continue; }
          if (P.fill >= 0) fill(n, P.fill, a); if (P.stroke >= 0) ring(n, P.stroke, a);
        } else if (P.kind === "ball") {
          const r = at(T.r, tau) * k * V.scale; if (r <= 0 || !P.ramp) continue; proj(0, X, Y, Z);
          const cx = sx[0], cy = sy[0], m = P.ramp.length, [lx0, ly0] = P.light, ln = Math.hypot(lx0, ly0) || 1, lx = lx0 / ln, ly = ly0 / ln;
          for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, Math.ceil(cy + r)); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, Math.ceil(cx + r)); x++) {
            const dx = (x + .5 - cx) / r, dy = (y + .5 - cy) / r, d2 = dx * dx + dy * dy; if (d2 > 1) continue;
            const v = clamp(.38 + .62 * (dx * lx + dy * ly + Math.sqrt(1 - d2) * .55)); put(x, y, P.ramp[clamp(level(v, m - 1, bay4(x, y), .8), 0, m - 1)], a);
          }
        } else if (P.kind === "box") {
          const s = at(T.s, tau) * k / 2, hh = at(T.h, tau); if (s <= 0) continue;
          const R = P.ramp || [P.fill, P.fill, P.fill], top = R[R.length - 1], cx = [-s, s, s, -s], cy = [-s, -s, s, s];
          // Sides first, those facing the viewer (their outward normal points down the screen), shaded by which way they turn.
          if (hh > 0 && V.up > 0) for (let i = 0; i < 4; i++) {
            const j = (i + 1) % 4, ax = cx[i] * cr - cy[i] * sr, ay = cx[i] * sr + cy[i] * cr, bx = cx[j] * cr - cy[j] * sr, by = cx[j] * sr + cy[j] * cr;
            const nx = by - ay, ny = -(bx - ax); if (ny * V.squash <= 0) continue;
            proj(0, X + ax, Y + ay, Z); proj(1, X + bx, Y + by, Z); proj(2, X + bx, Y + by, Z + hh); proj(3, X + ax, Y + ay, Z + hh);
            const c = R[nx < 0 ? Math.min(1, R.length - 1) : 0]; if (c >= 0) fill(4, c, a); if (P.stroke >= 0) ring(4, P.stroke, a);
          }
          for (let i = 0; i < 4; i++) proj(i, X + cx[i] * cr - cy[i] * sr, Y + cx[i] * sr + cy[i] * cr, Z + hh);
          if (top >= 0) fill(4, top, a); if (P.stroke >= 0) ring(4, P.stroke, a);
        }
      }
      S.ops += ops;
    } };
  },
  // Lines torn across the frame and bands of it slipped sideways, on the story clock (2026-12-29, Omnividence).
  // `lines`: [{ at, dur, y, dir?: 1 | -1, slope?, len?, color, tail? }] a bright head crossing the whole width in `dur`
  // seconds from `at`, trailing `len` pixels of `tail`; `tears`: [{ at, dur, y, h, dx }] rows y..y+h of everything painted
  // so far shifted dx pixels (wrapping) for `dur` seconds. Costs nothing outside those windows.
  streaks(L, S) {
    const lines = (L.lines || []).slice(0, MAX_STREAKS).map((q) => ({ ...q, c: S.col(q.color), tc: S.col(q.tail || q.color), dir: q.dir === -1 ? -1 : 1, slope: q.slope || 0, len: q.len ?? 40 }));
    const tears = (L.tears || []).slice(0, MAX_STREAKS), row = new Uint8Array(S.w);
    return { anim: true, bounds: [0, 0, S.w, S.h], draw(S, C, buf, anim, u, ta, clk) {
      const tau = clk.tau, { w, h } = S, dep = S.depth, li = C.li;
      for (const q of tears) {
        if (tau < q.at || tau >= q.at + q.dur) continue;
        const dx = Math.round(q.dx); if (!dx) continue;
        for (let y = Math.max(0, q.y); y < Math.min(h, q.y + q.h); y++) { const o = y * w; row.set(buf.subarray(o, o + w)); for (let x = 0; x < w; x++) buf[o + x] = row[wrap(x - dx, w)]; S.ops += w; }
      }
      for (const q of lines) {
        if (tau < q.at || tau >= q.at + q.dur) continue;
        const k = (tau - q.at) / q.dur, head = q.dir > 0 ? -q.len + (w + 2 * q.len) * k : w + q.len - (w + 2 * q.len) * k;
        for (let i = 0; i <= q.len; i++) {
          const x = Math.round(head - q.dir * i), y = Math.round(q.y + q.slope * (x - w / 2)); if (x < 0 || y < 0 || x >= w || y >= h) continue;
          const p = y * w + x; if (dep[p] > li) continue; if (i > 2 && BAYER[(y & 3) * 4 + (x & 3)] < i / q.len) continue; buf[p] = i < q.len * .35 ? q.c : q.tc; S.ops++;
        }
      }
    } };
  },
  // A caption in a 3x5 pixel font with a dark shadow, dissolving in and out by dither. Times are seconds within the
  // loop, or on the story clock when `once` (a story caption shown a single time).
  // The Atlas grid: lines every `cell` pixels over `area` (default the whole scene), in `color`, with brighter `node`
  // crossings, laid over the layers named in `only` (default all) or only over pixels of the colours in `on`, drifting
  // by `drift` cells per loop, shown at `alpha` (dithered) under `rise`/`fall` envelopes.
  grid(L, S) {
    const [ax, ay, aw, ah] = L.area || [0, 0, S.w, S.h], cell = Math.max(2, L.cell | 0 || 12), col = S.col(L.color), node = L.node ? S.col(L.node) : col, only = onlyMask(S, L.only), dr = L.drift || [0, 0], alpha = L.alpha ?? 1;
    const on = L.on ? (() => { const m = new Uint8Array(256); for (const n of L.on) m[S.col(n)] = 1; return m; })() : null;
    return { anim: true, bounds: [ax, ay, ax + aw, ay + ah], draw(S, C, buf, anim, u, ta, clk) {
      const vis = alpha * envelope(L, clk.tau); if (vis <= 0) return;
      const { w } = S, dep = S.depth, own = S.own, li = C.li, ox = Math.round(ax + u * dr[0] * cell), oy = Math.round(ay + u * dr[1] * cell);
      const [x0, y0, x1, y1] = C.bounds;
      for (let y = y0; y < y1; y++) { const ly = wrap(y - oy, cell) === 0;
        for (let x = x0; x < x1; x++) { const lx = wrap(x - ox, cell) === 0; if (!lx && !ly) continue;
          const p = y * w + x; S.ops++; if (dep[p] > li) continue; if (only && !only[own[p]]) continue; if (on && !on[buf[p]]) continue;
          if (BAYER[(y & 3) * 4 + (x & 3)] > vis * (lx && ly ? 1.4 : 1)) continue; buf[p] = lx && ly ? node : col; } }
    } };
  },
  caption(L, S) {
    const c = S.col(L.color), sh = L.shadow ? S.col(L.shadow) : -1, fade = L.fade ?? .6, lines = wrapText(L.text, L.maxWidth ?? S.w - 12);
    const tw = Math.max(...lines.map(textWidth)), cx = L.x ?? S.w / 2;
    return { anim: true, bounds: [cx - tw / 2 - 2, L.y - 1, cx + tw / 2 + 3, L.y + lines.length * LINE_H + 1], draw(S, C, buf, anim, u, ta) {
      const t = L.once ? ta : u * S.period; if (t == null || t < L.at[0] || t > L.at[1]) return;
      const vis = Math.min(1, (t - L.at[0]) / fade, (L.at[1] - t) / fade);
      S.ops += drawText(buf, S.w, S.h, lines, cx, L.y, c, sh, vis);
    } };
  },
};

function massPrep(L, S, li) {
  const { mask, bounds } = shapeMask(S, L, li);
  const ramp = L.ramp.map(S.col), n = ramp.length, rim = L.rim ? S.col(L.rim) : -1, moss = L.moss ? { ramp: L.moss.ramp.map(S.col), density: L.moss.density ?? .3, scale: L.moss.scale ?? 3, depth: L.moss.depth ?? 30, stretch: L.moss.stretch ?? 4 } : null;
  const [lx, ly] = L.light || [0, -1], v0 = L.value ?? .4, tex = L.texture ?? .35, ts = L.texScale || [5, 9], lit = L.lit ?? .35, litDepth = L.litDepth ?? 4, fades = L.fade ? (Array.isArray(L.fade[0]) ? L.fade : [L.fade]) : [], strata = L.strata ?? 0, seed = S.seed + (L.seed ?? li * 13), dth = L.dither ?? .5;
  return { anim: false, bounds, draw(S, C, buf) {
    const { w, h } = S, dep = S.depth, [x0, y0, x1, y1] = C.bounds, inside = (x, y) => x >= 0 && y >= 0 && x < w && y < h ? mask[y * w + x] : (y >= h ? 1 : 0);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
      const p = y * w + x; if (!mask[p]) continue;
      let de = 0; for (let s = 1; s <= litDepth; s++) if (!inside(Math.round(x + lx * s), Math.round(y + ly * s))) { de = s; break; }
      let top = 0; while (top < 60 && inside(x, y - top - 1)) top++;
      let v = v0 + tex * (vnoise(x / ts[0], y / ts[1], seed) * .7 + vnoise(x / 2, y / 2, seed + 1) * .3 - .5) * 2 + (de ? lit * (1 - (de - 1) / litDepth) : 0);
      for (let k = 0; k < fades.length; k++) v -= fades[k][2] * clamp((y - fades[k][0]) / (fades[k][1] - fades[k][0]));
      if (strata && Math.abs(vnoise(x / 11 + y / 40, y / 2.2, seed + 3) - .5) < .035 * strata) v -= .3;
      const bay = BAYER[(y & 3) * 4 + (x & 3)];
      let c = ramp[clamp(level(clamp(v), n - 1, bay, dth), 0, n - 1)];
      if (moss) { const m = vnoise(x / moss.scale, y / (moss.scale * moss.stretch), seed + 9); if (m > 1 - moss.density * clamp(1 - top / moss.depth) && de !== 1) c = moss.ramp[clamp(level(clamp(v + .1), moss.ramp.length - 1, bay, dth), 0, moss.ramp.length - 1)]; }
      if (rim >= 0 && de === 1) c = rim;
      buf[p] = c; dep[p] = C.li;
    }
  } };
}

// Caption font (2026-12-08, Tim: bigger and more readable): proportional capitals 7 pixels tall, most 5 wide, with an
// open M, N and W; lower case is drawn as capitals. Each glyph is rows top to bottom; a line is LINE_H pixels apart.
const FONT_SRC = "A=.###./#...#/#...#/#####/#...#/#...#/#...# B=####./#...#/#...#/####./#...#/#...#/####. C=.###./#...#/#..../#..../#..../#...#/.###. D=####./#...#/#...#/#...#/#...#/#...#/####. E=#####/#..../#..../####./#..../#..../##### F=#####/#..../#..../####./#..../#..../#.... G=.###./#...#/#..../#.###/#...#/#...#/.#### H=#...#/#...#/#...#/#####/#...#/#...#/#...# I=###/.#./.#./.#./.#./.#./### J=..###/...#./...#./...#./...#./#..#./.##.. K=#...#/#..#./#.#../##.../#.#../#..#./#...# L=#..../#..../#..../#..../#..../#..../##### M=#...#/##.##/#.#.#/#.#.#/#...#/#...#/#...# N=#...#/#...#/##..#/#.#.#/#..##/#...#/#...# O=.###./#...#/#...#/#...#/#...#/#...#/.###. P=####./#...#/#...#/####./#..../#..../#.... Q=.###./#...#/#...#/#...#/#.#.#/#..#./.##.# R=####./#...#/#...#/####./#.#../#..#./#...# S=.####/#..../#..../.###./....#/....#/####. T=#####/..#../..#../..#../..#../..#../..#.. U=#...#/#...#/#...#/#...#/#...#/#...#/.###. V=#...#/#...#/#...#/#...#/#...#/.#.#./..#.. W=#...#/#...#/#...#/#.#.#/#.#.#/#.#.#/.#.#. X=#...#/#...#/.#.#./..#../.#.#./#...#/#...# Y=#...#/#...#/.#.#./..#../..#../..#../..#.. Z=#####/....#/...#./..#../.#.../#..../##### 0=.###./#...#/#..##/#.#.#/##..#/#...#/.###. 1=.#./##./.#./.#./.#./.#./### 2=.###./#...#/....#/...#./..#../.#.../##### 3=####./....#/....#/.###./....#/....#/####. 4=...#./..##./.#.#./#..#./#####/...#./...#. 5=#####/#..../####./....#/....#/#...#/.###. 6=..##./.#.../#..../####./#...#/#...#/.###. 7=#####/....#/...#./..#../.#.../.#.../.#... 8=.###./#...#/#...#/.###./#...#/#...#/.###. 9=.###./#...#/#...#/.####/....#/...#./.##.. .=./././././././# ,=../../../../../.#/#. '=#/#/./././././. \"=#.#/#.#/.../.../.../.../... -=.../.../.../###/.../.../... ?=.###./#...#/....#/...#./..#../...../..#.. !=#/#/#/#/#/./# :=./././#/./././# ;=../../.#/../../.#/#. (=.#/#./#./#./#./#./.# )=#./.#/.#/.#/.#/.#/#. /=....#/...#./...#./..#../.#.../.#.../#....";
const FONT = (() => { const f = {}; for (const g of FONT_SRC.split(" ")) { const rows = g.slice(2).split("/"); f[g[0]] = { w: rows[0].length, rows }; } return f; })();
const FONT_ALIAS = { "’": "'", "‘": "'", "“": "\"", "”": "\"", "—": "-", "–": "-", "…": "." };
export const LINE_H = 9, SPACE_W = 3;
const glyphOf = (ch) => FONT[FONT_ALIAS[ch] ?? ch.toUpperCase()] || null;
// Width in pixels of one line of caption text, with `track` extra pixels between letters, at a whole-number `size`.
export function textWidth(line, track = 0, size = 1) { let x = 0, n = 0; for (const ch of line) { const g = glyphOf(ch); x += (g ? g.w : SPACE_W) + 1 + track; n++; } return n ? (x - 1 - track) * size : 0; }
// Break text into lines no wider than maxW (explicit "\n" kept); a word wider than the line stands on its own.
export function wrapText(text, maxW, track = 0, size = 1) {
  const out = [];
  for (const para of String(text).split("\n")) {
    let line = "";
    for (const word of para.split(/\s+/).filter(Boolean)) { const next = line ? `${line} ${word}` : word; if (line && textWidth(next, track, size) > maxW) { out.push(line); line = word; } else line = next; }
    out.push(line);
  }
  return out;
}
// Draw lines of text (each centred on cx) with a 1-pixel drop shadow, dissolved in by Bayer threshold `vis` 0..1.
// Style (sequence captions): `size` a whole-number scale of the glyphs, `track` extra pixels between letters, `lead`
// extra pixels between lines, `count` how many letters show (a reveal: the rest are not drawn yet). Returns the pixels
// written.
function drawText(buf, w, h, lines, cx, y0, c, sh, vis, size = 1, track = 0, lead = 0, count = Infinity) {
  let ops = 0, shown = 0;
  (Array.isArray(lines) ? lines : String(lines).split("\n")).forEach((line, li) => {
    const y = y0 + li * (LINE_H * size + lead); let x = Math.round(cx - textWidth(line, track, size) / 2);
    for (const ch of line) {
      if (shown++ >= count) return;
      const g = glyphOf(ch); if (!g) { x += (SPACE_W + 1 + track) * size; continue; }
      for (let pass = sh >= 0 ? 0 : 1; pass < 2; pass++) for (let j = 0; j < g.rows.length; j++) for (let i = 0; i < g.w; i++) {
        if (g.rows[j][i] !== "#") continue;
        for (let b = 0; b < size; b++) for (let a = 0; a < size; a++) {
          const px = x + i * size + a + (pass ? 0 : 1), py = y + j * size + b + (pass ? 0 : 1); if (px < 0 || py < 0 || px >= w || py >= h) continue;
          if (BAYER[(py & 3) * 4 + (px & 3)] > vis) continue; ops++; buf[py * w + px] = pass ? c : sh;
        }
      }
      x += (g.w + 1 + track) * size;
    }
  });
  return ops;
}

// ------------------------------------------------------------------ painting a scene's index frame
function buildStatic(S) {
  S.depth.fill(0); S.base.fill(0);
  const clk = { u: S.still, ta: null, tau: S.still * S.period, paths: null };
  for (const C of S.layers) if (!C.anim) C.draw(S, C, S.base, false, S.still, null, clk);
  S.frame.set(S.base); S.own.set(S.depth);
  S.built = true; S.fresh = true;
}
// Paint the scene's index frame (S.frame, always whole and current afterwards) for a clock { u, ta, tau, paths }.
// Repaints the static animated rectangles, plus each dynamic layer's rectangle now and last time; `full` repaints all.
function paint(S, clk, full) {
  if (!S.built) buildStatic(S);
  const dyn = [];
  for (const C of S.dynLayers) { const b = C.box(S, C, clk); if (b) { const q = clipBox(b, S.w, S.h); if (q[2] > q[0] && q[3] > q[1]) dyn.push(q); } }
  full = full || S.fresh;
  const spans = full ? S.fullSpans : (dyn.length || S.prevDyn.length ? spanify(S.rects.concat(dyn, S.prevDyn), S.w, S.h) : S.staticSpans);
  const F = S.frame, own = S.own, base = S.base, depth = S.depth, w = S.w;
  for (let k = 0; k < spans.length; k += 3) { const a = spans[k] * w + spans[k + 1], b = spans[k] * w + spans[k + 2]; F.set(base.subarray(a, b), a); own.set(depth.subarray(a, b), a); }
  S.ops = 0;
  for (const C of S.layers) if (C.anim) C.draw(S, C, F, true, clk.u, clk.ta, clk);
  S.prevDyn = dyn; S.fresh = false; S.spans = spans; S.gen++;
  return S;
}
const VIEWS = new WeakMap();
function outView(target, n) {
  let rec = VIEWS.get(target);
  if (!rec || rec.out.buffer !== target.data.buffer) { rec = { out: new Uint32Array(target.data.buffer, target.data.byteOffset, n), S: null, gen: -1 }; VIEWS.set(target, rec); }
  return rec;
}
// Paint the scene at time t (seconds) into `target`, an ImageData-like { width, height, data } at the scene's native
// size. Options: reducedMotion (paint the still frame). Returns the target. A target that holds this scene's previous
// frame is updated only inside the repainted spans.
export function renderScene(scene, t, target, opts = {}) {
  const S = compile(scene), { w, h } = S;
  if (!target || target.width !== w || target.height !== h) throw new Error(`pixel scene: target must be ${w}x${h}`);
  const reduced = !!opts.reducedMotion, u = reduced ? S.still : loopPhase(t, S.period);
  const clk = { u, ta: reduced ? null : t, tau: u * S.period, paths: opts.paths || null };
  const rec = outView(target, w * h), partial = !reduced && rec.S === S && rec.gen === S.gen;
  paint(S, clk, reduced);
  const out = rec.out, P = S.P, F = S.frame;
  if (partial) { const sp = S.spans; for (let k = 0; k < sp.length; k += 3) for (let p = sp[k] * w + sp[k + 1], e = sp[k] * w + sp[k + 2]; p < e; p++) out[p] = P[F[p]]; }
  else for (let p = 0; p < w * h; p++) out[p] = P[F[p]];
  rec.S = S; rec.gen = S.gen;
  return target;
}
// Loop phase 0..1, quantised to milliseconds so t and t + period land on the same phase exactly.
export function loopPhase(t, period) { const ms = Math.round(period * 1000), q = Math.round((t || 0) * 1000); return (((q % ms) + ms) % ms) / ms; }
// Facts for tests and tuning: native size, palette size, the animated rectangles (one per animated layer) and their
// union's area, the area and pixel work of the last frame.
export function sceneStats(scene) {
  const S = compile(scene), d = S.dirty;
  return { w: S.w, h: S.h, period: S.period, colours: S.rgb.length, palette: S.P, animatedBox: d, animatedRects: S.rects.map((r) => r.slice()), animatedArea: spanArea(S.staticSpans),
    dynamicLayers: S.dynLayers.length, actors: S.layers.filter((C) => C.kind === "actor").length, lastArea: S.spans ? spanArea(S.spans) : 0, lastOps: S.ops,
    layers: S.layers.map((C) => ({ kind: C.kind, anim: !!C.anim, dyn: !!C.dyn, box: C.bounds.slice() })) };
}
export function clearSceneCache(scene) { COMPILED.delete(scene); }

// ------------------------------------------------------------------ sequences (story scenes)
// A sequence: { id, title, w, h (the viewport), scenes?: { id: scene }, caption?: { color, shadow, y, band },
//   end?: "fade" | { kind: "fade" | "lids" | "iris", duration (ms), hold? (ms shut before the end), on? (iris: an actor id),
//   at? (iris: [x, y]), reduced?: "fade" (under reduced motion, close as a plain slow fade; otherwise the still holds) },
//   shots: [shot ...] }
// A shot (the scenes.ts shot shape, with `scene` in place of `panel`): { scene (object or id), duration (ms),
//   camera?: "still" | "pan" | "push" | "shake" | { from: [x, y, zoom?], to: [x, y, zoom?], at?: [ms, ms], ease? },
//   caption?: text (the whole shot), captions?: [{ text, at: [ms, ms], y?, color? }], choreography?: [cue ...],
//   transition?: "cut" | "fade" | "dissolve" | { kind, duration (ms) } (into this shot), effect?: "fade" (on the
//   last shot: fade out, as scenes.ts uses it), key?: ms (the reduced-motion keyframe), inserts?, flashes? }
// Caption styles (2026-12-29, Omnividence: two voices told apart by look and place alone): a caption may name a
//   `style` from the sequence's `captionStyles: { name: { ... } }`, and either may set color, shadow, x, y, band, maxWidth
//   (pixels), size (a whole-number glyph scale), track (pixels between letters), lead (pixels between lines), reveal (ms
//   over which the letters come in, in order) and rise (pixels the words rise from as they come in).
// Inserts (an intercut): `inserts: [{ scene, at: [ms, ms], camera?, sceneAt? (ms) }]` show another painting in place of
//   the shot's for a moment, without its captions; never under reduced motion.
// Flashes: `flashes: [{ at: ms, duration: ms, peak: 0..1 }]` brighten the frame toward the palette's lightest colour and
//   fade at once; never under reduced motion. A sequence holds at most FLASH_LIMITS.count, each at most
//   FLASH_LIMITS.ms long and below FLASH_LIMITS.peak, and never more than FLASH_LIMITS.perSecond in any second: one
//   that asks for more does not compile.
// A choreography cue (the scenes.ts shape): { actor, cue, to: [x%, y%?], from?: [x%, y%?], at?: [ms, ms], face?,
//   pose?, speed? (px/s) }. Coordinates are percentages of the shot's scene, as in scenes.ts (`units: "px"` on the
//   sequence for pixels); a missing y stands the actor on its slot's ground line.
export const CUES = {
  "enter-left": { from: "offLeft", move: "walk", end: "idle" },
  "enter-right": { from: "offRight", move: "walk", end: "idle" },
  "exit-left": { to: "offLeft", move: "walk" },
  "exit-right": { to: "offRight", move: "walk" },
  approach: { from: "offRight", move: "walk", end: "idle" },
  walk: { move: "walk", end: "idle" },
  "step-out": { move: "walk", end: "idle" },
  kneel: { move: "walk", end: "kneel" },
  hold: { end: "idle" },
  raise: { end: "raise" },
  answer: { end: "idle" },
  vanish: { end: "hidden", at: .45 },
};
const CAMERA_PRESETS = {
  still: () => null,
  pan: (S, vw, vh) => (S.h - vh > S.w - vw ? { from: [(S.w - vw) >> 1, S.h - vh], to: [(S.w - vw) >> 1, 0] } : { from: [0, (S.h - vh) >> 1], to: [S.w - vw, (S.h - vh) >> 1] }),
  // "push" settles slowly toward the middle of a scene painted larger than the viewport (no zoom: a nearest-neighbour
  // zoom breaks the pixels; an explicit camera can still give from/to a zoom).
  push: (S, vw, vh) => ({ from: [0, S.h - vh], to: [(S.w - vw) >> 1, (S.h - vh) >> 1], ease: "out" }),
  shake: (S, vw, vh) => ({ from: [(S.w - vw) >> 1, (S.h - vh) >> 1], to: [(S.w - vw) >> 1, (S.h - vh) >> 1], shake: 1 }),
};
const TRANSITION_MS = { cut: 0, fade: 1000, dissolve: 900 };
// Photosensitivity: the most a sequence may flash (see the sequence notes above).
export const FLASH_LIMITS = Object.freeze({ count: 3, perSecond: 2, ms: 250, peak: .85 });
const MAX_INSERTS = 4;
// The shared look-up tables a shot paints through: darkening (fades) and brightening (flashes).
function shotLuts(S) {
  if (S.fadeLuts) return;
  let lightest = 0, ll = -1; S.rgb.forEach(([r, g, b], i) => { const l = r * .3 + g * .59 + b * .11; if (l > ll) { ll = l; lightest = i; } });
  S.fadeLuts = [.3, .55, .8].map((a) => tintLut(S, S.darkest, a)).concat([new Uint8Array(256).fill(S.darkest)]);
  S.flashLuts = [.3, .55, .8].map((a) => tintLut(S, lightest, a));
}
const END_KINDS = ["fade", "lids", "iris"];
const SEQS = new WeakMap();
function compileSequence(seq) {
  let Q = SEQS.get(seq); if (Q) return Q;
  const vw = seq.w | 0, vh = seq.h | 0;
  if (!(vw > 0 && vh > 0)) throw new Error("pixel sequence: bad viewport");
  if (!seq.shots || !seq.shots.length || seq.shots.length > MAX_SHOTS) throw new Error(`pixel sequence: 1..${MAX_SHOTS} shots`);
  let start = 0;
  const shots = seq.shots.map((sh, i) => {
    const scene = typeof sh.scene === "string" ? seq.scenes?.[sh.scene] : sh.scene; if (!scene) throw new Error(`pixel sequence: shot ${i} has no scene`);
    const S = compile(scene); if (S.w < vw || S.h < vh) throw new Error(`pixel sequence: shot ${i}'s scene is smaller than the viewport`);
    shotLuts(S);
    const tr = typeof sh.transition === "string" ? { kind: sh.transition } : sh.transition || { kind: i === 0 ? "cut" : "cut" };
    if (!(tr.kind in TRANSITION_MS)) throw new Error(`pixel sequence: unknown transition "${tr.kind}"`);
    const dur = sh.duration / 1000; if (!(dur > 0)) throw new Error(`pixel sequence: shot ${i} needs a duration`);
    const camSpec = typeof sh.camera === "string" ? (CAMERA_PRESETS[sh.camera] || CAMERA_PRESETS.still)(S, vw, vh) : sh.camera || null;
    const cap = { ...(seq.caption || {}) };
    const captions = (sh.captions || (sh.caption ? [{ text: sh.caption, at: [250, sh.duration - 250] }] : [])).map((c0) => {
      const c = { ...(c0.style ? seq.captionStyles?.[c0.style] : null), ...c0 };
      if (c0.style && !seq.captionStyles?.[c0.style]) throw new Error(`pixel sequence: no caption style "${c0.style}"`);
      const size = Math.max(1, Math.min(3, c.size | 0 || 1)), track = Math.max(0, c.track | 0), lead = Math.max(0, c.lead | 0);
      const lines = wrapText(c.text, c.maxWidth ?? cap.maxWidth ?? vw - 12, track, size), lh = LINE_H * size + lead, y = c.y ?? cap.y ?? vh - 10 - lines.length * lh;
      return { text: c.text, lines, at: [(c.at?.[0] ?? 0) / 1000, (c.at?.[1] ?? sh.duration) / 1000], y, x: c.x ?? vw / 2, size, track, lead, lh,
        letters: lines.reduce((q, l) => q + [...l].length, 0), reveal: (c.reveal ?? cap.reveal ?? 0) / 1000, rise: c.rise ?? cap.rise ?? 0,
        color: S.col(c.color || cap.color), shadow: S.col(c.shadow || cap.shadow || S.scene.palette && Object.keys(S.scene.palette)[S.darkest]), band: c.band ?? cap.band ?? .55 };
    });
    const inserts = (sh.inserts || []).slice(0, MAX_INSERTS).map((q, k) => {
      const isc = typeof q.scene === "string" ? seq.scenes?.[q.scene] : q.scene; if (!isc) throw new Error(`pixel sequence: shot ${i} insert ${k} has no scene`);
      const IS = compile(isc); if (IS.w < vw || IS.h < vh) throw new Error(`pixel sequence: shot ${i} insert ${k}'s scene is smaller than the viewport`); shotLuts(IS);
      const a = (q.at?.[0] ?? 0) / 1000, b = (q.at?.[1] ?? sh.duration) / 1000;
      return { S: IS, scene: isc, a, b, dur: b - a, cam: typeof q.camera === "string" ? (CAMERA_PRESETS[q.camera] || CAMERA_PRESETS.still)(IS, vw, vh) : q.camera || null, sceneAt: (q.sceneAt || 0) / 1000, paths: null };
    });
    const flashes = (sh.flashes || []).map((f) => ({ at: (f.at || 0) / 1000, d: (f.duration ?? 110) / 1000, peak: f.peak ?? .8 }));
    const shot = { i, sh, scene, S, start, dur, trans: { kind: tr.kind, d: (tr.duration ?? TRANSITION_MS[tr.kind]) / 1000 }, cam: camSpec, captions, inserts, flashes, painted: S, key: (sh.key ?? sh.duration * .6) / 1000, view: new Uint8Array(vw * vh), paths: null, sceneAt: (sh.sceneAt || 0) / 1000 };
    shot.paths = choreograph(seq, shot);
    start += dur; return shot;
  });
  const onsets = shots.flatMap((s) => s.flashes.map((f) => { if (!(f.d > 0 && f.d * 1000 <= FLASH_LIMITS.ms && f.peak > 0 && f.peak < FLASH_LIMITS.peak)) throw new Error("pixel sequence: a flash must be brief and below full brightness"); return s.start + f.at; })).sort((a, b) => a - b);
  if (onsets.length > FLASH_LIMITS.count) throw new Error(`pixel sequence: at most ${FLASH_LIMITS.count} flashes`);
  for (let k = FLASH_LIMITS.perSecond; k < onsets.length; k++) if (onsets[k] - onsets[k - FLASH_LIMITS.perSecond] <= 1) throw new Error(`pixel sequence: at most ${FLASH_LIMITS.perSecond} flashes in a second`);
  const last = shots[shots.length - 1], endSpec = seq.end ?? (last.sh.effect === "fade" ? "fade" : null);
  const endKind = endSpec ? (typeof endSpec === "string" ? endSpec : endSpec.kind || "fade") : null;
  if (endKind && !END_KINDS.includes(endKind)) throw new Error(`pixel sequence: unknown end "${endKind}"`);
  const es = typeof endSpec === "string" ? {} : endSpec || {};
  const end = endSpec ? { kind: endKind, d: (es.duration ?? 1200) / 1000, hold: Math.max(0, es.hold ?? 0) / 1000, on: es.on || null, at: es.at || null, reducedFade: es.reduced === "fade" } : null;
  if (end && end.d + end.hold > last.dur + 1e-9) throw new Error("pixel sequence: the end must fit in the last shot");
  if (end && end.on) { const C = last.S.layers[(last.S.ids.get(end.on) || 0) - 1]; if (!C || C.kind !== "actor") throw new Error(`pixel sequence: the end closes on no actor "${end.on}"`); end.actor = C; }
  Q = { seq, vw, vh, shots, total: start, end, onsets, ops: 0 }; SEQS.set(seq, Q); return Q;
}
// Choreography cues -> actor paths for one shot (the actor slots live in the shot's scene).
function choreograph(seq, shot) {
  const S = shot.S, cues = shot.sh.choreography || []; if (!cues.length) return null;
  const px = seq.units === "px", snap = seq.snap === "ground", paths = {};
  for (const c of cues.slice(0, MAX_ACTORS)) {
    const C = S.layers[(S.ids.get(c.actor) || 0) - 1]; if (!C || C.kind !== "actor") throw new Error(`pixel sequence: shot ${shot.i} has no actor slot "${c.actor}"`);
    const cue = CUES[c.cue] || CUES.hold, [fw, , ax] = C.size;
    const place = (q, fallback) => {
      if (q === "offLeft") return [-(fw - ax) - 2, null]; if (q === "offRight") return [S.w + ax + 2, null];
      if (!q) return fallback;
      return [px ? q[0] : q[0] / 100 * S.w, q[1] == null || (snap && C.ground) ? null : px ? q[1] : q[1] / 100 * S.h];
    };
    let to = place(cue.to || c.to, null), from = place(cue.from || c.from, to);
    if (!to) to = from; if (!from) from = to; if (!to) throw new Error(`pixel sequence: cue for "${c.actor}" needs a place`);
    const ground = (p) => [Math.round(p[0]), Math.round(p[1] ?? (C.ground ? lineAt(C.ground, p[0]) : S.h - 1))];
    from = ground(from); to = ground(to);
    const t0 = c.at?.[0] != null ? c.at[0] / 1000 : (cue.at ?? 0) * shot.dur, dist = Math.hypot(to[0] - from[0], to[1] - from[1]), moves = !!cue.move && dist > 0;
    const t1 = moves ? (c.at?.[1] != null ? c.at[1] / 1000 : t0 + dist / (c.speed ?? C.speed)) : t0;
    const before = c.before || "idle", end = c.pose || cue.end || "idle", face = c.face;
    const path = [{ t: 0, x: from[0], y: from[1], pose: before, face: moves ? undefined : face }];
    if (moves) path.push({ t: t0, x: from[0], y: from[1], pose: cue.move }, { t: t1, x: to[0], y: to[1], pose: end, face });
    else if (end !== before) path.push({ t: t0, x: from[0], y: from[1], pose: end, face });
    paths[c.actor] = path;
  }
  return paths;
}
const easeOf = (e, k) => (e === "linear" ? k : e === "out" ? 1 - (1 - k) * (1 - k) : e === "in" ? k * k : k * k * (3 - 2 * k));
// The camera window at shot time t: [left, top, cropW, cropH] in scene pixels (whole numbers).
function cameraAt(Q, shot, t) {
  const S = shot.S, { vw, vh } = Q, cam = shot.cam;
  if (!cam) return [(S.w - vw) >> 1, (S.h - vh) >> 1, vw, vh];
  const a = cam.at ? cam.at[0] / 1000 : 0, b = cam.at ? cam.at[1] / 1000 : shot.dur, k = easeOf(cam.ease, clamp((t - a) / (b - a || 1)));
  const f = cam.from, g = cam.to || f, z = (f[2] ?? 1) + ((g[2] ?? 1) - (f[2] ?? 1)) * k;
  const cw = Math.max(1, Math.round(vw / z)), ch = Math.max(1, Math.round(vh / z));
  let cx = f[0] + vw / 2 + (g[0] - f[0]) * k, cy = f[1] + vh / 2 + (g[1] - f[1]) * k;
  if (cam.shake && (!cam.shakeAt || (t * 1000 >= cam.shakeAt[0] && t * 1000 < cam.shakeAt[1]))) { const q = Math.floor(t * 12); cx += Math.round((hash3(q, 1, 77) - .5) * 2 * cam.shake * 2) / 2; cy += Math.round((hash3(q, 2, 77) - .5) * 2 * cam.shake); }
  return [clamp(Math.round(cx - cw / 2), 0, S.w - cw), clamp(Math.round(cy - ch / 2), 0, S.h - ch), cw, ch];
}
// Paint one shot at shot time t into its view buffer (camera crop, captions, darkening 0..1). Returns the shot.
// An insert showing at shot time t takes the shot's place (its own painting, clock and camera, none of the captions).
// The shot remembers which painting its view was painted from (`painted`), whose palette the view's indices are in.
function shotView(Q, shot, t, dark, reduced) {
  let src = shot, ts = t;
  if (!reduced) for (const I of shot.inserts) if (t >= I.a && t < I.b) { src = I; ts = t - I.a; break; }
  const S = src.S, { vw, vh } = Q, V = shot.view;
  const st = ts + src.sceneAt, clk = { u: loopPhase(st, S.period), ta: st, tau: st, paths: src.paths };
  paint(S, clk, reduced);
  let ops = S.ops;
  const [cl, ct, cw, ch] = cameraAt(Q, src, ts), F = S.frame;
  if (cw === vw && ch === vh) for (let y = 0; y < vh; y++) V.set(F.subarray((ct + y) * S.w + cl, (ct + y) * S.w + cl + vw), y * vw);
  else for (let y = 0; y < vh; y++) { const sy = ct + Math.floor(y * ch / vh); for (let x = 0; x < vw; x++) V[y * vw + x] = F[sy * S.w + cl + Math.floor(x * cw / vw)]; }
  ops += vw * vh;
  const L = S.fadeLuts;
  if (src === shot) for (const c of shot.captions) {
    const vis = reduced ? 1 : Math.min(1, (t - c.at[0]) / .5, (c.at[1] - t) / .5); if (vis <= 0) continue;
    const into = reduced ? 1 : clamp((t - c.at[0]) / (c.reveal || 1.2)), count = reduced || !c.reveal ? Infinity : Math.floor(c.letters * into);
    const y = c.y + (c.rise && !reduced ? Math.round(c.rise * (1 - smooth01(0, 1, into))) : 0);
    if (c.band > 0) { const y0 = Math.max(0, y - 3), y1 = Math.min(vh, y + c.lines.length * c.lh + 1);
      for (let yy = y0; yy < y1; yy++) { const edge = yy === y0 || yy === y1 - 1 ? .5 : 1; for (let x = 0; x < vw; x++) { if (BAYER8[(yy & 7) * 8 + (x & 7)] > vis * edge) continue; const p = yy * vw + x; V[p] = L[c.band > .7 ? 2 : 1][V[p]]; } }
      ops += (y1 - y0) * vw; }
    ops += drawText(V, vw, vh, c.lines, c.x, y, c.color, c.shadow, vis, c.size, c.track, c.lead, count);
  }
  if (!reduced) for (const f of shot.flashes) {
    const d = t - f.at; if (d < 0 || d >= f.d) continue;
    const I = f.peak * (1 - d / f.d), FL = S.flashLuts;
    for (let y = 0; y < vh; y++) for (let x = 0; x < vw; x++) { const p = y * vw + x, lv = level(I, 3, BAYER8[(y & 7) * 8 + (x & 7)], 1); if (lv > 0) V[p] = FL[Math.min(lv, 3) - 1][V[p]]; }
    ops += vw * vh;
  }
  if (dark > 0) {
    for (let y = 0; y < vh; y++) for (let x = 0; x < vw; x++) { const p = y * vw + x, lv = level(dark, 4, BAYER8[(y & 7) * 8 + (x & 7)], 1); if (lv > 0) V[p] = L[Math.min(lv, 4) - 1][V[p]]; }
    ops += vw * vh;
  }
  shot.painted = S; Q.ops += ops; return shot;
}
// Which shots show at time t, with what darkening and dissolve: [{ shot, t, dark }, second?, mix]
function arrange(Q, t) {
  const { shots, total, end } = Q;
  let i = 0; while (i < shots.length - 1 && t >= shots[i + 1].start) i++;
  const A = shots[i], la = t - A.start;
  let dark = 0, B = null, lb = 0, mix = 0;
  const into = A.trans;
  if (into.kind === "fade" && into.d > 0) { const half = i === 0 ? into.d : into.d / 2; if (la < half) dark = Math.max(dark, 1 - la / half); }
  if (into.kind === "dissolve" && i > 0 && la < into.d / 2) { const P = shots[i - 1]; B = A; lb = la; mix = .5 + la / into.d; return { a: P, ta: t - P.start, darkA: 0, b: B, tb: lb, darkB: endDark(Q, t), mix }; }
  const N = shots[i + 1];
  if (N && N.trans.d > 0) {
    const left = N.start - t;
    if (N.trans.kind === "fade" && left < N.trans.d / 2) dark = Math.max(dark, 1 - left / (N.trans.d / 2));
    if (N.trans.kind === "dissolve" && left < N.trans.d / 2) return { a: A, ta: la, darkA: dark, b: N, tb: t - N.start, darkB: 0, mix: .5 - left / N.trans.d };
  }
  dark = Math.max(dark, endDark(Q, t));
  return { a: A, ta: la, darkA: dark, b: null, tb: 0, darkB: 0, mix: 0 };
}
// How far the end has closed at t (0..1): it closes over `duration` and then holds shut for `hold` before the sequence ends.
const endK = (Q, t) => (Q.end ? clamp(1 - (Q.total - Q.end.hold - t) / Q.end.d) : 0);
const endDark = (Q, t) => (Q.end && Q.end.kind === "fade" ? endK(Q, t) : 0);
// Eyes closing: dark lids from the top and bottom meet in the middle, curved like a lid, over the end's duration.
function closeLids(Q, t, out, P) {
  const k = Q.end && Q.end.kind === "lids" ? smooth01(0, 1, endK(Q, t)) : 0; if (k <= 0) return;
  const { vw, vh } = Q, half = vh / 2;
  for (let x = 0; x < vw; x++) {
    const e = (2 * x / vw - 1), bow = (1 - e * e) * vh * .08 * (1 - k), lid = k * (half + vh * .1) - bow;
    for (let y = 0; y < vh; y++) { const d = Math.min(y, vh - 1 - y) - lid; if (d < 0 || (d < 2 && BAYER[(y & 3) * 4 + (x & 3)] > d / 2)) out[y * vw + x] = P; }
  }
  Q.ops += vw * vh;
}
// An iris closing (2026-12-29, Omnividence; the Viewport's close): a circle of picture shrinking to a point, with a dithered
// soft edge, onto `end.on` (an actor of the last shot: the light it holds, or its middle) or `end.at` ([x, y] in the frame),
// so whatever is there is the last thing seen; then black.
function closeIris(Q, shot, ta, t, out, P) {
  const E = Q.end, k = E && E.kind === "iris" ? smooth01(0, 1, endK(Q, t)) : 0; if (k <= 0) return;
  const { vw, vh } = Q; let cx = vw / 2, cy = vh / 2;
  if (E.at) { cx = E.at[0]; cy = E.at[1]; }
  if (E.actor && shot === Q.shots[Q.shots.length - 1]) {
    const st = ta + shot.sceneAt, a = E.actor.state({ u: loopPhase(st, shot.S.period), ta: st, tau: st, paths: shot.paths });
    if (a) { const [cl, ct, cw, ch] = cameraAt(Q, shot, ta), hx = a.hold ? a.x + a.face * a.hold[0] : a.x, hy = a.hold ? a.y + a.hold[1] : a.y - (E.actor.size[1] >> 1);
      cx = (hx + .5 - cl) * vw / cw; cy = (hy + .5 - ct) * vh / ch; }
  }
  const far = Math.max(Math.hypot(cx, cy), Math.hypot(vw - cx, cy), Math.hypot(cx, vh - cy), Math.hypot(vw - cx, vh - cy)) + 10, r = far * (1 - k), soft = 10;
  for (let y = 0; y < vh; y++) for (let x = 0; x < vw; x++) { const d = Math.hypot(x + .5 - cx, y + .5 - cy) - r; if (d > -soft && (d >= 0 || BAYER[(y & 3) * 4 + (x & 3)] < (d + soft) / soft)) out[y * vw + x] = P; }
  Q.ops += vw * vh;
}
// Paint a sequence at time t (seconds from its start) into `target` ({ width, height, data } at the viewport size).
// Past the end it holds black (with an end fade) or the last frame. Options: reducedMotion (each shot's keyframe,
// all its captions, cuts only). Returns the target.
export function renderSequence(seq, t, target, opts = {}) {
  const Q = compileSequence(seq), { vw, vh } = Q;
  if (!target || target.width !== vw || target.height !== vh) throw new Error(`pixel sequence: target must be ${vw}x${vh}`);
  const out = outView(target, vw * vh).out; Q.ops = 0;
  if (opts.reducedMotion) {
    // Each shot's still; an end with `reduced: "fade"` closes as a plain slow fade, whatever its kind, and stays black.
    const rf = !!(Q.end && Q.end.reducedFade);
    if (rf && t >= Q.total) { const S = Q.shots[Q.shots.length - 1].S; out.fill(S.P[S.darkest]); return target; }
    const shot = Q.shots[sequenceShotAt(seq, t)]; shotView(Q, shot, shot.key, rf ? endK(Q, t) : 0, true);
    const V = shot.view, P = shot.painted.P; for (let p = 0; p < vw * vh; p++) out[p] = P[V[p]]; Q.ops += vw * vh;
    return target;
  }
  const tt = Math.min(Math.max(0, t), Q.total - 1e-6), arr = arrange(Q, tt);
  if (t >= Q.total && Q.end) { const S = Q.shots[Q.shots.length - 1].S; out.fill(S.P[S.darkest]); return target; }
  shotView(Q, arr.a, arr.ta, arr.darkA, false);
  const VA = arr.a.view, PA = arr.a.painted.P;
  if (!arr.b) { for (let p = 0; p < vw * vh; p++) out[p] = PA[VA[p]]; }
  else {
    shotView(Q, arr.b, arr.tb, arr.darkB, false);
    const VB = arr.b.view, PB = arr.b.painted.P, k = arr.mix;
    for (let y = 0; y < vh; y++) for (let x = 0; x < vw; x++) { const p = y * vw + x; out[p] = BAYER8[(y & 7) * 8 + (x & 7)] < k ? PB[VB[p]] : PA[VA[p]]; }
  }
  Q.ops += vw * vh;
  closeLids(Q, tt, out, PA[arr.a.painted.darkest]);
  closeIris(Q, arr.a, arr.ta, tt, out, PA[arr.a.painted.darkest]);
  return target;
}
// The shot index showing at time t.
export function sequenceShotAt(seq, t) { const Q = compileSequence(seq); let i = 0; while (i < Q.shots.length - 1 && t >= Q.shots[i + 1].start) i++; return i; }
// Facts for tests and tuning: viewport, total seconds, shot starts, durations and keyframes, the actor paths cues made,
// and the pixel work of the last frame.
export function sequenceStats(seq) {
  const Q = compileSequence(seq);
  return { w: Q.vw, h: Q.vh, total: Q.total, lastOps: Q.ops, flashes: Q.onsets.slice(), end: Q.end ? { kind: Q.end.kind, start: Q.total - Q.end.hold - Q.end.d, shut: Q.total - Q.end.hold } : null,
    shots: Q.shots.map((s) => ({ start: s.start, duration: s.dur, key: s.key, transition: s.trans.kind, transitionSeconds: s.trans.d, paths: s.paths, camera: !!s.cam, captions: s.captions.length,
      inserts: s.inserts.map((I) => [s.start + I.a, s.start + I.b]), flashes: s.flashes.map((f) => [s.start + f.at, f.d, f.peak]) })) };
}
export function clearSequenceCache(seq) { const Q = SEQS.get(seq); if (Q) for (const s of Q.shots) { clearSceneCache(s.scene); for (const I of s.inserts) clearSceneCache(I.scene); } SEQS.delete(seq); }
// The words a sequence puts on screen, shot by shot (for tests and the screen reader): [{ shot, text, at, style }].
export function sequenceCaptions(seq) { const Q = compileSequence(seq); return Q.shots.flatMap((s) => s.captions.map((c, k) => ({ shot: s.i, text: c.text, at: [s.start + c.at[0], s.start + c.at[1]], style: s.sh.captions?.[k]?.style ?? null }))); }

// Under reduced motion a sequence is redrawn once a shot, and through an end's reduced fade a few times a second (-1 outside it).
export function endStep(seq, t) { const Q = compileSequence(seq); if (!Q.end || !Q.end.reducedFade) return -1; const a = Q.total - Q.end.hold - Q.end.d; return t >= a && t < Q.total ? Math.floor((t - a) * 6) : -1; }

// ------------------------------------------------------------------ player
// Play a scene or a sequence on a canvas: paints at native size into an offscreen buffer and scales it up by a whole
// number with no smoothing, centred, letterboxed in the darkest palette colour. Options: scale (fixed integer; sizes the
// canvas), fps (animation steps per second, default 15, like a hand-made GIF), reducedMotion (default: the OS setting),
// startAt (seconds), onEnd (a sequence finished), manual (no timer: the caller paints with renderAt), raf (a frame
// scheduler in place of requestAnimationFrame). A scene loops; a sequence plays once (under reduced motion it steps
// through its keyframes on the same timing). Returns { stop, renderAt(t), seek(t), get time }.
export function createScenePlayer(canvas, sceneOrSeq, opts = {}) {
  const isSeq = !!sceneOrSeq.shots, g = canvas.getContext("2d");
  const W0 = isSeq ? compileSequence(sceneOrSeq).vw : compile(sceneOrSeq).w, H0 = isSeq ? compileSequence(sceneOrSeq).vh : compile(sceneOrSeq).h;
  const reduced = opts.reducedMotion ?? (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches);
  if (opts.scale) { canvas.width = W0 * opts.scale; canvas.height = H0 * opts.scale; }
  const img = g.createImageData(W0, H0), off = makeCanvas(W0, H0), og = off.getContext("2d"), fps = opts.fps || 15;
  const S0 = isSeq ? compileSequence(sceneOrSeq).shots[0].S : compile(sceneOrSeq), bg = S0.scene.palette[Object.keys(S0.scene.palette)[S0.darkest]];
  const total = isSeq ? compileSequence(sceneOrSeq).total : Infinity;
  let raf = 0, t0 = null, last = -1, now = opts.startAt || 0, stopped = false, lastShot = -1;
  const raff = opts.raf || (typeof requestAnimationFrame === "function" ? requestAnimationFrame : (f) => setTimeout(() => f(Date.now()), 1000 / fps));
  const caf = opts.raf ? () => {} : typeof cancelAnimationFrame === "function" ? cancelAnimationFrame : clearTimeout;
  let startAt = opts.startAt || 0;
  // The frame callback, one per run of the clock (made at start and at each resume, never a frame): a frame asked before a pause that
  // the host could not cancel finds itself stale and does nothing, so a resume never runs two clocks.
  let tickFn = null; const arm = () => { const mine = (ms) => { if (tickFn === mine) tick(ms); }; tickFn = mine; return mine; };
  function renderAt(t) {
    now = t;
    if (isSeq) renderSequence(sceneOrSeq, t, img, { reducedMotion: reduced }); else renderScene(sceneOrSeq, t, img, { reducedMotion: reduced });
    og.putImageData(img, 0, 0);
    const W = canvas.width, H = canvas.height, s = opts.scale || Math.max(1, Math.floor(Math.min(W / W0, H / H0))), dw = W0 * s, dh = H0 * s;
    g.imageSmoothingEnabled = false;
    if (dw !== W || dh !== H) { g.fillStyle = bg; g.fillRect(0, 0, W, H); }
    g.drawImage(off, Math.floor((W - dw) / 2), Math.floor((H - dh) / 2), dw, dh);
  }
  function tick(ms) {
    if (stopped) return; if (t0 === null) t0 = ms - startAt * 1000;
    const tt = (ms - t0) / 1000, step = Math.floor(tt * fps);
    if (isSeq && tt >= total) { renderAt(total); stopped = true; if (opts.onEnd) opts.onEnd(); return; }
    if (isSeq && reduced) { const i = sequenceShotAt(sceneOrSeq, tt), e = endStep(sceneOrSeq, tt), key = e < 0 ? i : `e${e}`; if (key !== lastShot) { lastShot = key; renderAt(tt); } }
    else if (step !== last) { last = step; renderAt(step / fps); }
    raf = raff(tickFn);
  }
  if (opts.manual) stopped = true;
  else if (reduced && !isSeq) renderAt(0); else raf = raff(arm());
  // pause()/resume(): held in place (the app sent to the background mid-scene, capture-scene-run.ts holdSceneOnHide): its clock stops on
  // the frame on screen, and resumes from that frame (nothing redrawn until the next step).
  let held = false;
  return { stop() { stopped = true; held = false; caf(raf); }, renderAt, seek(t) { startAt = Math.max(0, t); t0 = null; last = -1; lastShot = -1; }, get time() { return now; },
    pause() { if (stopped || opts.manual) return; stopped = true; held = true; caf(raf); tickFn = null; },
    resume() { if (!held) return; held = false; stopped = false; startAt = now; t0 = null; raf = raff(arm()); },
    get paused() { return held; } };
}
