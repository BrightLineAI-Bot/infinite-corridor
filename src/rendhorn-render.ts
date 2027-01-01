// The Rendhorn in the Standard View (Close View shows this drawing on its card, as the Watcher's Swordsman's): the capture scene's brute
// as a creature. A posed figure in its own space (f forward, r right, z up, in tiles), turned to its facing and projected standing up (its
// height straight up the screen, its depth tilted down at REND_LOOK.tilt, as the Swordsman's rig: watcher-sword-render.ts RIG.tilt), drawn
// back to front as solid, shaded volumes: so a turn or its whirling spiral shows the figure from the front, the three-quarter, the side and
// the back in turn, each drawn (its chest or its back, its face or its mane), never a flat card flipped. From its pose contract only
// (rendhorn-moves.ts; never timing).
//
// Pass 2 (Tim, 2026-12-31: "balloon-limbed and cartoony"; the bar is the Swordsman's finish): one body, never parts. Every limb is one
// tapering chain (its muscle bellies swelling into round joint caps as wide as the limb), the trunk one lofted shape (a V from the hulking
// chest and shoulders to the waist, the trapezius' yoke over it), each shaded as one from one ramp and one screen light (a lava rim on its
// shadow edge, the shadow side and the body each the part's own shape stepped back from the light, a lit band down its length), and the
// whole figure carries ONE silhouette outline drawn behind every part. Anatomy: the bare chest's pectoral plates and the belly's planes
// (its back's spine and shoulder blades when it turns away); fur grown on the shoulders, the back, the flanks and the legs in clumped
// locks; the head held forward under great ram horns (one swept, tapering, ridged tube each), ember eyes under a heavy brow, a fanged jaw;
// goat legs (a heavy thigh, the knee forward, the reverse-bent hock, a lean cannon, a cloven hoof); bat wings with finger bones and
// membranes, half-furled at rest; in its right fist a colossal black slab of a greatsword with a cold bevel and a hard edge highlight.
//
// Drawing only; nothing here feeds back into the game. Colours are REND_INK's (alpha by globalAlpha); the pose's joints are one
// preallocated table written each draw, projected into another, and the draw order one preallocated list sorted in place; nothing is
// allocated per frame. Reduced motion or safe mode (`quiet`): nothing moves with the clock (no flap, no flicker), the figure holds its pose.
//
// The empowered form (rendhorn.ts REND_EMPOWERED; e.rendEmpowered): the same figure in the Questing Beast's skin (REND_INK_EMPOWERED: its
// ash-violet hide, its dark membrane, its dark horn tipped with pale bone, its ember eyes) with its markings: the ember veins that burn
// through the Questing Beast's hide, here over the chest, the back and the forearms. Its fist raised to the sky (e.rhCall) and its blade
// (e.rhCharge) crackle with red and black lightning. On the ground (drawRendhornGround): each bolt a jagged forked line down from the sky in
// red and black (a bright core, a red body, dark edges), a short wash of light where it lands (one flash a bolt, inside FLASH_LIMITS), then
// a scorch that cools; reduced motion: no flash, the bolt held still (its shape fixed) and shown a little longer. Close View captures the
// ground into its floor (opts.capture): there a bolt is its discharge on the ground (a forked star and its scorch), not the column.
import { drawBeastTells } from "./beast-tells-draw.ts";
import { REND, REND_VIEW, REND_ART, BEAST_SHIFT, REND_EMPOWERED, isRendhorn } from "./rendhorn.ts";
import { drawPackMonster } from "./monster-render.ts"; // the Questing Beast's own drawing, for the shift between the two (drawBeastShift)

const TAU = Math.PI * 2, U = REND, V = REND_VIEW, A = REND_ART;
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const lerp = (a, b, k) => a + (b - a) * k;
let S_ = 32, OX = 0, OY = 0; const SX = { x: 0, y: 0 };
function scr(x, y, z) { SX.x = (x + .5) * S_ + OX; SX.y = (y + .6 - z * V.lift) * S_ + OY; return SX; } // its ground point: the tile's centre, .6 down (beast-tells.ts BEAST_TELL_KINDS.rendhorn.oy)
// The body's frame this draw: its place, facing (cf, sf), the scale; PU its pixels per tile.
const B = { x: 0, y: 0, cf: 1, sf: 0, k: 1 }; let PU = 32;
const PT = { x: 0, y: 0, d: 0 };
function at(f, r, z) { const wx = B.cf * f - B.sf * r, wy = B.sf * f + B.cf * r; PT.x = (B.x + .5) * S_ + OX + wx * PU; PT.y = (B.y + .6) * S_ + OY + (wy * L.tilt - z) * PU; PT.d = wy; return PT; }
const depthOf = (f, r) => B.sf * f + B.cf * r; // nearer the viewer (south) is larger

// ---------------------------------------------------------------- its build (presentation only: tiles at the view's scale)
const f_ = Object.freeze;
export const REND_LOOK = f_({
  tilt: .36, // depth's share of the screen's height
  hip: f_({ f: -.04, r: .2, z: 1.0 }),
  // the goat's leg: thigh, shin (to the hock), cannon (to the fetlock), pastern; half-widths at hip, knee, hock, fetlock, toe; the bellies
  // ([how much thicker, where along]) of thigh, gaskin, cannon, pastern
  leg: f_({ thigh: .45, shin: .45, cannon: .28, splay: 1.25, tuck: .11, w: f_([.2, .1, .064, .046, .05]), belly: f_([f_([1.3, .36]), f_([1.42, .26]), f_([1, .5]), f_([1, .5])]) }),
  shoulder: f_({ f: .1, r: .47, z: 1.64 }),
  // the arm: half-widths at shoulder, elbow, wrist; the bellies of biceps and the heavy forearm; the fist; the deltoid (where, how long, how thick)
  arm: f_({ upper: .44, fore: .45, w: f_([.15, .085, .06]), belly: f_([f_([1.26, .42]), f_([1.95, .3])]), fist: .12, delt: f_([.24, .42, .18]) }),
  pelvis: f_({ f: -.04, z: .98 }), top: f_({ f: .1, z: 1.7 }), neck: f_({ f: .21, z: 1.76 }), head: f_({ f: .45, z: 1.87 }),
  // the trunk lofted through levels [t (pelvis 0 .. shoulders 1), forward offset, half-width, half-depth]: shoulders, chest, ribs, waist, hips, under
  trunk: f_([f_([1, -.02, .46, .26]), f_([.8, .04, .48, .31]), f_([.56, .03, .36, .27]), f_([.32, 0, .25, .2]), f_([.1, 0, .27, .21]), f_([-.06, 0, .21, .17])]),
  yoke: f_([-.08, .1, .22, .34, .12]), // the trapezius over the shoulders: forward offset, rise, half-extents f, r, z
  // the head (its own frame: forward, right, up from HEAD): masses [f, r, z, ef, er, ez]: cranium, brow, muzzle, jaw
  skull: f_([f_([-.01, 0, .04, .14, .14, .125]), f_([.09, 0, .075, .075, .15, .05]), f_([.19, 0, -.035, .12, .1, .085]), f_([.11, 0, -.1, .11, .12, .06])]),
  headScale: 1.45, hornScale: 1.18, // pass 3 (Tim: "a bigger, more readable face and head"): the head's own frame scaled, its horns a little less
  neckW: f_([.19, .15]),
  eye: f_([.17, .082, .018]), eyeR: .036,
  // a horn, root to tip ([f, r, z, half-width], the head's frame): out of the temple, back and up, out wide over the shoulder, curling
  // forward and down, its point turned up: a ram's sweep with a bull's reach
  horn: f_([f_([.01, .12, .07, .07]), f_([-.1, .25, .21, .064]), f_([-.09, .44, .35, .055]), f_([.04, .6, .33, .045]), f_([.19, .67, .23, .034]), f_([.33, .65, .15, .022]), f_([.45, .6, .21, .006])]),
  // bat wings (side +1): the root on the back, elbow, wrist, four finger tips, the flank the membrane ends on; folded (half-furled at rest:
  // the wrist a peak over its head, the fingers hanging, the membrane draped behind) and spread
  wing: f_({ root: f_([-.18, .17, 1.6]), body: f_([-.2, .2, 1.04]),
    folded: f_([f_([-.3, .38, 1.98]), f_([-.38, .52, 2.16]), f_([-.44, .74, 1.46]), f_([-.54, .66, 1.08]), f_([-.54, .52, .84]), f_([-.42, .38, .8])]),
    spread: f_([f_([-.26, .74, 2.06]), f_([-.3, 1.26, 2.36]), f_([-.36, 2.02, 2.16]), f_([-.46, 2.1, 1.58]), f_([-.5, 1.74, 1.0]), f_([-.42, 1.2, .8])]) }),
  tail: f_([f_([-.2, 0, 1.0]), f_([-.38, 0, .86]), f_([-.48, 0, .64])]),
  // the screen light (from the upper left, as the Swordsman's): the rim's sliver, the shadow side's share of a part's width, the lit band
  // (offset, width), the highlight; the silhouette's width (tiles) and its shift away from the light; the rim's strength near and far
  light: f_({ x: -.6, y: -.8, rim: .016, shade: .55, lit: .3, litW: .42, hi: .56, sil: .028, silShift: .8, rimA: .3, rimFar: .07 }), // pass 3: rimA .62 -> .3, rimFar .22 -> .07 (Tim: quieter inner orange lines)
});
const L = REND_LOOK, LT = L.light;
// Its ramps (darkest to brightest), the lava's rim; the sword's black iron; the horn's bone; the membrane.
export const REND_INK = f_({
  ink: "#060405",
  fur: f_({ deep: "#100809", shade: "#221416", base: "#3a2422", lit: "#5e3a2f", hi: "#80523f", rim: "#ff6a34" }),
  skin: f_({ deep: "#1f0e0e", shade: "#3c1d1a", base: "#5a2f28", lit: "#844c3c", hi: "#b4735c", rim: "#ff7a40" }),
  horn: f_({ deep: "#4a3a28", shade: "#8a7556", base: "#c2ae8a", lit: "#e4d6b8", hi: "#fff4dc", rim: "#ffb070", tip: "#2e2219" }),
  wing: f_({ deep: "#240a0b", shade: "#3e1311", base: "#64211a", lit: "#8e3a26", glow: "#c4562c", edge: "#d9774a", vein: "#2a0c0b", bone: "#3e2a22", boneLit: "#a08066", knuckle: "#c4a488" }),
  iron: f_({ deep: "#09090c", base: "#1b1c21", lit: "#2f3138", sheen: "#474a55", bevel: "#7c8290", edge: "#eef2fa", rim: "#ff7034", grip: "#3a2416", wrap: "#6a4630" }),
  hoof: "#17110f", hoofLit: "#5a4a40", eye: "#ffb347", eyeCore: "#fff1c4", eyeGlow: "rgba(255,140,40,.35)", tooth: "#ead9b8", mouth: "#0a0304",
});
// The empowered form's skin: the Questing Beast's (monster-render.ts BODY.questingBeast's palette ["#4a4650", "#141218", "#ff4a3a",
// "#f2ece0"], close-view-beast-questing.ts's lifted ramp): an ash-violet hide for its fur and its bare chest, the dark membrane edged in
// oxblood, its dark horn with pale bone tips, ember eyes, the blade's rim and its veins in its ember red.
export const REND_INK_EMPOWERED = f_({
  ink: "#060508",
  fur: f_({ deep: "#0f0d13", shade: "#201c27", base: "#35313e", lit: "#504a5a", hi: "#716a7c", rim: "#ff4238" }),
  skin: f_({ deep: "#17131b", shade: "#2b2631", base: "#3f3947", lit: "#5a5364", hi: "#847c8e", rim: "#ff4a3a" }),
  horn: f_({ deep: "#110e14", shade: "#201b25", base: "#2e2934", lit: "#4a4452", hi: "#cfc6b8", rim: "#ff6a5a", tip: "#f2ece0" }),
  wing: f_({ deep: "#0c0a0f", shade: "#17131c", base: "#221d27", lit: "#332b39", glow: "#6e1c2a", edge: "#8c2e3e", vein: "#09070b", bone: "#2e2a34", boneLit: "#6a6375", knuckle: "#f2ece0" }),
  iron: f_({ deep: "#08080b", base: "#19191e", lit: "#2c2d34", sheen: "#454651", bevel: "#7a7f8d", edge: "#f2f0f8", rim: "#ff2e3e", grip: "#2e2430", wrap: "#5a4656" }),
  hoof: "#0e0c10", hoofLit: "#4a4452", eye: "#ff4a3a", eyeCore: "#fff1d8", eyeGlow: "rgba(255,52,48,.4)", tooth: "#f2ece0", mouth: "#07040a",
  vein: "#ff4a3a", veinCore: "#ffc2a8", veinGlow: "rgba(255,58,48,.32)",
});
// Its lightning (both views): the bolt's dark edge, red body and bright core, its glow, the wash where it lands, the scorch and its embers.
export const REND_BOLT_LOOK = f_({
  edge: "rgba(14,0,6,.92)", body: "#d40f2c", core: "#ffe8ec", glow: "rgba(214,16,44,.3)", wash: "rgba(255,70,80,1)", scorch: "rgba(16,6,10,.6)", ember: "#ff3a3a",
  sky: 8.5 /* tiles up: where a bolt comes from */, segs: 8, jag: .42, fork: .55, edgeW: .22, bodyW: .11, coreW: .04, washR: 2.2, washPeak: .28, washMs: 110, scorchR: .72, flicker: 16,
});
let IK = REND_INK; // the ink this draw (the empowered form's: REND_INK_EMPOWERED)

// ---------------------------------------------------------------- the pose: joints in its own space (preallocated, written each draw)
// Each joint is [f, r, z]; the side's are written for its left (-1) and right (+1) as indexed below. PX, PY, PD: each joint projected.
const NJ = 48, J = new Float64Array(NJ * 3), PX = new Float64Array(NJ), PY = new Float64Array(NJ), PD = new Float64Array(NJ);
const HIP = [0, 1], KNEE = [2, 3], HOCK = [4, 5], FET = [6, 7], TOE = [8, 9], SHO = [10, 11], ELB = [12, 13], WRI = [14, 15], FIST = [16, 17];
const TIP = 18, HAND = 19, HEAD = 20, NECK = 21, WROOT = [22, 23], WEL = [24, 25], WWR = [26, 27], WT = [[28, 30, 32, 34], [29, 31, 33, 35]], WBOD = [36, 37], PEL = 38, TOP = 39, TL0 = 40, TL1 = 41, TL2 = 42;
function setJ(i, f, r, z) { J[i * 3] = f; J[i * 3 + 1] = r; J[i * 3 + 2] = z; }
const jf = (i) => J[i * 3], jr = (i) => J[i * 3 + 1], jz = (i) => J[i * 3 + 2];
// Two-bone reach: from `a` toward target `t` with bone lengths l1, l2, the middle joint bent toward `bend` (a direction); writes `mid`.
function twoBone(a, tf, tr, tz, l1, l2, bf, br, bz, mid, end) {
  const af = jf(a), ar = jr(a), az = jz(a); let dx = tf - af, dy = tr - ar, dz = tz - az; let d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
  const max = (l1 + l2) * .999; if (d > max) { dx *= max / d; dy *= max / d; dz *= max / d; d = max; }
  const ex = af + dx, ey = ar + dy, ez = az + dz; setJ(end, ex, ey, ez);
  const ux = dx / d, uy = dy / d, uz = dz / d, cosA = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), along = l1 * cosA, up = Math.sqrt(Math.max(0, l1 * l1 - along * along));
  let px = bf - ux * (bf * ux + br * uy + bz * uz), py = br - uy * (bf * ux + br * uy + bz * uz), pz = bz - uz * (bf * ux + br * uy + bz * uz); const pl = Math.sqrt(px * px + py * py + pz * pz) || 1; px /= pl; py /= pl; pz /= pl;
  setJ(mid, af + ux * along + px * up, ar + uy * along + py * up, az + uz * along + pz * up);
}
// The blade: its hand's place and the blade's direction, blended from the pose's keys (rest, a cut's arc, overhead, the chop, the drag).
const SW = { hf: 0, hr: 0, hz: 0, df: 0, dr: 0, dz: 0 };
function blend(hf, hr, hz, df, dr, dz, k) { if (!(k > 0)) return; SW.hf = lerp(SW.hf, hf, k); SW.hr = lerp(SW.hr, hr, k); SW.hz = lerp(SW.hz, hz, k); SW.df = lerp(SW.df, df, k); SW.dr = lerp(SW.dr, dr, k); SW.dz = lerp(SW.dz, dz, k); }
function swordPose(e, crouch, t, quiet) {
  const swing = Number(e.rhSwing) || 0, raise = clamp01(Number(e.rhRaise) || 0), chop = clamp01(Number(e.rhChop) || 0), drag = clamp01(Number(e.rhDrag) || 0), walk = clamp01(Number(e.rhWalk) || 0);
  const sway = quiet ? 0 : Math.sin((Number(e.rhGait) || 0) * Math.PI) * .05 * walk;
  // rest: carried low at its side, the point trailing on the ground behind it
  SW.hf = .24 + sway; SW.hr = .62; SW.hz = .86 - crouch * .2; SW.df = lerp(.28, -.6, walk); SW.dr = lerp(.42, .2, walk); SW.dz = lerp(-.62, -.62, walk);
  const cutting = e.rhMove === "rhCleave" || e.rhMove === "rhThunder" || (e.rhMove === "rhRend" && e.rhPhase === "windup" && Math.abs(swing) < 1.2);
  const ph = swing * 1.65, wS = cutting ? 1 : Math.min(1, Math.abs(swing) * 2.2); // a cut: the blade level, swept round an arc from its right (-1) to its left (+1)
  blend(.22 + .34 * Math.cos(ph), .08 - .58 * Math.sin(ph), 1.36 - crouch * .2, Math.cos(ph), -Math.sin(ph), -.06, wS);
  blend(.02, .14, 2.22 - crouch * .3, -.35, .05, .94, raise); // overhead: the blade up and back over its shoulder
  blend(.72, .08, .8 - crouch * .2, .72, .02, -.7, chop); // driven into the ground ahead
  blend(-.02, .72, .76, -.88, .3, -.36, drag); // dragged beside and behind it
  const m = Math.sqrt(SW.df * SW.df + SW.dr * SW.dr + SW.dz * SW.dz) || 1; SW.df /= m; SW.dr /= m; SW.dz /= m;
}
let CR = 0;
function pose(e, t, quiet) {
  const walk = clamp01(Number(e.rhWalk) || 0), crouch = clamp01(Number(e.rhCrouch) || 0) * .32 + clamp01(Number(e.rhStagger) || 0) * .12, gait = (Number(e.rhGait) || 0) * Math.PI;
  const punch = Number(e.rhPunch) || 0, side = Number(e.rhPunchSide) < 0 ? -1 : 1, hammer = clamp01(Number(e.rhHammer) || 0), reach = clamp01(Number(e.rhReach) || 0), air = Math.max(0, Number(e.rhAir) || 0), call = clamp01(Number(e.rhCall) || 0);
  const breathe = quiet ? 0 : Math.sin(t * 1.7) * .012; CR = crouch;
  swordPose(e, crouch, t, quiet);
  // the trunk: the pelvis over the hips, the shoulders' line hunched forward with a crouch
  setJ(PEL, L.pelvis.f, 0, L.pelvis.z - crouch); setJ(TOP, L.top.f + crouch * .3, 0, L.top.z - crouch + breathe);
  // legs: the hip over each hoof; walking, the hooves step (a lifted swing, a planted push); aloft they tuck
  for (let sd = -1; sd <= 1; sd += 2) { const i = sd < 0 ? 0 : 1, ph = gait + (sd < 0 ? 0 : Math.PI), sw = Math.sin(ph) * .3 * walk, lift = Math.max(0, Math.cos(ph)) * .16 * walk, tuck = clamp01(air / .6) * .35;
    setJ(HIP[i], L.hip.f, sd * L.hip.r, L.hip.z - crouch);
    const hf = sw + .04 - tuck * .2, hz = lift + tuck, hr = sd * (L.hip.r + .05);
    // the goat's leg: the thigh down and forward to the knee, the shin back to the hock, the cannon down to the fetlock, the hoof
    setJ(TOE[i], hf + .1, hr, hz); setJ(FET[i], hf - .02, hr, hz + .08);
    // pass 3 (Tim: "the reverse bend must read from the front too"): the knee splays out and the hock tucks in under it, so the leg zigzags
    // seen from the front as well as from the side
    twoBone(HIP[i], jf(FET[i]) - .1, hr - sd * L.leg.tuck, jz(FET[i]) + L.leg.cannon * .94, L.leg.thigh, L.leg.shin, 1, sd * L.leg.splay, 0, KNEE[i], HOCK[i]); }
  for (let sd = -1; sd <= 1; sd += 2) { const i = sd < 0 ? 0 : 1; setJ(SHO[i], L.shoulder.f + crouch * .3, sd * L.shoulder.r, L.shoulder.z - crouch + breathe); }
  setJ(NECK, L.neck.f + crouch * .32, 0, L.neck.z - crouch); setJ(HEAD, L.head.f + crouch * .38, 0, L.head.z - crouch * 1.08 + breathe);
  for (let sd = -1; sd <= 1; sd += 2) { const i = sd < 0 ? 0 : 1, swordArm = sd > 0, gs = quiet ? 0 : Math.sin(gait + (sd < 0 ? Math.PI : 0)) * .1 * walk;
    // the target for this fist: the sword hand follows the blade's grip; the free hand hangs, punches, reaches into the rent, hammers
    let tf, tr, tz;
    if (swordArm) { tf = SW.hf; tr = SW.hr; tz = SW.hz; }
    else { tf = .18 + gs; tr = -.64; tz = .86 - crouch * .6; }
    const pk = side === sd ? punch : 0;
    if (pk > 0) { tf = lerp(tf, .98, pk); tr = lerp(tr, sd * .16, pk); tz = lerp(tz, 1.42 - crouch * .4, pk); }
    else if (pk < 0) { tf = lerp(tf, -.28, -pk); tr = lerp(tr, sd * .66, -pk); tz = lerp(tz, 1.58 - crouch * .4, -pk); }
    if (!swordArm && reach > 0) { tf = lerp(tf, 1.02, reach); tr = lerp(tr, -.12, reach); tz = lerp(tz, 1.48 - crouch * .4, reach); }
    if (!swordArm && call > 0) { tf = lerp(tf, .34, call); tr = lerp(tr, -.36, call); tz = lerp(tz, 2.62 - crouch * .4, call); } // the empowered form's fist thrown at the sky, calling the lightning
    if (hammer > 0) { const up = Math.min(1, hammer / .6), down = Math.max(0, (hammer - .6) / .4); const uf = .12, ur = sd * .14, uz = 2.3 - crouch * .4, df = .62, dr = sd * .2, dz = .26;
      tf = lerp(lerp(tf, uf, up), df, down); tr = lerp(lerp(tr, ur, up), dr, down); tz = lerp(lerp(tz, uz, up), dz, down); }
    twoBone(SHO[i], tf, tr, tz, L.arm.upper, L.arm.fore, -.5, sd * .8, -.25, ELB[i], WRI[i]);
    const ux = jf(WRI[i]) - jf(ELB[i]), uy = jr(WRI[i]) - jr(ELB[i]), uz = jz(WRI[i]) - jz(ELB[i]), m = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1;
    setJ(FIST[i], jf(WRI[i]) + ux / m * L.arm.fist * .9, jr(WRI[i]) + uy / m * L.arm.fist * .9, jz(WRI[i]) + uz / m * L.arm.fist * .9); }
  // the sword hangs from the right fist along the blade's direction (if the hand fell short of its grip, the blade follows the hand)
  const fi = FIST[1]; setJ(HAND, jf(fi), jr(fi), jz(fi)); setJ(TIP, jf(fi) + SW.df * V.sword, jr(fi) + SW.dr * V.sword, Math.max(-.02, jz(fi) + SW.dz * V.sword));
  // wings: half-furled down its back, or spread; aloft they beat
  const wings = clamp01(Number(e.rhWings) || 0), beat = !quiet && (air > .15 || wings > .6) ? Math.sin(t * (air > .15 ? 11 : 3)) * (air > .15 ? .32 : .06) : 0;
  for (let sd = -1; sd <= 1; sd += 2) { const i = sd < 0 ? 0 : 1, W = L.wing, s = wings, lift = beat * s;
    setJ(WROOT[i], W.root[0] + crouch * .25, sd * W.root[1], W.root[2] - crouch);
    for (let k = 0; k < 6; k++) { const a = W.folded[k], b = W.spread[k], ix = k === 0 ? WEL[i] : k === 1 ? WWR[i] : WT[i][k - 2];
      setJ(ix, lerp(a[0], b[0], s) + crouch * .25, sd * lerp(a[1], b[1], s), lerp(a[2], b[2], s) - crouch + lift * (k + 1) * .22); }
    setJ(WBOD[i], W.body[0], sd * W.body[1], W.body[2] - crouch); }
  const T = L.tail, wag = quiet ? 0 : Math.sin(t * 1.3) * .04; setJ(TL0, T[0][0], 0, T[0][2] - crouch); setJ(TL1, T[1][0], wag, T[1][2] - crouch * .8); setJ(TL2, T[2][0], wag * 2.5, T[2][2] - crouch * .6);
  for (let i = 0; i < NJ; i++) { const p = at(J[i * 3], J[i * 3 + 1], J[i * 3 + 2]); PX[i] = p.x; PY[i] = p.y; PD[i] = p.d; }
}

// ---------------------------------------------------------------- one body: the path builders (screen space; ox, oy a shift)
// Every subpath is wound one way (counter-clockwise on the screen), so a part's subpaths fill and clip as one.
function segSub(ctx, ax, ay, bx, by, w0, w1, belly, along, ox, oy) { const dx = bx - ax, dy = by - ay, m = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / m, ny = dx / m, pm = (w0 + (w1 - w0) * along) * belly * 1.1, mx = ax + dx * along + ox, my = ay + dy * along + oy;
  ctx.moveTo(ax + ox + nx * w0, ay + oy + ny * w0); ctx.quadraticCurveTo(mx + nx * pm, my + ny * pm, bx + ox + nx * w1, by + oy + ny * w1); ctx.lineTo(bx + ox - nx * w1, by + oy - ny * w1); ctx.quadraticCurveTo(mx - nx * pm, my - ny * pm, ax + ox - nx * w0, ay + oy - ny * w0); ctx.closePath(); }
function disc(ctx, x, y, r) { ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU, true); }
// A body-frame ellipsoid's screen ellipse (its half-extents along f, r and z).
function blob(ctx, f, r, z, ef, er, ez, ox, oy) { const c = at(f, r, z), hx = Math.sqrt((ef * B.cf) ** 2 + (er * B.sf) ** 2) * PU, hy = Math.sqrt(((ef * B.sf) ** 2 + (er * B.cf) ** 2) * L.tilt * L.tilt + ez * ez) * PU;
  ctx.moveTo(c.x + ox + hx, c.y + oy); ctx.ellipse(c.x + ox, c.y + oy, Math.max(.5, hx), Math.max(.5, hy), 0, 0, TAU, true); }
// A limb: joints (indices), half-widths (tiles) at each, the bellies between; `cap0` the first joint's round cap.
const CH = { n: 0, p: new Int32Array(5), w: new Float64Array(5), b: new Float64Array(4), a: new Float64Array(4), cap0: true, arm: -1 };
function legChain(i) { const c = CH, W = L.leg.w, Bl = L.leg.belly; c.n = 5; c.p[0] = HIP[i]; c.p[1] = KNEE[i]; c.p[2] = HOCK[i]; c.p[3] = FET[i]; c.p[4] = TOE[i]; for (let k = 0; k < 5; k++) c.w[k] = W[k] * PU; for (let k = 0; k < 4; k++) { c.b[k] = Bl[k][0]; c.a[k] = Bl[k][1]; } c.cap0 = true; c.arm = -1; }
function armChain(i) { const c = CH, W = L.arm.w, Bl = L.arm.belly; c.n = 3; c.p[0] = SHO[i]; c.p[1] = ELB[i]; c.p[2] = WRI[i]; for (let k = 0; k < 3; k++) c.w[k] = W[k] * PU; for (let k = 0; k < 2; k++) { c.b[k] = Bl[k][0]; c.a[k] = Bl[k][1]; } c.cap0 = true; c.arm = i; }
function tailChain() { const c = CH; c.n = 3; c.p[0] = TL0; c.p[1] = TL1; c.p[2] = TL2; c.w[0] = .055 * PU; c.w[1] = .036 * PU; c.w[2] = .02 * PU; c.b[0] = c.b[1] = 1; c.a[0] = c.a[1] = .5; c.cap0 = true; c.arm = -1; }
function chainPath(ctx, ox, oy) { const c = CH, n = c.n, P = c.p;
  for (let i = 0; i + 1 < n; i++) segSub(ctx, PX[P[i]], PY[P[i]], PX[P[i + 1]], PY[P[i + 1]], c.w[i], c.w[i + 1], c.b[i], c.a[i], ox, oy);
  for (let i = c.cap0 ? 0 : 1; i < n; i++) disc(ctx, PX[P[i]] + ox, PY[P[i]] + oy, c.w[i]);
  if (c.arm >= 0) { const s = P[0], e = P[1], h = P[2], dx = PX[e] - PX[s], dy = PY[e] - PY[s], Ln = Math.sqrt(dx * dx + dy * dy) || 1, D = L.arm.delt, rot = Math.atan2(dy, dx), cx = PX[s] + dx * D[0] + ox, cy = PY[s] + dy * D[0] + oy, rx = Math.max(PU * D[2], Ln * D[1]); // the deltoid, a cap of muscle over the arm's top
    ctx.moveTo(cx + Math.cos(rot) * rx, cy + Math.sin(rot) * rx); ctx.ellipse(cx, cy, rx, PU * D[2], rot, 0, TAU, true);
    const fx = PX[h] - PX[e], fy = PY[h] - PY[e], fm = Math.sqrt(fx * fx + fy * fy) || 1, r = PU * L.arm.fist; disc(ctx, PX[h] + fx / fm * r * .55 + ox, PY[h] + fy / fm * r * .55 + oy, r); } } // the fist
// The trunk: lofted through its levels (each the widest it shows from here, so it turns with depth), the yoke over its shoulders.
const LV = { x: new Float64Array(8), y: new Float64Array(8), h: new Float64Array(8), v: new Float64Array(8) };
function trunkGeom() { const T = L.trunk, pf = jf(PEL), pz = jz(PEL), tf = jf(TOP), tz = jz(TOP);
  for (let k = 0; k < T.length; k++) { const q = T[k], f = lerp(pf, tf, q[0]) + q[1], z = lerp(pz, tz, q[0]), c = at(f, 0, z); LV.x[k] = c.x; LV.y[k] = c.y;
    LV.h[k] = Math.sqrt((q[3] * B.cf) ** 2 + (q[2] * B.sf) ** 2) * PU; LV.v[k] = Math.sqrt((q[3] * B.sf) ** 2 + (q[2] * B.cf) ** 2) * L.tilt * PU; } }
function trunkPath(ctx, ox, oy) { const n = L.trunk.length, X = LV.x, Y = LV.y, Hh = LV.h, Vv = LV.v;
  // down its left side, round under the hips, up its right side, over the shoulders (counter-clockwise)
  ctx.moveTo(X[0] - Hh[0] + ox, Y[0] + oy);
  for (let k = 1; k < n; k++) { const x = X[k] - Hh[k] + ox, y = Y[k] + oy; if (k < n - 1) { const x2 = X[k + 1] - Hh[k + 1] + ox, y2 = Y[k + 1] + oy; ctx.quadraticCurveTo(x, y, (x + x2) / 2, (y + y2) / 2); } else ctx.lineTo(x, y); }
  ctx.ellipse(X[n - 1] + ox, Y[n - 1] + oy, Hh[n - 1], Math.max(1, Vv[n - 1] + PU * .05), 0, Math.PI, 0, true);
  for (let k = n - 2; k >= 0; k--) { const x = X[k] + Hh[k] + ox, y = Y[k] + oy; if (k > 0) { const x2 = X[k - 1] + Hh[k - 1] + ox, y2 = Y[k - 1] + oy; ctx.quadraticCurveTo(x, y, (x + x2) / 2, (y + y2) / 2); } else ctx.lineTo(x, y); }
  ctx.ellipse(X[0] + ox, Y[0] + oy, Hh[0], Math.max(1, Vv[0] + PU * .04), 0, 0, -Math.PI, true); ctx.closePath();
  const Y_ = L.yoke; blob(ctx, jf(TOP) + Y_[0], 0, jz(TOP) + Y_[1], Y_[2], Y_[3], Y_[4], ox, oy); }
// The head: the neck rising thick out of the yoke into it, the cranium, the brow, the muzzle and the jaw (the head's own frame).
function headPath(ctx, ox, oy) { const hf = jf(HEAD), hz = jz(HEAD), S = L.skull, Nw = L.neckW;
  segSub(ctx, PX[NECK], PY[NECK], PX[HEAD], PY[HEAD], Nw[0] * PU, Nw[1] * PU, 1, .5, ox, oy); disc(ctx, PX[NECK] + ox, PY[NECK] + oy, Nw[0] * PU);
  for (let k = 0; k < S.length; k++) { const m = S[k]; blob(ctx, hf + m[0] * HS, m[1] * HS, hz + m[2] * HS, m[3] * HS, m[4] * HS, m[5] * HS, ox, oy); } }
// A horn: one swept tube along its points, tapering to the tip (screen edges from the path's own normals).
const HS = L.headScale, HK = L.hornScale, HN = L.horn.length, HXL = new Float64Array(HN), HYL = new Float64Array(HN), HXR = new Float64Array(HN), HYR = new Float64Array(HN), HCX = new Float64Array(HN), HCY = new Float64Array(HN);
let HSD = 1;
function hornGeom(sd) { const H = L.horn, bf = jf(HEAD), bz = jz(HEAD); HSD = sd;
  for (let k = 0; k < HN; k++) { const p = at(bf + H[k][0] * HK, sd * H[k][1] * HK, bz + H[k][2] * HK); HCX[k] = p.x; HCY[k] = p.y; }
  for (let k = 0; k < HN; k++) { const a = Math.max(0, k - 1), b = Math.min(HN - 1, k + 1), dx = HCX[b] - HCX[a], dy = HCY[b] - HCY[a], m = Math.sqrt(dx * dx + dy * dy) || 1, w = H[k][3] * HK * PU;
    HXL[k] = HCX[k] - dy / m * w; HYL[k] = HCY[k] + dx / m * w; HXR[k] = HCX[k] + dy / m * w; HYR[k] = HCY[k] - dx / m * w; } }
function hornPath(ctx, ox, oy) { // one subpath: along one edge to the tip, back along the other, smoothed through the points
  ctx.moveTo(HXL[0] + ox, HYL[0] + oy);
  for (let k = 1; k < HN - 1; k++) ctx.quadraticCurveTo(HXL[k] + ox, HYL[k] + oy, (HXL[k] + HXL[k + 1]) / 2 + ox, (HYL[k] + HYL[k + 1]) / 2 + oy);
  ctx.lineTo(HCX[HN - 1] + ox, HCY[HN - 1] + oy); ctx.lineTo((HXR[HN - 1] + HXR[HN - 2]) / 2 + ox, (HYR[HN - 1] + HYR[HN - 2]) / 2 + oy);
  for (let k = HN - 2; k >= 1; k--) ctx.quadraticCurveTo(HXR[k] + ox, HYR[k] + oy, (HXR[k] + HXR[k - 1]) / 2 + ox, (HYR[k] + HYR[k - 1]) / 2 + oy);
  ctx.lineTo(HXR[0] + ox, HYR[0] + oy); ctx.closePath(); disc(ctx, HCX[0] + ox, HCY[0] + oy, L.horn[0][3] * HK * PU); }
// A wing: the membrane (the front edge from the root along the arm to the wrist, scalloped from finger tip to finger tip, back to the flank)
// and its bones (silhouette: the membrane alone, the bones lie inside it).
let WI = 0;
function wingPath(ctx, ox, oy) { const i = WI, T = WT[i]; ctx.moveTo(PX[WROOT[i]] + ox, PY[WROOT[i]] + oy); ctx.lineTo(PX[WEL[i]] + ox, PY[WEL[i]] + oy); ctx.lineTo(PX[WWR[i]] + ox, PY[WWR[i]] + oy);
  let px = PX[WWR[i]], py = PY[WWR[i]]; const wx = px, wy = py;
  for (let k = 0; k < 5; k++) { const ix = k < 4 ? T[k] : WBOD[i], qx = PX[ix], qy = PY[ix];
    if (k === 0) ctx.lineTo(qx + ox, qy + oy); else { const mx = (px + qx) / 2, my = (py + qy) / 2; ctx.quadraticCurveTo(mx + (wx - mx) * .3 + ox, my + (wy - my) * .3 + oy, qx + ox, qy + oy); } // the scallop: the membrane's edge sags toward the wrist between the tips
    px = qx; py = qy; }
  ctx.closePath(); }
// The mane: clumped locks along the yoke, swept back and up (fur grown on its shoulders and back).
const MANE = f_([-.36, -.24, -.12, 0, .12, .24, .36]);
function lockSub(ctx, x0, y0, x1, y1, w, bend, ox, oy) { const dx = x1 - x0, dy = y1 - y0, m = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / m, ny = dx / m, mx = (x0 + x1) / 2 + nx * bend, my = (y0 + y1) / 2 + ny * bend;
  ctx.moveTo(x0 + nx * w + ox, y0 + ny * w + oy); ctx.quadraticCurveTo(mx + nx * w * .5 + ox, my + ny * w * .5 + oy, x1 + ox, y1 + oy); ctx.quadraticCurveTo(mx - nx * w * .4 + ox, my - ny * w * .4 + oy, x0 - nx * w + ox, y0 - ny * w + oy); ctx.closePath(); }
function manePath(ctx, ox, oy) { const tf = jf(TOP), tz = jz(TOP);
  for (let k = 0; k < MANE.length; k++) { const r = MANE[k], a = Math.abs(r), b = at(tf - .12 - a * .1, r, tz + .12 - a * a * .5), bx = b.x, by = b.y, e = at(tf - .3 - a * .1, r * 1.12, tz + .2 - a * .5 + (k % 2 ? .04 : 0)); lockSub(ctx, bx, by, e.x, e.y, PU * (.07 - a * .05), PU * .02, ox, oy); } }

// ---------------------------------------------------------------- shading (Tim's "one body"): a part is its own shape, shaded as one
// The figure's one outline, behind every part: each part's shape stepped away from the light, stroked and filled in ink.
let SIL = false;
function sil(ctx, build) { const w = Math.max(.8, PU * LT.sil), ox = -LT.x * w * LT.silShift, oy = -LT.y * w * LT.silShift; ctx.beginPath(); build(ctx, ox, oy); ctx.strokeStyle = IK.ink; ctx.lineWidth = w * 2; ctx.stroke(); ctx.fillStyle = IK.ink; ctx.fill(); }
function shifted(ctx, build, r, color) { ctx.beginPath(); build(ctx, LT.x * r, LT.y * r); ctx.fillStyle = color; ctx.fill(); }
// Fill `build` in its ramp: the rim (the lava's light on the shadow edge), the shadow side, the body; leaves the part clipped (restore after).
function body(ctx, build, C, far, wpx) { const base = far ? C.shade : C.base, dark = far ? C.deep : C.shade, r1 = Math.max(1, PU * LT.rim), ga = ctx.globalAlpha;
  ctx.beginPath(); build(ctx, 0, 0); ctx.fillStyle = base; ctx.fill(); ctx.save(); ctx.clip();
  ctx.fillStyle = C.rim; ctx.globalAlpha = ga * (far ? LT.rimFar : LT.rimA); ctx.fill(); ctx.globalAlpha = ga;
  shifted(ctx, build, r1, dark); shifted(ctx, build, r1 + wpx * LT.shade, base); }
// The lit band down a chain, round through its joints, and its bellies' highlights.
function litBands(ctx, C, far) { const c = CH, n = c.n, P = c.p; ctx.strokeStyle = far ? C.base : C.lit; ctx.lineCap = "round";
  for (let i = 0; i + 1 < n; i++) { const w = (c.w[i] + c.w[i + 1]) / 2, o = w * LT.lit; ctx.lineWidth = Math.max(1, w * LT.litW); ctx.beginPath(); ctx.moveTo(PX[P[i]] + LT.x * o, PY[P[i]] + LT.y * o); ctx.lineTo(PX[P[i + 1]] + LT.x * o, PY[P[i + 1]] + LT.y * o); ctx.stroke(); }
  if (!far && PU > 40) { ctx.strokeStyle = C.hi; ctx.lineWidth = Math.max(.8, PU * .014); ctx.beginPath(); for (let i = 0; i + 1 < Math.min(n, 3); i++) { const a = P[i], b = P[i + 1], o = (c.w[i] + c.w[i + 1]) / 2 * LT.hi; ctx.moveTo(PX[a] + (PX[b] - PX[a]) * .16 + LT.x * o, PY[a] + (PY[b] - PY[a]) * .16 + LT.y * o); ctx.lineTo(PX[a] + (PX[b] - PX[a]) * .46 + LT.x * o, PY[a] + (PY[b] - PY[a]) * .46 + LT.y * o); } ctx.stroke(); } }
// A lock of fur at (x0, y0) hanging to (x1, y1): filled in the part's ramp (lit on the light's side of it).
function lock(ctx, x0, y0, x1, y1, w, C, far, lit) { ctx.beginPath(); lockSub(ctx, x0, y0, x1, y1, w, w * .4, 0, 0); ctx.fillStyle = far ? C.deep : lit ? C.lit : C.shade; ctx.fill(); }
// A lock rooted at body point (f, r, z), hanging by (df, dr, dz): 3D, so it turns with the body.
function lock3(ctx, f, r, z, df, dr, dz, w, C, far, lit) { const a = at(f, r, z), ax = a.x, ay = a.y, b = at(f + df, r + dr, z + dz); lock(ctx, ax, ay, b.x, b.y, w * PU, C, far, lit); }

// ---------------------------------------------------------------- the parts
function leg(ctx, i, far) { legChain(i); if (SIL) return sil(ctx, chainPath);
  const C = IK.fur; body(ctx, chainPath, C, far, CH.w[1] * 2); litBands(ctx, C, far);
  // the fur: strands combed down the thigh's lit side and over the hock (grown, aligned with the limb: no noise)
  if (PU > 24) { ctx.strokeStyle = far ? C.base : C.lit; ctx.lineWidth = Math.max(.7, PU * .011); ctx.beginPath();
    for (let k = 0; k < 4; k++) { const a = .18 + k * .17, h = HIP[i], kn = KNEE[i], x = lerp(PX[h], PX[kn], a), y = lerp(PY[h], PY[kn], a), w = lerp(CH.w[0], CH.w[1], a) * (.25 + (k % 2) * .25); ctx.moveTo(x + LT.x * w, y + LT.y * w); ctx.quadraticCurveTo(x + LT.x * w * .6 - PU * .01, y + PU * .05, x + LT.x * w * .3 - PU * .02, y + PU * .1); }
    ctx.stroke(); }
  // the bend read in value (pass 3): the shin from knee to hock faces back and down, out of the light; the knee's cap and the hock's point catch it
  { const kn = KNEE[i], hk = HOCK[i]; ctx.fillStyle = far ? C.deep : C.shade; ctx.globalAlpha = (ctx.globalAlpha || 1) * .7; ctx.beginPath(); segSub(ctx, PX[kn], PY[kn], PX[hk], PY[hk], CH.w[1] * .8, CH.w[2] * .8, 1.2, .3, LT.x * -1, LT.y * -1); ctx.fill(); ctx.globalAlpha /= .7;
    ctx.fillStyle = far ? C.base : C.hi; ctx.beginPath(); ctx.ellipse(PX[kn] + LT.x * CH.w[1] * .35, PY[kn] + LT.y * CH.w[1] * .35, CH.w[1] * .5, CH.w[1] * .38, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = far ? C.shade : C.lit; ctx.beginPath(); ctx.ellipse(PX[hk] + LT.x * CH.w[2] * .3, PY[hk] + LT.y * CH.w[2] * .3, CH.w[2] * .55, CH.w[2] * .45, 0, 0, TAU); ctx.fill();
    const fe = FET[i]; ctx.strokeStyle = far ? C.base : C.lit; ctx.lineWidth = Math.max(.8, CH.w[3] * .5); ctx.beginPath(); ctx.moveTo(PX[hk] + LT.x * CH.w[2] * .4, PY[hk] + LT.y * CH.w[2] * .4); ctx.lineTo(PX[fe] + LT.x * CH.w[3] * .4, PY[fe] + LT.y * CH.w[3] * .4); ctx.stroke(); } // the cannon's lit front
  ctx.restore();
  // the hock's tuft hanging behind it, past the leg's edge
  { const C2 = C; lock3(ctx, jf(HOCK[i]) - .03, jr(HOCK[i]), jz(HOCK[i]) + .02, -.07, 0, -.13, .03, C2, true, false); }
  // the cloven hoof: two toes split at the front, a heel; black horn with a glint
  const fz = Math.max(0, jz(TOE[i]));
  for (let o = -1; o <= 1; o += 2) { const r = jr(TOE[i]) + o * .03, h = at(jf(FET[i]) - .02, r + o * .005, jz(FET[i]) + .01), hx = h.x, hy = h.y, a = at(jf(TOE[i]) - .04, r + o * .02, fz + .07), ax = a.x, ay = a.y, t = at(jf(TOE[i]) + .07, r + o * .012, fz), tx = t.x, ty = t.y, b = at(jf(TOE[i]) - .04, r, fz), bx = b.x, by = b.y;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(ax, ay); ctx.quadraticCurveTo(tx, ty - PU * .03, tx, ty); ctx.lineTo(bx, by); ctx.closePath(); ctx.fillStyle = IK.hoof; ctx.fill(); ctx.strokeStyle = IK.ink; ctx.lineWidth = Math.max(.8, PU * .018); ctx.stroke();
    if (!far) { ctx.strokeStyle = IK.hoofLit; ctx.lineWidth = Math.max(.7, PU * .012); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo((ax + tx) / 2, (ay + ty) / 2 - PU * .01); ctx.stroke(); } }
}
function arm(ctx, i, far, blood, t, quiet) { armChain(i); if (SIL) return sil(ctx, chainPath);
  const C = IK.skin; body(ctx, chainPath, C, far, CH.w[1] * 2); litBands(ctx, C, far);
  // the forearm's ridge of muscle (the brachioradialis), the knuckles of the fist: lit bumps, not lines
  { const e = ELB[i], w = WRI[i], mx = lerp(PX[e], PX[w], .3), my = lerp(PY[e], PY[w], .3), dx = PX[w] - PX[e], dy = PY[w] - PY[e], m = hyp(dx, dy) || 1, nx = -dy / m, ny = dx / m, s = (nx * LT.x + ny * LT.y) > 0 ? 1 : -1;
    // pass 3 (Tim: "check the arms aren't tube-like"): the biceps' lit mass, the triceps' shadow behind it, the crease of the elbow
    { const sh = SHO[i], ux = PX[e] - PX[sh], uy = PY[e] - PY[sh], ul = hyp(ux, uy) || 1, bx = -uy / ul, by = ux / ul, sb = (bx * LT.x + by * LT.y) > 0 ? 1 : -1, cx = lerp(PX[sh], PX[e], .5), cy = lerp(PY[sh], PY[e], .5), rot = Math.atan2(uy, ux);
      ctx.fillStyle = far ? C.deep : C.shade; ctx.beginPath(); ctx.ellipse(cx - bx * sb * CH.w[0] * .45, cy - by * sb * CH.w[0] * .45, ul * .3, CH.w[0] * .42, rot, 0, TAU); ctx.fill();
      ctx.fillStyle = far ? C.base : C.lit; ctx.beginPath(); ctx.ellipse(cx + bx * sb * CH.w[0] * .3, cy + by * sb * CH.w[0] * .3, ul * .26, CH.w[0] * .4, rot, 0, TAU); ctx.fill();
      if (!far) { ctx.fillStyle = C.hi; ctx.beginPath(); ctx.ellipse(cx + bx * sb * CH.w[0] * .45, cy + by * sb * CH.w[0] * .45 - 1, ul * .1, CH.w[0] * .14, rot, 0, TAU); ctx.fill(); }
      ctx.strokeStyle = C.deep; ctx.lineWidth = Math.max(.8, PU * .016); ctx.beginPath(); ctx.arc(PX[e], PY[e], CH.w[1] * .75, rot + Math.PI * .6, rot + Math.PI * 1.1); ctx.stroke(); }
    { const fx = lerp(PX[e], PX[w], .32), fy = lerp(PY[e], PY[w], .32), rot = Math.atan2(dy, dx); ctx.fillStyle = far ? C.base : C.lit; ctx.beginPath(); ctx.ellipse(fx + nx * s * CH.w[1] * .3, fy + ny * s * CH.w[1] * .3, m * .2, CH.w[1] * .42, rot, 0, TAU); ctx.fill(); } // the forearm's swell below the elbow
    ctx.strokeStyle = far ? C.deep : C.shade; ctx.lineWidth = Math.max(.8, PU * .014); ctx.beginPath(); ctx.moveTo(mx - nx * s * CH.w[1] * .2, my - ny * s * CH.w[1] * .2); ctx.quadraticCurveTo(lerp(PX[e], PX[w], .55) - nx * s * CH.w[1] * .5, lerp(PY[e], PY[w], .55) - ny * s * CH.w[1] * .5, PX[w] - nx * s * CH.w[2] * .3, PY[w] - ny * s * CH.w[2] * .3); ctx.stroke(); }
  if (IK.vein && !far) { const e = ELB[i], w = WRI[i], dx = PX[w] - PX[e], dy = PY[w] - PY[e], m = hyp(dx, dy) || 1, nx = -dy / m, ny = dx / m, mx = lerp(PX[e], PX[w], .6) - nx * CH.w[1] * .15, my = lerp(PY[e], PY[w], .6) - ny * CH.w[1] * .15; VEIN.n = 0; // an ember vein down the forearm
    veinAdd(PX[e] + nx * CH.w[1] * .2, PY[e] + ny * CH.w[1] * .2, mx, my); veinAdd(mx, my, PX[w] + nx * CH.w[2] * .3, PY[w] + ny * CH.w[2] * .3); veins(ctx, .8); }
  ctx.restore();
  if (i === 0 || !SWORDFIST) knuckles(ctx, i, far);
  if (blood > .02 && i === 0) bloodFlame(ctx, FIST[i], blood, t, quiet);
  if (i === 0 && CALL > .05) crackle(ctx, PX[FIST[0]], PY[FIST[0]], PU * (.28 + .2 * CALL), CALL, t, quiet, 0); // its fist calling the lightning
  // the mantle's locks falling over the deltoid's top
  const C2 = IK.fur, sd = i ? 1 : -1; for (let k = 0; k < 3; k++) lock3(ctx, jf(SHO[i]) - .02 + k * .05, jr(SHO[i]) - sd * .06 + sd * k * .03, jz(SHO[i]) + .12, .02, sd * .05, -.2 + k * .04, .05, C2, far, k === 1);
}
let SWORDFIST = true, CALL = 0, CHARGE = 0;
// The empowered form's veins: segments gathered (a preallocated list), then drawn in three passes (glow, vein, core), held still (no pulse).
const VEIN = { n: 0, p: new Float64Array(64) };
function veinAdd(x0, y0, x1, y1) { const v = VEIN; if (v.n * 4 + 4 > v.p.length) return; const P = v.p, k = v.n * 4; P[k] = x0; P[k + 1] = y0; P[k + 2] = x1; P[k + 3] = y1; v.n++; }
function veins(ctx, w = 1) { const v = VEIN, P = v.p, ga = ctx.globalAlpha;
  for (let pass = 0; pass < 3; pass++) { ctx.strokeStyle = pass === 0 ? IK.veinGlow : pass === 1 ? IK.vein : IK.veinCore; ctx.globalAlpha = ga * (pass === 2 ? .7 : 1); ctx.lineWidth = Math.max(pass === 2 ? .5 : .8, PU * w * (pass === 0 ? .05 : pass === 1 ? .018 : .007)); ctx.beginPath();
    for (let i = 0; i < v.n; i++) { const k = i * 4, mx = (P[k] + P[k + 2]) / 2 + (P[k + 3] - P[k + 1]) * .12, my = (P[k + 1] + P[k + 3]) / 2 - (P[k + 2] - P[k]) * .12; ctx.moveTo(P[k], P[k + 1]); ctx.lineTo(mx, my); ctx.lineTo(P[k + 2], P[k + 3]); } ctx.stroke(); }
  ctx.globalAlpha = ga; }
// Red and black lightning crackling round a point (its raised fist) or along a line (its blade: to x1, y1): short jagged arcs, re-drawn a
// few times a second (quiet: held still), a dark edge under a red body and a bright core.
const fr1 = (v) => v - Math.floor(v), hash1 = (a) => fr1(Math.sin(a) * 43758.5453);
function crackle(ctx, x, y, R, k, t, quiet, seed, x1 = NaN, y1 = NaN) { const Bl = REND_BOLT_LOOK, ph = quiet ? 0 : Math.floor(t * Bl.flicker), ga = ctx.globalAlpha, line = Number.isFinite(x1), n = line ? 5 : 5;
  ctx.fillStyle = Bl.glow; for (let i = 0; i < 2; i++) { ctx.globalAlpha = ga * k * (.35 + i * .3); ctx.beginPath(); if (line) { for (let j = 0; j <= 4; j++) { const f = j / 4; ctx.moveTo(lerp(x, x1, f) + R * (.5 - i * .2), lerp(y, y1, f)); ctx.arc(lerp(x, x1, f), lerp(y, y1, f), R * (.5 - i * .2), 0, TAU); } } else ctx.arc(x, y, R * (.75 - i * .3), 0, TAU); ctx.fill(); }
  for (let pass = 0; pass < 3; pass++) { ctx.strokeStyle = pass === 0 ? Bl.edge : pass === 1 ? Bl.body : Bl.core; ctx.globalAlpha = ga * k * (pass === 0 ? .75 : 1); ctx.lineWidth = Math.max(pass === 2 ? .6 : 1, R * (pass === 0 ? .14 : pass === 1 ? .07 : .025)); ctx.beginPath();
    for (let j = 0; j < n; j++) { const u = hash1(seed * 12.9898 + ph * 78.233 + j * 37.719), v = hash1(seed * 4.1 + ph * 9.7 + j * 11.3);
      let px = line ? lerp(x, x1, (j + u) / n) : x, py = line ? lerp(y, y1, (j + u) / n) : y, a = line ? Math.atan2(y1 - y, x1 - x) + (v < .5 ? -1.6 : 1.6) + (u - .5) : -Math.PI / 2 + (j - (n - 1) / 2) * .9 + (u - .5) * .6;
      ctx.moveTo(px, py); for (let q = 1; q <= 3; q++) { const aq = a + (hash1(seed + j * 3.1 + q * 7.7 + ph) - .5) * 1.4, L = R * (line ? .28 : .34) * (1.1 - q * .15); px += Math.cos(aq) * L; py += Math.sin(aq) * L; ctx.lineTo(px, py); } }
    ctx.stroke(); }
  ctx.globalAlpha = ga; }
function knuckles(ctx, i, far) { const e = ELB[i], h = WRI[i], dx = PX[h] - PX[e], dy = PY[h] - PY[e], m = hyp(dx, dy) || 1, ux = dx / m, uy = dy / m, r = PU * L.arm.fist, cx = PX[h] + ux * r * .55, cy = PY[h] + uy * r * .55, C = IK.skin;
  ctx.fillStyle = far ? C.base : C.lit; ctx.beginPath(); for (let q = 0; q < 4; q++) { const a = (q - 1.5) * .42, x = cx + (ux * Math.cos(a) - uy * Math.sin(a)) * r * .72, y = cy + (uy * Math.cos(a) + ux * Math.sin(a)) * r * .72; disc(ctx, x, y, r * .22); } ctx.fill();
  ctx.strokeStyle = C.deep; ctx.lineWidth = Math.max(.7, PU * .012); ctx.beginPath(); ctx.arc(cx, cy, r * .98, Math.atan2(uy, ux) + .9, Math.atan2(uy, ux) + 2.4); ctx.stroke(); } // the curl of the fingers under the knuckles
function bloodFlame(ctx, ix, k, t, quiet) { const cx = PX[ix], cy = PY[ix], R = PU * (.2 + .12 * k), ga = ctx.globalAlpha;
  ctx.fillStyle = A.bloodGlow; ctx.globalAlpha = ga * k; ctx.beginPath(); ctx.arc(cx, cy, R * 2, 0, TAU); ctx.fill();
  for (let j = 0; j < 5; j++) { const fl = quiet ? .8 : .65 + .35 * Math.sin(t * 14 + j * 1.9), a = -Math.PI / 2 + (j - 2) * .45, h = R * (1.1 + .5 * fl), bx = cx + Math.cos(a + Math.PI / 2) * R * .35;
    ctx.globalAlpha = ga * k * .9; ctx.fillStyle = j % 2 ? A.blood : "#ff3a2a"; ctx.beginPath(); ctx.moveTo(bx - R * .3, cy); ctx.quadraticCurveTo(bx + Math.cos(a) * h * .4 - R * .2, cy + Math.sin(a) * h * .5, bx + Math.cos(a) * h, cy + Math.sin(a) * h); ctx.quadraticCurveTo(bx + Math.cos(a) * h * .4 + R * .2, cy + Math.sin(a) * h * .5, bx + R * .3, cy); ctx.closePath(); ctx.fill(); }
  ctx.globalAlpha = ga * k; ctx.fillStyle = A.bloodCore; ctx.beginPath(); ctx.arc(cx, cy - R * .2, R * .35, 0, TAU); ctx.fill(); ctx.globalAlpha = ga;
}
function wing(ctx, i, far, back) { WI = i; if (SIL) return sil(ctx, wingPath);
  const C = IK.wing, ga = ctx.globalAlpha; ctx.beginPath(); wingPath(ctx, 0, 0); ctx.fillStyle = far ? C.deep : C.shade; ctx.fill(); ctx.save(); ctx.clip();
  // pass 3 (Tim: "folded wings show membranes and finger bones, not a dark mass"): each panel between two fingers its own value, darkest at
  // the wrist and lit through toward its free edge (the light behind it), a thin hot line along the scalloped edge; the veins fanning out
  const T = WT[i], wx = PX[WWR[i]], wy = PY[WWR[i]];
  for (let k = 0; k < 4; k++) { const a = k < 3 ? T[k] : T[3], b = k < 3 ? T[k + 1] : WBOD[i], ax = PX[a], ay = PY[a], bx = PX[b], by = PY[b], sx = (ax + bx) / 2 + (wx - (ax + bx) / 2) * .3, sy = (ay + by) / 2 + (wy - (ay + by) / 2) * .3;
    const panel = (from, col, alpha) => { ctx.fillStyle = col; ctx.globalAlpha = ga * alpha; ctx.beginPath(); ctx.moveTo(lerp(wx, ax, from), lerp(wy, ay, from)); ctx.lineTo(ax, ay); ctx.quadraticCurveTo(sx, sy, bx, by); ctx.lineTo(lerp(wx, bx, from), lerp(wy, by, from)); ctx.closePath(); ctx.fill(); };
    const lift = (k % 2 ? .85 : 1);
    panel(.0, far ? C.shade : C.base, .9 * lift); panel(.42, back ? C.lit : far ? C.base : C.lit, (back ? .85 : .55) * lift); if (back && !far) panel(.72, C.glow, .55 * lift);
    ctx.globalAlpha = ga * (far ? .25 : .7); ctx.strokeStyle = back ? C.edge : C.lit; ctx.lineWidth = Math.max(.8, PU * .012); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(sx, sy, bx, by); ctx.stroke(); }
  ctx.globalAlpha = ga;
  ctx.strokeStyle = C.vein; ctx.lineWidth = Math.max(.7, PU * .009); ctx.beginPath(); for (let k = 0; k < 3; k++) { const a = T[k], b = T[k + 1], mx = (PX[a] + PX[b]) / 2, my = (PY[a] + PY[b]) / 2; ctx.moveTo(lerp(wx, mx, .15), lerp(wy, my, .15)); ctx.quadraticCurveTo(lerp(wx, mx, .55) + (PX[a] - PX[b]) * .06, lerp(wy, my, .55), lerp(wx, mx, .88), lerp(wy, my, .88)); ctx.moveTo(lerp(wx, mx, .5), lerp(wy, my, .5)); ctx.lineTo(lerp(lerp(wx, mx, .5), PX[a], .35), lerp(lerp(wy, my, .5), PY[a], .35)); } ctx.stroke(); // the veins between the fingers, branching
  ctx.restore();
  // the bones: the arm (root, elbow, wrist) thick, the four fingers thin and tapering, lit along their tops with a knuckle each; the thumb's claw
  const bone = (a, b, w0, w1) => { ctx.beginPath(); segSub(ctx, PX[a], PY[a], PX[b], PY[b], w0 * PU, w1 * PU, 1, .5, 0, 0); ctx.fill(); };
  ctx.fillStyle = IK.ink; bone(WROOT[i], WEL[i], .062, .046); bone(WEL[i], WWR[i], .046, .036); for (let k = 0; k < 4; k++) bone(WWR[i], T[k], .03, .012);
  ctx.fillStyle = far ? C.deep : C.bone; bone(WROOT[i], WEL[i], .05, .036); bone(WEL[i], WWR[i], .036, .028); ctx.beginPath(); disc(ctx, PX[WEL[i]], PY[WEL[i]], .042 * PU); disc(ctx, PX[WWR[i]], PY[WWR[i]], .036 * PU); ctx.fill();
  for (let k = 0; k < 4; k++) bone(WWR[i], T[k], .022, .007);
  if (!far) { ctx.strokeStyle = C.boneLit; ctx.lineWidth = Math.max(.8, PU * .013); ctx.beginPath(); ctx.moveTo(PX[WROOT[i]] + LT.x * 2, PY[WROOT[i]] + LT.y * 2); ctx.lineTo(PX[WEL[i]] + LT.x * 2, PY[WEL[i]] + LT.y * 2); ctx.lineTo(PX[WWR[i]] + LT.x * 1.5, PY[WWR[i]] + LT.y * 1.5);
    for (let k = 0; k < 4; k++) { ctx.moveTo(PX[WWR[i]] + LT.x, PY[WWR[i]] + LT.y); ctx.lineTo(lerp(PX[WWR[i]], PX[T[k]], .7) + LT.x, lerp(PY[WWR[i]], PY[T[k]], .7) + LT.y); } ctx.stroke();
    ctx.fillStyle = C.knuckle; ctx.beginPath(); for (let k = 0; k < 4; k++) disc(ctx, lerp(PX[WWR[i]], PX[T[k]], .38), lerp(PY[WWR[i]], PY[T[k]], .38), Math.max(.8, PU * .013)); disc(ctx, PX[WEL[i]] + LT.x * 2, PY[WEL[i]] + LT.y * 2, Math.max(.9, PU * .018)); ctx.fill(); }
  { const dx = PX[WWR[i]] - PX[WEL[i]], dy = PY[WWR[i]] - PY[WEL[i]], m = hyp(dx, dy) || 1, x = PX[WWR[i]], y = PY[WWR[i]], c = PU * .07; ctx.fillStyle = IK.horn.base; ctx.beginPath(); ctx.moveTo(x - dy / m * c * .25, y + dx / m * c * .25); ctx.quadraticCurveTo(x + dx / m * c * .8, y + dy / m * c * .8 - c * .5, x + dx / m * c * 1.1 - c * .2, y + dy / m * c - c * .9); ctx.lineTo(x + dy / m * c * .25, y - dx / m * c * .25); ctx.closePath(); ctx.fill(); ctx.strokeStyle = IK.ink; ctx.lineWidth = Math.max(.7, PU * .01); ctx.stroke(); } // the thumb's claw
}
function tail(ctx, far) { tailChain(); if (SIL) return sil(ctx, chainPath); const C = IK.fur; body(ctx, chainPath, C, far, CH.w[0] * 2); ctx.restore(); lock3(ctx, jf(TL2), jr(TL2), jz(TL2) + .03, -.06, 0, -.16, .05, C, far, false); }
function mane(ctx, far) { if (SIL) return sil(ctx, manePath); const C = IK.fur; body(ctx, manePath, C, true, PU * .1); ctx.restore(); }
function trunk(ctx, front) { trunkGeom(); if (SIL) return sil(ctx, trunkPath);
  const C = IK.fur, n = L.trunk.length, wd = LV.h[1] * 2, ga = ctx.globalAlpha; body(ctx, trunkPath, C, false, wd * .28);
  const fv = B.sf, pf = jf(PEL), pz = jz(PEL), tf = jf(TOP), tz = jz(TOP), T = L.trunk;
  const lvl = (kf, rr, fd) => { const k0 = Math.min(n - 2, Math.floor(kf)), a = kf - k0, q = T[k0], p = T[k0 + 1], tq = lerp(q[0], p[0], a); return at(lerp(pf, tf, tq) + lerp(q[1], p[1], a) + lerp(q[3], p[3], a) * fd, rr * lerp(q[2], p[2], a), lerp(pz, tz, tq)); }; // a point on level k's surface (rr of its width across, fd of its depth forward)
  if (fv > -.3) { // its front: the bare chest (skin) inside a mantle of fur, the pectoral plates, the ribs' edge, the belly's planes
    const k = clamp01((fv + .3) / .5); ctx.globalAlpha = ga * k; const S = IK.skin;
    ctx.beginPath(); { let p = lvl(0, -.66, .74); ctx.moveTo(p.x, p.y); for (let j = 1; j <= 3; j++) { p = lvl(j, -.74 + j * .06, .7); ctx.lineTo(p.x, p.y); } p = lvl(4, 0, .95); ctx.lineTo(p.x, p.y); for (let j = 3; j >= 1; j--) { p = lvl(j, .74 - j * .06, .7); ctx.lineTo(p.x, p.y); } p = lvl(0, .66, .74); ctx.lineTo(p.x, p.y); p = lvl(0, 0, .98); const cx = p.x, cy = p.y; p = lvl(0, -.66, .74); ctx.quadraticCurveTo(cx, cy + PU * .04, p.x, p.y); } ctx.closePath();
    ctx.fillStyle = S.shade; ctx.fill(); ctx.save(); ctx.clip(); shifted(ctx, trunkPath, Math.max(1, PU * LT.rim) + wd * .1, S.base);
    const sx = -1; // the light's side on the screen (from the left)
    // the pectorals: a heavy plate each side from the breastbone to the armpit, its lower edge a hard shadow
    for (let sd = -1; sd <= 1; sd += 2) { const a = lvl(0, sd * .06, .98), ax = a.x, ay = a.y + PU * .03, b = lvl(0, sd * .66, .7), bx = b.x, by = b.y + PU * .02, c = lvl(1, sd * .7, .74), cx = c.x, cy = c.y + PU * .06, d = lvl(1, sd * .3, .98), dx = d.x, dy = d.y + PU * .1, e = lvl(1, sd * .05, 1), ex = e.x, ey = e.y + PU * .08;
      const lit = (bx - ax) * sx > 0; ctx.fillStyle = lit ? S.lit : S.base; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2, Math.min(ay, by) - PU * .02, bx, by); ctx.quadraticCurveTo(cx + (cx - ax) * .1, cy, dx, dy); ctx.quadraticCurveTo((dx + ex) / 2, dy + PU * .01, ex, ey); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = S.deep; ctx.lineWidth = Math.max(1, PU * .022); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(dx, dy + PU * .02, ex, ey); ctx.stroke(); // under the plate
      if (lit && PU > 30) { ctx.fillStyle = S.hi; ctx.beginPath(); ctx.ellipse(lerp(ax, bx, .45), lerp(ay, by, .45) + PU * .04, Math.abs(bx - ax) * .22 + 1, PU * .022, 0, 0, TAU); ctx.fill(); } }
    // the belly: the line down its middle, three rows of planes either side (soft, lit on the light's side), the navel
    { const a = lvl(1, 0, 1), ax = a.x, ay = a.y + PU * .12, b = lvl(4, 0, .95); ctx.strokeStyle = S.deep; ctx.lineWidth = Math.max(.8, PU * .016); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    for (let row = 0; row < 3; row++) { const kf = 1.75 + row * .48, c = lvl(kf, 0, 1), cx = c.x, cy = c.y;
      for (let sd = -1; sd <= 1; sd += 2) { const p = lvl(kf, sd * .3, .95), px = p.x, lit = (px - cx) * sx > 0; ctx.fillStyle = lit ? S.lit : S.shade; ctx.globalAlpha = ga * k * (lit ? .8 : .6);
        ctx.beginPath(); ctx.ellipse((cx + px) / 2, cy + PU * .015, Math.abs(px - cx) * .42 + .5, PU * .04, 0, 0, TAU); ctx.fill(); } }
    ctx.globalAlpha = ga * k;
    { const p = lvl(3, 0, 1); ctx.fillStyle = S.deep; ctx.beginPath(); ctx.ellipse(p.x, p.y + PU * .02, PU * .014 + .5, PU * .022 + .5, 0, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = S.deep; ctx.lineWidth = Math.max(.7, PU * .013); ctx.beginPath(); for (let sd = -1; sd <= 1; sd += 2) for (let r = 0; r < 3; r++) { const p = lvl(2, sd * (.6 - r * .04), .76), x = p.x, y = p.y + PU * (r * .055 - .03); ctx.moveTo(x, y); ctx.lineTo(x - sd * B.sf * PU * .05, y + PU * .03); } ctx.stroke(); // the serratus at its sides
    if (IK.vein) { // the empowered form's markings: ember veins from the breastbone out over the plates and down the belly, forking
      VEIN.n = 0; for (let sd = -1; sd <= 1; sd += 2) { const a = lvl(.3, sd * .08, .99), ax = a.x, ay = a.y, b = lvl(.75, sd * .36, .9), bx = b.x, by = b.y, c = lvl(1.1, sd * .6, .76), cx = c.x, cy = c.y, d = lvl(1.6, sd * .28, .95), dx = d.x, dy = d.y, f = lvl(2.5, sd * .2, .97);
        veinAdd(ax, ay, bx, by); veinAdd(bx, by, cx, cy + PU * .03); veinAdd(bx, by, dx, dy); veinAdd(dx, dy, f.x, f.y); }
      veins(ctx); }
    ctx.restore(); ctx.globalAlpha = ga;
    // the mantle's edge: fur locks falling over the chest's sides and the flanks
    for (let sd = -1; sd <= 1; sd += 2) for (let j = 0; j < 4; j++) { const q = T[j], f = lerp(pf, tf, q[0]) + q[1] + q[3] * .55, r = sd * q[2] * (.84 - j * .02), z = lerp(pz, tz, q[0]) + .02; lock3(ctx, f, r, z, .04, -sd * .04, -.16, .05, C, false, sd * B.sf > 0); }
  }
  if (fv < .2) { // its back: the spine's furrow, the shoulder blades, the lats' sweep in toward the waist
    const k = clamp01((.2 - fv) / .5); ctx.globalAlpha = ga * k;
    { const a = lvl(0, 0, -1), ax = a.x, ay = a.y, b = lvl(3, 0, -1); ctx.strokeStyle = C.deep; ctx.lineWidth = Math.max(1, PU * .03); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    for (let sd = -1; sd <= 1; sd += 2) { const p = lvl(1, sd * .4, -.8), lit = (p.x - LV.x[1]) < 0; ctx.fillStyle = lit ? C.lit : C.shade; ctx.beginPath(); ctx.ellipse(p.x, p.y - PU * .04, PU * .13 * Math.abs(B.sf) + PU * .03, PU * .1, sd * .4, 0, TAU); ctx.fill();
      const q = lvl(2, sd * .7, -.6), w = lvl(3, sd * .6, -.7); ctx.strokeStyle = C.deep; ctx.lineWidth = Math.max(.8, PU * .018); ctx.beginPath(); ctx.moveTo(q.x, q.y - PU * .06); ctx.quadraticCurveTo(lerp(q.x, w.x, .5) - sd * PU * .02, (q.y + w.y) / 2, w.x, w.y + PU * .04); ctx.stroke(); }
    if (IK.vein) { VEIN.n = 0; for (let sd = -1; sd <= 1; sd += 2) { const a = lvl(.2, sd * .06, -1), ax = a.x, ay = a.y, b = lvl(1.2, sd * .3, -.9), bx = b.x, by = b.y, c = lvl(1.5, sd * .62, -.62), cx = c.x, cy = c.y, d = lvl(2.6, sd * .2, -.95); veinAdd(ax, ay, bx, by); veinAdd(bx, by, cx, cy); veinAdd(bx, by, d.x, d.y); } veins(ctx); } // the empowered form's veins down its back
    ctx.globalAlpha = ga;
  }
  // the lit shoulder: the light's side of the yoke and the chest catch it
  { const x = LV.x[0] - LV.h[0] * .45, y = LV.y[0] + PU * .02; ctx.fillStyle = front ? C.lit : C.lit; ctx.globalAlpha = ga * .7; ctx.beginPath(); ctx.ellipse(x, y - PU * .04, LV.h[0] * .32, PU * .07, -.3, 0, TAU); ctx.fill(); ctx.globalAlpha = ga; }
  ctx.restore();
  // fur at the flanks and hips: clumped locks hanging from its sides past the waist
  for (let sd = -1; sd <= 1; sd += 2) for (let j = 2; j < 5; j++) { const q = T[j], f = lerp(pf, tf, q[0]) + q[1] - q[3] * .2, r = sd * q[2] * .98, z = lerp(pz, tz, q[0]) + .03; lock3(ctx, f, r, z, -.02, sd * .03, -.15, .045, C, false, sd * B.sf > 0); }
}
function head(ctx, away, glare) { if (SIL) return sil(ctx, headPath);
  const C = IK.fur, hf = jf(HEAD), hz = jz(HEAD), ga = ctx.globalAlpha, Q = PU * HS; body(ctx, headPath, C, false, L.skull[0][4] * Q * 1.2);
  const H = (f, r, z) => at(hf + f * HS, r * HS, hz + z * HS); // the head's own frame, scaled (pass 3)
  // the light on its crown and brow ridge
  { const p = H(.04, 0, .1); ctx.fillStyle = C.lit; ctx.beginPath(); ctx.ellipse(p.x - Q * .03, p.y, Q * .08, Q * .028, -.2, 0, TAU); ctx.fill(); }
  const fv = B.sf; if (!away && fv > -.32) { const k = clamp01((fv + .32) / .3); ctx.globalAlpha = ga * k; // pass 3: the face holds in profile too
    // the muzzle's lit bridge (a plane of bare skin from the brow down the snout), its shadow side, the cheek
    { const a = H(.1, 0, .06), b = H(.25, 0, -.01), ax = a.x, ay = a.y, w = Math.sqrt((.035 * B.cf) ** 2 + (.06 * B.sf) ** 2) * Q + 1; ctx.fillStyle = IK.skin.base; ctx.beginPath(); ctx.moveTo(ax - w * 1.1, ay); ctx.quadraticCurveTo(b.x - w * 1.2, b.y - Q * .01, b.x - w * .8, b.y + Q * .02); ctx.lineTo(b.x + w * .8, b.y + Q * .02); ctx.quadraticCurveTo(b.x + w * 1.2, b.y - Q * .01, ax + w * 1.1, ay); ctx.closePath(); ctx.fill();
      ctx.fillStyle = IK.skin.lit; ctx.beginPath(); ctx.moveTo(ax - w * .7, ay + Q * .005); ctx.quadraticCurveTo(b.x - w * .9, b.y - Q * .015, b.x - w * .3, b.y + Q * .012); ctx.lineTo(b.x + w * .05, b.y + Q * .012); ctx.quadraticCurveTo(b.x - w * .1, b.y - Q * .03, ax, ay); ctx.closePath(); ctx.fill(); }
    // the brow: a heavy ridge casting a hard shadow over deep sockets; the eyes' ember slits glaring out of it
    { const p = H(.12, 0, .015); ctx.fillStyle = C.deep; ctx.beginPath(); ctx.ellipse(p.x, p.y, Math.sqrt((.05 * B.cf) ** 2 + (.14 * B.sf) ** 2) * Q + 1, Q * .042, 0, 0, TAU); ctx.fill();
      const q = H(.13, 0, .055); ctx.strokeStyle = C.hi; ctx.lineWidth = Math.max(1, Q * .016); ctx.beginPath(); ctx.ellipse(q.x, q.y, Math.sqrt((.05 * B.cf) ** 2 + (.13 * B.sf) ** 2) * Q + 1, Q * .02, 0, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    for (let sd = -1; sd <= 1; sd += 2) { if (B.sf * .85 + B.cf * sd * .5 < -.05) continue; const p = H(L.eye[0], sd * L.eye[1], L.eye[2]), ex = p.x, ey = p.y, r = L.eyeR * Q * (1.15 + glare * .4), tilt = (sd * B.sf) * .45;
      ctx.fillStyle = IK.eyeGlow; ctx.beginPath(); ctx.ellipse(ex, ey, r * 2, r * 1.05, -tilt, 0, TAU); ctx.fill();
      const ew = r * 1.3 * Math.max(.45, Math.abs(B.sf) * .7 + .3); ctx.save(); ctx.translate(ex, ey); ctx.rotate(-tilt * .5 - sd * .18); ctx.fillStyle = IK.eye; ctx.beginPath(); ctx.moveTo(-ew, r * .1); ctx.quadraticCurveTo(0, -r * .62, ew, -r * .05); ctx.quadraticCurveTo(0, r * .38, -ew, r * .1); ctx.closePath(); ctx.fill();
      ctx.fillStyle = IK.eyeCore; ctx.beginPath(); ctx.ellipse(0, -r * .05, r * .36, r * .18, 0, 0, TAU); ctx.fill(); ctx.fillStyle = IK.ink; ctx.fillRect(-r * .06, -r * .26, r * .12, r * .42); ctx.restore(); } // a slit pupil
    // the nostrils, flared; the jaw's snarl, the fangs down from the upper jaw and the tusks up from the lower
    { ctx.fillStyle = IK.mouth; for (let sd = -1; sd <= 1; sd += 2) { const p = H(.245, sd * .032, -.008); ctx.beginPath(); ctx.ellipse(p.x, p.y, Q * .016 + .4, Q * .011 + .4, sd * .4, 0, TAU); ctx.fill(); } }
    { const a = H(.16, -.085, -.07), ax = a.x, ay = a.y, m = H(.245, 0, -.075), mx = m.x, my = m.y, b = H(.16, .085, -.07); ctx.fillStyle = IK.mouth; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo(mx, my - Q * .012, b.x, b.y); ctx.quadraticCurveTo(mx, my + Q * .04, ax, ay); ctx.fill();
      ctx.strokeStyle = C.lit; ctx.lineWidth = Math.max(.8, Q * .01); ctx.beginPath(); ctx.moveTo(ax, ay + Q * .03); ctx.quadraticCurveTo(mx, my + Q * .06, b.x, b.y + Q * .03); ctx.stroke(); } // the chin's lit edge under the mouth
    ctx.fillStyle = IK.tooth; ctx.strokeStyle = IK.ink; ctx.lineWidth = Math.max(.6, Q * .008);
    for (let sd = -1; sd <= 1; sd += 2) { if (B.sf * .7 + B.cf * sd * .7 < -.1) continue;
      { const p = H(.205, sd * .05, -.07), x = p.x, y = p.y, q = H(.21, sd * .047, -.14); ctx.beginPath(); ctx.moveTo(x - Q * .015, y); ctx.lineTo(q.x, q.y); ctx.lineTo(x + Q * .015, y); ctx.closePath(); ctx.fill(); ctx.stroke(); } // a fang down
      { const p = H(.16, sd * .085, -.1), x = p.x, y = p.y, q = H(.185, sd * .105, -.02); ctx.beginPath(); ctx.moveTo(x - Q * .018, y); ctx.quadraticCurveTo(x - Q * .012, (y + q.y) / 2, q.x, q.y); ctx.lineTo(x + Q * .018, y); ctx.closePath(); ctx.fill(); ctx.stroke(); } } // a tusk up
    ctx.globalAlpha = ga; }
  ctx.restore();
  if (away || fv < .1) for (let k = -1; k <= 1; k++) lock3(ctx, hf - .1 * HS, k * .07, hz + .06 * HS, -.15, k * .03, -.09, .045, C, false, k < 0); // the nape's mane
}
function horn(ctx, sd) { hornGeom(sd); if (SIL) return sil(ctx, hornPath);
  const C = IK.horn; body(ctx, hornPath, C, false, L.horn[1][3] * PU * 2);
  ctx.strokeStyle = C.lit; ctx.lineWidth = Math.max(1, L.horn[2][3] * PU * .6); ctx.beginPath(); ctx.moveTo(HCX[0] + LT.x * 2, HCY[0] + LT.y * 2); for (let k = 1; k < HN - 2; k++) ctx.lineTo(HCX[k] + LT.x * L.horn[k][3] * PU * .35, HCY[k] + LT.y * L.horn[k][3] * PU * .35); ctx.stroke(); // the lit band along it
  ctx.strokeStyle = C.shade; ctx.lineWidth = Math.max(.7, PU * .011); ctx.beginPath(); for (let k = 0; k < HN - 2; k++) for (let q = 1; q <= 2; q++) { const a = q / 3, xl = lerp(HXL[k], HXL[k + 1], a), yl = lerp(HYL[k], HYL[k + 1], a), xr = lerp(HXR[k], HXR[k + 1], a), yr = lerp(HYR[k], HYR[k + 1], a); ctx.moveTo(xl, yl); ctx.quadraticCurveTo((xl + xr) / 2 + (HCX[k + 1] - HCX[k]) * .12, (yl + yr) / 2 + (HCY[k + 1] - HCY[k]) * .12, xr, yr); } ctx.stroke(); // its ridges, ringed round it
  ctx.strokeStyle = C.tip; ctx.lineWidth = Math.max(1, L.horn[4][3] * PU * 1.6); ctx.beginPath(); ctx.moveTo(HCX[HN - 3], HCY[HN - 3]); ctx.lineTo(HCX[HN - 2], HCY[HN - 2]); ctx.lineWidth = Math.max(1, L.horn[5][3] * PU * 1.6); ctx.lineTo(HCX[HN - 1], HCY[HN - 1]); ctx.stroke(); // the tip darkened
  ctx.fillStyle = C.hi; ctx.beginPath(); ctx.arc(HCX[3] + LT.x * L.horn[3][3] * PU * .4, HCY[3] + LT.y * L.horn[3][3] * PU * .4, Math.max(.7, PU * .012), 0, TAU); ctx.fill(); // its glint
  ctx.restore();
}
// The greatsword (our own design): a colossal slab of black iron, near-parallel edges, a clipped point, a stepped ricasso, a heavy bar of a
// guard, a long hide-wrapped grip and a ring pommel; a cold bevel down its cutting edge with a hard white line on it, chips catching the
// light, a fuller hammered down its flat, a sheen across it, the lava's rim along its spine.
const BLADE = f_({ pommel: .3, grip: .28, guard: .1, ricasso: .16, clip: .8, chips: f_([.41, .66]), minFlat: .32, bevel: .5, sheenAt: .46, sheenW: .06 });
function sword(ctx, far) {
  const hx = PX[HAND], hy = PY[HAND], tx = PX[TIP], ty = PY[TIP], dx = tx - hx, dy = ty - hy, len = hyp(dx, dy) || 1e-6, Bd = BLADE;
  const flat = Math.max(Bd.minFlat, Math.abs(SW.df * B.sf + SW.dr * -B.cf) * .5 + .5), w = flat * V.blade * PU * .5, u = PU;
  ctx.save(); ctx.translate(hx, hy); ctx.rotate(Math.atan2(dy, dx)); const Ln = len, x0 = u * Bd.guard, lw = Math.max(1, u * .02);
  // the grip, wrapped, through the fist; the ring pommel
  ctx.fillStyle = IK.ink; ctx.fillRect(-u * Bd.grip, -u * .045, u * (Bd.grip + Bd.guard), u * .09); ctx.fillStyle = IK.iron.grip; ctx.fillRect(-u * Bd.grip, -u * .03, u * (Bd.grip + Bd.guard), u * .06);
  ctx.strokeStyle = IK.iron.wrap; ctx.lineWidth = Math.max(.7, u * .012); ctx.beginPath(); for (let q = 0; q < 5; q++) { const x = -u * Bd.grip + q * u * .07; ctx.moveTo(x, -u * .03); ctx.lineTo(x + u * .04, u * .03); } ctx.stroke();
  ctx.fillStyle = IK.iron.base; ctx.strokeStyle = IK.ink; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(-u * Bd.pommel - u * .02, 0, u * .06, 0, TAU); ctx.arc(-u * Bd.pommel - u * .02, 0, u * .025, 0, TAU, true); ctx.fill(); ctx.stroke();
  // the blade's shape: the ricasso a step narrower, the spine (−) straight to the clip, the edge (+) chipped, the clipped point
  const Ch = Bd.chips, ce = (k) => Ln * k;
  ctx.beginPath(); ctx.moveTo(x0, -w * .8); ctx.lineTo(x0 + u * Bd.ricasso, -w * .8); ctx.lineTo(x0 + u * Bd.ricasso + u * .03, -w); ctx.lineTo(Ln * .95, -w); ctx.lineTo(Ln, -w * .55);
  ctx.lineTo(Ln * Bd.clip + (Ln - Ln * Bd.clip) * .25, w * .4); ctx.lineTo(Ln * Bd.clip, w);
  for (let q = Ch.length - 1; q >= 0; q--) { const x = ce(Ch[q]); ctx.lineTo(x + u * .03, w); ctx.lineTo(x, w * .72); ctx.lineTo(x - u * .02, w); }
  ctx.lineTo(x0 + u * Bd.ricasso + u * .03, w); ctx.lineTo(x0 + u * Bd.ricasso, w * .8); ctx.lineTo(x0, w * .8); ctx.closePath();
  ctx.lineJoin = "miter"; ctx.strokeStyle = IK.ink; ctx.lineWidth = Math.max(1.4, u * .05); ctx.stroke(); ctx.fillStyle = IK.iron.base; ctx.fill(); ctx.save(); ctx.clip();
  ctx.fillStyle = IK.iron.deep; ctx.fillRect(x0, -w * 1.1, Ln, w * .55); // the spine's side in shade
  ctx.fillStyle = IK.iron.lit; ctx.fillRect(x0, w * (1 - Bd.bevel * 1.4), Ln, w * Bd.bevel * .7); // the flat's lower half lit
  ctx.fillStyle = IK.iron.bevel; ctx.fillRect(x0 + u * Bd.ricasso, w * (1 - Bd.bevel * .7), Ln, w * 2); // the bevel down the cutting edge
  ctx.fillStyle = IK.iron.sheen; ctx.globalAlpha *= far ? .5 : .9; ctx.beginPath(); ctx.moveTo(Ln * Bd.sheenAt, -w); ctx.lineTo(Ln * (Bd.sheenAt + Bd.sheenW), -w); ctx.lineTo(Ln * (Bd.sheenAt + Bd.sheenW * .3), w); ctx.lineTo(Ln * (Bd.sheenAt - Bd.sheenW * .7), w); ctx.closePath(); ctx.fill(); ctx.globalAlpha /= far ? .5 : .9; // light thrown across the flat
  ctx.strokeStyle = IK.iron.deep; ctx.lineWidth = Math.max(1, w * .16); ctx.beginPath(); ctx.moveTo(x0 + u * Bd.ricasso + u * .06, -w * .3); ctx.lineTo(Ln * .62, -w * .32); ctx.stroke(); // the fuller
  ctx.strokeStyle = IK.iron.rim; ctx.globalAlpha *= .75; ctx.lineWidth = Math.max(1, u * .016); ctx.beginPath(); ctx.moveTo(x0 + u * Bd.ricasso, -w * .96); ctx.lineTo(Ln * .95, -w * .96); ctx.stroke(); ctx.globalAlpha /= .75; // the lava's rim along the spine
  ctx.restore();
  ctx.strokeStyle = IK.iron.edge; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(x0 + u * Bd.ricasso + u * .03, w * .9); for (let q = 0; q < Ch.length; q++) { const x = ce(Ch[q]); ctx.lineTo(x - u * .02, w * .9); ctx.moveTo(x + u * .03, w * .9); } ctx.lineTo(Ln * Bd.clip, w * .9); ctx.lineTo(Ln * .98, -w * .5); ctx.stroke(); // the hard light along the edge and up the clip
  ctx.fillStyle = IK.iron.edge; for (let q = 0; q < Ch.length; q++) { const x = ce(Ch[q]), r = Math.max(.8, u * .014); ctx.beginPath(); ctx.moveTo(x, w * .72 - r * 1.5); ctx.lineTo(x + r, w * .72); ctx.lineTo(x, w * .72 + r * 1.5); ctx.lineTo(x - r, w * .72); ctx.closePath(); ctx.fill(); } // the chips catching the light
  // the guard: a heavy bar, its ends cut back
  const gw = Math.max(w * 1.5, u * .14); ctx.fillStyle = IK.iron.base; ctx.beginPath(); ctx.moveTo(x0 - u * .05, -gw); ctx.lineTo(x0 + u * .02, -gw * 1.08); ctx.lineTo(x0 + u * .03, gw * 1.08); ctx.lineTo(x0 - u * .05, gw); ctx.closePath(); ctx.fill(); ctx.strokeStyle = IK.ink; ctx.lineWidth = lw * 1.4; ctx.stroke();
  ctx.strokeStyle = IK.iron.sheen; ctx.lineWidth = Math.max(.7, u * .014); ctx.beginPath(); ctx.moveTo(x0 - u * .03, -gw * .92); ctx.lineTo(x0 - u * .03, gw * .92); ctx.stroke();
  ctx.restore(); ctx.lineJoin = "round";
  // the fist round the grip, over it
  { const i = 1, e = ELB[i], h = WRI[i], ex = PX[h] - PX[e], ey = PY[h] - PY[e], m = hyp(ex, ey) || 1, r = PU * L.arm.fist, cx = PX[h] + ex / m * r * .55, cy = PY[h] + ey / m * r * .55, S = IK.skin, nearFist = PD[FIST[1]] >= PD[HAND] - .01;
    if (nearFist) { ctx.fillStyle = IK.ink; ctx.beginPath(); ctx.arc(cx, cy, r + Math.max(.8, PU * LT.sil), 0, TAU); ctx.fill(); ctx.fillStyle = far ? S.shade : S.base; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill(); ctx.fillStyle = far ? S.deep : S.shade; ctx.beginPath(); ctx.arc(cx - LT.x * r * .25, cy - LT.y * r * .25, r * .8, 0, TAU); ctx.fill(); ctx.fillStyle = far ? S.shade : S.base; ctx.beginPath(); ctx.arc(cx + LT.x * r * .15, cy + LT.y * r * .15, r * .72, 0, TAU); ctx.fill(); knuckles(ctx, i, far); } }
}
// The air rent beside it: drawn where it hangs relative to the figure (its depth tilted as the figure's), so the reaching fist meets it.
function airRent(ctx, Rt, t, quiet) { if (!Rt?.on || !(Rt.k > .01)) return; const wy = (Rt.y - B.y), cx = (Rt.x + .5) * S_ + OX, cy = (B.y + .6) * S_ + OY + (wy * L.tilt - 1.45 * B.k) * PU, H = S_ * (.5 + .55 * Rt.k), W = S_ * .1 * Rt.k, ga = ctx.globalAlpha, jit = quiet ? 0 : Math.sin(t * 23) * .12;
  ctx.fillStyle = A.rent; ctx.globalAlpha = ga * .35; ctx.beginPath(); ctx.ellipse(cx, cy, W * 3.5, H * 1.15, .25, 0, TAU); ctx.fill();
  ctx.globalAlpha = ga; ctx.fillStyle = A.rentVoid; ctx.beginPath(); ctx.moveTo(cx - W * .3, cy - H); ctx.quadraticCurveTo(cx + W * (1.4 + jit), cy - H * .2, cx + W * .2, cy + H); ctx.quadraticCurveTo(cx - W * (1.4 - jit), cy + H * .1, cx - W * .3, cy - H); ctx.fill();
  ctx.strokeStyle = A.rent; ctx.lineWidth = Math.max(1, S_ * .045); ctx.stroke(); ctx.strokeStyle = A.rentCore; ctx.lineWidth = Math.max(1, S_ * .015); ctx.stroke(); }

// ---------------------------------------------------------------- the figure
const ORDER = new Array(12).fill(null).map(() => ({ id: 0, d: 0 })); // the draw list (preallocated, sorted in place)
function order(n) { for (let i = 1; i < n; i++) { const a = ORDER[i]; let j = i - 1; while (j >= 0 && ORDER[j].d > a.d) { ORDER[j + 1] = ORDER[j]; j--; } ORDER[j + 1] = a; } }
function put(n, id, d) { ORDER[n].id = id; ORDER[n].d = d; return n + 1; }
export function drawRendhorn(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isRendhorn(e)) return false;
  IK = e.rendEmpowered && !e.rendAlly ? REND_INK_EMPOWERED : REND_INK; CALL = IK === REND_INK ? 0 : clamp01(Number(e.rhCall) || 0); CHARGE = IK === REND_INK ? 0 : clamp01(Number(e.rhCharge) || 0);
  const quiet = !!(pres?.reduceMotion || pres?.safeMode), t = quiet ? 0 : now / 1000, portrait = !("rhWalk" in e);
  S_ = s; OX = ox; OY = oy; const yaw = Number.isFinite(e.rhYaw) ? e.rhYaw : portrait ? Math.PI * .32 : (e.facingX < 0 ? Math.PI : 0);
  B.x = Number(e.x) || 0; B.y = Number(e.y) || 0; B.cf = Math.cos(yaw); B.sf = Math.sin(yaw); B.k = V.scale * (portrait ? .75 : 1); PU = S_ * B.k;
  const air = Math.max(0, Number(e.rhAir) || 0), blood = clamp01(Number(e.rhBlood) || 0);
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  const g0 = scr(B.x, B.y, 0), gx = g0.x, gy = g0.y; { ctx.fillStyle = "rgba(0,0,0,.34)"; ctx.beginPath(); ctx.ellipse(gx, gy, s * .85 * B.k / (1 + air * .3), s * .34 * B.k / (1 + air * .3), 0, 0, TAU); ctx.fill(); }
  if (air > 0) OY -= air * V.lift * s;
  pose(e, t, quiet);
  if (e.dead) ctx.globalAlpha = .9;
  const away = B.sf < -.12, near = B.cf >= 0 ? 1 : -1; // the near side: the one whose right-hand offset has the larger screen y
  // the parts by depth (the wings at the back, the arms at the shoulders, the head forward of the trunk); the sword with its hand
  let n = 0;
  for (let sd = -1; sd <= 1; sd += 2) { const i = sd < 0 ? 0 : 1;
    n = put(n, 1 + i, (PD[WEL[i]] + PD[WROOT[i]] + PD[WT[i][1]]) / 3 - .25); // wings
    n = put(n, 3 + i, (PD[HIP[i]] + PD[KNEE[i]]) / 2 + .01); // legs
    n = put(n, 5 + i, (PD[SHO[i]] + PD[ELB[i]] + PD[WRI[i]]) / 3 + .02); } // arms
  n = put(n, 7, 0); // the trunk
  n = put(n, 8, PD[HEAD] - (away ? .3 : 0)); // the head and horns
  n = put(n, 9, depthOf(-.3, 0) - .05); // the tail
  order(n);
  const swordD = (PD[HAND] + PD[TIP]) / 2 + .02, Rt = e.rhFx?.rent; let swordDone = false, rentDone = false;
  const rentD = Rt?.on ? depthOf(U.radius + .55, 0) : 0;
  for (let pass = 0; pass < 2; pass++) { SIL = pass === 0;
    for (let k = 0; k < n; k++) { const it = ORDER[k];
      if (!SIL && !swordDone && swordD < it.d) { sword(ctx, near < 0); swordDone = true; }
      if (!SIL && !rentDone && Rt?.on && rentD < it.d) { airRent(ctx, Rt, t, quiet); rentDone = true; }
      switch (it.id) {
        case 1: case 2: { const i = it.id - 1, sd = i ? 1 : -1; wing(ctx, i, sd !== near, !away); break; }
        case 3: case 4: { const i = it.id - 3, sd = i ? 1 : -1; leg(ctx, i, sd !== near && Math.abs(B.cf) > .3); break; }
        case 5: case 6: { const i = it.id - 5, sd = i ? 1 : -1; SWORDFIST = !swordDone; arm(ctx, i, sd !== near && Math.abs(B.cf) > .3, blood, t, quiet); break; }
        case 7: trunk(ctx, !away); break;
        case 8: { if (away) { horn(ctx, -1); horn(ctx, 1); head(ctx, true, 0); } else { const farS = -near; horn(ctx, farS); head(ctx, false, blood); horn(ctx, near); } break; }
        case 9: tail(ctx, !away); break;
        case 10: mane(ctx, false); break;
      } } }
  SIL = false;
  if (!swordDone) sword(ctx, near < 0);
  if (Rt?.on && !rentDone) airRent(ctx, Rt, t, quiet);
  if (CHARGE > .05) crackle(ctx, lerp(PX[HAND], PX[TIP], .25), lerp(PY[HAND], PY[TIP], .25), PU * .3 * (.6 + .4 * CHARGE), CHARGE, t, quiet, 3, PX[TIP], PY[TIP]); // the blade charged
  if (e.hitFlash > 0) { trunkGeom(); ctx.beginPath(); trunkPath(ctx, 0, 0); ctx.globalAlpha = Math.min(.45, e.hitFlash * 2); ctx.fillStyle = "#fff"; ctx.fill(); }
  ctx.restore(); OY = oy; IK = REND_INK; return true;
}


// ---------------------------------------------------------------- the ground
export function drawRendhornGround(ctx, e, s, now, opts = null) {
  const Fx = e?.rhFx; if (!Fx || e.dead) return false; // fallen: nothing of it is drawn on the ground (its frame sweeps the pools)
  const quiet = !!opts?.quiet, t = quiet ? 0 : now / 1000; S_ = s; OX = 0; OY = 0; ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round"; const ga = ctx.globalAlpha;
  // the lava: a crust round a molten core that cools toward its end, its glow flickering
  for (const q of Fx.lava) { if (!q.on) continue; const life = clamp01(1 - q.t / (q.life || 1)), fade = Math.min(1, life * 5), c = scr(q.x, q.y, 0), cx = c.x, cy = c.y, R = q.r * s, fl = quiet ? .85 : .7 + .3 * Math.sin(t * 7 + q.x * 3.1 + q.y * 1.7);
    const h = ((q.x * 73.1 + q.y * 37.7) % 1 + 1) % 1, rot = h * 3, sx = 1.1 + h * .35, sy = .62 + (1 - h) * .2; // each patch its own torn shape (from where it lies: no randomness)
    ctx.globalAlpha = ga * .8 * fade; ctx.fillStyle = A.lavaCrust; ctx.beginPath(); ctx.ellipse(cx, cy, R * sx, R * sy, rot * .3, 0, TAU); ctx.ellipse(cx + R * .35 * (h - .5), cy + R * .2, R * .7, R * .45, -rot * .2, 0, TAU); ctx.fill();
    ctx.globalAlpha = ga * fade * fl; ctx.fillStyle = A.lava; ctx.beginPath(); ctx.ellipse(cx + R * .12 * (h - .5), cy, R * (.35 + .35 * life) * sx * .8, R * (.22 + .18 * life) * sy * 1.2, rot * .3, 0, TAU); ctx.fill();
    ctx.globalAlpha = ga * fade * fl * .9; ctx.fillStyle = A.lavaCore; ctx.beginPath(); ctx.ellipse(cx, cy, R * .22 * life + 1, R * .12 * life + 1, rot * .3, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = ga;
  if (Array.isArray(Fx.bolts)) for (const q of Fx.bolts) if (q.on) scorch(ctx, q, s, quiet); // the empowered form's scorches, under its marks
  if (!opts?.ally) drawBeastTells(ctx, Fx.marks, "rendhorn", s, now, quiet, !!opts?.capture); // every warning before a blow (beast-tells.ts, the one drawing path); the called Rendhorn's blows are not hers to dodge, so none are marked (rendhorn-call.ts)
  // the wave: a band of torn earth running out
  const v = Fx.wave; if (v.on) { const c = scr(v.x, v.y, 0); ctx.strokeStyle = "#c9a070"; ctx.lineWidth = Math.max(2, U.wave.band * s * .9); ctx.globalAlpha = ga * .75; ctx.beginPath(); ctx.ellipse(c.x, c.y, v.r * s, v.r * s, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = A.lavaCore; ctx.lineWidth = Math.max(1, s * .06); ctx.stroke(); ctx.globalAlpha = ga; }
  // the rent under her and the hand coming out of it
  const G = Fx.grip; if (G.on && G.k > .01) { const c = scr(G.x, G.y, 0), cx = c.x, cy = c.y, R = U.rend.r * s * (.35 + .65 * G.k), jit = quiet ? 0 : Math.sin(t * 19) * .06;
    ctx.fillStyle = A.rent; ctx.globalAlpha = ga * .3; ctx.beginPath(); ctx.ellipse(cx, cy, R * 1.1, R * .5, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = ga; ctx.fillStyle = A.rentVoid; ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.quadraticCurveTo(cx, cy - R * (.22 + jit), cx + R, cy); ctx.quadraticCurveTo(cx, cy + R * (.25 - jit), cx - R, cy); ctx.fill();
    ctx.strokeStyle = A.rent; ctx.lineWidth = Math.max(1, s * .05); ctx.stroke(); ctx.strokeStyle = A.rentCore; ctx.lineWidth = Math.max(1, s * .015); ctx.stroke();
    if (G.hand > .02) { const h = s * .9 * G.hand; ctx.fillStyle = A.skin[1]; ctx.strokeStyle = A.ink; ctx.lineWidth = Math.max(1, s * .035); // the forearm rising out of the rent, the fingers closed round her
      ctx.beginPath(); ctx.moveTo(cx - s * .13, cy); ctx.lineTo(cx - s * .1, cy - h * .7); ctx.lineTo(cx + s * .1, cy - h * .7); ctx.lineTo(cx + s * .13, cy); ctx.closePath(); ctx.stroke(); ctx.fill();
      for (let k = 0; k < 4; k++) { const fx = cx - s * .16 + k * s * .105; ctx.beginPath(); ctx.moveTo(fx, cy - h * .68); ctx.quadraticCurveTo(fx - s * .02, cy - h * 1.05, fx + s * .05, cy - h * 1.12); ctx.lineWidth = Math.max(1.5, s * .07); ctx.strokeStyle = A.ink; ctx.stroke(); ctx.lineWidth = Math.max(1, s * .045); ctx.strokeStyle = A.skin[0]; ctx.stroke(); } } }
  // the blood-fire orbs
  for (const q of Fx.orbs) { if (!q.on) continue; const c = scr(q.x, q.y, .9), cx = c.x, cy = c.y, R = U.spiral.r * s, sh = scr(q.x, q.y, 0);
    ctx.globalAlpha = ga * .25; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(sh.x, sh.y, R * .9, R * .4, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = ga * .55; ctx.fillStyle = A.blood; ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, TAU); ctx.fill(); ctx.globalAlpha = ga; ctx.fillStyle = "#ff4a3a"; ctx.beginPath(); ctx.arc(cx, cy, R * .8, 0, TAU); ctx.fill();
    ctx.fillStyle = A.bloodCore; ctx.beginPath(); ctx.arc(cx, cy, R * .35, 0, TAU); ctx.fill(); }
  // bursts: impacts (dust), the eruptions' spouts, the blood blast, sparks
  for (const q of Fx.bursts) { if (!q.on) continue; const k = clamp01(q.t / (q.total || 1)), c = scr(q.x, q.y, 0), cx = c.x, cy = c.y; ctx.globalAlpha = ga * (1 - k);
    if (q.kind === 6) { const h = s * (1.4 * (1 - (1 - k) * (1 - k))); ctx.fillStyle = A.lava; ctx.beginPath(); ctx.moveTo(cx - q.r * s * .5, cy); ctx.quadraticCurveTo(cx, cy - h * 1.4, cx + q.r * s * .5, cy); ctx.fill(); ctx.fillStyle = A.lavaCore; ctx.beginPath(); ctx.moveTo(cx - q.r * s * .2, cy); ctx.quadraticCurveTo(cx, cy - h, cx + q.r * s * .2, cy); ctx.fill(); }
    else if (q.kind === 7 || q.kind === 5) { const R = q.r * s * (.3 + .7 * k); ctx.fillStyle = q.kind === 7 ? A.blood : A.bloodGlow; ctx.beginPath(); ctx.ellipse(cx, cy, R, R * .7, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = A.bloodCore; ctx.lineWidth = Math.max(1, s * .06 * (1 - k)); ctx.stroke(); }
    else if (q.kind === 4) { ctx.fillStyle = A.blood; ctx.beginPath(); ctx.arc(cx, cy - s * .5, q.r * s * (.5 + k), 0, TAU); ctx.fill(); }
    else { ctx.strokeStyle = q.kind === 3 ? A.edge : "#b08a60"; ctx.lineWidth = Math.max(1.5, s * .1); ctx.beginPath(); ctx.ellipse(cx, cy, q.r * s * (.3 + .7 * k), q.r * s * (.3 + .7 * k) * .7, 0, 0, TAU); ctx.stroke();
      if (q.kind !== 3) { ctx.fillStyle = "#6a5a44"; for (let i = 0; i < 5; i++) { const a = i * 1.257 + q.x, d = q.r * s * (.4 + .6 * k); ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * .6 - k * s * .4, s * (.1 + .08 * (1 - k)), 0, TAU); ctx.fill(); } } } }
  ctx.globalAlpha = ga;
  if (Array.isArray(Fx.bolts)) for (const q of Fx.bolts) if (q.on) drawBolt(ctx, q, s, t, quiet, !!opts?.capture); // the empowered form's lightning, over everything on the ground
  ctx.restore(); return true;
}
// ---------------------------------------------------------------- the empowered form's lightning (rendhorn.ts REND_EMPOWERED; REND_BOLT_LOOK)
// A bolt: bright for REND_EMPOWERED.look.life s (reduced motion: quietLife, its shape held), a short wash of light where it lands (never
// under reduced motion; at most washPeak for washMs: inside pixel-scene.ts FLASH_LIMITS), its scorch cooling over look.scorch s. Its shape
// is hashed from its seed (and, in motion, the clock's flicker step): no randomness, no allocation (BP holds its points).
const BP = new Float64Array(2 * 12);
function scorch(ctx, q, s, quiet) { const Bl = REND_BOLT_LOOK, k = clamp01(q.t / (q.life || 1)), c = scr(q.x, q.y, 0), cx = c.x, cy = c.y, R = Bl.scorchR * s * (q.kind === 1 ? .8 : 1), ga = ctx.globalAlpha;
  ctx.globalAlpha = ga * (1 - k); ctx.fillStyle = Bl.scorch; ctx.beginPath(); ctx.ellipse(cx, cy, R, R * .5, ((q.seed % 7) - 3) * .04, 0, TAU); ctx.fill();
  ctx.fillStyle = Bl.ember; ctx.globalAlpha = ga * (1 - k) * (1 - k) * .9; for (let i = 0; i < 4; i++) { const a = q.seed * .37 + i * 1.7, d = R * (.35 + .4 * fr(q.seed * .11 + i * .29)); ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * .5, Math.max(.8, s * .035), 0, TAU); ctx.fill(); }
  ctx.globalAlpha = ga; }
function drawBolt(ctx, q, s, t, quiet, capture) {
  const Bl = REND_BOLT_LOOK, L_ = REND_EMPOWERED.look, life = quiet ? L_.quietLife : L_.life; if (!(q.t < life)) return;
  const k = quiet ? .85 : 1 - (q.t / life) * (q.t / life), ph = quiet ? 0 : Math.floor(q.t * Bl.flicker), g = scr(q.x, q.y, 0), gx = g.x, gy = g.y, ga = ctx.globalAlpha, h = (i) => fr(Math.sin(q.seed * 12.9898 + ph * 4.1 + i * 78.233) * 43758.5453) - .5;
  if (!quiet && q.t * 1000 < Bl.washMs) { const w = Bl.washPeak * (1 - q.t * 1000 / Bl.washMs), R = Bl.washR * s; ctx.fillStyle = Bl.wash; for (let i = 0; i < 3; i++) { ctx.globalAlpha = ga * w * (.25 + i * .25); ctx.beginPath(); ctx.ellipse(gx, gy, R * (1 - i * .3), R * (1 - i * .3) * .55, 0, 0, TAU); ctx.fill(); } } // the sky's flash, where it lands
  let n;
  if (capture) { // Close View's floor: the bolt's discharge on the ground, a forked star
    n = 0; for (let j = 0; j < 5; j++) { const a = (j / 5) * TAU + h(j) * .8; BP[n++] = a; BP[n++] = (.55 + .35 * (h(j + 9) + .5)) * s; }
    for (let pass = 0; pass < 3; pass++) { ctx.strokeStyle = pass === 0 ? Bl.edge : pass === 1 ? Bl.body : Bl.core; ctx.globalAlpha = ga * k; ctx.lineWidth = Math.max(pass === 2 ? .8 : 1.2, s * (pass === 0 ? Bl.edgeW * .6 : pass === 1 ? Bl.bodyW * .7 : Bl.coreW)); ctx.beginPath();
      for (let j = 0; j < 5; j++) { const a = BP[j * 2], R = BP[j * 2 + 1]; ctx.moveTo(gx, gy); ctx.lineTo(gx + Math.cos(a + .35) * R * .5, gy + Math.sin(a + .35) * R * .25); ctx.lineTo(gx + Math.cos(a - .2) * R, gy + Math.sin(a - .2) * R * .5); } ctx.stroke(); }
    ctx.globalAlpha = ga; return; }
  // the column: from high over it down to the ground, jagged, with two forks
  const top = scr(q.x, q.y, q.kind === 1 ? Bl.sky * .6 : Bl.sky), tx = top.x, ty = top.y, N = Bl.segs; n = 0;
  for (let i = 0; i <= N; i++) { const f = i / N, j = i === 0 || i === N ? 0 : h(i) * 2 * Bl.jag * s * (1.1 - f * .5); BP[n++] = lerp(tx, gx, f) + j; BP[n++] = lerp(ty, gy, f); }
  for (let pass = 0; pass < 3; pass++) { ctx.strokeStyle = pass === 0 ? Bl.edge : pass === 1 ? Bl.body : Bl.core; ctx.globalAlpha = ga * k * (pass === 0 ? .85 : 1); ctx.lineWidth = Math.max(pass === 2 ? .8 : 1.2, s * (pass === 0 ? Bl.edgeW : pass === 1 ? Bl.bodyW : Bl.coreW)); ctx.beginPath();
    ctx.moveTo(BP[0], BP[1]); for (let i = 1; i <= N; i++) ctx.lineTo(BP[i * 2], BP[i * 2 + 1]);
    for (let f = 0; f < 2; f++) { const i = 3 + f * 2, sx = BP[i * 2], sy = BP[i * 2 + 1], side = h(i + 20) < 0 ? -1 : 1, len = (gy - ty) / N * Bl.fork * 3; ctx.moveTo(sx, sy); ctx.lineTo(sx + side * s * .5, sy + len * .4); ctx.lineTo(sx + side * s * (.7 + h(i + 30) * .3), sy + len * .75); }
    ctx.stroke(); }
  ctx.fillStyle = Bl.core; ctx.globalAlpha = ga * k * .8; ctx.beginPath(); ctx.ellipse(gx, gy, s * .32, s * .14, 0, 0, TAU); ctx.fill(); // where it strikes
  ctx.globalAlpha = ga; }


// ---------------------------------------------------------------- the shift (rendhorn.ts BEAST_SHIFT; rendhorn-hooks.ts beginBeastShift)
// The Questing Beast becoming the Rendhorn, or the reverse, in both views (Close View draws a shifting beast on its card: close-view-beasts.ts
// closeViewBeastEligible): the old form shudders as seams of the new one's fire split it (`crack`), bursts in a short flash and a spray of
// shards of its hide (to `burst`), and the new form rises out of the glow in its place, its own cracks closing as it stands (to 1); on the
// ground a web of fissures opens under it, the ring is marked (beast-tells.ts), and as it stands the ring heaves out (`after`). The flash
// is one, under FLASH_LIMITS (pixel-scene.ts: its peak `flash` < .85, its length (burst - crack) × time < 250 ms). Reduced motion or safe
// mode: no shudder, flash or flying shards; the old form fades as the new one fades in, the cracks held still. Nothing allocated a frame:
// the cracks and shards are fixed angles hashed from their index, drawn from the clock.
export const SHIFT_LOOK = f_({
  cracks: 11, shards: 16, height: 1.55 /* tiles: the body's drawn height its cracks span */, crackW: .035, shardR: .1, flash: .55, quake: .05, rise0: .58, ground: 6, under: .55,
  box: f_([3.6, 2.2]) /* the scratch's box round a form (of `height`: its wings, horns and blade) */, scratch: 1024 /* px a side at most */,
  // the fire that splits it: the colours of the form it is becoming (to the Rendhorn: lava and blood-flame; to the Questing Beast: its
  // furnace red and pale bone)
  fire: f_({ rendhorn: f_({ glow: "rgba(255,106,30,.42)", core: "#ffd27a", hot: "#ff6a1e", shard: "#2a1b1b" }), questingBeast: f_({ glow: "rgba(255,74,58,.4)", core: "#f2ece0", hot: "#ff4a3a", shard: "#4a4650" }),
    // to the empowered Rendhorn (its rise, or the Questing Beast's change into it): its cracks glowing red as the plain hide falls in
    // plates of red-cracked iron and the dark one stands up
    empowered: f_({ glow: "rgba(214,16,44,.42)", core: "#ffe8ec", hot: "#ff2a3a", shard: "#2a1b1b" }) }),
});
const shiftFire = (e) => e.kind === "questingBeast" ? "questingBeast" : e.rendEmpowered ? "empowered" : "rendhorn";
const SL = SHIFT_LOOK, crackA = (i) => i * 2.39996 + .4 * Math.sin(i * 7.31), fr = (v) => v - Math.floor(v);
// Seams across the body (not out of one point): each starts at its own place in the body's ellipse and runs three jagged steps its own way,
// grown to `k` of its length; drawn source-atop on the form's own scratch, so they lie on the body only (their glow the colour of the new form).
function cracks(ctx, gx, gy, H, k, F, quiet, t, w, long) {
  if (!(k > .01)) return; const cx = gx, cy = gy - H * .5, ga = ctx.globalAlpha, fl = quiet ? .9 : .8 + .2 * Math.sin(t * 17), RX = H * (long ? .62 : .36), RY = H * .38;
  for (let pass = 0; pass < 3; pass++) { ctx.strokeStyle = pass === 2 ? F.core : pass ? F.hot : F.glow; ctx.globalAlpha = ga * (pass === 2 ? .95 : pass ? .9 : .8) * fl; ctx.lineWidth = Math.max(1, H * SL.crackW * (pass === 2 ? .3 : pass ? .75 : 2.4) * w); ctx.beginPath();
    for (let i = 0; i < SL.cracks; i++) { const u = fr(i * .618034 + .13) * 2 - 1, v = fr(i * .381966 + .41) * 2 - 1, sx = cx + u * RX * .8, sy = cy + v * RY * .8, a = crackA(i), L = H * (.16 + .14 * fr(i * .7548)) * Math.min(1, k * (1 + fr(i * .5698)));
      let x = sx, y = sy; ctx.moveTo(x, y); for (let q = 0; q < 3; q++) { const aq = a + (q % 2 ? .7 : -.55) * (fr(i * 1.3 + q * .77) + .3); x += Math.cos(aq) * L / 3; y += Math.sin(aq) * L / 3 * .8; ctx.lineTo(x, y); if (q === 1 && k > .5) { ctx.lineTo(x + Math.cos(aq + 1.4) * L * .22 * k, y + Math.sin(aq + 1.4) * L * .18 * k); ctx.moveTo(x, y); } } }
    ctx.stroke(); }
  ctx.globalAlpha = ga; }
// One reused scratch canvas (made on first use, grown only to need and never past SHIFT_LOOK.scratch px a side): a form is drawn whole into
// it, its seams laid over it source-atop, then it is put down at its alpha and scale, so a fading form never shows its own parts through
// each other. Without a canvas to make (a test's stand-in), the form and its seams are drawn straight.
let SC = null, SCX = null;
function scratch(w, h) { if (SC === false) return null; if (!SC) { try { SC = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(8, 8) : typeof document !== "undefined" ? document.createElement("canvas") : false; SCX = SC ? SC.getContext("2d") : null; if (!SCX) SC = false; } catch { SC = false; } if (!SC) return null; }
  const W_ = Math.min(SL.scratch, Math.ceil(w)), H_ = Math.min(SL.scratch, Math.ceil(h)); if (SC.width < W_) SC.width = W_; if (SC.height < H_) SC.height = H_; return SCX; }
function formLayer(ctx, q, s, now, ox, oy, pres, facing, gx, gy, H, alpha, sx_, sy_, crack, F, quiet, t, w) {
  const bw = H * SL.box[0], bh = H * SL.box[1], x0 = gx - bw / 2, y0 = gy - bh * .88, X = scratch(bw, bh), long = q.kind === "questingBeast";
  if (!X) { ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(gx, gy); ctx.scale(sx_, sy_); ctx.translate(-gx, -gy); drawForm(ctx, q, s, now, ox, oy, pres, facing); cracks(ctx, gx, gy, H, crack, F, quiet, t, w, long); ctx.restore(); return; }
  const cw = Math.min(SC.width, Math.ceil(bw)), ch = Math.min(SC.height, Math.ceil(bh)); X.setTransform(1, 0, 0, 1, 0, 0); X.globalAlpha = 1; X.globalCompositeOperation = "source-over"; X.clearRect(0, 0, cw, ch);
  X.save(); X.translate(-x0, -y0); drawForm(X, q, s, now, ox, oy, pres, facing); X.globalCompositeOperation = "source-atop"; cracks(X, gx, gy, H, crack, F, quiet, t, w, long); X.restore(); X.globalCompositeOperation = "source-over";
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(gx, gy); ctx.scale(sx_, sy_); ctx.translate(-gx, -gy); ctx.drawImage(SC, 0, 0, cw, ch, x0, y0, cw, ch); ctx.restore(); }
export function drawBeastShift(ctx, e, s, now, ox = 0, oy = 0, pres = null, facing = "down") {
  const S = e?.beastShift; if (!S || e.dead) return false;
  const B_ = BEAST_SHIFT, quiet = !!(pres?.reduceMotion || pres?.safeMode), t = quiet ? 0 : now / 1000, k = Math.min(1, (Number(S.t) || 0) / B_.time);
  const F = SL.fire[shiftFire(e)], H = SL.height * s, gx = (e.x + .5) * s + ox, gy = (e.y + .6) * s + oy, old = e.shiftGhost, ga = ctx.globalAlpha;
  const kc = Math.min(1, k / B_.crack), kb = k < B_.crack ? 0 : Math.min(1, (k - B_.crack) / (B_.burst - B_.crack)), kr = k < B_.burst ? 0 : (k - B_.burst) / (1 - B_.burst);
  ctx.save();
  // (the glow welling up under it is the ground's (drawBeastShiftGround): Close View draws a creature on a card of its own size, and a glow
  // past the card's edge would show the card's square)
  // the old form: shuddering as the seams split it, then breaking up in the burst (quiet: it fades)
  if (old && kb < 1) { const q = quiet ? 0 : Math.sin(t * 61) * SL.quake * s * kc, fade = quiet ? 1 - Math.max(kb, kr) : 1 - kb * kb, grow = quiet ? 1 : 1 + kb * .1;
    formLayer(ctx, old, s, now, ox + q, oy, pres, facing, gx + q, gy, H, fade, grow, grow, kc, F, quiet, t, 1 + kb * 1.5); }
  // the burst: one short flash and the shards of its hide flying out over the body (never under reduced motion)
  if (!quiet && kb > 0 && kb < 1) { const fl = SL.flash * Math.sin(kb * Math.PI), cy = gy - H * .5; const g = ctx.createRadialGradient(gx, cy, 0, gx, cy, H * .6); g.addColorStop(0, F.core); g.addColorStop(.3, F.hot); g.addColorStop(1, "rgba(0,0,0,0)"); ctx.globalAlpha = ga * fl; ctx.fillStyle = g; ctx.fillRect(gx - H * .6, cy - H * .6, H * 1.2, H * 1.2); ctx.globalAlpha = ga; }
  if (!quiet && k > B_.crack && k < 1) { const kk = Math.min(1, (k - B_.crack) / (1 - B_.crack)), cy = gy - H * .5;
    for (let i = 0; i < SL.shards; i++) { const u = fr(i * .618034 + .2) * 2 - 1, v = fr(i * .381966 + .7) * 2 - 1, a = Math.atan2(v, u) + .3 * Math.sin(i * 3.1), sp = .5 + .6 * fr(i * .7548), ox_ = gx + u * H * .4, oy_ = cy + v * H * .3, d = kk * H * sp, x = ox_ + Math.cos(a) * d, y = oy_ + Math.sin(a) * d * .6 + kk * kk * H * .8, r = SL.shardR * s * (1.3 - kk * .6) * (.7 + .6 * fr(i * .33)), rot = a + kk * 5 * (i % 2 ? 1 : -1);
      ctx.globalAlpha = ga * (1 - kk * kk); ctx.fillStyle = F.shard; ctx.beginPath(); ctx.moveTo(x + Math.cos(rot) * r * 1.4, y + Math.sin(rot) * r * 1.4); ctx.lineTo(x + Math.cos(rot + 2.3) * r, y + Math.sin(rot + 2.3) * r); ctx.lineTo(x + Math.cos(rot + 4) * r * .8, y + Math.sin(rot + 4) * r * .8); ctx.closePath(); ctx.fill(); ctx.strokeStyle = F.hot; ctx.lineWidth = Math.max(.8, r * .3); ctx.stroke(); }
    ctx.globalAlpha = ga; }
  // the new form rising out of it, its own seams closing as it stands (quiet: it fades in, standing)
  if (k >= B_.burst || !old) { const rise = old ? kr : k, sy = quiet ? 1 : lerp(SL.rise0, 1, 1 - (1 - rise) * (1 - rise)), a = quiet ? Math.max(.15, rise) : Math.min(1, .35 + rise * 1.3);
    formLayer(ctx, e, s, now, ox, oy, pres, facing, gx, gy, H, a, 1 + (1 - sy) * .2, sy, 1 - rise, F, quiet, t, 1.4 - rise * .6); }
  ctx.restore(); return true;
}
// One form, as the field draws it: the Rendhorn by its own figure, the Questing Beast by the pack's (monster-render.ts), shifted by ox, oy.
function drawForm(ctx, q, s, now, ox, oy, pres, facing) {
  const dead = q.dead; q.dead = false; // the old form is drawn as it stood (the game has already let it go)
  try { if (isRendhorn(q)) return drawRendhorn(ctx, q, s, now, ox, oy, pres);
    const x = q.x, y = q.y; q.x = x + ox / s; q.y = y + oy / s; try { return drawPackMonster(ctx, q, s, now, q.ai?.facing || facing); } finally { q.x = x; q.y = y; } } finally { q.dead = dead; }
}
// Its ground while it shifts: the web of fissures opening under it, the ring marked (beast-tells.ts), then the ring heaving out.
export function drawBeastShiftGround(ctx, e, s, now, opts = null) {
  const S = e?.beastShift; if (!S || e.dead) return false;
  const B_ = BEAST_SHIFT, quiet = !!opts?.quiet, t = quiet ? 0 : now / 1000, k = Math.min(1, (Number(S.t) || 0) / B_.time), F = SL.fire[shiftFire(e)];
  S_ = s; OX = 0; OY = 0; const c = scr(e.x, e.y, 0), cx = c.x, cy = c.y, R = B_.ring.r * s, ga = ctx.globalAlpha; ctx.save(); ctx.lineCap = "round";
  if (e.rhShiftFx?.marks) drawBeastTells(ctx, e.rhShiftFx.marks, "rendhorn", s, now, quiet);
  { const kc = Math.min(1, k / B_.crack), kr = k < B_.burst ? 0 : (k - B_.burst) / (1 - B_.burst); ctx.fillStyle = F.glow; ctx.globalAlpha = ga * SL.under * Math.min(1, kc * 1.4) * (1 - kr * .7) * (S.t > B_.time ? 0 : 1); ctx.beginPath(); ctx.ellipse(cx, cy, s * 1.1, s * .5, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = ga; } // the glow welling up under it
  const open = Math.min(1, k * 1.6) * (S.t > B_.time ? Math.max(0, 1 - (S.t - B_.time) / B_.after) : 1), fl = quiet ? .85 : .75 + .25 * Math.sin(t * 9);
  for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? F.core : F.hot; ctx.globalAlpha = ga * open * fl * (pass ? .8 : .6); ctx.lineWidth = Math.max(1, s * (pass ? .025 : .07)); ctx.beginPath();
    for (let i = 0; i < SL.ground; i++) { const a = i * TAU / SL.ground + .35 * Math.sin(i * 3.7), L = R * (.45 + .35 * ((i * .618) % 1)) * open, j = .25 * Math.sin(i * 5.1);
      ctx.moveTo(cx + Math.cos(a) * s * .3, cy + Math.sin(a) * s * .15); ctx.lineTo(cx + Math.cos(a + j) * L * .55, cy + Math.sin(a + j) * L * .55 * .5); ctx.lineTo(cx + Math.cos(a - j * .5) * L, cy + Math.sin(a - j * .5) * L * .5); }
    ctx.stroke(); }
  if (S.t > B_.time) { const w = Math.min(1, (S.t - B_.time) / B_.after), r = R * (.25 + .85 * w); ctx.globalAlpha = ga * (1 - w); ctx.strokeStyle = "#c9a070"; ctx.lineWidth = Math.max(2, s * .3 * (1 - w * .6)); ctx.beginPath(); ctx.ellipse(cx, cy, r, r * .5, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = F.core; ctx.lineWidth = Math.max(1, s * .07); ctx.stroke(); }
  ctx.restore(); return true;
}

// ---------------------------------------------------------------- the Shatterstar's answer (rendhorn-call.ts REND_CALL)
// The called Rendhorn is the same figure (drawRendhorn) with its ground (drawRendhornGround, `ally`: no warnings drawn). Under it a faint
// ember-gold ring, its one ally mark, kept low and quiet so it stays the beast it is. Its landing: a ring of torn earth thrown out to the
// shockwave's reach, the ground's own colours. The horn's note round her: two thin rings widening and fading. Drawing only; nothing allocated.
export const CALL_LOOK = f_({ ring: "rgba(255,196,96,.42)", ringCore: "rgba(255,236,190,.5)", ringR: .95, shock: "#c9a070", shockCore: "rgba(255,210,122,.8)", note: "rgba(255,170,70,.8)", noteCore: "rgba(255,244,214,.95)", noteR: 3.4 });
export function drawCallMark(ctx, e, s, now, k = 1, quiet = false) {
  if (!e || !(k > 0)) return false; S_ = s; OX = 0; OY = 0; const c = scr(Number(e.x) || 0, Number(e.y) || 0, 0), cx = c.x, cy = c.y, R = CALL_LOOK.ringR * s, pulse = quiet ? 1 : .85 + .15 * Math.sin(now / 420);
  ctx.save(); ctx.globalAlpha *= k * pulse; ctx.strokeStyle = CALL_LOOK.ring; ctx.lineWidth = Math.max(1.5, s * .07); ctx.beginPath(); ctx.ellipse(cx, cy, R, R * .42, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = CALL_LOOK.ringCore; ctx.lineWidth = Math.max(1, s * .022); ctx.stroke(); ctx.restore(); return true;
}
// `k` 0..1 through the shockwave; `r` its reach in tiles.
export function drawCallShock(ctx, x, y, s, k, r, quiet = false) {
  if (!(k >= 0 && k < 1)) return false; S_ = s; OX = 0; OY = 0; const c = scr(x, y, 0), cx = c.x, cy = c.y, R = r * s * (quiet ? 1 : .25 + .75 * (1 - (1 - k) * (1 - k)));
  ctx.save(); ctx.globalAlpha *= (1 - k) * .85; ctx.strokeStyle = CALL_LOOK.shock; ctx.lineWidth = Math.max(2, s * .2 * (1 - k) + 1); ctx.beginPath(); ctx.ellipse(cx, cy, R, R * .5, 0, 0, TAU); ctx.stroke();
  ctx.strokeStyle = CALL_LOOK.shockCore; ctx.lineWidth = Math.max(1, s * .05); ctx.stroke(); ctx.restore(); return true;
}
// The horn's note round her at (x, y) (entity space, as the beast's), `k` 0..1 through it: three rings of warm light widening from her
// and fading, each with a bright core line. Reduced motion: one still ring, fading.
export function drawCallNote(ctx, x, y, s, k, quiet = false) {
  if (!(k >= 0 && k < 1)) return false; S_ = s; OX = 0; OY = 0; const c = scr(x, y, 0), cx = c.x, cy = c.y - s * .35, L = CALL_LOOK;
  ctx.save();
  for (let i = 0; i < (quiet ? 1 : 3); i++) { const q = quiet ? .55 : clamp01(k * 1.6 - i * .3); if (!(q > 0 && q < 1)) continue; const R = L.noteR * s * (.25 + .75 * q), a = quiet ? 1 - k : 1 - q;
    ctx.globalAlpha = a * .9; ctx.strokeStyle = L.note; ctx.lineWidth = Math.max(2, s * .12 * (1 - q * .6)); ctx.beginPath(); ctx.ellipse(cx, cy, R, R * .5, 0, 0, TAU); ctx.stroke();
    ctx.globalAlpha = a; ctx.strokeStyle = L.noteCore; ctx.lineWidth = Math.max(1, s * .035); ctx.stroke(); }
  ctx.restore(); return true;
}
