// Lumenlynx in the Standard View (2026-12-29): a lean white cat-lizard seen from the side, nose to its facing: long cat legs with
// white claws, pearl scale on the flanks, a wedge of a head whose skull sweeps back into a flat frill (white, a violet band at its rim),
// a soft violet mane of rounded tufts down its spine, violet star-freckles across the shoulders, and a long tail banded violet toward a fan
// of violet quills. Its afterimages are the same shape in a translucent violet. Its drill (Tim, 2026-12-29: never turn a whole body over
// for a spin) is a dedicated form: the body is put away and a violet whirl, a cone of spiral bands, drives point first with a white
// streak behind it. Under the ground it is a violet ripple and a mound; in the sky, nothing but its growing shadow.
// On the ground (drawLynxGround): its lanes, rings and arcs (violet-pink, filling as the blow nears), the quills' trails curving in to
// their ring, Starfall's meteors falling onto their marks, its bursts and its streak; and Starquill's quills (drawStarquill).
// Drawing only; nothing here feeds back into the game. Colour strings are precomputed; nothing is allocated per frame.
import { LYNX, LYNX_VIEW, isLynx } from "./lumen-lynx.js?v=r1524-731c23e63e73";
import { quillAt } from "./lumen-lynx-moves.js?v=r1524-731c23e63e73";

const TAU = Math.PI * 2, V = LYNX_VIEW;
// An original palette: a white body with cool grey shading and pearl scale, violet fur, a pale violet glow.
export const LYNX_ART = Object.freeze({
  white: "#f3f1f8", shade: "#c9c5d8", deep: "#8f89a6", outline: "#2a2238", pearl: "#e2dcf4", belly: "#ffffff",
  violet: "#8a5cd6", violetDeep: "#55339a", violetLit: "#b994ff", glow: "#e6d6ff", eye: "#c8a6ff", pupil: "#2a1450", claw: "#fbfaff", mouth: "#3b2060",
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
// One creature, not parts: every piece is laid twice, first all the outlines (thick, dark), then all the fills in draw order (far legs,
// tail, frill, body, mane, near legs, head details), so a fill covers the outline wherever two pieces overlap and only the silhouette's
// outer edge is drawn: the legs root into the body through their thigh and shoulder masses, the frill grows out from under the skull,
// the mane rides the spine's own line and the tail flows out of the haunch. Its topline is one sampled curve (TOP) that the body's
// outline, the mane's base and the frill's root all follow. Shading: one light (upper left), a belly and flank shade clipped to the body.
let CX = 0, CY = 0, DX = 1, SC = 1;
const px = (lx) => CX + DX * lx * SC, py = (ly) => CY - ly * SC;
function blob(ctx, lx, ly, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(px(lx), py(ly), Math.max(.1, rx * SC), Math.max(.1, ry * SC), rot * DX, 0, TAU); }
// The pose for one frame (numbers, reused; nothing allocated).
const POSE = { crouch: 0, head: 0, jaw: 0, rake: 0, bristle: 0, glow: 0, eyes: 0, stride: 0, moving: 0, sway: 0, bob: 0, t: 0, tuck: 0, pitch: 0 };
function poseOf(e, t, quiet) {
  const act = e.lnxAct || "prowl", k = clamp01(Number(e.lnxK) || 0), air = Math.max(0, Number(e.lnxAir) || 0), Q = POSE;
  Q.crouch = act === "crouch" ? .2 : act === "dig" ? .24 : act === "quills" ? .1 + .06 * k : act === "rake" ? .06 : act === "roar" ? -.04 : 0;
  Q.head = act === "roar" ? .3 : act === "breath" ? .05 - .1 * clamp01(Number(e.lnxMouth) || 0) : act === "gaze" ? .08 : act === "dig" ? -.34 : act === "crouch" ? -.1 : 0;
  Q.jaw = act === "breath" ? .15 + .55 * clamp01(Number(e.lnxMouth) || 0) : act === "roar" ? .7 : act === "rake" || act === "erupt" ? .3 : 0;
  Q.rake = act === "rake" || act === "erupt" ? Math.sin(Math.min(1, k * 1.2) * Math.PI) : 0; Q.bristle = act === "quills" ? .4 + .6 * k : act === "roar" ? .5 : 0;
  Q.glow = clamp01(Number(e.lnxGlow) || 0); Q.eyes = clamp01(Number(e.lnxEyes) || 0);
  Q.moving = act === "prowl" || act === "dash" || act === "roar" ? 1 : 0; Q.stride = quiet || !Q.moving ? 0 : (Number(e.lnxGait) || 0) * 2.4;
  Q.tuck = air > .3 || act === "pounce" ? clamp01(air / 1.2) : 0; Q.pitch = act === "rise" ? .5 : act === "land" ? -.35 : act === "dig" ? -.3 : 0;
  Q.t = quiet ? 0 : t; Q.sway = quiet ? 0 : Math.sin(t * 2.1) * (Q.moving ? .1 : .05); // the tail's and the mane's lagging sway
  Q.bob = Q.moving && !quiet ? Math.abs(Math.sin(Q.stride)) * .035 : 0; return Q;
}
// The topline (rump to skull) as TOPN points, sampled each draw into TOP (x, y pairs); `b` the body's height factor, `h` the head's lift.
const TOPN = 13, TOP = new Float64Array(TOPN * 2), TOPK = Object.freeze([[-1.15, 1.06], [-.72, 1.15], [-.2, 1.08], [.3, 1.14], [.58, 1.24], [.8, 1.36], [1.0, 1.5]]);
function topline(b, h) {
  for (let i = 0; i < TOPN; i++) { const u = i / (TOPN - 1) * (TOPK.length - 1), j = Math.min(TOPK.length - 2, Math.floor(u)), f = u - j, s = f * f * (3 - 2 * f), a = TOPK[j], c = TOPK[j + 1];
    const neck = clamp01((a[0] + (c[0] - a[0]) * s - .45) / .55); TOP[i * 2] = a[0] + (c[0] - a[0]) * s; TOP[i * 2 + 1] = (a[1] + (c[1] - a[1]) * s) * b + h * neck * neck; }
}
// The body's silhouette (rump, back, neck crest, skull, snout, jaw, throat, chest, belly, haunch) as one path.
function bodyPath(ctx, Q) {
  const b = 1 - Q.crouch, h = Q.head + Q.bob * -.6; ctx.beginPath(); ctx.moveTo(px(-1.28), py(.86 * b));
  ctx.quadraticCurveTo(px(-1.33), py(1.02 * b), px(TOP[0]), py(TOP[1]));
  for (let i = 1; i < TOPN; i++) ctx.lineTo(px(TOP[i * 2]), py(TOP[i * 2 + 1]));
  // the skull: a broad wedge, forehead to a long snout; the jaw line back to the throat
  ctx.quadraticCurveTo(px(1.2), py(1.64 + h), px(1.44), py(1.52 + h)); ctx.quadraticCurveTo(px(1.66), py(1.42 + h), px(1.9), py(1.27 + h));
  ctx.quadraticCurveTo(px(1.95), py(1.19 + h), px(1.84), py(1.16 + h)); ctx.lineTo(px(1.32), py(1.14 + h));
  ctx.quadraticCurveTo(px(1.08), py(1.1 + h * .8), px(.98), py(.98 * b + h * .4)); // the throat
  ctx.quadraticCurveTo(px(.9), py(.72 * b), px(.7), py(.66 * b)); // the chest
  ctx.quadraticCurveTo(px(.35), py(.58 * b), px(-.05), py(.68 * b)); ctx.quadraticCurveTo(px(-.4), py(.76 * b), px(-.62), py(.72 * b)); // a tucked waist
  ctx.quadraticCurveTo(px(-1.05), py(.64 * b), px(-1.28), py(.86 * b)); ctx.closePath();
}
// A tapered limb as one filled path: three joints (x, y) with widths; `paw` a rounded foot at the end.
function limbPath(ctx, ax, ay, bx, by, cx, cy, dx, dy, wa, wb, wc) {
  const n = (x0, y0, x1, y1) => { const vx = x1 - x0, vy = y1 - y0, m = Math.sqrt(vx * vx + vy * vy) || 1; LN.x = -vy / m; LN.y = vx / m; return LN; };
  let N = n(ax, ay, bx, by); const a1x = ax + N.x * wa, a1y = ay + N.y * wa, a2x = ax - N.x * wa, a2y = ay - N.y * wa;
  N = n(ax, ay, cx, cy); const b1x = bx + N.x * wb, b1y = by + N.y * wb, b2x = bx - N.x * wb, b2y = by - N.y * wb;
  N = n(bx, by, dx, dy); const c1x = cx + N.x * wc, c1y = cy + N.y * wc, c2x = cx - N.x * wc, c2y = cy - N.y * wc;
  ctx.beginPath(); ctx.moveTo(px(a1x), py(a1y)); ctx.quadraticCurveTo(px(b1x), py(b1y), px((b1x + c1x) / 2), py((b1y + c1y) / 2)); ctx.lineTo(px(c1x), py(c1y));
  ctx.quadraticCurveTo(px(dx + .1), py(dy + .1), px(dx + .14), py(dy)); ctx.lineTo(px(dx - .1), py(dy)); // the paw, flat on the ground, toes forward
  ctx.lineTo(px(c2x), py(c2y)); ctx.quadraticCurveTo(px(b2x), py(b2y), px(a2x), py(a2y)); ctx.closePath();
}
const LN = { x: 0, y: 0 };
// The legs' joints this frame: [hipX, hipY, kneeX, kneeY, lowX, lowY, pawX, pawY] for far hind, far fore, near hind, near fore.
const LEGJ = new Float64Array(32);
function legJoints(Q) {
  const b = 1 - Q.crouch, tk = Q.tuck;
  for (let k = 0; k < 4; k++) { const fore = k % 2 === 1, near = k >= 2, ph = Q.stride + (k === 0 || k === 3 ? Math.PI : 0), sw = Math.sin(ph) * .3 * Q.moving, up = Math.max(0, Math.cos(ph)) * .13 * Q.moving, o = k * 8;
    const hx = fore ? .6 : -.86, hy = (fore ? 1.0 : .98) * b; let pxx = hx + (fore ? .08 : .04) + sw, pyy = up, rk = near && fore ? Q.rake : 0;
    pxx += rk * .7; pyy += rk * .5; if (tk > 0) { pxx = hx + (fore ? .45 : -.5) * tk + (1 - tk) * (pxx - hx); pyy = (1 - tk) * pyy + tk * (hy - .45); }
    const kx = fore ? hx + .02 + (pxx - hx) * .35 - .05 : hx + .2 + (pxx - hx) * .4, ky = hy - (hy - pyy) * .42, lx = fore ? pxx - .03 : pxx - .16 - .1 * (1 - tk), ly = pyy + (hy - pyy) * .22;
    LEGJ[o] = hx; LEGJ[o + 1] = hy; LEGJ[o + 2] = kx; LEGJ[o + 3] = ky; LEGJ[o + 4] = lx; LEGJ[o + 5] = ly; LEGJ[o + 6] = pxx; LEGJ[o + 7] = pyy; }
}
const legPath = (ctx, k) => { const o = k * 8, fore = k % 2 === 1; limbPath(ctx, LEGJ[o], LEGJ[o + 1], LEGJ[o + 2], LEGJ[o + 3], LEGJ[o + 4], LEGJ[o + 5], LEGJ[o + 6], LEGJ[o + 7], fore ? .24 : .3, fore ? .12 : .14, .085); };
// The tail: a centreline (TAIL, TAILN points) out of the haunch, an S that rises to the flourish; its tapered outline.
const TAILN = 12, TAIL = new Float64Array(TAILN * 2);
function tailLine(Q) {
  const b = 1 - Q.crouch, sw = Q.sway, x0 = -1.12, y0 = 1.0 * b, c1x = -1.85, c1y = .74 * b + sw * .3, c2x = -2.45, c2y = 1.5 + sw, x3 = -2.12 + sw * .4, y3 = 2.08 + sw * .6 - Q.tuck * .3;
  for (let i = 0; i < TAILN; i++) { const u = i / (TAILN - 1), a = 1 - u; TAIL[i * 2] = a * a * a * x0 + 3 * a * a * u * c1x + 3 * a * u * u * c2x + u * u * u * x3; TAIL[i * 2 + 1] = a * a * a * y0 + 3 * a * a * u * c1y + 3 * a * u * u * c2y + u * u * u * y3; }
}
function tailPath(ctx, from = 0) {
  const w = (i) => .19 - .13 * i / (TAILN - 1); ctx.beginPath();
  for (let side = 0; side < 2; side++) for (let j = 0; j < TAILN - from; j++) { const i = side ? TAILN - 1 - j : from + j, i0 = Math.max(0, i - 1), i1 = Math.min(TAILN - 1, i + 1), vx = TAIL[i1 * 2] - TAIL[i0 * 2], vy = TAIL[i1 * 2 + 1] - TAIL[i0 * 2 + 1], m = Math.sqrt(vx * vx + vy * vy) || 1, sg = side ? -1 : 1;
    const x = TAIL[i * 2] - vy / m * w(i) * sg, y = TAIL[i * 2 + 1] + vx / m * w(i) * sg; if (side === 0 && j === 0) ctx.moveTo(px(x), py(y)); else ctx.lineTo(px(x), py(y)); }
  ctx.closePath();
}
// The flourish: a fan of fur-tipped quills out of the tail's end, following the tail's last direction.
function flourish(ctx, P, Q, fill) {
  const i = TAILN - 1, ex = TAIL[i * 2], ey = TAIL[i * 2 + 1], dx = ex - TAIL[(i - 2) * 2], dy = ey - TAIL[(i - 2) * 2 + 1], base = Math.atan2(dy, dx);
  for (let f = 0; f < 7; f++) { const a = base + (f / 6 - .5) * 2.2 + (Q.t ? .06 * Math.sin(Q.t * 3 + f) : 0), L = .36 + .1 * (f % 2), tx = ex + Math.cos(a) * L, ty = ey + Math.sin(a) * L, nx = -Math.sin(a) * .07, ny = Math.cos(a) * .07;
    ctx.beginPath(); ctx.moveTo(px(ex - nx), py(ey - ny)); ctx.quadraticCurveTo(px(ex + Math.cos(a) * L * .5 + nx * 1.6), py(ey + Math.sin(a) * L * .5 + ny * 1.6), px(tx), py(ty));
    ctx.quadraticCurveTo(px(ex + Math.cos(a) * L * .5 - nx * .4), py(ey + Math.sin(a) * L * .5 - ny * .4), px(ex + nx), py(ey + ny)); ctx.closePath();
    if (fill) { ctx.fillStyle = f % 2 ? P.violet : P.violetDeep; ctx.fill(); } else ctx.stroke(); }
}
// The frill: a flat fan swept back from the back of the skull, four pointed rays with scalloped webs between them, violet toward its rim
// and white at its root (`inner`: the white root fan, `inner` of the way out). FR holds the root and the ray tips for its ribs.
function frillPath(ctx, Q, inner) {
  const h = Q.head + Q.bob * -.6, rx = 1.24, ry = 1.47 + h, sp = 1 + Q.bristle * .2, k = inner || 1;
  ctx.beginPath(); ctx.moveTo(px(rx + .08), py(ry - .1));
  for (let r = 0; r < 4; r++) { const a = 3.08 - r * .34 + (Q.t ? .03 * Math.sin(Q.t * 2.4 - r) : 0), L = (.66 + .07 * (r === 1 || r === 2 ? 1 : 0)) * sp * k, tx = rx + Math.cos(a) * L, ty = ry + Math.sin(a) * L;
    if (r) { const pa = a + .21, pl = L * .7; ctx.quadraticCurveTo(px(rx + Math.cos(pa) * pl), py(ry + Math.sin(pa) * pl), px(tx), py(ty)); } else ctx.lineTo(px(tx), py(ty));
    if (!inner) { FR[2 + r * 2] = tx; FR[3 + r * 2] = ty; } }
  ctx.lineTo(px(rx + .1), py(ry + .08)); ctx.closePath(); if (!inner) { FR[0] = rx; FR[1] = ry; }
}
const FR = new Float64Array(10);
// The mane: a strip of soft violet tufts riding the topline from the nape to the rump, each tuft leaning back; drawn on the spine.
function manePath(ctx, Q, lift) {
  const n = TOPN - 2; ctx.beginPath(); ctx.moveTo(px(TOP[(n) * 2] + .05), py(TOP[n * 2 + 1] - .06));
  for (let i = n; i >= 1; i--) { const x = TOP[i * 2], y = TOP[i * 2 + 1], u = i / n, hgt = (.1 + .16 * u) * (1 + Q.bristle * .6) * lift, wv = Q.t ? .03 * Math.sin(Q.t * 3.2 - i * .7) + Q.sway * .1 * (1 - u) : 0;
    const nx = TOP[(i - 1) * 2], ny = TOP[(i - 1) * 2 + 1]; ctx.quadraticCurveTo(px(x - .05 + wv), py(y + hgt * 1.1), px((x + nx) / 2 - .06 + wv), py((y + ny) / 2 + hgt * .45)); }
  ctx.lineTo(px(TOP[2] - .05), py(TOP[3] - .04));
  for (let i = 1; i <= n; i++) ctx.lineTo(px(TOP[i * 2]), py(TOP[i * 2 + 1] - .07)); ctx.closePath();
}
function drawBody(ctx, P, Q, t, quiet) {
  const b = 1 - Q.crouch, h = Q.head + Q.bob * -.6; topline(b, h); legJoints(Q); tailLine(Q);
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  // ---- the outline pass: every piece's edge, thick and dark (the fills below cover it wherever pieces overlap)
  ctx.strokeStyle = P.outline; ctx.lineWidth = Math.max(2, .07 * SC);
  legPath(ctx, 0); ctx.stroke(); legPath(ctx, 1); ctx.stroke(); tailPath(ctx); ctx.stroke(); flourish(ctx, P, Q, false); frillPath(ctx, Q, 0); ctx.stroke();
  if (Q.jaw > .05) { jawPath(ctx, Q); ctx.stroke(); }
  bodyPath(ctx, Q); ctx.stroke(); manePath(ctx, Q, 1); ctx.stroke(); legPath(ctx, 2); ctx.stroke(); legPath(ctx, 3); ctx.stroke();
  // ---- the fills, back to front
  ctx.fillStyle = P.far; legPath(ctx, 0); ctx.fill(); legPath(ctx, 1); ctx.fill(); // the far legs, in shade
  ctx.fillStyle = P.white; tailPath(ctx); ctx.fill(); ctx.fillStyle = P.violet; tailPath(ctx, 7); ctx.fill(); // the tail, violet toward its end
  if (!P.img) { ctx.fillStyle = P.violetDeep; tailPath(ctx, 9); ctx.fill(); }
  flourish(ctx, P, Q, true);
  ctx.fillStyle = P.violet; frillPath(ctx, Q, 0); ctx.fill(); ctx.fillStyle = P.white; frillPath(ctx, Q, .48); ctx.fill(); // the frill: violet out to its rim, white at its root
  ctx.strokeStyle = P.violetLit; ctx.lineWidth = Math.max(1, .022 * SC); for (let r = 1; r <= 4; r++) { ctx.beginPath(); ctx.moveTo(px(FR[0]), py(FR[1])); ctx.lineTo(px(FR[r * 2]), py(FR[r * 2 + 1])); ctx.stroke(); }
  if (Q.jaw > .05) { ctx.fillStyle = A.mouth; mouthPath(ctx, Q); ctx.fill(); ctx.fillStyle = P.belly; jawPath(ctx, Q); ctx.fill(); }
  ctx.fillStyle = P.white; bodyPath(ctx, Q); ctx.fill();
  // shading, clipped to the body: the belly and flank in the ramp's shade, a light along the back, pearl scale, the shoulder freckles
  ctx.save(); bodyPath(ctx, Q); ctx.clip();
  ctx.fillStyle = P.belly; blob(ctx, .05, .58 * b, 1.25, .2); ctx.fill(); blob(ctx, 1.2, 1.1 + h * .8, .35, .09); ctx.fill(); // belly, and the throat under the jaw
  if (!P.img) { ctx.fillStyle = A.pearl; for (let i = 0; i < 8; i++) { blob(ctx, -.75 + i * .19, .86 * b + (i % 2) * .05, .065, .04); ctx.fill(); } }
  ctx.strokeStyle = P.shade; ctx.lineWidth = Math.max(1, .035 * SC); ctx.beginPath(); ctx.arc(px(-.85), py(1.0 * b), .32 * SC, Math.PI * .55, Math.PI * 1.35); ctx.stroke(); // the haunch's curve
  ctx.strokeStyle = P.shade; ctx.globalAlpha *= .6; ctx.lineWidth = .16 * SC; ctx.beginPath(); for (let i = 1; i < TOPN; i++) { const x = TOP[i * 2], y = TOP[i * 2 + 1] - .1; if (i === 1) ctx.moveTo(px(x), py(y)); else ctx.lineTo(px(x), py(y)); } ctx.stroke(); ctx.globalAlpha /= .6; // the mane's shadow on the back
  ctx.restore();
  for (let i = 0; i < 6; i++) { const fx = .3 + (i % 3) * .13, fy = (1.04 + (i >> 1) * .06) * b + (i % 2) * .03, g = Q.glow; if (g > .05) { ctx.fillStyle = rp(VIO, .3 * g); blob(ctx, fx, fy, .1 + .1 * g, .1 + .1 * g); ctx.fill(); }
    ctx.fillStyle = g > .05 ? rp(GLOW, .6 + .4 * g) : P.violetLit; blob(ctx, fx, fy, .032 + .03 * g, .032 + .03 * g); ctx.fill(); } // the star-freckles (they light before the quills)
  // the mane on the spine: deep violet, a lighter crest, its tips catching the freckles' light
  ctx.fillStyle = P.violetDeep; manePath(ctx, Q, 1); ctx.fill(); ctx.fillStyle = P.violet; manePath(ctx, Q, .72); ctx.fill();
  if (Q.glow > .05) { ctx.fillStyle = rp(GLOW, .45 * Q.glow); manePath(ctx, Q, .4); ctx.fill(); }
  // the near legs: shoulder and thigh masses over the body, no seam
  ctx.fillStyle = P.white; legPath(ctx, 2); ctx.fill(); legPath(ctx, 3); ctx.fill();
  ctx.fillStyle = P.belly; for (let k = 2; k < 4; k++) { const o = k * 8; blob(ctx, (LEGJ[o + 4] + LEGJ[o + 6]) / 2 + .02, (LEGJ[o + 5] + LEGJ[o + 7]) / 2, .05, .1); ctx.fill(); }
  if (!P.img) { ctx.strokeStyle = A.claw; ctx.lineWidth = Math.max(1, .028 * SC); for (let k = 0; k < 4; k++) { const o = k * 8; for (let c = 0; c < 3; c++) { const x = LEGJ[o + 6] + .1 + c * .035, y = LEGJ[o + 7]; ctx.beginPath(); ctx.moveTo(px(x), py(y + .03)); ctx.lineTo(px(x + .07), py(y - .02)); ctx.stroke(); } } }
  // the head's details: a brow ridge, the slit eye (bright when it gazes), the nostril, the lip line
  const ex = 1.5, ey = 1.39 + h, eg = Q.eyes;
  if (eg > .05) { ctx.fillStyle = rp(VIO, .45 * eg); blob(ctx, ex, ey, .14 + .12 * eg, .14 + .12 * eg); ctx.fill(); }
  ctx.strokeStyle = P.shade; ctx.lineWidth = Math.max(1, .03 * SC); ctx.beginPath(); ctx.moveTo(px(ex - .14), py(ey + .09)); ctx.quadraticCurveTo(px(ex), py(ey + .14), px(ex + .14), py(ey + .06)); ctx.stroke();
  ctx.fillStyle = eg > .05 ? A.glow : P.img ? P.violetLit : A.eye; blob(ctx, ex, ey, .075, .048, -.2); ctx.fill();
  if (!P.img) { ctx.fillStyle = A.pupil; blob(ctx, ex + .012, ey, .014, .04); ctx.fill(); }
  ctx.strokeStyle = P.deep; ctx.lineWidth = Math.max(1, .022 * SC); ctx.beginPath(); ctx.moveTo(px(1.34), py(1.16 + h)); ctx.lineTo(px(1.82), py(1.18 + h)); ctx.stroke(); // the lip line
  ctx.fillStyle = P.deep; blob(ctx, 1.84, 1.26 + h, .024, .017); ctx.fill();
}
// The lower jaw (hinged under the eye) and the mouth between it and the snout, when it opens.
function jawPath(ctx, Q) { const h = Q.head + Q.bob * -.6, j = Q.jaw, hx = 1.24, hy = 1.15 + h, a = -.12 - j * .55, L = .6, tx = hx + Math.cos(a) * L, ty = hy + Math.sin(a) * L;
  ctx.beginPath(); ctx.moveTo(px(hx - .05), py(hy + .02)); ctx.lineTo(px(tx), py(ty + .02)); ctx.quadraticCurveTo(px(tx + .03), py(ty - .05), px(tx - .05), py(ty - .07)); ctx.quadraticCurveTo(px(hx + .1), py(hy - .14 - j * .1), px(hx - .08), py(hy - .08)); ctx.closePath(); }
function mouthPath(ctx, Q) { const h = Q.head + Q.bob * -.6, j = Q.jaw, hx = 1.24, hy = 1.15 + h, a = -.12 - j * .55, tx = hx + Math.cos(a) * .58, ty = hy + Math.sin(a) * .58;
  ctx.beginPath(); ctx.moveTo(px(hx - .04), py(hy)); ctx.lineTo(px(1.86), py(1.17 + h)); ctx.lineTo(px(tx), py(ty + .03)); ctx.closePath(); }
const DIM = BODY_P;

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
    const mx = CX + DX * (two ? 1.5 : 1.9) * SC, my = CY - (two ? 1.39 + hy : 1.2 + hy) * SC;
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
