// The Foundry Bailiffs' runtime (Tim, 2026-12-12; their data: bruisers.ts; their squad: bruiser-squad.ts). Each robot's frame, every
// move's START and RUN (spread into monster-pack.ts), the grab (mash-out only, no prompt), the Swat Relay (no mash-out; ended cleanly by
// a death, a reload, a fall or edge, a wall, or a catcher out of place or interrupted), grenades and the one sentry turret.
//
// Bounded for the phone: each robot's pools are made once (e.bruFx, BRU_CAPS); the sentry has its own small ones; nothing is allocated
// per frame. Every choice is hashed from stable ids and move counts: no Math.random. A reload resumes no move and no hold (a relay in
// flight ends: she is let go where she was saved, on open ground); rounds, grenades already thrown and the sentry carry on exactly
// (their pools are saved with the robot; bruiser-hooks.ts restores the sentry).
//
// Its warnings are beast tells (beast-tells.ts, stage 2): its blades' arcs, lanes and circles are its pack telegraph (s.tele, drawn as
// tells by tells-minor.ts; a body's rush or a piston's reach a `capsule` as wide as its hit), each round's line of fire, a grenade's
// landing, the Arc Link's lines, the Grave Quake's rings, the empowered rocket bursts and charged core tells in e.bruFx.marks
// (BEAST_TELL_KINDS.bruiser); no wind-up or fixed lead is shorter than the world-beast floor (beastWindup, BEAST_TELLS.floor).
//
// The pose contract the art reads (bruiser-rig.ts; never timing): e.bruPose (the move's pose or null), e.bruK (0 .. 1 through it),
// e.bruHeading { x, y }, e.bruWalk (tiles walked), e.bruAim (0 .. 1: its gun raised), e.bruAir (tiles up: the cleave's leap),
// e.bruHolding, e.bruLift (0 .. 1: the Wayfarer lifted), e.bruFx (pools; its clock drives the lights).
import { hashSeed } from "./random.ts";
import { BEAST_TELL_KINDS, ensureTells, layTell, tickTells, clearTells, beastWindup } from "./beast-tells.ts";
import { BRUISER, BRUISERS, BRUISER_ATTACKS, BRUISER_GRABS, BRUISER_EMPOWERED, TURRET_KIND, TURRET_MOVES, isBruiser, isBruiserTurret, tuneTurret } from "./bruisers.ts";
import { boardOf, squadFrame, squadAllows, squadGapScale, grenadeSpot, allyInLine, roleOf } from "./bruiser-squad.ts";

const TAU = Math.PI * 2;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
let K = null; // monster-pack.ts hands over its helpers (bodyRadius, damageOf, toPhase, endAttack, beginAttack, rayLength)
export function installBruiserKit(kit) { K = kit; }
export const bruiserKit = () => K;
const A_ = (id) => BRUISER_ATTACKS[id];
export const bruRadius = (e) => K ? K.bodyRadius(e) : Math.max(.28, Number(e?.bodyRadius) || .38);
// A relay blow: `share` of a par build's toughness (BRUISER.relay; the game's w.bruPar), the boss pacing packHurt applies undone; headless,
// `fallback` × the share of bruSwat's damage.
export function relayDmg(e, w, share) { const par = Number(w.bruPar?.()) || 0; if (par > 0) return Math.max(1, Math.ceil(share * par / (Number(K?.bossPace?.(e)) || 1))); return bruDmg(e, "bruSwat", share * BRUISER.relay.fallback); }
export const bruDmg = (e, id, share = 1) => Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (A_(id)?.damage ?? 1)) * share));
export function bruHit(e, w, n, id, opts = null) { return !!w.hurt(e, n, opts ? { ...opts, source: id } : { source: id }); }
const toPhase = (s, phase, t) => { if (K) K.toPhase(s, phase, t); else { s.phase = phase; s.t = t; } };
const frac = (key) => (hashSeed(key) % 1000) / 1000;
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l)); return hyp(px - (ax + vx * t), py - (ay + vy * t)); }
function inArc(e, px, py, ax, ay, radius, arcDeg) { const dx = px - e.x, dy = py - e.y, d = hyp(dx, dy); if (d > radius) return false; if (d < .3) return true; return (dx * ax + dy * ay) / d >= Math.cos(arcDeg / 2 * Math.PI / 180); }
// A step it may take (the world's own move decides the rest).
function lurch(e, w, ux, uy, dist) { const n = Math.max(1, Math.ceil(dist / .25)); for (let i = 0; i < n; i++) { const dx = ux * dist / n, dy = uy * dist / n; if ((w.open && !w.open(e.x + dx, e.y + dy)) || !w.move(e, dx, dy)) return false; } return true; }
const ray = (w, from, dir, max) => K?.rayLength ? K.rayLength(w, from, dir, max) : max;

// ---------------------------------------------------------------- heading
export function bruHeading(e) { const h = e.bruHeading; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.bruHeading = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.bruHeading; }
export function bruFace(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = bruHeading(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
function bruTurn(e, x, y, rate, dt) { const h = bruHeading(e), cur = Math.atan2(h.y, h.x), want = Math.atan2(y - e.y, x - e.x); let d = ((want - cur) % TAU + TAU * 1.5) % TAU - Math.PI; d = Math.max(-rate * dt, Math.min(rate * dt, d)); bruFace(e, Math.cos(cur + d), Math.sin(cur + d)); }
function pose(e, name, k = 0) { e.bruPose = name; e.bruK = Math.max(0, Math.min(1, k)); }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const BRU_CAPS = Object.freeze({ hz: 8, shots: 8, nades: 2, bursts: 8, marks: BEAST_TELL_KINDS.bruiser.cap /* its tells (beast-tells.ts) */ });
export const TURRET_CAPS = Object.freeze({ hz: 2, shots: 6, nades: 0, bursts: 4, marks: BEAST_TELL_KINDS.bruiser.cap });
export const BRU_FX_VERSION = 1;
function poolOf(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshHz = () => ({ on: false, kind: "", x: 0, y: 0, x2: 0, y2: 0, r: 0, ax: 1, ay: 0, len: 0, w: 0, arc: 0, warn: 0, total: 0, t: 0, life: 0, dmg: 0, hit: false, src: "", tell: -1 });
const freshShot = () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, r: 0, life: 0, dmg: 0, src: "" });
const freshNade = () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, t: 0, flight: 0, fuse: 0, r: 0, dmg: 0, stage: "", tell: -1 });
const freshBurst = () => ({ on: false, x: 0, y: 0, r: 0, t: 0, total: 0, kind: 0 });
export function bruPools(e) {
  if (e.bruFx && e.bruFx.v === BRU_FX_VERSION && Array.isArray(e.bruFx.hz)) { ensureTells(e.bruFx, "bruiser"); return e.bruFx; } // a saved effects record from before its tells: the pool is made (empty)
  const C = isBruiserTurret(e) ? TURRET_CAPS : BRU_CAPS;
  e.bruFx = { v: BRU_FX_VERSION, clock: 0, lx: Number(e.x) || 0, ly: Number(e.y) || 0, moving: 0, nadesThrown: 0, hz: poolOf(C.hz, freshHz), shots: poolOf(C.shots, freshShot), nades: poolOf(C.nades, freshNade), bursts: poolOf(C.bursts, freshBurst), marks: ensureTells({ marks: null }, "bruiser") };
  return e.bruFx;
}
const take = (list) => { for (let i = 0; i < list.length; i++) if (!list[i].on) return list[i]; return null; };
export function bruLive(e, kind, sub = null) { const L = e?.bruFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on && (!sub || q.kind === sub)) n++; return n; }
export function bruBurst(e, x, y, r, kind, total = .4) { const q = take(bruPools(e).bursts); if (!q) return; q.on = true; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; q.kind = kind; }
export function bruHazard(e, kind, x, y, o = {}) { const q = take(bruPools(e).hz); if (!q) return null; Object.assign(q, freshHz(), { on: true, kind, x, y }, o); if (!q.total) q.total = q.warn; return q; }
function clearMoveMarks(e) { const F = e.bruFx; if (!F) return; for (const q of F.hz) if (q.on && (q.kind === "lane" || q.kind === "arc" || q.kind === "line" || q.kind === "catch" || q.kind === "cone")) q.on = false; clearTells(F.marks, KEEP_TELLS); }
export function clearBruPools(e) { const F = e.bruFx; if (!F) return; for (const k of ["hz", "shots", "nades", "bursts"]) for (const q of F[k]) q.on = false; clearTells(F.marks); }
// Its tells (beast-tells.ts: BEAST_TELL_KINDS.bruiser gives each kind's shape and severity; the geometry is the hit's). A quake's rings
// and a grenade in the air outlive the move that laid them (KEEP_TELLS); a tell goes when its blow is struck.
const KEEP_TELLS = Object.freeze(["quake", "nade", "orb"]); // (the empowered one's charged core flies on its own, outside any move)
const mark = (e, kind, x, y, o) => layTell(bruPools(e).marks, "bruiser", kind, x, y, o);
const unmark = (e, i) => { const q = i >= 0 ? e.bruFx?.marks?.[i] : null; if (q) q.on = false; return -1; };
// A round's line of fire from its muzzle along `a`: as long as it flies (cut where a wall stops it), as wide as the round.
function fireTell(e, w, kind, a, G, warn, src) { muzzle(e, MZ); const ux = Math.cos(a), uy = Math.sin(a); return mark(e, kind, MZ.x, MZ.y, { a, len: Math.max(.5, ray(w, MZ, { x: ux, y: uy }, G.speed * G.life)), half: G.r, warn, src }); }

// ---------------------------------------------------------------- the pose contract's rest; a reload
export const bruPoseDefaults = () => ({ bruPose: null, bruK: 0, bruWalk: 0, bruAim: 0, bruAir: 0, bruHolding: false, bruLift: 0, bruGrabLeft: 0, bruGrabTotal: 0, bruMash: 0 });
// A reload: no move or hold resumes (a hold is let go on its first frame); the marks of a move that will not run go; rounds, grenades
// and the sentry already out carry on (exact resume).
export function resetBruiserRuntime(e) {
  const walk = Number(e.bruWalk) || 0; Object.assign(e, bruPoseDefaults(), { bruWalk: walk }); clearMoveMarks(e);
  if (e.bruFx) { e.bruFx.lx = Number(e.x) || 0; e.bruFx.ly = Number(e.y) || 0; }
  if (Number(e.bruBaseSpeed) >= 0 && Number.isFinite(Number(e.bruBaseSpeed))) e.speedMultiplier = Number(e.bruBaseSpeed);
  if (e.bruEmp?.ball?.stage === "charge") e.bruEmp.ball.stage = ""; e.bruRocket = 0; // the empowered: a charge under way does not resume; a ball held, aimed or thrown carries on
  e.untargetable = false; return e;
}
// A move broken off (monster-pack.ts endAttack): its pose, air and marks end with it; a hold is let go on its next frame.
export function bruEndAttack(e, s) { e.bruPose = null; e.bruK = 0; e.bruAir = 0; e.bruAim = 0; if (s) s.windupTotal = 0; clearMoveMarks(e); if (e.bruEmp?.ball?.stage === "charge") e.bruEmp.ball.stage = ""; e.bruRocket = 0; }

// ---------------------------------------------------------------- every frame (before the shared brain)
// The board, the hold's guard, pools, its walk, the sentry's clock, the relay. True when its frame is spent.
export function bruiserFrame(e, s, w) {
  if (!(w.dt > 0)) return false;
  const F = bruPools(e), b = squadFrame(e, w);
  F.clock += w.dt;
  if (isBruiserTurret(e)) return turretFrame(e, s, w, F, b);
  const grabbing = !!(s?.attack && BRUISER_GRABS.includes(s.attack) && s.data?.caught && !s.data.done), relayHolder = !!(b.relay && b.relay.holder === e);
  if (w.held?.(e) && (e.dead || !(w.player.hp > 0) || (!grabbing && !relayHolder))) letGo(e, s, w); // never held without its grab or the relay
  else if (grabbing && w.held && !w.held(e)) letGo(e, s, w); // the hold gone (she fell, the game let her go): its blows stop
  if (b.holder === e && !grabbing) b.holder = null;
  if (e.dead) { if (e.bruHolding) letGo(e, s, w); if (b.relay && (b.relay.holder === e || b.relay.swatter === e || b.relay.catchers.includes(e))) relayEnd(b, w, "death"); clearBruPools(e); clearBruEmp(e); e.bruAir = 0; return true; } // (an empowered one's trail and ball go with it)
  if (b.relayTick !== w.now) { b.relayTick = w.now; if (b.relay) relayTick(b, w); }
  tickWalk(e, F); tickPools(e, w, F, b); if (e.bruEmpowered) empTick(e, s, w); // the empowered Bailiffs: their trail, their ball
  if (!grabbing && e.bruHolding) e.bruHolding = false;
  if (!e.bruHeading) bruFace(e, w.player.x - e.x, w.player.y - e.y);
  if (!(Number(e.bruBaseSpeed) > 0)) e.bruBaseSpeed = Number(e.speedMultiplier) > 0 ? Number(e.speedMultiplier) : 1;
  if (!s?.attack) { e.bruAim = Math.max(0, (Number(e.bruAim) || 0) - w.dt * 3); e.speedMultiplier = e.bruBaseSpeed; }
  if (s && s.gap > 0) s.gap = Math.min(s.gap, (Number(e.attackGap) || .5) * 2 * squadGapScale(e) + .2);
  return false;
}
function tickWalk(e, F) { const moved = hyp(e.x - F.lx, e.y - F.ly); F.lx = e.x; F.ly = e.y; F.moving = moved; if (moved > 1e-6 && moved < 2) e.bruWalk = (Number(e.bruWalk) || 0) + moved; }
// Rounds fly and stop on walls and on an ally's plate (no friendly fire); grenades arc, land, burn their fuse and burst; marks arm.
function tickPools(e, w, F, b) {
  const dt = w.dt, p = w.player, alive = p.hp > 0;
  for (const q of F.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  if (Array.isArray(F.marks)) tickTells(F.marks, "bruiser", dt); // a stray tell never lingers
  for (const q of F.shots) { if (!q.on) continue; q.life -= dt; const nx = q.x + q.vx * dt, ny = q.y + q.vy * dt;
    if (q.life <= 0 || (w.projectileOpen && !w.projectileOpen(nx + .5, ny + .5) && !(w.open && w.open(nx, ny)))) { q.on = false; bruBurst(e, q.x, q.y, .25, 1, .2); continue; }
    if (allyInLine(b, e, q.x, q.y, nx, ny, q.r + .3)) { q.on = false; bruBurst(e, nx, ny, .22, 1, .18); continue; } // an ally's plate stops it, harmlessly
    if (alive && segDist(p.x, p.y, q.x, q.y, nx, ny) <= q.r + .3) { q.on = false; if (bruHit(e, w, q.dmg, q.src)) bruBurst(e, p.x, p.y, .3, 1, .22); continue; }
    q.x = nx; q.y = ny; }
  for (const q of F.nades) { if (!q.on) continue; q.t += dt;
    if (q.stage === "fly") { if (q.t >= q.flight) { q.stage = "fuse"; q.t = 0; bruBurst(e, q.x1, q.y1, .35, 0, .25); } continue; }
    if (q.stage === "fuse" && q.t >= q.fuse) { q.on = false; q.tell = unmark(e, q.tell); bruBurst(e, q.x1, q.y1, q.r, 2, .5); w.shake?.(.1, .18); if (alive && hyp(p.x - q.x1, p.y - q.y1) <= q.r + .15) bruHit(e, w, q.dmg, "bruGrenade"); } }
  for (const q of F.hz) { if (!q.on) continue;
    if (q.warn > 0) { q.warn -= dt; if (q.warn > 0) continue; q.warn = 0; q.t = 0;
      if (q.kind === "ring") { q.tell = unmark(e, q.tell); bruBurst(e, q.x, q.y, q.r, q.src === "bruQuake" ? 0 : 2, .4); if (alive && hyp(p.x - q.x, p.y - q.y) <= q.r + .15) bruHit(e, w, q.dmg, q.src); q.on = false; }
      continue; }
    q.t += dt; if (q.t >= (q.life || 0)) q.on = false; }
}

// ---------------------------------------------------------------- the sentry
function turretFrame(e, s, w, F, b) {
  e.bruLife = (Number(e.bruLife) || BRUISER.turret.life) - w.dt;
  if (e.dead) { clearBruPools(e); return true; }
  if (e.bruLife <= 0 || b.alive === 0) { endTurret(e, w, b.alive === 0 ? null : BRUISER.text.turretDown); return true; } // its time, or its trio gone
  if (e.bruOwner && !ownerStands(e, w)) { endTurret(e, w, null); return true; } // an empowered Bailiff's own sentry goes with it (death cleanup, 2026-12-29)
  tickPools(e, w, F, b);
  if (!e.bruHeading) bruFace(e, w.player.x - e.x, w.player.y - e.y);
  e.speedMultiplier = 0; return false;
}
function ownerStands(e, w) { for (const q of w.enemies || []) if (q.id === e.bruOwner) return !q.dead && q.hp > 0; return false; }
export function endTurret(q, w = null, text = null) { if (!q || q.dead) return; q.hp = 0; q.dead = true; q.noRewards = true; q.rewarded = true; q.bruGone = true; clearBruPools(q); if (text) w?.say?.(text); const b = boardOf(q); if (b && b.turret === q) b.turret = null; }

// ---------------------------------------------------------------- the grab (mash-out only, no prompt)
export function grabTick(e, dt, G) {
  const n = Math.max(0, Math.floor(Number(e.bruMash) || 0)); e.bruMash = 0; let left = Number(e.bruGrabLeft) || 0;
  if (n > 0) left = Math.max(Math.min(left, G.floor), left - n * G.mash);
  e.bruGrabLeft = left = Math.max(0, left - Math.max(0, Number(dt) || 0)); return left;
}
function letGo(e, s, w, push = 0) {
  w.release?.(e); if (s?.data && BRUISER_GRABS.includes(s.attack)) s.data.done = true;
  if (push > 0 && w.player.hp > 0) { const p = w.player, dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; w.throwPlayer?.(e, { x: dx / m, y: dy / m }, push); }
  e.bruHolding = false; e.bruGrabLeft = 0; e.bruMash = 0; e.bruLift = 0;
  const b = boardOf(e); if (b && b.holder === e) { b.holder = null; b.grabAt = Math.max(b.grabAt, b.clock + BRUISER.grab.gap); }
}
export const grabHold = (G) => G.lift + G.ticks * G.every + .05;

// ---------------------------------------------------------------- readiness
export function bruCan(e, s, w, id) {
  const A = A_(id); if (!A) return true; if (A.scheduled) return false;
  if (A.who && !A.who.includes(e.kind)) return false;
  const b = boardOf(e), p = w.player;
  if (id === "bruGrab" && (!(p?.hp > 0) || w.held?.(e) || (Number(p?.heldUntil) > (Number(w.now) || 0) && p?.heldBy != null))) return false;
  if (id === "bruGrenade") { if (bruLive(e, "nades") >= BRUISER.grenade.perRobot) return false; if (!grenadeSpot(e, w, NADE_AT)) return false; }
  if (id === "bruTurret" && !w.spawnMinion) return false;
  if (A.empowered && !e.bruEmpowered) return false; // the empowered moves: only the Listener's Bailiffs
  if (id === "bruOrb" && empState(e).ball.stage) return false; // one ball at a time
  if (id === "bruTurret" && e.bruEmpowered) return empTurretRoom(e, w); // its own sentry, on its own clock (not the trio's one)
  if (id === "bruLodestone" && !w.pull) return false;
  if (id === "bruSwat" && b && b.relay) return false;
  return squadAllows(e, w, id);
}
const NADE_AT = { x: 0, y: 0, flush: false };
export function bruTick(e, s, w, p) {
  if (s.attack || s.broken > 0 || e.hitStun > 0) return false;
  bruTurn(e, p.x, p.y, BRUISER.turn, w.dt);
  const b = boardOf(e); if (b?.relay || (b?.holder && b.holder !== e)) { if (!isBruiserTurret(e)) e.bruAim = Math.min(1, (Number(e.bruAim) || 0) + w.dt * 3); } // covering: guns up
  return false;
}

// A landing spot kept off its kin: an ally within `apart` of it moves the spot aside (along (px, py)), where the ground is open.
function clearOfKin(e, w, spot, px, py) { const b = boardOf(e); if (!b) return; for (const m of b.members) { if (!m || m === e || m.dead) continue; if (hyp(m.x - spot.x, m.y - spot.y) >= BRUISER.apart) continue;
  for (const sg of [1, -1]) { const x = spot.x + px * sg * BRUISER.apart, y = spot.y + py * sg * BRUISER.apart; if ((!w.open || w.open(x, y)) && hyp(m.x - x, m.y - y) >= BRUISER.apart) { spot.x = x; spot.y = y; return; } } } }
// ---------------------------------------------------------------- the moves
// A body's rush or a claw's reach along `dir` from its centre: the capsule its hit sweeps (`len` along, `half` either side; tells-minor.ts).
const lane = (e, s, dir, len, half) => { s.tele = { type: "lane", aim: { x: dir.x, y: dir.y }, length: len, width: half, capsule: true }; };
// Fire: the gun raised, a lane marked along each round's line for the wind-up; then the rounds (a rifle burst, the cannon's slugs, the
// pistol's fan), each flying on its own.
function aimLines(e, s) { const G = BRUISER.guns[BRUISERS[e.kind]?.gun || "rifle"], d = s.data, a = Math.atan2(d.aim.y, d.aim.x), n = G.fan ? G.rounds : 1; d.lines = n; d.a0 = a - G.spread * (n - 1) / 2; return G; }
function muzzle(e, out) { const h = bruHeading(e), r = bruRadius(e) + .25; out.x = e.x + h.x * r - h.y * .18; out.y = e.y + h.y * r + h.x * .18; return out; }
const MZ = { x: 0, y: 0 };
function fireRound(e, w, a, G, dmg, src) { const F = bruPools(e), q = take(F.shots); if (!q) return; muzzle(e, MZ); Object.assign(q, { on: true, x: MZ.x, y: MZ.y, vx: Math.cos(a) * G.speed, vy: Math.sin(a) * G.speed, r: G.r, life: G.life, dmg, src }); bruBurst(e, MZ.x, MZ.y, .2, 1, .15); }
// Every move's wind-up is held to the world-beast floor (beast-tells.ts beastWindup) before it starts (its pace already in s.t).
const floored = (table) => { for (const id of Object.keys(table)) { const f = table[id]; table[id] = (e, s, w, a) => { s.t = beastWindup(s.t); return f(e, s, w, a); }; } return table; };
export const BRUISER_START = floored({
  bruFire(e, s, w) { const G = aimLines(e, s), d = s.data; s.windupTotal = s.t; d.n = 0; d.k = 0; bruFace(e, d.aim.x, d.aim.y);
    for (let i = 0; i < d.lines; i++) { const a = d.a0 + G.spread * i; bruHazard(e, "lane", e.x, e.y, { ax: Math.cos(a), ay: Math.sin(a), len: G.speed * G.life * .8, w: BRUISER.shotLane, warn: s.t, life: G.gap * G.rounds + .2, src: "bruFire" }); fireTell(e, w, "fire", a, G, s.t, "bruFire"); }
    pose(e, "aim", 0); },
  bruGrenade(e, s, w) { const d = s.data; s.windupTotal = s.t; const at = grenadeSpot(e, w, NADE_AT); d.spot = at ? { x: at.x, y: at.y } : { x: w.player.x, y: w.player.y }; bruFace(e, d.spot.x - e.x, d.spot.y - e.y);
    const b = boardOf(e); if (b) b.nadeAt = b.clock + 3.5; pose(e, "throwWind", 0); },
  bruTurret(e, s, w) { const d = s.data, T = BRUISER.turret; s.windupTotal = s.t; bruFace(e, d.aim.x, d.aim.y); const len = Math.min(T.ahead, ray(w, e, d.aim, T.ahead));
    d.spot = { x: e.x + d.aim.x * len, y: e.y + d.aim.y * len }; const b = boardOf(e); if (b) b.turretAt = b.clock + 4; s.tele = null; pose(e, "deploy", 0); },
  bruGrab(e, s) { const G = BRUISER.grab, d = s.data; bruFace(e, d.aim.x, d.aim.y); d.from = { x: e.x, y: e.y }; d.caught = false; d.done = false; d.run = 0; d.n = 0; d.t = 0;
    s.windupTotal = s.t; lane(e, s, d.aim, G.reach, bruRadius(e) + G.width); pose(e, "grabWind", 0); }, // grabRun: it lurches `reach` and seizes within its body + `width`
  bruLink(e, s, w) { const b = boardOf(e), d = s.data; s.windupTotal = s.t; d.lines = 0; if (b) b.linkAt = b.clock + 7;
    const M = b ? b.members.filter(Boolean) : [e]; // (a move start: at most three)
    for (let i = 0; i < M.length; i++) for (let j = i + 1; j < M.length; j++) { const q = bruHazard(e, "line", M[i].x, M[i].y, { x2: M[j].x, y2: M[j].y, w: BRUISER.link.width, warn: s.t, life: A_("bruLink").active + .1, dmg: bruDmg(e, "bruLink"), src: "bruLink" });
      if (q) { d.lines++; q.tell = mark(e, "line", q.x, q.y, { a: Math.atan2(q.y2 - q.y, q.x2 - q.x), len: hyp(q.x2 - q.x, q.y2 - q.y), half: q.w, warn: s.t, src: "bruLink" }); } } // segDist to the line: a capsule
    for (const m of M) if (m !== e && !m.pack?.attack) { m.bruPose = "linkWind"; m.bruK = 0; m.bruLinked = s.seq; }
    s.tele = null; pose(e, "linkWind", 0); },
  bruSwat(e, s, w) { relayStart(e, s, w); },
  bruCatch(e, s) { s.windupTotal = s.t; pose(e, "catchWind", 0); },
  // the sword
  bruSlash(e, s) { const d = s.data, h = bruHeading(e); bruFace(e, d.aim.x, d.aim.y); s.windupTotal = s.t; s.tele = { type: "arc", aim: { x: h.x, y: h.y }, radius: bruRadius(e) + BRUISER.slash.radius, arc: BRUISER.slash.arc }; pose(e, "slashWind", 0); },
  bruLunge(e, s, w) { const d = s.data, L = BRUISER.lunge; bruFace(e, d.aim.x, d.aim.y); d.len = Math.min(L.dist, ray(w, e, d.aim, L.dist)); d.left = 0; d.hit = false; s.windupTotal = s.t; lane(e, s, d.aim, d.len, bruRadius(e) + L.hitR); pose(e, "lungeWind", 0); }, // dashRun: its body strikes within its radius + hitR all along the rush
  bruCleave(e, s, w) { const d = s.data, C = BRUISER.cleave, p = w.player, dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1, ux = dx / m, uy = dy / m, len = Math.min(C.range, m, ray(w, e, { x: ux, y: uy }, C.range));
    bruFace(e, ux, uy); d.from = { x: e.x, y: e.y }; d.spot = { x: e.x + ux * Math.max(0, len - .2), y: e.y + uy * Math.max(0, len - .2) }; d.k = 0; clearOfKin(e, w, d.spot, -uy, ux); s.windupTotal = s.t; s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: C.r }; pose(e, "cleaveWind", 0); },
  // the axe
  bruHew(e, s) { const d = s.data, H = BRUISER.hew; bruFace(e, d.aim.x, d.aim.y); const f = bruRadius(e) + H.reach * .7; d.spot = { x: e.x + d.aim.x * f, y: e.y + d.aim.y * f }; s.windupTotal = s.t; s.tele = { type: "circle", x: d.spot.x, y: d.spot.y, radius: H.r }; pose(e, "hewWind", 0); },
  bruSpin(e, s) { s.windupTotal = s.t; s.data.hit = false; s.tele = { type: "circle", x: e.x, y: e.y, radius: BRUISER.spin.r + bruRadius(e) * .5 }; pose(e, "spinWind", 0); },
  bruQuake(e, s, w) { const d = s.data, Q = BRUISER.quake; bruFace(e, d.aim.x, d.aim.y); s.windupTotal = s.t; d.laid = 0;
    for (let i = 0; i < Q.steps; i++) { const dist = Q.first + i * Q.every; if (ray(w, e, d.aim, dist + .1) < dist) break; const q = bruHazard(e, "ring", e.x + d.aim.x * dist, e.y + d.aim.y * dist, { r: Q.r, warn: s.t + i * Q.lag, dmg: bruDmg(e, "bruQuake"), src: "bruQuake" }); if (q) { d.laid++; q.tell = mark(e, "quake", q.x, q.y, { r: q.r, warn: q.warn, src: "bruQuake" }); } }
    s.tele = null; pose(e, "quakeWind", 0); },
  // the claw
  bruRake(e, s) { const d = s.data, h = bruHeading(e); bruFace(e, d.aim.x, d.aim.y); d.n = 0; d.side = hashSeed(`${e.id}:rake:${s.seq}`) % 2 ? 1 : -1; s.windupTotal = s.t; s.tele = { type: "arc", aim: { x: h.x, y: h.y }, radius: bruRadius(e) + BRUISER.rake.radius, arc: BRUISER.rake.arc }; pose(e, "rakeWind", 0); },
  bruPierce(e, s, w) { const d = s.data, L = BRUISER.pierce; bruFace(e, d.aim.x, d.aim.y); d.len = Math.min(L.dist, ray(w, e, d.aim, L.dist)); d.hit = false; d.k = 0; s.windupTotal = s.t; lane(e, s, d.aim, bruRadius(e) + d.len, L.width); pose(e, "pierceWind", 0); }, // pierceRun: the claw reaches its radius + len
  bruLodestone(e, s) { const d = s.data, L = BRUISER.lodestone, h = bruHeading(e); bruFace(e, d.aim.x, d.aim.y); s.windupTotal = s.t; d.k = 0;
    s.tele = { type: "arc", aim: { x: h.x, y: h.y }, radius: bruRadius(e) + L.range, arc: L.cone, sev: "force" }; pose(e, "lodeWind", 0); }, // the cone pulls (no harm): its blow is the snap's circle
  // the empowered Bailiffs' (BRUISER_EMPOWERED)
  bruRocket(e, s, w) { const d = s.data; bruFace(e, d.aim.x, d.aim.y); d.n = 0; d.step = "wind"; d.left = 0; d.hit = false; d.k = 0; aimRocket(e, s, w); s.windupTotal = s.t; pose(e, "lungeWind", 0); e.bruRocket = 0; },
  bruOrb(e, s) { s.windupTotal = s.t; const B = empState(e).ball; B.stage = "charge"; B.t = 0; B.held = 0; pose(e, "aim", 0); },
  // the sentry's
  bruTurretBurst(e, s, w) { const d = s.data, T = BRUISER.turret; bruFace(e, d.aim.x, d.aim.y); s.windupTotal = s.t; d.n = 0; d.k = 0; bruHazard(e, "lane", e.x, e.y, { ax: d.aim.x, ay: d.aim.y, len: T.range, w: BRUISER.shotLane, warn: s.t, life: T.gap * T.rounds + .2, src: "bruTurretBurst" }); fireTell(e, w, "fire", Math.atan2(d.aim.y, d.aim.x), { speed: T.speed, r: T.r, life: T.roundLife }, s.t, "bruTurretBurst"); pose(e, "aim", 0); },
});
const wind = (e, s, name) => { const tot = s.windupTotal || 1; pose(e, name, 1 - Math.max(0, s.t) / tot); };
const strikeK = (e, s, name, total) => pose(e, name, 1 - Math.max(0, s.t) / (total || 1));
function simpleEnd(e, s, id) { if (s.phase === "active") { if (s.t <= 0) { pose(e, null, 0); toPhase(s, "recover", A_(id).recover); } return true; } if (s.phase === "recover") { if (s.t <= 0) pose(e, null, 0); return true; } return false; }
export const BRUISER_RUN = {
  bruFire(e, s, w) { const d = s.data, G = BRUISER.guns[BRUISERS[e.kind]?.gun || "rifle"] || BRUISER.guns.rifle;
    if (s.phase === "windup") { e.bruAim = Math.min(1, (Number(e.bruAim) || 0) + w.dt * 4); wind(e, s, "aim"); if (s.t <= 0) { s.tele = null; d.k = 0; pose(e, "fire", 0); toPhase(s, "active", A_("bruFire").active); } return; }
    if (s.phase === "active") { d.k += w.dt; const due = G.fan ? 1 : Math.min(G.rounds, 1 + Math.floor(d.k / G.gap));
      while (d.n < (G.fan ? 1 : due)) { if (G.fan) for (let i = 0; i < d.lines; i++) fireRound(e, w, d.a0 + G.spread * i, G, bruDmg(e, "bruFire", G.share), "bruFire"); else fireRound(e, w, d.a0, G, bruDmg(e, "bruFire", G.share), "bruFire"); d.n++; }
      pose(e, "fire", (d.k % Math.max(.08, G.gap || .2)) / Math.max(.08, G.gap || .2));
      if (s.t <= 0) { toPhase(s, "recover", A_("bruFire").recover); } return; }
    if (s.t <= 0) pose(e, null, 0);
  },
  bruGrenade(e, s, w) { const d = s.data, N = BRUISER.grenade;
    if (s.phase === "windup") { wind(e, s, "throwWind"); if (s.t <= 0) { const F = bruPools(e), q = take(F.nades);
        if (q) { muzzle(e, MZ); Object.assign(q, { on: true, x0: e.x, y0: e.y, x1: d.spot.x, y1: d.spot.y, t: 0, flight: N.flight, fuse: N.fuse, r: N.r, dmg: bruDmg(e, "bruGrenade"), stage: "fly" }); F.nadesThrown++; q.tell = mark(e, "nade", q.x1, q.y1, { r: N.r, warn: N.flight + N.fuse, src: "bruGrenade" }); }
        pose(e, "throw", 0); toPhase(s, "active", A_("bruGrenade").active); } return; }
    if (s.phase === "active") { strikeK(e, s, "throw", A_("bruGrenade").active); } simpleEnd(e, s, "bruGrenade");
  },
  bruTurret(e, s, w) { const d = s.data;
    if (s.phase === "windup") { wind(e, s, "deploy"); if (s.t <= 0) { deployTurret(e, s, w, d.spot); pose(e, "deploy", 1); toPhase(s, "active", A_("bruTurret").active); } return; }
    simpleEnd(e, s, "bruTurret");
  },
  bruGrab(e, s, w) { grabRun(e, s, w); },
  bruLink(e, s, w) { const d = s.data, b = boardOf(e);
    if (s.phase === "windup") { wind(e, s, "linkWind"); if (b) for (const m of b.members) if (m && m !== e && m.bruLinked === s.seq && !m.pack?.attack) { m.bruPose = "linkWind"; m.bruK = e.bruK; }
      if (s.t <= 0) { const p = w.player; let hit = false; for (const q of bruPools(e).hz) { if (!q.on || q.kind !== "line" || q.src !== "bruLink") continue; if (!hit && p.hp > 0 && segDist(p.x, p.y, q.x, q.y, q.x2, q.y2) <= q.w + .2) hit = true; bruBurst(e, (q.x + q.x2) / 2, (q.y + q.y2) / 2, .6, 1, .3); }
        if (hit) bruHit(e, w, bruDmg(e, "bruLink"), "bruLink"); pose(e, "link", 0); toPhase(s, "active", A_("bruLink").active); } return; }
    if (s.phase === "active") { strikeK(e, s, "link", A_("bruLink").active); if (s.t <= 0 && b) for (const m of b.members) if (m && m.bruLinked === s.seq) { m.bruLinked = 0; if (!m.pack?.attack) pose(m, null, 0); } }
    simpleEnd(e, s, "bruLink");
  },
  bruSwat(e, s, w) { relaySwatRun(e, s, w); },
  bruCatch(e, s, w) { catchRun(e, s, w); },
  bruSlash(e, s, w) { const d = s.data, p = w.player, S = BRUISER.slash;
    if (s.phase === "windup") { wind(e, s, "slashWind"); if (s.t <= 0) { s.tele = null; const h = bruHeading(e); if (p.hp > 0 && inArc(e, p.x, p.y, h.x, h.y, bruRadius(e) + S.radius + .2, S.arc)) { if (bruHit(e, w, bruDmg(e, "bruSlash"), "bruSlash")) { const m = hyp(p.x - e.x, p.y - e.y) || 1; w.throwPlayer?.(e, { x: (p.x - e.x) / m, y: (p.y - e.y) / m }, S.push); } }
        bruBurst(e, e.x + h.x * 1.2, e.y + h.y * 1.2, .7, 0, .25); pose(e, "slash", 0); toPhase(s, "active", A_("bruSlash").active); } return; }
    if (s.phase === "active") strikeK(e, s, "slash", A_("bruSlash").active); simpleEnd(e, s, "bruSlash");
  },
  bruLunge(e, s, w) { dashRun(e, s, w, BRUISER.lunge, "bruLunge", "lunge"); },
  bruPierce(e, s, w) { pierceRun(e, s, w); },
  bruCleave(e, s, w) { const d = s.data, C = BRUISER.cleave, p = w.player;
    if (s.phase === "windup") { wind(e, s, "cleaveWind"); if (s.t <= 0) { d.k = 0; pose(e, "cleave", 0); toPhase(s, "active", A_("bruCleave").active); } return; }
    if (s.phase === "active") { d.k += w.dt; const u = Math.min(1, d.k / C.flight);
      if (!d.landed) { const nx = d.from.x + (d.spot.x - d.from.x) * u, ny = d.from.y + (d.spot.y - d.from.y) * u; if (!w.open || w.open(nx, ny)) { e.x = nx; e.y = ny; } e.bruAir = Math.sin(Math.PI * u) * C.leap; pose(e, "cleave", u * .7);
        if (u >= 1) { d.landed = true; e.bruAir = 0; s.tele = null; bruBurst(e, d.spot.x, d.spot.y, C.r, 0, .45); w.shake?.(.14, .2); if (p.hp > 0 && hyp(p.x - d.spot.x, p.y - d.spot.y) <= C.r + .15) bruHit(e, w, bruDmg(e, "bruCleave"), "bruCleave"); } }
      else pose(e, "cleave", .7 + .3 * Math.min(1, (d.k - C.flight) / .25));
      if (s.t <= 0) { e.bruAir = 0; toPhase(s, "recover", A_("bruCleave").recover); } return; }
    if (s.t <= 0) pose(e, null, 0);
  },
  bruHew(e, s, w) { const d = s.data, H = BRUISER.hew, p = w.player;
    if (s.phase === "windup") { wind(e, s, "hewWind"); if (s.t <= 0) { s.tele = null; bruBurst(e, d.spot.x, d.spot.y, H.r, 0, .35); w.shake?.(.12, .18); if (p.hp > 0 && hyp(p.x - d.spot.x, p.y - d.spot.y) <= H.r + .15) bruHit(e, w, bruDmg(e, "bruHew"), "bruHew"); pose(e, "hew", 0); toPhase(s, "active", A_("bruHew").active); } return; }
    if (s.phase === "active") strikeK(e, s, "hew", A_("bruHew").active); simpleEnd(e, s, "bruHew");
  },
  bruSpin(e, s, w) { const d = s.data, S = BRUISER.spin, p = w.player;
    if (s.phase === "windup") { wind(e, s, "spinWind"); if (s.t <= 0) { pose(e, "spin", 0); toPhase(s, "active", A_("bruSpin").active); } return; }
    if (s.phase === "active") { strikeK(e, s, "spin", A_("bruSpin").active); if (!d.hit && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= S.r + bruRadius(e) * .5 + .15) { d.hit = true; bruHit(e, w, bruDmg(e, "bruSpin"), "bruSpin"); }
      if (s.t <= 0) { s.tele = null; bruBurst(e, e.x, e.y, S.r, 0, .3); pose(e, null, 0); toPhase(s, "recover", A_("bruSpin").recover); } return; }
    if (s.t <= 0) pose(e, null, 0);
  },
  bruQuake(e, s, w) { if (s.phase === "windup") { wind(e, s, "quakeWind"); if (s.t <= 0) { pose(e, "quake", 0); w.shake?.(.08, .15); toPhase(s, "active", A_("bruQuake").active); } return; }
    if (s.phase === "active") strikeK(e, s, "quake", A_("bruQuake").active); simpleEnd(e, s, "bruQuake"); },
  bruRake(e, s, w) { const d = s.data, R = BRUISER.rake, p = w.player, A = A_("bruRake");
    if (s.phase === "windup") { wind(e, s, "rakeWind"); if (s.t <= 0) { d.n = 0; d.k = 0; toPhase(s, "active", A.active); } return; }
    if (s.phase === "active") { d.k += w.dt; const due = d.k >= R.second ? 2 : 1;
      while (d.n < due) { d.n++; const h = bruHeading(e); if (p.hp > 0 && inArc(e, p.x, p.y, h.x, h.y, bruRadius(e) + R.radius + .2, R.arc)) bruHit(e, w, bruDmg(e, "bruRake"), "bruRake"); bruBurst(e, e.x + h.x * 1.1, e.y + h.y * 1.1, .55, 0, .2); }
      pose(e, "rake", Math.min(1, d.k / (A.active || 1))); if (d.n >= 2) s.tele = null;
      if (s.t <= 0) { pose(e, null, 0); toPhase(s, "recover", A.recover); } return; }
    if (s.t <= 0) pose(e, null, 0);
  },
  bruLodestone(e, s, w) { const d = s.data, L = BRUISER.lodestone, p = w.player, A = A_("bruLodestone");
    if (s.phase === "windup") { wind(e, s, "lodeWind"); if (s.t <= 0) { d.k = 0; pose(e, "lode", 0); toPhase(s, "active", A.active); } return; }
    if (s.phase === "active") { d.k += w.dt; const h = bruHeading(e), f = bruRadius(e) + L.snapReach * .6;
      if (d.k < L.hold) { pose(e, "lode", d.k / L.hold * .6); if (p.hp > 0 && inArc(e, p.x, p.y, h.x, h.y, bruRadius(e) + L.range, L.cone)) w.pull?.(e, L.pull * w.dt, bruRadius(e) + L.range + .5); if (!d.snapAt) { d.snapAt = { x: e.x + h.x * f, y: e.y + h.y * f }; s.tele = { type: "circle", x: d.snapAt.x, y: d.snapAt.y, radius: L.snap, left: L.hold, total: L.hold }; } if (s.tele) s.tele.left = Math.max(0, L.hold - d.k); }
      else if (!d.snapped) { d.snapped = true; s.tele = null; bruBurst(e, d.snapAt.x, d.snapAt.y, L.snap, 0, .3); if (p.hp > 0 && hyp(p.x - d.snapAt.x, p.y - d.snapAt.y) <= L.snap + .15) bruHit(e, w, bruDmg(e, "bruLodestone"), "bruLodestone"); pose(e, "lode", .8); }
      if (s.t <= 0) { pose(e, null, 0); toPhase(s, "recover", A.recover); } return; }
    if (s.t <= 0) pose(e, null, 0);
  },
  bruRocket(e, s, w) { rocketRun(e, s, w); },
  bruOrb(e, s, w) { const B = empState(e).ball, E = BRUISER_EMPOWERED.ball;
    if (s.phase === "windup") { wind(e, s, "aim"); B.t = 1 - Math.max(0, s.t) / (s.windupTotal || 1);
      if (s.t <= 0) { const p = w.player, d = hyp(p.x - e.x, p.y - e.y), b = boardOf(e), cadence = !b || pinned(w) || b.clock - (Number.isFinite(b.ballAt) ? b.ballAt : -1e9) >= E.gap;
        if (cadence && !b?.relay && frac(`${e.id}:orb:${s.seq}`) < E.launchNow && d >= E.range[0] && d <= E.range[1]) ballAim(e, w); else { B.stage = "carry"; B.held = 0; B.contactAt = 0; }
        w.cue?.("bruOrbCharged", e.x, e.y); pose(e, null, 0); toPhase(s, "active", A_("bruOrb").active); } return; }
    simpleEnd(e, s, "bruOrb"); },
  bruTurretBurst(e, s, w) { const d = s.data, T = BRUISER.turret, G = { speed: T.speed, r: T.r, life: T.roundLife };
    if (s.phase === "windup") { wind(e, s, "aim"); if (s.t <= 0) { d.k = 0; toPhase(s, "active", A_("bruTurretBurst").active); } return; }
    if (s.phase === "active") { d.k += w.dt; while (d.n < Math.min(T.rounds, 1 + Math.floor(d.k / T.gap))) { fireRound(e, w, Math.atan2(d.aim.y, d.aim.x), G, bruDmg(e, "bruTurretBurst"), "bruTurretBurst"); d.n++; } pose(e, "fire", (d.k % T.gap) / T.gap); }
    simpleEnd(e, s, "bruTurretBurst");
  },
};
function dashRun(e, s, w, L, id, name) { const d = s.data, p = w.player, A = A_(id);
  if (s.phase === "windup") { wind(e, s, name + "Wind"); if (s.t <= 0) { s.tele = null; d.left = L.time; pose(e, name, 0); toPhase(s, "active", A.active); } return; }
  if (s.phase === "recover") { if (s.t <= 0) pose(e, null, 0); return; }
  if (d.left > 0) { d.left -= w.dt; const step = d.len / L.time * w.dt, blocked = kinAhead(e, d.aim.x, d.aim.y, step), ok = !blocked && lurch(e, w, d.aim.x, d.aim.y, step); pose(e, name, 1 - Math.max(0, d.left) / L.time);
    if (!d.hit && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= bruRadius(e) + L.hitR + .35) { d.hit = true; if (bruHit(e, w, bruDmg(e, id), id)) bruBurst(e, p.x, p.y, .45, 0, .25); }
    if (!ok) d.left = 0; }
  if (s.t <= 0) { pose(e, null, 0); toPhase(s, "recover", A.recover); } }
function kinAhead(e, ux, uy, step = 0) { const b = boardOf(e); if (!b) return false; for (const m of b.members) { if (!m || m === e || m.dead) continue; const dx = m.x - e.x, dy = m.y - e.y; if (dx * ux + dy * uy > 0 && hyp(dx, dy) < BRUISER.kinStop + step) return true; } return false; }
// The claw on its piston: the body stays, the claw shoots out along the lane and back.
function pierceRun(e, s, w) { const d = s.data, L = BRUISER.pierce, p = w.player, A = A_("bruPierce");
  if (s.phase === "windup") { wind(e, s, "pierceWind"); if (s.t <= 0) { d.k = 0; toPhase(s, "active", A.active); } return; }
  if (s.phase === "active") { d.k += w.dt; const u = Math.min(1, d.k / L.time), reach = bruRadius(e) + d.len * u; pose(e, "pierce", u);
    if (!d.hit && p.hp > 0 && segDist(p.x, p.y, e.x, e.y, e.x + d.aim.x * reach, e.y + d.aim.y * reach) <= L.width + .2) { d.hit = true; if (bruHit(e, w, bruDmg(e, "bruPierce"), "bruPierce")) bruBurst(e, p.x, p.y, .4, 0, .2); }
    if (u >= 1) s.tele = null; if (s.t <= 0) { pose(e, null, 0); toPhase(s, "recover", A.recover); } return; }
  if (s.t <= 0) pose(e, null, 0); }
function grabRun(e, s, w) {
  const d = s.data, p = w.player, G = BRUISER.grab, A = A_("bruGrab"), b = boardOf(e);
  if (s.phase === "windup") { wind(e, s, "grabWind"); if (s.t <= 0) { s.tele = null; pose(e, "grabRun", 0); toPhase(s, "active", A.active); } return; }
  if (s.phase === "recover") { if (s.t <= 0) pose(e, null, 0); return; }
  if (!d.caught) {
    d.run += w.dt; const step = G.reach / G.run * w.dt; if (d.run <= G.run && !kinAhead(e, d.aim.x, d.aim.y, step)) lurch(e, w, d.aim.x, d.aim.y, step); pose(e, "grabRun", Math.min(1, d.run / G.run));
    const busy = !!(b && b.holder && b.holder !== e);
    if (!busy && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= bruRadius(e) + G.width + .25 && w.spinoHold?.(e, grabHold(G) + G.guard)) {
      d.caught = true; d.t = 0; e.bruGrabLeft = e.bruGrabTotal = grabHold(G); e.bruMash = 0; e.bruHolding = true; if (b) b.holder = e; pose(e, "grabHold", 0); w.say?.(BRUISER.text.grab); w.shake?.(.1, .15); return; }
    if (d.run > G.run + .1) { pose(e, null, 0); toPhase(s, "recover", A.recover + G.whiff); }
    return; }
  if (d.done) { if (s.phase === "active") toPhase(s, "recover", A.recover); return; }
  if (!(p.hp > 0)) { letGo(e, s, w); toPhase(s, "recover", A.recover); return; }
  d.t += w.dt; const h = bruHeading(e), left = grabTick(e, w.dt, G); e.bruLift = Math.min(1, d.t / G.lift);
  w.carry?.(e.x + h.x * G.carry, e.y + h.y * G.carry);
  pose(e, d.t >= G.lift ? "shock" : "grabHold", d.t >= G.lift ? ((d.t - G.lift) % G.every) / G.every : d.t / G.lift);
  if (d.t >= G.lift && d.n < G.ticks && d.t >= G.lift + d.n * G.every) { d.n++; bruHit(e, w, bruDmg(e, "bruGrab", G.share), "bruGrab", { piercing: true, grab: true }); bruBurst(e, p.x, p.y, .55, 1, .25); if (d.n === 1) w.say?.(BRUISER.text.shock); }
  if (!(left > 0) || s.t <= 0) {
    if (d.n < G.ticks) { letGo(e, s, w, .8); w.say?.(BRUISER.text.slipped); pose(e, null, 0); toPhase(s, "recover", A.recover); return; } // struggled free: no end blow
    letGo(e, s, w, .5); bruHit(e, w, bruDmg(e, "bruGrab", G.end), "bruGrab", { piercing: true, grab: true }); w.stun?.(G.knock); w.shake?.(.12, .2); bruBurst(e, p.x, p.y, .8, 0, .4); w.say?.(BRUISER.text.thrown); pose(e, "toss", 0); toPhase(s, "recover", A.recover); }
}
function deployTurret(e, s, w, spot) {
  const b = boardOf(e); if (!w.spawnMinion || (b && b.turret && !e.bruEmpowered) || (e.bruEmpowered && !empTurretRoom(e, w))) return null;
  const x = spot && (!w.open || w.open(spot.x, spot.y)) ? spot.x : e.x, y = spot && (!w.open || w.open(spot.x, spot.y)) ? spot.y : e.y, n = b ? (b.turretSeq = (Number(b.turretSeq) || 0) + 1) : 1;
  const c = w.spawnMinion(e, TURRET_KIND, x, y, n); if (!c) return null;
  tuneTurret(c, e); Object.assign(c, { id: `${e.bruTrio || e.id}:turret:${Math.round(Number(w.now) || 0)}:${n}`, bruTrio: e.bruTrio || "", bruLife: BRUISER.turret.life, packAttacks: [...TURRET_MOVES], packBossAttacks: [], brain: "trio" });
  if (e.bruEmpowered) { Object.assign(c, { bruOwner: e.id, bruEmpowered: e.bruEmpowered, id: `${e.id}:turret:${n}:${Math.round((Number(empState(e).clock) || 0) * 1000)}` }); e.bruTurretAt = (Number(empState(e).clock) || 0) + BRUISER_EMPOWERED.turret.gap; }
  bruPools(c); bruFace(c, w.player.x - x, w.player.y - y); if (b) b.turret = c; bruBurst(e, x, y, .6, 1, .35); w.say?.(BRUISER.text.turret); return c;
}

// ---------------------------------------------------------------- the Swat Relay (no mash-out: the opening is the tell)
// relayStart (the swatter's START): its lane marked; the catchers (free robots, nearest its spot first) chosen and sent walking to their
// marked spots (bruCatch); the board's relay record made. The chain runs on the board (relayTick), the swatter's own RUN charges.
const RELAY_SPOT = (x, y) => ({ x, y });
function relayStart(e, s, w) {
  const R = BRUISER.relay, d = s.data, b = boardOf(e), p = w.player; bruFace(e, d.aim.x, d.aim.y);
  const dist = Math.min(A_("bruSwat").range[1], hyp(p.x - e.x, p.y - e.y) + .6, ray(w, e, d.aim, 7)); d.len = dist; d.left = 0; d.hit = false; s.windupTotal = s.t;
  lane(e, s, d.aim, dist, bruRadius(e) + .55); pose(e, "swatWind", 0); // relaySwatRun: the swat lands within its radius + .55 all along the charge
  if (!b) return;
  b.relayAt = b.clock + R.cooldown; // (a relay begun, whatever comes of it, waits its whole cooldown)
  const first = hashSeed(`${e.id}:relay:${s.seq}`) % 2 ? 1 : -1, ex = e.x + d.aim.x * dist, ey = e.y + d.aim.y * dist;
  const turn = (ux, uy, a) => { const c = Math.cos(a), sn = Math.sin(a); return { x: ux * c - uy * sn, y: ux * sn + uy * c }; };
  const free = b.members.filter((m) => m && m !== e && !m.dead && !m.pack?.attack && !(m.hitStun > 0)); // at most two
  // A catcher must walk to its spot before she gets there (its walking pace × the time until she lands there, `reachK` of it to spare);
  // the spots turn to whichever side asks the shorter walk. With no one able to reach the first spot, it is a lone swat.
  const pace = (m) => (Number(m.bruBaseSpeed) || 1) * R.walk * R.catchSpeed, until = (k) => s.t + R.charge + (k + 1) * (R.flight + R.beat);
  let catchers = [], spots = [], bestCost = Infinity;
  for (const side of [first, -first]) { const d1 = turn(d.aim.x, d.aim.y, side * R.catchTurn), s1 = RELAY_SPOT(ex + d1.x * R.catchAhead, ey + d1.y * R.catchAhead), d2 = turn(d1.x, d1.y, -side * R.catchTurn * 2), s2 = RELAY_SPOT(s1.x + d2.x * R.catchAhead, s1.y + d2.y * R.catchAhead);
    for (const order of [[0, 1], [1, 0]]) { const cs = [], sp = []; let cost = 0;
      for (const [k, q] of [[0, s1], [1, s2]]) { const m = free[order[k]]; if (!m || (w.open && !w.open(q.x, q.y))) break; const walk = hyp(m.x - q.x, m.y - q.y); if (walk > pace(m) * until(k) * R.reachK) break; cs.push(m); sp.push(q); cost += walk; }
      const score = -cs.length * 100 + cost; if (cs.length && score < bestCost) { bestCost = score; catchers = cs; spots = sp; } } }
  b.relay = { stage: "wind", swatter: e, holder: null, catchers, spots, hop: -1, t: 0, from: { x: 0, y: 0 }, to: { x: 0, y: 0 }, lift: 0, seq: s.seq, dir: { x: d.aim.x, y: d.aim.y } };
  for (let i = 0; i < catchers.length; i++) { const m = catchers[i]; if (K?.beginAttack && m.pack) { K.beginAttack(m, m.pack, "bruCatch", w); m.pack.data.spot = spots[i]; m.pack.data.relay = s.seq; m.pack.data.order = i; } bruHazard(e, "catch", spots[i].x, spots[i].y, { r: R.catchTol, warn: 0, life: R.windup + R.charge + 3, src: "bruCatch" }); }
}
function relaySwatRun(e, s, w) {
  const R = BRUISER.relay, d = s.data, p = w.player, A = A_("bruSwat"), b = boardOf(e);
  if (s.phase === "windup") { wind(e, s, "swatWind"); if (s.t <= 0) { s.tele = null; d.left = R.charge; if (b?.relay?.swatter === e) b.relay.stage = "charge"; pose(e, "swat", 0); toPhase(s, "active", A.active); } return; }
  if (s.phase === "recover") { if (s.t <= 0) pose(e, null, 0); return; }
  if (d.left > 0) { d.left -= w.dt; const ok = lurch(e, w, d.aim.x, d.aim.y, d.len / R.charge * w.dt); pose(e, "swat", .35 * (1 - Math.max(0, d.left) / R.charge));
    if (!d.hit && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= bruRadius(e) + .55) { d.hit = true; swatLanded(e, s, w); }
    if (!ok) d.left = 0; if (d.left > 0) return; }
  if (!d.hit && b?.relay?.swatter === e && b.relay.stage === "charge") relayEnd(b, w, "missed");
  if (!d.struck) { d.struck = true; pose(e, "swat", .6); }
  if (s.phase === "active" && (!b?.relay || b.relay.swatter !== e || b.relay.stage === "done" || s.t <= 0)) { pose(e, "swat", 1); toPhase(s, "recover", A.recover); }
}
// The opening swat landed (if she was not rolling: w.hurt refuses a dodged blow, and then nothing follows).
function swatLanded(e, s, w) {
  const R = BRUISER.relay, b = boardOf(e), p = w.player, r = b?.relay;
  if (!bruHit(e, w, relayDmg(e, w, R.swat), "bruSwat")) { if (r) relayEnd(b, w, "dodged"); return; }
  bruBurst(e, p.x, p.y, .7, 0, .3); w.shake?.(.12, .18); w.say?.(BRUISER.text.swat);
  if (!r || r.swatter !== e) { knockback(e, w, s.data.aim); return; }
  r.t = 0; r.hop = 0;
  if (!catcherReady(r, 0, w) || !launch(b, r, w, e, 0)) { relayEnd(b, w, "alone"); knockback(e, w, s.data.aim); }
}
function knockback(e, w, dir) { const R = BRUISER.relay; w.throwPlayer?.(e, dir, R.knock); w.stun?.(R.stun * .5); }
// Whether catcher `i` stands ready: alive, still braced (its move unbroken), at its marked spot, and near enough her.
// `striking`: she has landed before it (within catchGap and a little); else she is about to be sent to it (within catchRange).
function catcherReady(r, i, w, striking = false) {
  const R = BRUISER.relay, m = r.catchers[i], q = r.spots[i], p = w.player; if (!m || m.dead || !(m.hp > 0) || m.pack?.attack !== "bruCatch" || m.pack?.data?.relay !== r.seq || m.pack?.data?.done) return false;
  if (striking) return hyp(m.x - q.x, m.y - q.y) <= R.catchTol && hyp(p.x - m.x, p.y - m.y) <= R.catchGap + .6; // there, beside her, at the blow
  const dd = hyp(p.x - q.x, p.y - q.y); // sending her: its mark in range of her, and it can be on the mark by the time she lands
  return dd >= R.catchRange[0] && dd <= R.catchRange[1] && hyp(m.x - q.x, m.y - q.y) <= R.catchTol + (Number(m.bruBaseSpeed) || 1) * R.walk * R.catchSpeed * (R.flight + R.beat);
}
// She flies toward catcher `i`'s marked spot, landing `catchGap` before it; the catcher must truly stand there when the blow comes (the
// strike's check: never a catch by teleport). False when the landing is not open ground (a wall, the void, a pit: the chain ends there).
function launch(b, r, w, by, i) {
  const R = BRUISER.relay, m = r.catchers[i], q = r.spots[i], p = w.player, dx = q.x - p.x, dy = q.y - p.y, dd = hyp(dx, dy) || 1, lx = q.x - dx / dd * R.catchGap, ly = q.y - dy / dd * R.catchGap;
  if (w.open && !w.open(lx, ly)) return false; if (w.bruSafe && !w.bruSafe(lx, ly)) return false;
  if (!w.spinoHold?.(by, R.flight + R.beat + .4)) return false;
  r.holder = by; r.stage = "fly"; r.hop = i; r.t = 0; r.from.x = p.x; r.from.y = p.y; r.to.x = lx; r.to.y = ly; r.lift = 0; bruFace(m, -dx, -dy); return true;
}
function relayTick(b, w) {
  const r = b.relay, R = BRUISER.relay, p = w.player, dt = w.dt;
  if (r.stage === "wind" || r.stage === "charge") { if (!r.swatter || r.swatter.dead || r.swatter.pack?.attack !== "bruSwat") relayEnd(b, w, "broken"); return; }
  if (!r.holder || r.holder.dead || !(p.hp > 0)) { relayEnd(b, w, "death"); return; }
  if (w.held && !w.held(r.holder)) { relayEnd(b, w, "fall"); return; } // the game let her go (a fall, a ward)
  r.t += dt;
  if (r.stage === "fly") { const u = Math.min(1, r.t / R.flight), x = r.from.x + (r.to.x - r.from.x) * u, y = r.from.y + (r.to.y - r.from.y) * u; r.lift = Math.sin(Math.PI * u) * R.arc;
    if ((w.open && !w.open(x, y)) || (w.bruSafe && !w.bruSafe(x, y))) { relayEnd(b, w, "wall"); return; } // she strikes a wall (or the edge) and drops there
    w.carry?.(x, y); if (u >= 1) { r.stage = "beat"; r.t = 0; r.lift = 0; } return; }
  if (r.stage === "beat" && r.t >= R.beat) {
    const i = r.hop, m = r.catchers[i]; if (!catcherReady(r, i, w, true)) { relayEnd(b, w, "catcher"); return; }
    const last = i + 1 >= r.catchers.length || !catcherReady(r, i + 1, w), pk = m.pack;
    if (!last) { if (!bruHit(m, w, relayDmg(m, w, R.swat), "bruSwat", { piercing: true, grab: true })) { relayEnd(b, w, "ward"); return; } bruBurst(m, p.x, p.y, .7, 0, .3); w.shake?.(.12, .18); m.bruStrike = "swat"; if (pk?.data) pk.data.struck = "swat";
      if (!launch(b, r, w, m, i + 1)) relayEnd(b, w, "wall"); return; }
    bruHit(m, w, relayDmg(m, w, R.slam), "bruSwat", { piercing: true, grab: true }); m.bruStrike = "slam"; if (pk?.data) pk.data.struck = "slam";
    bruBurst(m, p.x, p.y, 1.1, 0, .5); w.shake?.(.18, .25); w.say?.(BRUISER.text.slam); w.release?.(r.holder); w.stun?.(R.stun); relayEnd(b, w, "slam"); }
}
export function relayEnd(b, w, why = "") {
  const r = b.relay; if (!r) return; b.relay = null; r.stage = "done"; r.why = why; b.lastRelay = why;
  if (r.holder) { w.release?.(r.holder); }
  for (const m of r.catchers) if (m?.pack?.attack === "bruCatch" && !m.dead) { if (m.pack.data) m.pack.data.done = true; }
  if (r.swatter?.bruFx) for (const q of r.swatter.bruFx.hz) if (q.on && q.kind === "catch") q.on = false; // (the catch spots are marked on the swatter's pool)
  b.grabAt = Math.max(b.grabAt, b.clock + BRUISER.relay.grabAfter); // never chained into a grab
}
// A catcher: walks (never teleports) to its marked spot, braces facing the swat's line, waits; strikes when the relay says.
function catchRun(e, s, w) {
  const d = s.data, R = BRUISER.relay, b = boardOf(e), A = A_("bruCatch");
  if (s.phase === "recover") { if (s.t <= 0) { pose(e, null, 0); e.bruStrike = null; } return; }
  if (d.done || !b?.relay || b.relay.seq !== d.relay) { if (d.struck || e.bruStrike) { pose(e, e.bruStrike === "slam" ? "slam" : "swat", 1); } toPhase(s, "recover", A.recover); return; }
  if (e.bruStrike) { d.k = (Number(d.k) || 0) + w.dt; pose(e, e.bruStrike === "slam" ? "slam" : "swat", Math.min(1, .45 + d.k / .3)); if (d.k > .35 && e.bruStrike === "swat") { e.bruStrike = null; d.k = 0; } return; }
  const q = d.spot, dx = q.x - e.x, dy = q.y - e.y, dd = hyp(dx, dy);
  if (dd > .12) { const step = Math.min(dd, (Number(e.bruBaseSpeed) || 1) * R.walk * R.catchSpeed * w.dt); lurch(e, w, dx / dd, dy / dd, step); }
  const p = w.player; bruFace(e, p.x - e.x, p.y - e.y); pose(e, dd > .4 ? "catchWind" : "catchReady", Math.min(1, b.relay.t / .3));
  if (s.phase === "windup" && s.t <= 0) { toPhase(s, "recover", A.recover); }
}
// The Wayfarer's lift in the air while she is swatted along (both views read it; 0 otherwise), and whether she is held by the trio.
export function relayLift(e) { const b = boardOf(e); return b?.relay && b.relay.holder === e ? b.relay.lift : 0; }
export { roleOf };

// ---------------------------------------------------------------- the empowered Bailiffs (bruisers.ts BRUISER_EMPOWERED)
// Their own state (e.bruEmp, made once: a fixed trail pool and the ball) is saved with the robot, so a reload resumes the burning ground
// and a ball held or in flight exactly (dt-counted; no move resumes, as for every Bailiff). Nothing allocated a frame.
const freshTrail = () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, left: 0, hitAt: 0, born: 0 });
export function empState(e) {
  const E = BRUISER_EMPOWERED; if (e.bruEmp && e.bruEmp.v === E.version && Array.isArray(e.bruEmp.trail)) return e.bruEmp;
  e.bruEmp = { v: E.version, clock: 0, trail: poolOf(E.trail.perRobot, freshTrail), ball: { stage: "", t: 0, held: 0, x: 0, y: 0, vx: 0, vy: 0, life: 0, contactAt: 0, aimX: 1, aimY: 0 } };
  return e.bruEmp;
}
// Sentries standing: its own (owner given) or every empowered one in play, against BRUISER_EMPOWERED.turret.
// Off at once (its death, monster-pack.ts sweepFoeFx): its burning trail and its ball, wherever it was.
export function clearBruEmp(e) { const st = e?.bruEmp; if (!st) return; if (Array.isArray(st.trail)) for (const q of st.trail) if (q) q.on = false; if (st.ball) st.ball.stage = ""; }
export function empTurrets(enemies, owner = null) { let n = 0; for (const q of enemies || []) if (isBruiserTurret(q) && q.bruEmpowered && !q.dead && q.hp > 0 && (!owner || q.bruOwner === owner.id)) n++; return n; }
function empTurretRoom(e, w) { const T = BRUISER_EMPOWERED.turret; return (Number(empState(e).clock) || 0) >= (Number(e.bruTurretAt) || 0) && empTurrets(w.enemies, e) < T.perRobot && empTurrets(w.enemies) < T.cap; }
function layTrail(e, x0, y0) { const st = empState(e); let q = null, old = null; for (const t of st.trail) { if (!t.on) { q = t; break; } if (!old || t.born < old.born) old = t; } q ||= old;
  q.on = true; q.x0 = q.x1 = x0; q.y0 = q.y1 = y0; q.left = BRUISER_EMPOWERED.trail.life; q.hitAt = 0; q.born = st.clock; return q; }
// The pair's coordinator (the squad board, bruiser-squad.ts: one record a trio, runtime only): when a carried ball should go.
export const pinned = (w) => { const p = w.player, now = Number(w.now) || 0; return (Number(p?.heldUntil) > now && p?.heldBy != null) || Number(p?.stunnedUntil) > now; };
function relayCount(b) { if (b._ballRelay !== (b.relay || null)) { b._ballRelay = b.relay || null; b.relayBalls = 0; } return Number(b.relayBalls) || 0; }
export function ballWanted(e, s, w, B, R = BRUISER_EMPOWERED.ball) {
  if (B.held < R.minHold || (s?.attack && s.phase === "windup")) return false;
  const p = w.player, d = hyp(p.x - e.x, p.y - e.y), b = boardOf(e); if (d > R.range[1] + 1.5) return false;
  if (b) {
    if (b.relay) return relayCount(b) < R.relayBalls && b.relay.holder !== e && b.relay.swatter !== e && !(b.relay.catchers || []).includes(e); // into the combo, from one not in it
    if (!pinned(w) && b.clock - (Number.isFinite(b.ballAt) ? b.ballAt : -1e9) < R.gap) return false; // the pair's cadence
    if (pinned(w)) return true; // she is held or down: now
    for (const m of b.members) if (m && m !== e && !m.dead && m.pack?.attack && m.pack.phase !== "recover" && hyp(p.x - m.x, p.y - m.y) <= R.cover) return true; // cover the one engaging her
    if (b.alive >= 2 && b.relayAt - b.clock <= R.saveFor && b.relayAt - b.clock > -1) return false; // the relay is coming: save it
  }
  return d >= R.range[0] && d <= R.range[1];
}
function ballDmg(e, w) { const base = bruDmg(e, "bruOrb"), par = Number(w.bruPar?.()) || 0; return par > 0 ? Math.min(base, Math.max(1, Math.ceil(BRUISER_EMPOWERED.ball.parCap * par / (Number(K?.bossPace?.(e)) || 1)))) : base; }
function ballAim(e, w) { const R = BRUISER_EMPOWERED.ball, B = empState(e).ball, p = w.player, dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1, b = boardOf(e); B.stage = "aim"; B.t = 0; B.aimX = dx / m; B.aimY = dy / m;
  if (b) { b.ballAt = b.clock; if (b.relay) { relayCount(b); b.relayBalls = (Number(b.relayBalls) || 0) + 1; } }
  bruHazard(e, "lane", e.x, e.y, { ax: B.aimX, ay: B.aimY, len: R.speed * R.life * .6, w: R.radius, warn: R.aim, life: .1, src: "bruOrb" });
  unmark(e, Number.isInteger(B.tell) ? B.tell : -1); B.tell = mark(e, "orb", e.x, e.y, { a: Math.atan2(B.aimY, B.aimX), len: Math.max(.5, ray(w, e, { x: B.aimX, y: B.aimY }, R.speed * R.life)), half: R.radius, warn: R.aim, src: "bruOrb" }); } // its flight's line (it stops on a wall), as wide as the core
function empTick(e, s, w) {
  const E = BRUISER_EMPOWERED, st = empState(e), dt = w.dt, p = w.player, alive = p.hp > 0; st.clock += dt;
  for (const q of st.trail) { if (!q.on) continue; q.left -= dt; if (q.left <= 0) { q.on = false; continue; }
    if (alive && st.clock >= q.hitAt && segDist(p.x, p.y, q.x0, q.y0, q.x1, q.y1) <= E.trail.width + .2 && bruHit(e, w, bruDmg(e, "bruRocket", E.trail.damage), "bruTrail")) q.hitAt = st.clock + E.trail.every; }
  const B = st.ball, R = E.ball;
  if (B.stage === "carry") { B.held += dt; B.x = e.x; B.y = e.y;
    if (alive && st.clock >= B.contactAt && hyp(p.x - e.x, p.y - e.y) <= bruRadius(e) + R.contact.reach + .3 && bruHit(e, w, bruDmg(e, "bruOrb", R.contact.share), "bruOrbTouch")) B.contactAt = st.clock + R.contact.every;
    if (B.held >= R.hold || ballWanted(e, s, w, B, R)) ballAim(e, w); return; }
  if (B.stage === "aim") { B.t += dt; B.x = e.x; B.y = e.y; const q = Number.isInteger(B.tell) && B.tell >= 0 ? e.bruFx?.marks?.[B.tell] : null; if (q?.on) { q.x = e.x; q.y = e.y; } /* its line goes where it stands */ if (B.t >= R.aim) { B.stage = "fly"; B.t = 0; B.life = R.life; B.vx = B.aimX * R.speed; B.vy = B.aimY * R.speed; w.cue?.("bruOrbThrow", e.x, e.y); } return; }
  if (B.stage === "fly") { B.life -= dt; const nx = B.x + B.vx * dt, ny = B.y + B.vy * dt;
    if (B.life <= 0 || (w.projectileOpen && !w.projectileOpen(nx + .5, ny + .5) && !(w.open && w.open(nx, ny)))) { B.stage = ""; B.tell = unmark(e, Number.isInteger(B.tell) ? B.tell : -1); bruBurst(e, B.x, B.y, R.radius * 2, 2, .45); return; }
    if (alive && segDist(p.x, p.y, B.x, B.y, nx, ny) <= R.radius + .3) { B.stage = ""; B.tell = unmark(e, Number.isInteger(B.tell) ? B.tell : -1); bruHit(e, w, ballDmg(e, w), "bruOrb"); bruBurst(e, p.x, p.y, R.radius * 2.2, 2, .5); w.shake?.(.14, .22); return; }
    B.x = nx; B.y = ny; }
}
// The ball's spot for the art: { stage, x, y, z (tiles up), r, k (0..1 charged) } into `out`, or null when it has none.
export function empBall(e, out) { const B = e?.bruEmp?.ball; if (!B || !B.stage || e.dead) return null; const R = BRUISER_EMPOWERED.ball, k = Math.max(.15, Math.min(1, B.stage === "charge" ? B.t : 1)), sc = Number(e.scale) || 1.15;
  out.stage = B.stage; out.x = B.stage === "fly" ? B.x : e.x; out.y = B.stage === "fly" ? B.y : e.y; out.z = B.stage === "fly" ? .6 : R.lift * sc / 1.15; out.r = R.radius * k; out.k = k; return out; }
// Rocket Burst: aim each burst at her (its lane marked), burst, lay fire; after the last, a marked cut.
function aimRocket(e, s, w) { const d = s.data, R = BRUISER_EMPOWERED.rocket, p = w.player, dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; d.aim = { x: dx / m, y: dy / m }; bruFace(e, d.aim.x, d.aim.y);
  d.len = Math.min(R.dist, ray(w, e, d.aim, R.dist)); clearMoveMarks(e); const warn = d.step === "wind" ? Math.max(.05, s.t) : R.aim; bruHazard(e, "lane", e.x, e.y, { ax: d.aim.x, ay: d.aim.y, len: d.len + bruRadius(e) * .5, w: R.width, warn, life: .05, src: "bruRocket" });
  mark(e, "rush", e.x, e.y, { a: Math.atan2(d.aim.y, d.aim.x), len: d.len, half: bruRadius(e) + R.hitR, warn, src: "bruRocket" }); } // its body strikes within radius + hitR along the burst
function rocketRun(e, s, w) { const d = s.data, R = BRUISER_EMPOWERED.rocket, S = BRUISER_EMPOWERED.slash, p = w.player, A = A_("bruRocket");
  if (s.phase === "windup") { wind(e, s, "lungeWind"); e.bruRocket = .3; if (s.t <= 0) { d.step = "dash"; d.left = R.dash; d.hit = false; d.trail = layTrail(e, e.x, e.y); e.bruRocket = 1; w.cue?.("bruRocket", e.x, e.y); pose(e, "lunge", 0); toPhase(s, "active", A.active); } return; }
  if (s.phase === "recover") { e.bruRocket = 0; if (s.t <= 0) pose(e, null, 0); return; }
  if (d.step === "dash") { d.left -= w.dt; const step = d.len / R.dash * w.dt, ok = !kinAhead(e, d.aim.x, d.aim.y, step) && lurch(e, w, d.aim.x, d.aim.y, step); e.bruRocket = 1; pose(e, "lunge", 1 - Math.max(0, d.left) / R.dash);
    if (d.trail) { d.trail.x1 = e.x; d.trail.y1 = e.y; }
    if (!d.hit && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= bruRadius(e) + R.hitR + .35) { d.hit = true; if (bruHit(e, w, bruDmg(e, "bruRocket"), "bruRocket")) bruBurst(e, p.x, p.y, .45, 0, .25); }
    if (d.left <= 0 || !ok) { d.n++; d.trail = null; e.bruRocket = .3;
      if (d.n >= R.dashes) { d.step = "slash"; d.k = 0; const dx = p.x - e.x, dy = p.y - e.y, m = hyp(dx, dy) || 1; bruFace(e, dx / m, dy / m); const h = bruHeading(e); clearMoveMarks(e); s.tele = { type: "arc", aim: { x: h.x, y: h.y }, radius: bruRadius(e) + S.radius, arc: S.arc, left: S.telegraph, total: S.telegraph }; pose(e, "slashWind", 0); }
      else { d.step = "aim"; d.k = 0; aimRocket(e, s, w); pose(e, "lungeWind", 0); } }
    return; }
  if (d.step === "aim") { d.k += w.dt; pose(e, "lungeWind", Math.min(1, d.k / R.aim)); if (d.k >= R.aim) { d.step = "dash"; d.left = R.dash; d.hit = false; d.trail = layTrail(e, e.x, e.y); w.cue?.("bruRocket", e.x, e.y); } return; }
  if (d.step === "slash") { d.k += w.dt; e.bruRocket = 0; pose(e, "slashWind", Math.min(1, d.k / S.telegraph)); if (s.tele) s.tele.left = Math.max(0, S.telegraph - d.k);
    if (d.k >= S.telegraph) { d.step = "done"; s.tele = null; const h = bruHeading(e); if (p.hp > 0 && inArc(e, p.x, p.y, h.x, h.y, bruRadius(e) + S.radius + .2, S.arc)) bruHit(e, w, bruDmg(e, "bruRocket", S.share), "bruRocketCut");
      bruBurst(e, e.x + h.x * 1.2, e.y + h.y * 1.2, .9, 0, .3); w.cue?.("bruRocketCut", e.x, e.y); pose(e, "slash", 0); toPhase(s, "recover", A.recover); }
    return; }
  toPhase(s, "recover", A.recover);
}
