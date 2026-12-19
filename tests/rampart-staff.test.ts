// The Rampart Staff (Tim, 2026-12-18; src/rampart-staff.ts): a Bo staff that scales with Resolve (Defense) and Focus, and with it
// equipped, Defense past the soft cap is never wasted: Fortitude (damage), Tenacity (less damage taken) and the Psionic Shield.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, characterStats, damageTakenScale, reductionCurve, scaledBonus, DAMAGE_REDUCTION, tenetMastery, toughness } from '../src/game.ts';
import { createCombatant } from '../src/combat.ts';
import { RAMPART_STAFF as R, RAMPART_CURVE, rawReduction, excessReduction, fortitude, tenacity, excessRanks, shieldMax, rampartTakenScale, savedRampart, restoreRampart, liveRampart, rampartBand, rampartBands } from '../src/rampart-staff.ts';
import { RAMPART_ITEM, isRampartStaff, ensureRampartStaff, isValidItem, weaponScaling, weaponKey, primaryProfile, SCALING_BLENDS, scalingRanks, scaledGearNames } from '../src/items.ts';
import { PRIMARY_SWINGS, circleTouchesArc, circleTouchesSector } from '../src/melee-swing.ts';
import { mightMastery, MIGHT_MASTERY } from '../src/brawler-spells.ts';
import { RAMPART_FIND, RAMPART_RECIPE, chooseRampartFind, layRampartFind, openRampartWall, forgeRampart, rampartItem, rampartRecipeOpen, rampartScent } from '../src/rampart-staff-find.ts';
import { TOOL_FORMS } from '../src/lattice-fields.ts';
import { rampartEffectPlan, RAMPART_EFFECT_SLOTS, RAMPART_CV, rampartEffectTriangles, writeRampartEffectSlot, RAMPART_WALL_MODEL } from '../src/rampart-staff-cv.ts';
import { PERFECT_BONUS } from '../src/charge-ring.ts';

const near = (a, b, e = 1e-9) => Math.abs(a - b) <= e;
const staff = (power = 20, extra = {}) => ({ id: RAMPART_ITEM.key, name: RAMPART_ITEM.name, slot: 'primary', power, basePower: power, upgradeRank: 0, property: RAMPART_ITEM.property, tier: 'rare', affixes: [], ...extra });
const fists = (power = 20) => ({ id: 'primary-iron-fists', name: 'Iron Fists', slot: 'primary', power, basePower: power, property: 'brawler', tier: 'rare', affixes: [] });
function arena(o = {}) {
  const s = freshSave(); s.seed = 'RAMPART-TEST'; s.level = o.level ?? 40;
  s.stats = { Might: 1, Finesse: 1, Focus: 11, Vigor: 11, Resolve: 21, ...(o.stats || {}) };
  s.equipment.primary = o.primary ?? staff(o.power ?? 47, o.extra);
  s.equipment.armor = { id: 'a', name: 'Armor', slot: 'armor', power: o.armor ?? 47, affixes: [] };
  if (o.passives) { s.perception.aperture = 3255; s.farArray = { listeners: 1 }; s.lattice = { ...(s.lattice || {}), passives: o.passives }; }
  s.maxHp = characterStats(s).maxHp; s.hp = s.maxHp;
  const g = new Game(s, 0);
  g.map = { ...g.map, width: 32, height: 32, exits: null, objects: [], enemySpawns: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'ash', blocked: false })) };
  g.area = 'dungeon'; Object.assign(g.player, { x: 10, y: 10, facing: 'right', hp: s.maxHp }); s.lastAim = { x: 1, y: 0 };
  g.enemies = [];
  const clock = { now: 1000 };
  return { g, s, p: g.player, clock };
}
const foe = (g, dx = .9, dy = 0, id = 'foe-0') => { const e = Object.assign(createCombatant('rootBrute', g.player.x + dx, g.player.y + dy), { id, hp: 1e9, maxHp: 1e9, damage: 0 }); g.enemies.push(e); return e; };
// One frame; `blow` (optional) lands a foe's blow inside the frame (after its health baseline), as a creature's own would.
function step(g, clock, o = {}) {
  let press = !!o.tap, hit = o.blow || null;
  g.update(o.dt ?? .02, { state: { x: 0, y: 0 }, consume: (k) => { if (k === 'tool' && hit) { const h = hit; hit = null; h(); } return k === 'attack' && press ? !(press = false) : false; }, held: (k) => k === 'attack' && !!o.held, aimDrag: () => null }, clock.now += (o.dt ?? .02) * 1000);
}
const run = (g, clock, seconds, o = {}) => { for (let t = 0; t < seconds - 1e-9; t += .02) step(g, clock, o); };

test('one frozen table; identity, profile, the Resolve + Focus blend and Tenet Mastery', () => {
  assert.ok(Object.isFrozen(R) && Object.isFrozen(R.shield) && Object.isFrozen(R.ballast) && Object.isFrozen(PRIMARY_SWINGS['rampart-staff']));
  const w = staff(); assert.ok(isRampartStaff(w) && isValidItem(w)); assert.equal(weaponKey(w), 'rampart-staff'); assert.equal(primaryProfile(w).range, RAMPART_ITEM.profile.range);
  assert.ok(isRampartStaff({ id: `${RAMPART_ITEM.key}-forged-3`, name: 'x' }), 'forged copies are the staff');
  assert.equal(weaponScaling(w), 'resolve+focus'); assert.deepEqual({ ...SCALING_BLENDS['resolve+focus'] }, { resolve: 1, magic: .5 });
  const s = freshSave(), rank = (sv, st) => Math.max(1, Number(sv.stats[st]) || 1);
  s.stats.Resolve = 31; s.stats.Focus = 1; assert.equal(scalingRanks('resolve+focus', rank, s), 31, 'a Resolve rank counts whole');
  s.stats.Resolve = 1; s.stats.Focus = 21; assert.equal(scalingRanks('resolve+focus', rank, s), 11, 'a Focus rank counts a half');
  s.stats.Resolve = 201; assert.equal(scalingRanks('resolve+focus', rank, s), 211, 'no cap');
  // a Resolve rank is worth what a Might rank is to a Might weapon, and Tenet Mastery is Might Mastery's curve on Resolve
  const r = freshSave(); r.equipment.primary = w; r.stats.Resolve = 30; const m = freshSave(); m.stats.Might = 30; m.equipment.primary = fists();
  assert.equal(scaledBonus(r, 'resolve+focus', 'melee'), scaledBonus(m, 'might', 'melee')); assert.ok(near(tenetMastery(r), mightMastery(m)));
  assert.ok(near(tenetMastery(r), 1 + MIGHT_MASTERY.k * 29 ** MIGHT_MASTERY.exp));
  assert.ok(scaledGearNames('magic').includes(RAMPART_ITEM.name), 'listed under Focus'); assert.ok(TOOL_FORMS.tenet?.text.includes(R.name));
});

test('Defense past the soft cap: the curve restated, inverted exactly, and Fortitude and Tenacity bounded', () => {
  assert.deepEqual({ ...RAMPART_CURVE }, { ...DAMAGE_REDUCTION }, 'the restated curve is the game\'s');
  for (const raw of [0, .2, .45, .46, .9, 1.58, 2.92, 8.93, 30]) assert.ok(near(rawReduction(reductionCurve(raw)), raw, 1e-6 * Math.max(1, raw)), `raw ${raw}`);
  assert.equal(excessReduction(.4), 0); assert.equal(fortitude(.4), 0); assert.equal(tenacity(.4), 0);
  const x = 1.13, dr = reductionCurve(.45 + x);
  assert.ok(near(fortitude(dr), R.fortitude.k * x ** R.fortitude.exp, 1e-9)); assert.ok(near(tenacity(dr), R.tenacity.max * x / (x + R.tenacity.knee), 1e-9));
  for (const raw of [1e3, 1e6]) { const d = reductionCurve(raw); assert.ok(fortitude(d) <= R.fortitude.cap + 1e-12 && tenacity(d) < R.tenacity.max && Number.isFinite(fortitude(d))); }
  assert.ok(fortitude(.79999999) <= R.fortitude.cap && Number.isFinite(rawReduction(.8)) && Number.isFinite(rawReduction(.95)));
});

test('kit-only: Tenacity and the shield hold only with the staff; every other build takes blows as before', () => {
  const A = arena(), B = arena({ primary: fists(47) }), drA = characterStats(A.s).damageReduction, drB = characterStats(B.s).damageReduction;
  assert.equal(drA, drB, 'the global curve is unchanged');
  assert.equal(rampartTakenScale(B.s, drB), 1); assert.ok(near(rampartTakenScale(A.s, drA), 1 - tenacity(drA)));
  assert.ok(near(damageTakenScale(A.s) / damageTakenScale(B.s), 1 - tenacity(drA), 1e-9), 'one more layer, exactly Tenacity');
  run(B.g, B.clock, .1); assert.equal(B.g.rampart, undefined, 'no runtime without the staff');
  run(A.g, A.clock, .1); assert.ok(A.g.rampart && A.g.rampart.shield.max > 0);
  // the floor still holds under every layer
  A.g.rampart.stance = 1; run(A.g, A.clock, .02); assert.ok(damageTakenScale(A.s, true) >= .1 - 1e-12);
});

test('the Psionic Shield: its size, it takes blows first, refills after a pause, breaks and comes back after its cooldown', () => {
  const { g, s, p, clock } = arena(); const e = foe(g); g.enemies = []; run(g, clock, .05); // the foe strikes only when the test says
  const dr = characterStats(s).damageReduction, n = excessRanks(s, dr), max = s.maxHp * Math.min(R.shield.share, R.shield.share * n / (n + R.shield.knee));
  assert.ok(near(g.rampart.shield.max, max, 1e-9) && near(shieldMax(s, dr, s.maxHp), max, 1e-9)); assert.ok(max > 0 && max <= s.maxHp * R.shield.share);
  assert.ok(n <= s.stats.Resolve - 1, 'never more ranks than she put in');
  run(g, clock, 5); const S = g.rampart.shield; assert.ok(near(S.hp, S.max, 1e-6), `refilled to full (${S.hp}/${S.max})`);
  // a blow smaller than the shield: health untouched, the shield takes it, Ballast fills
  const hp0 = p.hp, sh0 = S.hp; step(g, clock, { blow: () => g.packHurt(e, 10, {}, clock.now) });
  assert.equal(p.hp, hp0, 'health untouched'); assert.ok(S.hp < sh0, 'the shield took it'); assert.ok(g.rampart.ballast > 0, 'Ballast filled');
  // struck, it waits `idle` s before refilling
  const after = S.hp; run(g, clock, R.shield.idle - .2); assert.ok(near(S.hp, after, 1e-9), 'no refill while it waits'); run(g, clock, 1); assert.ok(S.hp > after);
  // a blow bigger than the shield: it breaks, the rest reaches her health
  const big = (S.max * 3) / damageTakenScale(s); step(g, clock, { blow: () => g.packHurt(e, big, {}, clock.now) });
  assert.equal(S.hp, 0); assert.ok(S.broken > 0, 'broken'); assert.ok(p.hp < hp0, 'the rest got through'); assert.equal(g.rampart.stats.breaks, 1);
  run(g, clock, R.shield.breakCooldown - .3); assert.equal(S.hp, 0, 'nothing during the cooldown');
  run(g, clock, .5 + R.shield.rebuild); assert.ok(near(S.hp, S.max, 1e-6), 'rebuilt from empty after its cooldown'); assert.equal(S.broken, 0);
});

test('toughness: the kit (Tenacity and the shield) against the same build without it, L15 / L40 / L80', () => {
  const rows = [];
  for (const [L, armor] of [[15, 17], [40, 47], [80, 85]]) {
    const pts = L - 1, st = { Might: 1, Finesse: 1, Focus: 1 + Math.round(pts * .25), Vigor: 1 + Math.round(pts * .25), Resolve: 1 + Math.round(pts * .5) };
    const A = arena({ level: L, stats: st, armor }), dr = characterStats(A.s).damageReduction, base = toughness(A.s.maxHp, dr), kit = (A.s.maxHp + shieldMax(A.s, dr)) / (1 - dr) / (1 - tenacity(dr));
    rows.push([L, base, Math.round(kit)]); assert.ok(kit > base, `L${L}: the kit adds toughness`);
  }
  assert.ok(rows[2][2] / rows[2][1] > rows[0][2] / rows[0][1], 'more Defense past the cap, more from the kit');
});

test('every extra Resolve point still raises her defence with the kit', () => {
  for (const [L, Res] of [[40, 21], [80, 41], [80, 341]]) {
    const a = arena({ level: L, stats: { Resolve: Res } }), b = arena({ level: L, stats: { Resolve: Res + 1 } }), da = characterStats(a.s).damageReduction, db = characterStats(b.s).damageReduction;
    const ta = (a.s.maxHp + shieldMax(a.s, da)) / (1 - da) / (1 - tenacity(da)), tb = (b.s.maxHp + shieldMax(b.s, db)) / (1 - db) / (1 - tenacity(db));
    assert.ok(tb > ta, `Resolve ${Res} -> ${Res + 1}: ${ta.toFixed(1)} -> ${tb.toFixed(1)}`);
  }
});

test('the chain: the spin strikes all round her, the twist both ends across the front, the slam cracks the ground', () => {
  const { g, clock } = arena(); const front = foe(g, .9, 0, 'front'), back = foe(g, -.9, 0, 'back'), side = foe(g, 0, .9, 'side');
  step(g, clock, { tap: true }); run(g, clock, .7);
  assert.equal(g.pendingMeleeContact?.weapon ?? 'rampart-staff', 'rampart-staff');
  for (const e of [front, back, side]) assert.ok(e.hp < 1e9, `the spin struck ${e.id}`);
  const f1 = 1e9 - front.hp, b1 = 1e9 - back.hp;
  // pressed on the beat (each press inside its step's chain buffer), the chain runs spin, twist, slam
  const g2 = arena(), F = foe(g2.g, .9, 0, 'front'); const steps = [];
  for (let i = 0; i < 60; i++) { step(g2.g, g2.clock, { tap: i % 15 === 0 }); const q = g2.g.pendingMeleeContact; if (q?.weapon === 'rampart-staff' && steps.at(-1) !== q.step) steps.push(q.step); }
  assert.deepEqual(steps.slice(0, 3), [1, 2, 3], `the chain (${steps})`); assert.ok(liveRampart(g2.g).cracks >= 1, 'the slam cracked the ground'); assert.ok(F.hp < 1e9); void f1; void b1;
  // the spin's swept test never folds a long frame's arc back on itself
  assert.equal(circleTouchesArc(-1, 0, .1, 0, 0, .1, 1.5, 0, Math.PI * 1.9), true); assert.equal(circleTouchesSector(-1, 0, .1, 0, 0, .1, 1.5, 0, Math.PI * 1.9), false, 'the plain sector wraps (why the arc exists)');
});

test('the ladder: Ironwood Guard and its Riposte, Groundswell and Stonewake spend Ballast; a band on cooldown keeps the charge', () => {
  const { g, s, p, clock } = arena(); const e = foe(g); e.damage = 20; run(g, clock, .1);
  assert.equal(rampartBand(.1), 'small'); assert.equal(rampartBand(1), 'medium'); assert.equal(rampartBand(2.05), 'full');
  // the Guard: the Riposte window turns a blow wholly aside, staggers its maker, fills Ballast and gives Rebound
  assert.equal(g.rampartRelease(clock.now, .1), true); assert.ok(g.rampart.stance > 0 && g.rampart.perfect > 0);
  const hp0 = p.hp, sh0 = g.rampart.shield.hp; step(g, clock, { blow: () => g.packHurt(e, 50, {}, clock.now) });
  assert.equal(p.hp, hp0); assert.equal(g.rampart.shield.hp >= sh0 - 1e-9, true, 'nothing taken, not even from the shield'); assert.equal(g.rampart.stats.ripostes, 1);
  assert.ok(g.rampart.ballast >= R.ballast.riposte - 1e-9 && g.rampart.rebound > 0); assert.ok(e.hitStun > 0);
  assert.equal(g.rampartRelease(clock.now, .1), false, 'on cooldown: the charge is kept');
  // Groundswell spends all of Ballast for more force
  g.rampart.ballast = 60; const before = e.hp; assert.equal(g.rampartRelease(clock.now, 1), true); assert.equal(g.rampart.ballast, 0); const gs = before - e.hp;
  assert.ok(gs > 0); g.rampart.cd.groundswell = 0; g.rampart.ballast = 0; const b2 = e.hp; g.rampartRelease(clock.now, 1); const gs0 = b2 - e.hp;
  assert.ok(gs > gs0 * 1.5, `Ballast adds force (${gs.toFixed(0)} vs ${gs0.toFixed(0)})`);
  // Stonewake: a perfect release is worth the perfect bonus; it leaves a bounded fissure that ticks and builds Encumbered
  g.rampart.ballast = 0; const b3 = e.hp; g.rampartRelease(clock.now, 2.5); const late = b3 - e.hp; g.rampart.cd.stonewake = 0; g.rampart.ballast = 0; const b4 = e.hp; g.rampartRelease(clock.now, 2.05); const perfect = b4 - e.hp;
  assert.ok(near(perfect / late, PERFECT_BONUS, .02), `perfect ${perfect.toFixed(0)} / late ${late.toFixed(0)}`); assert.equal(g.rampart.stats.perfects, 1);
  assert.ok(liveRampart(g).fissures >= 1 && liveRampart(g).fissures <= R.pools.fissures); run(g, clock, R.stonewake.fissure.seconds + .2); assert.ok(g.rampart.stats.fissureTicks > 0); assert.equal(liveRampart(g).fissures, 0);
  void s;
});

test('the real hold: three presses arm it, holding Attack charges the ladder and is braced', () => {
  const { g, clock } = arena(); foe(g); for (let i = 0; i < 3; i++) { step(g, clock, { tap: true }); run(g, clock, .5); }
  assert.equal(g.weaponArts?.armed, true);
  step(g, clock, { tap: true, held: true }); run(g, clock, .6, { held: true }); assert.equal(g.weaponArts.hold.on, true); assert.equal(g.rampart.braced, true, 'braced while charging');
  run(g, clock, .2, { held: true }); step(g, clock); assert.ok(g.rampart.stats.guards + g.rampart.stats.groundswells === 1, 'a band was released');
});

test('the awakened Keynote: every third slam rings out', () => {
  const { g, clock } = arena({ extra: { awakened: { resonance: 'blood-tide' } } }); const e = foe(g, -1.2, 0, 'behind');
  for (let i = 0; i < 9 * 3 * 15; i++) step(g, clock, { tap: i % 15 === 0 }); // nine chains pressed on the beat: nine slams
  assert.ok(g.rampart.stats.keynotes >= 1, `keynotes ${g.rampart.stats.keynotes}`); assert.ok(e.hp < 1e9);
});

test('Tenet: more Ballast, a wider Riposte and a quicker refill, only with the staff', () => {
  const { g, clock } = arena({ passives: ['field:tenet'] }); run(g, clock, .05); g.rampart.ballast = 140; run(g, clock, .02);
  assert.ok(g.rampart.ballast > R.ballast.max, 'Tenet holds more'); g.rampartRelease(clock.now, .1); assert.ok(near(g.rampart.perfect, R.ironwood.perfect * R.tenet.widen, .03));
  const plain = arena(); run(plain.g, plain.clock, .05); plain.g.rampart.ballast = 140; run(plain.g, plain.clock, .02); assert.ok(plain.g.rampart.ballast <= R.ballast.max);
});

test('saves: additive at schema 14, normalised in freshSave and migrateSave, unknown fields kept', () => {
  const s = freshSave(); assert.deepEqual(s.rampartStaff, { v: 1, unlocked: false, forged: 0, find: null, clampUnlocked: false, clampForged: 0, clampFind: null, canticles: 0 });
  const old = JSON.parse(JSON.stringify(s)); delete old.rampartStaff; assert.deepEqual(migrateSave(old).rampartStaff, s.rampartStaff);
  const odd = JSON.parse(JSON.stringify(s)); odd.rampartStaff = { v: 1, unlocked: true, forged: -3, mystery: 7, find: { rx: 'x' } }; const m = migrateSave(odd);
  assert.equal(m.version, 14); assert.equal(m.rampartStaff.mystery, 7); assert.equal(m.rampartStaff.forged, 0); assert.equal(m.rampartStaff.find, null); assert.equal(m.rampartStaff.unlocked, true);
  const future = { v: 3, whatever: 1 }, f = { rampartStaff: future }; ensureRampartStaff(f); assert.equal(f.rampartStaff, future, 'a later version is kept as it is');
});

test('exact resume: Ballast, the shield and its break, the stance, Rebound and cooldowns survive a save, clamped on restore', () => {
  const { g, s, clock } = arena(); const e = foe(g); run(g, clock, 5); const S = g.rampart.shield;
  g.rampart.ballast = 42; g.rampart.hold = 2; S.hp = S.max * .5; S.idle = 1.5; g.rampart.cd.stonewake = 3; g.rampart.rebound = 1; g.rampart.slams = 2;
  const raw = savedRampart(g); assert.equal(raw.v, 1);
  void e;
  const h = arena(); run(h.g, h.clock, .02); restoreRampart(h.g, JSON.parse(JSON.stringify(raw)));
  assert.equal(h.g.rampart.ballast, 42); assert.ok(near(h.g.rampart.shield.hp, S.max * .5, 1e-3)); assert.equal(h.g.rampart.cd.stonewake, 3); assert.equal(h.g.rampart.slams, 2);
  const wild = { ...raw, ballast: 1e9, shield: { hp: 1e9, idle: -5, broken: 99, rebuild: 'x' }, cd: { stone: NaN, stonewake: 1e4 }, slams: 77, stance: 1e3 };
  restoreRampart(h.g, wild); const K = h.g.rampart; assert.ok(K.ballast <= R.tenet.max && K.shield.hp <= K.shield.max + 1e-9 && K.shield.idle >= 0 && K.shield.broken <= R.shield.breakCooldown && K.cd.stonewake <= R.stonewake.cooldown && K.slams < R.keynote.every && K.stance <= R.ironwood.seconds);
  restoreRampart(h.g, { v: 9 }); assert.equal(h.g.rampart.ballast, 0, 'an unknown version starts clear');
  void s;
});

test('the game\'s own session record carries the staff\'s runtime (playerRuntime.rampartStaff) through a reload', () => {
  const { g, s, clock } = arena(); foe(g); run(g, clock, 5); const K = g.rampart;
  K.ballast = 33; K.shield.hp = 0; K.shield.broken = 6.5; K.cd.groundswell = 2; K.slams = 1;
  g.exportSnapshot(clock.now); const raw = s.session?.playerRuntime?.rampartStaff; assert.ok(raw && raw.v === 1, 'saved');
  const back = JSON.parse(JSON.stringify(s)), h = new Game(back, clock.now), H = h.rampart;
  assert.ok(H, 'restored'); assert.ok(near(H.ballast, 33, 1e-3)); assert.ok(near(H.shield.broken, 6.5, 1e-3)); assert.ok(near(H.cd.groundswell, 2, 1e-3)); assert.equal(H.slams, 1);
});

test('the find: one fallen watch-wall a world on new ground; taking it opens the forge', () => {
  const s = freshSave(); s.seed = 'WALL-1'; const find = chooseRampartFind(s); assert.ok(find && find.state === 'waiting');
  const d = Math.max(Math.abs(find.rx), Math.abs(find.ry)); assert.ok(d >= RAMPART_FIND.ring.min && d <= RAMPART_FIND.ring.max);
  const t = freshSave(); t.seed = 'WALL-1'; assert.deepEqual(chooseRampartFind(t), find, 'deterministic');
  const map = { width: 32, height: 32, entry: { x: 16, y: 16 }, objects: [], tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })) };
  const u = freshSave(); u.seed = 'WALL-1'; const f0 = chooseRampartFind(u); assert.equal(layRampartFind(structuredClone(map), u, f0.rx, f0.ry, false), null, 'never on ground already seen');
  assert.ok(u.rampartStaff.find.i > f0.i, 'passed on to the next candidate');
  const m2 = structuredClone(map), o = layRampartFind(m2, s, find.rx, find.ry, true); assert.ok(o && o.kind === 'rampartWall'); assert.equal(m2.objects.length, 1);
  assert.equal(layRampartFind(m2, s, find.rx, find.ry, true), null, 'once');
  assert.match(rampartScent(s, find.rx + 1, find.ry) || '', /watch-wall/);
  assert.equal(rampartRecipeOpen(s), false); const got = []; const r = openRampartWall(s, o, (item) => { got.push(item); return true; });
  assert.ok(r.ok && r.first && isRampartStaff(got[0]) && isValidItem(got[0])); assert.equal(rampartRecipeOpen(s), true); assert.equal(openRampartWall(s, o, () => true).first, false);
  s.materials = { cinderIron: RAMPART_RECIPE.cinderIron, lumenDust: RAMPART_RECIPE.lumenDust }; const fr = forgeRampart(s, () => true); assert.ok(fr.ok && isRampartStaff(fr.item) && fr.item.id.includes('forged'));
  assert.equal(forgeRampart(s, () => true).ok, false, 'needs materials'); assert.equal(rampartItem(s).slot, 'primary');
});

test('stress: 60 s of mashing and every band with cooldowns wiped each frame, struck often: no NaN, every pool bounded', () => {
  const { g, p, clock } = arena({ extra: { awakened: { resonance: 'blood-tide' } } }); const es = [foe(g, .9, 0, 'a'), foe(g, -.9, 0, 'b'), foe(g, 0, .9, 'c'), foe(g, 0, -.9, 'd')];
  for (let i = 0; i < 3000; i++) {
    const K = g.rampart; if (K) { K.cd.stance = 0; K.cd.groundswell = 0; K.cd.stonewake = 0; }
    if (K && i % 7 === 0) g.rampartRelease(clock.now, [.1, 1, 2.05, 2.6][i % 4]);
    step(g, clock, { tap: i % 3 === 0, blow: i % 11 === 0 ? () => g.packHurt(es[i % 4], 25, {}, clock.now) : null });
    p.hp = Math.max(p.hp, g.save.maxHp * .5); for (const [k, e] of es.entries()) { e.x = g.player.x + [.9, -.9, 0, 0][k]; e.y = g.player.y + [0, 0, .9, -.9][k]; }
    const L = liveRampart(g); assert.ok(L.flashes <= R.pools.flashes && L.cracks <= R.pools.cracks && L.fissures <= R.pools.fissures);
  }
  const K = g.rampart; for (const v of [K.ballast, K.hold, K.bucket, K.shield.hp, K.shield.max, K.stance, K.rebound, p.hp, ...es.map((e) => e.hp)]) assert.ok(Number.isFinite(v), `finite ${v}`);
  assert.equal(K.flashes.length, R.pools.flashes); assert.equal(K.cracks.length, R.pools.cracks); assert.equal(K.fissures.length, R.pools.fissures);
  assert.ok(K.stats.groundswells > 10 && K.stats.stonewakes > 10 && K.stats.ripostes >= 0 && K.stats.keynotes > 0);
});

test('Close View: the effect plan stays inside its slots and budget; meshes write finite vertices', () => {
  const { g, clock } = arena(); foe(g); run(g, clock, 5); g.rampart.ballast = 80; g.rampartRelease(clock.now, 1); g.rampart.cd.stance = 0; g.rampartRelease(clock.now, .1);
  for (const tier of ['full', 'balanced', 'low']) for (const reduce of [false, true]) {
    const n = rampartEffectPlan(g, reduce, tier, clock.now); assert.ok(n > 0 && n <= (reduce ? RAMPART_CV.reduced : RAMPART_CV.slots));
    let tri = 0; for (let i = 0; i < n; i++) tri += rampartEffectTriangles(RAMPART_EFFECT_SLOTS[i].kind); assert.ok(tri <= RAMPART_CV.budget[tier]);
    const out = new Float32Array(tri * 3 * 10 + 30); let off = 0; for (let i = 0; i < n; i++) off = writeRampartEffectSlot(out, off, out.length, RAMPART_EFFECT_SLOTS[i]);
    assert.equal(off, tri * 3 * 10); for (let i = 0; i < off; i++) assert.ok(Number.isFinite(out[i]));
  }
  let wall = 0; for (const part of RAMPART_WALL_MODEL) wall += part.mesh.length / 27; assert.ok(wall > 0 && wall <= 256);
});

test('balance: unbuffed, the staff sits below the Iron Fists; its charged arts lift it (L15 / L40 / L80, one foe)', () => {
  const dps = (L, primary, stats, armor, arts) => { const A = arena({ level: L, primary, stats, armor }); const e = foe(A.g); let hold = 0, gap = 0;
    for (let i = 0; i < 750; i++) { let tap = false, held = false; const K = A.g.rampart, W = A.g.weaponArts;
      if (arts && hold > 0) { held = true; if (--hold === 0) gap = 2; } else if (arts && gap > 0) gap--; else if (arts && W?.armed && K && K.cd.stonewake <= 0) { hold = Math.round(2.28 / .02); tap = true; held = true; } else tap = true;
      step(A.g, A.clock, { tap, held }); A.p.hp = A.s.maxHp; e.x = A.p.x + .9; e.y = A.p.y; }
    return (1e9 - e.hp) / 15; };
  for (const [L, power, armor] of [[15, 19, 17], [40, 47, 47], [80, 89, 85]]) {
    const pts = L - 1, def = { Might: 1, Finesse: 1, Focus: 1 + Math.round(pts * .25), Vigor: 1 + Math.round(pts * .25), Resolve: 1 + Math.round(pts * .5) }, mig = { Might: 1 + Math.round(pts * .5), Finesse: 1, Focus: 1, Vigor: 1 + Math.round(pts * .25), Resolve: 1 + Math.round(pts * .25) };
    const fistsDps = dps(L, fists(power), mig, armor, false), mash = dps(L, staff(power), def, armor, false), arts = dps(L, staff(power), def, armor, true), k = mash / fistsDps;
    assert.ok(k > .65 && k < .95, `L${L}: staff ${mash.toFixed(0)} / fists ${fistsDps.toFixed(0)} = ${k.toFixed(2)}`);
    assert.ok(arts > mash, `L${L}: the arts pay (${arts.toFixed(0)} > ${mash.toFixed(0)})`);
  }
});

test('the menus show the real damage-reduction cap, from the table', () => {
  for (const f of ['../src/menu-arcanum.ts', '../src/menu-journal.ts']) { const src = readFileSync(new URL(f, import.meta.url), 'utf8'); assert.doesNotMatch(src, /75% cap|cap of 75%/); assert.match(src, /DAMAGE_REDUCTION\.cap\*100/); }
  assert.equal(Math.round(DAMAGE_REDUCTION.cap * 100), 80);
});

test('modules: in the build and both precache lists', () => {
  const build = readFileSync(new URL('../scripts/build.mjs', import.meta.url), 'utf8'), sw = readFileSync(new URL('../sw.js', import.meta.url), 'utf8'), pg = readFileSync(new URL('../proving-ground/sw.js', import.meta.url), 'utf8');
  for (const m of ['rampart-staff', 'rampart-staff-find', 'rampart-staff-view', 'rampart-staff-cv']) { assert.ok(build.includes(`'${m}'`), m); assert.ok(sw.includes(`./src/${m}.js?v=`), m); assert.ok(pg.includes(`../src/${m}.js?v=`), m); }
  assert.match(readFileSync(new URL('../src/rampart-staff.ts', import.meta.url), 'utf8'), /from '\.\/charge-ring\.ts'/, 'reads the shared perfect window');
});

test('Close View: the staff is always two-handed; each move samples a finite shaft path and the spin turns a whole turn', async () => {
  const { sampleStaffMove, STAFF_POSES } = await import('../src/close-view-hero.ts');
  for (const k of ['carry', 'guard', 'overhead']) assert.ok(STAFF_POSES[k] && Number.isFinite(STAFF_POSES[k].yaw));
  for (const m of ['spin', 'twist', 'slam', 'groundswell', 'stonewake', 'carry', 'guard', 'overhead']) for (const u of [0, .25, .5, .75, 1]) { const o = sampleStaffMove(m, u, {}); for (const v of Object.values(o)) assert.ok(Number.isFinite(v), `${m} ${u}`); }
  const a = sampleStaffMove('spin', 0, {}).yaw, b = sampleStaffMove('spin', 1, {}).yaw; assert.ok(Math.abs(b - a - Math.PI * 2) < 1e-9, 'a whole turn');
  assert.ok(sampleStaffMove('slam', 0, {}).pitch > 1 && sampleStaffMove('slam', 1, {}).pitch < .1, 'raised, then brought down');
  const src = readFileSync(new URL('../src/close-view-player-presentation.ts', import.meta.url), 'utf8'); assert.match(src, /'rampart-staff': Object\.freeze\(\{ hand: 'left', scale: 1, grip: 'pike' \}\)/, 'held in both hands (the polearm frame)');
});

test('the shield takes a source strength (phase 2: the Skull Clamp alone grants half, capped at half)', async () => {
  const { SHIELD_SOURCES, shieldStrength } = await import('../src/rampart-staff.ts');
  const A = arena({ level: 80, stats: { Resolve: 341 } }), dr = characterStats(A.s).damageReduction, full = shieldMax(A.s, dr, A.s.maxHp);
  assert.ok(near(shieldMax(A.s, dr, A.s.maxHp, SHIELD_SOURCES.clampAlone), full * .5, 1e-9)); assert.ok(shieldMax(A.s, dr, A.s.maxHp, .5) <= A.s.maxHp * R.shield.share * .5 + 1e-9);
  assert.equal(shieldStrength(A.s), 1); assert.equal(shieldStrength(arena({ primary: fists(20) }).s), 0); assert.equal(shieldMax(A.s, dr, A.s.maxHp, 0), 0);
});
