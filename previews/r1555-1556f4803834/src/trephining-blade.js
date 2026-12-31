// The Trephining Blade and the Injector (Tim, 2026-12-17; corrections the same day). A primary blade that spends her own blood,
// and its companion tool. Every number is in TREPHINING_BLADE below; game.ts supplies the hooks (bladeBlow, injectorShot, artOpen,
// artAim, reachLock, chargeQuicken, bladeVisual, orreryWhere) and calls in at the swing's contact, on each hit, in the frame's
// damage tally and every frame. trephining-blade-view.ts draws it; trephining-blade-find.ts finds and forges it.
//
// 1. BLOOD PRICE. Each of her own slashes costs `blood.slash` of her maximum health and each blood crescent `blood.crescent`,
//    taken from her current health at the swing's contact (paid through game._bloodPaid, so the frame's damage tally never reads
//    it as damage taken: no Ink Shield refund, no Aegis, no wrath, no hurt). Echo copies, the Shadow Clone and afterimages never
//    pay. The base floor: costs never take her below `blood.floor` of maximum health, so the Blade can never kill her. Above the
//    floor every swing is a blood swing at its full share. At or below the floor (an enemy can put her there) her swings are
//    plain: no cost, no crescent, no blood effects, `plain.share` of each step's share (an ordinary blade's chain). Enemy damage
//    lowers her health as ever, below the floor too.
// 2. OWED BLOOD. Every attack's blood cost goes into the Owed pool (at most `owed.cap` of maximum health, and never more than the
//    health she is missing), drawn as a dark band on the health bar. It holds `owed.hold` s after the last cost, then drains
//    `owed.drain` of itself a second. Each Blade hit reclaims `owed.reclaim` of the damage it dealt from the pool as health, at
//    most `owed.perSec` of maximum health a second (a token bucket). Struck, the rate is × `owed.struck.mul` for
//    `owed.struck.seconds` s and the blow takes `owed.struck.take` of the pool away (it never adds to it); after a perfect parry
//    or a dodge through a blow, × `owed.counter.mul`. Other heals never refill it.
// 3. LEECH AND WOUNDS (Tim, 2026-12-18). Her lost health is of two kinds: WOUNDS, health lost to anything but her own blood price
//    (blows, hazards) and not yet healed (at most what she is missing), and SPENT BLOOD, what she paid (above). With the Blade as
//    her primary, Leech-type healing (the Leech glyph with its minimum, Blood Tide, Sanguine Storm, the Undertow resonance; melee
//    and tool hosts, not spells) heals at full strength but only into her wounds; what is left over reclaims the Owed pool at
//    `leech.owedShare` (each 1 left over reclaims that much), inside the same `owed.perSec` budget her hits draw on, so Leech
//    plus hits never reclaims faster than hits alone could. Leech never heals spent blood directly: what fades from Owed first is
//    gone until ordinary healing (potions, meals, regeneration) restores it, which heals her wounds first.
// 4. THE CHAIN: cut, cut, a rising slash that throws a blood crescent (`crescent`: `range` tiles, through `pierce` foes); every
//    `crescent.split.every`-th crescent splits into `crescent.split.count` in a fan.
// 5. THE LADDER (weapon-arts.ts hands the Blade's charge here: three presses arm it, hold past the grace; every band spends it):
//    SMALL, before `bands.small`: the Clotted Ward. MEDIUM: the Red Undertow. FULL (from `bands.full`, perfect window from the
//    charge ring's ladderWindow; held to `bands.max` it releases itself): Kindled Blood. A ritual costs a share of her CURRENT
//    health; in the base Blade it cannot be cast if paying would cross the floor ("No blood."). A ritual on cooldown fizzles and
//    keeps the charge. The Ward's and Kindled Blood's costs are the ritual's price and are not owed; the Undertow, an attack, is.
// 6. HEARTSTRING (awakened): every `awakened.every`-th blood slash threads the foe it struck; `awakened.delay` s later the thread
//    snaps for `awakened.share` of a hit, reclaiming at × `awakened.reclaimMul`.
// 7. PASSIVES (Transit Lattice, only with the Blade): Martyr's Edge (`martyr`) removes the floor (costs can kill her; the health
//    bar warns when the next slash would) and adds a berserker bonus: none above `martyr.none` of maximum health, rising to
//    +`martyr.max` at `martyr.full` and below. Last Ember (`lastEmber`): below `lastEmber.below` of maximum health, Kindled Blood
//    costs no health.
// 8. THE INJECTOR (a tool): a repeating hand crossbow. Its shots are ordinary tool shots (tool-shots.ts fireSimpleShot, items.ts
//    RANGED_WEAPONS: the tool cadence, tool glyphs, Echo copies, the awakened fan, Charged Air, the Shadow Clone), scaling with
//    Vigor as the Blade does. Every `injector.ampouleEvery`-th shot is a blood-glass ampoule instead of a bolt (injectorShot): it
//    costs `injector.cost` of current health (owed like a slash; never across the floor: at the floor it stays a bolt), strikes
//    the first foe it meets, and where it ends (a foe, a wall, its range: game.ts finds it gone from the shot list) it bursts
//    into a puddle (`injector.puddle`, a fixed pool). Foes in a puddle bleed harder (× 1 + `injector.bleedTaken`); damaging a
//    foe in a puddle gives her a Frenzy stack (`injector.frenzy`: + `per` damage each, up to `stacks`, decaying after
//    `seconds`); killing a foe in a puddle adds to Overflow, a ward of `injector.overflow.perKill` of maximum health a kill, at
//    most `overflow.cap`, fading slowly. The Overflow and the Clotted Ward take blows in the frame's absorb chain.
//
// Bounded: crescents, veins, threads, bleeds and puddles are fixed pools made once (the Injector's shots live in the shared,
// capped shot list); nothing allocates per frame.
// Runtime game.blade; saved for exact resume (savedBlade): Owed and its clocks, the Ward, Kindled Blood, the cooldowns, Frenzy,
// Overflow, the counters and the puddles in their area. Crescents, veins, threads and bleeds end on a reload.
// A new area ends what is in flight and the puddles; what is hers (Owed, the Ward, Kindled Blood, Overflow) stays. Death ends all.
import { unharmablePerson } from './townsfolk.js?v=r1555-1556f4803834';
import { bloodstormBladeHit, bloodstormBladeScale, bloodstormVolatile, bloodstormArmFlame, bloodstormSpendFlame, bloodstormFoeFell } from './bloodstorm.js?v=r1555-1556f4803834';
import { latticePassives } from './transit-lattice.js?v=r1555-1556f4803834';
import { TREPHINING_ITEM, INJECTOR_ITEM, isTrephiningBlade } from './items.js?v=r1555-1556f4803834';
import { ladderPerfect, windowOf, perfectMessage } from './charge-ring.js?v=r1555-1556f4803834';
import { relicStatusDamage, relicStatusDuration, RELIC_STATUS_STRETCH_MAX } from './relic-armor.js?v=r1555-1556f4803834'; // the Timemaster's Garb: Searing Bleed, the Injector's puddles

const f = Object.freeze;
export const TREPHINING_BLADE = f({
  key: TREPHINING_ITEM.key, name: TREPHINING_ITEM.name, property: TREPHINING_ITEM.property, weapon: 'trephining-blade', version: 1,
  // The weapon's profile (items.ts PRIMARY_PROFILES reads it): its reach and base damage.
  profile: TREPHINING_ITEM.profile, // items.ts (its identity table, so items.ts reads it without this module)
  // Vigor + lesser Might (Tim, 2026-12-17: "you're fighting with blood"): items.ts SCALING_BLENDS['vigor+might'] (every invested
  // Vigor rank whole, Might at .25; no cap) and BLEND_MASTERY (a quarter of Might Mastery). It reads ranks, not maximum health.
  scaling: 'vigor+might',
  blood: f({ slash: .03, crescent: .015, floor: .15 }), // Tim, 2026-12-18: slash 3% (3.5% measured too harsh; struck x1.5 kept)
  plain: f({ share: .45 }), // at or below the floor: a plain swing's share of the blood swing's
  // The chain's steps (cut 2.84, cut 2.3, the rise 3.79 of a hit: the brief's 1.05 / .85 / 1.4 × 2.7 for a Vigor build, measured to the Iron Fists) and timings are melee-swing.ts PRIMARY_SWINGS['trephining-blade'],
  // the one table every weighted swing reads (kept there so the Close View cut path does not import this module).
  crescent: f({ share: 1.4, range: 3, speed: 11, radius: .42, pierce: 2, start: .5, split: f({ every: 3, count: 3, spread: .38 }), pool: 12, stun: .1 }),
  owed: f({ cap: .35, hold: 2, drain: .15, reclaim: .25, perSec: .06, struck: f({ mul: 1.5, seconds: 1.2, take: 1 / 3 }) /* Tim, 2026-12-18: 2 -> 1.5 */, counter: f({ mul: 3, seconds: 1.2 }) }),
  leech: f({ owedShare: .5 }), // Tim, 2026-12-18: full-strength Leech heals wounds only; the rest reclaims Owed at half
  bands: f({ small: .6, full: 2, max: 2.8 }),
  breath: f({ span: 2, longCap: 1.6 }),
  ward: f({ cost: .06, absorb: 3, seconds: 5, cooldown: 8, refund: .04 }),
  // The Red Undertow: up to `foes` foes within `radius` tiles (nearest first); each vein rises `rise` s, erupts for `share` of a
  // hit and holds the foe `hold` s, then ticks `ticks` × `tickShare` every `every` s.
  undertow: f({ cost: .08, radius: 3.4, foes: 8, rise: .3, share: 3, tickShare: .3, ticks: 3, every: .35, hold: .6, cooldown: 5 }),
  kindled: f({ cost: .12, seconds: 10, cooldown: 8, speed: .25, damage: .2, costMul: .5, perfectAdd: 4, bleed: f({ seconds: 4, tick: .5, share: .08 }), bleeds: 24 }),
  awakened: f({ every: 3, delay: 1.5, share: .4, reclaimMul: 2, threads: 4 }),
  martyr: f({ id: 'martyrs-edge', field: 'field:martyrs-edge', name: "Martyr's Edge", none: .6, full: .25, max: .4 }),
  lastEmber: f({ id: 'last-ember', field: 'field:last-ember', name: 'Last Ember', below: .3 }),
  injector: f({
    key: INJECTOR_ITEM.key, name: INJECTOR_ITEM.name, property: INJECTOR_ITEM.property,
    cost: .02, ampouleEvery: 2, // every second shot an ampoule, 2% of current health (Tim, 2026-12-17); bolts cost nothing
    // the bolt's numbers (damage, share, speed, range) are items.ts INJECTOR_ITEM / RANGED_WEAPONS, as every shot tool's
    puddle: f({ radius: 1.25, life: 5, pool: 4, merge: .8 }),
    bleedTaken: .5,
    frenzy: f({ per: .04, stacks: 5, seconds: 3, decay: .5 }),
    overflow: f({ perKill: .05, cap: .15, hold: 2, fade: .01 }),
    // presentation only (2026-12-18 polish): how an ampoule's burst looks where it ends (`reach`: a foe or wall this close counts),
    // and how long Overflow's drink flows
    burst: f({ reach: .45, drinkLife: .6, foe: f({ r: 1.15, life: .5, z: .62 }), wall: f({ r: .95, life: .45, z: .45 }), end: f({ r: .9, life: .45, z: .06 }) }),
  }),
  pools: f({ veins: 8, hits: 8 }),
  look: f({
    garnet: '#5c0a24', wine: '#7d1233', wineDeep: '#3a0617', blood: '#a3173b', rose: '#f4c6cf', roseGlow: '#ffdbe2', ember: '#ff7a3a', emberHot: '#ffd2a0',
    steel: '#c9c4cc', steelDark: '#5d5862', bone: '#e8dccb', glass: '#c22c52', owed: '#3a0b18', ward: '#f4c6cf',
    ring: f({ track: '#2a0a14', small: '#f4c6cf', medium: '#c22c52', full: '#ff7a3a' }),
  }),
  messages: f({
    noBlood: 'No blood: you are too low to pay for it.', cooldown: 'Not yet: the blood is still settling.',
    ward: 'Clotted Ward: the blood sets into a ward.', wardRefund: 'The ward went untouched: a little blood comes back.',
    undertow: 'Red Undertow!', undertowNone: 'Red Undertow: nothing near to draw on.', kindled: 'Kindled Blood!', kindledPerfect: 'Kindled Blood',
    martyr: "Martyr's Edge: the next cut could be your last.", overflow: 'Overflow!',
  }),
});
const B = TREPHINING_BLADE, S = B.injector;

// ---------------------------------------------------------------- who holds what (memoised: no allocation a frame)
const HELD = { list: undefined, len: -1, martyr: false, ember: false };
function passives(save) {
  const list = latticePassives(save);
  if (HELD.list !== list || HELD.len !== list.length) { HELD.list = list; HELD.len = list.length; HELD.martyr = list.includes(B.martyr.field); HELD.ember = list.includes(B.lastEmber.field); }
  return HELD;
}
export const bladeInHand = (save) => isTrephiningBlade(save?.equipment?.primary) && save?.activeWeaponSlot !== 'secondary';
export const martyrOn = (save) => isTrephiningBlade(save?.equipment?.primary) && passives(save).martyr;
export const lastEmberOn = (save) => isTrephiningBlade(save?.equipment?.primary) && passives(save).ember;
const maxHp = (game) => Math.max(1, Number(game?.save?.maxHp) || 60);
const hpOf = (game) => Math.max(0, Number(game?.player?.hp) || 0);
const floorHp = (game) => martyrOn(game.save) ? 0 : maxHp(game) * B.blood.floor;
// Blood mode: her swings carry blood (and cost it). Always with Martyr's Edge (while she lives); else above the floor.
export const bloodReady = (game) => hpOf(game) > 0 && (martyrOn(game.save) || hpOf(game) > floorHp(game) + 1e-9);
// Martyr's Edge's berserker bonus at health share r: none above `none`, rising linearly to `max` at `full` and below.
export function martyrBonus(r) { const M = B.martyr, x = Number.isFinite(r) ? r : 1; return x >= M.none ? 0 : x <= M.full ? M.max : M.max * (M.none - x) / (M.none - M.full); }

// ---------------------------------------------------------------- state (game.blade)
const newCrescent = () => ({ on: false, x: 0, y: 0, dx: 1, dy: 0, left: 0, power: 0, n: 0, age: 0, split: false, hit: Array.from({ length: B.pools.hits }, () => null) });
const newVein = () => ({ on: false, foe: null, x: 0, y: 0, t: 0, ticks: 0, power: 0, erupted: false, age: 0, seed: 0 });
const newThread = () => ({ on: false, foe: null, left: 0, power: 0, x0: 0, y0: 0, age: 0 });
const newBleed = () => ({ on: false, foe: null, left: 0, tick: 0, amount: 0 });
const newPuddle = () => ({ on: false, x: 0, y: 0, left: 0, age: 0, r: 0, seed: 0 });
export function bladeState(game) {
  return (game.blade ||= {
    where: typeof game.orreryWhere === 'function' ? game.orreryWhere() : '',
    owed: 0, hold: 0, bucket: 0, struck: 0, counter: 0, wounds: 0, lastHp: NaN,
    ward: { left: 0, absorb: 0, absorbed: 0, paid: 0 }, kindled: 0,
    cd: { ward: 0, undertow: 0, kindled: 0 }, shots: 0,
    frenzy: { stacks: 0, left: 0, tick: 0 }, overflow: { ward: 0, hold: 0 },
    crescents: 0, slashes: 0, threadDue: false, seq: 0, band: '', bandFlash: 0, warn: 0, noBlood: 0,
    crescentPool: Array.from({ length: B.crescent.pool }, newCrescent),
    veins: Array.from({ length: B.pools.veins }, newVein),
    threads: Array.from({ length: B.awakened.threads }, newThread),
    bleeds: Array.from({ length: B.kindled.bleeds }, newBleed),
    puddles: Array.from({ length: S.puddle.pool }, newPuddle),
    flashes: Array.from({ length: 10 }, () => ({ life: 0, max: 1, kind: '', x: 0, y: 0, r: 0, z: 0, dx: 0, dy: 0 })), // z, dx, dy: where and which way a burst or a drink went (presentation)
    stats: { paid: 0, reclaimed: 0, crescents: 0, splits: 0, wards: 0, undertows: 0, kindled: 0, perfects: 0, threads: 0, snaps: 0, bleedTicks: 0, ampoules: 0, puddles: 0, overflow: 0, frenzy: 0, noBlood: 0, absorbed: 0, refunds: 0, leechWounds: 0, leechOwed: 0, wounded: 0 },
  });
}
// A new area: what is in flight and the puddles end; Owed, the Ward, Kindled Blood, Frenzy and Overflow are hers and stay.
export function clearBladeField(game) {
  const K = game.blade; if (!K) return;
  for (const c of K.crescentPool) { c.on = false; for (let i = 0; i < c.hit.length; i++) c.hit[i] = null; }
  for (const v of K.veins) { v.on = false; v.foe = null; }
  for (const t of K.threads) { t.on = false; t.foe = null; }
  for (const b of K.bleeds) { b.on = false; b.foe = null; }
  for (const p of K.puddles) p.on = false;
  for (const q of K.flashes) q.life = 0;
}
// Death (or the Blade and Injector both set aside with nothing left): everything ends.
export function clearBlade(game) {
  const K = game.blade; if (!K) return;
  clearBladeField(game);
  K.owed = 0; K.hold = 0; K.struck = 0; K.counter = 0; K.wounds = 0; K.lastHp = NaN; K.kindled = 0; K.ward.left = 0; K.ward.absorb = 0; K.ward.absorbed = 0; K.ward.paid = 0;
  K.frenzy.stacks = 0; K.frenzy.left = 0; K.overflow.ward = 0; K.overflow.hold = 0; K.band = ''; K.warn = 0;
}
export function liveBlade(game) {
  const K = game.blade, n = { crescents: 0, veins: 0, threads: 0, bleeds: 0, ampoules: 0, puddles: 0, flashes: 0 }; if (!K) return n;
  for (const c of K.crescentPool) if (c.on) n.crescents++;
  for (const v of K.veins) if (v.on) n.veins++;
  for (const t of K.threads) if (t.on) n.threads++;
  for (const b of K.bleeds) if (b.on) n.bleeds++;
  for (const q of game.projectiles || []) if (q.ampoule) n.ampoules++;
  for (const p of K.puddles) if (p.on) n.puddles++;
  for (const q of K.flashes) if (q.life > 0) n.flashes++;
  return n;
}
function flash(K, kind, x, y, r, life = .4, z = 0, dx = 0, dy = 0) {
  let s = K.flashes[0]; for (const q of K.flashes) { if (!(q.life > 0)) { s = q; break; } if (q.life < s.life) s = q; }
  s.life = life; s.max = life; s.kind = kind; s.x = x; s.y = y; s.r = r; s.z = z; s.dx = dx; s.dy = dy; return s;
}
const hittable = (e) => !!e && !e.dead && !e.untargetable && !e.hidden && !unharmablePerson(e) && Number(e.hp) > 0;
const bodyR = (e) => Math.max(.28, Number(e?.bodyRadius) || .38);
const fx = (e) => e.x + .5, fy = (e) => e.y + .45;
const centreX = (game) => game.player.x + .5, centreY = (game) => game.player.y + .45;
const open = (game, x, y) => typeof game.artOpen !== 'function' || game.artOpen(x, y);
const blow = (game, e, amount, now, ctx) => Number(typeof game.bladeBlow === 'function' ? game.bladeBlow(e, amount, now, ctx) : 0) || 0;

// ---------------------------------------------------------------- damage scale
// The Blade's multiple on a hit of hers: plain (no blood) at the floor, Kindled Blood, Martyr's Edge's berserker curve, Frenzy.
export function bladeDamageScale(game, blood = bloodReady(game)) {
  const K = game.blade, r = hpOf(game) / maxHp(game);
  let k = blood ? 1 : B.plain.share;
  if (K && K.kindled > 0) k *= 1 + B.kindled.damage;
  if (martyrOn(game.save)) k *= 1 + martyrBonus(r);
  return k * frenzyScale(game) * bloodstormBladeScale(game); // the Bloodstorm's edge (bloodstorm.ts BLOODSTORM.blade.damage; 1 without it)
}
export const frenzyScale = (game) => 1 + S.frenzy.per * Math.max(0, Math.min(S.frenzy.stacks, Number(game?.blade?.frenzy?.stacks) || 0));
// Kindled Blood's attack speed: the swing's cadence × this (< 1 while it burns).
export const bladeTempo = (game) => (game?.blade?.kindled > 0 ? 1 / (1 + B.kindled.speed) : 1);
// ---------------------------------------------------------------- wounds and Leech
// Her wounds kept current: any change to her health since the Blade last looked that the Blade did not make itself is a wound
// (a loss) or ordinary healing (a gain, which closes wounds first). The Blade's own changes (paying, reclaiming, Leech, the Ward's
// refund) move `lastHp` with them. Wounds never exceed what she is missing.
export function syncWounds(game) {
  const K = game?.blade, p = game?.player; if (!K || !p) return 0; const hp = Math.max(0, Number(p.hp) || 0);
  if (Number.isFinite(K.lastHp)) { const d = hp - K.lastHp; if (d < 0) K.stats.wounded -= d; K.wounds = d < 0 ? K.wounds - d : Math.max(0, K.wounds - d); }
  K.wounds = Math.max(0, Math.min(K.wounds, maxHp(game) - hp)); K.lastHp = hp; return K.wounds;
}
// Leech-type healing with the Blade as her primary (glyphs.ts, through glyphWorld's bloodLeech): `amount` heals wounds at full
// strength; the rest reclaims Owed at `leech.owedShare` within the reclaim budget. Never spent blood directly. Returns the health.
export function bladeLeech(game, amount) {
  const K = bladeState(game), p = game.player; if (!(amount > 0) || !(p?.hp > 0)) return 0;
  syncWounds(game); const max = maxHp(game);
  const w = Math.min(amount, K.wounds, Math.max(0, max - p.hp)); if (w > 0) { p.hp += w; K.wounds -= w; K.stats.leechWounds += w; }
  let r = 0; const left = (amount - w) * B.leech.owedShare;
  if (left > 0 && K.owed > 0) { const m = owedMul(K); r = Math.min(left, K.owed, K.bucket * m, Math.max(0, max - p.hp)); if (r > 0) { K.bucket -= r / m; K.owed -= r; p.hp += r; K.stats.reclaimed += r; K.stats.leechOwed += r; } else r = 0; }
  K.lastHp = p.hp; return w + r;
}
export const bladeLeechOn = (game) => isTrephiningBlade(game?.save?.equipment?.primary);

// ---------------------------------------------------------------- paying blood
// Takes `amount` health (already settled against the floor) and records it as paid this frame, so the damage tally does not
// count it. `owe`: it goes into the Owed pool. Returns what was taken.
function take(game, amount, owe) {
  const K = bladeState(game), p = game.player; let n = Math.max(0, Math.min(hpOf(game), Number(amount) || 0)); if (!(n > 0)) return 0;
  syncWounds(game); p.hp = Math.max(0, p.hp - n); K.lastHp = p.hp; /* spent blood is never a wound */ game._bloodPaid = (Number(game._bloodPaid) || 0) + n; K.stats.paid += n;
  if (owe) { K.owed = Math.min(maxHp(game) * B.owed.cap, K.owed + n); K.hold = B.owed.hold; }
  if (p.hp <= 0 && typeof game.bladeBledOut === 'function') game.bladeBledOut();
  return n;
}
// A slash's or crescent's cost (`rate` of maximum health; × Kindled Blood's `costMul`). Base: never below the floor (nothing at
// it). Martyr's Edge: the whole cost, and it can kill. Returns the health paid.
export function payStrike(game, rate) {
  if (!bloodReady(game)) return 0;
  const K = bladeState(game), cost = maxHp(game) * rate * (K.kindled > 0 ? B.kindled.costMul : 1);
  return take(game, martyrOn(game.save) ? cost : Math.min(cost, hpOf(game) - floorHp(game)), true);
}
// A ritual's cost: `rate` of her CURRENT health. In the base Blade it cannot be paid if paying would cross the floor.
export function ritualCost(game, rate) { return hpOf(game) * rate; }
export function canPayRitual(game, rate) { const c = ritualCost(game, rate); return martyrOn(game.save) || hpOf(game) - c >= floorHp(game) - 1e-9 && hpOf(game) > 0; }
// Martyr's Edge: the next slash would kill her (the health bar's warning).
export function lethalNext(game) { if (!martyrOn(game.save) || !bladeInHand(game.save)) return false; const K = game.blade, cost = maxHp(game) * B.blood.slash * (K?.kindled > 0 ? B.kindled.costMul : 1); return hpOf(game) > 0 && hpOf(game) <= cost + 1e-9; }

// ---------------------------------------------------------------- owed blood
const owedCap = (game) => Math.min(maxHp(game) * B.owed.cap, Math.max(0, maxHp(game) - hpOf(game)));
export const owedMul = (K) => (K.counter > 0 ? B.owed.counter.mul : K.struck > 0 ? B.owed.struck.mul : 1);
// A Blade hit dealt `dealt`: reclaims from the pool (× `mul`, Heartstring's double), within the second's budget. Returns the health.
export function reclaim(game, dealt, mul = 1) {
  const K = game?.blade, p = game?.player; if (!K || !(dealt > 0) || !(K.owed > 0) || !(p?.hp > 0)) return 0;
  const m = owedMul(K) * Math.max(1, Number(mul) || 1), n = Math.min(dealt * B.owed.reclaim * m, K.owed, K.bucket * m, Math.max(0, maxHp(game) - p.hp));
  if (!(n > 0)) return 0;
  syncWounds(game); K.bucket -= n / m; K.owed -= n; p.hp += n; K.stats.reclaimed += n; K.lastHp = p.hp; return n;
}
// She was struck this frame (after the absorb chain): the reclaim rate rises (× owed.struck.mul) for a while and the blow takes a third of the pool.
export function bladeStruck(game) { const K = game?.blade; if (!K) return; K.struck = B.owed.struck.seconds; K.owed *= 1 - B.owed.struck.take; }
// A perfect parry, or a dodge through a blow: the reclaim rate triples for a while.
export function bladeCounter(game) { const K = game?.blade; if (!K || !bladeInHand(game.save)) return; K.counter = B.owed.counter.seconds; }

// ---------------------------------------------------------------- the absorb chain (the Ward, then Overflow)
// `loss` health is about to be lost to blows; returns what still gets through.
export function bladeAbsorb(game, loss) {
  const K = game?.blade; if (!K || !(loss > 0)) return loss;
  let left = loss;
  if (K.ward.left > 0 && K.ward.absorb > 0) { const n = Math.min(left, K.ward.absorb); K.ward.absorb -= n; K.ward.absorbed += n; left -= n; K.stats.absorbed += n; }
  if (left > 0 && K.overflow.ward > 0) { const n = Math.min(left, K.overflow.ward); K.overflow.ward -= n; left -= n; K.stats.absorbed += n; }
  return left;
}
export const bladeShield = (game) => { const K = game?.blade; return K ? (K.ward.left > 0 ? K.ward.absorb : 0) + K.overflow.ward : 0; };

// ---------------------------------------------------------------- the swing (game.ts primaryAttack, at the contact)
// Her own swing step `step` reached its contact. Decides blood or plain for the whole swing, pays the slash, and (the rise) throws
// the crescent. Returns 1 (blood) or 0 (plain).
export function bladeContact(game, now, step, dx, dy, hitBase, awakened = false) {
  const K = bladeState(game), blood = bloodReady(game) ? 1 : 0; K.threadDue = false; if (!blood) { K.stats.noBlood++; return 0; }
  payStrike(game, B.blood.slash); K.slashes++; bloodstormArmFlame(game); // the Bloodstorm: a banked blood-flame charge arms this swing (bloodstorm.ts viscera)
  if (awakened && K.slashes % B.awakened.every === 0) { K.threadDue = true; K.slashes = 0; }
  if (step === 3 && hpOf(game) > 0 && bloodReady(game)) { payStrike(game, B.blood.crescent); throwCrescent(game, now, dx, dy, hitBase * B.crescent.share); }
  return 1;
}
// After a blood swing's hits: Heartstring (awakened) threads the first foe struck every `every`-th blood slash.
export function bladeSlashHits(game, now, hits, hitBase) {
  const K = game.blade; if (!K || !K.threadDue) return false;
  let foe = null; for (const e of hits || []) if (hittable(e)) { foe = e; break; }
  if (!foe) return false; K.threadDue = false;
  let t = K.threads[0]; for (const q of K.threads) { if (!q.on) { t = q; break; } if (q.left < t.left) t = q; }
  t.on = true; t.foe = foe; t.left = B.awakened.delay; t.power = hitBase * B.awakened.share; t.age = 0; t.x0 = centreX(game); t.y0 = centreY(game); K.stats.threads++;
  return true;
}
// Forestroke (spell-cast.ts forestrokeMoves): Heartstring threads `foe` at once (the count's blood slash's thread, at `hitBase`);
// the count starts again. False: no foe to thread.
export function fireHeartstring(game, now, foe, hitBase) { const K = bladeState(game); if (!hittable(foe)) return false; K.threadDue = true; const ok = bladeSlashHits(game, now, [foe], hitBase); K.threadDue = false; if (ok) K.slashes = 0; return ok; }
// Each landed hit of a Blade swing (not an Echo copy): reclaims, and Kindled Blood sets Searing Bleed.
export function bladeHit(game, e, dealt, now, mul = 1) {
  const K = game.blade; if (!K || !(dealt > 0)) return;
  reclaim(game, dealt, mul);
  const volatile = !!e && !e.dead && bleedingFoe(game, e); // already burning: the Bloodstorm's volatile blood flame (below)
  if (K.kindled > 0 && e && !e.dead) searingBleed(game, e, dealt * B.kindled.bleed.share);
  const flame = bloodstormSpendFlame(game); // a blood-flame charge (a viscera pile's coating) spent by the armed swing's first landed hit
  if (volatile || flame) bloodstormVolatile(game, e, dealt, flame); // a coruscating ring of blood flame off it (bloodstorm.ts; nothing without the storm)
  { const burn = bloodstormBladeHit(game, e, dealt); if (burn > 0 && !e.dead) searingBleed(game, e, burn); } // the Bloodstorm (bloodstorm.ts): burning blood, and a spray off the foe
}
function throwCrescent(game, now, dx, dy, power) {
  const K = bladeState(game), C = B.crescent; K.crescents++; K.stats.crescents++;
  const split = K.crescents % C.split.every === 0, n = split ? C.split.count : 1, a0 = Math.atan2(dy, dx);
  if (split) K.stats.splits++;
  for (let i = 0; i < n; i++) {
    const a = a0 + (n > 1 ? (i - (n - 1) / 2) * C.split.spread : 0), c = slotOf(K.crescentPool);
    c.on = true; c.dx = Math.cos(a); c.dy = Math.sin(a); c.x = centreX(game) + c.dx * C.start; c.y = centreY(game) + c.dy * C.start; c.left = C.range - C.start; c.power = power; c.n = 0; c.age = 0; c.split = split;
    for (let j = 0; j < c.hit.length; j++) c.hit[j] = null;
  }
}
function slotOf(list) { let s = list[0]; for (const q of list) { if (!q.on) return q; if (q.age > s.age) s = q; } return s; } // full: the oldest gives way

// ---------------------------------------------------------------- Searing Bleed (pooled per foe, refreshed, never stacked)
export function searingBleed(game, e, amount) {
  const K = bladeState(game); if (!e || !(amount > 0)) return null;
  let b = null; for (const q of K.bleeds) if (q.on && q.foe === e) { b = q; break; }
  if (!b) { for (const q of K.bleeds) if (!q.on) { b = q; break; } if (!b) { b = K.bleeds[0]; for (const q of K.bleeds) if (q.left < b.left) b = q; } b.on = true; b.foe = e; b.tick = 0; b.amount = 0; }
  b.left = B.kindled.bleed.seconds * relicStatusDuration(game.save); b.amount = Math.max(b.amount, amount); return b; // the Timemaster's Garb: the full time x its stretch, never compounding
}
// Movement Mastery (movement-mastery.ts, Tim 2026-12-27: "a blood bleed that spreads with the Trephining Blade"): a dodge pop struck
// `e` for `amount`: Searing Bleed at `share` of it, and a foe already bleeding spreads its bleed to the nearest foe within `spread`
// tiles that is not (once a pop). Returns the foes bled (0-2).
export function bladePopBleed(game, e, amount, share, spread) {
  if (!e || e.dead || !(amount > 0)) return 0; const was = bleedingFoe(game, e); if (!searingBleed(game, e, amount * share)) return 0; if (!was) return 1;
  let to = null, best = spread; for (const q of game.enemies || []) { if (q === e || !hittable(q) || bleedingFoe(game, q)) continue; const d = Math.hypot(fx(q) - fx(e), fy(q) - fy(e)); if (d <= best) { best = d; to = q; } }
  if (!to) return 1; searingBleed(game, to, amount * share); return 2;
}
export const bleedingFoe = (game, e) => { const K = game?.blade; if (!K || !e) return false; for (const q of K.bleeds) if (q.on && q.foe === e) return true; return false; };
// Bleed on a foe standing in a puddle deals more (× 1 + bleedTaken). Game may read it for other bleeds.
export const puddleBleedScale = (game, e) => (inPuddle(game, e) ? 1 + S.bleedTaken : 1);

// ---------------------------------------------------------------- the ladder (weapon-arts.ts hands the charge here)
const BANDS = { small: 0, full: 0, max: 0 };
export function bladeBands(k = 1) {
  const q = Math.max(.05, Math.min(1, Number(k) || 1)), b = B.bands;
  BANDS.small = b.small * q; BANDS.full = b.full * q; BANDS.max = BANDS.full + (b.max - b.full) * Math.min(B.breath.longCap, 1 / q);
  return BANDS;
}
const breathK = (game) => (typeof game?.chargeQuicken === 'function' ? Number(game.chargeQuicken(B.breath.span)) || 1 : 1);
export const bladeBand = (held, k = 1) => { const b = bladeBands(k), h = Number(held) || 0; return h >= b.full ? 'full' : h >= b.small ? 'medium' : 'small'; };
// Each frame of a held charge: the band crossed flashes; held to the end it releases itself (true).
export function bladeHoldTick(game, dt, now, held) {
  const K = bladeState(game), k = breathK(game), band = bladeBand(held, k);
  if (band !== K.band) { if (K.band) K.bandFlash = .35; K.band = band; }
  return held >= bladeBands(k).max;
}
// The release: the band's ritual. False keeps the stored charge (on cooldown, no blood, nothing to draw on).
export function bladeRelease(game, now, held) {
  const K = bladeState(game), k = breathK(game), b = bladeBands(k), band = bladeBand(held, k); K.band = '';
  if (!(hpOf(game) > 0)) return false;
  if (band === 'small') return castWard(game, now);
  if (band === 'medium') return castUndertow(game, now);
  return castKindled(game, now, ladderPerfect(held, b.full, b.max, k, windowOf(game)));
}
function refuse(game, K, why) { game.message = why === 'cd' ? B.messages.cooldown : B.messages.noBlood; if (why !== 'cd') { K.noBlood = .8; K.stats.noBlood++; } return false; }
function castWard(game, now) {
  const K = game.blade, W = B.ward; if (K.cd.ward > 0) return refuse(game, K, 'cd'); if (!canPayRitual(game, W.cost)) return refuse(game, K, 'blood');
  const c = ritualCost(game, W.cost), paid = take(game, c, false);
  K.ward.left = W.seconds; K.ward.absorb = c * W.absorb; K.ward.absorbed = 0; K.ward.paid = paid; K.cd.ward = W.cooldown; K.stats.wards++;
  flash(K, 'ward', centreX(game), centreY(game), .9, .5); game.message = B.messages.ward; game.bladeVisual?.('ward', now); return true;
}
function castUndertow(game, now) {
  const K = game.blade, U = B.undertow; if (K.cd.undertow > 0) return refuse(game, K, 'cd'); if (!canPayRitual(game, U.cost)) return refuse(game, K, 'blood');
  const cx = centreX(game), cy = centreY(game), list = game.enemies || [];
  // The nearest `foes` within reach, chosen into the vein pool without sorting a new list: repeated nearest-not-taken picks.
  let n = 0; for (const v of K.veins) { v.on = false; v.foe = null; }
  for (let pick = 0; pick < U.foes && pick < K.veins.length; pick++) {
    let best = null, bd = Infinity;
    for (const e of list) { if (!hittable(e)) continue; const d = Math.hypot(fx(e) - cx, fy(e) - cy); if (d > U.radius + bodyR(e) - .38 || d >= bd) continue;
      let used = false; for (let i = 0; i < n; i++) if (K.veins[i].foe === e) { used = true; break; } if (!used) { bd = d; best = e; } }
    if (!best) break; const v = K.veins[n++]; v.on = true; v.foe = best; v.x = fx(best); v.y = fy(best); v.t = 0; v.ticks = 0; v.erupted = false; v.age = 0; v.seed = (++K.seq * 2.399) % 6.283;
  }
  if (!n) { game.message = B.messages.undertowNone; return false; }
  const power = (typeof game.bladeHitBase === 'function' ? game.bladeHitBase(now) : 0);
  for (let i = 0; i < n; i++) K.veins[i].power = power;
  take(game, ritualCost(game, U.cost), true); K.cd.undertow = U.cooldown; K.stats.undertows++;
  flash(K, 'undertow', cx, cy, U.radius, .6); game.message = B.messages.undertow; game.bladeVisual?.('undertow', now); return true;
}
function castKindled(game, now, perfect) {
  const K = game.blade, KB = B.kindled; if (K.cd.kindled > 0) return refuse(game, K, 'cd');
  const free = lastEmberOn(game.save) && hpOf(game) < maxHp(game) * B.lastEmber.below;
  if (!free && !canPayRitual(game, KB.cost)) return refuse(game, K, 'blood');
  const c = free ? 0 : ritualCost(game, KB.cost), paid = take(game, c, false);
  if (perfect && paid > 0) { K.owed = Math.min(maxHp(game) * B.owed.cap, K.owed + paid); K.hold = B.owed.hold; } // a perfect release refunds the cost as Owed
  K.kindled = KB.seconds + (perfect ? KB.perfectAdd : 0); K.cd.kindled = KB.cooldown; K.stats.kindled++; if (perfect) K.stats.perfects++;
  flash(K, 'kindled', centreX(game), centreY(game), 1.2, .7); game.message = perfect ? perfectMessage(B.messages.kindledPerfect) : B.messages.kindled; game.bladeVisual?.('kindled', now); return true;
}

// ---------------------------------------------------------------- the Injector
export function inPuddle(game, e) {
  const K = game?.blade; if (!K || !e) return false;
  for (const p of K.puddles) if (p.on && Math.hypot(fx(e) - p.x, fy(e) - p.y) <= p.r + bodyR(e) - .38) return true;
  return false;
}
// Each Injector shot as tool-shots.ts fireSimpleShot makes it (before its copies): every `ampouleEvery`-th is an ampoule, paid in
// blood when she can pay (never across the floor; at the floor it stays a bolt). Copies made from it (Echo, the awakened fan, the
// Shadow Clone) carry the same flags and pay nothing. Returns true for an ampoule.
export function injectorShot(game, shot) {
  const K = bladeState(game); shot.injector = true; K.shots = (K.shots + 1) % Math.max(1, S.ampouleEvery);
  if (K.shots !== 0) return false;
  if (K.where !== whereOf(game)) { clearBladeField(game); K.where = whereOf(game); }
  const hp = hpOf(game), cost = hp * S.cost, floor = floorHp(game);
  if (!(hp > 0) || !martyrOn(game.save) && hp - cost < floor - 1e-9) return false; // at the floor: an ordinary bolt
  take(game, cost, true); shot.ampoule = true; shot.pierce = 0; K.stats.ampoules++; return true;
}
const whereOf = (game) => (typeof game.orreryWhere === 'function' ? game.orreryWhere() : '');
const blockedAt = (game, x, y) => { const M = game?.map, n = M?.tiles?.length || 0, W = M?.width || Math.round(Math.sqrt(n)) || 0, tx = Math.floor(x), ty = Math.floor(y); if (!W || tx < 0 || ty < 0 || tx >= W) return false; const t = M.tiles[ty * W + tx]; return !!t && !!t.blocked; };
// An ampoule's shot ended (it struck a foe, met a wall or ran its range: game.ts): it bursts into a puddle where it stopped.
export function injectorBurst(game, shot) {
  const K = bladeState(game), x = Number(shot?.x), y = Number(shot?.y); if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
  // The puddle: merged into a live one within `merge` (its life renewed), else a free slot, else the oldest.
  let p = null; for (const q of K.puddles) if (q.on && Math.hypot(q.x - x, q.y - y) <= S.puddle.merge) { p = q; break; }
  if (!p) { p = K.puddles[0]; for (const q of K.puddles) { if (!q.on) { p = q; break; } if (q.left < p.left) p = q; } p.age = 0; p.seed = (++K.seq * 1.618) % 6.283; }
  p.on = true; p.x = x; p.y = y; p.left = S.puddle.life * relicStatusDuration(game.save); p.r = S.puddle.radius; K.stats.puddles++; // the Timemaster's Garb: its life x the stretch, set again on a merge
  // the burst's look (presentation): on a foe it splashes up its body and is larger, on a wall it splashes back off it, at the end
  // of its range it bursts on the ground (S.burst)
  const m = Math.hypot(Number(shot.dx) || 0, Number(shot.dy) || 0) || 1, ux = (Number(shot.dx) || 0) / m, uy = (Number(shot.dy) || 0) / m;
  let at = 'end'; for (const e of game.enemies || []) if (e && Math.hypot(fx(e) - x, fy(e) - y) <= bodyR(e) + S.burst.reach) { at = 'foe'; break; }
  if (at === 'end' && blockedAt(game, x + ux * S.burst.reach, y + uy * S.burst.reach)) at = 'wall';
  const B2 = S.burst[at]; flash(K, 'ampoule', x, y, B2.r, B2.life, B2.z, ux, uy); return p;
}
// A hit of hers landed on `e` (game.ts landHit): Frenzy when it stands in a puddle.
export function bladeLandHit(game, e, now) {
  const K = game?.blade; if (!K || !inPuddle(game, e)) return false;
  const F = K.frenzy; F.stacks = Math.min(S.frenzy.stacks, F.stacks + 1); F.left = S.frenzy.seconds; F.tick = 0; K.stats.frenzy++; return true;
}
// A foe fell (game.ts defeatEnemy): in a puddle, Overflow.
export function bladeFoeFell(game, e) {
  const K = game?.blade; if (!K) return false;
  bloodstormFoeFell(game, e, bleedingFoe(game, e), Number(game.lastUpdateNow)); // the Bloodstorm: a blood-soaked foe felled while it burns leaves a viscera pile
  if (!inPuddle(game, e)) return false;
  const O = S.overflow; K.overflow.ward = Math.min(maxHp(game) * O.cap, K.overflow.ward + maxHp(game) * O.perKill); K.overflow.hold = O.hold; K.stats.overflow++;
  flash(K, 'drink', fx(e), fy(e), .5, S.burst.drinkLife, .55); // presentation: the puddle's blood drinks up into her shield
  game.message = B.messages.overflow; return true;
}

// ---------------------------------------------------------------- the frame
export function tickBlade(game, dt, now) {
  const K = game.blade; if (!K) return;
  if (!(dt >= 0) || !Number.isFinite(dt)) dt = 0;
  const where = whereOf(game); if (K.where !== where) { clearBladeField(game); K.where = where; }
  const p = game.player, max = maxHp(game);
  if (!(p?.hp > 0)) { clearBlade(game); return; }
  syncWounds(game);
  for (const q of K.flashes) if (q.life > 0) q.life = Math.max(0, q.life - dt);
  K.bandFlash = Math.max(0, K.bandFlash - dt); K.noBlood = Math.max(0, K.noBlood - dt);
  const cd = K.cd; cd.ward = Math.max(0, cd.ward - dt); cd.undertow = Math.max(0, cd.undertow - dt); cd.kindled = Math.max(0, cd.kindled - dt);
  // Owed: the budget refills, the pool holds then drains, never above what she is missing.
  K.bucket = Math.min(max * B.owed.perSec, K.bucket + max * B.owed.perSec * dt);
  K.struck = Math.max(0, K.struck - dt); K.counter = Math.max(0, K.counter - dt);
  if (K.hold > 0) K.hold = Math.max(0, K.hold - dt); else if (K.owed > 0) K.owed *= Math.max(0, 1 - B.owed.drain * dt);
  K.owed = Math.max(0, Math.min(K.owed, owedCap(game))); if (K.owed < 1e-3) K.owed = 0;
  // The Ward: when it runs out untouched, a little blood comes back.
  if (K.ward.left > 0) { K.ward.left -= dt; if (K.ward.left <= 0 || K.ward.absorb <= 1e-6) { const untouched = !(K.ward.absorbed > 0); K.ward.left = 0; K.ward.absorb = 0;
    if (untouched && K.ward.paid > 0) { const n = Math.min(max * B.ward.refund, K.ward.paid, max - p.hp); if (n > 0) { syncWounds(game); p.hp += n; K.lastHp = p.hp; K.stats.refunds++; game.message = B.messages.wardRefund; } } K.ward.paid = 0; } }
  if (K.kindled > 0) K.kindled = Math.max(0, K.kindled - dt);
  // Frenzy decays a stack every `decay` s once `seconds` have passed without one; Overflow fades after its hold.
  const F = K.frenzy; if (F.stacks > 0) { if (F.left > 0) F.left -= dt; else { F.tick += dt; while (F.tick >= S.frenzy.decay && F.stacks > 0) { F.tick -= S.frenzy.decay; F.stacks--; } } }
  if (K.overflow.ward > 0) { if (K.overflow.hold > 0) K.overflow.hold -= dt; else K.overflow.ward = Math.max(0, K.overflow.ward - max * S.overflow.fade * dt); }
  K.warn = lethalNext(game) ? 1 : 0;
  tickCrescents(game, K, dt, now); tickVeins(game, K, dt, now); tickThreads(game, K, dt, now); tickBleeds(game, K, dt, now); tickInjector(game, K, dt, now);
}
function tickCrescents(game, K, dt, now) {
  const C = B.crescent, step = .2;
  for (const c of K.crescentPool) { if (!c.on) continue; c.age += dt;
    const dist = Math.min(c.left, C.speed * dt), n = Math.max(1, Math.ceil(dist / step)), d = dist / n;
    for (let i = 0; i < n && c.on; i++) {
      const nx = c.x + c.dx * d, ny = c.y + c.dy * d; if (!open(game, nx, ny)) { c.on = false; flash(K, 'crescent', c.x, c.y, .4, .25); break; }
      c.x = nx; c.y = ny; c.left -= d;
      for (const e of game.enemies || []) { if (!hittable(e) || Math.hypot(fx(e) - c.x, fy(e) - c.y) >= C.radius + bodyR(e)) continue;
        let seen = false; for (let j = 0; j < c.n; j++) if (c.hit[j] === e) { seen = true; break; } if (seen) continue;
        c.hit[c.n++] = e; const dealt = blow(game, e, c.power, now, { proc: true, kind: 'crescent', stun: C.stun, x: c.x, y: c.y });
        bladeHit(game, e, dealt, now);
        if (c.n >= C.pierce || c.n >= c.hit.length) { c.on = false; flash(K, 'crescent', c.x, c.y, .45, .25); break; } }
    }
    if (c.on && c.left <= 1e-6) c.on = false;
  }
}
function tickVeins(game, K, dt, now) {
  const U = B.undertow;
  for (const v of K.veins) { if (!v.on) continue; v.age += dt; v.t += dt;
    if (v.foe && !v.foe.dead) { v.x = fx(v.foe); v.y = fy(v.foe); }
    if (!v.erupted && v.t >= U.rise) { v.erupted = true; v.t = 0;
      if (hittable(v.foe)) { const dealt = blow(game, v.foe, v.power * U.share, now, { proc: true, kind: 'undertow', stun: U.hold, x: v.x, y: v.y }); bladeHit(game, v.foe, dealt, now); }
      flash(K, 'vein', v.x, v.y, .7, .4); }
    else if (v.erupted && v.t >= U.every) { v.t -= U.every; v.ticks++;
      if (hittable(v.foe)) { const dealt = blow(game, v.foe, v.power * U.tickShare, now, { proc: false, kind: 'undertow-tick', x: v.x, y: v.y }); bladeHit(game, v.foe, dealt, now); }
      if (v.ticks >= U.ticks) { v.on = false; v.foe = null; } }
  }
}
function tickThreads(game, K, dt, now) {
  for (const t of K.threads) { if (!t.on) continue; t.age += dt; t.left -= dt;
    if (!hittable(t.foe)) { t.on = false; t.foe = null; continue; }
    if (t.left <= 0) { const e = t.foe; t.on = false; t.foe = null; K.stats.snaps++;
      const dealt = blow(game, e, t.power, now, { proc: true, kind: 'heartstring', x: fx(e), y: fy(e) }); bladeHit(game, e, dealt, now, B.awakened.reclaimMul);
      flash(K, 'snap', fx(e), fy(e), .6, .35); }
  }
}
function tickBleeds(game, K, dt, now) {
  const L = B.kindled.bleed;
  for (const b of K.bleeds) { if (!b.on) continue;
    if (!hittable(b.foe)) { b.on = false; b.foe = null; continue; }
    b.left -= dt; b.tick += dt;
    let n = 0; while (b.tick >= L.tick && n < 4) { b.tick -= L.tick; n++; K.stats.bleedTicks++; blow(game, b.foe, b.amount * puddleBleedScale(game, b.foe) * relicStatusDamage(game.save) /* the Timemaster's Garb */, now, { proc: false, kind: 'bleed' }); if (!hittable(b.foe)) break; }
    if (b.tick >= L.tick) b.tick = 0; // a long frame: the rest are dropped, never banked
    if (b.left <= 0 || !hittable(b.foe)) { b.on = false; b.foe = null; }
  }
}
function tickInjector(game, K, dt, now) {
  void now;
  for (const p of K.puddles) if (p.on) { p.age += dt; p.left -= dt; if (p.left <= 0) p.on = false; }
}

// ---------------------------------------------------------------- exact resume (playerRuntime.trephiningBlade)
const r3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(Number(v)) ? Number(v) : lo));
export function savedBlade(game) {
  const K = game?.blade; if (!K) return null;
  const any = K.owed > 0 || K.wounds > 0 || K.ward.left > 0 || K.kindled > 0 || K.cd.ward > 0 || K.cd.undertow > 0 || K.cd.kindled > 0 || K.frenzy.stacks > 0 || K.overflow.ward > 0 || K.crescents > 0 || K.slashes > 0 || K.puddles.some((p) => p.on);
  if (!any) return null;
  const puddles = []; for (const p of K.puddles) if (p.on) puddles.push({ x: r3(p.x), y: r3(p.y), left: r3(p.left), age: r3(p.age), r: r3(p.r) });
  return { v: 1, where: K.where, owed: r3(K.owed), wounds: r3(K.wounds), hold: r3(K.hold), bucket: r3(K.bucket), struck: r3(K.struck), counter: r3(K.counter),
    ward: { left: r3(K.ward.left), absorb: r3(K.ward.absorb), absorbed: r3(K.ward.absorbed), paid: r3(K.ward.paid) }, kindled: r3(K.kindled),
    cd: { ward: r3(K.cd.ward), undertow: r3(K.cd.undertow), kindled: r3(K.cd.kindled) }, shots: K.shots,
    frenzy: { stacks: K.frenzy.stacks, left: r3(K.frenzy.left), tick: r3(K.frenzy.tick) }, overflow: { ward: r3(K.overflow.ward), hold: r3(K.overflow.hold) },
    crescents: K.crescents % B.crescent.split.every, slashes: K.slashes % B.awakened.every, puddles };
}
export function restoreBlade(game, raw) {
  if (game.blade) clearBlade(game);
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return null;
  const K = bladeState(game), max = maxHp(game);
  K.where = typeof raw.where === 'string' ? raw.where : whereOf(game);
  K.owed = num(raw.owed, 0, max * B.owed.cap); K.wounds = num(raw.wounds, 0, Math.max(0, max - (Number(game.player?.hp) >= 0 ? Number(game.player.hp) : 0))); K.lastHp = NaN; /* the next look takes her health as it is */ K.hold = num(raw.hold, 0, B.owed.hold); K.bucket = num(raw.bucket, 0, max * B.owed.perSec);
  K.struck = num(raw.struck, 0, B.owed.struck.seconds); K.counter = num(raw.counter, 0, B.owed.counter.seconds);
  const w = raw.ward || {}; K.ward.left = num(w.left, 0, B.ward.seconds); K.ward.absorb = num(w.absorb, 0, max * B.ward.cost * B.ward.absorb); K.ward.absorbed = num(w.absorbed, 0, 1e9); K.ward.paid = num(w.paid, 0, max);
  K.kindled = num(raw.kindled, 0, B.kindled.seconds + B.kindled.perfectAdd);
  const cd = raw.cd || {}; K.cd.ward = num(cd.ward, 0, B.ward.cooldown); K.cd.undertow = num(cd.undertow, 0, B.undertow.cooldown); K.cd.kindled = num(cd.kindled, 0, B.kindled.cooldown); K.shots = Math.floor(num(raw.shots, 0, Math.max(0, S.ampouleEvery - 1)));
  const fr = raw.frenzy || {}; K.frenzy.stacks = Math.floor(num(fr.stacks, 0, S.frenzy.stacks)); K.frenzy.left = num(fr.left, 0, S.frenzy.seconds); K.frenzy.tick = num(fr.tick, 0, S.frenzy.decay);
  const o = raw.overflow || {}; K.overflow.ward = num(o.ward, 0, max * S.overflow.cap); K.overflow.hold = num(o.hold, 0, S.overflow.hold);
  K.crescents = Math.floor(num(raw.crescents, 0, B.crescent.split.every - 1)); K.slashes = Math.floor(num(raw.slashes, 0, B.awakened.every - 1));
  if (K.where === whereOf(game)) { let i = 0; for (const q of Array.isArray(raw.puddles) ? raw.puddles : []) { if (i >= K.puddles.length || !q || typeof q !== 'object') break; const x = Number(q.x), y = Number(q.y); if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    Object.assign(K.puddles[i++], { on: true, x, y, left: num(q.left, 0, S.puddle.life * RELIC_STATUS_STRETCH_MAX), age: num(q.age, 0, 1e6), r: num(q.r, .1, S.puddle.radius) }); } }
  return K;
}
