// Thunderbelly's runtime (sky-whale.ts holds every number). The whale runs its own frame (whaleFrame, called by monster-pack.ts
// updatePackMonster before the shared brain, which it never uses): its flight (cruising a standoff ring round its target, drifting and
// banking, its fluke beating), its altitude (cruising out of melee's reach; low after a swoop; sagging when a gasbag panel bursts), its
// moves and its pools. Every blow is marked first: rings for whatever falls, a lane for the swoop and for the strafing guns, a lock
// for the homing rockets, an enormous filling ring for the Great Bomb.
//
// Its warnings are beast tells (beast-tells.ts, stage 2: BEAST_TELL_KINDS.skyWhale; e.whaleFx.marks is its tell pool, each tell's `src`
// the move it belongs to): the strafe's capsule as wide as its rounds land, the swoop's as wide as its belly strikes, every ring the
// blast it warns of; no wind-up is shorter than the world-beast floor (beastWindup).
//
// Bounded for the phone: its pools are made once on the whale (e.whaleFx, SKY_WHALE_CAPS: marks, rounds, rockets, bombs, bursts and
// clouds); a move's working record (e.whaleRun.d) is made once and reused; nothing is allocated per frame. Every choice is hashed from
// stable ids and move counts: no Math.random. A reload resumes no move (resetWhaleRuntime): it cruises again; rockets, bombs and clouds
// already out carry on (their pools are saved with the whale), and a sag in progress climbs out.
//
// The pose contract the art reads (sky-whale-rig.ts; never timing): e.whaleAlt (tiles up), e.whaleHeading { x, y }, e.whaleBank
// (radians, + right side down), e.whalePitch (+ nose down), e.whaleList (a sag's roll), e.whaleTail (the rudder's phase), e.whaleFans (the fans' and the tail fan's turn), e.whaleVent (0..1 the steam valve's geyser),
// e.whaleBay (0..1 doors open), e.whaleCradle (0..1 the Great Bomb lowered), e.whaleGun (0..1 guns swung out), e.whaleFire (0..1 muzzle),
// e.whaleGunAim (radians, world), e.whaleEye, e.whaleState, e.whaleMove, e.whaleK, e.skyHigh.
//
// The other creature (Tim, 2026-12-18: the octopus, built separately; nothing here wires it): a rival (e.whaleRival, its id: the
// whale's marks fall on it and its blasts strike it through w.hurtCreature; skyWhaleRivalView, takeRivalHit, whaleBusyWithRival), an
// ally (e.whaleAllyOf: never struck by the whale), the bay's release (startHatch: w.whaleRelease is called at the release beat) and a
// call answered (startCall).
import { hashSeed } from "./random.ts";
import { ensureTells, layTell, beastWindup } from "./beast-tells.ts";
import { SKY_WHALE, SKY_WHALE_ATTACKS, SKY_WHALE_POWER, SKY_WHALE_CAPS, SKY_WHALE_WEIGHTS, SKY_WHALE_MOVES, isSkyWhale } from "./sky-whale.ts";

const TAU = Math.PI * 2;
const S = SKY_WHALE, A_ = (id) => SKY_WHALE_ATTACKS[id];
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
let K = null; // monster-pack.ts hands over its helpers once (damageOf, bossPace)
export function installWhaleKit(kit) { K = kit; }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const WHALE_FX_VERSION = 1;
function poolOf(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshRound = () => ({ on: false, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, t: 0, flight: 0, dmg: 0 });
const freshRocket = () => ({ on: false, type: 0, x: 0, y: 0, z: 0, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, hx: 1, hy: 0, hz: 0, vx: 0, vy: 0, t: 0, flight: 0, life: 0, dmg: 0, r: 0, src: "", mark: -1 });
const freshBomb = () => ({ on: false, great: false, x: 0, y: 0, z: 0, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, t: 0, fall: 0, dmg: 0, r: 0, mark: -1 });
const freshBurst = () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, total: 0 });
const freshCloud = () => ({ on: false, x: 0, y: 0, r: 0, t: 0, life: 0, big: false });
export function whalePools(e) {
  if (e.whaleFx && e.whaleFx.v === WHALE_FX_VERSION && Array.isArray(e.whaleFx.marks)) { ensureTells(e.whaleFx, "skyWhale"); return e.whaleFx; } // a saved pool of older marks is made again, empty (beast-tells.ts)
  const C = SKY_WHALE_CAPS;
  e.whaleFx = { v: WHALE_FX_VERSION, clock: 0, marks: ensureTells({ marks: null }, "skyWhale"), rounds: poolOf(C.rounds, freshRound), rockets: poolOf(C.rockets, freshRocket), bombs: poolOf(C.bombs, freshBomb), bursts: poolOf(C.bursts, freshBurst), clouds: poolOf(C.clouds, freshCloud) };
  return e.whaleFx;
}
const takeIndex = (list) => { for (let i = 0; i < list.length; i++) if (!list[i].on) return i; return -1; };
export function whaleLive(e, kind) { const L = e?.whaleFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on) n++; return n; }
function burst(F, kind, x, y, r, total) { const i = takeIndex(F.bursts); if (i < 0) return; const q = F.bursts[i]; q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; }
function cloud(F, x, y, r, life, big) { let i = takeIndex(F.clouds); if (i < 0) { let old = 0; for (let k = 1; k < F.clouds.length; k++) if (F.clouds[k].t > F.clouds[old].t) old = k; i = old; } const q = F.clouds[i]; q.on = true; q.x = x; q.y = y; q.r = r; q.t = 0; q.life = life; q.big = big; }
// Its tells (beast-tells.ts: BEAST_TELL_KINDS.skyWhale gives each kind's shape and severity; the geometry is the blow's). A lane runs
// from (x, y) `len` along `a`, `half` either side.
const mark = (F, kind, x, y, o) => layTell(F.marks, "skyWhale", kind, x, y, o);
// The marks a move owns that end with it (its lane, tracers, the lock); rings under rockets and bombs already falling stay until they land.
function clearMoveMarks(e) { const F = e.whaleFx; if (!F) return; for (const q of F.marks) if (q.on && (q.kind === "lane" || q.kind === "tracer" || q.kind === "lock" || q.src === "whaleFlukeSlam")) q.on = false; }
export function clearWhalePools(e) { const F = e.whaleFx; if (!F) return; for (const k of ["marks", "rounds", "rockets", "bombs", "bursts", "clouds"]) for (const q of F[k]) q.on = false; }

// ---------------------------------------------------------------- the pose contract's rest; the run record; a reload
export const whalePoseDefaults = () => ({ whaleAlt: S.alt.cruise, whaleBank: 0, whalePitch: 0, whaleList: 0, whaleTail: 0, whaleFans: 0, whaleBay: 0, whaleCradle: 0, whaleGun: 0, whaleFire: 0, whaleGunAim: 0, whaleEye: .6, whaleState: "cruise", whaleMove: null, whaleK: 0, skyHigh: true, aloft: true });
const freshRun = () => ({ v: 1, state: "cruise", t: 0, high: 0, move: null, phase: null, mt: 0, total: 0, seq: 0, cd: {}, gap: S.first, last: null, fight: 0, orbit: 0, panels: -1, hatch: null, call: null,
  d: { ax: 0, ay: 0, bx: 0, by: 0, lx: 1, ly: 0, x: 0, y: 0, tx: 0, ty: 0, n: 0, k: 0, fired: 0, hit: false, len: 0, ring: -1, ring2: -1, lock: -1, t0: 0, gun: 0, pass: 0, wait: 0 } });
export function whaleRunOf(e) { if (!e.whaleRun || e.whaleRun.v !== 1 || !e.whaleRun.d) e.whaleRun = freshRun(); return e.whaleRun; }
export function whaleHeading(e) { const h = e.whaleHeading; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.whaleHeading = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.whaleHeading; }
// A reload (monster-pack.ts resetPackRuntime): no move resumes; it cruises (a sag climbs out); pools already out carry on.
export function resetWhaleRuntime(e) {
  const r = whaleRunOf(e); if (r.move) endMove(e, r); r.state = r.state === "sag" || r.state === "low" ? "climb" : r.state === "hatch" ? "cruise" : r.state; r.t = 0; r.gap = Math.max(r.gap, S.first); r.hatch = null;
  Object.assign(e, { whaleBay: 0, whaleCradle: 0, whaleGun: 0, whaleFire: 0, whaleMove: null, whaleK: 0 }); if (!Number.isFinite(e.whaleAlt)) e.whaleAlt = S.alt.cruise;
  e.untargetable = !!e.retreating; return e;
}

// ---------------------------------------------------------------- damage
// A blow's size: its move's share of the whale's damage, capped at its share of a par build's toughness (w.whalePar; the Swat Relay's
// rule: after her guard a par Wayfarer loses at most that share), times Beast Torment's tier for its ring (w.whaleRamp: below ring 100
// none; past it the cap climbs as every beast's blows do). Headless (no par), the move's damage alone.
export function whaleDmg(e, w, id, share = 1) {
  const base = (K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (A_(id)?.damage ?? 1)) * share, par = Number(w?.whalePar?.()) || 0, cap = SKY_WHALE_POWER.caps[id];
  const ramp = Math.max(1, Number(w?.whaleRamp?.(e)) || 1); // Beast Torment's tier for its ring (the cap rises with it: endgame blows are never lowered)
  const capped = par > 0 && cap > 0 ? Math.min(base, Math.min(cap * ramp, SKY_WHALE_POWER.ceiling) * par / (Number(K?.bossPace?.(e)) || 1)) : base;
  return Math.max(1, Math.ceil(capped));
}
// What it is fighting: its rival (when one is set and stands), else the Wayfarer.
const TGT = { x: 0, y: 0, rival: null };
// A blow at its rival: the game's rival hit when it has one (sky-whale-hooks.ts: the Aeromantle's takeRivalHit, kept above its floor so
// the kill stays the Wayfarer's), else the pack world's plain creature hit.
function hitRival(e, w, rv, dmg) { return w.whaleHitRival ? w.whaleHitRival(e, rv, dmg) : w.hurtCreature?.(e, rv, dmg); }
export function whaleRival(e, w) { const id = e.whaleRival; if (id == null) return null; for (const q of w.enemies || []) if (q.id === id && !q.dead && q.hp > 0) return q; return null; }
function target(e, w) { const r = whaleRival(e, w); if (r) { TGT.x = r.x; TGT.y = r.y; TGT.rival = r; } else { TGT.x = w.player.x; TGT.y = w.player.y; TGT.rival = null; } return TGT; }
// A blast at (x, y), `r` round: the Wayfarer if she stands in it (and is not rolling: the game's hurt decides), and its rival if one
// stands in it (never its ally). True when the Wayfarer was struck.
function blast(e, w, x, y, r, dmg, src, beam = false) {
  const p = w.player; let hit = false;
  if (p.hp > 0 && hyp(p.x - x, p.y - y) <= r + .15) hit = !!w.hurt(e, dmg, beam ? { source: src, beam: true } : { source: src });
  const rv = whaleRival(e, w); if (rv && rv.id !== e.whaleAllyOf && hyp(rv.x - x, rv.y - y) <= r + (Number(rv.bodyRadius) || .5)) hitRival(e, w, rv, dmg);
  return hit;
}

// ---------------------------------------------------------------- flight
function bounds(w) { const n = Number(w.whaleSize) || S.fly.size, i = S.fly.inset; return n - 1 - i; }
// Turn toward (tx, ty) at most `turn` radians a second and fly `speed` tiles a second; the bank follows the turn.
function steer(e, w, tx, ty, speed, turn, dt) {
  const h = whaleHeading(e), hi = bounds(w), lo = S.fly.inset; tx = clamp(tx, lo, hi); ty = clamp(ty, lo, hi);
  const cur = Math.atan2(h.y, h.x), want = Math.atan2(ty - e.y, tx - e.x); let d = ((want - cur) % TAU + TAU * 1.5) % TAU - Math.PI;
  const step = clamp(d, -turn * dt, turn * dt), a = cur + step; h.x = Math.cos(a); h.y = Math.sin(a); if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1;
  const bankTo = dt > 0 ? clamp(step / (turn * dt || 1), -1, 1) * S.fly.bank : 0; e.whaleBank = (Number(e.whaleBank) || 0) + (bankTo - (Number(e.whaleBank) || 0)) * Math.min(1, dt * 2.5);
  e.x = clamp(e.x + h.x * speed * dt, lo, hi); e.y = clamp(e.y + h.y * speed * dt, lo, hi);
}
// The point on its standoff ring a little ahead of where it is round (tx, ty), its circling side hashed from its id.
const RING = { x: 0, y: 0 };
function ringPoint(e, r, tx, ty, radius) { if (!r.orbit) r.orbit = hashSeed(`${e.id}:whale:orbit`) % 2 ? 1 : -1; const a = Math.atan2(e.y - ty, e.x - tx) + r.orbit * .55; RING.x = tx + Math.cos(a) * radius; RING.y = ty + Math.sin(a) * radius; return RING; }
function easeAlt(e, to, rate, dt) { const a = Number.isFinite(e.whaleAlt) ? e.whaleAlt : S.alt.cruise, d = to - a, s = rate * dt; e.whaleAlt = Math.abs(d) <= s ? to : a + Math.sign(d) * s; }
const vent = (e, k) => { if (k > (Number(e.whaleVent) || 0)) e.whaleVent = k; }; // the steam valve opened at least to k
const ease = (v, to, k) => (Number(v) || 0) + (to - (Number(v) || 0)) * Math.min(1, k);
// Where on the hull things leave from (ground point, height): the bay under its middle, the gun sponsons on its flanks.
export function bayPoint(e, out) { out.x = e.x; out.y = e.y; out.z = Math.max(.2, (Number(e.whaleAlt) || 0) - .75); return out; }
export function gunPoint(e, side, out) { const h = whaleHeading(e), G = S.gunMount, back = G.back; out.x = e.x - h.x * back - h.y * side * G.side; out.y = e.y - h.y * back + h.x * side * G.side; out.z = Math.max(.2, (Number(e.whaleAlt) || 0) - .1); return out; }
const BAY = { x: 0, y: 0, z: 0 }, GUN = { x: 0, y: 0, z: 0 };

// ---------------------------------------------------------------- every frame
// Its pools, its panels, its flight and its moves. True when its frame is spent (always, but for a retreat: then monster-pack.ts's
// fleeStep carries it home, high and untouchable).
export function whaleFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const F = whalePools(e), r = whaleRunOf(e); F.clock += dt;
  if (!Number.isFinite(e.whaleAlt)) Object.assign(e, whalePoseDefaults());
  if (!(Number(e.bodyRadius) >= S.radius)) e.bodyRadius = S.radius;
  if (!Number.isFinite(e.whaleHomeX)) { e.whaleHomeX = e.x; e.whaleHomeY = e.y; }
  tickPools(e, w, F, dt);
  e.whaleTail = ((Number(e.whaleTail) || 0) + dt * (2 + (r.state === "low" || r.state === "sag" ? .6 : 1.4))) % (TAU * 100); e.whaleFans = ((Number(e.whaleFans) || 0) + dt * 16) % (TAU * 100);
  e.whaleFire = Math.max(0, (Number(e.whaleFire) || 0) - dt * 9); e.whaleVent = Math.max(0, (Number(e.whaleVent) || 0) - dt * S.vent.fade); // the steam valve's geyser dies away (the moves open it)
  if (e.dead) { if (r.move) endMove(e, r); e.whaleAlt = Math.max(0, (Number(e.whaleAlt) || 0) - dt * .9); e.whaleList = ease(e.whaleList, .45, dt * .8); e.whalePitch = ease(e.whalePitch, .3, dt); e.whaleBay = ease(e.whaleBay, 0, dt * 3); e.skyHigh = false; e.aloft = false; return true; }
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // a stagger never grounds a blimp; its panels do
  if (e.fleeTo || e.retreating) { if (r.move) endMove(e, r); r.state = "cruise"; easeAlt(e, S.alt.cruise, S.alt.rate, dt); e.whaleBank = ease(e.whaleBank, 0, dt * 2); e.whalePitch = ease(e.whalePitch, -.08, dt * 2); e.whaleList = ease(e.whaleList, 0, dt); settleHigh(e);
    if (e.fleeTo) { const h = whaleHeading(e), dx = e.fleeTo.x - e.x, dy = e.fleeTo.y - e.y, m = hyp(dx, dy); if (m > .05) { h.x = dx / m; h.y = dy / m; } return false; } return true; } // fleeing: monster-pack.ts fleeStep carries it, high and untouchable
  // the panels: one bursts at each share of its health lost (a reload or a pursuit counts those already gone, never replaying one)
  const share = e.maxHp > 0 ? clamp((Number(e.hp) || 0) / e.maxHp, 0, 1) : 1, at = S.panels.at;
  if (r.panels < 0) { r.panels = 0; while (r.panels < at.length && share <= at[r.panels]) r.panels++; }
  if (r.panels < at.length && share <= at[r.panels]) { while (r.panels < at.length && share <= at[r.panels]) r.panels++; startSag(e, r, w, F); }
  e.whalePanels = r.panels;
  const T = target(e, w), roused = wake(e, r, w);
  if (roused) { r.fight += dt; r.gap = Math.max(0, r.gap - dt); for (const id in r.cd) if (r.cd[id] > 0) r.cd[id] = Math.max(0, r.cd[id] - dt); }
  switch (r.state) {
    case "arrive": arrive(e, r, w, dt); break;
    case "hatch": hatch(e, r, w, dt); break;
    case "sag": sag(e, r, w, T, dt); break;
    case "low": low(e, r, w, T, dt); break;
    case "climb": climb(e, r, w, T, dt); break;
    default: if (!roused) idle(e, r, w, dt); else cruise(e, r, w, T, dt);
  }
  e.whaleEye = ease(e.whaleEye, roused ? 1 : .55, dt * 3);
  if (!r.move) { e.whaleGun = ease(e.whaleGun, 0, dt * 2.5); e.whaleBay = ease(e.whaleBay, r.state === "hatch" && r.hatch && !r.hatch.done ? 1 : 0, dt / (e.whaleBay > .5 ? S.bay.shut : S.bay.open)); e.whaleCradle = ease(e.whaleCradle, 0, dt * 2); }
  e.whaleState = r.state; e.whaleMove = r.move; settleHigh(e);
  return true;
}
function settleHigh(e) { const high = (Number(e.whaleAlt) || 0) > S.alt.reach; e.skyHigh = high; e.aloft = high; e.whaleTaken = high || e.retreating ? 1 : SKY_WHALE_POWER.exposed; }
// Roused: it has seen her (within its sight) or been struck (the game's alert sets aggro), or a rival or a call drives it.
function wake(e, r, w) {
  if (r.state === "arrive") return false;
  if (!e.aggro && (whaleRival(e, w) || hyp(w.player.x - e.x, w.player.y - e.y) <= S.fly.sight && w.player.hp > 0 && !e.farBelow)) e.aggro = true;
  return !!e.aggro;
}
function idle(e, r, w, dt) { const p = ringPoint(e, r, e.whaleHomeX, e.whaleHomeY, S.fly.home); steer(e, w, p.x, p.y, S.fly.speed * .6, S.fly.turn * .7, dt); easeAlt(e, S.alt.cruise, S.alt.rate, dt); e.whalePitch = ease(e.whalePitch, 0, dt * 2); e.whaleList = ease(e.whaleList, 0, dt); }

// ---------------------------------------------------------------- the states between moves
function cruise(e, r, w, T, dt) {
  if (r.move) { runMove(e, r, w, T, dt); return; }
  const p = ringPoint(e, r, T.x, T.y, S.fly.standoff); steer(e, w, p.x, p.y, S.fly.speed, S.fly.turn, dt); easeAlt(e, S.alt.cruise, S.alt.rate, dt);
  e.whalePitch = ease(e.whalePitch, 0, dt * 2); e.whaleList = ease(e.whaleList, 0, dt);
  if (r.gap <= 0) pickMove(e, r, w, T, false);
}
function low(e, r, w, T, dt) { // after a swoop: low and slow, circling; guns only
  r.t += dt; if (r.move) runMove(e, r, w, T, dt); else { const p = ringPoint(e, r, T.x, T.y, S.swoop.ring); steer(e, w, p.x, p.y, S.fly.low, S.fly.turn * .8, dt); if (r.gap <= 0) pickMove(e, r, w, T, true); }
  easeAlt(e, S.alt.low, S.alt.dive, dt); e.whalePitch = ease(e.whalePitch, .05, dt * 2);
  if (r.t >= S.swoop.linger && !r.move) { r.state = "climb"; r.t = 0; }
}
function climb(e, r, w, T, dt) { r.t += dt; const p = ringPoint(e, r, T.x, T.y, S.fly.standoff); steer(e, w, p.x, p.y, S.fly.low, S.fly.turn, dt); easeAlt(e, S.alt.cruise, S.alt.rate, dt); e.whalePitch = ease(e.whalePitch, -.2, dt * 2); e.whaleList = ease(e.whaleList, 0, dt * 1.5);
  if ((Number(e.whaleAlt) || 0) >= S.alt.cruise - .01) { r.state = "cruise"; r.t = 0; r.gap = Math.max(r.gap, .6); } }
function startSag(e, r, w, F) {
  if (r.move) endMove(e, r); r.state = "sag"; r.t = 0; r.hatch = null; burst(F, 3, e.x, e.y, 1.6, .9); w.shake?.(.12, .3); w.say?.(S.text.panel);
}
function sag(e, r, w, T, dt) { // listing low, guns only; then it climbs
  r.t += dt; const P = S.panels, side = r.panels % 2 ? 1 : -1;
  if (r.move) runMove(e, r, w, T, dt); else { const p = ringPoint(e, r, T.x, T.y, 3.6); steer(e, w, p.x, p.y, S.fly.low * .7, S.fly.turn * .5, dt); if (r.gap <= 0 && r.t > P.sink) pickMove(e, r, w, T, true); }
  easeAlt(e, S.alt.sag, (S.alt.cruise - S.alt.sag) / P.sink, dt); e.whaleList = ease(e.whaleList, .3 * side, dt * 2); e.whalePitch = ease(e.whalePitch, .1, dt * 2);
  if (r.t >= P.sink + P.hold && !r.move) { r.state = "climb"; r.t = 0; w.say?.(S.text.climb); }
}

// ---------------------------------------------------------------- choosing a move
// Ready: its cooldown run down, a beat since the last; `lowOnly`: while low or sagging only its `lowMoves` (and only then the Fluke Slam); after every `swoop.every` moves high, the swoop. The Great Bomb waits `first` s
// into the fight. A weighted pick among those ready, hashed from its id and its move count, never the same twice running when another
// is ready.
const READY = new Array(SKY_WHALE_MOVES.length);
function pickMove(e, r, w, T, lowOnly) {
  let n = 0, sum = 0; const d = hyp(T.x - e.x, T.y - e.y);
  const swoopDue = !lowOnly && r.high >= S.swoop.every && !((r.cd.whaleSwoop || 0) > 0) && (!e.packAttacks || e.packAttacks.includes("whaleSwoop"));
  if (swoopDue) { startMove(e, r, w, T, "whaleSwoop"); return true; } // its rhythm: a swoop low after every few moves high
  for (const id of SKY_WHALE_MOVES) { if ((r.cd[id] || 0) > 0) continue; const a = A_(id); if (lowOnly ? !S.lowMoves.includes(id) : a.low) continue; if (d < a.range[0] || d > a.range[1] + S.fly.standoff) continue;
    if (id === "whaleGreatBomb" && r.fight < S.greatBomb.first) continue; if ((e.packAttacks && !e.packAttacks.includes(id))) continue;
    READY[n++] = id; }
  if (!n) return false;
  for (let i = 0; i < n; i++) if (READY[i] !== r.last || n === 1) sum += SKY_WHALE_WEIGHTS[READY[i]] || 1;
  let k = frac(`${e.id}:whale:pick:${r.seq}`) * sum, id = READY[0];
  for (let i = 0; i < n; i++) { if (READY[i] === r.last && n > 1) continue; k -= SKY_WHALE_WEIGHTS[READY[i]] || 1; if (k < 0) { id = READY[i]; break; } }
  startMove(e, r, w, T, id); return true;
}
function startMove(e, r, w, T, id) {
  const a = A_(id), win = beastWindup(a.windup); r.move = id; if (id === "whaleSwoop") r.high = 0; else if (r.state === "cruise") r.high = (r.high || 0) + 1; r.phase = "windup"; r.mt = win; r.total = win; r.seq++; r.last = id; // never under the world-beast floor (beast-tells.ts)
  const d = r.d; d.n = 0; d.k = 0; d.fired = 0; d.hit = false; d.ring = -1; d.ring2 = -1; d.lock = -1; d.t0 = 0; d.gun = 0;
  START[id](e, r, w, T, d);
}
function toPhase(r, phase, t) { r.phase = phase; r.mt = t; r.total = t; }
function endMove(e, r) { const id = r.move; clearMoveMarks(e); r.move = null; r.phase = null; if (id) { r.cd[id] = A_(id).cooldown; r.gap = S.gap; } e.whaleK = 0; if (id === "whaleSwoop" && r.state === "cruise") { r.state = "low"; r.t = 0; } }
function runMove(e, r, w, T, dt) {
  r.mt -= dt; e.whaleK = clamp(1 - r.mt / (r.total || 1), 0, 1);
  RUN[r.move](e, r, w, T, r.d, dt);
  if (r.move && r.phase === "recover" && r.mt <= 0) endMove(e, r);
}

// ---------------------------------------------------------------- the moves
// A rocket from the bay to (x1, y1), landing after `flight` s, on ring `ring` (a mark index).
function rocket(e, F, type, x1, y1, flight, dmg, r, src, ring) {
  const i = takeIndex(F.rockets); if (i < 0) return null; const q = F.rockets[i]; bayPoint(e, BAY);
  q.on = true; q.type = type; q.x = q.x0 = BAY.x; q.y = q.y0 = BAY.y; q.z = q.z0 = BAY.z; q.x1 = x1; q.y1 = y1; q.t = 0; q.flight = flight; q.life = flight; q.dmg = dmg; q.r = r; q.src = src; q.mark = ring; q.hx = 0; q.hy = 0; q.hz = -1;
  const h = whaleHeading(e); q.vx = h.x; q.vy = h.y; return q;
}
function drop(e, F, great, x1, y1, fall, dmg, r, ring) {
  const i = takeIndex(F.bombs); if (i < 0) return null; const q = F.bombs[i]; bayPoint(e, BAY);
  q.on = true; q.great = great; q.x = q.x0 = BAY.x; q.y = q.y0 = BAY.y; q.z = q.z0 = BAY.z; q.x1 = x1; q.y1 = y1; q.t = 0; q.fall = fall; q.dmg = dmg; q.r = r; q.mark = ring; return q;
}
// The strafe's line: through her, from the whale's side of her (`before`) to beyond her (`after`); along the whale's heading when it
// is right over her. The head of the line of impacts: `k` tiles along it.
function strafeLine(e, T, d) { const dx = T.x - e.x, dy = T.y - e.y, m = hyp(dx, dy), h = whaleHeading(e); strafeAlong(T, d, m < .5 ? h.x : dx / m, m < .5 ? h.y : dy / m); }
function strafeAlong(T, d, lx, ly) { const C = S.guns; d.lx = lx; d.ly = ly; d.x = T.x - lx * C.before; d.y = T.y - ly * C.before; d.len = C.before + C.after; d.ax = d.x; d.ay = d.y; }
// The lane marked (its tell `warn` s).
// Its rounds land along the line (kicked `kick` either way), both guns `spread` apart, each `r` round: a capsule `spread` / 2 + r wide.
function strafeMark(e, d, warn) { const F = whalePools(e), G = S.guns; d.ring = mark(F, "lane", d.x, d.y, { a: Math.atan2(d.ly, d.lx), len: d.len, half: G.spread * .5 + G.r, warn, src: "whaleGuns" }); }
const START = {
  whaleGuns(e, r, w, T, d) { strafeLine(e, T, d); d.pass = 0; d.wait = 0; strafeMark(e, d, r.total); },
  whaleSalvo(e, r, w, T, d) { const F = whalePools(e), C = S.salvo, a0 = frac(`${e.id}:salvo:${r.seq}`) * TAU, win = r.total;
    for (let i = 0; i < C.count; i++) { let x = T.x, y = T.y; if (i) { const a = a0 + i * TAU / (C.count - 1), rr = C.near + (C.far - C.near) * frac(`${e.id}:salvo:${r.seq}:${i}`); x += Math.cos(a) * rr; y += Math.sin(a) * rr; }
      mark(F, "ring", x, y, { r: C.r, warn: win + C.flight + i * C.stagger, src: "whaleSalvo", n: i }); }
    d.t0 = 0; },
  whaleBarrage(e, r, w, T, d) { const F = whalePools(e), C = S.barrage, h = whaleHeading(e), px = -h.y, py = h.x, win = r.total, half = (C.count - 1) / 2;
    for (let i = 0; i < C.count; i++) { const along = (i - half) * C.step, side = (i % 2 ? 1 : -1) * C.side; mark(F, "ring", T.x + px * along + h.x * side, T.y + py * along + h.y * side, { r: C.r, warn: win + C.flight + i * C.stagger, src: "whaleBarrage", n: i }); } },
  whaleHeavy(e, r, w, T, d) { const F = whalePools(e); d.ring = mark(F, "ring", T.x, T.y, { r: S.heavy.r, warn: r.total + S.heavy.flight, src: "whaleHeavy", n: 0, sev: "heavy" }); },
  whaleHoming(e, r, w, T, d) { const F = whalePools(e); d.lock = mark(F, "lock", T.x, T.y, { r: .8, warn: r.total, src: "whaleHoming", n: S.homing.chirps }); },
  whaleBombRun(e, r, w, T, d) { const F = whalePools(e), C = S.bombRun, dx = T.x - e.x, dy = T.y - e.y, m = hyp(dx, dy) || 1; d.lx = dx / m; d.ly = dy / m; d.x = T.x; d.y = T.y; const half = (C.count - 1) / 2;
    for (let i = 0; i < C.count; i++) mark(F, "ring", T.x + d.lx * (i - half) * C.spacing, T.y + d.ly * (i - half) * C.spacing, { r: C.r, warn: 99, total: C.fall, src: "whaleBombRun", n: i });
    d.len = m + half * C.spacing; },
  whaleGreatBomb(e, r, w, T, d) { const F = whalePools(e), G = S.greatBomb, win = r.total; d.x = T.x; d.y = T.y; d.ring = mark(F, "great", T.x, T.y, { r: G.r, warn: win + G.fall, src: "whaleGreatBomb", n: 0 }); w.say?.(S.text.bomb); w.shake?.(.05, .5); },
  whaleFlukeSlam(e, r, w, T, d) { const F = whalePools(e), h = whaleHeading(e); d.x = e.x - h.x * S.slam.back; d.y = e.y - h.y * S.slam.back; d.ring = mark(F, "ring", d.x, d.y, { r: S.slam.r, warn: r.total, src: "whaleFlukeSlam", n: -2, sev: "heavy" }); },
  whaleSwoop(e, r, w, T, d) { const F = whalePools(e), C = S.swoop, h = whaleHeading(e), dx = T.x - e.x, dy = T.y - e.y, m = hyp(dx, dy), near = m < 1; d.lx = near ? h.x : dx / m; d.ly = near ? h.y : dy / m; d.x = e.x; d.y = e.y; d.len = Math.max(m, 1) + C.over; // right over her: along its heading
    d.ring = mark(F, "lane", e.x, e.y, { a: Math.atan2(d.ly, d.lx), len: d.len, half: C.width, warn: r.total, src: "whaleSwoop", sev: "heavy" }); w.say?.(S.text.swoop); }, // its belly strikes within `width` of its path
};
const RUN = {
  whaleFlukeSlam(e, r, w, T, d, dt) { const a = A_("whaleFlukeSlam"), F = whalePools(e);
    if (r.phase === "windup") { const k = 1 - r.mt / (r.total || 1); e.whalePitch = ease(e.whalePitch, .12 - .3 * k, dt * 6); if (r.mt <= 0) { const q = F.marks[d.ring]; if (q) q.on = false; burst(F, 2, d.x, d.y, S.slam.r, .45); w.shake?.(.12, .2); blast(e, w, d.x, d.y, S.slam.r, whaleDmg(e, w, "whaleFlukeSlam"), "whaleFlukeSlam"); toPhase(r, "active", a.active); } return; }
    e.whalePitch = ease(e.whalePitch, .05, dt * 4); if (r.phase === "active" && r.mt <= 0) toPhase(r, "recover", a.recover);
  },
  whaleGuns(e, r, w, T, d, dt) { const F = whalePools(e), a = A_("whaleGuns"), C = S.guns; drift(e, r, w, T, dt, .5); e.whaleGun = ease(e.whaleGun, 1, dt * 6);
    if (r.phase === "windup") { e.whaleGunAim = Math.atan2(d.y - e.y, d.x - e.x); if (r.mt <= 0) { d.k = 0; d.fired = 0; toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { // the line of impacts races down the lane; a round from each gun in turn, each landing at the head of the line
      if (d.wait > 0) { d.wait -= dt; e.whaleGunAim = Math.atan2(d.y - e.y, d.x - e.x); if (d.wait <= 0) { d.k = 0; d.fired = 0; } return; } // the crossing pass's tell
      d.k += dt; const px = -d.ly * C.spread * .5, py = d.lx * C.spread * .5;
      while (d.fired * C.every <= d.k) { const along = d.fired * C.every * C.speed; if (along > d.len) break; const j = Math.sin(d.fired * 2.3) * C.kick;
        d.ax = d.x + d.lx * (along + j); d.ay = d.y + d.ly * (along + j);
        for (let side = -1; side <= 1; side += 2) { const i = takeIndex(F.rounds); if (i < 0) continue; gunPoint(e, side, GUN); const q = F.rounds[i]; // both guns at once, side by side
          q.on = true; q.x0 = GUN.x; q.y0 = GUN.y; q.z0 = GUN.z; q.x1 = d.ax + px * side; q.y1 = d.ay + py * side; q.t = 0; q.flight = C.flight; q.dmg = whaleDmg(e, w, "whaleGuns"); }
        d.fired++; e.whaleFire = 1; }
      e.whaleGunAim = Math.atan2(d.ay - e.y, d.ax - e.x);
      // the line run out: the crossing pass (Tim, 2026-12-19): the lane marked again through where she is now, turned `turn` radians to a
      // hashed side, after a short tell; then the same race down it
      if (d.pass + 1 < C.passes && d.k >= d.len / C.speed + C.flight) { d.pass++; clearMoveMarks(e); const sd = frac(`${e.id}:strafe:${r.seq}`) < .5 ? -1 : 1, a0 = Math.atan2(d.ly, d.lx) + C.turn * sd;
        strafeAlong(T, d, Math.cos(a0), Math.sin(a0)); d.wait = C.retell; strafeMark(e, d, C.retell); return; }
      if (r.mt <= 0) { clearMoveMarks(e); toPhase(r, "recover", a.recover); } return; }
  },
  whaleSalvo(e, r, w, T, d, dt) { salvoRun(e, r, w, T, d, dt, "whaleSalvo", S.salvo, 0); },
  whaleBarrage(e, r, w, T, d, dt) { salvoRun(e, r, w, T, d, dt, "whaleBarrage", S.barrage, 0); },
  whaleHeavy(e, r, w, T, d, dt) { const a = A_("whaleHeavy"), F = whalePools(e); drift(e, r, w, T, dt, .5); bayOpen(e, dt);
    if (r.phase === "windup") { if (r.mt <= 0) { const q = F.marks[d.ring]; if (q?.on) { rocket(e, F, 1, q.x, q.y, S.heavy.flight, whaleDmg(e, w, "whaleHeavy"), S.heavy.r, "whaleHeavy", d.ring); q.n = 1000; } toPhase(r, "active", a.active); } return; }
    if (r.phase === "active" && r.mt <= 0) toPhase(r, "recover", a.recover);
  },
  whaleHoming(e, r, w, T, d, dt) { const a = A_("whaleHoming"), F = whalePools(e), C = S.homing; drift(e, r, w, T, dt, .6);
    if (r.phase === "windup") { const q = F.marks[d.lock]; if (q?.on) { q.x = T.x; q.y = T.y; } if (r.mt < a.windup * .55) bayOpen(e, dt); if (r.mt <= 0) { if (q) q.on = false; toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { bayOpen(e, dt); d.k += dt; while (d.fired < C.count && d.fired * C.stagger <= d.k) { const q = rocket(e, F, 2, T.x, T.y, C.life, whaleDmg(e, w, "whaleHoming"), C.r, "whaleHoming", -1); if (q) { const ang = Math.atan2(T.y - e.y, T.x - e.x) + (d.fired - 1) * .9; q.vx = Math.cos(ang) * C.speed; q.vy = Math.sin(ang) * C.speed; } d.fired++; }
      if (r.mt <= 0) toPhase(r, "recover", a.recover); }
  },
  whaleBombRun(e, r, w, T, d, dt) { vent(e, S.vent.run); const a = A_("whaleBombRun"), F = whalePools(e), C = S.bombRun;
    if (r.phase === "windup") { steer(e, w, d.x, d.y, S.fly.slow, S.fly.turn * 2.2, dt); easeAlt(e, S.alt.cruise, S.alt.rate, dt); bayOpen(e, dt); if (r.mt <= 0) { const dx = d.x - e.x, dy = d.y - e.y, m = hyp(dx, dy) || 1; d.lx = dx / m; d.ly = dy / m; d.len = m + (C.count - 1) / 2 * C.spacing + .5; d.k = 0; toPhase(r, "active", d.len / C.speed + C.fall + .3); } return; }
    if (r.phase === "active") { bayOpen(e, dt); if (d.k < d.len) { const h = whaleHeading(e); h.x = d.lx; h.y = d.ly; steer(e, w, e.x + d.lx * 4, e.y + d.ly * 4, C.speed, S.fly.turn, dt); d.k += C.speed * dt; }
      for (const q of F.marks) { if (!q.on || q.kind !== "ring" || q.src !== "whaleBombRun" || q.warn < 50) continue; if ((e.x - q.x) * d.lx + (e.y - q.y) * d.ly >= -.15 || d.k >= d.len) { q.warn = C.fall; q.total = C.fall; drop(e, F, false, q.x, q.y, C.fall, whaleDmg(e, w, "whaleBombRun"), C.r, F.marks.indexOf(q)); } }
      if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
    drift(e, r, w, T, dt, 1);
  },
  whaleGreatBomb(e, r, w, T, d, dt) { const a = A_("whaleGreatBomb"), F = whalePools(e), G = S.greatBomb; if (r.phase === "windup") vent(e, S.vent.hush); // the Hushfall's wind-up: it vents as it slows
    if (r.phase === "windup") { // it comes over the ring and slows: it is above the mark when the bomb falls
      const left = Math.max(.1, r.mt), dist = hyp(d.x - e.x, d.y - e.y); steer(e, w, d.x, d.y, Math.min(S.fly.speed * 1.2, dist / left + .2), S.fly.turn * 1.6, dt); easeAlt(e, S.alt.cruise, S.alt.rate, dt);
      bayOpen(e, dt, 1.25); e.whaleCradle = ease(e.whaleCradle, 1, dt / G.cradle);
      if (r.mt <= 0) { drop(e, F, true, d.x, d.y, G.fall, whaleDmg(e, w, "whaleGreatBomb"), G.r, d.ring); e.whaleCradle = 0; toPhase(r, "active", a.active); } return; }
    drift(e, r, w, T, dt, .5); if (r.phase === "active") { bayOpen(e, dt); if (r.mt <= 0) toPhase(r, "recover", a.recover); }
  },
  whaleSwoop(e, r, w, T, d, dt) { const a = A_("whaleSwoop"), C = S.swoop, p = w.player; vent(e, r.phase === "windup" || d.k < d.len * .6 ? S.vent.charge : 0); // a charge: the valve blasts a geyser
    if (r.phase === "windup") { steer(e, w, e.x + d.lx * 6, e.y + d.ly * 6, S.fly.slow * .6, S.fly.turn * 3, dt); e.whalePitch = ease(e.whalePitch, .32, dt * 3); if (r.mt <= 0) { d.k = 0; toPhase(r, "active", d.len / C.speed + .15); } return; }
    if (r.phase === "active") { const h = whaleHeading(e); h.x = d.lx; h.y = d.ly; const step = Math.min(C.speed * dt, Math.max(0, d.len - d.k)); d.k += step; e.x = clamp(e.x + d.lx * step, S.fly.inset, bounds(w)); e.y = clamp(e.y + d.ly * step, S.fly.inset, bounds(w));
      easeAlt(e, S.alt.low, S.alt.dive, dt); settleHigh(e); e.whalePitch = ease(e.whalePitch, .12, dt * 4); e.whaleBank = ease(e.whaleBank, 0, dt * 4);
      if (!d.hit && p.hp > 0 && (Number(e.whaleAlt) || 0) <= S.alt.reach && hyp(p.x - e.x, p.y - e.y) <= C.width + .25) { d.hit = true; if (w.hurt(e, whaleDmg(e, w, "whaleSwoop"), { source: "whaleSwoop" })) { const m = hyp(p.x - e.x, p.y - e.y) || 1; w.throwPlayer?.(e, { x: (p.x - e.x) / m, y: (p.y - e.y) / m }, 1.2); } }
      const rv = whaleRival(e, w); if (rv && !d.fired && rv.id !== e.whaleAllyOf && hyp(rv.x - e.x, rv.y - e.y) <= C.width + (Number(rv.bodyRadius) || .5)) { d.fired = 1; hitRival(e, w, rv, whaleDmg(e, w, "whaleSwoop")); }
      if (r.mt <= 0 || d.k >= d.len) { clearMoveMarks(e); toPhase(r, "recover", .01); } return; }
  },
};
// The bay doors open (`k` × the open rate).
function bayOpen(e, dt, k = 1) { e.whaleBay = ease(e.whaleBay, 1, dt / S.bay.open * k); }
// Cruising on while a move runs (at `k` of its pace).
function drift(e, r, w, T, dt, k) { const low = r.state === "low" || r.state === "sag"; const p = ringPoint(e, r, T.x, T.y, low ? S.swoop.ring : S.fly.standoff); steer(e, w, p.x, p.y, (low ? S.fly.low : S.fly.speed) * k, S.fly.turn, dt); if (!low) easeAlt(e, S.alt.cruise, S.alt.rate, dt); }
// The salvos: the bay opens through the wind-up; then each ring's rocket launches so that it lands as its ring fills.
function salvoRun(e, r, w, T, d, dt, id, C, type) {
  const a = A_(id), F = whalePools(e); drift(e, r, w, T, dt, .55); bayOpen(e, dt);
  if (r.phase === "windup") { if (r.mt <= 0) { d.k = 0; toPhase(r, "active", a.active); } return; }
  if (r.phase === "active") { d.k += dt;
    for (let i = 0; i < F.marks.length; i++) { const q = F.marks[i]; if (!q.on || q.kind !== "ring" || q.src !== id || q.n < 0 || q.n !== d.fired) continue; if (d.fired * C.stagger > d.k) break;
      rocket(e, F, type, q.x, q.y, Math.max(.2, q.warn), whaleDmg(e, w, id), C.r, id, i); q.n = 1000 + q.n; d.fired++; i = -1; }
    if (r.mt <= 0) toPhase(r, "recover", a.recover); }
}
// A move's marks that will not be fired are dropped when the move ends early (a sag, a reload): rings still waiting their rocket.
const ringWaiting = (q) => q.kind === "ring" && q.n >= 0 && q.n < 1000 && (q.src === "whaleSalvo" || q.src === "whaleBarrage" || q.src === "whaleHeavy");

// ---------------------------------------------------------------- the pools each frame
function tickPools(e, w, F, dt) {
  for (const q of F.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  for (const q of F.clouds) { if (!q.on) continue; q.t += dt; if (q.t >= q.life) q.on = false; }
  const moving = !!e.whaleRun?.move;
  for (const q of F.marks) { if (!q.on) continue; q.t += dt;
    if (q.warn > 0 && q.warn < 50) q.warn = Math.max(0, q.warn - dt);
    if (!moving && (ringWaiting(q) || (q.kind === "ring" && q.src === "whaleBombRun" && q.warn >= 50) || (q.kind === "great" && !anyBomb(F)))) { q.on = false; continue; } // its move ended before its blow was loosed
    if (q.kind === "lock" && q.warn <= 0) q.on = false;
    if ((q.kind === "ring" || q.kind === "great") && q.warn <= 0 && q.t > 8) q.on = false; } // a stray mark never lingers
  for (const q of F.rounds) { if (!q.on) continue; q.t += dt; if (q.t < q.flight) continue; q.on = false; burst(F, 1, q.x1, q.y1, .45, .55); blast(e, w, q.x1, q.y1, S.guns.r, q.dmg, "whaleGuns", true); } // dirt kicked up where each lands
  for (let i = 0; i < F.rockets.length; i++) { const q = F.rockets[i]; if (!q.on) continue; q.t += dt;
    if (q.type === 2) { homingStep(e, w, q, dt); continue; }
    const u = clamp(q.t / (q.flight || 1), 0, 1), arc = q.type === 1 ? 1.6 : 1.1, nx = q.x0 + (q.x1 - q.x0) * u, ny = q.y0 + (q.y1 - q.y0) * u, nz = q.z0 * (1 - u) * (1 - u) + Math.sin(Math.PI * Math.min(1, u * 1.2)) * arc * (1 - u * .4);
    q.hx = nx - q.x; q.hy = ny - q.y; q.hz = nz - q.z; q.x = nx; q.y = ny; q.z = Math.max(0, nz);
    if (u >= 1) { q.on = false; const big = q.type === 1; burst(F, big ? 2 : 0, q.x1, q.y1, q.r, big ? .8 : .45); if (big) { cloud(F, q.x1, q.y1, S.heavy.cloud * .5, 3, false); w.shake?.(.12, .25); }
      blast(e, w, q.x1, q.y1, q.r, q.dmg, q.src); if (q.mark >= 0 && F.marks[q.mark]?.on) F.marks[q.mark].on = false; } }
  for (const q of F.bombs) { if (!q.on) continue; q.t += dt; const u = clamp(q.t / (q.fall || 1), 0, 1);
    q.x = q.x0 + (q.x1 - q.x0) * u; q.y = q.y0 + (q.y1 - q.y0) * u; q.z = q.z0 * (1 - u * u);
    if (u >= 1) { q.on = false; if (q.great) { burst(F, 4, q.x1, q.y1, q.r, 1.4); cloud(F, q.x1, q.y1, q.r, S.greatBomb.cloud, true); w.shake?.(.3, .8); } else { burst(F, 2, q.x1, q.y1, q.r, .6); w.shake?.(.08, .2); }
      blast(e, w, q.x1, q.y1, q.r, q.dmg, q.great ? "whaleGreatBomb" : "whaleBombRun"); if (q.mark >= 0 && F.marks[q.mark]?.on) F.marks[q.mark].on = false; } }
}
const anyBomb = (F) => { for (const q of F.bombs) if (q.on && q.great) return true; return false; };
// A homing rocket: it drops from the bay to skimming height, then turns after its target at most `turn` radians a second.
function homingStep(e, w, q, dt) {
  const C = S.homing, F = e.whaleFx, T = target(e, w), sp = hyp(q.vx, q.vy) || C.speed, cur = Math.atan2(q.vy, q.vx), want = Math.atan2(T.y - q.y, T.x - q.x);
  let d = ((want - cur) % TAU + TAU * 1.5) % TAU - Math.PI; const armed = q.t >= C.arm, turn = armed ? C.turn : C.turn * .35; d = clamp(d, -turn * dt, turn * dt);
  const a = cur + d; q.vx = Math.cos(a) * sp; q.vy = Math.sin(a) * sp; const nz = q.z + (.65 - q.z) * Math.min(1, dt * 3);
  q.hx = q.vx * dt; q.hy = q.vy * dt; q.hz = nz - q.z; q.x += q.vx * dt; q.y += q.vy * dt; q.z = nz;
  const near = hyp(T.x - q.x, T.y - q.y) <= C.prox, gone = q.t >= q.life, out = q.x < 0 || q.y < 0 || q.x > (Number(w.whaleSize) || S.fly.size) || q.y > (Number(w.whaleSize) || S.fly.size);
  if ((armed && near) || gone || out) { q.on = false; burst(F, 0, q.x, q.y, C.r, .45); blast(e, w, q.x, q.y, C.r, q.dmg, "whaleHoming"); }
}

// ---------------------------------------------------------------- the other creature (not wired yet: hooks for a later step)
// What a rival or the game sees of it: where it is, how high, whether it is busy with a rival.
export function skyWhaleRivalView(e, w = null) { return { x: e.x, y: e.y, altitude: Number(e.whaleAlt) || 0, high: !!e.skyHigh, busy: w ? whaleBusyWithRival(e, w) : e.whaleRival != null, alive: !e.dead && e.hp > 0, radius: S.radius }; }
// A rival's blow (another beast's): at most `rival.maxShare` of its health a blow, never below `rival.floor` of it; never its fall, never
// paid. Returns the health it took.
export function takeRivalHit(e, amount) {
  if (!e || e.dead || !(amount > 0) || !(e.maxHp > 0)) return 0; const R = SKY_WHALE_POWER.rival, before = e.hp;
  e.hp = Math.max(Math.min(before, Math.ceil(e.maxHp * R.floor)), e.hp - Math.min(amount, e.maxHp * R.maxShare)); e.hitFlash = Math.max(Number(e.hitFlash) || 0, .12); const took = Math.max(0, before - e.hp); e.whaleRivalTaken = (Number(e.whaleRivalTaken) || 0) + took; return took;
}
// Set (or clear, with null) the creature it fights instead of her; an ally is never its rival.
export function setWhaleRival(e, rival) { if (!e) return false; if (rival && rival.id === e.whaleAllyOf) return false; e.whaleRival = rival ? rival.id : null; if (rival) e.aggro = true; return true; }
export const whaleBusyWithRival = (e, w) => !!whaleRival(e, w);
// The bay's release: it slows, the doors swing open, and at the release beat w.whaleRelease(e, point) is called once (the wiring step
// supplies it: the octopus slithers out). Returns { x, y, z, at } (ground point, height, and the ms the release falls due), or null.
export function startHatch(e, w) {
  if (!isSkyWhale(e) || e.dead) return null; const r = whaleRunOf(e); if (r.move) endMove(e, r); r.state = "hatch"; r.t = 0; r.hatch = { t: 0, at: S.bay.open + .6, done: false };
  bayPoint(e, BAY); w?.say?.(S.text.hatch); return { x: BAY.x, y: BAY.y, z: BAY.z, at: (Number(w?.now) || 0) + r.hatch.at * 1000 };
}
function hatch(e, r, w, dt) {
  const H = r.hatch; if (!H) { r.state = "cruise"; return; } H.t += dt; steer(e, w, e.x + whaleHeading(e).x, e.y + whaleHeading(e).y, S.fly.slow * .4, S.fly.turn * .3, dt); easeAlt(e, S.alt.cruise, S.alt.rate, dt);
  if (!H.done && H.t >= H.at) { H.done = true; bayPoint(e, BAY); w.whaleRelease?.(e, { x: BAY.x, y: BAY.y, z: BAY.z }); burst(e.whaleFx, 3, BAY.x, BAY.y, 1, .7); }
  if (H.done && H.t >= H.at + S.bay.shut + .3) { r.hatch = null; r.state = "cruise"; r.gap = Math.max(r.gap, .8); }
}
// A call answered: it flies in at cruising height toward (x, y), then fights there (as `allyOf`'s ally when given: never striking it).
export function startCall(e, x, y, allyOf = null) {
  if (!isSkyWhale(e) || e.dead) return false; const r = whaleRunOf(e); if (r.move) endMove(e, r); r.state = "arrive"; r.call = { x, y }; e.aggro = false; if (allyOf != null) e.whaleAllyOf = allyOf; return true;
}
function arrive(e, r, w, dt) {
  const c = r.call; if (!c) { r.state = "cruise"; return; } steer(e, w, c.x, c.y, S.fly.speed * 1.5, S.fly.turn * 1.2, dt); easeAlt(e, S.alt.cruise, S.alt.rate, dt);
  if (hyp(c.x - e.x, c.y - e.y) <= 3) { r.call = null; r.state = "cruise"; e.aggro = true; r.gap = Math.max(r.gap, 1); }
}
