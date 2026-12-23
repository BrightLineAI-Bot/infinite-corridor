// The lemurs in Standard View (Tim, 2026-12-16): seen from above and a little in front, as every creature here, drawn from the shared
// rig (lemur-rig.ts lemurJoints), so every limb, the head, the ears and the tail stay on the body in every heading and pose. A small
// grey-brown primate: a cream belly, a black mask on a pale face, big amber eyes, round ears, and a long tail ringed black and white,
// carried up in a question mark. Each member varies (its coat, its size, its rings). Borrowed limbs are drawn in their owner's coat, with
// a pale seam where they join; a donor's empty shoulders or hips show a tuft. Their ground: every mark in DANGER pink while it warns
// (berry lanes, the snowball's ring, the rolling snowball's path, the drop's shadow, the pile-on's ring), the spray's cone in a pale
// aqua (a push, no harm), the limb toss's dotted arc in amber (no harm), berries, leaves, snowballs in flight, the big snowball rolling,
// splats and puffs; the hidden one's eyes and dangling tail in its tree; Borrowed Limbs orbiting the Wayfarer.
// Flat fills and strokes only (no gradients); nothing allocated per frame beyond canvas calls (scratch at module scope).
import { LEMUR, LEMUR_LOOKS, BORROWED_LIMBS, isLemur } from "./lemurs.js?v=r1380-95f7d4bd826a";
import { lemurHeading } from "./lemur-moves.js?v=r1380-95f7d4bd826a";
import { lemurJoints, lemurPosture, lemurShows, lemurFlyLocal, lemurSpearLocal, lemurStump, LEM_BODY, LEM_JOINTS, LEM_J } from "./lemur-rig.js?v=r1380-95f7d4bd826a";
import { limbsOrbit } from "./lemur-echo.js?v=r1380-95f7d4bd826a";

const TAU = Math.PI * 2;
export const LEMUR_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)" });
export const LEMUR_PUSH = Object.freeze({ fill: "rgba(140,220,255,.16)", edge: "rgba(160,230,255,.7)" });
export const LEMUR_CATCH = Object.freeze({ edge: "rgba(255,196,80,.85)", fill: "rgba(255,196,80,.14)" });
export const LEMUR_STRIKE = Object.freeze({ fill: "rgba(255,206,90,.32)", edge: "rgba(255,226,140,.95)" }); // the reforming point once it can be struck: hit it now
// Its parts' thickness (tiles at scale 1): torso, belly, neck, head, ear, eye, upper arm, forearm, hand, thigh, shin, foot, tail.
export const LEMUR_FORM = Object.freeze({ squash: .55, torso: .13, rump: .145, belly: .075, neck: .075, head: .118, ear: .052, eye: .039, pupil: .016, upper: .04, fore: .033, hand: .032, thigh: .065, shin: .04, foot: .03, tail: .036, tailTip: .024, swell: .28, wobble: .07, bead: "#a87a4c",
  outline: "rgba(20,16,14,.85)", seam: "#f6efe2", shade: "rgba(10,8,6,.18)", glint: "#ffffff" });
const F = LEMUR_FORM;
const D = LEMUR_DANGER;
const lookOf = (i) => LEMUR_LOOKS[Number.isInteger(i) && LEMUR_LOOKS[i] ? i : 0];

// The pose eased for drawing (never game state): [0] last time, [1] drawn, [2] moving, [3] death, [4] last walk.
const EASE = new WeakMap();
function settle(e, now, reduce) {
  let q = EASE.get(e); if (!q) { q = new Float64Array(6); EASE.set(e, q); }
  const dt = q[1] ? Math.max(0, Math.min(.1, (now - q[0]) / 1000)) : 1; q[0] = now;
  const walk = Number(e.lemurWalk) || 0, moving = Math.abs(walk - q[4]) > 1e-4 ? 1 : 0; q[4] = walk;
  const a = reduce || !q[1] ? 1 : Math.min(1, dt * 9), b = reduce || !q[1] ? 1 : Math.min(1, dt * 2);
  q[2] += (moving - q[2]) * a; q[3] += ((e.dead ? 1 : 0) - q[3]) * b; q[1] = 1; return q;
}
// ---------------------------------------------------------------- the joints on screen
const SX = new Float64Array(LEM_JOINTS), SY = new Float64Array(LEM_JOINTS), DEPTH = new Float64Array(LEM_JOINTS);
let JB = null, HX = 1, HY = 0, KK = 1, BX = 0, BY = 0, S_ = 1, OX = 0, OY = 0;
// The joints of `e` projected (pixels into SX / SY; DEPTH toward the viewer). Returns the scale (tiles per plan unit).
export function lemurScreen(e, s, now, ox = 0, oy = 0, walk = 0, deathK = 0, reduce = false) {
  const h = lemurHeading(e), k = Math.max(.4, Number(e.scale) || .82); lemurFlyLocal(e, h, k); lemurSpearLocal(e, h, k);
  const J = lemurJoints(e, reduce ? 0 : now / 1000, walk, deathK), bx = e.x + .5, by = e.y + .72;
  JB = J; HX = h.x; HY = h.y; KK = k; BX = bx; BY = by; S_ = s; OX = ox; OY = oy;
  for (let i = 0; i < LEM_JOINTS; i++) { const f = J[i * 3] * k, r = J[i * 3 + 1] * k, u = J[i * 3 + 2] * k;
    SX[i] = (bx + h.x * f - h.y * r) * s + ox; SY[i] = (by + (h.y * f + h.x * r) * F.squash - u) * s + oy; DEPTH[i] = h.y * f + h.x * r; }
  return k;
}
export const lemurScreenJoints = () => ({ x: SX, y: SY, depth: DEPTH });
const PT = { x: 0, y: 0, d: 0 };
function toScreen(f, r, u) { f *= KK; r *= KK; u *= KK; PT.x = (BX + HX * f - HY * r) * S_ + OX; PT.y = (BY + (HY * f + HX * r) * F.squash - u) * S_ + OY; PT.d = HY * f + HX * r; return PT; }
// How much a body-frame normal (nf, nr, nu) turns toward the viewer (south and above).
const facing = (nf, nr, nu) => (HY * nf + HX * nr) * .55 + nu * .83;

// ---------------------------------------------------------------- drawing helpers (no allocation)
function limb(ctx, a, b, w0, w1, fill, edge, line) {
  const x0 = SX[a], y0 = SY[a], x1 = SX[b], y1 = SY[b], dx = x1 - x0, dy = y1 - y0, m = Math.hypot(dx, dy) || 1, px = -dy / m, py = dx / m;
  for (let pass = 0; pass < 2; pass++) { const p = pass ? w0 : w0 + line, q = pass ? w1 : w1 + line; ctx.fillStyle = pass ? fill : edge; ctx.beginPath(); ctx.moveTo(x0 + px * p, y0 + py * p); ctx.lineTo(x1 + px * q, y1 + py * q); ctx.lineTo(x1 - px * q, y1 - py * q); ctx.lineTo(x0 - px * p, y0 - py * p); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(x0, y0, Math.max(.5, p), 0, TAU); ctx.arc(x1, y1, Math.max(.5, q), 0, TAU); ctx.fill(); }
}
function disc(ctx, x, y, r, fill, edge = null, lw = 1) { ctx.beginPath(); ctx.arc(x, y, Math.max(.5, r), 0, TAU); ctx.fillStyle = fill; ctx.fill(); if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = lw; ctx.stroke(); } }
function oval(ctx, x, y, rx, ry, rot, fill) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(.5, rx), Math.max(.5, ry), rot, 0, TAU); ctx.fillStyle = fill; ctx.fill(); }
// Its parts drawn back to front: [depth, id]; ids: 0 tail, 1 / 2 left / right leg, 3 / 4 borrowed legs, 5 torso, 6 / 7 left / right arm,
// 8 / 9 borrowed arms, 10 head, 11 the held thing.
const ORDER = new Float64Array(24);
let NPART = 0;
function putPart(d, id) { ORDER[NPART * 2] = d; ORDER[NPART * 2 + 1] = id; NPART++; }
const avg = (a, b, c = -1) => c < 0 ? (DEPTH[a] + DEPTH[b]) / 2 : (DEPTH[a] + DEPTH[b] + DEPTH[c]) / 3;
const SHOW = new Uint8Array(4);

// ---------------------------------------------------------------- a lemur
export function drawLemur(ctx, e, s, now, ox = 0, oy = 0, pres = null) {
  if (!isLemur(e)) return;
  const reduce = !!(pres?.reduceMotion || pres?.safeMode);
  if (e.lemurState === "perch" && e.hidden) { drawLemurPerched(ctx, e, s, now, ox, oy, reduce); return; }
  const q = settle(e, now, reduce), deathK = q[3], t = reduce ? 0 : now / 1000;
  const k = lemurScreen(e, s, now, ox, oy, reduce ? 0 : q[2], deathK, reduce), u = k * s, line = Math.max(1, s * .018), L = lookOf(e.lemurLook);
  const alpha = e.dead ? Math.max(0, 1 - Math.max(0, deathK - .6) / .4) : (e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1); if (!(alpha > .01)) return;
  ctx.save(); ctx.globalAlpha *= alpha;
  // the Puppet Burst's wind-up: it swells (up to `swell`) and wobbles about its feet (no wobble under reduced motion)
  if (e.lemurPose === "burstWind") { const k = Math.max(0, Math.min(1, Number(e.lemurK) || 0)), fx = (e.x + .5) * s + ox, fy = (e.y + .72) * s + oy, wob = reduce ? 0 : Math.sin(now / 1000 * (18 + 14 * k)) * LEMUR_FORM.wobble * k, sw = 1 + LEMUR_FORM.swell * k;
    ctx.translate(fx, fy); ctx.scale(sw * (1 + wob), sw * (1 - wob)); ctx.translate(-fx, -fy); }
  const air = Math.max(0, Number(e.lemurAir) || 0) * k, sh = Math.max(.35, 1 - air * .6);
  const fl = e.lemurLimbFly; if (fl?.on && fl.kind !== "hop") { const k = Math.min(1, fl.t / Math.max(.01, fl.total)); oval(ctx, (fl.fx + (fl.tx - fl.fx) * k + .5) * s + ox, (fl.fy + (fl.ty - fl.fy) * k + .72) * s + oy, .16 * s, .06 * s, 0, "rgba(0,0,0,.28)"); } // a thrown limb's shadow: where it is on the ground
  if (e.lemurApart && e.lemurFx?.pieces) { for (const q of e.lemurFx.pieces) if (q.on) oval(ctx, (e.x + q.dx + .5) * s + ox, (e.y + q.dy + .72) * s + oy, .1 * u, .04 * u, 0, "rgba(0,0,0,.25)"); } // each piece's shadow
  else oval(ctx, (e.x + .5) * s + ox, (e.y + .72) * s + oy, .3 * u * sh, .12 * u * sh, 0, "rgba(0,0,0,.28)"); // its shadow, smaller as it leaps
  const show = lemurShows(e, SHOW), bor = e.lemurBorrowed, BL = bor ? lookOf(bor.look) : L;
  NPART = 0;
  putPart(avg(22, 25, 28) - .02, 0);
  if (show[1]) { putPart(avg(13, 14, 15), 1); putPart(avg(17, 18, 19), 2); }
  if (show[3]) { putPart(avg(35, 36, 37) + .03, 3); putPart(avg(38, 39, 40) + .03, 4); } // (a little forward of their depth: the borrowed pair must read)
  putPart((DEPTH[0] + DEPTH[1]) / 2, 5);
  if (show[0]) { putPart(avg(7, 8, 9) + .01, 6); putPart(avg(10, 11, 12) + .01, 7); }
  if (show[2]) { putPart(avg(29, 30, 31) + .03, 8); putPart(avg(32, 33, 34) + .03, 9); }
  putPart(DEPTH[3] + .02, 10);
  if (e.lemurAmmo || e.lemurPose === "snowPack" || e.lemurPose === "leafWind") putPart(DEPTH[41] + .03, 11);
  for (let i = 1; i < NPART; i++) { const d = ORDER[i * 2], id = ORDER[i * 2 + 1]; let j = i - 1; while (j >= 0 && ORDER[j * 2] > d) { ORDER[(j + 1) * 2] = ORDER[j * 2]; ORDER[(j + 1) * 2 + 1] = ORDER[j * 2 + 1]; j--; } ORDER[(j + 1) * 2] = d; ORDER[(j + 1) * 2 + 1] = id; }
  for (let i = 0; i < NPART; i++) { const id = ORDER[i * 2 + 1];
    if (id === 0) { if (!e.lemurTailOff || e.lemurSpearLocal?.on) drawTail(ctx, e, L, u, line); if (e.lemurTailOff) drawStump(ctx, L, u, line); }
    else if (id === 1 || id === 2) drawLeg(ctx, id === 1 ? 13 : 17, L, u, line, false);
    else if (id === 3 || id === 4) drawLeg(ctx, id === 3 ? 35 : 38, BL, u, line, true);
    else if (id === 5) drawTorso(ctx, e, L, u, line, show);
    else if (id === 6 || id === 7) drawArm(ctx, id === 6 ? 7 : 10, L, u, line, false);
    else if (id === 8 || id === 9) drawArm(ctx, id === 8 ? 29 : 32, BL, u, line, true);
    else if (id === 10) drawHead(ctx, e, L, u, line, t);
    else drawHeld(ctx, e, u, line, t); }
  // its own limbs in the air (lent, tossed back, hopping home): drawn on its rig at their flight
  if (e.lemurFlyLocal?.on) { const legs = e.lemurFlyLocal.part === "legs"; if (legs) { drawLeg(ctx, 13, L, u, line, false); drawLeg(ctx, 17, L, u, line, false); } else { drawArm(ctx, 7, L, u, line, false); drawArm(ctx, 10, L, u, line, false); } }
  if (e.lemurCatch > 0 && !reduce) { ctx.strokeStyle = LEMUR_CATCH.edge; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.arc(SX[3], SY[3] - u * .25, u * .12 * (1 + Math.sin(t * 20) * .2), 0, TAU); ctx.stroke(); }
  if ((e.lemurArms === 0 || e.lemurLegs === 0) && !e.dead && !reduce) drawSweat(ctx, e, u, t); // a donor short a pair: flustered
  if (e.lemurPose === "chatter" && !reduce) drawChatter(ctx, u, t);
  ctx.restore();
}
// Its tail off: a short ringed stump at the root, a wooden bead in its socket (the puppet's joint, as in Close View).
function drawStump(ctx, L, u, line) { const S = lemurStump(), P = toScreen(S[0], S[1], S[2]); disc(ctx, P.x, P.y, F.tail * u * 1.2 + line, F.outline); disc(ctx, P.x, P.y, F.tail * u * 1.2, L.ringLight); disc(ctx, P.x, P.y, F.tail * u * .6, LEMUR_FORM.bead); }
function drawTail(ctx, e, L, u, line) {
  const n = LEM_BODY.tail.n, rings = Math.max(5, Math.min(9, Number(e.lemurRings) || 7)), bands = n * 2;
  for (let i = 0; i < n; i++) { const a = 21 + i, b = a + 1, w0 = (F.tail - (F.tail - F.tailTip) * i / n) * u, w1 = (F.tail - (F.tail - F.tailTip) * (i + 1) / n) * u;
    limb(ctx, a, b, w0, w1, L.ringLight, F.outline, line);
    for (let h = 0; h < 2; h++) { const band = i * 2 + h, dark = Math.floor(band * rings * 2 / bands) % 2 === 1 || i === n - 1 && h === 1; if (!dark) continue;
      const x0 = SX[a] + (SX[b] - SX[a]) * h / 2, y0 = SY[a] + (SY[b] - SY[a]) * h / 2, x1 = SX[a] + (SX[b] - SX[a]) * (h + 1) / 2, y1 = SY[a] + (SY[b] - SY[a]) * (h + 1) / 2;
      ctx.strokeStyle = L.ringDark; ctx.lineCap = "butt"; ctx.lineWidth = Math.max(1, (w0 + w1)); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); } }
  ctx.lineCap = "round";
}
function drawLeg(ctx, hip, L, u, line, borrowed) {
  const knee = hip + 1, heel = hip + 2, toe = hip < 29 ? hip + 3 : -1;
  limb(ctx, hip, knee, F.thigh * u, F.thigh * .75 * u, L.fur, F.outline, line); limb(ctx, knee, heel, F.shin * u, F.shin * .8 * u, L.furLight, F.outline, line);
  if (toe >= 0) limb(ctx, heel, toe, F.foot * u, F.foot * .8 * u, L.furDark, F.outline, line); else oval(ctx, SX[heel], SY[heel], F.foot * 1.6 * u, F.foot * .9 * u, 0, L.furDark);
  if (borrowed) { ctx.strokeStyle = F.seam; ctx.lineWidth = Math.max(1.5, u * .02); ctx.beginPath(); ctx.arc(SX[hip], SY[hip], F.thigh * u * .85, 0, TAU); ctx.stroke(); }
}
function drawArm(ctx, sh, L, u, line, borrowed) {
  limb(ctx, sh, sh + 1, F.upper * u, F.upper * .85 * u, L.fur, F.outline, line); limb(ctx, sh + 1, sh + 2, F.fore * u, F.fore * .85 * u, L.furLight, F.outline, line);
  disc(ctx, SX[sh + 2], SY[sh + 2], F.hand * u, L.furDark, F.outline, Math.max(1, line * .7));
  if (borrowed) { ctx.strokeStyle = F.seam; ctx.lineWidth = Math.max(1.5, u * .02); ctx.beginPath(); ctx.arc(SX[sh], SY[sh], F.upper * u * 1.05, 0, TAU); ctx.stroke(); }
}
function drawTorso(ctx, e, L, u, line, show) {
  // the rump, the body (pelvis → chest), the cream belly along its underside, the neck
  disc(ctx, SX[0], SY[0], (F.rump * u) + line, F.outline); disc(ctx, SX[0], SY[0], F.rump * u, L.fur);
  limb(ctx, 0, 1, F.torso * u, F.torso * .95 * u, L.fur, F.outline, line);
  { // the cream belly on the spine's underside (its front, sitting up), drawn only as far as it turns toward the viewer
    let df = JB[3] - JB[0], du = JB[5] - JB[2]; const m = Math.hypot(df, du) || 1; df /= m; du /= m; const show = facing(du, 0, -df);
    if (show > -.15) { const P = toScreen((JB[0] + JB[3]) / 2 + du * .05, (JB[1] + JB[4]) / 2, (JB[2] + JB[5]) / 2 - df * .05), dx = SX[1] - SX[0], dy = SY[1] - SY[0], rot = Math.atan2(dy, dx), len = Math.hypot(dx, dy);
      oval(ctx, P.x, P.y, Math.max(1, len * .45), F.belly * u * Math.min(1, .45 + show), rot, L.belly); } }
  limb(ctx, 1, 2, F.neck * u, F.neck * .9 * u, L.fur, F.outline, line);
  // the back's darker line, a few fur tufts at the shoulders
  ctx.strokeStyle = L.furDark; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(SX[0], SY[0] - F.rump * u * .5); ctx.lineTo(SX[1], SY[1] - F.torso * u * .5); ctx.stroke();
  if (!show[0]) for (const j of [7, 10]) disc(ctx, SX[j], SY[j], F.upper * u * 1.1, L.furLight, F.outline, 1); // empty shoulders: a tuft
  if (!show[1]) for (const j of [13, 17]) disc(ctx, SX[j], SY[j], F.thigh * u * .9, L.furLight, F.outline, 1); // empty hips
}
// The head: a round head, round ears with pale rims, a pale face with a black mask down the snout, big amber eyes (the ones turned to
// the viewer drawn), a black nose. Laid on the head's own axes (from the rig's head and snout joints), so it turns with the rig.
const HA = new Float64Array(9);
function headAxes() { const J = JB, h = 3, sn = 4; let fx = J[sn * 3] - J[h * 3], fy = J[sn * 3 + 1] - J[h * 3 + 1], fz = J[sn * 3 + 2] - J[h * 3 + 2]; let m = Math.hypot(fx, fy, fz) || 1; fx /= m; fy /= m; fz /= m;
  let rx = -fy, ry = fx; m = Math.hypot(rx, ry) || 1; rx /= m; ry /= m; // its right, level
  HA[0] = fx; HA[1] = fy; HA[2] = fz; HA[3] = rx; HA[4] = ry; HA[5] = 0; HA[6] = -fz * ry; HA[7] = fz * rx; HA[8] = fx * ry - fy * rx; } // up = forward × right
function headPt(a, b, c) { const J = JB, A = HA; return toScreen(J[9] + A[0] * a + A[3] * b + A[6] * c, J[10] + A[1] * a + A[4] * b + A[7] * c, J[11] + A[2] * a + A[5] * b + A[8] * c); }
function drawHead(ctx, e, L, u, line, t) {
  headAxes(); const A = HA, r = F.head * u, look = facing(A[0], A[1], A[2]);
  // the ears behind or in front of the head as they face
  const ears = () => { for (const j of [5, 6]) { const x = SX[j], y = SY[j], r = F.ear * u, dx = SX[j] - SX[3], dy = SY[j] - SY[3], m = Math.hypot(dx, dy) || 1; // round, furry: the coat, a pale inside, a soft tuft at the rim
    disc(ctx, x, y, r + line, F.outline); disc(ctx, x + dx / m * r * .55, y + dy / m * r * .55, r * .42 + line, F.outline); disc(ctx, x, y, r, L.fur); disc(ctx, x + dx / m * r * .55, y + dy / m * r * .55, r * .42, L.fur); disc(ctx, x - dx / m * r * .12, y - dy / m * r * .12, r * .6, L.belly); } };
  if (look > -.2) ears();
  disc(ctx, SX[3], SY[3], r + line, F.outline); disc(ctx, SX[3], SY[3], r, L.fur);
  // white cheek ruffs either side of the face, a darker crown
  for (const side of [-1, 1]) { const c = headPt(.0, side * .062, -.02); if (facing(A[3] * side, A[4] * side, A[5] * side + .3) > -.4) { oval(ctx, c.x, c.y, r * .42 + line, r * .3 + line, 0, F.outline); oval(ctx, c.x, c.y, r * .42, r * .3, 0, L.belly); } }
  { const c = headPt(-.03, 0, .045); oval(ctx, c.x, c.y, r * .55, r * .35, 0, L.furDark); }
  // the pale face toward the snout, the black muzzle tapering to the nose
  const fc = headPt(.035, 0, -.005); if (look > -.55) oval(ctx, fc.x, fc.y, r * .78, r * .62, Math.atan2(SY[4] - SY[3], SX[4] - SX[3]), L.belly);
  { const a = headPt(.02, -.03, .01), ax = a.x, ay = a.y, b = headPt(.02, .03, .01), bx = b.x, by = b.y, c = headPt(LEM_BODY.snout * .95, 0, -.01), cx = c.x, cy = c.y, d = headPt(.06, 0, -.035), dx = d.x, dy = d.y;
    ctx.fillStyle = L.mask; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(cx, cy); ctx.lineTo(bx, by); ctx.lineTo(dx, dy); ctx.closePath(); ctx.fill(); }
  // the eyes: amber, a black pupil, a white glint, each drawn when turned toward the viewer
  for (const side of [-1, 1]) { const nf = A[0] * .55 + A[3] * side * .8, nr = A[1] * .55 + A[4] * side * .8, nu = A[2] * .55 + A[5] * side * .8 + .2; if (facing(nf, nr, nu) < -.05) continue;
    const p = headPt(.045, side * .036, .022), ex = p.x, ey = p.y, er = F.eye * u; disc(ctx, ex, ey, er + line * .6, L.mask); disc(ctx, ex, ey, er, L.eye); disc(ctx, ex + (SX[4] - SX[3]) * .05, ey, F.pupil * u, "#0b0806"); disc(ctx, ex - er * .35, ey - er * .35, er * .3, F.glint); }
  { const n = headPt(LEM_BODY.snout, 0, 0); disc(ctx, n.x, n.y, F.pupil * u * 1.2, L.nose); }
  if (look <= -.2) ears();
  const jaw = Number(lemurPosture(e, t)[6]) || 0; if (jaw > .2) { const m = headPt(LEM_BODY.snout * .8, 0, -.03); oval(ctx, m.x, m.y, F.pupil * u * 1.6, F.pupil * u * (1 + jaw * 1.2), 0, "#3a1414"); }
}
// What it holds: berries (a cluster), a fistful of leaves, a snowball being packed, cheeks full of water (puffed).
function drawHeld(ctx, e, u, line, t) {
  const x = SX[41], y = SY[41];
  if (e.lemurAmmo === "fruit") { for (let i = 0; i < 3; i++) disc(ctx, x + Math.cos(i * 2.1) * u * .03, y + Math.sin(i * 2.1) * u * .03, u * .028, i % 2 ? "#7a1fa2" : "#c2213a", F.outline, 1); disc(ctx, x, y - u * .045, u * .012, "#3c7a2a"); }
  else if (e.lemurAmmo === "water") { disc(ctx, SX[3] + (SX[4] - SX[3]) * .2 - u * .05, SY[3] + u * .02, u * .03, "#cfe9ff", F.outline, 1); disc(ctx, SX[3] + (SX[4] - SX[3]) * .2 + u * .05, SY[3] + u * .02, u * .03, "#cfe9ff", F.outline, 1); }
  else if (e.lemurPose === "snowPack") disc(ctx, x, y, u * (.03 + .025 * (Number(e.lemurK) || 0)), "#f4f8fb", "#9bb0c4", 1);
  else if (e.lemurPose === "leafWind") for (let i = 0; i < 3; i++) oval(ctx, x + (i - 1) * u * .03, y - u * .02, u * .03, u * .015, i - 1 + t, i % 2 ? "#6f9a3a" : "#c7802a");
}
function drawSweat(ctx, e, u, t) { const x = SX[3] + u * .1, y = SY[3] - u * .1 - (t * 1.5 % 1) * u * .06; ctx.fillStyle = "#bfe4ff"; ctx.beginPath(); ctx.moveTo(x, y - u * .035); ctx.quadraticCurveTo(x + u * .025, y, x, y + u * .015); ctx.quadraticCurveTo(x - u * .025, y, x, y - u * .035); ctx.fill(); }
function drawChatter(ctx, u, t) { const x = SX[4], y = SY[3] - u * .16; ctx.strokeStyle = "rgba(255,240,200,.8)"; ctx.lineWidth = Math.max(1, u * .012); for (let i = 0; i < 2; i++) { const r = u * (.05 + ((t * 2 + i * .5) % 1) * .06); ctx.globalAlpha *= .9; ctx.beginPath(); ctx.arc(x, y, r, -1.2, -.2); ctx.stroke(); } }
// The hidden one in its tree: two amber eye-glints in the leaves and its ringed tail hanging below them, swaying (a tell, not a body).
export function drawLemurPerched(ctx, e, s, now, ox = 0, oy = 0, reduce = false) {
  const L = lookOf(e.lemurLook), t = reduce ? 0 : now / 1000, x = (e.x + .5) * s + ox, y = (e.y - .55) * s + oy, blink = reduce ? 1 : (Math.sin(t * .7 + (e.lemurIndex || 0)) > -.92 ? 1 : .15);
  const rings = Math.max(5, Math.min(9, Number(e.lemurRings) || 7)), seg = s * .09, sway = Math.sin(t * 1.3 + (e.lemurIndex || 0)) * .25;
  let px = x + s * .12, py = y + s * .08; for (let i = 0; i < rings * 2; i++) { const a = Math.PI / 2 + sway * (i / (rings * 2)), nx = px + Math.cos(a) * seg * .5, ny = py + Math.sin(a) * seg * .5; ctx.strokeStyle = i % 2 ? L.ringDark : L.ringLight; ctx.lineWidth = Math.max(2, s * .065); ctx.lineCap = "butt"; ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(nx, ny); ctx.stroke(); px = nx; py = ny; }
  ctx.lineCap = "round";
  for (const side of [-1, 1]) { ctx.fillStyle = L.mask; ctx.beginPath(); ctx.ellipse(x + side * s * .06, y, s * .05, s * .045, 0, 0, TAU); ctx.fill(); ctx.fillStyle = L.eye; ctx.beginPath(); ctx.ellipse(x + side * s * .06, y, s * .035, s * .035 * blink, 0, 0, TAU); ctx.fill(); }
}

// ---------------------------------------------------------------- its ground and its things in the air
const TOSS_DASH = [4, 4], NO_DASH = [];
export function drawLemurGround(ctx, e, s, now, opts = {}) {
  const F2 = e?.lemurFx; if (!F2) return; const quiet = !!opts.quiet, t = quiet ? 0 : now / 1000, up = Number(opts.lift?.(e.x, e.y)) || 0, X = (x) => (x + .5) * s, Y = (y) => (y + .72 - up) * s; // `lift`: the ground's height under it (tiles), its marks on the deck or slope it stands on
  ctx.save(); ctx.lineCap = "round";
  for (const q of F2.marks) { if (!q.on) continue; const pulse = quiet ? .8 : .7 + .3 * Math.sin(t * 9);
    if (q.kind === "lane") { const w2 = q.w * s, x0 = X(q.x), y0 = Y(q.y), x1 = X(q.x + q.ax * q.len), y1 = Y(q.y + q.ay * q.len), px = -q.ay * w2, py = q.ax * w2;
      ctx.fillStyle = q.big ? D.fillStrong : D.fill; ctx.beginPath(); ctx.moveTo(x0 + px, y0 + py); ctx.lineTo(x1 + px, y1 + py); ctx.lineTo(x1 - px, y1 - py); ctx.lineTo(x0 - px, y0 - py); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = D.edge; ctx.globalAlpha = pulse; ctx.lineWidth = Math.max(1, s * .03); ctx.stroke(); ctx.globalAlpha = 1; }
    else if (q.kind === "cone") { const C = q.water ? LEMUR_PUSH : D, a = Math.atan2(q.ay, q.ax), half = (q.arc || 40) / 2 * Math.PI / 180, x0 = X(q.x), y0 = Y(q.y);
      ctx.fillStyle = C.fill; ctx.beginPath(); ctx.moveTo(x0, y0); for (let i = 0; i <= 10; i++) { const b = a - half + half * 2 * i / 10; ctx.lineTo(x0 + Math.cos(b) * q.len * s, y0 + Math.sin(b) * q.len * s * LEMUR_FORM.squash * 1.6); } ctx.closePath(); ctx.fill(); ctx.strokeStyle = C.edge; ctx.globalAlpha = pulse; ctx.lineWidth = Math.max(1, s * .03); ctx.stroke(); ctx.globalAlpha = 1; }
    else if (q.kind === "ring" && q.reform) { // where it reforms: a faint dashed ring, and a faint line from each piece back to it; once
      // they turn for home (it can be struck now) the ring fills and brightens to the "strike here" amber, pulsing unless reduced
      let home = false; for (const p of F2.pieces || []) if (p.on && p.stage === "back") { home = true; break; }
      if (home) { ctx.fillStyle = LEMUR_STRIKE.fill; ctx.beginPath(); ctx.ellipse(X(q.x), Y(q.y), q.r * s * (quiet ? 1 : 1 + .12 * Math.sin(t * 16)), q.r * s * .55 * (quiet ? 1 : 1 + .12 * Math.sin(t * 16)), 0, 0, TAU); ctx.fill(); ctx.strokeStyle = LEMUR_STRIKE.edge; ctx.lineWidth = Math.max(1.5, s * .035); ctx.stroke(); }
      else { ctx.setLineDash?.(TOSS_DASH); ctx.strokeStyle = "rgba(255,240,210,.55)"; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.ellipse(X(q.x), Y(q.y), q.r * s, q.r * s * .55, 0, 0, TAU); ctx.stroke(); ctx.setLineDash?.(NO_DASH); }
      for (const p of F2.pieces || []) { if (!p.on || p.stage === "out") continue; const d = Math.hypot(p.dx, p.dy) || 1, ex = q.r * p.dx / d, ey = q.r * p.dy / d; // from the ring's edge, once it is coming home
        ctx.strokeStyle = p.stage === "back" ? "rgba(255,240,210,.42)" : "rgba(255,240,210,.2)"; ctx.beginPath(); ctx.moveTo(X(q.x + ex), Y(q.y + ey * .55)); ctx.lineTo(X(q.x + p.dx), Y(q.y + p.dy)); ctx.stroke(); } } // (to its shadow: a path on the ground, as the Close View's floor takes it too)
    else if (q.kind === "ring") { const r = q.r * s; if (q.shadow) { oval(ctx, X(q.x), Y(q.y), r * Math.min(1, .3 + q.t * 1.2), r * .5 * Math.min(1, .3 + q.t * 1.2), 0, "rgba(0,0,0,.35)"); }
      ctx.fillStyle = D.fill; ctx.beginPath(); ctx.ellipse(X(q.x), Y(q.y), r, r * .55, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = D.edge; ctx.globalAlpha = pulse; ctx.lineWidth = Math.max(1, s * .035); ctx.stroke(); ctx.globalAlpha = 1; }
    else if (q.kind === "toss") { const x0 = X(q.x), y0 = Y(q.y) - s * .3, x1 = X(q.x2), y1 = Y(q.y2) - s * .3, mx = (x0 + x1) / 2, my = Math.min(y0, y1) - s * 1.1; // the dotted arc a limb toss follows (amber: no harm)
      ctx.setLineDash?.(TOSS_DASH); ctx.strokeStyle = LEMUR_CATCH.edge; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke(); ctx.setLineDash?.(NO_DASH);
      ctx.beginPath(); ctx.ellipse(x1, Y(q.y2), s * .3, s * .16, 0, 0, TAU); ctx.fillStyle = LEMUR_CATCH.fill; ctx.fill(); ctx.stroke(); } }
  // the spray: droplets down its cone
  if (F2.spray.on) { const a = Math.atan2(F2.spray.ay, F2.spray.ax), x0 = X(e.x), y0 = Y(e.y) - s * .3, k = F2.spray.t / Math.max(.05, F2.spray.total), half = LEMUR.water.cone * Math.PI / 360, R = LEMUR.water.reach * s * Math.min(1, .3 + k * 2);
    ctx.fillStyle = "rgba(170,225,255,.28)"; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(a - half * .5) * R, y0 + Math.sin(a - half * .5) * R * .6 + R * .12); ctx.lineTo(x0 + Math.cos(a + half * .5) * R, y0 + Math.sin(a + half * .5) * R * .6 + R * .12); ctx.closePath(); ctx.fill(); // the stream
    ctx.fillStyle = "rgba(200,240,255,.9)";
    for (let i = 0; i < 18; i++) { const b = a + ((i * .37) % 1 - .5) * half * 2, r = ((i * .61 + k * 3) % 1) * R; ctx.beginPath(); ctx.arc(x0 + Math.cos(b) * r, y0 + Math.sin(b) * r * .6 + r * .12, Math.max(1.5, s * (.03 + .03 * ((i * .43) % 1))), 0, TAU); ctx.fill(); } }
  // berries and leaves in flight
  for (const q of F2.shots) { if (!q.on) continue; const x = X(q.x), y = Y(q.y) - s * .35;
    if (q.kind === "leaf") oval(ctx, x, y, s * .07, s * .035, (q.total - q.life) * 10 + q.seed, (q.seed | 0) % 2 ? "#7fae3c" : "#d48a2e");
    else { disc(ctx, x, y, s * .07, "#b0183a", LEMUR_FORM.outline, 1); disc(ctx, x + s * .05, y + s * .02, s * .05, "#6a1d96", LEMUR_FORM.outline, 1); disc(ctx, x - s * .02, y - s * .03, s * .02, "#ffffff"); } }
  // snowballs lobbed: the ball on its arc and its shadow on the ground
  for (const q of F2.lobs) { if (!q.on) continue; const k = Math.min(1, q.t / q.flight), gx = q.x0 + (q.x1 - q.x0) * k, gy = q.y0 + (q.y1 - q.y0) * k, z = Math.sin(k * Math.PI) * q.arc;
    oval(ctx, X(gx), Y(gy), s * .1, s * .05, 0, "rgba(0,0,0,.25)"); disc(ctx, X(gx), Y(gy) - (z + .3) * s, s * .1, "#f6f9fc", "#8ea3b8", Math.max(1, s * .02)); }
  // the big snowball (packing or rolling): a ball with a turning seam
  const bl = F2.ball; if (bl.on) { const x = X(bl.x), y = Y(bl.y) - bl.r * s * .8, r = bl.r * s; oval(ctx, x, Y(bl.y), r, r * .4, 0, "rgba(0,0,0,.25)"); disc(ctx, x, y, r, "#f4f8fb", "#8ea3b8", Math.max(1, s * .03));
    ctx.strokeStyle = "rgba(140,160,185,.7)"; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); ctx.ellipse(x, y, r * .85, r * Math.abs(Math.cos(bl.spin)) * .85 + 1, Math.atan2(bl.ay, bl.ax), 0, TAU); ctx.stroke(); disc(ctx, x - r * .35, y - r * .4, r * .2, "rgba(255,255,255,.8)"); }
  // puffs: berry splats, leaves, snow, dust, pops, ripples, rustling
  for (const q of F2.puffs) { if (!q.on) continue; const k = q.t / Math.max(.01, q.total), x = X(q.x), y = Y(q.y), r = q.r * s * (.5 + k * .8), a = 1 - k; ctx.globalAlpha = Math.max(0, a);
    if (q.kind === "splat") { for (let i = 0; i < 5; i++) disc(ctx, x + Math.cos(i * 1.3) * r * .7, y - s * .3 + Math.sin(i * 1.3) * r * .4, s * .04, i % 2 ? "#7a1fa2" : "#c2213a"); }
    else if (q.kind === "snow" || q.kind === "snowBig") { for (let i = 0; i < 7; i++) disc(ctx, x + Math.cos(i * .9) * r, y - s * .2 + Math.sin(i * .9) * r * .5 - k * s * .2, s * .05 * (1 - k * .5), "#f4f8fb"); }
    else if (q.kind === "leaves" || q.kind === "rustle") { for (let i = 0; i < 5; i++) oval(ctx, x + Math.cos(i * 1.7 + t) * r, y - s * (q.kind === "rustle" ? 1.1 : .3) + Math.sin(i * 1.7 + t * 2) * r * .5 + k * s * .3, s * .05, s * .025, i + t * 3, i % 2 ? "#6f9a3a" : "#b9782a"); }
    else if (q.kind === "dust") { ctx.strokeStyle = "rgba(150,130,100,.7)"; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); ctx.ellipse(x, y, r, r * .4, 0, 0, TAU); ctx.stroke(); }
    else if (q.kind === "ripple") { ctx.strokeStyle = "rgba(190,235,255,.8)"; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); ctx.ellipse(x, y, r, r * .45, 0, 0, TAU); ctx.stroke(); }
    else if (q.kind === "burst") { ctx.fillStyle = "rgba(255,214,140,.35)"; ctx.beginPath(); ctx.ellipse(x, y - s * .3, r, r * .6, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = "rgba(255,240,200,.9)"; ctx.lineWidth = Math.max(1.5, s * .035);
      for (let i = 0; i < 10; i++) { const b = i * TAU / 10 + .3; ctx.beginPath(); ctx.moveTo(x + Math.cos(b) * r * .35, y - s * .3 + Math.sin(b) * r * .25); ctx.lineTo(x + Math.cos(b) * r, y - s * .3 + Math.sin(b) * r * .6); ctx.stroke(); } }
    else if (q.kind === "pop" || q.kind === "poof") { ctx.strokeStyle = q.kind === "pop" ? "rgba(255,230,160,.9)" : "rgba(220,220,220,.8)"; ctx.lineWidth = Math.max(1, s * .025); for (let i = 0; i < 6; i++) { const b = i * TAU / 6; ctx.beginPath(); ctx.moveTo(x + Math.cos(b) * r * .4, y - s * .35 + Math.sin(b) * r * .4); ctx.lineTo(x + Math.cos(b) * r, y - s * .35 + Math.sin(b) * r); ctx.stroke(); } }
    ctx.globalAlpha = 1; }
  ctx.restore();
}
// Borrowed Limbs (the Echo): the plucked limbs orbiting the Wayfarer at her waist, each a little arm or leg in a lemur's coat.
const ORBIT = Array.from({ length: BORROWED_LIMBS.orbit }, () => ({ on: false, a: 0, part: "arm", look: 0 }));
export function drawLimbsOrbit(ctx, g, s, now, reduce = false) {
  const p = g?.player; if (!p || !limbsOrbit(g, reduce ? 0 : now, ORBIT)) return;
  const cx = (p.x + .5) * s, cy = (p.y + .3) * s;
  for (const o of ORBIT) { if (!o.on) continue; const L = lookOf(o.look), x = cx + Math.cos(o.a) * s * .55, y = cy + Math.sin(o.a) * s * .28, a = o.a * 2;
    const len = s * (o.part === "leg" ? .2 : .17), dx = Math.cos(a) * len, dy = Math.sin(a) * len;
    ctx.strokeStyle = LEMUR_FORM.outline; ctx.lineWidth = Math.max(2, s * .07); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(x - dx, y - dy); ctx.lineTo(x + dx, y + dy); ctx.stroke();
    ctx.strokeStyle = L.fur; ctx.lineWidth = Math.max(1.5, s * .05); ctx.stroke(); disc(ctx, x + dx, y + dy, s * .035, L.furDark); }
}
// The pack portrait and the generic pack body (monster-render.ts BODY.lemur): a lemur sitting up at rest, facing the viewer.
export function drawLemurBody(ctx, q) {
  const e = q.e, s = q.s, fake = { kind: "lemur", id: e.id || "portrait", x: e.x, y: e.y, scale: Number(e.scale) || .82, lemurLook: e.lemurLook || 0, lemurRings: e.lemurRings || 7, lemurHeading: e.lemurHeading || { x: .4, y: .9 }, lemurPose: e.lemurPose ?? "sit", lemurK: e.lemurK ?? .5, lemurArms: 2, lemurLegs: 2, lemurIndex: 1, hp: 1 };
  drawLemur(ctx, fake, s, 0, 0, 0, { reduceMotion: true });
}
export { LEM_J };
