// The Stormwheel's runtime (stormwheel.ts holds every number). It runs its own frame (stormwheelFrame, called by monster-pack.ts
// updatePackMonster before the shared brain, which it never uses): the eye drifting and the heart floating in it, the storm outside it
// (Downpour and the Ground Strikes), its moves, The Eye Closes at 40%, its hailstones and its pools. Every blow is marked first: the
// crackle mark under her, the hail's targets, the funnel's circle, the shear's arrow of flattened grass.
//
// Its body (e.x, e.y) is the eye's centre: the Hailheart floats over it. Bounded for the phone: its pools are made once on the creature
// (e.swFx, STORMWHEEL_CAPS: 12 marks, 4 strikes, 6 hail, 10 bursts); its six hailstones are a crack count each (e.swCracks) and a mask
// (e.swBroken); a move's working record (e.swRun.d) is made once and reused; nothing is allocated per frame. Every choice is hashed from
// its id and its move count: no Math.random. A reload resumes no move and no strike (resetStormwheelRuntime): its marks, strikes and hail
// go, her Soak dries; its broken hailstones stay broken, and The Eye Closes is read from its health.
//
// The pose contract the art reads (stormwheel-rig.ts; never timing): e.swEyeR (the eye's radius now), e.swAlt (the heart's height),
// e.swSpin (the ring's turn), e.swHailA (the hailstones' orbit angle), e.swBroken (a bit a broken hailstone), e.swOut (a bit a hailstone
// thrown), e.swClose (0..1 The Eye Closes), e.swShearA with e.swShearK (0..1 the lurch's wind-up and drive), e.swStun (s the heart
// reels), e.swSoak (s her Soak lasts), e.swStorm (she stands in the storm), e.swPX / e.swPY (her place, so the art thins the cloud over her), e.swMove.
import { hashSeed } from "./random.ts";
import { STORMWHEEL, STORMWHEEL_ATTACKS, STORMWHEEL_CAPS, STORMWHEEL_WEIGHTS, STORMWHEEL_CHOSEN, isStormwheel } from "./stormwheel.ts";

const TAU = Math.PI * 2, U = STORMWHEEL, A_ = (id) => STORMWHEEL_ATTACKS[id];
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
const ease = (v, to, k) => (Number(v) || 0) + (to - (Number(v) || 0)) * Math.min(1, k);
let K = null; // monster-pack.ts hands over its helpers once (damageOf, windupScale)
export function installStormwheelKit(kit) { K = kit; }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const SW_FX_VERSION = 1;
function poolOf(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshMark = () => ({ on: false, kind: "", x: 0, y: 0, a: 0, r: 0, warn: 0, total: 0, t: 0, n: 0 });
const freshStrike = () => ({ on: false, kind: 0, x: 0, y: 0, t: 0, total: 0, mark: -1 }); // kind 0 a bolt, 1 a paired funnel
const freshHail = () => ({ on: false, i: 0, x0: 0, y0: 0, z0: 0, x: 0, y: 0, z: 0, tx: 0, ty: 0, t: 0, total: 0, mark: -1 });
const freshBurst = () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, a: 0, t: 0, total: 0 });
export function stormwheelPools(e) {
  if (e.swFx && e.swFx.v === SW_FX_VERSION && Array.isArray(e.swFx.strikes)) return e.swFx;
  const C = STORMWHEEL_CAPS; e.swFx = { v: SW_FX_VERSION, clock: 0, marks: poolOf(C.marks, freshMark), strikes: poolOf(C.strikes, freshStrike), hail: poolOf(C.hail, freshHail), bursts: poolOf(C.bursts, freshBurst) };
  return e.swFx;
}
const takeIndex = (list) => { for (let i = 0; i < list.length; i++) if (!list[i].on) return i; return -1; };
export function stormwheelLive(e, kind) { const L = e?.swFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on) n++; return n; }
function burst(Fx, kind, x, y, r, total, a = 0) { const i = takeIndex(Fx.bursts); if (i < 0) return; const q = Fx.bursts[i]; q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.a = a; q.t = 0; q.total = total; }
function mark(Fx, kind, x, y, o) { const i = takeIndex(Fx.marks); if (i < 0) return -1; const q = Fx.marks[i]; q.on = true; q.kind = kind; q.x = x; q.y = y; q.a = o.a ?? 0; q.r = o.r ?? 0; q.warn = o.warn ?? 0; q.total = o.total ?? q.warn; q.t = 0; q.n = o.n ?? 0; return i; }
function unmark(Fx, i) { if (i >= 0 && Fx.marks[i]) Fx.marks[i].on = false; }
export function clearStormwheelPools(e) { const Fx = e.swFx; if (!Fx) return; for (const k of ["marks", "strikes", "hail", "bursts"]) for (const q of Fx[k]) q.on = false; }
// a move's own marks go when it ends (the storm's strikes and a paired funnel already marked carry on)
function clearMove(e) { const Fx = e.swFx; if (!Fx) return; for (let i = 0; i < Fx.marks.length; i++) { const q = Fx.marks[i]; if (!q.on || q.kind === "crackle") continue; let held = false; for (const S of Fx.strikes) if (S.on && S.mark === i) held = true; if (!held) q.on = false; } }

// ---------------------------------------------------------------- the pose contract's rest; the run record; a reload
export const stormwheelPoseDefaults = () => ({ swEyeR: U.eye.radius, swAlt: U.hover, swSpin: 0, swHailA: 0, swBroken: 0, swOut: 0, swCracks: null, swClose: 0, swShearA: 0, swShearK: 0,
  swStun: 0, swSoak: 0, swStorm: false, swMove: null, swFade: 1 });
const freshRun = () => ({ v: 1, move: null, phase: null, mt: 0, total: 0, seq: 0, cd: {}, gap: U.first, last: null, fight: 0, closed: false, strikeT: U.strike.every, strikes: 0, drift: 0, dx: 0, dy: 0, dt: 0,
  d: { tx: 0, ty: 0, a: 0, k: 0, n: 0, hit: false, ring: -1, ring2: -1, x2: 0, y2: 0, list: [-1, -1, -1, -1, -1, -1], fired: 0, lx: 0, ly: 0 } });
export function stormwheelRunOf(e) { if (!e.swRun || e.swRun.v !== 1 || !e.swRun.d) e.swRun = freshRun(); return e.swRun; }
// A reload (monster-pack.ts resetPackRuntime): no move or strike resumes; its marks, strikes, hail and bursts go; her Soak dries; its
// broken hailstones stay broken, and The Eye Closes is read from its health.
export function resetStormwheelRuntime(e) {
  const r = stormwheelRunOf(e); if (r.move) endMove(e, r); r.gap = Math.max(r.gap, U.first); r.strikeT = U.strike.every; clearStormwheelPools(e);
  Object.assign(e, { swOut: 0, swShearK: 0, swStun: 0, swSoak: 0, swStorm: false, swMove: null }); if (!Number.isFinite(e.swEyeR)) e.swEyeR = U.eye.radius; if (!Number.isFinite(e.swAlt)) e.swAlt = U.hover; return e;
}

// ---------------------------------------------------------------- damage and pacing
export function stormwheelDmg(e, id, share = 1) { return Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (A_(id)?.damage ?? 1)) * share)); }
const pace = (e, s) => Math.max(1, Number(K?.windupScale?.(s, e)) || 1);
const windup = (e, s, id) => A_(id).windup * pace(e, s);
function hurt(e, w, id, share = 1, opts = null) { const p = w.player; if (!(p.hp > 0)) return false; return !!w.hurt(e, stormwheelDmg(e, id, share), opts || { source: id }); }

// ---------------------------------------------------------------- the geometry: the eye, the hailstones
export const eyeRadius = (e) => Number.isFinite(e?.swEyeR) ? e.swEyeR : U.eye.radius;
export const inEye = (e, x, y) => hyp(x - e.x, y - e.y) <= eyeRadius(e);
// Hailstone `i`'s place on the ground (as e.x / e.y) and its height, into `out`.
export function hailAt(e, i, out) { const a = (Number(e.swHailA) || 0) + i * TAU / U.stones.count; out.x = e.x + Math.cos(a) * U.stones.orbit; out.y = e.y + Math.sin(a) * U.stones.orbit * .8; out.z = (Number(e.swAlt) || 0) + .35 + Math.sin(a * 2) * .15; return out; }
export const hailBroken = (e, i) => !!((Number(e?.swBroken) || 0) & (1 << i));
function cracksOf(e) { if (!Array.isArray(e.swCracks) || e.swCracks.length !== U.stones.count) e.swCracks = new Array(U.stones.count).fill(0); return e.swCracks; }
const unbroken = (e) => { let n = 0; for (let i = 0; i < U.stones.count; i++) if (!hailBroken(e, i)) n++; return n; };
const size = (w) => Number(w.width) || U.eye.size;
const lo = () => U.eye.inset, hi = (w) => size(w) - 1 - U.eye.inset;
function steer(e, w, tx, ty, speed, dt) { tx = clamp(tx, lo(), hi(w)); ty = clamp(ty, lo(), hi(w)); const dx = tx - e.x, dy = ty - e.y, m = hyp(dx, dy); if (m < 1e-4) return m; const step = Math.min(m, speed * dt); e.x += dx / m * step; e.y += dy / m * step; if (Math.abs(dx) > .05) e.facingX = dx >= 0 ? 1 : -1; return m; }

// ---------------------------------------------------------------- a swing at a hailstone (stormwheel-hooks.ts stormwheelSwing)
// A melee swing within reach of hailstone `i` cracks it; `cracks` break it: Hail Volley throws one fewer, and the heart reels `stun` s.
// Returns true when it broke.
const PT = { x: 0, y: 0, z: 0 };
export function stormwheelStoneStruck(e, i, say = null) {
  if (hailBroken(e, i) || e.dead || ((Number(e.swOut) || 0) & (1 << i))) return false; const c = cracksOf(e); c[i] = (Number(c[i]) || 0) + 1; const Fx = stormwheelPools(e); hailAt(e, i, PT);
  if (c[i] < U.stones.cracks) { burst(Fx, 4, PT.x, PT.y, .45, .25); return false; }
  e.swBroken = (Number(e.swBroken) || 0) | (1 << i); e.swStun = Math.max(Number(e.swStun) || 0, U.stones.stun); burst(Fx, 3, PT.x, PT.y, 1, .55); if (say) say(U.text.stone); return true;
}

// ---------------------------------------------------------------- every frame
// True when its frame is spent (always, but for a retreat with somewhere to go: then monster-pack.ts's fleeStep carries it home).
export function stormwheelFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const Fx = stormwheelPools(e), r = stormwheelRunOf(e); Fx.clock += dt;
  if (!Number.isFinite(e.swEyeR) || !Number.isFinite(e.swAlt)) Object.assign(e, stormwheelPoseDefaults());
  if (!(Number(e.bodyRadius) >= U.radius)) e.bodyRadius = U.radius; cracksOf(e);
  e.swSpin = ((Number(e.swSpin) || 0) + dt * (r.closed ? .55 : .32)) % (TAU * 64); e.swHailA = ((Number(e.swHailA) || 0) + dt * U.stones.spin) % (TAU * 64);
  tickPools(e, Fx, w, dt);
  if (e.dead) { if (r.move) endMove(e, r); clearStormwheelPools(e); e.swAlt = Math.max(0, (Number(e.swAlt) || 0) - dt * 2); e.swFade = Math.max(0, (Number(e.swFade) ?? 1) - dt * .5); e.swSoak = 0; e.swStorm = false; e.foldTaken = 1; return true; }
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // weather does not flinch: only a broken hailstone makes it reel
  const p = w.player, share = e.maxHp > 0 ? clamp((Number(e.hp) || 0) / e.maxHp, 0, 1) : 1;
  // The Eye Closes: from 40% (read from its health, so a load or a pursuit is in the same phase)
  if (!r.closed && share <= U.closes.at) { r.closed = true; if (r.fight > 0) { if (r.move) endMove(e, r); r.gap = Math.max(r.gap, U.closes.stagger); burst(Fx, 2, e.x, e.y, U.ring, .9); w.shake?.(.14, .5); w.say?.(U.text.closes); } }
  e.swClose = ease(e.swClose, r.closed ? 1 : 0, dt / U.closes.sink * 2);
  e.swEyeR = ease(e.swEyeR, r.closed ? U.closes.radius : U.eye.radius, dt * 1.5);
  e.swAlt = r.closed ? Math.max(0, (Number(e.swAlt) || 0) - dt * U.hover / U.closes.sink) : ease(e.swAlt, U.hover, dt * 2);
  if (e.fleeTo || e.retreating) { if (r.move) endMove(e, r); clearStormwheelPools(e); e.swSoak = 0; e.swStorm = false; e.swShearK = ease(e.swShearK, 0, dt * 3); e.foldTaken = 1; return !e.fleeTo; }
  const roused = wake(e, w);
  if (roused) { r.fight += dt; for (const id in r.cd) if (r.cd[id] > 0) r.cd[id] = Math.max(0, r.cd[id] - dt); }
  // the blows it takes: from under it, while it floats, only a graze; from further off, or once it has sunk, full
  const dp = hyp(p.x - e.x, p.y - e.y); e.foldTaken = e.swAlt > .5 && dp <= U.taken.under ? U.taken.graze : r.closed ? U.taken.sunk : U.taken.full;
  // the storm outside the eye: Downpour (Soaked, slowed) and the Ground Strikes
  const out = roused && p.hp > 0 && dp > eyeRadius(e); e.swStorm = out;
  if (out) { if (!(e.swSoak > 0)) w.say?.(U.text.soaked); e.swSoak = U.rain.soak; w.slow?.(U.rain.slow, .25); r.strikeT -= dt;
    if (r.strikeT <= 0) { r.strikeT += U.strike.every; layStrike(e, r, s, w, Fx, p.x, p.y); } }
  else { e.swSoak = Math.max(0, (Number(e.swSoak) || 0) - dt); r.strikeT = Math.max(r.strikeT, U.strike.every * .5); }
  // the heart reels (a hailstone broken): no move starts, a wind-up stands
  const stunned = (Number(e.swStun) || 0) > 0; if (stunned) e.swStun = Math.max(0, e.swStun - dt);
  if (r.move) { if (!stunned || r.phase !== "windup") runMove(e, r, s, w, p, dt); }
  else { e.swShearK = ease(e.swShearK, 0, dt * 3); if (roused && !stunned) { r.gap = Math.max(0, r.gap - dt); if (r.gap <= 0) pickMove(e, r, s, w, p); } }
  // its drift: a wander at a walk to hashed points round it (she must follow the calm), back toward her if she strays far; faster once The Eye Closes; never through a Wind Shear
  if (r.move !== "swShear") drift(e, r, w, p, roused, dt); // it holds still as it gathers for a lurch, so the arrow shows exactly where the eye goes
  e.swPX = p.x; e.swPY = p.y; // presentation: where she stands (the art thins the cloud over her)
  e.swMove = r.move; return true;
}
function wake(e, w) { if (!e.aggro && w.player.hp > 0 && hyp(w.player.x - e.x, w.player.y - e.y) <= U.sight) e.aggro = true; return !!e.aggro; }
function drift(e, r, w, p, roused, dt) {
  const E = U.eye, far = roused && hyp(p.x - e.x, p.y - e.y) > E.leash; r.drift -= dt;
  if (far) { steer(e, w, p.x, p.y, E.speed * (r.closed ? U.closes.speed : 1), dt); r.drift = 0; return; } // she is far off: it comes back for her
  if (r.drift <= 0 || hyp(r.dx - e.x, r.dy - e.y) <= E.reach) { r.drift = E.repick; const n = (r.dt = (Number(r.dt) || 0) + 1), a = frac(`${e.id}:sw:drift:${n}`) * TAU, m = E.wander * (.6 + .4 * frac(`${e.id}:sw:driftR:${n}`));
    r.dx = clamp(e.x + Math.cos(a) * m, lo(), hi(w)); r.dy = clamp(e.y + Math.sin(a) * m, lo(), hi(w)); }
  steer(e, w, r.dx, r.dy, E.speed * (r.closed ? U.closes.speed : 1) * (roused ? 1 : .4), dt);
}
// A Ground Strike: a crackle mark under her, its bolt `arm` s later (at most `cap` live).
function layStrike(e, r, s, w, Fx, x, y) {
  let live = 0; for (const S of Fx.strikes) if (S.on && S.kind === 0) live++; if (live >= U.strike.cap) return false; const i = takeIndex(Fx.strikes); if (i < 0) return false;
  const S = Fx.strikes[i], arm = U.strike.arm * pace(e, s); S.on = true; S.kind = 0; S.x = x; S.y = y; S.t = arm; S.total = arm; S.mark = mark(Fx, "crackle", x, y, { r: U.strike.radius, warn: arm, total: arm }); r.strikes++; return true;
}

// ---------------------------------------------------------------- choosing a move
export function moveAllowed(e, r, id) { if (id === "swHail") return unbroken(e) > 0; return true; }
const READY = new Array(STORMWHEEL_CHOSEN.length);
function pickMove(e, r, s, w, T) {
  let n = 0, sum = 0; const d = hyp(T.x - e.x, T.y - e.y);
  for (const id of STORMWHEEL_CHOSEN) { if ((r.cd[id] || 0) > 0) continue; const a = A_(id); if (d < a.range[0] || d > a.range[1]) continue; if (e.packAttacks && !e.packAttacks.includes(id)) continue; if (!moveAllowed(e, r, id)) continue; READY[n++] = id; }
  if (!n) { r.gap = .3; return false; }
  for (let i = 0; i < n; i++) if (READY[i] !== r.last || n === 1) sum += STORMWHEEL_WEIGHTS[READY[i]] || 1;
  let k = frac(`${e.id}:sw:pick:${r.seq}`) * sum, id = READY[0];
  for (let i = 0; i < n; i++) { if (READY[i] === r.last && n > 1) continue; k -= STORMWHEEL_WEIGHTS[READY[i]] || 1; if (k < 0) { id = READY[i]; break; } }
  startMove(e, r, s, w, T, id); return true;
}
function startMove(e, r, s, w, T, id) {
  r.move = id; r.phase = "windup"; r.mt = r.total = windup(e, s, id); r.seq++; r.last = id;
  const d = r.d; d.k = 0; d.n = 0; d.hit = false; d.ring = -1; d.ring2 = -1; d.fired = 0; d.tx = T.x; d.ty = T.y; for (let i = 0; i < d.list.length; i++) d.list[i] = -1;
  START[id](e, r, w, T, d);
}
function toPhase(r, phase, t) { r.phase = phase; r.mt = t; r.total = t; }
function endMove(e, r) { const id = r.move; clearMove(e); r.move = null; r.phase = null; e.swOut = 0; if (id) { r.cd[id] = A_(id).cooldown; r.gap = U.gap; } }
function runMove(e, r, s, w, T, dt) { r.mt -= dt; RUN[r.move](e, r, s, w, T, r.d, dt); if (r.move && r.phase === "recover" && r.mt <= 0) endMove(e, r); }

// ---------------------------------------------------------------- the moves
// Hail Volley's targets: the first on her, the rest round her at hashed angles and distances (one target a hailstone still whole).
function layHail(e, r, d, x, y) {
  const Fx = stormwheelPools(e), H = U.hail; let k = 0;
  for (let i = 0; i < U.stones.count; i++) { if (hailBroken(e, i)) continue; let tx = x, ty = y;
    if (k > 0) { const a = frac(`${e.id}:sw:hail:${r.seq}:${i}`) * TAU, m = H.min + (H.spread - H.min) * frac(`${e.id}:sw:hailR:${r.seq}:${i}`); tx = x + Math.cos(a) * m; ty = y + Math.sin(a) * m; }
    if (d.list[i] >= 0) { const q = Fx.marks[d.list[i]]; q.x = tx; q.y = ty; } else d.list[i] = mark(Fx, "hail", tx, ty, { r: H.radius, warn: r.mt + .3 + H.step * k, n: i }); k++; }
  d.n = k;
}
const START = {
  swHail(e, r, w, T, d) { layHail(e, r, d, T.x, T.y); },
  swShear(e, r, w, T, d) { // the lurch: one of eight headings (hashed), the first whose end stays inside the section
    const base = hashSeed(`${e.id}:sw:shear:${r.seq}`) % 8, L = U.shear.lurch; d.a = base * TAU / 8;
    for (let k = 0; k < 8; k++) { const a = ((base + k * 3) % 8) * TAU / 8, x = e.x + Math.cos(a) * L, y = e.y + Math.sin(a) * L; if (x >= lo() && y >= lo() && x <= hi(w) && y <= hi(w)) { d.a = a; break; } }
    d.lx = Math.cos(d.a); d.ly = Math.sin(d.a); e.swShearA = d.a; d.ring = mark(stormwheelPools(e), "arrow", e.x, e.y, { a: d.a, r: L, warn: r.total }); w.say?.(U.text.shear); },
  swFunnel(e, r, w, T, d) { const Fx = stormwheelPools(e); d.ring = mark(Fx, "funnel", T.x, T.y, { r: U.funnel.radius, warn: r.total });
    if (r.closed) { const a = frac(`${e.id}:sw:funnel2:${r.seq}`) * TAU, m = U.funnel.radius * 1.4; d.x2 = clamp(T.x + Math.cos(a) * m, lo(), hi(w)); d.y2 = clamp(T.y + Math.sin(a) * m, lo(), hi(w));
      d.ring2 = mark(Fx, "funnel", d.x2, d.y2, { r: U.funnel.radius, warn: r.total + U.funnel.pairDelay, n: 1 }); }
    w.say?.(U.text.funnel); },
};
const RUN = {
  swHail(e, r, s, w, T, d, dt) { const a = A_("swHail"), Fx = stormwheelPools(e);
    if (r.phase === "windup") { const k = 1 - r.mt / (r.total || 1); if (k < .5) { d.tx = T.x; d.ty = T.y; layHail(e, r, d, T.x, T.y); } // the volley tracks her, then commits
      if (r.mt <= 0) { let k2 = 0; for (let i = 0; i < U.stones.count; i++) { if (d.list[i] < 0 || hailBroken(e, i)) continue; const j = takeIndex(Fx.hail); if (j < 0) continue; const q = Fx.marks[d.list[i]], H = Fx.hail[j]; hailAt(e, i, PT);
          H.on = true; H.i = i; H.x0 = H.x = PT.x; H.y0 = H.y = PT.y; H.z0 = H.z = PT.z; H.tx = q.x; H.ty = q.y; H.t = 0; H.total = .3 + U.hail.step * k2; H.mark = d.list[i]; e.swOut = (Number(e.swOut) || 0) | (1 << i); k2++; }
        toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
  },
  swShear(e, r, s, w, T, d, dt) { const a = A_("swShear"), Sh = U.shear;
    if (r.phase === "windup") { e.swShearK = clamp(1 - r.mt / (r.total || 1), 0, 1) * .6; if (r.mt <= 0) toPhase(r, "active", a.active); return; }
    if (r.phase === "active") { e.swShearK = 1; const step = Sh.lurch / a.active * dt; e.x = clamp(e.x + d.lx * step, lo(), hi(w)); e.y = clamp(e.y + d.ly * step, lo(), hi(w));
      const p = w.player; if (p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= U.ring + 1) { DIR.x = d.lx; DIR.y = d.ly; w.throwPlayer?.(e, DIR, Sh.pull * dt); }
      const q = d.ring >= 0 ? stormwheelPools(e).marks[d.ring] : null; if (q) { q.x = e.x; q.y = e.y; q.r = Math.max(0, q.r - step); }
      if (r.mt <= 0) { unmark(stormwheelPools(e), d.ring); d.ring = -1; toPhase(r, "recover", a.recover); } return; }
    e.swShearK = ease(e.swShearK, 0, dt * 3);
  },
  swFunnel(e, r, s, w, T, d, dt) { const a = A_("swFunnel"), Fx = stormwheelPools(e), F = U.funnel;
    if (r.phase === "windup") { const k = 1 - r.mt / (r.total || 1), q = d.ring >= 0 ? Fx.marks[d.ring] : null; if (k < F.track && q) { d.tx = T.x; d.ty = T.y; q.x = T.x; q.y = T.y; }
      if (r.mt <= 0) { unmark(Fx, d.ring); d.ring = -1; funnelStrike(e, w, Fx, d.tx, d.ty);
        if (d.ring2 >= 0) { const i = takeIndex(Fx.strikes); if (i >= 0) { const S = Fx.strikes[i]; S.on = true; S.kind = 1; S.x = d.x2; S.y = d.y2; S.t = F.pairDelay; S.total = F.pairDelay; S.mark = d.ring2; } else unmark(Fx, d.ring2); d.ring2 = -1; }
        toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
  },
};
const DIR = { x: 0, y: 0 };
function funnelStrike(e, w, Fx, x, y) {
  const p = w.player, F = U.funnel; burst(Fx, 1, x, y, F.radius * 1.2, .55); w.shake?.(.16, .35);
  const dx = p.x - x, dy = p.y - y, m = hyp(dx, dy); if (p.hp > 0 && m <= F.radius + .2 && hurt(e, w, "swFunnel")) { DIR.x = m > .05 ? dx / m : 1; DIR.y = m > .05 ? dy / m : 0; w.throwPlayer?.(e, DIR, F.throw); }
}

// ---------------------------------------------------------------- the pools each frame: marks age, strikes land, hail falls, bursts fade
function tickPools(e, Fx, w, dt) {
  const p = w.player, alive = !e.dead && !!p;
  for (const q of Fx.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  for (const q of Fx.marks) { if (!q.on) continue; q.t += dt; if (q.warn > 0) q.warn = Math.max(0, q.warn - dt); if (q.t > 12) q.on = false; } // a stray mark never lingers
  for (const S of Fx.strikes) { if (!S.on) continue; S.t -= dt; if (S.t > 0) continue; S.on = false; unmark(Fx, S.mark); S.mark = -1; if (!alive) continue;
    if (S.kind === 1) { funnelStrike(e, w, Fx, S.x, S.y); continue; }
    burst(Fx, 0, S.x, S.y, U.strike.radius * 1.4, .4); w.shake?.(.06, .15);
    if (p.hp > 0 && hyp(p.x - S.x, p.y - S.y) <= U.strike.radius + .15) { const A = A_("swStrike"); hurt(e, w, "swStrike", (Number(e.swSoak) || 0) > 0 ? 1 : A.dry / A.damage); } }
  for (const H of Fx.hail) { if (!H.on) continue; H.t += dt; const k = clamp(H.t / (H.total || 1), 0, 1); H.x = H.x0 + (H.tx - H.x0) * k; H.y = H.y0 + (H.ty - H.y0) * k; H.z = H.z0 * (1 - k) + Math.sin(Math.PI * k) * 1.2;
    if (k < 1) continue; H.on = false; unmark(Fx, H.mark); H.mark = -1; burst(Fx, 4, H.tx, H.ty, U.hail.radius, .3);
    const I = U.hail.ice; w.addEffect?.({ kind: "iceSlick", owner: e.id, x: H.tx, y: H.ty, radius: I.radius, arming: 0, life: I.life, total: I.life, damage: 0, slow: I.slow });
    if (alive && p.hp > 0 && hyp(p.x - H.tx, p.y - H.ty) <= U.hail.radius + .15) hurt(e, w, "swHail"); }
}
export const stormwheelClosed = (e) => !!e && isStormwheel(e) && !!e.swRun?.closed;
