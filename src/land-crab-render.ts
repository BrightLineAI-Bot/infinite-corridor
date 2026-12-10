// The Land Crab and Captain Mushroom in Standard View (Tim, 2026-12-10): a big orange crab seen from above and a little in front, its
// shell wide and low, eyes up on stalks, two great claws before it, four jointed knife legs a side, and on its back a garden of moss,
// lichen and small mushrooms; on that garden rides Captain Mushroom, a blue flying fish with a red mushroom cap. Its Mushroom Guys: small
// violet-capped mushrooms on stubby legs. Its ground: grapple marks and cables (DANGER pink while marked, crackling once live), falling
// spore mushrooms and their clouds, swelling eruptions, the water jet and its spout, its feet's stab marks, bursts.
// Reads only the pose contract (land-crab.ts: e.crabPose, e.crabSide, e.crabClaw, e.crabOpen, e.crabSlam, e.crabWalk, e.crabHeading,
// e.crabFx); pure drawing, nothing allocated per frame beyond canvas calls (its scratch points are module-level). The feet are drawn
// where the hit test puts them (crabFootAt), so what is seen is what hurts.
import { CRAB, crabFootAt, crabHeading } from "./land-crab.ts";

const TAU = Math.PI * 2;
// The colours (Tim: orange; moss, small mushrooms and lichens on its back; the fish's colours are ours: blue against the orange shell).
export const CRAB_ART = Object.freeze({
  shell: "#e0752c", shellLight: "#f4a256", shellDark: "#a8461c", outline: "#3a1a0c", belly: "#f3d3a4", leg: "#d8692a", legDark: "#8e3a16", knife: "#f2ece0", knifeEdge: "#2a1a12",
  claw: "#e8823a", clawTip: "#3a1f14", eye: "#141012", eyeGlint: "#fff6dc", stalk: "#c85e22",
  moss: "#5f8f34", mossLight: "#8cb94e", mossDark: "#3c5f22", lichen: "#c9d48a", lichenGrey: "#a9b8a4", shroomCap: "#c98a4a", shroomStem: "#f0e2c4",
  fish: "#4d8fd0", fishLight: "#a9d4f4", fishDark: "#22507e", fin: "#7fc0ee", cap: "#c22a3a", capSpot: "#fff2e0", capRim: "#7c1424",
  guyCap: "#7a3fb0", guyCapLight: "#a46ad8", guySpot: "#f2e9d8", guyStem: "#efe3c8", guyFoot: "#b59d7a",
  water: "#6cc3f0", waterLight: "#dff5ff", waterDeep: "#2a78b8", spore: "rgba(214,200,120,", sporeDeep: "rgba(150,170,80,", cable: "#2c2c30", spark: "#cfe8ff", sparkHot: "#fff7a8",
  earth: "#7a5a3a", earthLight: "#a88560",
});
const A = CRAB_ART;
export const CRAB_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)" });
const D = CRAB_DANGER;
// The drawn shape (presentation only), in tiles × its scale: the shell `w` × `h` (seen from above, flattened `squash` on screen), lifted
// `lift` off the ground; the legs' knees `knee` up; the claws' arm `arm` long, its palm `palm` round; the eyes `stalk` up.
export const CRAB_SHAPE = Object.freeze({ w: .7, h: .52, squash: .62, lift: .34, knee: .3, kneeOut: .25, arm: .42, palm: .27, finger: .32, stalk: .26, spots: 11 });
const P = { x: 0, y: 0 }, Q = { x: 0, y: 0 }, FT = { x: 0, y: 0 };

// A point at (along, across) tiles from its middle in its own frame (heading h), into `out`, as screen pixels (before lift).
function at(e, h, along, across, s, out) { out.x = (e.x + .5 + h.x * along - h.y * across) * s; out.y = (e.y + .72 + (h.y * along + h.x * across) * CRAB_SHAPE.squash) * s; return out; }
function blade(ctx, x0, y0, x1, y1, w0, w1, fill) { const dx = x1 - x0, dy = y1 - y0, m = Math.hypot(dx, dy) || 1, px = -dy / m, py = dx / m; ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(x0 + px * w0, y0 + py * w0); ctx.lineTo(x1 + px * w1, y1 + py * w1); ctx.lineTo(x1 - px * w1, y1 - py * w1); ctx.lineTo(x0 - px * w0, y0 - py * w0); ctx.closePath(); ctx.fill(); }

// One leg: from its hip on the shell's rim out and up to a knee, then down to the knife point where the foot stands (crabFootAt): fanned
// out round the shell, front legs forward, back legs back.
function drawLeg(ctx, e, h, side, i, s, k, lift, walk, dead) {
  const B = CRAB.body, S = CRAB_SHAPE, along = (i - (B.feet - 1) / 2) * S.h * k * .55;
  at(e, h, along, side * S.w * .6 * k, s, P); P.y -= lift * .8;
  crabFootAt(e, side, i, FT); let fx = (FT.x + .5) * s, fy = (FT.y + .72) * s;
  if (dead) { fx = P.x + (fx - P.x) * .5; fy = P.y + s * .15; }
  const up = Math.max(0, Math.sin(walk * 7 + i * 1.7 + (side > 0 ? Math.PI : 0))) * s * .08, ox = fx - P.x, oy = fy - P.y, m = Math.hypot(ox, oy) || 1;
  const kx = P.x + ox * .5 + ox / m * S.kneeOut * k * s * .3, ky = P.y + oy * .35 - S.knee * k * s * (dead ? .3 : 1) - up;
  ctx.lineCap = "round";
  blade(ctx, P.x, P.y, kx, ky, s * .085 * k, s * .07 * k, A.legDark); blade(ctx, P.x, P.y - s * .015, kx, ky - s * .015, s * .06 * k, s * .05 * k, A.leg);
  ctx.fillStyle = A.legDark; ctx.beginPath(); ctx.arc(kx, ky, s * .065 * k, 0, TAU); ctx.fill();
  const mx = kx + (fx - kx) * .6, my = ky + (fy - up - ky) * .6;
  blade(ctx, kx, ky, mx, my, s * .06 * k, s * .045 * k, A.leg); ctx.fillStyle = A.legDark; ctx.beginPath(); ctx.arc(mx, my, s * .045 * k, 0, TAU); ctx.fill();
  blade(ctx, mx, my, fx, fy - up, s * .045 * k, s * .004, A.knife); ctx.strokeStyle = A.knifeEdge; ctx.lineWidth = Math.max(1, s * .012); ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(fx, fy - up); ctx.stroke();
}
// One claw: from its shoulder out along its reach; `ext` tiles, raised `raise` (0..1), opened `open`, slammed down `slam`.
function drawClaw(ctx, e, h, side, s, k, lift, ext, raise, open, slam) {
  const S = CRAB_SHAPE; at(e, h, S.h * .7 * k, side * CRAB.pincer.side * k, s, P); P.y -= lift;
  at(e, h, (S.h * .7 + S.arm + ext) * k, side * (CRAB.pincer.side + .12) * k, s, Q); Q.y -= lift + raise * s * .55 * k - slam * s * .5 * k;
  const ex = P.x + (Q.x - P.x) * .5 + side * h.y * s * .08, ey = Math.min(P.y, Q.y) - s * (.18 + raise * .25) * k;
  blade(ctx, P.x, P.y, ex, ey, s * .1 * k, s * .085 * k, A.shellDark); blade(ctx, ex, ey, Q.x, Q.y, s * .085 * k, s * .1 * k, A.claw);
  ctx.fillStyle = A.shellDark; ctx.beginPath(); ctx.arc(ex, ey, s * .08 * k, 0, TAU); ctx.fill();
  const a = Math.atan2(Q.y - ey, Q.x - ex), r = S.palm * k * s, fl = S.finger * k * s, op = (.12 + open * .55);
  ctx.fillStyle = A.claw; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, s * .025);
  ctx.beginPath(); ctx.ellipse(Q.x, Q.y, r * 1.15, r * .8, a, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.shellLight; ctx.beginPath(); ctx.ellipse(Q.x - Math.cos(a) * r * .2, Q.y - Math.sin(a) * r * .2 - r * .25, r * .5, r * .25, a, 0, TAU); ctx.fill();
  for (const f of [-1, 1]) { const fa = a + f * op, bx = Q.x + Math.cos(a) * r * .8, by = Q.y + Math.sin(a) * r * .8, tx = bx + Math.cos(fa) * fl, ty = by + Math.sin(fa) * fl;
    blade(ctx, bx, by, tx, ty, r * .42, r * .05, f < 0 ? A.claw : A.shellDark); ctx.fillStyle = A.clawTip; ctx.beginPath(); ctx.arc(tx, ty, Math.max(1, s * .022 * k), 0, TAU); ctx.fill(); }
}
// The garden on its back: moss patches, pale lichen rosettes and small mushrooms, laid by a fixed pattern (never per frame state).
const GARDEN = Object.freeze([[-.3, -.2, .26, 0], [.15, .25, .22, 0], [.25, -.28, .18, 0], [-.05, .02, .3, 0], [-.42, .2, .14, 1], [.36, .05, .1, 1], [-.12, -.36, .09, 1], [.1, -.1, .07, 2], [-.24, .1, .06, 2], [.3, .3, .055, 2], [-.36, -.04, .05, 2], [.02, .34, .06, 2]]);
function drawGarden(ctx, x, y, w, hgt, s, k) {
  for (const [u, v, r, kind] of GARDEN) { const px = x + u * w * 2, py = y + v * hgt * 2, R = r * s * k;
    if (kind === 0) { ctx.fillStyle = A.mossDark; ctx.beginPath(); ctx.ellipse(px, py, R * 1.1, R * .75, u, 0, TAU); ctx.fill(); ctx.fillStyle = A.moss; ctx.beginPath(); ctx.ellipse(px - R * .1, py - R * .1, R * .9, R * .58, u, 0, TAU); ctx.fill();
      ctx.fillStyle = A.mossLight; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(px + Math.cos(i * 1.9 + u * 5) * R * .5, py + Math.sin(i * 1.9 + u * 5) * R * .3, R * .16, 0, TAU); ctx.fill(); } continue; }
    if (kind === 1) { ctx.fillStyle = A.lichenGrey; ctx.beginPath(); ctx.arc(px, py, R, 0, TAU); ctx.fill(); ctx.fillStyle = A.lichen; for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + u; ctx.beginPath(); ctx.arc(px + Math.cos(a) * R * .55, py + Math.sin(a) * R * .45, R * .38, 0, TAU); ctx.fill(); } continue; }
    ctx.fillStyle = A.shroomStem; ctx.fillRect(px - R * .25, py - R * 1.1, R * .5, R * 1.1); ctx.fillStyle = A.shroomCap; ctx.beginPath(); ctx.ellipse(px, py - R * 1.1, R * .8, R * .5, 0, Math.PI, TAU); ctx.fill(); ctx.fillStyle = A.capSpot; ctx.beginPath(); ctx.arc(px - R * .2, py - R * 1.35, R * .12, 0, TAU); ctx.fill(); }
}
// Captain Mushroom: a blue flying fish with wing fins and a red spotted mushroom cap. (x, y) its screen point, `ax` which way it faces on
// screen (-1 / 1), `flap` 0..1 its wings' beat, `size` pixels.
export function drawCaptainMushroom(ctx, x, y, ax, flap, size, alpha = 1) {
  const L = size, H = size * .38; ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); if (ax < 0) ctx.scale(-1, 1);
  ctx.fillStyle = A.fin; for (const f of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-L * .05, 0); ctx.quadraticCurveTo(-L * .3, f * H * (1.4 + flap * .9) - H * .4, -L * .55, f * H * (1.1 + flap * .6) - H * .3); ctx.quadraticCurveTo(-L * .25, f * H * .3, -L * .05, 0); ctx.fill(); }
  ctx.fillStyle = A.fishDark; ctx.beginPath(); ctx.moveTo(-L * .45, 0); ctx.lineTo(-L * .75, -H * .7); ctx.lineTo(-L * .65, 0); ctx.lineTo(-L * .75, H * .7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = A.fish; ctx.strokeStyle = A.fishDark; ctx.lineWidth = Math.max(1, L * .04); ctx.beginPath(); ctx.ellipse(0, 0, L * .5, H * .55, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.fishLight; ctx.beginPath(); ctx.ellipse(L * .02, H * .18, L * .36, H * .22, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = A.eyeGlint; ctx.beginPath(); ctx.arc(L * .3, -H * .08, H * .16, 0, TAU); ctx.fill(); ctx.fillStyle = A.eye; ctx.beginPath(); ctx.arc(L * .33, -H * .08, H * .09, 0, TAU); ctx.fill();
  // the cap, sat on its head
  ctx.fillStyle = A.capRim; ctx.beginPath(); ctx.ellipse(L * .18, -H * .5, L * .3, H * .2, -.15, 0, TAU); ctx.fill();
  ctx.fillStyle = A.cap; ctx.beginPath(); ctx.ellipse(L * .18, -H * .58, L * .28, H * .5, -.15, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = A.capSpot; for (const [u, v, r] of [[.05, -.85, .09], [.22, -.95, .07], [.32, -.72, .06]]) { ctx.beginPath(); ctx.arc(L * u, H * v, L * r, 0, TAU); ctx.fill(); }
  ctx.restore();
}
// A Mushroom Guy (its own creature: e.kind "mushroomGuy"): a violet spotted cap on a pale stalk, two stubby legs, two dot eyes.
export function drawMushroomGuy(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), k = Math.max(.4, Number(e.scale) || .55), x = (e.x + ox + .5) * s, y = (e.y + oy + .78) * s, t = reduce ? 0 : now / 1000; // (its scale × 1.3: a Mushroom Guy reads at a glance)
  const bob = Math.abs(Math.sin(t * 9 + (e.x || 0))) * s * .04 * k, wind = e.pack?.attack && e.pack.phase === "windup" ? .25 : 0, R = s * .72 * k, fade = e.dead ? .5 : 1;
  ctx.save(); ctx.globalAlpha *= fade;
  ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(x, y, R * .7, R * .25, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = A.guyFoot; for (const f of [-1, 1]) { ctx.beginPath(); ctx.ellipse(x + f * R * .28, y - R * .08 - (f > 0 ? bob : 0), R * .2, R * .12, 0, 0, TAU); ctx.fill(); }
  ctx.fillStyle = A.guyStem; ctx.strokeStyle = "#6b5a44"; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.ellipse(x, y - R * .55 - bob, R * .36, R * .5, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.eye; for (const f of [-1, 1]) { ctx.beginPath(); ctx.arc(x + f * R * .13 + (e.facingX || 1) * R * .06, y - R * .6 - bob, R * .06, 0, TAU); ctx.fill(); }
  const cy = y - R * 1 - bob + wind * R * .3, tilt = wind * (e.facingX || 1) * .5;
  ctx.fillStyle = A.guyCap; ctx.strokeStyle = "#3a2450"; ctx.beginPath(); ctx.ellipse(x, cy, R * .62, R * .48, tilt, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.guyCapLight; ctx.beginPath(); ctx.ellipse(x - R * .15, cy - R * .25, R * .2, R * .1, tilt, 0, TAU); ctx.fill();
  ctx.fillStyle = A.guySpot; for (const [u, v] of [[-.3, -.15], [.1, -.3], [.35, -.1]]) { ctx.beginPath(); ctx.arc(x + u * R, cy + v * R, R * .08, 0, TAU); ctx.fill(); }
  if (e.hitFlash > 0 && !e.dead) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = .35; ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(x, y - R * .6, R * .6, 0, TAU); ctx.fill(); }
  ctx.restore(); return true;
}

// ---------------------------------------------------------------- the crab, in the world
// How far each claw reaches (tiles past its rest) for a pose, and how high it is raised.
function clawReach(e, side) {
  const p = e.crabPose, mine = side === (e.crabSide || 1);
  if (p === "pincerWind") return mine ? [-.1, .7] : [0, .2];
  if (p === "pincer") return mine ? [CRAB.pincer.reach * .9, .1] : [0, .25];
  if (p === "grabWind") return mine ? [-.15, .9] : [0, .2];
  if (p === "grabReach") return mine ? [CRAB.grabOne.reach * .85, .3] : [0, .2];
  if (p === "grabHold" || p === "grabToss") return mine ? [CRAB.grabOne.reach * .5, 1] : [0, .25];
  if (p === "grab2Wind") return [.1, .9];
  if (p === "grab2Hold") return [CRAB.grabTwo.reach * .55, 1];
  if (p === "grab2Slam") return [CRAB.grabTwo.reach * .55, 1 - (Number(e.crabSlam) || 0)];
  if (p === "grappleWind" || p === "grapple") return [.25, .8];
  if (p === "pull") return [.35, .55];
  if (p === "spoutWind" || p === "spout") return [-.05, .45];
  return [0, Math.max(0, Number(e.crabClaw) || 0) * .5];
}
export function drawLandCrab(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  if (e.kind === "mushroomGuy") return drawMushroomGuy(ctx, e, s, now, ox, oy, presentation);
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), dead = !!e.dead, k = Math.max(.6, Number(e.scale) || 1.25), S = CRAB_SHAPE, h = crabHeading(e), t = reduce ? 0 : now / 1000;
  const walk = Number(e.crabWalk) || 0, rear = e.crabPose === "spoutWind" || e.crabPose === "spout" ? s * .12 * k : 0, lift = S.lift * k * s + rear, open = Math.max(0, Math.min(1, Number(e.crabOpen) || 0)), stun = Math.max(0, Math.min(1, Number(e.poiseBreak) || 0));
  const E = { x: e.x + ox, y: e.y + oy, crabWalk: walk, crabHeading: h, scale: e.scale };
  ctx.save(); if (dead) ctx.globalAlpha *= .75;
  if (stun > 0 && !reduce && !dead) { const cx = (E.x + .5) * s, cy = (E.y + .7) * s; ctx.translate(cx, cy); ctx.rotate(Math.sin(t * 7) * .05 * stun); ctx.translate(-cx, -cy); }
  // its shadow
  at(E, h, 0, 0, s, P); ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(P.x, P.y, S.w * 1.25 * k * s, S.w * .7 * k * s * S.squash, 0, 0, TAU); ctx.fill();
  // the far legs (the side away from the camera: the one whose feet sit higher on screen) first, then the claw on that side
  const farSide = h.x >= 0 ? -1 : 1, near = -farSide, back = h.y < 0; // facing up the screen, the claws go behind the shell
  for (let i = 0; i < CRAB.body.feet; i++) drawLeg(ctx, E, h, farSide, i, s, k, lift, walk, dead);
  const [fe, fr] = clawReach(e, farSide), [ne, nr] = clawReach(e, near);
  if (back) { drawClaw(ctx, E, h, farSide, s, k, lift, fe, fr, open, 0); drawClaw(ctx, E, h, near, s, k, lift, ne, nr, open, 0); }
  // its eye stalks behind the shell when it faces away
  const eyes = () => { for (const f of [-1, 1]) { at(E, h, S.h * .82 * k, f * .16 * k, s, P); P.y -= lift; const tx = P.x + f * s * .03, ty = P.y - S.stalk * k * s * (dead ? .3 : 1) + (reduce ? 0 : Math.sin(t * 3 + f) * s * .015);
    ctx.strokeStyle = A.stalk; ctx.lineWidth = Math.max(1.5, s * .05 * k); ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(P.x, P.y); ctx.lineTo(tx, ty); ctx.stroke();
    ctx.fillStyle = A.eye; ctx.beginPath(); ctx.arc(tx, ty, s * .065 * k, 0, TAU); ctx.fill(); ctx.fillStyle = A.eyeGlint; ctx.beginPath(); ctx.arc(tx - s * .02, ty - s * .022, s * .02 * k, 0, TAU); ctx.fill(); } };
  if (back) eyes();
  // the shell: a wide, low dome, lighter on top, its rim serrated; the belly peeks under its front
  at(E, h, 0, 0, s, P); const cx = P.x, cy = P.y - lift, W = S.w * k * s, Hh = S.h * k * s * 1.1;
  ctx.fillStyle = A.belly; ctx.beginPath(); ctx.ellipse(cx, cy + s * .1 * k, W * .9, Hh * .62, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = A.shellDark; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1.5, s * .035);
  ctx.beginPath(); for (let i = 0; i <= S.spots * 2; i++) { const a = i / (S.spots * 2) * TAU, r = i % 2 ? 1 : 1.06, ux = Math.cos(a) * W * r, uy = Math.sin(a) * Hh * .8 * r, X = cx + ux, Y = cy + uy; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); } ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.shell; ctx.beginPath(); ctx.ellipse(cx, cy - s * .04 * k, W * .92, Hh * .7, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = A.shellLight; ctx.beginPath(); ctx.ellipse(cx - W * .15, cy - Hh * .3, W * .5, Hh * .28, -.2, 0, TAU); ctx.fill();
  drawGarden(ctx, cx, cy - s * .06 * k, W * .5, Hh * .45, s, k);
  if (!back) { eyes(); }
  // the near legs and the claws in front
  for (let i = 0; i < CRAB.body.feet; i++) drawLeg(ctx, E, h, near, i, s, k, lift, walk, dead);
  if (!back) { drawClaw(ctx, E, h, farSide, s, k, lift, fe, fr, open, 0); drawClaw(ctx, E, h, near, s, k, lift, ne, nr, open, 0); }
  // the mouth's water when it spouts
  if (e.crabPose === "spoutWind" && !reduce) { at(E, h, S.h * .9 * k, 0, s, P); ctx.fillStyle = A.waterLight; for (let i = 0; i < 4; i++) { ctx.globalAlpha = .6; ctx.beginPath(); ctx.arc(P.x + Math.sin(t * 13 + i) * s * .06, P.y - lift + s * .05 - ((t * 2 + i * .25) % 1) * s * .15, s * .035, 0, TAU); ctx.fill(); } ctx.globalAlpha = dead ? .75 : 1; }
  if (e.hitFlash > 0 && !dead) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2); ctx.fillStyle = "#fff6ea"; ctx.beginPath(); ctx.ellipse(cx, cy, W, Hh * .8, 0, 0, TAU); ctx.fill(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; }
  ctx.restore();
  drawFish(ctx, e, s, now, ox, oy, reduce, lift);
  return true;
}
// Captain Mushroom where land-crab.ts keeps it (e.crabFx.fish): on the crab's back, or aloft; fleeing, it fades as it goes.
function drawFish(ctx, e, s, now, ox, oy, reduce, lift) {
  const f = e.crabFx?.fish; if (!f || f.mode === "gone") return;
  const t = reduce ? 0 : now / 1000, riding = f.mode === "ride", x = (f.x + ox + .5) * s, gy = (f.y + oy + .72) * s, size = s * .42 * Math.max(.8, Number(e.scale) || 1);
  const y = riding ? gy - lift - s * .38 : gy - f.z * s, flap = riding ? .1 : (Math.sin(t * 16) + 1) / 2, alpha = f.mode === "flee" ? Math.max(0, 1 - f.t / CRAB.fish.flee) : 1;
  if (!riding) { ctx.save(); ctx.globalAlpha = .22 * alpha; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, gy, size * .4, size * .12, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  drawCaptainMushroom(ctx, x, y + (riding && !reduce ? Math.sin(t * 2.5) * s * .015 : 0), f.ax >= 0 ? 1 : -1, flap, size, alpha);
}

// ---------------------------------------------------------------- its ground
// The grapple's marks and cables, the spore mushrooms and clouds, the eruptions, the jet and its spout, stab marks, bursts. `capture`:
// Close View's floor (only what lies on the ground: marks, clouds' footprints, stabs).
export function drawCrabGround(ctx, e, s, now = 0, { quiet = false, capture = false } = {}) {
  const F = e?.crabFx; if (!F || e.dead) return false; const t = quiet ? 0 : now / 1000;
  const gx = (x) => (x + .5) * s, gy = (y) => (y + .72) * s, pulse = .55 + .25 * Math.sin(now / 90);
  ctx.save(); ctx.lineCap = "round";
  const ring = (x, y, r, k, strong = false) => { ctx.fillStyle = strong ? D.fillStrong : D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.fill(); ctx.stroke(); if (k != null) { ctx.fillStyle = D.fillStrong; ctx.beginPath(); ctx.ellipse(x, y, r * Math.max(0, Math.min(1, k)), r * .6 * Math.max(0, Math.min(1, k)), 0, 0, TAU); ctx.fill(); } };
  // the grapple: where each pincer will land (marked from the wind-up), the cable from the crab to it (pink, dashed, until it is live)
  const ex = gx(e.x), ey = gy(e.y) - s * .2;
  for (const q of F.anchors) { if (!q.on) continue; const ax = gx(q.x), ay = gy(q.y);
    ring(ax, ay, s * .55, null, q.set);
    if (!q.live) { ctx.strokeStyle = D.edge; ctx.lineWidth = Math.max(2, s * CRAB.grapple.cable.r * 2 * .5); ctx.setLineDash([s * .18, s * .1]); ctx.beginPath(); ctx.moveTo(ex, ey + s * .2); ctx.lineTo(ax, ay); ctx.stroke(); ctx.setLineDash([]); }
    else { ctx.fillStyle = D.fill; const dx = ax - ex, dy = ay - ey - s * .2, m = Math.hypot(dx, dy) || 1, px = -dy / m * s * (CRAB.grapple.cable.r + .2), py = dx / m * s * (CRAB.grapple.cable.r + .2); ctx.beginPath(); ctx.moveTo(ex + px, ey + s * .2 + py); ctx.lineTo(ax + px, ay + py); ctx.lineTo(ax - px, ay - py); ctx.lineTo(ex - px, ey + s * .2 - py); ctx.closePath(); ctx.fill(); }
    if (capture) continue;
    const hx = gx(q.hx), hy = gy(q.hy) - s * .15;
    if (q.set || q.hx !== e.x || q.hy !== e.y) { ctx.strokeStyle = A.cable; ctx.lineWidth = Math.max(1.5, s * .05); ctx.beginPath(); ctx.moveTo(ex, ey); ctx.quadraticCurveTo((ex + hx) / 2, (ey + hy) / 2 + (q.live ? 0 : s * .2), hx, hy); ctx.stroke();
      if (q.live) { ctx.strokeStyle = A.spark; ctx.lineWidth = Math.max(1, s * .03); ctx.globalAlpha = .6 + .4 * pulse; ctx.beginPath(); const n = 9; for (let i = 0; i <= n; i++) { const u = i / n, j = i && i < n ? Math.sin(t * 50 + i * 2.3) * s * .1 : 0, X = ex + (hx - ex) * u, Y = ey + (hy - ey) * u + j; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); } ctx.stroke(); ctx.globalAlpha = 1; }
      // the pincer itself, bitten into the ground
      ctx.fillStyle = A.claw; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, s * .025); ctx.beginPath(); ctx.ellipse(hx, hy, s * .16, s * .11, 0, 0, TAU); ctx.fill(); ctx.stroke(); } }
  // the spout's column marked once its jet is under way, and the jet itself
  const sp = e.pack?.attack === "crabSpout" ? e.pack : null;
  if (sp && sp.phase === "active" && sp.data?.left > 0 && !capture) { const a = sp.data.aim, L = sp.data.len, w = CRAB.spout.width * s, x0 = ex, y0 = ey - s * .1, x1 = gx(e.x + a.x * L), y1 = gy(e.y + a.y * L) - s * .15;
    for (const [lw, c, al] of [[w * 1.2, A.waterDeep, .55], [w * .8, A.water, .85], [w * .3, A.waterLight, .9]]) { ctx.globalAlpha = al; ctx.strokeStyle = c; ctx.lineWidth = lw; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
    ctx.globalAlpha = 1; ring(gx(e.x + a.x * L), gy(e.y + a.y * L), CRAB.spout.column.r * s, 1 - sp.data.left / CRAB.spout.jet); }
  const C = F.column; if (C.on && !capture) { const k = C.t / (C.life || 1), x = gx(C.x), y = gy(C.y), hgt = s * 1.6 * Math.sin(Math.PI * Math.min(1, k * 1.4)), r = C.r * s * .7;
    ctx.globalAlpha = .85 * (1 - k * .6); ctx.fillStyle = A.water; ctx.beginPath(); ctx.moveTo(x - r * .6, y); ctx.lineTo(x - r * .35, y - hgt); ctx.lineTo(x + r * .35, y - hgt); ctx.lineTo(x + r * .6, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = A.waterLight; ctx.beginPath(); ctx.ellipse(x, y - hgt, r * .6, r * .3, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  // spore mushrooms: a pink mark while one falls, then the mushroom, shaking before it puffs
  for (const q of F.mushrooms) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y);
    if (q.warn > 0) { ring(x, y, CRAB.spores.r * s * 1.6, 1 - q.warn / (q.total || 1)); if (!capture) { const z = q.warn / (q.total || 1); drawSporeShroom(ctx, x, y - z * s * 2.4, s, 0, 1); } continue; }
    const shake = !q.puffed && !quiet ? Math.sin(t * 40) * s * .03 : 0; ring(x, y, CRAB.spores.r * s, null, !q.puffed);
    if (!capture) drawSporeShroom(ctx, x + shake, y, s, q.puffed ? 0 : 1, Math.max(0, Math.min(1, (q.life - q.t) * 2))); }
  for (const c of F.clouds) { if (!c.on) continue; const k = c.t / (c.life || 1), x = gx(c.x), y = gy(c.y), r = c.r * s * (.7 + .3 * Math.min(1, k * 4)), al = Math.max(0, Math.min(1, (1 - k) * 3));
    ctx.fillStyle = D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = 1.5; ctx.globalAlpha = al; ctx.beginPath(); ctx.ellipse(x, y, c.r * s, c.r * s * .6, 0, 0, TAU); ctx.fill(); ctx.stroke();
    if (!capture) for (let i = 0; i < 7; i++) { const a = i * .9 + t * .4, d = r * (.25 + .35 * ((i * 37) % 10) / 10); ctx.fillStyle = (i % 2 ? A.spore : A.sporeDeep) + (.35 * al).toFixed(3) + ")"; ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .6 - s * .25, r * .45, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1; }
  // eruptions: the marked ground swelling, a cap pushing up through it, then the burst of earth
  for (const b of F.blooms) { if (!b.on) continue; const x = gx(b.x), y = gy(b.y);
    if (b.grow > 0) { const k = 1 - b.grow / (b.total || 1); ring(x, y, CRAB.erupt.r * s, k, k > .75); if (!capture) { ctx.fillStyle = A.earth; ctx.beginPath(); ctx.ellipse(x, y, s * .45 * k, s * .2 * k, 0, Math.PI, TAU); ctx.fill(); ctx.fillStyle = A.guyCap; ctx.beginPath(); ctx.ellipse(x, y - s * .18 * k, s * .35 * k, s * .25 * k, 0, Math.PI, TAU); ctx.fill(); } }
    else if (!capture) { ctx.fillStyle = A.earthLight; ctx.globalAlpha = Math.max(0, b.settle / CRAB.erupt.settle) * .6; ctx.beginPath(); ctx.ellipse(x, y - s * .2, CRAB.erupt.r * s * .8, CRAB.erupt.r * s * .5, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; } }
  // the knife feet's stab marks
  for (const q of F.stabs) { if (!q.on) continue; const k = q.t / (q.life || 1), x = gx(q.x), y = gy(q.y); ctx.globalAlpha = Math.max(0, 1 - k); ctx.strokeStyle = A.knifeEdge; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.moveTo(x - s * .07, y - s * .03); ctx.lineTo(x + s * .07, y + s * .03); ctx.moveTo(x + s * .05, y - s * .04); ctx.lineTo(x - s * .05, y + s * .04); ctx.stroke(); }
  ctx.globalAlpha = 1;
  // where the feet stand while it moves: small pink dots (the feet hurt; see what they cover)
  if (F.moving > CRAB.feet.minStep && !capture) { ctx.fillStyle = D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = 1; for (let side = -1; side <= 1; side += 2) for (let i = 0; i < CRAB.body.feet; i++) { crabFootAt(e, side, i, FT); ctx.beginPath(); ctx.ellipse(gx(FT.x), gy(FT.y), CRAB.feet.r * s, CRAB.feet.r * s * .6, 0, 0, TAU); ctx.fill(); ctx.stroke(); } }
  if (!capture) for (const q of F.bursts) { if (!q.on) continue; const k = q.t / (q.total || 1), x = gx(q.x), y = gy(q.y), r = q.r * s * (.4 + .8 * k); ctx.globalAlpha = Math.max(0, 1 - k);
    if (q.kind === 1) { ctx.fillStyle = A.waterLight; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * .55 - s * .35 * Math.sin(Math.PI * k), s * .06, 0, TAU); ctx.fill(); } continue; }
    if (q.kind === 2) { ctx.strokeStyle = A.sparkHot; ctx.lineWidth = Math.max(1, s * .03); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + k; ctx.beginPath(); ctx.moveTo(x, y - s * .2); ctx.lineTo(x + Math.cos(a) * r, y - s * .2 + Math.sin(a) * r * .6); ctx.stroke(); } continue; }
    if (q.kind === 3) { ctx.fillStyle = A.spore + ".7)"; for (let i = 0; i < 9; i++) { const a = i * 2.4, d = r * (.3 + .7 * k); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .55 - s * .3, s * .09, 0, TAU); ctx.fill(); } continue; }
    if (q.kind === 4) { ctx.fillStyle = A.earth; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, d = r * (.5 + .5 * k); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .55 - s * .5 * Math.sin(Math.PI * k), s * .07, 0, TAU); ctx.fill(); } continue; }
    ctx.strokeStyle = A.knife; ctx.lineWidth = Math.max(2, s * .07 * (1 - k)); ctx.beginPath(); ctx.ellipse(x, y - s * .2, r, r * .55, 0, 0, TAU); ctx.stroke(); }
  ctx.restore(); return true;
}
// A spore mushroom: a fat ochre cap speckled with spores on a short stem; `shake` 1 while it is about to puff.
function drawSporeShroom(ctx, x, y, s, shake, alpha) {
  ctx.save(); ctx.globalAlpha *= alpha; const r = s * .28;
  ctx.fillStyle = A.shroomStem; ctx.fillRect(x - r * .25, y - r * .9, r * .5, r * .9);
  ctx.fillStyle = shake ? "#d9a63a" : "#b48a3a"; ctx.strokeStyle = "#5a3e14"; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.ellipse(x, y - r * .9, r, r * .7, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.spore + ".95)"; for (const [u, v] of [[-.45, -.3], [0, -.55], [.45, -.3], [-.15, -.2], [.2, -.15]]) { ctx.beginPath(); ctx.arc(x + u * r, y - r * .9 + v * r, r * .1, 0, TAU); ctx.fill(); }
  ctx.restore();
}
