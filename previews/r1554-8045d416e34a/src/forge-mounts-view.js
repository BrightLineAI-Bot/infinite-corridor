// The Boss Forge's mounts in the Close View (phase 3, 2026-12-29): native rigid models, data only, drawn under the rider's card by
// close-view.ts (as the Strider Rig is drawn under her), at the Wayfarer's feet and heading. Model +X heading, +Z up, in tiles; the
// rider's feet at MOUNT_BEASTS[beast].seat, down inside the keep or the turret (the card's rider stands there, cut at the rim:
// forge-mounts-render.ts forgeRiderCutY; the models' near rims stand in front of the card, which the depth test hides under them). Legs swing on ±1 (close-view-models.js?v=r1554-8045d416e34a's ordinary gait,
// diagonal pairs). Each `full` model stays inside the 256-triangle model budget (close-view-models.ts MODEL_MAX_VERTICES); the `Lo`
// models (fewer sides, no trim) are drawn on the low quality tier (forgeMountKind). Original designs (forge-mounts-render.ts).
import { ellipsoid, curvedTube, verticalLoft, ringLoft, part, block, prism, hypot2, membrane } from './close-view-mesh.js?v=r1554-8045d416e34a';

const E6 = ellipsoid(6, 2), E4 = ellipsoid(4, 1);
const hex = (s) => parseInt(String(s).slice(1), 16);
// colours (forge-mounts.ts FORGE_MOUNTS view, restated as numbers: tests/boss-forge-3.test.ts keeps them equal)
export const FORGE_VIEW_COLOURS = Object.freeze({
  hodback: Object.freeze({ hide: 0x7d6f60, hideDark: 0x4f453b, belly: 0xa89886, hod: 0x6b4a2c, hodRim: 0x3c2a19, trowel: 0x9aa3ac, trowelEdge: 0xe6ecf0, eye: 0xffcf6a, foot: 0x3a322b,
    plate: 0x6f665a, plateLit: 0x958a7a, barrel: 0x3d3a36, bore: 0x141210, hatch: 0x2b2622, rivet: 0xc9b89a,
    shell: 0x5a4b3a, shellLit: 0xa8936f, leg: 0x3f362e, wing: 0xe9dcbc }),
  lynxEngine: Object.freeze({ brass: 0xb08a4a, brassLit: 0xe0c07a, brassDark: 0x6a4e26, steel: 0x5d6672, steelLit: 0x9aa6b4, steelDark: 0x2c3138, core: 0xb994ff, coreHot: 0xf0e6ff,
    quill: 0xece4d0, quillDark: 0xb8a684, silver: 0xd6dde6, horn: 0xd8caa0, hornDark: 0x8a7a58, visor: 0xc8a6ff, pad: 0x2a2228, cradle: 0x3a3f48, cradleLit: 0x7a8494, well: 0x18161c }),
  littleKeel: Object.freeze({ stone: 0x8d8477, stoneDark: 0x5c554c, stoneLit: 0xb9b0a0, mortar: 0x4a443d, roof: 0x6e5a48, lode: 0x7fd0ff, lodeCore: 0xe8f8ff, banner: 0x9a2f2a, flame: 0xffb24a, flameCore: 0xfff1c8, well: 0x2a2622, root: 0x6a8a3a }),
});
const H = FORGE_VIEW_COLOURS.hodback, K = FORGE_VIEW_COLOURS.littleKeel, LX = FORGE_VIEW_COLOURS.lynxEngine;
const tube = (points, color, swing, px, pz, sides = 4) => part(curvedTube(points, sides), 0, 0, 0, 1, 1, 1, color, swing, px, pz);
const lit = (p) => Object.assign(p, { lit: true }); // lit from within (close-view-gl.ts litAlpha): the lamp eyes, the lodestone, the flame
// A flat ring (an annulus) at height z between radii r0 and r1: a rim's top.
const annulus = (r0, r1, z, color, sides, x = 0) => part(verticalLoft([[0, r1, 0], [0, r0, 0]], sides), x, 0, z, 1, 1, 1, color);
// A short open band round a body at height z (a course of mortar, a hatch's collar): radius r, height h.
const band = (x, r, z, h, color, sides) => part(verticalLoft([[0, r, 0], [0, r, h]], sides), x, 0, z, 1, 1, 1, color);
const bev = prism(6, .84), flare4 = prism(4, 1.22), splay = prism(4, .78), barrel = prism(6, .78);

// The Hodback as a beetle you ride (Tim, 2026-12-29: "it should clearly read as a beetle you're riding, especially when flying"; Close
// View only, the Standard View art unchanged). Drawn at FORGE_MOUNTS.hodback.size; model units, +X its heading. Two glossy domed elytra
// meeting at a lit seam form its back, the mortar turret's hatch ring set in the dome and the barrel mounted on it, forward and up;
// a rounded pronotum, a small head with lamp-bead eyes lit from within, the mason's trowel made a broad shovel clypeus (swing 6: it
// dips on Trowel Smack), two mandibles (swing 8: their idle twitch), two antennae (swings 4 and 5: their sway), and six jointed legs,
// hip, knee and tarsus, on the tripod gait (swing ±1: front and rear of one side with the middle of the other). `open` (in the air):
// the elytra raised and parted over the dark segmented abdomen, the hindwings drawn by their own frames (hodbackWing0..2). Each
// within 256 triangles; the Lo model (the low tier) a single dome and simple legs.
const DOME = ellipsoid(8, 4), ABDOMEN = ellipsoid(8, 2);
const HB = Object.freeze({ legs: Object.freeze([[.24, 1, .14], [.02, -1, 0], [-.22, 1, -.14]]) }); // hip x, the left leg's swing (the right's the other), the foot's reach along x
function hodback(lo = false, open = false) {
  const R = 1.0; // the hatch ring's top, mount units (FORGE_MOUNTS.hodback.rider.hatch / size)
  const out = [], s3 = 3;
  // six legs: hip, knee up and out, the tarsus on the ground
  for (const [x, sw, reach] of HB.legs) for (const side of [1, -1]) out.push(lo
    ? tube([[x, .22 * side, .26, .06], [x + reach, .56 * side, .01, .03]], H.leg, sw * side, x, .26, s3)
    : tube([[x, .26 * side, .2, .06], [x + reach * .45, .52 * side, .27, .045], [x + reach, .66 * side, .01, .022]], H.leg, sw * side, x, .2, s3));
  if (lo) out.push(part(E6, -.08, 0, .48, .56, .4, .38, H.shell, 0, -.08, .48, 0, true)); // the dome
  else if (!open) out.push(
    part(DOME, -.1, 0, .44, .62, .46, .38, H.shell, 0, -.1, .44, 0, true)); // the elytra: one glossy oval dome
  else out.push(
    part(ABDOMEN, -.2, 0, .44, .5, .34, .3, H.hideDark, 0, -.2, .44, 0, true), // the abdomen, seen with the elytra up
    part(ellipsoid(5, 2), -.06, .36, .82, .46, .17, .07, H.shell, 0, -.06, .82, -.5), part(ellipsoid(5, 2), -.06, -.36, .82, .46, .17, .07, H.shell, 0, -.06, .82, -.5)); // the elytra raised and parted, their fronts lifted
  out.push(
    part(lo ? E4 : ellipsoid(5, 2), .36, 0, .5, .2, .28, .2, H.plate, 0, .36, .5, 0, true), // the pronotum
    part(E4, .6, 0, .44, .13, .17, .12, H.hideDark), // the head
    block(.76, 0, .4, .1, .15, .02, H.trowel, 6, .55, .45), // the shovel clypeus (the mason's trowel)
    lit(part(E4, .66, 0, .5, .05, .17, .045, H.eye)), // the lamp-bead eyes, lit
    band(0, .32, R - .3, .3, H.plate, lo ? 4 : 7), // the hatch: a deep ring set in the dome, wide enough for her shoulders and arms
    tube([[.12, 0, .88, .065], [.7, 0, .98, .065]], H.barrel, 0, .12, .88, lo ? 4 : 5)); // the mortar barrel, forward and up
  if (!lo) out.push(
    annulus(.26, .32, R, H.plateLit, 7, 0), // the ring's lit lip
    tube([[.7, .08, .37, .03], [.87, .03, .33, .012]], H.hodRim, 8, .7, .37, 3), tube([[.7, -.08, .37, .03], [.87, -.03, .33, .012]], H.hodRim, 8, .7, .37, 3), // the mandibles
    tube([[.66, .08, .52, .012], [.9, .26, .74, .008]], H.leg, 4, .66, .52, 3), tube([[.66, -.08, .52, .012], [.9, -.26, .74, .008]], H.leg, 5, .66, .52, 3)); // the antennae
  return out;
}
// The hindwings, one frame of the flap each (hodbackWing0..2: up, level, down), unfolding from under the raised elytra: membranous,
// two-sided, drawn faint (close-view.ts gives them their alpha). `a`: the wings' angle over level.
function hodbackWing(a) {
  const out = [];
  for (const side of [1, -1]) { const c = Math.cos(a), s = Math.sin(a), Y = (r) => side * (.22 + r * c), Z = (r) => .8 + r * s;
    out.push(part(membrane([[.06, .2 * side, .8], [.02, Y(.45), Z(.45)], [-.16, Y(.92), Z(.92)], [-.4, Y(.78), Z(.78) - .03], [-.34, .18 * side, .78]]), 0, 0, 0, 1, 1, 1, H.wing), // the membrane, a long rounded hindwing
      part(membrane([[.04, .2 * side, .805], [-.12, Y(.86), Z(.86) + .005], [-.1, Y(.86), Z(.86) + .005]]), 0, 0, 0, 1, 1, 1, H.leg)); } // its leading vein
  return out;
}
export const HODBACK_WINGS = Object.freeze({ frames: Object.freeze([.75, .15, -.45]), rate: 13, alpha: Object.freeze([.55, .75]), still: 1, open: 9 }); // `frames`: the flap's angles (radians); `rate`: flaps a second; `alpha` the flicker's range; `still`: the frame reduced motion holds; `open`: how fast the elytra part and close (per second)
// The Little Keel (Tim, 2026-12-29: "the bottom half of your character is in the tower"): a hollow round keep, its wall flared at the
// foot and bulging a little, up to the rim (FORGE_MOUNTS.littleKeel.rider.rim), a lit walk round the top, six merlons, a dark well
// inside, a mortar course, an arched gate with the lodestone lit within, its banner and booster, on four heavy buttress legs (swing ±1).
function littleKeel(lo = false) {
  const RIM = 1.0, n = lo ? 6 : 8;
  const out = [
    part(verticalLoft(lo ? [[0, .43, 0], [0, .41, RIM - .3]] : [[0, .45, 0], [0, .43, .14], [0, .41, .44], [0, .42, RIM - .3]], n), 0, 0, .3, 1, 1, 1, K.stone, 0, 0, .62, 0, false), // the keep's wall, open at the top (flat facets: dressed stone)
    annulus(.32, .42, RIM, K.stoneLit, n), // the walk round its top
    block(0, 0, .62, .27, .27, .02, K.well), // the dark well inside (its corners inside the wall)
    block(0, 0, .28, .3, .3, .04, K.mortar), // the floor's rim and the booster cowl under it
    lit(part(E4, .44, 0, .5, .06, .06, .07, K.lode)), // the lodestone in its gate, lit
  ];
  const merlons = lo ? 4 : 6;
  for (let i = 0; i < merlons; i++) { const a = (i + .5) * Math.PI * 2 / merlons, x = Math.cos(a) * .37, y = Math.sin(a) * .37; out.push(block(x, y, RIM + .07, .08, .08, .07, i % 2 ? K.stoneDark : K.stoneLit)); } // the merlons
  if (!lo) {
    out.push(band(0, .44, .62, .03, K.mortar, 8)); // a mortar string course round the wall
    out.push(block(.41, 0, .47, .05, .1, .11, K.well)); // the gate's dark arch about the lodestone
    out.push(tube([[-.37, 0, RIM + .12, .016], [-.37, 0, RIM + .46, .012]], K.stoneDark, 0, -.37, RIM, 3), block(-.48, 0, RIM + .38, .11, .01, .07, K.banner)); // the banner on its pole
    out.push(part(E4, 0, 0, .2, .09, .09, .06, K.mortar)); // the booster's nozzle
  }
  for (const [x, y, sw] of [[.27, .27, 1], [.27, -.27, -1], [-.27, .27, -1], [-.27, -.27, 1]]) out.push(
    tube([[x * .8, y * .8, .34, .09], [x * 1.45, y * 1.45, .02, .075]], K.stoneDark, sw, x * .8, .34, lo ? 3 : 4)); // a heavy buttress leg, splayed (from under the floor)
  return out;
}
// The Lynx Engine (2026-12-29; reworked 2026-12-30, Tim: "seated astride the Lynx Engine... almost like a horse that he's riding",
// "it doesn't really have a cohesive shape"): a lean clockwork lynx, original (forge-mounts.ts), built round the rider. Model units
// (drawn at FORGE_MOUNTS.lynxEngine.size), +X its heading, the saddle over the origin (where the Close View hero stands: she sits there).
// LYNX_BUILD holds the shape as data: one lofted brass body (`body`: rings of [x, radius, z], squeezed to `narrow` across, its six sides
// set so a ridge runs along the back and a flat panel down each flank) with a deep chest, a tucked waist the saddle sits in and a
// rounded haunch; a neck and a wedge head lofted the same way (swing 6: the head bobs with the stride and dips on a move), a violet
// visor down each side of it (lit), tufted ears (swings 4 and 5) and the Questing Beast's two horn-prongs swept back from its brow; three
// raked quills down the neck (Gnashmane's); the Stalker's silver tail (swing 3). Four legs, each a brass upper and a steel lower so the
// joint reads where the colours meet (the fore elbow back, the hind knee forward and its hock back, the paw flat), swinging on the
// bound (swing +1 the fore pair, -1 the hind pair: a running cat's reach and push). The engine is set into the body, not hung on it:
// a steel armour plate over each shoulder blade and each haunch, and the lumen core glowing through a flank vent behind the shoulder
// (Lumenlynx's, lit). On the back the saddle: a seat pad over the waist, a cantle behind her, a flap down each flank narrowing to
// a stirrup at each of her feet (the hero's ankles astride: FORGE_MOUNTS.lynxEngine.rider.wide). Within 256 triangles;
// the Lo model (fewer sides, no plates, quills, stirrups or hock) under 0.6x of it.
export const LYNX_BUILD = Object.freeze({
  scale: 1.15, // the whole build, over its authored units: a back as high as a pony's under her, so her feet hang down its flanks
  body: Object.freeze([[-.57, .11, .65], [-.38, .19, .61], [-.04, .15, .61], [.26, .21, .58], [.47, .09, .66]]), narrow: .84,
  seat: Object.freeze({ x: 0, z: .77, back: -.12, front: .11, half: .1 }), // the seat pad's top (z), its cantle and pommel (x), its half width
  stirrup: Object.freeze({ x: .05, y: .17, z: .36 }), // at her feet: forward, out from the centre line and up
  head: Object.freeze([.42, .68]), // the head's pivot (x, z): the neck's root
});
const LYNX_HEAD = LYNX_BUILD.head;
// A loft along +X (rings of [x, radius, z]) squeezed to `narrow` across; `spin` turns its sides about its axis (radians), so a four-sided
// body (the Lo model) still has a ridge along its back for the saddle, not a flat top under it.
function loft(rings, sides, narrow, color, swing = 0, px = 0, pz = 0, spin = 0) {
  let faces = ringLoft(rings, sides);
  if (spin) { const c = Math.cos(spin), sn = Math.sin(spin), zc = (x) => rings.find((r) => r[0] === x)[2]; faces = faces.map((f) => f.map(([x, y, z]) => { const o = z - zc(x); return [x, y * c - o * sn, zc(x) + y * sn + o * c]; })); }
  return part(faces, 0, 0, 0, 1, narrow, 1, color, swing, px, pz);
}
const skin = (pts, color, swing = 0, px = 0, pz = 0) => part(membrane(pts), 0, 0, 0, 1, 1, 1, color, swing, px, pz); // a flat plate, both faces
function lynxEngine(lo = false) {
  const B = LYNX_BUILD, S = B.seat, T = B.stirrup, out = [], [hx, hz] = LYNX_HEAD, s3 = 3, s4 = lo ? 3 : 4;
  // the legs, each a brass upper and a steel lower: fore (+1) the upper arm back to the elbow, the forearm down to the paw; hind (-1)
  // the thigh forward to the knee, the shin back to the hock and the paw
  for (const side of [1, -1]) { const y = .1 * side;
    out.push(tube([[.3, y, .58, .09], [.24, y, .32, .05]], LX.brassDark, 1, .3, .58, lo ? 3 : 5),
      tube([[.24, y, .32, .045], [.32, y, .03, .04]], LX.steel, 1, .3, .58, s4),
      tube([[-.37, y, .6, .105], [-.24, y, .35, .052]], LX.brassDark, -1, -.37, .6, lo ? 3 : 5),
      tube(lo ? [[-.24, y, .35, .045], [-.34, y, .03, .04]] : [[-.24, y, .35, .045], [-.42, y, .16, .04], [-.33, y, .03, .04]], LX.steel, -1, -.37, .6, s4)); }
  out.push(loft(B.body, lo ? 4 : 6, B.narrow, LX.brass, 0, 0, 0, lo ? Math.PI / 4 : 0), // the body (the Lo's four sides turned so a ridge runs along its back)
    tube([[.36, 0, .66, .1], [.58, 0, .82, .075]], LX.brass, 6, hx, hz, lo ? 4 : 5), // the neck
    loft([[.52, .11, .88], [.68, .125, .88], [.86, .055, .84]], lo ? 4 : 5, .95, LX.brass, 6, hx, hz), // the wedge head
    tube(lo ? [[-.55, 0, .7, .04], [-.64, 0, 1.0, .022]] : [[-.55, 0, .7, .05], [-.66, 0, .86, .035], [-.6, 0, 1.02, .02]], LX.silver, 3, -.55, .7, lo ? 3 : 4), // the silver tail, raised and curling forward
    skin([[-.12 + S.x, S.half, S.z], [S.front, S.half * .8, S.z], [S.front, -S.half * .8, S.z], [-.12 + S.x, -S.half, S.z]], LX.cradle), // the seat pad over the waist
    skin([[S.back, -S.half * .9, S.z], [S.back, S.half * .9, S.z], [S.back - .04, S.half * .8, S.z + .08], [S.back - .04, -S.half * .8, S.z + .08]], LX.cradleLit)); // the cantle behind her
  for (const side of [1, -1]) out.push(
    lo ? skin([[-.12, .13 * side, .7], [.09, .13 * side, .7], [.07, .14 * side, .52], [-.08, .14 * side, .52]], LX.brassDark) // a flap down the flank
      : skin([[-.12, .13 * side, .7], [.09, .13 * side, .7], [.07, .14 * side, .52], [T.x + .008, T.y * side, T.z + .04], [-.08, .14 * side, .52]], LX.brassDark), // a flap down the flank, narrowing to the stirrup's strap
    lit(skin([[.66, .12 * side, .91], [.78, .085 * side, .89], [.78, .085 * side, .86], [.66, .12 * side, .875]], LX.visor, 6, hx, hz)), // the visor, lit
    skin([[.58, .06 * side, .96], [.67, .07 * side, .97], [.6, .085 * side, 1.11]], LX.steelLit, side > 0 ? 4 : 5, .62, .96), // a tufted ear
    lo ? tube([[.7, .04 * side, .94, .02], [.55, .07 * side, 1.02, .007]], LX.horn, 6, hx, hz, s3) : skin([[.75, .03 * side, .96], [.7, .08 * side, .965], [.5, .11 * side, 1.1]], LX.horn, 6, hx, hz)); // a horn-prong swept back from the brow, up clear of the skull
  if (!lo) {
    for (const side of [1, -1]) out.push(
      skin([[.37, .15 * side, .68], [.18, .172 * side, .7], [.16, .174 * side, .5], [.35, .155 * side, .46]], LX.steel), // the shoulder plate
      skin([[-.25, .152 * side, .72], [-.49, .135 * side, .7], [-.47, .145 * side, .52], [-.27, .156 * side, .48]], LX.steel), // the haunch plate
      lit(skin([[.15, .152 * side, .65], [.07, .15 * side, .655], [.07, .15 * side, .54], [.15, .152 * side, .535]], LX.core)), // the lumen core through its flank vent, lit
      skin([[T.x - .035, T.y * side, T.z + .04], [T.x + .035, T.y * side, T.z + .04], [T.x + .03, T.y * side, T.z - .01], [T.x - .03, T.y * side, T.z - .01]], LX.silver)); // a stirrup at her foot
    for (let i = 0; i < 2; i++) { const x = .42 + i * .09, z = .75 + i * .06; out.push(skin([[x, 0, z], [x + .05, 0, z + .02], [x - .09, 0, z + .14]], i % 2 ? LX.quillDark : LX.quill)); } // the quills down the neck
  }
  for (const p of out) { const m = p.mesh, k = B.scale; for (let i = 0; i < m.length; i += 9) { m[i] *= k; m[i + 1] *= k; m[i + 2] *= k; } p.px *= k; p.pz *= k; } // the whole build at its scale
  return out;
}
// The moves' effects (close-view.ts, each its own small model, lit, at its place for its moment; one of each drawn at most):
//   forgeFlash   the Mortar Lob's muzzle flash, a hot star at the barrel's mouth
//   forgeFlame   the Keel Booster's flame under the floor, flickering in length (scale)
//   forgeGlow    the Lodestone Tug's glow round the gate's stone
//   forgeDust    the Keel Drop's and Ramp Hop's dust ring on the ground, spreading and fading
const forgeFlash = () => [lit(part(E4, 0, 0, 0, .16, .11, .11, K.flameCore)), lit(part(E4, .1, 0, 0, .1, .07, .07, K.flame))];
const forgeFlame = () => [lit(part(verticalLoft([[0, .11, 0], [0, .0, -.42]], 5), 0, 0, 0, 1, 1, 1, K.flame)), lit(part(verticalLoft([[0, .05, -.02], [0, 0, -.24]], 4), 0, 0, 0, 1, 1, 1, K.flameCore))];
const forgeGlow = () => [lit(part(E4, 0, 0, 0, .13, .13, .13, K.lode))];
const forgeDust = () => [annulus(.7, 1, .02, K.stoneLit, 10)];
const forgeSpike = () => [lit(part(verticalLoft([[0, .07, 0], [0, 0, .5]], 4), 0, 0, 0, 1, 1, 1, LX.coreHot)), lit(part(verticalLoft([[0, .12, 0], [0, 0, .28]], 4), 0, 0, 0, 1, 1, 1, LX.core))]; // a spike of light (the Lightspike Volley, at the cradle's front)
const forgeQuills = () => { const out = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, c = Math.cos(a), sn = Math.sin(a); out.push(tube([[c * .25, sn * .25, .05, .02], [c * .9, sn * .9, .14, .004]], i % 2 ? LX.quillDark : LX.quill, 0, 0, 0, 3)); } return out; }; // the Quill Shake's ring of quills, flying out
export const FORGE_MOUNT_MODELS = Object.freeze({ hodback: hodback(), hodbackLo: hodback(true), hodbackOpen: hodback(false, true), hodbackWing0: hodbackWing(HODBACK_WINGS.frames[0]), hodbackWing1: hodbackWing(HODBACK_WINGS.frames[1]), hodbackWing2: hodbackWing(HODBACK_WINGS.frames[2]), littleKeel: littleKeel(), littleKeelLo: littleKeel(true), lynxEngine: lynxEngine(), lynxEngineLo: lynxEngine(true), forgeSpike: forgeSpike(), forgeQuills: forgeQuills(), forgeFlash: forgeFlash(), forgeFlame: forgeFlame(), forgeGlow: forgeGlow(), forgeDust: forgeDust() });
export const FORGE_MOUNT_TRIANGLES = Object.freeze(Object.fromEntries(Object.entries(FORGE_MOUNT_MODELS).map(([k, parts]) => [k, parts.reduce((a, p) => a + p.mesh.length / 27, 0)])));
// The model a ridden forged mount draws on quality `tier` ('full' | 'balanced' | 'low').
export const forgeMountKind = (beast, tier) => (beast === 'hodback' || beast === 'littleKeel' || beast === 'lynxEngine' ? (tier === 'low' ? `${beast}Lo` : beast) : '');
export { hex as forgeViewHex };

// ---------------------------------------------------------------- the Close View's animation (2026-12-29, Tim: "animation reworks... that AAA feel")
// Data: `gait` radians of the walk cycle per tile walked (the Hodback trots quick and stocky, the Keel's buttresses stomp slow and
// heavy), `idle` radians a second while still (its breathing, close-view-models.js?v=r1554-8045d416e34a's idle bob), `speed` tiles a second at full pace,
// `lean` how far a turn leans (close-view-models.ts actor.turn), `stomp` the Keel's extra drop as each foot lands (tiles), `kick` the
// Mortar Lob's recoil (tiles back along its heading), `flash` the muzzle flash's life (s), `dust` the landing ring's life and its
// radii (tiles, x the mount's size), `flicker` the booster flame's length swing.
export const FORGE_CV_ANIM = Object.freeze({
  hodback: Object.freeze({ gait: 3.6, idle: 1.7, speed: 3.4, lean: .55, stomp: 0, kick: .1, flash: .16, muzzle: Object.freeze([.76, 0, .97]) }),
  littleKeel: Object.freeze({ gait: 2.3, idle: 1.1, speed: 3.2, lean: .35, stomp: .035, gate: Object.freeze([.47, 0, .5]), flame: Object.freeze([0, 0, .2]) }),
  // the Lynx Engine: a long, light cat's stride, the deepest lean into a turn; `spike` where the volley's light leaves (its brow), `dash`
  // how far the Silver Dash stretches it forward (tiles) and its crouch
  lynxEngine: Object.freeze({ gait: 3.0, idle: 1.4, speed: 3.6, lean: .7, stomp: 0, spike: Object.freeze([.97, 0, 1.1]), dash: Object.freeze({ reach: .12, crouch: .05 }) }),
  dust: Object.freeze({ life: .45, from: .45, to: 1.5 }), flicker: .18, turnEase: 10,
  // the moves' poses (close-view-models.ts poses: 'attack' a blow, 'cast' a rear back, 'jump' a hop and its landing's squash)
  poses: Object.freeze({ smack: "attack", course: "attack", lash: "attack", lob: "cast", tug: "cast", boost: "cast", ramp: "land", drop: "land", volley: "cast", silverDash: "attack", shake: "attack", pounce: "land" }),
});
// One frame of the ridden mount's Close View animation. `k`: its model record (kind, x, y set; this writes yaw, phase, pace, pose,
// amount, turn, z offset `dz`); `fx`: two reused effect records (kind, x, y, z, yaw, scale, alpha, on); `I`: { beast, x, y, dt, move,
// t (s into the move), dur (the move's length), ax, ay (its aim), air (0..1 a hop's progress, or -1), fly (in the air: a hop or a fall;
// the Hodback's wings), lift (the booster lifting),
// reduce, size, facing (a yaw when nothing else gives one) }. Returns the rider's bob (tiles, the model's own, scaled): her card
// rides it. Nothing allocated; reduced motion keeps the moves' poses but drops the bob, the sway and the flicker.
export function forgeMountFrame(k, fx, I) {
  const A = FORGE_CV_ANIM[I.beast]; for (let i = 0; i < fx.length; i++) fx[i].on = false; if (!A) return 0;
  const dt = Math.max(0, Math.min(.1, Number(I.dt) || 0)), size = I.size || 1, sec = I.reduce ? 0 : 1;
  const moved = Number.isFinite(k.lx) ? hypot2(I.x - k.lx, I.y - k.ly) : 0, yaw0 = k.yaw;
  if (moved > .0004 * size && dt > 0) { k.yaw = Math.atan2(I.y - k.ly, I.x - k.lx); k.pace = Math.min(1, moved / dt / A.speed); k.phase += moved * A.gait / size; }
  else { if (!Number.isFinite(k.lx)) k.yaw = I.facing; k.pace = Math.max(0, k.pace - dt * 6); k.phase += dt * A.idle * sec; }
  if (I.move === 'lob' && I.beast === 'hodback') k.yaw = Math.atan2(I.ay, I.ax); // the turret turned to the aim
  k.lx = I.x; k.ly = I.y; k.phase %= Math.PI * 64;
  // the turn: a lean into it, eased (yaw rate x lean)
  let d = k.yaw - yaw0; d = Math.atan2(Math.sin(d), Math.cos(d)); const want = dt > 0 ? Math.max(-1, Math.min(1, d / dt * A.lean * .25)) : 0;
  k.turn = sec ? k.turn + (want - k.turn) * Math.min(1, dt * FORGE_CV_ANIM.turnEase) : 0;
  // the pose: a move's, else a hop's, else the booster's tilt, else the walk or the idle
  const P = FORGE_CV_ANIM.poses[I.move], u = I.dur > 0 ? Math.max(0, Math.min(1, I.t / I.dur)) : 1;
  if (P === 'land') { k.pose = 'jump'; k.amount = .72 + .28 * u; }
  else if (P) { k.pose = P; k.amount = u; }
  else if (I.air >= 0) { k.pose = 'jump'; k.amount = Math.min(.72, I.air * .72); }
  else if (I.lift) { k.pose = 'cast'; k.amount = .5; }
  else { k.pose = k.pace > .01 ? 'walk' : 'idle'; k.amount = 0; }
  // the extra weight: the Keel drops a little as each buttress lands; the Mortar Lob's recoil pushes it back along its heading
  const m = Math.max(0, Math.min(1, k.pace)), beat = Math.sin(k.phase) * m, c = 1 - Math.abs(Math.sin(k.phase));
  const stomp = A.stomp ? -A.stomp * c * c * c * m * sec : 0;
  const kick = I.move === 'lob' && A.kick ? A.kick * Math.sin(u * Math.PI) * (u < .5 ? 1 : 1 - (u - .5) * 2) : 0;
  const lunge = I.move === 'silverDash' && A.dash ? Math.sin(u * Math.PI) : 0; if (I.move === 'silverDash' && I.ax * I.ax + I.ay * I.ay > 0) k.yaw = Math.atan2(I.ay, I.ax); // the Silver Dash: turned to its aim, stretched forward and low
  k.dz = (stomp - (A.dash ? A.dash.crouch * lunge : 0)) * size; k.dx = (-Math.cos(k.yaw) * kick + Math.cos(k.yaw) * (A.dash ? A.dash.reach * lunge : 0)) * size; k.dy = (-Math.sin(k.yaw) * kick + Math.sin(k.yaw) * (A.dash ? A.dash.reach * lunge : 0)) * size;
  // close-view-models.js?v=r1554-8045d416e34a's own bob (its `base`: the idle breath, the gait's rise, a landing's sink), restated so the card rides it
  const base = sec * (.012 * Math.sin(k.phase * 2) * (1 - m) + .052 * Math.abs(beat) - .014 * Math.cos(k.phase * 2) * m) - .075 * (k.pose === 'jump' && k.amount > .72 ? Math.sin((k.amount - .72) / .28 * Math.PI) : 0);
  // the effects
  const D = FORGE_CV_ANIM.dust; let n = 0;
  if (I.beast === 'hodback' && I.move === 'lob' && I.t < A.flash) n = putFx(fx, n, k, I, 'forgeFlash', A.muzzle[0], A.muzzle[2], 1 + .6 * (I.t / A.flash), 1);
  if (I.beast === 'littleKeel' && I.move === 'tug') n = putFx(fx, n, k, I, 'forgeGlow', A.gate[0], A.gate[2], 1 + .8 * Math.sin(u * Math.PI), 1);
  if (I.beast === 'littleKeel' && I.lift) n = putFx(fx, n, k, I, 'forgeFlame', A.flame[0], A.flame[2], 1 + (I.reduce ? 0 : FORGE_CV_ANIM.flicker * Math.sin(I.t * 47 + k.phase)), 1);
  if (I.beast === 'lynxEngine' && I.move === 'volley' && I.t < .2) n = putFx(fx, n, k, I, 'forgeSpike', A.spike[0], A.spike[2], 1 + 1.5 * (I.t / .2), 1 - I.t / .2);
  if (I.beast === 'lynxEngine' && I.move === 'shake' && I.t < D.life) { const w = Math.min(1, I.t / D.life); n = putFx(fx, n, k, I, 'forgeQuills', 0, .45, .7 + (I.reduce ? .6 : 1.6 * w), 1 - w); }
  if (P === 'land' && n < 2 && I.t < D.life) { const w = Math.min(1, I.t / D.life); n = putFx(fx, n, k, I, 'forgeDust', 0, 0, D.from + (D.to - D.from) * (I.reduce ? .6 : w), 1 - w); }
  hodbackWings(k, fx, I, dt);
  return base * size + k.dz;
}
// The Hodback's flight (2026-12-29, Tim: "especially when flying... the wings should extend and flap around like a beetle's wings"):
// in the air (`I.fly`: a hop, a mount's leap, a fall) its elytra part (`k.wing` eases to 1 at HODBACK_WINGS.open a second; past half the
// model is hodbackOpen, `k.open`) and the hindwings unfold and flap on the third effect record, frame by frame at `rate` flaps a second,
// flickering between `alpha`'s two; reduced motion holds the `still` frame. On the ground they fold back the same way.
function hodbackWings(k, fx, I, dt) {
  if (I.beast !== 'hodback') { k.wing = 0; k.open = false; return; }
  const W = HODBACK_WINGS, want = I.fly ? 1 : 0, w0 = Number(k.wing) || 0;
  k.wing = w0 + Math.max(-1, Math.min(1, want - w0)) * Math.min(1, dt * W.open * (I.reduce ? 3 : 1)) * (Math.abs(want - w0) > 1e-3 ? 1 : 0); if (Math.abs(want - k.wing) < .02) k.wing = want;
  k.open = k.wing > .5; k.flap = ((Number(k.flap) || 0) + (I.reduce ? 0 : dt * W.rate)) % 1;
  const f = fx[2]; if (!f || !k.open) return;
  const i = I.reduce ? W.still : Math.floor(k.flap * W.frames.length) % W.frames.length, size = I.size || 1;
  f.on = true; f.kind = WING_KINDS[i]; f.x = I.x + k.dx; f.y = I.y + k.dy; f.zo = k.dz; f.yaw = k.yaw; f.scale = size * Math.max(.35, (k.wing - .5) * 2); f.alpha = I.reduce ? W.alpha[1] : W.alpha[i % 2];
}
const WING_KINDS = Object.freeze(['hodbackWing0', 'hodbackWing1', 'hodbackWing2']);
// One effect record filled (the next of `fx`, if any is left): at `lx` tiles along the mount's heading and `lz` up (x its size).
function putFx(fx, n, k, I, kind, lx, lz, scale, alpha) {
  if (n >= fx.length) return n; const f = fx[n], size = I.size || 1;
  f.on = true; f.kind = kind; f.x = I.x + k.dx + Math.cos(k.yaw) * lx * size; f.y = I.y + k.dy + Math.sin(k.yaw) * lx * size; f.zo = lz * size + k.dz; f.yaw = k.yaw; f.scale = scale * size; f.alpha = alpha;
  return n + 1;
}
