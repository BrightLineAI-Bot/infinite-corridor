// The Unfolder's runtime (unfolder.ts holds every number). It runs its own frame (unfolderFrame, called by monster-pack.ts
// updatePackMonster before the shared brain, which it never uses): its drift and spin (closed between moves, its seams sealed), its
// opening and folding, its moves, the Hypercube at half health, and its pools. Every blow is marked first: a cross for the Net Stamp,
// the swept arc for the Strip, the lane's footprints for the Edge Roll, the cage's square for the Crown, the grid for the Theorem.
//
// Closed it is untargetable and takes nothing (e.foldTaken 0: hit-cast-passives.ts vulnScale and game.js?v=r1561-a27f40507275's melee path read it); open
// its core takes UNFOLDER.taken.open of every blow. Bounded for the phone: its pools are made once on the creature (e.unfFx,
// UNFOLDER_CAPS: marks, the Theorem's lines, the cage's walls, bursts); a move's working record (e.unfRun.d) is made once and reused;
// nothing is allocated per frame. Every choice is hashed from its id and its move count: no Math.random. A reload resumes no move
// (resetUnfolderRuntime): it closes and drifts again; its phase (the Hypercube) is read from its health, so it is the same after a load.
//
// The pose contract the art reads (unfolder-rig.ts; never timing): e.unfShape ("cube", "cross", "strip", "crown", "theorem"), e.unfOpen
// (0..1 unfolded), e.unfAlt (tiles up: the bottom face's plane), e.unfYaw / e.unfTilt (the cube's spin), e.unfAngle (the shape's
// heading), e.unfRollA with e.unfLaneX / e.unfLaneY (the Edge Roll's tumble), e.unfCage (0..1 the crown folding in), e.unfBroken (a bit
// a broken crown face), e.unfSeam (0..1 the seams' gold), e.unfCore (0..1 the core's light), e.unfHyper (0..1 the inner cube), e.unfInnerX /
// e.unfInnerY / e.unfInnerAlt / e.unfInnerYaw / e.unfInnerRollA, e.unfClang (ms a blow last rang off it), e.unfMove, e.unfK; and (the
// configurations pass, 2026-12-27) e.unfNet (the net a "cross" shape opens into: UNFOLDER_NETS), e.unfForm (the strip's, crown's or
// theorem's form: UNFOLDER_FORMS), e.unfFl (0..1 a between-moves flourish's progress, 0 none) with e.unfFlK (its kind). The flourish
// is presentation only: it runs only while it is shut and idle, never moves its body and never changes what it takes or deals.
import { hashSeed } from "./random.js?v=r1561-a27f40507275";
import { ensureTells, layTell, tickTells, clearTells, beastWindup } from "./beast-tells.js?v=r1561-a27f40507275";
import { UNFOLDER, UNFOLDER_ATTACKS, UNFOLDER_CAPS, UNFOLDER_WEIGHTS, UNFOLDER_MOVES, UNFOLDER_NETS, UNFOLDER_FORMS, UNFOLDER_MOTION, isUnfolder } from "./unfolder.js?v=r1561-a27f40507275";

const TAU = Math.PI * 2, U = UNFOLDER, F = U.face, H = F / 2, A_ = (id) => UNFOLDER_ATTACKS[id];
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
const ease = (v, to, k) => (Number(v) || 0) + (to - (Number(v) || 0)) * Math.min(1, k);
let K = null; // monster-pack.ts hands over its helpers once (damageOf, windupScale)
export function installUnfolderKit(kit) { K = kit; }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const UNF_FX_VERSION = 2; // 2: marks and bursts carry the net they draw (`net`)
function poolOf(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshLine = () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, at: 0, t: 0, fired: false, hit: false });
const freshWall = () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, side: 0, broken: false });
const freshBurst = () => ({ on: false, kind: 0, x: 0, y: 0, a: 0, r: 0, t: 0, total: 0, net: 0 });
export function unfolderPools(e) {
  if (e.unfFx && e.unfFx.v === UNF_FX_VERSION && Array.isArray(e.unfFx.marks)) { ensureTells(e.unfFx, "unfolder"); return e.unfFx; } // a saved pool of older marks is made again (beast-tells.ts)
  const C = UNFOLDER_CAPS;
  e.unfFx = { v: UNF_FX_VERSION, clock: 0, marks: null, lines: poolOf(C.lines, freshLine), walls: poolOf(C.walls, freshWall), bursts: poolOf(C.bursts, freshBurst) }; ensureTells(e.unfFx, "unfolder");
  return e.unfFx;
}
const takeIndex = (list) => { for (let i = 0; i < list.length; i++) if (!list[i].on) return i; return -1; };
export function unfolderLive(e, kind) { const L = e?.unfFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on) n++; return n; }
function burst(Fx, kind, x, y, r, total, a = 0, net = 0) { const i = takeIndex(Fx.bursts); if (i < 0) return; const q = Fx.bursts[i]; q.on = true; q.kind = kind; q.x = x; q.y = y; q.a = a; q.r = r; q.t = 0; q.total = total; q.net = net; }
// Its warnings are beast tells (beast-tells.ts: BEAST_TELL_KINDS.unfolder gives each kind's shape and severity; the geometry is the hit's).
const mark = (Fx, kind, x, y, o) => layTell(Fx.marks, "unfolder", kind, x, y, o);
export function clearUnfolderPools(e) { const Fx = e.unfFx; if (!Fx) return; for (const k of ["marks", "lines", "walls", "bursts"]) for (const q of Fx[k]) q.on = false; }
function clearMoveMarks(e) { const Fx = e.unfFx; if (!Fx) return; clearTells(Fx.marks); for (const q of Fx.lines) q.on = false; for (const q of Fx.walls) q.on = false; }

// ---------------------------------------------------------------- the pose contract's rest; the run record; a reload
export const unfolderPoseDefaults = () => ({ unfShape: "cube", unfOpen: 0, unfAlt: U.hover, unfYaw: 0, unfTilt: U.spin.tilt, unfAngle: 0, unfRollA: 0, unfLaneX: 1, unfLaneY: 0, unfCage: 0, unfBroken: 0,
  unfSeam: 1, unfCore: 0, unfHyper: 0, unfInnerX: 0, unfInnerY: 0, unfInnerAlt: U.hover, unfInnerYaw: 0, unfInnerRollA: 0, unfClang: -Infinity, unfMove: null, unfK: 0, foldTaken: U.taken.closed,
  unfNet: 0, unfForm: 0, unfFl: 0, unfFlK: 0 });
const freshRun = () => ({ v: 1, move: null, phase: null, mt: 0, total: 0, seq: 0, cd: {}, gap: U.first, last: null, hold: 0, hyper: false, orbit: 0, fight: 0, fl: 0, flk: 0, flIdle: 0, flDone: false, flN: 0,
  d: { tx: 0, ty: 0, a: 0, lx: 1, ly: 0, x0: 0, y0: 0, k: 0, n: 0, hit: false, hit2: false, prev: 0, dir: 1, caged: false, hp0: 0, broken: false, folded: false, pair: false, ix0: 0, iy0: 0, ilx: 1, ily: 0, in: 0, ring: -1, ring2: -1 } });
export function unfolderRunOf(e) { if (!e.unfRun || e.unfRun.v !== 1 || !e.unfRun.d) e.unfRun = freshRun(); return e.unfRun; }
// A reload (monster-pack.ts resetPackRuntime): no move resumes; it closes and drifts; its marks, lines and walls go (a stamp or a cage
// never lands from before a load).
export function resetUnfolderRuntime(e) {
  const r = unfolderRunOf(e); if (r.move) endMove(e, r); r.hold = 0; r.gap = Math.max(r.gap, U.first); r.fl = 0; clearMoveMarks(e);
  Object.assign(e, { unfShape: "cube", unfOpen: 0, unfCage: 0, unfBroken: 0, unfMove: null, unfK: 0, unfRollA: 0, unfFl: 0 }); if (!Number.isFinite(e.unfAlt)) e.unfAlt = U.hover;
  settleShell(e); return e;
}

// ---------------------------------------------------------------- damage and pacing
// A blow: its move's share of the creature's damage (the shared world-beast calibration; the game's packHurt adds the boss pace).
export function unfolderDmg(e, id, share = 1) { return Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (A_(id)?.damage ?? 1)) * share)); }
// A wind-up's length: the module's, times the world-boss pacing the game turns on (monster-pack.ts packWindupScale; 1 in a bare world).
const windup = (e, s, id) => beastWindup(A_(id).windup * Math.max(1, Number(K?.windupScale?.(s, e)) || 1)); // never under the world-beast floor (beast-tells.ts)
// What it fights: the Wayfarer.
const TGT = { x: 0, y: 0 };
function target(e, w) { TGT.x = w.player.x; TGT.y = w.player.y; return TGT; }
function hurt(e, w, id, share = 1, opts = null) { const p = w.player; if (!(p.hp > 0)) return false; return !!w.hurt(e, unfolderDmg(e, id, share), opts || { source: id }); }

// ---------------------------------------------------------------- flight
const size = (w) => Number(w.width) || U.fly.size;
const lo = () => U.fly.inset, hi = (w) => size(w) - 1 - U.fly.inset;
function steer(e, w, tx, ty, speed, dt) {
  tx = clamp(tx, lo(), hi(w)); ty = clamp(ty, lo(), hi(w)); const dx = tx - e.x, dy = ty - e.y, m = hyp(dx, dy); if (m < 1e-4) return;
  const step = Math.min(m, speed * dt); e.x += dx / m * step; e.y += dy / m * step; if (Math.abs(dx) > .05) e.facingX = dx >= 0 ? 1 : -1;
}
const RING = { x: 0, y: 0 };
function ringPoint(e, r, tx, ty, radius) { if (!r.orbit) r.orbit = hashSeed(`${e.id}:unf:orbit`) % 2 ? 1 : -1; const a = Math.atan2(e.y - ty, e.x - tx) + r.orbit * .45; RING.x = tx + Math.cos(a) * radius; RING.y = ty + Math.sin(a) * radius; return RING; }
const easeTo = (v, to, rate, dt) => { const a = Number.isFinite(v) ? v : to, d = to - a, s = rate * dt; return Math.abs(d) <= s ? to : a + Math.sign(d) * s; };

// ---------------------------------------------------------------- the shell: closed (sealed) or open (its core exposed)
// Closed: untargetable (the Ice Shield's rule) and every blow scaled to nothing; open: `taken.open`. A retreat is always sealed.
function settleShell(e) {
  const closed = !(Number(e.unfOpen) > U.open.closedAt) || !!e.retreating || !!e.fleeTo;
  e.unfClosed = closed; e.untargetable = closed; e.foldTaken = closed ? U.taken.closed : U.taken.open;
}
export const unfolderClosed = (e) => !!e && isUnfolder(e) && !!e.unfClosed && !e.dead;

// ---------------------------------------------------------------- every frame
// True when its frame is spent (always, but for a retreat with somewhere to go: then monster-pack.js?v=r1561-a27f40507275's fleeStep carries it home).
export function unfolderFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const Fx = unfolderPools(e), r = unfolderRunOf(e); Fx.clock += dt;
  if (!Number.isFinite(e.unfAlt)) Object.assign(e, unfolderPoseDefaults());
  if (!(Number(e.bodyRadius) >= U.radius)) e.bodyRadius = U.radius;
  if (!Number.isFinite(e.unfHomeX)) { e.unfHomeX = e.x; e.unfHomeY = e.y; }
  tickPools(Fx, dt);
  if (e.dead) { if (r.move) endMove(e, r); r.fl = 0; e.unfFl = 0; e.unfShape = "cross"; e.unfOpen = ease(e.unfOpen, 1, dt * 2); e.unfAlt = Math.max(0, (Number(e.unfAlt) || 0) - dt * 1.6); e.unfSeam = Math.max(0, (Number(e.unfSeam) || 0) - dt * .5); e.unfCore = Math.max(0, (Number(e.unfCore) || 0) - dt * .7); e.unfHyper = Math.max(0, (Number(e.unfHyper) || 0) - dt); e.untargetable = false; e.foldTaken = 1; return true; }
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // a stagger never moves stone
  const spin = U.spin; e.unfYaw = ((Number(e.unfYaw) || 0) + dt * (e.unfOpen > .5 ? spin.open : spin.closed)) % (TAU * 64);
  // the Hypercube: from half health (read from its health, so a load or a pursuit is in the same phase)
  const share = e.maxHp > 0 ? clamp((Number(e.hp) || 0) / e.maxHp, 0, 1) : 1;
  if (!r.hyper && share <= U.hyper.at) { r.hyper = true; if (r.fight > 0) { burst(Fx, 3, e.x, e.y, F * 1.2, 1); w.shake?.(.15, .5); w.say?.(U.text.hyper); } }
  e.unfHyper = ease(e.unfHyper, r.hyper ? 1 : 0, dt * 1.5);
  if (e.fleeTo || e.retreating) { if (r.move) endMove(e, r); r.hold = 0; r.fl = 0; e.unfFl = 0; e.unfOpen = Math.max(0, (Number(e.unfOpen) || 0) - dt / U.open.fold); e.unfAlt = easeTo(e.unfAlt, U.hover, 2, dt); e.unfSeam = ease(e.unfSeam, .35, dt); e.unfCore = ease(e.unfCore, 0, dt * 2); innerHome(e, dt); settleShell(e); return !e.fleeTo; }
  const T = target(e, w), roused = wake(e, w);
  if (roused) { r.fight += dt; for (const id in r.cd) if (r.cd[id] > 0) r.cd[id] = Math.max(0, r.cd[id] - dt); }
  if (r.move) runMove(e, r, s, w, T, dt);
  else {
    // between moves: open for its punish window (`hold`), then it folds shut; only shut does it count down to the next move
    if (r.hold > 0) { r.hold -= dt; e.unfOpen = ease(e.unfOpen, 1, dt / U.open.unfold); }
    else { e.unfOpen = Math.max(0, (Number(e.unfOpen) || 0) - dt / U.open.fold); if (e.unfOpen <= 0) { e.unfShape = "cube"; if (roused) r.gap = Math.max(0, r.gap - dt); } }
    if (e.unfOpen <= 0 || r.hold <= 0) { const p = roused ? ringPoint(e, r, T.x, T.y, U.fly.standoff) : ringPoint(e, r, e.unfHomeX, e.unfHomeY, 3); steer(e, w, p.x, p.y, U.fly.speed * (roused ? 1 : .5), dt); }
    e.unfAlt = easeTo(e.unfAlt, U.hover, 2.5, dt); e.unfTilt = ease(e.unfTilt, spin.tilt, dt * 2); e.unfCage = ease(e.unfCage, 0, dt * 4); e.unfRollA = ease(e.unfRollA, 0, dt * 6);
    flourish(e, r, roused, dt);
    if (roused && r.gap <= 0 && e.unfOpen <= 0 && !(r.fl > 0)) pickMove(e, r, s, w, T); // never mid-flourish (it settles first)
  }
  if (!r.move || r.move !== "unfRoll") innerHome(e, dt);
  e.unfSeam = ease(e.unfSeam, e.unfOpen > U.open.closedAt ? .45 : 1, dt * 4); e.unfCore = ease(e.unfCore, e.unfOpen > U.open.closedAt ? 1 : 0, dt * 5);
  e.unfMove = r.move; settleShell(e);
  return true;
}
// Between moves, shut: once a wait (if it is long enough, at a hashed chance) and every `idle` s while it drifts unroused, it rearranges
// its own faces (UNFOLDER_MOTION.flourish). Presentation only: e.unfFl and e.unfFlK for the rig; its shell stays sealed.
function flourish(e, r, roused, dt) {
  const M = UNFOLDER_MOTION.flourish, shut = !(e.unfOpen > 0) && !(r.hold > 0);
  if (r.fl > 0) { r.fl += dt; if (r.fl >= M.dur || !shut) r.fl = 0; }
  else if (shut) {
    let go = false;
    if (roused) { r.flIdle = 0; if (!r.flDone && r.gap >= M.dur + M.margin) { r.flDone = true; go = frac(`${e.id}:unf:fl:${r.seq}`) < M.chance; } }
    else { r.flIdle = (Number(r.flIdle) || 0) + dt; if (r.flIdle >= M.idle) { r.flIdle = 0; go = true; } }
    if (go) { r.flN = (Number(r.flN) || 0) + 1; r.fl = 1e-6; r.flk = hashSeed(`${e.id}:unf:flk:${r.flN}`) % M.kinds.length; }
  }
  e.unfFl = r.fl > 0 ? clamp(r.fl / M.dur, 0, 1) : 0; e.unfFlK = Number(r.flk) || 0;
}
// Roused: it has seen her (within its sight) or been struck (the game's alert sets aggro).
function wake(e, w) { if (!e.aggro && w.player.hp > 0 && hyp(w.player.x - e.x, w.player.y - e.y) <= U.fly.sight) e.aggro = true; return !!e.aggro; }
// The inner cube at rest: inside the outer one (its centre), counter-rotating.
function innerHome(e, dt) { e.unfInnerX = ease(e.unfInnerX, e.x, dt * 6); e.unfInnerY = ease(e.unfInnerY, e.y, dt * 6); e.unfInnerAlt = ease(e.unfInnerAlt, (Number(e.unfAlt) || 0) + H * (1 - U.hyper.inner) + (Number(e.unfOpen) || 0) * U.hyper.rise, dt * 6); /* open, it rises clear of the core */ e.unfInnerYaw = ((Number(e.unfInnerYaw) || 0) + dt * U.spin.inner) % (TAU * 64); e.unfInnerRollA = ease(e.unfInnerRollA, 0, dt * 6); }

// ---------------------------------------------------------------- choosing a move
// Ready: its cooldown run down; within its range; never the same twice running when another is ready. A weighted pick, hashed from
// its id and its move count.
const READY = new Array(UNFOLDER_MOVES.length);
function pickMove(e, r, s, w, T) {
  let n = 0, sum = 0; const d = hyp(T.x - e.x, T.y - e.y);
  for (const id of UNFOLDER_MOVES) { if ((r.cd[id] || 0) > 0) continue; const a = A_(id); if (d < a.range[0] || d > a.range[1] + U.fly.standoff * .5) continue; if (e.packAttacks && !e.packAttacks.includes(id)) continue; READY[n++] = id; }
  if (!n) { r.gap = .3; return false; }
  for (let i = 0; i < n; i++) if (READY[i] !== r.last || n === 1) sum += UNFOLDER_WEIGHTS[READY[i]] || 1;
  let k = frac(`${e.id}:unf:pick:${r.seq}`) * sum, id = READY[0];
  for (let i = 0; i < n; i++) { if (READY[i] === r.last && n > 1) continue; k -= UNFOLDER_WEIGHTS[READY[i]] || 1; if (k < 0) { id = READY[i]; break; } }
  startMove(e, r, s, w, T, id); return true;
}
function startMove(e, r, s, w, T, id) {
  const a = A_(id); r.move = id; r.phase = "windup"; r.mt = r.total = windup(e, s, id); r.seq++; r.last = id; r.fl = 0; e.unfFl = 0;
  const d = r.d; d.k = 0; d.n = 0; d.hit = false; d.hit2 = false; d.caged = false; d.broken = false; d.folded = false; d.pair = false; d.in = 0; d.ring = -1; d.ring2 = -1; d.tx = T.x; d.ty = T.y; d.x0 = e.x; d.y0 = e.y;
  e.unfShape = a.shape; START[id](e, r, w, T, d);
}
function toPhase(r, phase, t) { r.phase = phase; r.mt = t; r.total = t; }
function endMove(e, r) {
  const id = r.move; clearMoveMarks(e); r.move = null; r.phase = null; e.unfK = 0; e.unfCage = 0; e.unfBroken = 0;
  if (id) { r.cd[id] = A_(id).cooldown; r.gap = U.gap; r.hold = U.open.linger; r.flDone = false; }
}
function runMove(e, r, s, w, T, dt) {
  r.mt -= dt; e.unfK = clamp(1 - r.mt / (r.total || 1), 0, 1);
  const a = A_(r.move);
  if (!a.closed) e.unfOpen = ease(e.unfOpen, 1, dt / U.open.unfold); // every move opens it but the Edge Roll (shut tight while it tumbles)
  RUN[r.move](e, r, w, T, r.d, dt);
  if (r.move && r.phase === "recover" && r.mt <= 0) endMove(e, r);
}

// ---------------------------------------------------------------- the shapes' hit tests (local to a mark: centre and heading)
// The cross: a column of four faces along the heading (cells -1..2) and one face either side of cell 0 (where it stood over her).
export function inCross(px, py, cx, cy, a, pad = 0) {
  const c = Math.cos(a), s = Math.sin(a), dx = px - cx, dy = py - cy, u = dx * c + dy * s, v = -dx * s + dy * c, h = H + pad;
  if (Math.abs(v) <= h && u >= -F - h && u <= 2 * F + h) { // the column
    for (let i = -1; i <= 2; i++) if (Math.abs(u - i * F) <= h) return true; }
  return Math.abs(u) <= h && Math.abs(v) <= F + h; // the arms
}
// A net (UNFOLDER_NETS[net]): its six face cells round its hub at (cx, cy), the heading `a`. The classic cross (net 0) is inCross's.
export function inNet(px, py, cx, cy, a, net = 0, pad = 0) {
  const N = UNFOLDER_NETS[net] || UNFOLDER_NETS[0], c = Math.cos(a), s = Math.sin(a), dx = px - cx, dy = py - cy, u = dx * c + dy * s, v = -dx * s + dy * c, h = H + pad;
  for (const [cu, cv] of N.cells) if (Math.abs(u - cu * F) <= h && Math.abs(v - cv * F) <= h) return true;
  return false;
}
// The net a cast opens into: a weighted pick, hashed from its id and its move count (`salt` names the use).
export function pickNet(e, seq, salt = "net") {
  let sum = 0; for (const N of UNFOLDER_NETS) sum += N.weight; let k = frac(`${e.id}:unf:${salt}:${seq}`) * sum;
  for (let i = 0; i < UNFOLDER_NETS.length; i++) { k -= UNFOLDER_NETS[i].weight; if (k < 0) return i; } return 0;
}
const pickForm = (e, seq, kind) => hashSeed(`${e.id}:unf:form:${kind}:${seq}`) % UNFOLDER_FORMS[kind].length;
// A face-sized square at (cx, cy) turned `a`.
export function inSquare(px, py, cx, cy, a, half, pad = 0) { const c = Math.cos(a), s = Math.sin(a), dx = px - cx, dy = py - cy; return Math.abs(dx * c + dy * s) <= half + pad && Math.abs(-dx * s + dy * c) <= half + pad; }
const segDist = (px, py, ax, ay, bx, by) => { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy, t = L > 0 ? clamp(((px - ax) * vx + (py - ay) * vy) / L, 0, 1) : 0; return hyp(px - (ax + vx * t), py - (ay + vy * t)); };
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

// ---------------------------------------------------------------- the moves
const START = {
  unfStamp(e, r, w, T, d) { const Fx = unfolderPools(e); d.a = Math.round(((Number(e.unfYaw) || 0) % TAU) / (Math.PI / 2)) * (Math.PI / 2) + (frac(`${e.id}:stamp:${r.seq}`) < .5 ? 0 : Math.PI / 4);
    const net = pickNet(e, r.seq); e.unfNet = net; d.n = net; // the net it opens into this time (its mark is exactly that net)
    const cells = (UNFOLDER_NETS[net] || UNFOLDER_NETS[0]).cells; // the net's six faces, a face each (inNet's)
    d.ring = mark(Fx, "cross", T.x, T.y, { a: d.a, r: F, cells, warn: r.total, n: 0, net }); d.pair = r.hyper; d.k = 0;
    if (d.pair) d.ring2 = mark(Fx, "cross", T.x, T.y, { a: d.a + U.hyper.pairTurn, r: F, cells, warn: r.total + U.hyper.pairDelay, n: 1, inner: true, net }); },
  unfStrip(e, r, w, T, d) { const Fx = unfolderPools(e), C = U.strip; d.dir = frac(`${e.id}:strip:${r.seq}`) < .5 ? 1 : -1; const toward = Math.atan2(T.y - e.y, T.x - e.x);
    d.a = toward - d.dir * C.sweep * C.lead; d.prev = d.a; e.unfAngle = d.a; d.x0 = e.x; d.y0 = e.y; e.unfForm = pickForm(e, r.seq, "strip");
    const L = C.faces * F; d.ring = mark(Fx, "arc", e.x, e.y, { a: d.a + d.dir * C.sweep / 2, span: C.sweep / 2, r: L, warn: r.total }); // the swept arc, and the hand (a face wide) where it starts and stops
    mark(Fx, "hand", e.x, e.y, { a: d.a, len: L, half: H, clip: L, warn: r.total }); mark(Fx, "hand", e.x, e.y, { a: d.a + d.dir * C.sweep, len: L, half: H, clip: L, warn: r.total }); },
  unfRoll(e, r, w, T, d) { d.hit = 0; d.hit2 = 0; d.in = 0; aimLane(e, T, d); layRoll(e, r, w, d); e.unfNet = pickNet(e, r.seq, "shake"); }, // the net it shakes loose into (presentation) // `hit`, `hit2`: the landings each cube has made
  unfCrown(e, r, w, T, d) { const Fx = unfolderPools(e); d.ring = mark(Fx, "cage", T.x, T.y, { from: -U.crown.half, len: U.crown.half, half: U.crown.half, warn: r.total }); e.unfAngle = 0; e.unfForm = pickForm(e, r.seq, "crown"); },
  unfTheorem(e, r, w, T, d) { const Fx = unfolderPools(e), G = U.theorem.size / 2; d.ring = mark(Fx, "grid", T.x, T.y, { from: -G, len: G, half: G, warn: r.total }); w.say?.(U.text.theorem); e.unfForm = pickForm(e, r.seq, "theorem"); },
};
// The Edge Roll's lane: toward her from where it is; the inner cube's (the Hypercube) turned `rollTurn` to a hashed side.
function aimLane(e, T, d) { const dx = T.x - e.x, dy = T.y - e.y, m = hyp(dx, dy) || 1; d.lx = dx / m; d.ly = dy / m; d.x0 = e.x; d.y0 = e.y; }
function layRoll(e, r, w, d) {
  const Fx = unfolderPools(e), C = U.roll, win = r.total, step = A_("unfRoll").active / C.tumbles; clearTells(Fx.marks);
  d.n = rollLength(w, d.x0, d.y0, d.lx, d.ly); e.unfLaneX = d.lx; e.unfLaneY = d.ly;
  for (let i = 1; i <= d.n; i++) mark(Fx, "square", d.x0 + d.lx * F * i, d.y0 + d.ly * F * i, { a: Math.atan2(d.ly, d.lx), from: -H, len: H, half: H, warn: win + step * i, n: i });
  if (r.hyper) { const sd = frac(`${e.id}:roll2:${r.seq}`) < .5 ? -1 : 1, a = Math.atan2(d.ly, d.lx) + sd * U.hyper.rollTurn; d.ilx = Math.cos(a); d.ily = Math.sin(a); d.ix0 = e.x; d.iy0 = e.y; d.in = rollLength(w, d.ix0, d.iy0, d.ilx, d.ily);
    e.unfInnerLaneX = d.ilx; e.unfInnerLaneY = d.ily;
    for (let i = 1; i <= d.in; i++) mark(Fx, "square", d.ix0 + d.ilx * F * i, d.iy0 + d.ily * F * i, { a, from: -H, len: H, half: H, warn: win + step * (i + .5), n: i, inner: true }); }
}
// How many tumbles fit inside the section down a lane.
function rollLength(w, x0, y0, lx, ly) { let n = 0; for (let i = 1; i <= U.roll.tumbles; i++) { const x = x0 + lx * F * i, y = y0 + ly * F * i; if (x < lo() || y < lo() || x > hi(w) || y > hi(w)) break; n = i; } return n; }
const RUN = {
  unfStamp(e, r, w, T, d, dt) { const a = A_("unfStamp"), C = U.stamp, Fx = unfolderPools(e), q = Fx.marks[d.ring], q2 = d.ring2 >= 0 ? Fx.marks[d.ring2] : null;
    if (r.phase === "windup") { const k = 1 - r.mt / (r.total || 1);
      if (k < C.track && q) { d.tx = T.x; d.ty = T.y; q.x = T.x; q.y = T.y; if (q2) { q2.x = T.x; q2.y = T.y; } } // it tracks her, then commits
      e.unfAngle = d.a; steer(e, w, d.tx, d.ty, Math.max(U.fly.speed, hyp(d.tx - e.x, d.ty - e.y) / Math.max(.15, r.mt - C.drop) + .5), dt);
      e.unfAlt = r.mt > C.drop ? easeTo(e.unfAlt, U.hover + C.lift, 3, dt) : Math.max(0, (Number(e.unfAlt) || 0) - (U.hover + C.lift) / C.drop * dt); e.unfTilt = ease(e.unfTilt, 0, dt * 6);
      if (r.mt <= 0) { e.x = d.tx; e.y = d.ty; e.unfAlt = 0; slam(e, w, Fx, d.tx, d.ty, d.a, 0, d.n); if (q) q.on = false; toPhase(r, "active", d.pair ? Math.max(a.active, U.hyper.pairDelay + .15) : a.active); } return; }
    if (r.phase === "active") { d.k += dt; e.unfAlt = 0;
      if (d.pair && !d.hit2 && d.k >= U.hyper.pairDelay) { d.hit2 = true; slam(e, w, Fx, d.tx, d.ty, d.a + U.hyper.pairTurn, 1, d.n); if (q2) q2.on = false; } // the inner cube's cross, turned 45 degrees
      if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
    e.unfAlt = easeTo(e.unfAlt, U.hover * .5, 2, dt);
  },
  unfStrip(e, r, w, T, d, dt) { const a = A_("unfStrip"), C = U.strip, p = w.player; e.unfAlt = easeTo(e.unfAlt, C.alt, 4, dt); e.unfTilt = ease(e.unfTilt, 0, dt * 6);
    if (r.phase === "windup") { e.unfAngle = d.a; if (r.mt <= 0) { d.prev = d.a; toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { const k = clamp(1 - r.mt / (r.total || 1), 0, 1), ang = d.a + d.dir * C.sweep * k, L = C.faces * F; e.unfAngle = ang;
      if (!d.hit && p.hp > 0) { const dx = p.x - d.x0, dy = p.y - d.y0, rr = hyp(dx, dy), b = Math.atan2(dy, dx), swept = angDiff(b, d.prev) * d.dir >= 0 && angDiff(ang, b) * d.dir >= 0,
          near = segDist(p.x, p.y, d.x0, d.y0, d.x0 + Math.cos(ang) * L, d.y0 + Math.sin(ang) * L) <= H + C.pad;
        if (rr <= L + C.pad && (near || swept)) { d.hit = true; hurt(e, w, "unfStrip", 1, rr >= C.tipFrom * F ? { source: "unfStrip", jumpable: true } : null); } }
      d.prev = ang; if (r.mt <= 0) { clearTells(unfolderPools(e).marks); toPhase(r, "recover", a.recover); } return; } // the arc and its hands
  },
  unfRoll(e, r, w, T, d, dt) { const a = A_("unfRoll"), C = U.roll, Fx = unfolderPools(e), step = a.active / C.tumbles;
    if (r.phase !== "recover") { e.unfOpen = Math.max(0, (Number(e.unfOpen) || 0) - dt / U.open.fold); e.unfShape = "cube"; } // shut tight until it has rolled
    if (r.phase === "windup") { const k = 1 - r.mt / (r.total || 1); if (k < C.track) { aimLane(e, T, d); layRoll(e, r, w, d); } // the lane tracks her, then commits
      e.unfAlt = easeTo(e.unfAlt, 0, 4, dt); e.unfTilt = ease(e.unfTilt, 0, dt * 6); e.unfAngle = Math.atan2(d.ly, d.lx); if (r.mt <= 0) { d.k = 0; toPhase(r, "active", Math.max(a.active, (d.in ? d.in + .5 : d.n) * step) + .02); } return; }
    if (r.phase === "active") { d.k += dt;
      // the outer cube: one tumble each `step` s (a quarter turn about the lane's edge, a face forward)
      const t1 = Math.min(d.n, d.k / step), done = Math.floor(t1 + 1e-9); e.x = d.x0 + d.lx * F * t1; e.y = d.y0 + d.ly * F * t1; e.unfAlt = Math.abs(Math.sin(Math.PI * (t1 % 1))) * (Math.SQRT2 - 1) * H; e.unfRollA = t1 * Math.PI / 2;
      while (d.hit < done) landing(e, w, Fx, ++d.hit, false, d.x0 + d.lx * F * d.hit, d.y0 + d.ly * F * d.hit);
      if (d.in) { const t2 = clamp(d.k / step - .5, 0, d.in), done2 = Math.floor(t2 + 1e-9); e.unfInnerX = d.ix0 + d.ilx * F * t2; e.unfInnerY = d.iy0 + d.ily * F * t2; e.unfInnerAlt = 0; e.unfInnerRollA = t2 * Math.PI / 2;
        while (d.hit2 < done2) landing(e, w, Fx, ++d.hit2, true, d.ix0 + d.ilx * F * d.hit2, d.iy0 + d.ily * F * d.hit2); }
      if (r.mt <= 0) { e.unfOpen = .2; toPhase(r, "recover", a.recover); } return; }
    // recovering: it shakes itself loose (opens, dizzy): its punish window begins here
    e.unfOpen = ease(e.unfOpen, 1, dt / U.open.unfold); e.unfShape = "cross"; e.unfAngle = Math.atan2(d.ly, d.lx); e.unfAlt = easeTo(e.unfAlt, .6, 2, dt); e.unfRollA = 0;
  },
  unfCrown(e, r, w, T, d, dt) { const a = A_("unfCrown"), C = U.crown, Fx = unfolderPools(e), q = Fx.marks[d.ring], p = w.player;
    if (r.phase === "windup") { const k = 1 - r.mt / (r.total || 1); if (k < C.track && q) { d.tx = T.x; d.ty = T.y; q.x = T.x; q.y = T.y; }
      steer(e, w, d.tx, d.ty, Math.max(U.fly.speed, hyp(d.tx - e.x, d.ty - e.y) / Math.max(.1, r.mt) + .5), dt); e.unfAlt = easeTo(e.unfAlt, 0, 4, dt); e.unfTilt = ease(e.unfTilt, 0, dt * 6);
      if (r.mt <= 0) { e.x = d.tx; e.y = d.ty; e.unfAlt = 0; if (q) q.on = false; layCage(e, Fx, d); d.caged = inSquare(p.x, p.y, d.tx, d.ty, 0, C.half, -.05) && p.hp > 0; d.hp0 = Number(e.hp) || 0;
        burst(Fx, 1, d.tx, d.ty, C.half * 1.4, .5); w.shake?.(.1, .25); if (d.caged) w.say?.(U.text.caged); toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { e.x = d.tx; e.y = d.ty;
      // a face breaks once `break` of its health has been dealt to it while the cage stands: the one nearest her, and the cage cannot close
      if (d.caged && !d.broken && (d.hp0 - (Number(e.hp) || 0)) >= C.break * (Number(e.maxHp) || 0)) { d.broken = true; let best = -1, bd = Infinity; for (let i = 0; i < Fx.walls.length; i++) { const W = Fx.walls[i]; if (!W.on) continue; const m = segDist(p.x, p.y, W.x0, W.y0, W.x1, W.y1); if (m < bd) { bd = m; best = i; } }
        if (best >= 0) { Fx.walls[best].broken = true; e.unfBroken |= 1 << Fx.walls[best].side; burst(Fx, 2, (Fx.walls[best].x0 + Fx.walls[best].x1) / 2, (Fx.walls[best].y0 + Fx.walls[best].y1) / 2, 1.2, .6); } w.say?.(U.text.broken); }
      if (r.mt <= C.fold && !d.broken) e.unfCage = ease(e.unfCage, 1, dt / C.fold * 1.5); // the walls fold inward as it closes
      if (r.mt <= 0) { if (!d.broken) { e.unfCage = 1; burst(Fx, 1, d.tx, d.ty, C.half, .5); w.shake?.(.14, .3); if (inSquare(p.x, p.y, d.tx, d.ty, 0, C.half, C.pad)) hurt(e, w, "unfCrown"); }
        for (const W of Fx.walls) W.on = false; toPhase(r, "recover", a.recover); } return; }
    e.unfCage = ease(e.unfCage, 0, dt * 3); e.unfAlt = easeTo(e.unfAlt, U.hover * .6, 2, dt);
  },
  unfTheorem(e, r, w, T, d, dt) { const a = A_("unfTheorem"), C = U.theorem, Fx = unfolderPools(e), q = Fx.marks[d.ring], p = w.player;
    e.unfAlt = easeTo(e.unfAlt, C.alt - H, 3, dt); e.unfTilt = ease(e.unfTilt, 0, dt * 4);
    if (r.phase === "windup") { if (q) { q.x = T.x; q.y = T.y; } d.tx = T.x; d.ty = T.y; steer(e, w, d.tx, d.ty, U.fly.speed * 1.4, dt);
      if (r.mt <= 0) { layGrid(e, r, Fx, d); toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { d.k += dt;
      for (let i = 0; i < Fx.lines.length; i++) { const L = Fx.lines[i]; if (!L.on) continue; const was = L.t; L.t = d.k - L.at; if (L.fired || L.t < C.tell) continue;
        if (was < C.tell) for (const m of Fx.marks) if (m.on && m.kind === "line" && m.n === i) m.on = false; // its tell has landed: the beam
        if (!L.hit && p.hp > 0 && segDist(p.x, p.y, L.x0, L.y0, L.x1, L.y1) <= C.half + .12) { L.hit = true; hurt(e, w, "unfTheorem", 1, { source: "unfTheorem", beam: true }); }
        if (L.t >= C.tell + C.beam) { L.fired = true; L.on = false; } }
      if (r.mt <= 0) { if (q) q.on = false; for (const L of Fx.lines) L.on = false; toPhase(r, "recover", a.recover); } return; }
  },
};
// The Net Stamp's slam: the net (`which` 0 the outer cube's, 1 the inner's) strikes everything in it once.
function slam(e, w, Fx, x, y, a, which, net = 0) {
  const p = w.player; burst(Fx, which ? 4 : 0, x, y, F, .55, a, net); w.shake?.(which ? .1 : .16, .3);
  if (p.hp > 0 && inNet(p.x, p.y, x, y, a, net, U.stamp.pad)) hurt(e, w, "unfStamp");
}
// An Edge Roll landing (the `i`th of a cube's lane): its footprint strikes.
function landing(e, w, Fx, i, inner, x, y) {
  const p = w.player, a = Math.atan2(inner ? e.unfRun.d.ily : e.unfRun.d.ly, inner ? e.unfRun.d.ilx : e.unfRun.d.lx); burst(Fx, 1, x, y, H * 1.2, .4, a); w.shake?.(.07, .15);
  for (const q of Fx.marks) if (q.on && q.kind === "square" && q.n === i && q.inner === inner) q.on = false;
  if (p.hp > 0 && inSquare(p.x, p.y, x, y, a, H, U.roll.pad)) hurt(e, w, "unfRoll");
}
// The Crown's cage: four walls round (d.tx, d.ty), `half` out (temporary blockers: unfolder-hooks.ts keeps her inside a closed side).
function layCage(e, Fx, d) {
  const h = U.crown.half, x = d.tx, y = d.ty, S = [[x - h, y - h, x + h, y - h], [x + h, y - h, x + h, y + h], [x + h, y + h, x - h, y + h], [x - h, y + h, x - h, y - h]];
  for (let i = 0; i < 4 && i < Fx.walls.length; i++) { const W = Fx.walls[i]; W.on = true; W.x0 = S[i][0]; W.y0 = S[i][1]; W.x1 = S[i][2]; W.y1 = S[i][3]; W.side = i; W.broken = false; }
}
// The Theorem's grid: `lines` lines, half running east-west and half north-south, `size` long, evenly spaced over the square round her,
// each armed in turn (a hashed order).
function layGrid(e, r, Fx, d) {
  const C = U.theorem, n = Math.min(C.lines, Fx.lines.length), half = n >> 1, S = C.size / 2, gap = C.size / half, seed = `${e.id}:grid:${r.seq}`;
  for (let i = 0; i < n; i++) { const L = Fx.lines[i], k = i % half, o = -S + gap * (k + .5), across = i < half;
    L.on = true; L.fired = false; L.hit = false; L.t = 0; if (across) { L.x0 = d.tx - S; L.x1 = d.tx + S; L.y0 = L.y1 = d.ty + o; } else { L.y0 = d.ty - S; L.y1 = d.ty + S; L.x0 = L.x1 = d.tx + o; } L.at = 0; }
  // the order: a hashed shuffle, so no two fights draw it the same, the same fight always does
  for (let i = 0; i < n; i++) Fx.lines[i].at = i;
  for (let i = n - 1; i > 0; i--) { const j = hashSeed(`${seed}:${i}`) % (i + 1), t = Fx.lines[i].at; Fx.lines[i].at = Fx.lines[j].at; Fx.lines[j].at = t; }
  for (let i = 0; i < n; i++) { const L = Fx.lines[i]; L.at *= C.stagger; L.t = -L.at; // each line's tell: from now until its beam (`at` + `tell`), its hit's segment and width
    mark(Fx, "line", L.x0, L.y0, { a: Math.atan2(L.y1 - L.y0, L.x1 - L.x0), len: hyp(L.x1 - L.x0, L.y1 - L.y0), half: C.half, warn: L.at + C.tell, n: i }); }
}

// ---------------------------------------------------------------- the pools each frame
function tickPools(Fx, dt) {
  for (const q of Fx.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  tickTells(Fx.marks, "unfolder", dt); // a stray tell never lingers
}
