// The Aeromantle in Standard View (Tim, 2026-12-18): seen from above and a little in front, as every creature here, drawn from the shared
// rig (octopus-rig.ts octoJoints) so the arms, the mantle, the eyes and the siphon sit exactly where the Close View body puts them. The
// look: a crimson-violet hide shading to oxblood, a cream underside and cream sucker cups down the inside of each arm, blue-green lamp
// spots along the arms and the mantle; the clean-tech parts in ivory and pale gold with a teal glow: the siphon's ivory nozzle and its
// rings, the gold sucker plates on two arms, the laser arm's ivory sleeve and its amber lamp-glass lens. Big golden eyes with bar pupils
// under heavy lids. Inflated, the mantle swells into a balloon with pale gores and a sheen. At sea what is under the water is drawn
// dim and blue under a ring of ripples; diving, only its shadow shows. Its ground: every mark in DANGER pink while it warns, the ink
// clouds, the Array Pulse's rings, the amber laser (a thin aim line, then the beam), the Siphon Lance's jet, bursts.
// Arms are drawn back to front with the body at its own depth. Reads only the pose contract; nothing allocated per frame beyond canvas
// calls (one rig store a creature, made once; module scratch otherwise). Reduced motion: no wave, sway or flicker.
import { OCTO } from "./great-octopus.js?v=r1447-180d9b8392bd";
import { octoHeading } from "./octopus-moves.js?v=r1447-180d9b8392bd";
import { octoJoints, createOctoStore, mantleRadii, OCTO_JOINTS, OJ, ARM_COUNT, ARM_POINTS, OCTO_ARMS, STORE, armJoint } from "./octopus-rig.js?v=r1447-180d9b8392bd";

const TAU = Math.PI * 2;
export const OCTO_ART = Object.freeze({
  // a deep wine hide mottled with rust and slate, a bone-pale underside: menace before charm (Tim, 2026-12-18: not bubblegum)
  hide: "#6a2436", hideLight: "#8f4050", hideDark: "#2f0f1a", hideDeep: "#18070e", rust: "#7a3922", slate: "#3b4250", belly: "#c4ae94", bellyDark: "#8a735f", sucker: "#a88d78", suckerIn: "#3a1a1e",
  lamp: "#4fc9b8", lampGlow: "rgba(79,201,184,", teal: "#36b8b0",
  // its clean tech: brass collars and housings on brushed steel (the old ivory and gold names kept for the art that reads them)
  brass: "#c39a46", brassLight: "#f0d58e", brassDark: "#6e5021", steel: "#9aa3ad", steelLight: "#dde3ea", steelDark: "#4b525c",
  ivory: "#9aa3ad", ivoryDark: "#4b525c", gold: "#c39a46", goldLight: "#f0d58e", goldDark: "#6e5021",
  // the eyes: big and wary, amber, a horizontal slit, heavy lids
  eye: "#f0b640", eyeRing: "#5a3410", pupil: "#0a0406", lid: "#2a0c16", beak: "#1a1210", outline: "#0e0408",
  water: "rgba(40,120,150,", ink: "#120a1a", inkEdge: "rgba(60,36,90,", laser: OCTO.laser.color, laserCore: OCTO.laser.core, laserAim: OCTO.laser.aim, jet: "#e8fbff", jetEdge: "rgba(120,220,240,",
});
const C = OCTO_ART;
export const OCTO_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)" });
const D = OCTO_DANGER;
// Its parts' sizes (tiles at scale 1): an arm's half width at its root and tip, the eye, the sucker cups, the lamps, the squash of depth.
export const OCTO_FORM = Object.freeze({ armRoot: .21, armTip: .03, eye: .14, sucker: .028, lamp: .018, squash: .55, shadow: .9 });
const F = OCTO_FORM;

// One rig store and joint array a creature (made on first sight), and its drawn death.
const KEEP = new WeakMap();
function keepOf(e) { let q = KEEP.get(e); if (!q) { q = { store: createOctoStore(), J: new Float64Array(OCTO_JOINTS * 3), death: 0, at: 0 }; KEEP.set(e, q); } return q; }
// ---------------------------------------------------------------- projection (module scratch)
let HX = 1, HY = 0, KK = 2.1, BX = 0, BY = 0, S_ = 1, OX = 0, OY = 0, LIFT = 0;
const SX = new Float64Array(OCTO_JOINTS), SY = new Float64Array(OCTO_JOINTS), DEPTH = new Float64Array(OCTO_JOINTS), UP = new Float64Array(OCTO_JOINTS);
// The joints of `e` on screen (pixels into SX / SY; DEPTH: toward the viewer; UP: tiles up, at scale 1 × its scale). Returns its scale.
export function octoScreen(e, s, now, ox = 0, oy = 0, walk = 0, deathK = 0, reduce = false) {
  const q = keepOf(e), h = octoHeading(e), k = Math.max(.6, Number(e.scale) || OCTO.scale), J = octoJoints(e, q.store, q.J, now, reduce ? 0 : now / 1000, walk, deathK, reduce);
  HX = h.x; HY = h.y; KK = k; BX = e.x + .5; BY = e.y + .7; S_ = s; OX = ox; OY = oy; LIFT = 0;
  for (let i = 0; i < OCTO_JOINTS; i++) { const f = J[i * 3] * k, r = J[i * 3 + 1] * k, u = J[i * 3 + 2] * k;
    SX[i] = (BX + HX * f - HY * r) * s + ox; SY[i] = (BY + (HY * f + HX * r) * F.squash - u) * s + oy; DEPTH[i] = HY * f + HX * r; UP[i] = u; }
  return k;
}
export const octoScreenJoints = () => ({ x: SX, y: SY, depth: DEPTH, up: UP });
export const octoRigStore = (e) => keepOf(e).store;

// ---------------------------------------------------------------- helpers (no allocation)
function disc(ctx, x, y, r, fill) { ctx.beginPath(); ctx.arc(x, y, Math.max(.5, r), 0, TAU); ctx.fillStyle = fill; ctx.fill(); }
function oval(ctx, x, y, rx, ry, rot, fill) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(.5, rx), Math.max(.5, ry), rot, 0, TAU); ctx.fillStyle = fill; ctx.fill(); }
const OUT = new Float64Array(ARM_POINTS * 4); // an arm's outline: the left edge then the right edge
// An arm's outline (smooth, tapering) from its five joints; `wk` × the width; `under` true: drawn as the part under the water.
function armPath(ctx, i, u) {
  const R = F.armRoot * KK * S_, T = F.armTip * KK * S_;
  for (let k = 0; k < ARM_POINTS; k++) { const j = armJoint(i, k), a = k ? armJoint(i, k - 1) : j, b = k < ARM_POINTS - 1 ? armJoint(i, k + 1) : j;
    let dx = SX[b] - SX[a], dy = SY[b] - SY[a]; const m = Math.hypot(dx, dy) || 1; dx /= m; dy /= m; const w = R + (T - R) * Math.pow(k / (ARM_POINTS - 1), .8);
    OUT[k * 2] = SX[j] - dy * w; OUT[k * 2 + 1] = SY[j] + dx * w; OUT[(ARM_POINTS * 2 - 1 - k) * 2] = SX[j] + dy * w; OUT[(ARM_POINTS * 2 - 1 - k) * 2 + 1] = SY[j] - dx * w; }
  const n = ARM_POINTS * 2; ctx.beginPath(); ctx.moveTo(OUT[0], OUT[1]);
  for (let k = 1; k < n; k++) { const mx = (OUT[(k - 1) * 2] + OUT[k * 2]) / 2, my = (OUT[(k - 1) * 2 + 1] + OUT[k * 2 + 1]) / 2; ctx.quadraticCurveTo(OUT[(k - 1) * 2], OUT[(k - 1) * 2 + 1], mx, my); }
  ctx.lineTo(OUT[(n - 1) * 2], OUT[(n - 1) * 2 + 1]); ctx.closePath();
}
// Along an arm at fraction g (0 root, 1 tip): its screen point into PT and its half width.
const PT = { x: 0, y: 0, w: 0, nx: 0, ny: 0 };
function alongArm(i, g) { const f = g * (ARM_POINTS - 1), k = Math.min(ARM_POINTS - 2, Math.floor(f)), t = f - k, a = armJoint(i, k), b = armJoint(i, k + 1);
  PT.x = SX[a] + (SX[b] - SX[a]) * t; PT.y = SY[a] + (SY[b] - SY[a]) * t; let dx = SX[b] - SX[a], dy = SY[b] - SY[a]; const m = Math.hypot(dx, dy) || 1; PT.nx = -dy / m; PT.ny = dx / m;
  PT.w = (F.armRoot + (F.armTip - F.armRoot) * Math.pow(g, .8)) * KK * S_; return PT; }
// ---------------------------------------------------------------- an arm
function drawArm(ctx, e, i, t, reduce, glow, sea) {
  const line = Math.max(1, S_ * .02), under = sea && UP[armJoint(i, 2)] < 0;
  ctx.globalAlpha = under ? .45 : 1;
  armPath(ctx, i, 1); ctx.fillStyle = C.outline; ctx.lineWidth = line * 2.2; ctx.strokeStyle = C.outline; ctx.stroke();
  ctx.fillStyle = under ? "#5a3a60" : C.hide; ctx.fill();
  // the lit top (a lighter stripe along the side turned up the screen) and the cream underside cups along the other
  const side = PT.ny; void side;
  ctx.lineCap = "round";
  // the lit top: one soft highlight down the side turned up the screen
  ctx.strokeStyle = under ? "rgba(120,100,130,.5)" : "rgba(150,72,86,.8)"; ctx.lineWidth = Math.max(1, F.armRoot * KK * S_ * .35); ctx.beginPath();
  for (let g = .04; g <= .9; g += .086) { const P = alongArm(i, g), sg = P.ny < 0 ? 1 : -1, x = P.x + P.nx * P.w * .45 * sg, y = P.y + P.ny * P.w * .45 * sg; if (g < .05) ctx.moveTo(x, y); else ctx.lineTo(x, y); } ctx.stroke();
  for (let g = .12; g < .92; g += .13) { const P = alongArm(i, g), sg = P.ny < 0 ? -1 : 1, r = Math.max(1, F.sucker * KK * S_ * (1.1 - g * .8));
    disc(ctx, P.x + P.nx * P.w * .62 * sg, P.y + P.ny * P.w * .62 * sg, r, C.sucker); disc(ctx, P.x + P.nx * P.w * .62 * sg, P.y + P.ny * P.w * .62 * sg, r * .45, C.suckerIn); }
  // the lamps: blue-green spots down the arm, breathing
  const breathe = reduce ? .8 : .6 + .4 * Math.sin(t * 2.2 + i * .9);
  for (let g = .25; g < .9; g += .3) { const P = alongArm(i, g); disc(ctx, P.x, P.y, Math.max(1, F.lamp * KK * S_ * 1.8), C.lampGlow + (.25 * breathe).toFixed(3) + ")"); disc(ctx, P.x, P.y, Math.max(1, F.lamp * KK * S_), C.lamp); }
  // its mottle down the arm (rust and slate) and dark rings at its joints
  for (let g = .15; g < .85; g += .23) { const P = alongArm(i, g + (i % 3) * .03); disc(ctx, P.x + P.nx * P.w * .1, P.y + P.ny * P.w * .1, P.w * .38, (i + Math.round(g * 10)) % 2 ? C.rust : C.slate); }
  // the clean-tech parts: brass sucker plates riveted in steel (arms 1 and 6), the laser arm's steel sleeve, brass collars and lens housing (arm 7)
  if (OCTO_ARMS.plated.includes(i)) for (let g = .26; g < .92; g += .11) { const P = alongArm(i, g), a = Math.atan2(P.ny, P.nx);
    ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(a); ctx.fillStyle = C.outline; ctx.fillRect(-P.w * 1.08, -P.w * .5, P.w * 2.16, P.w); ctx.fillStyle = C.brassDark; ctx.fillRect(-P.w * 1, -P.w * .44, P.w * 2, P.w * .88); ctx.fillStyle = C.brass; ctx.fillRect(-P.w * .9, -P.w * .36, P.w * 1.8, P.w * .64);
    ctx.fillStyle = C.brassLight; ctx.fillRect(-P.w * .78, -P.w * .32, P.w * 1.56, P.w * .12); ctx.fillStyle = C.steel; for (const sx of RIVETS) { ctx.beginPath(); ctx.arc(sx * P.w, P.w * .12, Math.max(1, P.w * .1), 0, TAU); ctx.fill(); }
    if (glow > .05) { ctx.fillStyle = `rgba(255,236,160,${(.6 * glow).toFixed(3)})`; ctx.beginPath(); ctx.arc(0, 0, P.w * .3, 0, TAU); ctx.fill(); } ctx.restore(); }
  if (i === OCTO_ARMS.laser) { // a brushed-steel sleeve over its outer half with an amber strip along it (the charge glow climbing it), brass collars, and at its tip
    // a brass lens housing round a steel barrel and the amber lamp-glass: big enough to read at the camera's distance
    ctx.lineCap = "round"; ctx.lineJoin = "round";
    for (let pass = 0; pass < 4; pass++) { ctx.strokeStyle = pass === 0 ? C.outline : pass === 1 ? C.steelDark : pass === 2 ? C.steel : `rgba(255,179,71,${(.35 + .65 * glow).toFixed(3)})`; ctx.beginPath();
      for (let g = .45; g <= .97; g += .052) { const P = alongArm(i, g); if (g < .46) ctx.moveTo(P.x, P.y); else ctx.lineTo(P.x, P.y); ctx.lineWidth = Math.max(1, P.w * (pass === 0 ? 2.6 : pass === 1 ? 2.3 : pass === 2 ? 1.8 : .5)); } ctx.stroke(); }
    for (const g of BANDS) { const P = alongArm(i, g); disc(ctx, P.x, P.y, P.w * 1.35, C.brassDark); disc(ctx, P.x, P.y, P.w * 1.15, C.brass); disc(ctx, P.x - P.w * .3, P.y - P.w * .3, P.w * .35, C.brassLight); }
    const tip = armJoint(i, ARM_POINTS - 1), R0 = F.armRoot * KK * S_; disc(ctx, SX[tip], SY[tip], R0 * .82, C.outline); disc(ctx, SX[tip], SY[tip], R0 * .75, C.brassDark); disc(ctx, SX[tip], SY[tip], R0 * .64, C.brass);
    disc(ctx, SX[tip], SY[tip], R0 * .46, C.steelDark); disc(ctx, SX[tip], SY[tip], R0 * .38, C.laser); disc(ctx, SX[tip], SY[tip], R0 * .18, C.laserCore); disc(ctx, SX[tip] - R0 * .35, SY[tip] - R0 * .35, R0 * .12, C.brassLight);
    if (glow > .05) { ctx.globalAlpha = (under ? .45 : 1) * Math.min(1, glow) * .6; disc(ctx, SX[tip], SY[tip], R0 * (1.1 + .6 * glow), C.laser); } }
  ctx.globalAlpha = 1;
}
// ---------------------------------------------------------------- the body
const MR = new Float64Array(3);
function drawBody(ctx, e, q, t, reduce, sea) {
  const line = Math.max(1, S_ * .02), S = q.store, inf = S[STORE.inflate], m = OJ.mantle, hd = OJ.head; mantleRadii(S, MR);
  const rx = MR[1] * KK * S_ * (.82 + .14 * inf), ry = (MR[2] * (.72 - .1 * inf) + MR[0] * .25 * Math.abs(HY)) * KK * S_, mx = SX[m], my = SY[m];
  // the head under the mantle, then the mantle (behind or in front of the head by which way it faces)
  if (DEPTH[m] > DEPTH[hd]) { drawHead(ctx, S, t, reduce, line); drawMantle(ctx, S, t, reduce, line, mx, my, rx, ry, inf); } else { drawMantle(ctx, S, t, reduce, line, mx, my, rx, ry, inf); drawHead(ctx, S, t, reduce, line); }
  void sea;
}
function drawHead(ctx, S, t, reduce, line) { const hd = OJ.head, hr = .32 * KK * S_;
  oval(ctx, SX[hd], SY[hd], hr * 1.06 + line, hr * .86 + line, 0, C.outline); oval(ctx, SX[hd], SY[hd], hr * 1.06, hr * .86, 0, C.hide); oval(ctx, SX[hd], SY[hd] + hr * .42, hr * .6, hr * .26, 0, C.bellyDark); // the throat, shadowed
  for (let k = 0; k < 5; k++) disc(ctx, SX[hd] + (k - 2) * hr * .33, SY[hd] - hr * (.25 + .1 * (k % 2)), Math.max(1, hr * .08), k % 2 ? C.rust : C.slate); // its mottle
  // the siphon: a brushed-steel nozzle in two brass collars, its bore glowing teal as it fires
  const sp = OJ.siphon, nz = OJ.nozzle, jet = S[STORE.jet], w = .085 * KK * S_; ctx.lineCap = "round"; ctx.strokeStyle = C.outline; ctx.lineWidth = w * 2 + line * 2; ctx.beginPath(); ctx.moveTo(SX[sp], SY[sp]); ctx.lineTo(SX[nz], SY[nz]); ctx.stroke();
  ctx.strokeStyle = C.steel; ctx.lineWidth = w * 2; ctx.beginPath(); ctx.moveTo(SX[sp], SY[sp]); ctx.lineTo(SX[nz], SY[nz]); ctx.stroke(); ctx.strokeStyle = C.steelLight; ctx.lineWidth = Math.max(1, w * .5); ctx.stroke();
  for (const g of RINGS) { const x = SX[sp] + (SX[nz] - SX[sp]) * g, y = SY[sp] + (SY[nz] - SY[sp]) * g; disc(ctx, x, y, w * 1.12, C.brassDark); disc(ctx, x, y, w * .95, C.brass); disc(ctx, x - w * .3, y - w * .3, w * .3, C.brassLight); }
  disc(ctx, SX[nz], SY[nz], w * 1.3, C.brassDark); disc(ctx, SX[nz], SY[nz], w * 1.1, C.brass); disc(ctx, SX[nz], SY[nz], w * .62, jet > .1 ? C.jet : C.outline); if (jet > .1) { ctx.globalAlpha = Math.min(1, jet) * .5; disc(ctx, SX[nz], SY[nz], w * (1.6 + jet), C.teal); ctx.globalAlpha = 1; }
  // the eyes: large and wary, amber with a horizontal slit, a heavy brow lid slanting down toward the middle (a hunter's frown); only the side
  // turned to the viewer shows whole
  for (const j of EYES) { const front = DEPTH[j] >= DEPTH[hd] - .15 * KK; if (!front) continue; const er = F.eye * KK * S_, blink = reduce ? 0 : (Math.sin(t * .7 + j) > .985 ? 1 : 0), open = 1 - .9 * blink, inward = (SX[j] < SX[hd] ? 1 : -1);
    oval(ctx, SX[j], SY[j], er * 1.28, er * 1.12, 0, C.outline); oval(ctx, SX[j], SY[j], er * 1.15, er, 0, C.hideDark);
    oval(ctx, SX[j], SY[j] + er * .08, er * .95, er * .8 * open, 0, C.eyeRing); oval(ctx, SX[j], SY[j] + er * .08, er * .85, er * .7 * open, 0, C.eye);
    oval(ctx, SX[j], SY[j] + er * .1, er * .78, er * .12 * open, 0, C.pupil); // the slit
    ctx.fillStyle = C.lid; ctx.beginPath(); ctx.moveTo(SX[j] - er * 1.25, SY[j] - er * (.75 + .25 * inward)); ctx.lineTo(SX[j] + er * 1.25, SY[j] - er * (.75 - .25 * inward));
    ctx.lineTo(SX[j] + er * 1.25, SY[j] - er * (.05 - .32 * inward)); ctx.quadraticCurveTo(SX[j], SY[j] - er * .05, SX[j] - er * 1.25, SY[j] - er * (.05 + .32 * inward)); ctx.closePath(); ctx.fill(); // the brow lid
    ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(1, line * 1.2); ctx.beginPath(); ctx.moveTo(SX[j] - er * 1.2, SY[j] - er * (.05 + .32 * inward)); ctx.quadraticCurveTo(SX[j], SY[j] - er * .05, SX[j] + er * 1.2, SY[j] - er * (.05 - .32 * inward)); ctx.stroke();
    disc(ctx, SX[j] - er * .35, SY[j] + er * .22, er * .09, "rgba(255,236,200,.75)"); }
  // the beak, bared as it rears
  const bk = OJ.beak, open = S[STORE.beak], rear = S[STORE.rear]; if (rear > .08 || open > .1) { const br = .12 * KK * S_ * (.6 + .4 * Math.max(rear, open));
    ctx.fillStyle = C.beak; ctx.beginPath(); ctx.moveTo(SX[bk] - br, SY[bk] - br * .2); ctx.quadraticCurveTo(SX[bk], SY[bk] + br * (1 + open), SX[bk] + br, SY[bk] - br * .2); ctx.quadraticCurveTo(SX[bk], SY[bk] + br * .3, SX[bk] - br, SY[bk] - br * .2); ctx.fill(); } }
const MOTTLE = Object.freeze([[-.45, -.35, .16, 0], [.3, -.5, .12, 1], [.5, .05, .14, 0], [-.2, .2, .1, 1], [.05, -.15, .09, 0], [-.55, .15, .11, 1], [.25, .35, .08, 0], [-.05, -.65, .1, 1]]);
function drawMantle(ctx, S, t, reduce, line, mx, my, rx, ry, inf) {
  oval(ctx, mx, my, rx + line * 1.5, ry + line * 1.5, 0, C.outline);
  const g = ctx.createRadialGradient(mx - rx * .3, my - ry * .45, Math.max(1, rx * .1), mx, my, Math.max(rx, ry)); g.addColorStop(0, C.hideLight); g.addColorStop(.5, C.hide); g.addColorStop(1, C.hideDeep);
  oval(ctx, mx, my, rx, ry, 0, g);
  // its mottle: rust and slate blotches, dark-edged
  ctx.globalAlpha *= .75; for (let q = 0; q < MOTTLE.length; q++) { const [u, v, r, k] = MOTTLE[q], x = mx + u * rx, y = my + v * ry, rot = q * 1.3; oval(ctx, x, y, r * rx * 1.35, r * ry * .7, rot, k ? C.slate : C.rust); oval(ctx, x + r * rx * .4, y, r * rx * .6, r * ry * .45, rot + .8, k ? C.slate : C.rust); } ctx.globalAlpha /= .75;
  // its ridges: dark folds down the dome (the gores, when it fills, a balloon's seams), a light rim on each
  const n = 6, w = Math.max(1, S_ * (.025 + .01 * inf)); for (let k = 1; k < n; k++) { const u = (k / n) * 2 - 1, x = mx + u * rx * .92, h = ry * Math.sqrt(1 - u * u) * .9;
    ctx.strokeStyle = C.hideDeep; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(mx + u * rx * .3, my - ry * .92); ctx.quadraticCurveTo(x, my, mx + u * rx * .78, my + h * .75); ctx.stroke();
    ctx.strokeStyle = `rgba(200,150,140,${(.18 + .15 * inf).toFixed(3)})`; ctx.lineWidth = Math.max(1, w * .4); ctx.beginPath(); ctx.moveTo(mx + u * rx * .3 + w, my - ry * .92); ctx.quadraticCurveTo(x + w, my, mx + u * rx * .78 + w, my + h * .75); ctx.stroke(); }
  // warts along the crown
  for (let k = 0; k < 9; k++) { const a = -Math.PI / 2 + (k - 4) * .28, x = mx + Math.cos(a) * rx * .7, y = my + Math.sin(a) * ry * .72; disc(ctx, x, y, Math.max(1, rx * .035), C.hideLight); }
  if (inf > .05) oval(ctx, mx - rx * .35, my - ry * .5, rx * .22, ry * .12, -.5, `rgba(255,220,220,${(.18 * inf).toFixed(3)})`); // a dull sheen when it fills
  const breathe = reduce ? .8 : .6 + .4 * Math.sin(t * 1.6); for (let k = 0; k < 6; k++) { const a = Math.PI * (.15 + k * .14), px = mx + Math.cos(a) * rx * .92, py = my + Math.sin(a) * ry * .82; disc(ctx, px, py, Math.max(1, rx * .06), C.lampGlow + (.25 * breathe).toFixed(3) + ")"); disc(ctx, px, py, Math.max(1, rx * .03), C.lamp); }
  // the steel band round its base (the vents it fills and empties by), brass studs on it
  ctx.strokeStyle = C.steelDark; ctx.lineWidth = Math.max(2, S_ * .06); ctx.beginPath(); ctx.ellipse(mx, my + ry * .62, rx * .8, ry * .2, 0, 0, Math.PI); ctx.stroke();
  ctx.strokeStyle = C.steel; ctx.lineWidth = Math.max(1.5, S_ * .035); ctx.beginPath(); ctx.ellipse(mx, my + ry * .62, rx * .8, ry * .2, 0, 0, Math.PI); ctx.stroke();
  for (let k = 1; k < 6; k++) { const a = k * Math.PI / 6; disc(ctx, mx + Math.cos(a) * rx * .8, my + ry * .62 + Math.sin(a) * ry * .2, Math.max(1.5, S_ * .028), C.brass); } }
const RIVETS = Object.freeze([-.6, 0, .6]), NONE = Object.freeze([]), BANDS = Object.freeze([.6, .8]), RINGS = Object.freeze([.35, .7]), EYES = Object.freeze([OJ.eyeL, OJ.eyeR]);
// ---------------------------------------------------------------- the creature
const ORDER = new Float64Array(ARM_COUNT * 2 + 2);
export function drawOctopus(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (e?.kind !== "greatOctopus") return;
  const reduce = !!(pres?.reduceMotion || pres?.safeMode), q = keepOf(e), t = reduce ? 0 : now / 1000, dt = q.at ? Math.max(0, Math.min(.1, (now - q.at) / 1000)) : 0; q.at = now;
  q.death = e.dead ? Math.min(1, q.death + dt / 1.6) : 0; const deathK = reduce && e.dead ? 1 : q.death;
  const sub = Number(e.octoSink) || 0, alt = Math.max(0, Number(e.octoAlt) || 0), sea = e.octoMedium === "sea" || sub > .05;
  const alpha = e.dead ? Math.max(0, 1 - Math.max(0, deathK - .7) / .3) : (e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1); if (!(alpha > .01)) return;
  const walk = Math.min(1, (Number(e.octoFx?.moving) || 0) * 30);
  // its height: aloft, the rig lifts the body (octoAlt is in the rig); at sea it sits low in the water; diving, only its shadow
  const k = octoScreen(e, s, now, ox, oy, reduce ? 0 : walk, deathK, reduce), u = k * s;
  ctx.save(); ctx.globalAlpha *= alpha;
  const shadowK = Math.max(.25, 1 - alt / 6); oval(ctx, (e.x + .5) * s + ox, (e.y + .7) * s + oy, F.shadow * u * shadowK, F.shadow * .4 * u * shadowK, 0, `rgba(0,0,0,${(.3 * shadowK).toFixed(3)})`);
  if (e.octoSub && sub > .6) { oval(ctx, (e.x + .5) * s + ox, (e.y + .7) * s + oy, .9 * u, .45 * u, 0, "rgba(10,20,40,.45)"); ctx.restore(); return; } // under the water: its shadow running at her
  if (sea) { ctx.strokeStyle = C.water + ".55)"; ctx.lineWidth = Math.max(1, s * .03); for (let r = 0; r < 2; r++) { const g = reduce ? .5 : (t * .6 + r * .5) % 1; ctx.globalAlpha = alpha * (1 - g) * .8; ctx.beginPath(); ctx.ellipse((e.x + .5) * s + ox, (e.y + .7) * s + oy, (.7 + g * .8) * u, (.3 + g * .35) * u, 0, 0, TAU); ctx.stroke(); } ctx.globalAlpha = alpha; }
  // the arms back to front, the body at its own depth
  let n = 0; const bodyDepth = DEPTH[OJ.head];
  for (let i = 0; i < ARM_COUNT; i++) { let d = 0; for (let k2 = 1; k2 < ARM_POINTS; k2++) d += DEPTH[armJoint(i, k2)]; ORDER[n * 2] = d / (ARM_POINTS - 1) + (UP[armJoint(i, 3)] > UP[OJ.head] ? .2 * KK : 0); ORDER[n * 2 + 1] = i; n++; }
  ORDER[n * 2] = bodyDepth; ORDER[n * 2 + 1] = -1; n++;
  for (let i = 1; i < n; i++) { const d = ORDER[i * 2], id = ORDER[i * 2 + 1]; let j = i - 1; while (j >= 0 && ORDER[j * 2] > d) { ORDER[(j + 1) * 2] = ORDER[j * 2]; ORDER[(j + 1) * 2 + 1] = ORDER[j * 2 + 1]; j--; } ORDER[(j + 1) * 2] = d; ORDER[(j + 1) * 2 + 1] = id; }
  const glow = q.store[STORE.glow];
  // the web: one skin between the arms' roots, drawn first, so every arm grows out of the same body (no arm floats loose of it)
  { const hd = OJ.head; ctx.beginPath(); for (let i = 0; i <= ARM_COUNT; i++) { const a = armJoint(i % ARM_COUNT, 1), b = armJoint(i % ARM_COUNT, 0), x = SX[b] + (SX[a] - SX[b]) * .55, y = SY[b] + (SY[a] - SY[b]) * .55; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); }
    ctx.closePath(); ctx.fillStyle = sea ? "rgba(60,30,50,.55)" : C.hideDark; ctx.fill(); ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(1, s * .02); ctx.stroke(); void hd; }
  for (let i = 0; i < n; i++) { const id = ORDER[i * 2 + 1]; if (id < 0) drawBody(ctx, e, q, t, reduce, sea); else drawArm(ctx, e, id, t, reduce, glow, sea); }
  if (!e.dead) drawBeam(ctx, e, s, ox, oy, reduce, t); // the laser or the jet, from the lens or the nozzle
  // the Signal Flare: a column of glowing ink shot up out of the nozzle
  for (const b of e.octoFx?.bursts || NONE) if (b.on && b.kind === 8) { const u = b.t / (b.total || 1), h = (1 - (1 - u) * (1 - u)) * 8 * s, x0 = SX[OJ.nozzle], y0 = SY[OJ.nozzle]; ctx.globalAlpha = Math.max(0, 1 - u * .8) * alpha;
    ctx.strokeStyle = "rgba(95,224,208,.85)"; ctx.lineCap = "round"; ctx.lineWidth = Math.max(3, s * .3); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 - h); ctx.stroke(); ctx.strokeStyle = "rgba(230,255,250,.9)"; ctx.lineWidth = Math.max(1, s * .1); ctx.stroke();
    disc(ctx, x0, y0 - h, s * (.5 + .4 * u), "rgba(200,255,250,.7)"); ctx.globalAlpha = alpha; }
  if (sea && !reduce) { ctx.strokeStyle = "rgba(220,245,255,.5)"; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.ellipse((e.x + .5) * s + ox, (e.y + .62) * s + oy, .75 * u, .25 * u, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); } // the waterline over it
  ctx.restore();
}
// The beam, drawn over the body from where it leaves it (the laser arm's lens, or the siphon's nozzle) to where it ends on the ground: the
// laser's thin aim line (dashed), its beam (amber, a white core, a glow where it ends), the Siphon Lance's jet (white water in a teal sheath).
function drawBeam(ctx, e, s, ox, oy, quiet, t) {
  const B = e.octoBeam; if (!B?.on) return; const fromLens = B.kind !== "jet" && !(B.kind === "fade" && B.width >= OCTO.jet.width), j = fromLens ? armJoint(OCTO_ARMS.laser, ARM_POINTS - 1) : OJ.nozzle;
  const x0 = SX[j], y0 = SY[j], x1 = (e.x + .5 + Math.cos(B.a) * B.len) * s + ox, y1 = (e.y + .7 + Math.sin(B.a) * B.len) * s + oy, fade = B.kind === "fade" ? Math.max(0, 1 - B.t / .25) : 1; ctx.lineCap = "round";
  if (B.kind === "aim") { ctx.strokeStyle = C.laserAim; ctx.lineWidth = Math.max(1, s * .035); DASH[0] = s * .2; DASH[1] = s * .12; ctx.setLineDash?.(DASH); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash?.(NO_DASH); return; }
  ctx.globalAlpha *= fade;
  if (!fromLens) { ctx.strokeStyle = C.jetEdge + ".45)"; ctx.lineWidth = B.width * 2.4 * s; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.strokeStyle = C.jet; ctx.lineWidth = B.width * s; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    disc(ctx, x1, y1, B.width * 1.8 * s, C.jetEdge + ".5)"); }
  else { const flick = quiet ? 1 : .85 + .15 * Math.sin(t * 50); ctx.strokeStyle = `rgba(255,179,71,${(.35 * flick).toFixed(3)})`; ctx.lineWidth = B.width * 3 * s; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = C.laser; ctx.lineWidth = B.width * 1.2 * s; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.strokeStyle = C.laserCore; ctx.lineWidth = Math.max(1, B.width * .45 * s); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    disc(ctx, x1, y1, B.width * 1.6 * s, "rgba(255,200,120,.6)"); disc(ctx, x0, y0, B.width * 1.4 * s, "rgba(255,230,180,.7)"); }
  ctx.globalAlpha /= Math.max(.001, fade);
}
// ---------------------------------------------------------------- its ground and its light
const NO_DASH = Object.freeze([]), DASH = [6, 4];
let GS = 1; const gx = (x) => (x + .5) * GS, gy = (y) => (y + .7) * GS;
export function drawOctopusGround(ctx, e, s, now, opts = {}) {
  const F2 = e.octoFx; if (!F2 || e.kind !== "greatOctopus") return; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, lw = Math.max(1, s * .03); GS = s;
  for (const q of F2.hz) { if (!q.on) continue;
    if (q.kind === "ink") { const fade = Math.min(1, q.t / .3) * Math.min(1, (q.life - q.t) / .8); ctx.globalAlpha = .85 * fade;
      for (let i = 0; i < 9; i++) { const a = i * 2.39 + (quiet ? 0 : t * .3), r = q.r * (.25 + .55 * ((i * 37) % 10) / 10), px = gx(q.x) + Math.cos(a) * r * s, py = gy(q.y) + Math.sin(a) * r * s * .6; disc(ctx, px, py, q.r * s * (.35 + .1 * Math.sin(i + t)), C.ink); }
      ctx.strokeStyle = C.inkEdge + ".6)"; ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(gx(q.x), gy(q.y), q.r * s, q.r * s * .62, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; continue; }
    if (q.kind === "pulse") { const P = OCTO.pulse, r = q.r2 * s; ctx.strokeStyle = D.edge; ctx.lineWidth = P.band * s; ctx.globalAlpha = .45; ctx.beginPath(); ctx.ellipse(gx(q.x), gy(q.y), r, r * .62, 0, 0, TAU); ctx.stroke();
      ctx.globalAlpha = .9; ctx.strokeStyle = C.goldLight; ctx.lineWidth = Math.max(1, s * .04); ctx.beginPath(); ctx.ellipse(gx(q.x), gy(q.y), r, r * .62, 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; continue; }
    const warn = q.warn > 0, a = warn ? 1 - q.warn / (q.total || 1) : 1;
    if (q.kind === "aim") { DASH[0] = s * .12; DASH[1] = s * .08; ctx.setLineDash?.(DASH); ctx.strokeStyle = D.edge; ctx.fillStyle = D.fillStrong; ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(gx(q.x), gy(q.y), q.r * s, q.r * s * .62, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.setLineDash?.(NO_DASH); continue; }
    if (q.kind === "ring") { ctx.fillStyle = warn && a > .7 ? D.fillStrong : D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(gx(q.x), gy(q.y), q.r * s, 0, TAU); ctx.fill(); ctx.stroke(); if (warn) { ctx.beginPath(); ctx.arc(gx(q.x), gy(q.y), q.r * s * a, 0, TAU); ctx.stroke(); }
      if (q.src === "octoRain" && warn) { const z = (1 - a) * 3 * s; disc(ctx, gx(q.x), gy(q.y) - z, Math.max(2, s * .08), C.ink); }
      if (q.src === "octoRise" && warn && a > .55) { const u = (a - .55) / .45, h = u * 1.6 * s, x = gx(q.x), y = gy(q.y), w2 = q.r * s * .35, sway = quiet ? 0 : Math.sin(t * 7 + q.x) * .15 * s; // an arm breaking the surface in its ring
        ctx.fillStyle = C.hide; ctx.strokeStyle = C.outline; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.moveTo(x - w2, y); ctx.quadraticCurveTo(x - w2 * .6 + sway, y - h * .6, x + sway * 2, y - h); ctx.quadraticCurveTo(x + w2 * .6 + sway, y - h * .6, x + w2, y); ctx.closePath(); ctx.fill(); ctx.stroke();
        for (let k2 = 1; k2 <= 3; k2++) disc(ctx, x - w2 * .3 + sway * k2 / 3, y - h * k2 / 4.5, Math.max(1, w2 * .18), C.sucker); }
      continue; } }
  // the Maelstrom: the current turning round its eye while it runs
  if (e.pack?.attack === "octoWhirl" && e.pack.phase === "active") { const R = OCTO.whirl.r, spin = quiet ? 0 : t * 3; ctx.strokeStyle = "rgba(210,240,255,.55)"; ctx.lineWidth = Math.max(1, s * .04);
    for (let k2 = 0; k2 < 5; k2++) { ctx.beginPath(); for (let j = 0; j <= 16; j++) { const g2 = j / 16, a2 = spin + k2 * TAU / 5 + g2 * 2.4, r2 = R * (1 - g2 * .8); const x = gx(e.x) + Math.cos(a2) * r2 * s, y = gy(e.y) + Math.sin(a2) * r2 * s * .62; if (j) ctx.lineTo(x, y); else ctx.moveTo(x, y); } ctx.stroke(); } }
  // where the beam meets the ground: the laser's burn line (or the jet's wet streak) from under the body out along its reach, so the cut reads
  // on the ground in both views (the Close View draws its ground from here; the beam itself, in the air, is drawOctopus's)
  { const B = e.octoBeam; if (B?.on && B.kind !== "aim") { const fade = B.kind === "fade" ? Math.max(0, 1 - B.t / .25) : 1, jet = B.kind === "jet" || (B.kind === "fade" && B.width >= OCTO.jet.width), x0 = gx(e.x), y0 = gy(e.y), x1 = gx(e.x + Math.cos(B.a) * B.len), y1 = gy(e.y + Math.sin(B.a) * B.len);
    ctx.globalAlpha = fade; ctx.lineCap = "round"; ctx.strokeStyle = jet ? "rgba(200,240,255,.45)" : "rgba(255,150,60,.5)"; ctx.lineWidth = B.width * 2 * s; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    ctx.strokeStyle = jet ? C.jet : C.laserCore; ctx.lineWidth = Math.max(1, B.width * .6 * s); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); disc(ctx, x1, y1, B.width * 1.5 * s, jet ? "rgba(220,250,255,.6)" : "rgba(255,200,120,.6)"); ctx.globalAlpha = 1; }
    else if (B?.on && B.kind === "aim") { ctx.strokeStyle = C.laserAim; ctx.lineWidth = Math.max(1, s * .03); DASH[0] = s * .2; DASH[1] = s * .12; ctx.setLineDash?.(DASH); ctx.beginPath(); ctx.moveTo(gx(e.x), gy(e.y)); ctx.lineTo(gx(e.x + Math.cos(B.a) * B.len), gy(e.y + Math.sin(B.a) * B.len)); ctx.stroke(); ctx.setLineDash?.(NO_DASH); } }
  for (const q of F2.bursts) { if (!q.on) continue; const u = q.t / (q.total || 1), r = q.r * s * (.4 + .6 * u), x = gx(q.x), y = gy(q.y); ctx.globalAlpha = Math.max(0, 1 - u);
    if (q.kind === 2 || q.kind === 0) { ctx.strokeStyle = "rgba(40,28,20,.8)"; ctx.lineWidth = Math.max(1, lw * .8); for (let i = 0; i < 7; i++) { const a2 = i * .9 + q.x * 1.7, r1 = q.r * s * (.3 + .1 * (i % 3)), r2 = q.r * s * (.85 + .25 * ((i * 7) % 3) / 2); ctx.beginPath(); ctx.moveTo(x + Math.cos(a2) * r1, y + Math.sin(a2) * r1 * .55); ctx.lineTo(x + Math.cos(a2 + .15) * r2, y + Math.sin(a2 + .15) * r2 * .55); ctx.stroke(); } } // the ground cracks under a slam
    if (q.kind === 2) { if (u < .25) disc(ctx, x, y - .2 * s, q.r * s * .6 * (1 - u * 2), "#fff4e0"); ctx.strokeStyle = "rgba(240,230,210,.9)"; ctx.lineWidth = lw * 1.4; ctx.beginPath(); ctx.ellipse(x, y, q.r * s * (.5 + u), q.r * s * (.5 + u) * .55, 0, 0, TAU); ctx.stroke(); }
    else if (q.kind === 3 || q.kind === 5) { for (let i = 0; i < 6; i++) { const a2 = i * 1.05 + q.x * 3; disc(ctx, x + Math.cos(a2) * r * .6, y + Math.sin(a2) * r * .35, Math.max(1, q.r * s * .18), C.ink); } } // ink splashes
    else if (q.kind === 4) { ctx.strokeStyle = "rgba(220,245,255,.9)"; ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, TAU); ctx.stroke(); for (let i = 0; i < 6; i++) { const a2 = i * 1.05; ctx.beginPath(); ctx.moveTo(x + Math.cos(a2) * r * .4, y); ctx.lineTo(x + Math.cos(a2) * r * .7, y - Math.sin(Math.PI * u) * .7 * s - .2 * s); ctx.stroke(); } } // spray
    else if (q.kind === 6) { ctx.strokeStyle = "rgba(255,240,200,.85)"; ctx.lineWidth = lw * 1.2; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.stroke(); } // a gust or a pulse leaving the plates
    else if (q.kind === 7) { disc(ctx, x, y, q.r * s * (1 - u * .5), "rgba(255,179,71,.7)"); disc(ctx, x, y, q.r * s * .4, C.laserCore); } // a laser's scorch
    else if (q.kind === 8) { ctx.strokeStyle = "rgba(95,224,208,.7)"; ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, TAU); ctx.stroke(); } // the Signal Flare's glow on the ground (its column: drawOctopus)
    else { ctx.strokeStyle = "rgba(230,220,200,.9)"; ctx.lineWidth = lw; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.stroke(); }
    ctx.globalAlpha = 1; }
}
