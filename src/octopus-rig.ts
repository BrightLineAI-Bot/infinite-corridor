// The Aeromantle's shared pose rig (great-octopus.ts): one pure description of the body that both views draw, so Standard View and
// Close View always agree. Body frame as every Close View model: +f forward, +r its right, +u up; tiles at scale 1 (the views multiply
// by the creature's scale). Eight arms of ARM_SEGS segments each (ARM_SEGS + 1 points an arm, at FIXED segment lengths: nothing
// stretches, so no part can drift off), the mantle, the head, two eyes, the siphon (its base and nozzle) and the beak.
//
// Articulation: every segment of every arm has its own turn (azimuth off the arm's root direction) and pitch, eased each frame toward a
// target set by what the creature is doing (the pose contract below), plus a travelling wave that runs down each arm from root to tip
// (curl and sway), a crawling gait on land (the arms in two alternating sets, planting and reaching), a trailing swim at sea and a slow
// hanging sway in the sky. On land and at sea a segment never dips below the ground or the water's depth: its pitch is raised instead
// (its length kept). The easing gives the follow-through: a strike's arm overshoots and settles because its targets move faster than
// the ease, and every pose blends into the next. Reduced motion: no wave, no sway, no gait; poses snap.
//
// The pose contract the rig reads (octopus-moves.ts writes it; never timing): e.octoPose (the move's pose or null), e.octoK (0..1
// through it), e.octoHeading {x, y}, e.octoMedium ("land" | "sea" | "sky"), e.octoAlt (tiles up), e.octoInflate (0..1), e.octoSink
// (0..1 under), e.octoArm (the arm a one-armed move uses), e.octoAimX / e.octoAimY (world point it reaches for), e.octoBeamA (the
// laser's world angle), e.octoWalk (tiles crawled or swum), e.octoSpin (the Maelstrom's turn). Allocation: none per frame (the caller
// owns its easing store and output; module scratch otherwise).

export const ARM_COUNT = 8, ARM_SEGS = 4, ARM_POINTS = ARM_SEGS + 1;
// Joint indices: arm i point k at i * ARM_POINTS + k; then the body's own.
export const OJ = Object.freeze({ mantle: 40, head: 41, eyeL: 42, eyeR: 43, siphon: 44, nozzle: 45, beak: 46 });
export const OCTO_JOINTS = 47;
export const armJoint = (i, k) => i * ARM_POINTS + k;
// Which arm is which: 0 front right, round its right side to 3 back right, 4 back left round to 7 front left. Arms 1 and 6 carry the
// gold sucker plates; arm 7 the laser emitter; the grab uses a front arm (0 or 7 by the move's hash).
export const OCTO_ARMS = Object.freeze({ plated: Object.freeze([1, 6]), laser: 7, front: Object.freeze([0, 7]), back: Object.freeze([3, 4]), lash: Object.freeze([2, 5]) });
export const OCTO_RIG = Object.freeze({
  seg: Object.freeze([.44, .4, .34, .28]), // each segment's fixed length, root to tip (an arm about 1.46 at scale 1)
  root: .32, // the arms' roots ring the underside this far out
  hb: Object.freeze({ land: .3, sea: .1, sky: 0 }), // the body's height over the ground (or the water) by medium; the sky adds e.octoAlt
  floor: Object.freeze({ land: .035, sea: -.42 }), // the lowest a joint may go (the ground; at sea the depth it reaches under)
  mantle: Object.freeze({ at: Object.freeze([-.24, 0, .58]), r: Object.freeze([.6, .52, .66]), inflate: Object.freeze([.75, .78, .95]), lift: .35 }),
  head: Object.freeze([.17, 0, .2]), eye: Object.freeze([.3, .23, .36]), siphon: Object.freeze([.0, .36, .16]), nozzle: .24, beak: Object.freeze([.06, 0, -.06]),
  ease: 9, wave: Object.freeze({ speed: 1.9, travel: .75, pitch: .13, turn: .1, ring: .5, pulse: 2.4 }), gait: Object.freeze({ stride: 1.7, lift: .55, swing: .3 }),
  rear: .38, // the Beak Rend's rearing (tiles at scale 1)
});
const TAU = Math.PI * 2;
const FOUR = Object.freeze([0, 1, 6, 7]); // the four front arms
const THETA = Float64Array.from({ length: ARM_COUNT }, (_, i) => (i + .5) * TAU / ARM_COUNT); // each arm's root direction (from +f toward +r)
export const armTheta = (i) => THETA[i];
// Base postures per medium: each segment's pitch (radians, +: up), root to tip.
const BASE = Object.freeze({
  land: Object.freeze([-.5, -.06, .05, .3]),
  sea: Object.freeze([-.22, -.02, .06, .2]),
  sky: Object.freeze([-.85, -1.25, -1.3, -.85]),
});

// Each segment's turn aside at rest (the tips' spiral; alternate arms curl opposite ways), by medium.
const CURL = Object.freeze({ land: Object.freeze([0, .1, .28, .6]), sea: Object.freeze([0, .12, .32, .7]), sky: Object.freeze([0, .05, .16, .45]) });
// The easing store: per arm 4 turns then 4 pitches (64), then the body's own. Callers keep one per creature (createOctoStore).
export const STORE = Object.freeze({ arm: 8, hb: 64, inflate: 65, jet: 66, rear: 67, at: 68, init: 69, spin: 70, beak: 71, glow: 72, sink: 73, size: 80 });
export const createOctoStore = () => new Float64Array(STORE.size);

// ---------------------------------------------------------------- targets
const TA = new Float64Array(64), TB = new Float64Array(8); // target turns and pitches; the body's targets (hb, inflate, jet, rear, spin, beak, glow, sink)
const clamp01 = (x) => x < 0 ? 0 : x > 1 ? 1 : x;
const smooth = (x) => { x = clamp01(x); return x * x * (3 - 2 * x); };
const mix = (a, b, t) => a + (b - a) * t;
function setArm(i, az, p) { for (let k = 0; k < 4; k++) { TA[i * 8 + k] = az[k]; TA[i * 8 + 4 + k] = p[k]; } }
function blendArm(i, az, p, k) { for (let s = 0; s < 4; s++) { TA[i * 8 + s] = mix(TA[i * 8 + s], az[s], k); TA[i * 8 + 4 + s] = mix(TA[i * 8 + 4 + s], p[s], k); } }
// The same with the eight values given one by one (no array made per frame).
function bl(i, a0, a1, a2, a3, p0, p1, p2, p3, k) { const o = i * 8; TA[o] = mix(TA[o], a0, k); TA[o + 1] = mix(TA[o + 1], a1, k); TA[o + 2] = mix(TA[o + 2], a2, k); TA[o + 3] = mix(TA[o + 3], a3, k);
  TA[o + 4] = mix(TA[o + 4], p0, k); TA[o + 5] = mix(TA[o + 5], p1, k); TA[o + 6] = mix(TA[o + 6], p2, k); TA[o + 7] = mix(TA[o + 7], p3, k); }
const AZ = new Float64Array(4), PI4 = new Float64Array(4), ZERO4 = new Float64Array(4);
// Turn and pitch so arm `i` reaches toward body-frame point (tf, tr, tu) from its root at height `hb` with a slight curl `curl` at its tip.
function reachArm(i, tf, tr, tu, hb, curl = .25) {
  const rf = Math.cos(THETA[i]) * OCTO_RIG.root, rr = Math.sin(THETA[i]) * OCTO_RIG.root, dx = tf - rf, dy = tr - rr, dz = tu - hb, flat = Math.hypot(dx, dy) || 1e-6;
  let off = Math.atan2(dy, dx) - THETA[i]; off = Math.atan2(Math.sin(off), Math.cos(off)); const pitch = Math.atan2(dz, flat);
  for (let k = 0; k < 4; k++) { AZ[k] = off; PI4[k] = pitch + (k === 3 ? curl : k === 2 ? curl * .4 : 0); }
}
// The aim point in the body frame (tiles at scale 1).
function aimLocal(e, hx, hy, sc, out) { const dx = (Number(e.octoAimX) - (Number(e.x) || 0)) / sc, dy = (Number(e.octoAimY) - (Number(e.y) || 0)) / sc; if (!Number.isFinite(dx) || !Number.isFinite(dy)) { out[0] = 1.6; out[1] = 0; return out; } out[0] = dx * hx + dy * hy; out[1] = -dx * hy + dy * hx; return out; }
const AIM = new Float64Array(2);

// What it is doing, as targets (TA, TB). `walk`: 0..1 how much it is moving; `t` seconds (0 under reduced motion).
function targets(e, t, walk, deathK, reduce) {
  const medium = e.octoMedium === "sea" || e.octoMedium === "sky" ? e.octoMedium : "land", R = OCTO_RIG, W = R.wave, G = R.gait;
  const base = BASE[medium], inflate = clamp01(Number(e.octoInflate) || 0), bob = reduce ? 0 : medium === "sky" ? .14 * Math.sin(t * 1.3) : medium === "sea" ? .04 * Math.sin(t * 1.7) : 0, hb = R.hb[medium] + bob + (medium === "sky" ? Math.max(0, Number(e.octoAlt) || 0) : 0); // aloft it bobs like a balloon on the wind; at sea it rides the swell
  const h = e.octoHeading || { x: 1, y: 0 }, hx = Number(h.x) || 1, hy = Number(h.y) || 0, sc = Math.max(.6, Number(e.scale) || 2.1), crawl = (Number(e.octoWalk) || 0) / sc;
  TB[0] = hb; TB[1] = inflate; TB[2] = 0; TB[3] = 0; TB[4] = Number(e.octoSpin) || 0; TB[5] = 0; TB[6] = 0; TB[7] = clamp01(Number(e.octoSink) || 0);
  // the medium's resting posture, every arm moving as one creature (Tim, 2026-12-18: cohesive, never a heap of legs each doing its own thing):
  // - one wave runs round the ring of arms (each arm a fixed step behind its neighbour) and down each arm from root to tip;
  // - on land a metachronal crawl: the reach-and-plant passes round the ring in order, the near half of the arms pulling while the far half reaches;
  // - at sea a jet swim: the whole skirt opens and closes together on the mantle's pulse, the arms trailing behind;
  // - aloft they hang and sway together, the farther arms a beat behind, streaming back with the drift.
  // Each arm's tip curls toward its own side (left arms left, right arms right), so the silhouette stays symmetric.
  const swim = medium === "sea" ? (reduce ? 0 : Math.sin(t * W.pulse)) : 0; TB[1] = Math.max(TB[1], medium === "sea" ? .12 * (1 + swim) * .5 : 0); // the mantle's pulse at sea
  for (let i = 0; i < ARM_COUNT; i++) {
    const ring = i * TAU / ARM_COUNT, side = Math.sin(THETA[i]) >= 0 ? 1 : -1, c = crawl * G.stride * TAU / 2 - ring, lift = Math.max(0, Math.sin(c)) * walk;
    for (let k = 0; k < 4; k++) {
      const f = (k + 1) / 4, sp = medium === "sky" ? .5 : medium === "sea" ? .8 : 1, wv = reduce ? 0 : Math.sin(t * W.speed * sp - k * W.travel - ring * W.ring);
      let az = W.turn * f * wv * (medium === "sky" ? .7 : 1) + CURL[medium][k] * side, p = base[k] + W.pitch * f * (reduce ? 0 : Math.sin(t * W.speed * sp * .7 - k * W.travel - ring * W.ring + 1.3)) * (medium === "sky" ? .6 : 1);
      if (medium === "land") { if (!reduce) { p += (k === 1 ? G.lift : k === 2 ? G.lift * .4 : 0) * lift; az += (k <= 1 ? G.swing * Math.cos(c) * walk * side : 0); } }
      else if (medium === "sea") { const back = Math.atan2(Math.sin(Math.PI - THETA[i]), Math.cos(Math.PI - THETA[i])); p += (k === 0 ? .22 : .1) * swim; az = mix(az, back * .55 + az, walk * f); p = mix(p, -.05, walk * .5); } // the skirt opens and closes; swimming, the arms trail behind
      else { const back = Math.atan2(Math.sin(Math.PI - THETA[i]), Math.cos(Math.PI - THETA[i])); az += back * .22 * walk * f; p += .3 * walk * f; } // drifting: they stream back together
      TA[i * 8 + k] = az; TA[i * 8 + 4 + k] = p;
    }
  }
  // the inflating mantle draws the arms in under it; a balloon's arms hang
  if (inflate > 0 && medium !== "sky") for (let i = 0; i < ARM_COUNT; i++) blendArm(i, ZERO4, BASE.sky, smooth(inflate) * .7);
  const pose = e.octoPose, k = clamp01(Number(e.octoK) || 0), arm = Number.isInteger(e.octoArm) && e.octoArm >= 0 && e.octoArm < 8 ? e.octoArm : 0;
  aimLocal(e, hx, hy, sc, AIM); const tf = AIM[0], tr = AIM[1], tu = medium === "sky" ? 0 : .05;
  switch (pose) {
    case "sweepWind": case "sweep": { const wind = pose === "sweepWind"; // the front arms coil back to their own side, then sweep across the front low and wide
      for (const i of FOUR) { const side = Math.sin(THETA[i]) >= 0 ? 1 : -1, back = wind ? side * 1.1 * smooth(k) : side * (1.1 - 2.6 * smooth(k * 1.4)), lift = wind ? .55 * smooth(k) : .1;
        bl(i, back * .5, back * .7, back * .9, back, lift - .35, lift * .6, .05, wind ? .55 : .15, .95); } break; }
    case "slamWind": { const u = smooth(k); reachArm(arm, tf, tr, 2.6, TB[0]); bl(arm, AZ[0] * u * .6, AZ[1] * u * .6, AZ[2] * u * .6, AZ[3] * u * .6, 1.4, 1.25, .8, .15, u); TB[3] = .25 * u; break; } // reared a little behind the blow
    case "slam": { reachArm(arm, tf, tr, tu, TB[0], .05); blendArm(arm, AZ, PI4, 1); break; }
    case "grabWind": { const u = smooth(k); bl(arm, 0, .3, .7, 1.1, .35, .9, 1.25, 1.45, u); break; }
    case "grabRun": { reachArm(arm, tf, tr, tu + .15, TB[0], .4); blendArm(arm, AZ, PI4, .5 + .5 * smooth(k)); break; }
    case "grabHold": case "squeeze": { const held = OCTO_HELD_U; reachArm(arm, Math.max(.9, Math.min(1.5, tf)), tr * .5, held, TB[0], 1.2); blendArm(arm, AZ, PI4, 1); if (pose === "squeeze") TB[5] = .3 + .3 * Math.sin(k * TAU); break; }
    case "grabBite": { reachArm(arm, .5, 0, TB[0] + .1, TB[0], 1.6); blendArm(arm, AZ, PI4, smooth(k)); TB[3] = .25 * smooth(k); TB[5] = smooth(k); break; }
    case "biteWind": case "bite": { const u = pose === "biteWind" ? smooth(k) : 1 - smooth(k) * .6; TB[3] = u; TB[5] = pose === "bite" ? 1 - k : u * .8;
      for (const i of FOUR) bl(i, 0, .1, .2, .3, .25, .5, .7, .9, u * (i === 0 || i === 7 ? 1 : .6)); break; }
    case "inkWind": case "ink": case "rain": case "rainWind": TB[2] = pose.endsWith("Wind") ? smooth(k) * .8 : 1 - k; break;
    case "pulseWind": case "pulse": { const u = pose === "pulseWind" ? smooth(k) : 1; for (const i of OCTO_ARMS.plated) bl(i, 0, 0, 0, 0, -.55, -.08, -.02, 0, u); TB[6] = pose === "pulse" ? 1 - k * .5 : u; break; }
    case "jetWind": case "jet": TB[2] = pose === "jetWind" ? .3 + .7 * smooth(k) : 1; if (pose === "jet") TB[1] = Math.max(0, TB[1] - .15); break;
    case "laserArcWind": case "laserLashWind": { const u = smooth(k), L = OCTO_ARMS.laser; bl(L, -.5, -.7, -.9, -1.1, .75, .65, .45, .2, u); TB[6] = u; break; }
    case "laserArc": case "laserLash": { const L = OCTO_ARMS.laser, a = Number(e.octoBeamA); let rel = Number.isFinite(a) ? a - Math.atan2(hy, hx) : 0; rel = Math.atan2(Math.sin(rel), Math.cos(rel));
      const f2 = Math.cos(rel) * 2.4, r2 = Math.sin(rel) * 2.4; reachArm(L, f2, r2, medium === "sky" ? TB[0] - 1.1 : TB[0] + .2, TB[0], -.05); blendArm(L, AZ, PI4, 1); TB[6] = 1; break; }
    case "ascend": { TB[1] = Math.max(TB[1], smooth(k)); for (let i = 0; i < 8; i++) bl(i, 0, 0, 0, 0, -.9, -1.1, -1.2, -1.2, smooth(k) * .8); break; }
    case "dropWind": { for (let i = 0; i < 8; i++) bl(i, 0, 0, .1, .2, .1, .2, .25, .3, smooth(k)); TB[1] = Math.max(0, TB[1] - .4 * smooth(k)); break; }
    case "drop": { for (let i = 0; i < 8; i++) bl(i, 0, 0, 0, 0, -.4, -.1, .05, .2, smooth(k)); break; }
    case "whirl": { for (let i = 0; i < 8; i++) bl(i, .3, .5, .7, .9, -.15, -.05, 0, .05, .9); break; }
    case "riseWind": case "rise": for (let i = 0; i < 8; i++) bl(i, 0, 0, 0, 0, -1.3, -1.2, -1, -.9, pose === "riseWind" ? smooth(k) : 1); break;
    case "keel": { for (const i of FOUR) { reachArm(i, tf, tr, .3, TB[0], .9); blendArm(i, AZ, PI4, smooth(k)); } break; }
    case "lashWind": { const i = arm, u = smooth(k); bl(i, 0, 0, 0, 0, 1.3, 1.45, 1.2, .7, u); break; } // swung up over its mantle
    case "lash": { reachArm(arm, tf, tr, tu, TB[0], 0); blendArm(arm, AZ, PI4, 1); break; }
    case "flare": TB[2] = 1; TB[6] = .5; break;
    case "hatch": { const u = smooth(k); for (let i = 0; i < 8; i++) { const late = clamp01((k - i * .06) / .5); bl(i, 0, 0, 0, 0, .9, 1.3, 1.5, 1.5, 1 - late); } TB[1] = .3 * (1 - u); break; }
  }
  // its death: on the ground the arms sprawl flat and the body sinks; in the sky it falls (the views lower e.octoAlt as it dies)
  if (deathK > 0) { const u = smooth(deathK); for (let i = 0; i < 8; i++) bl(i, .1, .2, .3, .4, -.1, -.02, .02, .05, u); TB[0] = mix(TB[0], .12, u); TB[1] *= 1 - u; TB[2] = 0; TB[6] = 0; }
}
// Held, she hangs this high in the arm's coil (tiles at scale 1).
export const OCTO_HELD_U = 1.15;

// ---------------------------------------------------------------- the joints
// The rig's joints into `out` (Float64Array(OCTO_JOINTS * 3), body frame, tiles at scale 1), easing `store` toward this frame's targets.
// `now` ms (the easing clock), `t` s (the wave clock, 0 under reduced motion), `walk` 0..1, `deathK` 0..1.
export function octoJoints(e, store, out, now, t, walk = 0, deathK = 0, reduce = false) {
  targets(e, reduce ? 0 : t, walk, deathK, reduce);
  const S = store, first = !S[STORE.init], dt = first ? 0 : Math.max(0, Math.min(.1, (now - S[STORE.at]) / 1000)); S[STORE.at] = now; S[STORE.init] = 1;
  const a = first || reduce ? 1 : 1 - Math.exp(-OCTO_RIG.ease * dt), ab = first || reduce ? 1 : 1 - Math.exp(-OCTO_RIG.ease * .8 * dt);
  for (let j = 0; j < 64; j++) { const want = TA[j]; S[j] += (want - S[j]) * a; }
  S[STORE.hb] += (TB[0] - S[STORE.hb]) * ab; S[STORE.inflate] += (TB[1] - S[STORE.inflate]) * ab; S[STORE.jet] += (TB[2] - S[STORE.jet]) * a; S[STORE.rear] += (TB[3] - S[STORE.rear]) * a;
  S[STORE.spin] = TB[4]; S[STORE.beak] += (TB[5] - S[STORE.beak]) * a; S[STORE.glow] += (TB[6] - S[STORE.glow]) * a; S[STORE.sink] += (TB[7] - S[STORE.sink]) * ab;
  const R = OCTO_RIG, medium = e.octoMedium === "sea" || e.octoMedium === "sky" ? e.octoMedium : "land", hb = S[STORE.hb] + S[STORE.rear] * R.rear, floor = medium === "sky" ? -Infinity : R.floor[medium];
  const spin = S[STORE.spin];
  for (let i = 0; i < ARM_COUNT; i++) {
    const th = THETA[i] + spin; let x = Math.cos(th) * R.root, y = Math.sin(th) * R.root, z = hb - .04;
    let o = armJoint(i, 0) * 3; out[o] = x; out[o + 1] = y; out[o + 2] = z;
    for (let k = 0; k < 4; k++) {
      const az = th + S[i * 8 + k], L = R.seg[k]; let p = S[i * 8 + 4 + k];
      if (z + Math.sin(p) * L < floor) p = Math.asin(Math.max(-1, Math.min(1, (floor - z) / L))); // the ground (or the depth) raises it, its length kept
      const c = Math.cos(p); x += Math.cos(az) * c * L; y += Math.sin(az) * c * L; z += Math.sin(p) * L;
      o = armJoint(i, k + 1) * 3; out[o] = x; out[o + 1] = y; out[o + 2] = z;
    }
  }
  const inf = S[STORE.inflate], M = R.mantle, put = (j, f, r, u) => { out[j * 3] = f; out[j * 3 + 1] = r; out[j * 3 + 2] = u; };
  put(OJ.mantle, M.at[0] - .08 * inf, M.at[1], hb + M.at[2] + M.lift * inf);
  put(OJ.head, R.head[0] + .06 * S[STORE.rear], R.head[1], hb + R.head[2]);
  put(OJ.eyeL, R.eye[0], -R.eye[1], hb + R.eye[2]); put(OJ.eyeR, R.eye[0], R.eye[1], hb + R.eye[2]);
  put(OJ.siphon, R.siphon[0], R.siphon[1], hb + R.siphon[2]);
  // the nozzle points out and forward, raised toward the sky as it signals or rains; toward its target as it fires
  { const jet = S[STORE.jet], up = e.octoPose === "flare" || e.octoPose === "rain" || e.octoPose === "rainWind" ? .9 : e.octoPose === "jet" || e.octoPose === "jetWind" ? .05 : -.25 * (1 - jet);
    let df = .55, dr = .8; if (e.octoPose === "jet" || e.octoPose === "jetWind" || e.octoPose === "ink" || e.octoPose === "inkWind") { const m = Math.hypot(AIM[0] - R.siphon[0], AIM[1] - R.siphon[1]) || 1; df = (AIM[0] - R.siphon[0]) / m; dr = (AIM[1] - R.siphon[1]) / m; }
    const m = Math.hypot(df, dr, up) || 1; put(OJ.nozzle, R.siphon[0] + df / m * R.nozzle, R.siphon[1] + dr / m * R.nozzle, hb + R.siphon[2] + up / m * R.nozzle); }
  put(OJ.beak, R.beak[0] + .12 * S[STORE.rear], R.beak[1], hb + R.beak[2] + .05 * S[STORE.rear]);
  return out;
}
// The body's shape this frame (after octoJoints): mantle radii (f, r, u), inflation, the siphon's jet, beak open, the plates' and the
// laser's glow, sunk under the water (0..1).
export const octoShape = (store) => ({ inflate: store[STORE.inflate], jet: store[STORE.jet], beak: store[STORE.beak], glow: store[STORE.glow], sink: store[STORE.sink], rear: store[STORE.rear] });
export function mantleRadii(store, out) { const M = OCTO_RIG.mantle, i = store[STORE.inflate]; out[0] = M.r[0] * (1 + M.inflate[0] * i); out[1] = M.r[1] * (1 + M.inflate[1] * i); out[2] = M.r[2] * (1 + M.inflate[2] * i); return out; }
// The arm segment length the rig keeps (for tests and the Close View's bones).
export const segLength = (k) => OCTO_RIG.seg[k];
export const OCTO_POSE_NAMES = Object.freeze(["sweepWind", "sweep", "slamWind", "slam", "grabWind", "grabRun", "grabHold", "squeeze", "grabBite", "biteWind", "bite", "inkWind", "ink", "pulseWind", "pulse",
  "jetWind", "jet", "laserArcWind", "laserArc", "laserLashWind", "laserLash", "ascend", "dropWind", "drop", "whirl", "riseWind", "rise", "keel", "lashWind", "lash", "rainWind", "rain", "flare", "hatch"]);
