// The lemurs' runtime (Tim, 2026-12-16; their data: lemurs.ts). Each lemur's frame (pools, limbs in the air, borrowed limbs' clocks,
// its pace), its brain between moves (the troupe's mood, play, berry and water runs, climbing to her on a great tree or a skyway, the
// hang-out, hiding in a tree and dropping), the troupe board (temper, interest, limb transfers, the pile-on, at most two winding up),
// and every move's START and RUN (spread into monster-pack.ts).
//
// Bounded for the phone: each lemur's pools are made once (e.lemurFx, LEMUR_CAPS); the troupe board is one small record per troupe
// (non-enumerable: a reload builds it afresh); a perch or shore search runs only when a lemur decides to go there (a radius of a few
// tiles), never every frame. Every choice is hashed from stable ids and counters: no Math.random. No grab anywhere: every blow is
// marked first and dodgeable. A reload resumes no move: limbs go home, a climb ends where it started, berries and snowballs in the air
// are gone (resetLemurRuntime).
//
// The pose contract the art reads (lemur-rig.ts; never timing): e.lemurPose (a LEM_POSES name or null), e.lemurK (0 .. 1 through it),
// e.lemurHeading { x, y }, e.lemurWalk (tiles moved), e.lemurAir (tiles up / its scale), e.lemurArms / e.lemurLegs (0, 2 or 4),
// e.lemurLent { to, part }, e.lemurBorrowed { from, part, caught, left, look }, e.lemurLimbFly (its own limbs in the air: { on, part,
// kind, fx, fy, tx, ty, t, total, arc, to }), e.lemurAmmo ("", "fruit", "water") and e.lemurAmmoN, e.lemurState, e.lemurClimb, e.lemurFx.
import { hashSeed } from "./random.ts";
import { BEAST_TELL_KINDS, ensureTells, layTell, tickTells, clearTells, beastWindup } from "./beast-tells.ts";
import { LEMUR, LEMUR_ATTACKS, LEMUR_POWER, LEMUR_KIND, isLemur } from "./lemurs.ts";
import { calmedFoe } from "./ankylo-calm.ts";
import { unharmablePerson } from "./townsfolk.ts";

const TAU = Math.PI * 2, DEG = Math.PI / 180;
const hyp = (x, y) => Math.sqrt(x * x + y * y);
let K = null; // monster-pack.ts hands over its helpers (bodyRadius, damageOf, toPhase, endAttack, beginAttack, rayLength)
export function installLemurKit(kit) { K = kit; }
const A_ = (id) => LEMUR_ATTACKS[id];
const frac = (key) => (hashSeed(key) % 10000) / 10000;
const span = (key, [lo, hi]) => lo + (hi - lo) * frac(key);
const toPhase = (s, phase, t) => { if (K) K.toPhase(s, phase, t); else { s.phase = phase; s.t = t; } };
export const lemurDmg = (e, id, share = 1) => Math.max(1, Math.ceil((K ? K.damageOf(e, id) : (Number(e.damage) || 1) * (A_(id)?.damage ?? 1)) * share));
const hurt = (e, w, n, id, opts = null) => !!w.hurt(e, n, opts ? { ...opts, source: id } : { source: id });
const ray = (w, from, dir, max) => K?.rayLength ? K.rayLength(w, from, dir, max) : max;
function segDist(px, py, ax, ay, bx, by) { const vx = bx - ax, vy = by - ay, l = vx * vx + vy * vy || 1, t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / l)); return hyp(px - (ax + vx * t), py - (ay + vy * t)); }
function inArc(e, px, py, ax, ay, radius, arcDeg) { const dx = px - e.x, dy = py - e.y, d = hyp(dx, dy); if (d > radius) return false; if (d < .3) return true; return (dx * ax + dy * ay) / d >= Math.cos(arcDeg / 2 * DEG); }
const open = (w, x, y) => !w.open || w.open(x, y);
function stepTo(e, w, tx, ty, pace) { const dx = tx - e.x, dy = ty - e.y, m = hyp(dx, dy); if (m < 1e-6) return true; const st = Math.min(m, pace * w.dt), moved = w.move(e, dx / m * st, dy / m * st); if (!moved) w.detour?.(e, pace * w.dt); lemurFace(e, dx, dy); return moved; }
// Its limbs' pace (LEMUR.limbs): four legs bound, none flop, no arms hop. Applied to its steps, never written into its speedMultiplier (a
// slow on it, a glyph's or an Echo's, keeps working).
export const limbPace = (e) => { const L = LEMUR.limbs; return e?.lemurLegs === 4 ? L.speed : e?.lemurLegs === 0 ? L.short : e?.lemurArms === 0 ? L.hopOnly : 1; };
const paceOf = (e) => .82 * 1.25 * (Number(e.speedMultiplier) || 1) * limbPace(e); // (the pack brain's own pace: .82 × the skitter's 1.25 × its multiplier)

// ---------------------------------------------------------------- heading
export function lemurHeading(e) { const h = e.lemurHeading; if (!h || !Number.isFinite(h.x) || !Number.isFinite(h.y) || !(h.x || h.y)) e.lemurHeading = { x: e.facingX < 0 ? -1 : 1, y: 0 }; return e.lemurHeading; }
export function lemurFace(e, x, y) { const m = hyp(x, y); if (!(m > 1e-9)) return; const h = lemurHeading(e); h.x = x / m; h.y = y / m; if (Math.abs(h.x) > .05) e.facingX = h.x >= 0 ? 1 : -1; }
function turnTo(e, x, y, dt) { const h = lemurHeading(e), cur = Math.atan2(h.y, h.x), want = Math.atan2(y - e.y, x - e.x); let d = ((want - cur) % TAU + TAU * 1.5) % TAU - Math.PI; d = Math.max(-LEMUR.turn * dt, Math.min(LEMUR.turn * dt, d)); lemurFace(e, Math.cos(cur + d), Math.sin(cur + d)); }
function pose(e, name, k = 0) { e.lemurPose = name; e.lemurK = Math.max(0, Math.min(1, k)); }
// A timed presentation pose (catch, attach, a toss back, a pick, a gulp, play): held `t` s, e.lemurK running 0 → 1 over it.
function timedPose(e, name, t) { e.lemurPose = name; e.lemurK = 0; e.lemurPoseT = t; e.lemurPoseTotal = t; }

// ---------------------------------------------------------------- the pools (one allocation, on first sight)
export const LEMUR_CAPS = Object.freeze({ shots: 6, lobs: 2, marks: 5, puffs: 8, pieces: 7, spear: 1, tells: BEAST_TELL_KINDS.lemur.cap /* its warnings (beast-tells.ts) */ });
export const LEMUR_FX_VERSION = 3; // 2: the Puppet Burst's pieces; 3: its tail as a spear
function poolOf(n, make) { const a = new Array(n); for (let i = 0; i < n; i++) a[i] = make(); return a; }
const freshShot = () => ({ on: false, kind: "", x: 0, y: 0, vx: 0, vy: 0, r: 0, life: 0, total: 0, dmg: 0, src: "", seed: 0 });
const freshLob = () => ({ on: false, x0: 0, y0: 0, x1: 0, y1: 0, t: 0, flight: 0, arc: 0, r: 0, dmg: 0 });
const freshMark = () => ({ on: false, kind: "", x: 0, y: 0, x2: 0, y2: 0, ax: 1, ay: 0, len: 0, w: 0, r: 0, arc: 0, t: 0, total: 0 });
const freshPuff = () => ({ on: false, kind: "", x: 0, y: 0, r: 0, t: 0, total: 0, ax: 0, ay: 0 });
// A Puppet Burst piece (index: 0 head, 1 torso, 2 / 3 left / right arm, 4 / 5 left / right leg, 6 tail): its displacement from its rest
// place in world tiles (dx, dy, z) and in the lemur's own frame over its scale (lf, lr, lu: the rig reads these), its stage and clock.
export const PIECES = Object.freeze(["head", "torso", "armL", "armR", "legL", "legR", "tail"]);
const freshPiece = () => ({ on: false, stage: "", t: 0, ax: 1, ay: 0, dist: 0, dx: 0, dy: 0, z: 0, lf: 0, lr: 0, lu: 0, spin: 0, s0: 0, hitOut: false, hitBack: false, dmg: 0 });
// Its own tail as a spear (one a lemur, LEMUR.tail): held ("hold": at `x, y, z` along `ax, ay, az`), in flight ("fly": from x0, y0 out
// `len` tiles), stuck where it stopped ("stick"), flying home ("back": from sx, sy), or bouncing home harmless ("hop"); `thrower` the
// lemur that threw it (its owner, or a volley's thrower), `dmg` and `back` its blows, `volley` thrown in a Tail Volley.
const freshSpear = () => ({ on: false, stage: "", t: 0, total: 0, x: 0, y: 0, z: 0, ax: 1, ay: 0, az: 0, x0: 0, y0: 0, len: 0, sx: 0, sy: 0, px: 0, py: 0, hit: false, dmg: 0, back: 0, volley: false, thrower: null, spin: 0 });
const freshBall = () => ({ on: false, rolling: false, x: 0, y: 0, ax: 1, ay: 0, r: 0, speed: 0, run: 0, len: 0, dmg: 0, hit: false, spin: 0 });
export function lemurPools(e) {
  if (e.lemurFx && e.lemurFx.v === LEMUR_FX_VERSION && Array.isArray(e.lemurFx.shots)) { ensureTells(e.lemurFx, "lemur", "tells"); return e.lemurFx; } // a saved effects record from before its tells: the pool is made (empty)
  const C = LEMUR_CAPS;
  e.lemurFx = { v: LEMUR_FX_VERSION, clock: 0, lx: Number(e.x) || 0, ly: Number(e.y) || 0, moving: 0, shots: poolOf(C.shots, freshShot), lobs: poolOf(C.lobs, freshLob), marks: poolOf(C.marks, freshMark), puffs: poolOf(C.puffs, freshPuff), ball: freshBall(), spray: { on: false, ax: 1, ay: 0, t: 0, total: 0 }, pieces: poolOf(C.pieces, freshPiece), spear: freshSpear(), burstHit: 0, tells: ensureTells({ tells: null }, "lemur", "tells") };
  return e.lemurFx;
}
const take = (list) => { for (let i = 0; i < list.length; i++) if (!list[i].on) return list[i]; return null; };
export function lemurLive(e, kind, sub = null) { const L = e?.lemurFx?.[kind]; if (!Array.isArray(L)) return 0; let n = 0; for (const q of L) if (q.on && (!sub || q.kind === sub)) n++; return n; }
export function lemurPuff(e, kind, x, y, r, total = .4, ax = 0, ay = 0) { const q = take(lemurPools(e).puffs); if (!q) return; q.on = true; q.kind = kind; q.x = x; q.y = y; q.r = r; q.t = 0; q.total = total; q.ax = ax; q.ay = ay; }
// Its marks that are no warning (a toss's dotted arc, a reform's ring: e.lemurFx.marks) and its warnings, beast tells (beast-tells.ts:
// BEAST_TELL_KINDS.lemur; e.lemurFx.tells), each the shape its blow strikes; both go when a move moves on (clearMarks).
function mark(e, kind, o) { const q = take(lemurPools(e).marks); if (!q) return null; Object.assign(q, freshMark(), { on: true, kind }, o); return q; }
const tell = (e, kind, x, y, o) => layTell(lemurPools(e).tells, "lemur", kind, x, y, o);
// A lane from (x, y) along (ax, ay): `len` long, `half` either side (the capsule its shot, limb or ball sweeps).
const laneTell = (e, kind, x, y, ax, ay, len, half, warn) => tell(e, kind, x, y, { a: Math.atan2(ay, ax), len, half, warn });
// A fan along (ax, ay): `deg` degrees wide, `len` long.
const fanTell = (e, kind, x, y, ax, ay, len, deg, warn) => tell(e, kind, x, y, { a: Math.atan2(ay, ax), span: deg * Math.PI / 360, r: len, warn });
function clearMarks(e) { const F = e.lemurFx; if (F) { for (const q of F.marks) q.on = false; clearTells(F.tells); } }
const POOL_KEYS = Object.freeze(["shots", "lobs", "marks", "puffs", "pieces"]);
export function clearLemurPools(e) { const F = e.lemurFx; if (!F) return; for (const k of POOL_KEYS) for (const q of F[k] || []) q.on = false; clearTells(F.tells); F.ball.on = false; F.spray.on = false; }
// Every piece home at once (a reload, a move broken off, its death): it is whole again where it stood.
// A blow of hers landed on it while it reforms (lemur-hooks.ts lemurLandHit): a scatter of fur where it comes together, and a daze
// once it is whole (LEMUR.burst.stagger). True when it was reforming.
export function lemurReformHit(e) { if (!e?.lemurApart) return false; e.lemurReformHit = true; lemurPuff(e, "poof", e.x, e.y, .55, .4); lemurPuff(e, "pop", e.x, e.y, .4, .3); return true; }
// Its tail home and on (a reload, its death, a volley broken off with it never thrown).
export function snapTail(e) { const q = e?.lemurFx?.spear; if (q) { q.on = false; q.stage = ""; q.thrower = null; } if (e) e.lemurTailOff = false; }
export function snapPieces(e) { const P = e?.lemurFx?.pieces; if (P) for (const q of P) { q.on = false; q.dx = q.dy = q.z = q.lf = q.lr = q.lu = q.spin = q.s0 = 0; } if (e) { e.lemurApart = false; e.lemurReformHit = false; if (e.lemurState !== "perch") e.untargetable = false; } }

// ---------------------------------------------------------------- the pose contract's rest; a reload; a move broken off
export const lemurPoseDefaults = () => ({ lemurPose: null, lemurK: 0, lemurWalk: 0, lemurAir: 0, lemurArms: 2, lemurLegs: 2, lemurLent: null, lemurBorrowed: null, lemurLimbFly: null, lemurAmmo: "", lemurAmmoN: 0, lemurClimb: null, lemurUp: false, lemurCatch: 0, lemurPoseT: 0, lemurPoseTotal: 0, lemurApart: false });
// A reload: no move resumes; every borrowed limb is home; a climb ends at its foot (a lemur reloaded up a tree stays up); nothing thrown
// is in the air; a lemur in its hiding tree stays hidden.
export function resetLemurRuntime(e) {
  const perch = e.lemurState === "perch", up = !!e.lemurUp && !e.lemurClimb, c = e.lemurClimb;
  if (c && Number.isFinite(c.fx) && Number.isFinite(c.fy) && c.kind === "up") { e.x = c.fx; e.y = c.fy; }
  if (c && Number.isFinite(c.tx) && Number.isFinite(c.ty) && c.kind !== "up") { e.x = c.tx; e.y = c.ty; }
  Object.assign(e, lemurPoseDefaults(), { lemurWalk: Number(e.lemurWalk) || 0, lemurUp: up || (!!c && c.kind !== "down"), lemurState: perch ? "perch" : "" });
  delete e.lemurFlyLocal; delete e.lemurGoal; delete e.lemurClimbGoal; delete e.lemurPlay; delete e.lemurNextRun; delete e.lemurBrawlAt;
  clearLemurPools(e); snapPieces(e); snapTail(e); e.lemurThrown = false; if (e.lemurFx) { e.lemurFx.lx = Number(e.x) || 0; e.lemurFx.ly = Number(e.y) || 0; }
  e.untargetable = false; e.hidden = perch; if (perch) e.untargetable = true; return e;
}
export function lemurEndAttack(e, s) { if (e.lemurApart) snapPieces(e); if (e.lemurFx?.spear?.on && e.lemurFx.spear.stage === "hold" && e.lemurFx.spear.thrower === e.id) snapTail(e); /* a throw broken off: its tail back on */ e.lemurReformHit = false; e.lemurAir = 0; if (s) s.windupTotal = 0; clearMarks(e); if (e.lemurPoseT <= 0) { e.lemurPose = null; e.lemurK = 0; } if (e.lemurState !== "perch") { e.untargetable = false; e.hidden = false; } const b = boardOf(e); if (b && b.toss && b.toss.donor === e.id && !(e.lemurLimbFly?.on)) b.toss = null; }

// ---------------------------------------------------------------- the troupe board (runtime only, shared by one troupe's members)
const BOARD = Symbol("lemurTroupe");
export function boardOf(e) { return e?.[BOARD] || null; }
function attach(e, b) { if (e[BOARD] !== b) Object.defineProperty(e, BOARD, { value: b, writable: true, configurable: true, enumerable: false }); }
function createBoard(id, solo) {
  const temper = solo ? "rowdy" : rollMood(`${id}:mood:0`); // the first encounter's mood (a reload rolls it again, the same)
  return { id, solo, at: -1, scanAt: -1e9, clock: 0, members: [], alive: 0, temper, encounters: 0, whim: "", flipTo: null, flipAt: 0, moodLeft: 0, fleeAfter: false, fleeFrom: { x: 0, y: 0 }, brawlId: null, brawls: 0, engaged: false, provoked: false, friendly: false, wary: false, mood: "idle", fightLeft: 0, playLeft: 0, bouts: 0,
    lastHurt: -1e9, burstAt: LEMUR.burst.first, volleyAt: LEMUR.tailVolley.first, volley: null, bossId: null, bossMood: "", bossMeets: 0, bossScanAt: -1e9, bossDealt: 0, volleys: 0, volleyIds: [], cascade: null, cascadeIds: [], cascadeAt: [], cascades: 0, nextToss: LEMUR.transfer.first, toss: null, tosses: 0, pileAt: 0, pileWant: 0, pileSpot: { x: 0, y: 0 }, ready: [], near: [], boulderAt: 0, prankAt: 0, pranks: 0, prankId: null, perchOn: false, ascent: 0, peace: false, windups: 0, runners: 0, said: "" };
}
// The board for `e` (made on the first member seen; the others join it on the scan), refreshed once a frame by whichever member runs first.
export function troupeFrame(e, w) {
  let b = boardOf(e);
  if (!b) { const id = e.lemurTroupe || null; if (id) for (const q of w.enemies || []) { const o = q !== e && q.lemurTroupe === id ? boardOf(q) : null; if (o) { b = o; break; } } b ||= createBoard(id || e.id, !id); attach(e, b); }
  const now = Number(w.now) || 0; if (b.at === now) return b;
  const dt = b.at < 0 ? 0 : Math.max(0, Math.min(.1, (now - b.at) / 1000)); b.at = now; b.clock += dt;
  if (b.clock - b.scanAt >= LEMUR.troupe.scan || !b.members.length) scan(b, w, e);
  else for (let i = b.members.length - 1; i >= 0; i--) if (b.members[i].dead) b.members.splice(i, 1);
  b.alive = b.members.length;
  let wind = 0, run = 0; for (const m of b.members) { const s = m.pack; if (s?.attack && s.phase === "windup" && !A_(s.attack)?.scheduled) wind++; if (m.lemurState === "forage" || m.lemurState === "drink") run++; } b.windups = wind; b.runners = run;
  bossWatch(b, w); mood(b, w, dt); perchWatch(b, w); planToss(b, w); planPile(b, w); planBurst(b, w); planVolley(b, w);
  return b;
}
function scan(b, w, e) {
  b.scanAt = b.clock; b.members.length = 0;
  if (b.solo) { if (!e.dead) b.members.push(e); return; }
  for (const q of w.enemies || []) if (isLemur(q) && !q.dead && q.lemurTroupe === b.id) { b.members.push(q); attach(q, b); }
  b.members.sort((a, c) => (a.lemurIndex || 0) - (c.lemurIndex || 0));
}
// The moods (LEMUR.temper): a weighted pick, hashed from `key`, leaving out `a` and `b`.
export const LEMUR_MOODS = Object.freeze(["rowdy", "friendly", "skittish", "brawly", "fickle"]);
export function rollMood(key, a = null, b = null) {
  const W = LEMUR.temper.weights; let tot = 0; for (const k of LEMUR_MOODS) if (k !== a && k !== b) tot += W[k];
  let h = hashSeed(key) % Math.max(1, tot); for (const k of LEMUR_MOODS) { if (k === a || k === b) continue; if (h < W[k]) return k; h -= W[k]; } return "rowdy";
}
// The troupe's state (LEMUR.temper, LEMUR.interest): idle (playing at home) → on noticing her, its mood: fight (rowdy), friend
// (friendly), prank then flee (skittish), brawl (brawly); a fickle one flips once mid-way → play (lost interest, or done) → idle (wary).
function mood(b, w, dt) {
  const p = w.player, I = LEMUR.interest, T = LEMUR.temper; let seen = false;
  for (const m of b.members) { if (m.lemurState === "perch") continue; const d = hyp(p.x - m.x, p.y - m.y); if ((d <= (b.wary ? I.rejoin : LEMUR.troupe.sight)) && (!w.los || w.los(m, p))) { seen = true; break; } }
  if (b.mood === "idle" && seen && !b.peace) {
    if (b.provoked || b.solo) enterMood(b, w, "rowdy");
    else if (b.friendly) enterMood(b, w, "friendly");
    else { const n = b.encounters++, whim = n === 0 ? b.temper : rollMood(`${b.id}:mood:${n}`); b.temper = whim;
      if (whim === "fickle") { const one = rollMood(`${b.id}:fickle:${n}:a`, "fickle"), two = rollMood(`${b.id}:fickle:${n}:b`, "fickle", one); b.flipTo = two; b.flipAt = b.clock + span(`${b.id}:flip:${n}`, T.flip); enterMood(b, w, one); }
      else enterMood(b, w, whim); }
    if (!b.said) { b.said = "arrive"; w.say?.(LEMUR.text.arrive); } }
  if (b.flipTo && b.clock >= b.flipAt) { const to = b.flipTo; b.flipTo = null; if (!b.provoked && b.mood !== "idle" && b.mood !== "play") enterMood(b, w, to); }
  if (b.mood === "fight") { b.fightLeft -= dt; if (b.fightLeft <= 0 && b.clock - b.lastHurt >= I.calm && !b.solo) { toPlay(b); w.say?.(LEMUR.text.bored); } }
  else if (b.mood === "prank") { b.fightLeft -= dt; if (b.fightLeft <= 0) { if (b.fleeAfter) { b.fleeAfter = false; b.mood = "flee"; b.moodLeft = span(`${b.id}:away:${b.bouts}`, T.away); b.fleeFrom.x = p.x; b.fleeFrom.y = p.y; } else toPlay(b); } }
  else if (b.mood === "friend" || b.mood === "flee" || b.mood === "harass") { b.moodLeft -= dt; if (b.moodLeft <= 0) toPlay(b); }
  else if (b.mood === "brawl") { b.moodLeft -= dt; const q = foeById(w, b.brawlId), home = homeOf(b); if (b.moodLeft <= 0 || !q || q.dead || !(q.hp > 0) || !home || hyp(q.x - home.x, q.y - home.y) > LEMUR.brawl.range * 1.5) { b.brawlId = null; toPlay(b); } }
  else if (b.mood === "play") { b.playLeft -= dt; if (b.playLeft <= 0) { b.mood = "idle"; b.wary = true; } }
}
// A world beast or a boss near its home (LEMUR.bossMoods): each new one rolls the troupe's answer to it.
export const LEMUR_BOSS_MOODS = Object.freeze(["join", "fight", "flee", "ignore"]);
export function rollBossMood(key) { const W = LEMUR.bossMoods.weights; let tot = 0; for (const k of LEMUR_BOSS_MOODS) tot += W[k]; let h = hashSeed(key) % tot; for (const k of LEMUR_BOSS_MOODS) { if (h < W[k]) return k; h -= W[k]; } return "ignore"; }
export const isBossy = (q) => !!q && !q.dead && q.hp > 0 && !isLemur(q) && !!(q.worldBeast || q.boss || q.questingBeast || q.stalker || q.gatePredator || q.marginWarden);
function bossWatch(b, w) {
  if (b.solo || b.clock - b.bossScanAt < LEMUR.troupe.scan) return; b.bossScanAt = b.clock; const BM = LEMUR.bossMoods, home = homeOf(b); if (!home) return;
  let best = null, bd = BM.range; const cur = b.bossId ? foeById(w, b.bossId) : null;
  if (cur && isBossy(cur) && hyp(cur.x - home.x, cur.y - home.y) <= BM.range * 1.5) best = cur; else for (const q of w.enemies || []) { if (!isBossy(q)) continue; const d = hyp(q.x - home.x, q.y - home.y); if (d <= bd) { bd = d; best = q; } }
  if (!best) { if (b.bossId) { b.bossId = null; const was = b.bossMood; b.bossMood = ""; if (b.mood === "harass") toPlay(b); else if (b.mood === "flee" && was === "flee") b.moodLeft = Math.min(b.moodLeft, span(`${b.id}:bossAway:${b.bossMeets}`, LEMUR.temper.away)); } return; }
  if (best.id !== b.bossId) { b.bossId = best.id; b.bossMeets++; b.bossDealt = 0; b.bossMood = b.provoked ? "join" : rollBossMood(`${b.id}:boss:${best.id}:${b.bossMeets}`);
    if (b.bossMood === "join") enterMood(b, w, "rowdy");
    else if (b.bossMood === "fight") { b.mood = "harass"; b.engaged = false; b.flipTo = null; b.moodLeft = span(`${b.id}:harass:${b.bossMeets}`, BM.last); }
    else if (b.bossMood === "flee") { b.mood = "flee"; b.engaged = false; b.flipTo = null; b.fleeAfter = false; b.moodLeft = 3; } }
  if (b.bossMood === "flee" && b.mood === "flee") { b.fleeFrom.x = best.x; b.fleeFrom.y = best.y; b.moodLeft = Math.max(b.moodLeft, 3); } // away from the beast while it is near
  if (b.bossMood === "join" && b.mood === "fight") b.fightLeft = Math.max(b.fightLeft, 4); // no losing interest beside it
}
function toPlay(b) { b.mood = "play"; b.engaged = false; b.playLeft = span(`${b.id}:play:${b.bouts}`, LEMUR.interest.play); }
// Into a mood: rowdy fights; friendly hangs out with her; skittish pranks a moment, then flees; brawly picks a fight with an ordinary
// creature near its home (none: it rolls again among the others, the same each time).
function enterMood(b, w, whim) {
  const T = LEMUR.temper, I = LEMUR.interest; b.whim = whim;
  if (whim === "brawly") { const q = brawlTarget(b, w); if (!q) whim = b.whim = rollMood(`${b.id}:mood:${b.encounters}:again`, "brawly", "fickle"); else { b.brawlId = q.id; b.brawls++; b.mood = "brawl"; b.engaged = false; b.moodLeft = span(`${b.id}:brawl:${b.brawls}`, LEMUR.brawl.last); return; } }
  if (whim === "rowdy") { b.engaged = true; b.mood = "fight"; b.fightLeft = span(`${b.id}:fight:${b.bouts++}`, b.provoked ? I.provoked : I.fight); }
  else if (whim === "friendly") { b.friendly = true; b.engaged = false; b.mood = "friend"; b.moodLeft = span(`${b.id}:friend:${b.bouts++}`, T.friendFor); }
  else { b.engaged = false; b.mood = "prank"; b.fleeAfter = true; b.fightLeft = span(`${b.id}:parting:${b.bouts++}`, T.parting); b.prankAt = b.clock; } // skittish
}
const homeOf = (b) => { const m = b.members[0]; return m ? (m.lemurHome || m) : null; };
// Any creature by id (the brawl's foe).
const foeById = (w, id) => { if (id == null) return null; for (const q of w.enemies || []) if (q.id === id) return q; return null; };
// An ordinary creature a brawly troupe may pick a fight with (Tim, 2026-12-17): never a boss, world beast, guardian, elite, keep, quest,
// hunt, arena, skirmish or summoned creature, a person, an ally of hers, another lemur, or one hidden or out of reach; its health at
// most LEMUR.brawl.hpCap × the lemur's.
const BRAWL_NOT = Object.freeze(["boss", "worldBeast", "questingBeast", "eliteId", "objectiveId", "foundryId", "domainBoss", "domainManifestation", "wingId", "marginWarden", "gatePredator", "viewportHuntId", "huntInstanceId",
  "ambient", "passiveBehavior", "astralCompanionOf", "astralAllyOf", "retreating", "passingBeast", "skirmishId", "farArrayBoss", "farArraySummon", "packGuardian", "apertureEncounter", "hordeOf", "skyEcho", "arenaId",
  "mireHeart", "mireSeep", "dungeonRole", "friendly", "illusion", "hidden", "untargetable", "landCrab", "croc", "bruiser", "bruiserTurret", "deepLair", "stegoRoom", "apatoRoom", "pentFinaleBeast", "stalker", "stalkerKin",
  "stalkerDecoy", "summonedBy", "kitAddOf", "questId", "keepId", "unique", "noRewards", "seaKind", "morphWorm", "mirrorClone", "fracWardenAdd", "seedRealmHeart", "watcherReflection", "aloft", "farBelow"]);
export function brawlOk(q, lemur) {
  if (!q || q === lemur || isLemur(q) || q.dead || !(q.hp > 0) || !(q.maxHp > 0) || q.kind === "npc" || q.kind === "militia") return false;
  for (const k of BRAWL_NOT) if (q[k]) return false;
  if (unharmablePerson(q)) return false;
  return !lemur || q.maxHp <= LEMUR.brawl.hpCap * Math.max(1, Number(lemur.maxHp) || 1);
}
function brawlTarget(b, w) {
  const home = homeOf(b), m0 = b.members[0]; if (!home || !m0) return null; let best = null, bd = LEMUR.brawl.range + 1e-6;
  for (const q of w.enemies || []) { if (!brawlOk(q, m0)) continue; const d = hyp(q.x - home.x, q.y - home.y); if (d < bd || (d === bd && best && String(q.id) < String(best.id))) { bd = d; best = q; } }
  return best;
}
// A blow landed on one of the troupe (lemur-hooks.ts lemurLandHit): the fight renews at once; a playful troupe is provoked; peace ends.
export function troupeHurt(e, w = null) {
  const b = boardOf(e); if (!b) return;
  b.lastHurt = b.clock; b.provoked = true; b.friendly = false; b.peace = false; b.engaged = true; b.flipTo = null; b.fleeAfter = false; b.brawlId = null; b.whim = "rowdy"; if (b.bossMood) b.bossMood = "join";
  if (b.mood !== "fight") { b.mood = "fight"; b.fightLeft = span(`${b.id}:fight:${b.bouts++}`, LEMUR.interest.provoked); }
  else b.fightLeft = Math.max(b.fightLeft, LEMUR.interest.calm + 2);
  for (const m of b.members) if (m.lemurState === "play" || m.lemurState === "hang") m.lemurState = "";
  void w;
}
// Her perch (a great tree's branches or a skyway): each new ascent the troupe hashes whether it hangs out with her (LEMUR.peace).
function perchWatch(b, w) {
  const P = w.lemurPerch?.(), on = !!P?.on;
  if (on && !b.perchOn) { b.ascent++; b.peace = !b.provoked && !b.solo && hashSeed(`${b.id}:peace:${b.ascent}`) % 100 < LEMUR.peace.chance; if (b.peace) { b.friendly = true; b.mood = "play"; b.engaged = false; b.playLeft = 1e6; w.say?.(LEMUR.text.peace); } else if (b.engaged) w.say?.(LEMUR.text.swarm); }
  if (!on && b.perchOn && b.peace) { b.peace = false; b.playLeft = span(`${b.id}:play:after:${b.ascent}`, LEMUR.interest.play); } // she came down: the hang-out's friends play on
  b.perchOn = on;
}
const fighting = (m) => !m.dead && !m.lemurClimb && m.lemurState !== "perch" && m.lemurState !== "forage" && m.lemurState !== "drink" && m.lemurState !== "hang";
const free = (m) => fighting(m) && !m.lemurLent && !m.lemurBorrowed && !m.lemurLimbFly?.on && !(m.lemurCatch > 0) && !m.pack?.attack;
// LIMB TRANSFER (LEMUR.transfer): the receiver — one carrying fruit (arms: a volley), or far from her (legs: the bound), else by hash —
// and the donor, the free mate nearest it within `reach` tiles in sight; the donor starts its toss (lemurToss).
function planToss(b, w) {
  const T = LEMUR.transfer; if (b.toss && b.clock - (b.tossAt || 0) > 6) b.toss = null; if (b.mood !== "fight" || b.toss || b.cascade || b.clock < b.nextToss) return;
  const ready = b.ready; ready.length = 0; for (const m of b.members) if (free(m)) ready.push(m); if (ready.length < T.min) return; // (the board's own scratch list: nothing made per frame)
  const p = w.player; let recv = null, part = "arms";
  for (const m of ready) { const d = hyp(p.x - m.x, p.y - m.y); if (m.lemurAmmo === "fruit") { recv = m; part = "arms"; break; } if (!recv && d > T.far) { recv = m; part = "legs"; } }
  if (!recv) { recv = ready[hashSeed(`${b.id}:recv:${b.tosses}`) % ready.length]; part = hashSeed(`${b.id}:part:${b.tosses}`) % 2 ? "legs" : "arms"; }
  let donor = null, bd = T.reach, near = null, nd = 0; for (const m of ready) { if (m === recv || (w.los && !w.los(m, recv))) continue; const d = hyp(m.x - recv.x, m.y - recv.y); if (d >= T.apart && d < bd) { bd = d; donor = m; } else if (d < T.apart && d >= nd) { nd = d; near = m; } }
  donor ||= near; // rather one a little apart, so the arc reads; failing that the farthest close by
  b.nextToss = b.clock + span(`${b.id}:toss:${b.tosses}`, T.every);
  if (!donor || !K) return;
  b.tosses++; b.toss = { donor: donor.id, receiver: recv.id, part }; b.tossAt = b.clock;
  donor.lemurTossTo = recv.id; donor.lemurTossPart = part; K.beginAttack(donor, donor.pack, "lemurToss", w);
}
// The pile-on: with her on a perch and `min` of the troupe near her up there, the board starts them all together (one shared ring).
function planPile(b, w) {
  const L = LEMUR.pile; if (!b.perchOn || b.peace || b.mood !== "fight" || b.clock < b.pileAt || !K) { b.pileWant = 0; return; }
  const p = w.player, near = b.near; near.length = 0; for (const m of b.members) if (m.lemurUp && fighting(m) && !m.lemurLent && !m.lemurLimbFly?.on && hyp(p.x - m.x, p.y - m.y) <= L.near) near.push(m);
  if (near.length < L.min) { b.pileWant = 0; return; }
  if (!b.pileWant) b.pileWant = b.clock; // gathering: no new move starts (lemurCan) until enough of them are free, at most `wait` s
  let free = 0; for (const m of near) if (!m.pack?.attack) free++; if (free < L.min) { if (b.clock - b.pileWant > L.wait) { b.pileWant = 0; b.pileAt = b.clock + L.gap; } return; }
  b.pileWant = 0; b.pileAt = b.clock + L.gap; b.pileSpot.x = p.x; b.pileSpot.y = p.y;
  for (const m of near) if (!m.pack?.attack) K.beginAttack(m, m.pack, "lemurPile", w);
}
// The Puppet Burst's cascade (LEMUR.burst): when it is due and `min` or more are fighting near her, the board lines up to `max` of them,
// nearest her first, each `gap` s after the one before (hashed), and starts each on its turn (skipping one dead, or late by `late` s).
// Members waiting their turn start nothing else (lemurCan). One cascade, then the next not before `every` s. Its lists are the board's own.
function planBurst(b, w) {
  const B = LEMUR.burst;
  if (b.cascade) { const ids = b.cascadeIds, at = b.cascadeAt;
    while (b.cascade.i < ids.length) { const i = b.cascade.i, m = byId(w, ids[i]);
      if (!m || m.dead || b.mood !== "fight") { b.cascade.i++; continue; }
      if (b.clock < at[i]) break;
      if (!m.pack?.attack && fighting(m) && whole(m) && K) { const late = b.clock - at[i]; for (let j = i + 1; j < at.length; j++) at[j] += late; K.beginAttack(m, m.pack, "lemurBurst", w); b.cascade.i++; break; } // a late start pushes the rest back: the pops stay spaced
      if (b.clock - at[i] > (m.pack?.attack ? B.wait : B.late)) { b.cascade.i++; continue; } break; } // a member busy with a move gets longer to finish it
    if (b.cascade.i >= ids.length) { b.cascade = null; ids.length = 0; at.length = 0; b.burstAt = b.clock + span(`${b.id}:burstNext:${b.cascades}`, B.every); }
    return; }
  if (b.mood !== "fight" || b.peace || b.clock < b.burstAt || !K) return;
  const p = w.player, ids = b.cascadeIds, at = b.cascadeAt, pick = b.near; pick.length = 0;
  for (const m of b.members) if (fighting(m) && !m.lemurClimb && !m.lemurState && (whole(m) || m.lemurLent || m.lemurBorrowed?.caught) && hyp(p.x - m.x, p.y - m.y) <= B.near) pick.push(m);
  if (pick.length < B.min) return;
  pick.sort((a, c) => (whole(a) ? 0 : 1) - (whole(c) ? 0 : 1) || hyp(p.x - a.x, p.y - a.y) - hyp(p.x - c.x, p.y - c.y) || (a.lemurIndex || 0) - (c.lemurIndex || 0)); // whole ones first, nearest her first
  ids.length = 0; at.length = 0; let t = b.clock; const n = Math.min(B.max, pick.length);
  for (let i = 0; i < n; i++) { if (!whole(pick[i])) t = Math.max(t, b.clock + B.recall); ids.push(pick[i].id); at.push(t); t += span(`${b.id}:burstGap:${b.cascades}:${i}`, B.gap); }
  for (const m of b.members) if (m.lemurBorrowed?.caught) m.lemurBorrowed.left = 0; // worn limbs go home now: the troupe gathers itself
  b.cascade = { i: 0, n }; b.cascades++; pick.length = 0; w.say?.(LEMUR.text.burst);
}
// Whether `e` waits its turn in a cascade.
// All its own limbs on and nothing borrowed or in the air: only a whole lemur flies apart (or throws its limbs).
const whole = (m) => !m.lemurLent && !m.lemurBorrowed && !m.lemurLimbFly?.on && !(m.lemurCatch > 0) && !m.lemurTailOff;
// The Tail Volley (LEMUR.tailVolley): the thrower (nearest her) and up to `mates` of the others nearest it, whole, free and fighting.
function planVolley(b, w) {
  const V = LEMUR.tailVolley; if (b.volley) { const th = byId(w, b.volley.thrower); if (b.volley.broken || !th || th.dead || th.pack?.attack !== "lemurTailVolley") endVolley(b, w); return; }
  if (b.mood !== "fight" || b.peace || b.cascade || b.toss || b.clock < b.volleyAt || !K) return;
  const p = w.player, pick = b.near; pick.length = 0;
  for (const m of b.members) if (free(m) && whole(m) && !m.lemurUp && !m.lemurState && !m.lemurFx?.spear?.on && hyp(p.x - m.x, p.y - m.y) <= V.near) pick.push(m);
  if (pick.length < V.min) { pick.length = 0; return; }
  pick.sort((a, c) => hyp(p.x - a.x, p.y - a.y) - hyp(p.x - c.x, p.y - c.y) || (a.lemurIndex || 0) - (c.lemurIndex || 0));
  let th = pick[0], bestSum = Infinity; for (const c of pick) { let sum = 0; for (const m of pick) if (m !== c) sum += hyp(m.x - c.x, m.y - c.y); if (sum < bestSum - 1e-9) { bestSum = sum; th = c; } } // the one in the middle of them: the row forms fast
  const ids = b.volleyIds; ids.length = 0; for (let i = 0; i < pick.length; i++) if (pick[i] !== th) ids.push(pick[i]);
  ids.sort((a, c) => hyp(th.x - a.x, th.y - a.y) - hyp(th.x - c.x, th.y - c.y) || (a.lemurIndex || 0) - (c.lemurIndex || 0)); ids.length = Math.min(ids.length, V.mates);
  for (let i = 0; i < ids.length; i++) ids[i] = ids[i].id; pick.length = 0;
  let cx = 0, cy = 0; for (const id of ids) { const m = byId(w, id); cx += m.x - th.x; cy += m.y - th.y; } const ax = th.x - p.x, ay = th.y - p.y; // the row on the side its mates are
  b.volley = { thrower: th.id, n: ids.length, i: 0, plucked: 0, side: (-ay * cx + ax * cy) >= 0 ? 1 : -1 }; b.volleys++; K.beginAttack(th, th.pack, "lemurTailVolley", w); w.say?.(LEMUR.text.tailVolley);
}
function endVolley(b, w) { for (const id of b.volleyIds) hopTail(byId(w, id)); hopTail(byId(w, b.volley?.thrower)); b.volley = null; b.volleyIds.length = 0; b.volleyAt = b.clock + span(`${b.id}:volleyNext:${b.volleys}`, LEMUR.tailVolley.every); }
function rowFormed(b, w, th) { const V = LEMUR.tailVolley, p = w.player; let ax = th.x - p.x, ay = th.y - p.y; const m = hyp(ax, ay) || 1; ax /= m; ay /= m; const sd = b.volley.side || 1;
  for (let i = 0; i < b.volleyIds.length; i++) { const q = byId(w, b.volleyIds[i]); if (!q || q.dead) continue; const k = (i + 1) * V.spacing, back = .25 + .1 * (i % 2); if (hyp(th.x - ay * sd * k + ax * back - q.x, th.y + ax * sd * k + ay * back - q.y) > .3) return false; } return true; }
const inVolley = (b, e) => !!b?.volley && (b.volley.thrower === e.id || b.volleyIds.includes(e.id));
// A mate in the line: its place `spacing` tiles apart behind the thrower (away from her), a little zig-zag; it waits there, tail up.
function queueTick(e, w, b) {
  const V = LEMUR.tailVolley, th = byId(w, b.volley.thrower), p = w.player, i = b.volleyIds.indexOf(e.id); if (!th || i < 0) return false;
  let ax = th.x - p.x, ay = th.y - p.y; const m = hyp(ax, ay) || 1; ax /= m; ay /= m; const sd = b.volley.side || 1, k = (i + 1) * V.spacing, back = .25 + .1 * (i % 2); // a row at its side, a half step back
  const tx = th.x - ay * sd * k + ax * back, ty = th.y + ax * sd * k + ay * back; e.aggro = false; e.lemurState = "";
  if (hyp(tx - e.x, ty - e.y) > .12) { stepTo(e, w, tx, ty, paceOf(e) * 2); if (e.lemurPoseT <= 0) e.lemurPose = null; } else { lemurFace(e, th.x - e.x, th.y - e.y); if (!e.lemurTailOff) pose(e, "sit", .6); }
  return true;
}
// Her blow on a volley's thrower (lemur-hooks.ts lemurLandHit): the volley ends; its unthrown tails hop home.
export function lemurVolleyHit(e, w = null) { const b = boardOf(e); if (!b?.volley || b.volley.thrower !== e.id) return false; if (e.pack?.attack === "lemurTailVolley" && K) { clearMarks(e); toPhase(e.pack, "recover", A_("lemurTailVolley").recover); timedPose(e, "stagger", .5); } if (w) endVolley(b, w); else b.volley.broken = true; return true; }
const waitsBurst = (b, e) => { if (!b?.cascade) return false; for (let i = b.cascade.i; i < b.cascadeIds.length; i++) if (b.cascadeIds[i] === e.id) return true; return false; };

// ---------------------------------------------------------------- every frame (before the shared brain)
// Its pools, its limbs in the air, the borrowed limbs' clocks, a timed pose, its pace. True when its frame is spent (dead).
export function lemurFrame(e, s, w) {
  if (!(w.dt > 0)) return false;
  const F = lemurPools(e), dt = w.dt; F.clock += dt;
  if (!e.lemurHeading) lemurFace(e, w.player.x - e.x, w.player.y - e.y);
  if (e.dead) { lemurDies(e, w); return true; }
  tickWalk(e, F); tickPools(e, w, F); tickLimbs(e, w, dt); tickPieces(e, w, F, dt); tickSpear(e, w, F.spear, dt);
  if (e.lemurPoseT > 0) { e.lemurPoseT = Math.max(0, e.lemurPoseT - dt); if (!s?.attack) { e.lemurK = 1 - e.lemurPoseT / Math.max(.01, e.lemurPoseTotal); if (e.lemurPoseT <= 0) { e.lemurPose = null; e.lemurK = 0; } } }
  if (e.lemurCatch > 0) { e.lemurCatch = Math.max(0, e.lemurCatch - dt); if (e.lemurCatch <= 0 && e.lemurBorrowed && !e.lemurBorrowed.caught) caught(e); }
  if (s && s.gap > 0 && !s.attack) s.gap = Math.min(s.gap, (Number(e.attackGap) || LEMUR_POWER.attackGap) * 2 + .3);
  return false;
}
function tickWalk(e, F) { const moved = hyp(e.x - F.lx, e.y - F.ly); F.lx = e.x; F.ly = e.y; F.moving = moved; if (moved > 1e-6 && moved < 2) e.lemurWalk = (Number(e.lemurWalk) || 0) + moved / Math.max(.4, Number(e.scale) || 1); }
// Berries and leaves fly and stop on walls; snowballs arc and burst on their rings; the big snowball rolls; marks age; puffs fade.
function tickPools(e, w, F) {
  const dt = w.dt, p = w.player, alive = p.hp > 0;
  for (const q of F.puffs) { if (!q.on) continue; q.t += dt; if (q.t >= q.total) q.on = false; }
  for (const q of F.marks) { if (!q.on) continue; q.t += dt; if (q.total > 0 && q.t >= q.total) q.on = false; }
  if (Array.isArray(F.tells)) tickTells(F.tells, "lemur", dt); // a stray tell never lingers
  for (const q of F.shots) { if (!q.on) continue; q.life -= dt;
    const fl = q.kind === "leaf" ? Math.sin((q.total - q.life) * 9 + q.seed) * LEMUR.leaves.flutter : 0, ux = -q.vy, uy = q.vx, um = hyp(ux, uy) || 1;
    const nx = q.x + q.vx * dt + ux / um * fl * dt * 3, ny = q.y + q.vy * dt + uy / um * fl * dt * 3;
    if (q.life <= 0 || (w.projectileOpen && !w.projectileOpen(nx + .5, ny + .5) && !open(w, nx, ny))) { q.on = false; lemurPuff(e, q.kind === "leaf" ? "leaves" : "splat", q.x, q.y, .25, .3); continue; }
    if (alive && segDist(p.x, p.y, q.x, q.y, nx, ny) <= q.r + .28) { q.on = false; if (hurt(e, w, q.dmg, q.src)) lemurPuff(e, q.kind === "leaf" ? "leaves" : "splat", p.x, p.y, .35, .35); continue; }
    q.x = nx; q.y = ny; }
  for (const q of F.lobs) { if (!q.on) continue; q.t += dt; if (q.t < q.flight) continue; q.on = false; lemurPuff(e, "snow", q.x1, q.y1, q.r, .45); if (alive && hyp(p.x - q.x1, p.y - q.y1) <= q.r + .15 && hurt(e, w, q.dmg, "lemurSnowball")) w.slow?.(LEMUR.snowball.slow, LEMUR.snowball.slowFor); }
  const bl = F.ball; if (bl.on && bl.rolling) { const BL = LEMUR.boulder; bl.speed = Math.min(BL.top, bl.speed + BL.accel * dt); const st = bl.speed * dt, nx = bl.x + bl.ax * st, ny = bl.y + bl.ay * st; bl.spin += st / Math.max(.2, bl.r);
    if (bl.run + st > bl.len || !open(w, nx, ny)) { bl.on = false; lemurPuff(e, "snowBig", bl.x, bl.y, bl.r * 1.6, .6); w.shake?.(.08, .2); }
    else { if (alive && !bl.hit && segDist(p.x, p.y, bl.x, bl.y, nx, ny) <= bl.r + .3) { bl.hit = true; if (hurt(e, w, bl.dmg, "lemurBoulder", { jumpable: true })) { w.push?.({ x: bl.x - bl.ax * .5, y: bl.y - bl.ay * .5 }, BL.knock, bl.r + 2); w.slow?.(BL.slow, BL.slowFor); bl.on = false; lemurPuff(e, "snowBig", p.x, p.y, bl.r * 1.8, .7); w.shake?.(.12, .25); } } // it bursts on her (a jump over it: it rolls on)
      if (bl.on) { bl.x = nx; bl.y = ny; bl.run += st; } } }
}
// A lemur dies: what it wore drops and hops home (its owner alive) or fades; its own limbs in the air fade; nothing else of its stays.
function lemurDies(e, w) {
  const bor = e.lemurBorrowed; if (bor) { const o = byId(w, bor.from); if (o && !o.dead && o.lemurLent) flyHome(o, e, "hop"); else lemurPuff(e, "poof", e.x, e.y, .5, .5); e.lemurBorrowed = null; }
  if (e.lemurLimbFly?.on) { lemurPuff(e, "poof", e.lemurLimbFly.fx, e.lemurLimbFly.fy, .4, .4); e.lemurLimbFly.on = false; }
  const b = boardOf(e); if (b?.toss && (b.toss.donor === e.id || b.toss.receiver === e.id)) b.toss = null;
  for (const q of e.lemurFx?.shots || []) q.on = false; for (const q of e.lemurFx?.lobs || []) q.on = false; if (e.lemurFx) { e.lemurFx.ball.on = false; e.lemurFx.spray.on = false; for (const q of e.lemurFx.marks) q.on = false; clearTells(e.lemurFx.tells); }
  snapPieces(e); if (e.lemurFx?.spear?.on) lemurPuff(e, "poof", e.lemurFx.spear.x, e.lemurFx.spear.y, .3, .4); snapTail(e); e.lemurAir = 0; e.lemurClimb = null;
}
const byId = (w, id) => { if (id == null) return null; for (const q of w.enemies || []) if (q.id === id && isLemur(q)) return q; return null; };
// The owner's limbs, now flying: tossed to `to` ("toss"), tossed back home from a wearer ("return"), or hopping home over the ground ("hop").
// Thrown at her ("throw": a fixed target, then home as "return"). Tossed, tossed back and thrown, they strike her if they cross her (once a
// flight, LEMUR.throw.r); hopping home along the ground they do not.
function flyTo(owner, from, to, kind, part) {
  const T = LEMUR.transfer, TH = LEMUR.throw, back = kind === "return" && owner.lemurThrown; owner.lemurLimbFly = { on: true, part, kind, fx: from.x, fy: from.y, tx: to.x, ty: to.y, t: 0, total: kind === "hop" ? T.hop : kind === "throw" ? TH.flight : back ? TH.back : T.flight, arc: kind === "hop" ? .2 : kind === "throw" ? TH.arc : 1.1, to: to.id ?? null, hit: false, px: from.x, py: from.y };
}
function flyHome(owner, from, kind) { const part = owner.lemurLent?.part || from.lemurBorrowed?.part || "arms"; flyTo(owner, from, owner, kind, part); }
// The limbs in the air (on their owner): homing on where they go; on arrival a catch begins (toss) or they are home again (return, hop).
function tickLimbs(e, w, dt) {
  const fl = e.lemurLimbFly; if (fl && fl.on) {
    const to = fl.kind === "toss" ? byId(w, fl.to) : fl.kind === "throw" ? null : e;
    if (fl.kind === "toss" && (!to || to.dead)) { flyTo(e, { x: fl.fx + (fl.tx - fl.fx) * Math.min(1, fl.t / fl.total), y: fl.fy + (fl.ty - fl.fy) * Math.min(1, fl.t / fl.total) }, e, "hop", fl.part); }
    else { if (to) { fl.tx = to.x; fl.ty = to.y; } fl.t += dt;
      { const k = Math.min(1, fl.t / fl.total), x = fl.fx + (fl.tx - fl.fx) * k, y = fl.fy + (fl.ty - fl.fy) * k, p = w.player; // a projectile while it flies
        if (fl.kind !== "hop" && !fl.hit && p.hp > 0 && segDist(p.x, p.y, fl.px, fl.py, x, y) <= LEMUR.throw.r + .28) { fl.hit = true; if (hurt(e, w, lemurDmg(e, "lemurLimbThrow"), "lemurLimbThrow")) lemurPuff(e, "pop", p.x, p.y, .35, .3); }
        fl.px = x; fl.py = y; }
      if (fl.t >= fl.total) { fl.on = false;
        if (fl.kind === "throw") { flyTo(e, { x: fl.tx, y: fl.ty }, e, "return", fl.part); lemurPuff(e, "dust", fl.tx, fl.ty, .4, .3); }
        else if (fl.kind === "toss") { to.lemurBorrowed = { from: e.id, part: fl.part, caught: 0, left: span(`${e.id}:hold:${Number(e.lemurTosses) || 0}`, LEMUR.transfer.hold), look: Number(e.lemurLook) || 0, size: Number(e.lemurSize) || 1 }; to.lemurCatch = LEMUR.transfer.catch; timedPose(to, "catch", LEMUR.transfer.catch); }
        else { e.lemurLent = null; e.lemurThrown = false; if (fl.part === "arms") e.lemurArms = 2; else e.lemurLegs = 2; if (!e.pack?.attack) timedPose(e, "attach", .45); lemurPuff(e, "pop", e.x, e.y, .3, .3); } } } }
  // worn limbs: the clock; at its end tossed back home (or fading, the owner gone)
  const bor = e.lemurBorrowed; if (bor && bor.caught) { bor.left -= dt;
    if (bor.left <= 0 && !e.pack?.attack) { const o = byId(w, bor.from); e.lemurBorrowed = null; if (bor.part === "arms") e.lemurArms = 2; else e.lemurLegs = 2;
      if (o && !o.dead && o.lemurLent) { flyTo(o, e, o, "return", bor.part); timedPose(e, "toss", .35); } else lemurPuff(e, "poof", e.x, e.y, .45, .5); } }
}
function caught(e) { const bor = e.lemurBorrowed; bor.caught = 1; if (bor.part === "arms") e.lemurArms = 4; else e.lemurLegs = 4; timedPose(e, "attach", .35); lemurPuff(e, "pop", e.x, e.y, .35, .3); const b = boardOf(e); if (b?.toss?.receiver === e.id) b.toss = null; }
// A blow on a lemur (lemur-hooks.ts): a catch under way is fumbled (the limbs drop where it stands and hop home). True when fumbled.
export function lemurFumble(e, w) {
  if (!isLemur(e)) return false;
  for (const q of w.enemies || []) { const fl = q.lemurLimbFly; if (!isLemur(q) || q === e || !fl?.on || fl.kind !== "toss" || fl.to !== e.id) continue; flyTo(q, { x: e.x, y: e.y }, q, "hop", fl.part); w.say?.(LEMUR.text.fumble); lemurPuff(e, "pop", e.x, e.y, .3, .3); const b = boardOf(e); if (b) b.toss = null; return true; }
  if (e.lemurCatch > 0 && e.lemurBorrowed && !e.lemurBorrowed.caught) { const o = byId(w, e.lemurBorrowed.from); e.lemurCatch = 0; if (o && !o.dead) flyTo(o, e, o, "hop", e.lemurBorrowed.part); else lemurPuff(e, "poof", e.x, e.y, .4, .4); e.lemurBorrowed = null; e.lemurPoseT = 0; w.say?.(LEMUR.text.fumble); const b = boardOf(e); if (b) b.toss = null; return true; }
  return false;
}
// The Puppet Burst's pieces (LEMUR.burst): out, a hang, back; projectiles both ways (once each way a piece). In the world they are its
// displacement (dx, dy, z); the rig reads the same in its own frame (lf, lr, lu over its scale) and turns each by `spin`.
const easeOut = (k) => 1 - (1 - k) * (1 - k), easeIn = (k) => k * k;
function tickPieces(e, w, F, dt) {
  if (!e.lemurApart) return; const B = LEMUR.burst, P = F.pieces, p = w.player, sc = Math.max(.4, Number(e.scale) || 1), h = lemurHeading(e); let live = 0;
  for (const q of P) { if (!q.on) continue; q.t += dt; const x0 = e.x + q.dx, y0 = e.y + q.dy; let k = 0, d = 0;
    if (q.stage === "out") { k = Math.min(1, q.t / B.outT); d = q.dist * easeOut(k); q.z = Math.sin(k * Math.PI * .5) * B.arc; if (k >= 1) { q.stage = "hold"; q.t = 0; } }
    else if (q.stage === "hold") { d = q.dist; q.z = B.arc * (1 - .15 * Math.sin(q.t / B.hold * Math.PI)); if (q.t >= B.hold) { q.stage = "back"; q.t = 0; e.untargetable = false; // coming home: it can be struck at the reforming point
         q.s0 = Math.atan2(Math.sin(q.spin), Math.cos(q.spin)); } }
    else { k = Math.min(1, q.t / B.backT); d = q.dist * (1 - easeIn(k)); q.z = B.arc * Math.sin((1 - k) * Math.PI * .5) + Math.sin(k * Math.PI) * .35; if (k >= 1) { q.on = false; d = 0; q.z = 0; } }
    q.dx = q.ax * d; q.dy = q.ay * d; if (q.stage === "back") q.spin = q.s0 * (1 - easeOut(k)); else q.spin += dt * B.spin * Math.PI * 2 * (q.stage === "hold" ? .4 : 1) * (q.ax >= 0 ? 1 : -1); // home upright
    q.lf = (q.dx * h.x + q.dy * h.y) / sc; q.lr = (-q.dx * h.y + q.dy * h.x) / sc; q.lu = q.z / sc;
    const x1 = e.x + q.dx, y1 = e.y + q.dy;
    if (p.hp > 0 && q.stage !== "hold" && segDist(p.x, p.y, x0, y0, x1, y1) <= B.hitR + .28) { const out = q.stage === "out"; const bit = out ? 1 : 2; if ((out ? !q.hitOut : !q.hitBack) && !((F.burstHit | 0) & bit)) { if (out) q.hitOut = true; else q.hitBack = true; if (hurt(e, w, q.dmg, "lemurBurst")) { F.burstHit = (F.burstHit | 0) | bit; lemurPuff(e, "pop", p.x, p.y, .3, .25); } } } }
  for (const q of P) if (q.on) live++; // (counted after the step: the frame the last piece lands, it is whole)
  if (!live) { const hit = !!e.lemurReformHit; snapPieces(e); e.lemurReformHit = hit; lemurPuff(e, "pop", e.x, e.y, .45, .35); } // (the move's own end reads the daze)
}

// Its tail as a spear (LEMUR.tail): flies straight, strikes her once (the volley's with the short beam grace, so the next can land);
// sticks; flies home striking again (once); or hops home harmless. Home: on again with a pop.
function tickSpear(e, w, q, dt) {
  if (!q || !q.on || q.stage === "hold") return; const T = LEMUR.tail, p = w.player; q.t += dt; q.spin += dt * 14;
  if (q.stage === "fly") { const d = Math.min(q.len, q.t * T.speed); q.x = q.x0 + q.ax * d; q.y = q.y0 + q.ay * d; q.z = .42; q.az = 0;
    if (!q.hit && p.hp > 0 && segDist(p.x, p.y, q.px, q.py, q.x, q.y) <= T.r + .28) { q.hit = true; const src = (q.thrower && byId(w, q.thrower)) || e; if (hurt(src, w, q.dmg, q.volley ? "lemurTailVolley" : "lemurTailSpear", q.volley ? BEAM : null)) lemurPuff(e, "pop", p.x, p.y, .4, .3); }
    q.px = q.x; q.py = q.y; if (d >= q.len) { q.stage = "stick"; q.t = 0; q.total = T.stick; q.z = .12; q.az = -.35; lemurPuff(e, "dust", q.x, q.y, .35, .3); } return; }
  if (q.stage === "stick") { if (q.t >= q.total) { q.stage = "back"; q.t = 0; q.total = T.back; q.sx = q.x; q.sy = q.y; q.px = q.x; q.py = q.y; q.hit = false; lemurPuff(e, "dust", q.x, q.y, .3, .3); } return; }
  const k = Math.min(1, q.t / Math.max(.01, q.total)), hop = q.stage === "hop"; q.x = q.sx + (e.x - q.sx) * k; q.y = q.sy + (e.y - q.sy) * k;
  q.z = hop ? .1 + Math.abs(Math.sin(k * Math.PI * 4)) * .25 : .3 + Math.sin(k * Math.PI) * .5; const m = hyp(e.x - q.sx, e.y - q.sy) || 1; q.ax = (e.x - q.sx) / m; q.ay = (e.y - q.sy) / m; q.az = 0;
  if (!hop && !q.hit && p.hp > 0 && segDist(p.x, p.y, q.px, q.py, q.x, q.y) <= T.r + .28) { q.hit = true; if (hurt(e, w, q.back, "lemurTailSpear")) lemurPuff(e, "pop", p.x, p.y, .3, .25); }
  q.px = q.x; q.py = q.y;
  if (k >= 1) { snapTail(e); lemurPuff(e, "pop", e.x, e.y, .3, .3); if (!e.pack?.attack) timedPose(e, "attach", .35); }
}
const BEAM = Object.freeze({ beam: true }); // the game's short post-hit grace (packHurt: 320 ms, under the volley's gap)
// Its tail off and held as a spear: by itself (`holder` = it: over its shoulder, reared back, aimed along ax, ay), or by a volley's
// thrower (`holder` the thrower: in its raised hand).
function holdTail(e, holder, ax, ay) { const q = lemurPools(e).spear; e.lemurTailOff = true; q.on = true; q.stage = "hold"; q.t = 0; q.hit = false; q.volley = false; q.thrower = holder.id; q.ax = ax; q.ay = ay; q.az = .35; q.x = holder.x - ax * .18; q.y = holder.y - ay * .18; q.z = .62; q.spin = 0; return q; }
// Thrown: from where it is held, straight along (ax, ay), out to `reach` or the first wall.
function throwTail(e, q, w, ax, ay, dmg, back, volley) { const T = LEMUR.tail, h = (q.thrower && byId(w, q.thrower)) || e; q.stage = "fly"; q.t = 0; q.hit = false; q.ax = ax; q.ay = ay; q.az = 0; q.x0 = h.x; q.y0 = h.y; q.px = h.x; q.py = h.y;
  q.len = Math.max(.5, ray(w, { x: h.x, y: h.y }, { x: ax, y: ay }, T.reach)); q.dmg = dmg; q.back = back; q.volley = !!volley; }
// A tail held but never thrown (the volley broken off): it bounces home harmless.
function hopTail(e) { const q = e?.lemurFx?.spear; if (!q?.on || q.stage !== "hold") return; q.stage = "hop"; q.t = 0; q.total = 1; q.sx = q.x; q.sy = q.y; q.hit = true; }
const tailsUp = (b) => { let n = 0; for (const m of b?.members || []) if (m.lemurFx?.spear?.on && !m.lemurFx.spear.volley) n++; return n; };

// ---------------------------------------------------------------- the brain between moves
// Called by the pack brain each frame before it looks at heights or the attack loop; true when the frame is spent here.
export function lemurTick(e, s, w, p, d) {
  if (!(w.dt > 0)) return false;
  const b = troupeFrame(e, w), dt = w.dt;
  if (calmedFoe(e)) return false; // the Ancient Ankylosaurus's calm: the pack brain's own calm idles it
  if (e.lemurState === "perch") return perchTick(e, s, w, b, p, d);
  if (e.lemurClimb) { climbTick(e, w); return true; }
  if (s.attack) { e.aggro = true; e.hidden = false; return false; }
  const P = w.lemurPerch?.();
  if (P?.on) { if (!e.lemurUp) return ascend(e, s, w, b, P, p, d); if (b.peace) return hang(e, w, b, p, d); if (d > LEMUR.climb.follow && !b.peace) { bound(e, w, P, b); return true; } }
  else if (e.lemurUp) { descend(e, w); return true; }
  if (e.lemurState === "forage" || e.lemurState === "drink") return runTick(e, w, b, p, d);
  if (b.volley && b.volley.thrower !== e.id && b.volleyIds.includes(e.id)) return queueTick(e, w, b);
  if (b.mood === "friend") return friendTick(e, w, b, p);
  if (b.mood === "flee") return fleeTick(e, w, b);
  if (b.mood === "brawl") return brawlTick(e, w, b);
  if (b.mood === "harass") return harassTick(e, w, b);
  if (b.mood === "idle" || b.mood === "play" || (b.mood === "prank" && b.prankId !== e.id)) { prankPlan(e, w, b); if (b.prankId !== e.id) { e.aggro = false; playTick(e, w, b, dt); return true; } }
  if (b.mood === "prank" && b.prankId === e.id) { if (startRun(e, s, w, b, d)) return true; e.aggro = true; return false; }
  if (startRun(e, s, w, b, d)) return true;
  e.aggro = true; e.lemurState = ""; return false;
}
// A playful troupe's prank: now and then one member steps out to throw something (it may only throw; lemurCan), then goes back to play.
function prankPlan(e, w, b) {
  if (b.mood !== "prank") { if (b.prankId === e.id) b.prankId = null; return; }
  if (b.prankId && byId(w, b.prankId)?.pack?.attack) return;
  if (b.prankId && b.clock < b.prankAt) return;
  if (b.clock >= b.prankAt) { const list = b.members.filter((m) => fighting(m) && !m.lemurUp); b.prankId = list.length ? list[hashSeed(`${b.id}:prank:${b.pranks}`) % list.length].id : null; b.pranks++; b.prankAt = b.clock + span(`${b.id}:prankAt:${b.pranks}`, LEMUR.temper.prank); }
}
// Hidden in its tree: still and unseen (untargetable) until she walks under it (the drop), or the troupe has fought a while (it jumps
// down beside its tree to join).
function perchTick(e, s, w, b, p, d) {
  if (s.attack) { e.aggro = true; return false; } // the drop runs
  e.hidden = true; e.untargetable = true; e.aggro = false;
  const perch = e.lemurPerch || { x: e.x, y: e.y }, onPerch = !!w.lemurPerch?.()?.on;
  if (!onPerch && hyp(p.x - perch.x, p.y - perch.y) <= LEMUR.drop.trigger && w.player.hp > 0 && K) { e.hidden = false; e.aggro = true; K.beginAttack(e, s, "lemurDrop", w); return false; }
  if (b.engaged) { e.lemurJoinT = (Number(e.lemurJoinT) || 0) + w.dt; if (e.lemurJoinT >= LEMUR.drop.join) { const spot = w.lemurGroundSpot?.(perch.x, perch.y, 2.5, {}) || { x: perch.x + 1, y: perch.y }; e.lemurState = ""; e.hidden = false; e.untargetable = false; startClimb(e, perch.x, perch.y, spot.x, spot.y, LEMUR.drop.air * .6, LEMUR.climb.fall, "down"); } }
  return true;
}
// The climb record's tick (up a trunk, down to the ground, a bound along the canopy): it stays at its foot rising (up), then is set on
// its spot; drawn by e.lemurAir. Untargetable while it climbs (it is on the trunk).
function startClimb(e, fx, fy, tx, ty, levels, total, kind) { e.lemurClimb = { fx, fy, tx, ty, t: 0, total: Math.max(.2, total), levels, kind }; e.untargetable = true; e.aggro = false; pose(e, kind === "up" ? "climb" : "fall", 0); }
function climbTick(e, w) {
  const c = e.lemurClimb; c.t += w.dt; const k = Math.min(1, c.t / c.total), sc = Math.max(.4, Number(e.scale) || 1), LIFT = .34;
  lemurFace(e, c.tx - c.fx || (e.facingX || 1), c.ty - c.fy);
  if (c.kind === "up") { if (k < .85) { e.x = c.fx; e.y = c.fy; e.lemurAir = c.levels * LIFT * (k / .85) / sc; pose(e, "climb", (k * 6) % 1); } else { const q = (k - .85) / .15; e.x = c.fx + (c.tx - c.fx) * q; e.y = c.fy + (c.ty - c.fy) * q; e.lemurAir = c.levels * LIFT * (1 - q) / sc; pose(e, "pounce", q); } }
  else if (c.kind === "down") { e.x = c.fx + (c.tx - c.fx) * k; e.y = c.fy + (c.ty - c.fy) * k; e.lemurAir = c.levels * LIFT * (1 - k * k) / sc; pose(e, "fall", k); }
  else { e.x = c.fx + (c.tx - c.fx) * k; e.y = c.fy + (c.ty - c.fy) * k; e.lemurAir = Math.sin(k * Math.PI) * .6 / sc; pose(e, "pounce", k); }
  if (k >= 1) { e.x = c.tx; e.y = c.ty; e.lemurAir = 0; e.lemurUp = c.kind !== "down"; e.lemurClimb = null; e.untargetable = false; timedPose(e, "land", .25); }
}
// Up to her: a free spot by her (her level ± 1); a run toward it; within `reach` tiles of it, the scramble up (from where it stands: it is
// a lemur). No spot, or no way near it: it waits below, looking up and chattering (a troupe that would fight only throws from there).
function ascend(e, s, w, b, P, p, d) {
  const C = LEMUR.climb; let g = e.lemurClimbGoal; if (e.lemurState === "forage" || e.lemurState === "drink") { e.lemurState = ""; e.lemurGoal = null; }
  if (!g || g.ascent !== b.ascent) { const spot = w.lemurPerchSpot?.(p.x, p.y, (e.lemurIndex || 0) + b.ascent, {});
    g = e.lemurClimbGoal = spot ? { ascent: b.ascent, sx: spot.x, sy: spot.y, stuck: 0, none: false } : { ascent: b.ascent, none: true }; }
  if (!b.peace && b.mood !== "fight") { e.aggro = false; playTick(e, w, b, w.dt); return true; }
  if (g.none) { e.aggro = false; e.lemurState = "below"; if (hyp(p.x - e.x, p.y - e.y) > 2.2) stepTo(e, w, p.x, p.y, paceOf(e) * .8); else { lemurFace(e, p.x - e.x, p.y - e.y); if (e.lemurPose !== "chatter") timedPose(e, "chatter", 1.5); } return true; }
  const ds = hyp(g.sx - e.x, g.sy - e.y);
  if (ds <= C.reach) { const levels = Math.max(C.levels, (Number(P.level) || 0) - (Number(w.lemurLevel?.(e.x, e.y)) || 0)); startClimb(e, e.x, e.y, g.sx, g.sy, levels, Math.min(C.max, C.base + C.perLevel * levels), "up"); return true; }
  const moved = stepTo(e, w, g.sx, g.sy, paceOf(e) * 1.15); g.stuck = moved ? 0 : g.stuck + w.dt; if (g.stuck > C.stuck) g.none = true;
  e.aggro = false; return true;
}
function descend(e, w) { const spot = w.lemurGroundSpot?.(e.x, e.y, LEMUR.climb.down, {}); const lv = Math.max(1, (Number(w.lemurLevel?.(e.x, e.y)) || 0) - (spot ? Number(w.lemurLevel?.(spot.x, spot.y)) || 0 : 0)); if (!spot) { e.lemurUp = false; return; } startClimb(e, e.x, e.y, spot.x, spot.y, lv, LEMUR.climb.fall, "down"); }
function bound(e, w, P, b) { const spot = w.lemurPerchSpot?.(w.player.x, w.player.y, (e.lemurIndex || 0) + b.ascent + 7, {}); if (!spot) return; startClimb(e, e.x, e.y, spot.x, spot.y, 0, .45, "bound"); }
// The hang-out (LEMUR.peace): it sits near her (not too near), grooming, chattering, sunning; no blow while it lasts.
function hang(e, w, b, p, d) {
  const H = LEMUR.peace, dt = w.dt; e.aggro = false; e.lemurState = "hang";
  if (d > H.near[1]) { stepTo(e, w, p.x, p.y, paceOf(e) * .7); e.lemurPose = null; return true; }
  if (d < H.near[0]) { stepTo(e, w, e.x * 2 - p.x, e.y * 2 - p.y, paceOf(e) * .6); return true; }
  const P = e.lemurPlay; if (!P || b.clock >= P.until) { const n = (Number(e.lemurPlays) || 0) + 1; e.lemurPlays = n; const mate = nearestMate(e, b, 1.6), h = hashSeed(`${e.id}:hang:${n}`) % 4;
    const kind = mate && h < 2 ? "groom" : h === 2 && w.lemurMorning?.() ? "sunbathe" : h === 3 ? "chatter" : "sit"; e.lemurPlay = { kind, until: b.clock + span(`${e.id}:hangFor:${n}`, H.every), mate: mate?.id || null };
    timedPose(e, kind, e.lemurPlay.until - b.clock); if (mate && kind === "groom") lemurFace(e, mate.x - e.x, mate.y - e.y); else lemurFace(e, p.x - e.x, p.y - e.y); }
  void dt; return true;
}
// Friendly (LEMUR.temper): it hangs out with her on any ground as on her perch (hang), following her at most `follow` tiles from home.
const FRIEND_AT = { x: 0, y: 0 };
function friendTick(e, w, b, p) {
  const home = e.lemurHome || e, F = LEMUR.temper.follow, dh = hyp(p.x - home.x, p.y - home.y), k = dh > F ? F / dh : 1;
  FRIEND_AT.x = home.x + (p.x - home.x) * k; FRIEND_AT.y = home.y + (p.y - home.y) * k;
  // its own spot in a loose ring round her on the side toward home (so the troupe sits about her, not in a heap)
  const n = Math.max(1, b.members.length), i = Math.max(0, b.members.indexOf(e)), a = Math.atan2(home.y - FRIEND_AT.y, home.x - FRIEND_AT.x) + (n > 1 ? (i / (n - 1) - .5) * 2.4 : 0), R = (LEMUR.peace.near[0] + LEMUR.peace.near[1]) / 2;
  const sx = FRIEND_AT.x + Math.cos(a) * R, sy = FRIEND_AT.y + Math.sin(a) * R;
  if (hyp(sx - e.x, sy - e.y) > .45) { e.aggro = false; e.lemurState = "hang"; stepTo(e, w, sx, sy, paceOf(e) * .75); if (e.lemurPoseT <= 0) e.lemurPose = null; return true; }
  return hang(e, w, b, FRIEND_AT, R);
}
// Skittish: it runs `flee` tiles off from where she stood (away from her, past its home), each to its own spot; there it sits up and
// chatters until the troupe comes home (mood: play).
function fleeTick(e, w, b) {
  const T = LEMUR.temper, home = e.lemurHome || e, f = b.fleeFrom; let ax = home.x - f.x, ay = home.y - f.y, m = hyp(ax, ay);
  if (m < .5) { const a = frac(`${b.id}:fleeA:${b.bouts}`) * TAU; ax = Math.cos(a); ay = Math.sin(a); m = 1; }
  ax /= m; ay /= m; const side = ((e.lemurIndex || 0) % 3) - 1, tx = home.x + ax * T.flee - ay * side * 1.1, ty = home.y + ay * T.flee + ax * side * 1.1;
  e.aggro = false; e.lemurState = "flee";
  if (hyp(tx - e.x, ty - e.y) > .4) { stepTo(e, w, tx, ty, paceOf(e) * 1.25); if (e.lemurPoseT <= 0) e.lemurPose = null; }
  else if (e.lemurPoseT <= 0) { lemurFace(e, f.x - e.x, f.y - e.y); timedPose(e, hashSeed(`${e.id}:fled:${b.bouts}`) % 2 ? "chatter" : "sit", 2); }
  return true;
}
// Brawly: it bounds to the creature and cuffs it (LEMUR.brawl), each fighter on its own beat; the game's hook deals the blow (game.ts:
// a skirmish's blow; its fall pays her nothing).
function brawlTick(e, w, b) {
  const R = LEMUR.brawl, q = foeById(w, b.brawlId); e.aggro = false; e.lemurState = "brawl"; if (!q || q.dead) return true;
  const d = hyp(q.x - e.x, q.y - e.y), reach = R.reach + (Number(q.bodyRadius) || 0);
  if (d > reach) { stepTo(e, w, q.x, q.y, paceOf(e) * 1.1); if (e.lemurPoseT <= 0) e.lemurPose = null; return true; }
  lemurFace(e, q.x - e.x, q.y - e.y);
  const at = Number(e.lemurBrawlAt) || 0; if (b.clock < at) return true;
  e.lemurBrawlAt = b.clock + R.every * (.85 + .3 * frac(`${e.id}:cuff:${Math.floor(b.clock)}`)); timedPose(e, "slap", .3);
  const n = Math.max(1, Math.round((Number(e.damage) || 4) * R.share)); if (w.lemurBrawlHit) w.lemurBrawlHit(e, q, n); else brawlHit(q, n);
  lemurPuff(e, "pop", q.x, q.y, .3, .25); return true;
}
// Harrying a world beast or a boss (LEMUR.bossMoods fight): cuffs, a nuisance never more: the troupe's blows on it stop at `cap` of its
// health, never take it under `floor`, never fell it (the game's hook takes the health and nothing else: no reward, phase or hunt step).
function harassTick(e, w, b) {
  const BM = LEMUR.bossMoods, q = foeById(w, b.bossId); e.aggro = false; e.lemurState = "harass"; if (!q || !isBossy(q)) return true;
  const d = hyp(q.x - e.x, q.y - e.y), reach = 1.2 + (Number(q.bodyRadius) || 0);
  if (d > reach) { stepTo(e, w, q.x, q.y, paceOf(e) * 1.15); if (e.lemurPoseT <= 0) e.lemurPose = null; return true; }
  lemurFace(e, q.x - e.x, q.y - e.y); const at = Number(e.lemurBrawlAt) || 0; if (b.clock < at) return true;
  e.lemurBrawlAt = b.clock + BM.every * (.85 + .3 * frac(`${e.id}:harass:${Math.floor(b.clock)}`)); timedPose(e, "slap", .3); lemurPuff(e, "pop", q.x, q.y, .3, .25);
  const max = Math.max(0, Number(q.maxHp) || 0), n = Math.max(1, Math.round((Number(e.damage) || 4) * BM.share)), room = Math.min(BM.cap * max - b.bossDealt, (Number(q.hp) || 0) - BM.floor * max);
  if (room >= 1) { const k = Math.min(n, Math.floor(room)); b.bossDealt += k; if (w.lemurBossHit) w.lemurBossHit(e, q, k); else { q.hp -= k; q.hitFlash = .18; } }
  return true;
}
// The blow with no game to deal it (the harness): as a skirmish's (its fall: no reward).
export function brawlHit(q, n) { if (!q || q.dead) return; q.hp -= n; q.hitFlash = .18; if (q.hp <= 0) { q.hp = 0; q.dead = true; q.noRewards = true; q.rewarded = true; } }
function nearestMate(e, b, r) { let best = null, bd = r; for (const m of b.members) { if (m === e || m.dead || m.lemurState === "perch") continue; const d = hyp(m.x - e.x, m.y - e.y); if (d < bd) { bd = d; best = m; } } return best; }
// Play (idle, lost interest, or a playful troupe): chase a mate, sit, groom, sun, hug its tail, or wander, near home.
function playTick(e, w, b, dt) {
  const PL = LEMUR.play, home = e.lemurHome || { x: e.x, y: e.y }; e.lemurState = "play";
  if (hyp(home.x - e.x, home.y - e.y) > PL.range + 1.5) { stepTo(e, w, home.x, home.y, paceOf(e)); if (e.lemurPoseT <= 0) e.lemurPose = null; return; }
  let P = e.lemurPlay;
  if (!P || b.clock >= P.until) { const n = (Number(e.lemurPlays) || 0) + 1; e.lemurPlays = n; const h = hashSeed(`${e.id}:play:${n}`) % 100, mate = nearestMate(e, b, 4);
    const kind = mate && h < 35 ? "chase" : h < 55 ? "sit" : mate && h < 72 ? "groom" : h < 82 ? (w.lemurMorning?.() ? "sunbathe" : "hug") : "wander";
    const a = frac(`${e.id}:wander:${n}`) * TAU, r = PL.range * frac(`${e.id}:wanderR:${n}`);
    P = e.lemurPlay = { kind, until: b.clock + span(`${e.id}:playFor:${n}`, PL.every), mate: mate?.id || null, x: home.x + Math.cos(a) * r, y: home.y + Math.sin(a) * r };
    if (kind === "sit" || kind === "sunbathe" || kind === "hug") timedPose(e, kind, P.until - b.clock); else if (e.lemurPoseT <= 0) e.lemurPose = null; }
  if (P.kind === "chase" || P.kind === "groom") { const m = byId(w, P.mate); if (!m || m.dead) { P.until = 0; return; } const dm = hyp(m.x - e.x, m.y - e.y);
    if (dm > (P.kind === "groom" ? .8 : .6)) stepTo(e, w, m.x, m.y, paceOf(e) * (P.kind === "chase" ? PL.chase : PL.wander)); else if (P.kind === "groom" && e.lemurPose !== "groom") { lemurFace(e, m.x - e.x, m.y - e.y); timedPose(e, "groom", Math.max(.5, P.until - b.clock)); } else if (P.kind === "chase") P.until = 0; }
  else if (P.kind === "wander") { if (hyp(P.x - e.x, P.y - e.y) > .3) stepTo(e, w, P.x, P.y, paceOf(e) * PL.wander); }
  void dt;
}
// A berry or water run (LEMUR.fruit, LEMUR.water): to the tree's foot or the shore, a pick or a gulp, and back to the fight.
function startRun(e, s, w, b, d) {
  if (e.lemurAmmo || e.lemurLent?.part === "arms" || e.lemurUp || waitsBurst(b, e) || b.runners >= LEMUR.fruit.runners || d < LEMUR.fruit.near) return false;
  if ((Number(e.lemurNextRun) || 0) > b.clock) return false;
  const n = (Number(e.lemurTries) || 0) + 1, F = LEMUR.fruit, Wt = LEMUR.water; e.lemurTries = n; // every look round counts (a fresh roll each time)
  e.lemurNextRun = b.clock + span(`${e.id}:runGap:${n}`, F.gap);
  const roll = hashSeed(`${e.id}:run:${n}`) % 100;
  if (roll < Wt.chance) { const sh = w.lemurShore?.(e.x, e.y, Wt.range, {}); if (sh) { e.lemurRuns = n; e.lemurState = "drink"; e.lemurGoal = { x: sh.x, y: sh.y, wx: sh.wx, wy: sh.wy, t: 0, stuck: 0 }; return true; } }
  if (roll < Wt.chance + F.chance) { const tr = nearestTree(w, e.x, e.y, F.tree); if (tr) { e.lemurRuns = n; e.lemurState = "forage"; e.lemurGoal = { x: tr.fx, y: tr.fy, wx: tr.x, wy: tr.y, t: 0, stuck: 0 }; return true; } }
  return false;
}
function nearestTree(w, x, y, r) { const list = w.lemurTrees?.(); if (!list) return null; let best = null, bd = r; for (const t of list) { const d = hyp(t.x - x, t.y - y); if (d < bd) { bd = d; best = t; } } return best; }
function runTick(e, w, b, p, d) {
  const g = e.lemurGoal; if (!g) { e.lemurState = ""; return false; }
  e.aggro = true; const dg = hyp(g.x - e.x, g.y - e.y);
  if (dg > .45 && g.t <= 0) { const moved = stepTo(e, w, g.x, g.y, paceOf(e) * 1.1); g.stuck = moved ? 0 : g.stuck + w.dt; if (g.stuck > 2) { e.lemurState = ""; e.lemurGoal = null; } if (e.lemurPoseT <= 0) e.lemurPose = null; return true; }
  const drink = e.lemurState === "drink", T = drink ? LEMUR.water.gulp : LEMUR.fruit.pick;
  if (g.t <= 0) { lemurFace(e, g.wx - e.x, g.wy - e.y); timedPose(e, drink ? "gulp" : "pick", T); if (drink) lemurPuff(e, "ripple", g.wx, g.wy, .4, T); else lemurPuff(e, "rustle", g.wx, g.wy, .55, T); }
  g.t += w.dt; if (g.t < T) return true;
  e.lemurAmmo = drink ? "water" : "fruit"; e.lemurAmmoN = drink ? 1 : LEMUR.fruit.ammo; e.lemurState = ""; e.lemurGoal = null; void b; void p; void d; return false;
}

// ---------------------------------------------------------------- where it goes between moves (the pack brain's brainVector)
// Bounding round her: close in to slap and pounce; carrying fruit or water (or a playful prankster), it keeps throwing range; kept off
// its mates; a mate winding up gets a little room.
export function lemurVector(e, w) {
  const p = w.player, b = boardOf(e), dx = p.x - e.x, dy = p.y - e.y, d = hyp(dx, dy) || 1, ux = dx / d, uy = dy / d, side = (hashSeed(`${e.id}:side`) % 2 ? 1 : -1);
  const ranged = !!e.lemurAmmo || e.lemurSnow || (b && b.mood === "prank") || e.lemurLegs === 0, [near, far] = e.lemurAmmo === "water" ? LEMUR.water.band : ranged ? LEMUR.fruit.band : e.lemurLegs === 4 ? LEMUR.limbs.band : LEMUR.slap.band;
  const radial = d > far ? 1 : d < near ? -1 : 0, strafe = .75;
  let vx = ux * radial + -uy * side * strafe, vy = uy * radial + ux * side * strafe;
  if (b) for (const m of b.members) { if (m === e || m.dead) continue; const ox = e.x - m.x, oy = e.y - m.y, od = hyp(ox, oy); if (od < LEMUR.troupe.apart && od > 1e-6) { const k = (LEMUR.troupe.apart - od) / LEMUR.troupe.apart * LEMUR.troupe.push; vx += ox / od * k; vy += oy / od * k; } }
  lemurFace(e, dx, dy);
  return { x: vx, y: vy, speed: (radial === 0 ? .7 : 1) * limbPace(e) };
}

// ---------------------------------------------------------------- what it may start (the pack brain's attackReady)
// Its own moves only: what each needs (ammo, snow, a slope, the morning by a tree), the limbs it has, the troupe's two at a time, a
// playful troupe's prankster only throwing, nothing while it catches; never from a hiding tree (the board drops it).
export function lemurCan(e, s, w, id) {
  const A = A_(id); if (!A) return false;
  if (A.scheduled) return false;
  if (e.lemurCatch > 0 || e.lemurClimb || e.lemurState === "perch" || e.lemurState === "hang") return false;
  const b = boardOf(e); if (b && b.windups >= LEMUR.troupe.maxWindups) return false;
  if (b && (b.mood === "prank" || b.mood === "play" || b.mood === "idle") && !A.tags.includes("ranged")) return false;
  if (b?.peace && w.lemurPerch?.()?.on) return false;
  if (b?.pileWant && e.lemurUp) return false; // the troupe is gathering for a pile-on
  if (waitsBurst(b, e) || e.lemurApart) return false; // its turn in a Puppet Burst cascade is coming (or it is in pieces)
  if (inVolley(b, e) || e.lemurTailOff) { if (id === "lemurTailSpear" || inVolley(b, e)) return false; } // in a volley's line; its tail off
  if (id === "lemurTailSpear" && (!whole(e) || (b && (b.cascade || b.volley || b.mood !== "fight" || tailsUp(b) >= LEMUR.tail.solo)))) return false; // a whole lemur, in a fight, one tail of the troupe's in the air
  if (e.lemurAmmo === "water" && (id === "lemurSlap" || id === "lemurPounce")) return false; // a mouthful of water: it sprays first
  if (id === "lemurLimbThrow" && (e.lemurLent || e.lemurBorrowed || e.lemurLimbFly?.on || e.lemurArms !== 2 || e.lemurLegs !== 2)) return false;
  const arms = Number(e.lemurArms ?? 2), legs = Number(e.lemurLegs ?? 2), p = w.player;
  if (e.farBelow && !A.tags.includes("ranged")) return false; // she is far above: only a throw reaches
  if (id === "lemurSlap" || id === "lemurFruit" || id === "lemurSnowball" || id === "lemurLeaves" || id === "lemurBoulder") { if (arms === 0) return false; }
  if (id === "lemurPounce") { if (legs === 0) return false; const reach = legs === 4 ? LEMUR.limbs.pounce : LEMUR.pounce.range; if (hyp(p.x - e.x, p.y - e.y) > reach) return false; }
  if (A.needs === "fruit") return e.lemurAmmo === "fruit" && e.lemurAmmoN > 0;
  if (A.needs === "water") return e.lemurAmmo === "water";
  if (A.needs === "snow") return snowy(e, w);
  if (A.needs === "slope") return snowy(e, w) && sloped(e, w) && (!b || b.clock >= b.boulderAt) && !(e.lemurFx?.ball?.on);
  if (A.needs === "leaves") return !!w.lemurMorning?.() && !!nearestTree(w, e.x, e.y, LEMUR.leaves.tree);
  return true;
}
const snowy = (e, w) => w.lemurSnow ? !!w.lemurSnow(e.x, e.y) : !!e.lemurSnow;
const sloped = (e, w) => !!e.lemurMountain || (!!w.lemurLevel && (Number(w.lemurLevel(e.x, e.y)) || 0) - (Number(w.lemurLevel(w.player.x, w.player.y)) || 0) >= LEMUR.boulder.slope);
// Between moves: its turn toward her (the pack brain moves it). True when the frame is spent (never: it always may move).
export function lemurTurn(e, s, w, p) { if (!s.attack && w.dt > 0) turnTo(e, p.x, p.y, w.dt); return false; }

// ---------------------------------------------------------------- the moves
const lead = (w, p, sec, max) => { const v = w.playerVelocity || { x: 0, y: 0 }, lx = Math.max(-max, Math.min(max, (Number(v.x) || 0) * sec)), ly = Math.max(-max, Math.min(max, (Number(v.y) || 0) * sec)); return { x: p.x + lx, y: p.y + ly }; };
function windK(s, id) { const tot = Number(s.windupTotal) || A_(id).windup; return 1 - Math.max(0, s.t) / Math.max(.01, tot); }
const aimOf = (s) => s.data.aim || { x: 1, y: 0 };
export const LEMUR_START = {
  lemurSlap(e, s, w) { const d = s.data, four = e.lemurArms === 4; s.windupTotal = s.t; d.arc = four ? LEMUR.limbs.slapArc : LEMUR.slap.arc; lemurFace(e, d.aim.x, d.aim.y);
    s.tele = { type: "arc", aim: d.aim, radius: LEMUR.slap.radius, arc: d.arc }; pose(e, "slapWind", 0); },
  lemurPounce(e, s, w) { const d = s.data, P = LEMUR.pounce, reach = e.lemurLegs === 4 ? LEMUR.limbs.pounce : P.range; s.windupTotal = s.t;
    let t = lead(w, w.player, P.lead, P.leadMax); const dx = t.x - e.x, dy = t.y - e.y, m = hyp(dx, dy); if (m > reach) t = { x: e.x + dx / m * reach, y: e.y + dy / m * reach }; if (!open(w, t.x, t.y)) t = { x: w.player.x, y: w.player.y };
    d.spot = t; d.from = { x: e.x, y: e.y }; d.k = 0; d.hit = false; lemurFace(e, t.x - e.x, t.y - e.y); s.tele = { type: "circle", x: t.x, y: t.y, radius: P.r }; pose(e, "pounceWind", 0); },
  lemurFruit(e, s, w) { const d = s.data, F = LEMUR.fruit, n = e.lemurArms === 4 ? LEMUR.limbs.volley : LEMUR.limbs.pair, sp = n > 2 ? F.wideSpread : F.spread; s.windupTotal = s.t; d.n = n; d.aims = [];
    const base = Math.atan2(d.aim.y, d.aim.x); for (let i = 0; i < n; i++) { const a = base + (i - (n - 1) / 2) * (n > 1 ? sp / (n - 1) * (n > 2 ? 1 : 1) : 0), ax = Math.cos(a), ay = Math.sin(a), len = Math.min(F.speed * F.life, ray(w, e, { x: ax, y: ay }, F.speed * F.life)); d.aims.push({ x: ax, y: ay }); laneTell(e, "lane", e.x, e.y, ax, ay, len, F.r, s.t); } // each berry's flight, as wide as the berry
    lemurFace(e, d.aim.x, d.aim.y); pose(e, n > 2 ? "volleyWind" : "throwWind", 0); },
  lemurLeaves(e, s, w) { const d = s.data, L = LEMUR.leaves; s.windupTotal = s.t; fanTell(e, "cone", e.x, e.y, d.aim.x, d.aim.y, L.speed * L.life * .85, L.cone, s.t); lemurFace(e, d.aim.x, d.aim.y); pose(e, "leafWind", 0); lemurPuff(e, "rustle", e.x, e.y - .3, .5, s.t); },
  lemurSnowball(e, s, w) { const d = s.data, S = LEMUR.snowball; s.windupTotal = s.t; let t = lead(w, w.player, S.lead, S.leadMax); if (!open(w, t.x, t.y)) t = { x: w.player.x, y: w.player.y }; d.spot = t;
    tell(e, "snow", t.x, t.y, { r: S.r, warn: s.t + S.flight }); lemurFace(e, t.x - e.x, t.y - e.y); pose(e, "snowPack", 0); },
  lemurBoulder(e, s, w) { const d = s.data, BL = LEMUR.boulder, F = lemurPools(e), b = boardOf(e); s.windupTotal = s.t; const len = Math.max(2, Math.min(BL.length, ray(w, e, d.aim, BL.length)));
    d.len = len; laneTell(e, "ball", e.x, e.y, d.aim.x, d.aim.y, len, BL.r1, s.t); lemurFace(e, d.aim.x, d.aim.y); // its path, as wide as the grown ball
    Object.assign(F.ball, { on: true, rolling: false, x: e.x + d.aim.x * .55, y: e.y + d.aim.y * .55, ax: d.aim.x, ay: d.aim.y, r: BL.r0, speed: BL.speed, run: 0, len: len - .55, dmg: lemurDmg(e, "lemurBoulder"), hit: false, spin: 0 }); if (b) b.boulderAt = b.clock + BL.gap; pose(e, "snowPack", 0); },
  lemurSpray(e, s, w) { const d = s.data, Wt = LEMUR.water; s.windupTotal = s.t; fanTell(e, "spray", e.x, e.y, d.aim.x, d.aim.y, Wt.reach, Wt.cone, s.t); lemurFace(e, d.aim.x, d.aim.y); pose(e, "sprayWind", 0); }, // a push, no harm: the pale waves
  lemurDrop(e, s, w) { const d = s.data, D = LEMUR.drop, p = w.player; s.windupTotal = s.t; d.spot = { x: p.x, y: p.y }; d.from = { x: e.x, y: e.y }; e.hidden = false; e.untargetable = true; e.lemurState = "";
    tell(e, "drop", p.x, p.y, { r: D.r, warn: s.t }); lemurPuff(e, "rustle", e.x, e.y, .7, s.t); w.say?.(LEMUR.text.drop); pose(e, "fall", 0); e.lemurAir = D.air / Math.max(.4, e.scale || 1); },
  lemurPile(e, s, w) { const d = s.data, b = boardOf(e), spot = b?.pileSpot || { x: w.player.x, y: w.player.y }, i = (e.lemurIndex || 0), a = i * 2.1; s.windupTotal = s.t;
    d.spot = { x: spot.x + Math.cos(a) * .25, y: spot.y + Math.sin(a) * .25 }; d.from = { x: e.x, y: e.y }; d.hit = false; if (i === (b?.members.find((m) => m.pack?.attack === "lemurPile")?.lemurIndex ?? i)) tell(e, "pile", spot.x, spot.y, { r: LEMUR.pile.r, warn: s.t + LEMUR.pounce.flight });
    lemurFace(e, spot.x - e.x, spot.y - e.y); pose(e, "pileWind", 0); },
  lemurLimbThrow(e, s, w) { const d = s.data, TH = LEMUR.throw; s.windupTotal = s.t; e.lemurThrows = (Number(e.lemurThrows) || 0) + 1; d.part = hashSeed(`${e.id}:throwPart:${e.lemurThrows}`) % 2 ? "legs" : "arms";
    let t = lead(w, w.player, TH.lead, TH.leadMax); const dx = t.x - e.x, dy = t.y - e.y, m = hyp(dx, dy) || 1; if (m > TH.reach) t = { x: e.x + dx / m * TH.reach, y: e.y + dy / m * TH.reach }; d.spot = t;
    const len = hyp(t.x - e.x, t.y - e.y); laneTell(e, "throw", e.x, e.y, (t.x - e.x) / (len || 1), (t.y - e.y) / (len || 1), len, TH.r, s.t); mark(e, "toss", { x: e.x, y: e.y, x2: t.x, y2: t.y, total: 0 }); // the limbs' flight, as wide as they strike
    lemurFace(e, t.x - e.x, t.y - e.y); pose(e, d.part === "arms" ? "shrug" : "detach", 0); },
  lemurBurst(e, s, w) { s.windupTotal = s.t; tell(e, "burst", e.x, e.y, { r: LEMUR.burst.pop, warn: s.t }); lemurFace(e, w.player.x - e.x, w.player.y - e.y); pose(e, "burstWind", 0); },
  lemurTailSpear(e, s, w) { const d = s.data, T = LEMUR.tail; s.windupTotal = s.t; let t = lead(w, w.player, T.lead, T.leadMax); let ax = t.x - e.x, ay = t.y - e.y; const m = hyp(ax, ay) || 1; ax /= m; ay /= m; d.ax = ax; d.ay = ay;
    laneTell(e, "spear", e.x, e.y, ax, ay, Math.max(.5, ray(w, { x: e.x, y: e.y }, { x: ax, y: ay }, T.reach)), T.r, s.t); lemurFace(e, ax, ay); holdTail(e, e, ax, ay); /* its flight, as wide as the spear strikes */ lemurPuff(e, "pop", e.x - ax * .3, e.y - ay * .3, .25, .25); pose(e, "throwWind", 0); w.say?.(LEMUR.text.tailSpear); },
  lemurTailVolley(e, s, w) { s.windupTotal = s.t; s.data.i = 0; s.data.at = 0; lemurFace(e, w.player.x - e.x, w.player.y - e.y); pose(e, "throwWind", 0); s.tele = null; },
  lemurToss(e, s, w) { const d = s.data, to = byId(w, e.lemurTossTo); s.windupTotal = s.t; d.to = e.lemurTossTo; d.part = e.lemurTossPart || "arms"; e.lemurTosses = (Number(e.lemurTosses) || 0) + 1;
    if (to) { lemurFace(e, to.x - e.x, to.y - e.y); mark(e, "toss", { x: e.x, y: e.y, x2: to.x, y2: to.y, total: 0 }); } pose(e, d.part === "arms" ? "shrug" : "detach", 0); s.tele = null; },
};
// Every move's wind-up is held to the world-beast floor (beast-tells.ts beastWindup) before it starts (its pace already in s.t).
for (const [id, start] of Object.entries(LEMUR_START)) LEMUR_START[id] = (e, s, w, a) => { s.t = beastWindup(s.t); return start(e, s, w, a); };
// Every move it starts itself counts toward the troupe's wind-ups this frame (LEMUR.troupe.maxWindups), so two never become three.
for (const [id, start] of Object.entries(LEMUR_START)) if (!A_(id).scheduled) LEMUR_START[id] = (e, s, w, a) => { const b = boardOf(e); if (b) b.windups++; return start(e, s, w, a); };
export const LEMUR_RUN = {
  lemurSlap(e, s, w) { const d = s.data, A = A_("lemurSlap");
    if (s.phase === "windup") { pose(e, "slapWind", windK(s, "lemurSlap")); if (s.t <= 0) { s.tele = null; pose(e, "slap", 0); toPhase(s, "active", A.active); } return; }
    if (s.phase === "active") { pose(e, "slap", 1 - s.t / A.active); if (!d.hit) { d.hit = true; const p = w.player; if (inArc(e, p.x, p.y, d.aim.x, d.aim.y, LEMUR.slap.radius + .2, d.arc) && (!w.los || w.los(e, p))) hurt(e, w, lemurDmg(e, "lemurSlap", e.lemurArms === 4 ? LEMUR.limbs.slapMul : 1), "lemurSlap"); }
      if (s.t <= 0) toPhase(s, "recover", A.recover); return; }
    pose(e, "slap", 1); },
  lemurPounce(e, s, w) { const d = s.data, A = A_("lemurPounce"), P = LEMUR.pounce;
    if (s.phase === "windup") { pose(e, "pounceWind", windK(s, "lemurPounce")); if (s.t <= 0) { s.tele = null; d.lx = e.x; d.ly = e.y; toPhase(s, "active", P.flight); } return; }
    if (s.phase === "active") { d.k = Math.min(1, 1 - s.t / P.flight); const tx = d.from.x + (d.spot.x - d.from.x) * d.k, ty = d.from.y + (d.spot.y - d.from.y) * d.k;
      if (!d.stopped) { const mx = tx - e.x, my = ty - e.y; if (hyp(mx, my) > 1e-6 && !w.move(e, mx, my)) d.stopped = true; }
      e.lemurAir = Math.sin(d.k * Math.PI) * P.air * (e.lemurLegs === 4 ? 1.3 : 1) / Math.max(.4, e.scale || 1); pose(e, "pounce", d.k);
      if (d.k >= 1 || d.stopped) { e.lemurAir = 0; lemurPuff(e, "dust", e.x, e.y, .45, .35); const p = w.player;
        if (!d.hit && hyp(p.x - d.spot.x, p.y - d.spot.y) <= P.r + .15 && hyp(p.x - e.x, p.y - e.y) <= P.r + .9) { d.hit = true; hurt(e, w, lemurDmg(e, "lemurPounce", e.lemurLegs === 4 ? LEMUR.limbs.pounceMul : 1), "lemurPounce"); }
        timedPose(e, "land", A.recover); toPhase(s, "recover", A.recover); } return; }
  },
  lemurFruit(e, s, w) { const d = s.data, A = A_("lemurFruit"), F = LEMUR.fruit, four = d.n > 2;
    if (s.phase === "windup") { pose(e, four ? "volleyWind" : "throwWind", windK(s, "lemurFruit")); if (s.t <= 0) { clearMarks(e); const P = lemurPools(e), dmg = lemurDmg(e, "lemurFruit");
        for (let i = 0; i < d.n; i++) { const q = take(P.shots); if (!q) break; Object.assign(q, { on: true, kind: "berry", x: e.x + d.aims[i].x * .35, y: e.y + d.aims[i].y * .35, vx: d.aims[i].x * F.speed, vy: d.aims[i].y * F.speed, r: F.r, life: F.life, total: F.life, dmg, src: "lemurFruit", seed: i }); }
        e.lemurAmmoN = Math.max(0, (Number(e.lemurAmmoN) || 0) - 1); if (e.lemurAmmoN <= 0) e.lemurAmmo = ""; toPhase(s, "active", A.active); } return; }
    if (s.phase === "active") { pose(e, four ? "volley" : "throw", 1 - s.t / A.active); if (s.t <= 0) toPhase(s, "recover", A.recover); return; }
  },
  lemurLeaves(e, s, w) { const d = s.data, A = A_("lemurLeaves"), L = LEMUR.leaves;
    if (s.phase === "windup") { pose(e, "leafWind", windK(s, "lemurLeaves")); if (s.t <= 0) { clearMarks(e); const P = lemurPools(e), dmg = lemurDmg(e, "lemurLeaves"), base = Math.atan2(d.aim.y, d.aim.x);
        for (let i = 0; i < L.count; i++) { const q = take(P.shots); if (!q) break; const a = base + (i / (L.count - 1) - .5) * L.cone * DEG; Object.assign(q, { on: true, kind: "leaf", x: e.x + Math.cos(a) * .3, y: e.y + Math.sin(a) * .3, vx: Math.cos(a) * L.speed, vy: Math.sin(a) * L.speed, r: L.r, life: L.life, total: L.life, dmg, src: "lemurLeaves", seed: i * 1.7 }); }
        toPhase(s, "active", A.active); } return; }
    if (s.phase === "active") { pose(e, "leaf", 1 - s.t / A.active); if (s.t <= 0) toPhase(s, "recover", A.recover); }
  },
  lemurSnowball(e, s, w) { const d = s.data, A = A_("lemurSnowball"), S = LEMUR.snowball;
    if (s.phase === "windup") { pose(e, "snowPack", windK(s, "lemurSnowball")); if (s.t <= 0) { const q = take(lemurPools(e).lobs); if (q) Object.assign(q, { on: true, x0: e.x, y0: e.y, x1: d.spot.x, y1: d.spot.y, t: 0, flight: S.flight, arc: S.arc, r: S.r, dmg: lemurDmg(e, "lemurSnowball") }); toPhase(s, "active", A.active); } return; }
    if (s.phase === "active") { pose(e, "throw", Math.min(1, (A.active - s.t) / .3)); if (s.t <= 0) { clearMarks(e); toPhase(s, "recover", A.recover); } }
  },
  lemurBoulder(e, s, w) { const d = s.data, A = A_("lemurBoulder"), BL = LEMUR.boulder, ball = lemurPools(e).ball;
    if (s.phase === "windup") { const k = windK(s, "lemurBoulder"); ball.r = BL.r0 + (BL.r1 - BL.r0) * k; ball.spin += w.dt * 4; ball.x = e.x + d.aim.x * (.35 + ball.r); ball.y = e.y + d.aim.y * (.35 + ball.r); pose(e, k < .8 ? "snowPack" : "boulderPush", k < .8 ? (k * 5) % 1 : (k - .8) / .2);
      if (s.t <= 0) { ball.rolling = true; ball.len = Math.max(.5, d.len - .35 - ball.r); clearMarks(e); laneTell(e, "roll", ball.x, ball.y, d.aim.x, d.aim.y, ball.len, ball.r, 0); toPhase(s, "active", A.active); } return; } // rolling: its path, struck
    if (s.phase === "active") { pose(e, "boulderPush", 1); if (!ball.on || s.t <= 0) toPhase(s, "recover", A.recover); }
  },
  lemurSpray(e, s, w) { const d = s.data, A = A_("lemurSpray"), Wt = LEMUR.water, F = lemurPools(e);
    if (s.phase === "windup") { pose(e, "sprayWind", windK(s, "lemurSpray")); if (s.t <= 0) { clearMarks(e); F.spray.on = true; F.spray.ax = d.aim.x; F.spray.ay = d.aim.y; F.spray.t = 0; F.spray.total = Wt.time; e.lemurAmmo = ""; e.lemurAmmoN = 0; toPhase(s, "active", A.active); } return; }
    if (s.phase === "active") { pose(e, "spray", 1 - s.t / A.active); F.spray.t += w.dt; const p = w.player;
      if (inArc(e, p.x, p.y, d.aim.x, d.aim.y, Wt.reach, Wt.cone + 8) && (!w.los || w.los(e, p))) { w.push?.(e, Wt.push * w.dt / Wt.time, Wt.reach + .6); if (Wt.share > 0 && !d.hit) { d.hit = true; hurt(e, w, lemurDmg(e, "lemurSpray", Wt.share), "lemurSpray"); } d.wet = true; }
      if (s.t <= 0) { F.spray.on = false; toPhase(s, "recover", A.recover); } return; }
  },
  lemurDrop(e, s, w) { const d = s.data, A = A_("lemurDrop"), D = LEMUR.drop, sc = Math.max(.4, e.scale || 1);
    if (s.phase === "windup") { const k = windK(s, "lemurDrop"), q = Math.min(1, k * 1.6); e.x = d.from.x + (d.spot.x - d.from.x) * q; e.y = d.from.y + (d.spot.y - d.from.y) * q; e.lemurAir = D.air / sc; pose(e, "fall", 0); if (s.t <= 0) toPhase(s, "active", A.active); return; }
    if (s.phase === "active") { const k = 1 - Math.max(0, s.t) / A.active; e.lemurAir = D.air * (1 - k) * (1 - k) / sc; pose(e, "fall", k);
      if (s.t <= 0) { e.x = d.spot.x; e.y = d.spot.y; e.lemurAir = 0; e.untargetable = false; clearMarks(e); lemurPuff(e, "dust", e.x, e.y, .55, .4); lemurPuff(e, "leaves", e.x, e.y, .6, .6); const p = w.player;
        if (hyp(p.x - d.spot.x, p.y - d.spot.y) <= D.r + .15) hurt(e, w, lemurDmg(e, "lemurDrop"), "lemurDrop"); e.lemurPerch = null; timedPose(e, "land", A.recover); toPhase(s, "recover", A.recover); } return; }
  },
  lemurPile(e, s, w) { const d = s.data, A = A_("lemurPile"), P = LEMUR.pounce;
    if (s.phase === "windup") { pose(e, "pileWind", windK(s, "lemurPile")); if (s.t <= 0) toPhase(s, "active", P.flight); return; }
    if (s.phase === "active") { const k = Math.min(1, 1 - s.t / P.flight), tx = d.from.x + (d.spot.x - d.from.x) * k, ty = d.from.y + (d.spot.y - d.from.y) * k;
      if (!d.stopped) { const mx = tx - e.x, my = ty - e.y; if (hyp(mx, my) > 1e-6 && !w.move(e, mx, my)) d.stopped = true; }
      e.lemurAir = Math.sin(k * Math.PI) * P.air / Math.max(.4, e.scale || 1); pose(e, "pounce", k);
      if (k >= 1 || d.stopped) { e.lemurAir = 0; clearMarks(e); const p = w.player, b = boardOf(e); if (!d.hit && hyp(p.x - d.spot.x, p.y - d.spot.y) <= LEMUR.pile.r + .2) { d.hit = true; hurt(e, w, lemurDmg(e, "lemurPile"), "lemurPile"); } void b; timedPose(e, "land", A.recover); toPhase(s, "recover", A.recover); } return; }
  },
  lemurTailSpear(e, s, w) { const d = s.data, A = A_("lemurTailSpear"), T = LEMUR.tail, q = lemurPools(e).spear;
    if (s.phase === "windup") { const k = windK(s, "lemurTailSpear"); pose(e, "throwWind", k); if (q.on && q.stage === "hold") { q.x = e.x - d.ax * (.18 + .2 * k); q.y = e.y - d.ay * (.18 + .2 * k); q.az = .35 + .25 * k; } // reared back, the spear raised
      if (s.t <= 0) { clearMarks(e); if (q.on && q.stage === "hold") throwTail(e, q, w, d.ax, d.ay, lemurDmg(e, "lemurTailSpear"), lemurDmg(e, "lemurTailSpear", T.backShare), false); pose(e, "throw", 0); toPhase(s, "active", A.active); } return; }
    if (s.phase === "active") { pose(e, "throw", 1 - s.t / A.active); if (s.t <= 0) toPhase(s, "recover", A.recover); }
  },
  // The volley's thrower: the line forms through the wind-up; then every `gap` s it plucks the next tail (its aim line flashed `flash`
  // s before) and fires it, fanned a little either side of where she will be.
  lemurTailVolley(e, s, w) { const d = s.data, A = A_("lemurTailVolley"), V = LEMUR.tailVolley, b = boardOf(e), vo = b?.volley;
    if (!vo || vo.thrower !== e.id) { if (s.phase !== "recover") { clearMarks(e); toPhase(s, "recover", A.recover); } return; }
    if (s.phase === "windup") { pose(e, "throwWind", windK(s, "lemurTailVolley") * .5); lemurFace(e, w.player.x - e.x, w.player.y - e.y);
      if (s.t <= 0) { d.wait = (Number(d.wait) || 0) + w.dt; if (!rowFormed(b, w, e) && d.wait < V.formMore) return; toPhase(s, "active", A.active); d.at = 0; } return; } // the row in place (or `formMore` s more at most)
    if (s.phase !== "active") return; d.at += w.dt;
    const i = vo.i, n = b.volleyIds.length, mate = i < n ? byId(w, b.volleyIds[i]) : i === n ? e : null; // its own tail last (Tim, 2026-12-17)
    if (!mate || mate.dead || (mate === e && i === n && e.lemurTailOff && !(e.lemurFx?.spear?.stage === "hold"))) { if (i <= n) { vo.i++; return; } if (d.at > i * V.gap + .3) { clearMarks(e); toPhase(s, "recover", A.recover); } return; }
    const fireAt = i * V.gap + V.flash;
    if (vo.plucked <= i && d.at >= fireAt - V.flash) { vo.plucked = i + 1; const t = lead(w, w.player, V.lead, LEMUR.tail.leadMax), fan = (i % 2 ? 1 : -1) * Math.min(i, 2) * .5 * V.fan * DEG, a = Math.atan2(t.y - e.y, t.x - e.x) + fan, ax = Math.cos(a), ay = Math.sin(a);
      clearMarks(e); laneTell(e, "spear", e.x, e.y, ax, ay, Math.max(.5, ray(w, { x: e.x, y: e.y }, { x: ax, y: ay }, LEMUR.tail.reach)), LEMUR.tail.r, V.flash);
      holdTail(mate, e, ax, ay); timedPose(mate, "stagger", .25); lemurPuff(mate, "pop", mate.x, mate.y, .25, .25); pose(e, "throwWind", 1); lemurFace(e, ax, ay); }
    if (d.at >= fireAt) { const q = mate.lemurFx?.spear; if (q?.on && q.stage === "hold") throwTail(mate, q, w, q.ax, q.ay, lemurDmg(e, "lemurTailVolley"), lemurDmg(e, "lemurTailSpear", LEMUR.tail.backShare), true); clearMarks(e); pose(e, "throw", 0); vo.i++; }
  },
  lemurLimbThrow(e, s, w) { const d = s.data, A = A_("lemurLimbThrow");
    if (s.phase === "windup") { pose(e, d.part === "arms" ? "shrug" : "detach", windK(s, "lemurLimbThrow"));
      if (s.t <= 0) { clearMarks(e); e.lemurLent = { to: null, part: d.part }; e.lemurThrown = true; if (d.part === "arms") e.lemurArms = 0; else e.lemurLegs = 0; flyTo(e, e, { x: d.spot.x, y: d.spot.y, id: null }, "throw", d.part); lemurPuff(e, "pop", e.x, e.y, .35, .3); w.say?.(LEMUR.text.throwLimbs); pose(e, d.part === "arms" ? "shrug" : "toss", 0); toPhase(s, "active", A.active); } return; }
    if (s.phase === "active") { pose(e, d.part === "arms" ? "shrug" : "toss", 1 - s.t / A.active); if (s.t <= 0) toPhase(s, "recover", A.recover); }
  },
  lemurBurst(e, s, w) { const d = s.data, A = A_("lemurBurst"), B = LEMUR.burst;
    if (s.phase === "windup") { pose(e, "burstWind", windK(s, "lemurBurst"));
      if (s.t <= 0) { clearMarks(e); const P = lemurPools(e).pieces, p = w.player, aim = Math.atan2(p.y - e.y, p.x - e.x), n = P.length, dmg = lemurDmg(e, "lemurBurst", B.pieceShare), at = hashSeed(`${e.id}:burstAt:${s.seq}`) % n;
        for (let i = 0; i < n; i++) { const q = P[i], j = (i - at + n) % n, a = aim + j * Math.PI * 2 / n + (j ? ((hashSeed(`${e.id}:burst:${s.seq}:${i}`) % 100) / 100 - .5) * .5 : 0);
          q.on = true; q.stage = "out"; q.t = 0; q.ax = Math.cos(a); q.ay = Math.sin(a); q.dist = j ? span(`${e.id}:burstD:${s.seq}:${i}`, B.out) : Math.min(B.out[1], Math.max(B.out[0], hyp(p.x - e.x, p.y - e.y) + .4));
          q.dx = q.dy = q.z = q.lf = q.lr = q.lu = q.spin = q.s0 = 0; q.hitOut = q.hitBack = false; q.dmg = dmg; }
        const F = lemurPools(e); F.burstHit = 0; // one blow on the way out (the pop or the first piece), one on the way back: never the whole spray at once
        e.lemurApart = true; e.untargetable = true; mark(e, "ring", { x: e.x, y: e.y, r: .45, total: 0, reform: 1 }); lemurPuff(e, "burst", e.x, e.y, B.pop, .45); w.shake?.(.05, .12);
        if (p.hp > 0 && hyp(p.x - e.x, p.y - e.y) <= B.pop + .15 && hurt(e, w, lemurDmg(e, "lemurBurst", B.popShare), "lemurBurst")) F.burstHit |= 1;
        pose(e, null, 0); toPhase(s, "active", A.active); } return; }
    if (s.phase === "active") { if (!e.lemurApart || s.t <= 0) { const dazed = !!e.lemurReformHit; snapPieces(e); clearMarks(e); if (dazed) timedPose(e, "stagger", B.stagger); else timedPose(e, "attach", .3); toPhase(s, "recover", A.recover + (dazed ? B.stagger : 0)); } return; }
  },
  lemurToss(e, s, w) { const d = s.data, A = A_("lemurToss"), T = LEMUR.transfer;
    if (s.phase === "windup") { const to = byId(w, d.to); pose(e, d.part === "arms" ? "shrug" : "detach", windK(s, "lemurToss")); const m = e.lemurFx?.marks.find((q) => q.on && q.kind === "toss"); if (m && to) { m.x = e.x; m.y = e.y; m.x2 = to.x; m.y2 = to.y; }
      if (s.t <= 0) { if (!to || to.dead || to.lemurBorrowed || to.lemurLent) { clearMarks(e); const b = boardOf(e); if (b) b.toss = null; toPhase(s, "recover", A.recover); return; }
        e.lemurLent = { to: to.id, part: d.part }; if (d.part === "arms") e.lemurArms = 0; else e.lemurLegs = 0; flyTo(e, e, to, "toss", d.part); lemurPuff(e, "pop", e.x, e.y, .35, .3); w.say?.(d.part === "arms" ? LEMUR.text.toss : LEMUR.text.tossLegs); pose(e, d.part === "arms" ? "shrug" : "toss", 0); toPhase(s, "active", T.flight); } return; }
    if (s.phase === "active") { pose(e, d.part === "arms" ? "shrug" : "toss", 1 - s.t / T.flight); const m = e.lemurFx?.marks.find((q) => q.on && q.kind === "toss"), to = byId(w, d.to); if (m && to) { m.x = e.x; m.y = e.y; m.x2 = to.x; m.y2 = to.y; }
      if (s.t <= 0) { clearMarks(e); toPhase(s, "recover", A.recover); } return; }
  },
};
export { LEMUR_KIND };
