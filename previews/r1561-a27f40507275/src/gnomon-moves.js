// The Gnomon's runtime (gnomon.ts holds every number). It runs its own frame (gnomonFrame, called by monster-pack.ts updatePackMonster
// before the shared brain, which it never uses): its sun (or two) circling, the shadow they throw, Umbra on the Wayfarer and the Eclipse
// Bite, its slow walk across the corridor, its moves, Two Suns at half health, its twelve hour stones (each striking with its own hour,
// gnomon.ts HOURS), its tiers (every three stones broken it tilts further, rages and changes its moves; all twelve leave it near death),
// the master's hand that rights it, and its pools. Every blow is marked first: the bite's closing ring, Noon's disc, the strike's line
// (its own shadow), the Toll's ring, the hand's shadow, each hour's own mark; Midnight's keyhole of light is marked as the dark comes.
//
// Bounded for the phone: its pools are made once on the creature (e.gnoFx, GNOMON_CAPS: 10 marks, 10 bolts, 10 zones, 3 beams, 5
// clockwork, 14 bursts); the twelve stones are a fixed list of crack counts (e.gnoCracks) and a mask (e.gnoBroken); a move's working
// record (e.gnoRun.d) is made once and reused; nothing is allocated per frame. Every choice is hashed from its id and its counts: no
// Math.random. A reload resumes no move, bite, hour or clockwork (resetGnomonRuntime): Umbra is spent, its suns keep their places, its
// broken stones stay broken, its tier and tilt are read from them, the hand's righting is kept (e.gnoRighted), and Two Suns is read
// from its health.
//
// The pose contract the art reads (gnomon-rig.ts; never timing): e.gnoSunA / e.gnoSun2A (the suns' angles round the foot), e.gnoTwo
// (0..1 the second sun), e.gnoLeanA (the blade's own lean azimuth), e.gnoTilt / e.gnoTiltA (the tilt the broken stones give, and toward),
// e.gnoTip (0..1 tipped flat) with e.gnoTipA (toward), e.gnoToll (-1..1 rocked back, slammed), e.gnoNoon (0..1 the sun overhead),
// e.gnoHide (0..1 the sun behind the blade), e.gnoDark (0..1 Midnight's dark), e.gnoFlare (a bit a stone flaring), e.gnoBroken (a bit
// a broken stone), e.gnoHour (the stone the shadow points at), e.gnoTier, e.gnoRage (0..1 enraged), e.gnoHandK (0..1 the hand down) at
// e.gnoHandX / e.gnoHandY with e.gnoHandUp (0..1 righting), e.gnoUmbra (her stacks), e.gnoStall (s the clock stands), e.gnoLight (she
// stands in the light), e.gnoWalk (0..1 sliding), e.gnoMove.
import { ensureTells, layTell, tickTells, clearTells, beastWindup } from "./beast-tells.js?v=r1561-a27f40507275";
import { hashSeed } from "./random.js?v=r1561-a27f40507275";
import { GNOMON, GNOMON_ID, UMBRA, GNOMON_ATTACKS, GNOMON_CAPS, GNOMON_CHOSEN, GNOMON_TIERS, HOURS, HOUR_KINDS, HOUR_STRIKES, gnomonTierOf, isGnomon } from "./gnomon.js?v=r1561-a27f40507275";

const TAU = Math.PI * 2, U = GNOMON, A_ = (id) => GNOMON_ATTACKS[id], HS = HOUR_STRIKES;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
const ease = (v, to, k) => (Number(v) || 0) + (to - (Number(v) || 0)) * Math.min(1, k);
let K = null; // monster-pack.ts hands over its helpers once (damageOf, windupScale)
export function installGnomonKit(kit) { K = kit; }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const GNO_FX_VERSION = 2; // 2 (Full Boss II): zones, beams and clockwork; a version-1 pool is made again
function poolOf(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshBolt = () => ({ on: false, kind: 0, x: 0, y: 0, vx: 0, vy: 0, life: 0, t: 0, x0: 0, y0: 0, tx: 0, ty: 0, h: -1, mk: -1 }); // kind 0 a sword, 1 a fuse (lobbed); mk: its landing's tell
const freshZone = () => ({ on: false, kind: "", x: 0, y: 0, r: 0, warn: 0, total: 0, life: 0, t: 0, tick: 0, h: -1, mk: -1 }); // fire, lava, ice; mk: its tell
const freshBeam = () => ({ on: false, kind: "", x: 0, y: 0, a: 0, len: 0, half: 0, warn: 0, total: 0, live: 0, t: 0, hit: false, h: -1, mk: -1 }); // laser, wind; mk: its tell
const freshBot = () => ({ on: false, kind: 0, x: 0, y: 0, hp: 0, life: 0, t: 0, cd: 0, wind: -1, face: 0, h: -1, step: 0, mk: -1 }); // kind 0 a walker, 1 the guardian; mk: its blow's tell
const freshBurst = () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, a: 0, t: 0, total: 0, h: -1 });
const POOL_KINDS = ["marks", "bolts", "zones", "beams", "bots", "bursts"];
export function gnomonPools(e) {
  if (e.gnoFx && e.gnoFx.v === GNO_FX_VERSION && Array.isArray(e.gnoFx.bots)) { ensureTells(e.gnoFx, "gnomon"); return e.gnoFx; } // a saved pool of older marks is made again (beast-tells.ts)
  const C = GNOMON_CAPS; e.gnoFx = { v: GNO_FX_VERSION, clock: 0, marks: null, bolts: poolOf(C.bolts, freshBolt), zones: poolOf(C.zones, freshZone),
    beams: poolOf(C.beams, freshBeam), bots: poolOf(C.bots, freshBot), bursts: poolOf(C.bursts, freshBurst) }; ensureTells(e.gnoFx, "gnomon");
  return e.gnoFx;
}
const takeIndex = (list) => { for (let i = 0; i < list.length; i++) if (!list[i].on) return i; return -1; };
export function gnomonLive(e, kind) { const L = e?.gnoFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on) n++; return n; }
function burst(Fx, kind, x, y, r, total, a = 0, h = -1) { const i = takeIndex(Fx.bursts); if (i < 0) return; const q = Fx.bursts[i]; q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.a = a; q.t = 0; q.total = total; q.h = h; }
// Its warnings are beast tells (beast-tells.ts: BEAST_TELL_KINDS.gnomon gives each kind's shape and severity; the geometry is the hit's).
const mark = (Fx, kind, x, y, o) => layTell(Fx.marks, "gnomon", kind, x, y, o);
const unmark = (Fx, i) => { if (i >= 0 && Fx.marks[i]) Fx.marks[i].on = false; return -1; };
const KEPT = Object.freeze(["bite", "zone", "beam", "fuse", "bot"]); // tells that outlive a move: the bite's, an hour's strikes', the clockwork's
function clearMove(e) { const Fx = e.gnoFx; if (Fx) clearTells(Fx.marks, KEPT); }
export function clearGnomonPools(e) { const Fx = e.gnoFx; if (!Fx) return; for (const k of POOL_KINDS) if (Array.isArray(Fx[k])) for (const q of Fx[k]) q.on = false; }

// ---------------------------------------------------------------- the pose contract's rest; the run record; a reload
export const gnomonPoseDefaults = () => ({ gnoSunA: -Math.PI / 2, gnoSun2A: Math.PI / 2, gnoTwo: 0, gnoLeanA: NaN, gnoTilt: 0, gnoTiltA: 0, gnoTip: 0, gnoTipA: 0, gnoToll: 0, gnoNoon: 0, gnoHide: 0, gnoDark: 0,
  gnoFlare: 0, gnoBroken: 0, gnoCracks: null, gnoHour: 0, gnoTier: 0, gnoRighted: 0, gnoRage: 0, gnoHandK: 0, gnoHandX: 0, gnoHandY: 0, gnoHandUp: 0, gnoUmbra: 0, gnoStall: 0, gnoLight: true, gnoWalk: 0, gnoMove: null, gnoShake: 0, gnoOver: 0 });
const freshRun = () => ({ v: 2, move: null, phase: null, mt: 0, total: 0, seq: 0, cd: {}, gap: U.first, last: null, fight: 0, two: false, hpLast: NaN, pool: 0, bites: 0, off: 0, tier: -1, hours: 0, hands: 0,
  walk: { t: 0, n: 0, x: NaN, y: NaN }, bite: { on: false, x: 0, y: 0, t: 0, mark: -1 },
  d: { tx: 0, ty: 0, a: 0, k: 0, n: 0, hit: false, ring: -1, cx: 0, cy: 0, ka: 0, kr: 0, fired: 0, list: [-1, -1, -1], hx: 0, hy: 0 } });
export function gnomonRunOf(e) { if (!e.gnoRun || e.gnoRun.v !== 2 || !e.gnoRun.d || !e.gnoRun.bite || !e.gnoRun.walk) e.gnoRun = freshRun(); return e.gnoRun; }
// A reload (monster-pack.ts resetPackRuntime): no move, bite, hour or clockwork resumes; its pools empty; Umbra is spent and the clock
// runs; its suns keep their angles, its broken stones stay broken (and its tier, tilt and righting with them), and Two Suns is read
// from its health.
export function resetGnomonRuntime(e) {
  const r = gnomonRunOf(e); if (r.move) endMove(e, r); r.bite.on = false; r.bite.mark = -1; r.gap = Math.max(r.gap, U.first); r.hpLast = Number(e.hp) || 0; r.pool = 0; r.off = 0; r.walk.t = 0; r.walk.x = NaN; clearGnomonPools(e);
  Object.assign(e, { gnoTip: 0, gnoToll: 0, gnoNoon: 0, gnoHide: 0, gnoDark: 0, gnoFlare: 0, gnoUmbra: 0, gnoStall: 0, gnoMove: null, gnoShake: 0, gnoHandK: 0, gnoHandUp: 0, gnoWalk: 0 });
  if (!Number.isFinite(e.gnoSunA)) e.gnoSunA = -Math.PI / 2; if (!Number.isFinite(e.gnoSun2A)) e.gnoSun2A = e.gnoSunA + Math.PI; return e;
}

// ---------------------------------------------------------------- damage and pacing
export function gnomonDmg(e, id, share = 1) { return Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (A_(id)?.damage ?? 1)) * share)); }
const raging = (e) => (Number(e.gnoTier) || 0) > (Number(e.gnoRighted) || 0);
const windup = (e, s, id) => beastWindup(A_(id).windup * Math.max(1, Number(K?.windupScale?.(s, e)) || 1) * (raging(e) ? U.rage.windup : 1)); // never under the world-beast floor (beast-tells.ts)
function hurt(e, w, id, opts = null) { const p = w.player; if (!(p.hp > 0)) return false; return !!w.hurt(e, gnomonDmg(e, id), opts || { source: id }); }

// ---------------------------------------------------------------- the geometry: the shadow, the suns, the stones
// The shadow of a sun at angle `a` round the foot: the quad from the foot away from it. Point (x, y) (as e.x / e.y) inside it?
export function inShadow(e, a, x, y) {
  const S = U.shadow, dx = Math.cos(a + Math.PI), dy = Math.sin(a + Math.PI), rx = x - e.x, ry = y - e.y, along = rx * dx + ry * dy; if (along < 0 || along > S.length) return false;
  return Math.abs(-rx * dy + ry * dx) <= S.half0 + (S.half1 - S.half0) * along / S.length;
}
// Sun `which` (0, 1)'s point on the ground (as e.x / e.y), into `out`: on its orbit, drawn in to the foot at Noon and behind the blade at Midnight.
export function sunAt(e, which, out) {
  const a = which ? Number(e.gnoSun2A) || 0 : Number(e.gnoSunA) || 0, r = U.sun.orbit * (1 - Math.max(Number(e.gnoNoon) || 0, (Number(e.gnoHide) || 0) * .9));
  out.x = e.x + Math.cos(a) * r; out.y = e.y + Math.sin(a) * r; return out;
}
// Hour stone `i`'s place (as e.x / e.y): the ring round the foot, the first at twelve o'clock (north), kept inside the section.
export function stoneAt(e, i, out, size = U.dial.size) {
  const a = -Math.PI / 2 + i * TAU / U.dial.stones, lo = U.dial.inset, hi = size - 1 - U.dial.inset;
  out.x = clamp(e.x + Math.cos(a) * U.dial.ring, lo, hi); out.y = clamp(e.y + Math.sin(a) * U.dial.ring, lo, hi); return out;
}
export const stoneBroken = (e, i) => !!((Number(e?.gnoBroken) || 0) & (1 << i));
export function brokenCount(e) { let n = 0, m = Number(e?.gnoBroken) || 0; for (let i = 0; i < U.dial.stones; i++) if (m & (1 << i)) n++; return n; }
function cracksOf(e) { if (!Array.isArray(e.gnoCracks) || e.gnoCracks.length !== U.dial.stones) e.gnoCracks = new Array(U.dial.stones).fill(0); return e.gnoCracks; }
// The stone its shadow points at (the clock's hand reads the hour): 0 (twelve, north) to 11.
export function hourAt(e) { const a = (Number(e.gnoSunA) || 0) + Math.PI + Math.PI / 2; return ((Math.round(a / (TAU / U.dial.stones)) % U.dial.stones) + U.dial.stones) % U.dial.stones; }
// Its tilt from its broken stones: the tier's (GNOMON_TIERS) toward where the broken stones stand (they held it up); the hand keeps
// `keep` of it once it has righted that tier. Its azimuth into e.gnoTiltA; returns the tilt it is drawn to.
export function tiltTarget(e) {
  const tier = gnomonTierOf(brokenCount(e)), T = GNOMON_TIERS[tier]; if (!(T.tilt > 0)) return 0;
  let sx = 0, sy = 0; const m = Number(e.gnoBroken) || 0; for (let i = 0; i < U.dial.stones; i++) if (m & (1 << i)) { const a = -Math.PI / 2 + i * TAU / U.dial.stones; sx += Math.cos(a); sy += Math.sin(a); }
  e.gnoTiltA = sx * sx + sy * sy > 1e-6 ? Math.atan2(sy, sx) : (Number.isFinite(e.gnoLeanA) ? e.gnoLeanA : 0);
  return T.tilt * ((Number(e.gnoRighted) || 0) >= tier ? U.hand.keep : 1);
}
// How many of its shadows cover (x, y) now (0, 1 or 2), Noon's disc and Midnight's dark as they stand.
const PT = { x: 0, y: 0 }, P2 = { x: 0, y: 0 }, P3 = { x: 0, y: 0 };
export function shadowsOver(e, x, y) {
  const r = e.gnoRun, m = r?.move, ph = r?.phase;
  if (m === "gnoMidnight" && ph === "active") { const d = r.d; if (hyp(x - d.cx - Math.cos(d.ka) * d.kr, y - d.cy - Math.sin(d.ka) * d.kr) <= U.midnight.hole) return 0; return hyp(x - e.x, y - e.y) <= U.midnight.radius ? 3 : 0; } // 3: the dark
  if (m === "gnoNoon" && ph === "windup") return hyp(x - e.x, y - e.y) <= U.noon.radius ? 1 : 0;
  let n = inShadow(e, Number(e.gnoSunA) || 0, x, y) ? 1 : 0; if (r?.two && inShadow(e, Number(e.gnoSun2A) || 0, x, y)) n++; return n;
}
export const midnightHole = (e) => { const d = e?.gnoRun?.d; if (!d || e.gnoRun.move !== "gnoMidnight") return null; P2.x = d.cx + Math.cos(d.ka) * d.kr; P2.y = d.cy + Math.sin(d.ka) * d.kr; return P2; };

// ---------------------------------------------------------------- blows on its sun, its stones and its clockwork (gnomon-hooks.ts gnomonSwing; and from range)
// `amount` of a blow on the sun fills its stagger pool; full, the sun flinches and the clock stalls. Returns true when it stalled.
export function gnomonSunStruck(e, amount, say = null) {
  const r = gnomonRunOf(e), cap = Math.max(1, U.sun.pool * (Number(e.maxHp) || 1)); if (!(amount > 0) || e.dead || (Number(e.gnoStall) || 0) > 0) return false;
  r.pool += amount; if (r.pool < cap) return false; r.pool = 0; e.gnoStall = U.sun.stall; const Fx = gnomonPools(e); sunAt(e, 0, PT); burst(Fx, 2, PT.x, PT.y, 1.3, .6); if (say) say(U.text.stall); return true;
}
// A swing near hour stone `i` cracks it; `cracks` break it (its hour is gone). Every three broken raise its tier: it tilts further toward
// them, rages until the hand rights it, and changes its moves; the twelfth leaves it near death. Returns true when it broke.
export function gnomonStoneStruck(e, i, say = null) {
  if (stoneBroken(e, i) || e.dead) return false; const c = cracksOf(e); c[i] = (Number(c[i]) || 0) + 1; const Fx = gnomonPools(e), size = Number(e.gnoSize) || U.dial.size; stoneAt(e, i, PT, size);
  if (c[i] < U.dial.cracks) { burst(Fx, 4, PT.x, PT.y, .5, .25, 0, i); return false; }
  const before = gnomonTierOf(brokenCount(e)); e.gnoBroken = (Number(e.gnoBroken) || 0) | (1 << i); burst(Fx, 3, PT.x, PT.y, 1.2, .7, 0, i); e.gnoFlare = (Number(e.gnoFlare) || 0) & ~(1 << i);
  const n = brokenCount(e), tier = gnomonTierOf(n); e.gnoTier = tier; tiltTarget(e); let line = U.text.stone;
  if (tier > before) { const r = gnomonRunOf(e); r.off = 0; e.gnoShake = 1; burst(Fx, 6, e.x, e.y, 3.5, 1); line = n >= U.dial.stones ? U.text.last : GNOMON_TIERS[tier].wild && !GNOMON_TIERS[before].wild ? U.text.wild : U.text.tier; }
  if (n >= U.dial.stones && e.maxHp > 0) e.hp = Math.max(1, Math.min(Number(e.hp) || 0, Math.floor(e.maxHp * U.near))); // near death (never killed by it)
  if (say) say(line); return true;
}
// A swing at a clockwork walker or the guardian `j` in reach: a crack; its `cracks` break it. Returns true when it broke.
export function gnomonBotStruck(e, j) {
  const Fx = e?.gnoFx, b = Fx?.bots?.[j]; if (!b?.on) return false; b.hp -= 1; burst(Fx, 4, b.x, b.y, .45, .25, 0, b.h); if (b.hp > 0) return false;
  b.on = false; b.mk = unmark(Fx, b.mk); burst(Fx, 7, b.x, b.y, b.kind ? 1.4 : .9, .55, 0, b.h); return true;
}

// ---------------------------------------------------------------- every frame
// True when its frame is spent (always, but for a retreat with somewhere to go: then monster-pack.js?v=r1561-a27f40507275's fleeStep carries it home).
export function gnomonFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const Fx = gnomonPools(e), r = gnomonRunOf(e); Fx.clock += dt; e.gnoSize = Number(w.width) || U.dial.size;
  if (!Number.isFinite(e.gnoSunA)) Object.assign(e, gnomonPoseDefaults());
  if (!Number.isFinite(e.gnoLeanA)) e.gnoLeanA = (hashSeed(`${e.id}:gno:lean`) % 360) * Math.PI / 180;
  if (!(Number(e.bodyRadius) >= U.radius)) e.bodyRadius = U.radius; cracksOf(e);
  if (!e.gnoTough && e.worldBeast === GNOMON_ID && e.maxHp > 0) { e.gnoTough = U.toughness; e.maxHp = Math.round(e.maxHp * U.toughness); e.hp = Math.round((Number(e.hp) || 0) * U.toughness); r.hpLast = e.hp; } // Full Boss II: its toughness, once (its share of health kept)
  // its tier, from its broken stones (a load or a pursuit is in the same tier); its tilt eases toward the tier's (the hand's righting keeps less)
  const tier = gnomonTierOf(brokenCount(e)); e.gnoTier = tier; if (r.tier !== tier) { r.tier = tier; }
  if (!r.move || r.move !== "gnoHand" || r.phase !== "recover") e.gnoTilt = ease(e.gnoTilt, tiltTarget(e), dt * 1.6);
  tickPools(e, Fx, w, dt);
  if (e.dead) { if (r.move) endMove(e, r); r.bite.on = false; clearGnomonPools(e); e.gnoTip = ease(e.gnoTip, 1, dt * 1.2); e.gnoTipA = Number(e.gnoSunA) + Math.PI; e.gnoNoon = 0; e.gnoHide = ease(e.gnoHide, 1, dt); e.gnoDark = 0; e.gnoRage = 0; e.gnoHandK = ease(e.gnoHandK, 0, dt * 2); e.gnoWalk = 0; e.foldTaken = 1; return true; }
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // stone does not flinch: only its sun does
  const p = w.player, share = e.maxHp > 0 ? clamp((Number(e.hp) || 0) / e.maxHp, 0, 1) : 1;
  // blows from range: a share goes to its sun (a ranged build strikes the sun as it passes)
  let hp = Number(e.hp) || 0; if (!Number.isFinite(r.hpLast)) r.hpLast = hp;
  if (hp < r.hpLast && r.hpLast > 0 && hyp(p.x - e.x, p.y - e.y) > U.sun.rangedFrom) gnomonSunStruck(e, (r.hpLast - hp) * U.sun.ranged, w.say);
  r.hpLast = hp;
  // Two Suns: from half health (read from its health, so a load or a pursuit is in the same phase)
  if (!r.two && share <= U.two.at) { r.two = true; e.gnoSun2A = (Number(e.gnoSunA) || 0) + Math.PI;
    if (r.fight > 0) { if (r.move) endMove(e, r); r.gap = Math.max(r.gap, U.two.stagger); sunAt(e, 1, PT); burst(Fx, 2, PT.x, PT.y, 2, .9); w.shake?.(.12, .5); w.say?.(U.text.two); } }
  e.gnoTwo = ease(e.gnoTwo, r.two ? 1 : 0, dt * 1.5);
  if (e.fleeTo || e.retreating) { if (r.move) endMove(e, r); r.bite.on = false; clearGnomonPools(e); e.gnoUmbra = 0; e.gnoDark = ease(e.gnoDark, 0, dt * 3); e.gnoTip = ease(e.gnoTip, 0, dt * 2); e.gnoNoon = ease(e.gnoNoon, 0, dt * 2); e.gnoHide = ease(e.gnoHide, .6, dt); e.gnoHandK = ease(e.gnoHandK, 0, dt * 2); e.gnoRage = ease(e.gnoRage, 0, dt); e.foldTaken = 1; return !e.fleeTo; }
  const roused = wake(e, w), rage = raging(e);
  e.gnoRage = ease(e.gnoRage, rage ? 1 : 0, dt * 2); if (roused && rage) r.off += dt;
  // the clock: its suns circle (a stalled clock stands)
  const stalled = (Number(e.gnoStall) || 0) > 0; if (stalled) e.gnoStall = Math.max(0, e.gnoStall - dt);
  if (!stalled && r.move !== "gnoStrike") { e.gnoSunA = ((Number(e.gnoSunA) || 0) + U.sun.rate * dt) % TAU; if (r.two) e.gnoSun2A = ((Number(e.gnoSun2A) || 0) + U.two.rate2 * dt) % TAU; }
  e.gnoHour = hourAt(e);
  if (roused) { r.fight += dt; for (const id in r.cd) if (r.cd[id] > 0) r.cd[id] = Math.max(0, r.cd[id] - dt); }
  // Umbra: built in its shadow, lost in the light; at its top the shadow bites
  const n = shadowsOver(e, p.x, p.y); e.gnoLight = n === 0;
  e.foldTaken = n === 0 ? U.taken.light : U.taken.shadow; // her blows from the light land twice (hit-cast-passives.ts vulnScale and game.js?v=r1561-a27f40507275's melee path read it)
  if (roused && p.hp > 0 && !stalled && !r.bite.on) { const rate = n === 3 ? UMBRA.midnight : n === 2 ? UMBRA.overlap : n === 1 ? UMBRA.shade : -UMBRA.clear;
    e.gnoUmbra = clamp((Number(e.gnoUmbra) || 0) + rate * dt, 0, UMBRA.max);
    if (e.gnoUmbra >= UMBRA.max) { e.gnoUmbra = 0; r.bite.on = true; r.bite.x = p.x; r.bite.y = p.y; r.bite.t = A_("gnoBite").windup; r.bites++; r.bite.mark = mark(Fx, "bite", p.x, p.y, { r: UMBRA.radius, warn: r.bite.t }); w.say?.(U.text.bite); } }
  if (r.bite.on) { r.bite.t -= dt; if (r.bite.t <= 0) { r.bite.on = false; const q = r.bite.mark >= 0 ? Fx.marks[r.bite.mark] : null; if (q && q.kind === "bite") q.on = false; r.bite.mark = -1; burst(Fx, 1, r.bite.x, r.bite.y, UMBRA.radius * 1.3, .45);
    if (p.hp > 0 && hyp(p.x - r.bite.x, p.y - r.bite.y) <= UMBRA.radius) hurt(e, w, "gnoBite"); } }
  // its moves
  if (r.move) runMove(e, r, s, w, p, dt);
  else { e.gnoTip = ease(e.gnoTip, 0, dt * 2.5); e.gnoToll = ease(e.gnoToll, 0, dt * 3); e.gnoNoon = ease(e.gnoNoon, 0, dt * 3); e.gnoHide = ease(e.gnoHide, 0, dt * 3); e.gnoDark = ease(e.gnoDark, 0, dt * 3); e.gnoFlare = 0; e.gnoHandK = ease(e.gnoHandK, 0, dt * 2); e.gnoHandUp = ease(e.gnoHandUp, 0, dt * 2);
    if (roused) { r.gap = Math.max(0, r.gap - dt); if (r.gap <= 0) pickMove(e, r, s, w, p); } }
  // its slow walk across the corridor (never while it strikes, tolls or is held by the hand; never while pinned, e.gnoAnchor)
  const walking = roused && p.hp > 0 && !e.gnoAnchor && (!r.move || r.move === "gnoStones" || r.move === "gnoMidnight") && walkStep(e, r, w, p, dt); e.gnoWalk = ease(e.gnoWalk, walking ? 1 : 0, dt * 3);
  { const bx = p.x - e.x, by = p.y - e.y; e.gnoOver = ease(e.gnoOver, by < .6 && by > -9 && Math.abs(bx) < 3.4 ? 1 : 0, dt * 4); } // presentation: she is behind the blade (both views draw it see-through)
  e.gnoShake = ease(e.gnoShake, 0, dt * 4); if (p.x !== e.x) e.facingX = p.x >= e.x ? 1 : -1;
  e.gnoMove = r.move; return true;
}
function wake(e, w) { if (!e.aggro && w.player.hp > 0 && hyp(w.player.x - e.x, w.player.y - e.y) <= U.sight) e.aggro = true; return !!e.aggro; }
// One step of its walk: toward a hashed spot `near`..`far` from her, east or west of her and a little south (its blade rises past her
// in view; a new spot every `every` s), its foot kept `margin` inside the
// section, never onto a shut tile, never into her. True when it moved.
function walkStep(e, r, w, p, dt) {
  const W = U.walk, size = Number(w.width) || U.dial.size, lo = Math.min(W.margin, size / 2), hi = Math.max(lo, size - 1 - W.margin), Wk = r.walk;
  Wk.t -= dt; if (Wk.t <= 0 || !Number.isFinite(Wk.x)) { Wk.t = W.every; Wk.n++; const k = frac(`${e.id}:gno:walk:${Wk.n}`), a = (k < .5 ? -.1 + k * .8 : .7 + (k - .5) * .8) * Math.PI, /* beside her, a little to the south: its blade rises past her, in view */ d = W.near + (W.far - W.near) * frac(`${e.id}:gno:walkR:${Wk.n}`);
    Wk.x = clamp(p.x + Math.cos(a) * d, lo, hi); Wk.y = clamp(p.y + Math.sin(a) * d, lo, hi); }
  const dx = Wk.x - e.x, dy = Wk.y - e.y, m = hyp(dx, dy); if (m <= W.arrive) return false;
  const step = Math.min(m, W.speed * dt), nx = e.x + dx / m * step, ny = e.y + dy / m * step;
  if (hyp(p.x - nx, p.y - ny) < U.radius + .4 && hyp(p.x - nx, p.y - ny) < hyp(p.x - e.x, p.y - e.y)) return false; // not into her
  const open = w.tileOpen; if (open && !open(nx + .5, ny + .5)) { Wk.t = 0; return false; }
  e.x = nx; e.y = ny; return true;
}

// ---------------------------------------------------------------- choosing a move
// The shadow line she stands near (for the Sundial Strike): the sun's angle whose shadow she is within `near` of, or NaN.
export function strikeLine(e, x, y) {
  const S = U.strike; for (let k = 0; k < (e.gnoRun?.two ? 2 : 1); k++) { const a = (k ? Number(e.gnoSun2A) : Number(e.gnoSunA)) || 0, dx = Math.cos(a + Math.PI), dy = Math.sin(a + Math.PI), rx = x - e.x, ry = y - e.y, along = rx * dx + ry * dy;
    if (along >= -.5 && along <= S.length && Math.abs(-rx * dy + ry * dx) <= S.near) return a + Math.PI; }
  return NaN;
}
const unbroken = (e) => U.dial.stones - brokenCount(e);
export function moveAllowed(e, r, id, T) {
  if (id === "gnoStrike") return Number.isFinite(strikeLine(e, T.x, T.y));
  if (id === "gnoStones") return unbroken(e) > 0 && GNOMON_TIERS[gnomonTierOf(brokenCount(e))].hours > 0;
  if (id === "gnoToll") return gnomonTierOf(brokenCount(e)) > 0;
  if (id === "gnoHand") return raging(e) && r.off >= U.hand.after;
  return true;
}
const READY = new Array(GNOMON_CHOSEN.length);
function pickMove(e, r, s, w, T) {
  let n = 0, sum = 0; const d = hyp(T.x - e.x, T.y - e.y), Wt = GNOMON_TIERS[gnomonTierOf(brokenCount(e))].weights;
  for (const id of GNOMON_CHOSEN) { if (!(Wt[id] > 0)) continue; if ((r.cd[id] || 0) > 0) continue; const a = A_(id); if (d < a.range[0] || d > a.range[1]) continue; if (e.packAttacks && !e.packAttacks.includes(id)) continue; if (!moveAllowed(e, r, id, T)) continue; READY[n++] = id; }
  if (!n) { r.gap = .3; return false; }
  for (let i = 0; i < n; i++) if (READY[i] !== r.last || n === 1) sum += Wt[READY[i]] || 1;
  let k = frac(`${e.id}:gno:pick:${r.seq}`) * sum, id = READY[0];
  for (let i = 0; i < n; i++) { if (READY[i] === r.last && n > 1) continue; k -= Wt[READY[i]] || 1; if (k < 0) { id = READY[i]; break; } }
  startMove(e, r, s, w, T, id); return true;
}
function startMove(e, r, s, w, T, id) {
  r.move = id; r.phase = "windup"; r.mt = r.total = windup(e, s, id); r.seq++; r.last = id;
  const d = r.d; d.k = 0; d.n = 0; d.hit = false; d.ring = -1; d.fired = 0; d.tx = T.x; d.ty = T.y; d.list[0] = d.list[1] = d.list[2] = -1;
  START[id](e, r, w, T, d);
}
function toPhase(r, phase, t) { r.phase = phase; r.mt = t; r.total = t; }
function endMove(e, r) { const id = r.move; clearMove(e); r.move = null; r.phase = null; e.gnoFlare = 0; if (id) { r.cd[id] = A_(id).cooldown; r.gap = U.gap * (raging(e) ? U.rage.gap : 1); } }
function runMove(e, r, s, w, T, dt) { r.mt -= dt; RUN[r.move](e, r, w, T, r.d, dt); if (r.move && r.phase === "recover" && r.mt <= 0) endMove(e, r); }

// The stones a volley strikes with: in turn, the one the shadow points at and the next unbroken ones round the dial; disorganised
// (a `wild` tier), hashed unbroken ones. Into d.list; returns how many.
function pickHours(e, r, d) {
  const T = GNOMON_TIERS[gnomonTierOf(brokenCount(e))], want = Math.min(T.hours, d.list.length); let n = 0, used = 0;
  if (!T.wild) { const h0 = hourAt(e); for (let k = 0; k < U.dial.stones && n < want; k++) { const i = (h0 + k) % U.dial.stones; if (!stoneBroken(e, i)) { d.list[n++] = i; used |= 1 << i; } } return n; }
  for (let k = 0; k < want; k++) { let best = -1, bv = -1; for (let i = 0; i < U.dial.stones; i++) { if (stoneBroken(e, i) || used & (1 << i)) continue; const v = frac(`${e.id}:gno:wild:${r.seq}:${k}:${i}`); if (v > bv) { bv = v; best = i; } }
    if (best < 0) break; d.list[n++] = best; used |= 1 << best; }
  return n;
}

// ---------------------------------------------------------------- the moves
const START = {
  gnoNoon(e, r, w, T, d) { d.ring = mark(gnomonPools(e), "disc", e.x, e.y, { r: U.noon.radius, warn: r.total }); w.say?.(U.text.noon); },
  gnoMidnight(e, r, w, T, d) { const M = U.midnight; d.cx = T.x; d.cy = T.y; d.ka = frac(`${e.id}:gno:hole:${r.seq}`) * TAU; d.kr = M.from + (M.to - M.from) * frac(`${e.id}:gno:holeR:${r.seq}`);
    d.ring = mark(gnomonPools(e), "hole", d.cx + Math.cos(d.ka) * d.kr, d.cy + Math.sin(d.ka) * d.kr, { r: M.hole, warn: r.total, total: r.total }); w.say?.(U.text.midnight); },
  gnoStrike(e, r, w, T, d) { d.a = strikeLine(e, T.x, T.y); if (!Number.isFinite(d.a)) d.a = (Number(e.gnoSunA) || 0) + Math.PI; e.gnoTipA = d.a; d.ring = mark(gnomonPools(e), "line", e.x, e.y, { a: d.a, from: -U.strike.back, len: U.strike.length, half: U.strike.half, warn: r.total }); },
  gnoStones(e, r, w, T, d) { d.n = pickHours(e, r, d); let flare = 0; for (let k = 0; k < d.n; k++) flare |= 1 << d.list[k]; e.gnoFlare = flare; r.hours += d.n; },
  gnoToll(e, r, w, T, d) { const L = U.toll; d.ring = mark(gnomonPools(e), "tollWarn", e.x, e.y, { r: L.r1 + L.band / 2, r0: L.r0 - L.band / 2, warn: r.total }); w.say?.(U.text.toll); }, // all the ring will run over
  gnoHand(e, r, w, T, d) { const H = U.hand, a = Number(e.gnoTiltA) || 0, size = Number(e.gnoSize) || U.dial.size; d.hx = clamp(e.x + Math.cos(a) * H.side, .5, size - 1.5); d.hy = clamp(e.y + Math.sin(a) * H.side, .5, size - 1.5);
    e.gnoHandX = d.hx; e.gnoHandY = d.hy; e.gnoHandUp = 0; r.hands++; d.ring = mark(gnomonPools(e), "hand", d.hx, d.hy, { r: H.radius, warn: r.total }); w.say?.(U.text.hand); },
};
const RUN = {
  gnoNoon(e, r, w, T, d, dt) { const a = A_("gnoNoon"), Fx = gnomonPools(e);
    if (r.phase === "windup") { e.gnoNoon = ease(e.gnoNoon, 1, dt * 5);
      if (r.mt <= 0) { const q = d.ring >= 0 ? Fx.marks[d.ring] : null; if (q) q.on = false; burst(Fx, 0, e.x, e.y, U.noon.radius, .5); w.shake?.(.1, .3); if (T.hp > 0 && hyp(T.x - e.x, T.y - e.y) <= U.noon.radius) hurt(e, w, "gnoNoon"); toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
    e.gnoNoon = ease(e.gnoNoon, 0, dt * 3);
  },
  gnoMidnight(e, r, w, T, d, dt) { const a = A_("gnoMidnight"), Fx = gnomonPools(e), q = d.ring >= 0 ? Fx.marks[d.ring] : null;
    if (r.phase === "windup") { e.gnoHide = ease(e.gnoHide, 1, dt * 4); e.gnoDark = ease(e.gnoDark, .5, dt * 2); if (r.mt <= 0) { toPhase(r, "active", a.active); if (q) { q.warn = 0; q.total = 0; } } return; }
    if (r.phase === "active") { e.gnoDark = ease(e.gnoDark, 1, dt * 6); if (r.two) d.ka += U.midnight.drift * dt; if (q) { q.x = d.cx + Math.cos(d.ka) * d.kr; q.y = d.cy + Math.sin(d.ka) * d.kr; q.t = 0; }
      if (r.mt <= 0) { if (q) q.on = false; d.ring = -1; toPhase(r, "recover", a.recover); } return; }
    e.gnoDark = ease(e.gnoDark, 0, dt * 4); e.gnoHide = ease(e.gnoHide, 0, dt * 3);
  },
  gnoStrike(e, r, w, T, d, dt) { const a = A_("gnoStrike"), Fx = gnomonPools(e), S = U.strike;
    if (r.phase === "windup") { const k = 1 - r.mt / (r.total || 1); e.gnoTipA = d.a; e.gnoTip = k < .7 ? ease(e.gnoTip, -.08, dt * 4) : clamp((k - .7) / .3, 0, 1) * .85; // it rocks back, then falls
      if (r.mt <= 0) { e.gnoTip = 1; const q = d.ring >= 0 ? Fx.marks[d.ring] : null; if (q) q.on = false; const dx = Math.cos(d.a), dy = Math.sin(d.a);
        burst(Fx, 5, e.x + dx * S.length * .5, e.y + dy * S.length * .5, S.length * .5, .65, d.a); w.shake?.(.26, .55); e.gnoShake = 1;
        const rx = T.x - e.x, ry = T.y - e.y, along = rx * dx + ry * dy, off = -rx * dy + ry * dx;
        if (T.hp > 0 && along >= -S.back && along <= S.length && Math.abs(off) <= S.half) hurt(e, w, "gnoStrike");
        if (T.hp > 0 && along >= -1 && along <= S.length + 1 && Math.abs(off) <= S.wave) { P3.x = e.x + dx * clamp(along, 0, S.length); P3.y = e.y + dy * clamp(along, 0, S.length); w.push?.(P3, S.push, S.wave + 1); } // its shock throws her off the line
        toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { e.gnoTip = 1; if (r.mt <= 0) toPhase(r, "recover", a.recover + S.lie); return; }
    e.gnoTip = r.mt > a.recover ? 1 : ease(e.gnoTip, 0, dt * 3.5);
  },
  gnoStones(e, r, w, T, d, dt) { const a = A_("gnoStones"), Fx = gnomonPools(e), size = Number(e.gnoSize) || U.dial.size;
    if (r.phase === "windup") { if (r.mt <= 0) toPhase(r, "active", a.active); return; }
    if (r.phase === "active") { const t = a.active - r.mt;
      while (d.fired < d.n && t >= d.fired * U.stones.stagger) { const i = d.list[d.fired]; d.fired++; if (i < 0 || stoneBroken(e, i)) continue; stoneAt(e, i, PT, size); e.gnoFlare &= ~(1 << i); burst(Fx, 4, PT.x, PT.y, .7, .3, 0, i); strikeHour(e, Fx, w, i, PT.x, PT.y, T); }
      if (r.mt <= 0) { e.gnoFlare = 0; toPhase(r, "recover", a.recover); } return; }
  },
  gnoToll(e, r, w, T, d, dt) { const a = A_("gnoToll"), Fx = gnomonPools(e), L = U.toll;
    if (r.phase === "windup") { const k = 1 - r.mt / (r.total || 1); e.gnoToll = k < .75 ? -k / .75 : -1 + (k - .75) / .25 * 2; // it rocks back, then slams down
      if (r.mt <= 0) { e.gnoToll = 1; const q = d.ring >= 0 ? Fx.marks[d.ring] : null; if (q) q.on = false; d.ring = mark(Fx, "toll", e.x, e.y, { r: L.r0, half: L.band / 2, warn: 0, total: L.run }); d.hit = false; w.shake?.(.22, .5); e.gnoShake = 1; burst(Fx, 6, e.x, e.y, 2.4, .6); toPhase(r, "active", L.run); } return; }
    if (r.phase === "active") { const k = clamp(1 - r.mt / (r.total || 1), 0, 1), R = L.r0 + (L.r1 - L.r0) * k, q = d.ring >= 0 ? Fx.marks[d.ring] : null; if (q) { q.r = R; q.t = 0; }
      e.gnoToll = ease(e.gnoToll, 0, dt * 3); const dd = hyp(T.x - e.x, T.y - e.y);
      if (!d.hit && T.hp > 0 && Math.abs(dd - R) <= L.band / 2) { d.hit = true; hurt(e, w, "gnoToll"); w.push?.(e, L.push, L.r1 + 2); }
      if (r.mt <= 0) { if (q) q.on = false; d.ring = -1; toPhase(r, "recover", a.recover); } return; }
    e.gnoToll = ease(e.gnoToll, 0, dt * 3);
  },
  gnoHand(e, r, w, T, d, dt) { const a = A_("gnoHand"), Fx = gnomonPools(e), H = U.hand;
    if (r.phase === "windup") { e.gnoHandK = clamp(1 - r.mt / (r.total || 1), 0, 1); e.gnoHandX = d.hx; e.gnoHandY = d.hy;
      if (r.mt <= 0) { e.gnoHandK = 1; const q = d.ring >= 0 ? Fx.marks[d.ring] : null; if (q) q.on = false; d.ring = -1; burst(Fx, 8, d.hx, d.hy, H.radius * 1.4, .8); w.shake?.(.3, .6); e.gnoShake = 1;
        if (T.hp > 0 && hyp(T.x - d.hx, T.y - d.hy) <= H.radius) hurt(e, w, "gnoHand"); P3.x = d.hx; P3.y = d.hy; if (T.hp > 0) w.push?.(P3, H.push, H.radius + 2);
        toPhase(r, "active", a.active); } return; }
    if (r.phase === "active") { e.gnoHandK = 1; if (r.mt <= 0) { e.gnoRighted = Math.max(Number(e.gnoRighted) || 0, gnomonTierOf(brokenCount(e))); r.off = 0; w.say?.(U.text.righted); toPhase(r, "recover", Math.max(a.recover, H.right)); } return; }
    // it rights the blade (its tilt eases to what the hand keeps), then the hand lifts away
    const k = clamp(1 - r.mt / (r.total || 1), 0, 1); e.gnoHandUp = k; e.gnoTilt = ease(e.gnoTilt, tiltTarget(e), dt * 3); e.gnoHandK = k < .7 ? 1 : 1 - (k - .7) / .3;
  },
};

// ---------------------------------------------------------------- the hours: each stone's own strike (gnomon.ts HOURS, HOUR_STRIKES)
function strikeHour(e, Fx, w, i, sx, sy, T) {
  const kind = HOURS[i], H = HS[kind], tx = T.x, ty = T.y, aim = Math.atan2(ty - sy, tx - sx), seq = e.gnoRun?.hours || 0;
  if (kind === "lightning" || kind === "wind") { const j = takeIndex(Fx.beams); if (j < 0) return; const b = Fx.beams[j]; b.on = true; b.kind = kind; b.x = sx; b.y = sy; b.a = aim; b.len = H.length; b.half = H.half; b.warn = H.warn; b.total = H.warn; b.live = H.live; b.t = 0; b.hit = false; b.h = i;
    b.mk = mark(Fx, "beam", sx, sy, { a: aim, len: H.length, half: H.half, warn: H.warn, h: i }); return; }
  if (kind === "fire") { for (let k = 0; k < H.patches; k++) { const j = takeIndex(Fx.zones); if (j < 0) break; const z = Fx.zones[j], dd = Math.max(.8, hyp(tx - sx, ty - sy) - (H.patches - 1 - k) * H.step); // marching from the stone's side, the last on her
    z.on = true; z.kind = "fire"; z.x = sx + Math.cos(aim) * dd; z.y = sy + Math.sin(aim) * dd; z.r = H.radius; z.warn = H.warn + k * H.stride; z.total = z.warn; z.life = H.burn; z.t = 0; z.tick = 0; z.h = i; zoneTell(Fx, z); } return; }
  if (kind === "lava") { for (let k = 0; k < H.pools; k++) { const j = takeIndex(Fx.zones); if (j < 0) break; const z = Fx.zones[j], a = frac(`${e.id}:gno:lava:${seq}:${k}`) * TAU, m = k ? H.spread : .3;
    z.on = true; z.kind = "lava"; z.x = tx + Math.cos(a) * m; z.y = ty + Math.sin(a) * m; z.r = H.radius; z.warn = H.warn; z.total = H.warn; z.life = H.burn; z.t = 0; z.tick = 0; z.h = i; zoneTell(Fx, z); } return; }
  if (kind === "ice") { const j = takeIndex(Fx.zones); if (j < 0) return; const z = Fx.zones[j]; z.on = true; z.kind = "ice"; z.x = tx; z.y = ty; z.r = H.radius; z.warn = H.warn; z.total = H.warn; z.life = 0; z.t = 0; z.tick = 0; z.h = i; zoneTell(Fx, z); return; }
  if (kind === "swords") { for (let k = 0; k < H.blades; k++) { const j = takeIndex(Fx.bolts); if (j < 0) break; const b = Fx.bolts[j], a = aim + (k - (H.blades - 1) / 2) * H.spread / Math.max(1, H.blades - 1) * 2;
    b.on = true; b.kind = 0; b.x = b.x0 = sx; b.y = b.y0 = sy - .2; b.vx = Math.cos(a) * H.speed; b.vy = Math.sin(a) * H.speed; b.life = H.range / H.speed; b.t = 0; b.h = i; b.mk = -1; } return; }
  if (kind === "grenades") { for (let k = 0; k < H.count; k++) { const j = takeIndex(Fx.bolts); if (j < 0) break; const b = Fx.bolts[j], a = frac(`${e.id}:gno:fuse:${seq}:${k}`) * TAU, m = k ? H.spread * (.6 + .4 * frac(`${e.id}:gno:fuseR:${seq}:${k}`)) : 0;
    b.on = true; b.kind = 1; b.x = b.x0 = sx; b.y = b.y0 = sy; b.tx = tx + Math.cos(a) * m; b.ty = ty + Math.sin(a) * m; b.vx = 0; b.vy = 0; b.life = H.flight + H.fuse; b.t = 0; b.h = i;
    b.mk = mark(Fx, "fuse", b.tx, b.ty, { r: H.radius, warn: b.life, h: i }); } return; }
  if (kind === "clockwork" || kind === "guardian") { const C = H, g = kind === "guardian" ? 1 : 0; let alive = 0; for (const b of Fx.bots) if (b.on && b.kind === g) alive++;
    for (let k = 0; k < C.count && alive < (g ? 1 : 4); k++) { const j = takeIndex(Fx.bots); if (j < 0) break; const b = Fx.bots[j], a = aim + (k ? .9 : -.9) * (C.count > 1 ? 1 : 0);
      b.on = true; b.kind = g; b.x = sx + Math.cos(a) * .6; b.y = sy + Math.sin(a) * .6; b.hp = C.cracks; b.life = C.life; b.t = 0; b.cd = .6; b.wind = -1; b.face = aim; b.h = i; b.step = 0; b.mk = -1; alive++; }
    burst(Fx, 7, sx, sy, g ? 1.6 : 1, .5, 0, i); }
}

// A zone's tell: its circle until it lands.
function zoneTell(Fx, z) { z.mk = mark(Fx, "zone", z.x, z.y, { r: z.r, warn: z.warn, h: z.h }); }
// ---------------------------------------------------------------- the pools each frame: marks age, bolts fly, zones burn, beams strike, clockwork walks, bursts fade
function tickPools(e, Fx, w, dt) {
  const p = w.player, alive = !e.dead && !!p && p.hp > 0, open = w.projectileOpen || w.tileOpen;
  for (const q of Fx.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  tickTells(Fx.marks, "gnomon", dt); // a stray tell never lingers
  for (const b of Fx.bolts) { if (!b.on) continue; b.t += dt;
    if (b.kind === 1) { const H = HS.grenades; if (b.t < H.flight) { const k = b.t / H.flight; b.x = b.x0 + (b.tx - b.x0) * k; b.y = b.y0 + (b.ty - b.y0) * k; continue; } b.x = b.tx; b.y = b.ty;
      if (b.t >= b.life) { b.on = false; b.mk = unmark(Fx, b.mk); burst(Fx, 9, b.x, b.y, H.radius, .45, 0, b.h); if (alive && hyp(p.x - b.x, p.y - b.y) <= H.radius) hurt(e, w, "gnoGrenade"); } continue; }
    b.x += b.vx * dt; b.y += b.vy * dt; if (b.t >= b.life) { b.on = false; continue; }
    if (open && !open(b.x + .5, b.y + .5)) { b.on = false; burst(Fx, 4, b.x, b.y, .5, .25, 0, b.h); continue; }
    if (alive && hyp(p.x - b.x, p.y - b.y) <= HS.swords.radius + .3) { b.on = false; hurt(e, w, "gnoSwords"); } }
  for (const z of Fx.zones) { if (!z.on) continue; z.t += dt; const inside = alive && hyp(p.x - z.x, p.y - z.y) <= z.r;
    if (z.warn > 0) { z.warn = Math.max(0, z.warn - dt); if (z.warn > 0) continue; z.mk = unmark(Fx, z.mk);
      if (z.kind === "ice") { z.on = false; burst(Fx, 10, z.x, z.y, z.r * 1.2, .5, 0, z.h); if (inside) { hurt(e, w, "gnoIce"); w.slow?.(HS.ice.slow, HS.ice.slowFor); } continue; }
      z.tick = 0; burst(Fx, z.kind === "lava" ? 11 : 12, z.x, z.y, z.r, .35, 0, z.h); }
    z.life -= dt; if (z.life <= 0) { z.on = false; continue; }
    z.tick -= dt; if (z.tick <= 0 && inside) { z.tick = (z.kind === "lava" ? HS.lava : HS.fire).tick; hurt(e, w, z.kind === "lava" ? "gnoLava" : "gnoFire"); } }
  for (const b of Fx.beams) { if (!b.on) continue; b.t += dt; if (b.warn > 0) { b.warn = Math.max(0, b.warn - dt); if (b.warn > 0) continue; b.mk = unmark(Fx, b.mk); if (b.kind === "lightning") burst(Fx, 13, b.x, b.y, b.len, .35, b.a, b.h); }
    b.live -= dt; if (b.live <= 0) { b.on = false; continue; }
    if (!alive) continue; const dx = Math.cos(b.a), dy = Math.sin(b.a), rx = p.x - b.x, ry = p.y - b.y, along = rx * dx + ry * dy, inBand = along >= 0 && along <= b.len && Math.abs(-rx * dy + ry * dx) <= b.half;
    if (!inBand) continue;
    if (!b.hit) { b.hit = true; hurt(e, w, b.kind === "lightning" ? "gnoLaser" : "gnoWind"); }
    if (b.kind === "wind") { P3.x = b.x; P3.y = b.y; w.push?.(P3, HS.wind.push * dt, b.len + 1); } }
  for (const b of Fx.bots) { if (!b.on) continue; b.t += dt; b.life -= dt; if (b.life <= 0 || e.dead) { b.on = false; b.mk = unmark(Fx, b.mk); burst(Fx, 7, b.x, b.y, b.kind ? 1.2 : .7, .45, 0, b.h); continue; }
    const C = b.kind ? HS.guardian : HS.clockwork; if (!alive) continue; const dx = p.x - b.x, dy = p.y - b.y, d = hyp(dx, dy) || 1; b.face = Math.atan2(dy, dx);
    if (b.wind >= 0) { b.wind -= dt; if (b.wind < 0) { b.cd = C.gap; b.mk = unmark(Fx, b.mk); if (b.kind) { burst(Fx, 9, b.x, b.y, HS.guardian.radius, .4, 0, b.h); if (d <= HS.guardian.radius) hurt(e, w, "gnoGuard"); } else if (d <= C.reach + .15) hurt(e, w, "gnoCog"); } continue; }
    b.cd = Math.max(0, b.cd - dt); if (d <= C.reach && b.cd <= 0) { b.wind = C.windup; b.mk = mark(Fx, "bot", b.x, b.y, { r: b.kind ? HS.guardian.radius : C.reach, warn: C.windup, h: b.h }); continue; } // its blow's reach, until it lands
    if (d > C.reach * .8) { const st = Math.min(d - C.reach * .8, C.speed * dt), nx = b.x + dx / d * st, ny = b.y + dy / d * st; if (!w.tileOpen || w.tileOpen(nx + .5, ny + .5)) { b.x = nx; b.y = ny; b.step += st; } } }
}
export const gnomonTwoSuns = (e) => !!e && isGnomon(e) && !!e.gnoRun?.two;
export const gnomonRaging = (e) => !!e && isGnomon(e) && raging(e);
export const hourKind = (i) => HOUR_KINDS[HOURS[((i % 12) + 12) % 12]];
