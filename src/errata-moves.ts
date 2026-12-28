// The Errata's runtime (errata.ts holds every number). It runs its own frame (errataFrame, called by monster-pack.ts updatePackMonster
// before the shared brain, which it never uses): the mass's drift, the True Page inside it, its moves, Rewrite at two thirds and one
// third of its health, Marginalia from half, its pools and its swarm. Every blow is marked first: the Open Hand's cone, the Blades'
// lanes, the Reading Face's gaze, the Folio Wall's ring and gap, wet ink.
//
// The creature is the True Page: e.x, e.y are the page's (what blows, Target lock and homing shots meet), set every frame from the
// mass's centre (e.errCX, e.errCY, saved in its run record as r.cx, r.cy) and the page's offset from it (on the far side from her, the
// mass between). Its share of every blow (e.foldTaken: the shared damage-taken multiple game.ts's melee path and hit-cast-passives.ts
// vulnScale read) is ERRATA.taken.page when her blow reaches the page (within her reach, e.errReach, or her lock on it, e.errLocked:
// both set by errata-hooks.ts each frame), else ERRATA.taken.swarm (times taken.fire while it burns). A blow on the swarm scatters it
// (errataStruck, from errata-hooks.ts errataLandHit): its next shape waits a little longer.
//
// Bounded for the phone: its pools are made once on the creature (e.errFx, ERRATA_CAPS: marks, ink, bursts); the swarm is one fixed
// page-swarm.ts pool of ERRATA_SWARM.cards cards, made once and kept off the save (a non-enumerable field: a reload makes it again in
// its cloud); a move's working record (e.errRun.d) is made once and reused; nothing is allocated per frame. Every choice is hashed from
// its id and its counters: no Math.random. A reload resumes no move (resetErrataRuntime): its marks and ink go and the Mark fades; its
// Rewrites done and Marginalia are kept in its run record (and, for one never fought, read from its health, silently).
//
// The pose contract the art reads (never timing): e.errCX, e.errCY, e.errAlt (the mass), e.errShape ("cloud", "hand", "blades", "face",
// "wall", "swirl", "scatter", "fallen"), e.errMove, e.errK (0..1 the move's phase), e.errMarked, e.errSplit, e.errGlow (0..1 the True
// Page's light), e.errOnPage (her blows reach the page now), e.errBurn; the swarm's cards (errataSwarm(e): page-swarm.ts arrays).
import { hashSeed } from "./random.ts";
import { ERRATA, ERRATA_SWARM, ERRATA_ATTACKS, ERRATA_CAPS, ERRATA_WEIGHTS, ERRATA_PICKED, isErrata } from "./errata.ts";
import { createSwarm, defineShape, strideOrder, placeSwarm, aimShape, aimLine, aimRing, aimBlob, shedCards, releaseCards, heldCount, kickSwarm, stepSwarm } from "./page-swarm.ts";

const TAU = Math.PI * 2, U = ERRATA, SW = ERRATA_SWARM, N = SW.cards, A_ = (id) => ERRATA_ATTACKS[id];
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
const ease = (v, to, k) => (Number(v) || 0) + (to - (Number(v) || 0)) * Math.min(1, k);
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
let K = null; // monster-pack.ts hands over its helpers once (damageOf, windupScale)
export function installErrataKit(kit) { K = kit; }

// ---------------------------------------------------------------- the shapes (made once, at load: page-swarm.ts defineShape)
// Canonical frames: +x forward (toward her), +y to the left, +z up; tiles. Every card's place is spread by the stride (SW.stride).
const ORDER = strideOrder(N, SW.stride);
export const ERRATA_SHAPES = Object.freeze({
  // the idle cloud: a golden spiral over an ellipsoid round its centre
  cloud: defineShape(N, ORDER, (k, n, q) => { const zz = 1 - 2 * (k + .5) / n, rr = Math.sqrt(Math.max(0, 1 - zz * zz)), ph = k * 2.39996; q[0] = Math.cos(ph) * rr * SW.cloud[0]; q[1] = Math.sin(ph) * rr * SW.cloud[1]; q[2] = zz * SW.cloud[2]; }),
  // the Open Hand, four tiles long down +x, lying on the ground: a palm, then five fingers fanned (the thumb short)
  hand: defineShape(N, ORDER, (k, n, q) => { const palm = Math.round(n * SW.palm);
    if (k < palm) { const r = Math.sqrt((k + .5) / palm), a = k * 2.39996; q[0] = 1.1 + Math.cos(a) * r * .95; q[1] = Math.sin(a) * r * .8; q[2] = .12 + .1 * (1 - r); return; }
    const j = k - palm, per = Math.ceil((n - palm) / SW.fingers), f = Math.min(SW.fingers - 1, Math.floor(j / per)), u = (j % per + .5) / per, len = [1.1, 2.1, 2.4, 2.2, 1.8][f], a = (f - 2) * .24 + (f === 0 ? -.35 : 0), base = 1.8;
    q[0] = Math.cos(a) * (base + len * u); q[1] = Math.sin(a) * (base + len * u); q[2] = .12 + .35 * Math.sin(Math.PI * u) * (1 - u * .5); }),
  // the Reading Face: an upright oval facing +x, two eyes, brows, a nose and a mouth
  face: defineShape(N, ORDER, (k, n, q) => { const W = SW.faceW, H = SW.faceH; let y = 0, z = 0;
    if (k < 56) { const a = k / 56 * TAU; y = Math.cos(a) * W; z = Math.sin(a) * H; }
    else if (k < 88) { const j = k - 56, side = j < 16 ? 1 : -1, a = (j % 16) / 16 * TAU, rr = (j % 2) ? .28 : .14; y = side * .55 + Math.cos(a) * rr; z = .45 + Math.sin(a) * rr * .6; }
    else if (k < 100) { const j = k - 88, side = j < 6 ? 1 : -1, u = (j % 6) / 5; y = side * (.3 + .5 * u); z = .85 + .12 * Math.sin(Math.PI * u); }
    else if (k < 106) { const u = (k - 100) / 5; y = .05 * Math.sin(u * 3); z = .3 - .6 * u; }
    else { const u = (k - 106) / 13; y = -.6 + 1.2 * u; z = -.75 - .18 * Math.sin(Math.PI * u); }
    q[0] = .25 * (1 - (y / W) * (y / W)); q[1] = y; q[2] = z; }),
  // the Rewrite's swirl: a rising spiral, three turns
  swirl: defineShape(N, ORDER, (k, n, q) => { const u = (k + .5) / n, r = SW.swirl[0] + (SW.swirl[1] - SW.swirl[0]) * (1 - Math.abs(u * 2 - 1) * .6), a = u * TAU * 3; q[0] = Math.cos(a) * r; q[1] = Math.sin(a) * r; q[2] = (u - .5) * SW.swirl[2]; }),
});

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const ERRATA_FX_VERSION = 1;
function poolOf(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshMark = () => ({ on: false, kind: "", x: 0, y: 0, a: 0, r: 0, len: 0, half: 0, warn: 0, total: 0, t: 0, n: 0 });
const freshInk = () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, t: 0, life: 0, n: 0 });
const freshBurst = () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, total: 0 });
export function errataPools(e) {
  if (e.errFx && e.errFx.v === ERRATA_FX_VERSION && Array.isArray(e.errFx.marks)) return e.errFx;
  const C = ERRATA_CAPS; e.errFx = { v: ERRATA_FX_VERSION, clock: 0, marks: poolOf(C.marks, freshMark), ink: poolOf(C.ink, freshInk), bursts: poolOf(C.bursts, freshBurst) };
  return e.errFx;
}
const takeIndex = (list) => { for (let i = 0; i < list.length; i++) if (!list[i].on) return i; return -1; };
export function errataLive(e, kind) { const L = e?.errFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on) n++; return n; }
function burst(Fx, kind, x, y, r, total) { const i = takeIndex(Fx.bursts); if (i < 0) return; const q = Fx.bursts[i]; q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; }
function mark(Fx, kind, x, y, o) { const i = takeIndex(Fx.marks); if (i < 0) return -1; const q = Fx.marks[i]; q.on = true; q.kind = kind; q.x = x; q.y = y; q.a = o.a ?? 0; q.r = o.r ?? 0; q.len = o.len ?? 0; q.half = o.half ?? 0; q.warn = o.warn ?? 0; q.total = o.total ?? q.warn; q.t = 0; q.n = o.n ?? 0; return i; }
function clearMarks(e) { const Fx = e.errFx; if (Fx) for (const q of Fx.marks) q.on = false; }
export function clearErrataPools(e) { const Fx = e.errFx; if (!Fx) return; for (const k of ["marks", "ink", "bursts"]) for (const q of Fx[k]) q.on = false; }

// ---------------------------------------------------------------- the swarm: one pool, kept off the save
export function errataSwarm(e) {
  let sw = e.errSwarm; if (sw && sw.n === N && sw.v === 1) return sw;
  sw = createSwarm(N); Object.defineProperty(e, "errSwarm", { value: sw, enumerable: false, writable: true, configurable: true });
  const x = Number.isFinite(e.errCX) ? e.errCX : Number(e.x) || 0, y = Number.isFinite(e.errCY) ? e.errCY : Number(e.y) || 0;
  placeSwarm(sw, ERRATA_SHAPES.cloud, x + .5, y + .5, Number.isFinite(e.errAlt) ? e.errAlt : U.hover); sw.shed = 0; sw.fallen = false;
  if (e.dead) { shedCards(sw, 0, N, 2.2, 7); for (let i = 0; i < N; i++) { const o = i * 3; sw.pos[o] = sw.tgt[o]; sw.pos[o + 1] = sw.tgt[o + 1]; sw.pos[o + 2] = sw.tgt[o + 2]; } sw.fallen = true; } // a tombstone: its pages lie where they fell
  return sw;
}
// the cards each part uses: the main swarm [0, main), the Scribbles after it (Marginalia), each ERRATA.marginalia.cards
export const mainCards = (e) => e?.errSplit || e?.errRun?.split ? N - U.marginalia.scribbles * U.marginalia.cards : N;

// ---------------------------------------------------------------- the pose contract's rest; the run record; a reload
export const errataPoseDefaults = () => ({ errCX: null, errCY: null, errAlt: U.hover, errShape: "cloud", errMove: null, errK: 0, errMarked: false, errSplit: false, errGlow: .6, errOnPage: false, errBurn: false,
  errReach: U.page.reach, errLocked: false, errQuiet: false, foldTaken: U.taken.swarm });
const freshScribble = () => ({ x: 0, y: 0, a: 0, inkIn: 0, n: 0 });
const freshRun = () => ({ v: 1, move: null, phase: null, mt: 0, total: 0, seq: 0, cd: {}, gap: U.first, last: null, afterFace: false, fight: 0, orbit: 0,
  cx: null, cy: null, ox: 0, oy: 0, pageTurn: 0, rewrites: 0, split: false, sc: [freshScribble(), freshScribble(), freshScribble()], inkN: 0, inkAt: 0, hpMark: 1, scatter: 0, markLeft: 0, spin: 0,
  d: { tx: 0, ty: 0, a: 0, hits: 0, hit: false, gapA: 0, cutAt: 0, inside: false, broken: false, fell: false, mark: -1 } });
export function errataRunOf(e) { if (!e.errRun || e.errRun.v !== 1 || !e.errRun.d || !Array.isArray(e.errRun.sc)) e.errRun = freshRun(); return e.errRun; }
// A reload (monster-pack.ts resetPackRuntime): no move resumes; its marks and ink go, the Mark fades; its Rewrites and Marginalia stay.
export function resetErrataRuntime(e) {
  const r = errataRunOf(e); if (r.move) endMove(e, r, false); r.gap = Math.max(r.gap, U.first); r.scatter = 0; r.markLeft = 0; r.afterFace = false; clearErrataPools(e);
  Object.assign(e, { errMarked: false, errMove: null, errK: 0, errShape: "cloud", errSplit: !!r.split }); if (e.errSwarm) { releaseCards(e.errSwarm, 0, N); e.errSwarm.shed = 0; } return e;
}

// ---------------------------------------------------------------- damage and pacing
export function errataDmg(e, id, share = 1) { return Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (A_(id)?.damage ?? 1)) * share)); }
const unit = (e) => errataDmg(e, "errHand") / A_("errHand").damage; // one share of its damage (the Papercut's bleed is a share of it)
const paced = (s, base) => base * Math.max(1, Number(K?.windupScale?.(s)) || 1);
// A blow: its share, half again as hard if she is Marked (the Mark is spent on the first of its blows that lands).
function hurt(e, w, id, share = 1, jumpable = false) {
  const p = w.player; if (!(p.hp > 0)) return false; const marked = !!e.errMarked;
  const ok = !!w.hurt(e, Math.ceil(errataDmg(e, id, share) * (marked ? U.face.mark : 1)), { source: id, jumpable });
  if (ok && marked) { e.errMarked = false; const r = errataRunOf(e); r.markLeft = 0; w.say?.(U.text.markedHit); }
  return ok;
}

// ---------------------------------------------------------------- the shapes' hit tests
export function inLane(px, py, x, y, a, len, half) { const c = Math.cos(a), s = Math.sin(a), dx = px - x, dy = py - y, u = dx * c + dy * s, v = -dx * s + dy * c; return u >= -half && u <= len && Math.abs(v) <= half; }
export function laneAlong(px, py, x, y, a) { return (px - x) * Math.cos(a) + (py - y) * Math.sin(a); }
export function inCone(px, py, x, y, a, len, half) { const dx = px - x, dy = py - y, d = hyp(dx, dy); if (d > len) return false; if (d < .3) return true; return Math.abs(wrap(Math.atan2(dy, dx) - a)) <= half; }
export function segDist(px, py, x0, y0, x1, y1) { const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy, t = L > 0 ? clamp(((px - x0) * dx + (py - y0) * dy) / L, 0, 1) : 0; return hyp(px - x0 - dx * t, py - y0 - dy * t); }
export const inGap = (a, gapA, gap) => Math.abs(wrap(a - gapA)) <= gap;

// ---------------------------------------------------------------- flight
const size = (w) => Number(w.width) || U.fly.size;
const lo = () => U.fly.inset, hi = (w) => size(w) - 1 - U.fly.inset;
function steer(r, w, tx, ty, speed, dt) { tx = clamp(tx, lo(), hi(w)); ty = clamp(ty, lo(), hi(w)); const dx = tx - r.cx, dy = ty - r.cy, m = hyp(dx, dy); if (m < 1e-4) return; const step = Math.min(m, speed * dt); r.cx += dx / m * step; r.cy += dy / m * step; }
const RING = { x: 0, y: 0 };
function hangPoint(e, r, tx, ty, radius) { if (!r.orbit) r.orbit = hashSeed(`${e.id}:errata:orbit`) % 2 ? 1 : -1; const a = Math.atan2(r.cy - ty, r.cx - tx) + r.orbit * .25; RING.x = tx + Math.cos(a) * radius; RING.y = ty + Math.sin(a) * radius; return RING; }

// ---------------------------------------------------------------- the True Page and the shell
function placePage(e, r, w, dt) {
  const p = w.player, dx = r.cx - p.x, dy = r.cy - p.y, d = hyp(dx, dy) || 1, a = Math.atan2(dy, dx) + r.pageTurn, D = U.page.drift, tx = Math.cos(a) * D, ty = Math.sin(a) * D; // the far side of the mass from her (turned by a Rewrite)
  const mx = tx - r.ox, my = ty - r.oy, m = hyp(mx, my), step = U.page.slide * dt; if (m <= step) { r.ox = tx; r.oy = ty; } else { r.ox += mx / m * step; r.oy += my / m * step; } void d;
  e.x = r.cx + r.ox; e.y = r.cy + r.oy;
}
function settleShell(e, w, now) {
  if (e.dead) { e.foldTaken = 1; e.errOnPage = false; return; }
  const p = w.player, reach = Math.max(U.page.reach, Number(e.errReach) || 0), near = !!p && hyp(p.x - e.x, p.y - e.y) <= reach;
  const burn = !!e.glyphBurn && Number(e.glyphBurn.until) > now; e.errBurn = burn; e.errOnPage = near || !!e.errLocked; e.untargetable = false;
  e.foldTaken = e.errOnPage ? U.taken.page : U.taken.swarm * (burn ? U.taken.fire : 1);
}
// A blow landed (errata-hooks.ts errataLandHit): on the True Page during a Rewrite it spoils the heal; on the swarm, it scatters cards and
// puts its next shape off (`scatter.per` s a blow, at most `scatter.max` a wait). (x, y): where she stands.
export function errataStruck(e, onPage, x, y, say = null) {
  if (!isErrata(e) || e.dead) return false; const r = errataRunOf(e);
  if (onPage) { if (r.move === "errRewrite" && !r.d.broken) { r.d.broken = true; say?.(U.text.broken); const Fx = errataPools(e); burst(Fx, 3, e.x, e.y, 1.4, .5); return true; } return false; }
  if (!r.move && r.gap > 0) { const add = Math.min(U.scatter.per, U.scatter.max - r.scatter); if (add > 0) { r.gap += add; r.scatter += add; } }
  if (e.errSwarm && Number.isFinite(x)) kickSwarm(e.errSwarm, x + .5, y + .5, 1.6, 3.5); return true;
}

// ---------------------------------------------------------------- every frame
// True when its frame is spent (always, but for a retreat: then monster-pack.ts's fleeStep fades it out where it stands: it scatters).
export function errataFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const Fx = errataPools(e), r = errataRunOf(e), now = Number(w.now) || 0; Fx.clock += dt;
  if (!Number.isFinite(e.errAlt)) Object.assign(e, errataPoseDefaults());
  if (!Number.isFinite(r.cx) || !Number.isFinite(r.cy)) { r.cx = Number.isFinite(e.errCX) ? e.errCX : e.x; r.cy = Number.isFinite(e.errCY) ? e.errCY : e.y; r.ox = r.oy = 0; }
  const sw = errataSwarm(e); if (!(Number(e.bodyRadius) >= U.radius)) e.bodyRadius = U.radius;
  tickPools(Fx, dt);
  if (e.dead) { if (r.move) endMove(e, r, false); clearErrataPools(e); e.errMarked = false; e.errShape = "fallen"; e.errMove = null; e.errGlow = Math.max(0, (Number(e.errGlow) || 0) - dt * .5); e.errAlt = Math.max(0, (Number(e.errAlt) || 0) - dt);
    if (!sw.fallen) { releaseCards(sw, 0, N); shedCards(sw, 0, N, 2.2, 7); sw.fallen = true; } stepSwarm(sw, dt, SW, !!e.errQuiet); settleShell(e, w, now); pose(e, r); return true; }
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // a stagger never moves a storm of paper
  const share = e.maxHp > 0 ? clamp((Number(e.hp) || 0) / e.maxHp, 0, 1) : 1;
  if (e.fleeTo || e.retreating) { // it never retreats on foot: it scatters where it is, and is gone (fleeStep fades it)
    if (r.move) endMove(e, r, false); clearMarks(e); e.errMarked = false; if (e.fleeTo && e.fleeFade == null) e.fleeFade = 1; e.errShape = "scatter"; e.errMove = null;
    const k = 1 - clamp(Number(e.fleeFade ?? 1), 0, 1); aimShape(sw, ERRATA_SHAPES.cloud, 0, N, r.cx + .5, r.cy + .5, U.hover + 2 * k, r.spin += dt, 1 + 5 * k, 1 + 2 * k); releaseCards(sw, 0, N);
    stepSwarm(sw, dt, SW, !!e.errQuiet); settleShell(e, w, now); pose(e, r); return !e.fleeTo;
  }
  const roused = wake(e, w);
  // Rewrites (at each of rewrite.at) and Marginalia (from marginalia.at): read from its health; one never fought (a pursuit, a load) is
  // simply past them, silently
  const RW = U.rewrite.at; while (r.rewrites < RW.length && share <= RW[r.rewrites]) { r.rewrites++; if (r.fight > 0 && r.move !== "errRewrite") { if (r.move) endMove(e, r, false); startRewrite(e, r, w, share); } }
  if (!r.split && share <= U.marginalia.at) { r.split = true; releaseCards(sw, 0, N); sw.shed = heldCount(sw, 0, mainCards(e)); seedScribbles(e, r, w); if (r.fight > 0) { burst(Fx, 4, r.cx, r.cy, 3, 1); w.shake?.(.12, .5); w.say?.(U.text.marginalia); } }
  e.errSplit = r.split;
  if (roused) { r.fight += dt; for (const id in r.cd) if (r.cd[id] > 0) r.cd[id] = Math.max(0, r.cd[id] - dt); if (r.markLeft > 0) { r.markLeft -= dt; if (r.markLeft <= 0) e.errMarked = false; } if (r.split) tickScribbles(e, r, w, dt); }
  tickInk(e, r, w, dt);
  if (r.move) runMove(e, r, s, w, dt);
  else { const p = w.player, at = roused ? hangPoint(e, r, p.x, p.y, U.fly.standoff) : hangPoint(e, r, r.cx, r.cy, .5); steer(r, w, at.x, at.y, U.fly.speed * (roused ? 1 : .3), dt);
    if (roused) { r.gap = Math.max(0, r.gap - dt); if (r.gap <= 0) pickMove(e, r, s, w); } }
  placePage(e, r, w, dt); e.facingX = w.player.x >= e.x ? 1 : -1;
  aimSwarm(e, r, sw, share, w, dt); stepSwarm(sw, dt, SW, !!e.errQuiet, e.errShape === "cloud" || e.errShape === "swirl" ? 1 : SW.held);
  e.errGlow = ease(e.errGlow, r.move === "errRewrite" ? 1 : e.errOnPage ? .95 : .6, dt * 3);
  settleShell(e, w, now); pose(e, r); return true;
}
function pose(e, r) { e.errCX = r.cx; e.errCY = r.cy; e.errMove = r.move; }
function wake(e, w) { if (!e.aggro && w.player.hp > 0 && hyp(w.player.x - e.x, w.player.y - e.y) <= U.fly.sight) e.aggro = true; return !!e.aggro; }

// ---------------------------------------------------------------- choosing a move
const READY = new Array(ERRATA_PICKED.length);
const weightOf = (r, id) => (ERRATA_WEIGHTS[id] || 1) * (r.afterFace && (id === "errHand" || id === "errWall") ? ERRATA_WEIGHTS.afterFace : 1);
function pickMove(e, r, s, w) {
  let n = 0, sum = 0; const p = w.player, d = hyp(p.x - r.cx, p.y - r.cy);
  for (const id of ERRATA_PICKED) { if ((r.cd[id] || 0) > 0) continue; const a = A_(id); if (d < a.range[0] || d > a.range[1]) continue; if (e.packAttacks && !e.packAttacks.includes(id)) continue; READY[n++] = id; }
  if (!n) { r.gap = .3; return false; }
  for (let i = 0; i < n; i++) if (READY[i] !== r.last || n === 1) sum += weightOf(r, READY[i]);
  let k = frac(`${e.id}:errata:pick:${r.seq}`) * sum, id = READY[0];
  for (let i = 0; i < n; i++) { if (READY[i] === r.last && n > 1) continue; k -= weightOf(r, READY[i]); if (k < 0) { id = READY[i]; break; } }
  r.afterFace = false; startMove(e, r, s, w, id); return true;
}
function startMove(e, r, s, w, id) {
  r.move = id; r.phase = "windup"; r.mt = r.total = paced(s, A_(id).windup); r.seq++; r.last = id; r.scatter = 0;
  const d = r.d, p = w.player; d.hit = false; d.hits = 0; d.broken = false; d.fell = false; d.cutAt = 0; d.mark = -1; d.tx = p.x; d.ty = p.y; d.a = Math.atan2(p.y - r.cy, p.x - r.cx); d.inside = hyp(p.x - d.tx, p.y - d.ty) < U.wall.radius;
  START[id](e, r, w, d);
}
function startRewrite(e, r, w, share) {
  r.move = "errRewrite"; r.phase = "windup"; r.mt = r.total = U.rewrite.swirl; r.seq++; const d = r.d; d.broken = false; d.hit = false; clearMarks(e);
  r.pageTurn = (frac(`${e.id}:errata:rewrite:${r.rewrites}`) - .5) * 2.4 + (r.rewrites % 2 ? 1.3 : -1.3); r.hpMark = share; // the True Page moves to a new place in the mass
  const sw = errataSwarm(e); releaseCards(sw, 0, N); sw.shed = 0; // its shed pages fly back
  burst(errataPools(e), 3, r.cx, r.cy, 2.4, .8); w.say?.(U.text.rewrite);
}
function toPhase(r, phase, t) { r.phase = phase; r.mt = t; r.total = t; }
function endMove(e, r, cool = true) {
  const id = r.move; clearMarks(e); r.move = null; r.phase = null; e.errK = 0; if (!id) return;
  if (cool) { r.cd[id] = A_(id).cooldown; r.gap = U.gap; } if (id === "errFace") r.afterFace = true;
}
function runMove(e, r, s, w, dt) { r.mt -= dt; e.errK = clamp(1 - r.mt / (r.total || 1), 0, 1); RUN[r.move](e, r, w, r.d, dt); if (r.move && r.phase === "recover" && r.mt <= 0) endMove(e, r); }

// ---------------------------------------------------------------- the moves
const START = {
  errHand(e, r, w, d) { d.mark = mark(errataPools(e), "cone", r.cx, r.cy, { a: d.a, len: U.hand.length, half: U.hand.half, warn: r.total }); w.say?.(U.text.hand); },
  errBlades(e, r, w, d) { layLanes(e, r, d); },
  errFace(e, r, w, d) { d.mark = mark(errataPools(e), "gaze", r.cx, r.cy, { a: d.a, len: U.face.length, half: U.face.half, warn: r.total }); },
  errWall(e, r, w, d) { const turns = U.wall.gapTurns; d.gapA = Math.atan2(r.cy - d.ty, r.cx - d.tx) + turns[hashSeed(`${e.id}:errata:gap:${r.seq}`) % turns.length];
    d.mark = mark(errataPools(e), "ring", d.tx, d.ty, { a: d.gapA, r: U.wall.radius, half: U.wall.gap, warn: r.total + A_("errWall").active }); w.say?.(U.text.wall); },
};
function layLanes(e, r, d) { const Fx = errataPools(e), C = U.blades; for (const q of Fx.marks) if (q.kind === "lane") q.on = false;
  for (let i = 0; i < C.blades; i++) mark(Fx, "lane", r.cx, r.cy, { a: d.a + (i - (C.blades - 1) / 2) * C.spread, len: C.length, half: C.half, warn: r.mt, total: r.total, n: i }); }
const laneA = (d, i) => d.a + (i - (U.blades.blades - 1) / 2) * U.blades.spread;
const RUN = {
  errHand(e, r, w, d) { const a = A_("errHand"), C = U.hand, p = w.player, Fx = errataPools(e);
    if (r.phase === "windup") { if (e.errK < C.track) { d.a = Math.atan2(p.y - r.cy, p.x - r.cx); const q = Fx.marks[d.mark]; if (q?.on) q.a = d.a; } if (r.mt <= 0) toPhase(r, "active", a.active); return; }
    if (r.phase === "active") { if (!d.hit) { d.hit = true; const q = Fx.marks[d.mark]; if (q) q.on = false; burst(Fx, 1, r.cx + Math.cos(d.a) * C.length * .6, r.cy + Math.sin(d.a) * C.length * .6, 1.6, .4); w.shake?.(.12, .3);
      if (inCone(p.x, p.y, r.cx, r.cy, d.a, C.length + C.pad, C.half + .05)) hurt(e, w, "errHand"); } if (r.mt <= 0) toPhase(r, "recover", a.recover); }
  },
  errBlades(e, r, w, d) { const a = A_("errBlades"), C = U.blades, p = w.player;
    if (r.phase === "windup") { if (e.errK < C.track) { d.a = Math.atan2(p.y - r.cy, p.x - r.cx); layLanes(e, r, d); } else for (const q of errataPools(e).marks) if (q.kind === "lane" && q.on) q.warn = Math.max(0, r.mt); if (r.mt <= 0) toPhase(r, "active", a.active); return; }
    if (r.phase === "active") { const head = C.length * clamp(1 - r.mt / (a.active || 1), 0, 1);
      for (let i = 0; i < C.blades; i++) { if (d.hits & (1 << i)) continue; const la = laneA(d, i), u = laneAlong(p.x, p.y, r.cx, r.cy, la);
        if (inLane(p.x, p.y, r.cx, r.cy, la, C.length + C.pad, C.half + C.pad) && u <= head + C.pad && u >= head - C.blade - C.pad) { d.hits |= 1 << i; if (hurt(e, w, "errBlades")) w.poison?.(C.bleedFor, Math.max(1, Math.round(unit(e) * C.bleed))); } }
      if (r.mt <= 0) { for (const q of errataPools(e).marks) if (q.kind === "lane") q.on = false; toPhase(r, "recover", a.recover); } }
  },
  errFace(e, r, w, d) { const a = A_("errFace"), C = U.face, p = w.player, Fx = errataPools(e);
    if (r.phase === "windup") { if (e.errK < C.track) { d.a = Math.atan2(p.y - r.cy, p.x - r.cx); const q = Fx.marks[d.mark]; if (q?.on) q.a = d.a; }
      if (r.mt <= 0) { const q = Fx.marks[d.mark]; if (q) q.on = false; const dodging = (Number(w.now) || 0) <= (Number(p.invulnerableUntil) || 0), seen = typeof w.los === "function" ? w.los({ x: r.cx, y: r.cy }, p) !== false : true;
        if (p.hp > 0 && !dodging && seen && inCone(p.x, p.y, r.cx, r.cy, d.a, C.length, C.half)) { e.errMarked = true; r.markLeft = C.markFor; w.say?.(U.text.marked); burst(Fx, 2, p.x, p.y, .9, .6); }
        toPhase(r, "active", a.active); } return; }
    if (r.phase === "active" && r.mt <= 0) toPhase(r, "recover", a.recover);
  },
  errWall(e, r, w, d) { const a = A_("errWall"), C = U.wall, p = w.player, Fx = errataPools(e), dd = hyp(p.x - d.tx, p.y - d.ty), inside = dd < C.radius;
    if (r.phase === "windup") { if (r.mt <= 0) toPhase(r, "active", a.active); d.inside = inside; return; }
    if (r.phase === "active") { // the wall stands: crossing it anywhere but the gap cuts
      d.cutAt -= w.dt; if (d.inside !== inside && !inGap(Math.atan2(p.y - d.ty, p.x - d.tx), d.gapA, C.gap) && d.cutAt <= 0) { d.cutAt = C.cutEvery; hurt(e, w, "errWall", C.cut); }
      d.inside = inside; if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
    if (!d.fell && a.recover - r.mt >= C.collapse) { d.fell = true; const q = Fx.marks[d.mark]; if (q) q.on = false; burst(Fx, 2, d.tx, d.ty, C.radius, .5); w.shake?.(.22, .5);
      if (dd < C.radius + C.pad) hurt(e, w, "errWall"); }
  },
  errRewrite(e, r, w, d) { if (r.mt > 0) return; // the swirl settles: healed unless she spoiled it
    if (!d.broken) { e.hp = Math.min(e.maxHp, (Number(e.hp) || 0) + e.maxHp * U.rewrite.heal); w.say?.(U.text.rewritten); }
    r.hpMark = e.maxHp > 0 ? clamp(e.hp / e.maxHp, 0, 1) : 1; r.move = null; r.phase = null; r.gap = U.gap; e.errK = 0; },
};

// ---------------------------------------------------------------- Marginalia: the Scribbles and their ink
function seedScribbles(e, r, w) { const p = w.player; for (let j = 0; j < r.sc.length; j++) { const q = r.sc[j], a = frac(`${e.id}:errata:sc:${j}`) * TAU; q.a = a; q.x = r.cx; q.y = r.cy; q.inkIn = U.marginalia.every * (1 + j / r.sc.length); q.n = 0; } void p; }
function tickScribbles(e, r, w, dt) {
  const C = U.marginalia, p = w.player;
  for (let j = 0; j < r.sc.length; j++) { const q = r.sc[j], dir = j % 2 ? 1 : -1, rad = C.ring[0] + (C.ring[1] - C.ring[0]) * (.5 + .5 * Math.sin(r.fight * .7 + j * 2.1));
    q.a += dir * C.speed / Math.max(1, rad) * dt * .6; const tx = clamp(p.x + Math.cos(q.a) * rad, lo(), hi(w)), ty = clamp(p.y + Math.sin(q.a) * rad, lo(), hi(w)), mx = tx - q.x, my = ty - q.y, m = hyp(mx, my), step = C.speed * dt;
    const ox = q.x, oy = q.y; if (m <= step) { q.x = tx; q.y = ty; } else { q.x += mx / m * step; q.y += my / m * step; }
    q.inkIn -= dt; if (q.inkIn > 0) continue; q.inkIn = C.every; q.n++;
    let hx = q.x - ox, hy = q.y - oy, hm = hyp(hx, hy); if (hm < 1e-4) { hx = Math.cos(q.a + Math.PI / 2); hy = Math.sin(q.a + Math.PI / 2); hm = 1; } hx /= hm; hy /= hm; // along its way
    layInk(e, r, q.x - hx * C.length / 2, q.y - hy * C.length / 2, q.x + hx * C.length / 2, q.y + hy * C.length / 2, e.errBurn ? C.life * C.burnLife : C.life); }
}
function layInk(e, r, x0, y0, x1, y1, life) { const Fx = errataPools(e); let q = null, old = null; for (const t of Fx.ink) { if (!t.on) { q = t; break; } if (!old || t.t > old.t) old = t; } q ||= old; // oldest first
  q.on = true; q.x0 = x0; q.y0 = y0; q.x1 = x1; q.y1 = y1; q.t = 0; q.life = life; q.n = ++r.inkN; }
function tickInk(e, r, w, dt) {
  const Fx = e.errFx, C = U.marginalia, p = w.player; if (!Fx) return; let under = false;
  for (const q of Fx.ink) { if (!q.on) continue; q.t += dt; if (q.t >= q.life) { q.on = false; continue; } if (q.t >= C.wet && segDist(p.x, p.y, q.x0, q.y0, q.x1, q.y1) <= C.half) under = true; }
  r.inkAt -= dt; if (under && r.inkAt <= 0 && p.hp > 0) { r.inkAt = C.tick; hurt(e, w, "errInk", 1, true); }
}
function tickPools(Fx, dt) {
  for (const q of Fx.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  for (const q of Fx.marks) { if (!q.on) continue; q.t += dt; if (q.warn > 0) q.warn = Math.max(0, q.warn - dt); if (q.t > 12) q.on = false; } // a stray mark never lingers
}

// ---------------------------------------------------------------- the swarm's shapes, this frame (presentation: it decides no hit)
function aimSwarm(e, r, sw, share, w, dt) {
  const S = ERRATA_SHAPES, d = r.d, cx = r.cx + .5, cy = r.cy + .5, main = mainCards(e); r.spin = (r.spin + dt * .4) % (TAU * 64);
  // shed pages: its health lost since the last Rewrite, `span` of it the full `max` (a share of the main swarm), lying where they fell
  const want = Math.floor(clamp((r.hpMark - share) / U.shed.span, 0, 1) * U.shed.max * main / N);
  if (r.move !== "errRewrite" && want > (sw.shed || 0)) { shedCards(sw, main - want, main - (sw.shed || 0), 1.6, r.seq); sw.shed = want; }
  const m = main - (r.move === "errRewrite" ? 0 : sw.shed || 0), id = r.move, k = e.errK;
  let shape = "cloud";
  if (id === "errHand") { shape = "hand"; const z = r.phase === "windup" ? U.hover * (1 - k) + .1 : .02; aimShape(sw, S.hand, 0, m, cx, cy, z, d.a, U.hand.length / 4, 1); }
  else if (id === "errBlades") { shape = "blades"; const C = U.blades, per = Math.floor(m / C.blades), head = r.phase === "windup" ? C.blade * (.3 + .7 * k) : r.phase === "active" ? C.blade + (C.length - C.blade) * clamp(1 - r.mt / (A_("errBlades").active || 1), 0, 1) : C.length;
    for (let i = 0; i < C.blades; i++) { const a = laneA(d, i), c = Math.cos(a), s = Math.sin(a), h0 = Math.max(0, head - C.blade); aimLine(sw, i * per, i === C.blades - 1 ? m : (i + 1) * per, cx + c * h0, cy + s * h0, .3, cx + c * head, cy + s * head, .3, .5); } }
  else if (id === "errFace") { shape = "face"; aimShape(sw, S.face, 0, m, cx, cy, U.face.height, d.a + wrap(Math.PI / 2 - d.a) * U.face.toView, 1, 1); } // turned partly toward the Standard View's eye (south) so it reads as a face from above; its gaze is still at her
  else if (id === "errWall") { shape = "wall"; const C = U.wall, R = r.phase === "recover" ? C.radius * (1 - clamp((A_("errWall").recover - r.mt) / C.collapse, 0, 1)) : C.radius, top = r.phase === "windup" ? 1.6 * k : 1.6;
    aimRing(sw, 0, m, d.tx + .5, d.ty + .5, Math.max(.2, R), d.gapA, C.gap, 0, Math.max(.2, top), 3); }
  else if (id === "errRewrite") { shape = "swirl"; aimShape(sw, S.swirl, 0, m, cx, cy, U.hover + .2, r.fight * 3, 1, 1); }
  else aimShape(sw, S.cloud, 0, m, cx, cy, U.hover, r.spin, 1, 1);
  if (r.split) { const C = U.marginalia, sz = SW.scribble * (e.errBurn ? .6 : 1); for (let j = 0; j < r.sc.length; j++) { const q = r.sc[j], f = main + j * C.cards; aimBlob(sw, S.cloud, f, f + C.cards, q.x + .5, q.y + .5, .5, sz, r.fight * 2 + j); } }
  e.errShape = shape; e.errAlt = U.hover;
}
