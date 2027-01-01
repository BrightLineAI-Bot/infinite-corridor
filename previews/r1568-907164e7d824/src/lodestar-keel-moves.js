// The Lodestar Keel's runtime (lodestar-keel.ts holds every number). It runs its own frame (keelFrame, called by monster-pack.ts
// updatePackMonster before the shared brain, which it never uses): its walk over her on its strider legs, its two field clocks (the Tilt,
// and once it has capsized the slope's pulses and the seedfall), its moves, Capsize at `capsize.at` of its health, the Undercroft (she is
// inside it, caught under its Keel Drop), its flyers (keelFlyerFrame: their flight and shots; their blows run in its pools) and its pools.
// Every blow is marked first: the lanes of a Root Lash and of its Lance Bays, the spots of its boulders, salvo rockets and prize rockets,
// the Keel Drop's and the Bounding Slam's growing shadows, the Clamp's ring, the seeds' spots, a flyer's line or spot; the Tilt's heading
// is shown by the ground streaming that way through its wind-up (e.keelWarn, e.keelLeanX / e.keelLeanY).
//
// The slope moves her through the world's own pull (w.pull with `brink`: it never carries her onto lethal ground, and a dodge, the
// boat or the pull's own guards stop it), aimed at a point far down the slope; airborne or underground she does not slide (e.keelHerAir,
// set by lodestar-keel-hooks.ts each frame). Lodestone Pull and Clamp drag her toward its eye the same way, times her gear (e.keelGear, the
// hooks'). Standing, it takes KEEL.taken.aloft of every blow; grounded by its Keel Drop, KEEL.taken.grounded (e.foldTaken: the shared
// damage-taken multiple game.js?v=r1568-907164e7d824's melee path and hit-cast-passives.ts vulnScale read, the Unfolder's first).
//
// Bounded for the phone: its pools are made once on the creature (e.keelFx, KEEL_CAPS: marks, boulders, thorns, bursts, rings, rockets,
// beams); at most KEEL_CAPS.flyers flyers alive (made through the world's spawnMinion, noRewards); a move's working record (e.keelRun.d) is
// made once and reused; nothing is allocated per frame. Every choice is hashed from its id and its counters: no Math.random. A reload
// resumes no move (resetKeelRuntime): it stands and walks again; its boulders, thorns, rings, rockets, beams and marks go, she is out of the
// Undercroft, and its flyers go (a flyer reloaded ends at once); its phase (Capsize) is read from its health, so it is the same after a load
// (rolled over at once, no announcement).
//
// The pose contract the art reads (never timing): e.keelAlt (tiles up: the keel's tip), e.keelRoll (0 point-down .. 1 rolled over),
// e.keelYaw (its slow turn), e.keelFin (-1..1 its lean into a turn), e.keelEye (0..1 its eye's glow), e.keelPullK (0..1 the pull),
// e.keelClampK (0..1 the Clamp's flare), e.keelLean (0..1 the slope's strength now) with e.keelLeanX / e.keelLeanY (its heading),
// e.keelWarn (0..1 a Tilt's wind-up), e.keelLash (0..1 the root cables whipping) with e.keelLashA (its heading), e.keelGrounded,
// e.keelMove, e.keelK (0..1 the move's phase), e.keelWalk (tiles walked: the legs' gait) with e.keelHeadX / e.keelHeadY (the way it
// walks), e.keelCrouch (0..1 its legs coiled), e.keelAir (0..1 a leap's arc), e.keelBays (0..1 the salvo bays open), e.keelLance (0..1
// the lance lenses' glow), e.keelDoors (0..1 the hangar doors open), e.keelPrizeK (0..1 the fairground launcher raised), e.keelInside
// (0..1 she is inside: the Undercroft's view) with e.keelSlashN (blades so far) and e.keelSlashT (s since the last). A flyer:
// e.keelFlyZ (tiles up), e.keelFlyA (its heading), e.keelFlyFire (0..1 a shot), e.keelFlyLife (0..1 its fuel).
import { ensureTells, layTell, tickTells, clearTells, beastWindup } from "./beast-tells.js?v=r1568-907164e7d824";
import { hashSeed } from "./random.js?v=r1568-907164e7d824";
import { KEEL, KEEL_ATTACKS, KEEL_CAPS, KEEL_WEIGHTS, KEEL_PICKED, KEEL_FLYER_KIND, isKeel, isKeelFlyer } from "./lodestar-keel.js?v=r1568-907164e7d824";

const TAU = Math.PI * 2, U = KEEL, A_ = (id) => KEEL_ATTACKS[id];
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
const ease = (v, to, k) => (Number(v) || 0) + (to - (Number(v) || 0)) * Math.min(1, k);
const easeTo = (v, to, rate, dt) => { const a = Number.isFinite(v) ? v : to, d = to - a, s = rate * dt; return Math.abs(d) <= s ? to : a + Math.sign(d) * s; };
let K = null; // monster-pack.ts hands over its helpers once (damageOf, windupScale)
export function installKeelKit(kit) { K = kit; }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const KEEL_FX_VERSION = 2;
function poolOf(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshBoulder = () => ({ on: false, phase: "", x: 0, y: 0, vx: 0, vy: 0, t: 0, wait: 0, hit: false, spin: 0, mark: -1 });
const freshThorn = () => ({ on: false, x: 0, y: 0, t: 0 });
const freshBurst = () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, total: 0 });
// a ring (the Bounding Slam's): its centre, radius now, its end, its kind (0 spikes, 1 energy), whether it has struck
const freshRing = () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, max: 0, t: 0, hit: false, n: 0 });
// a rocket in flight: its kind (0 a salvo's, 1 a prize, 2 a flyer's), where it left (x0, y0 at z0 tiles up) and lands (x, y), its wait
// before it leaves, its flight, its mark
const freshRocket = () => ({ on: false, kind: 0, x0: 0, y0: 0, z0: 0, x: 0, y: 0, wait: 0, t: 0, total: 0, mark: -1, n: 0 });
// a beam (a lance's, a flyer's laser): from (x, y) along a, `len` long, `half` wide; its warning left, its fire left, struck
const freshBeam = () => ({ on: false, kind: 0, x: 0, y: 0, z: 0, a: 0, len: 0, half: 0, warn: 0, total: 0, fire: 0, fireTotal: 0, hit: false, n: 0, mk: -1 }); // mk: a flyer's line's tell
export function keelPools(e) {
  if (e.keelFx && e.keelFx.v === KEEL_FX_VERSION && Array.isArray(e.keelFx.marks)) { ensureTells(e.keelFx, "lodestarKeel"); return e.keelFx; } // a saved pool of older marks is made again (beast-tells.ts)
  const C = KEEL_CAPS;
  e.keelFx = { v: KEEL_FX_VERSION, clock: 0, marks: tellPoolOf(), boulders: poolOf(C.boulders, freshBoulder), thorns: poolOf(C.thorns, freshThorn), bursts: poolOf(C.bursts, freshBurst),
    rings: poolOf(C.rings, freshRing), rockets: poolOf(C.rockets, freshRocket), beams: poolOf(C.beams, freshBeam) };
  return e.keelFx;
}
const POOLS = Object.freeze(["marks", "boulders", "thorns", "bursts", "rings", "rockets", "beams"]);
const takeIndex = (list) => { for (let i = 0; i < list.length; i++) if (!list[i].on) return i; return -1; };
export function keelLive(e, kind) { const L = e?.keelFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on) n++; return n; }
function burst(Fx, kind, x, y, r, total) { const i = takeIndex(Fx.bursts); if (i < 0) return; const q = Fx.bursts[i]; q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; }
// Its warnings are beast tells (beast-tells.ts: BEAST_TELL_KINDS.lodestarKeel gives each kind's shape and severity; the geometry is the hit's).
const mark = (Fx, kind, x, y, o) => layTell(Fx.marks, "lodestarKeel", kind, x, y, o);
const tellPoolOf = () => { const F = { marks: null }; return ensureTells(F, "lodestarKeel"); };
const KEPT = Object.freeze(["seed", "rocket", "flyLine"]); // tells that outlive a move (a seed's, a rocket's in flight, a flyer's line)
function clearMoveMarks(e) { const Fx = e.keelFx; if (!Fx) return; clearTells(Fx.marks, KEPT); }
export function clearKeelPools(e) { const Fx = e.keelFx; if (!Fx) return; for (const k of POOLS) for (const q of Fx[k] || []) q.on = false; }

// ---------------------------------------------------------------- the pose contract's rest; the run record; a reload
export const keelPoseDefaults = () => ({ keelAlt: U.hover, keelRoll: 0, keelYaw: 0, keelFin: 0, keelEye: .3, keelPullK: 0, keelClampK: 0, keelLean: 0, keelLeanX: 1, keelLeanY: 0, keelWarn: 0,
  keelLash: 0, keelLashA: 0, keelGrounded: false, keelMove: null, keelK: 0, keelGear: 1, keelHerAir: false, foldTaken: U.taken.aloft,
  keelWalk: 0, keelHeadX: 1, keelHeadY: 0, keelCrouch: 0, keelAir: 0, keelBays: 0, keelLance: 0, keelDoors: 0, keelPrizeK: 0, keelInside: 0, keelSlashN: 0, keelSlashT: 9 });
const RUN_V = 2;
const freshRun = () => ({ v: RUN_V, move: null, phase: null, mt: 0, total: 0, seq: 0, cd: {}, gap: U.first, last: null, fight: 0, orbit: 0,
  dropIn: U.drop.firstAt, dropN: 0, tiltIn: U.tilt.firstAt, tiltPhase: null, tiltT: 0, tiltN: 0, hx: 1, hy: 0, had: false,
  capsized: false, capT: 0, pulseT: 0, pulseN: 0, seedIn: 0, seedN: 0, thornAt: 0, pullAt: 0, px: NaN, py: NaN,
  inside: false, insideT: 0, slashAt: 0, flyersMade: 0, rocketN: 0, beamN: 0,
  d: { tx: 0, ty: 0, a: 0, hit: false, slammed: false, laid: 0, laid2: -1, lanes: 0, hop: 0, stage: "", st: 0, sx: 0, sy: 0, volley: 0, fired: 0, shots: 0 } });
export function keelRunOf(e) { if (!e.keelRun || e.keelRun.v !== RUN_V || !e.keelRun.d) e.keelRun = freshRun(); return e.keelRun; }
// A flyer's end: gone with no reward (its time, its Keel gone, a reload).
function endFlyer(f) { f.hp = 0; f.dead = true; f.noRewards = true; f.rewarded = true; }
// A reload (monster-pack.ts resetPackRuntime): no move resumes; it stands and walks; its marks, boulders, thorns, rings, rockets and beams
// go; she is out of the Undercroft; the slope rights itself and its clocks start again from their first waits (a lean or a drop never
// lands from before a load). A flyer reloaded ends at once (the Keel makes new ones).
export function resetKeelRuntime(e) {
  if (isKeelFlyer(e)) { endFlyer(e); return e; }
  const r = keelRunOf(e); if (r.move) endMove(e, r, false); r.gap = Math.max(r.gap, U.first); r.tiltPhase = null; r.tiltIn = Math.max(r.tiltIn, U.tilt.firstAt); r.dropIn = Math.max(r.dropIn, U.drop.firstAt);
  r.pulseT = 0; r.seedIn = U.capsize.seedEvery; r.inside = false; r.insideT = 0; r.px = NaN; r.py = NaN; clearKeelPools(e);
  Object.assign(e, { keelLean: 0, keelWarn: 0, keelLash: 0, keelPullK: 0, keelClampK: 0, keelGrounded: false, keelMove: null, keelK: 0, keelCrouch: 0, keelAir: 0, keelBays: 0, keelLance: 0, keelDoors: 0, keelPrizeK: 0, keelInside: 0 });
  e.keelAlt = U.hover; settleShell(e); return e;
}

// ---------------------------------------------------------------- damage and pacing
// A blow: its move's share of the creature's damage (the shared world-beast calibration; the game's packHurt adds the boss pace).
export function keelDmg(e, id, share = 1) { return Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (A_(id)?.damage ?? 1)) * share)); }
// A wind-up's length: the module's (or `base`), times the world-boss pacing the game turns on (monster-pack.ts packWindupScale; 1 bare).
const paced = (s, base) => base * Math.max(1, Number(K?.windupScale?.(s)) || 1);
const windup = (e, s, id) => beastWindup(paced(s, A_(id).windup)); // never under the world-beast floor (beast-tells.ts)
function hurt(e, w, id, share = 1, jumpable = false, source = id) { const p = w.player; if (!(p.hp > 0)) return false; return !!w.hurt(e, keelDmg(e, id, share), { source, jumpable }); }
const dodging = (w) => (Number(w.player?.dodgeUntil) || 0) > (Number(w.now) || 0);

// ---------------------------------------------------------------- walking
const size = (w) => Number(w.width) || U.fly.size;
const lo = () => U.fly.inset, hi = (w) => size(w) - 1 - U.fly.inset;
function steer(e, w, tx, ty, speed, dt) {
  tx = clamp(tx, lo(), hi(w)); ty = clamp(ty, lo(), hi(w)); const dx = tx - e.x, dy = ty - e.y, m = hyp(dx, dy); if (m < 1e-4) { e.keelFin = ease(e.keelFin, 0, dt * 2); return; }
  const step = Math.min(m, speed * dt); e.x += dx / m * step; e.y += dy / m * step; if (Math.abs(dx) > .05) e.facingX = dx >= 0 ? 1 : -1;
  e.keelFin = ease(e.keelFin, clamp(dx / m * Math.min(1, m), -1, 1), dt * 2); // it leans into the turn (presentation)
}
// Its gait (presentation): every move of its body (its own steps, a retreat's, a leap's) is counted, the heading eased toward it.
function gait(e, r, dt) {
  if (!Number.isFinite(r.px)) { r.px = e.x; r.py = e.y; return; } const dx = e.x - r.px, dy = e.y - r.py, m = hyp(dx, dy); r.px = e.x; r.py = e.y;
  if (!(m > 1e-5) || m > 3) return; if (!(e.keelAir > .02)) e.keelWalk = ((Number(e.keelWalk) || 0) + m) % 1e4;
  const k = Math.min(1, dt * 3); let hx = ease(e.keelHeadX, dx / m, k), hy = ease(e.keelHeadY, dy / m, k); const n = hyp(hx, hy) || 1; e.keelHeadX = hx / n; e.keelHeadY = hy / n;
}
const RING = { x: 0, y: 0 };
function hangPoint(e, r, tx, ty, radius) { if (!r.orbit) r.orbit = hashSeed(`${e.id}:keel:orbit`) % 2 ? 1 : -1; const a = Math.atan2(e.y - ty, e.x - tx) + r.orbit * .3; RING.x = tx + Math.cos(a) * radius; RING.y = ty + Math.sin(a) * radius; return RING; }

// ---------------------------------------------------------------- the shell: what share of a blow it takes
function settleShell(e) { const g = !!e.keelGrounded && !e.dead; e.untargetable = false; e.foldTaken = e.dead ? 1 : g ? U.taken.grounded : U.taken.aloft; }
export const keelGrounded = (e) => !!e && isKeel(e) && !!e.keelGrounded && !e.dead;

// ---------------------------------------------------------------- the slope (one global vector: nothing per actor)
const FAR = 40, DOWN = { x: 0, y: 0 };
function slide(e, w, hx, hy, speed, dt) { // her: the world pull toward a point far down the slope (`brink`: never onto lethal ground)
  const p = w.player; if (!(p.hp > 0) || e.keelHerAir || !(speed > 0) || e.keelRun?.inside) return; DOWN.x = p.x + hx * FAR; DOWN.y = p.y + hy * FAR; w.pull?.(DOWN, speed * dt, FAR * 2, true);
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
// True when its frame is spent (always, but for a retreat with somewhere to go: then monster-pack.js?v=r1568-907164e7d824's fleeStep carries it home).
export function keelFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const Fx = keelPools(e), r = keelRunOf(e); Fx.clock += dt;
  if (!Number.isFinite(e.keelAlt) || !Number.isFinite(e.keelWalk)) Object.assign(e, keelPoseDefaults(), Number.isFinite(e.keelAlt) ? { keelAlt: e.keelAlt, keelRoll: e.keelRoll } : null);
  if (!(Number(e.bodyRadius) >= U.radius)) e.bodyRadius = U.radius;
  if (!Number.isFinite(e.keelHomeX)) { e.keelHomeX = e.x; e.keelHomeY = e.y; }
  tickPools(Fx, dt); gait(e, r, dt); e.keelSlashT = (Number(e.keelSlashT) || 0) + dt;
  if (e.dead) { if (r.move) endMove(e, r, false); outOfIt(e, r, w, false); clearKeelPools(e); endFlyers(e, w); lean(e, 0, r.hx, r.hy); e.keelWarn = 0; e.keelPullK = 0; e.keelClampK = 0; e.keelLash = 0; e.keelGrounded = false; e.keelAlt = Math.max(0, (Number(e.keelAlt) || 0) - dt * 1.2); e.keelEye = Math.max(0, (Number(e.keelEye) || 0) - dt * .6); e.keelInside = 0; relax(e, dt); settleShell(e); return true; }
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // a stagger never moves a citadel
  e.keelYaw = ((Number(e.keelYaw) || 0) + dt * .08) % (TAU * 64);
  // Capsize: from `capsize.at` of its health (read from its health, so a load or a pursuit is in the same phase; loaded, it is rolled over at once)
  const share = e.maxHp > 0 ? clamp((Number(e.hp) || 0) / e.maxHp, 0, 1) : 1;
  if (!r.capsized && share <= U.capsize.at) { r.capsized = true; if (r.fight > 0) { r.capT = 0; r.tiltPhase = null; burst(Fx, 3, e.x, e.y, 4, 1.2); w.shake?.(.2, .9); w.say?.(U.text.capsize); } else r.capT = U.capsize.roll; r.seedIn = U.capsize.seedEvery; r.pulseT = 0; }
  if (r.capsized) r.capT += dt; e.keelRoll = r.capsized ? clamp(r.capT / U.capsize.roll, 0, 1) : ease(e.keelRoll, 0, dt * 2);
  if (e.fleeTo || e.retreating) { if (r.move) endMove(e, r, false); outOfIt(e, r, w, false); clearMoveMarks(e); endFlyers(e, w); lean(e, 0, r.hx, r.hy); e.keelWarn = 0; e.keelPullK = 0; e.keelClampK = 0; e.keelLash = ease(e.keelLash, 0, dt * 4); e.keelGrounded = false; e.keelAlt = easeTo(e.keelAlt, U.hover + .4, 1.5, dt); e.keelEye = ease(e.keelEye, .2, dt); relax(e, dt); settleShell(e); return !e.fleeTo; }
  const roused = wake(e, w);
  if (roused) { r.fight += dt; for (const id in r.cd) if (r.cd[id] > 0) r.cd[id] = Math.max(0, r.cd[id] - dt); if (r.move !== "keelDrop") r.dropIn -= dt; tickTilt(e, r, s, w, dt); if (r.capsized) tickSeeds(e, r, w, dt); }
  else { lean(e, ease(e.keelLean, 0, dt * 4), r.hx, r.hy); e.keelWarn = 0; }
  tickBoulders(e, r, w, dt); tickThorns(e, r, w, dt); tickRings(e, w, dt); tickRockets(e, r, w, dt); tickBeams(e, w, dt); tickInside(e, r, w, dt);
  if (r.move) runMove(e, r, s, w, dt);
  else {
    const p = w.player, at = roused ? hangPoint(e, r, p.x, p.y, U.fly.standoff) : hangPoint(e, r, e.keelHomeX, e.keelHomeY, 2.5); steer(e, w, at.x, at.y, U.fly.speed * (roused ? 1 : .4), dt);
    e.keelAlt = easeTo(e.keelAlt, U.hover, 2, dt); e.keelLash = ease(e.keelLash, 0, dt * 4); e.keelPullK = ease(e.keelPullK, 0, dt * 4); e.keelEye = ease(e.keelEye, .3, dt * 2); relax(e, dt);
    if (roused) { r.gap = Math.max(0, r.gap - dt); if (r.gap <= 0 && !(r.capsized && r.capT < U.capsize.roll)) { if (r.dropIn <= 0) startMove(e, r, s, w, "keelDrop"); else pickMove(e, r, s, w); } }
  }
  e.keelInside = easeTo(e.keelInside, r.inside ? 1 : 0, 1 / U.inside.fade, dt);
  e.keelMove = r.move; settleShell(e);
  return true;
}
// the fittings ease shut when no move holds them open (presentation)
function relax(e, dt) { const k = dt * 3; e.keelBays = ease(e.keelBays, 0, k); e.keelLance = ease(e.keelLance, 0, k); e.keelDoors = ease(e.keelDoors, 0, dt * 2); e.keelPrizeK = ease(e.keelPrizeK, 0, dt * 2); e.keelCrouch = ease(e.keelCrouch, 0, k); e.keelAir = ease(e.keelAir, 0, dt * 6); e.keelClampK = ease(e.keelClampK, 0, k); }
// Roused: it has seen her (within its sight) or been struck (the game's alert sets aggro).
function wake(e, w) { if (!e.aggro && w.player.hp > 0 && hyp(w.player.x - e.x, w.player.y - e.y) <= U.fly.sight) e.aggro = true; return !!e.aggro; }

// ---------------------------------------------------------------- choosing a move
// Ready: its cooldown run down; within its range; never the same twice running when another is ready; the Hangar Doors only while a
// flyer more may launch. A weighted pick, hashed from its id and its move count. The Keel Drop has its own clock (r.dropIn), the Tilt and
// the seedfall theirs.
const READY = new Array(KEEL_PICKED.length);
function pickMove(e, r, s, w) {
  let n = 0, sum = 0; const p = w.player, d = hyp(p.x - e.x, p.y - e.y), flyers = keelFlyers(e, w);
  for (const id of KEEL_PICKED) { if ((r.cd[id] || 0) > 0) continue; const a = A_(id); if (d < a.range[0] || d > a.range[1]) continue; if (e.packAttacks && !e.packAttacks.includes(id)) continue; if (id === "keelDoors" && flyers >= KEEL_CAPS.flyers) continue; READY[n++] = id; }
  if (!n) { r.gap = .3; return false; }
  for (let i = 0; i < n; i++) if (READY[i] !== r.last || n === 1) sum += KEEL_WEIGHTS[READY[i]] || 1;
  let k = frac(`${e.id}:keel:pick:${r.seq}`) * sum, id = READY[0];
  for (let i = 0; i < n; i++) { if (READY[i] === r.last && n > 1) continue; k -= KEEL_WEIGHTS[READY[i]] || 1; if (k < 0) { id = READY[i]; break; } }
  startMove(e, r, s, w, id); return true;
}
function startMove(e, r, s, w, id) {
  if (e.packAttacks && !e.packAttacks.includes(id)) { if (id === "keelDrop") r.dropIn = 1e9; return; } // a test's arena that knows other moves only
  r.move = id; r.phase = "windup"; r.mt = r.total = windup(e, s, id); r.seq++; if (id !== "keelDrop") r.last = id;
  const d = r.d, p = w.player; d.hit = false; d.slammed = false; d.laid = -1; d.lanes = 0; d.hop = 0; d.stage = ""; d.st = 0; d.volley = 0; d.fired = 0; d.shots = 0; d.tx = p.x; d.ty = p.y; d.sx = e.x; d.sy = e.y; d.a = Math.atan2(p.y - e.y, p.x - e.x);
  START[id](e, r, w, d);
}
function toPhase(r, phase, t) { r.phase = phase; r.mt = t; r.total = t; }
function endMove(e, r, cool = true) {
  const id = r.move; clearMoveMarks(e); r.move = null; r.phase = null; e.keelK = 0; e.keelGrounded = false; e.keelPullK = 0; e.keelAir = 0;
  if (!id) return; if (cool) { r.cd[id] = A_(id).cooldown; r.gap = U.gap; }
  if (id === "keelDrop") { r.dropN++; const E = U.drop.every; r.dropIn = E[0] + frac(`${e.id}:keel:drop:${r.dropN}`) * (E[1] - E[0]); }
}
function runMove(e, r, s, w, dt) {
  r.mt -= dt; e.keelK = clamp(1 - r.mt / (r.total || 1), 0, 1);
  RUN[r.move](e, r, w, r.d, dt, s);
  if (r.move && r.phase === "recover" && r.mt <= 0) endMove(e, r);
}

// ---------------------------------------------------------------- the shapes' hit tests
// A lane: from (x, y) along heading a, `len` long, `half` wide either side.
export function inLane(px, py, x, y, a, len, half) { const c = Math.cos(a), s = Math.sin(a), dx = px - x, dy = py - y, u = dx * c + dy * s, v = -dx * s + dy * c; return u >= -half && u <= len && Math.abs(v) <= half; }
export const inDisc = (px, py, x, y, r) => hyp(px - x, py - y) <= r;
export const inThorn = (px, py, q) => Math.abs(px - q.x) <= U.capsize.thornHalf && Math.abs(py - q.y) <= U.capsize.thornHalf;
// A ring's band: within `half` of its radius now.
export const onRing = (px, py, q, half) => Math.abs(hyp(px - q.x, py - q.y) - q.r) <= half;

// ---------------------------------------------------------------- the moves
// a spot round her: every `onHer`th on her, the others at a hashed bearing within `ring` tiles
function spotRound(e, w, key, i, onHer, ring, out) { const p = w.player; if (i % onHer === 0) { out.x = p.x; out.y = p.y; } else { const a = frac(`${key}:a:${i}`) * TAU, d = ring * (.45 + .55 * frac(`${key}:d:${i}`)); out.x = p.x + Math.cos(a) * d; out.y = p.y + Math.sin(a) * d; }
  out.x = clamp(out.x, lo(), hi(w)); out.y = clamp(out.y, lo(), hi(w)); return out; }
const SPOT = { x: 0, y: 0 };
const START = {
  keelPull(e, r, w, d) { const Fx = keelPools(e); d.laid = mark(Fx, "pull", e.x, e.y, { r: U.pull.near + U.radius, warn: r.total }); },
  keelClamp(e, r, w, d) { const Fx = keelPools(e); d.laid = mark(Fx, "clamp", e.x, e.y, { r: U.clamp.burst, warn: r.total + A_("keelClamp").active, total: r.total + A_("keelClamp").active }); },
  keelLash(e, r, w, d) { layLanes(e, r, d); },
  keelShed(e, r, w, d) { const Fx = keelPools(e), C = U.shed, p = w.player, a0 = frac(`${e.id}:keel:shed:${r.seq}`) * TAU;
    for (let i = 0; i < C.boulders; i++) { const a = a0 + i * TAU / Math.max(1, C.boulders - 1), x = i === 0 ? p.x : p.x + Math.cos(a) * C.ring, y = i === 0 ? p.y : p.y + Math.sin(a) * C.ring;
      mark(Fx, "spot", clamp(x, lo(), hi(w)), clamp(y, lo(), hi(w)), { r: C.radius, warn: r.total + C.fall + i * C.stagger, n: i }); } },
  keelDrop(e, r, w, d) { const Fx = keelPools(e); d.laid = mark(Fx, "shadow", d.tx, d.ty, { r: U.drop.radius, warn: r.total }); },
  keelHop(e, r, w, d) { d.hop = 0; d.stage = "crouch"; },
  keelRockets() {},
  keelLaser(e, r, w, d) { layBeams(e, r, w, d, r.total); },
  keelDoors() {},
  keelPrize() {},
};
// The Root Lash's lanes: the middle one at her, the others `spread` either side; re-laid while it tracks.
function layLanes(e, r, d) { const Fx = keelPools(e), C = U.lash; for (const q of Fx.marks) if (q.kind === "lane") q.on = false;
  for (let i = 0; i < C.lanes; i++) { const o = (i - (C.lanes - 1) / 2) * C.spread; mark(Fx, "lane", e.x, e.y, { a: d.a + o, from: -C.half, len: C.length, half: C.half, warn: r.mt, total: r.total, n: i }); } d.lanes = C.lanes; } // inLane's box
// The Lance Bays' lines: the same, longer and thinner (marks of kind "lance"), warned `warn` s.
function layBeams(e, r, w, d, warn, total = warn) { const Fx = keelPools(e), C = U.laser; for (const q of Fx.marks) if (q.kind === "lance") q.on = false;
  for (let i = 0; i < C.beams; i++) { const o = (i - (C.beams - 1) / 2) * C.spread; mark(Fx, "lance", e.x, e.y, { a: d.a + o, from: -C.half, len: C.length, half: C.half, warn, total, n: i }); } } // (re-laid while it tracks: its lead is the whole wind-up)
const RUN = {
  keelPull(e, r, w, d, dt) { const a = A_("keelPull"), C = U.pull, p = w.player;
    if (r.phase === "windup") { e.keelEye = ease(e.keelEye, 1, dt * 3); e.keelPullK = ease(e.keelPullK, .4, dt * 3); if (r.mt <= 0) { toPhase(r, "active", a.active); r.pullAt = 0; w.say?.(U.text.pulled); } return; }
    if (r.phase === "active") { e.keelEye = 1; e.keelPullK = 1; const g = gearK(e), dd = hyp(p.x - e.x, p.y - e.y);
      if (dd > C.stop && !r.inside) w.pull?.(e, Math.min(dd - C.stop, C.speed * g * dt), C.reach, true);
      r.pullAt -= dt; if (r.pullAt <= 0 && dd <= C.near + U.radius) { r.pullAt = C.tick; hurt(e, w, "keelPull", C.tick); } // .4 a second, in ticks
      if (r.mt <= 0) { const Fx = keelPools(e); if (d.laid >= 0) Fx.marks[d.laid].on = false; toPhase(r, "recover", a.recover); } return; }
    e.keelPullK = ease(e.keelPullK, 0, dt * 4); e.keelEye = ease(e.keelEye, .3, dt * 2);
  },
  // Lodestone Clamp: its eye flares through the wind-up (the ring marked round it); then it hauls her in for `hold` s; then the ring bursts.
  keelClamp(e, r, w, d, dt) { const a = A_("keelClamp"), C = U.clamp, p = w.player, Fx = keelPools(e), q = d.laid >= 0 ? Fx.marks[d.laid] : null;
    if (q?.on) { q.x = e.x; q.y = e.y; }
    if (r.phase === "windup") { e.keelEye = ease(e.keelEye, 1, dt * 4); e.keelClampK = ease(e.keelClampK, .5, dt * 4); if (r.mt <= 0) { toPhase(r, "active", C.hold); w.say?.(U.text.clamp); } return; }
    if (r.phase === "active") { e.keelEye = 1; e.keelClampK = 1; e.keelPullK = 1; const dd = hyp(p.x - e.x, p.y - e.y);
      if (dd > .3) w.pull?.(e, Math.min(dd, C.speed * gearK(e) * dt), C.reach + 1, true);
      if (r.mt <= 0) { if (q) q.on = false; burst(Fx, 5, e.x, e.y, C.burst, .45); w.shake?.(.1, .3); if (p.hp > 0 && inDisc(p.x, p.y, e.x, e.y, C.burst + C.pad)) hurt(e, w, "keelClamp"); toPhase(r, "recover", a.recover); } return; }
    e.keelClampK = ease(e.keelClampK, 0, dt * 4); e.keelPullK = ease(e.keelPullK, 0, dt * 4);
  },
  keelLash(e, r, w, d, dt) { const a = A_("keelLash"), C = U.lash, p = w.player;
    if (r.phase === "windup") { const k = 1 - r.mt / (r.total || 1); if (k < C.track) { d.a = Math.atan2(p.y - e.y, p.x - e.x); layLanes(e, r, d); } else for (const q of keelPools(e).marks) if (q.kind === "lane" && q.on) q.warn = Math.max(0, r.mt);
      e.keelLashA = d.a; e.keelLash = ease(e.keelLash, .35, dt * 4); if (r.mt <= 0) toPhase(r, "active", a.active); return; }
    if (r.phase === "active") { e.keelLash = 1; if (!d.hit && p.hp > 0) for (let i = 0; i < C.lanes; i++) { const o = (i - (C.lanes - 1) / 2) * C.spread; if (inLane(p.x, p.y, e.x, e.y, d.a + o, C.length + C.pad, C.half + C.pad)) { d.hit = true; hurt(e, w, "keelLash"); break; } }
      if (r.mt <= 0) { const Fx = keelPools(e); for (const q of Fx.marks) if (q.kind === "lane") { if (q.on) burst(Fx, 1, q.x + Math.cos(q.a) * q.len * .6, q.y + Math.sin(q.a) * q.len * .6, .8, .3); q.on = false; } toPhase(r, "recover", a.recover); } return; }
    e.keelLash = ease(e.keelLash, 0, dt * 3);
  },
  keelShed(e, r, w, d, dt) { const a = A_("keelShed");
    if (r.phase === "windup") { e.keelEye = ease(e.keelEye, .6, dt * 2); if (r.mt <= 0) { dropBoulders(e, r); toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
  },
  keelDrop(e, r, w, d, dt) { const a = A_("keelDrop"), C = U.drop, p = w.player, Fx = keelPools(e);
    if (r.phase === "windup") { const k = 1 - r.mt / (r.total || 1); if (k < C.track) { d.tx = clamp(p.x, lo(), hi(w)); d.ty = clamp(p.y, lo(), hi(w)); const q = Fx.marks[d.laid]; if (q?.on) { q.x = d.tx; q.y = d.ty; } }
      steer(e, w, d.tx, d.ty, U.fly.fast, dt); e.keelAlt = k < .8 ? easeTo(e.keelAlt, U.hover + .5, 1.5, dt) : (U.hover + .5) * clamp((1 - k) / .2, 0, 1); e.keelEye = ease(e.keelEye, .8, dt * 2); e.keelCrouch = ease(e.keelCrouch, k < .8 ? 0 : 1, dt * 6);
      if (r.mt <= 0) { e.x = d.tx; e.y = d.ty; e.keelAlt = 0; d.slammed = true; const q = Fx.marks[d.laid]; if (q) q.on = false;
        if (p.hp > 0 && inDisc(p.x, p.y, d.tx, d.ty, C.radius + C.pad) && hurt(e, w, "keelDrop", U.inside.landShare)) intoIt(e, r, w); // caught under it: inside it
        burst(Fx, 2, d.tx, d.ty, C.radius + .6, .7); w.shake?.(.3, .6); w.say?.(r.inside ? U.text.inside : U.text.drop); e.keelGrounded = true; toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { e.keelGrounded = true; e.keelAlt = 0; e.keelEye = 1; e.keelCrouch = 1; if (r.mt <= 0) { e.keelGrounded = false; outOfIt(e, r, w, true); toPhase(r, "recover", Math.max(a.recover, C.rise)); } return; }
    e.keelGrounded = false; e.keelCrouch = ease(e.keelCrouch, 0, dt * 3); e.keelAlt = easeTo(e.keelAlt, U.hover, U.hover / C.rise, dt);
  },
  // Bounding Slam: crouch, leap (its shadow tracks her for `track` of the flight), land (a blow round its tip, a ring out), crouch again.
  keelHop(e, r, w, d, dt, s) { const H = U.hop, p = w.player, Fx = keelPools(e), hops = r.capsized ? H.capsized : H.hops;
    if (r.phase === "windup") { e.keelCrouch = ease(e.keelCrouch, 1, dt * 5); e.keelAlt = easeTo(e.keelAlt, U.hover - .6, 2, dt); if (r.mt <= 0) { toPhase(r, "active", 99); leap(e, r, w, d); } return; }
    if (r.phase === "active") {
      if (d.stage === "air") { d.st += dt; const k = clamp(d.st / H.air, 0, 1), q = d.laid >= 0 ? Fx.marks[d.laid] : null;
        const q2 = d.laid2 >= 0 ? Fx.marks[d.laid2] : null; if (k < H.track) { aimHop(e, w, d); if (q?.on) { q.x = d.tx; q.y = d.ty; } if (q2?.on && q2.kind === "hopRing") { q2.x = d.tx; q2.y = d.ty; } }
        const m = k * k * (3 - 2 * k); e.x = d.sx + (d.tx - d.sx) * m; e.y = d.sy + (d.ty - d.sy) * m; e.keelAir = Math.sin(Math.PI * k); e.keelAlt = U.hover + H.height * e.keelAir; e.keelCrouch = ease(e.keelCrouch, 0, dt * 8);
        if (k >= 1) { if (q) q.on = false; if (q2?.kind === "hopRing") q2.on = false; d.laid2 = -1; e.keelAir = 0; e.keelAlt = U.hover - .5; e.keelCrouch = 1; d.hop++; land(e, r, w, d); if (d.hop >= hops) toPhase(r, "recover", A_("keelHop").recover); else { d.stage = "crouch"; d.st = 0; } } return; }
      d.st += dt; e.keelCrouch = ease(e.keelCrouch, 1, dt * 6); if (d.st >= paced(s, H.crouch)) leap(e, r, w, d); return; }
    e.keelCrouch = ease(e.keelCrouch, 0, dt * 3); e.keelAlt = easeTo(e.keelAlt, U.hover, 2, dt);
  },
  // Salvo Bays: the bays open through the wind-up; then the rockets leave one after another, each to its marked spot.
  keelRockets(e, r, w, d, dt) { const C = U.rockets, Fx = keelPools(e);
    if (r.phase === "windup") { e.keelBays = ease(e.keelBays, 1, dt * 4); if (r.mt <= 0) { w.say?.(U.text.rockets);
      for (let i = 0; i < C.rockets; i++) { spotRound(e, w, `${e.id}:keel:salvo:${r.seq}`, i, C.onHer, C.ring, SPOT); const side = i % 2 ? 1 : -1, bx = e.x + Math.cos(d.a + side * 1.2) * 1.6, by = e.y + Math.sin(d.a + side * 1.2) * 1.6;
        launch(e, r, Fx, 0, bx, by, U.hover + 3.6, SPOT.x, SPOT.y, i * C.stagger, C.flight, C.radius); }
      toPhase(r, "active", C.rockets * C.stagger + C.flight + .1); } return; }
    if (r.phase === "active") { e.keelBays = 1; if (r.mt <= 0) toPhase(r, "recover", A_("keelRockets").recover); return; }
  },
  // Lance Bays: the lenses glow (the lines tracked for `track` of the wind-up); the beams burn `fire` s; fresh lines; again.
  keelLaser(e, r, w, d, dt) { const C = U.laser, p = w.player, Fx = keelPools(e);
    if (r.phase === "windup") { const k = 1 - r.mt / (r.total || 1); e.keelLance = ease(e.keelLance, .6, dt * 3); if (k < C.track) { d.a = Math.atan2(p.y - e.y, p.x - e.x); layBeams(e, r, w, d, r.mt, r.total); }
      if (r.mt <= 0) { fireBeams(e, r, Fx, d); toPhase(r, "active", C.volleys * C.fire + (C.volleys - 1) * C.between); w.say?.(U.text.laser); } return; }
    if (r.phase === "active") { e.keelLance = 1; d.st += dt;
      if (d.stage === "fire" && d.st >= C.fire) { d.volley++; if (d.volley >= C.volleys) { toPhase(r, "recover", A_("keelLaser").recover); return; } d.stage = "warn"; d.st = 0; d.a = Math.atan2(p.y - e.y, p.x - e.x); layBeams(e, r, w, d, C.between); }
      else if (d.stage === "warn" && d.st >= C.between) fireBeams(e, r, Fx, d);
      return; }
    e.keelLance = ease(e.keelLance, 0, dt * 3);
  },
  // Hangar Doors: the doors swing open; at the wind-up's end its flyers launch from them.
  keelDoors(e, r, w, d, dt) { const C = U.doors;
    if (r.phase === "windup") { e.keelDoors = ease(e.keelDoors, 1, dt * 3); if (r.mt <= 0) { const n = r.capsized ? C.capsized : C.flyers; let made = 0;
      for (let i = 0; i < n; i++) { const side = i % 2 ? 1 : -1, a = d.a + side * (Math.PI / 2) + (i >> 1) * .5, x = e.x + Math.cos(a) * 1.8, y = e.y + Math.sin(a) * 1.8; if (makeFlyer(e, r, w, x, y, U.hover + 2.2)) made++; }
      if (made) w.say?.(U.text.doors); toPhase(r, "active", A_("keelDoors").active); } return; }
    if (r.phase === "active") { e.keelDoors = 1; if (r.mt <= 0) toPhase(r, "recover", A_("keelDoors").recover); return; }
  },
  // Big Prizes: the launcher raises through the wind-up; then its prize rockets arc out to their marked spots.
  keelPrize(e, r, w, d, dt) { const C = U.prize, Fx = keelPools(e);
    if (r.phase === "windup") { e.keelPrizeK = ease(e.keelPrizeK, 1, dt * 3); if (r.mt <= 0) { w.say?.(U.text.prize);
      for (let i = 0; i < C.rockets; i++) { spotRound(e, w, `${e.id}:keel:prize:${r.seq}`, i, C.rockets, C.ring, SPOT); launch(e, r, Fx, 1, e.x, e.y - .2, U.hover + 5.4, SPOT.x, SPOT.y, i * C.stagger, C.flight, C.radius); }
      toPhase(r, "active", C.flight + (C.rockets - 1) * C.stagger + .1); } return; }
    if (r.phase === "active") { e.keelPrizeK = 1; if (r.mt <= 0) toPhase(r, "recover", A_("keelPrize").recover); return; }
  },
};
const gearK = (e) => Number.isFinite(e.keelGear) && e.keelGear > 0 ? e.keelGear : 1;
// The Bounding Slam's aim: where she is, at most `reach` tiles from where it left.
function aimHop(e, w, d) { const p = w.player, H = U.hop; let tx = p.x, ty = p.y; const dx = tx - d.sx, dy = ty - d.sy, m = hyp(dx, dy); if (m > H.reach) { tx = d.sx + dx / m * H.reach; ty = d.sy + dy / m * H.reach; } d.tx = clamp(tx, lo(), hi(w)); d.ty = clamp(ty, lo(), hi(w)); }
function leap(e, r, w, d) { d.stage = "air"; d.st = 0; d.sx = e.x; d.sy = e.y; aimHop(e, w, d); const Fx = keelPools(e), H = U.hop; d.laid = mark(Fx, "hop", d.tx, d.ty, { r: H.radius, warn: H.air, total: H.air });
  d.laid2 = mark(Fx, "hopRing", d.tx, d.ty, { r: H.ring.max + H.ring.half, r0: H.radius, warn: H.air, total: H.air }); if (d.hop === 0) w.say?.(U.text.hop); } // the landing, and the ring it throws out to `max`
function land(e, r, w, d) { const H = U.hop, p = w.player, Fx = keelPools(e);
  if (p.hp > 0 && inDisc(p.x, p.y, e.x, e.y, H.radius + H.pad)) hurt(e, w, "keelHop");
  const i = takeIndex(Fx.rings); if (i >= 0) { const q = Fx.rings[i]; q.on = true; q.kind = (r.seq + d.hop) % 2; q.x = e.x; q.y = e.y; q.r = H.radius * .5; q.max = H.ring.max; q.t = 0; q.hit = p.hp > 0 && inDisc(p.x, p.y, e.x, e.y, H.radius + H.pad); q.n = d.hop; } // struck by the landing, the same ring does not strike her again
  burst(Fx, 2, e.x, e.y, H.radius + .4, .5); w.shake?.(.22, .4); }
// A rocket: from (x0, y0) `z0` tiles up to (x, y), leaving after `wait` s, landing `flight` s later; its spot marked from now.
function launch(e, r, Fx, kind, x0, y0, z0, x, y, wait, flight, radius) {
  const i = takeIndex(Fx.rockets); if (i < 0) return -1; const q = Fx.rockets[i]; q.on = true; q.kind = kind; q.x0 = x0; q.y0 = y0; q.z0 = z0; q.x = x; q.y = y; q.wait = wait; q.t = 0; q.total = flight; q.n = r.rocketN++;
  q.mark = mark(Fx, "rocket", x, y, { r: radius, warn: wait + flight, total: wait + flight, n: kind }); return i;
}
// The lance lines' marks become beams (kind 0: the Keel's), burning `fire` s.
function fireBeams(e, r, Fx, d) { const C = U.laser; d.stage = "fire"; d.st = 0;
  for (const q of Fx.marks) { if (!q.on || q.kind !== "lance") continue; q.on = false; const i = takeIndex(Fx.beams); if (i < 0) continue; const b = Fx.beams[i];
    Object.assign(b, { on: true, kind: 0, x: q.x, y: q.y, z: U.hover + 1.6, a: q.a, len: q.len, half: C.half, warn: 0, total: 0, fire: C.fire, fireTotal: C.fire, hit: false, n: r.beamN++, mk: -1 }); } }

// ---------------------------------------------------------------- the Undercroft: she is inside it
function intoIt(e, r, w) { r.inside = true; r.insideT = 0; r.slashAt = U.inside.first; e.keelSlashN = 0; e.keelSlashT = 9; }
// Out of it: thrown `out` tiles past its rim, the way she stands from its tip (or the way she faces). `told`: say so.
const OUT = { x: 0, y: 0 };
function outOfIt(e, r, w, told) {
  if (!r.inside) return; r.inside = false; const p = w.player; if (!(p.hp > 0)) return;
  const d0 = hyp(p.x - e.x, p.y - e.y); let dx = p.x - e.x, dy = p.y - e.y; if (d0 < .2) { const f = w.playerFacing || { x: 0, y: 1 }; dx = f.x; dy = f.y; } const m = hyp(dx, dy) || 1;
  OUT.x = dx / m; OUT.y = dy / m; const dist = Math.max(0, U.drop.radius + U.inside.out - (d0 < .2 ? 0 : d0)); if (dist > 0) w.throwPlayer?.(e, OUT, dist);
  burst(keelPools(e), 6, p.x, p.y, 1, .4); if (told) w.say?.(U.text.out);
}
function tickInside(e, r, w, dt) {
  if (!r.inside) return; const p = w.player, I = U.inside;
  if (!(p.hp > 0) || !e.keelGrounded && r.move !== "keelDrop") { r.inside = false; return; }
  if (dodging(w)) { outOfIt(e, r, w, true); return; } // she dodges out
  r.insideT += dt; if (r.insideT >= I.max) { outOfIt(e, r, w, true); return; }
  const dd = hyp(p.x - e.x, p.y - e.y); if (dd > 1.05) w.pull?.(e, Math.min(dd, 6 * dt), U.drop.radius + 2, true); // held under it
  r.slashAt -= dt; if (r.slashAt <= 0) { r.slashAt = I.tick; e.keelSlashN = (Number(e.keelSlashN) || 0) + 1; e.keelSlashT = 0; hurt(e, w, "keelSlash"); }
}
export const keelInside = (e) => !!e?.keelRun?.inside;

// ---------------------------------------------------------------- the flyers
// Its flyers alive in the world (bounded: the area's list).
export function keelFlyers(e, w) { let n = 0; for (const q of w?.enemies || []) if (q.keelFlyerOf === e.id && !q.dead) n++; return n; }
function endFlyers(e, w) { for (const q of w?.enemies || []) if (q.keelFlyerOf === e.id && !q.dead) endFlyer(q); }
// A flyer launched from (x, y) `z` tiles up (a door, a prize rocket's burst). Through the world's spawnMinion (the game's: noRewards,
// summonedBy, its AI); a bare arena without it gets a plain record. At most KEEL_CAPS.flyers alive.
function makeFlyer(e, r, w, x, y, z) {
  if (keelFlyers(e, w) >= KEEL_CAPS.flyers || (w.enemies?.length || 0) >= 30) return null; const n = r.flyersMade++, F = U.flyer;
  x = clamp(x, lo(), hi(w)); y = clamp(y, lo(), hi(w));
  let c = typeof w.spawnMinion === "function" ? w.spawnMinion(e, KEEL_FLYER_KIND, x, y, n) : null;
  if (!c && typeof w.spawnMinion !== "function") { c = { id: `${e.id}:flyer:${n}`, kind: KEEL_FLYER_KIND, x, y, hp: 1, maxHp: 1, damage: 1, bodyRadius: .38, scale: .6, dead: false }; w.enemies?.push(c); }
  if (!c) return null; const hp = Math.max(1, Math.round((Number(e.maxHp) || 1) * F.hpShare));
  Object.assign(c, { keelFlyerOf: e.id, summonedBy: e.id, noRewards: true, aggro: true, hp, maxHp: hp, damage: Number(e.damage) || 1, threatRing: e.threatRing,
    keelLife: F.life, keelLaunch: F.launch, keelFlyZ: z, keelFlyA: Math.atan2(y - e.y, x - e.x), keelFlyFire: 0, keelFlyLife: 1, keelFlyN: 0, keelFlyIn: F.first + frac(`${e.id}:flyer:${n}:first`) * .8, keelFlyOrbit: frac(`${e.id}:flyer:${n}:orbit`) * TAU });
  return c;
}
// A flyer's own frame (monster-pack.ts updatePackMonster, before the shared brain, which it never uses). True: spent (always).
export function keelFlyerFrame(f, w) {
  const dt = Number(w.dt) || 0; if (f.dead || !(dt > 0)) return true; const F = U.flyer;
  let keel = null; for (const q of w.enemies || []) if (q.id === f.keelFlyerOf) { keel = q; break; }
  f.keelLife = (Number(f.keelLife) || 0) - dt; f.keelFlyLife = clamp(f.keelLife / F.life, 0, 1);
  if (!keel || keel.dead || keel.retreating || keel.fleeTo || f.keelLife <= 0) { if (keel?.keelFx) burst(keel.keelFx, 7, f.x, f.y, .6, .4); endFlyer(f); return true; }
  f.hitFlash = Math.max(0, (Number(f.hitFlash) || 0) - dt); f.recoil = 0; f.hitStun = 0;
  const p = w.player, n = Number(f.keelFlyN) || 0;
  // its flight: out from the door (rising to its hover), then circling her
  if (f.keelLaunch > 0) f.keelLaunch -= dt;
  f.keelFlyOrbit = (Number(f.keelFlyOrbit) || 0) + dt * .5; const tx = clamp(p.x + Math.cos(f.keelFlyOrbit) * F.orbit, lo(), hi(w)), ty = clamp(p.y + Math.sin(f.keelFlyOrbit) * F.orbit, lo(), hi(w));
  const dx = tx - f.x, dy = ty - f.y, m = hyp(dx, dy), step = Math.min(m, F.speed * dt); if (m > 1e-4) { f.x += dx / m * step; f.y += dy / m * step; }
  f.keelFlyA = Math.atan2(p.y - f.y, p.x - f.x); f.facingX = p.x >= f.x ? 1 : -1;
  f.keelFlyZ = easeTo(f.keelFlyZ, F.hover + .15 * Math.sin((Number(keel.keelFx?.clock) || 0) * 3 + n), 2.2, dt);
  f.keelFlyFire = Math.max(0, (Number(f.keelFlyFire) || 0) - dt * 2.5);
  // its shots, by turns: a laser along a marked line, a rocket at a marked spot (both in its Keel's pools)
  f.keelFlyIn -= dt; if (f.keelFlyIn <= 0 && !(f.keelLaunch > 0) && p.hp > 0) { const Fx = keelPools(keel), r = keelRunOf(keel), E = F.every; f.keelFlyN = n + 1; f.keelFlyFire = 1;
    f.keelFlyIn = E[0] + frac(`${f.id}:shot:${n}`) * (E[1] - E[0]);
    if (n % 2 === 0) { const i = takeIndex(Fx.beams); if (i >= 0) Object.assign(Fx.beams[i], { on: true, kind: 1, x: f.x, y: f.y, z: f.keelFlyZ, a: f.keelFlyA, len: F.laserLen, half: F.laserHalf, warn: F.laserWarn, total: F.laserWarn, fire: F.laserFire, fireTotal: F.laserFire, hit: false, n: r.beamN++,
      mk: mark(Fx, "flyLine", f.x, f.y, { a: f.keelFlyA, from: -F.laserHalf, len: F.laserLen, half: F.laserHalf, warn: F.laserWarn }) }); }
    else launch(keel, r, Fx, 2, f.x, f.y, f.keelFlyZ, clamp(p.x, lo(), hi(w)), clamp(p.y, lo(), hi(w)), 0, F.rocketWarn, F.rocketRadius); }
  return true;
}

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

// ---------------------------------------------------------------- the rings, the rockets, the beams
function tickRings(e, w, dt) { const Fx = e.keelFx, H = U.hop, p = w.player; if (!Fx) return;
  for (const q of Fx.rings) { if (!q.on) continue; q.t += dt; q.r += H.ring.speed * dt; if (q.r >= q.max) { q.on = false; continue; }
    if (!q.hit && p.hp > 0 && onRing(p.x, p.y, q, H.ring.half)) { q.hit = true; hurt(e, w, "keelHop", H.ringShare, true, "keelHopRing"); } } // jump the ring
}
const ROCKET_ID = Object.freeze(["keelRockets", "keelPrize", "keelFlyRocket"]);
function tickRockets(e, r, w, dt) { const Fx = e.keelFx, p = w.player; if (!Fx) return;
  for (const q of Fx.rockets) { if (!q.on) continue; if (q.wait > 0) { q.wait -= dt; continue; } q.t += dt; if (q.t < q.total) continue;
    q.on = false; const m = q.mark >= 0 ? Fx.marks[q.mark] : null; if (m && m.kind === "rocket") m.on = false;
    const rad = q.kind === 0 ? U.rockets.radius : q.kind === 1 ? U.prize.radius : U.flyer.rocketRadius, pad = q.kind === 0 ? U.rockets.pad : q.kind === 1 ? U.prize.pad : U.flyer.pad;
    burst(Fx, q.kind === 1 ? 8 : 9, q.x, q.y, rad + .2, q.kind === 1 ? .7 : .35);
    if (p.hp > 0 && inDisc(p.x, p.y, q.x, q.y, rad + pad)) hurt(e, w, ROCKET_ID[q.kind]);
    if (q.kind === 1) makeFlyer(e, r, w, q.x, q.y, .6); } // a prize: a flyer bursts out of it
}
function tickBeams(e, w, dt) { const Fx = e.keelFx, p = w.player; if (!Fx) return;
  for (const b of Fx.beams) { if (!b.on) continue; if (b.warn > 0) { b.warn -= dt; continue; } if (b.mk >= 0) { const m = Fx.marks[b.mk]; if (m?.kind === "flyLine") m.on = false; b.mk = -1; } b.fire -= dt; // its line's tell has landed
    if (!b.hit && p.hp > 0 && inLane(p.x, p.y, b.x, b.y, b.a, b.len + .1, b.half + (b.kind ? U.flyer.pad : U.laser.pad))) { b.hit = true; hurt(e, w, b.kind ? "keelFlyLaser" : "keelLaser"); }
    if (b.fire <= 0) b.on = false; }
}

// ---------------------------------------------------------------- Capsize: the seedfall and its thorns
function tickSeeds(e, r, w, dt) {
  const C = U.capsize, Fx = keelPools(e), p = w.player; if (r.capT < C.roll) return;
  for (const q of Fx.marks) { if (!q.on || q.kind !== "seed" || q.warn > 0) continue; q.on = false; sprout(Fx, q.x, q.y); }
  r.seedIn -= dt; if (r.seedIn > 0) return; r.seedIn = C.seedEvery; r.seedN++;
  let x = p.x, y = p.y; if (r.seedN % C.onHer) { const a = frac(`${e.id}:keel:seed:${r.seedN}`) * TAU, d = .8 + frac(`${e.id}:keel:seedd:${r.seedN}`) * (C.seedRing - .8); x += Math.cos(a) * d; y += Math.sin(a) * d; }
  mark(Fx, "seed", clamp(Math.round(x), lo(), hi(w)), clamp(Math.round(y), lo(), hi(w)), { from: -C.thornHalf, len: C.thornHalf, half: C.thornHalf, warn: C.seedWarn }); // the thorn's square (inThorn)
}
function sprout(Fx, x, y) { let q = null, old = null; for (const t of Fx.thorns) { if (!t.on) { q = t; break; } if (!old || t.t > old.t) old = t; } q ||= old; q.on = true; q.x = x; q.y = y; q.t = 0; burst(Fx, 4, x, y, .7, .3); }
function tickThorns(e, r, w, dt) {
  const Fx = e.keelFx, C = U.capsize, p = w.player; if (!Fx) return; let under = false;
  for (const q of Fx.thorns) { if (!q.on) continue; q.t += dt; if (q.t >= C.thornLife) { q.on = false; continue; } if (inThorn(p.x, p.y, q)) under = true; }
  r.thornAt -= dt; if (under && r.thornAt <= 0 && p.hp > 0) { r.thornAt = C.thornTick; hurt(e, w, "keelThorn", 1, true); }
}
function tickPools(Fx, dt) {
  for (const q of Fx.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  tickTells(Fx.marks, "lodestarKeel", dt); // a stray tell never lingers
}
