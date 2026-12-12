// The Foundry Bailiffs in Standard View (Tim, 2026-12-12): seen from above and a little in front, as every creature here. Bulky robots
// in blue plate with chrome edges and glowing cyan seams, each drawn from the shared rig (bruiser-rig.ts bruiserJoints), so every
// limb, the head, the weapon and the gun stay on the body in every heading and pose. Three heads: Rasterjack's boxy screen (bands of
// colour on its face, a vented casing behind), Rictus's chrome skull-like faceplate (red eye lights, orange trim), Spindle's smooth
// seamed cone (no face: a sensor band, a ring of slit lights that slowly turns, a glowing tip). Weapons: a broad sword, a great axe, a
// hydraulic claw on a piston; guns: a long rifle, a hand cannon, a pistol. Their ground: every mark in DANGER pink while it warns
// (lanes, rings, the Arc Link's lines, the Lodestone's cone), the relay's catch spots (amber), rounds in flight, grenades in the air
// with their landing ring and fuse, bursts; and the sentry. Reads only the pose contract; nothing allocated per frame beyond canvas
// calls (scratch at module scope).
import { BRUISER, BRUISERS, isBruiser, isBruiserTurret } from "./bruisers.ts";
import { bruHeading } from "./bruiser-moves.ts";
import { bruiserJoints, bruPosture, BRU_BODY, BRU_JOINTS } from "./bruiser-rig.ts";

const TAU = Math.PI * 2;
export const BRUISER_ART = Object.freeze({
  plate: "#2650d8", plateLight: "#4f7cf2", plateDark: "#16287a", plateDeep: "#0d164a", chrome: "#dfe8f4", chromeDark: "#8a98b0", seam: "#7cf0ff", glow: "rgba(124,240,255,", outline: "#070b1e",
  joint: "#1a1f33", core: "#9ff4ff", steel: "#c9d3e0", steelDark: "#5b6578", edge: "#a8f6ff", haft: "#3a3f52", trim: "#ff7a2a", trimDark: "#a8420f", eye: "#ff3a2a", eyeHot: "#ffd0b8",
  screen: "#0f1830", bezel: "#8fe6ff", bars: Object.freeze(["#f2f2f2", "#f2e23a", "#3ae2f2", "#3af25a", "#f23ae2", "#f23a3a", "#3a4af2"]),
  cone: "#3a66e8", coneLight: "#8eb2ff", coneDark: "#1a2c80", band: "#0b1230", slit: "#7cf0ff", tip: "#c8fbff",
  gun: "#2a2f3e", gunLight: "#5a6378", muzzle: "#ffb35a", flash: "#fff2c0",
  turret: "#2a55e0", turretDark: "#16226e", turretEye: "#ff5a3c",
});
const C = BRUISER_ART;
export const BRUISER_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)" });
const D = BRUISER_DANGER;
export const BRUISER_CATCH = Object.freeze({ edge: "rgba(255,196,80,.85)", fill: "rgba(255,196,80,.14)" });
// Its parts' thickness (tiles at scale 1): thigh, shin, upper arm, forearm, the boot, the pauldron, the pelvis plate, the hand.
export const BRUISER_FORM = Object.freeze({ squash: .55, /* ground depth on the body foreshortened (the view's slant) */ thigh: .1, shin: .095, upper: .085, fore: .1, boot: .11, pauldron: .15, hand: .055, smooth: 10,
  // the solid plates, as boxes on the torso's own axes: [forward, up] offset from its joint, half sizes [forward, right, up]
  chestBox: Object.freeze([.01, .04, .21, .28, .2]), bellyBox: Object.freeze([0, -.16, .15, .18, .09]), pelvisBox: Object.freeze([0, -.02, .14, .18, .07]),
  screenBox: Object.freeze([.01, .03, .12, .2, .16]) });
const F = BRUISER_FORM;

// The pose eased for drawing (never game state): [0] last time, [1] drawn, [2] walking, [3] death, [4] last walk.
const EASE = new WeakMap();
function easeOf(e) { let q = EASE.get(e); if (!q) { q = new Float64Array(6); EASE.set(e, q); } return q; }
function settle(e, now, reduce) {
  const q = easeOf(e), dt = q[1] ? Math.max(0, Math.min(.1, (now - q[0]) / 1000)) : 1; q[0] = now;
  const k = (target, i, rate) => { q[i] = reduce || !q[1] ? target : q[i] + (target - q[i]) * Math.min(1, dt * rate); };
  const walk = Number(e.bruWalk) || 0, moving = Math.abs(walk - q[4]) > 1e-4 ? 1 : 0; q[4] = walk; k(moving, 2, 8); k(e.dead ? 1 : 0, 3, 2.2); q[1] = 1; return q;
}
// ---------------------------------------------------------------- the joints on screen
const SX = new Float64Array(BRU_JOINTS), SY = new Float64Array(BRU_JOINTS), DEPTH = new Float64Array(BRU_JOINTS);
// The joints of `e` projected (pixels, into SX / SY; DEPTH: toward the viewer, larger nearer). Returns the scale used (tiles per plan unit).
export function bruiserScreen(e, s, now, ox = 0, oy = 0, walk = 0, deathK = 0, reduce = false) {
  const h = bruHeading(e), k = Math.max(.6, Number(e.scale) || 1.15), J = bruiserJoints(e, reduce ? 0 : now / 1000, walk, deathK), bx = e.x + .5, by = e.y + .72;
  JB = J; HX = h.x; HY = h.y; KK = k; BX = bx; BY = by; S_ = s; OX = ox; OY = oy;
  for (let i = 0; i < BRU_JOINTS; i++) { const f = J[i * 3] * k, r = J[i * 3 + 1] * k, u = J[i * 3 + 2] * k;
    SX[i] = (bx + h.x * f - h.y * r) * s + ox; SY[i] = (by + (h.y * f + h.x * r) * F.squash - u) * s + oy; DEPTH[i] = h.y * f + h.x * r; }
  return k;
}
export const bruiserScreenJoints = () => ({ x: SX, y: SY, depth: DEPTH });

// ---------------------------------------------------------------- drawing helpers
function limb(ctx, a, b, w0, w1, fill, edge, line) {
  const x0 = SX[a], y0 = SY[a], x1 = SX[b], y1 = SY[b], dx = x1 - x0, dy = y1 - y0, m = Math.hypot(dx, dy) || 1, px = -dy / m, py = dx / m;
  for (let pass = 0; pass < 2; pass++) { const p = pass ? w0 : w0 + line, q = pass ? w1 : w1 + line; ctx.fillStyle = pass ? fill : edge; ctx.beginPath(); ctx.moveTo(x0 + px * p, y0 + py * p); ctx.lineTo(x1 + px * q, y1 + py * q); ctx.lineTo(x1 - px * q, y1 - py * q); ctx.lineTo(x0 - px * p, y0 - py * p); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(x0, y0, p, 0, TAU); ctx.arc(x1, y1, q, 0, TAU); ctx.fill(); }
}
function disc(ctx, x, y, r, fill, edge = null, lw = 1) { ctx.beginPath(); ctx.arc(x, y, Math.max(.5, r), 0, TAU); ctx.fillStyle = fill; ctx.fill(); if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = lw; ctx.stroke(); } }
function poly(ctx, pts, fill, edge = null, lw = 1) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = lw; ctx.stroke(); } }
const PTS = new Float64Array(16);
// Its parts drawn back to front: [depth, part id]; ids: 0 left leg, 1 right leg, 2 pelvis, 3 torso, 4 left arm + gun, 5 right arm + weapon, 6 head
const ORDER = new Float64Array(14);
// ---------------------------------------------------------------- a robot
export function drawBruiser(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (isBruiserTurret(e)) { drawTurret(ctx, e, s, now, ox, oy, pres); return; }
  if (!isBruiser(e)) return;
  const reduce = !!(pres?.reduceMotion || pres?.safeMode), q = settle(e, now, reduce), deathK = q[3], t = reduce ? 0 : now / 1000;
  const k = bruiserScreen(e, s, now, ox, oy, reduce ? 0 : q[2], deathK, reduce), u = k * s, line = Math.max(1, s * .025), R = BRUISERS[e.kind];
  const alpha = e.dead ? Math.max(0, 1 - Math.max(0, deathK - .65) / .35) : (e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1); if (!(alpha > .01)) return;
  ctx.save(); ctx.globalAlpha *= alpha;
  // its shadow
  ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse((e.x + .5) * s + ox, (e.y + .72) * s + oy, .42 * u, .16 * u, 0, 0, TAU); ctx.fill();
  const frontness = frontOf(e); // the torso's facing (after its twist): which side shows, and how square on
  // order: legs, pelvis, torso, arms, head by the depth of their middle joints
  let n = 0; const put = (d, id) => { ORDER[n * 2] = d; ORDER[n * 2 + 1] = id; n++; };
  put((DEPTH[10] + DEPTH[11] + DEPTH[12]) / 3, 0); put((DEPTH[13] + DEPTH[14] + DEPTH[15]) / 3, 1); put(DEPTH[0] - .001, 2); put(DEPTH[1], 3);
  put((DEPTH[4] + DEPTH[5] + DEPTH[6]) / 3 + .02, 4); put((DEPTH[7] + DEPTH[8] + DEPTH[9]) / 3 + .02, 5); put(DEPTH[3] + .005, 6);
  for (let i = 1; i < n; i++) { const d = ORDER[i * 2], id = ORDER[i * 2 + 1]; let j = i - 1; while (j >= 0 && ORDER[j * 2] > d) { ORDER[(j + 1) * 2] = ORDER[j * 2]; ORDER[(j + 1) * 2 + 1] = ORDER[j * 2 + 1]; j--; } ORDER[(j + 1) * 2] = d; ORDER[(j + 1) * 2 + 1] = id; }
  for (let i = 0; i < n; i++) { const id = ORDER[i * 2 + 1];
    if (id === 0 || id === 1) drawLeg(ctx, id === 0 ? 10 : 13, u, line, e.kind);
    else if (id === 2) drawPelvis(ctx, u, line);
    else if (id === 3) drawTorso(ctx, e, u, line, frontness, t, reduce);
    else if (id === 4) { drawArm(ctx, 4, u, line); drawGun(ctx, e, R.gun, u, line); }
    else if (id === 5) { drawArm(ctx, 7, u, line); drawWeapon(ctx, e, R.weapon, u, line, t, reduce); }
    else drawHead(ctx, e, R.look, u, line, frontness, t, reduce); }
  if (e.bruPose === "shock" && !e.dead) drawShock(ctx, e, u, t, reduce);
  ctx.restore();
}
// How square its chest faces the viewer (1 toward, -1 away), after its twist.
function frontOf(e) { const h = bruHeading(e), tw = bruPosture(e)[1] * Math.PI / 180; return h.x * Math.sin(tw) + h.y * Math.cos(tw); }
function drawLeg(ctx, hip, u, line, kind) {
  limb(ctx, hip, hip + 1, F.thigh * u, F.thigh * .92 * u, C.plate, C.outline, line); limb(ctx, hip + 1, hip + 2, F.shin * u, F.shin * 1.15 * u, C.plateLight, C.outline, line);
  disc(ctx, SX[hip + 1], SY[hip + 1], F.thigh * .85 * u, C.chrome, C.outline, line); disc(ctx, SX[hip + 1], SY[hip + 1], F.thigh * .35 * u, C.seam);
  // the boot: a heavy block at the ankle, its toe toward the heading
  const x = SX[hip + 2], y = SY[hip + 2]; ctx.fillStyle = C.outline; ctx.beginPath(); ctx.ellipse(x, y + F.boot * .2 * u, F.boot * 1.25 * u + line, F.boot * .7 * u + line, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = C.plateDark; ctx.beginPath(); ctx.ellipse(x, y + F.boot * .2 * u, F.boot * 1.25 * u, F.boot * .7 * u, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = C.chromeDark; ctx.fillRect(x - F.boot * .9 * u, y - F.boot * .05 * u, F.boot * 1.8 * u, Math.max(1, F.boot * .18 * u));
}
// ---------------------------------------------------------------- solid plates: boxes on the torso's axes, lit by the faces they turn up
let JB = null, HX = 1, HY = 0, KK = 1, BX = 0, BY = 0, S_ = 1, OX = 0, OY = 0; // this drawing's body-frame joints, heading, scale, origin
const TA = new Float64Array(9); // the torso's axes in the body frame: f, r, u
function torsoAxes() { const J = JB; let ux = J[6] - J[0], uy = J[7] - J[1], uz = J[8] - J[2]; let m = Math.hypot(ux, uy, uz) || 1; ux /= m; uy /= m; uz /= m;
  let rx = J[21] - J[12], ry = J[22] - J[13], rz = J[23] - J[14]; const d = rx * ux + ry * uy + rz * uz; rx -= d * ux; ry -= d * uy; rz -= d * uz; m = Math.hypot(rx, ry, rz) || 1; rx /= m; ry /= m; rz /= m;
  TA[0] = ry * uz - rz * uy; TA[1] = rz * ux - rx * uz; TA[2] = rx * uy - ry * ux; TA[3] = rx; TA[4] = ry; TA[5] = rz; TA[6] = ux; TA[7] = uy; TA[8] = uz; return TA; }
const BOXP = new Float64Array(16), BOXD = new Float64Array(8), FACEQ = new Float64Array(8);
// The corners of a box (centre `c` body frame + a [fwd, up] offset on the torso axes; half sizes hf, hr, hu) on screen into BOXP / BOXD.
function boxCorners(ci, off, hf, hr, hu) { const J = JB, A = TA, cx = J[ci * 3] + A[0] * off[0] + A[6] * off[1], cy = J[ci * 3 + 1] + A[1] * off[0] + A[7] * off[1], cz = J[ci * 3 + 2] + A[2] * off[0] + A[8] * off[1];
  for (let n = 0; n < 8; n++) { const sf = n & 1 ? 1 : -1, sr = n & 2 ? 1 : -1, su = n & 4 ? 1 : -1, f = (cx + A[0] * hf * sf + A[3] * hr * sr + A[6] * hu * su) * KK, r = (cy + A[1] * hf * sf + A[4] * hr * sr + A[7] * hu * su) * KK, u = (cz + A[2] * hf * sf + A[5] * hr * sr + A[8] * hu * su) * KK;
    BOXP[n * 2] = (BX + HX * f - HY * r) * S_ + OX; BOXP[n * 2 + 1] = (BY + (HY * f + HX * r) * F.squash - u) * S_ + OY; } }
// The faces: [corners, axis (0 f, 1 r, 2 u), sign]; a face shows when it turns toward the viewer (south and above: world (0, .55, .83)).
const FACES = Object.freeze([[[1, 3, 7, 5], 0, 1], [[0, 4, 6, 2], 0, -1], [[2, 6, 7, 3], 1, 1], [[0, 1, 5, 4], 1, -1], [[4, 5, 7, 6], 2, 1], [[0, 2, 3, 1], 2, -1]]);
function faceView(axis, sign) { const A = TA, nf = A[axis * 3] * sign, nr = A[axis * 3 + 1] * sign, nu = A[axis * 3 + 2] * sign; return (HY * nf + HX * nr) * .55 + nu * .83; }
// Draw a box; `deco(axis, sign, quad)` decorates a face that shows (its four corners on screen in FACEQ).
function plateBox(ctx, ci, spec, col, line, deco = null) {
  boxCorners(ci, spec, spec[2], spec[3], spec[4]);
  for (const [c, axis, sign] of FACES) { const v = faceView(axis, sign); if (v <= .02) continue;
    for (let i = 0; i < 4; i++) { FACEQ[i * 2] = BOXP[c[i] * 2]; FACEQ[i * 2 + 1] = BOXP[c[i] * 2 + 1]; }
    poly(ctx, FACEQ, axis === 2 ? col.top : v > .45 ? col.lit : col.side, C.outline, line); if (deco) deco(axis, sign, FACEQ, v); }
}
// A point on a face's quad (u, v in 0 .. 1 across its corners 0-1 and 0-3).
const QP = { x: 0, y: 0 };
function quadAt(q, u, v) { const ax = q[0] + (q[2] - q[0]) * u, ay = q[1] + (q[3] - q[1]) * u, bx = q[6] + (q[4] - q[6]) * u, by = q[7] + (q[5] - q[7]) * u; QP.x = ax + (bx - ax) * v; QP.y = ay + (by - ay) * v; return QP; }
function quadFill(ctx, q, u0, v0, u1, v1, fill) { ctx.beginPath(); let p = quadAt(q, u0, v0); ctx.moveTo(p.x, p.y); p = quadAt(q, u1, v0); ctx.lineTo(p.x, p.y); p = quadAt(q, u1, v1); ctx.lineTo(p.x, p.y); p = quadAt(q, u0, v1); ctx.lineTo(p.x, p.y); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); }
const PLATE = Object.freeze({ top: C.plateLight, lit: C.plate, side: C.plateDark }), DARKP = Object.freeze({ top: C.plate, lit: C.plateDark, side: C.plateDeep }), CHROMEP = Object.freeze({ top: C.chrome, lit: C.steel, side: C.chromeDark });
function drawPelvis(ctx, u, line) { torsoAxes(); plateBox(ctx, 0, F.pelvisBox, DARKP, line); }
function drawTorso(ctx, e, u, line, frontness, t, reduce) {
  torsoAxes(); const skull = e.kind === "bruiserSkull";
  plateBox(ctx, 0, F.bellyBox, DARKP, line, (axis, sign, q) => { if (axis === 0 && sign > 0) { for (let i = 0; i < 3; i++) quadFill(ctx, q, .2, .18 + i * .25, .8, .3 + i * .25, C.joint); } });
  plateBox(ctx, 1, F.chestBox, PLATE, line * 1.3, (axis, sign, q, v) => {
    if (axis === 0 && sign > 0) { // the chest: a lighter breastplate, a V of glowing seams, the core light
      quadFill(ctx, q, .12, .3, .88, .95, C.plateLight); quadFill(ctx, q, .3, .55, .7, .62, skull ? C.trim : C.chromeDark);
      const c = quadAt(q, .5, .42), pulse = reduce ? .85 : .7 + .3 * Math.sin(t * 3.1 + (e.id ? e.id.length : 0)), r = .075 * u;
      ctx.fillStyle = `${C.glow}${(.4 * pulse).toFixed(3)})`; ctx.beginPath(); ctx.arc(c.x, c.y, r * 1.8, 0, TAU); ctx.fill(); disc(ctx, c.x, c.y, r * .7, C.core, C.outline, line * .7);
      ctx.strokeStyle = C.seam; ctx.lineWidth = Math.max(1, line * .9); ctx.beginPath(); let a = quadAt(q, .15, .9); ctx.moveTo(a.x, a.y); a = quadAt(q, .5, .3); ctx.lineTo(a.x, a.y); a = quadAt(q, .85, .9); ctx.lineTo(a.x, a.y); ctx.stroke(); }
    else if (axis === 0) { for (let i = 0; i < 3; i++) quadFill(ctx, q, .25, .35 + i * .18, .75, .43 + i * .18, C.plateDeep); quadFill(ctx, q, .42, .2, .58, .85, C.chromeDark); } // the back: vents and a spine plate
    else if (axis === 2) { quadFill(ctx, q, .1, .15, .9, .35, C.chrome); } // a chrome collar on top
    else { quadFill(ctx, q, .2, .3, .8, .45, skull ? C.trim : C.seam); } });
}
function drawArm(ctx, sh, u, line) {
  limb(ctx, sh, sh + 1, F.upper * u, F.upper * u, C.plate, C.outline, line); limb(ctx, sh + 1, sh + 2, F.fore * u, F.fore * 1.12 * u, C.plateLight, C.outline, line); // the gauntlet bulks toward the hand
  disc(ctx, SX[sh + 1], SY[sh + 1], F.upper * .8 * u, C.joint, C.outline, line * .6);
  disc(ctx, SX[sh + 2], SY[sh + 2], F.hand * 1.2 * u, C.chromeDark, C.outline, line);
  // the pauldron: a big rounded plate over the shoulder, a chrome rim
  const x = SX[sh], y = SY[sh] - .02 * u; ctx.fillStyle = C.outline; ctx.beginPath(); ctx.ellipse(x, y, F.pauldron * 1.15 * u + line, F.pauldron * .95 * u + line, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = C.plate; ctx.beginPath(); ctx.ellipse(x, y, F.pauldron * 1.15 * u, F.pauldron * .95 * u, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = C.plateLight; ctx.beginPath(); ctx.ellipse(x - F.pauldron * .25 * u, y - F.pauldron * .3 * u, F.pauldron * .55 * u, F.pauldron * .35 * u, -.4, 0, TAU); ctx.fill();
  ctx.fillStyle = C.chrome; ctx.beginPath(); ctx.ellipse(x - F.pauldron * .35 * u, y - F.pauldron * .45 * u, F.pauldron * .18 * u, F.pauldron * .1 * u, -.4, 0, TAU); ctx.fill();
}
function drawWeapon(ctx, e, kind, u, line, t, reduce) {
  const hx = SX[9], hy = SY[9], tx = SX[16], ty = SY[16], dx = tx - hx, dy = ty - hy, m = Math.hypot(dx, dy) || 1, ax = dx / m, ay = dy / m, px = -ay, py = ax;
  if (kind === "sword") { const w = .06 * u; // a broad blade, a cyan edge, a chrome guard
    poly(ctx, Float64Array.of(hx + px * w * .8 + ax * .06 * u, hy + py * w * .8 + ay * .06 * u, tx - ax * .12 * u + px * w, ty - ay * .12 * u + py * w, tx, ty, tx - ax * .12 * u - px * w, ty - ay * .12 * u - py * w, hx - px * w * .8 + ax * .06 * u, hy - py * w * .8 + ay * .06 * u), C.steel, C.outline, line);
    ctx.strokeStyle = C.edge; ctx.lineWidth = Math.max(1, line * .9); ctx.beginPath(); ctx.moveTo(hx + ax * .08 * u, hy + ay * .08 * u); ctx.lineTo(tx - ax * .05 * u, ty - ay * .05 * u); ctx.stroke();
    limb(ctx, 9, 9, .02 * u, .02 * u, C.chrome, C.outline, line); ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(2, .045 * u); ctx.beginPath(); ctx.moveTo(hx + px * .1 * u, hy + py * .1 * u); ctx.lineTo(hx - px * .1 * u, hy - py * .1 * u); ctx.stroke();
    ctx.strokeStyle = C.chrome; ctx.lineWidth = Math.max(1, .028 * u); ctx.stroke(); return; }
  if (kind === "axe") { // a haft, a heavy crescent head with orange trim at the tip
    ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(2, .05 * u); ctx.beginPath(); ctx.moveTo(hx - ax * .08 * u, hy - ay * .08 * u); ctx.lineTo(tx, ty); ctx.stroke(); ctx.strokeStyle = C.haft; ctx.lineWidth = Math.max(1, .032 * u); ctx.stroke();
    const c0x = tx - ax * .05 * u, c0y = ty - ay * .05 * u, r = .17 * u;
    poly(ctx, Float64Array.of(c0x + px * .02 * u, c0y + py * .02 * u, c0x + px * r + ax * r * .55, c0y + py * r + ay * r * .55, c0x + px * r * 1.2, c0y + py * r * 1.2, c0x + px * r - ax * r * .55, c0y + py * r - ay * r * .55), C.steel, C.outline, line);
    ctx.strokeStyle = C.trim; ctx.lineWidth = Math.max(1, line); ctx.beginPath(); ctx.moveTo(c0x + px * r + ax * r * .55, c0y + py * r + ay * r * .55); ctx.lineTo(c0x + px * r * 1.2, c0y + py * r * 1.2); ctx.lineTo(c0x + px * r - ax * r * .55, c0y + py * r - ay * r * .55); ctx.stroke();
    poly(ctx, Float64Array.of(c0x - px * .02 * u, c0y - py * .02 * u, c0x - px * r * .55 + ax * r * .2, c0y - py * r * .55 + ay * r * .2, c0x - px * r * .55 - ax * r * .2, c0y - py * r * .55 - ay * r * .2), C.steelDark, C.outline, line); return; }
  // the claw: a piston rod out of the gauntlet (when it shoots out), a hub, three talons opening by `open`
  const P = bruPosture(e), open = Math.max(0, Math.min(1, P[15])), base = .05 * u;
  if (m > .22 * u) { ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(2, .05 * u); ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx - ax * base, ty - ay * base); ctx.stroke(); ctx.strokeStyle = C.chrome; ctx.lineWidth = Math.max(1, .028 * u); ctx.stroke(); }
  disc(ctx, tx - ax * base, ty - ay * base, .055 * u, C.chromeDark, C.outline, line);
  for (const sgn of [-1, 0, 1]) { const spread = (.25 + .55 * open) * sgn, ca = Math.cos(spread), sa = Math.sin(spread), dx2 = ax * ca - ay * sa, dy2 = ax * sa + ay * ca, L = .16 * u, bx2 = tx - ax * base, by2 = ty - ay * base;
    const mx = bx2 + dx2 * L * .6 + (-dy2) * sgn * .02 * u, my = by2 + dy2 * L * .6 + dx2 * sgn * .02 * u, ex = bx2 + dx2 * L - (-dy2) * sgn * .025 * u * (1 - open), ey = by2 + dy2 * L - dx2 * sgn * .025 * u * (1 - open);
    ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(2, .04 * u); ctx.beginPath(); ctx.moveTo(bx2, by2); ctx.quadraticCurveTo(mx, my, ex, ey); ctx.stroke(); ctx.strokeStyle = C.steel; ctx.lineWidth = Math.max(1, .022 * u); ctx.stroke(); }
  if (open > .5 && e.bruPose === "lode" && !reduce) { ctx.fillStyle = `${C.glow}${(.25 + .15 * Math.sin(t * 20)).toFixed(3)})`; ctx.beginPath(); ctx.arc(tx, ty, .12 * u, 0, TAU); ctx.fill(); }
}
function drawGun(ctx, e, gun, u, line) {
  const hx = SX[6], hy = SY[6], mx = SX[17], my = SY[17], dx = mx - hx, dy = my - hy, m = Math.hypot(dx, dy) || 1, ax = dx / m, ay = dy / m, px = -ay, py = ax;
  const w = (gun === "cannon" ? .07 : gun === "rifle" ? .04 : .035) * u, back = (gun === "rifle" ? .14 : .05) * u;
  poly(ctx, Float64Array.of(hx - ax * back + px * w, hy - ay * back + py * w, mx + px * w * (gun === "cannon" ? 1.2 : .8), my + py * w * (gun === "cannon" ? 1.2 : .8), mx - px * w * (gun === "cannon" ? 1.2 : .8), my - py * w * (gun === "cannon" ? 1.2 : .8), hx - ax * back - px * w, hy - ay * back - py * w), C.gun, C.outline, line);
  if (gun === "rifle") { ctx.fillStyle = C.gunLight; ctx.fillRect(hx + ax * .1 * u - .03 * u, hy + ay * .1 * u - w * 1.6, .1 * u, Math.max(1, w * .6)); } // its sight
  if (gun === "cannon") disc(ctx, mx, my, w * 1.1, C.trim, C.outline, line * .7);
  else disc(ctx, mx, my, w * .6, C.gunLight);
  if (e.bruPose === "fire" && (Number(e.bruK) || 0) < .35) { ctx.fillStyle = C.flash; ctx.beginPath(); ctx.arc(mx + ax * w * 1.5, my + ay * w * 1.5, w * 2.2, 0, TAU); ctx.fill(); ctx.fillStyle = C.muzzle; ctx.beginPath(); ctx.arc(mx + ax * w * 1.5, my + ay * w * 1.5, w * 1.2, 0, TAU); ctx.fill(); }
}
function drawHead(ctx, e, look, u, line, frontness, t, reduce) {
  const x = SX[3], y = SY[3], tx = SX[18], ty = SY[18], f = Math.max(-1, Math.min(1, frontness)), sideK = Math.sqrt(Math.max(0, 1 - f * f));
  // the neck: a short collar between the shoulders and the head
  limb(ctx, 2, 3, .06 * u, .055 * u, C.joint, C.outline, line);
  if (look === "screen") { // a boxy screen set in a bezel; its face shows bands of colour, its back a vented casing
    torsoAxes(); const bars = C.bars, n = bars.length, roll = reduce ? 0 : Math.floor(t * 2) % 7 === 0 ? 1 : 0; // now and then the picture rolls a band
    plateBox(ctx, 3, F.screenBox, DARKP, line, (axis, sign, q) => {
      if (axis === 0 && sign > 0) { quadFill(ctx, q, .08, .1, .92, .82, C.bezel); quadFill(ctx, q, .14, .16, .86, .76, C.screen);
        for (let i = 0; i < n; i++) quadFill(ctx, q, .14 + .72 * i / n, .2, .14 + .72 * (i + 1) / n, .6, bars[(i + roll) % n]);
        quadFill(ctx, q, .14, .6, .86, .74, "#141420"); quadFill(ctx, q, .14, .16, .86, .76, `${C.glow}.16)`); const lp = quadAt(q, .85, .9); disc(ctx, lp.x, lp.y, .018 * u, C.eye); }
      else if (axis === 0) { for (let i = 0; i < 4; i++) quadFill(ctx, q, .2, .25 + i * .15, .8, .31 + i * .15, C.chromeDark); }
      else if (axis === 2) quadFill(ctx, q, .1, .1, .9, .9, C.plate);
      else { quadFill(ctx, q, .3, .3, .7, .7, C.plate); } });
    return; }
  if (look === "skull") { // a chrome skull-like faceplate: a domed brow, deep sockets with red lights, a row of teeth, orange cheek trim
    const w = .17 * u, hh = .18 * u; ctx.fillStyle = C.outline; ctx.beginPath(); ctx.ellipse(x, y - .01 * u, w + line, hh + line, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = C.chrome; ctx.beginPath(); ctx.ellipse(x, y - .01 * u, w, hh, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = C.chromeDark; ctx.beginPath(); ctx.ellipse(x + w * .3 * (f >= 0 ? 1 : -1) * sideK, y + hh * .2, w * .7, hh * .6, 0, 0, Math.PI); ctx.fill();
    ctx.strokeStyle = C.trim; ctx.lineWidth = Math.max(1, line * 1.2); ctx.beginPath(); ctx.ellipse(x, y - .01 * u, w * .98, hh * .98, 0, Math.PI * .1, Math.PI * .9); ctx.stroke(); // the orange jaw trim
    if (f > -.2) { const sx = w * .45 * Math.max(.35, f), off = 0;
      for (const sg of [-1, 1]) { const ex = x + sg * sx + off, ey = y - hh * .12; disc(ctx, ex, ey, w * .26, C.outline); disc(ctx, ex, ey, w * .14, C.eye); if (!reduce) { ctx.fillStyle = "rgba(255,70,40,.25)"; ctx.beginPath(); ctx.arc(ex, ey, w * .3, 0, TAU); ctx.fill(); } disc(ctx, ex, ey, w * .05, C.eyeHot); }
      poly(ctx, Float64Array.of(x, y + hh * .1, x - w * .08, y + hh * .28, x + w * .08, y + hh * .28), C.outline);
      ctx.fillStyle = C.outline; ctx.fillRect(x - w * .5 * Math.max(.4, f), y + hh * .42, w * Math.max(.4, f), hh * .32); ctx.fillStyle = C.chrome; for (let i = 0; i < 5; i++) ctx.fillRect(x - w * .45 * Math.max(.4, f) + i * w * .19 * Math.max(.4, f), y + hh * .45, Math.max(1, w * .12 * Math.max(.4, f)), hh * .24); }
    else { ctx.strokeStyle = C.trim; ctx.lineWidth = Math.max(1, line * 1.5); ctx.beginPath(); ctx.moveTo(x, y - hh); ctx.lineTo(x, y + hh * .7); ctx.stroke(); }
    return; }
  // the cone: base wide on the neck, tapering to a glowing tip; a dark sensor band round its base with slit lights that turn; seams
  const bw = .15 * u, bx = x, byy = y + .06 * u;
  poly(ctx, Float64Array.of(bx - bw - line, byy + line, bx + bw + line, byy + line, tx, ty - line * 1.5), C.outline);
  poly(ctx, Float64Array.of(bx - bw, byy, bx + bw, byy, tx, ty), C.cone);
  poly(ctx, Float64Array.of(bx - bw * .2, byy, bx + bw * .45, byy, tx, ty), C.coneLight); // the lit face of the cone
  ctx.strokeStyle = C.coneDark; ctx.lineWidth = Math.max(1, line * .8); for (const sg of [-.55, .1]) { ctx.beginPath(); ctx.moveTo(bx + bw * sg, byy); ctx.lineTo(tx, ty); ctx.stroke(); } // seams
  const bandY = byy - .015 * u, bandW = bw * .97; ctx.fillStyle = C.chromeDark; ctx.fillRect(bx - bandW, bandY - .02 * u, bandW * 2, .032 * u); // a thin band low on the cone: no face
  const turn = reduce ? 0 : t * .9; for (let i = 0; i < 8; i++) { const a = turn + i * TAU / 8, c = Math.cos(a), sn = Math.sin(a); if (sn < -.1) continue; ctx.fillStyle = C.slit; ctx.globalAlpha *= .55 + .45 * sn; ctx.fillRect(bx + c * bandW * .9 - .007 * u, bandY - .012 * u, .014 * u, .018 * u); ctx.globalAlpha /= .55 + .45 * sn; }
  if (!reduce) { ctx.fillStyle = `${C.glow}.35)`; ctx.beginPath(); ctx.arc(tx, ty, .06 * u, 0, TAU); ctx.fill(); }
  disc(ctx, tx, ty, .025 * u, C.tip, C.outline, line * .6);
}
// The shock: crackling arcs from its hands over the one it holds (hashed from time; reduced motion: one steady arc).
function drawShock(ctx, e, u, t, reduce) {
  ctx.strokeStyle = C.core; ctx.lineWidth = Math.max(1, .02 * u); const n = reduce ? 1 : 3, cx = (SX[6] + SX[9]) / 2, cy = (SY[6] + SY[9]) / 2 - .12 * u;
  for (let i = 0; i < n; i++) { ctx.beginPath(); ctx.moveTo(SX[i % 2 ? 6 : 9], SY[i % 2 ? 6 : 9]); for (let k = 1; k <= 4; k++) { const j = Math.sin(t * 37 + i * 3 + k * 1.7) * .08 * u; ctx.lineTo(SX[i % 2 ? 6 : 9] + (cx - SX[i % 2 ? 6 : 9]) * k / 4 + j, SY[i % 2 ? 6 : 9] + (cy - SY[i % 2 ? 6 : 9]) * k / 4 - Math.abs(j)); } ctx.stroke(); }
}
// ---------------------------------------------------------------- the sentry
export function drawTurret(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  const reduce = !!(pres?.reduceMotion || pres?.safeMode), q = settle(e, now, reduce), alpha = e.dead ? Math.max(0, 1 - q[3] * 2) : 1; if (!(alpha > .01)) return;
  const h = bruHeading(e), k = Math.max(.4, Number(e.scale) || .6), u = k * s, x = (e.x + .5) * s + ox, y = (e.y + .72) * s + oy, line = Math.max(1, s * .02), t = reduce ? 0 : now / 1000;
  ctx.save(); ctx.globalAlpha *= alpha;
  ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(x, y, .32 * u, .12 * u, 0, 0, TAU); ctx.fill();
  for (let i = 0; i < 3; i++) { const a = i * TAU / 3 + .5; ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(2, .06 * u); ctx.beginPath(); ctx.moveTo(x, y - .22 * u); ctx.lineTo(x + Math.cos(a) * .3 * u, y + Math.sin(a) * .12 * u); ctx.stroke(); ctx.strokeStyle = C.chromeDark; ctx.lineWidth = Math.max(1, .035 * u); ctx.stroke(); }
  const hy = y - .36 * u; ctx.fillStyle = C.outline; ctx.beginPath(); ctx.ellipse(x, hy, .2 * u + line, .14 * u + line, 0, 0, TAU); ctx.fill(); ctx.fillStyle = C.turret; ctx.beginPath(); ctx.ellipse(x, hy, .2 * u, .14 * u, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = C.plateLight; ctx.beginPath(); ctx.ellipse(x - .05 * u, hy - .05 * u, .1 * u, .05 * u, 0, 0, TAU); ctx.fill();
  for (const sg of [-1, 1]) { const bx = x + (-h.y) * sg * .05 * u, by = hy + h.x * sg * .03 * u; ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(2, .06 * u); ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + h.x * .32 * u, by + h.y * .22 * u); ctx.stroke(); ctx.strokeStyle = C.gunLight; ctx.lineWidth = Math.max(1, .035 * u); ctx.stroke(); }
  const left = Number(e.bruLife) || 0, blink = left < 4 && !reduce ? (Math.sin(t * 12) > 0 ? 1 : .3) : 1; disc(ctx, x + h.x * .1 * u, hy - .02 * u + h.y * .05 * u, .04 * u, C.turretEye); ctx.globalAlpha *= blink; disc(ctx, x, hy - .14 * u, .025 * u, C.seam); ctx.globalAlpha /= blink;
  if (e.bruPose === "fire" && (Number(e.bruK) || 0) < .4) { ctx.fillStyle = C.flash; ctx.beginPath(); ctx.arc(x + h.x * .36 * u, hy + h.y * .25 * u, .08 * u, 0, TAU); ctx.fill(); }
  ctx.restore();
}
// ---------------------------------------------------------------- the ground: marks, catch spots, rounds, grenades, bursts
export function drawBruiserGround(ctx, e, s, now, opts = {}) {
  const F = e.bruFx; if (!F || (!isBruiser(e) && !isBruiserTurret(e))) return; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, lw = Math.max(1, s * .03);
  const X = (x) => (x + .5) * s, Y = (y) => (y + .62) * s;
  for (const q of F.hz) { if (!q.on) continue;
    if (q.kind === "catch") { ctx.strokeStyle = BRUISER_CATCH.edge; ctx.fillStyle = BRUISER_CATCH.fill; ctx.lineWidth = lw; ctx.setLineDash?.([s * .12, s * .08]); ctx.beginPath(); ctx.arc(X(q.x), Y(q.y), q.r * s, 0, TAU); ctx.fill(); ctx.stroke(); ctx.setLineDash?.([]); continue; }
    const warn = q.warn > 0, a = warn ? 1 - q.warn / (q.total || 1) : 1;
    ctx.fillStyle = warn && a > .7 ? D.fillStrong : D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = lw;
    if (q.kind === "ring") { ctx.beginPath(); ctx.arc(X(q.x), Y(q.y), q.r * s, 0, TAU); ctx.fill(); ctx.stroke(); if (warn) { ctx.beginPath(); ctx.arc(X(q.x), Y(q.y), q.r * s * a, 0, TAU); ctx.stroke(); } continue; }
    if (q.kind === "lane") { if (!warn && q.t > .05) continue; const px = -q.ay * q.w * s, py = q.ax * q.w * s, x0 = X(q.x), y0 = Y(q.y), x1 = X(q.x + q.ax * q.len), y1 = Y(q.y + q.ay * q.len); ctx.beginPath(); ctx.moveTo(x0 + px, y0 + py); ctx.lineTo(x1 + px, y1 + py); ctx.lineTo(x1 - px, y1 - py); ctx.lineTo(x0 - px, y0 - py); ctx.closePath(); ctx.fill(); ctx.stroke(); continue; }
    if (q.kind === "line") { const dx = q.x2 - q.x, dy = q.y2 - q.y, m = Math.hypot(dx, dy) || 1, px = -dy / m * q.w * s, py = dx / m * q.w * s; ctx.beginPath(); ctx.moveTo(X(q.x) + px, Y(q.y) + py); ctx.lineTo(X(q.x2) + px, Y(q.y2) + py); ctx.lineTo(X(q.x2) - px, Y(q.y2) - py); ctx.lineTo(X(q.x) - px, Y(q.y) - py); ctx.closePath(); ctx.fill(); ctx.stroke();
      if (!warn) { ctx.strokeStyle = C.core; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); ctx.moveTo(X(q.x), Y(q.y) - .6 * s); for (let i = 1; i <= 6; i++) { const j = quiet ? 0 : Math.sin(t * 40 + i * 2.1) * .12 * s; ctx.lineTo(X(q.x + dx * i / 6) - dy / m * j, Y(q.y + dy * i / 6) - .6 * s + dx / m * j); } ctx.stroke(); } continue; } }
  for (const q of F.shots) { if (!q.on) continue; const m = Math.hypot(q.vx, q.vy) || 1, L = .35, x = X(q.x), y = Y(q.y) - .55 * s; ctx.strokeStyle = q.r > .2 ? C.muzzle : C.core; ctx.lineWidth = Math.max(2, q.r * s * .9); ctx.beginPath(); ctx.moveTo(x - q.vx / m * L * s, y - q.vy / m * L * s); ctx.lineTo(x, y); ctx.stroke(); disc(ctx, x, y, q.r * s * .55, C.flash); }
  for (const q of F.nades) { if (!q.on) continue; const fly = q.stage === "fly", u = fly ? Math.min(1, q.t / (q.flight || 1)) : 1, fuse = fly ? 0 : Math.min(1, q.t / (q.fuse || 1));
    // the landing ring, marked from the throw; once down it tightens on its fuse
    ctx.fillStyle = fuse > .6 ? D.fillStrong : D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(X(q.x1), Y(q.y1), q.r * s, 0, TAU); ctx.fill(); ctx.stroke();
    if (!fly) { ctx.beginPath(); ctx.arc(X(q.x1), Y(q.y1), q.r * s * (1 - fuse * .85), 0, TAU); ctx.stroke(); }
    const gx = q.x0 + (q.x1 - q.x0) * u, gy = q.y0 + (q.y1 - q.y0) * u, z = fly ? Math.sin(Math.PI * u) * BRUISER.grenade.arc + .5 * (1 - u) : 0;
    ctx.fillStyle = "rgba(0,0,0,.3)"; ctx.beginPath(); ctx.ellipse(X(gx), Y(gy), .12 * s, .05 * s, 0, 0, TAU); ctx.fill();
    disc(ctx, X(gx), Y(gy) - z * s - .06 * s, .09 * s, C.gun, C.outline, lw * .6); const blink = quiet || Math.sin(t * (fly ? 10 : 24)) > 0; if (blink) disc(ctx, X(gx), Y(gy) - z * s - .1 * s, .035 * s, C.eye); }
  for (const q of F.bursts) { if (!q.on) continue; const u = q.t / (q.total || 1), r = q.r * s * (.4 + .6 * u); ctx.globalAlpha = Math.max(0, 1 - u);
    if (q.kind === 2) { ctx.fillStyle = "rgba(255,170,70,.55)"; ctx.beginPath(); ctx.arc(X(q.x), Y(q.y), r, 0, TAU); ctx.fill(); ctx.strokeStyle = C.flash; ctx.lineWidth = lw; ctx.stroke(); }
    else if (q.kind === 1) { ctx.strokeStyle = C.core; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(X(q.x), Y(q.y) - .4 * s, r * .6, 0, TAU); ctx.stroke(); }
    else { ctx.strokeStyle = "rgba(230,240,255,.9)"; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(X(q.x), Y(q.y), r, 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = 1; }
}
