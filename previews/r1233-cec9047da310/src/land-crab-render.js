// The Land Crab and Captain Mushroom in Standard View (Tim, 2026-12-10): a big orange crab seen from above and a little in front, its
// shell wide and low, eyes up on stalks, two great claws before it, four jointed knife legs a side, and on its back a garden of moss,
// lichen and small mushrooms (his nest); in it rides Captain Mushroom, a blue flying fish with a red mushroom cap. Its Mushroom Guys: small
// violet-capped mushrooms on stubby legs. Its ground: grapple marks and cables (DANGER pink while marked, crackling once live), falling
// spore mushrooms and their clouds, swelling eruptions, the water jet and its spout, its feet's stab marks, bursts.
// Reads only the pose contract (land-crab.ts: e.crabPose, e.crabSide, e.crabClaw, e.crabOpen, e.crabSlam, e.crabWalk, e.crabHeading,
// e.crabFx); pure drawing, nothing allocated per frame beyond canvas calls (its scratch points are module-level). The feet are drawn
// where the hit test puts them (crabFootAt), so what is seen is what hurts.
import { CRAB, CRAB_KIND, crabFootAt, crabHeading, crabStepPhase, railAt } from "./land-crab.js?v=r1233-cec9047da310";

const TAU = Math.PI * 2;
// The colours (Tim: orange; moss, small mushrooms and lichens on its back; the fish's colours are ours: blue against the orange shell).
export const CRAB_ART = Object.freeze({
  shell: "#e0752c", shellMid: "#ea8740", shellTop: "#f29a52", shellLight: "#f8bd7c", shellDark: "#a8461c", legFar: "#b8571f", knifeFar: "#cfc6b4", outline: "#3a1a0c", belly: "#f3d3a4", leg: "#d8692a", legDark: "#8e3a16", knife: "#f2ece0", knifeEdge: "#2a1a12",
  claw: "#e8823a", clawTip: "#3a1f14", eye: "#141012", eyeGlint: "#fff6dc", stalk: "#c85e22",
  moss: "#5f8f34", mossLight: "#8cb94e", mossDark: "#3c5f22", lichen: "#c9d48a", lichenGrey: "#a9b8a4", shroomCap: "#c98a4a", shroomStem: "#f0e2c4",
  fish: "#4d8fd0", fishLight: "#a9d4f4", fishDark: "#22507e", fin: "#7fc0ee", wing: "rgba(168,214,246,.88)", wingFar: "rgba(60,110,170,.7)", wingRib: "#3d78b0", badge: "#e8c25a", cap: "#c22a3a", capSpot: "#fff2e0", capRim: "#7c1424",
  guyCap: "#7a3fb0", guyCapLight: "#a46ad8", guySpot: "#f2e9d8", guyStem: "#efe3c8", guyFoot: "#b59d7a",
  water: "#6cc3f0", waterLight: "#dff5ff", waterDeep: "#2a78b8", spore: "rgba(214,200,120,", sporeDeep: "rgba(150,170,80,", cable: "#2c2c30", spark: "#cfe8ff", sparkHot: "#fff7a8", glow: "rgba(140,220,255,", bolt: "#f4fbff",
  earth: "#7a5a3a", earthLight: "#a88560",
});
const A = CRAB_ART;
export const CRAB_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)" });
const D = CRAB_DANGER;
// The drawn shape (presentation only), in tiles × its scale. The shell: `len` half its length (front to back), `wid` half its width,
// its dome `dome` above its rim, the rim `lift` off the ground and `rimDrop` thick (its lower edge); its outline is CRAB_OUTLINE below. A leg:
// its hip `hip` of the way out under the rim, its knee `knee` above its hip `kneeAt` of the way to its foot (Tim's review 5: a little
// above the hip, never sticking up over the back: planted), its ankle `ankleUp` up
// `ankleAt` of the way; a swinging foot lifts `swing`; the body bobs `bob` as it walks. A claw: its shoulder, elbow and wrist [along,
// across] (+ its reach and raise), its palm [length, half-width], its fingers `finger` long. Eye stalks `stalk` tall at `stalkAt`.
// The claws and the body ease toward each pose at `smooth` a second (`snap` for a strike, a slam or a toss: still a swing, never a jump).
export const CRAB_SHAPE = Object.freeze({ len: .5, wid: .8, dome: .24, lift: .36, rimDrop: .06,
  hip: .78, knee: .07, kneeAt: .42, ankleAt: .82, ankleUp: .11, swing: .15, bob: .025,
  shoulder: Object.freeze([.5, .3]), elbow: Object.freeze([1.2, .6]), wrist: Object.freeze([1.25, .46]), palm: Object.freeze([.38, .17]), finger: .3, stalk: .3, stalkAt: Object.freeze([.62, .14]),
  smooth: 11, snap: 26, fish: .5, spots: 11 });
// Its barbs in this view (Tim's review 4): spines `merus` of the way along each thigh, one `shin` along the shin, `len` long (tiles × its
// scale), a knee spur `spur` long; tubercles `palm` along each chela's top, `tubercle` long; a spine on each wrist `wrist` long.
export const CRAB_BARBS = Object.freeze({ merus: Object.freeze([.38, .62, .84]), shin: .3, len: .085, spur: .085, palm: Object.freeze([.22, .46, .68]), tubercle: .05, wrist: .06 });
const P = { x: 0, y: 0 }, Q = { x: 0, y: 0 }, R = { x: 0, y: 0 }, FT = { x: 0, y: 0 }, HP = { x: 0, y: 0 }, KN = { x: 0, y: 0 }, AN = { x: 0, y: 0 };
const TGT = new Float64Array(5);
// The carapace's outline, shared by both views (Tim's review 3, 2026-12-10: a crab's shell from above, not a bun): a shallow, gentle
// curve along the front (the eye side), a deeper, rounder curve behind, and sharp spines at the sides where the two meet (a blue crab's).
// Unit: [along / len, across / wid]. The front: `base` + `front` × (1 - v²) out to the spine's foot at v = 1; the spine's tip at `spine`
// [along, across]; its back foot at [`heel`, `waist`]; the back: a quarter ellipse `back` deep from there to the rear.
export const CRAB_OUTLINE = Object.freeze({ base: .16, front: .58, spine: Object.freeze([.17, 1.3]), heel: -.05, waist: .95, back: 1 });
export function crabRimFront(t, out) { const O = CRAB_OUTLINE, v = Math.max(0, Math.min(1, t)); out.x = O.base + O.front * (1 - v * v); out.y = v; return out; }
// A point on the back curve: `t` 0 at the spine's heel .. 1 at the rear middle (+ side).
export function crabRimBack(t, out) { const O = CRAB_OUTLINE, a = Math.max(0, Math.min(1, t)) * Math.PI / 2; out.x = O.heel - O.back * Math.sin(a); out.y = O.waist * Math.cos(a); return out; }
// The whole outline, counter-clockwise from the front middle: `nf` steps along each front curve, `nb` along each back one (2 × (nf + nb + 2)
// points). Into a Float64Array of [along, across] pairs.
export function crabOutline(nf, nb) { const O = CRAB_OUTLINE, half = [], q = { x: 0, y: 0 };
  for (let j = 0; j <= nf; j++) { crabRimFront(j / nf, q); half.push([q.x, q.y]); }
  half.push([O.spine[0], O.spine[1]]); for (let j = 0; j <= nb; j++) { crabRimBack(j / nb, q); half.push([q.x, q.y]); }
  const all = half.concat(half.slice(1, -1).reverse().map(([u, v]) => [u, -v])), o = new Float64Array(all.length * 2); all.forEach(([u, v], i) => { o[i * 2] = u; o[i * 2 + 1] = v; }); return o; }
// Where each walking leg roots (Tim's review 3: the legs stay on the body in every facing): on the back curve behind the spine, `legAt`
// of the way round (front leg first), tucked `tuck` of the way out under the rim.
export const CRAB_LEG_ROOTS = Object.freeze({ legAt: Object.freeze([.07, .3, .54, .8]), tuck: .88 });
const RIM = crabOutline(8, 9), RIM_N = RIM.length / 2;
// The dome's layers, rim up: [scale, colour]; each a little lighter, its centre drawn toward the light (up and to the left on screen).
const DOME = Object.freeze([[.9, "shellMid"], [.7, "shellTop"], [.42, "shellLight"]]);
// Per crab, what the art eases (never game state): [0] the last frame's time, [1] drawn before, [2..6] the left claw (reach, raise, open,
// aside, hidden), [7..11] the right, [12] rearing, [13] its death (0 .. 1), [14] walking (0 .. 1), [15] the last walk, [16] the pitch.
const EASE = new WeakMap();
function easeOf(e) { let q = EASE.get(e); if (!q) { q = new Float64Array(24); EASE.set(e, q); } return q; }

// A point of its body: `along` its heading and `across` it (tiles from its middle), `up` tiles above the ground, into `out` as pixels.
function proj(bx, by, h, along, across, up, s, out) { out.x = (bx + .5 + h.x * along - h.y * across) * s; out.y = (by + .72 + h.y * along + h.x * across - up) * s; return out; }
function blade(ctx, x0, y0, x1, y1, w0, w1, fill) { const dx = x1 - x0, dy = y1 - y0, m = Math.hypot(dx, dy) || 1, px = -dy / m, py = dx / m; ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(x0 + px * w0, y0 + py * w0); ctx.lineTo(x1 + px * w1, y1 + py * w1); ctx.lineTo(x1 - px * w1, y1 - py * w1); ctx.lineTo(x0 - px * w0, y0 - py * w0); ctx.closePath(); ctx.fill(); }
// A limb's segment: dark outline, its colour, a light stripe along its top.
function segment(ctx, x0, y0, x1, y1, w0, w1, fill, edge, light, line) { blade(ctx, x0, y0, x1, y1, w0 + line, w1 + line, edge); blade(ctx, x0, y0, x1, y1, w0, w1, fill);
  if (light) { ctx.strokeStyle = light; ctx.globalAlpha *= .55; ctx.lineWidth = Math.max(1, Math.min(w0, w1) * .5); ctx.beginPath(); ctx.moveTo(x0, y0 - w0 * .45); ctx.lineTo(x1, y1 - w1 * .45); ctx.stroke(); ctx.globalAlpha /= .55; } }
function knob(ctx, x, y, r, fill, edge, line) { ctx.fillStyle = edge; ctx.beginPath(); ctx.arc(x, y, r + line, 0, TAU); ctx.fill(); ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }

// What each claw does in a pose, into TGT: [reach (tiles past rest), raise (0 low .. 1 high; below 0 into the ground), open, aside, hidden].
function put(out, a, b, c, d, z = 0) { out[0] = a; out[1] = b; out[2] = c; out[3] = d; out[4] = z; return out; }
function clawTarget(e, side, out) {
  const p = e.crabPose, mine = side === (e.crabSide || 1), o = Math.max(0, Math.min(1, Number(e.crabOpen) || 0));
  if (e.dead) return put(out, -.1, -.3, .6, .15);
  if (p === "pincerWind") return mine ? put(out, -.18, .85, .9, .06) : put(out, 0, .25, .15, 0);
  if (p === "pincer") return mine ? put(out, CRAB.pincer.reach + .15, .02, .04, -.06) : put(out, -.05, .35, .2, 0);
  if (p === "grabWind") return mine ? put(out, -.22, .95, 1, .12) : put(out, 0, .25, .15, 0);
  if (p === "grabReach") return mine ? put(out, CRAB.grabOne.reach * .8, .3, 1, -.15) : put(out, 0, .25, .15, 0);
  if (p === "grabHold") return mine ? put(out, .75, 1, o, -.1) : put(out, 0, .3, .2, 0);
  if (p === "grabToss") return mine ? put(out, .95, 1.4, 1, -.1) : put(out, 0, .3, .2, 0);
  if (p === "grab2Wind") return put(out, .1, .9, 1, .28);
  if (p === "grab2Hold") return put(out, .45, 1, o, -.06);
  if (p === "grab2Slam") return put(out, .5, 1 - 1.4 * Math.max(0, Math.min(1, Number(e.crabSlam) || 0)), .2, -.06);
  if (p === "grappleWind") return put(out, .2, .8, .9, .15);
  if (p === "grapple" || p === "pull") { // a pincer out on its cable: that claw's arm is a stump, the cable's socket
    let shot = false; const h = crabHeading(e); for (const a of e.crabFx?.anchors || []) if (a.on && (a.hx !== e.x || a.hy !== e.y) && ((h.x * (a.y - e.y) - h.y * (a.x - e.x)) >= 0 ? 1 : -1) === side) shot = true;
    return shot ? put(out, -.3, .3, 0, 0, 1) : p === "pull" ? put(out, .35, .5, .5, 0) : put(out, .2, .8, .9, .15); }
  if (p === "spoutWind" || p === "spout") return put(out, -.14, .5, .35, .3);
  if (p === "scuttleWind" || p === "scuttle") return put(out, -.16, .55, .2, -.05);
  if (p === "railWind") return put(out, -.22, 1, 1, .22);
  if (p === "railShoot" || p === "rail") { const used = e.crabFx?.rail?.two || mine; return used ? put(out, -.3, .3, 0, 0, 1) : put(out, 0, .3, .15, 0); }
  const used = !!e.crabSlamBoth || mine;
  if (p === "slamWind") return used ? put(out, .15, 1.3, .35, .05) : put(out, 0, .25, .15, 0);
  if (p === "slam") return used ? put(out, .55, -.35, .1, .05) : put(out, 0, .3, .15, 0);
  return put(out, 0, .2 + Math.max(0, Number(e.crabClaw) || 0) * .3, .12, 0);
}
// Ease the art toward the pose (or snap: reduced motion, or the first frame).
function settle(e, now, reduce, dead) {
  const q = easeOf(e), first = !q[1], dt = q[1] ? Math.max(0, Math.min(.1, (now - q[0]) / 1000)) : 0, snapAll = reduce || first || !(dt > 0); q[0] = now; q[1] = 1;
  const p = e.crabPose, fast = p === "pincer" || p === "grab2Slam" || p === "slam" || p === "grabToss" || p === "grabReach", k = snapAll ? 1 : Math.min(1, dt * (fast ? CRAB_SHAPE.snap : CRAB_SHAPE.smooth));
  for (let side = -1; side <= 1; side += 2) { const o = side < 0 ? 2 : 7; clawTarget(e, side, TGT); for (let i = 0; i < 4; i++) q[o + i] += (TGT[i] - q[o + i]) * k; q[o + 4] = TGT[4]; }
  const rear = p === "spoutWind" ? .6 : p === "spout" ? 1 : 0; q[12] += (rear - q[12]) * k;
  const walk = Number(e.crabWalk) || 0, moved = Math.abs(walk - q[15]) > 1e-5; q[15] = walk; q[14] += ((moved ? 1 : 0) - q[14]) * (snapAll ? 1 : Math.min(1, dt * 8));
  q[13] = dead ? (reduce || first ? 1 : Math.min(1, q[13] + dt * 1.4)) : 0; // first seen dead (a reload): already down
  return q;
}
// The rim's height off the ground and the shell's dome at (u, v) (fractions of its half-length and half-width): the garden and the
// eyes sit on it.
const domeAt = (lift, k, tilt, u, v) => lift + CRAB_SHAPE.dome * k * Math.max(0, 1 - u * u - v * v) + tilt * u * CRAB_SHAPE.len * k;
// The shell's outline at `sc` of its size, `up` tiles off the ground (+ the pitch `tilt` along it), as a path.
function rimPath(ctx, bx, by, h, k, sc, up, tilt, s, dx = 0, dy = 0, fresh = true) {
  const L = CRAB_SHAPE.len * k * sc, W = CRAB_SHAPE.wid * k * sc; if (fresh) ctx.beginPath();
  for (let i = 0; i < RIM_N; i++) { const u = RIM[i * 2], v = RIM[i * 2 + 1]; proj(bx, by, h, u * L, v * W, up + tilt * u * L, s, P); if (i) ctx.lineTo(P.x + dx, P.y + dy); else ctx.moveTo(P.x + dx, P.y + dy); }
  ctx.closePath();
}

// One leg: from its hip under the rim, up to a knee above it, down to the ankle and the knife point where the foot stands (crabFootAt:
// what is seen is what hurts). Alternating gait: a foot swinging forward lifts (crabStepPhase).
// A leg's root in the shell's own frame ([along / len, across / wid], + side): on the outline's back curve, tucked under the rim.
export function crabLegRoot(i, out) { const R0 = CRAB_LEG_ROOTS; crabRimBack(R0.legAt[CRAB.body.feet - 1 - i] ?? .5, out); out.x *= R0.tuck; out.y *= R0.tuck; return out; }
const LR = { x: 0, y: 0 };
// A walking leg's joints in the world (tiles; `u` up off the ground): its hip under the rim, its knee a little above the hip, its ankle,
// and its foot where the game stands it (crabFootAt), lifted on its beat of the gait while walking; dying, folded in under it. Into `out`
// (hx, hy, hu, kx, ky, ku, ax, ay, au, fx, fy, fu). Pure: the drawing and the tests read the same joints.
export function crabLegJoints(e, h, side, i, k, lift, walking, death, tilt, out) {
  const S = CRAB_SHAPE; crabLegRoot(i, LR); const along = LR.x * S.len * k, across = side * LR.y * S.wid * k, bx = Number(e.x) || 0, by = Number(e.y) || 0;
  const hx = bx + h.x * along - h.y * across, hy = by + h.y * along + h.x * across, hipUp = lift - S.rimDrop * k + tilt * along;
  crabFootAt(e, side, i, FT); let fx = FT.x, fy = FT.y; const sw = Math.max(0, Math.sin(crabStepPhase(e, side, i))) * S.swing * k * walking;
  if (death > 0) { fx += (hx - fx) * .55 * death; fy += (hy - fy) * .55 * death; }
  out.hx = hx; out.hy = hy; out.hu = hipUp; out.fx = fx; out.fy = fy; out.fu = sw + .22 * k * death;
  out.kx = hx + (fx - hx) * S.kneeAt; out.ky = hy + (fy - hy) * S.kneeAt; out.ku = hipUp + S.knee * k * (1 - .35 * death) + sw * .6;
  out.ax = hx + (fx - hx) * S.ankleAt; out.ay = hy + (fy - hy) * S.ankleAt; out.au = Math.min(out.ku, S.ankleUp * k + sw * .85 + .12 * k * death); return out;
}
const LJ = { hx: 0, hy: 0, hu: 0, kx: 0, ky: 0, ku: 0, ax: 0, ay: 0, au: 0, fx: 0, fy: 0, fu: 0 };
function drawLeg(ctx, e, bx, by, ox, oy, h, side, i, s, k, lift, walking, death, far, tilt = 0) {
  const S = CRAB_SHAPE, J0 = crabLegJoints(e, h, side, i, k, lift, walking, death, tilt, LJ);
  const px = (x) => (x + ox + .5) * s, py = (y, up) => (y + oy + .72 - up) * s;
  HP.x = px(J0.hx); HP.y = py(J0.hy, J0.hu); KN.x = px(J0.kx); KN.y = py(J0.ky, J0.ku); AN.x = px(J0.ax); AN.y = py(J0.ay, J0.au);
  const fx = J0.fx, fy = J0.fy, footUp = J0.fu;
  const tx = px(fx), ty = py(fy, footUp), line = Math.max(1, s * .018), fill = far ? A.legFar : A.leg, light = far ? null : A.shellLight;
  knob(ctx, HP.x, HP.y, s * .06 * k, A.legDark, A.outline, line);
  segment(ctx, HP.x, HP.y, KN.x, KN.y, s * .085 * k, s * .068 * k, fill, A.outline, light, line);
  segment(ctx, KN.x, KN.y, AN.x, AN.y, s * .062 * k, s * .048 * k, fill, A.outline, light, line);
  knob(ctx, KN.x, KN.y, s * .06 * k, far ? A.legDark : A.leg, A.outline, line); knob(ctx, AN.x, AN.y, s * .044 * k, A.legDark, A.outline, line);
  segment(ctx, AN.x, AN.y, tx, ty, s * .044 * k, s * .004, far ? A.knifeFar : A.knife, A.knifeEdge, null, line * .8);
  // its barbs (Tim's review 4: points and barbs, not a friendly crab): spines along the thigh's front edge, a spur at the knee, one on the shin
  const B0 = CRAB_BARBS, bf = far ? A.legFar : A.legDark;
  for (const u of B0.merus) barb(ctx, HP.x, HP.y, KN.x, KN.y, u, s * .076 * k, s * B0.len * k, h, bf, line * .8);
  barb(ctx, KN.x, KN.y, AN.x, AN.y, B0.shin, s * .056 * k, s * B0.len * .8 * k, h, bf, line * .8);
  const ux = KN.x - HP.x, uy = KN.y - HP.y, um = Math.hypot(ux, uy) || 1; spike(ctx, KN.x, KN.y, ux / um * .8, uy / um * .8 - .45, s * .028 * k, s * B0.spur * k, bf, line * .8); // the knee spur, raked out along the thigh (not up)
}
// A barb on a leg segment (x0, y0) → (x1, y1) at `u` along it: a thorn from its front edge (the side toward the crab's heading `h` on
// screen), raked toward the tip. `w` the segment's width there, `len` the thorn's.
function barb(ctx, x0, y0, x1, y1, u, w, len, h, fill, line) {
  const dx = x1 - x0, dy = y1 - y0, m = Math.hypot(dx, dy) || 1, tx = dx / m, ty = dy / m; let nx = -ty, ny = tx; if (nx * h.x + ny * h.y < 0) { nx = -nx; ny = -ny; }
  const cx = x0 + dx * u + nx * w * .42, cy = y0 + dy * u + ny * w * .42; spike(ctx, cx, cy, nx + tx * .7, ny + ty * .7, w * .38, len, fill, line);
}
// A thorn at (x, y) pointing along (dx, dy) (any length), `w` wide at its foot, `len` long.
function spike(ctx, x, y, dx, dy, w, len, fill, line) {
  const m = Math.hypot(dx, dy) || 1, ux = dx / m, uy = dy / m; ctx.fillStyle = fill; ctx.strokeStyle = A.outline; ctx.lineWidth = line; ctx.lineJoin = "miter";
  ctx.beginPath(); ctx.moveTo(x - uy * w, y + ux * w); ctx.lineTo(x + ux * len, y + uy * len); ctx.lineTo(x + uy * w, y - ux * w); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.lineJoin = "round";
}
// A claw's pincer (the chela) at (x, y) pointing along `ang` on screen: a chunky palm `L` long, `W` either side, a fixed finger below
// and the movable finger hinged above it, opened `open` (0 .. 1), both `F` long, toothed inside, dark at the tips.
export function drawChela(ctx, x, y, ang, L, W, F, open, line = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(ang); if (Math.cos(ang) < 0) ctx.scale(1, -1); // its movable finger always up the screen
  ctx.lineWidth = line; ctx.strokeStyle = A.outline; ctx.lineJoin = "round";
  // the fixed finger
  ctx.fillStyle = A.claw; ctx.beginPath(); ctx.moveTo(L * .82, W * .02); ctx.quadraticCurveTo(L + F * .7, W * .05, L + F, W * .32 - F * .12); ctx.quadraticCurveTo(L + F * .55, W * .62, L * .78, W * .7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.clawTip; ctx.beginPath(); ctx.moveTo(L + F * .62, W * .1); ctx.quadraticCurveTo(L + F * .86, W * .12, L + F, W * .32 - F * .12); ctx.quadraticCurveTo(L + F * .8, W * .42, L + F * .6, W * .44); ctx.closePath(); ctx.fill();
  // the movable finger, hinged at the palm's top
  ctx.save(); ctx.translate(L * .78, -W * .55); ctx.rotate(-open * .85);
  ctx.fillStyle = A.claw; ctx.beginPath(); ctx.moveTo(0, -W * .28); ctx.quadraticCurveTo(F * .7, -W * .42, F * 1.05, W * .4); ctx.quadraticCurveTo(F * .5, W * .2, 0, W * .32); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.clawTip; ctx.beginPath(); ctx.moveTo(F * .7, -W * .22); ctx.quadraticCurveTo(F * .95, -W * .12, F * 1.05, W * .4); ctx.quadraticCurveTo(F * .85, W * .3, F * .68, W * .24); ctx.closePath(); ctx.fill();
  ctx.fillStyle = A.knife; for (let i = 1; i <= 3; i++) { const u = i / 4.2; ctx.beginPath(); ctx.moveTo(F * u, W * (.26 + u * .05)); ctx.lineTo(F * (u + .06), W * (.42 + u * .05)); ctx.lineTo(F * (u + .12), W * (.24 + u * .05)); ctx.fill(); }
  ctx.restore();
  // the palm: a heavy rounded wedge, lit along its top, knobbly
  ctx.fillStyle = A.claw; ctx.beginPath(); ctx.moveTo(0, -W * .6); ctx.bezierCurveTo(L * .35, -W * 1.15, L * .85, -W * 1.05, L * .98, -W * .35); ctx.lineTo(L * .95, W * .55); ctx.bezierCurveTo(L * .7, W * 1.05, L * .25, W * 1, 0, W * .6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.shellTop; ctx.beginPath(); ctx.ellipse(L * .45, -W * .45, L * .36, W * .26, -.08, 0, TAU); ctx.fill();
  ctx.fillStyle = A.shellLight; ctx.beginPath(); ctx.ellipse(L * .38, -W * .55, L * .16, W * .1, -.1, 0, TAU); ctx.fill();
  ctx.fillStyle = A.shellDark; for (const [u, v] of [[.25, .25], [.5, .4], [.72, .2]]) { ctx.beginPath(); ctx.arc(L * u, W * v, Math.max(.8, W * .09), 0, TAU); ctx.fill(); }
  // tubercles along its top edge, raked forward (Tim's review 4)
  for (const u of CRAB_BARBS.palm) { const top = -W * (.6 + .46 * Math.sin(Math.PI * Math.min(1, u * 1.05))); spike(ctx, L * u, top + W * .08, .55, -1, W * .16, W * CRAB_BARBS.tubercle / .17 * .9, A.shellDark, line * .8); }
  ctx.restore();
}
// One claw: its arm (merus), wrist (carpus) and the chela, from its shoulder under the front of the shell, eased to the pose. Hidden
// (shot out on a rail), only the arm's stump and the cable's socket. Drawn in two parts (Tim, 2026-12-10: the arms should come out
// from under the body): `root` the upper arm, always drawn before the shell so its root is under the rim in every facing; then the
// rest (elbow, wrist, chela) where the claw falls nearer or farther than the shell.
function drawClaw(ctx, bx, by, h, side, s, k, lift, tilt, q, o, root = false) {
  const S = CRAB_SHAPE, ext = q[o], raise = q[o + 1], open = q[o + 2], aside = q[o + 3], hidden = q[o + 4] > .5, L = S.len * k, line = Math.max(1, s * .02);
  const sh = S.shoulder, el = S.elbow, wr = S.wrist;
  proj(bx, by, h, sh[0] * L, side * sh[1] * k, lift - S.rimDrop * k + tilt * sh[0] * L, s, P);
  proj(bx, by, h, el[0] * L + .1 * k + ext * .25, side * (el[1] + aside) * k, lift + (.1 + raise * .3) * k, s, Q);
  if (root) { segment(ctx, P.x, P.y, Q.x, Q.y, s * .1 * k, s * .088 * k, A.shellDark, A.outline, A.shell, line); return; }
  if (hidden) { knob(ctx, Q.x, Q.y, s * .06 * k, A.cable, A.outline, line); return; }
  const wu = Math.max(.06 * k, lift + (.02 + raise * .48) * k);
  proj(bx, by, h, wr[0] * L + .32 * k + ext * .78, side * (wr[1] + aside * .8) * k, wu, s, R);
  segment(ctx, Q.x, Q.y, R.x, R.y, s * .085 * k, s * .1 * k, A.shell, A.outline, A.shellLight, line);
  knob(ctx, Q.x, Q.y, s * .072 * k, A.shellDark, A.outline, line);
  spike(ctx, Q.x, Q.y - s * .05 * k, R.x - Q.x, R.y - Q.y - s * .25 * k, s * .025 * k, s * (CRAB_BARBS.wrist + .05) * k, A.shellDark, line * .8); // the wrist's spine
  // the chela points on along its reach, turned a little in, its tip lifting as it is raised
  const along = wr[0] * L + .32 * k + ext * .78 + (S.palm[0] + S.finger) * k, toe = side * (wr[1] + aside * .8 - .12) * k;
  proj(bx, by, h, along, toe, wu + raise * .14 * k, s, P);
  const dx = P.x - R.x, dy = P.y - R.y, d = Math.hypot(dx, dy), full = (S.palm[0] + S.finger) * k * s, f = Math.max(.72, Math.min(1, d / full));
  drawChela(ctx, R.x, R.y, Math.atan2(dy, dx), S.palm[0] * k * s * f, S.palm[1] * k * s * 1.25, S.finger * k * s * f, open, line);
}
// Captain Mushroom's nest (Tim's review 4, 2026-12-10: the moss as a nest for him): a ring of moss cushions round a hollow on the back of the
// dome, where he rides (land-crab.ts rideSpot: `at` tiles × its scale behind its middle), small mushrooms round the ring's outer edge, a fern
// or two in it, lichen rosettes scattered beyond; a few lichens and a moss tuft toward the front. Shared by both views. Each item:
// [angle round the nest (0 ahead, + to its right), out from the nest's middle (× `r`), size (× `r`), kind]: 0 a moss cushion, 1 lichen,
// 2 a mushroom, 3 a fern; `hollow` the hollow's radius (× `r`). Lumpy on purpose: cushions of different sizes, one low gap at the back.
export const CRAB_NEST = Object.freeze({ at: -.22, r: .165, hollow: .7, items: Object.freeze([
  [0, 1, .5, 0], [.68, 1.02, .62, 0], [1.3, .96, .48, 0], [1.95, 1.02, .58, 0], [2.6, .97, .42, 0], [3.4, .94, .34, 0], [-2.55, 1, .55, 0], [-1.9, .97, .46, 0], [-1.25, 1.02, .6, 0], [-.62, .97, .44, 0],
  [.35, 1.42, .34, 2], [1.6, 1.38, .3, 2], [2.25, 1.32, .28, 2], [-1.55, 1.4, .32, 2], [-.3, 1.46, .26, 2], [2.95, 1.2, .24, 2],
  [1, .9, .4, 3], [-2.2, .88, .36, 3],
  [1.75, 2, .4, 1], [-1.75, 2.05, .44, 1], [-.95, 2.15, .32, 1], [.95, 2.25, .3, 1], [-2.6, 1.2, .28, 1],
].map(Object.freeze)), front: Object.freeze([[.42, -.3, .3, 1], [.36, .34, .26, 1], [.08, .55, .34, 0], [.2, -.6, .24, 1]].map(Object.freeze)) });
// A nest item's place on the back: [along, across] in tiles × its scale (the shell's own frame), into `out`.
export function crabNestAt(item, out) { const N = CRAB_NEST, a = item[0], d = item[1] * N.r; out.x = N.at + Math.cos(a) * d; out.y = Math.sin(a) * d; return out; }
const NEST_N = CRAB_NEST.items.length + CRAB_NEST.front.length, NEST_ORDER = new Int8Array(NEST_N), NEST_D = new Float64Array(NEST_N), NQ = { x: 0, y: 0 };
const nestItem = (i) => i < CRAB_NEST.items.length ? CRAB_NEST.items[i] : CRAB_NEST.front[i - CRAB_NEST.items.length];
// The front items are [along, across] fractions of the shell already, size × `r`.
function nestPlace(i, out) { const it = nestItem(i); if (i < CRAB_NEST.items.length) return crabNestAt(it, out); out.x = it[0] * CRAB_SHAPE.len; out.y = it[1] * CRAB_SHAPE.wid; return out; }
function drawGarden(ctx, bx, by, h, k, lift, tilt, s) {
  const S = CRAB_SHAPE, N = CRAB_NEST, line = Math.max(.8, s * .01);
  // the hollow: a dark, soft-edged dip of old moss and earth where he sits
  proj(bx, by, h, N.at * k, 0, domeAt(lift, k, tilt, N.at / S.len, 0) - .01 * k, s, P); const hr = N.hollow * N.r * s * k;
  ctx.fillStyle = A.mossDark; ctx.beginPath(); ctx.ellipse(P.x, P.y, hr * 1.08, hr * .98, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = A.earth; ctx.globalAlpha *= .55; ctx.beginPath(); ctx.ellipse(P.x + hr * .08, P.y + hr * .1, hr * .78, hr * .66, 0, 0, TAU); ctx.fill(); ctx.globalAlpha /= .55;
  // back to front on screen (insertion sort into module scratch: nothing allocated)
  for (let i = 0; i < NEST_N; i++) { nestPlace(i, NQ); NEST_D[i] = h.y * NQ.x + h.x * NQ.y; let j = i; while (j > 0 && NEST_D[NEST_ORDER[j - 1]] > NEST_D[i]) { NEST_ORDER[j] = NEST_ORDER[j - 1]; j--; } NEST_ORDER[j] = i; }
  for (let n = 0; n < NEST_N; n++) { const i = NEST_ORDER[n], it = nestItem(i), kind = it[3]; nestPlace(i, NQ); const u = NQ.x / S.len, v = NQ.y / S.wid;
    proj(bx, by, h, NQ.x * k, NQ.y * k, domeAt(lift, k, tilt, u, v), s, P); const x = P.x, y = P.y, R0 = it[2] * N.r * s * k * 1.15, seed = it[0] * 3 + it[1];
    if (kind === 0) { ctx.fillStyle = A.mossDark; ctx.beginPath(); ctx.ellipse(x, y + R0 * .12, R0 * 1.15, R0 * .85, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = A.moss; for (let j = 0; j < 4; j++) { const a = j * 1.57 + seed; ctx.beginPath(); ctx.arc(x + Math.cos(a) * R0 * .42, y + Math.sin(a) * R0 * .28 - R0 * .2, R0 * .52, 0, TAU); ctx.fill(); }
      ctx.fillStyle = A.mossLight; for (let j = 0; j < 3; j++) { const a = j * 2.1 + seed * 1.7; ctx.beginPath(); ctx.arc(x + Math.cos(a) * R0 * .36 - R0 * .1, y + Math.sin(a) * R0 * .2 - R0 * .42, R0 * .18, 0, TAU); ctx.fill(); } continue; }
    if (kind === 1) { ctx.fillStyle = A.lichenGrey; ctx.beginPath(); ctx.ellipse(x, y, R0, R0 * .72, 0, 0, TAU); ctx.fill(); ctx.fillStyle = A.lichen; for (let j = 0; j < 5; j++) { const a = j / 5 * TAU + seed; ctx.beginPath(); ctx.arc(x + Math.cos(a) * R0 * .52, y + Math.sin(a) * R0 * .36, R0 * .36, 0, TAU); ctx.fill(); } ctx.fillStyle = A.lichenGrey; ctx.beginPath(); ctx.arc(x, y, R0 * .24, 0, TAU); ctx.fill(); continue; }
    if (kind === 3) { ctx.strokeStyle = A.mossLight; ctx.lineWidth = Math.max(1, s * .012); for (let j = -1; j <= 1; j++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + j * R0 * .6, y - R0 * 1.4, x + j * R0 * 1.3, y - R0 * 1.6); ctx.stroke(); } continue; }
    ctx.fillStyle = A.shroomStem; ctx.strokeStyle = A.outline; ctx.lineWidth = line; ctx.beginPath(); ctx.moveTo(x - R0 * .22, y); ctx.lineTo(x - R0 * .16, y - R0 * 1.15); ctx.lineTo(x + R0 * .16, y - R0 * 1.15); ctx.lineTo(x + R0 * .22, y); ctx.closePath(); ctx.fill();
    ctx.fillStyle = A.shroomCap; ctx.beginPath(); ctx.ellipse(x, y - R0 * 1.1, R0 * .85, R0 * .6, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.fillStyle = A.capSpot; ctx.beginPath(); ctx.arc(x - R0 * .25, y - R0 * 1.4, R0 * .12, 0, TAU); ctx.fill(); }
}
// Its eyes on their stalks, swaying, the stalks perking up in a wind-up; dying, they droop.
// An eye stalk's root in the shell's own frame ([along / len, across / wid], `f` its side): on the dome, inside the front rim.
export function crabStalkRoot(f, out) { out.x = CRAB_SHAPE.stalkAt[0]; out.y = f * CRAB_SHAPE.stalkAt[1] / CRAB_SHAPE.wid; return out; }
const SR = { x: 0, y: 0 };
function drawEyes(ctx, bx, by, h, k, lift, tilt, s, t, death, perk) {
  const S = CRAB_SHAPE, line = Math.max(1, s * .018);
  for (const f of [-1, 1]) { crabStalkRoot(f, SR); const u = SR.x, v = SR.y; proj(bx, by, h, u * S.len * k, v * S.wid * k, domeAt(lift, k, tilt, u, v) - .02 * k, s, P);
    const sway = Math.sin(t * 2.3 + f * 1.3) * .035 * k + Math.sin(t * 5.1 + f) * .01 * k, tall = S.stalk * k * (1 + .15 * perk) * (1 - .65 * death);
    proj(bx, by, h, u * S.len * k + .05 * k + death * .1 * k, (v * S.wid + f * .04) * k + sway, domeAt(lift, k, tilt, u, v) + tall, s, Q);
    ctx.fillStyle = A.shellDark; ctx.beginPath(); ctx.ellipse(P.x, P.y, s * .045 * k, s * .03 * k, 0, 0, TAU); ctx.fill();
    segment(ctx, P.x, P.y, Q.x, Q.y, s * .03 * k, s * .024 * k, A.stalk, A.outline, null, line);
    const r = s * .062 * k; ctx.fillStyle = A.stalk; ctx.beginPath(); ctx.arc(Q.x, Q.y + r * .35, r * 1.05, 0, Math.PI); ctx.fill();
    ctx.fillStyle = A.eye; ctx.beginPath(); ctx.arc(Q.x, Q.y, r, 0, TAU); ctx.fill(); ctx.fillStyle = A.eyeGlint; ctx.beginPath(); ctx.arc(Q.x - r * .35, Q.y - r * .38, r * .32, 0, TAU); ctx.fill(); }
}
// Captain Mushroom: a flying fish seen side-on (facing `ax`: -1 / 1), its long wing fins beating (`flap` 0 .. 1; folded along it while
// it rides), a forked tail with a longer lower lobe, and a red spotted mushroom cap worn like a captain's hat (a dark peak, a gold
// badge), tipped back. (x, y) its middle on screen, `size` its length in pixels.
export function drawCaptainMushroom(ctx, x, y, ax, flap, size, alpha = 1, riding = false, t = 0) {
  const L = size, H = size * .3, line = Math.max(1, L * .035), wing = riding ? .5 : -.75 + flap * 1.35, wag = riding ? Math.sin(t * 3) * .08 : Math.sin(t * 15) * .22;
  ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(x, y); if (ax < 0) ctx.scale(-1, 1); if (!riding) ctx.rotate(-.08 + (flap - .5) * .06);
  ctx.lineJoin = "round"; ctx.lineWidth = line; ctx.strokeStyle = A.fishDark;
  const wingPath = (k) => { ctx.save(); ctx.translate(L * .14, -H * .05); ctx.rotate(wing * k); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-L * .25, -L * .3, -L * .8, -L * .2); ctx.quadraticCurveTo(-L * .55, -L * .02, -L * .62, L * .04); ctx.quadraticCurveTo(-L * .3, H * .35, 0, H * .25); ctx.closePath(); };
  // the far wing, behind it
  wingPath(1.12); ctx.fillStyle = A.wingFar; ctx.fill(); ctx.restore();
  // the tail: forked, the lower lobe longer
  ctx.save(); ctx.translate(-L * .4, 0); ctx.rotate(wag); ctx.fillStyle = A.fishDark; ctx.beginPath(); ctx.moveTo(0, -H * .14); ctx.lineTo(-L * .3, -H * .9); ctx.lineTo(-L * .2, 0); ctx.lineTo(-L * .36, H * 1.05); ctx.lineTo(0, H * .14); ctx.closePath(); ctx.fill(); ctx.restore();
  // its body: a sleek torpedo, dark blue above and pale beneath, a pelvic fin and a little dorsal fin
  ctx.fillStyle = A.fin; ctx.beginPath(); ctx.moveTo(-L * .05, H * .4); ctx.lineTo(-L * .28, H * (riding ? .75 : 1 + flap * .4)); ctx.lineTo(-L * .2, H * .35); ctx.fill();
  ctx.fillStyle = A.fishDark; ctx.beginPath(); ctx.moveTo(-L * .02, -H * .55); ctx.lineTo(-L * .2, -H * .95); ctx.lineTo(-L * .25, -H * .45); ctx.fill();
  ctx.fillStyle = A.fish; ctx.beginPath(); ctx.moveTo(L * .52, H * .05); ctx.bezierCurveTo(L * .38, -H * .7, -L * .1, -H * .72, -L * .43, -H * .14); ctx.lineTo(-L * .43, H * .14); ctx.bezierCurveTo(-L * .1, H * .7, L * .38, H * .62, L * .52, H * .05); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.fishLight; ctx.beginPath(); ctx.moveTo(L * .48, H * .12); ctx.lineTo(-L * .4, H * .06); ctx.bezierCurveTo(-L * .1, H * .58, L * .36, H * .52, L * .48, H * .12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = A.fishLight; for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.arc(L * (.12 - i * .13), -H * .02, H * .06, 0, TAU); ctx.fill(); }
  ctx.strokeStyle = A.fishDark; ctx.lineWidth = Math.max(.8, line * .7); ctx.beginPath(); ctx.moveTo(L * .44, H * .14); ctx.lineTo(L * .34, H * .18); ctx.stroke(); // its mouth
  ctx.beginPath(); ctx.arc(L * .22, 0, H * .5, -1.1, 1.1); ctx.stroke(); // its gill
  // its eye
  ctx.fillStyle = A.eyeGlint; ctx.beginPath(); ctx.arc(L * .33, -H * .12, H * .22, 0, TAU); ctx.fill(); ctx.fillStyle = A.eye; ctx.beginPath(); ctx.arc(L * .35, -H * .1, H * .13, 0, TAU); ctx.fill(); ctx.fillStyle = A.eyeGlint; ctx.beginPath(); ctx.arc(L * .33, -H * .15, H * .05, 0, TAU); ctx.fill();
  // the near wing: long, pale, ribbed
  wingPath(1); ctx.fillStyle = A.wing; ctx.fill(); ctx.strokeStyle = A.fishDark; ctx.lineWidth = line * .7; ctx.stroke(); ctx.strokeStyle = A.wingRib; ctx.lineWidth = Math.max(.6, line * .4);
  for (let i = 1; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(0, H * .05); ctx.lineTo(-L * (.25 + i * .12), -L * (.24 - i * .045)); ctx.stroke(); } ctx.restore();
  // the captain's mushroom hat: a red spotted cap with a pale brim, a dark peak and a gold badge, worn tipped back
  ctx.save(); ctx.translate(L * .2, -H * .58); ctx.rotate(-.28); ctx.lineWidth = line; ctx.strokeStyle = A.capRim;
  ctx.fillStyle = A.cap; ctx.beginPath(); ctx.ellipse(0, -H * .05, L * .25, H * .8, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.capSpot; for (const [u, v, r] of [[-.14, -.4, .05], [.02, -.7, .045], [.15, -.35, .04], [-.02, -.32, .03]]) { ctx.beginPath(); ctx.arc(L * u, H * v, L * r, 0, TAU); ctx.fill(); }
  ctx.fillStyle = A.shroomStem; ctx.beginPath(); ctx.ellipse(0, 0, L * .27, H * .16, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.eye; ctx.beginPath(); ctx.moveTo(L * .14, H * .02); ctx.quadraticCurveTo(L * .34, H * .02, L * .36, H * .2); ctx.quadraticCurveTo(L * .22, H * .16, L * .1, H * .12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = A.badge; ctx.beginPath(); ctx.arc(L * .02, -H * .22, H * .14, 0, TAU); ctx.fill(); ctx.fillStyle = A.capRim; ctx.beginPath(); ctx.arc(L * .02, -H * .22, H * .06, 0, TAU); ctx.fill();
  ctx.restore();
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
// Which side of its body is nearer the camera (lower on screen): a part whose screen offset from its middle is below it is drawn after the
// shell, the rest before (legs come out from under the rim; claws in front when it faces the camera).
const nearer = (h, along, across) => h.y * along + h.x * across > .02;
// A leg is nearer than the shell when its knee (where it shows) is on the camera's side of the shell's middle (Tim's review 5: a leg
// reaching away from the camera goes behind the shell, never painted over it).
const legNear = (e, h, side, i, k, lift, walking, death, tilt) => { crabLegJoints(e, h, side, i, k, lift, walking, death, tilt, LJ); return LJ.ky - (Number(e.y) || 0) > .02; };
export function drawLandCrab(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  if (e.kind === "mushroomGuy") return drawMushroomGuy(ctx, e, s, now, ox, oy, presentation);
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), dead = !!e.dead, k = Math.max(.6, Number(e.scale) || 1.25), S = CRAB_SHAPE, h = crabHeading(e), t = reduce ? 0 : now / 1000;
  const q = settle(e, now, reduce, dead), death = q[13], walking = q[14], walk = Number(e.crabWalk) || 0, bx = e.x + ox, by = e.y + oy, stun = Math.max(0, Math.min(1, Number(e.poiseBreak) || 0));
  const bob = reduce ? 0 : Math.sin(walk * CRAB.body.gait * 2) * S.bob * k * walking + Math.sin(t * 1.7) * .006 * k, lift = S.lift * k * (1 - .5 * death) + bob + q[12] * .06 * k, tilt = q[12] * .3 - death * .1;
  const line = Math.max(1.2, s * .028), p = e.crabPose, perk = p === "pincerWind" || p === "grabWind" || p === "grab2Wind" || p === "railWind" || p === "slamWind" || p === "spoutWind" ? 1 : 0;
  ctx.save(); if (dead) ctx.globalAlpha *= 1 - .3 * death;
  if (stun > 0 && !reduce && !dead) { const cx = (bx + .5) * s, cy = (by + .7) * s; ctx.translate(cx, cy); ctx.rotate(Math.sin(t * 7) * .05 * stun); ctx.translate(-cx, -cy); }
  // its shadow, along its body
  ctx.fillStyle = "rgba(0,0,0,.26)"; ctx.beginPath(); ctx.ellipse((bx + .5) * s, (by + .72) * s, S.len * k * s * 1.35, S.wid * k * s * 1.3, Math.atan2(h.y, h.x), 0, TAU); ctx.fill();
  // behind the shell: the far legs and claws (and its eyes, facing away)
  const away = h.y < -.25, B = CRAB.body;
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < B.feet; i++) if (!legNear(e, h, side, i, k, lift, walking, death, tilt)) drawLeg(ctx, e, bx, by, ox, oy, h, side, i, s, k, lift, walking, death, true, tilt);
  for (let side = -1; side <= 1; side += 2) drawClaw(ctx, bx, by, h, side, s, k, lift, tilt, q, side < 0 ? 2 : 7, true); // the arms' roots, under the rim
  for (let side = -1; side <= 1; side += 2) if (!nearer(h, S.len * k, side * S.wid * k * .9)) drawClaw(ctx, bx, by, h, side, s, k, lift, tilt, q, side < 0 ? 2 : 7);
  if (away) drawEyes(ctx, bx, by, h, k, lift, tilt, s, t, death, perk);
  // the shell: its lower edge (its thickness), the rim, the dome rising in lighter layers, the rim's edge, its grooves
  rimPath(ctx, bx, by, h, k, 1, lift - S.rimDrop * k, tilt, s); ctx.fillStyle = A.shellDark; ctx.fill(); ctx.strokeStyle = A.outline; ctx.lineWidth = line; ctx.stroke();
  if (!away) { proj(bx, by, h, S.len * k * .64, 0, lift - S.rimDrop * k * .5, s, P); ctx.fillStyle = A.belly; ctx.beginPath(); ctx.ellipse(P.x, P.y, s * .12 * k, s * .05 * k, Math.atan2(h.x, -h.y), 0, TAU); ctx.fill(); } // its mouthparts under the front
  rimPath(ctx, bx, by, h, k, 1, lift, tilt, s); ctx.fillStyle = A.shell; ctx.fill(); ctx.stroke();
  for (const [sc, col] of DOME) { const up = lift + S.dome * k * (1 - sc * sc), lean = (1 - sc) * s * k; rimPath(ctx, bx, by, h, k, sc, up, tilt, s, -lean * .07, -lean * .05); ctx.fillStyle = A[col]; ctx.fill(); }
  rimPath(ctx, bx, by, h, k, .94, lift + S.dome * k * .1, tilt, s); ctx.strokeStyle = A.shellDark; ctx.globalAlpha *= .45; ctx.lineWidth = Math.max(1, s * .014); ctx.stroke(); ctx.globalAlpha /= .45;
  ctx.strokeStyle = A.shellDark; ctx.lineWidth = Math.max(1, s * .016); ctx.globalAlpha *= .5;
  for (const f of [-1, 1]) { ctx.beginPath(); for (let i = 0; i <= 4; i++) { const u = .3 - i * .17, v = f * (.3 + .06 * Math.sin(i * 1.4)); proj(bx, by, h, u * S.len * k, v * S.wid * k, domeAt(lift, k, tilt, u, v), s, P); if (i) ctx.lineTo(P.x, P.y); else ctx.moveTo(P.x, P.y); } ctx.stroke(); }
  ctx.beginPath(); for (let i = 0; i <= 4; i++) { const v = -.3 + i * .15, u = .02; proj(bx, by, h, u * S.len * k, v * S.wid * k, domeAt(lift, k, tilt, u, v), s, P); if (i) ctx.lineTo(P.x, P.y); else ctx.moveTo(P.x, P.y); } ctx.stroke(); ctx.globalAlpha /= .5;
  drawGarden(ctx, bx, by, h, k, lift, tilt, s);
  if (!away) drawEyes(ctx, bx, by, h, k, lift, tilt, s, t, death, perk);
  // in front of the shell: the near legs and claws
  // (only outside the shell's outline: their roots stay under the rim, as the claws' do)
  ctx.save(); { const cx = (bx + .5) * s, cy = (by + .72) * s, big = 6 * k * s; ctx.beginPath(); ctx.rect(cx - big, cy - big, big * 2, big * 2); rimPath(ctx, bx, by, h, k, 1, lift - S.rimDrop * k * .5, tilt, s, 0, 0, false); ctx.clip("evenodd"); }
  for (let side = -1; side <= 1; side += 2) for (let i = 0; i < B.feet; i++) if (legNear(e, h, side, i, k, lift, walking, death, tilt)) drawLeg(ctx, e, bx, by, ox, oy, h, side, i, s, k, lift, walking, death, false, tilt);
  ctx.restore();
  for (let side = -1; side <= 1; side += 2) if (nearer(h, S.len * k, side * S.wid * k * .9)) drawClaw(ctx, bx, by, h, side, s, k, lift, tilt, q, side < 0 ? 2 : 7);
  // the mouth's water as it rears to spout
  if (p === "spoutWind" && !reduce) { proj(bx, by, h, S.len * k, 0, lift, s, P); ctx.fillStyle = A.waterLight; ctx.globalAlpha *= .7; for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.arc(P.x + Math.sin(t * 13 + i) * s * .06, P.y + s * .03 - ((t * 2 + i * .2) % 1) * s * .16, s * .032, 0, TAU); ctx.fill(); } ctx.globalAlpha /= .7; }
  if (e.hitFlash > 0 && !dead) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2); ctx.fillStyle = "#fff6ea"; rimPath(ctx, bx, by, h, k, 1, lift + S.dome * k * .3, tilt, s); ctx.fill(); ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1; }
  ctx.restore();
  drawFish(ctx, e, s, now, ox, oy, reduce, lift, k, tilt);
  return true;
}
// Captain Mushroom's idle flourish (Tim's review 4, 2026-12-10: "from time to time he swims or flies around above the crab's back, then
// settles back in the nest"): presentation only, never the game's fish (its place, its sorties, any hit or save are land-crab.js?v=r1233-cec9047da310's). On the
// fish's own riding clock (e.crabFx.fish.t: the game's time since it last sat down, so deterministic, and the same in both views): `at` s
// after sitting, then every `every` s, a loop `last` s long: up off the nest `rise` tiles (× its scale) and round a circle `loop` across,
// to one side then the other, and back down into the hollow. Not while a sortie is due within `margin` s, mid-attack, holding her or dead;
// interrupted, the views ease it home at `ease` a second. Reduced motion: none.
export const CRAB_FLOURISH = Object.freeze({ at: 3, every: 7, last: 2.4, rise: .36, loop: .27, margin: .4, ease: 5 });
const CALM = new Set([null, undefined, "", "scuttle"]);
// Where the flourish has it now, in the shell's frame (tiles × its scale): out.on (0 / 1), out.u (0 .. 1 through it), out.a along, out.c
// across, out.z up, out.ta / out.tc its heading.
export function crabFlourish(e, out) {
  const f = e?.crabFx?.fish, F = CRAB_FLOURISH; out.on = 0; out.u = 0; out.a = 0; out.c = 0; out.z = 0; out.ta = 1; out.tc = 0;
  if (!f || f.mode !== "ride" || e.dead || e.crabHolding || !CALM.has(e.crabPose)) return out;
  const t = (Number(f.t) || 0) - F.at; if (!(t >= 0)) return out; const n = Math.floor(t / F.every), el = t - n * F.every; if (el >= F.last) return out;
  if (e.aggro && (Number(f.next) || 0) + el < F.last + F.margin) return out; // a sortie is due: it stays put
  const u = el / F.last, w = u * u * (3 - 2 * u), a = w * TAU, side = (n + (f.n | 0)) % 2 ? 1 : -1;
  out.on = 1; out.u = u; out.a = F.loop * Math.sin(a); out.c = side * F.loop * (1 - Math.cos(a)); out.z = F.rise * Math.sin(Math.PI * w); out.ta = Math.cos(a); out.tc = side * Math.sin(a); return out;
}
const FL = { on: 0, u: 0, a: 0, c: 0, z: 0, ta: 1, tc: 0 };
// Captain Mushroom where land-crab.ts keeps it (e.crabFx.fish): sat in its nest on the dome (now and then off on its flourish), or aloft on
// its hops and flights; fleeing, it fades.
function drawFish(ctx, e, s, now, ox, oy, reduce, lift, k, tilt) {
  const f = e.crabFx?.fish; if (!f || f.mode === "gone") return;
  const t = reduce ? 0 : now / 1000, riding = f.mode === "ride", size = s * CRAB_SHAPE.fish * Math.max(.8, Number(e.scale) || 1), h = crabHeading(e), q = easeOf(e);
  // the flourish: its path while on, eased home when cut short (reduce: none)
  if (riding && !reduce) crabFlourish(e, FL); else FL.on = 0;
  if (FL.on) { q[17] = 1; q[18] = FL.a; q[19] = FL.c; q[20] = FL.z; q[21] = FL.ta; q[22] = FL.tc; }
  else { const dt = Math.max(0, Math.min(.1, (now - (q[23] || now)) / 1000)); q[17] = reduce || !riding ? 0 : Math.max(0, q[17] - dt * CRAB_FLOURISH.ease); }
  q[23] = now; const fk = q[17], fa = q[18] * fk * k, fc = q[19] * fk * k, fz = q[20] * fk * k, aloft = riding && fz > .04 * k;
  const wx = f.x + h.x * fa - h.y * fc, wy = f.y + h.y * fa + h.x * fc, x = (wx + ox + .5) * s, gy = (wy + oy + .72) * s;
  const nest = CRAB_NEST.at / CRAB_SHAPE.len, up = riding ? domeAt(lift, k, tilt, nest, 0) + .07 * k + fz : Math.max(0, f.z) + (f.mode === "hop" || f.mode === "land" ? lift * .5 : 0);
  const flying = !riding || aloft, flap = !flying ? 0 : reduce ? .5 : (Math.sin(t * 17) + 1) / 2, alpha = f.mode === "flee" ? Math.max(0, 1 - f.t / CRAB.fish.flee) : 1;
  if (flying) { ctx.save(); ctx.globalAlpha = .22 * alpha * Math.max(.3, 1 - (riding ? lift + fz : f.z) / 4); ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(x, gy - (riding ? (lift + CRAB_SHAPE.dome * k * .6) * s : 0), size * .38, size * .11, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  // its heading on screen: along its flourish while on it, else as the game has it
  const tx = fk > .02 && riding ? h.x * q[21] - h.y * q[22] : f.ax, sx = Math.abs(tx) > .15 ? tx : (h.x || 1);
  drawCaptainMushroom(ctx, x, gy - up * s + (riding && !aloft && !reduce ? Math.sin(t * 2.5) * s * .012 : 0), sx >= 0 ? 1 : -1, flap, size, alpha, riding && !aloft, t);
}
// How high the Wayfarer is drawn while a crab holds her (tiles): up in its claw (eased with its art), swung down in a slam, flung on a
// toss (land-crab.ts e.crabTossZ). renderer.ts adds it to her own lift, so her own sprite is what hangs in the claw.
export function crabHeldLift(g) {
  const p = g?.player; if (!p || p.heldBy == null || !Array.isArray(g.enemies)) return 0;
  let e = null; for (const q of g.enemies) if (q.id === p.heldBy) { e = q; break; }
  if (!e || e.kind !== CRAB_KIND || !e.crabHolding || e.dead) return 0;
  const q = EASE.get(e), k = Math.max(.6, Number(e.scale) || 1.25), mine = (e.crabSide || 1) < 0 ? 2 : 7, raise = q ? (e.crabPose?.startsWith("grab2") ? (q[3] + q[8]) / 2 : q[mine + 1]) : 1;
  return Math.max(0, CRAB_SHAPE.lift * k + (.02 + raise * .48) * k - .35) + Math.max(0, Number(e.crabTossZ) || 0);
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
      groundChela(ctx, ex, ey, hx, hy, s, !q.set); } }
  // the Pincer Rail: marked from the wind-up (pincer A to its start point to pincer B); live, a glowing electrified cable; the end it
  // rides to is marked (its ring and its bolt lanes), strongly while it waits there; its pincers bitten in at the ends
  const Rl = F.rail; if (Rl?.on) drawRail(ctx, e, Rl, s, t, now, capture, ring);
  for (const b of F.bolts || []) { if (!b.on || capture) continue; const k = b.t / (b.life || 1); drawBolt(ctx, gx(b.x), gy(b.y) - s * .2, b.a, b.len * s * (.6 + .4 * Math.min(1, k * 3)), s, now, 1 - k, b.a * 7); }
  // the Ground Slam: its rings marked (and the reach of their shockwaves, dashed), then the wave running out from each
  for (const q of F.slams || []) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y);
    if (!q.down) { ring(x, y, q.r * s, pulse, false); ctx.strokeStyle = D.edge; ctx.lineWidth = 1.5; ctx.setLineDash([s * .14, s * .12]); ctx.beginPath(); ctx.ellipse(x, y, CRAB.slam.wave.r * s, CRAB.slam.wave.r * s * .6, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]); continue; }
    const k = q.front / CRAB.slam.wave.r, r = q.front * s, al = Math.max(0, 1 - k);
    ctx.globalAlpha = al; ctx.strokeStyle = A.earthLight; ctx.lineWidth = Math.max(2, CRAB.slam.wave.width * s * 1.2); ctx.beginPath(); ctx.ellipse(x, y, r, r * .6, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = D.edge; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, r + CRAB.slam.wave.width * s * .6, (r + CRAB.slam.wave.width * s * .6) * .6, 0, 0, TAU); ctx.stroke();
    if (!capture) { ctx.strokeStyle = A.earth; ctx.lineWidth = Math.max(1.5, s * .04); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + q.seq, l = Math.min(1, k * 3) * q.r * s * 1.3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * l * .5, y + Math.sin(a) * l * .3 + s * .03); ctx.lineTo(x + Math.cos(a + .2) * l, y + Math.sin(a + .2) * l * .6); ctx.stroke(); } }
    ctx.globalAlpha = 1; }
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
// A pincer shot out on its cable (the grapple's, the rail's): its chela, bitten into the ground (or flying), pointing away from the crab.
function groundChela(ctx, fx, fy, x, y, s, flying) {
  const a = Math.atan2(y - fy, x - fx); ctx.save(); if (!flying) { ctx.fillStyle = "rgba(60,40,20,.45)"; ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * s * .12, y + s * .06, s * .2, s * .09, 0, 0, TAU); ctx.fill(); }
  drawChela(ctx, x - Math.cos(a) * s * .18, y - Math.sin(a) * s * .18 - (flying ? s * .1 : 0), a, s * .22, s * .13, s * .2, flying ? .7 : .1, Math.max(1, s * .02)); ctx.restore();
}
// A lightning bolt from (x, y) along angle `a`, `len` pixels: a jagged line (its kinks from the time and `seed`: no Math.random), glowing.
function drawBolt(ctx, x, y, a, len, s, now, alpha, seed) {
  if (!(alpha > 0)) return; const c = Math.cos(a), sn = Math.sin(a), n = 7, j = Math.floor(now / 60);
  ctx.save(); ctx.globalAlpha *= alpha; ctx.lineCap = "round"; ctx.lineJoin = "round";
  for (const [w, col] of [[Math.max(3, s * .12), A.glow + ".35)"], [Math.max(1.5, s * .045), A.bolt]]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x, y);
    for (let i = 1; i <= n; i++) { const u = i / n, off = i < n ? Math.sin(seed * 3.1 + i * 2.7 + j * 1.9) * s * .16 : 0; ctx.lineTo(x + c * len * u - sn * off, y + (sn * len * u + c * off) * .6); } ctx.stroke(); }
  ctx.restore();
}
// The Pincer Rail on the ground (land-crab.ts e.crabFx.rail).
function drawRail(ctx, e, Rl, s, t, now, capture, ring) {
  const gx = (x) => (x + .5) * s, gy = (y) => (y + .72) * s, R = CRAB.rail, sx = gx(Rl.sx), sy = gy(Rl.sy), ax = gx(Rl.ax), ay = gy(Rl.ay), bx = gx(Rl.bx), by = gy(Rl.by), band = (R.cable.r + .2) * s;
  const lane = (x0, y0, x1, y1, dashed) => { const dx = x1 - x0, dy = y1 - y0, m = Math.hypot(dx, dy) || 1, px = -dy / m * band, py = dx / m * band; ctx.fillStyle = D.fill; ctx.strokeStyle = D.edge; ctx.lineWidth = 2; if (dashed) ctx.setLineDash([s * .18, s * .1]);
    ctx.beginPath(); ctx.moveTo(x0 + px, y0 + py); ctx.lineTo(x1 + px, y1 + py); ctx.lineTo(x1 - px, y1 - py); ctx.lineTo(x0 - px, y0 - py); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.setLineDash([]); };
  const marked = Rl.stage === "mark", live = Rl.live;
  if (marked || live) { lane(ax, ay, sx, sy, marked); if (Rl.two) lane(sx, sy, bx, by, marked); ctx.fillStyle = D.fillStrong; ctx.beginPath(); ctx.ellipse(sx, sy, band, band * .6, 0, 0, TAU); ctx.fill(); }
  // the end it rides to (or will first): its burst ring and its bolt lanes, filling as it waits there
  if (marked || Rl.stage === "ride" || Rl.stage === "fuse" || Rl.stage === "charge" || Rl.stage === "shoot") { railAt(Rl, Rl.goal, RQ); const x = gx(RQ.x), y = gy(RQ.y), En = R.end, fuse = Rl.stage === "fuse" ? Math.min(1, Rl.k / En.fuse) : null;
    ring(x, y, En.r * s, fuse, fuse != null);
    ctx.strokeStyle = D.edge; ctx.lineWidth = fuse != null ? 2 : 1.2; ctx.fillStyle = fuse != null ? D.fillStrong : D.fill;
    for (let i = 0; i < En.bolts; i++) { const a = Rl.boltA + i / En.bolts * TAU, c = Math.cos(a), sn = Math.sin(a), w = En.boltWidth * s, L = En.boltLen * s;
      ctx.beginPath(); ctx.moveTo(x - sn * w, y + c * w * .6); ctx.lineTo(x + c * L - sn * w, y + (sn * L + c * w) * .6); ctx.lineTo(x + c * L + sn * w, y + (sn * L - c * w) * .6); ctx.lineTo(x + sn * w, y - c * w * .6); ctx.closePath(); ctx.fill(); ctx.stroke(); } }
  if (capture) return;
  // the cable: dark, then (live) glowing and crackling
  const head = Rl.stage === "shoot" || Rl.stage === "reel", hax = gx(Rl.hax), hay = gy(Rl.hay), hbx = gx(Rl.hbx), hby = gy(Rl.hby), ex = gx(e.x), ey = gy(e.y) - s * .25;
  const cable = (x0, y0, x1, y1) => { ctx.strokeStyle = A.cable; ctx.lineWidth = Math.max(2, s * .06); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
    if (!live) return; ctx.strokeStyle = A.glow + (.35 + .25 * Math.sin(now / 70)).toFixed(3) + ")"; ctx.lineWidth = Math.max(4, s * .16); ctx.stroke();
    ctx.strokeStyle = A.spark; ctx.lineWidth = Math.max(1, s * .03); ctx.beginPath(); const n = Math.max(4, Math.round(Math.hypot(x1 - x0, y1 - y0) / (s * .35))), j = Math.floor(now / 50);
    for (let i = 0; i <= n; i++) { const u = i / n, off = i && i < n ? Math.sin(i * 2.3 + j * 1.7) * s * .09 : 0, X = x0 + (x1 - x0) * u, Y = y0 + (y1 - y0) * u + off; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); } ctx.stroke(); };
  if (head) { cable(ex, ey, hax, hay); if (Rl.two) cable(ex, ey, hbx, hby); }
  else if (!marked) { cable(ax, ay, sx, sy); if (Rl.two) cable(sx, sy, bx, by); }
  if (!marked) { groundChela(ctx, head ? ex : sx, head ? ey : sy, head ? hax : ax, head ? hay : ay, s, head); if (Rl.two) groundChela(ctx, head ? ex : sx, head ? ey : sy, head ? hbx : bx, head ? hby : by, s, head); }
}
const RQ = { x: 0, y: 0 };
// A spore mushroom: a fat ochre cap speckled with spores on a short stem; `shake` 1 while it is about to puff.
function drawSporeShroom(ctx, x, y, s, shake, alpha) {
  ctx.save(); ctx.globalAlpha *= alpha; const r = s * .28;
  ctx.fillStyle = A.shroomStem; ctx.fillRect(x - r * .25, y - r * .9, r * .5, r * .9);
  ctx.fillStyle = shake ? "#d9a63a" : "#b48a3a"; ctx.strokeStyle = "#5a3e14"; ctx.lineWidth = Math.max(1, s * .02); ctx.beginPath(); ctx.ellipse(x, y - r * .9, r, r * .7, 0, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = A.spore + ".95)"; for (const [u, v] of [[-.45, -.3], [0, -.55], [.45, -.3], [-.15, -.2], [.2, -.15]]) { ctx.beginPath(); ctx.arc(x + u * r, y - r * .9 + v * r, r * .1, 0, TAU); ctx.fill(); }
  ctx.restore();
}
