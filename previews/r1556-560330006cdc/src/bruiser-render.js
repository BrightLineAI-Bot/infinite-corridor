// The Foundry Bailiffs in Standard View (Tim, 2026-12-12): seen from above and a little in front, as every creature here. Bulky robots
// in blue plate with chrome edges and glowing cyan seams, each drawn from the shared rig (bruiser-rig.ts bruiserJoints), so every
// limb, the head, the weapon and the gun stay on the body in every heading and pose. Three heads: Rasterjack's boxy screen (bands of
// colour on its face, a vented casing behind), Rictus's chrome skull-like faceplate (red eye lights, orange trim), Spindle's smooth
// faceted spindle set at a lean (no face: its chin juts forward and down, its crown back and up; slit lights on its band's facets, a
// glowing crown). Each robot has its own chest and shoulders: Rasterjack's boxy chest with a vented panel and wiring under round domes,
// Rictus's tapering V chest with a glowing arc band under flared spiked pauldrons, Spindle's sleek tapered chest of layered plates under
// small faceted shoulders. Polished blue metal: lit faces carry a sheen band and a bright rim stroke, undersides a blued shadow, limbs a
// highlight line. Weapons: a broad sword, a great axe, a
// hydraulic claw on a piston; guns: a long rifle, a hand cannon, a pistol. Their ground: every mark in DANGER pink while it warns
// (lanes, rings, the Arc Link's lines, the Lodestone's cone), the relay's catch spots (amber), rounds in flight, grenades in the air
// with their landing ring and fuse, bursts; and the sentry. Reads only the pose contract; nothing allocated per frame beyond canvas
// calls (scratch at module scope).
import { BRUISER, BRUISERS, BRUISER_EMPOWERED, isBruiser, isBruiserTurret } from "./bruisers.js?v=r1556-560330006cdc";
import { bruHeading, empBall } from "./bruiser-moves.js?v=r1556-560330006cdc";
import { bruiserJoints, bruPosture, BRU_BODY, BRU_JOINTS, SPINDLE_POINTS } from "./bruiser-rig.js?v=r1556-560330006cdc";
import { boardOf } from "./bruiser-squad.js?v=r1556-560330006cdc";

const TAU = Math.PI * 2;
export const BRUISER_ART = Object.freeze({
  plate: "#2650d8", plateLight: "#4f7cf2", plateDark: "#16287a", plateDeep: "#0d164a", plateHi: "#3d6cf4", blued: "#1a2662", sheen: "#c9dcff", rimLight: "#9fd0ff", /* polished plate, darker blued steel at the joints, the sheen and rim strokes */ chrome: "#dfe8f4", chromeDark: "#8a98b0", seam: "#7cf0ff", glow: "rgba(124,240,255,", outline: "#070b1e",
  joint: "#1a1f33", core: "#9ff4ff", steel: "#c9d3e0", steelDark: "#5b6578", edge: "#a8f6ff", haft: "#3a3f52", trim: "#ff7a2a", trimDark: "#a8420f", eye: "#ff3a2a", eyeHot: "#ffd0b8",
  screen: "#0f1830", bezel: "#8fe6ff", bars: Object.freeze(["#f2f2f2", "#f2e23a", "#3ae2f2", "#3af25a", "#f23ae2", "#f23a3a", "#3a4af2"]),
  cone: "#3a66e8", coneLight: "#8eb2ff", coneDark: "#1a2c80", band: "#0b1230", slit: "#7cf0ff", tip: "#c8fbff",
  gun: "#2a2f3e", gunLight: "#5a6378", muzzle: "#ffb35a", flash: "#fff2c0",
  turret: "#2a55e0", turretDark: "#16226e", turretEye: "#ff5a3c",
});
// The empowered Bailiffs (bruisers.ts BRUISER_EMPOWERED.palette, Tim: "black with red accents"): the same art, the palette swapped while
// one is drawn (setPalette), restored after.
export const BRUISER_ART_EMPOWERED = Object.freeze({ ...BRUISER_ART, ...BRUISER_EMPOWERED.palette });
let C = BRUISER_ART;
export const BRUISER_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)" });
const D = BRUISER_DANGER;
export const BRUISER_CATCH = Object.freeze({ edge: "rgba(255,196,80,.85)", fill: "rgba(255,196,80,.14)" });
// Its parts' thickness (tiles at scale 1): thigh, shin, upper arm, forearm, the boot, the pauldron, the pelvis plate, the hand.
export const BRUISER_FORM = Object.freeze({ squash: .55, /* ground depth on the body foreshortened (the view's slant) */ thigh: .1, shin: .095, upper: .085, fore: .1, boot: .11, pauldron: .15, hand: .055, smooth: 10,
  // the solid plates, as boxes on the torso's own axes: [forward, up] offset from its joint, half sizes [forward, right, up]
  // ([5]: the bottom face's width × this: a taper toward the waist)
  chestBox: Object.freeze([.01, .04, .21, .28, .2, 1]), vChestBox: Object.freeze([.02, .03, .19, .33, .21, .38]), sleekBox: Object.freeze([.01, .03, .19, .26, .21, .6]),
  bellyBox: Object.freeze([0, -.16, .15, .18, .09, .9]), pelvisBox: Object.freeze([0, -.02, .14, .18, .07, .85]), screenBox: Object.freeze([.01, .03, .12, .2, .16, 1]), packBox: Object.freeze([-.24, .05, .045, .2, .16, 1]),
  // shoulders by look: [width, height] × pauldron; Rictus's spikes [count, length]
  dome: Object.freeze([1.15, .95]), flare: Object.freeze([1.45, .62]), facet: Object.freeze([.85, .7]), spikes: Object.freeze([3, .17]),
  // the metal: a sheen band near each lit face's top, a blued shadow near its foot, a rim stroke along its top edge, a limb's highlight line
  sheen: "rgba(205,225,255,.2)", shade: "rgba(4,10,44,.28)", glint: "rgba(235,245,255,.32)", limbHi: "rgba(215,232,255,.5)" });
const F = BRUISER_FORM;

// The pose eased for drawing (never game state): [0] last time, [1] drawn, [2] walking, [3] death, [4] last walk.
const EASE = new WeakMap();
function easeOf(e) { let q = EASE.get(e); if (!q) { q = new Float64Array(6); EASE.set(e, q); } return q; }
function settle(e, now, reduce) {
  const q = easeOf(e), dt = q[1] ? Math.max(0, Math.min(.1, (now - q[0]) / 1000)) : 1; q[0] = now;
  const walk = Number(e.bruWalk) || 0, moving = Math.abs(walk - q[4]) > 1e-4 ? 1 : 0; q[4] = walk;
  const a = reduce || !q[1] ? 1 : Math.min(1, dt * 8), b = reduce || !q[1] ? 1 : Math.min(1, dt * 2.2);
  q[2] += (moving - q[2]) * a; q[3] += ((e.dead ? 1 : 0) - q[3]) * b; q[1] = 1; return q;
}
// ---------------------------------------------------------------- the joints on screen
const SX = new Float64Array(BRU_JOINTS), SY = new Float64Array(BRU_JOINTS), DEPTH = new Float64Array(BRU_JOINTS);
let JB = null, HX = 1, HY = 0, KK = 1, BX = 0, BY = 0, S_ = 1, OX = 0, OY = 0; // this drawing's body-frame joints, heading, scale, origin
// The joints of `e` projected (pixels, into SX / SY; DEPTH: toward the viewer, larger nearer). Returns the scale used (tiles per plan unit).
export function bruiserScreen(e, s, now, ox = 0, oy = 0, walk = 0, deathK = 0, reduce = false) {
  const h = bruHeading(e), k = Math.max(.6, Number(e.scale) || 1.15), J = bruiserJoints(e, reduce ? 0 : now / 1000, walk, deathK), bx = e.x + .5, by = e.y + .72;
  JB = J; HX = h.x; HY = h.y; KK = k; BX = bx; BY = by; S_ = s; OX = ox; OY = oy;
  for (let i = 0; i < BRU_JOINTS; i++) { const f = J[i * 3] * k, r = J[i * 3 + 1] * k, u = J[i * 3 + 2] * k;
    SX[i] = (bx + h.x * f - h.y * r) * s + ox; SY[i] = (by + (h.y * f + h.x * r) * F.squash - u) * s + oy; DEPTH[i] = h.y * f + h.x * r; }
  return k;
}
export const bruiserScreenJoints = () => ({ x: SX, y: SY, depth: DEPTH });
// A body-frame point (tiles at scale 1, relative to nothing) on screen, into PT.
const PT = { x: 0, y: 0 };
function toScreen(f, r, u) { f *= KK; r *= KK; u *= KK; PT.x = (BX + HX * f - HY * r) * S_ + OX; PT.y = (BY + (HY * f + HX * r) * F.squash - u) * S_ + OY; return PT; }

// ---------------------------------------------------------------- drawing helpers (no allocation: module scratch)
function limb(ctx, a, b, w0, w1, fill, edge, line) {
  const x0 = SX[a], y0 = SY[a], x1 = SX[b], y1 = SY[b], dx = x1 - x0, dy = y1 - y0, m = Math.hypot(dx, dy) || 1, px = -dy / m, py = dx / m;
  for (let pass = 0; pass < 2; pass++) { const p = pass ? w0 : w0 + line, q = pass ? w1 : w1 + line; ctx.fillStyle = pass ? fill : edge; ctx.beginPath(); ctx.moveTo(x0 + px * p, y0 + py * p); ctx.lineTo(x1 + px * q, y1 + py * q); ctx.lineTo(x1 - px * q, y1 - py * q); ctx.lineTo(x0 - px * p, y0 - py * p); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(x0, y0, p, 0, TAU); ctx.arc(x1, y1, q, 0, TAU); ctx.fill(); }
  // polished metal: a highlight line down the limb's lit side (the one turned up the screen) and a blued line along its shadowed side
  const sg = py < 0 ? 1 : -1, hx = px * sg, hy = py * sg; ctx.lineCap = "round";
  ctx.strokeStyle = F.limbHi; ctx.lineWidth = Math.max(1, w0 * .28); ctx.beginPath(); ctx.moveTo(x0 + hx * w0 * .5 + dx * .12, y0 + hy * w0 * .5 + dy * .12); ctx.lineTo(x1 + hx * w1 * .5 - dx * .12, y1 + hy * w1 * .5 - dy * .12); ctx.stroke();
  ctx.strokeStyle = F.shade; ctx.lineWidth = Math.max(1, w0 * .35); ctx.beginPath(); ctx.moveTo(x0 - hx * w0 * .6 + dx * .1, y0 - hy * w0 * .6 + dy * .1); ctx.lineTo(x1 - hx * w1 * .6 - dx * .1, y1 - hy * w1 * .6 - dy * .1); ctx.stroke();
}
function disc(ctx, x, y, r, fill, edge = null, lw = 1) { ctx.beginPath(); ctx.arc(x, y, Math.max(.5, r), 0, TAU); ctx.fillStyle = fill; ctx.fill(); if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = lw; ctx.stroke(); } }
function oval(ctx, x, y, rx, ry, rot, fill) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(.5, rx), Math.max(.5, ry), rot, 0, TAU); ctx.fillStyle = fill; ctx.fill(); }
// A polygon of `n` points from PTS (set with pt()).
const PTS = new Float64Array(32);
const pt = (i, x, y) => { PTS[i * 2] = x; PTS[i * 2 + 1] = y; };
function polyN(ctx, n, fill, edge = null, lw = 1, src = PTS) { ctx.beginPath(); ctx.moveTo(src[0], src[1]); for (let i = 1; i < n; i++) ctx.lineTo(src[i * 2], src[i * 2 + 1]); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = lw; ctx.stroke(); } }
// Its parts drawn back to front: [depth, part id]; ids: 0 left leg, 1 right leg, 2 pelvis, 3 torso, 4 left arm + gun, 5 right arm + weapon, 6 head
const ORDER = new Float64Array(14);
let NPART = 0;
function putPart(d, id) { ORDER[NPART * 2] = d; ORDER[NPART * 2 + 1] = id; NPART++; }
// ---------------------------------------------------------------- a robot
export function drawBruiser(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  setPalette(!!e?.bruEmpowered); try { drawBruiserBody(ctx, e, s, now, ox, oy, pres); } finally { setPalette(false); }
}
function drawBruiserBody(ctx, e, s, now, ox, oy, pres) {
  if (isBruiserTurret(e)) { drawTurret(ctx, e, s, now, ox, oy, pres); return; }
  if (!isBruiser(e)) return;
  const reduce = !!(pres?.reduceMotion || pres?.safeMode), q = settle(e, now, reduce), deathK = q[3], t = reduce ? 0 : now / 1000;
  const k = bruiserScreen(e, s, now, ox, oy, reduce ? 0 : q[2], deathK, reduce), u = k * s, line = Math.max(1, s * .025), R = BRUISERS[e.kind];
  const alpha = e.dead ? Math.max(0, 1 - Math.max(0, deathK - .65) / .35) : (e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1); if (!(alpha > .01)) return;
  ctx.save(); ctx.globalAlpha *= alpha;
  oval(ctx, (e.x + .5) * s + ox, (e.y + .72) * s + oy, .44 * u, .17 * u, 0, "rgba(0,0,0,.3)"); // its shadow
  const frontness = frontOf(e); // the torso's facing (after its twist): which side shows, and how square on
  NPART = 0;
  putPart((DEPTH[10] + DEPTH[11] + DEPTH[12]) / 3, 0); putPart((DEPTH[13] + DEPTH[14] + DEPTH[15]) / 3, 1); putPart(DEPTH[0] - .001, 2); putPart(DEPTH[1], 3);
  putPart((DEPTH[4] + DEPTH[5] + DEPTH[6]) / 3 + .02, 4); putPart((DEPTH[7] + DEPTH[8] + DEPTH[9]) / 3 + .02, 5); putPart(DEPTH[3] + .005, 6);
  for (let i = 1; i < NPART; i++) { const d = ORDER[i * 2], id = ORDER[i * 2 + 1]; let j = i - 1; while (j >= 0 && ORDER[j * 2] > d) { ORDER[(j + 1) * 2] = ORDER[j * 2]; ORDER[(j + 1) * 2 + 1] = ORDER[j * 2 + 1]; j--; } ORDER[(j + 1) * 2] = d; ORDER[(j + 1) * 2 + 1] = id; }
  for (let i = 0; i < NPART; i++) { const id = ORDER[i * 2 + 1];
    if (id === 0 || id === 1) drawLeg(ctx, id === 0 ? 10 : 13, u, line, R.look);
    else if (id === 2) drawPelvis(ctx, u, line);
    else if (id === 3) drawTorso(ctx, e, R.look, u, line, frontness, t, reduce);
    else if (id === 4) { drawArm(ctx, 4, u, line, R.look, -1); drawGun(ctx, e, R.gun, u, line, t, reduce); }
    else if (id === 5) { drawArm(ctx, 7, u, line, R.look, 1); drawWeapon(ctx, e, R.weapon, u, line, t, reduce); }
    else drawHead(ctx, e, R.look, u, line, frontness, t, reduce); }
  if (e.bruPose === "shock" && !e.dead) drawShock(ctx, e, u, t, reduce);
  if (e.bruEmpowered && !e.dead) drawEmpowered(ctx, e, s, u, ox, oy, t, reduce);
  if (e.dead && deathK < .9 && !reduce) drawDeathSparks(ctx, e, u, deathK, t);
  ctx.restore();
}
// The empowered Bailiff's rocket pack (a red jet out of its back while it bursts) and the ball it charges or carries over its head.
const BALL = { stage: "", x: 0, y: 0, z: 0, r: 0, k: 0 };
function drawEmpowered(ctx, e, s, u, ox, oy, t, reduce) {
  const h = bruHeading(e), bx = SX[1], by = SY[1], A = C, fl = Number(e.bruRocket) || 0;
  if (fl > 0) { const L = (.35 + .55 * fl) * u * (reduce ? 1 : .85 + .15 * Math.sin(t * 40)); for (const sg of [-1, 1]) { const px = bx - h.y * sg * .1 * u, py = by + h.x * sg * .06 * u, ex = px - h.x * L, ey = py - h.y * L * .55 + .1 * u;
      ctx.lineCap = "round"; for (const [w, c] of [[.16, A.flame], [.08, A.flameHot]]) { ctx.strokeStyle = c; ctx.lineWidth = Math.max(1, w * u * (.6 + .4 * fl)); ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(ex, ey); ctx.stroke(); }
      disc(ctx, px, py, .07 * u, A.trim, A.outline, 1); } }
  const B = empBall(e, BALL); if (B && B.stage !== "fly") { const x = (B.x + .5) * s + ox, y = (B.y + .72) * s + oy - B.z * u, r = Math.max(2, B.r * s * (reduce ? 1 : 1 + .06 * Math.sin(t * 14)));
    ctx.fillStyle = A.glow + ".25)"; ctx.beginPath(); ctx.arc(x, y, r * 1.8, 0, TAU); ctx.fill(); disc(ctx, x, y, r, A.ball); disc(ctx, x - r * .2, y - r * .25, r * .45, A.ballHot);
    if (!reduce) { ctx.strokeStyle = A.ballHot; ctx.lineWidth = Math.max(1, s * .02); for (let i = 0; i < 3; i++) { const a = t * 9 + i * 2.1; ctx.beginPath(); ctx.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.lineTo(x + Math.cos(a + .5) * r * 1.5, y + Math.sin(a + .5) * r * 1.5); ctx.stroke(); } }
    if (B.stage === "carry") { ctx.strokeStyle = A.glow + ".55)"; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.ellipse((e.x + .5) * s + ox, (e.y + .72) * s + oy, (BRUISER.radius + BRUISER_EMPOWERED.ball.contact.reach) * (Number(e.scale) || 1) * s, (BRUISER.radius + BRUISER_EMPOWERED.ball.contact.reach) * (Number(e.scale) || 1) * s * .45, 0, 0, TAU); ctx.stroke(); } // touching it burns: its reach, marked
  }
}
// How square its chest faces the viewer (1 toward, -1 away), after its twist.
function frontOf(e) { const h = bruHeading(e), tw = bruPosture(e)[1] * Math.PI / 180; return h.x * Math.sin(tw) + h.y * Math.cos(tw); }
function drawLeg(ctx, hip, u, line, look) {
  limb(ctx, hip, hip + 1, F.thigh * u, F.thigh * .92 * u, look === "cone" ? C.plateLight : C.plate, C.outline, line); limb(ctx, hip + 1, hip + 2, F.shin * u, F.shin * 1.15 * u, look === "skull" ? C.plate : C.plateLight, C.outline, line);
  disc(ctx, SX[hip + 1], SY[hip + 1], F.thigh * .85 * u, C.chrome, C.outline, line); disc(ctx, SX[hip + 1] - F.thigh * .2 * u, SY[hip + 1] - F.thigh * .25 * u, F.thigh * .3 * u, "#ffffff");
  // the boot: a heavy block at the ankle, a toe plate (Rictus: orange)
  const x = SX[hip + 2], y = SY[hip + 2]; oval(ctx, x, y + F.boot * .2 * u, F.boot * 1.25 * u + line, F.boot * .7 * u + line, 0, C.outline); oval(ctx, x, y + F.boot * .2 * u, F.boot * 1.25 * u, F.boot * .7 * u, 0, C.plateDark);
  oval(ctx, x - F.boot * .3 * u, y, F.boot * .7 * u, F.boot * .28 * u, 0, C.plateHi);
  ctx.fillStyle = look === "skull" ? C.trim : C.chromeDark; ctx.fillRect(x - F.boot * .9 * u, y - F.boot * .05 * u, F.boot * 1.8 * u, Math.max(1, F.boot * .18 * u));
}
// ---------------------------------------------------------------- solid plates: boxes on the torso's axes, lit by the faces they turn up
const TA = new Float64Array(9); // the torso's axes in the body frame: f, r, u
function torsoAxes() { const J = JB; let ux = J[6] - J[0], uy = J[7] - J[1], uz = J[8] - J[2]; let m = Math.hypot(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m;
  let rx = J[21] - J[12], ry = J[22] - J[13], rz = J[23] - J[14]; const d = rx * ux + ry * uy + rz * uz; rx -= d * ux; ry -= d * uy; rz -= d * uz; m = Math.hypot(rx, ry, rz) || 1; rx /= m; ry /= m; rz /= m;
  TA[0] = ry * uz - rz * uy; TA[1] = rz * ux - rx * uz; TA[2] = rx * uy - ry * ux; TA[3] = rx; TA[4] = ry; TA[5] = rz; TA[6] = ux; TA[7] = uy; TA[8] = uz; return TA; }
const BOXP = new Float64Array(16), FACEQ = new Float64Array(8);
// The corners of a box (joint `ci` + a [fwd, up] offset on the torso axes; half sizes hf, hr, hu; the bottom's width × `taper`) on screen.
function boxCorners(ci, off, hf, hr, hu, taper = 1) { const J = JB, A = TA, cx = J[ci * 3] + A[0] * off[0] + A[6] * off[1], cy = J[ci * 3 + 1] + A[1] * off[0] + A[7] * off[1], cz = J[ci * 3 + 2] + A[2] * off[0] + A[8] * off[1];
  for (let n = 0; n < 8; n++) { const sf = n & 1 ? 1 : -1, su = n & 4 ? 1 : -1, sr = (n & 2 ? 1 : -1) * (su < 0 ? taper : 1), f = (cx + A[0] * hf * sf + A[3] * hr * sr + A[6] * hu * su) * KK, r = (cy + A[1] * hf * sf + A[4] * hr * sr + A[7] * hu * su) * KK, u = (cz + A[2] * hf * sf + A[5] * hr * sr + A[8] * hu * su) * KK;
    BOXP[n * 2] = (BX + HX * f - HY * r) * S_ + OX; BOXP[n * 2 + 1] = (BY + (HY * f + HX * r) * F.squash - u) * S_ + OY; } }
// The faces: [corners, axis (0 f, 1 r, 2 u), sign]; a face shows when it turns toward the viewer (south and above: world (0, .55, .83)).
const FACES = Object.freeze([[[1, 3, 7, 5], 0, 1], [[0, 4, 6, 2], 0, -1], [[2, 6, 7, 3], 1, 1], [[0, 1, 5, 4], 1, -1], [[4, 5, 7, 6], 2, 1], [[0, 2, 3, 1], 2, -1]]);
function faceView(axis, sign) { const A = TA, nf = A[axis * 3] * sign, nr = A[axis * 3 + 1] * sign, nu = A[axis * 3 + 2] * sign; return (HY * nf + HX * nr) * .55 + nu * .83; }
// Draw a box (convex: only the faces turned to the viewer), each lit face with its sheen band, blued foot and rim stroke, then its
// decoration (`deco`: DECO_* below, reading the module's current drawing state).
let DECO_E = null, DECO_U = 1, DECO_T = 0, DECO_REDUCE = false, DECO_LINE = 1;
function plateBox(ctx, ci, spec, col, line, deco = 0) {
  boxCorners(ci, spec, spec[2], spec[3], spec[4], spec[5] ?? 1);
  for (const [c, axis, sign] of FACES) { const v = faceView(axis, sign); if (v <= .02) continue;
    for (let i = 0; i < 4; i++) { FACEQ[i * 2] = BOXP[c[i] * 2]; FACEQ[i * 2 + 1] = BOXP[c[i] * 2 + 1]; }
    polyN(ctx, 4, axis === 2 ? col.top : v > .45 ? col.lit : col.side, C.outline, line, FACEQ);
    if (axis !== 2) { quadFill(ctx, FACEQ, 0, .7, 1, .92, F.sheen); quadFill(ctx, FACEQ, 0, 0, 1, .18, F.shade); edge(ctx, FACEQ, 3, 2, C.rimLight, line * .9); }
    else quadFill(ctx, FACEQ, .18, 0, .36, 1, F.glint);
    if (deco) decorate(ctx, deco, axis, sign, FACEQ, v); }
}
// A stroke along a face's edge between its corners a and b.
function edge(ctx, q, a, b, color, lw) { ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, lw); ctx.beginPath(); ctx.moveTo(q[a * 2], q[a * 2 + 1]); ctx.lineTo(q[b * 2], q[b * 2 + 1]); ctx.stroke(); }
// A point on a face's quad (u, v in 0 .. 1 across its corners 0-1 and 0-3).
const QP = { x: 0, y: 0 };
function quadAt(q, u, v) { const ax = q[0] + (q[2] - q[0]) * u, ay = q[1] + (q[3] - q[1]) * u, bx = q[6] + (q[4] - q[6]) * u, by = q[7] + (q[5] - q[7]) * u; QP.x = ax + (bx - ax) * v; QP.y = ay + (by - ay) * v; return QP; }
function quadFill(ctx, q, u0, v0, u1, v1, fill) { ctx.beginPath(); let p = quadAt(q, u0, v0); ctx.moveTo(p.x, p.y); p = quadAt(q, u1, v0); ctx.lineTo(p.x, p.y); p = quadAt(q, u1, v1); ctx.lineTo(p.x, p.y); p = quadAt(q, u0, v1); ctx.lineTo(p.x, p.y); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
function quadLine(ctx, q, u0, v0, u1, v1, color, lw) { ctx.strokeStyle = color; ctx.lineWidth = Math.max(1, lw); ctx.beginPath(); let p = quadAt(q, u0, v0); ctx.moveTo(p.x, p.y); p = quadAt(q, u1, v1); ctx.lineTo(p.x, p.y); ctx.stroke(); }
const plates = (A) => Object.freeze({ PLATE: Object.freeze({ top: A.plateHi, lit: A.plate, side: A.plateDark }), DARKP: Object.freeze({ top: A.plate, lit: A.plateDark, side: A.plateDeep }), LIGHTP: Object.freeze({ top: A.coneLight, lit: A.plateLight, side: A.plate }) });
const PLATES = plates(BRUISER_ART), PLATES_EMP = plates(BRUISER_ART_EMPOWERED);
let PLATE = PLATES.PLATE, DARKP = PLATES.DARKP, LIGHTP = PLATES.LIGHTP;
function setPalette(empowered) { const P = empowered ? PLATES_EMP : PLATES; C = empowered ? BRUISER_ART_EMPOWERED : BRUISER_ART; PLATE = P.PLATE; DARKP = P.DARKP; LIGHTP = P.LIGHTP; }
const DECO_BELLY = 1, DECO_SCREEN_CHEST = 2, DECO_V_CHEST = 3, DECO_SLEEK_CHEST = 4, DECO_SCREEN_HEAD = 5, DECO_PACK = 6;
function decorate(ctx, deco, axis, sign, q, v) {
  const e = DECO_E, u = DECO_U, t = DECO_T, reduce = DECO_REDUCE, line = DECO_LINE, front = axis === 0 && sign > 0, back = axis === 0 && sign < 0, side = axis === 1;
  const pulse = reduce ? .85 : .7 + .3 * Math.sin(t * 3.1 + (e?.id ? e.id.length : 0));
  if (deco === DECO_BELLY) { if (front) for (let i = 0; i < 3; i++) quadFill(ctx, q, .2, .18 + i * .25, .8, .3 + i * .25, C.joint); return; }
  if (deco === DECO_PACK) { if (back || side) for (let i = 0; i < 3; i++) quadFill(ctx, q, .2, .25 + i * .22, .8, .33 + i * .22, C.chromeDark); return; }
  if (deco === DECO_SCREEN_CHEST) { // Rasterjack: a vented panel in a chrome frame, status lights, wiring along its flanks
    if (front) { quadFill(ctx, q, .14, .22, .86, .86, C.chromeDark); quadFill(ctx, q, .2, .28, .8, .8, C.plateDeep); for (let i = 0; i < 5; i++) quadFill(ctx, q, .22, .32 + i * .1, .78, .37 + i * .1, C.blued);
      const a = quadAt(q, .9, .7); disc(ctx, a.x, a.y, .018 * u, C.core); const b = quadAt(q, .9, .55); disc(ctx, b.x, b.y, .014 * u, C.eye); }
    else if (side) { for (const [c0, c1] of [[0xc8402a, .35], [0xe8a43a, .55]]) { quadLine(ctx, q, .1, c1, .9, c1 - .12, c0 === 0xc8402a ? "#c8402a" : "#e8a43a", line * 1.4); } }
    else if (back) { for (let i = 0; i < 3; i++) quadFill(ctx, q, .25, .35 + i * .18, .75, .43 + i * .18, C.plateDeep); }
    else quadFill(ctx, q, .1, .15, .9, .35, C.chrome);
    return; }
  if (deco === DECO_V_CHEST) { // Rictus: a lighter V inset, a glowing arc band, orange edges down the V
    if (front) { quadFill(ctx, q, .12, .25, .88, .96, C.plateHi);
      ctx.lineCap = "round"; for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? "#ffd2a0" : `rgba(255,150,60,${(.45 * pulse).toFixed(3)})`; ctx.lineWidth = Math.max(1, (pass ? .022 : .06) * u); ctx.beginPath(); let a = quadAt(q, .14, .62); ctx.moveTo(a.x, a.y); const ax = a.x, ay = a.y; a = quadAt(q, .5, .86); const mx = a.x, my = a.y; a = quadAt(q, .86, .62); ctx.quadraticCurveTo(2 * mx - (ax + a.x) / 2, 2 * my - (ay + a.y) / 2, a.x, a.y); ctx.stroke(); }
      quadLine(ctx, q, .02, .98, .45, .05, C.trim, line * 1.3); quadLine(ctx, q, .98, .98, .55, .05, C.trim, line * 1.3); }
    else if (side) quadLine(ctx, q, .1, .55, .9, .55, C.trim, line * 1.3);
    else if (back) quadFill(ctx, q, .42, .15, .58, .85, C.chromeDark);
    else { quadFill(ctx, q, .1, .15, .9, .3, C.chrome); quadLine(ctx, q, 0, .5, 1, .5, C.trim, line); }
    return; }
  if (deco === DECO_SLEEK_CHEST) { // Spindle: layered plates stepping down the chest, a faceted core, cyan seams
    if (front || side || back) { for (let i = 0; i < 3; i++) { quadFill(ctx, q, .04, .62 - i * .2, .96, .7 - i * .2, i === 1 ? C.plateHi : C.plateLight); quadLine(ctx, q, .04, .62 - i * .2, .96, .62 - i * .2, C.outline, line * .7); } }
    if (front) { const c = quadAt(q, .5, .8), r = .05 * u; pt(0, c.x, c.y - r); pt(1, c.x + r * .8, c.y); pt(2, c.x, c.y + r); pt(3, c.x - r * .8, c.y); ctx.fillStyle = `${C.glow}${(.4 * pulse).toFixed(3)})`; ctx.beginPath(); ctx.arc(c.x, c.y, r * 1.8, 0, TAU); ctx.fill(); polyN(ctx, 4, C.core, C.outline, line * .6);
      quadLine(ctx, q, .2, .95, .4, .82, C.seam, line); quadLine(ctx, q, .8, .95, .6, .82, C.seam, line); }
    return; }
  if (deco === DECO_SCREEN_HEAD) { // a boxy screen set in a bezel; its face shows bands of colour, its back a vented casing
    const bars = C.bars, n = bars.length, roll = reduce ? 0 : Math.floor(t * 2) % 7 === 0 ? 1 : 0;
    if (front) { quadFill(ctx, q, .08, .1, .92, .82, C.bezel); quadFill(ctx, q, .14, .16, .86, .76, C.screen);
      for (let i = 0; i < n; i++) quadFill(ctx, q, .14 + .72 * i / n, .2, .14 + .72 * (i + 1) / n, .6, bars[(i + roll) % n]);
      quadFill(ctx, q, .14, .6, .86, .74, "#141420"); quadFill(ctx, q, .14, .16, .86, .76, `${C.glow}.16)`); quadFill(ctx, q, .16, .55, .5, .74, "rgba(255,255,255,.12)"); const lp = quadAt(q, .85, .9); disc(ctx, lp.x, lp.y, .018 * u, C.eye); }
    else if (back) { for (let i = 0; i < 4; i++) quadFill(ctx, q, .2, .25 + i * .15, .8, .31 + i * .15, C.chromeDark); }
    else if (side) quadFill(ctx, q, .2, .2, .8, .8, C.chromeDark);
  }
}
function drawPelvis(ctx, u, line) { torsoAxes(); plateBox(ctx, 0, F.pelvisBox, DARKP, line); }
function drawTorso(ctx, e, look, u, line, frontness, t, reduce) {
  torsoAxes(); DECO_E = e; DECO_U = u; DECO_T = t; DECO_REDUCE = reduce; DECO_LINE = line;
  plateBox(ctx, 0, F.bellyBox, DARKP, line, DECO_BELLY);
  if (look === "screen") { plateBox(ctx, 1, F.packBox, DARKP, line, DECO_PACK); plateBox(ctx, 1, F.chestBox, PLATE, line * 1.3, DECO_SCREEN_CHEST); }
  else if (look === "skull") plateBox(ctx, 1, F.vChestBox, PLATE, line * 1.3, DECO_V_CHEST);
  else plateBox(ctx, 1, F.sleekBox, LIGHTP, line * 1.3, DECO_SLEEK_CHEST);
}
function drawArm(ctx, sh, u, line, look, side) {
  limb(ctx, sh, sh + 1, F.upper * u, F.upper * u, look === "cone" ? C.plateLight : C.plate, C.outline, line); limb(ctx, sh + 1, sh + 2, F.fore * u, F.fore * (look === "skull" ? 1.3 : 1.12) * u, C.plateLight, C.outline, line); // the gauntlet bulks toward the hand
  disc(ctx, SX[sh + 1], SY[sh + 1], F.upper * .8 * u, C.blued, C.outline, line * .6);
  disc(ctx, SX[sh + 2], SY[sh + 2], F.hand * 1.2 * u, C.chromeDark, C.outline, line);
  const x = SX[sh], y = SY[sh] - .02 * u, P = F.pauldron * u, out = side * (SX[7] - SX[4] >= 0 ? 1 : -1); // `out`: which way on screen is away from its chest
  if (look === "skull") { // flared: wide and low, orange-rimmed, three spikes up and out
    const [w, hgt] = F.flare, [n, len] = F.spikes;
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + out * (.25 + i * .32), bx = x + out * P * (.2 + i * .35), by = y - P * hgt * .5, ex = bx + Math.cos(a) * len * u, ey = by + Math.sin(a) * len * u;
      pt(0, bx - .05 * u, by + .01 * u); pt(1, ex, ey); pt(2, bx + .05 * u, by + .01 * u); polyN(ctx, 3, C.steel, C.outline, line * .7); pt(0, bx - .015 * u, by); pt(1, ex, ey); pt(2, bx + .005 * u, by); polyN(ctx, 3, C.chrome); }
    oval(ctx, x, y, P * w + line, P * hgt + line, 0, C.outline); oval(ctx, x, y, P * w, P * hgt, 0, C.plate); oval(ctx, x - P * .2, y - P * hgt * .4, P * w * .6, P * hgt * .35, -.2, C.plateHi);
    ctx.strokeStyle = C.trim; ctx.lineWidth = Math.max(1, line * 1.3); ctx.beginPath(); ctx.ellipse(x, y, P * w * .97, P * hgt * .95, 0, .1, Math.PI - .1); ctx.stroke(); return; }
  if (look === "cone") { // small faceted shoulders, two stacked plates
    const [w, hgt] = F.facet;
    for (let k = 0; k < 2; k++) { const r = P * (k ? .62 : 1), yy = y - k * P * .45; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + Math.PI / 6; pt(i, x + Math.cos(a) * r * w, yy + Math.sin(a) * r * hgt); } polyN(ctx, 6, k ? C.plateLight : C.plate, C.outline, line); }
    pt(0, x - P * .5 * w, y - P * .55); pt(1, x, y - P * .8); pt(2, x + P * .1, y - P * .55); polyN(ctx, 3, C.coneLight); return; }
  // round domes with a chrome rim and a polished highlight
  const [w, hgt] = F.dome; oval(ctx, x, y, P * w + line, P * hgt + line, 0, C.outline); oval(ctx, x, y, P * w, P * hgt, 0, C.plate);
  oval(ctx, x, y + P * hgt * .35, P * w * .95, P * hgt * .5, 0, C.plateDark); oval(ctx, x, y - P * hgt * .1, P * w * .9, P * hgt * .6, 0, C.plate);
  oval(ctx, x - P * .25, y - P * .3, P * .55, P * .35, -.4, C.plateHi); oval(ctx, x - P * .35, y - P * .45, P * .18, P * .1, -.4, C.chrome);
  ctx.strokeStyle = C.chrome; ctx.lineWidth = Math.max(1, line); ctx.beginPath(); ctx.ellipse(x, y + P * .25, P * w * .95, P * hgt * .5, 0, .2, Math.PI - .2); ctx.stroke();
}
function drawWeapon(ctx, e, kind, u, line, t, reduce) {
  const hx = SX[9], hy = SY[9], tx = SX[16], ty = SY[16], dx = tx - hx, dy = ty - hy, m = Math.hypot(dx, dy) || 1, ax = dx / m, ay = dy / m, px = -ay, py = ax, k = Number(e.bruK) || 0;
  if (kind === "sword") { const w = .06 * u; // a broad blade, a dark fuller, a cyan edge, a chrome guard; a smear behind it while it swings
    if (!reduce && (e.bruPose === "slash" || e.bruPose === "swat" || e.bruPose === "cleave") && k < .7) { pt(0, hx, hy); pt(1, tx, ty); pt(2, tx - px * .35 * u, ty - py * .35 * u); polyN(ctx, 3, "rgba(190,240,255,.22)"); }
    pt(0, hx + px * w * .8 + ax * .06 * u, hy + py * w * .8 + ay * .06 * u); pt(1, tx - ax * .12 * u + px * w, ty - ay * .12 * u + py * w); pt(2, tx, ty); pt(3, tx - ax * .12 * u - px * w, ty - ay * .12 * u - py * w); pt(4, hx - px * w * .8 + ax * .06 * u, hy - py * w * .8 + ay * .06 * u); polyN(ctx, 5, C.steel, C.outline, line);
    ctx.strokeStyle = C.steelDark; ctx.lineWidth = Math.max(1, w * .3); ctx.beginPath(); ctx.moveTo(hx + ax * .1 * u, hy + ay * .1 * u); ctx.lineTo(tx - ax * .18 * u, ty - ay * .18 * u); ctx.stroke();
    ctx.strokeStyle = C.edge; ctx.lineWidth = Math.max(1, line * .9); ctx.beginPath(); ctx.moveTo(hx + ax * .08 * u + px * w * .8, hy + ay * .08 * u + py * w * .8); ctx.lineTo(tx - ax * .1 * u + px * w * .8, ty - ay * .1 * u + py * w * .8); ctx.stroke();
    ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(2, .045 * u); ctx.beginPath(); ctx.moveTo(hx + px * .1 * u, hy + py * .1 * u); ctx.lineTo(hx - px * .1 * u, hy - py * .1 * u); ctx.stroke(); ctx.strokeStyle = C.chrome; ctx.lineWidth = Math.max(1, .028 * u); ctx.stroke(); return; }
  if (kind === "axe") { // a haft, a heavy crescent head with orange trim at the tip; a smear behind it while it swings
    ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(2, .05 * u); ctx.beginPath(); ctx.moveTo(hx - ax * .08 * u, hy - ay * .08 * u); ctx.lineTo(tx, ty); ctx.stroke(); ctx.strokeStyle = C.haft; ctx.lineWidth = Math.max(1, .032 * u); ctx.stroke();
    const c0x = tx - ax * .05 * u, c0y = ty - ay * .05 * u, r = .17 * u;
    if (!reduce && (e.bruPose === "hew" || e.bruPose === "spin" || e.bruPose === "swat" || e.bruPose === "quake") && k < .6) { pt(0, c0x, c0y); pt(1, c0x + px * r * 1.4 - ax * r * .9, c0y + py * r * 1.4 - ay * r * .9); pt(2, c0x - ax * r * 1.2, c0y - ay * r * 1.2); polyN(ctx, 3, "rgba(255,200,150,.2)"); }
    pt(0, c0x + px * .02 * u, c0y + py * .02 * u); pt(1, c0x + px * r + ax * r * .55, c0y + py * r + ay * r * .55); pt(2, c0x + px * r * 1.2, c0y + py * r * 1.2); pt(3, c0x + px * r - ax * r * .55, c0y + py * r - ay * r * .55); polyN(ctx, 4, C.steel, C.outline, line);
    pt(0, c0x + px * r * .5, c0y + py * r * .5); pt(1, c0x + px * r * .95 + ax * r * .35, c0y + py * r * .95 + ay * r * .35); pt(2, c0x + px * r * 1.05, c0y + py * r * 1.05); polyN(ctx, 3, "rgba(255,255,255,.35)");
    ctx.strokeStyle = C.trim; ctx.lineWidth = Math.max(1, line); ctx.beginPath(); ctx.moveTo(c0x + px * r + ax * r * .55, c0y + py * r + ay * r * .55); ctx.lineTo(c0x + px * r * 1.2, c0y + py * r * 1.2); ctx.lineTo(c0x + px * r - ax * r * .55, c0y + py * r - ay * r * .55); ctx.stroke();
    pt(0, c0x - px * .02 * u, c0y - py * .02 * u); pt(1, c0x - px * r * .55 + ax * r * .2, c0y - py * r * .55 + ay * r * .2); pt(2, c0x - px * r * .55 - ax * r * .2, c0y - py * r * .55 - ay * r * .2); polyN(ctx, 3, C.steelDark, C.outline, line); return; }
  // the claw: a piston rod out of the gauntlet (when it shoots out), a hub, three talons opening by `open`
  const open = Math.max(0, Math.min(1, bruPosture(e)[15])), base = .05 * u;
  if (m > .22 * u) { ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(2, .05 * u); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx - ax * base, ty - ay * base); ctx.stroke(); ctx.strokeStyle = C.chrome; ctx.lineWidth = Math.max(1, .028 * u); ctx.stroke(); ctx.strokeStyle = "rgba(255,255,255,.6)"; ctx.lineWidth = Math.max(1, .01 * u); ctx.stroke(); }
  disc(ctx, tx - ax * base, ty - ay * base, .055 * u, C.chromeDark, C.outline, line);
  for (let sgn = -1; sgn <= 1; sgn++) { const spread = (.25 + .55 * open) * sgn, ca = Math.cos(spread), sa = Math.sin(spread), dx2 = ax * ca - ay * sa, dy2 = ax * sa + ay * ca, L = .16 * u, bx2 = tx - ax * base, by2 = ty - ay * base;
    const mx = bx2 + dx2 * L * .6 + (-dy2) * sgn * .02 * u, my = by2 + dy2 * L * .6 + dx2 * sgn * .02 * u, ex = bx2 + dx2 * L - (-dy2) * sgn * .025 * u * (1 - open), ey = by2 + dy2 * L - dx2 * sgn * .025 * u * (1 - open);
    ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(2, .04 * u); ctx.beginPath(); ctx.moveTo(bx2, by2); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke(); ctx.strokeStyle = C.steel; ctx.lineWidth = Math.max(1, .022 * u); ctx.stroke(); }
  if (open > .5 && (e.bruPose === "lode" || e.bruPose === "lodeWind") && !reduce) { ctx.fillStyle = `${C.glow}${(.25 + .15 * Math.sin(t * 20)).toFixed(3)})`; ctx.beginPath(); ctx.arc(tx, ty, .14 * u, 0, TAU); ctx.fill(); }
}
function drawGun(ctx, e, gun, u, line, t, reduce) {
  const hx = SX[6], hy = SY[6], mx = SX[17], my = SY[17], dx = mx - hx, dy = my - hy, m = Math.hypot(dx, dy) || 1, ax = dx / m, ay = dy / m, px = -ay, py = ax;
  const w = (gun === "cannon" ? .07 : gun === "rifle" ? .04 : .035) * u, back = (gun === "rifle" ? .14 : .05) * u, fw = gun === "cannon" ? 1.2 : .8;
  pt(0, hx - ax * back + px * w, hy - ay * back + py * w); pt(1, mx + px * w * fw, my + py * w * fw); pt(2, mx - px * w * fw, my - py * w * fw); pt(3, hx - ax * back - px * w, hy - ay * back - py * w); polyN(ctx, 4, C.gun, C.outline, line);
  ctx.strokeStyle = C.gunLight; ctx.lineWidth = Math.max(1, w * .35); ctx.beginPath(); ctx.moveTo(hx + px * w * .45, hy + py * w * .45); ctx.lineTo(mx + px * w * .45 * fw, my + py * w * .45 * fw); ctx.stroke(); // its polished top
  if (gun === "rifle") { ctx.fillStyle = C.gunLight; ctx.fillRect(hx + ax * .1 * u - .03 * u, hy + ay * .1 * u - w * 1.6, .1 * u, Math.max(1, w * .6)); } // its sight
  if (gun === "cannon") disc(ctx, mx, my, w * 1.1, C.trim, C.outline, line * .7); else disc(ctx, mx, my, w * .6, C.gunLight);
  // the muzzle flash: a four-pointed star round a hot core, then a curl of smoke as it fades
  const k = Number(e.bruK) || 0; if (e.bruPose === "fire") { if (k < .35) { const R = w * (gun === "cannon" ? 3.4 : 2.6) * (1 - k * 1.5), fx = mx + ax * w * 1.5, fy = my + ay * w * 1.5;
      pt(0, fx + ax * R * 1.6, fy + ay * R * 1.6); pt(1, fx + px * R * .3, fy + py * R * .3); pt(2, fx + px * R, fy + py * R); pt(3, fx - ax * R * .2 + px * R * .2, fy - ay * R * .2 + py * R * .2); pt(4, fx - ax * R * .5, fy - ay * R * .5); pt(5, fx - ax * R * .2 - px * R * .2, fy - ay * R * .2 - py * R * .2); pt(6, fx - px * R, fy - py * R); pt(7, fx - px * R * .3, fy - py * R * .3);
      polyN(ctx, 8, C.muzzle); disc(ctx, fx, fy, R * .45, C.flash); }
    else if (!reduce) { ctx.fillStyle = `rgba(190,200,215,${(.3 * (1 - k)).toFixed(3)})`; ctx.beginPath(); ctx.arc(mx + ax * w * 2 + px * w * k, my + ay * w * 2 - w * 2 * k, w * (1.2 + k * 1.5), 0, TAU); ctx.fill(); } }
}
// ---------------------------------------------------------------- heads
const SPIN = new Float64Array(SPINDLE_POINTS.length / 3 * 2), SPINB = new Float64Array(SPINDLE_POINTS.length); // the spindle's corners on screen, and in the body frame
function drawHead(ctx, e, look, u, line, frontness, t, reduce) {
  const x = SX[3], y = SY[3], f = Math.max(-1, Math.min(1, frontness)), sideK = Math.sqrt(Math.max(0, 1 - f * f));
  limb(ctx, 2, 3, .06 * u, .055 * u, C.joint, C.outline, line); // the neck
  if (look === "screen") { torsoAxes(); plateBox(ctx, 3, F.screenBox, DARKP, line, DECO_SCREEN_HEAD); return; }

  if (look === "skull") { // a chrome faceplate under a blue armoured cranium: deep red-lit sockets, cheek plates, a jaw of teeth, orange trim and crest on top
    const w = .17 * u, hh = .18 * u, cy = y - .01 * u, dir = f >= 0 ? 1 : -1, face = f > -.25, cut = face ? .8 : -.62; // the cranium plate sits on the back of the head: from before only its rim shows over the chrome skull, from behind it covers nearly all
    oval(ctx, x, cy, w + line, hh + line, 0, C.outline); oval(ctx, x, cy, w, hh, 0, C.chrome); oval(ctx, x - w * .25, cy, w * .3, hh * .3, -.4, "#ffffff");
    ctx.beginPath(); ctx.ellipse(x, cy, w * 1.06, hh * 1.06, 0, Math.PI + cut, TAU - cut); ctx.closePath(); ctx.fillStyle = C.plate; ctx.fill(); ctx.strokeStyle = C.outline; ctx.lineWidth = line; ctx.stroke();
    if (!face) oval(ctx, x - w * .3, cy - hh * .7, w * .45, hh * .16, -.2, C.plateHi);
    const ey0 = cy - hh * 1.06 * Math.sin(cut); ctx.strokeStyle = C.trim; ctx.lineWidth = Math.max(1, line * 1.4); ctx.beginPath(); ctx.moveTo(x - w * 1.06 * Math.cos(cut), ey0); ctx.lineTo(x + w * 1.06 * Math.cos(cut), ey0); ctx.stroke(); // its orange trim
    ctx.lineWidth = Math.max(2, .035 * u); ctx.beginPath(); ctx.moveTo(x + dir * sideK * w * .25, cy - hh * 1.04); ctx.lineTo(x + dir * sideK * w * .12, face ? cy - hh * .5 : ey0 - hh * .05); ctx.stroke(); // the crest down the crown, seen from above
    if (face) { const s2 = Math.max(.35, f), sx = w * .46 * s2;
      for (const sg of [-1, 1]) { const ex = x + sg * sx, ey = cy + hh * .02; pt(0, ex - sg * w * .02, ey + hh * .45); pt(1, ex + sg * w * .38 * s2, ey + hh * .22); pt(2, ex + sg * w * .3 * s2, ey + hh * .62); polyN(ctx, 3, C.chromeDark, C.outline, line * .7); // the cheek plate
        oval(ctx, ex, ey, w * .3, w * .27, 0, C.outline); if (!reduce) disc(ctx, ex, ey, w * .36, "rgba(255,60,30,.3)"); disc(ctx, ex, ey, w * .15, C.eye); disc(ctx, ex - w * .04, ey - w * .04, w * .05, C.eyeHot); }
      pt(0, x, cy + hh * .2); pt(1, x - w * .09, cy + hh * .4); pt(2, x + w * .09, cy + hh * .4); polyN(ctx, 3, C.outline);
      const jw = w * .55 * s2; ctx.fillStyle = C.outline; ctx.fillRect(x - jw, cy + hh * .5, jw * 2, hh * .34); ctx.fillStyle = C.chrome; for (let i = 0; i < 6; i++) ctx.fillRect(x - jw * .92 + i * jw * .32, cy + hh * .54, Math.max(1, jw * .18), hh * .24);
      ctx.strokeStyle = C.trim; ctx.lineWidth = Math.max(1, line * 1.2); ctx.beginPath(); ctx.moveTo(x - jw * 1.05, cy + hh * .5); ctx.lineTo(x + jw * 1.05, cy + hh * .5); ctx.stroke(); }
    return; }
  // the spindle: project its corners (head frame = the torso's axes, at the head joint), draw the faces turned to the viewer, lit
  torsoAxes(); const P = SPINDLE_POINTS, A = TA, J = JB, n = BRU_BODY.spindle.facets, cnt = 2 + 2 * n;
  for (let i = 0; i < cnt; i++) { const a = P[i * 3], b = P[i * 3 + 1], c = P[i * 3 + 2], bf = J[9] + A[0] * a + A[3] * b + A[6] * c, br = J[10] + A[1] * a + A[4] * b + A[7] * c, bu = J[11] + A[2] * a + A[5] * b + A[8] * c;
    SPINB[i * 3] = bf; SPINB[i * 3 + 1] = br; SPINB[i * 3 + 2] = bu; toScreen(bf, br, bu); SPIN[i * 2] = PT.x; SPIN[i * 2 + 1] = PT.y; }
  for (let k = 0; k < n; k++) { const k2 = (k + 1) % n; spindleFace(ctx, 0, 2 + k2, 2 + k, -1, line, k); spindleFace(ctx, 1, 2 + n + k, 2 + n + k2, -1, line, k); spindleFace(ctx, 2 + k, 2 + k2, 2 + n + k2, 2 + n + k, line, -1, t, reduce); }
  const cx = SPIN[2], cy2 = SPIN[3]; if (!reduce) { ctx.fillStyle = `${C.glow}.4)`; ctx.beginPath(); ctx.arc(cx, cy2, .06 * u, 0, TAU); ctx.fill(); } disc(ctx, cx, cy2, .024 * u, C.tip, C.outline, line * .6); // the crown's glow
}
// One face of the spindle (a triangle, or a band quad when `d` >= 0) if it turns to the viewer: shaded by how it faces the light
// (up and to the screen's left); a band face carries its slit light.
function spindleFace(ctx, a, b, c, d, line, k, t = 0, reduce = true) {
  const B = SPINB, ux = B[b * 3] - B[a * 3], uy = B[b * 3 + 1] - B[a * 3 + 1], uz = B[b * 3 + 2] - B[a * 3 + 2], vx = B[c * 3] - B[a * 3], vy = B[c * 3 + 1] - B[a * 3 + 1], vz = B[c * 3 + 2] - B[a * 3 + 2];
  let nf = uy * vz - uz * vy, nr = uz * vx - ux * vz, nu = ux * vy - uy * vx; const m = Math.hypot(nf, nr, nu) || 1; nf /= m; nr /= m; nu /= m;
  const ox = B[a * 3] - JB[9], oy = B[a * 3 + 1] - JB[10], oz = B[a * 3 + 2] - JB[11]; if (nf * ox + nr * oy + nu * oz < 0) { nf = -nf; nr = -nr; nu = -nu; } // outward
  if ((HY * nf + HX * nr) * .55 + nu * .83 <= .01) return;
  const light = nu * .65 - (HX * nf - HY * nr) * .45;
  pt(0, SPIN[a * 2], SPIN[a * 2 + 1]); pt(1, SPIN[b * 2], SPIN[b * 2 + 1]); pt(2, SPIN[c * 2], SPIN[c * 2 + 1]); if (d >= 0) pt(3, SPIN[d * 2], SPIN[d * 2 + 1]);
  polyN(ctx, d >= 0 ? 4 : 3, d >= 0 ? C.chromeDark : light > .35 ? C.coneLight : light > -.05 ? (k % 2 ? C.cone : C.plateHi) : C.coneDark, C.outline, line * .8);
  if (d >= 0) { const sx = (PTS[0] + PTS[2] + PTS[4] + PTS[6]) / 4, sy = (PTS[1] + PTS[3] + PTS[5] + PTS[7]) / 4, pulse = reduce ? 1 : .6 + .4 * Math.sin(t * 2.4 + a); ctx.fillStyle = C.slit; ctx.globalAlpha *= pulse; ctx.fillRect(sx - 2, sy - 1.2, 4, 2.4); ctx.globalAlpha /= pulse; }
}
// The shock: crackling arcs from its hands over the one it holds, a glow round her (hashed from time; reduced motion: one steady arc).
function drawShock(ctx, e, u, t, reduce) {
  const n = reduce ? 1 : 5, cx = (SX[6] + SX[9]) / 2, cy = (SY[6] + SY[9]) / 2 - .05 * u;
  if (!reduce) { ctx.fillStyle = `rgba(124,240,255,${(.18 + .1 * Math.sin(t * 30)).toFixed(3)})`; ctx.beginPath(); ctx.arc(cx, cy, .34 * u, 0, TAU); ctx.fill(); }
  for (let i = 0; i < n; i++) { const from = i % 2 ? 6 : 9, x0 = SX[from], y0 = SY[from]; ctx.strokeStyle = i < 2 ? C.core : "#ffffff"; ctx.lineWidth = Math.max(1, (i < 2 ? .022 : .012) * u); ctx.beginPath(); ctx.moveTo(x0, y0);
    for (let k = 1; k <= 5; k++) { const j = Math.sin(t * 37 + i * 3.1 + k * 1.7) * .09 * u, tx = i >= 2 ? cx + Math.cos(i * 2.1 + t * 9) * .3 * u : cx; ctx.lineTo(x0 + (tx - x0) * k / 5 + j, y0 + (cy - y0) * k / 5 - Math.abs(j)); } ctx.stroke(); }
}
// Its death: sparks spit from its joints as it slumps (deterministic from the clock), then it fades.
function drawDeathSparks(ctx, e, u, k, t) {
  ctx.strokeStyle = "#ffe0a0"; ctx.lineWidth = Math.max(1, .015 * u);
  for (let i = 0; i < 6; i++) { const j = [1, 4, 7, 2, 10, 13][i], a = t * 5 + i * 1.9, r = (.1 + .2 * ((t * 3 + i * .37) % 1)) * u; ctx.beginPath(); ctx.moveTo(SX[j], SY[j]); ctx.lineTo(SX[j] + Math.cos(a) * r, SY[j] + Math.sin(a) * r - r * .5); ctx.stroke(); }
}
// ---------------------------------------------------------------- the sentry
export function drawTurret(ctx, e, s, now, ox = 0, oy = 0, pres = null) { const was = C; if (e?.bruEmpowered && C !== BRUISER_ART_EMPOWERED) { setPalette(true); try { drawTurret(ctx, e, s, now, ox, oy, pres); } finally { setPalette(was === BRUISER_ART_EMPOWERED); } return; }
  const reduce = !!(pres?.reduceMotion || pres?.safeMode), q = settle(e, now, reduce), alpha = e.dead ? Math.max(0, 1 - q[3] * 2) : 1; if (!(alpha > .01)) return;
  const h = bruHeading(e), k = Math.max(.4, Number(e.scale) || 1.3), u = k * s, x = (e.x + .5) * s + ox, y = (e.y + .72) * s + oy, line = Math.max(1, s * .02), t = reduce ? 0 : now / 1000;
  ctx.save(); ctx.globalAlpha *= alpha;
  oval(ctx, x, y, .32 * u, .12 * u, 0, "rgba(0,0,0,.28)");
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + .5; ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(2, .06 * u); ctx.beginPath(); ctx.moveTo(x, y - .22 * u); ctx.lineTo(x + Math.cos(a) * .3 * u, y + Math.sin(a) * .12 * u); ctx.stroke(); ctx.strokeStyle = C.chromeDark; ctx.lineWidth = Math.max(1, .035 * u); ctx.stroke(); disc(ctx, x + Math.cos(a) * .3 * u, y + Math.sin(a) * .12 * u, .03 * u, C.blued, C.outline, line * .6); }
  const hy = y - .36 * u; oval(ctx, x, hy + .05 * u, .14 * u, .07 * u, 0, C.plateDark); oval(ctx, x, hy, .2 * u + line, .14 * u + line, 0, C.outline); oval(ctx, x, hy, .2 * u, .14 * u, 0, C.turret);
  oval(ctx, x, hy + .05 * u, .19 * u, .06 * u, 0, C.turretDark); oval(ctx, x - .05 * u, hy - .05 * u, .1 * u, .05 * u, 0, C.plateHi); oval(ctx, x - .07 * u, hy - .07 * u, .035 * u, .02 * u, 0, "#ffffff");
  for (let sg = -1; sg <= 1; sg += 2) { const bx = x + (-h.y) * sg * .05 * u, by = hy + h.x * sg * .03 * u; ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(2, .06 * u); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + h.x * .32 * u, by + h.y * .22 * u); ctx.stroke(); ctx.strokeStyle = C.gunLight; ctx.lineWidth = Math.max(1, .035 * u); ctx.stroke(); }
  const left = Number(e.bruLife) || 0, blink = left < 4 && !reduce ? (Math.sin(t * 12) > 0 ? 1 : .3) : 1, aiming = e.bruPose === "aim"; disc(ctx, x + h.x * .1 * u, hy - .02 * u + h.y * .05 * u, (aiming ? .055 : .04) * u, C.turretEye); ctx.globalAlpha *= blink; disc(ctx, x, hy - .14 * u, .025 * u, C.seam); ctx.globalAlpha /= blink;
  if (e.bruPose === "fire" && (Number(e.bruK) || 0) < .4) { const fx = x + h.x * .38 * u, fy = hy + h.y * .26 * u; disc(ctx, fx, fy, .1 * u, C.muzzle); disc(ctx, fx, fy, .05 * u, C.flash); }
  ctx.restore();
}
// ---------------------------------------------------------------- the ground: marks, catch spots, rounds, grenades, bursts, the relay's trail
const DASH = [0, 0], NO_DASH = []; // (reused: no allocation a frame)
let GS = 1; const gx = (x) => (x + .5) * GS, gy = (y) => (y + .62) * GS;
export function drawBruiserGround(ctx, e, s, now, opts = {}) {
  setPalette(!!e?.bruEmpowered); try { drawGround(ctx, e, s, now, opts); } finally { setPalette(false); }
}
function drawGround(ctx, e, s, now, opts) {
  const F2 = e.bruFx; if (!F2 || (!isBruiser(e) && !isBruiserTurret(e))) return; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, lw = Math.max(1, s * .03); GS = s;
  if (e.bruEmp) drawEmpGround(ctx, e, s, t, quiet);
  for (const q of F2.hz) { if (!q.on) continue;
    if (q.kind === "catch") { DASH[0] = s * .12; DASH[1] = s * .08; ctx.strokeStyle = BRUISER_CATCH.edge; ctx.fillStyle = BRUISER_CATCH.fill; ctx.lineWidth = lw; ctx.setLineDash?.(DASH); ctx.beginPath(); ctx.arc(gx(q.x), gy(q.y), q.r * s, 0, TAU); ctx.fill(); ctx.stroke(); ctx.setLineDash?.(NO_DASH);
      ctx.beginPath(); ctx.moveTo(gx(q.x) - q.r * s * .4, gy(q.y)); ctx.lineTo(gx(q.x) + q.r * s * .4, gy(q.y)); ctx.moveTo(gx(q.x), gy(q.y) - q.r * s * .4); ctx.lineTo(gx(q.x), gy(q.y) + q.r * s * .4); ctx.stroke(); continue; } // a crosshair: a robot will stand here
    const warn = q.warn > 0, a = warn ? 1 - q.warn / (q.total || 1) : 1;
    ctx.fillStyle = warn && a > .7 ? D.fillStrong : D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = lw;
    if (q.kind === "ring") { ctx.beginPath(); ctx.arc(gx(q.x), gy(q.y), q.r * s, 0, TAU); ctx.fill(); ctx.stroke(); if (warn) { ctx.beginPath(); ctx.arc(gx(q.x), gy(q.y), q.r * s * a, 0, TAU); ctx.stroke(); } continue; }
    if (q.kind === "lane") { if (!warn && q.t > .05) continue; const px = -q.ay * q.w * s, py = q.ax * q.w * s, x0 = gx(q.x), y0 = gy(q.y), x1 = gx(q.x + q.ax * q.len), y1 = gy(q.y + q.ay * q.len); ctx.beginPath(); ctx.moveTo(x0 + px, y0 + py); ctx.lineTo(x1 + px, y1 + py); ctx.lineTo(x1 - px, y1 - py); ctx.lineTo(x0 - px, y0 - py); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (warn && a > .6) { ctx.strokeStyle = "rgba(255,230,245,.8)"; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); } continue; } // the last beat: the line of fire itself lights
    if (q.kind === "line") { const dx = q.x2 - q.x, dy = q.y2 - q.y, m = Math.hypot(dx, dy) || 1, px = -dy / m * q.w * s, py = dx / m * q.w * s; ctx.beginPath(); ctx.moveTo(gx(q.x) + px, gy(q.y) + py); ctx.lineTo(gx(q.x2) + px, gy(q.y2) + py); ctx.lineTo(gx(q.x2) - px, gy(q.y2) - py); ctx.lineTo(gx(q.x) - px, gy(q.y) - py); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!warn) for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? "#ffffff" : C.core; ctx.lineWidth = Math.max(pass ? 1 : 2, s * (pass ? .025 : .07)); ctx.beginPath(); ctx.moveTo(gx(q.x), gy(q.y) - .6 * s); for (let i = 1; i <= 7; i++) { const j = quiet ? 0 : Math.sin(t * 40 + i * 2.1 + pass) * .12 * s; ctx.lineTo(gx(q.x + dx * i / 7) - dy / m * j, gy(q.y + dy * i / 7) - .6 * s + dx / m * j); } ctx.stroke(); }
      continue; } }
  for (const q of F2.shots) { if (!q.on) continue; const m = Math.hypot(q.vx, q.vy) || 1, L = q.r > .2 ? .45 : .35, x = gx(q.x), y = gy(q.y) - .55 * s; ctx.lineCap = "round";
    ctx.strokeStyle = q.r > .2 ? "rgba(255,170,80,.45)" : "rgba(124,240,255,.4)"; ctx.lineWidth = Math.max(3, q.r * s * 1.8); ctx.beginPath(); ctx.moveTo(x - q.vx / m * L * s, y - q.vy / m * L * s); ctx.lineTo(x, y); ctx.stroke(); // the tracer's glow
    ctx.strokeStyle = q.r > .2 ? C.muzzle : C.core; ctx.lineWidth = Math.max(2, q.r * s * .8); ctx.beginPath(); ctx.moveTo(x - q.vx / m * L * .7 * s, y - q.vy / m * L * .7 * s); ctx.lineTo(x, y); ctx.stroke(); disc(ctx, x, y, q.r * s * .5, C.flash);
    oval(ctx, x, gy(q.y), q.r * s * .6, q.r * s * .25, 0, "rgba(0,0,0,.18)"); } // its shadow, so its height reads
  for (const q of F2.nades) { if (!q.on) continue; const fly = q.stage === "fly", u = fly ? Math.min(1, q.t / (q.flight || 1)) : 1, fuse = fly ? 0 : Math.min(1, q.t / (q.fuse || 1));
    // the landing ring, marked from the throw; once down it tightens on its fuse, ticking faster as it burns
    ctx.fillStyle = fuse > .6 ? D.fillStrong : D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(gx(q.x1), gy(q.y1), q.r * s, 0, TAU); ctx.fill(); ctx.stroke();
    if (!fly) { ctx.lineWidth = lw * 1.5; ctx.beginPath(); ctx.arc(gx(q.x1), gy(q.y1), q.r * s * (1 - fuse * .85), 0, TAU); ctx.stroke(); for (let i = 0; i < 8; i++) { const a2 = i * TAU / 8; ctx.beginPath(); ctx.moveTo(gx(q.x1) + Math.cos(a2) * q.r * s * .9, gy(q.y1) + Math.sin(a2) * q.r * s * .9); ctx.lineTo(gx(q.x1) + Math.cos(a2) * q.r * s, gy(q.y1) + Math.sin(a2) * q.r * s); ctx.stroke(); } }
    const px2 = q.x0 + (q.x1 - q.x0) * u, py2 = q.y0 + (q.y1 - q.y0) * u, z = fly ? Math.sin(Math.PI * u) * BRUISER.grenade.arc + .5 * (1 - u) : 0;
    oval(ctx, gx(px2), gy(py2), .12 * s, .05 * s, 0, "rgba(0,0,0,.3)");
    disc(ctx, gx(px2), gy(py2) - z * s - .06 * s, .09 * s, C.gun, C.outline, lw * .6); const blink = quiet || Math.sin(t * (fly ? 10 : 10 + 30 * fuse)) > 0; if (blink) disc(ctx, gx(px2), gy(py2) - z * s - .1 * s, .035 * s, C.eye); }
  for (const q of F2.bursts) { if (!q.on) continue; const u = q.t / (q.total || 1), r = q.r * s * (.4 + .6 * u), x = gx(q.x), y = gy(q.y); ctx.globalAlpha = Math.max(0, 1 - u);
    if (q.kind === 2) { // a blast: a white flash, a fireball, a shockwave running out, debris thrown up
      if (u < .25) disc(ctx, x, y - .2 * s, q.r * s * .7 * (1 - u * 2), "#fff4d0"); ctx.fillStyle = "rgba(255,150,60,.55)"; ctx.beginPath(); ctx.arc(x, y - .1 * s, r * .75, 0, TAU); ctx.fill();
      ctx.strokeStyle = C.flash; ctx.lineWidth = lw * 1.4; ctx.beginPath(); ctx.ellipse(x, y, q.r * s * (.5 + u), q.r * s * (.5 + u) * .55, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = "#3a3026"; for (let i = 0; i < 6; i++) { const a2 = i * 1.05 + q.x * 3, d = q.r * s * u * 1.1; ctx.fillRect(x + Math.cos(a2) * d, y + Math.sin(a2) * d * .55 - Math.sin(Math.PI * u) * .6 * s, Math.max(2, .05 * s), Math.max(2, .05 * s)); } }
    else if (q.kind === 1) { ctx.strokeStyle = C.core; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y - .4 * s, r * .6, 0, TAU); ctx.stroke(); for (let i = 0; i < 5; i++) { const a2 = i * 1.26 + q.y * 5; ctx.beginPath(); ctx.moveTo(x + Math.cos(a2) * r * .3, y - .4 * s + Math.sin(a2) * r * .3); ctx.lineTo(x + Math.cos(a2) * r * .9, y - .4 * s + Math.sin(a2) * r * .9); ctx.stroke(); } } // sparks
    else { ctx.strokeStyle = "rgba(230,240,255,.9)"; ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = "rgba(200,180,140,.7)"; for (let i = 0; i < 6; i++) { const a2 = i * 1.05 + q.x * 2; ctx.beginPath(); ctx.moveTo(x + Math.cos(a2) * r * .5, y + Math.sin(a2) * r * .3); ctx.lineTo(x + Math.cos(a2) * r * 1.1, y + Math.sin(a2) * r * .66 - .1 * s * (1 - u)); ctx.stroke(); } } // an impact: dust and grit
    ctx.globalAlpha = 1; }
  // the Swat Relay's trail: while she flies, a fading streak from where she was struck to where she is
  const b = isBruiser(e) ? boardOf(e) : null, r = b?.relay; if (r && r.holder === e && r.stage === "fly" && !quiet) { const p = r.from, u = Math.min(1, r.t / (BRUISER.relay.flight || 1)), x = p.x + (r.to.x - p.x) * u, y = p.y + (r.to.y - p.y) * u;
    ctx.strokeStyle = "rgba(255,240,210,.45)"; ctx.lineWidth = Math.max(2, s * .12); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(gx(p.x), gy(p.y) - .4 * s); ctx.quadraticCurveTo(gx((p.x + x) / 2), gy((p.y + y) / 2) - (.4 + r.lift * .8) * s, gx(x), gy(y) - (.4 + r.lift) * s); ctx.stroke(); }
}

// The empowered Bailiff's burning trail (a scorch with flames along it, dying in its last second) and its ball in flight.
function drawEmpGround(ctx, e, s, t, quiet) {
  const E = BRUISER_EMPOWERED, A = C; ctx.lineCap = "round";
  for (const q of e.bruEmp.trail || []) { if (!q.on) continue; const a = Math.min(1, q.left), x0 = gx(q.x0), y0 = gy(q.y0) + .1 * s, x1 = gx(q.x1), y1 = gy(q.y1) + .1 * s;
    ctx.strokeStyle = `rgba(30,6,4,${.55 * a})`; ctx.lineWidth = E.trail.width * 2.2 * s; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = `rgba(255,58,30,${.5 * a})`; ctx.lineWidth = E.trail.width * 1.2 * s; ctx.stroke();
    const n = 6; for (let i = 0; i <= n; i++) { const f = i / n, x = x0 + (x1 - x0) * f, y = y0 + (y1 - y0) * f, hgt = (.25 + .15 * (quiet ? .5 : Math.abs(Math.sin(t * 11 + i * 1.7 + q.x0)))) * s * a;
      ctx.fillStyle = A.flame; ctx.beginPath(); ctx.moveTo(x - .1 * s, y); ctx.quadraticCurveTo(x, y - hgt * 1.4, x + .1 * s, y); ctx.fill(); ctx.fillStyle = A.flameHot; ctx.beginPath(); ctx.moveTo(x - .04 * s, y); ctx.quadraticCurveTo(x, y - hgt * .7, x + .04 * s, y); ctx.fill(); } }
  const B = e.bruEmp.ball; if (B?.stage === "fly" && !e.dead) { const x = gx(B.x), y = gy(B.y) - .6 * s, r = E.ball.radius * s; ctx.fillStyle = A.glow + ".25)"; ctx.beginPath(); ctx.arc(x, y, r * 1.8, 0, TAU); ctx.fill(); disc(ctx, x, y, r, A.ball); disc(ctx, x - r * .2, y - r * .25, r * .45, A.ballHot);
    const m = Math.sqrt(B.vx * B.vx + B.vy * B.vy) || 1; ctx.strokeStyle = A.glow + ".45)"; ctx.lineWidth = r * 1.2; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - B.vx / m * r * 2.5, y - B.vy / m * r * 2.5); ctx.stroke(); oval(ctx, x, gy(B.y), r * .7, r * .3, 0, "rgba(0,0,0,.25)"); }
}
