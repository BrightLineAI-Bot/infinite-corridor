// The Max Potion as a pure half and the Elixir as rare loot (Tim, 2026-12-24: "pure 50 is fine for the Max potion... it's just a
// stupid quirk, I'm fine with that"; "elixir can drop as rare loot"). potions.ts ELIXIR_DROPS: a strong foe's kill and a barred
// alcove or climb-top find, each on its own seeded roll; caches only on ground pinned `elixirCacheVersion` (first seen from now on).
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { POTIONS, ELIXIR_DROPS, potionHeal, potionHealText, rollElixirKill, rollElixirCache, elixirKillChance, elixirCacheChance, elixirRingShare,
  potionKnown, setPotionChoice, potionToDrink, grantElixir } from '../src/potions.ts';
import { Game } from '../src/game.ts';
import { freshSave, migrateSave } from '../src/types.ts';
import { cachePlan, cacheLoot, dungeonId, grantCacheLoot, cacheLootText, WORLD_CACHES } from '../src/world.ts';
import { PROGRESSION_ROWS } from '../src/progression.ts';

const sha = (v: any) => createHash('sha256').update(JSON.stringify(v)).digest('hex');
const cacheObjs = (g: any) => g.map.objects.filter((o: any) => o.kind === 'worldCache' || o.kind === 'cacheLever');
const reload = (g: any, now = 1000) => new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(now)))), now);
function enter(g: any, rx: number, ry: number) {
  g.rx = rx; g.ry = ry; g.loadArea('overworld');
  const d = g.map.objects.find((o: any) => o.kind === 'dungeon' && !o.dungeonType); if (!d) return null;
  const s = g.save, id = dungeonId(s.seed, s.worldGeneration, rx, ry, d.id);
  s.session.dungeonReturn = { rx, ry, x: d.x, y: d.y + 1 }; s.session.activeDungeonId = id; g.loadArea('dungeon'); return id;
}

test('the Max Potion heals a pure half: no floor, so under 240 health it heals less than a High Potion', () => {
  assert.equal((POTIONS.maxPotion as any).atLeast, undefined);
  for (const [hp, want] of [[0, 0], [60, 30], [160, 80], [239, 120], [240, 120], [914, 457], [2000, 1000]]) assert.equal(potionHeal('maxPotion', hp), want, `max ${hp}`);
  assert.ok(potionHeal('maxPotion', 100) < potionHeal('highPotion', 100), 'the quirk Tim accepted');
  assert.equal(potionHealText('maxPotion'), 'Heals half of your health');
  assert.doesNotMatch(potionHealText('maxPotion'), /at least/);
  // Drunk in play: a small Wayfarer gets exactly half.
  const s: any = freshSave(); s.seed = 'HALF'; s.consumables.maxPotion = 1; setPotionChoice(s, 'maxPotion');
  const g: any = new Game(s, 0); g.rx = 2; g.ry = 2; g.loadArea('overworld'); g.enemies = [];
  const max = g.save.maxHp; g.player.hp = 1; assert.equal(g.drinkPotion(1000), true);
  assert.equal(g.player.hp, Math.min(max, 1 + Math.round(max / 2))); assert.equal(s.consumables.maxPotion, 0);
});

test('the table: ordinary foes never, strong foes and the hard finds rarely, full strength from 300 sections out', () => {
  const D = ELIXIR_DROPS; assert.equal(D.version, 1); assert.equal(D.ringFull, POTIONS.elixir.ring);
  assert.equal(elixirKillChance('ordinary', 900), 0); assert.equal(elixirKillChance(null, 900), 0);
  assert.equal(elixirRingShare(0), D.least); assert.equal(elixirRingShare(150), .5); assert.equal(elixirRingShare(300), 1); assert.equal(elixirRingShare(5000), 1);
  assert.equal(elixirRingShare(NaN), D.least); assert.equal(elixirRingShare(-40), D.least);
  for (const cls of ['elite', 'rift', 'boss', 'worldBeast']) { const p = elixirKillChance(cls, 300); assert.ok(p > 0 && p <= .15, `${cls} ${p}`); }
  assert.ok(D.kill.elite < D.kill.rift && D.kill.rift < D.kill.boss && D.kill.boss < D.kill.worldBeast);
  for (const spot of ['corpse', 'throne', 'ledge']) assert.equal(elixirCacheChance(spot, 900), 0, spot);
  assert.ok(elixirCacheChance('lever', 300) > elixirCacheChance('climbTop', 300));
  assert.equal(rollElixirKill('S', 'k', 'boss', 300), rollElixirKill('S', 'k', 'boss', 300), 'pure');
});

test('drop rates over many deterministic rolls on new ground sit within their bands', () => {
  const rate = (f: (k: number) => boolean, n = 40000) => { let hit = 0; for (let k = 0; k < n; k++) hit += f(k) ? 1 : 0; return hit / n; };
  const band = (got: number, want: number, tol: number, what: string) => assert.ok(Math.abs(got - want) <= tol, `${what}: ${got} vs ${want}`);
  band(rate((k) => rollElixirKill('RATE', `dungeon:x:${k}:boss-${k}:${k * 3}`, 'boss', 320)), .03, .005, 'boss at 320');
  band(rate((k) => rollElixirKill('RATE', `a:${k}`, 'worldBeast', 300)), .12, .01, 'world beast at 300');
  band(rate((k) => rollElixirKill('RATE', `a:${k}`, 'elite', 400)), .006, .002, 'elite at 400');
  band(rate((k) => rollElixirKill('RATE', `a:${k}`, 'rift', 300)), .01, .0025, 'rift at 300');
  band(rate((k) => rollElixirKill('RATE', `a:${k}`, 'boss', 30)), .03 * .25, .002, 'boss near the Refuge');
  band(rate((k) => rollElixirKill('RATE', `a:${k}`, 'boss', 150)), .015, .003, 'boss at 150');
  assert.equal(rate((k) => rollElixirKill('RATE', `a:${k}`, 'ordinary', 900), 5000), 0);
  band(rate((k) => rollElixirCache('RATE', `dungeon:x:${k}`, k % 2, 'lever', 300)), .08, .007, 'barred alcove at 300');
  band(rate((k) => rollElixirCache('RATE', `${k},${-k}`, 0, 'climbTop', 310)), .03, .004, 'climb top at 310');
  assert.equal(rate((k) => rollElixirCache('RATE', `k${k}`, 0, 'throne', 900), 5000), 0);
});

// Captured on origin/main 0a01be14b (before this change): the world caches' own rolls, every cache laid on ground seen before
// (its `elixirCacheVersion` pin removed, as a save from before this release has none), and 400 rewarded kills' every other reward.
const BEFORE = {
  pure: 'a097d159b8778d4ef6add330c6abc4e51d92962c07716604454eadcf6c5af447',
  ground: '7cbc451140a8c92672b60a5e67d52da95d21189965274c6891c3a5d3625488c0',
  kills: '81409349ec02f1fc2d759a5445a05b29fbbb3e797e100404bc0bbc84aae97b64',
};
test('zero change to every existing roll: cache tables, ground seen before, and the other rewards of a kill (hash)', () => {
  const pure: any[] = [];
  for (let s = 0; s < 120; s++) for (let k = 0; k < 40; k++) { const seed = `EL${s}`, key = `${k - 20},${(k * 7) % 13 - 6}`; pure.push(cachePlan(seed, 'dungeon', key), cachePlan(seed, 'overworld', key)); for (const spot of ['corpse', 'throne', 'lever', 'ledge', 'climbTop']) for (const i of [0, 1]) pure.push(cacheLoot(seed, key, i, spot)); }
  assert.equal(sha(pure), BEFORE.pure, 'cachePlan and cacheLoot');
  const ground: any[] = []; let alcoves = 0;
  for (const seed of ['ELX-A', 'ELX-B']) for (let rx = 2; rx < 12; rx++) for (const ry of [-6, -2, 3]) {
    const s: any = freshSave(); s.seed = seed; const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld');
    assert.equal(s.atlas[`${rx},${ry}`].elixirCacheVersion, ELIXIR_DROPS.version, 'new ground is pinned'); ground.push(cacheObjs(g));
    const d = g.map.objects.find((o: any) => o.kind === 'dungeon' && !o.dungeonType); if (!d) continue;
    const id = dungeonId(s.seed, s.worldGeneration, rx, ry, d.id); s.session.dungeonReturn = { rx, ry, x: d.x, y: d.y + 1 }; s.session.activeDungeonId = id;
    s.consequences.dungeons[id] = { crossingVariety: 0 }; // crossing variety pinned off: the hash was captured before it
    g.loadArea('dungeon'); const h = s.consequences.dungeons[id]; assert.equal(h.elixirCacheVersion, ELIXIR_DROPS.version);
    delete h.elixirCacheVersion; delete h.elixirRing; g.loadArea('dungeon'); assert.equal(h.elixirCacheVersion, undefined, 'a crossing entered before is never pinned later');
    ground.push(cacheObjs(g)); alcoves += cacheObjs(g).filter((o: any) => o.spot === 'lever').length;
  }
  assert.ok(alcoves >= 2, `the sample holds barred alcoves (${alcoves})`);
  assert.equal(sha(ground), BEFORE.ground, 'caches on ground seen before');
  const s: any = freshSave(); s.seed = 'ELX-KILL'; s.level = 30; const g: any = new Game(s, 0); s.inventory = []; s.keepDuplicateGear = true; g.questNotices = [];
  const proto = g.enemies[0] || { kind: 'rootBrute', x: 1, y: 1 }, kills: any[] = [];
  for (let i = 0; i < 400; i++) { const flavour = [{ boss: true }, { worldBeast: true }, { elite: true }, { gatePredator: true }, {}][i % 5];
    const e = Object.assign(structuredClone({ ...proto, id: `elx-${i}` }), flavour, { threatRing: 320, hp: 0, dead: true, rewarded: false });
    g.enemies.push(e); g.defeatEnemy(e); g.enemies.pop(); s.level = 30;
    s.inventory = s.inventory.filter((q: any) => !(q.upgradeRank > 0)); // relic-tier gear (relic-drops.ts RELIC_TIER_DROPS, Unreleased) set aside: the only ranked pieces here; everything else as hashed before it
    const c = { ...s.consumables }; delete c.elixir; kills.push([s.dropCounter, s.currency, c, s.inventory.length, s.inventory.at(-1)?.id]); s.inventory = s.inventory.slice(-20); }
  assert.equal(sha(kills), BEFORE.kills, 'every other reward of 400 kills');
  assert.ok(s.consumables.elixir > 0, 'and those strong foes far out dropped Elixirs on their own roll');
  assert.ok(g.questNotices.some((n: any) => n.title === ELIXIR_DROPS.banner && /Elixir/.test(n.detail)));
  assert.equal(potionKnown(s, 'elixir'), true);
});

test('a barred alcove on new ground holds an Elixir: taken once, counted in the save and the compendium, kept through a reload', () => {
  const s: any = freshSave(); s.seed = 'ELXF-88'; const g: any = new Game(s, 0); const id = enter(g, 9, 4); assert.ok(id);
  const h = s.consequences.dungeons[id]; assert.equal(h.elixirCacheVersion, 1); assert.equal(h.elixirRing, Math.floor(Math.hypot(9, 4)));
  const alcove = cacheObjs(g).find((o: any) => o.kind === 'worldCache' && o.item === 'elixir'); assert.ok(alcove, 'an Elixir behind bars');
  assert.equal(alcove.spot, 'lever'); assert.equal(alcove.count, 1); assert.equal(cacheLootText(alcove), 'an Elixir');
  // The same floor as ground seen before: the alcove holds what it always rolled, and nothing else on the floor differs.
  const t: any = freshSave(); t.seed = 'ELXF-88'; const o: any = new Game(t, 0); const id2 = enter(o, 9, 4); assert.equal(id2, id);
  delete t.consequences.dungeons[id].elixirCacheVersion; delete t.consequences.dungeons[id].elixirRing; o.loadArea('dungeon');
  const before = cacheObjs(o), after = cacheObjs(g);
  assert.equal(before.length, after.length);
  for (let i = 0; i < before.length; i++) { if (before[i].id === alcove.id) { assert.notEqual(before[i].item, 'elixir'); assert.deepEqual({ ...after[i], item: before[i].item, count: before[i].count }, before[i]); } else assert.deepEqual(after[i], before[i]); }
  // Pull the lever, take it.
  assert.equal(potionKnown(s, 'elixir'), false);
  const lever = cacheObjs(g).find((q: any) => q.kind === 'cacheLever' && q.cacheIndex === alcove.cacheIndex);
  Object.assign(g.player, { x: lever.x, y: lever.y }); assert.ok(g.interact(null, lever.id).ok);
  Object.assign(g.player, { x: alcove.x, y: alcove.y }); const r = g.interact(null, alcove.id); assert.ok(r.ok, r.message); assert.match(r.message, /Elixir/);
  assert.equal(s.consumables.elixir, 1); assert.equal(potionKnown(s, 'elixir'), true);
  assert.ok(PROGRESSION_ROWS.some((row: any) => row.id === 'potion:elixir' && /rare loot/.test(JSON.stringify(row))));
  // Carried before 300 sections: it can be chosen and drunk (only brewing waits for the ring).
  assert.equal(setPotionChoice(s, 'elixir').ok, true); assert.equal(potionToDrink(s), 'elixir');
  const back: any = reload(g); assert.equal(back.save.consumables.elixir, 1); assert.equal(potionKnown(back.save, 'elixir'), true);
  const q = cacheObjs(back).find((c: any) => c.id === alcove.id); assert.equal(q.state, 'used');
  Object.assign(back.player, { x: q.x, y: q.y }); assert.equal(back.interact('take', q.id).ok, false); assert.equal(back.save.consumables.elixir, 1, 'never twice');
  back.player.hp = 1; assert.ok(back.drinkPotion(5000)); assert.equal(back.player.hp, back.save.maxHp); assert.equal(back.save.consumables.elixir, 0);
  assert.equal(potionKnown(back.save, 'elixir'), true, 'drunk, still known');
});

test('saves: the pins and counts are additive at schema 14 and survive migration; grants are bounded and finite', () => {
  const s: any = freshSave(); s.seed = 'MIG'; grantElixir(s); grantElixir(s, 2); assert.equal(s.consumables.elixir, 3);
  assert.equal(grantCacheLoot(s, { item: 'elixir', count: 1 }), true); assert.equal(s.consumables.elixir, 4);
  assert.equal(WORLD_CACHES.loot.rare.some((e: any) => e[0] === 'elixir'), false, 'never in a loot tier: the tiers roll as before');
  (s.atlas ||= {})['5,5'] = { elixirCacheVersion: 1, futureField: 7 }; s.futureTop = { keep: true };
  const m: any = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.equal(m.version, 14); assert.equal(m.consumables.elixir, 4); assert.deepEqual(m.atlas['5,5'], { elixirCacheVersion: 1, futureField: 7 }); assert.deepEqual(m.futureTop, { keep: true });
  assert.equal(potionKnown(m, 'elixir'), true);
});

test('the Elixir is never a treasure annex reward (Tim: "not special enough for that"); barred alcoves may hold one', async () => {
  const fs = await import('node:fs');
  for (const f of ['treasure-annex.ts', 'treasure-annex-state.ts', 'deep-annex.ts']) assert.doesNotMatch(fs.readFileSync(new URL(`../src/${f}`, import.meta.url), 'utf8'), /elixir/i, f);
});
