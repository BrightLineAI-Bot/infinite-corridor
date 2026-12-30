// The Joka's hooks into the game (kaiju.ts holds the numbers, kaiju-moves.ts the runtime). game.ts calls only these, each one line;
// this module never imports game.ts.
//   kaijuGrabInput(game, input, now)    held in its hand (Grab and Throw): each attack or dodge pressed is taken and counted toward tearing
//                                       free sooner. There is no prompt on the screen (Tim's standing rule: she simply mashes).
//   titanTreadTick(game, dt, now, move) each frame (game.ts update, beside the Nova Lion): Titan Tread, its Echo (kaiju.ts TITAN_TREAD).
//   kaijuEngaged(game)                  for the soundtrack director and tests: whether one is fighting her now, and how.
// Its fall needs no hook of its own: the bounty, Sigil and its Echo are the pool's.
// Runtime only: game._titanTread (the Echo's walk clock, Momentum and its rings: a fixed pool). Nothing allocated per frame.
import { TITAN_TREAD, TITAN_TREAD_ECHO_ID, isKaiju } from "./kaiju.js?v=r1539-57cfaf88e06f";
import { hasEcho } from "./echoes.js?v=r1539-57cfaf88e06f";
import { DODGE_GUARD, dodgeGuarded } from "./combat.js?v=r1539-57cfaf88e06f";

const hyp = (x, y) => Math.sqrt(x * x + y * y);
export const liveKaiju = (game) => { for (const e of game?.enemies || []) if (isKaiju(e) && !e.dead && e.hp > 0 && !e.kinJoinOf) return e; return null; };
// The Joka holding her now (any: a kin joiner holds as its host does), or null.
function holder(game, id) { for (const e of game?.enemies || []) if (isKaiju(e) && e.id === id && !e.dead && e.kjRun?.hold?.on) return e; return null; }

// ---------------------------------------------------------------- Grab and Throw
export function kaijuGrabInput(game, input, now) {
  const p = game?.player; if (!p?.heldFirm || !(now < (p.heldUntil || 0))) return false;
  const e = holder(game, p.heldBy); if (!e) return false;
  let n = 0; if (input.consume?.("attack")) n++; if (input.consume?.("dodge")) n++;
  if (n) e.kjMash = (Number(e.kjMash) || 0) + n; return true;
}

// ---------------------------------------------------------------- the walking tremor (kaiju.ts KAIJU.tremor; packWorld's kaijuQuake)
// `share` of her maximum health, certain: no dodge, jump or hit window turns it (the ground itself shakes), and it starts no hit window
// of its own (a tremor never swallows the next real blow); never below 1 health; never in a settlement's sanctuary. Its sound, the deepest
// tread (battle-sfx.ts footApato), queued on game.stormCues (main.ts plays them through the effects bus). Returns the health it took.
export const KAIJU_QUAKE_CUES = 4;
// A dodge burst negates it (Tim, 2026-12-29: "a dodge burst can dodge the damage or negate the damage"): while her dodge's i-frames are
// up (a guarded dodge: the dash itself, and the guard's window after it) a step takes nothing; it is still felt and heard. Every other
// protection (a jump, a ward, a hit window) stays as built: the ground itself shakes.
export function dodgeIFrames(p, now) { return dodgeGuarded(p, now) || now < (Number(p?.invulnerableUntil) || 0) && now < (Number(p?.dodgeGuardReadyAt) || 0) - DODGE_GUARD.recharge * 1000; }
export function kaijuQuake(game, e, share, x, y, sanctuary = null) {
  const p = game?.player; if (!p || !(p.hp > 0) || !(share > 0)) return 0;
  if (sanctuary && hyp(p.x - sanctuary.x, p.y - sanctuary.y) < sanctuary.radius) return 0;
  if (dodgeIFrames(p, Number(game.lastUpdateNow) || 0)) { cue(game, x, y); game.kaijuQuakeAt = game.lastUpdateNow || 0; return 0; }
  const max = Number(game.save?.maxHp) || Number(p.maxHp) || 100, n = Math.max(1, Math.round(max * share)), took = Math.max(0, Math.min(n, Math.ceil(p.hp) - 1));
  if (took > 0) p.hp -= took;
  cue(game, x, y); game.kaijuQuakeAt = game.lastUpdateNow || 0; return took;
}
function cue(game, x, y, sound = "footApato") { const q = (game.stormCues ||= []); if (q.length >= KAIJU_QUAKE_CUES) q.shift(); q.push({ sound, x: Number(x) || 0, y: Number(y) || 0 }); }

// ---------------------------------------------------------------- Titan Tread, its Echo (kaiju.ts TITAN_TREAD)
// The walk clock runs only while she really walks (treadWalking); each `cadence` s of it is a tremor round her. Momentum (`n`, tremors in a
// row) and the Quake count (`full`, tremors at full Momentum) reset on a dodge, a dash (a jump of more than `jump` tiles in a frame: a Rift
// Step, a dash skill), a hard hit, or `idle` s without walking. One state object and one ring pool, made once; nothing allocated per frame
// but the tremor's blow itself (game.glyphWorld, once a tremor, as every Echo's blow).
// Under Mire Walk (Tim, 2026-12-30: "Titan Tread's tremor works with Mire Walk... go underground and pop back up"): moving under
// the ground counts as walking (game.ts zeroes the stick once the dive has moved her, so the distance the dive moved her is the
// walk), the tremors keep their cadence round where she is below, and neither the dive nor the surfacing (which may set her a few
// tiles off, beast-passive-run.ts mireSurfaceSpot) is a dash: Momentum carries through. Still below, the idle clock runs as ever.
const underground = (game) => !!game?.beastPass?.dive; // beast-passive-run.ts mireUnder (read here: this module imports no runtime)
const T = TITAN_TREAD, JUMP = 1.5;
export function treadState(game) {
  return (game._titanTread ||= { walk: 0, n: 0, full: 0, idle: 0, hp: NaN, x: NaN, y: NaN, fired: 0, quakes: 0, last: 0, mult: 1, under: false, rings: Array.from({ length: T.rings }, () => ({ on: false, x: 0, y: 0, r: 0, at: -1e9, quake: false })) });
}
// Whether her feet are on a real walk this frame (the stick held, not in any move that carries her or any ride).
function treadWalking(game, move, now, moved, dt, under = false) {
  const p = game.player, m = Math.sqrt((Number(move?.x) || 0) ** 2 + (Number(move?.y) || 0) ** 2);
  if (!(under || m > .15) || !(dt > 0) || moved / dt < T.minStep) return false; // under the ground the dive moves her only while the stick is held
  if (now < (p.dodgeUntil || 0) || now < (game.jumpUntil || 0) || now < (p.landRollUntil || 0) || now < (p.stunnedUntil || 0) || now < (p.heldUntil || 0)) return false;
  if (game.shadowDash || game.artRush || game.fall || game.glide || game.droneLift || game.wallCling || game.swimming || game.save?.boat?.aboard || game.plunge || game.cycloneHeel) return false;
  return !(typeof game.mountRide === "function" && game.mountRide());
}
function treadReset(S) { S.n = 0; S.full = 0; S.walk = 0; S.mult = 1; }
const foeOk = (f) => f && !f.dead && f.hp > 0 && !f.untargetable && !f.playerAlly && !f.astralCompanionOf && !f.mount && !f.ambient && !f.passiveBehavior && !f.hidden && f.kind !== "npc";
const bossLike = (f) => !!(f.boss || f.worldBeast || f.questingBeast || f.stalker || f.kinJoinOf || f.eliteId || f.farArrayBoss);
export function titanTreadTick(game, dt, now, move) {
  const p = game?.player; if (!p || !(dt > 0)) return 0;
  if (!hasEcho(game.save, TITAN_TREAD_ECHO_ID) || !(p.hp > 0)) { if (game._titanTread) treadReset(game._titanTread); return 0; }
  const S = treadState(game), max = Number(game.save?.maxHp) || Number(p.maxHp) || 100;
  const under = underground(game), rose = S.under && !under; S.under = under; // rose: she surfaced this frame (set on mireSurfaceSpot)
  const moved = Number.isFinite(S.x) && !rose ? Math.sqrt((p.x - S.x) ** 2 + (p.y - S.y) ** 2) : 0; S.x = p.x; S.y = p.y;
  const hard = Number.isFinite(S.hp) && S.hp - p.hp > max * T.hard; S.hp = p.hp;
  if (hard || moved > JUMP || now < (p.dodgeUntil || 0) || game.shadowDash || game.artRush) { treadReset(S); return 0; }
  if (rose) { S.idle += dt; if (S.idle >= T.idle) treadReset(S); return 0; } // the surfacing's own step is no walk and no dash: Momentum holds
  if (!treadWalking(game, move, now, moved, dt, under)) { S.idle += dt; if (S.idle >= T.idle) treadReset(S); return 0; }
  S.idle = 0; S.walk += dt; if (S.walk < T.cadence) return 0; S.walk -= T.cadence;
  return treadTremor(game, S, now);
}
// One tremor: the blow on every foe in the ring (the nearest `maxFoes`, in list order: bounded), the stagger or knockdown, the ring, the
// shake and the tread's sound. Returns how many it struck.
export function treadTremor(game, S, now) {
  const p = game.player; S.n++; S.mult = 1 + Math.min(T.ramp.max, T.ramp.per * (S.n - 1));
  const full = S.mult >= 1 + T.ramp.max - 1e-9; if (full) S.full++;
  const quake = full && S.full % T.quake.every === 0, R = T.radius * (quake ? T.quake.radius : 1), cx = p.x + .5, cy = p.y + .45;
  const hit = typeof game.artPower === "function" ? Number(game.artPower(now)) || 0 : 0, n = Math.max(1, Math.round(hit * T.share * S.mult));
  const world = game.glyphWorld?.(now); let k = 0;
  for (const f of game.enemies || []) { if (k >= T.maxFoes) break; if (!foeOk(f) || Math.sqrt((f.x + .5 - cx) ** 2 + (f.y + .45 - cy) ** 2) > R + (Number(f.bodyRadius) || .38)) continue;
    k++; world?.damage?.(f, n); if (f.dead || bossLike(f)) continue; f.hitStun = Math.max(Number(f.hitStun) || 0, quake ? T.quake.knock : T.stagger); }
  S.fired++; if (quake) S.quakes++; S.last = now;
  let q = S.rings[0]; for (const r of S.rings) { if (!r.on) { q = r; break; } if (r.at < q.at) q = r; } q.on = true; q.x = cx; q.y = cy; q.r = R; q.at = now; q.quake = quake;
  const sh = game.spinoShake && typeof game.spinoShake === "object" ? game.spinoShake : (game.spinoShake = { at: 0, until: 0, power: 0 }), power = quake ? T.quake.shake : T.shake;
  if (!(now < sh.until) || sh.power <= power) { sh.at = now; sh.until = now + (quake ? 320 : 180); sh.power = power; } // the renderer drops it with Screen shake off, reduced motion or safe mode
  cue(game, cx, cy); // the deep tread (battle-sfx.ts footApato, through stormCues)
  return k;
}
// The rings (each drawn for TITAN_TREAD.life s after `at`, by the renderer's clock): the pool or null (kaiju-render.ts drawTitanTread).
export const titanTreadRings = (game) => game?._titanTread?.rings || null;

// ---------------------------------------------------------------- for the soundtrack director and tests
const ENGAGED = { engaged: false, kaiju: null, move: null, holding: false, hp: 1 };
export function kaijuEngaged(game) {
  const e = liveKaiju(game); ENGAGED.kaiju = e; ENGAGED.engaged = !!(e && e.aggro && !e.retreating && !e.fleeTo); ENGAGED.move = e?.kjMove || null; ENGAGED.holding = !!e?.kjHolding;
  ENGAGED.hp = e && e.maxHp > 0 ? Math.max(0, e.hp / e.maxHp) : 1; return ENGAGED;
}
