// The Boss Forge's mounts in the Close View (phase 3, 2026-12-29): native rigid models, data only, drawn under the rider's card by
// close-view.ts (as the Strider Rig is drawn under her), at the Wayfarer's feet and heading. Model +X heading, +Z up, in tiles; the
// rider's feet at MOUNT_BEASTS[beast].seat, down inside the keep or the turret (the card's rider stands there, cut at the rim:
// forge-mounts-render.ts forgeRiderCutY; the models' near rims stand in front of the card, which the depth test hides under them). Legs swing on ±1 (close-view-models.js?v=r1513-f9c3c50e86ae's ordinary gait,
// diagonal pairs). Each `full` model stays inside the 256-triangle model budget (close-view-models.ts MODEL_MAX_VERTICES); the `Lo`
// models (fewer sides, no trim) are drawn on the low quality tier (forgeMountKind). Original designs (forge-mounts-render.ts).
import { ellipsoid, curvedTube, verticalLoft, part, block, prism, hypot2 } from './close-view-mesh.js?v=r1513-f9c3c50e86ae';

const E6 = ellipsoid(6, 2), E4 = ellipsoid(4, 1);
const hex = (s) => parseInt(String(s).slice(1), 16);
// colours (forge-mounts.ts FORGE_MOUNTS view, restated as numbers: tests/boss-forge-3.test.ts keeps them equal)
export const FORGE_VIEW_COLOURS = Object.freeze({
  hodback: Object.freeze({ hide: 0x7d6f60, hideDark: 0x4f453b, belly: 0xa89886, hod: 0x6b4a2c, hodRim: 0x3c2a19, trowel: 0x9aa3ac, trowelEdge: 0xe6ecf0, eye: 0xffcf6a, foot: 0x3a322b,
    plate: 0x6f665a, plateLit: 0x958a7a, barrel: 0x3d3a36, bore: 0x141210, hatch: 0x2b2622, rivet: 0xc9b89a }),
  littleKeel: Object.freeze({ stone: 0x8d8477, stoneDark: 0x5c554c, stoneLit: 0xb9b0a0, mortar: 0x4a443d, roof: 0x6e5a48, lode: 0x7fd0ff, lodeCore: 0xe8f8ff, banner: 0x9a2f2a, flame: 0xffb24a, flameCore: 0xfff1c8, well: 0x2a2622, root: 0x6a8a3a }),
});
const H = FORGE_VIEW_COLOURS.hodback, K = FORGE_VIEW_COLOURS.littleKeel;
const tube = (points, color, swing, px, pz, sides = 4) => part(curvedTube(points, sides), 0, 0, 0, 1, 1, 1, color, swing, px, pz);
const lit = (p) => Object.assign(p, { lit: true }); // lit from within (close-view-gl.ts litAlpha): the lamp eyes, the lodestone, the flame
// A flat ring (an annulus) at height z between radii r0 and r1: a rim's top.
const annulus = (r0, r1, z, color, sides, x = 0) => part(verticalLoft([[0, r1, 0], [0, r0, 0]], sides), x, 0, z, 1, 1, 1, color);
// A short open band round a body at height z (a course of mortar, a hatch's collar): radius r, height h.
const band = (x, r, z, h, color, sides) => part(verticalLoft([[0, r, 0], [0, r, h]], sides), x, 0, z, 1, 1, 1, color);
const bev = prism(6, .84), flare4 = prism(4, 1.22), splay = prism(4, .78), barrel = prism(6, .78);

// The Hodback (Tim, 2026-12-29: "like you're riding in a tank"; then "slightly bigger, a little more proportionate": drawn at
// FORGE_MOUNTS.hodback.size by close-view.ts, a chunkier hull on stockier legs). Model units (x1 = the size): a low hide body, a belly,
// the head and its steel trowel snout on one neck pivot (swing 6: it dips on Trowel Smack, close-view-models.js?v=r1513-f9c3c50e86ae's strike), lamp-bead eyes
// lit from within; on its back an armoured mortar turret: a timber skirt (the hod), a plate hull flaring to its top, an iron strap round
// it, a lit top edge, a round hatch ring with its lit lip and dark opening, and a short mortar barrel forward and up (+X) with its
// collar and bore. Four short tapered legs on the diagonal gait (swing ±1). Within 256 triangles; the Lo model has fewer sides, no trim.
function hodback(lo = false) {
  const R = 1.0; // the hatch ring's top, mount units (FORGE_MOUNTS.hodback.rider.hatch / size)
  const out = [
    part(lo ? prism(5, .8) : barrel, 0, 0, .41, .3, .37, .45, H.hide, 0, 0, .41, Math.PI / 2), // the chunky hide body: a deep six-sided barrel lying along it, narrowing to the shoulders
    part(lo ? E4 : E6, .62, 0, .5, .25, .24, .2, H.hide, 6, .45, .5, 0, true), // the head (swing 6 about the neck)
    part(bev, .92, 0, .42, .2, .16, .028, H.trowel, 6, .45, .5), // the trowel snout: a flat bevelled blade
    part(flare4, -.04, 0, .78, .38, .34, .12, H.plate), // the hull: plate flaring wider to its top
    block(0, 0, R - .1, .17, .17, .015, H.hatch), // the hatch's dark opening, down inside the ring
    band(0, .25, R - .16, .16, H.plate, lo ? 4 : 7), // the hatch ring
    tube([[.14, 0, .86, .07], [.7, 0, .96, .07]], H.barrel, 0, .14, .86, lo ? 4 : 5), // the mortar barrel, forward and up
  ];
  if (!lo) out.push(
    annulus(.19, .25, R, H.plateLit, 7, 0), // the ring's lit lip
    tube([[.64, 0, .949, .092], [.75, 0, .969, .092]], H.barrel, 0, .64, .95, 5), // the muzzle's collar
    part(E4, .755, 0, .97, .02, .065, .065, H.bore), // the bore
    block(-.04, 0, .64, .25, .21, .04, H.hod), // the hull's timber skirt (the hod)
    band(-.04, .38, .71, .035, H.barrel, 4), // the iron strap round the hull
    block(-.04, 0, .9, .33, .29, .014, H.plateLit), // the hull's lit top edge
    lit(part(E4, .84, .12, .56, .05, .05, .05, H.eye, 6, .45, .5)), lit(part(E4, .84, -.12, .56, .05, .05, .05, H.eye, 6, .45, .5)), // the lamp-bead eyes
    part(E4, .04, 0, .26, .4, .3, .1, H.belly), // its belly
    lit(part(E4, -.34, 0, .97, .045, .045, .06, H.eye))); // a hooded lamp on the hull's back, lit
  else out.push(lit(part(E4, .85, 0, .56, .04, .12, .04, H.eye, 6, .45, .5)));
  for (const [x, y, sw] of [[.28, .25, 1], [.28, -.25, -1], [-.28, .25, -1], [-.28, -.25, 1]]) out.push(
    part(splay, x, y, .14, .12, .11, .14, H.hideDark, sw, x, .28)); // a short stocky leg, tapered to its foot (from the hip)
  return out;
}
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
// The moves' effects (close-view.ts, each its own small model, lit, at its place for its moment; one of each drawn at most):
//   forgeFlash   the Mortar Lob's muzzle flash, a hot star at the barrel's mouth
//   forgeFlame   the Keel Booster's flame under the floor, flickering in length (scale)
//   forgeGlow    the Lodestone Tug's glow round the gate's stone
//   forgeDust    the Keel Drop's and Ramp Hop's dust ring on the ground, spreading and fading
const forgeFlash = () => [lit(part(E4, 0, 0, 0, .16, .11, .11, K.flameCore)), lit(part(E4, .1, 0, 0, .1, .07, .07, K.flame))];
const forgeFlame = () => [lit(part(verticalLoft([[0, .11, 0], [0, .0, -.42]], 5), 0, 0, 0, 1, 1, 1, K.flame)), lit(part(verticalLoft([[0, .05, -.02], [0, 0, -.24]], 4), 0, 0, 0, 1, 1, 1, K.flameCore))];
const forgeGlow = () => [lit(part(E4, 0, 0, 0, .13, .13, .13, K.lode))];
const forgeDust = () => [annulus(.7, 1, .02, K.stoneLit, 10)];
export const FORGE_MOUNT_MODELS = Object.freeze({ hodback: hodback(), hodbackLo: hodback(true), littleKeel: littleKeel(), littleKeelLo: littleKeel(true), forgeFlash: forgeFlash(), forgeFlame: forgeFlame(), forgeGlow: forgeGlow(), forgeDust: forgeDust() });
export const FORGE_MOUNT_TRIANGLES = Object.freeze(Object.fromEntries(Object.entries(FORGE_MOUNT_MODELS).map(([k, parts]) => [k, parts.reduce((a, p) => a + p.mesh.length / 27, 0)])));
// The model a ridden forged mount draws on quality `tier` ('full' | 'balanced' | 'low').
export const forgeMountKind = (beast, tier) => (beast === 'hodback' || beast === 'littleKeel' ? (tier === 'low' ? `${beast}Lo` : beast) : '');
export { hex as forgeViewHex };

// ---------------------------------------------------------------- the Close View's animation (2026-12-29, Tim: "animation reworks... that AAA feel")
// Data: `gait` radians of the walk cycle per tile walked (the Hodback trots quick and stocky, the Keel's buttresses stomp slow and
// heavy), `idle` radians a second while still (its breathing, close-view-models.js?v=r1513-f9c3c50e86ae's idle bob), `speed` tiles a second at full pace,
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
// t (s into the move), dur (the move's length), ax, ay (its aim), air (0..1 a hop's progress, or -1), lift (the booster lifting),
// reduce, size, facing (a yaw when nothing else gives one) }. Returns the rider's bob (tiles, the model's own, scaled): her card
// rides it. Nothing allocated; reduced motion keeps the moves' poses but drops the bob, the sway and the flicker.
export function forgeMountFrame(k, fx, I) {
  const A = FORGE_CV_ANIM[I.beast]; fx[0].on = false; fx[1].on = false; if (!A) return 0;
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
  // close-view-models.js?v=r1513-f9c3c50e86ae's own bob (its `base`: the idle breath, the gait's rise, a landing's sink), restated so the card rides it
  const base = sec * (.012 * Math.sin(k.phase * 2) * (1 - m) + .052 * Math.abs(beat) - .014 * Math.cos(k.phase * 2) * m) - .075 * (k.pose === 'jump' && k.amount > .72 ? Math.sin((k.amount - .72) / .28 * Math.PI) : 0);
  // the effects
  const D = FORGE_CV_ANIM.dust; let n = 0;
  if (I.beast === 'hodback' && I.move === 'lob' && I.t < A.flash) n = putFx(fx, n, k, I, 'forgeFlash', A.muzzle[0], A.muzzle[2], 1 + .6 * (I.t / A.flash), 1);
  if (I.beast === 'littleKeel' && I.move === 'tug') n = putFx(fx, n, k, I, 'forgeGlow', A.gate[0], A.gate[2], 1 + .8 * Math.sin(u * Math.PI), 1);
  if (I.beast === 'littleKeel' && I.lift) n = putFx(fx, n, k, I, 'forgeFlame', A.flame[0], A.flame[2], 1 + (I.reduce ? 0 : FORGE_CV_ANIM.flicker * Math.sin(I.t * 47 + k.phase)), 1);
  if (P === 'land' && n < 2 && I.t < D.life) { const w = Math.min(1, I.t / D.life); n = putFx(fx, n, k, I, 'forgeDust', 0, 0, D.from + (D.to - D.from) * (I.reduce ? .6 : w), 1 - w); }
  return base * size + k.dz;
}
// One effect record filled (the next of `fx`, if any is left): at `lx` tiles along the mount's heading and `lz` up (x its size).
function putFx(fx, n, k, I, kind, lx, lz, scale, alpha) {
  if (n >= fx.length) return n; const f = fx[n], size = I.size || 1;
  f.on = true; f.kind = kind; f.x = I.x + k.dx + Math.cos(k.yaw) * lx * size; f.y = I.y + k.dy + Math.sin(k.yaw) * lx * size; f.zo = lz * size + k.dz; f.yaw = k.yaw; f.scale = scale * size; f.alpha = alpha;
  return n + 1;
}
