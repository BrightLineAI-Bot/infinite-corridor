// Authored Close View bodies for the three canopy creatures (monster-pack.ts boughProwler, nestGlider, podSpitter; canopy-life.ts).
// Original designs, solid like every other native creature, baked once from the shared primitives, each well under the 232-triangle
// body budget. They move through the shared pack joints (close-view-models.ts semanticAngle, the joint numbers of
// close-view-adventure-models.ts): ±1 hind legs and ±2 forelegs on the ordinary gait, 20 a jaw, 22/23 wings, 31 a stalk, 55-58
// roots, 80 a tail, 82 a head. Their attacks are the shared pack modules (PACK_ACTION_FAMILIES), so the root layer poses them.
import { MESH_FLOATS, taper, ellipsoid, ringLoft, curvedTube, membrane, part } from './close-view-mesh.js?v=r1417-39be10ad532e';

const E5 = ellipsoid(5, 1), E6 = ellipsoid(6, 2), E6F = ellipsoid(6, 1);
const limb = (points, color, swing, px, pz, sides = 4) => part(curvedTube(points, sides), 0, 0, 0, 1, 1, 1, color, swing, px, pz);
const flat = (points, color, swing = 0, px = 0, pz = 0) => part(membrane(points), 0, 0, 0, 1, 1, 1, color, swing, px, pz);
const taperX = taper.map((t) => t.map(([x, y, z]) => [z, y, -x])); // a spike pointing forward (+X)
// A part baked about its own anchor, then carried by joint `swing` about (px, pz) (several parts sharing one pivot).
const jointedAt = (item, swing, px, pz) => { const mesh = item.mesh, dx = item.px - px, dz = item.pz - pz; for (let i = 0; i < mesh.length; i += MESH_FLOATS) { mesh[i] += dx; mesh[i + 2] += dz; } return { mesh, swing, px, pz }; };

// Bough Prowler: long in the body and longer in the limb, barred like bark, a ridge of moss down its back; a narrow head with lit
// green eyes and a dark muzzle (jaw 20), high-kneed forelegs ending in pale hooked claws (±2), springing hind legs (±1) and a long
// counterweight tail (80) held up off the bough. Palette: monster-pack.ts boughProwler.
const BP = { hide: 0x8a6c42, bar: 0x4a3620, dark: 0x21180e, eye: 0xd6e86a, claw: 0xefe3c2, moss: 0x6f9a3a }; // the hide a shade lighter than its card's, so the body reads against the bark
const boughProwler = [
  part(ringLoft([[-.44, .12, .02], [-.18, .21, .05], [.1, .22, .06], [.32, .16, .1]], 6), 0, 0, .5, 1, 1, 1, BP.hide, 0, 0, .5, 0, true),
  part(E5, -.06, 0, .7, .34, .11, .05, BP.moss, 0, -.06, .7, 0, true),
  part(E6, .5, 0, .72, .19, .14, .13, BP.hide, 82, .32, .64, -.12, true),
  jointedAt(part(taperX, .64, 0, .64, .12, .07, .05, BP.dark, 0, .64, .64, .1), 20, .5, .66),
  flat([[.6, -.06, .76], [.64, -.035, .75], [.62, -.04, .72], [.59, -.07, .73]], BP.eye, 82, .32, .64),
  flat([[.64, .035, .75], [.6, .06, .76], [.59, .07, .73], [.62, .04, .72]], BP.eye, 82, .32, .64),
  flat([[.42, -.07, .8], [.36, -.11, .93], [.34, -.06, .8]], BP.dark, 82, .32, .64),
  flat([[.42, .07, .8], [.36, .11, .93], [.34, .06, .8]], BP.dark, 82, .32, .64),
  limb([[-.42, 0, .52, .06], [-.72, 0, .62, .045], [-.9, 0, .86, .03], [-.82, 0, 1.0, .012]], BP.bar, 80, -.42, .52, 3),
];
for (const side of [-1, 1]) boughProwler.push(
  limb([[.24, side * .15, .52, .075], [.36, side * .25, .32, .056], [.42, side * .21, .03, .04]], side < 0 ? BP.hide : BP.bar, side * 2, .24, .52),
  part(taperX, .5, side * .2, .03, .09, .035, .03, BP.claw, side * 2, .24, .52),
  limb([[-.3, side * .15, .5, .085], [-.46, side * .26, .34, .064], [-.36, side * .21, .03, .042]], side < 0 ? BP.bar : BP.hide, side, -.3, .5),
  flat([[-.02, side * .215, .64], [.1, side * .225, .62], [.06, side * .235, .44], [-.06, side * .225, .46]], BP.bar), // a bark bar down the flank
);

// Nest Glider: a furred body slung between four long fingers of skin: a membrane each side stretched from fore- to hind-finger (22/23
// carry both), big amber eyes in a round head (82), tufted ears, short gripping feet and a tail with a pale tip (80). Palette:
// monster-pack.ts nestGlider.
const NG = { fur: 0x7a6a8a, dark: 0x241c2c, eye: 0xffb84a, pale: 0xf4ecdf, skin: 0x5e4f6e };
const nestGlider = [
  part(E6, 0, 0, .55, .26, .14, .13, NG.fur, 0, 0, .55, 0, true),
  part(E6, .27, 0, .62, .12, .12, .11, NG.fur, 82, .18, .6, 0, true),
  flat([[.37, -.085, .67], [.39, -.03, .66], [.37, -.03, .61], [.35, -.08, .62]], NG.eye, 82, .18, .6),
  flat([[.39, .03, .66], [.37, .085, .67], [.35, .08, .62], [.37, .03, .61]], NG.eye, 82, .18, .6),
  flat([[.26, -.06, .72], [.22, -.1, .84], [.2, -.04, .73]], NG.dark, 82, .18, .6),
  flat([[.26, .06, .72], [.22, .1, .84], [.2, .04, .73]], NG.dark, 82, .18, .6),
  limb([[-.26, 0, .55, .04], [-.5, 0, .5, .03], [-.68, 0, .56, .012]], NG.dark, 80, -.26, .55, 3),
  part(E5, -.68, 0, .56, .05, .035, .035, NG.pale, 80, -.26, .55),
];
for (const side of [-1, 1]) { const sw = side < 0 ? 22 : 23;
  nestGlider.push(
    flat(((f) => side > 0 ? [f[0], ...f.slice(1).reverse()] : f)([[.16, side * .1, .6], [.3, side * .52, .64], [.08, side * .78, .58], [-.18, side * .72, .55], [-.3, side * .44, .52], [-.18, side * .1, .55]]), NG.skin, sw, 0, .56),
    limb([[.14, side * .1, .6, .022], [.24, side * .4, .65, .016], [.3, side * .54, .64, .008]], NG.dark, sw, 0, .56, 3),
    limb([[-.16, side * .1, .55, .022], [-.26, side * .4, .53, .016], [-.3, side * .46, .52, .008]], NG.dark, sw, 0, .56, 3),
    limb([[.06, side * .08, .46, .025], [.1, side * .1, .32, .016], [.15, side * .1, .26, .008]], NG.pale, side, .06, .46, 3),
  ); }

// Pod Spitter: a swollen seed-head on a knot of creeping roots. The pod (31: stalk, pod, husks and the gold throat as one) rears back
// and drives to spit; four husks curl back round its mouth; two broad leaves on the stalk; the roots (55-58) writhe and brace.
// Palette: monster-pack.ts podSpitter.
const PS = { green: 0x4f6a2e, dark: 0x18220e, gold: 0xf0c040, pale: 0xfdf3cf, husk: 0x6f8a3a };
const pod = (shape, x, y, z, sx, sy, sz, color, rest = 0, smooth = false) => jointedAt(part(shape, x, y, z, sx, sy, sz, color, 0, x, z, rest, smooth), 31, 0, .16);
const podSpitter = [
  part(E6F, 0, 0, .08, .3, .3, .1, PS.dark, 0, 0, .08, 0, true),
  limb([[0, 0, .14, .075], [-.06, 0, .42, .06], [.03, 0, .68, .05]], PS.green, 31, 0, .16),
  pod(E6, .06, 0, .84, .22, .2, .23, PS.green, 0, true),
  pod(E5, .25, 0, .86, .05, .1, .1, PS.gold),
  pod(E5, .0, 0, 1.06, .07, .07, .05, PS.pale),
];
for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + Math.PI / 4, y = Math.cos(a), z = Math.sin(a);
  podSpitter.push(jointedAt(part(membrane([[.22, y * .1, .86 + z * .1], [.25, y * .18 - z * .06, .86 + z * .18 + y * .06], [.4, y * .26, .86 + z * .26], [.25, y * .18 + z * .06, .86 + z * .18 - y * .06]]), 0, 0, 0, 1, 1, 1, i % 2 ? PS.husk : PS.pale), 31, 0, .16)); }
for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .6, cx = Math.cos(a), cy = Math.sin(a);
  podSpitter.push(limb([[cx * .2, cy * .2, .08, .05], [cx * .42, cy * .42, .06, .034], [cx * .62, cy * .54, .015, .012]], PS.dark, 55 + i, cx * .2, .08, 3)); }
for (const side of [-1, 1]) podSpitter.push(jointedAt(part(membrane(((f) => side > 0 ? [f[0], ...f.slice(1).reverse()] : f)([[-.04, side * .03, .44], [-.1, side * .22, .56], [-.02, side * .38, .54], [.02, side * .16, .44]])), 0, 0, 0, 1, 1, 1, PS.husk), 31, 0, .16));
for (const [x, y, z] of [[-.05, -.15, .92], [-.1, .12, .8], [-.02, .17, .98]]) podSpitter.push(jointedAt(part(membrane([[x, y, z], [x - .04, y * 1.05, z + .04], [x - .01, y * 1.1, z - .04]]), 0, 0, 0, 1, 1, 1, PS.gold), 31, 0, .16));

export const CLOSE_VIEW_CANOPY_MODELS = { boughProwler, nestGlider, podSpitter };
export const CLOSE_VIEW_CANOPY_KINDS = Object.freeze(Object.keys(CLOSE_VIEW_CANOPY_MODELS));
export const canopyModelTriangles = (kind) => (CLOSE_VIEW_CANOPY_MODELS[kind] || []).reduce((n, p) => n + p.mesh.length / MESH_FLOATS / 3, 0);
