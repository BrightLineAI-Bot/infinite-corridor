// The Joka in the Standard View: an upright reptile titan seen from above and in front, as every walking beast is drawn (height lifted
// up the screen at KAIJU_VIEW.lift of a tile per tile). From its pose contract only (kaiju-moves.ts; never timing): two column legs that
// step with its gait, a heavy leaning body banded with rust-red belly scutes, a long tail dragging behind it with a rake of white barbs at
// its end, a staggered double row of white bone tines hooked back down its spine and tail, two forged-iron spears standing back from its
// shoulders with forge-glowing roots, short clawed arms, and a low head with ember eyes and an amber ploughshare horn. Its beam, the arc
// between its spears and its held hand are drawn with it.
// Drawn as one creature (the six cohesion passes, 2026-12-29; KAIJU_LOOK): tail, trunk, shoulders, throat and skull are one inked
// silhouette shaded by one top-lit ramp that every hide part shares; the limbs, tines, spears and horn root into it (see KAIJU_LOOK).
// On the ground (drawKaijuGround): each mark (the lanes, the cones, the slam's circle, the zaps' rings, the tail's arc), the scorches and
// the burning furrows, the bolts and the crescent, the bursts (impacts, shock rings, sparks, the tremor's rings) and the tremor's dust.
// Under her (drawTitanTread): Titan Tread's rings and dust, its Echo. Drawing only; nothing here feeds back into the game. Colour strings are
// precomputed (alpha by globalAlpha); the pose's points are one preallocated array written each draw; nothing allocated per frame.
import { KAIJU, KAIJU_VIEW, KAIJU_ART, TITAN_TREAD, isKaiju } from "./kaiju.js?v=r1527-8d2eab02c0ab";

const TAU = Math.PI * 2, U = KAIJU, V = KAIJU_VIEW, A = KAIJU_ART;
const DANGER = Object.freeze({ fill: "rgba(255,96,40,.16)", strong: "rgba(255,96,40,.34)", edge: "rgba(255,150,80,.85)", arc: "rgba(150,210,255,.3)", arcEdge: "rgba(190,232,255,.9)" });
const clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
const hyp = (x, y) => Math.sqrt(x * x + y * y); // (no Math.hypot in a draw: V8 boxes its arguments)
let S_ = 32, OX = 0, OY = 0; const SX = { x: 0, y: 0 };
function scr(x, y, z) { SX.x = (x + .5) * S_ + OX; SX.y = (y + .5 - z * V.lift) * S_ + OY; return SX; }
// The body's frame this draw: its place, facing (f), right (r), the scale.
const B = { x: 0, y: 0, cf: 1, sf: 0, k: 1 };
// A point in its frame (f forward, r right, z up, tiles) to the screen.
function at(f, r, z) { return scr(B.x + (B.cf * f - B.sf * r) * B.k, B.y + (B.sf * f + B.cf * r) * B.k, z * B.k); }
// A stroke from one body point to another, `w` tiles wide.
const P0 = { x: 0, y: 0 };
function seg(ctx, f0, r0, z0, f1, r1, z1, w, col) { const a = at(f0, r0, z0); P0.x = a.x; P0.y = a.y; const b = at(f1, r1, z1); ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, w * S_ * B.k); ctx.beginPath(); ctx.moveTo(P0.x, P0.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
function dot(ctx, f, r, z, rad, col) { const a = at(f, r, z); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(a.x, a.y, Math.max(.8, rad * S_ * B.k), 0, TAU); ctx.fill(); }

// ---------------------------------------------------------------- its build: one silhouette (the six cohesion passes, 2026-12-29)
// Tim: "the pieces must not look disjointed". The tail, hips, trunk, shoulders, throat and skull are ONE outline (KAIJU_LOOK.spine: the
// half-widths along its spine, tail tip to snout), inked once and shaded by one ramp (`ramp`, top-lit), which every hide part shares;
// the belly scutes run as one band down its underside from the throat into the tail; the tines grow from the ridge along the same
// spine (their roots tucked under the hide unless their face is turned to the eye); the spears rise from hide sockets on the shoulders;
// the horn sits on a keratin base along the snout's ridge; each limb is one inked shape from its haunch or shoulder mass to its claws.
// Presentation only (tiles at the view's scale; colours are KAIJU_ART's).
export const KAIJU_LOOK = Object.freeze({
  ink: "#060907", outline: .05,
  spine: Object.freeze({ tailTip: .1, tailRoot: .6, hip: .9, belly: .95, chest: .78, throat: .6, skull: .43, snout: .26, jowl: .36, shoulder: .46 }),
  thigh: Object.freeze([1.1, .66]), shin: Object.freeze([.64, .5]), foot: Object.freeze([.5, .3]), arm: Object.freeze([.6, .32, .24]),
  tine: Object.freeze({ back: .68, tail: .44, base: .44, rows: .14 }), horn: Object.freeze({ base: .2 }), barb: .66, spear: Object.freeze({ root: .42, socket: .34, glow: .3 }),
  belly: Object.freeze({ off: .42, width: .62, seams: 15 }),
  eye: Object.freeze([0, .8, 1]), // the eye's direction in the world (y toward the viewer, z up): a face turned along it is seen
  hold: Object.freeze({ f: KAIJU.radius + .25, z: 1.35 }), // the held Wayfarer's place (kaiju-moves.ts carries her radius + .25 ahead) and her shoulders' height
  jawFront: .35, eyeR: .075, // the jaw drawn over the throat when the face is turned to the eye this much; the ember eyes' radius
  front: .55, // a tine or spear root is drawn over the hide when its face is turned to the eye at least this much
  // the walk's and the blows' weight (tiles): the hips' sway over the planted foot, the chest's roll into a shoulder charge and its
  // counter-turn against the tail's swing, the head's share of each and how much of the walk's bob it soaks up, the hop's full tuck
  motion: Object.freeze({ sway: .09, lean: .28, leanHip: .1, leanHead: .4, counter: .14, counterHead: .32, steady: .35, tuckAt: 1 }),
  ramp: Object.freeze(["#4a6a4c", "#2c3d30", "#1f2a22", "#0a0f0b"]), // the shared light: top-lit moss to near-black underneath
  sheen: "#2f4834", rim: "#4f7150", rimOff: .09, rimW: .07, scuteLit: "#a84e32", // the ridge's sheen and rim, the scutes' light (opaque: no stacked alpha at the joints)
});
const L = KAIJU_LOOK, EYE_N = Math.sqrt(L.eye[1] * L.eye[1] + L.eye[2] * L.eye[2]);
// How much a face with the body-frame normal (nf, nr, nz) is turned to the eye (-1 away .. 1 square on).
function seen(nf, nr, nz) { const wy = B.sf * nf + B.cf * nr; return (wy * L.eye[1] + nz * L.eye[2]) / EYE_N; }

// ---------------------------------------------------------------- the pose's points (preallocated, written each draw)
const TN = 8; // tail joints
const TAIL = new Float64Array(TN * 3);
const J = { hipZ: 0, chestF: 0, chestZ: 0, headF: 0, headZ: 0, pitch: 0, walk: 0, gait: 0, jaw: 0, hipR: 0, chestR: 0, headR: 0, tuck: 0 };
function pose(e, t, quiet) {
  const crouch = clamp01(Number(e.kjCrouch) || 0), head = Math.max(-.5, Math.min(1, Number(e.kjHead) || 0)), walk = clamp01(Number(e.kjWalk) || 0), lean = Number(e.kjLean) || 0;
  const breathe = quiet ? 0 : Math.sin(t * 1.6) * .04, bob = quiet ? 0 : walk * Math.abs(Math.sin((Number(e.kjGait) || 0) * Math.PI)) * .08;
  J.walk = walk; J.gait = (Number(e.kjGait) || 0) * Math.PI; J.jaw = clamp01(Number(e.kjJaw) || 0);
  J.hipZ = 1.75 - crouch * .45 - bob; J.chestF = .55 + Math.abs(lean) * .25 + head * .25; J.chestZ = 3.05 - crouch * .55 - bob + breathe - head * .3;
  J.headF = 1.05 + head * .6 + Math.abs(lean) * .1; J.headZ = 4.15 - crouch * .6 - bob * L.motion.steady + breathe - head * 1.35; J.pitch = head;
  // the tail: from the hip back, dragging to the ground; swung by a whip, swaying as it walks
  const sweep = Math.max(-1, Math.min(1, Number(e.kjTail) || 0)), M = L.motion;
  // weight: the hips sway over the planted foot, the chest rolls into a shoulder charge and counter-turns against the tail's swing, the
  // head follows the chest but holds steadier (KAIJU_LOOK.motion); the feet stay where they are planted
  const sway = quiet ? 0 : walk * M.sway * Math.sin(J.gait); J.hipR = sway + lean * M.leanHip; J.chestR = sway * .7 + lean * M.lean - sweep * M.counter; J.headR = sway * .25 + lean * M.leanHead - sweep * M.counterHead;
  J.tuck = Math.min(1, Math.max(0, Number(e.kjAir) || 0) / M.tuckAt);
  for (let i = 0; i < TN; i++) { const q = (i + 1) / TN, f = -.45 - q * V.tail, z = Math.max(.08, J.hipZ * .9 * Math.pow(1 - q, 1.6)), sway = (quiet ? 0 : Math.sin(t * 1.3 - i * .5) * .08 * q + walk * Math.sin(J.gait - i * .4) * .1 * q) + sweep * Math.sin(q * 1.4) * 2.2 * q;
    TAIL[i * 3] = f * Math.cos(sweep * q * .9) + 0; TAIL[i * 3 + 1] = sway + f * Math.sin(-sweep * q * .9) * .3; TAIL[i * 3 + 2] = z; }
}
// Slide the body's frame `d` tiles to its right (the chest's or the head's sway, for the parts drawn in its frame); slide back with -d.
function slide(d) { B.x -= B.sf * d * B.k; B.y += B.cf * d * B.k; }
// The spine, tail tip to snout: f, r, z, half-width (body frame), its screen point and half-width. SPI: the named joints' indices.
const NSP = TN + 6, SPI = Object.freeze({ hip: TN, belly: TN + 1, chest: TN + 2, throat: TN + 3, skull: TN + 4, snout: TN + 5 });
const SP = new Float64Array(NSP * 4), SPX = new Float64Array(NSP), SPY = new Float64Array(NSP), SPH = new Float64Array(NSP);
function setSp(i, f, r, z, h) { SP[i * 4] = f; SP[i * 4 + 1] = r; SP[i * 4 + 2] = z; SP[i * 4 + 3] = h; }
function spine() {
  const W = L.spine;
  for (let j = 0; j < TN; j++) { const i = TN - 1 - j, q = (i + 1) / TN; setSp(j, TAIL[i * 3], TAIL[i * 3 + 1] + J.hipR * (1 - q) * (1 - q), TAIL[i * 3 + 2], W.tailTip + (W.tailRoot - W.tailTip) * Math.pow(1 - q, .85)); }
  setSp(SPI.hip, -.3, J.hipR, J.hipZ, W.hip);
  setSp(SPI.belly, -.3 + (J.chestF + .3) * .45 + .12, (J.hipR + J.chestR) / 2, J.hipZ + (J.chestZ - J.hipZ) * .45, W.belly);
  setSp(SPI.chest, J.chestF, J.chestR, J.chestZ, W.chest);
  setSp(SPI.throat, J.chestF + (J.headF - J.chestF) * .42, (J.chestR + J.headR) / 2, J.chestZ + (J.headZ - J.chestZ) * .5 + .08, W.throat);
  setSp(SPI.skull, J.headF - .26, J.headR, J.headZ + .02, W.skull);
  setSp(SPI.snout, J.headF + .58, J.headR, J.headZ - .1, W.snout);
  for (let i = 0; i < NSP; i++) { const p = at(SP[i * 4], SP[i * 4 + 1], SP[i * 4 + 2]); SPX[i] = p.x; SPY[i] = p.y; SPH[i] = SP[i * 4 + 3] * S_ * B.k; }
}
// A spine point's unit tangent (toward the head) in the f-z plane, and so its back (TB) and belly (-TB) normals.
const TG = { f: 1, z: 0 };
function tangent(i) { const a = Math.max(0, i - 1), b = Math.min(NSP - 1, i + 1), df = SP[b * 4] - SP[a * 4], dz = SP[b * 4 + 2] - SP[a * 4 + 2], m = hyp(df, dz) || 1; TG.f = df / m; TG.z = dz / m; return TG; }

// ---------------------------------------------------------------- the shared shapes (one ink, one ramp)
// A capsule (a tapered limb or trunk piece) or a circle, as a subpath; all wind the same way, so a path of many is their union.
function capsule(ctx, x0, y0, h0, x1, y1, h1) {
  const dx = x1 - x0, dy = y1 - y0, m = hyp(dx, dy);
  if (m < 1e-3) { circle(ctx, x0, y0, Math.max(h0, h1)); return; }
  const nx = -dy / m, ny = dx / m, an = Math.atan2(dy, dx);
  ctx.moveTo(x0 + nx * h0, y0 + ny * h0); ctx.lineTo(x1 + nx * h1, y1 + ny * h1); ctx.arc(x1, y1, h1, an + Math.PI / 2, an - Math.PI / 2, true);
  ctx.lineTo(x0 - nx * h0, y0 - ny * h0); ctx.arc(x0, y0, h0, an - Math.PI / 2, an + Math.PI / 2, true); ctx.closePath();
}
function circle(ctx, x, y, h) { ctx.moveTo(x + h, y); ctx.arc(x, y, h, TAU, 0, true); ctx.closePath(); }
const Q0 = { x: 0, y: 0 };
function capsuleAt(ctx, f0, r0, z0, w0, f1, r1, z1, w1) { const a = at(f0, r0, z0); Q0.x = a.x; Q0.y = a.y; const b = at(f1, r1, z1); capsule(ctx, Q0.x, Q0.y, w0 * S_ * B.k / 2, b.x, b.y, w1 * S_ * B.k / 2); }
function circleAt(ctx, f, r, z, h) { const a = at(f, r, z); circle(ctx, a.x, a.y, h * S_ * B.k); }
// The ramp: one top-lit gradient (made once per canvas, in unit space) mapped onto this draw's height; every hide part fills with it.
const RAMPS = new WeakMap(); let RT = 0, RH = 1;
function rampOf(ctx) {
  let g = RAMPS.get(ctx); if (g !== undefined) return g;
  g = typeof ctx.createLinearGradient === "function" ? ctx.createLinearGradient(0, 0, 0, 1) : null;
  if (g && typeof g.addColorStop === "function") { g.addColorStop(0, L.ramp[0]); g.addColorStop(.32, L.ramp[1]); g.addColorStop(.62, L.ramp[2]); g.addColorStop(1, L.ramp[3]); } else g = null;
  RAMPS.set(ctx, g); return g;
}
// Ink the current path (its union's outline only: the ink is stroked first, the fill covers its inner half and every inner seam),
// then fill it with the ramp; `shade` darkens it (the far limbs, in the body's shadow).
// With `build` (the function that made the path, called as build(ctx, a, b, c)), a rim of the light inside its upper-left edge: the
// shape filled with the rim's colour, then its ramp filled again from the path made a little down and right, clipped to the shape, so
// only the upper-left sliver keeps the rim. (`build` leaves the path as it was made, so the shade after it darkens the whole shape.)
function hide(ctx, shade = 0, ink = true, build = null, a = 0, b = 0, c = 0) {
  if (ink) { ctx.lineWidth = Math.max(1.2, L.outline * 2 * S_ * B.k); ctx.strokeStyle = L.ink; ctx.stroke(); }
  if (build) { ctx.fillStyle = shade > 0 ? L.sheen : L.rim; ctx.fill(); ctx.save(); ctx.clip(); const d = L.rimOff * S_ * B.k; ctx.translate(d * .7, d); build(ctx, a, b, c); ramp(ctx); ctx.restore(); if (shade > 0) build(ctx, a, b, c); }
  else ramp(ctx);
  if (shade > 0) { const al = ctx.globalAlpha; ctx.globalAlpha = al * shade; ctx.fillStyle = L.ink; ctx.fill(); ctx.globalAlpha = al; }
}
function ramp(ctx) { const g = rampOf(ctx); if (g) { ctx.save(); ctx.translate(0, RT); ctx.scale(1, RH); ctx.fillStyle = g; ctx.fill(); ctx.restore(); } else { ctx.fillStyle = A.hide; ctx.fill(); } }
// A pointed or rounded spike from body point a (`w0` tiles wide) to b (`w1`); filled `col`, outlined `edge`.
function taper(ctx, f0, r0, z0, f1, r1, z1, w0, w1, col, edge = null, point = false) {
  const a = at(f0, r0, z0); Q0.x = a.x; Q0.y = a.y; const b = at(f1, r1, z1), x1 = b.x, y1 = b.y;
  const dx = x1 - Q0.x, dy = y1 - Q0.y, m = hyp(dx, dy) || 1, nx = -dy / m, ny = dx / m, h0 = w0 * S_ * B.k / 2, h1 = w1 * S_ * B.k / 2, an = Math.atan2(dy, dx);
  ctx.beginPath(); ctx.moveTo(Q0.x + nx * h0, Q0.y + ny * h0);
  if (point) ctx.lineTo(x1, y1); else { ctx.lineTo(x1 + nx * h1, y1 + ny * h1); ctx.arc(x1, y1, h1, an + Math.PI / 2, an - Math.PI / 2, true); }
  ctx.lineTo(Q0.x - nx * h0, Q0.y - ny * h0); ctx.arc(Q0.x, Q0.y, h0, an - Math.PI / 2, an + Math.PI / 2, true); ctx.closePath();
  ctx.fillStyle = col; ctx.fill(); if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = Math.max(1, S_ * .03 * B.k); ctx.stroke(); }
}

// ---------------------------------------------------------------- the body: one silhouette
// The trunk's path (hip to snout, the shoulder masses and the jowl that hides the jaw's hinge) and, with `tail`, the tail's.
function bodyPath(ctx, trunk, tail) {
  ctx.beginPath();
  if (tail) for (let i = 0; i < SPI.hip; i++) capsule(ctx, SPX[i], SPY[i], SPH[i], SPX[i + 1], SPY[i + 1], SPH[i + 1]);
  if (!trunk) return;
  for (let i = SPI.hip; i < SPI.snout; i++) capsule(ctx, SPX[i], SPY[i], SPH[i], SPX[i + 1], SPY[i + 1], SPH[i + 1]);
  const W = L.spine; for (let s = -1; s <= 1; s += 2) circleAt(ctx, J.chestF - .15, s * .48, J.chestZ + .02, W.shoulder);
  circleAt(ctx, J.headF - .02, 0, J.headZ - .16, W.jowl);
}
// Inside the silhouette (clipped): the light along its ridge, the belly's band of scutes from throat into the tail, their seams.
function bodyDetail(ctx, glow, from) {
  const k = S_ * B.k, Bl = L.belly;
  // the ridge's light: a moss sheen along the back, a rim over it
  ctx.lineCap = "round";
  for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? L.rim : L.sheen;
    for (let i = from; i < SPI.snout; i++) { const t0 = tangent(i), bf0 = -t0.z, bz0 = t0.f, o0 = (pass ? .78 : .5) * SP[i * 4 + 3], a = at(SP[i * 4] + bf0 * o0, SP[i * 4 + 1], SP[i * 4 + 2] + bz0 * o0), ax = a.x, ay = a.y;
      const t1 = tangent(i + 1), bf1 = -t1.z, bz1 = t1.f, o1 = (pass ? .78 : .5) * SP[i * 4 + 7], b = at(SP[i * 4 + 4] + bf1 * o1, SP[i * 4 + 5], SP[i * 4 + 6] + bz1 * o1);
      ctx.lineWidth = Math.max(1, (SP[i * 4 + 3] + SP[i * 4 + 7]) * (pass ? .1 : .42) * k); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(b.x, b.y); ctx.stroke(); } }
  // the belly band: from the throat down the chest and belly into the tail, narrowing as the spine does; dark seams across it
  const end = SPI.throat, start = Math.max(from, 2);
  for (let pass = 0; pass < 3; pass++) { ctx.strokeStyle = pass === 0 ? A.scuteDark : pass === 1 ? A.scute : L.scuteLit;
    for (let i = start; i < end; i++) { const w0 = band(i), w1 = band(i + 1); if (w0 <= .01 || w1 <= .01) continue;
      const a = bellyAt(i, pass === 2 ? -.22 : 0), ax = a.x, ay = a.y, b = bellyAt(i + 1, pass === 2 ? -.22 : 0);
      ctx.lineWidth = Math.max(1, (w0 + w1) / 2 * k * (pass === 0 ? 1 : pass === 1 ? .8 : .22)); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(b.x, b.y); ctx.stroke(); } }
  // the seams: across the band at even steps of its length (forge-lit as it charges its breath)
  ctx.strokeStyle = glow > .05 ? A.forge : A.scuteDark; ctx.lineWidth = Math.max(1, k * .045);
  for (let n = 0; n < Bl.seams; n++) { const u = start + (end - start) * (n + .5) / Bl.seams, i = Math.min(end - 1, Math.floor(u)), q = u - i, w = band(i) * (1 - q) + band(i + 1) * q; if (w <= .05) continue;
    const a = bellyAt(i, 0), ax = a.x, ay = a.y, b = bellyAt(i + 1, 0), bx = b.x, by = b.y, cx = ax + (bx - ax) * q, cy = ay + (by - ay) * q, dx = bx - ax, dy = by - ay, m = hyp(dx, dy) || 1, hw = w * k * .42;
    if (m < k * .12) continue; // end-on there: a seam across it would scribble
    ctx.beginPath(); ctx.moveTo(cx - dy / m * hw, cy + dx / m * hw); ctx.quadraticCurveTo(cx + dx / m * hw * .35, cy + dy / m * hw * .35, cx + dy / m * hw, cy - dx / m * hw); ctx.stroke(); }
  if (glow > .05) { const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * glow * .5; ctx.strokeStyle = A.ember;
    for (let i = SPI.hip; i < end; i++) { const a = bellyAt(i, 0), ax = a.x, ay = a.y, b = bellyAt(i + 1, 0); ctx.lineWidth = Math.max(1, (band(i) + band(i + 1)) * .3 * k); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(b.x, b.y); ctx.stroke(); }
    ctx.globalAlpha = a0; }
}
// The band's width at spine point i (tiles: narrower as the eye sees less of the underside there, none when it is turned away) and its
// centre line's screen point (`lift`: toward the ridge, a fraction of the half-width).
function band(i) { if (i < 2) return 0; const t = tangent(i), nf = t.z * .75, nz = -t.f * .75, v = Math.max(seen(nf, .66, nz), seen(nf, -.66, nz)), vb = clamp01((v + .45) / .45);
  return SP[i * 4 + 3] * L.belly.width * Math.min(1, (i - 1) / 3) * vb; }
function bellyAt(i, lift) { const t = tangent(i), nf = t.z, nz = -t.f, o = SP[i * 4 + 3] * (L.belly.off + lift); return at(SP[i * 4] + nf * o, SP[i * 4 + 1], SP[i * 4 + 2] + nz * o); }

// ---------------------------------------------------------------- the tines: a staggered double row grown from the ridge
// A tine at spine position u (a fractional spine index), `h` tall, on row `side`; drawn now if its face's turn to the eye is on the
// asked side of KAIJU_LOOK.front (`front`), so the ones behind the ridge go under the hide and the ones facing the eye over it.
const TP = { f: 0, r: 0, z: 0, h: 0, tf: 1, tz: 0 };
function spAt(u) { const i = Math.max(0, Math.min(NSP - 2, Math.floor(u))), q = u - i, o = i * 4;
  TP.f = SP[o] + (SP[o + 4] - SP[o]) * q; TP.r = SP[o + 1] + (SP[o + 5] - SP[o + 1]) * q; TP.z = SP[o + 2] + (SP[o + 6] - SP[o + 2]) * q; TP.h = SP[o + 3] + (SP[o + 7] - SP[o + 3]) * q;
  const df = SP[o + 4] - SP[o], dz = SP[o + 6] - SP[o + 2], m = hyp(df, dz) || 1; TP.tf = df / m; TP.tz = dz / m; return TP; }
function tines(ctx, front) {
  const T = L.tine, n = V.tines;
  for (let j = 0; j < n + TN - 2; j++) {
    const back = j < n, q = back ? j / (n - 1) : (j - n + 1) / (TN - 1), u = back ? SPI.throat - .2 - (SPI.throat - .2 - SPI.hip) * q : SPI.hip - (j - n + 1) * (SPI.hip - 1) / (TN - 1);
    const p = spAt(u), size = back ? T.back * (1 - .25 * q) : T.tail * (1 - .7 * q) + .06, side = j % 2 ? T.rows : -T.rows, bf = -p.tz, bz = p.tf;
    if ((seen(bf, 0, bz) >= L.front) !== front) continue;
    tine(ctx, p.f + bf * p.h * .72, p.r + side, p.z + bz * p.h * .72, p.tf, p.tz, size, front);
  }
}
// A tine: a sickle hook of bone from root (f, r, z) along the back normal, raked toward the tail; its root a dark socket when seen.
function tine(ctx, f, r, z, tf, tz, size, socket) {
  const bf = -tz, bz = tf, w = size * L.tine.base * .5, k = S_ * B.k, wr = w * .8; // its root is wide along the spine and a little across it
  const r0 = at(f + tf * w, r + wr, z + tz * w), x0 = r0.x, y0 = r0.y, r1 = at(f - tf * w, r - wr, z - tz * w), x1 = r1.x, y1 = r1.y;
  const tp = at(f + bf * size * .95 - tf * size * .55, r, z + bz * size * .95 - tz * size * .55), xt = tp.x, yt = tp.y;
  const c0 = at(f + bf * size * .62 + tf * size * .08, r, z + bz * size * .62 + tz * size * .08), cx0 = c0.x, cy0 = c0.y, c1 = at(f + bf * size * .32 - tf * size * .14, r, z + bz * size * .32 - tz * size * .14);
  if (socket) { ctx.fillStyle = L.ink; ctx.beginPath(); ctx.ellipse((x0 + x1) / 2, (y0 + y1) / 2, Math.max(1, hyp(x1 - x0, y1 - y0) * .6), Math.max(1, w * k * .45), Math.atan2(y1 - y0, x1 - x0), 0, TAU); ctx.fill(); }
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx0, cy0, xt, yt); ctx.quadraticCurveTo(c1.x, c1.y, x1, y1); ctx.closePath();
  ctx.fillStyle = A.bone; ctx.fill(); ctx.strokeStyle = A.boneShade; ctx.lineWidth = Math.max(.8, k * .025); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(xt, yt); ctx.quadraticCurveTo(c1.x, c1.y, x1, y1); ctx.lineTo((x0 + x1) / 2, (y0 + y1) / 2); ctx.closePath(); ctx.fillStyle = A.boneShade; ctx.fill();
}
// The rake: five barbs fanned from the tail's tip, their roots under its end.
function rake(ctx) {
  const f = SP[0], r = SP[1], z = SP[2], df = SP[0] - SP[4], dr = SP[1] - SP[5], base = Math.atan2(dr, df);
  for (let k = -2; k <= 2; k++) { const a = base + k * .34, len = L.barb * (1 - Math.abs(k) * .12), ef = f + Math.cos(a) * len, er = r + Math.sin(a) * len, ez = z + .1 + Math.abs(k) * .05;
    taper(ctx, f - Math.cos(a) * .08, r - Math.sin(a) * .08, z + .04, ef, er, ez, .2, 0, A.bone, A.boneShade, true); }
}

// ---------------------------------------------------------------- the limbs: each one inked shape from its mass to its claws
const LG = { r: 0, tf: 0, tz: 0, lift: 0 };
function legPath(ctx, side) {
  const phase = J.gait + (side > 0 ? 0 : Math.PI), stride = J.walk * .45, ff = Math.sin(phase) * stride, lift = Math.max(0, Math.cos(phase)) * J.walk * .3, r = side * .56;
  const tk = J.tuck, hf = -.15, hz = J.hipZ - .05, kf = .28 + ff * .5 + tk * .25, kz = .98 + lift + tk * .35, af = .06 + ff - tk * .15, az = .2 + lift + tk * .45, tf = .52 + ff - tk * .1, tz = .07 + lift + tk * .4;
  ctx.beginPath(); capsuleAt(ctx, hf, r * .9 + J.hipR, hz, L.thigh[0], kf, r * 1.1 + J.hipR * .5, kz, L.thigh[1]); capsuleAt(ctx, kf, r * 1.1, kz, L.shin[0], af, r * 1.15, az, L.shin[1]); capsuleAt(ctx, af - .1, r * 1.15, az - .04, L.foot[0], tf, r * 1.15, tz, L.foot[1]);
  LG.r = r; LG.tf = tf; LG.tz = tz; LG.lift = lift;
}
function leg(ctx, side, shade) {
  legPath(ctx, side); hide(ctx, shade, true, legPath, side); const r = LG.r, tf = LG.tf, tz = LG.tz, lift = LG.lift;
  for (let k = -1; k <= 1; k++) taper(ctx, tf - .02, r * 1.15 + k * .14, tz + .02, tf + .24, r * 1.15 + k * .18, .02 + lift, .1, 0, A.bone, A.boneShade, true); // white claws
}
const AR = { hf: 0, hr: 0, hz: 0 };
function armPath(ctx, side, reach, lift) {
  const r = side * .6, sf = J.chestF + .05, sz = J.chestZ - .25, ef0 = .85 + reach * .4 + (J.chestF - .55) * .6, ez0 = 2.4 + reach * .2 - (3.05 - J.chestZ) * .7, hf0 = ef0 + .15 + reach * .5, hz0 = 2.3 + reach * .35 - (3.05 - J.chestZ) * .7, hr0 = side * (.5 - reach * .25);
  // holding her, the hand closes where the game holds her (KAIJU_LOOK.hold: in front of it, at her shoulders), so she hangs in its claw
  const H = L.hold, hf = hf0 + (H.f - hf0) * lift, hz = hz0 + (H.z - hz0) * lift, hr = hr0 * (1 - lift), ef = ef0 + (hf - ef0) * .35 * lift, ez = ez0 + (hz + .4 - ez0) * .5 * lift;
  ctx.beginPath(); circleAt(ctx, sf - .05, r * .92, sz + .08, L.arm[0] * .5); capsuleAt(ctx, sf, r, sz, L.arm[0] * .8, ef, r * .95, ez, L.arm[1]); capsuleAt(ctx, ef, r * .95, ez, L.arm[1], hf, hr, hz, L.arm[2]);
  AR.hf = hf; AR.hr = hr; AR.hz = hz;
}
function arm(ctx, side, reach, lift, shade) {
  slide(J.chestR); armPath(ctx, side, reach, lift); hide(ctx, shade, true, armPath, side, reach, lift); const hf = AR.hf, hr = AR.hr, hz = AR.hz;
  for (let k = -1; k <= 1; k++) taper(ctx, hf + .04, hr + k * .07, hz, hf + .24, hr + k * .1, hz - .12, .07, 0, A.bone, A.boneShade, true);
  slide(-J.chestR);
}

// ---------------------------------------------------------------- the spears: forged iron risen from hide sockets on the shoulders
const TIPS = new Float64Array(4); // their tips on screen (the conduit's ends): left x, y, right x, y
function spearRoot(side) { return seen(-.35, side * .45, .82) >= L.front; }
function spear(ctx, side, arc, front) {
  const S = L.spear, rf = J.chestF - .32, r = side * .5, rz = J.chestZ + .32, tf = rf - 1.15, tr = side * 1.5, tz = rz + V.spear * .9;
  // its root: seen, a mound of hide on the shoulder with the forge's glow welling round the iron where it is driven in; unseen, the glow
  // alone, under the hide's edge
  if (front) { ctx.beginPath(); circleAt(ctx, rf + .05, r * .97, rz - .1, S.socket); hide(ctx, 0, false); }
  { const c = at(rf, r, rz), R = S.glow * S_ * B.k; ctx.fillStyle = A.forge; ctx.beginPath(); ctx.ellipse(c.x, c.y, R, R * .72, 0, 0, TAU); ctx.fill(); ctx.fillStyle = A.ember; ctx.beginPath(); ctx.ellipse(c.x, c.y - R * .1, R * .58, R * .4, 0, 0, TAU); ctx.fill(); }
  taper(ctx, rf, r, rz, tf, tr, tz, S.root, 0, A.iron, A.ironDark, true); // a forged spike: broad at its root, hammered to a point
  taper(ctx, rf - .02, r - side * .06, rz + .1, tf + .05, tr - side * .06, tz - .1, .08, 0, A.ironLit, null, true); // its lit edge
  for (let k = 1; k <= 2; k++) { const q = k * .28, bf = rf + (tf - rf) * q, br = r + (tr - r) * q, bz = rz + (tz - rz) * q, wq = S.root * (1 - q) + .06; taper(ctx, bf, br - side * wq * .5, bz, bf, br + side * wq * .5, bz + .05, .09, .09, A.ironDark); } // hammered bands
  const t = at(tf, tr, tz), o = side > 0 ? 2 : 0; TIPS[o] = t.x; TIPS[o + 1] = t.y;
  if (arc > .05) dot(ctx, tf, tr, tz, .1 + .12 * arc, A.arc);
}

// ---------------------------------------------------------------- the head: jaw under the skull, the horn on the snout's ridge
function jaw(ctx, glow) {
  const f = J.headF, z = J.headZ, jw = J.jaw;
  if (jw > .06) { const a = at(f - .2, 0, z - .14), ax = a.x, ay = a.y, b = at(f + .56, 0, z - .2), bx = b.x, by = b.y, c = at(f + .5, 0, z - .3 - jw * .5); // the mouth's dark
    ctx.fillStyle = "#2a0906"; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.lineTo(c.x, c.y); ctx.closePath(); ctx.fill();
    if (glow > .05) { const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * glow; dot(ctx, f + .3, 0, z - .22 - jw * .2, .1 + .14 * glow, A.fireCore); ctx.globalAlpha = a0; } }
  ctx.beginPath(); capsuleAt(ctx, f - .22, 0, z - .16, .5, f + .5, 0, z - .3 - jw * .5, .28); hide(ctx, .15);
  if (jw > .12) for (let i = 0; i < 3; i++) dot(ctx, f + .2 + i * .1, (i % 2 ? .07 : -.07), z - .18 - jw * (.16 + i * .1), .035, A.bone); // the lower teeth
}
function headDetail(ctx, facingAway) {
  const f = J.headF, z = J.headZ, jw = J.jaw;
  if (jw > .12) for (let i = 0; i < 3; i++) dot(ctx, f + .25 + i * .1, (i % 2 ? .08 : -.08), z - .3, .035, A.bone); // the upper teeth
  if (!facingAway) for (let s = -1; s <= 1; s += 2) { if (seen(.35, s * .9, .25) < -.05) continue; // a brow over each ember eye
    dot(ctx, f + .12, s * .22, z + .05, L.eyeR * 1.5, L.ink); dot(ctx, f + .13, s * .22, z + .05, L.eyeR, A.eye); dot(ctx, f + .14, s * .21, z + .07, L.eyeR * .4, A.fireCore);
    seg(ctx, f + .02, s * .33, z + .16, f + .22, s * .13, z + .14, .08, A.hideLit); }
  if (!facingAway) for (let s = -1; s <= 1; s += 2) dot(ctx, f + .52, s * .08, z - .02, .03, L.ink); // nostrils
}
// The ploughshare: a broad flat blade hooked forward, a notched front edge; its keratin base laid along the snout's ridge.
function horn(ctx) {
  const f = J.headF, z = J.headZ, k = S_ * B.k, H = L.horn;
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  // the keratin base: a plate along the snout's ridge, as wide as the snout, that the blade grows out of
  ctx.beginPath(); capsuleAt(ctx, f - .1, 0, z + .3, H.base, f + .62, 0, z + .1, H.base * .8); ctx.fillStyle = A.hornDark; ctx.fill(); ctx.strokeStyle = L.ink; ctx.lineWidth = Math.max(1, k * .035); ctx.stroke();
  const p0 = at(f - .08, 0, z + .3), x0 = p0.x, y0 = p0.y, c0 = at(f + .2, 0, z + .62), cx0 = c0.x, cy0 = c0.y, tp = at(f + .64, 0, z + 1.02), xt = tp.x, yt = tp.y; // the back edge sweeps up concave: a hooked blade, not a cap
  const n1 = at(f + .7, 0, z + .7), nx1 = n1.x, ny1 = n1.y, n2 = at(f + .58, 0, z + .6), nx2 = n2.x, ny2 = n2.y, n3 = at(f + .7, 0, z + .42), nx3 = n3.x, ny3 = n3.y, b1 = at(f + .7, 0, z + .14);
  ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx0, cy0, xt, yt); ctx.lineTo(nx1, ny1); ctx.lineTo(nx2, ny2); ctx.lineTo(nx3, ny3); ctx.lineTo(b1.x, b1.y); ctx.closePath();
  ctx.fillStyle = A.horn; ctx.fill(); ctx.strokeStyle = L.ink; ctx.lineWidth = Math.max(1, k * .035); ctx.stroke();
  ctx.strokeStyle = A.fireCore; const a0 = ctx.globalAlpha; ctx.globalAlpha = a0 * .55; ctx.lineWidth = Math.max(1, k * .03); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(cx0, cy0, xt, yt); ctx.stroke(); ctx.globalAlpha = a0;
  // turned to the eye, the blade's leading face: a wedge broad at the snout, narrowing to the tip
  if (seen(1, 0, .2) > .5) { const a = at(f + .66, -H.base * .45, z + .12), ax = a.x, ay = a.y, b = at(f + .66, H.base * .45, z + .12), bx = b.x, by = b.y, c = at(f + .6, 0, z + .86);
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(c.x, c.y); ctx.lineTo(bx, by); ctx.closePath(); ctx.fillStyle = A.horn; ctx.fill(); ctx.strokeStyle = L.ink; ctx.stroke(); }
}
// The arc between its spear tips: a jagged line that crackles.
function conduit(ctx, k, t, quiet) {
  const ax = TIPS[0], ay = TIPS[1], bx = TIPS[2], by = TIPS[3], n = 7;
  ctx.save(); ctx.globalAlpha *= clamp01(k); ctx.lineCap = "round";
  for (let pass = 0; pass < 2; pass++) { ctx.strokeStyle = pass ? A.arcCore : A.arc; ctx.lineWidth = Math.max(1, S_ * (pass ? .04 : .12)); ctx.beginPath(); ctx.moveTo(ax, ay);
    for (let i = 1; i < n; i++) { const q = i / n, j = quiet ? (i % 2 ? .5 : -.5) : Math.sin(t * 37 + i * 2.3) + Math.sin(t * 23 + i * 5.1) * .5; ctx.lineTo(ax + (bx - ax) * q, ay + (by - ay) * q + j * S_ * .22); }
    ctx.lineTo(bx, by); ctx.stroke(); }
  ctx.restore();
}
// The beam: from its jaws to the ground along its line, a fire glow with a white-hot core.
function beam(ctx, e, t, quiet) {
  const a = Number(e.kjBeamA) || 0, k = clamp01(Number(e.kjBeamOn) || 0); if (k < .05) return;
  const mf = J.headF + .42, mz = J.headZ - .24, o = at(mf, 0, mz), ox = o.x, oy = o.y, L2 = U.beam.length;
  const ex = B.x + Math.cos(a) * (L2 + U.radius * .8), ey = B.y + Math.sin(a) * (L2 + U.radius * .8), E = scr(ex, ey, .2), exs = E.x, eys = E.y;
  ctx.save(); ctx.lineCap = "round"; const flick = quiet ? 1 : .85 + .15 * Math.sin(t * 40);
  ctx.globalAlpha = .35 * k; ctx.strokeStyle = A.fire; ctx.lineWidth = S_ * U.beam.half * 2.6 * flick; ctx.beginPath(); ctx.moveTo(ox, oy); ctx.lineTo(exs, eys); ctx.stroke();
  ctx.globalAlpha = .8 * k; ctx.strokeStyle = A.forge; ctx.lineWidth = S_ * U.beam.half * 1.4 * flick; ctx.stroke();
  ctx.globalAlpha = k; ctx.strokeStyle = A.fireCore; ctx.lineWidth = S_ * U.beam.half * .55; ctx.stroke();
  ctx.fillStyle = A.fireCore; ctx.globalAlpha = .7 * k; ctx.beginPath(); ctx.arc(exs, eys, S_ * .7 * flick, 0, TAU); ctx.fill();
  ctx.beginPath(); ctx.arc(ox, oy, S_ * B.k * .3 * flick, 0, TAU); ctx.fill(); // the mouth's flare, where the beam leaves it
  ctx.restore();
}
export function drawKaiju(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isKaiju(e)) return false;
  const quiet = !!(pres?.reduceMotion || pres?.safeMode), t = quiet ? 0 : now / 1000, portrait = !("kjWalk" in e);
  S_ = s; OX = ox; OY = oy; const yaw = Number.isFinite(e.kjYaw) ? e.kjYaw : portrait ? Math.PI * .35 : (e.facingX < 0 ? Math.PI : 0);
  B.x = Number(e.x) || 0; B.y = Number(e.y) || 0; B.cf = Math.cos(yaw); B.sf = Math.sin(yaw); B.k = V.scale * (portrait ? .55 : 1);
  const air = Math.max(0, Number(e.kjAir) || 0), glow = clamp01(Number(e.kjGlow) || 0), arc = clamp01(Number(e.kjArc) || 0), reach = clamp01(Number(e.kjReach) || 0), lift = clamp01(Number(e.kjLift) || 0);
  pose(e, t, quiet);
  ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  // the shadow (stays on the ground through the hop)
  const g0 = scr(B.x, B.y, 0), gy = g0.y; { ctx.fillStyle = "rgba(0,0,0,.32)"; ctx.beginPath(); ctx.ellipse(g0.x, gy, s * 1.5 * B.k / (1 + air * .2), s * .7 * B.k / (1 + air * .2), 0, 0, TAU); ctx.fill(); }
  if (air > 0) { OY -= air * V.lift * s; }
  if (e.dead) ctx.globalAlpha = .9;
  spine();
  { let top = Infinity; for (let i = SPI.hip; i < NSP; i++) top = Math.min(top, SPY[i] - SPH[i]); RT = top; RH = Math.max(1, gy - (air > 0 ? air * V.lift * s : 0) - top); }
  const facingAway = B.sf < -.15, nearSide = B.cf >= 0 ? 1 : -1; // the near side: the one whose right-hand offset has the larger screen y (r = (-sf, cf): y grows with cf)
  const far = -nearSide, grabSide = 1; // its grabbing hand is its right
  // behind the hide: the far limbs, the jaw, the rake, the spears and tines whose roots face away
  leg(ctx, far, .3); arm(ctx, far, far === grabSide ? reach : 0, far === grabSide ? lift : 0, .3);
  rake(ctx);
  slide(J.chestR); for (let sd = -1; sd <= 1; sd += 2) if (!spearRoot(sd)) spear(ctx, sd, arc, false); slide(-J.chestR);
  tines(ctx, false);
  const jawFront = seen(1, 0, -.2) > L.jawFront; // face-on, the lower jaw hangs in front of the throat: drawn over it, its ink the chin's line
  if (!jawFront) { slide(J.headR); jaw(ctx, glow); slide(-J.headR); }
  // the one silhouette (split at the hip only when it walks away: then its tail lies over its legs)
  bodyPath(ctx, true, !facingAway); hide(ctx, 0, true, bodyPath, true, !facingAway);
  ctx.save(); ctx.clip(); bodyDetail(ctx, glow, facingAway ? SPI.hip : 0); ctx.restore();
  if (facingAway) { leg(ctx, nearSide, 0); arm(ctx, nearSide, nearSide === grabSide ? reach : 0, nearSide === grabSide ? lift : 0, 0);
    bodyPath(ctx, false, true); hide(ctx, 0, true, bodyPath, false, true); ctx.save(); ctx.clip(); bodyDetail(ctx, glow, 0); ctx.restore(); }
  tines(ctx, true);
  slide(J.chestR); for (let sd = -1; sd <= 1; sd += 2) if (spearRoot(sd)) spear(ctx, sd, arc, true); slide(-J.chestR);
  slide(J.headR); if (jawFront) jaw(ctx, glow); headDetail(ctx, facingAway); horn(ctx); slide(-J.headR);
  if (!facingAway) { leg(ctx, nearSide, 0); arm(ctx, nearSide, nearSide === grabSide ? reach : 0, nearSide === grabSide ? lift : 0, 0); }
  if (arc > .05) conduit(ctx, arc, t, quiet);
  slide(J.headR); beam(ctx, e, t, quiet); slide(-J.headR);
  if (e.hitFlash > 0) { bodyPath(ctx, true, true); ctx.globalAlpha = Math.min(.45, e.hitFlash * 2); ctx.fillStyle = "#fff"; ctx.fill(); }
  ctx.restore(); OY = oy; return true;
}

// ---------------------------------------------------------------- the ground
function fillEdge(ctx, k) { ctx.fillStyle = k > .7 ? DANGER.strong : DANGER.fill; ctx.fill(); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(1, S_ * .04); ctx.stroke(); }
function markLane(ctx, q, k) { const ca = Math.cos(q.a), sa = Math.sin(q.a), nx = -sa * q.r2 * S_, ny = ca * q.r2 * S_, a = scr(q.x, q.y, 0), ax = a.x, ay = a.y, b = scr(q.x + ca * q.r, q.y + sa * q.r, 0);
  ctx.beginPath(); ctx.moveTo(ax + nx, ay + ny); ctx.lineTo(b.x + nx, b.y + ny); ctx.lineTo(b.x - nx, b.y - ny); ctx.lineTo(ax - nx, ay - ny); ctx.closePath(); fillEdge(ctx, k);
  // the lane fills from its root as the wind-up runs
  const c = scr(q.x + ca * q.r * k, q.y + sa * q.r * k, 0); ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(2, S_ * .1); ctx.beginPath(); ctx.moveTo(c.x + nx, c.y + ny); ctx.lineTo(c.x - nx, c.y - ny); ctx.stroke(); }
function markSector(ctx, q, k, inner = 0) { const c = scr(q.x, q.y, 0), cx = c.x, cy = c.y, R = q.r * S_;
  ctx.beginPath(); if (inner > 0) ctx.arc(cx, cy, inner * S_, q.a + q.r2, q.a - q.r2, true); else ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, q.a - q.r2, q.a + q.r2); ctx.closePath(); fillEdge(ctx, k);
  ctx.strokeStyle = DANGER.edge; ctx.lineWidth = Math.max(2, S_ * .08); ctx.beginPath(); ctx.arc(cx, cy, Math.max(inner * S_, R * k), q.a - q.r2, q.a + q.r2); ctx.stroke(); }
function markRing(ctx, q, k, col = null) { const c = scr(q.x, q.y, 0); ctx.beginPath(); ctx.arc(c.x, c.y, q.r * S_, 0, TAU); if (col) { ctx.fillStyle = DANGER.arc; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = Math.max(1, S_ * .05); ctx.stroke(); } else fillEdge(ctx, k);
  ctx.beginPath(); ctx.arc(c.x, c.y, q.r * S_ * (1 - k * .85), 0, TAU); ctx.strokeStyle = col || DANGER.edge; ctx.lineWidth = Math.max(1.5, S_ * .06); ctx.stroke(); }
function patchStrip(ctx, q, burn, t, quiet) {
  const life = clamp01(1 - q.t / (q.life || 1)), fade = Math.min(1, life * 4), ca = Math.cos(q.a), sa = Math.sin(q.a), h = q.len / 2, a = scr(q.x - ca * h, q.y - sa * h, 0), ax = a.x, ay = a.y, b = scr(q.x + ca * h, q.y + sa * h, 0);
  ctx.globalAlpha = .75 * fade; ctx.strokeStyle = burn ? "#2a1408" : "#1a0e08"; ctx.lineWidth = q.r * 2 * S_; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(b.x, b.y); ctx.stroke();
  const fl = quiet ? .8 : .65 + .35 * Math.sin(t * 9 + q.x * 3 + q.y);
  ctx.globalAlpha = .7 * fade * fl; ctx.strokeStyle = burn ? A.fire : A.forge; ctx.lineWidth = q.r * (burn ? 1.1 : .6) * S_; ctx.stroke();
  ctx.globalAlpha = .6 * fade * fl; ctx.strokeStyle = A.fireCore; ctx.lineWidth = Math.max(1, q.r * .25 * S_); ctx.stroke();
  ctx.globalAlpha = 1;
}
export function drawKaijuGround(ctx, e, s, now, opts = null) {
  const Fx = e?.kjFx; if (!Fx || e.dead) return false; // fallen: nothing of it is drawn on the ground (its frame sweeps the pools)
  const quiet = !!opts?.quiet, t = quiet ? 0 : now / 1000; S_ = s; OX = 0; OY = 0; ctx.save(); ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const q of Fx.furrow) if (q.on) patchStrip(ctx, q, false, t, quiet);
  for (const q of Fx.scorch) if (q.on) patchStrip(ctx, q, true, t, quiet);
  for (const q of Fx.marks) { if (!q.on) continue; const k = q.total > 0 ? clamp01(1 - q.warn / q.total) : 1;
    if (q.kind === "lane") markLane(ctx, q, k); else if (q.kind === "sector" || q.kind === "cone") markSector(ctx, q, k); else if (q.kind === "arc") markSector(ctx, q, k, q.r3); else if (q.kind === "ring") markRing(ctx, q, k, q.r < 1 ? DANGER.arcEdge : null); }
  for (const q of Fx.zaps) { if (!q.on) continue; const c = scr(q.x, q.y, 0), cx = c.x, cy = c.y;
    if (!q.struck) { const k = clamp01(q.t / (q.warn || 1)); ctx.fillStyle = DANGER.arc; ctx.beginPath(); ctx.arc(cx, cy, U.zap.r * S_, 0, TAU); ctx.fill(); ctx.strokeStyle = DANGER.arcEdge; ctx.lineWidth = Math.max(1, S_ * .05); ctx.stroke();
      ctx.beginPath(); ctx.arc(cx, cy, U.zap.r * S_ * (1 - .8 * k), 0, TAU); ctx.stroke(); }
    else { ctx.strokeStyle = A.arcCore; ctx.lineWidth = Math.max(2, S_ * .12); ctx.beginPath(); ctx.moveTo(cx, cy - S_ * 6); for (let i = 1; i <= 5; i++) ctx.lineTo(cx + (i % 2 ? 1 : -1) * S_ * .3 * (quiet ? 1 : Math.sin(t * 50 + i)), cy - S_ * 6 + i * S_ * 1.2); ctx.stroke();
      ctx.fillStyle = A.arc; ctx.globalAlpha = .6; ctx.beginPath(); ctx.arc(cx, cy, U.zap.r * S_, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; } }
  for (const q of Fx.bolts) { if (!q.on) continue; const c = scr(q.x, q.y, 1), cx = c.x, cy = c.y, tl = scr(q.x - Math.cos(q.a) * .9, q.y - Math.sin(q.a) * .9, 1.1);
    ctx.strokeStyle = A.arc; ctx.globalAlpha = .6; ctx.lineWidth = Math.max(2, S_ * .16); ctx.beginPath(); ctx.moveTo(tl.x, tl.y); ctx.lineTo(cx, cy); ctx.stroke(); ctx.globalAlpha = 1;
    ctx.fillStyle = A.arcCore; ctx.beginPath(); ctx.arc(cx, cy, S_ * .2, 0, TAU); ctx.fill(); ctx.strokeStyle = A.arc; ctx.lineWidth = Math.max(1, S_ * .06); ctx.stroke();
    const sh = scr(q.x, q.y, 0); ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(sh.x, sh.y, S_ * .25, S_ * .12, 0, 0, TAU); ctx.fill(); }
  for (const q of Fx.cres) { if (!q.on) continue; const c = scr(q.x, q.y, .5), cx = c.x, cy = c.y, R = U.slash.half * S_;
    ctx.fillStyle = A.horn; ctx.globalAlpha = .85; ctx.beginPath(); ctx.arc(cx - Math.cos(q.a) * R * .6, cy - Math.sin(q.a) * R * .6, R, q.a - 1.2, q.a + 1.2); ctx.arc(cx - Math.cos(q.a) * R * 1.05, cy - Math.sin(q.a) * R * 1.05, R * .95, q.a + 1.05, q.a - 1.05, true); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = A.fireCore; ctx.lineWidth = Math.max(1, S_ * .05); ctx.stroke(); ctx.globalAlpha = 1; }
  for (const q of Fx.bursts) { if (!q.on) continue; const k = clamp01(q.t / (q.total || 1)), c = scr(q.x, q.y, 0), cx = c.x, cy = c.y;
    ctx.globalAlpha = 1 - k;
    if (q.kind === 2 || q.kind === 5) { ctx.strokeStyle = q.kind === 5 ? "#c9b48a" : A.ember; ctx.lineWidth = Math.max(1.5, S_ * (q.kind === 5 ? .07 : .14)); ctx.beginPath(); ctx.ellipse(cx, cy, q.r * S_ * (.3 + .7 * k), q.r * S_ * (.3 + .7 * k) * .7, 0, 0, TAU); ctx.stroke(); }
    else if (q.kind === 4) { ctx.fillStyle = A.arc; ctx.beginPath(); ctx.arc(cx, cy, q.r * S_ * (.5 + k), 0, TAU); ctx.fill(); }
    if (q.kind !== 4) { ctx.fillStyle = "#6a5a44"; for (let i = 0; i < 5; i++) { const a = i * 1.257 + q.x, d = q.r * S_ * (.4 + .6 * k); ctx.beginPath(); ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * .6 - k * S_ * .4, S_ * (.12 + .1 * (1 - k)), 0, TAU); ctx.fill(); } }
    ctx.globalAlpha = 1; }
  // the walking tremor's dust across the floor round it (seen whatever the shake setting)
  const quake = clamp01(Number(e.kjQuake) || 0);
  if (quake > .02) { ctx.fillStyle = "#8a7a60"; for (let i = 0; i < 14; i++) { const a = i * 2.399, d = 1.5 + (i * 7 % 11) * .55, c = scr(e.x + Math.cos(a) * d, e.y + Math.sin(a) * d, 0); ctx.globalAlpha = .35 * quake; ctx.beginPath(); ctx.ellipse(c.x, c.y - (1 - quake) * S_ * .3, S_ * (.25 + .2 * (1 - quake)), S_ * .1, 0, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; }
  ctx.restore(); return true;
}

// ---------------------------------------------------------------- Titan Tread (its Echo): a ground ring and dust round her feet
// Each ring (kaiju-hooks.ts treadTremor's pool) spreads from her feet to its radius over TITAN_TREAD.life s, fading; a Quake's is wider,
// hotter and doubled. `TITAN_TREAD.dust` puffs ride its edge. Under reduced motion or safe mode (`quiet`) the ring is drawn at its full
// size, still, fading. Returns whether any was drawn. Nothing allocated.
export function drawTitanTread(ctx, rings, s, now, quiet = false) {
  if (!Array.isArray(rings)) return false; let n = 0; const T = TITAN_TREAD;
  for (const q of rings) { if (!q.on) continue; const age = (now - q.at) / 1000; if (!(age >= 0 && age < T.life)) { if (age >= T.life) q.on = false; continue; } n++;
    const u = age / T.life, k = 1 - u, grow = quiet ? 1 : .35 + .65 * Math.sqrt(u), rx = q.r * s * grow, ry = rx * .42, x = q.x * s, y = q.y * s + s * .38;
    ctx.save(); ctx.globalAlpha = .7 * k; ctx.strokeStyle = q.quake ? T.quakeColor : T.color; ctx.lineWidth = Math.max(1, s * (q.quake ? .14 : .08) * k + 1);
    ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, rx), Math.max(1, ry), 0, 0, TAU); ctx.stroke();
    if (q.quake) { ctx.globalAlpha = .4 * k; ctx.beginPath(); ctx.ellipse(x, y, Math.max(1, rx * .72), Math.max(1, ry * .72), 0, 0, TAU); ctx.stroke(); }
    ctx.fillStyle = "#8a7a60"; for (let i = 0; i < T.dust; i++) { const a = i * TAU / T.dust + q.at * .001, c = Math.cos(a), sn = Math.sin(a); ctx.globalAlpha = .35 * k;
      ctx.beginPath(); ctx.ellipse(x + c * rx, y + sn * ry - (quiet ? 0 : u * s * .25), s * (.16 + .12 * u), s * .07, 0, 0, TAU); ctx.fill(); }
    ctx.restore(); }
  return n > 0;
}
