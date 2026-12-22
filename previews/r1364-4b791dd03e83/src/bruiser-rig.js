// The Foundry Bailiffs' shared pose rig (Tim, 2026-12-12): one humanoid body plan for all three robots, and the posture of every move,
// as pure functions both views read (bruiser-render.ts draws the Standard View from these joints, close-view-beast-bruiser.ts lays its
// bones on them), so the views agree and nothing can come apart: every limb, the head, the weapon and the gun hang from the joint
// before them at a fixed length, in every heading and every pose.
//
// Frame: the robot's body frame, `f` forward (its heading), `r` its right, `u` up; tiles at scale 1 (× the game's scale). The joints
// (BRU_J): 0 pelvis, 1 chest, 2 neck, 3 head (its centre), 4 / 7 left / right shoulder, 5 / 8 elbow, 6 / 9 hand, 10 / 13 left / right
// hip, 11 / 14 knee, 12 / 15 foot (ankle), 16 the weapon's tip (right hand: the sword's point, the axe's head, the claw's grip), 17 the
// gun's muzzle (left hand), 18 the head's top. A posture is a short vector (POSTURE_KEYS), each move's two ends in BRU_POSES (degrees
// and tiles), blended by e.bruK; the legs plant on the ground by two-bone IK (or dangle in the air). Reads only the pose contract
// (bruiser-moves.ts); nothing here changes the game. No allocation: module scratch.
import { BRUISERS, isBruiserTurret } from "./bruisers.js?v=r1364-4b791dd03e83";

const DEG = Math.PI / 180;
export const BRU_BODY = Object.freeze({
  size: 1, // the plan × this × the game's scale
  hip: .58, hipW: .14, thigh: .3, shin: .29, // the pelvis stands `hip` up at rest, legs `thigh` + `shin` long
  chest: .32, shoulderZ: .5, shoulderW: .31, neck: .52, headUp: .13, // chest centre, shoulder line and neck base over the pelvis
  upper: .26, fore: .25, // arm segments
  head: Object.freeze({ screen: .17, skull: .17, cone: .28 }), // head centre to its top (the spindle: to its crown, along its tilted axis)
  // Spindle's head (Tim, 2026-12-12, second look): an elongated faceted spindle whose long axis leans back `tilt` degrees from upright,
  // its chin jutting forward and down, its crown back and up, the neck joining under its middle; `half` its half length, `girth` its
  // half width at the waist (`flat` × that front to back), `band` the sensor band's half height along the axis.
  spindle: Object.freeze({ tilt: 42, half: .28, girth: .14, flat: .9, band: .03, facets: 8 }),
  neckUp: Object.freeze({ screen: .13, skull: .13, cone: .2 }), // the neck's top to the head's centre, by look (the spindle sits up out of its collar)
  weapon: Object.freeze({ sword: .78, axe: .7, claw: .2 }), gun: Object.freeze({ rifle: .56, cannon: .34, pistol: .24 }),
  gait: 7.5, stride: .16, lift: .07, stance: .06,
});
export const BRU_J = Object.freeze({ pelvis: 0, chest: 1, neck: 2, head: 3, shL: 4, elL: 5, haL: 6, shR: 7, elR: 8, haR: 9, hipL: 10, knL: 11, ftL: 12, hipR: 13, knR: 14, ftR: 15, tip: 16, muzzle: 17, top: 18 });
export const BRU_JOINTS = 19;
// The fixed links (parent joint, child joint, length or null when it changes: the claw's piston): the attachment tests walk these.
export const BRU_LINKS = Object.freeze([[0, 1, null], [1, 2, null], [2, 3, null], [3, 18, null], [1, 4, null], [4, 5, BRU_BODY.upper], [5, 6, BRU_BODY.fore], [1, 7, null], [7, 8, BRU_BODY.upper], [8, 9, BRU_BODY.fore],
  [0, 10, null], [10, 11, BRU_BODY.thigh], [11, 12, BRU_BODY.shin], [0, 13, null], [13, 14, BRU_BODY.thigh], [14, 15, BRU_BODY.shin], [9, 16, null], [6, 17, null]]);
// posture: lean (deg, + forward), twist (deg, + turns its chest to its right), crouch (tiles the pelvis drops), headPitch (deg),
// rSp rSa rEl rWr (right arm: shoulder pitch from hanging (+ forward and up), abduction outward, elbow bend, weapon angle on the
// forearm), lSp lSa lEl lWr (left arm and gun), stance (tiles wider), kneel (0 .. 1: the left foot back, its knee down), ext (0 .. 1:
// the claw out on its piston), open (0 .. 1: the claw open)
export const POSTURE_KEYS = Object.freeze(["lean", "twist", "crouch", "headPitch", "rSp", "rSa", "rEl", "rWr", "lSp", "lSa", "lEl", "lWr", "stance", "kneel", "ext", "open"]);
const NK = POSTURE_KEYS.length;
const V = (o) => Float64Array.from(POSTURE_KEYS, (k) => o[k] ?? REST[k]);
const REST = { lean: 5, twist: 0, crouch: .02, headPitch: 0, rSp: 18, rSa: 14, rEl: 40, rWr: 8, lSp: 22, lSa: 12, lEl: 34, lWr: 4, stance: 0, kneel: 0, ext: 0, open: 0 };
const AIM = { lSp: 88, lSa: 4, lEl: 4, lWr: 0, twist: -16, lean: 6 };
// Each pose: [start, end] (the move's bruK runs from one to the other) and an easing (`swing`: slow, fast, settle).
export const BRU_POSES = Object.freeze({
  rest: [V({}), V({})],
  aim: [V({ ...AIM, lSp: 50 }), V(AIM)],
  fire: [V({ ...AIM, lSp: 97, lean: 2 }), V(AIM)],
  throwWind: [V({ lSp: 30, lEl: 60 }), V({ lSp: -45, lSa: 22, lEl: 85, twist: -40, lean: -4 })],
  throw: [V({ lSp: -45, lSa: 22, lEl: 85, twist: -40 }), V({ lSp: 125, lSa: 10, lEl: 10, twist: 25, lean: 14 })],
  deploy: [V({ crouch: .05, lean: 10 }), V({ crouch: .2, lean: 32, kneel: 1, lSp: 62, lEl: 20 })],
  grabWind: [V({}), V({ crouch: .13, lean: 26, rSp: 48, lSp: 48, rEl: 32, lEl: 32, rSa: 18, lSa: 18 })],
  grabRun: [V({ crouch: .1, lean: 30, rSp: 70, lSp: 70, rEl: 20, lEl: 20, rSa: 20, lSa: 20 }), V({ crouch: .08, lean: 32, rSp: 84, lSp: 84, rEl: 8, lEl: 8, rSa: 14, lSa: 14 })],
  grabHold: [V({ lean: 10, rSp: 95, lSp: 95, rEl: 15, lEl: 15, rSa: 14, lSa: 14 }), V({ lean: -6, rSp: 162, lSp: 162, rEl: 12, lEl: 12, rSa: 16, lSa: 16 })],
  shock: [V({ lean: -6, rSp: 158, lSp: 166, rEl: 16, lEl: 8, rSa: 18, lSa: 14 }), V({ lean: -8, rSp: 166, lSp: 158, rEl: 8, lEl: 16, rSa: 14, lSa: 18 })],
  toss: [V({ lean: -6, rSp: 160, lSp: 160, rEl: 12, lEl: 12 }), V({ lean: 24, rSp: 70, lSp: 70, rEl: 10, lEl: 10, crouch: .08 })],
  swatWind: [V({}), V({ crouch: .16, lean: 18, twist: 72, rSp: 62, rSa: 52, rEl: 22, rWr: 26, lSp: 40, lSa: 30 })],
  swat: [V({ crouch: .14, lean: 18, twist: 72, rSp: 70, rSa: 50, rEl: 18, rWr: 20 }), V({ crouch: .06, lean: 22, twist: -82, rSp: 92, rSa: 26, rEl: 6, rWr: 0, lSp: 30, lSa: 40 })],
  catchWind: [V({}), V({ crouch: .08, twist: 40, rSp: 64, rSa: 40, rEl: 24, rWr: 16 })],
  catchReady: [V({ crouch: .1, twist: 55, rSp: 66, rSa: 44, rEl: 22, rWr: 18 }), V({ crouch: .13, twist: 62, rSp: 68, rSa: 48, rEl: 20, rWr: 22, lean: 12 })],
  slam: [V({ crouch: .04, lean: -12, rSp: 176, lSp: 168, rEl: 16, lEl: 18, rSa: 8, lSa: 8, rWr: 10 }), V({ crouch: .24, lean: 42, rSp: 26, lSp: 34, rEl: 6, lEl: 8, rSa: 8, lSa: 8, rWr: -10 })],
  slashWind: [V({}), V({ twist: 62, rSp: 80, rSa: 46, rEl: 26, rWr: 12, crouch: .06 })],
  slash: [V({ twist: 62, rSp: 82, rSa: 42, rEl: 22, rWr: 10, crouch: .06 }), V({ twist: -72, rSp: 88, rSa: 18, rEl: 6, rWr: 0, crouch: .04, lean: 14 })],
  lungeWind: [V({}), V({ crouch: .14, lean: 10, twist: 26, rSp: 42, rSa: 10, rEl: 96, rWr: -6 })],
  lunge: [V({ crouch: .12, lean: 18, twist: 10, rSp: 70, rEl: 40 }), V({ crouch: .08, lean: 28, twist: -12, rSp: 90, rSa: 4, rEl: 0, rWr: 0 })],
  cleaveWind: [V({}), V({ crouch: .2, lean: -10, rSp: 176, rSa: 6, rEl: 20, rWr: 12, lSp: 60 })],
  cleave: [V({ crouch: 0, lean: -12, rSp: 178, rSa: 6, rEl: 16, rWr: 10 }), V({ crouch: .22, lean: 42, rSp: 22, rSa: 6, rEl: 6, rWr: -6 })],
  hewWind: [V({}), V({ crouch: .05, lean: -12, rSp: 178, lSp: 168, rEl: 28, lEl: 30, rSa: 6, lSa: 6, rWr: 14 })],
  hew: [V({ crouch: .05, lean: -12, rSp: 178, lSp: 168, rEl: 26, lEl: 28, rSa: 6, lSa: 6, rWr: 14 }), V({ crouch: .22, lean: 40, rSp: 18, lSp: 26, rEl: 6, lEl: 8, rSa: 6, lSa: 6, rWr: -8 })],
  spinWind: [V({}), V({ crouch: .1, twist: 80, rSp: 90, rSa: 82, rEl: 8, rWr: 0 })],
  spin: [V({ crouch: .1, twist: 80, rSp: 90, rSa: 82, rEl: 6 }), V({ crouch: .1, twist: 80 - 720, rSp: 90, rSa: 82, rEl: 6 })],
  quakeWind: [V({}), V({ crouch: .05, lean: -12, rSp: 178, lSp: 166, rEl: 26, lEl: 30, rSa: 6, lSa: 6 })],
  quake: [V({ crouch: .05, lean: -12, rSp: 178, lSp: 166, rEl: 24, lEl: 28 }), V({ crouch: .28, lean: 46, rSp: -6, lSp: 6, rEl: 4, lEl: 6, rWr: -30 })],
  rakeWind: [V({}), V({ twist: 52, rSp: 66, rSa: 58, rEl: 56, rWr: 10, crouch: .06, open: 1 })],
  rake: [V({ twist: 52, rSp: 72, rSa: 50, rEl: 40, open: 1 }), V({ twist: 40, rSp: 80, rSa: 46, rEl: 34, open: .6 })], // (rakeSwing below: across and back)
  pierceWind: [V({}), V({ crouch: .1, twist: 30, rSp: 72, rSa: 8, rEl: 110, rWr: -10, open: .8 })],
  pierce: [V({ crouch: .1, twist: 10, rSp: 84, rSa: 4, rEl: 10, rWr: 0, open: .6 }), V({ crouch: .08, lean: 16, twist: -8, rSp: 90, rSa: 2, rEl: 0, rWr: 0, ext: 1, open: 0 })],
  lodeWind: [V({}), V({ lean: -4, rSp: 88, rSa: 4, rEl: 2, rWr: 0, open: 1, crouch: .06 })],
  lode: [V({ lean: -4, rSp: 88, rSa: 4, rEl: 2, open: 1, crouch: .06 }), V({ lean: 16, rSp: 86, rSa: 4, rEl: 0, open: 0, crouch: .1 })],
  linkWind: [V({}), V({ crouch: .08, rSp: 24, lSp: 24, rSa: 82, lSa: 82, rEl: 10, lEl: 10, lean: -4 })],
  link: [V({ crouch: .1, rSp: 30, lSp: 30, rSa: 86, lSa: 86, rEl: 6, lEl: 6, lean: -6 }), V({ crouch: .08, rSp: 24, lSp: 24, rSa: 82, lSa: 82, rEl: 10, lEl: 10 })],
  stagger: [V({ lean: -18, rSp: 40, lSp: 40, rSa: 40, lSa: 40, crouch: .05 }), V({ lean: -6, crouch: .03 })],
  dead: [V({}), V({ crouch: .34, lean: 62, rSp: 40, lSp: 40, rSa: 30, lSa: 30, rEl: 20, lEl: 20, kneel: 1, headPitch: 30 })],
});
export const BRU_POSE_NAMES = Object.freeze(Object.keys(BRU_POSES));
// Reactions and gait (presentation only): `flash` the game's hitFlash at a full flinch, `flinch` [lean, twist, crouch, head] degrees and
// tiles, `stun` s of hitStun that read as a stagger, `scan` degrees of Spindle's idle head scan; the walk's `swing` (degrees of arm swing),
// `bob` (tiles), `lean` (degrees forward at a run).
export const BRU_REACT = Object.freeze({ flash: .18, flinch: Object.freeze([-14, 10, .05, -12]), stun: .3, scan: 9, swing: 22, bob: .018, lean: 7 });
const ease = (x) => x * x * (3 - 2 * x);
const POST = new Float64Array(NK);
// The posture now (into `out`): its move's pose at e.bruK, the rest when it has none, the death's slump over `deathK`.
export function bruPosture(e, t = 0, deathK = 0, out = POST) {
  const name = e?.bruPose && BRU_POSES[e.bruPose] ? e.bruPose : "rest", [A, B] = BRU_POSES[name], k = Math.max(0, Math.min(1, Number(e?.bruK) || 0));
  const fast = name === "slash" || name === "swat" || name === "hew" || name === "cleave" || name === "slam" || name === "quake" || name === "lunge" || name === "pierce" || name === "throw";
  const u = fast ? 1 - (1 - k) * (1 - k) : name === "spin" ? k : ease(k);
  for (let i = 0; i < NK; i++) out[i] = A[i] + (B[i] - A[i]) * u;
  if (name === "rake") { const s = k < .5 ? k * 2 : (1 - k) * 2; out[1] = 52 - 118 * ease(s); } // across, then back
  if (name === "shock") out[1] += Math.sin(t * 40) * 4;
  if (name === "rest") { out[0] += Math.sin(t * 1.6) * 1.2; out[4] += Math.sin(t * 1.6 + 1) * 2; }
  const aim = Math.max(0, Math.min(1, Number(e?.bruAim) || 0)); if (name === "rest" && aim > 0) for (const [k2, v] of Object.entries(AIM)) { const i = POSTURE_KEYS.indexOf(k2); out[i] += (v - out[i]) * aim; }
  // reactions over any pose (BRU_REACT): a flinch on a blow landing (the game's hitFlash), a stagger while its poise is broken or it is
  // hard-stunned, Spindle's head scanning slowly at rest
  const R = BRU_REACT, hit = Math.max(0, Math.min(1, (Number(e?.hitFlash) || 0) / R.flash)), stag = (Number(e?.poiseBreak) || 0) > 0 || (Number(e?.hitStun) || 0) > R.stun ? 1 : 0;
  if (hit > 0) { out[0] += R.flinch[0] * hit; out[1] += R.flinch[1] * hit * (((e?.id?.length || 0) & 1) ? 1 : -1); out[2] += R.flinch[2] * hit; out[3] += R.flinch[3] * hit; }
  if (stag) { const [S0] = BRU_POSES.stagger, w = .5 + .5 * Math.sin(t * 7); for (let i = 0; i < NK; i++) out[i] += (S0[i] - out[i]) * (.55 + .2 * w); }
  if (name === "rest" && e?.kind === "bruiserCone") out[3] += Math.sin(t * .7) * R.scan;
  if (deathK > 0) { const [, D] = BRU_POSES.dead, d = ease(Math.min(1, deathK)); for (let i = 0; i < NK; i++) out[i] += (D[i] - out[i]) * d; }
  return out;
}

// ---------------------------------------------------------------- forward kinematics
const J = new Float64Array(BRU_JOINTS * 3);
const set = (o, i, f, r, u) => { o[i * 3] = f; o[i * 3 + 1] = r; o[i * 3 + 2] = u; };
// A torso-frame point (f, r, u from the pelvis) into the body frame: lean (pitch about r), then twist (yaw about u).
let TL = 0, TW = 0, PX = 0, PZ = 0;
function torso(o, i, f, r, u) { const cl = Math.cos(TL), sl = Math.sin(TL), f1 = f * cl + u * sl, u1 = u * cl - f * sl, cw = Math.cos(TW), sw = Math.sin(TW); set(o, i, PX + f1 * cw - r * sw, f1 * sw + r * cw, PZ + u1); }
// An arm direction in the torso frame: pitch `p` from hanging down toward forward/up, abduction `a` outward on side `side`.
const ARM = new Float64Array(3);
function armDir(p, a, side) { const ca = Math.cos(a); ARM[0] = Math.sin(p) * ca; ARM[1] = side * Math.sin(a); ARM[2] = -Math.cos(p) * ca; return ARM; }
function torsoDir(o, i, from, len, d) { // joint i = joint `from` + len × torso-frame direction d (rotated as the torso is)
  const cl = Math.cos(TL), sl = Math.sin(TL), f1 = d[0] * cl + d[2] * sl, u1 = d[2] * cl - d[0] * sl, cw = Math.cos(TW), sw = Math.sin(TW);
  o[i * 3] = o[from * 3] + len * (f1 * cw - d[1] * sw); o[i * 3 + 1] = o[from * 3 + 1] + len * (f1 * sw + d[1] * cw); o[i * 3 + 2] = o[from * 3 + 2] + len * u1; }
// A two-bone leg from hip H to foot target (tf, tr, tu) in the body frame, its knee bent forward (`pole`).
function leg(o, hi, ki, fi, tf, tr, tu) {
  const B = BRU_BODY, hf = o[hi * 3], hr = o[hi * 3 + 1], hu = o[hi * 3 + 2]; let df = tf - hf, dr = tr - hr, du = tu - hu; let d = Math.hypot(df, dr, du); const max = (B.thigh + B.shin) * .999;
  if (d > max) { const k = max / d; df *= k; dr *= k; du *= k; d = max; } if (d < 1e-6) { du = -1e-3; d = 1e-3; }
  set(o, fi, hf + df, hr + dr, hu + du);
  const a = (B.thigh * B.thigh - B.shin * B.shin + d * d) / (2 * d), h = Math.sqrt(Math.max(0, B.thigh * B.thigh - a * a)), ux = df / d, uy = dr / d, uz = du / d;
  // the knee bends toward +f (forward), kept perpendicular to the leg
  let px = 1 - ux * ux, py = -ux * uy, pz = -ux * uz; const pm = Math.hypot(px, py, pz) || 1; px /= pm; py /= pm; pz /= pm;
  set(o, ki, hf + ux * a + px * h, hr + uy * a + py * h, hu + uz * a + pz * h);
}
// The joints of robot `e` (or of a look and a weapon: `kind` its kind) now, in its body frame (tiles at scale 1 × BRU_BODY.size),
// into `out`. `walk` 0 .. 1 how much it is walking (its gait), `t` the clock (s), `deathK` its slump.
export function bruiserJoints(e, t = 0, walk = 0, deathK = 0, out = J, post = null) {
  const B = BRU_BODY, R = BRUISERS[e?.kind] || BRUISERS.bruiserScreen, P = post || bruPosture(e, t, deathK), air = Math.max(0, Number(e?.bruAir) || 0);
  const wk = Math.max(0, Math.min(1, walk)), ph0 = (Number(e?.bruWalk) || 0) * B.gait, free = !e?.bruPose || e.bruPose === "aim"; // its gait: a lean, a bob, arms swinging when they are free
  if (wk > 0 && post === null) { P[0] += BRU_REACT.lean * wk; if (free) { P[4] += Math.sin(ph0) * BRU_REACT.swing * wk; if (!(Number(e?.bruAim) > .5)) P[8] -= Math.sin(ph0) * BRU_REACT.swing * wk; } }
  TL = P[0] * DEG; TW = P[1] * DEG; PX = 0; PZ = B.hip - P[2] + air - (wk > 0 ? Math.abs(Math.sin(ph0)) * BRU_REACT.bob * wk : 0);
  set(out, 0, 0, 0, PZ);
  torso(out, 1, 0, 0, B.chest); torso(out, 2, 0, 0, B.neck);
  { const hp = (P[3] + Math.min(0, P[0] * .5)) * DEG, up = B.neckUp[R.look] ?? B.headUp, ch = Math.cos(hp), sh = Math.sin(hp); // the head on its neck, pitched
    ARM[0] = sh; ARM[1] = 0; ARM[2] = ch; torsoDir(out, 3, 2, up, ARM);
    if (R.look === "cone") { const a = hp - B.spindle.tilt * DEG; ARM[0] = Math.sin(a); ARM[2] = Math.cos(a); } // the crown, back along the spindle's lean
    torsoDir(out, 18, 3, B.head[R.look] ?? .16, ARM); }
  torso(out, 4, 0, -B.shoulderW, B.shoulderZ); torso(out, 7, 0, B.shoulderW, B.shoulderZ);
  // arms: right (the melee weapon) and left (the gun)
  torsoDir(out, 8, 7, B.upper, armDir(P[4] * DEG, P[5] * DEG, 1)); torsoDir(out, 9, 8, B.fore, armDir((P[4] + P[6]) * DEG, P[5] * DEG, 1));
  torsoDir(out, 5, 4, B.upper, armDir(P[8] * DEG, P[9] * DEG, -1)); torsoDir(out, 6, 5, B.fore, armDir((P[8] + P[10]) * DEG, P[9] * DEG, -1));
  const wl = R.weapon === "claw" ? B.weapon.claw + P[14] * BRUISER_PISTON : B.weapon[R.weapon] ?? .6;
  torsoDir(out, 16, 9, wl, armDir((P[4] + P[6] + P[7]) * DEG, P[5] * DEG, 1));
  torsoDir(out, 17, 6, B.gun[R.gun] ?? .3, armDir((P[8] + P[10] + P[11]) * DEG, P[9] * DEG, -1));
  // legs: hips on the pelvis (not twisted), feet planted (a gait while it walks; the left knee down when it kneels), or dangling aloft
  set(out, 10, 0, -B.hipW, PZ - .04); set(out, 13, 0, B.hipW, PZ - .04);
  const ph = (Number(e?.bruWalk) || 0) * B.gait, w = Math.max(0, Math.min(1, walk)), st = B.stance + P[12], kn = P[13];
  for (const [side, hi, ki, fi, off] of LEGS) {
    const swing = Math.sin(ph + off) * B.stride * w, lift = Math.max(0, Math.cos(ph + off)) * B.lift * w, back = side < 0 ? -kn * .28 : kn * .06;
    if (air > .05) leg(out, hi, ki, fi, .06, side * (B.hipW + st * .6), PZ - (B.thigh + B.shin) * .92);
    else leg(out, hi, ki, fi, swing + back, side * (B.hipW + st), lift); }
  if (B.size !== 1) for (let i = 0; i < out.length; i++) out[i] *= B.size;
  return out;
}
const LEGS = Object.freeze([[-1, 10, 11, 12, 0], [1, 13, 14, 15, Math.PI]]);
export const BRUISER_PISTON = .95; // tiles the claw shoots out on its piston at full extension
// The sentry's few joints: base, the turned head and the muzzle (for both views' turret).
export function turretJoints(e, out = TJ) { const T = .18, pitch = 0; set(out, 0, 0, 0, 0); set(out, 1, 0, 0, T); set(out, 2, .22 * Math.cos(pitch), 0, T + .03); return out; }
const TJ = new Float64Array(9);
export const isTurret = isBruiserTurret;
// Spindle's head in its own frame (f, r, u from the head joint; the torso's axes): [0] the chin, [1] the crown, then the sensor band's two
// rings of `facets` corners each (lower ring first), around the spindle's waist. Its long axis leans back `tilt` from upright, so the
// chin juts forward and down and the crown sits back and up; the neck (below the head joint) meets it under its middle. Pure, made once.
export const SPINDLE_POINTS = (() => {
  const S = BRU_BODY.spindle, n = S.facets, t = S.tilt * DEG, ax = [-Math.sin(t), 0, Math.cos(t)], side = [0, 1, 0], fwd = [Math.cos(t), 0, Math.sin(t)]; // (fwd ⟂ ax, in the f-u plane, pointing forward)
  const out = new Float64Array((2 + 2 * n) * 3), put = (i, a, f, r) => { out[i * 3] = ax[0] * a + fwd[0] * f + side[0] * r; out[i * 3 + 1] = ax[1] * a + fwd[1] * f + side[1] * r; out[i * 3 + 2] = ax[2] * a + fwd[2] * f + side[2] * r; };
  put(0, -S.half, .02, 0); put(1, S.half, -.01, 0); // the chin a little forward of the axis, the crown a little behind: a faint hook, not a face
  for (let ring = 0; ring < 2; ring++) for (let k = 0; k < n; k++) { const th = (k + .5) / n * Math.PI * 2; put(2 + ring * n + k, (ring ? 1 : -1) * S.band, Math.cos(th) * S.girth * S.flat, Math.sin(th) * S.girth); }
  return out;
})();
