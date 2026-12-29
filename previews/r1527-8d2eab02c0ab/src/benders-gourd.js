// The Bender's Gourd (Tim, 2026-12-08: the approved spec): a magic primary that scales with Focus (items.ts WEAPON_SCALING, read
// through game.ts weaponBonus as every primary is). A two-lobed gourd rides on the Wayfarer's back; she bends its water into fists.
// Every number lives in BENDERS_GOURD below; the item's identity (name, key, property, its save record) is items.ts
// BENDERS_GOURD_ITEM / ensureBendersGourd; game.ts supplies the hooks (gourdPower, gourdBlow, gourdOpen, gourdDrag, gourdAim,
// gourdTarget, gourdClone, gourdEchoPlan, gourdCastVisual) and calls gourdPress from primaryAttack and tickGourd every frame.
// The drawing is benders-gourd-view.ts.
//
// THE PRESS (Tim's tiered hold). Held seconds since the press:
// - 0 (the press): the next fist of the one-two (left, right, left...) leaves on the press if the cadence (`fist.cadenceMs` x the
//   melee cooldown modifiers) is ready; a press inside the last ACTION_MOTION.attackBufferMs of the cadence waits and throws it
//   when ready (let go first and it is still thrown). The press that starts a hold has already attacked.
// - `hold.grace` (.12 s): the WARD rises for `ward.ms` if its recharge is ready; its first `ward.perfectMs` (widened by Gathered
//   Breath, never past the ward) is the perfect parry window. Once raised it runs out its time whatever the button does (a dodge
//   ends it). The charge starts filling at the same moment and keeps filling under and after the ward.
// - charge `tiers.medium` (s after the grace, x chargeScale): the TIDE FIST is armed; let go for a slam (or a punch when the hold is
//   dragged from the button), its share rising across the band (`tide.share`).
// - charge `tiers.full`: the VORTEX erupts at the target on its own and churns, pulling foes in and Soaking them; let go to CLAP
//   (a perfect band `clap.perfect` s into the churn), or it claps itself at `vortex.churnMax`. On cooldown (`vortex.cooldown` s from
//   its clap) the charge stops at the top of the medium band and the release is a Tide Fist. `tiers.minWidth`: Gathered Breath never
//   squeezes the medium band below this.
// - A dodge, knock-down, stun, cast or death cancels the charge (and drops a churning vortex without a clap); the ward stays,
//   except on a dodge. Movement is never slowed.
//
// THE PARRY (spell-aegis.ts parryBlow, game.ts update): inside the ward's perfect window a blow, contact, shot or pack bolt is
// fully negated with its riders, the attacker within `riptide.reach` is stunned, RIPTIDE starts (`riptide.bonus` on melee and
// weapon damage, `toolBonus` on tool shots; the larger of it and Power Aegis applies, never both), the ward's recharge is refunded,
// and nothing is reflected. One parry a ward. Later in the ward blows are `ward.late` lighter. Command grabs are never parried.
//
// AWAKENED: TIDE CRASH. Every `crash.every`th tap fist is brought down by both hands at once, striking everything in
// `crash.radius` and leaving a tide pool that Soaks those standing in it.
// SLIPSTREAM (a base property; awakened it is stronger). Each landed water hit of hers (fists, Tide Crash, the Tide Fist, the clap;
// vortex ticks at most once each `slipstream.tickGapMs`; echoes and clones add nothing) adds a stack of movement speed (`per`, or
// `awakenedPer` awakened), at most `cap`; all drop `dropMs` after the last. Movement only, never attack speed; it adds to her other
// movement bonuses (never multiplies them) and never lifts their sum past `ceiling`. At the cap she slips through ordinary foes and
// elites (`through`): their bodies stop blocking her and each she passes is nudged aside `through.nudge` (anchored foes never);
// bosses, world beasts and the other heavy foes still block. Below the cap again, an overlap is eased apart by the game's own
// separation (game.ts releasePhaseOverlap).
// ECHO (a weapon Echo glyph): a mirror hand rises on the other side of each fist at the Echo's delay and share; the clap is followed
// by an aftershock clap. The ward, parry and vortex ticks never echo. SHADOW CLONE: throws its own fist from where it stands.
// MOVEMENT MASTERY: STATIC TIDE (gourd-static.ts; Tim, 2026-12-29): pops Soak and charge foes, her blows charge Soaked foes, a full
// foe discharges through the Soaked foes near it; PASSIVE: CONDUIT (lattice-fields.ts TOOL_FORMS.conduit) leaves a lingering field.
// PASSIVE: RIPTIDE COUNTER (lattice-fields.ts TOOL_FORMS["riptide-counter"]; nothing with another weapon): a perfect parry fills the
// charge at once (the Tide Fist is ready, or the vortex if off cooldown) and Riptide lasts `riptide.counterMs` longer.
//
// Bounded: every record is in fixed pools made once (game.gourd); nothing is allocated per frame; everything runs on dt or the
// game's clocks (GAME_CLOCKS: a pause shifts them). Saved: the ward, vortex, Riptide and Storm Hands clocks and Slipstream's clock
// (RESUME_GAME_CLOCKS) and its stacks (playerRuntime.gourdSlip); the live water is dropped by a reload (a churning vortex goes
// without a clap).
import { homePass, registerFindObject } from "./relic-hunter.js?v=r1527-8d2eab02c0ab"; // re-homing's pass-on (2026-12-21)
import { unharmablePerson } from "./townsfolk.js?v=r1527-8d2eab02c0ab"; // no non-hostile person can be harmed
import { perfectLo, perfectHi } from "./glyphs.js?v=r1527-8d2eab02c0ab";
import { soakFoe, electrified, cloudWorn } from "./cloudfront.js?v=r1527-8d2eab02c0ab"; // Soaked is the Cloudfront's status, reused; Storm Hands reads its Electrified
import { relicStatusDuration } from "./relic-armor.js?v=r1527-8d2eab02c0ab"; // the Timemaster's Garb: Soaked runs longer
import { pulseGate, refillPulse } from "./sky-hammer.js?v=r1527-8d2eab02c0ab"; // vortex ticks pass glyphs and on-hit Echoes only through the pulse gate
import { hashSeed } from "./random.js?v=r1527-8d2eab02c0ab";
import { FIND_PLACE, reachableFindTile, settleFindSpot } from "./landscape.js?v=r1527-8d2eab02c0ab"; // where a find may stand (reachable ground)
import { BENDERS_GOURD_ITEM, isBendersGourd, ensureBendersGourd } from "./items.js?v=r1527-8d2eab02c0ab";
import { tickStatic, clearStatic } from "./gourd-static.js?v=r1527-8d2eab02c0ab"; // Static Tide (Movement Mastery's affinity) and Conduit: their marks, fields and arcs
export { isBendersGourd, ensureBendersGourd };

const enemyBodyRadius = (e) => Math.max(.28, Number(e?.bodyRadius) || .38); // combat.ts enemyBodyRadius, restated (a leaf)

export const BENDERS_GOURD = Object.freeze({
  name: BENDERS_GOURD_ITEM.name, key: BENDERS_GOURD_ITEM.key, property: BENDERS_GOURD_ITEM.property,
  damageType: "magic", // every blow is magic (Transpose's seal applies through gourdPower; plain steel's scatter never)
  passive: "riptide-counter", // lattice-fields.ts TOOL_FORMS key
  item: Object.freeze({ above: 1, tier: "rare" }), forged: Object.freeze({ above: 0, tier: "rare" }), // power: her level + `above`
  hold: Object.freeze({ grace: .12 }), // the fists' proven tapGrace: mashing never holds this long
  // Charge points in seconds after the grace, before Gathered Breath (x chargeScale(save, `span`)).
  tiers: Object.freeze({ medium: .33, full: 1, minWidth: .35, span: 1 }),
  // A tap fist: a ripple from her side (`side` tiles off her centre, left then right) runs `speed` tiles/s to the target (reach
  // `reach` x her melee reach bonuses), rises, and lands `contact` s later on everything within `radius`. `spreadDeg`/`spreadMs`:
  // the next hand takes another foe within that angle of the aim when the last fist struck the first one within that time.
  // `share` 1.08 at a 300 ms cadence (a press in the last ACTION_MOTION.attackBufferMs waits for it): 3.6 shares a second; the harness (tests/gourd-balance.test.ts) holds it at 1.0-1.05 of the
  // Quandrix Staff's taps at level 15 (1.027 measured; the staff's hands strike again and again, so its share per hit is lower).
  fist: Object.freeze({ cadenceMs: 300, reach: 3.2, speed: 18, side: .3, share: 1.08, radius: .55, stun: .08, contact: .07, spreadDeg: 35, spreadMs: 600, step: .2, fade: .25, home: .15 }),
  // The Tide Fist: `share` rises across the medium band [low, high]. A slam lands `slam` round the target (else `ahead` tiles along
  // the aim); a punch (dragged) strikes the first foe on the drag's line within the fist's reach and splashes `splash` round it.
  // Held again and again at the band's top on a single foe it deals .89 of the taps (tests/gourd-balance.test.ts): never more.
  tide: Object.freeze({ share: Object.freeze([2.08, 2.64]), slam: 1.3, ahead: 1.3, splash: .9, stun: .45, anchoredStun: .25, knock: .4, life: .4 }),
  // The ward (ms) and its recharge (s, from its end).
  ward: Object.freeze({ ms: 500, perfectMs: 220, recharge: 1.6, late: .4, columns: 10 }),
  // Riptide (a perfect parry): `ms` long; `bonus` on her melee and weapon damage, `toolBonus` on tool shots; the attacker within
  // `reach` is stunned `stun` s (bosses, world beasts and elites `bossShare` of it).
  riptide: Object.freeze({ ms: 3000, bonus: .35, toolBonus: .15, reach: 4, stun: .8, bossShare: .3, counterMs: 1000 }),
  // The vortex. `reach`: the auto aim's reach for its target; `ahead`: where it erupts with none. `drag`: tiles/s a drag moves it.
  // Foes within `radius` (unanchored, at most `maxPull`) are drawn to `hug` of its eye at `pull` tiles/s. Every `tick` s each foe in
  // it takes `tickShare` and is Soaked `soak` s. `pulse`: the gate its ticks pass glyphs through (sky-hammer.ts pulseGate).
  vortex: Object.freeze({ cooldown: 4, radius: 2.1, reach: 5, ahead: 3, drag: 2, pull: 3.2, hug: .5, maxPull: 6, tick: .25, tickShare: .23, soak: 2.5, churnMax: 1, slip: 2.5,
    pulse: Object.freeze({ icd: .5, burst: 6, perSecond: 8 }) }),
  // The clap: two water hands either side of the vortex across the aim, `length` along it, sliding in from `spread` (each side cut
  // at the first wall, sampled every `step`), slam together. `perfect`: the band of churn seconds for `perfectShare`; earlier or
  // later `early`; at the cap `auto`. Perfect counts as a charged release (Rapid Reload).
  // With the ticks (`vortex.tickShare`), the hold from press to a perfect clap deals .66 of the taps on a single foe (at most .85).
  clap: Object.freeze({ early: 1.35, perfect: Object.freeze([.4, .6]), perfectShare: 2.42, auto: 1.84, length: 2.9, spread: 1.5, step: .25, stun: .5, anchoredStun: .3, life: .35 }),
  // Awakened: Tide Crash (every `every`th tap fist; `share` x a fist pair) and its tide pool.
  crash: Object.freeze({ every: 3, radius: 1.6, share: 1.4, pool: Object.freeze({ life: 2.5, radius: 1.2, soak: .6 }) }),
  // Slipstream (a base property; stronger awakened). `ceiling`: her movement bonuses with it never pass this sum (it fills up to it
  // and never lowers the others). `through`: at the cap she passes ordinary foes and elites; `blocks` still stop her (the anchored
  // list but elites); `nudge`: how far a foe she passes is pushed aside (anchored never); `ring`: the cap's flash (s).
  slipstream: Object.freeze({ per: .02, awakenedPer: .03, cap: 8, dropMs: 3000, tickGapMs: 500, ceiling: .6, trail: 8, trailEvery: .06, // `trail`: footprints the water trail keeps (a fixed ring)
    through: Object.freeze({ nudge: .25, memory: 8, ring: .45,
      blocks: Object.freeze(["boss", "worldBeast", "worldBoss", "farArrayBoss", "questingBeast", "stalker", "seaKind", "pentBoss", "domainBoss", "unique", "fracWarden", "kitRole"]) }) }),
  soakedFreeze: 1.5, // a Soaked foe freezes this much faster from a freezing touch (tool-sweep.ts sweepFreezeHit)
  // Foes that hold their ground (the Quandrix Staff's list): never pulled, knocked or nudged; they take every blow.
  anchored: Object.freeze(["boss", "worldBeast", "worldBoss", "farArrayBoss", "eliteId", "elite", "questingBeast", "stalker", "seaKind", "pentBoss", "domainBoss", "unique", "fracWarden", "kitRole"]),
  pools: Object.freeze({ ripples: 4, extras: 4, queue: 4, splashes: 12, tidePools: 3 }),
  extra: Object.freeze({ alpha: .55, scale: .7 }), // echo and clone fists: fainter and smaller
  cue: Object.freeze({ vibrateMs: 12 }), // main.ts: a light buzz at the medium and full points (off in Safe Mode)
  messages: Object.freeze({ parry: "Riptide! The water turns the blow aside.", counter: "Riptide Counter: the tide surges.", perfect: "A perfect clap!", crash: "Tide Crash!" }),
});
const G = BENDERS_GOURD;
// STORM HANDS (Tim, 2026-12-08: "I really want the Cloudfront and the Bender's Gourd to work together"). With the gourd in hand and
// the Cloudfront worn, a water hit of hers (a fist, the Tide Fist, a vortex tick, the clap, Tide Crash; not an Echo copy or the
// Shadow Clone's fist) on a foe the Cloudfront has electrified (cloudfront.ts electrified) charges her water for `ms`: every
// gourd blow then deals `share` more as lightning (game.ts gourdBlow, through gourdStormShare). Another such hit refreshes the
// time; it never stacks. Storm Hands never electrifies a foe, so it cannot keep itself up without the clouds. The clock is
// game.gourdStormUntil (GAME_CLOCKS and RESUME_GAME_CLOCKS). `look`: the crackle on the water fists (cloudfront-view.ts draws it):
// `arcs` jagged arcs a fist, `r` tiles round it, `jags` points each, re-struck `rate` times a second.
// The Cloudfront's side of the pair is Conductive (cloudfront.ts CLOUDFRONT.soaked). Balance: tests/gourd-cloudfront-balance.test.ts.
export const GOURD_STORM = Object.freeze({ ms: 5000, share: .25, // .25: Tim, 2026-12-08 (the measured .2 raised)
  look: Object.freeze({ arcs: 3, r: .42, jags: 4, rate: 14, core: "#f2fbff", glow: "#8fd3ff", width: .035, alpha: .85 }) });

// ---------------------------------------------------------------- pure rules
// Seconds after the grace at which the medium and full points come, for Gathered Breath's scale `k` (game.chargeQuicken(span)).
export function gourdTierTimes(k = 1, out = { medium: 0, full: 0 }) {
  const T = G.tiers, s = Math.max(0, Math.min(1, Number(k) || 1));
  out.medium = T.medium * s; out.full = Math.max(T.full * s, out.medium + T.minWidth); return out;
}
// The Tide Fist's share for a charge `c` (s after the grace) between the medium and full points.
export function tideShare(c, medium, full) {
  const S = G.tide.share, f = full > medium ? Math.max(0, Math.min(1, (c - medium) / (full - medium))) : 1;
  return S[0] + (S[1] - S[0]) * f;
}
// The clap for a churn of `age` s: "perfect", "auto" (the cap), else "early". `widen`: Gathered Breath's window (chargeWindow).
export function clapWindow(age, widen = 1, auto = false) {
  const P = G.clap.perfect, a = Number(age) || 0;
  if (a >= perfectLo(P[0], P[1], widen) && a <= perfectHi(P[0], P[1], widen)) return "perfect";
  return auto ? "auto" : "early";
}
export const clapShare = (w) => (w === "perfect" ? G.clap.perfectShare : w === "auto" ? G.clap.auto : G.clap.early);
// The ward's perfect window (ms) for Gathered Breath's window scale `w`: never longer than the ward.
export const wardPerfectMs = (w = 1) => Math.min(G.ward.ms, G.ward.perfectMs * Math.max(1, Number(w) || 1));
export const gourdAnchored = (e) => { if (!e) return true; for (const k of G.anchored) if (e[k]) return true; return false; };
// Slipstream: whether foe `e` still blocks her at the cap (bosses, world beasts and the other heavy foes; elites do not).
export const slipBlocks = (e) => { if (!e) return true; for (const k of G.slipstream.through.blocks) if (e[k]) return true; return false; };
// Slipstream's movement bonus for `n` stacks.
export const slipBonus = (n, awakened = false) => Math.max(0, Math.min(G.slipstream.cap, Math.floor(Number(n) || 0))) * (awakened ? G.slipstream.awakenedPer : G.slipstream.per);
// Her total movement bonus with Slipstream: added to `base` (never multiplied), the sum never past `ceiling` (nor below `base`).
export const slipMove = (base, slip) => { const b = Number(base) || 0, s = Math.max(0, Number(slip) || 0); return b >= G.slipstream.ceiling ? b : Math.min(G.slipstream.ceiling, b + s); };
const hittable = (e) => !!e && !e.dead && !e.untargetable && !e.hidden && !unharmablePerson(e) && Number(e.hp) > 0;
const cx = (e) => e.x + .5, cy = (e) => e.y + .45;
const within = (e, x, y, r) => Math.hypot(cx(e) - x, cy(e) - y) <= r + Math.max(0, enemyBodyRadius(e) - .38);

// ---------------------------------------------------------------- runtime state (game.gourd, never saved but Slipstream's stacks)
const newRipple = () => ({ on: false, kind: "own", phase: "run", seq: 0, hand: 1, x: 0, y: 0, dx: 1, dy: 0, tx: 0, ty: 0, foe: null, left: 0, t: 0, power: 0, share: 0, crash: false, radius: 0, scale: 1, ix: 0 }); // ix: which Echo copy (visual only)
const newQueue = () => ({ on: false, what: "fist", left: 0, x: 0, y: 0, ax: 1, ay: 0, foe: null, power: 0, hand: 1, crash: false, ix: 0 });
const newSplash = () => ({ life: 0, max: 1, x: 0, y: 0, r: 0, kind: "" });
const newPool = () => ({ on: false, x: 0, y: 0, left: 0 });
export function gourdState(game) {
  return (game.gourd ||= {
    where: "", seq: 0, hand: 1, taps: 0, lastFoe: null, lastAt: -Infinity, owed: 0, owedDx: 1, owedDy: 0, budget: G.vortex.pulse.burst, procAt: new WeakMap(), cue: 0,
    press: { on: false, released: false, held: 0, action: "", dx: 1, dy: 0, ward: false, tier: 0, vortex: false, spent: false, dragged: false, ddx: 0, ddy: 0, dk: 0 },
    vortex: { on: false, x: 0, y: 0, ax: 1, ay: 0, age: 0, tick: 0, power: 0, n: 0, grab: Array.from({ length: G.vortex.maxPull }, () => null) },
    clap: { life: 0, x: 0, y: 0, ax: 1, ay: 0, neg: 0, pos: 0, kind: "", echo: false, vortex: false }, // vortex: it ends a vortex (drawing only: the whirlpool collapses and bursts with it)
    tide: { life: 0, x: 0, y: 0, ax: 1, ay: 0, r: 0, punch: false },
    ripples: Array.from({ length: G.pools.ripples }, newRipple),
    extras: Array.from({ length: G.pools.extras }, newRipple), // echo and clone fists (their own pool)
    queue: Array.from({ length: G.pools.queue }, newQueue), // Echo copies waiting their delay
    splashes: Array.from({ length: G.pools.splashes }, newSplash),
    pools: Array.from({ length: G.pools.tidePools }, newPool),
    slip: { n: 0, max: false, ring: 0, tickAt: -Infinity, px: NaN, py: NaN, inside: new Array(G.slipstream.through.memory).fill(null), k: 0, trail: new Float64Array(G.slipstream.trail * 2), head: 0, count: 0, every: 0 },
    times: { medium: 0, full: 0 },
  });
}
const nowOf = (game) => Number(game.lastUpdateNow) || 0;
function splash(K, x, y, r, kind, life = .35) {
  let slot = K.splashes[0]; for (const f of K.splashes) { if (f.life <= 0) { slot = f; break; } if (f.life < slot.life) slot = f; }
  slot.life = life; slot.max = life; slot.x = x; slot.y = y; slot.r = r; slot.kind = kind;
}
function dropPress(P) { P.on = false; P.released = false; P.held = 0; P.ward = false; P.tier = 0; P.vortex = false; P.spent = false; P.dragged = false; P.ddx = 0; P.ddy = 0; P.dk = 0; }
function dropVortex(V) { V.on = false; V.n = 0; V.age = 0; V.tick = 0; for (let i = 0; i < V.grab.length; i++) V.grab[i] = null; }
// Everything live goes (an area change, the gourd put away, a fall, death): nothing bursts.
export function clearGourd(game) {
  const K = game.gourd; if (!K) return;
  for (const r of K.ripples) r.on = false; for (const r of K.extras) r.on = false; for (const q of K.queue) q.on = false;
  for (const f of K.splashes) f.life = 0; for (const p of K.pools) p.on = false;
  dropPress(K.press); dropVortex(K.vortex); K.clap.life = 0; K.tide.life = 0; K.owed = 0; K.cue = 0;
  for (let i = 0; i < K.slip.inside.length; i++) K.slip.inside[i] = null;
  clearStatic(game);
}
export const liveRipples = (game) => { let n = 0; for (const r of game.gourd?.ripples || []) if (r.on) n++; return n; };
export const liveExtras = (game, kind = null) => { let n = 0; for (const r of game.gourd?.extras || []) if (r.on && (!kind || r.kind === kind)) n++; return n; };
const equipped = (game) => (typeof game.gourdEquipped === "function" ? !!game.gourdEquipped() : isBendersGourd(game.save?.equipment?.primary));
const awakenedOn = (game) => !!game.save?.equipment?.primary?.awakened && isBendersGourd(game.save?.equipment?.primary);
const passiveOn = (game) => (typeof game.gourdCounter === "function" ? !!game.gourdCounter() : false);
const open = (game, x, y) => (typeof game.gourdOpen === "function" ? game.gourdOpen(x, y) : true);
// Whether the line (x0, y0)-(x1, y1) crosses no blocked tile, sampled every quarter tile (as a punch's fistReaches). No allocation.
export function gourdSees(game, x0, y0, x1, y1) {
  const dx = x1 - x0, dy = y1 - y0, n = Math.ceil(Math.hypot(dx, dy) * 4);
  for (let i = 1; i < n; i++) if (!open(game, x0 + dx * i / n, y0 + dy * i / n)) return false;
  return true;
}
const findFoe = (game, id) => { if (id === null || id === undefined) return null; for (const e of game.enemies || []) if (e.id === id) return e; return null; };
const scaleOf = (game) => (typeof game.chargeQuicken === "function" ? Number(game.chargeQuicken(G.tiers.span)) || 1 : 1);
const widenOf = (game) => (typeof game.chargeWindow === "function" ? Number(game.chargeWindow()) || 1 : 1);
const power = (game) => Math.max(0, Number(typeof game.gourdPower === "function" ? game.gourdPower() : 0) || 0);
const reachOf = (game, base) => (typeof game.gourdReach === "function" ? Number(game.gourdReach(base)) || base : base);
const blow = (game, e, amount, now, stun, x, y, o) => Number(typeof game.gourdBlow === "function" ? game.gourdBlow(e, amount, now, stun, x, y, o) : 0) || 0;
const anchoredStun = (e, s, k) => (gourdAnchored(e) ? s * k : s);
// The flags gourdBlow reads; made once.
const OWN = Object.freeze({ echo: false, tick: false, imbue: true, rr: 0 }), ECHO = Object.freeze({ echo: true, tick: false, imbue: false, rr: 0 }), TICK = Object.freeze({ echo: false, tick: true, imbue: false, rr: 0 }), CLONE = Object.freeze({ echo: false, tick: false, imbue: false, rr: 0, clone: true });
const PERFECT = { echo: false, tick: false, imbue: true, rr: 0 };

// ---------------------------------------------------------------- Storm Hands (GOURD_STORM)
const stormReady = (game) => equipped(game) && cloudWorn(game.save);
// Whether Storm Hands is on now (her water crackles): its clock, the gourd in hand and the Cloudfront worn.
export const gourdStormOn = (game, now = nowOf(game)) => now < (Number(game?.gourdStormUntil) || 0) && stormReady(game);
// The lightning share every gourd blow adds now (game.ts gourdBlow): GOURD_STORM.share while Storm Hands is on, else 0.
export const gourdStormShare = (game, now = nowOf(game)) => (gourdStormOn(game, now) ? GOURD_STORM.share : 0);
// A gourd blow of hers just landed on foe `e` (game.ts gourdBlow; `o` its flags): on an electrified foe Storm Hands starts or is
// refreshed (never stacked). Echo copies and the clone's fist never start it. Returns whether it did.
export function gourdStormHit(game, e, now, o = null) {
  if (o?.echo || o?.clone || !stormReady(game) || !electrified(e, now)) return false;
  game.gourdStormUntil = now + GOURD_STORM.ms; return true;
}

// ---------------------------------------------------------------- Slipstream
// One landed water hit of hers. `tick`: a vortex tick (at most one stack each `tickGapMs`).
export function slipHit(game, now, tick = false) {
  const K = gourdState(game), S = G.slipstream, L = K.slip;
  if (!equipped(game)) return 0;
  if (tick) { if (now - L.tickAt < S.tickGapMs && now >= L.tickAt) return L.n; L.tickAt = now; }
  if (!(now < (Number(game.gourdSlipUntil) || 0))) L.n = 0;
  L.n = Math.min(S.cap, L.n + 1); game.gourdSlipUntil = now + S.dropMs;
  return L.n;
}
// Stacks live now (0 when its clock ran out or without the gourd).
export function slipStacks(game, now = nowOf(game)) {
  const L = game.gourd?.slip; if (!L || !equipped(game) || !(now < (Number(game.gourdSlipUntil) || 0))) return 0;
  return L.n;
}
// The movement bonus Slipstream adds now (game.ts movement: added to characterStats' moveSpeed through slipMove).
export const gourdSlipSpeed = (game, now = nowOf(game)) => slipBonus(slipStacks(game, now), awakenedOn(game));
// At the cap she slips through `e` (actor-contact.ts reads this through game.gourdSlipThrough).
export function slipThrough(game, e) { return !!game.gourd?.slip?.max && !!e && !slipBlocks(e); }
const PR = .26; // actor-contact.ts ACTOR_CONTACT.playerRadius, restated (a leaf)
const overlapping = (p, e) => Math.hypot(p.x - e.x, p.y - e.y) < PR + enemyBodyRadius(e);
function tickSlip(game, dt, now) {
  const K = game.gourd, L = K.slip, T = G.slipstream.through, p = game.player, n = slipStacks(game, now), was = L.max;
  if (n <= 0) L.n = 0;
  L.max = n >= G.slipstream.cap && p.hp > 0;
  if (L.max && !was) L.ring = T.ring; // the cap reached: a small ring
  L.ring = Math.max(0, L.ring - dt); L.k = n / G.slipstream.cap;
  if ((L.every -= dt) <= 0) { L.every = G.slipstream.trailEvery; const i = L.head; L.trail[i * 2] = p.x + .5; L.trail[i * 2 + 1] = p.y + .8; L.head = (i + 1) % G.slipstream.trail; L.count = n > 0 ? Math.min(G.slipstream.trail, L.count + 1) : 0; } // the trail's footprints (drawn only)
  const mx = Number.isFinite(L.px) ? p.x - L.px : 0, my = Number.isFinite(L.py) ? p.y - L.py : 0; L.px = p.x; L.py = p.y;
  if (L.max) { // the foes she is passing through: each nudged aside once a pass (anchored foes never)
    for (let i = 0; i < L.inside.length; i++) { const id = L.inside[i]; if (id === null) continue; const e = findFoe(game, id); if (!e || e.dead || !overlapping(p, e)) L.inside[i] = null; }
    const m = Math.hypot(mx, my);
    for (const e of game.enemies || []) {
      if (!hittable(e) || !slipThrough(game, e) || !overlapping(p, e)) continue;
      let seen = false, free = -1; for (let i = 0; i < L.inside.length; i++) { if (L.inside[i] === e.id) seen = true; else if (L.inside[i] === null && free < 0) free = i; }
      if (seen) continue; if (free >= 0) L.inside[free] = e.id;
      if (gourdAnchored(e) || typeof game.gourdDrag !== "function") continue;
      let ux = m > 1e-6 ? -my / m : 0, uy = m > 1e-6 ? mx / m : 1; // sideways off her line, toward the side the foe is on
      if ((e.x - p.x) * ux + (e.y - p.y) * uy < 0) { ux = -ux; uy = -uy; }
      game.gourdDrag(e, ux * T.nudge, uy * T.nudge);
    }
  } else if (was) { // below the cap: any foe she is inside is eased apart by the game's own separation
    for (let i = 0; i < L.inside.length; i++) L.inside[i] = null;
    if (typeof game.releasePhaseOverlap === "function") for (const e of game.enemies || []) if (!e.dead && overlapping(p, e)) game.releasePhaseOverlap(e);
  }
}
// Exact resume: the stacks (their clock is game.gourdSlipUntil in RESUME_GAME_CLOCKS).
export function savedGourdSlip(game) { const L = game.gourd?.slip, n = L ? slipStacks(game) : 0; return n > 0 ? { v: 1, n } : null; }
export function restoreGourdSlip(game, raw) {
  if (!raw || typeof raw !== "object" || raw.v !== 1) return false;
  const n = Math.max(0, Math.min(G.slipstream.cap, Math.floor(Number(raw.n) || 0))); if (!n) return false;
  const K = gourdState(game); K.slip.n = n; K.where = typeof game.orreryWhere === "function" ? game.orreryWhere() : K.where; return true;
}

// ---------------------------------------------------------------- the fists
function freeSlot(pool) { let slot = null; for (const r of pool) { if (!r.on) return r; if (!slot || r.seq < slot.seq) slot = r; } return slot; }
// The foe a fist goes for: the lock or auto aim (game.gourdTarget), but when the last fist just struck that foe, another within
// `spreadDeg` of the aim and the reach (the one-two spreads over a pack).
function fistTarget(game, now, reach, ax, ay) {
  const F = G.fist, K = game.gourd, p = game.player, first = typeof game.gourdTarget === "function" ? game.gourdTarget(reach) : null;
  if (!first || !hittable(first)) return null;
  if (first.id !== K.lastFoe || now - K.lastAt > F.spreadMs || game.reachLock?.() === first) return first;
  const px = p.x + .5, py = p.y + .45, fx = cx(first) - px, fy = cy(first) - py, fm = Math.hypot(fx, fy) || 1, ux = fx / fm, uy = fy / fm, cos = Math.cos(F.spreadDeg * Math.PI / 180);
  let best = null, bd = Infinity;
  for (const e of game.enemies || []) {
    if (e === first || !hittable(e) || e.farBelow) continue;
    const dx = cx(e) - px, dy = cy(e) - py, d = Math.hypot(dx, dy); if (d > reach + enemyBodyRadius(e) || d < 1e-6) continue;
    if ((dx * ux + dy * uy) / d < cos || d >= bd) continue; best = e; bd = d;
  }
  void ax; void ay; return best || first;
}
function launch(r, kind, x, y, tx, ty, foe, pw, share, hand, crash, scale) {
  const dx = tx - x, dy = ty - y, d = Math.hypot(dx, dy);
  r.on = true; r.kind = kind; r.phase = "run"; r.x = x; r.y = y; r.tx = tx; r.ty = ty; r.dx = d > 1e-6 ? dx / d : 1; r.dy = d > 1e-6 ? dy / d : 0;
  r.foe = foe ? foe.id : null; r.left = d + 1; r.t = 0; r.power = pw; r.share = share; r.hand = hand; r.crash = crash; r.scale = scale;
  r.radius = crash ? G.crash.radius : G.fist.radius;
}
// One fist of hers toward unit aim (dx, dy). Sets the cadence and the pose; brings the clone's fist and the Echo copies.
export function throwFist(game, now, dx, dy) {
  const F = G.fist, K = gourdState(game), p = game.player, reach = reachOf(game, F.reach);
  const pw = power(game), foe = fistTarget(game, now, reach, dx, dy), hand = (K.hand = -K.hand);
  const awake = awakenedOn(game), crash = awake && (++K.taps % G.crash.every === 0);
  const ox = p.x + .5 - dy * F.side * hand, oy = p.y + .45 + dx * F.side * hand;
  let tx, ty; if (foe) { tx = cx(foe); ty = cy(foe); } else { tx = p.x + .5 + dx * reach; ty = p.y + .45 + dy * reach; }
  const r = freeSlot(K.ripples); r.seq = ++K.seq;
  launch(r, "own", ox, oy, tx, ty, foe, pw, crash ? G.crash.share * 2 * F.share : F.share, hand, crash, 1);
  if (foe) { K.lastFoe = foe.id; K.lastAt = now; }
  p.attackReadyAt = now + F.cadenceMs * (typeof game.gourdCooldownScale === "function" ? Number(game.gourdCooldownScale()) || 1 : 1);
  if (typeof game.gourdCastVisual === "function") game.gourdCastVisual(now, tx - (p.x + .5), ty - (p.y + .45), crash ? "crash" : "tap", hand); // her body: a punch with this hand (both for a crash)
  if (crash) game.message = G.messages.crash;
  // The Shadow Clone's own fist from where it stands; each Echo copy, a mirror hand at the fist's spot after its delay.
  const c = typeof game.gourdClone === "function" ? game.gourdClone(now) : null;
  if (c && [c.x, c.y].every(Number.isFinite)) {
    const cf = typeof game.gourdTarget === "function" ? game.gourdTarget(reach, c) : null, ax = c.aim?.x ?? dx, ay = c.aim?.y ?? dy;
    const e = freeSlot(K.extras); e.seq = ++K.seq;
    launch(e, "clone", c.x, c.y, cf ? cx(cf) : c.x + ax * reach, cf ? cy(cf) : c.y + ay * reach, cf, pw * (Number(c.share) || 0), F.share, hand, false, G.extra.scale);
  }
  queueEchoes(game, "fist", tx, ty, dx, dy, foe, pw * (crash ? G.crash.share * 2 * F.share : F.share), -hand, crash);
  return r;
}
function queueEchoes(game, what, x, y, ax, ay, foe, amount, hand, crash) {
  const K = game.gourd, plan = typeof game.gourdEchoPlan === "function" ? game.gourdEchoPlan() : null;
  let ix = 0;
  for (const copy of plan?.copies || []) {
    let slot = null; for (const q of K.queue) { if (!q.on) { slot = q; break; } if (!slot || q.left < slot.left) slot = q; }
    slot.on = true; slot.what = what; slot.left = Math.max(0, Number(copy.delay) || 0) / 1000; slot.x = x; slot.y = y; slot.ax = ax; slot.ay = ay;
    slot.foe = foe ? foe.id : null; slot.power = amount * (Number(copy.share) || 0); slot.hand = hand; slot.crash = crash; slot.ix = ix++; // ix: the copy's place (visual only: the first a mirror hand, the second from above)
  }
}
// A ripple's frame: it runs (homing on its foe) to its target in short steps; a wall makes it rise at the wall's face.
function tickRipple(game, r, dt, now) {
  const F = G.fist;
  if (r.phase === "run") {
    const e = findFoe(game, r.foe); if (e && hittable(e)) { r.tx = cx(e); r.ty = cy(e); } else r.foe = null;
    const dx = r.tx - r.x, dy = r.ty - r.y, d = Math.hypot(dx, dy), stop = e && r.foe !== null ? Math.max(.05, enemyBodyRadius(e) * .5) : .05;
    if (d > 1e-6) { r.dx = dx / d; r.dy = dy / d; }
    let go = Math.min(F.speed * dt, Math.max(0, d - stop), r.left); r.left -= go;
    while (go > 1e-9) { const s = Math.min(F.step, go), nx = r.x + r.dx * s, ny = r.y + r.dy * s; if (!open(game, nx, ny)) { go = 0; r.left = 0; break; } r.x = nx; r.y = ny; go -= s; }
    if (Math.hypot(r.tx - r.x, r.ty - r.y) <= stop + 1e-6 || r.left <= 0) { r.phase = "rise"; r.t = 0; }
    return;
  }
  r.t += dt;
  if (r.phase === "rise" && r.t >= F.contact) { r.phase = "fade"; r.t = 0; strikeFist(game, r, now); return; }
  if (r.phase === "fade" && r.t >= F.fade) r.on = false;
}
function strikeFist(game, r, now) {
  const F = G.fist, K = game.gourd, amount = r.power * r.share, o = r.kind === "echo" ? ECHO : r.kind === "clone" ? CLONE : OWN;
  let landed = 0;
  if (amount > 0 && Number.isFinite(amount)) for (const e of game.enemies || []) if (hittable(e) && within(e, r.x, r.y, r.radius) && gourdSees(game, r.x, r.y, cx(e), cy(e))) landed += blow(game, e, amount, now, F.stun, r.x, r.y, o) > 0 ? 1 : 0;
  splash(K, r.x, r.y, r.radius, r.crash ? "crash" : "fist");
  if (r.crash && r.kind === "own") { const P = G.crash.pool; let slot = K.pools[0]; for (const q of K.pools) { if (!q.on) { slot = q; break; } if (q.left < slot.left) slot = q; } slot.on = true; slot.x = r.x; slot.y = r.y; slot.left = P.life; }
  if (landed && r.kind === "own") slipHit(game, now);
}
function fireQueued(game, q, now) {
  const K = game.gourd;
  if (q.what === "clap") { clapAt(game, now, q.x, q.y, q.ax, q.ay, q.power, "early", true); return; }
  const e = findFoe(game, q.foe), r = freeSlot(K.extras); r.seq = ++K.seq;
  const x = e && hittable(e) ? cx(e) : q.x, y = e && hittable(e) ? cy(e) : q.y;
  launch(r, "echo", x, y, x, y, null, q.power, 1, q.hand, q.crash, G.extra.scale); r.phase = "rise"; r.t = 0; r.ix = q.ix | 0;
}

// ---------------------------------------------------------------- the press and the hold
// A press of Attack with the gourd (game.ts primaryAttack). `action`: the held button ("attack"), or null (a world tap).
export function gourdPress(game, now, dir, action = null) {
  const K = gourdState(game), p = game.player, P = K.press; if (!(p.hp > 0)) return false;
  const d = typeof game.gourdAim === "function" ? game.gourdAim(dir) : (dir || { x: 1, y: 0 }), m = Math.hypot(d.x, d.y) || 1, ux = d.x / m, uy = d.y / m;
  K.where = typeof game.orreryWhere === "function" ? game.orreryWhere() : K.where;
  const ready = now >= (Number(p.attackReadyAt) || 0), buffer = Number(game.gourdBufferMs?.()) || 120;
  if (ready) throwFist(game, now, ux, uy);
  else if ((Number(p.attackReadyAt) || 0) - now <= buffer) { K.owed = 1; K.owedDx = ux; K.owedDy = uy; } // waits and fires (let go first: still thrown)
  else if (!action) return false;
  if (action && !(P.on && !P.released)) { // the hold clock starts at once, cadence or not
    if (P.on && P.vortex) dropVortex(K.vortex);
    dropPress(P); P.on = true; P.action = action; P.dx = ux; P.dy = uy;
  }
  return true;
}
function raiseWard(game, now) {
  if (!(now >= (Number(game.gourdWardReadyAt) || 0))) return false;
  game.gourdWardUntil = now + G.ward.ms; game.gourdPerfectUntil = now + wardPerfectMs(widenOf(game));
  game.gourdWardReadyAt = game.gourdWardUntil + G.ward.recharge * 1000;
  return true;
}
// Where the vortex erupts: the lock, else the auto-aimed foe within `reach`, else `ahead` tiles along the aim, cut at a wall.
function vortexSpot(game, P, out) {
  const V = G.vortex, p = game.player, px = p.x + .5, py = p.y + .45, ax = P.dragged ? P.ddx : P.dx, ay = P.dragged ? P.ddy : P.dy;
  const foe = typeof game.gourdTarget === "function" ? game.gourdTarget(reachOf(game, V.reach)) : null;
  let tx = foe && hittable(foe) ? cx(foe) : px + ax * V.ahead, ty = foe && hittable(foe) ? cy(foe) : py + ay * V.ahead;
  const d = Math.hypot(tx - px, ty - py), n = Math.ceil(d * 4); let lx = px, ly = py;
  for (let i = 1; i <= n; i++) { const x = px + (tx - px) * i / n, y = py + (ty - py) * i / n; if (!open(game, x, y)) break; lx = x; ly = y; }
  out.x = lx; out.y = ly; out.ax = d > 1e-6 ? (tx - px) / d : ax; out.ay = d > 1e-6 ? (ty - py) / d : ay;
}
function erupt(game, now) {
  const K = game.gourd, V = K.vortex; dropVortex(V);
  vortexSpot(game, K.press, V); V.on = true; V.age = 0; V.tick = 0; V.power = power(game);
  splash(K, V.x, V.y, G.vortex.radius, "erupt", .45); void now;
}
// The Tide Fist, let go in the medium band at charge `c`.
function tideFist(game, now, c) {
  const K = game.gourd, P = K.press, T = G.tide, p = game.player, px = p.x + .5, py = p.y + .45, t = K.times;
  const amount = power(game) * tideShare(c, t.medium, t.full), punch = P.dragged, ax = punch ? P.ddx : P.dx, ay = punch ? P.ddy : P.dy, reach = reachOf(game, G.fist.reach);
  let x = px + ax * T.ahead, y = py + ay * T.ahead, r = T.slam, foe = null;
  if (punch) { // the first foe on the drag's line within the reach
    let bd = Infinity; for (const e of game.enemies || []) { if (!hittable(e)) continue; const rx = cx(e) - px, ry = cy(e) - py, along = rx * ax + ry * ay, off = Math.abs(rx * ay - ry * ax); if (along < 0 || along > reach + enemyBodyRadius(e) || off > enemyBodyRadius(e) + .35 || along >= bd) continue; bd = along; foe = e; }
    if (foe) { x = cx(foe); y = cy(foe); } else { x = px + ax * reach; y = py + ay * reach; } r = T.splash;
  } else { const e = typeof game.gourdTarget === "function" ? game.gourdTarget(reach) : null; if (e && hittable(e)) { x = cx(e); y = cy(e); foe = e; } }
  { const d = Math.hypot(x - px, y - py), n = Math.ceil(d * 4); let lx = px, ly = py; for (let i = 1; i <= n; i++) { const qx = px + (x - px) * i / n, qy = py + (y - py) * i / n; if (!open(game, qx, qy)) break; lx = qx; ly = qy; } x = lx; y = ly; } // a wall stops the fist
  let landed = 0;
  for (const e of game.enemies || []) {
    if (!hittable(e) || !within(e, x, y, r) || !gourdSees(game, x, y, cx(e), cy(e))) continue;
    const n = blow(game, e, amount, now, anchoredStun(e, T.stun, T.anchoredStun), x, y, OWN); if (n > 0) landed++;
    if (!gourdAnchored(e) && !e.dead && typeof game.gourdDrag === "function") { const kx = cx(e) - px, ky = cy(e) - py, km = Math.hypot(kx, ky) || 1; game.gourdDrag(e, kx / km * T.knock, ky / km * T.knock); }
  }
  K.tide.life = T.life; K.tide.x = x; K.tide.y = y; K.tide.ax = ax; K.tide.ay = ay; K.tide.r = r; K.tide.punch = punch;
  splash(K, x, y, r, punch ? "punch" : "slam", .4);
  if (typeof game.gourdCastVisual === "function") game.gourdCastVisual(now, ax, ay, punch ? "punch" : "slam", -1); // her body: the left hand that gathered it
  if (landed) slipHit(game, now);
}
// The clap at (x, y) across aim (ax, ay) for `amount`; `w` its window; `echo` an aftershock (an Echo copy).
function clapAt(game, now, x, y, ax, ay, amount, w, echo = false) {
  const C = G.clap, K = game.gourd, nx = -ay, ny = ax;
  const side = (s) => { let d = 0; for (let t = C.step; t <= C.spread + 1e-9; t += C.step) { if (!open(game, x + nx * s * t, y + ny * s * t)) break; d = t; } return d; };
  const neg = side(-1), pos = side(1), half = C.length / 2;
  let landed = 0, o = echo ? ECHO : w === "perfect" ? PERFECT : OWN;
  if (o === PERFECT) PERFECT.rr = typeof game.chargedRelease === "function" ? Number(game.chargedRelease()) || 0 : 0;
  try {
    if (amount > 0 && Number.isFinite(amount)) for (const e of game.enemies || []) {
      if (!hittable(e)) continue; const rx = cx(e) - x, ry = cy(e) - y, along = rx * ax + ry * ay, across = rx * nx + ry * ny, slack = Math.max(0, enemyBodyRadius(e) - .38) + .2;
      if (Math.abs(along) > half + slack || across < -neg - slack || across > pos + slack || !gourdSees(game, x, y, cx(e), cy(e))) continue;
      if (blow(game, e, amount, now, anchoredStun(e, C.stun, C.anchoredStun), x, y, o) > 0) landed++;
    }
  } finally { PERFECT.rr = 0; }
  const fx = K.clap; fx.life = C.life; fx.x = x; fx.y = y; fx.ax = ax; fx.ay = ay; fx.neg = neg; fx.pos = pos; fx.kind = w; fx.echo = echo; fx.vortex = false;
  if (landed && !echo) slipHit(game, now);
  return landed;
}
function clapVortex(game, now, auto) {
  const K = game.gourd, V = K.vortex; if (!V.on) return;
  const w = clapWindow(V.age, widenOf(game), auto), amount = V.power * clapShare(w);
  clapAt(game, now, V.x, V.y, V.ax, V.ay, amount, w, false); K.clap.vortex = true;
  if (w === "perfect") game.message = G.messages.perfect;
  queueEchoes(game, "clap", V.x, V.y, V.ax, V.ay, null, amount, 1, false);
  dropVortex(V); game.gourdVortexReadyAt = now + G.vortex.cooldown * 1000; K.press.vortex = false; K.press.spent = true;
}
function tickVortex(game, dt, now, held, drag) {
  const K = game.gourd, V = K.vortex, Z = G.vortex; if (!V.on) return;
  V.age += dt;
  if (held && drag && drag.k > 0) { const s = Z.drag * Math.min(1, drag.k) * dt, nx = V.x + drag.x * s, ny = V.y + drag.y * s; if (open(game, nx, ny)) { V.x = nx; V.y = ny; } }
  const R = Z.radius * (typeof game.gourdPierce === "function" && game.gourdPierce() ? 1.3 : 1);
  for (const e of game.enemies || []) { if (V.n >= V.grab.length) break; if (!hittable(e) || gourdAnchored(e) || !within(e, V.x, V.y, R)) continue; let had = false; for (let i = 0; i < V.n; i++) if (V.grab[i] === e.id) had = true; if (!had) V.grab[V.n++] = e.id; }
  for (let i = 0; i < V.n; i++) { // the engulfed are drawn to the eye through the collision mover; one that slips `slip` away is let go
    const e = findFoe(game, V.grab[i]), d = e ? Math.hypot(V.x - cx(e), V.y - cy(e)) : Infinity;
    if (!e || !hittable(e) || d > R + Z.slip) { V.grab[i] = V.grab[V.n - 1]; V.grab[V.n - 1] = null; V.n--; i--; continue; }
    if (d > Z.hug && typeof game.gourdDrag === "function") { const step = Math.min(Z.pull * dt, d - Z.hug); game.gourdDrag(e, (V.x - cx(e)) / d * step, (V.y - cy(e)) / d * step); }
  }
  V.tick += dt;
  while (V.tick >= Z.tick) { V.tick -= Z.tick; let landed = 0;
    for (const e of game.enemies || []) { if (!hittable(e) || !within(e, V.x, V.y, R)) continue; const n = blow(game, e, V.power * Z.tickShare, now, 0, V.x, V.y, TICK); if (n > 0) { landed++; soakFoe(e, now, Z.soak, relicStatusDuration(game.save)); let held2 = false; for (let i = 0; i < V.n; i++) if (V.grab[i] === e.id) held2 = true; if (held2) game.pullBuild?.(e, n, now); } }
    if (landed) slipHit(game, now, true); }
  if (V.age >= Z.churnMax) clapVortex(game, now, true);
}
// Gourd ticks pass glyphs through the pulse gate (game.ts gourdBlow reads this): foe `e` at most once each `pulse.icd` s.
export const gourdProc = (game, e, now) => pulseGate(game?.gourd, G.vortex.pulse, game.gourd.procAt, e, now);
function cancelHold(game, now, dodge) {
  const K = game.gourd; if (K.press.on && K.press.vortex) dropVortex(K.vortex);
  dropPress(K.press);
  if (dodge && now < (Number(game.gourdWardUntil) || 0)) { game.gourdWardUntil = now; game.gourdPerfectUntil = 0; }
}
// Every frame while the gourd is in hand (game.ts update). `input`: the frame's input (held, aimDrag).
const DRAG = { x: 0, y: 0, k: 0 };
export function tickGourd(game, dt, now, input = null) {
  const K = game.gourd; if (!K) return;
  const p = game.player, where = typeof game.orreryWhere === "function" ? game.orreryWhere() : K.where;
  if (K.where !== where || !equipped(game) || !(p.hp > 0)) { clearGourd(game); K.where = where; K.slip.n = 0; K.slip.max = false; return; }
  refillPulse(K, G.vortex.pulse, dt);
  for (const f of K.splashes) if (f.life > 0) f.life = Math.max(0, f.life - dt);
  if (K.clap.life > 0) K.clap.life = Math.max(0, K.clap.life - dt); if (K.tide.life > 0) K.tide.life = Math.max(0, K.tide.life - dt);
  const P = K.press, dodging = now < (Number(p.dodgeUntil) || 0), stunned = now < (Number(p.stunnedUntil) || 0), casting = now < (Number(p.castUntil) || 0);
  if (P.on && (dodging || stunned || casting)) cancelHold(game, now, dodging);
  if (K.owed && now >= (Number(p.attackReadyAt) || 0) && !stunned) { K.owed = 0; throwFist(game, now, K.owedDx, K.owedDy); }
  const held = !!(P.on && input?.held?.(P.action || "attack"));
  if (P.on) {
    if (!held && !P.released) { // let go: the tier it reached decides
      P.released = true;
      const c = P.held - G.hold.grace, t = K.times;
      if (P.vortex && K.vortex.on) clapVortex(game, now, false);
      else if (!P.spent && c >= t.medium) tideFist(game, now, c);
      dropPress(P);
    } else if (held) {
      P.held += dt;
      const raw = input?.aimDrag?.(P.action || "attack"), D = G.tiers; DRAG.k = 0;
      if (raw && Math.hypot(raw.x, raw.y) > 14 && typeof game.aimDragWorld === "function") { const w = game.aimDragWorld(raw.x, raw.y, 90); if (w) { const m = Math.hypot(w.x, w.y); if (m > 1e-6) { P.dragged = true; P.ddx = w.x / m; P.ddy = w.y / m; P.dk = Math.min(1, m); DRAG.x = P.ddx; DRAG.y = P.ddy; DRAG.k = P.dk; } } }
      gourdTierTimes(scaleOf(game), K.times); void D;
      if (!P.ward && P.held >= G.hold.grace) { P.ward = true; raiseWard(game, now); }
      const t = K.times, ready = now >= (Number(game.gourdVortexReadyAt) || 0);
      if (!ready && !P.vortex) P.held = Math.min(P.held, G.hold.grace + t.full - 1e-3); // on cooldown: the charge stops at the medium band's top
      const c = P.held - G.hold.grace, tier = P.spent ? 0 : c >= t.full ? 2 : c >= t.medium ? 1 : 0;
      if (tier > P.tier) { P.tier = tier; K.cue = tier; game.gourdBuzz = tier; }
      if (tier === 2 && !P.vortex && !P.spent && ready) { P.vortex = true; erupt(game, now); }
    }
  }
  tickVortex(game, dt, now, held, DRAG.k > 0 ? DRAG : null);
  for (const q of K.queue) { if (!q.on) continue; q.left -= dt; if (q.left <= 0) { q.on = false; fireQueued(game, q, now); } }
  for (const r of K.ripples) if (r.on) tickRipple(game, r, dt, now);
  for (const r of K.extras) if (r.on) tickRipple(game, r, dt, now);
  for (const q of K.pools) { if (!q.on) continue; q.left -= dt; if (q.left <= 0) { q.on = false; continue; } for (const e of game.enemies || []) if (hittable(e) && within(e, q.x, q.y, G.crash.pool.radius)) soakFoe(e, now, G.crash.pool.soak, relicStatusDuration(game.save)); }
  tickSlip(game, dt, now);
  tickStatic(game, dt, now); // Static Tide: full Soaked foes discharge; Conduit's fields
}

// ---------------------------------------------------------------- the parry (spell-aegis.ts parryBlow, game.ts update)
// Whether a blow landing now falls in the gourd's perfect window (not a grab: the caller checks that).
export const gourdPerfectOpen = (game, now) => now < (Number(game?.gourdPerfectUntil) || 0) && now < (Number(game?.gourdWardUntil) || 0);
export const gourdWardOpen = (game, now) => now < (Number(game?.gourdWardUntil) || 0);
// The perfect parry: one a ward; the attacker within reach staggers; Riptide; the recharge refunded; Riptide Counter fills the
// charge. No reflect. Returns whether a foe was staggered.
export function gourdPerfectParry(game, now, foe, staggerClassOf = null) {
  const R = G.riptide, p = game.player, K = gourdState(game);
  game.gourdPerfectUntil = 0; game.gourdWardReadyAt = Math.min(Number(game.gourdWardReadyAt) || 0, Number(game.gourdWardUntil) || now);
  const counter = passiveOn(game);
  game.gourdRiptideUntil = now + R.ms + (counter ? R.counterMs : 0); game.gourdParryFlashAt = now; game.parryCue = true;
  let staggered = false;
  if (foe && !foe.dead && !unharmablePerson(foe) && !foe.staggerImmune && !foe.untargetable && (game.enemies || []).includes(foe) && Math.hypot(foe.x - p.x, foe.y - p.y) <= R.reach) {
    const big = typeof staggerClassOf === "function" ? !!staggerClassOf(foe) : !!(foe.boss || foe.worldBeast || foe.eliteId);
    foe.hitStun = Math.max(Number(foe.hitStun) || 0, big ? R.stun * R.bossShare : R.stun); foe.hitFlash = Math.max(Number(foe.hitFlash) || 0, .18); staggered = true;
  }
  if (typeof game.hitStopConnect === "function") game.hitStopConnect(now, "parry", staggered ? [foe] : []);
  const P = K.press;
  if (counter && P.on && !P.released && !P.vortex && !P.spent) { // Riptide Counter: the charge fills at once
    gourdTierTimes(scaleOf(game), K.times); const ready = now >= (Number(game.gourdVortexReadyAt) || 0);
    P.ward = true; P.held = Math.max(P.held, G.hold.grace + (ready ? K.times.full : K.times.medium) + 1e-6);
  }
  game.message = counter ? G.messages.counter : G.messages.parry;
  splash(K, p.x + .5, p.y + .45, .9, "parry", .45);
  return staggered;
}
// Riptide's bonus on a hit (hit-cast-passives.ts passiveHit): melee, a tool shot, or 0.
export function riptideBonus(game, now, melee, tool) {
  if (!(now < (Number(game?.gourdRiptideUntil) || 0))) return 0;
  return melee ? G.riptide.bonus : tool ? G.riptide.toolBonus : 0;
}

// ---------------------------------------------------------------- the find and the forge (the Driver's Whip's pattern)
// One find per world: a wayfarer's shrine with a cracked gourd in the open world, laid after generation as the very last object
// of its section (game.ts loadArea, after the Nunchaku's rack), in a section chosen from the seed among those not yet explored
// when it is first chosen, so no ground a journey has seen changes. A new placement rule takes a new key, never this one.
export const GOURD_FIND = Object.freeze({
  v: 1, key: "benders-gourd-find:v1", ring: Object.freeze({ min: 26, max: 40 }), tries: 64, scent: 1, away: 5, edge: 2,
  name: "A wayfarer's shrine with a cracked gourd", opened: "A wayfarer's shrine, its niche empty", drawn: 1.4,
});
// Sela's forge, once the shrine is found.
export const GOURD_RECIPE = Object.freeze({ cinderIron: 10, lumenDust: 8 });
const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);
const record = (save) => (plain(save?.bendersGourd) && save.bendersGourd.v === 1 ? save.bendersGourd : ensureBendersGourd(save));
export const gourdRecipeOpen = (save) => record(save)?.unlocked === true;
export function gourdItem(save, forged = false) {
  const T = forged ? G.forged : G.item, level = Math.max(1, Math.floor(Number(save?.level) || 1)), pw = level + T.above, n = forged ? record(save).forged : 0;
  return { id: forged ? `${G.key}-forged-${n}` : G.key, name: G.name, slot: "primary", power: pw, basePower: pw, upgradeRank: 0, property: G.property, tier: T.tier, affixes: [] };
}
export function forgeBendersGourd(save, store) {
  const R = GOURD_RECIPE, m = (save.materials ||= {}), iron = Math.max(0, Number(m.cinderIron) || 0), dust = Math.max(0, Number(m.lumenDust) || 0);
  if (!gourdRecipeOpen(save)) return { ok: false, message: "Find the wayfarer's shrine first: its cracked gourd teaches Sela the shape." };
  if (iron < R.cinderIron || dust < R.lumenDust) return { ok: false, message: `A ${G.name} takes ${R.cinderIron} cinder iron and ${R.lumenDust} lumen dust (you have ${iron} and ${dust}).` };
  const F = record(save); F.forged += 1; const item = gourdItem(save, true);
  if (typeof store === "function" && store(item) === false) { F.forged -= 1; return { ok: false, message: "Your pack is full." }; }
  m.cinderIron = iron - R.cinderIron; m.lumenDust = dust - R.lumenDust;
  return { ok: true, item, message: `Sela shapes a new ${G.name} (${R.cinderIron} cinder iron, ${R.lumenDust} lumen dust). It is in your pack.` };
}
export function gourdFindCandidate(seed, i) {
  const h = hashSeed(`${seed}:${GOURD_FIND.key}:${i}`), R = GOURD_FIND.ring, d = R.min + (h % (R.max - R.min + 1)), t = (h >>> 8) % (4 * d), q = Math.floor(t / d), k = t % d;
  return q === 0 ? { rx: d - k, ry: k } : q === 1 ? { rx: -k, ry: d - k } : q === 2 ? { rx: k - d, ry: -k } : { rx: k, ry: k - d };
}
export function chooseGourdFind(save, from = 0) {
  const F = record(save); if (!F) return null;
  if (F.find && from <= F.find.i) return F.find;
  const explored = plain(save.explored) ? save.explored : {};
  for (let i = from; i < from + GOURD_FIND.tries; i++) { const c = gourdFindCandidate(save.seed, i); if (!explored[`${c.rx},${c.ry}`]) return (F.find = { v: GOURD_FIND.v, i, rx: c.rx, ry: c.ry, state: "waiting" }); }
  return (F.find = null);
}
const HAZARD = /water|lava|pit|chasm|canyon|void|Gate|wall|Wall|sea|Sea|shoal|marsh|ice/;
function openTiles(map) { // the tiles the find's own rule allows, in map order
  const w = map.width || Math.round(Math.sqrt(map.tiles.length)) || 32, h = Math.floor(map.tiles.length / w), entry = map.entry || { x: w / 2, y: h / 2 }, E = GOURD_FIND.edge;
  const taken = new Set((map.objects || []).map((o) => `${Math.round(o.x)},${Math.round(o.y)}`)), spots = [];
  for (const t of map.tiles) if (t && !t.blocked && !t.environment && !t.structure && !t.chasm && !t.elev && t.x >= E && t.y >= E && t.x < w - E && t.y < h - E && Math.hypot(t.x - entry.x, t.y - entry.y) >= GOURD_FIND.away && !taken.has(`${t.x},${t.y}`) && !HAZARD.test(String(t.kind))) spots.push(t);
  return spots;
}
// The find's tile (FIND_PLACE.v 2: reachable; landscape.ts reachableFindTile keeps the hash's own tile when it is).
function openSpot(map, seed, rx, ry) { return reachableFindTile(map, openTiles(map), hashSeed(`${seed}:${GOURD_FIND.key}-at:${rx},${ry}`)); }
export const gourdShrineObject = (find) => ({ id: `gourd-shrine:${find.rx},${find.ry}`, kind: "gourdShrine", name: find.state === "opened" ? GOURD_FIND.opened : GOURD_FIND.name, x: find.x, y: find.y, state: find.state === "opened" ? "opened" : "closed", actions: find.state === "opened" ? [] : ["open"], actionLabels: { open: "Take the gourd from the shrine" } });
export function layGourdFind(map, save, rx, ry, firstSeen) {
  if (!map?.tiles?.length) return null;
  const f = chooseGourdFind(save); if (!f || f.rx !== rx || f.ry !== ry || f.home?.in) return null; /* phase 2: one kept in a crossing is laid there (treasure-annex.ts) */
  if (!Number.isFinite(f.x)) {
    const at = firstSeen && !map.settlement ? openSpot(map, save.seed, rx, ry) : null;
    if (!at) { if (!homePass(save, f, "bendersGourd")) chooseGourdFind(save, f.i + 1); return null; } /* a re-homed site passes on round its new place (relic-hunter.ts RELIC_LEADS.rehome) */
    f.x = at.x; f.y = at.y; f.place = FIND_PLACE.v;
  } else if (!(f.place >= FIND_PLACE.v)) settleFindSpot(map, f, openTiles(map)); // laid before FIND_PLACE.v 2: a waiting find in a walled pocket moves once to reachable ground
  if (map.objects?.some((o) => o.kind === "gourdShrine")) return null;
  const o = gourdShrineObject(f); (map.objects ||= []).push(o); return o;
}
export function gourdScent(save, rx, ry) {
  const f = save?.bendersGourd?.find; if (!f || f.state !== "waiting") return null;
  const dx = f.rx - rx, dy = f.ry - ry; if ((!dx && !dy) || Math.max(Math.abs(dx), Math.abs(dy)) > GOURD_FIND.scent) return null;
  const way = `${dy < 0 ? "north" : dy > 0 ? "south" : ""}${dx > 0 ? "east" : dx < 0 ? "west" : ""}`;
  return `A sound of water poured slowly, where no stream runs: something waits to the ${way}, a section off.`;
}
export function openGourdShrine(save, o, store) {
  const F = record(save), f = F?.find;
  if (o?.kind !== "gourdShrine" || !f) return { ok: false, first: false, message: "Nothing here to take." };
  if (f.state === "opened") { Object.assign(o, { state: "opened", actions: [], name: GOURD_FIND.opened }); return { ok: true, first: false, message: "The niche is empty now." }; }
  const item = gourdItem(save, false);
  if (typeof store === "function" && store(item) === false) return { ok: false, first: false, message: "Your pack is full: make room to take the gourd." };
  Object.assign(o, { state: "opened", actions: [], name: GOURD_FIND.opened });
  f.state = "opened"; F.unlocked = true;
  return { ok: true, first: true, item, message: `A wayfarer's shrine: a cracked gourd sits in its niche, and the water in it moves when you do. The ${G.name} is yours. Sela can shape more now: ${GOURD_RECIPE.cinderIron} cinder iron and ${GOURD_RECIPE.lumenDust} lumen dust at her forge.` };
}
registerFindObject("bendersGourd", gourdShrineObject); // phase 2: a treasure annex may keep it (relic-hunter.ts RELIC_LEADS.rehome.annexShare)
