// The Greatbow's shrine and forge (greatbow-find.ts): its own pinned hash stream (find key v1), placed only on ground not yet
// explored and only on first sight, taken once, then forged; the other finds' streams untouched.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { isGreatbow } from '../src/items.ts';
import { GOURD_FIND, gourdFindCandidate } from '../src/benders-gourd.ts';
import { MOONBEAM_FIND, moonbeamFindCandidate, chooseMoonbeamFind } from '../src/moonbeam-find.ts';
import { GREATBOW_FIND, GREATBOW_RECIPE, greatbowFindCandidate, chooseGreatbowFind, layGreatbowFind, greatbowScent, openGreatbowShrine, forgeGreatbow, greatbowRecipeOpen, greatbowItem } from '../src/greatbow-find.ts';

const flat = () => ({ width: 32, height: 32, entry: { x: 4, y: 4 }, objects: [{ id: 'kept', kind: 'chest', x: 8, y: 8 }],
  tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false })) });

test('its own versioned, pinned stream on a far ring; the other finds are not moved', () => {
  assert.equal(GREATBOW_FIND.key, 'greatbow-shrine-find:v1'); assert.equal(GREATBOW_FIND.v, 1); assert.notEqual(GREATBOW_FIND.key, MOONBEAM_FIND.key); assert.notEqual(GREATBOW_FIND.key, GOURD_FIND.key);
  let differs = false;
  for (let i = 0; i < 200; i++) { const a = greatbowFindCandidate('GB-FIND', i), d = Math.abs(a.rx) + Math.abs(a.ry); assert.deepEqual(a, greatbowFindCandidate('GB-FIND', i));
    assert.ok(d >= GREATBOW_FIND.ring.min && d <= GREATBOW_FIND.ring.max); differs ||= JSON.stringify(a) !== JSON.stringify(moonbeamFindCandidate('GB-FIND', i)) && JSON.stringify(a) !== JSON.stringify(gourdFindCandidate('GB-FIND', i)); }
  assert.equal(differs, true);
  // byte-identical: an existing journey's Moon Phase find is chosen exactly as before, with or without the Greatbow's record
  const a: any = freshSave(); a.seed = 'OLD-JOURNEY'; const b: any = structuredClone(a); delete b.greatbow;
  assert.deepEqual(chooseMoonbeamFind(a), chooseMoonbeamFind(b)); assert.deepEqual(GREATBOW_RECIPE, { cinderIron: 12, lumenDust: 10 });
});
test('chosen on unexplored ground, laid once on first sight, scented one section out, taken once, then forged', () => {
  const save: any = freshSave(); save.seed = 'GB-LAY'; const first = greatbowFindCandidate(save.seed, 0); save.explored = { [`${first.rx},${first.ry}`]: true };
  const find = chooseGreatbowFind(save); assert.ok(find.i >= 1); assert.equal(save.explored[`${find.rx},${find.ry}`], undefined);
  const seen: any = flat(); assert.equal(layGreatbowFind(seen, save, find.rx, find.ry, false), null, 'a section already seen is passed over');
  const target = save.greatbow.find, map: any = flat(), tiles = JSON.stringify(map.tiles); const o: any = layGreatbowFind(map, save, target.rx, target.ry, true);
  assert.equal(o.kind, 'greatbowShrine'); assert.equal(JSON.stringify(map.tiles), tiles); assert.equal(layGreatbowFind(map, save, target.rx, target.ry, true), null, 'no duplicate');
  assert.match(greatbowScent(save, target.rx - 1, target.ry) || '', /east/); assert.equal(greatbowScent(save, target.rx + 3, target.ry), null);
  assert.equal(greatbowRecipeOpen(save), false); const got: any[] = [];
  const r = openGreatbowShrine(save, o, (item: any) => { got.push(item); return true; }); assert.equal(r.ok, true); assert.equal(r.first, true); assert.equal(isGreatbow(got[0]), true);
  assert.equal(openGreatbowShrine(save, o, (item: any) => { got.push(item); return true; }).first, false); assert.equal(got.length, 1, 'taken once');
  assert.equal(greatbowRecipeOpen(save), true); save.materials.cinderIron = 12; save.materials.lumenDust = 10;
  const f = forgeGreatbow(save, (item: any) => { got.push(item); return true; }); assert.equal(f.ok, true); assert.equal(got.length, 2); assert.equal(save.materials.cinderIron, 0);
  assert.equal(forgeGreatbow(save, () => true).ok, false, 'not without materials');
  const newer: any = freshSave(); newer.greatbow = { v: 3, find: { state: 'waiting' } }; assert.equal(chooseGreatbowFind(newer), null); assert.equal(greatbowRecipeOpen(newer), false);
  assert.equal(isGreatbow(greatbowItem(save, true)), true);
});
