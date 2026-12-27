// The Unfolder's shared pose (both views draw from it, so they agree): its six face plates, its core and (the Hypercube) its inner cube,
// laid in the world from the runtime's pose contract (unfolder-moves.ts; never timing). A face is a square of side UNFOLDER.face: its
// centre (x, y absolute tiles, the tile's centre +.5; z tiles up), its normal (the stone's outer side) and two in-plane axes.
//
// The cube's faces (local, before its turn): 0 the bottom (-z), 1 the +u side, 2 the top, 3 the -u side, 4 the +v side, 5 the -v side.
// Unfolding is a blend from the turning cube to the shape, `open` 0..1, each face on its own clock (UNFOLDER_MOTION.stagger: a cascade,
// each face snapping past its mark and settling: an ease-out-back of UNFOLDER_MOTION.back):
//   cross    a cube net (e.unfNet, UNFOLDER_NETS: the classic cross is net 0) by exact hinges: face i of the pose is cell i of the net,
//            the hub (cell 0) the bottom face; every other face swings about its edge with its parent cell (a tree read once from the
//            net), deeper faces later, so the net lands with its outer faces down and its gold-veined insides up, the hub over her;
//   strip    the six faces in a line out from the core along the heading (its form, e.unfForm: flat, stairs or a twisting ribbon);
//   crown    four walls standing round the cage's square (folding inward with e.unfCage; a broken one lies flat), the other two its lid
//            (a leaning vee or a turning stack), the core between them;
//   theorem  the six raised round the core: a tilted ring, a rising spiral or a fan standing behind it.
// Shut, its faces stand a little off the cube along their seams (breathing, each face its own phase) and turn a little each on its own
// (UNFOLDER_MOTION.seam, wobble): light leaks between them. Between moves e.unfFl runs a flourish: it rearranges its own faces (a burst,
// a carousel, a floating tower, a flat ring) and snaps back together. All of it is presentation, a function of the pose contract and `t`.
// The Edge Roll tumbles the closed cube about its leading edge (e.unfRollA about the lane's sideways axis). Pure; one scratch pose.
import { UNFOLDER, UNFOLDER_NETS, UNFOLDER_MOTION } from "./unfolder.js?v=r1478-60eed5ee41bb";

const F = UNFOLDER.face, H = F / 2, TAU = Math.PI * 2, MO = UNFOLDER_MOTION;
const clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x, smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
// The snap: an ease-out-back (past its mark by a little, then settled), exactly 0 at 0 and 1 at 1.
const BK = MO.back, backOut = (x) => { x = clamp01(x) - 1; return 1 + (BK + 1) * x * x * x + BK * x * x; };
export const UNF_FACES = 6;
// The pose: per face 12 numbers (centre 3, normal 3, axis a 3, axis b 3), then the core and the inner cube. `leak`: how much light
// shows through its seams (shut, breathing apart); `fl`: a flourish's swell (0 none).
export function createUnfolderPose() {
  return { x: 0, y: 0, alt: 0, open: 0, shape: "cube", seam: 1, coreK: 0, hyper: 0, cage: 0, scale: 1, f: new Float64Array(UNF_FACES * 12), half: H, leak: 0, fl: 0, net: 0,
    core: { x: 0, y: 0, z: 0, s: 0, spin: 0 }, inner: { x: 0, y: 0, z: 0, s: 0, f: new Float64Array(UNF_FACES * 12) } };
}
// The closed cube's faces in its own frame: normal, axis a (b = n x a).
const CUBE_N = [[0, 0, -1], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 1, 0], [0, -1, 0]];
const CUBE_A = [[1, 0, 0], [0, 1, 0], [1, 0, 0], [0, 1, 0], [1, 0, 0], [1, 0, 0]];
// Each net's hinge tree, read once (module load; frozen data in, typed arrays out): its faces in an order where a parent comes before
// its children, each face's parent cell and depth (the hub 0).
export const NET_TREES = Object.freeze(UNFOLDER_NETS.map((N) => {
  const n = N.cells.length, order = new Int8Array(n), parent = new Int8Array(n).fill(-1), depth = new Int8Array(n), seen = new Uint8Array(n); let head = 0, tail = 0;
  order[tail++] = 0; seen[0] = 1;
  while (head < tail) { const i = order[head++]; for (let j = 0; j < n; j++) if (!seen[j] && Math.abs(N.cells[j][0] - N.cells[i][0]) + Math.abs(N.cells[j][1] - N.cells[i][1]) === 1) { seen[j] = 1; parent[j] = i; depth[j] = depth[i] + 1; order[tail++] = j; } }
  return Object.freeze({ order, parent, depth, cells: N.cells });
}));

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
// A net's hinged faces at `open` (0 the cube, 1 flat), in the cube's local frame (the hub's centre at (0, 0, -H)), into HX. Each face's
// placement is its parent's, turned about their shared edge: a rotation M and offset t per face (TM), so the cascade composes exactly.
const TM = new Float64Array(6 * 12), RQ = new Float64Array(9);
function netLocal(n, open) {
  const T = NET_TREES[n] || NET_TREES[0], St = MO.stagger;
  for (let j = 0; j < 6; j++) {
    const i = T.order[j], o = i * 12, cu = T.cells[i][0] * F, cv = T.cells[i][1] * F;
    if (j === 0) { TM.fill(0, o, o + 12); TM[o] = TM[o + 4] = TM[o + 8] = 1; }
    else {
      const p = T.parent[i], po = p * 12, pu = T.cells[p][0] * F, pv = T.cells[p][1] * F, dx = Math.sign(cu - pu), dy = Math.sign(cv - pv);
      const th = Math.PI / 2 * backOut((open - (T.depth[i] - 1) * St.depth) / St.span), phi = Math.PI / 2 - th; // phi: its fold against its parent (pi/2 shut, 0 flat)
      // the rotation about the hinge's axis (dy, -dx, 0) by phi (it rises toward the inside, +z in the net's own frame)
      const kx = dy, ky = -dx, c = Math.cos(phi), sn = Math.sin(phi), t1 = 1 - c;
      RQ[0] = t1 * kx * kx + c; RQ[1] = t1 * kx * ky; RQ[2] = -sn * ky; RQ[3] = t1 * kx * ky; RQ[4] = t1 * ky * ky + c; RQ[5] = sn * kx; RQ[6] = sn * ky; RQ[7] = -sn * kx; RQ[8] = c; // by columns
      // M = Mp * RQ; t = Mp (e - RQ e) + tp, e the hinge's midpoint
      for (let col = 0; col < 3; col++) for (let row = 0; row < 3; row++) TM[o + col * 3 + row] = TM[po + row] * RQ[col * 3] + TM[po + 3 + row] * RQ[col * 3 + 1] + TM[po + 6 + row] * RQ[col * 3 + 2];
      const ex = (pu + cu) / 2, ey = (pv + cv) / 2, ez = -H, qx = ex - (RQ[0] * ex + RQ[3] * ey + RQ[6] * ez), qy = ey - (RQ[1] * ex + RQ[4] * ey + RQ[7] * ez), qz = ez - (RQ[2] * ex + RQ[5] * ey + RQ[8] * ez);
      for (let row = 0; row < 3; row++) TM[o + 9 + row] = TM[po + row] * qx + TM[po + 3 + row] * qy + TM[po + 6 + row] * qz + TM[po + 9 + row];
    }
    const M = o; // centre M (cu, cv, -H) + t; normal M (0, 0, -1); axis a M (1, 0, 0)
    set(i, TM[M] * cu + TM[M + 3] * cv - TM[M + 6] * H + TM[M + 9], TM[M + 1] * cu + TM[M + 4] * cv - TM[M + 7] * H + TM[M + 10], TM[M + 2] * cu + TM[M + 5] * cv - TM[M + 8] * H + TM[M + 11],
      -TM[M + 6], -TM[M + 7], -TM[M + 8], TM[M], TM[M + 1], TM[M + 2]);
  }
}
// Blend face i from the cube pose (already in `out`) toward a target (world), `k`; mid-swing the face bows outward along `bx, by`.
function blendTo(out, i, k, cx, cy, cz, nx, ny, nz, ax, ay, az) {
  const o = i * 12, j = 1 - k, bow = Math.sin(Math.PI * k) * .6;
  const ox = out[o + 3], oy = out[o + 4], oz = out[o + 5];
  put(out, i, out[o] * j + cx * k, out[o + 1] * j + cy * k, out[o + 2] * j + cz * k + bow * H * .5, ox * j + nx * k + (ox + nx) * bow * .2, oy * j + ny * k + (oy + ny) * bow * .2, oz * j + nz * k + bow, out[o + 6] * j + ax * k, out[o + 7] * j + ay * k, out[o + 8] * j + az * k);
}

// ---------------------------------------------------------------- shut: its seams breathing, its faces turning, its flourishes
// Face i of `out` stood off along its normal by `g` and turned a little about its own axes (a small turn: re-orthonormalised by put).
function shimmer(out, i, g, al, be) {
  const o = i * 12, nx = out[o + 3], ny = out[o + 4], nz = out[o + 5], ax = out[o + 6], ay = out[o + 7], az = out[o + 8], bx = out[o + 9], by = out[o + 10], bz = out[o + 11];
  put(out, i, out[o] + nx * g, out[o + 1] + ny * g, out[o + 2] + nz * g, nx + ax * al + bx * be, ny + ay * al + by * be, nz + az * al + bz * be, ax - nx * al, ay - ny * al, az - nz * al);
}
// A face's own phase, from its normal in the cube's frame (so the same face keeps its phase as the cube turns into a net).
const phaseOf = (x, y, z) => 1.7 * x + 2.9 * y + 4.3 * z + 3;
// The flourish's swell for a face (`q` its own progress 0..1): out with a snap, held, back with a snap that settles (a little past shut).
const swell = (q) => q <= 0 || q >= 1 ? 0 : q < .32 ? backOut(q / .32) : q < .58 ? 1 : 1 - backOut((q - .58) / .42);
const FL_KINDS = MO.flourish.kinds, SP = new Float64Array(3);
// (x, y, z) turned `a` about the unit axis (kx, ky, kz), into SP.
function spinAbout(x, y, z, kx, ky, kz, a) { const c = Math.cos(a), s = Math.sin(a), d = (kx * x + ky * y + kz * z) * (1 - c);
  SP[0] = x * c + (ky * z - kz * y) * s + kx * d; SP[1] = y * c + (kz * x - kx * z) * s + ky * d; SP[2] = z * c + (kx * y - ky * x) * s + kz * d; }
function flourishFaces(f, kind, fl, cx, cy, cz, h, s, t) {
  const name = FL_KINDS[kind] || FL_KINDS[0]; let most = 0;
  for (let i = 0; i < 6; i++) {
    const q = clamp01((fl - i * .07) / .65), w = swell(q), o = i * 12; most = Math.max(most, w); if (!w && name !== "carousel") continue;
    if (name === "burst") { // out along its normal, a quarter turn about it, and back
      const nx = f[o + 3], ny = f[o + 4], nz = f[o + 5], tw = w * Math.PI / 2 * (i % 2 ? 1 : -1), c = Math.cos(tw), sn = Math.sin(tw);
      put(f, i, f[o] + nx * w * h * .6, f[o + 1] + ny * w * h * .6, f[o + 2] + nz * w * h * .6, nx, ny, nz, f[o + 6] * c + f[o + 9] * sn, f[o + 7] * c + f[o + 10] * sn, f[o + 8] * c + f[o + 11] * sn);
    } else if (name === "carousel") { // the sides slide out and round a quarter turn about the cube's own upright; top and bottom part
      rot(0, 0, 1); const ux = V[0], uy = V[1], uz = V[2], nu = f[o + 3] * ux + f[o + 4] * uy + f[o + 5] * uz, vert = Math.abs(nu) > .7;
      const spin = vert ? 0 : Math.PI / 2 * backOut((q - .15) / .6), out = vert ? Math.sign(nu) * w * h * .45 : w * h * .5;
      spinAbout(f[o] - cx, f[o + 1] - cy, f[o + 2] - cz, ux, uy, uz, spin); const px = SP[0], py = SP[1], pz = SP[2], m = Math.hypot(px, py, pz) || 1;
      spinAbout(f[o + 3], f[o + 4], f[o + 5], ux, uy, uz, spin); const nx = SP[0], ny = SP[1], nz = SP[2]; spinAbout(f[o + 6], f[o + 7], f[o + 8], ux, uy, uz, spin);
      if (vert) put(f, i, cx + px + ux * out, cy + py + uy * out, cz + pz + uz * out, nx, ny, nz, SP[0], SP[1], SP[2]);
      else put(f, i, cx + px + px / m * out, cy + py + py / m * out, cz + pz + pz / m * out, nx, ny, nz, SP[0], SP[1], SP[2]);
    } else if (name === "tower") { // a floating column of flat faces, each turned a little more: a spiral stair
      const tz = cz + (i - 2.5) * h * .42, a = i * .3 + t * .4; blendTo(f, i, w, cx, cy, tz, 0, 0, i % 2 ? 1 : -1, Math.cos(a), Math.sin(a), 0);
    } else { // ring: spread flat round its centre, tipped outward
      const a = i * TAU / 6 + t * .3, c = Math.cos(a), sn = Math.sin(a), R = F * s * 1.05; blendTo(f, i, w, cx + c * R, cy + sn * R, cz, c * .45, sn * .45, .9, -sn, c, 0);
    }
  }
  return most;
}
// A face's own clock in a staggered opening (k 0..1): `order` its place in the cascade.
const faceK = (open, order) => backOut((open - order * MO.stagger.order) / (1 - 5 * MO.stagger.order));

// ---------------------------------------------------------------- the pose
// `t` seconds (0: still, as the Bestiary's portrait), `scale` the art's size.
export function unfolderPose(e, t, P, scale = 1) {
  const open = clamp01(Number(e.unfOpen) || 0), shape = e.unfShape || "cube", s = scale, h = H * s, alt = Math.max(0, Number(e.unfAlt) || 0);
  P.x = (Number(e.x) || 0) + .5; P.y = (Number(e.y) || 0) + .5; P.alt = alt; P.open = open; P.shape = shape; P.scale = s; P.half = h;
  P.seam = clamp01(e.unfSeam ?? 1); P.coreK = clamp01(e.unfCore ?? 0); P.hyper = clamp01(e.unfHyper ?? 0); P.cage = clamp01(e.unfCage ?? 0);
  const k = smooth(open), ang = Number(e.unfAngle) || 0, yaw = mixAngle(Number(e.unfYaw) || 0, ang, smooth(Math.min(1, open * 2.5))), tilt = (Number(e.unfTilt) || 0) * (1 - k);
  const lx = Number(e.unfLaneX) || 1, ly = Number(e.unfLaneY) || 0, rollA = shape === "cube" ? Number(e.unfRollA) || 0 : 0, form = Math.max(0, Math.floor(Number(e.unfForm) || 0));
  const cx = P.x, cy = P.y, cz = alt + h, f = P.f, net = Math.max(0, Math.min(NET_TREES.length - 1, Math.floor(Number(e.unfNet) || 0))); P.net = net;
  // shut, its seams breathe apart and each face turns a little on its own (gone as it opens; still in a portrait or reduced motion)
  const shut = 1 - k, Sm = MO.seam, Wb = MO.wobble;
  if (shape === "cross") { // exact hinges, turned by the cube's (untilting) turn
    turnOf(yaw, tilt, 0, lx, ly); netLocal(net, open);
    for (let i = 0; i < 6; i++) { const o = i * 9; rot(HX[o] * s, HX[o + 1] * s, HX[o + 2] * s); const px = V[0], py = V[1], pz = V[2]; rot(HX[o + 3], HX[o + 4], HX[o + 5]); const nx = V[0], ny = V[1], nz = V[2]; rot(HX[o + 6], HX[o + 7], HX[o + 8]);
      put(f, i, cx + px, cy + py, cz + pz, nx, ny, nz, V[0], V[1], V[2]);
      if (shut > 1e-3) { const ph = phaseOf(HX[o + 3], HX[o + 4], HX[o + 5]); shimmer(f, i, shut * s * (Sm.base + Sm.breathe * (.5 + .5 * Math.sin(t * Sm.rate + ph))), shut * Wb.amp * Math.sin(t * Wb.rate + ph * 1.3), shut * Wb.amp * Math.cos(t * Wb.rate * .8 + ph)); } }
  } else {
    turnOf(yaw, tilt, rollA, lx, ly); cubeFaces(f, cx, cy, cz, s);
    if (shut > 1e-3) for (let i = 0; i < 6; i++) { const n = CUBE_N[i], ph = phaseOf(n[0], n[1], n[2]); shimmer(f, i, shut * s * (Sm.base + Sm.breathe * (.5 + .5 * Math.sin(t * Sm.rate + ph))), shut * Wb.amp * Math.sin(t * Wb.rate + ph * 1.3), shut * Wb.amp * Math.cos(t * Wb.rate * .8 + ph)); }
    if (open > 0 && shape !== "cube") {
      const ca = Math.cos(ang), sa = Math.sin(ang);
      if (shape === "strip") { // a line out from the core along the heading, insides up: flat, stepping down to its tip, or a ribbon twisting flat
        for (let i = 0; i < 6; i++) { const u = h + i * F * s, kk = faceK(open, i), px = cx + ca * u, py = cy + sa * u;
          if (form === 1) blendTo(f, i, kk, px, py, alt + (5 - i) * .3 * s, 0, 0, -1, ca, sa, 0); // stairs: highest at the core, its tip low (jump it there)
          else if (form === 2) { const psi = Math.PI / 2 * (1 - i / 5), sp = Math.sin(psi), cp = Math.cos(psi); blendTo(f, i, kk, px, py, alt + h * sp, -sa * sp, ca * sp, -cp, ca, sa, 0); } // twist: on edge at the core, flat at the tip
          else blendTo(f, i, kk, px, py, alt, 0, 0, -1, ca, sa, 0); } }
      else if (shape === "crown") { // four walls round the cage (on the ground: alt is 0 there), the other two its lid
        const hw = UNFOLDER.crown.half * s, phi = P.cage * 1.35, broken = Number(e.unfBroken) || 0, O = WALL_OUT;
        for (let w = 0; w < 4; w++) { const ox = O[w][0], oy = O[w][1], lie = broken & (1 << w), sg = lie ? 1 : -1, ph = lie ? Math.PI / 2 : phi, sp = Math.sin(ph), cp = Math.cos(ph);
          // its up leans in as it folds (a broken one falls outward, flat); its outer side turns up (down, broken)
          const ux = ox * sg * sp, uy = oy * sg * sp, bx = cx + ox * hw, by = cy + oy * hw;
          blendTo(f, WALL_FACE[w], faceK(open, w), bx + ux * h, by + uy * h, alt + cp * h, ox * cp, oy * cp, -sg * sp, -oy, ox, 0); }
        const top = alt + F * s + h * .9, k0 = faceK(open, 4), k2 = faceK(open, 5);
        if (form === 1) { const a = t * .8, c = Math.cos(a), sn = Math.sin(a), zc = alt + F * s * .95; blendTo(f, 0, k0, cx, cy, zc - h * .5, 0, 0, -1, c, sn, 0); blendTo(f, 2, k2, cx, cy, zc + h * .5, 0, 0, 1, c, -sn, 0); } // a stack: two plates turning against each other, the core between
        else { blendTo(f, 0, k0, cx - h * .35, cy, top, .61, .61, .5, .71, -.71, 0); blendTo(f, 2, k2, cx + h * .35, cy, top, -.61, .61, .5, .71, .71, 0); } } // a vee: the crown's two points, leaning back
      else if (shape === "theorem") { // raised round the core: a tilted ring, a rising spiral, a fan standing behind it
        const ring = (F * 1.02) * s, spin = (Number(e.unfYaw) || 0) * .6;
        for (let i = 0; i < 6; i++) { const kk = faceK(open, i);
          if (form === 1) { const a = spin + i * TAU / 7, c = Math.cos(a), sn = Math.sin(a), R = ring * (.72 + .11 * i), tl = .5; blendTo(f, i, kk, cx + c * R, cy + sn * R, cz - h * .9 + i * .42 * s, c * Math.cos(tl), sn * Math.cos(tl), Math.sin(tl), -sn, c, 0); }
          else if (form === 2) { const b = (i - 2.5) * .44 + Math.sin(t * .7) * .08, sb = Math.sin(b), cb = Math.cos(b), R = ring * 1.08; blendTo(f, i, kk, cx + sb * R, cy - .4 * s, cz + cb * R * .7 - h * .2, sb * .35, .9, cb * .35, cb, 0, -sb); }
          else { const a = spin + i * TAU / 6, c = Math.cos(a), sn = Math.sin(a), tl = .7; blendTo(f, i, kk, cx + c * ring, cy + sn * ring, cz, c * Math.cos(tl), sn * Math.cos(tl), Math.sin(tl), -sn, c, 0); } } }
    }
  }
  // a flourish between moves (shut, still: no roll): it rearranges its own faces and snaps back
  const fl = clamp01(Number(e.unfFl) || 0); P.fl = 0;
  if (fl > 0 && shape === "cube" && open < .02 && !rollA) P.fl = flourishFaces(f, Math.floor(Number(e.unfFlK) || 0), fl, cx, cy, cz, h, s, t);
  P.leak = shut * P.seam * (.55 + .45 * Math.sin(t * Sm.rate * .7)) + P.fl;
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
