// The Blood Bus in Close View (blood-bus.ts, blood-bus-hooks.ts): a 3D bus written into Close View's model stream, and its effects
// in the decal pass. Four segments built once (the cab with its windscreen, bumper and headlights; two middle segments; the rear
// with its tail lights), yellow, a black glass band, black wheels, and BLOOD on both sides in blood red, laid so it reads left to
// right from either side. Rigid, the segments abut and it is one bus; climbing they part along its trail, pitch with the ground
// and stand on jointed legs, a centipede over the obstacle; over a chasm two insect wings unfold from the second segment's roof
// and beat (held still under Reduced Motion), and fold away after. Its decals: the reddened water and the wake (a blended tint),
// its path ahead and the eruptions' marks (the red danger mark), and in light its headlights, the foes' blood shields and the
// bursts. Everything is written into the caller's buffers from fixed scratch: nothing is allocated per frame.
import { MESH_FLOATS, part, box, membrane, hypot2 } from "./close-view-mesh.ts";
import { BLOOD_BUS, BLOOD_EMPOWER, SECTION } from "./blood-bus.ts";
import { bloodBusView, bloodWaterShare } from "./blood-bus-hooks.ts";
import { bloodWaterTile } from "./blood-bus.ts";

const FLOATS = 10, LIT = 2; // close-view-models.ts MODEL_FLOATS and LIT_ALPHA
const f = Object.freeze;
// In tiles: x forward, y to its side, z up from the road.
export const BLOOD_BUS_MODEL = f({
  seg: BLOOD_BUS.body.seg, half: .64, z0: .32, z1: 1.32, glass: 1.84, roof: 2.04, wheel: f({ r: .25, w: .07 }),
  colours: f({ yellow: 0xf2c418, roof: 0xf7d64a, glass: 0x1b1d22, wheel: 0x141414, bumper: 0x262626, head: 0xfff4c8, tail: 0xd8180e, letter: 0xb0000f, leg: 0x3a0d10, wing: 0xd9e4d2 }),
  letters: f({ z0: .56, z1: 1.18, w: .3, gap: .08, margin: .06 }),
  leg: f({ hip: .55, side: .7, reach: 1.15, sides: 3, r: .05 }),
  wing: f({ root: 2.06, span: 1.9, chord: 1.1 }),
  pitch: .32, // the most a segment noses up or down (radians)
  crouch: .4, // climbing, the body crouches this share lower: a centipede's
  joint: 2.6, // a joint between parted segments, this many times a leg's thickness
  levelZ: 1.2, // Close View's height of one level (close-view-outdoor.ts OUTDOOR.terrain.level)
});
const M = BLOOD_BUS_MODEL, C = M.colours;
const block = (x, y, z, hx, hy, hz, c) => part(box, x, y, z, hx * Math.SQRT2, hy * Math.SQRT2, hz, c);
// A quad on a side (plane y = Y, facing out toward sign(Y)): x from x0 to x1, z from z0 to z1.
function sideQuad(Y, x0, x1, z0, z1, c) {
  const s = Y > 0 ? 1 : -1, a = [x0, Y, z0], b = [x1, Y, z0], cc = [x1, Y, z1], d = [x0, Y, z1];
  return part(s > 0 ? [[a, cc, b], [a, d, cc]] : [[a, b, cc], [a, cc, d]], 0, 0, 0, 1, 1, 1, c);
}
const frontQuad = (X, y0, y1, z0, z1, c) => { const a = [X, y0, z0], b = [X, y1, z0], cc = [X, y1, z1], d = [X, y0, z1]; return part(X > 0 ? [[a, b, cc], [a, cc, d]] : [[a, cc, b], [a, d, cc]], 0, 0, 0, 1, 1, 1, c); };
// The glyphs (u right, v up, in a unit cell): strokes as [u0, v0, u1, v1].
const GLYPHS = f({
  B: [[0, 0, .28, 1], [0, .86, .82, 1], [0, .43, .78, .57], [0, 0, .84, .14], [.7, .57, .98, .86], [.74, .14, 1, .43]],
  L: [[0, 0, .28, 1], [0, 0, 1, .16]],
  O: [[0, 0, .28, 1], [.72, 0, 1, 1], [.2, .84, .8, 1], [.2, 0, .8, .16]],
  D: [[0, 0, .28, 1], [0, .84, .72, 1], [0, 0, .72, .16], [.72, .16, 1, .84]],
});
// Which letters each segment carries (by reading order: first segment, second, third), and their segments counted from the cab.
const WORD = f([["B", "L"], ["O", "O"], ["D"]]);
function letters(seg, side) { // seg 1..3; side +1 (+y) or -1 (-y)
  // Model +y is the bus's right (world y runs south: close-view.ts's frame). Read from its left side (-y) the word runs cab to tail;
  // from its right side (+y), tail to cab. Checked in Close View screenshots from both sides.
  const order = side < 0 ? seg - 1 : 3 - seg, word = WORD[order], L = M.letters, out = [], Y = side * (M.half + .006);
  const dir = side < 0 ? -1 : 1, start = -dir * (M.seg / 2 - L.margin); // where reading starts in the segment, and which way it goes
  word.forEach((ch, k) => { const u0 = k * (L.w + L.gap);
    for (const [a, b, c, d] of GLYPHS[ch]) { const xa = start + dir * (u0 + a * L.w), xb = start + dir * (u0 + c * L.w); out.push(sideQuad(Y, Math.min(xa, xb), Math.max(xa, xb), L.z0 + b * (L.z1 - L.z0), L.z0 + d * (L.z1 - L.z0), C.letter)); } });
  return out;
}
function segmentParts(i) { // [part, lit]
  const h = M.seg / 2, W = M.half, p = [
    [block(0, 0, (M.z0 + M.z1) / 2, h, W, (M.z1 - M.z0) / 2, C.yellow), 0],
    [block(0, 0, (M.z1 + M.glass) / 2, h * .98, W * .97, (M.glass - M.z1) / 2, C.glass), 0],
    [block(0, 0, (M.glass + M.roof) / 2, h, W + .02, (M.roof - M.glass) / 2, i === 0 ? C.roof : C.yellow), 0],
    [block(0, W + M.wheel.w, M.wheel.r, M.wheel.r, M.wheel.w, M.wheel.r, C.wheel), 0], [block(0, -W - M.wheel.w, M.wheel.r, M.wheel.r, M.wheel.w, M.wheel.r, C.wheel), 0],
  ];
  for (const side of [1, -1]) for (const x of [-h * .34, h * .34]) p.push([sideQuad(side * (W * .97 + .004), x - .03, x + .03, M.z1, M.glass, C.yellow), 0]); // the window pillars
  if (i === 0) p.push([block(h + .05, 0, .38, .06, W * .95, .1, C.bumper), 0], [frontQuad(h + .002, -W * .9, -W * .55, .55, .72, C.head), 1], [frontQuad(h + .002, W * .55, W * .9, .55, .72, C.head), 1]);
  if (i === 3) p.push([block(-h - .05, 0, .38, .06, W * .95, .1, C.bumper), 0], [frontQuad(-h - .002, -W * .9, -W * .62, .6, .78, C.tail), 1], [frontQuad(-h - .002, W * .62, W * .9, .6, .78, C.tail), 1]);
  if (i > 0) for (const q of [...letters(i, 1), ...letters(i, -1)]) p.push([q, 0]);
  return p;
}
// Baked once: each segment's raw mesh (MESH_FLOATS), and which vertices are lit from within (the lights).
function bake(parts) { let n = 0; for (const [q] of parts) n += q.mesh.length; const out = new Float32Array(n), lit = new Uint8Array(n / MESH_FLOATS); let o = 0;
  for (const [q, l] of parts) { out.set(q.mesh, o); for (let i = o; i < o + q.mesh.length; i += MESH_FLOATS) { out[i] += q.px; out[i + 2] += q.pz; } /* part() writes about its pivot */ if (l) lit.fill(1, o / MESH_FLOATS, (o + q.mesh.length) / MESH_FLOATS); o += q.mesh.length; }
  return { mesh: out, lit }; }
const SEGS = [0, 1, 2, 3].map((i) => bake(segmentParts(i)));
const tris = (m) => m.mesh.length / MESH_FLOATS / 3;
const WING_TRIS = 2 * 2 * 3, LEG_TRIS = 4 * 2 * 2 * M.leg.sides * 2 + 3 * M.leg.sides * 2; // the legs, and the three joints between the parted segments
export const BLOOD_BUS_TRIANGLES = SEGS.reduce((n, m) => n + tris(m), 0) + WING_TRIS + LEG_TRIS; // the room Close View reserves (close-view.ts MODEL_STATE.vertices)
export const bloodBusTriangles = () => ({ body: SEGS.reduce((n, m) => n + tris(m), 0), wings: WING_TRIS, legs: LEG_TRIS, total: BLOOD_BUS_TRIANGLES, letters: SEGS.reduce((n, m, i) => n + (i ? 2 * WORD[i - 1].reduce((k, ch) => k + GLYPHS[ch].length * 2, 0) : 0), 0) });

// This frame's placement (filled by bloodBusCloseFrame): per segment its origin, forward (F), side (S) and up (U) axes.
const V = { on: false, alpha: 1, n: 0, seg: new Float64Array(4 * 12), z: new Float64Array(4), wings: 0, flap: 0, climb: 0, legPhase: 0, reduce: false, legs: new Float64Array(8 * 9), joints: new Float64Array(3 * 6), sq: .5 };
for (const k of ["alpha", "wings", "flap", "climb", "legPhase", "sq"]) { const v = V[k]; V[k] = .5; V[k] = v; } // double fields from the start (no boxed number a frame)
export const bloodBusCloseState = () => V;
export function bloodBusCloseFrame(g, surfaceZ, now, reduce) {
  V.on = false; const R = bloodBusView(g); if (!R?.on || g.area !== "overworld") return false;
  const L = M.levelZ, S = R.segs; V.reduce = !!reduce; V.wings = R.wings; V.climb = R.climb; V.flap = reduce ? 1.1 : R.flap; V.legPhase = reduce ? 0 : (g.save?.playSeconds || 0) * 6;
  for (let i = 0; i < 4; i++) { const x = S[i * 4], y = S[i * 4 + 1], gz = Number(surfaceZ(g.map, x, y)) || 0; V.z[i] = Math.max(gz + (R.wings > .05 ? 0 : .02), S[i * 4 + 2] * L); }
  for (let i = 0; i < 4; i++) {
    const o = i * 12, yaw = S[i * 4 + 3], a = i > 0 ? i - 1 : i, b = i < 3 ? i + 1 : i, dz = V.z[a] - V.z[b], dx = hypot2(S[a * 4] - S[b * 4], S[a * 4 + 1] - S[b * 4 + 1]) || 1, pitch = Math.max(-M.pitch, Math.min(M.pitch, Math.atan2(dz, dx))) * Math.min(1, .25 + R.climb);
    const c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    V.seg[o] = S[i * 4]; V.seg[o + 1] = S[i * 4 + 1]; V.seg[o + 2] = V.z[i];
    V.seg[o + 3] = c * cp; V.seg[o + 4] = s * cp; V.seg[o + 5] = sp; // F
    V.seg[o + 6] = -s; V.seg[o + 7] = c; V.seg[o + 8] = 0; // S
    V.seg[o + 9] = -c * sp; V.seg[o + 10] = -s * sp; V.seg[o + 11] = cp; // U
  }
  V.sq = 1 - M.crouch * R.climb; V.alpha = 1; V.on = true; poseLegs(g, surfaceZ); poseJoints(); return true;
}
// Scratch, so the hot helpers take only whole numbers (a double passed to a call that is not inlined is boxed): LP a model point,
// TRI one triangle's three points, its normal, colour and alpha.
const LP = new Float64Array(3), TRI = new Float64Array(16);
function worldOf(o, out, k) { const Q = V.seg, x = LP[0], y = LP[1], z = LP[2]; out[k] = Q[o] + x * Q[o + 3] + y * Q[o + 6] + z * Q[o + 9]; out[k + 1] = Q[o + 1] + x * Q[o + 4] + y * Q[o + 7] + z * Q[o + 10]; out[k + 2] = Q[o + 2] + x * Q[o + 5] + y * Q[o + 8] + z * Q[o + 11]; }
function emitTri(out, o) { for (let v = 0; v < 3; v++) { out[o] = TRI[v * 3]; out[o + 1] = TRI[v * 3 + 1]; out[o + 2] = TRI[v * 3 + 2]; out[o + 3] = TRI[9]; out[o + 4] = TRI[10]; out[o + 5] = TRI[11]; out[o + 6] = TRI[12]; out[o + 7] = TRI[13]; out[o + 8] = TRI[14]; out[o + 9] = TRI[15]; o += FLOATS; } return o; }
function poseJoints() { // from the back of each segment to the front of the next, at its middle height (crouched)
  if (!(V.climb > .05)) return; const h = M.seg / 2, z = (M.z0 + M.z1) / 2 * V.sq;
  for (let i = 0; i < 3; i++) { LP[0] = -h; LP[1] = 0; LP[2] = z; worldOf(i * 12, V.joints, i * 6); LP[0] = h; worldOf((i + 1) * 12, V.joints, i * 6 + 3); }
}
function poseLegs(g, surfaceZ) {
  const Lg = M.leg, Lz = V.legs; if (!(V.climb > .05)) return;
  for (let i = 0, n = 0; i < 4; i++) for (let side = 1; side >= -1; side -= 2) {
    const o = i * 12, k = n * 9, wave = Math.sin(V.legPhase + i * 1.6 + (side > 0 ? Math.PI : 0)), up = Math.max(0, wave) * .25;
    LP[0] = 0; LP[1] = side * Lg.side * .9; LP[2] = Lg.hip; worldOf(o, Lz, k);
    LP[0] = wave * .18; LP[1] = side * (Lg.side + .45 * V.climb); LP[2] = Lg.hip + .35 * V.climb; worldOf(o, Lz, k + 3);
    LP[0] = wave * .3; LP[1] = side * (Lg.side + Lg.reach * V.climb * .55); LP[2] = 0; worldOf(o, Lz, k + 6);
    const gz = Number(surfaceZ(g.map, Lz[k + 6], Lz[k + 7])) || 0; Lz[k + 8] = Math.min(Lz[k + 8], Math.max(gz, V.seg[o + 2] - 1.2)) + up; n++;
  }
}
// Writes the bus at the placement bloodBusCloseFrame made; returns the new offset (unchanged when there is none or no room).
export function writeBloodBusModel(out, offset) {
  if (!V.on || !Number.isSafeInteger(offset) || offset < 0 || offset + BLOOD_BUS_TRIANGLES * 3 * FLOATS > out.length) return offset;
  const a = V.alpha, Q = V.seg, sq = V.sq;
  for (let i = 0; i < 4; i++) { const m = SEGS[i].mesh, lit = SEGS[i].lit, o = i * 12, n = m.length;
    for (let j = 0, v = 0; j < n; j += MESH_FLOATS, v++) { const x = m[j], y = m[j + 1], z = m[j + 2], nx = m[j + 3], ny = m[j + 4], nz = m[j + 5];
      const zs = z * sq; out[offset] = Q[o] + x * Q[o + 3] + y * Q[o + 6] + zs * Q[o + 9]; out[offset + 1] = Q[o + 1] + x * Q[o + 4] + y * Q[o + 7] + zs * Q[o + 10]; out[offset + 2] = Q[o + 2] + x * Q[o + 5] + y * Q[o + 8] + zs * Q[o + 11];
      out[offset + 3] = nx * Q[o + 3] + ny * Q[o + 6] + nz * Q[o + 9]; out[offset + 4] = nx * Q[o + 4] + ny * Q[o + 7] + nz * Q[o + 10]; out[offset + 5] = nx * Q[o + 5] + ny * Q[o + 8] + nz * Q[o + 11];
      out[offset + 6] = m[j + 6]; out[offset + 7] = m[j + 7]; out[offset + 8] = m[j + 8]; out[offset + 9] = lit[v] ? a + LIT : a; offset += FLOATS; } }
  if (V.climb > .05) { for (let n = 0; n < 3; n++) offset = tube(out, offset, n * 6, n * 6 + 3, 2, V.joints); for (let n = 0; n < 8; n++) { const k = n * 9; offset = tube(out, offset, k, k + 3, 0); offset = tube(out, offset, k + 3, k + 6, 1); } }
  if (V.wings > .02) offset = wings(out, offset);
  return offset;
}
const WP = new Float64Array(5 * 3), WING_U = f([.2, .35, -.1, -.99, -.6]), WING_V = f([0, .35, 1, .7, 0]);
const WING_RGB = f([(C.wing >> 16) / 255, ((C.wing >> 8) & 255) / 255, (C.wing & 255) / 255]), LEG_RGB = f([(C.leg >> 16) / 255, ((C.leg >> 8) & 255) / 255, (C.leg & 255) / 255]);
function wings(out, o) {
  const W = M.wing, k = V.wings, fl = V.reduce ? .35 : .35 + .55 * Math.sin(V.flap), seg = 12, Q = V.seg; // on the second segment's roof
  TRI[12] = WING_RGB[0]; TRI[13] = WING_RGB[1]; TRI[14] = WING_RGB[2]; TRI[15] = Math.min(1, V.alpha) * .82;
  for (let side = 1; side >= -1; side -= 2) {
    const ang = fl * k, ca = Math.cos(ang), sa = Math.sin(ang), span = W.span * k;
    // root, leading edge, tip, trailing edge, back by the root: out from the roof's edge, raised by the beat (folded: span 0)
    for (let i = 0; i < 5; i++) { const out0 = WING_V[i] * span; LP[0] = WING_U[i] * (i === 3 ? W.chord : 1); LP[1] = side * (.22 + out0 * ca); LP[2] = W.root + out0 * sa; worldOf(seg, WP, i * 3); }
    for (let t = 1; t < 4; t++) for (let flip = 0; flip < 2; flip++) { const i1 = flip ? t + 1 : t, i2 = flip ? t : t + 1;
      TRI[0] = WP[0]; TRI[1] = WP[1]; TRI[2] = WP[2]; TRI[3] = WP[i1 * 3]; TRI[4] = WP[i1 * 3 + 1]; TRI[5] = WP[i1 * 3 + 2]; TRI[6] = WP[i2 * 3]; TRI[7] = WP[i2 * 3 + 1]; TRI[8] = WP[i2 * 3 + 2];
      const ux = TRI[3] - TRI[0], uy = TRI[4] - TRI[1], uz = TRI[5] - TRI[2], vx = TRI[6] - TRI[0], vy = TRI[7] - TRI[1], vz = TRI[8] - TRI[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; TRI[9] = nx / l; TRI[10] = ny / l; TRI[11] = nz / l;
      o = emitTri(out, o); }
  }
  return o;
}
// One leg part from V.legs[i] to V.legs[j]: M.leg.sides flat faces round it (no caps: the joints hide them); `thin` the shin.
function tube(out, o, i, j, thin, L = V.legs) {
  const rad = M.leg.r * (thin === 2 ? M.joint : thin ? .8 : 1), ax = L[i], ay = L[i + 1], az = L[i + 2], dx = L[j] - ax, dy = L[j + 1] - ay, dz = L[j + 2] - az, len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, ux = dx / len, uy = dy / len, uz = dz / len;
  let ex = uy, ey = -ux, ez = 0; if (Math.abs(uz) > .9) { ex = 0; ey = uz; ez = -uy; } const el = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1; ex /= el; ey /= el; ez /= el;
  const fx = uy * ez - uz * ey, fy = uz * ex - ux * ez, fz = ux * ey - uy * ex, n = M.leg.sides;
  TRI[12] = LEG_RGB[0]; TRI[13] = LEG_RGB[1]; TRI[14] = LEG_RGB[2]; TRI[15] = V.alpha;
  for (let s = 0; s < n; s++) { const a0 = s * 6.283185307 / n, a1 = a0 + 6.283185307 / n, am = (a0 + a1) / 2, c0 = Math.cos(a0) * rad, s0 = Math.sin(a0) * rad, c1 = Math.cos(a1) * rad, s1 = Math.sin(a1) * rad;
    TRI[9] = Math.cos(am) * ex + Math.sin(am) * fx; TRI[10] = Math.cos(am) * ey + Math.sin(am) * fy; TRI[11] = Math.cos(am) * ez + Math.sin(am) * fz;
    const p0x = c0 * ex + s0 * fx, p0y = c0 * ey + s0 * fy, p0z = c0 * ez + s0 * fz, p1x = c1 * ex + s1 * fx, p1y = c1 * ey + s1 * fy, p1z = c1 * ez + s1 * fz;
    TRI[0] = ax + p0x; TRI[1] = ay + p0y; TRI[2] = az + p0z; TRI[3] = ax + p1x; TRI[4] = ay + p1y; TRI[5] = az + p1z; TRI[6] = ax + dx + p1x; TRI[7] = ay + dy + p1y; TRI[8] = az + dz + p1z; o = emitTri(out, o);
    TRI[3] = ax + dx + p1x; TRI[4] = ay + dy + p1y; TRI[5] = az + dz + p1z; TRI[6] = ax + dx + p0x; TRI[7] = ay + dy + p0y; TRI[8] = az + dz + p0z; o = emitTri(out, o); }
  return o;
}

// ------------------------------------------------------------------------------------------------ decals
// `room(n)` makes room for n vertices; `DV(x, y, z, lx, ly, kind, alpha, param, light, absolute)` writes one (close-view.ts glScene).
// Kind 16 (close-view-gl.ts): a blended tint, its colour packed in `param`, a square (light 1) or a soft disc (light 0).
// Kind 15: the red danger mark (param 1). Kind 11: a tinted glow added in light, a disc (light 0) or a strip (light 1).
const DQ = { room: null, DV: null, n: 0 };
const RED = 0x8c0410, WAKE = 0xa0061a, HEAD = 0xfff0b8, SHIELD = 0xe0182a, BURST = 0xff2a2a;
function flat(x0, y0, x1, y1, z, kind, a, param, light) { const DV = DQ.DV; DQ.room(6); DQ.n += 6;
  DV(x0, y0, z, -1, -1, kind, a, param, light, true); DV(x1, y0, z, 1, -1, kind, a, param, light, true); DV(x1, y1, z, 1, 1, kind, a, param, light, true);
  DV(x0, y0, z, -1, -1, kind, a, param, light, true); DV(x1, y1, z, 1, 1, kind, a, param, light, true); DV(x0, y1, z, -1, 1, kind, a, param, light, true); }
// A quad along a direction: centre (x, y), half length `hl` along (ux, uy), half width `hw` across it.
function strip(x, y, ux, uy, hl, hw, z, kind, a, param, light) { const DV = DQ.DV, vx = -uy, vy = ux; DQ.room(6); DQ.n += 6;
  const ax = x - ux * hl - vx * hw, ay = y - uy * hl - vy * hw, bx = x + ux * hl - vx * hw, by = y + uy * hl - vy * hw, cx = x + ux * hl + vx * hw, cy = y + uy * hl + vy * hw, dx = x - ux * hl + vx * hw, dy = y - uy * hl + vy * hw;
  DV(ax, ay, z, -1, -1, kind, a, param, light, true); DV(bx, by, z, 1, -1, kind, a, param, light, true); DV(cx, cy, z, 1, 1, kind, a, param, light, true);
  DV(ax, ay, z, -1, -1, kind, a, param, light, true); DV(cx, cy, z, 1, 1, kind, a, param, light, true); DV(dx, dy, z, -1, 1, kind, a, param, light, true); }
// The blended pass: the water's red (one strip per run of water tiles across the heading, at most `waterQuads`), the wake, the
// path's dots and the eruptions' and bursts' marks. `surfaceZ(map, x, y)`: the drawn ground.
export const BLOOD_BUS_DECALS = f({ waterQuads: 160, pathDots: 14 });
export function bloodBusDecalsBlend(g, room, DV, surfaceZ, now) {
  const R = bloodBusView(g); if (!R || g.area !== "overworld" || !g.map?.tiles) return 0; DQ.room = room; DQ.DV = DV; DQ.n = 0;
  const S = g.save?.bloodBus?.stain, ps = g.save?.playSeconds || 0, map = g.map, W = map.width || SECTION, H = map.height || Math.floor(map.tiles.length / W);
  if (S && S.rx === g.rx && S.ry === g.ry) { let quads = 0; const A = BLOOD_BUS.water.alpha;
    for (let line = 0; line < (S.ax === 0 ? W : H) && quads < BLOOD_BUS_DECALS.waterQuads; line++) { let run = -1, share = 0;
      for (let k = 0; k <= (S.ax === 0 ? H : W); k++) { const tx = S.ax === 0 ? line : k, ty = S.ax === 0 ? k : line, t = k < (S.ax === 0 ? H : W) ? map.tiles[ty * W + tx] : null, wet = !!t && bloodWaterTile(t);
        const sh = wet ? bloodWaterShare(g.save, tx, ty, ps) : 0;
        if (sh > .02 && run < 0) { run = k; share = sh; } else if ((sh <= .02 || k === (S.ax === 0 ? H : W)) && run >= 0) {
          const x0 = S.ax === 0 ? line : run, x1 = S.ax === 0 ? line + 1 : k, y0 = S.ax === 0 ? run : line, y1 = S.ax === 0 ? k : line + 1, z = (Number(surfaceZ(map, (x0 + x1) / 2, (y0 + y1) / 2)) || 0) + .03;
          flat(x0, y0, x1, y1, z, 16, A * share, RED, 1); run = -1; if (++quads >= BLOOD_BUS_DECALS.waterQuads) break; }
        else if (run >= 0) share = Math.max(share, sh); } } }
  // the wake: fading streaks where it drove on water
  for (let i = 0; i < R.nWake; i++) { const age = ps - R.wake[i * 3 + 2], k = 1 - age / BLOOD_BUS.wake.life; if (k <= 0) continue; const x = R.wake[i * 3] - R.ox, y = R.wake[i * 3 + 1] - R.oy; if (x < -2 || y < -2 || x > W + 2 || y > H + 2) continue;
    const z = (Number(surfaceZ(map, x, y)) || 0) + .05, r = .6 + (1 - k) * 1.1; flat(x - r, y - r, x + r, y + r, z, 16, .5 * k, WAKE, 0); }
  if (R.on) { // its path ahead: red dots every tile, brighter near the bus
    let dots = 0; for (let i = 0; i + 1 < R.nPath && dots < BLOOD_BUS_DECALS.pathDots; i++) { const ax = R.path[i * 2], ay = R.path[i * 2 + 1], bx = R.path[i * 2 + 2], by = R.path[i * 2 + 3], d = hypot2(bx - ax, by - ay);
      for (let s = i ? 0 : 1.2; s < d && dots < BLOOD_BUS_DECALS.pathDots; s += 1, dots++) { const x = ax + (bx - ax) * s / d, y = ay + (by - ay) * s / d; if (x < 0 || y < 0 || x > W || y > H) continue; const z = (Number(surfaceZ(map, x, y)) || 0) + .04, r = .2;
        flat(x - r, y - r, x + r, y + r, z, 15, .85 - dots * .04, 1, 0); } }
    // a soft shadow under each segment
    for (let i = 0; i < 4; i++) { const x = R.segs[i * 4], y = R.segs[i * 4 + 1], c = Math.cos(R.segs[i * 4 + 3]), s = Math.sin(R.segs[i * 4 + 3]); strip(x, y, c, s, M.seg * .55, M.half * 1.15, (Number(surfaceZ(map, x, y)) || 0) + .02, 0, .4, 0, 0); }
  }
  const E = BLOOD_EMPOWER;
  for (const s of R.erupt) if (s.on && !s.burst) { const k = Math.min(1, s.t / s.warn), r = E.erupt.radius * (.5 + .5 * k), z = (Number(surfaceZ(map, s.x, s.y)) || 0) + .05; flat(s.x - r, s.y - r, s.x + r, s.y + r, z, 15, .5 + .5 * k, 1, 0); }
  for (const s of R.bursts) if (s.on && !s.burst) { const k = Math.min(1, s.t / E.burst.fuse), r = E.burst.radius * (.4 + .6 * k), z = (Number(surfaceZ(map, s.x, s.y)) || 0) + .05; flat(s.x - r, s.y - r, s.x + r, s.y + r, z, 15, .4 + .6 * k, 1, 0); }
  DQ.room = DQ.DV = null; return DQ.n;
}
// The glow pass: the headlights' beams on the road, the empowered foes' shields and the bursts' blooms (added in light).
export function bloodBusDecalsGlow(g, room, DV, surfaceZ, now, reduce) {
  const R = bloodBusView(g); if (!R || g.area !== "overworld" || !g.map?.tiles) return 0; DQ.room = room; DQ.DV = DV; DQ.n = 0; const map = g.map;
  if (R.on && R.wings < .5) { const c = Math.cos(R.yaw), s = Math.sin(R.yaw), hx = R.head[0], hy = R.head[1];
    for (let side = 1; side >= -1; side -= 2) { const x = hx + c * 2.2 - s * side * .45, y = hy + s * 2.2 + c * side * .45, z = (Number(surfaceZ(map, x, y)) || 0) + .06; strip(x, y, c, s, 1.9, .5, z, 11, .55, HEAD, 1); } }
  const pulse = reduce ? .8 : .7 + .3 * Math.sin(now / 160);
  if (R.empowered) for (const e of g.enemies || []) { if (!e.bloodEmpowered || e.dead) continue; const x = e.x + .5, y = e.y + .75, z = (Number(surfaceZ(map, x, y)) || 0) + .06, k = e.bloodShieldMax > 0 ? .35 + .65 * e.bloodShield / e.bloodShieldMax : .35, r = .95;
    flat(x - r, y - r, x + r, y + r, z, 11, .85 * k * pulse, SHIELD, 0); }
  for (const s of R.erupt) if (s.on && s.burst) { const t = Math.min(1, (s.t - s.warn) / .6), r = BLOOD_EMPOWER.erupt.radius * (1 + t * .4), z = (Number(surfaceZ(map, s.x, s.y)) || 0) + .1; flat(s.x - r, s.y - r, s.x + r, s.y + r, z, 11, (1 - t), BURST, 0); }
  for (const s of R.bursts) if (s.on && s.burst) { const t = Math.min(1, (s.t - BLOOD_EMPOWER.burst.fuse) / .7), r = BLOOD_EMPOWER.burst.radius * (1 + t * .5), z = (Number(surfaceZ(map, s.x, s.y)) || 0) + .1; flat(s.x - r, s.y - r, s.x + r, s.y + r, z, 11, (1 - t) * 1.2, BURST, 0); }
  DQ.room = DQ.DV = null; return DQ.n;
}
