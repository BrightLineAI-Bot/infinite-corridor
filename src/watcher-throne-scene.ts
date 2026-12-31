// The Throne, painted (Tim, 2026-12-31; watcher-throne.ts has the rules; docs/art-bible.md is the bar). A cutscene of eight shots in a
// 144 x 256 portrait frame, played at 15 steps a second, scaled up by whole numbers with hard pixel edges:
//   fall    the floor gives way: the Wayfarer falls through the dark among tumbling stones of the eye's mosaic floor, the white above
//           going out, a glow coming up from below
//   land    she lands in a crouch on the floor below, in the cold shaft of light from the hole; dust bursts and rolls, rubble rains
//   rise    from behind her, low and at an angle: she stands, her back to us, a silhouette against the glow in the dust
//   reveal  the camera pulls back and pans to an asymmetric frame: she small at the lower left, and up on its dais at the right the
//           Watcher in its humanoid form, the Swordsman, seated on a rough-hewn stone throne (one side of its back rising higher, at
//           an angle, opposite the sword arm), the orb floating above the chair's middle, higher than the high side: a rich dark
//           blue centre in the Watcher's purple
//   turn    the camera moves round to its side: its left hand on the armrest, its right hanging straight down holding the crude blade,
//           point down
//   gaze    close: the one eye under the heavy brow, looking at her, impassive; the long beard (no mouth) stirring
//   pause   the two of them, a moment: dust settling and rolling across, rubble falling from the broken floor above, her short
//           cloak rippling
//   stand   it rises, its sword arm left down pointing at the ground, and takes one step forward; white
//
// Painting. Everything solid is painted once, when the scene is built, as lit volumes: the throne, its dais and the Swordsman are a
// small 3D model (rough-hewn stone as jittered polyhedra whose every face is one flat plane; the body as tapered capsules and
// ellipsoids) rendered into a depth and normal field and lit per pixel by the orb as the key light (a point light behind and above:
// wrapped Lambert plus a rim where the surface turns away from us toward it), a cool fill from above, cavity shade in the creases,
// texture by material (ribs and sinew, linen folds, beard strands, pitted iron, chisel facets), a specular glint on the eye and the
// blade, and a dark outline on the shadow side only; then quantised through each material's hue-shifted ramp (shadows violet, lights
// toward the orb's lavender), dithered only at the seams. The hall around it is painted in faceted planes with atmospheric depth (far
// planes paler and lower in contrast through the haze). The Wayfarer is the game's hooded figure (pixel-figures.ts wayfarerSprite: the
// pointed hood, the short cloak, the lantern) built the same way, rim-lit by the orb and warmed by her lantern.
//
// Motion. Each step repaints only what moves over the cached painting: dust and smoke (domain-warped value noise at quarter
// resolution, layered at different speeds, curling, lit by the orb where it is near), falling rubble and drifting motes (fixed pools,
// positions worked out from the clock alone: nothing is stepped, so any time can be painted), the orb's swirl, her cloak and his beard
// (a few pre-painted frames), his rising (pre-painted frames, composited against the throne's depth). Solid things hold still unless
// they act. Under reduced motion (and safe mode) each shot is one calm still, no shake, no fades: cuts.
//
// Budgets (mobile): the build is a generator run in slices (`throneBuildStep(ms)`) while the fall plays, each slice a few
// milliseconds; a step paints at most the frame (144 x 256 indices), a 36 x 64 noise grid and the bounded pools, and allocates nothing.
// Deterministic (hashed value noise; no Math.random); the same time paints the same frame.
import { vnoise } from "./pixel-scene.ts";

const f = Object.freeze;
export const THRONE_VIEW = f({ w: 144, h: 256 });
export const THRONE_SCENE = f({
  fps: 15,
  shots: f([
    f({ id: "fall", d: 1.6, key: .9 }), f({ id: "land", d: 1.3, key: .9 }), f({ id: "rise", d: 2.3, key: 2.1 }), f({ id: "reveal", d: 3.4, key: 3.3 }),
    f({ id: "turn", d: 1.6, key: 1.5 }), f({ id: "gaze", d: 1.8, key: 1 }), f({ id: "pause", d: 2.4, key: 1.2 }), f({ id: "stand", d: 3.4, key: 2.75 }),
  ]),
  fadeIn: .35, fadeOut: .45, // from the game's white, and back into it
  caps: f({ rubble: 26, motes: 36, stones: 20, grit: 20 }),
  buildSliceMs: 2.5,
});
const W = THRONE_VIEW.w, H = THRONE_VIEW.h, TAU = Math.PI * 2;
export const THRONE_TOTAL = THRONE_SCENE.shots.reduce((a, s) => a + s.d, 0);
const STARTS = (() => { const o = []; let t = 0; for (const s of THRONE_SCENE.shots) { o.push(t); t += s.d; } return f(o); })();

// ------------------------------------------------------------------------------------------------ palette (hue-shifted ramps)
const RAMP_HEX = {
  ink: ["#030208", "#07060d"],
  stone: ["#0a0812", "#120f1d", "#1b162a", "#251f38", "#322a48", "#43395c", "#5a4d75", "#77679a", "#9b88bb", "#c4b2da"],
  haze: ["#0b0914", "#120f1f", "#1a162b", "#231e39", "#2e2749", "#3b335c", "#4c4372", "#61578b", "#7a70a6", "#978dc0", "#b8b0d8"],
  shaft: ["#8c93b4", "#aab2cf", "#c8cfe6", "#e6eaf7"],
  white: ["#f4f2fb", "#ffffff"],
  skin: ["#16060e", "#2a0b14", "#40111a", "#561a1e", "#6c211d", "#86292a", "#9a2f2a", "#a8484a", "#b6696a", "#cc8fa6", "#e2b8d6"],
  linen: ["#17141d", "#2c2730", "#463d44", "#6b5e5c", "#8e7f6c", "#a89a7c", "#c4b896", "#d9cfb6", "#ebe3d6"],
  hair: ["#141219", "#2a2731", "#46424d", "#666069", "#8a847f", "#ada79e", "#d0cbc3", "#ebe7e2"],
  iron: ["#08070b", "#121016", "#1d1b22", "#2c2a33", "#3f3c46", "#58545e", "#7a7584", "#a6a0b4", "#d7d2e6"],
  rope: ["#140d0a", "#2b1d14", "#4a3220", "#6e4f30", "#94714a"],
  eye: ["#2a2240", "#6d6496", "#b8b0d8", "#efe9ff", "#ffffff"],
  iris: ["#1e1040", "#3b2470", "#5c3aa6", "#7a52c9", "#a988ec"],
  pupil: ["#050309", "#0b0614"],
  orbB: ["#03061f", "#060d38", "#0b1756", "#122477", "#1b3399", "#2846bb", "#3a5fd6"],
  orbP: ["#24104a", "#3a1c6e", "#552a95", "#7139b8", "#8f52d6", "#ad78ea", "#ccaaf6", "#ece0ff"],
  cloak: ["#040309", "#08070f", "#0e0c18", "#151224", "#1e1a33", "#2b2648", "#3f4a82", "#6577c2", "#9cacec"],
  warm: ["#1a0c08", "#3a1a0c", "#6a3412", "#a35a1a", "#d68a2a", "#f6bd4a", "#fff0b4"],
  marble: ["#1a1726", "#2d2940", "#4a4560", "#6d6786", "#938ead", "#bbb6d0", "#e1ddee"],
  sigil: ["#3b2470", "#7a52c9", "#c4a8ff"],
};
const PAL_HEX = [], R = {};
for (const [k, list] of Object.entries(RAMP_HEX)) { R[k] = Uint8Array.from(list.map((h) => { PAL_HEX.push(h); return PAL_HEX.length - 1; })); }
export const THRONE_PALETTE = f(PAL_HEX.slice());
const RGB = PAL_HEX.map((h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)]);
const LITTLE = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1;
const PAL32 = Uint32Array.from(RGB.map(([r, g, b]) => (LITTLE ? ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0 : ((r << 24) | (g << 16) | (b << 8) | 255) >>> 0)));
// A tint table: each colour to the nearest (among the plain materials) of itself moved `a` toward `hex`.
const PLAIN = ["ink", "stone", "haze", "shaft", "white", "skin", "linen", "hair", "iron", "marble", "cloak", "rope"].flatMap((k) => [...R[k]]);
function tint(hex, a, into = PLAIN) {
  const t = [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)], lut = new Uint8Array(256);
  for (let i = 0; i < RGB.length; i++) {
    const c = RGB[i], r = c[0] + (t[0] - c[0]) * a, g = c[1] + (t[1] - c[1]) * a, b = c[2] + (t[2] - c[2]) * a; let best = i, bd = Infinity;
    for (const j of into) { const q = RGB[j], dr = q[0] - r, dg = q[1] - g, db = q[2] - b, d = dr * dr * .3 + dg * dg * .59 + db * db * .11; if (d < bd) { bd = d; best = j; } }
    lut[i] = best;
  }
  return lut;
}
const FOG = [.18, .36, .54, .72].map((a) => tint("#211c34", a, [...R.stone, ...R.haze, ...R.ink]));
const DUST_DIM = [.2, .38, .56].map((a) => tint("#2e2848", a));
const DUST_LIT = [.2, .4, .6].map((a) => tint("#9a8fc4", a));
const SHAFT = [.12, .24, .38].map((a) => tint("#b4c0ec", a, [...PLAIN, ...R.shaft]));
const WHITE = [.25, .5, .75].map((a) => tint("#ffffff", a, [...PLAIN, ...R.white]));
const DARK = [.3, .55, .8].map((a) => tint("#030208", a));

const BAYER = Float32Array.from([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], (v) => (v + .5) / 16);
const bay = (x, y) => BAYER[(y & 3) * 4 + (x & 3)];
const cl = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const ss = (a, b, v) => { const k = cl((v - a) / (b - a || 1e-9)); return k * k * (3 - 2 * k); };
const lerp = (a, b, k) => a + (b - a) * k;
function hash(x, y, s) { let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967296; }
// A value 0..1 to a ramp's index, posterised, dithered only near the seam between steps.
const rampAt = (ramp, v, x, y, dither = .55) => ramp[Math.max(0, Math.min(ramp.length - 1, Math.floor(v * (ramp.length - 1) + .5 + (bay(x, y) - .5) * dither)))];

// ------------------------------------------------------------------------------------------------ the 3D painter
// A field: depth (px, larger nearer), view normal (x right, y up, z toward us), material, texture offset and a part id.
function field(w, h) { return { w, h, Z: new Float32Array(w * h).fill(-1e9), NX: new Float32Array(w * h), NY: new Float32Array(w * h), NZ: new Float32Array(w * h), M: new Uint8Array(w * h), T: new Float32Array(w * h) }; }
function fput(F, p, z, nx, ny, nz, m, t) { if (z <= F.Z[p]) return; F.Z[p] = z; F.NX[p] = nx; F.NY[p] = ny; F.NZ[p] = nz; F.M[p] = m; F.T[p] = t; }
// An orthographic camera: yaw about the vertical, pitch (> 0 looking down), U pixels a unit, the world origin at (ox, oy).
function camera(yaw, pitch, U, ox, oy, roll = 0) { return { cy: Math.cos(yaw), sy: Math.sin(yaw), cp: Math.cos(pitch), sp: Math.sin(pitch), U, ox, oy, cr: Math.cos(roll), sr: Math.sin(roll) }; }
const PJ = { x: 0, y: 0, d: 0 };
function proj(C, x, y, z) { const wx = x * C.cy + z * C.sy, wz = -x * C.sy + z * C.cy, sx = wx * C.U, sy = (y * C.cp - wz * C.sp) * C.U, r = C.sr || 0, c = r ? C.cr : 1; PJ.x = C.ox + sx * c - sy * r; PJ.y = C.oy - (sx * r + sy * c); PJ.d = (wz * C.cp + y * C.sp) * C.U; return PJ; }
const VN = { x: 0, y: 0, z: 0 };
function viewN(C, x, y, z) { const wx = x * C.cy + z * C.sy, wz = -x * C.sy + z * C.cy, vy = y * C.cp - wz * C.sp, r = C.sr || 0, c = r ? C.cr : 1; VN.x = wx * c - vy * r; VN.y = wx * r + vy * c; VN.z = wz * C.cp + y * C.sp; return VN; }

// Materials: ramp, ambient, key, rim, fill, specular, emission floor, texture gain, outline.
const MAT = [null];
const mat = (o) => { MAT.push(f({ amb: .08, key: .9, rim: .9, fill: .22, spec: 0, emit: 0, tex: 1, line: true, ...o })); return MAT.length - 1; };
const M_STONE = mat({ ramp: R.stone, amb: .05, key: 1, rim: .8, fill: .16, tex: 1 });
const M_SKIN = mat({ ramp: R.skin, amb: .05, key: 1.1, rim: 1.5, fill: .12, tex: .8 });
const M_DEEP = mat({ ramp: R.skin, amb: .04, key: .25, rim: .3, fill: .1, tex: .5 });
const M_LINEN = mat({ ramp: R.linen, amb: .08, key: .9, rim: 1, fill: .26, tex: 1 });
const M_HAIR = mat({ ramp: R.hair, amb: .2, key: .9, rim: 1.3, fill: .3, tex: 1.2 });
const M_IRON = mat({ ramp: R.iron, amb: .1, key: .7, rim: .9, fill: .25, spec: .8, tex: 1 });
const M_ROPE = mat({ ramp: R.rope, amb: .12, key: .8, rim: .8, fill: .3, tex: 1 });
const M_EYE = mat({ ramp: R.eye, amb: .38, key: .4, rim: .2, fill: .3, spec: .9, emit: .42, tex: 0, line: false });
const M_IRIS = mat({ ramp: R.iris, amb: .4, key: .3, rim: .1, fill: .2, spec: .6, emit: .3, tex: 0, line: false });
const M_PUPIL = mat({ ramp: R.pupil, amb: 0, key: 0, rim: 0, fill: 0, spec: 1.4, tex: 0, line: false });
const M_CLOAK = mat({ ramp: R.cloak, amb: .05, key: .6, rim: 2, fill: .1, tex: .6, warm: R.warm });
const M_LAMP = mat({ ramp: R.warm, amb: .9, key: 0, rim: 0, fill: 0, emit: .85, tex: 0, line: false });
const M_LAMPF = mat({ ramp: R.warm, amb: .25, key: .2, rim: .3, fill: .1, tex: 0, warm: R.warm });
const M_MARBLE = mat({ ramp: R.marble, amb: .12, key: .8, rim: .6, fill: .3, tex: .8 });

// Capsule from a to b (world), radii r0 -> r1; tex(u, v) with u across (-1..1), v along (0..1).
function capsule(F, C, a, b, r0, r1, m, tex) {
  proj(C, a[0], a[1], a[2]); const ax = PJ.x, ay = PJ.y, ad = PJ.d; proj(C, b[0], b[1], b[2]); const bx = PJ.x, by = PJ.y, bd = PJ.d;
  const R0 = r0 * C.U, R1 = r1 * C.U, Rm = Math.max(R0, R1), dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-6;
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx) - Rm)), x1 = Math.min(F.w - 1, Math.ceil(Math.max(ax, bx) + Rm)), y0 = Math.max(0, Math.floor(Math.min(ay, by) - Rm)), y1 = Math.min(F.h - 1, Math.ceil(Math.max(ay, by) + Rm));
  const Ln = Math.sqrt(L2), px = -dy / Ln, py = dx / Ln;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const qx = x + .5 - ax, qy = y + .5 - ay, t = cl((qx * dx + qy * dy) / L2), cx = qx - dx * t, cy = qy - dy * t, d2 = cx * cx + cy * cy, Rt = R0 + (R1 - R0) * t;
    if (d2 > Rt * Rt) continue;
    const h = Math.sqrt(Rt * Rt - d2), inv = 1 / (Rt || 1), u = (cx * px + cy * py) * inv;
    fput(F, y * F.w + x, ad + (bd - ad) * t + h, cx * inv, -cy * inv, h * inv, m, tex ? tex(u, t, x, y) : 0);
  }
}
// Ellipsoid at c (world), radii (rx, ry, rz) in the body's own frame, drawn as its screen ellipse.
function ellipsoid(F, C, c, rx, ry, rz, m, tex) {
  proj(C, c[0], c[1], c[2]); const cx = PJ.x, cy = PJ.y, cd = PJ.d;
  const ex = Math.sqrt((rx * C.cy) ** 2 + (rz * C.sy) ** 2) * C.U, ey = Math.sqrt((ry * C.cp) ** 2 + (rz * C.sp) ** 2) * C.U, ez = Math.sqrt((rx * C.sy) ** 2 + (rz * C.cy * C.cp) ** 2 + (ry * C.sp) ** 2) * C.U;
  const x0 = Math.max(0, Math.floor(cx - ex)), x1 = Math.min(F.w - 1, Math.ceil(cx + ex)), y0 = Math.max(0, Math.floor(cy - ey)), y1 = Math.min(F.h - 1, Math.ceil(cy + ey));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const u = (x + .5 - cx) / ex, v = (y + .5 - cy) / ey, q = u * u + v * v; if (q > 1) continue;
    const w = Math.sqrt(1 - q), nx = u / ex, ny = -v / ey, nz = w / ez, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;
    fput(F, y * F.w + x, cd + w * ez, nx / l, ny / l, nz / l, m, tex ? tex(u, v, x, y) : 0);
  }
}
// A triangle (world), one flat plane; `two` draws its back face too (a blade, a cloth panel).
function tri(F, C, a, b, c, m, t0, two) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
  viewN(C, nx, ny, nz); let vnx = VN.x, vny = VN.y, vnz = VN.z;
  if (vnz <= 0) { if (!two) return; vnx = -vnx; vny = -vny; vnz = -vnz; }
  proj(C, a[0], a[1], a[2]); const ax = PJ.x, ay = PJ.y, ad = PJ.d; proj(C, b[0], b[1], b[2]); const bx = PJ.x, by = PJ.y, bd = PJ.d; proj(C, c[0], c[1], c[2]); const cx = PJ.x, cy = PJ.y, cd = PJ.d;
  const den = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(den) < 1e-6) return;
  const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(F.w - 1, Math.ceil(Math.max(ax, bx, cx))), y0 = Math.max(0, Math.floor(Math.min(ay, by, cy))), y1 = Math.min(F.h - 1, Math.ceil(Math.max(ay, by, cy)));
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const px = x + .5, py = y + .5, w0 = ((by - cy) * (px - cx) + (cx - bx) * (py - cy)) / den, w1 = ((cy - ay) * (px - cx) + (ax - cx) * (py - cy)) / den, w2 = 1 - w0 - w1;
    if (w0 < -1e-4 || w1 < -1e-4 || w2 < -1e-4) continue;
    fput(F, y * F.w + x, w0 * ad + w1 * bd + w2 * cd, vnx, vny, vnz, m, t0 + (hash(x >> 1, y >> 1, 77) - .5) * .05);
  }
}
// A quad as two triangles.
function quad(F, C, a, b, c, d, m, t0, two) { tri(F, C, a, b, c, m, t0, two); tri(F, C, a, c, d, m, t0, two); }

// A rough-hewn block: a box [x0..x1, y0..y1, z0..z1] cut into a grid of faces, each vertex pushed in and out by a hash (`rough`), so
// every face is several tilted planes: chisel facets. `top(x)` may lower the top edge across x (the throne's slanted back).
function* block(F, C, x0, x1, y0, y1, z0, z1, seed, rough = .04, n = 3, top = null) {
  const nx = n + 1, ny = Math.max(2, Math.round(n * (y1 - y0) / Math.max(.2, x1 - x0))) + 1, nz = n + 1;
  const jit = (i, j, k, a) => (hash(i * 7 + seed, j * 13 + k * 5, a + seed) - .5) * 2 * rough;
  const P = (i, j, k) => { // lattice point (i over x, j over y, k over z); the surface's points jittered, its corners pulled in (worn)
    const fx = i / (nx - 1), fy = j / (ny - 1), fz = k / (nz - 1), x = lerp(x0, x1, fx), yt = top ? top(x) : y1, y = lerp(y0, yt, fy), z = lerp(z0, z1, fz);
    const edge = ((i === 0 || i === nx - 1) ? 1 : 0) + ((j === ny - 1) ? 1 : 0) + ((k === 0 || k === nz - 1) ? 1 : 0), pull = edge >= 2 ? rough * 1.4 : 0;
    return [x + jit(i, j, k, 1) - Math.sign(fx - .5) * pull, y + jit(i, j, k, 2) * .8 - (j === ny - 1 ? pull : 0), z + jit(i, j, k, 3) - Math.sign(fz - .5) * pull];
  };
  const face = function* (pts, rows, cols) { for (let r = 0; r < rows - 1; r++) { yield; for (let c = 0; c < cols - 1; c++) { const a = pts(r, c), b = pts(r, c + 1), cc = pts(r + 1, c + 1), d = pts(r + 1, c), t = (hash(r + seed, c, 31) - .5) * .16; if ((r + c) & 1) quad(F, C, a, b, cc, d, M_STONE, t); else quad(F, C, b, cc, d, a, M_STONE, t); } } };
  yield* face((r, c) => P(c, r, nz - 1), ny, nx); // front (z1), bottom row r = 0
  yield* face((r, c) => P(nx - 1 - c, r, 0), ny, nx); // back
  yield* face((r, c) => P(0, r, c), ny, nz); // left side (x0)
  yield* face((r, c) => P(nx - 1, r, nz - 1 - c), ny, nz); // right side (x1)
  yield* face((r, c) => P(c, ny - 1, nz - 1 - r), nz, nx); // top
}

// Shade a field into indices. L: the light: orb (screen x, y, depth px, falloff px), the fill direction, an optional warm point
// (the lantern: x, y, depth, falloff, strength). Writes only where the field has a material; `out` is w x h.
const SH = { ox: 0, oy: 0, oz: 0, of: 1, fx: -.35, fy: .75, fz: .55, warm: null, rimK: 1, keyK: 1 };
const run = (g) => { let r = g.next(); while (!r.done) r = g.next(); return r.value; };
function shade(F, out, L, dither = .55) { return run(shadeG(F, out, L, dither)); }
function* shadeG(F, out, L, dither = .55) {
  const { w, h, Z, NX, NY, NZ, M, T } = F, cav = Math.max(1.5, L.cavity ?? 2);
  for (let y = 0; y < h; y++) { if ((y & 15) === 15) yield; for (let x = 0; x < w; x++) {
    const p = y * w + x, m = M[p]; if (!m) continue; const Mt = MAT[m];
    const nx = NX[p], ny = NY[p], nz = NZ[p], z = Z[p];
    let lx = L.ox - x, ly = y - L.oy, lz = L.oz - z; const dd = lx * lx + ly * ly + lz * lz, il = 1 / (Math.sqrt(dd) || 1); lx *= il; ly *= il; lz *= il;
    const att = 1 / (1 + dd / (L.of * L.of)), nl = nx * lx + ny * ly + nz * lz, key = Math.max(0, (nl + .12) / 1.12) * att;
    const l2 = 1 / (Math.sqrt(lx * lx + ly * ly) || 1), e = (1 - nz) * (1 - nz), rim = e * Math.max(0, (nx * lx + ny * ly) * l2) * (lz < 0 ? 1 : .55) * Math.min(1, att * 2.2);
    const fill = Math.max(0, nx * SH.fx + ny * SH.fy + nz * SH.fz);
    // cavity: nearer neighbours all round (a crease) darken it
    let cv = 0; if (x > 1 && y > 1 && x < w - 2 && y < h - 2) { const a = (Z[p - 2] + Z[p + 2] + Z[p - 2 * w] + Z[p + 2 * w]) * .25; if (a > z) cv = Math.min(1, (a - z) / (cav * 1.6)); }
    let v = Mt.amb + key * Mt.key * (L.keyK ?? 1) + rim * Mt.rim * (L.rimK ?? 1) + fill * Mt.fill + T[p] * Mt.tex - cv * .35;
    if (Mt.spec) { const hx = lx, hy = ly, hz = lz + 1, hl = 1 / (Math.sqrt(hx * hx + hy * hy + hz * hz) || 1), s = Math.max(0, (nx * hx + ny * hy + nz * hz) * hl); v += Math.pow(s, 22) * Mt.spec * Math.min(1, att * 3); }
    v = Math.max(v, Mt.emit);
    let ramp = Mt.ramp;
    if (L.warm && Mt.warm) { // her lantern: warm light on her near side, in the warm ramp where it outshines the cool
      const W0 = L.warm; let wx = W0.x - x, wy = y - W0.y, wz = W0.z - z; const wd = wx * wx + wy * wy + wz * wz, iw = 1 / (Math.sqrt(wd) || 1);
      const wk = Math.max(0, (nx * wx + ny * wy + nz * wz) * iw) * W0.k / (1 + wd / (W0.r * W0.r)); if (wk > .18 && wk > v * .9) { ramp = Mt.warm; v = wk * .9; }
    }
    // a dark line on the shadow side only: an edge (a neighbour empty or well behind) where little light falls
    if (Mt.line && v < .32) { let edge = false; for (let k = 0; k < 4 && !edge; k++) { const qx = x + (k === 0 ? 1 : k === 1 ? -1 : 0), qy = y + (k === 2 ? 1 : k === 3 ? -1 : 0); if (qx < 0 || qy < 0 || qx >= w || qy >= h) continue; const q = qy * w + qx; if (!M[q] || Z[q] < z - 4) edge = true; } if (edge) { out[p] = ramp[0]; continue; } }
    // posterised to a few tones a form (clusters, not gradients), dithered only on the seam between two
    const q = ramp.length > 6 ? 6 : ramp.length - 1, lv = Math.max(0, Math.min(q, Math.floor(cl(v) * q + .5 + (bay(x, y) - .5) * dither * .7)));
    out[p] = ramp[Math.round(lv / q * (ramp.length - 1))];
  } }
}

// ------------------------------------------------------------------------------------------------ the throne and the Swordsman
// The body's frame: it faces +z, its left +x (the armrest hand), its right -x (the sword). Units: the in-game rig's (standing
// height 2.5; watcher-sword-render.ts RIG). The throne's seat at the origin's dais top (y 0); the hall floor at y FLOOR.
const FLOOR = -.72;
export const THRONE_MODEL = f({
  floor: FLOOR,
  seat: f({ x0: -.5, x1: .64, top: .62, z0: -.36, z1: .32 }),
  back: f({ x0: -.52, x1: .7, z0: -.58, z1: -.33, low: 2.2, high: 3.3, lean: .14 }), // its high side over the left (+x): opposite the sword arm
  armL: f({ x0: .42, x1: .7, top: .98 }), armR: f({ x0: -.52, x1: -.36, top: .8, z1: .06 }), // the sword side's arm only a low broken stub
  orb: f({ x: .09, y: 3.78, z: -.44, r: .3 }), // over the chair's middle ((x0 + x1) / 2), higher than its high side
});
const TM = THRONE_MODEL;
function* paintThrone(F, C, seed) {
  // the dais: two rough steps, narrower on the sword side so the blade hangs past it to the floor
  yield* block(F, C, -.56, 1.08, FLOOR, 0, -.8, .88, seed + 1, .035, 5); yield;
  yield* block(F, C, -.5, 1.0, FLOOR, -.36, .86, 1.28, seed + 2, .03, 5); yield;
  yield* block(F, C, TM.seat.x0, TM.seat.x1, 0, TM.seat.top, TM.seat.z0, TM.seat.z1, seed + 3, .025, 3); yield; // the seat
  // the back: its top slanting up from the sword side to a spire on the other, leaning out a little
  const B = TM.back, top = (x) => { const k = cl((x - B.x0) / (B.x1 - B.x0)); return lerp(B.low, B.high - .35, k * k) + (k > .72 ? (k - .72) / .28 * .35 : 0) + (hash(Math.round(x * 30), 3, seed) - .5) * .08; };
  yield* block(F, C, B.x0, B.x1, 0, B.high, B.z0, B.z1, seed + 4, .03, 6, top); yield;
  yield* block(F, C, B.x1 - .2, B.x1 + B.lean, B.high - .5, B.high + .05, B.z0 + .03, B.z1 - .02, seed + 5, .03, 2); yield; // the spire's crooked tip
  yield* block(F, C, TM.armL.x0, TM.armL.x1, TM.seat.top - .1, TM.armL.top, TM.seat.z0, TM.seat.z1 + .04, seed + 6, .025, 2); yield;
  yield* block(F, C, TM.armR.x0, TM.armR.x1, TM.seat.top - .1, TM.armR.top, TM.seat.z0, TM.armR.z1, seed + 7, .03, 2); yield;
}
// Poses: seated, leaning to rise, standing, the step. Joints (x, y, z) in the body's frame.
const POSES = (() => {
  const P = (o) => f(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, f(v)])));
  const seated = P({ pel: [0, .74, -.1], hipL: [.12, .72, -.08], hipR: [-.12, .72, -.08], kneeL: [.17, .69, .5], kneeR: [-.18, .69, .48], footL: [.2, .07, .56], footR: [-.22, .07, .53],
    chest: [0, 1.48, -.15], neck: [0, 1.63, -.1], head: [0, 1.83, -.05], shL: [.25, 1.5, -.15], shR: [-.27, 1.5, -.15], elL: [.38, 1.13, -.02], handL: [.53, 1.0, .22], elR: [-.46, 1.16, -.12], handR: [-.62, .83, -.06], tip: [-.68, -.68, .02],
    clo: [0, .82, .14], clo2: [0, .74, .44], clo3: [0, .4, .5] });
  const lean = P({ pel: [0, .86, .12], hipL: [.12, .85, .13], hipR: [-.12, .85, .13], kneeL: [.17, .64, .54], kneeR: [-.18, .64, .52], footL: [.2, .07, .56], footR: [-.22, .07, .53],
    chest: [0, 1.52, .34], neck: [0, 1.66, .42], head: [0, 1.85, .5], shL: [.25, 1.53, .32], shR: [-.27, 1.53, .32], elL: [.45, 1.2, .2], handL: [.53, 1.0, .22], elR: [-.45, 1.16, .3], handR: [-.6, .86, .36], tip: [-.7, -.6, .5],
    clo: [0, .94, .34], clo2: [0, .7, .5], clo3: [0, .42, .52] });
  const stand = P({ pel: [0, 1.18, .4], hipL: [.12, 1.16, .41], hipR: [-.12, 1.16, .41], kneeL: [.15, .6, .48], kneeR: [-.15, .6, .47], footL: [.18, .07, .46], footR: [-.18, .07, .45],
    chest: [0, 1.95, .34], neck: [0, 2.1, .38], head: [0, 2.3, .42], shL: [.25, 1.96, .34], shR: [-.27, 1.96, .34], elL: [.33, 1.58, .38], handL: [.35, 1.22, .45], elR: [-.38, 1.6, .38], handR: [-.45, 1.23, .46], tip: [-.58, .03, .98],
    clo: [0, 1.26, .55], clo2: [0, 1.0, .58], clo3: [0, .74, .57] });
  const step = P({ pel: [0, 1.15, .58], hipL: [.12, 1.13, .6], hipR: [-.12, 1.13, .57], kneeL: [.15, .62, .82], kneeR: [-.15, .58, .5], footL: [.18, .07, .86], footR: [-.18, .09, .42],
    chest: [0, 1.92, .54], neck: [0, 2.07, .58], head: [0, 2.27, .63], shL: [.25, 1.93, .54], shR: [-.27, 1.93, .54], elL: [.34, 1.56, .5], handL: [.36, 1.2, .46], elR: [-.38, 1.56, .6], handR: [-.45, 1.2, .67], tip: [-.58, .04, 1.2],
    clo: [0, 1.23, .73], clo2: [0, .98, .8], clo3: [0, .72, .82] });
  return f([seated, lean, stand, step]);
})();
// The pose at s in 0..3 (seated .. the step), eased within each span.
function poseAt(s) {
  const i = Math.max(0, Math.min(2, Math.floor(s))), k = cl(s - i), e = k * k * (3 - 2 * k), A = POSES[i], B = POSES[i + 1], o = {};
  for (const j in A) o[j] = [lerp(A[j][0], B[j][0], e), lerp(A[j][1], B[j][1], e), lerp(A[j][2], B[j][2], e)];
  return o;
}
const add = (a, x, y, z) => [a[0] + x, a[1] + y, a[2] + z];
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
// Textures (u across, v along or down): sinew along the limbs, ribs, linen folds, strands, pitted iron.
const texSinew = (u, v, x, y) => (vnoise(u * 2.6 + 9, v * 9, 41) - .5) * .24 + (Math.abs(u) > .6 ? -.05 : 0);
const texRibs = (u, v) => { const band = (v + 1) * 3.4 + .2, fr = band - Math.floor(band); return (fr < .16 && Math.abs(u) > .3 && v < .2 ? -.12 : 0) + (Math.abs(u) < .05 && v > .1 ? -.08 : 0) + (vnoise(u * 3, v * 5, 43) - .5) * .08; };
const texBelly = (u, v) => (Math.abs(u) < .07 ? -.12 : 0) + ((((v + 1) * 2.2) % 1) < .16 && Math.abs(u) < .5 ? -.1 : 0);
const texLinen = (u, v, x, y) => (vnoise(u * 3 + 3, v * 1.2, 47) - .5) * .3 + (vnoise(x * .5, y * .12, 48) - .5) * .12;
const texHair = (u, v, x, y) => (vnoise(u * 9, v * 1.5 + x * .02, 51) - .5) * .4;
const texIron = (u, v, x, y) => (hash(x, y, 53) < .06 ? -.18 : 0) + (vnoise(x * .3, y * .3, 54) - .5) * .14;
const texRope = (u, v, x, y) => (((x + y) & 3) === 0 ? -.2 : .05);
// The Swordsman at pose s (0..3), its beard and hair moved by `wind` (-1..1).
function* paintSwordsman(F, C, s, wind) {
  const J = poseAt(s), sk = M_SKIN, hd = J.head;
  // legs (thigh, shin), knees, wrapped feet
  for (const [hip, knee, foot] of [[J.hipL, J.kneeL, J.footL], [J.hipR, J.kneeR, J.footR]]) {
    capsule(F, C, hip, knee, .1, .07, sk, texSinew); capsule(F, C, knee, foot, .075, .048, sk, texSinew); ellipsoid(F, C, add(knee, 0, .01, .03), .055, .05, .05, sk);
    capsule(F, C, add(foot, 0, -.03, -.05), add(foot, 0, -.04, .12), .05, .045, M_LINEN, texLinen);
  }
  yield;
  // the hip wrap and its rope; the cloth's fall
  const pel = J.pel; ellipsoid(F, C, add(pel, 0, .02, 0), .17, .11, .14, M_LINEN, texLinen);
  for (let i = 0; i < 10; i++) { const a0 = i / 10 * TAU, a1 = (i + 1) / 10 * TAU; capsule(F, C, add(pel, Math.cos(a0) * .175, .1, Math.sin(a0) * .145), add(pel, Math.cos(a1) * .175, .1, Math.sin(a1) * .145), .02, .02, M_ROPE, texRope); }
  { const sway = wind * .03, a = J.clo, b = J.clo2, c = add(J.clo3, sway, 0, 0);
    quad(F, C, add(a, -.1, 0, 0), add(a, .1, 0, 0), add(b, .09, 0, .01), add(b, -.09, 0, .01), M_LINEN, .02, true);
    quad(F, C, add(b, -.09, 0, .01), add(b, .09, 0, .01), add(c, .07, 0, .02), add(c, -.07, 0, .02), M_LINEN, -.04, true); }
  yield;
  // the torso: ribcage, belly, the trapezius between the shoulders, the neck
  capsule(F, C, add(pel, 0, .08, -.01), add(J.chest, 0, -.12, -.01), .12, .14, sk, texBelly); // the spine's flesh, joining hips to ribs
  ellipsoid(F, C, mix3(pel, J.chest, .42), .13, .17, .095, sk, texBelly);
  ellipsoid(F, C, add(J.chest, 0, -.07, 0), .21, .25, .13, sk, texRibs);
  capsule(F, C, add(J.neck, 0, -.05, -.02), J.shL, .055, .045, sk, texSinew); capsule(F, C, add(J.neck, 0, -.05, -.02), J.shR, .055, .045, sk, texSinew); // the trapezius, sloping
  ellipsoid(F, C, add(J.shL, .015, -.03, 0), .065, .085, .065, sk, texSinew); ellipsoid(F, C, add(J.shR, -.015, -.03, 0), .065, .085, .065, sk, texSinew);
  capsule(F, C, J.neck, add(hd, 0, -.1, -.02), .05, .045, sk, texSinew);
  yield;
  // arms: the left to the armrest (its hand resting there), the right hanging straight down, gripping the blade
  capsule(F, C, J.shL, J.elL, .072, .056, sk, texSinew); capsule(F, C, J.elL, J.handL, .056, .042, sk, texSinew); ellipsoid(F, C, J.elL, .04, .04, .04, sk);
  capsule(F, C, J.handL, add(J.handL, 0, -.015, .07), .034, .03, sk, texSinew); capsule(F, C, add(J.handL, 0, -.015, .07), add(J.handL, 0, -.07, .095), .026, .018, sk, texSinew); // the hand over the armrest's edge, its fingers hanging
  capsule(F, C, J.shR, J.elR, .072, .056, sk, texSinew); capsule(F, C, J.elR, J.handR, .056, .042, sk, texSinew); ellipsoid(F, C, J.elR, .04, .04, .04, sk); ellipsoid(F, C, J.handR, .042, .055, .045, sk, texSinew);
  // the blade: from below the fist to its point, a crude cleaver widening toward its end, nicked; its grip wrapped above the fist
  { const hR = J.handR, tp = J.tip, ax = tp[0] - hR[0], ay = tp[1] - hR[1], az = tp[2] - hR[2], al = Math.sqrt(ax * ax + ay * ay + az * az) || 1, dx = ax / al, dy = ay / al, dz = az / al;
    let wx = dy * C.cy - dz * 0, wy = dz * -C.sy - dx * C.cy, wz = dx * 0 - dy * -C.sy; { const l = Math.sqrt(wx * wx + wy * wy + wz * wz) || 1; wx /= l; wy /= l; wz /= l; } // its flat turned to the camera
    const at = (k, wdt) => [hR[0] + dx * al * k + wx * wdt, hR[1] + dy * al * k + wy * wdt, hR[2] + dz * al * k + wz * wdt];
    capsule(F, C, add(hR, -dx * .14, -dy * .14, -dz * .14), add(hR, dx * .05, dy * .05, dz * .05), .035, .035, M_LINEN, texLinen);
    const E = [[.06, -.05, .05], [.5, -.06, .06], [.56, -.06, .035], [.62, -.065, .065], [.86, -.09, .1], [.97, -.09, .08], [1, -.04, .03]]; // [k, back edge, cutting edge]
    for (let i = 0; i + 1 < E.length; i++) { const [k0, b0, c0] = E[i], [k1, b1, c1] = E[i + 1]; quad(F, C, at(k0, b0), at(k1, b1), at(k1, c1), at(k0, c0), M_IRON, (hash(i, 9, 3) - .5) * .12, true); } }
  yield;
  // the head: the tall bald skull, the narrow jaw, the brow; the eye; the hair behind; the beard (no mouth: the beard covers it)
  for (let i = 0; i < 6; i++) { const sx = (i - 2.5) * .04 + (hash(i, 1, 58) - .5) * .02, w0 = wind * .04 * (1 + i * .1); capsule(F, C, add(hd, sx, .06, -.11), add(hd, sx * 1.5 + w0, -.33 - hash(i, 2, 58) * .1, -.17), .018 + hash(i, 3, 58) * .012, .01, M_HAIR, texHair); }
  ellipsoid(F, C, add(hd, 0, .05, -.005), .128, .18, .145, sk, (u, v) => (vnoise(u * 3, v * 3, 57) - .5) * .06);
  ellipsoid(F, C, add(hd, 0, -.09, .035), .09, .1, .1, sk);
  ellipsoid(F, C, add(hd, 0, -.03, .125), .085, .06, .04, M_DEEP); // the socket, deep under the brow
  ellipsoid(F, C, add(hd, 0, -.028, .15), .06, .038, .022, M_EYE);
  ellipsoid(F, C, add(hd, -.004, -.028, .172), .026, .026, .008, M_IRIS); ellipsoid(F, C, add(hd, -.004, -.028, .181), .01, .018, .004, M_PUPIL);
  capsule(F, C, add(hd, -.07, .01, .105), add(hd, 0, .022, .128), .02, .024, sk, texSinew); capsule(F, C, add(hd, 0, .022, .128), add(hd, .07, .01, .105), .024, .02, sk, texSinew); // the brow ridge, heavy, curving
  ellipsoid(F, C, add(hd, -.06, -.085, .12), .026, .034, .02, M_DEEP); ellipsoid(F, C, add(hd, .06, -.085, .12), .026, .034, .02, M_DEEP); // the hollow cheeks
  yield;
  { const n = 15; // the beard: long, from the jaw (covering where a mouth would be), a flat wedge narrowing to a point on the chest
    for (let i = 0; i < n; i++) { const k = i / (n - 1), c = add(hd, wind * .06 * k * k, -.1 - .5 * k, .1 + .07 * k - .06 * k * k);
      ellipsoid(F, C, c, lerp(.1, .018, Math.pow(k, .8)), .07, lerp(.05, .022, k), M_HAIR, (u, v, x, y) => (vnoise(x * .45, y * .06, 52) - .5) * .5 + (Math.abs(u) > .75 ? -.1 : 0)); } }
}

// ------------------------------------------------------------------------------------------------ the Wayfarer (behind, three-quarter)
// The game's figure (pixel-figures.ts): the big pointed hood, the short cloak to the knee, dark legs, the lantern in her right hand.
// Her frame: facing +z (toward the throne), height 1. `crouch` 0..1 (the landing), `ripple` the cloak's wind phase, `fall` the fall.
function paintWayfarer(F, C, crouch, ripple, fall = 0) {
  const k = crouch, dropY = k * .3, hipY = .44 - dropY, cloakTop = .74 - dropY * .9, hem = .27 - dropY * .7, sway = Math.sin(ripple * TAU), sway2 = Math.sin(ripple * TAU + 1.7);
  // legs: dark, knees forward when crouched
  for (const s of [-1, 1]) { const hip = [s * .065, hipY, 0], knee = [s * .08, lerp(.24, .17, k), lerp(.02, .2, k)], foot = [s * .09, .03, lerp(0, .05, k)];
    capsule(F, C, hip, knee, .05, .04, M_CLOAK); capsule(F, C, knee, foot, .04, .032, M_CLOAK); capsule(F, C, foot, add(foot, 0, -.005, .08), .032, .028, M_CLOAK); }
  // the short cloak: from the shoulders to the knee, hanging in folds, its hem and back edge rippling (flung up in the fall)
  const N = 22, top = [], bot = [];
  for (let i = 0; i <= N; i++) { const a = i / N * TAU, ca = Math.cos(a), sa = Math.sin(a), back = Math.max(0, -sa), fold = .014 * Math.sin(a * 7 + 1) + .008 * Math.sin(a * 13);
    const flare = .2 + .05 * back + .035 * sway * back + .015 * Math.sin(a * 3 + ripple * TAU) + fold;
    top.push([ca * (.17 + fold * .3), cloakTop, sa * .12]);
    bot.push([ca * (flare + k * .07) + back * .045 * sway2, lerp(hem, .5, fall) + back * .035 * sway + .02 * Math.sin(a * 2 + ripple * TAU) + (hash(i, 3, 5) - .5) * .02, sa * (flare * .8 + k * .06) - back * (.05 + .035 * sway)]); }
  for (let i = 0; i < N; i++) quad(F, C, top[i], top[i + 1], bot[i + 1], bot[i], M_CLOAK, (i & 1 ? -.04 : .04) + (hash(i, 5, 9) - .5) * .06, true);
  ellipsoid(F, C, [0, cloakTop - .03, 0], .165, .05, .115, M_CLOAK); // the shoulders under it
  // the hood: rounded, deep, its point drooping back
  const hy = cloakTop + .1; ellipsoid(F, C, [0, hy, .0], .11, .12, .12, M_CLOAK); capsule(F, C, [0, hy - .06, -.01], [0, hy - .1, .0], .12, .14, M_CLOAK); // the hood, falling to the shoulders
  capsule(F, C, [0, hy + .06, -.04], [0, hy + .15, -.11 - .02 * sway], .07, .02, M_CLOAK); capsule(F, C, [0, hy + .15, -.11 - .02 * sway], [.0, hy + .13, -.17 - .03 * sway], .02, .01, M_CLOAK); // its point, back and up
  // the lantern arm reaching out and down to her right (-x), the lantern on its bail, clear of the cloak
  const hand = fall ? [-.32, cloakTop + .22, .05] : [-.33, lerp(.4, .3, k), .14];
  capsule(F, C, [-.14, cloakTop - .03, .02], hand, .038, .03, M_CLOAK);
  capsule(F, C, hand, add(hand, 0, -.06, 0), .006, .006, M_LAMPF); ellipsoid(F, C, add(hand, 0, -.1, 0), .036, .048, .036, M_LAMP);
  return hand;
}

// ------------------------------------------------------------------------------------------------ 2D painting helpers (the hall)
function scan(w, h, pts, cb) {
  let ya = h, yb = 0; for (const p of pts) { ya = Math.min(ya, p[1]); yb = Math.max(yb, p[1]); } const xs = [];
  for (let y = Math.max(0, Math.floor(ya)); y < Math.min(h, Math.ceil(yb) + 1); y++) { const cy = y + .5; xs.length = 0;
    for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= cy) !== (by <= cy)) xs.push(ax + (cy - ay) / (by - ay) * (bx - ax)); }
    xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.max(0, Math.ceil(xs[k] - .5)); x <= Math.min(w - 1, Math.floor(xs[k + 1] - .5)); x++) cb(x, y); }
}
// Jag a polygon's edges (seeded), for rock outlines.
function jag(pts, amp, step, seed) {
  const o = [];
  for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length], L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / step)), nx = -(by - ay) / (L || 1), ny = (bx - ax) / (L || 1);
    for (let k = 0; k < n; k++) { const t = k / n, x = ax + (bx - ax) * t, y = ay + (by - ay) * t, j = k ? (hash(Math.round(x), Math.round(y), seed) - .5) * 2 * amp : 0; o.push([x + nx * j, y + ny * j]); } }
  return o;
}
// Faceted rock in 2D: a polygon broken into chunky planes (jittered cells, each a tilted plane), lit toward (lx, ly) (the orb), its
// lit edge rimmed, its tops catching dust; then the depth's haze (`fog` 0..4, fractional dithered). Writes `buf` (and `mask` 1).
const MASK = { buf: null, w: 0, h: 0 };
function* rock(S, pts, o) {
  const { w, h, base } = S, cell = o.cell || 6, seed = o.seed || 1, mk = MASK.buf && MASK.w === w && MASK.h === h ? MASK.buf.fill(0) : (MASK.buf = new Uint8Array(w * h), MASK.w = w, MASK.h = h, MASK.buf);
  let bx0 = w, by0 = h, bx1 = 0, by1 = 0; scan(w, h, pts, (x, y) => { mk[y * w + x] = 1; if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y; });
  const cx = (bx0 + bx1) / 2, cy = (by0 + by1) / 2, rw = Math.max(1, (bx1 - bx0) / 2), rh = Math.max(1, (by1 - by0) / 2);
  for (let y = by0; y <= by1; y++) { if ((y & 15) === 15) yield; for (let x = bx0; x <= bx1; x++) {
    if (!mk[y * w + x]) continue;
    // the nearest jittered cell centre: its plane
    const gx = Math.floor(x / cell), gy = Math.floor(y / (cell * (o.tall || 1)));
    let best = 1e9, id = 0, ix = 0, iy = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = gx + i, b = gy + j, px = (a + hash(a, b, seed)) * cell, py = (b + hash(a, b, seed + 1)) * cell * (o.tall || 1), d = (px - x) ** 2 + (py - y) ** 2; if (d < best) { best = d; id = a * 7919 + b; ix = a; iy = b; } }
    const t = hash(ix, iy, seed + 2) * TAU, tilt = .55 * hash(ix, iy, seed + 3);
    let nx = Math.cos(t) * tilt + (x - cx) / rw * .5, ny = Math.sin(t) * tilt * .7 - (y - cy) / rh * .25 + (o.up || 0); const nz = .8;
    const nl = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz); nx *= nl; ny *= nl;
    let lx = o.lx - x, ly = y - o.ly; const ld = Math.sqrt(lx * lx + ly * ly) || 1; lx /= ld; ly /= ld;
    const att = 1 / (1 + (ld * ld) / (o.lr * o.lr));
    let v = (o.amb ?? .1) + (nx * lx + ny * ly) * .45 * att * (o.key ?? 1) + att * .2 * (o.key ?? 1) + (hash(ix, iy, seed + 4) - .5) * .1;
    if (ny > .35) v += (o.tops ?? .08); // dust settled on the tops
    // rim: the edge facing the light (outside the mask a step toward it)
    const qx = Math.round(x + lx * 2), qy = Math.round(y - ly * 2); if (att > .25 && qx >= 0 && qy >= 0 && qx < w && qy < h && !mk[qy * w + qx]) v += (o.rim ?? .35) * att * 1.4;
    if (o.crack && hash(x >> 1, y >> 2, seed + 9) < o.crack) v -= .2;
    let idx = rampAt(o.ramp || R.stone, cl(v * (o.gain ?? 1)), x, y, .3);
    const fg = o.fog || 0, fl = Math.floor(fg + .5 + (bay(x, y) - .5) * .4); if (fl > 0) idx = FOG[Math.min(3, fl - 1)][idx];
    base[y * w + x] = idx; if (S.Z) S.Z[y * w + x] = -1e9; void id;
  } }
}

// ------------------------------------------------------------------------------------------------ the sets (painted once)
// A set: { w, h, base (indices), Z (depth, for compositing the rising Swordsman) | null, lit (quarter-res: how much the orb lights the
// air there, for the dust), orb: { x, y, r } on the set }.
function newSet(w, h, withZ) { return { w, h, base: new Uint8Array(w * h), Z: withZ ? new Float32Array(w * h).fill(-1e9) : null, lit: new Float32Array(Math.ceil(w / 4) * Math.ceil(h / 4)), orb: null, shaft: null, cam: null, light: null }; }
// The air: a haze from the dark above to the orb's glow; a radial glow about the orb (and the shaft's cold light, if any).
function* paintAir(S, orbX, orbY, glowR, shaft) {
  const { w, h, base, lit } = S, lw = Math.ceil(w / 4);
  for (let y = 0; y < h; y++) { for (let x = 0; x < w; x++) {
    const dx = x - orbX, dy = (y - orbY) * .8, g = 1 / (1 + (dx * dx + dy * dy) / (glowR * glowR)), n = (vnoise(x * .05, y * .05, 61) - .5) * .08;
    let v = .015 + .03 * (y / h) + g * g * g * .95 + g * .08 + n * .7; let idx = rampAt(R.haze, cl(v), x, y, .15);
    if (shaft) { const s = shaftAt(shaft, x, y); if (s > 0) idx = rampAt(R.haze, cl(v + s * .2), x, y, .15); }
    base[y * w + x] = idx; if ((x & 3) === 0 && (y & 3) === 0) lit[(y >> 2) * lw + (x >> 2)] = cl(g * 1.6);
  } if ((y & 15) === 15) yield; }
}
// The cold shaft from the broken floor above: a slanting band from (x0, y0) with half widths (w0 at the top, w1 at y1).
function shaftAt(s, x, y) { if (y < s.y0 || y > s.y1) return 0; const k = (y - s.y0) / (s.y1 - s.y0), cx = lerp(s.x0, s.x1, k), hw = lerp(s.w0, s.w1, k), d = (x - cx) / hw; if (d <= -1 || d >= 1) return 0; const ray = .65 + .35 * vnoise(d * 5 + 3, k * .8, 63); return (1 - d * d) * (1 - d * d) * (1 - k * .5) * ray; }
// Apply the shaft's tint over what is painted (static), in steps.
function* paintShaft(S, s, gain = 1) {
  const { w, base } = S;
  for (let y = Math.max(0, s.y0); y < Math.min(S.h, s.y1); y++) { for (let x = 0; x < w; x++) { const v = shaftAt(s, x, y) * gain; if (v <= 0) continue; const lv = Math.floor(v * 3 + .5 + (bay(x, y) - .5) * .4); if (lv > 0) base[y * w + x] = SHAFT[Math.min(2, lv - 1)][base[y * w + x]]; } if ((y & 15) === 15) yield; }
}
// The floor: flagstones in perspective from `horizon` down, lit by the orb about (lx, ly) and the shaft; cracks; the far rows hazed.
function* paintFloor(S, horizon, vx, lx, ly, lr, seed) {
  const { w, h, base } = S;
  for (let y = Math.ceil(horizon); y < h; y++) { const dy = y - horizon + 2.5, z = 260 / dy, row = Math.floor(z / 3.2), fr = z / 3.2 - row;
    for (let x = 0; x < w; x++) {
      const X = (x - vx) * z / 70 + (row & 1) * .5, col = Math.floor(X), fc = X - col, edge = fr < .07 * (dy / 40) + .02 || fc < .05 + 2 / dy;
      const ldx = x - lx, ldy = (y - ly) * 2.2, att = 1 / (1 + (ldx * ldx + ldy * ldy) / (lr * lr));
      let v = .04 + att * .55 + (hash(col, row, seed) - .5) * .1 + (vnoise(x * .2, y * .35, seed) - .5) * .08; if (edge) v -= .12; else if (fr < .16 * (dy / 40) + .05) v += att * .2; // each slab's far edge catching the orb
      if (hash(x >> 2, y >> 1, seed + 5) < .04) v -= .1;
      let idx = rampAt(R.stone, cl(v), x, y, .3); const fog = cl((h - y) / (h - horizon)) * 2.6, fl = Math.floor(fog + .5 + (bay(x, y) - .5) * .4); if (fl > 0) idx = FOG[Math.min(3, fl - 1)][idx];
      base[y * w + x] = idx; if (S.Z) S.Z[y * w + x] = -1e9;
    } if ((y & 7) === 7) yield; }
}
// The 3D part of a set: throne, dais and (if `body`) the seated Swordsman, painted into its own field then shaded onto the set,
// its depth kept where the set keeps depth.
function* paintModel(S, C, body, wind, seed, light) {
  const F = field(S.w, S.h); yield* paintThrone(F, C, seed);
  if (body) yield* paintSwordsman(F, C, 0, wind);
  yield* shadeG(F, S.base, light);
  if (S.Z) for (let p = 0; p < S.w * S.h; p++) if (F.M[p]) S.Z[p] = F.Z[p];
}
// A figure sprite: painted alone in a box on the set's camera, shaded with the set's light: { x0, y0, w, h, idx, z }; idx 0 clear.
function* sprite(S, C, box, paint, light) {
  const [x0, y0, bw, bh] = box, C2 = { ...C, ox: C.ox - x0, oy: C.oy - y0 }, F = field(bw, bh); yield* paint(F, C2); yield;
  const out = new Uint8Array(bw * bh), L = { ...light, ox: light.ox - x0, oy: light.oy - y0, warm: light.warm ? { ...light.warm, x: light.warm.x - x0, y: light.warm.y - y0 } : null };
  yield* shadeG(F, out, L); const z = new Float32Array(bw * bh); for (let p = 0; p < bw * bh; p++) { z[p] = F.M[p] ? F.Z[p] : -1e9; if (F.M[p] && out[p] === 0) out[p] = R.ink[1]; }
  return { x0, y0, w: bw, h: bh, idx: out, z, has: F.M };
}

// The orb on a set: its light for the 3D painter and where it shows.
function orbLight(S, C, extra = {}) { proj(C, TM.orb.x, TM.orb.y, TM.orb.z); return { ox: PJ.x, oy: PJ.y, oz: PJ.d - .2 * C.U, of: 3.6 * C.U, cavity: Math.max(1.5, C.U * .05), ...extra }; }

// -------- set H: the hall, wide (land, rise, reveal, pause)
export const SET_H = f({ w: 232, h: 352, cam: f({ yaw: -.3, pitch: .12, U: 19, ox: 150, oy: 198 }), stand: f({ x: 96, y: 300 }), crop: f({ land: f([0, 96]), rise0: f([74, 92]), reveal0: f([70, 92]), reveal1: f([54, 64]), pause: f([52, 66]) }) });
function* buildHall(S) {
  const c = SET_H.cam, C = camera(c.yaw, c.pitch, c.U, c.ox, c.oy); S.cam = C; const L = orbLight(S, C); S.light = L; S.orb = { x: L.ox, y: L.oy, r: TM.orb.r * c.U };
  const shaft = { x0: 58, x1: SET_H.stand.x, y0: 0, y1: SET_H.stand.y + 8, w0: 22, w1: 26 }; S.shaft = shaft;
  yield* paintAir(S, L.ox, L.oy, 70, shaft);
  // the far wall: huge faceted planes, deep in the haze; buttresses of raw rock
  yield* rock(S, jag([[-4, 0], [236, 0], [236, 188], [180, 192], [120, 186], [60, 190], [-4, 184]], 3, 9, 11), { cell: 10, tall: 1.5, seed: 11, lx: L.ox, ly: L.oy, lr: 80, fog: 1.2, amb: .03, key: 1.3, rim: .25 }); yield;
  yield* paintAir2(S, L.ox, L.oy, 64);
  yield* rock(S, jag([[2, 0], [40, 0], [44, 60], [38, 120], [46, 200], [4, 206]], 3, 7, 12), { cell: 8, tall: 2, seed: 12, lx: L.ox, ly: L.oy, lr: 110, fog: .8, key: 1.2, rim: .12, amb: .02 }); yield;
  yield* rock(S, jag([[196, 0], [218, 0], [222, 90], [214, 170], [224, 200], [192, 204], [198, 120]], 3, 7, 13), { cell: 8, tall: 2, seed: 13, lx: L.ox, ly: L.oy, lr: 110, fog: .6, key: 1.3, rim: .12, amb: .02 }); yield;
  // the hole above: the broken floor of the eye's arena, its cold light; its torn lip
  scan(S.w, S.h, jag([[36, -2], [96, -2], [88, 10], [70, 18], [50, 14]], 3, 5, 14), (x, y) => { S.base[y * S.w + x] = rampAt(R.shaft, .55 + (vnoise(x * .3, y * .3, 15) - .5) * .5, x, y, .8); });
  yield* rock(S, jag([[30, 0], [40, 0], [52, 15], [72, 20], [92, 10], [100, 0], [106, 0], [98, 16], [72, 26], [46, 22]], 2, 4, 16), { cell: 4, seed: 16, lx: 66, ly: 4, lr: 40, amb: .12, key: 1.3, rim: .6, fog: .6 }); yield;
  yield* paintFloor(S, 186, 140, L.ox, 210, 60, 17);
  yield* paintModel(S, C, true, 0, 19, L);
  // rubble about the floor (more where she lands), near pillar framing the right edge
  for (let i = 0; i < 16; i++) { const x = 20 + hash(i, 1, 21) * 190, y = 214 + hash(i, 2, 21) * 132, s = 2 + hash(i, 3, 21) * (y - 190) / 18; if (Math.abs(x - 150) < 40 && y < 232) continue;
    yield* rock(S, jag([[x - s, y], [x - s * .4, y - s * .9], [x + s * .6, y - s * .7], [x + s, y]], .6, 2, 22 + i), { cell: 3, seed: 22 + i, lx: L.ox, ly: L.oy, lr: 80, fog: cl((352 - y) / 160) * 1.6, tops: .12 }); }
  yield;
  yield* rock(S, jag([[214, 120], [236, 112], [236, 352], [206, 352], [210, 260]], 3, 8, 40), { cell: 8, tall: 1.8, seed: 40, lx: L.ox, ly: L.oy, lr: 120, amb: .03, key: .6, rim: .15 }); yield;
  yield* paintShaft(S, shaft, 1);
  paintOrbGlow(S);
}
// A second veil of haze over the far wall about the orb (the glow standing in the air in front of it).
function* paintAir2(S, ox, oy, r) { const { w, base } = S; for (let y = 0; y < Math.min(S.h, oy + r * 2); y++) { for (let x = 0; x < w; x++) { const d = ((x - ox) ** 2 + ((y - oy) * .9) ** 2) / (r * r), g = 1 / (1 + d * 1.4), lv = Math.floor(g * 3.2 + .5 + (bay(x, y) - .5) * .4) - 1; if (lv >= 0) base[y * w + x] = DUST_LIT[Math.min(2, lv)][base[y * w + x]]; } if ((y & 15) === 15) yield; } }
// The orb's halo on the painting (static); the orb itself is painted each step (paintOrb).
function paintOrbGlow(S) { const { x: ox, y: oy, r } = S.orb, { w, base } = S; for (let y = Math.max(0, Math.floor(oy - r * 3.2)); y < Math.min(S.h, oy + r * 3.2); y++) for (let x = Math.max(0, Math.floor(ox - r * 3.2)); x < Math.min(w, ox + r * 3.2); x++) { const d = Math.sqrt((x + .5 - ox) ** 2 + (y + .5 - oy) ** 2) / r; if (d < 1.05 || d > 3.2) continue; const g = (3.2 - d) / 2.2, lv = Math.floor(g * g * 3 + .5 + (bay(x, y) - .5) * .4); if (lv > 0 && (!S.Z || S.Z[y * w + x] < -1e8)) base[y * w + x] = DUST_LIT[Math.min(2, lv - 1)][base[y * w + x]]; } }

// -------- set S: its side, medium (turn, stand)
export const SET_S = f({ w: 176, h: 256, cam: f({ yaw: -.2, pitch: -.08, U: 44, ox: 104, oy: 196 }), crop: f({ turn0: f([0, 0]), turn1: f([30, 0]), stand: f([24, 0]) }) });
function* buildSide(S) {
  const c = SET_S.cam, C = camera(c.yaw, c.pitch, c.U, c.ox, c.oy); S.cam = C; const L = orbLight(S, C); S.light = L; S.orb = { x: L.ox, y: L.oy, r: TM.orb.r * c.U };
  yield* paintAir(S, L.ox, L.oy, 80, null);
  yield* rock(S, jag([[-4, 0], [180, 0], [180, 214], [-4, 222]], 3, 10, 51), { cell: 13, tall: 1.4, seed: 51, lx: L.ox, ly: L.oy, lr: 110, fog: 1.1, amb: .03, key: 1.3, rim: .2 }); yield;
  yield* paintAir2(S, L.ox, L.oy, 70);
  yield* rock(S, jag([[-4, 0], [26, 0], [34, 110], [22, 240], [-4, 256]], 3, 8, 52), { cell: 9, tall: 2, seed: 52, lx: L.ox, ly: L.oy, lr: 140, amb: .03, key: .8, rim: .15, fog: .4 }); yield;
  yield* paintFloor(S, 214, 60, L.ox, 230, 70, 53);
  yield* paintModel(S, C, false, 0, 19, L);
  paintOrbGlow(S);
}
// -------- set E: the eye, close (gaze)
export const SET_E = f({ w: 144, h: 256, cam: f({ yaw: -.35, pitch: -.04, U: 190, ox: 76, oy: 470 }) });
function* buildEye(S) {
  const c = SET_E.cam, C = camera(c.yaw, c.pitch, c.U, c.ox, c.oy); S.cam = C; const L = orbLight(S, C, { of: 4.2 * c.U }); S.light = L; S.orb = null;
  // the throne's back behind the head, huge at this distance: rough planes, the orb's light falling over its top from above right
  yield* paintAir(S, 150, -60, 120, null);
  const F = field(S.w, S.h); yield* block(F, C, TM.back.x0, TM.back.x1, 0, TM.back.high, TM.back.z0, TM.back.z1, 23, .03, 8, (x) => lerp(TM.back.low, TM.back.high, cl((x - TM.back.x0) / (TM.back.x1 - TM.back.x0)) ** 2)); yield;
  yield* shadeG(F, S.base, { ...L, keyK: 1.3 });
  for (let p = 0; p < S.w * S.h; p++) if (F.M[p]) { const x = p % S.w, y = (p / S.w) | 0; S.base[p] = FOG[1][S.base[p]]; void x; void y; }
}

// -------- the fall (no set: painted each step)
const FALL = f({ stones: THRONE_SCENE.caps.stones }), EDGE = new Float32Array(64);

// ------------------------------------------------------------------------------------------------ the build (sliced)
const STATE = { H: null, S: null, E: null, way: null, sw: null, gen: null, done: false, sprites: 0 };
// Sprites: hers at the sizes the shots ask (cached by size and pose), his frames on set S (rising) and set E (the beard).
const WAY_SIZES = f([46, 52, 60, 70, 82, 96, 114, 134, 158, 186, 216, 240]);
const RISE_FRAMES = f([0, .25, .5, .75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3]);
function* wayfarerSprite3(h, crouch, ripple, light, fall = 0, yaw = Math.PI + .5, roll = 0) {
  const U = h, bw = Math.ceil(h * (roll ? 1.1 : .82)) + 4, bh = Math.ceil(h * 1.12) + 4, C = camera(yaw, .06, U, bw * .5, roll ? bh * .55 + h * .5 : bh - 3, roll), F = field(bw, bh);
  const hand = paintWayfarer(F, C, crouch, ripple, fall); proj(C, hand[0], hand[1] - .1, hand[2]); const lamp = { x: PJ.x, y: PJ.y };
  const L = { ox: light.x * bw, oy: light.y * bh, oz: light.z * U, of: light.f * U, cavity: 1.5, rimK: light.rim ?? 1.2, keyK: .5, warm: { x: lamp.x, y: lamp.y, z: PJ.d + .05 * U, r: .35 * U, k: fall ? .5 : 1.3 } };
  yield; const out = new Uint8Array(bw * bh); yield* shadeG(F, out, L);
  for (let p = 0; p < bw * bh; p++) if (F.M[p] && out[p] === 0) out[p] = R.ink[1];
  return { w: bw, h: bh, idx: out, has: F.M, ax: Math.round(bw * .5), ay: bh - 3, lamp };
}
function* buildAll() {
  const LIT_FRONT = { x: .5, y: -.6, z: -3.5, f: 9, rim: 1.35 }; // the orb ahead of her (beyond, above): her rim
  STATE.way = { front: [], crouch: [], crouch2: [], fall: [] };
  for (let i = 0; i < 4; i++) STATE.way.fall.push(yield* wayfarerSprite3(70, 0, i / 4, { x: .5, y: -1.2, z: .5, f: 6, rim: 1.6 }, 1, Math.PI * .5 + i * .5, -.5 + i * .3));
  yield;
  STATE.H = newSet(SET_H.w, SET_H.h, false); yield* buildHall(STATE.H);
  for (const s of WAY_SIZES) { const a = yield* wayfarerSprite3(s, 0, 0, LIT_FRONT), b = yield* wayfarerSprite3(s, 0, .5, LIT_FRONT); STATE.way.front.push([a, b]); }
  for (let i = 0; i <= 4; i++) { STATE.way.crouch.push(yield* wayfarerSprite3(240, 1 - i / 4, i * .2, LIT_FRONT)); yield; }
  for (let i = 0; i <= 3; i++) STATE.way.crouch2.push(yield* wayfarerSprite3(46, 1 - i / 3, 0, LIT_FRONT));
  yield;
  STATE.S = newSet(SET_S.w, SET_S.h, true); yield* buildSide(STATE.S);
  const S = STATE.S, box = [24, 40, 150, 216]; STATE.sw = { seated: [], rise: [] };
  for (let i = 0; i < 4; i++) { STATE.sw.seated.push(yield* sprite(S, S.cam, box, (F, C) => paintSwordsman(F, C, 0, Math.sin(i / 4 * TAU)), S.light)); }
  for (const s of RISE_FRAMES) { STATE.sw.rise.push(yield* sprite(S, S.cam, box, (F, C) => paintSwordsman(F, C, s, .4), S.light)); }
  STATE.E = newSet(SET_E.w, SET_E.h, true); yield* buildEye(STATE.E);
  const E = STATE.E; STATE.sw.eye = [];
  for (let i = 0; i < 4; i++) { STATE.sw.eye.push(yield* sprite(E, E.cam, [0, 0, E.w, E.h], (F, C) => paintSwordsman(F, C, 0, Math.sin(i / 4 * TAU)), E.light)); }
  for (const sp of STATE.sw.eye) for (let y = 150; y < sp.h; y++) { const k = (y - 150) / (sp.h - 150); for (let x = 0; x < sp.w; x++) { const q = y * sp.w + x, lv = Math.floor(k * 3.4 + .5 + (bay(x, y) - .5) * .4); if (sp.has[q] && lv > 0) sp.idx[q] = DARK[Math.min(2, lv - 1)][sp.idx[q]]; } } // the body below falls into shadow: the eye and the beard hold the frame
  STATE.done = true;
}
// Build the scene in a slice of `ms` milliseconds (clock: performance.now or Date.now). True once built. Deterministic whatever
// the slicing (the generator's work is the same, only cut at different yields).
export function throneBuildStep(ms = THRONE_SCENE.buildSliceMs, clock = () => (typeof performance !== "undefined" ? performance.now() : Date.now())) {
  if (STATE.done) return true; if (!STATE.gen) STATE.gen = buildAll();
  const t0 = clock(); do { if (STATE.gen.next().done) { STATE.done = true; break; } } while (clock() - t0 < ms);
  return STATE.done;
}
export function throneBuilt() { return STATE.done; }
export function throneBuild() { while (!throneBuildStep(1e9)); return true; }
// Free the painting (the scene is over): everything is rebuilt next time.
export function throneRelease() { STATE.H = STATE.S = STATE.E = STATE.way = STATE.sw = STATE.gen = null; STATE.done = false; MASK.buf = null; }

// ------------------------------------------------------------------------------------------------ painting a step
const FRAME = new Uint8Array(W * H);
const DUST = new Float32Array(37 * 65); // the quarter-res dust density (37 x 65 corners)
// The shot showing at t and the time within it.
export function throneShotAt(t) { let i = 0; while (i < STARTS.length - 1 && t >= STARTS[i + 1]) i++; return i; }
const shotStart = (i) => STARTS[i];
// Blit a set's crop (left, top) into the frame.
function blit(S, l, t) { l = Math.max(0, Math.min(S.w - W, Math.round(l))); t = Math.max(0, Math.min(S.h - H, Math.round(t))); for (let y = 0; y < H; y++) FRAME.set(S.base.subarray((t + y) * S.w + l, (t + y) * S.w + l + W), y * W); return [l, t]; }
// A sprite at set position (x, y) of its anchor, through the crop; `zs` composites against the set's depth.
function stamp(sp, x, y, crop, S = null) {
  const ox = Math.round(x - (sp.ax ?? 0) - crop[0]), oy = Math.round(y - (sp.ay ?? 0) - crop[1]);
  for (let j = 0; j < sp.h; j++) { const fy = oy + j; if (fy < 0 || fy >= H) continue; for (let i = 0; i < sp.w; i++) { const fx = ox + i; if (fx < 0 || fx >= W) continue; const q = j * sp.w + i; if (!sp.has[q]) continue;
    if (S && S.Z && sp.z) { const sx = fx + crop[0], sy = fy + crop[1]; if (sp.z[q] < S.Z[sy * S.w + sx]) continue; } FRAME[fy * W + fx] = sp.idx[q]; } }
}
// A figure sprite painted in set space (x0, y0 on the set).
function stampSet(sp, crop, S) { const sp2 = sp; const ox = sp2.x0 - crop[0], oy = sp2.y0 - crop[1];
  for (let j = 0; j < sp2.h; j++) { const fy = oy + j; if (fy < 0 || fy >= H) continue; for (let i = 0; i < sp2.w; i++) { const fx = ox + i; if (fx < 0 || fx >= W) continue; const q = j * sp2.w + i; if (!sp2.has[q]) continue; const sx = fx + crop[0], sy = fy + crop[1]; if (S.Z && sp2.z[q] < S.Z[sy * S.w + sx]) continue; FRAME[fy * W + fx] = sp2.idx[q]; } } }
// Dust and smoke: domain-warped value noise on a 37 x 65 grid of corners (every 4 pixels), drifting in layers, bilinear between,
// quantised to three tint steps with a dithered seam; lit (lavender) where the orb lights the air, dim elsewhere. `dens` scales it;
// `floorY` (frame) thickens it toward the floor; `burst` { x, y, r, k } adds a ring rolling out from a landing.
function dust(t, dens, wind, S, crop, floorY, burst = null) {
  if (dens <= 0) return;
  const lw = S ? Math.ceil(S.w / 4) : 0, period = 8;
  for (let gy = 0; gy < 65; gy++) for (let gx = 0; gx < 37; gx++) {
    const x = gx * 4 + (crop ? crop[0] : 0), y = gy * 4 + (crop ? crop[1] : 0), u = t / period;
    const wx = vnoise(x * .018 + u * 2, y * .024, 71, 0, 0), wy = vnoise(x * .02, y * .018 - u * 2, 72);
    let d = vnoise(x * .02 + wx * 2.6 - t * wind * .05, y * .032 + wy * 2.6, 73) * .62 + vnoise(x * .055 - t * wind * .13, y * .07 + wx * 1.5, 74) * .38;
    const fl = floorY == null ? 1 : cl(1 - (floorY - gy * 4) / 150) * .8 + .2; d = cl((d - .36) * 2.6) * fl * dens;
    if (burst) { const bx = gx * 4 - burst.x, by = (gy * 4 - burst.y) * 2.2, r = Math.sqrt(bx * bx + by * by), ring = Math.exp(-((r - burst.r) ** 2) / (2 * (burst.r * .35 + 4) ** 2)); d = Math.max(d, ring * burst.k * (.6 + .4 * vnoise(gx * .6, gy * .6 + t * 3, 75))); }
    DUST[gy * 37 + gx] = d;
  }
  for (let y = 0; y < H; y++) { const gy = y >> 2, fy = (y & 3) / 4; for (let x = 0; x < W; x++) {
    const gx = x >> 2, fx = (x & 3) / 4, i = gy * 37 + gx, a = DUST[i], b = DUST[i + 1], c = DUST[i + 37], e = DUST[i + 38], d = (a + (b - a) * fx) * (1 - fy) + (c + (e - c) * fx) * fy;
    const lv = Math.floor(d * 3.4 + .5 + (bay(x, y) - .5) * .4) - 1; if (lv < 0) continue;
    let lit = .2; if (S) { const sx = (x + crop[0]) >> 2, sy = (y + crop[1]) >> 2; lit = S.lit[Math.min(S.lit.length - 1, sy * lw + sx)]; }
    const p = y * W + x; FRAME[p] = (lit > .42 + (bay(x + 1, y + 2) - .5) * .12 ? DUST_LIT : DUST_DIM)[Math.min(2, lv)][FRAME[p]];
  } }
}
// Motes and grit: bright specks drifting (lit near the orb); in the shaft, grit falling. Positions from the clock alone.
function motes(t, n, seed, crop, S, shaft) {
  for (let i = 0; i < n; i++) {
    const per = 6 + hash(i, 1, seed) * 6, ph = (t / per + hash(i, 2, seed)) % 1, x0 = hash(i, 3, seed) * (S ? S.w : W), y0 = hash(i, 4, seed) * (S ? S.h : H);
    let x = x0 + Math.sin(t * .7 + i) * 6 + ph * 10, y = y0 - ph * 24 + Math.sin(t * 1.3 + i * 2) * 3;
    if (shaft && i < shaft.n) { const k = (t * (14 + hash(i, 6, seed) * 12) + hash(i, 5, seed) * 400) % (shaft.s.y1 - shaft.s.y0), sy = shaft.s.y0 + k, kk = k / (shaft.s.y1 - shaft.s.y0); x = lerp(shaft.s.x0, shaft.s.x1, kk) + (hash(i, 7, seed) - .5) * 1.6 * lerp(shaft.s.w0, shaft.s.w1, kk); y = sy; }
    const fx = Math.round(x - (crop ? crop[0] : 0)), fy = Math.round(y - (crop ? crop[1] : 0)); if (fx < 0 || fy < 0 || fx >= W || fy >= H) continue;
    const tw = .5 + .5 * Math.sin(t * 3 + i * 1.7); FRAME[fy * W + fx] = tw > .6 ? R.haze[10] : tw > .25 ? R.haze[9] : R.haze[8];
  }
}
// Rubble falling from the broken floor above: chunks with gravity on a loop, streaking a little; dust puffs where they hit.
function rubble(t, n, seed, crop, x0, x1, yTop, yFloor, gain = 1) {
  for (let i = 0; i < n; i++) {
    const per = 1.6 + hash(i, 1, seed) * 2.4, ph = ((t + hash(i, 2, seed) * per) % per), fallT = Math.sqrt(2 * (yFloor - yTop) / 260), y = yTop + .5 * 260 * Math.min(ph, fallT) ** 2;
    if (ph > fallT + .12 || hash(i, 8, seed) > gain) continue;
    const x = lerp(x0, x1, hash(i, 3, seed)) + (ph > fallT ? (ph - fallT) * 30 * (hash(i, 4, seed) - .5) : 0), s = hash(i, 5, seed) < .3 ? 2 : 1;
    const fx = Math.round(x - crop[0]), fy = Math.round(y - crop[1]);
    for (let j = -s - 1; j < s; j++) for (let k = 0; k < s; k++) { const px = fx + k, py = fy + j; if (px < 0 || py < 0 || px >= W || py >= H) continue; FRAME[py * W + px] = j < -s + 0 ? R.stone[3] : j < 0 ? R.stone[6] : R.stone[2]; }
  }
}
// The orb: a rich dark blue centre in the Watcher's purple, swirling; a rim of light; painted each step over its halo.
function paintOrb(S, crop, t, still) {
  if (!S.orb) return; const { x: ox, y: oy, r } = S.orb, cx = ox - crop[0], cy = oy - crop[1];
  for (let y = Math.floor(cy - r - 2); y <= cy + r + 2; y++) { if (y < 0 || y >= H) continue; for (let x = Math.floor(cx - r - 2); x <= cx + r + 2; x++) { if (x < 0 || x >= W) continue;
    const dx = x + .5 - cx, dy = y + .5 - cy, d = Math.sqrt(dx * dx + dy * dy) / r; if (d > 1.12) continue;
    if (d > 1) { if (bay(x, y) < .5) FRAME[y * W + x] = R.orbP[6]; continue; }
    const a = Math.atan2(dy, dx), sw = vnoise(Math.cos(a) * 1.5 + d * 2.5 + (still ? 0 : t * .5), Math.sin(a) * 1.5 - d * 2 + (still ? 0 : t * .35), 81, 0, 0);
    const outer = ss(.35, .95, d + (sw - .5) * .45);
    FRAME[y * W + x] = outer > .5 ? rampAt(R.orbP, cl(.25 + (outer - .5) * 1.2 + (1 - d) * .1 + (sw - .5) * .3 + (d > .86 ? .4 : 0)), x, y, .8) : rampAt(R.orbB, cl(.15 + (1 - d) * .55 + (sw - .5) * .4), x, y, .8);
  } }
  const gx = Math.round(cx - r * .38), gy = Math.round(cy - r * .42); if (gx >= 0 && gy >= 0 && gx < W - 1 && gy < H) { FRAME[gy * W + gx] = R.orbP[7]; FRAME[gy * W + gx + 1] = R.orbP[6]; }
}
// Her lantern's glow on the frame around its point (a small warm halo).
function lanternGlow(x, y, r, k = 1) {
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { const fx = Math.round(x) + i, fy = Math.round(y) + j; if (fx < 0 || fy < 0 || fx >= W || fy >= H) continue; const d = Math.sqrt(i * i + j * j) / r; if (d > 1) continue;
    const g = (1 - d) * (1 - d) * k, lv = Math.floor(g * 3 + bay(fx, fy) * .9); if (lv <= 0) continue; const p = fy * W + fx, c = FRAME[p]; if (c >= R.warm[0] && c <= R.warm[6]) continue;
    FRAME[p] = lv >= 3 ? R.warm[4] : lv === 2 ? WARM2[c] : WARM1[c]; }
}
const WARM1 = tint("#a35a1a", .2, [...PLAIN, ...R.warm]), WARM2 = tint("#d68a2a", .4, [...PLAIN, ...R.warm]);
// Her lantern's light pooled on the floor at her feet: a flat warm ellipse, two steps.
function floorPool(x, y, r) { for (let j = -Math.ceil(r * .3); j <= Math.ceil(r * .3); j++) for (let i = -r; i <= r; i++) { const fx = Math.round(x) + i, fy = Math.round(y) + j; if (fx < 0 || fy < 0 || fx >= W || fy >= H) continue; const d = Math.sqrt((i / r) ** 2 + (j / (r * .3)) ** 2); if (d > 1) continue; const lv = Math.floor((1 - d) * 2.4 + .5 + (bay(fx, fy) - .5) * .4); if (lv > 0) FRAME[fy * W + fx] = (lv > 1 ? WARM2 : WARM1)[FRAME[fy * W + fx]]; } }
// Fades and dips: toward white or black by k (0..1), dithered.
function fadeFrame(k, white) { if (k <= 0) return; const L = white ? WHITE : DARK, col = white ? R.white[1] : R.ink[0]; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const lv = Math.floor(k * 4 + bay(x, y) * .999); if (lv <= 0) continue; const p = y * W + x; FRAME[p] = lv >= 4 ? col : L[lv - 1][FRAME[p]]; } }
const ease = (k) => k * k * (3 - 2 * k), easeOut = (k) => 1 - (1 - k) * (1 - k);
const nearest = (list, v) => { let b = 0; for (let i = 1; i < list.length; i++) if (Math.abs(list[i] - v) < Math.abs(list[b] - v)) b = i; return b; };
const waySize = (h) => STATE.way.front[nearest(WAY_SIZES, h)];

// The fall: the dark, the white above going out, the arena's mosaic stones tumbling past, the Wayfarer falling, her lantern's trail.
function paintFall(t, still) {
  const k = t / THRONE_SCENE.shots[0].d, rad = lerp(150, 34, easeOut(k)), hx = 72, hy = lerp(-20, -6, k); // the hole she fell through, going away
  for (let i = 0; i < 64; i++) { const a = i / 64 * TAU - Math.PI; EDGE[i] = 1 + .28 * (vnoise(a * 2.2 + 5, 1, 95) - .5) + .12 * (hash(Math.floor(a * 14), 2, 96) - .5); }
  const reach = rad * 1.45;
  for (let y = 0; y < H; y++) { const fy = y / H, glow = Math.pow(fy, 2.6) * .4, dy = (y - hy) * 1.6;
    if (dy > reach) { const v = cl(.06 + glow); for (let x = 0; x < W; x++) FRAME[y * W + x] = rampAt(R.haze, v, x, y, .35); continue; }
    for (let x = 0; x < W; x++) { const p = y * W + x, dx = x - hx, r = Math.sqrt(dx * dx + dy * dy), edge = rad * EDGE[Math.min(63, Math.floor((Math.atan2(dy, dx) + Math.PI) / TAU * 64))];
      if (r < edge) { FRAME[p] = rampAt(R.shaft, cl(1.05 - r / edge * .5), x, y, .35); continue; }
      const under = r < edge + rad * .45 ? cl(1 - (r - edge) / (rad * .45)) : 0; // the broken floor's underside about the hole, catching its light at the lip
      FRAME[p] = under > 0 ? rampAt(R.stone, cl(.1 + under * under * .55 + (hash(x >> 2, y >> 2, 97) - .5) * .12), x, y, .3) : rampAt(R.haze, cl(.06 + glow + (r < edge + rad * .8 ? .06 : 0)), x, y, .35); } }
  // speed lines: dust rushing up past her
  for (let i = 0; i < 22; i++) { const x = Math.floor(hash(i, 1, 94) * W), len = 6 + hash(i, 2, 94) * 18, y0 = ((hash(i, 3, 94) * (H + 60) - (still ? 0 : t) * (320 + hash(i, 4, 94) * 200)) % (H + 60) + H + 60) % (H + 60) - 30;
    for (let j = 0; j < len; j++) { const y = Math.floor(y0 + j); if (y >= 0 && y < H) FRAME[y * W + x] = j < 2 ? R.haze[7] : R.haze[5]; } }
  // the stones of the eye's mosaic floor, tumbling, rising past (she falls faster): a lit top face (white from above, the sigil's
  // purple inlaid on some) over a thickness lit violet from below
  for (let i = 0; i < FALL.stones; i++) {
    const z = .45 + hash(i, 2, 92) * .9, s = (7 + hash(i, 1, 92) * 15) * z, x = (hash(i, 3, 92) * 1.3 - .15) * W, y = ((hash(i, 4, 92) * (H + 100) - (still ? .5 : t) * 170 * z) % (H + 100) + H + 100) % (H + 100) - 50;
    const a = hash(i, 5, 92) * TAU + (still ? 0 : t) * (hash(i, 6, 92) - .5) * 4, tilt = .35 + .4 * Math.abs(Math.sin(a * .7 + i)), th = Math.max(2, s * .35);
    const ca = Math.cos(a) * s, sa = Math.sin(a) * s, top = [[x - ca, y - sa * tilt], [x - sa, y + ca * tilt], [x + ca, y + sa * tilt], [x + sa, y - ca * tilt]];
    const side = [top[1], top[2], [top[2][0], top[2][1] + th], [top[1][0], top[1][1] + th]], side2 = [top[0], top[1], [top[1][0], top[1][1] + th], [top[0][0], top[0][1] + th]];
    const far = z < .8 ? 1 : 0, inlay = hash(i, 7, 92) < .45, lit = (1 - k * .55) * (.55 + .3 * tilt);
    scan(W, H, side2, (px, py) => { FRAME[py * W + px] = rampAt(R.marble, cl(.12 + (py - y) / (s + th) * .1 + (far ? -.08 : 0)), px, py, .3); });
    scan(W, H, side, (px, py) => { FRAME[py * W + px] = rampAt(R.marble, cl(.24 + (py - y) / (s + th) * .15 - far * .1), px, py, .3); });
    scan(W, H, top, (px, py) => { const u = ((px - x) * Math.cos(a) + (py - y) * Math.sin(a) / tilt) / s, v2 = (-(px - x) * Math.sin(a) + (py - y) * Math.cos(a) / tilt) / s;
      FRAME[py * W + px] = inlay && (Math.abs(u - v2 * .4) < .12 || Math.abs(v2 + .3) < .1) ? R.sigil[far ? 0 : 1] : rampAt(R.marble, cl(lit - far * .25 + (u < -.7 || v2 < -.7 ? .15 : 0) + (hash(px >> 1, py >> 1, i) - .5) * .08), px, py, .4); });
  }
  const sp = STATE.way.fall[still ? 1 : Math.min(3, Math.floor(t * 2.6))], cx = 74 + Math.sin(t * 2.2) * 5, cy = 130 + k * 30;
  for (let q = 1; q < 10; q++) { const ly = cy - sp.ay + sp.lamp.y - q * 3, lx = cx - sp.ax + sp.lamp.x + Math.sin(t * 2.2 - q * .15) * 2; if (ly >= 0 && ly < H && !still) { FRAME[Math.round(ly) * W + Math.round(lx)] = R.warm[q < 3 ? 5 : q < 6 ? 4 : 3]; } }
  lanternGlow(cx - sp.ax + sp.lamp.x, cy - sp.ay + sp.lamp.y, 9, 1); stamp(sp, cx, cy, [0, 0]);
}

// Paint the scene at time t (seconds from its start) into FRAME (indices). Under reduced motion t is snapped to its shot's keyframe
// (the caller asks once a shot) and everything that moves holds.
function paintAt(t, reduced) {
  const i = throneShotAt(t), sh = THRONE_SCENE.shots[i], st = reduced ? sh.key : t - shotStart(i), still = reduced, way = STATE.way;
  const Hs = STATE.H, Ss = STATE.S, Es = STATE.E, Cr = SET_H.crop;
  if (sh.id === "fall") paintFall(st, still);
  else if (sh.id === "land") {
    const crop = blit(Hs, Cr.land[0], Cr.land[1]), land = .18, imp = st - land, shake = !still && imp > 0 && imp < .3 ? Math.round(Math.sin(imp * 70) * 2 * (1 - imp / .3)) : 0;
    if (shake) blit(Hs, Cr.land[0], Cr.land[1] + shake);
    const k = still ? 1 : cl(imp / .9), seq = way.crouch2, sp = imp < 0 ? way.front[1][0] : seq[0], y = imp < 0 ? lerp(Cr.land[1] - 20, SET_H.stand.y, ease(cl(st / land))) : SET_H.stand.y;
    lanternGlow(SET_H.stand.x - sp.ax + sp.lamp.x - crop[0], y - sp.ay + sp.lamp.y - crop[1], 8, .9); stamp(sp, SET_H.stand.x, y, crop);
    rubble(still ? 0 : st, THRONE_SCENE.caps.rubble, 101, crop, 40, 150, 40, SET_H.stand.y + 6, .8);
    dust(st, .55 + .35 * (1 - k), .8, Hs, crop, 230, imp > 0 ? { x: SET_H.stand.x - crop[0], y: SET_H.stand.y - crop[1], r: 6 + easeOut(k) * 70, k: .95 * (1 - k * .5) } : null);
    if (!still) motes(st, THRONE_SCENE.caps.grit, 102, crop, Hs, { n: 14, s: Hs.shaft });
  } else if (sh.id === "rise" || sh.id === "reveal" || sh.id === "pause") {
    let cx, cy, wh, wx, wy, dens, rise = 1;
    if (sh.id === "rise") { const k = st / sh.d; cx = lerp(Cr.rise0[0], Cr.rise0[0] - 4, k); cy = Cr.rise0[1]; wh = 240; wx = cx + 56; wy = cy + 256 + 60; dens = lerp(.95, .7, k); rise = still ? 1 : cl((st - .3) / 1.6); }
    else if (sh.id === "reveal") { const k = still ? 1 : ease(cl(st / (sh.d - .3))); cx = lerp(Cr.reveal0[0], Cr.reveal1[0], k); cy = lerp(Cr.reveal0[1], Cr.reveal1[1], k); wh = lerp(240, 46, easeOut(k)); wx = lerp(cx + 56, SET_H.stand.x, k); wy = lerp(cy + 256 + 60, SET_H.stand.y, k); dens = lerp(.7, .42, k); }
    else { cx = Cr.pause[0] + (still ? 0 : Math.round(st * 1.2)); cy = Cr.pause[1]; wh = 46; wx = SET_H.stand.x; wy = SET_H.stand.y; dens = .4; }
    const crop = blit(Hs, cx, cy); paintOrb(Hs, crop, st, still);
    if (sh.id === "pause" || sh.id === "reveal") rubble(still ? .7 : st + 3, Math.round(THRONE_SCENE.caps.rubble * .6), 111, crop, 52, 92, 16, SET_H.stand.y + 4, .7);
    dust(st + 4, dens * (sh.id === "rise" ? 1 : .9), 1.1, Hs, crop, sh.id === "rise" ? 300 : 250);
    // her: crouched rising (rise), at her size (reveal), cloak rippling (pause)
    let sp; if (sh.id === "rise") sp = way.crouch[Math.min(4, Math.round(rise * 4))]; else { const pair = waySize(wh); sp = pair[still ? 0 : Math.floor(st * 2.6) % 2]; }
    if (sh.id !== "rise") floorPool(wx - crop[0] + sp.lamp.x - sp.ax, wy - crop[1], Math.round(sp.h * .5)); lanternGlow(wx - sp.ax + sp.lamp.x - crop[0], wy - sp.ay + sp.lamp.y - crop[1], Math.max(6, Math.round(sp.h * .12)), .9); stamp(sp, wx, wy, crop);
    if (!still) motes(st + 2, sh.id === "rise" ? 14 : THRONE_SCENE.caps.motes, 112, crop, Hs, { n: 10, s: Hs.shaft });
  } else if (sh.id === "turn" || sh.id === "stand") {
    const Cs = SET_S.crop; let crop;
    if (sh.id === "turn") { const k = still ? 1 : ease(cl(st / sh.d)); crop = blit(Ss, lerp(Cs.turn0[0], Cs.turn1[0], k), 0); stampSet(STATE.sw.seated[still ? 0 : Math.floor(st * 2.5) % 4], crop, Ss); }
    else { crop = blit(Ss, Cs.stand[0], 0); const s = still ? 2.75 : st < .5 ? 0 : st < 1.4 ? (st - .5) / .9 : st < 2.1 ? 1 + (st - 1.4) / .7 : st < 2.35 ? 2 : st < 2.85 ? 2 + (st - 2.35) / .5 : 3;
      stampSet(STATE.sw.rise[nearest(RISE_FRAMES, s)], crop, Ss); }
    paintOrb(Ss, crop, st, still); dust(st + 9, sh.id === "stand" ? .38 : .42, 1, Ss, crop, 250); if (!still) motes(st, 24, 121, crop, Ss, null);
  } else if (sh.id === "gaze") {
    const crop = blit(Es, 0, 0); stampSet(STATE.sw.eye[still ? 0 : Math.floor(st * 2.2) % 4], crop, Es); dust(st + 13, .3, 1.2, Es, crop, 300); if (!still) motes(st, 20, 131, crop, Es, null);
  }
  if (!reduced) { // the white it comes out of, the white it goes back into
    if (t < THRONE_SCENE.fadeIn) fadeFrame(1 - t / THRONE_SCENE.fadeIn, true);
    if (t > THRONE_TOTAL - THRONE_SCENE.fadeOut) fadeFrame(cl((t - (THRONE_TOTAL - THRONE_SCENE.fadeOut)) / THRONE_SCENE.fadeOut), true);
  }
}
// Paint time t into `target` ({ width, height, data } at 144 x 256). Options: reducedMotion (the shot's calm still). Builds whatever
// is not built yet (callers that care about the budget step the build first: throneBuildStep). Returns the target.
export function renderThrone(t, target, opts = {}) {
  if (!target || target.width !== W || target.height !== H) throw new Error(`throne: target must be ${W}x${H}`);
  if (!STATE.done) throneBuild();
  paintAt(Math.max(0, Math.min(THRONE_TOTAL - 1e-6, t)), !!opts.reducedMotion);
  const out = new Uint32Array(target.data.buffer, target.data.byteOffset, W * H); for (let p = 0; p < W * H; p++) out[p] = PAL32[FRAME[p]];
  return target;
}
// The frame's palette indices (tests: determinism, the palette, the stills).
export function throneFrameIndices() { return FRAME; }
// The step a time falls on: 15 a second, or under reduced motion one per shot (the player repaints only when it changes).
export function throneStep(t, reduced) { return reduced ? `k${throneShotAt(t)}` : Math.floor(t * THRONE_SCENE.fps); }

// ------------------------------------------------------------------------------------------------ the player (DOM)
// Play the scene on a canvas over the paused game: builds in slices on the frames it does not paint, paints at 15 steps a second (once a
// shot under reduced motion), scaled up by a whole number with no smoothing, letterboxed in black. skip() ends it (the caller lets a
// tap through after THRONE.skipAfter). onEnd once. Returns { stop, skip, get time }.
export function playThroneScene(canvas, { reducedMotion = false, onEnd = () => {}, raf = null } = {}) {
  const g = canvas.getContext("2d"), img = g.createImageData(W, H), off = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(W, H) : Object.assign(document.createElement("canvas"), { width: W, height: H }), og = off.getContext("2d");
  const rf = raf || (typeof requestAnimationFrame === "function" ? requestAnimationFrame : (fn) => setTimeout(() => fn(Date.now()), 16)), caf = raf ? () => {} : typeof cancelAnimationFrame === "function" ? cancelAnimationFrame : clearTimeout;
  let t0 = null, last = null, done = false, id = 0, now = 0;
  const finish = () => { if (done) return; done = true; caf(id); throneRelease(); onEnd(); };
  function draw() {
    renderThrone(now, img, { reducedMotion }); og.putImageData(img, 0, 0);
    const Wc = canvas.width, Hc = canvas.height, s = Math.max(1, Math.floor(Math.min(Wc / W, Hc / H))), dw = W * s, dh = H * s;
    g.imageSmoothingEnabled = false; g.fillStyle = "#000"; g.fillRect(0, 0, Wc, Hc); g.drawImage(off, Math.floor((Wc - dw) / 2), Math.floor((Hc - dh) / 2), dw, dh);
  }
  function tick(ms) {
    if (done) return; if (t0 === null) t0 = ms;
    // the first shot needs only the fall's painting: everything else builds in slices while it plays (the clock waits if not ready)
    const built = throneBuildStep();
    let tt = (ms - t0) / 1000; if (!built && tt > THRONE_SCENE.shots[0].d - .05) { t0 = ms - (THRONE_SCENE.shots[0].d - .05) * 1000; tt = THRONE_SCENE.shots[0].d - .05; }
    if (tt >= THRONE_TOTAL) { finish(); return; }
    now = tt; const step = throneStep(tt, reducedMotion);
    if (step !== last && (built || throneShotAt(tt) === 0) && (built || STATE.way)) { last = step; draw(); }
    id = rf(tick);
  }
  id = rf(tick);
  return { stop() { if (done) return; done = true; caf(id); throneRelease(); }, skip: finish, get time() { return now; } };
}
// The painter's parts, for tests and tuning.
export const THRONE_INTERNALS = f({ field, camera, paintSwordsman: (F, C, s, wind) => run(paintSwordsman(F, C, s, wind)), paintWayfarer, paintThrone: (F, C, seed) => run(paintThrone(F, C, seed)), poseAt, materials: MAT.length - 1 });
