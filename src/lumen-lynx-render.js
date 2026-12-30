// Lumenlynx in the Standard View (2026-12-29): a lean white cat-lizard seen from the side, nose to its facing: long cat legs with
// white claws, pearl scale on the flanks, a wedge of a head whose skull sweeps back into a flat frill (white, a violet band at its rim),
// a soft violet mane of rounded tufts down its spine, violet star-freckles across the shoulders, and a long tail banded violet toward a fan
// of violet quills. Its afterimages are the same shape in a translucent violet. Its drill (Tim, 2026-12-29: never turn a whole body over
// for a spin) is a dedicated form: the body is put away and a violet whirl, a cone of spiral bands, drives point first with a white
// streak behind it. Under the ground it is a violet ripple and a mound; in the sky, nothing but its growing shadow.
// On the ground (drawLynxGround): its lanes, rings and arcs (violet-pink, filling as the blow nears), the quills' trails curving in to
// their ring, Starfall's meteors falling onto their marks, its bursts and its streak; and Starquill's quills (drawStarquill).
// Drawing only; nothing here feeds back into the game. Colour strings are precomputed; nothing is allocated per frame.
import { LYNX, LYNX_VIEW, isLynx } from "./lumen-lynx.js?v=r1543-3958daee02a5";
import { quillAt } from "./lumen-lynx-moves.js?v=r1543-3958daee02a5";

const TAU = Math.PI * 2, V = LYNX_VIEW;
// An original palette: a white body with cool grey shading and pearl scale, violet fur, a pale violet glow.
export const LYNX_ART = Object.freeze({
  white: "#f3f1f8", shade: "#c9c5d8", deep: "#8f89a6", outline: "#2a2238", pearl: "#e2dcf4", belly: "#ffffff",
  violet: "#8a5cd6", violetDeep: "#55339a", violetLit: "#b994ff", glow: "#e6d6ff", eye: "#c8a6ff", pupil: "#2a1450", claw: "#fbfaff", mouth: "#3b2060", scute: "#cfc8e2",
  img: "#a77cf0", imgDeep: "#6a44b8", imgLit: "#d8c2ff",
});
const A = LYNX_ART;
const ramp = (rgb) => Object.freeze(Array.from({ length: 11 }, (_, i) => `rgba(${rgb},${(i / 10).toFixed(2)})`));
const DANGER = ramp("255,92,190"), EDGE = "rgba(48,8,40,.55)", VIO = ramp("170,120,255"), WHITE = ramp("246,244,255"), DIRT = ramp("70,58,52"), GLOW = ramp("230,214,255");
const rp = (R, k) => R[Math.max(0, Math.min(10, Math.round(k * 10)))];
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
// Palettes: the body (a cool white, its shading ramp toward a lilac grey, one light from the upper left) and an afterimage (the same
// shape in translucent violet).
const BODY_P = Object.freeze({ white: A.white, shade: A.shade, deep: A.deep, outline: A.outline, violet: A.violet, violetDeep: A.violetDeep, violetLit: A.violetLit, far: "#d3cfe0", belly: "#dcd7ea", img: false });
const IMG_P = Object.freeze({ white: A.img, shade: A.imgDeep, deep: A.imgDeep, outline: A.imgDeep, violet: A.imgLit, violetDeep: A.imgDeep, violetLit: A.imgLit, far: A.imgDeep, belly: A.imgDeep, img: true });

// ---------------------------------------------------------------- the body (side view; lx forward, ly up, in tiles at LYNX_VIEW.scale)
// The dragon rework (Tim, 2026-12-29: "a dragon's face ... more muscular and defined, closer to the Questing Beast"). One creature, not
// parts: every piece is laid twice, first all the outlines (thick, dark), then all the fills in draw order (far legs, tail, body, jaw,
// mane, frill, near legs, then the head's and the hide's details), so a fill covers the outline wherever two pieces overlap and only the
// silhouette's outer edge is drawn. A heavy haunch, a tucked waist, a deep chest under a shoulder hump, a short thick neck carried
// forward into a dragon's skull (a heavy brow ridge over a slit eye, a long muzzle with a flared nostril, fangs in both jaws, cheek and
// jaw scale), the flat frill a crown of rays from the back of the skull; digitigrade legs in a low feline-reptile crouch (the knee
// forward and the hock high behind, the elbow back), their thigh, calf, shoulder and forearm masses drawn over the limb, dark hooked
// claws. One light from the upper left: a lit back, a shaded belly and underside, highlights on the haunch and shoulder, muscle lines,
// pearl scale scalloped down the flanks and pale scutes under the chest, all clipped to the body.
let CX = 0, CY = 0, DX = 1, SC = 1;
const px = (lx) => CX + DX * lx * SC, py = (ly) => CY - ly * SC;
// The head's parts are authored where they were; headOn() moves the drawing origin by SV.head's forward offset, headOff() restores it.
const headOn = () => { CX += DX * SV.head[0] * SC; }, headOff = () => { CX -= DX * SV.head[0] * SC; };
function blob(ctx, lx, ly, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(px(lx), py(ly), Math.max(.1, rx * SC), Math.max(.1, ry * SC), -rot * DX, 0, TAU); }
// Its rest shape (tiles): the topline's keys (rump to the back of the skull), the legs (hip, paw at rest, the ankle's offset over the
// paw, the two upper bones' lengths, the limb's widths at hip, knee, ankle and paw), the head's anchor points.
export const LYNX_SV = Object.freeze({
  top: Object.freeze([[-1.2, 1.04], [-.9, 1.15], [-.56, 1.07], [-.2, 1.1], [.18, 1.29], [.46, 1.31], [.76, 1.22], [1.0, 1.19], [1.2, 1.24]]),
  // the head's offset from where its skull, jaw, frill and face are drawn (Tim, 2026-12-29: forward and down on a longer, lower neck,
  // carried low and level like a monitor lizard's); every head anchor (the beams' eyes and mouth) moves with it
  head: Object.freeze([.22, -.2]),
  hind: Object.freeze({ hip: Object.freeze([-.8, .88]), paw: Object.freeze([-.76, 0]), ankle: Object.freeze([-.11, .25]), L1: .44, L2: .43, w: Object.freeze([.22, .13, .075, .08]), bend: 1 }),
  fore: Object.freeze({ hip: Object.freeze([.44, .86]), paw: Object.freeze([.6, 0]), ankle: Object.freeze([-.12, .14]), L1: .42, L2: .38, w: Object.freeze([.2, .125, .075, .075]), bend: -1 }),
  far: Object.freeze([-.07, .02]), hinge: Object.freeze([1.1, 1.17]), eye: Object.freeze([1.29, 1.42]), mouth: Object.freeze([1.76, 1.16]), frill: Object.freeze([1.0, 1.38]),
  claw: "#3d3356", lit: "#ffffff", tooth: "#fffdf6",
});
const SV = LYNX_SV;
// The pose for one frame (numbers, reused; nothing allocated).
const POSE = { crouch: 0, head: 0, jaw: 0, rake: 0, bristle: 0, glow: 0, eyes: 0, stride: 0, moving: 0, sway: 0, bob: 0, t: 0, tuck: 0, pitch: 0 };
function poseOf(e, t, quiet) {
  const act = e.lnxAct || "prowl", k = clamp01(Number(e.lnxK) || 0), air = Math.max(0, Number(e.lnxAir) || 0), Q = POSE;
  Q.crouch = act === "crouch" ? .14 : act === "dig" ? .2 : act === "quills" ? .08 + .05 * k : act === "rake" ? .06 : act === "roar" ? -.04 : 0;
  Q.head = act === "roar" ? .26 : act === "breath" ? .04 - .1 * clamp01(Number(e.lnxMouth) || 0) : act === "gaze" ? .06 : act === "dig" ? -.3 : act === "crouch" ? -.08 : 0;
  Q.jaw = act === "breath" ? .15 + .55 * clamp01(Number(e.lnxMouth) || 0) : act === "roar" ? .7 : act === "rake" || act === "erupt" ? .3 : 0;
  Q.rake = act === "rake" || act === "erupt" ? Math.sin(Math.min(1, k * 1.2) * Math.PI) : 0; Q.bristle = act === "quills" ? .4 + .6 * k : act === "roar" ? .5 : act === "breath" ? .25 : 0;
  Q.glow = clamp01(Number(e.lnxGlow) || 0); Q.eyes = clamp01(Number(e.lnxEyes) || 0);
  Q.moving = act === "prowl" || act === "dash" || act === "roar" ? 1 : 0; Q.stride = quiet || !Q.moving ? 0 : (Number(e.lnxGait) || 0) * 2.4;
  Q.tuck = air > .3 || act === "pounce" ? clamp01(air / 1.2) : 0; Q.pitch = act === "rise" ? .5 : act === "land" ? -.35 : act === "dig" ? -.3 : 0;
  Q.t = quiet ? 0 : t; Q.sway = quiet ? 0 : Math.sin(t * 2.1) * (Q.moving ? .1 : .05); // the tail's and the mane's lagging sway
  Q.bob = Q.moving && !quiet ? Math.abs(Math.sin(Q.stride)) * .035 : 0; return Q;
}
// The topline (rump to the back of the skull) as TOPN points, sampled each draw into TOP (x, y pairs); `b` the body's height factor, `h`
// the head's lift (it raises the neck's end only).
const TOPN = 15, TOP = new Float64Array(TOPN * 2), TOPK = SV.top;
function topline(b, h) {
  for (let i = 0; i < TOPN; i++) { const u = i / (TOPN - 1) * (TOPK.length - 1), j = Math.min(TOPK.length - 2, Math.floor(u)), f = u - j, s = f * f * (3 - 2 * f), a = TOPK[j], c = TOPK[j + 1];
    const x = a[0] + (c[0] - a[0]) * s, neck = clamp01((x - .5) / .7); TOP[i * 2] = x; TOP[i * 2 + 1] = (a[1] + (c[1] - a[1]) * s) * b + h * neck * neck; }
}
// The body's silhouette (rump, back, shoulder hump, neck crest, the skull to the upper lip, the throat, the deep chest, the tucked belly,
// the haunch) as one path. The lower jaw is its own piece (jawPath), hinged under the eye.
function bodyPath(ctx, Q) {
  const b = 1 - Q.crouch, h = Q.head + Q.bob * -.6; ctx.beginPath(); ctx.moveTo(px(-1.24), py(.9 * b));
  ctx.quadraticCurveTo(px(-1.3), py(1.02 * b), px(TOP[0]), py(TOP[1]));
  for (let i = 1; i < TOPN; i++) ctx.lineTo(px(TOP[i * 2]), py(TOP[i * 2 + 1]));
  // the skull (moved by SV.head): up over the brow's ridge, down the long muzzle's straight top to the nose's bulb, the upper lip back to the hinge
  const h0 = h; headOn(); { const h = h0 + SV.head[1];
  ctx.quadraticCurveTo(px(1.0), py(1.62 + h), px(1.16), py(1.6 + h)); ctx.quadraticCurveTo(px(1.36), py(1.58 + h), px(1.44), py(1.49 + h));
  ctx.lineTo(px(1.7), py(1.38 + h)); ctx.quadraticCurveTo(px(1.8), py(1.4 + h), px(1.84), py(1.31 + h)); ctx.quadraticCurveTo(px(1.86), py(1.2 + h), px(1.79), py(1.16 + h));
  ctx.lineTo(px(1.3), py(1.15 + h)); ctx.quadraticCurveTo(px(1.14), py(1.13 + h), px(1.06), py(1.06 + h)); headOff(); } // the upper jaw's line to the hinge
  ctx.quadraticCurveTo(px(1.06), py(.84 * b + h * .6), px(.84), py(.78 * b + h * .3)); // the long, low neck's underside
  ctx.quadraticCurveTo(px(.7), py(.7 * b), px(.62), py(.58 * b)); ctx.quadraticCurveTo(px(.42), py(.46 * b), px(.16), py(.5 * b)); // the deep chest
  ctx.quadraticCurveTo(px(-.18), py(.56 * b), px(-.4), py(.76 * b)); ctx.quadraticCurveTo(px(-.56), py(.82 * b), px(-.72), py(.74 * b)); // the tucked waist
  ctx.quadraticCurveTo(px(-1.12), py(.62 * b), px(-1.24), py(.9 * b)); ctx.closePath();
}
// The lower jaw, hinged under the eye: closed it fills the head's underside; it opens for the breath, the roar and a rake.
const JW = new Float64Array(12);
function jawPts(Q) { const h = Q.head + Q.bob * -.6 + SV.head[1], hx = SV.hinge[0] + SV.head[0], hy = SV.hinge[1] + h, a = -Q.jaw * .62, c = Math.cos(a), s = Math.sin(a);
  const P = (i, x, y) => { const dx = x - SV.hinge[0], dy = y - SV.hinge[1]; JW[i] = hx + dx * c - dy * s; JW[i + 1] = hy + dx * s + dy * c; };
  P(0, 1.02, 1.12); P(2, 1.76, 1.15); P(4, 1.72, 1.06); P(6, 1.5, .99); P(8, 1.2, .93); P(10, 1.0, 1.0); }
function jawPath(ctx) { ctx.beginPath(); ctx.moveTo(px(JW[0]), py(JW[1])); ctx.lineTo(px(JW[2]), py(JW[3])); ctx.quadraticCurveTo(px(JW[2] + .02), py(JW[5]), px(JW[4]), py(JW[5]));
  ctx.quadraticCurveTo(px(JW[6]), py(JW[7] - .01), px(JW[8]), py(JW[9])); ctx.quadraticCurveTo(px(JW[10] - .02), py(JW[9]), px(JW[10]), py(JW[11])); ctx.closePath(); }
function mouthPath(ctx, Q) { const h = Q.head + Q.bob * -.6 + SV.head[1], o = SV.head[0]; ctx.beginPath(); ctx.moveTo(px(1.06 + o), py(1.12 + h)); ctx.lineTo(px(1.79 + o), py(1.16 + h)); ctx.lineTo(px(JW[2]), py(JW[3])); ctx.lineTo(px(JW[0]), py(JW[1])); ctx.closePath(); }
// The legs' joints this frame: [hipX, hipY, kneeX, kneeY, ankleX, ankleY, pawX, pawY] for far hind, far fore, near hind, near fore: a
// two-bone reach from the hip to the ankle (the knee forward on a hind leg, the elbow back on a foreleg), the paw below the ankle.
const LEGJ = new Float64Array(32);
function legJoints(Q) {
  const b = 1 - Q.crouch, tk = Q.tuck;
  for (let k = 0; k < 4; k++) { const fore = k % 2 === 1, near = k >= 2, D = fore ? SV.fore : SV.hind, ph = Q.stride + (k === 0 || k === 3 ? Math.PI : 0), sw = Math.sin(ph) * .3 * Q.moving, up = Math.max(0, Math.cos(ph)) * .13 * Q.moving, o = k * 8;
    const hx = D.hip[0] + (near ? 0 : SV.far[0]), hy = D.hip[1] * b + (near ? 0 : SV.far[1]), rk = near && fore ? Q.rake : 0;
    let pX = D.paw[0] + (near ? 0 : SV.far[0]) + sw + rk * .62, pY = up + rk * .5, oX = D.ankle[0] * (1 - rk * .6) - rk * .14, oY = D.ankle[1] * (1 - rk * .8) + up * .4;
    if (tk > 0) { pX = pX + ((hx + (fore ? .5 : -.55)) - pX) * tk; pY = pY + ((hy - .5) - pY) * tk; oX += (fore ? -.06 : -.12) * tk; oY -= .1 * tk; }
    const aX = pX + oX, aY = pY + oY; let dx = aX - hx, dy = aY - hy; const raw = Math.sqrt(dx * dx + dy * dy) || 1e-6, d = Math.min(D.L1 + D.L2 - 1e-4, Math.max(Math.abs(D.L1 - D.L2) + 1e-4, raw)); dx /= raw; dy /= raw;
    const a = (D.L1 * D.L1 + d * d - D.L2 * D.L2) / (2 * d), hh = Math.sqrt(Math.max(0, D.L1 * D.L1 - a * a)); let nx = -dy, ny = dx; if (nx * D.bend < 0) { nx = -nx; ny = -ny; }
    LEGJ[o] = hx; LEGJ[o + 1] = hy; LEGJ[o + 2] = hx + dx * a + nx * hh; LEGJ[o + 3] = hy + dy * a + ny * hh; LEGJ[o + 4] = hx + dx * d; LEGJ[o + 5] = hy + dy * d; LEGJ[o + 6] = pX; LEGJ[o + 7] = pY; }
}
// A limb as one filled path round its four joints (widths at each), smoothed through the knee and ankle, a rounded paw, toes forward.
const LN = new Float64Array(8);
function limbPath(ctx, k) {
  const o = k * 8, w = (k % 2 ? SV.fore : SV.hind).w, J = LEGJ;
  for (let j = 0; j < 4; j++) { const i0 = Math.max(0, j - 1), i1 = Math.min(3, j + 1), vx = J[o + i1 * 2] - J[o + i0 * 2], vy = J[o + i1 * 2 + 1] - J[o + i0 * 2 + 1], m = Math.sqrt(vx * vx + vy * vy) || 1; LN[j * 2] = -vy / m * w[j]; LN[j * 2 + 1] = vx / m * w[j]; }
  const X = (j, sg) => px(J[o + j * 2] + sg * LN[j * 2]), Y = (j, sg) => py(J[o + j * 2 + 1] + sg * LN[j * 2 + 1]);
  ctx.beginPath(); ctx.moveTo(X(0, 1), Y(0, 1)); ctx.quadraticCurveTo(X(1, 1), Y(1, 1), (X(1, 1) + X(2, 1)) / 2, (Y(1, 1) + Y(2, 1)) / 2); ctx.quadraticCurveTo(X(2, 1), Y(2, 1), X(3, 1), Y(3, 1));
  const pX = J[o + 6], pY = J[o + 7]; ctx.quadraticCurveTo(px(pX + .16), py(pY + .1), px(pX + .17), py(pY)); ctx.lineTo(px(pX - .07), py(pY)); // the paw, flat on the ground, toes forward
  ctx.lineTo(X(3, -1), Y(3, -1)); ctx.quadraticCurveTo(X(2, -1), Y(2, -1), (X(1, -1) + X(2, -1)) / 2, (Y(1, -1) + Y(2, -1)) / 2); ctx.quadraticCurveTo(X(1, -1), Y(1, -1), X(0, -1), Y(0, -1)); ctx.closePath();
}
// A limb's muscle masses as one path: the thigh (hind) or the shoulder and triceps (fore) along the upper bone, the calf or forearm
// along the lower, so the leg swells where the muscle is.
function musclePath(ctx, k) {
  const o = k * 8, J = LEGJ, fore = k % 2 === 1, hx = J[o], hy = J[o + 1], kx = J[o + 2], ky = J[o + 3], ax = J[o + 4], ay = J[o + 5];
  const a1 = Math.atan2(ky - hy, kx - hx), a2 = Math.atan2(ay - ky, ax - kx), l1 = Math.sqrt((kx - hx) * (kx - hx) + (ky - hy) * (ky - hy)), l2 = Math.sqrt((ax - kx) * (ax - kx) + (ay - ky) * (ay - ky));
  const r1 = -a1 * DX + (DX < 0 ? Math.PI : 0), r2 = -a2 * DX + (DX < 0 ? Math.PI : 0), c1x = px(hx + (kx - hx) * .42 + (fore ? -.02 : .03)), c1y = py(hy + (ky - hy) * .42), q1 = l1 * .62 * SC;
  const bx = kx + (ax - kx) * .32, by = ky + (ay - ky) * .32, c2x = px(bx + (fore ? .015 : -.02)), c2y = py(by), q2 = l2 * .4 * SC;
  ctx.beginPath(); ctx.moveTo(c1x + q1 * Math.cos(r1), c1y + q1 * Math.sin(r1)); ctx.ellipse(c1x, c1y, q1 * (fore ? 1 : .9), (fore ? .16 : .19) * SC, r1, 0, TAU);
  ctx.moveTo(c2x + q2 * Math.cos(r2), c2y + q2 * Math.sin(r2)); ctx.ellipse(c2x, c2y, q2, (fore ? .085 : .075) * SC, r2, 0, TAU);
}
// The tail: a centreline (TAIL, TAILN points) out of the haunch, an S that rises to the flourish; its tapered outline (thick at the root).
const TAILN = 12, TAIL = new Float64Array(TAILN * 2);
function tailLine(Q) {
  const b = 1 - Q.crouch, sw = Q.sway, x0 = -1.14, y0 = .92 * b, c1x = -1.85, c1y = .66 * b + sw * .3, c2x = -2.45, c2y = 1.45 + sw, x3 = -2.12 + sw * .4, y3 = 2.02 + sw * .6 - Q.tuck * .3;
  for (let i = 0; i < TAILN; i++) { const u = i / (TAILN - 1), a = 1 - u; TAIL[i * 2] = a * a * a * x0 + 3 * a * a * u * c1x + 3 * a * u * u * c2x + u * u * u * x3; TAIL[i * 2 + 1] = a * a * a * y0 + 3 * a * a * u * c1y + 3 * a * u * u * c2y + u * u * u * y3; }
}
function tailPath(ctx, from = 0) {
  const w = (i) => { const u = i / (TAILN - 1); return .05 + .13 * (1 - u) * (1 - u); }; ctx.beginPath();
  for (let side = 0; side < 2; side++) for (let j = 0; j < TAILN - from; j++) { const i = side ? TAILN - 1 - j : from + j, i0 = Math.max(0, i - 1), i1 = Math.min(TAILN - 1, i + 1), vx = TAIL[i1 * 2] - TAIL[i0 * 2], vy = TAIL[i1 * 2 + 1] - TAIL[i0 * 2 + 1], m = Math.sqrt(vx * vx + vy * vy) || 1, sg = side ? -1 : 1;
    const x = TAIL[i * 2] - vy / m * w(i) * sg, y = TAIL[i * 2 + 1] + vx / m * w(i) * sg; if (side === 0 && j === 0) ctx.moveTo(px(x), py(y)); else ctx.lineTo(px(x), py(y)); }
  ctx.closePath();
}
// The flourish: a fan of violet quills out of the tail's end, following the tail's last direction.
function flourish(ctx, P, Q, fill) {
  const i = TAILN - 1, ex = TAIL[i * 2], ey = TAIL[i * 2 + 1], dx = ex - TAIL[(i - 2) * 2], dy = ey - TAIL[(i - 2) * 2 + 1], base = Math.atan2(dy, dx);
  for (let f = 0; f < 7; f++) { const a = base + (f / 6 - .5) * 2.2 + (Q.t ? .06 * Math.sin(Q.t * 3 + f) : 0), L = .38 + .1 * (f % 2), tx = ex + Math.cos(a) * L, ty = ey + Math.sin(a) * L, nx = -Math.sin(a) * .06, ny = Math.cos(a) * .06;
    ctx.beginPath(); ctx.moveTo(px(ex - nx), py(ey - ny)); ctx.quadraticCurveTo(px(ex + Math.cos(a) * L * .5 + nx * 1.6), py(ey + Math.sin(a) * L * .5 + ny * 1.6), px(tx), py(ty));
    ctx.quadraticCurveTo(px(ex + Math.cos(a) * L * .5 - nx * .4), py(ey + Math.sin(a) * L * .5 - ny * .4), px(ex + nx), py(ey + ny)); ctx.closePath();
    if (fill) { ctx.fillStyle = f % 2 ? P.violet : P.violetDeep; ctx.fill(); } else ctx.stroke(); }
}
// The frill: a crown of flat rays grown from the back of the skull, swept back (up-back to back-down), webbed between; violet out to
// its rim and white at its root (`inner`: the white root fan, `inner` of the way out). FR holds the root and the ray tips for its ribs.
const FRN = 6, FR = new Float64Array(2 + FRN * 2);
function frillPath(ctx, Q, inner) {
  const h = Q.head + Q.bob * -.6 + SV.head[1], rx = SV.frill[0] + SV.head[0], ry = SV.frill[1] + h, sp = 1 + Q.bristle * .22, k = inner || 1;
  ctx.beginPath(); ctx.moveTo(px(rx + .12), py(ry - .02));
  // straight-edged blades to sharp points, a V notch between each pair (Tim, 2026-12-29: no rounded lobes, never "mouse ears")
  for (let r = 0; r < FRN; r++) { const a = 2.12 + r * .26 + (Q.t ? .03 * Math.sin(Q.t * 2.4 - r) : 0) - Q.bristle * .08 * (r - 2.5), L = (.66 + .16 * Math.sin((r + .5) / FRN * Math.PI)) * sp * k, tx = rx + Math.cos(a) * L, ty = ry + Math.sin(a) * L;
    if (r) { const pa = a - .13, pl = L * (inner ? .72 : .8); ctx.lineTo(px(rx + Math.cos(pa) * pl), py(ry + Math.sin(pa) * pl)); } ctx.lineTo(px(tx), py(ty));
    if (!inner) { FR[2 + r * 2] = tx; FR[3 + r * 2] = ty; } }
  ctx.lineTo(px(rx - .06), py(ry - .16)); ctx.closePath(); if (!inner) { FR[0] = rx; FR[1] = ry; }
}
// The mane: a ridge of violet tufts riding the topline from the nape to the rump, each laid back along the spine (a mane, not fins).
function manePath(ctx, Q, lift) {
  const n = TOPN - 1; ctx.beginPath(); ctx.moveTo(px(TOP[n * 2] - .02), py(TOP[n * 2 + 1] - .05));
  for (let i = n; i >= 3; i--) { const x = TOP[i * 2], y = TOP[i * 2 + 1], u = (i - 2) / (n - 2), hgt = (.02 + .12 * u) * (1 + Q.bristle * .8) * lift, wv = Q.t ? .025 * Math.sin(Q.t * 3.2 - i * .7) + Q.sway * .1 * (1 - u) : 0;
    const nx = TOP[(i - 1) * 2], ny = TOP[(i - 1) * 2 + 1]; ctx.quadraticCurveTo(px(x - .03 + wv), py(y + hgt * .9), px(x - .1 + wv), py(y + hgt)); ctx.quadraticCurveTo(px(x - .08), py(y + hgt * .3), px(nx + (x - nx) * .5), py(ny + (y - ny) * .5 + hgt * .25)); }
  ctx.lineTo(px(TOP[2]), py(TOP[3] - .02));
  for (let i = 2; i <= n; i++) ctx.lineTo(px(TOP[i * 2]), py(TOP[i * 2 + 1] - .06)); ctx.closePath();
}
function drawBody(ctx, P, Q, t, quiet) {
  const b = 1 - Q.crouch, h = Q.head + Q.bob * -.6; topline(b, h); legJoints(Q); tailLine(Q); jawPts(Q);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  // ---- the outline pass: every piece's edge, thick and dark (the fills below cover it wherever pieces overlap)
  ctx.strokeStyle = P.outline; ctx.lineWidth = Math.max(2, .07 * SC);
  for (const k of LEG_FAR) { limbPath(ctx, k); ctx.stroke(); musclePath(ctx, k); ctx.stroke(); }
  tailPath(ctx); ctx.stroke(); flourish(ctx, P, Q, false); jawPath(ctx); ctx.stroke(); frillPath(ctx, Q, 0); ctx.stroke();
  bodyPath(ctx, Q); ctx.stroke(); manePath(ctx, Q, 1); ctx.stroke(); for (const k of LEG_NEAR) { limbPath(ctx, k); ctx.stroke(); musclePath(ctx, k); ctx.stroke(); }
  // ---- the fills, back to front
  ctx.fillStyle = P.far; for (const k of LEG_FAR) { limbPath(ctx, k); ctx.fill(); musclePath(ctx, k); ctx.fill(); } // the far legs, in shade
  if (!P.img) { ctx.fillStyle = SV.claw; for (const k of LEG_FAR) claws(ctx, k); }
  ctx.fillStyle = P.white; tailPath(ctx); ctx.fill(); ctx.fillStyle = P.shade; tailPath(ctx, 3); ctx.globalAlpha *= .35; ctx.fill(); ctx.globalAlpha /= .35; // the tail, shaded underneath toward its end
  ctx.fillStyle = P.violet; tailPath(ctx, 7); ctx.fill(); if (!P.img) { ctx.fillStyle = P.violetDeep; tailPath(ctx, 9); ctx.fill(); }
  flourish(ctx, P, Q, true);
  // the mouth's inside and the lower jaw (behind the skull, so the upper fangs hang over it)
  if (Q.jaw > .05) { ctx.fillStyle = A.mouth; mouthPath(ctx, Q); ctx.fill(); }
  ctx.fillStyle = P.belly; jawPath(ctx); ctx.fill();
  if (!P.img) { ctx.fillStyle = SV.tooth; ctx.strokeStyle = P.outline; ctx.lineWidth = Math.max(.8, .016 * SC); fangs(ctx, Q, false); } // the lower fangs
  // the frill, behind the skull and the neck it grows from: violet out to its rim, white at its root, its rays ribbed
  ctx.fillStyle = P.violet; frillPath(ctx, Q, 0); ctx.fill(); ctx.fillStyle = P.violetDeep; frillPath(ctx, Q, .78); ctx.fill(); ctx.fillStyle = P.white; frillPath(ctx, Q, .5); ctx.fill();
  ctx.strokeStyle = P.violetLit; ctx.lineWidth = Math.max(1, .024 * SC); ctx.beginPath(); for (let r = 0; r < FRN; r++) { ctx.moveTo(px(FR[0] - .04), py(FR[1])); ctx.lineTo(px(FR[2 + r * 2]), py(FR[3 + r * 2])); } ctx.stroke();
  ctx.fillStyle = P.white; bodyPath(ctx, Q); ctx.fill();
  // shading, clipped to the body: one light from the upper left; the underside in the ramp's shade, a lit back, highlights on the
  // haunch and the shoulder, the muscles' lines, pearl scale scalloped down the flanks, pale scutes under the chest
  ctx.save(); bodyPath(ctx, Q); ctx.clip();
  ctx.fillStyle = P.shade; blob(ctx, -.1, .5 * b, 1.55, .3); ctx.fill(); blob(ctx, 1.3 + SV.head[0], 1.1 + h + SV.head[1], .5, .08); ctx.fill(); blob(ctx, 1.0, .84 * b + h * .4, .34, .14, -.15); ctx.fill(); // underside, under the skull, the throat
  ctx.globalAlpha *= .45; ctx.fillStyle = P.deep; blob(ctx, .3, .4 * b, .9, .16); ctx.fill(); blob(ctx, -.95, .7 * b, .3, .16); ctx.fill(); ctx.globalAlpha /= .45;
  if (!P.img) { ctx.globalAlpha *= .5; ctx.fillStyle = SV.lit; blob(ctx, -.86, 1.03 * b, .26, .13, .3); ctx.fill(); blob(ctx, .3, 1.1 * b, .28, .13, -.3); ctx.fill(); ctx.globalAlpha /= .5; // the haunch, the shoulder
    ctx.strokeStyle = SV.lit; ctx.lineWidth = .08 * SC; ctx.beginPath(); for (let i = 1; i < TOPN; i++) { const x = TOP[i * 2], y = TOP[i * 2 + 1] - .1; if (i === 1) ctx.moveTo(px(x), py(y)); else ctx.lineTo(px(x), py(y)); } ctx.stroke(); // the lit back
    ctx.fillStyle = A.scute; ctx.beginPath(); // pearl scale: overlapping crescents in staggered rows down the flanks, fading up the side
    for (let r = 0; r < 3; r++) for (let c = 0; c < 10; c++) { const x = -.7 + c * .11 + (r % 2) * .055, y = (.72 + r * .09) * b; if (x > .25 && r < 1) continue; ctx.moveTo(px(x - .045), py(y)); ctx.quadraticCurveTo(px(x), py(y - .065), px(x + .045), py(y)); ctx.quadraticCurveTo(px(x), py(y - .03), px(x - .045), py(y)); }
    ctx.fill();
    ctx.strokeStyle = A.scute; ctx.lineWidth = Math.max(1, .02 * SC); ctx.beginPath(); for (let i = 0; i < 6; i++) { const x = .05 + i * .1; ctx.moveTo(px(x), py(.47 * b)); ctx.lineTo(px(x + .03), py(.6 * b)); } ctx.stroke(); } // the ventral scutes
  ctx.strokeStyle = P.shade; ctx.lineWidth = Math.max(1, .03 * SC); ctx.beginPath();
  ctx.moveTo(px(-.6), py(1.08 * b)); ctx.quadraticCurveTo(px(-.58), py(.84 * b), px(-.76), py(.7 * b)); // the haunch's front edge
  ctx.moveTo(px(.08), py(1.16 * b)); ctx.quadraticCurveTo(px(.16), py(.9 * b), px(.36), py(.74 * b)); // the shoulder blade's back edge
  ctx.moveTo(px(.6), py(1.16 * b + h * .2)); ctx.quadraticCurveTo(px(.9), py(1.02 * b + h * .5), px(1.22), py(1.02 + h * .9)); ctx.stroke(); // the neck's cord
  ctx.globalAlpha *= .55; ctx.strokeStyle = P.violetDeep; ctx.lineWidth = .14 * SC; ctx.beginPath(); for (let i = 1; i < TOPN; i++) { const x = TOP[i * 2], y = TOP[i * 2 + 1] - .03; if (i === 1) ctx.moveTo(px(x), py(y)); else ctx.lineTo(px(x), py(y)); } ctx.stroke(); ctx.globalAlpha /= .55; // the mane's shadow on the back
  ctx.restore();
  for (let i = 0; i < 6; i++) { const fx = .22 + (i % 3) * .12, fy = (1.08 + (i >> 1) * .05) * b + (i % 2) * .03, g = Q.glow; if (g > .05) { ctx.fillStyle = rp(VIO, .3 * g); blob(ctx, fx, fy, .1 + .1 * g, .1 + .1 * g); ctx.fill(); }
    ctx.fillStyle = g > .05 ? rp(GLOW, .6 + .4 * g) : P.violetLit; blob(ctx, fx, fy, .03 + .03 * g, .03 + .03 * g); ctx.fill(); } // the star-freckles (they light before the quills)
  // the mane on the spine: deep violet, a lighter crest, its tips catching the freckles' light
  ctx.fillStyle = P.violetDeep; manePath(ctx, Q, 1); ctx.fill(); ctx.fillStyle = P.violet; manePath(ctx, Q, .7); ctx.fill();
  if (Q.glow > .05) { ctx.fillStyle = rp(GLOW, .45 * Q.glow); manePath(ctx, Q, .4); ctx.fill(); }
  // the near legs: their muscle masses over the limb, no seam; a shade down the lower leg, the paw's toes, the claws
  ctx.fillStyle = P.white; for (const k of LEG_NEAR) { limbPath(ctx, k); ctx.fill(); }
  if (!P.img) { ctx.save(); ctx.globalAlpha *= .5; ctx.fillStyle = P.shade; for (const k of LEG_NEAR) { const o = k * 8; blob(ctx, (LEGJ[o + 4] + LEGJ[o + 6]) / 2 - .02, (LEGJ[o + 5] + LEGJ[o + 7]) / 2, .06, .14, .2); ctx.fill(); } ctx.restore(); }
  ctx.fillStyle = P.white; for (const k of LEG_NEAR) { musclePath(ctx, k); ctx.fill(); }
  if (!P.img) { ctx.strokeStyle = P.shade; ctx.lineWidth = Math.max(1, .026 * SC); for (const k of LEG_NEAR) { const o = k * 8, fore = k % 2 === 1; ctx.beginPath(); // the muscle's edge where it meets the lower leg
      ctx.moveTo(px(LEGJ[o + 2] + (fore ? .1 : -.12)), py(LEGJ[o + 3] + .14)); ctx.quadraticCurveTo(px(LEGJ[o + 2] + (fore ? .02 : -.02)), py(LEGJ[o + 3] + .02), px(LEGJ[o + 2] + (fore ? -.08 : .1)), py(LEGJ[o + 3] + .08));
      const mx = LEGJ[o] + (LEGJ[o + 2] - LEGJ[o]) * .55, my = LEGJ[o + 1] + (LEGJ[o + 3] - LEGJ[o + 1]) * .55; ctx.moveTo(px(mx + (fore ? .07 : -.1)), py(my + .16)); ctx.quadraticCurveTo(px(mx + (fore ? -.02 : .02)), py(my + .06), px(mx + (fore ? .02 : -.03)), py(my - .06)); ctx.stroke(); } // and the split between its two heads
    ctx.fillStyle = SV.claw; for (const k of LEG_NEAR) claws(ctx, k); }
  // the head: the brow's ridge shading the eye, the slit eye (bright when it gazes), cheek and jaw scale, the nasal ridge, the nostril, the fangs
  const h0 = h; headOn(); { const h = h0 + SV.head[1];
  const ex = SV.eye[0], ey = SV.eye[1] + h, eg = Q.eyes;
  if (!P.img) { ctx.fillStyle = P.shade; ctx.beginPath(); ctx.moveTo(px(ex - .19), py(ey + .07)); ctx.quadraticCurveTo(px(ex), py(ey - .11), px(ex + .2), py(ey + .02)); ctx.lineTo(px(ex + .16), py(ey + .09)); ctx.closePath(); ctx.fill(); } // the socket
  { const g = P.img ? 0 : .16 + .3 * eg; if (g > .05) { ctx.fillStyle = rp(VIO, g); blob(ctx, ex, ey, .12 + .14 * eg, .08 + .18 * eg); ctx.fill(); } } // its eye's faint violet light (bright when it gazes)
  ctx.fillStyle = eg > .05 ? A.glow : P.img ? P.violetLit : A.eye; ctx.beginPath(); ctx.moveTo(px(ex - .09), py(ey + .01)); ctx.quadraticCurveTo(px(ex), py(ey + .065), px(ex + .095), py(ey - .005)); ctx.quadraticCurveTo(px(ex), py(ey - .05), px(ex - .09), py(ey + .01)); ctx.fill();
  if (!P.img) { ctx.strokeStyle = A.violetDeep; ctx.lineWidth = Math.max(1, .02 * SC); ctx.stroke(); ctx.fillStyle = A.pupil; blob(ctx, ex + .012, ey + .005, .014, .045); ctx.fill(); }
  ctx.fillStyle = P.white; ctx.strokeStyle = P.outline; ctx.lineWidth = Math.max(1, .03 * SC); ctx.beginPath(); // the brow's ridge: a heavy shelf over the eye, a spur swept back
  ctx.moveTo(px(ex + .2), py(ey + .085)); ctx.quadraticCurveTo(px(ex + .03), py(ey + .2), px(ex - .12), py(ey + .14)); ctx.quadraticCurveTo(px(ex - .26), py(ey + .19), px(ex - .42), py(ey + .27)); ctx.quadraticCurveTo(px(ex - .24), py(ey + .1), px(ex - .1), py(ey + .085)); ctx.quadraticCurveTo(px(ex + .04), py(ey + .1), px(ex + .2), py(ey + .085)); ctx.fill(); ctx.stroke();
  if (!P.img) { ctx.strokeStyle = A.deep; ctx.lineWidth = Math.max(1, .018 * SC); ctx.beginPath(); // cheek and jaw scale, the nasal ridge's plates, the jaw muscle's line
    for (let i = 0; i < 5; i++) { const x = 1.1 + i * .06, y = 1.22 + (i % 2) * .05 + h; ctx.moveTo(px(x - .03), py(y)); ctx.quadraticCurveTo(px(x), py(y - .04), px(x + .03), py(y)); }
    for (let i = 0; i < 4; i++) { const x = 1.42 + i * .075, y = 1.25 + h; ctx.moveTo(px(x - .03), py(y)); ctx.quadraticCurveTo(px(x), py(y - .035), px(x + .03), py(y)); }
    for (let i = 0; i < 3; i++) { const x = 1.5 + i * .08, y = 1.445 + h - i * .03; ctx.moveTo(px(x - .03), py(y + .005)); ctx.quadraticCurveTo(px(x), py(y + .035), px(x + .035), py(y - .005)); }
    ctx.moveTo(px(1.06), py(1.12 + h)); ctx.quadraticCurveTo(px(1.08), py(1.3 + h), px(1.16), py(1.36 + h)); ctx.stroke();
    ctx.fillStyle = A.outline; ctx.beginPath(); ctx.moveTo(px(1.73), py(1.33 + h)); ctx.quadraticCurveTo(px(1.79), py(1.37 + h), px(1.82), py(1.31 + h)); ctx.quadraticCurveTo(px(1.77), py(1.32 + h), px(1.73), py(1.33 + h)); ctx.fill(); // the nostril
    ctx.strokeStyle = A.deep; ctx.lineWidth = Math.max(1, .022 * SC); ctx.beginPath(); ctx.moveTo(px(1.3), py(1.155 + h)); ctx.lineTo(px(1.79), py(1.165 + h)); ctx.stroke(); // the lip line
    ctx.fillStyle = SV.tooth; ctx.strokeStyle = P.outline; ctx.lineWidth = Math.max(.8, .016 * SC); fangs(ctx, Q, true); } } // the upper fangs, the great one forward
  headOff();
}
const LEG_FAR = Object.freeze([0, 1]), LEG_NEAR = Object.freeze([2, 3]);
// The fangs: the upper row hanging from the lip line (the great fang forward), the lower row standing on the jaw.
const UPPER = Object.freeze([[1.44, .045], [1.6, .12], [1.71, .05]]), LOWER = Object.freeze([[.3, .05], [.5, .07], [.66, .045]]);
function fangs(ctx, Q, upper) {
  const h = Q.head + Q.bob * -.6; ctx.beginPath();
  if (upper) for (const [x, L] of UPPER) { const y = 1.16 + h + SV.head[1]; /* drawn while headOn() moves x */ ctx.moveTo(px(x - .025), py(y)); ctx.lineTo(px(x + .005), py(y - L)); ctx.lineTo(px(x + .025), py(y)); ctx.closePath(); }
  else for (const [u, L] of LOWER) { const x = JW[0] + (JW[2] - JW[0]) * u, y = JW[1] + (JW[3] - JW[1]) * u, nx = -(JW[3] - JW[1]), ny = JW[2] - JW[0], m = Math.sqrt(nx * nx + ny * ny) || 1; ctx.moveTo(px(x - .022), py(y)); ctx.lineTo(px(x + nx / m * L + .004), py(y + ny / m * L)); ctx.lineTo(px(x + .022), py(y)); ctx.closePath(); }
  ctx.fill(); ctx.stroke();
}
// Its claws: three dark hooks curving down off the toes.
function claws(ctx, k) { const o = k * 8, x0 = LEGJ[o + 6], y0 = LEGJ[o + 7]; ctx.beginPath();
  for (let c = 0; c < 3; c++) { const x = x0 + .08 + c * .035, y = y0 + .03 + (c === 1 ? .01 : 0); ctx.moveTo(px(x), py(y + .03)); ctx.quadraticCurveTo(px(x + .09), py(y + .03), px(x + .1), py(y - .04)); ctx.quadraticCurveTo(px(x + .06), py(y), px(x), py(y)); ctx.closePath(); } ctx.fill(); }

// ---------------------------------------------------------------- the drill form (Tim, 2026-12-29: never a turned-over body)
// The creature tucks into it: its body balls up behind (a white tuck with the mane wound round it as violet bands), its frill and head
// lead into a violet cone of spiral ridges that slide toward the point, and its tail streams out behind as the white streak with the
// violet flourish at its end. The bands move; the body never turns over.
function drawDrill(ctx, x, y, a, k, t, quiet, P) {
  const L = V.drill * SC * (.5 + .5 * k), R = V.drillR * SC * (.55 + .45 * k), ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, cx = x - ca * R * .55, cy = y - sa * R * .55, tipx = cx + ca * (L + R * .4), tipy = cy + sa * (L + R * .4);
  // the tail, streaming back as a tapered white streak with the violet flourish at its end
  const tl = L * .85, ex = cx - ca * (R + tl), ey = cy - sa * (R + tl);
  ctx.fillStyle = P.white; ctx.strokeStyle = P.outline; ctx.lineWidth = Math.max(1.5, .05 * SC);
  ctx.beginPath(); ctx.moveTo(cx + nx * R * .45, cy + ny * R * .45); ctx.quadraticCurveTo(ex + ca * tl * .4 + nx * R * .1, ey + sa * tl * .4 + ny * R * .1, ex, ey); ctx.quadraticCurveTo(ex + ca * tl * .4 - nx * R * .1, ey + sa * tl * .4 - ny * R * .1, cx - nx * R * .45, cy - ny * R * .45); ctx.closePath(); ctx.stroke(); ctx.fill();
  for (let f = 0; f < 5; f++) { const an = a + Math.PI + (f / 4 - .5) * 1.6 + (quiet ? 0 : .1 * Math.sin(t * 9 + f)), fl = R * .55; ctx.fillStyle = f % 2 ? P.violet : P.violetDeep; ctx.beginPath(); ctx.moveTo(ex, ey); ctx.lineTo(ex + Math.cos(an - .15) * fl, ey + Math.sin(an - .15) * fl); ctx.lineTo(ex + Math.cos(an + .15) * fl, ey + Math.sin(an + .15) * fl); ctx.closePath(); ctx.fill(); }
  // the tucked body: a white ball behind the cone, the mane wound round it in bands
  ctx.beginPath(); ctx.ellipse(cx, cy, R * 1.05, R * .9, a, 0, TAU); ctx.stroke(); ctx.fillStyle = P.white; ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.ellipse(cx, cy, R * 1.05, R * .9, a, 0, TAU); ctx.clip(); ctx.fillStyle = P.belly; ctx.beginPath(); ctx.ellipse(cx - nx * R * .4, cy - ny * R * .4 + R * .3, R, R * .5, a, 0, TAU); ctx.fill();
  const ph = quiet ? 0 : (t * 5) % 1; ctx.strokeStyle = P.violetDeep; ctx.lineWidth = Math.max(2, R * .22); for (let i = 0; i < 3; i++) { const u = ((i + ph) / 3 - .5) * 2.2 * R; ctx.beginPath(); ctx.moveTo(cx + ca * u - nx * R, cy + sa * u - ny * R); ctx.quadraticCurveTo(cx + ca * (u + R * .5), cy + sa * (u + R * .5), cx + ca * u + nx * R, cy + sa * u + ny * R); ctx.stroke(); }
  ctx.restore();
  // the cone: out of the head and frill, point first, its ridges sliding toward the point
  const bx = cx + ca * R * .5, by = cy + sa * R * .5;
  ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.lineTo(bx + nx * R, by + ny * R); ctx.quadraticCurveTo(bx - ca * R * .35, by - sa * R * .35, bx - nx * R, by - ny * R); ctx.closePath(); ctx.strokeStyle = P.outline; ctx.lineWidth = Math.max(1.5, .05 * SC); ctx.stroke(); ctx.fillStyle = P.violetDeep; ctx.fill();
  ctx.fillStyle = P.violet; ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.lineTo(bx + nx * R * .9, by + ny * R * .9); ctx.lineTo(bx + nx * R * .1, by + ny * R * .1); ctx.closePath(); ctx.fill(); // its lit face
  ctx.strokeStyle = P.violetLit; ctx.lineWidth = Math.max(1.5, R * .14);
  for (let i = 0; i < 5; i++) { const u = (i + ph) / 5, w = R * (1 - u), qx = bx + (tipx - bx) * u, qy = by + (tipy - by) * u;
    ctx.beginPath(); ctx.moveTo(qx + nx * w * .95, qy + ny * w * .95); ctx.quadraticCurveTo(qx + ca * w * .7, qy + sa * w * .7, qx - nx * w * .95 + ca * w * .55, qy - ny * w * .95 + sa * w * .55); ctx.stroke(); }
  ctx.strokeStyle = rp(GLOW, .9); ctx.lineWidth = Math.max(1, R * .07); ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.lineTo(bx + nx * R * .55, by + ny * R * .55); ctx.stroke();
  // whirling wisps round its waist
  if (!quiet) { ctx.strokeStyle = rp(VIO, .65 * k); ctx.lineWidth = Math.max(1, R * .09); for (let i = 0; i < 3; i++) { const q = ((t * 3 + i / 3) % 1) * TAU; ctx.beginPath(); ctx.ellipse(bx, by, R * 1.2, R * .45, a + Math.PI / 2, q, q + 1.4); ctx.stroke(); } }
}

// ---------------------------------------------------------------- one Lumenlynx (renderer.ts, the actors pass)
export function drawLynx(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isLynx(e)) return false;
  const quiet = !!(pres?.reduceMotion || pres?.safeMode), t = quiet ? 0 : now / 1000, f = Number.isFinite(e.lnxFaceA) ? e.lnxFaceA : (e.facingX < 0 ? Math.PI : 0);
  const hide = clamp01(Number(e.lnxHide) || 0), drill = clamp01(Number(e.lnxDrill) || 0), lift = Math.max(0, Number(e.lnxAir) || 0), gx = (e.x + .5) * s + ox * s, gy = (e.y + .72) * s + oy * s, act = e.lnxAct;
  ctx.save();
  // its afterimages first (behind it): the same body in translucent violet, mid-stride
  const Fx = e.lnxFx; if (Fx?.images) for (const I of Fx.images) { if (!I.on || !(I.alpha > .02)) continue; SC = s * V.scale; CX = (I.x + .5) * s; CY = (I.y + .72) * s; DX = Math.cos(I.face) < 0 ? -1 : 1;
    ctx.globalAlpha = .5 * I.alpha * (quiet ? 1 : .85 + .15 * Math.sin(t * 14)); const Q = poseOf(e, t, quiet); Q.crouch = 0; Q.rake = I.step === 2 ? .8 : 0; Q.jaw = I.step === 2 ? .4 : 0; Q.moving = I.step === 1 ? 1 : 0; Q.stride = I.step === 1 && !quiet ? I.run * 2.4 : 0; Q.tuck = 0; Q.glow = 0; Q.eyes = 0; Q.head = 0; Q.bristle = .6; drawBody(ctx, IMG_P, Q, t, quiet); }
  // the shadow (it shrinks as it rises; under the ground none); in the sky a marked shadow grows as it falls
  const shK = 1 / (1 + lift * .35); ctx.globalAlpha = .28 * (1 - hide * .8) * shK + (act === "land" ? .25 * clamp01(Number(e.lnxK) || 0) : 0); ctx.fillStyle = "#1b1530"; ctx.beginPath(); ctx.ellipse(gx, gy, s * 1.3 * shK, s * .32 * shK, 0, 0, TAU); ctx.fill();
  // under the ground: a violet ripple and a mound where it runs
  if (hide > .05 && lift < .5) { ctx.globalAlpha = hide; ctx.fillStyle = rp(DIRT, .85); ctx.beginPath(); ctx.ellipse(gx, gy - s * .05, s * .6, s * .24, 0, Math.PI, TAU); ctx.fill();
    ctx.strokeStyle = rp(VIO, .85); ctx.lineWidth = Math.max(1.5, s * .05); for (let i = 0; i < 2; i++) { const r = quiet ? .5 : (t * 2.5 + i * .5) % 1; ctx.globalAlpha = hide * (1 - r); ctx.beginPath(); ctx.ellipse(gx, gy, s * (.4 + r * .9), s * (.16 + r * .32), 0, 0, TAU); ctx.stroke(); } }
  // in the air (Underdrive's rise, Starfall's fall, a pounce): a trail of violet light between it and the ground, stars about it
  const z = lift * V.lift * s;
  if (lift > .4 && hide < .5 && !e.dead && (act === "rise" || act === "land" || act === "sky")) { const up = act === "rise", fall = act === "land"; ctx.globalAlpha = Math.min(1, lift / 2) * (fall ? .9 : up ? .8 : .35);
    const top = gy - z - s * 1.4, y0 = fall ? top - s * 3.2 : gy, y1 = fall ? top : gy - z; // falling: a comet's tail above it; rising: its streak up from the hole
    ctx.strokeStyle = rp(VIO, .55); ctx.lineWidth = s * .55; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(gx, y0); ctx.lineTo(gx, y1); ctx.stroke();
    ctx.strokeStyle = rp(GLOW, .8); ctx.lineWidth = s * .18; ctx.stroke();
    if (!quiet) { ctx.fillStyle = rp(GLOW, .9); for (let i = 0; i < 6; i++) { const a = t * 3 + i * 1.05, r = s * (.7 + .2 * Math.sin(t * 5 + i)); ctx.beginPath(); ctx.arc(gx + Math.cos(a) * r, gy - z - s * .7 + Math.sin(a) * r * .5, Math.max(1, s * .05), 0, TAU); ctx.fill(); } } }
  const body = (1 - hide) * (1 - drill);
  SC = s * V.scale; CX = gx; CY = gy - z + (hide > .05 && lift < .5 ? hide * s * .5 : 0); DX = Math.cos(f) < 0 ? -1 : 1;
  if (body > .02) { ctx.globalAlpha = body; drawBody(ctx, BODY_P, poseOf(e, t, quiet), t, quiet); }
  if (drill > .02 && hide < .5) { ctx.globalAlpha = Math.min(1, drill * 1.4); drawDrill(ctx, gx, gy - s * .45 - z, f, drill, t, quiet, BODY_P); }
  // its beams: two thin ones from its eyes, or the great one from its mouth (aiming: a faint line; firing: the beam), from the head itself
  if (e.lnxBeam && !e.dead) { const on = clamp01(Number(e.lnxBeamOn) || 0), two = e.lnxBeam === 1, hy = POSE.head;
    const mx = CX + DX * ((two ? SV.eye[0] : SV.mouth[0]) + SV.head[0]) * SC, my = CY - ((two ? SV.eye[1] : SV.mouth[1]) + hy + SV.head[1]) * SC;
    for (let i = 0; i < (two ? 2 : 1); i++) { const a = i ? e.lnxBeamB : e.lnxBeamA, L = (two ? LYNX.gaze.length : LYNX.breath.length) * s, x0 = mx, y0 = my - (two ? (i ? .04 : -.04) * SC : 0), x1 = gx + Math.cos(a) * L, y1 = gy + Math.sin(a) * L;
      if (on < .5) { ctx.globalAlpha = .75; ctx.strokeStyle = rp(DANGER, .85); ctx.lineWidth = Math.max(1, s * .035); ctx.setLineDash(DASH); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash(NO_DASH); continue; }
      const wdt = (two ? LYNX.gaze.half * 1.4 : LYNX.breath.half * 2) * s, fl = quiet ? 1 : .85 + .15 * Math.sin(t * 40 + i);
      ctx.globalAlpha = 1; ctx.lineCap = "round"; ctx.strokeStyle = rp(VIO, .5); ctx.lineWidth = wdt * 1.1 * fl; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = rp(GLOW, .9); ctx.lineWidth = wdt * .6 * fl; ctx.stroke(); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = wdt * .22; ctx.stroke();
      ctx.fillStyle = rp(GLOW, .95); ctx.beginPath(); ctx.arc(x0, y0, wdt * (two ? .7 : .45) * fl, 0, TAU); ctx.fill(); } } // the flare at its eyes or mouth
  ctx.restore(); return true;
}
const DASH = Object.freeze([6, 5]), NO_DASH = Object.freeze([]);

// ---------------------------------------------------------------- the ground
function lane(ctx, q, s) {
  const k = q.total > 0 ? 1 - q.warn / q.total : 1, ca = Math.cos(q.a), sa = Math.sin(q.a), nx = -sa * q.r2 * s, ny = ca * q.r2 * s, ax = (q.x + .5) * s, ay = (q.y + .72) * s, bx = ax + ca * q.r * s, by = ay + sa * q.r * s;
  ctx.fillStyle = rp(DANGER, .24 + .2 * k); ctx.beginPath(); ctx.moveTo(ax + nx, ay + ny); ctx.lineTo(bx + nx, by + ny); ctx.lineTo(bx - nx, by - ny); ctx.lineTo(ax - nx, ay - ny); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = EDGE; ctx.lineWidth = Math.max(3, s * .12); ctx.stroke(); ctx.strokeStyle = rp(DANGER, .95); ctx.lineWidth = Math.max(1.5, s * .06); ctx.stroke(); // a dark edge under the pink: it reads on snow and on grass
  ctx.fillStyle = rp(DANGER, .5); ctx.beginPath(); ctx.moveTo(ax + nx * k, ay + ny * k); ctx.lineTo(ax + ca * q.r * s * k + nx * k, ay + sa * q.r * s * k + ny * k); ctx.lineTo(ax + ca * q.r * s * k - nx * k, ay + sa * q.r * s * k - ny * k); ctx.lineTo(ax - nx * k, ay - ny * k); ctx.closePath(); ctx.fill(); // it fills from its root as the blow nears
}
function ring(ctx, q, s) { const k = q.total > 0 ? 1 - q.warn / q.total : 1, x = (q.x + .5) * s, y = (q.y + .72) * s, r = q.r * s;
  ctx.fillStyle = rp(DANGER, .24 + .2 * k); ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = EDGE; ctx.lineWidth = Math.max(3, s * .13); ctx.stroke(); ctx.strokeStyle = rp(DANGER, .95); ctx.lineWidth = Math.max(1.5, s * .07); ctx.stroke();
  ctx.fillStyle = rp(DANGER, .35); ctx.beginPath(); ctx.ellipse(x, y, r * k, r * .6 * k, 0, 0, TAU); ctx.fill(); }
function arc(ctx, q, s) { const k = q.total > 0 ? 1 - q.warn / q.total : 1, x = (q.x + .5) * s, y = (q.y + .72) * s, r = q.r * s;
  ctx.fillStyle = rp(DANGER, .26 + .24 * k); ctx.beginPath(); ctx.moveTo(x, y); ctx.arc(x, y, r, q.a - q.r2, q.a + q.r2); ctx.closePath(); ctx.fill(); ctx.strokeStyle = EDGE; ctx.lineWidth = Math.max(3, s * .12); ctx.stroke(); ctx.strokeStyle = rp(DANGER, .95); ctx.lineWidth = Math.max(1.5, s * .06); ctx.stroke(); }
const QP = { x: 0, y: 0, z: 0 };
export function drawLynxGround(ctx, e, s, now, opts = {}) {
  if (!isLynx(e) || !e.lnxFx || e.dead) return false; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, Fx = e.lnxFx; ctx.save(); ctx.lineCap = "round";
  for (const q of Fx.marks) { if (!q.on) continue; if (q.kind === "lane") lane(ctx, q, s); else if (q.kind === "ring") ring(ctx, q, s); else if (q.kind === "arc") arc(ctx, q, s); }
  // the streak behind a dash, a pounce or the drill: white, fading
  let prev = null; for (let i = 0; i < Fx.streak.length; i++) { const q = Fx.streak[(Fx.head + i) % Fx.streak.length]; if (!q.on) { prev = null; continue; } if (prev) { const a = clamp01(1 - q.t / .4) * V.streakAlpha; ctx.strokeStyle = rp(WHITE, a); ctx.lineWidth = s * .3 * a; ctx.beginPath(); ctx.moveTo((prev.x + .5) * s, (prev.y + .5) * s); ctx.lineTo((q.x + .5) * s, (q.y + .5) * s); ctx.stroke(); ctx.strokeStyle = rp(VIO, a * .8); ctx.lineWidth = s * .08 * a; ctx.stroke(); } prev = q; }
  // the quills: each a bright head on a curving trail, from its back out and round to the ring
  const R = e.lnxRun?.d, tx = Number(R?.cx) || e.x, ty = Number(R?.cy) || e.y;
  for (const u of Fx.quills) { if (!u.on || u.done) continue; const n = V.quillTrail, t1 = u.t, t0 = Math.max(0, t1 - .35);
    ctx.strokeStyle = rp(VIO, .75); ctx.lineWidth = Math.max(1.5, s * .07); ctx.beginPath();
    for (let i = 0; i <= n; i++) { const tt = t0 + (t1 - t0) * i / n; quillAt(u, tx, ty, tt, QP); const X = (QP.x + .5) * s, Y = (QP.y + .72 - QP.z * V.lift) * s; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); } ctx.stroke();
    quillAt(u, tx, ty, t1, QP); const X = (QP.x + .5) * s, Y = (QP.y + .72 - QP.z * V.lift) * s; ctx.fillStyle = rp(GLOW, 1); ctx.beginPath(); ctx.arc(X, Y, s * .1, 0, TAU); ctx.fill(); ctx.fillStyle = rp(VIO, .4); ctx.beginPath(); ctx.arc(X, Y, s * .22, 0, TAU); ctx.fill(); }
  // Starfall's meteors: each a marked spot filling, and a violet streak falling onto it
  for (const m of Fx.meteors) { if (!m.on) continue; const x = (m.x + .5) * s, y = (m.y + .72) * s, r = LYNX.burrow.meteorRadius * s;
    if (!m.fell) { const k = clamp01(m.t / (m.total || 1)); ctx.fillStyle = rp(DANGER, .22 + .2 * k); ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = EDGE; ctx.lineWidth = Math.max(3, s * .1); ctx.stroke(); ctx.strokeStyle = rp(DANGER, .95); ctx.lineWidth = Math.max(1.5, s * .05); ctx.stroke();
      ctx.fillStyle = rp(DANGER, .4); ctx.beginPath(); ctx.ellipse(x, y, r * k, r * .6 * k, 0, 0, TAU); ctx.fill();
      const left = (m.total || 1) - m.t; if (left < .5) { const h = left / .5 * 7 * s; ctx.strokeStyle = rp(VIO, .8); ctx.lineWidth = s * .16; ctx.beginPath(); ctx.moveTo(x + h * .35, y - h); ctx.lineTo(x + h * .35 * .2, y - h * .2); ctx.stroke(); ctx.fillStyle = rp(GLOW, 1); ctx.beginPath(); ctx.arc(x + h * .35 * .2, y - h * .2, s * .16, 0, TAU); ctx.fill(); } } }
  // bursts: 1 dust and stone, 2 a violet flash, 3 a meteor's or the landing's impact, 4 the breath's scorch, 5 a claw's slash
  for (const q of Fx.bursts) { if (!q.on) continue; const k = clamp01(q.t / (q.total || 1)), x = (q.x + .5) * s, y = (q.y + .72) * s;
    if (q.kind === 1) { ctx.fillStyle = rp(DIRT, .7 * (1 - k)); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + .2, rr = q.r * s * (.3 + k); ctx.beginPath(); ctx.arc(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .55 - Math.sin(k * Math.PI) * s * .4, Math.max(1.5, s * .1 * (1 - k)), 0, TAU); ctx.fill(); } }
    else if (q.kind === 2) { ctx.strokeStyle = rp(VIO, .9 * (1 - k)); ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.ellipse(x, y, q.r * s * (.4 + k), q.r * s * .6 * (.4 + k), 0, 0, TAU); ctx.stroke(); }
    else if (q.kind === 3) { ctx.fillStyle = rp(GLOW, .7 * (1 - k)); ctx.beginPath(); ctx.ellipse(x, y, q.r * s * (.6 + .6 * k), q.r * s * .6 * (.6 + .6 * k), 0, 0, TAU); ctx.fill(); ctx.strokeStyle = rp(VIO, .9 * (1 - k)); ctx.lineWidth = Math.max(2, s * .1); ctx.stroke(); }
    else if (q.kind === 4) { const ca = Math.cos(q.a), sa = Math.sin(q.a); ctx.strokeStyle = rp(VIO, .35 * (1 - k)); ctx.lineWidth = s * LYNX.breath.half * 1.4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + ca * q.r * s, y + sa * q.r * s); ctx.stroke(); }
    else { ctx.strokeStyle = rp(WHITE, .95 * (1 - k)); ctx.lineWidth = Math.max(1.5, s * .06); for (let i = -1; i <= 1; i++) { const a0 = q.a - .7 + i * .12, r0 = q.r * s * (.8 + i * .08); ctx.beginPath(); ctx.arc(x, y - s * .3, r0, a0, a0 + 1.4 * Math.min(1, k * 3)); ctx.stroke(); } } }
  ctx.restore(); return true;
}
// Starquill, its Echo: the quills from her converging on the foe (game._starquill, lumen-lynx-hooks.ts).
export function drawStarquill(ctx, S, s, quiet = false) {
  if (!S || !(S.t > 0)) return; const k = clamp01(1 - S.t / .45), x0 = (S.x0 + .5) * s, y0 = (S.y0 + .45) * s, x1 = (S.x1 + .5) * s, y1 = (S.y1 + .45) * s, dx = x1 - x0, dy = y1 - y0, n = 5;
  ctx.save(); ctx.lineCap = "round";
  for (let i = 0; i < n; i++) { const side = (i / (n - 1) - .5) * 2, cx = (x0 + x1) / 2 - dy * .45 * side, cy = (y0 + y1) / 2 + dx * .45 * side - s * .8, u = quiet ? 1 : k, a = 1 - u, b = 2 * a * u, c = u * u, X = a * a * x0 + b * cx + c * x1, Y = a * a * y0 + b * cy + c * y1;
    ctx.strokeStyle = rp(VIO, .7); ctx.lineWidth = Math.max(1, s * .05); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx, cy, X, Y); ctx.stroke(); ctx.fillStyle = rp(GLOW, 1); ctx.beginPath(); ctx.arc(X, Y, s * .08, 0, TAU); ctx.fill(); }
  ctx.restore();
}
