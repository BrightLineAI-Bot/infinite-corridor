// The Unfolder's shared pose (both views draw from it, so they agree): its six face plates, its core and (the Hypercube) its inner cube,
// laid in the world from the runtime's pose contract (unfolder-moves.ts; never timing). A face is a square of side UNFOLDER.face: its
// centre (x, y absolute tiles, the tile's centre +.5; z tiles up), its normal (the stone's outer side) and two in-plane axes.
//
// The cube's faces (local, before its turn): 0 the bottom (-z), 1 the +u side, 2 the top, 3 the -u side, 4 the +v side, 5 the -v side.
// Unfolding is a blend from the turning cube to the shape, `open` 0..1:
//   cross    exact hinges: the four sides swing down about the bottom's edges (the top rides on the +u side's far edge, swinging twice as
//            far), so the net lands with its outer faces down and its gold-veined insides up: the column runs along the heading;
//   strip    the six faces in a line out from the core along the heading, low over the ground;
//   crown    four walls standing round the cage's square (folding inward with e.unfCage; a broken one lies flat), the other two
//            leaning back in a V above as its crown, the core between them;
//   theorem  the six raised in a tilted ring round the core.
// The Edge Roll tumbles the closed cube about its leading edge (e.unfRollA about the lane's sideways axis). Pure; one scratch pose.
import { UNFOLDER } from "./unfolder.js?v=r1474-f8e39112861b";

const F = UNFOLDER.face, H = F / 2, TAU = Math.PI * 2;
const clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x, smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
export const UNF_FACES = 6;
// The pose: per face 12 numbers (centre 3, normal 3, axis a 3, axis b 3), then the core and the inner cube.
export function createUnfolderPose() {
  return { x: 0, y: 0, alt: 0, open: 0, shape: "cube", seam: 1, coreK: 0, hyper: 0, cage: 0, scale: 1, f: new Float64Array(UNF_FACES * 12), half: H,
    core: { x: 0, y: 0, z: 0, s: 0, spin: 0 }, inner: { x: 0, y: 0, z: 0, s: 0, f: new Float64Array(UNF_FACES * 12) } };
}
// The closed cube's faces in its own frame: normal, axis a (b = n x a).
const CUBE_N = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
const CUBE_A = [[1, 0, 0], [0, 1, 0], [1, 0, 0], [0, 1, 0], [1, 0, 0], [1, 0, 0]];

// ---------------------------------------------------------------- small vector helpers on a scratch (no allocation per frame)
const R = new Float64Array(9), M9 = new Float64Array(9), RR = new Float64Array(9); // the current turn (columns: the cube's x, y, z in the world), scratch
function turnOf(yaw, tilt, rollA, lx, ly) {
  // tilt about local x, then yaw about z, then the roll about the lane's sideways axis (k = (-ly, lx, 0))
  const ct = Math.cos(tilt), st = Math.sin(tilt), cy = Math.cos(yaw), sy = Math.sin(yaw), m = M9;
  m[0] = cy; m[1] = sy; m[2] = 0; m[3] = -sy * ct; m[4] = cy * ct; m[5] = st; m[6] = sy * st; m[7] = -cy * st; m[8] = ct; // Ryaw * Rtilt, by columns
  if (rollA) { const L = Math.hypot(lx, ly) || 1, kx = -ly / L, ky = lx / L, kz = 0, c = Math.cos(rollA), s = Math.sin(rollA), t = 1 - c, rr = RR;
    rr[0] = t * kx * kx + c; rr[1] = t * kx * ky + s * kz; rr[2] = t * kx * kz - s * ky; rr[3] = t * kx * ky - s * kz; rr[4] = t * ky * ky + c; rr[5] = t * ky * kz + s * kx; rr[6] = t * kx * kz + s * ky; rr[7] = t * ky * kz - s * kx; rr[8] = t * kz * kz + c;
    for (let col = 0; col < 3; col++) { const a = m[col * 3], b = m[col * 3 + 1], d = m[col * 3 + 2];
      R[col * 3] = rr[0] * a + rr[3] * b + rr[6] * d; R[col * 3 + 1] = rr[1] * a + rr[4] * b + rr[7] * d; R[col * 3 + 2] = rr[2] * a + rr[5] * b + rr[8] * d; } }
  else for (let i = 0; i < 9; i++) R[i] = m[i];
}
const V = new Float64Array(3);
function rot(x, y, z) { V[0] = R[0] * x + R[3] * y + R[6] * z; V[1] = R[1] * x + R[4] * y + R[7] * z; V[2] = R[2] * x + R[5] * y + R[8] * z; return V; }
const mixAngle = (a, b, k) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + d * k; };
// Write face i of `out` (centre, normal, axis a); b = n x a, re-orthonormalised.
function put(out, i, cx, cy, cz, nx, ny, nz, ax, ay, az) {
  let m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m; const d = ax * nx + ay * ny + az * nz; ax -= d * nx; ay -= d * ny; az -= d * nz; m = Math.hypot(ax, ay, az);
  if (m < 1e-6) { ax = Math.abs(nz) < .9 ? 0 : 1; ay = 0; az = Math.abs(nz) < .9 ? 1 : 0; const d2 = ax * nx + az * nz; ax -= d2 * nx; ay -= d2 * ny; az -= d2 * nz; m = Math.hypot(ax, ay, az) || 1; }
  ax /= m; ay /= m; az /= m; const o = i * 12;
  out[o] = cx; out[o + 1] = cy; out[o + 2] = cz; out[o + 3] = nx; out[o + 4] = ny; out[o + 5] = nz; out[o + 6] = ax; out[o + 7] = ay; out[o + 8] = az;
  out[o + 9] = ny * az - nz * ay; out[o + 10] = nz * ax - nx * az; out[o + 11] = nx * ay - ny * ax;
}
// The closed cube's faces (local centre on its own centre), turned, laid at (ox, oy, oz), side `s`.
function cubeFaces(out, ox, oy, oz, s) { const h = H * s;
  for (let i = 0; i < 6; i++) { const n = CUBE_N[i], a = CUBE_A[i]; rot(n[0], n[1], n[2]); const nx = V[0], ny = V[1], nz = V[2]; rot(a[0], a[1], a[2]); put(out, i, ox + nx * h, oy + ny * h, oz + nz * h, nx, ny, nz, V[0], V[1], V[2]); } }
// The cross's hinged faces at swing `th` (0 shut .. pi/2 flat), in the cube's local frame, turned by R, laid about the cube's centre.
const HX = new Float64Array(6 * 9);
const WALL_OUT = [[0, -1], [1, 0], [0, 1], [-1, 0]], WALL_FACE = [5, 1, 4, 3]; // the cage's sides (north, east, south, west: the runtime's wall `side`) and the faces that stand there
function set(i, cx, cy, cz, nx, ny, nz, ax, ay, az) { const o = i * 9; HX[o] = cx; HX[o + 1] = cy; HX[o + 2] = cz; HX[o + 3] = nx; HX[o + 4] = ny; HX[o + 5] = nz; HX[o + 6] = ax; HX[o + 7] = ay; HX[o + 8] = az; }
function crossLocal(th) {
  const c = Math.cos(th), s = Math.sin(th), c2 = Math.cos(2 * th), s2 = Math.sin(2 * th);
  set(0, 0, 0, -H, 0, 0, -1, 1, 0, 0); // the bottom: the hub, where it stood over her
  set(1, H + H * s, 0, -H + H * c, c, 0, -s, 0, 1, 0); // +u side, about the bottom's +u edge
  { const ex = H + 2 * H * s, ez = -H + 2 * H * c; set(2, ex - H * c2, 0, ez + H * s2, s2, 0, c2, 0, 1, 0); } // the top, on the +u side's far edge
  set(3, -H - H * s, 0, -H + H * c, -c, 0, -s, 0, 1, 0); // -u side
  set(4, 0, H + H * s, -H + H * c, 0, c, -s, 1, 0, 0); // +v side
  set(5, 0, -H - H * s, -H + H * c, 0, -c, -s, 1, 0, 0); // -v side
}
// Blend face i from the cube pose (already in `out`) toward a target (world), `k`; mid-swing the face bows outward along `bx, by`.
function blendTo(out, i, k, cx, cy, cz, nx, ny, nz, ax, ay, az) {
  const o = i * 12, j = 1 - k, bow = Math.sin(Math.PI * k) * .6;
  const ox = out[o + 3], oy = out[o + 4], oz = out[o + 5];
  put(out, i, out[o] * j + cx * k, out[o + 1] * j + cy * k, out[o + 2] * j + cz * k + bow * H * .5, ox * j + nx * k + (ox + nx) * bow * .2, oy * j + ny * k + (oy + ny) * bow * .2, oz * j + nz * k + bow, out[o + 6] * j + ax * k, out[o + 7] * j + ay * k, out[o + 8] * j + az * k);
}

// ---------------------------------------------------------------- the pose
// `t` seconds (0: still, as the Bestiary's portrait), `scale` the art's size.
export function unfolderPose(e, t, P, scale = 1) {
  const open = clamp01(Number(e.unfOpen) || 0), shape = e.unfShape || "cube", s = scale, h = H * s, alt = Math.max(0, Number(e.unfAlt) || 0);
  P.x = (Number(e.x) || 0) + .5; P.y = (Number(e.y) || 0) + .5; P.alt = alt; P.open = open; P.shape = shape; P.scale = s; P.half = h;
  P.seam = clamp01(e.unfSeam ?? 1); P.coreK = clamp01(e.unfCore ?? 0); P.hyper = clamp01(e.unfHyper ?? 0); P.cage = clamp01(e.unfCage ?? 0);
  const k = smooth(open), ang = Number(e.unfAngle) || 0, yaw = mixAngle(Number(e.unfYaw) || 0, ang, smooth(Math.min(1, open * 2.5))), tilt = (Number(e.unfTilt) || 0) * (1 - k);
  const lx = Number(e.unfLaneX) || 1, ly = Number(e.unfLaneY) || 0, rollA = shape === "cube" ? Number(e.unfRollA) || 0 : 0;
  const cx = P.x, cy = P.y, cz = alt + h, f = P.f;
  if (shape === "cross") { // exact hinges, turned by the cube's (untilting) turn
    turnOf(yaw, tilt, 0, lx, ly); crossLocal(k * Math.PI / 2);
    for (let i = 0; i < 6; i++) { const o = i * 9; rot(HX[o] * s, HX[o + 1] * s, HX[o + 2] * s); const px = V[0], py = V[1], pz = V[2]; rot(HX[o + 3], HX[o + 4], HX[o + 5]); const nx = V[0], ny = V[1], nz = V[2]; rot(HX[o + 6], HX[o + 7], HX[o + 8]);
      put(f, i, cx + px, cy + py, cz + pz, nx, ny, nz, V[0], V[1], V[2]); }
  } else {
    turnOf(yaw, tilt, rollA, lx, ly); cubeFaces(f, cx, cy, cz, s);
    if (k > 0 && shape !== "cube") {
      const ca = Math.cos(ang), sa = Math.sin(ang);
      if (shape === "strip") { // a line out from the core along the heading, insides up
        for (let i = 0; i < 6; i++) { const u = h + i * F * s; blendTo(f, i, k, cx + ca * u, cy + sa * u, alt, 0, 0, -1, ca, sa, 0); } }
      else if (shape === "crown") { // four walls round the cage (on the ground: alt is 0 there), the other two crossed above
        const hw = UNFOLDER.crown.half * s, phi = P.cage * 1.35, broken = Number(e.unfBroken) || 0, O = WALL_OUT;
        for (let w = 0; w < 4; w++) { const ox = O[w][0], oy = O[w][1], lie = broken & (1 << w), sg = lie ? 1 : -1, ph = lie ? Math.PI / 2 : phi, sp = Math.sin(ph), cp = Math.cos(ph);
          // its up leans in as it folds (a broken one falls outward, flat); its outer side turns up (down, broken)
          const ux = ox * sg * sp, uy = oy * sg * sp, bx = cx + ox * hw, by = cy + oy * hw;
          blendTo(f, WALL_FACE[w], k, bx + ux * h, by + uy * h, alt + cp * h, ox * cp, oy * cp, -sg * sp, -oy, ox, 0); }
        const top = alt + F * s + h * .9; blendTo(f, 0, k, cx - h * .35, cy, top, .61, .61, .5, .71, -.71, 0); blendTo(f, 2, k, cx + h * .35, cy, top, -.61, .61, .5, .71, .71, 0); } // the crown's two points, leaning back in a V
      else if (shape === "theorem") { // a tilted ring round the core
        const ring = (F * 1.02) * s, spin = (Number(e.unfYaw) || 0) * .6;
        for (let i = 0; i < 6; i++) { const a = spin + i * TAU / 6, c = Math.cos(a), sn = Math.sin(a), tl = .7; blendTo(f, i, k, cx + c * ring, cy + sn * ring, cz, c * Math.cos(tl), sn * Math.cos(tl), Math.sin(tl), -sn, c, 0); } }
    }
  }
  // the core: an octahedron at the cube's centre (over the hub when flat), shown as it opens
  const C = P.core; C.x = cx; C.y = cy; C.z = shape === "cross" ? alt + h * (1 - k * .55) : shape === "strip" ? alt + h * .7 : shape === "crown" ? alt + F * s * .95 : cz; C.s = P.coreK * k * h * .5; C.spin = t * 1.7;
  // the inner cube (the Hypercube): inside the outer one at rest, or on its own lane in an Edge Roll; counter-rotating
  const I = P.inner, hs = UNFOLDER.hyper.inner * s;
  I.x = (Number.isFinite(e.unfInnerX) ? e.unfInnerX : e.x) + .5; I.y = (Number.isFinite(e.unfInnerY) ? e.unfInnerY : e.y) + .5;
  // shut inside the outer cube it is hidden; it shows as the outer one opens, or when it rolls a lane of its own
  const apart = Math.hypot(I.x - P.x, I.y - P.y) > H * .8 ? 1 : 0; I.s = P.hyper * hs * Math.max(apart, smooth(Math.min(1, open * 2))); I.z = Math.max(0, Number(e.unfInnerAlt) || 0) + H * I.s;
  turnOf(Number(e.unfInnerYaw) || 0, .5, Number(e.unfInnerRollA) || 0, Number(e.unfInnerLaneX) || 1, Number(e.unfInnerLaneY) || 0); cubeFaces(I.f, I.x, I.y, I.z, Math.max(1e-3, I.s));
  return P;
}
// A corner of face i (sa, sb = +-1) of a face list.
export function faceCorner(f, i, sa, sb, half, out) { const o = i * 12; out.x = f[o] + (f[o + 6] * sa + f[o + 9] * sb) * half; out.y = f[o + 1] + (f[o + 7] * sa + f[o + 10] * sb) * half; out.z = f[o + 2] + (f[o + 8] * sa + f[o + 11] * sb) * half; return out; }
