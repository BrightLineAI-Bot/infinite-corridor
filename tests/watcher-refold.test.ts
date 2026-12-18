// The Watcher's refold (Tim, 2026-12-07): an overworld Watcher's shrine is never spent. Every Touch folds the Wayfarer into a
// pocket crossing and out at a section 8-14 away; the first use is exactly the fold it always was, each later use a fresh
// crossing and a fresh roll. Dungeon and crypt tombs, and the seed offerings, are unchanged. The object panel closes when an
// action carries the Wayfarer away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Game } from '../src/game.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { grantSeed } from '../src/skylands.ts';
import { validActions } from '../src/interactions.ts';
import { hashSeed } from '../src/random.ts';
import { WATCHER_REFOLD, watcherFoldCount, watcherFoldFlag } from '../src/watcher.ts';

const ID = 'watcher-tomb-shrine-3-2';
const reload = (g, now = 2000) => new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(now)))), now);
const tombAt = (g, state = 'sealed') => { const o = { id: ID, kind: 'watcherTomb', name: 'Pristine Tomb of the Watcher', x: Math.floor(g.player.x), y: Math.floor(g.player.y) + 1, state, actions: ['touch'], where: 'shrine' }; g.map.objects.push(o); return o; };
function atShrine(seed = 'REFOLD-TEST', save = null) {
  const s = save || freshSave(); if (!save) s.seed = seed; const g = new Game(s, 0);
  g.rx = 3; g.ry = 2; g.loadArea('overworld', false);
  return { g, s, tomb: tombAt(g, s.worldFlags[`watcher-tomb:${ID}`] ? 'opened' : 'sealed') };
}
// Back out of the crossing to the shrine (the crossing's way back), and stand at the tomb again.
const back = (g) => { assert.ok(g.leaveDungeon('')); assert.equal(g.area, 'overworld'); assert.equal(g.rx, 3); assert.equal(g.ry, 2); return tombAt(g, 'opened'); };
const touch = (g, tomb) => g.interact(undefined, tomb.id);
const cheb = (d) => Math.max(Math.abs(d.destination.rx - d.source.rx), Math.abs(d.destination.ry - d.source.ry));
// The destination formula as it stood before the refold (release 1196), for use 0.
function legacyDestination(seed, rx, ry, id) {
  const h = hashSeed(seed + ':displacement:' + rx + ':' + ry + ':' + id), distance = 8 + h % 7, sign = h & 1 ? 1 : -1;
  return { rx: rx + (h & 2 ? distance : Math.floor(distance / 2)) * sign, ry: ry + (h & 2 ? Math.floor(distance / 2) : distance) * (h & 4 ? 1 : -1) };
}

test('the first touch folds as it always did: the same crossing id and destination', () => {
  const { g, s, tomb } = atShrine();
  const r = touch(g, tomb); assert.ok(r.ok, r.message); assert.equal(r.fold, 0);
  assert.equal(g.area, 'dungeon'); assert.equal(g.message, WATCHER_REFOLD.messages.first);
  const d = s.session.activeDisplacement; assert.equal(d.id, `displacement:3:2:${ID}`); assert.equal(s.session.activeDungeonId, d.id);
  assert.deepEqual(d.destination, legacyDestination(s.seed, 3, 2, ID));
  assert.equal(s.worldFlags[`watcher-tomb:${ID}`], true); assert.equal(s.worldFlags[`displacement-trigger:3,2:${ID}`], true);
  assert.equal(watcherFoldCount(s, ID), 0, 'the first use keeps no count');
});

test('a second and third touch each fold to a new crossing, 8-14 sections away', () => {
  const { g, s, tomb } = atShrine(); touch(g, tomb);
  const ids = new Set([s.session.activeDisplacement.id]), dests = [s.session.activeDisplacement.destination];
  for (const n of [1, 2]) {
    const t = back(g); const r = touch(g, t); assert.ok(r.ok, r.message); assert.equal(r.fold, n); assert.equal(g.message, WATCHER_REFOLD.messages.again);
    const d = s.session.activeDisplacement; assert.equal(g.area, 'dungeon'); assert.equal(d.id, `displacement:3:2:${ID}:fold${n}`); assert.equal(g.areaId(), d.id);
    assert.ok(!ids.has(d.id)); ids.add(d.id); dests.push(d.destination);
    assert.ok(cheb(d) >= 8 && cheb(d) <= 14, `distance ${cheb(d)}`); assert.deepEqual(d.source.rx, 3);
    assert.equal(watcherFoldCount(s, ID), n); assert.equal(s.worldFlags[watcherFoldFlag(ID)], n);
  }
  assert.equal(ids.size, 3);
});

test('deterministic: the same seed and use count lay the same crossing and destination', () => {
  const run = () => { const { g, s, tomb } = atShrine('REFOLD-DET'); touch(g, tomb); back(g); touch(g, tombAt(g, 'opened')); return { d: s.session.activeDisplacement, tiles: g.map.tiles.map((t) => t.kind).join() }; };
  const a = run(), b = run(); assert.deepEqual(a.d, b.d); assert.equal(a.tiles, b.tiles);
  // a different use count rolls differently somewhere across a few uses
  const { g, s, tomb } = atShrine('REFOLD-DET'); touch(g, tomb); const seen = new Set([JSON.stringify(s.session.activeDisplacement.destination)]);
  for (let n = 1; n < 6; n++) { back(g); touch(g, tombAt(g, 'opened')); seen.add(JSON.stringify(s.session.activeDisplacement.destination)); }
  assert.ok(seen.size > 1, 'the destination is re-rolled per use');
});

test('an old save with the shrine already flagged folds again (it is never dead), and the count survives export and migrateSave', () => {
  const s0 = freshSave(); s0.seed = 'REFOLD-OLD'; s0.worldFlags[`watcher-tomb:${ID}`] = true; s0.worldFlags[`displacement-trigger:3,2:${ID}`] = true;
  const s = migrateSave(JSON.parse(JSON.stringify(s0))); const { g, tomb } = atShrine(null, s);
  assert.equal(tomb.state, 'opened'); assert.deepEqual(validActions(tomb, s), ['touch']);
  const r = touch(g, tomb); assert.ok(r.ok, r.message); assert.equal(s.session.activeDisplacement.id, `displacement:3:2:${ID}:fold1`);
  const g2 = reload(g); assert.equal(watcherFoldCount(g2.save, ID), 1); assert.equal(g2.save.worldFlags[watcherFoldFlag(ID)], 1);
  // a flag damaged to nonsense reads as no count, and the next use is still a fresh one
  const s3 = freshSave(); s3.worldFlags[watcherFoldFlag(ID)] = 'x'; assert.equal(watcherFoldCount(migrateSave(JSON.parse(JSON.stringify(s3))), ID), 0);
  // a tomb touched before, whose fold was never spent (no displacement-trigger flag): its first fold, as before
  const s4 = freshSave(); s4.seed = 'REFOLD-OLD'; s4.worldFlags[`watcher-tomb:${ID}`] = true; const { g: g4, tomb: t4 } = atShrine(null, migrateSave(JSON.parse(JSON.stringify(s4))));
  assert.ok(touch(g4, t4).ok); assert.equal(g4.save.session.activeDisplacement.id, `displacement:3:2:${ID}`);
});

test('exact resume inside a refolded crossing', () => {
  const { g, s, tomb } = atShrine('REFOLD-RESUME'); touch(g, tomb); back(g); touch(g, tombAt(g, 'opened'));
  g.player.x += .25; const id = g.areaId(), at = { x: g.player.x, y: g.player.y }, tiles = g.map.tiles.map((t) => t.kind).join();
  const g2 = reload(g); assert.equal(g2.area, 'dungeon'); assert.equal(g2.areaId(), id); assert.deepEqual(g2.save.session.activeDisplacement, s.session.activeDisplacement);
  assert.equal(g2.map.tiles.map((t) => t.kind).join(), tiles); assert.ok(Math.abs(g2.player.x - at.x) < 1e-6 && Math.abs(g2.player.y - at.y) < 1e-6);
});

test('bounded: only the latest refold crossing is kept; the first crossing and the count are all that remain', () => {
  const { g, s, tomb } = atShrine('REFOLD-BOUND'); touch(g, tomb);
  for (let n = 1; n <= 4; n++) { back(g); touch(g, tombAt(g, 'opened')); }
  back(g);
  const refolds = (o) => Object.keys(o).filter((k) => WATCHER_REFOLD.refoldId.test(k.split(':level:')[0]));
  assert.ok(refolds(s.session.areas).length <= 1, refolds(s.session.areas).join()); assert.ok(refolds(s.consequences.dungeons).length <= 1);
  assert.ok(`displacement:3:2:${ID}` in s.consequences.dungeons, 'the first crossing is never dropped');
});

test('no stacking: touching while a crossing is held refuses; the rite seals it', () => {
  const { g, s, tomb } = atShrine(); s.session.activeDisplacement = { id: 'displacement:x', source: { rx: 0, ry: 0, x: 1, y: 1 }, destination: { rx: 9, ry: 9 }, hidden: false };
  const r = g.touchWatcherTomb(tomb); assert.equal(r.ok, false); assert.equal(r.message, WATCHER_REFOLD.messages.folding); assert.equal(g.area, 'overworld');
  const { g: g2, tomb: t2 } = atShrine(); g2.rite = { rx: 3, ry: 2 }; const r2 = touch(g2, t2); assert.equal(r2.ok, false); assert.equal(r2.riteSealed, true); assert.equal(g2.area, 'overworld');
});

test('seed offers are still listed beside Touch, and the Touch label says it folds you somewhere else', () => {
  const { g, s, tomb } = atShrine(); grantSeed(s, 'pumice', 1);
  assert.deepEqual(validActions(tomb, s), ['touch', 'realmSeed:pumice']);
  const r = touch(g, tomb); assert.ok(r.ok); assert.equal(g.area, 'overworld', 'with a seed, Touch first offers the choice'); assert.equal(g.interactionRequested, ID);
  assert.equal(tomb.actionLabels.touch, WATCHER_REFOLD.touchLabel); assert.ok(tomb.actionLabels['realmSeed:pumice']);
  const r2 = g.interact('touch', ID); assert.ok(r2.ok, r2.message); assert.equal(g.area, 'dungeon');
  back(g); const t = tombAt(g, 'opened'); assert.deepEqual(validActions(t, s), ['touch', 'realmSeed:pumice'], 'and after a fold');
  assert.ok(g.interact('realmSeed:pumice', ID).ok, 'the offering still opens its realm');
});

test('a dungeon tomb is unchanged: one fold within the dungeon, then its lid lies still', () => {
  const { g, s, tomb } = atShrine(); touch(g, tomb); // inside a crossing (a dungeon)
  const id = g.areaId(), crypt = { id: 'watcher-tomb-crypt-1', kind: 'watcherTomb', name: 'Pristine Tomb of the Watcher', x: Math.floor(g.player.x), y: Math.floor(g.player.y), state: 'sealed', actions: ['touch'], where: 'crypt' };
  g.map.objects.push(crypt); assert.deepEqual(validActions(crypt, s), ['touch']);
  const r = g.touchWatcherTomb(crypt);
  assert.ok(r.ok, r.message); assert.equal(g.areaId(), id, 'it folds within the dungeon'); assert.equal(s.worldFlags['watcher-tomb:watcher-tomb-crypt-1'], true);
  const r2 = g.touchWatcherTomb(crypt); assert.equal(r2.ok, false); assert.match(r2.message, /lid lies still/);
  assert.equal(s.session.activeDisplacement.id, `displacement:3:2:${ID}`, 'no refold below ground');
});

test('the object panel closes when an action carries the Wayfarer away, and the labels no longer say once', () => {
  const main = readFileSync(new URL('../src/main.ts', import.meta.url), 'utf8');
  const fn = main.slice(main.indexOf('function performInteraction('), main.indexOf('function performInteraction(') + 600);
  assert.match(fn, /const before = interactionPlace\(\);\s*const result = game\.interact\(action, id\);/);
  assert.match(fn, /if \(interactionPlace\(\) !== before \|\| !game\.map\?\.objects\?\.some\(\(q\) => q\.id === id\)\) \{ resume\(\); return; \}/);
  assert.match(main, /const interactionPlace = \(\) => `\$\{game\.area\}\|\$\{game\.rx\},\$\{game\.ry\}\|/);
  assert.match(main, /touch: \(o\.kind === "watcherTomb" && o\.actionLabels\?\.touch\) \|\| "Touch"/);
  const view = readFileSync(new URL('../src/atlas-view.ts', import.meta.url), 'utf8'), at = view.indexOf('K("places", "watcherTomb", "Watcher\'s shrine"'); // 2026-12-18: the Map key's words are atlas-view.ts MAP_KEY
  assert.ok(at >= 0); const legend = view.slice(at, at + 260);
  assert.doesNotMatch(legend, /once/); assert.match(legend, /every time/);
  const game = readFileSync(new URL('../src/game.ts', import.meta.url), 'utf8'); assert.doesNotMatch(game, /folds you away, once/);
});
