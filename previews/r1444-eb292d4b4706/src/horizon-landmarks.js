// Horizon landmarks (traversal rework, round 5b; Tim, 2026-12-24: "tall features may show on the horizon", within the phone's budget).
// Close View draws the section it stands in; past its fog the sky begins. From there the tall things of the sections round it are seen
// as silhouettes on the horizon: a karst tower's summit, a range's crest, a great tree's crown, a great canyon's rim.
// - Found by closed-form lookups only (nothing is generated): the karst lattice (landscape.ts karstCell), the range's ridge field
//   (rangesAt), the great-tree roll (wonders.ts wonderAt) and the canyon's course (greatCanyonAt), each read at the version the
//   neighbour was (or will be) laid at: an explored section's pinned `landscapeVersion` (Atlas), else the current one.
// - Built once a section (horizonLandmarks: a small cache keyed by seed and section, `cache` entries at most), the `cap` tallest kept.
// - Each frame only the bearings change: horizonUniforms writes them into two preallocated arrays (nothing allocated), and only when
//   the Wayfarer's tile changes. The sky shader (close-view-gl.ts outdoorSky) draws them on the detailed tiers only; nothing moves, so
//   reduced motion changes nothing.
// Presentation only: no save field, no generation change. Pure but for the cache.
import { sectionRegion, karstCell, rangesAt, rangeFlow, greatCanyonAt, greatCanyonCourse, GREAT_CANYONS, LANDSCAPE_VERSION, KARST_V33 } from "./landscape.js?v=r1444-eb292d4b4706";
import { wonderAt } from "./wonders.js?v=r1444-eb292d4b4706";

export const HORIZON = Object.freeze({
  version: 1, radius: 2, cap: 6, cache: 24,
  level: 1.2, canopyLevel: .9, // Close View's units a level (close-view-outdoor.ts OUTDOOR.terrain.level, canopyLevel)
  eye: 2.2, // the eye's height over her footing
  maxZ: .38, minZ: .012, // a silhouette's top as a sine of its elevation, clamped; lower than minZ is not drawn
  haze: Object.freeze({ near: 20, far: 110, most: .5 }), // the sky's horizon mixed in with distance (tiles)
  alpha: .9,
  kinds: Object.freeze({
    tower: Object.freeze({ id: 1, rgb: Object.freeze([.34, .44, .36]), width: 2.3, minTop: 14 }), // a karst tower (KARST_V33's summit levels)
    crest: Object.freeze({ id: 2, rgb: Object.freeze([.46, .5, .62]), width: 7, grid: 4, minLevel: 4 }), // a range's crest (rangesAt)
    crown: Object.freeze({ id: 3, rgb: Object.freeze([.18, .32, .17]), width: 5, levels: 44 }), // a great tree (its crown about this many canopy levels up)
    rim: Object.freeze({ id: 4, rgb: Object.freeze([.78, .64, .5]), width: 6, grid: 8 }), // a great canyon's rim (GREAT_CANYONS.rim; its region's course: greatCanyonCourse)
  }),
});
const cache = new Map();
const verOf = (atlas, x, y) => { const r = atlas?.[`${x},${y}`]; return r ? Number(r.landscapeVersion) || 0 : LANDSCAPE_VERSION; };
// The landmarks round section (rx, ry): [{ x, y (world tiles), z (Close View units over level 0), w (half width, tiles), kind, rgb }],
// the `cap` tallest. `atlas`: the save's Atlas (explored sections' pins). Cached per seed and section.
export function horizonLandmarks(seed, rx, ry, atlas = null) {
  const key = `${seed}:${rx}:${ry}:${atlas ? Object.keys(atlas).length : 0}`; let out = cache.get(key); if (out) return out;
  const H = HORIZON, K = H.kinds, all = [];
  for (let dy = -H.radius; dy <= H.radius; dy++) for (let dx = -H.radius; dx <= H.radius; dx++) { if (!dx && !dy) continue; const sx = rx + dx, sy = ry + dy, v = verOf(atlas, sx, sy); if (v < 5) continue;
    const type = sectionRegion(seed, sx, sy, v).type;
    if (type === "karst" && v >= 33) { const CS = KARST_V33.tower.cell, n = 32 / CS; let best = null;
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = karstCell(seed, sx * n + i, sy * n + j, v); if (c.kind === "tower" && c.top >= K.tower.minTop && (!best || c.top > best.top)) best = c; }
      if (best) all.push({ x: best.x + best.w / 2, y: best.y + best.d / 2, z: best.top * H.level, w: K.tower.width, kind: K.tower.id, rgb: K.tower.rgb }); }
    else if (type === "ranges" && v >= 30) { const id = sectionRegion(seed, sx, sy, v).id, f = rangeFlow(seed, id), G = K.crest.grid; let best = null;
      for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const gx = sx * 32 + (i + .5) * 32 / G, gy = sy * 32 + (j + .5) * 32 / G, a = rangesAt(seed, f, Math.floor(gx), Math.floor(gy)); if (a.level >= K.crest.minLevel && (!best || a.level > best.level)) best = { x: gx, y: gy, level: a.level }; }
      if (best) all.push({ x: best.x, y: best.y, z: best.level * H.level, w: K.crest.width, kind: K.crest.id, rgb: K.crest.rgb }); }
    else if (v >= GREAT_CANYONS.version && (type === "strata" || GREAT_CANYONS.regions[type]) && greatCanyonCourse(seed, type, sectionRegion(seed, sx, sy, v).id)) { const f = greatCanyonCourse(seed, type, sectionRegion(seed, sx, sy, v).id), G = K.rim.grid; let n = 0, mx = 0, my = 0; // the Painted Hills' canyons, and the Pillar Lands' and the dune country's
      for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const gx = sx * 32 + (i + .5) * 32 / G, gy = sy * 32 + (j + .5) * 32 / G; if (greatCanyonAt(seed, f, Math.floor(gx), Math.floor(gy)).zone === 2) { n++; mx += gx; my += gy; } }
      if (n) all.push({ x: mx / n, y: my / n, z: GREAT_CANYONS.rim * H.level, w: K.rim.width, kind: K.rim.id, rgb: K.rim.rgb }); }
    if (v >= 14 && wonderAt(seed, sx, sy, "tree")) all.push({ x: sx * 32 + 16, y: sy * 32 + 16, z: K.crown.levels * H.canopyLevel, w: K.crown.width, kind: K.crown.id, rgb: K.crown.rgb }); }
  all.sort((a, b) => b.z - a.z || a.x - b.x || a.y - b.y); out = Object.freeze(all.slice(0, H.cap).map((q) => Object.freeze(q)));
  if (cache.size >= H.cache) cache.clear(); cache.set(key, out); return out;
}
// The frame's uniforms for the landmarks seen from world tile (px, py) with her footing at `footZ` (Close View units): lm[4k..] the
// bearing (radians, atan2 of y and x), the half width (radians), the top (a sine of its elevation; 0 off) and the kind; lmC the colour
// hazed by distance and the opacity. `horizon`: the sky's horizon colour (0-1). Writes into lm and lmC (Float32Array(4 × cap)); no allocation.
export function horizonUniforms(list, px, py, footZ, horizon, lm, lmC) {
  const H = HORIZON, Z = H.haze; lm.fill(0); lmC.fill(0); if (!list) return 0; let n = 0;
  for (const q of list) { if (n >= H.cap) break; const dx = q.x - px, dy = q.y - py, dist = Math.hypot(dx, dy); if (dist < 1) continue;
    const rise = q.z - (footZ + H.eye), z = Math.min(H.maxZ, Math.sin(Math.atan2(rise, dist))); if (!(z >= H.minZ)) continue;
    const o = n * 4, k = Math.min(1, Math.max(0, (dist - Z.near) / (Z.far - Z.near))) * Z.most;
    lm[o] = Math.atan2(dy, dx); lm[o + 1] = Math.atan2(q.w, dist); lm[o + 2] = z; lm[o + 3] = q.kind;
    lmC[o] = q.rgb[0] * (1 - k) + horizon[0] * k; lmC[o + 1] = q.rgb[1] * (1 - k) + horizon[1] * k; lmC[o + 2] = q.rgb[2] * (1 - k) + horizon[2] * k; lmC[o + 3] = H.alpha; n++; }
  return n;
}
