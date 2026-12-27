// Cold areas (Tim, 2026-12-27: "my save is now greater than 30 MB"). Past the COLD_AREAS.keepRecent overworld sections left
// most recently, a stored section keeps everything but its ordinary foes (types.ts boundAreas, coolArea, ordinaryFoe): its
// objects (an opened cache stays opened), every foe that is not ordinary (a one-time kill stays dead), its pins and unknown
// fields. The section held, the most recent sections, dungeons and the White Mitre's floors are never cooled. An ordinary foe
// dropped is laid again as generated and takes its region, as on a first visit. migrateSave applies the bound once; an
// area change keeps it; a load that cools keeps the stored journey as a recovery copy first.
import test from 'node:test';
import assert from 'node:assert/strict';
import { isDeepStrictEqual } from 'node:util';
import { freshSave, migrateSave, COLD_AREAS, DEAD_FOE_IDENTITY, ordinaryFoe, coolArea, boundAreas, compactedAreas, cooledSaves, slimFoe } from '../src/types.ts';
import { Game } from '../src/game.ts';

const C = COLD_AREAS, LIMIT = C.keepRecent + C.slack;
const plainFoe = (id, over = {}) => ({ id, kind: 'riftLynx', x: 4.5, y: 6.25, hp: 30, maxHp: 30, damage: 6, variantId: 'riftLynx:common', traits: [], threatRing: 3, xpMultiplier: 1.1, packKind: 'plain', dead: false, rewarded: false, boss: false, eliteId: null, ai: { homeX: 4, homeY: 6, phase: 1.5, facing: 'down', mode: 'patrol', step: 0 }, ...over });
// A stored section as snapshotArea leaves it: two ordinary foes (one a tombstone), one that is not ordinary, objects and an
// unknown field.
const storedSection = (i) => ({
  encounterVersion: 2, leftAt: 1000 + i, futureAreaField: { kept: i },
  enemies: [plainFoe(`f-${i}-0`), { id: `f-${i}-1`, kind: 'ashling', dead: true, rewarded: true, hp: 0, maxHp: 24, x: 3, y: 3, variantId: 'ashling:common', traits: [] }, plainFoe(`f-${i}-2`, { worldBeast: 'mountainTurtle', dead: true, rewarded: true, hp: 0 })],
  objects: { [`cache-${i}`]: { state: 'used', hits: {} }, [`tree-${i}`]: { state: 'felled', hits: { 'p:1': 2 } } },
  projectiles: [], effects: [], eliteHazards: [],
});
const fill = (save, n, base = 0) => { for (let i = 0; i < n; i++) save.session.areas[`overworld:${500 + i}:-500:g${save.worldGeneration}`] = storedSection(base + i); return save; };
const sectionKeys = (save) => Object.keys(save.session.areas).filter((k) => C.section.test(k));
const whole = (save) => sectionKeys(save).filter((k) => save.session.areas[k][C.key] !== C.version);

// ---------------------------------------------------------------- what is ordinary
test('ordinaryFoe: plain foes only; any identity flag, unknown field or townsfolk kind keeps a foe', () => {
  assert.equal(ordinaryFoe(plainFoe('a')), true);
  assert.equal(ordinaryFoe({ id: 'a', kind: 'ashling', dead: true, rewarded: true, hp: 0, maxHp: 24, x: 1, y: 1, variantId: 'ashling:common', traits: [] }), true, 'a tombstone');
  assert.equal(ordinaryFoe(slimFoe(plainFoe('a'))), true, 'a slim record is read whole');
  for (const k of DEAD_FOE_IDENTITY) if (k !== 'noRewards' && k !== 'summonedBy') assert.equal(ordinaryFoe(plainFoe('a', { [k]: k === 'threatCost' ? 2 : 'x' })), false, k);
  for (const k of ['dungeonRole', 'boss', 'eliteId', 'worldBeast', 'questingBeast', 'riteFoe', 'stalker', 'fracWarden', 'fracShaman', 'skirmishId', 'apertureEncounter', 'pachyForm', 'thrall', 'lemurTroupe', 'gloomFinale', 'spinoInterloper', 'foundryValidated', 'roofDweller', 'passingBeast', 'aFieldNoBuildKnows'])
    assert.equal(ordinaryFoe(plainFoe('a', { [k]: true })), false, k);
  for (const kind of C.blockedKinds) assert.equal(ordinaryFoe(plainFoe('a', { kind })), false, kind);
  assert.equal(ordinaryFoe(plainFoe('a', { aFieldNoBuildKnows: null })), true, 'an empty unknown field holds nothing');
  for (const bad of [null, 7, [], {}, { kind: 'ashling' }, { id: 'a' }]) assert.equal(ordinaryFoe(bad), false);
});

test('coolArea keeps objects, pins, unknown fields and every foe that is not ordinary', () => {
  const a = storedSection(1); a.projectiles = [{ x: 1 }];
  const c = coolArea(a);
  assert.notEqual(c, a, 'replaced, not edited');
  assert.deepEqual(c.enemies.map((e) => e.id), ['f-1-2']);
  assert.deepEqual(c.objects, a.objects); assert.deepEqual(c.futureAreaField, { kept: 1 });
  assert.equal(c.encounterVersion, 2); assert.equal(c.leftAt, 1001); assert.equal(c[C.key], C.version); assert.deepEqual(c.projectiles, []);
  assert.equal(a.enemies.length, 3, 'the record given is unchanged');
  assert.equal(coolArea(c), c, 'idempotent');
});

// ---------------------------------------------------------------- the bound in migrateSave
test('migrateSave cools all but the most recent sections; the held one, returns, dungeons and Mitre floors stay whole', () => {
  const s = freshSave(); s.seed = 'COLD-1'; fill(s, 400);
  const g = s.worldGeneration;
  s.session.rx = 500; s.session.ry = -500; // the held section is the oldest
  s.session.dungeonReturn = { rx: 501, ry: -500, x: 4, y: 4 }; // and the next oldest is where a dungeon leads back to
  s.session.areas[`overworld:502:-500:g${g}:mitre:f1`] = storedSection(2);
  s.session.areas[`dungeon:COLD-1:g${g}:9:9:d0`] = storedSection(3);
  s.session.areas[`skyland:COLD-1:1`] = storedSection(4);
  const before = structuredClone(s.session.areas);
  const m = migrateSave(structuredClone(s));
  assert.ok(cooledSaves.has(m));
  const A = m.session.areas;
  assert.equal(Object.keys(A).length, Object.keys(before).length, 'no record is deleted');
  assert.equal(whole(m).length, C.keepRecent + 2, 'the most recent, the held section and the return');
  for (const k of [`overworld:500:-500:g${g}`, `overworld:501:-500:g${g}`, `overworld:502:-500:g${g}:mitre:f1`, `dungeon:COLD-1:g${g}:9:9:d0`, `skyland:COLD-1:1`]) assert.equal(A[k][C.key], undefined, k);
  for (let i = 400 - C.keepRecent; i < 400; i++) { const k = `overworld:${500 + i}:-500:g${g}`; assert.equal(A[k][C.key], undefined); assert.equal(A[k].enemies.length, 3, 'the most recent keep every foe'); }
  for (let i = 2; i < 400 - C.keepRecent; i++) {
    const k = `overworld:${500 + i}:-500:g${g}`, a = A[k];
    assert.equal(a[C.key], C.version, k); assert.ok(compactedAreas.has(a), 'written again');
    assert.deepEqual(a.enemies.map((e) => e.id), [`f-${i}-2`], 'the world beast kept, the ordinary foes dropped');
    assert.ok(a.enemies[0].dead, 'the one-time kill stays dead');
    assert.deepEqual(a.objects, before[k].objects, 'the opened cache and the felled tree are kept');
    assert.deepEqual(a.futureAreaField, { kept: i }, 'unknown fields kept');
  }
  const again = migrateSave(JSON.parse(JSON.stringify(m)));
  assert.equal(cooledSaves.has(again), false, 'idempotent: nothing more to cool');
  assert.deepEqual(JSON.parse(JSON.stringify(again.session.areas)), JSON.parse(JSON.stringify(A)));
  assert.ok(JSON.stringify(A).length < JSON.stringify(before).length * .75, 'smaller');
});

test('below the bound migrateSave changes no stored section', () => {
  const s = freshSave(); s.seed = 'COLD-2'; fill(s, LIMIT);
  const m = migrateSave(structuredClone(s));
  assert.equal(cooledSaves.has(m), false); assert.equal(whole(m).length, LIMIT);
  assert.equal(boundAreas(m), 0);
});

// ---------------------------------------------------------------- in the game
const playerAt = (g, o) => { g.player.x = o.x; g.player.y = o.y + 1; };
test('a cooled section keeps its opened cache and one-time kill; its ordinary foes come back as on a first visit', () => {
  const g = new Game(freshSave(), 0);
  g.transitionSection(1, 0); g.transitionSection(1, 0); g.transitionSection(-1, 0); // at (1, 0), once left
  const key = g.areaStateId();
  const cache = g.map.objects.find((o) => o.kind === 'weaponCache' && o.state === 'ready'); assert.ok(cache, 'a section with a cache');
  playerAt(g, cache); const items = g.save.inventory.length;
  assert.equal(g.interact('collect', cache.id).ok, true); assert.equal(cache.state, 'used'); assert.ok(g.save.inventory.length > items);
  const foes = g.enemies.filter((e) => ordinaryFoe(e)); assert.ok(foes.length >= 3, 'ordinary foes');
  const [plain, oneTime, hurt] = foes;
  oneTime.boss = true; // a one-time foe (a section boss): never laid again once slain
  for (const e of [plain, oneTime]) { e.hp = 0; e.dead = true; g.defeatEnemy(e); }
  hurt.hp = Math.max(1, hurt.hp - 5); hurt.x += .5;
  g.transitionSection(1, 0); // left; now at (2, 0)
  const here = g.areaStateId(), wounded = g.enemies.find((e) => ordinaryFoe(e)); wounded.hp = Math.max(1, wounded.hp - 3); wounded.x += .25;
  fill(g.save, 300, 10); // three hundred sections left since (their leftAt is later)
  const snap = JSON.parse(JSON.stringify(g.exportSnapshot(500)));
  assert.equal(snap.session.areas[key][C.key], undefined, 'an area change only cools past keepRecent + slack');
  const m = migrateSave(snap), A = m.session.areas;
  assert.equal(A[key][C.key], C.version, 'the old section is cold');
  assert.equal(A[here][C.key], undefined, 'the section held stays whole');
  assert.deepEqual(A[key].objects[cache.id].state, 'used');
  assert.deepEqual(A[key].enemies.map((e) => e.id), [oneTime.id], 'only the one-time foe is kept');
  // Exact resume: the section held comes back exactly.
  const r = new Game(m, 900);
  assert.equal(r.areaStateId(), here);
  const w = r.enemies.find((e) => e.id === wounded.id); assert.deepEqual([w.hp, w.x, w.y], [wounded.hp, wounded.x, wounded.y], 'exact resume');
  // Back to the cold section.
  const xp = r.save.xp, inv = r.save.inventory.length;
  r.transitionSection(-1, 0); assert.equal(r.areaStateId(), key);
  const o = r.map.objects.find((q) => q.id === cache.id); assert.equal(o.state, 'used', 'the cache stays opened');
  playerAt(r, o); assert.equal(r.interact('collect', o.id).ok, false); assert.equal(r.save.inventory.length, inv, 'and pays nothing again');
  const b = r.enemies.find((e) => e.id === oneTime.id); assert.ok(b.dead && b.boss, 'the one-time kill stays dead');
  r.defeatEnemy(b); assert.equal(r.save.xp, xp, 'and is never paid again');
  // The ordinary foes are laid again as on a first visit (generated, region taken).
  const first = new Game(freshSave(), 0); first.transitionSection(1, 0);
  const pick = (e) => JSON.stringify([e.id, e.kind, !!e.dead, e.hp, e.maxHp, e.damage, e.threatRing, e.xpMultiplier, e.x, e.y]);
  for (const f of [plain, hurt]) {
    const back = r.enemies.find((e) => e.id === f.id), fresh = first.enemies.find((e) => e.id === f.id);
    assert.ok(back && fresh); assert.equal(back.dead, false); assert.ok(back.threatRing != null, 'scaled to its region');
    assert.equal(pick(back), pick(fresh), 'as a first visit lays it');
    assert.equal(back[C.flag], true, 'marked: experience only'); assert.equal(fresh[C.flag], undefined, 'a first visit is not');
  }
  // Killed, a foe laid again pays its experience, and no marks, item, draught or glyph; a first visit's still pays in full.
  const drops = (game) => { let n = 0; const was = game.obtainDrop.bind(game); game.obtainDrop = (...a) => { n++; return was(...a); }; return () => n; };
  const kill = (game, id) => { const e = game.enemies.find((q) => q.id === id); e.hp = 0; e.dead = true; const before = { xp: game.save.xp, level: game.save.level, marks: game.save.currency, items: game.save.inventory.length, draughts: game.save.consumables.restorativeDraught, glyphs: JSON.stringify(game.save.glyphs) }; game.defeatEnemy(e); return before; };
  const coldDrops = drops(r), firstDrops = drops(first);
  for (const f of [plain, hurt]) {
    const rb = r.enemies.find((q) => q.id === f.id), fb = first.enemies.find((q) => q.id === f.id);
    assert.equal(Math.round(r.killXp(rb) * C.reward.xp), first.killXp(fb), 'the same experience as a first visit');
    const b0 = kill(r, f.id), f0 = kill(first, f.id);
    assert.ok(r.save.xp > b0.xp || r.save.level > b0.level, 'experience is paid');
    assert.equal(r.save.currency, b0.marks, 'no marks'); assert.equal(r.save.inventory.length, b0.items, 'no item');
    assert.equal(r.save.consumables.restorativeDraught, b0.draughts, 'no draught'); assert.equal(JSON.stringify(r.save.glyphs), b0.glyphs, 'no glyph');
    assert.ok(first.save.currency > f0.marks, 'a first visit pays marks');
  }
  assert.equal(coldDrops(), 0, 'no drop is rolled'); assert.ok(firstDrops() > 0, 'a first visit rolls its drops');
  // The mark survives the section's own snapshot and a reload while it stays whole; left again, it is stored whole.
  const standing = r.enemies.find((e) => e.id === foes.find((q) => q !== plain && q !== hurt && q !== oneTime)?.id) || r.enemies.find((e) => e[C.flag] && !e.dead);
  assert.ok(standing && standing[C.flag] && !standing.dead, 'a foe laid again still standing');
  r.transitionSection(1, 0); assert.equal(r.save.session.areas[key][C.key], undefined);
  assert.equal(r.save.session.areas[key].enemies.find((e) => e.id === standing.id)[C.flag], true, 'stored with its mark');
  const again = new Game(migrateSave(JSON.parse(JSON.stringify(r.exportSnapshot(900)))), 1200);
  again.transitionSection(-1, 0); assert.equal(again.areaStateId(), key);
  assert.equal(again.enemies.find((e) => e.id === standing.id)[C.flag], true, 'and after a reload');
  assert.ok(again.enemies.filter((e) => e.id === plain.id || e.id === hurt.id).every((e) => e.dead), 'the ones felled stay felled while the section is whole');
});

test('a Fractured section that refills lays its foes again with full rewards, cold or not', () => {
  const s = freshSave(); s.fractured = 'fractured';
  const g = new Game(s, 0);
  g.transitionSection(1, 0); g.transitionSection(1, 0); g.transitionSection(0, 1); const key = g.areaStateId(); // (2, 1): past the Refuge lands
  assert.ok(g.fracturedHere('overworld'), 'Fractured applies here');
  g.transitionSection(1, 0);
  fill(g.save, 300, 10); g.save.playSeconds = 100000;
  const m = migrateSave(JSON.parse(JSON.stringify(g.exportSnapshot(500))));
  assert.equal(m.session.areas[key][C.key], C.version);
  const r = new Game(m, 900); r.transitionSection(-1, 0); assert.equal(r.areaStateId(), key); assert.ok(r.fracturedHere('overworld'));
  const laid = r.enemies.filter((e) => ordinaryFoe(e) || e.fractured);
  assert.ok(laid.length > 0); assert.ok(laid.every((e) => !e[C.flag]), 'a refill pays in full, as before');
});

test('an area change keeps the bound: the sections entered and left stay whole', () => {
  const g = new Game(freshSave(), 0);
  g.transitionSection(1, 0);
  fill(g.save, LIMIT + 40, 0); // sections left before (smaller leftAt than any to come)
  for (const k of sectionKeys(g.save)) g.save.session.areas[k].leftAt = -1;
  const from = g.areaStateId();
  g.save.playSeconds = 5000;
  g.transitionSection(1, 0);
  const into = g.areaStateId();
  assert.ok(whole(g.save).length <= C.keepRecent + 1, `whole sections ${whole(g.save).length}`);
  assert.equal(g.save.session.areas[from][C.key], undefined, 'the section just left is whole');
  assert.ok(!g.save.session.areas[into] || g.save.session.areas[into][C.key] === undefined);
  const n = whole(g.save).length;
  g.transitionSection(-1, 0); g.transitionSection(1, 0);
  assert.ok(whole(g.save).length <= n + 2, 'nothing more to cool until slack more sections are whole');
});

// ---------------------------------------------------------------- persistence: a recovery copy first
function fakeIdb() {
  const data = new Map(), ls = new Map(), ctl = { data, ls };
  const inRange = (k, r) => r && typeof r === 'object' ? k >= r.lower && k <= r.upper : k === r;
  const keysIn = (r) => [...data.keys()].filter((k) => inRange(k, r)).sort();
  function transaction() {
    const tx = { pending: 0, settled: false, error: null };
    const settle = () => setTimeout(() => { if (tx.pending || tx.settled) return; tx.settled = true; if (tx.error) { tx.onerror?.(); tx.onabort?.(); } else tx.oncomplete?.(); }, 0);
    const request = (fn) => { const q = {}; tx.pending++; setTimeout(() => { if (tx.settled) return; try { q.result = fn(); q.onsuccess?.(); } catch (e) { q.error = tx.error = e; q.onerror?.(); } tx.pending--; settle(); }, 0); return q; };
    tx.objectStore = () => ({
      get: (k) => request(() => structuredClone(data.get(k))),
      put: (v, k) => { const c = structuredClone(v); return request(() => { data.set(k, c); }); },
      delete: (k) => request(() => { for (const key of keysIn(k)) data.delete(key); }),
      getAllKeys: (r) => request(() => keysIn(r)),
      getAll: (r) => request(() => keysIn(r).map((k) => structuredClone(data.get(k)))),
    });
    tx.abort = () => { tx.settled = true; setTimeout(() => tx.onabort?.(), 0); };
    return tx;
  }
  globalThis.IDBKeyRange = { bound: (lower, upper) => ({ lower, upper }) };
  globalThis.indexedDB = { open: () => { const q = {}; setTimeout(() => { q.result = { objectStoreNames: { contains: () => true }, createObjectStore() {}, close() {}, transaction }; q.onsuccess?.(); }, 0); return q; } };
  globalThis.localStorage = { getItem: (k) => ls.has(k) ? ls.get(k) : null, setItem: (k, v) => { ls.set(k, String(v)); }, removeItem: (k) => { ls.delete(k); } };
  return ctl;
}
let instance = 0;
const freshPersistence = () => import(`../src/persistence.ts?cold-areas=${++instance}`);

test('a load that cools sections keeps the stored journey whole as a recovery copy, once', async () => {
  const ctl = fakeIdb();
  const P = await freshPersistence();
  const s = migrateSave(freshSave()); s.seed = 'COLD-P'; s.name = 'Cold'; fill(s, 400);
  const areasBefore = JSON.parse(JSON.stringify(s.session.areas));
  await P.saveGame(s); await P.flushSaves();
  assert.equal(ctl.data.has('recovery:1:1'), false);
  const Q = await freshPersistence(), loaded = await Q.loadSave();
  assert.equal(loaded.seed, 'COLD-P');
  assert.equal(whole(loaded).length, C.keepRecent, 'the loaded journey is cooled');
  const kept = ctl.data.get('recovery:1:1'); assert.ok(kept, 'a recovery copy was kept');
  assert.deepEqual(JSON.parse(JSON.stringify(kept.session.areas)), areasBefore, 'whole, as stored');
  await Q.saveGame(loaded); await Q.flushSaves();
  const R = await freshPersistence(), again = await R.loadSave();
  assert.equal(whole(again).length, C.keepRecent); assert.equal(ctl.data.has('recovery:1:2'), false, 'a load with nothing to cool keeps no copy');
  assert.ok(isDeepStrictEqual(JSON.parse(JSON.stringify(again.session.areas)), JSON.parse(JSON.stringify(loaded.session.areas))), 'the cooled journey round-trips');
});
