// The Crown Sling's flight as a living painting (Tim, 2026-12-30: "a short scene using the pixel art scene generator... shows him
// flying through the sky, loosed from a canopy going into the big beyond, and then it can cut to white"). Played by main.ts after
// the commit (she is already on the far crown), over the paused game, in the scene system of pixel-scene.ts:
//   shot 1, "loose": the great tree's canopy under a wide sky; the bough, drawn back, snaps forward and flings the Wayfarer up out
//     of the leaves, a spray of leaves behind her;
//   shot 2, "beyond": open sky, two cloud decks streaming past, the Wayfarer flung away toward the horizon, shrinking and
//     flailing;
//   then a cut to white (a white veil over the canvas), and the game resumes on the landing.
// A tap skips to the white. The heading ("NE · 300") is laid over the painting as one line of text. Reduced motion or safe mode do
// not play it: main.ts keeps the 0.35 s white fade (crown-sling-render.ts). Deterministic data, built once (one sequence object, so
// the engine's caches hold one entry); no randomness and nothing per launch but the caption's text.
import { timePalette } from "./pixel-compose.js?v=r1573-a97b8b318b36";
import { createScenePlayer, sequenceStats, renderSequence } from "./pixel-scene.js?v=r1573-a97b8b318b36";
import { fitCanvas } from "./pixel-story.js?v=r1573-a97b8b318b36";
import { wayfarerSprite } from "./pixel-figures.js?v=r1573-a97b8b318b36";

const f = Object.freeze;
export const SLING_SCENE = f({ w: 180, h: 320, looseMs: 1400, beyondMs: 1800, whiteMs: 320, skipAfterMs: 300, period: 4, palette: "day" });
const W = SLING_SCENE.w, H = SLING_SCENE.h, R = Math.round;

// ------------------------------------------------------------------ small rasters for the actors (rows of characters)
const grid = (w, h) => Array.from({ length: h }, () => new Array(w).fill("."));
const put = (G, x, y, ch) => { x = R(x); y = R(y); if (y >= 0 && y < G.length && x >= 0 && x < G[0].length) G[y][x] = ch; };
const blob = (G, cx, cy, rx, ry, ch) => { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) { const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry; if (dx * dx + dy * dy <= 1) put(G, x, y, ch); } };
const line = (G, x0, y0, x1, y1, ch, wd = 1) => { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); for (let s = 0; s <= n; s++) { const x = x0 + (x1 - x0) * s / n, y = y0 + (y1 - y0) * s / n; for (let k = 0; k < wd; k++) for (let j = 0; j < wd; j++) put(G, x + k - (wd >> 1), y + j - (wd >> 1), ch); } };
const quad = (G, a, c, b, ch, w0, w1) => { for (let i = 0; i <= 24; i++) { const t = i / 24, u = 1 - t, x = u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], y = u * u * a[1] + 2 * u * t * c[1] + t * t * b[1], wd = Math.max(1, R(w0 + (w1 - w0) * t)); blob(G, x, y, wd / 2, wd / 2, ch); } };
const rows = (G) => G.map((r) => r.join(""));

// ------------------------------------------------------------------ the throw, as physics (Tim, 2026-12-31: "as if they were launched
// from a sling, like a trebuchet... get the trajectory right")
// One small world: X to the right, Y up, Z away from the camera, in canopy units. The bough is an arm of length `L` on a pivot in the
// canopy (`pivot`), swinging in a vertical plane turned `yaw` from the picture plane toward the distance (so the throw goes up, out and
// away). Its angle `theta` is measured from straight up, toward the throw. It is held loaded (drawn back, bent, the Wayfarer crouched
// in its leaf), swings with a constant angular acceleration from `t.swing` and lets her go at `t.release`; she leaves tangent to the
// arc at the arm's tip with the tip's speed (omega times L) and flies a parabola under `g`, chosen so the apex falls at `apexAt`. The
// arm runs on past the release, decelerating to its overshoot (`theta.over`) as its follow-through, and settles at `theta.rest` with
// one small, damped rebound. Shot 1's camera is fixed (`F`, `horizon`, `camH`); shot 2's follows behind her along the throw, falling
// back (`shot2.d0` to `shot2.d1`), so she recedes toward the horizon along the rest of the same parabola, run at `shot2.slow`.
// She spins at one steady rate (a step of `spin.step` turns every `spin.every` s) while her flail frames cycle. Sizes are the
// projection (F * fig / depth), drawn by the nearest of `sizes`. Every number here is data; the paths are sampled every `sample` s.
const DEG = Math.PI / 180;
export const SLING_ARC = f({
  F: 200, horizon: 150, camH: 5, pivot: f([-1, 0, 10]), yaw: 70 * DEG, L: 3.2, fig: .95, seat: .15,
  theta: f({ load: -80 * DEG, release: -35 * DEG, over: 20 * DEG, rest: 5 * DEG, rebound: f({ decay: 6, period: .4 }) }),
  t: f({ swing: .44, release: .6 }), apexAt: 1.15, sample: .05, spin: f({ every: .06, steps: 16 }),
  shot2: f({ horizon: 150, camAbove: 1.2, d0: 4.6, d1: 43, pow: 1.6, lateral: -.6, slow: .25 }),
  sizes1: f([26, 20, 15, 11, 8]), sizes2: f([48, 34, 24, 16, 11, 7]),
});
const A = SLING_ARC, TH = A.theta;
const omegaR = 2 * (TH.release - TH.load) / (A.t.release - A.t.swing), alpha = omegaR * omegaR / (2 * (TH.over - TH.release)), tOver = A.t.release + omegaR / alpha;
export function armTheta(t) {
  if (t <= A.t.swing) return TH.load;
  if (t <= A.t.release) { const u = (t - A.t.swing) / (A.t.release - A.t.swing); return TH.load + (TH.release - TH.load) * u * u; } // constant angular acceleration
  if (t <= tOver) { const r = t - A.t.release; return TH.release + omegaR * r - .5 * alpha * r * r; } // the follow-through, decelerating
  const r = t - tOver, B = TH.rebound; return TH.rest + (TH.over - TH.rest) * Math.exp(-B.decay * r) * Math.cos(2 * Math.PI * r / B.period); // settling
}
const armBend = (t) => (t <= A.t.swing ? 1 : t <= A.t.release ? 1 - (t - A.t.swing) / (A.t.release - A.t.swing) : t <= tOver ? -.3 * Math.sin(Math.PI * (t - A.t.release) / (tOver - A.t.release)) : 0); // loaded bend; a whip on the follow-through
const hz = [Math.cos(A.yaw), 0, Math.sin(A.yaw)];
const armVec = (th) => [A.L * Math.sin(th) * hz[0], A.L * Math.cos(th), A.L * Math.sin(th) * hz[2]];
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const tipAt = (t) => add(A.pivot, armVec(armTheta(t)));
// The release: the tip's place and its velocity (tangent to the arc: d(armVec)/dtheta times omega).
const REL = (() => { const th = TH.release, P = tipAt(A.t.release), dir = [Math.cos(th) * hz[0], -Math.sin(th), Math.cos(th) * hz[2]], v = omegaR * A.L; return { P: add(P, [0, A.seat, 0]), V: [dir[0] * v, dir[1] * v, dir[2] * v] }; })();
const G = REL.V[1] / (A.apexAt - A.t.release);
// Where she is (world) at story time t of the throw: in the leaf until the release, then ballistic.
export function wayfarerAt(t) {
  if (t <= A.t.release) return add(tipAt(t), [0, A.seat, 0]);
  const r = t - A.t.release; return [REL.P[0] + REL.V[0] * r, REL.P[1] + REL.V[1] * r - .5 * G * r * r, REL.P[2] + REL.V[2] * r];
}
export const slingRelease = () => ({ t: A.t.release, P: REL.P.slice(), V: REL.V.slice(), g: G, omega: omegaR });
const project1 = (P) => ({ x: SLING_SCENE.w / 2 + A.F * P[0] / P[2], y: A.horizon + A.F * (A.camH - P[1]) / P[2], z: P[2] });
// Shot 2: the chase camera behind her on the throw's line, falling back; the throw continues at `slow` from where shot 1 ended.
const shot2Time = (tau) => SLING_SCENE.looseMs / 1000 + tau * A.shot2.slow;
function project2(tau) {
  const S2 = A.shot2, P = wayfarerAt(shot2Time(tau)), u = Math.min(1, tau / (SLING_SCENE.beyondMs / 1000)), d = S2.d0 + (S2.d1 - S2.d0) * Math.pow(u, S2.pow), top = wayfarerAt(A.apexAt)[1] + S2.camAbove;
  return { x: SLING_SCENE.w / 2 + A.F * S2.lateral / d, y: S2.horizon + A.F * (top - P[1]) / d, z: d };
}
export function slingArcPath() { // screen points of both shots, for tests and the overlay
  const one = [], two = [];
  for (let t = 0; t <= SLING_SCENE.looseMs / 1000 + 1e-9; t += A.sample) { const q = project1(wayfarerAt(t)); one.push({ t: +t.toFixed(3), x: q.x, y: q.y, px: A.F * A.fig / q.z }); }
  for (let t = 0; t <= SLING_SCENE.beyondMs / 1000 + 1e-9; t += A.sample) { const q = project2(t); two.push({ t: +t.toFixed(3), x: q.x, y: q.y, px: A.F * A.fig / q.z }); }
  return { one, two };
}

// The Wayfarer (Tim, 2026-12-31: "look at the way the Wayfarer was drawn in the other scenes... just copy that"): the game's own figure,
// pixel-figures.ts wayfarerSprite (hood, short cloak, lantern), in silhouette. Its kneel is the crouch in the leaf; in the air its own
// frames (the lantern arm raised, the stride) cycle as the flail while the whole figure turns one spin step at a time. The anchor is the
// figure's middle (the crouch's feet sit there), so the spin turns about it. Rotation is nearest-neighbour; built once per size.
const FLAIL = f([f({ from: "raise", i: 0 }), f({ from: "walk", i: 1 }), f({ from: "raise", i: 1 }), f({ from: "walk", i: 3 })]);
function flungSprite(Hpx = 30) {
  const sp = wayfarerSprite(Hpx), fr0 = sp.poses.idle[0], W0 = Math.max(...fr0.map((r) => r.length)), H0 = fr0.length, D = Math.ceil(Math.hypot(W0, H0)) + 2, m = (D - 1) / 2;
  const pad = (rows_, oy) => { const Gd = grid(D, D), ox = Math.floor((D - W0) / 2); rows_.forEach((row, y) => [...row].forEach((ch, x) => { if (ch !== ".") put(Gd, x + ox, y + oy, ch); })); return Gd; };
  const turn = (rows_, a) => { const S = pad(rows_, Math.floor((D - H0) / 2)), Gd = grid(D, D), c = Math.cos(a), sn = Math.sin(a);
    for (let y = 0; y < D; y++) for (let x = 0; x < D; x++) { const sx = R(m + (x - m) * c + (y - m) * sn), sy = R(m - (x - m) * sn + (y - m) * c); if (sx >= 0 && sy >= 0 && sx < D && sy < D && S[sy][sx] !== ".") Gd[y][x] = S[sy][sx]; }
    return rows(Gd); };
  const poses = { crouch: [rows(pad(sp.poses.kneel[0], Math.floor(D / 2) - H0 + 1))] }; poses.idle = poses.crouch;
  for (let k = 0; k < A.spin.steps; k++) { const F = FLAIL[k % FLAIL.length]; poses[`r${k}`] = [turn(sp.poses[F.from][F.i % sp.poses[F.from].length], k / A.spin.steps * Math.PI * 2)]; }
  return { anchor: [Math.floor(D / 2), Math.floor(D / 2)], poses, key: { "#": "nr0", d: "nr2", r: "cl3", f: "am1", L: "am4", l: "am3" }, stride: 999, idleFps: 1, speed: 60 };
}
const spinPose = (t) => `r${((Math.floor(Math.max(0, t - A.t.release) / A.spin.every) % A.spin.steps) + A.spin.steps) % A.spin.steps}`;
const nearest = (list, px) => list.reduce((b, v) => (Math.abs(v - px) < Math.abs(b - px) ? v : b), list[0]);
// One actor per drawn size; each is shown only while the projected size is nearest its own.
function flungActors(id, sizes, steps, place) {
  return sizes.map((sz) => ({ id: `${id}${sz}`, kind: "actor", sprite: flungSprite(sz), path: steps.map((t) => { const q = place(t); return { t, x: R(q.x), y: R(q.y), pose: nearest(sizes, q.px) === sz ? q.pose : "hidden" }; }) }));
}
const sampleTimes = (secs) => { const out = []; for (let k = 0; k * A.sample <= secs + 1e-9; k++) out.push(+(k * A.sample).toFixed(3)); return out; };
// The bough: one frame per sample of the swing, drawn from the pivot (the anchor) along the projected arm, bent while loaded, the
// cupped leaf at its tip. Built once.
function boughSprite(steps) {
  const piv = project1(A.pivot), Dg = 150, c = Dg / 2, poses = {};
  for (const t of steps) {
    const Gd = grid(Dg, Dg), tip = project1(tipAt(t)), dx = tip.x - piv.x, dy = tip.y - piv.y, len = Math.hypot(dx, dy) || 1, bend = armBend(t) * .28 * len;
    const ctl = [c + dx / 2 + (-dy / len) * bend * (dx < 0 ? -1 : 1), c + dy / 2 + (dx / len) * bend * (dx < 0 ? -1 : 1)], b = [c + dx, c + dy], w0 = 7;
    quad(Gd, [c, c], ctl, b, "b", w0, Math.max(2, w0 * .5)); quad(Gd, [c - 1, c], [ctl[0] - 1, ctl[1]], [b[0] - 1, b[1]], "h", 2, 1);
    blob(Gd, b[0], b[1] - 1, 7, 2.6, "l"); blob(Gd, b[0], b[1] - 2, 4.5, 1.2, "k"); // the cupped leaf and its hollow
    poses[`a${R(t * 1000)}`] = [rows(Gd)];
  }
  poses.idle = poses[`a${R(steps[0] * 1000)}`];
  return { sprite: { anchor: [c, c], poses, key: { b: "am1", h: "am2", l: "nr3", k: "fo1" }, stride: 999, idleFps: 1, speed: 999 }, at: piv };
}
const LOOSE_STEPS = sampleTimes(SLING_SCENE.looseMs / 1000), BEYOND_STEPS = sampleTimes(SLING_SCENE.beyondMs / 1000);

// ------------------------------------------------------------------ the Rendhorn beside her (Tim, 2027-01-01: "if you have a Rendhorn
// traveling with you ... show him like flying next to you through the air, like just the silhouette of him")
// Slung while the Shatterstar's Rendhorn walks with her (rendhorn-call.ts rendCallWithHer), the flight is this sequence's second build
// (crownSlingSequence(true)): the same two shots with his silhouette beside her. Seen from behind as she is, along the throw: a dark
// shape against the sky, bat wings spread wide on their finger bones (the membranes a deep blood-brown against the blue, the bones
// darker through them), the great ram horns curled out either side of the hunched head, a shag of fur along the shoulders, goat legs
// trailing and the black slab of his greatsword hanging from his right fist; a thin warm rim only on the edges the sun (upper right)
// grazes. In shot 1 he hovers beside the crown, slow wingbeats, while she crouches in the leaf (the still frame, t = `still`, shows
// him there beside her), and at the release he goes with her, onto the same arc `lag` s behind her, `off` from her (to her left, a little
// up and a little farther off, so she is never hidden). In shot 2 he flies the rest of the same parabola beside her, `side2` to her
// right, `back2` farther than she is, both shrinking into the distance together. His wings beat on a fixed cycle (`beat` s a pose,
// the poses' angles `wing`). Sizes are the projection (F * fig / depth), drawn by the nearest of `sizes1` / `sizes2`, as hers are.
export const SLING_REND = f({
  fig: 1.25, off: f([-1.05, .45, .9]), hover: f([.2, 1.45, 1.3]), lag: .09, join: .22, hoverBob: .06, hoverBeat: .2, beat: .11,
  wing: f([62, 34, 8, -18]), cycle: f([0, 1, 2, 3, 2, 1]), side2: 1.7, back2: 2.4,
  sizes1: f([40, 31, 24, 18, 13, 9]), sizes2: f([56, 42, 31, 22, 15, 10]),
  key: f({ b: "ink", m: "am0", v: "nr0", h: "am1", r: "am2", s: "st0" }),
});
const RH = SLING_REND;
// A filled polygon (points in pixels), by the even-odd rule at pixel centres.
const poly = (G, pts, ch) => { let y0 = Infinity, y1 = -Infinity; for (const q of pts) { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
  for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) { const cy = y + .5; for (let x = 0; x < G[0].length; x++) { const cx = x + .5; let inside = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const a = pts[i], b = pts[j]; if ((a[1] > cy) !== (b[1] > cy) && cx < (b[0] - a[0]) * (cy - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside; }
    if (inside) put(G, x, y, ch); } } };
// His silhouette: one sprite for every drawn size (a scene holds at most six actors, and hers already fill them), its poses `${size}w${k}`:
// body height `size` px (hooves to horn tops), wing angle k; every pose on one canvas, the anchor the middle of his back.
function rendSprite(sizes) {
  const top = Math.max(...sizes), Wd = Math.ceil(top * 2.5) + 6, Hd = Math.ceil(top * 1.9) + 6, cx = Wd / 2, cy = Math.round(Hd * .46), poses = {};
  for (const H_ of sizes) {
  const P = (u, v) => [cx + u * H_, cy + v * H_], wd = (k) => Math.max(1, k * H_);
  RH.wing.forEach((deg, k) => {
    const Gd = grid(Wd, Hd);
    for (const side of [-1, 1]) { // the wings first, behind him: membrane, then the finger bones through it
      const sc = side > 0 ? .9 : 1, th = deg * DEG, root = [side * .1, -.16], L = (a, r) => [root[0] + side * Math.cos(a) * r * sc, root[1] - Math.sin(a) * r * sc];
      const elbow = L(th + .55, .42), wrist = L(th, .92), tips = [.62, .56, .46].map((len, i) => { const a = th - (.75 + .5 * i); return [wrist[0] + side * Math.cos(a) * len * sc, wrist[1] - Math.sin(a) * len * sc]; });
      const flank = [side * .11, .14], scal = (a, b) => [a[0] + (b[0] - a[0]) * .5 + (wrist[0] - (a[0] + b[0]) / 2) * .22, a[1] + (b[1] - a[1]) * .5 + (wrist[1] - (a[1] + b[1]) / 2) * .22];
      poly(Gd, [root, elbow, wrist, tips[0], scal(tips[0], tips[1]), tips[1], scal(tips[1], tips[2]), tips[2], scal(tips[2], flank), flank].map((q) => P(q[0], q[1])), "m");
      line(Gd, ...P(...root), ...P(...elbow), "b", R(wd(.06))); line(Gd, ...P(...elbow), ...P(...wrist), "b", R(wd(.045)));
      for (const t of tips) line(Gd, ...P(...wrist), ...P(...t), "v", R(wd(.022)));
      blob(Gd, ...P(...wrist), wd(.03), wd(.03), "b");
    }
    // the trunk: the hulking V of his back, shoulders to waist; the fur along the shoulders
    poly(Gd, [[-.24, -.2], [.24, -.2], [.12, .2], [-.12, .2]].map((q) => P(q[0], q[1])), "b");
    for (let i = 0; i < 7; i++) { const u = -.24 + i * .08; blob(Gd, ...P(u, -.2 - (i % 2) * .02), wd(.05), wd(.045), "b"); }
    // the head, hunched forward low between the shoulders, and the ram horns curling out either side
    blob(Gd, ...P(0, -.3), wd(.085), wd(.08), "b");
    for (const side of [-1, 1]) { quad(Gd, P(side * .05, -.35), P(side * .3, -.52), P(side * .22, -.26), "h", wd(.07), wd(.03)); quad(Gd, P(side * .22, -.26), P(side * .17, -.19), P(side * .26, -.19), "h", wd(.03), wd(.012)); }
    // the arms: the left hanging, the right's fist holding the greatsword's black slab down and out
    quad(Gd, P(-.22, -.17), P(-.31, .03), P(-.27, .2), "b", wd(.1), wd(.065));
    quad(Gd, P(.22, -.17), P(.33, .02), P(.35, .15), "b", wd(.1), wd(.065));
    line(Gd, ...P(.35, .13), ...P(.52, .8), "s", R(wd(.085))); line(Gd, ...P(.31, .12), ...P(.4, .11), "b", R(wd(.04))); // the blade; the crossguard
    // the goat legs trailing: thigh, the knee forward, the reverse-bent hock, the cloven hoof
    for (const side of [-1, 1]) { quad(Gd, P(side * .08, .17), P(side * .15, .36), P(side * .07, .5), "b", wd(.11), wd(.06)); line(Gd, ...P(side * .07, .5), ...P(side * .1, .63), "b", R(wd(.045))); }
    // the rim: a warm edge only where the sun (upper right) grazes him, on the larger sizes
    if (H_ >= 18) { const out = Gd.map((r) => r.slice()); for (let y = 1; y < Hd; y++) for (let x = 0; x < Wd - 1; x++) { const c = Gd[y][x]; if (c === "." ) continue; if (Gd[y - 1][x] === "." && Gd[y - 1][x + 1] === "." && (c === "b" || c === "h") && (x + y) % 3) out[y][x] = c === "h" ? "r" : "h"; } poses[`${H_}w${k}`] = [rows(out)]; }
    else poses[`${H_}w${k}`] = [rows(Gd)];
  });
  }
  poses.idle = poses[`${sizes[0]}w1`];
  return { anchor: [R(cx), cy], poses, key: { ...RH.key }, stride: 999, idleFps: 1, speed: 60 };
}
const rendPose = (t, beat = RH.beat) => `w${RH.cycle[Math.floor(Math.max(0, t) / beat) % RH.cycle.length]}`;
// One painted image on the story clock (not an actor: a scene holds at most six, and hers fill them): at each sample, the pose of the
// drawn size nearest his projected size.
const rendActor = (id, sizes, steps, place) => ({ id, kind: "image", sprite: rendSprite(sizes), fps: 1, keys: steps.map((t) => { const q = place(t); return { t, x: R(q.x), y: R(q.y), pose: `${nearest(sizes, q.px)}${q.pose}` }; }) });
// Shot 1: hovering beside her at the crown (`hover` from where she crouches) until the release, then over `join` s onto her arc,
// `lag` behind her and `off` from her.
const rendAt1 = (t) => {
  const S0 = wayfarerAt(0), h = RH.hover, bob = Math.sin(t / RH.hoverBeat / RH.cycle.length * Math.PI * 2) * RH.hoverBob, H0 = [S0[0] + h[0], S0[1] + h[1] + bob, S0[2] + h[2]];
  if (t <= A.t.release) return H0;
  const P = wayfarerAt(Math.max(A.t.release, t - RH.lag)), o = RH.off, on = [P[0] + o[0], P[1] + o[1], P[2] + o[2]], k = Math.min(1, (t - A.t.release) / RH.join), e = k * k * (3 - 2 * k);
  return [H0[0] + (on[0] - H0[0]) * e, H0[1] + (on[1] - H0[1]) * e, H0[2] + (on[2] - H0[2]) * e];
};
// Shot 2: the chase camera's projection of her, with his own depth and side.
function rendProject2(tau) {
  const S2 = A.shot2, P = wayfarerAt(shot2Time(tau) - RH.lag), u = Math.min(1, tau / (SLING_SCENE.beyondMs / 1000)), d = S2.d0 + (S2.d1 - S2.d0) * Math.pow(u, S2.pow) + RH.back2, top = wayfarerAt(A.apexAt)[1] + S2.camAbove;
  return { x: SLING_SCENE.w / 2 + A.F * RH.side2 / d, y: S2.horizon + A.F * (top - P[1] - RH.off[1]) / d, z: d };
}
export function slingRendPath() { // his screen points in both shots, for tests
  const one = LOOSE_STEPS.map((t) => { const q = project1(rendAt1(t)); return { t, x: q.x, y: q.y, px: A.F * RH.fig / q.z }; });
  const two = BEYOND_STEPS.map((t) => { const q = rendProject2(t); return { t, x: q.x, y: q.y, px: A.F * RH.fig / q.z }; });
  return { one, two };
}
const rendActors1 = () => [rendActor("rendhorn", RH.sizes1, LOOSE_STEPS, (t) => { const q = project1(rendAt1(t)); return { x: q.x, y: q.y, px: A.F * RH.fig / q.z, pose: t < A.t.release ? rendPose(t, RH.hoverBeat) : rendPose(t) }; })];
const rendActors2 = () => [rendActor("rendhornFar", RH.sizes2, BEYOND_STEPS, (t) => { const q = rendProject2(t); return { x: q.x, y: q.y, px: A.F * RH.fig / q.z, pose: rendPose(shot2Time(t)) }; })];

// ------------------------------------------------------------------ the two paintings
const leafBlob = (cx, cy, r, n = 10) => Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, k = 1 + .18 * Math.sin(i * 2.7); return [R(cx + Math.cos(a) * r * k), R(cy + Math.sin(a) * r * .7 * k)]; });
const skyStops = (h) => [[0, "sky0"], [R(h * .16), "sky1"], [R(h * .32), "sky2"], [R(h * .5), "sky3"], [R(h * .66), "sky4"], [R(h * .82), "sky5"], [h, "sky6"]];
function looseScene(P, rend = false) {
  const canopy = [leafBlob(10, 262, 58), leafBlob(70, 280, 64), leafBlob(140, 270, 60), leafBlob(190, 250, 46), leafBlob(30, 320, 70), leafBlob(120, 330, 80)];
  const near = [leafBlob(-6, 300, 40, 9), leafBlob(186, 310, 44, 9)];
  return { id: rend ? "crownSlingLooseRend" : "crownSlingLoose", title: "The Crown Sling: loosed", w: W, h: H, period: SLING_SCENE.period, still: .3, palette: P, layers: [
    { id: "sky", kind: "sky", stops: skyStops(H) },
    { kind: "glow", x: R(W * .8), y: R(H * .08), r: R(W * .8), squash: 1.2, tint: "lu1", amounts: [.1, .2, .3], into: ["sky0", "sky1", "sky2", "sky3", "sky4", "sky5", "sky6", "lu0", "lu1", "cl3", "cl4"], only: ["sky"], falloff: 1.4, dither: 1 },
    { id: "cloudsFar", kind: "clouds", area: [0, R(H * .1), W, R(H * .3)], scale: [48, 14], threshold: .52, ramp: ["cl1", "cl2", "cl3", "cl4"], rim: "lu3", light: [.4, -1], lit: .8, speed: 1, tile: W * 2, seed: 51, profile: [0, .5, 1] },
    { id: "canopy", kind: "mass", shapes: canopy, ramp: ["fo0", "fo1", "nr3", "fo2"], rim: "fo3", value: .5, texture: .45, texScale: [3, 3], lit: .5, light: [.4, -1], jag: 2, seed: 52 },
    ...(() => { const B = boughSprite(LOOSE_STEPS); return [{ id: "bough", kind: "actor", sprite: B.sprite, path: LOOSE_STEPS.map((t) => ({ t, x: R(B.at.x), y: R(B.at.y), pose: `a${R(t * 1000)}` })) }]; })(),
    ...(rend ? rendActors1() : []), // farther off than she is: drawn behind her
    ...flungActors("wayfarer", A.sizes1, LOOSE_STEPS, (t) => { const q = project1(wayfarerAt(t)); return { x: q.x, y: q.y, px: A.F * A.fig / q.z, pose: t <= A.t.release ? "crouch" : spinPose(t) }; }),
    { kind: "particles", area: [34, 170, 60, 70], count: 14, drift: [50, -130], wobble: 4, bob: 3, ramp: ["fo2", "fo3", "nr3"], cycles: 1, spread: 3, seed: 53 },
    { id: "near", kind: "mass", shapes: near, ramp: ["nr0", "nr1", "nr2"], value: .4, texture: .4, texScale: [3, 3], lit: .2, light: [.4, -1], jag: 2, seed: 54 },
  ] };
}
function beyondScene(P, rend = false) {
  return { id: rend ? "crownSlingBeyondRend" : "crownSlingBeyond", title: "The Crown Sling: the beyond", w: W, h: H, period: SLING_SCENE.period, still: .3, palette: P, layers: [
    { id: "sky", kind: "sky", stops: skyStops(H) },
    { kind: "glow", x: R(W * .85), y: R(H * .05), r: R(W * .9), squash: 1.2, tint: "lu1", amounts: [.08, .18, .28], into: ["sky0", "sky1", "sky2", "sky3", "sky4", "sky5", "sky6", "lu0", "lu1", "cl3", "cl4"], only: ["sky"], falloff: 1.4, dither: 1 },
    { id: "cloudsHigh", kind: "clouds", area: [0, R(H * .04), W, R(H * .3)], scale: [56, 16], threshold: .5, ramp: ["cl1", "cl2", "cl3", "cl4"], rim: "lu3", light: [.4, -1], lit: .8, speed: -8, tile: W * 2, seed: 61, profile: [0, .5, 1] },
    // she recedes toward the horizon along the rest of the same parabola, the camera falling back behind her on the throw's line
    ...(rend ? rendActors2() : []),
    ...flungActors("flung", A.sizes2, BEYOND_STEPS, (t) => { const q = project2(t); return { x: q.x, y: q.y, px: A.F * A.fig / q.z, pose: spinPose(shot2Time(t)) }; }),
    { kind: "particles", area: [0, R(H * .2), W, R(H * .6)], count: 10, drift: [-W, 0], wobble: 1, bob: 1, ramp: ["lu2", "lu3"], cycles: 3, spread: 2, seed: 62 },
    { id: "cloudsLow", kind: "clouds", area: [0, R(H * .7), W, R(H * .3)], scale: [64, 20], threshold: .46, ramp: ["cl0", "cl1", "cl2", "cl3", "cl4"], rim: "lu2", light: [.4, -1], lit: .8, speed: -14, tile: W * 2, seed: 63, profile: [0, .55, 1] },
  ] };
}
let SEQ = null, SEQ_REND = null;
// The flight's sequence (built once; `rend`: the second build, the Rendhorn beside her, also built once): the canopy shot, a cut, the
// sky shot. No end of its own: main.ts cuts to white.
export function crownSlingSequence(rend = false) {
  if (rend ? SEQ_REND : SEQ) return rend ? SEQ_REND : SEQ;
  const P = timePalette(SLING_SCENE.palette), scenes = { loose: looseScene(P, rend), beyond: beyondScene(P, rend) };
  const seq = { id: rend ? "crownSlingFlightRend" : "crownSlingFlight", title: "The Crown Sling", w: W, h: H, scenes, shots: [
    { scene: "loose", duration: SLING_SCENE.looseMs, camera: "still", key: 700 },
    { scene: "beyond", duration: SLING_SCENE.beyondMs, transition: "cut", camera: "still", key: 900 },
  ] };
  if (rend) SEQ_REND = seq; else SEQ = seq;
  return seq;
}
// Compile and paint the opening frame once ahead (main.ts calls this when the wind has been read), so pressing Loose shows the
// scene at once. The engine keeps the compiled sequence; the scratch target is dropped.
export function warmCrownSlingScene(rend = false) { const st = sequenceStats(crownSlingSequence(rend)); renderSequence(crownSlingSequence(rend), 0, { width: st.w, height: st.h, data: new Uint8ClampedArray(st.w * st.h * 4) }); return true; }
export const crownSlingSceneMs = () => SLING_SCENE.looseMs + SLING_SCENE.beyondMs + SLING_SCENE.whiteMs;

// ------------------------------------------------------------------ playback
// Over the page: the painting full-screen, the heading over it, a tap skips to the white; then the white veil, then done().
// `work` (the commit: main.ts looseCrownSling) runs once the first frame has been painted, while the opening shot holds still
// (the Wayfarer crouched on the leaf), and the scene's clock is then restarted from that frame, so the load behind it never shows
// as a skipped frame. `work` returns false to abort (the overlay goes and failed() runs). `stats.workMs`: how long it took. `rend`: the Rendhorn flies beside her (crownSlingSequence(true)).
// Returns { stop, skip, stats }. Throws only if the canvas cannot be made (main.ts then falls back to the plain overlay).
export function playCrownSlingScene({ label = "", work = null, rend = false } = {}, done = () => {}, failed = () => {}) {
  const root = document.createElement("section"), canvas = document.createElement("canvas"), cap = document.createElement("p"), white = document.createElement("div"), started = performance.now();
  root.className = "glimpse"; root.id = "crownSlingScene"; root.setAttribute("aria-label", `The Crown Sling: ${label}`); canvas.setAttribute("role", "img"); canvas.style.imageRendering = "pixelated";
  Object.assign(cap.style, { position: "absolute", left: "0", right: "0", top: "18%", textAlign: "center", font: "bold 26px monospace", color: "#fffbe6", textShadow: "2px 2px 0 #1d2a40", letterSpacing: "2px", margin: "0", pointerEvents: "none" });
  cap.textContent = label;
  Object.assign(white.style, { position: "absolute", inset: "0", background: "#ffffff", opacity: "0", transition: `opacity ${SLING_SCENE.whiteMs}ms linear`, pointerEvents: "none" });
  root.append(canvas, cap, white); document.body.append(root); fitCanvas(canvas);
  let over = false, timer = 0, player = null, worked = !work;
  const stats = { workMs: 0 };
  const finish = () => { if (over) return; over = true; clearTimeout(timer); player?.stop(); root.remove(); done(); };
  const abort = () => { if (over) return; over = true; clearTimeout(timer); player?.stop(); root.remove(); failed(); };
  const toWhite = () => { if (!worked || white.style.opacity === "1") return; player?.stop(); white.style.opacity = "1"; timer = setTimeout(finish, SLING_SCENE.whiteMs); };
  player = createScenePlayer(canvas, crownSlingSequence(!!rend), { reducedMotion: false, onEnd: toWhite });
  if (work) requestAnimationFrame(() => requestAnimationFrame(() => { // the first frame is on screen
    const t = performance.now(); let ok = false; try { ok = work() !== false; } catch (error) { console.warn("Crown Sling commit failed", error); }
    stats.workMs = performance.now() - t; worked = true; if (!ok) return abort(); player.seek(0); // the clock starts again from the held first frame
  }));
  root.onclick = () => { if (performance.now() - started > SLING_SCENE.skipAfterMs) toWhite(); };
  return { stop: finish, skip: toWhite, stats };
}
