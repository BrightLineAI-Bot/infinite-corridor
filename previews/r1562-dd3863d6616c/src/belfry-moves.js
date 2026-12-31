// The Wandering Belfry's runtime (belfry.ts holds every number). It runs its own frame (belfryFrame, called by monster-pack.ts
// updatePackMonster before the shared brain, which it never uses): its walk and gait, its parts (part-break.ts: which part each blow it
// took went to, the breaks, the limp), the Kneeling Tower, its moves and its pools. Every blow is marked first: the toll's ring, the
// stones' spots, the stamp's shadow, the choir's lanes, the flail's band; the inhale's open door.
//
// Bounded for the phone: its pools are made once on the creature (e.belFx, BELFRY_CAPS: 3 toll rings, 6 masonry blocks, 5 bolts, marks,
// bursts); a move's working record (e.belRun.d) is made once and reused; nothing is allocated per frame. Every choice is hashed from its
// id and its move count: no Math.random. A reload resumes no move (resetBelfryRuntime): it walks again; its rings, bolts and stones go;
// its parts (e.parts) are kept, and the Kneeling Tower is read from its health and its broken legs, so it is the same after a load.
//
// The pose contract the art reads (belfry-rig.ts; never timing): e.belYaw (its heading), e.belGait (the gait's cycles), e.belWalk (0..1),
// e.belKneel (0..1) and e.belKneelLeg, e.belBroken (part-break.js?v=r1562-dd3863d6616c's mask: legs 0..3, the yoke 4), e.belExposed (the leg under strain,
// -1 none) and e.belExposeK (0..1 its glow coming up), e.belStampLeg / e.belStampK (0..1 its
// lift) / e.belStampReach (0..1) / e.belStampX / e.belStampY, e.belSwing (the bell's pendulum angle), e.belLoose (0..1 the bell torn
// loose) with e.belFlailA / e.belFlailR, e.belDoor (0..1), e.belGlow (0..1 the windows), e.belShake (0..1), e.belMove, e.belHolding.
import { ensureTells, layTell, tickTells, clearTells, beastWindup } from "./beast-tells.js?v=r1562-dd3863d6616c";
import { hashSeed } from "./random.js?v=r1562-dd3863d6616c";
import { BELFRY, BELFRY_ATTACKS, BELFRY_CAPS, BELFRY_WEIGHTS, BELFRY_MOVES, BELFRY_PARTS, BELFRY_YOKE, isBelfry } from "./belfry.js?v=r1562-dd3863d6616c";
import { partsOf, partStruck, brokenPartStruck, partDamage, partBroken, partAt } from "./part-break.js?v=r1562-dd3863d6616c";

const TAU = Math.PI * 2, U = BELFRY, A_ = (id) => BELFRY_ATTACKS[id];
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
const ease = (v, to, k) => (Number(v) || 0) + (to - (Number(v) || 0)) * Math.min(1, k);
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
let K = null; // monster-pack.ts hands over its helpers once (damageOf, windupScale)
export function installBelfryKit(kit) { K = kit; }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const BEL_FX_VERSION = 1;
function poolOf(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshRing = () => ({ on: false, x: 0, y: 0, t: 0, arming: 0, life: 0, radius: 0, ring: 0, hit: false, top: 0 });
const freshStone = () => ({ on: false, rest: false, x: 0, y: 0, t: 0, at: 0, left: 0, hit: false, n: 0, seq: 0 });
const freshBolt = () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, t: 0 });
const freshBurst = () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, total: 0 });
export function belfryPools(e) {
  if (e.belFx && e.belFx.v === BEL_FX_VERSION && Array.isArray(e.belFx.stones)) { ensureTells(e.belFx, "belfry"); return e.belFx; } // a saved pool of older marks is made again (beast-tells.ts)
  const C = BELFRY_CAPS;
  e.belFx = { v: BEL_FX_VERSION, clock: 0, laid: 0, rings: poolOf(C.rings, freshRing), stones: poolOf(C.stones, freshStone), bolts: poolOf(C.bolts, freshBolt), marks: null, bursts: poolOf(C.bursts, freshBurst) }; ensureTells(e.belFx, "belfry");
  return e.belFx;
}
const takeIndex = (list) => { for (let i = 0; i < list.length; i++) if (!list[i].on) return i; return -1; };
export function belfryLive(e, kind) { const L = e?.belFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on) n++; return n; }
function burst(Fx, kind, x, y, r, total) { const i = takeIndex(Fx.bursts); if (i < 0) return; const q = Fx.bursts[i]; q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; }
// Its warnings are beast tells (beast-tells.ts: BEAST_TELL_KINDS.belfry gives each kind's shape and severity; the geometry is the hit's).
const mark = (Fx, kind, x, y, o) => layTell(Fx.marks, "belfry", kind, x, y, o);
const STONE_TELLS = Object.freeze(["stone"]); // a falling stone's tell outlives the move that dropped it (it lands on its own clock)
function clearMarks(e) { const Fx = e.belFx; if (Fx) clearTells(Fx.marks, STONE_TELLS); }
export function clearBelfryPools(e) { const Fx = e.belFx; if (!Fx) return; for (const k of ["rings", "stones", "bolts", "marks", "bursts"]) for (const q of Fx[k]) q.on = false; }

// ---------------------------------------------------------------- the pose contract's rest; the run record; a reload
export const belfryPoseDefaults = () => ({ belYaw: Math.PI / 2, belGait: 0, belWalk: 0, belKneel: 0, belKneelLeg: 0, belBroken: 0, belExposed: -1, belExposeK: 0, belStampLeg: -1, belStampK: 0, belStampReach: 0, belStampX: 0, belStampY: 0,
  belSwing: 0, belLoose: 0, belFlailA: 0, belFlailR: 2.6, belDoor: 0, belGlow: 0, belShake: 0, belMove: null, belHolding: false, belGrabLeft: 0, belMash: 0, belHerAir: false });
const freshRun = () => ({ v: 1, move: null, phase: null, mt: 0, total: 0, seq: 0, cd: {}, gap: U.first, last: null, fight: 0, stagger: 0, kneel: false, hpLast: NaN, broke: 0, exp: -2, expT: 0, expN: 0,
  d: { tx: 0, ty: 0, a: 0, dir: 1, prev: 0, k: 0, n: 0, hit: false, ring: -1, leg: -1, caught: false, tolls: 0, next: 0, swung: false } });
export function belfryRunOf(e) { if (!e.belRun || e.belRun.v !== 1 || !e.belRun.d) e.belRun = freshRun(); return e.belRun; }
// A reload (monster-pack.ts resetPackRuntime): no move resumes (a hold is let go: game.js?v=r1562-dd3863d6616c's own hold ends with the load); its rings,
// bolts, marks and stones go; its parts and its health are kept, so its breaks and the Kneeling Tower stand as they were.
export function resetBelfryRuntime(e) {
  const r = belfryRunOf(e); if (r.move) endMove(e, r, null); r.stagger = 0; r.gap = Math.max(r.gap, U.first); r.hpLast = Number(e.hp) || 0; clearBelfryPools(e);
  Object.assign(e, { belStampLeg: -1, belStampK: 0, belStampReach: 0, belDoor: 0, belGlow: 0, belShake: 0, belMove: null, belHolding: false, belGrabLeft: 0, belMash: 0 });
  if (!Number.isFinite(e.belYaw)) e.belYaw = Math.PI / 2; return e;
}

// ---------------------------------------------------------------- damage and pacing
export function belfryDmg(e, id, share = 1) { return Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (A_(id)?.damage ?? 1)) * share)); }
const windup = (e, s, id) => beastWindup(A_(id).windup * Math.max(1, Number(K?.windupScale?.(s, e)) || 1)); // never under the world-beast floor (beast-tells.ts)
function hurt(e, w, id, opts = null) { const p = w.player; if (!(p.hp > 0)) return false; return !!w.hurt(e, belfryDmg(e, id), opts || { source: id }); }

// ---------------------------------------------------------------- the leg under strain (only it takes part damage)
// The next exposed leg: an unbroken leg other than the one exposed now, hashed from its id and how many times the strain has moved (so
// a load, or the same fight again, picks the same); the one exposed now if it is the last unbroken; -1 when every leg is broken.
const LEGS = new Int8Array(4);
export function exposeNext(e, r) {
  const mask = Number(e.parts?.mask) || 0, cur = Number.isInteger(r.exp) ? r.exp : -1; let n = 0;
  for (let i = 0; i < 4; i++) if (!(mask & (1 << i)) && i !== cur) LEGS[n++] = i;
  r.exp = n ? LEGS[hashSeed(`${e.id}:bel:expose:${Number(r.expN) || 0}`) % n] : cur >= 0 && !(mask & (1 << cur)) ? cur : -1;
  r.expN = (Number(r.expN) || 0) + 1; r.expT = U.expose.every; return r.exp;
}
// The parts that can take a blow now: the exposed leg and the yoke (part-break.ts partStruck's `open`).
export const belfryOpenParts = (r) => (Number.isInteger(r?.exp) && r.exp >= 0 ? 1 << r.exp : 0) | (1 << BELFRY_YOKE);

// ---------------------------------------------------------------- where it stands; walking
const size = (w) => Number(w.width) || U.walk.size;
const lo = () => U.walk.inset, hi = (w) => size(w) - 1 - U.walk.inset;
const PT = { x: 0, y: 0 }, DOOR = { x: 0, y: 0 };
// Its walk: it turns toward (tx, ty) at its turn rate and walks along its heading (only once it roughly faces it), over ground the world
// lets it (w.move), the gait advancing with each tile walked. A broken leg slows it and turns it toward that side (the limp).
function walkTo(e, r, w, tx, ty, speed, dt) {
  tx = clamp(tx, lo(), hi(w)); ty = clamp(ty, lo(), hi(w)); const dx = tx - e.x, dy = ty - e.y, m = hyp(dx, dy); if (m < .15) { e.belWalk = ease(e.belWalk, 0, dt * 3); return; }
  let limp = 0, veer = 0; for (let i = 0; i < 4; i++) if (partBroken(e, i)) { limp++; veer += BELFRY_PARTS.parts[i].side; }
  const want = Math.atan2(dy, dx) + Math.sign(veer) * U.breaks.veer * Math.min(1, limp), d = angDiff(want, e.belYaw), turn = U.walk.turn * dt;
  e.belYaw = (Number(e.belYaw) || 0) + clamp(d, -turn, turn);
  const go = Math.abs(d) < 1.1 ? Math.min(m, speed * Math.pow(U.breaks.limp, limp) * (r.kneel ? U.kneel.speed : 1) * dt) : 0;
  if (go > 0) { const sx = Math.cos(e.belYaw) * go, sy = Math.sin(e.belYaw) * go; let moved = w.move ? w.move(e, sx, sy) : (e.x += sx, e.y += sy, true);
    if (!moved && w.move) moved = w.move(e, sx, 0) || w.move(e, 0, sy);
    e.x = clamp(e.x, lo(), hi(w)); e.y = clamp(e.y, lo(), hi(w)); if (moved) e.belGait = ((Number(e.belGait) || 0) + go * (1 - .25) / U.gait.stride) % 4096; }
  e.belWalk = ease(e.belWalk, go > 0 ? 1 : 0, dt * 4); if (Math.abs(Math.cos(e.belYaw)) > .1) e.facingX = Math.cos(e.belYaw) >= 0 ? 1 : -1;
}

// ---------------------------------------------------------------- her footing: high on a fallen stone, or in a jump
export function onStone(e, x, y) { const Fx = e?.belFx; if (!Fx) return false; for (const q of Fx.stones) if (q.on && q.rest && Math.abs(x - q.x) <= U.breaks.high && Math.abs(y - q.y) <= U.breaks.high) return true; return false; }
const herHigh = (e, p) => !!e.belHerAir || onStone(e, p.x, p.y);

// ---------------------------------------------------------------- every frame
// True when its frame is spent (always, but for a retreat with somewhere to go: then monster-pack.js?v=r1562-dd3863d6616c's fleeStep carries it home).
export function belfryFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const Fx = belfryPools(e), r = belfryRunOf(e); Fx.clock += dt;
  if (!Number.isFinite(e.belYaw)) Object.assign(e, belfryPoseDefaults());
  if (!(Number(e.bodyRadius) >= U.radius)) e.bodyRadius = U.radius;
  partsOf(e, BELFRY_PARTS);
  tickPools(e, Fx, w, dt);
  if (e.dead) { if (r.move) endMove(e, r, w); letGo(e, w); clearMarks(e); e.belKneel = ease(e.belKneel, 1, dt * 1.5); e.belWalk = 0; e.belGlow = Math.max(0, (Number(e.belGlow) || 0) - dt); e.belLoose = ease(e.belLoose, 1, dt); e.belFlailR = ease(e.belFlailR, 2.2, dt); return true; }
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // stone does not flinch: only a break staggers it
  // the parts: the health it lost since the last frame went to the part she struck (part-break.ts)
  if (!Number.isInteger(r.exp) || r.exp < -1 || (r.exp >= 0 && partBroken(e, r.exp) && !(r.expT > 0))) exposeNext(e, r); // the first, or one broken while it was away
  let hp = Number(e.hp) || 0; if (!Number.isFinite(r.hpLast)) r.hpLast = hp;
  if (hp < r.hpLast && r.hpLast > 0) { const p = w.player, yaw = Number(e.belYaw) || 0, high = herHigh(e, p), br = Number(e.bodyRadius) || U.radius; PT.x = p.x; PT.y = p.y; const struck = partStruck(BELFRY_PARTS, e, e.x, e.y, yaw, PT, high, br, belfryOpenParts(r));
    if (struck === -1 && hp > 1 && brokenPartStruck(BELFRY_PARTS, e, e.x, e.y, yaw, PT, high, br) >= 0) { hp = Math.max(1, Math.round(hp - (r.hpLast - hp) * (U.breaks.taken - 1))); e.hp = hp; } // a blow at a stilt: it takes more
    const broke = partDamage(BELFRY_PARTS, e, r.hpLast - hp, struck); if (broke) onBreak(e, r, w, Fx, broke); }
  r.hpLast = hp; e.belBroken = Number(e.parts?.mask) || 0;
  // the strain moves on: after `every` s, or `after` s past a break
  if (!e.dead && e.aggro) { r.expT = (Number(r.expT) || 0) - dt; if (r.expT <= 0) { const after = r.exp >= 0 && partBroken(e, r.exp); if (exposeNext(e, r) >= 0 && after) w.say?.(U.text.expose); } }
  { const x = Number.isInteger(r.exp) && r.exp >= 0 && !partBroken(e, r.exp) ? r.exp : -1; if (x !== e.belExposed) { e.belExposed = x; e.belExposeK = 0; } e.belExposeK = ease(e.belExposeK, x >= 0 ? 1 : 0, dt * 3); }
  // the Kneeling Tower: from half health (read from its health, so a load or a pursuit is in the same phase); broken legs never kneel it
  const share = e.maxHp > 0 ? clamp(hp / e.maxHp, 0, 1) : 1;
  if (!r.kneel && share <= U.kneel.at) { r.kneel = true; let kl = 0; for (let i = 0; i < 4; i++) if (!partBroken(e, i)) { kl = i; break; } e.belKneelLeg = kl;
    if (r.fight > 0) { if (r.move) endMove(e, r, w); r.stagger = Math.max(r.stagger, U.kneel.stagger); burst(Fx, 3, e.x, e.y, U.radius * 1.6, .9); w.shake?.(.16, .6); w.say?.(U.text.kneel); } }
  e.belKneel = ease(e.belKneel, r.kneel ? 1 : 0, dt * 1.2); e.belLoose = ease(e.belLoose, r.kneel ? 1 : 0, dt * 1.5);
  if (e.fleeTo || e.retreating) { if (r.move) endMove(e, r, w); letGo(e, w); r.stagger = 0; e.belDoor = ease(e.belDoor, 0, dt * 3); e.belGlow = ease(e.belGlow, .3, dt); e.belWalk = ease(e.belWalk, 1, dt * 3); e.belGait = ((Number(e.belGait) || 0) + dt * .6) % 4096; idleBell(e, r, dt, Fx.clock); return !e.fleeTo; }
  const T = w.player, roused = wake(e, w);
  { const bx = T.x - e.x, by = T.y - e.y; e.belOver = by < .8 && by > -7.5 && Math.abs(bx) < 2.4 ? ease(e.belOver, 1, dt * 4) : ease(e.belOver, 0, dt * 4); } // presentation: she is behind the tower (both views draw it see-through)
  if (roused) { r.fight += dt; for (const id in r.cd) if (r.cd[id] > 0) r.cd[id] = Math.max(0, r.cd[id] - dt); }
  if (r.stagger > 0) { r.stagger -= dt; e.belShake = ease(e.belShake, 1, dt * 6); e.belWalk = ease(e.belWalk, 0, dt * 4); e.belStampK = ease(e.belStampK, 0, dt * 5); e.belStampReach = ease(e.belStampReach, 0, dt * 4); }
  else { e.belShake = ease(e.belShake, 0, dt * 4);
    if (r.move) runMove(e, r, s, w, T, dt);
    else {
      const d = hyp(T.x - e.x, T.y - e.y);
      if (roused && d > U.walk.standoff) walkTo(e, r, w, T.x, T.y, U.walk.speed, dt); else if (!roused) walkTo(e, r, w, e.x, e.y, 0, dt); else { e.belWalk = ease(e.belWalk, 0, dt * 3); const want = Math.atan2(T.y - e.y, T.x - e.x), dd = angDiff(want, e.belYaw); e.belYaw += clamp(dd, -U.walk.turn * dt, U.walk.turn * dt); }
      e.belStampK = ease(e.belStampK, 0, dt * 5); e.belStampReach = ease(e.belStampReach, 0, dt * 4); e.belDoor = ease(e.belDoor, 0, dt * 3); e.belGlow = ease(e.belGlow, .35, dt * 2);
      if (roused) { r.gap = Math.max(0, r.gap - dt); if (r.gap <= 0) pickMove(e, r, s, w, T); }
    } }
  if (r.move !== "belToll") idleBell(e, r, dt, Fx.clock);
  e.belMove = r.move; return true;
}
// The bell at rest: a slow pendulum in its cage; loose (kneeling), it hangs out on its chain beside the tower, swaying.
function idleBell(e, r, dt, clock) {
  e.belSwing = ease(e.belSwing, Math.sin(clock * 1.3) * .12 * (e.belWalk || .3), dt * 3);
  if (r.move !== "belFlail") { e.belFlailR = ease(e.belFlailR, 2.6, dt * 2); e.belFlailA = (Number(e.belYaw) || 0) + Math.PI * .5 + Math.sin(clock * .9) * .35; }
}
function wake(e, w) { if (!e.aggro && w.player.hp > 0 && hyp(w.player.x - e.x, w.player.y - e.y) <= U.walk.sight) e.aggro = true; return !!e.aggro; }
// A part broke (`broke` its bits): a leg makes it flinch (a short window), sets it on a stilt and moves the strain on; the yoke silences its bell.
function onBreak(e, r, w, Fx, broke) {
  for (let i = 0; i < BELFRY_PARTS.parts.length; i++) { if (!(broke & (1 << i))) continue; partAt(BELFRY_PARTS, i, e.x, e.y, Number(e.belYaw) || 0, PT); burst(Fx, 2, PT.x, PT.y, 1.4, .8);
    if (i === BELFRY_YOKE) { w.say?.(U.text.yoke); if (r.move === "belToll") endMove(e, r, w); }
    else { w.say?.(U.text.leg); if (r.move) endMove(e, r, w); r.stagger = Math.max(r.stagger, U.breaks.stagger); r.expT = Math.min(Number(r.expT) || 0, U.expose.after); w.shake?.(.14, .45); } }
}

// ---------------------------------------------------------------- choosing a move
// The Nave Stamp's leg: the unbroken leg on her side (left or right of its heading) nearest her; none when both on her side are broken.
export function stampLeg(e, T) {
  const yaw = Number(e.belYaw) || 0, side = (-Math.sin(yaw) * (T.x - e.x) + Math.cos(yaw) * (T.y - e.y)) >= 0 ? 1 : -1; let best = -1, bd = Infinity;
  for (let i = 0; i < 4; i++) { if (BELFRY_PARTS.parts[i].side !== side || partBroken(e, i)) continue; partAt(BELFRY_PARTS, i, e.x, e.y, yaw, PT); const m = hyp(T.x - PT.x, T.y - PT.y); if (m < bd) { bd = m; best = i; } }
  return best;
}
export function moveAllowed(e, r, id, T) {
  if (id === "belToll") return !r.kneel && !partBroken(e, BELFRY_YOKE);
  if (id === "belFlail") return r.kneel;
  if (id === "belStamp") return stampLeg(e, T) >= 0;
  return true;
}
const READY = new Array(BELFRY_MOVES.length);
function pickMove(e, r, s, w, T) {
  let n = 0, sum = 0; const d = hyp(T.x - e.x, T.y - e.y);
  for (const id of BELFRY_MOVES) { if ((r.cd[id] || 0) > 0) continue; const a = A_(id); if (d < a.range[0] || d > a.range[1]) continue; if (e.packAttacks && !e.packAttacks.includes(id)) continue; if (!moveAllowed(e, r, id, T)) continue; READY[n++] = id; }
  if (!n) { r.gap = .3; return false; }
  for (let i = 0; i < n; i++) if (READY[i] !== r.last || n === 1) sum += BELFRY_WEIGHTS[READY[i]] || 1;
  let k = frac(`${e.id}:bel:pick:${r.seq}`) * sum, id = READY[0];
  for (let i = 0; i < n; i++) { if (READY[i] === r.last && n > 1) continue; k -= BELFRY_WEIGHTS[READY[i]] || 1; if (k < 0) { id = READY[i]; break; } }
  startMove(e, r, s, w, T, id); return true;
}
function startMove(e, r, s, w, T, id) {
  r.move = id; r.phase = "windup"; r.mt = r.total = windup(e, s, id); r.seq++; r.last = id;
  const d = r.d; d.k = 0; d.n = 0; d.hit = false; d.ring = -1; d.leg = -1; d.caught = false; d.tolls = 0; d.next = 0; d.swung = false; d.tx = T.x; d.ty = T.y;
  START[id](e, r, w, T, d);
}
function toPhase(r, phase, t) { r.phase = phase; r.mt = t; r.total = t; }
function endMove(e, r, w) {
  const id = r.move; clearMarks(e); if (e.belHolding) letGo(e, w); r.move = null; r.phase = null; e.belStampLeg = -1;
  if (id) { r.cd[id] = A_(id).cooldown * (id === "belMasonry" && r.kneel ? U.kneel.masonry : 1); r.gap = U.gap; }
}
function runMove(e, r, s, w, T, dt) { r.mt -= dt; RUN[r.move](e, r, w, T, r.d, dt); if (r.move && r.phase === "recover" && r.mt <= 0) endMove(e, r, w); }

// ---------------------------------------------------------------- the moves
const START = {
  belToll(e, r, w, T, d) { const Fx = belfryPools(e); d.ring = mark(Fx, "toll", e.x, e.y, { r: U.toll.radius + U.toll.band, warn: r.total }); w.say?.(U.text.toll); }, // its rings roll out to `radius`, striking `band` either side
  belMasonry(e, r, w, T, d) { const Fx = belfryPools(e), M = U.masonry, v = w.playerVelocity, sp = v ? hyp(v.x, v.y) : 0;
    let ax = sp > .5 ? v.x / sp : T.x - e.x, ay = sp > .5 ? v.y / sp : T.y - e.y; const am = hyp(ax, ay) || 1; ax /= am; ay /= am;
    const n = M.min + hashSeed(`${e.id}:bel:stones:${r.seq}`) % (M.more + 1);
    for (let i = 0; i < n; i++) { const side = (frac(`${e.id}:bel:side:${r.seq}:${i}`) - .5) * 2 * M.side * (i ? 1 : 0), x = clamp(T.x + ax * M.spacing * i - ay * side, 1, size(w) - 2), y = clamp(T.y + ay * M.spacing * i + ax * side, 1, size(w) - 2);
      let j = takeIndex(Fx.stones); if (j < 0) { let old = -1, oldLeft = Infinity; for (let k = 0; k < Fx.stones.length; k++) { const q = Fx.stones[k]; if (q.rest && q.left < oldLeft) { oldLeft = q.left; old = k; } } j = old; } if (j < 0) break;
      const q = Fx.stones[j]; q.on = true; q.rest = false; q.x = x; q.y = y; q.t = 0; q.at = r.total + M.warn + M.step * i; q.left = M.stay; q.hit = false; q.n = i; q.seq = ++Fx.laid; d.n++;
      mark(Fx, "stone", x, y, { r: M.radius, warn: q.at, n: q.seq }); } }, // its spot, until it lands
  belStamp(e, r, w, T, d) { const Fx = belfryPools(e); d.leg = stampLeg(e, T); e.belStampLeg = d.leg; e.belStampX = T.x + .5; e.belStampY = T.y + .5; d.ring = mark(Fx, "shadow", T.x, T.y, { r: U.stamp.radius, warn: r.total }); },
  belChoir(e, r, w, T, d) { const Fx = belfryPools(e), C = U.choir; d.a = Math.atan2(T.y - e.y, T.x - e.x);
    for (let i = 0; i < C.bolts; i++) mark(Fx, "lane", e.x, e.y, { a: d.a + C.fan * (i / (C.bolts - 1) - .5), from: U.radius * .6, len: U.radius * .6 + C.range, half: C.radius, warn: r.total }); }, // each bolt's flight, its width
  belInhale(e, r, w, T, d) { const Fx = belfryPools(e); door(e); d.ring = mark(Fx, "inhale", DOOR.x, DOOR.y, { r: U.inhale.reach, warn: r.total }); mark(Fx, "door", DOOR.x, DOOR.y, { r: U.inhale.catch, warn: r.total }); }, // the pull's reach, and the door-mouth that catches
  belFlail(e, r, w, T, d) { const Fx = belfryPools(e); d.dir = frac(`${e.id}:bel:flail:${r.seq}`) < .5 ? 1 : -1; d.a = Math.atan2(T.y - e.y, T.x - e.x) + Math.PI; d.prev = d.a;
    d.ring = mark(Fx, "flail", e.x, e.y, { r: U.flail.radius, r0: U.flail.duck, warn: r.total }); },
};
const RUN = {
  belToll(e, r, w, T, d, dt) { const a = A_("belToll"), Fx = belfryPools(e);
    if (r.phase === "windup") { const k = 1 - r.mt / (r.total || 1); e.belSwing = ease(e.belSwing, -.9 * Math.min(1, k * 1.4), dt * 8); walkTo(e, r, w, e.x, e.y, 0, dt);
      if (r.mt <= 0) { clearMarks(e); e.belSwing = .7; const top = Number(w.elevation?.(e.x, e.y)) || 0; let made = 0;
        for (const q of Fx.rings) { if (made >= U.toll.rings) break; q.on = true; q.x = e.x; q.y = e.y; q.t = 0; q.arming = made * U.toll.every; q.life = U.toll.life; q.radius = U.toll.radius; q.ring = 0; q.hit = false; q.top = top; made++; }
        w.shake?.(.06, .3); toPhase(r, "active", a.active); } return; }
    e.belSwing = ease(e.belSwing, Math.sin((r.total - r.mt) * 7) * .6 * (r.mt / (r.total || 1)), dt * 6);
    if (r.phase === "active" && r.mt <= 0) toPhase(r, "recover", a.recover);
  },
  belMasonry(e, r, w, T, d, dt) { const a = A_("belMasonry");
    if (r.phase === "windup") { e.belShake = ease(e.belShake, 1, dt * 8); walkTo(e, r, w, e.x, e.y, 0, dt); if (r.mt <= 0) toPhase(r, "active", a.active); return; }
    e.belShake = ease(e.belShake, 0, dt * 4); if (r.phase === "active" && r.mt <= 0) toPhase(r, "recover", a.recover);
  },
  belStamp(e, r, w, T, d, dt) { const a = A_("belStamp"), C = U.stamp, Fx = belfryPools(e), q = d.ring >= 0 ? Fx.marks[d.ring] : null;
    if (r.phase === "windup") { const k = 1 - r.mt / (r.total || 1);
      if (k < C.track) { d.tx = T.x; d.ty = T.y; if (q) { q.x = T.x; q.y = T.y; } e.belStampX = T.x + .5; e.belStampY = T.y + .5; }
      e.belStampReach = ease(e.belStampReach, 1, dt * 5); e.belStampK = k < .78 ? ease(e.belStampK, 1, dt * 6) : Math.max(0, 1 - (k - .78) / .22);
      if (r.mt <= 0) { e.belStampK = 0; if (q) q.on = false; burst(Fx, 0, d.tx, d.ty, C.radius * 1.3, .5); w.shake?.(.15, .3); const p = w.player; if (p.hp > 0 && hyp(p.x - d.tx, p.y - d.ty) <= C.radius) hurt(e, w, "belStamp"); toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
    e.belStampReach = ease(e.belStampReach, 0, dt * 3);
  },
  belChoir(e, r, w, T, d, dt) { const a = A_("belChoir"), C = U.choir, Fx = belfryPools(e);
    if (r.phase === "windup") { e.belGlow = ease(e.belGlow, 1, dt * 6); walkTo(e, r, w, e.x, e.y, 0, dt);
      if (r.mt <= 0) { clearMarks(e); for (let i = 0; i < C.bolts; i++) { const j = takeIndex(Fx.bolts); if (j < 0) break; const b = Fx.bolts[j], ang = d.a + C.fan * (i / (C.bolts - 1) - .5);
          b.on = true; b.x = e.x + Math.cos(ang) * U.radius * .6; b.y = e.y + Math.sin(ang) * U.radius * .6; b.vx = Math.cos(ang) * C.speed; b.vy = Math.sin(ang) * C.speed; b.life = C.range / C.speed; b.t = 0; }
        toPhase(r, "active", a.active); } return; }
    e.belGlow = ease(e.belGlow, .35, dt * 2); if (r.phase === "active" && r.mt <= 0) toPhase(r, "recover", a.recover);
  },
  belInhale(e, r, w, T, d, dt) { const a = A_("belInhale"), I = U.inhale, p = w.player; door(e); for (const q of belfryPools(e).marks) if (q.on && (q.kind === "inhale" || q.kind === "door")) { q.x = DOOR.x; q.y = DOOR.y; } // its tells keep to the door
    if (r.phase === "windup") { e.belDoor = ease(e.belDoor, 1, dt * 5); walkTo(e, r, w, e.x, e.y, 0, dt); if (r.mt <= 0) toPhase(r, "active", a.active); return; }
    if (r.phase === "active") { e.belDoor = 1;
      if (!d.caught) { w.pull?.(DOOR, I.pull * dt, I.reach);
        if (p.hp > 0 && hyp(p.x - DOOR.x, p.y - DOOR.y) <= I.catch && w.spinoHold?.(e, I.seconds + .3)) { d.caught = true; e.belHolding = true; e.belGrabLeft = I.seconds; e.belMash = 0; d.next = I.every * .5; clearMarks(e); w.say?.(U.text.caught); w.shake?.(.08, .2); toPhase(r, "hold", I.seconds + .5); }
        else if (r.mt <= 0) { clearMarks(e); toPhase(r, "recover", a.recover); } }
      return; }
    if (r.phase === "hold") { w.carry?.(DOOR.x, DOOR.y); const n = Math.max(0, Math.floor(Number(e.belMash) || 0)); e.belMash = 0; let left = Number(e.belGrabLeft) || 0;
      if (n > 0) left = Math.max(Math.min(left, I.floor), left - n * I.mash); left -= dt; e.belGrabLeft = left; d.next -= dt;
      if (d.next <= 0 && left > 0) { d.next = I.every; d.tolls++; e.belSwing = d.tolls % 2 ? .5 : -.5; hurt(e, w, "belInhale", { source: "belInhale", piercing: true, grab: true }); }
      if (left <= 0 || r.mt <= 0 || !(p.hp > 0)) { letGo(e, w, I.throw); w.say?.(U.text.freed); toPhase(r, "recover", a.recover); } return; }
    e.belDoor = ease(e.belDoor, 0, dt * 3);
  },
  belFlail(e, r, w, T, d, dt) { const a = A_("belFlail"), C = U.flail, p = w.player;
    if (r.phase === "windup") { const k = 1 - r.mt / (r.total || 1); e.belFlailR = ease(e.belFlailR, C.radius, dt * 4); e.belFlailA = d.a - d.dir * .6 * k; d.prev = d.a; walkTo(e, r, w, e.x, e.y, 0, dt); if (r.mt <= 0) { d.prev = d.a; toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { const k = clamp(1 - r.mt / (r.total || 1), 0, 1), ang = d.a + d.dir * TAU * k; e.belFlailA = ang; e.belFlailR = C.radius;
      if (!d.hit && p.hp > 0) { const dx = p.x - e.x, dy = p.y - e.y, rr = hyp(dx, dy), b = Math.atan2(dy, dx), swept = angDiff(b, d.prev) * d.dir >= 0 && angDiff(ang, b) * d.dir >= 0 && Math.abs(angDiff(ang, d.prev)) < Math.PI;
        if (swept && rr > C.duck && rr <= C.radius + C.pad) { d.hit = true; hurt(e, w, "belFlail"); } }
      d.prev = ang; if (r.mt <= 0) { clearMarks(e); toPhase(r, "recover", a.recover); } return; }
    e.belFlailR = ease(e.belFlailR, 2.6, dt * 2);
  },
};
// The door's point (tiles, as her x / y): the nave's front face, at its heading.
function door(e) { const yaw = Number(e.belYaw) || 0, f = U.radius * .82; DOOR.x = e.x + Math.cos(yaw) * f; DOOR.y = e.y + Math.sin(yaw) * f; return DOOR; }
export function belfryDoor(e) { door(e); return DOOR; }
// The Bell Chamber lets her go: thrown out of the door along its heading.
function letGo(e, w, push = 0) {
  if (!e.belHolding) return; e.belHolding = false; e.belGrabLeft = 0; e.belMash = 0; w?.release?.(e);
  if (push > 0 && w?.player?.hp > 0) { const yaw = Number(e.belYaw) || 0; w.throwPlayer?.(e, { x: Math.cos(yaw), y: Math.sin(yaw) }, push); }
}

// ---------------------------------------------------------------- the pools each frame: rings roll, stones fall and stand, bolts fly
function tickPools(e, Fx, w, dt) {
  const p = w.player, alive = !e.dead && !!p, T = U.toll, M = U.masonry, C = U.choir;
  for (const q of Fx.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  tickTells(Fx.marks, "belfry", dt); // a stray tell never lingers
  for (const q of Fx.rings) { if (!q.on) continue; q.t += dt; if (q.t < q.arming) continue; const k = (q.t - q.arming) / (q.life || 1); if (k >= 1) { q.on = false; continue; } q.ring = q.radius * k;
    if (alive && !q.hit && p.hp > 0 && Math.abs(hyp(p.x - q.x, p.y - q.y) - q.ring) < T.band && (Number(w.elevation?.(p.x, p.y)) || 0) <= q.top + T.above && !onStone(e, p.x, p.y)) { q.hit = true; hurt(e, w, "belToll", { source: "belToll", jumpable: true }); } }
  for (const q of Fx.stones) { if (!q.on) continue; q.t += dt;
    if (!q.rest) { if (q.t >= q.at) { q.rest = true; for (const m of Fx.marks) if (m.on && m.kind === "stone" && m.n === q.seq) m.on = false; burst(Fx, 1, q.x, q.y, M.radius * 1.4, .4); w.shake?.(.05, .12); if (alive && p.hp > 0 && hyp(p.x - q.x, p.y - q.y) <= M.radius) hurt(e, w, "belMasonry"); } }
    else { q.left -= dt; if (q.left <= 0) q.on = false; } }
  for (const b of Fx.bolts) { if (!b.on) continue; b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; if (b.t >= b.life) { b.on = false; continue; }
    const open = w.projectileOpen || w.tileOpen; if (open && !open(b.x + .5, b.y + .5)) { b.on = false; burst(Fx, 4, b.x, b.y, .5, .25); continue; }
    let blocked = false; for (const q of Fx.stones) if (q.on && q.rest && Math.abs(b.x - q.x) <= M.block && Math.abs(b.y - q.y) <= M.block) { blocked = true; break; } // its own fallen stones are cover
    if (blocked) { b.on = false; burst(Fx, 4, b.x, b.y, .5, .25); continue; }
    if (alive && p.hp > 0 && hyp(p.x - b.x, p.y - b.y) <= C.radius + .3) { b.on = false; hurt(e, w, "belChoir"); } }
}
export const belfryStones = (e) => e?.belFx?.stones || null;
export const belfryKneeling = (e) => !!e && isBelfry(e) && !!e.belRun?.kneel;
