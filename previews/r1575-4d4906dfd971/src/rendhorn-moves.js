// The Rendhorn's runtime (rendhorn.ts holds every number). It runs its own frame (rendhornFrame, called by monster-pack.ts updatePackMonster
// before the shared brain, which it never uses): its prowl, its turn, its ten moves, its stagger (the shared boss poise) and its pools. Every
// blow is marked first (beast-tells.ts): an arc (the rake, each flurry, each cut), a circle (the pounce, the slam, the rent under her, the
// burning fist), a lane (the charge, the flight, the rush), a fissure, and the wave's reach.
//
// Bounded for the phone: its pools are made once on the creature (e.rhFx, REND.caps: 14 tells, 18 lava patches, 24 orbs, 8 bursts, one rent
// in the air, one rent under her, one wave); a full pool reuses its oldest; a move's working record (e.rhRun.d) is made once and reused;
// nothing is allocated per frame. Every choice is hashed from its id and its move count: no Math.random. A reload resumes no move or hold
// (resetRendhornRuntime): its marks, orbs, lava and rents go.
//
// The pose contract the art reads (rendhorn-render.ts; never timing): e.rhYaw (its facing, a world angle), e.rhWalk (0..1), e.rhGait
// (strides walked), e.rhAir (tiles up: a pounce, the flight), e.rhCrouch (0..1), e.rhWings (0 folded .. 1 spread), e.rhSwing (-1 the
// blade cocked back to its right .. 1 swept through to its left), e.rhRaise (0..1 the blade overhead), e.rhDrag (0..1 the blade dragged
// through the ground), e.rhChop (0..1 the blade just driven into the ground ahead), e.rhPunch (-1 cocked .. 1 thrown), e.rhPunchSide (-1 its free left fist, 1 its sword hand's), e.rhHammer (0..1 both
// fists raised .. down), e.rhReach (0..1 its free arm thrust into the rent), e.rhBlood (0..1 blood-flame on its fist), e.rhHolding,
// e.rhStagger (0..1), e.rhMove, e.rhPhase; its storm form's (e.rhStorm): e.rhSky (0..1 the blade held straight up to the sky, chest open,
// head back), e.rhCall (0..1 its free fist raised to call a bolt; torn down as it lands), e.rhRip (0..1 the Storm Slash's rising rip, the
// blade ending pointed down the fan), e.rhArch (0..1 Black Rain's arch, hanging on its wings), e.rhPulse (0..1 a pulse through the spine
// as a volley lands); e.rhCharge (0..1 the blade crackling: the dormant Thunder Cleave's).
//
// The storm form (rendhorn.ts REND_STORM; stormRendhorn): its kit (REND_STORM_MOVES, REND_STORM_WEIGHTS: the normal ten with three
// replaced, each at the replaced move's weight and timing) and three moves that bring down red and black lightning: Skyfall (one great
// bolt on her, or three in turn, each marked as the one before lands), Storm Slash (the Great Cleave's first cut, then four rows of bolts
// in a fan, one hit at most) and Black Rain (it hangs on its wings while four volleys of seven fall, the last two after it lands). Every
// bolt is a STRIKE (Fx.strikes: marked for its real lead, landing within its mark's r + PAD as the mark runs out, whatever the move is doing
// then; Fx.groups count a slash's one hit and a rain's first share; Fx.rain marks each volley .85 s before it lands). A move that ends as
// it should keeps its strikes (the rain's last volleys fall as it moves on); a stagger, its fall, the shift, a flight home or a reload
// drops every bolt that has not landed, with its mark (dropStrikes). Its pools: REND_STORM_FX.caps (20 strikes, 20 drawn bolts, 4 groups),
// made once on the creature.
// Dormant (rendhorn.ts REND_TEMPERED_MOVES; potential moves for a tempered or arch-tempered Rendhorn, in no kit): the Red Bolt, the Bolt
// Volley, the Red Storm and the Thunder Cleave keep their code here (START / RUN rhBolt, rhVolley, rhStorm, rhThunder), played only by a
// direct startRendhornMove.
import { ensureTells, layTell, tickTells, clearTells, BEAST_TELL_KINDS } from "./beast-tells.js?v=r1575-4d4906dfd971";
import { hashSeed } from "./random.js?v=r1575-4d4906dfd971";
import { REND, REND_WEIGHTS, REND_MOVES, REND_STORM, REND_STORM_FX, REND_STORM_MOVES, REND_STORM_WEIGHTS, REND_TEMPERED, rendAttack, isRendhorn } from "./rendhorn.js?v=r1575-4d4906dfd971";

const TAU = Math.PI * 2, U = REND, A_ = rendAttack;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const frac = (key) => (hashSeed(key) % 1000) / 1000;
const ease = (v, to, k) => (Number(v) || 0) + (to - (Number(v) || 0)) * Math.min(1, k);
const wrap = (a) => { a %= TAU; if (a > Math.PI) a -= TAU; if (a < -Math.PI) a += TAU; return a; };
let K = null; // monster-pack.ts hands over its helpers once (damageOf, windupScale, bossPoise)
export function installRendhornKit(kit) { K = kit; }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const RH_FX_VERSION = 1;
function poolOf(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshLava = () => ({ on: false, x: 0, y: 0, r: 0, t: 0, life: 0, kind: 0 }); // kind 0: the flight's wake, 1: an eruption's pool
const freshOrb = () => ({ on: false, x: 0, y: 0, a: 0, sp: 0, t: 0 });
const freshBurst = () => ({ on: false, kind: 0, x: 0, y: 0, r: 0, t: 0, total: 0 });
// A strike: a bolt marked and falling (`left` s to go, `total` its lead; `id` the move it is, its blow `share` of that move's damage,
// `after` once its group has hit; `once`: its group hits once at most; `g` its group, 0 none; `light`: the one wash of its row or volley).
const freshStrike = () => ({ on: false, x: 0, y: 0, r: 0, left: 0, total: 0, t: 0, n: 0, mk: null, id: "", share: 1, after: 1, once: false, g: 0, light: false });
const freshBolt = () => ({ on: false, x: 0, y: 0, t: 0, life: 0, seed: 0, kind: 0, light: false }); // a bolt drawn (lit, then its scorch; kind 1 the dormant Thunder Cleave's band)
const freshGroup = () => ({ on: false, g: 0, hits: 0, t: 0 }); // the hits a slash's or a rain's strikes have landed between them
const freshRain = () => ({ on: false, t: 0, T0: 0, k: 0, g: 0, seq: 0 }); // Black Rain's volleys still to be marked (t s since it began; T0 the first's landing)
export function rendhornPools(e) {
  if (e.rhFx && e.rhFx.v === RH_FX_VERSION && Array.isArray(e.rhFx.bursts) && e.rhFx.rent && e.rhFx.grip && e.rhFx.wave) { ensureTells(e.rhFx, "rendhorn"); return stormPools(e.rhFx); } // a saved pool of older marks is made again (beast-tells.ts)
  const C = U.caps; e.rhFx = { v: RH_FX_VERSION, clock: 0, burnWait: 0, marks: ensureTells({ marks: null }, "rendhorn"), lava: poolOf(C.lava, freshLava), orbs: poolOf(C.orbs, freshOrb), bursts: poolOf(C.bursts, freshBurst),
    rent: { on: false, x: 0, y: 0, a: 0, k: 0 }, grip: { on: false, x: 0, y: 0, k: 0, hand: 0 }, wave: { on: false, x: 0, y: 0, r: 0, hit: false } };
  return stormPools(e.rhFx);
}
// The lightning's pools (REND_STORM_FX.caps), made once on its effects record (a saved record without them, or of another size, gains
// them empty).
function stormPools(Fx) { const C = REND_STORM_FX.caps;
  if (!Array.isArray(Fx.strikes) || Fx.strikes.length !== C.strikes || !("share" in (Fx.strikes[0] || {}))) Fx.strikes = poolOf(C.strikes, freshStrike);
  if (!Array.isArray(Fx.bolts) || Fx.bolts.length !== C.bolts) Fx.bolts = poolOf(C.bolts, freshBolt);
  if (!Array.isArray(Fx.groups) || Fx.groups.length !== C.groups) Fx.groups = poolOf(C.groups, freshGroup);
  if (!Fx.rain || typeof Fx.rain !== "object") Fx.rain = freshRain(); if (!Number.isFinite(Fx.gseq)) Fx.gseq = 0; return Fx; }
// A free entry, else the one that has lived longest (`t`): a full pool reuses its oldest.
function take(list) { let best = 0, bt = -1; for (let i = 0; i < list.length; i++) { const q = list[i]; if (!q.on) return q; if (q.t > bt) { bt = q.t; best = i; } } return list[best]; }
export function rendhornLive(e, kind) { const L = e?.rhFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on) n++; return n; }
function burst(Fx, kind, x, y, r, total) { const q = take(Fx.bursts); q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; }
function mark(Fx, kind, x, y, o) { const i = layTell(Fx.marks, "rendhorn", kind, x, y, o); return i >= 0 ? Fx.marks[i] : null; }
function lava(Fx, x, y, r, life, kind) { const q = take(Fx.lava); q.on = true; q.x = x; q.y = y; q.r = r; q.t = 0; q.life = life; q.kind = kind; return q; }
function orb(Fx, x, y, a, sp) { const q = take(Fx.orbs); q.on = true; q.x = x; q.y = y; q.a = a; q.sp = sp; q.t = 0; }
function clearMarks(e) { const Fx = e.rhFx; if (Fx) clearTells(Fx.marks); }
function clearMoveMarks(e) { const Fx = e.rhFx; if (!Fx) return; for (const q of Fx.marks) if (q.on && q.src !== STRIKE_SRC) q.on = false; } // every mark but a falling strike's
function closeRents(Fx) { Fx.rent.on = false; Fx.rent.k = 0; Fx.grip.on = false; Fx.grip.k = 0; Fx.grip.hand = 0; }
function bolt(Fx, x, y, seed, kind = 0, light = false) { const q = take(Fx.bolts); q.on = true; q.x = x; q.y = y; q.t = 0; q.life = REND_STORM_FX.look.scorch; q.seed = seed; q.kind = kind; q.light = !!light; return q; }
// Lay a strike: its mark (the tell is the hit: its `r`, its real `lead`) and its record (o: r, lead, id, share, after, once, g, light, n).
const STRIKE_SRC = "strike", STRIKE_MARK = { r: 0, warn: 0, n: 0, src: STRIKE_SRC };
function strike(Fx, kind, x, y, o) { const q = take(Fx.strikes); if (q.on && q.mk) q.mk.on = false;
  q.on = true; q.x = x; q.y = y; q.r = o.r; q.left = q.total = Math.max(0, o.lead); q.t = 0; q.n = o.n || 0; q.id = o.id; q.share = o.share ?? 1; q.after = o.after ?? q.share; q.once = !!o.once; q.g = o.g || 0; q.light = !!o.light;
  STRIKE_MARK.r = o.r; STRIKE_MARK.warn = q.left; STRIKE_MARK.n = q.n; q.mk = mark(Fx, kind, x, y, STRIKE_MARK); return q; }
function moveStrike(q, x, y) { if (!q?.on) return; q.x = x; q.y = y; if (q.mk?.on) { q.mk.x = x; q.mk.y = y; } }
// A new group of strikes (a slash's, a rain's): its number, its record (the oldest reused).
function group(Fx) { const G = take(Fx.groups); G.on = true; G.g = Fx.gseq = (Fx.gseq % 1e6) + 1; G.hits = 0; G.t = 0; return G.g; }
function groupOf(Fx, g) { if (!g) return null; for (const G of Fx.groups) if (G.on && G.g === g) return G; return null; }
// Every bolt that has not landed goes, with its mark, and the rain's volleys still to come (a stagger, its fall, the shift, a flight home, a reload).
function dropStrikes(Fx) { if (!Array.isArray(Fx?.strikes)) return; for (const q of Fx.strikes) { if (q.on && q.mk) q.mk.on = false; q.on = false; q.mk = null; } if (Fx.rain) Fx.rain.on = false; }
export function clearRendhornPools(e) { const Fx = e.rhFx; if (!Fx) return; for (const k of ["marks", "lava", "orbs", "bursts", "strikes", "bolts", "groups"]) if (Array.isArray(Fx[k])) for (const q of Fx[k]) q.on = false; dropStrikes(Fx); closeRents(Fx); Fx.wave.on = false; }
// The storm form (rendhorn.ts REND_STORM): its flag and its kit. Idempotent; its pose and pools are the Rendhorn's own. Never the ally.
export function stormRendhorn(e) { if (!isRendhorn(e) || e.rendAlly) return e; e.rhStorm = true; e.packAttacks = [...REND_STORM_MOVES]; for (const k of STORM_POSE) if (!(k in e)) e[k] = 0; return e; }
const STORM_POSE = Object.freeze(["rhSky", "rhCall", "rhRip", "rhArch", "rhPulse", "rhCharge"]);

// ---------------------------------------------------------------- the pose contract's rest; the run record; a reload
export const rendhornPoseDefaults = () => ({ rhYaw: NaN, rhWalk: 0, rhGait: 0, rhAir: 0, rhCrouch: 0, rhWings: 0, rhSwing: 0, rhRaise: 0, rhChop: 0, rhDrag: 0, rhPunch: 0, rhPunchSide: -1, rhHammer: 0,
  rhReach: 0, rhBlood: 0, rhHolding: false, rhMash: 0, rhStagger: 0, rhMove: null, rhPhase: null, rhSky: 0, rhCall: 0, rhRip: 0, rhArch: 0, rhPulse: 0, rhCharge: 0 });
const RUN_V = 1;
const freshRun = () => ({ v: RUN_V, move: null, phase: null, mt: 0, total: 0, seq: 0, cd: {}, gap: U.first, last: null, fight: 0, px: NaN, py: NaN,
  hold: { on: false, left: 0, freed: false }, d: { hit: false, n: 0, a: 0, dir: 1, x: 0, y: 0, cx: 0, cy: 0, sx: 0, sy: 0, moved: 0, t: 0, tick: 0, laid: 0, landed: false, launched: false, mk: null, mk2: null, sk: null } });
export function rendhornRunOf(e) { if (!e.rhRun || e.rhRun.v !== RUN_V || !e.rhRun.d || !e.rhRun.hold || !e.rhRun.cd) e.rhRun = freshRun(); return e.rhRun; }
// A reload (monster-pack.ts resetPackRuntime): no move or hold resumes; every pool empties; it stands at rest, facing as it faced.
export function resetRendhornRuntime(e) {
  const r = rendhornRunOf(e); r.move = null; r.phase = null; r.hold.on = false; r.hold.left = 0; r.hold.freed = false; r.gap = Math.max(r.gap, U.first); r.px = NaN; r.py = NaN; r.d.mk = null; r.d.mk2 = null; r.d.sk = null; clearRendhornPools(e);
  const yaw = Number(e.rhYaw); Object.assign(e, rendhornPoseDefaults(), { rhYaw: Number.isFinite(yaw) ? yaw : 0, rhGait: Number(e.rhGait) || 0, untargetable: false });
  return e;
}

// ---------------------------------------------------------------- damage and pacing
export function rendhornDmg(e, id, share = 1) { return Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (A_(id)?.damage ?? 1)) * share)); }
const windup = (e, s, id) => Math.max(Number(A_(id).minWindup) || 0, A_(id).windup * Math.max(1, Number(K?.windupScale?.(s, e)) || 1)); // its paced wind-up, never under its own `minWindup` (its shipped timing)
const OPT = { source: "" }, BURN_OPT = { source: "rhLava", jumpable: true }, WAVE_OPT = { source: "rhWave", jumpable: true }, CLUTCH_OPT = { source: "rhRend", grab: true, piercing: true }, PUNCH_HELD = { source: "rhRend", piercing: true }, PUNCH_FREE = { source: "rhRend" };
function hurt(e, w, id, share = 1, opts = null) { const p = w.player; if (!(p?.hp > 0)) return false; if (!opts) { OPT.source = id; opts = OPT; } return !!w.hurt?.(e, rendhornDmg(e, id, share), opts); }

// ---------------------------------------------------------------- geometry
function laneDist(px, py, ax, ay, a, len) { const ux = Math.cos(a), uy = Math.sin(a), t = clamp((px - ax) * ux + (py - ay) * uy, 0, len); return hyp(px - ax - ux * t, py - ay - uy * t); }
// Whether (px, py) is in the sector from (x, y) facing `a`, `span` either side, between `r0` and `r` (`pad` the Wayfarer's allowance).
function inSector(px, py, x, y, a, span, r0, r, pad) { const dx = px - x, dy = py - y, d = hyp(dx, dy); if (d > r + pad || d < r0 - pad) return false; if (d < 1e-6) return true; const off = Math.abs(wrap(Math.atan2(dy, dx) - a)) - span; return off <= 0 || d * Math.sin(Math.min(off, Math.PI / 2)) <= pad; }
const PAD = .3;
const lo = () => U.walk.inset, hi = (w) => (Number(w.width) || 32) - 1 - U.walk.inset, hiY = (w) => (Number(w.height) || Number(w.width) || 32) - 1 - U.walk.inset;
function turnTo(e, want, rate, dt) { const yaw = Number.isFinite(e.rhYaw) ? e.rhYaw : want, d = wrap(want - yaw), st = rate * dt; e.rhYaw = wrap(yaw + clamp(d, -st, st)); return Math.abs(d); }
function step(e, w, sx, sy) { let moved = w.move ? w.move(e, sx, sy) : (e.x += sx, e.y += sy, true); if (!moved && w.move) moved = w.move(e, sx, 0) || w.move(e, 0, sy); e.x = clamp(e.x, lo(), hi(w)); e.y = clamp(e.y, lo(), hiY(w)); return moved; }

// ---------------------------------------------------------------- every frame
// True when its frame is spent (always, but for a retreat with somewhere to go: then monster-pack.js?v=r1575-4d4906dfd971's fleeStep carries it home).
export function rendhornFrame(e, s, w) {
  const dt = Number(w.dt) || 0; if (!(dt > 0)) return true;
  const Fx = rendhornPools(e), r = rendhornRunOf(e), p = w.player; Fx.clock += dt;
  if (!("rhWalk" in e)) Object.assign(e, rendhornPoseDefaults());
  if (!Number.isFinite(e.rhYaw)) e.rhYaw = Math.atan2(p.y - e.y, p.x - e.x) || 0;
  if (!(Number(e.bodyRadius) >= U.radius)) e.bodyRadius = U.radius;
  tickPools(e, Fx, w, p, dt);
  e.hitFlash = Math.max(0, (Number(e.hitFlash) || 0) - dt); e.recoil = 0; e.hitStun = 0; // its stagger is the boss poise's, below
  if (e.dead || e.fleeTo || e.retreating) {
    if (r.move) endMove(e, r, w, true); letGo(e, r, w); clearMarks(e); dropStrikes(Fx); closeRents(Fx); rest(e, dt); // its bolts in the air go with it
    if (e.dead) { clearRendhornPools(e); e.rhWalk = 0; e.rhAir = ease(e.rhAir, 0, dt * 6); return true; } // its fall sweeps every pool: nothing of it lingers
    // flying home: wings spread, the gait from how far it went (fleeStep moves it), facing the way it goes
    if (Number.isFinite(r.px)) { const mx = e.x - r.px, my = e.y - r.py, m = hyp(mx, my); if (m > 1e-4 && m < 2) { turnTo(e, Math.atan2(my, mx), U.walk.turn, dt); e.rhGait = ((Number(e.rhGait) || 0) + m / U.walk.stride) % 4096; } }
    r.px = e.x; r.py = e.y; e.rhWalk = ease(e.rhWalk, 0, dt * 3); e.rhWings = ease(e.rhWings, 1, dt * 3); e.rhAir = ease(e.rhAir, U.flight.rise, dt * 2); e.rhMove = null; return !e.fleeTo;
  }
  r.px = e.x; r.py = e.y;
  // a stagger (the shared boss poise: enough blows landed): the move in hand ends, what it holds is let go, it reels
  if (K?.bossPoise && e.pack && K.bossPoise(e, e.pack, w)) { if (r.move) endMove(e, r, w, true); dropStrikes(Fx); letGo(e, r, w); closeRents(Fx); rest(e, dt); e.rhStagger = ease(e.rhStagger, 1, dt * 8); e.rhWalk = ease(e.rhWalk, 0, dt * 6); e.rhMove = null; e.rhPhase = null; return true; }
  e.rhStagger = ease(e.rhStagger, 0, dt * 4);
  if (!e.aggro && p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= U.walk.sight) e.aggro = true;
  const roused = !!e.aggro;
  if (roused) { r.fight += dt; for (const id in r.cd) if (r.cd[id] > 0) r.cd[id] = Math.max(0, r.cd[id] - dt); }
  // the Questing Beast's evasion (monster-pack.ts evade, QB_MOVES: its spring aside from a shot or a swing, on its own cooldown): between moves
  // or out of a move's recovery, never while it holds her
  const P = e.pack; if (P && K?.evade && roused && p.hp > 0) { const cd = P.cd || (P.cd = {}); if (cd.qbEvade > 0) cd.qbEvade = Math.max(0, cd.qbEvade - dt);
    if ((!r.move || r.phase === "recover") && !r.hold.on && K.evade(e, P, w)) { if (r.move) endMove(e, r, w); rest(e, dt); e.rhAir = Math.max(0, Number(e.hopLift) || 0); e.rhWings = ease(e.rhWings, .6, dt * 8); e.rhWalk = ease(e.rhWalk, 0, dt * 6); e.rhMove = null; e.rhPhase = null; return true; }
    if (!P.evade && e.untargetable && !e.retreating) e.untargetable = false; }
  if (r.move) runMove(e, r, s, w, p, dt);
  else {
    rest(e, dt);
    const d = hyp(p.x - e.x, p.y - e.y), want = Math.atan2(p.y - e.y, p.x - e.x);
    if (roused && p.hp > 0) {
      const off = turnTo(e, want, U.walk.turn, dt);
      if (d > U.walk.standoff && off < 1.2) { const go = U.walk.speed * dt, sx = Math.cos(e.rhYaw) * go, sy = Math.sin(e.rhYaw) * go, x0 = e.x, y0 = e.y;
        if (step(e, w, sx, sy)) { const m = hyp(e.x - x0, e.y - y0); e.rhGait = ((Number(e.rhGait) || 0) + m / U.walk.stride) % 4096; } e.rhWalk = ease(e.rhWalk, 1, dt * 5); }
      else e.rhWalk = ease(e.rhWalk, 0, dt * 5);
      r.gap = Math.max(0, r.gap - dt); if (r.gap <= 0) pickMove(e, r, s, w, p);
    } else e.rhWalk = ease(e.rhWalk, 0, dt * 3);
  }
  e.facingX = Math.cos(e.rhYaw) < 0 ? -1 : 1;
  e.rhHolding = r.hold.on; e.rhMove = r.move; e.rhPhase = r.phase; return true;
}
// The pose eases back to rest between moves.
function rest(e, dt) {
  e.rhCrouch = ease(e.rhCrouch, 0, dt * 5); e.rhWings = ease(e.rhWings, 0, dt * 3); e.rhSwing = ease(e.rhSwing, 0, dt * 4); e.rhRaise = ease(e.rhRaise, 0, dt * 5); e.rhChop = ease(e.rhChop, 0, dt * 1.6); e.rhDrag = ease(e.rhDrag, 0, dt * 5);
  e.rhPunch = ease(e.rhPunch, 0, dt * 6); e.rhHammer = ease(e.rhHammer, 0, dt * 5); e.rhReach = ease(e.rhReach, 0, dt * 5); e.rhBlood = ease(e.rhBlood, 0, dt * 2); e.rhAir = ease(e.rhAir, 0, dt * 8);
  if (e.rhStorm || e.rhCall || e.rhCharge) { e.rhSky = ease(e.rhSky, 0, dt * 5); e.rhCall = ease(e.rhCall, 0, dt * 6); e.rhRip = ease(e.rhRip, 0, dt * 4); e.rhArch = ease(e.rhArch, 0, dt * 5); e.rhPulse = ease(e.rhPulse, 0, dt * 6); e.rhCharge = ease(e.rhCharge, 0, dt * 3); }
}

// ---------------------------------------------------------------- choosing a move
const READY = new Array(Math.max(REND_MOVES.length, REND_STORM_MOVES.length));
function pickMove(e, r, s, w, T) {
  let n = 0, sum = 0; const d = hyp(T.x - e.x, T.y - e.y), storm = !!e.rhStorm && !e.rendAlly, LIST = storm ? REND_STORM_MOVES : REND_MOVES, WT = storm ? REND_STORM_WEIGHTS : REND_WEIGHTS; // the storm form: its own kit, the same pick
  for (const id of LIST) { if ((r.cd[id] || 0) > 0) continue; const a = A_(id); if (d < a.range[0] || d > a.range[1]) continue; if (e.packAttacks && !e.packAttacks.includes(id)) continue; READY[n++] = id; }
  if (!n) { r.gap = .25; return false; }
  for (let i = 0; i < n; i++) if (READY[i] !== r.last || n === 1) sum += WT[READY[i]] || 1;
  let k = frac(`${e.id}:rh:pick:${r.seq}`) * sum, id = READY[0];
  for (let i = 0; i < n; i++) { if (READY[i] === r.last && n > 1) continue; k -= WT[READY[i]] || 1; if (k < 0) { id = READY[i]; break; } }
  startMove(e, r, s, w, T, id); return true;
}
export function startRendhornMove(e, s, w, id) { const r = rendhornRunOf(e); rendhornPools(e); if (!("rhWalk" in e)) Object.assign(e, rendhornPoseDefaults()); if (!Number.isFinite(e.rhYaw)) e.rhYaw = 0; startMove(e, r, s, w, w.player, id); return r; }
function startMove(e, r, s, w, T, id) {
  r.move = id; r.phase = "windup"; r.mt = r.total = windup(e, s, id); r.seq++; r.last = id;
  const d = r.d; d.hit = false; d.n = 0; d.moved = 0; d.t = 0; d.tick = 0; d.laid = 0; d.landed = false; d.launched = false; d.mk = null; d.mk2 = null; d.sk = null;
  d.a = Math.atan2(T.y - e.y, T.x - e.x); d.x = e.x; d.y = e.y; d.cx = T.x; d.cy = T.y; d.dir = frac(`${e.id}:rh:dir:${r.seq}`) < .5 ? -1 : 1;
  w.moveSeen?.(e, id);
  START[id](e, r, w, T, d);
}
function toPhase(r, phase, t) { r.phase = phase; r.mt = t; r.total = t; }
// `early` (a stagger, a flight home): its bolts in the air go with it. A move that ends as it should keeps them, with their marks (the
// rain's last volleys fall as it moves on).
function endMove(e, r, w, early = false) {
  const id = r.move; if (early && e.rhFx) dropStrikes(e.rhFx); clearMoveMarks(e); if (r.hold.on) letGo(e, r, w); r.move = null; r.phase = null; r.d.mk = null; r.d.mk2 = null; r.d.sk = null; if (e.rhFx) closeRents(e.rhFx);
  if (!id) return; r.cd[id] = A_(id).cooldown; r.gap = U.gap;
}
function runMove(e, r, s, w, T, dt) { r.mt -= dt; RUN[r.move](e, r, w, T, r.d, dt); if (r.move && r.phase === "recover" && r.mt <= 0) endMove(e, r, w); }
function letGo(e, r, w) { if (!r.hold.on) return; r.hold.on = false; r.hold.left = 0; e.rhMash = 0; e.rhHolding = false; w?.release?.(e); }
const wound = (r) => clamp(1 - r.mt / (r.total || 1), 0, 1);
const tracking = (r, share) => r.mt > r.total * (1 - share);
function aimAt(e, d, T, reach = Infinity) { d.a = Math.atan2(T.y - e.y, T.x - e.x); const dx = T.x - e.x, dy = T.y - e.y, m = hyp(dx, dy); const k = m > reach ? reach / m : 1; d.cx = e.x + dx * k; d.cy = e.y + dy * k; }
function follow(e, d) { const q = d.mk; if (q && q.on) { q.x = e.x; q.y = e.y; q.a = d.a; } }
function dropMarks(d) { if (d.mk) d.mk.on = false; if (d.mk2) d.mk2.on = false; d.mk = d.mk2 = null; }
// A run along d.a: `speed` tiles a second for `dist`; strikes once within `hit` of its body. Returns true when it is done.
function charge(e, r, w, T, d, dt, id, speed, dist, hit, opts = null) {
  const go = Math.min(speed * dt, dist - d.moved); if (go <= 0) return true;
  const sx = Math.cos(d.a) * go, sy = Math.sin(d.a) * go, x0 = e.x, y0 = e.y, ok = step(e, w, sx, sy), m = hyp(e.x - x0, e.y - y0); d.moved += ok ? Math.max(m, go * .25) : dist;
  e.rhGait = ((Number(e.rhGait) || 0) + m / U.walk.stride) % 4096; e.rhWalk = 1;
  if (!d.hit && T.hp > 0 && hyp(T.x - e.x, T.y - e.y) <= hit) { d.hit = true; if (hurt(e, w, id, 1, opts)) { w.throwPlayer?.(e, { x: Math.cos(d.a), y: Math.sin(d.a) }, 1.2); w.shake?.(.12, .3); } }
  return !ok || d.moved >= dist - 1e-6;
}

// ---------------------------------------------------------------- the moves
const START = {
  rhRake(e, r, w, T, d) { const R = U.rake; e.rhPunchSide = -1; d.mk = mark(rendhornPools(e), "arc", e.x, e.y, { a: d.a, span: R.arc / 2, r: R.reach, warn: r.total }); },
  rhFlurry(e, r, w, T, d) { const F = U.flurry; d.mk = mark(rendhornPools(e), "arc", e.x, e.y, { a: d.a, span: F.arc / 2, r: F.reach + F.lunge * F.punches, warn: r.total }); }, // the whole flurry's reach, each lunge's too
  rhPounce(e, r, w, T, d) { const P = U.pounce; aimAt(e, d, T, P.reach); d.mk = mark(rendhornPools(e), "circle", d.cx, d.cy, { r: P.r, warn: r.total }); },
  rhSpiral(e, r, w, T, d) { const S = U.spiral; d.mk = mark(rendhornPools(e), "wave", e.x, e.y, { r: S.speed * S.life, warn: r.total }); d.a = frac(`${e.id}:rh:spiral:${r.seq}`) * TAU; }, // where its orbs reach (a zone: dodge the arms)
  rhWave(e, r, w, T, d) { const W = U.wave; d.mk = mark(rendhornPools(e), "wave", e.x, e.y, { r: W.r + W.band, warn: r.total }); },
  rhBarrage(e, r, w, T, d) { const B = U.barrage; d.mk = mark(rendhornPools(e), "lane", e.x, e.y, { a: d.a, len: B.dist, half: B.hit, warn: r.total }); },
  rhCleave(e, r, w, T, d) { const C = U.cleave; d.n = 0; d.mk = mark(rendhornPools(e), "cleave", e.x, e.y, { a: d.a, span: C.arc / 2, r: C.reach, r0: C.inner, warn: r.total }); },
  rhFlight(e, r, w, T, d) { const F = U.flight; d.mk = mark(rendhornPools(e), "lane", e.x, e.y, { a: d.a, len: F.dist, half: F.hit, warn: r.total }); w.say?.(U.text.flight); },
  rhOverhead(e, r, w, T, d) { const O = U.overhead, Fx = rendhornPools(e); d.cx = e.x + Math.cos(d.a) * O.at; d.cy = e.y + Math.sin(d.a) * O.at;
    d.mk = mark(Fx, "slam", d.cx, d.cy, { r: O.r, warn: r.total }); d.mk2 = mark(Fx, "fissure", d.cx, d.cy, { a: d.a, from: 0, len: O.fissure + O.pool, half: O.half, warn: r.total }); },
  rhRend(e, r, w, T, d) { const R = U.rend, Fx = rendhornPools(e); r.hold.freed = false; d.cx = T.x; d.cy = T.y;
    d.mk = mark(Fx, "rent", T.x, T.y, { r: R.r, warn: r.total }); Fx.grip.on = true; Fx.grip.x = T.x; Fx.grip.y = T.y; Fx.grip.k = 0; Fx.grip.hand = 0; w.say?.(U.text.rend); },
  // the storm form (rendhorn.ts REND_STORM)
  // Skyfall: one great bolt or three (a hashed pick); the first marked on her now, no farther than its reach from him, for the whole warning.
  rhSkyfall(e, r, w, T, d) { const K_ = ST.skyfall, Fx = rendhornPools(e); d.n = frac(`${e.id}:rh:skyfall:${r.seq}`) < K_.triple.chance ? 3 : 1; d.laid = 1;
    const M = d.n === 1 ? K_.single : K_.triple; aimAt(e, d, T, d.n === 1 ? K_.reach : K_.triple.reach);
    d.sk = strike(Fx, d.n === 1 ? "skyBolt" : "bolt", d.cx, d.cy, { r: M.r, lead: r.total, id: "rhSkyfall", share: M.share, light: true, n: (r.seq * 31) % 997 }); },
  // Storm Slash: the Great Cleave's first cut, marked as the Cleave's.
  rhStormSlash(e, r, w, T, d) { const C = U.cleave; d.n = 0; d.mk = mark(rendhornPools(e), "cleave", e.x, e.y, { a: d.a, span: C.arc / 2, r: C.reach, r0: C.inner, warn: r.total }); },
  // Black Rain: its volleys, each marked `lead` s before it lands (Fx.rain: the first as the warning ends); the first may be marked now.
  rhBlackRain(e, r, w, T, d) { const Fx = rendhornPools(e), R = Fx.rain; R.on = true; R.t = 0; R.T0 = r.total; R.k = 0; R.seq = r.seq; R.g = group(Fx); rainTick(e, Fx, T, 0); w.say?.(REND_STORM_FX.text.rain); },
  // dormant (rendhorn.ts REND_TEMPERED_MOVES: potential moves for a tempered or arch-tempered Rendhorn, in no kit)
  rhBolt(e, r, w, T, d) { d.mk = mark(rendhornPools(e), "bolt", T.x, T.y, { r: E_.bolt.r, warn: r.total }); },
  rhVolley(e, r, w, T, d) { const V_ = E_.volley, Fx = rendhornPools(e); d.mk = mark(Fx, "volley", T.x, T.y, { r: V_.r, warn: r.total, n: 0 });
    const m = V_.n - 1, a0 = frac(`${e.id}:rh:volley:${r.seq}`) * TAU; for (let i = 0; i < m; i++) { const a = a0 + i * TAU / m + (frac(`${e.id}:rh:volley:${r.seq}:${i}:a`) - .5) * .5, rr = V_.ring[0] + (V_.ring[1] - V_.ring[0]) * frac(`${e.id}:rh:volley:${r.seq}:${i}:r`);
      VOL_OFF[i * 2] = Math.cos(a) * rr; VOL_OFF[i * 2 + 1] = Math.sin(a) * rr; mark(Fx, "volley", T.x + VOL_OFF[i * 2], T.y + VOL_OFF[i * 2 + 1], { r: V_.r, warn: r.total, n: i + 1 }); } },
  rhStorm(e, r, w, T, d) { const S = E_.storm; d.cx = T.x; d.cy = T.y; d.mk = mark(rendhornPools(e), "storm", T.x, T.y, { r: S.area, warn: r.total + (S.bolts - 1) * S.every + S.lead }); },
  rhThunder(e, r, w, T, d) { const H = E_.thunder, Fx = rendhornPools(e); d.mk = mark(Fx, "tcut", e.x, e.y, { a: d.a, span: H.arc / 2, r: H.reach, r0: H.inner, warn: r.total });
    for (let k = 0; k < H.waves; k++) { const W = thunderWave(k); mark(Fx, "twave", e.x, e.y, { a: d.a, span: W.span, r: W.r, r0: W.r0, warn: r.total + (k + 1) * H.between, n: k }); } },
};
const ST = REND_STORM, E_ = REND_TEMPERED, VOL_OFF = new Float64Array(2 * (REND_TEMPERED.volley.n - 1)); // the dormant volley's ring round her (its offsets, written at its start)
// The dormant Thunder Cleave's wave k: its band (r0..r) and half-angle (one reused record).
const TW = { r0: 0, r: 0, span: 0 };
export function thunderWave(k) { const H = E_.thunder; TW.r0 = H.reach + H.gap + k * (H.depth + H.gap); TW.r = TW.r0 + H.depth; TW.span = H.arc / 2 + H.widen * (k + 1); return TW; }
// Black Rain's volleys (REND_STORM.rain), run from the pools each frame so they go on after the move: volley k lands at T0 + k × every
// and is marked `lead` s before (at once, if the warning is shorter): one bolt on her, `around` round it `spacing` out, turned by a hash.
function rainTick(e, Fx, p, dt) { const R = Fx.rain, S = ST.rain; if (!R?.on) return; R.t += dt;
  while (R.k < S.volleys) { const land = R.T0 + R.k * S.every; if (R.t + 1e-9 < land - S.lead) break;
    const lead = Math.max(0, land - R.t), a0 = frac(`${e.id}:rh:rain:${R.seq}:${R.k}`) * TAU, px = Number(p?.x) || 0, py = Number(p?.y) || 0;
    for (let j = 0; j <= S.around; j++) { const a = a0 + (j - 1) * TAU / S.around, x = j ? px + Math.cos(a) * S.spacing : px, y = j ? py + Math.sin(a) * S.spacing : py;
      strike(Fx, "bolt", x, y, { r: S.r, lead, id: "rhBlackRain", share: S.first, after: S.share, g: R.g, light: j === 0, n: (R.seq * 31 + R.k * 7 + j * 3) % 997 }); }
    R.k++; }
  if (R.k >= S.volleys) R.on = false; }
const BOLT_OPT = { source: "" }, BEAST_TELL_LIFE = BEAST_TELL_KINDS.rendhorn.life; // a group lives as long as a stray mark may
function zap(e, w, id, share = 1) { BOLT_OPT.source = id; return hurt(e, w, id, share, BOLT_OPT); }
const RUN = {
  rhRake(e, r, w, T, d, dt) { const R = U.rake, a = A_("rhRake");
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, R.track)) d.a = Math.atan2(T.y - e.y, T.x - e.x); follow(e, d); turnTo(e, d.a, 7, dt); e.rhPunchSide = -1; e.rhPunch = -k; e.rhCrouch = .2 * k;
      if (r.mt <= 0) { dropMarks(d); if (T.hp > 0 && inSector(T.x, T.y, e.x, e.y, d.a, R.arc / 2, 0, R.reach, PAD)) hurt(e, w, "rhRake"); e.rhPunch = 1; burst(rendhornPools(e), 3, e.x + Math.cos(d.a) * R.reach * .7, e.y + Math.sin(d.a) * R.reach * .7, .8, .3); toPhase(r, "recover", a.recover); } return; }
  },
  rhFlurry(e, r, w, T, d, dt) { const F = U.flurry, a = A_("rhFlurry");
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, .6)) d.a = Math.atan2(T.y - e.y, T.x - e.x); follow(e, d); turnTo(e, d.a, 7, dt); e.rhPunchSide = -1; e.rhPunch = -k * .8; e.rhCrouch = .25 * k;
      if (r.mt <= 0) { d.n = 0; d.t = 0; toPhase(r, "active", F.punches * F.every + .05); } return; }
    if (r.phase === "active") { d.t -= dt; e.rhPunch = ease(e.rhPunch, 1, dt * 18);
      if (d.n < F.punches && d.t <= 0) { d.t = F.every; e.rhPunchSide = d.n % 2 ? 1 : -1; e.rhPunch = -.4; step(e, w, Math.cos(d.a) * F.lunge, Math.sin(d.a) * F.lunge); d.n++;
        if (T.hp > 0 && inSector(T.x, T.y, e.x, e.y, d.a, F.arc / 2, 0, F.reach, PAD)) hurt(e, w, "rhFlurry"); burst(rendhornPools(e), 3, e.x + Math.cos(d.a) * F.reach * .7, e.y + Math.sin(d.a) * F.reach * .7, .6, .25); }
      if (r.mt <= 0) { dropMarks(d); d.t = 0; toPhase(r, "hop", F.hopTime); } return; }
    if (r.phase === "hop") { const v = F.hop / F.hopTime * dt; step(e, w, -Math.cos(d.a) * v, -Math.sin(d.a) * v); e.rhAir = Math.sin(clamp(1 - r.mt / F.hopTime, 0, 1) * Math.PI) * .5; e.rhPunch = ease(e.rhPunch, 0, dt * 8);
      if (r.mt <= 0) { e.rhAir = 0; toPhase(r, "recover", a.recover); } return; }
  },
  rhPounce(e, r, w, T, d, dt) { const P = U.pounce, a = A_("rhPounce"), Fx = rendhornPools(e);
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, P.track)) { aimAt(e, d, T, P.reach); if (d.mk) { d.mk.x = d.cx; d.mk.y = d.cy; } } turnTo(e, d.a, 6, dt); e.rhCrouch = k; e.rhHammer = k * .6; e.rhWings = .5 * k; e.rhWalk = ease(e.rhWalk, 0, dt * 6);
      if (r.mt <= 0) { d.sx = e.x; d.sy = e.y; d.t = 0; d.landed = false; toPhase(r, "active", P.air + .05); } return; }
    if (r.phase === "active") { d.t += dt;
      if (!d.landed) { const k = clamp(d.t / P.air, 0, 1), tx = d.sx + (d.cx - d.sx) * k, ty = d.sy + (d.cy - d.sy) * k; step(e, w, tx - e.x, ty - e.y); e.rhAir = Math.sin(Math.PI * k) * P.height; e.rhCrouch = .1; e.rhWings = 1; e.rhHammer = .6 + .4 * k;
        if (k >= 1) { d.landed = true; e.rhAir = 0; e.rhCrouch = .9; e.rhHammer = 1; dropMarks(d); burst(Fx, 2, e.x, e.y, P.r, .5); w.shake?.(.18, .4);
          if (T.hp > 0 && hyp(T.x - e.x, T.y - e.y) <= P.r + PAD) hurt(e, w, "rhPounce"); } }
      if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
  },
  rhSpiral(e, r, w, T, d, dt) { const S = U.spiral, a = A_("rhSpiral"), Fx = rendhornPools(e);
    if (r.phase === "windup") { const k = wound(r); e.rhCrouch = .35 * k; e.rhPunch = -k * .5; e.rhBlood = k; e.rhWalk = ease(e.rhWalk, 0, dt * 6); if (r.mt <= 0) { d.t = 0; toPhase(r, "active", S.time); } return; }
    if (r.phase === "active") { e.rhYaw = wrap(e.rhYaw + S.spin * dt); e.rhPunch = 1; e.rhBlood = 1; e.rhWings = .4; d.t -= dt; // it whirls (drawn turning through its poses: rendhorn-render.ts)
      while (d.t <= 0) { d.t += S.every; d.a += S.turn; for (let arm = 0; arm < 2; arm++) { const ang = d.a + arm * Math.PI; orb(Fx, e.x + Math.cos(ang) * U.radius, e.y + Math.sin(ang) * U.radius, ang, S.speed); } }
      if (r.mt <= 0) { dropMarks(d); toPhase(r, "recover", a.recover); } return; }
  },
  rhWave(e, r, w, T, d, dt) { const W = U.wave, a = A_("rhWave"), Fx = rendhornPools(e);
    if (r.phase === "windup") { const k = wound(r); e.rhHammer = k * .9; e.rhCrouch = .2 * k; e.rhWalk = ease(e.rhWalk, 0, dt * 6);
      if (r.mt <= 0) { e.rhHammer = 1; e.rhCrouch = .8; const v = Fx.wave; v.on = true; v.x = e.x; v.y = e.y; v.r = U.radius; v.hit = false; burst(Fx, 2, e.x, e.y, 1.6, .45); w.shake?.(.14, .35); toPhase(r, "active", W.time); } return; }
    if (r.phase === "active") { if (r.mt <= 0) { Fx.wave.on = false; dropMarks(d); toPhase(r, "recover", a.recover); } return; }
  },
  rhBarrage(e, r, w, T, d, dt) { const B = U.barrage, a = A_("rhBarrage"), Fx = rendhornPools(e);
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, B.track)) d.a = Math.atan2(T.y - e.y, T.x - e.x); follow(e, d); turnTo(e, d.a, 7, dt); e.rhCrouch = .45 * k; e.rhBlood = k; e.rhWings = .3 * k;
      if (r.mt <= 0) { dropMarks(d); d.moved = 0; d.t = 0; toPhase(r, "active", B.dist / B.speed + .15); } return; }
    if (r.phase === "active") { e.rhCrouch = .35; e.rhBlood = 1; e.rhPunch = 1; e.rhPunchSide = -1; d.t -= dt;
      if (d.t <= 0) { d.t = B.every; for (let side = -1; side <= 1; side += 2) orb(Fx, e.x, e.y, d.a + side * (Math.PI / 2 + .25), B.orbSpeed); }
      if (charge(e, r, w, T, d, dt, "rhBarrage", B.speed, B.dist, B.hit) || r.mt <= 0) { burst(Fx, 1, e.x + Math.cos(d.a), e.y + Math.sin(d.a), 1, .4); toPhase(r, "recover", a.recover); } return; }
  },
  rhCleave(e, r, w, T, d, dt) { const C = U.cleave, a = A_("rhCleave"), Fx = rendhornPools(e);
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, C.track)) d.a = Math.atan2(T.y - e.y, T.x - e.x); follow(e, d); turnTo(e, d.a, 6, dt); e.rhSwing = -k; e.rhCrouch = .3 * k;
      if (r.mt <= 0) { cut(e, r, w, T, d, 1); toPhase(r, "cut", C.sweep); } return; }
    if (r.phase === "cut") { const k = clamp(1 - r.mt / C.sweep, 0, 1), from = d.n === 1 ? -1 : 1; e.rhSwing = from + (-from * 2) * k; e.rhCrouch = .45;
      if (r.mt <= 0) { if (d.n === 1) { d.a = Math.atan2(T.y - e.y, T.x - e.x); d.mk = mark(Fx, "cleave", e.x, e.y, { a: d.a, span: C.arc / 2, r: C.reach, r0: C.inner, warn: C.between }); toPhase(r, "again", C.between); } else toPhase(r, "recover", a.recover); } return; }
    if (r.phase === "again") { const k = clamp(1 - r.mt / C.between, 0, 1); turnTo(e, d.a, 3, dt); follow(e, d); e.rhSwing = 1 + .15 * k; // the second cut's mark leads it by its own `between`
      if (r.mt <= 0) { cut(e, r, w, T, d, 2); toPhase(r, "cut", C.sweep); } return; }
  },
  rhFlight(e, r, w, T, d, dt) { const F = U.flight, a = A_("rhFlight"), Fx = rendhornPools(e);
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, F.track)) d.a = Math.atan2(T.y - e.y, T.x - e.x); follow(e, d); turnTo(e, d.a, 6, dt); e.rhWings = k; e.rhCrouch = .5 * k; e.rhDrag = k; e.rhAir = .2 * k;
      if (r.mt <= 0) { dropMarks(d); d.moved = 0; d.laid = 0; toPhase(r, "active", F.dist / F.speed + .2); } return; }
    if (r.phase === "active") { e.rhWings = 1; e.rhDrag = 1; e.rhCrouch = .2; e.rhAir = ease(e.rhAir, F.rise, dt * 10); const done = charge(e, r, w, T, d, dt, "rhFlight", F.speed, F.dist, F.hit);
      const bx = -Math.sin(d.a) * .45, by = Math.cos(d.a) * .45; // the blade drags beside it, to its right
      while (d.laid * F.every <= d.moved && d.laid < 64) { const back = d.moved - d.laid * F.every; lava(Fx, e.x - Math.cos(d.a) * back + bx, e.y - Math.sin(d.a) * back + by, F.r, F.life, 0); d.laid++; }
      if (done || r.mt <= 0) { burst(Fx, 1, e.x, e.y, 1.2, .4); w.shake?.(.1, .3); toPhase(r, "recover", a.recover); } return; }
    if (r.phase === "recover") { e.rhAir = ease(e.rhAir, 0, dt * 6); e.rhDrag = ease(e.rhDrag, 0, dt * 3); }
  },
  rhOverhead(e, r, w, T, d, dt) { const O = U.overhead, a = A_("rhOverhead"), Fx = rendhornPools(e);
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, O.track)) { d.a = Math.atan2(T.y - e.y, T.x - e.x); d.cx = e.x + Math.cos(d.a) * O.at; d.cy = e.y + Math.sin(d.a) * O.at; if (d.mk) { d.mk.x = d.cx; d.mk.y = d.cy; } if (d.mk2) { d.mk2.x = d.cx; d.mk2.y = d.cy; d.mk2.a = d.a; } }
      turnTo(e, d.a, 6, dt); e.rhRaise = k; e.rhCrouch = .15 * k; e.rhWings = .35 * k;
      if (r.mt <= 0) { if (d.mk) d.mk.on = false; d.mk = null; e.rhRaise = 0; e.rhChop = 1; e.rhSwing = 0; e.rhCrouch = .8; burst(Fx, 2, d.cx, d.cy, O.r, .5); w.shake?.(.22, .45);
        if (T.hp > 0 && hyp(T.x - d.cx, T.y - d.cy) <= O.r + PAD) { d.hit = true; hurt(e, w, "rhOverhead"); }
        d.t = 0; d.n = 0; toPhase(r, "erupt", O.vents * .07 + .1); } return; }
    if (r.phase === "erupt") { d.t += dt; e.rhChop = 1; // the fissure opens out from the blade, vent after vent
      while (d.n < O.vents && d.t >= d.n * .07) { const along = (d.n + 1) / O.vents * O.fissure, x = d.cx + Math.cos(d.a) * along, y = d.cy + Math.sin(d.a) * along; lava(Fx, x, y, O.pool, O.life, 1); burst(Fx, 6, x, y, O.pool * 1.3, .45); d.n++; }
      if (!d.hit && d.n >= O.vents && T.hp > 0 && laneDist(T.x, T.y, d.cx, d.cy, d.a, O.fissure + O.pool) <= O.half + PAD) { d.hit = true; hurt(e, w, "rhOverhead", O.eruptShare); }
      if (r.mt <= 0) { dropMarks(d); toPhase(r, "recover", a.recover); } return; }
  },
  rhRend(e, r, w, T, d, dt) { const R = U.rend, a = A_("rhRend"), Fx = rendhornPools(e), G = Fx.grip, Rt = Fx.rent;
    if (r.phase === "windup") { const k = wound(r); turnTo(e, Math.atan2(T.y - e.y, T.x - e.x), 4, dt); e.rhWalk = ease(e.rhWalk, 0, dt * 6);
      // the cut (the first half): the blade swept across the air before it, the rent opening behind the cut; then its arm thrust into it
      const cutK = clamp(k / .45, 0, 1); e.rhSwing = -1 + 2 * cutK; Rt.on = cutK > .55; Rt.x = e.x + Math.cos(e.rhYaw) * (U.radius + .55); Rt.y = e.y + Math.sin(e.rhYaw) * (U.radius + .55); Rt.a = e.rhYaw; Rt.k = clamp((cutK - .55) / .45, 0, 1);
      e.rhReach = clamp((k - .5) / .4, 0, 1); e.rhPunchSide = -1;
      if (tracking(r, R.track) && T.hp > 0) { d.cx = T.x; d.cy = T.y; if (d.mk) { d.mk.x = d.cx; d.mk.y = d.cy; } } G.x = d.cx; G.y = d.cy; G.k = k; // the rent under her opens as the arm goes in
      if (r.mt <= 0) { dropMarks(d); G.hand = 1; const dist = hyp(T.x - d.cx, T.y - d.cy);
        if (T.hp > 0 && dist <= R.r + PAD && w.spinoHold?.(e, R.hold + .5)) { r.hold.on = true; r.hold.left = R.hold; r.hold.freed = false; e.rhMash = 0; e.rhHolding = true; hurt(e, w, "rhRend", R.clutch, CLUTCH_OPT); w.say?.(U.text.caught); w.shake?.(.1, .3); d.t = 0; d.launched = false; toPhase(r, "hold", R.hold + R.dist / R.speed + 1); }
        else { burst(Fx, 4, d.cx, d.cy, R.r, .35); toPhase(r, "recover", a.recover); } } return; }
    if (r.phase === "hold") { d.t += dt;
      if (r.hold.on) { const n = Math.max(0, Math.floor(Number(e.rhMash) || 0)); e.rhMash = 0; let left = r.hold.left; if (n > 0) left = Math.max(Math.min(left, R.floor), left - n * R.mash); left -= dt; r.hold.left = left;
        const held = !w.held || w.held(e); if (left <= 0 || !held || !(T.hp > 0)) { letGo(e, r, w); r.hold.freed = true; G.hand = 0; if (T.hp > 0) w.say?.(U.text.freed); } }
      if (d.t < R.rip) { e.rhReach = 1; G.hand = r.hold.on ? 1 : ease(G.hand, 0, dt * 8); return; }
      if (!d.mk) { // it rips its arm out of the rent: blood-flame on its fist; the rush marked from it to her, following her until it launches
        Rt.on = false; e.rhReach = 0; e.rhBlood = 1; e.rhPunchSide = -1; e.rhPunch = -1; w.say?.(U.text.rip); burst(Fx, 5, e.x, e.y, 1.1, .4);
        d.a = Math.atan2(T.y - e.y, T.x - e.x); d.mk = mark(Fx, "lane", e.x, e.y, { a: d.a, len: Math.min(R.dist, hyp(T.x - e.x, T.y - e.y) + R.hit), half: R.hit, warn: R.charge }); d.mk2 = mark(Fx, "fist", T.x, T.y, { r: R.boom, warn: R.charge }); }
      if (d.t < R.rip + R.charge) { d.a = Math.atan2(T.y - e.y, T.x - e.x); turnTo(e, d.a, 10, dt); e.rhCrouch = ease(e.rhCrouch, .55, dt * 8); if (d.mk?.on) { d.mk.x = e.x; d.mk.y = e.y; d.mk.a = d.a; d.mk.len = Math.min(R.dist, hyp(T.x - e.x, T.y - e.y) + R.hit); } if (d.mk2?.on) { d.mk2.x = T.x; d.mk2.y = T.y; } return; }
      G.on = !!r.hold.on; d.moved = 0; d.hit = false; d.cx = T.x; d.cy = T.y; dropMarks(d); toPhase(r, "rush", R.dist / R.speed + .1); return; }
    if (r.phase === "rush") { e.rhBlood = 1; e.rhPunch = ease(e.rhPunch, 1, dt * 10); e.rhCrouch = .3; e.rhWings = .5;
      const go = Math.min(R.speed * dt, R.dist - d.moved), x0 = e.x, y0 = e.y; let ok = go > 0; if (ok) { ok = step(e, w, Math.cos(d.a) * go, Math.sin(d.a) * go); d.moved += ok ? Math.max(hyp(e.x - x0, e.y - y0), go * .25) : R.dist; e.rhWalk = 1; e.rhGait = ((Number(e.rhGait) || 0) + go / U.walk.stride) % 4096; }
      const near = T.hp > 0 && hyp(T.x - e.x, T.y - e.y) <= R.hit + U.radius * .5;
      if (near || !ok || d.moved >= R.dist - 1e-6 || r.mt <= 0) { punch(e, r, w, T, d, near); toPhase(r, "recover", a.recover); } return; }
    if (r.phase === "recover") { e.rhBlood = ease(e.rhBlood, 0, dt * 2); G.on = false; Rt.on = false; }
  },
  // Skyfall: the blade raised straight to the sky (chest open, head back, wings half out) while the mark follows her, then holds; as the
  // warning ends the blade is driven into the ground and the bolt lands (the strike, tickPools). Three: as each lands the next is marked on
  // her, the free fist raised through its warning and torn down as it lands. Then the Slam's eruption time, and its recovery.
  rhSkyfall(e, r, w, T, d, dt) { const K_ = ST.skyfall, a = A_("rhSkyfall"), Fx = rendhornPools(e), one = d.n === 1, M = one ? K_.single : K_.triple, reach = one ? K_.reach : K_.triple.reach;
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, M.track) && T.hp > 0) { aimAt(e, d, T, reach); moveStrike(d.sk, d.cx, d.cy); }
      turnTo(e, Math.atan2(T.y - e.y, T.x - e.x), 6, dt); e.rhSky = k; e.rhWings = .5 * k; e.rhCrouch = .1 * k; e.rhWalk = ease(e.rhWalk, 0, dt * 6);
      if (r.mt <= 0) { e.rhSky = 0; e.rhChop = 1; e.rhCrouch = .8; e.rhWings = .5; w.shake?.(.2, .4); d.sk = null;
        if (one) toPhase(r, "erupt", K_.erupt); else { skyNext(e, Fx, T, d); toPhase(r, "calls", (d.n - 1) * K_.triple.every + .1); } } return; }
    if (r.phase === "calls") { const q = d.sk, ev = K_.triple.every; e.rhChop = ease(e.rhChop, .6, dt * 3);
      if (q?.on) { const f = clamp(1 - q.left / (q.total || ev), 0, 1); if (f < M.track && T.hp > 0) { aimAt(e, d, T, reach); moveStrike(q, d.cx, d.cy); }
        turnTo(e, Math.atan2(T.y - e.y, T.x - e.x), 5, dt); e.rhPunchSide = -1; e.rhCall = f < .85 ? f / .85 : Math.max(0, 1 - (f - .85) / .15); } // the fist raised, then torn down as it lands
      else if (d.laid < d.n) { e.rhCall = 0; e.rhCrouch = .6; w.shake?.(.12, .3); skyNext(e, Fx, T, d); }
      else { e.rhCall = 0; e.rhCrouch = .6; w.shake?.(.12, .3); d.sk = null; toPhase(r, "erupt", K_.erupt); }
      if (r.phase === "calls" && r.mt <= 0) { d.sk = null; toPhase(r, "erupt", K_.erupt); } return; }
    if (r.phase === "erupt") { e.rhChop = ease(e.rhChop, 1, dt * 6); e.rhCrouch = ease(e.rhCrouch, .4, dt * 4); if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
  },
  // Storm Slash: the Great Cleave's first cut, unchanged; as its sweep ends the rows open in a fan toward her (marked now, each for its
  // own lead: the first lands when the second cut would have), and the blade rips upward to point down the fan; then the Cleave's
  // recovery, when the second cut's sweep would have ended.
  rhStormSlash(e, r, w, T, d, dt) { const C = U.cleave, S = ST.slash, a = A_("rhStormSlash"), Fx = rendhornPools(e);
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, C.track)) d.a = Math.atan2(T.y - e.y, T.x - e.x); follow(e, d); turnTo(e, d.a, 6, dt); e.rhSwing = -k; e.rhCrouch = .3 * k;
      if (r.mt <= 0) { cut(e, r, w, T, d, 1, "rhStormSlash"); toPhase(r, "cut", C.sweep); } return; }
    if (r.phase === "cut") { const k = clamp(1 - r.mt / C.sweep, 0, 1); e.rhSwing = -1 + 2 * k; e.rhCrouch = .45;
      if (r.mt <= 0) { d.a = Math.atan2(T.y - e.y, T.x - e.x); const g = group(Fx), seed = r.seq * 31;
        for (let k2 = 0; k2 < S.rows.length; k2++) { const n = S.bolts[k2], step_ = S.angle[k2] * Math.PI / 180, dist = S.rows[k2];
          for (let j = 0; j < n; j++) { const ang = d.a + (j - (n - 1) / 2) * step_; strike(Fx, "bolt", e.x + Math.cos(ang) * dist, e.y + Math.sin(ang) * dist, { r: S.r, lead: C.between + k2 * S.rowEvery, id: "rhStormSlash", share: S.share, once: true, g, light: j === (n >> 1), n: (seed + k2 * 11 + j * 5) % 997 }); } }
        toPhase(r, "rip", C.between + C.sweep); } return; }
    if (r.phase === "rip") { const el = C.between + C.sweep - r.mt; turnTo(e, d.a, 4, dt); e.rhRip = clamp(el / C.between, 0, 1); e.rhSwing = ease(e.rhSwing, 1 - e.rhRip, dt * 8); e.rhCrouch = ease(e.rhCrouch, .2, dt * 4);
      if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
    if (r.phase === "recover") e.rhRip = ease(e.rhRip, 0, dt * 3);
  },
  // Black Rain: it lifts on its wings, the blade to the sky, body arched, and hangs `active` s (a pulse through its spine as each volley
  // lands), then comes down heavily through its recovery. The volleys are the pools' (rainTick): the last two fall as it moves on.
  rhBlackRain(e, r, w, T, d, dt) { const S = ST.rain, a = A_("rhBlackRain");
    if (r.phase === "windup") { const k = wound(r); turnTo(e, Math.atan2(T.y - e.y, T.x - e.x), 4, dt); e.rhWings = k; e.rhAir = S.rise * k * k; e.rhSky = k; e.rhArch = k; e.rhCrouch = .2 * (1 - k); e.rhWalk = ease(e.rhWalk, 0, dt * 6);
      if (r.mt <= 0) toPhase(r, "active", S.active); return; }
    if (r.phase === "active") { const el = S.active - r.mt, ph = (el % S.every) / S.every; turnTo(e, Math.atan2(T.y - e.y, T.x - e.x), 3, dt);
      e.rhWings = 1; e.rhAir = ease(e.rhAir, S.rise, dt * 8); e.rhSky = 1; e.rhArch = 1; e.rhPulse = Math.max(0, 1 - ph * 4);
      if (r.mt <= 0) toPhase(r, "recover", a.recover); return; }
    if (r.phase === "recover") { e.rhAir = ease(e.rhAir, 0, dt * 14); e.rhSky = ease(e.rhSky, 0, dt * 6); e.rhArch = ease(e.rhArch, 0, dt * 8); e.rhPulse = ease(e.rhPulse, 0, dt * 8); e.rhWings = ease(e.rhWings, .3, dt * 5);
      if (!d.landed && e.rhAir < .08) { d.landed = true; e.rhAir = 0; e.rhCrouch = .9; burst(rendhornPools(e), 2, e.x, e.y, 1.2, .4); w.shake?.(.14, .35); } else if (d.landed) e.rhCrouch = ease(e.rhCrouch, 0, dt * 3); }
  },
  // dormant (rendhorn.ts REND_TEMPERED_MOVES): the Red Bolt: its fist to the sky; the circle under her follows her, then holds; the bolt falls as the wind-up ends.
  rhBolt(e, r, w, T, d, dt) { const B_ = E_.bolt, a = A_("rhBolt"), Fx = rendhornPools(e);
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, B_.track) && T.hp > 0 && d.mk) { d.mk.x = T.x; d.mk.y = T.y; } turnTo(e, Math.atan2(T.y - e.y, T.x - e.x), 6, dt); e.rhCall = k; e.rhPunchSide = -1; e.rhCrouch = .15 * k; e.rhWalk = ease(e.rhWalk, 0, dt * 6);
      if (r.mt <= 0) { const x = d.mk ? d.mk.x : T.x, y = d.mk ? d.mk.y : T.y; dropMarks(d); bolt(Fx, x, y, r.seq * 31 % 997); w.shake?.(.1, .25); if (T.hp > 0 && hyp(T.x - x, T.y - y) <= B_.r + PAD) zap(e, w, "rhBolt"); e.rhCall = 1; toPhase(r, "recover", a.recover); } return; }
  },
  // The Bolt Volley: the circle on her and the ring round her follow her together, then hold; all fall at once; one blow at most.
  rhVolley(e, r, w, T, d, dt) { const V_ = E_.volley, a = A_("rhVolley"), Fx = rendhornPools(e);
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, V_.track) && T.hp > 0) for (const q of Fx.marks) if (q.on && q.kind === "volley") { q.x = T.x + (q.n > 0 ? VOL_OFF[(q.n - 1) * 2] : 0); q.y = T.y + (q.n > 0 ? VOL_OFF[(q.n - 1) * 2 + 1] : 0); }
      turnTo(e, Math.atan2(T.y - e.y, T.x - e.x), 6, dt); e.rhCall = k; e.rhPunchSide = -1; e.rhCrouch = .2 * k; e.rhWings = .4 * k; e.rhWalk = ease(e.rhWalk, 0, dt * 6);
      if (r.mt <= 0) { let hit = false; for (const q of Fx.marks) { if (!q.on || q.kind !== "volley") continue; bolt(Fx, q.x, q.y, (r.seq * 31 + q.n * 7) % 997); if (!hit && T.hp > 0 && hyp(T.x - q.x, T.y - q.y) <= V_.r + PAD) hit = true; q.on = false; }
        d.mk = null; if (hit) zap(e, w, "rhVolley"); w.shake?.(.14, .3); e.rhCall = 1; toPhase(r, "recover", a.recover); } return; }
  },
  // The Red Storm: called over the marked ground; then bolt after bolt, each marked `lead` before it falls (tickPools lands them).
  rhStorm(e, r, w, T, d, dt) { const S = E_.storm, a = A_("rhStorm"), Fx = rendhornPools(e);
    if (r.phase === "windup") { const k = wound(r); turnTo(e, Math.atan2(T.y - e.y, T.x - e.x), 4, dt); e.rhCall = k; e.rhPunchSide = -1; e.rhWings = .8 * k; e.rhCrouch = .1 * k; e.rhWalk = ease(e.rhWalk, 0, dt * 6);
      if (r.mt <= 0) { d.n = 0; d.t = 0; toPhase(r, "active", (S.bolts - 1) * S.every + S.lead + .05); } return; }
    if (r.phase === "active") { d.t += dt; e.rhCall = 1; e.rhWings = ease(e.rhWings, .9, dt * 4);
      while (d.n < S.bolts && d.t >= d.n * S.every) { let x, y; const i = d.n;
        if (i % S.aim === 0 && T.hp > 0) { x = T.x; y = T.y; } else { const ang = frac(`${e.id}:rh:storm:${r.seq}:${i}:a`) * TAU, rad = Math.sqrt(frac(`${e.id}:rh:storm:${r.seq}:${i}:r`)) * S.area; x = d.cx + Math.cos(ang) * rad; y = d.cy + Math.sin(ang) * rad; }
        const dx = x - d.cx, dy = y - d.cy, m = hyp(dx, dy); if (m > S.area) { x = d.cx + dx / m * S.area; y = d.cy + dy / m * S.area; } // within the storm's ground
        strike(Fx, "sbolt", x, y, { r: S.r, lead: S.lead, id: "rhStorm", share: 1, light: i % 2 === 0, n: (r.seq * 31 + i * 13) % 997 }); d.n++; }
      if (r.mt <= 0) { dropMarks(d); toPhase(r, "recover", a.recover); } return; }
  },
  // The Thunder Cleave: the cut over its marked arc (the Great Cleave's), then each band of bolts beyond it, `between` apart, as marked.
  rhThunder(e, r, w, T, d, dt) { const H = E_.thunder, a = A_("rhThunder"), Fx = rendhornPools(e);
    if (r.phase === "windup") { const k = wound(r); if (tracking(r, H.track)) { d.a = Math.atan2(T.y - e.y, T.x - e.x); for (const q of Fx.marks) if (q.on && (q.kind === "tcut" || q.kind === "twave")) { q.x = e.x; q.y = e.y; q.a = d.a; } }
      turnTo(e, d.a, 6, dt); e.rhSwing = -k; e.rhCharge = k; e.rhCrouch = .3 * k;
      if (r.mt <= 0) { dropMarks(d); if (T.hp > 0 && inSector(T.x, T.y, e.x, e.y, d.a, H.arc / 2, H.inner, H.reach, PAD)) hurt(e, w, "rhThunder"); burst(Fx, 3, e.x + Math.cos(d.a) * H.reach * .75, e.y + Math.sin(d.a) * H.reach * .75, 1.1, .3); w.shake?.(.1, .25);
        e.rhSwing = 1; d.x = e.x; d.y = e.y; d.n = 0; d.t = 0; toPhase(r, "waves", H.waves * H.between + .05); } return; }
    if (r.phase === "waves") { d.t += dt; e.rhCharge = 1; e.rhSwing = ease(e.rhSwing, .8, dt * 4);
      while (d.n < H.waves && d.t >= (d.n + 1) * H.between) { const k = d.n, W = thunderWave(k), mid = (W.r0 + W.r) / 2, nb = H.bolts + k;
        for (const q of Fx.marks) if (q.on && q.kind === "twave" && q.n === k) q.on = false;
        for (let j = 0; j < nb; j++) { const ang = d.a + (nb > 1 ? (j / (nb - 1) - .5) * 2 * W.span * .85 : 0); bolt(Fx, d.x + Math.cos(ang) * mid, d.y + Math.sin(ang) * mid, (r.seq * 31 + k * 11 + j * 5) % 997, 1); }
        if (T.hp > 0 && inSector(T.x, T.y, d.x, d.y, d.a, W.span, W.r0, W.r, PAD)) hurt(e, w, "rhThunder", H.waveShare); w.shake?.(.08, .2); d.n++; }
      if (r.mt <= 0) { e.rhCharge = 0; toPhase(r, "recover", a.recover); } return; }
  },
};
// A sword cut (the first, forehand, or the second, back): the arc it was marked over (`id`: the Great Cleave's, or Storm Slash's first).
function cut(e, r, w, T, d, n, id = "rhCleave") { const C = U.cleave, Fx = rendhornPools(e); d.n = n; dropMarks(d);
  if (T.hp > 0 && inSector(T.x, T.y, e.x, e.y, d.a, C.arc / 2, C.inner, C.reach, PAD)) hurt(e, w, id);
  burst(Fx, 3, e.x + Math.cos(d.a) * C.reach * .75, e.y + Math.sin(d.a) * C.reach * .75, 1.1, .3); w.shake?.(.08, .2); }
// Skyfall's next bolt (of three): marked on her now (at most the triple's reach from him), landing `every` s later.
function skyNext(e, Fx, T, d) { const M = ST.skyfall.triple; aimAt(e, d, T, M.reach); d.sk = strike(Fx, "bolt", d.cx, d.cy, { r: M.r, lead: M.every, id: "rhSkyfall", share: M.share, light: true, n: (d.laid * 131 + Math.round(e.x * 7)) % 997 }); d.laid++; }
// The Rend's punch: held, she takes it (it pierces: she cannot dodge); freed, a dodge slips it. The blast round the fist catches a near miss.
function punch(e, r, w, T, d, near) { const R = U.rend, Fx = rendhornPools(e), fx = e.x + Math.cos(d.a) * U.radius, fy = e.y + Math.sin(d.a) * U.radius;
  const held = r.hold.on; let landed = false;
  if (near && T.hp > 0) landed = hurt(e, w, "rhRend", R.punch, held ? PUNCH_HELD : PUNCH_FREE);
  letGo(e, r, w); e.rhPunch = 1;
  if (!landed && T.hp > 0 && hyp(T.x - fx, T.y - fy) <= R.boom + PAD) hurt(e, w, "rhRend", R.boomShare, PUNCH_FREE);
  if (landed) w.throwPlayer?.(e, { x: Math.cos(d.a), y: Math.sin(d.a) }, R.knock);
  burst(Fx, 7, fx, fy, R.boom, .6); w.shake?.(.26, .5); d.landed = landed; Fx.grip.on = false; return landed;
}

// ---------------------------------------------------------------- the pools each frame
// Tells age; lava burns one who stands in it (one burn every `burnTick` s, whichever patch); orbs fly and strike; the wave runs out and
// strikes its edge; the rents open and close; bursts fade. The owner's damage (its moves' shares) throughout.
function tickPools(e, Fx, w, p, dt) {
  const alive = !e.dead && p?.hp > 0;
  tickTells(Fx.marks, "rendhorn", dt);
  for (const q of Fx.bursts) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  Fx.burnWait = Math.max(0, (Number(Fx.burnWait) || 0) - dt); let burnBy = null;
  for (const q of Fx.lava) { if (!q.on) continue; q.t += dt; if (q.t >= q.life) { q.on = false; continue; } if (!burnBy && alive && hyp(p.x - q.x, p.y - q.y) <= q.r) burnBy = q; }
  if (burnBy && Fx.burnWait <= 0) { const flight = burnBy.kind === 0; Fx.burnWait = flight ? U.flight.burnTick : U.overhead.burnTick; hurt(e, w, flight ? "rhFlight" : "rhOverhead", flight ? U.flight.burnShare : U.overhead.burnShare, BURN_OPT); } // jumpable: a jump clears the lava
  const S = U.spiral;
  for (const q of Fx.orbs) { if (!q.on) continue; q.t += dt; if (!alive || q.t > S.life) { q.on = false; continue; } const sp = q.sp * dt; q.x += Math.cos(q.a) * sp; q.y += Math.sin(q.a) * sp;
    if (hyp(p.x - q.x, p.y - q.y) <= S.r) { q.on = false; burst(Fx, 4, q.x, q.y, .5, .25); hurt(e, w, "rhSpiral"); } }
  const W = U.wave, v = Fx.wave;
  if (v.on) { v.r = Math.min(W.r, v.r + (W.r - U.radius) / W.time * dt); if (!v.hit && alive && Math.abs(hyp(p.x - v.x, p.y - v.y) - v.r) <= W.band) { v.hit = true; hurt(e, w, "rhWave", 1, WAVE_OPT); } if (v.r >= W.r) v.on = false; }
  if (!Fx.rent.on) Fx.rent.k = 0;
  // the storm form's lightning: the rain's next volleys are marked; each strike lands as its mark runs out, within r + PAD (a group's
  // `once` hits once at most; its first hit at `share`, later ones at `after`); every drawn bolt ages into its scorch and goes
  if (!e.dead) rainTick(e, Fx, p, dt);
  for (const G of Fx.groups) { if (!G.on) continue; G.t += dt; if (G.t > BEAST_TELL_LIFE) G.on = false; }
  for (const q of Fx.strikes) { if (!q.on) continue; q.left -= dt; q.t += dt; if (q.left > 0) continue;
    q.on = false; if (q.mk) q.mk.on = false; q.mk = null; if (e.dead) continue; bolt(Fx, q.x, q.y, q.n, 0, q.light);
    if (alive && hyp(p.x - q.x, p.y - q.y) <= q.r + PAD) { const G = groupOf(Fx, q.g); if (G && q.once && G.hits > 0) continue; if (zap(e, w, q.id, G && G.hits > 0 ? q.after : q.share) && G) G.hits++; } }
  for (const q of Fx.bolts) { if (!q.on) continue; q.t += dt; if (q.t >= q.life) q.on = false; }
}
// Its body as the art reads it: is it in the middle of a move, and which.
export const rendhornBusy = (e) => !!e && isRendhorn(e) && !!e.rhRun?.move;
