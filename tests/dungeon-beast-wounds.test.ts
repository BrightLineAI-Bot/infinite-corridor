// Tim, 2026-12-20 (release 1336): "every time I die [in the Poison Crypt] he comes back with full health". A death inside an
// ordinary crossing returns the Wayfarer to its entrance and lays its rooms out again (game.ts installDungeonDeath), keeping
// only the records of the hunts that must outlive it. The Mire Heart (the crypt's Morphing Blob) was not one of them, so its
// wounds were lost on every death. It now keeps them, as the world beasts do across a death; only its own death resets it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { rollMireCrypt } from '../src/underlands.ts';
import { Game, pinDungeonLayout, generatePinnedDungeon } from '../src/game.ts';
import { shaftHere, floorSpecial } from '../src/the-deep.ts';
import { dungeonHistory } from '../src/interactions.ts';
import { freshSave } from '../src/types.ts';
import { serializeSave, deserializeSave } from '../src/persistence.ts';
import { DUNGEON_DEATH_KEEPS, keptThroughDungeonDeath } from '../src/world-beasts.ts';

const idle = { state: { x: 0, y: 0 }, consume: () => false, held: () => false, reset() {} };
function crypt(seed) {
  const s = freshSave(seed); s.seed = seed; s.level = 30; let id = null;
  for (let i = 0; i < 4000 && !id; i++) if (rollMireCrypt(seed, `dungeon:${seed}:g1:${i}:3:x`, 5)) id = `dungeon:${seed}:g1:${i}:3:x`;
  const g = new Game(s, 0); g.rx = 3; g.ry = 0; s.session.activeDungeonId = id; s.session.dungeonReturn = { rx: 3, ry: 0, x: 16, y: 16 };
  const h = dungeonHistory(s, id); h.ladder = { version: 1, tier: 13 }; pinDungeonLayout(s, id); h.visits++; h.visitOpen = true; g.loadArea('dungeon');
  return { s, g, id };
}
const heartOf = (g) => g.enemies.find((e) => e.mireHeart && !e.dead);
// The real death: the Wayfarer's health reaches nothing during a frame, and the recovery runs through update.
function die(g, t) { const deaths = g.save.worldFlags.deaths || 0; g.player.hp = 0; g.update(1 / 30, idle, t); assert.equal(g.save.worldFlags.deaths, deaths + 1, 'a death'); assert.equal(g.area, 'dungeon', 'woken at the crossing\'s entrance'); }

test('the Mire Heart keeps its wounds through a death in the Poison Crypt, and after a reload', () => {
  const { s, g, id } = crypt('MW1'); let t = 1000;
  const heart = heartOf(g); assert.ok(heart, 'the Heart'); const full = heart.maxHp;
  heart.aggro = true; heart.hp = Math.round(full * .4); g.player.x = heart.x + 1.2; g.player.y = heart.y; dungeonHistory(s, id).mire.found = true;
  die(g, (t += 50));
  const after = heartOf(g); assert.ok(after, 'it still stands');
  assert.equal(after.maxHp, full, 'its size is unchanged');
  assert.ok(Math.abs(after.hp / after.maxHp - .4) < .01, `its wounds are kept (${after.hp}/${after.maxHp})`);
  assert.equal(after.aggro, false, 'it is calm when the Wayfarer wakes');
  assert.ok(Math.hypot(after.x - g.player.x, after.y - g.player.y) > 2, 'not on top of the Wayfarer at the entrance');
  for (let k = 0; k < 30; k++) { g.player.hp = g.player.maxHp || 999; g.update(1 / 30, idle, (t += 33)); }
  assert.ok(heartOf(g).hp <= Math.round(full * .4) + 1, 'it does not heal while you walk back');
  // a second death: the wounds stack, never heal
  heartOf(g).hp = Math.round(full * .25); g.player.x = heartOf(g).x + 1.2; g.player.y = heartOf(g).y; die(g, (t += 50));
  assert.ok(Math.abs(heartOf(g).hp / full - .25) < .01, 'a second death keeps the new wounds');
  // and they are durable: a reload of the save (exact resume) brings it back as hurt
  g.snapshotArea(); const r = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 1000);
  assert.equal(r.area, 'dungeon'); const back = r.enemies.find((e) => e.mireHeart && !e.dead); assert.ok(back);
  assert.ok(Math.abs(back.hp / back.maxHp - .25) < .01, `after a reload (${back.hp}/${back.maxHp})`);
});

test('ordinary foes in the crypt still stand again whole after a death; a slain Heart stays slain', () => {
  const { g } = crypt('MW2'); let t = 1000;
  const foe = g.enemies.find((e) => !e.dead && !e.mireHeart && !e.boss && !keptThroughDungeonDeath(e) && e.maxHp > 1);
  assert.ok(foe, 'an ordinary foe in the crypt'); foe.hp = Math.max(1, Math.round(foe.maxHp * .3));
  die(g, (t += 50));
  { const again = g.enemies.find((e) => e.id === foe.id); assert.ok(again && !again.dead && again.hp === again.maxHp, 'an ordinary foe stands again whole (the run begins again)'); }
  const heart = heartOf(g); heart.hp = 0; heart.dead = true; g.defeatEnemy(heart);
  die(g, (t += 50));
  assert.ok(!heartOf(g), 'a slain Heart does not rise after a death');
  assert.ok(Array.isArray(DUNGEON_DEATH_KEEPS) && DUNGEON_DEATH_KEEPS.includes('mireHeart'));
});

// 2026-12-20 (Tim: "the big room, dinosaurs... and those deep player beasts... keep their health through"): the beasts of the great
// buildings' big rooms and the Deep's lair beasts keep their wounds through a death as the Mire Heart does. A floor of the Deep
// ('the-deep:' ids, not a deep-v crossing) wakes the Wayfarer at that same floor's entrance through the same path.
test('a big-room Wild Stegosaurus keeps its wounds through a death on its floor, calm; slain, it stays slain', () => {
  let id = null; for (let i = 0; i < 300 && !id; i++) { const s = freshSave(); s.seed = 'ROOMS'; const f = `building:ROOMS:${i}:2:${i % 2 ? 'keep' : 'apartment'}:4:f1`; if (generatePinnedDungeon(s, f).enemySpawns.some((e) => e.kind === 'wildStego')) id = f; }
  assert.ok(id, 'a floor with a big-room Stegosaurus');
  const s = freshSave(); s.seed = 'ROOMS'; s.level = 30; const g = new Game(s, 0); s.session.activeDungeonId = id; s.session.dungeonReturn = { rx: g.rx, ry: g.ry, x: 16, y: 16 }; g.loadArea('dungeon', false);
  const stego = () => g.enemies.find((q) => q.stegoRoom && !q.dead);
  const e = stego(); assert.ok(e && keptThroughDungeonDeath(e)); const full = e.maxHp; e.hp = Math.round(full * .4); e.aggro = true;
  let t = 1000; die(g, (t += 50));
  const after = stego(); assert.ok(after, 'it still stands'); assert.equal(after.maxHp, full);
  assert.ok(Math.abs(after.hp / full - .4) < .01, `its wounds are kept (${after.hp}/${full})`); assert.equal(after.aggro, false, 'calm');
  const r = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 1000); const back = r.enemies.find((q) => q.stegoRoom && !q.dead);
  assert.ok(back && Math.abs(back.hp / full - .4) < .01, 'and after a reload');
  after.hp = 0; after.dead = true; g.defeatEnemy(after); const xp = g.save.xp; die(g, (t += 50));
  assert.ok(!stego(), 'a slain one does not rise after a death'); assert.equal(g.save.xp, xp, 'nothing paid again');
  g.snapshotArea(); const r2 = new Game(deserializeSave(serializeSave(g.exportSnapshot(t))), t + 2000); die(r2, t + 3000);
  assert.ok(!r2.enemies.some((q) => q.stegoRoom && !q.dead), 'nor after a reload and another death (its tombstone keeps the mark)'); assert.equal(r2.save.xp, xp);
  for (const k of ['stegoRoom', 'apatoRoom', 'spinoRoom', 'pachyRoom', 'deepLair']) assert.ok(DUNGEON_DEATH_KEEPS.includes(k), k);
});

test('a lair beast of the Deep keeps its wounds through a death on its floor, calm, and the floor is the same floor', () => {
  for (let rx = 6; rx < 90; rx++) for (let ry = -30; ry < 30; ry++) if (shaftHere('DEEP677', rx, ry)) {
    const s = freshSave(); s.seed = 'DEEP677'; s.level = 30; const g = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
    const o = g.map.objects.find((q) => q.kind === 'deepShaft'); if (!o) continue; g.player.x = o.x; g.player.y = o.y; assert.ok(g.interact('descend:1', o.id).ok);
    const id = g.areaId(); let f = 2; while (floorSpecial('DEEP677', id, f)?.id !== 'wildStego') f++;
    g.map.deepFloor = f - 1; assert.ok(g.descendDeep({}).ok);
    const lair = () => g.enemies.find((q) => q.deepLair && !q.dead);
    const e = lair(); assert.ok(e); const full = e.maxHp, embers = s.theDeep.embers; e.hp = Math.round(full * .35); e.aggro = true;
    let t = 1000; die(g, (t += 50));
    assert.equal(g.map.deepFloor, f, 'the same floor'); assert.equal(g.areaId(), id);
    const after = lair(); assert.ok(after, 'it still stands'); assert.equal(after.maxHp, full);
    assert.ok(Math.abs(after.hp / full - .35) < .01, `its wounds are kept (${after.hp}/${full})`); assert.equal(after.aggro, false, 'calm');
    assert.equal(s.theDeep.embers, embers, 'no ember paid by a death');
    for (let k = 0; k < 30; k++) { g.player.hp = g.player.maxHp || 999; g.update(1 / 30, idle, (t += 33)); }
    assert.ok(lair().hp <= Math.round(full * .35) + 1, 'it does not heal while you walk back');
    // slain: the Deep Stair opens, the ember is paid once, and a death after does not raise it or pay again
    for (const q of g.enemies) if (!q.dead && !q.ambient) { q.hp = 0; g.defeatEnemy(q); q.dead = true; }
    assert.ok(g.map.objects.some((q) => q.kind === 'deepStair')); const paid = s.theDeep.embers; assert.equal(paid, embers + 1);
    die(g, (t += 50));
    assert.ok(!lair(), 'a slain lair beast stays slain'); assert.equal(s.theDeep.embers, paid, 'paid once'); assert.ok(g.map.objects.some((q) => q.kind === 'deepStair'), 'its stair still open');
    return;
  }
  assert.fail('no shaft');
});
