import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { gourdFindCandidate, GOURD_FIND } from '../src/benders-gourd.ts';
import { isMoonbeam } from '../src/items.ts';
import {
  MOONBEAM_FIND, MOONBEAM_RECIPE, chooseMoonbeamFind, forgeMoonbeam, layMoonbeamFind,
  moonbeamFindCandidate, moonbeamItem, moonbeamRecipeOpen, moonbeamScent, openMoonbeamShrine,
} from '../src/moonbeam-find.ts';

const flat = () => ({
  width: 32, height: 32, entry: { x: 4, y: 4 },
  objects: [{ id: 'kept', kind: 'chest', x: 8, y: 8, future: { a: 1 } }],
  tiles: Array.from({ length: 1024 }, (_, i) => ({ x: i % 32, y: Math.floor(i / 32), kind: 'grass', blocked: false, pinned: i === 100 })),
});

test('Moonbeam find constants are centralized, rare, bounded and use a distinct pinned hash namespace', () => {
  assert.equal(MOONBEAM_FIND.key, 'moonbeam-shrine-find:v1'); assert.notEqual(MOONBEAM_FIND.key, GOURD_FIND.key);
  assert.equal(MOONBEAM_FIND.v, 1); assert.equal(MOONBEAM_FIND.tries, 64); assert.ok(MOONBEAM_FIND.ring.min >= GOURD_FIND.ring.min);
  let differs = false;
  for (let i = 0; i < 200; i++) {
    const a = moonbeamFindCandidate('MOON-FIND', i), b = moonbeamFindCandidate('MOON-FIND', i), d = Math.abs(a.rx) + Math.abs(a.ry);
    assert.deepEqual(a, b); assert.ok(d >= MOONBEAM_FIND.ring.min && d <= MOONBEAM_FIND.ring.max, `${a.rx},${a.ry}`);
    differs ||= JSON.stringify(a) !== JSON.stringify(gourdFindCandidate('MOON-FIND', i));
  }
  assert.equal(differs, true, 'Moonbeam does not reuse the Gourd candidate stream');
  assert.deepEqual(MOONBEAM_RECIPE, { cinderIron: 12, lumenDust: 10 });
});

test('selection skips explored sections, stays pinned, and scent is a read-only nearby hint', () => {
  const save: any = freshSave(); save.seed = 'MOON-SELECT'; const first = moonbeamFindCandidate(save.seed, 0);
  save.explored = { [`${first.rx},${first.ry}`]: true };
  const find = chooseMoonbeamFind(save); assert.ok(find.i >= 1); assert.equal(save.explored[`${find.rx},${find.ry}`], undefined);
  assert.equal(chooseMoonbeamFind(save), find, 'chosen once');
  assert.match(moonbeamScent(save, find.rx - 1, find.ry) || '', /east/, 'told from the section alone, before physical placement (as every other find scent)');
  const map: any = flat(); assert.ok(layMoonbeamFind(map, save, find.rx, find.ry, true));
  const before = JSON.stringify(save.moonbeam);
  assert.match(moonbeamScent(save, find.rx - 1, find.ry) || '', /east/, 'a physically pinned shrine can give a direction');
  assert.equal(moonbeamScent(save, find.rx, find.ry), null); assert.equal(moonbeamScent(save, find.rx + 3, find.ry), null);
  assert.equal(JSON.stringify(save.moonbeam), before, 'scent does not mutate the record');
  const future: any = freshSave(); future.moonbeam = { v: 8, unlocked: true, forged: 99, find: { state: 'waiting', rx: 1, ry: 1 }, opaque: { keep: true } };
  future.materials.cinderIron = 99; future.materials.lumenDust = 99;
  const opaque = JSON.stringify(future.moonbeam), materials = JSON.stringify(future.materials), calls: any[] = [];
  assert.equal(chooseMoonbeamFind(future), null); assert.equal(moonbeamRecipeOpen(future), false); assert.equal(forgeMoonbeam(future, (gear) => { calls.push(gear); return true; }).ok, false);
  assert.equal(openMoonbeamShrine(future, { id: 'moonbeam-shrine:1,1', kind: 'moonbeamShrine', x: 1, y: 1 }, (gear) => { calls.push(gear); return true; }).ok, false);
  assert.equal(calls.length, 0); assert.equal(JSON.stringify(future.moonbeam), opaque); assert.equal(JSON.stringify(future.materials), materials);
});

test('laying appends one shrine only on first sight without altering pinned terrain or existing objects', () => {
  const save: any = freshSave(); save.seed = 'MOON-LAY'; const find = chooseMoonbeamFind(save);
  const wrong: any = flat(), wrongBefore = JSON.stringify(wrong); assert.equal(layMoonbeamFind(wrong, save, find.rx + 1, find.ry, true), null); assert.equal(JSON.stringify(wrong), wrongBefore);
  const seen: any = flat(), prior = find.i; assert.equal(layMoonbeamFind(seen, save, find.rx, find.ry, false), null); assert.ok(save.moonbeam.find.i > prior, 'already-seen destination is passed over');
  const target = save.moonbeam.find, map: any = flat(), tiles = JSON.stringify(map.tiles), existing = JSON.stringify(map.objects);
  const object: any = layMoonbeamFind(map, save, target.rx, target.ry, true); assert.ok(object); assert.equal(object.kind, 'moonbeamShrine'); assert.equal(map.objects.at(-1), object);
  assert.equal(JSON.stringify(map.tiles), tiles, 'terrain and pins untouched'); assert.equal(JSON.stringify(map.objects.slice(0, -1)), existing, 'existing objects untouched');
  assert.ok(Math.hypot(object.x - map.entry.x, object.y - map.entry.y) >= MOONBEAM_FIND.away);
  assert.equal(layMoonbeamFind(map, save, target.rx, target.ry, true), null, 'no duplicate object');
  const reload: any = flat(), again: any = layMoonbeamFind(reload, save, target.rx, target.ry, false); assert.deepEqual([again.x, again.y], [object.x, object.y], 'saved spot reloads without firstSeen');
  const townSave: any = freshSave(); townSave.seed = 'MOON-TOWN'; const townFind = chooseMoonbeamFind(townSave), town: any = { ...flat(), settlement: { name: 'kept' } };
  assert.equal(layMoonbeamFind(town, townSave, townFind.rx, townFind.ry, true), null); assert.ok(townSave.moonbeam.find.i > townFind.i, 'unavailable settlement destination is passed over');
});

test('opening grants exactly once only after storage succeeds and unlocks the forge recipe', () => {
  const save: any = freshSave(); save.seed = 'MOON-OPEN'; save.level = 14; const find = chooseMoonbeamFind(save), map: any = flat(), object: any = layMoonbeamFind(map, save, find.rx, find.ry, true);
  const staleCalls: any[] = [], stateBefore = JSON.stringify(save.moonbeam);
  for (const stale of [{ ...object, id: 'primary-moonbeam-forged-1' }, { ...object, x: object.x + 1 }, { ...object, y: object.y + 1 }]) assert.equal(openMoonbeamShrine(save, stale, (gear) => { staleCalls.push(gear); return true; }).ok, false);
  assert.equal(staleCalls.length, 0); assert.equal(JSON.stringify(save.moonbeam), stateBefore, 'stale or forged lookalikes cannot claim the find');
  const rejected: any[] = []; const noRoom = openMoonbeamShrine(save, object, (gear) => { rejected.push(gear); return false; });
  assert.equal(noRoom.ok, false); assert.equal(noRoom.first, false); assert.equal(save.moonbeam.unlocked, false); assert.equal(save.moonbeam.find.state, 'waiting'); assert.equal(object.actions[0], 'open');
  const stored: any[] = []; const opened = openMoonbeamShrine(save, object, (gear) => { stored.push(gear); return true; });
  assert.equal(opened.ok, true); assert.equal(opened.first, true); assert.equal(stored.length, 1); assert.equal(opened.item, stored[0]); assert.equal(isMoonbeam(stored[0]), true);
  assert.equal(stored[0].id, 'primary-moonbeam'); assert.equal(stored[0].power, 16); assert.equal(stored[0].tier, 'rare'); assert.equal(save.moonbeam.unlocked, true); assert.equal(moonbeamRecipeOpen(save), true);
  const repeat = openMoonbeamShrine(save, object, (gear) => { stored.push(gear); return true; }); assert.equal(repeat.ok, true); assert.equal(repeat.first, false); assert.equal(stored.length, 1, 'no second grant');
  const restoredMap: any = flat(), restored: any = layMoonbeamFind(restoredMap, save, find.rx, find.ry, false); assert.ok(restored); assert.equal(restored.state, 'opened'); assert.deepEqual(restored.actions, []);
  assert.equal(openMoonbeamShrine(save, restored, (gear) => { stored.push(gear); return true; }).first, false); assert.equal(stored.length, 1, 'only the saved canonical empty shrine is restored');
});

test('forging is locked before the shrine, atomic on pack refusal, spends once and returns stable unique IDs', () => {
  const locked: any = freshSave(); locked.materials.cinderIron = 99; locked.materials.lumenDust = 99;
  assert.equal(forgeMoonbeam(locked, () => true).ok, false); assert.equal(locked.moonbeam.forged, 0); assert.equal(locked.materials.cinderIron, 99);
  const save: any = freshSave(); save.moonbeam.unlocked = true; save.materials.cinderIron = 24; save.materials.lumenDust = 20;
  const before = JSON.stringify(save.materials); assert.equal(forgeMoonbeam(save, () => false).ok, false); assert.equal(save.moonbeam.forged, 0); assert.equal(JSON.stringify(save.materials), before);
  const stored: any[] = [], one = forgeMoonbeam(save, (gear) => { stored.push(gear); return true; }), two = forgeMoonbeam(save, (gear) => { stored.push(gear); return true; });
  assert.equal(one.ok, true); assert.equal(two.ok, true); assert.deepEqual(stored.map((gear) => gear.id), ['primary-moonbeam-forged-1', 'primary-moonbeam-forged-2']);
  assert.equal(save.moonbeam.forged, 2); assert.deepEqual(save.materials, { ...save.materials, cinderIron: 0, lumenDust: 0 });
  assert.match(one.message, /Forged Moon Phase/); assert.equal(moonbeamItem(save, false).id, 'primary-moonbeam'); assert.equal(moonbeamItem(save, false).name, 'Moon Phase');
});
