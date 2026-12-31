// The Sidelong's runtime (sidelong.ts holds every number). It runs its own frame (sidelongFrame, called by monster-pack.ts
// updatePackMonster before the shared brain, which it never uses): the seen test, its glide round the band behind her, the caught clock,
// the shriek and the flight, Both Edges' false image, Footfall Mimic, its moves and its pools. Every blow is marked first: a reach's lane
// on the ground (and an arrow at the screen's edge, sidelong-render.ts), the grasp's band, the shriek's ring.
//
// The "weeping" mind, adapted to "stays unwatched" (monster-pack.ts BRAINS.weeping: "Moves only when unwatched"): unseen, it glides round
// her to the band behind her and reaches in; seen, it freezes, takes `taken.caught` times every blow, and starts nothing new. Bounded for
// the phone: its pools are made once on the creature (e.sdlFx, SIDELONG_CAPS: 6 marks, 8 bursts, 4 footfalls), its four arms are a fixed
// list (e.sdlArms), its false image two numbers on it; a move's working record (e.sdlRun.d) is made once and reused; nothing is allocated
// per frame. Every choice is hashed from its id and its move count: no Math.random. A reload resumes no move, hold, shriek or flight
// (resetSidelongRuntime): the caught clock is spent, Lights Out ends, and Both Edges is read from its health.
//
// The pose contract the art reads (sidelong-render.ts; never timing): e.sdlSeen (she sees it), e.sdlCaught (0..1 the caught clock),
// e.sdlFade (0..1 how much of it is there: a flight fades it), e.sdlStag (s it reels), e.sdlShriek (0..1 the ring's growth), e.sdlDark
// (0..1 Lights Out), e.sdlSnuff (0..1 its wind-up), e.sdlFake (0..1 the false image) at e.sdlFakeX / e.sdlFakeY (e.sdlFakeSeen: she sees it), e.sdlArms (each: on,
// mode 1 reach or 2 grasp, img 0 real or 1 false, root x / y, angle a, length len, extension k, grasp tip tx / ty), e.sdlHolding,
// e.sdlMove; the rework's e.sdlExposed (0..1 its body lying open), e.sdlExKind (1 Overreach: sprawled after its hands; 2 the Stoop: its
// head in the mud), e.sdlStoop (0..1 the Stoop's wind-up: it steps in and rears), e.sdlStoopX / e.sdlStoopY (where its head comes down),
// e.sdlFaceA / e.sdlFakeFaceA (which way each image faces, world angles). sidelong-rig.ts turns these into joints for both views.
import { ensureTells, layTell, tickTells, beastWindup } from "./beast-tells.js?v=r1564-e9b9287b87bd";
import { hashSeed } from "./random.js?v=r1564-e9b9287b87bd";
import { SIDELONG, SIDELONG_ATTACKS, SIDELONG_CAPS, SIDELONG_WEIGHTS, SIDELONG_CHOSEN, SIDELONG_ARM, SIDELONG_VIEW, isSidelong } from "./sidelong.js?v=r1564-e9b9287b87bd";

const TAU = Math.PI * 2, U = SIDELONG, A_ = (id) => SIDELONG_ATTACKS[id];
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
const ease = (v, to, k) => (Number(v) || 0) + (to - (Number(v) || 0)) * Math.min(1, k);
const wrap = (a) => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
let K = null; // monster-pack.ts hands over its helpers once (damageOf, windupScale)
export function installSidelongKit(kit) { K = kit; }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const SDL_FX_VERSION = 1;
function poolOf(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshBurst = () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, total: 0 });
const freshStep = () => ({ on: false, x: 0, y: 0, t: 0 });
const freshArm = () => ({ on: false, mode: 0, img: 0, x: 0, y: 0, a: 0, len: 0, k: 0, tx: 0, ty: 0, side: 1 });
export function sidelongPools(e) {
  if (e.sdlFx && e.sdlFx.v === SDL_FX_VERSION && Array.isArray(e.sdlFx.steps)) { if (!Array.isArray(e.sdlArms) || e.sdlArms.length !== SIDELONG_CAPS.arms) e.sdlArms = poolOf(SIDELONG_CAPS.arms, freshArm); ensureTells(e.sdlFx, "sidelong"); return e.sdlFx; } // a saved pool of older marks is made again (beast-tells.ts)
  const C = SIDELONG_CAPS; e.sdlFx = { v: SDL_FX_VERSION, clock: 0, marks: ensureTells({ marks: null }, "sidelong"), bursts: poolOf(C.bursts, freshBurst), steps: poolOf(C.steps, freshStep) };
  if (!Array.isArray(e.sdlArms) || e.sdlArms.length !== C.arms) e.sdlArms = poolOf(C.arms, freshArm);
  return e.sdlFx;
}
const takeIndex = (list) => { for (let i = 0; i < list.length; i++) if (!list[i].on) return i; return -1; };
export function sidelongLive(e, kind) { const L = kind === "arms" ? e?.sdlArms : e?.sdlFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on) n++; return n; }
function burst(Fx, kind, x, y, r, total) { const i = takeIndex(Fx.bursts); if (i < 0) return; const q = Fx.bursts[i]; q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; }
// Its warnings are beast tells (beast-tells.ts: BEAST_TELL_KINDS.sidelong gives each kind's shape and severity; the geometry is the hit's).
const mark = (Fx, kind, x, y, o) => layTell(Fx.marks, "sidelong", kind, x, y, o);
function clearMarks(e) { const Fx = e.sdlFx; if (Fx) for (const q of Fx.marks) q.on = false; }
export function clearSidelongPools(e) { const Fx = e.sdlFx; if (Fx) for (const k of ["marks", "bursts", "steps"]) for (const q of Fx[k]) q.on = false; if (Array.isArray(e.sdlArms)) for (const a of e.sdlArms) { a.on = false; a.k = 0; } }

// ---------------------------------------------------------------- the pose contract's rest; the run record; a reload
export const sidelongPoseDefaults = () => ({ sdlSeen: false, sdlCaught: 0, sdlFade: 1, sdlStag: 0, sdlShriek: 0, sdlDark: 0, sdlSnuff: 0, sdlFake: 0, sdlFakeX: 0, sdlFakeY: 0, sdlFakeSeen: false, sdlArms: null, sdlHolding: false, sdlMash: 0, sdlMove: null, sdlLookX: NaN, sdlLookY: NaN,
  sdlExposed: 0, sdlExKind: 0, sdlStoop: 0, sdlStoopX: 0, sdlStoopY: 0, sdlFaceA: NaN, sdlFakeFaceA: NaN });
const lane = (img) => ({ on: false, img, x: 0, y: 0, a: 0, len: 0, mark: -1, struck: false });
const RUN_V = 2; // 2: the rework (three lanes, the exposed body)
const freshRun = () => ({ v: RUN_V, ex: { left: 0, kind: 0, t: 0, fx: 0, fy: 0, tx: 0, ty: 0 }, move: null, phase: null, mt: 0, total: 0, seq: 0, cd: {}, gap: U.first, last: null, forced: null, againDone: false, fight: 0, side: 1, seenT: 0, hit: false, stag: 0, rest: 0,
  flee: 0, ft: 0, flights: 0, ambush: false, dark: 0, two: false, fake: { on: false, seenT: 0, again: 0 }, hpLast: NaN, stepAcc: 0, px: NaN, py: NaN, shriek: { on: false, t: 0, hit: false },
  hold: { on: false, left: 0 }, d: { hit: false, n: 0, cx: 0, cy: 0, a: 0, ux: 1, uy: 0, band: -1, lanes: [lane(0), lane(1), lane(0)] } });
export function sidelongRunOf(e) { if (!e.sdlRun || e.sdlRun.v !== RUN_V || !e.sdlRun.d || !e.sdlRun.fake || !e.sdlRun.hold || !e.sdlRun.ex) e.sdlRun = freshRun(); return e.sdlRun; }
// A reload (monster-pack.ts resetPackRuntime): no move, hold, shriek or flight resumes; its marks, arms, bursts and footfalls go; the
// caught clock is spent and Lights Out ends; Both Edges is read again from its health (the false image forms anew).
export function resetSidelongRuntime(e) {
  const r = sidelongRunOf(e); if (r.move) endMove(e, r, null); r.hold.on = false; r.shriek.on = false; r.flee = 0; r.ft = 0; r.seenT = 0; r.hit = false; r.stag = 0; r.rest = 0; r.dark = 0; r.forced = null; r.ambush = false;
  r.gap = Math.max(r.gap, U.first); r.hpLast = Number(e.hp) || 0; r.px = NaN; r.py = NaN; r.two = false; r.fake.on = false; r.fake.seenT = 0; r.fake.again = 0; r.ex.left = 0; r.ex.kind = 0; clearSidelongPools(e);
  Object.assign(e, { sdlSeen: false, sdlCaught: 0, sdlFade: 1, sdlStag: 0, sdlShriek: 0, sdlDark: 0, sdlSnuff: 0, sdlFake: 0, sdlHolding: false, sdlMash: 0, sdlMove: null, untargetable: false, foldTaken: U.taken.unseen, sdlExposed: 0, sdlExKind: 0, sdlStoop: 0 });
  return e;
}

// ---------------------------------------------------------------- damage and pacing
export function sidelongDmg(e, id, share = 1) { return Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (A_(id)?.damage ?? 1)) * share)); }
const windup = (e, s, id) => beastWindup(A_(id).windup * Math.max(1, Number(K?.windupScale?.(s, e)) || 1)); // never under the world-beast floor (beast-tells.ts)
function hurt(e, w, id, opts = null) { const p = w.player; if (!(p.hp > 0)) return false; return !!w.hurt(e, sidelongDmg(e, id), opts || { source: id }); }

// ---------------------------------------------------------------- the seen test
// Her look (a unit vector, into `out`): the game's (sidelong-hooks.ts writes e.sdlLookX / e.sdlLookY from save.lastAim each frame), else
// the pack world's cardinal facing.
const LOOK = { x: 0, y: 1 }, PT = { x: 0, y: 0 }, P2 = { x: 0, y: 0 };
export function lookOf(e, w, out = LOOK) {
  let x = Number(e.sdlLookX), y = Number(e.sdlLookY); if (!Number.isFinite(x) || !Number.isFinite(y) || x * x + y * y < 1e-6) { const f = w?.playerFacing; x = Number(f?.x) || 0; y = Number.isFinite(f?.y) ? f.y : 1; }
  const m = hyp(x, y) || 1; out.x = x / m; out.y = y / m; return out;
}
// Is (x, y) inside her view: within `range`, inside the cone (one dot product), and (when `w.los` is given) with a clear line to it.
export function seenAt(x, y, p, look, range = U.seen.range, w = null) {
  const dx = x - p.x, dy = y - p.y, d = hyp(dx, dy); if (d > range) return false; if (d < .05) return true;
  if ((dx * look.x + dy * look.y) / d < U.seen.cone) return false;
  if (w?.los) { PT.x = x; PT.y = y; if (!w.los(p, PT)) return false; }
  return true;
}
const seenRange = (r) => U.seen.range * (r.dark > 0 ? U.seen.dark : 1);

// ---------------------------------------------------------------- the band behind her
// Where an image at angle `a` round her, `rad` tiles out, stands (kept `inset` inside the section), into `out`.
function bandPoint(p, a, rad, W, H, out) { const lo = U.band.inset; out.x = clamp(p.x + Math.cos(a) * rad, lo, W - 1 - lo); out.y = clamp(p.y + Math.sin(a) * rad, lo, H - 1 - lo); return out; }
// The angle round her the image wants: behind her, `rear` to its side (Both Edges: `images.rear`, the false one mirrored).
function rearAngle(look, r, fake) { const F = Math.atan2(look.y, look.x), off = r.two ? U.images.rear : U.band.rear; return F + Math.PI + (fake ? -r.side : r.side) * off; }
// One image glides round her toward its rear angle and in or out toward the band, from where it stands (x, y), into `out`.
function glide(x, y, p, want, dt, W, H, out) {
  const dx = x - p.x, dy = y - p.y, rad0 = hyp(dx, dy) || U.band.far, a0 = Math.atan2(dy, dx), turn = U.band.turn * dt, da = wrap(want - a0);
  const a = a0 + clamp(da, -turn, turn), mid = (U.band.near + U.band.far) / 2, rad = clamp(ease(rad0, mid, U.band.ease * dt), U.band.near, U.band.far);
  return bandPoint(p, a, rad, W, H, out);
}

// ---------------------------------------------------------------- arms (sidelong-hooks.ts sidelongSwing; the art)
// The nearest arm lying out (extended) within `reach` of (x, y): its index, or -1. A reach's arm is the segment from its root along its
// angle; a grasp's, the two segments from its root out to its tip.
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, L = vx * vx + vy * vy || 1, t = clamp(((px - ax) * vx + (py - ay) * vy) / L, 0, 1); return hyp(px - ax - vx * t, py - ay - vy * t); }
export function armDistance(arm, x, y) {
  if (!arm?.on) return Infinity; const len = arm.len * arm.k;
  if (arm.mode === 2) return segDist(x, y, arm.x, arm.y, arm.tx, arm.ty);
  return segDist(x, y, arm.x, arm.y, arm.x + Math.cos(arm.a) * len, arm.y + Math.sin(arm.a) * len);
}
export function sidelongArmNear(e, x, y, reach = U.struck.reach) { const L = e?.sdlArms; if (!Array.isArray(L)) return -1; let best = -1, bd = reach; for (let i = 0; i < L.length; i++) { const a = L[i]; if (!a.on || a.k < .8 || a.img) continue; const d = armDistance(a, x, y); if (d <= bd) { bd = d; best = i; } } return best; }
// The false image struck (or seen too long): it bursts and forms again later. True when it burst.
export function sidelongFakeBurst(e, say = null) {
  const r = sidelongRunOf(e); if (!r.fake.on || e.dead) return false; r.fake.on = false; r.fake.seenT = 0; r.fake.again = U.images.again; const Fx = sidelongPools(e);
  burst(Fx, 2, Number(e.sdlFakeX) || 0, Number(e.sdlFakeY) || 0, 1.2, .5); for (const a of e.sdlArms) if (a.img === 1) { a.on = false; a.k = 0; } if (say) say(U.text.fake); return true;
}
export const sidelongFakeOn = (e) => !!e?.sdlRun?.fake?.on;

// ---------------------------------------------------------------- every frame
// True when its frame is spent (always, but for a retreat with somewhere to go: then monster-pack.js?v=r1564-e9b9287b87bd's fleeStep carries it home).
export function sidelongFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const Fx = sidelongPools(e), r = sidelongRunOf(e), p = w.player, W = Number(w.width) || 32, H = Number(w.height) || W; Fx.clock += dt;
  if (!Number.isFinite(e.sdlFade)) Object.assign(e, sidelongPoseDefaults(), { sdlArms: e.sdlArms });
  if (!(Number(e.bodyRadius) >= U.radius)) e.bodyRadius = U.radius;
  if (r.side !== 1 && r.side !== -1) r.side = frac(`${e.id}:sdl:side`) < .5 ? -1 : 1;
  tickPools(e, Fx, dt); tickArms(e, r, dt);
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // it reels only by its own rule (the caught stagger)
  if (e.dead || e.fleeTo || e.retreating) { r.ex.left = 0; r.ex.kind = 0; e.sdlExKind = 0; e.sdlExposed = ease(e.sdlExposed, 0, dt * 3); e.sdlStoop = 0; }
  if (e.dead) { if (r.move) endMove(e, r, w); letGo(e, r, w); r.shriek.on = false; clearMarks(e); r.fake.on = false; e.sdlFake = ease(e.sdlFake, 0, dt * 4); e.sdlSeen = true; e.sdlFade = 1; e.sdlDark = ease(e.sdlDark, 0, dt * 3); e.foldTaken = 1; e.untargetable = false; return true; }
  const look = lookOf(e, w), share = e.maxHp > 0 ? clamp((Number(e.hp) || 0) / e.maxHp, 0, 1) : 1;
  if (e.fleeTo || e.retreating) { if (r.move) endMove(e, r, w); letGo(e, r, w); r.shriek.on = false; clearMarks(e); r.fake.on = false; r.dark = 0; e.sdlFake = ease(e.sdlFake, 0, dt * 4); e.sdlDark = ease(e.sdlDark, 0, dt * 3);
    e.sdlSeen = false; e.sdlFade = ease(e.sdlFade, .25, dt * 2); e.foldTaken = U.taken.unseen; e.untargetable = false; e.sdlMove = null; return !e.fleeTo; }
  if (!e.aggro && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= U.wake) { e.aggro = true; r.px = p.x; r.py = p.y; }
  const roused = !!e.aggro;
  if (roused) { r.fight += dt; for (const id in r.cd) if (r.cd[id] > 0) r.cd[id] = Math.max(0, r.cd[id] - dt); }
  // Both Edges: from `images.at` of its health (read from its health, so a load or a pursuit is in the same phase)
  if (!r.two && share <= U.images.at) { r.two = true; r.fake.on = true; r.fake.seenT = 0; e.sdlFakeX = e.x; e.sdlFakeY = e.y;
    if (r.fight > 0) { if (r.move) endMove(e, r, w); r.gap = Math.max(r.gap, U.images.stagger); burst(Fx, 2, e.x, e.y, 1.6, .7); w.shake?.(.1, .4); w.say?.(U.text.two); } }
  if (r.two && !r.fake.on && r.fake.again > 0) { r.fake.again -= dt; if (r.fake.again <= 0 && !r.flee) { r.fake.on = true; r.fake.seenT = 0; e.sdlFakeX = e.x; e.sdlFakeY = e.y; } }
  if (r.dark > 0) r.dark = Math.max(0, r.dark - dt); e.sdlDark = ease(e.sdlDark, r.dark > 0 ? 1 : 0, dt * (r.dark > 0 ? 3 : 1.5));
  // seen? (not while it flies, nor before it wakes: then it stands where it was met)
  const range = seenRange(r), seen = roused && !r.flee && p.hp > 0 && seenAt(e.x, e.y, p, look, range, w);
  // lying open, or stooping: committed. Its seen clock waits (it cannot be caught out), and it reels from nothing.
  const committed = r.ex.left > 0 || r.move === "sdlStoop";
  if (r.ex.left > 0) tickExposed(e, r, w, dt);
  e.sdlExposed = ease(e.sdlExposed, r.ex.left > 0 ? 1 : 0, dt * (r.ex.left > 0 ? 8 : 3)); e.sdlExKind = r.ex.left > 0 ? r.ex.kind : e.sdlExposed > .05 ? e.sdlExKind : 0;
  // a blow on it while it is caught: the first of the catch makes it reel (a wind-up is broken off; the clock waits)
  const hp = Number(e.hp) || 0; if (!Number.isFinite(r.hpLast)) r.hpLast = hp;
  if (hp < r.hpLast && seen && !committed && !r.hit && !r.flee && !r.shriek.on && r.rest <= 0) { r.hit = true; r.stag = U.caught.stagger; if (r.move && r.phase === "windup") endMove(e, r, w); w.say?.(U.text.staggered); }
  r.hpLast = hp;
  if (r.stag > 0) r.stag = Math.max(0, r.stag - dt); if (r.rest > 0) r.rest = Math.max(0, r.rest - dt);
  // the caught clock; at its end the shriek, then the flight
  if (r.shriek.on) tickShriek(e, r, w, p, dt, look, W, H);
  else if (committed) r.seenT = 0;
  else if (seen && r.rest <= 0) { if (r.stag <= 0) r.seenT += dt; if (r.seenT >= U.caught.window) startShriek(e, r, w); }
  else if (!seen) { r.seenT = Math.max(0, r.seenT - U.caught.decay * dt); if (r.seenT <= 0) r.hit = false; }
  if (r.flee) tickFlee(e, r, w, p, dt, look, W, H);
  // the damage gate: caught three times over, unseen a fifth, in flight nothing (hit-cast-passives.ts vulnScale and game.js?v=r1564-e9b9287b87bd's melee path)
  e.foldTaken = r.flee ? U.taken.fleeing : seen ? (r.rest > 0 && !committed ? 1 : U.taken.caught) : r.ex.left > 0 ? U.taken.exposed : U.taken.unseen;
  e.untargetable = r.flee === 2; e.sdlSeen = seen; e.sdlCaught = clamp(r.seenT / U.caught.window, 0, 1); e.sdlStag = r.stag; e.sdlHolding = r.hold.on;
  // the glide: unseen, round her to the band behind (not while it reels, flies, holds her or is mid-move); seen, it freezes
  if (roused && !seen && !r.flee && !r.shriek.on && r.stag <= 0 && !r.move && r.ex.left <= 0) { glide(e.x, e.y, p, rearAngle(look, r, false), dt, W, H, P2); e.x = P2.x; e.y = P2.y; }
  // the false image: mirrored across her facing; seen too long it bursts
  e.sdlFakeSeen = false; if (r.two && r.fake.on) { const fs = !r.flee && seenAt(Number(e.sdlFakeX) || 0, Number(e.sdlFakeY) || 0, p, look, range, null); e.sdlFakeSeen = fs;
    if (fs) { r.fake.seenT += dt; if (r.fake.seenT >= U.images.seen) sidelongFakeBurst(e, w.say); } else { r.fake.seenT = Math.max(0, r.fake.seenT - dt);
      if (!r.move) { glide(Number(e.sdlFakeX) || e.x, Number(e.sdlFakeY) || e.y, p, rearAngle(look, r, true), dt, W, H, P2); e.sdlFakeX = P2.x; e.sdlFakeY = P2.y; } } }
  e.sdlFake = ease(e.sdlFake, r.two && r.fake.on && !r.flee ? 1 : 0, dt * 4);
  // Footfall Mimic: one beat after each `step` tiles she walks, a footfall at its feet
  mimic(e, r, Fx, p);
  // its moves (none new while it is seen, reels, flies or shrieks)
  if (r.move) runMove(e, r, s, w, p, dt);
  else { e.sdlSnuff = ease(e.sdlSnuff, 0, dt * 3);
    if (roused && (!seen || r.ambush) && !r.flee && !r.shriek.on && r.stag <= 0 && r.ex.left <= 0 && p.hp > 0) { r.gap = Math.max(0, r.gap - dt); if (r.gap <= 0) { r.ambush = false; pickMove(e, r, s, w, p); } } }
  if (p.x !== e.x) e.facingX = p.x >= e.x ? 1 : -1;
  faceTo(e, r.ex.left > 0 || r.move === "sdlStoop" ? Number(e.sdlStoopX) : p.x, r.ex.left > 0 || r.move === "sdlStoop" ? Number(e.sdlStoopY) : p.y, dt);
  if (r.two) e.sdlFakeFaceA = Math.atan2(p.y - (Number(e.sdlFakeY) || 0), p.x - (Number(e.sdlFakeX) || 0));
  e.sdlMove = r.move; return true;
}

// Its facing for the art (e.sdlFaceA, a world angle): toward her, or toward where its head comes down; turned SIDELONG_VIEW.faceTurn a second.
const FACE_TURN = SIDELONG_VIEW.faceTurn;
function faceTo(e, x, y, dt) { if (!Number.isFinite(x) || !Number.isFinite(y)) return; const want = Math.atan2(y - e.y, x - e.x); if (!Number.isFinite(e.sdlFaceA)) { e.sdlFaceA = want; return; }
  const da = wrap(want - e.sdlFaceA), st = FACE_TURN * dt; e.sdlFaceA = wrap(e.sdlFaceA + clamp(da, -st, st)); }

// ---------------------------------------------------------------- caught: the shriek and the flight
function startShriek(e, r, w) {
  if (r.move) endMove(e, r, w); r.shriek.on = true; r.shriek.t = 0; r.shriek.hit = false; r.seenT = 0; r.hit = false; r.stag = 0;
  burst(sidelongPools(e), 1, e.x, e.y, U.shriek.radius, U.shriek.grow + .15); w.shake?.(.08, .3); w.say?.(U.text.caught);
}
function tickShriek(e, r, w, p, dt, look, W, H) {
  const S = r.shriek; S.t += dt; const k = clamp(S.t / U.shriek.grow, 0, 1), d = hyp(p.x - e.x, p.y - e.y); e.sdlShriek = k;
  if (!S.hit && p.hp > 0 && d <= U.shriek.radius && d <= U.shriek.radius * k + .3) { S.hit = true; if (hurt(e, w, "sdlShriek")) w.push?.(e, U.shriek.push, U.shriek.radius + 1); }
  if (S.t >= U.shriek.grow) { S.on = false; e.sdlShriek = 0; r.flee = 1; r.ft = 0; }
}
// The flight: 1 fading out, 2 hidden (moved to the band behind her, on the other side), 3 fading in; then it rests a moment.
function tickFlee(e, r, w, p, dt, look, W, H) {
  const F = U.flee; r.ft += dt;
  if (r.flee === 1) { e.sdlFade = clamp(1 - r.ft / F.fade, 0, 1); if (r.ft >= F.fade) { r.flee = 2; r.ft = 0; r.side = -r.side; bandPoint(p, rearAngle(look, r, false), U.band.far, W, H, P2); e.x = P2.x; e.y = P2.y;
    if (r.two && r.fake.on) { bandPoint(p, rearAngle(look, r, true), U.band.far, W, H, P2); e.sdlFakeX = P2.x; e.sdlFakeY = P2.y; } } return; }
  if (r.flee === 2) { e.sdlFade = 0; if (r.ft >= F.hide) { r.flee = 3; r.ft = 0; } return; }
  e.sdlFade = clamp(r.ft / F.fade, 0, 1); if (r.ft >= F.fade) { r.flee = 0; r.ft = 0; e.sdlFade = 1; r.rest = U.caught.rest; r.flights++;
    if (!r.move && !r.hold.on) { r.forced = U.ambush[r.flights % U.ambush.length]; r.gap = 0; r.ambush = true; } } // it comes back reaching in (the ambush: started even if she has already turned)
}

// ---------------------------------------------------------------- lying open (the rework's visible body)
// `kind` 1 Overreach (after a Grasp that closed on nothing), 2 the Stoop's end. It lurches in to `exposed.short` tiles short of (tx, ty)
// (where its hands or head came down), lies there, then folds away through a flight (no shriek: it was not caught, it gave itself away).
function startExpose(e, r, w, kind, tx, ty) {
  const X = r.ex, dx = tx - e.x, dy = ty - e.y, d = hyp(dx, dy) || 1, k = d > U.exposed.short ? (d - U.exposed.short) / d : 0;
  X.kind = kind; X.left = kind === 1 ? U.exposed.overreach : U.exposed.stoop; X.t = 0; X.fx = e.x; X.fy = e.y;
  if (kind === 1) { const b = U.exposed.beside * r.side; X.tx = tx - dy / d * b; X.ty = ty + dx / d * b; } // pitched past the spot, to one side of it
  else { X.tx = e.x + dx * k; X.ty = e.y + dy * k; }
  r.seenT = 0; r.hit = false; r.stag = 0; r.ambush = false; r.forced = null; e.sdlStoopX = tx; e.sdlStoopY = ty; w.say?.(kind === 1 ? U.text.overreach : U.text.stoop); w.shake?.(.07, .25);
}
function tickExposed(e, r, w, dt) {
  const X = r.ex; X.t += dt; X.left -= dt; const k = clamp(X.t / U.exposed.lurch, 0, 1), s = k * k * (3 - 2 * k);
  e.x = X.fx + (X.tx - X.fx) * s; e.y = X.fy + (X.ty - X.fy) * s;
  if (X.left <= 0) { X.left = 0; X.kind = 0; if (!e.dead && !(e.fleeTo || e.retreating)) { r.flee = 1; r.ft = 0; } }
}
export const sidelongExposed = (e) => !!e && isSidelong(e) && (e.sdlRun?.ex?.left || 0) > 0;

// ---------------------------------------------------------------- Footfall Mimic
function mimic(e, r, Fx, p) {
  if (!e.aggro) return; if (!Number.isFinite(r.px)) { r.px = p.x; r.py = p.y; return; }
  const m = hyp(p.x - r.px, p.y - r.py); r.px = p.x; r.py = p.y; if (!(m < 2)) return; // a carry or a warp is no step
  r.stepAcc += m; if (r.stepAcc < U.mimic.step) return; r.stepAcc -= U.mimic.step; if (r.flee) return;
  const i = takeIndex(Fx.steps); if (i < 0) return; const q = Fx.steps[i]; q.on = true; q.x = e.x; q.y = e.y; q.t = -U.mimic.late;
}

// ---------------------------------------------------------------- choosing a move
const READY = new Array(SIDELONG_CHOSEN.length);
export function moveAllowed(e, r, id) { if (id === "sdlDark") return r.dark <= 0; return true; }
function pickMove(e, r, s, w, T) {
  if (r.forced) { const id = r.forced; r.forced = null; startMove(e, r, s, w, T, id); return true; }
  let n = 0, sum = 0; const d = hyp(T.x - e.x, T.y - e.y);
  for (const id of SIDELONG_CHOSEN) { if ((r.cd[id] || 0) > 0) continue; const a = A_(id); if (d < a.range[0] || d > a.range[1]) continue; if (e.packAttacks && !e.packAttacks.includes(id)) continue; if (!moveAllowed(e, r, id)) continue; READY[n++] = id; }
  if (!n) { r.gap = .3; return false; }
  for (let i = 0; i < n; i++) if (READY[i] !== r.last || n === 1) sum += SIDELONG_WEIGHTS[READY[i]] || 1;
  let k = frac(`${e.id}:sdl:pick:${r.seq}`) * sum, id = READY[0];
  for (let i = 0; i < n; i++) { if (READY[i] === r.last && n > 1) continue; k -= SIDELONG_WEIGHTS[READY[i]] || 1; if (k < 0) { id = READY[i]; break; } }
  startMove(e, r, s, w, T, id); return true;
}
function startMove(e, r, s, w, T, id) {
  r.move = id; r.phase = "windup"; r.mt = r.total = windup(e, s, id); r.seq++; r.last = id;
  const d = r.d; d.hit = false; d.n = 0; d.band = -1; for (const L of d.lanes) { L.on = false; L.struck = false; L.mark = -1; }
  START[id](e, r, w, T, d);
}
function toPhase(r, phase, t) { r.phase = phase; r.mt = t; r.total = t; }
function endMove(e, r, w) {
  const id = r.move; clearMarks(e); if (r.hold.on) letGo(e, r, w); r.move = null; r.phase = null; e.sdlSnuff = 0;
  if (!id) return; r.cd[id] = A_(id).cooldown; r.gap = U.gap;
  if (id === "sdlReach" && r.dark > 0 && !r.againDone && w) { r.againDone = true; r.forced = "sdlReach"; r.gap = U.lightsOut.again; r.cd.sdlReach = 0; } // Lights Out: it reaches twice
  else if (id === "sdlReach") r.againDone = false;
}
function runMove(e, r, s, w, T, dt) { r.mt -= dt; RUN[r.move](e, r, w, T, r.d, dt); if (r.move && r.phase === "recover" && r.mt <= 0) endMove(e, r, w); }
function letGo(e, r, w, push = 0, ux = 0, uy = 0) {
  if (!r.hold.on) return; r.hold.on = false; r.hold.left = 0; e.sdlMash = 0; e.sdlHolding = false; w?.release?.(e);
  if (push > 0 && w?.player?.hp > 0) w.throwPlayer?.(e, { x: ux, y: uy }, push);
}

// ---------------------------------------------------------------- the moves
function aimLane(L, T) { L.a = Math.atan2(T.y - L.y, T.x - L.x); }
const START = {
  sdlReach(e, r, w, T, d) { const Fx = sidelongPools(e), R = U.reach;
    for (let i = 0; i < 2; i++) { const L = d.lanes[i]; if (i === 1 && !(r.two && r.fake.on)) continue; L.on = true; L.img = i; L.x = i ? Number(e.sdlFakeX) || e.x : e.x; L.y = i ? Number(e.sdlFakeY) || e.y : e.y; aimLane(L, T);
      L.mark = mark(Fx, "lane", L.x, L.y, { a: L.a, len: R.length, half: R.half, warn: r.total, n: i }); // segDist's capsule
      L.len = R.length; const A = e.sdlArms[i ? SIDELONG_ARM.fake : SIDELONG_ARM.reach]; A.on = true; A.mode = 1; A.img = i; A.x = L.x; A.y = L.y; A.a = L.a; A.len = R.length; A.k = .1; } },
  sdlGrasp(e, r, w, T, d) { const G = U.grasp, Fx = sidelongPools(e); d.cx = T.x; d.cy = T.y; graspAxis(e, d);
    d.band = mark(Fx, "band", d.cx, d.cy, { a: Math.atan2(d.uy, d.ux), from: -G.half, len: G.half, half: G.span, warn: r.total }); // |along| <= half, |across| <= span
    for (let k = 0; k < 2; k++) { const A = e.sdlArms[SIDELONG_ARM.grasp[k]], side = k ? -1 : 1; A.on = true; A.mode = 2; A.img = 0; A.side = side; A.x = e.x; A.y = e.y; A.k = .1; A.len = G.span; graspTip(A, d, side, 1); } },
  sdlFlank(e, r, w, T, d) { const Fx = sidelongPools(e), Fl = U.flank, look = lookOf(e, w), F = Math.atan2(look.y, look.x), W = Number(w.width) || 32, H = Number(w.height) || W;
    for (let i = 0; i < Fl.arms; i++) { const L = d.lanes[i], a = F + (i === 0 ? Math.PI : i === 1 ? Math.PI / 2 : -Math.PI / 2); bandPoint(T, a, Fl.from, W, H, P2);
      L.on = true; L.img = 0; L.x = P2.x; L.y = P2.y; aimLane(L, T); L.len = hyp(T.x - L.x, T.y - L.y) + Fl.over; L.struck = false;
      L.mark = mark(Fx, "lane", L.x, L.y, { a: L.a, len: L.len, half: Fl.half, warn: r.total + Fl.stagger * i, n: 0 });
      const A = e.sdlArms[SIDELONG_ARM.flank[i]]; A.on = true; A.mode = 1; A.img = 0; A.x = L.x; A.y = L.y; A.a = L.a; A.len = L.len; A.k = .1; } },
  sdlStoop(e, r, w, T, d) { const Fx = sidelongPools(e); d.cx = T.x; d.cy = T.y; e.sdlStoop = 0; e.sdlStoopX = T.x; e.sdlStoopY = T.y;
    d.band = mark(Fx, "ring", d.cx, d.cy, { r: U.stoop.radius, warn: r.total }); },
  sdlDark(e, r, w, T, d) { },
};
function graspAxis(e, d) { const dx = d.cx - e.x, dy = d.cy - e.y, m = hyp(dx, dy) || 1; d.ux = dx / m; d.uy = dy / m; }
function graspTip(A, d, side, open) { const nx = -d.uy, ny = d.ux, o = U.grasp.span * open; A.tx = d.cx + nx * o * side; A.ty = d.cy + ny * o * side; }
const RUN = {
  sdlReach(e, r, w, T, d, dt) { const a = A_("sdlReach"), Fx = sidelongPools(e), R = U.reach;
    if (r.phase === "windup") { const tracking = r.mt > r.total * (1 - R.track);
      for (let i = 0; i < 2; i++) { const L = d.lanes[i]; if (!L.on) continue; if (tracking) aimLane(L, T); const q = L.mark >= 0 ? Fx.marks[L.mark] : null; if (q) { q.a = L.a; q.x = L.x; q.y = L.y; }
        const A = e.sdlArms[i ? SIDELONG_ARM.fake : SIDELONG_ARM.reach]; A.a = L.a; A.k = .1 + .08 * (1 - r.mt / (r.total || 1)); }
      if (r.mt <= 0) { for (let i = 0; i < 2; i++) { const L = d.lanes[i]; if (!L.on) continue; const q = L.mark >= 0 ? Fx.marks[L.mark] : null; if (q) q.on = false; L.mark = -1;
          const A = e.sdlArms[i ? SIDELONG_ARM.fake : SIDELONG_ARM.reach]; A.k = 1; const ex = L.x + Math.cos(L.a) * R.length, ey = L.y + Math.sin(L.a) * R.length;
          if (!d.hit && T.hp > 0 && segDist(T.x, T.y, L.x, L.y, ex, ey) <= R.half + .25) { d.hit = true; hurt(e, w, "sdlReach"); } }
        w.shake?.(.05, .2); toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { if (r.mt <= 0) toPhase(r, "recover", a.recover + R.lie); return; }
  },
  sdlGrasp(e, r, w, T, d, dt) { const a = A_("sdlGrasp"), G = U.grasp, Fx = sidelongPools(e), q = d.band >= 0 ? Fx.marks[d.band] : null;
    if (r.phase === "windup") { if (r.mt > r.total * (1 - G.track)) { d.cx = T.x; d.cy = T.y; graspAxis(e, d); if (q) { q.x = d.cx; q.y = d.cy; q.a = Math.atan2(d.uy, d.ux); } }
      for (let k = 0; k < 2; k++) { const A = e.sdlArms[SIDELONG_ARM.grasp[k]]; A.k = Math.min(1, A.k + dt * 3); graspTip(A, d, A.side, 1); }
      if (r.mt <= 0) toPhase(r, "active", a.active); return; }
    if (r.phase === "active") { const k = clamp(1 - r.mt / (r.total || 1), 0, 1); for (let i = 0; i < 2; i++) { const A = e.sdlArms[SIDELONG_ARM.grasp[i]]; A.k = 1; graspTip(A, d, A.side, 1 - k * .85); }
      if (r.mt <= 0) { if (q) q.on = false; d.band = -1; const rx = T.x - d.cx, ry = T.y - d.cy, along = rx * d.ux + ry * d.uy, across = -rx * d.uy + ry * d.ux;
        if (!d.hit && T.hp > 0 && Math.abs(along) <= G.half && Math.abs(across) <= G.span && w.spinoHold?.(e, G.hold + .3)) { d.hit = true; r.hold.on = true; r.hold.left = G.hold; e.sdlMash = 0; e.sdlHolding = true;
          hurt(e, w, "sdlGrasp", { source: "sdlGrasp", grab: true }); w.shake?.(.08, .25); toPhase(r, "hold", G.hold + .5); }
        else if (T.hp > 0) { const cx = d.cx, cy = d.cy; endMove(e, r, w); startExpose(e, r, w, 1, cx, cy); } // Overreach: its hands closed on nothing; its body pitches out after them
        else toPhase(r, "recover", a.recover); } return; }
    if (r.phase === "hold") { w.carry?.(d.cx, d.cy); for (let i = 0; i < 2; i++) { const A = e.sdlArms[SIDELONG_ARM.grasp[i]]; graspTip(A, d, A.side, .15); }
      const n = Math.max(0, Math.floor(Number(e.sdlMash) || 0)); e.sdlMash = 0; let left = r.hold.left;
      if (n > 0) left = Math.max(Math.min(left, G.floor), left - n * G.mash); left -= dt; r.hold.left = left;
      if (left <= 0 || r.mt <= 0 || !(T.hp > 0)) { letGo(e, r, w, G.throw, d.ux, d.uy); w.say?.(U.text.freed); toPhase(r, "recover", a.recover); } return; }
  },
  sdlFlank(e, r, w, T, d, dt) { const a = A_("sdlFlank"), Fx = sidelongPools(e), Fl = U.flank;
    if (r.phase === "windup") { const tracking = r.mt > r.total * (1 - Fl.track), grow = 1 - r.mt / (r.total || 1);
      for (let i = 0; i < Fl.arms; i++) { const L = d.lanes[i]; if (!L.on) continue; if (tracking) { aimLane(L, T); L.len = hyp(T.x - L.x, T.y - L.y) + Fl.over; } const q = L.mark >= 0 ? Fx.marks[L.mark] : null; if (q) { q.a = L.a; q.len = L.len; }
        const A = e.sdlArms[SIDELONG_ARM.flank[i]]; A.a = L.a; A.len = L.len; A.k = .1 + .1 * grow; }
      if (r.mt <= 0) toPhase(r, "active", a.active); return; }
    if (r.phase === "active") { const since = a.active - r.mt;
      for (let i = 0; i < Fl.arms; i++) { const L = d.lanes[i]; if (!L.on || L.struck || since < Fl.stagger * i) continue; L.struck = true; const q = L.mark >= 0 ? Fx.marks[L.mark] : null; if (q) q.on = false; L.mark = -1;
        e.sdlArms[SIDELONG_ARM.flank[i]].k = 1; const ex = L.x + Math.cos(L.a) * L.len, ey = L.y + Math.sin(L.a) * L.len;
        if (!d.hit && T.hp > 0 && segDist(T.x, T.y, L.x, L.y, ex, ey) <= Fl.half + .25) { d.hit = true; hurt(e, w, "sdlFlank"); } w.shake?.(.04, .15); }
      if (r.mt <= 0) toPhase(r, "recover", a.recover + Fl.lie); return; }
  },
  sdlStoop(e, r, w, T, d, dt) { const a = A_("sdlStoop"), St = U.stoop, Fx = sidelongPools(e), q = d.band >= 0 ? Fx.marks[d.band] : null;
    if (r.phase === "windup") { const k = clamp(1 - r.mt / (r.total || 1), 0, 1); e.sdlStoop = k;
      if (r.mt > r.total * (1 - St.track)) { d.cx = T.x; d.cy = T.y; if (q) { q.x = d.cx; q.y = d.cy; } e.sdlStoopX = d.cx; e.sdlStoopY = d.cy; }
      // it steps out of the edge round to her side (the side it is on), a little ahead of her
      const look = lookOf(e, w), nx = -look.y, ny = look.x; if (!d.n) d.n = (e.x - T.x) * nx + (e.y - T.y) * ny >= 0 ? 1 : -1;
      const W = Number(w.width) || 32, H = Number(w.height) || W, gx = clamp(d.cx + nx * St.side * d.n + look.x * St.ahead, U.band.inset, W - 1 - U.band.inset), gy = clamp(d.cy + ny * St.side * d.n + look.y * St.ahead, U.band.inset, H - 1 - U.band.inset);
      const dx = gx - e.x, dy = gy - e.y, dd = hyp(dx, dy), step = Math.min(dd, St.glide * dt); if (dd > .02) { e.x += dx / dd * step; e.y += dy / dd * step; }
      if (r.mt <= 0) { if (q) q.on = false; d.band = -1; e.sdlStoop = 1; burst(Fx, 3, d.cx, d.cy, St.radius, .6); w.shake?.(.1, .3);
        if (!d.hit && T.hp > 0 && hyp(T.x - d.cx, T.y - d.cy) <= St.radius) { d.hit = true; hurt(e, w, "sdlStoop"); }
        toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { if (r.mt <= 0) { const cx = d.cx, cy = d.cy; endMove(e, r, w); startExpose(e, r, w, 2, cx, cy); e.sdlStoop = 0; } return; }
  },
  sdlDark(e, r, w, T, d, dt) { const a = A_("sdlDark");
    if (r.phase === "windup") { e.sdlSnuff = clamp(1 - r.mt / (r.total || 1), 0, 1); if (r.mt <= 0) { r.dark = U.lightsOut.last; r.againDone = false; w.say?.(U.text.dark); toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
  },
};

// ---------------------------------------------------------------- the pools each frame: marks age, bursts fade, footfalls fall, arms fold
function tickPools(e, Fx, dt) {
  for (const q of Fx.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  tickTells(Fx.marks, "sidelong", dt); // a stray tell never lingers
  for (const q of Fx.steps) { if (!q.on) continue; q.t += dt; if (q.t >= U.mimic.life) q.on = false; }
}
function tickArms(e, r, dt) { // arms not in a move fold back in
  const L = e.sdlArms; if (!Array.isArray(L)) return; const busy = !!r.move, over = r.ex.left > 0 && r.ex.kind === 1;
  for (const a of L) { if (!a.on || busy && (a.mode === 1 ? r.move === "sdlReach" || r.move === "sdlFlank" : r.move === "sdlGrasp") || over && a.mode === 2) continue; a.k = Math.max(0, a.k - dt * 3); if (a.k <= .02) { a.on = false; a.k = 0; } }
}
export const sidelongBothEdges = (e) => !!e && isSidelong(e) && !!e.sdlRun?.two;
