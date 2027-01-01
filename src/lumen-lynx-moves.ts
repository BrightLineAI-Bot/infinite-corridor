// Lumenlynx's runtime (lumen-lynx.ts holds every number). It runs its own frame (lynxFrame, called by monster-pack.ts updatePackMonster
// before the shared brain, which it never uses): its prowl and darts, its moves and its pools. Every blow is marked first: a lane, a ring
// or an arc on the ground, the quills' converging ring, each Starfall meteor's own spot.
//
// Its warnings are beast tells (beast-tells.ts, stage 2: BEAST_TELL_KINDS.lumenLynx; e.lnxFx.marks is its tell pool): every one the shape
// its blow strikes (a rake's arc where its lunge takes it, the afterimages', breath's and drill's capsules, the gaze's two beams, each
// Starfall meteor's spot); no wind-up or fixed lead is shorter than the world-beast floor (beastWindup, BEAST_TELLS.floor).
//
// Bounded for the phone: its pools are made once on the creature (e.lnxFx, LYNX_CAPS: 18 tells, 8 quills, 8 meteors, 10 bursts, a 10-point
// streak, 2 afterimages); a move's working record (e.lnxRun.d) is made once and reused; nothing is allocated per frame. Every choice is
// hashed from its id and its move count: no Math.random. A reload resumes no move (resetLynxRuntime): it is back on its feet, on the
// ground, where it was, and its pools are empty.
//
// The pose contract the art reads (lumen-lynx-render.ts, close-view-beast-lynx.ts; never timing): e.lnxAct (what it is doing: "prowl",
// "dash", "crouch", "rake", "pounce", "quills", "gaze", "breath", "drill", "dig", "under", "erupt", "rise", "sky", "land", "roar"),
// e.lnxK (0..1 through it), e.lnxAir (tiles up), e.lnxGlow (0..1 its freckles), e.lnxMouth (0..1), e.lnxEyes (0..1), e.lnxDrill (0..1 the
// drill form: Tim, 2026-12-29, its body is never turned over: the art swaps it for the drill), e.lnxHide (0..1 under the ground or out of
// sight in the sky), e.lnxFaceA (a world angle), e.lnxGait (tiles walked, for the stride), e.lnxBeam (0 none, 1 the Twin Gaze, 2 Lumen
// Breath), e.lnxBeamA / e.lnxBeamB (its beams' world angles), e.lnxBeamOn (0..1 aiming, firing), e.lnxBeamX / e.lnxBeamY (where they
// start). The images, quills, meteors, marks, bursts and streak are e.lnxFx's.
import { hashSeed } from "./random.ts";
import { ensureTells, layTell, tickTells, clearTells, beastWindup } from "./beast-tells.ts";
import { LYNX, LYNX_ATTACKS, LYNX_CAPS, LYNX_WEIGHTS, LYNX_CHOSEN, isLynx } from "./lumen-lynx.ts";

const TAU = Math.PI * 2, U = LYNX, A_ = (id) => LYNX_ATTACKS[id];
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
const ease = (v, to, k) => (Number(v) || 0) + (to - (Number(v) || 0)) * Math.min(1, k);
const wrap = (a) => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
let K = null; // monster-pack.ts hands over its helpers once (damageOf, windupScale)
export function installLynxKit(kit) { K = kit; }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const LNX_FX_VERSION = 1;
function poolOf(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshQuill = () => ({ on: false, sx: 0, sy: 0, cx: 0, cy: 0, cz: 0, t: 0, ft: 1, done: false });
const freshMeteor = () => ({ on: false, x: 0, y: 0, ox: 0, oy: 0, warn: 0, total: 0, t: 0, fell: false, tell: -1 });
const freshBurst = () => ({ on: false, kind: 0, x: 0, y: 0, a: 0, r: 0, t: 0, total: 0 });
const freshStreak = () => ({ on: false, x: 0, y: 0, t: 0 });
const freshImage = () => ({ on: false, x: 0, y: 0, a: 0, step: 0, t: 0, sw: 0, run: 0, len: 0, alpha: 0, hit: false, mark: -1, face: 0 });
export function lynxPools(e) {
  if (e.lnxFx && e.lnxFx.v === LNX_FX_VERSION && Array.isArray(e.lnxFx.images)) { ensureTells(e.lnxFx, "lumenLynx"); return e.lnxFx; } // a saved pool of older marks is made again (beast-tells.ts)
  const C = LYNX_CAPS; e.lnxFx = { v: LNX_FX_VERSION, clock: 0, head: 0, metHits: 0, marks: ensureTells({ marks: null }, "lumenLynx"), quills: poolOf(C.quills, freshQuill), meteors: poolOf(C.meteors, freshMeteor),
    bursts: poolOf(C.bursts, freshBurst), streak: poolOf(C.streak, freshStreak), images: poolOf(C.images, freshImage) };
  return e.lnxFx;
}
const takeIndex = (list) => { for (let i = 0; i < list.length; i++) if (!list[i].on) return i; return -1; };
export function lynxLive(e, kind) { const L = e?.lnxFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on) n++; return n; }
function burst(Fx, kind, x, y, r, total, a = 0) { const i = takeIndex(Fx.bursts); if (i < 0) return; const q = Fx.bursts[i]; q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.a = a; q.t = 0; q.total = total; }
// Its warnings are beast tells (beast-tells.ts: BEAST_TELL_KINDS.lumenLynx gives each kind's shape and severity; the geometry is the hit's).
const mark = (Fx, kind, x, y, o) => layTell(Fx.marks, "lumenLynx", kind, x, y, o);
const arcOf = (warn, reach, half, a) => ({ a, span: half, r: reach, warn }); // inArc: within `reach` and `half` radians of `a`
// Where a rake's arc lies: it lunges `lunge` along its aim before it strikes.
function rakeAt(e, a, P) { P.x = e.x + Math.cos(a) * U.rake.lunge; P.y = e.y + Math.sin(a) * U.rake.lunge; return P; }
const RK = { x: 0, y: 0 };
const markOf = (Fx, i) => i >= 0 ? Fx.marks[i] : null;
function unmark(Fx, i) { if (i >= 0 && Fx.marks[i]) Fx.marks[i].on = false; return -1; }
function streak(Fx, x, y) { const q = Fx.streak[Fx.head % Fx.streak.length]; Fx.head = (Fx.head + 1) % Fx.streak.length; q.on = true; q.x = x; q.y = y; q.t = 0; }
export function clearLynxPools(e) { const Fx = e.lnxFx; if (Fx) for (const k of ["marks", "quills", "meteors", "bursts", "streak", "images"]) for (const q of Fx[k] || []) q.on = false; }

// ---------------------------------------------------------------- the pose contract's rest; the run record; a reload
export const lynxPoseDefaults = () => ({ lnxAct: "prowl", lnxK: 0, lnxAir: 0, lnxGlow: 0, lnxMouth: 0, lnxEyes: 0, lnxDrill: 0, lnxHide: 0, lnxFaceA: NaN, lnxGait: 0,
  lnxBeam: 0, lnxBeamA: 0, lnxBeamB: 0, lnxBeamOn: 0, lnxBeamX: 0, lnxBeamY: 0, lnxMove: null });
const RUN_V = 1;
const freshRun = () => ({ v: RUN_V, move: null, phase: null, mt: 0, total: 0, seq: 0, cd: {}, gap: U.first, last: null, fight: 0, dartT: 0, dash: { on: false, x: 0, y: 0 }, darts: 0,
  d: { hit: false, hits: 0, n: 0, cx: 0, cy: 0, ax: 0, ay: 0, a: 0, a0: 0, a1: 0, len: 0, run: 0, mark: -1, step: "", st: 0, k: 0, erupts: 0, sky: false, h0: false, h1: false, aside: 0 } });
export function lynxRunOf(e) { if (!e.lnxRun || e.lnxRun.v !== RUN_V || !e.lnxRun.d || !e.lnxRun.dash) e.lnxRun = freshRun(); return e.lnxRun; }
// A reload (monster-pack.ts resetPackRuntime): no move resumes; it stands on the ground where it was, seen and targetable; its pools go.
export function resetLynxRuntime(e) {
  const r = lynxRunOf(e); r.move = null; r.phase = null; r.gap = Math.max(r.gap, U.first); r.dash.on = false; clearLynxPools(e);
  Object.assign(e, { lnxAct: "prowl", lnxK: 0, lnxAir: 0, lnxGlow: 0, lnxMouth: 0, lnxEyes: 0, lnxDrill: 0, lnxHide: 0, lnxBeam: 0, lnxBeamOn: 0, lnxMove: null, untargetable: false });
  return e;
}

// ---------------------------------------------------------------- damage and pacing
export function lynxDmg(e, id) { return Math.max(1, Math.ceil(K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (A_(id)?.damage ?? 1))); }
const windup = (e, s, id) => beastWindup(A_(id).windup * Math.max(1, Number(K?.windupScale?.(s, e)) || 1)); // never under the world-beast floor (beast-tells.ts)
function hurt(e, w, id) { const p = w.player; if (!(p.hp > 0)) return false; return !!w.hurt(e, lynxDmg(e, id), { source: id }); }
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy || 1, t = clamp(((px - ax) * vx + (py - ay) * vy) / L, 0, 1); return hyp(px - ax - vx * t, py - ay - vy * t); }
function inArc(T, x, y, a, reach, half) { const dx = T.x - x, dy = T.y - y, d = hyp(dx, dy); if (d > reach + .3) return false; if (d < .4) return true; return Math.abs(wrap(Math.atan2(dy, dx) - a)) <= half; }

// ---------------------------------------------------------------- moving (the section's bounds, and w.open: never into rock or a wall)
const SZ = { W: 32, H: 32 };
function stepTo(e, w, x, y) {
  const lo = U.move.inset; x = clamp(x, lo, SZ.W - 1 - lo); y = clamp(y, lo, SZ.H - 1 - lo); const ok = (a, b) => !w.open || !!w.open(a, b);
  const was = hyp(x - e.x, y - e.y); let moved = false;
  if (ok(x, y)) { e.x = x; e.y = y; moved = true; } else if (ok(x, e.y)) { e.x = x; moved = true; } else if (ok(e.x, y)) { e.y = y; moved = true; }
  if (moved) e.lnxGait = (Number(e.lnxGait) || 0) + Math.min(was, 2); return moved;
}
function toward(e, w, tx, ty, speed, dt) { const dx = tx - e.x, dy = ty - e.y, d = hyp(dx, dy); if (d < .02) return true; const st = Math.min(d, speed * dt); stepTo(e, w, e.x + dx / d * st, e.y + dy / d * st); return d - st < .05; }
// How far a straight run from (x, y) along `a` goes before something solid, at most `len` (checked every half tile).
function runLength(w, x, y, a, len) { if (!w.open) return len; const c = Math.cos(a), s = Math.sin(a); for (let u = .5; u <= len; u += .5) { const px = x + c * u, py = y + s * u, lo = U.move.inset; if (px < lo || py < lo || px > SZ.W - 1 - lo || py > SZ.H - 1 - lo || !w.open(px, py)) return Math.max(0, u - .5); } return len; }

// ---------------------------------------------------------------- every frame
// True when its frame is spent (always, but for a retreat with somewhere to go: then monster-pack.ts's fleeStep carries it home).
export function lynxFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const Fx = lynxPools(e), r = lynxRunOf(e), p = w.player; SZ.W = Number(w.width) || 32; SZ.H = Number(w.height) || SZ.W; Fx.clock += dt;
  if (typeof e.lnxAct !== "string") Object.assign(e, lynxPoseDefaults());
  if (!(Number(e.bodyRadius) >= U.radius)) e.bodyRadius = U.radius;
  tickPools(e, r, Fx, w, p, dt);
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0;
  if (e.dead) { lynxDeathSweep(e); return true; } // fallen: nothing of it lingers (its quills, meteors, beams, images, marks and streak go at once)
  if (e.fleeTo || e.retreating) { if (r.move) endMove(e, r, Fx, w); r.dash.on = false; e.lnxHide = ease(e.lnxHide, 0, dt * 4); e.lnxAir = ease(e.lnxAir, 0, dt * 4); e.lnxDrill = ease(e.lnxDrill, 0, dt * 4); e.lnxBeam = 0; e.lnxGlow = 0; e.untargetable = false; e.lnxAct = e.dead ? "prowl" : "dash"; e.lnxMove = null; return e.dead ? true : !e.fleeTo; }
  if (!e.aggro && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= U.wake) e.aggro = true;
  if (!e.aggro) { e.lnxAct = "prowl"; settle(e, dt); return true; }
  r.fight += dt; for (const id in r.cd) if (r.cd[id] > 0) r.cd[id] = Math.max(0, r.cd[id] - dt);
  // come into another fight (lumen-lynx-join.ts): it runs in roaring and starts nothing for its arrival
  if ((Number(e.kinArriving) || 0) > 0) { e.kinArriving = Math.max(0, e.kinArriving - dt); e.lnxAct = "roar"; e.lnxK = 1 - e.kinArriving / U.arrive; toward(e, w, p.x, p.y, U.move.prowl * .6, dt); face(e, p.x - e.x, p.y - e.y, dt); settle(e, dt); return true; }
  if (r.move) runMove(e, r, s, w, Fx, p, dt);
  else { settle(e, dt); r.gap = Math.max(0, r.gap - dt); r.dartT = Math.max(0, r.dartT - dt);
    if (p.hp > 0 && r.gap <= 0 && !r.dash.on && pickMove(e, r, s, w, Fx, p)) { /* started */ } else roam(e, r, w, Fx, p, dt); }
  e.lnxMove = r.move; if (p.x !== e.x) e.facingX = p.x >= e.x ? 1 : -1; return true;
}
// Its pose eases back to rest between moves.
function settle(e, dt) { e.lnxGlow = ease(e.lnxGlow, 0, dt * 4); e.lnxMouth = ease(e.lnxMouth, 0, dt * 5); e.lnxEyes = ease(e.lnxEyes, 0, dt * 5); e.lnxDrill = ease(e.lnxDrill, 0, dt * 5); e.lnxAir = ease(e.lnxAir, 0, dt * 6); e.lnxHide = ease(e.lnxHide, 0, dt * 6); e.lnxBeam = 0; e.lnxBeamOn = 0; if (e.lnxHide < .5) e.untargetable = false; }
// Its facing for the art (e.lnxFaceA, a world angle), turned quickly toward (dx, dy).
function face(e, dx, dy, dt, rate = 12) { if (dx * dx + dy * dy < 1e-6) return; const want = Math.atan2(dy, dx); if (!Number.isFinite(e.lnxFaceA)) { e.lnxFaceA = want; return; } const da = wrap(want - e.lnxFaceA), st = rate * dt; e.lnxFaceA = wrap(e.lnxFaceA + clamp(da, -st, st)); }
// Between moves: a dart to a hashed side of her (now and then), else a prowl into its band round her.
function roam(e, r, w, Fx, p, dt) {
  const M = U.move, dx = p.x - e.x, dy = p.y - e.y, d = hyp(dx, dy) || 1;
  if (r.dash.on) { e.lnxAct = "dash"; const ox = e.x, oy = e.y, done = toward(e, w, r.dash.x, r.dash.y, M.dashSpeed, dt); face(e, e.x - ox, e.y - oy, dt, 20); if (hyp(e.x - ox, e.y - oy) < 1e-3 || done) r.dash.on = false; streak(Fx, e.x, e.y); return; }
  if (r.dartT <= 0 && r.fight > U.first) { r.dartT = M.dartEvery; r.darts++; const side = frac(`${e.id}:lnx:dart:${r.darts}`) < .5 ? -1 : 1, tilt = (frac(`${e.id}:lnx:dartk:${r.darts}`) - .5) * .8;
    const a = Math.atan2(-dy, -dx) + side * (1.1 + tilt), rad = clamp(d, M.near + .5, M.far); r.dash.x = p.x + Math.cos(a) * rad; r.dash.y = p.y + Math.sin(a) * rad;
    if (hyp(r.dash.x - e.x, r.dash.y - e.y) > M.dash) { const k = M.dash / hyp(r.dash.x - e.x, r.dash.y - e.y); r.dash.x = e.x + (r.dash.x - e.x) * k; r.dash.y = e.y + (r.dash.y - e.y) * k; }
    r.dash.on = true; e.lnxAct = "dash"; return; }
  e.lnxAct = "prowl"; face(e, dx, dy, dt);
  if (d > M.far) toward(e, w, p.x, p.y, M.prowl, dt); else if (d < M.near) stepTo(e, w, e.x - dx / d * M.prowl * dt, e.y - dy / d * M.prowl * dt);
  else { const sd = frac(`${e.id}:lnx:circle:${r.seq}`) < .5 ? -1 : 1; stepTo(e, w, e.x - dy / d * sd * M.prowl * .45 * dt, e.y + dx / d * sd * M.prowl * .45 * dt); }
}

// ---------------------------------------------------------------- choosing a move
const READY = new Array(LYNX_CHOSEN.length);
function pickMove(e, r, s, w, Fx, T) {
  let n = 0, sum = 0; const d = hyp(T.x - e.x, T.y - e.y);
  for (const id of LYNX_CHOSEN) { if ((r.cd[id] || 0) > 0) continue; const a = A_(id); if (d < a.range[0] || d > a.range[1]) continue; if (e.packAttacks && !e.packAttacks.includes(id)) continue; READY[n++] = id; }
  if (!n) return false;
  for (let i = 0; i < n; i++) if (READY[i] !== r.last || n === 1) sum += LYNX_WEIGHTS[READY[i]] || 1;
  let k = frac(`${e.id}:lnx:pick:${r.seq}`) * sum, id = READY[0];
  for (let i = 0; i < n; i++) { if (READY[i] === r.last && n > 1) continue; k -= LYNX_WEIGHTS[READY[i]] || 1; if (k < 0) { id = READY[i]; break; } }
  startMove(e, r, s, w, Fx, T, id); return true;
}
function startMove(e, r, s, w, Fx, T, id) {
  r.move = id; r.phase = "windup"; r.mt = r.total = windup(e, s, id); r.seq++; r.last = id; r.dash.on = false;
  const d = r.d; d.hit = false; d.hits = 0; d.n = 0; d.mark = -1; d.step = ""; d.st = 0; d.k = 0; d.erupts = 0; d.sky = false; d.h0 = false; d.h1 = false; d.run = 0; d.aside = 0;
  w.moveSeen?.(e, id); START[id](e, r, w, Fx, T, d);
}
function toPhase(r, phase, t) { r.phase = phase; r.mt = t; r.total = t; }
function endMove(e, r, Fx, w) {
  const id = r.move, d = r.d; d.mark = unmark(Fx, d.mark); for (const q of Fx.images) q.on = false; clearTells(Fx.marks, KEEP); // a meteor's spot stays until it falls
  r.move = null; r.phase = null; e.lnxBeam = 0; e.lnxBeamOn = 0; e.untargetable = false; e.lnxHide = Math.min(e.lnxHide, .4);
  if (!id) return; r.cd[id] = A_(id).cooldown; r.gap = U.gap; r.dartT = Math.min(r.dartT, U.gap * .5);
}
function runMove(e, r, s, w, Fx, T, dt) { r.mt -= dt; const k = r.total > 0 ? clamp(1 - r.mt / r.total, 0, 1) : 1; e.lnxK = k; RUN[r.move](e, r, w, Fx, T, r.d, dt, k); if (r.move && r.phase === "recover" && r.mt <= 0) endMove(e, r, Fx, w); }
const aimAt = (e, T) => Math.atan2(T.y - e.y, T.x - e.x);
const KEEP = Object.freeze(["meteor"]);

// ---------------------------------------------------------------- the moves
const START = {
  lnxRake(e, r, w, Fx, T, d) { d.a = aimAt(e, T); rakeAt(e, d.a, RK); d.mark = mark(Fx, "arc", RK.x, RK.y, arcOf(r.total, U.rake.reach, U.rake.half, d.a)); },
  lnxPounce(e, r, w, Fx, T, d) { d.ax = e.x; d.ay = e.y; pounceSpot(e, T, d); d.mark = mark(Fx, "ring", d.cx, d.cy, { r: U.pounce.radius, warn: r.total + A_("lnxPounce").active }); },
  lnxQuills(e, r, w, Fx, T, d) { d.cx = T.x; d.cy = T.y; d.mark = mark(Fx, "ring", d.cx, d.cy, { r: U.quills.radius, warn: r.total + U.quills.flight + U.quills.stagger * U.quills.count }); w.say?.(U.text.quills); },
  lnxAfter(e, r, w, Fx, T, d) { const n = e.maxHp > 0 && e.hp / e.maxHp <= U.after.twoAt ? 2 : 1, base = aimAt(e, T); d.n = n; d.aside = frac(`${e.id}:lnx:aside:${r.seq}`) < U.after.asideChance ? (frac(`${e.id}:lnx:asideSide:${r.seq}`) < .5 ? -1 : 1) : 0;
    for (let i = 0; i < n; i++) { const I = Fx.images[i]; I.on = true; I.step = 0; I.t = 0; I.sw = 0; I.run = 0; I.alpha = 0; I.hit = false; imageLane(e, I, T, i, n, base); I.mark = mark(Fx, "lane", I.x, I.y, { a: I.a, len: I.len, half: U.after.half, warn: r.total }); } // its charge: segDist along its run
    w.say?.(n === 2 ? U.text.two : U.text.after); },
  lnxGaze(e, r, w, Fx, T, d) { const a = aimAt(e, T), G = U.gaze; d.a0 = a - G.spread; d.a1 = a + G.spread; d.a = a; beamFrom(e, d); e.lnxBeam = 1; e.lnxBeamOn = 0; // its two beams where they open (they scissor shut from there)
    d.mark = mark(Fx, "beam", d.ax, d.ay, { a: d.a0, len: G.length, half: G.half, warn: r.total }); d.n = mark(Fx, "beam", d.ax, d.ay, { a: d.a1, len: G.length, half: G.half, warn: r.total }); },
  lnxBreath(e, r, w, Fx, T, d) { d.a = aimAt(e, T); beamFrom(e, d); d.mark = mark(Fx, "breath", d.ax, d.ay, { a: d.a, len: U.breath.length, half: U.breath.half, warn: r.total }); e.lnxBeam = 2; e.lnxBeamOn = 0; w.say?.(U.text.breath); },
  lnxDrill(e, r, w, Fx, T, d) { d.a = aimAt(e, T); d.len = drillLen(e, w, T, d.a); d.mark = mark(Fx, "drill", e.x, e.y, { a: d.a, len: d.len, half: U.drill.half, warn: r.total }); w.say?.(U.text.drill); },
  lnxBurrow(e, r, w, Fx, T, d) { d.step = "dig"; w.say?.(U.text.dig); },
};
function pounceSpot(e, T, d) { const dx = T.x - e.x, dy = T.y - e.y, m = hyp(dx, dy), k = m > U.pounce.reach ? U.pounce.reach / m : 1; d.cx = e.x + dx * k; d.cy = e.y + dy * k; }
function drillLen(e, w, T, a) { return Math.max(1, runLength(w, e.x, e.y, a, Math.min(U.drill.length, hyp(T.x - e.x, T.y - e.y) + 2.5))); }
function beamFrom(e, d) { const f = Number.isFinite(e.lnxFaceA) ? e.lnxFaceA : d.a; d.ax = e.x + Math.cos(f) * .9; d.ay = e.y + Math.sin(f) * .9; e.lnxBeamX = d.ax; e.lnxBeamY = d.ay; e.lnxBeamA = d.a0 || d.a; e.lnxBeamB = d.a1 || d.a; }
const tracking = (r, share) => r.mt > r.total * (1 - share);
const RUN = {
  lnxRake(e, r, w, Fx, T, d, dt, k) { const a = A_("lnxRake"), q = markOf(Fx, d.mark);
    if (r.phase === "windup") { e.lnxAct = "rake"; if (tracking(r, U.rake.track)) { d.a = aimAt(e, T); if (q) { rakeAt(e, d.a, RK); q.x = RK.x; q.y = RK.y; q.a = d.a; } } face(e, Math.cos(d.a), Math.sin(d.a), dt, 20);
      if (r.mt <= 0) { d.mark = unmark(Fx, d.mark); stepTo(e, w, e.x + Math.cos(d.a) * U.rake.lunge, e.y + Math.sin(d.a) * U.rake.lunge); burst(Fx, 5, e.x, e.y, U.rake.reach, .3, d.a);
        if (T.hp > 0 && inArc(T, e.x, e.y, d.a, U.rake.reach, U.rake.half)) hurt(e, w, "lnxRake"); toPhase(r, "active", a.active); } return; }
    if (r.phase === "active" && r.mt <= 0) toPhase(r, "recover", a.recover); },
  lnxPounce(e, r, w, Fx, T, d, dt, k) { const a = A_("lnxPounce"), q = markOf(Fx, d.mark);
    if (r.phase === "windup") { e.lnxAct = "crouch"; if (tracking(r, U.pounce.track)) { pounceSpot(e, T, d); if (q) { q.x = d.cx; q.y = d.cy; } } face(e, d.cx - e.x, d.cy - e.y, dt, 20);
      if (r.mt <= 0) { d.ax = e.x; d.ay = e.y; toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { e.lnxAct = "pounce"; const u = clamp(1 - r.mt / (r.total || 1), 0, 1); stepTo(e, w, d.ax + (d.cx - d.ax) * u, d.ay + (d.cy - d.ay) * u); e.lnxAir = Math.sin(u * Math.PI) * U.pounce.lift; streak(Fx, e.x, e.y);
      if (r.mt <= 0) { e.lnxAir = 0; d.mark = unmark(Fx, d.mark); burst(Fx, 1, e.x, e.y, U.pounce.radius, .45); w.shake?.(.06, .2); if (T.hp > 0 && hyp(T.x - e.x, T.y - e.y) <= U.pounce.radius + .2) hurt(e, w, "lnxPounce"); toPhase(r, "recover", a.recover); } } },
  lnxQuills(e, r, w, Fx, T, d, dt, k) { const a = A_("lnxQuills"), Q = U.quills, q = markOf(Fx, d.mark);
    if (r.phase === "windup") { e.lnxAct = "quills"; e.lnxGlow = k; face(e, T.x - e.x, T.y - e.y, dt); d.cx = T.x; d.cy = T.y; if (q) { q.x = d.cx; q.y = d.cy; }
      if (r.mt <= 0) { loose(e, Fx, d); toPhase(r, "active", a.active); d.st = 0; } return; }
    if (r.phase === "active") { e.lnxGlow = ease(e.lnxGlow, .3, dt * 3); d.st += dt;
      if (d.st < Q.flight * Q.track) { const dx = T.x - d.cx, dy = T.y - d.cy, m = hyp(dx, dy), st = Math.min(m, Q.steer * dt); if (m > 1e-3) { d.cx += dx / m * st; d.cy += dy / m * st; } if (q) { q.x = d.cx; q.y = d.cy; } }
      let live = 0; for (const u of Fx.quills) { if (!u.on || u.done) continue; u.t += dt / u.ft; if (u.t >= 1) { u.done = true; u.t = 1; burst(Fx, 2, d.cx, d.cy, .5, .3); if (d.hits < Q.hits && T.hp > 0 && hyp(T.x - d.cx, T.y - d.cy) <= Q.radius) { d.hits++; hurt(e, w, "lnxQuills"); } } else live++; }
      if (!live || r.mt <= 0) { d.mark = unmark(Fx, d.mark); burst(Fx, 2, d.cx, d.cy, Q.radius, .45); for (const u of Fx.quills) u.on = false; toPhase(r, "recover", a.recover); } } },
  lnxAfter(e, r, w, Fx, T, d, dt, k) { const a = A_("lnxAfter"), F = U.after;
    if (r.phase === "windup") { e.lnxAct = "crouch"; face(e, T.x - e.x, T.y - e.y, dt);
      for (let i = 0; i < d.n; i++) { const I = Fx.images[i]; if (!I.on) continue; I.alpha = k; if (tracking(r, F.track)) imageLane(e, I, T, i, d.n, aimAt(e, T)); const q = markOf(Fx, I.mark); if (q) { q.x = I.x; q.y = I.y; q.a = I.a; q.len = I.len; } }
      if (r.mt <= 0) { for (let i = 0; i < d.n; i++) { const I = Fx.images[i]; I.len = runLength(w, I.x, I.y, I.a, I.len); I.step = 1; I.t = 0; }
        if (d.aside) { const side = (Number.isFinite(e.lnxFaceA) ? e.lnxFaceA : 0) + d.aside * Math.PI / 2; r.dash.x = e.x + Math.cos(side) * F.aside; r.dash.y = e.y + Math.sin(side) * F.aside; r.dash.on = true; }
        toPhase(r, "active", a.active + 3); } return; }
    if (r.phase === "active") { e.lnxAct = r.dash.on ? "dash" : "crouch"; if (r.dash.on) { const ox = e.x, oy = e.y; if (toward(e, w, r.dash.x, r.dash.y, U.move.dashSpeed, dt) || hyp(e.x - ox, e.y - oy) < 1e-3) r.dash.on = false; streak(Fx, e.x, e.y); }
      let live = 0; for (let i = 0; i < d.n; i++) { const I = Fx.images[i]; if (!I.on) continue; live++; runImage(e, I, w, Fx, T, dt, d); }
      if (!live || r.mt <= 0) { for (const I of Fx.images) I.on = false; toPhase(r, "recover", a.recover); } } },
  lnxGaze(e, r, w, Fx, T, d, dt, k) { const a = A_("lnxGaze"), G = U.gaze; e.lnxAct = "gaze"; face(e, T.x - e.x, T.y - e.y, dt, 6); beamFrom(e, d);
    if (r.phase === "windup") { e.lnxEyes = k; if (tracking(r, G.track)) { const want = Math.atan2(T.y - d.ay, T.x - d.ax), sh = wrap(want - d.a); d.a += sh; d.a0 += sh; d.a1 += sh; } e.lnxBeamA = d.a0; e.lnxBeamB = d.a1; e.lnxBeamOn = 0;
      for (let i = 0; i < 2; i++) { const q = markOf(Fx, i ? d.n : d.mark); if (q) { q.x = d.ax; q.y = d.ay; q.a = i ? d.a1 : d.a0; } }
      if (r.mt <= 0) { d.mark = unmark(Fx, d.mark); d.n = unmark(Fx, d.n); toPhase(r, "active", a.active); } return; } // the beams themselves from here
    if (r.phase === "active") { e.lnxEyes = 1; e.lnxBeamOn = 1; const want = Math.atan2(T.y - d.ay, T.x - d.ax), st = G.sweep * dt;
      d.a0 += clamp(wrap(want - d.a0), -st, st); d.a1 += clamp(wrap(want - d.a1), -st, st); e.lnxBeamA = d.a0; e.lnxBeamB = d.a1;
      for (let i = 0; i < 2; i++) { const b = i ? d.a1 : d.a0; if (i ? d.h1 : d.h0) continue; if (T.hp > 0 && segDist(T.x, T.y, d.ax, d.ay, d.ax + Math.cos(b) * G.length, d.ay + Math.sin(b) * G.length) <= G.half + .25) { if (i) d.h1 = true; else d.h0 = true; hurt(e, w, "lnxGaze"); } }
      if (r.mt <= 0) { e.lnxBeam = 0; toPhase(r, "recover", a.recover); } return; }
    e.lnxEyes = ease(e.lnxEyes, 0, dt * 4); },
  lnxBreath(e, r, w, Fx, T, d, dt, k) { const a = A_("lnxBreath"), B = U.breath, q = markOf(Fx, d.mark); e.lnxAct = "breath";
    if (r.phase === "windup") { e.lnxMouth = k; if (tracking(r, B.track)) d.a = aimAt(e, T); face(e, Math.cos(d.a), Math.sin(d.a), dt, 8); beamFrom(e, d); e.lnxBeamA = e.lnxBeamB = d.a; e.lnxBeamOn = 0; if (q) { q.x = d.ax; q.y = d.ay; q.a = d.a; }
      if (r.mt <= 0) { d.mark = unmark(Fx, d.mark); e.lnxBeamOn = 1; burst(Fx, 4, d.ax, d.ay, B.length, B.scorch + a.active, d.a); w.shake?.(.1, .35);
        if (T.hp > 0 && segDist(T.x, T.y, d.ax, d.ay, d.ax + Math.cos(d.a) * B.length, d.ay + Math.sin(d.a) * B.length) <= B.half + .2) hurt(e, w, "lnxBreath"); toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { e.lnxMouth = 1; e.lnxBeamOn = 1; if (r.mt <= 0) { e.lnxBeam = 0; toPhase(r, "recover", a.recover); } return; }
    e.lnxMouth = ease(e.lnxMouth, 0, dt * 4); },
  lnxDrill(e, r, w, Fx, T, d, dt, k) { const a = A_("lnxDrill"), D = U.drill, q = markOf(Fx, d.mark);
    if (r.phase === "windup") { e.lnxAct = "drill"; e.lnxDrill = clamp(k * (r.total || 1) / D.form, 0, 1); // the drill form grows in over its first `form` s, then whirls in place: the tell
      if (tracking(r, D.track)) { d.a = aimAt(e, T); d.len = drillLen(e, w, T, d.a); if (q) { q.x = e.x; q.y = e.y; q.a = d.a; q.len = d.len; } } face(e, Math.cos(d.a), Math.sin(d.a), dt, 20);
      if (r.mt <= 0) { d.ax = e.x; d.ay = e.y; d.run = 0; toPhase(r, "active", a.active + 1); } return; }
    if (r.phase === "active") { e.lnxAct = "drill"; e.lnxDrill = 1; const ox = e.x, oy = e.y, st = Math.min(D.speed * dt, d.len - d.run); stepTo(e, w, e.x + Math.cos(d.a) * st, e.y + Math.sin(d.a) * st);
      const moved = hyp(e.x - ox, e.y - oy); d.run += Math.max(moved, st * .5); streak(Fx, e.x, e.y);
      if (!d.hit && T.hp > 0 && segDist(T.x, T.y, ox, oy, e.x, e.y) <= D.half) { d.hit = true; hurt(e, w, "lnxDrill"); w.push?.(e, 1, D.half + 1); }
      if (d.run >= d.len - 1e-3 || moved < 1e-3 || r.mt <= 0) { d.mark = unmark(Fx, d.mark); burst(Fx, 1, e.x, e.y, 1, .4); w.shake?.(.06, .2); toPhase(r, "recover", a.recover); } return; }
    e.lnxAct = "drill"; e.lnxDrill = clamp(r.mt / (r.total || 1), 0, 1); },
  lnxBurrow(e, r, w, Fx, T, d, dt, k) { runBurrow(e, r, w, Fx, T, d, dt, k); },
};
// The quills: `count` fanned round its rear and up, each its own flight time.
function loose(e, Fx, d) {
  const Q = U.quills, f = Number.isFinite(e.lnxFaceA) ? e.lnxFaceA : 0, n = Math.min(Q.count, Fx.quills.length);
  for (let i = 0; i < n; i++) { const u = Fx.quills[i], a = f + Math.PI + (n > 1 ? (i / (n - 1) - .5) * Q.fan : 0); u.on = true; u.done = false; u.t = 0; u.ft = Q.flight + Q.stagger * i;
    u.sx = e.x; u.sy = e.y; u.cx = e.x + Math.cos(a) * Q.out; u.cy = e.y + Math.sin(a) * Q.out; u.cz = Q.up * (.75 + .25 * ((i * 7) % 3) / 2); }
}
// Where quill `u` is (into out: x, y, z): a curve from its back out to its turn and in to the ring.
export function quillAt(u, tx, ty, t, out) { const a = 1 - t, b = 2 * a * t, c = t * t; out.x = a * a * u.sx + b * u.cx + c * tx; out.y = a * a * u.sy + b * u.cy + c * ty; out.z = a * a * 1 + b * u.cz; return out; }
// An image's lane: from the body (one image), or `spread` tiles to either side of it (two: they cross on her), aimed at her and running
// `overrun` tiles past her (at most `length`), so its rakes land where she stood.
function imageLane(e, I, T, i, n, base) { const F = U.after, side = n === 2 ? (i ? 1 : -1) * F.spread : 0, px = -Math.sin(base), py = Math.cos(base);
  I.x = clamp(e.x + px * side, U.move.inset, SZ.W - 1 - U.move.inset); I.y = clamp(e.y + py * side, U.move.inset, SZ.H - 1 - U.move.inset); I.a = Math.atan2(T.y - I.y, T.x - I.x); I.face = I.a; I.len = Math.min(F.length, hyp(T.x - I.x, T.y - I.y) + F.overrun); }
// An afterimage: charge down its lane, rake `swipes` times on marked arcs, fade.
function runImage(e, I, w, Fx, T, dt, d) {
  const strike = (id) => { if (d.hits >= U.after.hits) return; d.hits++; hurt(e, w, id); };
  const F = U.after; I.t += dt;
  if (I.step === 1) { I.alpha = 1; const ox = I.x, oy = I.y, st = Math.min(F.speed * dt, I.len - I.run); I.x += Math.cos(I.a) * st; I.y += Math.sin(I.a) * st; I.run += st;
    if (!I.hit && T.hp > 0 && segDist(T.x, T.y, ox, oy, I.x, I.y) <= F.half + .2) { I.hit = true; strike("lnxAfter"); }
    if (I.run >= I.len - 1e-3) { I.mark = unmark(Fx, I.mark); I.step = 2; I.t = 0; I.sw = 0; I.face = Math.atan2(T.y - I.y, T.x - I.x); I.mark = mark(Fx, "arc", I.x, I.y, arcOf(F.warn, F.reach, F.arc, I.face)); } return; }
  if (I.step === 2) { const q = markOf(Fx, I.mark); if (I.t < F.warn * .5) { I.face = Math.atan2(T.y - I.y, T.x - I.x); if (q) q.a = I.face; }
    if (I.t >= F.warn) { I.mark = unmark(Fx, I.mark); burst(Fx, 5, I.x, I.y, F.reach, .3, I.face); if (T.hp > 0 && inArc(T, I.x, I.y, I.face, F.reach, F.arc)) strike("lnxAfterRake"); I.sw++; I.t = 0;
      if (I.sw >= F.swipes) I.step = 3; else { const dx = T.x - I.x, dy = T.y - I.y, m = hyp(dx, dy); if (m > 1.2) { I.x += dx / m * .8; I.y += dy / m * .8; } I.face = Math.atan2(T.y - I.y, T.x - I.x); I.mark = mark(Fx, "arc", I.x, I.y, arcOf(F.warn, F.reach, F.arc, I.face)); } } return; }
  I.alpha = clamp(1 - I.t / F.fade, 0, 1); if (I.t >= F.fade) { I.on = false; I.mark = unmark(Fx, I.mark); }
}
// Underdrive: dig, under, warn, erupt, rake, then dive and again, or (the last time) up into the sky and down as Starfall.
function runBurrow(e, r, w, Fx, T, d, dt, k) {
  const B = U.burrow, A = A_("lnxBurrow"), q = markOf(Fx, d.mark);
  if (r.phase === "windup") { e.lnxAct = "dig"; e.lnxHide = k * .7; face(e, T.x - e.x, T.y - e.y, dt); if (r.mt <= 0) { burst(Fx, 1, e.x, e.y, 1.1, .5); toPhase(r, "active", A.active + 4); next(d, "under"); } return; }
  if (r.phase === "recover") { e.lnxAct = "prowl"; e.lnxHide = ease(e.lnxHide, 0, dt * 8); e.lnxAir = ease(e.lnxAir, 0, dt * 8); return; }
  d.st += dt; const hidden = d.step === "under" || d.step === "warn" || d.step === "sky"; // out of sight (under the ground, or up out of view)
  e.untargetable = hidden || d.step === "fall"; e.lnxHide = ease(e.lnxHide, hidden ? 1 : 0, dt * 10); // coming down it is seen, and still out of reach until it lands
  if (r.mt <= 0 && d.step !== "fall") { d.mark = unmark(Fx, d.mark); e.lnxAir = 0; toPhase(r, "recover", A.recover); return; } // a guard: it comes up where it is
  switch (d.step) {
    case "under": e.lnxAct = "under"; toward(e, w, T.x, T.y, U.move.dashSpeed * .8, dt); if (frac(`${e.id}:${Math.floor(d.st * 10)}`) < .5) streak(Fx, e.x, e.y);
      if (d.st >= B.under) { d.cx = T.x; d.cy = T.y; d.mark = mark(Fx, "ring", d.cx, d.cy, { r: B.radius, warn: B.warn }); next(d, "warn"); } return;
    case "warn": e.lnxAct = "under"; if (d.st < B.warn * B.track) { d.cx = T.x; d.cy = T.y; if (q) { q.x = d.cx; q.y = d.cy; } } toward(e, w, d.cx, d.cy, U.move.dashSpeed, dt);
      if (d.st >= B.warn) { d.mark = unmark(Fx, d.mark); stepTo(e, w, d.cx, d.cy); d.erupts++; e.lnxHide = 0; e.untargetable = false; burst(Fx, 1, e.x, e.y, B.radius * 1.2, .55); burst(Fx, 2, e.x, e.y, B.radius, .5); w.shake?.(.09, .3);
        if (T.hp > 0 && hyp(T.x - e.x, T.y - e.y) <= B.radius + .2) hurt(e, w, "lnxBurrow");
        d.a = aimAt(e, T); d.mark = mark(Fx, "arc", e.x, e.y, arcOf(B.rake, U.rake.reach, U.rake.half, d.a)); next(d, "rake"); } return;
    case "rake": e.lnxAct = "erupt"; if (d.st < B.rake * .5) { d.a = aimAt(e, T); if (q) q.a = d.a; } face(e, Math.cos(d.a), Math.sin(d.a), dt, 20);
      if (d.st >= B.rake) { d.mark = unmark(Fx, d.mark); burst(Fx, 5, e.x, e.y, U.rake.reach, .3, d.a); if (T.hp > 0 && inArc(T, e.x, e.y, d.a, U.rake.reach, U.rake.half)) hurt(e, w, "lnxBurrowRake");
        if (d.erupts < B.times) next(d, "dive"); else { const low = e.maxHp > 0 && e.hp / e.maxHp < B.lowAt; d.sky = frac(`${e.id}:lnx:sky:${r.seq}`) < (low ? B.skyLow : B.sky); if (d.sky) { next(d, "rise"); w.say?.(U.text.sky); } else { toPhase(r, "recover", A.recover); } } } return;
    case "dive": e.lnxAct = "dig"; e.lnxHide = clamp(d.st / B.dive, 0, 1); e.untargetable = e.lnxHide > .5; if (d.st >= B.dive) { burst(Fx, 1, e.x, e.y, 1, .4); next(d, "under"); } return;
    case "rise": e.lnxAct = "rise"; e.lnxAir = (d.st / B.rise) * (d.st / B.rise) * 8; streak(Fx, e.x, e.y); e.untargetable = d.st > B.rise * .4; if (d.st >= B.rise) next(d, "sky"); return;
    case "sky": e.lnxAct = "sky"; e.lnxAir = 8; if (d.st >= B.air) { e.lnxHide = 0; d.cx = T.x; d.cy = T.y; d.mark = mark(Fx, "ring", d.cx, d.cy, { r: B.land, warn: B.fall, sev: "heavy" }); meteors(e, Fx, r, d); w.say?.(U.text.fall); next(d, "fall"); } return;
    case "fall": { e.lnxAct = "land"; e.lnxK = clamp(d.st / B.fall, 0, 1); e.lnxAir = 8 * (1 - e.lnxK * e.lnxK); if (d.st < B.fall * B.landTrack) { const ox = d.cx, oy = d.cy; d.cx = T.x; d.cy = T.y; if (q) { q.x = d.cx; q.y = d.cy; } for (const m of Fx.meteors) if (m.on && !m.fell) { m.x += d.cx - ox; m.y += d.cy - oy; const t2 = markOf(Fx, m.tell); if (t2) { t2.x = m.x; t2.y = m.y; } } }
      stepTo(e, w, d.cx, d.cy);
      if (d.st >= B.fall) { d.mark = unmark(Fx, d.mark); e.lnxAir = 0; burst(Fx, 3, e.x, e.y, B.land, .7); burst(Fx, 1, e.x, e.y, B.land * 1.3, .6); w.shake?.(.16, .45);
        if (T.hp > 0 && hyp(T.x - e.x, T.y - e.y) <= B.land + .2) hurt(e, w, "lnxStarfall"); e.untargetable = false; toPhase(r, "recover", A.recover + .4); } return; }
  }
}
function next(d, step) { d.step = step; d.st = 0; }
// Starfall's shower: `meteors` spots round the landing, hashed, each marked ahead of its fall (the landing's own warning plus its stagger).
function meteors(e, Fx, r, d) {
  const B = U.burrow, n = Math.min(B.meteors, Fx.meteors.length); Fx.metHits = 0;
  for (let i = 0; i < n; i++) { const m = Fx.meteors[i], a = i / n * TAU + frac(`${e.id}:lnx:met:${r.seq}:${i}`) * .8, rr = B.near + (B.spread - B.near) * frac(`${e.id}:lnx:metr:${r.seq}:${i}`);
    m.on = true; m.fell = false; m.ox = Math.cos(a) * rr; m.oy = Math.sin(a) * rr; m.x = d.cx + m.ox; m.y = d.cy + m.oy; m.t = 0; m.total = m.warn = B.fall + B.meteorWarn * .4 + B.meteorStagger * i;
    m.tell = mark(Fx, "meteor", m.x, m.y, { r: B.meteorRadius, warn: m.total }); } // each meteor's spot, until it falls
}

// ---------------------------------------------------------------- the pools each frame: marks age, bursts fade, the streak fades, meteors fall
function tickPools(e, r, Fx, w, T, dt) {
  for (const q of Fx.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  tickTells(Fx.marks, "lumenLynx", dt); // a stray tell never lingers
  for (const q of Fx.streak) { if (!q.on) continue; q.t += dt; if (q.t >= .4) q.on = false; }
  const B = U.burrow; for (const m of Fx.meteors) { if (!m.on) continue; m.t += dt; if (!m.fell && m.t >= m.total) { m.fell = true; m.tell = unmark(Fx, m.tell); burst(Fx, 3, m.x, m.y, B.meteorRadius, .5);
      if (!e.dead && T?.hp > 0 && Fx.metHits < B.meteorHits && hyp(T.x - m.x, T.y - m.y) <= B.meteorRadius) { Fx.metHits++; hurt(e, w, "lnxMeteor"); } }
    if (m.fell && m.t >= m.total + .35) m.on = false; }
}
// Its death sweep (also for monster-pack.ts's death frame, when a fallen foe's effects are swept): every pool emptied, no move, beams off,
// on the ground and seen. Idempotent; allocates nothing.
export function lynxDeathSweep(e) { if (!e) return e; const r = e.lnxRun; if (r) { r.move = null; r.phase = null; if (r.dash) r.dash.on = false; } clearLynxPools(e);
  e.lnxBeam = 0; e.lnxBeamOn = 0; e.lnxHide = 0; e.lnxAir = 0; e.lnxDrill = 0; e.lnxGlow = 0; e.lnxMouth = 0; e.lnxEyes = 0; e.lnxMove = null; e.untargetable = false; return e; }
export const lynxHidden = (e) => !!e && isLynx(e) && (Number(e.lnxHide) || 0) > .5;
