// The Rampart Staff (Tim, 2026-12-18): a Bo staff that turns Defense into offense. A primary that scales with Resolve (the Defense
// stat) and, at a half, Focus (items.ts SCALING_BLENDS['resolve+focus'], read through game.ts weaponBonus as every primary is), with
// Tenet Mastery (game.ts tenetMastery: Might Mastery's curve read from Resolve ranks). Every number is in RAMPART_STAFF below; the
// item's identity is items.ts RAMPART_ITEM; game.ts supplies the hooks (rampartBlow, rampartHitBase, rampartLadder, rampartHoldTick,
// rampartRelease, rampartVisual) and calls in at the swing's contact, on each hit, in the frame's damage tally and every frame.
// rampart-staff-view.ts draws it in Standard View, rampart-staff-cv.ts in Close View; rampart-staff-find.ts finds and forges it.
//
// 1. THE CHAIN (melee-swing.ts PRIMARY_SWINGS['rampart-staff']): SPIN, a whole turn round her; TWIST, both ends whipping across the
//    front; SLAM, the overhead blow. Each is a weighted swing (wind-up, swept strike, follow-through), in every area and both views.
// 2. WHY DEFENSE PAST THE SOFT CAP COUNTS (kit-only: these hold only while the Rampart Staff is her equipped primary; the global
//    damage-reduction curve, stages.ts DAMAGE_REDUCTION, is untouched for every other build). The gear reduction above the soft cap
//    (`excess`: the raw sum of Resolve, armour, charm, wards and boons past DAMAGE_REDUCTION.soft, read back from characterStats'
//    curved value: rawReduction) is the part the curve squashes. With the staff it is never wasted:
//    - FORTITUDE: her staff blows deal × (1 + min(`fortitude.cap`, `fortitude.k` × excess^`fortitude.exp`)).
//    - TENACITY: every blow she takes is × (1 - `tenacity.max` × excess / (excess + `tenacity.knee`)), in game.ts damageTakenScale
//      beside the other layers (the floor, DAMAGE_LAYERS.floor, still lets at least a tenth of a blow land).
//    - THE PSIONIC SHIELD (Tim: "like an extra health bar... a barrier that absorbs the damage first... it doesn't reduce the damage
//      ... after it gets depleted, there has to be some cooldown"): a barrier of maxHp × `shield.share` × n / (n + `shield.knee`),
//      where n is her Resolve ranks above the soft cap (excess / .02, never more than her invested Resolve ranks), never more than
//      `shield.share` of maximum health. It takes blows before her health (game.ts absorb chain). Unbroken, it refills at `regen`
//      of its size a second once `idle` s pass without a blow. Emptied, it BREAKS: nothing for `breakCooldown` s, then it grows back
//      from empty over `rebuild` s. What it absorbs fills Ballast.
// 3. BALLAST (the meter that turns what her defence stopped into force): every blow she takes adds the damage her gear, Tenacity and
//    her guard turned aside, plus what the shield absorbed, `perHp` points for her whole maximum health's worth (× `guardMul` while she
//    braces), at most `rate` a second; at most `max` (`tenet.max` with Tenet). It holds `hold` s after the last gain, then drains
//    `drain` a second. A Riposte adds `riposte`. Groundswell and Stonewake spend it all for more force.
// 4. THE LADDER (weapon-arts.ts hands the staff's charge here: three presses arm it, hold past the grace; every band spends it).
//    While she holds a charge the staff is braced across her body: blows are × `guard.brace` and fill Ballast × `ballast.guardMul`.
//    SMALL (let go before `bands.small`): IRONWOOD GUARD, a stance for `ironwood.seconds` s (blows × `ironwood.taken`) whose first
//    `ironwood.perfect` s are the RIPOSTE window: a blow (contact, shot or pack bolt) in it is wholly turned aside (spell-aegis.ts
//    parryBlow; command grabs never), its attacker within `ironwood.reach` staggered `stun` s, Ballast + `ballast.riposte`, and her
//    next staff blow within `reboundSeconds` s is × (1 + `rebound`). MEDIUM: GROUNDSWELL, a low sweeping spin round her (`radius`,
//    `share` of a hit + `perBallast` a Ballast point, knocking foes back). FULL (from `bands.full`, the charge ring's perfect window):
//    STONEWAKE, a vaulting slam (`radius`, `share` + `perBallast` a point, × the perfect bonus in the window) that leaves a fissure
//    for `fissure.seconds` s (ticks of `fissure.share` every `fissure.tick` s, building Encumbered). A band on cooldown fizzles and
//    keeps the charge.
// 5. KEYNOTE (awakened): every `keynote.every`-th slam rings out from her: a ring of `keynote.share` of a hit within `keynote.radius`.
// 6. TENET (a Transit Lattice passive, only with the staff): Ballast holds up to `tenet.max`, the Riposte window is × `tenet.widen`,
//    and the Psionic Shield starts refilling after `tenet.idle` s instead of `shield.idle`.
//
// Bounded: flashes, cracks and fissures are fixed pools made once; nothing allocates per frame. Runtime game.rampart; saved for exact
// resume at playerRuntime.rampartStaff (savedRampart / restoreRampart): Ballast and its clocks, the shield and its break, the stance,
// Rebound, the cooldowns and the slam count, clamped on restore. Cracks, flashes and fissures end on a reload or a new area; death ends all.
//
// Phase 2 (the Skull Clamp, skull-clamp.ts): its notes, refrains and Codas are its own; here it grants the shield (shieldStrength)
// and its Ironmind refrain folds into the damage taken and Ballast's gain (CLAMP_TAKEN, CLAMP_BALLAST). Nothing here reads the Tool.
import { unharmablePerson } from './townsfolk.js?v=r1575-4d4906dfd971';
import { latticePassives } from './transit-lattice.js?v=r1575-4d4906dfd971';
import { RAMPART_ITEM, isRampartStaff, isSkullClamp } from './items.js?v=r1575-4d4906dfd971';
import { ladderPerfect, windowOf, perfectMessage, PERFECT_BONUS } from './charge-ring.js?v=r1575-4d4906dfd971';

const f = Object.freeze;
const FISSURE_MAX = 3; // stonewake.fissure.max and its pool (Tim, 2026-12-19)
export const RAMPART_STAFF = f({
  key: RAMPART_ITEM.key, name: RAMPART_ITEM.name, property: RAMPART_ITEM.property, weapon: 'rampart-staff', version: 1,
  profile: RAMPART_ITEM.profile, // items.ts (its identity table, so items.ts reads it without this module)
  scaling: 'resolve+focus', // items.ts SCALING_BLENDS: Resolve whole, Focus at a half; Tenet Mastery (game.ts tenetMastery)
  rankShare: .02, // the raw reduction one Resolve rank adds (game.ts characterStats: (Resolve - 1) × .02)
  fortitude: f({ k: .12, exp: .6, cap: .45 }),
  tenacity: f({ max: .25, knee: 1.5 }),
  shield: f({ share: .35, knee: 40, idle: 3, regen: .25, breakCooldown: 12, rebuild: 3 }),
  ballast: f({ max: 100, perHp: 250, guardMul: 2, rate: 25, hold: 4, drain: 8, riposte: 25 }),
  guard: f({ brace: .65 }),
  bands: f({ small: .6, full: 2, max: 2.8 }),
  breath: f({ span: 2, longCap: 1.6 }),
  ironwood: f({ seconds: 1.4, perfect: .32, taken: .5, cooldown: 4, reach: 4, stun: .6, bossShare: .3, rebound: .6, reboundSeconds: 3 }),
  groundswell: f({ radius: 2.4, share: 4.5, perBallast: .05, knock: 1, stun: .35, cooldown: 5 }),
  stonewake: f({ radius: 3, share: 7, perBallast: .05, stun: .5, cooldown: 8, fissure: f({ seconds: 3, radius: 1.6, tick: .5, share: .25, pull: 1, max: FISSURE_MAX }) }), // fissure.max (Tim, 2026-12-19): up to three on the ground at once; a fourth replaces the oldest
  keynote: f({ every: 3, radius: 2.6, share: .9, stun: .2 }),
  tenet: f({ id: 'tenet', field: 'field:tenet', name: 'Tenet', max: 150, widen: 1.5, idle: 2 }),
  // Fault Line (a Transit Lattice passive, Tim 2026-12-19): with a Psionic Shield source (the staff, or the Skull Clamp alone at half).
  // PRESSURE: her damage x (1 + `pressure` x the shield's missing share; the whole of it while broken or rebuilding).
  // SHATTER: whenever the shield breaks it bursts round her, `shatter.radius` tiles, for the shield's maximum x `shatter.factor`.
  // SHIELD CHARGE: what the shield absorbs fills it (full at `charge.fill` x the shield's maximum, cumulative). Full, Ironwood Guard
  // (or, with the Clamp alone, a Perform with no refrain spelled) spends it: the shield up, DETONATE (a Shatter x how full the
  // shield was, then the break); broken or rebuilding, REFORGE (whole at once, no cooldown).
  faultLine: f({ id: 'fault-line', field: 'field:fault-line', name: 'Fault Line', pressure: .25, shatter: f({ radius: 3, factor: 6, stun: .4, knock: .8 }), charge: f({ fill: 1 }) }),
  pools: f({ flashes: 12, cracks: 6, fissures: FISSURE_MAX, hits: 16 }), // fissures: stonewake.fissure.max
  look: f({
    wood: '#9a7048', woodDark: '#4e3622', woodLit: '#c09466', iron: '#e2b04e', ironDark: '#8a6420', wrap: '#d9c49a', // 2026-12-19: lighter wood, bright bronze caps (`iron` keeps its name: the caps)
    psi: '#8fe3ff', psiDeep: '#2f6f9a', psiGlow: '#d9f6ff', ballast: '#e0b45c', ballastDeep: '#7a5418', crack: '#2a1d14', crackLit: '#e0b45c',
    ring: f({ track: '#121a20', small: '#8fe3ff', medium: '#e0b45c', full: '#ffdf8a' }),
  }),
  messages: f({
    cooldown: 'Not yet: the staff is still settling.', guard: 'Ironwood Guard.', riposte: 'Riposte!',
    groundswell: 'Groundswell!', stonewake: 'Stonewake!', stonewakePerfect: 'Stonewake', broken: 'The Psionic Shield breaks!', restored: 'The Psionic Shield holds again.', detonate: 'Fault Line: the shield detonates!', reforge: 'Fault Line: the shield reforged!',
  }),
});
const R = RAMPART_STAFF;
// The gear damage-reduction curve, restated from stages.ts DAMAGE_REDUCTION (this module is imported inside the Close View's model
// cycle, where stages.ts and world.ts may not have loaded yet; tests/rampart-staff.test.ts keeps the two equal).
export const RAMPART_CURVE = f({ soft: .45, cap: .8, knee: 1 });
const DAMAGE_REDUCTION = RAMPART_CURVE;

// ---------------------------------------------------------------- who holds what (memoised: no allocation a frame)
const HELD = { list: undefined, len: -1, tenet: false, fault: false };
function passives(save) {
  const list = latticePassives(save);
  if (HELD.list !== list || HELD.len !== list.length) { HELD.list = list; HELD.len = list.length; HELD.tenet = list.includes(R.tenet.field); HELD.fault = list.includes(R.faultLine.field); }
  return HELD;
}
// The kit: the Rampart Staff is her equipped primary (Fortitude, Tenacity, the Psionic Shield and Ballast hold, whichever slot is in hand).
export const rampartKit = (save) => isRampartStaff(save?.equipment?.primary);
export const rampartInHand = (save) => rampartKit(save) && save?.activeWeaponSlot !== 'secondary';
export const tenetOn = (save) => rampartKit(save) && passives(save).tenet;
export const faultLineOn = (save) => shieldStrength(save) > 0 && passives(save).fault; // Fault Line: any shield source
const maxHp = (game) => Math.max(1, Number(game?.save?.maxHp) || 60);
const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(Number(v)) ? Number(v) : lo));

// ---------------------------------------------------------------- Defense past the soft cap
// The raw gear reduction behind characterStats' curved one (game.ts reductionCurve, inverted): linear to `soft`, then
// soft + (cap - soft) × x / (x + knee). Never NaN; a value at or past the cap reads as a very large raw sum (bounded).
export function rawReduction(dr) {
  const D = DAMAGE_REDUCTION, y = Math.max(0, Number(dr) || 0); if (y <= D.soft) return y;
  const room = Math.max(1e-6, D.cap - Math.min(y, D.cap - 1e-6)); return Math.min(1e4, D.soft + D.knee * (Math.min(y, D.cap - 1e-6) - D.soft) / room);
}
export const excessReduction = (dr) => Math.max(0, rawReduction(dr) - DAMAGE_REDUCTION.soft);
export const fortitude = (dr) => Math.min(R.fortitude.cap, R.fortitude.k * excessReduction(dr) ** R.fortitude.exp);
export const tenacity = (dr) => { const x = excessReduction(dr); return R.tenacity.max * x / (x + R.tenacity.knee); };
// Her Resolve ranks above the soft cap: what the excess would take in Resolve, never more than the Resolve she has put in.
export function excessRanks(save, dr) { const res = Math.max(0, Math.floor(Number(save?.stats?.Resolve) || 1) - 1); return Math.max(0, Math.min(res, excessReduction(dr) / R.rankShare)); }
// `strength` (0..1): the share of the shield its source grants (shieldStrength). The cap scales with it, so a half source caps at half.
export function shieldMax(save, dr, hp = Number(save?.maxHp) || 60, strength = 1) { const n = excessRanks(save, dr), k = Math.max(0, Math.min(1, Number(strength) || 0)); return Math.max(0, hp) * k * Math.min(R.shield.share, R.shield.share * n / (n + R.shield.knee)); }
// What grants the Psionic Shield, and how much of it: the Rampart Staff in full. Phase 2 (Tim, 2026-12-18): the Skull Clamp grants
// it too, at full strength with the staff and at `clampAlone` (half: about 17.5% of maximum health at the cap) without it; it adds
// its row here and nothing else changes (the tick, the absorb chain and the HUD read only this).
export const SHIELD_SOURCES = f({ staff: 1, clampAlone: .5 });
export const shieldStrength = (save) => (rampartKit(save) ? SHIELD_SOURCES.staff : isSkullClamp(save?.equipment?.secondary) ? SHIELD_SOURCES.clampAlone : 0); // the Skull Clamp alone: half (skull-clamp.ts)
// The staff's guard while a blow lands (game.ts damageTakenScale): the brace while she holds a charge, the Ironwood stance, set
// each frame by tickRampart and cleared when the staff is put away. Keyed by the save (as Earth Resolve's guard is).
export const RAMPART_GUARD = new WeakMap();
// The kit's whole share of a blow (game.ts damageTakenScale): Tenacity and the guard. Exactly 1 without the staff.
export function rampartTakenScale(save, dr) { const mind = CLAMP_TAKEN.get(save) ?? 1; if (!rampartKit(save)) return mind; return (1 - tenacity(dr)) * (RAMPART_GUARD.get(save) ?? 1) * mind; }
// The Skull Clamp's Ironmind refrain (skull-clamp.ts, set each frame while it sounds): the share of a blow she takes, and Ballast's
// gain multiple. Here, keyed by the save, so this module needs nothing of the Clamp's (the Clamp imports this one).
export const CLAMP_TAKEN = new WeakMap(), CLAMP_BALLAST = new WeakMap();

// ---------------------------------------------------------------- state (game.rampart)
const newFlash = () => ({ life: 0, max: 1, kind: '', x: 0, y: 0, r: 0, a: 0 });
const newCrack = () => ({ on: false, x: 0, y: 0, a: 0, r: 0, life: 0, max: 1, seed: 0 });
const newFissure = () => ({ on: false, x: 0, y: 0, r: 0, left: 0, tick: 0, power: 0, seed: 0, born: 0 });
export function rampartState(game) {
  return (game.rampart ||= {
    where: typeof game.orreryWhere === 'function' ? game.orreryWhere() : '',
    ballast: 0, hold: 0, bucket: 0,
    shield: { hp: 0, idle: 0, broken: 0, rebuild: 0, max: 0, flash: 0, ripple: 0, hitA: 0 }, // ripple/hitA: presentation only (where the last blow met it)
    stance: 0, perfect: 0, rebound: 0, charge: 0, cd: { stance: 0, groundswell: 0, stonewake: 0 }, slams: 0, seq: 0, band: '', bandFlash: 0, braced: false,
    flashes: Array.from({ length: R.pools.flashes }, newFlash),
    cracks: Array.from({ length: R.pools.cracks }, newCrack),
    fissures: Array.from({ length: R.stonewake.fissure.max }, newFissure), seq2: 0,
    stats: { ballast: 0, spent: 0, prevented: 0, absorbed: 0, breaks: 0, shatters: 0, detonates: 0, reforges: 0, ripostes: 0, guards: 0, groundswells: 0, stonewakes: 0, perfects: 0, keynotes: 0, fissureTicks: 0, rebounds: 0 },
  });
}
export function clearRampartField(game) {
  const K = game.rampart; if (!K) return;
  for (const q of K.flashes) q.life = 0;
  for (const c of K.cracks) c.on = false;
  for (const q of K.fissures) q.on = false;
}
export function clearRampart(game) {
  const K = game.rampart; if (!K) return;
  clearRampartField(game);
  K.ballast = 0; K.hold = 0; K.stance = 0; K.perfect = 0; K.rebound = 0; K.charge = 0; K.band = ''; K.braced = false;
  const S = K.shield; S.hp = 0; S.idle = 0; S.broken = 0; S.rebuild = 0; S.flash = 0;
  if (game.save) { RAMPART_GUARD.delete(game.save); PRESSURE.delete(game.save); }
}
export function liveRampart(game) {
  const K = game.rampart, n = { flashes: 0, cracks: 0, fissures: 0 }; if (!K) return n;
  for (const q of K.flashes) if (q.life > 0) n.flashes++;
  for (const c of K.cracks) if (c.on) n.cracks++;
  for (const q of K.fissures) if (q.on) n.fissures++;
  return n;
}
function flash(K, kind, x, y, r, life = .4, a = 0) {
  let s = K.flashes[0]; for (const q of K.flashes) { if (!(q.life > 0)) { s = q; break; } if (q.life < s.life) s = q; }
  s.life = life; s.max = life; s.kind = kind; s.x = x; s.y = y; s.r = r; s.a = a;
}
function crack(K, x, y, a, r, life = 1.2) {
  let c = K.cracks[0]; for (const q of K.cracks) { if (!q.on) { c = q; break; } if (q.life < c.life) c = q; }
  c.on = true; c.x = x; c.y = y; c.a = a; c.r = r; c.life = life; c.max = life; c.seed = (++K.seq * 2.399) % 6.283;
}
const hittable = (e) => !!e && !e.dead && !e.untargetable && !e.hidden && !unharmablePerson(e) && Number(e.hp) > 0;
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const fx = (e) => e.x + .5, fy = (e) => e.y + .45;
const centreX = (game) => game.player.x + .5, centreY = (game) => game.player.y + .45;
const blow = (game, e, amount, now, stun = 0, x = fx(e), y = fy(e), knock = 0) => Number(typeof game.rampartBlow === 'function' ? game.rampartBlow(e, amount, now, stun, x, y, knock) : 0) || 0;
const hitBase = (game, now) => Math.max(0, Number(typeof game.rampartHitBase === 'function' ? game.rampartHitBase(now) : 0) || 0);
const drDerived = (game) => { const d = typeof game.derivedStats === 'function' ? game.derivedStats() : null; return Number(d?.damageReduction) || 0; };
const ballastMax = (save) => (tenetOn(save) ? R.tenet.max : R.ballast.max);

// ---------------------------------------------------------------- damage
// The staff's multiple on a blow of hers: Fortitude, and a Riposte's Rebound on her next blow (spent by rampartContact).
export function rampartDamageScale(game, rebound = false, dr = drDerived(game)) { return (1 + fortitude(dr)) * (rebound ? 1 + R.ironwood.rebound : 1); }
// A staff swing reached its contact (game.ts primaryStrike, her own swing, not an Echo copy): spends a Rebound for this swing, and the
// slam (step 3) cracks the ground (and, awakened, every `keynote.every`-th rings the Keynote). Returns 1 when the swing carries Rebound.
export function rampartContact(game, now, step, dx, dy, awakened = false) {
  const K = rampartState(game); let reb = 0;
  if (K.rebound > 0) { K.rebound = 0; reb = 1; K.stats.rebounds++; }
  if (step === 3) {
    const cx = centreX(game) + dx * 1.2, cy = centreY(game) + dy * 1.2; crack(K, cx, cy, Math.atan2(dy, dx), 1.15, 1.4);
    if (awakened && ++K.slams % R.keynote.every === 0) { K.slams = 0; keynote(game, now); }
  }
  return reb;
}
// Forestroke (spell-cast.ts forestrokeMoves): the Keynote rung at once, as the count's slam would ring it; the count starts again.
export function fireKeynote(game, now) { const K = rampartState(game); keynote(game, now); K.slams = 0; return true; }
function keynote(game, now) {
  const K = game.rampart, N = R.keynote, x = centreX(game), y = centreY(game), power = hitBase(game, now) * N.share; K.stats.keynotes++;
  for (const e of game.enemies || []) if (hittable(e) && Math.hypot(fx(e) - x, fy(e) - y) <= N.radius + bodyR(e) - .38) blow(game, e, power, now, N.stun, x, y);
  flash(K, 'keynote', x, y, N.radius, .6);
}

// ---------------------------------------------------------------- the Psionic Shield and Ballast (game.ts, the frame's damage tally)
// Fault Line's Pressure now (0..pressure): the shield's missing share, all of it while broken or rebuilding. Set each frame for
// game.ts armorGlyphBonus (its damage, as the Clamp's refrains are), keyed by the save; 0 without Fault Line.
const PRESSURE = new WeakMap();
export const faultPressure = (save) => (save && typeof save === 'object' ? PRESSURE.get(save) || 0 : 0);
function pressureOf(game) { const S = game.rampart?.shield; if (!S || !(S.max > 0)) return 0; const k = S.broken > 0 || S.rebuild > 0 ? 1 : 1 - Math.max(0, Math.min(1, S.hp / S.max)); return R.faultLine.pressure * k; }
// The Shatter: a psionic burst round her, the shield's maximum x the factor x `share` (1 on a natural break; a Detonate's fullness).
function shatter(game, now, share = 1) {
  const K = game.rampart, F = R.faultLine.shatter, S = K.shield, x = centreX(game), y = centreY(game), power = Math.max(0, S.max) * F.factor * Math.max(0, Math.min(1, share));
  if (power > 0) for (const e of game.enemies || []) if (hittable(e) && Math.hypot(fx(e) - x, fy(e) - y) <= F.radius + bodyR(e) - .38) blow(game, e, power, now, F.stun, x, y, F.knock);
  K.stats.shatters++; flash(K, 'shatter', x, y, F.radius, .7); return power;
}
function breakShield(game, now, burst = true) { const K = game.rampart, S = K.shield; S.hp = 0; S.broken = R.shield.breakCooldown; S.rebuild = 0; K.stats.breaks++; flash(K, 'break', centreX(game), centreY(game), 1.1, .7); game.message = R.messages.broken; game.rampartVisual?.('break', now); if (burst && faultLineOn(game.save)) shatter(game, now, 1); }
export const chargeFull = (game) => (Number(game?.rampart?.charge) || 0) >= 1 - 1e-9 && faultLineOn(game?.save);
// Fault Line's context action (Ironwood Guard with the charge full; the Clamp alone: a Perform with nothing spelled). True: spent.
export function faultAction(game, now) {
  const K = game.rampart; if (!K || !chargeFull(game)) return false; const S = K.shield; K.charge = 0;
  if (S.broken > 0 || S.rebuild > 0 || !(S.hp > 0)) { S.broken = 0; S.rebuild = 0; S.idle = 0; S.hp = S.max; K.stats.reforges++; flash(K, 'restore', centreX(game), centreY(game), 1.2, .6); game.message = R.messages.reforge; return true; }
  const full = S.max > 0 ? S.hp / S.max : 0; K.stats.detonates++; shatter(game, now, full); breakShield(game, now, false); game.message = R.messages.detonate; return true;
}
export const shieldBroken = (game) => (Number(game?.rampart?.shield?.broken) || 0) > 0;
// `loss` health is about to be lost to blows this frame (after every layer, the Aegis and the parries): the shield takes what it can,
// Ballast fills from what her defence turned aside and what the shield took. Returns what still gets through.
export function rampartAbsorb(game, loss, now = 0) {
  const K = game?.rampart; if (!K || !(loss > 0) || !(shieldStrength(game.save) > 0)) return loss;
  const S = K.shield; let left = loss, took = 0;
  S.idle = tenetOn(game.save) ? R.tenet.idle : R.shield.idle; // struck: the refill waits
  if (S.hp > 0 && !(S.broken > 0)) {
    took = Math.min(left, S.hp); S.hp -= took; left -= took; K.stats.absorbed += took; S.flash = .25; S.ripple = .5; S.hitA = blowAngle(game);
    if (faultLineOn(game.save) && S.max > 0) K.charge = Math.min(1, (Number(K.charge) || 0) + took / (S.max * R.faultLine.charge.fill)); // Fault Line: what it takes fills the charge
    if (S.hp <= 1e-6) breakShield(game, now);
  }
  const dr = drDerived(game), share = Math.max(.05, (1 - Math.min(DAMAGE_REDUCTION.cap, dr)) * (1 - tenacity(dr)) * (RAMPART_GUARD.get(game.save) ?? 1)), prevented = loss * (1 / share - 1);
  K.stats.prevented += prevented; gainBallast(game, (prevented + took) / maxHp(game) * R.ballast.perHp * (K.braced ? R.ballast.guardMul : 1));
  return left;
}
const meterFill = (game) => { const k = Number(typeof game?.meterFill === 'function' ? game.meterFill() : 1); return Number.isFinite(k) && k > 0 ? Math.min(2, k) : 1; };
function gainBallast(game, n) {
  const K = game.rampart; if (!(n > 0)) return 0;
  n *= CLAMP_BALLAST.get(game.save) ?? 1; // Ironmind (the Skull Clamp)
  const brim = meterFill(game); n *= brim; // Brimming (glyphs.ts METER_GLYPH): Ballast fills faster, its second's rate with it
  const g = Math.min(n, K.bucket * brim, Math.max(0, ballastMax(game.save) - K.ballast)); if (!(g > 0)) return 0;
  K.bucket = Math.max(0, K.bucket - g / brim); K.ballast += g; K.hold = R.ballast.hold; K.stats.ballast += g; return g;
}
// Where a blow met the shield (presentation: the ripple): toward the nearest foe, else straight ahead. One pass, only when struck.
function blowAngle(game) {
  const p = game.player, cx = p.x + .5, cy = p.y + .45; let best = null, bd = Infinity;
  for (const e of game.enemies || []) { if (!hittable(e)) continue; const d = Math.hypot(fx(e) - cx, fy(e) - cy); if (d < bd) { bd = d; best = e; } }
  if (best) return Math.atan2(fy(best) - cy, fx(best) - cx);
  const a = game.save?.lastAim; return Math.atan2(Number(a?.y) || 0, Number(a?.x) || 1);
}
export const rampartShield = (game) => { const S = game?.rampart?.shield; return S && !(S.broken > 0) ? S.hp : 0; };
// Movement Mastery (movement-mastery.ts, Tim 2026-12-27): a dodge whose pops land adds `n` Ballast (never past its cap, held as a
// gain is), so dodging builds the force Groundswell and Stonewake spend. Only with the staff. Returns the Ballast added.
export function rampartPopBallast(game, n) {
  if (!rampartKit(game?.save) || !(n > 0)) return 0; const K = rampartState(game), add = Math.max(0, Math.min(n, ballastMax(game.save) - K.ballast)); if (!(add > 0)) return 0;
  K.ballast += add; K.hold = R.ballast.hold; K.stats.ballast += add; return add;
}
function spendBallast(K) { const b = K.ballast; K.ballast = 0; K.hold = 0; K.stats.spent += b; return b; }

// ---------------------------------------------------------------- the Ironwood Guard and the Riposte (spell-aegis.ts parryBlow)
export const ironwoodOn = (game) => (Number(game?.rampart?.stance) || 0) > 0;
export const riposteOpen = (game) => (Number(game?.rampart?.perfect) || 0) > 0 && ironwoodOn(game);
// A blow inside the Riposte window was turned aside (game.ts, the frame's damage tally): stagger its maker, Ballast, Rebound.
export function rampartRiposte(game, now, foe, staggerClassOf = null) {
  const K = game.rampart, I = R.ironwood, p = game.player; if (!K) return false;
  K.perfect = 0; K.rebound = I.reboundSeconds; K.stats.ripostes++; game.parryCue = true;
  { const add = Math.max(0, Math.min(R.ballast.riposte, ballastMax(game.save) - K.ballast)); K.ballast += add; K.hold = R.ballast.hold; K.stats.ballast += add; } // the Riposte's own Ballast: not held to the second's rate
  let staggered = false;
  if (foe && !foe.dead && !unharmablePerson(foe) && !foe.staggerImmune && !foe.untargetable && (game.enemies || []).includes(foe) && Math.hypot(foe.x - p.x, foe.y - p.y) <= I.reach) {
    const big = typeof staggerClassOf === 'function' ? !!staggerClassOf(foe) : !!(foe.boss || foe.worldBeast || foe.eliteId);
    foe.hitStun = Math.max(Number(foe.hitStun) || 0, big ? I.stun * I.bossShare : I.stun); foe.hitFlash = Math.max(Number(foe.hitFlash) || 0, .18); staggered = true;
  }
  if (typeof game.hitStopConnect === 'function') game.hitStopConnect(now, 'parry', staggered ? [foe] : []);
  flash(K, 'riposte', centreX(game), centreY(game), 1, .45); game.message = R.messages.riposte; return true;
}

// ---------------------------------------------------------------- the ladder (weapon-arts.ts hands the charge here)
const BANDS = { small: 0, full: 0, max: 0 };
export function rampartBands(k = 1) {
  const q = Math.max(.05, Math.min(1, Number(k) || 1)), b = R.bands;
  BANDS.small = b.small * q; BANDS.full = b.full * q; BANDS.max = BANDS.full + (b.max - b.full) * Math.min(R.breath.longCap, 1 / q);
  return BANDS;
}
const breathK = (game) => (typeof game?.chargeQuicken === 'function' ? Number(game.chargeQuicken(R.breath.span)) || 1 : 1);
export const rampartBand = (held, k = 1) => { const b = rampartBands(k), h = Number(held) || 0; return h >= b.full ? 'full' : h >= b.small ? 'medium' : 'small'; };
export function rampartHoldTick(game, dt, now, held) {
  const K = rampartState(game), k = breathK(game), band = rampartBand(held, k);
  if (band !== K.band) { if (K.band) K.bandFlash = .35; K.band = band; }
  return held >= rampartBands(k).max;
}
export function rampartRelease(game, now, held) {
  const K = rampartState(game), k = breathK(game), b = rampartBands(k), band = rampartBand(held, k); K.band = '';
  if (!(game.player?.hp > 0)) return false;
  if (band === 'small') return castGuard(game, now);
  if (band === 'medium') return castGroundswell(game, now);
  return castStonewake(game, now, ladderPerfect(held, b.full, b.max, k, windowOf(game)));
}
function refuse(game) { game.message = R.messages.cooldown; return false; }
function castGuard(game, now) {
  if (faultAction(game, now)) return true; // Fault Line: the charge full, the small band spends it (Detonate or Reforge)
  const K = game.rampart, I = R.ironwood; if (K.cd.stance > 0) return refuse(game);
  K.stance = I.seconds; K.perfect = I.perfect * (tenetOn(game.save) ? R.tenet.widen : 1) * (typeof game.chargeWindow === 'function' ? Math.max(1, Math.min(2, Number(game.chargeWindow()) || 1)) : 1); K.cd.stance = I.cooldown; K.stats.guards++;
  flash(K, 'guard', centreX(game), centreY(game), .9, .5); game.message = R.messages.guard; game.rampartVisual?.('guard', now); return true;
}
function castGroundswell(game, now) {
  const K = game.rampart, G = R.groundswell; if (K.cd.groundswell > 0) return refuse(game);
  const spent = spendBallast(K), power = hitBase(game, now) * (G.share + G.perBallast * spent), x = centreX(game), y = centreY(game);
  for (const e of game.enemies || []) if (hittable(e) && Math.hypot(fx(e) - x, fy(e) - y) <= G.radius + bodyR(e) - .38) blow(game, e, power, now, G.stun, x, y, G.knock);
  K.cd.groundswell = G.cooldown; K.stats.groundswells++;
  flash(K, 'groundswell', x, y, G.radius, .55); game.message = R.messages.groundswell; game.rampartVisual?.('groundswell', now); return true;
}
function castStonewake(game, now, perfect) {
  const K = game.rampart, W = R.stonewake; if (K.cd.stonewake > 0) return refuse(game);
  const d = typeof game.artAim === 'function' ? game.artAim(null) : { x: 1, y: 0 }, spent = spendBallast(K);
  const power = hitBase(game, now) * (W.share + W.perBallast * spent) * (perfect ? PERFECT_BONUS : 1);
  const x = centreX(game) + (Number(d?.x) || 0) * 1.2, y = centreY(game) + (Number(d?.y) || 0) * 1.2;
  for (const e of game.enemies || []) if (hittable(e) && Math.hypot(fx(e) - x, fy(e) - y) <= W.radius + bodyR(e) - .38) blow(game, e, power, now, W.stun, x, y);
  let q = K.fissures[0]; for (const s of K.fissures) { if (!s.on) { q = s; break; } if (s.born < q.born) q = s; } // full: the oldest gives way
  q.born = ++K.seq2; q.on = true; q.x = x; q.y = y; q.r = W.fissure.radius; q.left = W.fissure.seconds; q.tick = 0; q.power = hitBase(game, now) * W.fissure.share; q.seed = (++K.seq * 1.618) % 6.283;
  crack(K, x, y, Math.atan2(Number(d?.y) || 0, Number(d?.x) || 1), W.radius * .7, W.fissure.seconds);
  K.cd.stonewake = W.cooldown; K.stats.stonewakes++; if (perfect) K.stats.perfects++;
  flash(K, 'stonewake', x, y, W.radius, .7); game.message = perfect ? perfectMessage(R.messages.stonewakePerfect) : R.messages.stonewake; game.rampartVisual?.('stonewake', now); return true;
}

// ---------------------------------------------------------------- the frame
const whereOf = (game) => (typeof game.orreryWhere === 'function' ? game.orreryWhere() : '');
export function tickRampart(game, dt, now) {
  const K = game.rampart; if (!K) return;
  if (!(dt >= 0) || !Number.isFinite(dt)) dt = 0;
  const where = whereOf(game); if (K.where !== where) { clearRampartField(game); K.where = where; }
  const p = game.player, save = game.save, kit = rampartKit(save);
  if (!(p?.hp > 0)) { clearRampart(game); return; }
  for (const q of K.flashes) if (q.life > 0) q.life = Math.max(0, q.life - dt);
  for (const c of K.cracks) if (c.on) { c.life -= dt; if (c.life <= 0) c.on = false; }
  K.bandFlash = Math.max(0, K.bandFlash - dt);
  const cd = K.cd; cd.stance = Math.max(0, cd.stance - dt); cd.groundswell = Math.max(0, cd.groundswell - dt); cd.stonewake = Math.max(0, cd.stonewake - dt);
  K.stance = Math.max(0, K.stance - dt); K.perfect = K.stance > 0 ? Math.max(0, K.perfect - dt) : 0; K.rebound = Math.max(0, K.rebound - dt);
  // Ballast: the rate's budget refills; it holds, then drains.
  K.bucket = Math.min(R.ballast.rate, K.bucket + R.ballast.rate * dt);
  if (K.hold > 0) K.hold = Math.max(0, K.hold - dt); else if (K.ballast > 0) K.ballast = Math.max(0, K.ballast - R.ballast.drain * dt);
  K.ballast = Math.min(K.ballast, ballastMax(save));
  // The guard a blow meets now (game.ts damageTakenScale reads it): the stance, else the brace while a charge is held.
  K.braced = kit && !!game.weaponArts?.hold?.on && typeof game.rampartLadder === 'function' && !!game.rampartLadder();
  const guard = !kit ? 1 : K.stance > 0 ? R.ironwood.taken : K.braced ? R.guard.brace : 1;
  if (guard < 1) RAMPART_GUARD.set(save, guard); else RAMPART_GUARD.delete(save);
  // The Psionic Shield.
  const S = K.shield; S.flash = Math.max(0, S.flash - dt); S.ripple = Math.max(0, S.ripple - dt);
  const grant = shieldStrength(save); S.max = grant > 0 ? shieldMax(save, drDerived(game), maxHp(game), grant) : 0;
  if (!(grant > 0)) { S.hp = 0; S.broken = 0; S.rebuild = 0; }
  else if (S.broken > 0) { S.broken = Math.max(0, S.broken - dt); if (S.broken <= 0) { S.rebuild = R.shield.rebuild; } }
  else if (S.rebuild > 0) { S.rebuild = Math.max(0, S.rebuild - dt); S.hp = Math.min(S.max, S.hp + S.max / R.shield.rebuild * dt); if (S.rebuild <= 0 && S.max > 0) { game.message = R.messages.restored; flash(K, 'restore', centreX(game), centreY(game), 1, .5); } }
  else if (S.idle > 0) S.idle = Math.max(0, S.idle - dt);
  else S.hp = Math.min(S.max, S.hp + S.max * R.shield.regen * dt);
  S.hp = Math.max(0, Math.min(S.hp, S.max));
  if (faultLineOn(save)) { const pr = pressureOf(game); if (pr > 0) PRESSURE.set(save, pr); else PRESSURE.delete(save); } else { PRESSURE.delete(save); K.charge = 0; }
  tickFissures(game, K, dt, now);
}
function tickFissures(game, K, dt, now) {
  const F = R.stonewake.fissure;
  for (const q of K.fissures) { if (!q.on) continue; q.left -= dt; q.tick += dt;
    let n = 0; while (q.tick >= F.tick && n < 3) { q.tick -= F.tick; n++; K.stats.fissureTicks++;
      for (const e of game.enemies || []) if (hittable(e) && Math.hypot(fx(e) - q.x, fy(e) - q.y) <= q.r + bodyR(e) - .38) { const d = blow(game, e, q.power, now, 0, q.x, q.y); if (d > 0 && typeof game.pullBuild === 'function') game.pullBuild(e, d * F.pull, now); } }
    if (q.tick >= F.tick) q.tick = 0; // a long frame: the rest are dropped, never banked
    if (q.left <= 0) q.on = false;
  }
}

// ---------------------------------------------------------------- exact resume (playerRuntime.rampartStaff)
const r3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
export function savedRampart(game) {
  const K = game?.rampart; if (!K) return null; const S = K.shield;
  const any = K.charge > 0 || K.ballast > 0 || S.hp > 0 || S.broken > 0 || S.rebuild > 0 || S.idle > 0 || K.stance > 0 || K.rebound > 0 || K.cd.stance > 0 || K.cd.groundswell > 0 || K.cd.stonewake > 0 || K.slams > 0;
  if (!any) return null;
  return { v: 1, ballast: r3(K.ballast), hold: r3(K.hold), bucket: r3(K.bucket), shield: { hp: r3(S.hp), idle: r3(S.idle), broken: r3(S.broken), rebuild: r3(S.rebuild) },
    stance: r3(K.stance), perfect: r3(K.perfect), rebound: r3(K.rebound), cd: { stance: r3(K.cd.stance), groundswell: r3(K.cd.groundswell), stonewake: r3(K.cd.stonewake) }, slams: K.slams % R.keynote.every, ...(K.charge > 0 ? { charge: r3(K.charge) } : {}) }; // charge: Fault Line's (additive)
}
export function restoreRampart(game, raw) {
  if (game.rampart) clearRampart(game);
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return null;
  const K = rampartState(game), S = K.shield, s = raw.shield || {};
  K.ballast = num(raw.ballast, 0, R.tenet.max); K.hold = num(raw.hold, 0, R.ballast.hold); K.bucket = num(raw.bucket, 0, R.ballast.rate);
  { const grant = shieldStrength(game.save); S.max = grant > 0 ? shieldMax(game.save, drDerived(game), maxHp(game), grant) : 0; }
  S.hp = num(s.hp, 0, Math.max(0, S.max)); S.idle = num(s.idle, 0, Math.max(R.shield.idle, R.tenet.idle)); S.broken = num(s.broken, 0, R.shield.breakCooldown); S.rebuild = num(s.rebuild, 0, R.shield.rebuild);
  const I = R.ironwood; K.stance = num(raw.stance, 0, I.seconds); K.perfect = num(raw.perfect, 0, Math.min(K.stance, I.perfect * R.tenet.widen * 2)); K.rebound = num(raw.rebound, 0, I.reboundSeconds);
  const cd = raw.cd || {}; K.cd.stance = num(cd.stance, 0, I.cooldown); K.cd.groundswell = num(cd.groundswell, 0, R.groundswell.cooldown); K.cd.stonewake = num(cd.stonewake, 0, R.stonewake.cooldown);
  K.slams = Math.floor(num(raw.slams, 0, R.keynote.every - 1)); K.charge = num(raw.charge, 0, 1);
  return K;
}
