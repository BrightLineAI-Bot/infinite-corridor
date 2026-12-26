// Viscera Spikes in Close View (ascetic-headdress.ts holds the rules, ASCETIC.spikes, and the Standard View's drawing, drawSpike).
// Bake-once meshes, a fixed pool of effect slots filled each frame under a per-tier triangle budget (as trephining-blade-cv.ts),
// and the writer into Close View's model stream. Nothing here allocates per frame.
//
// THE SPIKE (an original design, Tim 2026-12-24: "viscera spikes shooting up out of the ground... curving into enemies"): a
// five-sided shaft of crimson flesh, darker on alternate faces like wet muscle, narrowing up its length into a pale bone point with
// a ridged collar where flesh gives way to bone. A spike that struck where it rose stands up through its foe with a slight lean; one
// that curved arcs out of the ground and over into the foe it found, built from `bend` straight pieces along the arc. Round its root
// `side` shorter spikes splay out, and the floor splits into a dark stain lit by its veins (the floor pass draws the split itself:
// drawAsceticEffects with `floor`). It thrusts up, holds and sinks as the Standard View's does (ASCETIC_LOOK.spike).
// Reduced motion: the spikes stand at their full height without the thrust or sink, no side spikes, fewer slots.
import { ASCETIC, ASCETIC_LOOK } from './ascetic-headdress.js?v=r1452-5d1ae7421eba';

const f = Object.freeze;
const hexRgb = (h) => { const n = parseInt(String(h).slice(1), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const L = ASCETIC.look;
export const SPIKE_CV = f({
  closeViewDy: .37, // actors stand at y + .82 in Close View, the rules' centre is y + .45 (as trephining-blade-cv.ts)
  slots: 64, reduced: 24,
  budget: f({ full: 900, balanced: 600, low: 320 }),
  // the main spike: `height` tiles up through its foe (its body's middle at `foeZ`), `lean` tiles off upright; a curved one arcs
  // `arc` tiles above the straight line from its root to the foe, in `bend` pieces; `radius` at its root (tiles)
  main: f({ height: 1.7, foeZ: .75, lean: .22, arc: .8, bend: 3, radius: .16 }),
  side: f({ n: 3, height: .85, reach: .3, splay: .38, radius: .09 }),
  colors: f({ flesh: hexRgb(L.crimson), dark: hexRgb(L.sinew), lit: hexRgb(L.blood), bone: hexRgb(L.bone), boneDark: hexRgb(L.boneDark), vein: hexRgb(L.vein) }),
});
const C = SPIKE_CV.colors;

// ---------------------------------------------------------------- meshes (9 floats a vertex: position, normal, rgb), +Z along the piece
function tri(o, a, b, c, col) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (!(l > 1e-12)) return; nx /= l; ny /= l; nz /= l;
  for (const p of [a, b, c]) o.push(p[0], p[1], p[2], nx, ny, nz, col[0], col[1], col[2]); }
const ring = (n, r, z, turn = 0) => Array.from({ length: n }, (_, i) => { const a = (i + turn) / n * Math.PI * 2; return [Math.cos(a) * r, Math.sin(a) * r, z]; });
// a flesh piece: unit length, radius 1 at its root to `top` at its end (10 triangles), faces alternating flesh and dark
function fleshPiece(top) { const o = [], n = 5, A = ring(n, 1, 0), B = ring(n, top, 1, .5);
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, col = i % 2 ? C.dark : C.flesh; tri(o, A[i], A[j], B[i], col); tri(o, A[j], B[j], B[i], i % 2 ? C.flesh : C.lit); }
  return o; }
// the bone point: a ridged collar (5) and the point (5), unit length from radius 1
function bonePiece() { const o = [], n = 5, A = ring(n, 1, 0), K = ring(n, 1.18, .12, .5), P = [0, 0, 1];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; tri(o, A[i], A[j], K[i], C.boneDark); tri(o, K[i], K[(i + 1) % n], P, i % 2 ? C.boneDark : C.bone); }
  return o; }
const FORMS = f({ flesh: [fleshPiece(.72), false], fleshTop: [fleshPiece(.55), false], bone: [bonePiece(), false] });
export const SPIKE_EFFECT_MODELS = f(Object.fromEntries(Object.entries(FORMS).map(([k, v]) => [k, Float32Array.from(v[0])])));
const GLOW = f(Object.fromEntries(Object.entries(FORMS).map(([k, v]) => [k, v[1]])));
export const spikeEffectTriangles = (kind) => (SPIKE_EFFECT_MODELS[kind] ? SPIKE_EFFECT_MODELS[kind].length / 27 : 0);
export const spikeEffectBudget = (tier) => SPIKE_CV.budget[tier] ?? SPIKE_CV.budget.balanced;
export const SPIKE_EFFECT_TRIANGLES = SPIKE_CV.budget.full;
// The pool (fixed): each slot one piece placed at (x, y, z), its +Z turned along (yaw, pitch), radius `scale`/`sx`, length `sz`.
export const SPIKE_EFFECT_SLOTS = f(Array.from({ length: SPIKE_CV.slots }, () => ({ kind: 'flesh', x: 0, y: 0, z: 0, yaw: 0, pitch: 0, scale: 1, sx: 1, sz: 1, alpha: 1 })));

const PLAN = { n: 0, tri: 0, max: 0, budget: 0 };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const x = clamp((v - a) / (b - a)); return x * x * (3 - 2 * x); };
const easeBack = (v) => { const x = clamp(v), c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
function put(kind, x, y, z) { const P = PLAN; if (P.n >= P.max || !Number.isFinite(x + y + z)) return null; const t = spikeEffectTriangles(kind); if (!t || P.tri + t > P.budget) return null;
  const S = SPIKE_EFFECT_SLOTS[P.n++]; P.tri += t; S.kind = kind; S.x = x; S.y = y; S.z = z; S.yaw = 0; S.pitch = 0; S.scale = 1; S.sx = 1; S.sz = 1; S.alpha = 1; return S; }
// One straight piece from (x0, y0, z0) to (x1, y1, z1), radius r at its root.
function piece(kind, x0, y0, z0, x1, y1, z1, r, alpha) {
  const dx = x1 - x0, dy = y1 - y0, dz = z1 - z0, h = Math.hypot(dx, dy), len = Math.hypot(h, dz); if (!(len > 1e-4) || !(r > 0)) return null;
  const S = put(kind, x0, y0, z0); if (!S) return null; S.yaw = Math.atan2(dy, dx); S.pitch = -Math.atan2(h, dz); S.scale = r; S.sx = r; S.sz = len; S.alpha = alpha; return S;
}
// A spike from its root (x, y, floor) to its tip, bending through (mx, my, mz) in `n` pieces: flesh, then the bone point.
function bez(t, a, b, c) { const u = 1 - t; return u * u * a + 2 * u * t * b + t * t * c; }
function spike(x, y, mx, my, mz, tx, ty, tz, r, n, alpha) {
  let px = x, py = y, pz = 0, rr = r;
  for (let i = 1; i <= n; i++) { const t = i / n, qx = bez(t, x, mx, tx), qy = bez(t, y, my, ty), qz = bez(t, 0, mz, tz);
    const last = i === n, kind = last ? 'bone' : i === n - 1 ? 'fleshTop' : 'flesh';
    if (!piece(kind, px, py, pz, qx, qy, qz, rr, alpha)) return false; rr *= kind === 'flesh' ? .72 : .55; px = qx; py = qy; pz = qz; }
  return true;
}
// Fill the pool for this frame. Returns how many slots are set (SPIKE_EFFECT_SLOTS[0..n)).
export function spikeEffectPlan(game, reduce = false, tier = 'balanced') {
  PLAN.n = 0; PLAN.tri = 0; PLAN.max = reduce ? SPIKE_CV.reduced : SPIKE_CV.slots; PLAN.budget = spikeEffectBudget(tier);
  const K = game?.ascetic; if (!K?.spikes) return 0;
  const P = ASCETIC_LOOK.spike, M = SPIKE_CV.main, Sd = SPIKE_CV.side;
  for (const f of K.spikes) { if (!(f.life > 0)) continue;
    const k = reduce ? .35 : 1 - f.life / f.max, rise = reduce ? 1 : easeBack((k - P.crack * .5) / P.thrust) * (1 - smooth(P.sink, 1, k)), alpha = 1 - smooth(.85, 1, k);
    if (!(rise > .02)) continue;
    const off = f.n ? .3 : 0, bx = f.x + Math.cos(f.n * 2.1 + 1) * off, by = f.y + Math.sin(f.n * 2.1 + 1) * off, ex = f.tx, ey = f.ty, a = f.seq * 1.3; // a release's later spikes rise a little apart
    if (f.curve) { // out of the ground and over into the foe it found
      const tx = bx + (ex - bx) * rise, ty = by + (ey - by) * rise, tz = M.foeZ * rise, mz = (M.foeZ + M.arc) * rise;
      if (!spike(bx, by, (bx + tx) / 2, (by + ty) / 2, mz, tx, ty, tz, M.radius, M.bend, alpha)) break;
    } else { // straight up through the foe, leaning a little
      const H = M.height * rise, lx = Math.cos(a) * M.lean * rise, ly = Math.sin(a) * M.lean * rise;
      if (!spike(bx, by, bx + lx * .3, by + ly * .3, H * .5, bx + lx, by + ly, H, M.radius, 3, alpha)) break;
    }
    if (!reduce) for (let i = 0; i < Sd.n; i++) { const b = a + i * 2.1, ox = bx + Math.cos(b) * Sd.reach, oy = by + Math.sin(b) * Sd.reach, h = Sd.height * rise * (.8 + .2 * i);
      if (!spike(ox, oy, ox + Math.cos(b) * Sd.splay * .3, oy + Math.sin(b) * Sd.splay * .3, h * .5, ox + Math.cos(b) * Sd.splay, oy + Math.sin(b) * Sd.splay, h, Sd.radius, 2, alpha)) break; }
  }
  return PLAN.n;
}
// One slot into Close View's model stream (MODEL_FLOATS 10: position, normal, rgb, alpha; +2 lit from within), as trephining-blade-cv.ts.
export function writeSpikeEffectSlot(out, offset, end, S) {
  const m = SPIKE_EFFECT_MODELS[S.kind]; if (!m || !Number.isSafeInteger(offset) || offset < 0 || offset + m.length / 9 * 10 > Math.min(end, out.length)) return offset;
  if (!Number.isFinite(S.x + S.y + S.z + S.yaw + S.pitch + S.scale + S.sx + S.sz + S.alpha) || !(S.scale > 0) || !(S.sx > 0) || !(S.sz > 0)) return offset;
  const cy = Math.cos(S.yaw), sy = Math.sin(S.yaw), cp = Math.cos(S.pitch), sp = Math.sin(S.pitch), glow = GLOW[S.kind] ? 2 : 0, a = clamp(S.alpha);
  for (let i = 0; i < m.length; i += 9) {
    const lx = m[i] * S.sx, ly = m[i + 1] * S.scale, lz = m[i + 2] * S.sz, px = lx * cp - lz * sp, pz = lx * sp + lz * cp;
    out[offset++] = S.x + px * cy - ly * sy; out[offset++] = S.y + px * sy + ly * cy; out[offset++] = S.z + pz;
    const nx0 = m[i + 3] / S.sx, ny0 = m[i + 4] / S.scale, nz0 = m[i + 5] / S.sz, nx = nx0 * cp - nz0 * sp, nz = nx0 * sp + nz0 * cp, wx = nx * cy - ny0 * sy, wy = nx * sy + ny0 * cy, l = Math.hypot(wx, wy, nz) || 1;
    out[offset++] = wx / l; out[offset++] = wy / l; out[offset++] = nz / l; out[offset++] = m[i + 6]; out[offset++] = m[i + 7]; out[offset++] = m[i + 8]; out[offset++] = glow + a;
  }
  return offset;
}
