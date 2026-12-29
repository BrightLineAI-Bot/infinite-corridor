// The Boss Forge's mounts in the Close View (phase 3, 2026-12-29): native rigid models, data only, drawn under the rider's card by
// close-view.ts (as the Strider Rig is drawn under her), at the Wayfarer's feet and heading. Model +X heading, +Z up, in tiles; the
// rider's feet at MOUNT_BEASTS[beast].seat, down inside the keep or the turret (the card's rider stands there, cut at the rim:
// forge-mounts-render.ts forgeRiderCutY; the models' near rims stand in front of the card, which the depth test hides under them). Legs swing on ±1 (close-view-models.ts's ordinary gait,
// diagonal pairs). Each `full` model stays inside the 256-triangle model budget (close-view-models.ts MODEL_MAX_VERTICES); the `Lo`
// models (fewer sides, no trim) are drawn on the low quality tier (forgeMountKind). Original designs (forge-mounts-render.ts).
import { ellipsoid, curvedTube, verticalLoft, part, block, box, prism } from './close-view-mesh.ts';

const E6 = ellipsoid(6, 2), E4 = ellipsoid(4, 1), flare4 = prism(4, 1.25);
const hex = (s) => parseInt(String(s).slice(1), 16);
// colours (forge-mounts.ts FORGE_MOUNTS view, restated as numbers: tests/boss-forge-3.test.ts keeps them equal)
export const FORGE_VIEW_COLOURS = Object.freeze({
  hodback: Object.freeze({ hide: 0x7d6f60, hideDark: 0x4f453b, belly: 0xa89886, hod: 0x6b4a2c, hodRim: 0x3c2a19, trowel: 0x9aa3ac, eye: 0xffcf6a, foot: 0x3a322b,
    plate: 0x6f665a, plateLit: 0x958a7a, barrel: 0x3d3a36, bore: 0x141210, hatch: 0x2b2622 }),
  littleKeel: Object.freeze({ stone: 0x8d8477, stoneDark: 0x5c554c, stoneLit: 0xb9b0a0, mortar: 0x4a443d, lode: 0x7fd0ff, banner: 0x9a2f2a, flame: 0xffb24a, well: 0x2a2622 }),
});
const H = FORGE_VIEW_COLOURS.hodback, K = FORGE_VIEW_COLOURS.littleKeel;
const tube = (points, color, swing, px, pz, sides = 4) => part(curvedTube(points, sides), 0, 0, 0, 1, 1, 1, color, swing, px, pz);
// A flat ring (an annulus) at height z between radii r0 and r1: a rim's top.
const annulus = (r0, r1, z, color, sides) => part(verticalLoft([[0, r1, 0], [0, r0, 0]], sides), 0, 0, z, 1, 1, 1, color);
// A short open band round a body at height z (a course of mortar, a hatch's collar): radius r, height h.
const band = (x, r, z, h, color, sides) => part(verticalLoft([[0, r, 0], [0, r, h]], sides), x, 0, z, 1, 1, 1, color);

// The Hodback (2026-12-29, Tim: "like you're riding in a tank"): the mason-beast's body, head, trowel snout and legs; on its back an
// armoured mortar turret: a squat hull of plate (a hod's shape, wider at the top), a short mortar barrel forward along its heading (model
// +X), tipped up, a dark bore, and a round hatch ring she sits down in (its dark opening; the card is cut at FORGE_MOUNTS rider.card,
// and the ring's near side stands in front of the card).
function hodback(lo = false) {
  const R = 1.0; // the hatch ring's top (FORGE_MOUNTS.hodback.rider.hatch)
  const out = [
    part(lo ? E4 : E6, 0, 0, .45, .62, .42, .3, H.hide, 0, 0, .45, 0, true), // the squat body
    part(lo ? E4 : E6, .6, 0, .52, .24, .22, .19, H.hide, 0, .6, .52, 0, true), // the head
    block(.86, 0, .44, .16, .12, .02, H.trowel), // the trowel snout, a flat blade
    part(flare4, -.06, 0, .72, .3, .26, .1, H.plate), // the hull: plate flaring wider to its top
    part(lo ? box : E4, .7, 0, .94, lo ? .05 : .05, .05, .05, H.bore), // the bore at the muzzle
    block(-.06, 0, R - .1, .19, .19, .015, H.hatch), // the hatch's dark opening, down inside the ring
    band(-.06, .25, R - .16, .16, H.plate, lo ? 4 : 6), // the hatch ring
    tube([[.12, 0, .86, .065], [.66, 0, .94, .065]], H.barrel, 0, .12, .86, lo ? 4 : 5), // the mortar barrel, forward and up
  ];
  if (!lo) out.push(
    annulus(.19, .25, R, H.plateLit, 6), // the ring's lit lip
    tube([[.6, 0, .931, .085], [.7, 0, .946, .085]], H.barrel, 0, .6, .93, 5), // the muzzle's collar
    block(-.06, 0, .6, .26, .22, .03, H.hod), // the hull's skirt (the hod's timber, under the plate)
    part(E4, .7, .13, .56, .045, .045, .045, H.eye), part(E4, .7, -.13, .56, .045, .045, .045, H.eye), // the lamp-bead eyes
    part(E4, .04, 0, .3, .5, .34, .14, H.belly)); // its belly
  for (const [x, y, sw] of [[.3, .22, 1], [.3, -.22, -1], [-.32, .22, -1], [-.32, -.22, 1]]) out.push(
    block(x, y, .15, .08, .07, .15, H.hideDark, sw, x, .3), // a short thick leg (from the hip)
    ...(lo ? [] : [part(E4, x + .02, y, .03, .12, .1, .04, H.foot, sw, x, .3)])); // its foot
  return out;
}
// The Little Keel (2026-12-29, Tim: "the bottom half of your character is in the tower"): a hollow round keep, its wall up to the rim
// (FORGE_MOUNTS.littleKeel.rider.rim), a lit walk round the top, merlons on it, a dark well inside where she stands (her feet at
// MOUNT_BEASTS.littleKeel.seat), mortar courses as bands round the outside, the lodestone in its gate, its banner and booster.
function littleKeel(lo = false) {
  const RIM = 1.0, n = lo ? 6 : 8;
  const out = [
    part(verticalLoft([[0, .4, 0], [0, .43, .3], [0, .41, RIM - .3]], n), 0, 0, .3, 1, 1, 1, K.stone, 0, 0, .62, 0, true), // the keep's wall, open at the top
    annulus(.33, .41, RIM, K.stoneLit, n), // the walk round its top
    block(0, 0, .76, .33, .33, .02, K.well), // the dark well inside, where she stands
    block(0, 0, .3, .3, .3, .04, K.mortar), // the floor's rim and the booster cowl under it
    part(E4, .43, 0, .48, .06, .06, .06, K.lode), // the lodestone bead in its gate
  ];
  const merlons = lo ? 4 : 6;
  for (let i = 0; i < merlons; i++) { const a = (i + .5) * Math.PI * 2 / merlons, x = Math.cos(a) * .37, y = Math.sin(a) * .37; out.push(block(x, y, RIM + .065, .065, .065, .065, i % 2 ? K.stoneDark : K.stoneLit)); } // the merlons
  if (!lo) {
    out.push(band(0, .44, .46, .015, K.mortar, 8), band(0, .44, .72, .015, K.mortar, 8)); // mortar courses
    out.push(tube([[-.37, 0, RIM + .1, .015], [-.37, 0, RIM + .42, .012]], K.stoneDark, 0, -.37, RIM, 3), block(-.48, 0, RIM + .35, .11, .01, .07, K.banner)); // the banner on its pole
    out.push(part(E4, 0, 0, .22, .08, .08, .06, K.flame)); // the booster's nozzle
  }
  for (const [x, y, sw] of [[.26, .26, 1], [.26, -.26, -1], [-.26, .26, -1], [-.26, -.26, 1]]) out.push(
    tube([[x * .9, y * .9, .4, .085], [x * 1.4, y * 1.4, .02, .06]], K.stoneDark, sw, x * .9, .4, lo ? 3 : 4)); // a buttress leg, splayed
  return out;
}
export const FORGE_MOUNT_MODELS = Object.freeze({ hodback: hodback(), hodbackLo: hodback(true), littleKeel: littleKeel(), littleKeelLo: littleKeel(true) });
export const FORGE_MOUNT_TRIANGLES = Object.freeze(Object.fromEntries(Object.entries(FORGE_MOUNT_MODELS).map(([k, parts]) => [k, parts.reduce((a, p) => a + p.mesh.length / 27, 0)])));
// The model a ridden forged mount draws on quality `tier` ('full' | 'balanced' | 'low').
export const forgeMountKind = (beast, tier) => (beast === 'hodback' || beast === 'littleKeel' ? (tier === 'low' ? `${beast}Lo` : beast) : '');
export { hex as forgeViewHex };
