// The Errata's runtime (errata.ts holds every number). It runs its own frame (errataFrame, called by monster-pack.ts updatePackMonster
// before the shared brain, which it never uses): the mass's drift, the True Page inside it, its moves, Rewrite at two thirds and one
// third of its health, Marginalia from half, its pools and its swarm. Every blow is marked first: the Open Hand's cone, the Blades'
// lanes, the Reading Face's gaze, the Folio Wall's ring and gap, wet ink.
//
// The creature is the True Page: e.x, e.y are the page's (what blows, Target lock and homing shots meet), set every frame from the
// mass's centre (e.errCX, e.errCY, saved in its run record as r.cx, r.cy) and the page's offset from it (on the far side from her, the
// mass between). Its share of every blow (e.foldTaken: the shared damage-taken multiple game.js?v=r1565-012cb274a256's melee path and hit-cast-passives.ts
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
// "wall", "swirl", "scatter", "fallen", "whirl", "leaves", "paste", "greatblade"), e.errMove, e.errK (0..1 the move's phase), e.errMarked, e.errSplit, e.errGlow (0..1 the True
// Page's light), e.errOnPage (her blows reach the page now), e.errBurn; the second wave's e.errPaste (0..1 the paste left on her),
// e.errLeafK (the leaves' or the face's features' kindling), e.errBladeA, e.errSpinA, e.errWhirlR, e.errFaceA, and the cards' grain
// (e.errAlign*, alignPose); the swarm's cards (errataSwarm(e): page-swarm.ts arrays).
import { ensureTells, layTell, tickTells, clearTells, beastWindup } from "./beast-tells.js?v=r1565-012cb274a256";
import { hashSeed } from "./random.js?v=r1565-012cb274a256";
import { ERRATA, ERRATA_SWARM, ERRATA_ATTACKS, ERRATA_CAPS, ERRATA_WEIGHTS, ERRATA_PICKED, isErrata } from "./errata.js?v=r1565-012cb274a256";
import { createSwarm, defineShape, strideOrder, placeSwarm, aimShape, aimLine, aimRing, aimBlob, shedCards, releaseCards, heldCount, kickSwarm, stepSwarm, aimCard, followCards, followCard } from "./page-swarm.js?v=r1565-012cb274a256";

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
  // the Open Hand, four tiles long down +x, lying on the ground: a solid palm (an oval with a heel), four fingers in two columns each, the
  // thumb out to one side; its knuckles and fingertips lifted a little. SW.hand holds its proportions.
  hand: defineShape(N, ORDER, (k, n, q) => { const H = SW.hand, palm = Math.round(n * H.palm);
    if (k < palm) { const r = Math.sqrt((k + .5) / palm), a = k * 2.39996; q[0] = H.palmX + Math.cos(a) * r * H.palmR[0]; q[1] = Math.sin(a) * r * H.palmR[1]; q[2] = .14 + .12 * (1 - r); return; }
    const j = k - palm, rest = n - palm, thumb = Math.round(rest * H.thumbShare), f = j < thumb ? 0 : 1 + Math.min(3, Math.floor((j - thumb) / Math.ceil((rest - thumb) / 4))), first = f === 0 ? 0 : thumb + (f - 1) * Math.ceil((rest - thumb) / 4);
    const cnt = f === 0 ? thumb : Math.min(Math.ceil((rest - thumb) / 4), rest - first), jj = j - first, col = jj % 2, u = (Math.floor(jj / 2) + .5) / Math.max(1, Math.ceil(cnt / 2)), F = H.fingers[f];
    const len = F[3], a = F[2], bx = F[0] + Math.cos(a) * len * u, by = F[1] + Math.sin(a) * len * u, w = H.fingerW * (1 - .35 * u) * (col ? 1 : -1);
    q[0] = bx - Math.sin(a) * w; q[1] = by + Math.cos(a) * w; q[2] = .14 + .32 * Math.sin(Math.PI * Math.min(1, u * 1.2)) * (1 - u * .4); }),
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
const freshInk = () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, t: 0, life: 0, n: 0 });
const freshBurst = () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, total: 0 });
export function errataPools(e) {
  if (e.errFx && e.errFx.v === ERRATA_FX_VERSION && Array.isArray(e.errFx.marks)) { ensureTells(e.errFx, "errata"); return e.errFx; } // a saved pool of older marks is made again (beast-tells.ts)
  const C = ERRATA_CAPS; e.errFx = { v: ERRATA_FX_VERSION, clock: 0, marks: null, ink: poolOf(C.ink, freshInk), bursts: poolOf(C.bursts, freshBurst) }; ensureTells(e.errFx, "errata");
  return e.errFx;
}
const takeIndex = (list) => { for (let i = 0; i < list.length; i++) if (!list[i].on) return i; return -1; };
export function errataLive(e, kind) { const L = e?.errFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on) n++; return n; }
function burst(Fx, kind, x, y, r, total) { const i = takeIndex(Fx.bursts); if (i < 0) return; const q = Fx.bursts[i]; q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; }
// Its warnings are beast tells (beast-tells.ts: BEAST_TELL_KINDS.errata gives each kind's shape and severity; the geometry is the hit's).
const mark = (Fx, kind, x, y, o) => layTell(Fx.marks, "errata", kind, x, y, o);
function clearMarks(e) { const Fx = e.errFx; if (Fx) clearTells(Fx.marks); }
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
  errReach: U.page.reach, errLocked: false, errQuiet: false, foldTaken: U.taken.swarm, errPaste: 0, errLeafK: 0, errBladeA: 0, errSpinA: 0, errWhirlR: 0, errFaceA: 0, errAlign: 0, errAlignMode: 0, errAlignA: 0, errAlignX: 0, errAlignY: 0, errAlignUp: 0 });
const freshScribble = () => ({ x: 0, y: 0, a: 0, inkIn: 0, n: 0 });
const freshRun = () => ({ v: 1, move: null, phase: null, mt: 0, total: 0, seq: 0, cd: {}, gap: U.first, last: null, afterFace: false, fight: 0, orbit: 0,
  cx: null, cy: null, ox: 0, oy: 0, pageTurn: 0, rewrites: 0, split: false, sc: [freshScribble(), freshScribble(), freshScribble()], inkN: 0, inkAt: 0, hpMark: 1, scatter: 0, markLeft: 0, spin: 0,
  paste: 0, pasteTotal: 0, pasteDodge: 0, // Paste: s left pasted on her, its whole, the dodge last counted (her dodgeUntil)
  d: { tx: 0, ty: 0, a: 0, hits: 0, hit: false, gapA: 0, cutAt: 0, inside: false, broken: false, fell: false, mark: -1, side: 1, ba: 0, prev: 0, sa: 0, done: 0, lm: [-1, -1, -1, -1, -1], lx: [0, 0, 0, 0, 0], ly: [0, 0, 0, 0, 0] } });
// One saved before the second wave of shapes gains their fields (in place: nothing else changes).
function settleRun(r) { const d = r.d; if (!Array.isArray(d.lm) || d.lm.length !== U.leaves.count) { d.lm = [-1, -1, -1, -1, -1]; d.lx = [0, 0, 0, 0, 0]; d.ly = [0, 0, 0, 0, 0]; }
  for (const k of ["side", "ba", "prev", "sa", "done"]) if (!Number.isFinite(d[k])) d[k] = k === "side" ? 1 : 0; for (const k of ["paste", "pasteTotal", "pasteDodge"]) if (!Number.isFinite(r[k])) r[k] = 0; return r; }
export function errataRunOf(e) { if (!e.errRun || e.errRun.v !== 1 || !e.errRun.d || !Array.isArray(e.errRun.sc)) e.errRun = freshRun(); else if (!Array.isArray(e.errRun.d.lm) || !Number.isFinite(e.errRun.paste)) settleRun(e.errRun); return e.errRun; }
// A reload (monster-pack.ts resetPackRuntime): no move resumes; its marks and ink go, the Mark fades; its Rewrites and Marginalia stay, and
// a page pasted on her stays pasted for what it had left (a reload is no way to peel it).
export function resetErrataRuntime(e) {
  const r = errataRunOf(e); if (r.move) endMove(e, r, false); r.gap = Math.max(r.gap, U.first); r.scatter = 0; r.markLeft = 0; r.afterFace = false; clearErrataPools(e); r.pasteDodge = 0;
  Object.assign(e, { errMarked: false, errMove: null, errK: 0, errShape: "cloud", errSplit: !!r.split, errPaste: r.paste > 0 && r.pasteTotal > 0 ? clamp(r.paste / r.pasteTotal, 0, 1) : 0, errLeafK: 0 }); if (e.errSwarm) { releaseCards(e.errSwarm, 0, N); e.errSwarm.shed = 0; } return e;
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
// True when its frame is spent (always, but for a retreat: then monster-pack.js?v=r1565-012cb274a256's fleeStep fades it out where it stands: it scatters).
export function errataFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const Fx = errataPools(e), r = errataRunOf(e), now = Number(w.now) || 0; Fx.clock += dt;
  if (!Number.isFinite(e.errAlt)) Object.assign(e, errataPoseDefaults());
  if (!Number.isFinite(r.cx) || !Number.isFinite(r.cy)) { r.cx = Number.isFinite(e.errCX) ? e.errCX : e.x; r.cy = Number.isFinite(e.errCY) ? e.errCY : e.y; r.ox = r.oy = 0; }
  const sw = errataSwarm(e); if (!(Number(e.bodyRadius) >= U.radius)) e.bodyRadius = U.radius;
  tickPools(Fx, dt);
  if (e.dead) { if (r.move) endMove(e, r, false); clearErrataPools(e); e.errMarked = false; r.paste = 0; e.errPaste = 0; e.errShape = "fallen"; e.errMove = null; e.errGlow = Math.max(0, (Number(e.errGlow) || 0) - dt * .5); e.errAlt = Math.max(0, (Number(e.errAlt) || 0) - dt); e.errDeadT = (Number(e.errDeadT) || 0) + dt; e.errFade = clamp(1 - (e.errDeadT - U.fallen.after) / U.fallen.fade, 0, 1); // its pages lie a moment, then fade (ERRATA.fallen)
    if (!sw.fallen) { releaseCards(sw, 0, N); shedCards(sw, 0, N, 2.2, 7); sw.fallen = true; } stepSwarm(sw, dt, SW, !!e.errQuiet); settleShell(e, w, now); pose(e, r); return true; }
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // a stagger never moves a storm of paper
  const share = e.maxHp > 0 ? clamp((Number(e.hp) || 0) / e.maxHp, 0, 1) : 1;
  if (e.fleeTo || e.retreating) { // it never retreats on foot: it scatters where it is, and is gone (fleeStep fades it)
    if (r.move) endMove(e, r, false); clearMarks(e); e.errMarked = false; r.paste = 0; e.errPaste = 0; if (e.fleeTo && e.fleeFade == null) e.fleeFade = 1; e.errShape = "scatter"; e.errMove = null;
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
  tickInk(e, r, w, dt); tickPaste(e, r, w, dt, now);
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
const PRESS = Object.freeze(["errHand", "errGreat", "errLeaves"]); // what presses her while a page is pasted on her
const weightOf = (r, id) => (ERRATA_WEIGHTS[id] || 1) * (r.afterFace && (id === "errHand" || id === "errWall") ? ERRATA_WEIGHTS.afterFace : 1) * (r.paste > 0 && PRESS.includes(id) ? ERRATA_WEIGHTS.afterPaste : 1);
function pickMove(e, r, s, w) {
  let n = 0, sum = 0; const p = w.player, d = hyp(p.x - r.cx, p.y - r.cy);
  for (const id of ERRATA_PICKED) { if ((r.cd[id] || 0) > 0) continue; const a = A_(id); if (d < a.range[0] || d > a.range[1]) continue; if (e.packAttacks && !e.packAttacks.includes(id)) continue; if (id === "errPaste" && r.paste > 0) continue; READY[n++] = id; }
  if (!n) { r.gap = .3; return false; }
  for (let i = 0; i < n; i++) if (READY[i] !== r.last || n === 1) sum += weightOf(r, READY[i]);
  let k = frac(`${e.id}:errata:pick:${r.seq}`) * sum, id = READY[0];
  for (let i = 0; i < n; i++) { if (READY[i] === r.last && n > 1) continue; k -= weightOf(r, READY[i]); if (k < 0) { id = READY[i]; break; } }
  r.afterFace = false; startMove(e, r, s, w, id); return true;
}
function startMove(e, r, s, w, id) {
  r.move = id; r.phase = "windup"; r.mt = r.total = beastWindup(paced(s, A_(id).windup)); /* never under the world-beast floor (beast-tells.ts) */ r.seq++; r.last = id; r.scatter = 0;
  const d = r.d, p = w.player; d.hit = false; d.hits = 0; d.broken = false; d.fell = false; d.cutAt = 0; d.mark = -1; d.done = 0; d.prev = 0; d.sa = 0; for (let i = 0; i < d.lm.length; i++) d.lm[i] = -1; d.tx = p.x; d.ty = p.y; d.a = Math.atan2(p.y - r.cy, p.x - r.cx); d.inside = hyp(p.x - d.tx, p.y - d.ty) < U.wall.radius;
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
  errHand(e, r, w, d) { d.mark = mark(errataPools(e), "cone", r.cx, r.cy, { a: d.a, r: U.hand.length, span: U.hand.half, warn: r.total }); w.say?.(U.text.hand); }, // inCone's
  errBlades(e, r, w, d) { layLanes(e, r, d); },
  errFace(e, r, w, d) { d.mark = mark(errataPools(e), "gaze", r.cx, r.cy, { a: d.a, r: U.face.length, span: U.face.half, warn: r.total }); },
  errWall(e, r, w, d) { const turns = U.wall.gapTurns; d.gapA = Math.atan2(r.cy - d.ty, r.cx - d.tx) + turns[hashSeed(`${e.id}:errata:gap:${r.seq}`) % turns.length];
    const W = U.wall, Fx = errataPools(e); mark(Fx, "collapse", d.tx, d.ty, { r: W.radius, warn: r.total + A_("errWall").active + W.collapse }); // the collapse (all the disc), then the wall over it, all but its gap
    d.mark = mark(Fx, "ring", d.tx, d.ty, { a: d.gapA + Math.PI, span: Math.PI - W.gap, r: W.radius + W.band / 2, r0: W.radius - W.band / 2, warn: r.total }); w.say?.(U.text.wall); },
  errWhirl(e, r, w, d) { d.mark = mark(errataPools(e), "whirl", r.cx, r.cy, { r: U.whirl.radius, warn: r.total + A_("errWhirl").active * U.whirl.open, total: r.total + A_("errWhirl").active * U.whirl.open }); w.say?.(U.text.whirl); }, // it cuts all of its disc
  errLeaves(e, r, w, d) { const C = U.leaves, Fx = errataPools(e), base = frac(`${e.id}:errata:leaves:${r.seq}`) * TAU;
    for (let i = 0; i < C.count; i++) { const at = r.total + i * C.stagger + C.flight; d.lm[i] = mark(Fx, "leaf", d.tx, d.ty, { r: C.blast, warn: at, total: at, n: i, a: i ? base + (i - 1) / (C.count - 1) * TAU : 0, len: i ? C.ring[0] + (C.ring[1] - C.ring[0]) * frac(`${e.id}:errata:leaf:${r.seq}:${i}`) : 0 }); }
    placeLeaves(e, r, w, d); w.say?.(U.text.leaves); },
  errPaste(e, r, w, d) { d.mark = mark(errataPools(e), "paste", r.cx, r.cy, { a: d.a, from: -U.paste.half, len: U.paste.length, half: U.paste.half, warn: r.total }); w.say?.(U.text.paste); }, // inLane's box
  errGreat(e, r, w, d) { const C = U.great; d.side = hashSeed(`${e.id}:errata:great:${r.seq}`) % 2 ? 1 : -1; d.ba = d.a - d.side * (C.span / 2); d.prev = 0;
    d.mark = mark(errataPools(e), "arc", r.cx, r.cy, { a: d.a, r: C.length, r0: C.inner, span: C.span / 2, n: d.side, warn: r.total }); w.say?.(U.text.great); },
};
// The Kindled Leaves' landings: the first where she stands (d.tx, d.ty), the rest round it (each mark's turn `a` and distance `len`),
// kept inside the section.
function placeLeaves(e, r, w, d) { const Fx = errataPools(e);
  for (let i = 0; i < d.lm.length; i++) { const q = Fx.marks[d.lm[i]]; if (!q?.on || q.kind !== "leaf") continue; const x = clamp(d.tx + Math.cos(q.a) * q.len, lo(), hi(w)), y = clamp(d.ty + Math.sin(q.a) * q.len, lo(), hi(w)); q.x = x; q.y = y; d.lx[i] = x; d.ly[i] = y; } }
// Paste: a page pasted on her (she cannot strike: errata-hooks.ts errataPasteBlocks); every dodge she starts peels some off.
function pasteOn(e, r, w) { const p = w.player, C = U.paste; r.paste = C.last; r.pasteTotal = C.last; r.pasteDodge = Number(p.dodgeUntil) || 0; e.errPaste = 1; burst(errataPools(e), 6, p.x, p.y, .8, .45); w.say?.(U.text.pasted); }
function tickPaste(e, r, w, dt, now) {
  if (!(r.paste > 0)) { e.errPaste = 0; return; } const p = w.player;
  if (!(p.hp > 0)) { r.paste = 0; e.errPaste = 0; return; }
  r.paste -= dt; const du = Number(p.dodgeUntil) || 0; if (du !== r.pasteDodge) { r.pasteDodge = du; if (du > now) r.paste -= U.paste.peel; } // a dodge begun: a strip peels away
  if (r.paste <= 0) { r.paste = 0; e.errPaste = 0; burst(errataPools(e), 6, p.x, p.y, 1.1, .5); w.say?.(U.text.peeled); return; }
  e.errPaste = r.pasteTotal > 0 ? clamp(r.paste / r.pasteTotal, 0, 1) : 0;
}
export const errataPasted = (e) => !!e && !e.dead && (Number(e.errRun?.paste) || 0) > 0;
function layLanes(e, r, d) { const Fx = errataPools(e), C = U.blades; for (const q of Fx.marks) if (q.kind === "lane") q.on = false;
  for (let i = 0; i < C.blades; i++) mark(Fx, "lane", r.cx, r.cy, { a: d.a + (i - (C.blades - 1) / 2) * C.spread, from: -C.half, len: C.length, half: C.half, warn: r.mt, total: r.total, n: i }); }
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
    if (!d.fell && a.recover - r.mt >= C.collapse) { d.fell = true; clearTells(Fx.marks); burst(Fx, 2, d.tx, d.ty, C.radius, .5); w.shake?.(.22, .5);
      if (dd < C.radius + C.pad) hurt(e, w, "errWall"); }
  },
  errWhirl(e, r, w, d, dt) { const a = A_("errWhirl"), C = U.whirl, p = w.player, Fx = errataPools(e);
    if (r.phase === "windup") { if (r.mt <= 0) { toPhase(r, "active", a.active); d.cutAt = a.active * C.open; w.shake?.(.08, .3); } return; }
    if (r.phase === "active") { d.cutAt -= dt; // it opens (`open` of the phase), then cuts once a tick while she is inside
      if (d.cutAt <= 0 && d.hits < C.hits && hyp(p.x - r.cx, p.y - r.cy) <= C.radius + C.pad) { if (hurt(e, w, "errWhirl")) { d.hits++; d.cutAt = C.tick; burst(Fx, 1, p.x, p.y, .6, .25); } }
      if (r.mt <= 0) { const q = Fx.marks[d.mark]; if (q) q.on = false; toPhase(r, "recover", a.recover); } }
  },
  errLeaves(e, r, w, d) { const a = A_("errLeaves"), C = U.leaves, p = w.player, Fx = errataPools(e);
    if (r.phase === "windup") { if (e.errK < C.track) { d.tx = p.x; d.ty = p.y; placeLeaves(e, r, w, d); } if (r.mt <= 0) toPhase(r, "active", a.active); return; }
    if (r.phase !== "active") return; const el = a.active - r.mt;
    for (let i = 0; i < C.count; i++) { if (d.done & (1 << i) || el < i * C.stagger + C.flight) continue; d.done |= 1 << i; const q = Fx.marks[d.lm[i]]; if (q) q.on = false;
      burst(Fx, 5, d.lx[i], d.ly[i], C.blast, .45); w.shake?.(.05, .15);
      if (d.hits < C.maxHits && hyp(p.x - d.lx[i], p.y - d.ly[i]) <= C.blast + U.wall.pad && hurt(e, w, "errLeaves")) d.hits++; }
    if (r.mt <= 0) toPhase(r, "recover", a.recover);
  },
  errPaste(e, r, w, d) { const a = A_("errPaste"), C = U.paste, p = w.player, Fx = errataPools(e);
    if (r.phase === "windup") { if (e.errK < C.track) { d.a = Math.atan2(p.y - r.cy, p.x - r.cx); const q = Fx.marks[d.mark]; if (q?.on) q.a = d.a; } if (r.mt <= 0) toPhase(r, "active", a.active); return; }
    if (r.phase === "active") { const head = Math.min(C.length, C.speed * (a.active - r.mt)), u = laneAlong(p.x, p.y, r.cx, r.cy, d.a); d.prev = head;
      if (!d.hit && inLane(p.x, p.y, r.cx, r.cy, d.a, C.length + C.pad, C.half + C.pad) && u <= head + C.pad && u >= head - 1.2) { d.hit = true; const q = Fx.marks[d.mark]; if (q) q.on = false; if (hurt(e, w, "errPaste")) pasteOn(e, r, w); }
      if (r.mt <= 0) { const q = Fx.marks[d.mark]; if (q) q.on = false; toPhase(r, "recover", a.recover); } }
  },
  errGreat(e, r, w, d) { const a = A_("errGreat"), C = U.great, p = w.player, Fx = errataPools(e);
    if (r.phase === "windup") { if (e.errK < C.track) { d.a = Math.atan2(p.y - r.cy, p.x - r.cx); const q = Fx.marks[d.mark]; if (q?.on) q.a = d.a; }
      d.ba = d.a - d.side * (C.span / 2 + C.back * e.errK); if (r.mt <= 0) { toPhase(r, "active", a.active); d.prev = 0; } return; }
    const s0 = d.a - d.side * C.span / 2;
    if (r.phase === "active") { const k = clamp(1 - r.mt / (a.active || 1), 0, 1), sweep = C.span * k * k * (3 - 2 * k); d.ba = s0 + d.side * sweep; // the cut, fast in the middle
      const dd = hyp(p.x - r.cx, p.y - r.cy), rel = d.side * wrap(Math.atan2(p.y - r.cy, p.x - r.cx) - s0), padA = C.pad / Math.max(1, dd);
      if (!d.hit && dd >= C.inner && dd <= C.length + C.pad && rel >= d.prev - padA && rel <= sweep + padA) { d.hit = true; if (hurt(e, w, "errGreat")) { burst(Fx, 1, p.x, p.y, 1, .3); w.shake?.(.16, .35); } }
      d.prev = sweep; if (r.mt <= 0) { const q = Fx.marks[d.mark]; if (q) q.on = false; toPhase(r, "recover", a.recover); } return; }
    d.ba = s0 + d.side * C.span;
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
  tickTells(Fx.marks, "errata", dt); // a stray tell never lingers
}

// ---------------------------------------------------------------- the swarm's shapes, this frame (presentation: it decides no hit)
const follow = (dt) => 1 - Math.exp(-SW.follow * dt);
// Page Whirlwind: a flat disc of pages round (x, y), out to R, turned by `turn` (the rim's pace; the inner pages a little faster).
function aimWhirl(sw, from, to, x, y, R, turn) { const C = U.whirl, T = sw.tgt;
  for (let i = from; i < to; i++) { if (sw.held[i]) continue; const u = (Math.floor(i / C.arms) * .6180339887) % 1, v = (i * .3819660113) % 1, rr = C.inner * (R / C.radius) + (R - C.inner * (R / C.radius)) * Math.sqrt(u), a = (i % C.arms) / C.arms * TAU + u * C.curl + v * .35 + turn * (1.25 - .35 * u), o = i * 3;
    T[o] = x + Math.cos(a) * rr; T[o + 1] = y + Math.sin(a) * rr; T[o + 2] = C.rise[0] + (C.rise[1] - C.rise[0]) * v * (1 - .5 * u); } }
// Page Blade: one great blade from the hilt at (x, y) along heading a, `L` long: three rows of pages, the spine raised, tapering to the tip.
function aimBlade(sw, from, to, x, y, a, L) { const C = U.great, T = sw.tgt, n = Math.max(1, to - from), c = Math.cos(a), s = Math.sin(a), h0 = C.inner * .55;
  for (let i = from; i < to; i++) { if (sw.held[i]) continue; const j = i - from, row = j % 3, u = Math.floor(j / 3) / Math.max(1, Math.ceil(n / 3) - 1), along = h0 + (L - h0) * u, half = C.width * .5 * (1 - .88 * Math.pow(u, 1.4)), v = (row - 1) * half, o = i * 3;
    T[o] = x + c * along - s * v; T[o + 1] = y + s * along + c * v; T[o + 2] = C.height + (row === 1 ? .1 : 0) - .2 * u; } }
// Kindled Leaves: fanned over the mass in the wind-up (a hand of pages), then each flown on its arc to its landing, then home.
function aimLeaves(e, r, sw, cx, cy, dt) { const C = U.leaves, d = r.d, A = A_("errLeaves"), el = r.phase === "active" ? A.active - r.mt : r.phase === "recover" ? 99 : -1, n = C.count;
  for (let i = 0; i < n; i++) { const ci = C.cards[i]; if (ci >= mainCards(e)) continue; const fa = d.a + (i - (n - 1) / 2) * (C.fan / (n - 1)), fx = cx + Math.cos(fa) * C.fanR * .6, fy = cy + Math.sin(fa) * C.fanR * .6, fz = C.fanZ + .3 * Math.cos((i - (n - 1) / 2) * .7);
    const f = el < 0 ? -1 : (el - i * C.stagger) / C.flight;
    if (f < 0) { aimCard(sw, ci, fx, fy, fz); followCard(sw, ci, follow(dt) * .6); continue; }
    if (f <= 1) { const lx = d.lx[i] + .5, ly = d.ly[i] + .5; aimCard(sw, ci, fx + (lx - fx) * f, fy + (ly - fy) * f, fz * (1 - f) + .05 + 4 * C.arc * f * (1 - f) * .5); followCard(sw, ci, 1); } } }
// The Reading Face's features: the Kindled Leaves' cards (they kindle: both views light them) set as its two eyes and the slot of its mouth.
function aimFeatures(sw, cx, cy, h, dt) { const F = U.face.features, c = Math.cos(h), sn = Math.sin(h);
  for (let j = 0; j < U.leaves.cards.length; j++) { const P = F[j], x = .3; aimCard(sw, U.leaves.cards[j], cx + c * x - sn * P[0], cy + sn * x + c * P[0], U.face.height + P[1]); followCard(sw, U.leaves.cards[j], follow(dt)); } }
// Paste: the pasted pages wrap her middle (they loosen as they peel).
function aimPasted(r, sw, w, dt) { const C = U.paste, p = w.player, k = r.pasteTotal > 0 ? clamp(r.paste / r.pasteTotal, 0, 1) : 0, rr = C.wrap * (1 + .5 * (1 - k)), x = (Number(p.x) || 0) + .5, y = (Number(p.y) || 0) + .5;
  for (let j = 0; j < C.cards.length; j++) { const a = j / C.cards.length * TAU + .4, z = C.chest + (j % 2 ? .16 : -.1) - .15 * (1 - k); aimCard(sw, C.cards[j], x + Math.cos(a) * rr, y + Math.sin(a) * rr * .8, z); followCard(sw, C.cards[j], follow(dt)); } }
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
  else if (id === "errFace") { shape = "face"; e.errFaceA = d.a + wrap(Math.PI / 2 - d.a) * U.face.toView; aimShape(sw, S.face, 0, m, cx, cy, U.face.height, e.errFaceA, 1, 1); aimFeatures(sw, cx, cy, e.errFaceA, dt); } // turned partly toward the Standard View's eye (south) so it reads as a face from above; its gaze is still at her
  else if (id === "errWall") { shape = "wall"; const C = U.wall, R = r.phase === "recover" ? C.radius * (1 - clamp((A_("errWall").recover - r.mt) / C.collapse, 0, 1)) : C.radius, top = r.phase === "windup" ? 1.6 * k : 1.6;
    aimRing(sw, 0, m, d.tx + .5, d.ty + .5, Math.max(.2, R), d.gapA, C.gap, 0, Math.max(.2, top), 3); }
  else if (id === "errRewrite") { shape = "swirl"; aimShape(sw, S.swirl, 0, m, cx, cy, U.hover + .2, r.fight * 3, 1, 1); }
  else if (id === "errWhirl") { shape = "whirl"; const C = U.whirl, A = A_("errWhirl"), el = r.phase === "active" ? A.active - r.mt : 0;
    const R = r.phase === "windup" ? C.radius * C.windShare * (.6 + .4 * k) : r.phase === "active" ? C.radius * (C.windShare + (1 - C.windShare) * clamp(el / (A.active * C.open || 1), 0, 1)) : C.radius * (1 - .6 * k);
    d.sa = (d.sa + dt * (r.phase === "active" ? C.spin : C.windSpin * (.4 + k))) % (TAU * 64); aimWhirl(sw, 0, m, cx, cy, R, d.sa); followCards(sw, 0, m, follow(dt)); e.errWhirlR = R; }
  else if (id === "errGreat") { shape = r.phase === "recover" && k > .55 ? "cloud" : "greatblade"; const C = U.great;
    if (shape === "cloud") aimShape(sw, S.cloud, 0, m, cx, cy, U.hover, r.spin, 1, 1);
    else { const L = r.phase === "windup" ? C.length * (.45 + .55 * k) : C.length; aimBlade(sw, 0, m, cx, cy, d.ba, L); if (r.phase !== "windup" || k > .4) followCards(sw, 0, m, follow(dt)); } }
  else if (id === "errLeaves") { shape = "leaves"; aimShape(sw, S.cloud, 0, m, cx, cy, U.hover, r.spin, 1, 1); aimLeaves(e, r, sw, cx, cy, dt); }
  else if (id === "errPaste") { shape = "paste"; aimShape(sw, S.cloud, 0, m, cx, cy, U.hover, r.spin, 1, 1); const i = U.paste.cards[0];
    if (r.phase === "windup") { aimCard(sw, i, cx + Math.cos(d.a) * .4, cy + Math.sin(d.a) * .4, U.hover + 1.1 + .25 * k); followCard(sw, i, follow(dt) * .5); }
    else if (r.phase === "active" && !d.hit) { const h = Math.max(0, d.prev); aimCard(sw, i, cx + Math.cos(d.a) * h, cy + Math.sin(d.a) * h, .85); followCard(sw, i, 1); } }
  else aimShape(sw, S.cloud, 0, m, cx, cy, U.hover, r.spin, 1, 1);
  if (r.paste > 0) aimPasted(r, sw, w, dt);
  e.errLeafK = id === "errLeaves" && r.phase !== "recover" ? (r.phase === "windup" ? k : 1) : id === "errFace" ? (r.phase === "windup" ? .5 + .5 * k : r.phase === "active" ? 1 : 1 - k) : 0; e.errBladeA = d.ba; e.errSpinA = d.sa;
  if (r.split) { const C = U.marginalia, sz = SW.scribble * (e.errBurn ? .6 : 1); for (let j = 0; j < r.sc.length; j++) { const q = r.sc[j], f = main + j * C.cards; aimBlob(sw, S.cloud, f, f + C.cards, q.x + .5, q.y + .5, .5, sz, r.fight * 2 + j); } }
  e.errShape = shape; e.errAlt = U.hover; alignPose(e, r, shape, cx, cy, dt);
}
// The cards' grain (presentation): while a shape is held its pages lie with it, so it reads as one thing (the hand's pages along its
// fingers, the blade's along its length, the face's and the wall's upright in their surface, the whirl's and the swirl's edge-first round
// it); free, they tumble. e.errAlign eases 0..1; e.errAlignMode 1 (a heading, errAlignA) or 2 (round errAlignX, errAlignY); errAlignUp:
// upright (1) or lying flat (0). The art in both views reads these (errata-render.ts, close-view-beast-errata.ts).
const GRAIN = Object.freeze({ hand: [1, 0], greatblade: [1, 1], blades: [1, 0], face: [1, 1], wall: [2, 1], whirl: [2, 1], swirl: [2, 1] });
function alignPose(e, r, shape, cx, cy, dt) { const G = GRAIN[shape], d = r.d;
  if (G) { e.errAlignMode = G[0]; e.errAlignUp = G[1];
    e.errAlignA = shape === "hand" || shape === "blades" ? d.a : shape === "greatblade" ? d.ba : shape === "face" ? (Number(e.errFaceA) || 0) + Math.PI / 2 : 0;
    e.errAlignX = shape === "wall" ? d.tx + .5 : cx; e.errAlignY = shape === "wall" ? d.ty + .5 : cy; }
  e.errAlign = ease(e.errAlign, G ? 1 : 0, dt * SW.grain); }
