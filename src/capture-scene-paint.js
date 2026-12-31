// The capture scenes' painter (Tim, 2026-12-31; docs/art-bible.md). Creatures and the near world are PAINTED, not
// drawn as flat polygons: a creature is a soft 2.5D height field built from primitives (tapered capsules along its
// bones, ellipsoids for its masses, membranes between its fingers), lit per pixel with a key light (wrapped Lambert),
// a cool fill from above, a rim light from behind, cavity shadow in its creases, specular glints on horns, eyes and
// teeth, a dark outline on its shadow side only, and texture (scales, plates, veins) from value noise; then quantised
// through each material's hue-shifted ramp, dithered only at the seams between steps. Rock is broken into chunky lit
// facets (a jittered cell grid, each cell a tilted plane) with lit tops and moss, paler and cooler with distance.
//
// Everything is painted ONCE when a scene is built, into palette-name grids, and handed to the engine as its existing
// `sprite` layers (static, cached in the base) and `actor` layers (a creature's poses, a few pre-painted frames,
// switched on the story clock). Deterministic (value noise only), no DOM, bounded: a frame is at most 220*220 pixels
// (no side over 320) and a creature at most PAINT.maxFrames frames.
import { vnoise } from "./pixel-scene.js?v=r1566-f859519555ee";

export const PAINT = Object.freeze({ maxSide: 320, maxArea: 220 * 220, maxFrames: 14, wrap: .4, dither: .55, cavity: 3, line: 3.2 });
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + .5) / 16);
const bay = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const norm3 = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
// The sprite key's characters: one a palette name ("." and " " are clear).
const CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!#$%&*+-/:;<=>?@^_~()[]{}|,'`\"";

// ------------------------------------------------------------------ the height field
// A body part:
//   { k: "cap", a: [x, y, z], b: [x, y, z], r: [r0, r1], m }          a tapered capsule (a limb, a neck, a tail, a horn)
//   { k: "ell", c: [x, y, z], r: [rx, ry, rz], rot?, m }              an ellipsoid (a torso, a skull, an eye)
//   { k: "mem", pts: [[x, y], ...], z, m, veins?: [[x0, y0, x1, y1]], tilt?: [nx, ny] }   a membrane (a wing, a frill)
//   { k: "cyl", c: [x, y0, y1], r, z?, m }                              an upright cylinder (a tower, a post)
//   { k: "box", c: [x, y, z], s: [hx, hy, hz], rot?, bev?, m }           a bevelled plate or block
//   { k: "lathe", cx, prof: [[y, r], ...], z?, dz?, m }                  a surface of revolution (a bell, an urn, a column)
// with x right, y down, z toward the viewer (pixels). A part paints only where it stands in front of what is there.
// The painter's work (2026-12-31, Tim: "all scenes have to fit within that budget... no stuttering, no lag"): a deterministic count
// of the pixels each painting scans (weighted by what is done there), so a scene's build can be held to the calm wait's painting
// budget without timing it (capture-scene-run.ts CAPTURE_BUILD; tests/capture-scenes.test.ts). Read and reset by the caller.
export const PAINT_WORK = { n: 0, by: {} };
const work = (k, n) => { if (!(n > 0)) return; PAINT_WORK.by[k] = (PAINT_WORK.by[k] || 0) + n; };
function field(w, h) {
  return { w, h, Z: new Float32Array(w * h).fill(-1e9), N: new Float32Array(w * h * 3), M: new Uint8Array(w * h), F: new Uint8Array(w * h), G: new Uint8Array(w * h) };
}
function put(Fd, p, z, nx, ny, nz, m, flag, group) {
  if (z <= Fd.Z[p]) return; Fd.Z[p] = z; Fd.N[p * 3] = nx; Fd.N[p * 3 + 1] = ny; Fd.N[p * 3 + 2] = nz; Fd.M[p] = m; Fd.F[p] = flag; Fd.G[p] = group;
}
function rasterCap(Fd, q, m, g) {
  const [ax, ay, az] = q.a, [bx, by, bz] = q.b, [r0, r1] = q.r, dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-6, R = Math.max(r0, r1);
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - R)), x1 = Math.min(Fd.w - 1, Math.ceil(Math.max(ax, bx) + R));
  const y0 = Math.max(0, Math.floor(Math.min(ay, by) - R)), y1 = Math.min(Fd.h - 1, Math.ceil(Math.max(ay, by) + R)); work("raster", Math.max(0, x1 - x0 + 1) * Math.max(0, y1 - y0 + 1));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const px = x + .5, py = y + .5, t = cl(((px - ax) * dx + (py - ay) * dy) / L2), cx = ax + dx * t, cy = ay + dy * t, r = r0 + (r1 - r0) * t;
    const ex = px - cx, ey = py - cy, d2 = ex * ex + ey * ey; if (d2 >= r * r) continue;
    const hz = Math.sqrt(r * r - d2); put(Fd, y * Fd.w + x, az + (bz - az) * t + hz, ex / r, ey / r, hz / r, m, 0, g);
  }
}
function rasterEll(Fd, q, m, g) {
  const [cx, cy, cz] = q.c, [rx, ry, rz] = q.r, a = q.rot || 0, ca = Math.cos(a), sa = Math.sin(a), R = Math.max(rx, ry);
  const x0 = Math.max(0, Math.floor(cx - R)), x1 = Math.min(Fd.w - 1, Math.ceil(cx + R)), y0 = Math.max(0, Math.floor(cy - R)), y1 = Math.min(Fd.h - 1, Math.ceil(cy + R)); work("raster", Math.max(0, x1 - x0 + 1) * Math.max(0, y1 - y0 + 1));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const ox = x + .5 - cx, oy = y + .5 - cy, u = ox * ca + oy * sa, v = -ox * sa + oy * ca, k = (u * u) / (rx * rx) + (v * v) / (ry * ry); if (k >= 1) continue;
    const hz = rz * Math.sqrt(1 - k), gu = u / (rx * rx), gv = v / (ry * ry), gz = hz / (rz * rz) || 1e-6, nx = gu * ca - gv * sa, ny = gu * sa + gv * ca, l = Math.hypot(nx, ny, gz);
    put(Fd, y * Fd.w + x, cz + hz, nx / l, ny / l, gz / l, m, 0, g);
  }
}
// A vertical cylinder (a tower, a post): x centre, y0..y1, radius r, at depth z; round across, flat along.
function rasterCyl(Fd, q, m, g) {
  const [cx, y0, y1] = q.c, r = q.r, z = q.z || 0; work("raster", Math.max(0, Math.min(Fd.h, y1) - Math.max(0, y0)) * Math.min(Fd.w, 2 * r + 1));
  for (let y = Math.max(0, Math.floor(y0)); y <= Math.min(Fd.h - 1, Math.ceil(y1) - 1); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(Fd.w - 1, Math.ceil(cx + r)); x++) {
    const dx = (x + .5 - cx) / r; if (dx * dx >= 1) continue; const nz = Math.sqrt(1 - dx * dx); put(Fd, y * Fd.w + x, z + nz * r, dx, 0, nz, m, 0, g);
  }
}
// A bevelled box (an armour plate, a block): centre c, half sizes s [hx, hy, hz], turned `rot` in the picture plane; its
// face flat, its bevel (`bev` pixels) turned out so the edges catch the light as plates do.
function rasterBox(Fd, q, m, g) {
  const [cx, cy, cz] = q.c, [hx, hy, hz] = q.s, a = q.rot || 0, ca = Math.cos(a), sa = Math.sin(a), bev = q.bev ?? 1.6, R = Math.hypot(hx, hy); work("raster", Math.min(Fd.w, 2 * R + 1) * Math.min(Fd.h, 2 * R + 1));
  for (let y = Math.max(0, Math.floor(cy - R)); y <= Math.min(Fd.h - 1, Math.ceil(cy + R)); y++) for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(Fd.w - 1, Math.ceil(cx + R)); x++) {
    const ox = x + .5 - cx, oy = y + .5 - cy, u = ox * ca + oy * sa, v = -ox * sa + oy * ca; if (Math.abs(u) > hx || Math.abs(v) > hy) continue;
    const eu = hx - Math.abs(u), ev = hy - Math.abs(v); let nu = 0, nv = 0;
    if (eu < bev) nu = Math.sign(u) * (1 - eu / bev) * .8; if (ev < bev) nv = Math.sign(v) * (1 - ev / bev) * .8;
    const nx = nu * ca - nv * sa, ny = nu * sa + nv * ca, l = Math.sqrt(nx * nx + ny * ny + 1);
    put(Fd, y * Fd.w + x, cz + hz - (Math.max(Math.abs(nu), Math.abs(nv))) * bev * .5, nx / l, ny / l, 1 / l, m, 0, g);
  }
}
// A surface of revolution about an upright axis (2026-12-31, the Gravitant Bell; additive): `prof` [[y, r], ...] its radius down
// the axis (y ascending, frame pixels), at x `cx`, depth z (its axis) and `dz` (depth per pixel of radius: 1 round, less flatter);
// each pixel's normal from the profile's own slope, so a bell or an urn shades smoothly from crown to lip with no slices.
function rasterLathe(Fd, q, m, g) {
  // `lean` (additive, the Gravitant Bell's swing): the axis sheared by `lean` pixels of x per pixel down from the profile's top
  const P = q.prof, cx0 = q.cx, lean = q.lean || 0, z0 = q.z || 0, dz = q.dz ?? 1, ya = Math.max(0, Math.floor(P[0][0])), yb = Math.min(Fd.h - 1, Math.ceil(P[P.length - 1][0]));
  const rAt = (y) => { if (y <= P[0][0]) return P[0][1]; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const [a, ra] = P[i - 1], [b, rb] = P[i]; return ra + (rb - ra) * (y - a) / (b - a || 1); } return P[P.length - 1][1]; };
  for (let y = ya; y <= yb; y++) {
    const py = y + .5, R = rAt(py), cx = cx0 + lean * (py - P[0][0]); if (!(R > 0)) continue; const sl = (rAt(py + 1) - rAt(py - 1)) / 2; work("raster", 2 * R + 2);
    for (let x = Math.max(0, Math.floor(cx - R)); x <= Math.min(Fd.w - 1, Math.ceil(cx + R)); x++) {
      const u = (x + .5 - cx) / R; if (u * u >= 1) continue; const nz = Math.sqrt(1 - u * u), l = Math.hypot(u, -sl, nz * dz) || 1;
      put(Fd, y * Fd.w + x, z0 + nz * R * dz, u / l, -sl / l, nz * dz / l, m, 0, g);
    }
  }
}
function inPoly(pts, x, y) {
  let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi || 1e-9) + xi) c = !c; }
  return c;
}
function segDist(px, py, x0, y0, x1, y1) { const dx = x1 - x0, dy = y1 - y0, t = cl(((px - x0) * dx + (py - y0) * dy) / (dx * dx + dy * dy || 1e-6)); return Math.hypot(px - x0 - dx * t, py - y0 - dy * t); }
// The x spans of a polygon on row y (scanline crossings, sorted), into `xs`; returns how many.
const XS = new Float64Array(128);
function spans(P, py) {
  let c = 0; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const yi = P[i][1], yj = P[j][1]; if ((yi > py) !== (yj > py) && c < 128) XS[c++] = P[i][0] + ((P[j][0] - P[i][0]) * (py - yi)) / (yj - yi); }
  for (let i = 1; i < c; i++) { const v = XS[i]; let k = i - 1; while (k >= 0 && XS[k] > v) { XS[k + 1] = XS[k]; k--; } XS[k + 1] = v; }
  return c;
}
function rasterMem(Fd, q, m, g, seed) {
  const P = q.pts, [tx, ty] = q.tilt || [0, 0], veins = q.veins || [], vw = q.veinW ?? .9, hub = q.hub || null, fold = q.fold ?? 0, folds = q.folds ?? 4, ph = q.foldPhase || 0;
  let y0 = 1e9, y1 = -1e9; for (const [, y] of P) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(Fd.h - 1, Math.ceil(y1)); work("mem", Math.max(0, y1 - y0 + 1) * Fd.w);
  const W1 = noiseField(Fd.w, Fd.h, 5, 5, seed), W2 = noiseField(Fd.w, Fd.h, 6, 6, seed + 3);
  for (let y = y0; y <= y1; y++) {
    const py = y + .5, c = spans(P, py);
    for (let s = 0; s + 1 < c; s += 2) for (let x = Math.max(0, Math.ceil(XS[s] - .5)); x <= Math.min(Fd.w - 1, Math.floor(XS[s + 1] - .5)); x++) {
      const px = x + .5, p = y * Fd.w + x;
      let vd = 1e9; for (let k = 0; k < veins.length; k++) { const v = veins[k], d = segDist(px, py, v[0], v[1], v[2], v[3]); if (d < vd) vd = d; }
      // a membrane sags between its bones, and folds between its fingers: each panel turns a little about the hub (the wrist)
      let fx = 0, fy = 0; if (hub && fold) { const ang = Math.atan2(py - hub[1], px - hub[0]), sn = Math.sin(ang * folds * 2 + ph); fx = -Math.sin(ang) * sn * fold; fy = Math.cos(ang) * sn * fold; }
      const sag = vd < 7 ? vd / 7 : 1, nx = tx + fx + (W1[p] - .5) * .15 + sag * .2, ny = ty + fy + (W2[p] - .5) * .3 - sag * .15, l = Math.sqrt(nx * nx + ny * ny + 1);
      put(Fd, p, q.z + (vd < vw ? .6 : 0), nx / l, ny / l, 1 / l, m, vd < vw ? 1 : 0, g);
    }
  }
}
// ------------------------------------------------------------------ sculpted bodies (pass 4, 2026-12-31)
// Parts that share a sculpt group `sg` (capsules and ellipsoids) are ONE continuous body, not stacked tubes: their
// silhouettes melt together through a smooth union of signed distances (fillets of about `blend` pixels where a limb
// meets the trunk), their surfaces meet in a smooth crease, and each pixel's normal is the weighted blend of the parts
// near the front there, so the light runs across a shoulder into the neck without a seam. A material's `bump` (pixels)
// raises its texture into relief: folds and pebbles that catch the key light from its side and shadow on the other.
// Part options: sg (group), blend (fillet pixels, default 3.5; the largest in a group is used).
const SC_BLEND = 3.5, SC_ZBLEND = 3;
const smax = (a, b, k) => { const hh = k - Math.abs(a - b); return (a > b ? a : b) + (hh > 0 ? (hh * hh) / (4 * k) : 0); };
function sculptPart(q, px, py, out) {
  // out: [G (signed distance in, px), z (front height, extended below the rim outside), nx, ny, nz]
  if (q.k === "cap") {
    const [ax, ay, az] = q.a, [bx, by, bz] = q.b, [r0, r1] = q.r, dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-6;
    const t = cl(((px - ax) * dx + (py - ay) * dy) / L2), cx = ax + dx * t, cy = ay + dy * t, r = r0 + (r1 - r0) * t, ex = px - cx, ey = py - cy, d = Math.sqrt(ex * ex + ey * ey), c = az + (bz - az) * t;
    const G = r - d; out[0] = G;
    if (G >= 0) { const hz = Math.sqrt(Math.max(0, r * r - d * d)); out[1] = c + hz; out[2] = ex / r; out[3] = ey / r; out[4] = hz / r; }
    else { out[1] = c + G * 1.5; out[2] = ex / (d || 1); out[3] = ey / (d || 1); out[4] = 0; }
    return;
  }
  const [cx, cy, cz] = q.c, [rx, ry, rz] = q.r, a = q.rot || 0, ca = Math.cos(a), sa = Math.sin(a), ox = px - cx, oy = py - cy, u = ox * ca + oy * sa, v = -ox * sa + oy * ca;
  const k = (u * u) / (rx * rx) + (v * v) / (ry * ry), sk = Math.sqrt(k), rm = Math.min(rx, ry), G = (1 - sk) * rm; out[0] = G;
  const gu = u / (rx * rx), gv = v / (ry * ry);
  if (k < 1) { const hz = rz * Math.sqrt(1 - k), gz = hz / (rz * rz) || 1e-6, nx = gu * ca - gv * sa, ny = gu * sa + gv * ca, l = Math.sqrt(nx * nx + ny * ny + gz * gz); out[1] = cz + hz; out[2] = nx / l; out[3] = ny / l; out[4] = gz / l; }
  else { const nx = gu * ca - gv * sa, ny = gu * sa + gv * ca, l = Math.sqrt(nx * nx + ny * ny) || 1; out[1] = cz + G * 1.5; out[2] = nx / l; out[3] = ny / l; out[4] = 0; }
}
function partBox(q, pad) {
  if (q.k === "cap") { const R = Math.max(q.r[0], q.r[1]) + pad; return [Math.min(q.a[0], q.b[0]) - R, Math.min(q.a[1], q.b[1]) - R, Math.max(q.a[0], q.b[0]) + R, Math.max(q.a[1], q.b[1]) + R]; }
  const R = Math.max(q.r[0], q.r[1]) + pad; return [q.c[0] - R, q.c[1] - R, q.c[0] + R, q.c[1] + R];
}
function rasterSculpt(Fd, list, names, mats, seed) {
  const blend = Math.max(...list.map((q) => q.blend ?? SC_BLEND)), W = Fd.w, H = Fd.h;
  let X0 = 1e9, Y0 = 1e9, X1 = -1e9, Y1 = -1e9; const boxes = list.map((q) => { const b = partBox(q, blend); X0 = Math.min(X0, b[0]); Y0 = Math.min(Y0, b[1]); X1 = Math.max(X1, b[2]); Y1 = Math.max(Y1, b[3]); return b; });
  X0 = Math.max(0, Math.floor(X0)); Y0 = Math.max(0, Math.floor(Y0)); X1 = Math.min(W - 1, Math.ceil(X1)); Y1 = Math.min(H - 1, Math.ceil(Y1)); if (X1 < X0 || Y1 < Y0) return;
  const bw = X1 - X0 + 1, bh = Y1 - Y0 + 1, n = bw * bh, GS = new Float32Array(n).fill(-1e9), ZM = new Float32Array(n).fill(-1e9), MM = new Uint8Array(n), WS = new Float32Array(n), NX = new Float32Array(n), NY = new Float32Array(n), NZ = new Float32Array(n), o = [0, 0, 0, 0, 0];
  const mi = list.map((q) => names.indexOf(q.m) + 1); for (const b of boxes) work("sculpt", 2 * Math.max(0, Math.min(X1, b[2]) - Math.max(X0, b[0]) + 1) * Math.max(0, Math.min(Y1, b[3]) - Math.max(Y0, b[1]) + 1));
  for (let pass = 0; pass < 2; pass++) list.forEach((q, i) => {
    const b = boxes[i], xa = Math.max(X0, Math.floor(b[0])), xb = Math.min(X1, Math.ceil(b[2])), ya = Math.max(Y0, Math.floor(b[1])), yb = Math.min(Y1, Math.ceil(b[3]));
    for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
      const p = (y - Y0) * bw + (x - X0); sculptPart(q, x + .5, y + .5, o); if (o[0] < -blend) continue;
      if (pass === 0) { GS[p] = smax(GS[p], o[0], blend); if (o[1] > ZM[p]) { ZM[p] = o[1]; MM[p] = mi[i]; } continue; }
      const wz = 1 - (ZM[p] - o[1]) / SC_ZBLEND; if (wz <= 0) continue; const wg = o[0] >= 0 ? 1 : Math.max(.05, 1 + o[0] / blend), w = wz * wz * wg;
      WS[p] += w; NX[p] += o[2] * w; NY[p] += o[3] * w; NZ[p] += o[4] * w;
    }
  });
  for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
    const p = (y - Y0) * bw + (x - X0); if (!(GS[p] > 0) || !MM[p]) continue;
    const mat = mats[names[MM[p] - 1]]; let nx = NX[p], ny = NY[p], nz = NZ[p] + .02;
    if (mat.bump && mat.tex && mat.tex !== "none") { const T = texField(mat.tex, W, H, seed), q = y * W + x, tx = (x > 0 && x < W - 1) ? T[q + 1] - T[q - 1] : 0, ty = (y > 0 && y < H - 1) ? T[q + W] - T[q - W] : 0, l0 = Math.hypot(nx, ny, nz) || 1; nx = nx / l0 - tx * mat.bump; ny = ny / l0 - ty * mat.bump; nz = nz / l0; }
    const l = Math.hypot(nx, ny, nz) || 1; put(Fd, y * W + x, ZM[p], nx / l, ny / l, nz / l, MM[p], 0, 0);
  }
}
// Screen-space value noise, cached by size and scale (shared by every frame a scene paints).
const NOISE = new Map();
function noiseField(w, h, sx, sy, seed) {
  const k = `${w}x${h}:${sx}:${sy}:${seed}`; let F = NOISE.get(k); if (F) return F;
  if (NOISE.size > 24) NOISE.clear();
  F = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) F[y * w + x] = vnoise(x / sx, y / sy, seed); NOISE.set(k, F); return F;
}

// ------------------------------------------------------------------ lighting and the ramps
// `mats`: { name: { ramp: [palette names, dark to light], tex?: "scale" | "plate" | "bark" | "fur" | "stone" | "none",
//   texK?, spec? (0..1 glint size), glint? (name), rim? (name), emit? (0..1 self-light), trans? (backlit glow, membranes),
//   vein? (name: the membrane's bones), fres? (0..1: lighter toward the silhouette all round, a ghost's or jelly's rim) } }
// `light`: { key: [x, y, z], keyK, fill: up-facing cool fill, amb, rim: [x, y] (toward the rim light), rimK, outline? (name) }
export function paintBody(parts, { w, h, mats, light, seed = 1, groups = null }) {
  if (!(w > 0 && h > 0 && w <= PAINT.maxSide && h <= PAINT.maxSide && w * h <= PAINT.maxArea)) throw new Error("paint: bad body size");
  const names = Object.keys(mats), Fd = field(w, h);
  const sculpt = new Map();
  parts.forEach((q) => { const m = names.indexOf(q.m) + 1; if (!m) throw new Error(`paint: no material ${q.m}`); const g = q.g ?? 0;
    if (q.sg && (q.k === "cap" || q.k === "ell")) { if (!sculpt.has(q.sg)) sculpt.set(q.sg, []); sculpt.get(q.sg).push(q); return; }
    if (q.k === "cap") rasterCap(Fd, q, m, g); else if (q.k === "ell") rasterEll(Fd, q, m, g); else if (q.k === "mem") rasterMem(Fd, q, m, g, seed + 7); else if (q.k === "cyl") rasterCyl(Fd, q, m, g); else if (q.k === "box") rasterBox(Fd, q, m, g); else if (q.k === "lathe") rasterLathe(Fd, q, m, g); });
  for (const list of sculpt.values()) rasterSculpt(Fd, list, names, mats, seed);
  // cut planes (2026-12-31, the Rift Colossus; additive): a material's `facet` (pixels) flattens its surface into big flat
  // planes, each jittered cell taking the mean normal under it (tilted a little at random), so stone reads as hewn slabs,
  // a fine dark seam where two planes meet at a turn
  const FC = facetCells(Fd, names, mats, seed);
  work("body", w * h);
  const { Z, N, M, F, G } = Fd, K = norm3(light.key), keyK = light.keyK ?? .8, amb = light.amb ?? .12, fillK = light.fill ?? .18, wrap = light.wrap ?? PAINT.wrap;
  const [rx0, ry0] = light.rim || [0, 1], rl = Math.hypot(rx0, ry0) || 1, RX = rx0 / rl, RY = ry0 / rl, rimK = light.rimK ?? .9, H = norm3([K[0], K[1], K[2] + 1]);
  // cavity: the height blurred (a box, twice) minus the height; deep where a part meets another
  const B = blurZ(Z, M, w, h, PAINT.cavity), out = new Int16Array(w * h).fill(-1);
  const kx = K[0], ky = K[1], kl = Math.hypot(kx, ky) || 1;
  const outlineName = light.outline || null, TR = noiseField(w, h, 9, 9, seed + 31), seen = new Map(), names2 = [];
  const nameIndex = (nm) => { let i = seen.get(nm); if (i === undefined) { i = names2.length; names2.push(nm); seen.set(nm, i); } return i; };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, m = M[p]; if (!m) continue;
    const mat = mats[names[m - 1]], ramp = mat.ramp, n = ramp.length, nx = N[p * 3], ny = N[p * 3 + 1], nz = N[p * 3 + 2];
    const nl = nx * K[0] + ny * K[1] + nz * K[2], diff = cl((nl + wrap) / (1 + wrap)), up = cl(-ny);
    const cav = cl((B[p] - Z[p]) / 6), z = Z[p];
    let v = amb + Math.pow(diff, light.gamma ?? 1.3) * keyK + up * fillK - cav * .45 + (mat.emit || 0);
    if (mat.tex && mat.tex !== "none") v += texField(mat.tex, w, h, seed)[p] * (mat.texK ?? 1) * (.35 + diff);
    if (mat.trans) v += mat.trans * (.5 + .5 * (TR[p] - .5));
    if (mat.fres) v += mat.fres * (1 - nz); // a glow toward the silhouette all round (a ghost's pale rim over a dark heart; 2026-12-31, additive)
    // the line where this part passes behind another: a dark contact edge
    let behind = false, edgeShadow = false, edgeLit = false;
    for (let k = 0; k < 4; k++) {
      const qx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), qy = y + (k === 2 ? 1 : k === 3 ? -1 : 0), ox = qx - x, oy = qy - y;
      if (qx < 0 || qy < 0 || qx >= w || qy >= h || !M[qy * w + qx]) { const toward = (ox * kx + oy * ky) / kl; if (toward < .2) edgeShadow = true; else edgeLit = true; continue; }
      const q = qy * w + qx; if (Z[q] - z > (light.line ?? PAINT.line)) behind = true;
    }
    if (F[p] === 1 && mat.vein) { const vr = ramp.indexOf(mat.vein); v -= .18; void vr; }
    let lv = Math.floor(cl(v) * (n - 1) + .5 + (bay(x, y) - .5) * (mat.dither ?? PAINT.dither)); lv = Math.max(0, Math.min(n - 1, lv));
    if (behind) lv = Math.max(0, lv - 2);
    if (FC && FC[p]) lv = Math.max(0, lv - 1);
    let name = ramp[lv];
    if (F[p] === 1 && mat.vein) name = mat.vein;
    const rimT = (1 - nz) * (1 - nz) * cl(nx * RX + ny * RY);
    if (mat.rim && rimT * rimK > .32 && !behind) name = mat.rim; else if (mat.rim && mat.rimDither !== false && rimT * rimK > .2 && !behind && bay(x, y) < .5) name = mat.rim; // rimDither: false, a clean rim without its dotted seam (additive)
    if (mat.spec && nx * H[0] + ny * H[1] + nz * H[2] > 1 - mat.spec && !behind) name = mat.glint || ramp[n - 1];
    if (edgeShadow && outlineName && !(mat.emit > .5)) name = outlineName;
    else if (edgeLit && mat.rim && diff > .3 && light.edgeRim !== false) name = mat.rim; // edgeRim: false keeps the rim to the grazing light alone
    out[p] = nameIndex(name);
  }
  // a ragged silhouette: edge pixels nibbled away by noise (no perfect ellipse outlines)
  if (light.rough) { const kill = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = y * w + x; if (out[p] < 0) continue;
    const edge = (x === 0 || out[p - 1] < 0) || (x === w - 1 || out[p + 1] < 0) || (y === 0 || out[p - w] < 0) || (y === h - 1 || out[p + w] < 0);
    if (edge && vnoise(x / 1.7, y / 1.7, seed + 51) < light.rough * .55) kill.push(p); } for (const p of kill) out[p] = -1; }
  return { w, h, grid: out, names: names2 };
}
function facetCells(Fd, names, mats, seed) {
  const { w, h, N, M } = Fd; let any = false; for (const nm of names) if (mats[nm].facet) any = true; if (!any) return null;
  const id = new Int32Array(w * h).fill(-1), seam = new Uint8Array(w * h), sums = new Map();
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, m = M[p]; if (!m) continue; const mat = mats[names[m - 1]], fs = mat.facet; if (!fs) continue;
    const X = x / fs, Y = y / (fs * .8), ix = Math.floor(X), iy = Math.floor(Y); let b1 = 9, b2 = 9, bk = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = ix + i + vnoise(ix + i, iy + j, seed + 91) * .9, cy = iy + j + vnoise(ix + i + 40, iy + j, seed + 91) * .9, d = (X - cx) ** 2 + (Y - cy) ** 2; if (d < b1) { b2 = b1; b1 = d; bk = (iy + j + 512) * 4096 + (ix + i + 512) + m * 1e7; } else if (d < b2) b2 = d; }
    id[p] = bk; if (Math.sqrt(b2) - Math.sqrt(b1) < .045) seam[p] = 1;
    let sm = sums.get(bk); if (!sm) { sm = [0, 0, 0, vnoise(bk % 4096, bk / 4096 | 0, seed + 93) - .5, vnoise(bk % 4096 + 7, bk / 4096 | 0, seed + 94) - .5]; sums.set(bk, sm); }
    sm[0] += N[p * 3]; sm[1] += N[p * 3 + 1]; sm[2] += N[p * 3 + 2];
  }
  for (let p = 0; p < w * h; p++) { const k = id[p]; if (k < 0) continue; const sm = sums.get(k), mat = mats[names[M[p] - 1]], tl = mat.facetTilt ?? .25;
    let nx = sm[0] + sm[3] * tl * Math.abs(sm[2]) * 2, ny = sm[1] + sm[4] * tl * Math.abs(sm[2]) * 2, nz = sm[2]; const l = Math.hypot(nx, ny, nz) || 1; N[p * 3] = nx / l; N[p * 3 + 1] = ny / l; N[p * 3 + 2] = nz / l; }
  // a seam only where the planes on either side really turn
  for (let p = 0; p < w * h; p++) { if (!seam[p]) continue; const x = p % w, y = (p / w) | 0; let turn = 0;
    for (const q of [p - 1, p + 1, p - w, p + w]) { if (q < 0 || q >= w * h || id[q] < 0 || id[q] === id[p]) continue; const d = N[p * 3] * N[q * 3] + N[p * 3 + 1] * N[q * 3 + 1] + N[p * 3 + 2] * N[q * 3 + 2]; if (d < .95) turn = 1; }
    seam[p] = turn; void x; void y; }
  return seam;
}
// A backlit creature (the art bible's light plan): little key, a hot wide rim from the light behind, the rest in shadow.
export const backlight = (rim, key = [0, -.6, .5], o = {}) => ({ key, keyK: .4, amb: .02, fill: .04, wrap: .12, gamma: 1.6, rim, rimK: 2, outline: "ink", rough: .5, ...o });
// A texture's value offsets over the whole frame, painted once per size and kind.
const TEX = new Map();
function texField(kind, w, h, seed) {
  const k = `${kind}:${w}x${h}:${seed}`; let F = TEX.get(k); if (F) return F;
  if (TEX.size > 16) TEX.clear();
  F = new Float32Array(w * h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) F[y * w + x] = texture(kind, x, y, 0, 0, seed); TEX.set(k, F); return F;
}
function blurZ(Z, M, w, h, r) {
  // the height, with empty pixels filled by the lowest body height round them, box-blurred (two passes) over 2r+1
  let lo = Infinity; for (let p = 0; p < w * h; p++) if (M[p] && Z[p] < lo) lo = Z[p];
  if (!Number.isFinite(lo)) lo = 0;
  const A = new Float32Array(w * h), T = new Float32Array(w * h);
  for (let p = 0; p < w * h; p++) A[p] = M[p] ? Z[p] : lo - 4;
  for (let pass = 0; pass < 2; pass++) {
    for (let y = 0; y < h; y++) { let s = 0, c = 0; for (let x = -r; x < w + r; x++) { if (x + r < w && x + r >= 0) { s += A[y * w + x + r]; c++; } if (x - r - 1 >= 0) { s -= A[y * w + x - r - 1]; c--; } if (x >= 0 && x < w) T[y * w + x] = s / c; } }
    for (let x = 0; x < w; x++) { let s = 0, c = 0; for (let y = -r; y < h + r; y++) { if (y + r < h && y + r >= 0) { s += T[(y + r) * w + x]; c++; } if (y - r - 1 >= 0) { s -= T[(y - r - 1) * w + x]; c--; } if (y >= 0 && y < h) A[y * w + x] = s / c; } }
  }
  return A;
}
// Surface texture as a value offset: scales in offset rows, belly plates in bands, bark streaks, fur strokes, stone grain.
function texture(kind, x, y, nx, ny, seed) {
  if (!kind || kind === "none") return 0;
  const n = vnoise(x / 3.2, y / 3.2, seed + 11) - .5;
  if (kind === "scale") {
    // overlapping scales: a staggered lattice jittered by noise, each lit at its top and shadowed under its lower lip
    const jx = (vnoise(x / 6, y / 6, seed + 21) - .5) * 2, row = Math.floor((y + jx) / 3), u = (x + (row & 1) * 2.5 + jx) / 5, fu = u - Math.floor(u), fv = (y + jx) / 3 - row;
    const lip = fv > .72 && Math.abs(fu - .5) < .42 ? -.1 : 0, cap = fv < .3 && Math.abs(fu - .5) < .22 ? .07 : 0; return lip + cap + n * .09;
  }
  if (kind === "plate") return (y % 4 === 3 ? -.12 : 0) + n * .05;
  if (kind === "bark") return ((vnoise(x / 1.6, y / 7, seed + 5) - .5) * .3) + n * .05;
  if (kind === "fur") return ((vnoise(x / 1.4 + y / 3, y / 4.5, seed + 6) - .5) * .26);
  if (kind === "stone") return n * .16 + ((vnoise(x / 9, y / 9, seed + 8) - .5) * .12);
  if (kind === "metal") return (y % 6 === 0 ? -.1 : 0) + n * .04;
  if (kind === "soft") return n * .06;
  if (kind === "scales") {
    // scale clusters: jittered cells of a few pixels, each its own small value, dark at its rim
    const X = x / 3.4, Y = y / 2.8, ix = Math.floor(X), iy = Math.floor(Y); let b1 = 9, b2 = 9, bv = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = ix + i + vnoise(ix + i, iy + j, seed + 41) * .9, cy = iy + j + vnoise(ix + i + 30, iy + j, seed + 41) * .9, d = (X - cx) ** 2 + (Y - cy) ** 2; if (d < b1) { b2 = b1; b1 = d; bv = vnoise((ix + i) * 3.1, (iy + j) * 2.7, seed + 43); } else if (d < b2) b2 = d; }
    return (bv - .5) * .16 + (Math.sqrt(b2) - Math.sqrt(b1) < .14 ? -.14 : 0) + n * .04;
  }
  // chunky stone facets (2026-12-31, the Rift Colossus): big jittered cells, each its own plane of value, a dark crack where they meet
  if (kind === "facets") {
    const X = x / 15, Y = y / 11, ix = Math.floor(X), iy = Math.floor(Y); let b1 = 9, b2 = 9, bv = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const cx = ix + i + vnoise(ix + i, iy + j, seed + 81) * .9, cy = iy + j + vnoise(ix + i + 30, iy + j, seed + 81) * .9, d = (X - cx) ** 2 + (Y - cy) ** 2; if (d < b1) { b2 = b1; b1 = d; bv = vnoise((ix + i) * 3.1, (iy + j) * 2.7, seed + 83); } else if (d < b2) b2 = d; }
    return (bv - .5) * .22 + (Math.sqrt(b2) - Math.sqrt(b1) < .05 ? -.1 : 0);
  }
  if (kind === "stripescale") return texture("stripe", x, y, nx, ny, seed) * .7 + texture("scales", x, y, nx, ny, seed) * .8;
  if (kind === "wrinkle") return (Math.abs(vnoise(x / 5, y / 2.2, seed + 47) - .5) < .06 ? -.14 : 0) + (vnoise(x / 2, y / 2, seed + 48) - .5) * .1;
  if (kind === "stripe") return ((x + Math.round((vnoise(x / 9, y / 5, seed + 17) - .5) * 4)) % 7 < 2 ? -.13 : 0) + n * .07;
  if (kind === "gore") return (x % 7 === 0 ? -.16 : x % 7 === 1 ? .05 : 0) + n * .05;
  // a great beast's hide (pass 2): pebbled scales in clusters, dark at their seams, crossed by deep folds and creases
  if (kind === "hide") {
    const sc = texture("scales", x * .8, y * .8, nx, ny, seed), fold = Math.abs(vnoise(x / 7 + vnoise(x / 13, y / 9, seed + 61) * 1.5, y / 2.6, seed + 62) - .5), crease = fold < .05 ? -.2 : fold < .09 ? -.08 : fold > .44 ? .05 : 0;
    return sc * 1.3 + crease + (vnoise(x / 11, y / 11, seed + 63) - .5) * .12;
  }
  // a great beast's hide, sculpted (pass 4): broad soft folds and creases running along the body, a fine pebble over them,
  // meant to be raised in relief by a material's `bump` rather than speckled on
  if (kind === "beast") {
    const warp = vnoise(x / 14, y / 10, seed + 71) * 2.2, fold = vnoise(x / 3.6 + warp, y / 8, seed + 72), crease = Math.abs(fold - .5) < .05 ? -.16 : 0;
    const peb = vnoise(x / 2.2, y / 2.2, seed + 73) - .5;
    return (fold - .5) * .22 + crease + peb * .07 + (vnoise(x / 18, y / 12, seed + 74) - .5) * .14;
  }
  if (kind === "skin") return n * .1 + ((vnoise(x / 7, y / 7, seed + 15) - .5) * .14);
  // weathered masonry (2026-12-31, the Mire Apostle's chapel; additive): courses of small blocks, each its own value, dark joints,
  // and stains of damp running down it
  if (kind === "ashlar") {
    const row = Math.floor(y / 3.5), off = (row & 1) * 3.2 + vnoise(row * 1.3, .5, seed + 55) * 2, X = x + off, bx = Math.floor(X / 6.5), fx = X - bx * 6.5, fy = y - row * 3.5;
    return (vnoise(bx * 2.3, row * 1.9, seed + 57) - .5) * .24 + (fx < 1 || fy < 1 ? -.2 : 0) + n * .05 + (vnoise(x / 3, y / 9, seed + 59) > .7 ? -.12 : 0);
  }
  return 0;
}

// ------------------------------------------------------------------ rock, painted
// A rock mass from a polygon: jittered cells of `cell` pixels, each a plane tilted at random (more up-facing on top),
// shaded by the key light through `ramp`; a thin crack where facets meet on the shadow side; the top lip catches `lip`
// light (a rim colour) and `moss`/`ember` streaks on lit tops; `fade` [y0, y1, toward] pulls it toward a far colour
// index (paler and cooler with distance is a ramp choice: pass a far ramp for far planes).
export function paintRock(out, W, H, pts, o) {
  const ramp = o.ramp, n = ramp.length, cell = o.cell || 7, seed = o.seed || 1, K = norm3(o.key || [-.5, -.7, .5]), lip = o.lip || null, moss = o.moss || null;
  const lipW = o.lipW ?? 2, wrap = o.wrap ?? .25, base = o.value ?? .1, gain = o.gain ?? .9, [sx, sy] = o.stretch || [1, 1], csx = cell * sx, csy = cell * sy;
  // the cells are laid along the strata: a shear `slope` (x per y) so facets run diagonally down a cliff
  const slope = o.slope || 0;
  // the mask by scanlines, and each pixel's depth below the mass's top edge (in its column)
  const mask = new Uint8Array(W * H), top = new Uint8Array(W * H);
  let y0 = 1e9, y1 = -1e9; for (const [, y] of pts) { y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  // a mass that runs on above the canvas has its top edge out of frame: no lip or ledge along row 0 (pass 5, the stray lines)
  const above = y0 < 0 ? new Uint8Array(W) : null;
  if (above) { const c = spans(pts, -.5); for (let s = 0; s + 1 < c; s += 2) for (let x = Math.max(0, Math.ceil(XS[s] - .5)); x <= Math.min(W - 1, Math.floor(XS[s + 1] - .5)); x++) above[x] = 1; }
  y0 = Math.max(0, Math.floor(y0)); y1 = Math.min(H - 1, Math.ceil(y1)); if (y1 < y0) return; work("rock", W * (y1 - y0 + 1));
  for (let y = y0; y <= y1; y++) { const c = spans(pts, y + .5); for (let s = 0; s + 1 < c; s += 2) for (let x = Math.max(0, Math.ceil(XS[s] - .5)); x <= Math.min(W - 1, Math.floor(XS[s + 1] - .5)); x++) mask[y * W + x] = 1; }
  for (let x = 0; x < W; x++) { let run = above && above[x] ? 240 : 0; for (let y = y0; y <= y1; y++) { const p = y * W + x; run = mask[p] ? Math.min(250, run + 1) : 0; top[p] = run; } }
  // the jittered cell centres and each cell's plane, on a lattice
  const gx0 = -1, gy0 = Math.floor(y0 / csy) - 1, gw = Math.ceil(W / csx) + 3, gh = Math.ceil((y1 + 1) / csy) - gy0 + 3, CX = new Float32Array(gw * gh), CY = new Float32Array(gw * gh), NS = new Float32Array(gw * gh * 2);
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const gi = gx0 + i, gj = gy0 + j, k = j * gw + i;
    CX[k] = gi + vnoise(gi, gj, seed) * .9; CY[k] = gj + vnoise(gi + 50, gj, seed) * .9;
    const a = vnoise(gi * 1.7, gj * 1.3, seed + 3) * Math.PI * 2, tilt = .35 + vnoise(gi, gj * 2.1, seed + 4) * .5; NS[k * 2] = Math.cos(a) * tilt; NS[k * 2 + 1] = Math.sin(a) * tilt * .6; }
  const G = noiseField(W, H, 2.5, 2.5, seed + 9), MO = moss ? noiseField(W, H, 3, 2, seed + 12) : null;
  for (let y = y0; y <= y1; y++) for (let x = 0; x < W; x++) {
    const p = y * W + x; if (!mask[p]) continue;
    const X = (x - y * slope) / csx, Y = y / csy, ix = Math.floor(X), iy = Math.floor(Y);
    let best = 1e9, second = 1e9, bk = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const k = (iy + j - gy0) * gw + (ix + i - gx0); if (k < 0 || k >= CX.length) continue; const d = (X - CX[k]) ** 2 + (Y - CY[k]) ** 2; if (d < best) { second = best; best = d; bk = k; } else if (d < second) second = d; }
    const edge = Math.sqrt(second) - Math.sqrt(best), topD = top[p] - 1, ledge = o.ledge ?? 6, up = topD < ledge ? 1 - topD / ledge : 0;
    let nx = NS[bk * 2] + (o.lean || 0), ny = NS[bk * 2 + 1] - up * .9 - (o.upBias ?? .15); const l = Math.sqrt(nx * nx + ny * ny + 1); nx /= l; ny /= l;
    const d = cl((nx * K[0] + ny * K[1] + K[2] / l + wrap) / (1 + wrap));
    // each facet a flat plane: its own small value shift, a little grain, so the planes read as chunky clusters
    let v = base + d * gain + (NS[bk * 2] * .5 - NS[bk * 2 + 1] * .3) * (o.facetK ?? .12) + (G[p] - .5) * (o.grain ?? .04);
    if (o.fade) { const [fa, fb, k] = o.fade, f2 = cl((y - fa) / (fb - fa || 1)); v = v * (1 - f2 * k); }
    if (o.light) for (const L of o.light) { const dd = Math.hypot((x - L.x) / (L.sx || 1), (y - L.y) / (L.sy || 1)); if (dd < L.r) v += L.k * (1 - dd / L.r) ** 2; }
    let lv = Math.floor(cl(v) * (n - 1) + .5 + (bay(x, y) - .5) * (o.dither ?? .3)); lv = Math.max(0, Math.min(n - 1, lv));
    if (edge < (o.crack ?? .08) && d < .55) lv = Math.max(0, lv - 1);
    let name = ramp[lv];
    if (lip && topD < lipW && d > (o.lipMin ?? .35)) name = lip;
    if (moss && topD >= 1 && topD < 4 && up > .4 && d > .45 && MO[p] > (o.mossK ?? .55)) name = moss;
    out[p] = name;
  }
}

// ------------------------------------------------------------------ to the engine
// A grid of palette names (null clear) as a static `sprite` layer: rows of characters and the key.
export function gridSprite(id, grid, W, H, x = 0, y = 0) {
  const key = {}, rev = new Map(); let next = 0;
  const rows = [];
  for (let j = 0; j < H; j++) { let row = ""; for (let i = 0; i < W; i++) { const nme = grid[j * W + i]; if (!nme) { row += "."; continue; } let ch = rev.get(nme); if (!ch) { ch = CHARS[next++]; if (!ch) throw new Error("paint: too many colours"); rev.set(nme, ch); key[ch] = nme; } row += ch; } rows.push(row.replace(/\.+$/, "")); }
  return { id, kind: "sprite", x, y, rows, key };
}
// A creature's poses (each one or more painted frames) as an actor sprite: anchor its feet point in the frame.
export function bodyActor(paintPose, poses, anchor, { idleFps = 2 } = {}) {
  const key = {}, rev = new Map(); let next = 0, count = 0;
  const enc = (b) => { const rows = []; for (let j = 0; j < b.h; j++) { let row = ""; for (let i = 0; i < b.w; i++) { const v = b.grid[j * b.w + i]; if (v < 0) { row += "."; continue; } const nme = b.names[v]; let ch = rev.get(nme); if (!ch) { ch = CHARS[next++]; if (!ch) throw new Error("paint: too many colours"); rev.set(nme, ch); key[ch] = nme; } row += ch; } rows.push(row); } return rows; };
  const out = {};
  for (const [name, list] of Object.entries(poses)) out[name] = list.map((pp) => { if (++count > PAINT.maxFrames) throw new Error("paint: too many frames"); return enc(paintPose(pp)); });
  return { anchor, poses: out, key, idleFps, stride: 99 };
}
// A blank grid for paintRock and friends.
export const blank = (W, H) => new Array(W * H).fill(null);
// Fill a polygon of a grid with a vertical ramp (dithered seams): far ridges, a glowing pool, a sky band.
export function paintBand(out, W, H, pts, ramp, y0, y1, o = {}) {
  const n = ramp.length; let by0 = 1e9, by1 = -1e9; for (const [, y] of pts) { by0 = Math.min(by0, y); by1 = Math.max(by1, y); }
  // by scanlines (the polygon's crossings at each pixel row's centre): the same pixels as testing each one, without the test
  for (let y = Math.max(0, Math.floor(by0)); y <= Math.min(H - 1, Math.ceil(by1)); y++) { const c = spans(pts, y + .5);
    for (let s = 0; s + 1 < c; s += 2) { const xa = Math.max(0, Math.ceil(XS[s] - .5)), xb = Math.min(W - 1, Math.floor(XS[s + 1] - .5)); work("band", xb - xa + 3);
      for (let x = Math.max(0, xa - 1); x <= Math.min(W - 1, xb + 1); x++) {
        if ((x <= xa || x >= xb) && !inPoly(pts, x + .5, y + .5)) continue; // the ends tested as before (a crossing exactly on a centre)
        const v = cl((y - y0) / (y1 - y0 || 1)) + (vnoise(x / (o.tx || 6), y / (o.ty || 3), o.seed || 5) - .5) * (o.grain ?? .15);
        const lv = Math.max(0, Math.min(n - 1, Math.floor(cl(v) * (n - 1) + .5 + (bay(x, y) - .5) * (o.dither ?? .7)))); out[y * W + x] = ramp[lv];
      } } }
}

// ------------------------------------------------------------------ painting a scene's rock
// A polygon with jagged edges: each edge cut into `step`-pixel pieces, each point pushed out or in by up to `amp`.
export function jagPoly(pts, amp = 2, step = 5, seed = 1) {
  if (!amp) return pts;
  const out = [];
  for (let i = 0; i < pts.length; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length], dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy), n = Math.max(1, Math.round(L / step)), nx = -dy / (L || 1), ny = dx / (L || 1);
    for (let k = 0; k < n; k++) { const t = k / n, j = k === 0 ? 0 : (vnoise(i * 7.3 + k * .9, k * 1.7, seed) - .5) * 2 * amp; out.push([ax + dx * t + nx * j, ay + dy * t + ny * j]); }
  }
  return out;
}
// Repaint a scene's `mass` layers as faceted rock (paintRock): `spec` { layerId: { ...paintRock options } } (each mass's
// own ramp, rim, light, jag and holes are used unless the spec says otherwise). Each becomes a static sprite layer of the
// same id, so lights and hazes that name it still fall on it. A generator: it yields after each layer.
export function* paintMasses(scene, spec) {
  const W = scene.w, H = scene.h, layers = scene.layers.slice();
  for (let i = 0; i < layers.length; i++) {
    const L = layers[i], o = spec[L.id]; if (!o || L.kind !== "mass") continue;
    const grid = blank(W, H), polys = (L.shapes || [L.points]).map((p, k) => jagPoly(p, o.jag ?? (L.jag || 0) * .8, o.jagStep ?? L.jagStep ?? 5, (o.seed || L.seed || 1) + k));
    const [lx, ly] = L.light || [-.4, -1], ramp = o.ramp || L.ramp, lip = o.lip === undefined ? L.rim || null : o.lip;
    polys.forEach((p, k) => paintRock(grid, W, H, p, { cell: 7, key: [lx * .7, ly * .7, .6], lip, lipMin: .45, lipW: 1, seed: (o.seed || L.seed || 1) + k * 13, ...o, ramp }));
    for (const hole of L.holes || []) { const hp = jagPoly(hole, L.holeJag || 0, 4, (L.seed || 1) + 99); for (let y = 0; y < H; y++) { const c = spans(hp, y + .5); for (let s = 0; s + 1 < c; s += 2) for (let x = Math.max(0, Math.ceil(XS[s] - .5)); x <= Math.min(W - 1, Math.floor(XS[s + 1] - .5)); x++) grid[y * W + x] = null; } }
    layers[i] = gridSprite(L.id, grid, W, H);
    yield;
  }
  return { ...scene, layers };
}

// ------------------------------------------------------------------ pass 4 helpers (additive)
// A painted body stamped into a grid of palette names at (ox, oy): a backdrop built from several paintings.
export function stampBody(out, W, H, b, ox = 0, oy = 0) {
  for (let y = 0; y < b.h; y++) { const gy = y + oy; if (gy < 0 || gy >= H) continue;
    for (let x = 0; x < b.w; x++) { const gx = x + ox, v = b.grid[y * b.w + x]; if (v < 0 || gx < 0 || gx >= W) continue; out[gy * W + gx] = b.names[v]; } }
}
// A grid of palette names as a painted body (bodyActor's input), so a painted backdrop piece can move as an image.
export function gridBody(grid, W, H) {
  const names = [], seen = new Map(), out = new Int16Array(W * H).fill(-1);
  for (let p = 0; p < W * H; p++) { const nm = grid[p]; if (!nm) continue; let i = seen.get(nm); if (i === undefined) { i = names.length; names.push(nm); seen.set(nm, i); } out[p] = i; }
  return { w: W, h: H, grid: out, names };
}
// Boards in a polygon (a plank wall, a door, a roof seen from below): boards `pw` pixels wide along x (or along y with
// `across: true`), each its own value, grained along its length, a dark gap between them; `light` [{ x, y, r, k }] pools
// of light; `rim` a colour on the polygon's edge pixels that face `rimDir` (the light beyond an opening).
export function paintPlanks(out, W, H, pts, ramp, o = {}) {
  const n = ramp.length, pw = o.pw || 8, seed = o.seed || 1, base = o.value ?? .3, gain = o.gain ?? .25; work("planks", W * H);
  let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9; for (const [x, y] of pts) { bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y); }
  for (let y = Math.max(0, Math.floor(by0)); y <= Math.min(H - 1, Math.ceil(by1)); y++) for (let x = Math.max(0, Math.floor(bx0)); x <= Math.min(W - 1, Math.ceil(bx1)); x++) {
    if (!inPoly(pts, x + .5, y + .5)) continue;
    const u = o.across ? y : x, w = o.across ? x : y, j = Math.floor((u + (o.offset || 0)) / pw), f = (u + (o.offset || 0)) - j * pw;
    let v = base + (vnoise(j * 3.7, .5, seed) - .5) * gain + (vnoise(u / 1.3, w / 9, seed + 3) - .5) * .22 + (vnoise(u / 6, w / 30, seed + 5) - .5) * .12;
    if (o.light) for (const L of o.light) { const dd = Math.hypot((x - L.x) / (L.sx || 1), (y - L.y) / (L.sy || 1)); if (dd < L.r) v += L.k * (1 - dd / L.r) ** 2; }
    let lv = Math.floor(cl(v) * (n - 1) + .5 + (bay(x, y) - .5) * (o.dither ?? .5)); lv = Math.max(0, Math.min(n - 1, lv));
    if (f < 1) lv = 0; else if (f < 2 && o.bevel !== false) lv = Math.min(n - 1, lv + 1);
    if (o.knots && vnoise(x / 2, y / 2, seed + 9) > .86) lv = Math.max(0, lv - 1);
    out[y * W + x] = ramp[lv];
  }
  if (o.rim) { const [rx, ry] = o.rimDir || [0, -1]; for (let y = Math.max(0, Math.floor(by0)); y <= Math.min(H - 1, Math.ceil(by1)); y++) for (let x = Math.max(0, Math.floor(bx0)); x <= Math.min(W - 1, Math.ceil(bx1)); x++) {
    if (!inPoly(pts, x + .5, y + .5)) continue; const qx = x + rx, qy = y + ry; if (!inPoly(pts, qx + .5, qy + .5)) out[y * W + x] = o.rim; } }
}

// ------------------------------------------------------------------ cut masonry (2026-12-31, the Gate Revenant; additive)
// Dressed stone in a polygon: courses of blocks (`rows`: the course tops, ascending, or a course height `bh`), each block
// `bw` wide on average, the joints staggered course to course; each block a flat cut plane (its own value and a slight tilt
// across it, so the face reads as a dressed facet), a lit top arris, a dark joint under and beside it, a few chipped corners.
// `radial: [cx, cy]` lays the blocks as an arch's voussoirs instead (courses by radius, joints along the radii, `n` stones
// to a half turn). `light` [{ x, y, r, k }] pools of light (value); `warm` { ramp, pools: [{ x, y, r, k }] } swaps to a warm
// ramp where a fire lights the stone, in ordered-dither steps at its edge. Deterministic; painted once.
export function paintAshlar(out, W, H, pts, ramp, o = {}) {
  const n = ramp.length, seed = o.seed || 1, bw = o.bw || 14, base = o.value ?? .35, gain = o.gain ?? .3, rad = o.radial || null, ns = o.n || 9;
  const rows = o.rows || null, bh = o.bh || 7, joint = o.joint ?? 0, arris = o.arris ?? 1, warm = o.warm || null;
  let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9; for (const [x, y] of pts) { bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y); }
  const course = (v) => { if (!rows) { const j = Math.floor(v / bh); return [j, j * bh, bh]; } let j = 0; while (j < rows.length - 2 && v >= rows[j + 1]) j++; return [j, rows[j], rows[j + 1] - rows[j]]; };
  // a stone's colour at value vv through ramp R (its joints, lit arris and shadowed edge), and the same under a fire's pools
  const lvlOf = (R, vv, x, y, u, v, hh, chip) => { const m = R.length; let lv = Math.floor(cl(vv) * (m - 1) + .5 + (bay(x, y) - .5) * (o.dither ?? .25)); lv = Math.max(0, Math.min(m - 1, lv));
    if (u < 1 || v >= hh - 1 || chip) lv = joint; else if (v < arris) lv = Math.min(m - 1, lv + 2); else if (u < 2) lv = Math.max(0, lv - 1); return R[lv]; };
  const warmTone = (pools, cold, val, x, y, qx, qy, r3, u, v, hh, chip) => {
    let wk = 0; if (pools) for (let i = 0; i < pools.length; i++) { const L = pools[i]; if (!(L.k ?? 1)) continue; const d = warm.dither ? Math.hypot((x - L.x) / (L.sx || 1), (y - L.y) / (L.sy || 1)) : Math.hypot((qx - L.x) / (L.sx || 1), (qy - L.y) / (L.sy || 1)); if (d < L.r) wk = Math.max(wk, (1 - d / L.r) * (L.k ?? 1)); }
    return wk > 0 && (warm.dither ? bay(x, y) < wk * 1.6 : r3 < wk * 1.5 - .1) ? lvlOf(warm.ramp, val + wk * .25, x, y, u, v, hh, chip) : cold; // by whole stones unless `dither`
  };
  // each set's reach (its lit pools, padded by a stone, since a stone is judged at its middle): outside it, the cold stone
  const pad = Math.max(bw, bh, 12) + 2, setBox = (warm?.sets || []).map((ps) => { const B = [1e9, 1e9, -1e9, -1e9]; for (const L of ps || []) { if (!(L.k ?? 1)) continue; const rx = L.r * (L.sx || 1) + pad, ry = L.r * (L.sy || 1) + pad; B[0] = Math.min(B[0], L.x - rx); B[1] = Math.min(B[1], L.y - ry); B[2] = Math.max(B[2], L.x + rx); B[3] = Math.max(B[3], L.y + ry); } return B; });
  let nPx = 0, nWarm = 0;
  const cl0 = o.clip || [0, 0, W - 1, H - 1]; // `clip` [x0, y0, x1, y1]: repaint only inside this box (the same stones, cheaper)
  for (let y = Math.max(0, cl0[1], Math.floor(by0)); y <= Math.min(H - 1, cl0[3], Math.ceil(by1)); y++) {
    const c = spans(pts, y + .5);
    for (let s = 0; s + 1 < c; s += 2) for (let x = Math.max(0, cl0[0], Math.ceil(XS[s] - .5)); x <= Math.min(W - 1, cl0[2], Math.floor(XS[s + 1] - .5)); x++) {
      let j, v, hh, u, wb, bi, qx = x, qy = y; // (qx, qy): the stone's middle, where its light is judged
      if (rad) { const dx = x + .5 - rad[0], dy = y + .5 - rad[1], r = Math.sqrt(dx * dx + dy * dy), a = Math.atan2(dy, dx); [j, v, hh] = course(r); v = r - v; const A = (a + Math.PI) / Math.PI * ns + (j & 1) * .5; bi = Math.floor(A); u = (A - bi) * r * Math.PI / ns; wb = r * Math.PI / ns; }
      else { [j, v, hh] = course(y); v = y - v; const off = (j & 1) * bw * .5 + (vnoise(j * 3.3, 1.5, seed + 2) - .5) * bw * .4, X = x + off; bi = Math.floor(X / bw + (vnoise(j * 1.7, Math.floor(X / bw) * .9, seed + 3) - .5) * .25); const xb = bi * bw; u = X - xb; wb = bw; qx = xb - off + bw / 2; qy = y - v + hh / 2; }
      const r1 = vnoise(bi * 2.31 + .5, j * 1.73 + .5, seed), r2 = vnoise(bi * 1.37 + 9.5, j * 2.11 + .5, seed + 1), r3 = vnoise(bi * .97 + 3.5, j * .71 + 7.5, seed + 4);
      let val = base + (r1 - .5) * gain + ((u / wb - .5) * (r2 - .5) + (v / hh - .5) * (r3 - .6)) * .3 + (vnoise(x / 2.2, y / 2.2, seed + 6) - .5) * (o.grain ?? .05);
      if (o.light) for (const L of o.light) { const d = Math.hypot((x - L.x) / (L.sx || 1), (y - L.y) / (L.sy || 1)); if (d < L.r) val += L.k * (1 - d / L.r) ** 2; }
      const chip = vnoise(x / 1.6, y / 1.6, seed + 8) > .8 && (u < 2.5 || u > wb - 2.5) && (v < 2.5 || v > hh - 2.5);
      const cold = lvlOf(ramp, val, x, y, u, v, hh, chip); nPx++;
      out[y * W + x] = warm ? warmTone(warm.pools, cold, val, x, y, qx, qy, r3, u, v, hh, chip) : cold;
      // `warm.sets` [pools, ...] with `warm.outs` [grid, ...]: the same stones under other pools (a fire at other strengths),
      // each into its own grid, in the one pass
      if (warm && warm.sets) for (let i = 0; i < warm.sets.length; i++) { const B = setBox[i]; warm.outs[i][y * W + x] = x < B[0] || x > B[2] || y < B[1] || y > B[3] ? cold : (nWarm++, warmTone(warm.sets[i], cold, val, x, y, qx, qy, r3, u, v, hh, chip)); }
    }
  }
  work("ashlar", nPx); work("warm", nWarm);
  void n;
}
