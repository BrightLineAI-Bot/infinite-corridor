import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave, migrateSave } from '../src/types.ts';
import {
  MOONBEAM_ITEM, PRIMARY_PROFILES, PRIMARY_CARRY_MODEL, SCALING_BLENDS, SCALING_LABELS,
  WEAPON_SCALING, ensureMoonbeam, isMoonbeam, isValidItem, normalizeItemUpgrade, primaryCarryKind, primaryProfile,
  scaledGearNames, scalingRanks, weaponKey, weaponScaling,
} from '../src/items.ts';

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
const item = (extra: Record<string, unknown> = {}) => ({
  id: MOONBEAM_ITEM.key, name: MOONBEAM_ITEM.name, slot: 'primary', power: 12,
  property: MOONBEAM_ITEM.property, tier: 'epic', affixes: [], ...extra,
});

test('Moonbeam identity is an ordinary valid primary with its own profile, carry and readout names', () => {
  const w: any = item();
  assert.deepEqual(MOONBEAM_ITEM, { name: 'Moon Phase', key: 'primary-moonbeam', property: 'lunar' });
  assert.equal(isMoonbeam(w), true); assert.equal(isMoonbeam({ ...w, id: 'primary-moonbeam-forged' }), true);
  assert.equal(isValidItem(w), true); assert.equal(isValidItem({ ...w, property: 'wrong' }), false);
  assert.equal(primaryProfile(w), PRIMARY_PROFILES[MOONBEAM_ITEM.key]); assert.equal(primaryProfile(w).shape, 'moonbeam');
  assert.equal(weaponKey(w), 'moonbeam'); assert.equal(primaryCarryKind(w), 'moonbeam'); assert.equal(PRIMARY_CARRY_MODEL.moonbeam, 'moonbeam');
  assert.equal(weaponScaling(w), 'moonbeam'); assert.equal(SCALING_LABELS.moonbeam, 'Focus + lesser Might + Finesse');
  for (const stat of ['magic', 'might', 'stamina']) assert.ok(scaledGearNames(stat).includes('Moon Phase'), stat);
  const legacy: any = { ...w, name: 'Moonbeam', future: { kept: true } };
  assert.equal(isMoonbeam(legacy), true); assert.deepEqual(normalizeItemUpgrade(legacy), { ...legacy, name: 'Moon Phase', basePower: 12, upgradeRank: 0 });
  const nameOnly: any = { name: 'Moonbeam', slot: 'primary', power: 9, property: 'lunar', tier: 'rare', affixes: [] };
  assert.equal(isMoonbeam(nameOnly), true); assert.equal(normalizeItemUpgrade(nameOnly).name, 'Moon Phase');
});

test('fresh and missing Moonbeam state default once and normalization is idempotent', () => {
  const fresh: any = freshSave(); assert.deepEqual(fresh.moonbeam, { v: 1, gauge: 0, uses: 0, daggers: 0, unlocked: false, forged: 0, find: null });
  const old: any = freshSave(); delete old.moonbeam;
  const migrated: any = migrateSave(clone(old)); assert.deepEqual(migrated.moonbeam, { v: 1, gauge: 0, uses: 0, daggers: 0, unlocked: false, forged: 0, find: null });
  const before = JSON.stringify(migrated.moonbeam); assert.equal(ensureMoonbeam(migrated), migrated.moonbeam); assert.equal(JSON.stringify(migrated.moonbeam), before);
});

test('version 1 Moonbeam resources clamp malformed values while retaining unknown fields', () => {
  const save: any = { moonbeam: { v: 1, gauge: 180.5, uses: 19.9, daggers: -4, future: { nested: 7 } } };
  assert.deepEqual(ensureMoonbeam(save), { v: 1, gauge: 100, uses: 10, daggers: 0, unlocked: false, forged: 0, find: null, future: { nested: 7 } });
  save.moonbeam = { v: 1, gauge: 'bad', uses: Infinity, daggers: NaN, keep: true };
  assert.deepEqual(ensureMoonbeam(save), { v: 1, gauge: 0, uses: 0, daggers: 0, unlocked: false, forged: 0, find: null, keep: true });
  save.moonbeam = { gauge: -5, uses: 3.9, daggers: 9 };
  assert.deepEqual(ensureMoonbeam(save), { v: 1, gauge: 0, uses: 3, daggers: 2, unlocked: false, forged: 0, find: null });
  save.moonbeam = { v: 1, gauge: 44, uses: 6, daggers: 2, unlocked: true, forged: 7, find: { v: 1, i: 3, rx: 35, ry: -2, x: 9, y: 11, state: 'opened', future: 'kept' } };
  const valid = ensureMoonbeam(save); assert.equal(valid.unlocked, true); assert.equal(valid.forged, 7); assert.equal(valid.find.future, 'kept');
  const round: any = freshSave(); round.moonbeam = clone(valid); assert.deepEqual(migrateSave(clone(round)).moonbeam, valid);
});

test('unknown future Moonbeam versions remain opaque through ensure and migration', () => {
  const raw = { v: 9, gauge: 'future-gauge', uses: 99, daggers: { kind: 'future' }, phase: { unknown: true } };
  const direct: any = { moonbeam: raw }; assert.equal(ensureMoonbeam(direct), raw); assert.equal(direct.moonbeam, raw);
  const save: any = freshSave(); save.moonbeam = clone(raw);
  assert.deepEqual(migrateSave(clone(save)).moonbeam, raw);
});

test('migration retains a valid powered and awakened Moonbeam item', () => {
  const save: any = freshSave();
  const moon = item({ power: 31, basePower: 25, upgradeRank: 6, awakened: { resonance: 'wildfire', future: 3 }, glyphs: ['echo', null, null] });
  save.equipment.primary = moon; save.inventory.push({ ...moon, id: 'primary-moonbeam-spare' });
  const migrated: any = migrateSave(clone(save));
  for (const w of [migrated.equipment.primary, migrated.inventory.at(-1)]) {
    assert.equal(isValidItem(w), true); assert.equal(w.name, 'Moon Phase'); assert.equal(w.property, 'lunar');
    assert.equal(w.power, 31); assert.equal(w.basePower, 25); assert.equal(w.upgradeRank, 6);
    assert.deepEqual(w.awakened, { resonance: 'wildfire', future: 3 });
  }
});

test('Moonbeam scaling is Focus-primary with quarter Might and Finesse gains', () => {
  assert.deepEqual(SCALING_BLENDS.moonbeam, { magic: 1, might: .25, stamina: .25 });
  assert.equal(WEAPON_SCALING.moonbeam, 'moonbeam');
  const rank = (save: any, stat: string) => save.stats[stat];
  const base = { stats: { Focus: 1, Might: 1, Finesse: 1 } };
  assert.equal(scalingRanks('moonbeam', rank, base), 1);
  assert.equal(scalingRanks('moonbeam', rank, { stats: { ...base.stats, Focus: 5 } }), 5, 'Focus contributes at full weight');
  assert.equal(scalingRanks('moonbeam', rank, { stats: { ...base.stats, Might: 5 } }), 2, 'Might contributes at quarter weight');
  assert.equal(scalingRanks('moonbeam', rank, { stats: { ...base.stats, Finesse: 5 } }), 2, 'Finesse contributes at quarter weight');
  assert.equal(scalingRanks('moonbeam', rank, { stats: { Focus: 5, Might: 5, Finesse: 5 } }), 7);
});
