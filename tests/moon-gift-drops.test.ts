// Tim (2026-12-29): "unlock Moon Phase drops". A journey given the Moon Phase gift draws Moon Phase relic drops before its shrine
// is found; without the gift the shrine still opens them; other relics still need their own finds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { relicDropPool } from '../src/relic-drops.ts';
import { MOONBEAM_GIFT } from '../src/items.ts';

const makers = { moonbeam: () => ({}), greatbow: () => ({}) };
test('the Moon Phase gift opens Moon Phase drops; nothing else changes', () => {
  assert.deepEqual(relicDropPool({ moonbeam: { unlocked: false } }, makers), [], 'no gift, no shrine: no Moon Phase drops');
  assert.deepEqual(relicDropPool({ [MOONBEAM_GIFT.flag]: 1, moonbeam: { unlocked: false } }, makers), ['moonbeam'], 'the gift opens them');
  assert.deepEqual(relicDropPool({ moonbeam: { unlocked: true } }, makers), ['moonbeam'], 'the shrine still opens them');
  assert.deepEqual(relicDropPool({ [MOONBEAM_GIFT.flag]: 1, greatbow: { unlocked: false } }, makers), ['moonbeam'], 'other relics still need their own find');
  assert.deepEqual(relicDropPool({ [MOONBEAM_GIFT.flag]: 0, moonbeam: {} }, makers), [], 'a journey never given it draws none');
});
