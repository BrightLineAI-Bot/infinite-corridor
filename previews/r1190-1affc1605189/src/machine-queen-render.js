// The Machine Queen's Standard View art (Tim, 2026-12-04), her ground (streaks, acid, rings, bursts), her thralls' bodies by size class,
// their change and their class moves' marks, all drawn on the 2D canvas. Pure drawing: it reads the pose contract (machine-queen.ts) and
// the thrall fields (machine-thralls.ts) and never decides timing. Everything in tile space: `s` pixels a tile; a creature's feet at
// ((x + .5) s, (y + .82) s), the ground's marks at ((x + .5) s, (y + .62) s) squashed to .55 tall.
//
// Her look: tall and slender, porcelain-white plates over raw crimson sinew; a ribbed, segmented spine; long arms with long clawed
// hands; digitigrade legs; a long segmented tail ending in a curved blade; an elongated, eyeless face; and behind and above her head an
// aureole: a thin ring of porcelain with long white blades standing out of it like the rays of a cold sun, the topmost tallest, a red
// seam down each. No allocation per frame: scratch points are module-level, her eased pose lives on her (e.queenDraw, made once).
import { QUEEN, QUEEN_ATTACKS, poolShrink } from "./machine-queen.js?v=r1190-1affc1605189";
import { THRALL, thrallLook } from "./machine-thralls.js?v=r1190-1affc1605189";

const TAU = Math.PI * 2;
// The one warning colour (as monster-pack.ts DANGER; not imported, see ankylo-render.ts ANKYLO_DANGER).
export const QUEEN_DANGER = Object.freeze({ fill: "rgba(255,80,190,.18)", fillStrong: "rgba(255,80,190,.32)", edge: "rgba(255,130,210,.72)" });
export const QUEEN_ART = Object.freeze({
  plate: "#f1ece6", plateShade: "#cfc5ba", plateDeep: "#a99c90", outline: "#2a1416",
  sinew: "#8e1020", sinewLit: "#c21a2e", sinewDark: "#4c0710", seam: "#ff3b4e", seamHot: "#ffd0d4", seamDark: "#3a0a10",
  acid: "#c4f53a", acidDeep: "#5f8c12", acidFoam: "#efffbf", mist: "rgba(190,24,40,", shard: "#f5f1ec",
  // proportions in units of her scaled tile (u): her height to the top of the aureole is about 2.7 u
  hip: 1.02, thigh: .46, shin: .46, cannon: .27, torso: .9, neck: .4, /* pass 10: a long neck carrying the crest */ upper: .52, fore: .5, hand: .2, claw: .2,
  tail: { n: 11, len: .14, w0: .1 },
  // her hands (Tim, 2026-12-04: "they should look like hand claws, and they should turn into fists when she slams them down"): a porcelain
  // back-of-hand plate, three long jointed fingers and an opposable thumb, each ending in a hooked talon. `curl` (0 open .. 1 a fist) bends
  // every joint toward the palm by `bend` (rad a joint at full curl) and draws the fingers together; past `fist` the knuckle plates close
  // into a fist. Lengths and widths in u.
  hands: { palm: .1, palmW: .05, seg: [.075, .06], w: [.05, .04], talon: .075, talonW: .03, spread: .3, gap: .028, bend: [1.25, 1.35], talonBend: .9, rest: .18,
    thumb: { at: .45, len: [.055, .045], out: .95, bend: .45 }, fist: .55 },
  // the mantle (pass 10): stiff porcelain plates falling from the shoulders down her back, and a train of them from the hips
  mantle: { cape: [[.98, .62, .24], [.9, .74, .2], [.8, .84, .16]], train: [[.78, .2], [.74, .16], [.7, .13]] }, crest: { ring: .27, rays: 9, long: .5, short: .22, spread: 2.3 },
});
const A = QUEEN_ART;

// ---------------------------------------------------------------- her pose: targets by pose, eased on her
// lean (forward tilt, rad), crouch (0..1), near arm [shoulder, elbow] and far arm (rad, 0 = hanging, + = forward), tail curl, tail
// reach, head tilt (+ = down/forward), jaw (0..1), legs apart (0..1).
// twist (Close View: the chest turns into a swipe, rad). The hands pass (Tim, 2026-12-04): a Jekyll-and-Hyde contrast, the statue at rest
// and a hunched, feral beast on two legs in attack: low, shoulders forward, head thrust out for the stalk, lunge and grab; wide twisting
// swipes; slams that rear up high and crash down (with a shake, QUEEN_FERAL); "recover" rises a little past her rest before settling.
export const QUEEN_POSES = {
  idle: { lean: -.04, crouch: -.36, aN: [-.3, .5], aF: [-.16, .4], curl: .08, reach: 1, head: -.06, jaw: 0, wide: .12 }, // pass 9-10: she stands tall and still, legs near straight, arms held back from the cuirass, the long mask bowed a little under the crest (a queen at rest, not a crouching beast)
  clawWind: { lean: .5, crouch: .5, aN: [-2.45, 1.45], aF: [.7, .8], curl: .14, reach: 1, head: .45, jaw: .5, wide: .8, twist: .5 },
  claw: { lean: .72, crouch: .45, aN: [1.95, .12], aF: [-1.1, 1], curl: .05, reach: 1, head: .5, jaw: .6, wide: .9, twist: -.55 },
  grabWind: { lean: .62, crouch: .62, aN: [-1.2, 1.1], aF: [-.9, 1], curl: .12, reach: 1, head: .45, jaw: .45, wide: .9, twist: .2 },
  grabLunge: { lean: .95, crouch: .5, aN: [1.75, .05], aF: [1.2, .3], curl: -.05, reach: 1.1, head: .45, jaw: .8, wide: 1, twist: -.15 },
  grabHold: { lean: .05, crouch: .1, aN: [2.45, .35], aF: [.6, .6], curl: .14, reach: 1, head: -.25, jaw: .35, wide: .5 },
  grabBite: { lean: .2, crouch: .12, aN: [2.2, .5], aF: [.7, .6], curl: .16, reach: 1, head: -.55, jaw: 1, wide: .5 },
  grabThrow: { lean: .5, crouch: .2, aN: [1.3, 0], aF: [-.8, .7], curl: .05, reach: 1, head: .2, jaw: .2, wide: .7 },
  tailWind: { lean: -.12, crouch: .2, aN: [.6, .9], aF: [.4, .9], curl: .34, reach: 1.05, head: .05, jaw: .2, wide: .6 },
  tailStab: { lean: .3, crouch: .25, aN: [.2, .8], aF: [.1, .8], curl: .5, reach: 1.3, head: .2, jaw: .3, wide: .7 },
  tailSweep: { lean: .2, crouch: .35, aN: [.7, .6], aF: [-.4, .6], curl: -.08, reach: 1.25, head: .2, jaw: .2, wide: .8 },
  spitWind: { lean: -.18, crouch: .1, aN: [.3, .9], aF: [.2, .9], curl: .14, reach: 1, head: -.55, jaw: .55, wide: .5 },
  spit: { lean: .28, crouch: .15, aN: [-.2, .6], aF: [-.3, .6], curl: .1, reach: 1, head: .45, jaw: 1, wide: .5 },
  vanish: { lean: .1, crouch: .2, aN: [.6, .6], aF: [.5, .6], curl: .2, reach: 1, head: -.1, jaw: .1, wide: .4 },
  emerge: { lean: .3, crouch: .4, aN: [2.6, .3], aF: [2.4, .3], curl: .2, reach: 1, head: .2, jaw: .6, wide: .6 },
  fistCrouch: { lean: .35, crouch: .8, aN: [2.2, .5], aF: [2.1, .5], curl: .2, reach: 1, head: .35, jaw: .5, wide: 1 },
  fistLeap: { lean: -.38, crouch: .05, aN: [3.05, .1], aF: [2.95, .12], curl: .35, reach: .95, head: -.45, jaw: .8, wide: .4 },
  fistSlam: { lean: 1.02, crouch: .92, aN: [.2, .08], aF: [.16, .1], curl: .02, reach: 1, head: .6, jaw: .9, wide: 1 },
  frenzyWind: { lean: -.22, crouch: .3, aN: [3, .35], aF: [.5, .8], curl: .14, reach: 1, head: -.25, jaw: .7, wide: .9, twist: .3 },
  frenzySlam: { lean: .98, crouch: .78, aN: [.3, .06], aF: [2.7, .45], curl: .04, reach: 1, head: .55, jaw: 1, wide: 1, twist: -.3 },
  stalk: { lean: .82, crouch: .62, aN: [.55, .95], aF: [.45, .9], curl: -.04, reach: 1.1, head: .5, jaw: .35, wide: .75 },
  lungeWind: { lean: .72, crouch: .8, aN: [-.7, 1.2], aF: [-.6, 1.15], curl: .06, reach: 1, head: .5, jaw: .6, wide: 1 },
  lunge: { lean: 1, crouch: .45, aN: [1.75, .06], aF: [1.55, .12], curl: -.1, reach: 1.15, head: .45, jaw: 1, wide: 1 },
  recover: { lean: -.1, crouch: -.12, aN: [-.2, .45], aF: [-.12, .4], curl: .08, reach: 1, head: -.22, jaw: 0, wide: .2 },
};
// The feral motion's numbers (visual only): a slam's impact shake (amp in u, freq rad/s, decay /s) on fistSlam and frenzySlam; how
// long a strike is held into its recover phase before she rises (`hold`, s); and how fast she settles back to rest (`restRate`, /s:
// about .9 s to settle, the deliberate recomposure).
export const QUEEN_FERAL = Object.freeze({ shake: Object.freeze({ amp: .06, freq: 26, decay: 6.5, lean: .08 }), slams: Object.freeze(["fistSlam", "frenzySlam"]), hold: .22, restRate: 3.3 });
// The pose she shows: her move's pose, but once a strike has been held `hold` s into its recover phase she rises ("recover"); the
// time is kept on `mem` (her eased pose, or the Close View track), never saved.
export function queenShownPose(e, now, mem) {
  const P = e?.queenPose; if (!P || !QUEEN_POSES[P]) { mem.recAt = null; return P; }
  if (e.pack?.phase === "recover" && P !== "recover") { if (mem.recAt == null) mem.recAt = now; return now - mem.recAt > QUEEN_FERAL.hold * 1000 ? "recover" : P; }
  mem.recAt = null; return P;
}
// The impact shake now (0 when none): it starts when a slam pose begins (mem.slamAt, set by queenSlamTrack).
export function queenSlamTrack(name, now, mem) { if (name !== mem.slamName) { mem.slamName = name; if (QUEEN_FERAL.slams.includes(name)) mem.slamAt = now; } const S = QUEEN_FERAL.shake, t = mem.slamAt == null ? 9 : (now - mem.slamAt) / 1000; return t < 1.2 ? S.amp * Math.exp(-S.decay * t) * Math.sin(S.freq * t) : 0; }
// Each pose's hand curl [near, far]: 0 open (talons leading), 1 a fist. Blended like the rest of the pose: the fist forms over the wind-up
// (fistCrouch, fistLeap, frenzyWind), holds through the slam and opens again in recover; the grab closes round the Wayfarer.
export const QUEEN_HAND_CURL = Object.freeze({
  idle: [.3, .3], clawWind: [.12, .3], claw: [0, .35], grabWind: [.08, .3], grabLunge: [0, .3], grabHold: [.82, .3], grabBite: [.86, .3], grabThrow: [.1, .35],
  tailWind: [.4, .4], tailStab: [.45, .45], tailSweep: [.4, .4], spitWind: [.3, .3], spit: [.3, .3], vanish: [.35, .35], emerge: [.25, .25],
  fistCrouch: [.75, .75], fistLeap: [1, 1], fistSlam: [1, 1], frenzyWind: [1, .55], frenzySlam: [1, .9], stalk: [.2, .2], lungeWind: [.12, .12], lunge: [0, 0], recover: [.35, .35],
});
export function queenHandCurl(e, name = e?.queenPose) {
  const H = QUEEN_HAND_CURL[name] || QUEEN_HAND_CURL.idle;
  return queenArmsSwap(e, name) ? [H[1], H[0]] : H; // the arms take turns, as queenPoseTarget
}
const KEYS = ["lean", "crouch", "curl", "reach", "head", "jaw", "wide"];
export function queenPoseTarget(e, name = e?.queenPose) {
  const P = QUEEN_POSES[name] || QUEEN_POSES.idle;
  if (queenArmsSwap(e, name)) return { ...P, aN: P.aF, aF: P.aN, twist: -(P.twist || 0) }; // the arms take turns (a rare pose: a copy is fine)
  return P;
}
const queenArmsSwap = (e, name) => (name === "frenzySlam" && (e.queenSwing | 0) % 2 === 0) || (e?.queenArm === "L" && (name === "claw" || name === "clawWind"));
function eased(e, now) {
  let d = e.queenDraw; if (!d || typeof d !== "object") { const T = queenPoseTarget(e); d = e.queenDraw = { t: now, lean: T.lean, crouch: T.crouch, curl: T.curl, reach: T.reach, head: T.head, jaw: T.jaw, wide: T.wide, aN0: T.aN[0], aN1: T.aN[1], aF0: T.aF[0], aF1: T.aF[1], hN: .3, hF: .3 };
    d.recAt = null; d.slamAt = null; d.slamName = null; d.shake = 0; }
  const name = queenShownPose(e, now, d), T = queenPoseTarget(e, name);
  const dt = Math.max(0, Math.min(.1, ((Number(now) || 0) - (Number(d.t) || 0)) / 1000)); d.t = now;
  const fast = name === "claw" || name === "frenzySlam" || name === "lunge" || name === "fistSlam" || name === "tailStab" || name === "grabLunge" || name === "tailSweep";
  const k = 1 - Math.exp(-dt * (fast ? 28 : name ? 9 : QUEEN_FERAL.restRate)); // back to rest slowly and deliberately: she recomposes like a statue
  for (const key of KEYS) d[key] += (T[key] - d[key]) * k;
  const HC = queenHandCurl(e, name); d.hN = (Number(d.hN) || 0) + (HC[0] - (Number(d.hN) || 0)) * k; d.hF = (Number(d.hF) || 0) + (HC[1] - (Number(d.hF) || 0)) * k;
  d.aN0 += (T.aN[0] - d.aN0) * k; d.aN1 += (T.aN[1] - d.aN1) * k; d.aF0 += (T.aF[0] - d.aF0) * k; d.aF1 += (T.aF[1] - d.aF1) * k;
  d.shake = queenSlamTrack(name, now, d);
  return d;
}

// ---------------------------------------------------------------- scratch
const P = () => ({ x: 0, y: 0 });
const HIP = P(), CH = P(), NK = P(), HD = P(), SH = P(), EL = P(), WR = P(), KN = P(), AN = P(), FT = P(), T0 = P(), TQ = P();
const TAIL = Array.from({ length: A.tail.n + 1 }, P);
function at(o, x, y) { o.x = x; o.y = y; return o; }
const dirX = (a) => Math.sin(a), dirY = (a) => Math.cos(a); // 0 = down, + = forward (toward +x)
// A tapered limb from (ax, ay) to (bx, by): sinew under, a porcelain plate over its upper part.
function limb(ctx, ax, ay, bx, by, w0, w1, u, dark, plated = true) {
  const dx = bx - ax, dy = by - ay, m = Math.hypot(dx, dy) || 1, nx = -dy / m, ny = dx / m;
  ctx.fillStyle = dark ? A.sinewDark : A.sinew; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .018);
  ctx.beginPath(); ctx.moveTo(ax + nx * w0, ay + ny * w0); ctx.lineTo(bx + nx * w1, by + ny * w1); ctx.lineTo(bx - nx * w1, by - ny * w1); ctx.lineTo(ax - nx * w0, ay - ny * w0); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (!plated) return;
  // the plate: a long porcelain shell over the outer side, leaving a red line of sinew showing
  ctx.fillStyle = dark ? A.plateDeep : A.plate;
  ctx.beginPath(); ctx.moveTo(ax + nx * w0 * 1.1, ay + ny * w0 * 1.1); ctx.quadraticCurveTo((ax + bx) / 2 + nx * w0 * 1.5, (ay + by) / 2 + ny * w0 * 1.5, bx + nx * w1 * .9 - dx * .08, by + ny * w1 * .9 - dy * .08);
  ctx.lineTo(bx - dx * .12, by - dy * .12); ctx.quadraticCurveTo((ax + bx) / 2 - nx * w0 * .1, (ay + by) / 2 - ny * w0 * .1, ax - nx * w0 * .2, ay - ny * w0 * .2); ctx.closePath(); ctx.fill(); ctx.stroke();
}
function seamLine(ctx, ax, ay, bx, by, u, glow) {
  ctx.strokeStyle = A.seam; ctx.globalAlpha *= 1; ctx.lineWidth = Math.max(1, u * .016); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  if (glow > 0) { const g = ctx.globalAlpha; ctx.globalAlpha = g * glow * .5; ctx.lineWidth = Math.max(2, u * .05); ctx.stroke(); ctx.globalAlpha = g; }
}
// Two-bone reach: the knee between hip (a) and ankle (b), bending forward (+x) for the digitigrade leg's thigh.
function knee(a, b, l1, l2, out, sign) {
  const dx = b.x - a.x, dy = b.y - a.y, d = Math.max(1e-6, Math.min(l1 + l2 - 1e-4, Math.hypot(dx, dy))), c = (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), h = Math.sqrt(Math.max(0, 1 - c * c)) * l1;
  const ux = dx / (Math.hypot(dx, dy) || 1), uy = dy / (Math.hypot(dx, dy) || 1);
  return at(out, a.x + ux * c * l1 - uy * h * sign, a.y + uy * c * l1 + ux * h * sign);
}

// ---------------------------------------------------------------- her body
// (k, b): her feet in pixels; u: pixels a unit (her scaled tile); flip: 1 facing right, -1 left.
export function drawQueenBody(ctx, e, k, b, u, flip, now, { reduce = false, alpha = 1, glow = 1 } = {}) {
  const d = eased(e, now), t = reduce ? 0 : now / 1000, breath = reduce ? 0 : Math.sin(t * 1.6) * .012;
  const moving = e.queenPose === "stalk" || e.queenPose === "lunge", step = moving ? ((Number(e.x) || 0) + (Number(e.y) || 0)) * 3.1 : 0;
  ctx.save(); ctx.translate(k, b); ctx.scale(flip, 1); ctx.globalAlpha *= alpha; ctx.lineJoin = "round"; ctx.lineCap = "round";
  const sh = reduce ? 0 : d.shake, hipY = -(A.hip - d.crouch * .38 + breath - sh) * u, sl = d.lean + sh * QUEEN_FERAL.shake.lean / QUEEN_FERAL.shake.amp; // a slam's impact heaves her body
  at(HIP, -.02 * u, hipY);
  at(CH, HIP.x + Math.sin(sl) * A.torso * u, HIP.y - Math.cos(sl) * A.torso * u);
  const nl = d.lean * .7 + d.head * .35; at(NK, CH.x + Math.sin(nl) * A.neck * u + .05 * u, CH.y - Math.cos(nl) * A.neck * u);
  const hl = d.lean * .5 + d.head; at(HD, NK.x + Math.sin(hl + .35) * .2 * u, NK.y - Math.cos(hl + .35) * .2 * u);
  // the tail, behind everything: from the pelvis back and up, its segments plates on sinew, its blade at the end
  tailPoints(d, u, t, reduce);
  drawTail(ctx, u, d, glow);
  mantle(ctx, u, d, glow);
  // the far leg and arm, darker
  leg(ctx, u, d, -1, step, true);
  at(SH, CH.x - .03 * u, CH.y + .06 * u); arm(ctx, u, d.aF0, d.aF1, true, d, glow);
  // the torso: a ribbed, narrow-waisted body of red sinew under white rib-plates, the spine a row of plates down the back
  torso(ctx, u, d, glow, t);
  leg(ctx, u, d, 1, step + Math.PI, false);
  head(ctx, u, d, glow, t);
  at(SH, CH.x + .04 * u, CH.y + .08 * u); arm(ctx, u, d.aN0, d.aN1, false, d, glow);
  ctx.restore();
}
// The mantle: long tapering porcelain plates layered down her back from the shoulders (a stiff cape), and a train of shorter ones
// trailing behind from the hips toward the ground. Drawn behind the body. Each plate: [top along the torso, length (u), width (u)].
function mantle(ctx, u, d, glow) {
  const ux = CH.x - HIP.x, uy = CH.y - HIP.y, m = Math.hypot(ux, uy) || 1, ax = ux / m, ay = uy / m, bx = ay, by = -ax; // b: toward her back
  const M = A.mantle; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .016);
  const plate = (x0, y0, dx, dy, len, w, shade) => { const ex = x0 + dx * len, ey = y0 + dy * len, px = -dy, py = dx;
    ctx.fillStyle = shade; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .016); ctx.beginPath(); ctx.moveTo(x0 + px * w * .5, y0 + py * w * .5); ctx.quadraticCurveTo(x0 + dx * len * .6 + px * w * .62, y0 + dy * len * .6 + py * w * .62, ex + px * w * .08, ey + py * w * .08);
    ctx.lineTo(ex - px * w * .02, ey - py * w * .02); ctx.quadraticCurveTo(x0 + dx * len * .55 - px * w * .3, y0 + dy * len * .55 - py * w * .3, x0 - px * w * .3, y0 - py * w * .3); ctx.closePath(); ctx.fill(); ctx.stroke(); return [ex, ey]; };
  // the cape: down and a little back, the outer layers longer
  for (let i = M.cape.length - 1; i >= 0; i--) { const [al, len, w] = M.cape[i], x0 = HIP.x + ux * al + bx * .2 * u, y0 = HIP.y + uy * al + by * .2 * u, dx = -ax * .9 + bx * (.34 + i * .08), dy = -ay * .9 + by * (.34 + i * .08), dm = Math.hypot(dx, dy) || 1;
    const [ex, ey] = plate(x0, y0, dx / dm, dy / dm, len * u, w * u, i % 2 ? A.plateShade : A.plate); if (glow > 0 && i === 0) seamLine(ctx, x0 + bx * .01 * u, y0 + by * .01 * u, x0 + (ex - x0) * .5, y0 + (ey - y0) * .5, u, glow * .25); }
  // the train: from the back of the hips, falling behind toward the ground
  for (let i = M.train.length - 1; i >= 0; i--) { const [len, w] = M.train[i], x0 = HIP.x + bx * .1 * u, y0 = HIP.y + by * .1 * u + i * .02 * u, a = .2 + i * .16, dx = -ax * Math.cos(a) + bx * Math.sin(a), dy = -ay * Math.cos(a) + by * Math.sin(a), dm = Math.hypot(dx, dy) || 1;
    plate(x0, y0, dx / dm, dy / dm, len * u * (1 + i * .12), w * u, i % 2 ? A.plate : A.plateShade); }
}
function tailPoints(d, u, t, reduce) {
  const n = A.tail.n, sway = reduce ? 0 : Math.sin(t * 1.3) * .05;
  at(TAIL[0], HIP.x - .1 * u, HIP.y + .04 * u);
  let th = Math.PI - .25 - d.lean * .5; // back and a little down
  for (let i = 1; i <= n; i++) { th += d.curl * (1 + i * .06) + sway * Math.sin(i * .7 + t); const l = A.tail.len * d.reach * u * (1 - i * .025);
    at(TAIL[i], TAIL[i - 1].x + Math.cos(th) * l, Math.min(-.05 * u, TAIL[i - 1].y + Math.sin(th) * l)); } // it lies along the ground, never into it
}
function drawTail(ctx, u, d, glow) {
  const n = A.tail.n;
  for (let i = 0; i < n; i++) { const a = TAIL[i], c = TAIL[i + 1], w = A.tail.w0 * u * (1 - i / (n + 2)), dx = c.x - a.x, dy = c.y - a.y, m = Math.hypot(dx, dy) || 1, nx = -dy / m, ny = dx / m;
    ctx.fillStyle = A.sinew; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .015);
    ctx.beginPath(); ctx.moveTo(a.x + nx * w * .7, a.y + ny * w * .7); ctx.lineTo(c.x + nx * w * .6, c.y + ny * w * .6); ctx.lineTo(c.x - nx * w * .6, c.y - ny * w * .6); ctx.lineTo(a.x - nx * w * .7, a.y - ny * w * .7); ctx.closePath(); ctx.fill(); ctx.stroke();
    // a segment plate: a white shell over the top, its back edge overlapping the next
    ctx.fillStyle = i % 2 ? A.plateShade : A.plate;
    ctx.beginPath(); ctx.moveTo(a.x - nx * w, a.y - ny * w); ctx.quadraticCurveTo((a.x + c.x) / 2 - nx * w * 1.45, (a.y + c.y) / 2 - ny * w * 1.45, c.x - nx * w * .8 + dx * .15, c.y - ny * w * .8 + dy * .15); ctx.lineTo(c.x - nx * w * .1, c.y - ny * w * .1); ctx.lineTo(a.x - nx * w * .2, a.y - ny * w * .2); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (glow > 0 && i % 3 === 1) seamLine(ctx, a.x - nx * w * .3, a.y - ny * w * .3, c.x - nx * w * .3, c.y - ny * w * .3, u, glow); }
  // the blade: a long curved scythe of porcelain along the tail's last line, its edge red
  const a = TAIL[n - 1], c = TAIL[n], dx = c.x - a.x, dy = c.y - a.y, m = Math.hypot(dx, dy) || 1, ux = dx / m, uy = dy / m, nx = -uy, ny = ux, L = .42 * u, W = .11 * u;
  ctx.fillStyle = A.plate; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .018);
  ctx.beginPath(); ctx.moveTo(c.x - nx * W * .5, c.y - ny * W * .5); ctx.quadraticCurveTo(c.x + ux * L * .5 - nx * W * 1.6, c.y + uy * L * .5 - ny * W * 1.6, c.x + ux * L + nx * W * .8, c.y + uy * L + ny * W * .8);
  ctx.quadraticCurveTo(c.x + ux * L * .45 + nx * W * .2, c.y + uy * L * .45 + ny * W * .2, c.x + nx * W * .6, c.y + ny * W * .6); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(1, u * .014); ctx.beginPath(); ctx.moveTo(c.x - nx * W * .3, c.y - ny * W * .3); ctx.quadraticCurveTo(c.x + ux * L * .5 - nx * W * 1.3, c.y + uy * L * .5 - ny * W * 1.3, c.x + ux * L * .96 + nx * W * .7, c.y + uy * L * .96 + ny * W * .7); ctx.stroke();
}
function leg(ctx, u, d, side, phase, far) {
  const wide = d.wide * .14 * u, swing = Math.sin(phase) * .22 * u, lift = Math.max(0, Math.cos(phase)) * .08 * u;
  const fx = side * wide * .5 + (far ? -.06 * u : .04 * u) + swing, fy = -lift;
  at(FT, fx, fy); at(AN, fx - .1 * u, fy - A.cannon * u * .92);
  at(T0, HIP.x + (far ? -.04 : .04) * u, HIP.y + .04 * u);
  knee(T0, AN, A.thigh * u, A.shin * u, KN, -1);
  limb(ctx, T0.x, T0.y, KN.x, KN.y, .115 * u, .07 * u, u, far);
  limb(ctx, KN.x, KN.y, AN.x, AN.y, .068 * u, .04 * u, u, far);
  limb(ctx, AN.x, AN.y, FT.x, FT.y, .035 * u, .025 * u, u, far, false);
  // the foot: three long toes splayed forward, white claws
  ctx.strokeStyle = far ? A.plateDeep : A.plate; ctx.lineWidth = Math.max(1.5, u * .03);
  for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(FT.x, FT.y); ctx.lineTo(FT.x + (.16 + i * .02) * u, FT.y + i * .025 * u + .01 * u); ctx.stroke(); }
  // the knee's spur: a small porcelain spike
  ctx.fillStyle = far ? A.plateDeep : A.plate; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .015);
  ctx.beginPath(); ctx.moveTo(KN.x - .03 * u, KN.y - .02 * u); ctx.lineTo(KN.x + .11 * u, KN.y - .05 * u); ctx.lineTo(KN.x + .02 * u, KN.y + .04 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
}
function arm(ctx, u, a1, a2, far, d, glow) {
  const lean = d.lean, sa = a1 + lean * .3;
  at(EL, SH.x + dirX(sa) * A.upper * u, SH.y + dirY(sa) * A.upper * u);
  const fa = sa + a2; at(WR, EL.x + dirX(fa) * A.fore * u, EL.y + dirY(fa) * A.fore * u);
  limb(ctx, SH.x, SH.y, EL.x, EL.y, .088 * u, .06 * u, u, far);
  limb(ctx, EL.x, EL.y, WR.x, WR.y, .066 * u, .04 * u, u, far);
  // the forearm's blade: a thin porcelain fin along the back of the forearm
  const fx = dirX(fa), fy = dirY(fa);
  ctx.fillStyle = far ? A.plateDeep : A.plate; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .015);
  ctx.beginPath(); ctx.moveTo(EL.x - fy * .04 * u, EL.y + fx * .04 * u); ctx.lineTo(EL.x - fy * .14 * u - fx * .1 * u, EL.y + fx * .14 * u - fy * .1 * u); ctx.lineTo(WR.x - fy * .03 * u, WR.y + fx * .03 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
  if (!far && glow > 0) seamLine(ctx, EL.x, EL.y, WR.x, WR.y, u, glow);
  drawQueenHand(ctx, u, WR.x, WR.y, fa, far ? d.hF : d.hN, far, glow);
  // the shoulder: a rounded pauldron plate
  ctx.fillStyle = far ? A.plateShade : A.plate; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .018);
  ctx.beginPath(); ctx.ellipse(SH.x, SH.y, .13 * u, .09 * u, sa * .5, 0, TAU); ctx.fill(); ctx.stroke();
}
// A clawed hand from the wrist (x, y) along `fa` (0 = down, + = forward), curled by `c` (0..1) toward the palm (the - side: back when
// the arm hangs, down when it reaches forward): the fingers and thumb are segments of red sinew under white plates with a knuckle
// plate at each joint, ending in a hooked white talon with a red seam; curled past H.fist, a porcelain fist closes over the knuckles.
export function drawQueenHand(ctx, u, x, y, fa, c, far, glow) {
  const H = A.hands, cc = Math.max(0, Math.min(1, Number(c) || 0)), px = Math.cos(fa), py = -Math.sin(fa); // p: toward + angle (the back of the hand)
  const kx = x + dirX(fa) * H.palm * u, ky = y + dirY(fa) * H.palm * u, plate = far ? A.plateDeep : A.plate, shade = far ? A.sinewDark : A.sinew;
  const seg = (ax, ay, bx, by, w) => { ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(2, w * u + 2); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    ctx.strokeStyle = shade; ctx.lineWidth = Math.max(1.5, w * u); ctx.stroke(); ctx.strokeStyle = plate; ctx.lineWidth = Math.max(1, w * u * .55); ctx.beginPath(); ctx.moveTo(ax + (bx - ax) * .12, ay + (by - ay) * .12); ctx.lineTo(bx - (bx - ax) * .1, by - (by - ay) * .1); ctx.stroke(); };
  const knuckle = (kx2, ky2, r) => { ctx.fillStyle = plate; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .012); ctx.beginPath(); ctx.arc(kx2, ky2, Math.max(1.2, r * u), 0, TAU); ctx.fill(); ctx.stroke(); };
  const talon = (tx, ty, a, len, w) => { const ex = tx + dirX(a) * len, ey = ty + dirY(a) * len, hx = tx + dirX(a - H.talonBend * .5) * len * .6, hy = ty + dirY(a - H.talonBend * .5) * len * .6, nx = Math.cos(a), ny = -Math.sin(a);
    const tip = a - H.talonBend, tx2 = ex + dirX(tip) * len * .25, ty2 = ey + dirY(tip) * len * .25;
    ctx.fillStyle = far ? A.plateShade : A.shard; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .012);
    ctx.beginPath(); ctx.moveTo(tx + nx * w * .5, ty + ny * w * .5); ctx.quadraticCurveTo(hx + nx * w * .9, hy + ny * w * .9, tx2, ty2); ctx.quadraticCurveTo(hx - nx * w * .1, hy - ny * w * .1, tx - nx * w * .5, ty - ny * w * .5); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (glow > 0 && !far) { ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(1, u * .008); ctx.beginPath(); ctx.moveTo(tx + nx * w * .25, ty + ny * w * .25); ctx.quadraticCurveTo(hx + nx * w * .45, hy + ny * w * .45, ex, ey); ctx.stroke(); } };
  const finger = (sx, sy, a0, scale, w0) => { let a = a0, fx2 = sx, fy2 = sy;
    for (let j = 0; j < H.seg.length; j++) { a -= (j ? H.bend[j] * cc : H.bend[j] * cc + H.rest * (1 - cc)); const ex = fx2 + dirX(a) * H.seg[j] * scale * fold * u, ey = fy2 + dirY(a) * H.seg[j] * scale * fold * u;
      seg(fx2, fy2, ex, ey, H.w[j] * w0); if (j === 1) knuckle(fx2, fy2, H.w[j] * w0 * .42); fx2 = ex; fy2 = ey; }
    talon(fx2, fy2, a - H.rest * .5 - cc * .3, H.talon * scale * u * (1 - cc * .35 - f * .5), H.talonW * w0 * u); };
  const f = Math.max(0, Math.min(1, (cc - H.fist) / (1 - H.fist))), fold = 1 - f * .55; // folded into the fist, the fingers shorten under it
  // the far fingers first, then the palm, the near ones and the thumb over it
  const spread = H.spread * (1 - cc * .85);
  finger(kx + px * H.gap * u, ky + py * H.gap * u, fa + spread, .92, .9);
  // the back of the hand: a porcelain plate over sinew from the wrist to the knuckles
  ctx.fillStyle = shade; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .014);
  ctx.beginPath(); ctx.moveTo(x + px * H.palmW * .35 * u, y + py * H.palmW * .35 * u); ctx.lineTo(kx + px * H.palmW * u, ky + py * H.palmW * u); ctx.lineTo(kx - px * H.palmW * .8 * u, ky - py * H.palmW * .8 * u); ctx.lineTo(x - px * H.palmW * .35 * u, y - py * H.palmW * .35 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = plate; ctx.beginPath(); ctx.moveTo(x + px * H.palmW * .4 * u, y + py * H.palmW * .4 * u); ctx.quadraticCurveTo(kx + px * H.palmW * 1.25 * u - dirX(fa) * .03 * u, ky + py * H.palmW * 1.25 * u - dirY(fa) * .03 * u, kx + px * H.palmW * .9 * u, ky + py * H.palmW * .9 * u); ctx.lineTo(kx - px * H.palmW * .1 * u, ky - py * H.palmW * .1 * u); ctx.lineTo(x, y); ctx.closePath(); ctx.fill(); ctx.stroke();
  finger(kx, ky, fa, 1, 1);
  finger(kx - px * H.gap * u, ky - py * H.gap * u, fa - spread, .88, .9);
  // the fist: past H.fist the fingers are folded under, and a porcelain mass with four knuckle plates reads as a closed fist
  if (f > 0) { const g = ctx.globalAlpha, cx = kx + dirX(fa) * .025 * u - px * .03 * u, cy = ky + dirY(fa) * .025 * u - py * .03 * u, rx = .075 * u, ry = .06 * u;
    ctx.globalAlpha = g * f; ctx.fillStyle = plate; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .016);
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, -fa, 0, TAU); ctx.fill(); ctx.stroke();
    // the knuckle plates: four overlapping porcelain caps along the fist's leading edge
    for (let i = 0; i < 4; i++) { const o = (i - 1.5) * .03 * u, bx = cx + dirX(fa) * rx * .62 + px * o, by = cy + dirY(fa) * rx * .62 + py * o;
      ctx.fillStyle = i % 2 ? (far ? A.plateDeep : A.plateShade) : plate; ctx.beginPath(); ctx.ellipse(bx, by, .026 * u, .02 * u, -fa, 0, TAU); ctx.fill(); ctx.stroke(); }
    // the curled fingers' last joints showing under the fist, a dark line between each
    ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .01);
    for (let i = 0; i < 3; i++) { const o = (i - 1) * .03 * u, bx = cx - px * .03 * u + px * o * .2 + dirX(fa) * o, by = cy - py * .03 * u + py * o * .2 + dirY(fa) * o; ctx.beginPath(); ctx.moveTo(bx - px * .025 * u, by - py * .025 * u); ctx.lineTo(bx - px * .055 * u, by - py * .055 * u); ctx.stroke(); }
    if (glow > 0 && !far) { ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(1, u * .01); ctx.beginPath(); ctx.moveTo(cx - dirX(fa) * rx * .6 - px * .02 * u, cy - dirY(fa) * rx * .6 - py * .02 * u); ctx.lineTo(cx + dirX(fa) * rx * .2 - px * .045 * u, cy + dirY(fa) * rx * .2 - py * .045 * u); ctx.stroke(); }
    ctx.globalAlpha = g; }
  // the thumb: from the palm side near the wrist, opposed to the fingers, curling in over them as the fist closes
  const T = H.thumb, tx = x + dirX(fa) * H.palm * T.at * u - px * H.palmW * .7 * u, ty = y + dirY(fa) * H.palm * T.at * u - py * H.palmW * .7 * u;
  let a = fa - T.out * (1 - cc * .6), fx2 = tx, fy2 = ty;
  for (let j = 0; j < T.len.length; j++) { a += T.bend * cc * (j ? 1 : .5); const ex = fx2 + dirX(a) * T.len[j] * u, ey = fy2 + dirY(a) * T.len[j] * u; seg(fx2, fy2, ex, ey, H.w[j] * .9); if (j) knuckle(fx2, fy2, H.w[j] * .4); fx2 = ex; fy2 = ey; }
  talon(fx2, fy2, a + .3 - cc * .6, H.talon * .7 * u * (1 - cc * .6), H.talonW * .85 * u);
}
function torso(ctx, u, d, glow, t) {
  const ux = CH.x - HIP.x, uy = CH.y - HIP.y, m = Math.hypot(ux, uy) || 1, ax = ux / m, ay = uy / m, nx = -ay, ny = ax; // n: toward her front
  const pt = (along, side) => { TQ.x = HIP.x + ax * along * m + nx * side * u; TQ.y = HIP.y + ay * along * m + ny * side * u; return TQ; };
  // the body's sinew: hips, a narrow waist, a deep chest
  ctx.fillStyle = A.sinew; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .02);
  ctx.beginPath(); let q = pt(0, .17); ctx.moveTo(q.x, q.y); q = pt(.4, .1); ctx.lineTo(q.x, q.y); q = pt(.78, .25); ctx.lineTo(q.x, q.y); q = pt(1.05, .17); ctx.lineTo(q.x, q.y);
  q = pt(1.08, -.1); ctx.lineTo(q.x, q.y); q = pt(.75, -.19); ctx.lineTo(q.x, q.y); q = pt(.42, -.09); ctx.lineTo(q.x, q.y); q = pt(0, -.16); ctx.lineTo(q.x, q.y); ctx.closePath(); ctx.fill(); ctx.stroke();
  // muscle striations
  ctx.strokeStyle = A.sinewLit; ctx.lineWidth = Math.max(1, u * .01);
  for (let i = 0; i < 4; i++) { const a0 = .12 + i * .2; let p = pt(a0, -.06); const x0 = p.x, y0 = p.y; p = pt(a0 + .12, .06); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(p.x, p.y); ctx.stroke(); }
  // the rib-plates: curved white ribs from the spine round the front, the chest's last ones joined into a breastplate
  ctx.fillStyle = A.plate; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .014);
  for (let i = 0; i < 5; i++) { const al = .5 + i * .11, w = .025 + i * .004;
    let p = pt(al, -.13); const x0 = p.x, y0 = p.y; p = pt(al + .07, .05); const x1 = p.x, y1 = p.y; p = pt(al + .02, .2); const x2 = p.x, y2 = p.y;
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x1, y1, x2, y2); ctx.lineWidth = Math.max(2, (w + .01) * u); ctx.strokeStyle = A.outline; ctx.stroke(); ctx.lineWidth = Math.max(1, w * u); ctx.strokeStyle = A.plate; ctx.stroke(); }
  // the cuirass (pass 8, Tim 2026-12-04: "a little bit more busty in the chest"): a sculpted porcelain breastplate, the bust a full
  // rounded form like a statue's armour, its far side a shade behind; a red seam under it, a cold highlight along its upper curve
  cuirass(ctx, u, pt, nx, ny, glow);
  // the pelvis plate
  ctx.beginPath(); q = pt(.05, -.18); ctx.moveTo(q.x, q.y); q = pt(.24, -.06); ctx.lineTo(q.x, q.y); q = pt(.14, .18); ctx.lineTo(q.x, q.y); q = pt(-.08, .13); ctx.lineTo(q.x, q.y); ctx.closePath(); ctx.fill(); ctx.stroke();
  // the spine: a row of segment plates down the back, a red seam between each
  for (let i = 0; i < 7 && glow > 0; i++) { const al = .04 + i * .135, p = pt(al, -.16 - .02 * Math.sin(i)), x = p.x, y = p.y, n2 = pt(al + .07, -.16); seamLine(ctx, x - nx * .02 * u, y - ny * .02 * u, n2.x, n2.y, u, glow * .3); } // the seams first, under the plates
  for (let i = 0; i < 8; i++) { const al = .04 + i * .135, p = pt(al, -.16 - .02 * Math.sin(i));
    ctx.fillStyle = i % 2 ? A.plateShade : A.plate; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .012); ctx.beginPath(); ctx.ellipse(p.x, p.y, .06 * u, .036 * u, Math.atan2(ay, ax), 0, TAU); ctx.fill(); ctx.stroke(); }
  // a dark seam down the front of the waist
  ctx.strokeStyle = A.seamDark; ctx.lineWidth = Math.max(1, u * .012); ctx.beginPath(); q = pt(.2, .07); ctx.moveTo(q.x, q.y); q = pt(.62, .08); ctx.lineTo(q.x, q.y); ctx.stroke();
  // the neck: segmented, its cords of sinew showing between rings of porcelain
  const nx0 = CH.x + nx * .02 * u, ny0 = CH.y + ny * .02 * u;
  limb(ctx, nx0, ny0, NK.x, NK.y, .055 * u, .04 * u, u, false, false);
  for (let i = 1; i <= 3; i++) { const k = i / 4, x = nx0 + (NK.x - nx0) * k, y = ny0 + (NK.y - ny0) * k; ctx.fillStyle = A.plate; ctx.strokeStyle = A.outline; ctx.beginPath(); ctx.ellipse(x, y, .05 * u, .022 * u, Math.atan2(NK.y - ny0, NK.x - nx0) + Math.PI / 2, 0, TAU); ctx.fill(); ctx.stroke(); }
}
const CU = { neck: [1.07, .12], ctl: [1.01, .3], apex: [.9, .317], ctl2: [.79, .326], under: [.75, .17], back: [.79, -.02], top: [1.09, -.05], far: [.035, -.05] };
function cuirass(ctx, u, pt, nx, ny, glow) {
  const P = (a) => { const q = pt(a[0], a[1]); return [q.x, q.y]; };
  const shape = (da, ds) => { const o = (a) => P([a[0] + da, a[1] + ds]); const t = o(CU.top), n = o(CU.neck), c = o(CU.ctl), ap = o(CU.apex), c2 = o(CU.ctl2), un = o(CU.under), bk = o(CU.back);
    ctx.beginPath(); ctx.moveTo(t[0], t[1]); ctx.lineTo(n[0], n[1]); ctx.quadraticCurveTo(c[0], c[1], ap[0], ap[1]); ctx.quadraticCurveTo(c2[0], c2[1], un[0], un[1]); ctx.lineTo(bk[0], bk[1]); ctx.closePath(); };
  ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .018);
  ctx.fillStyle = A.plateShade; shape(CU.far[0], CU.far[1]); ctx.fill(); ctx.stroke(); // the far side, a shade behind
  ctx.fillStyle = A.plate; shape(0, 0); ctx.fill(); ctx.stroke();
  // the underside's shadow and a red seam where the plate meets the sinew
  const un = P(CU.under), ap = P(CU.apex), c2 = P(CU.ctl2);
  ctx.strokeStyle = A.plateDeep; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(ap[0], ap[1]); ctx.quadraticCurveTo(c2[0], c2[1], un[0], un[1]); ctx.stroke();
  if (glow > 0) { const a2 = P([.77, .1]); seamLine(ctx, un[0], un[1], a2[0], a2[1], u, glow * .5); }
  // the highlight: a thin cold line along the upper curve, and a gentle sternum ridge
  const n = P([1.04, .15]), c = P([.99, .3]), h = P([.92, .33]);
  ctx.strokeStyle = "#fffaf4"; ctx.lineWidth = Math.max(1, u * .012); ctx.beginPath(); ctx.moveTo(n[0], n[1]); ctx.quadraticCurveTo(c[0], c[1], h[0], h[1]); ctx.stroke();
  const r0 = P([1.05, .06]), r1 = P([.82, .08]); ctx.strokeStyle = A.plateShade; ctx.lineWidth = Math.max(1, u * .01); ctx.beginPath(); ctx.moveTo(r0[0], r0[1]); ctx.lineTo(r1[0], r1[1]); ctx.stroke();
}
function head(ctx, u, d, glow, t) {
  // the face points along hl (0 = up): an elongated, eyeless porcelain mask, long at the chin; the jaw hinges open for the bite and spit
  const hl = d.lean * .5 + d.head + .9, fx = Math.sin(hl), fy = -Math.cos(hl), sx = -fy, sy = fx; // f: toward the chin; s: across
  const cx = HD.x, cy = HD.y, L = .34 * u, W = .1 * u, jaw = d.jaw;
  // the aureole behind the head: a thin porcelain ring and its rays (the crest), red seams down each ray
  crest(ctx, u, cx - fx * .05 * u, cy - fy * .05 * u, d, glow, t);
  // the skull: from the crown back of the head to the long chin
  ctx.fillStyle = A.plate; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .02);
  ctx.beginPath(); ctx.moveTo(cx - fx * L * .35 + sx * W * .9, cy - fy * L * .35 + sy * W * .9);
  ctx.quadraticCurveTo(cx - fx * L * .5 - sx * W * .2, cy - fy * L * .5 - sy * W * .2, cx - fx * L * .3 - sx * W, cy - fy * L * .3 - sy * W);
  ctx.quadraticCurveTo(cx + fx * L * .3 - sx * W * 1.05, cy + fy * L * .3 - sy * W * 1.05, cx + fx * L * .75 - sx * W * .2, cy + fy * L * .75 - sy * W * .2);
  ctx.lineTo(cx + fx * L * .5 + sx * W * .3, cy + fy * L * .5 + sy * W * .3); ctx.closePath(); ctx.fill(); ctx.stroke();
  // the jaw: a long porcelain plate under the face, parted by `jaw`, a red mouth and pale teeth within
  const ja = jaw * .55, jx = Math.sin(hl + ja), jy = -Math.cos(hl + ja), hx = cx - fx * L * .1 + sx * W * .5, hy = cy - fy * L * .1 + sy * W * .5;
  if (jaw > .05) { ctx.fillStyle = A.sinewDark; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(cx + fx * L * .5 + sx * W * .3, cy + fy * L * .5 + sy * W * .3); ctx.lineTo(hx + jx * L * .62, hy + jy * L * .62); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = A.plate; ctx.lineWidth = Math.max(1, u * .01); for (let i = 1; i < 5; i++) { const k = i / 5, x = hx + (cx + fx * L * .5 + sx * W * .3 - hx) * k, y = hy + (cy + fy * L * .5 + sy * W * .3 - hy) * k; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + jx * .03 * u + sx * .02 * u, y + jy * .03 * u + sy * .02 * u); ctx.stroke(); } }
  ctx.fillStyle = A.plateShade; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .016);
  ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + jx * L * .62 + sx * W * .25, hy + jy * L * .62 + sy * W * .25); ctx.lineTo(hx + jx * L * .58 - sx * W * .1, hy + jy * L * .58 - sy * W * .1); ctx.lineTo(hx - sx * W * .3, hy - sy * W * .3); ctx.closePath(); ctx.fill(); ctx.stroke();
  // no eyes: a smooth brow, a single dark seam from the brow down the face's middle, and a faint red glow under the porcelain there
  ctx.strokeStyle = A.seamDark; ctx.lineWidth = Math.max(1, u * .012); ctx.beginPath(); ctx.moveTo(cx - fx * L * .25 - sx * W * .55, cy - fy * L * .25 - sy * W * .55); ctx.lineTo(cx + fx * L * .45 - sx * W * .45, cy + fy * L * .45 - sy * W * .45); ctx.stroke();
  if (glow > 0) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha *= .35 * glow; ctx.fillStyle = A.seam; ctx.beginPath(); ctx.ellipse(cx - sx * W * .5, cy - sy * W * .5, W * .5, L * .18, hl, 0, TAU); ctx.fill(); ctx.restore(); }
}
function crest(ctx, u, cx, cy, d, glow, t) {
  // the aureole stands up behind the head whatever the head does (tilted only a little with her lean): a cold sun of porcelain blades
  const C = A.crest, tilt = -d.lean * .35 - d.head * .15 - .3, R = C.ring * u;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(tilt);
  // the rays: long thin blades fanned over the top of the ring, the middle one tallest, each with a red seam and a fine spine beside it
  for (let i = 0; i < C.rays; i++) { const k = i / (C.rays - 1) - .5, a = -Math.PI / 2 + k * C.spread, mid = 1 - Math.abs(k) * 2, len = (C.short + (C.long - C.short) * mid * mid) * u, w = (.035 + .02 * mid) * u;
    const ca = Math.cos(a), sa = Math.sin(a), bx = ca * R * .85, by = sa * R * .85, ex = ca * (R + len), ey = sa * (R + len), px = -sa, py = ca;
    ctx.fillStyle = A.plate; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .014);
    ctx.beginPath(); ctx.moveTo(bx + px * w, by + py * w); ctx.quadraticCurveTo((bx + ex) / 2 + px * w * 1.2, (by + ey) / 2 + py * w * 1.2, ex, ey); ctx.quadraticCurveTo((bx + ex) / 2 - px * w * .9, (by + ey) / 2 - py * w * .9, bx - px * w, by - py * w); ctx.closePath(); ctx.fill(); ctx.stroke();
    if (glow > 0) seamLine(ctx, bx, by, bx + (ex - bx) * .45, by + (ey - by) * .45, u, glow * .3); // a short seam at each blade's root: the blades read white
    if (i % 2 === 0 && i > 0 && i < C.rays - 1) { const sx2 = ca * (R + len * .55) + px * w * 1.6, sy2 = sa * (R + len * .55) + py * w * 1.6; ctx.strokeStyle = A.plateShade; ctx.lineWidth = Math.max(1, u * .012); ctx.beginPath(); ctx.moveTo(bx + px * w * 1.4, by + py * w * 1.4); ctx.lineTo(sx2, sy2); ctx.stroke(); } }
  // the ring: a thin open band of porcelain, its gap below, behind the head
  ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(2, u * .06); ctx.beginPath(); ctx.arc(0, 0, R, Math.PI * .72, Math.PI * 2.28); ctx.stroke();
  ctx.strokeStyle = A.plate; ctx.lineWidth = Math.max(1, u * .04); ctx.stroke();
  ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(1, u * .01); ctx.beginPath(); ctx.arc(0, 0, R, Math.PI * .8, Math.PI * 2.2); ctx.stroke();
  ctx.restore();
}

// ---------------------------------------------------------------- her, in the world
export function drawMachineQueen(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  const scale = Math.max(.6, Number(e.scale) || 1), u = s * scale * .72, k = (e.x + ox + .5) * s, b0 = (e.y + oy + .82) * s, flip = e.facingX < 0 ? -1 : 1, reduce = !!(presentation?.reduceMotion || presentation?.safeMode);
  const hide = Math.max(0, Math.min(1, Number(e.queenHide) || 0)), air = Math.max(0, Number(e.queenAir) || 0), fade = e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1;
  const stun = Math.max(0, Math.min(1, Number(e.poiseBreak) || 0)), b = b0 - air * s;
  ctx.save();
  // her shadow: on the ground under her, wider the higher she is
  ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(k, b0, u * (.38 + air * .05), u * .12, 0, 0, TAU); ctx.fill();
  if (e.dead) { drawQueenFallen(ctx, e, k, b0, u, flip); ctx.restore(); return true; }
  if (stun > 0 && !reduce) { const sway = Math.sin(now / 1000 * 7) * .06 * stun; ctx.translate(k, b); ctx.rotate(sway); ctx.translate(-k, -b); }
  const alpha = fade * (1 - hide);
  if (alpha > .02) drawQueenBody(ctx, e, k, b, u, flip, now, { reduce, alpha });
  if (hide > .02 && !reduce) shatterCloud(ctx, k, b - u * 1.2, u, hide, now, e);
  if (e.hitFlash > 0 && alpha > .1) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.4, e.hitFlash * 2) * alpha; ctx.fillStyle = "#fff4ee"; ctx.beginPath(); ctx.ellipse(k, b - u * 1.2, u * .35, u * .9, 0, 0, TAU); ctx.fill(); }
  ctx.restore();
  return true;
}
// Fallen: kneeling, folded, her crest bowed and its seams dark.
function drawQueenFallen(ctx, e, k, b, u, flip) {
  const save = { pose: e.queenPose, hide: e.queenHide };
  e.queenPose = "fistSlam"; drawQueenBody(ctx, e, k, b + u * .18, u, flip, 0, { reduce: true, alpha: .95, glow: 0 }); e.queenPose = save.pose;
}
// The Shatter Step's cloud: porcelain shards and red mist round where she was (or gathers), drawn from a hash of her id (no randomness).
function shatterCloud(ctx, x, y, u, hide, now, e) {
  const t = now / 1000, n = 14, spread = .3 + hide * 1.1;
  ctx.save(); ctx.globalAlpha = Math.min(1, hide * 1.4) * (1 - hide * .5);
  ctx.fillStyle = A.mist + (.25 * hide) + ")"; ctx.beginPath(); ctx.ellipse(x, y, u * .6 * spread, u * 1.1 * spread, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = A.shard; ctx.strokeStyle = A.outline; ctx.lineWidth = 1;
  for (let i = 0; i < n; i++) { const a = i * 2.39996 + t * (.6 + (i % 3) * .2), r = u * spread * (.35 + (i % 5) * .14), px = x + Math.cos(a) * r * .7, py = y + Math.sin(a) * r * 1.2, sz = u * (.05 + (i % 4) * .015);
    ctx.save(); ctx.translate(px, py); ctx.rotate(a * 1.7); ctx.beginPath(); ctx.moveTo(-sz, 0); ctx.lineTo(0, -sz * .6); ctx.lineTo(sz * 1.2, sz * .2); ctx.lineTo(0, sz * .5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore(); }
  ctx.restore();
}

// ---------------------------------------------------------------- her ground: streaks, flying streaks, acid, rings, bursts
export function drawQueenGround(ctx, e, s, now = 0, { quiet = false, capture = false } = {}) {
  const F = e?.queenFx; if (!F) return false; const t = quiet ? 0 : now / 1000;
  const gx = (x) => (x + .5) * s, gy = (y) => (y + .62) * s;
  ctx.save(); ctx.lineCap = "round";
  // acid pools: a pale rim and a bubbling green-yellow heart, shrinking at the end of their life
  for (const q of F.pools) { if (!q.on) continue; const r = q.r * poolShrink(q) * s, x = gx(q.x), y = gy(q.y), k = q.t / (q.life || 1);
    ctx.globalAlpha = Math.max(0, Math.min(1, (1 - k) * 2.5)); ctx.fillStyle = A.acidDeep; ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.acid; ctx.beginPath(); ctx.ellipse(x, y, r * .82, r * .44, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = A.acidFoam; for (let i = 0; i < 4; i++) { const a = i * 1.7 + q.x, ph = (t * 1.3 + i * .27) % 1, bx = x + Math.cos(a) * r * .5, by = y + Math.sin(a) * r * .25; ctx.globalAlpha = Math.max(0, (1 - ph) * (1 - k)); ctx.beginPath(); ctx.arc(bx, by, s * .05 * (.4 + ph), 0, TAU); ctx.fill(); } }
  ctx.globalAlpha = 1;
  // shockwave rings: a white crest with a red edge
  for (const q of F.rings) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y), r = q.r * s, k = q.r / (q.max || 1);
    ctx.globalAlpha = 1 - k * .6; ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(3, q.width * s * 1.1); ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, TAU); ctx.stroke();
    ctx.strokeStyle = A.plate; ctx.lineWidth = Math.max(1.5, q.width * s * .45); ctx.stroke(); }
  ctx.globalAlpha = 1;
  // the Shatter Step's BELOW: red cracks in the ground where she will come up
  if (!e.dead && e.queenPose === "emerge" && !(e.queenAir > .05) && e.queenHide > .5) { const x = gx(e.x), y = gy(e.y), R = QUEEN.blink.below.r * s;
    ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(1.5, s * .05); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU + .3; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * R * .55, y + Math.sin(a) * R * .3); ctx.lineTo(x + Math.cos(a + .25) * R * .85, y + Math.sin(a + .25) * R * .47); ctx.stroke(); } }
  if (!capture) {
    // hanging streaks: torn lines of light, white at the core, red at the edges, flickering as they fade
    for (const q of F.streaks) { if (!q.on) continue; const k = q.t / (q.life || 1), fl = quiet ? 1 : .85 + .15 * Math.sin(t * 30 + q.x0);
      const ax = gx(q.x0), ay = gy(q.y0) - s * .45, bx = gx(q.x1), by = gy(q.y1) - s * .45;
      ctx.globalAlpha = Math.max(0, 1 - k * k) * fl; ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(3, q.r * s * 1.2); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo((ax + bx) / 2 + s * .08, (ay + by) / 2 - s * .06); ctx.lineTo(bx, by); ctx.stroke();
      ctx.strokeStyle = A.seamHot; ctx.lineWidth = Math.max(1.5, q.r * s * .4); ctx.stroke(); }
    // flying streaks: a crescent of light across its flight
    for (const q of F.shards) { if (!q.on) continue; const m = Math.hypot(q.vx, q.vy) || 1, ux = q.vx / m, uy = q.vy / m, x = gx(q.x), y = gy(q.y) - s * .45, h = q.half * s;
      ctx.globalAlpha = 1; ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(3, q.r * s); ctx.beginPath(); ctx.moveTo(x - uy * h - ux * s * .15, y + ux * h - uy * s * .15); ctx.quadraticCurveTo(x + ux * s * .2, y + uy * s * .2, x + uy * h - ux * s * .15, y - ux * h - uy * s * .15); ctx.stroke();
      ctx.strokeStyle = A.seamHot; ctx.lineWidth = Math.max(1.5, q.r * s * .35); ctx.stroke(); }
    // acid globs in flight: an arc from her mouth to the marked spot (the spot itself is marked while they fly)
    for (const q of F.globs) { if (!q.on) continue; const tx = gx(q.tx), ty = gy(q.ty);
      ctx.globalAlpha = .55; ctx.fillStyle = QUEEN_DANGER.fill; ctx.strokeStyle = QUEEN_DANGER.edge; ctx.lineWidth = Math.max(1.5, s * .04); ctx.beginPath(); ctx.ellipse(tx, ty, q.r * s, q.r * s * .55, 0, 0, TAU); ctx.fill(); ctx.stroke();
      if (q.delay > 0) continue; const k = Math.min(1, q.t / (q.total || 1)), x = gx(q.fx + (q.tx - q.fx) * k), y = gy(q.fy + (q.ty - q.fy) * k) - s * (1.6 * (1 - k) + Math.sin(Math.PI * k) * 1.4);
      ctx.globalAlpha = 1; ctx.fillStyle = A.acid; ctx.strokeStyle = A.acidDeep; ctx.beginPath(); ctx.arc(x, y, s * .13, 0, TAU); ctx.fill(); ctx.stroke(); }
    // bursts: impacts, the shatter and the gathering, acid splashes, the bite
    for (const q of F.bursts) { if (!q.on) continue; const k = q.t / (q.total || 1), x = gx(q.x), y = gy(q.y), r = q.r * s * (.4 + .8 * k);
      ctx.globalAlpha = Math.max(0, 1 - k);
      if (q.kind === 3) { ctx.fillStyle = A.acid; for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, d = r * (.6 + .4 * k); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .55 - s * .3 * Math.sin(Math.PI * k), s * .07, 0, TAU); ctx.fill(); } continue; }
      if (q.kind === 1 || q.kind === 2) { const inward = q.kind === 2, kk = inward ? 1 - k : k; ctx.fillStyle = A.shard; for (let i = 0; i < 10; i++) { const a = i * 2.4, d = q.r * s * (.2 + 1.1 * kk); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .55 - s * (1 - kk) * .8, s * .05, 0, TAU); ctx.fill(); }
        ctx.fillStyle = A.mist + (.35 * (1 - k)) + ")"; ctx.beginPath(); ctx.ellipse(x, y - s * .4, r, r * .7, 0, 0, TAU); ctx.fill(); continue; }
      if (q.kind === 4) { ctx.fillStyle = A.seam; ctx.beginPath(); ctx.arc(x, y - s * .9, s * .25 * (1 - k), 0, TAU); ctx.fill(); continue; }
      ctx.strokeStyle = A.plate; ctx.lineWidth = Math.max(2, s * .08 * (1 - k)); ctx.beginPath(); ctx.ellipse(x, y, r, r * .55, 0, 0, TAU); ctx.stroke();
      ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(1, s * .04 * (1 - k)); ctx.stroke(); }
  }
  ctx.restore(); return true;
}

// ---------------------------------------------------------------- the thralls
// Their bodies by class, each white plates on red sinew with glowing seams; brighter seams and more plates with each tier.
export const THRALL_ART = Object.freeze({
  small: { h: .5, len: .62 }, medium: { h: .78, len: .7 }, large: { h: 1.12, len: .82 }, warden: { h: 1.22, len: .86 },
});
const TP = P(), TQ2 = P();
export function drawThrallBody(ctx, e, k, b, u, flip, now, { reduce = false, alpha = 1, tier = 0 } = {}) {
  const cls = e.thrall || "medium", L = thrallLook(e), t = reduce ? 0 : now / 1000, glow = L.glow, plates = L.plates, a = e.thrallAct;
  const tele = a?.on && a.phase === "warn", strike = a?.on && a.phase !== "warn";
  const crouch = tele ? .18 : strike ? .1 : 0, step = ((Number(e.x) || 0) + (Number(e.y) || 0)) * 4;
  ctx.save(); ctx.translate(k, b); ctx.scale(flip, 1); ctx.globalAlpha *= alpha; ctx.lineJoin = "round"; ctx.lineCap = "round";
  if (cls === "small") smallThrall(ctx, u, t, step, crouch, glow, plates);
  else if (cls === "medium") mediumThrall(ctx, u, t, step, crouch, glow, plates, strike);
  else largeThrall(ctx, u, t, step, crouch, glow, plates, strike, cls === "warden");
  ctx.restore();
}
function legLine(ctx, x0, y0, x1, y1, x2, y2, u, w) { ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(2, w * u + 2); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke(); ctx.strokeStyle = A.sinew; ctx.lineWidth = Math.max(1, w * u); ctx.stroke(); ctx.fillStyle = A.plate; ctx.beginPath(); ctx.arc(x1, y1, w * u * .7, 0, TAU); ctx.fill(); }
function plateShell(ctx, cx, cy, rx, ry, rot, u, shade) { ctx.fillStyle = shade ? A.plateShade : A.plate; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, rot, Math.PI, TAU); ctx.closePath(); ctx.fill(); ctx.stroke(); }
function glowSeam(ctx, x0, y0, x1, y1, u, glow) { ctx.save(); ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha *= glow; ctx.lineWidth = Math.max(2, u * .07); ctx.stroke(); ctx.restore(); }
// SMALL: a low skittering crawler on six thin legs, a domed shell of plates, a blunt eyeless head with a single crest spine.
function smallThrall(ctx, u, t, step, crouch, glow, plates) {
  const h = (.24 - crouch * .5) * u, bob = Math.sin(step * 2) * .015 * u;
  for (let i = 0; i < 3; i++) for (const side of [-1, 1]) { const px = (-.18 + i * .16) * u, ph = step * 2 + i * 2.1 + (side > 0 ? Math.PI : 0), lift = Math.max(0, Math.sin(ph)) * .05 * u;
    legLine(ctx, px, -h + bob, px + (.1 + side * .03) * u, -h - .1 * u, px + (.18 + Math.cos(ph) * .06) * u * (side > 0 ? 1 : .7), -lift, u, .035); }
  ctx.fillStyle = A.sinew; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.ellipse(0, -h + bob, .3 * u, .12 * u, 0, 0, TAU); ctx.fill(); ctx.stroke();
  for (let i = 0; i < 3 + plates; i++) { const x = (-.22 + i * .44 / (2 + plates)) * u; plateShell(ctx, x, -h + bob - .02 * u, .11 * u, .12 * u, 0, u, i % 2); }
  glowSeam(ctx, -.25 * u, -h + bob, .22 * u, -h + bob, u, glow);
  // the head
  ctx.fillStyle = A.plate; ctx.strokeStyle = A.outline; ctx.beginPath(); ctx.moveTo(.26 * u, -h + bob - .07 * u); ctx.lineTo(.46 * u, -h + bob + .01 * u); ctx.lineTo(.27 * u, -h + bob + .07 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = A.plate; ctx.lineWidth = Math.max(1.5, u * .03); ctx.beginPath(); ctx.moveTo(.28 * u, -h + bob - .06 * u); ctx.lineTo(.2 * u, -h + bob - .26 * u); ctx.stroke();
}
// MEDIUM: a hunched, long-armed hunter on two digitigrade legs: a plated back like a row of shields, a long eyeless head.
function mediumThrall(ctx, u, t, step, crouch, glow, plates, strike) {
  const hip = (.42 - crouch) * u, sw = Math.sin(step) * .1 * u;
  for (const side of [-1, 1]) { const f = side * sw; legLine(ctx, -.05 * u, -hip, .08 * u + f * .5, -hip * .5, -.04 * u + f, -.12 * u, u, .05); legLine(ctx, -.04 * u + f, -.12 * u, -.02 * u + f, 0, .1 * u + f, 0, u, .035); }
  const cx = .12 * u, cy = -hip - .2 * u;
  ctx.fillStyle = A.sinew; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.ellipse(cx, cy, .26 * u, .15 * u, -.4, 0, TAU); ctx.fill(); ctx.stroke();
  for (let i = 0; i < 4 + plates; i++) { const k = i / (3 + plates), x = cx - .22 * u + k * .4 * u, y = cy - .06 * u - Math.sin(k * Math.PI) * .07 * u + k * -.1 * u; plateShell(ctx, x, y, .1 * u, .1 * u, -.4, u, i % 2); }
  glowSeam(ctx, cx - .2 * u, cy + .02 * u, cx + .2 * u, cy - .12 * u, u, glow);
  // the arms: long, reaching to the ground, claws forward (a rake swings them high)
  const ra = strike ? -1.2 : .3; for (const side of [0, 1]) { const sx = cx + .12 * u, sy = cy - .02 * u, ex = sx + Math.sin(ra + side * .3) * .25 * u, ey = sy + Math.cos(ra + side * .3) * .22 * u, hx = ex + Math.sin(ra * .5 + .9) * .25 * u, hy = ey + Math.cos(ra * .5 + .9) * .22 * u;
    legLine(ctx, sx, sy, ex, ey, hx, hy, u, .04); ctx.strokeStyle = A.plate; ctx.lineWidth = Math.max(1.2, u * .022); for (let c = -1; c <= 1; c++) { ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + .1 * u, hy + (c * .04 + .04) * u); ctx.stroke(); } }
  // the head: a long smooth wedge, a red slit
  const hx = cx + .26 * u, hy = cy - .1 * u; ctx.fillStyle = A.plate; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .02);
  ctx.beginPath(); ctx.moveTo(hx - .05 * u, hy - .07 * u); ctx.quadraticCurveTo(hx + .18 * u, hy - .06 * u, hx + .28 * u, hy + .04 * u); ctx.lineTo(hx - .02 * u, hy + .07 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
  glowSeam(ctx, hx + .02 * u, hy + .03 * u, hx + .22 * u, hy + .04 * u, u, glow * .8);
  for (let i = 0; i < 3; i++) { ctx.strokeStyle = A.plate; ctx.lineWidth = Math.max(1.2, u * .025); ctx.beginPath(); ctx.moveTo(hx - .03 * u, hy - .05 * u); ctx.lineTo(hx - (.08 + i * .05) * u, hy - (.2 + i * .03) * u); ctx.stroke(); }
}
// LARGE (and WARDEN): an upright brute, heavy shoulder plates over red muscle, fists like hammers; the warden wears a small aureole.
function largeThrall(ctx, u, t, step, crouch, glow, plates, strike, warden) {
  const hip = (.5 - crouch * .8) * u, sw = Math.sin(step * .8) * .08 * u;
  for (const side of [-1, 1]) { const f = side * sw; legLine(ctx, side * .08 * u, -hip, side * .1 * u + f * .4, -hip * .5, side * .08 * u + f, 0, u, .1); ctx.fillStyle = A.plate; ctx.strokeStyle = A.outline; ctx.beginPath(); ctx.ellipse(side * .08 * u + f + .04 * u, -.02 * u, .1 * u, .04 * u, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  const cy = -hip - .32 * u;
  ctx.fillStyle = A.sinew; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(1, u * .02);
  ctx.beginPath(); ctx.moveTo(-.18 * u, -hip); ctx.lineTo(.18 * u, -hip); ctx.lineTo(.32 * u, cy - .12 * u); ctx.lineTo(-.3 * u, cy - .12 * u); ctx.closePath(); ctx.fill(); ctx.stroke();
  // ribs and the belly's plates
  for (let i = 0; i < 3 + Math.min(2, plates); i++) { const y = -hip - .07 * u - i * .09 * u; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(2, u * .045); ctx.beginPath(); ctx.moveTo(-.15 * u, y); ctx.quadraticCurveTo(0, y + .05 * u, .17 * u, y); ctx.stroke(); ctx.strokeStyle = A.plate; ctx.lineWidth = Math.max(1, u * .028); ctx.stroke(); }
  glowSeam(ctx, 0, -hip, .02 * u, cy - .05 * u, u, glow);
  // the arms: hanging, fists like hammers; raised overhead for a slam
  const up = strike ? 2.7 : .15;
  for (const side of [-1, 1]) { const sx = side * .3 * u, sy = cy - .05 * u, ex = sx + Math.sin(up) * .3 * u * (side > 0 ? 1 : .8), ey = sy + Math.cos(up) * .3 * u, fx = ex + Math.sin(up * .8) * .28 * u, fy = ey + Math.cos(up * .8) * .28 * u;
    legLine(ctx, sx, sy, ex, ey, fx, fy, u, .09); ctx.fillStyle = A.plate; ctx.strokeStyle = A.outline; ctx.beginPath(); ctx.arc(fx, fy, .1 * u, 0, TAU); ctx.fill(); ctx.stroke(); glowSeam(ctx, fx - .06 * u, fy, fx + .06 * u, fy, u, glow * .7); }
  // the shoulder plates: great curved pauldrons, more with each tier
  for (const side of [-1, 1]) for (let i = 0; i < 1 + Math.min(3, plates); i++) plateShell(ctx, side * (.27 - i * .04) * u, cy - (.06 + i * .07) * u, .17 * u, .12 * u, side * .3, u, i % 2);
  // the head: small, low between the shoulders, a smooth eyeless dome with a red seam
  ctx.fillStyle = A.plate; ctx.strokeStyle = A.outline; ctx.beginPath(); ctx.ellipse(.04 * u, cy - .2 * u, .11 * u, .13 * u, 0, 0, TAU); ctx.fill(); ctx.stroke(); glowSeam(ctx, .04 * u, cy - .3 * u, .08 * u, cy - .1 * u, u, glow * .7);
  if (warden) { ctx.save(); ctx.translate(.02 * u, cy - .24 * u); for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i / 6 - .5) * 2.2, l = (i === 3 ? .34 : .22) * u; ctx.strokeStyle = A.outline; ctx.lineWidth = Math.max(2, u * .05); ctx.beginPath(); ctx.moveTo(Math.cos(a) * .14 * u, Math.sin(a) * .14 * u); ctx.lineTo(Math.cos(a) * (.14 * u + l), Math.sin(a) * (.14 * u + l)); ctx.stroke(); ctx.strokeStyle = A.plate; ctx.lineWidth = Math.max(1, u * .03); ctx.stroke(); }
    ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(1, u * .02); ctx.beginPath(); ctx.arc(0, 0, .14 * u, Math.PI * .8, Math.PI * 2.2); ctx.stroke(); ctx.restore(); }
}
// A thrall in the world: true when it was drawn (its change has passed THRALL.convert.swap); else the source creature is drawn as ever.
export function drawThrall(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  if (!e?.thrall || (Number(e.thrallConv) || 0) < THRALL.convert.swap && Number.isFinite(Number(e.thrallConv))) return false;
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), cls = e.thrall, H = THRALL_ART[cls] || THRALL_ART.medium, scale = Math.max(.6, Number(e.scale) || 1), u = s * Math.max(.75, Math.min(1.7, scale)) * (cls === "small" ? .95 : 1), k = (e.x + ox + .5) * s, b = (e.y + oy + .82) * s, flip = e.facingX < 0 ? -1 : 1;
  ctx.save(); ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.beginPath(); ctx.ellipse(k, b, u * H.len * .45, u * .1, 0, 0, TAU); ctx.fill();
  drawThrallBody(ctx, e, k, b, u, flip, now, { reduce, alpha: e.dead ? .6 : 1 });
  if (e.hitFlash > 0) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.4, e.hitFlash * 2); ctx.fillStyle = "#fff4ee"; ctx.beginPath(); ctx.ellipse(k, b - u * H.h * .5, u * H.len * .5, u * H.h * .5, 0, 0, TAU); ctx.fill(); }
  ctx.restore(); return true;
}
// The shudder while it changes (added to its drawn offset; nothing while still or with reduced motion).
export function thrallShudder(e, now, quiet = false) { const c = Number(e?.thrallConv); if (!e?.thrall || !(c < 1) || quiet) return 0; return Math.sin(now / 22 + (e.x || 0) * 7) * .045 * (1 - Math.abs(c - .5)); }
// The change, drawn over the creature: porcelain plates closing in from round it, red light running into its seams, a pale flash at the
// swap. Also the class moves' marks and a Quake's ring. Drawn after the creatures (their overlay pass).
export function drawThrallOverlays(ctx, enemies, s, now, visible = null, quiet = false, capture = false) { // capture: Close View's floor (only the marks and rings: the change is its own there)
  for (const e of enemies) { if (!e.thrall || e.dead || visible && !visible(e)) continue;
    const c = Number(e.thrallConv), x = (e.x + .5) * s, gy = (e.y + .62) * s, H = THRALL_ART[e.thrall] || THRALL_ART.medium, scale = Math.max(.75, Math.min(1.7, Number(e.scale) || 1)), hh = s * scale * H.h, ww = s * scale * H.len * .6;
    if (c < 1) { if (capture) continue; const k = Math.max(0, Math.min(1, c)), n = 8;
      ctx.save(); ctx.lineJoin = "round";
      // the plates: eight shards closing from a ring round it onto its body
      for (let i = 0; i < n; i++) { const a = i / n * TAU + (quiet ? 0 : now / 700), r = (1 - k) * 1.1 + .2, px = x + Math.cos(a) * ww * r, py = gy - hh * .5 + Math.sin(a) * hh * .6 * r, sz = s * (.08 + .06 * k);
        ctx.globalAlpha = Math.min(1, k * 3) * (k < THRALL.convert.swap ? 1 : (1 - k) * 2.5); ctx.fillStyle = A.plate; ctx.strokeStyle = A.outline; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(px - Math.cos(a) * sz, py - Math.sin(a) * sz); ctx.lineTo(px + Math.sin(a) * sz * .6, py - Math.cos(a) * sz * .6); ctx.lineTo(px + Math.cos(a) * sz * .8, py + Math.sin(a) * sz * .8); ctx.lineTo(px - Math.sin(a) * sz * .6, py + Math.cos(a) * sz * .6); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      // red light running into the seams: lines climbing the body as it changes
      ctx.globalCompositeOperation = "lighter"; ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(1.5, s * .05);
      for (let i = 0; i < 3; i++) { const sx = x + (i - 1) * ww * .35; ctx.globalAlpha = .7 * Math.min(1, k * 2); ctx.beginPath(); ctx.moveTo(sx, gy); ctx.lineTo(sx + (i - 1) * s * .05, gy - hh * Math.min(1, k * 1.3)); ctx.stroke(); }
      // the swap's flash
      const f = 1 - Math.min(1, Math.abs(k - THRALL.convert.swap) / .12); if (f > 0) { ctx.globalAlpha = f * .6; ctx.fillStyle = A.seamHot; ctx.beginPath(); ctx.ellipse(x, gy - hh * .5, ww * 1.1, hh * .7, 0, 0, TAU); ctx.fill(); }
      ctx.restore(); continue; }
    const a = e.thrallAct, M = a && THRALL.moves[e.thrall];
    if (a?.on && a.phase === "warn" && M) { ctx.save(); ctx.fillStyle = QUEEN_DANGER.fill; ctx.strokeStyle = QUEEN_DANGER.edge; ctx.lineWidth = Math.max(1.5, s * .04);
      const ex = (e.x + .5) * s, ey = (e.y + .62) * s, body = Math.max(.28, Number(e.bodyRadius) || .38);
      if (M.id === "thrallPounce") { const L = (M.len + body) * s, W = M.width * s; ctx.beginPath(); ctx.moveTo(ex - a.ay * W, ey + a.ax * W * .55); ctx.lineTo(ex + a.ax * L - a.ay * W, ey + (a.ay * L + a.ax * W) * .55); ctx.lineTo(ex + a.ax * L + a.ay * W, ey + (a.ay * L - a.ax * W) * .55); ctx.lineTo(ex + a.ay * W, ey - a.ax * W * .55); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      else if (M.id === "thrallRake") { const R = (M.reach + body) * s, a0 = Math.atan2(a.ay, a.ax), h = M.arc * Math.PI / 360; ctx.beginPath(); ctx.moveTo(ex, ey); for (let i = 0; i <= 12; i++) { const an = a0 - h + 2 * h * i / 12; ctx.lineTo(ex + Math.cos(an) * R, ey + Math.sin(an) * R * .55); } ctx.closePath(); ctx.fill(); ctx.stroke(); }
      else { const R = M.r * s, cx = (a.x + .5) * s, cy = (a.y + .62) * s; ctx.beginPath(); ctx.ellipse(cx, cy, R, R * .55, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.globalAlpha = .5; ctx.beginPath(); ctx.ellipse(cx, cy, R * (1 - Math.max(0, a.t) / M.warn), R * .55 * (1 - Math.max(0, a.t) / M.warn), 0, 0, TAU); ctx.fillStyle = QUEEN_DANGER.fillStrong; ctx.fill(); }
      ctx.restore(); }
    if (a?.ringOn && M) { const cx = (a.x + .5) * s, cy = (a.y + .62) * s, R = a.ring * s; ctx.save(); ctx.strokeStyle = A.seam; ctx.lineWidth = Math.max(3, M.width * s); ctx.globalAlpha = 1 - a.ring / M.ring * .6; ctx.beginPath(); ctx.ellipse(cx, cy, R, R * .55, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = A.plate; ctx.lineWidth = Math.max(1.5, M.width * s * .4); ctx.stroke(); ctx.restore(); }
  }
}
export const QUEEN_ART_MOVES = Object.keys(QUEEN_ATTACKS);
