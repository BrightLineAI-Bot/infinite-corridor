// The Boss Forge's mounts in the Standard View (beast-mounts-render.ts drawMount calls drawForgeMount under the saddle and rider).
// Original designs, drawn in the views' flat-shaded way with no image cache (a few dozen canvas ops a frame, only while ridden):
//   Hodback       a small stocky mason-beast in side view: a squat hide body on four short thick legs, a timber mortar hod for a back
//                 with a lip of wet mortar where the rider sits, a flat steel trowel for a snout and a lamp-bead eye; Trowel Smack
//                 dips the trowel, Lay Course and Mortar Lob jolt the hod.
//   Little Keel   a small walking citadel: a round stone keep on four buttress legs, mortar courses across it, a crenellated ring at
//                 the top the rider sits in, a little banner, a lodestone bead glowing in its gate (brighter on a Tug), roots
//                 curling from its feet on a Root Lash, and a booster cowl under its floor whose flame shows while it lifts.
// Feet at (x + .5, y + .8) tiles, facing `face` (1 right, -1 left); the saddle's top at MOUNT_BEASTS[beast].seat tiles over the feet.
// Reduced motion and safe mode: no gait bob, no flicker. Pure drawing: nothing kept, nothing allocated but the canvas's own paths.
import { FORGE_MOUNTS, FORGE_POSE } from "./forge-mounts.js?v=r1512-e8f3cd6b89a0";

const TAU = Math.PI * 2;
function ell(ctx, x, y, rx, ry, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, Math.max(.5, rx), Math.max(.5, ry), 0, 0, TAU); ctx.fill(); }
function poly(ctx, fill, pts, stroke = null, w = 1) { ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); ctx.fill(); if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = w; ctx.stroke(); } }
const P = []; // one reused point list
function pts(...v) { P.length = 0; for (const n of v) P.push(n); return P; }
const moveT = (id) => (FORGE_POSE.move === id ? Math.max(0, Math.min(1, FORGE_POSE.t / .3)) : -1);

// Draws the forged mount `beast` with its feet at tile (x + .5, y + .8). `step`: the walk's phase (tiles walked), `lift` px up.
export function drawForgeMount(ctx, beast, x, y, s, now, face = 1, step = 0, reduce = false) {
  ctx.save(); try {
    const fx = (x + .5) * s, fy = (y + .8) * s, u = s; // u: px a tile
    ell(ctx, fx, fy + u * .03, u * .62, u * .13, "rgba(4,4,6,.38)"); // the ground shadow
    if (beast === "hodback") drawHodback(ctx, fx, fy, u, now, face, step, reduce);
    else if (beast === "littleKeel") drawKeel(ctx, fx, fy, u, now, face, step, reduce);
  } finally { ctx.restore(); }
}
function drawHodback(ctx, fx, fy, u, now, f, step, reduce) {
  const V = FORGE_MOUNTS.hodback.view, w = reduce ? 0 : Math.sin(step * Math.PI), bob = reduce ? 0 : Math.abs(w) * u * .025;
  const sm = moveT("smack"), jolt = Math.max(moveT("course"), moveT("lob")), j = jolt >= 0 ? Math.sin(jolt * Math.PI) * u * .05 : 0, X = (dx) => fx + dx * u * f, Y = (dy) => fy - dy * u - bob;
  // legs: four short thick posts, the near pair drawn after the body
  const leg = (dx, ph, col) => { const sw = w * ph * u * .06; poly(ctx, col, pts(X(dx - .09) + sw, Y(.3), X(dx + .09) + sw, Y(.3), X(dx + .1) + sw * 1.4, fy, X(dx - .1) + sw * 1.4, fy)); ell(ctx, X(dx) + sw * 1.4, fy - u * .02, u * .12, u * .05, V.foot); };
  leg(-.34, -1, V.hideDark); leg(.3, 1, V.hideDark);
  ell(ctx, X(0), Y(.42), u * .62, u * .28, V.hide); // the squat body
  ell(ctx, X(.02), Y(.32), u * .5, u * .14, V.belly);
  ell(ctx, X(-.6), Y(.5), u * .1, u * .07, V.hideDark); // the tail stub
  leg(-.24, 1, V.hide); leg(.4, -1, V.hide);
  // the head and its trowel snout (dips on a smack)
  const dip = sm >= 0 ? Math.sin(sm * Math.PI) * .18 : 0;
  ell(ctx, X(.58), Y(.5 - dip * .3), u * .2, u * .17, V.hide);
  poly(ctx, V.trowel, pts(X(.7), Y(.52 - dip * .5), X(1.04), Y(.42 - dip), X(1.06), Y(.36 - dip), X(.72), Y(.42 - dip * .5)), V.trowelEdge, Math.max(1, u * .02));
  ell(ctx, X(.62), Y(.56 - dip * .3), u * .045, u * .045, V.eye); // the lamp-bead eye
  // the hod on its back: a timber box narrowing to the bottom, a strap round the body, wet mortar heaped in it (the rider's seat)
  poly(ctx, V.hod, pts(X(-.42), Y(.86 + j / u), X(.34), Y(.86 + j / u), X(.26), Y(.56), X(-.34), Y(.56)), V.hodRim, Math.max(1, u * .025));
  ctx.strokeStyle = V.strap; ctx.lineWidth = Math.max(1, u * .04); ctx.beginPath(); ctx.moveTo(X(-.05), Y(.58)); ctx.lineTo(X(-.02), Y(.18)); ctx.stroke();
  ell(ctx, X(-.04), Y(.86) - j, u * .36, u * .07, V.mortar);
  for (const dx of [-.22, .02, .2]) ell(ctx, X(dx), Y(.9) - j, u * .06, u * .035, "#e6dfd0");
}
function drawKeel(ctx, fx, fy, u, now, f, step, reduce) {
  const V = FORGE_MOUNTS.littleKeel.view, w = reduce ? 0 : Math.sin(step * Math.PI), bob = reduce ? 0 : Math.abs(w) * u * .02, X = (dx) => fx + dx * u * f, Y = (dy) => fy - dy * u - bob;
  const lash = moveT("lash"), tug = moveT("tug"), boosting = FORGE_POSE.boosting || FORGE_POSE.lift > 0 && FORGE_POSE.beast === "littleKeel";
  // the booster's flame under the floor (while it lifts)
  if (boosting) { const fl = reduce ? 1 : .8 + .2 * Math.sin(now / 40); poly(ctx, V.flame, pts(X(-.16), Y(.24), X(.16), Y(.24), X(0), Y(.24 - .45 * fl))); poly(ctx, V.flameCore, pts(X(-.07), Y(.24), X(.07), Y(.24), X(0), Y(.24 - .22 * fl))); }
  // four buttress legs, splayed
  const leg = (dx, ph, col) => { const sw = w * ph * u * .05; poly(ctx, col, pts(X(dx - .08), Y(.4), X(dx + .08), Y(.4), X(dx * 1.35 + .08) + sw, fy, X(dx * 1.35 - .1) + sw, fy)); };
  leg(-.34, -1, V.stoneDark); leg(.34, 1, V.stoneDark);
  ctx.fillStyle = V.mortar; ctx.fillRect(X(-.3) - (f < 0 ? u * .6 : 0), Y(.3), u * .6, u * .06); // the cowl's rim
  // the keep: a drum of stone, mortar courses across it, lit on its near side
  const L = Math.min(X(-.42), X(.42)), R = Math.max(X(-.42), X(.42));
  ctx.fillStyle = V.stone; ctx.fillRect(L, Y(.92), R - L, Y(.3) - Y(.92));
  ctx.fillStyle = V.stoneLit; ctx.fillRect(f > 0 ? R - u * .14 : L, Y(.92), u * .14, Y(.3) - Y(.92));
  ctx.strokeStyle = V.mortar; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); for (const h of [.45, .6, .75]) { ctx.moveTo(L, Y(h)); ctx.lineTo(R, Y(h)); } ctx.stroke();
  // the crenellated ring at the top (the rider sits in it)
  for (let i = 0; i < 4; i++) { const cx = -.36 + i * .24; ctx.fillStyle = i % 2 ? V.stoneDark : V.stone; ctx.fillRect(Math.min(X(cx), X(cx + .14)), Y(1.04), u * .14, Y(.9) - Y(1.04)); }
  ctx.strokeStyle = V.stoneDark; ctx.lineWidth = Math.max(1, u * .025); ctx.strokeRect(L, Y(.92), R - L, Y(.3) - Y(.92));
  // the gate, its lodestone bead (brighter on a Tug)
  const g = tug >= 0 ? 1 - tug * .4 : 0; ctx.fillStyle = "#2a2622"; ctx.beginPath(); ctx.arc(X(.12), Y(.48), u * .1, Math.PI, 0); ctx.fillRect(X(.12) - u * .1, Y(.48), u * .2, u * .12); ctx.fill();
  if (g > 0) ell(ctx, X(.12), Y(.48), u * (.12 + .1 * g), u * (.12 + .1 * g), "rgba(127,208,255,.35)");
  ell(ctx, X(.12), Y(.48), u * .05, u * .05, V.lode); ell(ctx, X(.12), Y(.49), u * .02, u * .02, V.lodeCore);
  // a little banner on a pole at the back
  ctx.strokeStyle = V.stoneDark; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(X(-.4), Y(1.04)); ctx.lineTo(X(-.4), Y(1.34)); ctx.stroke();
  poly(ctx, V.banner, pts(X(-.4), Y(1.34), X(-.62), Y(1.28), X(-.4), Y(1.2)));
  leg(-.22, 1, V.stone); leg(.22, -1, V.stone);
  // Root Lash: roots curling from the feet forward
  if (lash >= 0) { ctx.strokeStyle = V.root; ctx.lineWidth = Math.max(1.5, u * .05); ctx.beginPath(); for (const dx of [-.3, .3]) { ctx.moveTo(X(dx * 1.35), fy); ctx.quadraticCurveTo(X(dx + .4), fy - u * .2, X(.6 + lash * .6), fy - u * .05); } ctx.stroke(); }
}
