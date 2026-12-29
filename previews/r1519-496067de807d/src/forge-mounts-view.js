// The Boss Forge's mounts in the Close View (phase 3, 2026-12-29): native rigid models, data only, drawn under the rider's card by
// close-view.ts (as the Strider Rig is drawn under her), at the Wayfarer's feet and heading. Model +X heading, +Z up, in tiles; the
// rider's feet at MOUNT_BEASTS[beast].seat, down inside the keep or the turret (the card's rider stands there, cut at the rim:
// forge-mounts-render.ts forgeRiderCutY; the models' near rims stand in front of the card, which the depth test hides under them). Legs swing on ±1 (close-view-models.js?v=r1519-496067de807d's ordinary gait,
// diagonal pairs). Each `full` model stays inside the 256-triangle model budget (close-view-models.ts MODEL_MAX_VERTICES); the `Lo`
// models (fewer sides, no trim) are drawn on the low quality tier (forgeMountKind). Original designs (forge-mounts-render.ts).
import { ellipsoid, curvedTube, verticalLoft, ringLoft, part, block, prism, hypot2, membrane } from './close-view-mesh.js?v=r1519-496067de807d';

const E6 = ellipsoid(6, 2), E4 = ellipsoid(4, 1);
const hex = (s) => parseInt(String(s).slice(1), 16);
// colours (forge-mounts.ts FORGE_MOUNTS view, restated as numbers: tests/boss-forge-3.test.ts keeps them equal)
export const FORGE_VIEW_COLOURS = Object.freeze({
  hodback: Object.freeze({ hide: 0x7d6f60, hideDark: 0x4f453b, belly: 0xa89886, hod: 0x6b4a2c, hodRim: 0x3c2a19, trowel: 0x9aa3ac, trowelEdge: 0xe6ecf0, eye: 0xffcf6a, foot: 0x3a322b,
    plate: 0x6f665a, plateLit: 0x958a7a, barrel: 0x3d3a36, bore: 0x141210, hatch: 0x2b2622, rivet: 0xc9b89a,
    shell: 0x5a4b3a, shellLit: 0xa8936f, leg: 0x3f362e, wing: 0xe9dcbc }),
  littleKeel: Object.freeze({ stone: 0x8d8477, stoneDark: 0x5c554c, stoneLit: 0xb9b0a0, mortar: 0x4a443d, roof: 0x6e5a48, lode: 0x7fd0ff, lodeCore: 0xe8f8ff, banner: 0x9a2f2a, flame: 0xffb24a, flameCore: 0xfff1c8, well: 0x2a2622, root: 0x6a8a3a, moss: 0x55663a, earth: 0x5a4a36, iron: 0x3b3d40 }),
});
const H = FORGE_VIEW_COLOURS.hodback, K = FORGE_VIEW_COLOURS.littleKeel;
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
// The body (Tim, 2026-12-29: "the body seems kind of round... make it more oblong"): a long oval lofted along the heading, about 1.7x
// as long as it is wide, fullest a little ahead of its middle and tapering to the rear (ringLoft: [x, radius]; drawn at a lower height).
const ELYTRA = ringLoft([[.62, 0, 0], [.48, .36, 0], [.12, .46, 0], [-.42, .4, 0], [-.8, .18, 0], [-.9, 0, 0]], 7), ABDOMEN = ringLoft([[.4, 0, 0], [.1, .32, 0], [-.5, .26, 0], [-.82, 0, 0]], 5);
const HB = Object.freeze({ legs: Object.freeze([[.3, 1, .18], [.0, -1, 0], [-.32, 1, -.2]]) }); // hip x, the left leg's swing (the right's the other), the foot's reach along x
function hodback(lo = false, open = false) {
  const R = 1.0; // the hatch ring's top, mount units (FORGE_MOUNTS.hodback.rider.hatch / size)
  const out = [], s3 = 3;
  // six legs: hip, knee up and out, the tarsus on the ground
  for (const [x, sw, reach] of HB.legs) for (const side of [1, -1]) out.push(lo
    ? tube([[x, .22 * side, .26, .06], [x + reach, .56 * side, .01, .03]], H.leg, sw * side, x, .26, s3)
    : tube([[x, .26 * side, .2, .06], [x + reach * .45, .52 * side, .27, .045], [x + reach, .66 * side, .01, .022]], H.leg, sw * side, x, .2, s3));
  if (lo) out.push(part(E6, -.14, 0, .44, .74, .42, .36, H.shell, 0, -.14, .44, 0, true)); // the dome, long
  else if (!open) out.push(
    part(ELYTRA, -.12, 0, .44, 1, 1, .8, H.shell, 0, -.12, .44, 0, true), // the elytra: a long glossy oval, tapering to the rear
    part(membrane([[.5, 0, .82], [.1, .015, .815], [-.55, 0, .7], [.1, -.015, .815]]), 0, 0, 0, 1, 1, 1, H.hodRim)); // the seam between the wing cases, down the back behind the hatch
  else out.push(
    part(ABDOMEN, -.2, 0, .42, 1, 1, .85, H.hideDark, 0, -.2, .42, 0, true), // the abdomen, long, seen with the elytra up
    part(ellipsoid(5, 2), -.16, .36, .82, .6, .17, .07, H.shell, 0, -.16, .82, -.45), part(ellipsoid(5, 2), -.16, -.36, .82, .6, .17, .07, H.shell, 0, -.16, .82, -.45)); // the elytra raised and parted, their fronts lifted
  out.push(
    part(lo ? E4 : ellipsoid(5, 2), .52, 0, .48, .18, .27, .19, H.plate, 0, .52, .48, 0, true), // the pronotum, ahead of the wing cases
    part(E4, .74, 0, .44, .13, .17, .12, H.hideDark), // the head
    block(.9, 0, .4, .1, .15, .02, H.trowel, 6, .69, .45), // the shovel clypeus (the mason's trowel)
    lit(part(E4, .8, 0, .5, .05, .17, .045, H.eye)), // the lamp-bead eyes, lit
    band(0, .32, R - .3, .3, H.plate, lo ? 4 : 7), // the hatch: a deep ring set in the dome, wide enough for her shoulders and arms
    tube([[.12, 0, .88, .065], [.7, 0, .98, .065]], H.barrel, 0, .12, .88, lo ? 4 : 5)); // the mortar barrel, forward and up
  if (!lo) out.push(
    annulus(.26, .32, R, H.plateLit, 7, 0), // the ring's lit lip
    tube([[.84, .08, .37, .03], [1.01, .03, .33, .012]], H.hodRim, 8, .84, .37, 3), tube([[.84, -.08, .37, .03], [1.01, -.03, .33, .012]], H.hodRim, 8, .84, .37, 3), // the mandibles
    tube([[.8, .08, .52, .012], [1.04, .26, .74, .008]], H.leg, 4, .8, .52, 3), tube([[.8, -.08, .52, .012], [1.04, -.26, .74, .008]], H.leg, 5, .8, .52, 3)); // the antennae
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
// The Little Keel (Tim, 2026-12-29: "the bottom half of your character is in the tower"; then "more features on the outside... like a keep
// or a tower... a walking-continent Strider; right now it just looks like a pipe"): a small cousin of the Lodestar Keel's citadel.
// From the ground up: an earthen, mossy foot where it meets four heavy buttress legs (swing ±1); a stone drum; two raking buttresses;
// a window lit from within; a gatehouse projecting at the front, its iron portcullis and the lodestone lit before it;
// a corbelled gallery flaring out under the parapet (machicolations); the walk round the top; three merlons and a roofed watch-turret
// with its banner; the dark well inside where she sits (FORGE_MOUNTS.littleKeel.rider.rim the wall's top). Within 256 triangles.
function littleKeel(lo = false) {
  const RIM = 1.0, n = lo ? 6 : 7, out = [];
  if (lo) out.push(part(verticalLoft([[0, .44, 0], [0, .42, RIM - .3]], n), 0, 0, .3, 1, 1, 1, K.stone)); // the drum
  else out.push(
    part(verticalLoft([[0, .5, 0], [0, .44, .14]], n), 0, 0, .26, 1, 1, 1, K.moss), // the earthen, mossy foot
    part(verticalLoft([[0, .43, 0], [0, .41, .3], [0, .42, .46]], n), 0, 0, .4, 1, 1, 1, K.stone), // the drum, a little waisted
    part(verticalLoft([[0, .42, 0], [0, .48, .05], [0, .48, RIM - .91]], n), 0, 0, .86, 1, 1, 1, K.stoneLit)); // the corbelled gallery, flaring out under the parapet
  out.push(
    annulus(.32, lo ? .42 : .48, RIM, K.stoneLit, n), // the walk round the top
    block(0, 0, .62, .27, .27, .02, K.well), // the dark well inside, where she sits
    block(.44, 0, .5, .08, .14, .15, K.stoneDark), // the gatehouse, projecting at the front
    lit(part(ellipsoid(6, 1), .55, 0, .5, .11, .11, .035, K.lode, 0, .55, .5, Math.PI / 2))); // the lodestone, a glowing blue disc at the front (Tim: "I like the blue circle"), lit, the gate built round it
  for (const a of lo ? [.5, 2.2, 4] : [.5, 2.6, 4.4]) out.push(block(Math.cos(a) * .42, Math.sin(a) * .42, RIM + .07, .075, .075, .07, K.stoneDark)); // the merlons
  if (!lo) {
    const T = [Math.cos(1.6) * .4, Math.sin(1.6) * .4]; // the watch-turret, on the rim at her side (clear of her seen from behind, where the camera mostly is, and from the front)
    out.push(
      block(.515, 0, .48, .012, .085, .1, K.iron), // the portcullis, its iron grille across the gate, behind the lodestone
      part(verticalLoft([[0, .12, 0], [0, .12, .2]], 6), T[0], T[1], RIM - .02, 1, 1, 1, K.stone), // the watch-turret's drum
      part(verticalLoft([[0, .15, 0], [0, 0, .2]], 6), T[0], T[1], RIM + .18, 1, 1, 1, K.roof), // its conical roof
      tube([[T[0], T[1], RIM + .36, .012], [T[0], T[1], RIM + .56, .01]], K.stoneDark, 0, T[0], RIM, 3), // the banner's pole
      part(membrane([[T[0], T[1], RIM + .56], [T[0] - .22, T[1], RIM + .52], [T[0] - .2, T[1], RIM + .45], [T[0], T[1], RIM + .46]]), 0, 0, 0, 1, 1, 1, K.banner), // the banner
      part(prism(3, .2), -.2, .4, .55, .1, .1, .25, K.stoneDark), part(prism(3, .2), -.2, -.4, .55, .1, .1, .25, K.stoneDark), // two raking buttresses
      lit(part(membrane([[.134, -.403, .78], [.134, -.403, .64], [.081, -.417, .64], [.081, -.417, .78]]), 0, 0, 0, 1, 1, 1, K.flameCore))); // a window, a lamp within
  }
  for (const [x, y, sw] of [[.27, .27, 1], [.27, -.27, -1], [-.27, .27, -1], [-.27, -.27, 1]]) out.push(
    tube([[x * .8, y * .8, .34, .09], [x * 1.5, y * 1.5, .02, .08]], K.stoneDark, sw, x * .8, .34, lo ? 3 : 4)); // a heavy buttress leg, splayed (from under the floor)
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
export const FORGE_MOUNT_MODELS = Object.freeze({ hodback: hodback(), hodbackLo: hodback(true), hodbackOpen: hodback(false, true), hodbackWing0: hodbackWing(HODBACK_WINGS.frames[0]), hodbackWing1: hodbackWing(HODBACK_WINGS.frames[1]), hodbackWing2: hodbackWing(HODBACK_WINGS.frames[2]), littleKeel: littleKeel(), littleKeelLo: littleKeel(true), forgeFlash: forgeFlash(), forgeFlame: forgeFlame(), forgeGlow: forgeGlow(), forgeDust: forgeDust() });
export const FORGE_MOUNT_TRIANGLES = Object.freeze(Object.fromEntries(Object.entries(FORGE_MOUNT_MODELS).map(([k, parts]) => [k, parts.reduce((a, p) => a + p.mesh.length / 27, 0)])));
// The model a ridden forged mount draws on quality `tier` ('full' | 'balanced' | 'low').
export const forgeMountKind = (beast, tier) => (beast === 'hodback' || beast === 'littleKeel' ? (tier === 'low' ? `${beast}Lo` : beast) : '');
export { hex as forgeViewHex };

// ---------------------------------------------------------------- the Close View's animation (2026-12-29, Tim: "animation reworks... that AAA feel")
// Data: `gait` radians of the walk cycle per tile walked (the Hodback trots quick and stocky, the Keel's buttresses stomp slow and
// heavy), `idle` radians a second while still (its breathing, close-view-models.js?v=r1519-496067de807d's idle bob), `speed` tiles a second at full pace,
// `lean` how far a turn leans (close-view-models.ts actor.turn), `stomp` the Keel's extra drop as each foot lands (tiles), `kick` the
// Mortar Lob's recoil (tiles back along its heading), `flash` the muzzle flash's life (s), `dust` the landing ring's life and its
// radii (tiles, x the mount's size), `flicker` the booster flame's length swing.
export const FORGE_CV_ANIM = Object.freeze({
  hodback: Object.freeze({ gait: 3.6, idle: 1.7, speed: 3.4, lean: .55, stomp: 0, kick: .1, flash: .16, muzzle: Object.freeze([.76, 0, .97]) }),
  littleKeel: Object.freeze({ gait: 2.3, idle: 1.1, speed: 3.2, lean: .35, stomp: .035, gate: Object.freeze([.47, 0, .5]), flame: Object.freeze([0, 0, .2]) }),
  dust: Object.freeze({ life: .45, from: .45, to: 1.5 }), flicker: .18, turnEase: 10,
  // the moves' poses (close-view-models.ts poses: 'attack' a blow, 'cast' a rear back, 'jump' a hop and its landing's squash)
  poses: Object.freeze({ smack: "attack", course: "attack", lash: "attack", lob: "cast", tug: "cast", boost: "cast", ramp: "land", drop: "land" }),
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
  k.dz = stomp * size; k.dx = -Math.cos(k.yaw) * kick * size; k.dy = -Math.sin(k.yaw) * kick * size;
  // close-view-models.js?v=r1519-496067de807d's own bob (its `base`: the idle breath, the gait's rise, a landing's sink), restated so the card rides it
  const base = sec * (.012 * Math.sin(k.phase * 2) * (1 - m) + .052 * Math.abs(beat) - .014 * Math.cos(k.phase * 2) * m) - .075 * (k.pose === 'jump' && k.amount > .72 ? Math.sin((k.amount - .72) / .28 * Math.PI) : 0);
  // the effects
  const D = FORGE_CV_ANIM.dust; let n = 0;
  if (I.beast === 'hodback' && I.move === 'lob' && I.t < A.flash) n = putFx(fx, n, k, I, 'forgeFlash', A.muzzle[0], A.muzzle[2], 1 + .6 * (I.t / A.flash), 1);
  if (I.beast === 'littleKeel' && I.move === 'tug') n = putFx(fx, n, k, I, 'forgeGlow', A.gate[0], A.gate[2], 1 + .8 * Math.sin(u * Math.PI), 1);
  if (I.beast === 'littleKeel' && I.lift) n = putFx(fx, n, k, I, 'forgeFlame', A.flame[0], A.flame[2], 1 + (I.reduce ? 0 : FORGE_CV_ANIM.flicker * Math.sin(I.t * 47 + k.phase)), 1);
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
