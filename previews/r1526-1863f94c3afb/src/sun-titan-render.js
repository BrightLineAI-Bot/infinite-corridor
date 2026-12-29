// The Sun Titan in Standard View (Tim, 2026-12-06): a proud golden lion, red at its mane's roots, its spine and its tail's burning tuft,
// and where its head should be the sun. Come out of its dark it is void-touched for a while: black shading and smoke over the gold. Its
// pride (the lionesses) share the body, smaller, with a red lioness head and the void on them always.
// The look (Tim, 2026-12-29: "threatening and beautiful", not cartoonish): a heavy, muscled lion drawn with one key light (up and ahead,
// the sun it carries) on one shading ramp (SUN_LOOK.hide): lit shoulders and chest, the haunch and belly falling into shade, a rim of
// light along the back and down the legs' fronts, its own head's glow bouncing warm on its neck and chest. Its head is a lion's face of
// white-hot light (SUN_FACE: brow, burning slit eyes, muzzle, a jaw that opens on the furnace inside) framed by a mane of flame-locks in
// three layers (SUN_MANE) that wraps the neck and shoulders, trails as it moves and swells as it charges, with a corona of rays and a
// halo behind. Thin umber outlines, not black ones; ember veins under the hide that brighten as it charges.
// Its ground: fires, fang marks in the air, launched bite marks, small suns, standing crescents, eruptions' warning glows and bursts; its
// darkness over everything (drawSunDark); the Nova Lion's flame from the Wayfarer; the HUD's void icon.
// Pure drawing: it reads the pose contract (sun-titan.ts) and the pools, keeps no state, and allocates nothing per frame beyond canvas calls
// (gradients). The outline is one seamless silhouette: the body's parts are filled a little larger in the outline colour first.
import { SUN, SUN_ECHO, sunHeading, sunDarkLevel, sunVoidStacks } from "./sun-titan.js?v=r1526-1863f94c3afb";
import { CRIPPLE } from "./cripple.js?v=r1526-1863f94c3afb";

const TAU = Math.PI * 2, DEG = Math.PI / 180;
// Tim's colours: mostly golden yellow, red accents; the orb white-gold; void black-violet. (Close View reads these: close-view-beast-sun.ts.)
export const SUN_ART = Object.freeze({
  gold: "#eab53a", goldLight: "#f8d36e", goldDeep: "#c9861f", goldFar: "#b8791d", belly: "#fbe3a2", outline: "#3b1606",
  red: "#c4261c", redDeep: "#8e1410", ember: "#ff7a1c", flame: "#ffb02e", flameHot: "#fff1b0",
  core: "#fffdf0", orb: "#ffe680", coronaGold: "#ffcf3a", coronaRed: "#e8401c", penumbra: "rgba(255,190,70,",
  voidInk: "rgba(14,6,22,", voidSmoke: "rgba(30,14,44,", voidRim: "#7a3cff",
  dark: "rgba(5,3,9,", darkEdge: "rgba(40,18,70,",
});
const A = SUN_ART;
// Its drawn shape (presentation only; tiles at the Titan's own scale as a world beast, 1.89: 1.4 × the boss form's 1.35; `u` the drawing's
// unit at that scale, in tiles; `lioness` hers at her own scale). `len` the body, `legs` their length, `depth` the chest's,
// `orb` the head's radius (the fallen sun's disc), `flares` the corona's rays and `reach` their length, `tail` its sweep.
export const SUN_SHAPE = Object.freeze({ base: 1.89, u: .8, lioness: .58, len: 2.5, legs: 1.0, depth: .9, waist: .62, haunch: .8, orb: .44, flares: 18, reach: .72, ruff: 10, tail: 1.5, stride: 9, lift: .16, smoke: 7, breathBlobs: 12 });
const S = SUN_SHAPE;
// The poses' body offsets (tiles; facing right): head forward/up, body drop, front and back leg spread, tail raise. Read by sunPoseAt.
export const SUN_POSES = Object.freeze({
  rest: Object.freeze({ hx: 0, hy: 0, drop: 0, front: 0, back: 0, tail: 0, head: 1 }),
  crouch: Object.freeze({ hx: -.1, hy: .25, drop: .32, front: .25, back: -.15, tail: .4, head: 1 }),
  biteWind: Object.freeze({ hx: -.35, hy: -.1, drop: .2, front: .2, back: -.1, tail: .3, head: 1 }),
  bite: Object.freeze({ hx: .45, hy: .45, drop: .1, front: .45, back: -.35, tail: -.2, head: 1.05 }),
  fangWind: Object.freeze({ hx: -.25, hy: -.35, drop: .05, front: 0, back: 0, tail: .2, head: 1.05 }),
  fang: Object.freeze({ hx: .35, hy: .1, drop: 0, front: .25, back: -.1, tail: 0, head: 1.1 }),
  orbsWind: Object.freeze({ hx: -.05, hy: -.55, drop: -.05, front: -.1, back: .05, tail: .3, head: 1.25 }),
  orbs: Object.freeze({ hx: .1, hy: -.45, drop: 0, front: 0, back: 0, tail: .2, head: 1.3 }),
  lashWind: Object.freeze({ hx: -.15, hy: .1, drop: .15, front: .1, back: -.1, tail: 1, head: 1 }),
  lash: Object.freeze({ hx: .1, hy: 0, drop: .05, front: .15, back: -.15, tail: -1, head: 1 }),
  breathWind: Object.freeze({ hx: -.2, hy: -.2, drop: .1, front: .05, back: 0, tail: .3, head: 1.2 }),
  breath: Object.freeze({ hx: .3, hy: .25, drop: .15, front: .25, back: -.1, tail: .1, head: 1.15 }),
  cometWind: Object.freeze({ hx: .1, hy: .35, drop: .38, front: .3, back: -.25, tail: .6, head: 1.2 }),
  comet: Object.freeze({ hx: .45, hy: .2, drop: .2, front: .6, back: -.6, tail: -.4, head: 1.2 }),
  pounceWind: Object.freeze({ hx: .05, hy: .4, drop: .45, front: .2, back: -.05, tail: .8, head: 1 }),
  pounce: Object.freeze({ hx: .45, hy: -.1, drop: -.05, front: .75, back: -.7, tail: -.5, head: 1.1 }),
  land: Object.freeze({ hx: .2, hy: .35, drop: .3, front: .45, back: -.4, tail: .5, head: 1.1 }),
  darkWind: Object.freeze({ hx: 0, hy: .3, drop: .15, front: .1, back: 0, tail: -.3, head: .8 }),
  vanish: Object.freeze({ hx: 0, hy: .35, drop: .25, front: .1, back: 0, tail: -.4, head: .6 }),
  emerge: Object.freeze({ hx: .15, hy: -.4, drop: -.1, front: .1, back: 0, tail: .7, head: 1.25 }),
  eruptWind: Object.freeze({ hx: -.1, hy: -.5, drop: 0, front: -.05, back: .05, tail: .5, head: 1.2 }),
  plunge: Object.freeze({ hx: .55, hy: 1.15, drop: .3, front: .35, back: -.2, tail: .9, head: 1.15 }),
  hop: Object.freeze({ hx: .25, hy: -.15, drop: -.05, front: .55, back: -.55, tail: .6, head: 1 }),
  recover: Object.freeze({ hx: 0, hy: .1, drop: .08, front: .05, back: 0, tail: .1, head: 1 }),
});
// The pose of a lioness, from her attack's phase (she has no pose contract of her own).
const LIONESS_POSE = (e) => { const s = e.pack; if (!s?.attack) return "rest"; if (s.phase === "windup") return s.attack === "leapSlam" ? "pounceWind" : "biteWind"; return s.attack === "leapSlam" ? "pounce" : "bite"; };

// ---------------------------------------------------------------- the look (Tim, 2026-12-29)
// One ramp for the hide (highlight, light, mid, shade, core shadow) under one key light (up and ahead), a darker one for the far legs;
// the outline umber, not black; the rim and bounce lights; the dorsal red and the ember veins; the face's ramp (white-hot at the eyes to
// amber at its edges) and its features; the mane's three layers, each a ramp from its roots to its tips; the halo and rays behind.
// Alphas ride on globalAlpha so no colour string is built per frame.
export const SUN_LOOK = Object.freeze({
  hide: Object.freeze(["#ffd47a", "#eea53c", "#c9782a", "#8c4418", "#4a1e0a"]),
  far: Object.freeze(["#b8782e", "#8e5220", "#683414", "#3a1808"]),
  ink: "#2b120a", rim: "rgba(255,236,180,1)", bounce: "rgba(255,150,56,.55)", bounce0: "rgba(255,150,56,0)",
  form: Object.freeze(["rgba(60,22,6,0)", "rgba(60,22,6,0)", "rgba(60,22,6,.45)", "rgba(110,52,18,.25)"]), formAt: Object.freeze([0, .66, .9, 1]),
  belly: Object.freeze(["rgba(255,228,168,0)", "rgba(255,228,168,0)", "rgba(255,222,150,.3)", "rgba(255,222,150,.12)"]), bellyAt: Object.freeze([0, .45, .78, 1]),
  crease: "rgba(58,20,6,1)", sheen: "rgba(255,230,160,.78)", sheen0: "rgba(255,232,170,0)",
  dorsal: "#8e1a10", dorsalDeep: "#5a0c08", vein: "#ff8a2a", veinDark: "#6e140c", tailTip: "#8e1a10",
  paw: "#6a3415", toe: "rgba(40,14,4,1)", claw: "#f6e7c8",
  face: Object.freeze(["#fffbea", "#ffe39a", "#f0a444", "#a84e18"]), faceAt: Object.freeze([0, .34, .72, 1]),
  feature: "#9a4612", featureDeep: "#5e1e06", eye: "#fffff4", eyeGlow: "rgba(255,190,80,.95)", eyeGlow0: "rgba(255,120,30,0)", shade: "rgba(120,40,8,.5)", shade0: "rgba(120,40,8,0)", pad0: "rgba(255,240,200,0)",
  nose: "#6e2a0c", mouth: "#2a0605", furnace: "rgba(255,214,120,1)", furnaceMid: "rgba(255,110,30,.9)", furnace0: "rgba(120,16,6,1)", fang: "#fff3d6",
  maneBack: Object.freeze(["#f8922e", "#b8321a", "#4a0a06"]), maneMid: Object.freeze(["#ffcc66", "#ea6a26", "#8e1c10"]), maneFront: Object.freeze(["#ffe8b0", "#ffad48", "#d0581e"]),
  maneMass: Object.freeze(["#ffc456", "#ec7424", "#a82a16", "#4e0c08"]), maneMassAt: Object.freeze([0, .38, .72, 1]), deadMass: Object.freeze(["#5a1e0e", "#3e140a", "#2a0c08", "#140604"]),
  halo: "rgba(255,170,70,.5)", halo0: "rgba(255,170,70,0)", core: "rgba(255,236,160,.75)", core0: "rgba(255,190,90,0)", ray: "rgba(255,236,170,.9)", ray0: "rgba(255,236,170,0)",
  dead: Object.freeze(["#8a3c16", "#5a2010", "#34120a", "#1a0806"]), deadMane: Object.freeze(["#5a1e0e", "#33100a", "#1a0806"]), deadEmber: "#ff6a24",
  voidA: "rgba(14,6,22,.9)", voidB: "rgba(14,6,22,.45)", voidC: "rgba(14,6,22,.12)", voidLeg: "#1a0c22",
});
const LK = SUN_LOOK;
// How far its jaw hangs open in each pose (0 shut .. 1 gaping): the read of its moves, presentation only.
export const SUN_JAW = Object.freeze({ biteWind: .3, bite: 1, fangWind: .4, fang: .85, orbsWind: .9, orbs: .6, lashWind: .25, lash: .35, breathWind: .45, breath: 1, cometWind: .35, comet: .6,
  pounceWind: .3, pounce: .75, land: .55, darkWind: .2, emerge: .85, eruptWind: .7, plunge: .95, hop: .2 });
// The mane: a solid mass (`mass`, its outline about the head's point, in face units) from the crown behind the head, down the back of
// the neck over the withers to the shoulder and in a bib before the chest, and over it flame-locks rooted round an ellipse (`center`,
// `root` radii), swept from `from` degrees through the back `span` degrees; their lengths along that sweep (`len`, interpolated). Layers
// back to front, each `n` locks, `len` and `w` (width at the root, a share of its length), `root` (its ellipse's share), `off` (half a
// step: the gaps of the layer behind). The front ruff lies over the face's back edge. `bend` how far the locks sweep back, `lag` the
// more they trail as it moves, `flick` their flicker; the corona's `rays` (from `rayIn`, `rayLen` long) and the `halo`; `low` the share
// of locks and rays drawn at low quality.
export const SUN_MANE = Object.freeze({
  mass: Object.freeze([.08, -.36, -.2, -.5, -.56, -.46, -.86, -.24, -1.02, .12, -.96, .5, -.7, .8, -.32, .9, .02, .74, .22, .46, .2, .2]),
  center: Object.freeze([-.36, .16]), root: Object.freeze([.48, .56]), from: -70, span: 225, len: Object.freeze([.42, .62, .74, .78, .56]),
  layers: Object.freeze([Object.freeze({ n: 18, len: 1, w: .2, root: 1, off: 0 }), Object.freeze({ n: 16, len: .72, w: .22, root: .78, off: .5 })]),
  ruff: Object.freeze({ n: 13, len: .4, w: .24, center: Object.freeze([.06, .0]), root: Object.freeze([.26, .3]), from: -104, span: 186 }),
  flow: Object.freeze([-.9, .44]), follow: .5, curl: .22,
  bend: .45, lag: .6, flick: .1, halo: 1.5, core: .78, low: .6,
});
// The face (facing right, its own unit SUN_FACE.size × u, y down, about the head's point): the skull's outline (crown, brow, the stop,
// the nose's bridge and tip, the lip, the cheek), the lower jaw (turning about `hinge` by `open` radians fully open), the eye's
// socket and slit (x, y, half length, half height, tilt), the nose leather, the upper and lower fangs (x, y, length).
export const SUN_FACE = Object.freeze({
  size: 1.0,
  skull: Object.freeze([-.26, -.08, -.22, -.25, -.08, -.35, .1, -.355, .25, -.3, .32, -.225, .46, -.2, .6, -.15, .685, -.1, .715, -.02, .7, .06, .68, .13, .6, .19, .42, .205, .24, .19, .06, .21, -.14, .16, -.25, .05]),
  jaw: Object.freeze([-.04, .12, .3, .18, .54, .19, .58, .235, .5, .285, .22, .295, -.08, .22]),
  hinge: Object.freeze([-.05, .1]), open: .6,
  socket: Object.freeze([.22, -.17, .075, .034]), eye: Object.freeze([.228, -.172, .066, .018, -.16]),
  brow: Object.freeze([.06, -.21, .2, -.28, .34, -.2]), bridge: Object.freeze([-.06, -.33, .2, -.33, .31, -.23, .49, -.185, .68, -.11]),
  nose: Object.freeze([.6, -.145, .715, -.075, .705, .025, .63, .005]), lip: Object.freeze([.7, .05, .67, .15, .54, .18, .38, .2, .25, .17]),
  cheek: Object.freeze([.02, .08, .34]), muzzle: Object.freeze([.52, .07, .16, .085]), snarl: Object.freeze([.38, -.2, .06]),
  fangUp: Object.freeze([.56, .17, .12]), fangLow: Object.freeze([.49, .2, .09]), mouth: Object.freeze([.68, .12]),
});

// ---------------------------------------------------------------- the body
// The drawing's frame (tiles of the unit `u`; facing right; y down; the ground at 0): high withers over a deep chest, a tucked waist with a
// loose belly behind it, a heavy round haunch; thick legs jointed at the elbow and wrist (the knee and hock behind), solved to big paws; a
// thick neck under the mane. The lioness has the same frame, leaner and lower, and a red lioness head of her own (Tim, 2026-12-07).
// `back` the topline rump to withers, `under` the underline chest to buttock (the neck is laid between them from the head); `fore` and
// `hind` the leg segments, `foreW` / `hindW` their widths at each joint, `foreB` / `hindB` each segment's muscle (back, front) at its
// belly; `top` / `throat` where the neck meets the head. `k` scales the shared muscle detail (SUN_DETAIL) to the frame.
export const SUN_FRAME = Object.freeze({
  lion: Object.freeze({
    back: [[-1.4, -1.28], [-1.36, -1.64], [-1.12, -1.9], [-.66, -1.9], [-.18, -1.86], [.28, -1.98], [.62, -2.16]],
    under: [[1.2, -1.66], [1.2, -1.18], [.94, -.86], [.42, -.88], [-.08, -1.02], [-.5, -.98], [-.88, -1.02], [-1.28, -1.06]],
    shoulder: [.62, -1.44], hip: [-.94, -1.52], head: [1.56, -2.22], tail: [-1.3, -1.74], top: [-.42, -.2], throat: [-.08, .34],
    fore: [.62, .66, .16], hind: [.62, .62, .42], foreW: [.66, .46, .3, .28], hindW: [.74, .44, .24, .22], foreB: [.12, .05, .03, .08, 0, 0], hindB: [.12, .1, .1, .03, 0, 0],
    paw: [.3, .13], tailW: [.17, .065], tailLen: 1.5, k: [1, 1],
    muscle: Object.freeze({ shoulder: [.62, -1.6, .46, .52], haunch: [-.86, -1.58, .5, .5] }), mass: Object.freeze({ haunch: [.86, .36, .12, .1], arm: [.5, .36, .12, .04] }),
  }),
  lioness: Object.freeze({
    back: [[-1.18, -1.2], [-1.14, -1.42], [-.96, -1.6], [-.56, -1.6], [-.14, -1.53], [.26, -1.6], [.56, -1.74]],
    under: [[.98, -1.36], [.96, -1.02], [.74, -.82], [.34, -.84], [-.06, -.94], [-.42, -.92], [-.74, -.96], [-1.08, -.98]],
    shoulder: [.54, -1.22], hip: [-.82, -1.3], head: [1.3, -1.86], tail: [-1.12, -1.5], top: [-.16, -.12], throat: [.08, .18],
    fore: [.52, .54, .13], hind: [.52, .5, .36], foreW: [.44, .3, .18, .18], hindW: [.54, .32, .16, .15], foreB: [.08, .03, .02, .05, 0, 0], hindB: [.09, .07, .06, .02, 0, 0],
    paw: [.19, .09], tailW: [.12, .05], tailLen: 1.35, k: [.88, .84],
    muscle: Object.freeze({ shoulder: [.55, -1.32, .36, .4], haunch: [-.76, -1.34, .4, .4] }), mass: Object.freeze({ haunch: [.66, .28, .09, .07], arm: [.38, .28, .09, .03] }),
  }),
});
// The muscle detail laid over the body (in the lion's frame; `k` scales it to the lioness): soft lit masses (x, y, rx, ry: the shoulder,
// the barrel, the haunch), the creases between them (x0, y0, cx, cy, x1, y1, strength: the scapula's back edge, the elbow, the ribs, the
// flank's hollow before the thigh, the belly), the sheen along the lit ridges, and the ember veins under the hide (the lion only).
export const SUN_DETAIL = Object.freeze({
  masses: Object.freeze([Object.freeze([.66, -1.6, .5, .5]), Object.freeze([.0, -1.5, .5, .4]), Object.freeze([-.94, -1.58, .5, .48])]),
  creases: Object.freeze([
    Object.freeze([.3, -1.66, .2, -1.38, .4, -1.08, .4]), Object.freeze([-.5, -1.6, -.64, -1.36, -.6, -1.06, .4]), Object.freeze([.5, -.94, .1, -1.06, -.44, -1.02, .25]),
  ]),
  sheens: Object.freeze([Object.freeze([.3, -1.86, .58, -1.78, .78, -1.46]), Object.freeze([-1.3, -1.66, -1.08, -1.84, -.76, -1.8]), Object.freeze([1.0, -1.6, 1.1, -1.36, 1.02, -1.1])]),
  veins: Object.freeze([
    Object.freeze([-.04, -1.82, -.12, -1.62, -.06, -1.44]), Object.freeze([-.26, -1.84, -.34, -1.66, -.28, -1.5]), Object.freeze([-1.06, -1.86, -1.14, -1.7, -1.08, -1.54]),
  ]),
});
const D = SUN_DETAIL;
// The lioness's head (Tim, 2026-12-07: a real lioness head, red, no mane; a deeper red toward a dark muzzle; a jaw that opens to bite).
const LIONESS_HEAD = Object.freeze({ r: .299, muzzle: [.299, .081, .218, .149], jaw: [.23, .196, .196, .086], ear: .161, eye: [.092, -.057, .046], nose: [.437, .034, .063], eyeC: "#ffb02e",
  red: "#c4261c", deep: "#8e1410", snout: "#5a0e0c", noseC: "#1c0606", tooth: "#f3e6c8" });

const P = { hx: 0, hy: 0, drop: 0, front: 0, back: 0, tail: 0, head: 1 };
function poseOf(name) { return SUN_POSES[name] || SUN_POSES.rest; }
function blendPose(e, lioness) { const q = poseOf(lioness ? LIONESS_POSE(e) : (e.sunPose || "rest")); for (const k in P) P[k] = q[k]; return P; }
// Module scratch (nothing allocated per draw): the outline points, the legs' joints and samples, the tail.
const PTS = new Float64Array(80); let NPT = 0;
const LEG = new Float64Array(16), JNT = new Float64Array(2), HEAD = { x: 0, y: 0 }, TAILP = new Float64Array(20), TIP = { x: 0, y: 0 }, MOUTH = { x: 0, y: 0 };
const LSN = 10, LSP = new Float64Array(LSN * 4);
const push = (x, y) => { PTS[NPT * 2] = x; PTS[NPT * 2 + 1] = y; NPT++; };
const PX = (i) => PTS[((i + NPT) % NPT) * 2], PY = (i) => PTS[((i + NPT) % NPT) * 2 + 1];
// A closed smooth curve through PTS (Catmull-Rom as Béziers), in units of u.
function smoothClosed(ctx, u) {
  const n = NPT; ctx.moveTo(PX(0) * u, PY(0) * u);
  for (let i = 0; i < n; i++) ctx.bezierCurveTo((PX(i) + (PX(i + 1) - PX(i - 1)) / 6) * u, (PY(i) + (PY(i + 1) - PY(i - 1)) / 6) * u, (PX(i + 1) - (PX(i + 2) - PX(i)) / 6) * u, (PY(i + 1) - (PY(i + 2) - PY(i)) / 6) * u, PX(i + 1) * u, PY(i + 1) * u);
  ctx.closePath();
}
// An open smooth curve through PTS (quadratics through the midpoints), in units of u.
function smoothOpen(ctx, u) {
  const n = NPT; ctx.moveTo(PX(0) * u, PY(0) * u);
  for (let i = 1; i < n - 1; i++) ctx.quadraticCurveTo(PX(i) * u, PY(i) * u, (PX(i) + PX(i + 1)) / 2 * u, (PY(i) + PY(i + 1)) / 2 * u);
  ctx.lineTo(PX(n - 1) * u, PY(n - 1) * u);
}
// The torso and neck as one outline: the topline, up the neck's crest to the head, down the throat, the underline back to the rump.
function torsoPoints(F, dy, hx, hy) {
  NPT = 0; for (const p of F.back) push(p[0], p[1] + dy);
  const w = F.back[F.back.length - 1], tx = hx + F.top[0], ty = hy + F.top[1], bx = hx + F.throat[0], by = hy + F.throat[1], c = F.under[0];
  push(w[0] + (tx - w[0]) * .5, w[1] + dy + (ty - w[1] - dy) * .5 - .08); push(tx, ty); push(bx, by); push((bx + c[0]) / 2 + .08, (by + c[1] + dy) / 2);
  for (const p of F.under) push(p[0], p[1] + dy);
}
// Two-bone IK in the drawing's plane: from (ax, ay) to (bx, by) with segments l1, l2; `pole` +1 bends the joint back, -1 forward.
function ik(ax, ay, bx, by, l1, l2, pole) {
  let dx = bx - ax, dy = by - ay; const raw = Math.hypot(dx, dy) || 1e-6, d = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, raw)); dx /= raw; dy /= raw;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - a * a));
  JNT[0] = ax + dx * a - dy * h * pole; JNT[1] = ay + dy * a + dx * h * pole;
}
// A leg's joints into LEG (top, middle joint, low joint, paw: x, y each). Forelegs bend the elbow back, hind legs the knee forward.
function legJoints(F, hind, x, y, px, py) {
  const L = hind ? F.hind : F.fore, lx = px + (hind ? -.16 : -.04), ly = py - L[2];
  ik(x, y, lx, ly, L[0], L[1], hind ? -1 : 1);
  LEG[0] = x; LEG[1] = y; LEG[2] = JNT[0]; LEG[3] = JNT[1]; LEG[4] = lx; LEG[5] = ly; LEG[6] = px; LEG[7] = py;
}
// The leg's two edges sampled down its three segments (LSP: the back edge, then the front), each segment's muscle bulging at its belly.
function legSamples(F, hind, g) {
  const W = hind ? F.hindW : F.foreW, B = hind ? F.hindB : F.foreB;
  for (let i = 0; i < LSN; i++) { const seg = Math.min(2, Math.floor(i / 3)), f = i === LSN - 1 ? 1 : (i % 3) / 3, j = seg * 2;
    let dx = LEG[j + 2] - LEG[j], dy = LEG[j + 3] - LEG[j + 1]; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
    const x = LEG[j] + (LEG[j + 2] - LEG[j]) * f, y = LEG[j + 1] + (LEG[j + 3] - LEG[j + 1]) * f, w = (W[seg] + (W[seg + 1] - W[seg]) * f) / 2 + g, bump = Math.sin(Math.PI * f);
    const wb = w + B[seg * 2] * bump, wf = w + B[seg * 2 + 1] * bump;
    LSP[i * 2] = x - dy * wb; LSP[i * 2 + 1] = y + dx * wb; LSP[LSN * 2 + i * 2] = x + dy * wf; LSP[LSN * 2 + i * 2 + 1] = y - dx * wf; }
}
// The leg as one smooth muscled shape (its top hidden in the body), then its paw on its own (windings never cancel).
function legPath(ctx, u) { NPT = 0; for (let i = 0; i < LSN; i++) push(LSP[i * 2], LSP[i * 2 + 1]); for (let i = LSN - 1; i >= 0; i--) push(LSP[LSN * 2 + i * 2], LSP[LSN * 2 + i * 2 + 1]); ctx.beginPath(); smoothClosed(ctx, u); }
function pawPath(ctx, F, u, g) { const pw = F.paw; ctx.beginPath(); ctx.ellipse((LEG[6] + .07) * u, (LEG[7] - pw[1] * .95) * u, (pw[0] + g) * u, (pw[1] + g) * u, 0, 0, TAU); }
// The tail as a tapered shape through a quadratic from its root, raised (1: coiled high) or swept low and forward (-1); TIP is its end.
function tailShape(ctx, F, u, dy, raise, sway, dead, grow) {
  const x0 = F.tail[0], y0 = F.tail[1] + dy, tl = F.tailLen, g = grow / u;
  let mx = x0 - tl * .55, my = y0 + .5 - raise * .5 + sway * .1, ex = x0 - tl * (.85 - Math.max(0, -raise) * .4) + Math.max(0, -raise) * tl * 1.2, ey = y0 - .25 - raise * .75 + sway * .15;
  if (dead) { mx = x0 - tl * .5; my = -.12; ex = x0 - tl * 1.05; ey = -.1; }
  const n = 9; for (let i = 0; i <= n; i++) { const k = i / n, a = (1 - k) * (1 - k), b = 2 * (1 - k) * k, c = k * k; TAILP[i * 2] = a * x0 + b * mx + c * ex; TAILP[i * 2 + 1] = a * y0 + b * my + c * ey; }
  TIP.x = ex; TIP.y = ey;
  ctx.beginPath();
  for (let side = 0; side < 2; side++) for (let k = 0; k <= n; k++) { const i = side ? n - k : k, i0 = Math.max(0, i - 1), i1 = Math.min(n, i + 1);
    let dx = TAILP[i1 * 2] - TAILP[i0 * 2], ddy = TAILP[i1 * 2 + 1] - TAILP[i0 * 2 + 1]; const l = Math.hypot(dx, ddy) || 1; dx /= l; ddy /= l;
    const w = (F.tailW[0] + (F.tailW[1] - F.tailW[0]) * i / n) / 2 + g, sg = side ? -1 : 1;
    if (!side && !k) ctx.moveTo((TAILP[i * 2] - ddy * w * sg) * u, (TAILP[i * 2 + 1] + dx * w * sg) * u); else ctx.lineTo((TAILP[i * 2] - ddy * w * sg) * u, (TAILP[i * 2 + 1] + dx * w * sg) * u); }
  ctx.closePath();
}
// The lioness's head at (x, y) (unit u, facing right): skull, ears, muzzle, the jaw open by `bite` (0..1). `grow` the outline pass.
function lionessHeadShape(ctx, x, y, u, bite, grow) {
  const H = LIONESS_HEAD, g = grow / u, r = H.r + g, m = H.muzzle, j = H.jaw;
  ctx.beginPath();
  ctx.moveTo((x + r) * u, y * u); ctx.arc(x * u, y * u, r * u, 0, TAU);
  for (let q = 0; q < 2; q++) { const ex = q ? .06 : -.1, k = q ? .9 : 1; const bx = x + ex, by = y - H.r * .8; ctx.moveTo((bx - .09 * k - g) * u, (by + .04) * u); ctx.lineTo((bx - .02) * u, (by - H.ear * k - g * 1.5) * u); ctx.lineTo((bx + .08 * k + g) * u, (by + .05) * u); ctx.closePath(); }
  ctx.moveTo((x + m[0] + m[2] + g) * u, (y + m[1]) * u); ctx.ellipse((x + m[0]) * u, (y + m[1]) * u, (m[2] + g) * u, (m[3] + g) * u, -.12, 0, TAU);
  const ja = bite * .55; ctx.moveTo((x + .02) * u, (y + j[1] * .6) * u); ctx.ellipse((x + j[0] * Math.cos(ja)) * u, (y + j[1] + j[0] * Math.sin(ja) * .9) * u, (j[2] + g) * u, (j[3] + g) * u, ja, 0, TAU);
}
function drawLionessHead(ctx, x, y, u, bite, ow, dead, voidK) {
  const H = LIONESS_HEAD, m = H.muzzle, j = H.jaw, ja = bite * .55;
  ctx.fillStyle = A.outline; lionessHeadShape(ctx, x, y, u, bite, ow); ctx.fill();
  if (bite > .2) { ctx.fillStyle = "#2a0606"; ctx.beginPath(); ctx.ellipse((x + .26) * u, (y + .15 + bite * .06) * u, .13 * u, (.04 + bite * .07) * u, ja * .5, 0, TAU); ctx.fill(); } // the open mouth
  const gr = ctx.createRadialGradient((x - .05) * u, (y - .08) * u, .02 * u, (x + .1) * u, y * u, .5 * u); gr.addColorStop(0, "#e2402c"); gr.addColorStop(.55, H.red); gr.addColorStop(1, H.deep);
  ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(x * u, y * u, H.r * u, 0, TAU); ctx.fill();
  for (let q = 0; q < 2; q++) { const ex = q ? .06 : -.1, k = q ? .9 : 1; const bx = x + ex, by = y - H.r * .8; ctx.fillStyle = k < 1 ? H.red : H.deep; ctx.beginPath(); ctx.moveTo((bx - .09 * k) * u, (by + .04) * u); ctx.lineTo((bx - .02) * u, (by - H.ear * k) * u); ctx.lineTo((bx + .08 * k) * u, (by + .05) * u); ctx.closePath(); ctx.fill(); }
  ctx.fillStyle = H.deep; ctx.beginPath(); ctx.ellipse((x + j[0] * Math.cos(ja)) * u, (y + j[1] + j[0] * Math.sin(ja) * .9) * u, j[2] * u, j[3] * u, ja, 0, TAU); ctx.fill();
  if (bite > .2) { ctx.fillStyle = H.tooth; ctx.beginPath(); ctx.moveTo((x + .3) * u, (y + .14) * u); ctx.lineTo((x + .33) * u, (y + .22) * u); ctx.lineTo((x + .36) * u, (y + .14) * u); ctx.fill(); }
  const mg = ctx.createLinearGradient((x + .1) * u, 0, (x + .42) * u, 0); mg.addColorStop(0, H.red); mg.addColorStop(1, H.snout);
  ctx.fillStyle = mg; ctx.beginPath(); ctx.ellipse((x + m[0]) * u, (y + m[1]) * u, m[2] * u, m[3] * u, -.12, 0, TAU); ctx.fill();
  ctx.fillStyle = H.noseC; ctx.beginPath(); ctx.ellipse((x + H.nose[0]) * u, (y + H.nose[1]) * u, H.nose[2] * u, H.nose[2] * .75 * u, 0, 0, TAU); ctx.fill();
  if (!dead) { ctx.fillStyle = H.eyeC; ctx.beginPath(); ctx.ellipse((x + H.eye[0]) * u, (y + H.eye[1]) * u, H.eye[2] * u, H.eye[2] * .6 * u, -.2, 0, TAU); ctx.fill(); }
  else { ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo((x + H.eye[0] - .04) * u, (y + H.eye[1]) * u); ctx.lineTo((x + H.eye[0] + .04) * u, (y + H.eye[1]) * u); ctx.stroke(); }
  if (voidK > 0) { ctx.globalAlpha *= .35 * voidK; ctx.fillStyle = A.voidInk + "1)"; ctx.beginPath(); ctx.arc((x - .06) * u, (y - .04) * u, H.r * .9 * u, Math.PI, TAU); ctx.fill(); }
}
// A colour between two #rrggbb colours (the legs darkening with the void). A short string per call: only while void-touched.
function mixHex(a, b, k) { if (!(k > 0)) return a; k = Math.min(1, k); const c = (i) => Math.round(parseInt(a.substr(i, 2), 16) * (1 - k) + parseInt(b.substr(i, 2), 16) * k).toString(16).padStart(2, "0"); return "#" + c(1) + c(3) + c(5); }
// The legs' state for one draw (set by drawSunTitan; module scratch), the paw's place (PAW), and one leg posed.
const LS = { F: null, dead: false, inAir: false, front: 0, back: 0, move: 0, cyc: 0, sx: 0, sy: 0, hx: 0, hy: 0, u: 1 }, PAW = new Float64Array(2);
// The paws: planted under the shoulder and hip, spread by the pose, striding while it walks; in the air reaching and trailing; dead, sprawled.
function pawAt(hind, near) {
  const F = LS.F, ph = LS.cyc + (hind ? Math.PI : 0) + (near ? 0 : Math.PI * .5), st = Math.sin(ph) * .32 * LS.move, lift = Math.max(0, Math.cos(ph)) * .16 * LS.move;
  if (LS.dead) { PAW[0] = hind ? LS.hx - .95 - (near ? 0 : .25) : LS.sx + .95 + (near ? 0 : .25); PAW[1] = -.08; return; }
  if (LS.inAir) { const L = hind ? F.hind : F.fore, reach = L[0] + L[1] + L[2];
    if (hind) { PAW[0] = LS.hx - .25 + Math.min(0, LS.back) * .9 - (near ? 0 : .12); PAW[1] = LS.hy + reach * .72; } else { PAW[0] = LS.sx + .2 + Math.max(0, LS.front) * .8 + (near ? 0 : .1); PAW[1] = LS.sy + reach * .7; } return; }
  if (hind) PAW[0] = LS.hx + .06 + LS.back * .7 - st - (near ? 0 : .14); else PAW[0] = LS.sx + .04 + LS.front * .7 + st + (near ? 0 : .12); PAW[1] = -lift;
}
function poseLeg(hind, near) { pawAt(hind, near); legJoints(LS.F, hind, hind ? LS.hx + (near ? 0 : .08) : LS.sx - (near ? 0 : .06), hind ? LS.hy : LS.sy, PAW[0], PAW[1]); }
// One leg filled: the outline pass (grown, one colour), or shaded down its ramp from the lit front-top to the shaded back-foot.
function fillLeg(ctx, hind, near, grow, col) { poseLeg(hind, near); const F = LS.F, u = LS.u; legSamples(F, hind, grow / u); legPath(ctx, u); ctx.fillStyle = col; ctx.fill(); pawPath(ctx, F, u, grow / u); ctx.fill(); }
function shadeLeg(ctx, hind, near, voidK, detail) {
  poseLeg(hind, near); const F = LS.F, u = LS.u, R = near ? LK.hide : LK.far, o = near ? 1 : 0;
  const g = ctx.createLinearGradient((LEG[0] + .3) * u, (LEG[1] - .1) * u, (LEG[6] - .3) * u, LEG[7] * u);
  g.addColorStop(0, mixHex(R[o], LK.voidLeg, voidK * .6)); g.addColorStop(.45, mixHex(R[o + 1], LK.voidLeg, voidK * .55)); g.addColorStop(1, mixHex(R[o + 2], LK.voidLeg, voidK * .5));
  legSamples(F, hind, 0); legPath(ctx, u); ctx.fillStyle = g; ctx.fill();
  pawPath(ctx, F, u, 0); ctx.fillStyle = mixHex(R[o + 2], LK.voidLeg, voidK * .5); ctx.fill();
  if (!detail) return;
  // the near leg's rim of light down its front edge, its joints' creases, its toes
  const al = ctx.globalAlpha, lw = Math.max(1, u * .028);
  ctx.save(); legPath(ctx, u); ctx.clip();
  NPT = 0; for (let i = 0; i < LSN - 1; i++) push(LSP[LSN * 2 + i * 2], LSP[LSN * 2 + i * 2 + 1]);
  ctx.globalAlpha = al * .5 * (1 - voidK * .6); ctx.strokeStyle = LK.rim; ctx.lineWidth = lw * 1.6; ctx.lineCap = "round"; ctx.beginPath(); smoothOpen(ctx, u); ctx.stroke();
  ctx.globalAlpha = al * .4; ctx.strokeStyle = LK.crease; ctx.lineWidth = lw;
  const jx = LEG[2], jy = LEG[3]; ctx.beginPath();
  if (hind) { ctx.moveTo((LEG[0] - .2) * u, (LEG[1] + .08) * u); ctx.quadraticCurveTo((jx - .1) * u, (jy - .2) * u, (jx + .04) * u, (jy + .02) * u); ctx.moveTo((LEG[4] + .02) * u, (LEG[5] - .3) * u); ctx.lineTo((LEG[4] + .03) * u, (LEG[5] + .02) * u); } // the thigh's seam, the hock's tendon
  else { ctx.moveTo((jx + .06) * u, (jy - .32) * u); ctx.quadraticCurveTo((jx - .05) * u, (jy - .1) * u, (jx + .04) * u, (jy + .06) * u); ctx.moveTo((LEG[4] + .1) * u, (LEG[5] - .05) * u); ctx.lineTo((LEG[4] - .08) * u, (LEG[5] - .02) * u); } // the triceps' edge, the wrist
  ctx.stroke(); ctx.restore();
  const pw = F.paw, cx = (LEG[6] + .07) * u, cy = LEG[7] * u; ctx.globalAlpha = al * .55; ctx.strokeStyle = LK.toe; ctx.lineWidth = Math.max(.8, u * .018); ctx.beginPath();
  for (let i = 0; i < 3; i++) { const x = cx + (pw[0] * (.05 + i * .32)) * u; ctx.moveTo(x, cy - pw[1] * 1.1 * u); ctx.lineTo(x + .02 * u, cy - .01 * u); } ctx.stroke(); ctx.globalAlpha = al;
}
// A limb's upper muscle over the body, from its root (x0, y0) to its joint (x1, y1): `m` [width at the root, at the joint, the back's
// bulge, the front's], filled with the body's own gradient; a lit round at its top-front, a crease down its front and its back.
function limbMass(ctx, u, x0, y0, x1, y1, m, fill, voidK, al, detail) {
  let dx = x1 - x0, dy = y1 - y0; const l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l; NPT = 0;
  for (let side = 0; side < 2; side++) for (let k = 0; k <= 4; k++) { const f = side ? 1 - k / 4 : k / 4, w = (m[0] + (m[1] - m[0]) * f) / 2 + (side ? m[3] : m[2]) * Math.sin(Math.PI * Math.min(1, f * 1.25)), sg = side ? -1 : 1;
    push(x0 + (x1 - x0) * f - dy * w * sg, y0 + (y1 - y0) * f + dx * w * sg); }
  ctx.beginPath(); smoothClosed(ctx, u); ctx.fillStyle = fill; ctx.fill();
  if (voidK > 0) { ctx.globalAlpha = al * voidK * .5; ctx.fillStyle = LK.voidLeg; ctx.fill(); ctx.globalAlpha = al; }
  if (!detail) return;
  ctx.save(); ctx.clip();
  const g = ctx.createRadialGradient((x0 + .1) * u, (y0 + .1) * u, .02 * u, (x0 + (x1 - x0) * .3) * u, (y0 + (y1 - y0) * .3) * u, m[0] * .8 * u); g.addColorStop(0, LK.sheen); g.addColorStop(1, LK.sheen0);
  ctx.globalAlpha = al * .9 * (1 - voidK * .7); ctx.fillStyle = g; ctx.fillRect((x0 - m[0]) * u, (y0 - m[0]) * u, m[0] * 2 * u, (l + m[0] * 2) * u); ctx.restore();
  // the creases: down its back (the hamstring, the triceps) and its front (the flank's fold, the chest's)
  ctx.lineCap = "round"; ctx.strokeStyle = LK.crease; ctx.lineWidth = Math.max(1.5, u * .1); ctx.globalAlpha = al * .22; ctx.beginPath();
  ctx.moveTo(PTS[2] * u, PTS[3] * u); ctx.bezierCurveTo(PTS[4] * u, PTS[5] * u, PTS[6] * u, PTS[7] * u, PTS[8] * u, PTS[9] * u);
  ctx.moveTo(PTS[10 * 2 - 6] * u, PTS[10 * 2 - 5] * u); ctx.bezierCurveTo(PTS[14] * u, PTS[15] * u, PTS[12] * u, PTS[13] * u, PTS[10] * u, PTS[11] * u); ctx.stroke(); ctx.globalAlpha = al;
}
// Bared claws on the near forepaw (striking, pouncing, landing).
function claws(ctx, u, n) { const cx = (LEG[6] + .07 + LS.F.paw[0] * .8) * u, cy = LEG[7] * u; ctx.fillStyle = LK.claw; ctx.beginPath();
  for (let i = 0; i < n; i++) { const x = cx - i * .06 * u, y = cy - (.02 + i * .015) * u; ctx.moveTo(x - .02 * u, y - .03 * u); ctx.quadraticCurveTo(x + .07 * u, y - .03 * u, x + .08 * u, y + .03 * u); ctx.lineTo(x + .01 * u, y); ctx.closePath(); } ctx.fill(); }
// The muscle detail inside the body's clip (module tables; `k` the frame's scale; `dy` the body's drop).
function bodyDetail(ctx, F, u, dy, voidK, glow, lioness, lowQ, al) {
  const kx = F.k[0], ky = F.k[1], hf = 1 - voidK * .7;
  // soft lit masses: the shoulder, the barrel, the haunch (lit from up and ahead)
  if (!lowQ) for (let i = 0; i < D.masses.length; i++) { const m = D.masses[i], x = m[0] * kx, y = m[1] * ky + dy, rx = m[2] * kx, ry = m[3] * ky;
    const g = ctx.createRadialGradient((x + rx * .25) * u, (y - ry * .35) * u, .02 * u, x * u, y * u, Math.max(rx, ry) * u); g.addColorStop(0, LK.sheen); g.addColorStop(1, LK.sheen0);
    ctx.globalAlpha = al * (i === 1 ? .5 : .85) * hf; ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x * u, y * u, rx * u, ry * u, 0, 0, TAU); ctx.fill(); }
  // the paler belly (a lion is lighter underneath)
  { const top = F.back[3][1] + dy, bot = F.under[3][1] + dy, g = ctx.createLinearGradient(0, top * u, 0, bot * u); for (let i = 0; i < 4; i++) g.addColorStop(LK.bellyAt[i], LK.belly[i]);
    ctx.globalAlpha = al * hf; ctx.fillStyle = g; ctx.fillRect(-1.8 * u, (top - .3) * u, 3.4 * u, (bot - top + .5) * u); }
  // the form shadow: the round of the body turning away from the light underneath, a warm bounce at the very bottom
  { const top = F.back[3][1] + dy, bot = F.under[3][1] + dy, g = ctx.createLinearGradient(0, top * u, 0, bot * u); for (let i = 0; i < 4; i++) g.addColorStop(LK.formAt[i], LK.form[i]);
    ctx.globalAlpha = al; ctx.fillStyle = g; ctx.fillRect(-1.8 * u, (top - .3) * u, 3.4 * u, (bot - top + .5) * u); }
  // the creases between the masses
  ctx.lineCap = "round"; ctx.strokeStyle = LK.crease; ctx.lineWidth = Math.max(2, u * .16);
  for (const c of D.creases) { ctx.globalAlpha = al * c[6] * .35; ctx.beginPath(); ctx.moveTo(c[0] * kx * u, (c[1] * ky + dy) * u); ctx.quadraticCurveTo(c[2] * kx * u, (c[3] * ky + dy) * u, c[4] * kx * u, (c[5] * ky + dy) * u); ctx.stroke(); }
  // the sheen along the lit ridges: the shoulder blade, the croup, the chest
  ctx.strokeStyle = LK.rim; ctx.lineWidth = Math.max(1, u * .035);
  for (const c of D.sheens) { ctx.globalAlpha = al * .32 * hf; ctx.beginPath(); ctx.moveTo(c[0] * kx * u, (c[1] * ky + dy) * u); ctx.quadraticCurveTo(c[2] * kx * u, (c[3] * ky + dy) * u, c[4] * kx * u, (c[5] * ky + dy) * u); ctx.stroke(); }
  // the dorsal red down its spine (soft: a wide faint band, a narrower deep one), then the rim of light on the topline over it
  NPT = 0; for (const p of F.back) push(p[0], p[1] + dy);
  ctx.strokeStyle = LK.dorsal; ctx.lineWidth = .2 * kx * u; ctx.globalAlpha = al * .3; ctx.beginPath(); smoothOpen(ctx, u); ctx.stroke();
  ctx.strokeStyle = LK.dorsalDeep; ctx.lineWidth = .08 * kx * u; ctx.globalAlpha = al * .4; ctx.stroke();
  ctx.strokeStyle = LK.rim; ctx.lineWidth = Math.max(1.2, .05 * u); ctx.globalAlpha = al * .6 * hf; ctx.stroke();
  if (lioness) return;
  // the ember veins under the hide (brighter as it charges)
  ctx.strokeStyle = LK.veinDark; ctx.lineWidth = Math.max(1, u * .035); ctx.globalAlpha = al * .2;
  ctx.beginPath(); for (const c of D.veins) { ctx.moveTo(c[0] * u, (c[1] + dy) * u); ctx.quadraticCurveTo(c[2] * u, (c[3] + dy) * u, c[4] * u, (c[5] + dy) * u); } ctx.stroke();
  if (!lowQ) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = LK.vein; ctx.lineWidth = Math.max(.8, u * .02); ctx.globalAlpha = al * .7 * Math.max(0, Math.min(1, glow) - .45); ctx.stroke(); ctx.restore(); }
}
// Draws the lion (or a lioness). Returns true.
export function drawSunTitan(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  if (e.sunHidden && !e.dead) return true; // in its dark: nothing but the dark (drawSunDark)
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), lowQ = presentation?.effectiveQuality === "low", lioness = e.kind !== "sunTitan", F = lioness ? SUN_FRAME.lioness : SUN_FRAME.lion;
  const fade = e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1, dead = !!e.dead, t = reduce ? 0 : now / 1000;
  const scale = lioness ? (Number(e.scale) || 1) * S.lioness : (Number(e.scale) || S.base) / S.base, u = s * scale * S.u, f = (e.facingX ?? 1) < 0 ? -1 : 1;
  const air = dead ? 0 : (Number(e.sunAir) || 0) * s, gx = (e.x + .5 + ox) * s, gy = (e.y + .72 + oy) * s, comet = lioness || dead ? 0 : Math.max(0, Math.min(1, Number(e.sunComet) || 0));
  const voidK = lioness ? .8 : e.sunVoidMax > 0 ? Math.max(0, Math.min(1, (Number(e.sunVoid) || 0) / e.sunVoidMax * 1.6)) : 0;
  const glow = lioness ? 0 : Math.max(0, Math.min(1.2, Number(e.sunGlow) || 0)), stun = Math.max(0, Math.min(1, Number(e.poiseBreak) || 0));
  // its shadow on the ground (stays down while it leaps)
  ctx.save(); ctx.globalAlpha = .3 * fade * (1 - comet * .5); ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(gx + (dead ? f * .2 * u : 0), gy, S.len * (dead ? .78 : .62) * u / Math.max(1, 1 + air / s * .25), .3 * u, 0, 0, TAU); ctx.fill(); ctx.restore();
  if (comet > 0) drawComet(ctx, e, gx, gy - air - 1.4 * u, u, comet, t, fade);
  if (comet >= .98) return true;
  const pose = blendPose(e, lioness), move = dead ? 0 : Math.max(0, Math.min(1, Number(e.sunMove) || 0)), cyc = reduce ? 0 : t * S.stride * (.6 + .6 * move);
  const breathe = reduce || dead ? 0 : Math.sin(t * 2.1) * .025, sway = reduce || dead ? 0 : Math.sin(t * 1.7), bob = reduce || dead ? 0 : -Math.abs(Math.sin(cyc)) * .045 * move;
  // the body's lift (drop lowers it; dead it lies on the ground) and the head's place (steadied against the stride's bob)
  const dy = dead ? .78 : pose.drop * .5 + breathe + bob;
  if (dead) { HEAD.x = F.head[0] + .45; HEAD.y = lioness ? -LIONESS_HEAD.r - .02 : -S.orb * .9 - .02; }
  else { HEAD.x = F.head[0] + pose.hx * .9; HEAD.y = F.head[1] + pose.hy * .9 + (dy - bob) * .8 + bob * .3; }
  const bite = lioness ? (dead ? .25 : (e.pack?.attack && e.pack.phase !== "windup" ? 1 : 0)) : 0;
  const rot = (stun > 0 && !reduce && !dead ? Math.sin(t * 7) * .05 * stun : 0) + (!lioness && e.sunTwist && !reduce && !dead ? e.sunTwist * .35 * f : 0);
  ctx.save(); ctx.translate(gx, gy - air); if (rot) ctx.rotate(rot);
  ctx.scale(f, 1); ctx.globalAlpha = fade * (1 - comet);
  const al = ctx.globalAlpha, ow = Math.max(1, u * .032), sx = F.shoulder[0], sy = F.shoulder[1] + dy, hx = F.hip[0], hy = F.hip[1] + dy, inAir = air > s * .05;
  LS.F = F; LS.dead = dead; LS.inAir = inAir; LS.front = pose.front; LS.back = pose.back; LS.move = move; LS.cyc = cyc; LS.sx = sx; LS.sy = sy; LS.hx = hx; LS.hy = hy; LS.u = u;
  const raise = dead ? 0 : pose.tail + (Number(e.sunTail) || 0) * -1.6;
  // 1. the outline: every part filled a little larger in the outline colour (one seamless silhouette)
  ctx.lineJoin = "round";
  for (let q = 0; q < 2; q++) { fillLeg(ctx, q === 1, false, ow, LK.ink); fillLeg(ctx, q === 1, true, ow, LK.ink); }
  tailShape(ctx, F, u, dy, raise, sway, dead, ow); ctx.fillStyle = LK.ink; ctx.fill();
  torsoPoints(F, dy, HEAD.x, HEAD.y); ctx.beginPath(); smoothClosed(ctx, u); ctx.strokeStyle = LK.ink; ctx.lineWidth = ow * 2; ctx.stroke(); ctx.fill();
  // 2. the far legs (in shadow), the near legs (their tops under the body's hide: one seamless shape), the tail, the body
  shadeLeg(ctx, false, false, voidK, false); shadeLeg(ctx, true, false, voidK, false); shadeLeg(ctx, true, true, voidK, !lowQ); shadeLeg(ctx, false, true, voidK, !lowQ);
  tailShape(ctx, F, u, dy, raise, sway, dead, 0); { const g = ctx.createLinearGradient(F.tail[0] * u, F.tail[1] * u, TIP.x * u, TIP.y * u); g.addColorStop(0, mixHex(LK.hide[2], LK.voidLeg, voidK * .5)); g.addColorStop(.6, mixHex(LK.hide[3], LK.voidLeg, voidK * .5)); g.addColorStop(1, LK.tailTip); ctx.fillStyle = g; } ctx.fill();
  torsoPoints(F, dy, HEAD.x, HEAD.y); ctx.beginPath(); smoothClosed(ctx, u);
  const H = LK.hide, bodyG = ctx.createLinearGradient((F.under[0][0] - .1) * u, (F.back[6][1] + dy - .2) * u, (F.back[0][0] + .1) * u, (F.under[6][1] + dy) * u);
  bodyG.addColorStop(0, H[0]); bodyG.addColorStop(.22, H[1]); bodyG.addColorStop(.58, H[2]); bodyG.addColorStop(1, H[3]); ctx.fillStyle = bodyG; ctx.fill();
  ctx.save(); ctx.clip();
  bodyDetail(ctx, F, u, dy, voidK, glow, lioness, lowQ, al);
  if (!lioness && !lowQ) { // its own head's light, warm on its neck, chest and shoulder
    const r = 1.5 * u, g = ctx.createRadialGradient(HEAD.x * u, HEAD.y * u, .2 * u, HEAD.x * u, HEAD.y * u, r); g.addColorStop(0, LK.bounce); g.addColorStop(1, LK.bounce0);
    ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = al * (.25 + .45 * Math.min(1, glow)) * (1 - voidK * .6); ctx.fillStyle = g; ctx.fillRect((HEAD.x - 1.5) * u, (HEAD.y - 1.5) * u, 3 * u, 3 * u); ctx.globalCompositeOperation = "source-over"; }
  if (voidK > 0) { const g = ctx.createLinearGradient(0, (F.back[2][1] + dy - .1) * u, 0, (F.under[2][1] + dy) * u); g.addColorStop(0, LK.voidA); g.addColorStop(.6, LK.voidB); g.addColorStop(1, LK.voidC);
    ctx.globalAlpha = al * voidK; ctx.fillStyle = g; ctx.fillRect(-1.8 * u, -2.8 * u, 3.8 * u, 2.8 * u); }
  if (lioness) { const g = ctx.createRadialGradient(HEAD.x * u, HEAD.y * u, .1 * u, HEAD.x * u, HEAD.y * u, .75 * u); g.addColorStop(0, "rgba(196,38,28,.95)"); g.addColorStop(1, "rgba(196,38,28,0)"); // the gold neck reddening into her red head
    ctx.globalAlpha = al; ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(HEAD.x * u, HEAD.y * u, .75 * u, .75 * u, 0, 0, TAU); ctx.fill(); }
  ctx.restore(); ctx.globalAlpha = al;
  // the near haunch and shoulder: the limbs' muscle rooted in the body (the hide's own shading, their seams soft creases)
  { poseLeg(true, true); limbMass(ctx, u, F.hip[0] + .06, F.hip[1] + dy - .14, LEG[2], LEG[3], F.mass.haunch, bodyG, voidK, al, !lowQ);
    poseLeg(false, true); limbMass(ctx, u, F.shoulder[0] - .1, F.shoulder[1] + dy - .4, LEG[2], LEG[3], F.mass.arm, bodyG, voidK, al, !lowQ); }
  // bared claws on the near forepaw when it strikes
  if (!dead && !lioness && (e.sunPose === "bite" || e.sunPose === "pounce" || e.sunPose === "land" || e.sunPose === "fang" || e.sunPose === "comet")) { ctx.globalAlpha = al; poseLeg(false, true); claws(ctx, u, 3); }
  // the tail's burning tuft
  flameTuft(ctx, TIP.x * u, TIP.y * u, (lioness ? .2 : .32) * u, t, dead ? .35 : 1, !lowQ && !dead);
  if (lioness) drawLionessHead(ctx, HEAD.x, HEAD.y, u, bite, ow, dead, voidK);
  // void smoke rising off the back
  if (voidK > 0 && !reduce && !dead) smoke(ctx, u, F.back[2][1] + dy + .3, t, voidK * fade, e.id);
  ctx.restore();
  // the lion's head: its face of light in its mane (placed by the body's frame, turned with it)
  if (!lioness) { const c = Math.cos(rot), sn = Math.sin(rot), lx = f * HEAD.x * u, ly = HEAD.y * u, hxW = gx + lx * c - ly * sn, hyW = gy - air + lx * sn + ly * c;
    const jaw = dead ? .2 : (SUN_JAW[e.sunPose] || 0), tilt = dead ? .35 : Math.max(-.3, Math.min(.35, pose.hy * .24 + pose.hx * .05));
    drawSolarHead(ctx, hxW, hyW, f, rot, u, pose.head, dead ? 0 : glow, jaw, tilt, t, fade * (1 - comet), voidK, dead, reduce, lowQ, move, inAir, sway);
    if (!dead && e.sunPose === "breath") drawBreathStream(ctx, e, MOUTH.x, MOUTH.y, s, t, fade); }
  if (e.hitFlash > 0 && !dead) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2) * fade; ctx.fillStyle = "#fff6ea"; ctx.beginPath(); ctx.ellipse(gx, gy - air - 1.5 * u, S.len * .55 * u, .55 * u, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  return true;
}
// The tail's burning tuft: a flame rising from its tip (fire climbs whichever way the tail lies), three tongues in five layers from deep
// red to a white-hot core, flickering, with a soft glow about it.
const TUFT = Object.freeze([Object.freeze([A.redDeep, 1.18]), Object.freeze([A.red, 1]), Object.freeze([A.ember, .8]), Object.freeze([A.flame, .6]), Object.freeze([A.flameHot, .36])]);
function flameTuft(ctx, x, y, r, t, k, glowOn) {
  ctx.save(); const al = ctx.globalAlpha;
  if (glowOn) { const g = ctx.createRadialGradient(x, y - r * .5, r * .1, x, y - r * .5, r * 2.2); g.addColorStop(0, LK.bounce); g.addColorStop(1, LK.bounce0); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = al * .6; ctx.fillStyle = g; ctx.fillRect(x - r * 2.2, y - r * 2.7, r * 4.4, r * 4.4); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = al; }
  const a = Math.sin(t * 9.1) * .16, b = Math.sin(t * 11.7 + 1.3) * .2, c = Math.sin(t * 8.3 + 2.1) * .16, h = .85 + .12 * Math.sin(t * 13);
  for (const L of TUFT) { const q = r * L[1] * k, w = q * .52;
    ctx.fillStyle = L[0]; ctx.beginPath(); ctx.moveTo(x - w, y);
    ctx.quadraticCurveTo(x - w * 1.15, y - q * .7, x - w * .8 + a * q, y - q * 1.15 * h);
    ctx.quadraticCurveTo(x - w * .25, y - q * .75, x + b * q, y - q * 2 * h);
    ctx.quadraticCurveTo(x + w * .3, y - q * .8, x + w * .75 + c * q, y - q * 1.25 * h);
    ctx.quadraticCurveTo(x + w * 1.15, y - q * .6, x + w, y);
    ctx.quadraticCurveTo(x, y + q * .55, x - w, y); ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
// Void smoke: `S.smoke` puffs rising off its back, looping.
function smoke(ctx, u, tBody, t, k, id) {
  const seed = (typeof id === "number" ? id : String(id).length) * .37; ctx.fillStyle = A.voidSmoke + "1)";
  for (let i = 0; i < S.smoke; i++) { const ph = (t * .45 + i / S.smoke + seed) % 1, x = (-S.len * .45 + (i / (S.smoke - 1)) * S.len * .9 + Math.sin(t * 1.3 + i) * .1) * u, y = (tBody - .3 - ph * 1.2) * u, r = (.14 + ph * .22) * u;
    ctx.globalAlpha = k * (1 - ph) * .75; ctx.beginPath(); ctx.ellipse(x, y, r, r, 0, 0, TAU); ctx.fill(); }
}
// ---------------------------------------------------------------- the head: a lion's face of light in a mane of flame
// The mane's length along its sweep (k 0..1), from SUN_MANE.len.
function maneLen(k) { const L = SUN_MANE.len, x = Math.max(0, Math.min(1, k)) * (L.length - 1), i = Math.min(L.length - 2, Math.floor(x)), f = x - i; return L[i] + (L[i + 1] - L[i]) * f; }
// One layer of flame-locks as one path (unit hu, about the head's point): roots on the ellipse (cx, cy, rx, ry), swept from `from` through
// `span` degrees, each lock bending back by `bend` (more as it moves), flickering, `lenK` its length.
function maneLayer(ctx, hu, n, off, cx, cy, rx, ry, from, span, lenL, lenK, w, bend, t, flick, ruff, strands) {
  const M = SUN_MANE, fx = M.flow[0], fy = M.flow[1], fb = Math.min(.9, M.follow + bend * .3);
  ctx.beginPath();
  for (let i = 0; i < n; i++) { const k = Math.min(1, (i + .5 + off) / n), th = (from - span * k) * DEG, ct = Math.cos(th), st = Math.sin(th);
    const len = (ruff ? lenL : maneLen(k) * lenL) * lenK * (1 + flick * Math.sin(t * 6.5 + i * 2.3 + off * 4)) * (1 + .12 * Math.sin(i * 2.9 + off * 7));
    let dx = ct * (1 - fb) + fx * fb, dy = st * (1 - fb) + fy * fb; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
    const jr = ruff ? 1 + .14 * Math.sin(i * 2.7 + 1) : 1, rxp = cx + rx * ct * jr, ryp = cy + ry * st * jr, wv = flick ? .1 * Math.sin(t * 3.1 + k * 5 + off * 2) : 0, curl = M.curl * (1 + wv);
    const tx = rxp + dx * len - dy * len * wv * .5, ty = ryp + dy * len + dx * len * wv * .5 - len * curl * .5;
    const c1x = rxp + ct * len * .4, c1y = ryp + st * len * .4, c2x = tx - dx * len * .38, c2y = ty - dy * len * .38 + len * curl, ww = w * len, nx = -st * ww, ny = ct * ww;
    if (strands) { ctx.moveTo(rxp * hu, ryp * hu); ctx.bezierCurveTo(c1x * hu, c1y * hu, c2x * hu, c2y * hu, (rxp + (tx - rxp) * .8) * hu, (ryp + (ty - ryp) * .8) * hu); continue; }
    ctx.moveTo((rxp + nx) * hu, (ryp + ny) * hu); ctx.bezierCurveTo((c1x + nx * .7) * hu, (c1y + ny * .7) * hu, (c2x + nx * .25) * hu, (c2y + ny * .25) * hu, tx * hu, ty * hu);
    ctx.bezierCurveTo((c2x - nx * .25) * hu, (c2y - ny * .25) * hu, (c1x - nx * .7) * hu, (c1y - ny * .7) * hu, (rxp - nx) * hu, (ryp - ny) * hu); ctx.closePath(); }
}
// A layer shaded by the key light: lit at its top and front, falling to its ramp's dark at the bottom and back (no rings).
function maneFill(ctx, hu, R) { const g = ctx.createLinearGradient(.25 * hu, -.6 * hu, -.75 * hu, .95 * hu); g.addColorStop(0, R[0]); g.addColorStop(.5, R[1]); g.addColorStop(1, R[2]); ctx.fillStyle = g; ctx.fill(); }
// The jaw's points turned open about the hinge, into PTS (face units).
function jawPoints(ja) { const J = SUN_FACE.jaw, h = SUN_FACE.hinge, c = Math.cos(ja), s = Math.sin(ja); NPT = 0; for (let i = 0; i < J.length; i += 2) { const x = J[i] - h[0], y = J[i + 1] - h[1]; push(h[0] + x * c - y * s, h[1] + x * s + y * c); } }
function rotX(x, y, ja) { const h = SUN_FACE.hinge; return h[0] + (x - h[0]) * Math.cos(ja) - (y - h[1]) * Math.sin(ja); }
function rotY(x, y, ja) { const h = SUN_FACE.hinge; return h[1] + (x - h[0]) * Math.sin(ja) + (y - h[1]) * Math.cos(ja); }
// The head at (x, y) in the world, facing `f`, turned `rot` with the body and tilted `tilt`; `size` the pose's head (charging swells the
// mane), `glow` its charge, `jaw` how open. Fallen: the sun gone ember-dark at full size (its disc on the ground), the face charcoal.
function drawSolarHead(ctx, x, y, f, rot, u, size, glow, jaw, tilt, t, alpha, voidK, dead, reduce, lowQ, move, inAir, sway) {
  if (!(alpha > 0)) { MOUTH.x = x; MOUTH.y = y; return; }
  const M = SUN_MANE, FC = SUN_FACE, hu = u * FC.size * (1 + (size - 1) * .25), mk = (dead ? .55 : 1) * (.9 + .12 * (size - 1) * 2 + .18 * Math.min(1, glow)), cx = M.center[0], cy = M.center[1];
  const bend = M.bend + (dead ? .4 : M.lag * move + (inAir ? .35 : 0)), flick = reduce || dead ? 0 : M.flick, tt = reduce ? 0 : t;
  ctx.save();
  if (dead) { // fallen: its sun's disc lies ember-dark on the ground at full size
    const r = S.orb * u * .92, g = ctx.createRadialGradient(x - r * .25, y - r * .25, r * .1, x, y, r); g.addColorStop(0, A.ember); g.addColorStop(.5, A.redDeep); g.addColorStop(1, "#3a0a08");
    ctx.globalAlpha = alpha; ctx.fillStyle = LK.ink; ctx.beginPath(); ctx.arc(x, y, r * 1.06, 0, TAU); ctx.fill(); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  ctx.translate(x, y); if (rot) ctx.rotate(rot); ctx.scale(f, 1); ctx.rotate(tilt); ctx.globalAlpha = alpha;
  // the halo and the corona's rays behind it all (light: added)
  if (!dead) { ctx.globalCompositeOperation = "lighter";
    const hr = M.halo * (1 + .45 * Math.min(1, glow)) * size; if (!lowQ) { const g = ctx.createRadialGradient(.1 * hu, -.05 * hu, .1 * hu, .1 * hu, -.05 * hu, hr * hu); g.addColorStop(0, LK.halo); g.addColorStop(1, LK.halo0);
    ctx.globalAlpha = alpha * (.12 + .6 * Math.max(0, Math.min(1, glow) - .3)); ctx.fillStyle = g; ctx.fillRect((.1 - hr) * hu, (-.05 - hr) * hu, hr * 2 * hu, hr * 2 * hu); }
    const cr = M.core * (1 + .3 * Math.min(1, glow)) * size, cg = ctx.createRadialGradient(.22 * hu, -.08 * hu, .05 * hu, .22 * hu, -.08 * hu, cr * hu); cg.addColorStop(0, LK.core); cg.addColorStop(1, LK.core0);
    ctx.globalAlpha = alpha * (.55 + .4 * Math.min(1, glow)); ctx.fillStyle = cg; ctx.fillRect((.22 - cr) * hu, (-.08 - cr) * hu, cr * 2 * hu, cr * 2 * hu);
    // charged, its mane blazes: a larger ghost of the back layer, added (light), swelling and flickering
    const ra = Math.max(0, Math.min(1.2, glow) - .6) * 1.6; if (ra > 0) { const L = M.layers[0];
      maneLayer(ctx, hu, lowQ ? Math.max(5, Math.round(L.n * M.low)) : L.n, .25, cx, cy, M.root[0], M.root[1], M.from + 25, M.span + 50, L.len * 1.25, mk * (1 + .06 * Math.sin(tt * 9)), L.w * 1.2, bend, tt * 1.4, flick * 1.5, false, false);
      const rg = ctx.createRadialGradient(.05 * hu, -.02 * hu, .3 * hu, .05 * hu, -.02 * hu, 1.45 * hu); rg.addColorStop(0, LK.ray); rg.addColorStop(1, LK.ray0); ctx.fillStyle = rg; ctx.globalAlpha = alpha * Math.min(.85, ra); ctx.fill(); }
    ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = alpha; }
  // the mane: the long back layer of locks, the mass over their roots, the middle layer over the mass
  for (let li = 0; li < M.layers.length; li++) { const L = M.layers[li], n = lowQ ? Math.max(5, Math.round(L.n * M.low)) : L.n;
    if (li === 1) { NPT = 0; const mm = M.mass, sw = flick ? .03 * Math.sin(tt * 2.2) : 0; for (let i = 0; i < mm.length; i += 2) push(mm[i] * (.72 + .13 * mk) - (mm[i] < -.5 ? bend - M.bend : 0) * .25 + sw * (mm[i + 1] > .3 ? 1 : 0), mm[i + 1] * (.74 + .13 * mk));
      ctx.beginPath(); smoothClosed(ctx, hu); const g = ctx.createRadialGradient(.12 * hu, -.02 * hu, .1 * hu, -.1 * hu, .1 * hu, 1.08 * hu), C = dead ? LK.deadMass : LK.maneMass; for (let i = 0; i < 4; i++) g.addColorStop(LK.maneMassAt[i], C[i]); ctx.fillStyle = g; ctx.fill(); }
    maneLayer(ctx, hu, n, L.off, cx, cy, M.root[0] * L.root, M.root[1] * L.root, M.from, M.span, L.len, mk, L.w, bend, tt, flick, false, false);
    maneFill(ctx, hu, dead ? LK.deadMane : li ? LK.maneMid : LK.maneBack);
    if (li === 1 && !lowQ && !dead) { maneLayer(ctx, hu, n, L.off, cx, cy, M.root[0] * L.root, M.root[1] * L.root, M.from, M.span, L.len, mk, L.w, bend, tt, flick, false, true); ctx.strokeStyle = LK.rim; ctx.lineWidth = Math.max(.7, hu * .014); ctx.globalAlpha = alpha * .16; ctx.stroke(); ctx.globalAlpha = alpha; } }
  // the face: the jaw (and the furnace in the open mouth), the ear, the skull
  const ja = jaw * FC.open, R = dead ? LK.dead : LK.face, lw = Math.max(.8, hu * .028);
  if (ja > .04) { const m = FC.mouth; ctx.beginPath(); ctx.moveTo(FC.hinge[0] * hu, FC.hinge[1] * hu); ctx.lineTo(.1 * hu, .17 * hu); ctx.lineTo(m[0] * hu, m[1] * hu); ctx.lineTo(rotX(.49, .2, ja) * hu, rotY(.49, .2, ja) * hu); ctx.lineTo(rotX(.2, .17, ja) * hu, rotY(.2, .17, ja) * hu); ctx.closePath();
    const g = ctx.createRadialGradient(.12 * hu, .16 * hu, .02 * hu, .2 * hu, .18 * hu, .45 * hu); g.addColorStop(0, dead ? LK.mouth : LK.furnace); g.addColorStop(.45, dead ? LK.mouth : LK.furnaceMid); g.addColorStop(1, dead ? LK.mouth : LK.furnace0); ctx.fillStyle = g; ctx.fill(); }
  jawPoints(ja); ctx.beginPath(); smoothClosed(ctx, hu); ctx.strokeStyle = LK.featureDeep; ctx.lineWidth = lw * 1.4; ctx.globalAlpha = alpha * .7; ctx.stroke(); ctx.globalAlpha = alpha;
  { const g = ctx.createLinearGradient(0, .1 * hu, 0, .34 * hu); g.addColorStop(0, R[2]); g.addColorStop(1, R[3]); ctx.fillStyle = g; } ctx.fill();
  if (ja > .04) { const F2 = FC.fangLow, bx = rotX(F2[0], F2[1], ja), by = rotY(F2[0], F2[1], ja); ctx.fillStyle = dead ? LK.dead[0] : LK.fang; ctx.beginPath(); ctx.moveTo((bx - .025) * hu, by * hu); ctx.lineTo((bx + .005) * hu, (by - F2[2] * Math.min(1, jaw * 1.5)) * hu); ctx.lineTo((bx + .03) * hu, by * hu); ctx.closePath(); ctx.fill(); }
  NPT = 0; for (let i = 0; i < FC.skull.length; i += 2) push(FC.skull[i], FC.skull[i + 1]);
  ctx.beginPath(); smoothClosed(ctx, hu); ctx.strokeStyle = LK.feature; ctx.lineWidth = lw * 1.6; ctx.globalAlpha = alpha * .75; ctx.stroke(); ctx.globalAlpha = alpha;
  { const g = ctx.createRadialGradient(.2 * hu, -.2 * hu, .02 * hu, .2 * hu, -.12 * hu, .55 * hu); for (let i = 0; i < 4; i++) g.addColorStop(LK.faceAt[i], R[i]); ctx.fillStyle = g; } ctx.fill();
  if (!dead) { ctx.save(); ctx.clip(); const g = ctx.createRadialGradient(.24 * hu, -.16 * hu, .05 * hu, .24 * hu, -.16 * hu, .4 * hu); g.addColorStop(0, LK.core); g.addColorStop(1, LK.core0);
    ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha * (.12 + .7 * Math.max(0, Math.min(1, glow) - .45)); ctx.fillStyle = g; ctx.fillRect(-.2 * hu, -.6 * hu, .9 * hu, .9 * hu); ctx.restore(); ctx.globalAlpha = alpha;
    NPT = 0; for (let i = 0; i < FC.skull.length; i += 2) push(FC.skull[i], FC.skull[i + 1]); ctx.beginPath(); smoothClosed(ctx, hu); }
  // its features, inside the skull: the cheek turning from the light, the muzzle's pad, the heavy brow over the socket, the light down its
  // brow and bridge, the nose leather, the lip, the snarl on its bridge
  ctx.save(); ctx.clip(); ctx.lineCap = "round";
  const so = FC.socket, ey = FC.eye, ch = FC.cheek, mz = FC.muzzle, B = FC.brow, BR = FC.bridge, N = FC.nose, LP = FC.lip, SN = FC.snarl;
  if (!lowQ) { const g = ctx.createRadialGradient(ch[0] * hu, ch[1] * hu, .02 * hu, ch[0] * hu, ch[1] * hu, ch[2] * hu); g.addColorStop(0, LK.shade); g.addColorStop(1, LK.shade0); ctx.fillStyle = g; ctx.fillRect((ch[0] - ch[2]) * hu, (ch[1] - ch[2]) * hu, ch[2] * 2 * hu, ch[2] * 2 * hu); }
  if (!lowQ) { const g = ctx.createRadialGradient((mz[0] - .02) * hu, (mz[1] - .03) * hu, .01 * hu, mz[0] * hu, mz[1] * hu, mz[2] * hu); g.addColorStop(0, R[0]); g.addColorStop(1, LK.pad0); ctx.globalAlpha = alpha * .55; ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(mz[0] * hu, mz[1] * hu, mz[2] * hu, mz[3] * hu, 0, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = alpha * .9; ctx.fillStyle = LK.featureDeep; ctx.beginPath(); ctx.ellipse(so[0] * hu, so[1] * hu, so[2] * hu, so[3] * hu, ey[4], 0, TAU); ctx.fill(); // the socket
  ctx.globalAlpha = alpha * .7; ctx.strokeStyle = LK.featureDeep; ctx.lineWidth = lw * 1.8; ctx.beginPath(); ctx.moveTo(B[0] * hu, B[1] * hu); ctx.quadraticCurveTo(B[2] * hu, B[3] * hu, B[4] * hu, B[5] * hu); ctx.stroke(); // the brow's heavy ridge
  ctx.globalAlpha = alpha * (dead ? .25 : .8); ctx.strokeStyle = dead ? LK.dead[0] : LK.rim; ctx.lineWidth = lw * 1.5; ctx.beginPath(); ctx.moveTo(BR[0] * hu, BR[1] * hu); ctx.quadraticCurveTo(BR[2] * hu, BR[3] * hu, BR[4] * hu, BR[5] * hu); ctx.quadraticCurveTo(BR[6] * hu, BR[7] * hu, BR[8] * hu, BR[9] * hu); ctx.stroke(); // the light down its brow and bridge
  ctx.globalAlpha = alpha; ctx.fillStyle = dead ? LK.dead[3] : LK.nose; ctx.beginPath(); ctx.moveTo(N[0] * hu, N[1] * hu); ctx.quadraticCurveTo(N[2] * hu, N[3] * hu, N[4] * hu, N[5] * hu); ctx.lineTo(N[6] * hu, N[7] * hu); ctx.closePath(); ctx.fill(); // the nose
  ctx.strokeStyle = LK.featureDeep; ctx.lineWidth = lw * 1.3; ctx.globalAlpha = alpha * .9; ctx.beginPath(); ctx.moveTo(LP[0] * hu, LP[1] * hu); ctx.quadraticCurveTo(LP[2] * hu, LP[3] * hu, LP[4] * hu, LP[5] * hu); ctx.quadraticCurveTo(LP[6] * hu, LP[7] * hu, LP[8] * hu, LP[9] * hu); ctx.stroke(); // the lip
  const snarl = Math.max(.2, jaw); ctx.lineWidth = lw; ctx.globalAlpha = alpha * .55 * snarl; ctx.beginPath(); for (let i = 0; i < 3; i++) { const x0 = SN[0] + i * SN[2]; ctx.moveTo(x0 * hu, (SN[1] + i * .012) * hu); ctx.quadraticCurveTo((x0 + .03) * hu, (SN[1] + .04 + i * .01) * hu, (x0 + .012) * hu, (SN[1] + .08 + i * .012) * hu); } ctx.stroke(); // the snarl
  ctx.restore(); ctx.globalAlpha = alpha;
  // the eye: a burning slit deep under the brow (shut, fallen)
  if (!dead) { const ex = ey[0] * hu, eyy = ey[1] * hu, a = ey[4], c = Math.cos(a), s2 = Math.sin(a), L = ey[2] * hu, H = ey[3] * hu * (.8 + .5 * Math.min(1, glow));
    if (!lowQ) { const r = (.05 + .08 * Math.min(1, glow)) * hu, g = ctx.createRadialGradient(ex, eyy, .005 * hu, ex, eyy, r); g.addColorStop(0, LK.eyeGlow); g.addColorStop(1, LK.eyeGlow0); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha * (.5 + .5 * Math.min(1, glow)); ctx.fillStyle = g; ctx.fillRect(ex - r, eyy - r, r * 2, r * 2); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = alpha; }
    ctx.fillStyle = LK.eye; ctx.beginPath(); ctx.moveTo(ex - c * L, eyy - s2 * L); ctx.quadraticCurveTo(ex - s2 * H * 2, eyy + c * H * 2 - H * .4, ex + c * L, eyy + s2 * L); ctx.quadraticCurveTo(ex + s2 * H * 2, eyy - c * H * 2, ex - c * L, eyy - s2 * L); ctx.closePath(); ctx.fill(); }
  else { ctx.strokeStyle = LK.deadEmber; ctx.globalAlpha = alpha * .6; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo((ey[0] - ey[2]) * hu, ey[1] * hu); ctx.lineTo((ey[0] + ey[2]) * hu, (ey[1] - .02) * hu); ctx.stroke(); ctx.globalAlpha = alpha; }
  // the upper fang over the lip
  if (ja > .04) { const F1 = FC.fangUp; ctx.fillStyle = dead ? LK.dead[0] : LK.fang; ctx.beginPath(); ctx.moveTo((F1[0] - .03) * hu, (F1[1] - .01) * hu); ctx.lineTo((F1[0] - .005) * hu, (F1[1] + F1[2] * Math.min(1, jaw * 1.4)) * hu); ctx.lineTo((F1[0] + .025) * hu, (F1[1] - .01) * hu); ctx.closePath(); ctx.fill(); }
  // blinding as it charges: the face whitening
  if (glow > .65 && !dead) { NPT = 0; for (let i = 0; i < FC.skull.length; i += 2) push(FC.skull[i], FC.skull[i + 1]); ctx.beginPath(); smoothClosed(ctx, hu); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha * Math.min(.55, (glow - .65) * 1.1); ctx.fillStyle = LK.face[1]; ctx.fill(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = alpha; }
  // the front ruff over the face's back edge (the seam between face and mane hidden)
  { const Rf = M.ruff; maneLayer(ctx, hu, lowQ ? Math.max(5, Math.round(Rf.n * M.low)) : Rf.n, 0, Rf.center[0], Rf.center[1], Rf.root[0], Rf.root[1], Rf.from, Rf.span, Rf.len, mk, Rf.w, bend * .8, tt, flick, true, false);
    maneFill(ctx, hu, dead ? LK.deadMane : LK.maneFront); }
  if (voidK > 0) { ctx.globalAlpha = alpha * voidK * .7; ctx.strokeStyle = A.voidRim; ctx.lineWidth = Math.max(2, u * .06); ctx.beginPath(); ctx.ellipse(.05 * hu, 0, 1.05 * hu, 1.05 * hu, 0, 0, TAU); ctx.stroke(); }
  // where its breath pours from (its mouth, in the world)
  { const m = FC.mouth, lx = m[0] * hu, ly = (m[1] + .04) * hu, ct = Math.cos(tilt), st = Math.sin(tilt), mx = (lx * ct - ly * st) * f, my = lx * st + ly * ct, cr = Math.cos(rot), sr = Math.sin(rot); MOUTH.x = x + mx * cr - my * sr; MOUTH.y = y + mx * sr + my * cr; }
  ctx.restore();
}
// The comet: a blazing head along its heading with a long tail behind.
function drawComet(ctx, e, x, y, u, k, t, fade) {
  const h = sunHeading(e), a = Math.atan2(h.y, h.x), len = 3.2 * u;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = fade * k;
  const g = ctx.createLinearGradient(-len, 0, u * .6, 0); g.addColorStop(0, "rgba(255,90,20,0)"); g.addColorStop(.6, "rgba(255,150,40,.75)"); g.addColorStop(1, "rgba(255,250,220,1)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(u * .75, 0); ctx.quadraticCurveTo(0, -u * .75, -len, -u * .12); ctx.lineTo(-len, u * .12); ctx.quadraticCurveTo(0, u * .75, u * .75, 0); ctx.fill();
  ctx.fillStyle = A.red; ctx.globalAlpha = fade * k * .7; for (let i = 0; i < 5; i++) { const ph = (t * 3 + i / 5) % 1; ctx.beginPath(); ctx.arc(-len * ph, Math.sin(i * 2.1 + t * 9) * u * .35 * ph, u * .1 * (1 - ph), 0, TAU); ctx.fill(); }
  ctx.globalAlpha = fade * k; ctx.fillStyle = A.core; ctx.beginPath(); ctx.arc(u * .2, 0, u * .42, 0, TAU); ctx.fill();
  ctx.restore();
}
// The flamethrower's stream from its mouth along its heading (world space; SUN.breath.length), flickering blobs.
function drawBreathStream(ctx, e, x, y, s, t, fade) {
  const h = sunHeading(e), len = SUN.breath.length * s, half = SUN.breath.arc * Math.PI / 360;
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < S.breathBlobs; i++) { const ph = ((t * 2.4 + i / S.breathBlobs) % 1), d = ph * len, w = Math.tan(half) * d * .9 + s * .15, off = Math.sin(i * 2.7 + t * 11) * w * .5;
    const px = x + h.x * d - h.y * off, py = y + h.y * d * .7 + h.x * off * .7 + ph * s * .5, r = w * .55 + s * .1, k = fade * (1 - ph);
    ctx.fillStyle = ph < .25 ? A.flameHot : ph < .6 ? A.flame : A.red; ctx.globalAlpha = k * .3; ctx.beginPath(); ctx.arc(px, py, r * 1.25, 0, TAU); ctx.fill(); // a soft edge about each billow
    ctx.globalAlpha = k * .7; ctx.beginPath(); ctx.arc(px, py, r * .75, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ---------------------------------------------------------------- its ground and air
// Fires, fang marks, bite marks in flight, suns, crescents, eruptions, bursts. `capture`: Close View's floor (only what lies on the ground).
export function drawSunGround(ctx, e, s, now = 0, { quiet = false, capture = false } = {}) {
  const F = e?.sunFx; if (!F) return false; const t = quiet ? 0 : now / 1000;
  const gx = (x) => (x + .5) * s, gy = (y) => (y + .72) * s;
  ctx.save(); ctx.lineCap = "round";
  // fires on the ground: a scorched ring, flickering tongues
  for (const q of F.flames) { if (!q.on) continue; const k = q.t / (q.life || 1), x = gx(q.x), y = gy(q.y), r = q.r * s, a = Math.max(0, Math.min(1, (1 - k) * 3)) * Math.min(1, q.t * 6);
    ctx.globalAlpha = a * .6; ctx.fillStyle = "#3a1208"; ctx.beginPath(); ctx.ellipse(x, y, r, r * .5, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = a * .85; ctx.fillStyle = A.red; ctx.beginPath(); ctx.ellipse(x, y, r * .85, r * .4, 0, 0, TAU); ctx.fill();
    if (!capture) for (let i = 0; i < 4; i++) { const ph = (t * 1.6 + i * .27 + q.x * .13) % 1, ox = Math.cos(i * 1.9 + q.y) * r * .45, h = s * (.25 + .35 * (1 - ph)) * (q.kind ? .8 : 1);
      ctx.globalAlpha = a * (1 - ph * .6); ctx.fillStyle = i % 2 ? A.flame : A.ember; ctx.beginPath(); ctx.moveTo(x + ox - s * .1, y); ctx.quadraticCurveTo(x + ox - s * .05, y - h * .6, x + ox + Math.sin(t * 9 + i) * s * .05, y - h); ctx.quadraticCurveTo(x + ox + s * .07, y - h * .5, x + ox + s * .1, y); ctx.closePath(); ctx.fill(); } }
  // the eruptions' warning glows (on the ground): growing, pulsing; then the burst
  for (const q of F.erupts) { if (!q.on || !q.armed) continue; const x = gx(q.x), y = gy(q.y), r = q.r * s;
    if (q.t < q.warn) { const k = q.t / q.warn; ctx.globalAlpha = .3 + .5 * k; ctx.fillStyle = "rgba(255,120,30,.35)"; ctx.beginPath(); ctx.ellipse(x, y, r * (.35 + .65 * k), r * .5 * (.35 + .65 * k), 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = A.flame; ctx.lineWidth = Math.max(2, s * .06); ctx.globalAlpha = .55 + .45 * Math.sin(t * 22); ctx.beginPath(); ctx.ellipse(x, y, r, r * .5, 0, 0, TAU); ctx.stroke(); continue; }
    if (capture) continue; const k = Math.min(1, (q.t - q.warn) / (q.live || .3)); ctx.globalAlpha = 1 - k * .7;
    const g = ctx.createLinearGradient(x, y, x, y - s * 3); g.addColorStop(0, A.flameHot); g.addColorStop(.5, A.flame); g.addColorStop(1, "rgba(200,40,20,0)"); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - r * .8, y); ctx.quadraticCurveTo(x - r * .3, y - s * 2 * (.5 + k), x, y - s * 3 * (.6 + .4 * k)); ctx.quadraticCurveTo(x + r * .3, y - s * 2 * (.5 + k), x + r * .8, y); ctx.closePath(); ctx.fill(); }
  if (!capture) {
    // fang marks in the air: curved slashes at head height, gold-white with a red edge; faint until they arm
    for (const q of F.fangs) { if (!q.on) continue; const k = q.t / (q.life || 1), armed = q.t >= SUN.bite.arm, ax = gx(q.x0), ay = gy(q.y0) - s * 1.1, bx = gx(q.x1), by = gy(q.y1) - s * 1.1;
      ctx.globalAlpha = (armed ? 1 : .45) * Math.max(0, 1 - k * k) * (q.spent ? .5 : 1); ctx.strokeStyle = A.red; ctx.lineWidth = Math.max(3, q.r * s * 1.3); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2 + s * .15, (ay + by) / 2 + s * .2, bx, by); ctx.stroke();
      ctx.strokeStyle = A.flameHot; ctx.lineWidth = Math.max(1.5, q.r * s * .5); ctx.stroke(); }
    // a launched bite mark: two arcs of glowing fangs closing on each other
    for (const q of F.shots) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y) - s * 1, a = Math.atan2(q.vy, q.vx), r = q.r * s * 1.4;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = .45; ctx.fillStyle = A.flame; ctx.beginPath(); ctx.ellipse(-r * .8, 0, r * 1.4, r * .5, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      for (const sd of [-1, 1]) { ctx.strokeStyle = A.red; ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.arc(0, sd * r * .15, r, sd < 0 ? Math.PI * 1.1 : Math.PI * .15, sd < 0 ? Math.PI * 1.85 : Math.PI * .9); ctx.stroke();
        ctx.fillStyle = A.flameHot; for (let i = 0; i < 4; i++) { const b = (sd < 0 ? Math.PI * 1.2 : Math.PI * .25) + i * .17 * Math.PI, fx = Math.cos(b) * r, fy = sd * r * .15 + Math.sin(b) * r; ctx.beginPath(); ctx.moveTo(fx - s * .04, fy); ctx.lineTo(fx * .7, fy * .7 - sd * s * .02); ctx.lineTo(fx + s * .04, fy); ctx.closePath(); ctx.fill(); } }
      ctx.restore(); }
    // small suns, their little coronas turning
    for (const q of F.orbs) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y) - s * .9, r = q.r * s;
      ctx.globalAlpha = .35; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(gx(q.x), gy(q.y), r * .8, r * .3, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = A.coronaRed; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 3; ctx.beginPath(); ctx.moveTo(x + Math.cos(a + .35) * r, y + Math.sin(a + .35) * r); ctx.lineTo(x + Math.cos(a) * r * 1.7, y + Math.sin(a) * r * 1.7); ctx.lineTo(x + Math.cos(a - .35) * r, y + Math.sin(a - .35) * r); ctx.fill(); }
      ctx.fillStyle = A.outline; ctx.beginPath(); ctx.arc(x, y, r * 1.06, 0, TAU); ctx.fill(); ctx.fillStyle = A.orb; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = A.core; ctx.beginPath(); ctx.arc(x - r * .2, y - r * .2, r * .5, 0, TAU); ctx.fill(); }
    // crescent shockwaves: standing up out of the ground (rising), running outward
    for (const q of F.waves) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y), rise = q.rise > 0 ? 1 - q.rise / SUN.pounce.rise : 1, h = s * 1.5 * rise, w = q.r * s * 2.2, a = Math.atan2(q.dy, q.dx), px = -Math.sin(a), py = Math.cos(a) * .5;
      ctx.globalAlpha = .9; ctx.fillStyle = A.flame; ctx.strokeStyle = A.red; ctx.lineWidth = Math.max(1.5, s * .05);
      ctx.beginPath(); ctx.moveTo(x - px * w, y - py * w); ctx.quadraticCurveTo(x + Math.cos(a) * s * .35, y + Math.sin(a) * s * .2 - h * 1.25, x + px * w, y + py * w); ctx.quadraticCurveTo(x + Math.cos(a) * s * .1, y - h * .55, x - px * w, y - py * w); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    for (const q of F.bursts) { if (!q.on) continue; const k = q.t / (q.total || 1), x = gx(q.x), y = gy(q.y), r = q.r * s * (.4 + .8 * k); ctx.globalAlpha = Math.max(0, 1 - k);
      if (q.kind === 4) { ctx.fillStyle = A.voidSmoke + ".8)"; for (let i = 0; i < 9; i++) { const a = i * 2.4, d = r * (.3 + .9 * k); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .5 - s * .6 * k, s * .22 * (1 - k * .5), 0, TAU); ctx.fill(); }
        ctx.strokeStyle = A.flameHot; ctx.lineWidth = Math.max(2, s * .1 * (1 - k)); ctx.beginPath(); ctx.ellipse(x, y - s * .5, r, r * .55, 0, 0, TAU); ctx.stroke(); continue; }
      ctx.strokeStyle = q.kind === 1 ? A.flameHot : q.kind === 3 ? A.goldLight : A.flame; ctx.lineWidth = Math.max(2, s * .09 * (1 - k)); ctx.beginPath(); ctx.ellipse(x, y - (q.kind === 1 ? s * .9 : 0), r, r * .55, 0, 0, TAU); ctx.stroke(); }
  }
  ctx.restore(); return true;
}
// Its darkness, over everything (the Wayfarer, creatures and the Titan itself): a near-opaque zone with a ragged, crawling edge.
export function drawSunDark(ctx, e, s, now = 0, { quiet = false } = {}) {
  const D = e?.sunFx?.dark, k = sunDarkLevel(D); if (!(k > 0)) return false;
  const t = quiet ? 0 : now / 1000, x = (D.x + .5) * s, y = (D.y + .6) * s, r = D.r * Math.max(.05, D.grow) * s, n = 28;
  ctx.save();
  ctx.globalAlpha = k * .55; ctx.fillStyle = A.darkEdge + "1)"; ctx.beginPath();
  for (let i = 0; i <= n; i++) { const a = i / n * TAU, rr = r * (1.08 + .06 * Math.sin(a * 5 + t * 1.3) + .04 * Math.sin(a * 9 - t * 2.1)); if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .72); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .72); }
  ctx.fill();
  ctx.globalAlpha = k * SUN.dark.opacity; ctx.fillStyle = A.dark + "1)"; ctx.beginPath();
  for (let i = 0; i <= n; i++) { const a = i / n * TAU, rr = r * (1 + .05 * Math.sin(a * 6 - t * 1.6) + .03 * Math.sin(a * 11 + t)); if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .72); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .72); }
  ctx.fill(); ctx.restore(); return true;
}
// The Nova Lion (its Echo): a cone of flame from the Wayfarer along the pour's aim.
export function drawNovaFlame(ctx, q, s, now = 0, quiet = false) {
  if (!q) return false; const t = quiet ? 0 : now / 1000, x = q.x * s, y = q.y * s + s * .1, len = SUN_ECHO.length * s, half = SUN_ECHO.arc * Math.PI / 360;
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 10; i++) { const ph = (t * 2.8 + i / 10) % 1, d = ph * len, w = Math.tan(half) * d * .85 + s * .1, off = Math.sin(i * 2.3 + t * 12) * w * .5;
    ctx.globalAlpha = (1 - ph) * .8; ctx.fillStyle = ph < .3 ? A.flameHot : ph < .65 ? A.flame : A.red; ctx.beginPath(); ctx.arc(x + q.ax * d - q.ay * off, y + q.ay * d + q.ax * off, w * .5 + s * .08, 0, TAU); ctx.fill(); }
  ctx.restore(); return true;
}
// The HUD's void icon: a dark sun with its stacks, the ring its time left.
export function drawSunVoidIcon(ctx, x, y, s, save, now = 0, quiet = false) {
  const n = sunVoidStacks(save); if (!(n > 0)) return false; const c = save.sunTitan.cripple, r = s * .26, k = Math.max(0, Math.min(1, (Number(c?.left) || 0) / CRIPPLE.duration)), pulse = quiet ? 1 : .94 + .06 * Math.sin(now / 150);
  ctx.save(); ctx.lineWidth = Math.max(2, r * .28); ctx.strokeStyle = "rgba(0,0,0,.5)"; ctx.beginPath(); ctx.arc(x, y, r * 1.3, 0, TAU); ctx.stroke();
  ctx.strokeStyle = A.voidRim; ctx.beginPath(); ctx.arc(x, y, r * 1.3, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
  ctx.fillStyle = A.coronaRed; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.beginPath(); ctx.moveTo(x + Math.cos(a + .3) * r * .7, y + Math.sin(a + .3) * r * .7); ctx.lineTo(x + Math.cos(a) * r * 1.05 * pulse, y + Math.sin(a) * r * 1.05 * pulse); ctx.lineTo(x + Math.cos(a - .3) * r * .7, y + Math.sin(a - .3) * r * .7); ctx.fill(); }
  ctx.fillStyle = "#120a1c"; ctx.beginPath(); ctx.arc(x, y, r * .72, 0, TAU); ctx.fill(); ctx.strokeStyle = A.voidRim; ctx.lineWidth = Math.max(1, r * .12); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.max(8, Math.round(r * .9))}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(n), x + r * 1.05, y + r * .95);
  ctx.restore(); return true;
}
