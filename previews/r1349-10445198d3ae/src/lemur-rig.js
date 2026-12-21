// The lemurs' shared pose rig (Tim, 2026-12-16): one body plan and the posture of every move, as pure functions both views read
// (lemur-render.ts draws the Standard View from these joints; close-view-beast-lemur.ts lays its bones on them), so the views agree and
// nothing comes apart: every limb, the head, the ears and the tail hang from the joint before them at a fixed length, in every heading
// and every pose. Borrowed limbs (lemurs.ts LEMUR.transfer) hang from their own second shoulders and hips on the wearer; a pair in the
// air is laid on its owner's frame along its flight; a pair lent away is hidden on its owner (the wearer draws it).
//
// Frame: the lemur's body frame, `f` forward (its heading), `r` its right, `u` up; tiles at scale 1 (× the game's scale). Joints (LEM_J):
// 0 pelvis, 1 chest, 2 neck, 3 head (centre), 4 snout tip, 5 / 6 left / right ear tip, 7-9 left shoulder, elbow, hand, 10-12 right
// shoulder, elbow, hand, 13-16 left hip, knee, heel, toe, 17-20 right hip, knee, heel, toe, 21-28 the tail (base to tip), 29-34 the
// borrowed arms (left shoulder, elbow, hand, right ...), 35-40 the borrowed legs (left hip, knee, foot, right ...), 41 the held thing
// (a berry, a snowball, leaves, a mouthful). A posture is a short vector (LEM_KEYS), each move's two ends in LEM_POSES, blended by
// e.lemurK; arms and legs reach their targets by two-bone IK (planted paws on the ground, feet on the ground or tucked in the air).
// Reads only the pose contract (lemur-moves.ts); nothing here changes the game. No allocation per call: module scratch.

const DEG = Math.PI / 180, TAU = Math.PI * 2;
export const LEM_BODY = Object.freeze({
  hip: .26, hipW: .085, spine: .3, neck: .09, head: .08, snout: .12, earUp: .085, earOut: .09, earBack: .03,
  shoulderW: .085, upper: .15, fore: .15, thigh: .16, shin: .16, foot: .1, // limbs: upper arm, forearm; thigh, shin (hip → heel), foot (heel → toe)
  tail: Object.freeze({ seg: .105, n: 7 }), // seven links of the tail
  extraArm: Object.freeze({ down: .09, w: .07 }), extraLeg: Object.freeze({ back: .12, w: .1 }), // borrowed: their shoulders `down` the spine from the chest, hips `back` behind the pelvis
  gait: 5.4, stride: .1, lift: .08, hopAir: .1, // the bounding gait: phase per tile, stride, paw lift, the hop's height
  held: .05, // the held thing's lead past the hands
});
export const LEM_J = Object.freeze({ pelvis: 0, chest: 1, neck: 2, head: 3, snout: 4, earL: 5, earR: 6, shL: 7, elL: 8, haL: 9, shR: 10, elR: 11, haR: 12,
  hipL: 13, knL: 14, heelL: 15, toeL: 16, hipR: 17, knR: 18, heelR: 19, toeR: 20, tail0: 21, tailTip: 28,
  shL2: 29, elL2: 30, haL2: 31, shR2: 32, elR2: 33, haR2: 34, hipL2: 35, knL2: 36, ftL2: 37, hipR2: 38, knR2: 39, ftR2: 40, held: 41 });
export const LEM_JOINTS = 42;
const B = LEM_BODY, TL = B.tail.seg;
// The fixed links (parent, child, length or null when it changes): the attachment tests walk these. Borrowed and own limbs alike.
export const LEM_LINKS = Object.freeze([[0, 1, B.spine], [1, 2, B.neck], [2, 3, B.head], [3, 4, B.snout], [3, 5, null], [3, 6, null],
  [1, 7, null], [7, 8, B.upper], [8, 9, B.fore], [1, 10, null], [10, 11, B.upper], [11, 12, B.fore],
  [0, 13, null], [13, 14, B.thigh], [14, 15, B.shin], [15, 16, B.foot], [0, 17, null], [17, 18, B.thigh], [18, 19, B.shin], [19, 20, B.foot],
  [0, 21, null], [21, 22, TL], [22, 23, TL], [23, 24, TL], [24, 25, TL], [25, 26, TL], [26, 27, TL], [27, 28, TL],
  [1, 29, null], [29, 30, B.upper], [30, 31, B.fore], [1, 32, null], [32, 33, B.upper], [33, 34, B.fore],
  [0, 35, null], [35, 36, B.thigh], [36, 37, B.shin], [0, 38, null], [38, 39, B.thigh], [39, 40, B.shin]]);
// The limb groups (for visibility and the tests): own arms, own legs, borrowed arms, borrowed legs.
export const LEM_GROUPS = Object.freeze({ arms: Object.freeze([7, 8, 9, 10, 11, 12]), legs: Object.freeze([13, 14, 15, 16, 17, 18, 19, 20]), arms2: Object.freeze([29, 30, 31, 32, 33, 34]), legs2: Object.freeze([35, 36, 37, 38, 39, 40]) });

// posture: up (0 on all fours .. 1 upright), crouch (tiles the hips drop), lean (deg more spine pitch), twist (deg the chest turns to its
// right), headPitch (deg, + up), headYaw (deg, + its right), jaw (0 .. 1), rSp rSa rEl / lSp lSa lEl (arm: pitch from hanging, + forward
// and up; abduction outward; elbow bend), plant (0 .. 1 the forepaws on the ground), tailUp (0 .. 1: trailing low .. raised high),
// tailCurl (0 .. 1: a question mark), sit (0 .. 1: on its haunches, heels forward), tuck (0 .. 1: hind legs drawn up), roll (deg: on its
// side .. on its back), stance (tiles wider)
export const LEM_KEYS = Object.freeze(["up", "crouch", "lean", "twist", "headPitch", "headYaw", "jaw", "rSp", "rSa", "rEl", "lSp", "lSa", "lEl", "plant", "tailUp", "tailCurl", "sit", "tuck", "roll", "stance"]);
const NK = LEM_KEYS.length, KI = Object.freeze(Object.fromEntries(LEM_KEYS.map((k, i) => [k, i])));
const REST = { up: .12, crouch: 0, lean: 0, twist: 0, headPitch: 6, headYaw: 0, jaw: 0, rSp: 10, rSa: 8, rEl: 20, lSp: 10, lSa: 8, lEl: 20, plant: 1, tailUp: .75, tailCurl: .55, sit: 0, tuck: 0, roll: 0, stance: 0 };
const V = (o) => Float64Array.from(LEM_KEYS, (k) => o[k] ?? REST[k]);
const SIT = { up: .92, plant: 0, sit: 1, crouch: .1, rSp: 25, lSp: 25, rEl: 70, lEl: 70, rSa: 10, lSa: 10, tailUp: .25, tailCurl: .2, headPitch: 4 };
const UP = { up: .85, plant: 0, sit: .35, crouch: .02, tailUp: .55, tailCurl: .3 };
// Each pose: [start, end] (e.lemurK runs from one to the other).
export const LEM_POSES = Object.freeze({
  rest: [V({}), V({})],
  sit: [V(SIT), V({ ...SIT, headYaw: 14 })],
  groom: [V({ ...SIT, twist: 30, rSp: 70, rSa: 40, rEl: 60, headYaw: 30, headPitch: -12 }), V({ ...SIT, twist: 34, rSp: 82, rSa: 46, rEl: 40, headYaw: 36, headPitch: -18 })],
  sunbathe: [V({ ...SIT, up: .75, rSp: 60, lSp: 60, rSa: 70, lSa: 70, rEl: 10, lEl: 10, headPitch: 28, tailUp: .1 }), V({ ...SIT, up: .7, rSp: 70, lSp: 70, rSa: 80, lSa: 80, rEl: 5, lEl: 5, headPitch: 34, tailUp: .1 })],
  chatter: [V({ ...SIT, jaw: 0, headPitch: 14 }), V({ ...SIT, jaw: 1, headPitch: 22 })],
  hug: [V({ ...SIT, rSp: 50, lSp: 50, rSa: -20, lSa: -20, rEl: 110, lEl: 110, tailCurl: 1, tailUp: .5 }), V({ ...SIT, rSp: 55, lSp: 55, rSa: -24, lSa: -24, rEl: 115, lEl: 115, tailCurl: 1, tailUp: .55 })],
  slapWind: [V({ ...UP }), V({ ...UP, crouch: .05, twist: -30, rSp: 150, lSp: 140, rSa: 40, lSa: 40, rEl: 40, lEl: 40, lean: -8, headPitch: 10 })],
  slap: [V({ ...UP, twist: -30, rSp: 150, lSp: 140, rSa: 40, lSa: 40, rEl: 40, lEl: 40 }), V({ ...UP, twist: 34, rSp: 70, lSp: 64, rSa: 6, lSa: 24, rEl: 6, lEl: 12, lean: 18 })],
  pounceWind: [V({}), V({ crouch: .13, lean: -8, tailUp: 1, tailCurl: .9, headPitch: 0, tuck: .5 })],
  pounce: [V({ crouch: 0, plant: 0, up: .05, lean: -6, rSp: 120, lSp: 120, rEl: 10, lEl: 10, tailUp: .5, tailCurl: 0, tuck: 0 }), V({ plant: 0, up: .2, lean: 10, rSp: 95, lSp: 95, rEl: 30, lEl: 30, tailUp: .7, tuck: .4 })],
  land: [V({ crouch: .12, plant: 1, tailUp: .9 }), V({})],
  throwWind: [V({ ...UP }), V({ ...UP, twist: -34, rSp: 160, rSa: 20, rEl: 110, lSp: 70, lEl: 20, lean: -10 })],
  throw: [V({ ...UP, twist: -34, rSp: 160, rSa: 20, rEl: 110, lSp: 70, lEl: 20, lean: -10 }), V({ ...UP, twist: 28, rSp: 80, rSa: 10, rEl: 8, lSp: 130, lEl: 10, lean: 16 })],
  volleyWind: [V({ ...UP }), V({ ...UP, rSp: 165, lSp: 165, rEl: 100, lEl: 100, rSa: 25, lSa: 25, lean: -12 })],
  volley: [V({ ...UP, rSp: 165, lSp: 165, rEl: 100, lEl: 100, rSa: 25, lSa: 25, lean: -12 }), V({ ...UP, rSp: 85, lSp: 85, rEl: 6, lEl: 6, rSa: 20, lSa: 20, lean: 16 })],
  pick: [V({ ...UP, up: .98, rSp: 170, lSp: 150, rEl: 20, lEl: 30, headPitch: 50, sit: 0 }), V({ ...UP, up: .98, rSp: 150, lSp: 172, rEl: 35, lEl: 15, headPitch: 46, sit: 0 })],
  gulp: [V({ crouch: .08, lean: 12, headPitch: -40, jaw: .3 }), V({ crouch: .1, lean: 14, headPitch: -46, jaw: 1 })],
  sprayWind: [V({ ...UP, headPitch: 22, jaw: 0, rSp: 40, lSp: 40 }), V({ ...UP, headPitch: 30, jaw: 0, lean: -12, rSp: 30, lSp: 30 })],
  spray: [V({ ...UP, headPitch: 0, jaw: 1, lean: 14 }), V({ ...UP, headPitch: -4, jaw: .8, lean: 16 })],
  leafWind: [V({ ...UP }), V({ ...UP, rSp: 175, lSp: 175, rSa: 30, lSa: 30, rEl: 40, lEl: 40, headPitch: 30 })],
  leaf: [V({ ...UP, rSp: 175, lSp: 175, rSa: 30, lSa: 30, rEl: 40, lEl: 40 }), V({ ...UP, rSp: 75, lSp: 75, rSa: 55, lSa: 55, rEl: 4, lEl: 4, lean: 14 })],
  snowPack: [V({ crouch: .08, up: .45, plant: 0, rSp: 40, lSp: 40, rSa: -16, lSa: -16, rEl: 40, lEl: 40, headPitch: -20 }), V({ crouch: .1, up: .5, plant: 0, rSp: 52, lSp: 52, rSa: -22, lSa: -22, rEl: 58, lEl: 58, headPitch: -24 })],
  boulderPush: [V({ crouch: .08, up: .3, plant: 0, rSp: 80, lSp: 80, rSa: 0, lSa: 0, rEl: 20, lEl: 20, lean: 18, tailUp: .9 }), V({ crouch: .12, up: .25, plant: 0, rSp: 92, lSp: 92, rEl: 0, lEl: 0, lean: 28, tailUp: 1 })],
  detach: [V({ ...SIT, rSp: 40, lSp: 70, lSa: -10, lEl: 120, headYaw: -24, headPitch: -16 }), V({ ...SIT, rSp: 50, lSp: 80, lSa: -18, lEl: 130, headYaw: -30, headPitch: -20, twist: -18 })],
  toss: [V({ ...UP, rSp: 40, lSp: 40, rEl: 80, lEl: 80, crouch: .06 }), V({ ...UP, rSp: 165, lSp: 165, rEl: 10, lEl: 10, rSa: 20, lSa: 20, headPitch: 30 })],
  shrug: [V({ ...SIT, crouch: .1, headPitch: -6 }), V({ ...SIT, crouch: 0, up: 1, headPitch: 34, tailUp: .9 })],
  catch: [V({ ...UP, rSp: 160, lSp: 160, rSa: 30, lSa: 30, rEl: 30, lEl: 30, headPitch: 40 }), V({ ...UP, rSp: 168, lSp: 168, rSa: 36, lSa: 36, rEl: 20, lEl: 20, headPitch: 46, crouch: .04 })],
  attach: [V({ ...SIT, rSp: 30, lSp: 30, rEl: 120, lEl: 120, twist: -16 }), V({ ...SIT, rSp: 34, lSp: 34, rEl: 124, lEl: 124, twist: 16 })],
  flop: [V({ up: 0, crouch: .22, lean: -6, plant: 1, rSp: 90, lSp: 90, tailUp: .1, tailCurl: .1, headPitch: 18, tuck: 0 }), V({ up: 0, crouch: .22, lean: -6, plant: 1, rSp: 90, lSp: 90, tailUp: .3, tailCurl: .2, headPitch: 24 })],
  climb: [V({ up: 1, plant: 0, lean: 6, rSp: 165, lSp: 120, rSa: 26, lSa: 26, rEl: 30, lEl: 60, tuck: .6, tailUp: 0, tailCurl: .1, headPitch: 50 }), V({ up: 1, plant: 0, lean: 6, rSp: 120, lSp: 165, rSa: 26, lSa: 26, rEl: 60, lEl: 30, tuck: .4, tailUp: 0, tailCurl: .1, headPitch: 50 })],
  fall: [V({ up: .3, plant: 0, rSp: 150, lSp: 150, rSa: 60, lSa: 60, rEl: 10, lEl: 10, tuck: .2, tailUp: 1, headPitch: -10 }), V({ up: .1, plant: 0, rSp: 110, lSp: 110, rSa: 50, lSa: 50, tuck: .5, tailUp: .8, headPitch: -20 })],
  // the Puppet Burst: it rears up, puffs out, arms and legs splayed, tail fluffed straight up (the renderer adds the swell and wobble)
  burstWind: [V({ ...UP, rSa: 30, lSa: 30, rSp: 60, lSp: 60 }), V({ ...UP, up: .95, crouch: -.02, rSp: 95, lSp: 95, rSa: 75, lSa: 75, rEl: 5, lEl: 5, tailUp: 1, tailCurl: 0, headPitch: 20, jaw: .6, stance: .06 })],
  pileWind: [V({}), V({ crouch: .14, lean: -10, tailUp: 1, tailCurl: 1, tuck: .5, headPitch: 6 })],
  stagger: [V({ up: .3, lean: -16, rSp: 60, lSp: 60, rSa: 50, lSa: 50, plant: .3, headPitch: 20 }), V({ lean: -4 })],
  dead: [V({}), V({ up: .1, crouch: .2, roll: 165, plant: 0, rSp: 150, lSp: 150, rSa: 40, lSa: 40, rEl: 30, lEl: 30, tuck: .7, tailUp: 0, tailCurl: 0, headPitch: -20, jaw: .4 })],
});
export const LEM_POSE_NAMES = Object.freeze(Object.keys(LEM_POSES));
const FAST = new Set(["slap", "throw", "volley", "pounce", "leaf", "spray", "boulderPush", "toss"]);
// Presentation only: `flinch` [lean, twist, headPitch] on a blow (the game's hitFlash at `flash`), `swing` deg of free-arm swing on the
// gait, `bob` the hop's extra lift, `chatter` the jaw's rate, `idle` the tail's sway.
export const LEM_REACT = Object.freeze({ flash: .18, flinch: Object.freeze([-18, 14, 18]), swing: 16, chatter: 14, idle: 1.1, stun: .3 });
const ease = (x) => x * x * (3 - 2 * x);
const POST = new Float64Array(NK);
// The posture now (into `out`): its pose at e.lemurK, the rest when it has none, reactions over it, the death's roll over `deathK`.
export function lemurPosture(e, t = 0, deathK = 0, out = POST) {
  const name = e?.lemurPose && LEM_POSES[e.lemurPose] ? e.lemurPose : "rest", A = LEM_POSES[name][0], Bv = LEM_POSES[name][1], k = Math.max(0, Math.min(1, Number(e?.lemurK) || 0));
  const u = FAST.has(name) ? 1 - (1 - k) * (1 - k) : ease(k);
  for (let i = 0; i < NK; i++) out[i] = A[i] + (Bv[i] - A[i]) * u;
  if (name === "chatter") out[KI.jaw] = .5 + .5 * Math.sin(t * LEM_REACT.chatter);
  if (name === "detach" || name === "attach") out[KI.twist] += Math.sin(t * 22) * 8; // the wiggle
  if (name === "rest" || name === "sit" || name === "groom" || name === "sunbathe" || name === "chatter" || name === "hug") out[KI.headYaw] += Math.sin(t * .9 + (e?.lemurIndex || 0)) * 10;
  const R = LEM_REACT, hit = Math.max(0, Math.min(1, (Number(e?.hitFlash) || 0) / R.flash)), stag = (Number(e?.hitStun) || 0) > R.stun ? 1 : 0;
  if (hit > 0) { out[KI.lean] += R.flinch[0] * hit; out[KI.twist] += R.flinch[1] * hit * ((e?.lemurIndex || 0) & 1 ? 1 : -1); out[KI.headPitch] += R.flinch[2] * hit; }
  if (stag) { const S0 = LEM_POSES.stagger[0]; for (let i = 0; i < NK; i++) out[i] += (S0[i] - out[i]) * .6; }
  // the donor without its legs sits up on its haunches (Tim, round 2: no flop); without its arms it stands up and hops
  if (e?.lemurLegs === 0 && name !== "dead" && !e?.lemurClimb) { out[KI.up] = Math.max(out[KI.up], .85); out[KI.sit] = Math.max(out[KI.sit], .7); out[KI.plant] = 0; out[KI.tuck] = 0; }
  if (e?.lemurArms === 0 && name !== "dead") { out[KI.up] = Math.max(out[KI.up], .8); out[KI.plant] = 0; }
  if (deathK > 0) { const D = LEM_POSES.dead[1], d = ease(Math.min(1, deathK)); for (let i = 0; i < NK; i++) out[i] += (D[i] - out[i]) * d; }
  return out;
}

// ---------------------------------------------------------------- forward kinematics (module scratch)
const J = new Float64Array(LEM_JOINTS * 3);
const set = (o, i, f, r, u) => { o[i * 3] = f; o[i * 3 + 1] = r; o[i * 3 + 2] = u; };
const V3 = new Float64Array(3);
// A two-bone chain from joint `a` to a target (tf, tr, tu): joint `m` the middle (bent toward pole p), joint `c` the end. Lengths l1, l2.
function ik(o, a, m, c, tf, tr, tu, l1, l2, pf, pr, pu) {
  const af = o[a * 3], ar = o[a * 3 + 1], au = o[a * 3 + 2]; let df = tf - af, dr = tr - ar, du = tu - au, d = Math.hypot(df, dr, du); const max = (l1 + l2) * .999, min = Math.abs(l1 - l2) + 1e-3;
  if (d > max) { const k = max / d; df *= k; dr *= k; du *= k; d = max; } if (d < min) { if (d < 1e-6) { du = -min; d = min; } else { const k = min / d; df *= k; dr *= k; du *= k; d = min; } }
  set(o, c, af + df, ar + dr, au + du);
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)), ux = df / d, uy = dr / d, uz = du / d;
  let px = pf - (pf * ux + pr * uy + pu * uz) * ux, py = pr - (pf * ux + pr * uy + pu * uz) * uy, pz = pu - (pf * ux + pr * uy + pu * uz) * uz; let pm = Math.hypot(px, py, pz);
  if (pm < 1e-6) { px = -uz; py = 0; pz = ux; pm = Math.hypot(px, py, pz) || 1; } px /= pm; py /= pm; pz /= pm;
  set(o, m, af + ux * x + px * h, ar + uy * x + py * h, au + uz * x + pz * h);
}
// The body's own turn: about `u` by `tw` (the chest's twist) applied to a direction.
let CP = 0, SP = 1, CT = 1, ST = 0, CR = 1, SR = 0, PZ = 0;
// A point at (f, r, u) relative to the pelvis in the rolled body (roll about f), into the body frame.
function rolled(o, i, f, r, u) { set(o, i, f, r * CR - u * SR, PZ + r * SR + u * CR); }
// The free arm's direction (torso frame: pitch from hanging toward forward/up, abduction outward on side `side`), rotated by the spine.
function armDir(p, a, side) { const ca = Math.cos(a); V3[0] = Math.sin(p) * ca; V3[1] = side * Math.sin(a); V3[2] = -Math.cos(p) * ca; return V3; }
// A torso-frame direction (forward along the spine's pitch `sp` (as if upright when up = 1), then the twist) into the body frame (unrolled).
function torsoDir(d, sp) { const cs = Math.cos(sp), ss = Math.sin(sp), f = d[0] * cs - d[2] * ss, u = d[0] * ss + d[2] * cs, r = d[1]; V3[0] = f * CT - r * ST; V3[1] = f * ST + r * CT; V3[2] = u; return V3; }
// The joints of lemur `e` now, in its body frame (tiles at scale 1), into `out`. `walk` 0 .. 1 how much it moves (its bound), `t` the
// clock (s), `deathK` the roll onto its back. `fly`: where its own limbs are (lemurLimbFly), already in its body frame (lemurFlyLocal).
// The frame's state the helpers below read (module scratch, set at the top of lemurJoints): no closures, no arrays made per call.
let O = J, SPN = 0, UPK = 0, PLANT = 0, PH = 0, WK = 0, AIR = 0, HOP = 0, SITK = 0, TUCK = 0, STANCE = 0;
const U3 = new Float64Array(3), T3 = new Float64Array(3), H3 = new Float64Array(3), N3 = new Float64Array(3), TMP = new Float64Array(9);
// The Puppet Burst (lemur-moves.ts tickPieces): each piece's joints carried by its displacement in the body frame (lf, lr, lu: tiles over the
// scale) and turned end over end by its spin about its own middle; the joints within a piece keep their lengths.
export const LEM_PIECES = Object.freeze([Object.freeze([3, 4, 5, 6]), Object.freeze([0, 1, 2, 41]), Object.freeze([7, 8, 9, 29, 30, 31]), Object.freeze([10, 11, 12, 32, 33, 34]), Object.freeze([13, 14, 15, 16, 35, 36, 37]), Object.freeze([17, 18, 19, 20, 38, 39, 40]), Object.freeze([21, 22, 23, 24, 25, 26, 27, 28])]);
// The views' scale over the body's (the Close View draws its lemur closeViewScale larger): the pieces' flight is in world tiles, so it is
// laid at 1 / that, and each piece lands where it strikes. Set by a view around its lemurJoints call (module scratch).
let PIECE_K = 1;
export function lemurPieceScale(k = 1) { PIECE_K = Number.isFinite(k) && k > 0 ? k : 1; }
function layPieces(out, P) {
  for (let g = 0; g < LEM_PIECES.length && g < P.length; g++) { const q = P[g]; if (!q || !q.on) continue; const J2 = LEM_PIECES[g]; let cf = 0, cu = 0; for (const j of J2) { cf += out[j * 3]; cu += out[j * 3 + 2]; } cf /= J2.length; cu /= J2.length;
    const c = Math.cos(q.spin || 0), sn = Math.sin(q.spin || 0);
    for (const j of J2) { const f = out[j * 3] - cf, u = out[j * 3 + 2] - cu; out[j * 3] = cf + f * c - u * sn + (q.lf || 0) * PIECE_K; out[j * 3 + 1] += (q.lr || 0) * PIECE_K; out[j * 3 + 2] = cu + f * sn + u * c + (q.lu || 0) * PIECE_K; } }
}
// Joint i of O back into the unrolled frame (relative to the hips' height), into `into`.
function unroll(i, into) { const r = O[i * 3 + 1], u = O[i * 3 + 2] - PZ; into[0] = O[i * 3]; into[1] = r * CR + u * SR; into[2] = -r * SR + u * CR; return into; }
// The hand's target (unrolled frame) from shoulder (sf, sr, su): the free arm's pose, drawn toward a planted paw by PLANT.
function armTarget(side, Sp, Sa, El, sf, sr, su, gaitOff, into) {
  const t1 = torsoDir(armDir(Sp * DEG, Sa * DEG, side), SPN - Math.PI / 2 * UPK), e1f = sf + t1[0] * B.upper, e1r = sr + t1[1] * B.upper, e1u = su + t1[2] * B.upper;
  const t2 = torsoDir(armDir((Sp + El) * DEG, Sa * DEG, side), SPN - Math.PI / 2 * UPK), hf = e1f + t2[0] * B.fore, hr = e1r + t2[1] * B.fore, hu = e1u + t2[2] * B.fore;
  into[0] = hf; into[1] = hr; into[2] = hu; if (PLANT <= 0) return into;
  const sw = Math.sin(PH + gaitOff) * B.stride * WK, lf = Math.max(0, Math.cos(PH + gaitOff)) * B.lift * WK, pf = sf + .05 + sw, pr = side * (B.shoulderW + .02), pu = lf - PZ; // planted: under the shoulder, on the ground
  into[0] = hf + (pf - hf) * PLANT; into[1] = hr + (pr - hr) * PLANT; into[2] = hu + (pu - hu) * PLANT; return into;
}
// An arm: its shoulder `down` the spine from the chest on `side`, the elbow bent back on all fours (down and out when free), by IK.
function limbArm(si, ei, hi, side, Sp, Sa, El, down, gaitOff) {
  const along = B.spine - down, w = side * B.shoulderW; rolled(O, si, along * CP - w * ST, w * CT, along * SP); const S0 = unroll(si, U3), T0 = armTarget(side, Sp, Sa, El, S0[0], S0[1], S0[2], gaitOff, T3);
  set(TMP, 0, S0[0], S0[1], S0[2]); ik(TMP, 0, 1, 2, T0[0], T0[1], T0[2], B.upper, B.fore, -.6 * PLANT - .1, side * .5, -.4 + .3 * PLANT);
  rolled(O, si, TMP[0], TMP[1], TMP[2]); rolled(O, ei, TMP[3], TMP[4], TMP[5]); rolled(O, hi, TMP[6], TMP[7], TMP[8]);
}
// A hind leg: its hip `back` of the pelvis on `side`; the heel on the ground under it (bounding: both together), forward under it
// sitting, drawn up tucked, dangling in the air; the toe (when it has one) ahead of the heel on the ground.
function leg(hi, ki, fi, ti, side, back, gaitOff, extra) {
  rolled(O, hi, -back, side * (B.hipW + (extra ? B.extraLeg.w : 0)), 0); const H = unroll(hi, U3);
  const sw = Math.sin(PH * .5 + gaitOff) * B.stride * 1.2 * WK, lift = HOP > 0 ? 0 : Math.max(0, Math.cos(PH * .5 + gaitOff)) * B.lift * WK;
  let tf = H[0] + sw - .04 + SITK * .2, tr = H[1] + side * STANCE, tu = -PZ + lift;
  if (AIR > .05) { tf = H[0] - .08 + TUCK * .12; tu = H[2] - (B.thigh + B.shin) * (.9 - .45 * TUCK); }
  else if (TUCK > 0) { tf += TUCK * .1; tu += TUCK * .14; }
  set(TMP, 0, H[0], H[1], H[2]); ik(TMP, 0, 1, 2, tf, tr, tu, B.thigh, B.shin, 1, side * .15, .2);
  rolled(O, ki, TMP[3], TMP[4], TMP[5]); rolled(O, fi, TMP[6], TMP[7], TMP[8]);
  if (ti >= 0) { const toeU = AIR > .05 ? TMP[8] - .04 : Math.max(TMP[8] - B.foot * .2, -PZ), dz = toeU - TMP[8], df = Math.sqrt(Math.max(0, B.foot * B.foot - dz * dz)); rolled(O, ti, TMP[6] + df, TMP[7], toeU); }
}
export function lemurJoints(e, t = 0, walk = 0, deathK = 0, out = J, post = null) {
  const P = post || lemurPosture(e, t, deathK), air = Math.max(0, Number(e?.lemurAir) || 0), wk = Math.max(0, Math.min(1, walk)), ph = (Number(e?.lemurWalk) || 0) * B.gait;
  const up = Math.max(0, Math.min(1, P[KI.up])), sit = Math.max(0, Math.min(1, P[KI.sit])), plant = Math.max(0, Math.min(1, P[KI.plant])) * (air > .05 ? 0 : 1);
  const hop = wk > 0 && !(Number(e?.lemurLegs) === 0) ? Math.abs(Math.sin(ph * .5)) * B.hopAir * wk : 0; // a bound: both hind feet push off together
  const sp = (74 * up) * DEG + P[KI.lean] * DEG; // the spine's pitch over the horizontal (all fours .. upright)
  CP = Math.cos(sp); SP = Math.sin(sp); CT = Math.cos(P[KI.twist] * DEG); ST = Math.sin(P[KI.twist] * DEG); const roll = P[KI.roll] * DEG; CR = Math.cos(roll); SR = Math.sin(roll);
  const hipH = B.hip * (1 - .3 * sit) - P[KI.crouch] + air + hop; PZ = hipH;
  O = out; SPN = sp; UPK = up; PLANT = plant; PH = ph; WK = wk; AIR = air; HOP = hop; SITK = sit; TUCK = Math.max(0, Math.min(1, P[KI.tuck])); STANCE = P[KI.stance];
  // the spine (twist turns the chest only): the pelvis, the chest, the neck and the head
  set(out, 0, 0, 0, hipH);
  const cf = B.spine * CP, cu = B.spine * SP; rolled(out, 1, cf, 0, cu);
  // the neck rises from the chest (more upright than the spine on all fours), the head's forward axis level by its pitch
  const np = Math.max(sp, (40 + 20 * up) * DEG); rolled(out, 2, cf + B.neck * Math.cos(np) * CT, B.neck * Math.cos(np) * ST, cu + B.neck * Math.sin(np));
  const hp = P[KI.headPitch] * DEG, hy = P[KI.headYaw] * DEG + P[KI.twist] * DEG, hcf = Math.cos(hp) * Math.cos(hy), hcr = Math.cos(hp) * Math.sin(hy), hcu = Math.sin(hp);
  const N0 = unroll(2, N3); // the neck's unrolled place
  // the head centre up and a little forward of the neck; snout along its forward axis; ears up, out and back
  H3[0] = N0[0] + B.head * (.35 * hcf); H3[1] = N0[1] + B.head * .35 * hcr; H3[2] = N0[2] + B.head * Math.sqrt(1 - .35 * .35 * (hcf * hcf + hcr * hcr)); const H0 = H3;
  { const m = Math.hypot(H0[0] - N0[0], H0[1] - N0[1], H0[2] - N0[2]) || 1, k = B.head / m; H0[0] = N0[0] + (H0[0] - N0[0]) * k; H0[1] = N0[1] + (H0[1] - N0[1]) * k; H0[2] = N0[2] + (H0[2] - N0[2]) * k; }
  rolled(out, 3, H0[0], H0[1], H0[2]);
  rolled(out, 4, H0[0] + B.snout * hcf, H0[1] + B.snout * hcr, H0[2] + B.snout * hcu);
  { const sf = -Math.sin(hy), sr = Math.cos(hy); // the head's right
    for (let s = -1; s <= 1; s += 2) rolled(out, s < 0 ? 5 : 6, H0[0] - B.earBack * hcf + s * B.earOut * sf, H0[1] - B.earBack * hcr + s * B.earOut * sr, H0[2] + B.earUp - B.earBack * hcu * .5); }
  // the arms: shoulders either side of the chest (twisted with it), hands free (pose) or planted (on the ground ahead, by the gait);
  // the borrowed pair from their own shoulders a little down the spine
  limbArm(7, 8, 9, -1, P[KI.lSp], P[KI.lSa], P[KI.lEl], 0, Math.PI); limbArm(10, 11, 12, 1, P[KI.rSp], P[KI.rSa], P[KI.rEl], 0, 0);
  limbArm(29, 30, 31, -1, P[KI.lSp] - 18, P[KI.lSa] + 14, P[KI.lEl] + 10, B.extraArm.down, Math.PI * .5); limbArm(32, 33, 34, 1, P[KI.rSp] - 18, P[KI.rSa] + 14, P[KI.rEl] + 10, B.extraArm.down, Math.PI * 1.5);
  // the legs (and the borrowed pair behind them)
  leg(13, 14, 15, 16, -1, 0, 0, false); leg(17, 18, 19, 20, 1, 0, .25, false);
  leg(35, 36, 37, -1, -1, B.extraLeg.back, Math.PI, true); leg(38, 39, 40, -1, 1, B.extraLeg.back, Math.PI + .25, true);
  // the tail: from behind the pelvis, raised by tailUp, curling over by tailCurl into a question mark, swaying
  { let a = Math.PI - (-12 + 70 * P[KI.tailUp]) * DEG, y = 0; const curl = P[KI.tailCurl] * 22 * DEG, sway = Math.sin(t * LEM_REACT.idle + (e?.lemurIndex || 0)) * .12 + (((e?.lemurIndex || 0) & 1) ? .16 : -.16); // each carries it a little to one side
    let f = -.05 * CP, r = 0, u = -.05 * SP + .02; rolled(out, 21, f, r, u);
    for (let i = 1; i <= B.tail.n; i++) { a -= curl * (i / B.tail.n) * 1.6; y += sway * (i / B.tail.n); const cy = Math.cos(y);
      f += TL * Math.cos(a) * cy; r += TL * Math.sin(y); u += TL * Math.sin(a) * cy; rolled(out, 21 + i, f, r, u); } }
  // its tail off (the Tail Spear): the stump kept where the tail's root was (lemurStump); the tail laid as a straight spear where it is
  // (lemurSpearLocal), or, not in sight, drawn in to its root
  STUMP[0] = out[63]; STUMP[1] = out[64]; STUMP[2] = out[65];
  if (e?.lemurTailOff) { const sl = e.lemurSpearLocal; if (sl && sl.on) { const m = Math.hypot(sl.df, sl.dr, sl.du) || 1, half = B.tail.n * TL / 2;
      for (let i = 0; i <= B.tail.n; i++) { const k = i * TL - half; set(out, 21 + i, sl.f + sl.df / m * k, sl.r + sl.dr / m * k, sl.u + sl.du / m * k); } }
    else for (let i = 1; i <= B.tail.n; i++) set(out, 21 + i, out[63], out[64], out[65]); }
  // the held thing: between the hands, a little ahead
  for (let k = 0; k < 3; k++) out[41 * 3 + k] = (out[9 * 3 + k] + out[12 * 3 + k]) / 2; out[41 * 3] += B.held;
  // a pair of its own limbs in the air (tossed, tossed back, hopping home): laid along the flight, spinning (lemurFlyLocal)
  const fl = e?.lemurFlyLocal; if (fl && fl.on) layFlying(out, fl, t);
  if (e?.lemurApart && e.lemurFx?.pieces) layPieces(out, e.lemurFx.pieces);
  O = J; return out;
}

// A pair of limbs in the air at (fl.f, fl.r, fl.u) of its owner's frame: arms (shoulder → elbow → hand) or legs (hip → knee → heel → toe),
// the two side by side, turning end over end (`spin` turns a second) unless hopping (then upright, bobbing).
export const LEM_FLY = Object.freeze({ spin: 2.6, gap: .08 });
function layFlying(out, fl, t) {
  const legs = fl.part === "legs", a = fl.kind === "hop" ? Math.PI / 2 : (Number(fl.k) || 0) * LEM_FLY.spin * TAU + 1, ca = Math.cos(a), sa = Math.sin(a);
  const chain = legs ? [[13, 14, 15, 16, -1], [17, 18, 19, 20, 1]] : [[7, 8, 9, -1, -1], [10, 11, 12, -1, 1]];
  for (const [a0, a1, a2, a3, side] of chain) { const r0 = fl.r + side * LEM_FLY.gap, L1 = legs ? B.thigh : B.upper, L2 = legs ? B.shin : B.fore, half = (L1 + L2) / 2;
    const f0 = fl.f - ca * half, u0 = fl.u - sa * half; set(out, a0, f0, r0, u0); set(out, a1, f0 + ca * L1, r0, u0 + sa * L1); const bend = .5, c2 = Math.cos(a + bend), s2 = Math.sin(a + bend);
    set(out, a2, out[a1 * 3] + c2 * L2, r0, out[a1 * 3 + 2] + s2 * L2);
    if (a3 >= 0) { const c3 = Math.cos(a + bend + 1.2), s3 = Math.sin(a + bend + 1.2); set(out, a3, out[a2 * 3] + c3 * B.foot, r0, out[a2 * 3 + 2] + s3 * B.foot); } }
}
// Which limb groups show on `e` now: [own arms, own legs, borrowed arms, borrowed legs] (1 or 0). Own limbs lent away (and caught by
// the wearer) are not drawn on their owner; in the air they are (laid by layFlying).
const SHOW = new Uint8Array(4);
export function lemurShows(e, out = SHOW) {
  const lent = e?.lemurLent, fly = e?.lemurFlyLocal?.on ? e.lemurFlyLocal.part : null, bor = e?.lemurBorrowed;
  out[0] = lent?.part === "arms" && fly !== "arms" ? 0 : 1; out[1] = lent?.part === "legs" && fly !== "legs" ? 0 : 1;
  out[2] = bor?.part === "arms" && (Number(bor.caught) || 0) > 0 ? 1 : 0; out[3] = bor?.part === "legs" && (Number(bor.caught) || 0) > 0 ? 1 : 0;
  return out;
}
// Where the tail's root was this frame (body frame), for the stump of a lemur whose tail is off.
const STUMP = new Float64Array(3);
export const lemurStump = () => STUMP;
// Its tail as a spear (lemur-moves.ts e.lemurFx.spear, world tiles) into its own frame before the joints: fills e.lemurSpearLocal
// { on, f, r, u, df, dr, du } (the spear's middle and direction), like lemurFlyLocal.
export function lemurSpearLocal(e, h, sc = 1) {
  const q = e?.lemurFx?.spear, L = e && (e.lemurSpearLocal ||= { on: false, f: 0, r: 0, u: 0, df: 1, dr: 0, du: 0 }); if (!L) return null;
  if (!e.lemurTailOff || !q || !q.on) { L.on = false; return L; }
  const s = Math.max(.3, sc), dx = q.x - e.x, dy = q.y - e.y; L.on = true; L.f = (dx * h.x + dy * h.y) / s; L.r = (-dx * h.y + dy * h.x) / s; L.u = ((Number(q.z) || 0) + .1) / s;
  L.df = q.ax * h.x + q.ay * h.y; L.dr = -q.ax * h.y + q.ay * h.x; L.du = Number(q.az) || 0; return L;
}
// The owner's flight record into its own frame (lemur-moves.ts keeps e.lemurLimbFly in world tiles; the views ask for it in the body's
// frame before the joints): fills e.lemurFlyLocal { on, part, kind, k, f, r, u }. `h` its heading {x, y}; `sc` its scale.
export function lemurFlyLocal(e, h, sc = 1) {
  const fl = e?.lemurLimbFly, L = e && (e.lemurFlyLocal ||= { on: false, part: "arms", kind: "toss", k: 0, f: 0, r: 0, u: 0 }); if (!L) return null;
  if (!fl || !fl.on) { L.on = false; return L; }
  const k = Math.max(0, Math.min(1, (Number(fl.t) || 0) / Math.max(.01, Number(fl.total) || .5))), x = fl.fx + (fl.tx - fl.fx) * k, y = fl.fy + (fl.ty - fl.fy) * k;
  const arc = fl.kind === "hop" ? Math.abs(Math.sin(k * Math.PI * 4)) * .25 : Math.sin(k * Math.PI) * (Number(fl.arc) || 1), dx = x - e.x, dy = y - e.y, s = Math.max(.3, sc);
  L.on = true; L.part = fl.part; L.kind = fl.kind; L.k = k; L.f = (dx * h.x + dy * h.y) / s; L.r = (-dx * h.y + dy * h.x) / s; L.u = (arc + .2) / s; return L;
}
