// Authored Close View bodies for the Skylands' angels (sky-angels.ts; monster-pack.ts sixfoldHerald, fourfacedWarden, vigilWheel).
// Original designs, solid like every other native creature, baked once from the shared primitives, each under the 232-triangle body
// budget (so a body with its three attachments stays inside the 256 a native model may have, at every quality tier: native bodies are
// the same mesh on every tier). Gold, ivory and light; their fires and eyes are `lit` (close-view-gl.ts litAlpha: they glow whatever the
// light). They move through the shared pack joints (close-view-models.ts semanticAngle): 22/23 the flying wings (or the Wheel's tilted
// rings), 24 the Herald's face pair and the Warden's head, with the attack rows below (ANGEL_JOINT_POSE, merged into close-view-adventure-
// models.ts ADVENTURE_JOINT_POSE). `axialSpin` parts turn on the effect clock (the Warden's wheel, the Wheel's upright ring and the eyes on
// it), and hold still with Reduced Motion, as every native body's sway does.
import { MESH_FLOATS, ellipsoid, ringLoft, membrane, part, taper } from './close-view-mesh.ts';

const E5 = ellipsoid(5, 1), E6 = ellipsoid(6, 1), E62 = ellipsoid(6, 2);
const lit = (p) => Object.assign(p, { lit: true });
const spin = (p) => Object.assign(p, { axialSpin: true });
const flat = (points, color, swing = 0, px = 0, pz = 0) => part(membrane(points), 0, 0, 0, 1, 1, 1, color, swing, px, pz);
const rotZ = (shape) => shape.map((t) => t.map(([x, y, z]) => [-y, x, z])); // a ring turned to face sideways (its axis along Y)
const rotY = (shape) => shape.map((t) => t.map(([x, y, z]) => [z, y, -x])); // a ring laid flat (its axis up)
const taperNegY = taper.map((t) => t.map(([x, y, z]) => [x, -z, y])); // a spike pointing to the creature's left (-Y)
const band = (r, sides, w = .025) => ringLoft([[-w, r, 0], [w, r, 0]], sides); // a thin ring, axis forward (X)
// An eye: an almond of light and a dark pupil, in the plane given by its two unit axes (a across, b up) at (x, y, z), `r` across.
// Six triangles (the membrane is double-sided).
function eye(x, y, z, r, a, b, white, pupil, swing = 0, px = 0, pz = 0, spun = false) {
  const P = (u, v, k = 0) => [x + a[0] * u + b[0] * v + k, y + a[1] * u + b[1] * v, z + a[2] * u + b[2] * v];
  const w = flat([P(-r, 0), P(0, -r * .55), P(r, 0), P(0, r * .55)], white, swing, px, pz), p = flat([P(-r * .3, -r * .28, .006), P(r * .3, -r * .28, .006), P(0, r * .32, .006)], pupil, swing, px, pz);
  lit(w); if (spun) { spin(w); spin(p); } return [w, p];
}
const FWD = [1, 0, 0], RIGHT = [0, 1, 0], UP = [0, 0, 1];

// Sixfold Herald: a column of white fire (lit), a flat crown of light over it; the flying pair wide on 22/23, every feather's root an
// eye; the face pair (24) folded across in front of where a face would be, the foot pair draped below. Palette: monster-pack.ts.
const H = { ivory: 0xf4ead2, deep: 0x5a4320, gold: 0xffd36a, light: 0xfffaf0, pupil: 0x3a2a10 };
const heraldWing = (side) => [[0, side * .08, 1.08], [-.02, side * .34, 1.42], [-.06, side * .62, 1.58], [-.1, side * .92, 1.5], [-.12, side * 1.08, 1.22], [-.1, side * .86, .98], [-.06, side * .48, .86]];
const sixfoldHerald = [
  lit(part(E62, 0, 0, .98, .15, .14, .44, H.gold, 0, 0, .98, 0, true)),
  lit(part(E5, .07, 0, 1.02, .08, .08, .26, H.light, 0, .07, 1.02, 0, true)),
  lit(part(rotY(band(.24, 10, .02)), 0, 0, 1.66, 1, 1, 1, H.gold, 0, 0, 1.66)),
];
for (const side of [-1, 1]) {
  const sw = side < 0 ? 22 : 23;
  sixfoldHerald.push(flat(((f) => side > 0 ? [f[0], ...f.slice(1).reverse()] : f)(heraldWing(side)), H.ivory, sw, -.04, 1.05));
  for (let i = 0; i < 4; i++) { const k = (i + .5) / 4, y = side * (.22 + .66 * k), z = 1.12 + Math.sin(k * Math.PI) * .32; sixfoldHerald.push(...eye(.012 - .08 * k, y, z, .075, RIGHT, UP, H.light, H.pupil, sw, -.04, 1.05)); }
  // the face pair: up from the shoulders and across in front, crossing over where its face would be
  sixfoldHerald.push(flat([[.08, side * .07, 1.16], [.16, side * .02, 1.32], [.2, -side * .1, 1.5], [.14, -side * .14, 1.58], [.1, side * .1, 1.42]], H.ivory, 24, 0, 1.18));
  sixfoldHerald.push(...eye(.2, -side * .02, 1.42, .06, RIGHT, UP, H.light, H.pupil, 24, 0, 1.18));
  // the foot pair, draped and crossing below
  sixfoldHerald.push(flat([[.05, side * .05, .74], [.12, side * .14, .58], [.12, -side * .04, .3], [.06, -side * .1, .26], [.02, side * .02, .5]], H.ivory));
  sixfoldHerald.push(...eye(.13, side * .07, .5, .055, RIGHT, UP, H.light, H.pupil));
}
for (const [y, h] of [[-.08, .22], [0, .32], [.08, .22], [0, .2]]) sixfoldHerald.push(lit(flat([[0, y - .05, 1.36], [0, y + .05, 1.36], [-.01, y, 1.36 + h]], H.light)));

// Fourfaced Warden: four faces round one head (24): a maned cat to the front, a raptor's beak to its left, a three-horned bull to its
// right, a smooth mask with no mouth looking back; the upper pair raised on 22/23 with eyes along them, the lower pair mantling its
// body; a wheel of gold turning beneath (axialSpin, two eyes on its rim) and a second through it. Palette: monster-pack.ts.
const W = { ivory: 0xe9dcb8, deep: 0x4a3418, gold: 0xe8b44a, light: 0xfff4d6, bronze: 0xb88a3e, pupil: 0x2e2010 };
const wardenWing = (side) => [[0, side * .14, 1.12], [-.04, side * .3, 1.5], [-.08, side * .52, 1.86], [-.12, side * .78, 1.92], [-.12, side * .7, 1.5], [-.08, side * .42, 1.12], [-.04, side * .22, .98]];
const fourfacedWarden = [
  part(E62, 0, 0, .86, .2, .2, .3, W.bronze, 0, 0, .86, 0, true),
  part(E6, 0, 0, 1.3, .15, .15, .13, W.ivory, 24, 0, 1.2, 0, true),
  part(E5, .15, 0, 1.27, .06, .08, .06, W.gold, 24, 0, 1.2, 0, true), // the cat's muzzle
  part(taperNegY, .02, -.2, 1.3, .045, .1, .04, W.light, 24, 0, 1.2), // the raptor's beak, to its left
  flat([[-.15, -.05, 1.24], [-.17, 0, 1.38], [-.15, .05, 1.24], [-.13, 0, 1.18]], W.light, 24, 0, 1.2), // the mask, looking back
  spin(part(band(.28, 12, .03), 0, 0, .4, 1, 1, 1, W.gold, 0, 0, .4)),
  part(rotZ(band(.24, 10, .025)), 0, 0, .4, 1, 1, 1, W.gold, 0, 0, .4),
];
for (const [y, z, h] of [[.08, 1.4, .2], [.13, 1.36, .22], [.16, 1.3, .18]]) fourfacedWarden.push(flat([[0, y, z], [.03, y + .02, z - .04], [-.02, y + h * .7, z + h]], W.gold, 24, 0, 1.2)); // the bull's three horns, to its right
for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, y = Math.cos(a) * .13, z = 1.3 + Math.sin(a) * .12; fourfacedWarden.push(lit(flat([[.12, y * .8, z * .97 + .03], [.12, y * 1.5, z + (z - 1.3) * .5], [.12, y * .9 + .03, z]], W.gold, 24, 0, 1.2))); } // the mane, a ring of flame
fourfacedWarden.push(...eye(.2, -.05, 1.33, .04, RIGHT, UP, W.light, W.pupil, 24, 0, 1.2), ...eye(.2, .05, 1.33, .04, RIGHT, UP, W.light, W.pupil, 24, 0, 1.2));
for (const side of [-1, 1]) {
  const sw = side < 0 ? 22 : 23;
  fourfacedWarden.push(flat(((f) => side > 0 ? [f[0], ...f.slice(1).reverse()] : f)(wardenWing(side)), W.ivory, sw, -.04, 1.1));
  for (let i = 0; i < 3; i++) { const k = (i + .5) / 3; fourfacedWarden.push(...eye(-.04 - .06 * k, side * (.26 + .36 * k), 1.3 + .4 * k, .065, RIGHT, UP, W.light, W.pupil, sw, -.04, 1.1)); }
  fourfacedWarden.push(flat([[.08, side * .1, 1.14], [.18, side * .22, .9], [.16, side * .14, .6], [.1, -side * .02, .56], [.12, side * .04, .9]], W.ivory)); // the lower pair, mantling
}
fourfacedWarden.push(...eye(.04, 0, .68, .055, RIGHT, UP, W.light, W.pupil, 0, 0, .4, true), ...eye(.04, 0, .12, .055, RIGHT, UP, W.light, W.pupil, 0, 0, .4, true)); // on the wheel's rim, turning with it

// Vigil Wheel: three rings round a white fire, each at its own tilt: the upright ring turns (axialSpin) with its eyes, the side ring
// rocks on 22, the flat ring on 23, each with eyes on its rim; a great eye opens at the centre. Palette: monster-pack.ts.
const V = { ivory: 0xf6ecd4, deep: 0x5c4218, gold: 0xffcf5a, light: 0xffffff, pupil: 0x3a2808 }, C = 1;
const vigilWheel = [
  spin(part(band(.66, 12, .045), 0, 0, C, 1, 1, 1, V.gold, 0, 0, C)),
  part(rotZ(band(.54, 12, .04)), 0, 0, C, 1, 1, 1, V.gold, 22, 0, C),
  part(rotY(band(.44, 10, .035)), 0, 0, C, 1, 1, 1, V.ivory, 23, 0, C),
  lit(part(E62, 0, 0, C, .17, .17, .17, V.gold, 0, 0, C, 0, true)),
  lit(flat([[.18, -.11, C], [.18, 0, C - .09], [.18, .11, C], [.18, 0, C + .09]], V.light)), // the great eye
  flat([[.185, -.035, C - .03], [.185, .035, C - .03], [.185, 0, C + .05]], V.pupil),
];
for (const [y, h] of [[-.06, .26], [0, .38], [.06, .26]]) vigilWheel.push(lit(flat([[0, y - .05, C + .14], [0, y + .05, C + .14], [-.02, y, C + .14 + h]], V.light)));
for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + .3; vigilWheel.push(...eye(.06, Math.cos(a) * .66, C + Math.sin(a) * .66, .085, RIGHT, UP, V.light, V.pupil, 0, 0, C, true)); }
for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 + .5; vigilWheel.push(...eye(Math.cos(a) * .54, .05, C + Math.sin(a) * .54, .075, FWD, UP, V.light, V.pupil, 22, 0, C)); }
for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .8; vigilWheel.push(...eye(Math.cos(a) * .44, Math.sin(a) * .44, C + .04, .07, [-Math.sin(a), Math.cos(a), 0], UP, V.light, V.pupil, 23, 0, C)); }

export const CLOSE_VIEW_ANGEL_MODELS = { sixfoldHerald, fourfacedWarden, vigilWheel };
export const CLOSE_VIEW_ANGEL_KINDS = Object.freeze(Object.keys(CLOSE_VIEW_ANGEL_MODELS));
export const ANGEL_BODY_BUDGET = 232; // a native body's budget (close-view-models.ts: 256 with three 8-triangle attachments)
export const angelModelTriangles = (kind) => (CLOSE_VIEW_ANGEL_MODELS[kind] || []).reduce((n, p) => n + p.mesh.length / MESH_FLOATS / 3, 0);

// Attack articulation (ADVENTURE_JOINT_POSE rows: PJ(coil, strike, follow, lag) radians about the joint's pivot). Reduced Motion
// keeps them: they are the move itself, not its sway.
const PJ = (coil, strike, follow = 0, lag = 0) => Object.freeze([coil, strike, follow, lag]);
const P = (o) => Object.freeze(Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Object.freeze(v)])));
export const ANGEL_JOINT_POSE = Object.freeze({
  // The flying pair draws back and sweeps round; the face pair lifts on the blaze for the lance and the fire, then closes again.
  sixfoldHerald: P({
    wingSweep: { 22: PJ(.7, -1.0, .2), 23: PJ(.7, -1.0, .2, .06), 24: PJ(-.15, .1) },
    heraldLance: { 22: PJ(.45, -.3), 23: PJ(.45, -.3, 0, .05), 24: PJ(-.55, -.3, .1) },
    kindlingRing: { 22: PJ(-.6, .5, .15), 23: PJ(-.6, .5, .15, .05), 24: PJ(-.6, -.45, .1) },
    '*': { 22: PJ(.3, -.4), 23: PJ(.3, -.4, 0, .05), 24: PJ(-.3, -.2) },
  }),
  // The head turns its face on you and holds (24); the wings rise as the wheel runs, and spread for the beam.
  fourfacedWarden: P({
    wardenGaze: { 24: PJ(-.25, -.35, .05), 22: PJ(-.2, -.3), 23: PJ(-.2, -.3, 0, .05) },
    eyeBeam: { 24: PJ(-.3, -.2), 22: PJ(-.4, -.5), 23: PJ(-.4, -.5, 0, .05) },
    wheelCharge: { 24: PJ(.2, .35, -.1), 22: PJ(.6, .9, -.2), 23: PJ(.6, .9, -.2, .05) },
    '*': { 24: PJ(-.15, .2), 22: PJ(.25, -.35), 23: PJ(.25, -.35, 0, .05) },
  }),
  // The rings tip open for the beams and the fire, and close in for the Vigil.
  vigilWheel: P({
    rimBeams: { 22: PJ(.5, .9, .1), 23: PJ(-.5, -.9, -.1) },
    cleansingFire: { 22: PJ(-.6, .7, .2), 23: PJ(.6, -.7, -.2, .1) },
    vigilGaze: { 22: PJ(.3, -.2), 23: PJ(-.3, .2) },
    '*': { 22: PJ(.35, .6), 23: PJ(-.35, -.6) },
  }),
});
