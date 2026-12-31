// Drawing the Watcher's last life, the Swordsman (watcher-sword.ts), in Standard View (Close View shows the same drawing on its
// billboard: close-view-beasts.ts keeps the Watcher off the Listener's rig). An original figure: tall and thin, old, sinew and long
// bone, grey-violet skin, a loincloth of undyed cloth and nothing else, its face a single lidless eye (the Watcher, wearing a body),
// a crude iron cleaver nicked along its edge, its grip wrapped in cloth. Pose from the fight (`sw.pose`, set in place each frame):
// `lift` the blade raised (1 overhead, -1 driven down), `lean` the body's tilt, `crouch` the knees, `swing` the arm thrown through,
// `spin` a full circle, `trail` the blade's arc behind it, `walk` the stride, `dir` its facing. Anticipation (the blade drawn back as
// a move winds up), follow-through (the arm carried past), cloth moving with the body and the wind of the blade. Its marks (world
// space): every telegraph and what it set loose. Flat fills and strokes, nothing cached, nothing allocated but the paths; still
// under reduced motion (no sway, no trails' flicker). No Math.hypot.
import { DANGER } from "./monster-pack.ts";
import { WATCHER_SWORD, streakPoint, streakBurstAt, rubbleAngle } from "./watcher-sword.ts";

const TAU = Math.PI * 2, S = WATCHER_SWORD;
export const SWORD_INK = Object.freeze({ skin: "#9d93ad", skinDark: "#6c6380", sinew: "#4f4762", cloth: "#d9cfb6", clothDark: "#a89a7c", clothEdge: "#7a6d55",
  iron: "#5d5a60", ironEdge: "#a9a4ad", rust: "#7b5a44", wrap: "#c9bb98", eye: "#efe9ff", iris: "#7a52c9", pupil: "#0b0614", trail: "rgba(233,226,255,", ghost: "rgba(198,182,255," });

// The blade, from the hand at (0, 0) along +x, `L` long: a rough cleaver, wider toward its end, three nicks, a cloth-wrapped grip.
function cleaver(ctx, L, u, quiet, ghost = 0) {
  const g = Math.max(.5, u * .02), w0 = u * .07, w1 = u * .12;
  if (!ghost) { ctx.fillStyle = SWORD_INK.wrap; ctx.fillRect(-u * .14, -u * .035, u * .16, u * .07); ctx.strokeStyle = SWORD_INK.clothEdge; ctx.lineWidth = g; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-u * .12 + i * u * .05, -u * .035); ctx.lineTo(-u * .1 + i * u * .05, u * .035); ctx.stroke(); } }
  ctx.beginPath(); ctx.moveTo(u * .02, -w0); ctx.lineTo(L * .55, -w0 * 1.05); ctx.lineTo(L * .9, -w1); ctx.lineTo(L, -w1 * .6); ctx.lineTo(L * .98, w1 * .4);
  ctx.lineTo(L * .8, w0 * .9); ctx.lineTo(L * .74, w0 * .5); ctx.lineTo(L * .68, w0 * .95); ctx.lineTo(L * .45, w0 * .9); ctx.lineTo(L * .4, w0 * .45); ctx.lineTo(L * .35, w0 * .9); ctx.lineTo(u * .02, w0); ctx.closePath(); // the nicks along its edge
  ctx.fillStyle = ghost ? SWORD_INK.ghost + (.55 * ghost).toFixed(3) + ")" : SWORD_INK.iron; ctx.fill();
  ctx.strokeStyle = ghost ? "rgba(94,70,168," + (.9 * ghost).toFixed(3) + ")" : SWORD_INK.ironEdge; ctx.lineWidth = ghost ? Math.max(1, g * 1.6) : g; ctx.stroke();
  if (ghost) { ctx.strokeStyle = "rgba(255,255,255," + (.7 * ghost).toFixed(3) + ")"; ctx.lineWidth = g; ctx.beginPath(); ctx.moveTo(L * .1, -w0 * .4); ctx.lineTo(L * .88, -w1 * .55); ctx.stroke(); ctx.fillStyle = "rgba(94,70,168," + (.8 * ghost).toFixed(3) + ")"; ctx.fillRect(-u * .14, -u * .03, u * .16, u * .06); } // its edge's light, and the grip's wrap
  if (!ghost) { ctx.fillStyle = SWORD_INK.rust; ctx.globalAlpha *= .6; ctx.fillRect(L * .5, -w0 * .6, L * .12, w0 * .5); ctx.fillRect(L * .2, w0 * .1, L * .08, w0 * .5); ctx.globalAlpha /= .6; }
}

// ------------------------------------------------------------------------------------------------ the rig (Tim, 2026-12-31: "his humanoid
// skeleton and frame convincing and realistic"; "not that weird spin move"). A small skeleton posed in three dimensions every frame (no
// state: everything from the pose and the clock), each segment turned about the vertical by its own yaw, so a spin turns the hips first,
// the shoulders after them and the blade last, then projected (x across, height up, depth tilting it down a little for the overhead
// views) and drawn back to front as solid, shaded limbs. Standard View draws it; Close View shows the same drawing on its card.
// Units: RIG lengths in the figure's own units (its height `height`), `u` pixels each.
export const RIG = Object.freeze({ height: 2.5, pelvis: 1.18, chest: 1.96, neck: 2.1, head: 2.29, headR: .16, hipW: .13, shoulderW: .31, chestD: .17, waistD: .1, hipD: .12, thigh: .62, shin: .6, upperArm: .4, foreArm: .37, blade: 1.55, tilt: .16,
  baseYaw: .72, chestLag: .7, armLag: 1.05, stoop: .08, footW: .17, stride: .2, step: .38, kneel: .52, crouchDrop: .26, light: Object.freeze({ x: -.6, z: .8 }) });
// Solid flesh, undyed linen, black iron, shaded (Tim, 2026-12-31: "less spectral"; the after-images alone stay ghostly). Its skin by
// half (Tim, 2026-12-31): the first half deep red (key `red`: the Wardrobe's "Deep red" skin tone, cosmetics.ts SKIN_TONES red
// #9a2f2a, its lit and shaded colours made as skinToneStd makes them); after the change the grey-violet it first had (`violet`).
// `ghost`: an after-image's (drawn translucent).
const LINEN = Object.freeze({ clothLit: "#f3ead4", cloth: "#d9cfb6", clothDark: "#a39a86", clothCool: "#7d7686", clothEdge: "#5a4d3c", rust: "#7b5a44", ropeLit: "#b48d62", ropeDark: "#4e3624", wrap: "#c9bb98" });
export const SWORD_SKINS = Object.freeze({
  // the ramp, darkest to brightest: sinew (the outline on its shadow side), deep (cool), shade, skin, lit (warm), hi; `rim` the light along
  // its shadow edge that keeps it off the dark arena (red in the first half, violet after); hair and beard in three steps
  red: Object.freeze({ sinew: "#2a0a12", deep: "#4a1420", shade: "#72222a", skin: "#9a2f2a", lit: "#c25a3f", hi: "#e6936a", rim: "#ff7a52", hair: "#dcd6ca", hairLit: "#f6f1e6", hairDark: "#8f877c", ...LINEN }),
  violet: Object.freeze({ sinew: "#221c36", deep: "#433a5e", shade: "#665c84", skin: "#9d93ad", lit: "#c2b4c6", hi: "#e6dce2", rim: "#c49cff", hair: "#e2def0", hairLit: "#fbf8ff", hairDark: "#958cad", ...LINEN }),
  ghost: Object.freeze({ sinew: "#4a36a0", deep: "#6a54b8", shade: "#8f7ad6", skin: "#cdbdff", lit: "#e6dcff", hi: "#ffffff", rim: "#f4ecff", hair: "#f4f0ff", hairLit: "#ffffff", hairDark: "#b3a3ee", clothLit: "#f4eeff", cloth: "#e6dcff", clothDark: "#b9a8f0", clothCool: "#9a86e0", clothEdge: "#7d66cc", rust: "#9c86e8", ropeLit: "#d6caff", ropeDark: "#6a54b8", wrap: "#e6dcff" }),
});
// The energy blade (the great blade's light, the off hand's blade, the beams): violet-white.
export const SWORD_ENERGY = Object.freeze({ core: "#fbf7ff", glow: "rgba(186,150,255,", edge: "#8a66ee", hot: "rgba(255,240,252," });
let SK = SWORD_SKINS.violet;
// Close View stands the after-images up as cards of their own (captureSwordGhosts); while it does (seen within `CV_SEEN_MS`), their 2D
// bodies are not drawn on the floor under them (their cones and cuts still are).
const CV_SEEN = new WeakMap(), CV_SEEN_MS = 250;
export function swordCvSeen(e, now) { if (e && typeof e === "object") CV_SEEN.set(e, now); }
// The skin it wears now: red until the change has let its wave go, violet after (watcher-sword.ts `half`).
export const swordSkinOf = (F) => (F?.sw?.half ? SWORD_SKINS.violet : SWORD_SKINS.red); // the skin of the body being drawn
const PT = () => ({ x: 0, y: 0, d: 0, X: 0, Y: 0, Z: 0 }); // a projected point: screen x, y and its depth (nearer the camera, larger); X, Y, Z: the same point in the figure's own space (across, up, toward its front), for Close View's rig
const J = { pel: PT(), hipL: PT(), hipR: PT(), kneeL: PT(), kneeR: PT(), footL: PT(), footR: PT(), chest: PT(), shL: PT(), shR: PT(), neck: PT(), head: PT(), elR: PT(), handR: PT(), elL: PT(), handL: PT(), tip: PT(), cloF: PT(), cloB: PT(), toeL: PT(), toeR: PT(), cloFe: PT(), cloBe: PT(), offTip: PT(), tmp: PT() };
const GREAT = 1.5; // the great energy blade's length over the iron's (its share more)
// The flying knee's key (FLY): its yaw toward profile, the sword arm's and the blade's angles swept back, its lean into the knee, the
// trailing leg's knee and foot behind it (the hips' frame: across, up from the hips, front).
const FLY = Object.freeze({ yaw: 1.3, el: -.35, az: 2.3, bel: -.2, baz: 2.9, lean: .28, knee: Object.freeze([-.13, -.5, -.24]), foot: Object.freeze([-.15, -.6, -.76]) });
const POSE = { fly: 0, hips: 0, chest: 0, arm: 0, el: 0, az: 0, bel: 0, baz: 0, crouch: 0, kneel: 0, lean: 0, stepR: 0, strideL: 0, strideR: 0, two: 0, spin: -1, fours: 0, off: 0, oel: 0, oaz: 0, palm: 0, great: 0, cork: -1, knee: 0, kick: 0, tuck: 0, hit: 0, split: 0 };
const ORDER = new Int8Array(10), DEPTH = new Float32Array(10);
let K = 0, B = 0, U = 1; // the frame's feet on screen and its unit
// A point in a segment's frame (x its right, y up, z its forward) turned by `yaw` and projected.
function put(o, x, y, z, yaw) { const c = Math.cos(yaw), s = Math.sin(yaw), wx = x * c + z * s, wz = -x * s + z * c; o.x = K + wx * U; o.y = B - y * U + wz * U * RIG.tilt; o.d = wz; o.X = wx; o.Y = y; o.Z = wz; return o; }
const ease = (t) => t * t * (3 - 2 * t), lerp = (a, b, k) => a + (b - a) * k;
// The pose's angles from the fight's pose (`sw.pose`) and the clock: where the arm points (`el` up from level, `az` round from its front
// toward its sword side), where the blade points from the hand, the three yaws, the knees and the feet.
let BASE_YAW = null; // Close View's rig poses the figure facing its own front (0); the drawing turns it three-quarters to the viewer
function posed(P, t, quiet, rest) {
  const lift = Math.max(-1, Math.min(1, Number(P.lift) || 0)), swing = Math.max(0, Math.min(1, Number(P.swing) || 0)), twist = Math.max(-1, Math.min(1, Number(P.twist) || 0)), dir = P.dir < 0 ? -1 : 1;
  let el, az, bel, baz;
  if (lift >= 0) { el = lerp(-.75, 1.25, lift); az = lerp(.55, .35, lift); bel = lerp(-.35, 1.05, lift); baz = lerp(.25, 2.65, lift); }
  else { el = lerp(-.75, -1.2, -lift); az = lerp(.55, .12, -lift); bel = lerp(-.35, -1.52, -lift); baz = lerp(.25, 0, -lift); }
  if (twist < 0) { az += -twist * 1.05; baz += -twist * .6; } // wound back: the arm drawn round behind it (anticipation)
  if (swing > 0) { const k = 1 - Math.pow(1 - swing, SNAP.hold); az = lerp(az, -1.05, k); el = lerp(el, -.3, k); bel = lerp(bel, -.12, k); baz = lerp(baz, -1.25, k); } // carried through, across the body (follow-through)
  // a knee in the air (the flying knee, the knee drop): turned toward profile so the drive of the knee reads from above (FLY)
  const fly = Math.max(0, Math.min(1, Number(P.knee) || 0)) * Math.min(1, Math.max(0, Number(P.air) || 0) / .3); POSE.fly = fly;
  const base = BASE_YAW ?? dir * lerp(RIG.baseYaw, FLY.yaw, fly); let hips = base + twist * .18, chest = base + twist * .55, arm = chest; POSE.spin = -1;
  const turn = Number(P.turn); if (turn >= 0 && turn < 1) { // a full turn of the body: hips lead, the shoulders a beat behind, the blade last
    const k = ease(turn), lag = Math.sin(Math.PI * turn); hips = base + dir * TAU * k; chest = hips - dir * RIG.chestLag * lag; arm = chest - dir * RIG.armLag * lag;
    el = -.12; az = 1.4; bel = -.06; baz = .15; POSE.spin = turn; }
  // the corkscrew dive (Tim, 2026-12-31: "his body will move in like a corkscrew motion"): the body laid along its flight (the drawing
  // turns it level) and turning about its own length, two and a half turns, the blade held out to cut as it passes
  const cork = Number(P.cork); POSE.cork = cork >= 0 && cork < 1 ? cork : -1;
  if (POSE.cork >= 0) { const k = ease(POSE.cork); hips = base + dir * TAU * 2.5 * k; chest = hips - dir * .35; arm = chest - dir * .45; el = .05; az = 1.5; bel = 0; baz = .25; }
  // down on all fours: the arms to the floor, the blade laid back along the ground
  const fours = Math.max(0, Math.min(1, Number(P.fours) || 0)); POSE.fours = fours;
  if (fours > 0) { el = lerp(el, -1.42, fours); az = lerp(az, .15, fours); bel = lerp(bel, -.12, fours); baz = lerp(baz, 1.6, fours); }
  // the off hand: its own energy blade raised (and thrown through, `offSwing`), or the open hand thrust out (`palm`)
  const off = Math.max(0, Math.min(1, Number(P.off) || 0)), osw = Math.max(0, Math.min(1, Number(P.offSwing) || 0)), palm = Math.max(0, Math.min(1, Number(P.palm) || 0));
  POSE.off = Math.max(off, osw * .8); POSE.palm = palm; POSE.oel = lerp(lerp(-.7, .55, off), -.2, ease(osw)); POSE.oaz = lerp(lerp(-.5, -.25, off), .95, ease(osw));
  if (palm > 0) { POSE.oel = lerp(POSE.oel, .08, palm); POSE.oaz = lerp(POSE.oaz, -.1, palm); }
  POSE.great = Math.max(0, Math.min(1, Number(P.great) || 0)); POSE.tuck = Math.max(0, Math.min(1, Number(P.tuck) || 0)); POSE.split = Math.max(0, Math.min(1, Number(P.split) || 0)); // the legs drawn up off the floor in a leap (the motion layer's)
  // its legs (Tim, 2026-12-31): the right knee driven up (`knee`), the right leg swung out level in a roundhouse (`kick`, the hips turning
  // under it with the spin); the body leaning back off the kick, the arms thrown wide to balance it
  POSE.knee = Math.max(0, Math.min(1, Number(P.knee) || 0)); POSE.kick = Math.max(0, Math.min(1, Number(P.kick) || 0));
  if (fly > 0) { el = lerp(el, FLY.el, fly); az = lerp(az, FLY.az, fly); bel = lerp(bel, FLY.bel, fly); baz = lerp(baz, FLY.baz, fly); } // the sword thrown back behind it, the knee leading
  if (POSE.kick > 0) { el = lerp(el, .1, POSE.kick); az = lerp(az, 1.6, POSE.kick); bel = lerp(bel, 0, POSE.kick); baz = lerp(baz, .9, POSE.kick); }
  const crouch = Math.max(-.2, Math.min(1, Number(P.crouch) || 0)) + (POSE.spin >= 0 ? .45 * Math.sin(Math.PI * POSE.spin) : 0); // the weight sinks through a turn
  POSE.hips = hips; POSE.chest = chest; POSE.arm = arm; POSE.el = el; POSE.az = az; POSE.bel = bel; POSE.baz = baz; POSE.crouch = Math.max(0, Math.min(1, crouch)); POSE.kneel = rest ? 1 : Math.max(0, Math.min(1, Number(P.slam) || 0)); // the knee drop's landing: down on one knee, as at rest
  POSE.lean = Math.max(-1, Math.min(1, Number(P.lean) || 0)) * dir; // its lean toward where it faces
  const walk = quiet || rest ? 0 : Math.sin((Number(P.walk) || 0) * TAU); POSE.strideL = walk * RIG.stride; POSE.strideR = -walk * RIG.stride; POSE.stepR = Math.max(0, Math.min(1, Number(P.step) || 0)) * RIG.step;
  POSE.hit = Math.max(swing, POSE.kick, POSE.fours, POSE.off, palm, POSE.spin >= 0 ? Math.sin(Math.PI * POSE.spin) : 0); // how far the arm is thrown out (its reach)
  POSE.two = (lift > .45 || swing > .5 || rest) && POSE.off < .05 && palm < .05 && fours < .3 ? 1 : 0; // two hands on the grip for the big cuts and leaning on it (not with the off hand busy)
  if (fours > 0) POSE.crouch = Math.max(POSE.crouch, fours);
}
// The skeleton for the pose (into J, projected).
function skeleton(t, quiet) {
  const Rg = RIG, p = POSE, breathe = quiet ? 0 : Math.sin(t * (p.kneel ? 3 : 1.5)) * .012, drop = p.crouch * Rg.crouchDrop * (1 - p.kneel * .7) + p.kneel * Rg.kneel, py = Rg.pelvis - drop - p.fours * .16; let lean = p.lean * .32 + Rg.stoop;
  put(J.pel, 0, py, 0, p.hips); put(J.hipL, -Rg.hipW, py, 0, p.hips); put(J.hipR, Rg.hipW, py, 0, p.hips);
  // the feet: planted wide, half-turned with the hips (they pivot); stepping in on a blow; kneeling, one knee down
  const fy = p.hips * .5 + (p.spin >= 0 ? 0 : 0), feetYaw = p.spin >= 0 ? p.hips - .35 : p.hips;
  if (p.kneel >= 1) kneelLegs(py, p.hips);
  else {
    // (pass 7) in a leap the legs draw up off the floor (`tuck`): the back foot high behind, the front one under it, the knees forward
    const tk = p.tuck, fzL = -.04 + p.strideL - p.stepR * .25 - LEG.tuckBackL * tk - LEG.split * p.split, fzR = .06 + p.strideR + p.stepR + LEG.tuckFwdR * tk, fyL = LEG.tuckUpL * tk, fyR = LEG.tuckUpR * tk;
    put(J.footL, -Rg.footW, fyL, fzL, feetYaw); put(J.footR, Rg.footW, fyR, fzR, feetYaw);
    put(J.toeL, -Rg.footW, fyL - LEG.toeDrop * tk, fzL + .14 - .04 * tk, feetYaw); put(J.toeR, Rg.footW, fyR - LEG.toeDrop * tk, fzR + .14 - .04 * tk, feetYaw); // the toes, ahead of the heels (pointed down off the floor)
    knee(J.kneeL, -Rg.hipW, py, 0, -Rg.footW, fzL, feetYaw, p.hips, fyL); knee(J.kneeR, Rg.hipW, py, 0, Rg.footW, fzR, feetYaw, p.hips, fyR);
    if (p.kneel > 0) { for (let i = 0; i < 6; i++) KEEP[i].x = LEGS[i].x, KEEP[i].y = LEGS[i].y, KEEP[i].d = LEGS[i].d, KEEP[i].X = LEGS[i].X, KEEP[i].Y = LEGS[i].Y, KEEP[i].Z = LEGS[i].Z; kneelLegs(py, p.hips); // part way down onto its knee
      const k = ease(p.kneel); for (let i = 0; i < 6; i++) { const a = KEEP[i], o = LEGS[i]; o.x = lerp(a.x, o.x, k); o.y = lerp(a.y, o.y, k); o.d = lerp(a.d, o.d, k); o.X = lerp(a.X, o.X, k); o.Y = lerp(a.Y, o.Y, k); o.Z = lerp(a.Z, o.Z, k); }
      legLen(J.hipL, J.kneeL, J.footL, J.toeL); legLen(J.hipR, J.kneeR, J.footR, J.toeR); } // the limbs keep their length on the way down
  }
  void fy;
  if (p.kneel < .5 && (p.knee > .02 || p.kick > .02)) { // the right leg: chambered (the knee up, the shin folded under it), or swung out level
    // the roundhouse's keys: chambered (the knee up and across, the shin folded), then the leg driven out straight and level at the hips'
    // height as the hips come round, then folded back to the chamber before the foot comes down (it never drops mid-kick)
    const k = p.knee, x = p.kick, hy = py, chamber = Math.max(k, Math.min(1, x * 4)), ext = ease(Math.max(0, Math.min(1, (x - .3) / .5)));
    const kz = lerp(.06, .46, chamber), ky = lerp(.6, hy + .06, chamber), fz = lerp(kz + .02, .3, chamber), fyy = lerp(.06, hy - .42, chamber);
    const kx2 = lerp(Rg.hipW, Rg.hipW + .38, ext), ky2 = lerp(ky, hy + .16, ext), kz2 = lerp(kz, .32, ext), fx2 = lerp(Rg.hipW, Rg.hipW + .8, ext), fy2 = lerp(fyy, hy + .22, ext), fz2 = lerp(fz, .64, ext);
    put(J.kneeR, kx2, ky2, kz2, p.hips); put(J.footR, fx2, fy2, fz2, p.hips); put(J.toeR, fx2 + .1 * ext, fy2 + .03 + .04 * (1 - ext), fz2 + .14 * (1 - ext) + .05, p.hips);
    legLen(J.hipR, J.kneeR, J.footR, J.toeR); // the thigh and the shin keep their lengths through the chamber and the kick
    lean -= .12 * chamber + .3 * ext;
    if (p.fly > 0) { const f = ease(p.fly), Kf = FLY.knee, Ff = FLY.foot; lean += FLY.lean * f + .12 * chamber * f; // the trailing leg: thrown back behind, its shin folded up
      put(J.tmp, Kf[0], py + Kf[1], Kf[2], p.hips); mixPT(J.kneeL, J.tmp, f); put(J.tmp, Ff[0], py + Ff[1], Ff[2], p.hips); mixPT(J.footL, J.tmp, f); put(J.tmp, Ff[0], py + Ff[1] - .02, Ff[2] - .12, p.hips); mixPT(J.toeL, J.tmp, f); legLen(J.hipL, J.kneeL, J.footL, J.toeL); } }
  let cy = Rg.chest - drop + breathe;
  if (p.fours > 0) { cy = lerp(cy, py + .38, p.fours); lean = lerp(lean, .62, p.fours); } // the chest down and forward over its hands
  put(J.chest, 0, cy, lean, p.chest); put(J.shL, -Rg.shoulderW, cy, lean, p.chest); put(J.shR, Rg.shoulderW, cy, lean, p.chest);
  put(J.neck, 0, cy + (Rg.neck - Rg.chest), lean + .06, p.chest); put(J.head, 0, cy + (Rg.head - Rg.chest), lean + .1, p.chest * .6 + p.hips * .4 + (p.spin >= 0 ? p.arm - p.hips : 0) * .2);
  // the sword arm (pass 7): the hand placed as the pose aims it (from the arm's own turn), a little short of full reach so the elbow
  // bends, and the elbow found between shoulder and hand (two-bone IK, pointing down and back), so the upper arm and forearm keep their
  // lengths in every frame and bend the right way; the blade from the hand
  const ce = Math.cos(p.el), ax = ce * Math.sin(p.az), ay = Math.sin(p.el), az = ce * Math.cos(p.az), A = Rg.upperArm, Fa = Rg.foreArm, R = (A + Fa) * lerp(ARM.reach, ARM.reachHit, p.hit);
  put(J.handR, Rg.shoulderW + ax * R, cy + ay * R, lean + az * R, p.arm); reachTo(J.handR, J.shR, (A + Fa) * ARM.most); elbow(J.elR, J.shR, J.handR, 1, p.chest);
  const cb = Math.cos(p.bel), bl = Rg.blade * (1 + p.great * GREAT); put(J.tmp, cb * Math.sin(p.baz), Math.sin(p.bel), cb * Math.cos(p.baz), p.arm); const bx = J.tmp.X, by = J.tmp.Y, bz = J.tmp.Z; // the blade's direction (the great energy blade: longer)
  at(J.tip, J.handR.X + bx * bl, J.handR.Y + by * bl, J.handR.Z + bz * bl);
  // the other arm: on the grip for the big cuts, else hanging, swaying a little
  if (p.two) { at(J.handL, J.handR.X - bx * .12, J.handR.Y - by * .12, J.handR.Z - bz * .12); reachTo(J.handL, J.shL, (A + Fa) * ARM.most); }
  else if (p.fours > .3) put(J.handL, -Rg.shoulderW, Math.max(.05, cy - .72), lean + .26, p.chest); // on all fours: its hand flat on the floor
  else if (p.off > .02 || p.palm > .02) { const oe = Math.cos(p.oel), ox = -oe * Math.sin(-p.oaz), oy = Math.sin(p.oel), oz = oe * Math.cos(p.oaz), Ro = (A + Fa) * ARM.reachHit; // the off arm raised: its blade, or its open hand
    put(J.handL, -Rg.shoulderW + ox * Ro, cy + oy * Ro, lean + oz * Ro, p.chest);
    const lx = -Rg.shoulderW + ox * Ro, ly = cy + oy * Ro, lz = lean + oz * Ro; put(J.offTip, lx + ox * Rg.blade * .9, ly + oy * Rg.blade * .9 + .2, lz + oz * Rg.blade * .9, p.chest); }
  else { const sway = quiet ? 0 : Math.sin(t * 1.3) * .04; put(J.handL, -Rg.shoulderW - .02, cy - ARM.hang, lean + .1 + sway * 2, p.chest); }
  reachTo(J.handL, J.shL, (A + Fa) * ARM.most); elbow(J.elL, J.shL, J.handL, -1, p.chest);
  // the loincloth's two falls, from the front and the back of the hips, lagging the body (the drawing adds the wind)
  put(J.cloF, 0, py - .02, .11, p.hips); put(J.cloB, 0, py - .02, -.11, p.hips);
}
// Down on one knee (its rest, its last breath, the knee drop's landing): the left knee in the floor under and behind the hip, its shin
// flat behind it; the right foot planted ahead, its knee up (both found so the thigh and shin keep their lengths, pass 7).
function kneelLegs(py, yaw) { const Rg = RIG, T = LEG.len, dy = Math.max(0, py - LEG.kneeY), back = -Math.sqrt(Math.max(0, T * T - dy * dy));
  put(J.kneeL, -Rg.hipW - .02, py - dy, back, yaw); put(J.footL, -Rg.hipW - .02, LEG.kneeY - .01, back - T * .97, yaw); put(J.toeL, -Rg.hipW - .02, 0, back - T * .97 - .13, yaw);
  put(J.footR, Rg.footW, 0, LEG.kneelFoot, yaw); put(J.toeR, Rg.footW, 0, LEG.kneelFoot + .14, yaw); knee(J.kneeR, Rg.hipW, py, 0, Rg.footW, LEG.kneelFoot, yaw, yaw, 0); }
// The legs' and arms' proportions in the drawing (pass 7): one length for thigh and shin (the knee solves with it); how high and where
// the feet go in a leap's tuck; where the kneeling knee and foot rest; the arm's reach (at rest, thrown out in a blow, the most it may
// stretch) and how far the hanging hand falls; the elbow's pole (side, down, back) in the chest's frame.
const LEG = Object.freeze({ len: .62, tuckUpL: .36, tuckBackL: .3, tuckUpR: .2, tuckFwdR: .12, split: .3, toeDrop: .07, kneeY: .04, kneelFoot: .42 });
const ARM = Object.freeze({ reach: .9, reachHit: .985, most: .995, hang: .7, pole: Object.freeze([.3, -.75, -.6]) });
// Place a joint at a point of the figure's own space (across, up, front), projected.
function at(o, X, Y, Z) { o.X = X; o.Y = Y; o.Z = Z; o.x = K + X * U; o.y = B - Y * U + Z * U * RIG.tilt; o.d = Z; return o; }
// Keep `o` within `most` of `a` (a hand the arm cannot reach is drawn where it can).
function reachTo(o, a, most) { const dx = o.X - a.X, dy = o.Y - a.Y, dz = o.Z - a.Z, m = Math.sqrt(dx * dx + dy * dy + dz * dz); if (m > most) { const k = most / m; at(o, a.X + dx * k, a.Y + dy * k, a.Z + dz * k); } }
// The elbow between shoulder `a` and hand `b` (side 1 the sword arm, -1 the other), bent toward its pole (down, back and out).
function elbow(o, a, b, side, yaw) { const Pl = ARM.pole, c = Math.cos(yaw), s = Math.sin(yaw), px = Pl[0] * side * c + Pl[2] * s, pz = -Pl[0] * side * s + Pl[2] * c; ik(o, a, b, RIG.upperArm, RIG.foreArm, px, Pl[1], pz); }
// Two-bone IK: `o` set `L1` from `a` and `L2` from `b`, on the side of the pole (px, py, pz).
function ik(o, a, b, L1, L2, px, py, pz) { const dx = b.X - a.X, dy = b.Y - a.Y, dz = b.Z - a.Z, d = Math.max(1e-4, Math.sqrt(dx * dx + dy * dy + dz * dz)), ux = dx / d, uy = dy / d, uz = dz / d;
  const al = Math.max(-L1, Math.min(L1, (L1 * L1 - L2 * L2 + d * d) / (2 * d))), h = Math.sqrt(Math.max(0, L1 * L1 - al * al)), dot = px * ux + py * uy + pz * uz; let qx = px - ux * dot, qy = py - uy * dot, qz = pz - uz * dot, qm = Math.sqrt(qx * qx + qy * qy + qz * qz);
  if (qm < 1e-4) { qx = -uy * ux; qy = 1 - uy * uy; qz = -uy * uz; qm = Math.sqrt(qx * qx + qy * qy + qz * qz) || 1; qy = -qy; qx = -qx; qz = -qz; }
  at(o, a.X + ux * al + qx / qm * h, a.Y + uy * al + qy / qm * h, a.Z + uz * al + qz / qm * h); }
// A leg set by keys rather than solved (the chamber, the kick, the flying knee's trailing leg, part way onto its knee): the knee put back
// the thigh's length from the hip along its line, then the foot the shin's from the knee, the toe carried with the foot.
function legLen(hip, kn, ft, toe) { let dx = kn.X - hip.X, dy = kn.Y - hip.Y, dz = kn.Z - hip.Z, m = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, L = LEG.len; at(kn, hip.X + dx / m * L, hip.Y + dy / m * L, hip.Z + dz / m * L);
  const fx = ft.X, fy = ft.Y, fz = ft.Z; dx = fx - kn.X; dy = fy - kn.Y; dz = fz - kn.Z; m = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1; at(ft, kn.X + dx / m * L, kn.Y + dy / m * L, kn.Z + dz / m * L); at(toe, toe.X + ft.X - fx, toe.Y + ft.Y - fy, toe.Z + ft.Z - fz); }
function mixPT(o, a, k) { o.x = lerp(o.x, a.x, k); o.y = lerp(o.y, a.y, k); o.d = lerp(o.d, a.d, k); o.X = lerp(o.X, a.X, k); o.Y = lerp(o.Y, a.Y, k); o.Z = lerp(o.Z, a.Z, k); }
const LEGS = [J.footL, J.kneeL, J.footR, J.kneeR, J.toeL, J.toeR], KEEP = Array.from({ length: 6 }, PT);
// The figure's joints in its own space, posed from the fight's pose (`P`), facing its own front: Close View's rig (close-view-beast-
// swordsman.ts) aims its bones along them, so both views show one animation. Returns the joint table (read its X, Y, Z: across, up, front).
export function swordJoints(P, t, quiet, rest = false) { BASE_YAW = 0; K = 0; B = 0; U = 1; posed(P || REST_POSE, t, quiet, rest); skeleton(t, quiet); BASE_YAW = null; return J; }
export const swordPoseNow = () => POSE; // what swordJoints last read (the corkscrew, the energy blades, the palm)
// A knee: between hip (in the hips' frame) and foot (in the feet's frame), pushed forward (its own front) so the thigh and shin keep length.
function knee(o, hx, hy, hz, fx, fz, feetYaw, hipYaw, fy = 0) {
  const T = LEG.len, h = put(J.tmp, hx, hy, hz, hipYaw), hX = (h.x - K) / U, hD = h.d, hY = (B - h.y) / U; void hX; void hD;
  const c = Math.cos(feetYaw), s = Math.sin(feetYaw), fwx = fx * c + fz * s, fwz = -fx * s + fz * c, ch = Math.cos(hipYaw), sh = Math.sin(hipYaw), hwx = hx * ch + hz * sh, hwz = -hx * sh + hz * ch;
  const mx = (hwx + fwx) / 2, mz = (hwz + fwz) / 2, my = (hy + fy) / 2, dx = fwx - hwx, dz = fwz - hwz, dy = fy - hy, d = Math.sqrt(dx * dx + dy * dy + dz * dz), out = Math.sqrt(Math.max(0, T * T - d * d / 4));
  const kx = mx + Math.sin(hipYaw) * out, kz = mz + Math.cos(hipYaw) * out; o.x = K + kx * U; o.y = B - my * U + kz * U * RIG.tilt; o.d = kz; o.X = kx; o.Y = my; o.Z = kz; void hY;
}
const RIM = Object.freeze({ a: 1 });

// ------------------------------------------------------------------------------------------------ one body (pass 7, Tim 2026-12-31: "his
// joints, legs and arms fitting together... so it doesn't look like such a disjointed piece of components"). Each limb is one shape: its
// segments (tapering, matched in width where they meet) and a round cap at every joint, filled as one (no seam inside it), then shaded
// as one from the same ramp and the same screen light (`LT`, from the upper left): a rim sliver on its shadow edge, the shadow side, the
// half-tone and a lit band, each the limb's own shape stepped back from the light, so the bands run on unbroken through the elbow and
// the knee. The whole figure's outline is drawn once behind every part (`silhouette`): no line between parts that overlap, none at a
// joint, and (art bible) dark on the shadow side, a hairline on the lit side.
const LT = Object.freeze({ x: -.6, y: -.8, rim: .016, shade: .62, lit: .3, litW: .5, hi: .55, sil: .024, silShift: .8, rimA: .9, rimFar: .45, torsoDeep: .08, torsoShade: .3 });
const CH = { n: 0, p: [null, null, null, null], w: new Float32Array(4), b: new Float32Array(4), a: new Float32Array(4), arm: false };
function chain(n, p0, p1, p2, p3, w0, w1, w2, w3, b0, a0, b1, a1, b2, a2, arm) { const c = CH; c.n = n; c.p[0] = p0; c.p[1] = p1; c.p[2] = p2; c.p[3] = p3; c.w[0] = w0; c.w[1] = w1; c.w[2] = w2; c.w[3] = w3; c.b[0] = b0; c.a[0] = a0; c.b[1] = b1; c.a[1] = a1; c.b[2] = b2; c.a[2] = a2; c.arm = arm; }
// The legs: hip, knee, ankle, toe; the arms: shoulder, elbow, wrist (the deltoid over its top and the fist at its end are part of it).
// Widths (units) at each joint, the muscles' bellies (how much thicker, where along the segment).
const LIMB = Object.freeze({ leg: Object.freeze([.112, .07, .045, .04]), thigh: Object.freeze([1.2, .3]), shin: Object.freeze([1.42, .26]), arm: Object.freeze([.088, .058, .041]), upper: Object.freeze([1.28, .36]), fore: Object.freeze([1.3, .22]), fist: .056, delt: Object.freeze([.2, .34, .105]) });
function legChain(i) { const L = LIMB.leg; chain(4, i ? J.hipR : J.hipL, i ? J.kneeR : J.kneeL, i ? J.footR : J.footL, i ? J.toeR : J.toeL, L[0], L[1], L[2], L[3], LIMB.thigh[0], LIMB.thigh[1], LIMB.shin[0], LIMB.shin[1], 1, .5, false); }
function armChain(right) { const A = LIMB.arm; chain(3, right ? J.shR : J.shL, right ? J.elR : J.elL, right ? J.handR : J.handL, null, A[0], A[1], A[2], 0, LIMB.upper[0], LIMB.upper[1], LIMB.fore[0], LIMB.fore[1], 1, .5, true); }
// One segment's shape from a to b (`w0`, `w1` half-widths, the belly's bulge), shifted (ox, oy); every subpath wound the same way so
// the limb fills and clips as one.
function segSub(ctx, a, b, w0, w1, belly, at, ox, oy) { const dx = b.x - a.x, dy = b.y - a.y, m = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / m, ny = dx / m, p0 = w0 * U, p1 = w1 * U, pm = (w0 + (w1 - w0) * at) * belly * U * 1.1, mx = a.x + dx * at + ox, my = a.y + dy * at + oy;
  ctx.moveTo(a.x + ox + nx * p0, a.y + oy + ny * p0); ctx.quadraticCurveTo(mx + nx * pm, my + ny * pm, b.x + ox + nx * p1, b.y + oy + ny * p1); ctx.lineTo(b.x + ox - nx * p1, b.y + oy - ny * p1); ctx.quadraticCurveTo(mx - nx * pm, my - ny * pm, a.x + ox - nx * p0, a.y + oy - ny * p0); ctx.closePath(); }
function disc(ctx, x, y, r) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU, true); }
function chainPath(ctx, ox, oy) { const c = CH, n = c.n, P = c.p;
  for (let i = 0; i + 1 < n; i++) segSub(ctx, P[i], P[i + 1], c.w[i], c.w[i + 1], c.b[i], c.a[i], ox, oy);
  for (let i = 0; i < n; i++) disc(ctx, P[i].x + ox, P[i].y + oy, c.w[i] * U); // the joints, round and as wide as the limb there
  if (c.arm) { const s = P[0], e = P[1], h = P[2], dx = e.x - s.x, dy = e.y - s.y, L = Math.sqrt(dx * dx + dy * dy) || 1, D = LIMB.delt, rot = Math.atan2(dy, dx), cx = s.x + dx * D[0] + ox, cy = s.y + dy * D[0] + oy, rx = Math.max(U * D[2], L * D[1]); // the deltoid, over the arm's top and into the shoulder
    ctx.moveTo(cx + Math.cos(rot) * rx, cy + Math.sin(rot) * rx); ctx.ellipse(cx, cy, rx, U * D[2], rot, 0, TAU, true);
    const fx = h.x - e.x, fy = h.y - e.y, fm = Math.sqrt(fx * fx + fy * fy) || 1, r = U * LIMB.fist; disc(ctx, h.x + fx / fm * r * .5 + ox, h.y + fy / fm * r * .5 + oy, r); } } // the fist
// Fill the path `fn` (chainPath, torsoPath) stepped `r` pixels toward the light.
function shifted(ctx, fn, r, color) { ctx.beginPath(); fn(ctx, LT.x * r, LT.y * r); ctx.fillStyle = color; ctx.fill(); }
// A limb (the chain set), shaded as one; `far` the side away from the viewer, a step darker.
function drawChain(ctx, far, C) { const base = far ? C.shade : C.skin, dark = far ? C.deep : C.shade, lit = far ? C.skin : C.lit, c = CH, n = c.n, P = c.p; let ws = 0; for (let i = 0; i < n; i++) ws += c.w[i];
  const wa = ws / n * U, r1 = Math.max(1, U * LT.rim), ga = ctx.globalAlpha;
  ctx.beginPath(); chainPath(ctx, 0, 0); ctx.fillStyle = base; ctx.fill(); ctx.save(); ctx.clip();
  ctx.fillStyle = C.rim; ctx.globalAlpha = ga * (far ? LT.rimFar : LT.rimA); ctx.fill(); ctx.globalAlpha = ga; // the rim: what the shadow side leaves at its edge
  shifted(ctx, chainPath, r1, dark); shifted(ctx, chainPath, r1 + wa * LT.shade, base); // its shadow side, then its body
  ctx.strokeStyle = lit; for (let i = 0; i + 1 < n; i++) { const w = (c.w[i] + c.w[i + 1]) / 2 * U, o = w * LT.lit; ctx.lineWidth = w * LT.litW; ctx.beginPath(); ctx.moveTo(P[i].x + LT.x * o, P[i].y + LT.y * o); ctx.lineTo(P[i + 1].x + LT.x * o, P[i + 1].y + LT.y * o); ctx.stroke(); } // the lit band, round through the joints
  if (!far && U > 30) { ctx.strokeStyle = C.hi; ctx.lineWidth = Math.max(.8, U * .012); ctx.beginPath(); for (let i = 0; i + 1 < Math.min(n, 3); i++) { const a = P[i], b = P[i + 1], o = (c.w[i] + c.w[i + 1]) / 2 * U * LT.hi; ctx.moveTo(a.x + (b.x - a.x) * .14 + LT.x * o, a.y + (b.y - a.y) * .14 + LT.y * o); ctx.lineTo(a.x + (b.x - a.x) * .48 + LT.x * o, a.y + (b.y - a.y) * .48 + LT.y * o); } ctx.stroke(); } // the bellies' highlights
  ctx.restore(); }
// The trunk with the neck and the trapezius as one shape (shifted ox, oy).
function torsoPath(ctx, ox, oy) { const u = U, wy = TG.wy; ctx.moveTo(TS.l.x + ox, TS.l.y + u * .03 + oy); ctx.quadraticCurveTo(TS.l.x - u * .015 + ox, (TS.l.y + wy) / 2 + oy, WAIST.l.x + ox, wy + oy); ctx.quadraticCurveTo(WAIST.l.x - u * .01 + ox, (wy + TH.l.y) / 2 + oy, TH.l.x + ox, TH.l.y + oy); ctx.lineTo(TH.r.x + ox, TH.r.y + oy);
  ctx.quadraticCurveTo(WAIST.r.x + u * .01 + ox, (wy + TH.r.y) / 2 + oy, WAIST.r.x + ox, wy + oy); ctx.quadraticCurveTo(TS.r.x + u * .015 + ox, (TS.r.y + wy) / 2 + oy, TS.r.x + ox, TS.r.y + u * .03 + oy); ctx.quadraticCurveTo((TS.l.x + TS.r.x) / 2 + ox, TS.l.y - u * .07 + oy, TS.l.x + ox, TS.l.y + u * .03 + oy); ctx.closePath();
  segSub(ctx, J.chest, J.neck, .08, .07, 1, .5, ox, oy); disc(ctx, J.neck.x + ox, J.neck.y + oy, .07 * u); // the neck, thick, into the head
  for (const sd of SIDES) { const shx = (sd < 0 ? TS.l.x : TS.r.x) + ox, ax = J.neck.x + sd * u * .05 + ox, ay = J.neck.y + u * .02 + oy, cx = shx - sd * u * .06, cy = TS.l.y - u * .05 + oy, bx = shx, by = TS.l.y + u * .04 + oy, ex = J.neck.x + ox, ey = TS.l.y + u * .05 + oy; // the trapezius, neck to shoulder
    if ((bx - ax) * (ey - ay) - (by - ay) * (ex - ax) < 0) { ctx.moveTo(ax, ay); ctx.quadraticCurveTo(cx, cy, bx, by); ctx.lineTo(ex, ey); } else { ctx.moveTo(ex, ey); ctx.lineTo(bx, by); ctx.quadraticCurveTo(cx, cy, ax, ay); } ctx.closePath(); } }
// The trunk's levels from the pose (before the outline and the torso are drawn).
const TG = { wy: 0 };
function torsoGeom() { outline(POSE.chest, RIG.shoulderW, RIG.chestD, TS, J.shL.y, J.shL.x + J.shR.x); outline(POSE.hips, RIG.hipW * 1.25, RIG.hipD, TH, J.hipL.y, J.hipL.x + J.hipR.x);
  const wy = TS.l.y + (TH.l.y - TS.l.y) * .64, wm = (TS.l.x + TS.r.x) * .4 + (TH.l.x + TH.r.x) * .1, ww = Math.max(Math.abs(TH.r.x - TH.l.x) * .36, Math.abs(TS.r.x - TS.l.x) * .25);
  WAIST.l.x = wm - ww; WAIST.r.x = wm + ww; WAIST.l.y = WAIST.r.y = wy; TG.wy = wy; }
// The figure's one outline, behind every part: all the flesh's shapes (legs, arms, trunk, skull) in one path, stepped away from the light,
// stroked and filled dark; the parts drawn over it leave it only round the outside.
function silhouette(ctx, ghost) { const w = Math.max(.8, U * LT.sil), ox = -LT.x * w * LT.silShift, oy = -LT.y * w * LT.silShift;
  ctx.beginPath(); legChain(0); chainPath(ctx, ox, oy); legChain(1); chainPath(ctx, ox, oy); armChain(false); chainPath(ctx, ox, oy); armChain(true); chainPath(ctx, ox, oy); torsoPath(ctx, ox, oy); headGeom(); skullPath(ctx, ox, oy);
  ctx.strokeStyle = SK.sinew; ctx.lineWidth = w * 2; ctx.stroke(); if (!ghost) { ctx.fillStyle = SK.sinew; ctx.fill(); } }
// A knob of bone or a muscle's mass (a knee, an elbow, a deltoid): an ellipse at (x, y), lit toward the key, shaded away from it.
function mass(ctx, x, y, rx, ry, rot, C, far = false) { ctx.fillStyle = far ? C.shade : C.skin; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, TAU); ctx.fill();
  ctx.fillStyle = far ? C.deep : C.shade; ctx.beginPath(); ctx.ellipse(x + rx * .3, y + ry * .25, rx * .75, ry * .7, rot, 0, TAU); ctx.fill(); ctx.fillStyle = far ? C.skin : C.lit; ctx.beginPath(); ctx.ellipse(x - rx * .25, y - ry * .3, rx * .55, ry * .45, rot, 0, TAU); ctx.fill(); }
// The Swordsman's body at (k, b) (its feet), `u` its size in pixels (`RIG` units); `F` the fight, `t` seconds, `quiet` reduced motion,
// `rest` on one knee (its long rest in the flurry, or its last breath).
// `ghost` (0..1): an after-image of it, drawn in the after-images' violet at that strength (its shadow faint, no trail).
export function drawSwordsman(ctx, k, b, u, F, t, quiet, rest = false, ghost = 0) {
  const sw = F?.sw, P = motion(sw, sw?.pose || REST_POSE, quiet), kneel = rest || sw?.rest > 0;
  SK = ghost > 0 ? SWORD_SKINS.ghost : swordSkinOf(F);
  // off the floor: life II's hover (and its slow bob), the float, a leap
  const hov = Math.max(0, Number(P.hover) || 0), air = Math.max(0, Number(P.air) || 0), up = (hov * LIFT.hover + air * LIFT.leap + (hov > .05 && !quiet ? Math.sin(t * LIFT.bobRate) * WATCHER_SWORD.calm.bob * Math.min(1, hov * 3) : 0)) * u;
  K = k; B = b - up; U = u;
  posed(P, t, quiet, kneel); skeleton(t, quiet); const lw = Math.max(.8, u * .018);
  // secondary motion (pass 4): the beard, the locks, the wrap's falls and the rope swing behind its blows, turns, kicks and leaps, and
  // flick once as a heavy blow lands (its brow's `roar` settling); none with reduced motion
  BEARD.vy = quiet ? 0 : Math.max(-1, Math.min(1, P.vy));
  if (quiet) BEARD.lag = CLOTH.lag = 0; else { const Sn = SNAP, drive = (Number(P.swing) || 0) * Sn.swing + (P.turn >= 0 ? Sn.turn * Math.sin(Math.PI * P.turn) : 0) + POSE.kick * Sn.kick + POSE.fly * Sn.fly + (Number(P.air) || 0) * Sn.air, flick = (Number(P.roar) || 0) * Sn.flick * Math.sin(t * 19);
    BEARD.lag = drive + flick; CLOTH.lag = drive * .8 - flick * .5; }
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round"; if (ghost > 0) { ctx.globalAlpha *= Math.min(1, ghost) * .62; ctx.fillStyle = SWORD_ENERGY.glow + ".22)"; ctx.beginPath(); ctx.ellipse(J.chest.x, (J.chest.y + J.pel.y) / 2, u * .6, u * 1.05, 0, 0, TAU); ctx.fill(); } // an after-image: translucent, in a violet glow (its rim, white, is its glowing edge)
  const shK = 1 / (1 + up / u * 1.4); ctx.fillStyle = `rgba(0,0,0,${((ghost > 0 ? .12 : .3) * shK).toFixed(3)})`; const tl = P.tilt >= 0 ? P.tilt : POSE.cork >= 0 ? 1 : 0; ctx.beginPath(); ctx.ellipse(k, b, u * .55 * (1 + .4 * tl) * (.6 + .4 * shK), u * .13 * (.6 + .4 * shK), 0, 0, TAU); ctx.fill(); // its shadow, smaller the higher it is
  if (tl > 0) { const dir = P.dir < 0 ? -1 : 1, cx = k, cy = B - u * 1.1; ctx.translate(cx, cy); ctx.rotate(dir * Math.PI * .44 * ease(tl)); ctx.translate(-cx, -cy); } // the dive: laid along its flight (eased into it and out of it)
  // the blade's trail first (it is in the air behind the cut): the arc its tip has just swept, sampled back along the turn or the swing
  if (!ghost) { trail(ctx, P, t, quiet); posed(P, t, quiet, kneel); skeleton(t, quiet); } // (the trail re-posed it back in time: the body as it is now)
  // back to front (pass 7): the legs (under the wrap, and behind the trunk unless a knee is driven up in front of it), the arms by where
  // they are (a hand reaching across the body in front of it), the falls of the wrap, the trunk, the wrap over the thighs' tops, the head,
  // the blade; the outline of the whole first
  const wrapD = Math.max(J.hipL.d, J.hipR.d, 0) + .01, raised = POSE.knee > .02 || POSE.kick > .02;
  DEPTH[0] = Math.min((J.hipL.d + J.footL.d) / 2, -.001); DEPTH[1] = Math.min((J.hipR.d + J.footR.d) / 2, raised ? wrapD - .002 : -.001);
  DEPTH[2] = J.shL.d * .5 + (J.elL.d + J.handL.d) * .25 - .02; DEPTH[7] = J.shR.d * .5 + (J.elR.d + J.handR.d) * .25 + .01;
  DEPTH[3] = J.cloB.d > 0 ? Math.max(J.cloB.d, wrapD + .001) : J.cloB.d - .01; DEPTH[4] = 0; DEPTH[5] = J.cloF.d > 0 ? Math.max(J.cloF.d + .01, wrapD + .001) : J.cloF.d + .01;
  DEPTH[6] = J.head.d + .05; DEPTH[8] = (J.handR.d + J.tip.d) / 2 + .015; DEPTH[9] = wrapD;
  for (let i = 0; i < 10; i++) ORDER[i] = i;
  for (let i = 1; i < 10; i++) { const v = ORDER[i]; let j = i - 1; while (j >= 0 && DEPTH[ORDER[j]] > DEPTH[v]) { ORDER[j + 1] = ORDER[j]; j--; } ORDER[j + 1] = v; }
  torsoGeom(); silhouette(ctx, ghost > 0);
  for (let i = 0; i < 10; i++) part(ctx, ORDER[i], P, t, quiet, kneel, lw);
  if (!ghost && sw?.half && !(cg0(sw))) { const cx = J.chest.x, cy = J.chest.y; ctx.strokeStyle = SWORD_ENERGY.glow + ".5)"; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); // the frenzy: light coming off it in threads, rising
    for (let q = 0; q < 5; q++) { const ph = quiet ? q * .2 : (t * 1.3 + q * .2) % 1, x0 = cx + (q - 2) * u * .14 + (quiet ? 0 : Math.sin(t * 3 + q) * u * .03), y0 = cy + u * .5 - ph * u * 1.1; ctx.moveTo(x0, y0); ctx.lineTo(x0 + u * .02, y0 - u * .14); } ctx.stroke(); }
  const cg = sw?.change; if (!ghost && cg?.on) { const Ch = WATCHER_SWORD.change, cx = (J.pel.x + J.chest.x) / 2, cy = (J.pel.y + J.chest.y) / 2; // the change: light gathering in it, then let go
    if (!cg.out) { const k = Math.min(1, cg.t / Ch.rise); ctx.strokeStyle = SWORD_ENERGY.edge; ctx.lineWidth = Math.max(1, u * .025); ctx.beginPath(); // its ward: a cage of light round it while it cannot be struck
      for (let q = 0; q < 6; q++) { const a = q * TAU / 6 + (quiet ? 0 : t * 1.4), ex = Math.cos(a) * u * .75; ctx.moveTo(cx + ex, cy - u * 1.35); ctx.quadraticCurveTo(cx + ex * 1.25, cy, cx + ex, cy + u * 1.1); } ctx.stroke(); ctx.fillStyle = SWORD_ENERGY.glow + ((quiet ? .25 : .2 + .25 * Math.abs(Math.sin(t * 9))) * k).toFixed(3) + ")"; ctx.beginPath(); ctx.ellipse(cx, cy, u * (.5 + .5 * k), u * (1 + .6 * k), 0, 0, TAU); ctx.fill(); }
    else if (!quiet) { const k = Math.max(0, 1 - (cg.t - Ch.rise) / .35); if (k > 0) { ctx.fillStyle = SWORD_ENERGY.hot + (.7 * k).toFixed(3) + ")"; ctx.beginPath(); ctx.ellipse(cx, cy, u * (1.2 - .4 * k), u * (1.8 - .6 * k), 0, 0, TAU); ctx.fill(); } } }
  ctx.restore();
}
// The trunk's outline at one level: the widest it shows from here, its width (`w`) and depth (`d`) turned by `yaw` (so in profile it is
// its chest's depth, not a line). `sumX`: the two joints' x summed (their middle); `y`: the level's height on screen.
const TS = { l: PT(), r: PT() }, TH = { l: PT(), r: PT() }, WAIST = { l: PT(), r: PT() };
function outline(yaw, w, d, o, y, sumX) { const c = Math.cos(yaw), s = Math.sin(yaw), half = Math.abs(w * c) + Math.abs(d * s), mid = sumX / 2; o.l.x = mid - half * U; o.r.x = mid + half * U; o.l.y = o.r.y = y; }
function part(ctx, i, P, t, quiet, kneel, lw) {
  const C = SK, u = U;
  if (i === 0 || i === 1) { const kn = i ? J.kneeR : J.kneeL, ft = i ? J.footR : J.footL, toe = i ? J.toeR : J.toeL, far = (i ? J.footR.d : J.footL.d) < -.02;
    legChain(i); drawChain(ctx, far, C); // thigh, knee, calf and foot as one
    // the foot bound in linen, the wraps up over the ankle
    TMP.x = kn.x + (ft.x - kn.x) * .8; TMP.y = kn.y + (ft.y - kn.y) * .8; linen(ctx, TMP, ft, .05, .048, far, C); linen(ctx, ft, toe, .05, .04, far, C);
    ctx.strokeStyle = C.clothEdge; ctx.lineWidth = Math.max(.7, u * .012); ctx.beginPath(); for (let q = 0; q < 3; q++) { const f = .25 + q * .3, x = ft.x + (toe.x - ft.x) * f, y = ft.y + (toe.y - ft.y) * f; ctx.moveTo(x - u * .03, y - u * .035); ctx.lineTo(x + u * .03, y + u * .03); }
    for (let q = 0; q < 2; q++) { const f = .3 + q * .4, x = TMP.x + (ft.x - TMP.x) * f, y = TMP.y + (ft.y - TMP.y) * f; ctx.moveTo(x - u * .045, y - u * .012); ctx.lineTo(x + u * .045, y + u * .02); } ctx.stroke(); return; }
  if (i === 2) { const far = (J.shL.d + J.handL.d) / 2 < -.02; armChain(false); drawChain(ctx, far, C); // shoulder, upper arm, elbow, forearm and fist as one
    if (POSE.off > .02 && !POSE.two) energyBlade(ctx, J.handL, J.offTip, u, POSE.off, quiet, t); // its off hand's blade, made of light
    if (POSE.palm > .02) { const r = u * (.08 + .1 * POSE.palm) * (quiet ? 1 : 1 + .12 * Math.sin(t * 22)); ctx.fillStyle = SWORD_ENERGY.glow + (.35 * POSE.palm).toFixed(3) + ")"; ctx.beginPath(); ctx.arc(J.handL.x, J.handL.y, r * 2.2, 0, TAU); ctx.fill();
      openHand(ctx, J.elL, J.handL, u, C); ctx.fillStyle = SWORD_ENERGY.core; ctx.beginPath(); ctx.arc(J.handL.x, J.handL.y, r, 0, TAU); ctx.fill(); } // the light gathering in its open hand
    else if (!POSE.two) knuckles(ctx, J.elL, J.handL, u, C, far);
    return; }
  if (i === 3 || i === 5) { const top = i === 5 ? J.cloF : J.cloB, wind = (quiet ? 0 : Math.sin(t * 3.1 + i) * .05) + (Number(P.swing) || 0) * .12 + (P.turn >= 0 ? .28 * Math.sin(Math.PI * P.turn) : 0) + (Number(P.kick) || 0) * .25 - POSE.lean * .12 + CLOTH.lag;
    const L = (i === 5 ? .46 : .38) * (1 - POSE.kneel * .35) * vScale(), dw = POSE_DIR(), bx = top.x - wind * u * dw, by = top.y + L * u - Math.abs(wind) * u * .08, w = u * (i === 5 ? .11 : .13), front = i === 5;
    const path = () => { ctx.beginPath(); ctx.moveTo(top.x - w, top.y); ctx.lineTo(top.x + w, top.y); ctx.quadraticCurveTo(top.x + w * .85 - wind * u * .5 * dw, top.y + L * u * .6, bx + w * .7, by); ctx.lineTo(bx + w * .25, by - u * .035); ctx.lineTo(bx - w * .1, by + u * .01); ctx.lineTo(bx - w * .45, by - u * .04); ctx.lineTo(bx - w * .75, by - u * .01); ctx.quadraticCurveTo(top.x - w - wind * u * .4 * dw, top.y + L * u * .5, top.x - w, top.y); ctx.closePath(); };
    path(); ctx.fillStyle = front ? C.cloth : C.clothDark; ctx.fill();
    ctx.save(); path(); ctx.clip(); ctx.fillStyle = front ? C.clothDark : C.clothCool; ctx.beginPath(); ctx.moveTo(top.x + w * .15, top.y); ctx.quadraticCurveTo(top.x + w * .1 - wind * u * .3 * dw, top.y + L * u * .5, bx + w * .1, by + u * .05); ctx.lineTo(bx + w * 1.2, by + u * .05); ctx.lineTo(top.x + w * 1.2, top.y); ctx.closePath(); ctx.fill(); // its fold in shade
    if (front) { ctx.fillStyle = C.clothLit; ctx.beginPath(); ctx.moveTo(top.x - w * .75, top.y); ctx.quadraticCurveTo(top.x - w * .7 - wind * u * .35 * dw, top.y + L * u * .5, bx - w * .55, by); ctx.lineTo(bx - w * .25, by); ctx.quadraticCurveTo(top.x - w * .3 - wind * u * .3 * dw, top.y + L * u * .5, top.x - w * .3, top.y); ctx.closePath(); ctx.fill(); } ctx.restore(); // the light down its edge
    path(); ctx.strokeStyle = C.clothEdge; ctx.lineWidth = lw; ctx.stroke(); return; }
  if (i === 4) { // the torso: a broad chest and shoulders over a narrow waist, the hips; each level the widest it shows from here, so it turns
    // with depth; its anatomy drawn round to where its front faces (a three-quarter view shows the chest's middle off to one side). The
    // trunk, neck and trapezius one shape, shaded from the limbs' ramp and light: rim, core shadow, half-tone, body (pass 7)
    const front = Math.cos(POSE.chest) > -.2, wy = TG.wy;
    const wd = Math.abs(TS.r.x - TS.l.x), sx = RIG.light.x < 0 ? 1 : -1, mid = (TS.l.x + TS.r.x) / 2, fc = mid + Math.sin(POSE.chest) * RIG.chestD * u * .9, cy = TS.l.y, hx = (TH.l.x + TH.r.x) / 2 + Math.sin(POSE.hips) * RIG.hipD * u * .7, hy = TH.l.y, half = wd * .28, th = Math.max(u * .12, Math.abs(hy - cy));
    const ga = ctx.globalAlpha, r1 = Math.max(1, u * LT.rim);
    ctx.beginPath(); torsoPath(ctx, 0, 0); ctx.fillStyle = C.skin; ctx.fill(); ctx.save(); ctx.clip();
    ctx.fillStyle = C.rim; ctx.globalAlpha = ga * LT.rimA; ctx.fill(); ctx.globalAlpha = ga;
    shifted(ctx, torsoPath, r1, C.deep); shifted(ctx, torsoPath, r1 + wd * LT.torsoDeep, C.shade); shifted(ctx, torsoPath, r1 + wd * LT.torsoShade, C.skin);
    ctx.fillStyle = C.lit; ctx.beginPath(); ctx.ellipse(mid - sx * wd * .22, cy + th * .22, wd * .22, th * .22, 0, 0, TAU); ctx.fill(); // the lit shoulder and chest
    if (front) { // the chest's two plates, the ribs' edge, the belly's six, the hollow either side
      for (const sd of SIDES) { const lit = sd === -sx; ctx.fillStyle = lit ? C.lit : C.shade; ctx.beginPath(); ctx.moveTo(fc, cy + u * .03); ctx.quadraticCurveTo(fc + sd * half * 1.4, cy - u * .005, fc + sd * half * 1.85, cy + u * .06); ctx.quadraticCurveTo(fc + sd * half * 1.4, cy + u * .2, fc + sd * half * .2, cy + u * .17); ctx.closePath(); ctx.fill();
        if (lit) { ctx.fillStyle = C.hi; ctx.beginPath(); ctx.ellipse(fc + sd * half * .9, cy + u * .07, half * .35, u * .03, 0, 0, TAU); ctx.fill(); } }
      ctx.strokeStyle = C.deep; ctx.lineWidth = Math.max(.8, u * .016); ctx.beginPath(); ctx.moveTo(fc - half * 1.8, cy + u * .08); ctx.quadraticCurveTo(fc - half * .9, cy + u * .22, fc, cy + u * .17); ctx.quadraticCurveTo(fc + half * .9, cy + u * .22, fc + half * 1.8, cy + u * .08); ctx.stroke(); // under the chest
      const ay0 = cy + u * .2, ay1 = Math.max(ay0 + u * .08, hy - u * .1); ctx.fillStyle = C.shade; ctx.globalAlpha = ga * .5; ctx.beginPath(); ctx.ellipse((fc + hx) / 2, (ay0 + ay1) / 2, half * .8, (ay1 - ay0) * .5, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = C.lit; ctx.globalAlpha = ga * .3; ctx.beginPath(); for (let r = 0; r < 3; r++) { const f = (r + .5) / 3, x = fc + (hx - fc) * f - sx * half * .3, y = ay0 + (ay1 - ay0) * f, rw = half * .42, rh = (ay1 - ay0) * .1; ctx.moveTo(x + rw, y); ctx.ellipse(x, y, rw, rh, 0, 0, TAU); } ctx.fill(); ctx.globalAlpha = ga; // the belly's lit side, soft planes (not studs)
      ctx.strokeStyle = C.shade; ctx.lineWidth = Math.max(.7, u * .012); ctx.beginPath(); ctx.moveTo(fc, ay0 - u * .02); ctx.lineTo(hx, ay1 + u * .03); for (let r = 1; r < 3; r++) { const f = r / 3, x = fc + (hx - fc) * f, y = ay0 + (ay1 - ay0) * f; ctx.moveTo(x - half * .6, y); ctx.quadraticCurveTo(x, y + u * .012, x + half * .6, y); } ctx.stroke(); // its lines
      ctx.strokeStyle = C.deep; ctx.beginPath(); for (const sd of SIDES) for (let r = 0; r < 3; r++) { const y = cy + u * (.2 + r * .06), x = fc + sd * half * (1.5 - r * .08); ctx.moveTo(x, y); ctx.lineTo(x - sd * half * .35, y + u * .035); } ctx.stroke(); } // the ribs at its sides
    else { ctx.strokeStyle = C.deep; ctx.lineWidth = Math.max(1, u * .022); ctx.beginPath(); ctx.moveTo(fc, cy + u * .04); ctx.lineTo(hx, hy - u * .04); ctx.stroke(); // the spine's groove; the shoulder blades and the back's breadth
      for (const sd of SIDES) mass(ctx, fc + sd * half * 1.05, cy + u * .12, half * .7, u * .09, sd * .3, C, sd === sx); }
    ctx.restore(); return; }
  if (i === 9) { // the linen wrap round its hips, over the thighs' tops, knotted with a rope; the rope's ends hanging
    const shadeRight = RIG.light.x < 0, hx = (TH.l.x + TH.r.x) / 2 + Math.sin(POSE.hips) * RIG.hipD * u * .7;
    const wl = TH.l.x - u * .05, wr = TH.r.x + u * .05, wt = TH.l.y - u * .07, wb = TH.l.y + u * .22, kx = hx;
    ctx.beginPath(); ctx.moveTo(wl, wt); ctx.lineTo(wr, wt); ctx.lineTo(wr + u * .015, wb - u * .02); ctx.quadraticCurveTo((wl + wr) / 2, wb + u * .04, wl - u * .015, wb - u * .02); ctx.closePath(); ctx.fillStyle = C.cloth; ctx.fill();
    ctx.save(); ctx.clip(); ctx.fillStyle = C.clothDark; ctx.beginPath(); ctx.rect(shadeRight ? kx + (wr - wl) * .15 : wl - u, wt, shadeRight ? u : kx - (wr - wl) * .15 - wl + u, wb - wt + u * .05); ctx.fill(); ctx.fillStyle = C.clothLit; ctx.fillRect(shadeRight ? wl : kx + (wr - wl) * .2, wt, (wr - wl) * .22, wb - wt); // its light and shade
    ctx.strokeStyle = C.clothEdge; ctx.lineWidth = Math.max(.7, u * .012); ctx.beginPath(); for (let q = 0; q < 4; q++) { const x = wl + (wr - wl) * (.15 + q * .22); ctx.moveTo(x, wt + u * .03); ctx.quadraticCurveTo(x + u * .03, wt + u * .1, x + u * .015, wb); } ctx.stroke(); ctx.restore(); // its folds
    ctx.strokeStyle = C.clothEdge; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(wl, wt); ctx.lineTo(wl - u * .015, wb - u * .02); ctx.quadraticCurveTo((wl + wr) / 2, wb + u * .04, wr + u * .015, wb - u * .02); ctx.lineTo(wr, wt); ctx.stroke();
    ctx.strokeStyle = C.ropeDark; ctx.lineWidth = Math.max(2, u * .04); ctx.beginPath(); ctx.moveTo(wl - u * .01, wt + u * .02); ctx.quadraticCurveTo((wl + wr) / 2, wt + u * .05, wr + u * .01, wt + u * .02); ctx.stroke(); // the rope
    ctx.strokeStyle = C.ropeLit; ctx.lineWidth = Math.max(1, u * .014); ctx.beginPath(); for (let q = 0; q < 9; q++) { const f = q / 8, x = wl + (wr - wl) * f, y = wt + u * .02 + Math.sin(f * Math.PI) * u * .03; ctx.moveTo(x - u * .012, y - u * .014); ctx.lineTo(x + u * .012, y + u * .014); } ctx.stroke(); // its twist
    const sway = (quiet ? 0 : Math.sin(t * 2.6) * .03) + CLOTH.lag * .6, vs = vScale(); ctx.strokeStyle = C.ropeDark; ctx.lineWidth = Math.max(1.5, u * .026); ctx.beginPath(); for (const sd of SIDES) { ctx.moveTo(kx, wt + u * .04); ctx.quadraticCurveTo(kx + sd * u * .04 - sway * u * POSE_DIR(), wt + u * .16 * vs, kx + sd * u * .03 - sway * u * 2 * POSE_DIR(), wt + u * (sd < 0 ? .3 : .25) * vs); } ctx.stroke(); // the ends
    ctx.fillStyle = C.ropeLit; ctx.beginPath(); ctx.ellipse(kx, wt + u * .035, u * .035, u * .028, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = C.ropeDark; ctx.lineWidth = Math.max(.8, u * .012); ctx.stroke(); return; } // the knot
  if (i === 6) return head(ctx, P, t, quiet, lw);
  if (i === 7) { armChain(true); drawChain(ctx, (J.shR.d + J.handR.d) / 2 < -.02, C); return; } // the sword arm: deltoid, biceps, the forearm's belly, one shape
  if (i === 8) { const dx = J.tip.x - J.handR.x, dy = J.tip.y - J.handR.y, L = Math.sqrt(dx * dx + dy * dy), g = POSE.great; if (g > .02) { energyBlade(ctx, J.handR, J.tip, u, g, quiet, t, 1.6); if (g < 1 && !quiet) { const f = g, px = J.handR.x + dx * f, py = J.handR.y + dy * f; ctx.fillStyle = SWORD_ENERGY.core; ctx.beginPath(); ctx.arc(px, py, u * .07, 0, TAU); ctx.fill(); } } // the great energy blade round the iron (its light running up it as it grows)
    ctx.save(); ctx.translate(J.handR.x, J.handR.y); ctx.rotate(Math.atan2(dy, dx)); cleaver(ctx, Math.max(u * .25, L / (1 + g * GREAT)), u * 1.35, quiet, SK === SWORD_SKINS.ghost ? 1 : 0);
    const hit = Math.max(Number(P.swing) || 0, Number(P.spin) || 0); if (hit > .82) { ctx.strokeStyle = "rgba(255,248,236," + (quiet ? .7 : hit).toFixed(3) + ")"; ctx.lineWidth = Math.max(1.5, u * .05); ctx.beginPath(); // the impact frame: a starburst where the edge struck
      for (let q = 0; q < 6; q++) { const a = q * TAU / 6 + .3, r0 = u * .12, r1 = u * (.3 + (q % 2) * .15) * hit; ctx.moveTo(L + Math.cos(a) * r0, Math.sin(a) * r0); ctx.lineTo(L + Math.cos(a) * r1, Math.sin(a) * r1); } ctx.stroke(); }
    ctx.restore(); fist(ctx, J.elR, J.handR, u, C, false); if (POSE.two) fist(ctx, J.elL, J.handL, u, C, false); }
}
const TMP = { x: 0, y: 0 }, CLOTH = { lag: 0 };
// Timing (pass 4): how long a cut's follow-through holds before the arm comes home (a power: higher holds longer, returns faster), and how
// far each kind of motion swings the beard and the cloth behind it.
const SNAP = Object.freeze({ hold: 2.4, swing: .12, turn: .3, kick: .22, fly: .32, air: .06, flick: .05 });
// A fist (closed round the grip, or empty): its back, four knuckles across it toward the wrist's line, the thumb over them.
function fist(ctx, el, h, u, C, far) { const dx = h.x - el.x, dy = h.y - el.y, m = Math.sqrt(dx * dx + dy * dy) || 1, a = Math.atan2(dy, dx), r = u * .052;
  ctx.save(); ctx.translate(h.x + dx / m * r * .5, h.y + dy / m * r * .5); ctx.rotate(a); ctx.fillStyle = far ? C.shade : C.skin; ctx.beginPath(); ctx.ellipse(0, 0, r * 1.15, r, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = far ? C.deep : C.shade; ctx.beginPath(); ctx.ellipse(r * .2, r * .3, r * .9, r * .6, 0, 0, TAU); ctx.fill(); ctx.fillStyle = far ? C.skin : C.lit; for (let q = 0; q < 4; q++) { ctx.beginPath(); ctx.arc(r * .75, -r * .6 + q * r * .4, r * .2, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = C.sinew; ctx.lineWidth = Math.max(.8, u * .016); ctx.beginPath(); ctx.ellipse(0, 0, r * 1.15, r, 0, -.4, 2.4); ctx.stroke(); ctx.restore(); }
// The knuckles of an empty fist (its shape is the arm's: chainPath).
function knuckles(ctx, el, h, u, C, far) { const dx = h.x - el.x, dy = h.y - el.y, m = Math.sqrt(dx * dx + dy * dy) || 1, r = u * LIMB.fist, a = Math.atan2(dy, dx), cx = h.x + dx / m * r * .5, cy = h.y + dy / m * r * .5, c = Math.cos(a), s = Math.sin(a);
  ctx.fillStyle = far ? C.skin : C.lit; ctx.beginPath(); for (let q = 0; q < 4; q++) { const lx = r * .7, ly = -r * .55 + q * r * .37, x = cx + lx * c - ly * s, y = cy + lx * s + ly * c; ctx.moveTo(x + r * .17, y); ctx.arc(x, y, r * .17, 0, TAU); } ctx.fill(); }
// Linen bound over a limb from a to b (the feet's wraps): undyed cloth, its shadow side stepped back from the light (no outline: the
// figure's own is round it).
function linen(ctx, a, b, w0, w1, far, C) { ctx.beginPath(); segSub(ctx, a, b, w0, w1, 1, .5, 0, 0); disc(ctx, b.x, b.y, w1 * U); ctx.fillStyle = far ? C.clothCool : C.clothDark; ctx.fill(); ctx.save(); ctx.clip();
  const r = (w0 + w1) * U * .5; ctx.beginPath(); segSub(ctx, a, b, w0, w1, 1, .5, LT.x * r, LT.y * r); disc(ctx, b.x + LT.x * r, b.y + LT.y * r, w1 * U); ctx.fillStyle = far ? C.clothDark : C.cloth; ctx.fill(); ctx.restore(); }
// How the hanging things (the beard, the locks, the wrap's falls, the rope's ends) stretch and lift with the body's rise and fall: trailing
// long as it springs up, lifting short as it drops (overlapping action; none with reduced motion).
const vScale = () => { const v = BEARD.vy; return v > 0 ? 1 + VLAG.up * v : Math.max(VLAG.min, 1 + VLAG.down * v); };
const VLAG = Object.freeze({ up: .12, down: .32, min: .62 });
// The open hand thrust out (the palm): fingers spread from it.
function openHand(ctx, el, h, u, C) { const a = Math.atan2(h.y - el.y, h.x - el.x); ctx.strokeStyle = C.skin; ctx.lineCap = "round"; ctx.lineWidth = Math.max(1.5, u * .028); ctx.beginPath();
  for (let q = 0; q < 5; q++) { const b = a + (q - 2) * .32, L = u * (q === 0 || q === 4 ? .08 : .11); ctx.moveTo(h.x, h.y); ctx.lineTo(h.x + Math.cos(b) * L, h.y + Math.sin(b) * L); } ctx.stroke(); ctx.fillStyle = C.lit; ctx.beginPath(); ctx.arc(h.x, h.y, u * .05, 0, TAU); ctx.fill(); }
const cg0 = (sw) => !!sw?.change?.on;
const POSE_DIR = () => (Math.sin(POSE.hips) >= 0 ? 1 : -1);
// A blade of light from `a` (the hand) to `b` (its point), `k` its strength, `wide` its breadth: a soft glow, a bright edge, a white core.
function energyBlade(ctx, a, b, u, k, quiet, t, wide = 1) {
  const dx = b.x - a.x, dy = b.y - a.y, L = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / L, ny = dx / L, w = u * .09 * wide * (quiet ? 1 : 1 + .08 * Math.sin(t * 17)), A = Math.max(0, Math.min(1, k));
  ctx.fillStyle = SWORD_ENERGY.glow + (.28 * A).toFixed(3) + ")"; ctx.beginPath(); ctx.moveTo(a.x + nx * w * 1.9, a.y + ny * w * 1.9); ctx.lineTo(b.x + nx * w * .6, b.y + ny * w * .6); ctx.lineTo(b.x + dx / L * w * 1.4, b.y + dy / L * w * 1.4); ctx.lineTo(b.x - nx * w * .6, b.y - ny * w * .6); ctx.lineTo(a.x - nx * w * 1.9, a.y - ny * w * 1.9); ctx.closePath(); ctx.fill();
  ctx.fillStyle = SWORD_ENERGY.glow + (.75 * A).toFixed(3) + ")"; ctx.beginPath(); ctx.moveTo(a.x + nx * w, a.y + ny * w); ctx.lineTo(b.x + nx * w * .3, b.y + ny * w * .3); ctx.lineTo(b.x + dx / L * w, b.y + dy / L * w); ctx.lineTo(b.x - nx * w * .3, b.y - ny * w * .3); ctx.lineTo(a.x - nx * w, a.y - ny * w); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = SWORD_ENERGY.core; ctx.globalAlpha *= A; ctx.lineWidth = Math.max(1, w * .5); ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); ctx.globalAlpha /= A || 1;
}
// The head (Tim, 2026-12-31: a barbarian-ascetic cyclops): a tall bald skull, ears, a heavy brow ridge over its one lidless eye, hard
// cheekbones; the beard full from below the ears, over the jaw and where a mouth would be (it has none), long to its chest in clumps,
// swinging behind its turns and blows (BEARD.lag). Grey locks hang behind. Shaded from the same ramps as the body.
const BEARD = { lag: 0, vy: 0 };
// The head's measures for the frame (the outline needs its skull before the head is drawn).
const HG = { hr: 0, hw: 0, fx: 0, fz: 1 };
function headGeom() { const yaw = POSE.chest * .6 + POSE.hips * .4; HG.fz = Math.cos(yaw); HG.fx = Math.sin(yaw); HG.hr = RIG.headR * U; HG.hw = HG.hr * (.86 + .14 * Math.abs(HG.fx)); }
// The skull: tall, a bald dome, the jaw broad under the beard (shifted ox, oy).
function skullPath(ctx, ox, oy) { const h = J.head, hr = HG.hr, hw = HG.hw, x = h.x + ox, y = h.y + oy; ctx.moveTo(x - hw, y + hr * .1); ctx.bezierCurveTo(x - hw * 1.02, y - hr * .9, x - hw * .6, y - hr * 1.42, x, y - hr * 1.42); ctx.bezierCurveTo(x + hw * .6, y - hr * 1.42, x + hw * 1.02, y - hr * .9, x + hw, y + hr * .1);
  ctx.quadraticCurveTo(x + hw * .95, y + hr * .85, x + HG.fx * hr * .2, y + hr * 1.05); ctx.quadraticCurveTo(x - hw * .95, y + hr * .85, x - hw, y + hr * .1); ctx.closePath(); }
function head(ctx, P, t, quiet, lw) {
  headGeom(); const C = SK, u = U, h = J.head, fz = HG.fz, fx = HG.fx, hr = HG.hr, wind = (quiet ? 0 : Math.sin(t * 2.4) * .03) + BEARD.lag, dw = POSE_DIR(), vs = vScale();
  const lightL = RIG.light.x < 0, sx = lightL ? 1 : -1;
  ctx.lineWidth = Math.max(.8, u * .018); // the grey locks behind (first: they hang at the back of the head)
  for (let i = 0; i < 5; i++) { const lx = h.x - fx * hr * .65 + (i - 2) * hr * .22, ly = h.y - hr * .15; ctx.strokeStyle = i % 2 ? C.hairDark : C.hair; ctx.beginPath(); ctx.moveTo(lx, ly); ctx.quadraticCurveTo(lx - fx * hr * .4 - wind * u * dw, ly + hr * 1.2, lx - fx * hr * .55 - wind * u * 1.5 * dw, ly + hr * 2.1 * vs + Math.abs(i - 2) * hr * .1); ctx.stroke(); }
  const hw = HG.hw, fxo = h.x + fx * hr * .55, wide = Math.max(.25, fz), face = fz > -.25;
  // its ears, at the skull's sides (the one on the far side hidden as it turns)
  for (const sd of SIDES) { const vis = face ? 1 - Math.max(0, sd * fx) * .9 : 1; if (vis < .2) continue; const ex = h.x + sd * hw * .96 - fx * hr * .25, ey = h.y + hr * .05; ctx.fillStyle = sd === sx ? C.shade : C.skin; ctx.beginPath(); ctx.ellipse(ex, ey, hr * .16 * vis, hr * .27, sd * .15, 0, TAU); ctx.fill(); ctx.strokeStyle = C.sinew; ctx.lineWidth = Math.max(.7, u * .012); ctx.stroke(); ctx.fillStyle = C.deep; ctx.beginPath(); ctx.ellipse(ex - sd * hr * .02, ey + hr * .02, hr * .07 * vis, hr * .14, 0, 0, TAU); ctx.fill(); }
  // the skull: tall, a bald dome, the jaw broad under the beard
  ctx.beginPath(); skullPath(ctx, 0, 0); ctx.fillStyle = C.skin; ctx.fill(); ctx.save(); ctx.clip();
  ctx.fillStyle = C.shade; ctx.beginPath(); ctx.ellipse(h.x + sx * hw * .55, h.y - hr * .1, hw * .6, hr * 1.4, 0, 0, TAU); ctx.fill(); ctx.fillStyle = C.deep; ctx.beginPath(); ctx.ellipse(h.x + sx * hw * .95, h.y, hw * .3, hr * 1.4, 0, 0, TAU); ctx.fill(); // the far side in shade
  ctx.fillStyle = C.lit; ctx.beginPath(); ctx.ellipse(h.x - sx * hw * .3, h.y - hr * .95, hw * .45, hr * .32, -.3 * sx, 0, TAU); ctx.fill(); ctx.fillStyle = C.hi; ctx.beginPath(); ctx.ellipse(h.x - sx * hw * .38, h.y - hr * 1.05, hw * .2, hr * .1, -.3 * sx, 0, TAU); ctx.fill(); // the light on its crown
  ctx.restore(); // (its outline is the figure's own: silhouette)
  ctx.save(); ctx.beginPath(); ctx.rect(h.x + (sx > 0 ? hw * .3 : -hr * 3 - hw * .3), h.y - hr * 2, hr * 3, hr * 4); ctx.clip(); ctx.translate(-sx * u * .012, 0); ctx.beginPath(); skullPath(ctx, 0, 0); ctx.strokeStyle = C.rim; ctx.globalAlpha *= RIM.a; ctx.lineWidth = Math.max(.8, u * .014); ctx.stroke(); ctx.restore(); // its rim
  const ey = h.y - hr * .12;
  if (face) { // the eye's socket, deep under the brow; the cheekbones; the eye; the brow's heavy shelf over it
    ctx.fillStyle = C.deep; ctx.beginPath(); ctx.ellipse(fxo, ey + hr * .04, hr * .64 * wide, hr * .46, 0, 0, TAU); ctx.fill();
    for (const sd of SIDES) { const lit = sd === -sx; ctx.fillStyle = lit ? C.lit : C.skin; ctx.beginPath(); ctx.ellipse(fxo + sd * hr * .62 * wide, ey + hr * .42, hr * .22 * wide, hr * .12, sd * -.35, 0, TAU); ctx.fill(); ctx.fillStyle = C.shade; ctx.beginPath(); ctx.ellipse(fxo + sd * hr * .5 * wide, ey + hr * .6, hr * .18 * wide, hr * .08, sd * -.35, 0, TAU); ctx.fill(); }
    ctx.fillStyle = SWORD_INK.eye; ctx.beginPath(); ctx.ellipse(fxo, ey, hr * .48 * wide, hr * .3, 0, 0, TAU); ctx.fill(); ctx.fillStyle = "rgba(90,70,140,.35)"; ctx.beginPath(); ctx.ellipse(fxo, ey - hr * .12, hr * .44 * wide, hr * .16, 0, 0, TAU); ctx.fill(); // the white, shaded under the brow
    ctx.fillStyle = SWORD_INK.iris; ctx.beginPath(); ctx.ellipse(fxo + fx * hr * .1, ey, hr * .21 * wide, hr * .21, 0, 0, TAU); ctx.fill(); ctx.fillStyle = "#b48cff"; ctx.beginPath(); ctx.ellipse(fxo + fx * hr * .1, ey + hr * .06, hr * .13 * wide, hr * .1, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = SWORD_INK.pupil; ctx.beginPath(); ctx.ellipse(fxo + fx * hr * .12, ey, hr * .07 * wide, hr * .15, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,.9)"; ctx.beginPath(); ctx.arc(fxo - hr * .1 * wide, ey - hr * .1, hr * .055, 0, TAU); ctx.fill(); // its glint
    ctx.strokeStyle = C.sinew; ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(fxo, ey, hr * .48 * wide, hr * .3, 0, 0, TAU); ctx.stroke();
    const roar = (Number(P.roar) || 0) * hr * .12, bw = hr * .78 * wide, by = ey - hr * .3 - roar * .4; // the brow: a heavy ridge, lowered in a heavy blow
    ctx.fillStyle = C.shade; ctx.beginPath(); ctx.moveTo(fxo - bw, by + hr * .12); ctx.quadraticCurveTo(fxo - bw * .5, by - hr * .26 - roar, fxo, by - hr * .12 + roar); ctx.quadraticCurveTo(fxo + bw * .5, by - hr * .26 - roar, fxo + bw, by + hr * .12); ctx.quadraticCurveTo(fxo + bw * .5, by + roar * .5, fxo, by + hr * .08 + roar); ctx.quadraticCurveTo(fxo - bw * .5, by + roar * .5, fxo - bw, by + hr * .12); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = C.lit; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(fxo - bw * .9, by + hr * .02); ctx.quadraticCurveTo(fxo - bw * .5, by - hr * .22 - roar, fxo - bw * .05, by - hr * .1 + roar); ctx.stroke(); // the light along its top
    ctx.strokeStyle = C.sinew; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(fxo - bw, by + hr * .12); ctx.quadraticCurveTo(fxo - bw * .5, by + roar * .5, fxo, by + hr * .08 + roar); ctx.quadraticCurveTo(fxo + bw * .5, by + roar * .5, fxo + bw, by + hr * .12); ctx.stroke(); }
  // the beard: full from below the ears, over the jaw and the mouth (none), long, in five clumps, swung behind its moves
  const bt = h.y + hr * .05, bl = hr * 3.4 * vs, sw0 = wind * u * dw, cxb = face ? fxo - fx * hr * .1 : h.x - fx * hr * .5, half = hw * (face ? 1 : .9);
  const beard = () => { ctx.beginPath(); ctx.moveTo(cxb - half, bt); ctx.quadraticCurveTo(cxb - half * 1.05, bt + hr * .7, cxb - half * .8 - sw0 * .3, bt + bl * .45);
    for (let q = 0; q < 5; q++) { const f0 = q / 5, f1 = (q + 1) / 5, x0 = -half * .8 + half * 1.6 * f0, x1 = -half * .8 + half * 1.6 * f1, tip = bl * (1 - Math.abs(q - 2) * .14), sway = sw0 * (.5 + .5 * tip / bl) + (quiet ? 0 : Math.sin(t * 2 + q) * u * .01);
      ctx.quadraticCurveTo(cxb + x0 + (x1 - x0) * .2 - sway * .5, bt + tip * .8, cxb + (x0 + x1) / 2 - sway, bt + tip); ctx.quadraticCurveTo(cxb + x0 + (x1 - x0) * .8 - sway * .5, bt + tip * .8, cxb + x1 - sway * .3, bt + bl * (.45 + .1 * Math.sin(q))); }
    ctx.quadraticCurveTo(cxb + half * 1.05, bt + hr * .7, cxb + half, bt); ctx.quadraticCurveTo(cxb + half * .7, bt + hr * .35, cxb + half * .45 * wide, ey + hr * .62); ctx.quadraticCurveTo(cxb, ey + hr * .7, cxb - half * .45 * wide, ey + hr * .62); ctx.quadraticCurveTo(cxb - half * .7, bt + hr * .35, cxb - half, bt); ctx.closePath(); };
  if (face || Math.abs(fx) > .3) { beard(); ctx.fillStyle = C.hair; ctx.fill(); ctx.save(); beard(); ctx.clip();
    ctx.fillStyle = C.hairDark; ctx.beginPath(); ctx.ellipse(cxb + sx * half * .7, bt + bl * .5, half * .55, bl * .7, 0, 0, TAU); ctx.fill(); // its far side in shade
    ctx.lineWidth = Math.max(.8, u * .016); for (let q = 0; q < 9; q++) { const x = cxb - half * .85 + half * 1.7 * q / 8, tip = bl * (.75 - Math.abs(q - 4) * .06); ctx.strokeStyle = q % 3 === 1 ? C.hairLit : C.hairDark; ctx.beginPath(); ctx.moveTo(x, bt + hr * .3); ctx.quadraticCurveTo(x - sw0 * .3, bt + tip * .5, x - sw0 * .9 + (q - 4) * u * .004, bt + tip); ctx.stroke(); } // its locks
    ctx.fillStyle = C.hairLit; ctx.beginPath(); ctx.ellipse(cxb - sx * half * .45, bt + hr * .45, half * .3, hr * .22, 0, 0, TAU); ctx.fill(); ctx.restore(); // the light on it
    beard(); ctx.strokeStyle = C.hairDark; ctx.lineWidth = Math.max(.8, u * .016); ctx.stroke(); }
}
// The blade's trail: its tip's arc over the last part of the turn or the swing (the same rig, re-posed a little back in time, its tip only).
function trail(ctx, P, t, quiet) {
  if (quiet) return; const turn = Number(P.turn), swing = Number(P.swing) || 0; if (!(turn >= 0 && turn < 1) && !(swing > .05)) return;
  // (pass 5) a tapered ribbon of the tip's arc: wide and bright where the edge is now, thinning and fading behind it; its hot core along the edge
  const k = turn >= 0 && turn < 1 ? Math.sin(Math.PI * turn) : swing, n = TRAIL_N - 1; const t0 = P.turn, s0 = P.swing; // (restored below: the pose is the fight's)
  for (let i = 0; i <= n; i++) { if (turn >= 0 && turn < 1) P.turn = Math.max(0, turn - i * .045); else P.swing = Math.min(1, swing + i * .09); posed(P, t, quiet, false); skeleton(t, quiet); TX[i] = J.tip.x; TY[i] = J.tip.y; HX[i] = J.handR.x + (J.tip.x - J.handR.x) * .55; HY[i] = J.handR.y + (J.tip.y - J.handR.y) * .55; }
  P.turn = t0; P.swing = s0;
  ctx.fillStyle = SWORD_INK.trail + (.32 * k).toFixed(3) + ")"; ctx.beginPath(); ctx.moveTo(TX[0], TY[0]); for (let i = 1; i <= n; i++) ctx.lineTo(TX[i], TY[i]); for (let i = n; i >= 0; i--) { const f = 1 - i / n; ctx.lineTo(TX[i] + (HX[i] - TX[i]) * f * .9, TY[i] + (HY[i] - TY[i]) * f * .9); } ctx.closePath(); ctx.fill();
  ctx.strokeStyle = SWORD_INK.trail + (.9 * k).toFixed(3) + ")"; ctx.lineWidth = Math.max(1.2, U * .035); ctx.beginPath(); ctx.moveTo(TX[0], TY[0]); for (let i = 1; i <= Math.min(n, 3); i++) ctx.lineTo(TX[i], TY[i]); ctx.stroke();
}
const TRAIL_N = 7, TX = new Float32Array(TRAIL_N), TY = new Float32Array(TRAIL_N), HX = new Float32Array(TRAIL_N), HY = new Float32Array(TRAIL_N);

const REST_POSE = Object.freeze({ blade: .6, lift: 0, lean: 0, swing: 0, spin: 0, crouch: 0, dir: 1, trail: 0, walk: 0, turn: -1, twist: 0, step: 0, roar: 0, hover: 0, great: 0, fours: 0, cork: -1, off: 0, offSwing: 0, air: 0, palm: 0, knee: 0, kick: 0 });
// How high it goes (its own units, x `u`): life II's hover at 1, the float's and a leap's; its bob's pace (radians a second).
const LIFT = Object.freeze({ hover: .5, leap: 1.25, bobRate: 1.7 });

// ------------------------------------------------------------------------------------------------ motion (pass 7, Tim 2026-12-31: "all
// the movements when he's jumping and lunging, it looks a little bit weird"). The fight sets the pose's keys; this shapes the leaps and
// lunges between them from the move's phase and clock and the timing table (nothing stored, the timings and what the moves do
// unchanged): a crouch before every spring, the feet held on the floor while the legs straighten (no lift-off from a standing pose),
// the rise eased out and the fall eased in with a beat of hang between, the legs tucked in the air, a squash on landing that recovers,
// the dive eased into and out of its lie, and the vertical speed (`vy`) that the beard, locks, rope and cloth lag behind.
// LEAP: `push` the share of the rise the feet stay down while the legs straighten; `tuck` how long the legs take to draw up; `land` the
// landing's squash (seconds), its crouch and forward lean; `hang` the lift at the top; the flying knee's push, arc and knee drive (s);
// the palm leap's push share; the float's dip share of its wind-up; the dive's lie in and out (s); the lunge's crouch.
const LEAP = Object.freeze({ push: .24, tuck: .4, land: .42, landCrouch: .62, landLean: .3, hang: .05, flyPush: .1, flyArc: .1, flyKnee: .12, palmPush: .3, floatDip: .5, tiltIn: .12, tiltOut: .2, lungeCrouch: .45, burstIn: .6 });
const MP_DEF = Object.freeze({ ...REST_POSE, turnT: 0, turnLen: .46, slam: 0, tuck: 0, vy: 0, tilt: -1, split: 0 }), MP = { ...MP_DEF };
const cl01 = (k) => Math.max(0, Math.min(1, Number(k) || 0));
function landAt(M, k, dir) { if (k >= 1) return; const b = Math.sin(Math.PI * cl01(k)); M.crouch = Math.max(M.crouch, LEAP.landCrouch * b); M.lean += LEAP.landLean * b * dir; M.vy = Math.min(M.vy, -Math.max(0, 1 - k * 3)); }
function motion(sw, P, quiet) {
  const M = Object.assign(MP, MP_DEF, P), id = sw?.id; if (!id) return M;
  const t = Number(sw.t) || 0, ph = sw.phase, L = LEAP, dir = M.dir < 0 ? -1 : 1;
  switch (id) {
    case "kneedrop": { const Kd = S.kneedrop;
      if (ph === "windup") { const e = ease(cl01(t / Kd.windup)); M.crouch = e; M.twist = Math.min(M.twist, -.35 * e); }
      else if (ph === "rise") { const k = cl01(t / Kd.rise), push = cl01(k / L.push), e = ease(push); M.crouch = 1 - e; M.air *= e; M.tuck = ease(cl01((k - L.push) / L.tuck)); M.lift = Math.max(M.lift, .8 * Math.sin(Math.PI * push)); M.vy = Math.cos(k * Math.PI / 2); }
      else if (ph === "tele") { const k = cl01(t / Kd.tele); M.air += L.hang * Math.sin(Math.PI * k); M.tuck = 1; M.vy = .25 - .5 * k; }
      else if (ph === "drop") { const k = cl01(t / Kd.drop); M.tuck = 1 - ease(k); M.vy = -1; }
      else if (ph === "recover") { M.slam = ease(cl01(M.slam)); M.crouch = M.slam; landAt(M, t / L.land, dir); }
      break; }
    case "flyknee": { const Fk = S.flyknee;
      if (ph === "windup") M.crouch = .7 * ease(cl01(t / Fk.windup));
      else if (ph === "dash") { const k = cl01(t / Fk.dash), e = ease(cl01(t / L.flyPush)); M.crouch = .7 * (1 - e); M.air = (.45 + L.flyArc * Math.sin(Math.PI * k)) * e; M.knee = ease(cl01(t / L.flyKnee)); M.vy = .5 * Math.cos(Math.PI * k); }
      else if (ph === "recover") landAt(M, t / L.land, dir);
      break; }
    case "flyhouse": { const Fh = S.flyhouse;
      if (ph === "windup") M.crouch = .7 * ease(cl01(t / Fh.windup));
      else if (ph === "dash") { const k = cl01(t / Fh.dash), e = ease(cl01(k / .15)); M.crouch = .7 * (1 - e); M.air *= e; M.tuck = .7 * Math.sin(Math.PI * k); M.vy = Math.cos(Math.PI * k); }
      else if (ph === "recover") landAt(M, t / L.land, dir);
      break; }
    case "palm": { const Pa = S.palm;
      if (ph === "windup") M.crouch = .8 * ease(cl01(t / Pa.windup));
      else if (ph === "leap") { const k = cl01(t / Pa.leap), push = cl01(k / L.palmPush), e = ease(push); M.crouch = .8 * (1 - e); M.air = (1 - (1 - k) * (1 - k)) * e; M.tuck = ease(cl01((k - L.palmPush) / .5)); M.vy = 1 - k; }
      else if (ph === "tele") { M.air = 1 + L.hang * Math.sin(Math.PI * cl01(t / Pa.tele)); M.tuck = 1; }
      else if (ph === "fall") { const k = cl01(t / Pa.fall); M.air = 1 - k * k; M.tuck = 1 - ease(k); M.vy = -.3 - .7 * k; }
      else if (ph === "recover") landAt(M, t / L.land, dir);
      break; }
    case "float": { const Fl = S.float, base = sw.half ? 0 : S.calm.hover;
      if (ph === "windup") { const k = cl01(t / Fl.windup), up = ease(cl01((k - L.floatDip * .6) / (1 - L.floatDip * .6))); M.crouch = .45 * Math.sin(Math.PI * cl01(k / L.floatDip)); M.hover = Math.max(base, up); M.tuck = .5 * up; M.vy = up > 0 ? 1 - k : 0; }
      else if (ph === "air") M.tuck = .5;
      else if (ph === "land") { const k = cl01(t / Fl.land); M.hover = Math.max(0, 1 - k * k); M.tuck = .5 * (1 - ease(k)); M.vy = -k; }
      else if (ph === "recover") landAt(M, t / L.land, dir);
      break; }
    case "lunge": if (ph === "windup") M.crouch = Math.max(M.crouch, L.lungeCrouch * ease(cl01(t / S.lunge.windup))); else if (ph === "dash") { M.step = 1; M.split = 1; M.crouch = Math.max(M.crouch, .35); } else if (ph === "beat") M.split = Math.max(0, 1 - t / .2); break; // the dash a long stride, the back leg out behind
    case "burst": if (ph === "windup") M.crouch = .7 * ease(cl01(t / (S.burst.windup * L.burstIn))); else if (ph === "dash") { M.step = 1; M.split = 1; M.crouch = Math.max(M.crouch, .3); } else if (ph === "recover") M.split = Math.max(0, 1 - t / .2); break;
    case "dive": if (ph === "dive") M.tilt = cl01(t / L.tiltIn); else if (ph === "recover") { M.tilt = 1 - cl01(t / L.tiltOut); landAt(M, t / L.land, dir); } break;
  }
  if (quiet) M.vy = 0;
  return M;
}

// Its marks in world space (s pixels a tile): every telegraph, then what it set loose. `e` the Watcher, `F` its fight.
export function drawSwordMarks(ctx, e, F, s, now, quiet, page) {
  const sw = F?.sw; if (!sw) return; const x = (e.x + .5) * s, y = (e.y + .45) * s, pulse = quiet ? 1 : .6 + .4 * Math.abs(Math.sin(now / 110));
  ctx.save(); ctx.lineCap = "round";
  const T = sw.t;
  switch (sw.id) {
    case "lunge": { const L = S.lunge;
      if (sw.phase === "windup") { telegraphPoint(ctx, sw.ax * s, sw.ay * s, s, T / L.windup); break; }
      if (sw.phase === "beat") { if (!sw.h1) ringMark(ctx, x, y, L.r1 * s, s, Math.min(1, T / L.beat)); else if (!sw.h2) ringMark(ctx, x, y, L.r2 * s, s, Math.min(1, (T - L.beat) / L.gap2)); } break; }
    case "beams": if (sw.phase === "windup") fanMark(ctx, x, y, Math.atan2(sw.ay * s - y, sw.ax * s - x), s, T / S.beams.windup); break;
    case "clap": if (sw.phase === "windup") ringMark(ctx, x, y, s * .8, s, T / S.clap.windup); break;
    case "blades": if (sw.phase === "windup") { ctx.strokeStyle = SWORD_INK.ghost + (.6 * pulse).toFixed(3) + ")"; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.arc(x, y, S.blades.ring * s, 0, TAU); ctx.stroke(); } break;
    case "cross": if (sw.phase === "tele") { const L = S.cross.length / 2 * s, k = Math.min(1, T / S.cross.telegraph), ux = Math.cos(sw.a), uy = Math.sin(sw.a); lineMark(ctx, sw.ax * s - ux * L, sw.ay * s - uy * L, sw.ax * s + ux * L, sw.ay * s + uy * L, S.cross.width * s, s, k); lineMark(ctx, sw.ax * s + uy * L, sw.ay * s - ux * L, sw.ax * s - uy * L, sw.ay * s + ux * L, S.cross.width * s, s, k); } break;
    case "sunder": if (sw.phase === "tele") { const U = S.sunder, k = Math.min(1, T / U.telegraph); for (let i = 0; i < sw.ln; i++) { const ux = Math.cos(sw.lines[i]), uy = Math.sin(sw.lines[i]); lineMark(ctx, sw.bx * s + ux * U.inner * s, sw.by * s + uy * U.inner * s, sw.bx * s + ux * U.reach * s, sw.by * s + uy * U.reach * s, U.width * s, s, k); } } break;
    case "feint": { const Fe = S.feint;
      if (sw.phase === "windup") { const a = sw.pose.dir > 0 ? 0 : Math.PI; ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, Fe.reach * s, a - .7, a + .7); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      if (sw.phase === "thrust") { const dx = sw.ax * s - x, dy = sw.ay * s - y, m = Math.sqrt(dx * dx + dy * dy) || 1; lineMark(ctx, x, y, x + dx / m * Fe.len * s, y + dy / m * Fe.len * s, Fe.width * s, s, Math.min(1, T / Fe.thrust)); } break; }
    case "stance": { const St = S.stance; if (sw.phase === "hold") { ctx.setLineDash(DASH_ON); ctx.strokeStyle = SWORD_INK.ghost + ".55)"; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.arc(x, y, St.r * s, 0, TAU); ctx.stroke(); ctx.setLineDash(DASH_OFF); }
      if (sw.phase === "tell") ringMark(ctx, x, y, St.r * s, s, Math.min(1, T / St.tell)); break; }
    case "whirl": { const Wh = S.whirl; if (sw.phase === "dash") telegraphPoint(ctx, sw.ax * s, sw.ay * s, s, Math.min(1, T / Wh.dash));
      if (sw.phase === "tell") { ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, Wh.r * s, sw.a - Wh.arc / 2, sw.a + Wh.arc / 2); ctx.closePath(); ctx.fill(); ctx.stroke(); } break; }
    // life II's and III's own telegraphs (F.px, F.py: where she is now)
    case "echo": if (sw.phase === "windup") coneMark(ctx, x, y, sw.a, S.echo.r * s, S.echo.arc, s, T / S.echo.windup); break;
    case "great": { const G = S.great; if (sw.phase === "tele") { const dx = sw.ax * s - x, dy = sw.ay * s - y, m = Math.sqrt(dx * dx + dy * dy) || 1, ux = dx / m, uy = dy / m, k = Math.min(1, T / G.tele);
        if (sw.cnt % 2 === 0) lineMark(ctx, x, y, x + ux * G.vReach * s, y + uy * G.vReach * s, G.vWidth * s, s, k); // the downward slash: its beam's line, right across
        else { const h = G.hSpan / 2 * s, ox = x + ux * s, oy = y + uy * s; lineMark(ctx, ox - uy * h, oy + ux * h, ox + uy * h, oy - ux * h, G.hWidth * s, s, k); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); // the level slash: its line, and arrows the way it will travel
          for (let i = -2; i <= 2; i++) { const bx = ox - uy * i * s * 3, by = oy + ux * i * s * 3; ctx.moveTo(bx, by); ctx.lineTo(bx + ux * s * 1.4, by + uy * s * 1.4); ctx.lineTo(bx + ux * s * .9 - uy * s * .35, by + uy * s * .9 + ux * s * .35); } ctx.stroke(); } } break; }
    case "dive": if (sw.phase === "windup" && Number.isFinite(F.px)) { const dx = F.px * s - x, dy = F.py * s - y, m = Math.sqrt(dx * dx + dy * dy) || 1, L = m + S.dive.past * s; lineMark(ctx, x, y, x + dx / m * L, y + dy / m * L, s * 1.6, s, T / S.dive.windup); } break; // the way it will dive, past her
    case "burst": if (sw.phase === "windup" && Number.isFinite(F.px)) telegraphPoint(ctx, F.px * s, F.py * s, s, T / S.burst.windup); break;
    case "palm": if (sw.phase === "tele") { const dx = sw.ax * s - x, dy = sw.ay * s - y, m = Math.sqrt(dx * dx + dy * dy) || 1; lineMark(ctx, x, y - s * .6, x + dx / m * S.palm.len * s, y + dy / m * S.palm.len * s, S.palm.width * s, s, T / S.palm.tele); } break;
    case "throw": if (sw.phase === "windup" && Number.isFinite(F.px)) { const dx = F.px * s - x, dy = F.py * s - y, m = Math.sqrt(dx * dx + dy * dy) || 1; lineMark(ctx, x, y, x + dx / m * S.throw.reach * s, y + dy / m * S.throw.reach * s, S.throw.width * s, s, T / S.throw.windup); } break;
    case "dual": if (sw.phase === "cuts" || sw.phase === "windup") coneMark(ctx, x, y, sw.a, S.dual.r * s, S.dual.arc, s, sw.phase === "cuts" ? T / S.dual.each : 0); break;
    // its legs
    case "knee": if (sw.phase === "windup") coneMark(ctx, x, y, sw.a, S.knee.r * s, S.knee.arc, s, T / S.knee.windup); break;
    case "flyknee": if (sw.phase === "windup" && Number.isFinite(F.px)) { const dx = F.px * s - x, dy = F.py * s - y, m = Math.sqrt(dx * dx + dy * dy) || 1, L = Math.min(S.flyknee.len * s, m + S.flyknee.past * s); lineMark(ctx, x, y, x + dx / m * L, y + dy / m * L, S.flyknee.touch * 2 * s, s, T / S.flyknee.windup); } break;
    case "kneedrop": if (sw.phase === "rise" || sw.phase === "tele" || sw.phase === "drop") { const K2 = S.kneedrop, k = sw.phase === "rise" ? T / (K2.rise + K2.tele) : sw.phase === "tele" ? (K2.rise + T) / (K2.rise + K2.tele) : 1; const R = sw.kv === "rubble" ? K2.r * K2.rubble.localR : K2.r; ringMark(ctx, sw.ax * s, sw.ay * s, R * s, s, k);
        if (sw.kv === "rubble") { const Rb = K2.rubble; for (let i = 0; i < Rb.count; i++) { const a = rubbleAngle(sw.a, i, Rb.count), ux = Math.cos(a), uy = Math.sin(a); ctx.globalAlpha *= .7; lineMark(ctx, sw.ax * s + ux * R * s, sw.ay * s + uy * R * s, sw.ax * s + ux * Rb.reach * s, sw.ay * s + uy * Rb.reach * s, Rb.r * 1.3 * s, s, k * .5); ctx.globalAlpha /= .7; } } } // the rubble's lines, shown as it springs
      else if (sw.phase === "recover") landing(ctx, x, y, s, sw.t / S.kneedrop.recover, sw.kv === "rubble", quiet); break;
    case "roundhouse": if (sw.phase === "windup" || (sw.phase === "kick" && !sw.h1)) coneMark(ctx, x, y, sw.a, S.roundhouse.r * s, S.roundhouse.arc, s, sw.phase === "windup" ? T / S.roundhouse.windup * .7 : .7 + .3 * T / (S.roundhouse.spin * S.roundhouse.at)); break;
    case "flyhouse": if (sw.phase === "windup" && Number.isFinite(F.px)) telegraphPoint(ctx, F.px * s, F.py * s, s, T / S.flyhouse.windup); else if (sw.phase === "dash") ringMark(ctx, sw.ax * s, sw.ay * s, S.flyhouse.r * s, s, T / S.flyhouse.dash); break;
    case "plant": if (sw.phase === "windup") { ringMark(ctx, x, y, S.plant.ring * s, s, T / S.plant.windup); if (page) for (let ry = page.y0 + page.rule - 1 + .82; ry < page.y1 - page.foot + 1; ry += page.rule) { ctx.strokeStyle = DANGER.fill; ctx.lineWidth = Math.max(1, s * .2); ctx.beginPath(); ctx.moveTo(page.x0 * s, ry * s); ctx.lineTo((page.x1 + 1) * s, ry * s); ctx.stroke(); } } break;
  }
  // what it set loose
  for (const q of sw.beams) { if (!q.on) continue; const a = Math.atan2(q.dy, q.dx), hang = q.hang > 0 && !q.ret, glow = hang ? pulse : 1;
    if (q.kind === "sword") { ctx.save(); ctx.translate(q.x * s, q.y * s - s * .5); ctx.rotate(quiet ? a : a + q.t * 14); EA.x = -s * .7; EA.y = 0; EB.x = s * .7; EB.y = 0; energyBlade(ctx, EA, EB, s * 1.3, 1, quiet, now / 1000); ctx.restore(); continue; } // a thrown energy blade, turning
    ctx.save(); ctx.translate(q.x * s, q.y * s); ctx.rotate(q.ret ? a + Math.PI : a); ctx.strokeStyle = hang ? DANGER.hex : SWORD_INK.trail + ".85)"; ctx.lineWidth = Math.max(2, s * .16 * glow); ctx.beginPath(); ctx.arc(-s * .35, 0, s * .55, -1.1, 1.1); ctx.stroke();
    ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .05); ctx.stroke(); ctx.restore(); }
  for (let i = 0; i < 2; i++) { const q = sw.rings[i]; if (!q.on) continue; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(2, S.clap.width * s * .7); ctx.beginPath(); ctx.arc(q.x * s, q.y * s, q.r * s, 0, TAU); ctx.stroke(); ctx.strokeStyle = i ? SWORD_INK.ghost + ".6)" : SWORD_INK.trail + ".6)"; ctx.lineWidth = Math.max(1, s * .05); ctx.stroke(); }
  if (sw.rings[0].on && sw.rings[1].on && sw.rings[0].dir < 0) { const r = (sw.rings[0].r + sw.rings[1].r) / 2; ctx.fillStyle = DANGER.fill; ctx.beginPath(); ctx.arc(sw.rings[0].x * s, sw.rings[0].y * s, (r + S.clap.burst) * s, 0, TAU); ctx.arc(sw.rings[0].x * s, sw.rings[0].y * s, Math.max(0, r - S.clap.burst) * s, 0, TAU, true); ctx.fill("evenodd"); } // where they will meet
  if (sw.burst.on) { const B = sw.burst, k = Math.max(0, B.left / S.clap.burstLife); ctx.fillStyle = `rgba(255,236,250,${(.65 * k).toFixed(3)})`; ctx.beginPath(); ctx.arc(B.x * s, B.y * s, (B.r + S.clap.burst) * s, 0, TAU); ctx.arc(B.x * s, B.y * s, Math.max(0, B.r - S.clap.burst) * s, 0, TAU, true); ctx.fill("evenodd"); }
  for (const q of sw.blades) { if (!q.on) continue; const M = q.mode ? S.blades[q.mode] : null, k = M ? Math.min(1, q.t / M.tele) : 0, fade = Math.min(1, q.life / 1.2);
    if (q.mode === "spin") ringMark(ctx, q.x * s, q.y * s, M.r * s, s, k);
    else if (M) { const dx = q.ax - q.x, dy = q.ay - q.y, m = Math.sqrt(dx * dx + dy * dy) || 1; lineMark(ctx, q.x * s, q.y * s, (q.x + dx / m * M.len) * s, (q.y + dy / m * M.len) * s, M.width * s, s, k); }
    const ang = q.stuck > 0 ? Math.PI / 2 : q.mode === "spin" ? q.t * 14 : q.mode ? Math.atan2(q.ay - q.y, q.ax - q.x) : q.a;
    ctx.fillStyle = "rgba(40,24,80," + (.22 * fade).toFixed(3) + ")"; ctx.beginPath(); ctx.ellipse(q.x * s, q.y * s + s * .1, s * .45, s * .13, 0, 0, TAU); ctx.fill(); // where it hovers
    const hover = q.stuck > 0 ? s * .6 : s * (.45 + (quiet ? 0 : Math.sin(now / 260 + q.a) * .08));
    ctx.save(); ctx.translate(q.x * s, q.y * s - hover); ctx.rotate(ang); cleaver(ctx, s * 1.4, s * 1.2, quiet, fade); ctx.restore(); }
  // the change: while it rises, the wave's ring shown round it and closing on where it will be let go; then the wave itself
  const cg = sw.change, Wv = sw.wave, Ch = S.change;
  if (cg?.on && !cg.out) { const k = Math.min(1, cg.t / Ch.rise); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.setLineDash(DASH_ON); ctx.beginPath(); ctx.arc(x, y, Ch.reach * s * (1 - .85 * k), 0, TAU); ctx.stroke(); ctx.setLineDash(DASH_OFF);
    ctx.fillStyle = DANGER.fill; ctx.beginPath(); ctx.arc(x, y, Ch.width * s * 1.5, 0, TAU); ctx.fill(); }
  if (Wv?.on) { const a = Math.max(.25, 1 - Wv.r / Ch.reach); ctx.strokeStyle = SWORD_ENERGY.glow + ((quiet ? .4 : .55) * a).toFixed(3) + ")"; ctx.lineWidth = Math.max(3, Ch.width * s * 1.6); ctx.beginPath(); ctx.arc(Wv.x * s, Wv.y * s, Wv.r * s, 0, TAU); ctx.stroke();
    ctx.strokeStyle = quiet ? SWORD_ENERGY.edge : SWORD_ENERGY.core; ctx.lineWidth = Math.max(1.5, Ch.width * s * .4); ctx.stroke(); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .05); ctx.stroke(); }
  // the after-images (its own body in violet light) and what they will cut
  for (const q of sw.ghosts || NONE) { if (!q.on) continue; const fade = q.t > q.hitAt ? Math.max(0, 1 - (q.t - q.hitAt) / S.ghost.fade) : Math.min(1, q.t / .12);
    if (q.kind === "slash") { if (q.locked && q.t < q.hitAt) coneMark(ctx, q.tx * s, q.ty * s, q.a, q.r * s, q.arc, s, (q.t - q.aimAt) / Math.max(.01, q.hitAt - q.aimAt));
      if (!(Math.abs(now - (CV_SEEN.get(e) ?? -1e9)) < CV_SEEN_MS)) ghostBody(ctx, q.x * s, (q.y + .37) * s, (Number(e.scale) || 1.6) * s, now, quiet, fade, q.dir, q.t >= q.hitAt ? 1 - fade : 0, q.t < q.hitAt ? .8 : -.2, 0);
      if (q.t >= q.hitAt && !quiet) { ctx.strokeStyle = SWORD_ENERGY.glow + (.8 * fade).toFixed(3) + ")"; ctx.lineWidth = Math.max(2, s * .22 * fade); ctx.beginPath(); ctx.arc(q.x * s, q.y * s, q.r * s * .85, q.a - q.arc / 2, q.a + q.arc / 2); ctx.stroke(); } continue; } // its cut, a moment
    const ux = Math.cos(q.a), uy = Math.sin(q.a); if (q.t < q.aimAt) lineMark(ctx, q.fx * s, q.fy * s, q.ax * s, q.ay * s, q.width * s, s, q.t / q.aimAt);
    else { ctx.strokeStyle = SWORD_ENERGY.glow + (.45 * fade).toFixed(3) + ")"; ctx.lineWidth = Math.max(2, q.width * s * .8); ctx.beginPath(); ctx.moveTo(q.fx * s, q.fy * s); ctx.lineTo(q.x * s, q.y * s); ctx.stroke(); }
    ctx.save(); ctx.translate(q.x * s, q.y * s - s * .5); ctx.rotate(q.a); cleaver(ctx, s * 1.5, s * 1.3, quiet, fade); ctx.restore(); void ux; void uy; }
  // the knee drop's rubble, flying out (Close View stands the stones up as cards: captureSwordGhosts)
  if (!(Math.abs(now - (CV_SEEN.get(e) ?? -1e9)) < CV_SEEN_MS)) for (const q of sw.rubble || NONE) { if (!q.on) continue; const Rb = S.kneedrop.rubble, h = Rb.arc * Math.sin(Math.PI * q.d / Rb.reach);
    ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(q.x * s, q.y * s, s * .22, s * .08, 0, 0, TAU); ctx.fill(); stoneAt(ctx, q.x * s, (q.y - h) * s, s, q.a + q.d * 3, 1); }
  // the energy beams
  for (const q of sw.arcs || NONE) { if (!q.on) continue; const x0 = q.x * s, y0 = q.y * s;
    if (q.kind === "v") { const hx = x0 + q.ux * q.d * s, hy = y0 + q.uy * q.d * s; beamStroke(ctx, x0, y0, hx, hy, q.width * s, 1, quiet); ctx.fillStyle = SWORD_ENERGY.core; ctx.beginPath(); ctx.arc(hx, hy, q.width * s * .32, 0, TAU); ctx.fill(); ctx.strokeStyle = SWORD_ENERGY.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.stroke(); } // its head, running out
    else if (q.kind === "h") { const cx = x0 + q.ux * q.d * s, cy = y0 + q.uy * q.d * s, h = q.span / 2 * s; beamStroke(ctx, cx - q.uy * h, cy + q.ux * h, cx + q.uy * h, cy - q.ux * h, q.width * s, 1, quiet); }
    else { const k = Math.max(0, q.life / Math.max(.01, S.palm.flash)); beamStroke(ctx, x0, y0 - (q.d ? 0 : s * .6), x0 + q.ux * q.reach * s, y0 + q.uy * q.reach * s, q.width * s, k, quiet); } }
  // the streaks: the cut's line in the air, then bursting from its end back to its start (calm with reduced motion: they fade, no flash)
  const Sk = S.streak;
  for (const q of sw.streaks || NONE) { if (!q.on) continue; let done = -1; for (let i = 0; i < Sk.bursts; i++) if (streakBurstAt(i) <= q.t) done = i;
    const left = done + 1 < Sk.bursts; if (left) { streakPoint(q, done + 1, SPT); const a = Math.min(1, q.t / Sk.tele); ctx.strokeStyle = DANGER.fill; ctx.lineWidth = Math.max(2, Sk.r * 2 * s); ctx.beginPath(); ctx.moveTo(SPT.x * s, SPT.y * s); ctx.lineTo(q.ax * s, q.ay * s); ctx.stroke();
      ctx.strokeStyle = SWORD_ENERGY.glow + ".55)"; ctx.lineWidth = Math.max(2, s * .5); ctx.stroke(); // the streak itself: the light the cut left in the air
      ctx.strokeStyle = quiet ? SWORD_ENERGY.edge : SWORD_ENERGY.hot + (.6 + .4 * pulse * a).toFixed(3) + ")"; ctx.lineWidth = Math.max(1.5, s * .14); ctx.stroke(); } // what has yet to burst, glowing (steady with reduced motion)
    for (let i = 0; i <= done; i++) { const age = q.t - streakBurstAt(i), k = Math.max(0, 1 - age / BURST_LIFE); if (k <= 0) continue; streakPoint(q, i, SPT);
      if (quiet) { ctx.fillStyle = SWORD_ENERGY.glow + (.35 * k).toFixed(3) + ")"; ctx.beginPath(); ctx.arc(SPT.x * s, SPT.y * s, Sk.r * s * .8, 0, TAU); ctx.fill(); continue; }
      ctx.fillStyle = SWORD_ENERGY.hot + (.85 * k).toFixed(3) + ")"; ctx.beginPath(); ctx.arc(SPT.x * s, SPT.y * s, Sk.r * s * (1.2 - .5 * k), 0, TAU); ctx.fill();
      ctx.strokeStyle = SWORD_ENERGY.edge; ctx.lineWidth = Math.max(1, s * .08 * k); ctx.beginPath(); ctx.arc(SPT.x * s, SPT.y * s, Sk.r * s * (1.5 - .4 * k), 0, TAU); ctx.stroke(); } }
  if (sw.waves.on && page) { const Wv = sw.waves; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(2, s * .22); ctx.beginPath();
    for (let ry = page.y0 + page.rule - 1 + .82; ry < page.y1 - page.foot + 1; ry += page.rule) for (const sg of SIDES) { const hx = (Wv.x + sg * Wv.r) * s; ctx.moveTo(hx - sg * s * .9, ry * s); ctx.lineTo(hx, ry * s); } ctx.stroke(); }
  ctx.restore();
}
const SIDES = Object.freeze([-1, 1]), DASH_ON = [6, 5], DASH_OFF = [], NONE = Object.freeze([]), SPT = { x: 0, y: 0 }, EA = { x: 0, y: 0 }, EB = { x: 0, y: 0 }, BURST_LIFE = .28;
// An arc about to be cut: its wedge, and its edge closing as the blow comes.
function coneMark(ctx, x, y, a, r, arc, s, k) { k = Math.max(0, Math.min(1, k)); ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, a - arc / 2, a + arc / 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = DANGER.hex; ctx.lineWidth = Math.max(1, s * .08); ctx.beginPath(); ctx.arc(x, y, r * k, a - arc / 2, a + arc / 2); ctx.stroke(); }
// An energy beam from (ax, ay) to (bx, by), `w` wide, at strength `k`: its glow, its edge, its core (no flicker with reduced motion).
function beamStroke(ctx, ax, ay, bx, by, w, k, quiet) { if (k <= 0) return; const A = quiet ? Math.min(.7, k) : k;
  ctx.strokeStyle = SWORD_ENERGY.glow + (.22 * A).toFixed(3) + ")"; ctx.lineWidth = Math.max(3, w * 1.25); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  ctx.strokeStyle = SWORD_ENERGY.edge; ctx.globalAlpha *= A; ctx.lineWidth = Math.max(2, w * .5); ctx.stroke(); ctx.strokeStyle = SWORD_ENERGY.core; ctx.lineWidth = Math.max(1, w * .2); ctx.stroke(); ctx.globalAlpha /= A; }
// An after-image's body: the Swordsman's rig in violet light at (k, b), `u` its unit, `a` its strength; `swing` its cut, `lift` its blade, `hov` how high.
const GHOST_POSE = { blade: .6, lift: 0, lean: 0, swing: 0, spin: 0, crouch: 0, dir: 1, trail: 0, walk: 0, turn: -1, twist: 0, step: 0, roar: 0, hover: 0, great: 0, fours: 0, cork: -1, off: 0, offSwing: 0, air: 0, palm: 0 };
const GHOST_F = { life: 3, sw: { pose: GHOST_POSE, rest: 0, half: true } };
function ghostBody(ctx, k, b, u, now, quiet, a, dir, swing, lift, hov) {
  if (a <= .01) return; const P = GHOST_POSE; P.dir = dir < 0 ? -1 : 1; P.swing = swing; P.lift = lift; P.twist = swing > 0 ? 1 - swing : -.8; P.lean = .4 * P.dir; P.hover = hov; P.step = swing;
  drawSwordsman(ctx, k, b, u, GHOST_F, now / 1000, quiet, false, a);
}
// Close View (Tim, 2026-12-31: the Swordsman the same 2D figure in both views): each slash after-image stood upright on a card of its own
// (close-view.ts captureActor), its feet where Standard View draws them, translucent with its glowing edge. One spec a slot, made once
// (the fight's own pool is the cap), so nothing is allocated a frame. `shots`: Close View's projected-shot capture (null: Standard View).
const GHOST_CARD = Object.freeze({ height: 4.6, alpha: 1 });
const GHOST_SLOTS = Array.from({ length: S.caps.ghosts }, () => { const g = { q: null, u: 1, now: 0, quiet: false, fade: 0, spec: null };
  g.spec = { source: null, x: 0, y: 0, height: GHOST_CARD.height, spriteScale: 1, solid: true, look: false,
    draw: (c, unit) => { const q = g.q; if (q) ghostBody(c, q.x * unit, (q.y + .37) * unit, g.u * unit, g.now, g.quiet, g.fade * GHOST_CARD.alpha, q.dir, q.t >= q.hitAt ? 1 - g.fade : 0, q.t < q.hitAt ? .8 : -.2, 0); },
    sample: () => null }; return g; });
const STONE_SLOTS = Array.from({ length: S.caps.rubble }, () => { const g = { q: null, spec: null };
  g.spec = { source: null, x: 0, y: 0, lift: 0, height: .7, spriteScale: .5, solid: true, look: false, draw: (c, unit) => { const q = g.q; if (q) stoneAt(c, q.x * unit, q.y * unit - unit * .2, unit, q.a + q.d * 3, 1.3); }, sample: () => null }; return g; });
export function captureSwordGhosts(enemies, now, quiet, shots) {
  if (!shots?.captureActor) return 0; let n = 0;
  for (const e of enemies || NONE) { const F = e?.watcherFight, sw = F?.sw; if (!e.watcherBoss || e.dead || !sw?.ghosts || !(F.life >= 3) || F.breath) continue; CV_SEEN.set(e, now);
    for (const q of sw.ghosts) { if (!q.on || q.kind !== "slash" || n >= GHOST_SLOTS.length) continue; const fade = q.t > q.hitAt ? Math.max(0, 1 - (q.t - q.hitAt) / S.ghost.fade) : Math.min(1, q.t / .12); if (fade <= .01) continue;
      const g = GHOST_SLOTS[n++], sc = Number(e.scale) || 1.6; g.q = q; g.u = sc; g.now = now; g.quiet = quiet; g.fade = fade; g.spec.source = q; g.spec.x = q.x; g.spec.y = q.y + .37; g.spec.spriteScale = sc; shots.captureActor(g.spec); }
    let m = 0; const Rb = S.kneedrop.rubble; for (const q of sw.rubble || NONE) { if (!q.on || m >= STONE_SLOTS.length) continue; const st = STONE_SLOTS[m++]; st.q = q; st.spec.source = q; st.spec.x = q.x; st.spec.y = q.y; st.spec.lift = Rb.arc * Math.sin(Math.PI * q.d / Rb.reach); shots.captureActor(st.spec); } }
  return n;
}
// A stone of the rubble at (x, y), `s` a tile, turned `a`: a rough lit and shaded lump of the floor's stone.
const STONE = Object.freeze({ lit: "#d8cfbf", mid: "#9d917f", dark: "#5c5246", edge: "#2e2822" });
function stoneAt(ctx, x, y, s, a, k) { const r = s * .2 * k, c = Math.cos(a), sn = Math.sin(a); ctx.beginPath();
  for (let i = 0; i < 6; i++) { const t = i * TAU / 6, rr = r * (i % 2 ? .78 : 1.05), px = Math.cos(t) * rr, py = Math.sin(t) * rr * .8; i ? ctx.lineTo(x + px * c - py * sn, y + px * sn + py * c) : ctx.moveTo(x + px * c - py * sn, y + px * sn + py * c); }
  ctx.closePath(); ctx.fillStyle = STONE.mid; ctx.fill(); ctx.strokeStyle = STONE.edge; ctx.lineWidth = Math.max(1, s * .03); ctx.stroke();
  ctx.fillStyle = STONE.lit; ctx.beginPath(); ctx.moveTo(x - r * .7, y - r * .2); ctx.lineTo(x - r * .1, y - r * .75); ctx.lineTo(x + r * .45, y - r * .45); ctx.lineTo(x - r * .05, y - r * .05); ctx.closePath(); ctx.fill();
  ctx.fillStyle = STONE.dark; ctx.beginPath(); ctx.moveTo(x + r * .1, y + r * .15); ctx.lineTo(x + r * .8, y + r * .05); ctx.lineTo(x + r * .3, y + r * .7); ctx.closePath(); ctx.fill(); }
// The knee drop's landing (`k` 0..1 of its recovery): the floor cracked out from the knee, a ring of dust thrown out and settling; with
// the rubble, wider cracks. Calm with reduced motion (the cracks only, no spreading ring).
function landing(ctx, x, y, s, k, rubble, quiet) { k = Math.max(0, Math.min(1, k)); const a = 1 - k;
  ctx.strokeStyle = "rgba(40,30,24," + (.75 * a + .1).toFixed(3) + ")"; ctx.lineWidth = Math.max(1, s * .07); ctx.beginPath();
  for (let i = 0; i < 9; i++) { const t = i * TAU / 9 + .4 * Math.sin(i * 3.1), r0 = s * .25, r1 = s * (rubble ? 1.5 : 1.15) * (.7 + .3 * Math.sin(i * 1.7 + 1)); ctx.moveTo(x + Math.cos(t) * r0, y + Math.sin(t) * r0 * .6); ctx.lineTo(x + Math.cos(t + .15) * (r0 + r1) * .55, y + Math.sin(t + .15) * (r0 + r1) * .55 * .6); ctx.lineTo(x + Math.cos(t) * r1, y + Math.sin(t) * r1 * .6); } ctx.stroke();
  ctx.fillStyle = "rgba(30,22,18," + (.45 * a).toFixed(3) + ")"; ctx.beginPath(); ctx.ellipse(x, y, s * .55, s * .28, 0, 0, TAU); ctx.fill(); // the dent the knee left
  if (k < .18 && !quiet) { const f = 1 - k / .18; ctx.fillStyle = "rgba(255,246,230," + (.8 * f).toFixed(3) + ")"; ctx.beginPath(); ctx.ellipse(x, y, s * (1.6 - .8 * f), s * (.8 - .4 * f), 0, 0, TAU); ctx.fill(); } // the instant of impact
  if (quiet) return; const R = s * (.6 + 2.2 * Math.sqrt(k)); ctx.strokeStyle = "rgba(226,214,196," + (.55 * a * a).toFixed(3) + ")"; ctx.lineWidth = Math.max(2, s * (.5 - .35 * k)); ctx.beginPath(); ctx.ellipse(x, y, R, R * .55, 0, 0, TAU); ctx.stroke(); // the dust thrown out, settling
  ctx.fillStyle = "rgba(226,214,196," + (.3 * a * a).toFixed(3) + ")"; for (let i = 0; i < 10; i++) { const t = i * TAU / 10 + .2, rr = R * (.8 + .25 * Math.sin(i * 2.7)); ctx.beginPath(); ctx.arc(x + Math.cos(t) * rr, y + Math.sin(t) * rr * .55 - s * .25 * k, s * (.18 + .12 * Math.sin(i)), 0, TAU); ctx.fill(); } }
// A point it is about to land on: a closing ring and a cross.
function telegraphPoint(ctx, x, y, s, k) { k = Math.max(0, Math.min(1, k)); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.arc(x, y, s * (1.2 - .6 * k), 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - s * .4, y); ctx.lineTo(x + s * .4, y); ctx.moveTo(x, y - s * .4); ctx.lineTo(x, y + s * .4); ctx.stroke(); }
// A disc about to be struck: filled, its edge, and a ring closing on its edge as the blow comes.
function ringMark(ctx, x, y, r, s, k) { k = Math.max(0, Math.min(1, k)); ctx.fillStyle = DANGER.fill; ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke(); ctx.strokeStyle = DANGER.hex; ctx.beginPath(); ctx.arc(x, y, r * k, 0, TAU); ctx.stroke(); }
// A line about to be cut: its band, and its edge thickening as the blow comes.
function lineMark(ctx, ax, ay, bx, by, w, s, k) { ctx.strokeStyle = DANGER.fill; ctx.lineWidth = Math.max(2, w); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .06 + Math.max(0, Math.min(1, k)) * s * .2); ctx.stroke(); }
// The fan the beams will fly along.
function fanMark(ctx, x, y, a, s, k) { const B = S.beams, n = B.count[1], L = s * 4; ctx.strokeStyle = DANGER.fill; ctx.lineWidth = Math.max(2, B.width * s); ctx.beginPath(); for (let i = 0; i < n; i++) { const b = a + (i - (n - 1) / 2) * B.spread; ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(b) * L, y + Math.sin(b) * L); } ctx.stroke(); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, s * .05 + Math.max(0, Math.min(1, k)) * s * .12); ctx.stroke(); }
