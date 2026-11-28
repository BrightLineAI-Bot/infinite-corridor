// Pre-publish reviews 1 and 2 (2026-11-28): a waiting Wardrobe cache must move nothing in a crossing. It is the very last object
// laid in loadArea, so a crossing loads the same with its cache waiting as with it opened (nothing laid), apart from the cache.
import test from 'node:test';
import assert from 'node:assert/strict';
import { freshSave } from '../src/types.ts';
import { Game } from '../src/game.ts';
import { cacheInCrossing } from '../src/cosmetics.ts';

const reseed = () => { let a = 0x9e3779b9; Math.random = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
const J = (v: unknown) => JSON.stringify(v, (_k, x) => typeof x === 'function' ? undefined : x);
const load = (seed: string, id: string, rx: number, ry: number, opened: boolean) => {
  const R = Math.random; reseed();
  try {
    const s: any = freshSave(); s.seed = seed;
    if (opened) { s.wayfarer ||= {}; s.wayfarer.cosmetics = { owned: [], worn: {}, caches: { [id]: { state: 'opened', rarity: 'rare' } } }; }
    const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); g.snapshotArea();
    s.session.dungeonReturn = { rx, ry, x: g.player.x, y: g.player.y }; s.session.activeDungeonId = id; s.session.activeDungeonLevelId = null; g.loadArea('dungeon', false);
    return { cache: g.map.objects.find((o: any) => o.kind === 'wardrobeCache'), objs: J(g.map.objects.filter((o: any) => o.kind !== 'wardrobeCache')),
      tiles: J(g.map.tiles), spawns: J(g.map.enemySpawns), en: J(g.enemies.map((e: any) => [e.id, e.kind, e.x, e.y])) };
  } finally { Math.random = R; }
};

test('a waiting crossing cache moves no foe, spawn, trap, tile or object (it is laid last)', () => {
  const found: [string, string, number, number][] = [];
  for (let k = 0; k < 6 && found.length < 2; k++) {
    const s: any = freshSave(); s.seed = 'CACHE-' + k; const g: any = new Game(s, 0);
    for (let rx = -3; rx <= 3 && found.length < 2; rx++) for (let ry = -3; ry <= 3 && found.length < 2; ry++) {
      g.rx = rx; g.ry = ry; g.loadArea('overworld', false);
      for (const o of g.map.objects) if (o.kind === 'dungeon' && o.dungeonId && cacheInCrossing(s.seed, o.dungeonId)) found.push([s.seed, o.dungeonId, rx, ry]);
    }
  }
  assert.ok(found.length >= 2, 'crossings with a cache to compare');
  for (const [seed, id, rx, ry] of found) {
    const waiting = load(seed, id, rx, ry, false), opened = load(seed, id, rx, ry, true);
    assert.ok(waiting.cache && !opened.cache, `${id}: the cache is laid while it waits`);
    for (const k of ['objs', 'tiles', 'spawns', 'en'] as const) assert.equal(waiting[k], opened[k], `${id}: ${k} the same with the cache waiting`);
  }
});
