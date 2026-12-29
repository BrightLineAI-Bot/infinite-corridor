// The Boss Forge's mounts in the Close View (phase 3, 2026-12-29): native rigid models, data only, drawn under the rider's card by
// close-view.ts (as the Strider Rig is drawn under her), at the Wayfarer's feet and heading. Model +X heading, +Z up, in tiles; the
// saddle's top at MOUNT_BEASTS[beast].seat (the card's rider sits there). Legs swing on ±1 (close-view-models.js?v=r1512-e8f3cd6b89a0's ordinary gait,
// diagonal pairs). Each `full` model stays inside the 256-triangle model budget (close-view-models.ts MODEL_MAX_VERTICES); the `Lo`
// models (fewer sides, no trim) are drawn on the low quality tier (forgeMountKind). Original designs (forge-mounts-render.ts).
import { ellipsoid, curvedTube, verticalLoft, part, block } from './close-view-mesh.js?v=r1512-e8f3cd6b89a0';

const E6 = ellipsoid(6, 2), E8 = ellipsoid(8, 3), E4 = ellipsoid(4, 1);
const hex = (s) => parseInt(String(s).slice(1), 16);
// colours (forge-mounts.ts FORGE_MOUNTS view, restated as numbers: tests/boss-forge-3.test.ts keeps them equal)
export const FORGE_VIEW_COLOURS = Object.freeze({
  hodback: Object.freeze({ hide: 0x7d6f60, hideDark: 0x4f453b, belly: 0xa89886, hod: 0x6b4a2c, hodRim: 0x3c2a19, mortar: 0xcfc6b4, trowel: 0x9aa3ac, eye: 0xffcf6a, foot: 0x3a322b }),
  littleKeel: Object.freeze({ stone: 0x8d8477, stoneDark: 0x5c554c, stoneLit: 0xb9b0a0, mortar: 0x4a443d, lode: 0x7fd0ff, banner: 0x9a2f2a, flame: 0xffb24a }),
});
const H = FORGE_VIEW_COLOURS.hodback, K = FORGE_VIEW_COLOURS.littleKeel;
const tube = (points, color, swing, px, pz, sides = 4) => part(curvedTube(points, sides), 0, 0, 0, 1, 1, 1, color, swing, px, pz);

function hodback(lo = false) {
  const E = lo ? E4 : E6, e = lo ? E4 : E6, out = [
    part(E, 0, 0, .45, .62, .42, .3, H.hide, 0, 0, .45, 0, true), // the squat body
    part(e, .04, 0, .3, .5, .34, .14, H.belly), // its belly
    part(e, .6, 0, .52, .24, .22, .19, H.hide, 0, .6, .52, 0, true), // the head
    block(.86, 0, .44, .16, .12, .02, H.trowel), // the trowel snout, a flat blade
    // the hod on its back: a timber box, its rim, the wet mortar heaped in it (the seat)
    block(-.08, 0, .76, .28, .22, .09, H.hod), block(-.08, 0, .85, .31, .25, .02, H.hodRim),
    part(e, -.08, 0, .87, .24, .18, .04, H.mortar),
  ];
  if (!lo) out.push(part(E4, .7, .13, .56, .045, .045, .045, H.eye), part(E4, .7, -.13, .56, .045, .045, .045, H.eye), part(E4, -.62, 0, .5, .1, .08, .07, H.hideDark)); // the lamp-bead eyes, the tail stub
  for (const [x, y, sw] of [[.3, .22, 1], [.3, -.22, -1], [-.32, .22, -1], [-.32, -.22, 1]]) out.push(
    block(x, y, .15, .08, .07, .15, H.hideDark, sw, x, .3), // a short thick leg (from the hip)
    ...(lo ? [] : [part(E4, x + .02, y, .03, .12, .1, .04, H.foot, sw, x, .3)])); // its foot
  return out;
}
function littleKeel(lo = false) {
  const out = [
    part(verticalLoft([[0, .4, 0], [0, .43, .3], [0, .4, .62]], lo ? 5 : 8), 0, 0, .3, 1, 1, 1, K.stone, 0, 0, .62, 0, true), // the drum of the keep (a round stone tower)
    block(0, 0, .3, .3, .3, .04, K.mortar), // the floor's rim and the booster cowl under it
    block(0, 0, .9, .3, .3, .025, K.stoneLit), // the top's walk
    part(E4, .41, 0, .48, .06, .06, .06, K.lode), // the lodestone bead in its gate
  ];
  if (!lo) {
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, x = Math.cos(a) * .36, y = Math.sin(a) * .36; out.push(block(x, y, .99, .07, .07, .07, i % 2 ? K.stoneDark : K.stoneLit)); } // the crenellations
    out.push(block(0, 0, .46, .44, .44, .015, K.mortar), block(0, 0, .7, .44, .44, .015, K.mortar)); // mortar courses
    out.push(tube([[-.36, 0, 1.0, .015], [-.36, 0, 1.32, .012]], K.stoneDark, 0, -.36, 1, 3), block(-.47, 0, 1.25, .11, .01, .07, K.banner)); // the banner on its pole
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
