// The Blood Bus in Close View (blood-bus.ts, blood-bus-hooks.ts): a 3D school bus written into Close View's model stream, and its
// effects in the decal pass.
//
// ONE BODY ON A SPINE (round 2, Tim 2026-12-30: "it shouldn't break into sections... one long worm... a continuous bus"). The whole
// bus is one mesh baked once in model space (x from its windscreen at 0 back to its tail at -length, y to its right, z up) and
// bent each frame along the body's stations (blood-bus-hooks.ts R.st: cab to tail, with the inchworm's arch): every vertex is bound
// at bake time to the two stations either side of its x (or, ahead of the windscreen, to the cab station and pushed forward along
// it), so as the stations draw apart and arch, the same body stretches, humps and draws in again, paint and lettering with it.
// The look (six passes, screenshots in the report): a loft of a school bus's section (straight sides, a black glass band with
// yellow pillars, a cant rail and a rounded roof, a little lighter on top), two black rub rails, a short hood with a grille and a
// lit pair of headlights, black bumpers, wheels in dark arches, the red stop arm on its left, mirrors on stalks, red tail lights,
// and BLOOD in blood red on both sides, read left to right from either side. Climbing, centipede legs ripple under it; over a chasm
// two insect wings unfold from its roof and beat (held under Reduced Motion). Its decals: the reddened water and the wake (a
// blended tint), its path ahead and the eruptions' marks (the red danger mark), and in light the headlights' beams, the foes'
// blood shields and the bursts. Written into the caller's buffers from fixed scratch: nothing is allocated per frame.
import { MESH_FLOATS, hypot2 } from "./close-view-mesh.js?v=r1573-a97b8b318b36";
import { BLOOD_BUS, BLOOD_EMPOWER, SECTION, bloodWaterTile } from "./blood-bus.js?v=r1573-a97b8b318b36";
import { bloodBusView, bloodWaterShare } from "./blood-bus-hooks.js?v=r1573-a97b8b318b36";
import { BLOODSTORM, bloodstormView } from "./bloodstorm.js?v=r1573-a97b8b318b36";

const FLOATS = 10, LIT = 2; // close-view-models.ts MODEL_FLOATS and LIT_ALPHA
const f = Object.freeze, NST = BLOOD_BUS.body.stations;
// In tiles. `profile`: the right half of its section from the sill up and over (mirrored for the left), each point's band colour.
export const BLOOD_BUS_MODEL = f({
  length: BLOOD_BUS.body.length, half: .64, z0: .26, belt: 1.3, top: 1.76, cant: 1.88, roof: 2.1,
  hood: f({ reach: .55, half: .5, top: 1.02, nose: .86, grille: f({ half: .34, z0: .42, z1: .8 }) }),
  rails: f([.5, .92]), rail: .045, pillar: .035, skirt: .36,
  wheels: f([-.42, -2.72]), wheel: f({ r: .31, w: .1, sides: 8 }), arch: .4,
  stopArm: f({ x: -.62, z: 1.08, r: .17, reach: .28 }), mirror: f({ x: .12, out: .2, z: 1.32, w: .07, h: .16 }),
  colours: f({ chrome: 0xb8b8b0, amber: 0xffa41c, hatch: 0xd8b21a, yellow: 0xf2c418, roof: 0xf7d64a, glass: 0x1b1d22, black: 0x161616, wheel: 0x121212, hub: 0x8a8a84, grille: 0x2c2c2c, head: 0xfff4c8, tail: 0xd8180e, stop: 0xc8141a, letter: 0xb0000f, leg: 0x3a0d10, wing: 0xd9e4d2, arch: 0x2a2205 }),
  letters: f({ z0: .58, z1: 1.16, w: .34, gap: .09 }),
  leg: f({ hip: .5, out: .55, reach: .55, sides: 3, r: .055, from: 1, to: NST - 2 }),
  wing: f({ root: 2.12, at: -1.1, span: 1.9, chord: 1.1 }),
  pitch: .45, crouch: .22, levelZ: 1.2, arch: .8, // ... and how much of the inchworm's arch Close View shows // the most a station noses up or down; climbing it crouches this share; Close View's height of a level
});
const M = BLOOD_BUS_MODEL, C = M.colours;

// ------------------------------------------------------------------------------------------------ the bake
const TRIS = []; // [ax, ay, az, bx, by, bz, cx, cy, cz, nx, ny, nz, colour, lit]
// A triangle whose face turns toward `hint` (its winding set to match), flat shaded.
function tri(a, b, c, col, hint, lit = 0) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
  if (nx * hint[0] + ny * hint[1] + nz * hint[2] < 0) { TRIS.push([...a, ...c, ...b, -nx, -ny, -nz, col, lit]); return; }
  TRIS.push([...a, ...b, ...c, nx, ny, nz, col, lit]);
}
const quad = (a, b, c, d, col, hint, lit = 0) => { tri(a, b, c, col, hint, lit); tri(a, c, d, col, hint, lit); };
const both = (a, b, c, d, col) => { const n = cross(a, b, c); quad(a, b, c, d, col, n); quad(a, b, c, d, col, [-n[0], -n[1], -n[2]]); };
function cross(a, b, c) { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; }
function box(x0, x1, y0, y1, z0, z1, col, skip = "") { // an axis box; `skip` faces left out ("b" bottom, "t" top, "f" front, "r" rear)
  const P = (x, y, z) => [x, y, z];
  if (!skip.includes("t")) quad(P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1), col, [0, 0, 1]);
  if (!skip.includes("b")) quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y1, z0), P(x0, y1, z0), col, [0, 0, -1]);
  if (!skip.includes("f")) quad(P(x1, y0, z0), P(x1, y1, z0), P(x1, y1, z1), P(x1, y0, z1), col, [1, 0, 0]);
  if (!skip.includes("r")) quad(P(x0, y0, z0), P(x0, y1, z0), P(x0, y1, z1), P(x0, y0, z1), col, [-1, 0, 0]);
  quad(P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1), col, [0, 1, 0]);
  quad(P(x0, y0, z0), P(x1, y0, z0), P(x1, y0, z1), P(x0, y0, z1), col, [0, -1, 0]);
}
// The section, right half (y >= 0) from the sill up and over the roof: [y, z, colour of the band ABOVE this point].
const W = M.half;
const PROFILE = f([[W, M.z0, C.yellow], [W, M.belt, C.glass], [W * .985, M.top, C.yellow], [W * .97, M.cant, C.roof], [W * .78, M.roof - .05, C.roof], [W * .4, M.roof, C.roof], [0, M.roof + .01, C.roof]]);
const RING = [...PROFILE.map(([y, z]) => [y, z]), ...PROFILE.slice(0, -1).reverse().map(([y, z]) => [-y, z])]; // right sill, up, over, down to the left sill
// The glyphs (u right, v up, in a unit cell): strokes as [u0, v0, u1, v1].
const GLYPHS = f({
  B: [[0, 0, .28, 1], [0, .86, .82, 1], [0, .43, .78, .57], [0, 0, .84, .14], [.7, .57, .98, .86], [.74, .14, 1, .43]],
  L: [[0, 0, .28, 1], [0, 0, 1, .16]],
  O: [[0, 0, .28, 1], [.72, 0, 1, 1], [.2, .84, .8, 1], [.2, 0, .8, .16]],
  D: [[0, 0, .28, 1], [0, .84, .72, 1], [0, 0, .72, .16], [.72, .16, 1, .84]],
});
const stationX = (i) => -M.length * i / (NST - 1);
(function bake() {
  // the loft: a quad a band between each pair of stations, out from the body's axis (hint: the band's own outward direction)
  for (let i = 0; i + 1 < NST; i++) { const xa = stationX(i), xb = stationX(i + 1);
    for (let j = 0; j + 1 < RING.length; j++) { const [ya, za] = RING[j], [yb, zb] = RING[j + 1], col = j < PROFILE.length - 1 ? PROFILE[j][2] : leftBand(j);
      const my = (ya + yb) / 2, mz = (za + zb) / 2 - (M.z0 + M.roof) / 2 * .55; quad([xa, ya, za], [xb, ya, za], [xb, yb, zb], [xa, yb, zb], col, [0, my, mz]); } }
  // the rub rails and the window pillars
  for (const side of [1, -1]) { const Y = side * (W + .006);
    for (let i = 0; i + 1 < NST; i++) quad([stationX(i), Y, M.z0], [stationX(i + 1), Y, M.z0], [stationX(i + 1), Y, M.skirt], [stationX(i), Y, M.skirt], C.black, [0, side, 0]); // the black skirt along the sill
    for (const z of M.rails) for (let i = 0; i + 1 < NST; i++) quad([stationX(i), Y, z - M.rail], [stationX(i + 1), Y, z - M.rail], [stationX(i + 1), Y, z + M.rail], [stationX(i), Y, z + M.rail], C.black, [0, side, 0]);
    for (let i = 1; i < NST; i++) { const x = stationX(i) + (i === NST - 1 ? M.pillar * 2 : 0), Yg = side * (W * .99 + .008); quad([x - M.pillar, Yg, M.belt], [x + M.pillar, Yg, M.belt], [x + M.pillar, Yg, M.top], [x - M.pillar, Yg, M.top], C.yellow, [0, side, 0]); } }
  // the windscreen end and the tail end: the lower panel, the glass band (the windscreen; the rear window), the roof's curve
  for (const [x, dir] of [[0, 1], [-M.length, -1]]) { const n = [dir, 0, 0];
    quad([x, -W, M.z0], [x, W, M.z0], [x, W, M.belt], [x, -W, M.belt], C.yellow, n); quad([x, -W, M.belt], [x, W, M.belt], [x, W * .985, M.top], [x, -W * .985, M.top], C.glass, n);
    for (let j = 2; j + 1 < PROFILE.length; j++) { const [ya, za] = PROFILE[j], [yb, zb] = PROFILE[j + 1]; quad([x, -ya, za], [x, ya, za], [x, yb, zb], [x, -yb, zb], C.yellow, n); } }
  // the hood and its grille, the headlights, the front and rear bumpers, the tail lights
  const H = M.hood; { const P = (x, y, z) => [x, y, z], r = H.reach, h = H.half, t0 = H.top, t1 = H.nose; // the hood: its top falls toward the nose
    quad(P(0, -h, t0), P(r, -h, t1), P(r, h, t1), P(0, h, t0), C.yellow, [.3, 0, 1]); quad(P(r, -h, M.z0), P(r, h, M.z0), P(r, h, t1), P(r, -h, t1), C.yellow, [1, 0, 0]);
    for (const sd of [1, -1]) quad(P(0, sd * h, M.z0), P(r, sd * h, M.z0), P(r, sd * h, t1), P(0, sd * h, t0), C.yellow, [0, sd, 0]); }
  const G = H.grille;
  quad([H.reach + .004, -G.half, G.z0], [H.reach + .004, G.half, G.z0], [H.reach + .004, G.half, G.z1], [H.reach + .004, -G.half, G.z1], C.grille, [1, 0, 0]);
  for (let k = 1; k < 4; k++) { const z = G.z0 + (G.z1 - G.z0) * k / 4; quad([H.reach + .008, -G.half, z - .012], [H.reach + .008, G.half, z - .012], [H.reach + .008, G.half, z + .012], [H.reach + .008, -G.half, z + .012], C.chrome, [1, 0, 0]); } // its chrome bars
  for (const s of [1, -1]) quad([H.reach + .006, s * .38, .62], [H.reach + .006, s * .48, .62], [H.reach + .006, s * .48, .78], [H.reach + .006, s * .38, .78], C.head, [1, 0, 0], 1);
  box(H.reach, H.reach + .1, -W * .98, W * .98, .2, .4, C.black, "b"); box(-M.length - .1, -M.length, -W * .98, W * .98, .2, .4, C.black, "b");
  for (const s of [1, -1]) quad([-M.length - .004, s * W * .62, .62], [-M.length - .004, s * W * .9, .62], [-M.length - .004, s * W * .9, .82], [-M.length - .004, s * W * .62, .82], C.tail, [-1, 0, 0], 1);
  quad([.006, -.025, M.belt], [.006, .025, M.belt], [.006, .025, M.top], [.006, -.025, M.top], C.yellow, [1, 0, 0]); // the windscreen's centre post
  // the folding entry door on its right (+y) side, behind the windscreen: two glass leaves down to the step, a post between
  { const Y = W + .01, x0 = -.1, x1 = -.5, xm = (x0 + x1) / 2; quad([x1, Y, .4], [x0, Y, .4], [x0, Y, M.top], [x1, Y, M.top], C.glass, [0, 1, 0]); quad([xm - .02, Y + .002, .4], [xm + .02, Y + .002, .4], [xm + .02, Y + .002, M.top], [xm - .02, Y + .002, M.top], C.yellow, [0, 1, 0]); }
  // the rear emergency door: a yellow frame line round a glass pane on the tail
  quad([-M.length - .006, -.26, .5], [-M.length - .006, .26, .5], [-M.length - .006, .26, .56], [-M.length - .006, -.26, .56], C.black, [-1, 0, 0]);
  // the warning lamps over the windscreen and the rear window (red outside, amber in), lit; two roof hatches
  for (const [x, dir] of [[.004, 1], [-M.length - .004, -1]]) for (const [y, col] of [[.5, C.tail], [.3, C.amber], [-.3, C.amber], [-.5, C.tail]]) quad([x, y - .07, M.top + .02], [x, y + .07, M.top + .02], [x, y + .07, M.cant + .05], [x, y - .07, M.cant + .05], col, [dir, 0, 0], 1);
  for (const hx of [-.9, -2.3]) quad([hx - .22, -.28, M.roof + .02], [hx + .22, -.28, M.roof + .02], [hx + .22, .28, M.roof + .02], [hx - .22, .28, M.roof + .02], C.hatch, [0, 0, 1]);
  // the wheels (six-sided) in their dark arches
  const R = M.wheel; for (const wx of M.wheels) for (const s of [1, -1]) {
    const y0 = s * (W - .02), y1 = s * (W + R.w), ring = (y) => Array.from({ length: R.sides }, (_, k) => { const a = (k + .5) * 2 * Math.PI / R.sides; return [wx + Math.cos(a) * R.r, y, R.r + Math.sin(a) * R.r]; });
    const a = ring(y0), b = ring(y1); for (let k = 0; k < R.sides; k++) { const n = (k + 1) % R.sides, mid = (k + .5 + .5) * 2 * Math.PI / R.sides; quad(a[k], a[n], b[n], b[k], C.wheel, [Math.cos(mid), 0, Math.sin(mid)]); }
    for (let k = 1; k + 1 < R.sides; k++) tri(b[0], b[k], b[k + 1], C.wheel, [0, s, 0]);
    { const Yh = y1 + s * .006, h = R.r * .32; quad([wx - h, Yh, R.r - h], [wx + h, Yh, R.r - h], [wx + h, Yh, R.r + h], [wx - h, Yh, R.r + h], C.hub, [0, s, 0]); } // the hub
    const A = M.arch, Y = s * (W + .008); for (let k = 0; k < 3; k++) { const a0 = Math.PI * k / 3, a1 = Math.PI * (k + 1) / 3, o = A + .07; // a half ring over the wheel
      quad([wx + Math.cos(a0) * A, Y, R.r + Math.sin(a0) * A], [wx + Math.cos(a1) * A, Y, R.r + Math.sin(a1) * A], [wx + Math.cos(a1) * o, Y, R.r + Math.sin(a1) * o], [wx + Math.cos(a0) * o, Y, R.r + Math.sin(a0) * o], C.arch, [0, s, 0]); } }
  // the stop arm (on its left, the -y side): a stub and a red octagon, both faces
  { const S = M.stopArm, Y = -(W + .01), Yo = -(W + S.reach); both([S.x - .03, Y, S.z - .03], [S.x + .03, Y, S.z - .03], [S.x + .03, Yo, S.z - .03], [S.x - .03, Yo, S.z - .03], C.black);
    const o = Array.from({ length: 8 }, (_, k) => { const a = (k + .5) * Math.PI / 4; return [S.x + Math.cos(a) * S.r, Yo - .006, S.z + Math.sin(a) * S.r]; });
    for (let k = 1; k + 1 < 8; k++) { tri(o[0], o[k], o[k + 1], C.stop, [0, -1, 0]); tri(o[0], o[k], o[k + 1], C.stop, [0, 1, 0]); } }
  // the mirrors on their stalks, by the windscreen
  for (const s of [1, -1]) { const Mi = M.mirror, y0 = s * W, y1 = s * (W + Mi.out); both([Mi.x, y0, Mi.z], [Mi.x, y1, Mi.z], [Mi.x, y1, Mi.z + .03], [Mi.x, y0, Mi.z + .03], C.black);
    box(Mi.x - Mi.w / 2, Mi.x + Mi.w / 2, Math.min(y1, y1 + s * .05), Math.max(y1, y1 + s * .05), Mi.z - Mi.h / 2, Mi.z + Mi.h / 2, C.black, "b"); }
  // BLOOD on both sides, in blood red, read left to right: on its right (+y) from tail to cab, on its left from cab to tail
  letters();
})();
function leftBand(j) { // the band from RING[j] to RING[j + 1] on the left half: the mirrored band's colour
  const k = RING.length - 2 - j; return PROFILE[k][2];
}
function letters() {
  const L = M.letters, word = "BLOOD", total = word.length * L.w + (word.length - 1) * L.gap, mid = -M.length * .55;
  for (const side of [1, -1]) { const Y = side * (W + .009), dir = side > 0 ? 1 : -1, start = mid - dir * total / 2;
    [...word].forEach((ch, k) => { const u0 = k * (L.w + L.gap);
      for (const [a, b, c, d] of GLYPHS[ch]) { const xa = start + dir * (u0 + a * L.w), xb = start + dir * (u0 + c * L.w), za = L.z0 + b * (L.z1 - L.z0), zb = L.z0 + d * (L.z1 - L.z0);
        quad([Math.min(xa, xb), Y, za], [Math.max(xa, xb), Y, za], [Math.max(xa, xb), Y, zb], [Math.min(xa, xb), Y, zb], C.letter, [0, side, 0]); } }); }
}
// Baked: positions in model space, normals, colours (MESH_FLOATS a vertex), lit flags, and each vertex's binding to the spine:
// BIND[v] = station i0 + weight toward i0 + 1 (0..1), AHEAD[v] = how far it lies ahead of the windscreen (pushed along the cab).
const NV = TRIS.length * 3, MESH = new Float32Array(NV * MESH_FLOATS), LITV = new Uint8Array(NV), BI = new Uint8Array(NV), BW = new Float32Array(NV), AHEAD = new Float32Array(NV);
TRIS.forEach((t, k) => { for (let v = 0; v < 3; v++) { const o = (k * 3 + v) * MESH_FLOATS, x = t[v * 3], col = t[12];
  MESH[o] = x; MESH[o + 1] = t[v * 3 + 1]; MESH[o + 2] = t[v * 3 + 2]; MESH[o + 3] = t[9]; MESH[o + 4] = t[10]; MESH[o + 5] = t[11];
  MESH[o + 6] = (col >> 16) / 255; MESH[o + 7] = ((col >> 8) & 255) / 255; MESH[o + 8] = (col & 255) / 255; LITV[k * 3 + v] = t[13];
  const fi = Math.max(0, Math.min(NST - 1, -x / M.length * (NST - 1))), i0 = Math.min(NST - 2, Math.floor(fi)); BI[k * 3 + v] = i0; BW[k * 3 + v] = fi - i0; AHEAD[k * 3 + v] = Math.max(0, x); } });
const BODY_TRIANGLES = TRIS.length;
const WING_TRIS = 2 * 3 * 2, LEG_TRIS = (M.leg.to - M.leg.from + 1) * 2 * M.leg.sides * 2;
export const BLOOD_BUS_TRIANGLES = BODY_TRIANGLES + WING_TRIS + LEG_TRIS; // the room Close View reserves (close-view.ts MODEL_STATE.vertices)
export const bloodBusTriangles = () => ({ body: BODY_TRIANGLES, wings: WING_TRIS, legs: LEG_TRIS, total: BLOOD_BUS_TRIANGLES, letters: 2 * 2 * [..."BLOOD"].reduce((k, ch) => k + GLYPHS[ch].length, 0) });

// This frame's placement (filled by bloodBusCloseFrame): per station its origin and forward (F), side (S) and up (U) axes.
const V = { on: false, alpha: 1, st: new Float64Array(NST * 12), z: new Float64Array(NST), wings: 0, flap: 0, climb: 0, legPhase: 0, reduce: false, sq: 1, legs: new Float64Array(NST * 2 * 6) };
for (const k of ["alpha", "wings", "flap", "climb", "legPhase", "sq"]) { const v = V[k]; V[k] = .5; V[k] = v; } // double fields from the start (no boxed number a frame)
export const bloodBusCloseState = () => V;
export function bloodBusCloseFrame(g, surfaceZ, now, reduce) {
  V.on = false; const R = bloodBusView(g); if (!R?.on || g.area !== "overworld") return false;
  const L = M.levelZ, S = R.st; V.reduce = !!reduce; V.wings = R.wings; V.climb = R.climb; V.flap = reduce ? 1.1 : R.flap; V.legPhase = reduce ? 0 : R.inch * Math.PI * 2 * 3;
  for (let i = 0; i < NST; i++) { const x = S[i * 4], y = S[i * 4 + 1], gz = Number(surfaceZ(g.map, x, y)) || 0; V.z[i] = Math.max(gz + (R.wings > .05 ? 0 : .02), S[i * 4 + 2] * L) + R.arch[i] * M.arch; }
  for (let i = 0; i < NST; i++) {
    const o = i * 12, yaw = S[i * 4 + 3], a = i > 0 ? i - 1 : i, b = i < NST - 1 ? i + 1 : i, dz = V.z[a] - V.z[b], dx = hypot2(S[a * 4] - S[b * 4], S[a * 4 + 1] - S[b * 4 + 1]) || 1;
    const pitch = Math.max(-M.pitch, Math.min(M.pitch, Math.atan2(dz, dx))), c = Math.cos(yaw), s = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    V.st[o] = S[i * 4]; V.st[o + 1] = S[i * 4 + 1]; V.st[o + 2] = V.z[i];
    V.st[o + 3] = c * cp; V.st[o + 4] = s * cp; V.st[o + 5] = sp; V.st[o + 6] = -s; V.st[o + 7] = c; V.st[o + 8] = 0; V.st[o + 9] = -c * sp; V.st[o + 10] = -s * sp; V.st[o + 11] = cp;
  }
  V.sq = 1 - M.crouch * R.climb; V.alpha = 1; V.on = true; poseLegs(g, surfaceZ); return true;
}
// Scratch, so the hot helpers take only whole numbers (a double passed to a call that is not inlined is boxed): LP a model point,
// FR the blended frame at a point of the spine, TRI one triangle (three points, its normal, colour and alpha).
const LP = new Float64Array(4), FR = new Float64Array(12), TRI = new Float64Array(16);
function frameAt(i0, w) { const a = i0 * 12, b = Math.min(NST - 1, i0 + 1) * 12, q = 1 - w; for (let k = 0; k < 12; k++) FR[k] = V.st[a + k] * q + V.st[b + k] * w; }
function worldOf(out, k) { const x = LP[0], y = LP[1], z = LP[2]; out[k] = FR[0] + x * FR[3] + y * FR[6] + z * FR[9]; out[k + 1] = FR[1] + x * FR[4] + y * FR[7] + z * FR[10]; out[k + 2] = FR[2] + x * FR[5] + y * FR[8] + z * FR[11]; }
function emitTri(out, o) { for (let v = 0; v < 3; v++) { out[o] = TRI[v * 3]; out[o + 1] = TRI[v * 3 + 1]; out[o + 2] = TRI[v * 3 + 2]; out[o + 3] = TRI[9]; out[o + 4] = TRI[10]; out[o + 5] = TRI[11]; out[o + 6] = TRI[12]; out[o + 7] = TRI[13]; out[o + 8] = TRI[14]; out[o + 9] = TRI[15]; o += FLOATS; } return o; }
// Centipede legs: a pair at each inner station, rippling with the inching (a wave running tail to cab), reaching to the ground.
function poseLegs(g, surfaceZ) {
  const Lg = M.leg, Lz = V.legs; if (!(V.climb > .05)) return; let n = 0;
  for (let i = Lg.from; i <= Lg.to; i++) for (let side = 1; side >= -1; side -= 2) {
    const k = n * 6, wave = Math.sin(V.legPhase - i * .9 + (side > 0 ? 0 : Math.PI)), up = Math.max(0, wave) * .22 * V.climb; frameAt(i, 0);
    LP[0] = 0; LP[1] = side * Lg.out; LP[2] = Lg.hip * V.sq; worldOf(Lz, k);
    LP[0] = wave * .22; LP[1] = side * (Lg.out + Lg.reach * V.climb); LP[2] = 0; worldOf(Lz, k + 3);
    const gz = Number(surfaceZ(g.map, Lz[k + 3], Lz[k + 4])) || 0; Lz[k + 5] = Math.max(gz, Lz[k + 5] - 1.4) + up; n++;
  }
}
// Writes the bus at the placement bloodBusCloseFrame made; returns the new offset (unchanged when there is none or no room).
export function writeBloodBusModel(out, offset) {
  if (!V.on || !Number.isSafeInteger(offset) || offset < 0 || offset + BLOOD_BUS_TRIANGLES * 3 * FLOATS > out.length) return offset;
  const a = V.alpha, sq = V.sq, m = MESH;
  for (let v = 0, j = 0; v < NV; v++, j += MESH_FLOATS) {
    frameAt(BI[v], BW[v]); const x = AHEAD[v], y = m[j + 1], z = m[j + 2] * sq, nx = m[j + 3], ny = m[j + 4], nz = m[j + 5]; // along the spine x is spent in the binding; only what lies ahead of the windscreen is pushed along the cab
    out[offset] = FR[0] + x * FR[3] + y * FR[6] + z * FR[9]; out[offset + 1] = FR[1] + x * FR[4] + y * FR[7] + z * FR[10]; out[offset + 2] = FR[2] + x * FR[5] + y * FR[8] + z * FR[11];
    out[offset + 3] = nx * FR[3] + ny * FR[6] + nz * FR[9]; out[offset + 4] = nx * FR[4] + ny * FR[7] + nz * FR[10]; out[offset + 5] = nx * FR[5] + ny * FR[8] + nz * FR[11];
    out[offset + 6] = m[j + 6]; out[offset + 7] = m[j + 7]; out[offset + 8] = m[j + 8]; out[offset + 9] = LITV[v] ? a + LIT : a; offset += FLOATS; }
  if (V.climb > .05) { const nl = (M.leg.to - M.leg.from + 1) * 2; for (let n = 0; n < nl; n++) offset = tube(out, offset, n * 6, n * 6 + 3); }
  if (V.wings > .02) offset = wings(out, offset);
  return offset;
}
const WP = new Float64Array(5 * 3), WING_U = f([.2, .35, -.1, -.99, -.6]), WING_V = f([0, .35, 1, .7, 0]);
const WING_RGB = f([(C.wing >> 16) / 255, ((C.wing >> 8) & 255) / 255, (C.wing & 255) / 255]), LEG_RGB = f([(C.leg >> 16) / 255, ((C.leg >> 8) & 255) / 255, (C.leg & 255) / 255]);
const WING_STATION = Math.round(-M.wing.at / M.length * (NST - 1));
function wings(out, o) {
  const W2 = M.wing, k = V.wings, fl = V.reduce ? .35 : .35 + .55 * Math.sin(V.flap); frameAt(WING_STATION, 0); // from the roof
  TRI[12] = WING_RGB[0]; TRI[13] = WING_RGB[1]; TRI[14] = WING_RGB[2]; TRI[15] = Math.min(1, V.alpha) * .82;
  for (let side = 1; side >= -1; side -= 2) {
    const ang = fl * k, ca = Math.cos(ang), sa = Math.sin(ang), span = W2.span * k;
    for (let i = 0; i < 5; i++) { const out0 = WING_V[i] * span; LP[0] = WING_U[i] * (i === 3 ? W2.chord : 1); LP[1] = side * (.22 + out0 * ca); LP[2] = W2.root * V.sq + out0 * sa; worldOf(WP, i * 3); }
    for (let t = 1; t < 4; t++) for (let flip = 0; flip < 2; flip++) { const i1 = flip ? t + 1 : t, i2 = flip ? t : t + 1;
      TRI[0] = WP[0]; TRI[1] = WP[1]; TRI[2] = WP[2]; TRI[3] = WP[i1 * 3]; TRI[4] = WP[i1 * 3 + 1]; TRI[5] = WP[i1 * 3 + 2]; TRI[6] = WP[i2 * 3]; TRI[7] = WP[i2 * 3 + 1]; TRI[8] = WP[i2 * 3 + 2];
      const ux = TRI[3] - TRI[0], uy = TRI[4] - TRI[1], uz = TRI[5] - TRI[2], vx = TRI[6] - TRI[0], vy = TRI[7] - TRI[1], vz = TRI[8] - TRI[2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; TRI[9] = nx / l; TRI[10] = ny / l; TRI[11] = nz / l;
      o = emitTri(out, o); }
  }
  return o;
}
// One leg from V.legs[i] (its hip) to V.legs[j] (its foot): M.leg.sides flat faces round it.
function tube(out, o, i, j) {
  const L = V.legs, rad = M.leg.r, ax = L[i], ay = L[i + 1], az = L[i + 2], dx = L[j] - ax, dy = L[j + 1] - ay, dz = L[j + 2] - az, len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, ux = dx / len, uy = dy / len, uz = dz / len;
  let ex = uy, ey = -ux, ez = 0; if (Math.abs(uz) > .9) { ex = 0; ey = uz; ez = -uy; } const el = Math.sqrt(ex * ex + ey * ey + ez * ez) || 1; ex /= el; ey /= el; ez /= el;
  const fx = uy * ez - uz * ey, fy = uz * ex - ux * ez, fz = ux * ey - uy * ex, n = M.leg.sides;
  TRI[12] = LEG_RGB[0]; TRI[13] = LEG_RGB[1]; TRI[14] = LEG_RGB[2]; TRI[15] = V.alpha;
  for (let s = 0; s < n; s++) { const a0 = s * 6.283185307 / n, a1 = a0 + 6.283185307 / n, am = (a0 + a1) / 2, c0 = Math.cos(a0) * rad, s0 = Math.sin(a0) * rad, c1 = Math.cos(a1) * rad * .7, s1 = Math.sin(a1) * rad * .7, c2 = Math.cos(a0) * rad * .7, s2 = Math.sin(a0) * rad * .7, c3 = Math.cos(a1) * rad, s3 = Math.sin(a1) * rad;
    TRI[9] = Math.cos(am) * ex + Math.sin(am) * fx; TRI[10] = Math.cos(am) * ey + Math.sin(am) * fy; TRI[11] = Math.cos(am) * ez + Math.sin(am) * fz;
    TRI[0] = ax + c0 * ex + s0 * fx; TRI[1] = ay + c0 * ey + s0 * fy; TRI[2] = az + c0 * ez + s0 * fz; TRI[3] = ax + c3 * ex + s3 * fx; TRI[4] = ay + c3 * ey + s3 * fy; TRI[5] = az + c3 * ez + s3 * fz;
    TRI[6] = ax + dx + c1 * ex + s1 * fx; TRI[7] = ay + dy + c1 * ey + s1 * fy; TRI[8] = az + dz + c1 * ez + s1 * fz; o = emitTri(out, o);
    TRI[3] = TRI[6]; TRI[4] = TRI[7]; TRI[5] = TRI[8]; TRI[6] = ax + dx + c2 * ex + s2 * fx; TRI[7] = ay + dy + c2 * ey + s2 * fy; TRI[8] = az + dz + c2 * ez + s2 * fz; o = emitTri(out, o); }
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
    // a soft shadow along its body
    for (let i = 0; i < NST; i += 2) { const x = R.st[i * 4], y = R.st[i * 4 + 1], c = Math.cos(R.st[i * 4 + 3]), s = Math.sin(R.st[i * 4 + 3]); strip(x, y, c, s, R.len / (NST - 1) * 1.1, M.half * 1.15, (Number(surfaceZ(map, x, y)) || 0) + .02, 0, .4, 0, 0); }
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

// The Bloodstorm (bloodstorm.ts), anywhere she is: blended, the puddles of her dash and the wake's ripples round her feet; in
// light, the smear of her blood dash and the sprays off the blade's foes. `fx`, `fy`: her feet.
export function bloodstormDecalsBlend(g, room, DV, surfaceZ, fx, fy) {
  const K = bloodstormView(g); if (!K?.on || !g.map) return 0; DQ.room = room; DQ.DV = DV; DQ.n = 0; const ps = Number(g.save?.playSeconds) || 0, Dd = BLOODSTORM.dash, Wk = BLOODSTORM.wake;
  for (let i = 0; i < K.puddles.length; i += 3) { const k = 1 - (ps - K.puddles[i + 2]) / Dd.life; if (!(k > 0) || k > 1.01) continue; const x = K.puddles[i], y = K.puddles[i + 1], r = .38 + .12 * (1 - k), z = (Number(surfaceZ(g.map, x, y)) || 0) + .03;
    flat(x - r, y - r * .8, x + r, y + r * .8, z, 16, .7 * Math.min(1, k * 2), 0x7a0010, 0); }
  for (let i = 0; i < K.ripples.length; i += 3) { const k = 1 - (ps - K.ripples[i + 2]) / Wk.life; if (!(k > 0) || k > 1.01) continue; const x = K.ripples[i], y = K.ripples[i + 1], r = .3 + (1 - k) * .9, z = (Number(surfaceZ(g.map, x, y)) || 0) + .04;
    flat(x - r, y - r, x + r, y + r, z, 16, .6 * k, 0xa0101e, 2); }
  // blood-soaked foes (1541): a red stain at their feet as it builds
  const Sk = BLOODSTORM.soak;
  for (let i = 0; i < K.soakFoes.length; i++) { const e = K.soakFoes[i], lv = K.soakLv[i]; if (!e || e.dead || !(lv > 0)) continue; const x = e.x + .5, y = e.y + .75, r = .42 * Math.max(1, (Number(e.bodyRadius) || .38) / .38), z = (Number(surfaceZ(g.map, x, y)) || 0) + .035;
    flat(x - r, y - r * .8, x + r, y + r * .8, z, 16, .55 * lv / Sk.cap, 0x8a0414, 0); }
  // viscera piles: a dark heap of gore on the ground, fading its last seconds
  const Vs = BLOODSTORM.viscera;
  for (let i = 0; i < K.piles.length; i += 3) { const age = ps - K.piles[i + 2]; if (!(age >= 0) || age > Vs.life) continue; const x = K.piles[i], y = K.piles[i + 1], f = Math.min(1, (Vs.life - age) / Vs.fade), z = (Number(surfaceZ(g.map, x, y)) || 0) + .04;
    flat(x - .42, y - .32, x + .42, y + .32, z, 16, .85 * f, 0x46000a, 0); flat(x - .24, y - .2, x + .24, y + .2, z + .01, 16, .9 * f, 0x80061a, 0); }
  // the volatile blood flame's rings: a red ring racing out on the ground
  const Vo = BLOODSTORM.volatile;
  for (let i = 0; i < K.waves.length; i += 3) { const k = (ps - K.waves[i + 2]) / Vo.life; if (!(k >= 0) || k > 1) continue; const x = K.waves[i], y = K.waves[i + 1] + .3, r = Vo.radius * (.25 + .75 * Math.sqrt(k)), z = (Number(surfaceZ(g.map, x, y)) || 0) + .045;
    flat(x - r, y - r, x + r, y + r, z, 16, .8 * (1 - k * k), 0xc01018, 2); }
  DQ.room = DQ.DV = null; return DQ.n;
}
export function bloodstormDecalsGlow(g, room, DV, surfaceZ, fx, fy) {
  const K = bloodstormView(g); if (!K?.on || !g.map) return 0; DQ.room = room; DQ.DV = DV; DQ.n = 0; const ps = Number(g.save?.playSeconds) || 0;
  if (K.smear > .02) { const z = (Number(surfaceZ(g.map, fx, fy)) || 0) + .05, r = .7; flat(fx - r, fy - r, fx + r, fy + r, z, 11, .9 * K.smear, 0xc8101e, 0); strip(fx, fy, 1, 0, .25, .25, z + .9, 11, .8 * K.smear, 0xd01020, 0); }
  for (let i = 0; i < K.sprays.length; i += 3) { const t = (ps - K.sprays[i + 2]) / BLOODSTORM.blade.sprayLife; if (!(t >= 0) || t > 1) continue; const x = K.sprays[i], y = K.sprays[i + 1], z = (Number(surfaceZ(g.map, x, y)) || 0) + .1, r = .35 + t * .6;
    flat(x - r, y - r, x + r, y + r, z, 11, (1 - t) * 1.1, 0xe0101c, 0); }
  // the volatile blood flame's tongues riding its ring, in light
  const Vo = BLOODSTORM.volatile;
  for (let i = 0; i < K.waves.length; i += 3) { const k = (ps - K.waves[i + 2]) / Vo.life; if (!(k >= 0) || k > 1) continue; const cx = K.waves[i], cy = K.waves[i + 1] + .3, r = Vo.radius * (.25 + .75 * Math.sqrt(k)), z0 = (Number(surfaceZ(g.map, cx, cy)) || 0) + .08, a = 1 - k * k;
    for (let j = 0; j < Vo.tongues; j++) { const q = j * 6.2832 / Vo.tongues + k * 1.4, x = cx + Math.cos(q) * r, y = cy + Math.sin(q) * r, h = (.22 + .12 * ((j * 5) % 3) / 2) * (1 - k * .5);
      strip(x, y, 0, 1, .07, .07, z0 + h * .5, 11, a, j % 2 ? 0xff5a1e : 0xff2a14, 1); flat(x - .16, y - .16, x + .16, y + .16, z0, 11, .7 * a, 0xff3018, 0); } }
  // viscera: a fresh pile's burst; the piles' wet glint; the banked charges' pips over her blade hand and the coat's flash
  const Vs = BLOODSTORM.viscera;
  for (let i = 0; i < K.piles.length; i += 3) { const age = ps - K.piles[i + 2]; if (!(age >= 0) || age > Vs.life) continue; const x = K.piles[i], y = K.piles[i + 1], z = (Number(surfaceZ(g.map, x, y)) || 0) + .08, f = Math.min(1, (Vs.life - age) / Vs.fade);
    flat(x - .16, y - .12, x + .06, y - .02, z, 11, .35 * f, 0xff5050, 0);
    if (age < Vs.burst) { const k = age / Vs.burst, r = .4 + k * 1.1; flat(x - r, y - r, x + r, y + r, z + .02, 11, 1 - k, 0xd00818, 0); } }
  if (K.charges > 0) { const z = (Number(surfaceZ(g.map, fx, fy)) || 0); for (let j = 0; j < Vs.bank; j++) { const lit = j < K.charges, x = fx + .42, y = fy - .1, h = z + 1.05 + j * .2, r = lit ? .1 : .07; flat(x - r, y - r, x + r, y + r, h, 11, lit ? 1 : .25, lit ? 0xff3a28 : 0x50000a, 0); }
    const c = ps - K.coatAt; if (c >= 0 && c < .4) { const k = c / .4, r = .4 + k * .7; flat(fx - r, fy - r, fx + r, fy + r, z + .06, 11, 1 - k, 0xff4020, 0); } }
  // the gourd's faint gold tingle on a blood-soaked foe
  const Sk = BLOODSTORM.soak;
  for (let i = 0; i < K.soakFoes.length; i++) { const e = K.soakFoes[i]; if (!e || e.dead) continue; const sp = ps - K.soakSpark[i]; if (!(sp >= 0 && sp < Sk.tingle.life)) continue; const f = 1 - sp / Sk.tingle.life, x = e.x + .5, y = e.y + .75, z = (Number(surfaceZ(g.map, x, y)) || 0) + .55;
    flat(x - .22, y - .22, x + .22, y + .22, z, 11, .9 * f, 0xffc840, 0); }
  DQ.room = DQ.DV = null; return DQ.n;
}
