// The Lodestar Keel's runtime (lodestar-keel.ts holds every number). It runs its own frame (keelFrame, called by monster-pack.ts
// updatePackMonster before the shared brain, which it never uses): its drift over her, its two field clocks (the Tilt, and once it has
// capsized the slope's pulses and the seedfall), its moves, Capsize at `capsize.at` of its health, and its pools. Every blow is marked
// first: the lanes of a Root Lash, the boulders' spots, the Keel Drop's growing shadow, the seeds' spots; the Tilt's heading is shown by
// the ground streaming that way through its wind-up (e.keelWarn, e.keelLeanX / e.keelLeanY).
//
// The slope moves her through the world's own pull (w.pull with `brink`: it never carries her onto lethal ground, and a dodge, the
// boat or the pull's own guards stop it), aimed at a point far down the slope; airborne or underground she does not slide (e.keelHerAir,
// set by lodestar-keel-hooks.ts each frame). Lodestone Pull drags her toward its eye the same way, times her gear (e.keelGear, the
// hooks'). Hanging, it takes KEEL.taken.aloft of every blow; grounded by its Keel Drop, KEEL.taken.grounded (e.foldTaken: the shared
// damage-taken multiple game.ts's melee path and hit-cast-passives.ts vulnScale read, the Unfolder's first).
//
// Bounded for the phone: its pools are made once on the creature (e.keelFx, KEEL_CAPS: marks, boulders, thorns, bursts); a move's working
// record (e.keelRun.d) is made once and reused; nothing is allocated per frame. Every choice is hashed from its id and its counters: no
// Math.random. A reload resumes no move (resetKeelRuntime): it hangs and drifts again; its boulders, thorns and marks go; its phase
// (Capsize) is read from its health, so it is the same after a load (upright at once, no announcement).
//
// The pose contract the art reads (never timing): e.keelAlt (tiles up: the keel's tip), e.keelRoll (0 hanging point-down .. 1 upright),
// e.keelYaw (its slow turn), e.keelFin (-1..1 the fins' pivot), e.keelEye (0..1 its eye's glow), e.keelPullK (0..1 the pull), e.keelLean
// (0..1 the slope's strength now) with e.keelLeanX / e.keelLeanY (its heading), e.keelWarn (0..1 a Tilt's wind-up), e.keelLash (0..1 the
// roots whipping) with e.keelLashA (its heading), e.keelGrounded, e.keelMove, e.keelK (0..1 the move's phase).
import { hashSeed } from "./random.ts";
import { KEEL, KEEL_ATTACKS, KEEL_CAPS, KEEL_WEIGHTS, KEEL_PICKED, isKeel } from "./lodestar-keel.ts";

const TAU = Math.PI * 2, U = KEEL, A_ = (id) => KEEL_ATTACKS[id];
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
const ease = (v, to, k) => (Number(v) || 0) + (to - (Number(v) || 0)) * Math.min(1, k);
const easeTo = (v, to, rate, dt) => { const a = Number.isFinite(v) ? v : to, d = to - a, s = rate * dt; return Math.abs(d) <= s ? to : a + Math.sign(d) * s; };
let K = null; // monster-pack.ts hands over its helpers once (damageOf, windupScale)
export function installKeelKit(kit) { K = kit; }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const KEEL_FX_VERSION = 1;
function poolOf(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshMark = () => ({ on: false, kind: "", x: 0, y: 0, a: 0, r: 0, len: 0, warn: 0, total: 0, t: 0, n: 0 });
const freshBoulder = () => ({ on: false, phase: "", x: 0, y: 0, vx: 0, vy: 0, t: 0, wait: 0, hit: false, spin: 0, mark: -1 });
const freshThorn = () => ({ on: false, x: 0, y: 0, t: 0 });
const freshBurst = () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, total: 0 });
export function keelPools(e) {
  if (e.keelFx && e.keelFx.v === KEEL_FX_VERSION && Array.isArray(e.keelFx.marks)) return e.keelFx;
  const C = KEEL_CAPS;
  e.keelFx = { v: KEEL_FX_VERSION, clock: 0, marks: poolOf(C.marks, freshMark), boulders: poolOf(C.boulders, freshBoulder), thorns: poolOf(C.thorns, freshThorn), bursts: poolOf(C.bursts, freshBurst) };
  return e.keelFx;
}
const takeIndex = (list) => { for (let i = 0; i < list.length; i++) if (!list[i].on) return i; return -1; };
export function keelLive(e, kind) { const L = e?.keelFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on) n++; return n; }
function burst(Fx, kind, x, y, r, total) { const i = takeIndex(Fx.bursts); if (i < 0) return; const q = Fx.bursts[i]; q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; }
function mark(Fx, kind, x, y, o) { const i = takeIndex(Fx.marks); if (i < 0) return -1; const q = Fx.marks[i]; q.on = true; q.kind = kind; q.x = x; q.y = y; q.a = o.a ?? 0; q.r = o.r ?? 0; q.len = o.len ?? 0; q.warn = o.warn ?? 0; q.total = o.total ?? q.warn; q.t = 0; q.n = o.n ?? 0; return i; }
function clearMoveMarks(e) { const Fx = e.keelFx; if (!Fx) return; for (const q of Fx.marks) if (q.kind !== "seed") q.on = false; }
export function clearKeelPools(e) { const Fx = e.keelFx; if (!Fx) return; for (const k of ["marks", "boulders", "thorns", "bursts"]) for (const q of Fx[k]) q.on = false; }

// ---------------------------------------------------------------- the pose contract's rest; the run record; a reload
export const keelPoseDefaults = () => ({ keelAlt: U.hover, keelRoll: 0, keelYaw: 0, keelFin: 0, keelEye: .3, keelPullK: 0, keelLean: 0, keelLeanX: 1, keelLeanY: 0, keelWarn: 0,
  keelLash: 0, keelLashA: 0, keelGrounded: false, keelMove: null, keelK: 0, keelGear: 1, keelHerAir: false, foldTaken: U.taken.aloft });
const freshRun = () => ({ v: 1, move: null, phase: null, mt: 0, total: 0, seq: 0, cd: {}, gap: U.first, last: null, fight: 0, orbit: 0,
  dropIn: U.drop.firstAt, dropN: 0, tiltIn: U.tilt.firstAt, tiltPhase: null, tiltT: 0, tiltN: 0, hx: 1, hy: 0, had: false,
  capsized: false, capT: 0, pulseT: 0, pulseN: 0, seedIn: 0, seedN: 0, thornAt: 0, pullAt: 0,
  d: { tx: 0, ty: 0, a: 0, hit: false, slammed: false, laid: 0, lanes: 0 } });
export function keelRunOf(e) { if (!e.keelRun || e.keelRun.v !== 1 || !e.keelRun.d) e.keelRun = freshRun(); return e.keelRun; }
// A reload (monster-pack.ts resetPackRuntime): no move resumes; it hangs and drifts; its marks, boulders and thorns go; the slope rights
// itself and its clocks start again from their first waits (a lean or a drop never lands from before a load).
export function resetKeelRuntime(e) {
  const r = keelRunOf(e); if (r.move) endMove(e, r, false); r.gap = Math.max(r.gap, U.first); r.tiltPhase = null; r.tiltIn = Math.max(r.tiltIn, U.tilt.firstAt); r.dropIn = Math.max(r.dropIn, U.drop.firstAt);
  r.pulseT = 0; r.seedIn = U.capsize.seedEvery; clearKeelPools(e);
  Object.assign(e, { keelLean: 0, keelWarn: 0, keelLash: 0, keelPullK: 0, keelGrounded: false, keelMove: null, keelK: 0 }); e.keelAlt = U.hover; settleShell(e); return e;
}

// ---------------------------------------------------------------- damage and pacing
// A blow: its move's share of the creature's damage (the shared world-beast calibration; the game's packHurt adds the boss pace).
export function keelDmg(e, id, share = 1) { return Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (A_(id)?.damage ?? 1)) * share)); }
// A wind-up's length: the module's (or `base`), times the world-boss pacing the game turns on (monster-pack.ts packWindupScale; 1 bare).
const paced = (s, base) => base * Math.max(1, Number(K?.windupScale?.(s)) || 1);
const windup = (e, s, id) => paced(s, A_(id).windup);
function hurt(e, w, id, share = 1, jumpable = false) { const p = w.player; if (!(p.hp > 0)) return false; return !!w.hurt(e, keelDmg(e, id, share), { source: id, jumpable }); }

// ---------------------------------------------------------------- flight
const size = (w) => Number(w.width) || U.fly.size;
const lo = () => U.fly.inset, hi = (w) => size(w) - 1 - U.fly.inset;
function steer(e, w, tx, ty, speed, dt) {
  tx = clamp(tx, lo(), hi(w)); ty = clamp(ty, lo(), hi(w)); const dx = tx - e.x, dy = ty - e.y, m = hyp(dx, dy); if (m < 1e-4) { e.keelFin = ease(e.keelFin, 0, dt * 2); return; }
  const step = Math.min(m, speed * dt); e.x += dx / m * step; e.y += dy / m * step; if (Math.abs(dx) > .05) e.facingX = dx >= 0 ? 1 : -1;
  e.keelFin = ease(e.keelFin, clamp(dx / m * Math.min(1, m), -1, 1), dt * 2); // its fins pivot into the turn (presentation)
}
const RING = { x: 0, y: 0 };
function hangPoint(e, r, tx, ty, radius) { if (!r.orbit) r.orbit = hashSeed(`${e.id}:keel:orbit`) % 2 ? 1 : -1; const a = Math.atan2(e.y - ty, e.x - tx) + r.orbit * .3; RING.x = tx + Math.cos(a) * radius; RING.y = ty + Math.sin(a) * radius; return RING; }

// ---------------------------------------------------------------- the shell: what share of a blow it takes
function settleShell(e) { const g = !!e.keelGrounded && !e.dead; e.untargetable = false; e.foldTaken = e.dead ? 1 : g ? U.taken.grounded : U.taken.aloft; }
export const keelGrounded = (e) => !!e && isKeel(e) && !!e.keelGrounded && !e.dead;

// ---------------------------------------------------------------- the slope (one global vector: nothing per actor)
const FAR = 40, DOWN = { x: 0, y: 0 };
function slide(e, w, hx, hy, speed, dt) { // her: the world pull toward a point far down the slope (`brink`: never onto lethal ground)
  const p = w.player; if (!(p.hp > 0) || e.keelHerAir || !(speed > 0)) return; DOWN.x = p.x + hx * FAR; DOWN.y = p.y + hy * FAR; w.pull?.(DOWN, speed * dt, FAR * 2, true);
}
// Its heading: from her toward its root mass (so the slope carries her into its roots), turned by a hashed one of `turns`.
function headingToward(e, w, key, turns) { const p = w.player, dx = e.x - p.x, dy = e.y - p.y, d = hyp(dx, dy); let a = d > .3 ? Math.atan2(dy, dx) : frac(`${key}:free`) * TAU; if (turns) a += turns[hashSeed(key) % turns.length]; return a; }
function lean(e, k, hx, hy) { e.keelLean = k; e.keelLeanX = hx; e.keelLeanY = hy; }
function tickTilt(e, r, s, w, dt) {
  const T = U.tilt;
  if (r.capsized) { // Capsize: the slope pulses, back and forth (`pulse` s each), at its own gentler speed; no long tilt
    if (r.capT < U.capsize.roll) { lean(e, 0, r.hx, r.hy); e.keelWarn = 0; return; }
    r.pulseT -= dt; if (r.pulseT <= 0) { r.pulseT = U.capsize.pulse; r.pulseN++; if (r.pulseN % 2) { const a = headingToward(e, w, `${e.id}:keel:pulse:${r.pulseN}`, null); r.hx = Math.cos(a); r.hy = Math.sin(a); } else { r.hx = -r.hx; r.hy = -r.hy; } r.had = true; }
    lean(e, U.capsize.speed / T.speed, r.hx, r.hy); e.keelWarn = 0; slide(e, w, r.hx, r.hy, U.capsize.speed, dt); return;
  }
  if (r.tiltPhase === null) { r.tiltIn -= dt; e.keelWarn = 0; lean(e, ease(e.keelLean, 0, dt * 4), r.hx, r.hy); if (r.tiltIn > 0) return;
    r.tiltN++; const a = headingToward(e, w, `${e.id}:keel:tilt:${r.tiltN}`, T.turns); r.hx = Math.cos(a); r.hy = Math.sin(a); r.tiltPhase = "warn"; r.tiltT = paced(s, T.windup); r.tiltTotal = r.tiltT; w.say?.(U.text.tilt); }
  if (r.tiltPhase === "warn") { r.tiltT -= dt; e.keelWarn = clamp(1 - r.tiltT / (r.tiltTotal || 1), 0, 1); lean(e, 0, r.hx, r.hy); if (r.tiltT <= 0) { r.tiltPhase = "lean"; r.tiltT = T.active; r.had = true; w.shake?.(.06, .4); } return; }
  r.tiltT -= dt; e.keelWarn = 0; lean(e, 1, r.hx, r.hy); slide(e, w, r.hx, r.hy, T.speed, dt);
  if (r.tiltT <= 0) { r.tiltPhase = null; r.tiltIn = T.every - paced(s, T.windup) - T.active; if (r.tiltIn < 0) r.tiltIn = 0; }
}

// ---------------------------------------------------------------- every frame
// True when its frame is spent (always, but for a retreat with somewhere to go: then monster-pack.ts's fleeStep carries it home).
export function keelFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const Fx = keelPools(e), r = keelRunOf(e); Fx.clock += dt;
  if (!Number.isFinite(e.keelAlt)) Object.assign(e, keelPoseDefaults());
  if (!(Number(e.bodyRadius) >= U.radius)) e.bodyRadius = U.radius;
  if (!Number.isFinite(e.keelHomeX)) { e.keelHomeX = e.x; e.keelHomeY = e.y; }
  tickPools(Fx, dt);
  if (e.dead) { if (r.move) endMove(e, r, false); clearKeelPools(e); lean(e, 0, r.hx, r.hy); e.keelWarn = 0; e.keelPullK = 0; e.keelLash = 0; e.keelGrounded = false; e.keelAlt = Math.max(0, (Number(e.keelAlt) || 0) - dt * 1.2); e.keelEye = Math.max(0, (Number(e.keelEye) || 0) - dt * .6); settleShell(e); return true; }
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // a stagger never moves a mountain
  e.keelYaw = ((Number(e.keelYaw) || 0) + dt * .08) % (TAU * 64);
  // Capsize: from `capsize.at` of its health (read from its health, so a load or a pursuit is in the same phase; loaded, it is upright at once)
  const share = e.maxHp > 0 ? clamp((Number(e.hp) || 0) / e.maxHp, 0, 1) : 1;
  if (!r.capsized && share <= U.capsize.at) { r.capsized = true; if (r.fight > 0) { r.capT = 0; r.tiltPhase = null; burst(Fx, 3, e.x, e.y, 4, 1.2); w.shake?.(.2, .9); w.say?.(U.text.capsize); } else r.capT = U.capsize.roll; r.seedIn = U.capsize.seedEvery; r.pulseT = 0; }
  if (r.capsized) r.capT += dt; e.keelRoll = r.capsized ? clamp(r.capT / U.capsize.roll, 0, 1) : ease(e.keelRoll, 0, dt * 2);
  if (e.fleeTo || e.retreating) { if (r.move) endMove(e, r, false); clearMoveMarks(e); lean(e, 0, r.hx, r.hy); e.keelWarn = 0; e.keelPullK = 0; e.keelLash = ease(e.keelLash, 0, dt * 4); e.keelGrounded = false; e.keelAlt = easeTo(e.keelAlt, U.hover + 2, 1.5, dt); e.keelEye = ease(e.keelEye, .2, dt); settleShell(e); return !e.fleeTo; }
  const roused = wake(e, w);
  if (roused) { r.fight += dt; for (const id in r.cd) if (r.cd[id] > 0) r.cd[id] = Math.max(0, r.cd[id] - dt); if (r.move !== "keelDrop") r.dropIn -= dt; tickTilt(e, r, s, w, dt); if (r.capsized) tickSeeds(e, r, w, dt); }
  else { lean(e, ease(e.keelLean, 0, dt * 4), r.hx, r.hy); e.keelWarn = 0; }
  tickBoulders(e, r, w, dt); tickThorns(e, r, w, dt);
  if (r.move) runMove(e, r, s, w, dt);
  else {
    const p = w.player, at = roused ? hangPoint(e, r, p.x, p.y, U.fly.standoff) : hangPoint(e, r, e.keelHomeX, e.keelHomeY, 2.5); steer(e, w, at.x, at.y, U.fly.speed * (roused ? 1 : .4), dt);
    e.keelAlt = easeTo(e.keelAlt, U.hover, 2, dt); e.keelLash = ease(e.keelLash, 0, dt * 4); e.keelPullK = ease(e.keelPullK, 0, dt * 4); e.keelEye = ease(e.keelEye, .3, dt * 2);
    if (roused) { r.gap = Math.max(0, r.gap - dt); if (r.gap <= 0 && !(r.capsized && r.capT < U.capsize.roll)) { if (r.dropIn <= 0) startMove(e, r, s, w, "keelDrop"); else pickMove(e, r, s, w); } }
  }
  e.keelMove = r.move; settleShell(e);
  return true;
}
// Roused: it has seen her (within its sight) or been struck (the game's alert sets aggro).
function wake(e, w) { if (!e.aggro && w.player.hp > 0 && hyp(w.player.x - e.x, w.player.y - e.y) <= U.fly.sight) e.aggro = true; return !!e.aggro; }

// ---------------------------------------------------------------- choosing a move
// Ready: its cooldown run down; within its range; never the same twice running when another is ready. A weighted pick, hashed from
// its id and its move count. The Keel Drop has its own clock (r.dropIn), the Tilt and the seedfall theirs.
const READY = new Array(KEEL_PICKED.length);
function pickMove(e, r, s, w) {
  let n = 0, sum = 0; const p = w.player, d = hyp(p.x - e.x, p.y - e.y);
  for (const id of KEEL_PICKED) { if ((r.cd[id] || 0) > 0) continue; const a = A_(id); if (d < a.range[0] || d > a.range[1]) continue; if (e.packAttacks && !e.packAttacks.includes(id)) continue; READY[n++] = id; }
  if (!n) { r.gap = .3; return false; }
  for (let i = 0; i < n; i++) if (READY[i] !== r.last || n === 1) sum += KEEL_WEIGHTS[READY[i]] || 1;
  let k = frac(`${e.id}:keel:pick:${r.seq}`) * sum, id = READY[0];
  for (let i = 0; i < n; i++) { if (READY[i] === r.last && n > 1) continue; k -= KEEL_WEIGHTS[READY[i]] || 1; if (k < 0) { id = READY[i]; break; } }
  startMove(e, r, s, w, id); return true;
}
function startMove(e, r, s, w, id) {
  if (e.packAttacks && !e.packAttacks.includes(id)) { if (id === "keelDrop") r.dropIn = 1e9; return; } // a test's arena that knows other moves only
  r.move = id; r.phase = "windup"; r.mt = r.total = windup(e, s, id); r.seq++; if (id !== "keelDrop") r.last = id;
  const d = r.d, p = w.player; d.hit = false; d.slammed = false; d.laid = 0; d.lanes = 0; d.tx = p.x; d.ty = p.y; d.a = Math.atan2(p.y - e.y, p.x - e.x);
  START[id](e, r, w, d);
}
function toPhase(r, phase, t) { r.phase = phase; r.mt = t; r.total = t; }
function endMove(e, r, cool = true) {
  const id = r.move; clearMoveMarks(e); r.move = null; r.phase = null; e.keelK = 0; e.keelGrounded = false; e.keelPullK = 0;
  if (!id) return; if (cool) { r.cd[id] = A_(id).cooldown; r.gap = U.gap; }
  if (id === "keelDrop") { r.dropN++; const E = U.drop.every; r.dropIn = E[0] + frac(`${e.id}:keel:drop:${r.dropN}`) * (E[1] - E[0]); }
}
function runMove(e, r, s, w, dt) {
  r.mt -= dt; e.keelK = clamp(1 - r.mt / (r.total || 1), 0, 1);
  RUN[r.move](e, r, w, r.d, dt);
  if (r.move && r.phase === "recover" && r.mt <= 0) endMove(e, r);
}

// ---------------------------------------------------------------- the shapes' hit tests
// A lane: from (x, y) along heading a, `len` long, `half` wide either side.
export function inLane(px, py, x, y, a, len, half) { const c = Math.cos(a), s = Math.sin(a), dx = px - x, dy = py - y, u = dx * c + dy * s, v = -dx * s + dy * c; return u >= -half && u <= len && Math.abs(v) <= half; }
export const inDisc = (px, py, x, y, r) => hyp(px - x, py - y) <= r;
export const inThorn = (px, py, q) => Math.abs(px - q.x) <= U.capsize.thornHalf && Math.abs(py - q.y) <= U.capsize.thornHalf;

// ---------------------------------------------------------------- the moves
const START = {
  keelPull(e, r, w, d) { const Fx = keelPools(e); d.laid = mark(Fx, "pull", e.x, e.y, { r: U.pull.near + U.radius, warn: r.total }); },
  keelLash(e, r, w, d) { layLanes(e, r, d); },
  keelShed(e, r, w, d) { const Fx = keelPools(e), C = U.shed, p = w.player, a0 = frac(`${e.id}:keel:shed:${r.seq}`) * TAU;
    for (let i = 0; i < C.boulders; i++) { const a = a0 + i * TAU / Math.max(1, C.boulders - 1), x = i === 0 ? p.x : p.x + Math.cos(a) * C.ring, y = i === 0 ? p.y : p.y + Math.sin(a) * C.ring;
      mark(Fx, "spot", clamp(x, lo(), hi(w)), clamp(y, lo(), hi(w)), { r: C.radius, warn: r.total + C.fall + i * C.stagger, n: i }); } },
  keelDrop(e, r, w, d) { const Fx = keelPools(e); d.laid = mark(Fx, "shadow", d.tx, d.ty, { r: U.drop.radius, warn: r.total }); },
};
// The Root Lash's lanes: the middle one at her, the others `spread` either side; re-laid while it tracks.
function layLanes(e, r, d) { const Fx = keelPools(e), C = U.lash; for (const q of Fx.marks) if (q.kind === "lane") q.on = false;
  for (let i = 0; i < C.lanes; i++) { const o = (i - (C.lanes - 1) / 2) * C.spread; mark(Fx, "lane", e.x, e.y, { a: d.a + o, r: C.half, len: C.length, warn: r.mt, total: r.total, n: i }); } d.lanes = C.lanes; }
const RUN = {
  keelPull(e, r, w, d, dt) { const a = A_("keelPull"), C = U.pull, p = w.player;
    if (r.phase === "windup") { e.keelEye = ease(e.keelEye, 1, dt * 3); e.keelPullK = ease(e.keelPullK, .4, dt * 3); if (r.mt <= 0) { toPhase(r, "active", a.active); r.pullAt = 0; w.say?.(U.text.pulled); } return; }
    if (r.phase === "active") { e.keelEye = 1; e.keelPullK = 1; const g = Number.isFinite(e.keelGear) && e.keelGear > 0 ? e.keelGear : 1, dd = hyp(p.x - e.x, p.y - e.y);
      if (dd > C.stop) w.pull?.(e, Math.min(dd - C.stop, C.speed * g * dt), C.reach, true);
      r.pullAt -= dt; if (r.pullAt <= 0 && dd <= C.near + U.radius) { r.pullAt = C.tick; hurt(e, w, "keelPull", C.tick); } // .4 a second, in ticks
      if (r.mt <= 0) { const Fx = keelPools(e); if (d.laid >= 0) Fx.marks[d.laid].on = false; toPhase(r, "recover", a.recover); } return; }
    e.keelPullK = ease(e.keelPullK, 0, dt * 4); e.keelEye = ease(e.keelEye, .3, dt * 2);
  },
  keelLash(e, r, w, d, dt) { const a = A_("keelLash"), C = U.lash, p = w.player;
    if (r.phase === "windup") { const k = 1 - r.mt / (r.total || 1); if (k < C.track) { d.a = Math.atan2(p.y - e.y, p.x - e.x); layLanes(e, r, d); } else for (const q of keelPools(e).marks) if (q.kind === "lane" && q.on) q.warn = Math.max(0, r.mt);
      e.keelLashA = d.a; e.keelLash = ease(e.keelLash, .35, dt * 4); if (r.mt <= 0) toPhase(r, "active", a.active); return; }
    if (r.phase === "active") { e.keelLash = 1; if (!d.hit && p.hp > 0) for (let i = 0; i < C.lanes; i++) { const o = (i - (C.lanes - 1) / 2) * C.spread; if (inLane(p.x, p.y, e.x, e.y, d.a + o, C.length + C.pad, C.half + C.pad)) { d.hit = true; hurt(e, w, "keelLash"); break; } }
      if (r.mt <= 0) { const Fx = keelPools(e); for (const q of Fx.marks) if (q.kind === "lane") { if (q.on) burst(Fx, 1, q.x + Math.cos(q.a) * q.len * .6, q.y + Math.sin(q.a) * q.len * .6, .8, .3); q.on = false; } toPhase(r, "recover", a.recover); } return; }
    e.keelLash = ease(e.keelLash, 0, dt * 3);
  },
  keelShed(e, r, w, d, dt) { const a = A_("keelShed"), C = U.shed;
    if (r.phase === "windup") { e.keelEye = ease(e.keelEye, .6, dt * 2); if (r.mt <= 0) { dropBoulders(e, r); toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
    void C;
  },
  keelDrop(e, r, w, d, dt) { const a = A_("keelDrop"), C = U.drop, p = w.player, Fx = keelPools(e);
    if (r.phase === "windup") { const k = 1 - r.mt / (r.total || 1); if (k < C.track) { d.tx = clamp(p.x, lo(), hi(w)); d.ty = clamp(p.y, lo(), hi(w)); const q = Fx.marks[d.laid]; if (q?.on) { q.x = d.tx; q.y = d.ty; } }
      steer(e, w, d.tx, d.ty, U.fly.fast, dt); e.keelAlt = k < .8 ? easeTo(e.keelAlt, U.hover + .5, 1.5, dt) : (U.hover + .5) * clamp((1 - k) / .2, 0, 1); e.keelEye = ease(e.keelEye, .8, dt * 2);
      if (r.mt <= 0) { e.x = d.tx; e.y = d.ty; e.keelAlt = 0; d.slammed = true; if (p.hp > 0 && inDisc(p.x, p.y, d.tx, d.ty, C.radius + C.pad)) hurt(e, w, "keelDrop"); const q = Fx.marks[d.laid]; if (q) q.on = false;
        burst(Fx, 2, d.tx, d.ty, C.radius + .6, .7); w.shake?.(.3, .6); w.say?.(U.text.drop); e.keelGrounded = true; toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { e.keelGrounded = true; e.keelAlt = 0; e.keelEye = 1; if (r.mt <= 0) { e.keelGrounded = false; toPhase(r, "recover", Math.max(a.recover, C.rise)); } return; }
    e.keelGrounded = false; e.keelAlt = easeTo(e.keelAlt, U.hover, U.hover / C.rise, dt);
  },
};

// ---------------------------------------------------------------- the boulders
// Shed at its spots' marks: each falls `fall` (+ `stagger` × i) s after the wind-up, strikes what is under it, then rolls downhill.
function dropBoulders(e, r) { const Fx = keelPools(e), C = U.shed; let i = 0;
  for (let m = 0; m < Fx.marks.length && i < Fx.boulders.length; m++) { const q = Fx.marks[m]; if (!q.on || q.kind !== "spot") continue; const b = Fx.boulders[i++];
    b.on = true; b.phase = "fall"; b.x = q.x; b.y = q.y; b.vx = 0; b.vy = 0; b.t = 0; b.wait = C.fall + q.n * C.stagger; b.hit = false; b.spin = 0; b.mark = m; }
}
function tickBoulders(e, r, w, dt) {
  const Fx = e.keelFx, C = U.shed, p = w.player; if (!Fx) return;
  for (const b of Fx.boulders) { if (!b.on) continue; b.t += dt;
    if (b.phase === "fall") { b.wait -= dt; if (b.wait > 0) continue; const q = Fx.marks[b.mark]; if (q && q.kind === "spot") q.on = false; burst(Fx, 1, b.x, b.y, C.radius + .3, .3);
      if (!b.hit && p.hp > 0 && inDisc(p.x, p.y, b.x, b.y, C.radius + C.pad)) { b.hit = true; hurt(e, w, "keelShed"); }
      // downhill: the slope's heading now, else the last one's, else toward her
      let hx = r.hx, hy = r.hy; if (!(e.keelLean > .05) && !r.had) { const dx = p.x - b.x, dy = p.y - b.y, m = hyp(dx, dy) || 1; hx = dx / m; hy = dy / m; }
      b.vx = hx * C.speed; b.vy = hy * C.speed; b.phase = "roll"; b.t = 0; continue; }
    if (b.phase === "roll") { if (e.keelLean > .05) { b.vx = ease(b.vx, r.hx * C.speed, dt * 2); b.vy = ease(b.vy, r.hy * C.speed, dt * 2); } // it follows the slope as it changes
      const nx = b.x + b.vx * dt, ny = b.y + b.vy * dt, open = typeof w.tileOpen === "function" ? w.tileOpen(nx + .5, ny + .5) : true;
      if (!open || nx < .5 || ny < .5 || nx > size(w) - 1.5 || ny > size(w) - 1.5 || b.t >= C.life) { b.phase = "crumble"; b.t = 0; burst(Fx, 1, b.x, b.y, C.radius, .35); continue; }
      b.x = nx; b.y = ny; b.spin += hyp(b.vx, b.vy) * dt / C.radius;
      if (!b.hit && p.hp > 0 && inDisc(p.x, p.y, b.x, b.y, C.radius + C.pad)) { b.hit = true; hurt(e, w, "keelShed", 1, true); } continue; } // a rolling boulder can be jumped
    if (b.t >= C.crumble) b.on = false; }
}

// ---------------------------------------------------------------- Capsize: the seedfall and its thorns
function tickSeeds(e, r, w, dt) {
  const C = U.capsize, Fx = keelPools(e), p = w.player; if (r.capT < C.roll) return;
  for (const q of Fx.marks) { if (!q.on || q.kind !== "seed" || q.warn > 0) continue; q.on = false; sprout(Fx, q.x, q.y); }
  r.seedIn -= dt; if (r.seedIn > 0) return; r.seedIn = C.seedEvery; r.seedN++;
  let x = p.x, y = p.y; if (r.seedN % C.onHer) { const a = frac(`${e.id}:keel:seed:${r.seedN}`) * TAU, d = .8 + frac(`${e.id}:keel:seedd:${r.seedN}`) * (C.seedRing - .8); x += Math.cos(a) * d; y += Math.sin(a) * d; }
  mark(Fx, "seed", clamp(Math.round(x), lo(), hi(w)), clamp(Math.round(y), lo(), hi(w)), { r: C.thornHalf, warn: C.seedWarn });
}
function sprout(Fx, x, y) { let q = null, old = null; for (const t of Fx.thorns) { if (!t.on) { q = t; break; } if (!old || t.t > old.t) old = t; } q ||= old; q.on = true; q.x = x; q.y = y; q.t = 0; burst(Fx, 4, x, y, .7, .3); }
function tickThorns(e, r, w, dt) {
  const Fx = e.keelFx, C = U.capsize, p = w.player; if (!Fx) return; let under = false;
  for (const q of Fx.thorns) { if (!q.on) continue; q.t += dt; if (q.t >= C.thornLife) { q.on = false; continue; } if (inThorn(p.x, p.y, q)) under = true; }
  r.thornAt -= dt; if (under && r.thornAt <= 0 && p.hp > 0) { r.thornAt = C.thornTick; hurt(e, w, "keelThorn", 1, true); }
}
function tickPools(Fx, dt) {
  for (const q of Fx.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  for (const q of Fx.marks) { if (!q.on) continue; q.t += dt; if (q.warn > 0) q.warn = Math.max(0, q.warn - dt); if (q.t > 12) q.on = false; } // a stray mark never lingers
}
