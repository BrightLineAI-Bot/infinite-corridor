// Authored Close View bodies for the Skylands' host (sky-angels.ts; monster-pack.ts: the Vane Lantern, the Mask Totem, the Crooked Orrery,
// the Threadwright and the Carillon Strider), the native fallback past the host's own slots (close-view-beast-host.ts). Original designs,
// solid like every other native creature, baked once from the shared primitives, each under the 232-triangle body budget (so a body with
// its three attachments stays inside the 256 a native model may have, at every quality tier: native bodies are the same mesh on every
// tier). Gold, ivory and light; their lenses, cores and lights are `lit` (close-view-gl.ts litAlpha: they glow whatever the light). They
// move through the shared pack joints (close-view-models.ts semanticAngle): 22/23 the Lantern's front and back blades, the Totem's hands
// and the Orrery's triangle and oval; 24 the Strider's clappers; 50-57 the Threadwright's arms; ±1, ±2 four of the Strider's stilts; with
// the attack rows below (ANGEL_JOINT_POSE, merged into close-view-adventure-models.ts ADVENTURE_JOINT_POSE). `axialSpin` parts turn on
// the effect clock (the Orrery's square and the lenses on it), and hold still with Reduced Motion, as every native body's sway does.
import { MESH_FLOATS, ellipsoid, ringLoft, membrane, part, taper, box, flare, curvedTube, verticalLoft } from './close-view-mesh.js?v=r1557-6197d377ab1a';
const curvedTubeArm = (pts) => curvedTube(pts, 3);

const E62 = ellipsoid(6, 2);
const lit = (p) => Object.assign(p, { lit: true });
const spin = (p) => Object.assign(p, { axialSpin: true });
const flat = (points, color, swing = 0, px = 0, pz = 0) => part(membrane(points), 0, 0, 0, 1, 1, 1, color, swing, px, pz);
const rotY = (shape) => shape.map((t) => t.map(([x, y, z]) => [z, y, -x])); // a ring laid flat (its axis up)
const band = (r, sides, w = .025) => ringLoft([[-w, r, 0], [w, r, 0]], sides); // a thin ring, axis forward (X)
// An eye: an almond of light and a dark pupil, in the plane given by its two unit axes (a across, b up) at (x, y, z), `r` across.
// Six triangles (the membrane is double-sided).
function eye(x, y, z, r, a, b, white, pupil, swing = 0, px = 0, pz = 0, spun = false) {
  const P = (u, v, k = 0) => [x + a[0] * u + b[0] * v + k, y + a[1] * u + b[1] * v, z + a[2] * u + b[2] * v];
  const w = flat([P(-r, 0), P(0, -r * .55), P(r, 0), P(0, r * .55)], white, swing, px, pz), p = flat([P(-r * .3, -r * .28, .006), P(r * .3, -r * .28, .006), P(0, r * .32, .006)], pupil, swing, px, pz);
  lit(w); if (spun) { spin(w); spin(p); } return [w, p];
}
const FWD = [1, 0, 0], RIGHT = [0, 1, 0], UP = [0, 0, 1];

// Each body is padded to the triangle count its first design pinned (creature-poses.test.ts), with small lit specks of light round it.
const verticalLoftMesh = (rings, sides) => verticalLoft(rings, sides);
const taperDown = taper.map((t) => t.map(([x, y, z]) => [x, -y, -z])); // a point hanging down
const speck = (x, y, z, s, color, swing = 0, px = 0, pz = 0) => lit(flat([[x, y - s, z], [x, y + s, z], [x, y, z + s * 1.6]], color, swing, px, pz)); // two triangles
function padTo(model, n, color, at) {
  let have = model.reduce((k, p) => k + p.mesh.length / MESH_FLOATS / 3, 0);
  for (let i = 0; have + 2 <= n; i++, have += 2) { const a = i * 2.39996, r = at.r * (.75 + .25 * Math.sin(i * 1.7)); model.push(speck(Math.cos(a) * r * .4, Math.sin(a) * r, at.z + Math.sin(i * 2.3) * at.h, .025, color)); }
  if (have < n) model.push(lit(part([[[0, -.02, at.z], [0, .02, at.z], [0, 0, at.z + .04]]], 0, 0, 0, 1, 1, 1, color)));
  return model;
}

// Vane Lantern: a lens of light (lit) in a ring, a cap and a drop; ten blades curving from the cap round it, the front ones on 22 and the
// back ones on 23 (they open outward on the moves), the side ones still; a lens on every blade. Palette: monster-pack.ts.
const H = { ivory: 0xf4ead2, deep: 0x5a4320, gold: 0xffd36a, light: 0xfffaf0, pupil: 0x3a2a10 }, LZ = 1.32, CAP = 1.98;
const sixfoldHerald = [
  lit(flat(Array.from({ length: 8 }, (_, i) => { const a = i / 8 * Math.PI * 2; return [.02, Math.cos(a) * .2, LZ + Math.sin(a) * .2]; }), H.light)),
  ...eye(.04, 0, LZ, .14, RIGHT, UP, H.light, H.pupil), ...eye(-.03, 0, LZ, .12, [0, -1, 0], UP, H.light, H.pupil),
  part(taper, 0, 0, CAP + .08, .14, .14, .12, H.gold), part(taperDown, 0, 0, .56, .07, .07, .14, H.gold),
];
for (let i = 0; i < 10; i++) {
  const phi = (i + .5) / 10 * Math.PI * 2, cx = Math.cos(phi), cy = Math.sin(phi), sw = cx > .45 ? 22 : cx < -.45 ? 23 : 0, R = (t) => .06 + .5 * Math.sin(Math.PI * t), Z = (t) => CAP - 1.36 * t;
  const pt = (t, w) => [cx * R(t) - cy * w, cy * R(t) + cx * w, Z(t)];
  sixfoldHerald.push(flat([pt(0, 0), pt(.35, .1), pt(.7, .08), pt(1, 0), pt(.55, -.1)], i % 2 ? 0xe3d3ac : H.ivory, sw, 0, CAP));
  const e = pt(.55, 0); sixfoldHerald.push(...eye(e[0] + cx * .015, e[1] + cy * .015, e[2], .05, [-cy, cx, 0], UP, H.light, H.pupil, sw, 0, CAP));
}
padTo(sixfoldHerald, 178, H.light, { r: .5, z: LZ, h: .5 });

// Mask Totem: a stone prism on a point under a stepped gold cap; a mask on each side (a moon with two eyes to the front, a keyhole with
// one to its right, a spiral cone with three behind, a bell with a glowing mouth to its left); two stone hands on 22/23, swinging from
// high pivots. Palette: monster-pack.ts.
const W = { ivory: 0xe9dcb8, deep: 0x4a3418, gold: 0xe8b44a, light: 0xfff4d6, stone: 0xd8caa8, pupil: 0x2e2010 }, TZ = 1.05, S2 = .3 / .7071;
const octagon = (x, y, z, r, a, b) => Array.from({ length: 6 }, (_, i) => { const t = i / 6 * Math.PI * 2; return [x + a[0] * Math.cos(t) * r + b[0] * Math.sin(t) * r, y + a[1] * Math.cos(t) * r + b[1] * Math.sin(t) * r, z + a[2] * Math.cos(t) * r + b[2] * Math.sin(t) * r]; });
const fourfacedWarden = [
  part(box, 0, 0, TZ, S2, S2, .72, W.stone), part(box, 0, 0, TZ + .78, S2 * 1.15, S2 * 1.15, .05, W.gold), part(taper, 0, 0, TZ + .95, S2 * .8, S2 * .8, .13, W.gold),
  part(taperDown, 0, 0, TZ - .92, S2, S2, .2, W.stone),
  flat(octagon(.31, 0, TZ + .2, .19, RIGHT, UP), 0xf7f0dc), ...eye(.32, -.07, TZ + .24, .045, RIGHT, UP, W.light, W.pupil), ...eye(.32, .06, TZ + .24, .04, RIGHT, UP, W.light, W.pupil), // the moon
  flat([[-.15, .31, TZ + .42], [.15, .31, TZ + .42], [.15, .31, TZ - .02], [-.15, .31, TZ - .02]], W.gold), flat(octagon(0, .315, TZ + .26, .07, FWD, UP), W.deep), flat([[-.04, .316, TZ + .22], [.04, .316, TZ + .22], [.07, .316, TZ + .04], [-.07, .316, TZ + .04]], W.deep), ...eye(0, .32, TZ + .26, .045, FWD, UP, W.light, W.pupil), // the keyhole
  part(taper.map((t) => t.map(([x, y, z]) => [-z, y, x])), -.45, 0, TZ + .22, .15, .15, .15, 0xefe2c2), ...[[-.16, .12], [.16, .08], [0, -.12]].flatMap(([y, z]) => eye(-.31, y, TZ + .2 + z, .03, [0, -1, 0], UP, W.light, W.pupil)), // the shell
  part(flare.map((t) => t.map(([x, y, z]) => [x, -z, y])), 0, -.4, TZ + .2, .12, .1, .12, 0xe6d2a0), lit(flat(octagon(0, -.505, TZ + .2, .12, FWD, UP), 0xffd27a)), // the bell, its mouth alight
];
for (const [side, sw] of [[-1, 22], [1, 23]]) { const y = side * .8, z = TZ + (side > 0 ? .28 : -.1);
  fourfacedWarden.push(part(box, 0, y, z, .06, .14, .14, W.stone, sw, 0, TZ + .9), part(box, .01, y, z + .2, .05, .13, .07, W.stone, sw, 0, TZ + .9), ...eye(.07, y, z, .05, RIGHT, UP, W.light, W.pupil, sw, 0, TZ + .9)); }
padTo(fourfacedWarden, 216, W.light, { r: .7, z: TZ, h: .5 });

// Crooked Orrery: a white core (lit) with a lens both ways; the square turning upright (axialSpin, a lens at each corner), the triangle
// rocking on 22, the long oval flat on 23 with lenses on its rims; two jointed callipers reaching from them. Palette: monster-pack.ts.
const V = { ivory: 0xf6ecd4, deep: 0x5c4218, gold: 0xffcf5a, light: 0xffffff, pupil: 0x3a2808 }, C = 1.05;
const bar = (a, b, r, color, swing = 0, sp = false) => { const p = part(curvedTube([[...a, r], [...b, r]], 3), 0, 0, 0, 1, 1, 1, color, swing, 0, C); return sp ? spin(p) : p; }; // a rod, six triangles
const vigilWheel = [lit(part(E62, 0, 0, C, .14, .14, .24, V.light, 0, 0, C, 0, true)), ...eye(.15, 0, C, .1, RIGHT, UP, V.light, V.pupil), ...eye(-.15, 0, C, .08, [0, -1, 0], UP, V.light, V.pupil)];
{ const r = .74, P = [[0, r, C + r], [0, -r, C + r], [0, -r, C - r], [0, r, C - r]]; for (let k = 0; k < 4; k++) vigilWheel.push(bar(P[k], P[(k + 1) % 4], .04, V.gold, 0, true)); for (const p of P) vigilWheel.push(...eye(.03, p[1], p[2], .06, RIGHT, UP, V.light, V.pupil, 0, 0, C, true)); }
{ const r = .88, P = [0, 1, 2].map((k) => { const a = k / 3 * Math.PI * 2 + Math.PI / 2; return [Math.cos(a) * r, .02, C + Math.sin(a) * r]; }); for (let k = 0; k < 3; k++) vigilWheel.push(bar(P[k], P[(k + 1) % 3], .035, V.gold, 22));
  for (const p of P) vigilWheel.push(...eye(p[0], .05, p[2], .065, FWD, UP, V.light, V.pupil, 22, 0, C)); }
vigilWheel.push(part(rotY(band(1, 12, .03)), 0, 0, C, 1, .46, 1, V.gold, 23, 0, C), ...eye(.0, .47, C + .04, .06, FWD, UP, V.light, V.pupil, 23, 0, C), ...eye(0, -.47, C + .04, .06, FWD, UP, V.light, V.pupil, 23, 0, C));
for (const side of [-1, 1]) vigilWheel.push(part(curvedTubeArm([[.1, side * .74, C + .5, .02], [.3, side * 1.0, C + .75, .016], [.5, side * 1.05, C + .5, .01]]), 0, 0, 0, 1, 1, 1, V.deep));
padTo(vigilWheel, 194, V.light, { r: .9, z: C, h: .6 });

// Threadwright (the native fallback past the host's slots): a long spindle with no face (three lenses down it), a gold whorl round its
// lower half, eight jointed arms fanned out on the joints 50-57, a lit tool at each hand. Palette: monster-pack.ts.
const LV = { limb: 0xd9bf8c, gold: 0xe9b24a, ivory: 0xf2e2c0, light: 0xfff6e2, pupil: 0x3a2a10 }, SZ = 1.12;
const lotusVotary = [
  part(E62, 0, 0, SZ, .25, .25, .42, LV.ivory, 0, 0, SZ, 0, true), part(taper, 0, 0, SZ + .55, .14, .14, .2, LV.ivory), part(taperDown, 0, 0, SZ - .55, .14, .14, .2, LV.ivory),
  part(rotY(band(.3, 10, .02)), 0, 0, SZ - .3, 1, 1, 1, LV.gold), ...[.3, 0, -.28].flatMap((z) => eye(.24, 0, SZ + z, z ? .05 : .07, RIGHT, UP, LV.light, LV.pupil)),
];
[[1.2, 50], [.66, 51], [.1, 52], [-.46, 53]].forEach(([a, j], i) => { for (const side of [-1, 1]) { const sy = side * .13, sz = SZ + .3 - i * .07, ey = sy + side * Math.cos(a + .6) * .5, ez = sz + Math.sin(a + .6) * .5, hy = ey + side * Math.cos(a - .55) * .56, hz = ez + Math.sin(a - .55) * .56, sw = side < 0 ? j : j + 4;
  lotusVotary.push(part(curvedTubeArm([[0, sy, sz, .04], [0, ey, ez, .032], [0, hy, hz, .02]]), 0, 0, 0, 1, 1, 1, LV.limb, sw, 0, sz), lit(flat([[.03, hy - .05, hz], [.03, hy, hz - .05], [.03, hy + .05, hz], [.03, hy, hz + .05]], i === 2 ? 0xffb347 : LV.light, sw, 0, sz))); } });
padTo(lotusVotary, 232, LV.light, { r: .9, z: SZ + .1, h: .5 });

// Carillon Strider (the native fallback): a great bell with a middle and a small one stacked on it, six stilt legs (four on ±1, ±2), three
// clapper-arms under its mouth on 24, eyes round its waist. Palette: monster-pack.ts.
const CB = { ivory: 0xefe4cc, gold: 0xd9a63a, pale: 0xfff8e8, deep: 0x4e3a22, pupil: 0x2e2010 }, LIP = 1.2;
const cloudbearer = [
  part(verticalLoftMesh([[0, .62, LIP], [0, .52, LIP + .12], [0, .4, LIP + .36], [0, .3, LIP + .58], [0, 0, LIP + .64]], 7), 0, 0, 0, 1, 1, 1, CB.ivory),
  part(verticalLoftMesh([[0, .36, LIP + .56], [0, .24, LIP + .8], [0, 0, LIP + .9]], 6), 0, 0, 0, 1, 1, 1, CB.ivory),
  part(verticalLoftMesh([[0, .2, LIP + .86], [0, .1, LIP + 1.04], [0, 0, LIP + 1.1]], 4), 0, 0, 0, 1, 1, 1, CB.gold),
  ...[-.5, 0, .5].flatMap((a) => eye(Math.cos(a) * .46, Math.sin(a) * .46, LIP + .32, .055, [-Math.sin(a), Math.cos(a), 0], UP, CB.pale, CB.pupil)),
];
for (let i = 0; i < 6; i++) { const a = (i + .5) / 6 * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), j = c > .3 ? (s < 0 ? -2 : 2) : c < -.3 ? (s < 0 ? -1 : 1) : 0;
  cloudbearer.push(part(curvedTubeArm([[c * .56, s * .56, LIP + .06, .06], [c * 1.0, s * 1.0, LIP + .62, .05], [c * 1.12, s * 1.12, .02, .03]]), 0, 0, 0, 1, 1, 1, CB.ivory, j, c * .56, LIP)); }
for (let i = 0; i < 3; i++) { const y = (i - 1) * .22; cloudbearer.push(part(curvedTubeArm([[0, y, LIP + .2, .025], [0, y * 1.2, LIP - .5, .02]]), 0, 0, 0, 1, 1, 1, CB.gold, 24, 0, LIP + .2), part(ellipsoid(4, 1), 0, y * 1.2, LIP - .6, .1, .1, .12, CB.ivory, 24, 0, LIP + .2, 0, true)); }
padTo(cloudbearer, 232, CB.pale, { r: .7, z: LIP + .3, h: .4 });

export const CLOSE_VIEW_ANGEL_MODELS = { sixfoldHerald, fourfacedWarden, vigilWheel, lotusVotary, cloudbearer };
export const CLOSE_VIEW_ANGEL_KINDS = Object.freeze(Object.keys(CLOSE_VIEW_ANGEL_MODELS));
export const ANGEL_BODY_BUDGET = 232; // a native body's budget (close-view-models.ts: 256 with three 8-triangle attachments)
export const angelModelTriangles = (kind) => (CLOSE_VIEW_ANGEL_MODELS[kind] || []).reduce((n, p) => n + p.mesh.length / MESH_FLOATS / 3, 0);

// Attack articulation (ADVENTURE_JOINT_POSE rows: PJ(coil, strike, follow, lag) radians about the joint's pivot). Reduced Motion
// keeps them: they are the move itself, not its sway.
const PJ = (coil, strike, follow = 0, lag = 0) => Object.freeze([coil, strike, follow, lag]);
const P = (o) => Object.freeze(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Object.freeze(v)])));
export const ANGEL_JOINT_POSE = Object.freeze({
  // The Lantern's blades open outward (the front ones forward on 22, the back ones back on 23): wide for the fan, half for the lance and
  // the fire.
  sixfoldHerald: P({
    wingSweep: { 22: PJ(-.3, -1.0, -.2), 23: PJ(.3, 1.0, .2, .06) },
    heraldLance: { 22: PJ(-.45, -.3), 23: PJ(.45, .3, 0, .05) },
    kindlingRing: { 22: PJ(-.6, -.5, -.15), 23: PJ(.6, .5, .15, .05) },
    '*': { 22: PJ(-.3, -.4), 23: PJ(.3, .4, 0, .05) },
  }),
  // The Totem's stone hands rise forward for the gaze and the beam, and shove forward for the run.
  fourfacedWarden: P({
    wardenGaze: { 22: PJ(-.3, -.45), 23: PJ(-.3, -.45, 0, .05) },
    eyeBeam: { 22: PJ(-.4, -.55), 23: PJ(-.4, -.55, 0, .05) },
    wheelCharge: { 22: PJ(.35, -.9, -.2), 23: PJ(.35, -.9, -.2, .05) },
    '*': { 22: PJ(-.25, -.35), 23: PJ(-.25, -.35, 0, .05) },
  }),
  // The Orrery's triangle and oval tip open for the beams and the fire, and close in for Every Lens Open.
  vigilWheel: P({
    rimBeams: { 22: PJ(.5, .9, .1), 23: PJ(-.5, -.9, -.1) },
    cleansingFire: { 22: PJ(-.6, .7, .2), 23: PJ(.6, -.7, -.2, .1) },
    vigilGaze: { 22: PJ(.3, -.2), 23: PJ(-.3, .2) },
    '*': { 22: PJ(.35, .6), 23: PJ(-.35, -.6) },
  }),
  // The Threadwright's arms rise in turn and strike down; the Strider's clappers swing back and round, and its forelegs lift for the toll.
  lotusVotary: P({ '*': { 50: PJ(-.5, .5), 54: PJ(.5, -.5, 0, .05), 51: PJ(-.3, .3, 0, .1), 55: PJ(.3, -.3, 0, .15), 52: PJ(-.2, .2, 0, .2), 56: PJ(.2, -.2, 0, .25) } }),
  cloudbearer: P({ trunkSweep: { 24: PJ(.5, -.8, -.2) }, tuskCharge: { 24: PJ(.2, -.35) }, islandStomp: { 24: PJ(.4, -.4), [-2]: PJ(-.6, .3), [2]: PJ(-.6, .3) }, '*': { 24: PJ(.3, -.4) } }),
});
