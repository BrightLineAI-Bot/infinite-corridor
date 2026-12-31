// The Charnel Censer's motion and chain (presentation only; charnel-censer.ts holds the rules). One model of what her arm and the
// thurible are doing, read by both views and the Close View hero pose, and a rope that hangs from her hand to the thurible.
//
// censerMotion: the move now, from the live state, in priority order: a ladder release's motion (the Slam, the Lances' sweep, the
// Burst's drive), the charge's wind-up by band (the thurible whirled low at her side, at her shoulder, or lassoed over her head), the
// chain's swing (whirl and backwhirl a wrist-and-shoulder circle, the drop raised overhead and brought down), the Orbit Spin (the ring:
// arm out, the thurible orbiting at its reach; the cone: swung side to side ahead), else at rest. It writes the mode, its progress
// (`along` 0..1), how far the pose is committed (`commit`), the arm's world angle, the hand's place (an estimate in Standard View) and
// where the swing pulls the thurible (the `target`; none at rest: it hangs free).
// THE CHAIN: a rope of CENSER_RIG.nodes fixed nodes (Float64Arrays made once) from the hand to the thurible, solved each frame by
// Verlet with gravity, damping and a few distance passes (the links never stretch, they slacken and coil), the thurible end pulled
// toward the swing's target by a spring, so the chain lags, whips through the swings, orbits in the spin and sways at rest. In Close
// View the hand is the hero's real grip socket (close-view.ts feeds it through censerRigHand); in Standard View it is the estimate.
// Nothing here allocates per frame.
import { swingIndicator } from './melee-swing.js?v=r1562-dd3863d6616c';

const f = Object.freeze;
export const CENSER_RIG = f({
  nodes: 6, gravity: 6, damp: .985, passes: 4, floor: .03, endFloor: .3, // endFloor: the thurible's ring never lower than this, so its bowl clears the ground
  length: f({ rest: .32, min: .32, max: 2.05, reel: 9 }), // the rope's length (tiles): at rest, and how fast it reels to a move's reach
  pull: f({ swing: 16, spin: 12, charge: 10, art: 18 }), // the spring toward the target (1/s)
  heavy: .7, // the thurible's share of a constraint's correction it does not take (it is heavier than a link)
  handFresh: 120, // ms: Close View's grip socket is used while this fresh
  artMs: 420, // a ladder release's motion (game.ts censerVisual)
  art: f({ raise: .1, strike: .16 }), // its share of the motion gathering, then striking (the blow lands at the release: the strike follows at once)
  blend: f({ in: 18, out: 14, angle: 20, dip: .12 }), // pose blending (1/s): into a move, out of one, the arm's angle; a change of family dips to this before it switches
  spinRate: f({ small: 9, medium: 11, full: 7.5 }), // rad/s of the charge's own whirl, by band
});
const RG = CENSER_RIG, N = RG.nodes;
// A record whose number fields live in one Float64Array (made once): writing a fractional number into a plain object's field boxes it
// (an allocation a write on this engine), so the per-frame records (the rig, the motion, the smoke) keep their numbers here.
export function typedRecord(names, init = null) {
  const F = new Float64Array(names.length), o = {};
  names.forEach((k, i) => Object.defineProperty(o, k, { get: () => F[i], set: (v) => { F[i] = v; }, enumerable: true }));
  if (init) for (const k in init) o[k] = init[k];
  Object.defineProperty(o, '$', { value: F }); // the array itself, for a hot loop
  return o;
}
const RIG_NUMS = Object.freeze(['len', 'phase', 'hx', 'hy', 'hz', 'cvx', 'cvy', 'cvz', 'cvAt']);
export function censerRig(game) {
  if (game.censerRig) return game.censerRig;
  const R = typedRecord(RIG_NUMS, { len: RG.length.rest, cvAt: -1e9 }); R.p = new Float64Array(N * 3); R.o = new Float64Array(N * 3); R.init = false; R.mode = 'rest';
  return (game.censerRig = R);
}
// Close View's real grip (rules' coordinates: x, y the tile plane, z up from the floor), at `now`.
export function censerRigHand(game, x, y, z, now) { const R = censerRig(game); if (!Number.isFinite(x + y + z)) return; R.cvx = x; R.cvy = y; R.cvz = z; R.cvAt = now; }

const SI = {}, CHARGE_MODE = Object.freeze({ small: 'charge-small', medium: 'charge-medium', full: 'charge-full' });
function hand(out, a, r, z) { out.hx = out.cx + Math.cos(a) * r; out.hy = out.cy + Math.sin(a) * r; out.hz = z; }
function aimAt(out, a, r, z) { out.target = true; out.tx = out.cx + Math.cos(a) * r; out.ty = out.cy + Math.sin(a) * r; out.tz = z; }
const clamp = (x, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, Number.isFinite(x) ? x : lo));
const ease = (u) => { const x = clamp(u); return x * x * (3 - 2 * x); };
// The move now (see the head). `out` is reused.
export function censerMotion(game, now, out = {}) {
  const p = game.player, K = game.censer, cx = p.x + .5, cy = p.y + .45, aim = game.save?.lastAim, A = Math.atan2(Number(aim?.y) || 0, Number(aim?.x) || 1), fx = Math.cos(A), fy = Math.sin(A), sx = -fy, sy = fx;
  const R = censerRig(game), phase = R.phase;
  out.mode = 'rest'; out.along = 0; out.commit = 0; out.angle = A; out.phase = phase; out.target = false; out.tx = 0; out.ty = 0; out.tz = 0;
  out.hx = cx + sx * .24 + fx * .08; out.hy = cy + sy * .24 + fy * .08; out.hz = .55;
  out.cx = cx; out.cy = cy;
  const v = p.attackVisual, art = v?.weaponKind === 'charnel-censer' ? String(v.censerArt || '') : '';
  if (art && now < (Number(p.attackUntil) || 0)) {
    const u = clamp(1 - ((Number(p.attackUntil) || 0) - now) / RG.artMs); out.along = u; out.commit = clamp(Math.min(u / .1, (1 - u) / .15)); out.mode = art === 'small' ? 'burst' : art;
    if (art === 'slam') { if (u < RG.art.raise) { const k = ease(u / RG.art.raise); hand(out, A + Math.PI, .05 * k, 1.45 + .2 * k); aimAt(out, A + Math.PI, .6 + .2 * k, 1.75 + .35 * k); } else { const k = ease((u - RG.art.raise) / RG.art.strike); hand(out, A, .1 + .35 * k, 1.65 - 1.2 * k); aimAt(out, A, .8 + .5 * k, 2.1 - 2.05 * k); } } // the charge already lifted it: a short gather, then down on the blow (the damage lands on release)
    else if (art === 'sweep') { const a = A - 1.4 + 2.8 * ease(u); out.angle = a; hand(out, a, .35, .8); aimAt(out, a, 2, .5); }
    else { if (u < RG.art.raise) { hand(out, A, .15, 1.1); aimAt(out, A, .4, 1.5); } else { const k = ease((u - RG.art.raise) / RG.art.strike); hand(out, A, .2 + .3 * k, 1.1 - .6 * k); aimAt(out, A, .5 + .4 * k, 1.5 - 1.47 * k); } }
    return out;
  }
  const H = game.weaponArts?.hold;
  if (H?.on && typeof game.censerLadder === 'function' && game.censerLadder()) {
    const band = K?.band || 'small'; out.mode = CHARGE_MODE[band] || CHARGE_MODE.small; out.commit = clamp(H.held / .25); out.along = clamp(H.held / 2.8);
    if (band === 'small') { hand(out, A + Math.PI / 2 * .6, .28, .6); aimAt(out, phase, .7, .3 + .1 * Math.sin(phase)); }
    else if (band === 'medium') { hand(out, A + Math.PI * .8, .22, .95); aimAt(out, phase, 1.05, .9); }
    else { hand(out, phase, .08, 1.55); aimAt(out, phase, 1.0, 1.75); }
    out.angle = phase; return out;
  }
  const q = game.pendingMeleeContact?.v === 3 && game.pendingMeleeContact.weapon === 'charnel-censer' ? swingIndicator(game, now, SI) : null;
  if (q) {
    const step = q.step || 1, a = q.phase === 'active' && Number.isFinite(q.trail) ? q.trail : q.angle; out.angle = a; out.commit = clamp(q.weight);
    out.along = step === 3 ? clamp(q.elapsedMs / Math.max(1, q.activeEnd)) : clamp(q.elapsedMs / Math.max(1, q.activeEnd * 1.6)); out.mode = step === 3 ? 'drop' : step === 2 ? 'backwhirl' : 'whirl'; // the drop's `along` is 1 at its contact, so the pose lands on the hit
    if (step === 3) { const pre = q.phase === 'windup' || q.phase === 'hold'; if (pre) { const k = ease(q.windup); hand(out, A, .05, .9 + .55 * k); aimAt(out, A + Math.PI, .2 + .5 * k, 1.2 + .7 * k); } else { hand(out, A, .38, .6); aimAt(out, A, q.tip * .95, .08); } }
    else { const lift = q.phase === 'windup' || q.phase === 'hold' ? .25 * q.windup : 0; hand(out, a, .32, .8 + lift); aimAt(out, a, q.tip * (q.phase === 'windup' || q.phase === 'hold' ? .75 : .95), .5 + lift); }
    return out;
  }
  const S = K?.spin; if (S?.on) {
    const reach = Math.max(1, S.reach);
    if (S.walking) { const a = A + .95 * Math.sin(phase); out.mode = 'cone'; out.angle = a; out.commit = 1; hand(out, a, .35, .9); aimAt(out, a, Math.min(2.2, reach * .8), .6); }
    else { out.mode = 'spin'; out.angle = phase; out.commit = 1; hand(out, phase, .3, 1.15); aimAt(out, phase, Math.min(2.2, reach * .85), .95); }
    return out;
  }
  return out;
}
// The rope's frame (charnel-censer.ts tickCenser calls it while the Censer is in hand).
const M = typedRecord(['cx', 'cy', 'along', 'commit', 'angle', 'phase', 'tx', 'ty', 'tz', 'hx', 'hy', 'hz']); M.mode = ''; M.target = false;
export const CENSER_MOTION = M; // the frame's motion (read by the views)
// The pose as shown (close-view.ts reads it for close-view-hero.ts censerPose): the motion blended over time, so a move eases in and out
// and a change of family (the chain, the charge, the spin, a release, rest) dips the pose before the next takes it; within a family the
// mode switches at once (whirl to backwhirl to drop flow on). The arm's angle eases the shorter way round, except in a spin or a charge,
// where the orbit is followed as it is.
export const CENSER_POSE = typedRecord(['commit', 'angle', 'along']); CENSER_POSE.mode = 'rest';
const family = (m) => (m === 'whirl' || m === 'backwhirl' || m === 'drop' ? 'chain' : m === 'charge-small' || m === 'charge-medium' || m === 'charge-full' ? 'charge' : m === 'spin' || m === 'cone' ? 'spin' : m);
function blendPose(m, dt) {
  const D = CENSER_POSE, B = RG.blend, same = family(D.mode) === family(m.mode);
  if (!same && D.mode !== 'rest' && D.commit > B.dip) { D.commit = Math.max(0, D.commit - dt * B.out); return; } // easing out of the last move first
  if (!same || D.mode !== m.mode) { if (D.mode === 'rest' || !same) D.angle = m.angle; D.mode = m.mode; }
  const want = m.mode === 'rest' ? 0 : m.commit; D.commit += (want - D.commit) * Math.min(1, dt * (want > D.commit ? B.in : B.out));
  D.along = m.along;
  if (family(m.mode) === 'spin' || family(m.mode) === 'charge') D.angle = m.angle;
  else { let d = m.angle - D.angle; d = Math.atan2(Math.sin(d), Math.cos(d)); D.angle += d * Math.min(1, dt * B.angle); }
}
export function tickCenserRig(game, dt, now) {
  const R = censerRig(game), P = R.p, O = R.o, F = R.$; if (!(dt > 0) || !Number.isFinite(dt)) return R; dt = Math.min(dt, .05); // F: 0 len, 1 phase, 2-4 hand, 5-7 Close View's grip, 8 its time
  // the phase: the Orbit Spin's own (a turn every two ticks), else the charge's whirl by band, else it drifts
  const S = game.censer?.spin, band = game.censer?.band; F[1] = S?.on ? S.phase : (F[1] + dt * (game.weaponArts?.hold?.on ? RG.spinRate[band] || RG.spinRate.small : 1.2)) % (Math.PI * 2);
  const m = censerMotion(game, now, M); R.mode = m.mode; blendPose(m, dt);
  const fresh = Math.abs(now - F[8]) <= RG.handFresh, hx = fresh ? F[5] : m.hx, hy = fresh ? F[6] : m.hy, hz = fresh ? F[7] : m.hz; F[2] = hx; F[3] = hy; F[4] = hz;
  const want = m.target ? clamp(Math.sqrt((m.tx - hx) ** 2 + (m.ty - hy) ** 2 + (m.tz - hz) ** 2), RG.length.min, RG.length.max) : RG.length.rest;
  F[0] += (want - F[0]) * Math.min(1, dt * RG.length.reel);
  const seg = F[0] / (N - 1);
  if (!R.init || Math.hypot(P[0] - hx, P[1] - hy) > 4) { for (let i = 0; i < N; i++) { P[i * 3] = O[i * 3] = hx; P[i * 3 + 1] = O[i * 3 + 1] = hy; P[i * 3 + 2] = O[i * 3 + 2] = hz - seg * i; } R.init = true; }
  // Verlet: carry, damp, fall
  for (let i = 1; i < N; i++) { const o = i * 3; for (let k = 0; k < 3; k++) { const v = (P[o + k] - O[o + k]) * RG.damp; O[o + k] = P[o + k]; P[o + k] += v; } P[o + 2] -= RG.gravity * dt * dt; }
  P[0] = hx; P[1] = hy; P[2] = hz; O[0] = hx; O[1] = hy; O[2] = hz;
  if (m.target) { const e = (N - 1) * 3, kind = m.mode === 'charge-small' || m.mode === 'charge-medium' || m.mode === 'charge-full' ? 'charge' : m.mode === 'spin' || m.mode === 'cone' ? 'spin' : m.mode === 'whirl' || m.mode === 'backwhirl' || m.mode === 'drop' ? 'swing' : 'art', k = 1 - Math.exp(-dt * RG.pull[kind]);
    P[e] += (m.tx - P[e]) * k; P[e + 1] += (m.ty - P[e + 1]) * k; P[e + 2] += (m.tz - P[e + 2]) * k; }
  for (let pass = 0; pass < RG.passes; pass++) for (let i = 0; i < N - 1; i++) {
    const a = i * 3, b = a + 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (!(d > seg) || d < 1e-9) continue; // a rope: it slackens, never stretches
    const over = (d - seg) / d, wa = i === 0 ? 0 : i + 1 === N - 1 ? 1 - RG.heavy * .5 : .5, wb = i === 0 ? 1 : i + 1 === N - 1 ? RG.heavy * .5 : .5;
    P[a] += dx * over * wa; P[a + 1] += dy * over * wa; P[a + 2] += dz * over * wa; P[b] -= dx * over * wb; P[b + 1] -= dy * over * wb; P[b + 2] -= dz * over * wb; }
  for (let i = 1; i < N; i++) { const a = i * 3 - 3, b = i * 3, dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz); if (d > seg) { const k = seg / d; P[b] = P[a] + dx * k; P[b + 1] = P[a + 1] + dy * k; P[b + 2] = P[a + 2] + dz * k; } } // last, from the hand out: the rope is never longer than itself
  for (let i = 1; i < N; i++) { const o = i * 3 + 2, fl = i === N - 1 ? RG.endFloor : RG.floor; if (P[o] < fl) { P[o] = fl; O[o] = fl + (O[o] - fl) * .5; } }
  for (let i = 0; i < N * 3; i++) if (!Number.isFinite(P[i])) { R.init = false; break; }
  return R;
}
// The thurible (the rope's end) and its tilt along the last link: written into `out`.
export function censerEnd(game, out = {}) { const R = game?.censerRig; if (!R?.init) return null; const P = R.p, e = (N - 1) * 3, d = e - 3; out.x = P[e]; out.y = P[e + 1]; out.z = P[e + 2]; out.dx = P[e] - P[d]; out.dy = P[e + 1] - P[d + 1]; out.dz = P[e + 2] - P[d + 2]; return out; }
