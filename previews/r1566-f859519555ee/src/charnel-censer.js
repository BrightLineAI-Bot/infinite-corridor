// The Charnel Censer (Tim, 2026-12-30): a bone-and-brass thurible spun on a chain. Its job is to smoke foes, make corpses and spend
// them. A primary that scales with Focus and, at a half, Vigor (items.ts SCALING_BLENDS['magic+vigor'], read through game.ts
// weaponBonus as every primary is); Heavenly Pact class medium (brawler-spells.ts HEAVENLY_PACT.weapons). Every number of the weapon
// is in CHARNEL_CENSER below; the chain's timings and shares are melee-swing.ts PRIMARY_SWINGS['charnel-censer']; the heaps, marks,
// bursts, lances, kicks and Grave Bombs are remains.ts (REMAINS), of which the Censer is the first source. The item's identity is
// items.ts CENSER_ITEM; charnel-censer-view.ts draws it in Standard View, charnel-censer-cv.ts in Close View; charnel-censer-find.ts
// finds and forges it.
//
// 1. THE THURIBLE CHAIN (Attack): WHIRL (two hits), BACKWHIRL (two hits), DROP (one heavy hit). Single-target damage at heart: a
//    narrow-ish front arc. Every hit of hers (never an Echo copy's) lays a stack of INCENSE on the foe.
// 2. INCENSE: 0 to `incense.max` stacks a foe, lasting `incense.seconds` s, refreshed by each new stack. Each stack is +`perStack`
//    to her CORPSE damage only (bursts, lances, risings, kicked heaps, the Slam: remains.ts reads corpseScale), never to the chain
//    itself. A foe killed while smoked always leaves a full heap; a smoked foe near a heap widens its burst (remains.ts). Drawn as a
//    grey-gold haze on the foe; the thurible trails smoke from a pool of `pools.puffs` puffs.
// 3. THE DROP sows a Grave Mark under the first foe it strikes, or at the tip if it strikes none (remains.ts remainsSowMark), at most
//    one every `drop.gap` s. The mark rises into a full heap.
// 4. CORPSES: while the Censer is her weapon, kills leave heaps, bosses shed husks and a dodge through a heap kicks it (remains.ts).
//    Phase 2 adds the Orbit Spin and the charge ladder (the Charnel Burst, Ossein Lances, the Requiem Slam), which spend them.
//
// Bounded: the Incense records and the smoke puffs are fixed pools made once (game.censer); nothing allocates per frame. Saved for
// exact resume at playerRuntime.charnelCenser (savedCenser / restoreCenser, additive at schema 14): the Drop's mark clock and the
// Incense on foes in this area (by foe id). Puffs are presentation and end on a reload.
import { CENSER_ITEM, isCharnelCenser } from './items.js?v=r1566-f859519555ee';
import { remainsSowMark, remainsBurstAll, remainsCrackAll, remainsLances, remainsInReach, remainsBurstCrackAll, remainsRise } from './remains.js?v=r1566-f859519555ee';
import { ladderPerfect, windowOf, perfectMessage, PERFECT_BONUS } from './charge-ring.js?v=r1566-f859519555ee';
import { unharmablePerson } from './townsfolk.js?v=r1566-f859519555ee';
import { swingIndicator } from './melee-swing.js?v=r1566-f859519555ee';
import { golemTryForm, golemDetonate, golemSmoke, golemInReach, golemAuraMul, golemIncenseBonus, golemAttackMul, CORPSE_GOLEM } from './corpse-golem.js?v=r1566-f859519555ee'; // the Flesh Giant (Charnel Colossus): formed by the Slam, detonated by the Lances, smoked into Wraith form
import { tickCenserRig, censerEnd, typedRecord } from './charnel-censer-rig.js?v=r1566-f859519555ee'; // presentation: the chain and the motion both views draw

const f = Object.freeze;
export const CHARNEL_CENSER = f({
  key: CENSER_ITEM.key, name: CENSER_ITEM.name, property: CENSER_ITEM.property, weapon: 'charnel-censer', version: 1,
  profile: CENSER_ITEM.profile, // items.ts (its identity table)
  scaling: 'magic+vigor', // items.ts SCALING_BLENDS: Focus whole, Vigor at a half
  pact: 'medium', // brawler-spells.ts HEAVENLY_PACT.weapons
  incense: f({ max: 5, seconds: 5, perStack: .06 }),
  drop: f({ step: 3, gap: 3 }),
  // THE HOLD. The shares were tuned in a real Game arena by the role matrix (tests/charnel-censer-roles.test.ts, 2026-12-30): the spin
  // .35 -> .65 a tick (the cone .6 -> .75); medium sweep 1.5 -> 1.3; full Slam 1.8 -> 1.1, risings .5 -> .4, heaps .75 -> .4;
  // Requiem's corpse multiple 1.2 -> 1.1; tap shares .9/2.1 -> .76/1.78 (melee-swing.ts). THE ORBIT SPIN: holding Attack past the grace (armed or not; an armed hold
  // charges while it spins) whirls the thurible round her: a tick every `tick` s deals `share` of a hit to each foe in reach and lays
  // `stacks` Incense. Standing, a ring whose radius grows `ring.from` to `ring.to` over `ring.grow` s; walking (`walk` tiles/s or
  // faster), a `cone.degrees` cone `cone.length` long ahead at `cone.share`. She moves at × `move`; a dodge cancels it until let go.
  spin: f({ tick: .25, share: .65, stacks: 1, ring: f({ from: 1.2, to: 2.4, grow: 1.5 }), cone: f({ degrees: 100, length: 2.6, share: .75 }), move: .6, walk: .5, stun: .04, whileCharging: true }),
  // THE LADDER (weapon-arts.ts hands the charge here as it does Extinction's and Mage Master's: `presses` landed presses arm it, the hold
  // charges past `grace`; let go before `bands.small` SMALL, before `bands.full` MEDIUM, after it FULL; the full releases itself at `auto`;
  // the perfect window is charge-ring.js?v=r1566-f859519555ee's at the full band). `breath`: Gathered Breath's span and its longest stretch (as the staff's).
  ladder: f({
    presses: 3, grace: .2, bands: f({ small: .6, full: 2 }), auto: 2.8, breath: f({ span: 2, longCap: 1.6 }),
    small: f({ name: 'Charnel Burst', reach: 4.5, cooldown: 3 }), // each heap bursts at remains.ts REMAINS.burst (full 1.2, husk .6), × Incense; fizzles (charge kept) with no heap
    medium: f({ name: 'Ossein Lances', reach: 5.5, cooldown: 2, own: 3, sweep: f({ degrees: 160, share: 1.3, reach: 2.4, stun: .12 }) }), // `own` lances from the thurible itself: never fizzles
    full: f({ name: 'Requiem Slam', radius: 2.5, share: 1.1, stacks: 5, husks: 3, rise: .4, ring: 1.6, reach: 5, heaps: .4, cooldown: 8, stun: .3 }),
  }),
  // REQUIEM (opened by the full charge, phase 2): `seconds` s; her corpse damage × `corpse`; Drops sow with no gap (still at most
  // remains.ts REMAINS.pools.marks marks). Saved additively in playerRuntime.charnelCenser (`requiem`), as Extinction's mode is.
  requiem: f({ seconds: 10, corpse: 1.1, gapless: true }),
  // the smoke (presentation): a puff every `every` s while it swings (`idleEvery` at rest) from the thurible's real place on its chain,
  // so the trail follows the arc; each rises, swells, curls (`curl` rad/s about its own drift) and fades. Reduced motion: `still`.
  smoke: f({ every: .04, idleEvery: .32, life: 1.1, rise: .5, drift: .35, curl: 2.4, swell: .16, still: f({ every: .12, idleEvery: .6 }), size: f({ min: .12, max: .28 }) }),
  chain: f({ length: 1.05, ball: .2 }), // presentation: the chain from her hand and the thurible's radius (tiles), both views
  look: f({ brass: '#b8893a', brassLit: '#f2d27e', bone: '#e9dfc6', boneShade: '#b9a989', chain: '#7c6a4a', ember: '#ffb34a', smoke: 'rgba(196,186,160,1)', smokeGold: 'rgba(214,182,110,1)', haze: 'rgba(205,190,150,1)', hazeGold: 'rgba(222,186,96,1)' }), // one palette with remains.ts REMAINS.look: bone, brass-gold, ember, ash
  messages: f({ mark: 'A Grave Mark is sown.', fizzle: 'Charnel Burst: no corpse in reach.', cooldown: 'Not ready yet.', small: 'Charnel Burst!', medium: 'Ossein Lances!', full: 'Requiem Slam!', requiem: 'Requiem: the dead answer you.' }),
  pools: f({ incense: 24, puffs: 16, flashes: 10 }),
});
const C = CHARNEL_CENSER;
export const censerKit = (save) => isCharnelCenser(save?.equipment?.primary);
export const censerInHand = (save) => censerKit(save) && save?.activeWeaponSlot !== 'secondary';

// ---------------------------------------------------------------- state (fixed pools)
const newIncense = () => { const q = { on: false, id: '', foe: null, stacks: 0, left: .5 }; q.left = 0; return q; }; // fractional at birth: no box a write
const newPuff = () => { const q = { life: .5, max: 1.5, x: .5, y: .5, z: .5, r: .2, gold: 0, vx: .5, vy: .5, spin: .5 }; q.life = 0; return q; }; // made with fractions, so its fields hold doubles in place (no box a write)
const newFlash = () => { const q = { life: .5, max: 1.5, kind: '', x: .5, y: .5, r: .5, a: .5 }; q.life = q.x = q.y = q.r = q.a = 0; return q; };
export function censerState(game) {
  return (game.censer ||= {
    where: whereOf(game), clock: 0, markAt: -1e9, puffAt: 0, lx: NaN, ly: NaN, requiem: 0,
    cd: { small: 0, medium: 0, full: 0 }, band: '', bandFlash: 0, flashes: Array.from({ length: C.pools.flashes }, newFlash),
    spin: { on: false, held: 0, still: 0, tick: 0, phase: 0, walking: false, latch: false, reach: 0, ticks: 0 },
    incense: Array.from({ length: C.pools.incense }, newIncense), puffs: Array.from({ length: C.pools.puffs }, newPuff),
    stats: { stacks: 0, marks: 0, refused: 0, hits: 0, spinTicks: 0, small: 0, medium: 0, full: 0, fizzles: 0, perfects: 0 },
  });
}
export function clearCenserField(game) { const K = game.censer; if (!K) return; for (const q of K.incense) { q.on = false; q.foe = null; q.id = ''; } for (const q of K.puffs) q.life = 0; for (const q of K.flashes) q.life = 0; endSpin(K); }
export function clearCenser(game) { const K = game.censer; if (!K) return; clearCenserField(game); K.markAt = -1e9; K.requiem = 0; K.cd.small = K.cd.medium = K.cd.full = 0; K.band = ''; }
const endSpin = (K) => { const S = K.spin; S.on = false; S.still = 0; S.tick = 0; S.reach = 0; };
// Requiem (phase 2's full charge opens it; the hook is here so its rules live with the weapon's): `seconds` s, refreshed, never stacked.
export function openRequiem(game, seconds = C.requiem.seconds) { const K = censerState(game); K.requiem = Math.max(K.requiem, Math.max(0, Math.min(C.requiem.seconds, Number(seconds) || 0))); return K.requiem; }
export const requiemOn = (game) => (Number(game?.censer?.requiem) || 0) > 0;
const whereOf = (game) => (typeof game?.orreryWhere === 'function' ? game.orreryWhere() : '');
const hittable = (e) => !!e && !e.dead && !e.untargetable && !unharmablePerson(e) && Number(e.hp) > 0;
function record(K, e) { const id = String(e.id); for (const q of K.incense) if (q.on && (q.foe === e || q.id === id)) return q; return null; }

// ---------------------------------------------------------------- Incense
// The Incense stacks on foe `e` (0 when none).
export function incenseOn(game, e) { const K = game?.censer; if (!K || !e) return 0; const q = record(K, e); return q && q.left > 0 ? q.stacks : 0; }
export const foeSmoked = (game, e) => incenseOn(game, e) > 0;
// Her corpse damage on `e`: × (1 + perStack × stacks). Only remains.js?v=r1566-f859519555ee's corpse blows read it, never the chain.
export const corpseScale = (game, e) => (1 + C.incense.perStack * Math.min(C.incense.max, incenseOn(game, e))) * (requiemOn(game) ? C.requiem.corpse : 1) * golemAuraMul(game); // and Requiem's, and the Flesh Giant's bond (corpse-golem.ts)
// Lays `n` stacks on `e` (capped; refreshes the time). The pool is fixed: a full pool replaces the record nearest its end.
export function addIncense(game, e, n = 1) {
  if (!hittable(e) || !(n > 0)) return 0; const K = censerState(game);
  let q = record(K, e); if (!q) { q = K.incense[0]; for (const r of K.incense) { if (!r.on) { q = r; break; } if (r.left < q.left) q = r; } q.on = true; q.foe = e; q.id = String(e.id); q.stacks = 0; }
  q.stacks = Math.min(C.incense.max, q.stacks + Math.floor(n)); q.left = C.incense.seconds + golemIncenseBonus(game); K.stats.stacks += n; // the Flesh Giant's bond lengthens it return q.stacks;
}
// One landed hit of the chain (game.ts meleeHitFoe; never an Echo copy): a stack of Incense; the Drop's first struck foe gets its mark.
export function censerHit(game, e, now, committed = null) {
  const K = censerState(game); void now; K.stats.hits++;
  if (!e.dead) addIncense(game, e, 1);
  flashAt(K, 'hit', e.x + .5, e.y + .45, .3, .18, (K.clock * 2.7) % 6.283); // presentation: the impact's star
  if (committed && Number(committed.primaryStep) === C.drop.step && !committed.sown) { committed.sown = 1; sowDrop(game, K, e.x + .5, e.y + .45); }
}
// The Drop's active window ended (game.ts tickMeleeSwing): one that struck nothing sows its mark at the tip.
export function censerSwingDone(game, q, now) {
  void now; const P = q?.payload;
  if (P && !P.smoked && game.corpseGolem?.on && q.aim) { P.smoked = 1; const pl = game.player, rr = Number(P.profile?.range) || C.profile.range; // the Flesh Giant: a swing whose arc takes him in smokes him (Wraith form), never hurts him
    if (golemInReach(game, pl.x + .5, pl.y + .45, rr, q.aim.x, q.aim.y, Math.cos(CORPSE_GOLEM.wraith.arc / 2 * Math.PI / 180))) golemSmoke(game, 1); }
  if (!P || Number(q.step) !== C.drop.step || P.sown) return false; P.sown = 1;
  const K = censerState(game), p = game.player, r = Number(P.profile?.range) || C.profile.range;
  return sowDrop(game, K, p.x + .5 + q.aim.x * r, p.y + .45 + q.aim.y * r);
}
function sowDrop(game, K, x, y) {
  if (!(K.requiem > 0 && C.requiem.gapless) && K.clock - K.markAt < C.drop.gap) { K.stats.refused++; return false; } // Requiem: no gap
  if (!remainsSowMark(game, x, y)) return false;
  K.markAt = K.clock; K.stats.marks++; return true;
}
export const markReadyIn = (game) => { const K = game?.censer; return K ? Math.max(0, C.drop.gap - (K.clock - K.markAt)) : 0; };

// ---------------------------------------------------------------- the frame
export function tickCenser(game, dt, now, held = false) {
  const K = game.censer; if (!K) return;
  if (!(dt >= 0) || !Number.isFinite(dt)) dt = 0; dt = Math.min(dt, .25);
  if (K.map !== game.map || K.area !== game.area) { K.map = game.map; K.area = game.area; const where = whereOf(game); if (K.where !== where) { clearCenserField(game); K.where = where; } } // the area's key only when the map changes (no string a frame)
  K.clock += dt; if (K.requiem > 0) K.requiem = Math.max(0, K.requiem - dt);
  for (const k in K.cd) if (K.cd[k] > 0) K.cd[k] = Math.max(0, K.cd[k] - dt); if (K.bandFlash > 0) K.bandFlash = Math.max(0, K.bandFlash - dt);
  for (const q of K.flashes) if (q.life > 0) q.life = Math.max(0, q.life - dt);
  tickSpin(game, K, dt, now, held);
  for (const q of K.incense) { if (!q.on) continue; if (!q.foe && q.id) q.foe = findFoe(game, q.id); q.left -= dt; if (q.left <= 0 || (q.foe && !hittable(q.foe))) { q.on = false; q.foe = null; q.id = ''; q.stacks = 0; } }
  // smoke: the thurible trails a puff every `every` s while it swings (`idleEvery` at rest), from a fixed pool (presentation)
  const Sm = C.smoke, still = !!(game.presentation?.reduceMotion || game.presentation?.safeMode);
  for (const q of K.puffs) if (q.life > 0) { q.life = Math.max(0, q.life - dt); q.z += Sm.rise * dt; q.r += dt * Sm.swell; if (!still) { const c = Math.cos(q.spin * dt), s2 = Math.sin(q.spin * dt), vx = q.vx * c - q.vy * s2; q.vy = q.vx * s2 + q.vy * c; q.vx = vx; } q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 1 - dt * 1.5; q.vy *= 1 - dt * 1.5; }
  if (!censerInHand(game.save) || !game.player) return;
  tickCenserRig(game, dt, now); const end = censerEnd(game, END);
  const swinging = K.spin.on || !!game.weaponArts?.hold?.on || game.pendingMeleeContact?.v === 3 && game.pendingMeleeContact.weapon === C.weapon, at = end || thuribleAt(game, now, THURIBLE, swinging ? swingIndicator(game, now, SI) : null);
  const ex = Number.isFinite(K.lpx) ? (at.x - K.lpx) / Math.max(dt, 1e-3) : 0, ey = Number.isFinite(K.lpy) ? (at.y - K.lpy) / Math.max(dt, 1e-3) : 0; K.lpx = at.x; K.lpy = at.y;
  K.puffAt -= dt; if (K.puffAt <= 0) { K.puffAt = swinging ? (still ? Sm.still.every : Sm.every) : (still ? Sm.still.idleEvery : Sm.idleEvery); puff(K, at.x, at.y, at.z, swinging, still ? 0 : -ex * .08, still ? 0 : -ey * .08); }
}
const END = { x: .5, y: .5, z: .5, dx: .5, dy: .5, dz: .5 }; // fractional at birth: its fields hold doubles in place
function puff(K, x, y, z, gold, vx = 0, vy = 0) {
  let s = K.puffs[0]; for (const q of K.puffs) { if (!(q.life > 0)) { s = q; break; } if (q.life < s.life) s = q; }
  const Sm = C.smoke, u = (K.clock * 7.3) % 1, m = Math.hypot(vx, vy), cap = m > Sm.drift ? Sm.drift / m : 1;
  s.life = Sm.life; s.max = Sm.life; s.x = x; s.y = y; s.z = z; s.r = Sm.size.min + (Sm.size.max - Sm.size.min) * u; s.gold = gold ? 1 : 0;
  s.vx = vx * cap + (u - .5) * .1; s.vy = vy * cap + ((K.clock * 3.1) % 1 - .5) * .1; s.spin = (u < .5 ? -1 : 1) * Sm.curl; // it drifts back along the arc, curling
}
const findFoe = (game, id) => { const E = game.enemies || []; for (let i = 0; i < E.length; i++) if (String(E[i].id) === id) return E[i]; return null; };
// Where the thurible hangs now (rules' coordinates: x, y the tile plane, z its height), written into `out`: at rest, swaying below
// her hand on its chain; in a swing, out at the swing's own angle and reach (melee-swing.ts swingIndicator). Both views read it.
const THURIBLE = { x: 0, y: 0, z: 0, a: 0, swinging: false }, SI = {};
export function thuribleAt(game, now, out = {}, swing = null) {
  const p = game.player, cx = p.x + .5, cy = p.y + .45, q = swing || null, S = game.censer?.spin;
  if (S?.on) { const r = Math.max(.9, S.reach * .72); out.x = cx + Math.cos(S.phase) * r; out.y = cy + Math.sin(S.phase) * r; out.z = .75; out.a = S.phase; out.swinging = true; return out; } // the Orbit Spin: whirling round her
  if (q && q.weapon === C.weapon) { const a = q.phase === 'active' && Number.isFinite(q.trail) ? q.trail : q.angle, r = q.tip * (q.phase === 'windup' || q.phase === 'hold' ? .7 : 1);
    out.x = cx + Math.cos(a) * r; out.y = cy + Math.sin(a) * r; out.z = q.step === C.drop.step && (q.phase === 'windup' || q.phase === 'hold') ? .9 + .5 * q.windup : .45; out.a = a; out.swinging = true; return out; }
  const aim = game.save?.lastAim, ax = Number(aim?.x) || 0, ay = Number(aim?.y) || 1, sway = Math.sin((Number(now) || 0) / 380) * .18;
  out.x = cx + ax * .32 - ay * .28; out.y = cy + ay * .32 + ax * .28 + sway * .2; out.z = .35; out.a = Math.atan2(ay, ax) + sway; out.swinging = false; return out;
}

// ---------------------------------------------------------------- exact resume (playerRuntime.charnelCenser)
const r3 = (n) => Math.round((Number(n) || 0) * 1000) / 1000;
const num = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(Number(v)) ? Number(v) : lo));
export function savedCenser(game) {
  const K = game?.censer; if (!K) return null; const incense = [];
  for (const q of K.incense) if (q.on && q.left > 0) incense.push([q.foe ? String(q.foe.id) : q.id, q.stacks, r3(q.left)]);
  const mark = Math.max(0, C.drop.gap - (K.clock - K.markAt));
  const cd = K.cd.small > 0 || K.cd.medium > 0 || K.cd.full > 0;
  if (!incense.length && !(mark > 0) && !(K.requiem > 0) && !cd) return null;
  return { v: 1, where: K.where, mark: r3(mark), incense, ...(K.requiem > 0 ? { requiem: r3(K.requiem) } : {}), ...(cd ? { cd: { small: r3(K.cd.small), medium: r3(K.cd.medium), full: r3(K.cd.full) } } : {}) }; // requiem, cd: additive (phase 2)
}
export function restoreCenser(game, raw) {
  if (game.censer) clearCenser(game);
  if (!raw || typeof raw !== 'object' || raw.v !== 1) return null;
  const K = censerState(game); K.clock = 0; K.markAt = num(raw.mark, 0, C.drop.gap) - C.drop.gap; K.where = typeof raw.where === 'string' ? raw.where : whereOf(game); K.requiem = num(raw.requiem, 0, C.requiem.seconds);
  { const cd = raw.cd || {}, L = C.ladder; K.cd.small = num(cd.small, 0, L.small.cooldown); K.cd.medium = num(cd.medium, 0, L.medium.cooldown); K.cd.full = num(cd.full, 0, L.full.cooldown); }
  if (K.where === whereOf(game)) { let i = 0; for (const a of Array.isArray(raw.incense) ? raw.incense.slice(0, C.pools.incense) : []) { if (!Array.isArray(a) || typeof a[0] !== 'string' || !a[0]) continue;
    Object.assign(K.incense[i++], { on: true, id: a[0].slice(0, 160), foe: null, stacks: Math.floor(num(a[1], 1, C.incense.max)), left: num(a[2], 0, C.incense.seconds + CORPSE_GOLEM.aura.incense) }); } }
  return K;
}

// ---------------------------------------------------------------- the Orbit Spin
// Spinning now (game.ts slows her by `spin.move` while it is).
export const censerSpinning = (game) => !!game?.censer?.spin?.on;
function tickSpin(game, K, dt, now, held) {
  const S = K.spin, Sp = C.spin, p = game.player;
  if (!held) { S.held = 0; S.latch = false; } else S.held += dt;
  const dodging = !!p && now < (Number(p.dodgeUntil) || 0);
  if (dodging && S.on) { S.latch = true; } // a dodge cancels it until the button is let go
  const swing = game.pendingMeleeContact?.v === 3 && game.pendingMeleeContact.weapon === C.weapon;
  const want = held && !S.latch && !dodging && !swing && S.held >= C.ladder.grace && censerInHand(game.save) && !!p && p.hp > 0;
  if (!want) { if (S.on) endSpin(K); K.lx = NaN; return; }
  if (!S.on) { S.on = true; S.tick = 0; S.still = 0; }
  const cx = p.x + .5, cy = p.y + .45, moved = Number.isFinite(K.lx) && dt > 0 ? Math.hypot(cx - K.lx, cy - K.ly) / dt : 0; K.lx = cx; K.ly = cy;
  S.walking = moved >= Sp.walk; S.still = S.walking ? 0 : Math.min(Sp.ring.grow, S.still + dt);
  S.reach = S.walking ? Sp.cone.length : Sp.ring.from + (Sp.ring.to - Sp.ring.from) * (S.still / Sp.ring.grow);
  S.phase = (S.phase + dt * (Math.PI * 2) / (Sp.tick * 2)) % (Math.PI * 2); // a turn every two ticks (presentation)
  S.tick += dt; let n = 0;
  while (S.tick >= Sp.tick && n < 2) { S.tick -= Sp.tick; n++; spinTick(game, K, now, cx, cy); }
  if (S.tick >= Sp.tick) S.tick = 0; // a long frame: the rest are dropped
}
function spinTick(game, K, now, cx, cy) {
  const S = K.spin, Sp = C.spin, base = Number(typeof game.remainsHitBase === 'function' ? game.remainsHitBase(now) : 0) || 0; S.ticks++; K.stats.spinTicks++;
  const aim = game.save?.lastAim, ax = Number(aim?.x) || 0, ay = Number(aim?.y) || 1, am = Math.hypot(ax, ay) || 1, half = Sp.cone.degrees / 2 * Math.PI / 180, cosH = Math.cos(half);
  const share = S.walking ? Sp.cone.share : Sp.share, E = game.enemies || [], len = E.length;
  for (let i = 0; i < len && i < E.length; i++) { const e = E[i]; if (!hittable(e)) continue; const dx = e.x + .5 - cx, dy = e.y + .45 - cy, d = Math.hypot(dx, dy), pad = Math.max(0, (Number(e.bodyRadius) || .38) - .38);
    if (d > S.reach + pad) continue; if (S.walking && d > .3 && (dx * ax + dy * ay) / (d * am) < cosH) continue;
    if (base > 0) blow(game, e, base * share * golemAttackMul(game), now, Sp.stun, cx, cy); if (!e.dead) addIncense(game, e, Sp.stacks); } // (the Flesh Giant's bond: her blows near him)
  if (game.corpseGolem?.on && golemInReach(game, cx, cy, S.reach, ax, ay, S.walking ? cosH : -2)) golemSmoke(game, Sp.stacks); // the Flesh Giant in her reach: smoked, never struck
}
const blow = (game, e, amount, now, stun, x, y) => Number(typeof game.remainsBlow === 'function' ? game.remainsBlow(e, amount, now, stun, x, y, 0) : 0) || 0;
function flashAt(K, kind, x, y, r, life, a = 0) { let s = K.flashes[0]; for (const q of K.flashes) { if (!(q.life > 0)) { s = q; break; } if (q.life < s.life) s = q; } s.life = life; s.max = life; s.kind = kind; s.x = x; s.y = y; s.r = r; s.a = a; }

// ---------------------------------------------------------------- the ladder (weapon-arts.ts hands the charge here)
const BANDS = { small: 0, full: 0, max: 0 };
export function censerBands(k = 1) {
  const q = Math.max(.05, Math.min(1, Number(k) || 1)), L = C.ladder;
  BANDS.small = L.bands.small * q; BANDS.full = L.bands.full * q; BANDS.max = BANDS.full + (L.auto - L.bands.full) * Math.min(L.breath.longCap, 1 / q);
  return BANDS;
}
const breathK = (game) => (typeof game?.chargeQuicken === 'function' ? Number(game.chargeQuicken(C.ladder.breath.span)) || 1 : 1);
export const censerBand = (held, k = 1) => { const b = censerBands(k), h = Number(held) || 0; return h >= b.full ? 'full' : h >= b.small ? 'medium' : 'small'; };
export function censerHoldTick(game, dt, now, held) {
  const K = censerState(game), k = breathK(game), band = censerBand(held, k); void dt; void now;
  if (band !== K.band) { if (K.band) K.bandFlash = .35; K.band = band; }
  return held >= censerBands(k).max;
}
// Let go (weapon-arts.ts release): true spends the charge; false keeps it (a band on cooldown, or a Charnel Burst with no heap).
export function censerRelease(game, now, held) {
  const K = censerState(game), k = breathK(game), b = censerBands(k), band = censerBand(held, k); K.band = '';
  if (!(game.player?.hp > 0)) return false;
  if (band === 'small') return castBurst(game, K, now);
  if (band === 'medium') return castLances(game, K, now);
  return castSlam(game, K, now, ladderPerfect(held, b.full, b.max, k, windowOf(game)));
}
function refuse(game) { game.message = C.messages.cooldown; return false; }
const centre = (game) => [game.player.x + .5, game.player.y + .45];
function castBurst(game, K, now) {
  const L = C.ladder.small; if (K.cd.small > 0) return refuse(game);
  const [x, y] = centre(game); if (!remainsInReach(game, x, y, L.reach)) { K.stats.fizzles++; game.message = C.messages.fizzle; return false; }
  remainsBurstAll(game, x, y, L.reach, 1, now); K.cd.small = L.cooldown; K.stats.small++;
  flashAt(K, 'small', x, y, L.reach, .5); game.message = C.messages.small; game.censerVisual?.('small', now); return true;
}
function castLances(game, K, now) {
  const L = C.ladder.medium; if (K.cd.medium > 0) return refuse(game);
  const [x, y] = centre(game), d = typeof game.artAim === 'function' ? game.artAim(null) : game.save?.lastAim, ax = Number(d?.x) || 1, ay = Number(d?.y) || 0, am = Math.hypot(ax, ay) || 1;
  remainsCrackAll(game, x, y, L.reach, 1, now); remainsLances(game, x + ax / am * .6, y + ay / am * .6, L.own, 1); // the thurible's own three: never a fizzle
  const base = Number(typeof game.remainsHitBase === 'function' ? game.remainsHitBase(now) : 0) || 0, cosH = Math.cos(L.sweep.degrees / 2 * Math.PI / 180), E = game.enemies || [], len = E.length;
  for (let i = 0; i < len && i < E.length; i++) { const e = E[i]; if (!hittable(e)) continue; const dx = e.x + .5 - x, dy = e.y + .45 - y, dd = Math.hypot(dx, dy), pad = Math.max(0, (Number(e.bodyRadius) || .38) - .38);
    if (dd > L.sweep.reach + pad || (dd > .3 && (dx * ax + dy * ay) / (dd * am) < cosH)) continue; if (base > 0) blow(game, e, base * L.sweep.share * golemAttackMul(game), now, L.sweep.stun, x, y); }
  K.cd.medium = L.cooldown; K.stats.medium++;
  const blast = golemDetonate(game, now); // the Flesh Giant bursts as a giant Grave Bomb (after the lances, so the heaps he leaves stay for her)
  flashAt(K, 'sweep', x, y, L.sweep.reach, .4, Math.atan2(ay, ax)); if (!blast) game.message = C.messages.medium; game.censerVisual?.('sweep', now); return true;
}
function castSlam(game, K, now, perfect) {
  const L = C.ladder.full; if (K.cd.full > 0) return refuse(game);
  const [x, y] = centre(game), base = Number(typeof game.remainsHitBase === 'function' ? game.remainsHitBase(now) : 0) || 0, E = game.enemies || [], len = E.length, mul = perfect ? PERFECT_BONUS : 1;
  for (let i = 0; i < len && i < E.length; i++) { const e = E[i]; if (!hittable(e)) continue; const pad = Math.max(0, (Number(e.bodyRadius) || .38) - .38); if (Math.hypot(e.x + .5 - x, e.y + .45 - y) > L.radius + pad) continue;
    if (base > 0) blow(game, e, base * L.share * mul * corpseScale(game, e), now, L.stun, x, y); if (!e.dead) addIncense(game, e, L.stacks); } // the Slam is corpse damage (Incense reads it); its foes go to full Incense
  const golem = golemTryForm(game, x, y); // Charnel Colossus: the heaps in reach stand up as the Flesh Giant instead of bursting
  for (let i = 0; i < L.husks; i++) { const a = -Math.PI / 2 + i * Math.PI * 2 / L.husks; remainsRise(game, x + Math.cos(a) * L.ring, y + Math.sin(a) * L.ring, L.rise, 'husk', now); }
  remainsBurstCrackAll(game, x, y, L.reach, L.heaps, now);
  openRequiem(game); K.cd.full = L.cooldown; K.stats.full++; if (perfect) K.stats.perfects++;
  flashAt(K, 'slam', x, y, L.radius, .7); if (!golem) game.message = perfect ? `${perfectMessage(L.name)} ${C.messages.requiem}` : `${C.messages.full} ${C.messages.requiem}`; game.censerVisual?.('slam', now); return true;
}
