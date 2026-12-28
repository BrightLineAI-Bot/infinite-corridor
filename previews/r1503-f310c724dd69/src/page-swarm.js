// A morph-target swarm (2026-12-28; first for the Errata, errata.ts, the boss catalogue's W3: "the morph-target swarm renderer, which
// later bosses can reuse"). A fixed pool of N cards in flat typed arrays (made once: createSwarm), each with a position, a velocity, a
// target and a spin. A shape is a fixed list of N target points in a canonical frame (+x forward, +y left, +z up; tiles), computed once
// at load (defineShape); a frame aims a run of the cards at a shape (aimShape: turned by a heading, scaled and placed), at a line
// (aimLine), a ring (aimRing) or a small cloud (aimBlob), and steps them all toward their targets (stepSwarm: a damped spring, a
// flutter, a spin). Every card's place in a shape is spread by a stride (`order`), so any share of the pool (a quality tier's, a group's)
// still reads as the whole shape. Nothing is allocated after createSwarm; no Math.random (the flutter is a fixed function of the card and
// the clock). Presentation only: nothing here decides a hit.
export const SWARM_VERSION = 1;
const TAU = Math.PI * 2;

// The card that takes shape point k of the natural order: a stride coprime with n, so every prefix and every residue class is spread.
export function strideOrder(n, stride) { const o = new Uint16Array(n); for (let i = 0; i < n; i++) o[i] = (i * stride) % n; return o; }
// A shape: fn(k, n, out) writes natural point k (0..n-1) into out[0..2]; stored by card (card i takes point order[i]).
export function defineShape(n, order, fn) {
  const pts = new Float32Array(n * 3), q = [0, 0, 0];
  for (let i = 0; i < n; i++) { fn(order[i], n, q); pts[i * 3] = q[0]; pts[i * 3 + 1] = q[1]; pts[i * 3 + 2] = q[2]; }
  return pts;
}
export function createSwarm(n) {
  return { v: SWARM_VERSION, n, pos: new Float32Array(n * 3), vel: new Float32Array(n * 3), tgt: new Float32Array(n * 3), spin: new Float32Array(n), held: new Uint8Array(n), t: 0 };
}
// Every card at once to (x, y, z) spread by a shape (a first sight, a reload): no flight in.
export function placeSwarm(sw, shape, x, y, z, scale = 1) { for (let i = 0; i < sw.n; i++) { const o = i * 3; sw.pos[o] = sw.tgt[o] = x + shape[o] * scale; sw.pos[o + 1] = sw.tgt[o + 1] = y + shape[o + 1] * scale; sw.pos[o + 2] = sw.tgt[o + 2] = z + shape[o + 2] * scale; sw.vel[o] = sw.vel[o + 1] = sw.vel[o + 2] = 0; sw.held[i] = 0; } }
// Cards [from, to) at a shape, turned by `heading` (radians about z), scaled by sx (forward and side) and sz (up), placed at (x, y, z).
// A held card (sw.held[i]: one lying shed on the ground) keeps its own target.
export function aimShape(sw, shape, from, to, x, y, z, heading = 0, sx = 1, sz = sx) {
  const c = Math.cos(heading), s = Math.sin(heading), T = sw.tgt;
  for (let i = from; i < to; i++) { if (sw.held[i]) continue; const o = i * 3, px = shape[o] * sx, py = shape[o + 1] * sx; T[o] = x + px * c - py * s; T[o + 1] = y + px * s + py * c; T[o + 2] = z + shape[o + 2] * sz; }
}
// Cards [from, to) evenly along the line (x0, y0, z0) to (x1, y1, z1), `rise` tiles stacked up across it (a blade's edge).
export function aimLine(sw, from, to, x0, y0, z0, x1, y1, z1, rise = 0) {
  const n = Math.max(1, to - from), T = sw.tgt;
  for (let i = from; i < to; i++) { if (sw.held[i]) continue; const k = n > 1 ? (i - from) / (n - 1) : .5, o = i * 3, h = ((i * 7) % 3) / 2; T[o] = x0 + (x1 - x0) * k; T[o + 1] = y0 + (y1 - y0) * k; T[o + 2] = z0 + (z1 - z0) * k + rise * h; }
}
// Cards [from, to) stacked round a ring of radius r about (x, y), from z0 to z1, leaving out `gap` radians either side of heading gapA.
export function aimRing(sw, from, to, x, y, r, gapA, gap, z0, z1, layers = 3) {
  const n = Math.max(1, to - from), per = Math.max(1, Math.ceil(n / layers)), span = TAU - 2 * gap, T = sw.tgt;
  for (let i = from; i < to; i++) { if (sw.held[i]) continue; const j = i - from, layer = Math.floor(j / per), k = (j % per + .5) / per, a = gapA + gap + span * k, o = i * 3;
    T[o] = x + Math.cos(a) * r; T[o + 1] = y + Math.sin(a) * r; T[o + 2] = z0 + (z1 - z0) * (layers > 1 ? layer / (layers - 1) : .5); }
}
// Cards [from, to) in a small cloud of radius r round (x, y, z) (the shape's points squeezed), turning at `heading`.
export function aimBlob(sw, shape, from, to, x, y, z, r, heading = 0) { aimShape(sw, shape, from, to, x, y, z, heading, r, r * .7); }
// Cards [from, to) to rest on the ground near where each one is, `spread` tiles out (a hashed offset per card): they lie there, held.
export function shedCards(sw, from, to, spread, seed = 0) {
  for (let i = from; i < to; i++) { if (sw.held[i]) continue; const o = i * 3, a = ((i * 2654435761 + seed) >>> 0) % 6283 / 1000, d = spread * (.35 + ((i * 40503 + seed) >>> 0) % 1000 / 1540);
    sw.tgt[o] = sw.pos[o] + Math.cos(a) * d; sw.tgt[o + 1] = sw.pos[o + 1] + Math.sin(a) * d; sw.tgt[o + 2] = .03; sw.held[i] = 1; }
}
// One card's target (a card thrown, pinned or pasted somewhere of its own).
export function aimCard(sw, i, x, y, z) { if (i < 0 || i >= sw.n) return; const o = i * 3; sw.tgt[o] = x; sw.tgt[o + 1] = y; sw.tgt[o + 2] = z; sw.held[i] = 0; }
// Cards [from, to) (or the listed ones) close on their targets at once, without the spring's lag: a fast shape (a whirl, a swing, a throw)
// whose cards must keep up. `k` (0..1) of the way this frame; their velocity is spent (the spring then holds them).
export function followCards(sw, from, to, k) { for (let i = from; i < to; i++) { if (sw.held[i]) continue; const o = i * 3; for (let c = 0; c < 3; c++) { sw.pos[o + c] += (sw.tgt[o + c] - sw.pos[o + c]) * k; sw.vel[o + c] = 0; } } }
export function followCard(sw, i, k) { if (i >= 0 && i < sw.n) followCards(sw, i, i + 1, k); }
export function releaseCards(sw, from, to) { for (let i = from; i < to; i++) sw.held[i] = 0; }
export function heldCount(sw, from, to) { let n = 0; for (let i = from; i < to; i++) if (sw.held[i]) n++; return n; }
// A blow's push: every card within `radius` of (x, y) is thrown outward at `power` tiles a second (a scatter).
export function kickSwarm(sw, x, y, radius, power) {
  for (let i = 0; i < sw.n; i++) { if (sw.held[i]) continue; const o = i * 3, dx = sw.pos[o] - x, dy = sw.pos[o + 1] - y, d = Math.sqrt(dx * dx + dy * dy); if (d > radius || d < 1e-4) continue;
    const k = power * (1 - d / radius) / d; sw.vel[o] += dx * k; sw.vel[o + 1] += dy * k; sw.vel[o + 2] += power * .3 * (1 - d / radius); }
}
// One step: each card springs toward its target (`pull`, damped by `damp` a second), plus a flutter (`flutter` tiles, a fixed function of
// the card and the clock) and a spin (`spin` radians a second, faster in flight). A held card settles and lies still. `P` is a data row
// (errata.ts ERRATA_SWARM); `reduce`: reduced motion (no flutter, `reduceSpin` of the spin); `calm` scales the flutter (a held shape).
export function stepSwarm(sw, dt, P, reduce = false, calm = 1) {
  if (!(dt > 0)) return; dt = Math.min(dt, .1); sw.t += dt; const t = sw.t, k = P.pull * dt, damp = Math.max(0, 1 - P.damp * dt), fl = reduce ? 0 : P.flutter * calm, sp = P.spin * (reduce ? P.reduceSpin : 1);
  const X = sw.pos, V = sw.vel, T = sw.tgt;
  for (let i = 0; i < sw.n; i++) { const o = i * 3, held = sw.held[i];
    const fx = held ? 0 : fl * Math.sin(t * 2.1 + i * 1.7), fy = held ? 0 : fl * Math.cos(t * 1.7 + i * 2.3), fz = held ? 0 : fl * .6 * Math.sin(t * 2.9 + i * .9);
    V[o] = (V[o] + (T[o] + fx - X[o]) * k) * damp; V[o + 1] = (V[o + 1] + (T[o + 1] + fy - X[o + 1]) * k) * damp; V[o + 2] = (V[o + 2] + (T[o + 2] + fz - X[o + 2]) * k) * damp;
    X[o] += V[o] * dt; X[o + 1] += V[o + 1] * dt; X[o + 2] += V[o + 2] * dt; if (X[o + 2] < 0) { X[o + 2] = 0; V[o + 2] = 0; }
    if (held && X[o + 2] < .05) { sw.spin[i] *= Math.max(0, 1 - 4 * dt); continue; }
    const fast = Math.min(3, Math.abs(V[o]) + Math.abs(V[o + 1]) + Math.abs(V[o + 2])); sw.spin[i] = (sw.spin[i] + dt * sp * (.6 + (i % 7) / 7 + fast)) % (TAU * 8); }
}
// The cards' bounds (for a camera test or a check): [minX, minY, maxX, maxY] into `out`.
export function swarmBounds(sw, out) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < sw.n; i++) { const x = sw.pos[i * 3], y = sw.pos[i * 3 + 1]; if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; } out[0] = a; out[1] = b; out[2] = c; out[3] = d; return out; }
