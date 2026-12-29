// Lumenlynx in the Standard View (2026-12-29): a lean white cat-lizard seen from the side, nose to its facing: long cat legs with
// white claws, pearl scale on the flanks, a wedge of a head whose skull sweeps back into a flat frill (white, a violet band at its rim),
// a soft violet mane of rounded tufts down its spine, violet star-freckles across the shoulders, and a long tail banded violet toward a fan
// of violet quills. Its afterimages are the same shape in a translucent violet. Its drill (Tim, 2026-12-29: never turn a whole body over
// for a spin) is a dedicated form: the body is put away and a violet whirl, a cone of spiral bands, drives point first with a white
// streak behind it. Under the ground it is a violet ripple and a mound; in the sky, nothing but its growing shadow.
// On the ground (drawLynxGround): its lanes, rings and arcs (violet-pink, filling as the blow nears), the quills' trails curving in to
// their ring, Starfall's meteors falling onto their marks, its bursts and its streak; and Starquill's quills (drawStarquill).
// Drawing only; nothing here feeds back into the game. Colour strings are precomputed; nothing is allocated per frame.
import { LYNX, LYNX_VIEW, isLynx } from "./lumen-lynx.ts";
import { quillAt } from "./lumen-lynx-moves.ts";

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
const BODY_P = Object.freeze({ white: A.white, shade: A.shade, deep: A.deep, outline: A.outline, violet: A.violet, violetDeep: A.violetDeep, violetLit: A.violetLit, img: false });
const IMG_P = Object.freeze({ white: A.img, shade: A.imgDeep, deep: A.imgDeep, outline: A.imgDeep, violet: A.imgLit, violetDeep: A.imgDeep, violetLit: A.imgLit, img: true });

// ---------------------------------------------------------------- the body (side view; lx forward, ly up, in tiles)
let CX = 0, CY = 0, DX = 1, SC = 1;
const px = (lx) => CX + DX * lx * SC, py = (ly) => CY - ly * SC;
function blob(ctx, lx, ly, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(px(lx), py(ly), rx * SC, ry * SC, rot * DX, 0, TAU); }
// One leg: hip, knee, paw (tiles); `w` its width at the hip; white claws at the paw.
function leg(ctx, hx, hy, kx, ky, fx, fy, w, P) {
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  ctx.strokeStyle = P.outline; ctx.lineWidth = (w + .06) * SC; ctx.beginPath(); ctx.moveTo(px(hx), py(hy)); ctx.lineTo(px(kx), py(ky)); ctx.lineTo(px(fx), py(fy)); ctx.stroke();
  ctx.strokeStyle = P.white; ctx.lineWidth = w * SC; ctx.stroke();
  ctx.strokeStyle = P.shade; ctx.lineWidth = w * .35 * SC; ctx.beginPath(); ctx.moveTo(px(kx), py(ky)); ctx.lineTo(px(fx), py(fy)); ctx.stroke();
  ctx.fillStyle = P.white; blob(ctx, fx + .06, fy + .03, .13, .07); ctx.fill();
  if (!P.img) { ctx.strokeStyle = A.claw; ctx.lineWidth = Math.max(1, .025 * SC); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(px(fx + .1 + i * .03), py(fy + .02)); ctx.lineTo(px(fx + .2 + i * .03), py(fy - .03)); ctx.stroke(); } }
}
// A pose for one frame (a few numbers, reused).
const POSE = { crouch: 0, lift: 0, head: 0, jaw: 0, rake: 0, bristle: 0, glow: 0, eyes: 0, stride: 0, tail: 0, roar: 0 };
function poseOf(e, t, quiet) {
  const act = e.lnxAct || "prowl", k = clamp01(Number(e.lnxK) || 0);
  POSE.crouch = act === "crouch" || act === "dig" ? .22 : act === "rake" ? .08 : act === "quills" ? .1 : 0;
  POSE.lift = Math.max(0, Number(e.lnxAir) || 0); POSE.head = act === "roar" ? .35 : act === "breath" || act === "gaze" ? .08 : act === "dig" ? -.3 : 0;
  POSE.jaw = act === "breath" ? .2 + .3 * clamp01(Number(e.lnxMouth) || 0) : act === "roar" ? .45 : act === "rake" ? .15 : 0;
  POSE.rake = act === "rake" || act === "erupt" ? Math.sin(Math.min(1, k * 1.2) * Math.PI) : 0; POSE.bristle = act === "quills" ? .5 + .5 * k : 0;
  POSE.glow = clamp01(Number(e.lnxGlow) || 0); POSE.eyes = clamp01(Number(e.lnxEyes) || 0);
  const moving = act === "prowl" || act === "dash" || act === "roar"; POSE.stride = quiet ? 0 : (Number(e.lnxGait) || 0) * 2.4; POSE.tail = quiet ? 0 : Math.sin(t * 2.2) * (moving ? .12 : .06);
  if (!moving) POSE.stride = 0; return POSE;
}
// The whole beast, from its rump to its nose. `alpha` already set on ctx.
function drawBody(ctx, P, Q, t, quiet) {
  const c = Q.crouch, by = 1 - c, sw = Q.stride;
  // shadow is drawn by the caller; far legs first, darker
  const fl = (ph) => Math.sin(sw + ph) * .28, up = (ph) => Math.max(0, Math.cos(sw + ph)) * .12;
  ctx.globalAlpha *= .85; leg(ctx, -.85, .78 * by, -.95 + fl(Math.PI) * .6, .42 * by, -.9 + fl(Math.PI), up(Math.PI), .15, P === BODY_P ? DIM : P); leg(ctx, .55, .8 * by, .62 + fl(0) * .5, .42, .58 + fl(0) + Q.rake * .2, up(0), .13, P === BODY_P ? DIM : P); ctx.globalAlpha /= .85;
  // the tail: a long S rising behind, banded violet toward its fan of quills
  const tw = Q.tail; ctx.lineCap = "round";
  const tx0 = -1.05, ty0 = .9 * by, tx1 = -1.9, ty1 = .75 * by + tw, tx2 = -2.3, ty2 = 1.5 + tw * 2, tx3 = -2.05, ty3 = 2 + tw * 1.5;
  ctx.strokeStyle = P.outline; ctx.lineWidth = .2 * SC; ctx.beginPath(); ctx.moveTo(px(tx0), py(ty0)); ctx.bezierCurveTo(px(tx1), py(ty1), px(tx2), py(ty2), px(tx3), py(ty3)); ctx.stroke();
  ctx.strokeStyle = P.white; ctx.lineWidth = .14 * SC; ctx.stroke();
  ctx.strokeStyle = P.violet; ctx.lineWidth = .15 * SC; ctx.beginPath(); ctx.moveTo(px(-2.22), py(1.25 + tw * 1.6)); ctx.bezierCurveTo(px(-2.32), py(1.6 + tw * 2), px(-2.25), py(1.85 + tw * 1.8), px(tx3), py(ty3)); ctx.stroke();
  // its fan of quills: soft violet tufts round the tip
  for (let i = 0; i < 6; i++) { const a = -.4 + i * .3 + tw, x = tx3 + Math.cos(Math.PI / 2 + a * DX) * .3 * DX, y = ty3 + Math.sin(Math.PI / 2 + a) * .32; ctx.fillStyle = i % 2 ? P.violet : P.violetDeep; ctx.beginPath(); ctx.moveTo(px(tx3 - .06), py(ty3)); ctx.quadraticCurveTo(px((tx3 + x) / 2 + .06), py((ty3 + y) / 2 + .06), px(x), py(y)); ctx.quadraticCurveTo(px((tx3 + x) / 2 - .06), py((ty3 + y) / 2 - .02), px(tx3 + .06), py(ty3)); ctx.fill(); }
  // the trunk: a lean cat's body, deep chest, tucked waist, round haunch
  ctx.fillStyle = P.outline; ctx.beginPath(); ctx.moveTo(px(-1.2), py(.82 * by)); ctx.quadraticCurveTo(px(-1.15), py(1.12 * by), px(-.75), py(1.08 * by)); ctx.quadraticCurveTo(px(-.1), py(.98 * by), px(.55), py(1.14 * by)); ctx.quadraticCurveTo(px(.95), py(1.12 * by), px(.92), py(.72 * by));
  ctx.quadraticCurveTo(px(.7), py(.42 * by), px(.25), py(.55 * by)); ctx.quadraticCurveTo(px(-.3), py(.6 * by), px(-.75), py(.5 * by)); ctx.quadraticCurveTo(px(-1.25), py(.5 * by), px(-1.2), py(.82 * by)); ctx.closePath(); ctx.fill();
  ctx.save(); ctx.translate(px(0), py(.8 * by)); ctx.scale(.94, .9); ctx.translate(-px(0), -py(.8 * by)); ctx.fillStyle = P.white; ctx.fill(); ctx.restore();
  ctx.fillStyle = P.shade; blob(ctx, -.2, .62 * by, .7, .1); ctx.fill(); // its underside in shade
  if (!P.img) { ctx.fillStyle = A.pearl; for (let i = 0; i < 7; i++) { blob(ctx, -.7 + i * .2, .78 * by + (i % 2) * .05, .07, .045); ctx.fill(); } } // pearl scale along the flank
  // the haunch and the shoulder masses
  ctx.fillStyle = P.white; blob(ctx, -.82, .86 * by, .34, .3); ctx.fill(); blob(ctx, .55, .9 * by, .3, .27); ctx.fill();
  ctx.strokeStyle = P.shade; ctx.lineWidth = Math.max(1, .03 * SC); blob(ctx, -.82, .86 * by, .34, .3); ctx.stroke();
  // star-freckles across the shoulder (they light before the quills)
  for (let i = 0; i < 5; i++) { const fx = .35 + (i % 3) * .14, fy = (.92 + (i >> 1) * .08) * by, g = Q.glow; ctx.fillStyle = g > .05 ? rp(GLOW, .5 + .5 * g) : P.violetLit; ctx.beginPath(); ctx.arc(px(fx), py(fy), (.035 + .04 * g) * SC, 0, TAU); ctx.fill();
    if (g > .05) { ctx.fillStyle = rp(VIO, .35 * g); ctx.beginPath(); ctx.arc(px(fx), py(fy), (.1 + .12 * g) * SC, 0, TAU); ctx.fill(); } }
  // the near legs
  leg(ctx, -.8, .8 * by, -.68 + fl(0) * .6, .42 * by, -.7 + fl(0), up(0), .17, P);
  const rk = Q.rake; leg(ctx, .62, .82 * by, .78 + fl(Math.PI) * .5 + rk * .35, .45 + rk * .3, .74 + fl(Math.PI) + rk * .7, up(Math.PI) + rk * .45, .15, P);
  // the neck and the mane: soft rounded violet tufts from the nape down the spine
  const hx = .98, hy = (1.25 + Q.head) * by + Q.head * c;
  ctx.fillStyle = P.white; ctx.beginPath(); ctx.moveTo(px(.55), py(1.1 * by)); ctx.quadraticCurveTo(px(.9), py(hy + .1), px(hx + .2), py(hy)); ctx.lineTo(px(hx + .1), py(hy - .32)); ctx.quadraticCurveTo(px(.85), py(.8 * by), px(.7), py(.72 * by)); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 9; i++) { const u = i / 8, x = .95 - u * 2.05, y = (1.12 - .1 * Math.sin(u * Math.PI)) * by + (i === 0 ? hy - 1.12 * by - .05 : 0) * (1 - u), h = (.22 - .1 * u) * (1 + Q.bristle * .5), wv = quiet ? 0 : .03 * Math.sin(t * 3 + i);
    ctx.fillStyle = i % 2 ? P.violet : P.violetDeep; ctx.beginPath(); ctx.moveTo(px(x + .12), py(y - .02)); ctx.quadraticCurveTo(px(x + .05 + wv), py(y + h * 1.1), px(x - .08 + wv), py(y + h)); ctx.quadraticCurveTo(px(x - .1), py(y + h * .4), px(x - .14), py(y - .02)); ctx.fill(); }
  // the head: a wedge, the skull sweeping back into a flat frill, white to a violet rim
  const sx = hx + .05, sy = hy;
  ctx.fillStyle = P.white; ctx.beginPath(); ctx.moveTo(px(sx - .1), py(sy + .12)); ctx.lineTo(px(sx - .62), py(sy + .52)); ctx.quadraticCurveTo(px(sx - .55), py(sy + .2), px(sx - .42), py(sy - .1)); ctx.closePath(); ctx.fill();
  ctx.fillStyle = P.violet; ctx.beginPath(); ctx.moveTo(px(sx - .5), py(sy + .42)); ctx.lineTo(px(sx - .62), py(sy + .52)); ctx.quadraticCurveTo(px(sx - .56), py(sy + .2), px(sx - .44), py(sy - .08)); ctx.lineTo(px(sx - .38), py(sy + .05)); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = P.violetLit; ctx.lineWidth = Math.max(1, .02 * SC); for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(px(sx - .12), py(sy + .06)); ctx.lineTo(px(sx - .5 + i * .02), py(sy + .38 - i * .18)); ctx.stroke(); } // ribs in the frill
  // skull and snout (the jaw opens under it)
  const j = Q.jaw;
  ctx.fillStyle = P.outline; ctx.beginPath(); ctx.moveTo(px(sx - .2), py(sy + .2)); ctx.quadraticCurveTo(px(sx + .25), py(sy + .24), px(sx + .62), py(sy - .05)); ctx.lineTo(px(sx + .6), py(sy - .14)); ctx.quadraticCurveTo(px(sx + .2), py(sy - .2), px(sx - .2), py(sy - .22)); ctx.closePath(); ctx.fill();
  ctx.fillStyle = P.white; ctx.beginPath(); ctx.moveTo(px(sx - .17), py(sy + .17)); ctx.quadraticCurveTo(px(sx + .24), py(sy + .2), px(sx + .58), py(sy - .06)); ctx.lineTo(px(sx + .56), py(sy - .12)); ctx.quadraticCurveTo(px(sx + .2), py(sy - .17), px(sx - .17), py(sy - .19)); ctx.closePath(); ctx.fill();
  // the lower jaw
  ctx.fillStyle = j > .05 && !P.img ? A.mouth : P.shade; ctx.beginPath(); ctx.moveTo(px(sx - .1), py(sy - .16)); ctx.lineTo(px(sx + .52), py(sy - .14 - j * .3)); ctx.lineTo(px(sx + .45), py(sy - .24 - j * .32)); ctx.quadraticCurveTo(px(sx + .1), py(sy - .3 - j * .1), px(sx - .12), py(sy - .24)); ctx.closePath(); ctx.fill();
  if (j > .05) { ctx.fillStyle = P.white; ctx.beginPath(); ctx.moveTo(px(sx - .1), py(sy - .24 - j * .02)); ctx.lineTo(px(sx + .45), py(sy - .24 - j * .32)); ctx.lineTo(px(sx + .43), py(sy - .3 - j * .32)); ctx.quadraticCurveTo(px(sx + .1), py(sy - .34 - j * .1), px(sx - .1), py(sy - .3)); ctx.closePath(); ctx.fill(); }
  // the eye: violet, slit-pupilled; bright when it gazes
  const ex = sx + .2, ey = sy + .04, eg = Q.eyes;
  if (eg > .05) { ctx.fillStyle = rp(VIO, .45 * eg); ctx.beginPath(); ctx.arc(px(ex), py(ey), (.1 + .14 * eg) * SC, 0, TAU); ctx.fill(); }
  ctx.fillStyle = eg > .05 ? A.glow : P.img ? P.violetLit : A.eye; blob(ctx, ex, ey, .075, .05, -.25); ctx.fill();
  if (!P.img) { ctx.fillStyle = A.pupil; blob(ctx, ex + .015, ey, .014, .042); ctx.fill(); }
  ctx.strokeStyle = P.deep; ctx.lineWidth = Math.max(1, .02 * SC); ctx.beginPath(); ctx.moveTo(px(sx + .5), py(sy - .02)); ctx.lineTo(px(sx + .56), py(sy - .03)); ctx.stroke(); // its nostril
}
const DIM = Object.freeze({ ...BODY_P, white: A.shade });

// ---------------------------------------------------------------- the drill form (no turned body: a whirl with a streak behind)
function drawDrill(ctx, x, y, a, k, t, quiet) {
  const L = V.drill * SC * (.4 + .6 * k), R = V.drillR * SC * (.5 + .5 * k), ca = Math.cos(a), sa = Math.sin(a), nx = -sa, ny = ca, tipx = x + ca * L * .65, tipy = y + sa * L * .65, bx = x - ca * L * .35, by = y - sa * L * .35;
  // the white streak behind
  ctx.fillStyle = rp(WHITE, .55 * k); ctx.beginPath(); ctx.moveTo(bx + nx * R * .9, by + ny * R * .9); ctx.lineTo(bx - ca * L * 1.1, by - sa * L * 1.1); ctx.lineTo(bx - nx * R * .9, by - ny * R * .9); ctx.closePath(); ctx.fill();
  // the cone
  ctx.fillStyle = A.violetDeep; ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.lineTo(bx + nx * R, by + ny * R); ctx.quadraticCurveTo(bx - ca * R * .5, by - sa * R * .5, bx - nx * R, by - ny * R); ctx.closePath(); ctx.fill();
  // spiral bands sliding toward the tip (the whirl: the bands move, the beast's body is never turned over)
  const ph = quiet ? 0 : (t * 4) % 1; ctx.strokeStyle = A.violetLit; ctx.lineWidth = Math.max(1.5, R * .18); ctx.lineCap = "round";
  for (let i = 0; i < 5; i++) { const u = ((i + ph) / 5), w = R * (1 - u), cx = bx + (tipx - bx) * u, cy = by + (tipy - by) * u, d = w * .9;
    ctx.beginPath(); ctx.moveTo(cx + nx * d, cy + ny * d); ctx.quadraticCurveTo(cx + ca * w * .6, cy + sa * w * .6, cx - nx * d + ca * w * .5, cy - ny * d + sa * w * .5); ctx.stroke(); }
  ctx.strokeStyle = A.glow; ctx.lineWidth = Math.max(1, R * .08); ctx.beginPath(); ctx.moveTo(tipx, tipy); ctx.lineTo(bx + nx * R * .5, by + ny * R * .5); ctx.stroke();
  // whirling wisps round its base
  ctx.strokeStyle = rp(VIO, .7 * k); ctx.lineWidth = Math.max(1, R * .1); for (let i = 0; i < 3; i++) { const q = (quiet ? i / 3 : (t * 3 + i / 3) % 1) * TAU; ctx.beginPath(); ctx.ellipse(bx, by, R * 1.15, R * .45, a + Math.PI / 2, q, q + 1.4); ctx.stroke(); }
}

// ---------------------------------------------------------------- one Lumenlynx (renderer.ts, the actors pass)
export function drawLynx(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isLynx(e)) return false;
  const quiet = !!(pres?.reduceMotion || pres?.safeMode), t = quiet ? 0 : now / 1000, f = Number.isFinite(e.lnxFaceA) ? e.lnxFaceA : (e.facingX < 0 ? Math.PI : 0);
  const hide = clamp01(Number(e.lnxHide) || 0), drill = clamp01(Number(e.lnxDrill) || 0), lift = Math.max(0, Number(e.lnxAir) || 0), gx = (e.x + .5) * s + ox * s, gy = (e.y + .72) * s + oy * s;
  ctx.save();
  // its afterimages first (behind it)
  const Fx = e.lnxFx; if (Fx?.images) for (const I of Fx.images) { if (!I.on || !(I.alpha > .02)) continue; SC = s * V.scale; CX = (I.x + .5) * s; CY = (I.y + .72) * s; DX = Math.cos(I.face) < 0 ? -1 : 1;
    ctx.globalAlpha = .55 * I.alpha * (quiet ? 1 : .85 + .15 * Math.sin(t * 14)); const Q = poseOf(e, t, quiet); Q.crouch = 0; Q.rake = I.step === 2 ? .8 : 0; Q.stride = 0; drawBody(ctx, IMG_P, Q, t, quiet); }
  // the shadow (it shrinks as it rises; under the ground none)
  const shK = 1 / (1 + lift * .35); ctx.globalAlpha = .3 * (1 - hide * .8) * shK + (e.lnxAct === "land" ? .25 * clamp01(Number(e.lnxK) || 0) : 0); ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(gx, gy, s * 1.3 * shK, s * .32 * shK, 0, 0, TAU); ctx.fill();
  // under the ground: a violet ripple and a mound where it runs
  if (hide > .05 && lift < .5) { ctx.globalAlpha = hide; ctx.fillStyle = rp(DIRT, .85); ctx.beginPath(); ctx.ellipse(gx, gy - s * .05, s * .55, s * .22, 0, Math.PI, TAU); ctx.fill();
    ctx.strokeStyle = rp(VIO, .8); ctx.lineWidth = Math.max(1.5, s * .05); const r = quiet ? .5 : (t * 2.5) % 1; ctx.beginPath(); ctx.ellipse(gx, gy, s * (.4 + r * .8), s * (.16 + r * .3), 0, 0, TAU); ctx.stroke(); }
  const body = (1 - hide) * (1 - drill), alpha = e.dead ? 1 : 1;
  if (body > .02) { SC = s * V.scale; CX = gx; CY = gy - lift * V.lift * s; DX = Math.cos(f) < 0 ? -1 : 1; ctx.globalAlpha = body * alpha; drawBody(ctx, BODY_P, poseOf(e, t, quiet), t, quiet); }
  if (drill > .02 && hide < .5) { ctx.globalAlpha = 1; drawDrill(ctx, gx, gy - s * .45, f, drill, t, quiet); }
  // its beams: two thin ones from its eyes, or the great one from its mouth (aiming: a faint line; firing: the beam)
  if (e.lnxBeam && !e.dead) { const on = clamp01(Number(e.lnxBeamOn) || 0), x0 = (Number(e.lnxBeamX) + .5) * s, y0 = (Number(e.lnxBeamY) + .72) * s - s * V.mouth, two = e.lnxBeam === 1;
    for (let i = 0; i < (two ? 2 : 1); i++) { const a = i ? e.lnxBeamB : e.lnxBeamA, L = (two ? LYNX.gaze.length : LYNX.breath.length) * s, x1 = x0 + Math.cos(a) * L, y1 = y0 + Math.sin(a) * L + s * V.mouth;
      if (on < .5) { ctx.globalAlpha = .7; ctx.strokeStyle = rp(DANGER, .8); ctx.lineWidth = Math.max(1, s * .03); ctx.setLineDash(DASH); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.setLineDash(NO_DASH); continue; }
      const wdt = (two ? LYNX.gaze.half * 1.4 : LYNX.breath.half * 2) * s, fl = quiet ? 1 : .85 + .15 * Math.sin(t * 40 + i);
      ctx.globalAlpha = 1; ctx.lineCap = "round"; ctx.strokeStyle = rp(VIO, .5); ctx.lineWidth = wdt * 1.1 * fl; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = rp(GLOW, .9); ctx.lineWidth = wdt * .7 * fl; ctx.stroke(); ctx.strokeStyle = "#ffffff"; ctx.lineWidth = wdt * .25; ctx.stroke(); } }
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
