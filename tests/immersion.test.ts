// Immersion (Tim, 2026-12-27; immersion.ts): Divine Viscera offered at the Shrine of Immersion open depths of world difficulty.
// Each depth scales every regionally scaled foe as the Corridor IMMERSION.step sections farther out, with that ground's rewards;
// depths once opened are permanent and set freely; generation never reads it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { freshSave, migrateSave } from '../src/types.ts';
import { Game, regionalScale } from '../src/game.ts';
import { regionalThreat, regionalThreatAtRing } from '../src/world.ts';
import { FAR_REALMS } from '../src/far-realms.ts';
import { validActions } from '../src/interactions.ts';
import { IMMERSION, ensureImmersion, immersionThreat, immersionLevel, immersionAct, immersionActions, immersionExtraDrop, immersionLootLevels, immersionMax, ordinaryRing } from '../src/immersion.ts';

const save = (level = 0, unlocked = level, seed = 'IMMERSION-T') => { const s: any = freshSave(); s.seed = seed; s.immersion = { unlocked, level }; return s; };
const game = (s: any, rx: number, ry = 0) => { const g: any = new Game(s, 0); g.rx = rx; g.ry = ry; g.loadArea('overworld', false); return g; };
const hound = (g: any, id = 'h') => g.createEnemyFromSpawn({ id, kind: 'ashenHound', x: 5, y: 5 }, 'overworld');
const blob = (g: any) => g.createEnemyFromSpawn({ id: 'wb', kind: 'morphingBlob', x: 5, y: 5, boss: true, worldBeast: 'morphingBlob' }, 'overworld');

test('the numbers live in one frozen table: a flat step a depth, rising Divine Viscera costs, the loot share and the names', () => {
  assert.ok(Object.isFrozen(IMMERSION) && Object.isFrozen(IMMERSION.costs) && Object.isFrozen(IMMERSION.levels));
  assert.equal(IMMERSION.step, 100);
  assert.deepEqual([...IMMERSION.costs], [1, 2, 3, 5, 8, 13, 21, 34, 55, 89]);
  for (let i = 1; i < IMMERSION.costs.length; i++) assert.ok(IMMERSION.costs[i] > IMMERSION.costs[i - 1], 'each depth costs more than the last');
  assert.equal(IMMERSION.levels.length, immersionMax() + 1, 'a name and a line for Surface and every depth');
  for (const L of IMMERSION.levels) assert.ok(L.name && L.line && !/torment/i.test(L.name + L.line));
});

test('the save record is additive and normalised in freshSave and migrateSave, its unknown fields kept', () => {
  assert.deepEqual(freshSave().immersion, { unlocked: 0, level: 0 });
  const old: any = freshSave(); delete old.immersion; assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(old))).immersion, { unlocked: 0, level: 0 });
  const odd: any = freshSave(); odd.immersion = { unlocked: 99, level: -3, later: 'kept' };
  assert.deepEqual(migrateSave(JSON.parse(JSON.stringify(odd))).immersion, { unlocked: immersionMax(), level: 0, later: 'kept' });
  const hi: any = freshSave(); hi.immersion = { unlocked: 2, level: 7 }; assert.equal(migrateSave(JSON.parse(JSON.stringify(hi))).immersion.level, 2, 'never set past what is open');
  for (const bad of [null, 'x', [], 4]) { const s: any = freshSave(); s.immersion = bad; assert.deepEqual(ensureImmersion(s), { unlocked: 0, level: 0 }); }
});

test('Immersion 0 is the Corridor as it was: the regional record itself, and no foe stamped', () => {
  for (const [rx, ry] of [[0, 0], [3, 4], [250, -90], [1200, 7]]) assert.deepEqual(immersionThreat(save(0, 5), rx, ry), regionalThreat(rx, ry));
  for (let r = 0; r < 1400; r += 37) assert.deepEqual(regionalThreatAtRing(r), regionalThreat(r, 0), 'the table read by ring is the table read by section');
  const g = game(save(0, 5), 40); for (const e of g.enemies) assert.equal(e.immersionRing, undefined);
});

test('a depth fights as the section IMMERSION.step farther out: Immersion III at 300 is section 600, ordinary foe and world beast', () => {
  const g = new Game(save(), 0) as any;
  for (const [rx, L] of [[300, 3], [0, 1], [12, 2], [550, 4]]) {
    const q = immersionThreat(save(L), rx, 0), far = regionalThreat(rx + IMMERSION.step * L, 0);
    assert.equal(q.ring, far.ring); assert.equal(q.hpMultiplier, far.hpMultiplier); assert.equal(q.damageMultiplier, far.damageMultiplier); assert.equal(q.xpMultiplier, far.xpMultiplier, 'its experience as there');
    const a = regionalScale(hound(g), q), b = regionalScale(hound(g), far);
    if (far.ring < FAR_REALMS.start) { assert.equal(a.maxHp, b.maxHp); assert.equal(a.damage, b.damage); }
    assert.equal(a.xpMultiplier, b.xpMultiplier); assert.equal(a.threatRing, b.threatRing, 'Elixir and relic chances read threatRing');
    const w = regionalScale(blob(g), q), w0 = regionalScale(blob(g), far); assert.equal(w.maxHp, w0.maxHp); assert.equal(w.damage, w0.damage);
  }
  // Through the real load: every fresh foe at (300,0) under Immersion III carries section 600's threat and the stamp.
  const deep = game(save(3), 300), here = game(save(0), 300);
  const foes = deep.enemies.filter((e: any) => e.immersionRing != null); assert.ok(foes.length > 0);
  for (const e of foes) { assert.equal(e.threatRing, 600); assert.equal(e.immersionRing, 600); const twin = here.enemies.find((q: any) => q.id === e.id); assert.ok(twin && e.maxHp > twin.maxHp && e.damage > twin.damage); }
});

test('raised past the far realms, a near foe keeps the ordinary table short of them: a deeper depth is never easier', () => {
  const g = new Game(save(), 0) as any; let last = 0, lastD = 0;
  for (let L = 0; L <= immersionMax(); L++) { const e = regionalScale(hound(g), immersionThreat(save(L), 700, 0)); assert.ok(e.maxHp > last && e.damage > lastD, `depth ${L}`); last = e.maxHp; lastD = e.damage; }
  assert.equal(ordinaryRing({ ring: 1300, baseRing: 700 }), FAR_REALMS.start - 1);
  assert.equal(ordinaryRing({ ring: 1300, baseRing: 1200 }), 1300, 'true far ground reads its own ring');
  assert.equal(ordinaryRing({ ring: 500 }), 500);
});

test('generation never reads Immersion: every section, its tiles, objects and spawns, is the same at any depth', () => {
  const digest = (L: number, rx: number, ry: number) => { const g = game(save(L, 10), rx, ry), m = g.map;
    return createHash('sha256').update(JSON.stringify([m.tiles, m.objects.filter((o: any) => o.kind !== IMMERSION.shrine.kind), m.enemySpawns, g.enemies.map((e: any) => [e.id, e.kind, e.x, e.y])])).digest('hex'); };
  for (const [rx, ry] of [[0, 0], [1, 0], [7, -3], [60, 22], [400, 5]]) { const d0 = digest(0, rx, ry); for (const L of [1, 4, 10]) assert.equal(digest(L, rx, ry), d0, `section ${rx},${ry} at depth ${L}`); }
});

test('the Shrine of Immersion stands in the Ember Refuge; it opens the next depth for Divine Viscera, and any open depth is set for nothing', () => {
  const s = save(0, 0); s.skylands = { ...(s.skylands || {}), viscera: 6 }; const g = game(s, 0, 0);
  const o = g.map.objects.find((q: any) => q.kind === IMMERSION.shrine.kind); assert.ok(o, 'the shrine is placed at load');
  assert.deepEqual(validActions(o, s), ['immerse:open', 'immerse:0']);
  g.player.x = o.x; g.player.y = o.y + 1;
  let r = g.interact('immerse:open', o.id); assert.ok(r.ok); assert.equal(s.skylands.viscera, 5); assert.deepEqual(s.immersion, { unlocked: 1, level: 1 });
  r = g.interact('immerse:open', o.id); assert.ok(r.ok); assert.equal(s.skylands.viscera, 3); assert.equal(immersionLevel(s), 2);
  r = g.interact('immerse:open', o.id); assert.ok(r.ok); assert.equal(s.skylands.viscera, 0); assert.equal(immersionLevel(s), 3);
  r = g.interact('immerse:open', o.id); assert.equal(r.ok, false, 'Immersion IV costs 5'); assert.equal(s.immersion.unlocked, 3);
  r = g.interact('immerse:0', o.id); assert.ok(r.ok); assert.deepEqual(s.immersion, { unlocked: 3, level: 0 }, 'surfacing keeps what is open');
  r = g.interact('immerse:2', o.id); assert.ok(r.ok); assert.equal(immersionLevel(s), 2); assert.equal(s.skylands.viscera, 0, 'setting an open depth is free');
  assert.equal(immersionAct(s, 'immerse:5', { have: () => 99, spend() {} }).ok, false, 'a depth not yet open cannot be set');
  assert.deepEqual(immersionActions({ immersion: { unlocked: immersionMax(), level: 1 } }).includes('immerse:open'), false, 'nothing left to open at the top');
  assert.equal(o.state, 'd2', 'the basin shows the depth set');
});

test('rewards: gear rolled higher and an extra seeded drop at depth, none at the surface', () => {
  assert.equal(immersionLootLevels(save(0, 5)), 0); assert.equal(immersionLootLevels(save(4)), 4 * IMMERSION.loot.levels);
  const rate = (L: number) => { let n = 0; for (let i = 0; i < 4000; i++) if (immersionExtraDrop(save(L), 'overworld:1:1:g1', `e${i}`, i)) n++; return n / 4000; };
  assert.equal(rate(0), 0); const r3 = rate(3); assert.ok(Math.abs(r3 - IMMERSION.loot.drops * 3) < .03, `about ${IMMERSION.loot.drops * 3}: ${r3}`);
  assert.equal(immersionExtraDrop(save(3), 'a', 'b', 7), immersionExtraDrop(save(3), 'a', 'b', 7), 'deterministic');
});

test('exact resume: a deep journey restores its foes as scaled; a changed depth rescales stamped foes once, wounds kept', () => {
  const s = save(3, 3), g = game(s, 300); const live = g.enemies.filter((e: any) => e.immersionRing === 600 && !e.dead); assert.ok(live.length);
  const e0 = live[0]; e0.hp = Math.round(e0.maxHp / 2); const was = { maxHp: e0.maxHp, damage: e0.damage, id: e0.id };
  const back: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(5000)))), 5000);
  assert.deepEqual(back.save.immersion, { unlocked: 3, level: 3 });
  const r = back.enemies.find((q: any) => q.id === was.id); assert.ok(r); assert.equal(r.maxHp, was.maxHp); assert.equal(r.damage, was.damage); assert.equal(r.immersionRing, 600);
  // Surface and come back: the same foe now as the section's own, half its health still gone.
  back.save.immersion.level = 0; back.snapshotArea(); back.loadArea('overworld', false);
  const flat = game(save(0, 0), 300).enemies.find((q: any) => q.id === was.id), q2 = back.enemies.find((q: any) => q.id === was.id);
  assert.equal(q2.maxHp, flat.maxHp); assert.equal(q2.damage, flat.damage); assert.equal(q2.immersionRing, undefined); assert.equal(q2.threatRing, 300);
  assert.ok(Math.abs(q2.hp / q2.maxHp - .5) < .01);
  back.snapshotArea(); back.loadArea('overworld', false); assert.equal(back.enemies.find((q: any) => q.id === was.id).maxHp, flat.maxHp, 'once: a second load leaves it be');
});

test('the shrine is placed after the whole load, so it stands in the same place on a first load, a reload and a resume', () => {
  const s = save(0, 0, 'IMMERSION-SHOT'), spot = (g: any) => g.map.objects.filter((o: any) => o.kind === IMMERSION.shrine.kind).map((o: any) => `${o.x},${o.y}`);
  const g: any = new Game(s, 0), first = spot(g); assert.equal(first.length, 1);
  const last = g.map.objects[g.map.objects.length - 1]; assert.equal(last.kind, IMMERSION.shrine.kind, 'placed last: nothing else was placed around it');
  g.loadArea('overworld', false); assert.deepEqual(spot(g), first);
  const back: any = new Game(migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(5000)))), 5000); assert.deepEqual(spot(back), first);
  const away: any = new Game(save(0, 0, 'IMMERSION-SHOT'), 0); away.rx = 5; away.ry = 0; away.loadArea('overworld', false); assert.equal(spot(away).length, 0, 'none outside the Refuge and the Listener towns');
});
