// The Elderthorn's runtime (elderthorn.ts holds every number). It runs its own frame (elderthornFrame, called by monster-pack.ts
// updatePackMonster before the shared brain, which it never uses): its slow walk, its nine moves, the swarm round it, the season over the
// field, and its pools. Every blow is marked first (beast-tells.ts, BEAST_TELL_KINDS.elderthorn): a tell is laid for the lead the move
// really gives, with the blow's own geometry, and never changes timing.
//
// Bounded for the phone: its pools are made once on the creature (e.etFx, ELDER.caps: 32 tells, 5 grove trees, 6 fruit, 12 bomblets, 3
// tangles of at most 24 points each, one cage, 16 queued blasts, 4 spring trees, 6 frost patches, 14 bursts); a full pool reuses its
// oldest entry; a move's working record (e.etRun.d) is made once and reused; nothing is allocated per frame. Every choice is hashed from
// its id and its move count: no Math.random. A reload resumes no move, swarm or season (resetElderRuntime): every pool empties.
//
// The pose contract the art reads (elderthorn-render.ts; never timing): e.etYaw (its facing, a world angle), e.etWalk (0..1), e.etGait
// (strides walked), e.etSink (0..1 sinking into its roots), e.etUnder (below ground: not drawn), e.etRise (0..1 grown back up), e.etArm
// (0..1 its right arm unspooled into the whip), e.etWhipA (the whip's world angle), e.etLash (0..1 the lash's crack), e.etReach (0..1 its
// left hand driven into the ground), e.etCrown (0..1 its crown raised), e.etGlow (0..1 its heartwood's light), e.etSwarm (0..1 the cloud),
// e.etEat (0..1 eating a fruit), e.etSeason (the season's id or null), e.etSeasonK (0..1 its strength), e.etMove, e.etPhase.
import { ensureTells, layTell, tickTells, clearTells } from "./beast-tells.js?v=r1576-4ffd8866bdf4";
import { hashSeed } from "./random.js?v=r1576-4ffd8866bdf4";
import { ELDER, ELDER_ATTACKS, ELDER_WEIGHTS, ELDER_MOVES, ELDER_SEASONS, ELDER_TEXT, isElderthorn } from "./elderthorn.js?v=r1576-4ffd8866bdf4";

const TAU = Math.PI * 2, U = ELDER, S_ = ELDER_SEASONS, A_ = (id) => ELDER_ATTACKS[id];
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const frac = (key) => (hashSeed(key) % 10007) / 10007;
const ease = (v, to, k) => (Number(v) || 0) + (to - (Number(v) || 0)) * Math.min(1, k);
const wrap = (a) => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
let K = null; // monster-pack.ts hands over its helpers once (damageOf, windupScale)
export function installElderKit(kit) { K = kit; }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const ET_FX_VERSION = 1;
const NPT = U.tangle.points;
function poolOf(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshTree = () => ({ on: false, x: 0, y: 0, t: 0, fruit: false, mk: -1, tag: 0, burst: false, fade: 0, fa: 0 });
const freshFruit = () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, t: 0, fly: false, mk: -1, tag: 0 });
const freshSeed = () => ({ on: false, x: 0, y: 0, a: 0, t: 0, mk: -1, tag: 0 });
const freshTangle = () => ({ on: false, state: 0, mode: 0, axis: 0, n: 0, pts: new Array(NPT * 2).fill(0), hx: 0, hy: 0, a: 0, run: 0, t: 0, left: 0, wither: 0, instant: false, mk: -1, tag: 0, det: false });
const freshCage = () => ({ on: false, state: 0, x: 0, y: 0, t: 0, left: 0, inside: false, wither: 0, det: false, tleft: 0, hits: 0, mk: -1, tag: 0, td: poolOf(U.cage.tendrils, () => ({ on: false, x: 0, y: 0, a: 0, mk: -1, tag: 0 })) });
const freshBlast = () => ({ on: false, x: 0, y: 0, left: 0, r: 0, mk: -1, tag: 0, seq: 0, last: false, src: -1, t: 0 });
const freshBloom = () => ({ on: false, x: 0, y: 0, t: 0, left: 0, up: false, fruit: false, mk: -1, tag: 0, fade: 0 });
const freshFrost = () => ({ on: false, x: 0, y: 0, r: 0, t: 0 });
const freshBurst = () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, total: 0 });
const freshRush = () => ({ on: false, x: 0, y: 0, a: [0, 0, 0], front: 0, t: 0 });
export function elderPools(e) {
  const F = e.etFx; if (F && F.v === ET_FX_VERSION && Array.isArray(F.bursts) && Array.isArray(F.tangles) && F.tangles[0]?.pts?.length === NPT * 2 && F.cage?.td) { ensureTells(F, "elderthorn"); return F; }
  const C = U.caps; e.etFx = { v: ET_FX_VERSION, clock: 0, tag: 0, marks: ensureTells({ marks: null }, "elderthorn"),
    husk: { on: false, x: 0, y: 0, yaw: 0, t: 0 }, rush: freshRush(), trees: poolOf(C.trees, freshTree), fruit: poolOf(C.fruit, freshFruit), seeds: poolOf(C.seeds, freshSeed),
    tangles: poolOf(C.tangles, freshTangle), cage: freshCage(), blasts: poolOf(C.blasts, freshBlast), bloom: poolOf(C.bloom, freshBloom), frost: poolOf(C.frost, freshFrost), bursts: poolOf(C.bursts, freshBurst),
    aura: { on: false, left: 0, tick: 0, mk: -1, tag: 0 }, season: { on: false, id: "", last: "", left: 0, tick: 0, n: 0, gust: { on: false, a: 0, left: 0, x: 0, y: 0, mk: -1, tag: 0 } },
    eat: { on: false, i: -1, t: 0 }, det: { seq: 0, hit: 0, mode: "", src: "" } };
  return e.etFx;
}
// A free entry, else the oldest (`t`).
function take(list) { let best = 0, bt = -1; for (let i = 0; i < list.length; i++) { const q = list[i]; if (!q.on) return q; if (q.t > bt) { bt = q.t; best = i; } } return list[best]; }
export function elderLive(e, kind) { const L = e?.etFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on) n++; return n; }
function burst(Fx, kind, x, y, r, total) { const q = take(Fx.bursts); q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; }
// A tell (beast-tells.ts): one scratch options record, reset each time (nothing allocated). Returns its index; its `n` is a fresh tag
// (Fx.tag) so a rider's tell is never mistaken for another reusing the slot.
const O = { a: 0, span: 0, r: 0, r0: 0, len: 0, from: 0, half: 0, warn: 0, total: undefined, n: 0, src: "" };
function tell(Fx, kind, x, y, warn, a = 0, r = 0, o = null) {
  O.a = a; O.r = r; O.span = o?.span || 0; O.r0 = o?.r0 || 0; O.len = o?.len || 0; O.from = o?.from || 0; O.half = o?.half || 0; O.warn = Math.max(0, warn); O.total = undefined; Fx.tag = (Fx.tag + 1) % 1e9; O.n = Fx.tag; O.src = kind;
  return layTell(Fx.marks, "elderthorn", kind, x, y, O);
}
const G = { span: 0, r0: 0, len: 0, from: 0, half: 0 };
const geo = (span, r0, len, from, half) => { G.span = span; G.r0 = r0; G.len = len; G.from = from; G.half = half; return G; };
function tellOf(Fx, i, kind, tag) { const q = i >= 0 ? Fx.marks[i] : null; return q && q.on && q.kind === kind && q.n === tag ? q : null; }
function dropAny(Fx, i, tag) { const q = i >= 0 ? Fx.marks[i] : null; if (q && q.on && q.n === tag) q.on = false; }
export function clearElderPools(e) {
  const Fx = e.etFx; if (!Fx) return;
  for (const k of ["marks", "trees", "fruit", "seeds", "tangles", "blasts", "bloom", "frost", "bursts"]) for (const q of Fx[k]) q.on = false;
  Fx.husk.on = false; Fx.rush.on = false; Fx.cage.on = false; for (const q of Fx.cage.td) q.on = false; Fx.aura.on = false; Fx.season.on = false; Fx.season.gust.on = false; Fx.eat.on = false;
}

// ---------------------------------------------------------------- the pose's rest; the run record; a reload
export const elderPoseDefaults = () => ({ etYaw: NaN, etWalk: 0, etGait: 0, etSink: 0, etUnder: false, etRise: 1, etArm: 0, etWhipA: 0, etLash: 0, etReach: 0, etCrown: 0, etGlow: 0, etSwarm: 0, etEat: 0,
  etSeason: null, etSeasonK: 0, etMove: null, etPhase: null });
const RUN_V = 1;
const freshRun = () => ({ v: RUN_V, move: null, phase: null, mt: 0, total: 0, seq: 0, cd: {}, gap: U.first, last: null, fight: 0, px: NaN, py: NaN,
  d: { hit: false, n: 0, a: 0, dir: 1, x: 0, y: 0, cx: 0, cy: 0, t: 0, k: 0, mk: -1, tg: 0, mk2: -1, tg2: 0, mks: [-1, -1, -1], tgs: [0, 0, 0], lash: 0, season: "" } });
export function elderRunOf(e) { if (!e.etRun || e.etRun.v !== RUN_V || !e.etRun.d || !e.etRun.cd) e.etRun = freshRun(); return e.etRun; }
// A reload (monster-pack.ts resetPackRuntime): no move, swarm or season resumes; every pool empties (its husk, roots, trees, fruit and
// cage go); it stands at rest, above ground, facing as it faced.
export function resetElderRuntime(e) {
  const r = elderRunOf(e); r.move = null; r.phase = null; r.gap = Math.max(r.gap, U.first); r.px = NaN; r.py = NaN; clearElderPools(e);
  const yaw = Number(e.etYaw); Object.assign(e, elderPoseDefaults(), { etYaw: Number.isFinite(yaw) ? yaw : 0, etGait: Number(e.etGait) || 0, untargetable: false });
  return e;
}

// ---------------------------------------------------------------- damage and pacing
export function elderDmg(e, id, share = 1) { return Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (A_(id)?.damage ?? 1)) * share)); }
const windup = (e, s, id) => A_(id).windup * Math.max(1, Number(K?.windupScale?.(s, e)) || 1);
const OPT = { source: "" };
function hurt(e, w, id, share = 1, source = id) { const p = w.player; if (!(p.hp > 0)) return false; OPT.source = source; return !!w.hurt(e, elderDmg(e, id, share), OPT); }

// ---------------------------------------------------------------- geometry
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy, t = L > 0 ? clamp(((px - ax) * vx + (py - ay) * vy) / L, 0, 1) : 0; return hyp(px - ax - vx * t, py - ay - vy * t); }
const lo = () => U.walk.inset, hi = (w) => (Number(w.width) || 32) - 1 - U.walk.inset, hiY = (w) => (Number(w.height) || Number(w.width) || 32) - 1 - U.walk.inset;
const inArena = (w, x, y) => x >= lo() && y >= lo() && x <= hi(w) && y <= hiY(w);
const openAt = (w, x, y) => inArena(w, x, y) && (!w.open || w.open(x, y));
function turnTo(e, want, rate, dt) { const yaw = Number.isFinite(e.etYaw) ? e.etYaw : want, d = wrap(want - yaw), st = rate * dt; e.etYaw = wrap(yaw + clamp(d, -st, st)); return Math.abs(d); }
function step(e, w, sx, sy) { let moved = w.move ? w.move(e, sx, sy) : (e.x += sx, e.y += sy, true); if (!moved && w.move) moved = w.move(e, sx, 0) || w.move(e, 0, sy); e.x = clamp(e.x, lo(), hi(w)); e.y = clamp(e.y, lo(), hiY(w)); return moved; }
// A tangle's length along its points (tiles) and the point `s` tiles along it, into `out`.
export function tangleLen(q) { let L = 0; for (let i = 1; i < q.n; i++) L += hyp(q.pts[i * 2] - q.pts[i * 2 - 2], q.pts[i * 2 + 1] - q.pts[i * 2 - 1]); return L; }
const PT = { x: 0, y: 0 };
export function tangleAt(q, s, out = PT) { let left = Math.max(0, s); for (let i = 1; i < q.n; i++) { const ax = q.pts[i * 2 - 2], ay = q.pts[i * 2 - 1], bx = q.pts[i * 2], by = q.pts[i * 2 + 1], m = hyp(bx - ax, by - ay); if (left <= m || i === q.n - 1) { const k = m > 0 ? clamp(left / m, 0, 1) : 0; out.x = ax + (bx - ax) * k; out.y = ay + (by - ay) * k; return out; } left -= m; } out.x = q.pts[0]; out.y = q.pts[1]; return out; }
// How far along a tangle (0 base .. 1 tip) its nearest point to (px, py) lies, and that distance (into `out`: u, d).
const NEAR = { u: 0, d: 0 };
export function tangleNearest(q, px, py, out = NEAR) { let best = Infinity, bs = 0, acc = 0; const L = tangleLen(q) || 1;
  for (let i = 1; i < q.n; i++) { const ax = q.pts[i * 2 - 2], ay = q.pts[i * 2 - 1], bx = q.pts[i * 2], by = q.pts[i * 2 + 1], vx = bx - ax, vy = by - ay, m2 = vx * vx + vy * vy, m = Math.sqrt(m2);
    const t = m2 > 0 ? clamp(((px - ax) * vx + (py - ay) * vy) / m2, 0, 1) : 0, d = hyp(px - ax - vx * t, py - ay - vy * t); if (d < best) { best = d; bs = acc + t * m; } acc += m; }
  out.u = clamp(bs / L, 0, 1); out.d = best; return out; }
// The roots that stand as barriers (tangles standing, the cage shut): where (px, py) must be put so that it is out of them, into `out`
// (x, y; n the roots it touched). `pad`: her body's half width. Pure (the hook moves her: elderthorn-hooks.ts).
const BAR = { x: 0, y: 0, n: 0 };
export function elderBarrier(e, px, py, pad = .3, out = BAR) {
  out.x = px; out.y = py; out.n = 0; const Fx = e?.etFx; if (!Fx || e.dead) return out;
  for (const q of Fx.tangles) { if (!q.on || q.state !== 1) continue; const need = U.tangle.thick + pad;
    for (let i = 1; i < q.n; i++) { const ax = q.pts[i * 2 - 2], ay = q.pts[i * 2 - 1], bx = q.pts[i * 2], by = q.pts[i * 2 + 1], vx = bx - ax, vy = by - ay, m2 = vx * vx + vy * vy;
      const t = m2 > 0 ? clamp(((out.x - ax) * vx + (out.y - ay) * vy) / m2, 0, 1) : 0, cx = ax + vx * t, cy = ay + vy * t, dx = out.x - cx, dy = out.y - cy, d = hyp(dx, dy);
      if (d < need) { const m = Math.sqrt(m2) || 1, nx = d > 1e-5 ? dx / d : -vy / m, ny = d > 1e-5 ? dy / d : vx / m; out.x = cx + nx * need; out.y = cy + ny * need; out.n++; } } }
  const c = Fx.cage; if (c.on && c.state === 1) { const C = U.cage, dx = out.x - c.x, dy = out.y - c.y, d = hyp(dx, dy) || 1e-5;
    if (c.inside && d > C.r0 - pad) { const k = (C.r0 - pad) / d; out.x = c.x + dx * k; out.y = c.y + dy * k; out.n++; }
    else if (!c.inside && d < C.r + pad) { const k = (C.r + pad) / d; out.x = c.x + dx * k; out.y = c.y + dy * k; out.n++; } }
  return out;
}
// Whether any roots stand to be blown (a standing tangle, or the cage shut).
export function elderRootsStand(e) { const Fx = e?.etFx; if (!Fx) return false; for (const q of Fx.tangles) if (q.on && q.state === 1 && !q.det && q.n >= 2) return true; return Fx.cage.on && Fx.cage.state === 1 && !Fx.cage.det; }

// ---------------------------------------------------------------- every frame
// True when its frame is spent (always, but for a retreat with somewhere to go: then monster-pack.js?v=r1576-4ffd8866bdf4's fleeStep carries it home).
export function elderthornFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const Fx = elderPools(e), r = elderRunOf(e), p = w.player; Fx.clock += dt;
  if (!("etWalk" in e)) Object.assign(e, elderPoseDefaults());
  if (!Number.isFinite(e.etYaw)) e.etYaw = Math.atan2(p.y - e.y, p.x - e.x) || 0;
  if (!(Number(e.bodyRadius) >= U.radius)) e.bodyRadius = U.radius;
  tickPools(e, Fx, w, p, dt);
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // a walking tree does not flinch from her blows
  if (e.dead || e.fleeTo || e.retreating) {
    if (r.move) endMove(e, r, w); e.untargetable = false; e.etUnder = false; e.etRise = 1; clearTells(Fx.marks); rest(e, dt);
    if (e.dead) { clearElderPools(e); e.etWalk = 0; return true; } // its fall sweeps every pool: nothing of it lingers
    if (Number.isFinite(r.px)) { const mx = e.x - r.px, my = e.y - r.py, m = hyp(mx, my); if (m > 1e-4 && m < 2) { turnTo(e, Math.atan2(my, mx), U.walk.turn * 3, dt); e.etGait = ((Number(e.etGait) || 0) + m / U.walk.stride) % 4096; } }
    r.px = e.x; r.py = e.y; e.etWalk = ease(e.etWalk, 1, dt * 3); e.etMove = null; return !e.fleeTo;
  }
  r.px = e.x; r.py = e.y;
  if (!e.aggro && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= U.walk.sight) e.aggro = true;
  const roused = !!e.aggro;
  if (roused) { r.fight += dt; for (const id in r.cd) if (r.cd[id] > 0) r.cd[id] = Math.max(0, r.cd[id] - dt); }
  if (r.move) runMove(e, r, s, w, p, dt);
  else {
    rest(e, dt);
    if (roused && p.hp > 0) {
      const f = springFruit(e, Fx); // spring: it walks to a glowing fruit and eats it before anything else
      if (Fx.eat.on) eatFruit(e, Fx, w, dt);
      else if (f) walkTo(e, w, f.x, f.y, U.walk.speed * S_.spring.walk, .9, dt, Fx, f);
      else { walkTo(e, w, p.x, p.y, U.walk.speed * (Fx.aura.on ? U.walk.swarm : 1), U.walk.standoff, dt, Fx, null); r.gap = Math.max(0, r.gap - dt); if (r.gap <= 0) pickMove(e, r, s, w, p); }
    } else e.etWalk = ease(e.etWalk, 0, dt * 3);
  }
  e.facingX = Math.cos(e.etYaw) < 0 ? -1 : 1;
  e.etSwarm = ease(e.etSwarm, Fx.aura.on ? 1 : 0, dt * 3); e.etSeason = Fx.season.on ? Fx.season.id : null; e.etSeasonK = ease(e.etSeasonK, Fx.season.on ? Math.min(1, Fx.season.left / 1.2) : 0, dt * 2);
  e.etMove = r.move; e.etPhase = r.phase; return true;
}
function walkTo(e, w, tx, ty, speed, stop, dt, Fx, fruit) {
  const d = hyp(tx - e.x, ty - e.y), off = turnTo(e, Math.atan2(ty - e.y, tx - e.x), U.walk.turn, dt);
  if (d > stop && off < 1.2) { const go = Math.min(speed * dt, d - stop * .5), sx = Math.cos(e.etYaw) * go, sy = Math.sin(e.etYaw) * go, x0 = e.x, y0 = e.y;
    if (step(e, w, sx, sy)) e.etGait = ((Number(e.etGait) || 0) + hyp(e.x - x0, e.y - y0) / U.walk.stride) % 4096; e.etWalk = ease(e.etWalk, 1, dt * 3); }
  else { e.etWalk = ease(e.etWalk, 0, dt * 3); if (fruit && d <= stop + .2) { Fx.eat.on = true; Fx.eat.i = Fx.bloom.indexOf(fruit); Fx.eat.t = 0; } }
}
// The nearest spring fruit still on its tree (null when none or no spring).
function springFruit(e, Fx) { if (!Fx.season.on || Fx.season.id !== "spring") return null; let best = null, bd = Infinity; for (const q of Fx.bloom) { if (!q.on || !q.up || !q.fruit) continue; const d = hyp(q.x - e.x, q.y - e.y); if (d < bd) { bd = d; best = q; } } return best; }
function eatFruit(e, Fx, w, dt) {
  const E = Fx.eat, q = Fx.bloom[E.i]; e.etWalk = ease(e.etWalk, 0, dt * 4);
  if (!q || !q.on || !q.fruit) { E.on = false; e.etEat = 0; return; } // broken before it could eat
  E.t += dt; e.etEat = clamp(E.t / S_.spring.eat, 0, 1); turnTo(e, Math.atan2(q.y - e.y, q.x - e.x), 2, dt);
  if (E.t >= S_.spring.eat) { q.fruit = false; E.on = false; e.etEat = 0; const max = Number(e.maxHp) || Number(e.hp) || 1; e.hp = Math.min(max, (Number(e.hp) || 0) + max * S_.spring.heal); e.etHealed = (Number(e.etHealed) || 0) + 1; burst(Fx, 6, q.x, q.y, .9, .6); w.say?.(ELDER_TEXT.ate); }
}
// A blow in `reach` of (x, y) breaks the nearest spring fruit there (elderthorn-hooks.ts elderthornSwing). True when one broke.
export function elderFruitStruck(e, x, y, reach = S_.spring.reach) {
  const Fx = e?.etFx; if (!Fx || !Fx.season.on) return false; let best = null, bd = reach;
  for (const q of Fx.bloom) { if (!q.on || !q.up || !q.fruit) continue; const d = hyp(q.x - x, q.y - y); if (d <= bd) { bd = d; best = q; } }
  if (!best) return false; best.fruit = false; burst(Fx, 6, best.x, best.y, .8, .45); if (Fx.eat.on && Fx.bloom[Fx.eat.i] === best) { Fx.eat.on = false; e.etEat = 0; } return true;
}
function rest(e, dt) {
  e.etSink = ease(e.etSink, 0, dt * 3); e.etArm = ease(e.etArm, 0, dt * 3); e.etLash = ease(e.etLash, 0, dt * 6); e.etReach = ease(e.etReach, 0, dt * 3); e.etCrown = ease(e.etCrown, 0, dt * 2);
  e.etGlow = ease(e.etGlow, 0, dt * 2); e.etRise = ease(e.etRise, 1, dt * 4);
}

// ---------------------------------------------------------------- choosing a move
const READY = new Array(ELDER_MOVES.length);
function allowed(e, Fx, id) {
  if (id === "etDetonate") return elderRootsStand(e);
  if (id === "etSeason") return !Fx.season.on;
  if (id === "etSwarm") return !Fx.aura.on;
  if (id === "etGrove") { for (const q of Fx.trees) if (q.on) return false; }
  if (id === "etCage") return !Fx.cage.on;
  if (id === "etTangle") { for (const q of Fx.tangles) if (q.on && q.state === 0) return false; }
  return true;
}
function pickMove(e, r, s, w, T) {
  let n = 0, sum = 0; const d = hyp(T.x - e.x, T.y - e.y), Fx = e.etFx;
  for (const id of ELDER_MOVES) { if ((r.cd[id] || 0) > 0) continue; const a = A_(id); if (d < a.range[0] || d > a.range[1]) continue; if (e.packAttacks && !e.packAttacks.includes(id)) continue; if (!allowed(e, Fx, id)) continue; READY[n++] = id; }
  if (!n) { r.gap = .3; return false; }
  for (let i = 0; i < n; i++) if (READY[i] !== r.last || n === 1) sum += weightOf(READY[i], d);
  let k = frac(`${e.id}:et:pick:${r.seq}`) * sum, id = READY[0];
  for (let i = 0; i < n; i++) { if (READY[i] === r.last && n > 1) continue; k -= weightOf(READY[i], d); if (k < 0) { id = READY[i]; break; } }
  startMove(e, r, s, w, T, id); return true;
}
const weightOf = (id, d) => (ELDER_WEIGHTS[id] || 1) * (id === "etPassage" && d > U.far ? U.farWeight : 1);
function startMove(e, r, s, w, T, id) {
  r.move = id; r.phase = "windup"; r.mt = r.total = windup(e, s, id); r.seq++; r.last = id;
  const d = r.d; d.hit = false; d.n = 0; d.t = 0; d.k = 0; d.mk = -1; d.mk2 = -1; d.lash = 0; for (let i = 0; i < 3; i++) d.mks[i] = -1;
  d.a = Math.atan2(T.y - e.y, T.x - e.x); d.x = e.x; d.y = e.y; d.cx = T.x; d.cy = T.y; d.dir = frac(`${e.id}:et:dir:${r.seq}`) < .5 ? -1 : 1;
  w.moveSeen?.(e, id);
  START[id](e, r, w, T, d);
}
function toPhase(r, phase, t) { r.phase = phase; r.mt = t; r.total = t; }
function endMove(e, r, w) {
  const id = r.move, Fx = e.etFx, d = r.d; if (Fx) { for (let i = 0; i < 3; i++) dropAny(Fx, d.mks[i], d.tgs[i]); dropAny(Fx, d.mk, d.tg); dropAny(Fx, d.mk2, d.tg2); }
  if (e.etUnder) { e.etUnder = false; e.untargetable = false; e.etRise = 1; }
  r.move = null; r.phase = null; if (!id) return; r.cd[id] = A_(id).cooldown; r.gap = U.gap;
}
function runMove(e, r, s, w, T, dt) { r.mt -= dt; RUN[r.move](e, r, w, T, r.d, dt); if (r.move && r.phase === "recover" && r.mt <= 0) endMove(e, r, w); }
const wound = (r) => clamp(1 - r.mt / (r.total || 1), 0, 1);
const tracking = (r, share) => r.mt > r.total * (1 - share);
function keepTag(d, slot, i, Fx) { if (slot === 0) { d.mk = i; d.tg = Fx.tag; } else { d.mk2 = i; d.tg2 = Fx.tag; } }

// Root Passage: where it grows up (open ground `near` tiles from her: beside her, or at her flank, square to the line it came along).
function passageSpot(e, r, w, T, d) {
  const P = U.passage, flank = frac(`${e.id}:et:flank:${r.seq}`) < P.flank, from = Math.atan2(e.y - T.y, e.x - T.x), side = frac(`${e.id}:et:side:${r.seq}`) < .5 ? -1 : 1;
  for (let i = 0; i < P.tries; i++) { const rad = P.near[0] + (P.near[1] - P.near[0]) * frac(`${e.id}:et:near:${r.seq}:${i}`);
    const a = flank ? from + side * Math.PI / 2 + (i % 2 ? .4 : -.4) * Math.ceil(i / 2) : from + Math.PI * (frac(`${e.id}:et:ang:${r.seq}:${i}`) * 2 - 1);
    const x = T.x + Math.cos(a) * rad, y = T.y + Math.sin(a) * rad; if (openAt(w, x, y)) { d.cx = x; d.cy = y; d.k = flank ? 1 : 0; return true; } }
  d.cx = clamp(T.x + Math.cos(from) * P.near[1], lo(), hi(w)); d.cy = clamp(T.y + Math.sin(from) * P.near[1], lo(), hiY(w)); d.k = 0; return false;
}

// ---------------------------------------------------------------- the moves
const START = {
  etPassage() { },
  etBramble(e, r, w, T, d) { const B = U.bramble, Fx = elderPools(e);
    for (let i = 0; i < B.lanes; i++) { const a = d.a + (i - (B.lanes - 1) / 2) * B.fan; d.mks[i] = tell(Fx, "bramble", e.x, e.y, r.total, a, 0, geo(0, 0, B.len, B.from, B.half)); d.tgs[i] = Fx.tag; } },
  etGrove() { },
  etSwarm(e, r, w, T, d) { const Fx = elderPools(e); keepTag(d, 0, tell(Fx, "swarm", e.x, e.y, r.total, 0, U.swarm.r), Fx); w.say?.(ELDER_TEXT.swarm); },
  etWhip(e, r, w, T, d) { const W_ = U.whip, Fx = elderPools(e); keepTag(d, 0, tell(Fx, "sweep", e.x, e.y, r.total, d.a, W_.reach, geo(W_.arc / 2, W_.inner, 0, 0, 0)), Fx); },
  etTangle(e, r, w, T, d) { d.n = 0; d.k = frac(`${e.id}:et:together:${r.seq}`) < U.tangle.together ? 1 : 0; },
  etDetonate(e, r, w, T, d) { w.say?.(ELDER_TEXT.detonate); layDetonation(e, r, w, T, d); },
  etCage(e, r, w, T, d) { const C = U.cage, Fx = elderPools(e); keepTag(d, 0, tell(Fx, "cage", T.x, T.y, r.total + C.close, 0, C.r, geo(0, C.r0, 0, 0, 0)), Fx); w.say?.(ELDER_TEXT.cage); },
  etSeason(e, r, w, T, d) { const Fx = elderPools(e), O_ = S_.order; let k = Math.floor(frac(`${e.id}:et:season:${r.seq}`) * O_.length) % O_.length; if (O_[k] === Fx.season.last) k = (k + 1) % O_.length; d.season = O_[k]; },
};
const RUN = {
  etPassage(e, r, w, T, d, dt) { const P = U.passage, a = A_("etPassage"), Fx = elderPools(e);
    if (r.phase === "windup") { e.etSink = wound(r) * .35; e.etWalk = ease(e.etWalk, 0, dt * 5); e.etGlow = wound(r) * .5;
      if (r.mt <= 0) { const H = Fx.husk; H.on = true; H.x = e.x; H.y = e.y; H.yaw = e.etYaw; H.t = 0; passageSpot(e, r, w, T, d);
        keepTag(d, 0, tell(Fx, "emerge", d.cx, d.cy, P.under + P.rise, 0, P.r), Fx); w.say?.(ELDER_TEXT.passage);
        e.x = d.cx; e.y = d.cy; e.etUnder = true; e.untargetable = true; e.etRise = 0; e.etSink = 0; e.etYaw = Math.atan2(T.y - e.y, T.x - e.x); toPhase(r, "under", P.under); } return; }
    if (r.phase === "under") { e.etRise = 0; if (r.mt <= 0) { e.etUnder = false; e.untargetable = false; burst(Fx, 1, e.x, e.y, P.r * .8, P.rise); toPhase(r, "rise", P.rise); } return; }
    if (r.phase === "rise") { e.etRise = clamp(1 - r.mt / P.rise, 0, 1); turnTo(e, Math.atan2(T.y - e.y, T.x - e.x), 3, dt);
      if (r.mt <= 0) { e.etRise = 1; dropAny(Fx, d.mk, d.tg); burst(Fx, 2, e.x, e.y, P.r, .55); w.shake?.(.14, .35); if (T.hp > 0 && hyp(T.x - e.x, T.y - e.y) <= P.r) hurt(e, w, "etPassage"); toPhase(r, "recover", a.recover); } return; }
  },
  etBramble(e, r, w, T, d, dt) { const B = U.bramble, a = A_("etBramble"), Fx = elderPools(e);
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, B.track)) { d.a = Math.atan2(T.y - e.y, T.x - e.x); for (let i = 0; i < B.lanes; i++) { const q = tellOf(Fx, d.mks[i], "bramble", d.tgs[i]); if (q) { q.x = e.x; q.y = e.y; q.a = d.a + (i - (B.lanes - 1) / 2) * B.fan; } } }
      turnTo(e, d.a, 3, dt); e.etReach = k; e.etWalk = ease(e.etWalk, 0, dt * 5);
      if (r.mt <= 0) { const R = Fx.rush; R.on = true; R.x = e.x; R.y = e.y; for (let i = 0; i < B.lanes; i++) R.a[i] = d.a + (i - (B.lanes - 1) / 2) * B.fan; R.front = B.from; R.t = 0; d.t = 0; w.shake?.(.06, .3); toPhase(r, "active", (B.len - B.from) / B.speed + B.stay); } return; }
    if (r.phase === "active") { const R = Fx.rush, prev = R.front; d.t += dt; R.t = d.t; R.front = Math.min(B.len, B.from + B.speed * d.t); e.etReach = 1;
      if (!d.hit && T.hp > 0) for (let i = 0; i < B.lanes; i++) { const c = Math.cos(R.a[i]), sn = Math.sin(R.a[i]), dx = T.x - R.x, dy = T.y - R.y, u = dx * c + dy * sn, v = -dx * sn + dy * c;
        if (Math.abs(v) <= B.half && u >= B.from && u <= B.len && u <= R.front + .05 && u >= prev - .6) { d.hit = true; hurt(e, w, "etBramble"); break; } }
      if (R.front >= B.len) for (let i = 0; i < B.lanes; i++) dropAny(Fx, d.mks[i], d.tgs[i]);
      if (r.mt <= 0) { R.on = false; toPhase(r, "recover", a.recover); } return; }
    if (r.phase === "recover") e.etReach = ease(e.etReach, 0, dt * 3);
  },
  etGrove(e, r, w, T, d, dt) { const a = A_("etGrove");
    if (r.phase === "windup") { e.etReach = wound(r); e.etGlow = wound(r) * .6; e.etWalk = ease(e.etWalk, 0, dt * 5); turnTo(e, Math.atan2(T.y - e.y, T.x - e.x), 2, dt); if (r.mt <= 0) { sowGrove(e, r, w, T); w.shake?.(.06, .3); toPhase(r, "active", .4); } return; }
    if (r.phase === "active") { if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
    if (r.phase === "recover") e.etReach = ease(e.etReach, 0, dt * 3);
  },
  etSwarm(e, r, w, T, d, dt) { const a = A_("etSwarm"), Fx = elderPools(e), S = U.swarm;
    if (r.phase === "windup") { const q = tellOf(Fx, d.mk, "swarm", d.tg); if (q) { q.x = e.x; q.y = e.y; } e.etGlow = wound(r); e.etCrown = wound(r) * .3;
      if (r.mt <= 0) { const A = Fx.aura; A.on = true; A.left = S.time; A.tick = 0; A.mk = d.mk; A.tag = d.tg; d.mk = -1; toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
  },
  etWhip(e, r, w, T, d, dt) { const W_ = U.whip, a = A_("etWhip"), Fx = elderPools(e);
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, W_.track)) { d.a = Math.atan2(T.y - e.y, T.x - e.x); const q = tellOf(Fx, d.mk, "sweep", d.tg); if (q) { q.x = e.x; q.y = e.y; q.a = d.a; } }
      turnTo(e, d.a, 3, dt); e.etArm = k; e.etWhipA = d.a - d.dir * W_.arc / 2; e.etWalk = ease(e.etWalk, 0, dt * 5);
      if (r.mt <= 0) { d.t = 0; d.n = 0; toPhase(r, "active", W_.sweep + W_.lead + .2); } return; } // its sweep's tell stays until the sweep is done
    if (r.phase === "active") { d.t += dt; e.etArm = 1;
      if (d.n === 0) { const k = clamp(d.t / W_.sweep, 0, 1), start = d.a - d.dir * W_.arc / 2; e.etWhipA = wrap(start + d.dir * W_.arc * k);
        if (!d.hit && T.hp > 0) { const dx = T.x - e.x, dy = T.y - e.y, dd = hyp(dx, dy), off = wrap(Math.atan2(dy, dx) - start) * d.dir; if (dd <= W_.reach && dd >= W_.inner && off >= 0 && off <= W_.arc * k) { d.hit = true; hurt(e, w, "etWhip", .7); } }
        if (k >= 1) { dropAny(Fx, d.mk, d.tg); d.n = 1; d.lash = Math.atan2(T.y - e.y, T.x - e.x); keepTag(d, 1, tell(Fx, "lash", e.x, e.y, W_.lead, d.lash, 0, geo(0, 0, W_.len, U.radius * .5, W_.half)), Fx); d.k = 0; } }
      else if (d.n === 1) { d.k += dt; e.etWhipA = wrap(e.etWhipA + clamp(wrap(d.lash - e.etWhipA), -dt * 10, dt * 10)); e.etLash = clamp(d.k / W_.lead, 0, 1) * .4;
        if (d.k >= W_.lead) { d.n = 2; e.etLash = 1; e.etWhipA = d.lash; dropAny(Fx, d.mk2, d.tg2); burst(Fx, 3, e.x + Math.cos(d.lash) * W_.len, e.y + Math.sin(d.lash) * W_.len, .8, .35); w.shake?.(.1, .25);
          if (T.hp > 0 && segDist(T.x, T.y, e.x + Math.cos(d.lash) * U.radius * .5, e.y + Math.sin(d.lash) * U.radius * .5, e.x + Math.cos(d.lash) * W_.len, e.y + Math.sin(d.lash) * W_.len) <= W_.half) hurt(e, w, "etWhip", 1, "etWhipLash"); } }
      if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
    if (r.phase === "recover") { e.etArm = ease(e.etArm, 0, dt * 2.5); e.etLash = ease(e.etLash, 0, dt * 4); }
  },
  etTangle(e, r, w, T, d, dt) { const Tg = U.tangle, a = A_("etTangle");
    if (r.phase === "windup") { e.etReach = wound(r); turnTo(e, Math.atan2(T.y - e.y, T.x - e.x), 2.5, dt); e.etWalk = ease(e.etWalk, 0, dt * 5); if (r.mt <= 0) { d.t = 0; d.n = 0; toPhase(r, "active", Tg.every * (Tg.count - 1) + .3); } return; }
    if (r.phase === "active") { d.t -= dt; e.etReach = 1;
      while (d.n < Tg.count && (d.k === 1 || d.t <= 0)) { launchTangle(e, r, w, T, d.n, d.k === 1); d.n++; d.t = Tg.every; }
      if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
    if (r.phase === "recover") e.etReach = ease(e.etReach, 0, dt * 3);
  },
  etDetonate(e, r, w, T, d, dt) { const a = A_("etDetonate");
    if (r.phase === "windup") { e.etGlow = wound(r); e.etReach = wound(r) * .6; if (r.mt <= 0) toPhase(r, "active", Math.max(.2, d.t)); return; }
    if (r.phase === "active") { e.etGlow = 1; if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
  },
  etCage(e, r, w, T, d, dt) { const C = U.cage, a = A_("etCage"), Fx = elderPools(e);
    if (r.phase === "windup") { if (tracking(r, C.track)) { d.cx = T.x; d.cy = T.y; const q = tellOf(Fx, d.mk, "cage", d.tg); if (q) { q.x = d.cx; q.y = d.cy; } } e.etReach = wound(r); e.etGlow = wound(r) * .5;
      if (r.mt <= 0) { const c = Fx.cage; c.on = true; c.state = 0; c.x = d.cx; c.y = d.cy; c.t = 0; c.left = C.close; c.inside = false; c.wither = 0; c.det = false; c.hits = 0; c.tleft = 0; for (const q of c.td) q.on = false; c.mk = d.mk; c.tag = d.tg; d.mk = -1; toPhase(r, "active", C.close + C.lead + .3); } return; }
    if (r.phase === "active") { e.etReach = 1; if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
    if (r.phase === "recover") e.etReach = ease(e.etReach, 0, dt * 3);
  },
  etSeason(e, r, w, T, d, dt) { const a = A_("etSeason"), Fx = elderPools(e);
    if (r.phase === "windup") { e.etCrown = wound(r); e.etGlow = wound(r) * .7; e.etWalk = ease(e.etWalk, 0, dt * 5); if (r.mt <= 0) { beginSeason(e, r, w, T, Fx, d.season); toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { e.etCrown = 1; if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
  },
};

// ---------------------------------------------------------------- Grove of Ruin
function sowGrove(e, r, w, T) {
  const Gv = U.grove, Fx = elderPools(e), n = Math.min(Gv.trees, Fx.trees.length), base = frac(`${e.id}:et:grove:${r.seq}`) * TAU;
  let fruiting = 0;
  for (let i = 0; i < n; i++) { const q = Fx.trees[i]; let x = T.x, y = T.y;
    for (let k = 0; k < 6; k++) { const a = base + i * TAU / n + (frac(`${e.id}:et:gj:${r.seq}:${i}:${k}`) - .5) * .8, rad = Gv.ring[0] + (Gv.ring[1] - Gv.ring[0]) * frac(`${e.id}:et:gr:${r.seq}:${i}:${k}`); x = T.x + Math.cos(a) * rad; y = T.y + Math.sin(a) * rad; if (openAt(w, x, y)) break; x = clamp(x, lo(), hi(w)); y = clamp(y, lo(), hiY(w)); }
    q.on = true; q.x = x; q.y = y; q.t = 0; q.burst = false; q.fade = 0; q.fruit = fruiting < Gv.fruiting && (i % 2 === 1 || n - i <= Gv.fruiting - fruiting); if (q.fruit) fruiting++;
    q.fa = frac(`${e.id}:et:fa:${r.seq}:${i}`) * TAU;
    if (!q.fruit) { q.mk = tell(Fx, "tree", x, y, Gv.grow + Gv.fuse, 0, Gv.r); q.tag = Fx.tag; }
    else { q.mk = -1; for (let j = 0; j < Gv.fruits; j++) { const f = take(Fx.fruit), toHer = Math.atan2(T.y - y, T.x - x); let fa = q.fa + j * Gv.spread;
        if (Math.abs(wrap(fa - toHer)) < .5) fa += 1; // never straight at her: the bomblets do the seeking
        const dist = Gv.throw[0] + (Gv.throw[1] - Gv.throw[0]) * frac(`${e.id}:et:ft:${r.seq}:${i}:${j}`), x1 = clamp(x + Math.cos(fa) * dist, lo(), hi(w)), y1 = clamp(y + Math.sin(fa) * dist, lo(), hiY(w));
        f.on = true; f.x0 = x; f.y0 = y; f.x1 = x1; f.y1 = y1; f.t = -(Gv.grow + Gv.fuse); f.fly = false; f.mk = tell(Fx, "fruit", x1, y1, Gv.grow + Gv.fuse + Gv.flight, 0, Gv.fruitR); f.tag = Fx.tag; } }
  }
}
function launchSeeds(e, Fx, w, p, x, y) {
  const Gv = U.grove, toHer = Math.atan2(p.y - y, p.x - x);
  for (let i = 0; i < Gv.seeds; i++) { const q = take(Fx.seeds); q.on = true; q.x = x; q.y = y; q.a = toHer + (i - (Gv.seeds - 1) / 2) * .9; q.t = 0; q.mk = tell(Fx, "seed", x, y, Gv.seedLaunch + Gv.seedLife, 0, Gv.seedR); q.tag = Fx.tag; }
}

// ---------------------------------------------------------------- Tangle Roots
function launchTangle(e, r, w, T, i, together) {
  const Tg = U.tangle, Fx = elderPools(e), q = take(Fx.tangles), spread = together ? (i - (Tg.count - 1) / 2) * .7 : 0, a = Math.atan2(T.y - e.y, T.x - e.x) + spread;
  if (q.on) dropAny(Fx, q.mk, q.tag);
  q.on = true; q.state = 0; q.mode = frac(`${e.id}:et:tmode:${r.seq}:${i}`) < .5 ? 0 : 1; q.t = 0; q.run = 0; q.wither = 0; q.det = false; q.instant = frac(`${e.id}:et:tinst:${r.seq}:${i}`) < Tg.instant;
  q.hx = e.x + Math.cos(a) * U.radius; q.hy = e.y + Math.sin(a) * U.radius; q.a = a; q.n = 1; q.pts[0] = q.hx; q.pts[1] = q.hy;
  const dx = T.x - q.hx, dy = T.y - q.hy; q.axis = Math.abs(dx) >= Math.abs(dy) ? 0 : 1; if (q.mode === 0) q.a = q.axis === 0 ? (dx >= 0 ? 0 : Math.PI) : (dy >= 0 ? Math.PI / 2 : -Math.PI / 2);
  q.mk = tell(Fx, "tangle", q.hx, q.hy, Tg.chase, 0, Tg.r); q.tag = Fx.tag;
}
function growTangle(e, Fx, q, w, p, dt) {
  const Tg = U.tangle; q.t += dt; const go = Tg.speed * dt;
  if (q.mode === 0) { // right-angled: along one axis, square onto the other when she is off its line (or it has passed her)
    const dx = p.x - q.hx, dy = p.y - q.hy, off = q.axis === 0 ? dy : dx, ahead = q.axis === 0 ? dx * Math.cos(q.a) : dy * Math.sin(q.a);
    if (q.run >= Tg.run && (Math.abs(off) > Tg.square || ahead < 0)) { q.axis = 1 - q.axis; q.run = 0; q.a = q.axis === 0 ? (dx >= 0 ? 0 : Math.PI) : (dy >= 0 ? Math.PI / 2 : -Math.PI / 2); addPoint(q, true); } }
  else { const want = Math.atan2(p.y - q.hy, p.x - q.hx), da = wrap(want - q.a), st = Tg.turn * dt; q.a = wrap(q.a + clamp(da, -st, st)); }
  const nx = q.hx + Math.cos(q.a) * go, ny = q.hy + Math.sin(q.a) * go;
  if (!openAt(w, nx, ny)) return stopTangle(e, Fx, q);
  q.hx = nx; q.hy = ny; q.run += go; addPoint(q, false);
  const m = tellOf(Fx, q.mk, "tangle", q.tag); if (m) { m.x = q.hx; m.y = q.hy; }
  if (p.hp > 0 && hyp(p.x - q.hx, p.y - q.hy) <= Tg.r) { hurt(e, w, "etTangle"); return stopTangle(e, Fx, q); }
  if (q.t >= Tg.chase || q.n >= NPT) stopTangle(e, Fx, q);
}
function addPoint(q, force) { const i = q.n - 1, lx = q.pts[i * 2], ly = q.pts[i * 2 + 1]; if (!force && hyp(q.hx - lx, q.hy - ly) < U.tangle.step) return; if (hyp(q.hx - lx, q.hy - ly) < 1e-4 || q.n >= NPT) return; q.pts[q.n * 2] = q.hx; q.pts[q.n * 2 + 1] = q.hy; q.n++; }
function stopTangle(e, Fx, q) { addPoint(q, true); dropAny(Fx, q.mk, q.tag); q.mk = -1; q.t = 0; if (q.n < 2 || q.instant) { q.state = 2; q.wither = 0; } else { q.state = 1; q.left = U.tangle.stand; } }

// ---------------------------------------------------------------- Detonation
// The blasts along the roots nearest her (a standing tangle, or the cage shut), each marked from the move's start with its own lead; the
// start chosen so the front reaches her first: the TIP (she is by its far end), the BASE (by its root) or the MIDDLE (both ways).
function layDetonation(e, r, w, T, d) {
  const B = U.blast, Fx = elderPools(e), c = Fx.cage; let best = -1, bd = Infinity;
  for (let i = 0; i < Fx.tangles.length; i++) { const q = Fx.tangles[i]; if (!q.on || q.state !== 1 || q.det || q.n < 2) continue; const m = tangleNearest(q, T.x, T.y).d; if (m < bd) { bd = m; best = i; } }
  const cageOn = c.on && c.state === 1 && !c.det, cageD = cageOn ? Math.abs(hyp(T.x - c.x, T.y - c.y) - (U.cage.r0 + U.cage.r) / 2) : Infinity;
  Fx.det.seq++; const seq = Fx.det.seq, lead0 = r.total + B.lead; let longest = 0;
  if (cageOn && (c.inside || cageD <= bd)) { // the cage: from the side nearest her, both ways round
    c.det = true; const R = (U.cage.r0 + U.cage.r) / 2, n = B.cageBlasts, herA = Math.atan2(T.y - c.y, T.x - c.x); Fx.det.mode = "ring"; Fx.det.src = "cage";
    for (let i = 0; i < n; i++) { const a = herA + (i - n / 2) * TAU / n, off = Math.abs(wrap(a - herA)) * R, warn = lead0 + off / B.speed, q = take(Fx.blasts);
      q.on = true; q.x = c.x + Math.cos(a) * R; q.y = c.y + Math.sin(a) * R; q.r = B.cageR; q.left = warn; q.t = 0; q.seq = seq; q.src = -2; q.last = false; q.mk = tell(Fx, "blast", q.x, q.y, warn, 0, q.r); q.tag = Fx.tag; if (warn > longest) longest = warn; }
    markLast(Fx, seq); d.t = longest - r.total + .2; return; }
  if (best < 0) { d.t = .2; Fx.det.mode = ""; return; }
  const q = Fx.tangles[best], L = tangleLen(q), nu = tangleNearest(q, T.x, T.y), mode = nu.u <= B.ends ? "base" : nu.u >= 1 - B.ends ? "tip" : "middle"; q.det = true; Fx.det.mode = mode; Fx.det.src = "tangle";
  const count = Math.max(2, Math.min(Fx.blasts.length, Math.ceil(L / B.every) + 1));
  for (let i = 0; i < count; i++) { const sAlong = L * i / (count - 1), from = mode === "base" ? sAlong : mode === "tip" ? L - sAlong : Math.abs(sAlong - L / 2), warn = lead0 + from / B.speed, b = take(Fx.blasts); tangleAt(q, sAlong);
    b.on = true; b.x = PT.x; b.y = PT.y; b.r = B.r; b.left = warn; b.t = 0; b.seq = seq; b.src = best; b.last = false; b.mk = tell(Fx, "blast", b.x, b.y, warn, 0, b.r); b.tag = Fx.tag; if (warn > longest) longest = warn; }
  markLast(Fx, seq); d.t = longest - r.total + .2;
}
function markLast(Fx, seq) { let last = null; for (const b of Fx.blasts) if (b.on && b.seq === seq && (!last || b.left > last.left)) last = b; if (last) last.last = true; }

// ---------------------------------------------------------------- Turn of Seasons
function beginSeason(e, r, w, T, Fx, id) {
  const Sn = Fx.season; Sn.on = true; Sn.id = id; Sn.last = id; Sn.left = U.season.time; Sn.tick = 0; Sn.n = 0; Sn.gust.on = false; w.say?.(ELDER_TEXT[id]);
  for (const q of Fx.frost) q.on = false; for (const q of Fx.bloom) q.on = false;
  if (id === "winter") { const W_ = S_.winter; for (let i = 0; i < Math.min(W_.frost, Fx.frost.length); i++) { const q = Fx.frost[i], a = frac(`${e.id}:et:fr:${r.seq}:${i}`) * TAU, rad = W_.near[0] + (W_.near[1] - W_.near[0]) * frac(`${e.id}:et:frr:${r.seq}:${i}`);
    q.on = true; q.x = clamp(T.x + Math.cos(a) * rad, lo(), hi(w)); q.y = clamp(T.y + Math.sin(a) * rad, lo(), hiY(w)); q.r = W_.r; q.t = 0; tell(Fx, "frost", q.x, q.y, .8, 0, q.r); } }
  if (id === "spring") { const P = S_.spring; for (let i = 0; i < Math.min(P.trees, Fx.bloom.length); i++) { const q = Fx.bloom[i], fruit = i < P.fruiting, cx = fruit ? e.x : T.x, cy = fruit ? e.y : T.y, N = fruit ? P.fruitNear : P.near; let x = cx, y = cy;
      for (let k = 0; k < 6; k++) { const a = (i + frac(`${e.id}:et:bl:${r.seq}:${i}:${k}`)) * TAU / P.trees, rad = N[0] + (N[1] - N[0]) * frac(`${e.id}:et:blr:${r.seq}:${i}:${k}`); x = cx + Math.cos(a) * rad; y = cy + Math.sin(a) * rad; if (openAt(w, x, y)) break; x = clamp(x, lo(), hi(w)); y = clamp(y, lo(), hiY(w)); }
      q.on = true; q.x = x; q.y = y; q.t = 0; q.left = P.lead; q.up = false; q.fruit = fruit; q.fade = 0; q.mk = tell(Fx, "bloom", x, y, P.lead, 0, P.r); q.tag = Fx.tag; } }
}
function tickSeason(e, Fx, w, p, dt, alive) {
  const Sn = Fx.season; if (!Sn.on) return; Sn.left -= dt; Sn.tick -= dt;
  if (Sn.left <= 0) { Sn.on = false; Sn.gust.on = false; dropAny(Fx, Sn.gust.mk, Sn.gust.tag); for (const q of Fx.frost) q.on = false; for (const q of Fx.bloom) { q.fruit = false; if (q.on) q.fade = Math.max(q.fade, .001); } Fx.eat.on = false; e.etEat = 0; return; }
  if (Sn.id === "winter") { const W_ = S_.winter; if (Sn.tick <= 0) { Sn.tick = W_.tick; if (alive) { let on = false; for (const q of Fx.frost) if (q.on && hyp(p.x - q.x, p.y - q.y) <= q.r) on = true; w.slow?.(on ? W_.frostSlow : W_.slow, W_.tick + .15); } } return; }
  if (Sn.id === "summer") { const H = S_.summer; if (Sn.tick <= 0) { Sn.tick = H.every; if (alive && hyp(p.x - e.x, p.y - e.y) > H.shade) { w.ignite?.(H.burn, Math.max(1, elderDmg(e, "etSeason", H.share))); Sn.n++; } } return; }
  if (Sn.id === "autumn") { const Au = S_.autumn, g = Sn.gust;
    if (!g.on && Sn.tick <= 0 && alive) { Sn.tick = Au.every; g.on = true; g.a = frac(`${e.id}:et:gust:${Sn.n}:${Math.floor(Fx.clock)}`) * TAU; g.left = Au.lead; g.x = p.x; g.y = p.y; g.mk = tell(Fx, "gust", p.x, p.y, Au.lead, g.a, 0, geo(0, 0, Au.push, -Au.half, Au.half)); g.tag = Fx.tag; }
    if (g.on) { g.left -= dt; const m = tellOf(Fx, g.mk, "gust", g.tag); if (m && alive) { m.x = p.x; m.y = p.y; } if (g.left <= 0) { g.on = false; dropAny(Fx, g.mk, g.tag); Sn.n++; if (alive) w.throwPlayer?.(e, { x: Math.cos(g.a), y: Math.sin(g.a) }, Au.push); } } return; }
  if (Sn.id === "spring") { const P = S_.spring; for (const q of Fx.bloom) { if (!q.on || q.up) continue; q.left -= dt; if (q.left <= 0) { q.up = true; dropAny(Fx, q.mk, q.tag); burst(Fx, 2, q.x, q.y, P.r, .5); w.shake?.(.05, .2); if (alive && hyp(p.x - q.x, p.y - q.y) <= P.r) hurt(e, w, "etSeason", P.share, "etBloom"); } } }
}

// Turn the season now (tests, and the Proving Ground): as the Turn of Seasons' wind-up ends, to season `id`.
export function elderBeginSeason(e, w, id) { const Fx = elderPools(e), r = elderRunOf(e); if (!ELDER_SEASONS.order.includes(id)) return false; beginSeason(e, r, w, w.player, Fx, id); return true; }

// ---------------------------------------------------------------- the pools each frame
function tickPools(e, Fx, w, p, dt) {
  const alive = !e.dead && p.hp > 0, Gv = U.grove;
  tickTells(Fx.marks, "elderthorn", dt);
  for (const q of Fx.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  if (Fx.husk.on) { Fx.husk.t += dt; if (Fx.husk.t >= U.passage.husk) Fx.husk.on = false; } // the husk: a decoy that withers; it strikes nothing
  // the swarm round its body
  const A = Fx.aura; if (A.on) { A.left -= dt; A.tick -= dt; const m = tellOf(Fx, A.mk, "swarm", A.tag); if (m) { m.x = e.x; m.y = e.y; }
    if (A.tick <= 0) { A.tick = U.swarm.tick; if (alive && !e.etUnder && hyp(p.x - e.x, p.y - e.y) <= U.swarm.r) hurt(e, w, "etSwarm", U.swarm.share); }
    if (A.left <= 0) { A.on = false; dropAny(Fx, A.mk, A.tag); } }
  // the grove: trees grow, stand, and burst (or throw their fruit)
  for (const q of Fx.trees) { if (!q.on) continue; q.t += dt;
    if (!q.burst && q.t >= Gv.grow + Gv.fuse) { q.burst = true; dropAny(Fx, q.mk, q.tag); if (!q.fruit) { burst(Fx, 2, q.x, q.y, Gv.r, .5); w.shake?.(.06, .2); if (alive && hyp(p.x - q.x, p.y - q.y) <= Gv.r) hurt(e, w, "etGrove", 1, "etTreeBurst"); } }
    if (q.burst) { q.fade += dt; if (q.fade >= (q.fruit ? 1.6 : .4)) q.on = false; } }
  for (const f of Fx.fruit) { if (!f.on) continue; f.t += dt; if (f.t >= 0) f.fly = true;
    if (f.t >= Gv.flight) { f.on = false; dropAny(Fx, f.mk, f.tag); burst(Fx, 4, f.x1, f.y1, Gv.fruitR, .4); if (alive && hyp(p.x - f.x1, p.y - f.y1) <= Gv.fruitR) hurt(e, w, "etGrove", .55, "etFruit"); if (alive) launchSeeds(e, Fx, w, p, f.x1, f.y1); } }
  for (const q of Fx.seeds) { if (!q.on) continue; q.t += dt; if (!alive) { q.on = false; dropAny(Fx, q.mk, q.tag); continue; }
    if (q.t > Gv.seedLaunch) { const want = Math.atan2(p.y - q.y, p.x - q.x), da = wrap(want - q.a), st = Gv.seedTurn * dt; q.a = wrap(q.a + clamp(da, -st, st)); const sp = Gv.seedSpeed * dt; q.x += Math.cos(q.a) * sp; q.y += Math.sin(q.a) * sp; }
    const m = tellOf(Fx, q.mk, "seed", q.tag); if (m) { m.x = q.x; m.y = q.y; }
    const near = hyp(p.x - q.x, p.y - q.y) <= Gv.seedR;
    if (near || q.t >= Gv.seedLaunch + Gv.seedLife) { q.on = false; dropAny(Fx, q.mk, q.tag); burst(Fx, 5, q.x, q.y, Gv.seedR, .3); if (near) hurt(e, w, "etGrove", .24, "etSeed"); } }
  // the tangles: grow after her, stand as walls, wither
  for (const q of Fx.tangles) { if (!q.on) continue;
    if (q.state === 0) { if (alive) growTangle(e, Fx, q, w, p, dt); else stopTangle(e, Fx, q); }
    else if (q.state === 1) { q.t += dt; q.left -= dt; if (q.left <= 0 && !q.det) { q.state = 2; q.wither = 0; } }
    else { q.wither += dt / U.tangle.wither; if (q.wither >= 1) q.on = false; } }
  // the cage: rising (marked), shut (tendrils, a wall), withering
  const c = Fx.cage; if (c.on) { const C = U.cage; c.t += dt;
    if (c.state === 0) { c.left -= dt; if (c.left <= 0) { c.state = 1; c.left = C.stand; dropAny(Fx, c.mk, c.tag); const d = alive ? hyp(p.x - c.x, p.y - c.y) : Infinity; c.inside = d < C.r0;
        burst(Fx, 7, c.x, c.y, C.r, .45); w.shake?.(.08, .25);
        if (alive && d >= C.r0 && d <= C.r) hurt(e, w, "etCage", 1); // caught in the wall as it shut
        if (c.inside) { w.say?.(ELDER_TEXT.caged); c.tleft = C.lead; c.hits = 0; const base = frac(`${e.id}:et:td:${Math.floor(Fx.clock * 10)}`) * Math.PI;
          for (let i = 0; i < c.td.length; i++) { const t = c.td[i], a = base + i * Math.PI / c.td.length; t.on = true; t.a = a; t.x = p.x; t.y = p.y; t.mk = tell(Fx, "tendril", t.x - Math.cos(a) * C.r0, t.y - Math.sin(a) * C.r0, C.lead, a, 0, geo(0, 0, C.r0 * 2, 0, C.half)); t.tag = Fx.tag; } } } }
    else if (c.state === 1) { if (c.tleft > 0) { c.tleft -= dt; if (c.tleft <= 0) for (const t of c.td) { if (!t.on) continue; t.on = false; dropAny(Fx, t.mk, t.tag);
          if (alive && c.hits < C.hits && segDist(p.x, p.y, t.x - Math.cos(t.a) * C.r0, t.y - Math.sin(t.a) * C.r0, t.x + Math.cos(t.a) * C.r0, t.y + Math.sin(t.a) * C.r0) <= C.half) { c.hits++; hurt(e, w, "etCage", 1, "etTendril"); } } }
      c.left -= dt; if (c.left <= 0 && !c.det) { c.state = 2; c.wither = 0; } }
    else { c.wither += dt / C.wither; if (c.wither >= 1) c.on = false; } }
  // the detonation's blasts along the roots
  for (const b of Fx.blasts) { if (!b.on) continue; b.left -= dt; b.t += dt;
    if (b.left <= 0) { b.on = false; dropAny(Fx, b.mk, b.tag); burst(Fx, 3, b.x, b.y, b.r, .35);
      if (alive && Fx.det.hit !== b.seq && hyp(p.x - b.x, p.y - b.y) <= b.r) { Fx.det.hit = b.seq; hurt(e, w, "etDetonate", 1, "etBlast"); }
      if (b.last) { if (b.src === -2) { c.on = false; c.det = false; } else if (b.src >= 0 && Fx.tangles[b.src]) { const q = Fx.tangles[b.src]; q.on = false; q.det = false; } w.shake?.(.1, .25); } } }
  // the season over the field; spring's trees
  tickSeason(e, Fx, w, p, dt, alive);
  for (const q of Fx.bloom) { if (!q.on) continue; q.t += dt; if (q.fade > 0) { q.fade += dt; if (q.fade >= 1.2) q.on = false; } }
  for (const q of Fx.frost) if (q.on) q.t += dt;
}

// Its body as the art reads it: is it in the middle of a move, and which.
export const elderBusy = (e) => !!e && isElderthorn(e) && !!e.etRun?.move;
