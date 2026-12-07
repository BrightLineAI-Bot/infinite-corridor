// The Sun Titan in Standard View (Tim, 2026-12-06): a proud golden lion, red at its mane's roots, its spine and its tail's burning tuft,
// and where its head should be a blinding solar orb: a white-hot core, a corona of flares that is its mane, a faint penumbra round it, no
// face to read. The orb brightens as it charges (e.sunGlow). Come out of its dark it is void-touched for a while: black shading and smoke
// over the gold. Its pride (the lionesses) share the body, smaller, with an ember for a head and the void on them always.
// Its ground: fires, fang marks in the air, launched bite marks, small suns, standing crescents, eruptions' warning glows and bursts; its
// darkness over everything (drawSunDark); the Nova Lion's flame from the Wayfarer; the HUD's void icon.
// Pure drawing: it reads the pose contract (sun-titan.ts) and the pools, keeps no state, and allocates nothing per frame beyond canvas calls
// (a few gradients). The outline is one seamless silhouette: every part's outline is stroked first, then every part is filled over it.
import { SUN, SUN_ECHO, sunHeading, sunDarkLevel, sunVoidStacks } from "./sun-titan.ts";
import { CRIPPLE } from "./cripple.ts";

const TAU = Math.PI * 2;
// Tim's colours: mostly golden yellow, red accents; the orb white-gold; void black-violet.
export const SUN_ART = Object.freeze({
  gold: "#eab53a", goldLight: "#f8d36e", goldDeep: "#c9861f", goldFar: "#b8791d", belly: "#fbe3a2", outline: "#3b1606",
  red: "#c4261c", redDeep: "#8e1410", ember: "#ff7a1c", flame: "#ffb02e", flameHot: "#fff1b0",
  core: "#fffdf0", orb: "#ffe680", coronaGold: "#ffcf3a", coronaRed: "#e8401c", penumbra: "rgba(255,190,70,",
  voidInk: "rgba(14,6,22,", voidSmoke: "rgba(30,14,44,", voidRim: "#7a3cff",
  dark: "rgba(5,3,9,", darkEdge: "rgba(40,18,70,",
});
const A = SUN_ART;
// Its drawn shape (presentation only; tiles at the Titan's own scale as a world beast, 1.89: 1.4 × the boss form's 1.35; `u` the drawing's
// unit at that scale, in tiles; `lioness` hers at her own scale). `len` the body, `legs` their length, `depth` the chest's,
// `orb` the head's radius, `flares` the corona's count and reach, `tail` its sweep, `ruff` the neck flares.
export const SUN_SHAPE = Object.freeze({ base: 1.89, u: .8, lioness: .58, len: 2.5, legs: 1.0, depth: .9, waist: .62, haunch: .8, orb: .44, flares: 18, reach: .72, ruff: 7, tail: 1.5, stride: 9, lift: .16, smoke: 7, breathBlobs: 12 });
const S = SUN_SHAPE;
// The poses' body offsets (tiles; facing right): head forward/up, body drop, front and back leg spread, tail raise. Read by sunPoseAt.
export const SUN_POSES = Object.freeze({
  rest: Object.freeze({ hx: 0, hy: 0, drop: 0, front: 0, back: 0, tail: 0, head: 1 }),
  crouch: Object.freeze({ hx: -.1, hy: .25, drop: .32, front: .25, back: -.15, tail: .4, head: 1 }),
  biteWind: Object.freeze({ hx: -.35, hy: -.1, drop: .2, front: .2, back: -.1, tail: .3, head: 1 }),
  bite: Object.freeze({ hx: .45, hy: .45, drop: .1, front: .45, back: -.35, tail: -.2, head: 1.05 }),
  fangWind: Object.freeze({ hx: -.25, hy: -.35, drop: .05, front: 0, back: 0, tail: .2, head: 1.05 }),
  fang: Object.freeze({ hx: .35, hy: .1, drop: 0, front: .25, back: -.1, tail: 0, head: 1.1 }),
  orbsWind: Object.freeze({ hx: -.05, hy: -.55, drop: -.05, front: -.1, back: .05, tail: .3, head: 1.25 }),
  orbs: Object.freeze({ hx: .1, hy: -.45, drop: 0, front: 0, back: 0, tail: .2, head: 1.3 }),
  lashWind: Object.freeze({ hx: -.15, hy: .1, drop: .15, front: .1, back: -.1, tail: 1, head: 1 }),
  lash: Object.freeze({ hx: .1, hy: 0, drop: .05, front: .15, back: -.15, tail: -1, head: 1 }),
  breathWind: Object.freeze({ hx: -.2, hy: -.2, drop: .1, front: .05, back: 0, tail: .3, head: 1.2 }),
  breath: Object.freeze({ hx: .3, hy: .25, drop: .15, front: .25, back: -.1, tail: .1, head: 1.15 }),
  cometWind: Object.freeze({ hx: .1, hy: .35, drop: .38, front: .3, back: -.25, tail: .6, head: 1.2 }),
  comet: Object.freeze({ hx: .45, hy: .2, drop: .2, front: .6, back: -.6, tail: -.4, head: 1.2 }),
  pounceWind: Object.freeze({ hx: .05, hy: .4, drop: .45, front: .2, back: -.05, tail: .8, head: 1 }),
  pounce: Object.freeze({ hx: .45, hy: -.1, drop: -.05, front: .75, back: -.7, tail: -.5, head: 1.1 }),
  land: Object.freeze({ hx: .2, hy: .35, drop: .3, front: .45, back: -.4, tail: .5, head: 1.1 }),
  darkWind: Object.freeze({ hx: 0, hy: .3, drop: .15, front: .1, back: 0, tail: -.3, head: .8 }),
  vanish: Object.freeze({ hx: 0, hy: .35, drop: .25, front: .1, back: 0, tail: -.4, head: .6 }),
  emerge: Object.freeze({ hx: .15, hy: -.4, drop: -.1, front: .1, back: 0, tail: .7, head: 1.25 }),
  eruptWind: Object.freeze({ hx: -.1, hy: -.5, drop: 0, front: -.05, back: .05, tail: .5, head: 1.2 }),
  plunge: Object.freeze({ hx: .55, hy: 1.15, drop: .3, front: .35, back: -.2, tail: .9, head: 1.15 }),
  hop: Object.freeze({ hx: .25, hy: -.15, drop: -.05, front: .55, back: -.55, tail: .6, head: 1 }),
  recover: Object.freeze({ hx: 0, hy: .1, drop: .08, front: .05, back: 0, tail: .1, head: 1 }),
});
// The pose of a lioness, from her attack's phase (she has no pose contract of her own).
const LIONESS_POSE = (e) => { const s = e.pack; if (!s?.attack) return "rest"; if (s.phase === "windup") return s.attack === "leapSlam" ? "pounceWind" : "biteWind"; return s.attack === "leapSlam" ? "pounce" : "bite"; };

// ---------------------------------------------------------------- the body
// Module-level scratch (nothing allocated per draw): the pose blended, the joints.
const P = { hx: 0, hy: 0, drop: 0, front: 0, back: 0, tail: 0, head: 1 };
function poseOf(name) { return SUN_POSES[name] || SUN_POSES.rest; }
function blendPose(e, lioness) { const q = poseOf(lioness ? LIONESS_POSE(e) : (e.sunPose || "rest")); for (const k in P) P[k] = q[k]; return P; }
const J = { sx: 0, sy: 0, hx: 0, hy: 0, cx: 0, cy: 0 }; // shoulder, hip, chest top (local, tiles)
// A limb: hip or shoulder (x, y) to the paw, bent at the knee; `swing` its angle (radians), `bend` the knee's.
// Drawn as a muscled upper leg (a wide stroke to the knee), the slimmer lower leg and a broad paw; `grow` widens every part (the outline).
function limb(ctx, x, y, len, swing, bend, u, w, grow, col) {
  const kx = x + Math.sin(swing) * len * .5, ky = y + Math.cos(swing) * len * .5, px = kx + Math.sin(swing + bend) * len * .5, py = ky + Math.cos(swing + bend) * len * .5;
  ctx.strokeStyle = col; ctx.fillStyle = col;
  ctx.lineWidth = w * .78 + grow; ctx.beginPath(); ctx.moveTo(kx * u, ky * u); ctx.lineTo(px * u, py * u); ctx.stroke();
  ctx.lineWidth = w * 1.45 + grow; ctx.beginPath(); ctx.moveTo(x * u, (y - .12) * u); ctx.lineTo((x + (kx - x) * .55) * u, (y + (ky - y) * .55) * u); ctx.stroke();
  ctx.lineWidth = w * 1.05 + grow; ctx.beginPath(); ctx.moveTo((x + (kx - x) * .5) * u, (y + (ky - y) * .5) * u); ctx.lineTo(kx * u, ky * u); ctx.stroke();
  ctx.beginPath(); ctx.ellipse((px + .07) * u, (py - .02) * u, w * .8 + grow / 2, w * .45 + grow / 2, 0, 0, TAU); ctx.fill();
}
// The torso: a deep chest, a tucked waist, a round haunch (local tiles; facing right; y up negative).
function torsoPath(ctx, u, top, drop) {
  const L = S.len / 2, t = top + drop;
  ctx.moveTo(-L * u, (t + .15) * u);
  ctx.bezierCurveTo(-L * u, (t - .42) * u, (-L * .5) * u, (t - .48) * u, 0, (t - .44) * u); // the back, over the haunch
  ctx.bezierCurveTo((L * .4) * u, (t - .46) * u, (L * .8) * u, (t - .78) * u, (L * 1.05) * u, (t - .3) * u); // the withers, high, up to the neck
  ctx.bezierCurveTo((L * 1.12) * u, (t + .25) * u, (L * .9) * u, (t + S.depth - .1) * u, (L * .6) * u, (t + S.depth - .12) * u); // the chest
  ctx.bezierCurveTo((L * .2) * u, (t + S.depth - .05) * u, (-L * .1) * u, (t + S.waist) * u, (-L * .45) * u, (t + S.haunch - .05) * u); // the belly, tucked
  ctx.bezierCurveTo((-L * .85) * u, (t + S.haunch + .05) * u, (-L * 1.05) * u, (t + .55) * u, -L * u, (t + .15) * u); // the haunch
  ctx.closePath();
}
// The neck: from the withers up to where the orb sits.
function neckPath(ctx, u, top, drop, hx, hy) {
  const L = S.len / 2, t = top + drop, nx = L * 1.05 + .3 + hx, ny = t - .65 + hy;
  ctx.moveTo((L * .55) * u, (t - .3) * u); ctx.quadraticCurveTo((L * .95) * u, (t - .75) * u, nx * u, (ny - .15) * u);
  ctx.lineTo((nx + .2) * u, (ny + .3) * u); ctx.quadraticCurveTo((L * 1.1) * u, (t + .35) * u, (L * .75) * u, (t + .45) * u); ctx.closePath();
  J.hx = nx + .12; J.hy = ny;
}
// The tail: a curve from the rump; `raise` (-1 swept forward low .. 1 coiled high).
const T = { x: 0, y: 0 };
function tailPath(ctx, u, top, drop, raise, sway) {
  const L = S.len / 2, t = top + drop, x0 = -L * .95, y0 = t - .05, tl = S.tail;
  const mx = x0 - tl * .55, my = y0 + .5 - raise * .5 + sway * .1, ex = x0 - tl * (.85 - Math.max(0, -raise) * .4) + Math.max(0, -raise) * tl * 1.2, ey = y0 - .25 - raise * .75 + sway * .15;
  ctx.moveTo(x0 * u, y0 * u); ctx.quadraticCurveTo(mx * u, my * u, ex * u, ey * u); T.x = ex; T.y = ey;
}
// Draws the lion (or a lioness). Returns true.
export function drawSunTitan(ctx, e, s, now, ox = 0, oy = 0, presentation = null) {
  if (e.sunHidden && !e.dead) return true; // in its dark: nothing but the dark (drawSunDark)
  const reduce = !!(presentation?.reduceMotion || presentation?.safeMode), lioness = e.kind !== "sunTitan";
  const fade = e.fleeFade != null ? Math.max(0, Math.min(1, e.fleeFade)) : 1, dead = !!e.dead, t = reduce ? 0 : now / 1000;
  const scale = lioness ? (Number(e.scale) || 1) * S.lioness : (Number(e.scale) || S.base) / S.base, u = s * scale * S.u, f = (e.facingX ?? 1) < 0 ? -1 : 1;
  const air = (Number(e.sunAir) || 0) * s, gx = (e.x + .5 + ox) * s, gy = (e.y + .72 + oy) * s, comet = lioness ? 0 : Math.max(0, Math.min(1, Number(e.sunComet) || 0));
  const voidK = lioness ? .75 : e.sunVoidMax > 0 ? Math.max(0, Math.min(1, (Number(e.sunVoid) || 0) / e.sunVoidMax * 1.6)) : 0;
  const glow = lioness ? .35 : Math.max(0, Math.min(1.2, Number(e.sunGlow) || 0)), stun = Math.max(0, Math.min(1, Number(e.poiseBreak) || 0));
  // its shadow on the ground (stays down while it leaps)
  ctx.save(); ctx.globalAlpha = .28 * fade * (1 - comet * .5); ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(gx, gy, S.len * .62 * u / Math.max(1, 1 + air / s * .25), .3 * u, 0, 0, TAU); ctx.fill(); ctx.restore();
  if (comet > 0) drawComet(ctx, e, gx, gy - air - 1.4 * u, u, comet, t, fade);
  if (comet >= .98) return true;
  const pose = blendPose(e, lioness), move = Math.max(0, Math.min(1, Number(e.sunMove) || 0)), stride = reduce ? 0 : Math.sin(t * S.stride * (.6 + .6 * move)) * move;
  const breathe = reduce ? 0 : Math.sin(t * 2.1) * .03, top = -(S.legs + S.depth) - breathe, drop = dead ? .9 : pose.drop, sway = reduce ? 0 : Math.sin(t * 1.7);
  ctx.save(); ctx.translate(gx, gy - air); if (stun > 0 && !reduce && !dead) ctx.rotate(Math.sin(t * 7) * .05 * stun);
  if (!lioness && e.sunTwist && !reduce) ctx.rotate(e.sunTwist * .35 * f);
  ctx.scale(f, 1); ctx.globalAlpha = fade * (1 - comet);
  const L = S.len / 2, lj = S.legs, tBody = top + drop, shY = tBody + .35, hipY = tBody + .4, bentFront = pose.front, bentBack = pose.back;
  const lw = .24 * u, ow = Math.max(2, u * .07);
  // the limbs' swings: far pair (darker, behind), near pair; a walking stride when it moves, the pose's spread otherwise
  const far = (grow, col) => { limb(ctx, L * .62, shY, lj * (dead ? .7 : 1), bentFront * .9 - stride * .45, dead ? 1.2 : -.25 - bentFront * .2, u, lw, grow, col); limb(ctx, -L * .7, hipY, lj, bentBack * .9 + stride * .45, dead ? -1.2 : .45 + Math.max(0, -bentBack) * .3, u, lw, grow, col); };
  const near = (grow, col) => { limb(ctx, L * .5, shY, lj * (dead ? .7 : 1), bentFront - stride * -.45, dead ? 1.1 : -.2 - bentFront * .25, u, lw, grow, col); limb(ctx, -L * .8, hipY, lj, bentBack + stride * -.45, dead ? -1.1 : .5 + Math.max(0, -bentBack) * .3, u, lw, grow, col); };
  ctx.lineCap = "round"; ctx.lineJoin = "round";
  // 1. the outline: every part stroked wide in the outline colour
  far(ow * 2, A.outline); near(ow * 2, A.outline);
  ctx.strokeStyle = A.outline; ctx.fillStyle = A.outline;
  ctx.beginPath(); tailPath(ctx, u, top, drop, pose.tail + (Number(e.sunTail) || 0) * -1.6, sway); ctx.lineWidth = .16 * u + ow * 2; ctx.stroke();
  ctx.beginPath(); torsoPath(ctx, u, top, drop); ctx.lineWidth = ow * 2; ctx.stroke(); ctx.fill();
  ctx.beginPath(); neckPath(ctx, u, top, drop, pose.hx, pose.hy); ctx.stroke(); ctx.fill();
  // 2. the fills, back to front: far legs, tail, body, neck, near legs
  far(0, A.goldFar);
  ctx.beginPath(); tailPath(ctx, u, top, drop, pose.tail + (Number(e.sunTail) || 0) * -1.6, sway); ctx.lineWidth = .16 * u; ctx.strokeStyle = A.gold; ctx.stroke();
  ctx.fillStyle = A.gold; ctx.beginPath(); torsoPath(ctx, u, top, drop); ctx.fill();
  ctx.beginPath(); neckPath(ctx, u, top, drop, pose.hx, pose.hy); ctx.fill();
  near(0, A.gold);
  // the near legs' red paws and their shade (the lower leg a deeper gold)
  ctx.globalAlpha = fade * (1 - comet) * .8; near(-lw * .62, A.goldDeep); ctx.globalAlpha = fade * (1 - comet);
  // shading inside the silhouette: the belly's light, the back's depth, the red along the spine and the flank's flame marks
  ctx.save(); ctx.beginPath(); torsoPath(ctx, u, top, drop); ctx.clip();
  ctx.fillStyle = A.belly; ctx.globalAlpha *= .55; ctx.beginPath(); ctx.ellipse(L * .15 * u, (tBody + S.depth * .78) * u, L * .8 * u, .2 * u, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = fade * (1 - comet) * .5; ctx.fillStyle = A.goldDeep; ctx.beginPath(); ctx.ellipse(-L * .55 * u, (tBody + .25) * u, L * .5 * u, .45 * u, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = fade * (1 - comet) * .85; ctx.strokeStyle = A.red; ctx.lineWidth = .09 * u; ctx.beginPath(); ctx.moveTo(-L * .95 * u, (tBody - .3) * u); ctx.bezierCurveTo(-L * .4 * u, (tBody - .5) * u, L * .4 * u, (tBody - .42) * u, L * .95 * u, (tBody - .55) * u); ctx.stroke();
  ctx.fillStyle = A.red; for (let i = 0; i < 3; i++) { const x = (-L * .2 + i * .34) * u, y = (tBody - .2 + i * .04) * u, h = (.42 - i * .06) * u; // flame licks up the flank
    ctx.beginPath(); ctx.moveTo(x - .09 * u, y + h); ctx.quadraticCurveTo(x - .1 * u, y + h * .3, x - .02 * u, y); ctx.quadraticCurveTo(x + .03 * u, y + h * .45, x + .09 * u, y + h); ctx.closePath(); ctx.fill(); }
  if (voidK > 0) { const g = ctx.createLinearGradient(0, (tBody - .6) * u, 0, (tBody + S.depth) * u); g.addColorStop(0, A.voidInk + (.85 * voidK) + ")"); g.addColorStop(1, A.voidInk + (.25 * voidK) + ")");
    ctx.globalAlpha = fade * (1 - comet); ctx.fillStyle = g; ctx.fillRect(-L * 1.3 * u, (tBody - 1) * u, L * 2.6 * u, (S.depth + 1.2) * u); }
  ctx.restore();
  // the tail's burning tuft
  ctx.beginPath(); tailPath(ctx, u, top, drop, pose.tail + (Number(e.sunTail) || 0) * -1.6, sway);
  flameTuft(ctx, T.x * u, T.y * u, (lioness ? .22 : .32) * u, t, dead ? .3 : 1);
  // void smoke rising off the back
  if (voidK > 0 && !reduce) smoke(ctx, u, tBody, t, voidK * fade, e.id);
  ctx.restore();
  // the head: the solar orb (drawn unflipped, but placed by the flipped neck)
  const hxWorld = gx + f * J.hx * u, hyWorld = gy - air + J.hy * u;
  drawOrb(ctx, hxWorld, hyWorld, u, lioness ? .55 : 1, dead ? 0 : glow * pose.head, t, fade * (1 - comet), voidK, dead, lioness, reduce);
  if (!lioness && !dead && e.sunPose === "breath") drawBreathStream(ctx, e, hxWorld, hyWorld, s, t, fade);
  if (e.hitFlash > 0 && !dead) { ctx.save(); ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = Math.min(.35, e.hitFlash * 2) * fade; ctx.fillStyle = "#fff6ea"; ctx.beginPath(); ctx.ellipse(gx, gy - air - (S.legs + .4) * u, S.len * .55 * u, .55 * u, 0, 0, TAU); ctx.fill(); ctx.restore(); }
  return true;
}
// A burning tuft: red outer lobes, gold within, a hot core; flickering.
function flameTuft(ctx, x, y, r, t, k) {
  ctx.save(); ctx.globalCompositeOperation = "source-over";
  const lobes = 5;
  for (const [col, sc] of [[A.redDeep, 1.15], [A.red, 1], [A.ember, .78], [A.flame, .58], [A.flameHot, .32]]) {
    ctx.fillStyle = col; ctx.beginPath();
    for (let i = 0; i <= lobes * 2; i++) { const a = -Math.PI / 2 + (i / (lobes * 2) - .5) * Math.PI * 1.5, fl = i % 2 ? .55 : 1 + .25 * Math.sin(t * 13 + i * 1.7), rr = r * sc * fl * k;
      const X = x + Math.cos(a) * rr * .8, Y = y + Math.sin(a) * rr * (i % 2 ? 1 : 1.6) - r * .2; if (i) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
    ctx.closePath(); ctx.fill(); }
  ctx.restore();
}
// Void smoke: `S.smoke` puffs rising off its back, looping.
function smoke(ctx, u, tBody, t, k, id) {
  const seed = (typeof id === "number" ? id : String(id).length) * .37;
  for (let i = 0; i < S.smoke; i++) { const ph = (t * .45 + i / S.smoke + seed) % 1, x = (-S.len * .45 + (i / (S.smoke - 1)) * S.len * .9 + Math.sin(t * 1.3 + i) * .1) * u, y = (tBody - .3 - ph * 1.2) * u, r = (.14 + ph * .22) * u;
    ctx.globalAlpha = k * (1 - ph) * .75; ctx.fillStyle = A.voidSmoke + "1)"; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
}
// The orb: its penumbra (a faint halo), the corona of flares (its mane: gold and red, longer as it charges), the white-hot core. No face.
function drawOrb(ctx, x, y, u, size, glow, t, alpha, voidK, dead, lioness, reduce) {
  if (!(alpha > 0)) return;
  const r = S.orb * u * size * (dead ? .7 : 1 + .1 * glow + (reduce ? 0 : .03 * Math.sin(t * 6))), reach = S.reach * u * size * (.75 + .55 * glow);
  ctx.save();
  if (dead) { ctx.globalAlpha = alpha; ctx.fillStyle = A.outline; ctx.beginPath(); ctx.arc(x, y, r * 1.08, 0, TAU); ctx.fill(); ctx.fillStyle = A.redDeep; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = A.ember; ctx.globalAlpha = alpha * .6; ctx.beginPath(); ctx.arc(x - r * .2, y - r * .2, r * .5, 0, TAU); ctx.fill(); ctx.restore(); return; }
  // the penumbra
  const pen = ctx.createRadialGradient(x, y, r * .8, x, y, r + reach * 2.2); pen.addColorStop(0, A.penumbra + (.45 * alpha * (.5 + .5 * glow)) + ")"); pen.addColorStop(1, A.penumbra + "0)");
  ctx.fillStyle = pen; ctx.beginPath(); ctx.arc(x, y, r + reach * 2.2, 0, TAU); ctx.fill();
  if (voidK > 0) { ctx.globalAlpha = alpha * voidK * .7; ctx.strokeStyle = A.voidRim; ctx.lineWidth = Math.max(2, u * .08); ctx.beginPath(); ctx.arc(x, y, r + reach * .9, 0, TAU); ctx.stroke(); }
  // the corona: flares in two rings (red behind, gold in front), each a curved flame, slowly turning
  const n = lioness ? 8 : S.flares, spin = reduce ? 0 : t * .25;
  for (const ring of [0, 1]) { ctx.fillStyle = ring ? A.coronaGold : A.coronaRed; ctx.globalAlpha = alpha;
    for (let i = 0; i < n; i++) { const a = spin * (ring ? 1 : -.7) + (i + ring * .5) / n * TAU, len = (r + reach * (ring ? .8 : 1.05) * (.75 + .35 * Math.sin(t * 5 + i * 2.3 + ring))) , w = r * (ring ? .32 : .42), bend = .35 * Math.sin(t * 3 + i);
      const bx = x + Math.cos(a) * r * .8, by = y + Math.sin(a) * r * .8, tx = x + Math.cos(a + bend * .3) * len, ty = y + Math.sin(a + bend * .3) * len, px = -Math.sin(a) * w, py = Math.cos(a) * w;
      ctx.beginPath(); ctx.moveTo(bx + px, by + py); ctx.quadraticCurveTo(x + Math.cos(a + bend * .5) * len * .7 + px * .3, y + Math.sin(a + bend * .5) * len * .7 + py * .3, tx, ty); ctx.quadraticCurveTo(x + Math.cos(a - bend * .2) * len * .6 - px * .4, y + Math.sin(a - bend * .2) * len * .6 - py * .4, bx - px, by - py); ctx.closePath(); ctx.fill(); } }
  // the core: an outline ring (one silhouette with the body below), then white-hot, blinding as it charges
  ctx.globalAlpha = alpha; ctx.fillStyle = A.outline; ctx.beginPath(); ctx.arc(x, y, r * 1.06, 0, TAU); ctx.fill();
  const core = ctx.createRadialGradient(x - r * .2, y - r * .2, r * .1, x, y, r); core.addColorStop(0, A.core); core.addColorStop(.55, A.orb); core.addColorStop(1, voidK > .3 ? "#d08a20" : A.coronaGold);
  ctx.fillStyle = core; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  if (glow > .7) { ctx.globalCompositeOperation = "lighter"; ctx.globalAlpha = alpha * Math.min(1, (glow - .7) * 2.2); const b = ctx.createRadialGradient(x, y, 0, x, y, r * 2.4); b.addColorStop(0, "rgba(255,255,240,.95)"); b.addColorStop(1, "rgba(255,240,180,0)"); ctx.fillStyle = b; ctx.beginPath(); ctx.arc(x, y, r * 2.4, 0, TAU); ctx.fill(); }
  ctx.restore();
}
// The comet: a blazing head along its heading with a long tail behind.
function drawComet(ctx, e, x, y, u, k, t, fade) {
  const h = sunHeading(e), a = Math.atan2(h.y, h.x), len = 3.2 * u;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = fade * k;
  const g = ctx.createLinearGradient(-len, 0, u * .6, 0); g.addColorStop(0, "rgba(255,90,20,0)"); g.addColorStop(.6, "rgba(255,150,40,.75)"); g.addColorStop(1, "rgba(255,250,220,1)");
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(u * .75, 0); ctx.quadraticCurveTo(0, -u * .75, -len, -u * .12); ctx.lineTo(-len, u * .12); ctx.quadraticCurveTo(0, u * .75, u * .75, 0); ctx.fill();
  ctx.fillStyle = A.red; ctx.globalAlpha = fade * k * .7; for (let i = 0; i < 5; i++) { const ph = (t * 3 + i / 5) % 1; ctx.beginPath(); ctx.arc(-len * ph, Math.sin(i * 2.1 + t * 9) * u * .35 * ph, u * .1 * (1 - ph), 0, TAU); ctx.fill(); }
  ctx.globalAlpha = fade * k; ctx.fillStyle = A.core; ctx.beginPath(); ctx.arc(u * .2, 0, u * .42, 0, TAU); ctx.fill();
  ctx.restore();
}
// The flamethrower's stream from the orb along its heading (world space; SUN.breath.length), flickering blobs.
function drawBreathStream(ctx, e, x, y, s, t, fade) {
  const h = sunHeading(e), len = SUN.breath.length * s, half = SUN.breath.arc * Math.PI / 360;
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < S.breathBlobs; i++) { const ph = ((t * 2.4 + i / S.breathBlobs) % 1), d = ph * len, w = Math.tan(half) * d * .9 + s * .15, off = Math.sin(i * 2.7 + t * 11) * w * .5;
    const px = x + h.x * d - h.y * off, py = y + h.y * d * .7 + h.x * off * .7 + ph * s * .5; ctx.globalAlpha = fade * (1 - ph) * .85;
    ctx.fillStyle = ph < .25 ? A.flameHot : ph < .6 ? A.flame : A.red; ctx.beginPath(); ctx.arc(px, py, w * .55 + s * .1, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ---------------------------------------------------------------- its ground and air
// Fires, fang marks, bite marks in flight, suns, crescents, eruptions, bursts. `capture`: Close View's floor (only what lies on the ground).
export function drawSunGround(ctx, e, s, now = 0, { quiet = false, capture = false } = {}) {
  const F = e?.sunFx; if (!F) return false; const t = quiet ? 0 : now / 1000;
  const gx = (x) => (x + .5) * s, gy = (y) => (y + .72) * s;
  ctx.save(); ctx.lineCap = "round";
  // fires on the ground: a scorched ring, flickering tongues
  for (const q of F.flames) { if (!q.on) continue; const k = q.t / (q.life || 1), x = gx(q.x), y = gy(q.y), r = q.r * s, a = Math.max(0, Math.min(1, (1 - k) * 3)) * Math.min(1, q.t * 6);
    ctx.globalAlpha = a * .6; ctx.fillStyle = "#3a1208"; ctx.beginPath(); ctx.ellipse(x, y, r, r * .5, 0, 0, TAU); ctx.fill();
    ctx.globalAlpha = a * .85; ctx.fillStyle = A.red; ctx.beginPath(); ctx.ellipse(x, y, r * .85, r * .4, 0, 0, TAU); ctx.fill();
    if (!capture) for (let i = 0; i < 4; i++) { const ph = (t * 1.6 + i * .27 + q.x * .13) % 1, ox = Math.cos(i * 1.9 + q.y) * r * .45, h = s * (.25 + .35 * (1 - ph)) * (q.kind ? .8 : 1);
      ctx.globalAlpha = a * (1 - ph * .6); ctx.fillStyle = i % 2 ? A.flame : A.ember; ctx.beginPath(); ctx.moveTo(x + ox - s * .1, y); ctx.quadraticCurveTo(x + ox - s * .05, y - h * .6, x + ox + Math.sin(t * 9 + i) * s * .05, y - h); ctx.quadraticCurveTo(x + ox + s * .07, y - h * .5, x + ox + s * .1, y); ctx.closePath(); ctx.fill(); } }
  // the eruptions' warning glows (on the ground): growing, pulsing; then the burst
  for (const q of F.erupts) { if (!q.on || !q.armed) continue; const x = gx(q.x), y = gy(q.y), r = q.r * s;
    if (q.t < q.warn) { const k = q.t / q.warn; ctx.globalAlpha = .3 + .5 * k; ctx.fillStyle = "rgba(255,120,30,.35)"; ctx.beginPath(); ctx.ellipse(x, y, r * (.35 + .65 * k), r * .5 * (.35 + .65 * k), 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = A.flame; ctx.lineWidth = Math.max(2, s * .06); ctx.globalAlpha = .55 + .45 * Math.sin(t * 22); ctx.beginPath(); ctx.ellipse(x, y, r, r * .5, 0, 0, TAU); ctx.stroke(); continue; }
    if (capture) continue; const k = Math.min(1, (q.t - q.warn) / (q.live || .3)); ctx.globalAlpha = 1 - k * .7;
    const g = ctx.createLinearGradient(x, y, x, y - s * 3); g.addColorStop(0, A.flameHot); g.addColorStop(.5, A.flame); g.addColorStop(1, "rgba(200,40,20,0)"); ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(x - r * .8, y); ctx.quadraticCurveTo(x - r * .3, y - s * 2 * (.5 + k), x, y - s * 3 * (.6 + .4 * k)); ctx.quadraticCurveTo(x + r * .3, y - s * 2 * (.5 + k), x + r * .8, y); ctx.closePath(); ctx.fill(); }
  if (!capture) {
    // fang marks in the air: curved slashes at head height, gold-white with a red edge; faint until they arm
    for (const q of F.fangs) { if (!q.on) continue; const k = q.t / (q.life || 1), armed = q.t >= SUN.bite.arm, ax = gx(q.x0), ay = gy(q.y0) - s * 1.1, bx = gx(q.x1), by = gy(q.y1) - s * 1.1;
      ctx.globalAlpha = (armed ? 1 : .45) * Math.max(0, 1 - k * k) * (q.spent ? .5 : 1); ctx.strokeStyle = A.red; ctx.lineWidth = Math.max(3, q.r * s * 1.3); ctx.beginPath(); ctx.moveTo(ax, ay); ctx.quadraticCurveTo((ax + bx) / 2 + s * .15, (ay + by) / 2 + s * .2, bx, by); ctx.stroke();
      ctx.strokeStyle = A.flameHot; ctx.lineWidth = Math.max(1.5, q.r * s * .5); ctx.stroke(); }
    // a launched bite mark: two arcs of glowing fangs closing on each other
    for (const q of F.shots) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y) - s * 1, a = Math.atan2(q.vy, q.vx), r = q.r * s * 1.4;
      ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.globalAlpha = .45; ctx.fillStyle = A.flame; ctx.beginPath(); ctx.ellipse(-r * .8, 0, r * 1.4, r * .5, 0, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      for (const sd of [-1, 1]) { ctx.strokeStyle = A.red; ctx.lineWidth = Math.max(2, s * .08); ctx.beginPath(); ctx.arc(0, sd * r * .15, r, sd < 0 ? Math.PI * 1.1 : Math.PI * .15, sd < 0 ? Math.PI * 1.85 : Math.PI * .9); ctx.stroke();
        ctx.fillStyle = A.flameHot; for (let i = 0; i < 4; i++) { const b = (sd < 0 ? Math.PI * 1.2 : Math.PI * .25) + i * .17 * Math.PI, fx = Math.cos(b) * r, fy = sd * r * .15 + Math.sin(b) * r; ctx.beginPath(); ctx.moveTo(fx - s * .04, fy); ctx.lineTo(fx * .7, fy * .7 - sd * s * .02); ctx.lineTo(fx + s * .04, fy); ctx.closePath(); ctx.fill(); } }
      ctx.restore(); }
    // small suns, their little coronas turning
    for (const q of F.orbs) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y) - s * .9, r = q.r * s;
      ctx.globalAlpha = .35; ctx.fillStyle = "#000"; ctx.beginPath(); ctx.ellipse(gx(q.x), gy(q.y), r * .8, r * .3, 0, 0, TAU); ctx.fill();
      ctx.globalAlpha = 1; ctx.fillStyle = A.coronaRed; for (let i = 0; i < 6; i++) { const a = i / 6 * TAU + t * 3; ctx.beginPath(); ctx.moveTo(x + Math.cos(a + .35) * r, y + Math.sin(a + .35) * r); ctx.lineTo(x + Math.cos(a) * r * 1.7, y + Math.sin(a) * r * 1.7); ctx.lineTo(x + Math.cos(a - .35) * r, y + Math.sin(a - .35) * r); ctx.fill(); }
      ctx.fillStyle = A.outline; ctx.beginPath(); ctx.arc(x, y, r * 1.06, 0, TAU); ctx.fill(); ctx.fillStyle = A.orb; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = A.core; ctx.beginPath(); ctx.arc(x - r * .2, y - r * .2, r * .5, 0, TAU); ctx.fill(); }
    // crescent shockwaves: standing up out of the ground (rising), running outward
    for (const q of F.waves) { if (!q.on) continue; const x = gx(q.x), y = gy(q.y), rise = q.rise > 0 ? 1 - q.rise / SUN.pounce.rise : 1, h = s * 1.5 * rise, w = q.r * s * 2.2, a = Math.atan2(q.dy, q.dx), px = -Math.sin(a), py = Math.cos(a) * .5;
      ctx.globalAlpha = .9; ctx.fillStyle = A.flame; ctx.strokeStyle = A.red; ctx.lineWidth = Math.max(1.5, s * .05);
      ctx.beginPath(); ctx.moveTo(x - px * w, y - py * w); ctx.quadraticCurveTo(x + Math.cos(a) * s * .35, y + Math.sin(a) * s * .2 - h * 1.25, x + px * w, y + py * w); ctx.quadraticCurveTo(x + Math.cos(a) * s * .1, y - h * .55, x - px * w, y - py * w); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    for (const q of F.bursts) { if (!q.on) continue; const k = q.t / (q.total || 1), x = gx(q.x), y = gy(q.y), r = q.r * s * (.4 + .8 * k); ctx.globalAlpha = Math.max(0, 1 - k);
      if (q.kind === 4) { ctx.fillStyle = A.voidSmoke + ".8)"; for (let i = 0; i < 9; i++) { const a = i * 2.4, d = r * (.3 + .9 * k); ctx.beginPath(); ctx.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * .5 - s * .6 * k, s * .22 * (1 - k * .5), 0, TAU); ctx.fill(); }
        ctx.strokeStyle = A.flameHot; ctx.lineWidth = Math.max(2, s * .1 * (1 - k)); ctx.beginPath(); ctx.ellipse(x, y - s * .5, r, r * .55, 0, 0, TAU); ctx.stroke(); continue; }
      ctx.strokeStyle = q.kind === 1 ? A.flameHot : q.kind === 3 ? A.goldLight : A.flame; ctx.lineWidth = Math.max(2, s * .09 * (1 - k)); ctx.beginPath(); ctx.ellipse(x, y - (q.kind === 1 ? s * .9 : 0), r, r * .55, 0, 0, TAU); ctx.stroke(); }
  }
  ctx.restore(); return true;
}
// Its darkness, over everything (the Wayfarer, creatures and the Titan itself): a near-opaque zone with a ragged, crawling edge.
export function drawSunDark(ctx, e, s, now = 0, { quiet = false } = {}) {
  const D = e?.sunFx?.dark, k = sunDarkLevel(D); if (!(k > 0)) return false;
  const t = quiet ? 0 : now / 1000, x = (D.x + .5) * s, y = (D.y + .6) * s, r = D.r * Math.max(.05, D.grow) * s, n = 28;
  ctx.save();
  ctx.globalAlpha = k * .55; ctx.fillStyle = A.darkEdge + "1)"; ctx.beginPath();
  for (let i = 0; i <= n; i++) { const a = i / n * TAU, rr = r * (1.08 + .06 * Math.sin(a * 5 + t * 1.3) + .04 * Math.sin(a * 9 - t * 2.1)); if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .72); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .72); }
  ctx.fill();
  ctx.globalAlpha = k * SUN.dark.opacity; ctx.fillStyle = A.dark + "1)"; ctx.beginPath();
  for (let i = 0; i <= n; i++) { const a = i / n * TAU, rr = r * (1 + .05 * Math.sin(a * 6 - t * 1.6) + .03 * Math.sin(a * 11 + t)); if (i) ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .72); else ctx.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr * .72); }
  ctx.fill(); ctx.restore(); return true;
}
// The Nova Lion (its Echo): a cone of flame from the Wayfarer along the pour's aim.
export function drawNovaFlame(ctx, q, s, now = 0, quiet = false) {
  if (!q) return false; const t = quiet ? 0 : now / 1000, x = q.x * s, y = q.y * s + s * .1, len = SUN_ECHO.length * s, half = SUN_ECHO.arc * Math.PI / 360;
  ctx.save(); ctx.globalCompositeOperation = "lighter";
  for (let i = 0; i < 10; i++) { const ph = (t * 2.8 + i / 10) % 1, d = ph * len, w = Math.tan(half) * d * .85 + s * .1, off = Math.sin(i * 2.3 + t * 12) * w * .5;
    ctx.globalAlpha = (1 - ph) * .8; ctx.fillStyle = ph < .3 ? A.flameHot : ph < .65 ? A.flame : A.red; ctx.beginPath(); ctx.arc(x + q.ax * d - q.ay * off, y + q.ay * d + q.ax * off, w * .5 + s * .08, 0, TAU); ctx.fill(); }
  ctx.restore(); return true;
}
// The HUD's void icon: a dark sun with its stacks, the ring its time left.
export function drawSunVoidIcon(ctx, x, y, s, save, now = 0, quiet = false) {
  const n = sunVoidStacks(save); if (!(n > 0)) return false; const c = save.sunTitan.cripple, r = s * .26, k = Math.max(0, Math.min(1, (Number(c?.left) || 0) / CRIPPLE.duration)), pulse = quiet ? 1 : .94 + .06 * Math.sin(now / 150);
  ctx.save(); ctx.lineWidth = Math.max(2, r * .28); ctx.strokeStyle = "rgba(0,0,0,.5)"; ctx.beginPath(); ctx.arc(x, y, r * 1.3, 0, TAU); ctx.stroke();
  ctx.strokeStyle = A.voidRim; ctx.beginPath(); ctx.arc(x, y, r * 1.3, -Math.PI / 2, -Math.PI / 2 + TAU * k); ctx.stroke();
  ctx.fillStyle = A.coronaRed; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ctx.beginPath(); ctx.moveTo(x + Math.cos(a + .3) * r * .7, y + Math.sin(a + .3) * r * .7); ctx.lineTo(x + Math.cos(a) * r * 1.05 * pulse, y + Math.sin(a) * r * 1.05 * pulse); ctx.lineTo(x + Math.cos(a - .3) * r * .7, y + Math.sin(a - .3) * r * .7); ctx.fill(); }
  ctx.fillStyle = "#120a1c"; ctx.beginPath(); ctx.arc(x, y, r * .72, 0, TAU); ctx.fill(); ctx.strokeStyle = A.voidRim; ctx.lineWidth = Math.max(1, r * .12); ctx.stroke();
  ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.max(8, Math.round(r * .9))}px sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(String(n), x + r * 1.05, y + r * .95);
  ctx.restore(); return true;
}
