// The Joka's runtime (kaiju.ts holds every number). It runs its own frame (kaijuFrame, called by monster-pack.ts updatePackMonster
// before the shared brain, which it never uses): its lumbering walk, its turn, its nine moves and its pools. Every blow is marked first:
// a lane (the charges, the slash), a cone (the beam's sweep, the grab), a ring (the slam, each zap), an arc (the tail).
//
// Bounded for the phone: its pools are made once on the creature (e.kjFx, KAIJU.caps: 6 marks, 10 scorches, 8 furrows, 5 bolts, 5 zaps,
// 1 crescent, 8 bursts); a full pool reuses its oldest entry; a move's working record (e.kjRun.d) is made once and reused; nothing is
// allocated per frame. Every choice is hashed from its id and its move count: no Math.random. A reload resumes no move or hold
// (resetKaijuRuntime): its marks, bolts, zaps, crescent, scorches and furrows go.
//
// The pose contract the art reads (kaiju-render.ts, close-view-beast-kaiju.ts; never timing): e.kjYaw (its facing, a world angle),
// e.kjWalk (0..1 how much it walks), e.kjGait (strides walked: the gait's phase), e.kjAir (tiles above the ground: the slam's hop),
// e.kjCrouch (0..1), e.kjHead (0 raised .. 1 down: the horn lowered), e.kjJaw (0..1 open), e.kjGlow (0..1 its belly scutes and throat:
// the beam's charge), e.kjArc (0..1 the conduit between its spears), e.kjTail (-1..1 the tail's sweep, side to side), e.kjLean (-1 left
// .. 1 right: the shoulder leading a charge), e.kjReach (0..1 its grabbing arm out), e.kjLift (0..1 the held Wayfarer raised),
// e.kjHolding, e.kjBeamA (the beam's world angle), e.kjBeamOn (0..1), e.kjMove (the move's id or null), e.kjPhase.
import { ensureTells, layTell, tickTells, clearTells, beastWindup } from "./beast-tells.js?v=r1563-88c45a92c294";
import { hashSeed } from "./random.js?v=r1563-88c45a92c294";
import { KAIJU, KAIJU_ATTACKS, KAIJU_WEIGHTS, KAIJU_MOVES, isKaiju } from "./kaiju.js?v=r1563-88c45a92c294";

const TAU = Math.PI * 2, U = KAIJU, A_ = (id) => KAIJU_ATTACKS[id];
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
const ease = (v, to, k) => (Number(v) || 0) + (to - (Number(v) || 0)) * Math.min(1, k);
const wrap = (a) => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
let K = null; // monster-pack.ts hands over its helpers once (damageOf, windupScale)
export function installKaijuKit(kit) { K = kit; }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const KJ_FX_VERSION = 1;
function poolOf(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshPatch = () => ({ on: false, x: 0, y: 0, a: 0, len: 0, r: 0, t: 0, life: 0 });
const freshBolt = () => ({ on: false, x: 0, y: 0, a: 0, gone: 0, t: 0 });
const freshZap = () => ({ on: false, x: 0, y: 0, t: 0, warn: 0, struck: false, live: 0, mk: -1 }); // mk: its tell
const freshCres = () => ({ on: false, x: 0, y: 0, a: 0, gone: 0, hit: false });
const freshBurst = () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, total: 0 });
export function kaijuPools(e) {
  if (e.kjFx && e.kjFx.v === KJ_FX_VERSION && Array.isArray(e.kjFx.bursts)) { ensureTells(e.kjFx, "kaiju"); return e.kjFx; } // a saved pool of older marks is made again (beast-tells.ts)
  const C = U.caps; e.kjFx = { v: KJ_FX_VERSION, clock: 0, burnWait: 0, foot: 0, steps: 0, quakes: 0, quakeWait: 0, marks: ensureTells({ marks: null }, "kaiju"), scorch: poolOf(C.scorch, freshPatch), furrow: poolOf(C.furrow, freshPatch),
    bolts: poolOf(C.bolts, freshBolt), zaps: poolOf(C.zaps, freshZap), cres: poolOf(C.crescent, freshCres), bursts: poolOf(C.bursts, freshBurst) };
  return e.kjFx;
}
// A free entry, else the one that has lived longest (`t`): a full pool reuses its oldest.
function take(list) { let best = 0, bt = -1; for (let i = 0; i < list.length; i++) { const q = list[i]; if (!q.on) return q; if (q.t > bt) { bt = q.t; best = i; } } return list[best]; }
export function kaijuLive(e, kind) { const L = e?.kjFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on) n++; return n; }
function burst(Fx, kind, x, y, r, total) { const q = take(Fx.bursts); q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; }
// Its warnings are beast tells (beast-tells.ts: BEAST_TELL_KINDS.kaiju gives each kind's shape and severity; the geometry is the hit's).
// A full pool reuses its oldest (the kind's `steal`); the tell itself is returned (its moves keep it to follow their aim).
function mark(Fx, kind, x, y, o) { const i = layTell(Fx.marks, "kaiju", kind, x, y, o); return i >= 0 ? Fx.marks[i] : null; }
function patch(list, x, y, a, len, r, life) { const q = take(list); q.on = true; q.x = x; q.y = y; q.a = a; q.len = len; q.r = r; q.t = 0; q.life = life; return q; }
const ZAP_TELLS = Object.freeze(["zap"]); // a zap's tell lands on its own clock
function clearMarks(e) { const Fx = e.kjFx; if (Fx) clearTells(Fx.marks, ZAP_TELLS); }
export function clearKaijuPools(e) { const Fx = e.kjFx; if (Fx) for (const k of ["marks", "scorch", "furrow", "bolts", "zaps", "cres", "bursts"]) for (const q of Fx[k]) q.on = false; }

// ---------------------------------------------------------------- the pose contract's rest; the run record; a reload
export const kaijuPoseDefaults = () => ({ kjYaw: NaN, kjWalk: 0, kjGait: 0, kjAir: 0, kjCrouch: 0, kjHead: 0, kjJaw: 0, kjGlow: 0, kjArc: 0, kjTail: 0, kjLean: 0, kjReach: 0, kjLift: 0,
  kjHolding: false, kjMash: 0, kjQuake: 0, kjBeamA: 0, kjBeamOn: 0, kjMove: null, kjPhase: null });
const RUN_V = 1;
const freshRun = () => ({ v: RUN_V, move: null, phase: null, mt: 0, total: 0, seq: 0, cd: {}, gap: U.first, last: null, fight: 0, side: 1, px: NaN, py: NaN,
  hold: { on: false, left: 0 }, d: { hit: false, n: 0, a: 0, a0: 0, dir: 1, x: 0, y: 0, cx: 0, cy: 0, sx: 0, sy: 0, moved: 0, t: 0, tick: 0, lay: 0, laid: 0, ring: 0, ringHit: false, landed: false, mk: null, mk2: null, mk3: null, foe: null, foeAt: 0, thrown: false } });
export function kaijuRunOf(e) { if (!e.kjRun || e.kjRun.v !== RUN_V || !e.kjRun.d || !e.kjRun.hold || !e.kjRun.cd) e.kjRun = freshRun(); return e.kjRun; }
// A reload (monster-pack.ts resetPackRuntime): no move or hold resumes; every pool empties; it stands at rest, facing as it faced.
export function resetKaijuRuntime(e) {
  const r = kaijuRunOf(e); r.move = null; r.phase = null; r.hold.on = false; r.hold.left = 0; r.gap = Math.max(r.gap, U.first); r.px = NaN; r.py = NaN; r.d.mk = null; r.d.mk2 = null; r.d.mk3 = null; r.d.foe = null; clearKaijuPools(e);
  const yaw = Number(e.kjYaw); Object.assign(e, kaijuPoseDefaults(), { kjYaw: Number.isFinite(yaw) ? yaw : 0, kjGait: Number(e.kjGait) || 0, untargetable: false });
  return e;
}

// ---------------------------------------------------------------- damage and pacing
export function kaijuDmg(e, id, share = 1) { return Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (A_(id)?.damage ?? 1)) * share)); }
const windup = (e, s, id) => beastWindup(A_(id).windup * Math.max(1, Number(K?.windupScale?.(s, e)) || 1)); // never under the world-beast floor (beast-tells.ts)
const OPT = { source: "" }, BURN_OPT = { source: "", jumpable: true }, GRAB_OPT = { source: "kjGrab", grab: true }, THROW_OPT = { source: "kjGrab", grab: true, piercing: true }, FOE_OPT = { source: "kjThrowFoe", piercing: true }, BEAM_OPT = { source: "kjBeam", beam: true };
// (the throw's landing and the creature's blow come while she cannot act: piercing, as every hold's blows are; the beam's ticks take the short beam window)
function hurt(e, w, id, share = 1, opts = null) { const p = w.player; if (!(p.hp > 0)) return false; if (!opts) { OPT.source = id; opts = OPT; } return !!w.hurt(e, kaijuDmg(e, id, share), opts); }

// ---------------------------------------------------------------- geometry
// Distance from (px, py) to the segment from (ax, ay) along angle `a` for `len` tiles.
function laneDist(px, py, ax, ay, a, len) { const ux = Math.cos(a), uy = Math.sin(a), t = clamp((px - ax) * ux + (py - ay) * uy, 0, len); return hyp(px - ax - ux * t, py - ay - uy * t); }
const lo = () => U.walk.inset, hi = (w) => (Number(w.width) || 32) - 1 - U.walk.inset, hiY = (w) => (Number(w.height) || Number(w.width) || 32) - 1 - U.walk.inset;
function turnTo(e, want, rate, dt) { const yaw = Number.isFinite(e.kjYaw) ? e.kjYaw : want, d = wrap(want - yaw), st = rate * dt; e.kjYaw = wrap(yaw + clamp(d, -st, st)); return Math.abs(d); }
function step(e, w, sx, sy) { let moved = w.move ? w.move(e, sx, sy) : (e.x += sx, e.y += sy, true); if (!moved && w.move) moved = w.move(e, sx, 0) || w.move(e, 0, sy); e.x = clamp(e.x, lo(), hi(w)); e.y = clamp(e.y, lo(), hiY(w)); return moved; }

// ---------------------------------------------------------------- every frame
// True when its frame is spent (always, but for a retreat with somewhere to go: then monster-pack.js?v=r1563-88c45a92c294's fleeStep carries it home).
export function kaijuFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const Fx = kaijuPools(e), r = kaijuRunOf(e), p = w.player; Fx.clock += dt;
  if (!("kjWalk" in e)) Object.assign(e, kaijuPoseDefaults());
  if (!Number.isFinite(e.kjYaw)) e.kjYaw = Math.atan2(p.y - e.y, p.x - e.x) || 0;
  if (!(Number(e.bodyRadius) >= U.radius)) e.bodyRadius = U.radius;
  tickPools(e, Fx, w, p, dt);
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // a titan does not flinch from her blows
  if (e.dead || e.fleeTo || e.retreating) {
    if (r.move) endMove(e, r, w); letGo(e, r, w); clearMarks(e); rest(e, dt);
    if (e.dead) { clearKaijuPools(e); e.kjWalk = 0; e.kjQuake = 0; e.kjAir = ease(e.kjAir, 0, dt * 6); return true; } // its fall sweeps every pool: nothing of it lingers
    // walking home: the gait from how far it went (fleeStep moves it), facing the way it goes
    if (Number.isFinite(r.px)) { const mx = e.x - r.px, my = e.y - r.py, m = hyp(mx, my); if (m > 1e-4 && m < 2) { turnTo(e, Math.atan2(my, mx), U.walk.turn * 3, dt); e.kjGait = ((Number(e.kjGait) || 0) + m / U.walk.stride) % 4096; } }
    r.px = e.x; r.py = e.y; e.kjWalk = ease(e.kjWalk, 1, dt * 3); e.kjMove = null; return !e.fleeTo;
  }
  r.px = e.x; r.py = e.y;
  if (!e.aggro && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= U.walk.sight) e.aggro = true;
  const roused = !!e.aggro;
  if (roused) { r.fight += dt; for (const id in r.cd) if (r.cd[id] > 0) r.cd[id] = Math.max(0, r.cd[id] - dt); }
  if (r.move) runMove(e, r, s, w, p, dt);
  else {
    rest(e, dt);
    const d = hyp(p.x - e.x, p.y - e.y), want = Math.atan2(p.y - e.y, p.x - e.x);
    if (roused && p.hp > 0) {
      const yaw0 = e.kjYaw, off = turnTo(e, want, U.walk.turn, dt); let foot = Math.abs(wrap(e.kjYaw - yaw0)) * U.tremor.turnTiles;
      if (d > U.walk.standoff && off < 1.1) { const go = U.walk.speed * dt, sx = Math.cos(e.kjYaw) * go, sy = Math.sin(e.kjYaw) * go, x0 = e.x, y0 = e.y;
        if (step(e, w, sx, sy)) { const m = hyp(e.x - x0, e.y - y0); foot += m; e.kjGait = ((Number(e.kjGait) || 0) + m / U.walk.stride) % 4096; } e.kjWalk = ease(e.kjWalk, 1, dt * 3); }
      else e.kjWalk = ease(e.kjWalk, 0, dt * 3);
      tremor(e, Fx, w, p, foot);
      r.gap = Math.max(0, r.gap - dt); if (r.gap <= 0) pickMove(e, r, s, w, p);
    } else e.kjWalk = ease(e.kjWalk, 0, dt * 3);
  }
  e.facingX = Math.cos(e.kjYaw) < 0 ? -1 : 1;
  e.kjHolding = r.hold.on; e.kjMove = r.move; e.kjPhase = r.phase; return true;
}
// The walking tremor: footfall (tiles walked, a turn's share) adds up; each `step` of it, a tremor through the section (at most one every
// `gap` s): `share` of her maximum health through w.kaijuQuake (game.ts: certain, never below 1 health), a ring at the foot, dust round her.
function tremor(e, Fx, w, p, foot) {
  const Q = U.tremor; Fx.foot = (Number(Fx.foot) || 0) + foot; if (Fx.foot < Q.step) return false; Fx.foot -= Q.step; if (Fx.foot > Q.step) Fx.foot = 0;
  Fx.steps = (Number(Fx.steps) || 0) + 1; const side = Fx.steps % 2 ? 1 : -1, yaw = e.kjYaw, fx = e.x - Math.sin(yaw) * side * .55, fy = e.y + Math.cos(yaw) * side * .55;
  burst(Fx, 5, fx, fy, Q.ring, .6);
  if (Fx.quakeWait > 0 || !(p.hp > 0) || hyp(p.x - e.x, p.y - e.y) > Q.reach) return false;
  Fx.quakeWait = Q.gap; Fx.quakes = (Number(Fx.quakes) || 0) + 1; e.kjQuake = 1; w.shake?.(Q.shake, .25);
  return (w.kaijuQuake ? w.kaijuQuake(e, Q.share, fx, fy) : 0) > 0;
}
// The pose eases back to rest between moves.
function rest(e, dt) {
  e.kjCrouch = ease(e.kjCrouch, 0, dt * 4); e.kjHead = ease(e.kjHead, 0, dt * 3); e.kjJaw = ease(e.kjJaw, 0, dt * 4); e.kjGlow = ease(e.kjGlow, 0, dt * 2); e.kjArc = ease(e.kjArc, 0, dt * 3);
  e.kjTail = ease(e.kjTail, 0, dt * 2.5); e.kjLean = ease(e.kjLean, 0, dt * 3); e.kjReach = ease(e.kjReach, 0, dt * 4); e.kjLift = ease(e.kjLift, 0, dt * 5); e.kjBeamOn = ease(e.kjBeamOn, 0, dt * 8);
  e.kjAir = ease(e.kjAir, 0, dt * 8);
}


// ---------------------------------------------------------------- choosing a move
const READY = new Array(KAIJU_MOVES.length);
function pickMove(e, r, s, w, T) {
  let n = 0, sum = 0; const d = hyp(T.x - e.x, T.y - e.y);
  for (const id of KAIJU_MOVES) { if ((r.cd[id] || 0) > 0) continue; const a = A_(id); if (d < a.range[0] || d > a.range[1]) continue; if (e.packAttacks && !e.packAttacks.includes(id)) continue; READY[n++] = id; }
  if (!n) { r.gap = .3; return false; }
  for (let i = 0; i < n; i++) if (READY[i] !== r.last || n === 1) sum += KAIJU_WEIGHTS[READY[i]] || 1;
  let k = frac(`${e.id}:kj:pick:${r.seq}`) * sum, id = READY[0];
  for (let i = 0; i < n; i++) { if (READY[i] === r.last && n > 1) continue; k -= KAIJU_WEIGHTS[READY[i]] || 1; if (k < 0) { id = READY[i]; break; } }
  startMove(e, r, s, w, T, id); return true;
}
function startMove(e, r, s, w, T, id) {
  r.move = id; r.phase = "windup"; r.mt = r.total = windup(e, s, id); r.seq++; r.last = id;
  const d = r.d; d.hit = false; d.n = 0; d.moved = 0; d.t = 0; d.tick = 0; d.lay = 0; d.laid = 0; d.ring = 0; d.ringHit = false; d.landed = false; d.mk = null; d.mk2 = null; d.mk3 = null; d.foe = null; d.foeAt = 0; d.thrown = false;
  d.a = Math.atan2(T.y - e.y, T.x - e.x); d.x = e.x; d.y = e.y; d.cx = T.x; d.cy = T.y;
  w.moveSeen?.(e, id);
  START[id](e, r, w, T, d);
}
function toPhase(r, phase, t) { r.phase = phase; r.mt = t; r.total = t; }
function endMove(e, r, w) {
  const id = r.move; clearMarks(e); if (r.hold.on) letGo(e, r, w); r.move = null; r.phase = null; r.d.mk = null; r.d.mk2 = null; r.d.mk3 = null; e.kjBeamOn = 0;
  if (!id) return; r.cd[id] = A_(id).cooldown; r.gap = U.gap;
}
function runMove(e, r, s, w, T, dt) { r.mt -= dt; RUN[r.move](e, r, w, T, r.d, dt); if (r.move && r.phase === "recover" && r.mt <= 0) endMove(e, r, w); }
function letGo(e, r, w) { if (!r.hold.on) return; r.hold.on = false; r.hold.left = 0; e.kjMash = 0; e.kjHolding = false; w?.release?.(e); }
// The wind-up's share gone (0 .. 1), and whether it still follows her.
const wound = (r) => clamp(1 - r.mt / (r.total || 1), 0, 1);
const tracking = (r, share) => r.mt > r.total * (1 - share);
function aimAt(e, d, T, reach = Infinity) { d.a = Math.atan2(T.y - e.y, T.x - e.x); const dx = T.x - e.x, dy = T.y - e.y, m = hyp(dx, dy); const k = m > reach ? reach / m : 1; d.cx = e.x + dx * k; d.cy = e.y + dy * k; }

// ---------------------------------------------------------------- the moves
const START = {
  kjBeam(e, r, w, T, d) { const B = U.beam, Fx = kaijuPools(e), R0 = U.radius * .8; d.dir = frac(`${e.id}:kj:beam:${r.seq}`) < .5 ? -1 : 1; d.a0 = d.a - d.dir * B.lead;
    // all the beam sweeps (from its jaws, `R0` out, `length` long, `half` wide): the sector it crosses and its first and last lines
    d.mk = mark(Fx, "sector", e.x, e.y, { a: d.a0 + d.dir * B.sweep / 2, span: B.sweep / 2, r: R0 + B.length + B.half, r0: R0 - B.half, warn: r.total });
    d.mk2 = mark(Fx, "edge", e.x, e.y, { a: d.a0, from: R0, len: R0 + B.length, half: B.half, warn: r.total }); d.mk3 = mark(Fx, "edge", e.x, e.y, { a: d.a0 + d.dir * B.sweep, from: R0, len: R0 + B.length, half: B.half, warn: r.total }); w.say?.(U.text.beam); },
  kjShoulder(e, r, w, T, d) { const S = U.shoulder; r.side = -r.side || 1; e.kjLean = 0; d.mk = mark(kaijuPools(e), "lane", e.x, e.y, { a: d.a, len: S.dist, half: S.hit, warn: r.total }); }, // its body's sweep: `hit` round it all down the charge
  kjConduit(e, r, w, T, d) { },
  kjZap(e, r, w, T, d) { },
  kjGrab(e, r, w, T, d) { const G = U.grab, Fx = kaijuPools(e); d.mk = mark(Fx, "cone", e.x, e.y, { a: d.a, r: G.reach, span: G.arc / 2, warn: r.total }); d.mk2 = mark(Fx, "reach", e.x, e.y, { r: U.radius, warn: r.total }); }, // its cone, and anywhere hard against its body
  kjSlam(e, r, w, T, d) { const S = U.slam, Fx = kaijuPools(e); aimAt(e, d, T, S.reach); d.mk = mark(Fx, "ring", d.cx, d.cy, { r: S.r, warn: r.total }); // where it lands, and the shock ring out to `ring`
    d.mk2 = mark(Fx, "shock", d.cx, d.cy, { r: S.ring + S.band, r0: S.r, warn: r.total + S.air }); },
  kjTail(e, r, w, T, d) { const Tl = U.tail; d.dir = frac(`${e.id}:kj:tail:${r.seq}`) < .5 ? -1 : 1; d.mk = mark(kaijuPools(e), "arc", e.x, e.y, { a: d.a, span: Tl.arc / 2, r: Tl.reach, r0: Tl.inner, warn: r.total }); },
  kjHorn(e, r, w, T, d) { const H = U.horn; d.mk = mark(kaijuPools(e), "lane", e.x, e.y, { a: d.a, len: H.dist, half: H.hit, warn: r.total }); w.say?.(U.text.horn); }, // its body's sweep down the charge
  kjSlash(e, r, w, T, d) { const S = U.slash; d.mk = mark(kaijuPools(e), "slash", e.x, e.y, { a: d.a, from: U.radius - S.depth, len: U.radius + S.range + S.depth, half: S.half, warn: r.total }); }, // the crescent's flight, its depth either way
};
// a lane or cone mark following its aim
function follow(e, d) { const q = d.mk, q2 = d.mk2; if (q && q.on) { q.x = e.x; q.y = e.y; q.a = d.a; } if (q2 && q2.on) { q2.x = e.x; q2.y = e.y; } }
// a move's tells landed: let them go
function dropMarks(d) { if (d.mk) d.mk.on = false; if (d.mk2) d.mk2.on = false; if (d.mk3) d.mk3.on = false; d.mk = d.mk2 = d.mk3 = null; }
// A charge's run along d.a: `speed` tiles a second for `dist`; strikes once within `hit` of its body. Returns true when it is done.
function charge(e, r, w, T, d, dt, id, speed, dist, hit) {
  const go = Math.min(speed * dt, dist - d.moved); if (go <= 0) return true;
  const sx = Math.cos(d.a) * go, sy = Math.sin(d.a) * go, x0 = e.x, y0 = e.y, ok = step(e, w, sx, sy), m = hyp(e.x - x0, e.y - y0); d.moved += ok ? Math.max(m, go * .25) : dist;
  e.kjGait = ((Number(e.kjGait) || 0) + m / U.walk.stride) % 4096; e.kjWalk = 1;
  if (!d.hit && T.hp > 0 && hyp(T.x - e.x, T.y - e.y) <= hit) { d.hit = true; if (hurt(e, w, id)) { w.throwPlayer?.(e, { x: Math.cos(d.a), y: Math.sin(d.a) }, 1.2); w.shake?.(.12, .3); } }
  return !ok || d.moved >= dist - 1e-6;
}
const RUN = {
  kjBeam(e, r, w, T, d, dt) { const B = U.beam, a = A_("kjBeam"), Fx = kaijuPools(e);
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, B.track)) { d.a = Math.atan2(T.y - e.y, T.x - e.x); d.a0 = d.a - d.dir * B.lead; } const q = d.mk; if (q?.on) { q.x = e.x; q.y = e.y; q.a = d.a0 + d.dir * B.sweep / 2; } if (d.mk2?.on) { d.mk2.x = e.x; d.mk2.y = e.y; d.mk2.a = d.a0; } if (d.mk3?.on) { d.mk3.x = e.x; d.mk3.y = e.y; d.mk3.a = d.a0 + d.dir * B.sweep; }
      turnTo(e, d.a0, 2.4, dt); e.kjGlow = k; e.kjJaw = k * .6; e.kjHead = -.25 * k; e.kjWalk = ease(e.kjWalk, 0, dt * 4);
      if (r.mt <= 0) { dropMarks(d); d.t = 0; d.tick = 0; d.lay = 0; toPhase(r, "active", B.time); w.shake?.(.05, .3); } return; }
    if (r.phase === "active") { d.t += dt; const k = clamp(d.t / B.time, 0, 1), ang = d.a0 + d.dir * B.sweep * k; e.kjBeamA = ang; e.kjBeamOn = 1; e.kjYaw = wrap(ang); e.kjGlow = 1; e.kjJaw = 1; e.kjHead = -.1;
      const ox = e.x + Math.cos(ang) * U.radius * .8, oy = e.y + Math.sin(ang) * U.radius * .8;
      d.tick -= dt; if (d.tick <= 0) { d.tick = B.tick; if (T.hp > 0 && laneDist(T.x, T.y, ox, oy, ang, B.length) <= B.half + .2) hurt(e, w, "kjBeam", B.share, BEAM_OPT); }
      d.lay -= dt; if (d.lay <= 0) { d.lay = B.every; for (let j = 0; j < 2; j++) { const at = B.length * (.35 + .4 * j); patch(Fx.scorch, ox + Math.cos(ang) * at, oy + Math.sin(ang) * at, ang, B.len, B.r, B.life); } }
      if (r.mt <= 0) { e.kjBeamOn = 0; toPhase(r, "recover", a.recover); } return; }
  },
  kjShoulder(e, r, w, T, d, dt) { const S = U.shoulder, a = A_("kjShoulder");
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, S.track)) d.a = Math.atan2(T.y - e.y, T.x - e.x); follow(e, d); turnTo(e, d.a, 6, dt); e.kjLean = r.side * k; e.kjCrouch = .5 * k;
      if (r.mt <= 0) { dropMarks(d); d.moved = 0; toPhase(r, "active", S.dist / S.speed + .15); } return; }
    if (r.phase === "active") { e.kjLean = r.side; e.kjCrouch = .3; if (charge(e, r, w, T, d, dt, "kjShoulder", S.speed, S.dist, S.hit) || r.mt <= 0) { burst(kaijuPools(e), 1, e.x + Math.cos(d.a), e.y + Math.sin(d.a), 1.2, .45); toPhase(r, "recover", a.recover); } return; }
  },
  kjConduit(e, r, w, T, d, dt) { const C = U.conduit, a = A_("kjConduit"), Fx = kaijuPools(e);
    if (r.phase === "windup") { e.kjArc = wound(r); turnTo(e, Math.atan2(T.y - e.y, T.x - e.x), 2, dt); e.kjWalk = ease(e.kjWalk, 0, dt * 4); if (r.mt <= 0) { d.t = 0; d.n = 0; toPhase(r, "active", C.bolts * C.every + .3); } return; }
    if (r.phase === "active") { e.kjArc = 1; turnTo(e, Math.atan2(T.y - e.y, T.x - e.x), 2, dt); d.t -= dt;
      if (d.n < C.bolts && d.t <= 0 && T.hp > 0) { d.t = C.every; const side = d.n % 2 ? 1 : -1, yaw = e.kjYaw, nx = -Math.sin(yaw), ny = Math.cos(yaw), q = take(Fx.bolts);
        q.on = true; q.x = e.x + nx * side * .8 - Math.cos(yaw) * .2; q.y = e.y + ny * side * .8 - Math.sin(yaw) * .2; q.a = Math.atan2(T.y - q.y, T.x - q.x) + side * C.spread; q.gone = 0; q.t = 0;
        mark(Fx, "aim", T.x, T.y, { r: C.r * 1.6, warn: C.aim }); d.n++; } // where it aims (a zone: the bolts home)
      if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
  },
  kjZap(e, r, w, T, d, dt) { const Z = U.zap, a = A_("kjZap"), Fx = kaijuPools(e);
    if (r.phase === "windup") { e.kjArc = wound(r); e.kjCrouch = .25 * wound(r); e.kjWalk = ease(e.kjWalk, 0, dt * 4); if (r.mt <= 0) { d.t = 0; d.n = 0; toPhase(r, "active", Z.strikes * Z.every + Z.warn + .2); } return; }
    if (r.phase === "active") { e.kjArc = 1; e.kjWalk = 0; turnTo(e, Math.atan2(T.y - e.y, T.x - e.x), 1.2, dt); d.t -= dt;
      if (d.n < Z.strikes && d.t <= 0 && T.hp > 0) { d.t = Z.every; const q = take(Fx.zaps); q.on = true; q.x = T.x; q.y = T.y; q.t = 0; q.warn = Z.warn; q.struck = false; q.live = 0; d.n++;
        q.mk = layTell(Fx.marks, "kaiju", "zap", q.x, q.y, { r: Z.r, warn: Z.warn }); }
      if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
  },
  kjGrab(e, r, w, T, d, dt) { const G = U.grab, a = A_("kjGrab");
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, G.track)) d.a = Math.atan2(T.y - e.y, T.x - e.x); follow(e, d); turnTo(e, d.a, 3, dt); e.kjReach = .3 * k; e.kjCrouch = .2 * k;
      if (r.mt <= 0) toPhase(r, "active", a.active); return; }
    if (r.phase === "active") { e.kjReach = ease(e.kjReach, 1, dt * 12);
      if (r.mt <= 0) { dropMarks(d); const dx = T.x - e.x, dy = T.y - e.y, dist = hyp(dx, dy), off = Math.abs(wrap(Math.atan2(dy, dx) - d.a));
        if (T.hp > 0 && dist <= G.reach + .3 && (off <= G.arc / 2 || dist < U.radius) && w.spinoHold?.(e, G.hold + G.lift + 1)) {
          r.hold.on = true; r.hold.left = G.hold; e.kjMash = 0; e.kjHolding = true; hurt(e, w, "kjGrab", 1, GRAB_OPT); w.say?.(U.text.grab); w.shake?.(.08, .25); toPhase(r, "hold", G.hold + G.lift + .5); }
        else toPhase(r, "recover", a.recover); } return; }
    if (r.phase === "hold") { const yaw = e.kjYaw, hx = e.x + Math.cos(yaw) * (U.radius + .25), hy = e.y + Math.sin(yaw) * (U.radius + .25); w.carry?.(hx, hy); e.kjReach = .7; e.kjLift = ease(e.kjLift, 1, dt / G.lift * 2);
      const n = Math.max(0, Math.floor(Number(e.kjMash) || 0)); e.kjMash = 0; let left = r.hold.left; if (n > 0) left = Math.max(Math.min(left, G.floor), left - n * G.mash); left -= dt; r.hold.left = left;
      const held = !w.held || w.held(e);
      if (left <= 0 || r.mt <= 0 || !(T.hp > 0) || !held) { const freed = n > 0 || !held; throwHer(e, r, w, T, d); if (freed && !d.foe) w.say?.(U.text.freed); toPhase(r, "recover", a.recover + G.flight); } return; }
    if (r.phase === "recover" && d.foe && !d.thrown) { d.foeAt -= dt; if (d.foeAt <= 0) { d.thrown = true; const f = d.foe; d.foe = null; if (f && !f.dead && f.hp > 0 && T.hp > 0 && hyp(T.x - f.x, T.y - f.y) <= (Number(f.bodyRadius) || .4) + 1.8) { w.hurt(f, Math.max(1, Math.round((Number(f.damage) || 1) * G.foeShare)), FOE_OPT); w.shake?.(.1, .3); } } }
    if (r.phase === "recover") { e.kjReach = ease(e.kjReach, 0, dt * 4); e.kjLift = ease(e.kjLift, 0, dt * 6); }
  },
  kjSlam(e, r, w, T, d, dt) { const S = U.slam, a = A_("kjSlam"), Fx = kaijuPools(e);
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, S.track)) { aimAt(e, d, T, S.reach); if (d.mk) { d.mk.x = d.cx; d.mk.y = d.cy; } if (d.mk2) { d.mk2.x = d.cx; d.mk2.y = d.cy; } } turnTo(e, d.a, 4, dt); e.kjCrouch = k; e.kjWalk = ease(e.kjWalk, 0, dt * 6);
      if (r.mt <= 0) { d.sx = e.x; d.sy = e.y; d.t = 0; d.landed = false; toPhase(r, "active", S.air + S.ringTime + .05); } return; }
    if (r.phase === "active") { d.t += dt;
      if (!d.landed) { const k = clamp(d.t / S.air, 0, 1), tx = d.sx + (d.cx - d.sx) * k, ty = d.sy + (d.cy - d.sy) * k; step(e, w, tx - e.x, ty - e.y); e.kjAir = Math.sin(Math.PI * k) * S.height; e.kjCrouch = .2;
        if (k >= 1) { d.landed = true; e.kjAir = 0; e.kjCrouch = .8; if (d.mk) d.mk.on = false; d.mk = null; /* the shock ring's tell stays while it runs out */ d.cx = e.x; d.cy = e.y; burst(Fx, 2, e.x, e.y, S.r, .55); w.shake?.(.2, .5);
          if (T.hp > 0 && hyp(T.x - e.x, T.y - e.y) <= S.r) { d.hit = true; hurt(e, w, "kjSlam"); } } }
      else { const k = clamp((d.t - S.air) / S.ringTime, 0, 1), R = S.r * .6 + (S.ring - S.r * .6) * k, dd = hyp(T.x - d.cx, T.y - d.cy); d.ring = R; e.kjCrouch = ease(e.kjCrouch, .3, dt * 4);
        if (!d.hit && !d.ringHit && T.hp > 0 && Math.abs(dd - R) <= S.band) { d.ringHit = true; hurt(e, w, "kjSlam", S.ringShare); } }
      if (r.mt <= 0) { d.ring = 0; dropMarks(d); toPhase(r, "recover", a.recover); } return; }
  },
  kjTail(e, r, w, T, d, dt) { const Tl = U.tail, a = A_("kjTail");
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, .6)) d.a = Math.atan2(T.y - e.y, T.x - e.x); follow(e, d); turnTo(e, d.a + d.dir * Math.PI / 2, 2.6, dt); e.kjTail = -d.dir * .6 * k; e.kjCrouch = .2 * k;
      if (r.mt <= 0) { dropMarks(d); d.t = 0; toPhase(r, "active", Math.max(a.active, Tl.sweep + .05)); } return; }
    if (r.phase === "active") { d.t += dt; const k = clamp(d.t / Tl.sweep, 0, 1), start = d.a - d.dir * Tl.arc / 2, cur = start + d.dir * Tl.arc * k; e.kjTail = d.dir * (2 * k - 1);
      if (!d.hit && T.hp > 0) { const dx = T.x - e.x, dy = T.y - e.y, dd = hyp(dx, dy), off = wrap(Math.atan2(dy, dx) - start) * d.dir; if (dd <= Tl.reach && dd >= Tl.inner && off >= -.15 && off <= Tl.arc * k + .1) { d.hit = true; hurt(e, w, "kjTail"); } }
      if (k >= 1 && d.n === 0) { d.n = 1; burst(kaijuPools(e), 3, e.x + Math.cos(cur) * Tl.reach * .8, e.y + Math.sin(cur) * Tl.reach * .8, .9, .35); }
      if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
  },
  kjHorn(e, r, w, T, d, dt) { const H = U.horn, a = A_("kjHorn"), Fx = kaijuPools(e);
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, H.track)) d.a = Math.atan2(T.y - e.y, T.x - e.x); follow(e, d); turnTo(e, d.a, 4, dt); e.kjHead = k; e.kjCrouch = .35 * k; e.kjGlow = .35 * k;
      if (r.mt <= 0) { dropMarks(d); d.moved = 0; d.laid = 0; toPhase(r, "active", H.dist / H.speed + .15); } return; }
    if (r.phase === "active") { e.kjHead = 1; e.kjCrouch = .35; const done = charge(e, r, w, T, d, dt, "kjHorn", H.speed, H.dist, H.hit);
      const every = H.dist / H.furrows; while (d.laid < H.furrows && d.moved >= (d.laid + .5) * every) { const back = d.moved - (d.laid + .5) * every; patch(Fx.furrow, e.x - Math.cos(d.a) * back + Math.cos(d.a) * U.radius * .7, e.y - Math.sin(d.a) * back + Math.sin(d.a) * U.radius * .7, d.a, every * 1.1, H.r, H.life); d.laid++; }
      if (done || r.mt <= 0) { burst(Fx, 1, e.x + Math.cos(d.a) * 1.2, e.y + Math.sin(d.a) * 1.2, 1.3, .5); w.shake?.(.1, .3); toPhase(r, "recover", a.recover); } return; }
  },
  kjSlash(e, r, w, T, d, dt) { const S = U.slash, a = A_("kjSlash"), Fx = kaijuPools(e);
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, S.track)) d.a = Math.atan2(T.y - e.y, T.x - e.x); follow(e, d); turnTo(e, d.a, 3, dt); e.kjHead = -.4 * k + (k > .8 ? (k - .8) * 5 * 1.3 : 0); e.kjGlow = .3 * k;
      if (r.mt <= 0) { dropMarks(d); const q = Fx.cres[0]; q.on = true; q.a = d.a; q.x = e.x + Math.cos(d.a) * U.radius; q.y = e.y + Math.sin(d.a) * U.radius; q.gone = 0; q.hit = false; e.kjHead = .9; toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { e.kjHead = ease(e.kjHead, .3, dt * 4); if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
  },
};

// ---------------------------------------------------------------- the pools each frame
// Marks age; scorches and furrows burn one who stands in one (one burn every `burnTick` s, whichever she stands in); bolts home and
// strike; zaps warn and strike; the crescent flies and strikes; bursts fade. The owner's damage (its moves' shares) throughout.
function tickPools(e, Fx, w, p, dt) {
  const alive = !e.dead && p.hp > 0;
  Fx.quakeWait = Math.max(0, (Number(Fx.quakeWait) || 0) - dt); e.kjQuake = Math.max(0, (Number(e.kjQuake) || 0) - dt / U.tremor.dust);
  tickTells(Fx.marks, "kaiju", dt); // a stray tell never lingers
  for (const q of Fx.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  // the burning ground
  Fx.burnWait = Math.max(0, (Number(Fx.burnWait) || 0) - dt); let burnBy = null, burnShare = 0;
  for (const q of Fx.scorch) { if (!q.on) continue; q.t += dt; if (q.t >= q.life) { q.on = false; continue; } if (!burnBy && alive && laneDist(p.x, p.y, q.x - Math.cos(q.a) * q.len / 2, q.y - Math.sin(q.a) * q.len / 2, q.a, q.len) <= q.r) { burnBy = "kjBeam"; burnShare = U.beam.burnShare; } }
  for (const q of Fx.furrow) { if (!q.on) continue; q.t += dt; if (q.t >= q.life) { q.on = false; continue; } if (!burnBy && alive && laneDist(p.x, p.y, q.x - Math.cos(q.a) * q.len / 2, q.y - Math.sin(q.a) * q.len / 2, q.a, q.len) <= q.r) { burnBy = "kjHorn"; burnShare = U.horn.burnShare; } }
  if (burnBy && Fx.burnWait <= 0) { Fx.burnWait = burnBy === "kjBeam" ? U.beam.burnTick : U.horn.burnTick; BURN_OPT.source = burnBy === "kjBeam" ? "kjScorch" : "kjFurrow"; hurt(e, w, burnBy, burnShare, BURN_OPT); } // jumpable: a jump clears the burning ground
  // the conduit's bolts: home on her, strike within `r`
  const C = U.conduit;
  for (const q of Fx.bolts) { if (!q.on) continue; q.t += dt; if (!alive || q.t > C.life || q.gone > C.range) { if (q.on && q.t > 0) burst(Fx, 4, q.x, q.y, .5, .25); q.on = false; continue; }
    const want = Math.atan2(p.y - q.y, p.x - q.x), da = wrap(want - q.a), st = C.home * dt; q.a = wrap(q.a + clamp(da, -st, st));
    const sp = C.speed * dt; q.x += Math.cos(q.a) * sp; q.y += Math.sin(q.a) * sp; q.gone += sp;
    if (hyp(p.x - q.x, p.y - q.y) <= C.r) { q.on = false; burst(Fx, 4, q.x, q.y, .7, .3); hurt(e, w, "kjConduit"); } }
  // the zaps: the mark follows her for `follow` of its warning, then holds; then it strikes
  const Z = U.zap;
  for (const q of Fx.zaps) { if (!q.on) continue; q.t += dt;
    if (!q.struck) { const m = q.mk >= 0 ? Fx.marks[q.mk] : null, mine = m?.on && m.kind === "zap"; if (alive && q.t < Z.warn * Z.follow) { q.x = p.x; q.y = p.y; if (mine) { m.x = q.x; m.y = q.y; } } if (q.t >= Z.warn) { if (mine) m.on = false; q.mk = -1; q.struck = true; q.live = Z.live; burst(Fx, 4, q.x, q.y, Z.r, .3); w.shake?.(.05, .15); if (alive && hyp(p.x - q.x, p.y - q.y) <= Z.r) hurt(e, w, "kjZap"); } }
    else { q.live -= dt; if (q.live <= 0) q.on = false; } }
  // the crescent
  const S = U.slash;
  for (const q of Fx.cres) { if (!q.on) continue; const sp = S.speed * dt; q.x += Math.cos(q.a) * sp; q.y += Math.sin(q.a) * sp; q.gone += sp;
    if (!q.hit && alive) { const rx = p.x - q.x, ry = p.y - q.y, along = rx * Math.cos(q.a) + ry * Math.sin(q.a), across = -rx * Math.sin(q.a) + ry * Math.cos(q.a);
      if (along <= S.depth && along >= -S.depth - sp && Math.abs(across) <= S.half) { q.hit = true; hurt(e, w, "kjSlash"); } }
    if (q.gone >= S.range || e.dead) q.on = false; }
}

// ---------------------------------------------------------------- the throw
// Thrown: at the nearest other creature within `seek` tiles of her (it gets a blow on her once she lands, `flight` s later), else
// `dist` tiles along its facing. The landing is the grab's second blow.
function throwable(q, e) { return q && q !== e && !q.dead && q.hp > 0 && !q.playerAlly && !q.astralCompanionOf && !q.mount && !q.ambient && !q.passiveBehavior && !q.untargetable && !q.illusion && !q.mountView; }
function throwHer(e, r, w, T, d) {
  const G = U.grab; let foe = null, best = G.seek;
  for (const q of w.enemies || []) { if (!throwable(q, e)) continue; const m = hyp(q.x - T.x, q.y - T.y); if (m < best) { best = m; foe = q; } }
  letGo(e, r, w); e.kjLift = .6;
  let ux = Math.cos(e.kjYaw), uy = Math.sin(e.kjYaw), dist = G.dist;
  if (foe) { const dx = foe.x - T.x, dy = foe.y - T.y, m = hyp(dx, dy) || 1; ux = dx / m; uy = dy / m; dist = Math.max(0, m - (Number(foe.bodyRadius) || .4) - .55); }
  if (dist > 0) w.throwPlayer?.(e, { x: ux, y: uy }, dist);
  if (T.hp > 0) hurt(e, w, "kjGrab", G.throwShare, THROW_OPT);
  d.foe = foe; d.foeAt = G.flight; d.thrown = !foe; if (foe) w.say?.(U.text.thrownAt);
  burst(kaijuPools(e), 2, T.x, T.y, .9, .4); w.shake?.(.1, .3);
}
// Its body as the art reads it: is it in the middle of a move, and which.
export const kaijuBusy = (e) => !!e && isKaiju(e) && !!e.kjRun?.move;
// The beam's ends now (for the art and the tests), into `out` [x0, y0, x1, y1], or null when it is not firing.
export function kaijuBeam(e, out) { if (!(Number(e?.kjBeamOn) > .5)) return null; const a = Number(e.kjBeamA) || 0, ox = e.x + Math.cos(a) * U.radius * .8, oy = e.y + Math.sin(a) * U.radius * .8; out[0] = ox; out[1] = oy; out[2] = ox + Math.cos(a) * U.beam.length; out[3] = oy + Math.sin(a) * U.beam.length; return out; }
