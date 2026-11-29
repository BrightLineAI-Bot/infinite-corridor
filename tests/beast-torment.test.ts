// Beast Torment (Tim, 2026-11-29: "their hits are a percentage of your health. That negates your build... look at how elites and
// monsters are damaged... with a Torment rating"). A world beast's health and blows come from the average build at the Wayfarer's
// stat-point total (stages.ts BEAST_THREAT) and the ring's Torment tier, never from the Wayfarer's own health, guard or weapon; the
// Wayfarer's defences then decide how many blows they take.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game, characterStats, damageTakenScale, regionalScale, beastRegionalThreat } from '../src/game.ts';
import { regionalThreat, APERTURE_THRESHOLDS } from '../src/world.ts';
import { BEAST_THREAT, beastThreatReference, beastTorment, beastHealthTier, statPointTotal, STAGES } from '../src/stages.ts';
import { WORLD_BEASTS, WORLD_BEAST_IDS, tuneWorldBeast, beastProfileVitals } from '../src/world-beasts.ts';
import { tuneQuestingBeast } from '../src/questing-beast.ts';
import { createCombatant } from '../src/combat.ts';
import { ATTACK_MODULES, BOSS_PACE, MONSTER_PACK, tuneGatePredator } from '../src/monster-pack.ts';
import { retrainStats } from '../src/interactions.ts';

const beast = (s, id, stats = characterStats(s)) => tuneWorldBeast(createCombatant(WORLD_BEASTS[id].kind, 0, 0, true, []), s, id, stats);
const vitals = (s) => WORLD_BEAST_IDS.map((id) => { const c = beast(s, id); return [id, c.maxHp, c.damage]; });
// A Wayfarer of `points` stat points split `split` (fractions of Might, Vigor, Resolve) with the gear and Aperture the reference
// table expects at that total (BEAST_THREAT.reference), on Iron Fists (Might).
const STAGE = { 20: [10, 12, 10, 400], 110: [25, 30, 30, 3255], 460: [60, 69, 69, 39652], 900: [100, 109, 100, 39652] };
function wayfarer(points, [m, v, r], armourScale = 1) {
  const [level, power, armour, aperture] = STAGE[points], s = freshSave(); s.seed = 'TORMENT'; s.level = level; s.perception.aperture = aperture;
  const M = Math.round(points * m), V = Math.round(points * v), R = points - M - V; s.stats = { Might: 1 + M, Finesse: 1, Focus: 1, Vigor: 1 + V, Resolve: 1 + R };
  s.equipment.primary = { id: 'primary-iron-fists', name: 'Iron Fists', slot: 'primary', property: 'brawler', power, basePower: power, upgradeRank: 0, affixes: [] };
  s.equipment.armor = { ...s.equipment.armor, power: Math.round(armour * armourScale) }; s.maxHp = s.hp = characterStats(s).maxHp; return s;
}
const AVERAGE = [1 / 3, 1 / 3, 1 / 3], GLASS = [1, 0, 0], TANK = [0, 2 / 3, 1 / 3];
const heaviest = (id) => Math.max(...[...MONSTER_PACK[WORLD_BEASTS[id].kind].attacks, ...(MONSTER_PACK[WORLD_BEASTS[id].kind].bossAttacks || [])].map((a) => ATTACK_MODULES[a]?.damage || 0).filter((w) => w < 2));
// Blows of weight `w` (after BOSS_PACE and the Wayfarer's own defence layers, as game.ts packHurt lands them) to fell a full Wayfarer.
const blowsToDie = (s, c, w) => Math.ceil(s.maxHp / Math.max(1, Math.ceil(c.damage * w * BOSS_PACE.damage * damageTakenScale(s, false, characterStats(s)))));
const HEAVY = ['crimsonTyrant', 'doomChaser', 'lightningGiant', 'briarStag', 'tremorWorm', 'mountainTurtle', 'wildStego', 'earthApato'];

test('the stat-point total: every point earned, spent or not; retraining and spending never change it', () => {
  const s = freshSave(); assert.equal(statPointTotal(s), 0);
  s.statPoints = 4; s.stats.Might = 6; s.stats.Vigor = 3; assert.equal(statPointTotal(s), 11);
  s.currency = 1e4; assert.equal(retrainStats(s).ok, true); assert.equal(statPointTotal(s), 11);
  assert.equal(statPointTotal({ stats: { Might: 'x', Vigor: 0 }, statPoints: -3 }), 0);
});

test('a beast never reads the Wayfarer\'s health, guard, weapon or level: only their stat-point total', () => {
  const a = wayfarer(110, AVERAGE), b = wayfarer(110, GLASS, .2);
  b.level = 3; b.maxHp = 61; b.equipment.primary = { ...b.equipment.primary, power: 900 }; b.equipment.armor.power = 0;
  assert.deepEqual(vitals(b), vitals(a), 'same total, same beasts');
  const qa = tuneQuestingBeast(createCombatant('questingBeast', 0, 0, true, []), a, characterStats(a)), qb = tuneQuestingBeast(createCombatant('questingBeast', 0, 0, true, []), b, characterStats(b));
  assert.deepEqual([qb.maxHp, qb.damage], [qa.maxHp, qa.damage]);
  const ga = tuneGatePredator(Object.assign(createCombatant('gateRevenant', 0, 0, false, []), { gatePredator: true }), a, characterStats(a)), gb = tuneGatePredator(Object.assign(createCombatant('gateRevenant', 0, 0, false, []), { gatePredator: true }), b, characterStats(b));
  assert.deepEqual([gb.maxHp, gb.damage], [ga.maxHp, ga.damage], 'the Gate Revenant too');
  // A weapon swap or a retrain mid-hunt changes nothing.
  const before = vitals(a); a.equipment.primary = { ...a.equipment.primary, power: 3 }; assert.deepEqual(vitals(a), before, 'weapon swap');
  a.currency = 1e4; retrainStats(a); a.stats.Vigor += 50; a.statPoints -= 50; assert.deepEqual(vitals(a), before, 'retrain and respend');
  // The stats object handed in (characterStats) is not read either.
  assert.deepEqual(beastProfileVitals(WORLD_BEASTS.crimsonTyrant, a, { meleeBonus: 9999, damageReduction: .8, weaponBonus: 9999 }), beastProfileVitals(WORLD_BEASTS.crimsonTyrant, a, {}));
});

test('more stat points: more health and harder blows; the same save always tunes the same', () => {
  let last = null;
  for (const p of [0, 5, 20, 60, 110, 300, 460, 900, 1500]) {
    const s = freshSave(); s.statPoints = p; const c = beast(s, 'crimsonTyrant'), again = beast(s, 'crimsonTyrant');
    assert.deepEqual([again.maxHp, again.damage], [c.maxHp, c.damage], 'deterministic');
    if (last) assert.ok(c.maxHp > last.maxHp && c.damage > last.damage, `${p} points`); last = c;
  }
  for (let i = 1; i < BEAST_THREAT.reference.length; i++) { const [a, b] = [BEAST_THREAT.reference[i - 1], BEAST_THREAT.reference[i]]; assert.ok(b[0] > a[0] && b[2] > a[2] && b[3] >= a[3] && b[4] > a[4]); }
  const mid = beastThreatReference(65), [, , h20, , k20] = BEAST_THREAT.reference[1], [, , h110, , k110] = BEAST_THREAT.reference[2];
  assert.ok(Math.abs(mid.hp - (h20 + h110) / 2) < 1e-9 && Math.abs(mid.hit - (k20 + k110) / 2) < 1e-9, 'interpolated');
  assert.ok(beastThreatReference(2000).hp > beastThreatReference(900).hp && beastThreatReference(2000).guard === beastThreatReference(900).guard, 'past the table: health grows, guard holds');
});

test('an average build dies on the third heavy blow (±1) at every point total; ordinary blows take about four; a tank lasts longer, a glass build less', () => {
  for (const points of [20, 110, 460, 900]) {
    const avg = wayfarer(points, AVERAGE), tank = wayfarer(points, TANK, 1.5), glass = wayfarer(points, GLASS, 1 / 3);
    for (const id of HEAVY) {
      const c = beast(avg, id), w = heaviest(id), a = blowsToDie(avg, c, w), one = blowsToDie(avg, c, 1);
      assert.ok(a >= 2 && a <= 4, `${points} ${id}: ${a} heavy blows (w ${w})`); assert.ok(one >= 3 && one <= 6, `${points} ${id}: ${one} ordinary blows`);
      assert.ok(blowsToDie(tank, c, w) > a, `${points} ${id}: a tank takes more (${blowsToDie(tank, c, w)} vs ${a})`);
      assert.ok(blowsToDie(glass, c, w) < a, `${points} ${id}: a glass build takes fewer (${blowsToDie(glass, c, w)} vs ${a})`);
    }
    // A damage build fells it in fewer of its own blows than the average one.
    const c = beast(avg, 'crimsonTyrant'), perHit = (s) => s.equipment.primary.power + (characterStats(s).weaponBonus ?? characterStats(s).meleeBonus);
    assert.ok(c.maxHp / perHit(glass) < c.maxHp / perHit(avg) && c.maxHp / perHit(avg) < c.maxHp / perHit(tank), `${points}: the blows to fell it follow the build`);
  }
});

test('the Torment tier: none to ring 100, then rising with distance from the Ember Refuge; a beast\'s blows take it, its health its own gentler tier', () => {
  assert.equal(beastTorment(0), 1); assert.equal(beastTorment(100), 1); assert.equal(beastTorment(150), 1.5); assert.equal(beastTorment(190), 1.7);
  assert.equal(beastTorment(1000), 4.5); assert.ok(Math.abs(beastTorment(1200) - (4.5 + BEAST_THREAT.tormentPast * 200)) < 1e-9);
  for (let r = 0; r < 1400; r += 37) assert.ok(beastTorment(r + 37) >= beastTorment(r));
  const s = wayfarer(110, AVERAGE), base = beast(s, 'lightningGiant');
  for (const ring of [15, 60, 99]) { const e = regionalScale(beast(s, 'lightningGiant'), regionalThreat(ring, 0)); assert.deepEqual([e.maxHp, e.damage], [base.maxHp, base.damage]); }
  for (const ring of [125, 190, 500]) { const q = regionalThreat(ring, 0), e = regionalScale(beast(s, 'lightningGiant'), q);
    assert.equal(e.damage, Math.round(base.damage * beastTorment(ring))); assert.equal(e.maxHp, Math.round(base.maxHp * beastHealthTier(ring))); void beastRegionalThreat; } // beast endurance: its own health tier
  // Far out the average build meets fewer blows, and defence still counts there.
  const tank = wayfarer(460, TANK, 1.5), avg = wayfarer(460, AVERAGE), far = (w) => regionalScale(beast(w, 'crimsonTyrant'), regionalThreat(190, 0));
  assert.ok(blowsToDie(avg, far(avg), 1.6) <= 2 && blowsToDie(tank, far(tank), 1.6) > blowsToDie(avg, far(avg), 1.6));
});

test('the Gate Revenant: from the stat-point total, its full regional threat on top, and one saved under the old tuning carried across with its wounds', () => {
  const s = wayfarer(110, AVERAGE), st = characterStats(s), g = tuneGatePredator(Object.assign(createCombatant('gateRevenant', 0, 0, false, []), { gatePredator: true }), s, st);
  assert.equal(g.gateTuningVersion, BEAST_THREAT.gateVersion);
  const q = regionalThreat(60, 0), r = regionalScale({ ...g }, q); assert.equal(r.damage, Math.round(g.damage * q.damageMultiplier), 'full regional threat, not the Torment tier');
  const again = tuneGatePredator({ ...g, hp: 5 }, s, st); assert.equal(again.hp, 5, 'tuned once');
  const old = { gatePredator: true, gateTuningVersion: 1, maxHp: 4000, hp: 1000, damage: 900, baseDamage: 900 }; tuneGatePredator(old, s, st);
  assert.equal(old.gateTuningVersion, BEAST_THREAT.gateVersion); assert.ok(Math.abs(old.hp / old.maxHp - .25) < .01, 'wounds kept as a share'); assert.equal(old.baseDamage, old.damage);
});

test('the Stage 1 hold holds the stat-point total; a measure saved before it was recorded starts holding it now', () => {
  const s = freshSave(); s.farArray.listeners = 1; s.perception.aperture = APERTURE_THRESHOLDS[STAGES.freezeTier - 1]; s.statPoints = 40;
  const held = vitals(s); assert.equal(s.beastCeiling.points, 40);
  s.statPoints = 90; assert.deepEqual(vitals(s), held, 'more points, same beasts while held');
  const old = freshSave(); old.farArray.listeners = 1; old.perception.aperture = s.perception.aperture; old.statPoints = 70; old.beastCeiling = { level: 30, perHit: 90, maxHp: 400, guard: .3, kills: 1 };
  const first = vitals(old); assert.equal(old.beastCeiling.points, 70); old.statPoints = 120; assert.deepEqual(vitals(old), first);
});

test('a beast saved under the old tuning re-tunes when its section is restored, keeping its wounds as a share; its hunt is untouched', () => {
  const s = wayfarer(110, AVERAGE); s.seed = 'TORMENT-RESTORE'; s.worldBeasts.morphingBlob.active = { rx: 7, ry: 2, tries: 1 };
  const g = new Game(s, 0); g.rx = 7; g.ry = 2; g.loadArea('overworld', false);
  const e = g.enemies.find((q) => q.worldBeast === 'morphingBlob'); assert.ok(e, 'it is there'); const fresh = { maxHp: e.maxHp, damage: e.damage }; assert.equal(e.beastTuningVersion, BEAST_THREAT.version);
  e.hp = Math.round(e.maxHp * .4); g.snapshotArea(false);
  const stored = g.save.session.areas[g.areaStateId()].enemies.find((q) => q.id === e.id); Object.assign(stored, { beastTuningVersion: 1, maxHp: 99999, hp: 39999, damage: 7777 });
  const hunt = JSON.stringify(g.save.worldBeasts.morphingBlob);
  g.loadArea('overworld', false); const r = g.enemies.find((q) => q.id === e.id);
  assert.equal(r.beastTuningVersion, BEAST_THREAT.version); assert.equal(r.maxHp, fresh.maxHp); assert.equal(r.damage, fresh.damage);
  assert.ok(Math.abs(r.hp / r.maxHp - .4) < .01, `${r.hp}/${r.maxHp}`); assert.equal(JSON.stringify(g.save.worldBeasts.morphingBlob), hunt, 'tries and hunt as they were');
  r.hp = Math.round(r.maxHp * .3); g.snapshotArea(false); g.loadArea('overworld', false); const r2 = g.enemies.find((q) => q.id === e.id);
  assert.equal(r2.maxHp, fresh.maxHp); assert.equal(r2.hp, Math.round(fresh.maxHp * .3), 'a version-2 beast reloads as it was');
});
