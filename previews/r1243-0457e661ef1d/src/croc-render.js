// The crocodiles in Standard View (Tim, 2026-12-11): seen from above and a little in front, as every creature here. Both share one body
// plan (CROC_NODES: a spine from snout tip to tail tip, four sprawled legs at the shoulders and hips, a hinged jaw, eyes high on the
// skull) and look nothing alike on it. The Loamwake: olive scaled hide, a double ridge of scutes down its back running into the tail's
// crest, rows of bony studs, a heavy jaw with teeth showing, yellow slit eyes, a muddy underside. The Augerjaw: grey armour plates with
// panel seams and bolts, a drill for a snout, red glowing lenses, pistons at the jaw and the legs, a tail of separate segments, rocket
// pods on its shoulders and a core light on its back; hovering, its tail folds down under it into a thruster with a beam of thrust.
// Under the ground only its eyes, snout and ridge show above the wake. Its ground: every marked hazard (DANGER pink while marked), the
// mud, the funnel, the buried jaws, the cracks, the wake, furrows, the laser, the thrust column, bursts.
// Reads only the pose contract (croc-burrow.ts); pure drawing, nothing allocated per frame beyond canvas calls (scratch is module-level).
import { MIRE_KIND, IRON_KIND, isCroc, crocHeading, crocSinkOf, crocBellyOf } from "./croc-burrow.js?v=r1243-0457e661ef1d";

const TAU = Math.PI * 2;
export const CROC_ART = Object.freeze({
  mire: Object.freeze({ top: "#5f6b3a", topLight: "#7d8a4c", side: "#434c28", sideDark: "#2e3519", belly: "#8f7a52", bellyLight: "#b8a070", bellyBand: "#6d5a3a", mud: "#5a4330", mudLight: "#7a5c40",
    scute: "#2f361d", scuteLight: "#98a462", stud: "#4b5530", eye: "#e4c24a", pupil: "#140f08", lid: "#4a5430", mouth: "#8e3434", mouthDark: "#4a1818", teeth: "#efe6c8", outline: "#1a1e10", claw: "#d9cfae",
    log: "#6b4f32", logLight: "#8c6a44", logDark: "#3e2c1a", bark: "#2c1f12", ring: "#b08e5e", rock: "#7c7a72", rockLight: "#a3a197", rockDark: "#4f4d47" }),
  iron: Object.freeze({ top: "#848b93", topLight: "#b0b7bf", side: "#5a6068", sideDark: "#383d44", belly: "#41464e", bellyLight: "#5b6169", seam: "#262a2f", bolt: "#d2d6dc", piston: "#cfd3d8", pistonDark: "#5f646b",
    lens: "#ff4a2a", lensHot: "#ffd2b0", glow: "rgba(255,80,40,", drill: "#c2a868", drillLight: "#ead39a", drillDark: "#6e5c34", core: "#ffb347", coreHot: "#fff1c8", pod: "#5d646c", podLight: "#7d858e", hole: "#16181c",
    mouth: "#2a1e1e", teeth: "#d8dde2", outline: "#16191d", claw: "#9aa1a8", thrust: "rgba(150,215,255,", thrustHot: "rgba(235,250,255,", heat: "rgba(255,150,60," }),
});
export const CROC_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)" });
const D = CROC_DANGER;
// The body plan (tiles × its scale × `size`): each spine node [along its heading, half its width, height of its back]. 0 the snout's
// tip, 1 the nose, 2 the eyes, 3 the jaw's hinge, 4 the neck, 5 the shoulders, 6 its middle, 7 the hips, 8 .. 13 the tail to its tip.
export const CROC_NODES = Object.freeze([[.92, .07, .14], [.78, .1, .16], [.58, .145, .19], [.45, .175, .2], [.34, .2, .21], [.19, .28, .24], [0, .31, .25], [-.19, .27, .23],
  [-.34, .2, .2], [-.53, .15, .17], [-.72, .11, .14], [-.9, .075, .11], [-1.06, .045, .09], [-1.2, .02, .07]]);
export const CROC_FORM = Object.freeze({
  size: .85, // the whole plan × this (× its game scale)
  // the legs: [spine node, out (× that node's half width), forward] of each hip; the foot `reach` tiles out from it and `fore` forward,
  // the knee `knee` of the way out, `kneeUp` above the ground; a step swings `stride` tiles, a swinging foot lifts `swing`
  legs: Object.freeze([[5, .78, .02], [7, .78, -.03]]), reach: .2, fore: .11, elbow: .07, knee: .55, kneeUp: .05, stride: .08, swing: .05, gait: 6,
  // the jaw: its hinge at node 3; opened it drops the lower jaw `drop` and lifts the upper `lift` at the tip (× crocJaw)
  drop: .13, lift: .08,
  // the tail's sway (idle and walking) and its sweep (tailL / tailR): the tip `sway` / `sweep` tiles across
  sway: .07, sweep: .55,
  // the Augerjaw's fold: its tail swings down under it (`fold` radians at the tip) round a curve `curl` tiles across
  curl: .24,
  // folding, it rises onto its tail: its nozzle `nozzleClear` tiles (× its size) above the ground; the folded tail drawn `foldDrawn` × its height
  nozzleClear: .04, foldDrawn: .8, rise: .6,
  smooth: 9, snap: 22,
});
const N = CROC_NODES.length;
const NODE = new Float64Array(N * 4); // [along, across, up, half width] in the body's frame (tiles)
const P = { x: 0, y: 0 }, Q = { x: 0, y: 0 }, R = { x: 0, y: 0 }, HP = { x: 0, y: 0, z: 0 }, KN = { x: 0, y: 0, z: 0 }, FT = { x: 0, y: 0, z: 0 };
const SIDES = Float64Array.of(-1, 1);
// Per crocodile, what the art eases (never game state): [0] last frame's time, [1] drawn before, [2] the jaw, [3] the tail's swing,
// [4] its death (0 .. 1), [5] walking (0 .. 1), [6] the last walk, [7] the fold, [8] the lift.
const EASE = new WeakMap();
function easeOf(e) { let q = EASE.get(e); if (!q) { q = new Float64Array(12); EASE.set(e, q); } return q; }
const swingOf = (e) => e.crocPose === "tailL" ? -1 : e.crocPose === "tailR" ? 1 : e.crocPose === "tailWind" ? .35 : 0;
function settle(e, now, reduce) {
  const q = easeOf(e), dt = q[1] ? Math.max(0, Math.min(.1, (now - q[0]) / 1000)) : 1, F = CROC_FORM; q[0] = now;
  const k = (target, i, rate) => { q[i] = reduce || !q[1] ? target : q[i] + (target - q[i]) * Math.min(1, dt * rate); };
  k(Math.max(0, Math.min(1, Number(e.crocJaw) || 0)), 2, e.crocPose === "bite" || e.crocPose === "jawsUp" ? F.snap : F.smooth);
  k(swingOf(e), 3, e.crocPose === "tailL" || e.crocPose === "tailR" ? F.snap : F.smooth);
  k(e.dead ? 1 : 0, 4, 2.5);
  const walk = Number(e.crocWalk) || 0, moving = Math.abs(walk - q[6]) > 1e-4 ? 1 : 0; q[6] = walk; k(moving, 5, 6);
  k(Math.max(0, Math.min(1, Number(e.crocFold) || 0)), 7, F.smooth); k(Math.max(0, Number(e.crocAir) || 0), 8, 14);
  q[1] = 1; return q;
}
// The spine now, in the body's frame, into NODE: its tail swaying and sweeping, the Augerjaw's tail folded under it, lifted `air`.
// `k` the size (tiles per plan unit), `t` the clock (s), `swing` the tail's sweep (-1 .. 1), `fold` (0 .. 1), `walking` (0 .. 1).
// The Augerjaw's fold as a chain (unit size): each tail segment's direction (radians in the along/up plane) and length lying flat and
// folded down (back round a curve `curl` across and then straight down, its tip a nozzle pointing at the ground). Folding, each
// segment turns part way from the one to the other and keeps (very nearly) its length, so the tail swings down whole at every stage.
const FOLD_CHAIN = (() => { const n = CROC_NODES.length, r = CROC_FORM.curl, base = CROC_NODES[7][0], top = CROC_NODES[7][2], at = (a) => { const l = base - a, th = Math.min(l / r, Math.PI / 2), rest = Math.max(0, l - r * Math.PI / 2); return [base - r * Math.sin(th), top - r * (1 - Math.cos(th)) - rest]; };
  const out = { flatA: new Float64Array(n), foldA: new Float64Array(n), flatL: new Float64Array(n), foldL: new Float64Array(n) };
  for (let i = 8; i < n; i++) { const [a0, , h0] = CROC_NODES[i - 1], [a1, , h1] = CROC_NODES[i], p0 = at(a0), p1 = at(a1), fa = Math.atan2(h1 - h0, a1 - a0), ga = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
    out.flatA[i] = fa; out.foldA[i] = fa + Math.atan2(Math.sin(ga - fa), Math.cos(ga - fa)); out.flatL[i] = Math.hypot(a1 - a0, h1 - h0); out.foldL[i] = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]); }
  return Object.freeze(out); })();
export function crocNodes(e, k, t, swing, fold, walking, air, out = NODE) {
  const F = CROC_FORM, iron = e.kind === IRON_KIND, phase = (Number(e.crocWalk) || 0) * F.gait, folding = iron && fold > 0, f = Math.min(1, fold);
  for (let i = 0; i < N; i++) {
    const [a, hw, h] = CROC_NODES[i]; let along = a * k, across = 0, up = h * k;
    if (i >= 7) { const u = (i - 7) / (N - 8), sway = (Math.sin(t * 1.3 + i * .55) * .5 + Math.sin(phase + i * .7) * walking) * F.sway * u * u; across = (sway + swing * F.sweep * u * u) * k;
      if (folding && i >= 8) { const C = FOLD_CHAIN, ang = C.flatA[i] + (C.foldA[i] - C.flatA[i]) * f, len = (C.flatL[i] + (C.foldL[i] - C.flatL[i]) * f) * k, j = (i - 1) * 4;
        along = out[j] + Math.cos(ang) * len; up = out[j + 2] + Math.sin(ang) * len; across *= 1 - f; } }
    out[i * 4] = along; out[i * 4 + 1] = across; out[i * 4 + 2] = up; out[i * 4 + 3] = hw * k;
  }
  // the tail keeps its length as it sways and sweeps: each segment back to its rest length (in plan; a fold keeps its own)
  if (!folding) for (let i = 8; i < N; i++) { const j = i * 4, dx = out[j] - out[j - 4], dy = out[j + 1] - out[j - 3], m = Math.hypot(dx, dy) || 1, rest = (CROC_NODES[i - 1][0] - CROC_NODES[i][0]) * k;
    out[j] = out[j - 4] + dx / m * rest; out[j + 1] = out[j - 3] + dy / m * rest; }
  return out;
}
// Folding its tail down, the Augerjaw rises onto it: how high (tiles) its body stands so that its nozzle (the tail's tip, `drawn` × its
// height as drawn) stays `clear` above the ground, at every stage of the fold. 0 unfolded.
export function crocFoldStand(nodes, fold, clear = 0, drawn = 1) { if (!(fold > .01)) return 0; const j = (N - 1) * 4; return Math.max(0, clear - nodes[j + 2] * drawn); }
// A point of its body: `along` its heading and `across` it (tiles from its middle), `up` tiles above the ground, into `out` as pixels.
function proj(bx, by, h, along, across, up, s, out) { out.x = (bx + .5 + h.x * along - h.y * across) * s; out.y = (by + .72 + h.y * along + h.x * across - up) * s; return out; }
// A leg's hip, knee and foot (body frame: along, across, up) for leg `i` (0 front, 1 rear) on `side`, into hp / kn / ft. Up on its feet,
// its feet on the ground (stepping as it walks); flipped, its legs up in the air; hovering, they dangle. Pure (the tests use it).
export function crocLegJoints(e, nodes, k, i, side, walking, belly, t, hp, kn, ft) {
  const F = CROC_FORM, [ni, out, fwd] = F.legs[i], j = ni * 4, hw = nodes[j + 3], air = AIR, dead = !!e.dead, top = nodes[j + 2] + air;
  hp.x = nodes[j] + fwd * k; hp.y = side * hw * out; hp.z = nodes[j + 2] * .55 + air;
  const ph = (Number(e.crocWalk) || 0) * F.gait * 2 + (i === 0 ? 0 : Math.PI) + (side > 0 ? Math.PI : 0), step = Math.sin(ph) * F.stride * k * walking, lift = Math.max(0, Math.cos(ph)) * F.swing * k * walking;
  // the foot: out to the side and (front) forward / (hind) back; the elbow bent back, the knee forward
  ft.x = hp.x + (i === 0 ? F.fore : -F.fore * .7) * k + step; ft.y = side * (hw * out + F.reach * k); ft.z = air > .05 ? Math.max(0, air - .08 * k) : lift;
  if (belly > 0) { const wig = Math.sin(t * 9 + i * 2 + side) * .03 * k; ft.x += (hp.x - ft.x) * belly * .3; ft.y += (side * (hw * out + F.reach * k * .6) - ft.y) * belly; ft.z += (top * 1.1 + .1 * k + wig - ft.z) * belly; }
  if (dead && belly < .5) { ft.y = side * (hw * out + F.reach * k * 1.2); ft.z = 0; }
  kn.x = hp.x + (ft.x - hp.x) * .4 + (i === 0 ? -F.elbow : F.elbow) * k; kn.y = hp.y + (ft.y - hp.y) * F.knee; kn.z = Math.max(hp.z * .8, ft.z) + F.kneeUp * k * (1 - belly * .6);
  return ft;
}
let AIR = 0; // the lift the current drawing adds to every point (a hover, a leap): set by drawCroc, read by its pieces
export function crocAirFor(air) { AIR = air; }
// The body's outline at a layer: each node's half width × `wk`, up × `uk` (+ `du`), counter-clockwise from the snout, nodes `n0` .. `n1`.
function outline(ctx, bx, by, h, s, nodes, n0, n1, wk, uk, du, fresh = true) {
  if (fresh) ctx.beginPath();
  for (let i = n0; i <= n1; i++) { const j = i * 4; proj(bx, by, h, nodes[j], nodes[j + 1] - nodes[j + 3] * wk, nodes[j + 2] * uk + du + AIR, s, P); if (i === n0) ctx.moveTo(P.x, P.y); else ctx.lineTo(P.x, P.y); }
  for (let i = n1; i >= n0; i--) { const j = i * 4; proj(bx, by, h, nodes[j], nodes[j + 1] + nodes[j + 3] * wk, nodes[j + 2] * uk + du + AIR, s, P); ctx.lineTo(P.x, P.y); }
  ctx.closePath();
}
// A point on its back: node `i` (fractional), `v` across (-1 .. 1 of its half width), raised `du`.
function back(bx, by, h, s, nodes, i, v, du, out) {
  const a = Math.max(0, Math.min(N - 1.001, i)), i0 = Math.floor(a), f = a - i0, j = i0 * 4, l = j + 4, L = (x) => nodes[j + x] + (nodes[l + x] - nodes[j + x]) * f;
  return proj(bx, by, h, L(0), L(1) + L(3) * v, L(2) + du + AIR, s, out);
}
function seg(ctx, x0, y0, x1, y1, w0, w1, fill, edge, line) {
  const dx = x1 - x0, dy = y1 - y0, m = Math.hypot(dx, dy) || 1, px = -dy / m, py = dx / m;
  for (let pass = 0; pass < 2; pass++) { const a = pass ? w0 : w0 + line, b = pass ? w1 : w1 + line; ctx.fillStyle = pass ? fill : edge; ctx.beginPath(); ctx.moveTo(x0 + px * a, y0 + py * a); ctx.lineTo(x1 + px * b, y1 + py * b); ctx.lineTo(x1 - px * b, y1 - py * b); ctx.lineTo(x0 - px * a, y0 - py * a); ctx.closePath(); ctx.fill();
    ctx.beginPath(); ctx.arc(x0, y0, a, 0, TAU); ctx.arc(x1, y1, b, 0, TAU); ctx.fill(); }
}
// Whether it is drawn from its far side (facing away): its eyes and the near legs' order.
const away = (h) => h.y < -.25;

// ---------------------------------------------------------------- the body
// Its legs (all four, after the body and clipped outside its outline, so a leg always meets the body at its flank).
function drawLegs(ctx, e, bx, by, h, s, nodes, k, walking, belly, t, A, iron, line) {
  for (let i = 0; i < 2; i++) for (const side of SIDES) {
    crocLegJoints(e, nodes, k, i, side, walking, belly, t, HP, KN, FT);
    const w = s * k * (i ? .052 : .046);
    proj(bx, by, h, HP.x, HP.y, HP.z, s, P); proj(bx, by, h, KN.x, KN.y, KN.z, s, Q); proj(bx, by, h, FT.x, FT.y, FT.z, s, R);
    const fill = belly > .5 ? (iron ? A.belly : A.belly) : A.side;
    seg(ctx, P.x, P.y, Q.x, Q.y, w * 1.3, w * .95, fill, A.outline, line);
    seg(ctx, Q.x, Q.y, R.x, R.y, w * .85, w * .6, iron ? A.sideDark : A.sideDark, A.outline, line);
    if (iron) { // a piston along the thigh, a plate at the knee
      ctx.strokeStyle = A.piston; ctx.lineWidth = Math.max(1, w * .45); ctx.beginPath(); ctx.moveTo(P.x + (Q.x - P.x) * .15, P.y + (Q.y - P.y) * .15 - w * .6); ctx.lineTo(P.x + (Q.x - P.x) * .85, P.y + (Q.y - P.y) * .85 - w * .6); ctx.stroke();
      ctx.fillStyle = A.topLight; ctx.beginPath(); ctx.arc(Q.x, Q.y, w * .7, 0, TAU); ctx.fill(); ctx.fillStyle = A.bolt; ctx.beginPath(); ctx.arc(Q.x, Q.y, w * .25, 0, TAU); ctx.fill(); }
    // the foot: splayed toes with claws
    const fa = Math.atan2(R.y - Q.y, R.x - Q.x);
    for (let c = -1; c <= 1; c++) { const a = fa + c * .5, l = w * 1.6; ctx.strokeStyle = iron ? A.claw : A.sideDark; ctx.lineWidth = Math.max(1, w * .5); ctx.beginPath(); ctx.moveTo(R.x, R.y); ctx.lineTo(R.x + Math.cos(a) * l, R.y + Math.sin(a) * l); ctx.stroke();
      ctx.fillStyle = A.claw; ctx.beginPath(); ctx.arc(R.x + Math.cos(a) * l, R.y + Math.sin(a) * l, Math.max(.8, w * .22), 0, TAU); ctx.fill(); }
  }
}
// The Loamwake's back: scales and studs, the double ridge of scutes running into the tail's single crest.
function mireBack(ctx, bx, by, h, s, nodes, k, A, line) {
  ctx.fillStyle = A.stud; for (let i = 4.2; i <= 7.6; i += .45) for (const v of [-.62, -.35, .35, .62]) { back(bx, by, h, s, nodes, i, v, .006 * k, P); ctx.beginPath(); ctx.ellipse(P.x, P.y, s * k * .022, s * k * .015, Math.atan2(h.y, h.x), 0, TAU); ctx.fill(); }
  ctx.strokeStyle = A.sideDark; ctx.lineWidth = Math.max(1, s * .01); ctx.globalAlpha *= .5;
  for (let i = 4; i <= 12; i += .5) { back(bx, by, h, s, nodes, i, -.8, 0, P); back(bx, by, h, s, nodes, i, .8, 0, Q); ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.quadraticCurveTo((P.x + Q.x) / 2, (P.y + Q.y) / 2 - s * .01, Q.x, Q.y); ctx.stroke(); }
  ctx.globalAlpha /= .5;
  // scutes: raised triangles, two rows to the hips, one crest down the tail
  for (let i = 4; i <= 12.6; i += .42) { const twin = i < 8.2, rows = twin ? [-.3, .3] : [0], tall = (twin ? .055 : .07 - (i - 8) * .009) * k;
    for (const v of rows) { back(bx, by, h, s, nodes, i - .2, v, 0, P); back(bx, by, h, s, nodes, i + .2, v, 0, Q); back(bx, by, h, s, nodes, i, v, tall, R);
      ctx.fillStyle = A.scute; ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(R.x, R.y); ctx.lineTo(Q.x, Q.y); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = A.scuteLight; ctx.lineWidth = Math.max(.8, s * .008); ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(R.x, R.y); ctx.stroke(); } }
}
// The Augerjaw's back: plates, seams and bolts; its rocket pods and core light.
function ironBack(ctx, e, bx, by, h, s, nodes, k, A, t, reduce, fold, last) {
  ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(1, s * .012);
  for (const i of [3.5, 4.5, 5.5, 6.5, 7.5]) { back(bx, by, h, s, nodes, i, -.85, 0, P); back(bx, by, h, s, nodes, i, .85, 0, Q); ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(Q.x, Q.y); ctx.stroke(); }
  back(bx, by, h, s, nodes, 3.5, 0, .004, P); back(bx, by, h, s, nodes, 7.5, 0, .004, Q); ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(Q.x, Q.y); ctx.stroke();
  ctx.fillStyle = A.bolt; for (const i of [3.75, 4.25, 4.75, 5.25, 5.75, 6.25, 6.75, 7.25]) for (const v of [-.7, .7]) { back(bx, by, h, s, nodes, i, v, .004, P); ctx.beginPath(); ctx.arc(P.x, P.y, Math.max(.8, s * k * .011), 0, TAU); ctx.fill(); }
  // the rocket pods: a box on each shoulder, its lid up when it fires
  const open = e.crocPose === "podsOpen" || e.crocPose === "pods" || e.crocPose === "hoverPods" ? 1 : 0;
  for (const v of [-.55, .55]) { const z = .05 * k;
    back(bx, by, h, s, nodes, 4.6, v - .28, z, P); back(bx, by, h, s, nodes, 4.6, v + .28, z, Q); back(bx, by, h, s, nodes, 5.6, v + .28, z, R);
    ctx.fillStyle = A.pod; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, s * .012); ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(Q.x, Q.y); ctx.lineTo(R.x, R.y); back(bx, by, h, s, nodes, 5.6, v - .28, z, R); ctx.lineTo(R.x, R.y); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = open ? A.hole : A.podLight; for (const [a, b] of [[4.85, -.12], [4.85, .12], [5.3, -.12], [5.3, .12]]) { back(bx, by, h, s, nodes, a, v + b, z + .004, P); ctx.beginPath(); ctx.arc(P.x, P.y, Math.max(1, s * k * .016), 0, TAU); ctx.fill(); }
    if (open && !reduce) { ctx.fillStyle = A.glow + ".55)"; back(bx, by, h, s, nodes, 5.05, v, z + .02, P); ctx.beginPath(); ctx.arc(P.x, P.y, s * k * .05 * (.8 + .2 * Math.sin(t * 20)), 0, TAU); ctx.fill(); } }
  // the core light (the decoy's tell: it pulses)
  const decoy = e.crocDisguise === "decoy" || e.crocPose === "reboot", pulse = reduce ? .7 : decoy ? .5 + .5 * Math.sin(t * 6) : .55 + .1 * Math.sin(t * 2);
  back(bx, by, h, s, nodes, 6.4, 0, .02 * k, P); ctx.fillStyle = A.seam; ctx.beginPath(); ctx.arc(P.x, P.y, s * k * .045, 0, TAU); ctx.fill();
  ctx.fillStyle = A.core; ctx.globalAlpha *= .5 + .5 * pulse; ctx.beginPath(); ctx.arc(P.x, P.y, s * k * .032, 0, TAU); ctx.fill(); ctx.fillStyle = A.coreHot; ctx.beginPath(); ctx.arc(P.x, P.y, s * k * .014, 0, TAU); ctx.fill(); ctx.globalAlpha /= .5 + .5 * pulse;
  if (decoy && !reduce) { ctx.strokeStyle = A.core; ctx.globalAlpha *= .4 * pulse; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.arc(P.x, P.y, s * k * (.06 + .05 * pulse), 0, TAU); ctx.stroke(); ctx.globalAlpha /= Math.max(.01, .4 * pulse); }
  // the tail's segments: each a plate with a gap
  ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(1, s * .016); for (let i = 8; i < last; i++) { back(bx, by, h, s, nodes, i + .5, -1, 0, P); back(bx, by, h, s, nodes, i + .5, 1, 0, Q); ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(Q.x, Q.y); ctx.stroke(); }
}
// The Augerjaw's tail folded down under it (a hover): its segments one by one from the hips down to the nozzle, which glows.
function foldedTail(ctx, bx, by, h, s, nodes, k, A, line) {
  for (let i = 7; i < N - 1; i++) { const j = i * 4, l = j + 4; proj(bx, by, h, nodes[j], nodes[j + 1], nodes[j + 2] * CROC_FORM.foldDrawn + AIR, s, P); proj(bx, by, h, nodes[l], nodes[l + 1], nodes[l + 2] * CROC_FORM.foldDrawn + AIR, s, Q);
    seg(ctx, P.x, P.y, Q.x, Q.y, s * nodes[j + 3] * .8, s * nodes[l + 3] * .8 + s * k * .012, i % 2 ? A.side : A.top, A.outline, line);
    ctx.fillStyle = A.bolt; ctx.beginPath(); ctx.arc(Q.x, Q.y, Math.max(.8, s * k * .012), 0, TAU); ctx.fill(); }
  const j = (N - 1) * 4; proj(bx, by, h, nodes[j], nodes[j + 1], nodes[j + 2] * CROC_FORM.foldDrawn + AIR, s, P);
  ctx.fillStyle = A.sideDark; ctx.beginPath(); ctx.ellipse(P.x, P.y, s * k * .07, s * k * .04, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = line; ctx.stroke();
  ctx.fillStyle = A.thrustHot + ".95)"; ctx.beginPath(); ctx.ellipse(P.x, P.y + s * k * .012, s * k * .045, s * k * .022, 0, 0, TAU); ctx.fill();
}
// The head (nodes 0 .. 3, after the body): the lower jaw dropped, the mouth and teeth, the upper jaw lifted; the eyes.
function drawHead(ctx, e, bx, by, h, s, nodes, k, jaw, A, iron, t, reduce, belly, line) {
  const F = CROC_FORM, j3 = 3 * 4;
  const lip = (wk, drop, lift, fill, stroke) => { ctx.beginPath();
    for (let i = 0; i <= 4; i++) { const n = Math.min(i, 3), j = n * 4, u = Math.max(0, (nodes[j] - nodes[j3]) / (nodes[0] - nodes[j3] || 1)); proj(bx, by, h, nodes[j], nodes[j + 1] - nodes[j + 3] * wk, nodes[j + 2] * .9 + (lift - drop) * u * k + AIR, s, P); if (i) ctx.lineTo(P.x, P.y); else ctx.moveTo(P.x, P.y); if (i === 3) break; }
    for (let i = 3; i >= 0; i--) { const j = i * 4, u = Math.max(0, (nodes[j] - nodes[j3]) / (nodes[0] - nodes[j3] || 1)); proj(bx, by, h, nodes[j], nodes[j + 1] + nodes[j + 3] * wk, nodes[j + 2] * .9 + (lift - drop) * u * k + AIR, s, P); ctx.lineTo(P.x, P.y); }
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.strokeStyle = A.outline; ctx.lineWidth = line; ctx.stroke(); } };
  if (belly > .5) { lip(1, 0, 0, A.belly, true); return; }
  if (jaw > .04) { lip(.95, F.drop * jaw, 0, iron ? A.sideDark : A.side, true); lip(.78, F.drop * jaw * .5, F.lift * jaw * .5, iron ? A.mouth : A.mouth, false);
    // teeth along the lower jaw
    ctx.fillStyle = A.teeth; for (let i = .3; i <= 2.8; i += .38) for (const v of [-.8, .8]) { back(bx, by, h, s, nodes, i, v, -F.drop * jaw * k * (1 - i / 3) - nodes[Math.floor(i) * 4 + 2] * .1, P); ctx.beginPath(); ctx.moveTo(P.x - s * .012, P.y); ctx.lineTo(P.x, P.y - s * .03 * k); ctx.lineTo(P.x + s * .012, P.y); ctx.fill(); } }
  lip(1, 0, F.lift * jaw, iron ? A.top : A.top, true);
  if (iron) { // the drill (its snout): a cone of spiralling bands, spinning
    const spin = reduce ? 0 : t * (e.crocPose === "drill" || e.crocPose === "drillWind" || e.crocState === "under" ? 24 : 3);
    const j0 = 0, j1 = 4, lift = F.lift * jaw * k; proj(bx, by, h, nodes[j1] + .02 * k, 0, nodes[j1 + 2] * .9 + lift * .6 + AIR, s, P); proj(bx, by, h, nodes[j0] + .1 * k, 0, nodes[j0 + 2] * .9 + lift + AIR, s, Q);
    const dx = Q.x - P.x, dy = Q.y - P.y, m = Math.hypot(dx, dy) || 1, px = -dy / m, py = dx / m, r0 = s * k * .075;
    ctx.fillStyle = A.drill; ctx.strokeStyle = A.outline; ctx.lineWidth = line; ctx.beginPath(); ctx.moveTo(P.x + px * r0, P.y + py * r0); ctx.lineTo(Q.x, Q.y); ctx.lineTo(P.x - px * r0, P.y - py * r0); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = A.drillDark; ctx.lineWidth = Math.max(1, s * .012);
    for (let b = 0; b < 4; b++) { const u0 = ((b / 4 + spin / TAU) % 1 + 1) % 1, u1 = Math.min(1, u0 + .18), w0 = r0 * (1 - u0), w1 = r0 * (1 - u1); ctx.beginPath(); ctx.moveTo(P.x + dx * u0 + px * w0, P.y + dy * u0 + py * w0); ctx.lineTo(P.x + dx * u1 - px * w1, P.y + dy * u1 - py * w1); ctx.stroke(); }
    ctx.fillStyle = A.drillLight; ctx.globalAlpha *= .6; ctx.beginPath(); ctx.moveTo(P.x + px * r0 * .6, P.y + py * r0 * .6); ctx.lineTo(Q.x, Q.y); ctx.lineTo(P.x + px * r0 * .2, P.y + py * r0 * .2); ctx.fill(); ctx.globalAlpha /= .6;
    // the jaw's piston at the hinge
    for (const v of [-1, 1]) { back(bx, by, h, s, nodes, 3, v * 1.02, -.02 * k, P); back(bx, by, h, s, nodes, 2.2, v * 1.05, -F.drop * jaw * k * .5, Q); seg(ctx, P.x, P.y, Q.x, Q.y, s * k * .022, s * k * .016, A.piston, A.outline, Math.max(.6, line * .6)); }
    ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(1, s * .01); back(bx, by, h, s, nodes, 2.6, -.9, F.lift * jaw * k * .4, P); back(bx, by, h, s, nodes, 2.6, .9, F.lift * jaw * k * .4, Q); ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(Q.x, Q.y); ctx.stroke();
  } else { // nostrils on the snout's tip, teeth showing along the closed jaw
    ctx.fillStyle = A.outline; for (const v of [-.35, .35]) { back(bx, by, h, s, nodes, .25, v, F.lift * jaw * k + .004, P); ctx.beginPath(); ctx.arc(P.x, P.y, Math.max(.8, s * k * .011), 0, TAU); ctx.fill(); }
    if (jaw <= .04) { ctx.fillStyle = A.teeth; for (let i = .4; i <= 2.6; i += .45) { const v = h.x * 1 >= 0 ? 1 : -1; back(bx, by, h, s, nodes, i, v * 1.0, -.03 * k, P); ctx.beginPath(); ctx.moveTo(P.x - s * .008, P.y - s * .004); ctx.lineTo(P.x, P.y + s * .016 * k); ctx.lineTo(P.x + s * .008, P.y - s * .004); ctx.fill(); } }
    ctx.strokeStyle = A.sideDark; ctx.lineWidth = Math.max(.8, s * .008); ctx.globalAlpha *= .6; for (let i = .6; i <= 2.6; i += .5) { back(bx, by, h, s, nodes, i, -.6, F.lift * jaw * k * (1 - i / 3), P); back(bx, by, h, s, nodes, i, .6, F.lift * jaw * k * (1 - i / 3), Q); ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(Q.x, Q.y); ctx.stroke(); } ctx.globalAlpha /= .6;
  }
  drawEyes(ctx, e, bx, by, h, s, nodes, k, A, iron, t, reduce, F.lift * jaw * k * .35, 0);
}
// Its eyes (high on the skull at node 2): the Loamwake's yellow, slit-pupilled, blinking (lids drop now and then; often while it lies in
// disguise: the tell); the Augerjaw's red lenses, glowing (dark while it lies powered down).
export const CROC_BLINK = Object.freeze({ every: 3.2, disguised: 1.1, last: .18 });
export function crocBlink(e, t) { const B = CROC_BLINK, period = e.crocDisguise ? B.disguised : B.every, u = (((t + (e.crocFx?.clock || 0) * 0) % period) + period) % period; return u < B.last ? Math.sin(Math.PI * u / B.last) : 0; }
function drawEyes(ctx, e, bx, by, h, s, nodes, k, A, iron, t, reduce, du, sink) {
  const r = s * k * (iron ? .03 : .034), blink = reduce ? 0 : crocBlink(e, t), dark = iron && (e.crocDisguise === "decoy" || e.crocState === "flip"), stunned = e.crocState === "stun";
  for (const v of [-.62, .62]) { back(bx, by, h, s, nodes, 2, v, du + .03 * k * (1 - sink), P);
    if (iron) { ctx.fillStyle = A.seam; ctx.beginPath(); ctx.arc(P.x, P.y, r * 1.25, 0, TAU); ctx.fill(); if (dark) continue;
      if (!reduce) { ctx.fillStyle = A.glow + ".35)"; ctx.beginPath(); ctx.arc(P.x, P.y, r * 2.2, 0, TAU); ctx.fill(); }
      ctx.fillStyle = A.lens; ctx.beginPath(); ctx.arc(P.x, P.y, r, 0, TAU); ctx.fill(); ctx.fillStyle = A.lensHot; ctx.beginPath(); ctx.arc(P.x - r * .3, P.y - r * .3, r * .35, 0, TAU); ctx.fill(); continue; }
    ctx.fillStyle = A.lid; ctx.beginPath(); ctx.ellipse(P.x, P.y + r * .2, r * 1.35, r * 1.15, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.eye; ctx.beginPath(); ctx.ellipse(P.x, P.y, r, r * .85, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.pupil; ctx.beginPath(); ctx.ellipse(P.x, P.y, r * (stunned ? .5 : .22), r * .75, 0, 0, TAU); ctx.fill();
    if (blink > 0) { ctx.fillStyle = A.lid; ctx.beginPath(); ctx.ellipse(P.x, P.y - r * (1 - blink) * .9, r * 1.1, r * .95 * blink + .1, 0, 0, TAU); ctx.fill(); }
    if (stunned && !reduce) { ctx.strokeStyle = "#fff4c0"; ctx.lineWidth = Math.max(1, s * .012); for (let i = 0; i < 3; i++) { const a = t * 5 + i * TAU / 3; ctx.beginPath(); ctx.arc(P.x + Math.cos(a) * r * 2.4, P.y - r * 2 + Math.sin(a) * r * .9, r * .35, 0, TAU); ctx.stroke(); } }
  }
}
// Under the ground: only its eyes, the tip of its snout and its ridge above the earth, a mound of loosened earth round them.
function drawSubmerged(ctx, e, bx, by, h, s, nodes, k, A, iron, t, reduce, sink) {
  const lift = (1 - sink) * .5;
  ctx.fillStyle = iron ? "rgba(60,54,48,.28)" : "rgba(70,52,34,.3)"; outline(ctx, bx, by, h, s, nodes, 0, N - 4, 1.05, 0, 0); ctx.fill();
  ctx.fillStyle = iron ? "rgba(120,108,92,.35)" : "rgba(130,100,66,.35)"; outline(ctx, bx, by, h, s, nodes, 1, 8, .45, 0, .005 * k); ctx.fill();
  // the ridge: scutes (or plate edges) breaking the earth
  for (let i = 4.5; i <= 10.5; i += .6) { back(bx, by, h, s, nodes, i, 0, -nodes[Math.floor(i) * 4 + 2] + lift * .1 * k, P); const tall = s * k * (.035 + .012 * Math.sin(i * 2.1));
    ctx.fillStyle = iron ? A.sideDark : A.scute; ctx.beginPath(); ctx.moveTo(P.x - s * k * .025, P.y); ctx.lineTo(P.x, P.y - tall); ctx.lineTo(P.x + s * k * .025, P.y); ctx.fill(); }
  // the snout's tip (the drill's point) and the eyes
  back(bx, by, h, s, nodes, .2, 0, -nodes[2] + lift * .1 * k, P); ctx.fillStyle = iron ? A.drill : A.top; ctx.beginPath(); ctx.ellipse(P.x, P.y, s * k * .05, s * k * .03, Math.atan2(h.y, h.x), 0, TAU); ctx.fill();
  if (!iron) { ctx.fillStyle = A.outline; for (const v of [-.4, .4]) { back(bx, by, h, s, nodes, .2, v, -nodes[2] + .006 * k, Q); ctx.beginPath(); ctx.arc(Q.x, Q.y, Math.max(.8, s * k * .01), 0, TAU); ctx.fill(); } }
  for (const v of [-.62, .62]) { back(bx, by, h, s, nodes, 2, v, -nodes[2 * 4 + 2] + .01 * k, P); ctx.fillStyle = iron ? A.side : A.top; ctx.beginPath(); ctx.ellipse(P.x, P.y, s * k * .05, s * k * .035, 0, 0, TAU); ctx.fill(); }
  drawEyes(ctx, e, bx, by, h, s, nodes, k, A, iron, t, reduce, -nodes[2 * 4 + 2] + .01 * k, 1);
  // its live wake: a V spreading back from the snout as it moves
  if (!reduce) { const tip = nodes[0], wake = iron ? A.drillLight : "#c9b48a"; ctx.strokeStyle = wake; ctx.lineWidth = Math.max(1, s * .018);
    for (let r = 0; r < 3; r++) { const u = ((t * (iron ? 2.4 : 1.6) + r / 3) % 1), back0 = tip - u * 1.4 * k, wide = .12 * k + u * .5 * k; ctx.globalAlpha = (1 - u) * .55;
      for (const v of [-1, 1]) { proj(bx, by, h, tip - .05 * k - u * .3 * k, 0, 0, s, P); proj(bx, by, h, back0, v * wide, 0, s, Q); ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(Q.x, Q.y); ctx.stroke(); } }
    ctx.globalAlpha = 1;
    if (iron) { ctx.fillStyle = "#ffe08a"; for (let i = 0; i < 5; i++) { const a = t * 17 + i * 2.3, d = ((t * 3 + i * .21) % 1); proj(bx, by, h, tip + .02 * k, Math.sin(a) * .18 * k * d, d * .28 * k, s, P); ctx.globalAlpha = 1 - d; ctx.fillRect(P.x - 1, P.y - 1, Math.max(1.5, s * .016), Math.max(1.5, s * .016)); } ctx.globalAlpha = 1; } }
}
// The disguises: a log (bark, the cut end's rings) or a rock, its eyes on top blinking; the Augerjaw's decoy is its own body lying flat.
function drawDisguise(ctx, e, bx, by, h, s, nodes, k, A, t, reduce, line) {
  const rock = e.crocDisguise === "rock";
  ctx.fillStyle = "rgba(0,0,0,.25)"; outline(ctx, bx, by, h, s, nodes, 1, N - 3, 1.25, 0, 0); ctx.fill();
  if (rock) { ctx.fillStyle = A.rockDark; outline(ctx, bx, by, h, s, nodes, 1, 10, 1.2, .55, 0); ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = line; ctx.stroke();
    ctx.fillStyle = A.rock; outline(ctx, bx, by, h, s, nodes, 2, 9, .95, 1, 0); ctx.fill(); ctx.fillStyle = A.rockLight; outline(ctx, bx, by, h, s, nodes, 3, 7, .55, 1.15, 0); ctx.fill();
    ctx.strokeStyle = A.rockDark; ctx.lineWidth = Math.max(1, s * .014); for (const [i, v] of [[4.2, -.4], [6.1, .3], [7.4, -.2]]) { back(bx, by, h, s, nodes, i, v, 0, P); back(bx, by, h, s, nodes, i + .7, v + .3, 0, Q); ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(Q.x, Q.y); ctx.stroke(); }
    ctx.fillStyle = "#6f8a3c"; for (const [i, v] of [[5, .5], [6.5, -.55], [8.4, .2]]) { back(bx, by, h, s, nodes, i, v, .01, P); ctx.beginPath(); ctx.ellipse(P.x, P.y, s * k * .06, s * k * .03, 0, 0, TAU); ctx.fill(); } }
  else { const L0 = 1, L1 = 11, w = .7; ctx.fillStyle = A.logDark; outline(ctx, bx, by, h, s, nodes, L0, L1, w * 1.05, .6, 0); ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = line; ctx.stroke();
    ctx.fillStyle = A.log; outline(ctx, bx, by, h, s, nodes, L0, L1, w * .8, .8, 0); ctx.fill(); ctx.fillStyle = A.logLight; outline(ctx, bx, by, h, s, nodes, L0 + 1, L1 - 1, w * .3, .86, 0); ctx.fill();
    ctx.strokeStyle = A.bark; ctx.lineWidth = Math.max(1, s * .012); for (let i = 1.5; i <= 10.5; i += .9) { back(bx, by, h, s, nodes, i, -.55, -.05 * k, P); back(bx, by, h, s, nodes, i + .45, .55, -.05 * k, Q); ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(Q.x, Q.y); ctx.stroke(); }
    // the cut end (the tail end) with its rings, and a stub of a branch
    const j = L1 * 4; proj(bx, by, h, nodes[j], nodes[j + 1], nodes[j + 2] * .5, s, P); ctx.fillStyle = A.ring; ctx.beginPath(); ctx.ellipse(P.x, P.y, s * nodes[j + 3] * w * 1.1 + s * .02, s * nodes[j + 3] * w * .9 + s * .02, Math.atan2(h.x, -h.y), 0, TAU); ctx.fill();
    ctx.strokeStyle = A.logDark; ctx.beginPath(); ctx.ellipse(P.x, P.y, s * nodes[j + 3] * .4 + s * .01, s * nodes[j + 3] * .3 + s * .01, Math.atan2(h.x, -h.y), 0, TAU); ctx.stroke();
    back(bx, by, h, s, nodes, 6, .9, -.02 * k, P); back(bx, by, h, s, nodes, 6.6, 1.6, .02 * k, Q); seg(ctx, P.x, P.y, Q.x, Q.y, s * k * .03, s * k * .02, A.log, A.outline, Math.max(.6, line * .6)); }
  drawEyes(ctx, e, bx, by, h, s, nodes, k, A, false, t, reduce, rock ? .02 * k : .01 * k, 0);
}
// The thrust under a hover: a beam from the nozzle (the folded tail's tip) down to the ground, a ring of heat where it meets it.
function drawThrust(ctx, bx, by, h, s, nodes, k, A, t, reduce, fold, air) {
  if (fold < .5 || air < .05) return; const j = (N - 1) * 4; proj(bx, by, h, nodes[j], nodes[j + 1], nodes[j + 2] * CROC_FORM.foldDrawn + AIR, s, P); proj(bx, by, h, nodes[j], nodes[j + 1], 0, s, Q);
  const flick = reduce ? 1 : .85 + .15 * Math.sin(t * 40), w0 = s * k * .04, w1 = s * k * .2 * flick, g = ctx.createLinearGradient(P.x, P.y, Q.x, Q.y);
  g.addColorStop(0, A.thrustHot + ".95)"); g.addColorStop(.35, A.thrust + ".7)"); g.addColorStop(1, A.thrust + ".08)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(P.x - w0, P.y); ctx.lineTo(Q.x - w1, Q.y); ctx.lineTo(Q.x + w1, Q.y); ctx.lineTo(P.x + w0, P.y); ctx.closePath(); ctx.fill();
}
// The whole crocodile. `presentation`: reduced motion, safe mode.
export function drawCroc(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  if (!isCroc(e)) return false;
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), iron = e.kind === IRON_KIND, A = iron ? CROC_ART.iron : CROC_ART.mire, t = reduce ? 0 : now / 1000, F = CROC_FORM;
  const q = settle(e, now, reduce), k = Math.max(.6, Number(e.scale) || 1.3) * F.size, h = crocHeading(e), bx = e.x + ox, by = e.y + oy, line = Math.max(1.1, s * .024);
  const death = q[4], walking = reduce ? 0 : q[5], fold = iron ? q[7] : 0, air = q[8], sink = crocSinkOf(e), belly = iron ? crocBellyOf(e) : Math.max(crocBellyOf(e), death), jaw = q[2], swing = q[3];
  const nodes = crocNodes(e, k, t, swing, fold, walking, 0); crocAirFor((crocFoldStand(nodes, fold, F.nozzleClear * k, F.foldDrawn) + air * (1 - (1 - F.rise) * Math.min(1, fold))) * (1 - sink)); // on its tail, its thrust lifting it `rise` × its air above
  ctx.save(); if (e.dead) ctx.globalAlpha *= 1 - .35 * death;
  if (e.crocRoll && !reduce) { const cx = (bx + .5) * s, cy = (by + .62) * s; ctx.translate(cx, cy); ctx.rotate(Math.sin(e.crocRoll) * .12); ctx.translate(-cx, -cy); }
  if (sink >= .6) { AIR = 0; drawSubmerged(ctx, e, bx, by, h, s, nodes, k, A, iron, t, reduce, sink); ctx.restore(); return true; }
  if (e.crocDisguise && e.crocDisguise !== "decoy") { AIR = 0; drawDisguise(ctx, e, bx, by, h, s, nodes, k, A, t, reduce, line); ctx.restore(); return true; }
  if (sink > 0) ctx.globalAlpha *= 1 - sink * .8;
  // its shadow (on the ground, under it however high it hovers)
  ctx.fillStyle = `rgba(0,0,0,${(.26 / (1 + air * .8)).toFixed(3)})`; 
  ctx.beginPath(); for (let i = 0; i < N; i++) { const j = i * 4; proj(bx, by, h, nodes[j], nodes[j + 1] - nodes[j + 3] * 1.15, 0, s, P); if (i) ctx.lineTo(P.x, P.y); else ctx.moveTo(P.x, P.y); } for (let i = N - 1; i >= 0; i--) { const j = i * 4; proj(bx, by, h, nodes[j], nodes[j + 1] + nodes[j + 3] * 1.15, 0, s, P); ctx.lineTo(P.x, P.y); } ctx.closePath(); ctx.fill();
  if (iron) drawThrust(ctx, bx, by, h, s, nodes, k, A, t, reduce, fold, air);
  // the body: its underside, its flank, its back
  const under = belly > .5, last = fold > .05 ? 8 : N - 1;
  outline(ctx, bx, by, h, s, nodes, 0, last, .96, .35, 0); ctx.fillStyle = under ? A.side : A.belly; ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = line; ctx.stroke();
  outline(ctx, bx, by, h, s, nodes, 0, last, 1, .72, 0); ctx.fillStyle = under ? A.bellyLight : A.side; ctx.fill(); ctx.stroke();
  outline(ctx, bx, by, h, s, nodes, 3, last, .84, 1, 0); ctx.fillStyle = under ? A.belly : A.top; ctx.fill();
  if (!under) { outline(ctx, bx, by, h, s, nodes, 4, 9, .42, 1.03, 0); ctx.fillStyle = A.topLight; ctx.globalAlpha *= .55; ctx.fill(); ctx.globalAlpha /= .55; }
  if (under) { ctx.strokeStyle = A.bellyBand || A.seam; ctx.lineWidth = Math.max(1, s * .012); for (let i = 3.5; i <= 12; i += .4) { back(bx, by, h, s, nodes, i, -.75, 0, P); back(bx, by, h, s, nodes, i, .75, 0, Q); ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(Q.x, Q.y); ctx.stroke(); } }
  else if (iron) ironBack(ctx, e, bx, by, h, s, nodes, k, A, t, reduce, fold, last); else mireBack(ctx, bx, by, h, s, nodes, k, A, line);
  // the folded tail over its hips (drawn after the body so the fold reads at every stage, whichever way it faces)
  if (last < N - 1) foldedTail(ctx, bx, by, h, s, nodes, k, A, line);
  drawHead(ctx, e, bx, by, h, s, nodes, k, jaw, A, iron, t, reduce, belly, line);
  // the legs: outside its outline only, so each meets its flank
  ctx.save(); { const cx = (bx + .5) * s, cy = (by + .72) * s, big = 8 * k * s; ctx.beginPath(); ctx.rect(cx - big, cy - big, big * 2, big * 2); outline(ctx, bx, by, h, s, nodes, 0, last, .9, .7, 0, false); ctx.clip("evenodd"); }
  drawLegs(ctx, e, bx, by, h, s, nodes, k, walking, belly, t, A, iron, line);
  ctx.restore();
  if (e.hitFlash > 0 && !e.dead) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2); ctx.fillStyle = "#fff6ea"; outline(ctx, bx, by, h, s, nodes, 0, N - 1, 1, 1, 0); ctx.fill(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; }
  ctx.restore(); AIR = 0;
  return true;
}
// How high the Wayfarer is drawn while a crocodile holds her (tiles): up in the Augerjaw's clamp (its lift), low in the Loamwake's roll.
export function crocHeldLift(g) {
  const p = g?.player; if (!p || p.heldBy == null || !Array.isArray(g.enemies)) return 0;
  let e = null; for (const q of g.enemies) if (q.id === p.heldBy) { e = q; break; }
  if (!e || !isCroc(e) || !e.crocHolding || e.dead) return 0;
  return e.kind === IRON_KIND ? Math.max(0, Number(e.crocLift) || 0) * .55 : .08;
}

// ---------------------------------------------------------------- its ground
// Every marked hazard, the mud, the funnel, the buried jaws, cracks, the wake, furrows, the laser, bursts. `capture`: Close View's floor.
function ring(ctx, x, y, r, s, fill, edge, lw) { ctx.beginPath(); ctx.arc((x + .5) * s, (y + .72) * s, r * s, 0, TAU); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = lw; ctx.stroke(); } }
function laneMark(ctx, x, y, ax, ay, len, w, s, fill, edge, lw) { const px = -ay, py = ax, X = (u, v) => (x + .5 + ax * u + px * v) * s, Y = (u, v) => (y + .72 + ay * u + py * v) * s;
  ctx.beginPath(); ctx.moveTo(X(0, -w), Y(0, -w)); ctx.lineTo(X(len, -w), Y(len, -w)); ctx.lineTo(X(len, w), Y(len, w)); ctx.lineTo(X(0, w), Y(0, w)); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (edge) { ctx.strokeStyle = edge; ctx.lineWidth = lw; ctx.stroke(); } }
export function drawCrocGround(ctx, e, s, now = 0, { quiet = false, capture = false } = {}) {
  const F = e?.crocFx; if (!F || e.dead) return false; const t = quiet ? 0 : now / 1000, iron = e.kind === IRON_KIND, lw = Math.max(1.2, s * .03), pulse = quiet ? .75 : .6 + .25 * Math.sin(now / 90);
  ctx.save();
  for (const q of F.wake) { if (!q.on) continue; const u = q.t / q.life, a = q.a, ux = Math.cos(a), uy = Math.sin(a), px = -uy, py = ux, wide = .18 + u * .5, back0 = .2 + u * .8;
    ctx.strokeStyle = iron ? `rgba(255,214,140,${(.5 * (1 - u)).toFixed(3)})` : `rgba(206,184,140,${(.55 * (1 - u)).toFixed(3)})`; ctx.lineWidth = Math.max(1, s * .02);
    for (const v of [-1, 1]) { ctx.beginPath(); ctx.moveTo((q.x + .5) * s, (q.y + .72) * s); ctx.lineTo((q.x + .5 - ux * back0 + px * v * wide) * s, (q.y + .72 - uy * back0 + py * v * wide) * s); ctx.stroke(); }
    if (iron && !quiet) { ctx.fillStyle = `rgba(255,236,170,${(.8 * (1 - u)).toFixed(3)})`; ctx.fillRect((q.x + .5 + Math.sin(q.t * 31) * .2) * s, (q.y + .72 + Math.cos(q.t * 23) * .2) * s, Math.max(1.5, s * .02), Math.max(1.5, s * .02)); } }
  for (const q of F.furrows) { if (!q.on) continue; const u = q.t / q.life; ctx.strokeStyle = `rgba(70,50,32,${(.55 * (1 - u)).toFixed(3)})`; ctx.lineWidth = s * .16; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo((q.x + .5 - Math.cos(q.a) * .2) * s, (q.y + .72 - Math.sin(q.a) * .2) * s); ctx.lineTo((q.x + .5 + Math.cos(q.a) * .2) * s, (q.y + .72 + Math.sin(q.a) * .2) * s); ctx.stroke(); }
  for (const c of F.cracks) { if (!c.on) continue; const ux = Math.cos(c.a), uy = Math.sin(c.a), half = c.len / 2;
    if (!c.down) { const marked = c.t >= c.delay; ctx.strokeStyle = "rgba(30,20,12,.7)"; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath();
      for (let i = 0; i <= 6; i++) { const u = -half + c.len * i / 6, j = (i % 2 ? 1 : -1) * .07; const x = c.x + ux * u - uy * j, y = c.y + uy * u + ux * j; if (i) ctx.lineTo((x + .5) * s, (y + .72) * s); else ctx.moveTo((x + .5) * s, (y + .72) * s); } ctx.stroke();
      if (marked) ring(ctx, c.x, c.y, c.r, s, D.fill, D.edge, lw * pulse); }
    else { const u = Math.min(1, (c.t - c.delay - c.warn) / .6); ring(ctx, c.x, c.y, c.r * (.7 + .3 * u), s, `rgba(30,20,12,${(.55 * (1 - u)).toFixed(3)})`, null, 0); } }
  for (const q of F.hz) { if (!q.on) continue; const marked = q.warn > 0, k = q.total > 0 ? 1 - q.warn / q.total : 1;
    if (q.kind === "ring") { ring(ctx, q.x, q.y, q.r, s, D.fill, D.edge, lw * pulse); ring(ctx, q.x, q.y, q.r * k, s, D.fillStrong, null, 0);
      if (q.src === "ironRockets" || q.src === "ironHover") { ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(1, s * .02); const X = (q.x + .5) * s, Y = (q.y + .72) * s, r = q.r * s; ctx.beginPath(); ctx.moveTo(X - r * .5, Y); ctx.lineTo(X + r * .5, Y); ctx.moveTo(X, Y - r * .5); ctx.lineTo(X, Y + r * .5); ctx.stroke(); } continue; }
    if (q.kind === "mud") { if (marked) { ring(ctx, q.x, q.y, q.r, s, D.fill, D.edge, lw * pulse); ring(ctx, q.x, q.y, q.r * k, s, "rgba(90,66,40,.35)", null, 0); continue; }
      const fade = Math.min(1, (q.life - q.t) / .6, q.t / .3); ctx.globalAlpha = fade; ring(ctx, q.x, q.y, q.r, s, "rgba(84,60,36,.62)", "rgba(52,36,20,.7)", Math.max(1, s * .02)); ring(ctx, q.x, q.y, q.r * .7, s, "rgba(110,82,52,.45)", null, 0);
      if (!quiet) { ctx.fillStyle = "rgba(170,140,100,.6)"; for (let i = 0; i < 5; i++) { const a = i * 1.7 + q.seq, d = q.r * (.2 + .6 * ((i * .37) % 1)), b = (t * 1.3 + i * .3) % 1; ctx.beginPath(); ctx.arc((q.x + .5 + Math.cos(a) * d) * s, (q.y + .72 + Math.sin(a) * d) * s, s * .04 * b, 0, TAU); ctx.fill(); } }
      ctx.globalAlpha = 1; continue; }
    if (q.kind === "sink") { if (marked) { ring(ctx, q.x, q.y, q.r, s, D.fill, D.edge, lw * pulse); ring(ctx, q.x, q.y, q.r2, s, D.fillStrong, D.edge, lw); continue; }
      ring(ctx, q.x, q.y, q.r, s, "rgba(60,42,26,.45)", D.edge, lw * .7); ring(ctx, q.x, q.y, q.r2, s, D.fillStrong, D.edge, lw * pulse); ring(ctx, q.x, q.y, q.r2 * .5, s, "rgba(20,12,6,.7)", null, 0);
      ctx.strokeStyle = "rgba(40,26,14,.6)"; ctx.lineWidth = Math.max(1, s * .02); for (let i = 0; i < 6; i++) { const a0 = i * TAU / 6 + t * 2.2; ctx.beginPath(); for (let j = 0; j <= 8; j++) { const u = j / 8, rr = q.r * (1 - u * .85), a = a0 + u * 2; const X = (q.x + .5 + Math.cos(a) * rr) * s, Y = (q.y + .72 + Math.sin(a) * rr) * s; if (j) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); } ctx.stroke(); }
      continue; }
    if (q.kind === "trap") { if (marked) { ring(ctx, q.x, q.y, q.r, s, "rgba(90,66,40,.25)", D.edge, lw * pulse); continue; }
      // the buried jaws: a faint outline of teeth in the earth, the tongue at its middle; stepped on, marked strongly a beat before it snaps
      const X = (q.x + .5) * s, Y = (q.y + .72) * s, r = q.r * s; ctx.strokeStyle = "rgba(40,30,18,.45)"; ctx.lineWidth = Math.max(1, s * .016);
      for (const f of [-1, 1]) { ctx.beginPath(); ctx.ellipse(X, Y + f * r * .18, r * .85, r * .38, 0, f < 0 ? Math.PI : 0, f < 0 ? TAU : Math.PI); ctx.stroke();
        ctx.fillStyle = "rgba(230,220,190,.45)"; for (let i = 1; i < 8; i++) { const a = (f < 0 ? Math.PI : 0) + i * Math.PI / 8, tx = X + Math.cos(a) * r * .85, ty = Y + f * r * .18 + Math.sin(a) * r * .38; ctx.beginPath(); ctx.moveTo(tx - s * .015, ty); ctx.lineTo(tx, ty - f * s * .035); ctx.lineTo(tx + s * .015, ty); ctx.fill(); } }
      ctx.fillStyle = "rgba(150,70,70,.45)"; ctx.beginPath(); ctx.ellipse(X, Y, q.r2 * s * .7, q.r2 * s * .4, 0, 0, TAU); ctx.fill();
      if (q.armed) ring(ctx, q.x, q.y, q.r, s, D.fillStrong, D.edge, lw * 1.2); continue; }
    if (q.kind === "column") { if (marked) { ring(ctx, e.x, e.y, q.r, s, D.fill, D.edge, lw * pulse); continue; } ring(ctx, e.x, e.y, q.r, s, "rgba(255,140,60,.3)", D.edge, lw * pulse); ring(ctx, e.x, e.y, q.r * .55, s, "rgba(255,220,160,.35)", null, 0); continue; }
    if (q.kind === "wave") { if (marked) { ring(ctx, q.x, q.y, q.r, s, D.fill, D.edge, lw * pulse); continue; } const front = Math.min(q.r, q.t * 7); ring(ctx, q.x, q.y, front, s, null, iron ? "rgba(255,190,90,.85)" : D.edge, Math.max(2, s * .08)); continue; }
    if (q.kind === "lane") { if (marked) { laneMark(ctx, q.x, q.y, q.ax, q.ay, q.len, q.w, s, D.fill, D.edge, lw * pulse); continue; } laneMark(ctx, q.x, q.y, q.ax, q.ay, q.len, q.w * .7, s, "rgba(70,50,30,.5)", null, 0); continue; }
  }
  const b = F.beam; if (b.on) { const x0 = (b.x + .5) * s, y0 = (b.y + .5) * s;
    if (b.warn > 0) { ctx.fillStyle = D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = lw * pulse; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.arc(x0, y0, b.len * s, Math.min(b.a0, b.a1), Math.max(b.a0, b.a1)); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = D.edge; ctx.lineWidth = lw * 1.4; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + Math.cos(b.a0) * b.len * s, y0 + Math.sin(b.a0) * b.len * s); ctx.stroke(); }
    else if (!capture) { const x1 = x0 + Math.cos(b.a) * b.len * s, y1 = y0 + Math.sin(b.a) * b.len * s; ctx.lineCap = "round"; ctx.strokeStyle = "rgba(255,80,40,.35)"; ctx.lineWidth = b.w * 2 * s * 1.8; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
      ctx.strokeStyle = "#ff5a30"; ctx.lineWidth = b.w * s; ctx.stroke(); ctx.strokeStyle = "#fff0d8"; ctx.lineWidth = Math.max(1, b.w * s * .35); ctx.stroke(); } }
  if (!capture) for (const q of F.bursts) { if (!q.on) continue; const u = q.t / q.total, X = (q.x + .5) * s, Y = (q.y + .72) * s, r = q.r * s * (.5 + .7 * u);
    ctx.globalAlpha = 1 - u;
    if (q.kind === 2) { ctx.fillStyle = "#ffe08a"; for (let i = 0; i < 7; i++) { const a = i * TAU / 7 + q.x; ctx.fillRect(X + Math.cos(a) * r, Y + Math.sin(a) * r * .6, Math.max(1.5, s * .025), Math.max(1.5, s * .025)); } }
    else if (q.kind === 4) { ctx.fillStyle = "rgba(255,160,60,.6)"; ctx.beginPath(); ctx.arc(X, Y, r, 0, TAU); ctx.fill(); ctx.fillStyle = "rgba(80,70,64,.5)"; ctx.beginPath(); ctx.arc(X, Y - r * .3, r * .8, 0, TAU); ctx.fill(); }
    else { ctx.fillStyle = q.kind === 3 ? "rgba(96,70,44,.7)" : q.kind === 1 ? "rgba(120,94,64,.65)" : "rgba(255,246,220,.5)"; for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + q.y; ctx.beginPath(); ctx.arc(X + Math.cos(a) * r, Y + Math.sin(a) * r * .55 - r * .2 * (1 - u), s * .06 * (1 - u * .5), 0, TAU); ctx.fill(); } }
    ctx.globalAlpha = 1; }
  ctx.restore(); return true;
}
export { MIRE_KIND, IRON_KIND };
